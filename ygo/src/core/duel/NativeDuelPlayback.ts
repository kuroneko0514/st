import type { DuelCardAPI } from '../cards/DuelCardAPI';
import type { DuelCardInput, CardAddress } from '../cards/DuelCardRuntime';
import { addressKey, projectCards, visibleCard, type NativeState } from './NativeDuelClient';
import { decodeGameMessage, decodeReloadField, decodeShuffleHand } from '../cards/DuelMessageProtocol';
import { hostedMaterials, nativeCardSwap } from './NativeCardSwap';
import { nativeSetShuffle } from './SourceSetShuffle';

type Event = NonNullable<NativeState['fieldEvents']>[number];
export type PresentationResult =
  | { status: 'completed' }
  | { status: 'cancelled' }
  | { status: 'failed'; error: unknown };

type Step = { run: () => void; delay: number; packet?: true };
type ResponseAddress = { controller: number; location: number; sequence: number; position?: number };
export type NativeResponsePlan = { erasedCards: readonly ResponseAddress[] } | { selectedCard: ResponseAddress };
export const erasedResponseCard = (card: DuelCardInput): DuelCardInput => ({ ...card, code: 0, name: '',
  alias: undefined, race: undefined, type: undefined, renamed: undefined, disabled: false, forSelect: false });
