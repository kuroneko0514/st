import test from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { computed, effectScope, nextTick, reactive, ref, shallowRef, watch } from 'vue';
import { compileScript, parse } from 'vue/compiler-sfc';
import { assets } from './hero-reference-fixtures.mjs';
import presets from '../src/core/duel/browser/PilotPresets.json' with { type: 'json' };
import * as config from '../src/extension/config.ts';
import * as drafts from '../src/core/duel/DuelBattleReportDraft.ts';
import { parseDuelDirective } from '../src/core/duel/browser/DuelDirective.ts';

const hooks = registerHooks({ resolve(s, context, next) {
  if (s === './windbot/client.mjs') return { shortCircuit: true,
    url: 'data:text/javascript,export function createWindbot(){throw Error("Unexpected WindBot")}' };
  const runtime = {
    './session.mjs': '../experiments/browser-duel/live/session.ts',
    './core-host.mjs': '../work/browser-duel/20261029-W04/site/core-host.mjs',
    './protocol.mjs': '../experiments/browser-duel/live/protocol.ts',
    './random.mjs': '../experiments/browser-duel/live/random.ts',
  };
  if (runtime[s]) return next(new URL(runtime[s], import.meta.url).href, context);
  if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) return next(s + '.ts', context);
  return next(s, context);
} });
const { BrowserWorkerSession } = await import('../src/core/duel/browser/BrowserWorkerSession.ts');
const { BrowserFieldClient } = await import('../src/core/duel/browser/BrowserFieldClient.ts');
const { BrowserDuelClient } = await import('../src/core/duel/browser/BrowserDuelClient.ts');
const { BrowserDuelError } = await import('../src/core/duel/browser/BrowserDuelContract.ts');
const { nativeChatTargetKey } = await import('../src/core/duel/TavernChatBridge.ts');
const bridge = await import('../src/extension/duelCardBridge.ts');
hooks.deregister();

const origin = 'https://tavern.example';
const directive = '<ygo-duel>对手：小葵\n卡组：青眼</ygo-duel>';
const read = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const programs = new Map();
// Run actual setup scripts, replacing only module imports, browser APIs and external I/O.
function run(name, exports, env) {
  if (!programs.has(name)) {
    let source = read(name);
    if (name.endsWith('.vue')) {
      const { descriptor, errors } = parse(source, { filename: name });
      assert.deepEqual(errors, []);
      compileScript(descriptor, { id: 'track-c', inlineTemplate: true });
      source = descriptor.scriptSetup.content;
    }
    source = source.replace(/^import [\s\S]*? from '[^']+';/gm, '')
      .replace(/^export /gm, '').replace('import.meta.url', JSON.stringify(origin + '/extension/index.js'));
    programs.set(name, stripTypeScriptTypes(source, { mode: 'transform' }));
  }
  const deps = { computed, ref, reactive, shallowRef, watch, nextTick, parseDuelDirective,
    defineEmits: () => () => {}, defineProps: () => ({}), onMounted() {}, ...env };
  return Function(...Object.keys(deps), programs.get(name) + '\nreturn { ' + exports + ' };')(...Object.values(deps));
}

