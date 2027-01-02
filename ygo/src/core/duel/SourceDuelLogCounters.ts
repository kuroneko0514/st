import type { NativeState } from './NativeDuelClient';
import { sourceLogBytes, sourceLogCardTimeline, sourceLogGPS, type SourceLogCardTimeline } from './SourceDuelLogCards';
import { sourceLogPileSwap } from './SourceDuelLogPileSwap';
import type { SourceLogAddress, SourceLogCard, SourceLogCatalog } from './SourceDuelLogTypes';
import strings from '../../../assets/data/card-hint-strings.json' with { type: 'json' };
import { prereleaseCounterName } from '../cards/PrereleaseCards';
import { diyCounterName } from '../diy/DiyCardStore';

export interface SourceLogCounterEntry {
  kind: 'counter'; index: number; opcode: 101 | 102; turn: number; phase: number; text: string;
  card: SourceLogCard; to: SourceLogAddress; type: number; count: number;
  before: number; after: number; name: string; indent: boolean;
}

/** LogMessage reads Int16, then DuelMessage writes UInt16 to the same GameCard.
 * TcpHelper.ReadCardData consumes QUERY_COUNTERS without applying them. Final query
 * state cannot establish an earlier count, name, physical identity or GPS.
 * The captured GPS3 is FaceUpAttack (1), independently of the card's actual pose. */
export function nativeDuelCounterLog(state: NativeState | null, viewer = 0,
  catalog: SourceLogCatalog = new Map(), timeline: SourceLogCardTimeline = sourceLogCardTimeline(state, viewer, catalog)) {
  const entries: SourceLogCounterEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  const issues: Array<{ index: number; reason: string }> = [], counters = new Map<string, Map<number, number>>();
  const uncertainZones = new Set<string>(), resetIds = new Set<string>(), certainIds = new Set<string>();
  if (!state?.session) return { entries, logs, handled, issues };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native counter log viewer');
  const names = strings.counters as Record<string, string>;
  let solving = 0;
  for (const event of state.fieldEvents ?? []) {
    const { index, opcode } = event;
    for (const id of timeline.cleanupAt(index)?.eraseIds ?? []) { counters.delete(id); resetIds.add(id); }
    if (opcode === 4 || opcode === 162) {
      counters.clear(); solving = 0;
      uncertainZones.clear(); resetIds.clear(); certainIds.clear();
      if (opcode === 4) { entries.length = 0; logs.clear(); issues.length = 0; }
      continue;
    }
    if (opcode === 72) { solving = sourceLogBytes(event, [2])[1]; continue; }
    if (opcode === 74) { sourceLogBytes(event, [1]); solving = 0; continue; }
    if (opcode === 35) {
      const player = sourceLogBytes(event, [2])[1];
      const swapped = sourceLogPileSwap(timeline.cardsAt(index), player);
      for (const card of swapped.retained) {
        const before = timeline.cardById(index, card.id)!;
        if (!uncertainZones.has(`${before.controller}/${before.location}`) || resetIds.has(card.id)) certainIds.add(card.id);
      }
      // A second swap also moves any still-unresolved old dictionary. Queries
      // in its former destination cannot turn that unresolved history into zero.
      const deckUnknown = uncertainZones.delete(`${player}/1`), graveUnknown = uncertainZones.delete(`${player}/16`);
      if (deckUnknown) uncertainZones.add(`${player}/16`);
      if (graveUnknown) { uncertainZones.add(`${player}/1`); uncertainZones.add(`${player}/64`); }
      for (const { card, locations } of swapped.lost) if (counters.get(card.id)?.size)
        for (const location of locations) uncertainZones.add(`${card.controller}/${location}`);
      continue;
    }
    // Original swap is followed by ShuffleDeck; its EraseData clears every tail.
    if (opcode === 32 || opcode === 34) {
      const player = sourceLogBytes(event, [2])[1];
      for (const card of timeline.cardsAt(index)) if (card.controller === player && card.location === 1) counters.delete(card.id);
      uncertainZones.delete(`${player}/1`);
      continue;
    }
    // These paths call GameCard.MoveAsync or RefreshData, hence ClearAllTails.
    // Preserve control/sequence swaps within one face-up zone, and query changes.
    if ([50, 53, 55, 64, 90].includes(opcode)) {
      const b = sourceLogBytes(event);
      const moved = opcode === 90 ? timeline.cardsAt(index).filter(c => c.location === 1 &&
        timeline.cardById(index, c.id, 'after')?.location === 2) : [
        timeline.cardAt(index, sourceLogGPS(b, 5)),
        ...(opcode === 55 ? [timeline.cardAt(index, sourceLogGPS(b, 13))] : []),
      ].filter((c): c is SourceLogCard => !!c);
      for (const card of moved) {
        const next = timeline.cardById(index, card.id, 'after');
        if (!next || next.location !== card.location || (!(next.location & 128) && !!(next.position & 10)) || opcode === 64) {
          counters.delete(card.id); resetIds.add(card.id);
        }
      }
      continue;
    }
    // ShuffleSetCard explicitly EraseData's each selected object before moving.
    if (opcode === 36) {
      const b = sourceLogBytes(event);
      for (let i = 0; i < b[2]; i++) {
        const at = 3 + i * 4;
        const card = timeline.cardAt(index, { controller: b[at], location: b[at + 1], sequence: b[at + 2], position: b[at + 3] });
        if (card) { counters.delete(card.id); resetIds.add(card.id); }
      }
      continue;
    }
    if (opcode !== 101 && opcode !== 102) continue;
    const b = sourceLogBytes(event, [8]), v = new DataView(b.buffer);
    const to = sourceLogGPS(Uint8Array.from([...b.slice(3, 6), 1]), 0);
    handled.add(index);
    const card = timeline.cardAt(index, to);
    if (!card) { issues.push({ index, reason: 'Counter card not found' }); continue; }
    if (uncertainZones.has(`${card.controller}/${card.location}`) && !resetIds.has(card.id) && !certainIds.has(card.id)) {
      issues.push({ index, reason: 'Counter history lost at SwapGraveDeck' }); continue;
    }
    const type = v.getUint16(1, true), count = v.getInt16(6, true), delta = v.getUint16(6, true);
    const record = counters.get(card.id) ?? new Map<number, number>(), before = record.get(type) ?? 0;
    const after = (before + (opcode === 101 ? count : -count)) | 0, name = names[type] ?? prereleaseCounterName(type) ?? diyCounterName(type) ?? '';
    const context = timeline.contextAt(index);
    const text = `${card.name || '未知卡片'} · ${name || '指示物'} ${before} → ${after}`;
    entries.push({ kind: 'counter', index, opcode, turn: context.turn, phase: context.phase,
      text, card: { ...card }, to, type, count, before, after, name, indent: solving > 0 });
    logs.set(index, text);
    if (opcode === 102 && !record.has(type)) throw Error('Missing source GameCard counter type');
    const full = (before + (opcode === 101 ? delta : -delta)) | 0;
    if (opcode === 101 || full > 0) record.set(type, full);
    else record.delete(type);
    counters.set(card.id, record);
  }
  return { entries, logs, handled, issues };
}
