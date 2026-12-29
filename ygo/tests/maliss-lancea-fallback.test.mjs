import test from 'node:test';
import assert from 'node:assert/strict';
import { MalissReferencePilot } from '../src/core/duel/strategy/MalissReferencePilot.ts';
import { MALISS as M } from '../src/core/duel/strategy/MalissReferencePrograms.ts';
import { createDeckStrategyPilotAsync } from '../src/core/duel/strategy/DeckStrategyPilot.ts';

const LANCEA = 34267821;

function chainMsg(code, owner, location, sequence, n = 0, index = 1) {
  const b = Buffer.alloc(17);
  b[0] = 70;
  b.writeUInt32LE(code, 1);
  b[5] = b[9] = owner;
  b[6] = b[10] = location;
  b[7] = b[11] = sequence;
  b.writeUInt32LE(code * 16 + n, 12);
  b[16] = index;
  return { opcode: 70, raw: b.toString('hex') };
}

function lanceaResolvedHistory() {
  return [
    chainMsg(LANCEA, 1, 2, 0, 0, 1),
    { opcode: 72, raw: '4801' },
    { opcode: 73, raw: '4901' },
    { opcode: 74, raw: '4a' },
  ];
}

const sampleDeck = {
  main: [
    M.dormouse, M.dormouse, M.dormouse,
    M.rabbit, M.rabbit, M.rabbit,
    M.cat, M.cat,
    M.hare, M.hare,
    M.underground, M.underground, M.underground,
    M.backup, M.backup, M.wizard,
    M.mtp, M.gwc, M.tb, M.mirror,
    M.imperm, M.imperm, M.imperm,
    M.ash, M.ash, M.maxx, M.maxx,
  ],
  extra: [
    M.decoder, M.lingu, M.wicked, M.splash, M.transcode,
    M.ransom, M.binder, M.hearts, M.accord, M.firewall, 29301450, 86066372,
  ],
};

test('Maliss under resolved Lancea sets usable backrow and ends Main Phase instead of returning undefined', () => {
  const pilot = new MalissReferencePilot(sampleDeck);
  const underground = { code: M.underground, controller: 0, location: 2, sequence: 0 };
  const dormouse = { code: M.dormouse, controller: 0, location: 2, sequence: 1 };
  const imperm = { code: M.imperm, controller: 0, location: 2, sequence: 2 };
  const deckRabbit = { code: M.rabbit, controller: 0, location: 1, sequence: 0 };
  const history = lanceaResolvedHistory();

  // First Main Phase prompt after Lancea resolves: should NOT waste Underground or Dormouse; sets Imperm first.
  const first = pilot.answer({
    turn: 1, turnPlayer: 0, phase: 4, lp: [8000, 8000],
    cards: [underground, dormouse, imperm, deckRabbit],
    prompt: {
      id: 'lancea:1', opcode: 11, player: 0,
      choices: [
        { label: '发动', value: 1, card: { ...underground, description: 0 } },
        { label: '通常召唤', value: 2, card: dormouse },
        { label: '覆盖魔法／陷阱', value: 3, card: imperm },
        { label: '结束回合', value: 7 },
      ],
    },
  }, history);
  assert.deepEqual(first?.answer, { value: 3 });

  // Second Main Phase prompt after setting Imperm: must end turn cleanly, never return undefined.
  const second = pilot.answer({
    turn: 1, turnPlayer: 0, phase: 4, lp: [8000, 8000],
    cards: [underground, dormouse, { ...imperm, location: 8, sequence: 0, position: 8 }, deckRabbit],
    prompt: {
      id: 'lancea:2', opcode: 11, player: 0,
      choices: [
        { label: '发动', value: 1, card: { ...underground, description: 0 } },
        { label: '通常召唤', value: 2, card: dormouse },
        { label: '结束回合', value: 7 },
      ],
    },
  }, history);
  assert.deepEqual(second?.answer, { value: 7 });
});

test('Maliss paused mid-route after Lancea finishes Main Phase across multiple opcode 11 prompts', () => {
  const pilot = new MalissReferencePilot(sampleDeck);
  const dormouse = { code: M.dormouse, controller: 0, location: 4, sequence: 0, position: 1 };
  const imperm = { code: M.imperm, controller: 0, location: 2, sequence: 0 };
  const history = lanceaResolvedHistory();

  // Simulate an active program whose next step (Dormouse banish) is blocked by Lancea -> pause() -> set Imperm.
  pilot.program = {
    id: 'dormouse-mtp', sourceIds: [], opening: [M.dormouse],
    minimumMain: {}, minimumExtra: {}, goal: { field: [], spells: [] }, notes: [],
    steps: [{ id: 'dormouse:monster:0', card: M.dormouse, from: 'monster', op: 'activate', effect: 0, window: 'main', nodes: [], sourceIds: [] }],
  };
  pilot.remaining = [0];

  const setStep = pilot.answer({
    turn: 1, turnPlayer: 0, phase: 4, lp: [8000, 8000],
    cards: [dormouse, imperm],
    prompt: {
      id: 'paused:1', opcode: 11, player: 0,
      choices: [
        { label: '覆盖魔法／陷阱', value: 4, card: imperm },
        { label: '结束回合', value: 7 },
      ],
    },
  }, history);
  assert.deepEqual(setStep?.answer, { value: 4 });
  assert.equal(pilot.stopped, true);

  // Follow-up opcode 11 after setting Imperm while pilot.stopped === true used to return undefined!
  const endStep = pilot.answer({
    turn: 1, turnPlayer: 0, phase: 4, lp: [8000, 8000],
    cards: [dormouse, { ...imperm, location: 8, sequence: 0, position: 8 }],
    prompt: {
      id: 'paused:2', opcode: 11, player: 0,
      choices: [{ label: '结束回合', value: 7 }],
    },
  }, history);
  assert.deepEqual(endStep?.answer, { value: 7 });
});

test('Maliss under Lancea still Normal Summons White Rabbit to set a trap', () => {
  const pilot = new MalissReferencePilot(sampleDeck);
  const rabbit = { code: M.rabbit, controller: 0, location: 2, sequence: 0 };
  const gwc = { code: M.gwc, controller: 0, location: 1, sequence: 0 };
  const history = lanceaResolvedHistory();

  const summon = pilot.answer({
    turn: 1, turnPlayer: 0, phase: 4, lp: [8000, 8000],
    cards: [rabbit, gwc],
    prompt: {
      id: 'lancea-rabbit:1', opcode: 11, player: 0,
      choices: [
        { label: '通常召唤', value: 2, card: rabbit },
        { label: '结束回合', value: 7 },
      ],
    },
  }, history);
  assert.deepEqual(summon?.answer, { value: 2 });
});

test('createDeckStrategyPilotAsync attaches SharedDefaultPilot fallback for legacy maliss on uncovered windows', async () => {
  const { pilot } = await createDeckStrategyPilotAsync(sampleDeck, { seat: 1, forcePilotId: 'maliss' });
  const decision = pilot.answer({
    turn: 2, turnPlayer: 0, phase: 4, lp: [8000, 8000],
    cards: [{ code: 12345678, controller: 1, location: 2, sequence: 0 }],
    prompt: {
      id: 'opp-unknown:1', opcode: 16, player: 1, forced: false,
      choices: [
        { label: '连锁发动', value: 0, card: { code: 12345678, controller: 1, location: 2, description: 0 } },
        { label: '不连锁／继续', value: -1 },
      ],
    },
  }, []);
  assert.deepEqual(decision?.answer, { value: -1 });
});
