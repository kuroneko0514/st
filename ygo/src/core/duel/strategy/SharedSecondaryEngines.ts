import { assessPublicEffect, publicEffectThreatensFieldTarget } from './SharedPublicEffects.ts';
import { publicFieldRemovalValue, publicRemovalInterruptionValue } from './SharedOpponentEvaluation.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';

export const PHOENIX = {
  fusion: 52947044,
  verte: 70369116,
  dpe: 60461804,
  dasher: 81866673,
  celestial: 63362460,
} as const;
export const KAIJU = new Set([28674152, 55063751, 63941210, 33331231]);
type EngineContext = {
  readyForFusion: boolean;
  needsMainZone: boolean;
  allowDrawnBody?: boolean;
  ownValue: (c: UtilityCard) => number;
};
const face = (c: UtilityCard) => !!((c.position ?? 1) & 5);
const same = (a: UtilityCard, b: { controller: number; location: number; sequence?: number }) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
export function kaijuSummonValue(card: UtilityCard, frame: UtilityFrame): number | undefined {
  if (!KAIJU.has(card.code)) return;
  if (card.location !== 2) return -1;
  const threats = frame.cards.filter(c => c.controller === 1 && c.location === 4);
  // Summon legality is offered by the core. Score only public opposing bodies.
  const best = Math.max(
    -1,
    ...threats.map(c =>
      publicFieldRemovalValue(c, frame.enemyUsed, {
        mode: 'send',
        cards: frame.cards,
        chains: frame.chains,
        targeted: false,
      }),
    ),
  );
  return best >= 70 ? 245 : -1;
}
export function phoenixActivation(
  card: UtilityCard,
  effect: number,
  frame: UtilityFrame,
  ctx: EngineContext,
): number | undefined {
  const id = card.code,
    own = frame.cards.filter(c => c.controller === 0),
    enemy = frame.cards.filter(c => c.controller === 1 && [4, 8].includes(c.location));
  if (id === PHOENIX.fusion) return ctx.readyForFusion ? 110 : -1;
  if (id === PHOENIX.verte)
    return effect === 1 && ctx.readyForFusion && own.some(c => c.location === 1 && c.code === PHOENIX.fusion)
      ? 110
      : -1;
  if (id === PHOENIX.celestial)
    return card.location === 16 ? 180 : enemy.some(c => c.location === 8 && face(c)) ? 180 : -1;
  if (id === PHOENIX.dasher) return card.location === 16 && (!ctx.needsMainZone || ctx.allowDrawnBody) ? 130 : -1;
  if (id !== PHOENIX.dpe) return;
  if (card.location === 16) return 250;
  const threatened = frame.chains.some(
    e => e.owner === 1 && !e.disabled && publicEffectThreatensFieldTarget(e) && e.targets?.some(t => same(card, t)),
  );
  if (threatened) return 250;
  const last = frame.chains.at(-1);
  if (last?.owner === 0) return -1;
  const value = Math.max(
    -1,
    ...enemy.map(c => {
      const destroyVal = publicFieldRemovalValue(c, frame.enemyUsed, {
        mode: 'destroy',
        cards: frame.cards,
        chains: frame.chains,
        targeted: false,
      });
      return destroyVal > 0
        ? Math.max(destroyVal, publicRemovalInterruptionValue(c, { mode: 'destroy', cards: frame.cards, chains: frame.chains }))
        : destroyVal;
    }),
  );
  if (last?.owner === 1)
    return value >= 90 || (assessPublicEffect(last, frame).priority >= 95 && value >= 60) ? 230 : -1;
  return frame.turnPlayer === 0 ? (value >= 55 ? 225 : -1) : frame.phase >= 8 && value >= 60 ? 225 : -1;
}
export function phoenixSelection(
  p: any,
  source: number | undefined,
  frame: UtilityFrame,
  ctx: EngineContext,
): { indices: number[] } | { cancel: true } | undefined {
  // Phoenix's delayed Standby revival has no active chain source in the core.
  // Its offered group contains only our eligible Destiny HERO grave bodies.
  if (
    source === undefined &&
    frame.phase === 2 &&
    p.opcode === 15 &&
    p.cards?.some((c: UtilityCard) => c.code === PHOENIX.dpe) &&
    p.cards.every(
      (c: UtilityCard) =>
        c.controller === 0 &&
        c.location === 16 &&
        [PHOENIX.dpe, PHOENIX.dasher, PHOENIX.celestial].includes(c.code as never),
    )
  )
    source = PHOENIX.dpe;
  if (!Object.values(PHOENIX).includes(source as never) || ![15, 20, 26].includes(p.opcode)) return;
  if (p.opcode === 26 && p.finishable) return { cancel: true };
  if (!p.cards?.length) return;
  const pool = p.cards.map((raw: UtilityCard, i: number) => ({
    i,
    c: { ...frame.cards.find(c => same(c, raw) && c.code === raw.code), ...raw },
  }));
  const rank = (c: UtilityCard) => {
    if (source === PHOENIX.fusion || source === PHOENIX.verte)
      return c.code === PHOENIX.dpe
        ? 1000
        : c.code === PHOENIX.fusion
          ? 900
          : c.code === PHOENIX.dasher
            ? 800
            : c.code === PHOENIX.celestial
              ? 700
              : -100;
    if (source === PHOENIX.dpe) {
      if (c.location === 16) return c.code === PHOENIX.dpe ? 1000 : -100;
      if (c.controller === 1)
        return (
          1000 +
          publicFieldRemovalValue(c, frame.enemyUsed, {
            mode: 'destroy',
            cards: frame.cards,
            chains: frame.chains,
            targeted: false,
          })
        );
      if (c.code === PHOENIX.dpe) {
        const dodges = frame.chains.some(
          e => e.owner === 1 && !e.disabled && publicEffectThreatensFieldTarget(e) && e.targets?.some(t => same(c, t)),
        );
        if (dodges) return 600;
        return ctx.needsMainZone ? 500 : !((c.status ?? 0) & 1) ? 40 : 100 - ctx.ownValue(c);
      }
      return 100 - ctx.ownValue(c);
    }
    return c.code === PHOENIX.dpe ? -1000 : -ctx.ownValue(c);
  };
  pool.sort((a: any, b: any) => rank(b.c) - rank(a.c));
  return { indices: pool.slice(0, p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1)).map((x: any) => x.i) };
}
