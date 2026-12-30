import assert from 'node:assert/strict';
import test from 'node:test';
import { playPilotFixture } from './pilot-audit-fixtures.mjs';
import { responseBytes } from '../experiments/browser-duel/live/protocol.ts';
import { PILOT_REGISTRY } from '../src/core/duel/strategy/PilotRegistry.ts';
import { SharedDefaultPilot } from '../src/core/duel/strategy/SharedDefaultPilot.ts';
import { SharedDuelState } from '../src/core/duel/strategy/SharedDuelState.ts';
import { solveSelectSum, solveSelectTribute } from '../src/core/duel/strategy/SharedPilotGuardrails.ts';
import { alignedSum } from '../src/core/duel/strategy/SharedSumPolicy.ts';
import { UnifiedPilotAdapter, flipPerspectiveMessages, flipPerspectiveState } from '../src/core/duel/strategy/UnifiedPilotAdapter.ts';

const fixed = 0x80000000;
const dual = (a, b) => a | (b << 16);
const deck = { main: [14558127], extra: [] };
const card = (parameter, sequence) => ({
  code: deck.main[0], controller: 0, location: 4, position: 1, type: 33, sequence, parameter,
});
const state = prompt => ({ turn: 2, turnPlayer: 0, phase: 4, lp: [8000, 8000],
  cards: [...(prompt.mandatory ?? []), ...prompt.cards], prompt });
const answer = (Pilot, p) => {
  const result = new Pilot(deck).answer(state(p), []);
  assert.ok(result?.answer, Pilot.name);
  responseBytes(p, result.answer);
  return result.answer;
};
function sum(target, required, optional, min = 1, max = 0, mode = 0) {
  const all = [...required, ...optional].map(card);
  return { opcode: 23, player: 0, id: 'sum:1', kind: 'cards', target, mode, min, max,
    mandatory: all.slice(0, required.length), cards: all.slice(required.length) };
}
const cases = [
  ['mixed 4 + 2 without a whole-column solution', sum(6, [], [dual(1, 4), dual(2, 6)], 2, 2), [0, 1]],
  ['independent mixed contributions', sum(4, [], [dual(4, 1), dual(1, 4), 2], 3, 3), [0, 1, 2]],
  ['dual mandatory and optional', sum(4, [dual(1, 3)], [dual(1, 2)], 1, 1), [0]],
  ['wide scalar', sum(65536, [], [fixed + 65536, 2]), [0]],
  ['scalar high bits in greater mode', sum(6, [2], [fixed + 2, 4], 1, 0, 1), [1]],
  ['unbounded max', sum(4, [], [1, 3], 2), [0, 1]],
  ['mandatory alone pays when optional min is zero', sum(4, [4], [1], 0), []],
  ['八蛸大蛇 still needs a non-tuner', sum(8, [dual(1, 8)], [7], 1, 7), [0]],
  ['时空超越 skips the Xyz without renumbering', sum(6, [], [0, 3, 3], 2, 99), [1, 2]],
  ['empty pool', sum(4, [4], [], 0), []],
];
for (const [label, p, expected] of cases) {
  test(`shared, aligned and default SELECT_SUM | ${label}`, () => {
    assert.deepEqual(solveSelectSum(p), expected);
    assert.deepEqual(alignedSum(p), expected);
    assert.deepEqual(answer(SharedDefaultPilot, p), { indices: expected });
    assert.deepEqual([...responseBytes(p, { indices: expected })],
      [expected.length + p.mandatory.length, ...p.mandatory.keys(), ...expected]);
  });
}

test('exact sum cannot bypass the optional minimum even when mandatory reaches target', () => {
  const p = sum(4, [4], [1], 1);
  assert.equal(solveSelectSum(p), undefined);
  assert.equal(alignedSum(p), undefined);
  assert.equal(new SharedDefaultPilot(deck).answer(state(p), []), undefined);
  assert.deepEqual(answer(SharedDefaultPilot, { ...p, cancelable: true }), { cancel: true });
});

test('zero mandatory and invalid raw contributions cannot be projected into legal groups', () => {
  for (const solve of [solveSelectSum, alignedSum]) {
    assert.equal(solve(sum(4, [0], [4])), undefined);
    assert.deepEqual(solve(sum(6, [], [fixed, 3, 3], 2)), [1, 2]);
    assert.deepEqual(solve(sum(6, [], [-0x80000000 + 6])), [0]);
    for (const n of [0x100000004, -0xfffffffc, 4.5, NaN, Infinity]) {
      assert.equal(solve(sum(4, [], [n, 4])), undefined);
      assert.equal(solve(sum(5, [n], [1])), undefined);
    }
  }
});

