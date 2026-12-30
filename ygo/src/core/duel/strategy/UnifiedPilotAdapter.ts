import type { NativeAnswer, NativeState } from '../NativeDuelClient.ts';
import type { BossRuntimeHooks } from './BossPilotContract.ts';
import { artworkCode } from './SharedArtwork.ts';
import { NativeHistoryCursor, SharedDuelState, fieldSlot, type DuelLink } from './SharedDuelState.ts';
import { fairMessages, fairPrompt, fairState } from './SharedFairInfo.ts';
import { isValidNativeMessage } from './SharedPilotGuardrails.ts';
import { calledRevivalTargetInstance, NAMED_COUNTERS } from './SharedUtilityPolicy.ts';

export interface UnifiedDeckPilot {
  readonly pilotId: string;
  readonly tier: 'specialist' | 'combo' | 'default';
  readonly seat: 0 | 1;
  readonly raw: unknown;
  readonly bossHooks?: BossRuntimeHooks;
  /** Accepts the next batch of native messages in wire order. */
  observe(messages: readonly unknown[]): void;
  answer(state: unknown, prompt: unknown): unknown;
}

export interface PilotCore {
  readonly bossHooks?: BossRuntimeHooks;
  answer(state: unknown, prompt: unknown, duel?: SharedDuelState): unknown;
}

export interface UnifiedPilotAdapterOptions {
  pilotId: string;
  tier: UnifiedDeckPilot['tier'];
  seat?: UnifiedDeckPilot['seat'];
  /** Message observers receive each batch. History-based pilots process it in answer(). */
  forwardObservations?: boolean;
  /** Optional fallback pilot when the specialist returns undefined, throws, or yields an invalid response. */
  fallback?: PilotCore;
  /** When true (and fallback is provided), catch specialist exceptions and degrade to fallback instead of aborting the duel. */
  catchFallbackErrors?: boolean;
  /** Optional protocol validator (e.g. responseBytes) to detect malformed specialist responses and degrade to fallback. */
  validateAnswer?: (prompt: any, answer: any) => void;
}

// MDPro3 GPS4 offsets include the opcode byte. Candidate indices and response
// values are independent of the perspective and retain their native encoding.
const wireControllers: Readonly<Record<number, readonly number[]>> = {
  2: [2], // HINT
  5: [1], // WIN
  30: [1], 31: [1], 32: [1], 33: [1], 34: [1], 35: [1], 38: [1], 39: [1],
  40: [1], 42: [1], // NEW_TURN, CONFIRM_EXTRATOP
  53: [5], 54: [5], 55: [5, 13], // POS_CHANGE, SET, SWAP (MOVE 50 handled conditionally below)
  60: [5], 62: [5], 64: [5], // SUMMONING, SPSUMMONING, FLIPSUMMONING
  70: [5, 9], // CHAINING: original card address and triggering player
  80: [1], 81: [1], 90: [1], 91: [1], 92: [1],
  93: [1, 5], 94: [1], 95: [1], 96: [1, 5], 97: [1, 5], // Equip and target relations
  100: [1], 101: [3], 102: [3],
  110: [1], 111: [1], // ATTACK, BATTLE (defender controller flipped only when defender location !== 0)
  120: [1], 130: [1], 131: [1], 160: [1], 165: [1],
};

function flipWireControllers(opcode: number, raw: string): string {
  if (!isValidNativeMessage({ opcode, raw })) return raw;
  const flipAt = (offset: number) => {
    const start = offset * 2;
    const controller = raw.slice(start, start + 2);
    if (controller === '00' || controller === '01') {
      raw = raw.slice(0, start) + (controller === '00' ? '01' : '00') + raw.slice(start + 2);
    }
  };
  for (const offset of wireControllers[opcode] ?? []) flipAt(offset);
  if (opcode === 30 || opcode === 31 || opcode === 42) {
    const extended = opcode === 31 && raw.length / 2 !== 3 + parseInt(raw.slice(4, 6), 16) * 7;
    for (let offset = extended ? 8 : 7; offset + 2 < raw.length / 2; offset += 7) flipAt(offset);
  } else if (opcode === 80 || opcode === 81 || opcode === 83) {
    for (let offset = opcode === 83 ? 2 : 3; offset + 3 < raw.length / 2; offset += 4) flipAt(offset);
  } else if (opcode === 36) {
    // SHUFFLE_SET_CARD has two lists of GPS4 addresses after location and count.
    for (let offset = 3; offset + 3 < raw.length / 2; offset += 4) {
      if (raw.slice(offset * 2, offset * 2 + 8) !== '00000000') flipAt(offset);
    }
  } else if (opcode === 50 && raw.length >= 26) {
    if (raw.slice(12, 14) !== '00') flipAt(5);
    if (raw.slice(20, 22) !== '00') flipAt(9);
  } else if (opcode === 56 && raw.length === 10) {
    // FIELD_DISABLED stores one 16-bit zone mask per player.
    raw = raw.slice(0, 2) + raw.slice(6, 10) + raw.slice(2, 6);
  } else if (opcode === 110 && raw.length >= 14) {
    if (raw.slice(12, 14) !== '00') flipAt(5);
  } else if (opcode === 111 && raw.length >= 32) {
    if (raw.slice(30, 32) !== '00') flipAt(14);
  } else if (opcode === 133 && raw.length === 4) {
    const hands = parseInt(raw.slice(2), 16);
    const swapped = (hands & 0xf0) | ((hands & 3) << 2) | ((hands & 12) >> 2);
    raw = raw.slice(0, 2) + swapped.toString(16).padStart(2, '0');
  }
  return raw;
}

