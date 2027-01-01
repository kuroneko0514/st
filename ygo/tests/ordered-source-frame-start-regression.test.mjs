import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

registerHooks({
  resolve(s, c, next) {
    try {
      return next(s, c);
    } catch (e) {
      if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) return next(s + '.ts', c);
      throw e;
    }
  },
});

const { sourceDuelStartState } = await import('../src/core/duel/SourceDuelStart.ts');
const { sourceDuelOrderedState } = await import('../src/core/duel/SourceDuelOrderedEvents.ts');
const { NativeFieldBridge } = await import('../src/core/duel/NativeFieldBridge.ts');
const { SourceDuelSelectionLifecycle } = await import('../src/core/duel/SourceDuelSelectionLifecycle.ts');
const { nativeCardRecords } = await import('../src/core/duel/SourceCardHints.ts');
const { DuelCardAPI } = await import('../src/core/cards/DuelCardAPI.ts');
const { DuelCardRuntime, showsCardFront } = await import('../src/core/cards/DuelCardRuntime.ts');

const word = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
const ev = (index, bytes) => ({ index, opcode: bytes[0], raw: Buffer.from(bytes).toString('hex') });
const catalog = new Map([
  [89631139, { name: '青眼白龙', type: 17 }],
  [70791313, { name: '王立魔法图书馆', type: 33 }],
]);
const noopField = { reset() {}, damage() {}, recover() {}, lpUpdate() {}, win() {} };
const noopRuntimeSink = {
  setCounts() {},
  setHint() {},
  showHint() { return false; },
  playEffect() {},
  cancelEffects() {},
};

function makeRuntimeBridge() {
  const runtime = new DuelCardRuntime(noopRuntimeSink);
  const api = new DuelCardAPI();
  api.bind(runtime);
  const bridge = new NativeFieldBridge(api, noopField);
  return { runtime, api, bridge, dispose() { bridge.clear(); runtime.dispose(); } };
}

function makeQuery(index, afterIndex, triggerOpcode, viewer, player = 0, location = 4, code = 89631139) {
  return {
    index,
    afterIndex,
    triggerOpcode,
    chunkIndex: 0,
    viewer,
    ordinal: 0,
    player,
    location,
    flags: 0x91fff,
    cache: 0,
    raw: Buffer.from([6, player, location, ...word(16), ...word(3), ...word(code), player, location, 0, 1]).toString('hex'),
  };
}

function makeTurn1State(session = 'turn1-ordered-repro') {
  const draw0 = ev(0, [90, 0, 1, ...word(89631139)]);
  const draw1 = ev(1, [90, 1, 1, ...word(70791313)]);
  const newTurn = ev(2, [40, 0]);
  const newPhase = ev(3, [41, 4, 0]);
  // Confirm card in P0 hand (controller 0, location 2, sequence 0)
  const confirm = ev(4, [31, 0, 1, ...word(89631139), 0, 2, 0]);
  const summon = ev(5, [50, ...word(89631139), 0, 2, 0, 1, 0, 4, 0, 1, ...word(0x40)]);
  const summoned = ev(6, [61]);
  const query0 = makeQuery(0, 0, 90, 0, 0, 4, 89631139);
  const query1 = makeQuery(1, 6, 61, 0, 0, 4, 89631139);
  const query1v1 = makeQuery(2, 6, 61, 1, 0, 4, 89631139);
  return {
    session,
    turn: 1,
    turnPlayer: 0,
    phase: 4,
    lp: [8000, 8000],
    cards: [{ code: 89631139, name: '青眼白龙', controller: 0, location: 4, sequence: 0, position: 1 }],
    counts: [
      { 1: 39, 2: 0, 4: 1, 8: 0, 16: 0, 32: 0, 64: 0 },
      { 1: 39, 2: 1, 4: 0, 8: 0, 16: 0, 32: 0, 64: 0 },
    ],
    sourceInitialCounts: [[40, 0], [40, 0]],
    fieldEvents: [draw0, draw1, newTurn, newPhase, confirm, summon, summoned],
    sourceQueries: [query0, query1, query1v1],
    sourceResponses: [],
    messageCount: 7,
    responseCount: 0,
    prompt: null,
    winner: null,
  };
}

