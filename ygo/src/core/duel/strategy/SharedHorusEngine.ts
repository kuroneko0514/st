import { publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';

export const HORUS = {
  imsety: 84941194,
  hapi: 47330808,
  duamutef: 11335209,
  qebeh: 74725513,
  sarcophagus: 16528181,
} as const;
export const HORUS_BODIES = new Set<number>([HORUS.imsety, HORUS.hapi, HORUS.duamutef, HORUS.qebeh]);
export type HorusContext = {
  graveAvailable: boolean;
  drawLocked: boolean;
  allowExtend: boolean;
  reserveEmptyField: boolean;
  ownValue: (card: UtilityCard) => number;
};

/** The host supplies its route budget. Sending is a real grave cost: under a
 * redirect the core will generally not offer it, and we do not plan around it. */
export function horusActivation(
  c: UtilityCard,
  effect: number,
  f: UtilityFrame,
  ctx: HorusContext,
): number | undefined {
  const own = f.cards.filter(x => x.controller === 0),
    hand = own.filter(x => x.location === 2);
  const liveSarcophagus = own.some(
    x => x.code === HORUS.sarcophagus && x.location === 8 && !!((x.position ?? 1) & 5) && !((x.status ?? 0) & 1),
  );
  if (c.code === HORUS.imsety) {
    if (c.location === 2) return ctx.graveAvailable && !ctx.drawLocked && ctx.allowExtend ? 200 : -1;
    if ((c.status ?? 0) & 1) return -1;
    return f.cards.some(x => x.controller === 1 && [4, 8].includes(x.location)) ? 250 : -1;
  }
  if (c.code === HORUS.sarcophagus) {
    if (c.location === 2 || !((c.position ?? 1) & 5))
      return liveSarcophagus ? -1 : 190;
    if ((c.status ?? 0) & 1) return -1;
    if (effect === 1) return 255;
    const target = own.some(
      x =>
        x.location === 1 &&
        HORUS_BODIES.has(x.code) &&
        !own.some(y => y.code === x.code && [4, 16].includes(y.location)),
    );
    return ctx.graveAvailable &&
      ctx.allowExtend &&
      target &&
      hand.some(x => ctx.ownValue(x) < 130 || HORUS_BODIES.has(x.code))
      ? 185
      : -1;
  }
  if (c.code === HORUS.duamutef) return (c.status ?? 0) & 1 || ctx.drawLocked ? -1 : 240;
  if (c.code === HORUS.hapi || c.code === HORUS.qebeh) return (c.status ?? 0) & 1 ? -1 : 240;
}

export function horusSummon(c: UtilityCard, ctx: HorusContext): number | undefined {
  if (!HORUS_BODIES.has(c.code)) return;
  return ctx.allowExtend && !ctx.reserveEmptyField ? 185 : -1;
}

export function horusSelection(
  c: UtilityCard,
  source: number | undefined,
  hint: number,
  f: UtilityFrame,
  ctx: HorusContext,
): number | undefined {
  if ((source === HORUS.imsety && c.location === 2) || (source === HORUS.sarcophagus && c.location === 2))
    return HORUS_BODIES.has(c.code) ? 500 - ctx.ownValue(c) : -ctx.ownValue(c);
  if (source === HORUS.imsety && c.location === 1) return c.code === HORUS.sarcophagus ? 1000 : 0;
  if (source === HORUS.sarcophagus && c.location === 1) {
    const exists = f.cards.some(x => x.controller === 0 && x.code === c.code && [4, 16].includes(x.location));
    return exists ? -1000 : c.code === HORUS.imsety ? 600 : c.code === HORUS.hapi ? 550 : 500;
  }
  if (source === HORUS.imsety && [4, 8].includes(c.location))
    return c.controller === 1
      ? publicFieldRemovalValue(c, f.enemyUsed, { mode: 'send', targeted: false, cards: f.cards, chains: f.chains })
      : -1000;
  if (source === HORUS.hapi && [16, 32].includes(c.location))
    return c.controller === 0
      ? ctx.ownValue(c) + 100
      : c.location === 16
        ? publicGraveRemovalValue(c, { cards: f.cards, chains: f.chains })
        : 0;
}
