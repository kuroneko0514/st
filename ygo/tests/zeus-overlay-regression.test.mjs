import test from 'node:test';
import assert from 'node:assert/strict';
import library from '../src/core/duel/browser/DeckLibrary.json' with { type: 'json' };
import { PILOT_REGISTRY } from '../src/core/duel/strategy/PilotRegistry.ts';
import { EgyptianGodsPilot } from '../src/core/duel/strategy/EgyptianGodsPilot.ts';
import { FireKingPilot } from '../src/core/duel/strategy/FireKingPilot.ts';
import { K9Pilot } from '../src/core/duel/strategy/K9Pilot.ts';
import { SprightPilot } from '../src/core/duel/strategy/SprightPilot.ts';
import { VanquishSoulPilot } from '../src/core/duel/strategy/VanquishSoulPilot.ts';

const Z = 90448279, ACCORD = 39138610, MP2 = 256;
const hosts = {
  apophis: 55285840, bls: 21044178, brave: 62709239, centurion: 93854893, chainburn: 26096328,
  exosister: 59242457, fiendsmithpile: 79559912, galaxy: 63767246, gravekeeper: 72167543,
  grenmaju: 93854893, horus: 93854893, kashtira: 48626373, livetwin: 72167543, madolche: 49689480,
  mikanko: 76666602, mitsurugi: 90590303, purrely: 83827392, redeyes: 44405066, rikka: 33779875,
  shiningsarcophagus: 54757758, tearlaments: 55285840, timethief: 55285840, toadallyawesome: 72167543,
  toon: 46772449, traptrix: 1688285, utopia: 63767246, yosenju: 55285840, zoodiac: 74393852,
};
// These pilots also implement Zeus even though their current deck lists omit it.
const otherPilots = { egyptiangods: EgyptianGodsPilot,
  fireking: FireKingPilot, k9: K9Pilot, spright: SprightPilot, vanquishsoul: VanquishSoulPilot };
const message = (opcode, ...payload) => ({ opcode, raw: Buffer.from([opcode, ...payload]).toString('hex') });
const battle = [message(110, 0, 4, 0, 1, 0, 0, 0, 0), message(111, ...Array(26).fill(0)), message(114)];
function link(c, index, effect = 1) {
  const data = Buffer.alloc(17);
  data[0] = 70;
  data.writeUInt32LE(c.code, 1);
  data.set([c.controller, c.location, c.sequence, 1, c.controller, c.location, c.sequence], 5);
  data.writeUInt32LE(c.code * 16 + effect, 12);
  data[16] = index;
  return { opcode: 70, raw: data.toString('hex') };
}
const xyz = (code, n, sequence = 0) => ({ code, controller: 0, location: 4, sequence, position: 1,
  type: 0x800021, rank: code === Z ? 12 : 4, attack: code === Z ? 3000 : 2500, overlays: Array(n).fill(14558127) });
const extra = { ...xyz(Z, 0), location: 64, position: 8 };
const accord = { code: ACCORD, controller: 1, location: 4, sequence: 0, position: 1, type: 0x4000021, attack: 3300 };
const row = [0, 1, 2].map(sequence => ({ code: 0, controller: 1, location: 8, sequence, position: 8 }));
const pressure = [accord, { ...accord, code: 68059897, attack: 2300, sequence: 1 },
  { code: 68337209, controller: 1, location: 8, sequence: 5, position: 1, type: 0x80002 }, ...row];