test('sourceDuelStartState omits raw side-input arrays and ordered metadata cleanly', () => {
  const raw = { ...makeTurn1State(), sourceEventViewer: 0, coreMessageCount: 7, sourceSelections: [] };
  const seed = sourceDuelStartState(raw);
  assert.equal(seed.sourceEventViewer, undefined);
  assert.equal(seed.coreMessageCount, undefined);
  assert.equal(seed.sourceQueries, undefined);
  assert.equal(seed.sourceSelections, undefined);
  assert.equal(seed.sourceResponses, undefined);
  assert.equal(seed.messageCount, 0);
  assert.deepEqual(seed.fieldEvents, []);
});

test('Turn 1 newDuel + ConfirmCards mid-playback selection never poisons previous frame or throws in setCounterState', async () => {
  const { runtime, bridge, dispose } = makeRuntimeBridge();
  try {
    const ledger = new SourceDuelSelectionLifecycle();
    const raw = ledger.attach(makeTurn1State('turn1-confirm-selection'));
    const initial = sourceDuelStartState(raw);
    bridge.apply(initial, 0);

    let current = initial;
    let confirmRelease;
    const frames = [];
    bridge.onEvent = event => {
      if (event.opcode === 31) {
        return new Promise(resolve => { confirmRelease = resolve; });
      }
      return 0;
    };
    bridge.onFrame = frame => {
      // Exact DuelBoard3D.vue onFrame contract: setCounterState -> nativeCardRecords -> sourceDuelOrderedState
      assert.doesNotThrow(() => nativeCardRecords(frame, catalog, 0));
      assert.equal(frame.sourceEventViewer, 0);
      assert.equal(frame.sourceQueries, undefined);
      assert.equal(frame.sourceSelections, undefined);
      assert.equal(frame.sourceResponses, undefined);
      current = ledger.frame(frame, 0);
      frames.push({
        messageCount: frame.messageCount,
        coreMessageCount: frame.coreMessageCount,
        lastOpcode: frame.fieldEvents.at(-1)?.opcode,
        queryCount: frame.fieldEvents.filter(e => e.sourceQueryIndex !== undefined).length,
      });
    };

    const done = bridge.present(raw, 0, false);
    for (let i = 0; i < 100 && !confirmRelease; i++) {
      bridge.playback.tick(1);
      await Promise.resolve();
    }
    assert.ok(confirmRelease, 'ConfirmCards event must pause playback');
    // Before core index 6 plays, query1 (afterIndex 6) must NOT leak into current frame
    assert.equal(current.fieldEvents.filter(e => e.sourceQueryIndex !== undefined).length, 1);

    const card = { code: 89631139, name: '青眼白龙', controller: 0, location: 2, sequence: 0, position: 1 };
    assert.equal(ledger.start(current, 0, card), true);
    const markedFrame = ledger.frame(current, 0);
    assert.doesNotThrow(() => {
      assert.equal(bridge.selection(markedFrame, 0), true);
    });
    assert.equal(runtime.inspect().cards.filter(c => c.forSelect).length, 1);

    confirmRelease();
    for (let i = 0; i < 500 && bridge.playback.playing; i++) {
      bridge.playback.tick(1);
      await Promise.resolve();
    }
    assert.equal(bridge.playback.playing, false);
    const final = await done;
    assert.equal(final.sourceEventViewer, 0);
    assert.equal(final.sourceQueries, undefined);
    assert.equal(final.sourceSelections, undefined);
    assert.equal(final.sourceResponses, undefined);
    assert.doesNotThrow(() => nativeCardRecords(final, catalog, 0));
    assert.ok(frames.length >= 9);
    assert.equal(final.fieldEvents.filter(e => e.sourceSelection).length, 1);
  } finally {
    dispose();
  }
});

