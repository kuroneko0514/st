import type { NativeCard, NativeState } from './NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';
import { sourceDescription } from './SourcePromptText';

/** DuelMessage.PlayerHint and CardList: one card-code entry, one bit per player.
 * Rebuild from raw history so sync cannot double-count or revive removed effects. */
export function nativeAttachedEffects(state: NativeState | null, viewer = 0) {
  const players = new Map<number, number>();
  const logs = new Map<number, string>();
  if (!state?.session) return { players, logs };
  for (const event of state.fieldEvents ?? []) {
    if (event.opcode === 4) { players.clear(); logs.clear(); }
    if (event.opcode !== 165) continue;
    if (!/^a5[\da-f]{12}$/i.test(event.raw)) throw Error('Invalid native PlayerHint message');
    const b = Uint8Array.from(event.raw.match(/../g)!, h => parseInt(h, 16));
    if (b[1] > 1) throw Error('Invalid native PlayerHint player');
    if (b[2] !== 6 && b[2] !== 7) continue;
    const value = new DataView(b.buffer).getInt32(3, true), code = value >> 4;
    const bit = b[1] === viewer ? 1 : 2, old = players.get(code) ?? 0;
    const adding = b[2] === 6;
    if (value >= 10000 && (adding ? !(old & bit) : !!(old & bit))) {
      const mask = adding ? old | bit : old & ~bit;
      if (mask) players.set(code, mask);
      else players.delete(code);
    } else {
      const text = value === 38723936 ? '不能确认墓地中的卡' : sourceDescription(value);
      logs.set(event.index, `${bit === 1 ? '我方' : '对方'}状态${adding ? '' : '结束'}：${text}`);
    }
  }
  return { players, logs };
}

/** Original list uses virtual cards at CardLocation.Unknown; never field identities. */
export function attachedEffectCards(players: ReadonlyMap<number, number>, catalog: ReadonlyMap<number, Card>): NativeCard[] {
  return [...players.keys()].map((code, sequence) => {
    const card = catalog.get(code);
    return { code, name: card?.name ?? String(code), description: card?.desc ?? '',
      controller: 0, location: 0, sequence, position: 1, type: card?.type,
      attack: card?.atk, defense: card?.def, level: (card?.level ?? 0) & 255 };
  });
}

export const attachedEffectSide = (mask: number) => mask === 3 ? '双方' : mask === 1 ? '我方' : '对方';
export const attachedEffectIcon = (mask: number) => `attachedEffect_${mask === 3 ? 'BlueRed' : mask === 1 ? 'Blue' : 'Red'}`;
