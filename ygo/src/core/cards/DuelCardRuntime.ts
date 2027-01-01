import type { GraveCounts, GraveSide, GraveZone } from '../renderer/GraveModel';

/** Source YGOSharp CardLocation values. Overlay remains a flag, not a pile. */
export const CardLocation = {
  Unknown: 0,
  Deck: 1,
  Hand: 2,
  Monster: 4,
  Spell: 8,
  Grave: 16,
  Removed: 32,
  Extra: 64,
  Overlay: 128,
  Onfield: 12,
  Field: 256,
  Pendulum: 512,
  Search: 2048,
} as const;
export function showsCardFront(card: { code: number; controller: number; location: number; position?: number }, viewer = 0) {
  if (!card.code) return false;
  if ((card.location & 128) || card.location === 16) return true;
  if (card.location === 2 && card.controller === viewer) return true;
  if (card.location === 1 || card.location === 64 || card.location === 2) return !!((card.position ?? 0) & 5);
  return !((card.position ?? 1) & 10);
}

export interface CardAddress {
  controller: 0 | 1;
  location: number;
  sequence: number;
}
export interface DuelCardInput extends CardAddress {
  id: string;
  code: number;
  name?: string;
  alias?: number;
  race?: number;
  type?: number;
  renamed?: boolean;
  position?: number;
  temporary?: boolean;
  disabled?: boolean;
  forSelect?: boolean;
}
export interface CardAction {
  id: string;
  type: 'Activate' | 'SpSummon' | 'Other';
  label: string;
  highlight?: 'blue' | 'yellow';
}
export interface DuelCard extends DuelCardInput {
  position: number;
  buttons: CardAction[];
}
export interface CardActionRequest {
  responseId: string;
  cardId: string;
  actionId: string;
}
export interface GraveCardSink {
  setCounts(side: GraveSide, counts: GraveCounts): void;
  setHint(side: GraveSide, zone: GraveZone, on: boolean): void;
  showHint(side: GraveSide, zone: GraveZone): boolean;
  playEffect(side: GraveSide, zone: GraveZone, isIn: boolean): boolean;
  cancelEffects(side: GraveSide): void;
}
export type CardMovePhase = 'begun' | 'depart' | 'travel' | 'arrive';
interface CardMove {
  id: string;
  cardId: string;
  from: CardAddress;
  to: CardAddress;
  phase: CardMovePhase;
  targetPosition?: number;
  motion?: { duration: number; height: number; gather?: [number, number, number]; reason?: number; type?: number };
}
export type DuelCardEvent =
  | { type: 'snapshot'; cards: DuelCardInput[] }
  | { type: 'card-data'; cards: DuelCardInput[] }
  | { type: 'card-create'; card: DuelCardInput }
  | { type: 'card-remove'; id: string }
  | { type: 'response'; id: string; actions: Array<{ cardId: string; buttons: CardAction[] }>; returnAction?: boolean }
  | { type: 'clear-response' }
  | { type: 'permissions'; cantCheckGrave: boolean }
  | {
      type: 'move-begin';
      id: string;
      cardId: string;
      from: CardAddress;
      to: CardAddress;
      position?: number;
      deferAddress?: boolean;
      motion?: { duration: number; height: number; gather?: [number, number, number]; reason?: number; type?: number };
    }
  | { type: 'move-depart' | 'move-travel' | 'move-complete' | 'move-cancel'; id: string }
  | { type: 'move-arrive'; id: string; nextMessageIsMovingToSamePile?: boolean };
