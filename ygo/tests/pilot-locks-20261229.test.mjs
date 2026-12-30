import {
  assert, test, buildsFor, ask, body, link, xyz, extra, dragoon, baronne, ash, brandedFusion, battle,
  idle, special, chain, yn, msg, word, address, chaining, reference, spellChain, enemyTurn,
} from './pilot-audit-fixtures.mjs';

const trap = code => body(code, 1, { type: 4, location: 2, position: 0 });
const impulse = trap(40366667), purge = trap(97045737);
const field = c => ({ ...c, location: 8, position: 1 });
const move = (from, to) => msg(50, ...word(from.code), ...address(from), ...address(to), ...word(0x40));
const turn = msg(40, 1);
const after = (card, negated, i = 0) => [
  chaining(card, 1, i), msg(71, 1), msg(72, 1), ...(negated ? [msg(negated, 1)] : []), msg(73, 1), msg(74),
];
const aluber = body(62962630, 0, { controller: 1, attack: 1800 });
const apollousa = link(4280258, 5, 4, { attack: 1600, attribute: 8 });
const starter = field({ ...trap(15443125), type: 0x10002 });
const gigantic = xyz(54498517, 2, { rank: 2 });

for (const card of [impulse, purge]) {
  for (const { deck, create } of await buildsFor(card.code)) {
    test(`${deck.id} | ${card.code} locks only after successful hand resolution, including a hand-to-zone move`, () => {
      const testImpulse = card === impulse, source = testImpulse ? aluber : brandedFusion;
      const responder = testImpulse ? apollousa : { ...ash, location: 2 };
      const respond = (history, ai = create()) => ask(ai, [source, responder], chain(reference(responder)),
        [...history, testImpulse ? chaining(source) : spellChain(source), msg(71, 1)], { ...enemyTurn, turn: 5 }).value;
      const onField = field(card);
      assert.equal(respond([]), 0);
      assert.equal(respond([...after(card), turn]), -1);
      assert.equal(respond([move(card, onField), ...after(onField), turn]), -1);
      assert.equal(respond([move(card, { ...onField, position: 8 }), ...after(onField), turn]), 0);
      assert.equal(respond([...after(onField), turn]), 0);
      assert.equal(respond([...after({ ...card, controller: 1 }), turn]), 0);
      for (const n of [75, 76]) {
        assert.equal(respond([...after(card, n), turn]), 0);
        assert.equal(respond([move(card, onField), ...after(onField, n), turn]), 0);
      }
    });
  }
}

test('Mitsurugi keeps LIGHT effects while Impulse is pending and after effect negation', async () => {
  const { create } = (await buildsFor(impulse.code)).find(x => x.deck.pilotId === 'mitsurugi');
  const veiler = body(97268402, 1, { type: 0x1021, location: 2, attribute: 16 });
  const check = history => ask(create(), [veiler, aluber], chain(reference(veiler)), history, enemyTurn).value;
  assert.equal(check([chaining(impulse), msg(71, 1), chaining(aluber, 2), msg(71, 2)]), 0);
  assert.equal(check([...after(impulse, 76), chaining(aluber), msg(71, 1)]), 0);
  assert.equal(check([...after(impulse), chaining(aluber), msg(71, 1)]), -1);
});

test('Dominus negation on one link never erases an earlier duel-long restriction', async () => {
  const { create } = (await buildsFor(impulse.code)).find(x => x.deck.pilotId === 'maliss');
  const history = [...after(impulse), turn, ...after(impulse, 75), chaining(aluber), msg(71, 1)];
  assert.equal(ask(create(), [apollousa, aluber], chain(reference(apollousa)), history, enemyTurn).value, -1);
});

const { create: runick } = (await buildsFor(starter.code)).find(x => x.deck.pilotId === 'runick');
for (const c of [gigantic, starter, { ...gigantic, controller: 1 }, { ...starter, controller: 1 }]) {
  test(`Runick | ${c.code} owner ${c.controller} applies the Level/Rank/Link 2 lock only for this turn`, () => {
    const target = extra(baronne);
    const cast = history => ask(runick(), [target, ash, body(2563463, 2, { level: 7, attack: 2000, attribute: 8 })],
      idle(special(target)), history).value;
    assert.equal(cast([]), 1);
    assert.equal(cast(after(c)), c.controller && c.code === starter.code ? 1 : 7);
    for (const n of [75, 76]) assert.equal(cast(after(c, n)), 1);
    assert.equal(cast([...after(c), turn]), 1);
  });
}

test('Purrely observes the opposing Gigantic restriction without borrowing an opposing Starter lock', async () => {
  const { create } = (await buildsFor(98127546)).find(x => x.deck.pilotId === 'purrely');
  const target = extra(link(98127546, 0, 5)), ip = link(65741786, 5, 2);
  const pool = [target, ip, ash, body(97268402, 2), dragoon];
  const cast = history => ask(create(), pool, idle(special(target)), history).value;
  const opponent = { ...gigantic, controller: 1 };
  assert.equal(cast(after(opponent)), 7);
  assert.equal(cast(after(opponent, 76)), 1);
  assert.equal(cast(after({ ...starter, controller: 1 })), 1);
  assert.equal(cast([...after(opponent), turn]), 1);
});

test('Runick | One Day of Peace covers the resolving and following turns but never a negated link', () => {
  const peace = field({ ...trap(33782437), type: 2 });
  const enter = history => ask(runick(), [baronne], idle(battle), history).value;
  for (const controller of [0, 1]) {
    const card = { ...peace, controller };
    assert.equal(enter(after(card)), 7);
    assert.equal(enter([...after(card), turn]), 7);
    assert.equal(enter([...after(card), turn, msg(40, 0)]), 6);
    for (const n of [75, 76]) assert.equal(enter(after(card, n)), 6);
  }
});

test('Runick | 221 standby keeps a fresh Baronne, trades a spent copy and clears on departure', () => {
  const card = { ...ash, location: 16 };
  const confirm = history => ask(runick(), [baronne, card], yn(reference(baronne)), history, { ...enemyTurn, phase: 2 }).value;
  const spent = after(baronne, 0, 1);
  assert.equal(confirm([]), 0);
  assert.equal(confirm([...spent, turn]), 1);
  assert.equal(confirm([...spent, move(baronne, { ...baronne, location: 16 }), turn]), 0);
});
