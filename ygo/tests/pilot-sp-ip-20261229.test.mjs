import {
  assert, test, body, link, extra, accord, dragoon, chain, pick, yn, msg, chaining, target, buildsFor, ask,
  hint, reference,
} from './pilot-audit-fixtures.mjs';

const sp = link(29301450, 5, 2, { attack: 1600 });
const ip = link(65741786, 5, 2, { attack: 800 });
const boss = body(84815190, 0, { level: 10, attack: 3000, type: 0x2021 });
const spare = body(14558127, 1, { type: 0x1021, attack: 0, level: 3 });
const imperm = body(10045474, 0, { controller: 1, location: 8, type: 4 });
const veiler = body(97268402, 0, { controller: 1, location: 2, type: 0x1021 });
const pop = { ...boss, controller: 1 };
const opponent = { turnPlayer: 1 };
const incoming = (c, t) => [chaining(c), target(t), msg(71, 1)];
const select = (...pool) => pick(pool.map(reference), 1, 503);
const quick = chain(reference(sp), 1);
const spBuilds = await buildsFor(sp.code);
const ipBuilds = await buildsFor(ip.code);
const paired = ipBuilds.filter(({ deck }) => deck.extra.includes(sp.code));

test('active S:P and I:P coverage includes alternate artwork and lists without the other Link', () => {
  assert.deepEqual([spBuilds.length, ipBuilds.length, paired.length], [150, 76, 64]);
  assert.deepEqual([spBuilds, ipBuilds].map(rows => new Set(rows.map(x => x.deck.pilotId)).size), [57, 41]);
});

for (const { deck, create } of spBuilds) {
  test(`${deck.id} | S:P evades a negate or targeted removal on either turn and keeps the live boss`, () => {
    const pool = [boss, spare, sp, accord];
    for (const turnPlayer of [0, 1]) {
      const ai = create(), state = { turnPlayer }, history = incoming(imperm, sp);
      const play = p => ask(ai, pool, p, history, state);
      assert.equal(play(quick).value, 0);
      history.push(hint(503));
      assert.deepEqual(play(select(boss, spare, sp)).indices, [2]);
      history.push(target(sp), hint(503));
      assert.deepEqual(play(select(boss, spare, accord)).indices, [2]);
      assert.equal(ask(create(), [sp, pop], quick, incoming(pop, sp), state).value, 0);
    }
    assert.equal(ask(create(), pool, quick, incoming(veiler, sp)).value, 0);
    const ai = create(), history = [chaining(pop), target(boss), target(pop), msg(71, 1)];
    assert.equal(ask(ai, [sp, boss, pop], quick, history, opponent).value, 0);
    history.push(chaining(sp, 2, 1), hint(503));
    assert.deepEqual(ask(ai, [sp, boss, pop], select(sp, boss), history, opponent).indices, [1]);
    history.push(target(boss), hint(503));
    assert.deepEqual(ask(ai, [sp, boss, pop], select(sp, pop), history, opponent).indices, [1]);
  });
  test(`${deck.id} | S:P 221 opens the graveyard, takes an opponent's card, preserves direct lethal`, () => {
    const ai = create(), grave = { ...accord, location: 16 };
    const confirm = yn(reference(sp)), board = [sp, boss, grave], history = [];
    assert.equal(ask(ai, [sp, boss, accord], confirm).value, 1);
    history.push(hint(503));
    assert.deepEqual(ask(ai, [sp, boss, accord], select(boss, sp, accord), history).indices, [2]);
    assert.equal(ask(create(), board, confirm, [], { lp: [8000, 1500] }).value, 0);
    assert.equal(ask(create(), [sp, boss], confirm).value, 0);
    const full = create(), resolving = [chaining(sp), hint(575)];
    const field = pick([sp, boss].map(reference), 1, 575, { cancelable: true });
    assert.deepEqual(ask(full, board, field, resolving), { cancel: true });
    resolving.push(hint(503));
    assert.deepEqual(ask(full, board, select(boss, sp, grave), resolving).indices, [2]);
  });
  test(`${deck.id} | S:P cannot pair with an untargetable monster or evade after negation`, () => {
    const history = incoming(imperm, sp);
    assert.equal(ask(create(), [sp, dragoon], quick, history).value, -1);
    assert.equal(ask(create(), [sp, boss, dragoon], yn(reference(sp))).value, 0);
    assert.equal(ask(create(), [sp, boss, dragoon], quick, incoming(veiler, sp)).value, -1);
    assert.equal(ask(create(), [sp, boss, imperm], quick, history, opponent).value, -1);
    for (const flag of [{ status: 1 }, { disabled: true }]) {
      const pool = [{ ...sp, ...flag }, accord];
      assert.equal(ask(create(), pool, quick, history).value, -1);
      assert.equal(ask(create(), pool, yn(reference(sp))).value, 0);
    }
    const ai = create(), pool = [sp, spare, boss];
    assert.equal(ask(ai, pool, quick, history).value, 0);
    history.push(hint(503));
    assert.deepEqual(ask(ai, pool, select(boss, sp, spare), history).indices, [1]);
    history.push(hint(503));
    assert.deepEqual(ask(ai, pool, select(boss, spare), history).indices, [1]);
  });
  test(`${deck.id} | S:P keeps its native index alongside another counter and selects both targets`, () => {
    const ai = create(), history = incoming(imperm, sp), pool = [boss, sp, spare, accord, imperm];
    const offer = { ...quick, choices: [
      chain(reference(boss), 1).choices[0], { ...quick.choices[0], value: 1 }, quick.choices[1],
    ] };
    assert.equal(ask(ai, pool, offer, history, opponent).value, 1);
    history.push(hint(503));
    assert.deepEqual(ask(ai, pool, select(boss, sp, spare), history, opponent).indices, [1]);
    history.push(hint(503));
    assert.deepEqual(ask(ai, pool, select(boss, spare, accord), history, opponent).indices, [2]);
  });
}