test('selection() strips empty raw side-input arrays even when previous came from a raw zero-query snapshot', async () => {
  const { bridge, dispose } = makeRuntimeBridge();
  try {
    const ledger = new SourceDuelSelectionLifecycle();
    const base = {
      session: 'raw-zero-query-selection',
      turn: 1,
      turnPlayer: 0,
      phase: 4,
      lp: [8000, 8000],
      cards: [{ code: 89631139, name: '青眼白龙', controller: 0, location: 2, sequence: 0, position: 1 }],
      counts: [{ 1: 39, 2: 1, 4: 0, 8: 0, 16: 0, 32: 0, 64: 0 }, { 1: 40, 2: 0, 4: 0, 8: 0, 16: 0, 32: 0, 64: 0 }],
      sourceInitialCounts: [[40, 0], [40, 0]],
      fieldEvents: [ev(0, [90, 0, 1, ...word(89631139)])],
      sourceQueries: [],
      sourceSelections: [],
      sourceResponses: [],
      messageCount: 1,
      responseCount: 0,
      prompt: null,
      winner: null,
    };
    const next = ledger.attach({
      ...base,
      fieldEvents: [
        ev(0, [90, 0, 1, ...word(89631139)]),
        ev(1, [31, 0, 1, ...word(89631139), 0, 2, 0]),
        ev(2, [41, 128, 0]),
      ],
      messageCount: 3,
    });
    bridge.apply(base, 0);
    let release;
    let current = base;
    bridge.onEvent = e => (e.opcode === 31 ? new Promise(r => { release = r; }) : 0);
    bridge.onFrame = frame => {
      assert.doesNotThrow(() => nativeCardRecords(frame, catalog, 0));
      current = ledger.frame(frame, 0);
    };
    const done = bridge.present(next, 0, false);
    for (let i = 0; i < 50 && !release; i++) {
      bridge.playback.tick(1);
      await Promise.resolve();
    }
    assert.ok(release);
    assert.equal(ledger.start(current, 0, base.cards[0]), true);
    const marked = ledger.frame(current, 0);
    assert.equal(bridge.selection(marked, 0), true);
    release();
    for (let i = 0; i < 200 && bridge.playback.playing; i++) {
      bridge.playback.tick(1);
      await Promise.resolve();
    }
    const final = await done;
    assert.equal(final.sourceEventViewer, 0);
    assert.equal(final.sourceQueries, undefined);
    assert.equal(final.sourceSelections, undefined);
    assert.equal(final.sourceResponses, undefined);
    assert.doesNotThrow(() => nativeCardRecords(final, catalog, 0));
  } finally {
    dispose();
  }
});

test('viewer switch from raw empty-array previous state into ordered state strips raw arrays cleanly', async () => {
  const { bridge, dispose } = makeRuntimeBridge();
  try {
    const raw = makeTurn1State('viewer-switch-empty-arrays');
    const prevWithEmptyArrays = {
      ...sourceDuelStartState(raw),
      sourceQueries: [],
      sourceSelections: [],
      sourceResponses: [],
    };
    bridge.apply(prevWithEmptyArrays, 0);
    const seen = [];
    bridge.onFrame = frame => {
      assert.equal(frame.sourceEventViewer, 1);
      assert.equal(frame.sourceQueries, undefined);
      assert.equal(frame.sourceSelections, undefined);
      assert.equal(frame.sourceResponses, undefined);
      assert.doesNotThrow(() => nativeCardRecords(frame, catalog, 1));
      seen.push(frame.messageCount);
    };
    const done = bridge.present(raw, 1, false);
    for (let i = 0; i < 500 && bridge.playback.playing; i++) {
      bridge.playback.tick(1);
      await Promise.resolve();
    }
    const final = await done;
    assert.equal(final.sourceEventViewer, 1);
    assert.ok(seen.length > 0);
  } finally {
    dispose();
  }
});

