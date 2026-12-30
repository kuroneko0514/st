import { effectDisabled, spentInterruption } from './SharedBreakerPolicy.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import {
  accesscodeAttributes, activatingSpell, detail, DominusLocks, face, nativeWindow, same, type Card, type Choice, type Decision,
  type NativeCard, type NativeRecord, type Position, type Prompt,
} from './SharedNativePolicy.ts';
import { canClearByBattle, publicFieldRemovalValue, readyToAttack } from './SharedOpponentEvaluation.ts';
import { GENERIC_CODES, GENERIC_HANDTRAPS } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard,
  publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails, type PublicEffect,
} from './SharedPublicEffects.ts';
import { dropletMonsterCost } from './SharedUtilityPolicy.ts';
import { effectsThisTurn, QuickLinkPolicy, type SharedDecisionOptions } from './SharedQuickLinkPolicy.ts';

const { accesscode, droplet } = GENERIC_CODES;
const goddess = 98127546, angel = 22850702, avramax = 21887175, baronne = 84815190;
const apollousa = 4280258, dweller = 21044178, evenly = 15693423;
const herald = 79606837, crystalWing = 50954680, stardust = 44508094, savage = 27548199;
const unicorn = 38342335, colossus = 15291624, prison = 9822220;
const negates = new Set<number>([apollousa, herald, crystalWing, stardust]);
const effects = new Set<number>([accesscode, goddess, angel, avramax, baronne, dweller, droplet, savage, unicorn, ...negates]);
const removal = new Map<number, 'banish' | 'destroy' | 'return'>([
  [angel, 'banish'], [avramax, 'return'], [unicorn, 'return'], [baronne, 'destroy'], [accesscode, 'destroy'],
]);

function protectedMonster(c: Card) {
  return face(c) && !spentInterruption(c) && ((c.attack ?? 0) >= 2500 ||
    [apollousa, dweller, 90590303, 29301450, 83827392, 34909328].includes(c.code));
}

/** The summoned Accesscode can target a Link material for its boost, then
 * banish it for removal. Count that material even with an empty graveyard. */
export function accesscodePower<T extends NativeCard>(board: readonly T[], spare: (c: T) => boolean) {
  const group = planLinkMaterials(board.filter(c => !c.controller && face(c) && !!((c.type ?? 0) & 32) && spare(c)), {
    rating: 4, min: 2,
    group: xs => xs.some(x => (x.link ?? 0) >= 2) && hasLinkSummonZone(board, xs),
  }, x => (x.link ?? 0) * 100 - 110);
  return group && 2300 + 1000 * Math.max(...group.map(x => x.link ?? 0));
}

/** Goddess needs four or more bodies totalling Link-5. One can be an
 * opposing effect monster, including one unaffected by activated effects. */
export function goddessMaterials<T extends NativeCard>(board: readonly T[], selected: readonly NativeCard[] = []) {
  return planLinkMaterials(board, {
    rating: 5, min: 4,
    eligible: c => face(c) && !!((c.type ?? 0) & 32) && (c.controller === 1 || !protectedMonster(detail(c))),
    group: group => group.filter(c => c.controller === 1).length === 1 &&
      selected.every(x => group.some(y => same(x, y))) && hasLinkSummonZone(board, group),
  }, c => c.controller === 1 ? (c.attack ?? 0) + (c.unaffected ? 3000 : 0) :
    -100 - (spentInterruption(detail(c)) ? 0 : (c.attack ?? 0) / 10));
}

function unaffected(c: Card, targeted: boolean) {
  return c.unaffected || face(c) && !effectDisabled(c) &&
    (c.code === goddess && !targeted || c.code === 83827392 && (c.overlays?.length ?? 0) >= 5);
}

function targetValue(code: number, c: Card, cards: Card[], chains: PublicEffect[]) {
  const mode = removal.get(code), targeted = code === angel || code === baronne || code === unicorn;
  if (!mode || c.controller !== 1 || unaffected(c, targeted) || targeted && c.targetable === false) return -1;
  if (mode === 'destroy' && (c.destructible === false || cards.some(x => x.controller === 1 &&
      x.code === 30576089 && face(x) && !same(x, c) && !effectDisabled(x)))) return -1;
  return publicFieldRemovalValue(c, undefined, { cards, chains, mode, targeted });
}

