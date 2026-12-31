import test from 'node:test';
import * as THREE from 'three';
import { intBytes, splitMessages } from '../experiments/browser-duel/live/protocol.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks, stripTypeScriptTypes } from 'node:module';
import { computed, nextTick, reactive, ref, shallowRef, toRaw, watch } from 'vue';
import { parse } from 'vue/compiler-sfc';
registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); } catch (error) {
      if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return next(specifier + '.ts', context);
      throw error;
    }
  },
});
const { addressKey, visibleCard } = await import('../src/core/duel/NativeDuelClient.ts');
const references = await import('../src/core/duel/SourceCardReference.ts');
const { nativeInteractionState } = await import('../src/core/duel/NativeInteractionState.ts');
const { sourceCardExpand } = await import('../src/core/duel/SourceCardExpand.ts');
const { isPositiveTimeScale, sourceDuelFrame } = await import('../src/core/renderer/SourceFrameClock.ts');

const require = createRequire(new URL('../../package.json', import.meta.url));
const ts = require('typescript');
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

function compile(source) {
  return ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
}

function loadCore(file, imports = {}) {
  const module = { exports: {} };
  const localRequire = specifier => {
    if (specifier in imports) return imports[specifier];
    if (specifier.endsWith('.json') && specifier.startsWith('../../../assets/')) {
      return JSON.parse(read(specifier.replace('../../../', '')));
    }
    return {};
  };
  new Function('require', 'module', 'exports', compile(read('src/core/' + file + '.ts')))(
    localRequire,
    module,
    module.exports,
  );
  return module.exports;
}

function sfcScript(file) {
  return parse(read(file)).descriptor.scriptSetup.content;
}

function sliceBetween(src, start, end) {
  const from = src.indexOf(start);
  assert.ok(from >= 0, `missing slice start: ${start}`);
  const to = end ? src.indexOf(end, from) : src.length;
  assert.ok(to > from, `missing slice end: ${end}`);
  return src.slice(from, to);
}

function promptUI(viewer, cards, prompt) {
  const script = sfcScript('src/components/SourceDuelUI.vue');
  const code = sliceBetween(script, 'const viewerSeat', 'const sourceLog')
    + sliceBetween(script, 'function canInspect', 'const drawerCards')
    + sliceBetween(script, 'const prompt = computed', 'const locationCount')
    + sliceBetween(script, 'const selectionEntries = computed', 'const sameGroup');
  const props = reactive({
    viewer, preview: null, state: { cards, prompt },
    candidates: [...(prompt?.cards ?? []), ...(prompt?.selected ?? [])],
  });
  const provided = new Map();
  const env = {
    ...references, computed, props, provide: (key, value) => provided.set(key, value),
    visibleCard, addressKey, toRaw, logPreview: ref(null), deckKnowledge: ref(new Map()),
    cardCatalog: shallowRef(new Map()),
  };
  const ui = Function(...Object.keys(env), stripTypeScriptTypes(code, { mode: 'transform' })
    + '\nreturn { canInspect, displayCard, canPreview, prompt, selectionEntries };')(...Object.values(env));
  function expand(card) {
    const source = sliceBetween(sfcScript('src/components/SourceCardExpand.vue'), 'const inheritedViewer', 'const unitValue');
    return Function('props', 'computed', 'inject', 'sourceCardExpand',
      stripTypeScriptTypes(source, { mode: 'transform' }) + '\nreturn model.value;')(
      { card }, computed, key => provided.get(key), sourceCardExpand);
  }
  return { props, ui, expand };
}