const yn = { choices: [{ label: '是／发动', value: 1 }, { label: '否', value: 0 }] };
const summon = { opcode: 11, choices: [{ label: '特殊召唤', value: 1, card: extra }, { label: '结束回合', value: 7 }] };
const wipe = (c, chain = false) => ({ opcode: chain ? 16 : 11, choices: [
  { label: chain ? '连锁发动' : '发动', value: chain ? 0 : 5, card: { ...c, description: Z * 16 + 1 }, descriptionId: Z * 16 + 1 },
  chain ? { label: '不连锁／继续', value: -1 } : { label: '结束回合', value: 7 },
] });
const next = { opcode: 10, toM2: true, choices: [{ label: '进入主要阶段 2', value: 2 }, { label: '结束回合', value: 3 }] };
const wall = { ...accord, code: 99999999, type: 0x21, targetable: false, destructible: false };
const weak = { ...accord, code: 111, type: 0x21, attack: 800 };
const program = {};
test('all Zeus decks, including Side Deck copies, have a regression fixture', () => {
  const ids = new Set(library.filter(d => d.ydk.split(/\r?\n/).includes(String(Z))).map(d => d.pilotId));
  assert.deepEqual(new Set(Object.keys(hosts)), ids);
});
for (const id of [...Object.keys(hosts), ...Object.keys(otherPilots)]) {
  const Pilot = otherPilots[id] ?? await PILOT_REGISTRY.find(entry => entry.id === id).load();
  const host = hosts[id] ?? 55285840;
  program[id] = () => new Pilot({ main: [14558127, 23434538], extra: [host, Z] });
  const ask = (cards, prompt, history = [], turnPlayer = 0, phase = MP2, ai = program[id]()) =>
    play(ai, cards, prompt, history, phase, turnPlayer);
  const base = { ...xyz(host, 3), status: 1 }, z = xyz(Z, 2);
  const counter = [link(z, 1), link(accord, 2)];
  const board = [base, extra, ...pressure];
  function selectHost(empty, funded) {
    const ai = program[id]();
    const cards = [empty, funded, extra, ...pressure];
    ask(cards, summon, battle, 0, MP2, ai);
    const answer = ask(cards, { opcode: 26, code: Z, cards: [empty, funded], hint: 513,
      min: 1, max: 1, selected: [], cancelable: true }, battle, 0, MP2, ai);
    return { value: answer.indices?.[0] };
  }
  const probes = {
    mp2: [2, () => ask(board, next, battle, 0, 32)],
    reversed: [2, () => ask(board, { ...next, choices: next.choices.toReversed() }, battle, 0, 32)],
    wall: [1, () => ask([base, extra, wall], summon, battle)],
    wallWipe: [5, () => ask([z, wall], wipe(z))],
    backrow: [1, () => ask([base, extra, ...row], summon, battle)],
    overlay: [1, () => ask(board, summon, battle)],
    oneMaterial: [1, () => ask([xyz(host, 1), extra, ...pressure], summon, battle)],
    single: [1, () => ask([base, extra, accord], summon, battle)],
    confirm: [1, () => {
      const ai = program[id]();
      ask(board, summon, battle, 0, MP2, ai);
      return ask(board, { opcode: 13, description: Z * 16, ...yn }, battle, 0, MP2, ai);
    }],
    material: [1, () => selectHost(xyz(host, 0, 1), base)],
    funded: [1, () => selectHost(xyz(55285840, 0, 1), xyz(host, 1))],
    detach: [2, () => {
      const ai = program[id](), full = xyz(Z, 4);
      const cards = [full, ...pressure];
      ask(cards, wipe(full), [], 0, MP2, ai);
      const materials = full.overlays.map((code, position) => ({ code, position, controller: 0, location: 132, sequence: 0 }));
      const answer = ask(cards, { opcode: 15, cards: materials, hint: 519, min: 2, max: 2 }, [], 0, MP2, ai);
      assert.equal(answer.indices.length, 2);
      assert.ok(answer.indices.every(i => Number.isInteger(i) && i >= 0 && i < materials.length));
      return { value: new Set(answer.indices).size };
    }],
    mainOne: [7, () => ask(board, summon, [], 0, 4)],
    keepAllies: [7, () => ask([base, extra, xyz(26973555, 3, 1), xyz(63767246, 2, 2), weak], summon, battle)],
    opening: [0, () => ask([z, ...pressure], wipe(z, true), [], 1)],
    wipe: [5, () => ask([z, ...pressure], wipe(z))],
    boss: [5, () => ask([z, accord], wipe(z))],
    row: [5, () => ask([z, ...row], wipe(z))],
    ownTurnCL3: [0, () => ask([z, ...pressure], wipe(z, true), counter)],
    opponentTurnCL3: [0, () => ask([z, ...pressure], wipe(z, true), counter, 1)],
    weak: [7, () => ask([z, xyz(26973555, 3, 1), xyz(63767246, 2, 2), weak], wipe(z))],
    baronne: [0, () => ask([z, ...pressure], wipe(z, true), [link(z, 1), link({ ...accord, code: 84815190 }, 2)])],
    disabled: [7, () => {
      const stopped = { ...z, status: 1 };
      return ask([stopped, ...pressure], wipe(stopped));
    }],
    noSelfChain: [-1, () => ask([z, ...pressure], wipe(z, true), [link(z, 1)])],
    unrelated: [-1, () => ask([z, ...pressure], wipe(z, true), [link(z, 1), link(accord, 2, 0)])],
    unfunded: [-1, () => ask([xyz(Z, 1), ...pressure], wipe(xyz(Z, 1), true), counter)],
    empty: [7, () => ask([z], wipe(z))],
    attach221: [1, () => ask([xyz(Z, 1)], { opcode: 12, card: xyz(Z, 1), description: 221, ...yn })],
  };
  for (const [name, [expected, run]] of Object.entries(probes)) {
    test(`${id} | ${name}`, () => assert.equal(run().value, expected));
  }
}

