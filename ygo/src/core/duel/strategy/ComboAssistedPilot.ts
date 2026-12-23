import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import type { ComboCard, ComboFrame, ComboModule, ComboScheduling } from './ComboModuleContracts.ts';
import { ComboModuleCoordinator } from './ComboModuleCoordinator.ts';
import { comboPublicOpponentHandCount } from './ComboModuleNativeAdapter.ts';
import { comboDeckGaps } from './ComboModuleRules.ts';
import { ComboCorpusPlanner } from './ComboCorpusPlanner.ts';
import type { ComboRouteLibrary, ComboRouteRow } from './ComboRouteLibrary.ts';
import { SharedDefaultPilot } from './SharedDefaultPilot.ts';
import { utilityPlans, utilitySelection, type UtilityFrame, type UtilityPlan } from './SharedUtilityPolicy.ts';
import type { PublicEffect } from './SharedPublicEffects.ts';

export interface ComboDeckPack {
  modules: ComboModule[];
  planningRows: ComboRouteRow[];
  associatedRoutes: number[];
  eligibleModules: number;
}

export interface ComboAssistedOptions {
  modules: readonly ComboModule[];
  planningRows?: readonly ComboRouteRow[];
  includePrimitives?: boolean;
  allowUtilityInterceptions?: boolean;
  fallback?: SharedDefaultPilot;
}

const SELECTION_OPCODES = new Set([13, 14, 15, 18, 19, 20, 22, 23, 24, 25, 26, 140, 141, 142, 143]);

/** Filter an in-memory module list down to capabilities usable by this exact YDK
 * multiset (plus their explicit recovery dependency closure). */
export function filterDeckComboModules(
  deck: { main: readonly number[]; extra: readonly number[] },
  modules: readonly ComboModule[],
  options: { includePrimitives?: boolean } = {},
): ComboModule[] {
  const normalized = artworkDeck({ main: [...deck.main], extra: [...deck.extra] });
  const compatible = modules.filter(
    m =>
      (options.includePrimitives || (!m.id.startsWith('common.normal.') && !m.id.startsWith('common.set.'))) &&
      !comboDeckGaps(m, normalized).length,
  );
  if (!compatible.length) return [];
  const byId = new Map(modules.map(m => [m.id, m]));
  const ids = new Set(compatible.map(m => m.id));
  for (const id of ids) {
    const mod = byId.get(id);
    if (!mod) continue;
    for (const targets of Object.values(mod.recovery ?? {})) {
      for (const next of targets ?? []) {
        if (byId.has(next)) ids.add(next);
      }
    }
  }
  return structuredClone(modules.filter(m => ids.has(m.id)));
}

/** Load only the combo capabilities relevant to a specific deck from a
 * ComboRouteLibrary instance without statically bundling the full corpus. */
export async function loadComboDeckPack(
  deck: { main: readonly number[]; extra: readonly number[] },
  library: ComboRouteLibrary,
  options: { includePrimitives?: boolean } = {},
): Promise<ComboDeckPack> {
  const normalized = artworkDeck({ main: [...deck.main], extra: [...deck.extra] });
  const matched = await library.modulesForDeck(normalized, { includePrimitives: options.includePrimitives });
  const routeSet = new Set(matched.associatedRoutes);
  const planningRows = library.planningRows().filter(row => routeSet.has(row.id));
  return {
    modules: matched.modules,
    planningRows,
    associatedRoutes: matched.associatedRoutes,
    eligibleModules: matched.eligibleModules,
  };
}

function sanitizeCardsForCombo(cards: readonly ComboCard[]): ComboCard[] {
  const ownDeck = cards
    .filter(c => c.controller === 0 && c.location === 1)
    .sort((a, b) => a.code - b.code)
    .map((c, i) => ({ ...c, sequence: i }));
  const publicCards = cards.filter(
    c => c.location !== 1 && (c.controller === 0 || (![2, 64].includes(c.location) && !!((c.position ?? 0) & 5))),
  );
  return [...ownDeck, ...publicCards];
}