interface CardListState {
  side: GraveSide;
  zone: GraveZone;
  layout: 'single' | 'triple';
  filter: 'Activate' | 'SpSummon' | null;
  selectedCardId: string | null;
}
const sides = ['near', 'far'] as const;
const zones = ['Grave', 'Exclude'] as const;
const clone = <T>(value: T): T => structuredClone(value);
const identityValue = <T>(value: T): T => value;
function copyButtons(buttons: readonly CardAction[] | undefined): CardAction[] {
  return buttons ? buttons.map(button => ({ ...button })) : [];
}
function shallowCopyCardInput(input: DuelCardInput): DuelCardInput {
  const copy: Record<string, unknown> = { ...input };
  for (const key of Object.keys(copy)) {
    const val = copy[key];
    if (Array.isArray(val)) {
      copy[key] = val.map(item => (item && typeof item === 'object' ? { ...item } : item));
    }
  }
  return copy as unknown as DuelCardInput;
}
function shallowCopyDuelCard(card: DuelCard): DuelCard {
  return {
    ...shallowCopyCardInput(card),
    position: card.position,
    buttons: copyButtons(card.buttons),
  };
}
function shallowCopyMove(move: CardMove): CardMove {
  return {
    id: move.id,
    cardId: move.cardId,
    from: copyAddress(move.from),
    to: copyAddress(move.to),
    phase: move.phase,
    ...(move.targetPosition !== undefined ? { targetPosition: move.targetPosition } : {}),
    ...(move.motion
      ? {
          motion: {
            ...move.motion,
            ...(move.motion.gather ? { gather: [...move.motion.gather] as [number, number, number] } : {}),
          },
        }
      : {}),
  };
}
const integer = (value: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= 0 && value <= max;
function identity(value: string): void {
  if (typeof value !== 'string' || !value.length) throw new Error('Missing card/event identity');
}
function address(value: CardAddress): void {
  if (!value || ![0, 1].includes(value.controller) || !integer(value.location, 4095) || !integer(value.sequence))
    throw new Error('Invalid card address');
}
const copyAddress = (value: CardAddress): CardAddress => ({
  controller: value.controller,
  location: value.location,
  sequence: value.sequence,
});
function same(a: CardAddress, b: CardAddress): boolean {
  return a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
}
function pile(p: CardAddress): { side: GraveSide; zone: GraveZone } | null {
  const zone = p.location & CardLocation.Grave ? 'Grave' : p.location & CardLocation.Removed ? 'Exclude' : null;
  return zone ? { side: p.controller === 0 ? 'near' : 'far', zone } : null;
}

/** Shared card/list state. Move phases are supplied by the actual animation
 * producer: no guessed timers or count-diff-to-effect inference. Source ToGrave
 * and ToExclude deliberately call PlayGraveEffect(p, false), as does FromGrave. */
export class DuelCardRuntime {
  private cards = new Map<string, DuelCard>();
  private moves = new Map<string, CardMove>();
  private completed = new Set<string>();
  private responseId: string | null = null;
  private returnAction = false;
  private cantCheckGrave = false;
  private pendingAction: CardActionRequest | null = null;
  private list: CardListState | null = null;
  private revision = 0;
  private disposed = false;
  private counts = { near: { Grave: 0, Exclude: 0 }, far: { Grave: 0, Exclude: 0 } };
  private listeners = new Set<(state: DuelCardView) => void>();
  onActionRequest?: (request: CardActionRequest) => boolean;

  constructor(
    private sink: GraveCardSink,
    private audio: (name: 'SE_DUEL_ACTIVE_POSSIBLE' | 'SE_DUEL_SELECT') => void = () => {},
  ) {}

  private notify(): void {
    if (this.disposed) return;
    this.revision++;
    const listeners = [...this.listeners];
    if (!listeners.length) return;
    const snapshot = this.inspect();
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch (error) {
        console.error('[DuelCards] State listener failed', error);
      }
    }
  }

  subscribe(listener: (state: DuelCardView) => void): () => void {
    if (this.disposed) return () => {};
    this.listeners.add(listener);
    listener(this.inspect());
    return () => this.listeners.delete(listener);
  }

  private zoneCards(side: GraveSide, zone: GraveZone, list = false): DuelCard[] {
    const location = zone === 'Grave' ? CardLocation.Grave : CardLocation.Removed;
    // OcgCore count/ShowBgHint/DuelButton use location flags. GCS_GetLocationCards
    // instead requires an exact location and excludes tempCards.
    return [...this.cards.values()].filter(
      card =>
        card.controller === (side === 'near' ? 0 : 1) &&
        (list ? !card.temporary && card.location === location : (card.location & location) > 0),
    );
  }

  private syncCounts(): void {
    for (const side of sides) {
      const counts = { Grave: this.zoneCards(side, 'Grave').length, Exclude: this.zoneCards(side, 'Exclude').length };
      this.counts[side] = counts;
      this.sink.setCounts(side, counts);
    }
  }

  private syncHints(burst: boolean): void {
    let haveHint = false;
    for (const side of sides)
      for (const zone of zones) {
        const on = this.zoneCards(side, zone).some(card => card.buttons.length > 0);
        this.sink.setHint(side, zone, on);
        if (on && burst) haveHint = this.sink.showHint(side, zone) || haveHint;
      }
    if (haveHint) this.audio('SE_DUEL_ACTIVE_POSSIBLE');
  }

  private clearResponse(): void {
    this.responseId = null;
    this.returnAction = false;
    this.pendingAction = null;
    for (const card of this.cards.values()) card.buttons = [];
    if (this.list) this.list.filter = null;
    this.syncHints(false); // CloseBgHint does not cancel existing activation bursts.
  }

  private validateCards(inputs: DuelCardInput[], preserveButtons: boolean): Map<string, DuelCard> {
    const cards = new Map<string, DuelCard>();
    for (const input of inputs) {
      identity(input.id);
      address(input);
      if (
        cards.has(input.id) ||
        !integer(input.code) ||
        (input.name !== undefined && typeof input.name !== 'string') ||
        (input.alias !== undefined && !integer(input.alias)) ||
        (input.race !== undefined && !integer(input.race)) ||
        (input.renamed !== undefined && typeof input.renamed !== 'boolean') ||
        (input.forSelect !== undefined && typeof input.forSelect !== 'boolean') ||
        (input.position !== undefined && !integer(input.position, input.location & CardLocation.Overlay ? 255 : 15)) ||
        (input.temporary !== undefined && typeof input.temporary !== 'boolean')
      )
        throw new Error('Invalid/duplicate card snapshot');
      cards.set(input.id, {
        ...shallowCopyCardInput(input),
        position: input.position ?? 1,
        buttons: preserveButtons ? copyButtons(this.cards.get(input.id)?.buttons) : [],
      });
    }
    return cards;
  }

  dispatch(event: DuelCardEvent): boolean {
    if (this.disposed) return false;
    switch (event.type) {
      case 'snapshot': {
        const cards = this.validateCards(event.cards, false);
        this.cards = cards;
        for (const move of this.moves.values()) this.finishMove(move);
        // Retain completed IDs across resync: delayed animation callbacks must
        // not resurrect a previously used move ID.
        this.list = null;
        this.clearResponse();
        for (const side of sides) this.sink.cancelEffects(side);
        this.syncCounts();
        break;
      }
      case 'card-data': {
        const cards = this.validateCards(event.cards, true);
        if (cards.size !== this.cards.size || [...cards.keys()].some(id => !this.cards.has(id)))
          throw new Error('Card data cannot change identity membership');
        this.cards = cards; // Source ArrangeCards compacts sequences during moves.
        this.syncHints(false);
        break;
      }
      case 'card-create':
        this.cards = this.validateCards([...this.cards.values(), event.card], true);
        this.syncCounts();
        break;
      case 'card-remove':
        this.cards.delete(event.id);
        this.syncCounts();
        break;
      case 'response': {
        identity(event.id);
        if (event.id === this.responseId) return false;
        if (event.returnAction !== undefined && typeof event.returnAction !== 'boolean')
          throw new Error('Invalid response mode');
        const entries = new Map<string, CardAction[]>();
        for (const entry of event.actions) {
          if (!this.cards.has(entry.cardId) || entries.has(entry.cardId))
            throw new Error('Unknown/duplicate response card');
          const ids = new Set<string>();
          for (const button of entry.buttons) {
            identity(button.id);
            if (
              ids.has(button.id) ||
              !['Activate', 'SpSummon', 'Other'].includes(button.type) ||
              typeof button.label !== 'string'
            )
              throw new Error('Invalid response action');
            ids.add(button.id);
          }
          entries.set(entry.cardId, clone(entry.buttons));
        }
        this.clearResponse();
        this.responseId = event.id;
        this.returnAction = event.returnAction ?? false;
        for (const [id, buttons] of entries) this.cards.get(id)!.buttons = buttons;
        this.syncHints(true);
        break;
      }
      case 'clear-response':
        for (const card of this.cards.values()) if (card.forSelect) card.forSelect = false;
        this.clearResponse();
        break;
      case 'permissions':
        if (typeof event.cantCheckGrave !== 'boolean') throw new Error('Invalid grave visibility permission');
        this.cantCheckGrave = event.cantCheckGrave;
        if (this.cantCheckGrave) this.list = null; // PlayerHint calls CardList.Hide, regardless of its current zone.
        break;
      case 'move-begin': {
        identity(event.id);
        address(event.from);
        address(event.to);
        if (this.moves.has(event.id) || this.completed.has(event.id)) return false;
        const card = this.cards.get(event.cardId);
        if (!card || !same(card, event.from)) throw new Error('Stale card move');
        if (event.position !== undefined && !integer(event.position, event.to.location & CardLocation.Overlay ? 255 : 15)) throw new Error('Invalid move position');
        if (
          event.motion &&
          (!Number.isFinite(event.motion.duration) ||
            event.motion.duration <= 0 ||
            !Number.isFinite(event.motion.height) ||
            (event.motion.gather !== undefined &&
              (event.motion.gather.length !== 3 || !event.motion.gather.every(Number.isFinite))))
        )
          throw new Error('Invalid source motion profile');
        this.moves.set(event.id, {
          id: event.id,
          cardId: card.id,
          from: copyAddress(event.from),
          to: copyAddress(event.to),
          phase: 'begun',
          ...(event.deferAddress ? { targetPosition: event.position } : {}),
          ...(event.motion ? { motion: clone(event.motion) } : {}),
        });
        // A simultaneous permutation commits every GPS in one card-data packet.
        if (!event.deferAddress) {
          Object.assign(card, copyAddress(event.to));
          if (event.position !== undefined) card.position = event.position;
        }
        card.buttons = [];
        this.syncHints(false);
        break;
      }
      case 'move-depart':
      case 'move-travel':
      case 'move-arrive':
      case 'move-complete':
      case 'move-cancel': {
        const move = this.moves.get(event.id);
        if (!move) return false; // Late or repeated callbacks after completion/resync/disposal.
        const from = pile(move.from),
          to = pile(move.to);
        if (event.type === 'move-cancel') {
          // Authoritative GPS stays committed; cancellation only invalidates
          // remaining callbacks. Already played effects keep their own lifetime.
          this.finishMove(move);
          this.syncCounts();
          break;
        }
        if (event.type === 'move-depart') {
          if (from && move.phase !== 'begun') return false;
          if (!from || move.phase !== 'begun') throw new Error('Invalid departure boundary');
          move.phase = 'depart';
          this.sink.playEffect(from.side, from.zone, false);
        } else if (event.type === 'move-travel') {
          if (move.phase === 'travel' || move.phase === 'arrive') return false;
          if (move.phase !== (from ? 'depart' : 'begun')) throw new Error('Invalid MoveStartAction boundary');
          move.phase = 'travel';
          if (from) this.syncCounts();
        } else if (event.type === 'move-arrive') {
          if (
            event.nextMessageIsMovingToSamePile !== undefined &&
            typeof event.nextMessageIsMovingToSamePile !== 'boolean'
          )
            throw new Error('Invalid source batch flag');
          if (move.phase === 'arrive') return false;
          if (!to || move.phase !== 'travel') throw new Error('Invalid arrival boundary');
          move.phase = 'arrive';
          if (!event.nextMessageIsMovingToSamePile) this.sink.playEffect(to.side, to.zone, false);
        } else {
          if (move.phase !== (to ? 'arrive' : 'travel')) throw new Error('Invalid MoveEndAction boundary');
          this.finishMove(move);
          if (to) this.syncCounts();
        }
        break;
      }
      default:
        throw new Error('Unknown DuelCard event');
    }
    this.refreshListSelection();
    this.notify();
    return true;
  }

  private finishMove(move: CardMove): void {
    this.moves.delete(move.id);
    this.completed.add(move.id);
    if (this.completed.size > 512) this.completed.delete(this.completed.values().next().value!);
  }

  openList(side: GraveSide, zone: GraveZone): boolean {
    if (this.disposed) return false;
    if (!sides.includes(side) || !zones.includes(zone)) throw new Error('Invalid card list zone');
    this.audio('SE_DUEL_SELECT');
    if (zone === 'Grave' && this.cantCheckGrave) return false;
    this.list = { side, zone, layout: 'single', filter: null, selectedCardId: null };
    this.notify();
    return true;
  }

  closeList(): void {
    if (this.disposed || !this.list) return;
    this.list = null;
    this.notify();
  }
  toggleLayout(): void {
    if (this.disposed || !this.list) return;
    this.list.layout = this.list.layout === 'single' ? 'triple' : 'single';
    this.notify();
  }
  filterList(type: 'Activate' | 'SpSummon' | null): boolean {
    if (this.disposed || !this.list || (type !== null && !this.listGroups().includes(type))) return false;
    this.list.filter = type;
    this.list.selectedCardId = null;
    this.notify();
    return true;
  }
  selectCard(id: string): boolean {
    if (this.disposed || !this.list || !this.listCards().some(card => card.id === id)) return false;
    this.list.selectedCardId = id;
    this.notify();
    return true;
  }
  choose(cardId: string, actionId: string): boolean {
    const card = this.cards.get(cardId);
    if (
      this.disposed ||
      !this.responseId ||
      this.pendingAction ||
      !card?.buttons.some(button => button.id === actionId) ||
      [...this.moves.values()].some(move => move.cardId === cardId) ||
      !this.onActionRequest
    )
      return false;
    const request = { responseId: this.responseId, cardId, actionId };
    this.pendingAction = request;
    let accepted = false;
    try {
      accepted = this.onActionRequest(clone(request));
    } finally {
      if (!accepted && this.pendingAction === request) this.pendingAction = null;
      this.notify();
    }
    return accepted;
  }
  private listGroups(): Array<'Activate' | 'SpSummon'> {
    if (!this.list || this.returnAction) return [];
    const cards = this.zoneCards(this.list.side, this.list.zone);
    return (['Activate', 'SpSummon'] as const).filter(type =>
      cards.some(card => card.buttons.some(button => button.type === type)),
    );
  }
  private listCards(): DuelCard[] {
    if (!this.list) return [];
    const { side, zone, filter } = this.list;
    // Source CardList positions items with the last canonical card at the top.
    return this.zoneCards(side, zone, !filter)
      .filter(card => !filter || card.buttons.some(button => button.type === filter))
      .reverse();
  }
  private refreshListSelection(): void {
    if (!this.list) return;
    if (this.list.filter && !this.listGroups().includes(this.list.filter)) this.list.filter = null;
    if (!this.listCards().some(card => card.id === this.list!.selectedCardId)) this.list.selectedCardId = null;
  }
  actionAnchor(address: { controller: number; location: number; sequence: number }) {
    let current: Readonly<DuelCardInput> | undefined;
    let handCount = 0;
    for (const card of this.cards.values()) {
      if (card.controller !== address.controller) continue;
      if (card.location === CardLocation.Hand) handCount++;
      if (card.location === address.location && card.sequence === address.sequence) current = card;
    }
    return { current, handCount };
  }
  inspect() {
    return identityValue({
      revision: this.revision,
      cards: [...this.cards.values()].map(shallowCopyDuelCard),
      counts: { near: { ...this.counts.near }, far: { ...this.counts.far } },
      responseId: this.responseId,
      returnAction: this.returnAction,
      cantCheckGrave: this.cantCheckGrave,
      pendingAction: this.pendingAction ? { ...this.pendingAction } : null,
      moves: [...this.moves.values()].map(shallowCopyMove),
      list: this.list ? { ...this.list, cards: this.listCards().map(shallowCopyDuelCard), groups: this.listGroups() } : null,
      disposed: this.disposed,
    });
  }
  dispose(): void {
    if (this.disposed) return;
    this.clearResponse();
    this.disposed = true;
    this.moves.clear();
    this.cards.clear();
    this.completed.clear();
    this.list = null;
    this.listeners.clear();
    this.onActionRequest = undefined;
  }
}
export type DuelCardView = ReturnType<DuelCardRuntime['inspect']>;
