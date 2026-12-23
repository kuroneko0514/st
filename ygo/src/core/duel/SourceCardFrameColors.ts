import type { NativeCard } from './NativeDuelClient';

const token = [0.7764, 0.6784, 0.6274, 1], normal = [1, 0.7450, 0.3294, 1], effect = [1, 0.4745, 0.1882, 1];
const ritual = [0.3176, 0.5882, 1, 1], fusion = [0.8823, 0.345, 1, 1], synchro = [1, 1, 1, 1], xyz = [0, 0, 0, 1];
const link = [0, 0.3764, 0.7764, 1], spell = [0, 0.8901, 0.7411, 1], trap = [1, 0.0509, 0.6784, 1];

/** CardDescription.GetCardFrameColor: name/type tint, chiefly from the printed type. */
export function sourceCardFrameColors(card: Pick<NativeCard, 'code' | 'type'>, origin?: { type: number }): [number[], number[]] {
  const printed = origin?.type ?? 0, current = card.type ?? printed;
  let name = token, type = token;
  if (!card.code) return [name, type];
  if (card.code === 10000000) name = type = [0.4745, 0.4549, 1, 1];
  else if (card.code === 10000020) name = type = [1, 0.2470, 0.2156, 1];
  else if (card.code === 10000010) name = type = [1, 0.9882, 0.1882, 1];
  else if (printed & 0x1000000) {
    const match = [[0x80, ritual], [0x40, fusion], [0x2000, synchro], [0x800000, xyz], [0x20, effect], [0x10, normal]] as const;
    const selected = match.find(([bit]) => printed & bit);
    if (selected) { name = selected[1]; type = spell; }
  } else if ((printed & 0x81) === 0x81) name = type = ritual;
  else if (printed & 0x40) name = type = fusion;
  else if (printed & 0x2000) name = type = synchro;
  else if (printed & 0x800000) name = type = xyz;
  else if (printed & 0x4000000) name = type = link;
  else if (printed & 0x4000) name = type = token;
  else if (printed & 0x20) name = type = effect;
  else if (printed & 0x10) name = type = normal;
  else if (printed & 6) {
    type = printed & 2 ? spell : trap;
    name = current & 0x20 ? effect : current & 0x10 ? normal : type;
  }
  return [name, type];
}
