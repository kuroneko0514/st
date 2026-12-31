import { addressKey, visibleCard, type NativeState } from './NativeDuelClient';
import { nativeSetShuffle } from './SourceSetShuffle';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { sourceConfirmationVisible, sourceLogBytes, sourceLogCardTimeline, sourceLogConfirmBytes } from './SourceDuelLogCards';
import { confirmationCards } from './SourceConfirmationPlan';

/** Rebuild the client's Deck card data, not the omniscient native query.
 * DuelMessage confirmations retain SetCode until ShuffleDeck erases it.
 * Replaying history also restores this knowledge after a browser refresh. */
export function nativeDeckKnowledge(state: NativeState | null, player = 0): Map<string, number> {
  if (!state?.session) return new Map();
  if (state.sourceEventViewer !== undefined && state.sourceEventViewer !== player) return new Map();
  state = sourceDuelOrderedState(state, player);
  if (!state) return new Map();
  const all = state.fieldEvents ?? [];
  let start = all.length;
  while (start && all[start - 1].opcode !== 4) start--;
  const history = all.slice(start);
  const timeline = history.some(e => e.sourceSelection) ? sourceLogCardTimeline(state, player) : undefined;
  const events = history.flatMap(e => {
    const erasedCards = (e.sourceResponse || e.opcode === 5) ? timeline?.cleanupAt(e.index)?.erasedCards : undefined;
    if (erasedCards?.length) return [{ ...e, b: new Uint8Array(), v: new DataView(new ArrayBuffer(0)), erasedCards }];
    if (![25, 30, 31, 32, 34, 35, 38, 50, 90, 162].includes(e.opcode)) return [];
    if (!/^(?:[\da-f]{2})+$/i.test(e.raw)) throw Error('Invalid native Deck knowledge message');
    const b = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
    const size = e.opcode === 50 ? 17 : e.opcode === 38 ? 7 : [32, 34, 35].includes(e.opcode) ? 2 : undefined;
    if (b[0] !== e.opcode || (size !== undefined && b.length !== size) ||
        (e.opcode === 90 && b.length !== 3 + b[2] * 4)) throw Error('Invalid native Deck knowledge message');
    if (e.opcode !== 162 && e.opcode !== 50 && b[1] > 1)
      throw Error('Invalid native Deck knowledge player');
    if (e.opcode === 50 && (b[5] > 1 || b[9] > 1)) throw Error('Invalid native Deck knowledge player');
    if ([30, 31].includes(e.opcode)) confirmationCards(e);
    return [{ ...e, b, v: new DataView(b.buffer), erasedCards }];
  });
  const sizes = [0, 1].map(side => state.cards.filter(c => c.controller === side && c.location === 1).length);
  // Query is the final position; rewind count changes to size the original piles.
  for (const { opcode, b } of events) {
    if (opcode === 90) sizes[b[1]] += b[2];
    if (opcode === 50) {
      if (b[6] === 1) sizes[b[5]]++;
      if (b[10] === 1) sizes[b[9]]--;
    }
  }
  const decks: Array<Array<number | undefined>> = sizes.map(size => Array(Math.max(0, size)).fill(undefined));
  const remember = (side: number, sequence: number, code: number) => {
    if (side > 1 || sequence < 0 || sequence >= decks[side].length) return;
    if (code) decks[side][sequence] = code;
  };
  for (const e of events) {
    const { opcode, b, v } = e;
    if (e.erasedCards) {
      for (const card of e.erasedCards) if (card.location === 1 && card.sequence < decks[card.controller].length)
        decks[card.controller][card.sequence] = undefined;
    } else if (opcode === 30) {
      confirmationCards(e).forEach((c, i) => remember(b[1], decks[b[1]].length - 1 - i, c.code));
    } else if (opcode === 31) {
      // Native history contains both recipients; the original client receives its own private confirmations.
      if (sourceConfirmationVisible(opcode, player, sourceLogConfirmBytes(e))) for (const c of confirmationCards(e))
        if (c.location === 1) remember(c.controller, c.sequence, c.code);
    } else if (opcode === 38) {
      remember(b[1], decks[b[1]].length - 1 - b[2], v.getUint32(3, true) & 0x7fffffff);
    } else if (opcode === 32 || opcode === 34 || opcode === 35) {
      decks[b[1]].fill(undefined);
    } else if (opcode === 162) {
      decks.forEach(deck => deck.fill(undefined));
    } else if (opcode === 90) {
      decks[b[1]].splice(Math.max(0, decks[b[1]].length - b[2]), b[2]);
    } else if (opcode === 50) {
      const from = { controller: b[5], location: b[6], sequence: b[7], position: b[8], code: 0, name: '' };
      const code = from.location === 1 ? decks[from.controller].splice(from.sequence, 1)[0]
        : [2, 4, 8, 16, 32, 64].includes(from.location) && visibleCard(from, player)
          ? v.getUint32(1, true) & 0x7fffffff : undefined;
      if (b[10] === 1) decks[b[9]].splice(b[11], 0, code);
    } else if (opcode === 25 && b[1] === player) {
      // SortDecktop carries real GPS3 addresses. Search prompts use get_select_sequence
      // and must never write their temporary indices into the physical deck.
      if (b.length !== 3 + b[2] * 7) throw Error('Invalid native Deck sort');
      for (let at = 3; at < b.length; at += 7)
        if (b[at + 5] === 1) remember(b[at + 4], b[at + 6], v.getUint32(at, true) & 0x7fffffff);
    }
  }
  return new Map(decks.flatMap((deck, controller) => deck.flatMap((code, sequence) =>
    code ? [[addressKey({ controller, location: 1, sequence }), code] as const] : [])));
}