test('raw -> ordered same-viewer promotion replays newly anchored completed sourceResponse without skipping it', async () => {
  const { bridge, dispose } = makeRuntimeBridge();
  try {
    const prev = {
      session: 'raw-to-ordered-response',
      turn: 1,
      turnPlayer: 0,
      phase: 4,
      lp: [8000, 8000],
      cards: [{ code: 89631139, name: '青眼白龙', controller: 0, location: 2, sequence: 0, position: 1 }],
      counts: [{ 1: 39, 2: 1, 4: 0, 8: 0, 16: 0, 32: 0, 64: 0 }, { 1: 40, 2: 0, 4: 0, 8: 0, 16: 0, 32: 0, 64: 0 }],
      sourceInitialCounts: [[40, 0], [40, 0]],
      fieldEvents: [ev(0, [90, 0, 1, ...word(89631139)]), ev(1, [40, 0])],
      sourceQueries: [],
      sourceSelections: [],
      sourceResponses: [],
      messageCount: 2,
      responseCount: 0,
      prompt: null,
      winner: null,
    };
    const next = {
      ...prev,
      fieldEvents: [...prev.fieldEvents, ev(2, [41, 4, 0])],
      sourceResponses: [{
        index: 0,
        responseIndex: 0,
        afterIndex: 1,
        messageCount: 2,
        player: 0,
        phase: 'completed',
        boundary: 'set_responseb_returned',
        id: 'raw-to-ordered-response:1',
        raw: '00000000',
      }],
      messageCount: 3,
      responseCount: 1,
    };
    bridge.apply(prev, 0);
    const frames = [];
    bridge.onFrame = frame => {
      assert.equal(frame.sourceEventViewer, 0);
      assert.equal(frame.sourceQueries, undefined);
      assert.equal(frame.sourceSelections, undefined);
      assert.equal(frame.sourceResponses, undefined);
      assert.doesNotThrow(() => nativeCardRecords(frame, catalog, 0));
      frames.push(frame.fieldEvents.at(-1));
    };
    const done = bridge.present(next, 0, false);
    for (let i = 0; i < 200 && bridge.playback.playing; i++) {
      bridge.playback.tick(1);
      await Promise.resolve();
    }
    await done;
    assert.equal(frames.some(e => e?.sourceResponse?.responseIndex === 0), true);
    assert.equal(frames.some(e => e?.opcode === 41), true);
  } finally {
    dispose();
  }
});

test('SourceDuelOrderedEvents fail-fast invariant still rejects mixed or cross-viewer derived frames', () => {
  const ordered = sourceDuelOrderedState(makeTurn1State('fail-fast-check'), 0);
  assert.equal(ordered.sourceEventViewer, 0);
  assert.throws(() => sourceDuelOrderedState(ordered, 1), /Ordered source frame requires original input to change viewer/);
  assert.throws(() => sourceDuelOrderedState({ ...ordered, sourceQueries: [] }, 0), /Ordered source frame requires original input without raw side inputs/);
  assert.throws(() => sourceDuelOrderedState({ ...ordered, sourceSelections: [] }, 0), /Ordered source frame requires original input without raw side inputs/);
  assert.throws(() => sourceDuelOrderedState({ ...ordered, sourceResponses: [] }, 0), /Ordered source frame requires original input without raw side inputs/);
});

test('DuelBoard3D and NativeDuelControls preserve viewer alignment and session recovery boundaries', () => {
  const board = readFileSync('src/components/DuelBoard3D.vue', 'utf8');
  const controls = readFileSync('src/components/NativeDuelControls.vue', 'utf8');
  assert.match(board, /scene3D\?\.cardModels\.setCounterState\(frame, player\)/);
  assert.match(board, /if \(!nativeState\?\.session\) return;/);
  assert.match(controls, /prompt\.value\?\.player \?\? state\.value\?\.sourceEventViewer \?\? viewPlayer\.value/);
  assert.match(controls, /session: '', prompt: null, sourceEventViewer: undefined/);
});