function host(t, { restricted = false, fail = false } = {}) {
  const messages = [], timers = new Map(), events = new Map(), window = new EventTarget();
  const ctx = { chatId: 'A', chat: [{ mes: directive }], extensionSettings: {}, saveSettingsDebounced() {},
    eventTypes: { CHAT_CHANGED: 'chat' }, eventSource: {
      on: (name, fn) => events.set(name, fn), removeListener: name => events.delete(name),
    } };
  let frame, dialog, observer, timerId = 0, storageReads = 0, cacheReads = 0;
  const child = { postMessage: msg => messages.push(msg) };
  class Element extends EventTarget {
    children = [];
    dataset = {};
    append(...items) { for (const item of items) { item.parent = this; this.children.push(item); } }
    remove() { this.parent.children = this.parent.children.filter(c => c !== this); }
    setAttribute() {}
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    closest(selector) { return selector.includes('data-ygo') ? this : floor; }
    querySelector(selector) { return selector.includes('cta-text') ? cta : null; }
    querySelectorAll() { return [card]; }
    getAttribute() { return '0'; }
  }
  const panel = new Element(), card = new Element(), floor = new Element(), cta = new Element();
  const document = Object.assign(new EventTarget(), {
    body: new Element(), querySelector: () => panel, querySelectorAll: () => [floor],
    createElement(tag) {
      const el = new Element();
      if (tag === 'iframe') { frame = el; frame.contentWindow = child; }
      if (tag === 'dialog') dialog = el;
      return el;
    },
  });
  Object.assign(window, { crypto, isSecureContext: true, SillyTavern: { getContext: () => ctx },
    setTimeout(fn, ms) { timers.set(timerId, { fn, ms }); return timerId++; },
    clearTimeout(id) { timers.delete(id); },
    addEventListener(type, ...args) {
      EventTarget.prototype.addEventListener.call(this, type, ...args);
      if (fail && type === 'pagehide') throw Error('late activation failure');
    },
  });
  const deny = () => { throw new DOMException('blocked', 'SecurityError'); };
  Object.defineProperties(window, {
    localStorage: { get() { storageReads++; return restricted ? deny() : { getItem: () => null }; } },
    caches: { get() { cacheReads++; return restricted ? deny() : {}; } },
  });
  const { readActivePlayerDeckName } = run('extension/duelCardBridge.ts', 'readActivePlayerDeckName', { window });
  const api = run('extension/index.ts', 'onActivate, onDisable', {
    ...config, ...bridge, nativeChatTargetKey, readActivePlayerDeckName, window, document,
    location: { origin, protocol: 'https:' }, Element, HTMLElement: Element, HTMLDialogElement: Element, Worker: class {},
    MutationObserver: class {
      constructor(fn) { this.fn = fn; observer = this; }
      observe() { this.live = true; }
      disconnect() { this.live = false; }
    },
  });
  t.after(api.onDisable);
  return { ...api, messages, timers, child, cta, panel, readActivePlayerDeckName,
    get frame() { return frame; }, get dialog() { return dialog; }, get observer() { return observer; },
    get reads() { return [storageReads, cacheReads]; },
    post(type, fields = {}) {
      window.dispatchEvent(Object.assign(new Event('message'), { origin, source: child, data: { type: 'mdpro3-duel:' + type, ...fields } }));
    },
    clickCard() { document.dispatchEvent(Object.defineProperty(new Event('click'), 'target', { value: card })); },
    clickPanel() { panel.children[0].children[0].children[1].children[1].dispatchEvent(new Event('click')); },
    retry() { fail = false; api.onActivate(); },
    assertClean() {
      assert.equal(panel.children.length + document.body.children.length + events.size + timers.size, 0);
      assert.equal(observer.live, false);
      for (const name of ['message', 'storage', 'pagehide', 'blur']) assert.equal(getEventListeners(window, name).length, 0);
      assert.equal(getEventListeners(document, 'click').length, 0);
    },
  };
}

test('active card resumes a minimized duel without another launch or chat update', t => {
  const h = host(t);
  h.onActivate();
  h.clickCard();
  h.post('ready');
  const launch = h.messages.find(m => m.type.endsWith('launch-directive'));
  assert.equal(launch.directive, directive);
  h.post('launch-ack', { requestId: launch.requestId, targetKey: launch.targetKey });
  h.post('duel-active', { active: true });
  h.post('minimize');
  assert.equal(h.cta.textContent, '继续决斗');
  h.messages.length = 0;
  h.clickCard();
  assert.equal(h.dialog.open, true);
  assert.deepEqual(h.messages, [{ type: 'mdpro3-duel:host-visibility', visible: true }]);
});

