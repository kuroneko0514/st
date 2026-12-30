import test from 'node:test';
import assert from 'node:assert/strict';
import { playPilotFixture } from './pilot-audit-fixtures.mjs';
import { SharedDefaultPilot } from '../src/core/duel/strategy/SharedDefaultPilot.ts';
import { responseBytes } from '../experiments/browser-duel/live/protocol.ts';
import { PILOT_REGISTRY } from '../src/core/duel/strategy/PilotRegistry.ts';
import { choosePublicCounter } from '../src/core/duel/strategy/SharedPublicEffects.ts';
import {
  UnifiedPilotAdapter, flipPerspectiveMessages, flipPerspectiveState,
} from '../src/core/duel/strategy/UnifiedPilotAdapter.ts';

const u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24];
const packet = (opcode, ...body) => ({ opcode, raw: Buffer.from([opcode, ...body]).toString('hex') });
const card = (code, location, position = 8, sequence = 0, controller = 1) =>
  ({ code, controller, location, position, sequence });
const ash = { ...card(14558127, 2, 8, 0, 0), type: 33 };
const burial = { ...card(81439173, 8, 1), type: 2 };
const prompt = { id: 'chain', kind: 'choice', opcode: 16, player: 0, forced: false, choices: [
  { label: '连锁发动', card: { ...ash, description: ash.code * 16 }, value: 0 }, { label: '不连锁／继续', value: -1 },
] };
const state = cards => ({ turn: 1, turnPlayer: 1, phase: 4, lp: [8000, 8000], cards: [ash, burial, ...cards], prompt });
const history = [packet(40, 1), packet(70, ...u32(burial.code), 1, 8, 0, 1, 1, 8, 0, ...u32(0), 1)];
const adapter = (raw, seat, forwardObservations = false) =>
  new UnifiedPilotAdapter(raw, { pilotId: 'probe', tier: 'specialist', seat, forwardObservations });
const seated = (seat, view) => seat ? flipPerspectiveState(view) : view;
const stream = (seat, batch) => seat ? flipPerspectiveMessages(batch) : batch;
const load = id => PILOT_REGISTRY.find(e => e.id === id).load();
function decide(Pilot, seat, cards) {
  const pilot = adapter(new Pilot({ main: [ash.code, 70368879, 44362883, 89631139], extra: [] }), seat);
  const view = seated(seat, state(cards));
  const decision = pilot.answer(view, stream(seat, history));
  assert.ok(decision?.answer);
  return { decision, bytes: responseBytes(view.prompt, decision.answer) };
}

const counter = cards => choosePublicCounter(
  [{ key: '1', owner: 1, location: 8, card: burial.code, description: 0, effect: 0 }],
  [{ id: 'ash', card: ash.code, value: 0, capability: { mode: 'deck_effect', cost: 0, flexibility: 1 }, targetKeys: ['1'] }],
  { turn: 1, cards: [ash, burial, ...cards] },
);

test('direct policy cannot reserve Ash for a hidden Branded Fusion behind Foolish Burial', () => {
  const expected = counter([card(70368879, 1)]);
  assert.equal(expected.action, 'counter');
  for (const loc of [1, 2, 4, 8, 32, 64]) {
    const result = counter([card(44362883, loc, 8, 1)]);
    assert.deepEqual(result, expected);
    assert.deepEqual(responseBytes(prompt, { value: result.value }), responseBytes(prompt, { value: expected.value }));
  }
  for (const c of [card(44362883, 16), ...[2, 4, 8, 32, 64].map(loc => card(44362883, loc, 1)),
    { ...card(44362883, 2), status: 0x10000 }]) assert.equal(counter([c]).action, 'hold');
});

