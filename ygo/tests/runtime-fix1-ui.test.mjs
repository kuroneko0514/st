import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import ts from 'typescript';
import { parse } from 'vue/compiler-sfc';
import { computed, effectScope, nextTick, ref, shallowRef, watch } from 'vue';
import { parseDuelDirective } from '../src/core/duel/browser/DuelDirective.ts';
import { BrowserDuelError } from '../src/core/duel/browser/BrowserDuelContract.ts';
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return next(specifier + '.ts', context);
    return next(specifier, context);
  },
});
const { nativeChatTargetKey } = await import('../src/core/duel/TavernChatBridge.ts');
const chatKey = chatId => nativeChatTargetKey({ chatId });
const { NativeDuelTransportError } = await import('../src/core/duel/NativeDuelClient.ts');

function withImports(source, dependencies, result) {
  const file = ts.createSourceFile('runtime.ts', source, ts.ScriptTarget.ESNext, true);
  let body = '';
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) body += statement.getFullText(file);
  }
  const code = ts.transpileModule(body, {
    compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext },
  }).outputText;
  return new Function(...Object.keys(dependencies), code + '\nreturn ' + result)(...Object.values(dependencies));
}

const controls = parse(readFileSync(new URL('../src/components/NativeDuelControls.vue', import.meta.url), 'utf8'))
  .descriptor.scriptSetup.content;
const directive = name => `<ygo-duel>\n对手:${name}\n卡组:青眼\n先手:对手\n</ygo-duel>`;
const idle = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
  let resolve, reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
function duel(session, values = {}) {
  return { session, prompt: null, winner: null, opponent: 'pilot', cards: [], fieldEvents: [], ...values };
}

function mount(t, props = {}) {
  const scope = effectScope(), mounted = [], unmounted = [], sent = [], saved = [], calls = [];
  const origin = 'http://localhost', parent = { postMessage: data => sent.push(data) };
  let target = 'A', latest = directive('最新楼层'), scans = 0;
  const client = {
    capabilities: { firstPlayer: true, opponentName: true, strategy: true },
    connect: async () => ({ decks: ['P1', 'P2', 'old', 'new'], ai_deck: 'P2' }),
    deck: async name => name + '-YDK',
    state: async () => duel(''),
    start: async (...args) => { calls.push(args); return duel('started'); },
    dispose() {},
  };
  const api = scope.run(() => withImports(controls, {
    computed, nextTick, ref, shallowRef, watch, parseDuelDirective, BrowserDuelError, NativeDuelTransportError,
    withDefaults: (_, defaults) => ({ ...defaults, ...props }), defineProps: () => ({}), defineEmits: () => () => {},
    defineExpose: () => {}, onMounted: fn => mounted.push(fn), onBeforeUnmount: fn => unmounted.push(fn),
    createFieldDuelClient: () => client, useDeckEditorStore: () => ({}),
    readDuelSetup: () => ({ opponent: 'pilot', botStrategy: 'auto', deckNames: ['P1', 'P2'],
      decks: ['saved-P1', 'saved-P2'], seed: 1, noShuffle: false }),
    saveDuelPreference: (_, data) => saved.push(data), DUEL_SETUP_KEY: 'setup', CUSTOM_DUEL_DECK: '__custom__',
    duelDefaults: { playerDeck: 'P1' }, findPilotCatalogEntry: () => null,
    captureBattleReportChat: () => ({ key: chatKey(target) }),
    readLatestTavernDirective: () => {
      scans++;
      return latest && { targetKey: chatKey(target), messageIndex: 5, directive: parseDuelDirective(latest) };
    },
    pickRandomOpponentDeck: parsed => ({ ...parsed, entry: { ydk: 'picked-YDK', name: '青眼', strength: '中坚' },
      poolSize: 1, resolvedFirstPlayer: 'opponent' }),
    nativeCantCheckGrave: () => false, nativeInteractionState: () => ({}), sourcePromptState: state => state,
    SourceDuelSelectionLifecycle: class { attach(state) { return state; } frame(state) { return state; } clear() {} },
    sourceAutomaticSelection: () => null, sourceChainPass: () => false, chainTimings: [],
    duelStartSeed: seed => seed + 1, writeYdk: deck => String(deck.main[0]), emptyDeck: () => ({}),
    onResourceProgress: () => () => {},
    resourceProgress: () => ({ active: 0, queued: 0, loaded: 0, hits: 0, network: 0, retries: 0, corrupt: 0, storageWarning: '', failures: {} }),
    window: { parent, addEventListener() {}, removeEventListener() {} },
    location: { origin, search: '?hosted=1' }, localStorage: { getItem: () => null },
  }, '{ onHostMessage, connect, start, rematch, loadDeck, state, busy, setup, answer, error, refresh, ' +
    'deckNames, loadedDecks, decksReady, directiveInput, battleReportTarget, canSendBattleReport }'));
  t.after(() => { for (const dispose of unmounted) dispose(); scope.stop(); });
  return { ...api, client, sent, saved, calls, scans: () => scans,
    setTarget: value => { target = value; }, setLatest: value => { latest = value; },
    runMounted: () => mounted.forEach(fn => fn()),
    message: data => api.onHostMessage({ origin, source: parent, data: { targetKey: chatKey(target), ...data } }) };
}

