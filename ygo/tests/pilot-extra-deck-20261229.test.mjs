import {
  assert, test, buildsFor, ask, body, link, xyz, extra, accord, dragoon, baronne, ash, brandedFusion,
  idle, special, activate, chain, pick, yn, msg, chaining, target, hint, reference, spellChain, enemyTurn, word, address,
} from './pilot-audit-fixtures.mjs';

const access = link(86066372, 5, 4, { attack: 2300 });
const goddess = link(98127546, 5, 5, { attack: 3000 });
const angel = body(22850702, 2, { type: 0x2021, attack: 3500, level: 10 });
const apo = link(4280258, 5, 4, { attack: 1600 });
const avramax = link(21887175, 5, 4, { attack: 3000 });
const dweller = xyz(21044178, 0, { attack: 1700 });
const bag = xyz(90590303, 0, { attack: 2100, defense: 2000 });
const aluber = body(62962630, 1, { controller: 1, attack: 1800 });
const ip = link(65741786, 5, 2, { attack: 800 });
const filler = body(97268402, 2, { type: 0x1021, attack: 0, level: 1 });
const summoned = c => [msg(62, ...word(c.code), ...address(c)), msg(63)];
const activated = c => [chaining(c), msg(71, 1)];
const fusion = [spellChain(brandedFusion), msg(71, 1)];
const resolve = (c, h, i = 0) => [chaining(c, 1, i), msg(71, 1), msg(72, 1), hint(h)];
const offered = (h, ...cards) => pick(cards.map(reference), 1, h);
const cast = (card, index) => idle(activate(reference(card), index));
const grave = c => ({ ...c, location: 16 });

for (const { deck, create } of await buildsFor(access.code)) {
  test(`${deck.id} | Accesscode plans around a Link-3 material even with an empty grave`, () => {
    const target = extra(access), transcode = link(46947713, 5, 3, { attack: 2300, attribute: 1 });
    const offer = idle(special(reference(target))), board = [target, transcode, ash, accord];
    assert.equal(ask(create(), board, offer).value, 1);
    const blocker = { ...avramax, controller: 1, targetable: false };
    assert.equal(ask(create(), [target, transcode, ash, blocker], offer).value, 1);
  });
  test(`${deck.id} | Accesscode uses the highest Link, then pays with grave material`, () => {
    const ai = create(), low = grave(ip), high = grave(link(46947713, 1, 3));
    const cards = [access, low, high, accord], history = summoned(access);
    assert.equal(ask(ai, cards, yn(reference(access)), history).value, 1);
    history.push(chaining(access), hint(551));
    assert.deepEqual(ask(ai, cards, offered(551, low, high), history).indices, [1]);
    const spent = { ...high, location: 32 };
    assert.deepEqual(ask(create(), [access, low, spent], offered(551, spent, low), [chaining(access), hint(551)]).indices, [0]);
    history.push(msg(71, 1), msg(72, 1), msg(73, 1), msg(74));
    assert.equal(ask(ai, cards, cast(access, 1), history).value, 5);
    history.push(chaining(access, 1, 1), hint(503));
    assert.deepEqual(ask(ai, cards, offered(503, access, low), history).indices, [1]);
  });
  test(`${deck.id} | Accesscode distinguishes destruction protection from targeting protection`, () => {
    const fuel = grave(ip), board = [access, fuel, dragoon, aluber];
    const pop = offered(502, dragoon, aluber);
    assert.deepEqual(ask(create(), board, pop, resolve(access, 502, 1)).indices, [1]);
    const nonTarget = { ...aluber, targetable: false };
    assert.deepEqual(ask(create(), [access, nonTarget, dragoon], offered(502, nonTarget, dragoon),
      resolve(access, 502, 1)).indices, [0]);
    const boosted = { ...access, attack: 5300 }, blocker = { ...avramax, controller: 1, targetable: false };
    assert.equal(ask(create(), [boosted, { ...fuel, attribute: 32 }, blocker], cast(boosted, 1)).value, 5);
    assert.equal(ask(create(), [access, fuel, dragoon], cast(access, 1)).value, 7);
    assert.equal(ask(create(), [access, accord], cast(access, 1)).value, 7);
    const off = { ...access, status: 1 };
    assert.equal(ask(create(), [off, fuel, accord], cast(access, 1)).value, 7);
    assert.equal(ask(create(), [off, fuel], yn(reference(off))).value, 0);
  });
  test(`${deck.id} | Accesscode advances from cost to destruction and can pay a second Attribute`, () => {
    const ai = create(), low = grave({ ...ip, sequence: 0, attribute: 32 });
    const high = grave(link(46947713, 1, 3, { attribute: 1 })), blocker = { ...ash, controller: 1 };
    const board = [access, low, high, blocker, accord], history = summoned(access);
    const choose = (p, ...events) => {
      history.push(...events);
      return ask(ai, board, p, history);
    };
    assert.equal(choose(yn(reference(access))).value, 1);
    assert.deepEqual(choose(offered(551, low, high), hint(551)).indices, [1]);
    board[0] = { ...access, attack: 5300 };
    assert.equal(choose(cast(access, 1), chaining(access), target(high), msg(71, 1),
      msg(72, 1), msg(73, 1), msg(74)).value, 5);
    assert.deepEqual(choose(offered(503, access, low, high), hint(503)).indices, [1]);
    const paid = { ...low, location: 32 };
    board[1] = paid;
    const cost = msg(50, ...word(low.code), ...address(low), ...address(paid), ...word(0x80));
    assert.deepEqual(choose(offered(502, blocker, accord), cost, chaining(access, 1, 1), msg(71, 1),
      msg(72, 1), hint(502)).indices, [1]);
    board.pop();
    assert.equal(choose(cast(access, 1), msg(73, 1), msg(74)).value, 5);
    if (deck.pilotId === 'maliss') assert.ok(ai.status().usedEffects.includes('access-attribute:32'));
    const sameAttribute = grave(link(38342335, 1, 3, { attribute: 32 }));
    assert.equal(ask(create(), [access, paid, sameAttribute, accord], cast(access, 1), history).value, 7);
  });
}