function pickBattleAction(state: any, p: any): { answer: any; reason: string } | undefined {
  const choices: any[] = p.choices ?? [];
  const attacks = choices.filter(c => c.label === '攻击' && c.card);
  const enemyMonsters = (state.cards ?? []).filter((c: any) => c.controller === 1 && c.location === 4);

  if (attacks.length) {
    const ranked = attacks
      .map(choice => {
        const own = (state.cards ?? []).find(
          (c: any) => c.controller === 0 && c.location === 4 && c.sequence === choice.card.sequence && c.code === choice.card.code,
        );
        const atk = own?.attack ?? choice.card.attack ?? 0;
        let score = -1;
        if (!enemyMonsters.length) {
          score = atk > 0 ? 10000 + atk : -1;
        } else {
          const canBeat = enemyMonsters.some((e: any) => {
            const faceUp = !!((e.position ?? 0) & 5);
            const isAtk = !!((e.position ?? 0) & 3);
            if (!faceUp) return atk >= 1500;
            if (isAtk) return atk >= (e.attack ?? 0);
            return atk > (e.defense ?? 0);
          });
          if (canBeat) score = 5000 + atk;
        }
        return { choice, score };
      })
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score);

    if (ranked.length) {
      return { answer: { value: ranked[0].choice.value }, reason: 'battle-fallback: favorable attack' };
    }
  }

  const nextPhase =
    choices.find(c => c.label === '进入主要阶段 2') ??
    choices.find(c => c.label === '结束回合');
  if (nextPhase) {
    return { answer: { value: nextPhase.value }, reason: `battle-fallback: ${nextPhase.label}` };
  }
  return undefined;
}

function cardSumLevels(param: number | undefined): number[] {
  const raw = param ?? 0;
  const lo = raw & 0xffff;
  const hi = (raw >>> 16) & 0xffff;
  return hi > 0 && hi !== lo ? [lo, hi] : [lo];
}

function solveSumSelection(p: any): number[] | undefined {
  const cards: any[] = p.cards ?? [];
  const mandatory: any[] = p.mandatory ?? [];
  const target: number = p.target ?? 0;
  const mode: number = p.mode ?? 0;
  const minCount: number = p.min ?? 1;
  const maxCount: number = Math.min(p.max ?? cards.length, cards.length);

  // Possible base sums from mandatory cards
  let baseSums = [0];
  for (const m of mandatory) {
    const lvls = cardSumLevels(m.parameter);
    const next = new Set<number>();
    for (const s of baseSums) for (const l of lvls) next.add(s + l);
    baseSums = [...next];
  }

  const chosen: number[] = [];
  const dfs = (idx: number, sums: number[]): number[] | undefined => {
    if (chosen.length >= minCount) {
      const ok = mode === 0 ? sums.includes(target) : sums.some(s => s >= target);
      if (ok) return [...chosen];
    }
    if (chosen.length >= maxCount || idx >= cards.length) return undefined;
    const lvls = cardSumLevels(cards[idx].parameter);
    const withSums = new Set<number>();
    for (const s of sums) for (const l of lvls) {
      const ns = s + l;
      if (mode !== 0 || ns <= target) withSums.add(ns);
    }
    if (withSums.size) {
      chosen.push(idx);
      const hit = dfs(idx + 1, [...withSums]);
      if (hit) return hit;
      chosen.pop();
    }
    return dfs(idx + 1, sums);
  };
  return dfs(0, baseSums);
}