test('non-finite scores cannot block a better equally sized material group', () => {
  for (const bad of [NaN, Infinity, -Infinity]) {
    const score = (_, i) => i ? 10 : bad;
    assert.deepEqual(solveSelectTribute({ cards: [{ tribute: 2 }, { tribute: 2 }], min: 2, max: 1 }, score), [1]);
    for (const solve of [solveSelectSum, alignedSum]) {
      assert.deepEqual(solve(sum(4, [], [4, 4]), score), [1]);
      assert.deepEqual(solve(sum(4, [], [4, 4]), (_, i) => i ? -10 : bad), [0]);
    }
  }
});

async function checkNativeSum(prompt, indices) {
  assert.ok(prompt);
  for (const entry of PILOT_REGISTRY) {
    const Pilot = await entry.load();
    const p = { ...structuredClone(prompt), id: 'sum:wasm' };
    assert.deepEqual(answer(Pilot, p), { indices }, entry.id);
  }
}

test('WASM | 八蛸大蛇 + Dark Magician rejects [] and completes Stardust with the default response', async () => {
  for (const retry of [true, false]) {
    let nativePrompt;
    await playPilotFixture({
      field: [[4632019, 4], [46986414, 4, 1]], extra: [44508094], command: 44508094, stop: retry ? 1 : 63,
      selectSum(p) {
        nativePrompt = p;
        assert.deepEqual([p.mode, p.target, p.min, p.max], [0, 8, 1, 7]);
        assert.deepEqual(p.mandatory.map(c => c.parameter), [dual(1, 8)]);
        assert.deepEqual(p.cards.map(c => c.parameter), [7]);
        if (retry) return { indices: [] };
        const result = answer(SharedDefaultPilot, p);
        assert.deepEqual(result, { indices: [0] });
        return result;
      },
    });
    assert.ok(nativePrompt);
    if (!retry) await checkNativeSum(nativePrompt, [0]);
  }
});

test('WASM | 时空超越 completes a summon with the two level 3 dinosaurs, skipping the Xyz', async () => {
  let nativePrompt;
  await playPilotFixture({
    field: [[40374923, 16], [42348802, 16], [47506081, 16]], top: [39041729, 6631034],
    command: 39041729, stop: 63,
    selectSum(p) {
      nativePrompt = p;
      assert.deepEqual([p.mode, p.target, p.min, p.max, p.mandatory], [0, 6, 2, 99, []]);
      assert.deepEqual(p.cards.map(c => c.parameter), [0, 3, 3]);
      const result = answer(SharedDefaultPilot, p);
      assert.deepEqual(result, { indices: [1, 2] });
      return result;
    },
  });
  await checkNativeSum(nativePrompt, [1, 2]);
});

test('material scoring still ranks legal groups and greater mode rejects redundant groups', () => {
  const p = sum(4, [], [dual(4, 1), dual(1, 4), 2, 2], 3, 3);
  for (const solve of [alignedSum, solveSelectSum]) {
    assert.deepEqual(solve(p, c => c.sequence), [0, 1, 3]);
    assert.equal(solve(sum(4, [], [1, 2])), undefined);
    assert.equal(solve(sum(4, [4, 1], [], 0, 0, 1)), undefined);
    assert.deepEqual(solve(sum(4, [dual(1, 4)], [], 0, 0, 1)), []);
  }
});

test('weighted tribute uses physical max, mandatory payments and tie-breaking scores', () => {
  const p = { opcode: 20, kind: 'cards', player: 0, id: 'tribute', min: 3, max: 1, cancelable: true,
    cards: [1, 3, 3].map((tribute, i) => ({ ...card(1, i), tribute })) };
  assert.deepEqual(solveSelectTribute(p, (_, i) => i), [2]);
  assert.deepEqual(answer(SharedDefaultPilot, p), { indices: [1] });
  const mandatory = [{ ...card(1, 3), tribute: 2 }];
  const paid = { ...p, min: 2, mandatory };
  assert.deepEqual(solveSelectTribute(paid), []);
  assert.deepEqual(answer(SharedDefaultPilot, paid), { indices: [] });
  const partial = { ...p, min: 5, max: 2, mandatory };
  assert.deepEqual(solveSelectTribute(partial), [1]);
  assert.deepEqual(answer(SharedDefaultPilot, partial), { indices: [1] });
  for (const invalid of [{ ...p, min: 4 }, { ...p, max: 0 }, { ...p, cards: [] }]) {
    assert.equal(solveSelectTribute(invalid), undefined);
    assert.deepEqual(answer(SharedDefaultPilot, invalid), { cancel: true });
  }
});