function flipFields<T>(value: T, isState = false): T {
  if (Array.isArray(value)) return value.map(item => flipFields(item)) as T;
  if (!value || typeof value !== 'object') return value;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;

  const { opcode } = value as { opcode?: number };
  const flipped = Object.fromEntries(Object.entries(value).map(([key, item]) => {
    if (isState && key === 'omniscient') {
      // Omniscient view is already structured from the Boss pilot's perspective (opponent hand/set cards).
      return [key, item];
    }
    if (['player', 'controller', 'turnPlayer', 'owner', 'prevController', 'newController'].includes(key) &&
      (item === 0 || item === 1)) {
      return [key, 1 - item];
    }
    if (key === 'raw' && typeof item === 'string' && typeof opcode === 'number') {
      return [key, flipWireControllers(opcode, item)];
    }
    if (isState && (key === 'lp' || key === 'counts') && Array.isArray(item) && item.length === 2) {
      return [key, [flipFields(item[1]), flipFields(item[0])]];
    }
    return [key, flipFields(item)];
  }));
  return (prototype === null ? Object.setPrototypeOf(flipped, null) : flipped) as T;
}

export function flipPerspectiveState<T>(state: T): T {
  return flipFields(state, true);
}

export function flipPerspectivePrompt<T>(prompt: T): T {
  return flipFields(prompt);
}

export function flipPerspectiveMessages<T>(messages: readonly T[]): readonly T[] {
  return flipFields(messages);
}

export class UnifiedPilotAdapter implements UnifiedDeckPilot {
  readonly pilotId: string;
  readonly tier: UnifiedDeckPilot['tier'];
  readonly seat: UnifiedDeckPilot['seat'];
  readonly raw: PilotCore;
  readonly bossHooks?: BossRuntimeHooks;
  private readonly forwardObservations: boolean;
  private readonly fallback?: PilotCore;
  private readonly catchFallbackErrors: boolean;
  private readonly validateAnswer?: (prompt: any, answer: any) => void;
  private history: unknown[] = [];
  private readonly cursor = new NativeHistoryCursor();
  private readonly duel = new SharedDuelState();
  private calledTarget?: { link: DuelLink; target: NonNullable<ReturnType<typeof calledRevivalTargetInstance>> };

  constructor(raw: PilotCore, options: UnifiedPilotAdapterOptions) {
    this.raw = raw;
    this.bossHooks = raw.bossHooks;
    this.pilotId = options.pilotId;
    this.tier = options.tier;
    this.seat = options.seat ?? 0;
    this.forwardObservations = options.forwardObservations ?? true;
    this.fallback = options.fallback;
    this.catchFallbackErrors = options.catchFallbackErrors ?? false;
    this.validateAnswer = options.validateAnswer;
  }

  private projectBatch(messages: readonly unknown[]) {
    const batch = this.seat === 1 ? flipPerspectiveMessages(messages) : messages;
    return this.bossHooks?.omniscient === true ? batch : fairMessages(batch);
  }

  private append(messages: readonly unknown[]) {
    const batch = this.projectBatch(messages);
    const epoch = this.duel.chainEpoch;
    for (let i = 0; i < batch.length; i++) {
      this.cursor.append(messages[i]);
      this.history.push(batch[i]);
      this.duel.observe(batch[i]);
    }
    if (epoch !== this.duel.chainEpoch) this.calledTarget = undefined;
    return batch;
  }

  observe(messages: readonly unknown[]): void {
    const batch = this.append(messages);
    if (this.forwardObservations && 'observe' in this.raw && typeof this.raw.observe === 'function') {
      this.raw.observe(batch);
    }
  }

  private syncHistory(messages: readonly unknown[]) {
    if (!this.cursor.matches(messages)) {
      this.history = [];
      this.cursor.reset();
      this.duel.reset();
      this.calledTarget = undefined;
    }
    if (messages.length > this.cursor.length) this.append(messages.slice(this.cursor.length));
  }