function solveTributeSelection(p: any): number[] | undefined {
  const cards: any[] = p.cards ?? [];
  const minTribute: number = p.min ?? 1;
  const maxTribute: number = p.max ?? minTribute;
  const chosen: number[] = [];
  const dfs = (idx: number, sum: number): number[] | undefined => {
    if (sum >= minTribute && sum <= maxTribute && chosen.length > 0) return [...chosen];
    if (idx >= cards.length || sum >= maxTribute) return undefined;
    const w = Math.max(1, (cards[idx].tribute ?? 1) & 0xffff);
    if (sum + w <= maxTribute) {
      chosen.push(idx);
      const hit = dfs(idx + 1, sum + w);
      if (hit) return hit;
      chosen.pop();
    }
    return dfs(idx + 1, sum);
  };
  return dfs(0, 0);
}

function genericUncoveredFallback(p: any): { answer: any; reason: string } | undefined {
  if (p.opcode === 23) {
    const indices = solveSumSelection(p);
    if (indices) return { answer: { indices }, reason: 'fallback: legal sum-level material selection' };
    if (p.cancelable) return { answer: { cancel: true }, reason: 'fallback: cancel unsatisfied sum selection' };
  }
  if (p.opcode === 20) {
    const indices = solveTributeSelection(p);
    if (indices) return { answer: { indices }, reason: 'fallback: legal tribute selection' };
    if (p.cancelable) return { answer: { cancel: true }, reason: 'fallback: cancel unsatisfied tribute selection' };
  }
  if ([18, 24].includes(p.opcode) && Array.isArray(p.places)) {
    const need = Math.max(1, p.count ?? 1);
    const sorted = p.places
      .map((c: any, i: number) => ({ c, i }))
      .sort(
        (a: any, b: any) =>
          (a.c.controller === 0 ? 0 : 1) - (b.c.controller === 0 ? 0 : 1) || a.c.sequence - b.c.sequence,
      );
    if (sorted.length >= need) {
      return {
        answer: { indices: sorted.slice(0, need).map((x: any) => x.i) },
        reason: 'fallback: legal placement including opponent zone',
      };
    }
  }
  if (p.opcode === 22 && Array.isArray(p.cards)) {
    let rem = p.count ?? 0;
    const counts = p.cards.map((c: any) => {
      const take = Math.min(rem, c.available ?? 0);
      rem -= take;
      return take;
    });
    if (rem === 0) return { answer: { counts }, reason: 'fallback: legal counter allocation' };
  }
  if (p.kind === 'bits' && Array.isArray(p.choices) && p.choices.length >= (p.count ?? 1)) {
    return {
      answer: { indices: Array.from({ length: p.count ?? 1 }, (_, i) => i) },
      reason: 'fallback: legal bit-flag selection',
    };
  }
  if (p.kind === 'choice' && ![10, 11, 16].includes(p.opcode) && Array.isArray(p.choices) && p.choices.length > 0) {
    return { answer: { value: p.choices[0].value }, reason: 'fallback: legal choice selection' };
  }
  return undefined;
}

function shouldEnterBattlePhase(state: any, p: any): boolean {
  if ((state.turn ?? 1) <= 1) return false;
  const hasBattle = (p.choices ?? []).some((c: any) => c.label === '进入战斗阶段');
  if (!hasBattle) return false;
  const ownAttackers = (state.cards ?? []).filter(
    (c: any) => c.controller === 0 && c.location === 4 && !!((c.position ?? 0) & 1) && (c.attack ?? 0) > 0,
  );
  if (!ownAttackers.length) return false;
  const maxOwnAtk = Math.max(...ownAttackers.map((c: any) => c.attack ?? 0));
  const enemyMonsters = (state.cards ?? []).filter((c: any) => c.controller === 1 && c.location === 4);
  if (!enemyMonsters.length) return true;
  return enemyMonsters.some((e: any) => {
    const faceUp = !!((e.position ?? 0) & 5);
    const isAtk = !!((e.position ?? 0) & 3);
    if (!faceUp) return maxOwnAtk >= 1500;
    if (isAtk) return maxOwnAtk >= (e.attack ?? 0);
    return maxOwnAtk > (e.defense ?? 0);
  });
}

