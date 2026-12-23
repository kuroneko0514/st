import type { DuelCardAPI } from './DuelCardAPI';
import { CardLocation, type CardAddress, type DuelCardInput } from './DuelCardRuntime';
import {
  decodeDuelRecord,
  decodeGameMessage,
  decodeReloadField,
  decodeShuffleHand,
  decodeWireMove,
  duelMessageContract as contract,
  type DuelPacket,
  type WireMove,
} from './DuelMessageProtocol';

type MoveCallbacks = NonNullable<ReturnType<DuelCardAPI['beginMove']>>;
interface Boundary {
  at: number;
  order: number;
  packet: DuelPacket;
  move: WireMove;
  cardId: string;
  id: string;
  phase: 'depart' | 'travel' | 'arrive' | 'complete';
  callbacks: MoveCallbacks;
}
const isPile = (address: CardAddress) => (address.location & (16 | 32)) !== 0;
const key = (address: CardAddress) => `${address.controller}/${address.location & 16 ? 'Grave' : 'Exclude'}`;
const allowed = new Set([2, 5, 33, 40, 41, 50, 162]);

/** Actual GPS4 messages feed the same owner-bound callbacks as animation
 * producers. Normal move boundaries are literal source durations, advanced by
 * the scene clock. No setTimeout and no inference from count differences.
 * Full Unity card geometry, UI banners and other move profiles remain separate. */
export class DuelMessageSession {
  private packets: DuelPacket[] = [];
  private cursor = 0;
  private time = 0;
  private generation = 0;
  private nextOrder = 0;
  private nearPlayer: 0 | 1 = 0;
  private boundaries: Boundary[] = [];
  private blockedMove: string | null = null;
  private waitUntil = 0;
  private handReveal?: { at: number; codes: number[] };
  private moving = new Map<string, number>();
  private history: Array<Record<string, unknown>> = [];
  private disposed = false;
  private paused = false;
  private fault: string | null = null;
  private listeners = new Set<(state: DuelMessageView) => void>();
  constructor(private api: Pick<DuelCardAPI, 'dispatch' | 'beginMove' | 'getState'>) {}

  private validate(packet: DuelPacket, nearPlayer: 0 | 1): void {
    if (!allowed.has(packet.opcode))
      throw new Error(`Unsupported stateful message ${packet.opcode}; GPS4 replay stopped explicitly`);
    if (packet.opcode === 50) {
      const move = decodeWireMove(packet, nearPlayer);
      if (
        ![move.from.location, move.to.location].every(location => [2, 16, 32].includes(location)) ||
        !(move.reason & 0x40) ||
        (move.reason & ~0x20040) !== 0
      )
        throw new Error(
          'Move requires an unaudited animation profile; only normal EFFECT/RETURN Hand/Grave/Removed is enabled',
        );
      if (![move.from.position, move.to.position].every(position => position > 0 && position <= 15))
        throw new Error('Invalid wire card position');
    } else if (packet.opcode === 162) decodeReloadField(packet, nearPlayer, 'validation');
    else if (packet.opcode === 33) decodeShuffleHand(packet, nearPlayer);
    else {
      const sizes: Record<number, number> = { 2: 6, 5: 2, 40: 1, 41: 2 };
      if (packet.payload.length !== sizes[packet.opcode]) throw new Error('Invalid message payload length');
    }
  }

  loadRecord(bytes: Uint8Array, nearPlayer: 0 | 1 = 0): void {
    if (this.disposed) throw new Error('Message session disposed');
    if (nearPlayer !== 0 && nearPlayer !== 1) throw new Error('Invalid local player perspective');
    const packets = decodeDuelRecord(bytes);
    if (!packets.length || packets[0].opcode !== 162)
      throw new Error('This verified replay profile requires an initial ReloadField');
    for (const packet of packets) this.validate(packet, nearPlayer);
    this.cancel();
    this.generation++;
    this.nearPlayer = nearPlayer;
    this.packets = packets;
    this.cursor = 0;
    this.time = this.waitUntil = 0;
    this.fault = null;
    this.history = [];
    this.paused = false;
    this.api.dispatch({ type: 'snapshot', cards: [] });
    this.notify();
  }