function play(ai, cards, prompt, history = battle, phase = MP2, turnPlayer = 0) {
  return ai.answer({ cards, prompt: { player: 0, ...prompt }, turn: 5, lp: [8000, 8000], phase, turnPlayer }, history).answer;
}

const resolved = (code, location, effect) => [
  link({ code, location, sequence: 0, controller: 0 }, 1, effect), message(72, 1), message(73, 1), message(74),
];
const queen = { ...xyz(49689480, 3), overlays: [37164373, 11868731, 34680482], attack: 2750, rank: 5 };
const salon = { code: 71348837, location: 8, sequence: 0, controller: 0, position: 1, type: 0x20002 };
const damage = message(111, 0, 4, 0, 1, 190, 10, 0, 0, 0, 0, 0, 0, 0, 1, 4, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1);
const completed = [message(110, 0, 4, 0, 1, 1, 4, 2, 1), damage, message(114)];

test('turn 5 Madolche vs Maliss | Tiarafraise beats Binder, makes four-material Zeus and chains through Accord', () => {
  const ai = program.madolche();
  const board = [queen, salon, extra, ...pressure];
  const binder = { ...accord, code: 95454996, attack: 2300, sequence: 2 };
  const attack = { label: '攻击', value: 1, card: queen };
  assert.deepEqual(play(ai, [...board, binder], { ...next, choices: [attack, ...next.choices] }, [], 32), { value: 1 });
  assert.deepEqual(play(ai, board, next, completed, 32), { value: 2 });
  assert.deepEqual(play(ai, board, summon, completed), { value: 1 });
  assert.deepEqual(play(ai, board, { opcode: 13, description: Z * 16, ...yn }, completed), { value: 1 });
  assert.deepEqual(play(ai, board, { opcode: 26, code: Z, cards: [queen], hint: 513, selected: [],
    min: 1, max: 1, cancelable: true }, completed), { indices: [0] });
  const zeus = { ...xyz(Z, 4), overlays: [...queen.overlays, queen.code] };
  assert.deepEqual(play(ai, [zeus, salon, ...pressure], wipe(zeus), completed), { value: 5 });
  const paid = { ...zeus, overlays: zeus.overlays.slice(2) };
  assert.deepEqual(play(ai, [paid, salon, ...pressure], wipe(paid, true),
    [...completed, link(zeus, 1), link(accord, 2)]), { value: 0 });
});

test('Madolche | preserve a live queen on a weak board and respect all three resolved restrictions', () => {
  const fuel = { ...salon, location: 16 };
  assert.equal(play(program.madolche(), [queen, fuel, extra, weak], summon).value, 7);
  assert.equal(play(program.madolche(), [queen, extra, wall], summon).value, 1);
  assert.equal(play(program.madolche(), [queen, fuel, extra, wall], summon).value, 7);
  assert.equal(play(program.madolche(), [queen, fuel, extra, ...pressure], summon).value, 1);
  for (const lock of [[77848740, 4, 1], [9350312, 2, 0], [38745241, 4, 1]]) {
    assert.equal(play(program.madolche(), [queen, extra, ...pressure], summon, [...resolved(...lock), ...completed]).value, 7);
  }
});

test('Rikka | require a completed battle, respect plant lock and choose a funded Xyz', () => {
  const stack = { ...xyz(hosts.rikka, 3), status: 1 }, empty = xyz(hosts.rikka, 0, 1);
  const board = [empty, stack, extra, ...pressure];
  for (const history of [[], [battle[0]], [battle[0], message(112)], [...resolved(71734607, 4, 0), ...battle]]) {
    assert.equal(play(program.rikka(), board, summon, history).value, 7);
  }
  const ai = program.rikka();
  assert.equal(play(ai, board, summon, completed).value, 1);
  assert.deepEqual(play(ai, board, { opcode: 26, cards: [empty, stack], hint: 513,
    min: 1, max: 1, selected: [], cancelable: true }, completed), { indices: [1] });
  assert.deepEqual(play(ai, board, { opcode: 26, code: Z, cards: [empty], hint: 513,
    min: 1, max: 1, selected: [], cancelable: true }, completed), { cancel: true });
});