function negateOffer(c: Card, source: PublicEffect | undefined, cards: Card[], chains: PublicEffect[]) {
  if (c.code === apollousa && c.attack !== undefined && c.attack < 800) return false;
  if (!source) return;
  const context = { cards, chains };
  if (source.owner !== 1 || source.disabled || publicActivationNegationProtected(source, context) ||
      publicProtocolProtection(source, context)) return false;
  if (c.code === stardust) {
    if (publicEffectClearsBoard(source) || source.card === 53129443 ||
        source.targets?.some(t => cards.some(x => !x.controller && same(x, t) && protectedMonster(x)))) return true;
    return;
  }
  if (c.code === apollousa || c.code === crystalWing) {
    const enemy = cards.find(x => x.code === source.card && x.controller === 1 &&
      x.location === source.location && x.sequence === source.sequence);
    if (enemy?.type ? !(enemy.type & 1) : source.location === 8) return false;
  }
  if (assessPublicEffect(source, context).priority >= 85) return true;
}

function costValue(c: Card) {
  if (protectedMonster(c)) return 10000 + (c.attack ?? 0);
  if (c.location === 8 && ((c.position ?? 0) & 5) && ((c.type ?? 0) & 6) &&
      !((c.type ?? 0) & (0x20000 | 0x40000 | 0x80000 | 0x1000000))) return 0;
  if (c.location !== 2 && spentInterruption(c)) return 50;
  if (c.location === 2) return GENERIC_HANDTRAPS.has(c.code) ? 200 : 100;
  return 500 + (c.attack ?? 0);
}

type Board = Position & { lp?: readonly number[]; directAttackLocked?: boolean };

function accesscodeLethal(state: Board, cards: Card[], access: Card, chain: PublicEffect[],
  options: SharedDecisionOptions, history: readonly NativeRecord[]) {
  if (state.turnPlayer !== 0 || state.turn <= 1 || state.phase !== 4 || !state.lp?.[1] ||
      state.directAttackLocked || options.directAttackLocked || options.protectedCards?.has(accesscode) ||
      effectsThisTurn(history).directAttackLocked) return false;
  const blockers = cards.filter(c => c.controller === 1 && c.location === 4);
  if (blockers.length !== 1 || !face(blockers[0]) || !blockers[0].code || canClearByBattle(access, blockers[0], cards) ||
      targetValue(accesscode, blockers[0], cards, chain) <= 0) return false;
  return cards.filter(c => readyToAttack(c) && !same(c, access))
    .reduce((sum, c) => sum + c.attack!, 0) >= state.lp[1];
}

type Pending = { code: number; turn: number; start: number };

/** Only intervene on identified native effects. Leave competing plays, summon
 * restrictions, reserved costs and lethal planning to the deck specialist. */
export class CardPolicy {
  private readonly dominus = new DominusLocks();
  private readonly quick = new QuickLinkPolicy();
  private pending?: Pending;

  answer(state: Board, history: readonly NativeRecord[] = [], options: SharedDecisionOptions = {}): Decision | undefined {
    const p = state.prompt, prior = this.pending;
    this.pending = undefined;
    if (!p || p.retry || p.forced || p.player !== undefined && p.player !== 0) return;
    if ([11, 12, 16].includes(p.opcode)) {
      this.dominus.observe(history);
      const locked = this.dominus.filter(state, p);
      if (locked) return locked;
      const result = this.offer(state, p, history, options);
      if (result) return result;
    } else if (p.opcode === 15 || p.opcode === 26) {
      const previous = prior?.turn === state.turn && prior.start <= history.length &&
        !history.slice(prior.start).some(m => [40, 70, 72, 74].includes(m.opcode ?? 0)) ? prior.code : undefined;
      const result = this.selection(state, p, history, options, previous);
      if (result) return result;
    }
    return this.quick.answer(state, history, options);
  }

