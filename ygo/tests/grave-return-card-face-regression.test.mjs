import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as THREE from 'three';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return next(specifier + '.ts', context);
      throw error;
    }
  },
  load(url, context, next) {
    if (/\/source_(fog|field)_shaders\.json$/.test(url)) {
      return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') };
    }
    return next(url, context);
  },
});

const { NativeFieldBridge } = await import('../src/core/duel/NativeFieldBridge.ts');
const { DuelCardRuntime, showsCardFront } = await import('../src/core/cards/DuelCardRuntime.ts');
const { DuelCardAPI } = await import('../src/core/cards/DuelCardAPI.ts');
const { CardModelRuntime } = await import('../src/core/cards/CardModelRuntime.ts');
const { sourceDuelMoveLog } = await import('../src/core/duel/SourceDuelLogMoves.ts');
const { sourceLogCardTimeline } = await import('../src/core/duel/SourceDuelLogCards.ts');

function encodeMove(code, from, to, reason = 0x40) {
  const b = new Uint8Array(17);
  const v = new DataView(b.buffer);
  b[0] = 50;
  v.setUint32(1, code, true);
  b[5] = from.c;
  b[6] = from.l;
  b[7] = from.s;
  b[8] = from.p;
  b[9] = to.c;
  b[10] = to.l;
  b[11] = to.s;
  b[12] = to.p;
  v.setUint32(13, reason, true);
  return Buffer.from(b).toString('hex');
}

