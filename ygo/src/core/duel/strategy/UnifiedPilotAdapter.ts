import type { NativeAnswer, NativeState } from '../NativeDuelClient.ts';
import type { BossRuntimeHooks } from './BossPilotContract.ts';
import { artworkCode } from './SharedArtwork.ts';
import { isValidNativeMessage, parseNativeMessages, type NativeMessage } from './SharedPilotGuardrails.ts';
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
  answer(state: unknown, prompt: unknown): unknown;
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
    for (let offset = opcode === 31 ? 8 : 7; offset + 2 < raw.length / 2; offset += 7) flipAt(offset);
  } else if (opcode === 80 || opcode === 81 || opcode === 83) {
    for (let offset = opcode === 83 ? 2 : 3; offset + 3 < raw.length / 2; offset += 4) flipAt(offset);
  } else if (opcode === 36) {
    // SHUFFLE_SET_CARD has two lists of GPS4 addresses after location and count.
    for (let offset = 3; offset + 3 < raw.length / 2; offset += 4) flipAt(offset);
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

type FieldAddress = { controller: number; location: number; sequence: number };
const fieldSlot = ({ controller, location, sequence }: FieldAddress) => `${controller}:${location}:${sequence}`;
const wireBytes = (raw: string) => Uint8Array.from(raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));

/** Native card snapshots omit equip relationships. Keep them by field address
 * as cards change control or leave the field. */
class EquipRelations {
  private readonly targets = new Map<string, string>();

  clear(): void {
    this.targets.clear();
  }

  observe(message: unknown): void {
    if (!isValidNativeMessage(message)) return;
    const { opcode, raw } = message;
    if (opcode === 4 || opcode === 162) return this.clear();
    if (![50, 53, 55, 93, 95].includes(opcode)) return;
    const bytes = wireBytes(raw);
    const slot = (at: number) => fieldSlot({ controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] });
    if (opcode === 93 && bytes.length === 9) {
      this.targets.set(slot(1), slot(5));
      return;
    }
    if (opcode === 95 && bytes.length === 5) {
      this.targets.delete(slot(1));
      return;
    }
    if (!this.targets.size) return;

    const field = (at: number) => bytes[at + 1] === 4 || bytes[at + 1] === 8;
    const changed = new Map<string, string | undefined>();
    if (opcode === 50 && bytes.length === 17 && field(5)) {
      const stays = bytes[6] === bytes[10] && !!(bytes[12] & 5);
      changed.set(slot(5), stays ? slot(9) : undefined);
    } else if (opcode === 53 && bytes.length === 10 && !(bytes[9] & 5)) {
      changed.set(slot(5), undefined);
    } else if (opcode === 55 && bytes.length === 17) {
      const sameZone = bytes[6] === bytes[14];
      changed.set(slot(5), sameZone ? slot(13) : undefined);
      changed.set(slot(13), sameZone ? slot(5) : undefined);
    }
    if (!changed.size) return;
    const project = (address: string) => changed.has(address) ? changed.get(address) : address;
    const previous = [...this.targets];
    this.targets.clear();
    for (const [source, target] of previous) {
      const nextSource = project(source), nextTarget = project(target);
      if (nextSource !== undefined && nextTarget !== undefined) this.targets.set(nextSource, nextTarget);
    }
  }

  project(state: object): object {
    const { cards } = state as { cards?: FieldAddress[] };
    if (!this.targets.size || !Array.isArray(cards)) return state;
    const equipped = new Set(this.targets.values());
    const parseSlot = (key: string): FieldAddress => {
      const [controller, location, sequence] = key.split(':').map(Number);
      return { controller, location, sequence };
    };
    return {
      ...state,
      cards: cards.map(card => {
        const key = fieldSlot(card);
        const isTarget = equipped.has(key);
        const targetKey = this.targets.get(key);
        if (!isTarget && !targetKey) return card;
        const next: Record<string, unknown> = { ...card };
        if (isTarget) next.equipped = true;
        if (targetKey) {
          const target = parseSlot(targetKey);
          next.equipTarget = target;
          next.equippedTo = target;
        }
        return next;
      }),
    };
  }
}

function resetsCalledTarget(message: unknown): boolean {
  return isValidNativeMessage(message) && [4, 40, 74, 162].includes(message.opcode);
}