const pile = (location: number) => location === 16 || location === 32;
const ordered = (location: number) => [1, 2, 16, 32, 64].includes(location);
/** GPS4 wire events, never a difference between query snapshots. Clock belongs to DuelScene. */
export class NativeDuelPlayback {
  private steps: Step[] = [];
  private wait = 0;
  private done?: (result: PresentationResult) => void;
  private outcome?: PresentationResult;
  get result() { return this.outcome; }
  private cards: DuelCardInput[] = [];
  private generation = 0;
  private player = 0;
  private held = false;
  private resumeBody?: () => void;
  private paused = false;
  private history: Array<{ index: number; opcode: number }> = [];
  onPosition?: (card: DuelCardInput) => void;
  cardType?: (code: number) => number;
  onToken?: (kind: 'in' | 'out', card: DuelCardInput) => void;
  constructor(
    private api: Pick<DuelCardAPI, 'dispatch' | 'beginMove'>,
    private event: (event: Event, next?: Event) => number | void | Promise<void>,
    private boundary?: (event: Event, applyPlan: (plan: NativeResponsePlan) => void) => void,
  ) {}
  get playing() {
    return !!this.done;
  }
  inspect() {
    return {
      playing: this.playing,
      held: this.held,
      paused: this.paused,
      pending: this.steps.length,
      wait: this.wait,
      history: this.history.slice(-32),
    };
  }
  /** OcgCore.ProcessMessage waits before taking another package. Live models
   * keep their own scene clock; this gate owns message dispatch only. */
  setPaused(value: boolean) {
    this.paused = value;
    if (!value) this.tick(0);
  }
  /** A skipped summon releases its remaining presentation wait only; surplus
   * time must never advance the next independent package or card movement. */
  advancePresentation(seconds: number) {
    if (!this.playing || this.held || this.paused || !Number.isFinite(seconds) || seconds < 0) return;
    this.wait = Math.max(0, this.wait - seconds);
    this.tick(0);
  }
  cancel() {
    this.finish({ status: 'cancelled' });
  }
  private finish(result: PresentationResult) {
    this.generation++;
    this.resumeBody = undefined;
    this.held = false;
    this.steps = [];
    this.cards = [];
    this.wait = 0;
    const done = this.done;
    this.done = undefined;
    if (done) {
      this.outcome = result;
      done(result);
    }
  }
  // Historical bridge callers expect a rejected promise on malformed packets.
  async start(previous: NativeState, next: NativeState, player: number, cards?: DuelCardInput[]) {
    const result = await this.startResult(previous, next, player, cards);
    if (result.status === 'failed') throw result.error;
    return result;
  }
  startResult(previous: NativeState, next: NativeState, player: number, cards?: DuelCardInput[]): Promise<PresentationResult> {
    this.cancel();
    this.outcome = undefined;
    try {
      return this.begin(previous, next, player, cards ?? projectCards(previous, player));
    } catch (error) {
      this.finish({ status: 'failed', error });
      this.outcome = { status: 'failed', error };
      return Promise.resolve(this.outcome);
    }
  }
  private begin(previous: NativeState, next: NativeState, player: number, cards: DuelCardInput[]): Promise<PresentationResult> {
    this.player = player;
    this.history = [];
    this.cards = cards.map(card => ({ ...card }));
    const events = next.fieldEvents ?? [];
    const start = Number.isSafeInteger(previous.messageCount) ? Math.max(0, previous.messageCount) : 0;
    // Some packet-only adapters omit messageCount. An explicit invalid cursor has no valid prefix.
    const end = next.messageCount === undefined ? Infinity : Number.isSafeInteger(next.messageCount) ? next.messageCount : 0;
    let last = start - 1;
    events.forEach((event, i) => {
      if (!Number.isSafeInteger(event.index) || event.index <= last || event.index >= end) return;
      last = event.index;
      const following = events[i + 1];
      this.steps.push({ run: () => this.decode(event, following?.index < end ? following : undefined), delay: 0, packet: true });
    });
    if (!this.steps.length) {
      this.cards = [];
      this.outcome = { status: 'completed' };
      return Promise.resolve(this.outcome);
    }
    return new Promise(resolve => {
      this.done = resolve;
      this.tick(0);
    });
  }
  tick(delta: number) {
    if (!this.done || this.held || this.paused || !Number.isFinite(delta) || delta < 0) return;
    const generation = this.generation;
    try {
      if (this.resumeBody) {
        const resume = this.resumeBody;
        this.resumeBody = undefined;
        resume();
        if (generation !== this.generation) return;
      }
      this.wait -= delta;
      let guard = 0;
      const started = performance.now();
      while (!this.held && !this.paused && this.wait <= 1e-9 && this.steps.length && guard++ < 4096) {
        const step = this.steps.shift()!;
        step.run();
        if (generation !== this.generation) return;
        this.wait += step.delay;
        // An internal stage at the same timestamp belongs to the current packet.
        // Return to rendering/input before taking the next independent packet.
        if (this.steps[0]?.packet && performance.now() - started >= 2) {
          this.wait = Math.max(0, this.wait);
          break;
        }
      }
      if (!this.held && !this.paused && !this.steps.length && this.wait <= 1e-9) {
        this.finish({ status: 'completed' });
      }
    } catch (error) {
      if (generation === this.generation) this.fail(error);
    }
  }
  private fail(error: unknown) {
    this.finish({ status: 'failed', error });
  }
  private sync() {
    this.api.dispatch({ type: 'card-data', cards: this.cards });
  }
  selection(card: ResponseAddress) {
    this.response({ selectedCard: card });
  }
  private decode(event: Event, next?: Event) {
    const generation = this.generation;
    if (event.sourceSelection || event.sourceResponse) {
      this.history.push({ index: event.index, opcode: event.opcode });
      this.boundary?.(event, plan => this.response(plan));
      return; // Adapter records have no wire bytes or original field animation.
    }
    const bytes = Uint8Array.from(event.raw.match(/../g) ?? [], v => parseInt(v, 16));
    if (bytes[0] !== event.opcode) throw Error('Native presentation opcode mismatch');
    const view = new DataView(bytes.buffer),
      gps = (i: number) => ({
        controller: bytes[i] as 0 | 1,
        location: bytes[i + 1],
        sequence: bytes[i + 2],
        position: bytes[i + 3],
      });
    this.history.push({ index: event.index, opcode: event.opcode });
    if (event.opcode === 162) {
      this.cards = decodeReloadField(decodeGameMessage(bytes, event.index), 0, `native-reload:${this.generation}:${event.index}`);
      this.api.dispatch({ type: 'snapshot', cards: this.cards });
    }
    if (event.opcode === 5) this.boundary?.(event, plan => this.response(plan));
    if (generation !== this.generation) return;
    const result = this.event(event, next?.index === event.index + 1 ? next : undefined);
    if (generation !== this.generation) {
      if (result instanceof Promise) void result.catch(() => {});
      return;
    }
    if (result instanceof Promise) {
      this.held = true;
      this.wait = Math.max(0, this.wait);
      void result.then(
        () => {
          if (generation !== this.generation) return;
          this.held = false;
          // A prompt may resolve while paused. Keep its body behind the same gate as the next packet.
          this.resumeBody = () => this.applyEventBody(event, bytes, view, gps, 0);
          this.tick(0);
        },
        error => { if (generation === this.generation) this.fail(error); },
      );
      return;
    }
    const delay = typeof result === 'number' && Number.isFinite(result) && result > 0 ? result : 0;
    this.applyEventBody(event, bytes, view, gps, delay);
  }
  private applyEventBody(
    event: Event,
    bytes: Uint8Array,
    view: DataView,
    gps: (i: number) => { controller: 0 | 1; location: number; sequence: number; position: number },
    effectDelay: number,
  ) {
    if (event.opcode === 50) {
      if (bytes.length !== 17) throw Error('Invalid native MOVE');
      const from = gps(5), to = gps(9), code = view.getUint32(1, true) & 0x7fffffff;
      const existing = this.cards.find(c => addressKey(c) === addressKey(from));
      const type = existing?.type ?? this.cardType?.(code) ?? 0;
      if (!from.location && to.location === 4) {
        const card = { ...to, id: `native-token:${this.generation}:${event.index}`, code, type: type || 0x4001 };
        this.cards.push(card);
        this.api.dispatch({ type: 'card-create', card });
        this.onToken?.('in', card);
        this.steps.unshift({ run: () => {}, delay: 0.5 });
        return;
      }
      if (from.location === 4 && !to.location) {
        if (existing) {
          this.onToken?.('out', { ...existing, ...to });
          this.cards = this.cards.filter(c => c !== existing);
          this.api.dispatch({ type: 'card-remove', id: existing.id });
        }
        this.steps.unshift({ run: () => {}, delay: 0.2 });
        return;
      }
      if (bytes[6] === 4 && bytes[10] === 192) {
        if (existing) {
          Object.assign(existing, to);
          this.sync();
        }
        this.steps.unshift({ run: () => {}, delay: 0.2 });
        return;
      }
      const move = () => {
        const from = gps(5), to = gps(9), reason = view.getUint32(13, true);
        // MoveAsync commits GPS/ArrangeCards before skipping only these animations.
        const silent = !!((from.location & 128) && ((reason & 0x400) || (to.location & 64)));
        this.move(from, to, view.getUint32(1, true) & 0x7fffffff, event.index, 50, true, effectDelay > 1.6, reason, silent);
      };
      if (effectDelay > 0) this.steps.unshift({ run: () => {}, delay: effectDelay }, { run: move, delay: 0 });
      else move();
    } else if (event.opcode === 35) {
      const side = bytes[1];
      if (bytes.length !== 2 || side > 1) throw Error('Invalid native SWAP_GRAVE_DECK');
      const zone = (location: number) => this.cards.filter(c => c.controller === side && c.location === location)
        .sort((a, b) => a.sequence - b.sequence);
      const grave = zone(16), deck = zone(1), extra = zone(64);
      const incoming = grave.filter(c => (this.cardType?.(c.code) || c.type || 0) & (0x40 | 0x2000 | 0x800000 | 0x4000000));
      const incomingIds = new Set(incoming.map(c => c.id));
      const faceUpExtra = extra.findIndex(c => !!((c.position ?? 0) & 5));
      extra.splice(faceUpExtra < 0 ? extra.length : faceUpExtra, 0, ...incoming);
      incoming.forEach(c => Object.assign(c, erasedResponseCard(c), { position: 8 }));
      deck.forEach((c, sequence) => Object.assign(c, { location: 16, sequence, position: 5 }));
      grave.filter(c => !incomingIds.has(c.id)).forEach((c, sequence) => Object.assign(c, { location: 1, sequence, position: 8 }));
      extra.forEach((c, sequence) => Object.assign(c, { location: 64, sequence }));
      this.sync();
    } else if (event.opcode === 36) {
      const moves = nativeSetShuffle(event)!;
      const materials = hostedMaterials(this.cards, moves);
      const selected = moves.map(m => this.cards.find(c => addressKey(c) === addressKey(m.from)));
      if (selected.some(c => !c)) throw Error('Missing native shuffled card');
      selected.forEach(c => Object.assign(c!, erasedResponseCard(c!)));
      this.sync(); // Erase before allocating moves, including pending face loads.
      const callbacks = moves.map((m, i) => this.api.beginMove({
        id: `native:${this.generation}:36:${event.index}:${i}`, cardId: selected[i]!.id,
        from: { ...m.from, controller: m.from.controller as 0 | 1 },
        to: { ...m.to, controller: m.to.controller as 0 | 1 }, position: m.to.position, deferAddress: true,
        motion: { duration: 0.2, height: 10, gather: [0, 5, m.from.controller === 0 ? -12 : 12] },
      }));
      moves.forEach((m, i) => Object.assign(selected[i]!, m.to));
      materials.forEach(({ card, to }) => Object.assign(card, to));
      this.sync();
      callbacks.forEach(c => c?.travel());
      this.wait += 0.4;
      this.steps.unshift({ run: () => { callbacks.forEach(c => c?.complete()); this.sync(); }, delay: 0 });
    } else if (event.opcode === 55) {
      const swap = nativeCardSwap(event)!;
      const materials = hostedMaterials(this.cards, swap);
      const cards = swap.map(m => this.cards.find(c => addressKey(c) === addressKey(m.from)));
      if (cards.some(c => !c)) throw Error('Missing native SWAP card');
      // Start both original MoveAsync calls before awaiting either. Never look up
      // the second card after changing the first card's occupied address.
      const callbacks = swap.map((m, i) => this.api.beginMove({
        id: `native:${this.generation}:55:${event.index}:${i}`, cardId: cards[i]!.id,
        from: { ...m.from, controller: m.from.controller as 0 | 1 },
        to: { ...m.to, controller: m.to.controller as 0 | 1 }, position: m.to.position, deferAddress: true,
        motion: { duration: 0.2, height: 10 },
      }));
      swap.forEach((m, i) => {
        const card = cards[i]!;
        const next = { ...card, ...m.to, controller: m.to.controller as 0 | 1, code: m.code };
        Object.assign(card, visibleCard({ ...next, name: next.name ?? '' }, this.player) ? next : erasedResponseCard(next));
      });
      materials.forEach(({ card, to }) => Object.assign(card, to));
      this.sync();
      callbacks.forEach(c => c?.travel());
      this.wait += 0.2;
      this.steps.unshift({ run: () => { callbacks.forEach(c => c?.complete()); this.sync(); }, delay: 0 });
    } else if (event.opcode === 53) {
      if (bytes.length !== 10) throw Error('Invalid native POS_CHANGE');
      const to = { ...gps(5), position: bytes[9] }, code = view.getUint32(1, true) & 0x7fffffff;
      const steps = this.move(gps(5), to, code, event.index, 53, false);
      if (to.location === 4 && to.position & 5)
        steps.push({ run: () => this.onPosition?.({ ...to, code, id: `position:${event.index}` }), delay: 0.3 });
      this.steps.unshift(...steps);
    } else if (event.opcode === 64) {
      // The bundled core sends code + GPS4 (9 bytes including opcode).
      // DuelMessage reads the address then forces FaceUpAttack. The message
      // position is the destination; preserve the previous pose for the flip.
      if (bytes.length !== 9 || bytes[5] > 1 || bytes[6] !== 4) throw Error('Invalid native FLIP_SUMMONING');
      const to = { ...gps(5), position: 1 };
      const card = this.cards.find(c => addressKey(c) === addressKey(to));
      const from = { ...to, position: card?.position ?? 8 };
      const code = view.getUint32(1, true) & 0x7fffffff;
      this.steps.unshift(...this.move(from, to, code, event.index, 64, false),
        { run: () => this.onPosition?.({ ...to, code, id: `position:${event.index}` }), delay: 0 });
    } else if (event.opcode === 90) {
      const side = bytes[1] as 0 | 1,
        count = bytes[2];
      if (bytes.length !== 3 + count * 4) throw Error('Invalid native DRAW');
      const deck = this.cards
          .filter(c => c.controller === side && c.location === 1)
          .sort((a, b) => b.sequence - a.sequence),
        hand = this.cards.filter(c => c.controller === side && c.location === 2).length;
      // Original Draw starts every preHand together. Merge their callback timelines.
      const moves = Array.from({ length: count }, (_, i) => {
        const wire = view.getUint32(3 + i * 4, true);
        // As in humanPacket, only the high bit explicitly exposes an opponent's draw.
        const visible = side === this.player || !!(wire & 0x80000000);
        return {
          from: deck[i],
          to: { controller: side, location: 2, sequence: hand + i, position: visible ? 1 : 2 },
          code: visible ? wire & 0x7fffffff : 0,
        };
      });
      const timeline: Array<{ at: number; run: () => void }> = [];
      moves.forEach((m, i) => {
        if (!m.from) return;
        let at = 0;
        for (const step of this.move(m.from, m.to, m.code, event.index * 100 + i, 90, false)) {
          timeline.push({ at, run: step.run });
          at += step.delay;
        }
      });
      timeline.sort((a, b) => a.at - b.at);
      this.steps.unshift(
        ...timeline.map((step, i) => ({ run: step.run, delay: (timeline[i + 1]?.at ?? step.at) - step.at })),
      );
    } else if (event.opcode === 60 || event.opcode === 62) {
      this.steps.unshift({ run: () => {}, delay: effectDelay || 1 });
    } else if (event.opcode === 110) {
      this.steps.unshift({ run: () => {}, delay: 0.2 });
    } else if ([91, 92, 94, 100].includes(event.opcode)) {
      // DuelMessage LP handlers await 0.5 s; separate LP events must not be
      // collapsed into one Vue render and lose their individual popup.
      this.steps.unshift({ run: () => {}, delay: 0.5 });
    } else if (event.opcode === 32 || event.opcode === 34) {
      this.cards = this.cards.map(c => c.controller === bytes[1] && c.location === 1 ? erasedResponseCard(c) : c);
      this.sync();
      if (effectDelay) this.steps.unshift({ run: () => {}, delay: effectDelay });
    } else if (event.opcode === 33) {
      const { controller: side, codes } = decodeShuffleHand(decodeGameMessage(bytes, event.index), 0);
      this.cards = this.cards.map(c => c.controller === side && c.location === 2 ? erasedResponseCard(c) : c);
      this.sync();
      this.steps.unshift({ run: () => {}, delay: .14 }, { run: () => {
        for (const c of this.cards.filter(c => c.controller === side && c.location === 2))
          c.code = side === this.player ? codes[c.sequence] ?? 0 : 0;
        this.sync();
      }, delay: .16 });
    } else if (effectDelay > 0) this.steps.unshift({ run: () => {}, delay: effectDelay });
  }
  private response(plan: NativeResponsePlan) {
    if ('selectedCard' in plan) {
      const card = this.cards.find(c => addressKey(c) === addressKey(plan.selectedCard));
      if (card) { card.forSelect = true; this.sync(); }
      return;
    }
    const erased = new Set(plan.erasedCards.map(addressKey));
    this.cards = this.cards.map(card => erased.has(addressKey(card)) ? erasedResponseCard(card)
      : card.forSelect ? { ...card, forSelect: false } : card);
    this.sync(); // card-data preserves membership, current GPS and in-flight callbacks.
    this.api.dispatch({ type: 'clear-response' });
  }
  private move(
    from: CardAddress & { position?: number },
    to: CardAddress & { position?: number },
    code: number,
    index: number,
    opcode: number,
    enqueue = true,
    cinematic = false,
    reason = 0,
    silent = false,
  ): Step[] {
    // Overlay Out uses the normal 0.4-second path, starting at its host's material pose.
    if (![1, 2, 4, 8, 16, 32, 64].includes(from.location & ~128) || ![1, 2, 4, 8, 16, 32, 64].includes(to.location & ~128)) return [];
    let card = this.cards.find(c => addressKey(c) === addressKey(from));
    if (!card) {
      card = { ...from, id: `native-flight:${this.generation}:${index}`, code: 0, position: from.position ?? 2 };
      this.cards.push(card);
      this.api.dispatch({ type: 'card-create', card });
    }
    // Redacted opponent MSG_MOVE packets (single_duel.cpp / humanPacket) carry
    // wire code 0 for hidden destinations even when the departing card is
    // already public (e.g. Graveyard / face-up Banished / face-up Field).
    const sourceCode = visibleCard({ ...card, name: card.name ?? '' }, this.player) ? (code || card.code) : 0;
    const effectiveCode = code || sourceCode;
    const revealed = visibleCard({ ...to, position: to.position ?? card.position, code: effectiveCode, name: '' }, this.player);
    // MoveStart still displays the public source. Destination erasure below
    // belongs to logical membership, not to the face of the departing model.
    card.code = sourceCode;
    this.sync();
    const duration =
      opcode === 50 && (reason & 1) && (from.location & 14)
        ? 0.4
        : opcode === 53 || opcode === 64
        ? 0.2
        : opcode === 90
          ? to.controller === 0
            ? 0.5
            : 0.25
          : to.location === 2 && to.controller === 0
            ? 0.5
            : cinematic
              ? 0.8
              : 0.4;
    const height =
      opcode === 53 || opcode === 64
        ? 10
        : opcode === 90
          ? 5
          : !(from.location & 12) && to.location & 12
            ? 40
            : from.location !== 1 && to.location === 1
              ? 30
              : 20;
    const cb = silent ? undefined : this.api.beginMove({
      id: `native:${this.generation}:${opcode}:${index}`,
      cardId: card.id,
      from,
      to,
      position: to.position,
      motion: { duration, height, reason, type: card.type ?? (revealed ? this.cardType?.(code) : undefined) },
    });
    if (!cb && !silent) return [];
    const old = { ...from };
    const materials = !(from.location & 128) ? this.cards.filter(c => c !== card && c.controller === from.controller
      && c.location === (from.location | 128) && c.sequence === from.sequence) : [];
    Object.assign(card, to);
    materials.forEach(c => Object.assign(c, { controller: to.controller, location: to.location | 128, sequence: to.sequence }));
    card.code = revealed ? effectiveCode : 0;
    // Core.ArrangeCards removes from the ordered source, then inserts at the
    // destination index. SortDeckTop emits repeated top -> bottom MOVE events;
    // even a move within the same deck changes the other cards' addresses.
    if (ordered(from.location))
      for (const c of this.cards)
        if (c !== card && c.controller === old.controller && c.location === old.location && c.sequence > old.sequence)
          c.sequence--;
    if (from.location & 128)
      for (const c of this.cards)
        if (c !== card && c.controller === old.controller && c.location === old.location && c.sequence === old.sequence
          && c.position! > from.position!) c.position! -= 1;
    if (to.location & 128)
      for (const c of this.cards)
        if (c !== card && c.controller === to.controller && c.location === to.location && c.sequence === to.sequence
          && c.position! >= to.position!) c.position! += 1;
    if (ordered(to.location))
      for (const c of this.cards)
        if (c !== card && c.controller === to.controller && c.location === to.location && c.sequence >= to.sequence)
          c.sequence++;
    this.sync();
    if (!cb) return [];
    const stages: Step[] = [];
    if (pile(from.location))
      stages.push({
        run: () => {
          cb.depart();
        },
        delay: 35 / 60,
      });
    stages.push({
      run: () => {
        cb.travel();
      },
      delay: duration + (to.location === 2 && to.controller === 0 ? 0.2 : 0),
    });
    if (pile(to.location))
      stages.push({
        run: () => {
          cb.arrive();
        },
        delay: 0.5,
      });
    stages.push({
      run: () => {
        cb.complete();
        this.sync();
      },
      delay: 0,
    });
    if (enqueue) this.steps.unshift(...stages);
    return stages;
  }
}
