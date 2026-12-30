import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CoreHost } from '../work/browser-duel/20261029-W04/site/core-host.mjs';
import { Reader, responseBytes, splitMessages } from '../experiments/browser-duel/live/protocol.ts';
import { TearlamentsPilot, TEARLAMENTS as M } from '../src/core/duel/strategy/TearlamentsPilot.ts';
import { flipPerspectiveMessages, flipPerspectiveState } from '../src/core/duel/strategy/UnifiedPilotAdapter.ts';
import { fairMessages } from '../src/core/duel/strategy/SharedFairInfo.ts';

const site = new URL('../work/browser-duel/20261029-W04/site/', import.meta.url);
const read = name => readFileSync(new URL(name, site));
const data = { cards: read('cards.bin'), scripts: read('scripts.bin'), manifest: JSON.parse(read('data-manifest.json')), indices: new Map() };
for (let i = 0; i < data.cards.length; i += 80) data.indices.set(data.cards.readUInt32LE(i), i);

// Ask the core for current levels, battle stats, disabled flags and real Xyz stacks.
function snapshot(host, duel) {
  const cards = [];
  for (const player of [0, 1]) for (const location of [1, 2, 4, 8, 16, 32, 64]) {
    const size = host.module._query_field_card(duel, player, location, 0x8903fb, host.output, 0);
    const rows = new Reader(host.module.HEAPU8.slice(host.output, host.output + size));
    while (rows.at < size) {
      const length = rows.u32();
      if (length === 4) continue;
      const r = new Reader(rows.take(length - 4)), flags = r.u32();
      const c = r.card();
      for (const [i, key] of ['type', 'level', 'rank', 'attribute', 'race', 'attack', 'defense'].entries())
        if (flags & (8 << i)) c[key] = r.u32() | 0;
      if (flags & 0x10000) c.overlays = Array.from({ length: r.u32() }, () => r.u32());
      if (flags & 0x80000) c.status = r.u32();
      if (flags & 0x800000) { c.link = r.u32(); c.linkMarker = r.u32(); }
      assert.equal(r.at, r.data.length);
      cards.push(c);
    }
  }
  return cards;
}

const filler = 46986414;
const raigeki = 12580477;
const firewall = 5043010;
// Debug.AddCard on an occupied monster zone attaches an Xyz material.
// Properly summoned Extra Deck bodies can be revived from the graveyard.
function setup(player, { hand = [], deck = [], extra = [], field = [], lp = 8000 }) {
  const add = (id, loc, seq = 0, pos = 8) => {
    assert.ok(data.indices.has(id), String(id));
    return `Debug.AddCard(${id},${player},${player},${loc},${seq},${pos},true)`;
  };
  return [`Debug.SetPlayerInfo(${player},${lp},0,1)`,
    ...[...deck, ...Array(25).fill(filler)].reverse().map(id => add(id, 1)),
    ...hand.map(id => add(id, 2)), ...extra.map(id => add(id, 64)),
    ...field.map(([id, loc = 4, seq = 0, pos = 1]) => add(id, loc, seq, pos))].join('\n');
}

// Only the other seat follows a fixture script. Every pilot prompt, including
// payment, optional triggers, placement and material toggles, goes to answer().
function opponent(p, actions) {
  const choice = p.choices.find(o => actions.includes(o.card?.code) && ['发动', '通常召唤', '连锁发动'].includes(o.label));
  if (choice) return { value: choice.value };
  if (p.opcode === 11) return { value: 7 };
  if (p.opcode === 16) return { value: -1 };
  if (p.opcode === 12) return { value: +actions.includes(p.card.code) };
  if (p.opcode === 13 || p.opcode === 19) return { value: 1 };
  if (p.opcode === 18 || p.opcode === 15) return { indices: [0] };
  assert.fail(JSON.stringify(p));
}