for (const { deck, create } of await buildsFor(goddess.code)) {
  test(`${deck.id} | Goddess distinguishes its summon negate from grave revival on either turn`, () => {
    const reborn = { ...brandedFusion, code: 83764718 }, dead = grave(aluber);
    for (const description of [221, goddess.code * 16])
      assert.equal(ask(create(), [goddess, dragoon], yn(reference(goddess), description), summoned(goddess)).value, 1);
    assert.equal(ask(create(), [goddess], yn(reference(goddess))).value, 0);
    for (const turnPlayer of [0, 1]) {
      const history = [spellChain(reborn), target(dead), msg(71, 1)], cards = [goddess, reborn, dead];
      const reply = chain(reference(goddess), 1);
      assert.equal(ask(create(), cards, reply, history, { turnPlayer }).value, 0);
      assert.equal(ask(create(), cards, reply, [spellChain({ ...reborn, controller: 0 })], { turnPlayer }).value, -1);
      assert.equal(ask(create(), [{ ...goddess, disabled: true }, reborn, dead], reply, history, { turnPlayer }).value, -1);
      for (const [code, i, phase, type] of [[44508094, 1, 512, 0x2021], [84330567, 1, 4, 0x61]]) {
        const revive = grave(body(code, 1, { controller: 1, type }));
        const links = [chaining(revive, 1, i), msg(71, 1)];
        const cast = () => ask(create(), [goddess, revive], reply, links, { turnPlayer, phase }).value;
        assert.equal(cast(), 0);
        links.push(msg(76, 1));
        assert.equal(cast(), -1);
      }
    }
  });
  test(`${deck.id} | Goddess remembers all four native toggles without sacrificing Baronne`, () => {
    const card = extra(goddess), ai = create(), pool = [baronne, ip, ash, filler, dragoon];
    const board = [card, ...pool], history = [hint(533)], selected = [];
    const choose = () => ask(ai, board, pick(pool.map(reference), 4, undefined, {
      opcode: 26, kind: 'toggle', selected: selected.map(reference), max: 5, finishable: selected.length >= 4,
    }), history);
    assert.equal(ask(ai, board, idle(special(card))).value, 1);
    for (let n = 0; n < 4; n++) {
      const i = choose().indices[0];
      assert.notEqual(pool[i].code, baronne.code);
      selected.push(...pool.splice(i, 1));
    }
    assert.equal(selected.filter(c => c.controller === 1).length, 1);
    assert.deepEqual(choose(), { cancel: true });
  });
  if (['mikanko', 'voicelessvoice', 'purrely', 'mitsurugi'].includes(deck.pilotId)) {
    test(`${deck.id} | Goddess counts the opponent in the four bodies and protects live bosses`, () => {
      const card = extra(goddess), offer = idle(special(card)), ai = create();
      const pool = [ash, ip, filler, dragoon], cards = [card, ...pool];
      assert.equal(ask(ai, cards, offer).value, 1);
      const material = pick(pool.map(reference), 4, 533, { opcode: 26, kind: 'toggle', selected: [], code: card.code, max: 5 });
      assert.deepEqual(ask(ai, cards, material, [hint(533)]).indices, [3]);
      assert.equal(ask(create(), [card, baronne, ip, filler, dragoon], offer).value, 7);
    });
  }
}

for (const { deck, create } of await buildsFor(angel.code)) {
  test(`${deck.id} | Chaos Angel accepts Stringid 0, 2 or 221 and never removes its own live monster`, () => {
    const cards = [angel, baronne, ash, accord];
    for (const desc of [221, angel.code * 16, angel.code * 16 + 2]) {
      const ai = create(), history = summoned(angel);
      assert.equal(ask(ai, cards, yn(reference(angel), desc), history).value, 1);
      history.push(hint(503));
      assert.deepEqual(ask(ai, cards, offered(503, ash, baronne, angel, accord), history).indices, [3]);
    }
    assert.equal(ask(create(), [angel, baronne, dragoon], yn(reference(angel))).value, 0);
    assert.equal(ask(create(), [angel, baronne], yn(reference(angel))).value, 0);
    assert.equal(ask(create(), [{ ...angel, disabled: true }, accord], yn(reference(angel))).value, 0);
  });
}

