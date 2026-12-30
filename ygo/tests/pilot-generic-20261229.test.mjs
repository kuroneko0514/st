import {
  assert, test, buildsFor, ask, body, link, extra, accord, baronne, ash, brandedFusion, idle, special,
  chain, pick, yn, msg, word, address, chaining, hint, reference, spellChain, enemyTurn,
} from './pilot-audit-fixtures.mjs';

const prison = body(9822220, 0, { location: 2, level: 10, attack: 3000, attribute: 32 });
const synchro = (code, attack) => body(code, 3, { type: 0x2021, level: 8, attack });
const savage = synchro(27548199, 3000), stardust = synchro(44508094, 2500), crystal = synchro(50954680, 3000);
const herald = body(79606837, 3, { type: 0x2021, attack: 600, attribute: 16 });
const colossus = body(15291624, 3, { type: 0x61, attack: 2600, level: 8, race: 4096 });
const unicorn = link(38342335, 5, 3, { attack: 2200 });
const garura = body(11765832, 2, { location: 16, type: 0x61, attack: 1500, level: 6 });
const ntss = body(80532587, 2, { location: 16, type: 0x61, attack: 2500 });
const aluber = body(62962630, 1, { controller: 1, attack: 1800 });
const raigeki = { ...brandedFusion, code: 12580477 };
const summon = c => [msg(62, ...word(c.code), ...address(c)), msg(63)];
const select = (h, ...pool) => pick(pool.map(reference), 1, h);
const resolve = c => [chaining(c), msg(71, 1), msg(72, 1), msg(73, 1), msg(74)];
const linkGrave = link(50588353, 0, 2, { location: 16, attack: 1500 });
const deckCards = Array.from({ length: 12 }, (_, sequence) => ({ ...ash, location: 1, sequence }));

for (const { deck, create } of await buildsFor(prison.code)) {
  test(`${deck.id} | Heavenly Prison 221 in hand is the Special Summon, not reveal or Set`, () => {
    const trap = { ...brandedFusion, code: 10045474, type: 4 };
    const history = resolve(trap);
    for (const desc of [221, prison.code * 16 + 1]) {
      const p = yn(reference(prison), desc);
      assert.equal(ask(create(), [prison, aluber], p, history, enemyTurn).value, 1);
      assert.equal(p.description, desc);
    }
  });
}

for (const { deck, create } of await buildsFor(savage.code)) {
  test(`${deck.id} | Savage equips the larger Link on 518 and spends a Borrel Counter on either turn`, () => {
    const big = link(5043010, 1, 4, { attack: 2500, location: 16 });
    const ai = create(), board = [savage, linkGrave, big], history = summon(savage);
    assert.equal(ask(ai, board, yn(reference(savage)), history).value, 1);
    history.push(chaining(savage), msg(71, 1), msg(72, 1), hint(518));
    assert.deepEqual(ask(ai, board, select(518, linkGrave, big), history).indices, [1]);
    const live = { ...savage, counters: { 0x4b: 2 } }, offer = chain(reference(live), 1);
    const fusion = [spellChain(brandedFusion), msg(71, 1)];
    for (const turnPlayer of [0, 1])
      assert.equal(ask(create(), [live, brandedFusion], offer, fusion, { turnPlayer }).value, 0);
    assert.equal(ask(create(), [{ ...live, status: 1 }, brandedFusion], offer, fusion).value, -1);
    if (deck.pilotId === 'brave') {
      const target = extra(savage), tuner = body(72291078, 1, { level: 2, type: 0x1021, attack: 600 });
      const dasher = body(81866673, 0, { level: 6, attack: 2100 });
      assert.equal(ask(create(), [target, tuner, dasher, linkGrave], idle(special(reference(target)))).value, 1);
      assert.equal(ask(create(), [{ ...live, counters: { 0x4b: 0 } }, brandedFusion], offer, fusion).value, -1);
    }
  });
}

for (const c of [herald, crystal, stardust]) {
  for (const { deck, create } of await buildsFor(c.code)) {
    // Gravekeeper only banishes Stardust from Extra as the cost of Malefic Stardust.
    if (c === stardust && deck.pilotId === 'gravekeeper') continue;
    test(`${deck.id} | ${c.code} stops a high-impact opposing effect, never a disabled body`, () => {
      const source = c === herald ? brandedFusion : c === crystal ? aluber : raigeki;
      const history = [source === aluber ? chaining(source) : spellChain(source), msg(71, 1)];
      const board = [c, baronne, source], offer = chain(reference(c));
      for (const turnPlayer of [0, 1]) assert.equal(ask(create(), board, offer, history, { turnPlayer }).value, 0);
      assert.equal(ask(create(), [{ ...c, status: 1 }, baronne, source], offer, history, enemyTurn).value, -1);
      if (c === stardust && deck.pilotId === 'speedroid') {
        const gone = { ...c, location: 16 };
        for (const desc of [221, c.code * 16 + 1])
          assert.equal(ask(create(), [gone], yn(reference(gone), desc), [], { ...enemyTurn, phase: 512 }).value, 1);
      }
    });
  }
}

for (const { deck, create } of await buildsFor(colossus.code)) {
  test(`${deck.id} | Colossus takes its 96 destruction replacement`, () => {
    const thunder = body(deck.pilotId === 'sacredbeasts' ? 22734799 : 72090076, 0, { location: 16, race: 4096 });
    assert.equal(ask(create(), [colossus, thunder], yn(reference(colossus), 96), [], enemyTurn).value, 1);
    assert.equal(ask(create(), [{ ...colossus, status: 1 }, thunder], yn(reference(colossus), 96)).value, 0);
  });
}

for (const { deck, create } of await buildsFor(garura.code)) {
  test(`${deck.id} | Garura draws after going to the grave when the draw is live`, () => {
    const board = [garura, ...deckCards], prompt = yn(reference(garura));
    assert.equal(ask(create(), board, prompt, [], enemyTurn).value, 1);
    if (['tearlaments', 'gravekeeper'].includes(deck.pilotId)) {
      const droll = { ...ash, code: 94145021, location: 2, controller: 1 };
      assert.equal(ask(create(), board, prompt, resolve(droll), enemyTurn).value, 0);
      assert.equal(ask(create(), board, prompt, [...resolve(droll), msg(40, 0)]).value, 1);
    }
  });
}

for (const c of [ntss, unicorn]) {
  for (const { deck, create } of await buildsFor(c.code)) {
    test(`${deck.id} | ${c.code} selects an opponent after its own native confirmation and cost`, () => {
      const hand = body(11335209, 0, { location: 2, attack: 0, level: 8 });
      const board = [c, baronne, ash, accord], ai = create(), history = c === unicorn ? summon(c) : [];
      const h = c === unicorn ? 507 : 502, prompt = yn(reference(c));
      assert.equal(ask(create(), [c, hand, baronne], prompt, history, enemyTurn).value, 0);
      assert.equal(ask(ai, [...board, hand], prompt, history, enemyTurn).value, 1);
      if (c === unicorn) {
        history.push(hint(501));
        assert.deepEqual(ask(ai, [...board, hand], select(501, hand), history, enemyTurn).indices, [0]);
      }
      history.push(hint(h));
      assert.deepEqual(ask(ai, board, select(h, baronne, ash, accord), history, enemyTurn).indices, [2]);
    });
  }
}