assert.equal(PILOT_REGISTRY.length, 87);
assert.ok(PILOT_REGISTRY.some(e => e.id === 'snakeeye'));
for (const entry of PILOT_REGISTRY) {
  test(`${entry.id} | all SELECT_SUM cases without adapter or fallback`, async () => {
    const Pilot = await entry.load();
    for (const [label, p, expected] of cases) {
      const { indices } = answer(Pilot, structuredClone(p));
      assert.deepEqual(indices?.toSorted((a, b) => a - b), expected, label);
    }
  });
}

const u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24];
const packet = (opcode, ...body) => ({ opcode, raw: Buffer.from([opcode, ...body]).toString('hex') });
const chain = (code, index = 1, owner = 1) =>
  packet(70, ...u32(code), owner, 8, 1, 1, owner, 8, 1, ...u32(code === 83764718 ? 0 : code * 16 + 1), index);
const target = sequence => packet(83, 1, 1, 16, sequence, 1);
const equip = packet(93, 0, 8, 0, 1, 1, 4, 1, 1);
const address = (controller, location, sequence) => ({ controller, location, sequence });

test('equip follows control change and swap, detaches face down, on unequip and zone exit', () => {
  const duel = new SharedDuelState();
  const view = { cards: [address(0, 8, 0), address(1, 4, 1), address(0, 4, 2), address(1, 4, 3)] };
  const projected = () => duel.project(view).cards;
  duel.observe([equip, packet(40, 1)]);
  assert.deepEqual(projected()[0].equipTarget, view.cards[1]);
  duel.observe(packet(50, ...u32(42), 1, 4, 1, 1, 0, 4, 2, 1, ...u32(0)));
  assert.equal(projected()[2].equipped, true);
  duel.observe(packet(55, ...u32(42), 0, 4, 2, 1, ...u32(43), 1, 4, 3, 1));
  assert.deepEqual(projected()[0].equippedTo, view.cards[3]);
  assert.equal(projected()[2].equipped, undefined);
  duel.observe(packet(53, ...u32(42), 1, 4, 3, 1, 8));
  assert.deepEqual(projected(), view.cards);
  for (const end of [packet(95, 0, 8, 0, 1), packet(50, ...u32(43), 0, 8, 0, 1, 0, 16, 1, 1, ...u32(0)),
    packet(4), packet(162)]) {
    duel.observe([equip, end]);
    assert.deepEqual(projected(), view.cards);
  }
});

test('targets accumulate per link, negation kinds stay distinct and only resolved Imperm seals its column', () => {
  const duel = new SharedDuelState();
  const hint = packet(2, 11, 1, ...u32(1 << 9));
  duel.observe([packet(40, 1), chain(10045474), target(1), target(2), target(1),
    chain(10045474, 2), chain(10045474, 3), packet(75, 3), packet(72, 3), hint, packet(73, 3),
    packet(72, 2), hint, packet(76, 2), packet(73, 2)]);
  assert.equal(duel.blockedColumns.size, 0);
  assert.deepEqual(duel.chains.map(l => [l.activationNegated, l.effectDisabled, l.disabled]),
    [[false, false, false], [false, true, true], [true, false, true]]);
  duel.observe([packet(72, 1), target(3), hint, packet(73, 1)]);
  assert.deepEqual(duel.chains[0].targets, [1, 2, 3].map(i => address(1, 16, i)));
  assert.deepEqual([...duel.blockedColumns], [3]);
  duel.observe(packet(74));
  assert.equal(duel.chains.length, 0);
  assert.equal(duel.usedEffects.length, 3);
  assert.deepEqual(duel.resolvedEffects.map(l => [l.chainIndex, l.effect]), [[1, 1]]);
  duel.observe([packet(41, 8, 0), packet(110, 1, 4, 1, 1, 0, 0, 0, 0), packet(112),
    packet(110, 1, 4, 2, 1, 0, 4, 3, 1), packet(111, ...Array(26).fill(0))]);
  assert.equal(duel.battleActions[0].negated, true);
  assert.equal(duel.battle.battled, true);
  assert.deepEqual(duel.battle.defender, address(0, 4, 3));
  duel.observe(packet(41, 0, 1));
  assert.equal(duel.phase, 256);
  assert.equal(duel.battle, undefined);
  assert.equal(duel.battleActions.length, 2);
  duel.observe(packet(40, 0));
  assert.equal(duel.turn, 2);
  assert.equal(duel.turnPlayer, 0);
  assert.deepEqual([duel.phase, duel.blockedColumns.size, duel.battleActions.length,
    duel.usedEffects.length, duel.resolvedEffects.length], [0, 0, 0, 0, 0]);
});