  answer(state: unknown, prompt: unknown): unknown {
    const fair = this.bossHooks?.omniscient !== true;
    const input = this.seat === 1 ? flipPerspectiveState(state) : state;
    const view = fair ? fairState(input) : input;
    const question = () => {
      const given = this.seat === 1 ? flipPerspectivePrompt(prompt) : prompt;
      return fair ? fairPrompt(given, view) : given;
    };
    if (this.forwardObservations) {
      let secondArg;
      if (Array.isArray(prompt)) {
        this.syncHistory(prompt);
        // Non-wire integrations may rely on pass-through identity.
        secondArg = this.seat === 0 && prompt.every((m, i) => m === this.history[i]) ? prompt : this.history;
      } else {
        secondArg = question();
      }
      const projected = view && typeof view === 'object' && !Array.isArray(view) ? this.duel.project(view) : view;
      const current = (projected as { prompt?: unknown })?.prompt;
      return this.invokeWithFallback(projected, secondArg, Array.isArray(secondArg) ? current : secondArg ?? current);
    }
    if (!view || typeof view !== 'object' || Array.isArray(view)) throw new TypeError('Expected native duel state');
    if (Array.isArray(prompt)) {
      this.syncHistory(prompt);
      return this.answerFromHistory(view);
    }
    return this.answerFromHistory(prompt === undefined ? view : { ...view, prompt: question() });
  }

  private invokeWithFallback(projected: unknown, secondArg: unknown, promptForValidation: unknown): { answer?: NativeAnswer } | null | undefined {
    let decision: { answer?: NativeAnswer } | null | undefined;
    let fallbackReason: string | undefined;
    try {
      decision = this.raw.answer(projected, secondArg, this.duel) as { answer?: NativeAnswer } | null | undefined;
    } catch (error) {
      if (!this.fallback || !this.catchFallbackErrors) throw error;
      fallbackReason = `exception: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (!fallbackReason && decision?.answer !== undefined && this.fallback && this.validateAnswer && promptForValidation) {
      try {
        this.validateAnswer(promptForValidation, decision.answer);
      } catch (error) {
        fallbackReason = `invalid response: ${error instanceof Error ? error.message : String(error)}`;
        decision = undefined;
      }
    }
    if ((!decision || decision.answer === undefined) && this.fallback) {
      const op = (promptForValidation as { opcode?: number } | undefined)?.opcode;
      if (fallbackReason) {
        console.warn(`[PilotFallback:${this.pilotId}] opcode ${op ?? '?'} -> SharedDefaultPilot (${fallbackReason})`);
      }
      if (this.bossHooks?.omniscient === true && this.fallback.bossHooks?.omniscient !== true) {
        projected = fairState(projected);
        secondArg = Array.isArray(secondArg) ? fairMessages(secondArg) : fairPrompt(secondArg, projected);
      }
      if (projected && typeof projected === 'object' && !Array.isArray(projected) &&
          (projected as NativeState).prompt == null && secondArg && typeof secondArg === 'object' &&
          !Array.isArray(secondArg) && 'opcode' in secondArg) {
        projected = { ...projected, prompt: secondArg };
      }
      decision = this.fallback.answer(projected, secondArg, this.duel) as { answer?: NativeAnswer } | null | undefined;
    }
    return decision;
  }

  private answerFromHistory(view: object): unknown {
    const projected = this.duel.project(view);
    const { prompt, cards } = view as NativeState;
    const decision = this.invokeWithFallback(projected, this.history, prompt);
    if (!prompt || prompt.player !== 0 || prompt.retry || !decision?.answer) return decision;

    if (prompt.opcode === 15 && this.calledTarget) {
      const { target, link } = this.calledTarget;
      this.calledTarget = undefined;
      if (link.disabled || link.resolved || link.targets.length !== 1) return decision;
      const indices = decision.answer.indices;
      if (prompt.code && artworkCode(prompt.code) !== NAMED_COUNTERS.called || indices?.length !== 1 || !prompt.cards) return decision;
      const previous = prompt.cards[indices[0]];
      const code = artworkCode(target.code);
      if (!previous || previous.controller !== target.controller || previous.location !== target.location ||
        artworkCode(previous.code) !== code) return decision;
      const address = fieldSlot(target);
      const exact = prompt.cards.findIndex(card => fieldSlot(card) === address && artworkCode(card.code) === code);
      if (exact >= 0 && exact !== indices[0]) return { ...decision, answer: { ...decision.answer, indices: [exact] } };
    } else if (![18, 24].includes(prompt.opcode)) {
      this.calledTarget = undefined;
      if (prompt.opcode === 10 || prompt.opcode === 11 || prompt.opcode === 16) {
        const offer = prompt.choices?.find(choice => choice.value === decision.answer?.value);
        if (offer?.card && artworkCode(offer.card.code) === NAMED_COUNTERS.called && ['发动', '连锁发动'].includes(offer.label)) {
          const link = this.duel.chains.at(-1);
          if (!link) return decision;
          const target = calledRevivalTargetInstance({ ...offer.card, code: NAMED_COUNTERS.called }, {
            cards: cards.map(c => ({ ...c, code: artworkCode(c.code) })),
            chains: this.duel.chains.map(c => ({ ...c, card: artworkCode(c.card) })),
          });
          if (target) this.calledTarget = { target, link };
        }
      }
    }
    return decision;
  }
}
