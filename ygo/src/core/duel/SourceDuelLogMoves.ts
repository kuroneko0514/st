import type { NativeState } from './NativeDuelClient';
import { sourceLogBytes, sourceLogCardTimeline, sourceLogGPS, type SourceLogCardTimeline } from './SourceDuelLogCards';
import { sourceLogSingleCard, type SourceLogAddress as Address, type SourceLogCard as Card,
  type SourceLogCardEntry, type SourceLogCatalog, type SourceLogRow } from './SourceDuelLogTypes';

const location = (p: Address, mask: number) => !!(p.location & mask);
// Literal GPS.InPosition predicates from LogMessage, including its Overlay/Onfield bit overlap.
// The identity layer separately treats Overlay.position as material index, never card pose.
const up = (p: Address) => !!(p.position & 5);
const down = (p: Address) => !!(p.position & 10);
/** LogMessage.GetMoveReasonText priority, including COST removed by the caller. */
export function sourceLogMoveReason(from: Address, to: Address, reason: number): string {
  if (reason & 1) return '破坏';
  if (reason & 2) return '解放';
  if (reason & 0x20) return '战斗破坏';
  if (reason & 0x2000) return '反转';
  if (location(to, 2)) return location(from, 1 | 64) ? '加入' : location(from, 16 | 32) ? '回收' : '回到';
  if (location(to, 8) && !location(from, 8 | 2)) return '放置';
  if (location(from, 8) && location(to, 8)) return '移动';
  if (location(from, 4) && location(to, 4)) return '移动';
  if (location(to, 4) && !location(from, 4)) return '回到';
  return '送至';
}
/** Move, PosChange, Swap and Draw preserve original row and silence semantics.
 * The shared timeline may be supplied so all log families traverse the same history once. */
export function sourceDuelMoveLog(state: NativeState | null, viewer = 0, catalog: SourceLogCatalog = new Map(),
  timeline: SourceLogCardTimeline = sourceLogCardTimeline(state, viewer, catalog)) {
  const entries: SourceLogCardEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  const add = (index: number, opcode: number, rows: SourceLogRow[], group?: string) => {
    const context = timeline.contextAt(index), safeCards = rows.flatMap(r => r.kind === 'card' ? [r.card] : []);
    const text = rows.map(r => r.text).join('\n');
    entries.push({ index, opcode, kind: 'move', text, rows, safeCards, ...(group ? { group } : {}), turn: context.turn, phase: context.phase });
    logs.set(index, text);
  };
  const row = (index: number, opcode: number, card: Card, from: Address | null, to: Address, reason: string, boxed = false) =>
    sourceLogSingleCard(index, opcode, card, from, to, reason, { viewer, boxed });
  for (const event of state?.session ? state.fieldEvents ?? [] : []) {
    const { index, opcode } = event;
    if (opcode === 4) { entries.length = 0; logs.clear(); continue; }
    if (![50, 53, 55, 90].includes(opcode)) continue;
    const b = sourceLogBytes(event, opcode === 50 || opcode === 55 ? [17] : opcode === 53 ? [10] : undefined), v = new DataView(b.buffer);
    handled.add(index);
    if (opcode === 50) {
      const from = sourceLogGPS(b, 5), to = sourceLogGPS(b, 9), reason = v.getUint32(13, true);
      if (!from.location) continue; // original LogMessage cannot find a newly created Token at location 0
      const before = timeline.cardAt(index, from), card = before && timeline.cardById(index, before.id, 'after');
      if (!card) continue;
      // LogMessage runs before MoveAsync.RefreshData: raw code uses printed data, zero uses then-current query data.
      const dataType = v.getInt32(1, true) > 0 ? catalog.get(v.getInt32(1, true))?.type : before.type;
      const monster = !!((dataType ?? 0) & 1), pendulum = !!((dataType ?? 0) & 0x1000000);
      if (up(to) && location(to, 4) && location(from, 2) && !location(to, 128)) continue;
      if ((reason & 0x800) && location(to, 4) && !location(from, 4) && !location(to, 128)) continue;
      if (location(from, 2) && location(to, 8) && up(to) && !monster) continue;
      if (location(from, 2) && location(to, 8) && up(to) && pendulum && [0, 4, 6, 7].includes(to.sequence)) continue;
      if (location(from, 8) && !location(to, 8) && !monster && (reason & 0x400)) continue;
      if (location(from, 128) && location(to, 128)) continue;
      if (location(from, 1) && location(to, 1)) continue;
      if (location(to, 4 | 8) && down(to)) continue;
      const boxed = !!(reason & 0x80), textReason = sourceLogMoveReason(from, to, reason & ~0x80);
      const token = !!((dataType ?? 0) & 0x4000), rows: SourceLogRow[] = [];
      if (boxed) rows.push({ kind: 'header', text: '代价', boxed: true });
      const display = card.code ? card : before;
      rows.push(row(index, opcode, display, token ? null : from, token ? from : to, textReason, boxed));
      add(index, opcode, rows, boxed ? 'cost' : undefined);
    } else if (opcode === 53) {
      const from = sourceLogGPS(b, 5), to = { ...from, position: b[9] };
      const card = timeline.cardAt(index, to, 'after');
      if (card) add(index, opcode, [row(index, opcode, card, null, to, location(from, 8) && (up(from) || down(from)) ? '盖放' : '更改表示形式')]);
    } else if (opcode === 55) {
      const from = sourceLogGPS(b, 5), to = sourceLogGPS(b, 13), reason = from.controller === to.controller ? '移动' : '转移控制权';
      const pairs = [ { from, to: { ...to, position: from.position }, rawCode: v.getInt32(1, true) },
        { from: to, to: { ...from, position: to.position }, rawCode: v.getInt32(9, true) } ];
      const rows = pairs.flatMap(p => {
        const card = timeline.cardAt(index, p.to, 'after');
        return card ? [row(index, opcode, p.rawCode > 0 ? card : { ...card, code: 0, name: '', type: undefined }, p.from, p.to, reason)] : [];
      });
      if (rows.length) add(index, opcode, rows, 'swap');
    } else {
      if (b[1] > 1 || b.length !== 3 + b[2] * 4) throw Error('Invalid source move log Draw');
      const context = timeline.contextAt(index), count = b[2], start = timeline.cardsAt(index).filter(c => c.controller === b[1] && c.location === 2).length;
      const cards = Array.from({ length: count }, (_, i) => timeline.cardAt(index,
        { controller: b[1], location: 2, sequence: start + i, position: 1 }, 'after')).filter((c): c is Card => !!c);
      if (!cards.length) continue;
      if (context.turn === 0 && count > 1) {
        add(index, opcode, [{ kind: 'header', text: '抽卡', boxed: false }, ...cards.map(c => row(index, opcode, c, null, c, ''))], 'opening-draw');
      } else if (cards.every(c => !c.code)) {
        add(index, opcode, [row(index, opcode, cards[0], null, cards[0], `抽卡 x ${count}`)], 'unknown-draw');
      } else add(index, opcode, cards.map(c => row(index, opcode, c, null, c, '抽卡')), 'draw');
    }
  }
  return { entries, logs, handled };
}