function history(session, packets, extra = {}) {
  return { ...makeTurn1State(session), sourceQueries: [], fieldEvents: packets.map((b, i) => ev(i, b)),
    messageCount: packets.length, ...extra };
}
async function play(bridge, state, viewer = 0) {
  const done = bridge.present(state, viewer);
  for (let i = 0; i < 200 && bridge.playback.playing; i++) bridge.playback.tick(1);
  assert.equal(bridge.playback.playing, false);
  return done;
}
const response = (player, afterIndex) => ({
  index: player, responseIndex: player, player, afterIndex, messageCount: afterIndex + 1,
  phase: 'completed', boundary: 'set_responseb_returned', id: 'response-' + player, raw: '00',
});

test('divergent raw/ordered prefixes reset to the authoritative snapshot without replaying turns or counters', async t => {
  const { bridge, dispose } = makeRuntimeBridge();
  t.after(dispose);
  const seen = [];
  bridge.onEvent = e => { seen.push(e.opcode); };
  bridge.onFrame = frame => nativeCardRecords(frame, catalog, 0);
  const packets = [[35, 0], [101, 1, 0, 0, 4, 0, 1, 0], [40, 0], [102, 1, 0, 0, 4, 0, 1, 0]];
  for (const mode of ['query', 'response', 'changed', 'reverse']) {
    const previous = history(mode, packets);
    const next = history(mode, [...packets, [91, 0, ...word(500)]], { lp: [7500, 8000] });
    if (mode === 'reverse') previous.sourceQueries = [makeQuery(0, 0, 35, 0)];
    else if (mode === 'response') next.sourceResponses = [response(0, 0)];
    else next.sourceQueries = [makeQuery(0, 0, 35, mode === 'query' ? 0 : 1)];
    if (mode === 'changed' || mode === 'reverse') next.fieldEvents[2] = ev(2, [40, 1]);
    bridge.apply(previous);
    seen.length = 0;
    const committed = await play(bridge, next);
    assert.deepEqual(seen, [], mode);
    assert.equal(bridge.cursor, committed.messageCount - 1);
    assert.deepEqual(bridge.lp, next.lp);
    await play(bridge, { ...next, fieldEvents: [...next.fieldEvents, ev(5, [41, 4, 0])], messageCount: 6 });
    assert.deepEqual(seen, [41]);
  }
});

for (const viewer of [0, 1]) test('ordered to raw aligns core cursor and clears metadata for viewer ' + viewer, async t => {
  const { bridge, dispose } = makeRuntimeBridge();
  t.after(dispose);
  const packets = [[35, 0], [40, 0]];
  bridge.apply(history('reverse-' + viewer, packets, {
    sourceQueries: [makeQuery(0, 0, 35, 0)], sourceResponses: [response(0, 1)],
  }));
  const frames = [];
  bridge.onFrame = frame => frames.push(frame);
  packets.push([91, 0, ...word(600)]);
  await play(bridge, history('reverse-' + viewer, packets, { lp: [7400, 8000] }), viewer);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].lifeChange.from, 8000);
  assert.deepEqual(frames[0].lp, [7400, 8000]);
  assert.equal(frames[0].sourceEventViewer, undefined);
  assert.equal(frames[0].coreMessageCount, undefined);
  assert.deepEqual(frames[0].fieldEvents.map(e => e.opcode), [35, 40, 91]);
  await play(bridge, history('reverse-' + viewer, [...packets, [41, 4, 0]], { lp: [7400, 8000] }), 1 - viewer);
  assert.deepEqual(frames.map(f => f.messageCount), [3, 4]);
});

