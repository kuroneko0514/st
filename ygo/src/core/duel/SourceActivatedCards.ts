import type { NativeCard, NativeState } from './NativeDuelClient';

/** Original DuelMessage: Chaining records a code on its physical GPS side.
 * Full history makes query/sync and viewer changes independent of UI lifetime. */
export function sourceActivatedCards(state: NativeState | null): [Set<number>, Set<number>] {
  const players: [Set<number>, Set<number>] = [new Set(), new Set()];
  if (!state?.session) return players;
  for (const event of state.fieldEvents ?? []) {
    if (event.opcode === 40 && !/^28(?:00|01)$/i.test(event.raw)) throw Error('Invalid native NewTurn message');
    if ([4, 40, 162].includes(event.opcode)) { players[0].clear(); players[1].clear(); }
    if (event.opcode !== 70) continue;
    if (!/^46[\da-f]{32}$/i.test(event.raw)) throw Error('Invalid native Chaining message');
    const b = Uint8Array.from(event.raw.match(/../g)!, h => parseInt(h, 16));
    if (b[5] > 1) throw Error('Invalid native Chaining player');
    players[b[5]].add(new DataView(b.buffer).getInt32(1, true));
  }
  return players;
}

/** Unknown virtual cards already have local GPS; engine cards have absolute GPS. */
export function sourceDetailActivated(card: Pick<NativeCard, 'code' | 'controller' | 'location'> | null, players: readonly ReadonlySet<number>[], viewer = 0): boolean {
  if (!card || (card.location & 0x800)) return false;
  const player = card.location === 0 ? (card.controller === 0 ? viewer : 1 - viewer) : card.controller;
  return players[player]?.has(card.code) ?? false;
}