for (const viewer of [0, 1]) {
  test(`seat ${viewer}: MSG_SELECT_TRIBUTE opponent face-up monsters resolve live position while face-down monsters stay hidden`, () => {
    const opp = 1 - viewer;
    const faceUpAtk = { controller: opp, location: 4, sequence: 0, position: 1, code: 89631139, name: '青眼白龙' };
    const faceUpDef = { controller: opp, location: 4, sequence: 1, position: 4, code: 14558127, name: '灰流丽' };
    const faceDownDef = { controller: opp, location: 4, sequence: 2, position: 8, code: 23434538, name: '增殖的G' };
    const ownHand = { controller: viewer, location: 2, sequence: 0, position: 1, code: 24203749, name: '天下独步之大义贼' };

    const { props, ui } = promptUI(viewer, [faceUpAtk, faceUpDef, faceDownDef, ownHand]);

    // SelectTribute strips position (wire byte 4 is release_param / tribute count).
    const tributeAtk = { controller: opp, location: 4, sequence: 0, code: 89631139, name: '青眼白龙', tribute: 1 };
    const tributeDef = { controller: opp, location: 4, sequence: 1, code: 14558127, name: '灰流丽', tribute: 1 };
    const tributeSet = { controller: opp, location: 4, sequence: 2, code: 23434538, name: '增殖的G', tribute: 1 };
    const tributeHand = { controller: viewer, location: 2, sequence: 0, code: 24203749, name: '天下独步之大义贼', tribute: 1 };

    assert.equal(ui.canInspect(tributeAtk), true);
    const shownAtk = ui.displayCard(tributeAtk);
    assert.equal(shownAtk.code, 89631139);
    assert.equal(shownAtk.name, '青眼白龙');
    assert.equal(shownAtk.position, 1);

    props.preview = shownAtk;
    assert.equal(ui.canPreview.value, true);

    assert.equal(ui.canInspect(tributeDef), true);
    const shownDef = ui.displayCard(tributeDef);
    assert.equal(shownDef.code, 14558127);
    assert.equal(shownDef.position, 4);

    assert.equal(ui.canInspect(tributeSet), false);
    const hiddenSet = ui.displayCard(tributeSet);
    assert.equal(hiddenSet.code, 0);
    assert.equal(hiddenSet.name, '未公开卡片');
    assert.equal(hiddenSet.position, 8);
    props.preview = hiddenSet;
    assert.equal(ui.canPreview.value, false);

    assert.equal(ui.canInspect(tributeHand), true);
    assert.equal(ui.displayCard(tributeHand).code, 24203749);
  });
}

const monster = { controller: 1, location: 4, sequence: 0, code: 89631139, position: 4,
  name: '青眼白龙', description: '当前文本', attack: 3500, defense: 2600, level: 8, rank: 3 };
const hidden = { ...monster, sequence: 1, position: 8, name: 'secret', description: 'secret', attack: 7777 };
const wire = card => [...intBytes(card.code), card.controller, card.location, card.sequence];
function decode(bytes) {
  const messages = splitMessages(Uint8Array.from(bytes));
  assert.equal(messages.length, 1);
  return messages[0].prompt;
}

for (const opcode of [20, 23]) {
  test(`wire ${opcode} → prompt → selection and preview preserve contributions and redact private stats`, () => {
    const prompt = decode(opcode === 20
      ? [20, 0, 1, 1, 2, 2, ...wire(monster), 2, ...wire(hidden), 1]
      : [23, 0, 0, ...intBytes(7), 1, 2, 1, ...wire(monster), ...intBytes(0x40003), 1, ...wire(hidden), ...intBytes(4)]);
    const first = prompt.mandatory?.[0] ?? prompt.cards[0];
    assert.equal(first.position, undefined);
    const { ui, props, expand } = promptUI(0, [hidden, monster], prompt);
    const [shown, set] = ui.selectionEntries.value;
    assert.equal(shown.locked, opcode === 23);
    assert.equal(shown.index, opcode === 23 ? -1 : 0);
    assert.deepEqual(shown.card, { ...first, ...monster });
    assert.equal(shown.card[opcode === 20 ? 'tribute' : 'parameter'], opcode === 20 ? 2 : 0x40003);
    assert.equal(set.card.position, 8);
    assert.equal(set.card.code, 0);
    assert.equal(set.card.name, '未公开卡片');
    assert.equal(set.card.attack, undefined);
    assert.equal(set.card.description, undefined);
    assert.equal(set.card[opcode === 20 ? 'tribute' : 'parameter'], opcode === 20 ? 1 : 4);
    assert.equal(ui.prompt.value.cards.at(-1).code, 0);
    assert.ok(!JSON.stringify(ui.prompt.value).includes('secret'));
    props.preview = shown.card;
    assert.equal(ui.canPreview.value, true);
    assert.equal(expand(shown.card).code, monster.code);
    props.state.cards[1] = { ...monster, position: 8 };
    assert.equal(ui.canPreview.value, false);
    assert.equal(first.position, undefined);
    assert.equal(prompt.cards.at(-1).code, hidden.code);
  });
}

