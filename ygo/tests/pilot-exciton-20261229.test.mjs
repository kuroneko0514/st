import {
  assert, test, accord, dragoon, body, xyz, extra, idle, special, activate, chain, pilotsFor, play,
} from './pilot-audit-fixtures.mjs';

const knight = xyz(46772449);
const offer = extra(knight);
const materials = [body(25259669), body(1833916, 1)];
const summon = idle(special(offer));
const behind = { counts: [{ 2: 0 }, { 2: 1 }] };
const equal = { counts: [{ 2: 0 }, { 2: 0 }] };
const backrow = { code: 0, controller: 1, location: 8, position: 8, sequence: 0 };
const pressure = [accord, backrow, { ...backrow, sequence: 1 }];
const programs = await pilotsFor(knight.code);
test('every active Exciton Knight build is represented', () => assert.equal(programs.size, 16));
for (const [id, create] of programs) {
  const ask = (cards, prompt, state = behind) => play(create(), cards, prompt, [], state).value;
  test(`${id} | two materials become one Knight, breaking the hand/field tie`, () => {
    assert.equal(ask([...materials, offer, accord], summon), 1);
    assert.equal(ask([...materials, offer, accord], summon, equal), 7);
  });
  test(`${id} | the wipe spares its source and answers one 3300 ATK boss`, () => {
    assert.equal(ask([knight, accord], idle(activate(knight))), 5);
    assert.equal(ask([knight, accord], chain(knight), { ...behind, turnPlayer: 1, phase: 32 }), 0);
  });
  test(`${id} | destruction cannot solve a lone protected Dragoon`, () => {
    assert.equal(ask([...materials, offer, dragoon], summon), 7);
    assert.equal(ask([knight, dragoon], idle(activate(knight))), 7);
  });
  test(`${id} | no wipe with a negated or empty Knight`, () => {
    for (const change of [{ status: 1 }, { disabled: true }, { overlays: [] }]) {
      const stopped = { ...knight, ...change };
      assert.equal(ask([stopped, ...pressure], idle(activate(stopped))), 7);
    }
  });
}
