import {
  assert, test, decks, buildsFor, ask, body, link, extra, accord, baronne, ash, brandedFusion,
  idle, activate, chain, pick, msg, hint, reference, spellChain, enemyTurn, word, address,
} from './pilot-audit-fixtures.mjs';

const spell = code => body(code, 0, { location: 2, type: 0x10002, position: 0 });
const trap = code => ({ ...spell(code), type: 4 });
const drop = spell(24299458), superPoly = spell(48130397), evenly = trap(15693423), impulse = trap(40366667);
const nibiru = body(27204311, 0, { location: 2, level: 11, attack: 3000, attribute: 16 });
const discard = body(11335209, 1, { location: 2, level: 8, attack: 0 });
const foe = { ...baronne, controller: 1 }, tiny = { ...ash, controller: 1 };
const night = link(29301450, 2, 2, { attack: 1600 });
const set = c => ({ ...c, location: 8, position: 8 });
const main = c => idle(activate(reference(c)));
const activateFrom = c => chain(reference(c));
const fusion = [spellChain(brandedFusion), msg(71, 1)];
const builds = await Promise.all([superPoly, drop, evenly, nibiru, impulse].map(c => buildsFor(c.code)));

test('352 active decks use the same YDK sections as the editor, including trailing whitespace', () => {
  assert.equal(decks.length, 352);
  assert.deepEqual(builds.map(rows => rows.length), [27, 43, 12, 65, 17]);
  const references = decks.filter(d => d.id.startsWith('tearlaments/reference@'));
  assert.equal(references.length, 2);
  for (const c of [superPoly, drop, evenly]) {
    assert.ok(references.some(d => d.side.includes(c.code)));
    assert.ok(references.every(d => !d.main.includes(c.code) && d.extra.length > 0));
  }
});

for (const { deck, create } of builds[0]) {
  test(`${deck.id} | Super Polymerization takes both opposing materials through the native toggles`, () => {
    const machines = deck.extra.includes(8963089);
    const result = extra(body(machines ? 8963089 : 11765832, 0, { type: 0x61, level: machines ? 7 : 6 }));
    assert.ok(deck.extra.includes(result.code));
    const a = body(machines ? 70095154 : 41209827, 0, {
      controller: 1, type: machines ? 0x21 : 0x61, attribute: machines ? 16 : 32,
      race: machines ? 32 : 8192, attack: machines ? 2100 : 2800, level: machines ? 5 : 8,
    });
    const b = { ...a, sequence: 1, code: machines ? 10443957 : 39915560,
      type: machines ? 0x800021 : 0x61, attack: machines ? 3100 : 3600, level: machines ? 0 : 10 };
    const own = { ...a, controller: 0, sequence: 2, code: machines ? 58069384 : 92892239,
      type: machines ? 0x800021 : 0x61, attack: machines ? 2100 : 3000, level: machines ? 0 : 8 };
    const cards = [superPoly, discard, a, b, own, result], ai = create();
    assert.equal(ask(ai, cards, main(superPoly)).value, 5);
    const history = [hint(501)];
    assert.deepEqual(ask(ai, cards, pick([reference(discard)], 1, 501, { code: superPoly.code }), history).indices, [0]);
    history.push(spellChain({ ...superPoly, location: 8 }), msg(72, 1), hint(509));
    const field = [{ ...superPoly, location: 8, position: 1 }, result, own, a, b];
    assert.deepEqual(ask(ai, field, pick([reference(result)], 1, 509, { code: superPoly.code }), history).indices, [0]);
    history.push(hint(511));
    const toggle = (pool, selected) => pick(pool.map(reference), 2, 511, {
      code: superPoly.code, opcode: 26, kind: 'toggle', selected: selected.map(reference),
    });
    const first = ask(ai, field, toggle([own, a, b], []), history).indices[0];
    assert.ok(first === 1 || first === 2);
    const next = first === 1 ? [b, a] : [a, b];
    assert.deepEqual(ask(ai, field, toggle([own, next[0]], [next[1]]), history).indices, [1]);
  });
}