  /** Payload starts with GameMessage opcode; network/STOC framing is supplied
   * explicitly by the transport. This accepts real packet bytes, not event JSON. */
  receiveGameMessage(bytes: Uint8Array): void {
    if (this.disposed) throw new Error('Message session disposed');
    if (this.packets.length >= 100000) throw new Error('Message queue capacity exceeded');
    const packet = decodeGameMessage(bytes, this.packets.length);
    this.validate(packet, this.nearPlayer);
    if (!this.packets.length && packet.opcode !== 162) throw new Error('Initial ReloadField is required');
    this.packets.push(packet);
    this.notify();
  }

  setPaused(value: boolean): void {
    if (typeof value !== 'boolean') throw new Error('Invalid pause state');
    this.paused = value;
    this.notify();
  }
  get isPaused(): boolean {
    return this.paused;
  }
  subscribe(listener: (state: DuelMessageView) => void): () => void {
    if (this.disposed) return () => {};
    this.listeners.add(listener);
    listener(this.inspect());
    return () => this.listeners.delete(listener);
  }
  private notify(): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(this.inspect());
      } catch (error) {
        console.error('[DuelMessages] Listener failed', error);
      }
    }
  }
  private trace(data: Record<string, unknown>): void {
    this.history.push({ at: this.time, ...data });
    if (this.history.length > 4096) this.history.shift();
  }

  private cardData(): DuelCardInput[] {
    const state = this.api.getState();
    if (!state || state.disposed) throw new Error('Card consumer is no longer available');
    return state.cards.map(({ buttons: _buttons, ...card }) => card);
  }
  private reconcile(cards: DuelCardInput[]): void {
    // OcgCore.ArrangeCards: controller, hand first, location|Overlay descending,
    // then source sequence. Non-field piles compact without changing identity.
    cards.sort(
      (a, b) =>
        a.controller - b.controller ||
        (a.location === 2 && b.location !== 2 ? -1 : a.location !== 2 && b.location === 2 ? 1 : 0) ||
        (b.location | 128) - (a.location | 128) ||
        a.sequence - b.sequence ||
        (a.position ?? 0) - (b.position ?? 0),
    );
    let previous = '',
      sequence = 0;
    for (const card of cards) {
      const group = `${card.controller}/${card.location | 128}`;
      if (group !== previous) sequence = 0;
      if (!(card.location & (CardLocation.Monster | CardLocation.Spell))) card.sequence = sequence;
      if (!(card.location & CardLocation.Overlay)) sequence++;
      previous = group;
    }
    this.api.dispatch({ type: 'card-data', cards });
  }

  private nextToPile(): { address: CardAddress; moving: number } | null {
    const packet = this.packets[this.cursor];
    if (packet?.opcode !== 50) return null;
    const move = decodeWireMove(packet, this.nearPlayer);
    return isPile(move.to) ? { address: move.to, moving: this.moving.get(key(move.to)) ?? 0 } : null;
  }

  private startMove(packet: DuelPacket): void {
    const move = decodeWireMove(packet, this.nearPlayer),
      cards = this.cardData();
    const card = cards.find(
      card =>
        card.controller === move.from.controller &&
        card.location === move.from.location &&
        card.sequence === move.from.sequence,
    );
    if (!card) throw new Error(`No stable card at native Move source (packet ${packet.index})`);
    if (move.from.location === move.to.location && ![2].includes(move.to.location)) {
      Object.assign(card, move.to, { code: move.code });
      this.reconcile(cards);
      this.trace({ packet: packet.index, offset: packet.offset, phase: 'state-only', cardId: card.id });
      return;
    }
    // SyncNextMoveState inspects the next package before MoveAsync increments
    // destination counters, including when the next package targets the other side.
    const next = this.nextToPile();
    const toNewPile =
      (move.from.location !== 16 && move.to.location === 16) || (move.from.location !== 32 && move.to.location === 32);
    const concurrent = toNewPile && next !== null && next.moving < contract.batch_limit;
    const id = `messages:${this.generation}:${packet.index}`;
    const callbacks = this.api.beginMove({
      id,
      cardId: card.id,
      from: move.from,
      to: move.to,
      position: move.to.controller === 0 && move.to.location === 2 ? 1 : move.to.position,
    });
    if (!callbacks) throw new Error('Move identity was rejected');
    const current = this.cardData().find(value => value.id === card.id)!;
    current.code = move.code;
    this.reconcile(this.cardData().map(value => (value.id === current.id ? current : value)));
    if (isPile(move.to)) this.moving.set(key(move.to), (this.moving.get(key(move.to)) ?? 0) + 1);
    const fromDuration = isPile(move.from) ? contract.timing.from_pile : 0;
    const nearHand = move.to.location === 2 && move.to.controller === 0;
    const travelDuration = nearHand ? contract.timing.near_hand_move : contract.timing.normal_move;
    const phases: Array<[Boundary['phase'], number]> = [
      ...(isPile(move.from) ? [['depart', 0] as [Boundary['phase'], number]] : []),
      ['travel', fromDuration],
      ...(isPile(move.to) ? [['arrive', fromDuration + travelDuration] as [Boundary['phase'], number]] : []),
      [
        'complete',
        fromDuration +
          travelDuration +
          (isPile(move.to) ? contract.timing.to_pile : 0) +
          (nearHand ? contract.timing.near_hand_appeal : 0),
      ],
    ];
    for (const [phase, delay] of phases)
      this.boundaries.push({
        at: this.time + delay,
        order: this.nextOrder++,
        packet,
        move,
        cardId: card.id,
        id,
        phase,
        callbacks,
      });
    this.boundaries.sort((a, b) => a.at - b.at || a.order - b.order);
    if (!concurrent) this.blockedMove = id;
    this.trace({
      packet: packet.index,
      offset: packet.offset,
      phase: 'begin',
      cardId: card.id,
      moveId: id,
      from: move.from,
      to: move.to,
      concurrent,
    });
  }

  private setHandCodes(controller: number, codes: readonly number[]) {
    const cards = this.cardData();
    for (const card of cards) if (card.controller === controller && card.location === 2) {
      card.code = codes[card.sequence] ?? 0;
      card.name = '';
      card.type = card.alias = card.race = undefined;
      card.renamed = undefined;
    }
    this.reconcile(cards);
  }

  private pump(): void {
    while (
      !this.disposed &&
      !this.fault &&
      !this.blockedMove &&
      this.time + 1e-10 >= this.waitUntil &&
      this.cursor < this.packets.length
    ) {
      const packet = this.packets[this.cursor++];
      try {
        if (packet.opcode === 50) this.startMove(packet);
        else if (packet.opcode === 162) {
          this.cancel();
          this.waitUntil = this.time;
          this.api.dispatch({
            type: 'snapshot',
            cards: decodeReloadField(packet, this.nearPlayer, `messages:${this.generation}:${packet.index}`),
          });
        } else if (packet.opcode === 33) {
          const { controller, codes } = decodeShuffleHand(packet, this.nearPlayer);
          this.setHandCodes(controller, []);
          if (controller === 0) this.handReveal = { at: this.time + 0.14, codes };
          this.waitUntil = this.time + 0.14 + 0.16; // GameMessage_ShuffleHand's two source waits.
        } else this.api.dispatch({ type: 'clear-response' });
        if (packet.opcode !== 50)
          this.trace({ packet: packet.index, offset: packet.offset, opcode: packet.opcode, phase: 'message' });
      } catch (error) {
        this.fault = String(error);
        this.trace({ packet: packet.index, phase: 'fault', reason: this.fault });
      }
    }
  }

  private fire(boundary: Boundary): void {
    const { callbacks, move, phase, packet } = boundary;
    let suppressed = false,
      count: number | null = null;
    if (phase === 'arrive') {
      count = this.moving.get(key(move.to)) ?? 0;
      const next = this.nextToPile();
      suppressed =
        count < contract.batch_limit &&
        next !== null &&
        next.address.controller === move.to.controller &&
        next.address.location === move.to.location;
      callbacks.arrive(suppressed);
      this.moving.set(key(move.to), Math.max(0, count - 1));
    } else callbacks[phase]();
    if (phase === 'complete' && this.blockedMove === boundary.id) this.blockedMove = null;
    this.trace({
      packet: packet.index,
      offset: packet.offset,
      phase,
      cardId: boundary.cardId,
      moveId: boundary.id,
      suppressed,
      movingToCount: count,
      nextOpcode: this.packets[this.cursor]?.opcode ?? null,
    });
  }

  advance(delta: number, simulate: (step: number) => void): void {
    if (!Number.isFinite(delta) || delta < 0) throw new Error('Invalid message timeline delta');
    if (this.disposed || this.paused) {
      simulate(delta);
      return;
    }
    // Fast path: when no replay packets or move boundaries are pending (e.g. live
    // native duel mode), step simulation exactly once without redundant simulate(0)
    // or per-frame listener/history cloning.
    if (
      this.cursor >= this.packets.length &&
      this.boundaries.length === 0 &&
      this.time + 1e-10 >= this.waitUntil
    ) {
      this.time += delta;
      simulate(delta);
      return;
    }
    const target = this.time + delta;
    let firedAfterStep = false;
    while (true) {
      if (this.handReveal && this.handReveal.at <= this.time + 1e-10) {
        const { codes } = this.handReveal;
        this.handReveal = undefined;
        this.setHandCodes(0, codes);
        firedAfterStep = true;
      }
      this.pump();
      while (this.boundaries.length && this.boundaries[0].at <= this.time + 1e-10) {
        this.fire(this.boundaries.shift()!);
        this.pump();
        firedAfterStep = true;
      }
      if (this.time >= target) break;
      const next = Math.min(
        target,
        this.boundaries[0]?.at ?? Infinity,
        this.handReveal?.at ?? Infinity,
        this.waitUntil > this.time + 1e-10 ? this.waitUntil : Infinity,
      );
      firedAfterStep = false;
      simulate(next - this.time);
      this.time = next;
    }
    if (firedAfterStep) simulate(0);
    if (this.listeners.size > 0) this.notify();
  }
  cancel(): void {
    this.handReveal = undefined;
    const owners = new Map(this.boundaries.map(boundary => [boundary.id, boundary.callbacks]));
    for (const callbacks of owners.values()) callbacks.cancel();
    this.boundaries = [];
    this.blockedMove = null;
    this.moving.clear();
  }
  inspect() {
    return {
      time: this.time,
      packets: this.packets.length,
      consumed: this.cursor,
      active: new Set(this.boundaries.map(value => value.id)).size,
      pendingBoundaries: this.boundaries.length,
      paused: this.paused,
      fault: this.fault,
      complete:
        this.cursor === this.packets.length && this.boundaries.length === 0 && this.time + 1e-10 >= this.waitUntil,
      nearPlayer: this.nearPlayer,
      movingTo: Object.fromEntries(this.moving),
      history: structuredClone(this.history),
      disposed: this.disposed,
      full_card_flight_verified: false,
      full_message_ui_timing_verified: false,
    };
  }
  dispose(): void {
    if (this.disposed) return;
    this.cancel();
    this.disposed = true;
    this.packets = [];
    this.listeners.clear();
  }
}
export type DuelMessageView = ReturnType<DuelMessageSession['inspect']>;