test('selection ledger rejects derived input atomically, strips empty prefixes and projects the other seat up to cutoff', () => {
  const ledger = new SourceDuelSelectionLifecycle();
  const input = ledger.attach(history('ledger', [[90, 0, 1, ...word(42)], [90, 1, 1, ...word(43)], [35, 0]], {
    sourceQueries: [makeQuery(0, 0, 90, 0), makeQuery(1, 1, 90, 1), makeQuery(2, 2, 35, 1)],
    sourceResponses: [response(0, 1), response(1, 1)],
  }));
  const prefix = { ...input, fieldEvents: input.fieldEvents.slice(0, 2), messageCount: 2 };
  const ordered = sourceDuelOrderedState(prefix, 0);
  for (const key of ['sourceQueries', 'sourceResponses', 'sourceSelections'])
    assert.throws(() => ledger.frame({ ...ordered, [key]: [] }, 0), /without raw side inputs/);
  const empty = ledger.frame(sourceDuelStartState(input), 1);
  assert.equal(empty.sourceEventViewer, 1);
  assert.equal(empty.coreMessageCount, 0);
  assert.deepEqual(empty.fieldEvents, []);
  assert.equal(sourceDuelOrderedState(empty, 1), empty);
  assert.ok(ledger.start(prefix, 1, { controller: 1, location: 2, sequence: 0 }, 2));
  assert.throws(() => ledger.attach({ ...ordered, session: 'poison' }), /requires raw input/);
  assert.equal(ledger.revision, 1);
  const projected = ledger.frame(ordered, 1);
  assert.deepEqual(projected.fieldEvents.map(e => e.opcode), [90, 90, 6, 0, 0]);
  assert.equal(projected.fieldEvents[2].sourceQueryIndex, 1);
  assert.equal(projected.fieldEvents[3].sourceResponse.player, 1);
  assert.equal(projected.fieldEvents[4].sourceSelection.viewer, 1);
  assert.equal(projected.coreMessageCount, 2);
  assert.ok(ledger.start(ordered, 0, { controller: 0, location: 2, sequence: 0 }, 3));
  input.sourceResponses[0].raw = 'bad';
  assert.throws(() => ledger.frame(ordered, 0), /Invalid ordered source response/);
  input.sourceResponses[0].raw = '00';
  assert.equal(ledger.frame(ordered, 0).fieldEvents.at(-1).sourceSelection.viewer, 0);
});

for (const viewer of [0, 1]) test('manual DRAW keeps private hands hidden during movement and at commit for seat ' + viewer, async t => {
  const { bridge, runtime, dispose } = makeRuntimeBridge();
  t.after(dispose);
  const cards = [0, 1].flatMap(controller => [0, 1].map(sequence => ({
    controller, sequence, location: 2, code: 42 + controller + sequence * 10, position: sequence ? 1 : 2, name: '',
  })));
  const draws = [0, 1].map(side => [90, side, 2, ...word(42 + side), ...word(0x80000000 + 52 + side)]);
  const raw = history('draw-' + viewer, [...draws, [40, 0]], { cards });
  bridge.apply(sourceDuelStartState(raw), viewer);
  function checkHands() {
    const hand = runtime.inspect().cards.filter(c => c.location === 2);
    assert.equal(hand.length, 4);
    for (const c of hand) {
      const open = c.controller === viewer || c.sequence === 1;
      assert.equal(c.code, open ? 42 + c.controller + c.sequence * 10 : 0);
      assert.equal(showsCardFront(c, viewer), open);
    }
  }
  let checked = false;
  bridge.onEvent = e => { if (e.opcode === 40) { checkHands(); checked = true; } };
  await play(bridge, raw, viewer);
  assert.ok(checked);
  checkHands();
});

