import { effectDisabled, spentInterruption } from './SharedBreakerPolicy.ts';
import { SharedDuelState } from './SharedDuelState.ts';
import { hasLinkSummonZone } from './SharedLinkMaterials.ts';
import {
  detail, face, nativeWindow, same, type Card, type Choice, type Decision, type NativeRecord, type Position,
} from './SharedNativePolicy.ts';
import {
  canClearByBattle, evaluateRemoval, interruptsGraveLink, publicBanishTriggerValue, readyToAttack,
} from './SharedOpponentEvaluation.ts';
import { GENERIC_CODES } from './SharedPilotGuardrails.ts';
import {
  publicEffectClearsBoard, publicEffectOnlyNegatesFieldTargets, publicEffectThreatensFieldTarget, publicEffectUsesOpponentFieldMaterials,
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

export function effectsThisTurn(history: readonly NativeRecord[]) {
  const turn = new SharedDuelState();
  for (let i = history.findLastIndex(m => m.opcode === 40) + 1; i < history.length; i++) {
    if ([70, 72, 73, 74, 75, 76].includes(history[i].opcode ?? 0)) turn.observe(history[i]);
  }
  const enemyUsed = new Set<string>();
  for (const e of turn.usedEffects) {
    if (e.owner !== 1) continue;
    const key = `${e.card}:${e.effect}`;
    enemyUsed.add(key);
    enemyUsed.add(`${key}:${e.location}`);
  }
  const directAttackLocked = turn.resolvedEffects.some(e => e.owner === 0 && e.card === SP && e.effect === 0);
  return { enemyUsed, directAttackLocked };
}

function removal(c: Card, cards: readonly Card[], chain: readonly PublicEffect[], enemyUsed: ReadonlySet<string>,
  mode: 'banish' | 'temporaryBanish' = 'banish') {
  if (c.controller !== 1 || !eligible(c, cards)) return -1;
  if (interruptsGraveLink(c, chain)) return 120;
  if (publicBanishTriggerValue(c, enemyUsed) >= 60) return -100;
  if (chain.some(e => e.owner === 1 && !e.disabled && e.location === c.location && e.sequence === c.sequence &&
      e.card === c.code && publicEffectUsesOpponentFieldMaterials(e))) return 150;
  const value = evaluateRemoval(c, enemyUsed, { cards, chains: chain, mode, targeted: true });
  return value >= 40 && face(c) && (c.attack ?? 0) >= 3000 ? Math.max(value, 110) : value;
}

export interface SharedDecisionOptions {
  /** A specialist with a committed line owns these effects, including follow-up selections. */
  reservedEffects?: ReadonlySet<number>;
  protectedCards?: ReadonlySet<number>;
  directAttackLocked?: boolean;
}

function losesAttackers(state: Position & { lp?: readonly number[] }, cards: Card[], ally: Card,
  partners: Card[], chain: readonly PublicEffect[], options: SharedDecisionOptions) {
  if (state.turnPlayer !== 0 || state.turn <= 1 || state.phase < 4 || state.phase > 128) return false;
  const threats = chain.filter(e => e.owner === 1 && !e.disabled && e.targets?.some(t => same(t, ally)));
  if (!partners.length || !threats.length || chain.some(publicEffectClearsBoard) || !threats.every(e =>
    (e.card === 97268402 || e.card === 10045474 || publicEffectOnlyNegatesFieldTargets(e)) &&
    !publicEffectThreatensFieldTarget(e))) return false;
  const attackers = cards.filter(readyToAttack);
  const power = (c: Card) => readyToAttack(c) ? c.attack! : 0;
  const partner = partners.some(c => c.controller === 1) ? 0 :
    power(partners.find(c => c.code === SP) ?? partners.toSorted((a, b) => keep(a) - keep(b))[0]);
  const lost = power(ally) + partner;
  if (lost >= 1800) return true;
  if (!lost || options.directAttackLocked) return false;
  const lp = state.lp?.[1] ?? Infinity;
  const total = attackers.reduce((sum, c) => sum + power(c), 0);
  const blockers = cards.filter(c => c.controller === 1 && c.location === 4);
  if (!blockers.length) return total >= lp && total - lost < lp;
  return blockers.length === 1 && attackers.some(a => canClearByBattle(a, blockers[0], cards)) &&
    total - ((blockers[0].position ?? 1) & 1 ? blockers[0].attack ?? 0 : 0) >= lp && total - lost < lp;
}

/** Runs on the pilot's private artwork projection after observing native events.
 * The regular deck policy still handles proactive use, lethal and competing plays. */
export class QuickLinkPolicy {
  private pending?: Pending;

  answer(state: Position & { lp?: readonly number[] }, history: readonly NativeRecord[] = [], options: SharedDecisionOptions = {}): Decision | undefined {
    const p = state.prompt, prior = this.pending;
    this.pending = undefined;
    if (!p || p.retry || p.player !== undefined && p.player !== 0 || p.forced) return;
    const { turn } = state;
    const start = history.length;
    if (p.opcode === 12 || p.opcode === 16) {
      const yn = p.opcode === 12;
      const choices: readonly Choice[] = yn ? [{ value: 1, card: p.card, description: p.description }] : p.choices ?? [];
      const offers = choices.filter(o => o.card?.controller === 0 && o.card.location === 4 &&
        (o.card.code === SP || o.card.code === IP) && !options.reservedEffects?.has(o.card.code));
      if (!offers.length || choices.some(o => o.card?.forced)) return;
      const cards = state.cards.map(detail);
      const { chain, source } = nativeWindow(history);
      const { enemyUsed } = effectsThisTurn(history);
      const worthwhile = (x: Card) => removal(x, cards, chain, enemyUsed) > 0;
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
          const partners = others.filter(x => !options.protectedCards?.has(x.code) && (!protectedBody(x) || threatened(x, chain)));
          if (!extra.some(x => x.code === SP)) {
            if (others.length === 1 && !partners.length && extra.some(x => x.code === unicorn)) blocked.add(offer);
            continue;
          }
          const safe = partners.some(x => (!x.type || x.type & 32) && hasLinkSummonZone(cards, [c, x]));
          // The snapshot contains the entire Extra Deck, including unrelated Fusions and Xyz.
          const alternative = extra.some(x => x.code !== SP && (x.link || !x.type || x.type & 0x4000000));
          if (!cards.some(worthwhile)) {
            if (!alternative) blocked.add(offer);
            continue;
          }
          if (!safe && (!partners.length || !alternative)) blocked.add(offer);
          else if (safe && threatened(c, chain) && source?.owner === 1)
            return { code: IP, answer: { value: offer.value }, reason: 'I:P evade targeted effect with S:P' };
          continue;
        }
        const desc = offer.descriptionId ?? offer.description ?? c.description;
        if (desc !== SP * 16 + 1) {
          // 221 is the generic on-summon confirmation, not the response to a chain.
          const opposing = cards.filter(x => x.controller === 1 && [4, 8, 16].includes(x.location));
          if (!opposing.some(worthwhile)) {
            blocked.add(offer);
            continue;
          }
          if (yn && (desc === 221 || desc === 0)) p.description = SP * 16;
          if (!choices.some(o => o.card && o !== offer)) this.pending = { turn, start, effect: 'banish' };
          continue;
        }
        const legal = cards.filter(x => (face(x) || x.code === SP && same(c, x)) && eligible(x, cards));
        const allies = legal.filter(x => x.controller === 0 && !options.protectedCards?.has(x.code));
        const enemies = legal.filter(x => x.controller === 1 && removal(x, cards, chain, enemyUsed, 'temporaryBanish') > 0);
        if (allies.length + enemies.length < 2 || !allies.length || source && (source.owner !== 1 || source.disabled)) {
          blocked.add(offer);
          continue;
        }
        const threatenedAlly = allies.filter(x => threatened(x, chain)).sort((a, b) => keep(b) - keep(a))[0];
        if (threatenedAlly && losesAttackers(state, cards, threatenedAlly,
            [...enemies, ...allies.filter(x => !same(x, threatenedAlly))], chain, options)) {
          blocked.add(offer);
          continue;
        }
        const escape = threatenedAlly && (enemies.length ||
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
    if (options.reservedEffects?.has(code ?? SP)) return;
    const { enemyUsed } = effectsThisTurn(history);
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
      if (i === -1) return;
      if (!cards.some(c => removal(c, cards, chain, enemyUsed) > 0)) {
        const other = pool.findIndex(c => c.code === unicorn);
        if (other >= 0) {
          this.pending = { turn, start, effect: 'material', destination: unicorn };
          return select(other, 'I:P avoid donating a banish trigger');
        }
        if (p.cancelable) return { code: IP, answer: { cancel: true }, reason: 'No productive S:P target' };
        return;
      }
      this.pending = { turn, start, effect: 'material', destination: SP };
      if (pool.length > 1) return select(i, 'I:P into S:P');
      return;
    }
    if (pending?.effect === 'material' && (!p.code || p.code === pending.destination || p.code === IP) &&
        pool.every(c => c.controller === 0 && c.location === 4)) {
      const destination = pending.destination;
      if (p.finishable && chosen.length >= 2 && chosen.some(c => c.code === IP))
        return { code: destination, answer: { cancel: true }, reason: 'I:P Link materials complete' };
      if (!pool.some(x => protectedBody(x) || options.protectedCards?.has(x.code))) return;
      if (p.opcode === 26 && chosen.length < 2) this.pending = { ...pending, start };
      const ip = pool.findIndex(c => c.code === IP);
      const partner = best(c => c.code !== IP && !options.protectedCards?.has(c.code) && (destination === unicorn || !c.type || c.type & 32) ? -keep(c) : -Infinity);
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
      const i = best(c => removal(c, cards, chain, enemyUsed));
      if (i !== undefined && removal(pool[i], cards, chain, enemyUsed) > 0) return select(i, 'S:P banish opposing card');
      if (p.cancelable && selectionHint === 575 && cards.some(c => c.location === 16 && removal(c, cards, chain, enemyUsed) > 0)) {
        this.pending = { turn, start, effect: 'banish' };
        return { code: SP, answer: { cancel: true }, reason: 'S:P expand field-first selection' };
      }
      if (p.cancelable && selectionHint !== 575)
        return { code: SP, answer: { cancel: true }, reason: 'No productive S:P target' };
      return;
    }
    if (p.opcode === 26 || chain.some(e => e.owner === 1 && (publicEffectClearsBoard(e) || [53129443, 12580477, 44095762].includes(e.card)))) return;
    if (pool.some(c => c.location !== 4)) return;
    const first = chosen[0] ?? pending?.first;
    const sequence = pending?.sequence ?? origin?.sequence;
    const own = best(c => {
      if (c.controller || !face(c) || options.protectedCards?.has(c.code) || first && same(first, c)) return -Infinity;
      if (threatened(c, chain)) return 50000 + keep(c);
      return c.code === SP ? 20000 + Number(c.sequence === sequence) : -keep(c);
    });
    const enemy = best(c => {
      const value = face(c) ? removal(c, cards, chain, enemyUsed, 'temporaryBanish') : -1;
      return value > 0 ? value : -Infinity;
    });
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