for (const { deck, create } of ipBuilds) {
  if (!deck.extra.includes(sp.code) && deck.extra.includes(38342335)) {
    test(`${deck.id} | I:P into Unicorn keeps Baronne across the end of the chain`, () => {
      const ai = create(), unicorn = extra(link(38342335, 3, 3)), fee = { ...spare, location: 2 };
      const pool = [ip, boss, fee, accord, imperm, unicorn], history = incoming(imperm, ip);
      const prompt = chain(reference(ip));
      assert.equal(ask(create(), pool, prompt, history, opponent).value, -1);
      pool.push(spare);
      assert.equal(ask(ai, pool, prompt, history, opponent).value, 0);
      history.push(chaining(ip, 2), msg(71, 2), msg(72, 2), hint(509));
      assert.deepEqual(ask(ai, pool, pick([reference(unicorn)], 1, undefined), history, opponent).indices, [0]);
      history.push(msg(73, 2), msg(74), hint(533));
      const toggle = (cards, selected) => pick(cards.map(reference), 2, undefined, {
        opcode: 26, kind: 'toggle', selected: selected.map(reference), max: 3, finishable: selected.length === 2,
      });
      assert.deepEqual(ask(ai, pool, toggle([boss, spare], [ip]), history, opponent).indices, [1]);
      assert.deepEqual(ask(ai, pool, toggle([boss], [ip, spare]), history, opponent), { cancel: true });
    });
  }
  test(`${deck.id} | I:P responds only in the opponent's two Main Phases`, () => {
    const prompt = chain(reference(ip)), incomingLink = incoming(imperm, ip);
    const alternatives = deck.extra.filter(id => [21887175, 38342335, 4280258, 98127546].includes(id))
      .map((code, i) => extra(link(code, i, code === 38342335 ? 3 : code === 98127546 ? 5 : 4)));
    const pool = deck.extra.includes(sp.code) ? [ip, spare, boss, extra(sp), accord] :
      [ip, link(50277355, 1, 2), { ...spare, location: 2 }, body(97268402, 2), accord, ...alternatives];
    for (const phase of [4, 256]) {
      assert.equal(ask(create(), pool, prompt, incomingLink, { ...opponent, phase }).value, 0);
    }
    for (const state of [{ turnPlayer: 0 }, { ...opponent, phase: 32 }, { ...opponent, phase: 512 }])
      assert.equal(ask(create(), pool, prompt, incomingLink, state).value, -1);
    for (const flags of [{ status: 1 }, { disabled: true }])
      assert.equal(ask(create(), [{ ...ip, ...flags }, ...pool.slice(1)], prompt, incomingLink, opponent).value, -1);
  });
}

for (const { deck, create } of paired) {
  test(`${deck.id} | I:P into S:P spends itself and a spare, including the unhinted second toggle`, () => {
    const offer = extra(sp), ai = create(), history = incoming(imperm, ip), pool = [ip, boss, spare, offer, accord];
    const prompt = chain({ ...reference(ip), code: 65741787 });
    assert.equal(ask(create(), [ip, boss, offer, accord], prompt, history, opponent).value, -1);
    const otherExtra = extra({ ...boss, sequence: 3 });
    assert.equal(ask(create(), [ip, boss, offer, accord, otherExtra], prompt, history, opponent).value, -1);
    assert.equal(ask(ai, pool, prompt, history, opponent).value, 0);
    history.push(chaining(ip, 2), msg(71, 2), msg(72, 2), hint(509));
    assert.deepEqual(ask(ai, pool, pick([reference(offer)], 1, 509), history, opponent).indices, [0]);
    history.push(msg(73, 2), msg(74), hint(533));
    const materials = (cards, selected) => pick(cards.map(reference), 2, undefined, {
      opcode: 26, kind: 'toggle', selected: selected.map(reference), finishable: selected.length === 2,
    });
    assert.deepEqual(ask(ai, pool, materials([boss, spare, ip], []), history, opponent).indices, [2]);
    assert.deepEqual(ask(ai, pool, materials([boss, spare], [ip]), history, opponent).indices, [1]);
    assert.deepEqual(ask(ai, pool, materials([boss], [ip, spare]), history, opponent), { cancel: true });
  });
}
