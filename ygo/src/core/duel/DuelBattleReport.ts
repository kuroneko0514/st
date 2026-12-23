import type { Card } from '../deck/DeckEditorModel';
import { stripInvisibleControls } from './browser/DuelDirective';
import type { NativeState, NativePrompt } from './NativeDuelClient';
import { nativeTypeLine } from './NativeDuelClient';
import { nativeDuelLog, sourceVictoryReason } from './SourceDuelLog';
import { sourceLogBytes, sourceLogCardTimeline, sourceLogConfirmBytes, sourceLogGPS } from './SourceDuelLogCards';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { sourceDescription } from './SourcePromptText';
import { sourceLogMoveReason } from './SourceDuelLogMoves';

/** Original local /api/export payload. Never send the export's diagnostics, paths or AI trace to chat. */
export interface DuelBattleReportInput {
  state: NativeState;
  /** Seat in the supplied export. BrowserWorker already projects the human to seat 0. */
  viewer?: 0 | 1;
  messages: Array<{ index: number; opcode: number; raw: string; prompt?: NativePrompt | null }>;
  responses: Array<{ id: string; prompt: number; raw: string; message_count: number; automatic_empty_chain?: boolean }>;
  decks: Array<{ main: number[]; extra: number[]; side: number[] }>;
  sourceQueries?: NativeState['sourceQueries'];
  sourceInitialCounts?: NativeState['sourceInitialCounts'];
}

export interface DuelBattleReport {
  session: string;
  text: string;
  publicSummary?: string;
  eventCount: number;
  responseCount: number;
  cardCount: number;
  unresolved: number;
}

const MAJOR_PHASES: Record<number, string> = {
  1: '抽卡阶段',
  2: '准备阶段',
  4: '主要阶段1',
  8: '战斗阶段',
  128: '战斗阶段',
  256: '主要阶段2',
  512: '结束阶段',
};

const MONSTER_POS_SHORT: Record<number, string> = {
  1: '表侧攻击',
  2: '里侧攻击',
  4: '表侧守备',
  8: '里侧守备',
};

const IMPERM_CODE = 10045474;

/** Opcodes silently ignored in the condensed story battle report (protocol sync, UI hints, prompt menus, chain bookkeeping). */
const SILENT_OPCODES = new Set([
  1, 3, 4, 6, 7,
  10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132,
  32, 33, 34, 36, 37, 38, 39,
  61, 63, 65,
  71, 73, 74,
  80, 81,
  113, 114,
  160, 162, 163, 164, 165,
]);

