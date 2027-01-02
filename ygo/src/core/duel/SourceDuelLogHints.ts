import type { NativeState } from './NativeDuelClient';
import { sourceLogBytes, sourceLogCardTimeline, sourceLogGPS } from './SourceDuelLogCards';
import type { SourceLogAddress, SourceLogCard, SourceLogCatalog } from './SourceDuelLogTypes';
import strings from '../../../assets/data/duel-strings.json' with { type: 'json' };
import hintStrings from '../../../assets/data/card-hint-strings.json' with { type: 'json' };
import { prereleaseDescription } from '../cards/PrereleaseCards';
import { diyDescription } from '../diy/DiyCardStore';

export interface SourceLogHintEntry {
  kind: 'hint'; index: number; opcode: 2; turn: number; phase: number; text: string;
  hintType: number; player: number; data: number; to: SourceLogAddress; card: SourceLogCard | null; pictureCode: number;
  prefab: 'DuelLogText' | 'DuelLogText2' | 'DuelLogTextWithCard' | 'DuelLogTextWithCard2';
}
const system = strings.system as Record<string, string>, descriptions = strings.descriptions as Record<string, string>;
const get = (id: number) => system[id] ?? prereleaseDescription(id) ?? diyDescription(id) ?? '';
const defaultGPS = (): SourceLogAddress => ({ controller: 0, location: 0, sequence: 0, position: 0 });
function print(code: number, catalog: SourceLogCatalog): { name: string; type?: number; pictureCode: number } {
  if (code > 0) for (let i = 0; i < 10; i++) {
    const card = catalog.get(code - i);
    if (card) return { ...card, name: card.name?.trim() || '未知卡片', pictureCode: code - i };
  }
  return { name: '未知卡片', pictureCode: 0 };
}
function description(data: number, catalog: SourceLogCatalog) {
  if (data < 10000) return get(data) || '???';
  const code = data >> 4, at = data & 15;
  // CardsManager.Get resolves alternate IDs before StringHelper reads Str[index].
  for (let i = 0; i < 10; i++) if (catalog.has(code - i))
    return descriptions[(code - i) * 16 + at] || prereleaseDescription((code - i) * 16 + at) || diyDescription((code - i) * 16 + at) || '???';
  return descriptions[data] || prereleaseDescription(data) || diyDescription(data) || '???';
}
function race(value: number) {
  const mask = BigInt(Math.abs(value)), parts: string[] = [];
  for (let i = 0; i < 32; i++) if ((mask & BigInt(1 << i)) > 0n)
    parts.push((i < 26 ? get(1020 + i) : hintStrings.rushRaces[i - 26]) || '???');
  return (parts.join('/') || '???') + '族';
}
function attribute(value: number) {
  return Array.from({ length: 7 }, (_, i) => i).filter(i => (value & 1 << i) > 0)
    .map(i => get(1010 + i)).join('/');
}
function zone(value: number) {
  let data = BigInt(value);
  const parts: string[] = [];
  // StringHelper.Zone receives signed Int32 widened to long, and includes bit 32.
  for (let filter = 1n; filter <= 1n << 32n; filter <<= 1n) {
    let s = filter & data, text = '';
    if (!s) continue;
    if (s & 0x60n) { text += get(1081); data &= ~0x600000n; }
    else if (s & 0xffffn) text += get(102);
    else if (s & 0xffff0000n) { text += get(103); s >>= 16n; }
    if (s & 0x1fn) text += get(1002);
    else if (s & 0xff00n) {
      s >>= 8n;
      text += s & 0x1fn ? get(1003) : s & 0x20n ? get(1008) : s & 0xc0n ? get(1009) : '';
    }
    let sequence = 1;
    for (let bit = 1n; bit < 0x100n && !(s & bit); bit <<= 1n) sequence++;
    parts.push(`${text}(${sequence})`);
  }
  return parts.join(', ');
}

/** LogMessage.Hint: only source row branches, with single_duel.cpp recipient routing.
 * Hint data/names are printed snapshots, never reconstructed from final state.cards.
 * cardsInChain (not chainSolvingIndex) selects Text/2; default GPS remains all zero. */
export function nativeDuelHintLog(state: NativeState | null, viewer = 0,
  catalog: SourceLogCatalog = new Map(), timeline = sourceLogCardTimeline(state, viewer, catalog)) {
  const entries: SourceLogHintEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  if (!state?.session) return { entries, logs, handled };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native hint log viewer');
  let chainCount = 0;
  for (const event of state.fieldEvents ?? []) {
    const { index, opcode } = event;
    if (opcode === 4 || opcode === 162) {
      chainCount = 0;
      if (opcode === 4) { entries.length = 0; logs.clear(); handled.clear(); }
      continue;
    }
    if (opcode === 74) { sourceLogBytes(event, [1]); chainCount = 0; continue; }
    if (opcode === 70) {
      const b = sourceLogBytes(event, [17]);
      if (timeline.cardAt(index, sourceLogGPS(b, 5))) chainCount++;
      continue;
    }
    if (opcode !== 2) continue;
    const b = sourceLogBytes(event, [7]);
    if (b[2] > 1) throw Error('Invalid native hint log player');
    handled.add(index);
    const hintType = b[1], player = b[2], data = new DataView(b.buffer).getInt32(3, true);
    // Server sends 2/5 only to player, 4/6/7/8/9/11 only to the other player, 10 to both.
    if (![2, 4, 5, 6, 7, 8, 9, 10, 11].includes(hintType)
      || (hintType !== 10 && viewer !== ([2, 5].includes(hintType) ? player : 1 - player))) continue;
    let text: string;
    const withCard = hintType === 8 || hintType === 10, definition = withCard ? print(data, catalog) : null;
    if (withCard) text = `${hintType === 8 ? '宣言卡片' : '效果适用'}：${definition!.name}`;
    else if (hintType === 2 || hintType === 5) text = description(data, catalog);
    else if (hintType === 4) text = '效果选择：' + description(data, catalog);
    else if (hintType === 6) text = '种族选择：' + race(data);
    else if (hintType === 7) text = '属性选择：' + attribute(data);
    else if (hintType === 9) text = '数字选择：' + data;
    else text = '区域选择：' + zone(player === viewer ? data : (data >> 16) | (data << 16));
    const to = defaultGPS(), context = timeline.contextAt(index);
    const card: SourceLogCard | null = withCard ? { ...to, id: `log-hint:${index}`, code: data,
      name: definition!.name, type: definition!.type } : null;
    const prefab = withCard ? chainCount ? 'DuelLogTextWithCard2' : 'DuelLogTextWithCard'
      : chainCount ? 'DuelLogText2' : 'DuelLogText';
    entries.push({ kind: 'hint', index, opcode: 2, turn: context.turn, phase: context.phase,
      hintType, player, data, text, to, card, prefab, pictureCode: definition?.pictureCode ?? 0 });
    logs.set(index, text);
  }
  return { entries, logs, handled };
}
