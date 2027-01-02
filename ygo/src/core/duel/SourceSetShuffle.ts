import type { NativeCard, NativeState } from './NativeDuelClient';
import { addressKey } from './SourceCardAddress';
type Event = NonNullable<NativeState['fieldEvents']>[number];
export type SetShuffleMove = { from: NativeCard; to: NativeCard };
/** DuelMessage.ShuffleSetCard: location, count, old GPS4[], new GPS4[]. */
export function nativeSetShuffle(event: Event): SetShuffleMove[] | null {
  if (event.opcode !== 36) return null;
  if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid native SHUFFLE_SET_CARD');
  const b = Uint8Array.from(event.raw.match(/../g)!, h => parseInt(h, 16)), count = b[2];
  if (b[0] !== 36 || ![4, 8].includes(b[1]) || !count || count > 8 || b.length !== 3 + count * 8)
    throw Error('Invalid native SHUFFLE_SET_CARD');
  const gps = (at: number): NativeCard => {
    if (b[at] > 1 || b[at + 1] !== b[1] || b[at + 2] >= (b[1] === 4 ? 5 : 8) || ![2, 8, 10].includes(b[at + 3]))
      throw Error('Invalid native shuffled card address');
    return { controller: b[at], location: b[at + 1], sequence: b[at + 2], position: b[at + 3], code: 0, name: '' };
  };
  const sources = Array.from({ length: count }, (_, i) => gps(3 + i * 4));
  const targets = sources.map((_, i) => {
    const at = 3 + (count + i) * 4;
    return b.subarray(at, at + 4).some(Boolean) ? gps(at) : undefined;
  });
  // A zero GPS hides the destination. Reserve every explicit slot before filling gaps.
  const explicit = new Set(targets.flatMap(to => to ? [addressKey(to)] : []));
  const remaining = sources.filter(from => !explicit.has(addressKey(from)));
  let next = 0;
  const moves = sources.map((from, i) => ({ from, to: targets[i] ?? { ...remaining[next++] } }));
  for (const side of ['from', 'to'] as const)
    if (new Set(moves.map(m => addressKey(m[side]))).size !== count) throw Error('Duplicate shuffled card address');
  return moves;
}
/** EraseData: remove card identity, disabled state and derived query fields. */
export const erasedSetCard = (card: NativeCard): NativeCard => ({
  controller: card.controller, location: card.location, sequence: card.sequence,
  position: card.position, code: 0, name: '',
});
export function shuffleSetMap<T>(map: Map<string, T>, moves: SetShuffleMove[], update: (item: T, to: NativeCard) => T) {
  const selected = moves.map(m => map.get(addressKey(m.from)));
  moves.forEach(m => map.delete(addressKey(m.from)));
  moves.forEach((m, i) => { if (selected[i] !== undefined) map.set(addressKey(m.to), update(selected[i]!, m.to)); });
}