for (const { deck, create } of builds[1]) {
  test(`${deck.id} | Droplet recognizes an unlabelled hand activation or flip before CHAINING`, () => {
    const card = { ...drop, location: 8, position: 1 };
    const pool = [baronne, discard, body(60242223, 2, { location: 2, attack: 1500 })];
    const cost = pick(pool.map(reference), 1, undefined, { max: 2 });
    const fromHand = msg(50, ...word(drop.code), ...address(drop), ...address(card), ...word(0));
    const fromSet = msg(53, ...word(drop.code), 0, 8, 0, 8, 1);
    for (const event of [fromHand, fromSet]) {
      const ai = create(), other = { ...accord, sequence: 5 }, board = [card, ...pool, foe, other];
      const state = event === fromSet ? enemyTurn : {};
      const history = [event, hint(504)];
      const paid = ask(ai, board, cost, history, state).indices;
      assert.deepEqual(paid.toSorted(), [1, 2]);
      const targets = pick([tiny, other, foe].map(reference), 2, undefined);
      history.push(spellChain(card), msg(71, 1), msg(72, 1), hint(574));
      assert.deepEqual(ask(ai, [card, baronne, tiny, other, foe], targets, history, state).indices.toSorted(), [1, 2]);
    }
  });
  test(`${deck.id} | Droplet pays from multiple alternatives before CHAINING and resolves the matching count`, () => {
    const hand = { ...ash, location: 2 }, ai = create();
    const spare = deck.pilotId === 'albaz' ? body(60242223, 2, { location: 2, attack: 1500 }) :
      deck.pilotId === 'whiteforest' ? { ...spell(80845034), sequence: 2 } : { ...discard, sequence: 2 };
    const card = { ...drop, location: 8, position: 1 }, pool = [baronne, hand, spare];
    assert.equal(ask(ai, [drop, ...pool, foe, tiny], main(drop)).value, 5);
    const history = [msg(50, ...word(drop.code), ...address(drop), ...address(card), ...word(0)), hint(504)];
    const cost = pick(pool.map(reference), 1, undefined, { max: 2 });
    const paid = ask(ai, [card, ...pool, foe, tiny], cost, history).indices;
    assert.ok(!paid.includes(0), 'live Baronne used as a cost');
    if (deck.pilotId === 'albaz' || deck.pilotId === 'whiteforest') assert.deepEqual(paid, [2]);
    const rest = pool.filter((c, i) => !paid.includes(i));
    history.push(spellChain(card), msg(71, 1), msg(72, 1), hint(574));
    const targets = pick([tiny, foe].map(reference), paid.length, undefined);
    const result = ask(ai, [card, ...rest, tiny, foe], targets, history).indices;
    assert.equal(result.length, paid.length);
    assert.ok(result.includes(1));
  });
  test(`${deck.id} | Droplet preserves Baronne at cost and negates opposing Baronne at resolution`, () => {
    const hand = { ...ash, location: 2 }, ai = create();
    const card = { ...drop, location: 8, position: 1 };
    const cards = [card, baronne, hand, foe, tiny], history = [spellChain(card), hint(504)];
    const cost = pick([baronne, hand].map(reference), 1, 504, { max: 2 });
    assert.deepEqual(ask(ai, cards, cost, history).indices, [1]);
    history.push(msg(71, 1), msg(72, 1), hint(574));
    const targets = pick([tiny, foe].map(reference), 1, 574);
    assert.deepEqual(ask(ai, cards, targets, history).indices, [1]);
  });
}

for (const { deck, create } of builds[2]) {
  test(`${deck.id} | Evenly: profitable battle end and opponent-imposed facedown loss`, () => {
    const state = { phase: 128 }, field = [evenly, foe, tiny, { ...accord, sequence: 5 }];
    assert.equal(ask(create(), field, activateFrom(evenly), [], state).value, 0);
    assert.equal(ask(create(), [evenly, tiny], activateFrom(evenly), [], state).value, -1);
    const incoming = { ...set(evenly), controller: 1, position: 1 };
    const cards = [baronne, ash, night], history = [spellChain(incoming), msg(72, 1), hint(503)];
    const p = pick(cards.map(reference), 2, 503);
    assert.deepEqual(ask(create(), [incoming, ...cards], p, history, { ...state, ...enemyTurn }).indices.toSorted(), [1, 2]);
  });
}

for (const { deck, create } of builds[3]) {
  test(`${deck.id} | Nibiru trusts a legal Main Phase offer and declines an unfavorable trade`, () => {
    const board = [foe, { ...accord, sequence: 5 }, tiny, { ...night, controller: 1 }, { ...tiny, sequence: 3 }];
    const history = board.flatMap((c, i) => [msg(i ? 62 : 60, ...word(c.code), ...address(c)), msg(i ? 63 : 61)]);
    for (const phase of [4, 256]) {
      const prompt = activateFrom(nibiru);
      assert.equal(ask(create(), [nibiru, ...board], prompt, history, { phase, ...enemyTurn }).value, 0);
      assert.equal(ask(create(), [nibiru, tiny, baronne, night], prompt, history, { phase, ...enemyTurn }).value, -1);
    }
  });
}

for (const { deck, create } of builds[4]) {
  test(`${deck.id} | Impulse recognizes Branded Fusion with its zero native description`, () => {
    for (const c of [impulse, set(impulse)]) {
      for (const turnPlayer of [0, 1]) {
        assert.equal(ask(create(), [c, brandedFusion, foe], activateFrom(c), fusion, { turnPlayer }).value, 0);
      }
    }
  });
}
