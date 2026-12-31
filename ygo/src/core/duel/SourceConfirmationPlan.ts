import type { NativeCard, NativeState } from './NativeDuelClient';
type Event = NonNullable<NativeState['fieldEvents']>[number];
/** DuelMessage.DeckTop reads an offset from the current top, then SetCode(Int32). */
export function deckTopMessage(event: Event) {
  if (event.opcode !== 38) return null;
  if (!/^[\da-f]{14}$/i.test(event.raw)) throw Error('Invalid native DeckTop');
  const b = Uint8Array.from(event.raw.match(/../g)!, x => parseInt(x, 16));
  if (b[0] !== 38 || b[1] > 1) throw Error('Invalid native DeckTop');
  return { controller: b[1], offset: b[2], code: new DataView(b.buffer).getUint32(3, true) & 0x7fffffff };
}
/** Legacy ocgcore writes player/count followed by code32/GPS3. YRP2 adds one byte. */
export function confirmationCards(event: Event): NativeCard[] {
  if (![30, 31, 42].includes(event.opcode)) return [];
  if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid native confirmation');
  const b = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
  let start = 3,
    count = b[2];
  if (b.length !== start + count * 7 && event.opcode === 31) {
    start = 4;
    count = b[3];
  }
  if (b[0] !== event.opcode || b[1] > 1 || (event.opcode === 31 && !count)
    || b.length !== start + count * 7) throw Error('Invalid native confirmation');
  const v = new DataView(b.buffer);
  return Array.from({ length: count }, (_, i) => {
    const at = start + i * 7;
    if (b[at + 4] > 1 || ![1, 2, 4, 8, 16, 32, 64].includes(b[at + 5] & ~128))
      throw Error('Invalid native confirmation address');
    return {
      code: v.getUint32(at, true) & 0x7fffffff,
      name: '',
      controller: b[at + 4],
      location: b[at + 5],
      sequence: b[at + 6],
    };
  });
}
export const relationHeights = {
  target: [1, 5, 9, 11, 12, 11, 9, 5, 1],
  equip: [1, 1.5, 2, 2.5, 2.8, 2.5, 2, 1.5, 1],
} as const;
