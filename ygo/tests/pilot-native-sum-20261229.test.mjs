import assert from 'node:assert/strict';
import test from 'node:test';
import { PILOT_REGISTRY } from '../src/core/duel/strategy/PilotRegistry.ts';
import { responseBytes } from '../experiments/browser-duel/live/protocol.ts';

const fixed = 0x80000000;
function sum(Pilot, target, mandatory, optional, mode = 0, min = 1, max = 0) {
  const card = (parameter, sequence) => ({
    code: 14558127, location: 4, controller: 0, sequence, parameter, type: 0x21, position: 1,
  });
  const cards = [...mandatory, ...optional].map(card);
  const prompt = {
    id: 'sum:1', kind: 'cards', opcode: 23, player: 0, target, mode, min, max,
    mandatory: cards.slice(0, mandatory.length), cards: cards.slice(mandatory.length),
  };
  const ai = new Pilot({ main: [14558127], extra: [] });
  const state = { turn: 2, turnPlayer: 0, phase: 4, lp: [8000, 8000], cards, prompt };
  const { answer } = ai.answer(state, []);
  responseBytes(prompt, answer);
  return answer.indices.toSorted((a, b) => a - b);
}

// An encodable index can still be an illegal sum. Check the unique material group without a runtime fallback.
for (const entry of PILOT_REGISTRY) {
  const Pilot = await entry.load();
  test(`${entry.id} | a scalar cannot pay 32768 in greater mode`, () => {
    assert.deepEqual(sum(Pilot, 6, [2], [fixed + 2, 4], 1), [1]);
  });
  test(`${entry.id} | mandatory fixed value combines with an optional alternate value`, () => {
    assert.deepEqual(sum(Pilot, 6, [fixed + 2], [7, 1 | 4 << 16]), [1]);
  });
  if (['dracotail', 'orcust', 'labrynth', 'memento', 'runick', 'salamangreat', 'snakeeye',
    'thunderdragon', 'timethief', 'zefra'].includes(entry.id)) {
    test(`${entry.id} | bits 16–30 belong to the fixed contribution`, () => {
      assert.deepEqual(sum(Pilot, 65536, [], [fixed + 65536, 2]), [0]);
      assert.deepEqual(sum(Pilot, 4, [], [fixed + 65540, 4]), [1]);
    });
  }
  if (['dracotail', 'orcust', 'thunderdragon', 'zefra'].includes(entry.id)) {
    test(`${entry.id} | partial column totals cannot prune independent material choices`, () => {
      assert.deepEqual(sum(Pilot, 4, [], [4 | 1 << 16, 1 | 4 << 16, 2], 0, 3), [0, 1, 2]);
    });
  }
}

test('Predaplant | a native single contribution may meet the entire requirement', async () => {
  const Pilot = await PILOT_REGISTRY.find(entry => entry.id === 'predaplant').load();
  assert.deepEqual(sum(Pilot, 4, [], [fixed + 4, 3], 0, 1, 1), [0]);
});