for (const opcode of [10, 11]) {
  test(`wire ${opcode} visible choice reaches SourceCardExpand with its live position`, () => {
    const prompt = decode(opcode === 10
      ? [10, 0, 0, 1, ...wire(monster), 1, 0, 1]
      : [11, 0, 0, 0, 0, 0, 0, 1, ...wire(monster), ...intBytes(55), 0, 1, 0]);
    const { ui, props, expand } = promptUI(0, [monster], prompt);
    const choice = ui.prompt.value.choices[0];
    assert.equal(choice.value, prompt.choices[0].value);
    assert.equal(choice.card.position, 4);
    assert.equal(choice.card.attack, monster.attack);
    assert.equal(opcode === 10 ? choice.card.direct : choice.card.description, opcode === 10 ? true : 55);
    props.preview = choice.card;
    assert.equal(ui.canPreview.value, true);
    assert.equal(expand(choice.card).code, monster.code);
    assert.equal(prompt.choices[0].card.position, undefined);
  });
}

test('address identity, explicit position, protocol fields, virtual cards and deck permission are independent', () => {
  const { buildLiveCardIndex, resolveLiveCardReference, projectDisplayCard } = references;
  const fields = { baseAttack: 0, baseDefense: 10, link: 2, linkMarker: 5, type: 1, attribute: 2,
    race: 3, lscale: 4, rscale: 5, alias: 6, renamed: false, status: 7 };
  const protocol = { tribute: 1, parameter: 2, available: 3, flag: 4, forced: false, direct: true, descriptionId: 80 };
  const ref = { ...monster, ...protocol, position: 1, attack: 0, name: 'wire', description: 'print' };
  const liveIndex = buildLiveCardIndex([{ ...monster, ...fields, tribute: 99, overlays: [123] }]);
  const ctx = { liveIndex, viewer: 0 };
  assert.deepEqual(resolveLiveCardReference(ref, liveIndex), { ...ref, attack: monster.attack, ...fields });
  for (const code of [0, 123]) {
    const other = { ...ref, code, position: undefined };
    assert.equal(resolveLiveCardReference(other, liveIndex).position, undefined);
    assert.equal(projectDisplayCard(other, ctx).code, 0);
  }
  for (const location of [0, 2048, 132]) {
    const wire = { ...ref, location, position: 2 };
    const index = buildLiveCardIndex([{ ...wire, attack: 9000 }]);
    assert.equal(resolveLiveCardReference(wire, index), wire);
  }
  const deck = { ...ref, location: 1 };
  const deckKnowledge = new Map([[addressKey(deck), deck.code]]);
  assert.equal(projectDisplayCard(deck, { ...ctx, deckKnowledge }).code, deck.code);
  deckKnowledge.clear();
  assert.equal(projectDisplayCard(deck, { ...ctx, deckKnowledge }).code, 0);
});

test('native selection geometry checks identity for candidates and mandatory entries', () => {
  const prompt = { kind: 'cards', opcode: 15, cards: [{ ...monster, position: undefined, code: 9 }],
    mandatory: [{ ...hidden, position: undefined }] };
  const state = { prompt, cards: [monster, hidden] };
  const positions = () => nativeInteractionState(state, [], [], null, null, false).cards.map(c => c.card.position);
  assert.deepEqual(positions(), [1, 8]);
  prompt.cards[0].code = monster.code;
  prompt.mandatory[0].code = 0;
  assert.deepEqual(positions(), [4, 1]);
});

for (const file of ['SourceSelectCardItem', 'SourceCardList']) {
  test(`${file} face-down icon excludes material indexes 0 and 2`, () => {
    const template = parse(read(`src/components/${file}.vue`)).descriptor.template.content;
    const predicate = template.match(/<img\s+v-if="([^"]+)"[^>]*alt="非公开表示"/)[1];
    const showsBack = Function('card', 'return !!(' + predicate + ')');
    assert.equal(showsBack(hidden), true);
    for (const position of [0, 2]) assert.equal(showsBack({ ...monster, location: 132, position }), false);
  });
}