function calledRevivalFromHistory(card: NativeState['cards'][number], cards: NativeState['cards'], history: readonly unknown[]) {
  const start = history.findLastIndex(resetsCalledTarget);
  const slice = history.slice(start + 1) as NativeMessage[];
  type ChainLink = {
    chainIndex: number;
    card: number;
    location: number;
    sequence: number;
    owner: number;
    key: string;
    description: number;
    effect: number;
    disabled?: boolean;
    resolved?: boolean;
    targets: FieldAddress[];
  };
  const links: ChainLink[] = [];
  let solving = 0;
  for (const message of slice) {
    if (!isValidNativeMessage(message)) continue;
    if (message.opcode === 70) {
      const [ev] = parseNativeMessages([message]);
      if (ev?.kind === 'chaining') {
        links.push({
          chainIndex: ev.chainIndex,
          card: ev.code,
          location: ev.location,
          sequence: ev.sequence,
          owner: ev.controller,
          key: String(ev.chainIndex),
          description: ev.desc,
          effect: ev.desc >>> 4 === ev.code ? ev.desc & 15 : 0,
          targets: [],
        });
      }
    } else if (message.opcode === 72) {
      solving = wireBytes(message.raw)[1] ?? 0;
    } else if (message.opcode === 73) {
      const idx = wireBytes(message.raw)[1] || solving;
      const link = links.find(l => l.chainIndex === idx);
      if (link) link.resolved = true;
      solving = 0;
    } else if (message.opcode === 75 || message.opcode === 76) {
      const link = links.find(l => l.chainIndex === wireBytes(message.raw)[1]);
      if (link) link.disabled = true;
    } else if (message.opcode === 83) {
      const bytes = wireBytes(message.raw);
      const link = solving ? links.find(l => l.chainIndex === solving) : links.at(-1);
      if (link && !link.resolved) {
        for (let at = 2; at + 3 < bytes.length; at += 4) {
          const target = { controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] };
          if (!link.targets.some(t => t.controller === target.controller && t.location === target.location && t.sequence === target.sequence))
            link.targets.push(target);
        }
      }
    }
  }
  const top = links.at(-1);
  if (!top || top.owner !== 1 || top.disabled || top.resolved) return;
  const normalizedCard = { ...card, code: artworkCode(card.code) };
  const normalizedCards = cards.map(c => ({ ...c, code: artworkCode(c.code) }));
  return calledRevivalTargetInstance(normalizedCard, { cards: normalizedCards, chains: links });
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
  private readonly equips = new EquipRelations();
  private calledTarget?: ReturnType<typeof calledRevivalTargetInstance>;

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

  observe(messages: readonly unknown[]): void {
    const batch = this.seat === 1 ? flipPerspectiveMessages(messages) : messages;
    for (const message of batch) this.equips.observe(message);
    if (!this.forwardObservations) {
      for (const message of batch) {
        this.history.push(message);
        if (resetsCalledTarget(message)) this.calledTarget = undefined;
      }
    } else if ('observe' in this.raw && typeof this.raw.observe === 'function') {
      this.raw.observe(batch);
    }
  }

  answer(state: unknown, prompt: unknown): unknown {
    const view = this.seat === 1 ? flipPerspectiveState(state) : state;
    if (this.forwardObservations) {
      const projected = view && typeof view === 'object' && !Array.isArray(view) ? this.equips.project(view) : view;
      const flippedPrompt = this.seat === 1 ? flipPerspectivePrompt(prompt) : prompt;
      return this.invokeWithFallback(projected, flippedPrompt, flippedPrompt ?? (projected as { prompt?: unknown })?.prompt);
    }
    if (!view || typeof view !== 'object' || Array.isArray(view)) throw new TypeError('Expected native duel state');

    if (Array.isArray(prompt)) {
      const previous = this.history as NativeMessage[];
      this.history = [...(this.seat === 1 ? flipPerspectiveMessages(prompt) : prompt)];
      this.equips.clear();
      for (const message of this.history) this.equips.observe(message);
      if (this.calledTarget && (this.history.length < previous.length ||
          previous.some((message, index) => {
            const next = this.history[index] as NativeMessage;
            return message?.opcode !== next?.opcode || message?.raw !== next?.raw;
          }) || this.history.slice(previous.length).some(resetsCalledTarget))) {
        this.calledTarget = undefined;
      }
      return this.answerFromHistory(view);
    }
    const question = this.seat === 1 ? flipPerspectivePrompt(prompt) : prompt;
    return this.answerFromHistory(question === undefined ? view : { ...view, prompt: question });
  }

  private invokeWithFallback(projected: unknown, secondArg: unknown, promptForValidation: unknown): { answer?: NativeAnswer } | null | undefined {
    let decision: { answer?: NativeAnswer } | null | undefined;
    let fallbackReason: string | undefined;
    try {
      decision = this.raw.answer(projected, secondArg) as { answer?: NativeAnswer } | null | undefined;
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
      decision = this.fallback.answer(projected, secondArg) as { answer?: NativeAnswer } | null | undefined;
    }
    return decision;
  }

  private answerFromHistory(view: object): unknown {
    const projected = this.equips.project(view);
    const { prompt, cards } = view as NativeState;
    const decision = this.invokeWithFallback(projected, this.history, prompt);
    if (!prompt || prompt.player !== 0 || prompt.retry || !decision?.answer) return decision;

    if (prompt.opcode === 15 && this.calledTarget) {
      const target = this.calledTarget;
      this.calledTarget = undefined;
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
          this.calledTarget = calledRevivalFromHistory(offer.card, cards, this.history);
        }
      }
    }
    return decision;
  }
}