for (const seat of [0, 1]) {
  test(`Albaz seat ${seat} answers Foolish Burial identically for both hidden deck codes`, async () => {
    const Pilot = await load('albaz');
    const baseline = decide(Pilot, seat, [card(70368879, 1)]);
    assert.equal(baseline.decision.answer.value, 0);
    assert.deepEqual(decide(Pilot, seat, [card(44362883, 1)]), baseline);
  });

  test(`seat ${seat} masks all private fields, preserves counts, candidates and public cards`, () => {
    const hidden = [1, 2, 4, 8, 32, 64].map(location => ({
      ...card(44362883, location), name: 'private', alias: 17, type: 33, status: 1, overlays: [9],
      attack: 42, defense: 9, attribute: 2, race: 1, link: 2, level: 1, rank: 3, counters: [123], futureField: 7,
    }));
    const visible = [card(1, 16), ...[2, 4, 8, 32, 64].map(loc => card(2, loc, 4, 1)),
      { ...card(3, 2, 8, 2), status: 0x10000 }];
    const deck = [9, 4, 4].map((code, i) => ({ ...card(code, 1, 8, i, 0), copy: i }));
    const view = { cards: [...hidden, deck[0], ...visible, ...deck.slice(1)], counts: [{ 1: 3 }, { 2: 3 }],
      prompt: { opcode: 20, player: 0, cards: [{ ...hidden[2], tribute: 2 }, visible[0]] },
      omniscient: { opponentHand: hidden }, fieldEvents: history, sourceQueries: hidden };
    const input = seated(seat, view);
    const saved = structuredClone(input);
    const result = adapter({ bossHooks: { omniscient: false }, answer: s => s }, seat).answer(input, []);
    assert.deepEqual(input, saved);
    for (const key of ['omniscient', 'fieldEvents', 'sourceQueries']) assert.ok(!(key in result));
    assert.deepEqual(result.counts, view.counts);
    assert.deepEqual(result.cards.slice(0, 6), hidden.map(c => ({ ...card(0, c.location), counters: [123] })));
    assert.deepEqual(result.cards.slice(7, 7 + visible.length), visible);
    assert.deepEqual(result.cards.filter(c => c.controller === 0).map(c => [c.code, c.sequence, c.copy]),
      [[4, 0, 1], [4, 1, 2], [9, 2, 0]]);
    assert.deepEqual(result.prompt.cards, [{ ...card(0, 4), counters: [123], tribute: 2 }, visible[0]]);
  });

  test(`seat ${seat} masks private wire and decoded copies in both delivery modes`, () => {
    const packets = code => [
      packet(90, 1, 2, ...u32(code), ...u32(0x80000001)), packet(33, 1, 1, ...u32(code)),
      packet(39, 1, 1, ...u32(code)), packet(38, 1, 0, ...u32(code)),
      ...[1, 2, 4, 8, 32, 64].map(loc => packet(50, ...u32(code), 1, 1, 0, 8, 1, loc, 0, 8, ...u32(0))),
      packet(54, ...u32(code), 1, 8, 1, 8), packet(53, ...u32(code), 1, 4, 0, 1, 8),
      packet(55, ...u32(code), 1, 4, 0, 8, ...u32(code), 1, 4, 1, 8),
      packet(2, 3, 1, ...u32(code)), packet(160, 1, 4, 1, 8, 6, ...u32(code * 16)),
      packet(30, 1, 1, ...u32(code), 1, 1, 0), packet(42, 1, 1, ...u32(code), 1, 64, 0),
      packet(31, 1, 0, 1, ...u32(code), 1, 1, 0), packet(31, 1, 1, ...u32(code), 1, 2, 0),
      { ...packet(15, 1, 0, 1, 1, 1, ...u32(code), 1, 1, 0, 8), prompt: { cards: [card(code, 1)] } },
      packet(31, 0, 0, 1, ...u32(9), 1, 2, 0), packet(50, ...u32(9), 1, 1, 0, 8, 1, 16, 1, 1, ...u32(0)),
      packet(90, 0, 1, ...u32(9)), ...history,
    ];
    const expected = packets(0);
    expected[expected.findIndex(m => m.opcode === 15)] = packet(15);
    for (const forward of [false, true]) {
      let batch;
      const pilot = adapter({ observe: b => { batch = b; }, answer: (_, h) => h }, seat, forward);
      const input = stream(seat, packets(44362883));
      const copy = structuredClone(input);
      if (forward) pilot.observe(input);
      else batch = pilot.answer({}, input);
      assert.deepEqual(batch, expected);
      assert.deepEqual(input, copy);
    }
  });

  test(`seat ${seat} explicitly omniscient boss retains its own view and original draw`, () => {
    const omniscient = { opponentHand: [card(44362883, 2)], opponentDeckTop: [card(123, 1)] };
    const pilot = adapter({ bossHooks: { omniscient: true }, answer: (s, h) => [s, h] }, seat);
    const draw = [packet(90, 1, 1, ...u32(44362883))];
    const [view, batch] = pilot.answer({ ...seated(seat, state(omniscient.opponentHand)), omniscient }, stream(seat, draw));
    assert.equal(view.omniscient, omniscient);
    assert.equal(view.cards.at(-1).code, 44362883);
    assert.deepEqual(batch, draw);
  });
}

