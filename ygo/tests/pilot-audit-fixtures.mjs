import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { parseYdk } from '../src/core/deck/DeckEditorModel.ts';
import library from '../src/core/duel/browser/DeckLibrary.json' with { type: 'json' };
import { artworkCode } from '../src/core/duel/strategy/SharedArtwork.ts';
import { PILOT_REGISTRY } from '../src/core/duel/strategy/PilotRegistry.ts';
import { responseBytes, splitMessages } from '../experiments/browser-duel/live/protocol.ts';

export { assert, test };
export const decks = library.map(({ pilotId, id, ydk }) => {
  const { main, extra, side } = parseYdk(ydk);
  return { id, pilotId, main: main.map(artworkCode), extra: extra.map(artworkCode), side: side.map(artworkCode) };
});

export async function pilotsFor(code) {
  const byPilot = new Map();
  for (const deck of decks) {
    if (!deck.main.includes(code) && !deck.extra.includes(code) || byPilot.has(deck.pilotId)) continue;
    const Pilot = await PILOT_REGISTRY.find(entry => entry.id === deck.pilotId).load();
    byPilot.set(deck.pilotId, () => new Pilot(deck));
  }
  return byPilot;
}

export const body = (code, sequence = 0, props = {}) => ({
  code, controller: 0, location: 4, sequence, type: 0x21, position: 1, attack: 1000, defense: 800,
  level: 4, ...props,
});
export const xyz = (code, sequence = 0, props = {}) =>
  body(code, sequence, { type: 0x800021, level: 0, rank: 4, overlays: [25259669, 73628505], attack: 1900, ...props });
export const link = (code, sequence, rating, props = {}) =>
  body(code, sequence, { type: 0x4000021, link: rating, level: 0, ...props });
export const extra = card => ({ ...card, location: 64, position: 8, overlays: [] });
export const accord = link(39138610, 0, 6, { controller: 1, attack: 3300 });
export const dragoon = body(37818794, 0, {
  type: 0x61, level: 8, attack: 3000, controller: 1, targetable: false, destructible: false,
});
export const pass = { label: '不连锁／继续', value: -1 };
export const end = { label: '结束回合', value: 7 };
export const battle = { label: '进入战斗阶段', value: 6 };
export const special = card => ({ label: '特殊召唤', value: 1, card });
export const activate = (c, i = 0) => ({ label: '发动', value: 5, card: { ...c, description: c.code * 16 + i } });
export const idle = (...choices) => ({ opcode: 11, choices: [...choices, end] });
export const chain = (c, i = 0) => ({
  opcode: 16, forced: false,
  choices: [{ value: 0, label: '连锁发动', card: activate(c, i).card }, pass],
});
export const yn = (card, description = 221, opcode = 12) => ({
  opcode, card, description, choices: [{ value: 0, label: '否' }, { value: 1, label: '是／发动' }],
});
export const pick = (cards, min, hint, opts = {}) => ({
  opcode: 15, kind: 'cards', cards, min, max: min, hint, cancelable: false, ...opts,
});
export const msg = (opcode, ...bytes) => ({ opcode, raw: Buffer.from([opcode, ...bytes]).toString('hex') });
export const word = n => [n & 255, n >>> 8 & 255, n >>> 16 & 255, n >>> 24];
export const address = c => [c.controller, c.location, c.sequence, c.position ?? 1];
export const chaining = (c, index = 1, i = 0) => msg(70, ...word(c.code), ...address(c),
  c.controller, c.location, c.sequence, ...word(c.code * 16 + i), index);
export const target = (...cards) => msg(83, cards.length, ...cards.flatMap(address));
export function play(ai, cards, prompt, messages = [], state = {}) {
  const question = { player: 0, id: 'audit', kind: 'choice', ...prompt };
  const result = ai.answer({ turn: 4, turnPlayer: 0, phase: 4, lp: [8000, 8000], ...state, cards, prompt: question }, messages);
  assert.ok(result?.answer, 'specialist did not answer');
  responseBytes(question, result.answer);
  return result.answer;
}

