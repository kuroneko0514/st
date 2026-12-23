import type { NativeState } from './NativeDuelClient';

export interface DisabledPlace { controller: 0 | 1; location: 4 | 8; sequence: number }

/** FieldDisabled replaces the entire mask. Replay history also restores it on resync. */
export function nativeDisabledPlaces(state: NativeState | null): DisabledPlace[] {
  if (!state?.session) return [];
  let mask = 0;
  for (const event of state.fieldEvents ?? []) {
    if (event.opcode === 4) mask = 0;
    if (event.opcode !== 56) continue;
    if (!/^38[\da-f]{8}$/i.test(event.raw)) throw Error('Invalid native FieldDisabled message');
    const bytes = Uint8Array.from(event.raw.match(/../g)!, b => parseInt(b, 16));
    mask = new DataView(bytes.buffer).getUint32(1, true);
  }
  const places: DisabledPlace[] = [];
  // DuelBGManager creates 5 main monster and 6 spell places on each side.
  // PlaceSelector.SetDisabled explicitly skips both extra monster zones.
  for (const controller of [0, 1] as const)
    for (const location of [4, 8] as const)
      for (let sequence = 0; sequence < (location === 4 ? 5 : 6); sequence++)
        if (mask & (1 << (controller * 16 + (location === 8 ? 8 : 0) + sequence)))
          places.push({ controller, location, sequence });
  return places;
}