function setupAudio(t) {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const savedDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const savedAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  const savedStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  const sources = [];
  let decodeGate = null;

  class FakeAudioContext {
    state = 'running';
    currentTime = 10;
    createGain() {
      return { gain: { value: 1 }, connect() {}, disconnect() {} };
    }
    createBufferSource() {
      const rateCalls = [];
      const src = {
        buffer: null,
        playbackRate: {
          value: 1,
          setValueAtTime(v) {
            this.value = v;
            rateCalls.push(v);
          },
        },
        rateCalls,
        starts: [],
        connect() {},
        disconnect() {},
        stop() { this.stopped = true; },
        start(when = 0, offset = 0) {
          this.starts.push({ when, offset });
        },
        onended: null,
      };
      sources.push(src);
      return src;
    }
    async decodeAudioData() {
      if (decodeGate) {
        const gate = decodeGate;
        decodeGate = null;
        return await gate();
      }
      return { length: 48000 * 3, numberOfChannels: 2, duration: 3.0 };
    }
  }

  class FakeAudio {
    paused = true;
    ended = false;
    volume = 1;
    playbackRate = 1;
    currentTime = 0;
    duration = 3.0;
    async play() {
      this.paused = false;
    }
    pause() {
      this.paused = true;
    }
    removeAttribute() {}
    load() {}
  }

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: Object.assign(new EventTarget(), { AudioContext: FakeAudioContext }),
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: Object.assign(new EventTarget(), { hidden: false }),
  });
  Object.defineProperty(globalThis, 'Audio', { configurable: true, writable: true, value: FakeAudio });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: { getItem: () => null, setItem() {} },
  });
  t.after(() => {
    for (const [k, d] of [
      ['window', savedWindow],
      ['document', savedDoc],
      ['Audio', savedAudio],
      ['localStorage', savedStorage],
    ]) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete globalThis[k];
    }
  });

  const { FieldSoundPlayer } = loadCore('audio/FieldSoundPlayer', {
    '../resources/ResourceConfig': { assetURL: p => p },
    '../resources/ResourceLoader': {
      resourceFetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) }),
      resourceObjectURL: async url => 'blob:' + url,
    },
  });

  const player = FieldSoundPlayer.getInstance();
  t.after(() => player.dispose());
  return { player, sources, FakeAudio, advance: ms => { now += ms; }, decode: fn => { decodeGate = fn; } };
}

test('FieldSoundPlayer scales duel SFX playbackRate, dedup window, live updates and cold-load offset while keeping UI sounds at 1x', async t => {
  const { player, sources, advance, decode } = setupAudio(t);
  player.setPlaybackSpeed(2);
  assert.equal(player.getPlaybackSpeed(), 2);

  // 1. Scaled duel SFX plays at 2x; UI SFX stays at 1x.
  assert.equal(await player.playSound('SE_CARDVIEW_01', 1, () => true, { scaled: true }), true);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].playbackRate.value, 2);
  assert.deepEqual(sources[0].starts, [{ when: 0, offset: 0 }]);

  assert.equal(await player.playSound('SE_MENU_DECIDE'), true);
  assert.equal(sources.length, 2);
  assert.equal(sources[1].playbackRate.value, 1);

  // 2. Live speed change updates active scaled source only, never unscaled UI source.
  player.setPlaybackSpeed(3);
  assert.equal(sources[0].playbackRate.value, 3);
  assert.equal(sources[1].playbackRate.value, 1);

  // 3. Scaled dedup window scales by playbackSpeed (100 / 2 = 50ms at 2x); UI stays 100ms.
  player.setPlaybackSpeed(2);
  advance(200);
  assert.equal(await player.playSound('SE_CARDVIEW_01', 1, () => true, { scaled: true }), true);
  advance(40);
  assert.equal(await player.playSound('SE_CARDVIEW_01', 1, () => true, { scaled: true }), false);
  advance(15); // total 55ms >= 50ms scaled threshold
  assert.equal(await player.playSound('SE_CARDVIEW_01', 1, () => true, { scaled: true }), true);

  advance(200);
  assert.equal(await player.playSound('SE_MENU_DECIDE'), true);
  advance(60); // < 100ms unscaled UI threshold
  assert.equal(await player.playSound('SE_MENU_DECIDE'), false);

  // 4. Cold-load latency compensation seeks long scaled clip to current visual timestamp.
  advance(200);
  decode(async () => {
    advance(200); // 200ms wall wait at 2x = 0.4s duel offset
    return { length: 48000 * 3, numberOfChannels: 2, duration: 3.0 };
  });
  assert.equal(await player.playSound('SE_DUEL_START', 1, () => true, { scaled: true }), true);
  assert.equal(sources.at(-1).playbackRate.value, 2);
  assert.ok(Math.abs(sources.at(-1).starts[0].offset - 0.4) < 1e-9);

  // 5. Completely expired cold-load scaled clip is dropped instead of playing late.
  advance(200);
  const countBeforeExpired = sources.length;
  decode(async () => {
    advance(2000); // 2.0s wall wait at 2x = 4.0s > 1.5s clip duration
    return { length: 48000 * 1.5, numberOfChannels: 2, duration: 1.5 };
  });
  assert.equal(await player.playSound('SE_LP_COUNT_PLAYER', 1, () => true, { scaled: true }), false);
  assert.equal(sources.length, countBeforeExpired);

  // 6. HTMLAudio fallback respects clamped playbackRate and updates live.
  player.audioCtx = null;
  player.masterGain = null;
  player.setPlaybackSpeed(5);
  advance(200);
  assert.equal(await player.playSound('SE_CARDVIEW_01', 1, () => true, { scaled: true }), true);
  const fallbackAudio = player.audioPool.get('SE_CARDVIEW_01')[0];
  assert.equal(fallbackAudio.playbackRate, 4);
  player.setPlaybackSpeed(2);
  assert.equal(fallbackAudio.playbackRate, 2);

  player.dispose();
  assert.equal(player.getPlaybackSpeed(), 1);
});