/** Keep every active variant, even where two lists share a specialist. */
export async function buildsFor(code) {
  const builds = [];
  for (const deck of decks) {
    if (!deck.main.includes(code) && !deck.extra.includes(code)) continue;
    const Pilot = await PILOT_REGISTRY.find(entry => entry.id === deck.pilotId).load();
    builds.push({ deck, create: () => new Pilot(deck) });
  }
  return builds;
}

// The native selection wire omits printed facts, current ATK and status.
export const reference = ({ code, controller, location, sequence, position }) =>
  ({ code, controller, location, sequence, position });
export const hint = n => msg(2, 3, 0, ...word(n));
let serial = 0;
export const ask = (ai, cards, prompt, history = [], state = {}) =>
  play(ai, cards, { id: 'native:' + ++serial, ...prompt }, history, state);

// Some spells have no SetDescription in their script (e.g. Branded Fusion).
export const spellChain = (card, index = 1) => msg(70, ...word(card.code), ...address(card),
  card.controller, card.location, card.sequence, ...word(0), index);
export const brandedFusion = body(44362883, 0, { type: 2, location: 8, controller: 1 });
export const baronne = body(84815190, 0, { type: 0x2021, level: 10, attack: 3000, attribute: 8 });
export const ash = body(14558127, 1, { type: 0x1021, level: 3, attack: 0, attribute: 4 });
export const enemyTurn = { turnPlayer: 1 };

// Load the pinned W04 files only for tests that actually start a local duel.
let coreData;
function loadPilotCoreData() {
  const site = new URL('../work/browser-duel/20261029-W04/site/', import.meta.url);
  const cards = readFileSync(new URL('cards.bin', site));
  const scripts = readFileSync(new URL('scripts.bin', site));
  const manifest = JSON.parse(readFileSync(new URL('data-manifest.json', site), 'utf8'));
  const indices = new Map();
  for (let at = 0; at < cards.length; at += 80) indices.set(cards.readUInt32LE(at), at);
  return { cards, scripts, manifest, indices };
}

// The first five main-deck cards are drawn in order. Use inert fillers and keep the rest in place.
const deck = (top, extra = []) => ({ main: [...top, ...Array(40 - top.length).fill(46986414)], extra });

export async function playPilotFixture({
  field = [], top = [], extra = [], opponent = [], command, selectSum, stop,
}) {
  const { CoreHost } = await import('../work/browser-duel/20261029-W04/site/core-host.mjs');
  coreData ??= loadPilotCoreData();
  const host = await CoreHost.create(coreData);
  try {
    const duel = host.createDuel(99);
    for (const [code, location, sequence = 0, position = 1] of field) {
      host.module._new_card(duel, code, 0, 0, location, sequence, position);
    }
    host.startDuel(duel, [deck(top, extra), deck(opponent)], (5 << 16) | 0x10);
    let issued = false;
    for (let i = 0; i < 500; i++) {
      for (const message of splitMessages(host.process(duel).bytes)) {
        const { opcode, prompt } = message;
        if (issued && opcode === stop) {
          assert.deepEqual(host.logs, []);
          return message;
        }
        assert.notEqual(opcode, 1, 'unexpected MSG_RETRY');
        if (!prompt) continue;
        let answer;
        if (opcode === 11) {
          assert.equal(issued, false, 'returned to idle before the expected message');
          const offer = prompt.choices.find(c => c.card?.code === command && [1, 5].includes(c.value & 0xffff));
          assert.ok(offer, `missing special summon or activation for ${command}`);
          answer = { value: offer.value };
          issued = true;
        } else if (opcode === 23) answer = selectSum(prompt);
        else if (opcode === 16) answer = { value: -1 };
        else if (opcode === 15 || opcode === 18) answer = { indices: [0] };
        else if (opcode === 19) answer = { value: 1 };
        else if (opcode === 143) answer = { value: prompt.choices.find(c => c.label === '6').value };
        else assert.fail(`unexpected native prompt ${opcode}`);
        host.respond(duel, responseBytes(prompt, answer));
      }
    }
    assert.fail(`core never emitted opcode ${stop}`);
  } finally {
    host.dispose();
  }
}
