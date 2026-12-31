import { decodeGameMessage, decodeReloadField } from '../cards/DuelMessageProtocol';
import { hostedMaterials, nativeCardSwap } from './NativeCardSwap';
import { nativeSetShuffle } from './SourceSetShuffle';
import { sourceCardQueryRows } from './SourceCardQueryValues';
import type { NativeState } from './NativeDuelClient';
import { sourceLogPileSwap } from './SourceDuelLogPileSwap';
import { sourceDuelSelectCleanup, type SourceDuelSelectCleanupPlan } from './SourceDuelSelectCleanup';
import { sourceLogAddressKey as key, type SourceLogAddress as Address, type SourceLogCard as Card,
  type SourceLogCatalog as Catalog } from './SourceDuelLogTypes';

export interface SourceLogMove { index: number; reason: number; from: Address; to: Address; card: Card }
export interface SourceLogContext {
  turn: number; phase: number; masterRule: number; lastMoveReason: number; lastSpSummonReason: number;
  lastMove?: SourceLogMove;
}
type Event = NonNullable<NativeState['fieldEvents']>[number];
type Snapshot = { version: number; context: SourceLogContext };

/** Store writes per address/ID. Unchanged values are shared by all surrounding
 * boundaries, and a historical lookup visits only that key's revisions. */
class CardHistory {
  private current = new Map<string, Card>();
  private changes = new Set<string>();
  private history = new Map<string, { version: number; card?: Card }[]>();

  get(key: string) { return this.current.get(key); }
  has(key: string) { return this.current.has(key); }
  values() { return this.current.values(); }
  set(key: string, card: Card) { this.current.set(key, card); this.changes.add(key); }
  delete(key: string) { if (this.current.delete(key)) this.changes.add(key); }
  clear() {
    for (const key of this.current.keys()) this.changes.add(key);
    this.current.clear();
  }
  commit(version: number) {
    for (const key of this.changes) {
      const card = this.current.get(key), revisions = this.history.get(key) ?? [];
      if (revisions.at(-1)?.card === card) continue;
      revisions.push({ version, card });
      this.history.set(key, revisions);
    }
    this.changes.clear();
  }
  at(key: string, version: number) {
    const revisions = this.history.get(key);
    if (!revisions) return;
    let first = 0, end = revisions.length;
    while (first < end) {
      const middle = (first + end) >>> 1;
      if (revisions[middle].version <= version) first = middle + 1;
      else end = middle;
    }
    return revisions[first - 1]?.card;
  }
  *cardsAt(version: number) {
    for (const key of this.history.keys()) {
      const card = this.at(key, version);
      if (card) yield card;
    }
  }
}
const identityOpcodes = new Set([4, 5, 6, 7, 15, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42,
  50, 53, 54, 55, 60, 62, 64, 70, 90, 162]);
const faceUp = (p: Address) => !(p.location & 128) && !!(p.position & 5);
const publicPlace = (p: Address) => !!(p.location & 128) || p.location === 16
  || ([4, 8, 32, 64].includes(p.location) && faceUp(p));
export function hiddenOpponentCard(p: Address, viewer: number) {
  return p.controller !== viewer && [4, 8, 32, 64].includes(p.location) && !!(p.position & 10);
}
const emptyCatalog: Catalog = new Map();
type TimelineCache = { session: string; initial: string; viewer: number; catalog: Catalog; revealAll: boolean;
  signatures: string[]; timeline: ReturnType<typeof createSourceLogTimeline> };
