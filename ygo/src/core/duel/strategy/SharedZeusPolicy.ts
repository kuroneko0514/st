import {
  assessPublicEffect, sharedCounterRegistry, publicEffectNegatesFaceupBoard, publicEffectOnlyNegatesFieldTargets,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import { publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';

export const ZEUS_CODE = 90448279;

// Zeus has no once-per-chain limit. A second payment only helps if the
// opponent is stopping the pending wipe, not just adding an unrelated link.
export type ZeusCard = PublicCard & { disabled?: boolean; unaffected?: boolean; rank?: number; defense?: number };

export function zeusWipe(c: ZeusCard, chain: readonly PublicEffect[], worth: boolean) {
  if (c.disabled || (c.status ?? 0) & 1 || c.overlays && c.overlays.length < 2) return false;
  const pending = chain.findLast(e => !e.resolved && !e.disabled && e.owner === 0 &&
    e.card === ZEUS_CODE && e.effect !== 2 && e.location === 4);
  if (!pending) return worth;
  const top = chain.at(-1);
  if (!top || top.owner !== 1 || top.disabled || top.resolved) return false;
  if (publicEffectOnlyNegatesFieldTargets(top) || top.card === 10045474 || top.card === 97268402)
    return !top.targets?.length || top.targets.some(t => t.controller === 0 && t.location === 4 && t.sequence === c.sequence);
  if (publicEffectNegatesFaceupBoard(top) || top.card === 24299458 || top.card === 82732705) return true;
  if (chain.at(-2) !== pending) return false;
  // Distinguish Accord's revival, Baronne's destruction and Savage's equip from their negates.
  if ([39138610, 84815190, 27548199, 10774240].includes(top.card)) return top.effect === 1;
  return assessPublicEffect(top).kind === 'negation' ||
    sharedCounterRegistry.effects.some(e => e.card === top.card && e.effect === top.effect &&
      (!e.locations || e.locations.includes(top.location)) && e.tags.includes('negation')) ||
    top.location === 4 && [4280258, 79606837, 10443957, 10604644, 80453041, 27354732, 82135803, 26973555].includes(top.card);
}

// Some pilots retain parsed MSG_CHAINING records instead of PublicEffect.
export function zeusNativeWipe(c: ZeusCard, chain: readonly {
  controller: number; code: number; desc: number; chainIndex: number; location: number;
  negated?: boolean; targets?: readonly PublicTarget[];
}[], seat: number, worth: boolean) {
  return zeusWipe(c, chain.map(e => ({
    card: e.code, location: e.location, owner: e.controller ^ seat, key: String(e.chainIndex),
    effect: e.desc >>> 4 === e.code ? e.desc & 15 : 0, targets: e.targets, disabled: e.negated,
  })), worth);
}

export function zeusReload(desc?: number) {
  return desc === 221 || desc === ZEUS_CODE * 16 + 2;
}

// A legal native MP2 offer also works in a snapshot without battle history.
// If we saw an attack, wait for damage calculation or the end of its damage step.
export function zeusBattleReady(messages: readonly { opcode?: number }[]) {
  let declared = false;
  for (let i = messages.length - 1; i >= 0; i--) {
    const op = messages[i].opcode;
    if (op === 40) break;
    if (op === 111 || op === 114) return true;
    if (op === 110 || op === 112) declared = true;
  }
  return !declared;
}

// One face-up Xyz becomes material and brings its entire stack with it.
// Negating the host does not stop this alternate summoning procedure.
export function zeusBase(c: ZeusCard) {
  return c.controller === 0 && c.location === 4 && !!((c.position ?? 1) & 5) &&
    !!((c.type ?? 0) & 0x800000 || c.rank || !c.type && c.overlays?.length) && (c.overlays?.length ?? 1) > 0;
}

export function zeusMaterial(c: ZeusCard) {
  if (!zeusBase(c)) return -1000;
  const size = 1 + (c.overlays?.length ?? 0);
  return 300 + 150 * Math.floor(size / 2) + size + (c.disabled || (c.status ?? 0) & 1 ? 60 : 0);
}

// Generic ATK walls can be hard to out even without a registered interaction.
export function zeusThreat(c: ZeusCard, value: number) {
  if (value <= 0 || c.unaffected) return 0;
  const faceUp = c.location === 4 && !!((c.position ?? 1) & 5);
  if (faceUp && c.code === 83827392 && !c.disabled && !((c.status ?? 0) & 1) && (c.overlays?.length ?? 0) >= 5) return 0;
  return faceUp && Math.max(c.attack ?? 0, c.defense ?? 0) >= 3000 ? Math.max(135, value) : value;
}

// Score the same projected field before and after the overlay. Only the
// exact host (or Zeus itself) survives. Other Xyz and set cards still cost us.
export function zeusGain<T extends ZeusCard>(cards: readonly T[], keep: ZeusCard,
  loss: (c: T) => number = c => c.location === 8 ? 45 : (c.attack ?? 0) >= 2500 ? 110 : 55) {
  let gain = 0;
  for (const c of cards) {
    if (c.location !== 4 && c.location !== 8 || c.unaffected) continue;
    if (c.controller === 0) {
      if (c.location !== keep.location || c.sequence !== keep.sequence) gain -= Math.max(0, loss(c));
      continue;
    }
    const value = publicFieldRemovalValue(c, undefined, { cards, mode: 'send', targeted: false });
    gain += zeusThreat(c, value);
  }
  return gain;
}