  private offer(state: Board, p: Prompt, history: readonly NativeRecord[], options: SharedDecisionOptions): Decision | undefined {
    const yn = p.opcode === 12, idle = p.opcode === 11;
    if (yn && p.card?.controller === 0) {
      // Only the Special Summon after a Set card was activated can prompt in hand.
      // The reveal is ignition (0), the later Set choice is SELECT_YESNO (2).
      if (p.card.code === prison && p.card.location === 2 && p.description === 221) p.description = prison * 16 + 1;
      if (p.card.code === colossus && p.card.location === 4 && p.description === 96) {
        const live = publicSelectionDetails(detail(p.card), state.cards.map(detail));
        return { code: colossus, answer: { value: Number(!effectDisabled(live)) }, reason: 'Colossus destruction replacement' };
      }
    }
    const choices: readonly Choice[] = yn ? [{ value: 1, card: p.card, description: p.description }] : p.choices ?? [];
    if (idle) {
      // A native Link material toggle does not repeat the summon target.
      const extra = choices.filter(o => o.label === '特殊召唤' && o.card?.location === 64);
      if (extra.length === 1 && extra[0].card!.code === goddess)
        this.pending = { code: goddess, turn: state.turn, start: history.length };
    }
    const offers = choices.filter(o => o.card?.controller === 0 && effects.has(o.card.code) && !options.reservedEffects?.has(o.card.code) &&
      (!idle || o.label === '发动'));
    if (!offers.length || choices.some(o => o.card?.forced)) return;
    const cards = state.cards.map(detail);
    const { chain, source } = nativeWindow(history);
    const blocked = new Set<Choice>();
    const single = choices.filter(o => o.card).length === 1;
    for (const o of offers) {
      const c = publicSelectionDetails(detail(o.card!), cards), code = c.code;
      const desc = Number(o.descriptionId ?? o.description ?? c.description ?? 0);
      const effect = desc >>> 4 === code ? desc & 15 : undefined;
      const viable = () => cards.some(x => targetValue(code, x, cards, chain) > 0);
      let use: boolean | undefined;
      if (code === droplet) {
        if (single) this.pending = { code, turn: state.turn, start: history.length };
        continue;
      }
      if (code === avramax && c.location === 16) use = viable();
      else if (c.location !== 4) continue;
      else if (effectDisabled(c)) use = false;
      // Older trigger packets can use Stringid 0. Banish is the only offered effect.
      else if (code === angel) use = viable();
      else if (code === unicorn && (yn || effect === 0) && !viable()) use = false;
      else if (code === avramax && state.phase >= 32 && state.phase <= 64) use = true;
      else if (code === accesscode) {
        if (!idle && effect !== 1) {
          // A sparse snapshot needs the specialist's printed Link values and activation intent.
          if (cards.some(x => [16, 32].includes(x.location) && x.link)) use = true;
        }
        else {
          const paid = accesscodeAttributes(history, cards);
          const otherLink = cards.some(x => !x.controller && !same(x, c) && (face(x) || x.location === 16) &&
            (x.link || x.type && x.type & 0x4000000) && !((x.attribute ?? 0) & paid));
          if (!viable()) use = false;
          else if (!otherLink) {
            use = !((c.attribute ?? 32) & paid) && accesscodeLethal(state, cards, c, chain, options, history);
            if (use) {
              this.pending = { code, turn: state.turn, start: history.length };
              return { code, answer: { value: o.value }, reason: 'Accesscode self-banish opens direct lethal' };
            }
          }
        }
      } else if (code === goddess) {
        if (effect === 1) {
          // The core offers this specific response only after checking the
          // opponent's grave summon operation. Self-revival has no target packet.
          if (source) use = p.opcode === 16 && source.owner === 1 && !source.disabled &&
            !publicActivationNegationProtected(source, { cards }) && !publicProtocolProtection(source, { cards });
        } else if (yn || effect === 0) {
          use = cards.some(x => x.controller === 1 && face(x) && (!x.type || x.type & 32) &&
            !effectDisabled(x) && !unaffected(x, false));
        }
      } else if (code === baronne && idle && effect !== 1 && effect !== 2 && !viable()) use = false;
      else if (negates.has(code) && !idle && effect === 0) use = negateOffer(c, source, cards, chain);
      if (use === false) blocked.add(o);
      else if (single) {
        if (removal.has(code)) this.pending = { code, turn: state.turn, start: history.length };
        if (use) return { code, answer: { value: o.value }, reason: 'Live Extra Deck effect' };
      }
    }
    if (!blocked.size) return;
    const remaining = choices.filter(o => !blocked.has(o));
    if (!idle && !remaining.some(o => o.card))
      return { code: 0, answer: { value: yn ? 0 : -1 }, reason: 'No effective target or live interruption' };
    if (idle && remaining.length === 1 && remaining[0].label === '结束回合')
      return { code: 0, answer: { value: remaining[0].value }, reason: 'No productive ignition effect' };
    // This is the private artwork view, with the original wire values intact.
    if (remaining.length) p.choices = remaining;
  }

