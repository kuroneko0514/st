import { addressKey, visibleCard, type NativeState } from './NativeDuelClient';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { sourceConfirmationVisible, sourceLogCardTimeline, sourceLogConfirmBytes } from './SourceDuelLogCards';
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
  const history = all.slice(all.findLastIndex(e => e.opcode === 4) + 1);
  const timeline = history.some(e => e.sourceResponse || e.opcode === 5) ? sourceLogCardTimeline(state, player) : undefined;
  const events = history.flatMap(e => {
    const erasedCards = (e.sourceResponse || e.opcode === 5) ? timeline?.cleanupAt(e.index)?.erasedCards : undefined;
    if (erasedCards?.length) return [{ ...e, b: new Uint8Array(), v: new DataView(new ArrayBuffer(0)), erasedCards }];
    if (![10, 11, 12, 15, 16, 20, 21, 22, 23, 25, 26, 30, 31, 32, 34, 38, 50, 90, 162].includes(e.opcode)) return [];
    if (!/^(?:[\da-f]{2})+$/i.test(e.raw)) throw Error('Invalid native Deck knowledge message');
    const b = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
    const size = e.opcode === 50 ? 17 : e.opcode === 38 ? 7 : [32, 34].includes(e.opcode) ? 2 : undefined;
    if (b[0] !== e.opcode || (size !== undefined && b.length !== size) ||
        (e.opcode === 90 && b.length !== 3 + b[2] * 4)) throw Error('Invalid native Deck knowledge message');
    if (e.opcode !== 162 && ((e.opcode === 23 ? b[2] : b[1]) > 1 && e.opcode !== 50))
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
    } else if (opcode === 32 || opcode === 34) {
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
    } else if ((opcode === 23 ? b[2] : b[1]) === player) {
      // Original selection handlers SetCode on their candidates. These are private
      // to the asked player; never learn the other viewer's Deck search candidates.
      let at = 0;
      const read = (count: number, stride: number, codeOffset = 0) => {
        if (!Number.isInteger(count) || at + count * stride > b.length)
          throw Error('Invalid native Deck selection');
        for (let i = 0; i < count; i++) {
          const p = at + i * stride + codeOffset;
          if (b[p + 5] === 1) remember(b[p + 4], b[p + 6], v.getUint32(p, true) & 0x7fffffff);
        }
        at += count * stride;
      };
      if (opcode === 10 || opcode === 11) {
        at = 2;
        for (const stride of opcode === 10 ? [11, 8] : [7, 7, 7, 7, 7, 11]) {
          const count = b[at++];
          read(count, stride);
        }
      } else if (opcode === 12) {
        at = 2; read(1, 8);
      } else if (opcode === 16) {
        at = 12; read(b[2], 14, 2);
      } else if ([15, 20].includes(opcode)) {
        at = 6; read(b[5], 8);
      } else if ([21, 25].includes(opcode)) {
        at = 3; read(b[2], 7);
      } else if (opcode === 22 || opcode === 26) {
        at = 7; read(b[6], opcode === 22 ? 9 : 8);
        if (opcode === 26) { const count = b[at++]; read(count, 8); }
      } else if (opcode === 23) {
        at = 10; read(b[9], 11);
        const count = b[at++]; read(count, 11);
      }
    }
  }
  return new Map(decks.flatMap((deck, controller) => deck.flatMap((code, sequence) =>
    code ? [[addressKey({ controller, location: 1, sequence }), code] as const] : [])));
}
