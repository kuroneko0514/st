import strings from '../../../assets/data/duel-strings.json' with { type: 'json' };
import hintStrings from '../../../assets/data/card-hint-strings.json' with { type: 'json' };
import { addressKey, type NativeCard, type NativeState } from './NativeDuelClient';
import { sourceDescription } from './SourcePromptText';
import { prereleaseCounterName } from '../cards/PrereleaseCards';
import { diyCounterName } from '../diy/DiyCardStore';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { sourceLogCardTimeline } from './SourceDuelLogCards';

type Catalog = ReadonlyMap<number, { name: string; type: number }>;
type Address = Pick<NativeCard, 'controller' | 'location' | 'sequence' | 'position'>;
type Tail = { text: string; count: number };
export type CardCounter = { type: number; count: number };
type Record = { address: Address; tails: Tail[]; counters: Map<number, number>; code?: number };
export const cardHintOpcodes = [4, 32, 33, 34, 35, 36, 39, 50, 53, 55, 64, 90, 101, 102, 160, 162];
const ordered = (location: number) => [1, 2, 16, 32, 64].includes(location);
const system = strings.system as { [id: string]: string };
type HintResult = Map<string, { text: string; counters: CardCounter[] }>;
const recordCache: Array<{ catalog: Catalog; signature: string; definitions: Map<number, { name?: string; type?: number }>;
  result: HintResult }> = [];
const copyRecords = (records: HintResult): HintResult => new Map([...records].map(([key, record]) =>
  [key, { text: record.text, counters: record.counters.map(counter => ({ ...counter })) }]));
type HintEvent = NonNullable<NativeState['fieldEvents']>[number];
const decodedHints = new WeakMap<HintEvent, { raw: string; bytes: Uint8Array }>();
function hintBytes(event: HintEvent) {
  const raw = event.raw, cached = decodedHints.get(event);
  if (cached?.raw === raw) return cached.bytes;
  const bytes = Uint8Array.from(raw.match(/../g) ?? [], h => parseInt(h, 16));
  decodedHints.set(event, { raw, bytes });
  return bytes;
}

/** StringHelper's signed ReadInt32, slash joining and Chinese race suffix. */
export function cardHintText(type: number, value: number, catalog: Catalog): string {
  if (type === 1 || type === 5) return '数字记录：' + value;
  if (type === 2) return '卡片记录：' + (catalog.get(value)?.name?.trim() || '???');
  if (type === 3 || type === 4) {
    const mask = BigInt(type === 3 ? Math.abs(value) : value);
    const parts = Array.from({ length: type === 3 ? 32 : 7 }, (_, i) => i)
      .filter(i => (mask & BigInt(type === 3 ? 1 << i : 2 ** i)) > 0n)
      .map(i => type === 4 ? (system[1010 + i] ?? '') :
        (i < 26 ? system[1020 + i] : hintStrings.rushRaces[i - 26]) || '???');
    return type === 3 ? '种族记录：' + (parts.join('/') || '???') + '族' : '属性记录：' + parts.join('/');
  }
  return type === 6 || type === 7 ? sourceDescription(value) : '';
}

/** Replay presentation records by card identity, never by card code alone.
 * Counter names share the original MultiStringMaster with CardHint tails.
 * A full rebuild is idempotent on refresh; count messages are deltas. */