test('DuelScene3D routes active duel/replay speed and mode switches to fieldSoundPlayer', () => {
  const speeds = [];
  const { DuelScene3D } = loadCore('renderer/DuelScene3D', {
    './SourceFrameClock': { isPositiveTimeScale, sourceDuelFrame },
    '../audio/FieldSoundPlayer': { fieldSoundPlayer: { setPlaybackSpeed: s => speeds.push(s) } },
  });
  const scene = Object.create(DuelScene3D.prototype);
  scene._nativePresentation = false;
  scene.playbackSpeed = 1;
  scene.duelSpeed = 1;

  scene.setPlaybackSpeed(2);
  assert.deepEqual(speeds, [2]);
  scene.setDuelSpeed(3); // inactive in replay mode
  assert.deepEqual(speeds, [2]);
  scene.nativePresentation = true;
  assert.deepEqual(speeds, [2, 3]);
  scene.setDuelSpeed(5);
  assert.deepEqual(speeds, [2, 3, 5]);
  scene.setPlaybackSpeed(1.5); // inactive in native mode
  assert.deepEqual(speeds, [2, 3, 5]);
  scene.nativePresentation = false;
  assert.deepEqual(speeds, [2, 3, 5, 1.5]);
});

test('SourceLifePoints scales GSAP and LP audio with duel speed and continues during native message pause', async () => {
  const uiTemplate = parse(read('src/components/SourceDuelUI.vue')).descriptor.template.content;
  assert.match(uiTemplate, /:speed="accelerating \? \(accelerationSpeed \?\? 2\) : 1"/);
  assert.doesNotMatch(uiTemplate, /:paused="playbackPaused"/);

  const lpScript = sfcScript('src/components/SourceLifePoints.vue');
  const code = sliceBetween(lpScript, 'type Entry');
  const props = reactive({
    player: 0,
    side: 0,
    session: 's1',
    value: 8000,
    unit: 1,
    speed: 2,
    paused: false,
    change: undefined,
  });
  const scales = [];
  const soundCalls = [];
  const jobs = [];
  let stop;
  const env = {
    ref,
    watch,
    props,
    onBeforeUnmount: fn => { stop = fn; },
    displayLifePoints: n => n,
    lpChangeDuration: 2.3,
    lifePointPose: () => ({ countStarted: true, life: 6500, tint: 1, lpScale: 1 }),
    fieldSoundPlayer: { playSound: (...args) => soundCalls.push(args) },
    gsap: {
      to(_, cfg) {
        const job = {
          ...cfg,
          kill() { this.killed = true; },
          timeScale(v) { scales.push(v); return this; },
        };
        jobs.push(job);
        return job;
      },
    },
  };
  Function(...Object.keys(env), stripTypeScriptTypes(code, { mode: 'transform' }))(...Object.values(env));

  props.value = 6500;
  props.change = { id: 'c1', player: 0, from: 8000, to: 6500, delta: -1500 };
  await nextTick();
  assert.deepEqual(scales, [2]);

  jobs[0].onUpdate();
  assert.equal(soundCalls.length, 1);
  assert.equal(soundCalls[0][0], 'SE_LP_COUNT_PLAYER');
  assert.deepEqual(soundCalls[0][3], { clock: 'duel' });

  props.paused = true;
  await nextTick();
  assert.deepEqual(scales, [2]);
  jobs[0].onUpdate();
  assert.equal(jobs[0].killed, undefined);
  assert.equal(soundCalls.length, 1);

  props.paused = false;
  props.speed = 3;
  await nextTick();
  assert.deepEqual(scales, [2, 3]);

  stop();
});