// Keep the report's own headings and bullets. Neutralize markup and Tavern macros only in data.
function plainText(value: string, multiline = false): string {
  const clean = stripInvisibleControls(value).replace(/\r(?!\n)|[\u2028\u2029]/g, '\n')
    .replace(/[<>&`*_~|{}\[\]\\]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
  if (!multiline) return clean.replace(/\s+/g, ' ').trim();
  return clean.replace(/^[ \t]*(?:[#=+\-]|\d+[.)](?=\s))/gm, s =>
    s.trim().replace(/.$/, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0)));
}
const printedName = (card?: Card) => plainText(card?.name ?? '') || '未知卡片';
const stat = (value: number) => Number.isFinite(value) && value >= 0 ? String(value) : '?';
const side = (player: number) => `P${player + 1}`;
const isFaceDown = (position?: number) => !!((position ?? 0) & 0x0a);
const isFaceUp = (position?: number) => !!((position ?? 0) & 0x05);

/**
 * Converts a player's local OCGCore zone sequence into a unified 1..5 board column
 * (always viewed left-to-right from P1's perspective) so identical column numbers mean
 * the exact same vertical column (纵列) across both players, including Extra Monster Zones.
 */
export function unifiedBoardColumn(controller: number, location: number, sequence?: number): number | null {
  if (sequence === undefined || sequence < 0) return null;
  if (location & 128) return null;
  if (location & 4) {
    if (sequence < 5) return controller === 0 ? sequence + 1 : 5 - sequence;
    if (sequence === 5) return controller === 0 ? 2 : 4;
    if (sequence === 6) return controller === 0 ? 4 : 2;
    return null;
  }
  if (location & 8) {
    if (sequence < 5) return controller === 0 ? sequence + 1 : 5 - sequence;
    if (sequence === 6) return controller === 0 ? 1 : 5;
    if (sequence === 7) return controller === 0 ? 5 : 1;
    return null;
  }
  return null;
}

function positionLabel(location: number, position?: number): string {
  if (!position) return '';
  if (location & 4) return MONSTER_POS_SHORT[position] ?? '';
  if (location & 8) return isFaceDown(position) ? '里侧盖放' : isFaceUp(position) ? '表侧' : '';
  return '';
}

function shortZone(
  controller: number,
  location: number,
  sequence?: number,
  position?: number,
  includePosition = false,
): string {
  const owner = side(controller);
  if (location & 128) return `${owner}超量素材`;
  const col = unifiedBoardColumn(controller, location, sequence);
  const colTag = col !== null ? `·列${col}` : '';
  let zone = '未知区域';
  if (location & 4) {
    zone = sequence !== undefined && sequence >= 5 ? `额外怪兽区${colTag}` : `怪兽区${colTag}`;
  } else if (location & 8) {
    zone = sequence === 5 ? '场地区' : `魔陷区${colTag}`;
  } else if (location & 2) {
    zone = '手牌';
  } else if (location & 16) {
    zone = '墓地';
  } else if (location & 32) {
    zone = '除外';
  } else if (location & 64) {
    zone = '额外卡组';
  } else if (location & 1) {
    zone = '卡组';
  }
  const posText = includePosition ? positionLabel(location, position) : '';
  return `${owner}${zone}${posText ? `·${posText}` : ''}`;
}

function formatGroupedLabels(labels: readonly string[]): string {
  if (!labels.length) return '无';
  const order: string[] = [];
  const counts = new Map<string, number>();
  for (const label of labels) {
    if (!counts.has(label)) order.push(label);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return order.map(label => {
    const count = counts.get(label) ?? 1;
    return count > 1 ? `${label}×${count}` : label;
  }).join('、');
}

function formatDeckCounts(codes: readonly number[], catalog: ReadonlyMap<number, Card>): string {
  const labels = codes
    .map(raw => raw & 0x7fffffff)
    .filter(code => code > 0)
    .map(code => `「${printedName(catalog.get(code))}」`);
  return formatGroupedLabels(labels);
}

const LINK_ARROW_BITS: ReadonlyArray<[number, string, number, number]> = [
  [0x040, '↖', -1, -1],
  [0x080, '↑', -1, 0],
  [0x100, '↗', -1, 1],
  [0x008, '←', 0, -1],
  [0x020, '→', 0, 1],
  [0x001, '↙', 1, -1],
  [0x002, '↓', 1, 0],
  [0x004, '↘', 1, 1],
];

export function formatLinkArrows(marker: number): string {
  return LINK_ARROW_BITS.filter(([bit]) => (marker & bit) !== 0).map(([, arrow]) => arrow).join('');
}

function formatCardStats(card: Card): string {
  const isMonster = !!(card.type & 0x1);
  if (!isMonster) return '';
  const isLink = !!(card.type & 0x4000000);
  const atk = stat(card.atk);
  if (isLink) {
    const rating = card.level & 0xff;
    const arrows = formatLinkArrows(card.def);
    return `ATK ${atk} / LINK-${rating}${arrows ? ` ${arrows}` : ''}`;
  }
  const def = stat(card.def);
  return `ATK ${atk} / DEF ${def}`;
}

interface GridMonster {
  controller: number;
  location: number;
  sequence: number;
  position?: number;
  code: number;
}

export interface ExtraLinkInfo {
  owner: number;
  shape: 'V字额外连接（V-Link）' | 'U字额外连接（U-Link）' | '额外连接（Extra Link）';
  path: Array<{ code: number; col: number; row: number; controller: number; isEmz: boolean }>;
}

function monsterGridCoords(c: GridMonster): { row: number; col: number; isEmz: boolean } | null {
  if (!(c.location & 4) || (c.location & 128)) return null;
  const col = unifiedBoardColumn(c.controller, c.location, c.sequence);
  if (col === null) return null;
  if (c.sequence >= 5) return { row: 1, col, isEmz: true };
  return { row: c.controller === 0 ? 2 : 0, col, isEmz: false };
}

function linkedTargetsOf(c: GridMonster, marker: number): Set<string> {
  const pos = monsterGridCoords(c);
  const targets = new Set<string>();
  if (!pos || !marker) return targets;
  const flip = c.controller === 0 ? 1 : -1;
  for (const [bit, , dr, dc] of LINK_ARROW_BITS) {
    if (!(marker & bit)) continue;
    const nr = pos.row + dr * flip;
    const nc = pos.col + dc * flip;
    if (nr >= 0 && nr <= 2 && nc >= 1 && nc <= 5) {
      targets.add(`${nr}:${nc}`);
    }
  }
  return targets;
}

/**
 * Detects whether either player currently holds an Extra Link (occupying both Extra Monster Zones
 * connected by a chain of mutually linked Link Monsters) and classifies V-Link vs U-Link.
 */
export function detectExtraLink(
  cards: readonly GridMonster[],
  catalog: ReadonlyMap<number, Card>,
): ExtraLinkInfo | null {
  type Node = { key: string; card: GridMonster; row: number; col: number; isEmz: boolean; pointsTo: Set<string> };
  const byPos = new Map<string, Node>();
  for (const c of cards) {
    if (!(c.location & 4) || (c.location & 128) || isFaceDown(c.position)) continue;
    const meta = catalog.get(c.code & 0x7fffffff);
    if (!meta || !(meta.type & 0x4000000)) continue;
    const coords = monsterGridCoords(c);
    if (!coords) continue;
    const key = `${coords.row}:${coords.col}`;
    byPos.set(key, { key, card: c, ...coords, pointsTo: linkedTargetsOf(c, meta.def) });
  }
  const left = byPos.get('1:2');
  const right = byPos.get('1:4');
  if (!left || !right || left.card.controller !== right.card.controller) return null;

  // BFS over mutual links (A points to B AND B points to A) from Left EMZ (1:2) to Right EMZ (1:4).
  const queue: string[][] = [[left.key]];
  const visited = new Set<string>([left.key]);
  let found: string[] | null = null;
  while (queue.length) {
    const path = queue.shift()!;
    const cur = byPos.get(path[path.length - 1])!;
    if (cur.key === right.key) {
      found = path;
      break;
    }
    for (const nextKey of cur.pointsTo) {
      if (visited.has(nextKey)) continue;
      const next = byPos.get(nextKey);
      if (!next || !next.pointsTo.has(cur.key)) continue;
      visited.add(nextKey);
      queue.push([...path, nextKey]);
    }
  }
  if (!found) return null;

  const nodes = found.map(k => byPos.get(k)!);
  const inner = nodes.slice(1, -1);
  const shape: ExtraLinkInfo['shape'] =
    nodes.length === 3 && inner[0]?.col === 3
      ? 'V字额外连接（V-Link）'
      : nodes.length === 5 && inner.map(n => n.col).join(',') === '2,3,4'
        ? 'U字额外连接（U-Link）'
        : '额外连接（Extra Link）';

  return {
    owner: left.card.controller,
    shape,
    path: nodes.map(n => ({ code: n.card.code & 0x7fffffff, col: n.col, row: n.row, controller: n.card.controller, isEmz: n.isEmz })),
  };
}

type TimelineStep =
  | { kind: 'text'; text: string }
  | { kind: 'move'; key: string; header: string; cards: string[]; codes: number[] }
  | { kind: 'target'; items: string[] };

/**
 * Deterministic, condensed battle report tailored for SillyTavern roleplay context.
 * Preserves all duel facts (turns, draws, summons, activations with hand/set origin,
 * unified board columns 列1～列5, negates, grouped moves/mills/targets, battles, LP,
 * final visible board with S/T face-up/set state, and full card text of actually involved cards)
 * while removing card IDs, side decks, prompt menus, raw queries, and protocol sync noise.
 */
export function buildDuelBattleReport(input: DuelBattleReportInput, catalog: ReadonlyMap<number, Card>): DuelBattleReport {
  if (!input.state.session || !input.state.winner) throw Error('决斗尚未结束，不能生成终局战报');
  if (!input.messages.length || input.messages.some((m, i) => m.index !== i)) throw Error('对局记录不连续，不能输出完整战报');
  if (
    (input.state.messageCount !== undefined && input.state.messageCount !== input.messages.length)
    || (input.state.responseCount !== undefined && input.state.responseCount !== input.responses.length)
  ) {
    throw Error('对局记录数量不完整，不能输出完整战报');
  }

  const { winner } = input.state;
  const viewer = input.viewer ?? input.state.sourceEventViewer ?? 0;
  if (![0, 1, 2].includes(winner.player) || !Number.isSafeInteger(winner.reason)
    || !Number.isSafeInteger(input.state.turn) || ![0, 1].every(i => Number.isFinite(input.state.lp?.[i])))
    throw Error('决斗终局数据不完整');
  const state: NativeState = {
    ...input.state,
    fieldEvents: input.messages.map(({ index, opcode, raw }) => ({ index, opcode, raw })),
    sourceInitialCounts: input.sourceInitialCounts ?? input.state.sourceInitialCounts,
    sourceQueries: input.sourceQueries ?? input.state.sourceQueries,
    sourceEventViewer: undefined,
    sourceSelections: undefined,
    sourceResponses: undefined,
  };
  const ordered = sourceDuelOrderedState(state, viewer)!;
  const log = nativeDuelLog(state, viewer, undefined, catalog, true);
  const timeline = sourceLogCardTimeline(ordered, viewer, catalog, true);
  const coreEvents = ordered.fieldEvents!.filter(e => e.sourceQueryIndex === undefined);
  const byCore = new Map(coreEvents.map(e => [e.coreIndex ?? e.index, e]));
  const turns = new Map(log.entries.flatMap(entry => entry.kind === 'turn' ? [[entry.index, entry] as const] : []));
  const lpChanges = new Map(log.entries.flatMap(entry => entry.kind === 'lp' ? [[entry.index, entry] as const] : []));
  const publicActions: string[] = [];
  const seats = (text: string) => text.replace(/我方|对方/g, label => side(label === '我方' ? viewer : 1 - viewer));
  const involved = new Set<number>();
  let unresolved = 0;

  const cardName = (raw: number) => {
    const code = raw & 0x7fffffff;
    if (!code) return '未知卡片';
    involved.add(code);
    return `「${printedName(catalog.get(code))}」`;
  };

  const at = (index: number, p: ReturnType<typeof sourceLogGPS>, after = false) => {
    const c = timeline.cardAt(index, p, after ? 'after' : 'before');
    return `${cardName(c?.code ?? 0)}（${shortZone(p.controller, p.location, p.sequence)}）`;
  };

  const effectHint = (value: number) => {
    if (!value) return '';
    const text = sourceDescription(value);
    if (text === '???') return '';
    return plainText(text);
  };

  // Only keep semantic player declarations (race/attribute/card name/number) from responses; drop menu chatter.
  const answers = new Map<number, DuelBattleReportInput['responses']>();
  for (const r of input.responses) {
    if (![140, 141, 142, 143].includes(r.prompt)) continue;
    const list = answers.get(r.message_count) ?? [];
    list.push(r);
    answers.set(r.message_count, list);
  }

  const declarationText = (r: DuelBattleReportInput['responses'][number]): string | null => {
    const p = input.messages.find(m => m.prompt?.id === r.id)?.prompt;
    if (!p) return null;
    const b = Uint8Array.from(r.raw.match(/../g) ?? [], x => parseInt(x, 16));
    const v = new DataView(b.buffer);
    const n = b.length >= 4 ? v.getInt32(0, true) : 0;
    if (p.kind === 'announce') return `${side(p.player)} 宣言卡片：${cardName(n)}`;
    if (p.kind === 'bits') {
      const labels = p.choices
        .filter(c => (n & c.value) !== 0)
        .map(c => sourceDescription((p.opcode === 140 ? 1020 : 1010) + Math.log2(c.value)));
      return `${side(p.player)} 宣言${p.opcode === 140 ? '种族' : '属性'}：${labels.join('、') || '无'}`;
    }
    if (p.opcode === 143) {
      const choice = b.length >= 4 ? p.choices.find(c => c.value === n) : undefined;
      return choice ? `${side(p.player)} 宣言数值：${plainText(String(choice.label ?? '未知'))}` : null;
    }
    return null;
  };

  // Build condensed turn/phase timeline with adjacent move/mill/target batching
  const timelineLines: string[] = [];
  let renderedSteps = 0;
  let inTurn = false;
  let pendingPhase: string | null = null;
  let activePhase: string | null = null;
  let openStep: TimelineStep | null = null;
  let lastSearchedCodes: Set<number> = new Set();

  // Track recent S&T placement/flip transitions so MSG_CHAINING knows hand-activated vs flipped-set-activated.
  const recentStOrigin = new Map<string, { kind: 'hand' | 'flipped'; stepIndex: number }>();
  // Track active chain links so HINT_ZONE (e.g. set Infinite Impermanence column lock) prints a crystal-clear note.
  const chainLinks = new Map<number, { code: number; controller: number; location: number; sequence: number }>();
  const negated = new Set<number>();
  let resolvingChain = 0;

  const slotKey = (controller: number, location: number, sequence: number) => `${controller}:${location}:${sequence}`;

  const flushStep = () => {
    if (!openStep) return;
    if (openStep.kind === 'text') {
      timelineLines.push(`- ${openStep.text}`);
    } else if (openStep.kind === 'move') {
      timelineLines.push(`- ${openStep.header}：${formatGroupedLabels(openStep.cards)}`);
    } else if (openStep.kind === 'target') {
      timelineLines.push(`- 取对象：${formatGroupedLabels(openStep.items)}`);
    }
    renderedSteps++;
    openStep = null;
  };

  const ensurePhase = () => {
    if (pendingPhase && pendingPhase !== activePhase) {
      flushStep();
      timelineLines.push(`[${pendingPhase}]`);
      activePhase = pendingPhase;
    }
    pendingPhase = null;
  };

  const emitText = (text: string) => {
    ensurePhase();
    flushStep();
    lastSearchedCodes = new Set();
    openStep = { kind: 'text', text };
    flushStep();
  };

  const emitMove = (reasonText: string, fromText: string, toText: string, code: number) => {
    ensurePhase();
    const label = cardName(code);
    const key = `${reasonText}|${fromText}|${toText}`;
    if (reasonText === '加入' || reasonText === '回收') {
      lastSearchedCodes.add(code & 0x7fffffff);
    } else {
      lastSearchedCodes = new Set();
    }
    if (openStep?.kind === 'move' && openStep.key === key) {
      openStep.cards.push(label);
      openStep.codes.push(code & 0x7fffffff);
      return;
    }
    flushStep();
    openStep = {
      kind: 'move',
      key,
      header: `${reasonText}（${fromText} → ${toText}）`,
      cards: [label],
      codes: [code & 0x7fffffff],
    };
  };

  const emitTargets = (items: string[]) => {
    if (!items.length) return;
    ensurePhase();
    lastSearchedCodes = new Set();
    if (openStep?.kind === 'target') {
      openStep.items.push(...items);
      return;
    }
    flushStep();
    openStep = { kind: 'target', items: [...items] };
  };

  for (let i = 0; i < input.messages.length; i++) {
    const m = input.messages[i];
    const index = byCore.get(m.index)?.index ?? m.index;
    if (m.opcode === 40) {
      flushStep();
      inTurn = true;
      pendingPhase = null;
      activePhase = null;
      lastSearchedCodes = new Set();
      recentStOrigin.clear();
      chainLinks.clear(); negated.clear();
      resolvingChain = 0;
      const turn = turns.get(index);
      if (turn) publicActions.push(`第${turn.turn}回合 · ${side(turn.player)}`);
      const turnText = turn
        ? `第${turn.turn}回合 · ${side(turn.player)} · LP ${turn.lp[viewer]} / ${turn.lp[1 - viewer]}`
        : '回合开始';
      if (timelineLines.length) timelineLines.push('');
      timelineLines.push(`=== ${turnText} ===`);
      renderedSteps++;
      continue;
    }
    if (m.opcode === 41) {
      const b = sourceLogBytes(m);
      const phaseCode = new DataView(b.buffer).getUint16(1, true);
      if (MAJOR_PHASES[phaseCode]) {
        flushStep();
        pendingPhase = MAJOR_PHASES[phaseCode];
      }
      continue;
    }
    if (m.opcode === 72) {
      const b = sourceLogBytes(m);
      resolvingChain = b[1];
      continue;
    }
    if (m.opcode === 74) {
      chainLinks.clear(); negated.clear();
      resolvingChain = 0;
      continue;
    }
    if (m.opcode === 2) {
      // MSG_HINT: capture HINT_ZONE (11) for set Infinite Impermanence column negation.
      const b = sourceLogBytes(m);
      if (b.length >= 7 && b[1] === 11) {
        const link = chainLinks.get(resolvingChain);
        const mask = new DataView(b.buffer).getUint32(3, true);
        if (link && link.code === IMPERM_CODE && link.location === 8 && link.sequence < 5 && mask === 1 << (8 + link.sequence)) {
          const col = unifiedBoardColumn(link.controller, link.location, link.sequence);
          if (col !== null) {
            emitText(`「无限泡影」同纵列效果生效：列${col} 魔陷区本回合效果无效`);
          }
        }
      }
      continue;
    }

    if (!SILENT_OPCODES.has(m.opcode) && !m.prompt) {
      const b = sourceLogBytes(m);
      const v = new DataView(b.buffer);
      const u32 = (offset: number) => v.getUint32(offset, true);

      if (m.opcode === 90) {
        const count = b[2];
        const drawn = Array.from({ length: count }, (_, k) => cardName(u32(3 + k * 4)));
        const prefix = !inTurn ? '起手 ' : '';
        emitText(`${prefix}${side(b[1])} 抽卡：${formatGroupedLabels(drawn)}`);
      } else if (m.opcode === 60 || m.opcode === 62 || m.opcode === 64) {
        const gps = sourceLogGPS(b, 5);
        const label = m.opcode === 60 ? '通常召唤' : m.opcode === 62 ? '特殊召唤' : '反转召唤';
        publicActions.push(`${side(gps.controller)} ${label}`);
        emitText(`${side(gps.controller)} ${label} ${cardName(u32(1))}（${shortZone(gps.controller, gps.location, gps.sequence, gps.position, true)}）`);
        if (m.opcode === 62 && (gps.location & 4) && gps.sequence >= 5) {
          const extraLink = detectExtraLink(timeline.cardsAt(index, 'after'), catalog);
          if (extraLink && extraLink.owner === gps.controller) {
            const chainDesc = extraLink.path
              .map(node => `${cardName(node.code)}（${node.isEmz ? '额外怪兽区' : '怪兽区'}·列${node.col}）`)
              .join(' ⇄ ');
            emitText(`达成 ${extraLink.shape}：${side(extraLink.owner)} 同时占领左右额外怪兽区（${chainDesc}）`);
          }
        }
      } else if (m.opcode === 54) {
        const gps = sourceLogGPS(b, 5);
        publicActions.push(`${side(gps.controller)} 盖放`);
        emitText(`${side(gps.controller)} 盖放 ${cardName(u32(1))}（${shortZone(gps.controller, gps.location, gps.sequence, gps.position || 8, true)}）`);
      } else if (m.opcode === 53) {
        const gps = sourceLogGPS(b, 5);
        const newPos = b[9];
        const isStFlipUp = (gps.location & 8) && isFaceDown(gps.position) && isFaceUp(newPos);
        if (isStFlipUp) {
          recentStOrigin.set(slotKey(gps.controller, gps.location, gps.sequence), { kind: 'flipped', stepIndex: m.index });
          // If immediately followed by MSG_CHAINING on the same S&T slot, merge into "翻开盖卡发动".
          const next = input.messages[i + 1];
          const nextIsSameChain = (() => {
            if (!next || next.opcode !== 70) return false;
            const nb = sourceLogBytes(next);
            const ngps = sourceLogGPS(nb, 5);
            return ngps.controller === gps.controller && ngps.location === gps.location && ngps.sequence === gps.sequence;
          })();
          if (nextIsSameChain) continue;
        }
        const pos = positionLabel(gps.location, newPos);
        emitText(`${side(gps.controller)} 变更表示形式：${cardName(u32(1))}（${shortZone(gps.controller, gps.location, gps.sequence)}）${pos ? ` → ${pos}` : ''}`);
      } else if (m.opcode === 55) {
        const from = sourceLogGPS(b, 5);
        const to = sourceLogGPS(b, 13);
        emitText(
          from.controller === to.controller
            ? `${side(from.controller)} 交换场上卡片位置（${shortZone(from.controller, from.location, from.sequence)} ↔ ${shortZone(to.controller, to.location, to.sequence)}）`
            : `控制权转移：${cardName(u32(1))}（${shortZone(from.controller, from.location, from.sequence)} ↔ ${shortZone(to.controller, to.location, to.sequence)}）`,
        );
      } else if (m.opcode === 50) {
        const from = sourceLogGPS(b, 5);
        const to = sourceLogGPS(b, 9);
        // Remember Hand -> Face-up S&T Zone placement so MSG_CHAINING marks "从手牌发动" (crucial for Impermanence/Spells).
        if ((from.location & 2) && (to.location & 8) && isFaceUp(to.position)) {
          recentStOrigin.set(slotKey(to.controller, to.location, to.sequence), { kind: 'hand', stepIndex: m.index });
        }
        if (log.logs.has(index)) {
          const reason = u32(13);
          const code = u32(1) || timeline.cardAt(index, to, 'after')?.code || 0;
          const reasonText = `${reason & 0x80 ? '代价·' : ''}${sourceLogMoveReason(from, to, reason & ~0x80)}`;
          emitMove(
            reasonText,
            shortZone(from.controller, from.location, from.sequence),
            shortZone(to.controller, to.location, to.sequence),
            code,
          );
        }
      } else if (m.opcode === 70) {
        const code = u32(1);
        const gps = sourceLogGPS(b, 5);
        publicActions.push(`${side(gps.controller)} 发动效果`);
        const hint = effectHint(u32(12));
        const chainNum = b[16];
        chainLinks.set(chainNum, { code: code & 0x7fffffff, controller: gps.controller, location: gps.location, sequence: gps.sequence });
        const key = slotKey(gps.controller, gps.location, gps.sequence);
        const origin = recentStOrigin.get(key);
        const freshOrigin = origin && m.index - origin.stepIndex <= 4 ? origin.kind : null;
        if (origin) recentStOrigin.delete(key);
        const verb = freshOrigin === 'hand'
          ? '从手牌发动'
          : freshOrigin === 'flipped'
            ? '翻开盖卡发动'
            : '发动';
        const chainTag = chainNum > 1 ? `（连锁${chainNum}）` : '';
        emitText(`${side(b[5])} ${verb} ${cardName(code)}（${shortZone(gps.controller, gps.location, gps.sequence)}）${hint ? `：${hint}` : ''}${chainTag}`);
      } else if (m.opcode === 75) {
        negated.add(b[1]);
        emitText(`连锁${b[1]} 发动被无效`);
      } else if (m.opcode === 76) {
        if (!negated.has(b[1])) emitText(`连锁${b[1]} 效果被无效`);
      } else if (m.opcode === 83) {
        const targets = Array.from({ length: b[1] }, (_, k) => at(index, sourceLogGPS(b, 2 + k * 4)));
        emitTargets(targets);
      } else if (m.opcode === 30 || m.opcode === 31 || m.opcode === 42) {
        const { start, count, player } = sourceLogConfirmBytes(m);
        const rawCodes = Array.from({ length: count }, (_, k) => u32(start + k * 7) & 0x7fffffff);
        const redundantSearchConfirm =
          m.opcode === 31 && rawCodes.length > 0 && rawCodes.every(c => lastSearchedCodes.has(c));
        if (!redundantSearchConfirm) {
          const cards = rawCodes.map(cardName);
          const label = m.opcode === 31 ? `展示给 ${side(player)} 确认` : m.opcode === 30 ? `${side(player)} 确认卡组顶` : `${side(player)} 确认额外卡组顶`;
          emitText(`${label}：${formatGroupedLabels(cards)}`);
        }
      } else if (m.opcode === 35) {
        emitText(`${side(b[1])} 交换墓地与卡组`);
      } else if (m.opcode === 91 || m.opcode === 92 || m.opcode === 94 || m.opcode === 100) {
        const lp = lpChanges.get(index);
        if (lp) publicActions.push(`${side(lp.player)} LP ${lp.from} → ${lp.displayLp}`);
        const text = log.logs.get(index);
        if (text) emitText(seats(text));
      } else if (m.opcode === 93) {
        emitText(`装备：${at(index, sourceLogGPS(b, 1))} → ${at(index, sourceLogGPS(b, 5))}`);
      } else if (m.opcode === 95) {
        emitText(`解除装备：${at(index, sourceLogGPS(b, 1))}`);
      } else if (m.opcode === 101 || m.opcode === 102) {
        const text = log.logs.get(index);
        if (text) emitText(`${side(b[3])} ${plainText(text)}`);
      } else if (m.opcode === 110) {
        publicActions.push(`${side(b[1])} ${b[6] ? '攻击宣言' : '直接攻击'}`);
        const attacker = at(index, sourceLogGPS(b, 1));
        const target = b[6] ? at(index, sourceLogGPS(b, 5)) : `${side(1 - b[1])}（直接攻击）`;
        emitText(`攻击宣言：${attacker} → ${target}`);
      } else if (m.opcode === 111) {
        const defGps = sourceLogGPS(b, 14);
        if (defGps.location) {
          const atk1 = v.getInt32(5, true);
          const guarding = !!(defGps.position & 12);
          const value = v.getInt32(guarding ? 22 : 18, true);
          emitText(`战斗结算：${at(index, sourceLogGPS(b, 1))}（ATK ${atk1}）vs ${at(index, defGps)}（${guarding ? 'DEF' : 'ATK'} ${value}）`);
        }
      } else if (m.opcode === 112) {
        publicActions.push('攻击被无效');
        emitText('攻击被无效');
      } else if (m.opcode === 120) {
        emitText(`错过发动时点：${cardName(u32(5))}`);
      } else if (m.opcode === 130) {
        emitText(`${side(b[1])} 投掷硬币：${[...b.slice(3)].map(n => (n ? '正面' : '反面')).join('、')}`);
      } else if (m.opcode === 131) {
        emitText(`${side(b[1])} 投掷骰子：${[...b.slice(3)].join('、')}`);
      } else if (m.opcode === 133) {
        const text = log.logs.get(index);
        emitText(text ? seats(text) : '猜拳结果');
      } else if (m.opcode === 170) {
        emitText(`比赛胜利卡片：${cardName(u32(1))}`);
      } else if (m.opcode === 5) {
        emitText('决斗结束');
      }
    }

    for (const r of answers.get(m.index + 1) ?? []) {
      const decl = declarationText(r);
      if (decl) emitText(decl);
    }
  }
  flushStep();

  // Final visible board summary (skip un-drawn deck & unused extra deck cards; report remaining counts instead)
  const boardLines: string[] = [];
  for (const player of [0, 1]) {
    const playerCards = state.cards.filter(c => c.controller === player);
    const field = playerCards.filter(c => (c.location & (4 | 8)) && !(c.location & 128));
    const hand = playerCards.filter(c => c.location & 2);
    const grave = playerCards.filter(c => c.location & 16);
    const banished = playerCards.filter(c => c.location & 32);
    const deckCount = playerCards.filter(c => c.location & 1).length;
    const extraCount = playerCards.filter(c => c.location & 64).length;

    const fieldText = field.length
      ? field.map(c => {
          const col = unifiedBoardColumn(c.controller, c.location, c.sequence);
          const colTag = col !== null ? `·列${col}` : '';
          const zone = (c.location & 4)
            ? (c.sequence >= 5 ? `额外怪兽${colTag}` : `怪兽${colTag}`)
            : (c.sequence === 5 ? '场地区' : `魔陷${colTag}`);
          const pos = positionLabel(c.location, c.position);
          const meta = catalog.get(c.code & 0x7fffffff);
          const isLink = !!(meta && (meta.type & 0x4000000));
          let stats = '';
          if ((c.location & 4) && c.attack !== undefined) {
            if (isLink && meta) {
              const rating = meta.level & 0xff;
              const arrows = formatLinkArrows(meta.def);
              stats = ` ATK ${stat(c.attack)} LINK-${rating}${arrows ? ` ${arrows}` : ''}`;
            } else {
              stats = ` ATK ${stat(c.attack)}${c.defense !== undefined ? `/DEF ${stat(c.defense)}` : ''}`;
            }
          }
          const mats = c.overlays?.length ? `（素材：${formatGroupedLabels(c.overlays.map(cardName))}）` : '';
          return `${cardName(c.code)}（${zone}${pos ? `·${pos}` : ''}${stats}）${mats}`;
        }).join('；')
      : '空场';
    const handText = formatGroupedLabels(hand.map(c => cardName(c.code)));
    const graveText = formatGroupedLabels(grave.map(c => cardName(c.code)));
    const banishedText = formatGroupedLabels(banished.map(c => cardName(c.code)));
    const activeExtraLink = detectExtraLink(state.cards, catalog);

    boardLines.push(
      `${side(player)} 场上：${fieldText}`,
      ...(activeExtraLink && activeExtraLink.owner === player
        ? [`${side(player)} 特殊阵型：${activeExtraLink.shape} · 双额外怪兽区封锁`]
        : []),
      `${side(player)} 手牌：${handText}`,
      `${side(player)} 墓地：${graveText}`,
      ...(banished.length ? [`${side(player)} 除外：${banishedText}`] : []),
      `${side(player)} 余牌：主卡组 ${deckCount} 张 / 额外卡组 ${extraCount} 张`,
    );
  }

  const reasonText = sourceVictoryReason(winner.reason) || `代码 ${winner.reason}`;
  const winnerLabel = winner.player < 2 ? `${side(winner.player)}获胜` : '平局';
  const opponentName = plainText(state.ai?.name ?? '');

  // The full log reveals hidden cards. Never reuse its text, card labels or effect descriptions here.
  const finalLp = `最终 LP：P1 ${Math.max(0, state.lp[0])} / P2 ${Math.max(0, state.lp[1])}`;
  const publicSummary = ['【决斗公开摘要】', `结果：${winnerLabel}；第${state.turn}回合结束`, ...publicActions, finalLp].join('\n');

  const rows: string[] = [
    '【决斗战报】',
    ...(opponentName ? [`对手（${side(1 - viewer)}）：${opponentName}`] : []),
    `结果：${winnerLabel}；第${state.turn}回合结束（结束原因：${reasonText}）`,
    finalLp,
    '列号说明：列1～列5 按 P1 视角从左到右统一编号，双方同列号即为同一纵列。',
    '',
    '【双方卡组】',
  ];

  input.decks.forEach((deck, player) => {
    rows.push(`${side(player)} 主卡组：${formatDeckCounts(deck.main, catalog)}`);
    if (deck.extra.length) {
      rows.push(`${side(player)} 额外卡组：${formatDeckCounts(deck.extra, catalog)}`);
    }
  });

  rows.push('', '【决斗经过】');
  for (const line of timelineLines) rows.push(line);
  rows.push('', '【终局场面】', ...boardLines, '', '【登场卡片资料】');

  if (!involved.size) {
    rows.push('（无登场卡片）');
  } else {
    for (const code of [...involved].sort((a, b) => a - b)) {
      const card = catalog.get(code);
      if (!card) {
        unresolved++;
        if (unresolved === 1) rows.push('未知卡片（卡库缺少资料）');
        continue;
      }
      const typeLine = nativeTypeLine({ code, type: card.type } as NativeState['cards'][number], card);
      const stats = formatCardStats(card);
      const meta = [typeLine, stats].filter(Boolean).join(' · ');
      rows.push('', `「${printedName(card)}」（${meta || '资料不详'}）`, plainText(card.desc ?? '', true) || '（无卡文描述）');
    }
  }

  if (unresolved) {
    rows.splice(opponentName ? 5 : 4, 0, `注：有 ${unresolved} 张卡片缺少卡库资料。`);
  }

  return {
    session: state.session,
    publicSummary,
    text: rows.join('\n'),
    eventCount: renderedSteps,
    responseCount: input.responses.length,
    cardCount: involved.size,
    unresolved,
  };
}

export function battleReportMessage(report: DuelBattleReport, action: string): string {
  return `${report.text}\n\n【玩家接下来的行动】\n${plainText(action.trim(), true) || '（未填写）'}`;
}