function createHarness({ quality = 'low', faceResolver } = {}) {
  const unknownTex = new THREE.Texture();
  unknownTex.name = 'UNKNOWN_FRONT';
  function makeView(name) {
    const group = new THREE.Group();
    const root = new THREE.Group();
    group.add(root);
    const nodes = new Map(['CardPlane', 'Turn', 'Pivot', 'Offset', 'Effects'].map(n => [n, new THREE.Group()]));
    for (const n of nodes.values()) root.add(n);
    return {
      name,
      group,
      root,
      meshes: [],
      front: [{ uniforms: { sourceTexture0: { value: unknownTex } } }],
      face: unknownTex,
      node(n) {
        return nodes.get(n) ?? new THREE.Group();
      },
      setDisabled() {},
      setFace(tex) {
        this.face = tex;
      },
      update() {},
      updateScene() {},
      dispose() {
        group.removeFromParent();
      },
    };
  }
  const fakeLib = {
    base: 'assets/cards',
    document: { unknown_front: 'u', front_material: 'f', prefabs: {}, materials: {} },
    textures: new Map([['u', unknownTex]]),
    io: {
      document: async () => ({}),
      texture: async url => {
        const t = new THREE.Texture();
        t.name = url;
        return t;
      },
    },
    load: async () => {},
    create(name) {
      return makeView(name);
    },
    dispose() {},
  };
  const sink = { setCounts() {}, setHint() {}, showHint() { return true; }, playEffect() {}, cancelEffects() {} };
  const runtime = new DuelCardRuntime(sink);
  const api = new DuelCardAPI();
  const bridge = new NativeFieldBridge(api, { reset() {}, damage() {}, recover() {}, lpUpdate() {}, win() {} });
  api.bind(runtime);
  const models = new CardModelRuntime(
    runtime,
    new THREE.Group(),
    new THREE.PerspectiveCamera(30, 16 / 9, 0.3, 1000),
    () => ({ vectors: {}, matrices: {}, textures: {}, vectorArrays: {} }),
    fakeLib,
  );
  models.loaded = true;
  models.protectors = { apply() {}, ready: Promise.resolve(), warmupObjects: () => [], dispose() {} };
  models.finishes = {
    enabled: false,
    finish: () => 1,
    refresh() {},
    apply(v, _o, t) {
      v.setFace(t);
    },
    ready: Promise.resolve(),
    warmupObjects: () => [],
    trimNames() {},
    dispose() {},
  };
  models.decks = { setCards() {}, setFace() {}, update() {}, clearShuffles() {}, renderObjects: [], shadowCasters: [], dispose() {} };
  models.xyz = { setFace() {}, out() {}, in() {}, update() {}, renderObjects: [], dispose() {} };
  models.breakRelease = { present: () => ({}), update() {}, clear() {}, renderObjects: [], dispose() {} };
  models.tokens = { setFace() {}, update() {}, clear() {}, renderObjects: [], dispose() {} };
  models.materials = { material() {}, setFace() {}, update() {}, clear() {}, renderObjects: [], dispose() {} };
  models.disquiet = { setState() {}, sync() {}, update() {}, renderObjects: [], dispose() {} };
  models.position = { sync() {}, update() {}, clear() {}, renderObjects: [], dispose() {} };
  models.statusEffects = { update() {}, clear() {}, renderObjects: [], dispose() {} };
  models.closeups = { enabled: false, remove() {}, set() {}, update() {}, dispose() {} };
  models.setQuality(quality);
  models.setFaceResolver(faceResolver ?? (async (card, scale) => `face://${card.code}@${scale}`));
  return {
    runtime,
    bridge,
    models,
    dispose() {
      bridge.clear();
      models.dispose();
      runtime.dispose();
    },
  };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

async function runMoveCase({ from, to, wireCode, quality = 'low' }) {
  const h = createHarness({ quality });
  try {
    const s0 = {
      session: 'grave-return',
      turn: 1,
      turnPlayer: 0,
      phase: 4,
      lp: [8000, 8000],
      cards: [{ controller: from.c, location: from.l, sequence: from.s, position: from.p, code: from.code, name: 'TestCard' }],
      counts: [{}, {}],
      prompt: null,
      winner: null,
      fault: null,
      messageCount: 0,
      responseCount: 0,
      opponent: 'pilot',
      ai: null,
      fieldEvents: [],
    };
    h.bridge.apply(structuredClone(s0), 0);
    await flush();
    await flush();

    const destPublic = to.c === 0 || ([4, 8, 16, 32, 64].includes(to.l) && !!(to.p & 5));
    const s1 = {
      ...s0,
      cards: [{ controller: to.c, location: to.l, sequence: to.s, position: to.p, code: destPublic ? from.code : 0, name: '' }],
      messageCount: 1,
      fieldEvents: [{ index: 0, opcode: 50, raw: encodeMove(wireCode, from, to) }],
    };
    const done = h.bridge.present(structuredClone(s1), 0);
    const phases = new Map();
    for (let tick = 0; tick < 80 && h.bridge.playback.playing; tick++) {
      h.models.update(0.05);
      h.bridge.playback.tick(0.05);
      await flush();
      for (const fl of h.models.flights.values()) {
        phases.set(fl.phase, {
          dummyName: fl.dummy?.name ?? null,
          dummyFace: fl.dummy?.face?.name ?? null,
          modelFace: fl.model?.face?.name ?? null,
          cardCode: fl.card.code,
        });
      }
    }
    await done;
    const landedSync = [...h.models.normal.values()].map(v => v.face?.name);
    await flush();
    await flush();
    const landed = [...h.models.normal.values()].map(v => v.face?.name);
    return { phases, landedSync, landed };
  } finally {
    h.dispose();
  }
}

test('showsCardFront always treats known Graveyard cards as face-up regardless of position bits', () => {
  for (const controller of [0, 1]) {
    for (const position of [0, 1, 2, 5, 8, 10]) {
      assert.equal(showsCardFront({ code: 73956664, controller, location: 16, position }, 0), true);
      assert.equal(showsCardFront({ code: 0, controller, location: 16, position }, 0), false);
    }
  }
});

test('cards returning from Graveyard/Banished/Field to hidden or public destinations never flash UNKNOWN_FRONT', async () => {
  const CODE = 73956664;
  // Opponent Grave -> Deck / Extra FD / Hand / Set Field with redacted wireCode=0 (single_duel.cpp / humanPacket)
  for (const [label, to] of [
    ['P1 Grave -> Deck', { c: 1, l: 1, s: 0, p: 10 }],
    ['P1 Grave -> Extra FD', { c: 1, l: 64, s: 0, p: 8 }],
    ['P1 Grave -> Hand', { c: 1, l: 2, s: 0, p: 2 }],
    ['P1 Grave -> Field Set', { c: 1, l: 4, s: 0, p: 8 }],
  ]) {
    const res = await runMoveCase({ from: { c: 1, l: 16, s: 0, p: 5, code: CODE }, to, wireCode: 0 });
    assert.equal(res.phases.get('depart')?.dummyName, 'DuelFromGrave01', label);
    assert.equal(res.phases.get('depart')?.dummyFace, `face://${CODE}@0.5`, `${label} depart dummy`);
    assert.equal(res.phases.get('travel')?.modelFace, `face://${CODE}@0.5`, `${label} travel model`);
    assert.equal(res.phases.get('travel')?.cardCode, 0, `${label} logical destination stays private`);
    if ([2, 4, 8].includes(to.l)) {
      assert.deepEqual(res.landed, ['UNKNOWN_FRONT'], `${label} landed hidden slot keeps unknown front behind back`);
    }
  }

  // Player 0 Grave -> Extra FD / Deck / Set Field / Set S/T (card.code stays non-zero on Extra/Set)
  for (const [label, to] of [
    ['P0 Grave -> Deck', { c: 0, l: 1, s: 0, p: 10 }],
    ['P0 Grave -> Extra FD', { c: 0, l: 64, s: 0, p: 8 }],
    ['P0 Grave -> Field Set', { c: 0, l: 4, s: 0, p: 8 }],
    ['P0 Grave -> S/T Set', { c: 0, l: 8, s: 0, p: 10 }],
  ]) {
    const res = await runMoveCase({ from: { c: 0, l: 16, s: 0, p: 5, code: CODE }, to, wireCode: CODE });
    assert.equal(res.phases.get('depart')?.dummyName, 'DuelFromGrave01', label);
    assert.equal(res.phases.get('depart')?.dummyFace, `face://${CODE}@0.5`, `${label} depart dummy`);
    assert.equal(res.phases.get('travel')?.modelFace, `face://${CODE}@0.5`, `${label} travel model`);
  }

  // Public Grave -> Hand / Field FU upgrades to HD and keeps face synchronously across apply() snapshot rename
  for (const [label, from, to] of [
    ['P0 Grave -> Hand', { c: 0, l: 16, s: 0, p: 5, code: CODE }, { c: 0, l: 2, s: 0, p: 1 }],
    ['P0 Grave -> Field FU', { c: 0, l: 16, s: 0, p: 5, code: CODE }, { c: 0, l: 4, s: 0, p: 1 }],
    ['P1 Grave -> Field FU', { c: 1, l: 16, s: 0, p: 5, code: CODE }, { c: 1, l: 4, s: 0, p: 4 }],
  ]) {
    const res = await runMoveCase({ from, to, wireCode: CODE });
    assert.equal(res.phases.get('depart')?.dummyFace, `face://${CODE}@1`, `${label} depart dummy`);
    assert.equal(res.phases.get('travel')?.modelFace, `face://${CODE}@1`, `${label} travel model`);
    assert.deepEqual(res.landedSync, [`face://${CODE}@1`], `${label} no UNKNOWN_FRONT flicker on snapshot handoff`);
    assert.deepEqual(res.landed, [`face://${CODE}@1`], `${label} landed face`);
  }

  // Sibling public-source moves: Banished FU -> Extra FD & Field FU -> Hand / Extra FD
  const banishExtra = await runMoveCase({
    from: { c: 0, l: 32, s: 0, p: 5, code: CODE },
    to: { c: 0, l: 64, s: 0, p: 8 },
    wireCode: CODE,
  });
  assert.equal(banishExtra.phases.get('depart')?.dummyName, 'DuelFromExclude01');
  assert.equal(banishExtra.phases.get('depart')?.dummyFace, `face://${CODE}@0.5`);
  assert.equal(banishExtra.phases.get('travel')?.modelFace, `face://${CODE}@0.5`);

  const bounceOpp = await runMoveCase({
    from: { c: 1, l: 4, s: 0, p: 1, code: CODE },
    to: { c: 1, l: 2, s: 0, p: 2 },
    wireCode: 0,
  });
  assert.equal(bounceOpp.phases.get('travel')?.modelFace, `face://${CODE}@1`);
  assert.deepEqual(bounceOpp.landed, ['UNKNOWN_FRONT']);

  const bounceExtra = await runMoveCase({
    from: { c: 0, l: 4, s: 0, p: 1, code: CODE },
    to: { c: 0, l: 64, s: 0, p: 8 },
    wireCode: CODE,
  });
  assert.equal(bounceExtra.phases.get('travel')?.modelFace, `face://${CODE}@1`);
});

test('private opponent sources (face-down Banished / hidden Hand) remain UNKNOWN_FRONT during flight', async () => {
  const banishFd = await runMoveCase({
    from: { c: 1, l: 32, s: 0, p: 10, code: 0 },
    to: { c: 1, l: 1, s: 0, p: 10 },
    wireCode: 0,
  });
  assert.equal(banishFd.phases.get('depart')?.dummyFace, 'UNKNOWN_FRONT');
  assert.equal(banishFd.phases.get('travel')?.modelFace, 'UNKNOWN_FRONT');

  const handSet = await runMoveCase({
    from: { c: 1, l: 2, s: 0, p: 2, code: 0 },
    to: { c: 1, l: 4, s: 0, p: 8 },
    wireCode: 0,
  });
  assert.equal(handSet.phases.get('travel')?.modelFace, 'UNKNOWN_FRONT');
  assert.deepEqual(handSet.landed, ['UNKNOWN_FRONT']);
});

test('late-resolving sourceTexture still paints DuelFromGrave01 and flight model for P0 Grave -> Extra FD', async () => {
  const CODE = 92731385;
  const gates = [];
  const h = createHarness({
    quality: 'low',
    faceResolver: (card, scale) => new Promise(resolve => {
      gates.push(() => resolve(`face://${card.code}@${scale}`));
    }),
  });
  try {
    const from = { c: 0, l: 16, s: 0, p: 5, code: CODE };
    const to = { c: 0, l: 64, s: 0, p: 8 };
    const s0 = {
      session: 'late-grave',
      turn: 1,
      turnPlayer: 0,
      phase: 4,
      lp: [8000, 8000],
      cards: [{ controller: from.c, location: from.l, sequence: from.s, position: from.p, code: CODE, name: 'Kitkallos' }],
      counts: [{}, {}],
      prompt: null,
      winner: null,
      fault: null,
      messageCount: 0,
      responseCount: 0,
      opponent: 'pilot',
      ai: null,
      fieldEvents: [],
    };
    h.bridge.apply(structuredClone(s0), 0);
    // Start move BEFORE initial Grave face finishes loading.
    const s1 = {
      ...s0,
      cards: [{ controller: to.c, location: to.l, sequence: to.s, position: to.p, code: CODE, name: '' }],
      messageCount: 1,
      fieldEvents: [{ index: 0, opcode: 50, raw: encodeMove(CODE, from, to) }],
    };
    const done = h.bridge.present(structuredClone(s1), 0);
    h.models.update(0.05);
    h.bridge.playback.tick(0.05);
    const fl = [...h.models.flights.values()][0];
    assert.equal(fl.phase, 'depart');
    assert.equal(fl.dummy?.name, 'DuelFromGrave01');
    // Now resolve the deferred sourceTexture load during depart.
    while (gates.length) gates.shift()();
    await flush();
    await flush();
    assert.equal(fl.dummy?.face?.name, `face://${CODE}@0.5`);
    assert.equal(fl.model?.face?.name, `face://${CODE}@0.5`);
    for (let tick = 0; tick < 80 && h.bridge.playback.playing; tick++) {
      h.models.update(0.05);
      h.bridge.playback.tick(0.05);
      await flush();
    }
    await done;
  } finally {
    h.dispose();
  }
});

test('sourceDuelMoveLog retains public Graveyard identity when opponent returns a card to face-down Extra Deck', () => {
  const CODE = 92731385;
  const catalog = new Map([[CODE, { name: '珠泪哀歌族·水仙女人鱼', type: 0x41 }]]);
  const state = {
    session: 'grave-extra-log',
    cards: [],
    counts: [{}, {}],
    fieldEvents: [
      { index: 0, opcode: 50, raw: encodeMove(CODE, { c: 1, l: 4, s: 0, p: 1 }, { c: 1, l: 16, s: 0, p: 5 }) },
      // Opponent Grave -> face-down Extra with redacted wireCode=0
      { index: 1, opcode: 50, raw: encodeMove(0, { c: 1, l: 16, s: 0, p: 5 }, { c: 1, l: 64, s: 0, p: 8 }) },
    ],
  };
  const log = sourceDuelMoveLog(state, 0, catalog);
  const entry = log.entries.find(e => e.index === 1);
  assert.ok(entry);
  assert.equal(entry.rows[0].code, CODE);
  assert.match(entry.text, /珠泪哀歌族·水仙女人鱼 · 对方墓地 → 对方额外卡组/);
  // Logical timeline after-state for opponent face-down Extra remains hidden.
  const timeline = sourceLogCardTimeline(state, 0, catalog);
  assert.equal(timeline.cardAt(1, { controller: 1, location: 64, sequence: 0, position: 8 }, 'after')?.code, 0);
});