const duel = { clock: 'duel' };
const sound = 'SE_DUEL_START';

for (const [before, after] of [[1, 5], [5, 1]]) {
  test(`decode across ${before}x → ${after}x integrates both rates and starts hot buffers synchronously`, async t => {
    const { player, sources, advance, decode } = setupAudio(t);
    player.setPlaybackSpeed(before);
    decode(async () => {
      advance(150);
      player.setPlaybackSpeed(after);
      advance(50);
      return { duration: 0.9 };
    });
    assert.equal(await player.playSound(sound, 1, undefined, duel), true);
    const offset = sources[0].starts[0].offset;
    assert.ok(Math.abs(offset - (before * 0.15 + after * 0.05)) < 1e-9);
    assert.equal(sources[0].playbackRate.value, after);
    const hot = player.playSound(sound, 1, undefined, duel);
    assert.deepEqual(sources[1].starts, [{ when: 0, offset: 0 }]);
    assert.equal(await hot, true);
  });
}

test('scene delta overrides wall time for seeking, short cue expiry and duel throttling', async t => {
  const { player, sources, advance, decode } = setupAudio(t);
  player.advanceDuelClock(0);
  decode(async () => {
    advance(1000);
    player.setPlaybackSpeed(5);
    player.advanceDuelClock(0.08);
    return { duration: 1 };
  });
  assert.equal(await player.playSound(sound, 1, undefined, duel), true);
  assert.equal(sources[0].starts[0].offset, 0.08);
  advance(500);
  assert.equal(await player.playSound(sound, 1, undefined, duel), false);
  player.advanceDuelClock(0.02);
  assert.equal(await player.playSound(sound, 1, undefined, duel), true);
  decode(async () => {
    player.advanceDuelClock(0.26);
    return { duration: 0.5 };
  });
  assert.equal(await player.playSound('SE_COST_DAMAGE', 1, undefined, duel), false);
  assert.equal(sources.length, 2);
  assert.equal(await player.playSound('SE_COST_DAMAGE', 1, undefined, duel), true);
});

test('clock domains throttle independently and duel cancellation leaves UI, field and new requests intact', async t => {
  const { player, sources, advance, decode } = setupAudio(t);
  player.setPlaybackSpeed(5);
  const cue = clock => player.playSound(sound, 1, undefined, { clock, scaled: true });
  for (const clock of ['duel', 'background', 'ui']) assert.equal(await cue(clock), true);
  assert.deepEqual(sources.map(s => s.playbackRate.value), [5, 1, 1]);
  advance(20);
  assert.equal(await cue('duel'), true);
  assert.equal(await cue('background'), false);
  assert.equal(await cue('ui'), false);
  const gate = Promise.withResolvers(), decoding = Promise.withResolvers();
  decode(() => { decoding.resolve(); return gate.promise; });
  const cold = () => player.playSound('SE_COST_DAMAGE', 1, undefined, duel);
  const previous = cold();
  await decoding.promise;
  player.stopDuelSounds();
  assert.deepEqual(sources.map(s => !!s.stopped), [true, false, false, true]);
  const next = cold();
  gate.resolve({ duration: 1 });
  assert.equal(await previous, false);
  assert.equal(await next, true);
  assert.equal(sources.length, 5);
  assert.equal(await cold(), false);
  assert.equal(await cue('ui'), false);
  advance(80);
  assert.equal(await cue('ui'), true);
  assert.equal(await cue('background'), true);
});