test('panel resume preserves both embedded and standalone deck editors, explicit appearance still works', async t => {
  for (const standalone of [false, true]) {
    const h = host(t);
    h.onActivate();
    if (standalone) h.post('open-deck-editor');
    else h.clickPanel();
    const frame = h.frame, location = new URL(frame.src);
    const app = run('App.vue', 'editingDeck, onHostMessage', {
      window: { location }, defineAsyncComponent: () => ({}), onUnmounted() {},
    });
    if (!standalone) app.onHostMessage({ origin, data: { type: 'mdpro3-duel:open-deck-editor' } });
    assert.equal(app.editingDeck.value, true);
    h.post('ready');
    h.post('minimize');
    h.messages.length = 0;
    h.clickPanel();
    assert.equal(h.frame, frame);
    assert.equal(h.dialog.open, true);
    assert.deepEqual(h.messages, [{ type: 'mdpro3-duel:host-visibility', visible: true }]);
    for (const data of h.messages) app.onHostMessage({ origin, data });
    await nextTick();
    assert.equal(app.editingDeck.value, true);
    if (!standalone) {
      h.post('open-appearance');
      assert.ok(h.messages.some(m => m.type.endsWith('open-appearance')));
    }
    h.onDisable();
    h.assertClean();
  }
});

test('SecurityError getters leave activation and launch usable, with no cache prewarm', t => {
  const h = host(t, { restricted: true });
  h.onActivate();
  assert.ok(h.reads.every(n => n > 0));
  assert.equal(h.readActivePlayerDeckName(), bridge.DEFAULT_PLAYER_DECK_LABEL);
  assert.equal(h.timers.size, 0);
  h.clickCard();
  assert.equal(h.dialog.open, true);
  h.onDisable();
  h.assertClean();
});

test('late activation failure rolls back listeners, DOM, observer and timers before retry', t => {
  const h = host(t, { fail: true });
  assert.throws(h.onActivate, /late activation failure/);
  h.assertClean();
  h.retry();
  assert.equal(h.panel.children.length, 1);
  h.onDisable();
  h.assertClean();
});

test('cleanup cannot rearm the 1500ms prewarm or a stale observer callback', t => {
  const h = host(t);
  h.onActivate();
  assert.equal(h.timers.get(0).ms, 1500);
  const stale = h.timers.get(0).fn;
  h.clickPanel();
  h.observer.fn();
  h.onDisable();
  h.observer.fn();
  stale();
  h.assertClean();
});

