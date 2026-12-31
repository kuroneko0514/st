import { assetURL } from "../resources/ResourceConfig";
import type { NativeCard, NativePrompt } from './NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';
import manifest from '../../../assets/duel-pendulum-actions/manifest.json' with { type: 'json' };

export type PendulumCommand = 'penSummon' | 'setPendulum';

/** DuelMessage.SelectIdle; GameCard.InPendulumZoneIf uses the original database
 * type, never a queried type changed by effects. The local core uses MR5. */
export function sourcePendulumCommand(
  prompt: NativePrompt, value: number, card?: NativeCard, origin?: Pick<Card, 'type'>,
): PendulumCommand | null {
  if (prompt.opcode !== 11) return null;
  const action = value & 0xffff;
  if (action === 5 && prompt.choices?.some(c => c.value === value && (c.descriptionId ?? c.card?.description) === 1160))
    return 'setPendulum';
  if (action === 1 && card && (card.location & 8) && [0, 4].includes(card.sequence) &&
    !!(origin?.type && (origin.type & 0x1000000)) && !((card.position ?? 0) & 10))
    return 'penSummon';
  return null;
}

/** DuelMessage's command hints; ordinary commands retain their existing text. */
export function pendulumCommandLabel(skin: string): string | undefined {
  return skin === 'penSummon' ? '灵摆召唤' : skin === 'setPendulum' ? '灵摆发动' : undefined;
}

/** DuelButton.RefreshIcons normal/highlighted/pressed order from TextureContainer. */
export function pendulumCommandImage(skin: string, state = 0): string | undefined {
  if (skin !== 'penSummon' && skin !== 'setPendulum') return undefined;
  const paths = manifest.commands[skin];
  return assetURL('duel-pendulum-actions/') + (paths[state] ?? paths[0]);
}
