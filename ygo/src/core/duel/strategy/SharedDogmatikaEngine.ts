import { publicNegationTargetValue } from './SharedPublicEffects.ts';
import { publicFieldRemovalValue, publicFieldFollowupValue } from './SharedOpponentEvaluation.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';

export const DOGMATIKA = {
  ecclesia: 60303688,
  fleur: 69680031,
  nadir: 1984618,
  punishment: 82956214,
  ntss: 80532587,
  titaniklad: 41373230,
  pegasus: 98506199,
} as const;
/** Callers reserve their own Extra Deck route; the native core enforces locks. */
export function dogmatikaActivation(
  c: UtilityCard,
  n: number,
  f: UtilityFrame,
  extraPending: boolean,
  drawLocked: boolean,
): number | undefined {
  const D = DOGMATIKA,
    own = f.cards.filter(x => x.controller === 0),
    enemy = f.cards.filter(x => x.controller === 1 && [4, 8].includes(x.location));
  if (c.code === D.nadir) return extraPending || drawLocked ? -1 : 230;
  if (c.code === D.ecclesia) return n === 1 ? (drawLocked ? -1 : 270) : extraPending ? -1 : 230;
  if (c.code === D.fleur)
    return c.location === 4
      ? 280
      : f.turnPlayer === 0
        ? 230
        : own.some(x => x.location === 4 && x.code === D.ecclesia) &&
            enemy.some(x => publicNegationTargetValue(x, { ...f, targeted: false }) > 70)
          ? 280
          : -1;
  if (c.code === D.punishment)
    return !extraPending && enemy.some(x => {
      if (x.location !== 4) return false;
      const destroyVal = publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: 'destroy', targeted: true });
      return destroyVal > 0 && Math.max(destroyVal, publicFieldFollowupValue(x, f.enemyUsed)) > 70;
    })
      ? 265
      : -1;
  if (c.code === D.ntss)
    return c.location === 16
      ? enemy.some(x => publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: 'destroy', targeted: true }) > 0)
        ? 280
        : -1
      : -1;
  if (c.code === D.titaniklad) return drawLocked ? -1 : 270;
  if (c.code === D.pegasus)
    return c.location === 16 && enemy.some(x => publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: 'return', targeted: true }) > 0) ? 280 : -1;
}
export function dogmatikaSelection(c: UtilityCard, source: number | undefined, f: UtilityFrame): number | undefined {
  const D = DOGMATIKA,
    own = f.cards.filter(x => x.controller === 0),
    has = (id: number, loc: number) => own.some(x => x.code === id && x.location === loc);
  if (!Object.values(D).includes(source as never)) return;
  if (c.controller === 1)
    return source === D.fleur
      ? publicNegationTargetValue(c, { ...f, targeted: false })
      : publicFieldRemovalValue(c, f.enemyUsed, { ...f, mode: source === D.pegasus ? 'return' : 'destroy', targeted: true });
  if (c.location === 64)
    return c.code === D.ntss && f.cards.some(x => x.controller === 1 && [4, 8].includes(x.location))
      ? 2000
      : c.code === D.titaniklad && !has(D.titaniklad, 16)
        ? 1800
        : c.code === D.pegasus
          ? 1400
          : -(c.attack ?? 0);
  if ([1, 16].includes(c.location))
    return c.code === D.ecclesia && !has(c.code, 2) && !has(c.code, 4)
      ? 2200
      : c.code === D.punishment && !has(c.code, 8) && !has(c.code, 2)
        ? 2000
        : c.code === D.fleur && !has(c.code, 2)
          ? 1800
          : 100;
  return -1000;
}