type FieldEvent = NonNullable<NativeState['fieldEvents']>[number];

/** Apply a single core event in viewer coordinates. A reveal belongs to one
 * physical slot and print, never to every copy of that print. */
export function updateRevealedCards(known: Map<string, number>, event: FieldEvent, viewer: number) {
  const { opcode } = event;
  if ([4, 5, 162].includes(opcode)) return known.clear();
  if ([30, 31, 42].includes(opcode)) {
    if (sourceConfirmationVisible(opcode, viewer, sourceLogConfirmBytes(event))) {
      for (const c of confirmationCards(event)) {
        if (![2, 4, 8, 32, 64].includes(c.location)) continue;
        if (c.code) known.set(addressKey(c), c.code);
        else known.delete(addressKey(c));
      }
    }
    return;
  }
  if (!known.size) return;
  if (opcode === 36) {
    for (const { from, to } of nativeSetShuffle(event)!) {
      known.delete(addressKey(from));
      known.delete(addressKey(to));
    }
  } else if ([33, 35, 39].includes(opcode)) {
    const player = sourceLogBytes(event)[1];
    const prefix = player + '/' + (opcode === 33 ? 2 : 64) + '/';
    for (const key of known.keys()) if (key.startsWith(prefix)) known.delete(key);
  } else if (opcode === 50 || opcode === 55) {
    const b = sourceLogBytes(event, [17]);
    const revoke = (at: number, shift: number) => {
      const controller = b[at], location = b[at + 1], sequence = b[at + 2];
      const prefix = controller + '/' + location + '/';
      if (!shift || ![2, 32, 64].includes(location)) {
        known.delete(prefix + sequence);
        return;
      }
      // Removing/inserting an item compacts/opens the rest of this pile.
      const shifted = new Map<string, number>();
      for (const [key, code] of known) {
        if (!key.startsWith(prefix)) continue;
        const index = Number(key.slice(prefix.length));
        if (index < sequence) continue;
        known.delete(key);
        if (shift > 0 || index > sequence) shifted.set(prefix + (index + shift), code);
      }
      shifted.forEach((code, key) => known.set(key, code));
    };
    revoke(5, opcode === 50 ? -1 : 0);
    revoke(opcode === 50 ? 9 : 13, opcode === 50 ? 1 : 0);
  }
}

export function nativeRevealedCards(state: NativeState | null, viewer = 0): Map<string, number> {
  const known = new Map<string, number>();
  if (!state?.session || (state.sourceEventViewer !== undefined && state.sourceEventViewer !== viewer)) return known;
  for (const event of state.fieldEvents ?? []) updateRevealedCards(known, event, viewer);
  return known;
}
