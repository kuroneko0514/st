import test from 'node:test';
import assert from 'node:assert/strict';
import { PILOT_REGISTRY } from '../src/core/duel/strategy/PilotRegistry.ts';
import { createDeckStrategyPilotAsync } from '../src/core/duel/strategy/DeckStrategyPilot.ts';
import { UnifiedPilotAdapter } from '../src/core/duel/strategy/UnifiedPilotAdapter.ts';
import { SharedDefaultPilot } from '../src/core/duel/strategy/SharedDefaultPilot.ts';
import { responseBytes } from '../experiments/browser-duel/live/protocol.ts';

const PROBES = [
  { name: 'bp10_end', phase: 8, prompt: { id: 'p01', opcode: 10, kind: 'choice', player: 0, forced: false, choices: [{ value: 2, label: '进入主要阶段 2' }, { value: 3, label: '结束回合' }] } },
  { name: 'idle11_end', phase: 4, prompt: { id: 'p02', opcode: 11, kind: 'choice', player: 0, forced: false, choices: [{ value: 7, label: '结束回合' }] } },
  { name: 'idle11_unknown_card', phase: 4, prompt: { id: 'p03', opcode: 11, kind: 'choice', player: 0, forced: false, choices: [{ value: 0, label: '发动', card: { code: 12345678, controller: 0, location: 2, description: 0 } }, { value: 7, label: '结束回合' }] } },
  { name: 'yn12_unknown', phase: 4, prompt: { id: 'p04', opcode: 12, kind: 'choice', player: 0, card: { code: 12345678, controller: 0, location: 4, description: 0 }, choices: [{ value: 1, label: '是／发动' }, { value: 0, label: '否' }] } },
  { name: 'yesno13', phase: 4, prompt: { id: 'p05', opcode: 13, kind: 'choice', player: 0, description: 12345678, choices: [{ value: 1, label: '是／发动' }, { value: 0, label: '否' }] } },
  { name: 'option14', phase: 4, prompt: { id: 'p06', opcode: 14, kind: 'choice', player: 0, choices: [{ value: 0, label: 'A' }, { value: 1, label: 'B' }] } },
  { name: 'select15_unknown', phase: 4, prompt: { id: 'p07', opcode: 15, kind: 'cards', player: 0, min: 1, max: 1, cancelable: false, cards: [{ code: 12345678, controller: 0, location: 2, sequence: 0 }, { code: 87654321, controller: 0, location: 2, sequence: 1 }] } },
  { name: 'chain16_opp_unknown', phase: 4, turnPlayer: 1, prompt: { id: 'p08', opcode: 16, kind: 'choice', player: 0, forced: false, choices: [{ value: 0, label: '连锁发动', card: { code: 12345678, controller: 0, location: 2, description: 0 } }, { value: -1, label: '不连锁／继续' }] } },
  { name: 'chain16_forced', phase: 4, prompt: { id: 'p09', opcode: 16, kind: 'choice', player: 0, forced: true, choices: [{ value: 0, label: '连锁发动', card: { code: 12345678, controller: 0, location: 4, description: 0, forced: true } }] } },
  { name: 'place18', phase: 4, prompt: { id: 'p10', opcode: 18, kind: 'places', player: 0, count: 1, places: [{ controller: 0, location: 4, sequence: 0 }] } },
  { name: 'pos19', phase: 4, prompt: { id: 'p11', opcode: 19, kind: 'choice', player: 0, code: 12345678, choices: [{ value: 1, label: '表侧攻击' }, { value: 4, label: '表侧守备' }] } },
  { name: 'tribute20', phase: 4, prompt: { id: 'p12', opcode: 20, kind: 'cards', player: 0, min: 1, max: 1, cancelable: false, cards: [{ code: 12345678, controller: 0, location: 4, sequence: 0, tribute: 1 }] } },
  { name: 'sort21', phase: 4, prompt: { id: 'p13', opcode: 21, kind: 'sort', player: 0, cards: [{ code: 12345678, controller: 0, location: 4, sequence: 0 }, { code: 87654321, controller: 0, location: 16, sequence: 0 }] } },
  { name: 'counter22', phase: 4, prompt: { id: 'p14', opcode: 22, kind: 'counters', player: 0, count: 2, cards: [{ code: 12345678, controller: 0, location: 4, sequence: 0, available: 1 }, { code: 87654321, controller: 0, location: 8, sequence: 0, available: 2 }] } },
  { name: 'sum23', phase: 4, prompt: { id: 'p15', opcode: 23, kind: 'cards', player: 0, target: 4, mode: 0, min: 1, max: 1, mandatory: [], cards: [{ code: 12345678, controller: 0, location: 4, sequence: 0, level: 4, parameter: 4 }] } },
  { name: 'disfield24', phase: 4, prompt: { id: 'p16', opcode: 24, kind: 'places', player: 0, count: 1, places: [{ controller: 1, location: 4, sequence: 2 }] } },
  { name: 'sortcard25', phase: 4, prompt: { id: 'p17', opcode: 25, kind: 'sort', player: 0, cards: [{ code: 12345678, controller: 0, location: 1, sequence: 0 }] } },
  { name: 'unselect26', phase: 4, prompt: { id: 'p18', opcode: 26, kind: 'toggle', player: 0, min: 1, max: 1, finishable: false, cancelable: false, selected: [], cards: [{ code: 12345678, controller: 0, location: 2, sequence: 0 }] } },
  { name: 'rock132', phase: 4, prompt: { id: 'p19', opcode: 132, kind: 'choice', player: 0, choices: [{ value: 1, label: '石头' }, { value: 2, label: '剪刀' }, { value: 3, label: '布' }] } },
  { name: 'race140', phase: 4, prompt: { id: 'p20', opcode: 140, kind: 'bits', player: 0, count: 1, choices: [{ value: 1, label: '1' }, { value: 2, label: '2' }] } },
  { name: 'attr141', phase: 4, prompt: { id: 'p21', opcode: 141, kind: 'bits', player: 0, count: 1, choices: [{ value: 1, label: '1' }, { value: 2, label: '2' }] } },
  { name: 'card142_no_list', phase: 4, prompt: { id: 'p22', opcode: 142, kind: 'announce', player: 0, filters: [], choices: [] } },
  { name: 'num143', phase: 4, prompt: { id: 'p23', opcode: 143, kind: 'choice', player: 0, choices: [{ value: 0, label: '1' }, { value: 1, label: '2' }] } },
];

