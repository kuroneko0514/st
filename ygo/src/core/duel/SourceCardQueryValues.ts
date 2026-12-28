import { addressKey, type NativeCard, type NativeState } from './NativeDuelClient';

type Event = NonNullable<NativeState['fieldEvents']>[number];
type Address = Pick<NativeCard, 'controller' | 'location' | 'sequence' | 'position'>;
const locations = [0, 1, 2, 4, 8, 16, 32, 64];

/** Length includes the length word itself. Every subsequent read is bounded by this row. */
export function* sourceCardQueryRows(event: Event, bytes: Uint8Array = Uint8Array.from(event.raw.match(/../g) ?? [], word => parseInt(word, 16))) {
  if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid source log card query bytes');
  let at = event.opcode === 6 ? 3 : 4;
  if ((event.opcode !== 6 && event.opcode !== 7) || bytes[0] !== event.opcode || bytes[1] > 1 || !locations.includes(bytes[2]) ||
    bytes.length < at + (event.opcode === 7 ? 4 : 0)) throw Error('Invalid source log card query header');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (at < bytes.length) {
    if (at + 4 > bytes.length) throw Error('Invalid source log card query row length');
    const length = view.getUint32(at, true), end = at + length;
    if (length < 4 || end > bytes.length) throw Error('Invalid source log card query row length');
    at += 4;
    if (at === end) continue;
    const take = (size: number) => {
      if (size < 0 || at + size > end) throw Error('Invalid source log card query row fields');
      const start = at;
      at += size;
      return start;
    };
    const word = () => view.getInt32(take(4), true);
    const array = () => {
      const count = word();
      const start = take(count * 4);
      return { count, start };
    };
    const values: Partial<NativeCard> = {}, flags = word();
    if (flags & 1) values.code = word();
    let address: Address | undefined;
    if (flags & 2) {
      const start = take(4);
      address = { controller: bytes[start], location: bytes[start + 1], sequence: bytes[start + 2], position: bytes[start + 3] };
      if (address.controller > 1 || !locations.includes(address.location & ~128)) throw Error('Invalid source log card query GPS');
    } else if (event.opcode === 7) address = { controller: bytes[1], location: bytes[2], sequence: bytes[3] };
    for (const [bit, field] of [[4, 'alias'], [8, 'type'], [16, 'level'], [32, 'rank'], [64, 'attribute'],
      [128, 'race'], [256, 'attack'], [512, 'defense'], [1024, 'baseAttack'], [2048, 'baseDefense']] as const)
      if (flags & bit) values[field] = word();
    for (const bit of [0x1000, 0x2000, 0x4000]) if (flags & bit) word();
    if (flags & 0x8000) array();
    if (flags & 0x10000) {
      const { count, start } = array();
      values.overlays = Array.from({ length: count }, (_, i) => view.getInt32(start + 4 * i, true));
    }
    if (flags & 0x20000) array();
    if (flags & 0x40000) word();
    if (flags & 0x80000) values.status = word();
    if (flags & 0x200000) values.lscale = word();
    if (flags & 0x400000) values.rscale = word();
    if (flags & 0x800000) { values.link = word(); values.linkMarker = word(); }
    // Bit 0x100000 (RefreshHand mask 0x181fff) is echoed by ocgcore with zero payload bytes.
    if (flags & ~0xffffff || at !== end) throw Error('Invalid source log card query row flags or length');
    yield { address, values };
  }
}

/** Apply field metadata at the query boundary using only the current frame. */
export function sourceCardQueryValues(event: Event | undefined, previous: NativeCard[]): NativeCard[] {
  if (!event || (event.opcode !== 6 && event.opcode !== 7)) return previous;
  const cards = previous.slice();
  for (const { address, values } of sourceCardQueryRows(event)) {
    if (!address) continue;
    const index = cards.findIndex(c => addressKey(c) === addressKey(address));
    // A code identifies a print, not an instance. Never copy a duplicate's private metadata.
    const current = cards[index];
    const old = values.code === undefined || (values.code && values.code === current?.code) ? current : undefined;
    const card: NativeCard = { code: 0, name: '', ...old, ...address, position: address.position ?? current?.position, ...values };
    if (index >= 0) cards[index] = card;
    else cards.push(card);
  }
  return cards;
}
