import { publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';
import type { PublicCard } from './SharedPublicEffects.ts';

type BreakerCard = PublicCard & {
  disabled?: boolean; unaffected?: boolean; destructible?: boolean; defense?: number;
};
type Position<T> = {
  cards: readonly T[]; counts?: readonly Record<string, number>[]; turn: number; turnPlayer: number; phase: number;
};

export function effectDisabled(c: { status?: number; disabled?: boolean }) {
  return Boolean(c.disabled || (c.status ?? 0) & 1);
}

function destructionValue(c: BreakerCard, cards: readonly BreakerCard[]) {
  if (c.destructible === false || c.unaffected) return 0;
  const value = publicFieldRemovalValue(c, undefined, { mode: 'destroy', targeted: false, cards });
  if (value <= 0) return 0;
  if (c.location !== 4 || !((c.position ?? 1) & 5)) return value;
  if (!effectDisabled(c) && (c.code === 83827392 && (c.overlays?.length ?? 0) >= 5 || c.code === 98127546)) return 0;
  return Math.max(c.attack ?? 0, c.defense ?? 0) >= 3000 ? Math.max(145, value) : value;
}

function loss(c: BreakerCard) {
  if (c.location === 8) return 65;
  if (effectDisabled(c)) return 30;
  return (c.attack ?? 0) >= 2500 || (c.type ?? 0) & 0x4802040 ? 125 : 50;
}

/** Project the two Level 4 materials into one Knight before comparing hand + field.
 * Only other physical cards are destroyed. An omitted opponent hand count is unknown. */
export function excitonGain<T extends BreakerCard>(state: Position<T>, source: BreakerCard,
  cost: (c: T) => number = loss, value?: (c: T) => number) {
  const summon = source.location === 64;
  if (summon && (state.turn <= 1 || state.turnPlayer !== 0)) return -Infinity;
  if (!summon && (source.location !== 4 || effectDisabled(source) || source.overlays?.length === 0)) return -Infinity;
  const field = state.cards.filter(c => c.location === 4 || c.location === 8);
  const own = field.filter(c => c.controller === 0), enemy = field.filter(c => c.controller === 1);
  const hand = (side: number) => state.counts?.[side]?.[2] ?? state.counts?.[side]?.hand ??
    (state.cards.filter(c => c.controller === side && c.location === 2).length || undefined);
  const enemyHand = hand(1);
  if (enemyHand !== undefined && enemyHand + enemy.length <= (hand(0) ?? 0) + own.length - Number(summon))
    return -Infinity;

  const materials = summon ? own.filter(c => c.location === 4 && ((c.position ?? 1) & 5) &&
    !((c.type ?? 0) & 0x4804000) && (c.level === 4 || c.level === undefined))
    .sort((a, b) => cost(a) - cost(b)).slice(0, 2) : [];
  if (summon && materials.length !== 2) return -Infinity;
  const risk = own.filter(c => c.destructible !== false && !c.unaffected && (summon ?
    !materials.includes(c) : c.location !== 4 || c.sequence !== source.sequence));
  const gain = enemy.reduce((sum, c) => {
    const base = destructionValue(c, state.cards);
    const adjusted = value ? value(c) : base;
    return sum + (adjusted > 0 && base > 0 ? Math.max(adjusted, base >= 145 ? base : 0) : 0);
  }, 0);
  return gain - risk.reduce((sum, c) => sum + Math.max(0, cost(c)), 0);
}

/** Overlay count is not always visible. Only discount known detach-dependent
 * interruptions. Hope Harbinger and defense-position Bagooska still work at zero. */
export function spentInterruption(c: BreakerCard) {
  if (effectDisabled(c)) return true;
  if (!c.overlays) return false;
  switch (c.code) {
    case 83827392: case 90448279: return c.overlays.length < 2;
    case 44405066: case 79559912: case 35103106: case 3292267: case 8165596:
    case 64182380: case 93854893: case 33779875: case 56910167: case 55285840:
    case 59242457: case 46772449: case 21044178: case 93039339:
      return !c.overlays.length;
    default: return false;
  }
}

/** TY-PHON chooses a monster on resolution. Targeting and destruction protection
 * do not apply. Own cards remain legal if the opponent has left the field. */
export function typhonReturn(c: BreakerCard) {
  if (c.location !== 4) return -Infinity;
  if (!c.controller) return c.code === 93039339 ? -600 : -300;
  if (c.unaffected || !effectDisabled(c) && ((c.position ?? 1) & 5) &&
    (c.code === 98127546 || c.code === 83827392 && (c.overlays?.length ?? 0) >= 5)) return -1000;
  const value = publicFieldRemovalValue(c, undefined, { mode: 'return', targeted: false });
  return ((c.position ?? 1) & 5) && (c.attack ?? 0) >= 3000 ? Math.max(value, 120) : value;
}
