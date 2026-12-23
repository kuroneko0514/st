import type { NativeCard } from './NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';

/** Card.NormalizeBattleValue / FormatBattleValue; GameCard.SetData passes false. */
export function normalizeBattleValue(value: number, keepUnknown = true): number {
  if (value === -2) return keepUnknown ? -2 : 0;
  return value < 0 || value > 99_999_999 ? 99_999_999 : value;
}

export function formatBattleValue(value: number): string {
  const normalized = normalizeBattleValue(value);
  return normalized === -2 ? '?' : String(normalized);
}

/** CardDescription compares printed originals, unlike RefreshLabel's queried bases.
 * Duel, AnnounceSearch and attached-effect GameCards all pass through SetData. */
export function sourceBattleDetail(card: NativeCard, origin?: Card) {
  const stat = (current: number | undefined, printed: number | undefined) => {
    const value = normalizeBattleValue(current ?? printed ?? 0, false);
    const base = normalizeBattleValue(printed ?? current ?? 0, false);
    const compared = normalizeBattleValue(value, false);
    return { text: formatBattleValue(value), color: compared > base ? '#00ffff' : compared < base ? '#ff0000' : '#ffffff' };
  };
  return { attack: stat(card.attack, origin?.atk), defense: stat(card.defense, origin?.def) };
}

/** CardDescription.CardIsMonster/Show: current type selects the authored stat rows. */
export function sourceBattleLayout(card: NativeCard, origin?: Pick<Card, 'type'>) {
  if (!card.code || !origin) return [];
  const type = card.type ?? origin.type;
  if (origin.type & 1 ? type & 6 : !(type & 1)) return [];
  const link = !!(type & 0x4000000), y = !link && (type & 0x1000000) ? -90 : -45;
  return [{ kind: 'attack' as const, node: 'Attack', label: '攻击力', y },
    ...(link ? [] : [{ kind: 'defense' as const, node: 'Defense', label: '守备力', y: y - 45 }])];
}
