import strings from '../../../assets/data/duel-strings.json' with { type: 'json' };
import { prereleaseDescription } from '../cards/PrereleaseCards';
import { diyDescription } from '../diy/DiyCardStore';
import type { NativeState, NativePrompt, NativeAnswer } from './NativeDuelClient';
const system = strings.system as Record<string, string>,
  descriptions = strings.descriptions as Record<string, string>;
export const sourceDescription = (id: number) =>
  (id < 10000 ? system[id] : descriptions[id]) || prereleaseDescription(id) || diyDescription(id) || '???';
const valid = (text?: string) => !!text && text !== '???' && !/^原版(?:效果|提示)\s*#/.test(text);
const rawBytes = (raw: string) => Uint8Array.from(raw.match(/../g) ?? [], x => parseInt(x, 16));
const word = (b: Uint8Array, at: number) =>
  b.length >= at + 4 ? new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(at, true) : 0;

/** Reconstruct UI-only context from the original wire events. The current local
 * service need not restart; old snapshots keep their response IDs and answers. */
export function sourcePromptState(state: NativeState, viewer = state.opponent === 'manual' ? state.prompt?.player ?? 0 : 0): NativeState {
  if (!state.prompt || (!state.fieldEvents?.length && ![140, 141].includes(state.prompt.opcode))) return state;
  const p: NativePrompt = { ...state.prompt, choices: state.prompt.choices.map(c => ({ ...c })) };
  const names = new Map(state.cards.map(c => [c.code, c.name]));
  for (const c of [
    ...(p.cards ?? []),
    ...(p.selected ?? []),
    ...(p.card ? [p.card] : []),
    ...p.choices.flatMap(c => (c.card ? [c.card] : [])),
  ])
    names.set(c.code, c.name);
  let context = '',
    selection = '',
    selectionId = 0;
  let current: Uint8Array | undefined;
  const promptIndex = Number(p.id.split(':').at(-1));
  for (const e of state.fieldEvents ?? []) {
    if (Number.isFinite(promptIndex) && e.index > promptIndex) break;
    const b = rawBytes(e.raw);
    const card = () => names.get(word(b, 1) & 0x7fffffff);
    if (e.opcode === 2 && b.length === 7) {
      const id = word(b, 3);
      if (b[1] === 1) context = sourceDescription(id);
      else if (b[1] === 3) {
        selectionId = id;
        selection = sourceDescription(id);
      }
      // HINT_OPSELECTED and HINT_EFFECT are log notifications, not select hints.
    } else if (e.opcode === 53) context = sourceDescription(1600);
    else if (e.opcode === 54) context = sourceDescription(1601);
    else if (e.opcode === 50 && b.length === 17 && b[5] !== b[9]) context = sourceDescription(1602);
    else if (e.opcode === 55 && b.length === 17 && b[5] !== b[13]) context = sourceDescription(1602);
    else if ([60, 62, 64].includes(e.opcode) && card())
      context = `「${card()}」${e.opcode === 60 ? '通常召唤' : e.opcode === 62 ? '特殊召唤' : '反转召唤'}宣言时`;
    else if (e.opcode === 61) context = sourceDescription(1604);
    else if (e.opcode === 63) context = sourceDescription(1606);
    else if (e.opcode === 65) context = sourceDescription(1608);
    else if (e.opcode === 70 && card()) context = `「${card()}」被发动时`;
    else if (e.opcode === 110) {
      const c = state.cards.find(c => c.controller === b[1] && c.location === b[2] && c.sequence === b[3]);
      if (c) context = `「${c.name}」攻击时`;
    } else if (e.opcode === 112) context = '攻击被无效时';
    else if (e.opcode === 91) context = b[1] === viewer ? '我方受到伤害时' : '对方受到伤害时';
    else if (e.opcode === 92) context = b[1] === viewer ? '我方生命值回复时' : '对方生命值回复时';
    else if (e.opcode === 90) context = b[1] === viewer ? '我方抽卡时' : '对方抽卡时';
    if (e.opcode === p.opcode) current = b;
  }
  const prefix = valid(context) ? context + '，' : '';
  for (const c of p.choices) {
    const oldId = /^原版效果\s*#(\d+)$/.exec(c.effect ?? '');
    if (oldId) c.effect = sourceDescription(Number(oldId[1]));
    if (c.effect === '???') c.effect = '发动效果';
  }
  if (p.opcode === 16) {
    p.hint = prefix + (p.forced ? '请选择效果发动。' : '是否连锁？');
    for (const c of p.choices)
      if (c.card && c.value >= 0) {
        const id = c.descriptionId ?? (current ? word(current, 22 + c.value * 14) : 0);
        const desc = sourceDescription(id);
        c.effect = desc.length <= 2 || desc === '???' ? '发动效果' : desc;
      }
  } else if (p.opcode === 12) {
    const id = p.description ?? (current ? word(current, 10) : 0),
      name = `「${p.card?.name ?? ''}」`;
    if (id === 0 || id === 221) {
      const c = p.card,
        index =
          c?.location === 8
            ? c.sequence < 5
              ? 1003
              : c.sequence === 5
                ? 1008
                : 1009
            : 1000 + Math.log2(c?.location ?? 1);
      p.hint =
        prefix +
        sourceDescription(id === 0 ? 200 : 221)
          .replace('[%ls]', sourceDescription(index))
          .replace('[%ls]', name);
      if (id === 221) p.hint += '\n' + sourceDescription(223);
    } else p.hint = sourceDescription(id).replace('[%ls]', name).replace('%ls', name);
  } else if (p.opcode === 13) p.hint = sourceDescription(p.description ?? (current ? word(current, 2) : 0));
  else if (p.opcode === 14)
    for (const c of p.choices) {
      const id = c.descriptionId ?? (current ? word(current, 3 + c.value * 4) : Number(c.label));
      c.label = sourceDescription(id);
      c.effect = c.label;
    }
  else if (p.opcode === 140 || p.opcode === 141) {
    // DuelMessage.AnnounceRace/Attrib: labels use string IDs, responses keep their bit values.
    const base = p.opcode === 140 ? 1020 : 1010;
    for (const c of p.choices) {
      const bit = Math.log2(c.value);
      if (Number.isInteger(bit) && bit >= 0 && bit < (p.opcode === 140 ? 26 : 7))
        c.label = sourceDescription(base + bit);
    }
    p.hint = `请选择 ${p.count} 个${p.opcode === 140 ? '种族' : '属性'}。`;
  } else if ([15, 20, 23, 26].includes(p.opcode)) p.hint = valid(selection) ? selection : '请选择卡片';
  else if (p.opcode === 18 || p.opcode === 24) {
    const target = p.card?.code === selectionId ? p.card : state.cards.find(c => c.code === selectionId);
    const controller = target?.controller ?? p.player;
    p.hint =
      selectionId >= 10000 && names.has(selectionId)
        ? `请为${controller === viewer ? '我方' : '对方'}的「${names.get(selectionId)}」选择位置。`
        : valid(selection)
          ? selection
          : sourceDescription(570);
  } else if (p.kind === 'sort') p.hint = '请为卡片排序。';
  return { ...state, prompt: p };
}

/** Cancellation and finishing are distinct UI operations, even when both send -1. */
export function sourceCancelAnswer(p: NativePrompt | null): NativeAnswer | null {
  if (!p) return null;
  if ([12, 13].includes(p.opcode)) return { value: 0 };
  if (p.opcode === 16) {
    const decline = p.choices.find(c => c.value < 0);
    return decline ? { value: decline.value } : null;
  }
  if (p.kind === 'sort' && p.opcode === 25) return { cancel: true };
  // SelectUnselect: the original treats finishable as exitable as well.
  return p.cancelable || (p.opcode === 26 && p.finishable) ? { cancel: true } : null;
}
export const sourceFinishAnswer = (p: NativePrompt | null): NativeAnswer | null =>
  p?.kind === 'toggle' && p.finishable ? { cancel: true } : null;
