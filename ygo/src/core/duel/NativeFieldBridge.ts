import { NativeDuelPlayback, erasedResponseCard, type NativeResponsePlan } from './NativeDuelPlayback';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { releaseSourceLogTimelines, sourceConfirmationVisible, sourceLogCardTimeline, sourceLogConfirmBytes } from './SourceDuelLogCards';
import { sourceCardQueryValues } from './SourceCardQueryValues';
import type { DuelCardAPI } from '../cards/DuelCardAPI';
import type { CardAction } from '../cards/DuelCardRuntime';
import {
  addressKey,
  projectCards,
  visibleCard,
  nativeGraveHint,
  nativeCantCheckGrave,
  type NativeState,
  type NativeLifeChange,
  type NativeCard,
} from './NativeDuelClient';

const cardProjectionOpcodes = new Set([4, 5, 6, 7, 15, 30, 31, 32, 33, 34, 35, 36, 38, 39, 42,
  50, 53, 54, 55, 60, 62, 64, 70, 90, 162]);

function stripOrderedInputs(state: NativeState): NativeState {
  const { sourceQueries: _q, sourceSelections: _s, sourceResponses: _r, ...rest } = state;
  return rest;
}

// Snapshots can retain a full recording while the cursor points at an earlier prefix.
// Event indices are absolute, so a sparse batch cannot be sliced by array length.
function orderedPrefix(state: NativeState, player: number): NativeState {
  const events = state.fieldEvents;
  const count = Number.isSafeInteger(state.messageCount) ? Math.max(0, state.messageCount) : 0;
  if (count !== state.messageCount || events?.some(e => !Number.isSafeInteger(e.index) || e.index < 0 || e.index >= count))
    state = { ...state, messageCount: count, fieldEvents: events?.filter(e =>
      Number.isSafeInteger(e.index) && e.index >= 0 && e.index < count) };
  if (count === 0 && state.sourceEventViewer === undefined &&
      (state.sourceQueries?.length || state.sourceSelections?.length || state.sourceResponses?.length)) {
    return { ...stripOrderedInputs(state), sourceEventViewer: player, coreMessageCount: 0 };
  }
  return sourceDuelOrderedState(state, player)!;
}

export interface NativeFieldSink {
  reset(lp: number[]): void;
  damage(player: 0 | 1, amount: number, lp: number): void;
  recover(player: 0 | 1, lp: number): void;
  lpUpdate(player: 0 | 1, lp: number): void;
  win(player: number): void;
}
/** Core query -> existing field/card consumers. Raw LP messages distinguish
 * damage, recovery, payment and set-value; refreshes never replay past effects. */
