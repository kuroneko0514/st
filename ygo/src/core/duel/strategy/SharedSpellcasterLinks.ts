import { publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';
import { publicMonsterTargetable } from './SharedPublicEffects.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';
const face = (c: UtilityCard) => !!((c.position ?? 1) & 5);

export const SPELLCASTER_LINKS = {
  dharc: 8264361,
  selene: 45819647,
  access: 86066372,
  phoenix: 2857636,
  unicorn: 38342335,
  cerberus: 75452921,
  borreload: 31833038,
  ningirsu: 30194529,
  halq: 50588353,
} as const;
export function spellcasterLinkRank(c: UtilityCard, f: UtilityFrame, reserve: ReadonlySet<number>): number | undefined {
  const S = SPELLCASTER_LINKS,
    own = f.cards.filter(x => x.controller === 0),
    field = own.filter(x => x.location === 4),
    hand = own.filter(x => x.location === 2);
  if (!Object.values(S).includes(c.code as never)) return;
  if (f.turnPlayer !== 0 || field.some(x => reserve.has(x.code))) return -1;
  if (c.code === S.halq)
    return !field.some(x => x.code === c.code) && own.some(x => x.location === 1 && (x.type ?? 0) & 0x1000) ? 235 : -1;
  if (c.code === S.borreload)
    return f.turn > 1 && f.cards.some(x => x.controller === 1 && x.location === 4 && (x.attack ?? 0) >= 2500)
      ? 265
      : -1;
  if (c.code === S.ningirsu)
    return field.length >= 3 && f.cards.some(x => x.controller === 1 && [4, 8].includes(x.location)) ? 250 : -1;
  if (c.code === S.cerberus)
    return hand.length &&
      f.cards.some(
        x =>
          x.controller === 1 &&
          x.location === 4 &&
          (x.sequence ?? 0) < 5 &&
          ((x.attack ?? 0) >= 2000 || publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: 'destroy', targeted: true }) >= 85) && face(x) && publicMonsterTargetable(x, f) && publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: 'destroy', targeted: true }) > 0,
      )
      ? 245
      : -1;
  if (c.code === S.dharc)
    return f.cards.some(x => x.controller === 1 && x.location === 16 && x.attribute === 32) &&
      !field.some(x => x.code === c.code)
      ? 235
      : -1;
  if (c.code === S.selene)
    return f.cards.filter(x => (x.location === 16 || x.location === 8 && face(x)) && (x.type ?? 0) & 2).length >= 3 &&
      own.some(x => [4, 16].includes(x.location) && x.race === 2) &&
      !field.some(x => x.code === c.code)
      ? 250
      : -1;
  if (c.code === S.access) return f.turn > 1 && field.length >= 2 ? 265 : -1;
  const mode = c.code === S.unicorn ? 'return' : 'destroy';
  return hand.length &&
    f.cards.some(
      x =>
        x.controller === 1 &&
        (c.code === S.phoenix ? x.location === 8 : [4, 8].includes(x.location)) &&
        (x.location === 8 || face(x) && publicMonsterTargetable(x, f)) && publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode, targeted: true }) >= 70,
    )
    ? 245
    : -1;
}
export function spellcasterLinkActivation(
  c: UtilityCard,
  n: number,
  f: UtilityFrame,
  drawLocked: boolean,
): number | undefined {
  const S = SPELLCASTER_LINKS;
  if (c.code === S.halq) return 270;
  if (c.code === S.borreload)
    return n === 1 || f.cards.some(x => x.controller === 1 && x.location === 4 && face(x) && (x.attack ?? 0) > 0 && publicMonsterTargetable(x, f)) ? 270 : -1;
  if (c.code === S.ningirsu)
    return n === 0 ? (drawLocked ? -1 : 260) : n === 1 && f.cards.some(x => x.controller === 0 && [4, 8].includes(x.location) && !(x.code === S.ningirsu && x.location === c.location && x.sequence === c.sequence)) && f.cards.some(x => x.controller === 1 && [4, 8].includes(x.location) && publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: 'send', targeted: false }) > 0) ? 270 : -1;
  if (c.code === S.cerberus)
    return f.cards.some(x => x.controller === 1 && x.location === 4 && (x.sequence ?? 0) < 5 && face(x) && publicMonsterTargetable(x, f) && publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: 'destroy', targeted: true }) > 0) ? 270 : -1;
  if (c.code === S.dharc)
    return c.location === 16
      ? drawLocked
        ? -1
        : 270
      : f.cards.some(x => x.controller === 1 && x.location === 16 && x.attribute === 32)
        ? 260
        : -1;
  if (c.code === S.selene) return n === 0 || f.turnPlayer === 0 ? 260 : -1;
  if (c.code === S.phoenix || c.code === S.unicorn)
    return f.cards.some(
      x => x.controller === 1 && (c.code === S.phoenix ? x.location === 8 : [4, 8].includes(x.location)) && (x.location === 8 || face(x) && publicMonsterTargetable(x, f)) && publicFieldRemovalValue(x, f.enemyUsed, { ...f, mode: c.code === S.unicorn ? 'return' : 'destroy', targeted: true }) > 0,
    )
      ? 270
      : -1;
  if (c.code === S.access)
    return n === 0 ? 280 : f.cards.some(x => x.controller === 1 && [4, 8].includes(x.location)) ? 275 : -1;
}
export function spellcasterLinkSelection(
  c: UtilityCard & { link?: number },
  source: number | undefined,
  hint: number,
  f: UtilityFrame,
): number | undefined {
  const S = SPELLCASTER_LINKS;
  if (source === S.halq && [1, 2, 64].includes(c.location)) return c.location === 1 ? 1000 : 500;
  if (source === S.borreload) return c.controller === 1 ? (c.attack ?? 0) : -1000;
  if (source === S.ningirsu) {
    if (c.controller === 1) return publicFieldRemovalValue(c, f.enemyUsed, { ...f, mode: 'send', targeted: false });
    if ([4, 8].includes(c.location)) return c.code === S.ningirsu ? -1000 : 100 - (c.attack ?? 0) / 100;
  }
  if (source === S.cerberus && c.controller === 1)
    return publicFieldRemovalValue(c, f.enemyUsed, { ...f, mode: 'destroy', targeted: true });
  if (source === S.access) {
    if (hint === 502 && c.controller === 1)
      return publicFieldRemovalValue(c, f.enemyUsed, { ...f, mode: 'destroy', targeted: false });
    if (c.controller === 0 && c.location === 16) return hint === 503 ? 300 - (c.link ?? 0) : (c.link ?? 0) * 100;
    if (c.controller === 0 && c.location === 4 && hint === 503) return c.code === S.access ? -2000 : 0;
  }
  if (source === S.unicorn && [4, 8].includes(c.location))
    return c.controller === 1 ? publicFieldRemovalValue(c, f.enemyUsed, { ...f, mode: 'return', targeted: true }) : -2000;
  if (source === S.dharc && c.controller === 1 && c.location === 16) return c.attack ?? 0;
  if (source === S.selene && [2, 16].includes(c.location)) return c.location === 16 ? 1000 + (c.attack ?? 0) / 100 : 0;
}
