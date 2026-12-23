import type { NativeState } from './NativeDuelClient';
type Event = NonNullable<NativeState['fieldEvents']>[number];
export interface NativeToss {
  index: number;
  kind: 'coin' | 'dice';
  player: number;
  values: number[];
}
/** DuelMessage.TossCoin/TossDice: player, count, one result byte per toss. */
export function nativeToss(event: Event): NativeToss | null {
  if (event.opcode !== 130 && event.opcode !== 131) return null;
  if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid native toss bytes');
  const b = Uint8Array.from(event.raw.match(/../g)!, h => parseInt(h, 16)),
    coin = event.opcode === 130;
  if (b[0] !== event.opcode || b.length < 4 || b[1] > 1 || b.length !== 3 + b[2] ||
      [...b.slice(3)].some(v => coin ? v > 1 : v < 1 || v > 6)) throw Error('Invalid native toss result');
  return { index: event.index, kind: coin ? 'coin' : 'dice', player: b[1], values: [...b.slice(3)] };
}
export function tossText(toss: NativeToss, viewer: number): string {
  return `${toss.player === viewer ? '我方' : '对方'}${toss.kind === 'coin' ? '投硬币' : '掷骰子'}：${
    toss.values.map(v => toss.kind === 'coin' ? v ? '正面' : '反面' : `${v} 点`).join('、')}`;
}
// Original DiceNumber.localEulerAngles; Unity uses ZXY composition.
export const diceAngles = [[0, 0, 0], [270, 0, 0], [0, 0, 270], [0, 0, 90], [90, 0, 0], [180, 90, 0]];