test('ready is emitted before connection and a clicked directive takes precedence across automatic scans', async t => {
  const ui = mount(t);
  const connection = deferred();
  const connect = ui.client.connect;
  ui.client.connect = () => connection.promise;
  ui.runMounted();
  assert.deepEqual(ui.sent, [{ type: 'mdpro3-duel:ready' }]);
  const launch = { type: 'mdpro3-duel:launch-directive', requestId: 4, directive: directive('点击楼层') };
  ui.message(launch);
  ui.message({ type: 'mdpro3-duel:chat-updated' });
  assert.equal(ui.scans(), 0);
  assert.deepEqual(ui.sent.at(-1), { type: 'mdpro3-duel:launch-ack', targetKey: chatKey('A'), requestId: 4 });
  connection.resolve(await connect());
  await idle();
  assert.equal(ui.directiveInput.value, launch.directive);
  ui.message(launch);
  ui.message({ type: 'mdpro3-duel:chat-updated' });
  await nextTick();
  assert.equal(ui.directiveInput.value, launch.directive);
  assert.equal(ui.scans(), 0);
});

test('report target follows the successful session across chat switches and rejected rematches', async t => {
  const prepare = deferred();
  const ui = mount(t, { prepareDuel: () => prepare.promise });
  await ui.connect();
  const start = ui.start();
  ui.setTarget('B');
  ui.message({ type: 'mdpro3-duel:chat-updated' });
  prepare.resolve();
  ui.client.start = async () => duel('first', { winner: { player: 0 } });
  await start;
  assert.deepEqual(ui.battleReportTarget.value, { key: chatKey('A') });
  assert.equal(ui.canSendBattleReport.value, false);
  ui.setTarget('A');
  ui.message({ type: 'mdpro3-duel:chat-updated' });
  assert.equal(ui.canSendBattleReport.value, true);
  ui.client.export = async () => ({ state: ui.state.value, decks: [{ main: [10] }, { main: [20] }] });
  ui.setTarget('B');
  ui.message({ type: 'mdpro3-duel:chat-updated' });
  ui.client.start = async () => { throw Error('new duel rejected'); };
  await ui.rematch();
  assert.equal(ui.state.value.session, 'first');
  assert.deepEqual(ui.battleReportTarget.value, { key: chatKey('A') });
  ui.client.start = async () => duel('second');
  await ui.rematch();
  assert.equal(ui.state.value.session, 'second');
  assert.deepEqual(ui.battleReportTarget.value, { key: chatKey('B') });
});

test('out-of-order deck responses keep start and saved preferences on the same name and YDK', async t => {
  const ui = mount(t);
  await ui.connect();
  const old = deferred(), latest = deferred();
  ui.client.deck = name => name === 'new' ? latest.promise : old.promise;
  ui.deckNames.value[0] = 'old';
  const first = ui.loadDeck(0);
  ui.deckNames.value[0] = 'new';
  const second = ui.loadDeck(0);
  assert.equal(ui.decksReady.value, false);
  await ui.start();
  assert.equal(ui.calls.length, 0);
  latest.resolve('new-body');
  await second;
  assert.equal(ui.decksReady.value, true);
  old.resolve('old-body');
  await first;
  assert.deepEqual(ui.loadedDecks.value[0], { name: 'new', text: 'new-body' });
  await ui.start();
  assert.deepEqual(ui.calls[0][0], ['new-body', 'P2-YDK']);
  await new Promise(resolve => setTimeout(resolve, 280));
  assert.deepEqual(ui.saved.at(-1).deckNames, ['new', 'P2']);
  assert.deepEqual(ui.saved.at(-1).decks, ui.calls[0][0]);
});

test('an uncertain response releases busy, removes the prompt, and allows a new session', async t => {
  const ui = mount(t);
  await ui.connect();
  const prompt = { opcode: 16, kind: 'choice', id: 'first:1', player: 0, choices: [] };
  ui.client.start = async () => duel('first', { prompt });
  await ui.start();
  let responds = 0, reads = 0;
  ui.client.respond = async () => { responds++; throw new BrowserDuelError('E_TIMEOUT', '操作结果未知'); };
  ui.client.state = async () => { reads++; return duel('first', { prompt }); };
  await ui.answer({ value: -1 });
  await ui.refresh();
  assert.deepEqual([responds, reads], [1, 0]);
  assert.equal(ui.state.value.prompt, null);
  assert.equal(ui.setup.value, true);
  assert.equal(ui.busy.value, false);
  assert.match(ui.error.value, /结果未知/);
  ui.client.start = async () => duel('second');
  await ui.start();
  assert.equal(ui.state.value.session, 'second');
});

