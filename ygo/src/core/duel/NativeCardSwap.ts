import { addressKey, type NativeCard, type NativeState } from './NativeDuelClient';

type Address = Pick<NativeCard, 'controller' | 'location' | 'sequence' | 'position'>;
/** DuelMessage.Swap: code + GPS4 twice. Each card keeps its own position. */
export function nativeCardSwap(event: NonNullable<NativeState['fieldEvents']>[number]) {
  if (event.opcode !== 55) return undefined;
  if (!/^37(?:[\da-f]{2}){16}$/i.test(event.raw)) throw Error('Invalid native SWAP');
  const b = Uint8Array.from(event.raw.match(/../g)!, v => parseInt(v, 16)), v = new DataView(b.buffer);
  const gps = (at: number): Address => ({ controller: b[at], location: b[at + 1], sequence: b[at + 2], position: b[at + 3] });
  const from = gps(5), to = gps(13);
  if ([from, to].some(p => p.controller > 1 || ![4, 8].includes(p.location) ||
    p.sequence > (p.location === 4 ? 6 : 7) || ![1, 2, 4, 5, 8, 10].includes(p.position!)) ||
    addressKey(from) === addressKey(to)) throw Error('Invalid native SWAP address');
  return [
    { from, to: { ...to, position: from.position }, code: v.getUint32(1, true) & 0x7fffffff },
    { from: to, to: { ...from, position: to.position }, code: v.getUint32(9, true) & 0x7fffffff },
  ];
}

/** Capture both old entries before writing either occupied destination. */
export function swapMappedCards<T, M extends { from: Address; to: Address }>(map: Map<string, T>, swap: readonly M[],
  update: (value: T, move: M) => T) {
  const values = swap.map(m => map.get(addressKey(m.from)));
  swap.forEach(m => map.delete(addressKey(m.from)));
  swap.forEach((m, i) => { if (values[i] !== undefined) map.set(addressKey(m.to), update(values[i]!, m)); });
}

/** Capture materials from the original hosts before mutating either destination. */
export function hostedMaterials<T extends Address>(cards: Iterable<T>, moves: readonly { from: Address; to: Address }[]) {
  return [...cards].flatMap(card => {
    const move = moves.find(({ from }) => card.controller === from.controller &&
      card.location === (from.location | 128) && card.sequence === from.sequence);
    return move ? [{ card, to: { controller: move.to.controller, location: move.to.location | 128,
      sequence: move.to.sequence, position: card.position } }] : [];
  });
}
