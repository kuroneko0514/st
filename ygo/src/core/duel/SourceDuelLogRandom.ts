import type { NativeState } from './NativeDuelClient';
import { sourceLogBytes as read, sourceLogCardTimeline, sourceLogGPS as gps } from './SourceDuelLogCards';
import { sourceLogSingleCard } from './SourceDuelLogTypes';
import type { SourceLogCardEntry, SourceLogCatalog, SourceLogRow } from './SourceDuelLogTypes';

/** LogMessage.RandomSelected always writes the header, including count zero.
 * The ignored player byte never determines viewer or target position. CardData
 * comes only from an existing chronological GameCard, before this message. */
export function nativeDuelRandomLog(state: NativeState | null, viewer = 0,
  catalog: SourceLogCatalog = new Map(), timeline = sourceLogCardTimeline(state, viewer, catalog)) {
  const entries: SourceLogCardEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  if (!state?.session) return { entries, logs, handled };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native random log viewer');
  let chainCount = 0;
  for (const event of state.fieldEvents ?? []) {
    const { index, opcode } = event;
    if ([4, 162].includes(opcode)) {
      chainCount = 0;
      if (opcode === 4) { entries.length = 0; logs.clear(); }
      continue;
    }
    if (opcode === 74) { chainCount = 0; continue; }
    if (opcode === 70) {
      const b = read(event, [17]);
      if (timeline.cardAt(index, gps(b, 5))) chainCount++;
      continue;
    }
    if (opcode !== 81) continue;
    const b = read(event);
    if (b.length < 3 || b.length !== 3 + b[2] * 4) throw Error('Invalid native random log RandomSelected');
    handled.add(index);
    const indent = chainCount > 0;
    const rows: SourceLogRow[] = [{ kind: 'header', text: '对象', boxed: false, indent,
      prefab: indent ? 'DuelLogText2' : 'DuelLogText' }];
    for (let i = 0; i < b[2]; i++) {
      const to = gps(b, 3 + i * 4), card = timeline.cardAt(index, to);
      if (!card) continue; // Original DebugNoCard skips only this card, never the header.
      rows.push(sourceLogSingleCard(index, opcode, card, null, to, '', { viewer, indent: true }));
    }
    const { turn, phase } = timeline.contextAt(index), text = rows.map(row => row.text).join('\n');
    entries.push({ index, opcode, kind: 'random', turn, phase, text, rows, group: 'random-target',
      safeCards: rows.flatMap(row => row.kind === 'card' ? [row.card] : []) });
    logs.set(index, text);
  }
  return { entries, logs, handled };
}