async function play(self, stop, { seat = 0, foe = {}, actions = [], reverse = false } = {}) {
  const script = ['Debug.ReloadFieldBegin(5*65536+16)', setup(seat, self), setup(1 - seat, foe), 'Debug.ReloadFieldEnd()'].join('\n');
  const name = 'script/tear-decisions.lua';
  const host = await CoreHost.create(data, { [name]: script });
  const pilot = new TearlamentsPilot({ main: [...(self.hand ?? []), ...(self.deck ?? [])], extra: self.extra ?? [] });
  const history = [], decisions = [], links = [], moves = [], attacks = [], damage = [];
  const lp = [8000, 8000];
  lp[1 - seat] = foe.lp ?? 8000;
  let turn = 0, turnPlayer, phase, winner;
  try {
    const duel = host.createDuel(731);
    assert.equal(host.preload(duel, name), 1, JSON.stringify(host.logs));
    host.module._start_duel(duel, (5 << 16) | 16);
    for (let step = 0; step < 600; step++) {
      const { bytes } = host.process(duel);
      assert.deepEqual(host.logs, []);
      for (const msg of splitMessages(bytes)) {
        const { opcode: op, prompt: p } = msg, b = Buffer.from(msg.raw, 'hex');
        assert.notEqual(op, 1, 'OCGCore rejected ' + JSON.stringify(decisions.at(-1)));
        history.push({ opcode: op, raw: msg.raw, index: history.length });
        if (op === 40) { turn++; turnPlayer = b[1]; }
        if (op === 41) phase = b.readUInt16LE(1);
        if (op === 70) links.push({ id: b.readUInt32LE(1), number: b[16], own: b[9] === seat, effect: b.readUInt32LE(12) & 15 });
        if (op === 50) moves.push({ id: b.readUInt32LE(1) & 0x7fffffff, from: b[6], to: b[10], own: b[9] === seat, reason: b.readUInt32LE(13) });
        if (op === 110) attacks.push({ direct: !b[6], attacker: b[3] });
        if ([91, 92, 94, 100].includes(op)) {
          const v = b.readUInt32LE(2);
          if (op === 91 && b[1] !== seat) damage.push(v);
          lp[b[1]] = op === 94 ? v : Math.max(0, lp[b[1]] + (op === 92 ? v : -v));
        }
        if (op === 5) winner = b[1];
        const result = { moves, links, decisions, attacks, damage, winner, lp, turn, op };
        if (stop(result)) return { ...result, cards: snapshot(host, duel).filter(c => c.controller === seat) };
        assert.equal(winner, undefined, 'unexpected end of duel');
        if (!p) continue;
        let answer;
        if (p.player !== seat) answer = opponent(p, actions);
        else {
          // Keep native choice.value intact when permuting presentation order.
          const prompt = reverse && p.specialCount === 127 ? { ...p, choices: p.choices.toReversed() } : p;
          const state = { turn, turnPlayer, phase, lp, cards: snapshot(host, duel), prompt };
          const decision = pilot.answer(seat ? flipPerspectiveState(state) : state,
            fairMessages(seat ? flipPerspectiveMessages(history) : history));
          assert.ok(decision, 'unanswered native prompt ' + JSON.stringify(p));
          answer = decision.answer;
          decisions.push({ p: prompt, answer, lastLink: links.at(-1)?.id, pick: p.choices.find(o => o.value === answer.value)?.card?.code });
        }
        host.respond(duel, responseBytes(p, answer));
      }
    }
    assert.fail('Native scenario timed out ' + JSON.stringify({ links, moves, last: decisions.at(-1) }));
  } finally {
    host.dispose();
  }
}

const ownField = (game, id) => game.cards.some(c => c.location === 4 && c.code === id);
const chained = id => ({ links }) => links.some(l => l.own && l.id === id);
const moved = (id, to, from) => ({ moves }) => moves.some(m => m.own && m.id === id && m.to === to && (from === undefined || from === m.from));

for (const reverse of [false, true]) test(`N01 | native simultaneous Kit + Scream, reverse=${reverse}`, async () => {
  const game = await play({ field: [[M.scream, 8]], hand: [M.instantFusion], extra: [M.kitkallos], deck: [M.sulliek] },
    chained(M.scream), { reverse });
  const window = game.decisions.find(d => d.p.opcode === 16 && d.p.specialCount === 127 &&
    [M.kitkallos, M.scream].every(id => d.p.choices.some(o => o.card?.code === id)));
  assert.equal(window?.pick, M.kitkallos);
  assert.deepEqual(game.links.slice(-2).map(l => [l.id, l.number]), [[M.kitkallos, 1], [M.scream, 2]]);
});

test('N02 | turn one Havnis mills a fuser, second Kit sends Havnis and makes Rulkallos', async () => {
  const game = await play({ field: [[M.kitkallos]], hand: [M.havnis], deck: [M.merrli, filler, filler, M.havnis, M.sulliek],
    extra: [M.kitkallos, M.rulkallos] }, g => g.op === 63 && moved(M.rulkallos, 4)(g),
    { seat: 1, foe: { hand: [M.reinoheart], deck: [M.scheiren] }, actions: [M.reinoheart] });
  assert.equal(game.turn, 1);
  assert.ok(moved(M.kitkallos, 4, 64)(game));
  assert.ok(moved(M.havnis, 16, 1)(game));
  assert.ok(game.decisions.some(({ p, answer }) => p.opcode === 14 && p.choices.find(o => o.value === answer.value)?.label === '1191'));
  assert.ok(ownField(game, M.rulkallos));
  assert.deepEqual(game.cards.filter(c => c.location === 4 && c.code === M.kitkallos).map(c => c.sequence), [0]);
});

