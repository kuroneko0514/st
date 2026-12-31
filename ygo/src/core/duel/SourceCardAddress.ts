import type { NativeCard, NativeState } from './NativeDuelClient';

type FieldEvent = NonNullable<NativeState['fieldEvents']>[number];

export const addressKey = (
  card: Pick<NativeCard, 'controller' | 'location' | 'sequence'> & Partial<Pick<NativeCard, 'position'>>,
) => `${card.controller}/${card.location}/${card.sequence}${card.location & 128 && card.position !== undefined ? '/' + card.position : ''}`;

export function visibleCard(card: NativeCard, player: number): boolean {
  if (card.location === 1) return false;
  if (card.location & 128) return true; // Overlay indices are not face-down battle positions.
  if (card.controller === player) return true;
  return [2, 4, 8, 16, 32, 64].includes(card.location) && !!((card.position ?? 0) & 5);
}

export function sourceLogBytes(event: FieldEvent, lengths?: readonly number[]): Uint8Array {
  if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid source log card raw');
  const b = Uint8Array.from(event.raw.match(/../g)!, v => parseInt(v, 16));
  if (b[0] !== event.opcode || (lengths && !lengths.includes(b.length))) throw Error('Invalid source log card message');
  return b;
}

/** Original Confirm readers: legacy GPS3 blocks, with the extra live/YRP2 byte in 31.
 * ConfirmCards explicitly rejects zero count; ConfirmDecktop/Extratop just loop zero times. */
export function sourceLogConfirmBytes(event: FieldEvent) {
  if (![30, 31, 42].includes(event.opcode)) throw Error('Invalid source log confirmation opcode');
  const bytes = sourceLogBytes(event);
  let start = 3, count = bytes[2];
  if (event.opcode === 31 && bytes.length !== start + count * 7) { start = 4; count = bytes[3]; }
  if (bytes.length < start || bytes[1] > 1 || bytes.length !== start + count * 7
    || (event.opcode === 31 && count === 0)) throw Error('Invalid source log card confirmation');
  return { bytes, start, count, player: bytes[1] };
}

export function sourceConfirmationVisible(opcode: number, viewer: number, packet: ReturnType<typeof sourceLogConfirmBytes>) {
  return opcode !== 31 || packet.player === viewer || packet.bytes[packet.start + 5] !== 1;
}