for (const { deck, create } of await buildsFor(baronne.code)) {
  test(`${deck.id} | Baronne separates targeted destruction, either-turn negation and standby revival`, () => {
    const ai = create(), cards = [baronne, ash, accord], neg = chain(reference(baronne), 1);
    assert.equal(ask(ai, cards, cast(baronne, 0)).value, 5);
    assert.deepEqual(ask(ai, cards, offered(502, baronne, ash, accord), [chaining(baronne), hint(502)]).indices, [2]);
    assert.equal(ask(create(), [baronne, dragoon], cast(baronne, 0)).value, 7);
    for (const turnPlayer of [0, 1]) {
      assert.equal(ask(create(), [baronne, brandedFusion, accord], neg, fusion, { turnPlayer }).value, 0);
      assert.equal(ask(create(), [baronne, ash], neg, activated(ash), { turnPlayer }).value, -1);
      assert.equal(ask(create(), [{ ...baronne, status: 1 }, brandedFusion], neg, fusion, { turnPlayer }).value, -1);
    }
    assert.equal(ask(create(), [baronne, grave(ash)], yn(reference(baronne)), [], { ...enemyTurn, phase: 2 }).value, 0);
  });
}

for (const { deck, create } of await buildsFor(apo.code)) {
  test(`${deck.id} | Apollousa covers opposing monsters on both turns at exactly 800 ATK`, () => {
    if (deck.pilotId === 'snakeeye') {
      const target = extra(apo), a = link(46947713, 5, 3, { attack: 2300 });
      assert.equal(ask(create(), [target, a, ash], idle(special(target)), [], { turn: 1 }).value, 1);
    }
    const reply = chain({ ...reference(apo), code: 4280259 });
    for (const turnPlayer of [0, 1])
      assert.equal(ask(create(), [{ ...apo, attack: 800 }, aluber], reply, activated(aluber), { turnPlayer }).value, 0);
    for (const data of [{ attack: 799 }, { disabled: true }, { status: 1 }])
      assert.equal(ask(create(), [{ ...apo, ...data }, aluber], reply, activated(aluber)).value, -1);
    assert.equal(ask(create(), [apo, ash], reply, activated(ash)).value, -1);
    assert.equal(ask(create(), [apo, brandedFusion], reply, fusion).value, -1);
  });
}

for (const { deck, create } of await buildsFor(avramax.code)) {
  test(`${deck.id} | Avramax handles damage calculation and non-targeting grave shuffle separately`, () => {
    const gone = grave(avramax), attack = chain(reference(avramax));
    attack.choices[0].card.description = 0;
    const battle = [msg(110, ...address(avramax), ...address(dragoon))];
    assert.equal(ask(create(), [avramax, dragoon], attack, battle, { phase: 64 }).value, 0);
    const cards = [gone, baronne, ash, dragoon];
    assert.equal(ask(create(), cards, yn(reference(gone), 0)).value, 1);
    assert.equal(ask(create(), [gone, baronne], yn(reference(gone))).value, 0);
    assert.deepEqual(ask(create(), cards, offered(507, baronne, ash, dragoon),
      [spellChain(gone), msg(72, 1), hint(507)]).indices, [2]);
  });
}

for (const { deck, create } of await buildsFor(bag.code)) {
  test(`${deck.id} | Bagooska enters defense position to apply its lock`, () => {
    const ai = create(), card = extra(bag), cards = [card, body(25259669), body(1833916, 1)];
    if (deck.pilotId === 'phantasm') assert.equal(ask(ai, cards, idle(special(card)), [], { turn: 1 }).value, 1);
    if (deck.pilotId === 'tearlaments') {
      const bodies = [card, body(73956664, 1), body(63542003, 2)], summon = idle(special(reference(card)));
      assert.equal(ask(create(), bodies, summon, [], { turn: 1 }).value, 1);
      assert.equal(ask(create(), bodies, summon, [], { phase: 256 }).value, 1);
      assert.equal(ask(create(), [...bodies, baronne], summon, [], { phase: 256 }).value, 7);
    }
    const p = { opcode: 19, code: bag.code, choices: [{ value: 1, label: '表侧攻击' }, { value: 4, label: '表侧守备' }] };
    assert.equal(ask(ai, cards, p, [], { turn: 1 }).value, 4);
  });
}

for (const { deck, create } of await buildsFor(dweller.code)) {
  test(`${deck.id} | Dweller does not pay for a disabled effect`, () => {
    const off = { ...dweller, status: 1 }, cards = [off, grave(aluber), brandedFusion];
    assert.equal(ask(create(), cards, chain(reference(dweller)), fusion, enemyTurn).value, -1);
    if (deck.pilotId === 'yosenju') {
      const card = extra(dweller), bodies = [card, body(25259669), body(1833916, 1)];
      assert.equal(ask(create(), bodies, idle(special(card)), [], { turn: 1 }).value, 1);
      assert.equal(ask(create(), [dweller, grave(aluber)], chain(reference(dweller)), [], { ...enemyTurn, phase: 1 }).value, 0);
    }
  });
}