export class NativeFieldBridge {
  private session = '';
  private cursor = -1;
  private lp = [8000, 8000];
  private winner: number | null = null;
  private previous?: NativeState;
  private pending?: NativeState;
  private player = 0;
  private epoch = 0;
  private timeline?: ReturnType<typeof sourceLogCardTimeline>;
  readonly playback?: NativeDuelPlayback;
  onFrame?: (frame: NativeState) => void;
  onEvent?: (
    event: NonNullable<NativeState['fieldEvents']>[number],
    next?: NonNullable<NativeState['fieldEvents']>[number],
  ) => number | void | Promise<void>;
  constructor(
    private cards: Pick<DuelCardAPI, 'dispatch'> & Partial<Pick<DuelCardAPI, 'beginMove'>>,
    private field: NativeFieldSink,
  ) {
    const canPresent = (event: NonNullable<NativeState['fieldEvents']>[number]) =>
      event.opcode !== 31 || sourceConfirmationVisible(31, this.player, sourceLogConfirmBytes(event));
    const present = (event: NonNullable<NativeState['fieldEvents']>[number],
      next?: NonNullable<NativeState['fieldEvents']>[number], applyPlan?: (plan: NativeResponsePlan) => void) => {
        const epoch = this.epoch;
        const lifeChange = this.consume(event);
        const delay = applyPlan || !canPresent(event) ? undefined : this.onEvent?.(event, next && canPresent(next) ? next : undefined);
        if (epoch === this.epoch && this.previous && event.index > (this.previous.fieldEvents?.at(-1)?.index ?? -1)) {
          if (event.opcode === 40) {
            this.previous.turn++;
            this.previous.turnPlayer = parseInt(event.raw.slice(2, 4), 16);
          }
          if (event.opcode === 41)
            this.previous.phase = parseInt(event.raw.slice(2, 4), 16) | parseInt(event.raw.slice(4, 6), 16) << 8;
          // Histories used by logs and card identity must be the same ordered prefix
          // as the final snapshot, including shuffles and silent source messages.
          (this.previous.fieldEvents ??= []).push(event);
          this.previous.messageCount = event.index + 1;
          if (this.previous.sourceEventViewer !== undefined) {
            this.previous.coreMessageCount = (event.coreIndex ?? event.index) + 1;
          }
          if (applyPlan || cardProjectionOpcodes.has(event.opcode)) {
            const timeline = this.timeline ?? sourceLogCardTimeline(this.previous, this.player);
            this.previous.cards = this.prefixCards(timeline, event);
            this.previous.counts = [0, 1].map(() => Object.fromEntries(
              [1, 2, 4, 8, 16, 32, 64].map(location => [String(location), 0])));
            for (const card of this.previous.cards) {
              const count = this.previous.counts[card.controller];
              if (count && card.location in count) count[card.location] += 1 + (card.overlays?.length ?? 0);
            }
            if (applyPlan) {
              const marked = event.sourceSelection && timeline.cardById(event.index, event.sourceSelection.card.id, 'after');
              const cleanup = timeline.cleanupAt(event.index);
              if (marked?.forSelect) applyPlan({ selectedCard: marked });
              else if (cleanup) applyPlan(cleanup);
            }
          }
          this.publishFrame(lifeChange);
        }
        return delay;
      };
    if (cards.beginMove) this.playback = new NativeDuelPlayback(cards as DuelCardAPI,
      (event, next) => event.opcode === 5 ? this.onEvent?.(event, next) : present(event, next),
      (event, applyPlan) => present(event, undefined, applyPlan));
  }
  private publishFrame(lifeChange?: NativeLifeChange) {
    if (!this.previous || !this.onFrame) return;
    // Private append-only batch. A retained frame can only observe its original prefix.
    const { fieldEvents = [], ...state } = this.previous;
    const end = fieldEvents.length;
    let snapshot: typeof fieldEvents | undefined;
    this.onFrame({ ...state, lp: [...this.lp], prompt: null, lifeChange,
      get fieldEvents() { return snapshot ??= fieldEvents.slice(0, end); },
    });
  }
  /** Identity/GPS belong to the consumed source prefix. Carry query values only
   * from that identity's preceding pose, then apply this boundary's query. */
  private prefixCards(timeline: ReturnType<typeof sourceLogCardTimeline>,
    event: NonNullable<NativeState['fieldEvents']>[number], when: 'before' | 'after' = 'before'): NativeCard[] {
    const old = new Map(this.previous!.cards.map(c => [addressKey(c), c]));
    const before = timeline.cardsAt(event.index, when);
    const metadata = new Map(before.map(c => [c.id, old.get(addressKey(c))]));
    const covered = new Set(before.filter(c => !(c.location & 128)).map(addressKey));
    // Older captures may omit initial anonymous membership. Their prior snapshot
    // still owns those slots; a partial log cannot delete private Deck/Extra cards.
    let retained = this.previous!.cards.filter(c => !covered.has(addressKey(c))).map(c => visibleCard(c, this.player)
      ? { ...c } : { controller: c.controller, location: c.location, sequence: c.sequence, position: c.position,
        code: 0, name: '', overlays: c.overlays });
    const b = Uint8Array.from(event.raw.match(/../g) ?? [], v => parseInt(v, 16));
    if (event.opcode === 162) retained = [];
    else if (event.opcode === 50) {
      for (const c of retained) {
        if ([1, 2, 16, 32, 64].includes(b[6]) && c.controller === b[5] && c.location === b[6] && c.sequence > b[7]) c.sequence--;
        if ([1, 2, 16, 32, 64].includes(b[10]) && c.controller === b[9] && c.location === b[10] && c.sequence >= b[11]) c.sequence++;
      }
    } else if (event.opcode === 90) {
      const drawn = new Set(this.previous!.cards.filter(c => c.controller === b[1] && c.location === 1)
        .sort((a, c) => c.sequence - a.sequence).slice(0, b[2]).map(addressKey));
      retained = retained.filter(c => !drawn.has(addressKey(c)));
    }
    const current = timeline.cardsAt(event.index, 'after'), normal = current.filter(c => !(c.location & 128));
    const cleanup = new Set(timeline.cleanupAt(event.index)?.clearForSelectIds ?? []);
    const cards = normal.map(c => {
      const previous = metadata.get(c.id);
      return { ...(c.code && previous?.code === c.code ? previous : {}), ...c,
        name: c.name || (previous?.code === c.code ? previous.name : ''),
        ...(cleanup.has(c.id) ? { status: (previous?.status ?? 0) & ~1 } : {}) };
    });
    const values = new Map(sourceCardQueryValues(event, cards).map(c => [addressKey(c), c]));
    const materials = new Map<string, typeof current>();
    for (const card of current) if (card.location & 128) {
      const key = addressKey({ ...card, location: card.location & ~128 }), group = materials.get(key) ?? [];
      group.push(card);
      materials.set(key, group);
    }
    const textByCode = new Map<number, { name?: string; description?: string }>();
    for (const source of [this.previous?.cards, this.pending?.cards]) {
      for (const card of source ?? []) {
        if (!card.code) continue;
        const existing = textByCode.get(card.code);
        const name = existing?.name || card.name;
        const description = existing?.description || card.description;
        if (name || description) textByCode.set(card.code, { name, description });
      }
    }
    const updated = normal.map(c => {
      const { id: _id, cacheFrom: _from, forSelect: _selected, ...address } = c;
      const value = c.code ? values.get(addressKey(c)) : undefined;
      const fallbackText = c.code ? textByCode.get(c.code) : undefined;
      const overlays = (materials.get(addressKey(c)) ?? []).sort((a, b) => a.position - b.position).map(m => m.code);
      const description = value?.description || fallbackText?.description;
      return {
        ...value,
        ...address,
        name: c.name || value?.name || fallbackText?.name || '',
        ...(description ? { description } : {}),
        ...(overlays.length ? { overlays } : { overlays: undefined }),
      };
    });
    const occupied = new Set(updated.map(addressKey));
    return [...retained.filter(c => !occupied.has(addressKey(c))), ...updated];
  }
  private project(state: NativeState, player: number) {
    const cards = projectCards(state, player), events = state.fieldEvents ?? [];
    if (!events.some(e => e.sourceSelection || e.sourceResponse || e.opcode === 5)) return cards;
    const timeline = sourceLogCardTimeline(state, player);
    const erased = new Set(events.flatMap(e => timeline.cleanupAt(e.index)?.eraseIds ?? []));
    const current = new Map(timeline.cardsAt(events.at(-1)!.index, 'after').map(c => [addressKey(c), c]));
    return cards.map(card => {
      const source = current.get(addressKey(card));
      return source && erased.has(source.id) && !source.code ? erasedResponseCard(card)
        : source?.forSelect ? { ...card, forSelect: true } : card;
    });
  }
  /** Start can run while ConfirmCards is awaited. Append only mounts at the
   * displayed boundary; preserve the queue's objects, waits and move callbacks. */
  selection(state: NativeState, player = 0): boolean {
    if (state.session !== this.session || player !== this.player
      || (state.sourceEventViewer !== undefined && state.sourceEventViewer !== player)) return false;
    if (!this.playback?.playing) { this.apply(state, player); return true; }
    const previous = this.previous?.fieldEvents ?? [], events = state.fieldEvents ?? [];
    const signature = (e: (typeof events)[number]) => JSON.stringify([e.coreIndex ?? e.index, e.opcode, e.raw,
      e.sourceQueryIndex, e.sourceSelection?.index, e.sourceResponse?.index]);
    const added = events.slice(previous.length), anchor = previous.at(-1);
    if (!this.pending || !anchor || !added.length || events.some((e, i) => e.index !== i)
      || previous.some((e, i) => !events[i] || signature(e) !== signature(events[i]))
      || added.some(e => !e.sourceSelection || e.sourceSelection.viewer !== player || e.raw !== ''
        || e.sourceSelection.afterIndex !== (anchor.coreIndex ?? anchor.index))) return false;
    const suffix = this.pending.fieldEvents!.slice(previous.length);
    // Queue closures own these packets. Clone once per batch before shifting their displayed indices.
    suffix.forEach(e => { e.coreIndex ??= e.index; e.index += added.length; });
    const target = stripOrderedInputs(this.pending);
    this.pending = { ...target, sourceEventViewer: player,
      coreMessageCount: target.coreMessageCount ?? target.messageCount,
      fieldEvents: [...events, ...suffix], messageCount: events.length + suffix.length };
    this.timeline = sourceLogCardTimeline(this.pending, player);
    this.previous = { ...stripOrderedInputs(this.previous!), sourceEventViewer: player, coreMessageCount: (anchor.coreIndex ?? anchor.index) + 1,
      fieldEvents: events.slice(), messageCount: events.length };
    this.cursor = events.length - 1;
    const timeline = this.timeline;
    for (const event of added) {
      const card = timeline.cardById(event.index, event.sourceSelection!.card.id, 'after');
      if (card?.forSelect) this.playback.selection(card);
    }
    this.publishFrame();
    return true;
  }
  async present(state: NativeState, player = 0, resync = false): Promise<NativeState> {
    state = orderedPrefix(state, player);
    state = { ...state, fieldEvents: state.fieldEvents?.map(event => ({ ...event })) };
    const epoch = ++this.epoch;
    if (this.playback?.playing) this.playback.cancel();
    this.timeline = undefined;
    resync ||= this.rewound(state, player);
    this.pending = undefined;
    if (this.previous?.session === state.session && !resync && this.playback) {
      // Any live manual prompt may hand control to the other player in this batch.
      // Reproject before new events: never carry the previous viewer's private faces along.
      if (this.player !== player) {
        const coreCount = this.previous.coreMessageCount ?? this.previous.messageCount;
        this.previous = state.sourceEventViewer === undefined ? { ...this.previous } : stripOrderedInputs(this.previous);
        this.previous.fieldEvents = state.fieldEvents?.filter(event => (event.coreIndex ?? event.index) < coreCount);
        this.previous.messageCount = state.sourceEventViewer === undefined
          ? coreCount : this.previous.fieldEvents?.length ?? 0;
        this.previous.coreMessageCount = state.sourceEventViewer === undefined ? undefined : coreCount;
        this.previous.sourceEventViewer = state.sourceEventViewer;
        this.cursor = this.previous.messageCount - 1;
        this.cards.dispatch({ type: 'snapshot', cards: this.project(this.previous, player) });
        this.cards.dispatch({ type: 'permissions', cantCheckGrave: nativeCantCheckGrave(this.previous, player) });
        this.player = player;
      } else if (this.previous.sourceEventViewer !== state.sourceEventViewer) {
        // rewound verified this exact prefix. Side inputs after the last raw
        // packet are still pending and must be played, even at the same anchor.
        const coreCount = this.previous.coreMessageCount ?? this.previous.messageCount;
        this.previous = {
          ...stripOrderedInputs(this.previous),
          sourceEventViewer: state.sourceEventViewer,
          coreMessageCount: state.sourceEventViewer === undefined ? undefined : coreCount,
          fieldEvents: state.fieldEvents?.slice(0, coreCount),
          messageCount: coreCount,
        };
        this.cursor = coreCount - 1;
      }
      // Even an LP/phase packet can publish a frame before prefixCards runs.
      this.previous.cards = this.previous.cards.map(c => visibleCard(c, player) ? c : {
        controller: c.controller, location: c.location, sequence: c.sequence, position: c.position,
        code: 0, name: '', overlays: c.overlays,
      });
      this.pending = state;
      this.timeline = sourceLogCardTimeline(state, player);
      try {
        await this.playback.start(this.previous, state, player, this.project(this.previous, player));
      } catch (error) {
        if (epoch === this.epoch) {
          this.pending = undefined;
          this.timeline = undefined;
        }
        throw error;
      }
    }
    if (epoch === this.epoch) {
      state = this.pending ?? state;
      this.apply(state, player, resync);
    }
    return state;
  }
  private consume(event: NonNullable<NativeState['fieldEvents']>[number]): NativeLifeChange | undefined {
    if (event.index <= this.cursor) return;
    const permission = nativeGraveHint(event, this.player);
    if (permission !== undefined) this.cards.dispatch({ type: 'permissions', cantCheckGrave: permission });
    let lifeChange: NativeLifeChange | undefined;
    if ([91, 92, 94, 100].includes(event.opcode)) {
      const bytes = Uint8Array.from(event.raw.match(/../g) ?? [], b => parseInt(b, 16));
      if (bytes.length !== 6 || bytes[0] !== event.opcode || bytes[1] > 1) throw Error('Invalid native LP message');
      const side = bytes[1] as 0 | 1,
        amount = new DataView(bytes.buffer).getUint32(2, true);
      const from = this.lp[side],
        delta = event.opcode === 92 ? amount : event.opcode === 94 ? amount - from : -amount;
      lifeChange = { id: `${this.session}:${event.index}`, player: side, from, to: from + delta, delta };
      this.lp[side] =
        event.opcode === 92
          ? this.lp[side] + amount
          : event.opcode === 94
            ? amount
            : Math.max(0, this.lp[side] - amount);
      if (event.opcode === 91 || event.opcode === 100) this.field.damage(side, amount, this.lp[side]);
      else if (event.opcode === 92) this.field.recover(side, this.lp[side]);
      else this.field.lpUpdate(side, this.lp[side]);
    }
    this.cursor = event.index;
    return lifeChange;
  }
  private rewound(state: NativeState, player: number) {
    const previous = this.previous;
    if (!previous || previous.session !== state.session) return false;
    const coreCount = previous.coreMessageCount ?? previous.messageCount;
    if ((state.coreMessageCount ?? state.messageCount) < coreCount) return true;
    if (player !== this.player) return false;
    if (previous.sourceEventViewer === state.sourceEventViewer) return state.messageCount < previous.messageCount;

    // Promotion requires an unchanged display prefix. Demotion drops only
    // synthetic packets. Any divergence requires an authoritative reset.
    const history = previous.fieldEvents ?? [];
    const core = previous.sourceEventViewer === undefined ? history
      : history.filter(e => e.sourceQueryIndex === undefined && !e.sourceSelection && !e.sourceResponse);
    const prefixMatches = core.length === coreCount && core.every((event, i) => {
      const next = state.fieldEvents?.[i];
      return (event.coreIndex ?? event.index) === i && next?.index === i && (next.coreIndex ?? next.index) === i
        && next.opcode === event.opcode && next.raw === event.raw
        && next.sourceQueryIndex === undefined && !next.sourceSelection && !next.sourceResponse;
    });
    return !prefixMatches;
  }
  apply(state: NativeState, player = 0, resync = false): void {
    state = orderedPrefix(state, player);
    this.epoch++;
    if (this.playback?.playing) this.playback.cancel();
    this.pending = undefined;
    this.timeline = undefined;
    resync ||= this.rewound(state, player);
    this.player = player;
    const reset = state.session !== this.session || resync;
    if (reset) {
      if (this.session !== state.session) releaseSourceLogTimelines(this.session);
      this.session = state.session;
      this.lp = [...state.lp];
      this.cursor = state.messageCount - 1;
      this.winner = null;
      this.field.reset([...this.lp]);
    } else {
      for (const event of state.fieldEvents ?? []) this.consume(event);
      for (const side of [0, 1] as const)
        if (this.lp[side] !== state.lp[side]) {
          this.lp[side] = state.lp[side];
          this.field.lpUpdate(side, this.lp[side]);
        }
    }
    this.cursor = state.messageCount - 1;
    this.previous = { ...state, fieldEvents: state.fieldEvents?.slice(), lp: [...state.lp] };
    const projected = this.project(state, player);
    this.cards.dispatch({ type: 'snapshot', cards: projected });
    this.cards.dispatch({ type: 'permissions', cantCheckGrave: nativeCantCheckGrave(state, player) });
    if (state.prompt?.kind === 'choice' && state.prompt.player === player && !state.fault && !state.winner) {
      const actions = new Map<string, CardAction[]>();
      state.prompt.choices.forEach((choice, index) => {
        if (!choice.card || !projected.some(card => addressKey(card) === addressKey(choice.card!))) return;
        const cardId = `${state.session}:${addressKey(choice.card)}`;
        const buttons = actions.get(cardId) ?? [];
        buttons.push({
          id: String(index),
          type: choice.label.includes('发动') ? 'Activate' : choice.label.includes('特殊召唤') ? 'SpSummon' : 'Other',
          label: choice.label,
          // GameCard.CreateButtons treats SetPendulum as yellow as well.
          highlight:
            state.prompt?.opcode === 11 &&
            (choice.value & 0xffff) === 4 &&
            !!((state.cards.find(c => addressKey(c) === addressKey(choice.card!))?.type ?? 0) & 0x1000000)
              ? 'yellow'
              : undefined,
        });
        actions.set(cardId, buttons);
      });
      this.cards.dispatch({
        type: 'response',
        id: state.prompt.id,
        actions: [...actions].map(([cardId, buttons]) => ({ cardId, buttons })),
      });
    }
    if (state.winner && this.winner !== state.winner.player) {
      this.winner = state.winner.player;
      this.field.win(this.winner);
    }
  }
  clear() {
    this.epoch++;
    if (this.playback?.playing) this.playback.cancel();
    this.previous = undefined;
    this.pending = undefined;
    this.timeline = undefined;
    this.cards.dispatch({ type: 'snapshot', cards: [] });
    this.cards.dispatch({ type: 'permissions', cantCheckGrave: false });
    releaseSourceLogTimelines(this.session);
    this.session = '';
    this.cursor = -1;
    this.winner = null;
  }
}