function controls(t, overrides = {}) {
  const scope = effectScope(), cleanup = [], sent = [], calls = [];
  const props = reactive({ appearanceBusy: true, ...overrides });
  const ctx = { chatId: 'A' }, key = () => nativeChatTargetKey(ctx);
  const parent = { postMessage: msg => sent.push(msg) };
  const client = {
    capabilities: { firstPlayer: true, opponentName: true, strategy: true },
    connect: async () => ({ decks: ['P1', 'P2'], ai_deck: 'P2' }),
    state: async () => ({ session: '' }), deck: async name => name + '-ydk',
    start: async (...args) => {
      calls.push(args);
      return { session: 'started', opponent: 'pilot', cards: [], fieldEvents: [], winner: null };
    }, dispose() {},
  };
  const ui = scope.run(() => run('components/NativeDuelControls.vue',
    'onHostMessage, connect, state, setup, busy, start, pendingLaunchDirective, pendingAutoStart, readBattleReport, ' +
    'directiveInput, directiveStatus, blindOpponentDeck, rerollOpponentDeck, cancelPreparation, error', {
      BrowserDuelClient, BrowserDuelError, NativeDuelTransportError: class extends Error {},
      withDefaults: () => props, defineExpose() {}, onBeforeUnmount: fn => cleanup.push(fn),
      createFieldDuelClient: () => client, useDeckEditorStore: () => ({}),
      readDuelSetup: () => ({ opponent: 'pilot', botStrategy: 'auto', deckNames: ['P1', 'P2'], decks: [], seed: 1 }),
      saveDuelPreference() {}, DUEL_SETUP_KEY: 'setup', CUSTOM_DUEL_DECK: '__custom__',
      duelDefaults: { playerDeck: 'P1' }, captureBattleReportChat: () => ({ key: key() }),
      readLatestTavernDirective: () => null, pickRandomOpponentDeck: parsed => ({
        ...parsed, entry: { id: 'secret', ydk: 'secret-ydk', name: '青眼专精', strength: '中坚' },
        poolSize: 2, resolvedFirstPlayer: 'opponent',
      }),
      nativeCantCheckGrave: () => false, nativeInteractionState: () => ({}), sourcePromptState: state => state,
      SourceDuelSelectionLifecycle: class { attach(state) { return state; } frame(state) { return state; } clear() {} },
      sourceAutomaticSelection: () => null, sourceChainPass: () => false, chainTimings: [],
      duelStartSeed: seed => seed + 1, onResourceProgress: () => () => {}, resourceProgress: () => ({}),
      window: { parent, removeEventListener() {} }, location: { origin, search: '?hosted=1&autostart=1' },
      localStorage: { getItem: () => null },
    }));
  t.after(() => { cleanup.forEach(fn => fn()); scope.stop(); });
  const send = data => ui.onHostMessage({ origin, source: parent, data: { targetKey: key(), ...data } });
  return { ...ui, ctx, calls, sent, props, client, key,
    launch: requestId => send({ type: 'mdpro3-duel:launch-directive', requestId, directive }),
    update: targetKey => send({ type: 'mdpro3-duel:chat-updated', targetKey: targetKey ?? key() }),
  };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('busy duel and winning frame ACK repeated launches synchronously and retain the unsent export', async t => {
  const ui = controls(t, { appearanceBusy: false });
  await ui.connect();
  ui.launch(1);
  await settle();
  assert.equal(ui.error.value, '');
  assert.equal(ui.calls.length, 1);
  ui.busy.value = true;
  ui.launch(2);
  assert.equal(ui.pendingLaunchDirective.value, undefined);
  ui.state.value = { ...ui.state.value, winner: { player: 0 } };
  const report = { state: ui.state.value };
  ui.client.export = async () => report;
  assert.equal(await ui.readBattleReport(), report);
  ui.busy.value = false;
  ui.update();
  await settle();
  ui.launch(3);
  ui.launch(3);
  ui.update();
  await settle();
  ui.client.export = () => assert.fail('cached report lost');
  assert.equal(await ui.readBattleReport(), report);
  assert.deepEqual(ui.sent.filter(m => m.type.endsWith('launch-ack')).map(m => m.requestId), [1, 2, 3, 3]);
  assert.equal(ui.pendingAutoStart.value, undefined);
  assert.equal(ui.calls.length, 1);
});

for (const scenario of ['switch', 'delayed update', 'silent switch', 'cancel']) {
  test('appearance readiness invalidates old launch on ' + scenario, async t => {
    const ui = controls(t);
    await ui.connect();
    ui.launch(1);
    await nextTick();
    const token = ui.pendingAutoStart.value;
    assert.equal(token.requestId, 1);
    assert.equal(token.targetKey, ui.key());
    assert.ok(Number.isInteger(token.generation));
    if (scenario === 'cancel') ui.cancelPreparation();
    if (scenario === 'delayed update') ui.update(nativeChatTargetKey({ chatId: 'B' }));
    if (scenario.includes('switch')) ui.ctx.chatId = 'B';
    if (scenario === 'switch') ui.update();
    ui.props.appearanceBusy = false;
    await settle();
    assert.equal(ui.pendingAutoStart.value, undefined);
    assert.equal(ui.calls.length, 0);
    assert.equal(ui.setup.value, true);
    ui.launch(1); // old ACK retransmission
    await settle();
    assert.equal(ui.calls.length, 0);
    ui.launch(2);
    await settle();
    assert.equal(ui.calls.length, 1);
    assert.equal(ui.error.value, '');
  });
}

test('chat switch during automatic preload also prevents worker startup', async t => {
  const gate = Promise.withResolvers();
  const ui = controls(t, { appearanceBusy: false, prepareDuel: () => gate.promise });
  await ui.connect();
  ui.launch(1);
  await nextTick();
  assert.equal(ui.busy.value, true);
  ui.ctx.chatId = 'B';
  ui.update();
  gate.resolve();
  await settle();
  assert.equal(ui.calls.length, 0);
  assert.equal(ui.setup.value, true);
});

test('late report submission records the original draft without affecting a replacement duel', async () => {
  for (const mode of ['standby', 'close', 'ask']) {
    for (const change of ['unmount', 'session', 'revision']) {
      const scope = effectScope(), gate = Promise.withResolvers(), effects = [];
      const session = mode + change;
      const props = reactive({ state: { session, winner: { player: 0 } }, catalog: new Map([[1, {}]]),
        canSend: true, target: { key: 'A' }, readReport: async () => ({ state: props.state }) });
      let stop;
      const ui = scope.run(() => run('components/SourceDuelBattleReport.vue', 'send, load, postReportPromptOpen', {
        ...drafts, defineProps: () => props, onBeforeUnmount: fn => { stop = fn; },
        buildDuelBattleReport: input => ({ session: input.state.session }),
        sendDuelBattleReport: () => gate.promise, readPostReportWindowAction: () => mode,
        fieldBgmPlayer: { stopBgm: () => effects.push('stop') }, location: { origin },
        window: { parent: { postMessage: m => effects.push(m) } },
      }));
      try {
        await nextTick();
        const pending = ui.send();
        assert.equal(drafts.duelBattleReportDraft(session).status, 'sending');
        if (change === 'unmount') stop();
        if (change === 'session') props.state = { session: 'replacement' };
        if (change === 'revision') await ui.load();
        gate.resolve('sent');
        await pending;
        assert.equal(drafts.duelBattleReportDraft(session).status, 'sent');
        assert.equal(ui.postReportPromptOpen.value, false);
        assert.deepEqual(effects, []);
      } finally { scope.stop(); }
    }
  }
});

test('blind toggle redraws the same pick and reaches the worker through the actual field adapter', async t => {
  const ui = controls(t, { appearanceBusy: false });
  await ui.connect();
  ui.directiveInput.value = directive;
  ui.rerollOpponentDeck();
  const visible = ui.directiveStatus.value;
  assert.match(visible, /青眼专精/);
  ui.blindOpponentDeck.value = true;
  assert.doesNotMatch(ui.directiveStatus.value, /青眼|专精/);
  assert.match(ui.directiveStatus.value, /小葵.*随机抽定/);
  ui.blindOpponentDeck.value = false;
  assert.equal(ui.directiveStatus.value, visible);
  ui.blindOpponentDeck.value = true;

  const field = new BrowserFieldClient(new URL(origin + '/worker'));
  t.after(() => field.dispose());
  const inputs = [];
  field.worker.makeWorker = () => ({
    terminate() {},
    postMessage(request) {
      inputs.push(request.input);
      this.onmessage({ data: { ...request, ok: true, revision: 1,
        result: { session: 'hot', cards: [], fieldEvents: [], opponent: 'pilot', ai: { name: '旧版策略' } } } });
    },
  });
  ui.client.worker = field.worker;
  ui.client.start = field.start.bind(field);
  await ui.start();
  assert.equal(ui.error.value, '');
  assert.equal(inputs[0].blindBox, true);
  assert.equal(inputs[0].opponentName, '小葵');
  assert.equal(ui.state.value.ai.name, '小葵');
  ui.blindOpponentDeck.value = false;
  await ui.start();
  assert.ok(!inputs[1].blindBox);
  assert.equal(ui.state.value.ai.name, '旧版策略');
});

test('real worker sessions omit the matching strategy from blind AI names, with or without a character', async () => {
  const ydk = presets.find(p => p.id === 'blueeyes').ydk;
  for (const [blindBox, opponentName, expected] of [[true, ' 小葵 ', '小葵'], [true, undefined, '神秘对手'], [false, '小葵']]) {
    const game = await BrowserWorkerSession.create(assets, {
      seed: 73, opponent: 'pilot', decks: [ydk, ydk], strategy: 'auto', blindBox, opponentName,
    });
    try {
      const ai = game.nativeState().ai;
      assert.equal(ai.matchedId, 'blueeyes');
      if (blindBox) assert.equal(ai.name, expected);
      else assert.match(ai.name, /^小葵 · .+/);
    } finally { game.dispose(); }
  }
});