test('opening damage starts at standard or packet LP, never the post-damage snapshot', async t => {
  const { bridge, dispose } = makeRuntimeBridge();
  t.after(dispose);
  for (const length of [0, 18, 19]) {
    const initial = length ? [12000, 4000] : [8000, 8000];
    const start = [4, 0, ...(length === 19 ? [3] : []), ...initial.flatMap(word), ...word(40), ...word(40)];
    const raw = history('lp-' + length, [...(length ? [start] : []), [100, 0, ...word(500)]],
      { lp: [initial[0] - 500, initial[1]], lifeChange: { id: 'stale' } });
    const seed = sourceDuelStartState(raw);
    assert.deepEqual(seed.lp, initial);
    assert.equal(seed.lifeChange, undefined);
    bridge.apply(seed);
    const changes = [];
    bridge.onFrame = f => { if (f.lifeChange) changes.push([f.lifeChange.from, f.lifeChange.to]); };
    await play(bridge, raw);
    assert.deepEqual(changes, [[initial[0], raw.lp[0]]]);
  }
});

const controlsSource = readFileSync('src/components/NativeDuelControls.vue', 'utf8');
const boardSource = readFileSync('src/components/DuelBoard3D.vue', 'utf8');
const ref = value => ({ value });
const noop = () => {};
function componentPart(source, start, end, bindings, result) {
  const i = source.indexOf(start), j = source.indexOf(end, i);
  assert.ok(i >= 0 && j > i, start);
  return Function(...Object.keys(bindings), stripTypeScriptTypes(source.slice(i, j), { mode: 'transform' })
    + '\nreturn ' + result)(...Object.values(bindings));
}

test('debug prompts follow the current seat and the LP preview retains its original viewer across nextTick', async () => {
  const view = ref(1), state = ref(sourceDuelOrderedState(makeTurn1State('preview'), 1));
  const effectPreviewMode = ref('actions');
  const effect = componentPart(controlsSource, 'const effectPreviewState =', 'function finishEffectPreview',
    { computed: f => f, view, state, knownCards: ref(state.value.cards), effectPreviewMode,
      effectPreviewCandidates: ref([]) }, 'effectPreviewState');
  for (const mode of ['actions', 'materials', 'yesno', 'chain']) {
    effectPreviewMode.value = mode;
    const preview = effect();
    assert.equal(preview.prompt.player, 1);
    assert.equal(sourceDuelOrderedState(preview, view.value), preview);
  }
  const life = componentPart(controlsSource, 'const lifePreviewState =', 'const cinematicSample',
    { shallowRef: ref, ref, state, view, nextTick: () => { view.value = 0; } },
    '{previewLife,lifePreviewViewer,lifePreviewState}');
  await life.previewLife(1, 500);
  assert.equal(life.lifePreviewViewer.value, 1);
  assert.equal(sourceDuelOrderedState(life.lifePreviewState.value, life.lifePreviewViewer.value).lp[1], 8500);
  assert.match(controlsSource, /:state="effectPreviewState"\s+:viewer="view"/);
  assert.match(controlsSource, /:state="lifePreviewState"\s+:viewer="lifePreviewViewer"/);
});