for (const seat of [0, 1]) {
  const adapter = answer => new UnifiedPilotAdapter({ answer }, { pilotId: 'probe', tier: 'default', seat, forwardObservations: false });
  const batch = history => seat ? flipPerspectiveMessages(history) : history;
  const view = s => seat ? flipPerspectiveState(s) : s;
  test(`seat ${seat} appends once for equal prefixes and rebuilds on edits and truncation`, () => {
    const capture = (s, h, duel) => ({ cards: s.cards, history: [...h], links: structuredClone(duel.chains) });
    const pilot = adapter(capture);
    const s = view({ cards: [address(0, 8, 0), { ...address(1, 4, 1), position: 1, code: 1 }] });
    const h = batch([{ ...equip }, chain(83764718), target(1)]);
    const before = pilot.answer(s, h);
    assert.equal(before.cards[1].equipped, true);
    const next = pilot.answer(s, [...structuredClone(h), ...batch([target(2)])]);
    assert.equal(next.history[0], before.history[0]);
    assert.equal(next.links[0].targets.length, 2);
    h.push(...batch([target(2)]));
    assert.deepEqual(pilot.answer(s, h), next);
    h[0].raw = packet(74).raw;
    h[0].opcode = 74;
    h[2] = batch([target(3)])[0];
    for (const fork of [h, h.slice(0, 2), []]) {
      assert.deepEqual(pilot.answer(s, fork), adapter(capture).answer(s, fork));
    }
  });

  test(`seat ${seat} Called by binds the addressed copy only for a single live revival target`, () => {
    const cards = [0, 1].map(sequence => ({ ...address(1, 16, sequence), code: 89631139, type: 1 }));
    const called = { opcode: 16, player: 0, choices: [{ label: '连锁发动', value: 7, card: { code: 24224830 } }] };
    const select = { opcode: 15, player: 0, min: 1, max: 1, cards };
    for (const suffix of [[], [target(0)], [packet(75, 1)], [packet(76, 1)], [packet(72, 1), packet(73, 1)]]) {
      const pilot = adapter(s => ({ answer: s.prompt.opcode === 16 ? { value: 7 } : { indices: [0] } }));
      const h = batch([chain(83764718), target(1), ...suffix]);
      pilot.answer(view({ cards, prompt: called }), h);
      const result = pilot.answer(view({ cards, prompt: select }), [...h, packet(71, 1)]);
      assert.deepEqual(result.answer.indices, suffix.length ? [0] : [1]);
    }
  });
}

test('a late target packet or negation invalidates a queued revival correction before selection', () => {
  const cards = [0, 1].map(sequence => ({ ...address(1, 16, sequence), code: 89631139, type: 1 }));
  for (const packetAfter of [target(0), packet(75, 1), packet(76, 1), packet(73, 1)]) {
    const pilot = new UnifiedPilotAdapter({
      answer: s => ({ answer: s.prompt.opcode === 16 ? { value: 7 } : { indices: [0] } }),
    }, { pilotId: 'queued', tier: 'default', forwardObservations: false });
    pilot.observe([chain(83764718), target(1)]);
    pilot.answer({ cards }, { opcode: 16, player: 0, choices: [{ label: '连锁发动', value: 7, card: { code: 24224830 } }] });
    pilot.observe([packetAfter]);
    assert.deepEqual(pilot.answer({ cards }, { opcode: 15, player: 0, cards }).answer.indices, [0]);
  }
});