const timelines: TimelineCache[] = [];
export function releaseSourceLogTimelines(session: string) {
  for (let i = timelines.length - 1; i >= 0; i--) if (timelines[i].session === session) timelines.splice(i, 1);
}
// A displayed prefix is read by several consumers. Avoid serializing the same
// (potentially large query) raw string on every read, while still detecting
// in-place edits and preserving equality for cloned event objects.
const eventSignatures = new WeakMap<Event, {
  index: number; opcode: number; raw: string; viewer: number | undefined; cardId: string | undefined;
  phase: string | undefined; player: number | undefined; value: string;
}>();
function signature(event: Event): string {
  const viewer = event.sourceSelection?.viewer, cardId = event.sourceSelection?.card.id,
    phase = event.sourceResponse?.phase, player = event.sourceResponse?.player;
  const cached = eventSignatures.get(event);
  if (cached && cached.index === event.index && cached.opcode === event.opcode && cached.raw === event.raw
    && cached.viewer === viewer && cached.cardId === cardId && cached.phase === phase && cached.player === player)
    return cached.value;
  const value = JSON.stringify([event.index, event.opcode, event.raw, viewer, cardId, phase, player]);
  eventSignatures.set(event, { index: event.index, opcode: event.opcode, raw: event.raw, viewer, cardId, phase, player, value });
  return value;
}
export function sourceLogBytes(event: Event, lengths?: readonly number[]): Uint8Array {
  if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid source log card raw');
  const b = Uint8Array.from(event.raw.match(/../g)!, v => parseInt(v, 16));
  if (b[0] !== event.opcode || (lengths && !lengths.includes(b.length))) throw Error('Invalid source log card message');
  return b;
}
/** Original Confirm readers: legacy GPS3 blocks, with the extra live/YRP2 byte in 31.
 * ConfirmCards explicitly rejects zero count; ConfirmDecktop/Extratop just loop zero times. */
export function sourceLogConfirmBytes(event: Event) {
  if (![30, 31, 42].includes(event.opcode)) throw Error('Invalid source log confirmation opcode');
  const bytes = sourceLogBytes(event);
  let start = 3, count = bytes[2];
  if (event.opcode === 31 && bytes.length !== start + count * 7) { start = 4; count = bytes[3]; }
  if (bytes.length < start || bytes[1] > 1 || bytes.length !== start + count * 7
    || (event.opcode === 31 && count === 0)) throw Error('Invalid source log card confirmation');
  return { bytes, start, count, player: bytes[1] };
}
export function sourceConfirmationVisible(opcode: number, viewer: number, packet: ReturnType<typeof sourceLogConfirmBytes>) {
  return opcode !== 31 || packet.player === viewer || packet.bytes[packet.start + 5] !== 1;
}
export function sourceLogGPS(b: Uint8Array, at: number): Address {
  if (at + 4 > b.length || b[at] > 1) throw Error('Invalid source log card GPS4');
  const p = { controller: b[at], location: b[at + 1], sequence: b[at + 2], position: b[at + 3] };
  // card::get_info_location uses the host's current zone OR Overlay, including Extra|Overlay (0xc0).
  if (![0, 1, 2, 4, 8, 16, 32, 64].includes(p.location & ~128)) throw Error('Invalid source log card location');
  return p;
}
/** Only chronological raw bytes supply identity. Final query cards and their names are never read.
 * Snapshots are immutable values: subsequent reveal/erase/move cannot rewrite an earlier row. */
export function sourceLogCardTimeline(state: NativeState | null, viewer = 0, catalog: Catalog = emptyCatalog, revealAll = false) {
  const events = state?.session ? state.fieldEvents ?? [] : [];
  const initial = state?.sourceInitialCounts === undefined ? 'missing' : JSON.stringify(state.sourceInitialCounts);
  const signatures = events.map(signature);
  let entry = timelines.find(row => row.session === (state?.session ?? '') && row.initial === initial
    && row.viewer === viewer && row.catalog === catalog && row.revealAll === revealAll);
  if (entry && (!entry.timeline.catalogValid() || signatures.some((value, i) =>
    i < entry!.signatures.length && value !== entry!.signatures[i]))) {
    timelines.splice(timelines.indexOf(entry), 1); entry = undefined;
  }
  if (!entry) {
    entry = { session: state?.session ?? '', initial, viewer, catalog, revealAll, signatures: [],
      timeline: createSourceLogTimeline(state, viewer, catalog, revealAll) };
    timelines.push(entry);
    if (timelines.length > 6) timelines.shift();
  }
  try {
    entry.timeline.append(events.slice(entry.signatures.length));
    if (signatures.length > entry.signatures.length) entry.signatures = signatures;
    return entry.timeline.view(events.at(-1)?.index ?? -1);
  } catch (error) {
    timelines.splice(timelines.indexOf(entry), 1); throw error;
  }
}

