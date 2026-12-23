import type { NativeState } from './NativeDuelClient';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { hiddenOpponentCard, sourceLogBytes, sourceLogCardTimeline, sourceLogGPS } from './SourceDuelLogCards';
import { sourceDuelMoveLog } from './SourceDuelLogMoves';
import { nativeDuelSummonLog } from './SourceDuelLogSummons';
import { nativeDuelChainLog } from './SourceDuelLogChains';
import { nativeDuelRevealLog } from './SourceDuelLogReveals';
import { nativeDuelRandomLog } from './SourceDuelLogRandom';
import { nativeDuelCounterLog, type SourceLogCounterEntry } from './SourceDuelLogCounters';
import { nativeDuelHintLog, type SourceLogHintEntry } from './SourceDuelLogHints';
import { nativeDuelAttackLog, type SourceLogAttackEntry } from './SourceDuelLogAttacks';
import type { SourceLogCardEntry, SourceLogCatalog } from './SourceDuelLogTypes';

type Side = '我方' | '对方';
interface LogContext { index: number; opcode: number; turn: number; phase: number; text: string }
export type SourceDuelLogEntry = (LogContext & (
  | { kind: 'turn'; player: number; side: Side; lp: number[] }
  | { kind: 'phase' }
  | { kind: 'lp'; player: number; side: Side; reason: string; amount: number;
      from: number; to: number; displayLp: number; red: boolean; indent: boolean }
)) | SourceLogCardEntry | SourceLogCounterEntry | SourceLogHintEntry | SourceLogAttackEntry;
export interface SourceDuelResult {
  index: number; turn: number; phase: number; player: number; reason: number;
  outcome: 'win' | 'lose' | 'draw'; text: string | null; matchKillCode: number;
}
const phases: Record<number, string> = {
  1: '抽卡阶段', 2: '准备阶段', 4: '主要阶段1', 128: '战斗阶段', 256: '主要阶段2', 512: '结束阶段',
};
// zh-CN/strings.conf !victory. Missing codes deliberately resolve to an empty string (StringHelper.Get).
const victories: Record<number, string> = {
  0: '投降', 1: '基本分变成0', 2: '没有卡可抽', 3: '超时', 4: '失去连接',
  16: '「被封印的艾克佐迪亚」特殊胜利', 17: '「终焉的倒计时」特殊胜利',
  18: '「毒蛇神 维诺米纳迦」特殊胜利', 19: '「光之创造神 哈拉克提」特殊胜利',
  20: '「究极封印神 艾克佐迪奥斯」特殊胜利', 21: '「通灵盘」特殊胜利',
  22: '「最终一战！」特殊胜利', 23: '「No.88 机关傀儡-命运狮子」特殊胜利',
  24: '「混沌No.88 机关傀儡-灾厄狮子」特殊胜利', 25: '「头奖壶7」特殊胜利',
  26: '「魂之接力」特殊胜利', 27: '「鬼计惰天使」特殊胜利', 28: '「幻煌龙的天涡」特殊胜利',
  29: '「方程式运动员胜利团队」特殊胜利', 30: '「飞行象」特殊胜利', 31: '「守护神 艾克佐迪亚」特殊胜利',
  32: '「真艾克佐迪亚」特殊胜利', 33: '「混沌虚数No.1000 梦幻虚光神 原数天灵·原数天地」特殊胜利',
  34: '「席取-六双丸」特殊胜利', 35: '「火器的祝台」特殊胜利',
};
export function sourceVictoryReason(reason: number): string {
  return victories[reason] ?? '';
}
const displayLp = (value: number) => Math.min(99_999_999, Math.max(0, value));
const consumed = new Set([4, 5, 40, 41, 91, 92, 94, 100, 170]);

/** LogMessage -> DuelLog: rebuild complete history, never use final card/LP state to fill the past.
 * Current NativeDuel.start uses set_player_info(..., 8000, 5, 1). Other hosts must supply initialLp.
 * `logs` is a plain-text projection; entries retain source row semantics for the Prefab presenter.
 * Win is a separate DuelMessage system notification, never a DuelLog row. */