export function nativeCardRecords(state: NativeState | null, catalog: Catalog, viewer = 0): Map<string, { text: string; counters: CardCounter[] }> {
  viewer = state?.sourceEventViewer ?? viewer;
  state = sourceDuelOrderedState(state, viewer);
  const records = new Map<string, Record>();
  if (!state?.session) return new Map();
  const timeline = state.fieldEvents?.some(e => e.sourceSelection) ? sourceLogCardTimeline(state, viewer, catalog) : undefined;
  const history = state.fieldEvents ?? [];
  // Queries can change card stats without changing records. Only record packets,
  // identity cleanup and pile counts determine this reducer's output.
  const signature = JSON.stringify([state.session, viewer,
    [0, 1].map(p => [1, 16].map(location => state!.cards.filter(c => c.controller === p && c.location === location).length)),
    history.flatMap(event => {
      const erased = timeline?.cleanupAt(event.index)?.erasedCards.map(addressKey) ?? [];
      return cardHintOpcodes.includes(event.opcode) || erased.length
        ? [[event.index, event.opcode, cardHintOpcodes.includes(event.opcode) ? event.raw : '', erased]] : [];
    })]);
  const cached = recordCache.find(entry => entry.catalog === catalog && entry.signature === signature
    && [...entry.definitions].every(([code, value]) => {
      const now = catalog.get(code); return now?.name === value.name && now?.type === value.type;
    }));
  if (cached) return copyRecords(cached.result);
  const definitions = new Map<number, { name?: string; type?: number }>();
  const definition = (code: number) => {
    const value = catalog.get(code); definitions.set(code, { name: value?.name, type: value?.type }); return value;
  };
  // Rewind query counts to each draw (including Grave/Deck swaps). Only the
  // drawn identities reset; a hint on a different Deck card must survive.
  const deckSizes = [0, 1].map(p => state.cards.filter(c => c.controller === p && c.location === 1).length);
  const graveSizes = [0, 1].map(p => state.cards.filter(c => c.controller === p && c.location === 16).length);
  const extraGrave = [0, 0], swapExtras = new Map<number, number>(), drawSizes = new Map<number, number>();
  for (const e of history) {
    if (e.opcode !== 50 && e.opcode !== 35) continue;
    const b = hintBytes(e);
    if (e.opcode === 50 && b.length === 17 && b[5] < 2 && b[9] < 2 &&
      ((definition(new DataView(b.buffer).getUint32(1, true) & 0x7fffffff)?.type ?? 0) & 0x4802040)) {
      if (b[6] === 16) extraGrave[b[5]]--;
      if (b[10] === 16) extraGrave[b[9]]++;
    } else if (e.opcode === 35 && b.length === 2 && b[1] < 2) {
      swapExtras.set(e.index, extraGrave[b[1]]); extraGrave[b[1]] = 0;
    }
  }
  for (const e of [...history].reverse()) {
    if (e.opcode !== 90 && e.opcode !== 50 && e.opcode !== 35) continue;
    const b = hintBytes(e);
    if (e.opcode === 90 && b.length >= 3 && b[1] < 2) {
      drawSizes.set(e.index, deckSizes[b[1]]); deckSizes[b[1]] += b[2];
    } else if (e.opcode === 50 && b.length === 17 && b[5] < 2 && b[9] < 2) {
      for (const [location, sizes] of [[1, deckSizes], [16, graveSizes]] as const) {
        if (b[6] === location) sizes[b[5]]++;
        if (b[10] === location) sizes[b[9]]--;
      }
    } else if (e.opcode === 35 && b.length === 2 && b[1] < 2) {
      const player = b[1], afterDeck = deckSizes[player];
      deckSizes[player] = graveSizes[player]; graveSizes[player] = afterDeck + (swapExtras.get(e.index) ?? 0);
    }
  }
  const reindex = () => {
    const values = [...records.values()];
    records.clear();
    for (const record of values) records.set(addressKey(record.address), record);
  };
  const clearZone = (player: number, location: number) => {
    for (const [key, record] of records)
      if (record.address.controller === player && record.address.location === location) records.delete(key);
  };
  const remove = (tails: Tail[], text: string) => {
    // MultiStringMaster.Remove removes one occurrence of the LAST substring match.
    const index = tails.findLastIndex(t => !!text.trim() && t.text.includes(text));
    if (index >= 0 && --tails[index].count === 0) tails.splice(index, 1);
  };
  const add = (tails: Tail[], text: string) => {
    const old = tails.find(t => t.text === text);
    if (old) old.count++;
    else if (text.trim()) tails.push({ text, count: 1 });
  };
  const move = (from: Address, to: Address, code?: number) => {
    const record = records.get(addressKey(from)) ?? { address: from, tails: [], counters: new Map(), code };
    if (code) record.code = code;
    records.delete(addressKey(from));
    const shift = (a: Address, insert: boolean) => {
      for (const item of records.values()) {
        const p = item.address;
        if (p.controller !== a.controller || p.location !== a.location) continue;
        const overlay = !!(a.location & 128) && p.sequence === a.sequence;
        const index = overlay ? 'position' : 'sequence';
        if (!overlay && !ordered(a.location)) continue;
        if ((p[index] ?? 0) >= (a[index] ?? 0) + (insert ? 0 : 1)) p[index]! += insert ? 1 : -1;
      }
    };
    shift(from, false); shift(to, true); reindex();
    records.delete(addressKey(to)); // A different occupant must not inherit old records.
    if (from.location !== to.location || (!(to.location & 128) && ((to.position ?? 0) & 10))) { record.tails = []; record.counters.clear(); }
    if (to.location) {
      record.address = to;
      records.set(addressKey(to), record);
    }
  };
  for (const event of state.fieldEvents ?? []) {
    for (const card of timeline?.cleanupAt(event.index)?.erasedCards ?? []) records.delete(addressKey(card));
    if (!cardHintOpcodes.includes(event.opcode)) continue;
    if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid native CardHint history');
    const b = hintBytes(event);
    const v = new DataView(b.buffer), op = event.opcode;
    const length = ({ 32: 2, 34: 2, 35: 2, 50: 17, 53: 10, 55: 17, 64: 9, 101: 8, 102: 8, 160: 10 } as { [op: number]: number })[op];
    if (b[0] !== op || (length && b.length !== length) ||
      ([33, 39, 90].includes(op) && (b.length < 3 || b.length !== 3 + b[2] * 4)) ||
      (op === 36 && (b.length < 3 || b.length !== 3 + b[2] * 8))) throw Error('Invalid native CardHint history');
    const gps = (at: number): Address => {
      if (b[at] > 1) throw Error('Invalid native CardHint player');
      return { controller: b[at], location: b[at + 1], sequence: b[at + 2], position: b[at + 3] };
    };
    if (op === 101 || op === 102) {
      // ShortGPS is three bytes; byte 6 belongs to the uint16 delta, not position.
      const address = { ...gps(3), position: 1 }, key = addressKey(address);
      const record = records.get(key) ?? { address, tails: [], counters: new Map<number, number>() };
      const type = v.getUint16(1, true), count = v.getUint16(6, true);
      const full = (record.counters.get(type) ?? 0) + (op === 101 ? count : -count);
      if (full < 0) throw Error('Invalid native counter removal');
      if (full > 0) record.counters.set(type, full);
      else record.counters.delete(type);
      const name = (hintStrings.counters as { [id: string]: string })[type] ?? prereleaseCounterName(type) ?? diyCounterName(type) ?? '';
      for (let i = 0; i < count; i++) (op === 101 ? add : remove)(record.tails, name);
      records.set(key, record);
    } else if (op === 160) {
      const address = gps(1), key = addressKey(address), type = b[5];
      if (type < 1 || type > 7) continue; // Original switch has no default mutation.
      if (type === 2) definition(v.getInt32(6, true));
      const record = records.get(key) ?? { address, tails: [], counters: new Map<number, number>() };
      const text = cardHintText(type, v.getInt32(6, true), catalog);
      if (type === 7) remove(record.tails, text);
      else {
        if (type <= 5) remove(record.tails, ['数字记录：', '卡片记录：', '种族记录：', '属性记录：', '数字记录：'][type - 1]);
        add(record.tails, text);
      }
      records.set(key, record);
    } else if (op === 50) {
      move(gps(5), gps(9), v.getUint32(1, true) & 0x7fffffff);
    }
    else if (op === 53) { const from = gps(5); move(from, { ...from, position: b[9] }); }
    else if (op === 64) records.delete(addressKey(gps(5))); // FlipSummoning.RefreshData.
    else if (op === 55) {
      const from = gps(5), to = gps(13), a = records.get(addressKey(from)), c = records.get(addressKey(to));
      records.delete(addressKey(from)); records.delete(addressKey(to));
      for (const [record, old, next] of [[a, from, to], [c, to, from]] as const)
        if (record && old.location === next.location && !((old.position ?? 0) & 10)) {
          record.address = { ...next, position: old.position }; records.set(addressKey(record.address), record);
        }
    } else if (op === 36) {
      for (let i = 0; i < b[2]; i++) records.delete(addressKey(gps(3 + i * 4)));
    } else if (op === 4 || op === 162) records.clear();
    else if (op === 35) {
      for (const item of records.values()) if (item.address.controller === b[1]) {
        const p = item.address;
        if (p.location === 1) p.location = 16;
        else if (p.location === 16) {
          p.location = ((definition(item.code ?? 0)?.type ?? 0) & 0x4802040) ? 64 : 1;
        }
      }
      reindex();
    } else if (op === 90) {
      for (const [key, item] of records) if (item.address.controller === b[1] && item.address.location === 1 &&
        item.address.sequence >= (drawSizes.get(event.index) ?? 0)) records.delete(key);
    } else clearZone(b[1], op === 33 ? 2 : op === 39 ? 64 : 1);
  }
  const result: HintResult = new Map([...records].filter(([, record]) => record.tails.length || record.counters.size)
    .map(([key, record]) => [key, {
      text: record.tails.map(t => t.text + (t.count > 1 ? '*' + t.count : '')).join('\n'),
      counters: [...record.counters].map(([type, count]) => ({ type, count })),
    }]));
  recordCache.push({ catalog, signature, definitions, result });
  if (recordCache.length > 6) recordCache.shift();
  return copyRecords(result);
}

export function nativeCardHints(state: NativeState | null, catalog: Catalog, viewer = 0): Map<string, string> {
  return new Map([...nativeCardRecords(state, catalog, viewer)].filter(([, r]) => r.text).map(([key, r]) => [key, r.text]));
}
