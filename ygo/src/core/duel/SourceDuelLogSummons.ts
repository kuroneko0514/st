import type { NativeState } from './NativeDuelClient';
import { sourceLogBytes as read, sourceLogCardTimeline, sourceLogGPS as gps } from './SourceDuelLogCards';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { sourceLogSingleCard } from './SourceDuelLogTypes';
import type { SourceLogCard, SourceLogCardEntry, SourceLogCatalog, SourceLogRow } from './SourceDuelLogTypes';

const consumed = new Set([6, 54, 60, 61, 62, 63, 64, 65, 83]);
/** LogMessage runs before DuelMessage. Complete raw history is the sole identity source.
 * SpSummoned/Summoned/FlipSummoned are silent in LogMessage; only UpdateData ends Pendulum rows.
 * A catalog supplies printed types/names, never hidden identities or current board state. */
export function nativeDuelSummonLog(state: NativeState | null, viewer = 0,
  catalog: SourceLogCatalog = new Map(), timeline?: ReturnType<typeof sourceLogCardTimeline>) {
  const entries: SourceLogCardEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  if (!state?.session) return { entries, logs, handled };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native summon log viewer');
  state = sourceDuelOrderedState(state, viewer)!;
  timeline ??= sourceLogCardTimeline(state, viewer, catalog);
  let inPendulumSummon = false, chainCount = 0, chainSolvingIndex = 0;
  const targetIds: string[] = [];
  const pendulum = (card: SourceLogCard | undefined, masterRule: number) => !!card
    && !!(card.location & 8) && !(card.position & 10)
    && (masterRule > 3 ? [0, 4] : [6, 7]).includes(card.sequence)
    && !!((catalog.get(card.code)?.type ?? 0) & 0x1000000);
  const add = (index: number, opcode: number, rows: SourceLogRow[], group?: string) => {
    const { turn, phase } = timeline.contextAt(index);
    const text = rows.map(row => row.text).join('\n');
    entries.push({ index, opcode, kind: 'summon', turn, phase, text, rows, group,
      safeCards: rows.flatMap(row => row.kind === 'card' ? [row.card] : []) });
    logs.set(index, text);
  };
  for (const event of state.fieldEvents ?? []) {
    const { index, opcode } = event;
    if ([4, 162].includes(opcode)) {
      inPendulumSummon = false; chainCount = chainSolvingIndex = 0; targetIds.length = 0;
      if (opcode === 4) { entries.length = 0; logs.clear(); }
      continue;
    }
    // Observe source chain state without claiming chain rows from their owning module.
    if (opcode === 70) {
      const b = read(event);
      if (b.length !== 17) throw Error('Invalid native summon log Chaining');
      if (timeline.cardAt(index, gps(b, 5))) chainCount++;
      continue;
    }
    if (opcode === 72) {
      const b = read(event);
      if (b.length !== 2) throw Error('Invalid native summon log ChainSolving');
      chainSolvingIndex = b[1]; continue;
    }
    if (opcode === 74) { chainCount = chainSolvingIndex = 0; targetIds.length = 0; continue; }
    // RandomSelected appends to the same source cardsBeTarget list; only BecomeTarget tests Pendulum.
    if (opcode === 81) {
      const b = read(event);
      if (b.length < 3 || b.length !== 3 + b[2] * 4) throw Error('Invalid native summon log RandomSelected');
      for (let i = 0; i < b[2]; i++) {
        const card = timeline.cardAt(index, gps(b, 3 + i * 4));
        if (card) targetIds.push(card.id);
      }
      continue;
    }
    if (!consumed.has(opcode)) continue;
    const b = read(event);
    if (([54, 60, 62, 64].includes(opcode) && b.length !== 9)
      || ([61, 63, 65].includes(opcode) && b.length !== 1)
      || (opcode === 83 && (b.length < 2 || b.length !== 2 + b[1] * 4)))
      throw Error('Invalid native summon log message');
    handled.add(index);
    if ([61, 63, 65].includes(opcode)) continue;
    const context = timeline.contextAt(index);
    if (opcode === 6) {
      if (inPendulumSummon) {
        inPendulumSummon = false; targetIds.length = 0;
        add(index, opcode, [{ kind: 'header', text: '灵摆召唤结束', boxed: false,
          indent: chainSolvingIndex > 0, prefab: chainSolvingIndex > 0 ? 'DuelLogText2' : 'DuelLogText' }], 'pendulum-end');
      }
    } else if (opcode === 54) {
      const move = context.lastMove;
      if (move) add(index, opcode,
        [sourceLogSingleCard(index, opcode, move.card, move.card.cacheFrom ?? move.from, move.card, '盖放', { viewer })]);
    } else if (opcode === 83) {
      const cards: SourceLogCard[] = [];
      for (let i = 0; i < b[1]; i++) {
        const card = timeline.cardAt(index, gps(b, 2 + i * 4));
        if (!card) continue;
        cards.push(card); targetIds.push(card.id);
        if ([4, 256].includes(context.phase) && chainCount === 0 && targetIds.length === 2) {
          const first = timeline.cardById(index, targetIds[0]), second = timeline.cardById(index, targetIds[1]);
          if (pendulum(first, context.masterRule) && pendulum(second, context.masterRule)
            && first!.controller === second!.controller) inPendulumSummon = true;
        }
      }
      const first = targetIds.length === 1 ? timeline.cardById(index, targetIds[0]) : undefined;
      if (inPendulumSummon || (chainCount === 0 && pendulum(first, context.masterRule))) continue;
      add(index, opcode, [{ kind: 'header', text: '对象', boxed: false, indent: chainCount > 0 },
        ...cards.map(card => sourceLogSingleCard(index, opcode, card, null, card, '', { viewer, indent: true }))], 'target');
    } else {
      const to = gps(b, 5), card = timeline.cardAt(index, to);
      if (!card) continue; // Original DebugNoCard returns without a row.
      const code = Math.max(0, new DataView(b.buffer).getInt32(1, true)), printed = catalog.get(code);
      const safe = { ...card, code, name: code ? printed?.name ?? '' : '', type: code ? printed?.type : undefined };
      const reason = opcode === 60 ? '召唤' : opcode === 64 ? '反转召唤'
        : context.lastSpSummonReason & 0x100000 ? '仪式召唤'
        : context.lastSpSummonReason & 0x40000 ? '融合召唤'
        : context.lastSpSummonReason & 0x80000 ? '同调召唤'
        : context.lastSpSummonReason & 0x200000 ? '超量召唤'
        : context.lastSpSummonReason & 0x10000000 ? '连接召唤'
        : inPendulumSummon ? '灵摆召唤' : '特殊召唤';
      add(index, opcode, [sourceLogSingleCard(index, opcode, safe,
        (card.type ?? 0) & 0x4000 ? null : card, to, reason, { viewer })]);
    }
  }
  return { entries, logs, handled };
}