for (const id of ['albaz', 'labrynth', 'madolche', 'snakeeye', 'maliss', 'ryzeal', 'blueeyes']) {
  test(`${id} decision and wire response are invariant across hidden substitutions, deck permutations and seats`, async () => {
    const Pilot = await load(id);
    let seed = 20261230;
    const random = n => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
    let expected;
    for (let i = 0; i < 24; i++) {
      const codes = [70368879, 44362883, 89631139];
      for (let j = codes.length - 1; j; j--) {
        const k = random(j + 1);
        [codes[j], codes[k]] = [codes[k], codes[j]];
      }
      const cards = [...codes.map((code, j) => card(code, 1, 8, j, 0)),
        ...[1, 2, 4, 8, 32, 64].map(loc => ({
          ...card([44362883, 70368879, 36577931, 14558127, 1 + random(99999999)][random(5)], loc, 8, loc === 8 ? 1 : 0),
          type: random(4096), attack: random(4500), level: 1 + random(12), overlays: [random(99999999)],
        }))];
      for (const seat of [0, 1]) {
        const result = decide(Pilot, seat, cards);
        expected ??= result;
        assert.deepEqual(result, expected, `seed 20261230 case ${i}, seat ${seat}`);
      }
    }
  });
}

test('a normal fallback cannot inherit the boss view, private history or prompt decorations', () => {
  const hidden = { ...card(44362883, 8), name: 'private' };
  const ask = { opcode: 12, player: 0, card: hidden, code: hidden.code, description: hidden.code * 16,
    hint: hidden.name, raw: 'private' };
  const pilot = new UnifiedPilotAdapter({ bossHooks: { omniscient: true }, answer: () => undefined }, {
    pilotId: 'boss', tier: 'specialist', forwardObservations: false,
    fallback: { answer: (s, h) => ({ s, h }) },
  });
  const { s, h } = pilot.answer({ cards: [hidden], prompt: ask, omniscient: { opponentSetSpells: [hidden] } },
    [packet(54, ...u32(hidden.code), 1, 8, 0, 8)]);
  assert.deepEqual(s, { cards: [card(0, 8)], prompt: { opcode: 12, player: 0, card: card(0, 8) } });
  assert.deepEqual(h, [packet(54, ...u32(0), 1, 8, 0, 8)]);
});

test('WASM | Dark World Dealings emits the private Mahad missed-effect packet', async () => {
  const message = await playPilotFixture({
    top: [74117290], opponent: [...Array(5).fill(46986414), 71703785], command: 74117290, stop: 120,
  });
  assert.equal(message.raw, '780102050ae91c4604');
});