test('retry restores a post-commit selection from the latest raw ledger and refuses expired sessions', async t => {
  const { bridge, runtime, dispose } = makeRuntimeBridge();
  t.after(dispose);
  const hand = { controller: 1, location: 2, sequence: 0, position: 2, name: '', code: 42 };
  const ledger = new SourceDuelSelectionLifecycle();
  const raw = history('recover', [[90, 1, 1, ...word(42)]], { cards: [hand], sourceQueries: [makeQuery(0, 0, 90, 1)] });
  const nativeState = ledger.attach(raw), state = ref(ledger.frame(nativeState, 1));
  assert.ok(ledger.start(state.value, 1, hand));
  state.value = ledger.frame(state.value, 1);
  assert.deepEqual(nativeState.sourceSelections, []);
  const currentRecoverableState = componentPart(controlsSource, 'function currentRecoverableState', 'async function restorePresentation',
    { selectionLifecycle: ledger, state, view: ref(1), disposed: false, interrupted: ref(null) }, 'currentRecoverableState');
  const sceneError = ref('lost'), calls = [];
  const retry = componentPart(boardSource, 'async function retrySceneInitialization', 'function onResourcesRetried', {
    mounted: true, sceneError, retryingScene: ref(false), nativeState, tossViewer: ref(0),
    nativeMode: ref(true), presentationPaused: ref(false), scene3D: {}, nativeBridge: bridge,
    nativeControls: ref({ currentRecoverableState, restorePresentation: async () => false }),
    nativeInteraction: null, disposeScene: () => bridge.clear(), selectableZones: [], setNativePlaces: noop,
    initializeScene() { sceneError.value = ''; },
    async presentNativeState(snapshot, viewer, resync) {
      calls.push([snapshot.sourceEventViewer, snapshot.sourceSelections.length, viewer, resync]);
      await bridge.present(snapshot, viewer, resync);
      return { status: 'completed' };
    },
  }, 'retrySceneInitialization');
  await retry(true);
  assert.deepEqual(calls, [[undefined, 1, 1, true]]);
  assert.equal(runtime.inspect().cards.filter(c => c.forSelect).length, 1);
  state.value = { ...state.value, session: '' };
  assert.equal(currentRecoverableState(), undefined);
});

test('new duel builds confirmation relations from an empty seed, resync rebuilds from the complete chain', async () => {
  const { NativeCardRelations } = await import('../src/core/duel/NativeCardRelations.ts');
  const raw = history('intro-chain', [[70, ...word(42), 0, 4, 0, 1, ...Array(8).fill(0)], [71, 1]]);
  for (const resync of [false, true]) {
    const relations = new NativeCardRelations(), rebuilt = [], nativeMode = ref(true);
    const confirmations = {
      rebuild(snapshot) { rebuilt.push(snapshot.messageCount); relations.rebuild(snapshot.fieldEvents); },
      event: e => relations.event(e), seedCards: noop, setCatalog: noop, prepare: noop,
    };
    const effects = { clear: noop, seedCards: noop, seedState: noop, prepare: noop, setCatalog: noop,
      event: noop, startDuel: noop };
    const scene3D = { ready: Promise.resolve(), phaseButton: {}, resetHandInteraction: noop,
      messages: { setPaused: noop, cancel: noop }, frameProfile: { capture: {} },
      cinematics: effects, duelEffects: effects, chainSpots: effects, confirmations,
      cardModels: { setStatusCatalog: noop, setDisquietState: noop, decks: { showEntrance: noop } },
      peripherals: { endGuide: noop, event: noop } };
    const nativeBridge = { apply: noop, present(snapshot) {
      if (!resync) for (const e of snapshot.fieldEvents) nativeBridge.onEvent(e);
      nativeMode.value = false;
      return snapshot;
    } };
    const present = componentPart(boardSource, 'async function playNativeState', 'function applyNativeSelection', {
      scene3D, nativeBridge, nativeMode, nativeState: null, presentEpoch: 1, tossViewer: ref(0), tossEnabled: ref({}),
      introActive: ref(false), minimal: ref(false), resumePlayback: noop, setDuelAccelerating: noop, duelAutoAcc: ref(false),
      fieldBgmPlayer: { stopBgm: noop, playBgmNormal: noop }, nearTheme: ref(''), waitPresentation: noop,
      nativeFaces: { catalog: () => catalog }, sourceDuelStartState, flushPresentationWaits: noop,
      closeConfirmation: noop, playablePrompt: '',
    }, 'playNativeState');
    await present(1, raw, 0, resync, noop);
    assert.deepEqual(rebuilt, [resync ? 2 : 0]);
    assert.equal(relations.activationCode(1), 42);
    assert.equal(relations.activationCode(2), undefined);
  }
});
