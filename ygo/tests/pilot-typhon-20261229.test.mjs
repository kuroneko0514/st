import {
  assert, test, body, xyz, link, extra, accord, dragoon, idle, special, activate, pick, yn,
  msg, word, address, chaining, play, pilotsFor,
} from './pilot-audit-fixtures.mjs';

const typhon = xyz(93039339, 0, { attack: 2900, defense: 2900, rank: 12, overlays: [14558127] });
const offer = extra(typhon);
const summon = idle(special(offer));
const spent = { ...typhon, overlays: [] };
const red = { ...dragoon, attack: 4000 };
const small = body(14558127, 1, { controller: 1, attack: 0, level: 3, defense: 1800, type: 0x1021 });
const extraSummon = c => [
  msg(50, ...word(c.code), c.controller, 64, c.sequence, 8, ...address(c), ...word(0)),
  msg(62, ...word(c.code), ...address(c)), msg(63),
];
const previous = [msg(40, 1), ...extraSummon({ ...accord, sequence: 5 }), ...extraSummon(red), msg(40, 0), msg(41, 4, 0)];
const resolving = [...previous, chaining(typhon, 1, 1), msg(72, 1), msg(2, 3, 0, ...word(505))];
const programs = await pilotsFor(typhon.code);
const disabledHost = {
  ancientgear: xyz(90590303, 0, { attack: 2100 }),
  apophis: body(97800311, 0, { type: 0x61, level: 6, attack: 2800 }),
  busterblader: body(86240887, 0, { type: 0x61, level: 8, attack: 2800 }),
  centurion: body(71858682, 0, { type: 0x2021, level: 12, attack: 3000 }),
  chainburn: xyz(44405066, 0, { rank: 7, attack: 2800 }),
  egyptiangods: xyz(56910167, 0, { rank: 10, attack: 3000 }),
  exosister: xyz(59242457, 0, { attack: 2800 }),
  fiendsmithpile: xyz(79559912, 0, { rank: 6, attack: 2800 }),
  horus: xyz(3292267, 0, { rank: 8, attack: 3000 }),
  millenniumexodia: link(98127546, 0, 5, { attack: 3000 }),
  oddeyes: body(53262004, 0, { type: 0x61, level: 7, attack: 2500 }),
  purrely: xyz(83827392, 0, { rank: 7, attack: 2800 }),
  rda: body(9753964, 0, { type: 0x2021, level: 9, attack: 3200 }),
  rikka: xyz(33779875, 0, { rank: 8, attack: 2800 }),
  runick: body(84815190, 0, { type: 0x2021, level: 10, attack: 3000 }),
  thunderdragon: body(15291624, 0, { type: 0x61, level: 8, attack: 2600 }),
};
const spentHosts = new Set(['chainburn', 'egyptiangods', 'exosister', 'fiendsmithpile', 'horus', 'purrely', 'rikka']);

test('every active TY-PHON build is represented', () => assert.equal(programs.size, 38));
for (const [id, create] of programs) {
  const run = (ai, cards, prompt, history = previous, phase = 4) =>
    play(ai, cards, prompt, history, { phase });
  test(`${id} | TY-PHON bounces untargetable Dragoon at resolution, never its own body`, () => {
    for (const pool of [[spent, red, small], [small, red, spent], [spent, red]]) {
      const ai = create();
      const field = pool.map(c => c === spent ? typhon : c);
      assert.equal(run(ai, field, idle(activate(typhon, 1))).value, 5);
      assert.deepEqual(run(ai, pool, pick(pool, 1, 505), resolving).indices, [1]);
    }
  });
  test(`${id} | TY-PHON preserves material while negated by either native flag`, () => {
    for (const props of [{ status: 1 }, { disabled: true }]) {
      const source = { ...typhon, ...props };
      assert.equal(run(create(), [source, accord], idle(activate(source, 1))).value, 7);
    }
  });
  const commit = host => {
    const ai = create();
    const cards = [offer, host, red];
    assert.equal(run(ai, cards, summon).value, 1, 'summon');
    assert.equal(run(ai, cards, yn(undefined, offer.code * 16, 13)).value, 1, 'alternate procedure');
    const material = pick([host], 1, 513, { opcode: 26, selected: [], cancelable: true });
    assert.deepEqual(run(ai, cards, material, [...previous, msg(2, 3, 0, ...word(513))]).indices, [0], 'host');
  };
  if (disabledHost[id]) test(`${id} | a negated highest-ATK monster is still a legal recovery host`, () => {
    for (const props of [{ status: 1 }, { disabled: true }]) commit({ ...disabledHost[id], ...props });
  });
  else if (['brave', 'dracotail', 'madolche', 'raidraptor', 'shiningsarcophagus', 'yugiboss'].includes(id))
    test(`${id} | commits the TY-PHON procedure it chose`, () => commit({ ...small, controller: 0, status: 1 }));
  if (spentHosts.has(id)) test(`${id} | a spent Xyz cannot supply its interruption`, () => {
    commit({ ...disabledHost[id], overlays: id === 'purrely' ? [25259669] : [] });
  });
}
