import { sourceLogAddressKey as key, type SourceLogCard as Card } from './SourceDuelLogTypes';

/** DuelMessage.SwapGraveDeck changes location only. It does not use the core's
 * reordered/compacted piles, reverse sequence, refresh data, or clear tails.
 * A fresh GameCard has new Card().Type == 0 even though its printed type is hidden.
 * GCS_Get's winner among duplicate GPS values needs the original cards-list order;
 * keep that ambiguity explicit instead of selecting a Map insertion-order winner. */
export function sourceLogPileSwap(cards: readonly Card[], player: number) {
  const candidates = cards.map(card => {
    const type = card.type ?? (card.code === 0 ? 0 : undefined);
    const locations = card.controller !== player ? [card.location]
      : card.location & 1 ? [16] : !(card.location & 16) ? [card.location]
      : type === undefined ? [1, 64] : [type & (0x40 | 0x2000 | 0x800000 | 0x4000000) ? 64 : 1];
    return { card, locations };
  });
  const memberships = new Map<string, number>();
  for (const { card, locations } of candidates) for (const location of locations) {
    const address = key({ ...card, location });
    memberships.set(address, (memberships.get(address) ?? 0) + 1);
  }
  const retained: Card[] = [], lost: typeof candidates = [];
  for (const candidate of candidates) {
    const { card, locations } = candidate, location = locations[0];
    if (locations.length !== 1 || memberships.get(key({ ...card, location })) !== 1) lost.push(candidate);
    else retained.push({ ...card, location });
  }
  return { retained, lost };
}
