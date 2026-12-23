import {
  publicEffectFusionSummons,
  publicEffectOnlyNegatesFieldTargets,
  publicEffectThreatensFieldTarget,
  publicMonsterTargetable,
  publicNegationTargetValue,
  assessPublicEffect,
} from './SharedPublicEffects.ts';
import { publicSynchroMaterialPair } from './SharedPublicEffects.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';

const face = (c: UtilityCard) => !!((c.position ?? 1) & 5);
const same = (a: UtilityCard, b: { controller: number; location: number; sequence?: number }) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;

/** A useful board breaker should resolve before committing an exposed normal summon.
 * The caller's score still decides legality/value; negative scores are never promoted. */
export function preSummonSpellPriority(c:UtilityCard,f:UtilityFrame,score:number):number {
  if(score<=0||f.turnPlayer!==0||f.phase!==4||f.chains.length||f.cards.some(x=>x.controller===0&&x.location===4))return score;
  return [12580477,18144506,14532163,54693926,8267140,43898403,35480699].includes(c.code)?Math.max(350,score):score;
}
export function spellProtectionTarget(c: UtilityCard, source: number, f: UtilityFrame): number {
  if (c.location !== 4 || !face(c)) return -1000;
  if (source === 14087893 && (((c.type ?? 0) & (0x4000000 | 0x4000)) !== 0 || (c as UtilityCard & { canSet?: boolean }).canSet === false)) return -1000;
  if (c.controller === 0) {
    const threatened = f.chains.some(
      e =>
        e.owner === 1 &&
        !e.disabled &&
        !e.resolved &&
        e.targets?.some(t => same(c, t)) &&
        (source === 27243130
          ? [8].includes(e.location) && (publicEffectThreatensFieldTarget(e) || publicEffectOnlyNegatesFieldTargets(e))
          : e.location === 8 && [10045474, 98338152].includes(e.card)),
    );
    return threatened ? 500 : -1000;
  }
  if (source === 27243130) return -1000;
  if ((c.type ?? 0) & (0x4000000 | 0x4000)) return -1000;
  if (!publicMonsterTargetable(c, f)) return -1000;
  return publicNegationTargetValue(c, f);
}
export function spellProtectionScore(c: UtilityCard, f: UtilityFrame): number | undefined {
  if (![14087893, 27243130].includes(c.code)) return;
  const own = f.cards.some(x => x.controller === 0 && spellProtectionTarget(x, c.code, f) > 0);
  if (own) return 260;
  if (c.code === 27243130) return -1;
  const enemy = f.cards.filter(
    x => x.controller === 1 && x.location === 4 && face(x) && !((x.type ?? 0) & (0x4000000 | 0x4000)) && (x as UtilityCard & { canSet?: boolean }).canSet !== false && publicMonsterTargetable(x, f),
  );
  if (f.turnPlayer === 0 && !f.chains.length && enemy.some(x => spellProtectionTarget(x, c.code, f) >= 80)) return 239;
  // Flipping a body does not cancel an already activated search. Use the
  // free window to remove material access or prevent an attack instead.
  if (f.turnPlayer === 1 && !f.chains.length && (enemy.length >= 2 || (f.phase >= 8 && f.phase <= 128)) && enemy.length)
    return 235;
  return -1;
}
export function barrierDeclaration(f: UtilityFrame): number | undefined {
  const own = f.cards.filter(c => c.controller === 0 && c.location === 4 && face(c)),
    enemy = f.cards.filter(c => c.controller === 1 && c.location === 4 && face(c));
  const live = (mask: number) => own.some(c => (c.type ?? 0) & mask && !((c.status ?? 0) & 1));
  const pending = f.chains.filter(e => e.owner === 1 && !e.disabled && !e.resolved);
  if (pending.some(publicEffectFusionSummons) && !live(0x40)) return 1056;
  if (f.turnPlayer === 1 && f.phase === 4 && !f.chains.length) {
    if (publicSynchroMaterialPair(enemy) && !live(0x2000)) return 1063;
    const levels = enemy.filter(c => !((c.type ?? 0) & 0x4800000)).map(c => (c as UtilityCard & { level?: number }).level).filter((x): x is number => !!x && x > 0);
    if (!live(0x800000) && levels.some((x, i) => levels.indexOf(x) !== i)) return 1073;
  }
  for (const [mask, label] of [
    [0x40, 1056],
    [0x2000, 1063],
    [0x800000, 1073],
  ])
    if (
      !live(mask) &&
      pending.some(
        e =>
          e.location === 4 &&
          assessPublicEffect(e, f).priority >= 80 &&
          enemy.some(c => same(c, { controller: 1, location: 4, sequence: e.sequence }) && (c.type ?? 0) & mask),
      )
    )
      return label;
}

/** Imperial Order applies to spell effects resolving on the field, from either player. */
export function publicSpellSuppressed(c: UtilityCard, f: UtilityFrame): boolean {
  return !!((c.type ?? 0) & 2) && [2, 8].includes(c.location) && f.cards.some(x =>
    x.code === 61740673 && x.location === 8 && face(x) && !((x.status ?? 0) & 1));
}
