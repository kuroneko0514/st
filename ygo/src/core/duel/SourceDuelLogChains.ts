import type { NativeState } from './NativeDuelClient';
import { hiddenOpponentCard, sourceLogBytes, sourceLogCardTimeline, sourceLogGPS } from './SourceDuelLogCards';
import { sourceLogSingleCard, type SourceLogCard, type SourceLogCardEntry,
  type SourceLogCatalog, type SourceLogRow } from './SourceDuelLogTypes';

const consumed = new Set([70, 71, 72, 73, 74, 75, 76]);
/** LogMessage runs before DuelMessage. Card references follow physical identity, not old GPS.
 * Source Chained/ChainSolved have no rows; ChainEnd's label uses the last solving index.
 * Safe text/rows are a projection of the original log Prefabs, not their visual layout. */
export function nativeDuelChainLog(state: NativeState | null, viewer = 0,
  catalog: SourceLogCatalog = new Map(), timeline = sourceLogCardTimeline(state, viewer, catalog)) {
  const entries: SourceLogCardEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  const issues: Array<{ index: number; reason: string }> = [];
  if (!state?.session) return { entries, logs, handled, issues };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native chain log viewer');
  const chains: Array<string | undefined> = [], negated = new Set<number>();
  let solving = 0, lastConfirmed: string | undefined;
  const label = (card: SourceLogCard) => `${card.controller === viewer ? '我方' : '对方'} · ${card.name || '未知卡片'}`;
  const add = (index: number, opcode: number, rows: SourceLogRow[], cards: SourceLogCard[], group: string) => {
    const text = rows.map(row => row.text).join('\n'), context = timeline.contextAt(index);
    entries.push({ index, opcode, kind: 'chain', text, rows, safeCards: cards, group,
      turn: context.turn, phase: context.phase });
    logs.set(index, text);
  };
  for (const event of state.fieldEvents ?? []) {
    const { index, opcode } = event;
    if (opcode === 4 || opcode === 162) {
      chains.length = 0; negated.clear(); solving = 0; lastConfirmed = undefined;
      if (opcode === 4) { entries.length = 0; logs.clear(); issues.length = 0; }
      continue;
    }
    if ([60, 62, 64].includes(opcode)) {
      const b = sourceLogBytes(event, [9]), card = timeline.cardAt(index, sourceLogGPS(b, 5));
      if (card) lastConfirmed = card.id;
      continue;
    }
    if (!consumed.has(opcode)) continue;
    const b = sourceLogBytes(event, opcode === 70 ? [17] : opcode === 74 ? [1] : [2]);
    handled.add(index);
    if (opcode === 71 || opcode === 73) continue;
    if (opcode === 74) {
      const text = solving > 1 ? '连锁结束' : '处理结束';
      add(index, opcode, [{ kind: 'header', text, boxed: false }], [], 'end');
      chains.length = 0; negated.clear(); solving = 0;
      continue;
    }
    if (opcode === 70) {
      const gps = sourceLogGPS(b, 5), existing = timeline.cardAt(index, gps);
      // Missing identities still occupy their wire link. Never shift later resolutions.
      const link = b[16] || chains.length + 1;
      chains[link - 1] = existing?.id;
      if (!existing) { issues.push({ index, reason: 'Chaining card not found' }); continue; }
      const current = timeline.cardAt(index, gps, 'after') ?? existing;
      const code = !timeline.revealAll && hiddenOpponentCard(gps, viewer) ? 0 : new DataView(b.buffer).getInt32(1, true);
      const definition = code > 0 ? catalog.get(code) : undefined;
      const card: SourceLogCard = { ...current, ...gps, code: code > 0 ? code : 0, name: code > 0 ? definition?.name?.trim() || '未知卡片' : '',
        type: code > 0 ? current.type ?? definition?.type : undefined };
      const context = timeline.contextAt(index), cache = existing.cacheFrom;
      const handEntry = card.id === context.lastMove?.card.id && card.id !== lastConfirmed
        && gps.location === 8 && cache?.location === 2;
      const pendulum = !!((card.type ?? 0) & 0x1000000) && !!(gps.position & 5)
        && !(gps.position & 10) && (context.masterRule > 3 ? [0, 4] : [6, 7]).includes(gps.sequence);
      const reason = handEntry && pendulum ? '灵摆发动' : '发动';
      const rows: SourceLogRow[] = [];
      if (link > 1) rows.push({ kind: 'header', text: `连锁 ${link} · ${label(card)}`, boxed: false,
        chain: { index: link, card } });
      rows.push(sourceLogSingleCard(index, opcode, card, handEntry ? cache! : null, gps, reason,
        { viewer, indent: solving > 0 }));
      if (handEntry) lastConfirmed = card.id;
      add(index, opcode, rows, [card], 'activate');
      continue;
    }
    const chainIndex = b[1];
    if (opcode === 72) solving = chainIndex;
    if (!chainIndex || chainIndex > chains.length) { issues.push({ index, reason: 'Chain index overflow' }); continue; }
    const id = chains[chainIndex - 1], card = id && timeline.cardById(index, id);
    if (!card) { issues.push({ index, reason: 'Chain card identity unavailable' }); continue; }
    if (opcode === 72) {
      add(index, opcode, [{ kind: 'header', text: `效果处理 ${chainIndex} · ${label(card)}`, boxed: false,
        chain: { index: chainIndex, card } }], [card], 'resolve');
    } else {
      // DuelMessage sets GameCard.negated after logging 75, and clears it at ChainEnd.
      if (opcode === 76 && negated.has(chainIndex)) continue;
      const reason = opcode === 75 ? '发动无效' : '效果无效';
      const row = sourceLogSingleCard(index, opcode, card, null, card, reason, { viewer, indent: solving > 0 });
      add(index, opcode, [row], [card], 'negate');
      if (opcode === 75) negated.add(chainIndex);
    }
  }
  return { entries, logs, handled, issues };
}
