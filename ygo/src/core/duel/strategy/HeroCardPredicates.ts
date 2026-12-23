type Card = { code: number; sets?: readonly number[]; level?: number };

export function heroCardPredicates<T extends Card>(facts: Record<number, Pick<Card, 'sets' | 'level'>>) {
  const sets = (card: T) => card.sets ?? facts[card.code]?.sets ?? [];
  const isHero = (card: T) => sets(card).some(set => (set & 0xfff) === 8);
  const isDestiny = (card: T) => sets(card).includes(0xc008);
  const isHighHero = (card: T) => isHero(card) && (card.level ?? facts[card.code]?.level ?? 0) >= 6;
  return { isHero, isDestiny, isHighHero };
}