/**
 * Generic hybrid pilot for decks without a dedicated bespoke *Pilot.ts.
 *
 * Layered decision order:
 * 1. Sync public messages into ComboModuleCoordinator every frame.
 * 2. Protect active Combo construction/resolution selection windows.
 * 3. Shared hand-trap / named-counter interceptions (SharedUtilityPolicy).
 * 4. Native-verified Combo Library execution (ComboModuleCoordinator + ComboCorpusPlanner).
 * 5. Safe battle-phase heuristics & SharedDefaultPilot fallback for uncovered windows.
 */
export class ComboAssistedPilot {
  program: null = null;
  remaining: number[] = [];
  stopped = false;
  readonly deck: { main: number[]; extra: number[] };
  readonly modules: ComboModule[];
  trace: any[] = [];

  private coordinator: ComboModuleCoordinator;
  private planner?: ComboCorpusPlanner;
  private fallback: SharedDefaultPilot;
  private allowUtilityInterceptions: boolean;

  private turn = -1;
  private cursor = 0;
  private normalAvailable = true;
  private used = new Set<string>();
  private locks = new Set<string>();
  private chains: PublicEffect[] = [];
  private resolving: number | undefined;
  private negated = new Set<number>();
  private drawLocked = false;
  private activeUtility?: UtilityPlan;
  private utilitySelectorIndex = 0;
  private comboCount = 0;
  private utilityCount = 0;
  private battleCount = 0;
  private fallbackCount = 0;

  constructor(deck: { main: number[]; extra: number[] }, options: ComboAssistedOptions) {
    this.deck = artworkDeck(deck);
    this.modules = filterDeckComboModules(this.deck, options.modules, {
      includePrimitives: options.includePrimitives,
    });
    this.allowUtilityInterceptions = options.allowUtilityInterceptions ?? true;
    this.fallback = options.fallback ?? new SharedDefaultPilot(this.deck);

    if (options.planningRows?.length && this.modules.length) {
      this.planner = new ComboCorpusPlanner(options.planningRows, this.modules);
    }
    const scheduling: ComboScheduling | undefined = this.planner
      ? {
          score: (m, f) => this.planner!.score(m, f),
          selected: (m, f) => this.planner!.selected(m, f),
        }
      : undefined;
    this.coordinator = new ComboModuleCoordinator(this.deck, this.modules, scheduling);
  }

  pause(reason: string) {
    this.stopped = true;
    this.coordinator.executor.pause(reason);
    this.fallback.pause(reason);
    this.pushTrace({ event: 'aborted', reason, origin: 'combo-assisted-pilot' });
  }

  inheritDuelRestrictions(info: unknown) {
    this.fallback.inheritDuelRestrictions(info);
  }

  status() {
    return {
      program: null,
      stopped: this.stopped,
      remaining: [],
      usedEffects: [...this.used],
      trace: this.trace,
      origin: 'combo-assisted-pilot' as const,
      moduleCount: this.modules.length,
      counts: {
        combo: this.comboCount,
        utility: this.utilityCount,
        battle: this.battleCount,
        fallback: this.fallbackCount,
      },
      coordinator: this.coordinator.executor.status(),
      ...(this.planner ? { planner: this.planner.status() } : {}),
    };
  }

  private pushTrace(entry: Record<string, unknown>) {
    this.trace.push(entry);
    if (this.trace.length > 256) this.trace.shift();
  }

