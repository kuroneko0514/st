import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { compileScript, parse } from 'vue/compiler-sfc';
import { createPinia, setActivePinia } from 'pinia';
import { computed, nextTick, reactive, ref, shallowRef, watch } from 'vue';

const hooks = registerHooks({
  resolve(s, context, next) {
    if (s.startsWith('.') && !/\.[a-z0-9]+$/i.test(s)) return next(s + '.ts', context);
    return next(s, context);
  },
});
const config = await import('../src/extension/config.ts');
const bridge = await import('../src/extension/duelCardBridge.ts');
const { parseDuelDirective } = await import('../src/core/duel/browser/DuelDirective.ts');
const { nativeChatTargetKey } = await import('../src/core/duel/TavernChatBridge.ts');
const { useDeckEditorStore } = await import('../src/core/deck/DeckEditorStore.ts');
hooks.deregister();

const origin = 'https://destiny-record.gokoururi.org';
const read = rel => readFileSync(new URL('../src/' + rel, import.meta.url), 'utf8');

function runScript(rel, exports, env) {
  let source = read(rel);
  if (rel.endsWith('.vue')) {
    const { descriptor, errors } = parse(source, { filename: rel });
    assert.deepEqual(errors, []);
    compileScript(descriptor, { id: 'status-bar-reg', inlineTemplate: true });
    source = descriptor.scriptSetup.content;
  }
  source = source
    .replace(/^import [\s\S]*? from '[^']+';/gm, '')
    .replace(/^export /gm, '')
    .replace('import.meta.url', JSON.stringify(origin + '/extension/index.js'));
  const js = stripTypeScriptTypes(source, { mode: 'transform' });
  const deps = {
    computed, ref, reactive, shallowRef, watch, nextTick, parseDuelDirective,
    defineEmits: () => () => {}, defineProps: () => ({}), onMounted() {}, onUnmounted() {}, ...env,
  };
  return Function(...Object.keys(deps), js + '\nreturn { ' + exports + ' };')(...Object.values(deps));
}

function createHostHarness(t) {
  const messages = [];
  const window = new EventTarget();
  const child = { postMessage: msg => messages.push(msg), parent: window };
  const statusBarDirect = { postMessage() {}, parent: window };
  const statusBarNested = { postMessage() {}, parent: statusBarDirect };
  const unrelatedPopup = { postMessage() {} };
  unrelatedPopup.parent = unrelatedPopup;

  const ctx = {
    chatId: 'chat-1',
    chat: [],
    extensionSettings: {},
    saveSettingsDebounced() {},
    eventTypes: { CHAT_CHANGED: 'chat' },
    eventSource: { on() {}, removeListener() {} },
  };
  let frame;
  let dialog;
  class Element extends EventTarget {
    children = [];
    dataset = {};
    append(...items) { for (const item of items) { item.parent = this; this.children.push(item); } }
    remove() { this.parent.children = this.parent.children.filter(c => c !== this); }
    setAttribute() {}
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    closest() { return null; }
    querySelector() { return null; }
    querySelectorAll() { return []; }
  }
  const panel = new Element();
  const document = Object.assign(new EventTarget(), {
    body: new Element(),
    querySelector: () => panel,
    querySelectorAll: () => [],
    createElement(tag) {
      const el = new Element();
      if (tag === 'iframe') { frame = el; frame.contentWindow = child; }
      if (tag === 'dialog') dialog = el;
      return el;
    },
  });
  Object.assign(window, {
    crypto,
    isSecureContext: true,
    frames: [statusBarDirect],
    SillyTavern: { getContext: () => ctx },
    localStorage: { getItem: () => null },
    caches: undefined,
    setTimeout: () => 0,
    clearTimeout() {},
  });
  const api = runScript('extension/index.ts', 'onActivate, onDisable', {
    ...config,
    ...bridge,
    nativeChatTargetKey,
    readActivePlayerDeckName: () => '自定义卡组',
    window,
    document,
    location: { origin, protocol: 'https:' },
    Element,
    HTMLElement: Element,
    HTMLDialogElement: Element,
    Worker: class {},
    MutationObserver: class { observe() {} disconnect() {} },
  });
  t.after(api.onDisable);
  api.onActivate();

  const send = (source, data, msgOrigin = origin) => {
    window.dispatchEvent(Object.assign(new Event('message'), { origin: msgOrigin, source, data }));
  };
  return {
    window,
    child,
    statusBarDirect,
    statusBarNested,
    unrelatedPopup,
    messages,
    send,
    get frame() { return frame; },
    get dialog() { return dialog; },
  };
}