function createSourceLogTimeline(state: NativeState | null, viewer: number, catalog: Catalog, revealAll: boolean) {
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid source log card viewer');
  const before = new Map<number, Snapshot>(), after = new Map<number, Snapshot>();
  const cleanups = new Map<number, SourceDuelSelectCleanupPlan & { erasedCards: Card[] }>();
  const addresses = new CardHistory(), ids = new CardHistory();
  let serial = 0, previous = -1, version = 0;
  let deckReserved = false, membershipComplete = false;
  let context: SourceLogContext = { turn: 0, phase: 0, masterRule: 4, lastMoveReason: 0, lastSpSummonReason: 0 };
  const generation = {}, definitions = new Map<number, { name?: string; type?: number }>();
  const definition = (code: number) => {
    const card = catalog.get(code); definitions.set(code, { name: card?.name, type: card?.type }); return card;
  };
  const copy = (c: Card): Card => ({ ...c, ...(c.cacheFrom ? { cacheFrom: { ...c.cacheFrom } } : {}) });
  const put = (c: Card) => {
    // Keep the physical id, but never carry a revealed name into a new hidden pose.
    if (!revealAll && hiddenOpponentCard(c, viewer) && (c.code || c.name || c.type !== undefined))
      c = { ...c, code: 0, name: '', type: undefined };
    if (c.location) {
      if (addresses.has(key(c)) && addresses.get(key(c))!.id !== c.id) membershipComplete = false;
      addresses.set(key(c), c);
    }
    ids.set(c.id, c); return c;
  };
  const fresh = (p: Address) => put({ controller: p.controller, location: p.location, sequence: p.sequence,
    position: p.position, id: `log-card:${++serial}`, code: 0, name: '' });
  const ensure = (p: Address) => {
    const found = addresses.get(key(p));
    if (found) return found;
    membershipComplete = false; return fresh(p);
  };
  const identify = (c: Card, code: number, allowed: boolean, type?: number) => {
    if ((!allowed && !revealAll) || code <= 0) return c;
    const found = definition(code);
    return put({ ...c, code, name: found?.name ?? '', type: type ?? found?.type });
  };
  const erase = (c: Card, newIdentity = false) => put({ ...c, id: newIdentity ? `log-card:${++serial}` : c.id,
    code: 0, name: '', type: undefined, cacheFrom: undefined });
  const snapshot = (): Snapshot => {
    const card = context.lastMove && ids.get(context.lastMove.card.id);
    addresses.commit(++version);
    ids.commit(version);
    return { version, context: context.lastMove
      ? { ...context, lastMove: card ? { ...context.lastMove, card } : undefined }
      : context };
  };
  const pile = (p: Address) => [1, 2, 16, 32, 64].includes(p.location);
  const samePile = (a: Address, b: Address) => a.controller === b.controller && a.location === b.location;
  const shift = (p: Address, amount: number, fromInclusive: boolean) => {
    const hosts = [...addresses.values()].filter(c => samePile(c, p)
      && (fromInclusive ? c.sequence >= p.sequence : c.sequence > p.sequence));
    const sequences = new Set(hosts.map(c => c.sequence));
    const selected = [...hosts, ...[...addresses.values()].filter(c => c.controller === p.controller
      && c.location === (p.location | 128) && sequences.has(c.sequence))];
    selected.forEach(c => addresses.delete(key(c)));
    selected.forEach(c => put({ ...c, sequence: c.sequence + amount }));
  };
  const move = (from: Address, to: Address, c: Card, code = 0) => {
    const materials = from.location && !(from.location & 128) ? [...addresses.values()].filter(x => x.id !== c.id
      && x.location === (from.location | 128) && x.controller === from.controller && x.sequence === from.sequence) : [];
    addresses.delete(key(from));
    if (pile(from)) shift(from, -1, false);
    if (from.location & 128) {
      const selected = [...addresses.values()].filter(x => x.controller === from.controller && x.location === from.location
        && x.sequence === from.sequence && x.position > from.position);
      selected.forEach(x => addresses.delete(key(x)));
      selected.forEach(x => put({ ...x, position: x.position - 1 }));
    }
    if (pile(to)) shift(to, 1, true);
    const reset = from.location !== to.location || !!(to.position & 10);
    const moved = identify({ ...c, ...to, ...(reset && c.code ? { type: definition(c.code)?.type } : {}), cacheFrom: { ...from } }, code,
      publicPlace(from) || publicPlace(to) || (to.controller === viewer && to.location !== 1));
    const stored = put(moved);
    // GameCard.MoveAsync and native get_info_location: material location follows hostZone|Overlay.
    if (materials.length) {
      materials.forEach(x => addresses.delete(key(ids.get(x.id) ?? x)));
      materials.forEach(x => put({ ...x, location: to.location | 128, controller: to.controller, sequence: to.sequence }));
    }
    return stored;
  };
  const zone = (controller: number, location: number) => [...addresses.values()].filter(c => c.controller === controller && c.location === location);
  const forgetZone = (controller: number, location: number) => {
    for (const c of zone(controller, location)) {
      if (location === 64 && faceUp(c)) continue;
      addresses.delete(key(c)); ids.delete(c.id);
      const next = fresh(c); if (c.forSelect) put({ ...next, forSelect: true });
    }
  };
  const populate = (controller: number, location: number, count: number, position = 2) => {
    for (let sequence = 0; sequence < count; sequence++) fresh({ controller, location, sequence, position });
  };
  const initial = state?.session ? state.sourceInitialCounts : undefined;
  if (initial !== undefined) {
    if (!Array.isArray(initial) || initial.length !== 2 || initial.some(row => !Array.isArray(row) || row.length !== 2
      || row.some(n => !Number.isSafeInteger(n) || n < 0 || n > 0xffff))) throw Error('Invalid source initial membership');
    initial.forEach((row, player) => { populate(player, 1, row[0]); populate(player, 64, row[1]); });
    membershipComplete = true;
  }
  const cleanup = (index: number) => {
    const cards = [...addresses.values()], counts = [0, 0] as [number, number];
    cards.forEach(c => { if (c.location & 1) counts[c.controller]++; });
    const plan = sourceDuelSelectCleanup(cards.map(c => ({ ...c, forSelect: !!c.forSelect })),
      deckReserved, membershipComplete ? counts : undefined);
    const marked = new Set(plan.clearForSelectIds), erased = new Set(plan.eraseIds);
    cleanups.set(index, { ...plan, erasedCards: cards.filter(c => erased.has(c.id)).map(copy) });
    cards.forEach(c => { if (marked.has(c.id)) put({ ...c, forSelect: false,
      ...(erased.has(c.id) ? { code: 0, name: '未知卡片', type: 0 } : {}) }); });
  };
  const append = (events: readonly Event[]) => { for (const event of events) {
    if (!Number.isSafeInteger(event.index) || event.index <= previous) throw Error('Invalid source log card event order');
    previous = event.index;
    const b = identityOpcodes.has(event.opcode) ? sourceLogBytes(event) : undefined;
    const v = b && new DataView(b.buffer), opcode = event.opcode;
    // An event's address proves that an anonymous object exists even if no initial query was supplied.
    if (b && [50, 53].includes(opcode)) { const p = sourceLogGPS(b, 5); if (p.location) ensure(p); }
    if (b && opcode === 55) { ensure(sourceLogGPS(b, 5)); ensure(sourceLogGPS(b, 13)); }
    before.set(event.index, snapshot());
    if (event.sourceSelection?.viewer === viewer) {
      const c = ids.get(event.sourceSelection.card.id);
      if (c && addresses.get(key(c))?.id === c.id) put({ ...c, forSelect: true });
    }
    if (!revealAll && event.sourceResponse?.phase === 'completed' && event.sourceResponse.player === viewer) cleanup(event.index);
    if (!b || !v) { after.set(event.index, snapshot()); continue; }
    if (opcode === 4) {
      if (![18, 19].includes(b.length)) throw Error('Invalid source log card Start');
      addresses.clear(); ids.clear(); deckReserved = false; membershipComplete = true;
      context = { turn: 0, phase: 0, masterRule: b.length === 19 ? b[2] + 1 : 4, lastMoveReason: 0, lastSpSummonReason: 0 };
      const at = b.length === 19 ? 11 : 10;
      for (const player of [0, 1]) { populate(player, 1, v.getUint16(at + player * 4, true)); populate(player, 64, v.getUint16(at + player * 4 + 2, true)); }
    } else if (opcode === 5) {
      if (b.length !== 3) throw Error('Invalid source log card Win'); deckReserved = false; cleanup(event.index);
    } else if (opcode === 37) {
      if (b.length !== 1) throw Error('Invalid source log card ReverseDeck'); deckReserved = !deckReserved;
    } else if (opcode === 15) {
      if (b.length < 6 || b[1] > 1 || b.length !== 6 + b[5] * 8) throw Error('Invalid source log SelectCard');
      for (let i = 0; i < b[5]; i++) {
        const at = 6 + i * 8, p = sourceLogGPS(b, at + 4), c = addresses.get(key(p));
        if (c && p.location !== 1) identify(c, v.getInt32(at, true), (b[1] === viewer && p.controller === viewer) || publicPlace(p));
      }
    } else if (opcode === 40) { if (b.length !== 2 || b[1] > 1) throw Error('Invalid source log card NewTurn'); context = { ...context, turn: context.turn + 1 }; }
    else if (opcode === 41) { if (b.length !== 3) throw Error('Invalid source log card NewPhase'); context = { ...context, phase: v.getUint16(1, true) }; }
    else if (opcode === 50) {
      if (b.length !== 17) throw Error('Invalid source log card Move');
      const from = sourceLogGPS(b, 5), to = sourceLogGPS(b, 9), reason = v.getUint32(13, true), code = v.getInt32(1, true);
      const c = from.location ? ensure(from) : fresh(from), moved = move(from, to, c, code);
      context = { ...context, lastMoveReason: reason };
      // LogMessage returns before setting lastMoveCard for newly created tokens.
      if (from.location) {
        context = { ...context, lastMove: { index: event.index, reason, from, to, card: moved } };
        if (!(to.location === 4 && faceUp(to) && from.location === 2)
          && (reason & 0x800) && to.location === 4 && from.location !== 4)
          context = { ...context, lastSpSummonReason: reason };
      }
    } else if (opcode === 53) {
      if (b.length !== 10) throw Error('Invalid source log card PosChange');
      const p = sourceLogGPS(b, 5); move(p, { ...p, position: b[9] }, ensure(p), v.getInt32(1, true));
    } else if (opcode === 55) {
      if (b.length !== 17) throw Error('Invalid source log card Swap');
      const a = sourceLogGPS(b, 5), d = sourceLogGPS(b, 13), first = ensure(a), second = ensure(d);
      const overlays = hostedMaterials(addresses.values(), nativeCardSwap(event)!);
      if (key(a) === key(d)) throw Error('Invalid source log card Swap address');
      addresses.delete(key(a)); addresses.delete(key(d));
      const to1 = { ...d, position: a.position }, to2 = { ...a, position: d.position };
      put(identify({ ...first, ...to1, cacheFrom: a }, v.getInt32(1, true), publicPlace(to1) || to1.controller === viewer));
      put(identify({ ...second, ...to2, cacheFrom: d }, v.getInt32(9, true), publicPlace(to2) || to2.controller === viewer));
      overlays.forEach(({ card }) => addresses.delete(key(card)));
      overlays.forEach(({ card, to }) => put({ ...card, ...to, position: card.position }));
    } else if ([54, 60, 62, 64, 70].includes(opcode)) {
      if (b.length !== (opcode === 70 ? 17 : 9)) throw Error('Invalid source log card reveal');
      const p = sourceLogGPS(b, 5), c = addresses.get(key(p)), to = opcode === 64 ? { ...p, position: 1 } : c;
      // These source handlers require an existing GameCard. Set ignores its wire code entirely.
      if (c && opcode !== 54) put(identify({ ...c, ...to }, v.getInt32(1, true), true));
    } else if (opcode === 90) {
      if (b[1] > 1 || b.length !== 3 + b[2] * 4) throw Error('Invalid source log card Draw');
      for (let i = 0; i < b[2]; i++) {
        const deck = zone(b[1], 1).sort((a, d) => d.sequence - a.sequence), hand = zone(b[1], 2);
        if (!deck.length) membershipComplete = false;
        const from = deck[0] ?? fresh({ controller: b[1], location: 0, sequence: 0, position: 2 });
        const to = { controller: b[1], location: 2, sequence: hand.length, position: 1 };
        // CoreWrapper.Draw masks the high bit then zeroes every other viewer's private code.
        const c = move(from, to, from, revealAll || b[1] === viewer ? v.getUint32(3 + i * 4, true) & 0x7fffffff : 0);
        if (!revealAll && b[1] !== viewer) erase(c);
      }
    } else if ([32, 34].includes(opcode)) {
      if (b.length !== 2 || b[1] > 1) throw Error('Invalid source log card ShuffleDeck'); forgetZone(b[1], 1);
    } else if ([33, 39].includes(opcode)) {
      if (b[1] > 1 || b.length !== 3 + b[2] * 4) throw Error('Invalid source log card Shuffle');
      const location = opcode === 33 ? 2 : 64; forgetZone(b[1], location);
      for (let i = 0; i < b[2]; i++) {
        const p = { controller: b[1], location, sequence: i, position: location === 2 ? 1 : 2 };
        const current = ensure(p);
        if (location !== 64 || !faceUp(current))
          identify(current, v.getUint32(3 + i * 4, true) & 0x7fffffff, b[1] === viewer);
      }
    } else if (opcode === 35) {
      if (b.length !== 2 || b[1] > 1) throw Error('Invalid source log card SwapGraveDeck');
      const swapped = sourceLogPileSwap([...addresses.values()], b[1]);
      if (swapped.lost.length) membershipComplete = false;
      addresses.clear();
      swapped.lost.forEach(({ card }) => ids.delete(card.id));
      swapped.retained.forEach(put);
    } else if (opcode === 36) {
      // Historical log captures can use GPS's default pose 1 for a set shuffle.
      // Normalize only this placeholder in a private copy before strict address validation.
      let normalized = event;
      if (b.length === 3 + b[2] * 8 && b[2] <= 8) {
        let raw = event.raw;
        for (let at = 6; at < b.length; at += 4) {
          if (b[at] === 1 && b[at - 2] === b[1])
            raw = raw.slice(0, 2 * at) + (b[1] === 4 ? '08' : '02') + raw.slice(2 * at + 2);
        }
        if (raw !== event.raw) normalized = { ...event, raw };
      }
      const moves = nativeSetShuffle(normalized)!.map(m => ({ ...m, card: ensure({ ...m.from, position: m.from.position! }) }));
      const overlays = hostedMaterials(addresses.values(), moves);
      moves.forEach(m => addresses.delete(key(m.from)));
      overlays.forEach(({ card }) => addresses.delete(key(card)));
      moves.forEach(m => put({ ...m.card, ...m.to, position: m.to.position!, code: 0,
        name: '', type: undefined, cacheFrom: undefined }));
      overlays.forEach(({ card, to }) => put({ ...card, ...to, position: card.position }));
    } else if ([30, 31, 42].includes(opcode)) {
      const packet = sourceLogConfirmBytes(event), { start: at, count } = packet;
      const allowed = revealAll || sourceConfirmationVisible(opcode, viewer, packet);
      for (let i = 0; allowed && i < count; i++) {
        const p = at + i * 7, address = sourceLogGPS(Uint8Array.from([...b.slice(p + 4, p + 7), 1]), 0);
        // DuelMessage.ConfirmDecktop uses current top order, ignoring the wire GPS3 sequence.
        const c = opcode === 30 ? zone(b[1], 1).sort((a, d) => d.sequence - a.sequence)[i] : ensure(address);
        // single_duel.cpp routes the WHOLE packet by its FIRST card's location (pbuf[5]).
        // First-card Deck confirmations are private; mixed packets retain that original routing.
        if (c) identify(c, v.getInt32(p, true), true);
      }
    } else if (opcode === 38) {
      if (b.length !== 7 || b[1] > 1) throw Error('Invalid source log card DeckTop');
      const deck = zone(b[1], 1).sort((a, d) => d.sequence - a.sequence), c = deck[b[2]];
      if (c) identify(c, v.getUint32(3, true) & 0x7fffffff, true);
    } else if (opcode === 6 || opcode === 7) {
      for (const { values, address } of sourceCardQueryRows(event, b)) {
        const { code, type } = values;
        const p = address && { ...address, position: address.position ?? addresses.get(key(address))?.position ?? 2 };
        // ReadCardData(null) requires Position to find an existing GameCard.
        const existing = p && (opcode === 6 ? addresses.get(key(p)) : ensure(p));
        if (existing && p) {
          const c = { ...existing, ...p }, allowed = publicPlace(p) || (p.controller === viewer && p.location !== 1);
          if (code === 0 && !revealAll) {
            const cleared = erase(c); if (type !== undefined && allowed) put({ ...cleared, type });
          }
          else if (type !== undefined && code === undefined && allowed) put({ ...c, type });
          else put(identify(c, code ?? 0, allowed, type));
          if (values.overlays && !(p.location & 128)) {
            const location = p.location | 128, codes = values.overlays;
            for (const old of zone(p.controller, location)) {
              if (old.sequence !== p.sequence || codes[old.position] === old.code) continue;
              addresses.delete(key(old));
              ids.delete(old.id);
            }
            codes.forEach((material, position) => {
              const slot = { ...p, location, position };
              if (!addresses.has(key(slot))) identify(fresh(slot), material, true);
            });
          }
        }
      }
    } else if (opcode === 162) {
      const cards = decodeReloadField(decodeGameMessage(b, event.index), 0, 'log-reload');
      addresses.clear(); ids.clear(); deckReserved = false; membershipComplete = true;
      cards.forEach(card => fresh({ ...card, position: card.position! }));
      const rule = b[1] + 1;
      context = { ...context, masterRule: rule > 255 ? rule - 255 : rule, lastMove: undefined };
    }
    after.set(event.index, snapshot());
  } };
  return { append, catalogValid: () => [...definitions].every(([code, value]) =>
    catalog.get(code)?.name === value.name && catalog.get(code)?.type === value.type), view: (through: number) => {
  const finalContext = after.get(through)?.context ?? { turn: 0, phase: 0, masterRule: 4, lastMoveReason: 0, lastSpSummonReason: 0 };
  const get = (index: number, when: 'before' | 'after') => index <= through ? (when === 'before' ? before : after).get(index) : undefined;
  return {
    revealAll, generation, through,
    cleanupAt: (index: number) => {
      const c = index <= through ? cleanups.get(index) : undefined; return c && { ...c, clearForSelectIds: [...c.clearForSelectIds],
        eraseIds: [...c.eraseIds], preservedTopIds: [...c.preservedTopIds], unresolvedIds: [...c.unresolvedIds], erasedCards: c.erasedCards.map(copy) };
    },
    cardsAt: (index: number, when: 'before' | 'after' = 'before') => {
      const snapshot = get(index, when);
      return snapshot ? [...addresses.cardsAt(snapshot.version)].map(copy) : [];
    },
    cardAt: (index: number, address: Pick<Address, 'controller' | 'location' | 'sequence'> & Partial<Address>, when: 'before' | 'after' = 'before') => {
      const snapshot = get(index, when), c = snapshot && addresses.at(key(address), snapshot.version); return c && copy(c);
    },
    cardById: (index: number, id: string, when: 'before' | 'after' = 'before') => { const snapshot = get(index, when), c = snapshot && ids.at(id, snapshot.version); return c && copy(c); },
    contextAt: (index: number, when: 'before' | 'after' = 'before'): SourceLogContext => {
      const c = get(index, when)?.context ?? finalContext; return { ...c, ...(c.lastMove ? { lastMove: { ...c.lastMove,
        from: { ...c.lastMove.from }, to: { ...c.lastMove.to }, card: copy(c.lastMove.card) } } : {}) };
    },
  };
  } };
}
export type SourceLogCardTimeline = ReturnType<typeof sourceLogCardTimeline>;