test('HTML fallback cleans up rejected, ended and stopped audio and retries without a poisoned window', async t => {
  const { player, FakeAudio, advance } = setupAudio(t);
  player.audioCtx = null;
  player.setPlaybackSpeed(5);
  let reject = true;
  FakeAudio.prototype.play = async function () {
    if (reject) throw new DOMException('blocked', 'NotAllowedError');
    this.paused = false;
  };
  const play = () => player.playSound(sound, 1, undefined, duel);
  t.mock.method(console, 'warn', () => {});
  assert.equal(await play(), false);
  assert.equal(player.scaledFallbackAudios.size, 0);
  reject = false;
  const audio = player.audioPool.get(sound)[0];
  audio.duration = NaN;
  assert.equal(await play(), true);
  assert.equal(audio.currentTime, 0);
  assert.equal(audio.playbackRate, 4);
  audio.paused = true;
  audio.onended();
  assert.equal(player.scaledFallbackAudios.size, 0);
  advance(100);
  assert.equal(await play(), true);
  assert.equal(await player.playSound(sound), true);
  player.stopDuelSounds();
  assert.equal(player.scaledFallbackAudios.size, 0);
  assert.equal(audio.paused, true);
  assert.equal(player.audioPool.get(sound)[1].paused, false);
});

test('scene resync retains native/replay rates and distinguishes field damage from LP damage', async t => {
  const { player, sources } = setupAudio(t);
  const { DuelScene3D } = loadCore('renderer/DuelScene3D', {
    './SourceFrameClock': { isPositiveTimeScale, sourceDuelFrame },
    '../audio/FieldSoundPlayer': { fieldSoundPlayer: player },
  });
  const scene = Object.assign(Object.create(DuelScene3D.prototype), {
    orchestrator: {}, duelEffects: { clear() {} }, peripherals: { reset() {} }, chainSpots: { clear() {} },
    timeScale: 0.1, bulletTime: {}, duelSpeed: 5, playbackSpeed: 3, _nativePresentation: true,
  });
  scene.setupOrchestratorHooks();
  const field = 'SE_FIELD_MAT001_PHASE1_P';
  await player.preload([field, 'SE_COST_DAMAGE']);
  const play = t.mock.method(player, 'playSound');
  scene.orchestrator.onInitialize();
  assert.equal(scene.timeScale, 1);
  assert.equal(scene.bulletTime, null);
  assert.equal(player.getPlaybackSpeed(), 5);
  scene.orchestrator.onPlaySound(field);
  scene.orchestrator.onPlaySound('SE_COST_DAMAGE');
  assert.deepEqual(play.mock.calls.map(c => c.arguments[3].clock), ['background', 'duel']);
  assert.deepEqual(sources.map(s => s.playbackRate.value), [1, 5]);
  scene.nativePresentation = false;
  scene.orchestrator.onInitialize();
  assert.equal(player.getPlaybackSpeed(), 3);
  assert.deepEqual(sources.map(s => !!s.stopped), [false, true]);
  assert.equal(scene.duelSpeed, 5);
});

test('confirmation camera uses duel delta for approach, hold and retreat even with a stalled wall clock', t => {
  const { CameraSettings } = loadCore('camera/CameraSettings', { three: THREE });
  const { DuelCameraManager } = loadCore('camera/CameraManager', {
    three: THREE, './CameraSettings': { CameraSettings },
    '../types/camera': { CameraViewMode: { MasterDuel3D: 'master' } },
  });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const camera = new THREE.PerspectiveCamera();
  const manager = new DuelCameraManager(camera);
  const origin = camera.position.z;
  manager.playConfirmFocus('near', 1000);
  now = 5000;
  manager.update(0);
  assert.equal(camera.position.z, origin);
  manager.update(0.25);
  assert.equal(camera.position.z, CameraSettings.CONFIRM_NEAR_Z);
  manager.update(1);
  assert.equal(camera.position.z, CameraSettings.CONFIRM_NEAR_Z);
  manager.update(0.25);
  assert.equal(camera.position.z, origin);
  manager.dispose();
});