test('game disposal runs both audio disposals once before revoking resources', () => {
  const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8')
    .replace('export function disposeGame', 'function disposeGame');
  const callbacks = [], events = [];
  const dispose = withImports(source, {
    $: call => typeof call === 'function' ? callbacks.push(call) : { one: (_, fn) => callbacks.push(fn), off: (event, fn) => {
      assert.equal(event, 'pagehide'); assert.equal(fn, callbacks[0]);
    } },
    window: {}, fieldBgmPlayer: { dispose: () => events.push('bgm') },
    fieldSoundPlayer: { dispose: () => events.push('sound') }, disposeResourceLoader: () => events.push('resources'),
  }, 'disposeGame');
  dispose();
  callbacks[0]();
  callbacks[1]();
  assert.deepEqual(events, ['bgm', 'sound', 'resources']);
});

test('host keeps the current click until a matching acknowledgement from its ready iframe', () => {
  const source = readFileSync(new URL('../src/extension/index.ts', import.meta.url), 'utf8')
    .replace(/\bexport function /g, 'function ')
    .replace('import.meta.url', 'extensionUrl');
  const origin = 'http://localhost', messages = [];
  const child = { postMessage: data => messages.push(data) };
  let panel, frame, activeCard;
  class Element extends EventTarget {
    dataset = {};
    append(...items) { this.children = [...(this.children ?? []), ...items]; }
    remove() {}
    focus() {}
    setAttribute() {}
    contains() { return false; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    closest(selector) {
      if (this === activeCard && ['[data-ygo-duel-launch]', '[data-ygo-duel-card]'].includes(selector)) return this;
      return null;
    }
  }
  panel = new Element();
  activeCard = new Element();
  const browser = new EventTarget(), document = new EventTarget();
  const events = new Map();
  const host = {
    chatId: 'A', chat: [{ mes: directive('第一次点击') }], extensionSettings: {}, saveSettingsDebounced() {},
    eventTypes: { CHAT_CHANGED: 'chat-change' },
    eventSource: { on: (name, callback) => events.set(name, callback), removeListener: name => events.delete(name) },
  };
  Object.assign(browser, { SillyTavern: { getContext: () => host }, isSecureContext: true, crypto });
  Object.assign(document, {
    body: new Element(), querySelector: () => panel,
    createElement(tag) {
      const element = new Element();
      if (tag === 'iframe') {
        frame = element;
        frame.contentWindow = child;
      }
      return element;
    },
  });
  const { onActivate, onDisable } = withImports(source, {
    nativeChatTargetKey, window: browser, document, location: { origin, protocol: 'http:' },
    Element, HTMLElement: Element, HTMLDialogElement: Element, Worker: class {},
    extensionUrl: origin + '/extensions/test/index.js', readDuelCardDirective: (_, chat) => parseDuelDirective(chat[0].mes),
    readActivePlayerDeckName: () => 'P1', syncDuelCardsInRoot() {}, readSettings: () => ({ manifestURL: origin + '/release.json' }),
    EXTENSION_ID: 'fake', EXTENSION_VERSION: 'test', RESOURCE_VERSION: 'test',
  }, '{ onActivate, onDisable }');
  const click = () => {
    const event = new Event('click');
    Object.defineProperty(event, 'target', { value: activeCard });
    document.dispatchEvent(event);
  };
  const post = (data, source = child) => {
    const event = new Event('message');
    Object.assign(event, { origin, source, data });
    browser.dispatchEvent(event);
  };
  onActivate();
  try {
    click();
    frame.dispatchEvent(new Event('load'));
    post({ type: 'mdpro3-duel:ready' }, {});
    assert.deepEqual(messages, []);
    const protocolMessages = () => messages.filter(m => m.type !== 'mdpro3-duel:host-visibility');
    post({ type: 'mdpro3-duel:ready' });
    const launch = protocolMessages()[0];
    assert.equal(launch.directive, host.chat[0].mes);
    assert.equal(launch.targetKey, chatKey('A'));
    assert.deepEqual(protocolMessages()[1], { type: 'mdpro3-duel:chat-updated', targetKey: chatKey('A') });
    host.chat = [{ mes: directive('第二次点击') }];
    click();
    const second = protocolMessages().at(-2);
    assert.notEqual(second.requestId, launch.requestId);
    post({ type: 'mdpro3-duel:launch-ack', targetKey: chatKey('A'), requestId: launch.requestId });
    events.get('chat-change')();
    assert.equal(protocolMessages().at(-2), second);
    post({ type: 'mdpro3-duel:launch-ack', targetKey: chatKey('A'), requestId: second.requestId });
    messages.length = 0;
    events.get('chat-change')();
    assert.deepEqual(protocolMessages(), [{ type: 'mdpro3-duel:chat-updated', targetKey: chatKey('A') }]);
  } finally { onDisable(); }
});
