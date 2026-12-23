import type { NativeState } from './NativeDuelClient';
import { sourceConfirmationVisible, sourceLogCardTimeline, sourceLogConfirmBytes, sourceLogGPS } from './SourceDuelLogCards';
import { sourceLogSingleCard } from './SourceDuelLogTypes';
import type { SourceLogCard, SourceLogCardEntry, SourceLogCatalog } from './SourceDuelLogTypes';

/** LogMessage.ConfirmDecktop/ConfirmCards emit wire code/GPS3 without requiring a GameCard.
 * The server routes ConfirmCards by its first card: a Deck packet is recipient-only.
 * Final query cards and later identities never supply a reveal row's code or address. */
export function nativeDuelRevealLog(state: NativeState | null, viewer = 0,
  catalog: SourceLogCatalog = new Map(), timeline = sourceLogCardTimeline(state, viewer, catalog)) {
  const entries: SourceLogCardEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  if (!state?.session) return { entries, logs, handled };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native reveal log viewer');
  for (const event of state.fieldEvents ?? []) {
    const { index, opcode } = event;
    if (opcode === 4) { entries.length = 0; logs.clear(); handled.clear(); continue; }
    if (opcode !== 30 && opcode !== 31) continue;
    const packet = sourceLogConfirmBytes(event), { bytes: b, start, count } = packet;
    handled.add(index);
    if (!timeline.revealAll && !sourceConfirmationVisible(opcode, viewer, packet)) continue;
    const v = new DataView(b.buffer), rows = [];
    for (let i = 0; i < count; i++) {
      const at = start + i * 7;
      // TcpHelper.ReadShortGPS sets FaceUpAttack, regardless of the actual hidden card pose.
      const to = sourceLogGPS(Uint8Array.from([...b.slice(at + 4, at + 7), 1]), 0);
      const code = Math.max(0, v.getInt32(at, true)), printed = catalog.get(code);
      const card: SourceLogCard = { ...to, id: `log-reveal:${index}:${i}`, code,
        name: code ? printed?.name ?? '' : '', type: code ? printed?.type : undefined };
      const reason = opcode === 30 ? '公开卡组' : to.location & 2 ? '公开手卡'
        : to.location & 12 ? '公开盖卡' : '公开';
      rows.push(sourceLogSingleCard(index, opcode, card, null, to, reason, { viewer }));
    }
    if (!rows.length) continue;
    const { turn, phase } = timeline.contextAt(index), text = rows.map(row => row.text).join('\n');
    entries.push({ index, opcode, kind: 'reveal', turn, phase, text, rows,
      safeCards: rows.map(row => row.card) });
    logs.set(index, text);
  }
  return { entries, logs, handled };
}