export function nativeDuelLog(state: NativeState | null, viewer = 0, initialLp: readonly [number, number] = [8000, 8000],
  catalog: SourceLogCatalog = new Map(), revealAll = false) {
  state = sourceDuelOrderedState(state, viewer);
  const entries: SourceDuelLogEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  let result: SourceDuelResult | null = null, resetIndex = -1;
  if (!state?.session) return { entries, logs, handled, result, resetIndex };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native duel log viewer');
  if (initialLp.length !== 2 || initialLp.some(v => !Number.isInteger(v) || v < 0 || v > 0x7fffffff))
    throw Error('Invalid native duel log initial LP');
  let life = [...initialLp], turn = 0, phase = 0, matchKillCode = 0, previousIndex = -1;
  const side = (player: number): Side => player === viewer ? '我方' : '对方';
  const add = (entry: SourceDuelLogEntry) => { entries.push(entry); logs.set(entry.index, entry.text); };
  for (const event of state.fieldEvents ?? []) {
    if (!Number.isSafeInteger(event.index) || event.index <= previousIndex)
      throw Error('Invalid native duel log event order');
    previousIndex = event.index;
    // DuelMessage.ResetState clears the actual DuelLog after LogMessage.ReloadField.
    // Keep processor context, but do not resurrect pre-reload rows during a rebuild.
    if (event.opcode === 162) {
      // A completed full-information report still needs earlier turns, moves and LP changes.
      if (!revealAll) { resetIndex = event.index; entries.length = 0; logs.clear(); }
      handled.add(event.index); continue;
    }
    if (!consumed.has(event.opcode)) continue;
    if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) throw Error('Invalid native duel log raw');
    const bytes = Uint8Array.from(event.raw.match(/../g)!, b => parseInt(b, 16));
    const expected = event.opcode === 4 ? [18, 19] : event.opcode === 40 ? [2]
      : [5, 41].includes(event.opcode) ? [3] : event.opcode === 170 ? [5] : [6];
    if (!expected.includes(bytes.length) || bytes[0] !== event.opcode
      || ([40, 91, 92, 94, 100].includes(event.opcode) && bytes[1] > 1)
      || (event.opcode === 5 && bytes[1] > 2)) throw Error('Invalid native duel log message');
    handled.add(event.index);
    const data = new DataView(bytes.buffer), { index, opcode } = event;
    if (opcode === 4) {
      const offset = bytes.length === 19 ? 3 : 2;
      life = [data.getInt32(offset, true), data.getInt32(offset + 4, true)];
      turn = phase = matchKillCode = 0; result = null; resetIndex = index;
      entries.length = 0; logs.clear();
    } else if (opcode === 40) {
      turn++;
      const lp = [displayLp(life[viewer]), displayLp(life[1 - viewer])], player = bytes[1];
      add({ kind: 'turn', index, opcode, turn, phase, player, side: side(player), lp,
        text: `第${turn}回合 · ${side(player)} · LP ${lp[0]} / ${lp[1]}` });
    } else if (opcode === 41) {
      phase = data.getUint16(1, true);
      // LogMessage.NewPhase intentionally omits BattleStart/BattleStep/Damage/DamageCal.
      if (phases[phase]) add({ kind: 'phase', index, opcode, turn, phase, text: phases[phase] });
    } else if (opcode === 170) matchKillCode = data.getInt32(1, true);
    else if (opcode === 5) {
      const player = bytes[1], reason = bytes[2], outcome = player === 2 ? 'draw'
        : player === viewer || reason === 4 ? 'win' : 'lose';
      // MatchKill requires a source-catalog name; do not guess it from the final board.
      const text = outcome === 'draw' ? '' : matchKillCode > 0 ? null
        : `${outcome === 'win' ? '游戏胜利' : '游戏败北'}，原因：${sourceVictoryReason(reason)}`;
      result = { index, turn, phase, player, reason, outcome, text, matchKillCode };
    } else {
      const player = bytes[1], value = data.getInt32(2, true), from = life[player];
      const reason = opcode === 91 ? '伤害' : opcode === 92 ? '回复' : opcode === 100 ? '代价' : '基本分改变';
      const diff = opcode === 94 ? value - from : opcode === 92 ? value : -value;
      life[player] = opcode === 94 ? value : from + diff;
      const amount = opcode === 94 ? Math.abs(diff) : value, to = life[player], lp = displayLp(to);
      add({ kind: 'lp', index, opcode, turn, phase, player, side: side(player), reason, amount,
        from, to, displayLp: lp, red: opcode === 94 ? diff < 0 : opcode !== 92, indent: opcode === 100,
        text: `${side(player)} ${reason} ${amount} · LP ${lp}` });
    }
  }
  const timeline = sourceLogCardTimeline(state, viewer, catalog, revealAll);
  // The summon row reader uses the raw code directly, independently of the timeline.
  const summonState = revealAll ? state : { ...state, fieldEvents: state.fieldEvents?.map(event => {
    if (event.opcode !== 60 && event.opcode !== 62) return event;
    const b = sourceLogBytes(event, [9]);
    return hiddenOpponentCard(sourceLogGPS(b, 5), viewer)
      ? { ...event, raw: event.raw.slice(0, 2) + '00000000' + event.raw.slice(10) } : event;
  }) };
  const cards = [sourceDuelMoveLog(state, viewer, catalog, timeline), nativeDuelSummonLog(summonState, viewer, catalog, timeline),
    nativeDuelChainLog(state, viewer, catalog, timeline), nativeDuelRevealLog(state, viewer, catalog, timeline),
    nativeDuelRandomLog(state, viewer, catalog, timeline), nativeDuelCounterLog(state, viewer, catalog, timeline),
    nativeDuelHintLog(state, viewer, catalog, timeline), nativeDuelAttackLog(state, viewer, catalog, timeline)];
  for (const group of cards) {
    entries.push(...group.entries.filter(entry => entry.index > resetIndex));
    for (const [index, text] of group.logs) if (index > resetIndex) logs.set(index, text);
    for (const index of group.handled) handled.add(index);
  }
  entries.sort((a, b) => a.index - b.index);
  // DuelLog.AddLog applies chain indentation to unboxed single-card rows.
  let solvingIndex = 0;
  const solvingAt = new Map<number, number>();
  for (const event of state.fieldEvents ?? []) {
    if ([4, 74, 162].includes(event.opcode)) solvingIndex = 0;
    if (event.opcode === 72) solvingIndex = parseInt(event.raw.slice(2, 4), 16);
    solvingAt.set(event.index, solvingIndex);
  }
  for (const entry of entries) if ('rows' in entry) {
    const solving = (solvingAt.get(entry.index) ?? 0) > 0;
    const group = 'group' in entry ? entry.group : undefined;
    entry.rows = entry.rows.map(row => row.kind === 'card'
      ? solving && !row.boxed ? { ...row, indent: true } : row
      : row.chain || row.prefab || group === 'end' || group === 'target' ? row
      : { ...row, prefab: solving ? 'DuelLogText2' : 'DuelLogText' });
  }
  return { entries, logs, handled, result, resetIndex };
}