  private selection(state: Board, p: Prompt, history: readonly NativeRecord[], options: SharedDecisionOptions, previous?: number): Decision | undefined {
    if (!p.cards?.length && !p.finishable) return;
    const { chain, source, hint } = nativeWindow(history);
    const h = Number(p.hint || hint);
    const entering = h === 504 ? activatingSpell(history) : undefined;
    const code = p.code || entering || (source?.owner === 0 ? source.card : previous);
    const forcedLoss = h === 503 && source?.owner === 1 && source.card === evenly;
    if (!forcedLoss && (!code || !effects.has(code) || options.reservedEffects?.has(code))) return;
    const cards = state.cards.map(detail), pool = (p.cards ?? []).map(c => publicSelectionDetails(detail(c), cards));
    const ranked = (score: (c: Card) => number) => pool.map((c, i) => ({ c, i, score: score(c) }))
      .sort((a, b) => b.score - a.score);
    const answer = (indices: number[], reason: string): Decision =>
      ({ code: pool[indices[0]].code, answer: { indices }, reason });
    const n = p.min ?? 1;
    if ((forcedLoss || code === droplet && h === 504) && p.opcode === 15 && n >= 1 && n < pool.length &&
        pool.every(c => c.controller === 0 && [2, 4, 8].includes(c.location)) && (!forcedLoss || pool.some(protectedMonster))) {
      const order = ranked(c => -costValue(c));
      if (forcedLoss && pool.every(c => c.location === 4) && order[n].score < order[n - 1].score)
        return answer(order.slice(0, n).map(x => x.i), 'Preserve live monsters when paying a cost');
      if (!forcedLoss) {
        // Droplet's maximum is the opposing effect monster count. It is not
        // a request to pay for every body, or to spend an active interruption.
        const safe = order.filter(x => !protectedMonster(x.c) && !options.protectedCards?.has(x.c.code));
        const monster = dropletMonsterCost(safe, cards, effectsThisTurn(history).enemyUsed);
        if (monster) safe.unshift(...safe.splice(safe.indexOf(monster), 1));
        if (!monster && !pool.some(protectedMonster)) return;
        if (safe.length >= n) {
          const useful = cards.filter(c => !effectDisabled(c) && !unaffected(c, false) &&
            publicNegationTargetValue(c, { cards, chains: chain, targeted: false }) >= 60).length;
          const cheap = safe.filter(x => x.score >= -100).length;
          const count = Math.max(n, Math.min(p.max ?? n, useful, cheap));
          return answer(safe.slice(0, count).map(x => x.i), 'Pay Droplet with spare cards');
        }
      }
    }
    if (code === goddess && (h === 533 || !h && previous === goddess) && p.opcode === 26 &&
        pool.every(c => c.location === 4)) {
      const chosen = p.selected ?? [];
      if (p.finishable && chosen.length >= 4)
        return { code, answer: { cancel: true }, reason: 'Goddess Link materials complete' };
      const plan = goddessMaterials(cards, chosen);
      if (plan) {
        // Do not feed a second opposing monster, or a live friendly boss on later toggles.
        const next = plan.filter(c => !chosen.some(x => same(x, c))).sort((a, b) => b.controller - a.controller);
        for (const c of next) {
          const i = pool.findIndex(x => same(c, x));
          if (i < 0) continue;
          this.pending = { code, turn: state.turn, start: history.length };
          return answer([i], 'Goddess Link material');
        }
      }
    }
    if (p.opcode !== 15 || n !== 1 || !code || !pool.length) return;
    if (code === accesscode) {
      if (h === 551 && pool.every(c => [16, 32].includes(c.location)) && pool.every(c => c.link))
        return answer([ranked(c => c.link!)[0].i], 'Accesscode highest Link material');
      if (h === 503 && pool.every(c => !c.controller && [4, 16].includes(c.location))) {
        const spare = ranked(c => options.protectedCards?.has(c.code) ? -Infinity :
          c.location === 16 ? 100 - (c.link ?? 0) : c.code === accesscode ? -1 : 0)[0];
        if (spare.score >= 0) return answer([spare.i], 'Accesscode spare Link cost');
        if (spare.c.code === accesscode && accesscodeLethal(state, cards, spare.c, chain, options, history))
          return answer([spare.i], 'Accesscode self-banish for lethal');
      }
      if (h === 502 && !cards.some(c => !c.controller && face(c) && c.code === code)) {
        const blocker = pool.findIndex(c => c.location === 4 && targetValue(code, c, cards, chain) > 0);
        if (blocker >= 0) return answer([blocker], 'Clear the blocker after Accesscode cost');
      }
    }
    if (!(h === 503 && code === angel || h === 507 && code === avramax ||
        h === 502 && (code === baronne || code === accesscode)) ||
        pool.some(c => c.location !== 4 && c.location !== 8)) return;
    const targets = ranked(c => targetValue(code, c, cards, chain));
    if (targets[0].score > 0 && (code !== accesscode || targets.some(x => x.score <= 0)))
      return answer([targets[0].i], 'Remove an eligible opposing card');
  }
}
