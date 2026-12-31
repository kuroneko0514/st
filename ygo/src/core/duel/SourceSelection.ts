import type { NativePrompt } from './NativeDuelClient';

/** DuelMessage routes these selections to FieldSelect only when all cards are on field. */
export function sourceFieldSelection(p: NativePrompt | null): boolean {
  if (!p) return false;
  if (p.opcode === 22) return true;
  const cards = [...(p.cards ?? []), ...(p.selected ?? []), ...(p.mandatory ?? [])];
  return (
    [15, 20, 23, 26].includes(p.opcode) &&
    cards.length > 0 &&
    cards.every(c => !!(c.location & 12) && !(c.location & 128))
  );
}

/** SelectUnselect's wire min/max describe the whole material group. Its UI picks one change. */
export const sourceSelectionMax = (p: NativePrompt) => (p.opcode === 26 ? 1 : p.opcode === 23 && !p.max ? (p.cards?.length ?? 0) : p.max);
/** PopupDuelSelectCardItem checks the window bounds and total SelectedCount, including mandatory cards. */
export const sourceSingleSelection = (p: NativePrompt, selectedCount = 1) =>
  selectedCount === 1 && (p.opcode === 26 ||
    ((p.opcode === 23 ? Math.max(1, p.min ?? 0) : p.min) === 1 && sourceSelectionMax(p) === 1));

/** The native core's contribution word contains two unsigned 16-bit alternatives. */
function sumValues(parameter = 0): [number, number] {
  const value = parameter >>> 0, first = value & 0xffff;
  return [first, (value >>> 16) || first];
}
export function sourceSelectionSum(p: NativePrompt, indices: number[]): [number, number] {
  const sum: [number, number] = [0, 0];
  for (const card of [...(p.mandatory ?? []), ...indices.map(i => p.cards?.[i]).filter(c => !!c)]) {
    const values = sumValues(card.parameter);
    sum[0] += values[0];
    sum[1] += values[1];
  }
  return sum;
}

/** playerop.cpp applies the count bounds to optional cards and evaluates every
 * exact contribution independently. Greater mode uses the native minimum/
 * maximum test, including rejection of a group with a redundant contribution. */
function sumCanFinish(p: NativePrompt, indices: number[], allowMore: boolean): boolean {
  const cards = p.cards ?? [], target = p.target ?? 0;
  const used = new Set(indices), min = p.min ?? 0, max = Math.min(sourceSelectionMax(p) ?? cards.length, cards.length);
  if (indices.length > max || used.size !== indices.length || indices.some(i => !cards[i])) return false;
  const forced = [...(p.mandatory ?? []), ...indices.map(i => cards[i])];
  const remaining = allowMore ? cards.filter((_, i) => !used.has(i)) : [];
  if (indices.length + remaining.length < min) return false;
  const values = [...forced, ...remaining].map(card => sumValues(card.parameter)), failed = new Set<string>();
  if (p.mode) {
    const visit = (i: number, count: number, low: number, high: number, smallest: number): boolean => {
      if (low - smallest >= target || count > max) return false;
      if (i >= forced.length && count >= min && high >= target && smallest !== Infinity) return true;
      if (i === values.length || count + values.length - i < min) return false;
      const key = [i, count, low, high, smallest].join('/');
      if (failed.has(key)) return false;
      const [a, b] = values[i], lesser = Math.min(a, b);
      if (visit(i + 1, count + Number(i >= forced.length), low + lesser, high + Math.max(a, b), Math.min(smallest, lesser))
        || (i >= forced.length && visit(i + 1, count, low, high, smallest))) return true;
      failed.add(key);
      return false;
    };
    return visit(0, indices.length, 0, 0, Infinity);
  }
  if (target <= 0) return false;
  const visit = (i: number, count: number, left: number): boolean => {
    if (left < 0 || count > max || count + values.length - Math.max(i, forced.length) < min) return false;
    if (!left) return i >= forced.length && count >= min;
    if (i === values.length) return false;
    const key = [i, count, left].join('/');
    if (failed.has(key)) return false;
    const [a, b] = values[i], nextCount = count + Number(i >= forced.length);
    if ((a > 0 && visit(i + 1, nextCount, left - a))
      || (b > 0 && b !== a && visit(i + 1, nextCount, left - b))
      || (i >= forced.length && visit(i + 1, count, left))) return true;
    failed.add(key);
    return false;
  };
  return visit(0, indices.length, target);
}

// Search for a different optional subset, not another assignment of values
// to the same cards. Automatic selection only considers none or all.
export function sourceSumAlternative(p: NativePrompt, all: boolean): boolean {
  const size = p.cards?.length ?? 0;
  if (!size) return false;
  if (all && size === 1) return sumCanFinish(p, [], false);
  return sumCanFinish(all ? { ...p, max: size - 1 } : { ...p, min: Math.max(1, p.min ?? 0) }, [], true);
}

export function sourceSumSelectable(p: NativePrompt, indices: number[], index: number): boolean {
  return p.opcode !== 23 || indices.includes(index) || sumCanFinish(p, [...indices, index], true);
}

export function sourceToggleSelection(p: NativePrompt, selected: number[], index: number): number[] {
  if (selected.includes(index)) return selected.filter(i => i !== index);
  if (!sourceSumSelectable(p, selected, index)) return selected;
  const max = sourceSelectionMax(p);
  if (max === 1) return [index];
  return max === undefined || selected.length < max ? [...selected, index] : selected;
}

/** OcgCore.FieldSelectRefresh owns field buttons and its auto-send boundaries. */
export function sourceFieldSendable(p: NativePrompt, indices: number[], counters: number[] = []): boolean {
  if (p.opcode === 26) return indices.length === 1 || !!p.finishable;
  if (p.opcode === 22) return counters.reduce((a, b) => a + b, 0) === p.count;
  const cards = indices.map(i => p.cards?.[i]).filter(c => !!c);
  // SelectTribute min is release value; max is card count, not an upper sum bound.
  if (p.opcode === 20)
    return indices.length <= (p.max ?? Infinity) && cards.reduce((sum, c) => sum + (c.tribute ?? 1), 0) >= (p.min ?? 1);
  if (p.opcode === 23) return sumCanFinish(p, indices, false);
  return indices.length >= (p.min ?? 1);
}

export function sourceFieldAutoSubmit(p: NativePrompt, indices: number[], counters: number[] = []): boolean {
  if (!sourceFieldSelection(p)) return false;
  if (p.opcode === 22) return sourceFieldSendable(p, indices, counters);
  if (p.opcode === 23 && !p.mode) return sourceFieldSendable(p, indices)
    && !sumCanFinish({ ...p, min: indices.length + 1 }, indices, true);
  if (p.opcode === 20) return indices.length >= (p.max ?? Infinity) && sourceFieldSendable(p, indices);
  return p.opcode !== 23 && indices.length >= (sourceSelectionMax(p) ?? Infinity);
}