  private observeMessages(state: any, messages: readonly { opcode: number; raw: string; index?: number }[]) {
    if (this.turn !== state.turn) {
      this.turn = state.turn;
      this.normalAvailable = true;
      this.used.clear();
      this.locks.clear();
      this.drawLocked = false;
      this.activeUtility = undefined;
      this.utilitySelectorIndex = 0;
    }
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], (x: string) => parseInt(x, 16));
      const v = new DataView(b.buffer);
      // MSG_SUMMONING (60) / MSG_SUMMONED (61): track normal summon consumption for player 0
      if (m.opcode === 60 && b.length >= 6 && b[5] === 0 && state.turnPlayer === 0) {
        this.normalAvailable = false;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff;
        const description = v.getUint32(12, true);
        this.chains[b[16] - 1] = {
          card,
          description,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          effect: description >= card * 16 && description < card * 16 + 16 ? description - card * 16 : 0,
          key: String(m.index ?? this.cursor),
        };
      }
      if (m.opcode === 72 && b.length >= 2) this.resolving = b[1] - 1;
      if ((m.opcode === 75 || m.opcode === 76) && b.length >= 2) this.negated.add(b[1] - 1);
      if (m.opcode === 73 && this.resolving !== undefined) {
        if (this.chains[this.resolving]?.card === 94145021 && !this.negated.has(this.resolving)) {
          this.drawLocked = true;
        }
      }
      if (m.opcode === 74) {
        this.chains = [];
        this.activeUtility = undefined;
        this.utilitySelectorIndex = 0;
        this.negated.clear();
        this.resolving = undefined;
      }
    }
    this.cursor = messages.length;
  }

  private buildComboFrame(state: any, prompt: any | null): Omit<ComboFrame, 'settled'> {
    const cards = (state.cards ?? []) as ComboCard[];
    // If the core explicitly offers a Normal Summon in Main Phase (e.g. Double Summon),
    // reflect that fresh native opportunity; otherwise rely on observed consumption.
    const normalOffered =
      prompt?.opcode === 11 &&
      Array.isArray(prompt.choices) &&
      prompt.choices.some((c: any) => c.label === '通常召唤');
    const normalAvailable = this.normalAvailable || normalOffered;

    return {
      turn: state.turn,
      turnPlayer: state.turnPlayer,
      phase: state.phase,
      lp: state.lp,
      cards: sanitizeCardsForCombo(cards),
      prompt,
      normalAvailable,
      used: this.used,
      locks: this.locks,
      opponentHandCount: comboPublicOpponentHandCount(cards),
    };
  }

  answer(state: any, messages: any[]): { answer: any; reason: string } | undefined {
    state = artworkView(state);
    messages = artworkMessages(messages);
    if (this.stopped) return;

    this.observeMessages(state, messages);

    const p = state.prompt;
    const coordinatorStopped = this.coordinator.executor.status().stopped;

    // Always observe public messages in coordinator even when prompt belongs to opponent
    // or is null, so chain resolutions and card movements never drift.
    if (!coordinatorStopped && (!p || p.player !== 0)) {
      this.coordinator.answer(this.buildComboFrame(state, null), messages);
    }

    if (!p || p.player !== 0) return;
    if (p.retry) {
      this.pause('native-retry');
      return;
    }

    const emit = (
      answer: any,
      reason: string,
      origin: 'combo-library' | 'shared-utility' | 'battle-fallback' | 'default-fallback',
      extra: Record<string, unknown> = {},
    ) => {
      if (origin === 'combo-library') this.comboCount++;
      else if (origin === 'shared-utility') this.utilityCount++;
      else if (origin === 'battle-fallback') this.battleCount++;
      else this.fallbackCount++;
      this.pushTrace({ event: 'decision', prompt: p.id, opcode: p.opcode, origin, reason, answer, ...extra });
      return { answer, reason };
    };

    const coordStatus = this.coordinator.executor.status();
    const hasPendingCombo =
      !coordStatus.stopped &&
      (this.coordinator.executor.pendingPrompts().length > 0 || coordStatus.module !== null);

    // 1. Protect active combo selection windows (costs, targets, materials, zones, order)
    if (hasPendingCombo && SELECTION_OPCODES.has(p.opcode)) {
      const decision = this.coordinator.answer(this.buildComboFrame(state, p), messages);
      if (decision) {
        return emit(
          decision.answer,
          `combo:${decision.module}:${decision.step}:${decision.reason}`,
          'combo-library',
          { module: decision.module, step: decision.step, routeId: decision.source.routeId ?? null },
        );
      }
    }

    // 2. Shared utility interceptions (hand traps / Called by / Crossout)
    const utilityFrame: UtilityFrame = {
      ...state,
      used: this.used,
      chains: this.chains.filter(Boolean),
      lp: state.lp ?? [8000, 8000],
    };

    if (this.allowUtilityInterceptions && this.activeUtility && [14, 15].includes(p.opcode)) {
      const selected = utilitySelection(p, this.activeUtility.selectors[this.utilitySelectorIndex], utilityFrame, {
        drawLocked: this.drawLocked,
      });
      if (selected) {
        if (selected.advance) this.utilitySelectorIndex++;
        return emit(selected.answer, 'shared-utility: selector', 'shared-utility');
      }
    }

    const topChain = utilityFrame.chains.at(-1);
    const inOpponentWindow = state.turnPlayer === 1 || topChain?.owner === 1;
    if (this.allowUtilityInterceptions && inOpponentWindow && [12, 16].includes(p.opcode)) {
      for (const plan of utilityPlans(utilityFrame, { drawLocked: this.drawLocked })) {
        const match = (c: any) => c?.controller === 0 && c.code === plan.card && c.location === plan.location;
        const option =
          p.opcode === 12 && match(p.card)
            ? { value: 1 }
            : p.choices?.find((c: any) => match(c.card) && ['发动', '连锁发动'].includes(c.label));
        if (!option) continue;
        this.activeUtility = plan;
        this.utilitySelectorIndex = 0;
        this.used.add(`${plan.card}:${plan.effect}`);
        return emit({ value: option.value }, `shared-utility: ${plan.reason}`, 'shared-utility', {
          card: plan.card,
        });
      }
    }

    // 3. Combo Library execution (Main Phase starters, continuations, coordinated triggers, battle finishers)
    if (!coordinatorStopped && this.modules.length) {
      const decision = this.coordinator.answer(this.buildComboFrame(state, p), messages);
      if (decision) {
        return emit(
          decision.answer,
          `combo:${decision.module}:${decision.step}:${decision.reason}`,
          'combo-library',
          { module: decision.module, step: decision.step, routeId: decision.source.routeId ?? null },
        );
      }
    }

    // 4. Prevent wasting hand traps / quick effects in unowned optional chain windows
    if (p.opcode === 16 && !p.forced) {
      const cancel = p.choices?.find((c: any) => c.value === -1);
      if (cancel) {
        return emit({ value: cancel.value }, 'combo-assisted: pass unowned chain window', 'default-fallback');
      }
    }

    // 5. Battle phase basic combat (SharedDefaultPilot does not handle opcode 10)
    if (p.opcode === 10) {
      const battle = pickBattleAction(state, p);
      if (battle) return emit(battle.answer, battle.reason, 'battle-fallback');
    }

    // 6. Delegate remaining uncovered windows to SharedDefaultPilot
    const fb = this.fallback.answer(state, messages);
    if (fb) {
      return emit(fb.answer, `fallback:${fb.reason}`, 'default-fallback');
    }

    // 6b. Handle remaining native selection opcodes not covered by SharedDefaultPilot (20/22/23/14/bits)
    const genericFb = genericUncoveredFallback(p);
    if (genericFb) {
      return emit(genericFb.answer, genericFb.reason, 'default-fallback');
    }

    // 7. Main Phase idle termination: enter Battle Phase if favorable, else End Turn
    if (p.opcode === 11) {
      if (shouldEnterBattlePhase(state, p)) {
        const bp = p.choices?.find((c: any) => c.label === '进入战斗阶段');
        if (bp) return emit({ value: bp.value }, 'battle-fallback: enter battle phase', 'battle-fallback');
      }
      const end = p.choices?.find((c: any) => c.label === '结束回合');
      if (end) return emit({ value: end.value }, 'fallback: end turn after idle main phase', 'default-fallback');
    }

    return undefined;
  }
}