for (const id of ['rikka', 'mitsurugi']) {
  test(id + ' | reload from Deck instead of consuming a hand card', () => {
    const z = xyz(Z, 1), ai = program[id]();
    const hand = { code: 14558127, controller: 0, location: 2, sequence: 0, type: 0x21 };
    const deck = { ...hand, location: 1, code: 23434538 };
    const cards = [z, hand, deck];
    assert.equal(play(ai, cards, { opcode: 12, card: z, description: 221, ...yn }, []).value, 1);
    assert.deepEqual(play(ai, cards, { opcode: 15, cards: [hand, deck], hint: 513, min: 1, max: 1 },
      [link(z, 1, 2), message(72, 1)]), { indices: [1] });
  });
}

test('Purrely | protect unaffected Noir, cash in a depleted or disabled boss under pressure', () => {
  const noir = xyz(83827392, 5);
  assert.equal(play(program.purrely(), [noir, extra, ...pressure], summon).value, 7);
  for (const host of [{ ...noir, status: 1 }, xyz(noir.code, 3), xyz(26973555, 3), xyz(79559912, 2)]) {
    assert.equal(play(program.purrely(), [host, extra, ...pressure], summon).value, 1, String(host.code));
  }
});

for (const [id, code] of [['centurion', 71858682], ['centurion', 15982593], ['livetwin', 93672138]]) {
  test(id + ' | keep ' + code + ' against a weak board but wipe overwhelming pressure', () => {
    const ally = { ...xyz(code, 0, 1), type: id === 'centurion' ? 0x2021 : 0x4000021, rank: 0, attack: 3000 };
    const board = [xyz(hosts[id], 3), ally, extra];
    assert.equal(play(program[id](), [...board, weak], summon).value, 7);
    assert.equal(play(program[id](), [...board, ...pressure], summon).value, 1);
    const z = xyz(Z, 4);
    assert.equal(play(program[id](), [z, ally, ...pressure], wipe(z)).value, 5);
  });
}

for (const [id, code] of [['exosister', 59242457], ['exosister', 42741437], ['kashtira', 48626373],
  ['kashtira', 73542331], ['utopia', 63767246]]) {
  test(id + ' | value the surviving host ' + code + ' separately from lost allies', () => {
    const host = xyz(code, 3);
    assert.equal(play(program[id](), [host, extra, ...(id === 'utopia' ? pressure : [wall])], summon).value, 1);
    assert.equal(play(program[id](), [host, extra, weak], summon).value, 7);
  });
}

for (const id of ['madolche', 'rikka', 'grenmaju', 'purrely', 'exosister', 'kashtira', 'zoodiac']) {
  test(id + ' | standalone damage packet, direct attack and canceled attack', () => {
    const cards = [xyz(hosts[id], 3), extra, ...pressure];
    for (const events of [[damage], [battle[0], message(114)]])
      assert.equal(play(program[id](), cards, summon, events).value, 1);
    for (const events of [[battle[0]], [battle[0], message(112)]])
      assert.equal(play(program[id](), cards, summon, events).value, 7);
  });
}

test('Madolche | only pay again for Impermanence targeting Zeus', () => {
  const z = xyz(Z, 2), ally = xyz(hosts.madolche, 1, 1);
  const imperm = { ...salon, controller: 1, code: 10045474, type: 4, sequence: 4 };
  const react = target => play(program.madolche(), [z, ally, imperm, ...pressure], wipe(z, true),
    [link(z, 1), link(imperm, 2, 0), message(83, 1, 0, 4, target.sequence, 1)]).value;
  assert.equal(react(z), 0);
  assert.equal(react(ally), -1);
});

test('Toadally Awesome | trading a live negate for two hard threats is favorable', () => {
  const z = xyz(Z, 2), toad = xyz(90809975, 2, 1);
  assert.equal(play(program.toadallyawesome(), [z, toad, accord, { ...wall, sequence: 1 }], wipe(z)).value, 5);
});

test('Madolche | take direct lethal before a profitable backrow wipe', () => {
  const z = xyz(Z, 4);
  const prompt = { ...wipe(z), player: 0 };
  prompt.choices.splice(1, 0, { label: '进入战斗阶段', value: 6 });
  assert.equal(program.madolche().answer({ turn: 5, turnPlayer: 0, phase: 4, lp: [8000, 2500],
    cards: [z, ...row], prompt }, []).answer.value, 6);
});