test('status bar direct and nested iframes open Deck Editor with deckKey on first open and after minimize', t => {
  const h = createHostHarness(t);

  // 1) Status bar direct iframe sends { type: 'mdpro3-duel:open-deck-editor', deckKey: 'pack_blueeyes' }
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-deck-editor', deckKey: 'pack_blueeyes' });
  assert.ok(h.dialog && h.dialog.open, 'Deck Editor dialog must open from status bar payload with deckKey');
  assert.ok(h.frame, 'Standalone Deck Editor iframe must be created');
  assert.match(h.frame.src, /standalone=1/);
  assert.match(h.frame.src, /#deck$/);

  // Flush ready -> pendingDeckKey is forwarded to game frame
  h.send(h.child, { type: 'mdpro3-duel:ready' });
  assert.ok(
    h.messages.some(m => m.type === 'mdpro3-duel:open-deck-editor' && m.deckKey === 'pack_blueeyes'),
    'Pending deckKey must be forwarded once frame signals ready',
  );

  // 2) User closes Deck Editor (minimizes dialog, keeps frame alive)
  h.send(h.child, { type: 'mdpro3-duel:minimize' });
  assert.equal(h.dialog.open, false);

  // 3) Status bar nested iframe opens a DIFFERENT deck while frame already exists
  h.messages.length = 0;
  h.send(h.statusBarNested, { type: 'mdpro3-duel:open-deck-editor', deckKey: 'pack_tear' });
  assert.equal(h.dialog.open, true, 'Minimized Deck Editor must reopen from nested status bar iframe');
  assert.ok(
    h.messages.some(m => m.type === 'mdpro3-duel:open-deck-editor' && m.deckKey === 'pack_tear'),
    'Reopening minimized Deck Editor must forward the new deckKey',
  );

  // 4) Status bar clicks "新建卡组" (empty string deckKey)
  h.messages.length = 0;
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-deck-editor', deckKey: '' });
  assert.ok(
    h.messages.some(m => m.type === 'mdpro3-duel:open-deck-editor' && m.deckKey === ''),
    'Empty deckKey (new deck) must also be accepted and forwarded',
  );
});

test('host rejects unrelated popups, cross-origin, malformed payloads, and spoofed frame controls from status bar', t => {
  const h = createHostHarness(t);

  // Unrelated popup (same origin, but not a descendant iframe of window)
  h.send(h.unrelatedPopup, { type: 'mdpro3-duel:open-deck-editor', deckKey: 'pack_blueeyes' });
  assert.equal(h.dialog, undefined, 'Unrelated popup must be rejected');

  // Cross-origin
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-deck-editor', deckKey: 'pack_blueeyes' }, 'https://evil.example');
  assert.equal(h.dialog, undefined, 'Cross-origin message must be rejected');

  // Unexpected extra property or non-string deckKey
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-deck-editor', deckKey: 'a', extra: true });
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-deck-editor', deckKey: 123 });
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-deck-editor', deckKey: 'x'.repeat(257) });
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-appearance', extra: 1 });
  assert.equal(h.dialog, undefined, 'Malformed navigation payloads must be rejected');

  // Valid open, then verify status bar still cannot spoof frame lifecycle commands (minimize/close)
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:open-deck-editor', deckKey: 'pack_blueeyes' });
  assert.equal(h.dialog.open, true);
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:minimize' });
  h.send(h.statusBarDirect, { type: 'mdpro3-duel:close' });
  assert.equal(h.dialog.open, true, 'Status bar iframe must never be able to spoof frame minimize/close');
});

test('App.vue accepts optional deckKey and DeckEditorStore.syncFromStorage reloads new decks while protecting dirty drafts', async t => {
  const location = new URL(origin + '/extension/game/index.html?duel=1&standalone=1#deck');
  const parentWin = { postMessage() {} };
  const app = runScript('App.vue', 'editingDeck, requestedDeckKey, deckSyncNonce, onHostMessage', {
    window: { location, parent: parentWin },
    defineAsyncComponent: () => ({}),
  });
  app.onHostMessage({ origin, source: parentWin, data: { type: 'mdpro3-duel:open-deck-editor', deckKey: 'pack_tear' } });
  assert.equal(app.editingDeck.value, true);
  assert.equal(app.requestedDeckKey.value, 'pack_tear');
  assert.equal(app.deckSyncNonce.value, 1);

  // Reject malformed 2nd key
  app.onHostMessage({ origin, source: parentWin, data: { type: 'mdpro3-duel:open-deck-editor', evil: '1' } });
  assert.equal(app.deckSyncNonce.value, 1);

  // DeckEditorStore.syncFromStorage tests
  const prevStorage = globalThis.localStorage;
  const storageMap = new Map();
  globalThis.localStorage = {
    getItem: k => storageMap.get(k) ?? null,
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: k => storageMap.delete(k),
  };
  t.after(() => {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  });

  setActivePinia(createPinia());
  const store = useDeckEditorStore();
  store.ready = true;

  const deckA = { name: '青眼', main: [89631139], extra: [], side: [] };
  const deckB = { name: '珠泪', main: [73956664], extra: [], side: [] };
  storageMap.set('mdpro3-st.deck-library.v1', JSON.stringify({ version: 1, selected: 'a', decks: { a: deckA, b: deckB } }));

  assert.equal(store.syncFromStorage('a'), true);
  assert.equal(store.selectedKey, 'a');
  assert.equal(store.deck.name, '青眼');

  // Switch to newly selected deck B when clean
  assert.equal(store.syncFromStorage('b'), true);
  assert.equal(store.selectedKey, 'b');
  assert.equal(store.deck.name, '珠泪');

  // Empty preferredKey opens fresh blank deck when clean
  assert.equal(store.syncFromStorage(''), true);
  assert.equal(store.selectedKey, '');
  assert.equal(store.deck.main.length, 0);

  // Dirty draft is NOT clobbered on syncFromStorage
  store.commit({ ...store.deck, name: '未保存草稿', main: [14558127] });
  assert.equal(store.dirty, true);
  assert.equal(store.syncFromStorage('a'), true);
  assert.equal(store.deck.name, '未保存草稿');
  assert.deepEqual(store.deck.main, [14558127]);
});
