export interface SourceDuelSelectCard {
  /** Stable GameCard identity, never a slot or printed card code. */
  id: string;
  controller: number;
  location: number;
  sequence: number;
  forSelect: boolean;
}
export interface SourceDuelSelectCleanupPlan {
  clearForSelectIds: string[];
  eraseIds: string[];
  preservedTopIds: string[];
  unresolvedIds: string[];
}
const uint = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= 0xffffffff;

/** DuelBGManager.ClearResponse:2201-2224. Apply clearForSelectIds before EraseData.
 * deckCounts, when present, must count ALL GameCards with (location & Deck)>0
 * per controller, as OcgCore.GetLocationCardCount does; max(sequence)+1 is wrong.
 * Without that proof, a reversed Deck's top exception stays unresolved.
 * This plan neither discovers UI mounts nor resets card data/tails/targets/cache. */
export function sourceDuelSelectCleanup(cards: readonly SourceDuelSelectCard[], deckReserved: boolean,
  deckCounts?: readonly [number, number]): SourceDuelSelectCleanupPlan {
  if (typeof deckReserved !== 'boolean' || (deckCounts !== undefined
    && (deckCounts.length !== 2 || !deckCounts.every(uint)))) throw Error('Invalid source select cleanup counts');
  const ids = new Set<string>();
  const plan: SourceDuelSelectCleanupPlan = {
    clearForSelectIds: [], eraseIds: [], preservedTopIds: [], unresolvedIds: [],
  };
  for (const card of cards) {
    if (!card.id || typeof card.id !== 'string' || ids.has(card.id) || ![0, 1].includes(card.controller)
      || !uint(card.location) || !uint(card.sequence) || typeof card.forSelect !== 'boolean')
      throw Error('Invalid source select cleanup card');
    ids.add(card.id);
    if (!card.forSelect) continue;
    plan.clearForSelectIds.push(card.id);
    if (!(card.location & 1)) continue;
    if (!deckReserved) plan.eraseIds.push(card.id);
    else if (!deckCounts) plan.unresolvedIds.push(card.id);
    else if (card.sequence === deckCounts[card.controller] - 1) plan.preservedTopIds.push(card.id);
    else plan.eraseIds.push(card.id);
  }
  return plan;
}
