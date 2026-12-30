import { effectDisabled, spentInterruption } from './SharedBreakerPolicy.ts';
import { hasLinkSummonZone } from './SharedLinkMaterials.ts';
import {
  detail, face, nativeWindow, same, type Card, type Choice, type Decision, type NativeRecord, type Position,
} from './SharedNativePolicy.ts';
import { publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import { GENERIC_CODES } from './SharedPilotGuardrails.ts';
import {
  publicEffectClearsBoard, publicEffectUsesOpponentFieldMaterials,
  publicMonsterTargetable, publicSelectionDetails, type PublicEffect,
} from './SharedPublicEffects.ts';

const { spLittleKnight: SP, ipMasquerena: IP } = GENERIC_CODES;
const unicorn = 38342335;
type Pending = { turn: number; start: number } & (
  | { effect: 'banish' | 'pair'; first?: Card; sequence?: number }
  | { effect: 'material'; destination: number }
);
// Flamberge can extend the Snake-Eye line by reviving two Level 1 FIREs when used as material.
const protectedBody = (c: Card) => c.code !== 48452496 && !spentInterruption(c) &&
  ((c.attack ?? 0) >= 2500 || [4280258, 21044178, 90590303, 29301450, 84815190, 98127546].includes(c.code));
const keep = (c: Card) => Number(protectedBody(c)) * 10000 + (spentInterruption(c) ? 0 : 2000) + (c.attack ?? 0);

function eligible(c: Card, cards: readonly Card[]) {
  return c.targetable !== false && !c.unaffected && publicMonsterTargetable(c, { cards }) &&
    !(face(c) && c.code === 83827392 && !effectDisabled(c) && (c.overlays?.length ?? 0) >= 5);
}

function threatened(c: Card, chain: readonly PublicEffect[]) {
  return chain.some(e => e.owner === 1 && !e.disabled && e.targets?.some(t => same(t, c)));
}

function removal(c: Card, cards: readonly Card[], chain: readonly PublicEffect[]) {
  if (c.controller !== 1 || !eligible(c, cards)) return -1;
  const context = { cards, chains: chain, mode: 'banish' as const, targeted: true };
  if (c.location === 16) return publicGraveRemovalValue(c, context);
  if (chain.some(e => e.owner === 1 && e.location === c.location && e.sequence === c.sequence &&
      e.card === c.code && publicEffectUsesOpponentFieldMaterials(e))) return 150;
  const value = publicFieldRemovalValue(c, undefined, context);
  return value > 0 && face(c) && (c.attack ?? 0) >= 3000 ? Math.max(value, 110) : value;
}

/** Runs on the pilot's private artwork projection after observing native events.
 * The regular deck policy still handles proactive use, lethal and competing plays. */
export class QuickLinkPolicy {
  private pending?: Pending;

  answer(state: Position, history: readonly NativeRecord[] = []): Decision | undefined {
    const p = state.prompt, prior = this.pending;
    this.pending = undefined;
    if (!p || p.retry || p.player !== undefined && p.player !== 0 || p.forced) return;
    const { turn } = state;
    const start = history.length;
    if (p.opcode === 12 || p.opcode === 16) {
      const yn = p.opcode === 12;
      const choices: readonly Choice[] = yn ? [{ value: 1, card: p.card, description: p.description }] : p.choices ?? [];
      const offers = choices.filter(o => o.card?.controller === 0 && o.card.location === 4 &&
        (o.card.code === SP || o.card.code === IP));
      if (!offers.length || choices.some(o => o.card?.forced)) return;
      const cards = state.cards.map(detail);
      const { chain, source } = nativeWindow(history);
      const blocked = new Set<Choice>();
      for (const offer of offers) {
        const c = publicSelectionDetails(detail(offer.card!), cards);
        if (effectDisabled(c)) { blocked.add(offer); continue; }
        if (c.code === IP) {
          if (state.turnPlayer !== 1 || ![4, 256].includes(state.phase)) {
            blocked.add(offer);
            continue;
          }
          const extra = cards.filter(x => x.controller === 0 && x.location === 64);
          const others = cards.filter(x => !x.controller && !same(x, c) && face(x));
          const partners = others.filter(x => !protectedBody(x) || threatened(x, chain));
          if (!extra.some(x => x.code === SP)) {
            if (others.length === 1 && !partners.length && extra.some(x => x.code === unicorn)) blocked.add(offer);
            continue;
          }
          const safe = partners.some(x => (!x.type || x.type & 32) && hasLinkSummonZone(cards, [c, x]));
          // The snapshot contains the entire Extra Deck, including unrelated Fusions and Xyz.
          const alternative = extra.some(x => x.code !== SP && (x.link || !x.type || x.type & 0x4000000));
          if (!safe && (!partners.length || !alternative)) blocked.add(offer);
          else if (safe && threatened(c, chain) && source?.owner === 1)
            return { code: IP, answer: { value: offer.value }, reason: 'I:P evade targeted effect with S:P' };
          continue;
        }
        const desc = offer.descriptionId ?? offer.description ?? c.description;
        if (desc !== SP * 16 + 1) {
          // 221 is the generic on-summon confirmation, not the response to a chain.
          const opposing = cards.filter(x => x.controller === 1 && [4, 8, 16].includes(x.location));
          if (opposing.length && !opposing.some(x => eligible(x, cards))) {
            blocked.add(offer);
            continue;
          }
          if (yn && (desc === 221 || desc === 0)) p.description = SP * 16;
          if (!choices.some(o => o.card && o !== offer)) this.pending = { turn, start, effect: 'banish' };
          continue;
        }
        const legal = cards.filter(x => (face(x) || x.code === SP && same(c, x)) && eligible(x, cards));
        const allies = legal.filter(x => x.controller === 0);
        if (legal.length < 2 || !allies.length || source && (source.owner !== 1 || source.disabled)) {
          blocked.add(offer);
          continue;
        }
        const threatenedAlly = allies.filter(x => threatened(x, chain)).sort((a, b) => keep(b) - keep(a))[0];
        const escape = threatenedAlly && (legal.some(x => x.controller === 1) ||
          allies.some(x => !same(x, threatenedAlly) && (x.code === SP || threatened(x, chain) ||
            spentInterruption(x) || !protectedBody(x) && (x.attack ?? 2000) < 1000)));
        // Dodging a single negate is not worth switching off our only other
        // interruption. A board wipe, or a threat to both bodies, can still save both.
        if (threatenedAlly && !escape && allies.every(x => same(x, threatenedAlly) || protectedBody(x)) &&
            !chain.some(publicEffectClearsBoard)) {
          blocked.add(offer);
          continue;
        }
        if (escape || !choices.some(o => o.card && o !== offer)) this.pending = { turn, start, effect: 'pair', sequence: c.sequence };
        if (escape) return { code: SP, answer: { value: offer.value }, reason: 'S:P evade targeted effect' };
      }
      if (blocked.size) {
        if (!choices.some(o => o.card && !blocked.has(o)))
          return { code: 0, answer: { value: yn ? 0 : -1 }, reason: 'No live quick Link effect' };
        // Native choice values remain the original indices, including the pass option.
        p.choices = choices.filter(o => !blocked.has(o));
      }
      return;
    }

    if (p.opcode !== 15 && p.opcode !== 26 || !p.cards?.length && !p.finishable) return;
    const pending = prior?.turn === turn && prior.start <= start && !history.slice(prior.start).some(m =>
      m.opcode === 40 || m.opcode === 70 || m.opcode === 72 || m.opcode === 75 || m.opcode === 76 ||
      m.opcode === 74 && prior.effect !== 'material') ? prior : undefined;
    if (!pending && p.code !== SP && p.code !== IP && !state.cards.some(c => !c.controller && face(c) && (c.code === SP || c.code === IP))) return;
    const { chain, source, hint } = nativeWindow(history);
    const origin = p.code === SP ? chain.findLast(e => e.owner === 0 && e.card === SP) :
      source?.owner === 0 ? source : undefined;
    const code = p.code || origin?.card;
    const selectionHint = Number(p.hint || hint);
    const cards = state.cards.map(detail);
    const pool = (p.cards ?? []).map(c => publicSelectionDetails(detail(c), cards));
    const chosen = p.selected ?? [];
    const select = (i: number, reason: string): Decision => ({ code: pool[i].code, answer: { indices: [i] }, reason });
    const best = (score: (c: Card) => number) => pool.map((c, i) => ({ i, value: score(c) }))
      .filter(x => x.value > -Infinity).sort((a, b) => b.value - a.value)[0]?.i;
    if (code === IP && p.opcode === 15 && pool.every(c => c.location === 64) && (p.min ?? 1) === 1) {
      if (pool.length === 1 && pool[0].code === unicorn) {
        this.pending = { turn, start, effect: 'material', destination: unicorn };
        return;
      }
      const i = pool.findIndex(c => c.code === SP);
      if (i === -1 || pool.length > 1 && !cards.some(c => removal(c, cards, chain) > 0)) return;
      this.pending = { turn, start, effect: 'material', destination: SP };
      if (pool.length > 1) return select(i, 'I:P into S:P');
      return;
    }
    if (pending?.effect === 'material' && (!p.code || p.code === pending.destination || p.code === IP) &&
        pool.every(c => c.controller === 0 && c.location === 4)) {
      const destination = pending.destination;
      if (p.finishable && chosen.length >= 2 && chosen.some(c => c.code === IP))
        return { code: destination, answer: { cancel: true }, reason: 'I:P Link materials complete' };
      if (!pool.some(protectedBody)) return;
      if (p.opcode === 26 && chosen.length < 2) this.pending = { ...pending, start };
      const ip = pool.findIndex(c => c.code === IP);
      const partner = best(c => c.code !== IP && (destination === unicorn || !c.type || c.type & 32) ? -keep(c) : -Infinity);
      const next = ip >= 0 && !chosen.some(c => c.code === IP) ? ip : partner;
      if (next === undefined) return;
      if (p.opcode === 15 && p.min === 2 && ip >= 0 && partner !== undefined)
        return { code: destination, answer: { indices: [ip, partner] }, reason: 'I:P plus spare monster' };
      if (p.opcode === 15 && (p.min ?? 1) > 1) return;
      return select(next, 'I:P Link material');
    }
    if (code && code !== SP || !code && !pending || pending?.effect === 'material' ||
        ![0, 503, 551, 575].includes(selectionHint)) return;
    const desc = p.description ?? origin?.description;
    const pair = desc === SP * 16 + 1 || pending?.effect === 'pair' || (p.min ?? 1) === 2;
    if (!pair) {
      if (p.opcode !== 15 || (p.min ?? 1) !== 1) return;
      const i = best(c => removal(c, cards, chain));
      if (i !== undefined && removal(pool[i], cards, chain) > 0) return select(i, 'S:P banish opposing card');
      if (p.cancelable && selectionHint === 575 && cards.some(c => c.controller === 1 && c.location === 16)) {
        this.pending = { turn, start, effect: 'banish' };
        return { code: SP, answer: { cancel: true }, reason: 'S:P expand field-first selection' };
      }
      return;
    }
    if (p.opcode === 26 || chain.some(e => e.owner === 1 && (publicEffectClearsBoard(e) || [53129443, 12580477, 44095762].includes(e.card)))) return;
    if (pool.some(c => c.location !== 4)) return;
    const first = chosen[0] ?? pending?.first;
    const sequence = pending?.sequence ?? origin?.sequence;
    const own = best(c => {
      if (c.controller || !face(c) || first && same(first, c)) return -Infinity;
      if (threatened(c, chain)) return 50000 + keep(c);
      return c.code === SP ? 20000 + Number(c.sequence === sequence) : -keep(c);
    });
    const enemy = best(c => c.controller === 1 && face(c) && removal(c, cards, chain) > 0 ?
      removal(c, cards, chain) : -Infinity);
    if (p.opcode === 15 && p.min === 2) {
      if (own !== undefined && enemy !== undefined)
        return { code: SP, answer: { indices: [own, enemy] }, reason: 'S:P temporary banish pair' };
      return;
    }
    const second = first !== undefined || enemy !== undefined && (own === undefined || !threatened(pool[own], chain));
    const next = second && first?.controller !== 1 ? enemy ?? own : own;
    if (next === undefined) return;
    if (!second) this.pending = { turn, start, effect: 'pair', first: pool[next] };
    return select(next, second ? 'S:P second target' : 'S:P save threatened monster');
  }
}
