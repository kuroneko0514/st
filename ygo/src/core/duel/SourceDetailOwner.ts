import type { NativeCard } from './NativeDuelClient';

/** CardDescription.Show's Player tint; real GPS is relative to the local viewer. */
export function sourceDetailOwnerColor(card: Pick<NativeCard, 'controller' | 'location'> | null, viewer = 0): number[] {
  if (!card || (card.location & 0x800)) return [0, 0, 0, 0.3];
  // CardList.CreateGameCard's Unknown virtual cards already have local GPS.
  const mine = card.location === 0 ? card.controller === 0 : card.controller === viewer;
  return mine ? [0, 0, 1, 0.3] : [1, 0, 0, 0.3];
}