for (const id of [M.imsety, M.kingsSarc]) test(`N03 | ${id} pays a real activation cost, preserving Scheiren`, async () => {
  const game = await play({ hand: [id, M.scheiren, raigeki], deck: [M.kingsSarc, M.hapi] },
    g => g.moves.some(m => m.from === 2 && m.to === 16 && m.id !== id) && chained(id)(g));
  assert.ok(game.moves.some(m => m.id === raigeki && m.from === 2 && m.to === 16 && m.reason & 0x80));
  assert.ok(game.cards.some(c => c.location === 2 && c.code === M.scheiren));
});

test('N04 | Graceful Charity discards two distinct fusion names by effect', async () => {
  const game = await play({ hand: [M.gracefulCharity], deck: [M.scheiren, M.scheiren, M.merrli] },
    g => g.moves.filter(m => m.from === 2 && m.to === 16).length === 2);
  assert.deepEqual(game.moves.filter(m => m.from === 2 && m.to === 16 && m.reason & 0x40).map(m => m.id).sort(),
    [M.scheiren, M.merrli].sort());
});

for (const [spell, target] of [[M.terraforming, M.perlereino], [M.wraitsoth, M.fenrir]])
  test(`N05 | ${spell} resolves its native search`, async () => {
    const game = await play({ hand: [spell], deck: [target] }, moved(target, 2, 1));
    assert.ok(chained(spell)(game));
  });

test('N06 | Baronne answers Kit directly even with a live Dweller', async () => {
  const game = await play({ field: [[M.dweller], [M.reinoheart], [M.baronne, 4, 1], [M.tearKashtira, 4, 2]] },
    g => g.op === 75, { seat: 1, foe: { hand: [M.instantFusion], extra: [M.kitkallos], deck: [M.scream] },
      actions: [M.instantFusion, M.kitkallos] });
  const window = game.decisions.find(d => d.p.opcode === 16 && d.lastLink === M.kitkallos && [M.dweller, M.baronne].every(id => d.p.choices.some(o => o.card?.code === id)));
  assert.equal(window?.pick, M.baronne);
  assert.deepEqual(game.links.slice(1, 3).map(l => [l.id, l.number]), [[M.kitkallos, 1], [M.baronne, 2]]);
});

test('N07 | Sprind detaches a real overlay and bounces the opposing monster', async () => {
  const game = await play({ field: [[M.sprind], [M.redoer, 4, 1], [M.reinoheart, 4, 1]], hand: [M.instantFusion],
    extra: [M.kitkallos] }, g => g.moves.some(m => !m.own && m.id === filler && m.from === 4 && m.to === 2),
    { foe: { field: [[filler]] } });
  assert.ok(game.links.some(l => l.id === M.sprind && l.effect === 1));
  assert.ok(game.moves.some(m => (m.from & 128) && m.to === 16 && (m.reason & 0x80)));
  assert.ok(ownField(game, M.sprind));
});

test('N07 | Havnis responds to a field monster during our own turn', async () => {
  const game = await play({ hand: [M.havnis] }, moved(M.havnis, 4, 2),
    { foe: { field: [[M.dweller], [M.reinoheart]] }, actions: [M.dweller] });
  assert.equal(game.turn, 1);
  assert.deepEqual(game.links.slice(-2).map(l => l.id), [M.dweller, M.havnis]);
});

test("N07 | Diviner sends N'tss on an empty opposing field and actually Synchro Summons Baronne", async () => {
  const game = await play({ field: [[M.reinoheart]], hand: [M.diviner], deck: [M.agido], extra: [M.ntss, M.baronne] },
    g => g.op === 63 && moved(M.baronne, 4)(g));
  assert.ok(moved(M.ntss, 16, 64)(game));
  assert.ok(ownField(game, M.baronne));
});

test('N08 | turn two second Kit attacks after Kaleido clears Firewall, 6900 into 6800', async () => {
  // Baronne negates Perlereino on turn one, then tags out in the next Standby Phase.
  // This gives Kit a real position prompt and no Instant Fusion attack restriction.
  const game = await play({ field: [[M.kaleido], [M.kitkallos, 4, 1], [M.scheiren, 4, 2], [M.baronne, 4, 3], [M.kitkallos, 16]] }, g => g.winner !== undefined,
    { seat: 1, foe: { lp: 6800, field: [[firewall]], hand: [M.perlereino], deck: [M.reinoheart] }, actions: [M.perlereino] });
  assert.equal(game.turn, 2);
  assert.equal(game.decisions.find(d => d.p.opcode === 19 && d.p.code === M.kitkallos)?.answer.value, 1);
  assert.deepEqual(game.attacks.map(a => a.direct), [false, true, true, true]);
  assert.equal(game.attacks[0].attacker, 0);
  assert.deepEqual(game.damage, [500, 2300, 2300, 1800]);
  assert.equal(game.lp[0], 0);
  assert.equal(game.winner, 1);
});