for (const seat of [0, 1]) {
  // Independent engine coordinates. Never manufacture the seat-1 input with the adapter under test.
  const missed = seat === 0 ? '780102050ae91c4604' : '780002050ae91c4604';
  const own = seat === 0 ? '780002050ae91c4604' : '780102050ae91c4604';
  const publicGy = seat === 0 ? '7801100501e91c4604' : '7800100501e91c4604';
  const messages = [missed, own, publicGy].map((raw, index) => ({ opcode: 120, raw, index }));
  const expected = ['780102050a00000000', '780002050ae91c4604', '7801100501e91c4604']
    .map((raw, index) => ({ opcode: 120, raw, index }));
  for (const forwardObservations of [false, true]) {
    test(`seat ${seat} MSG_MISSED_EFFECT masks only private opponent codes, forward=${forwardObservations}`, () => {
      const input = structuredClone(messages);
      let observed;
      const pilot = adapter({ observe: batch => { observed = batch; }, answer: (_, h) => h }, seat, forwardObservations);
      pilot.observe(input);
      if (forwardObservations) assert.deepEqual(observed, expected);
      assert.deepEqual(pilot.answer({}, input), expected);

      let bossBatch;
      const boss = new UnifiedPilotAdapter({
        bossHooks: { omniscient: true }, answer: (_, h) => { bossBatch = h; },
      }, {
        pilotId: 'boss', tier: 'specialist', seat, forwardObservations, fallback: { answer: (_, h) => h },
      });
      assert.deepEqual(boss.answer({}, input), expected);
      assert.equal(bossBatch[0].raw, '780102050ae91c4604');
      assert.deepEqual(input, messages);
    });
  }

  test(`seat ${seat} own deck prompt slots preserve offer order, metadata and native weights`, () => {
    const cards = [64335804, 46986414].map((code, i) => ({
      ...card(code, 1, 8, 34 - i, seat), parameter: 4 + i, available: i, tribute: 2 - i,
    }));
    const makePrompt = list => ({
      opcode: 11, player: seat, code: list[0].code, description: 777, hint: 'special',
      card: list[0], cards: list, mandatory: [list[1]], selected: [list[0]],
      choices: list.map((c, i) => ({ card: c, label: '特殊召唤', value: 1 + (i << 16), effect: 'special', descriptionId: 9 })),
    });
    const ask = makePrompt(cards);
    const saved = structuredClone(ask);
    const projected = makePrompt(cards.map(c => ({ ...c, controller: 0, sequence: 0 })));
    projected.player = 0;
    assert.deepEqual(adapter({ answer: s => s.prompt }, seat).answer({ cards, prompt: ask }, []), projected);
    assert.deepEqual(adapter({ answer: (_, p) => p }, seat, true).answer({ cards }, ask), projected);
    assert.deepEqual(ask, saved);
  });

  test(`seat ${seat} standalone prompt reaches SharedDefaultPilot after omniscient fallback`, () => {
    const hidden = card(71703785, 2, 10, 5, 1 - seat);
    const input = { turn: 1, turnPlayer: seat, cards: [hidden], omniscient: { opponentHand: [hidden] } };
    const ask = { opcode: 15, kind: 'cards', player: seat, cards: [hidden], min: 1, max: 1,
      raw: seat ? '0f0100010101e91c46040002050a' : '0f0000010101e91c46040102050a' };
    const expected = { opcode: 15, kind: 'cards', player: 0, cards: [card(0, 2, 10, 5, 1)], min: 1, max: 1 };
    const fallback = new SharedDefaultPilot({ main: [], extra: [] });
    const boss = new UnifiedPilotAdapter({
      bossHooks: { omniscient: true },
      answer(s, p) {
        assert.equal(s.prompt, undefined);
        assert.equal(p.cards[0].code, 71703785);
        assert.equal(p.player, 0);
      },
    }, {
      pilotId: 'boss', tier: 'specialist', seat, forwardObservations: true,
      fallback: { answer(s, p, duel) {
        assert.deepEqual(s.prompt, expected);
        assert.deepEqual(p, expected);
        assert.equal(s.omniscient, undefined);
        assert.deepEqual(s.cards, expected.cards);
        return fallback.answer(s, p, duel);
      } },
    });
    assert.deepEqual(boss.answer(input, ask).answer, { indices: [0] });
    assert.ok(!('prompt' in input));
    assert.equal(ask.cards[0].code, 71703785);
  });
}

test('seat 1 SHUFFLE_SET_CARD keeps null GPS4 slots and HAND_RES swaps both two-bit fields', () => {
  const input = [
    { opcode: 36, raw: '24080201080008010801080000000001080208' },
    { opcode: 133, raw: '8509' },
    { opcode: 133, raw: '8507' },
  ];
  const expected = [
    { opcode: 36, raw: '24080200080008000801080000000000080208' },
    { opcode: 133, raw: '8506' },
    { opcode: 133, raw: '850d' },
  ];
  for (const forward of [false, true]) {
    assert.deepEqual(adapter({ answer: (_, h) => h }, 1, forward).answer({}, input), expected);
  }
});

test('WASM | Red-Eyes Black Metal Dragon deck summon is identical at both ends of the deck and both seats', async () => {
  let baseline;
  for (const sequence of [34, 0]) {
    const top = Array(40).fill(46986414);
    top[39 - sequence] = 64335804;
    const { prompt } = await playPilotFixture({
      field: [[74677422, 4], [68540058, 8, 0, 8]], top, command: 68540058, stop: 11,
    });
    const summon = prompt.choices.find(c => c.card?.code === 64335804);
    assert.deepEqual(summon.card, { code: 64335804, controller: 0, location: 1, sequence });
    for (const seat of [0, 1]) {
      const ask = structuredClone(prompt);
      ask.player = seat;
      for (const choice of ask.choices) if (choice.card) choice.card.controller = seat;
      const projected = adapter({ answer: s => s.prompt }, seat).answer({ prompt: ask }, []);
      baseline ??= projected;
      assert.deepEqual(projected, baseline);
      assert.equal(projected.choices.find(c => c.value === summon.value).card.sequence, 0);
      assert.deepEqual(responseBytes(projected, { value: summon.value }), responseBytes(ask, { value: summon.value }));
    }
  }
});