test('All registered pilots with runtime fallback return encodable decisions for all 23 OCGCore prompt probes', async () => {
  const deck = { main: [14558127, 23434538], extra: [] };
  const failures = [];
  const origWarn = console.warn;
  console.warn = () => {};
  try {
    for (const entry of PILOT_REGISTRY) {
      for (const probe of PROBES) {
        const { pilot } = await createDeckStrategyPilotAsync(deck, {
          forcePilotId: entry.id,
          seat: 0,
          validateAnswer: responseBytes,
        });
        const state = {
          turn: 2,
          turnPlayer: probe.turnPlayer ?? 0,
          phase: probe.phase,
          lp: [8000, 8000],
          cards: [{ code: 12345678, controller: 0, location: 4, sequence: 0, position: 1, attack: 1500 }],
          prompt: probe.prompt,
        };
        try {
          const decision = pilot.answer(state, []);
          assert.ok(decision && decision.answer !== undefined, 'returned undefined answer');
          const bytes = responseBytes(probe.prompt, decision.answer);
          assert.ok(bytes instanceof Uint8Array && bytes.length > 0, 'encoded empty bytes');
        } catch (err) {
          failures.push(`[${entry.id} ${probe.name}] ${err.message}`);
        }
      }
    }
  } finally {
    console.warn = origWarn;
  }
  assert.deepEqual(failures, [], `Runtime fallback failures (${failures.length}):\n${failures.slice(0, 20).join('\n')}`);
});

test('UnifiedPilotAdapter degrades malformed specialist answers to SharedDefaultPilot when validateAnswer is provided', () => {
  const prompt = {
    id: 'bad:1', opcode: 15, kind: 'cards', player: 0, min: 1, max: 1, cancelable: false,
    cards: [{ code: 14558127, controller: 0, location: 2, sequence: 0 }],
  };
  const brokenRaw = { answer: () => ({ answer: { indices: [99] }, reason: 'corrupt index' }) };
  const fallback = new SharedDefaultPilot({ main: [14558127], extra: [] });
  const adapter = new UnifiedPilotAdapter(brokenRaw, {
    pilotId: 'broken-test',
    tier: 'specialist',
    seat: 0,
    forwardObservations: false,
    fallback,
    catchFallbackErrors: true,
    validateAnswer: responseBytes,
  });
  const origWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const res = adapter.answer({ turn: 1, turnPlayer: 0, phase: 4, lp: [8000, 8000], cards: prompt.cards, prompt }, []);
    assert.deepEqual(res?.answer, { indices: [0] });
    assert.ok(warnings.some(w => w.includes('[PilotFallback:broken-test]') && w.includes('invalid response')));
  } finally {
    console.warn = origWarn;
  }
});

test('createDeckStrategyPilotAsync supports disableFallback for strict diagnostic runs', async () => {
  const { pilot } = await createDeckStrategyPilotAsync({ main: [14558127], extra: [] }, {
    forcePilotId: 'witchcraft',
    seat: 0,
    disableFallback: true,
  });
  assert.throws(() => pilot.answer({
    turn: 2, turnPlayer: 0, phase: 4, lp: [8000, 8000], cards: [],
    prompt: { id: 'strict:1', opcode: 14, kind: 'choice', player: 0, choices: [{ value: 0, label: 'A' }] },
  }, []), /uncovered/i);
});
