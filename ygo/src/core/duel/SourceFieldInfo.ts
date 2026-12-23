import { addressKey, type NativeCard, type NativeState } from './NativeDuelClient';
import { normalizeBattleValue } from './SourceBattleValues';

export interface SourceFieldInfo {
  summon: number;
  specialSummon: number;
  attack: number;
}

/** DuelMessage counts Summoning/SpSummoning attempts in the current turn;
 * OcgCore.GetAllAtk includes only face-up attack-position monsters. */
export function sourceFieldInfo(state: NativeState, viewer = 0,
  membership: readonly Pick<NativeCard, 'controller' | 'location' | 'sequence' | 'position' | 'code'>[] = state.cards): SourceFieldInfo[] {
  const sides: SourceFieldInfo[] = [
    { summon: 0, specialSummon: 0, attack: 0 },
    { summon: 0, specialSummon: 0, attack: 0 },
  ];
  for (const event of state.fieldEvents ?? []) {
    if (event.index >= state.messageCount) continue;
    if (event.opcode === 4 || event.opcode === 40) {
      for (const side of sides) side.summon = side.specialSummon = 0;
    } else if (event.opcode === 60 || event.opcode === 62) {
      const side = sides[parseInt(event.raw.slice(10, 12), 16)];
      if (event.opcode === 60) side.summon++;
      else side.specialSummon++;
    }
  }
  for (const card of membership)
    if (card.location === 4 && (card.position! & 1)) {
      const values = state.cards.find(c => addressKey(c) === addressKey(card) && c.code === card.code);
      sides[card.controller].attack += normalizeBattleValue(values?.attack ?? 0, false);
    }
  return [sides[viewer], sides[1 - viewer]];
}
