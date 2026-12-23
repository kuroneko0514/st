import { compareCards, type Card } from '../deck/DeckEditorModel';
import type { NativeCard } from './NativeDuelClient';

/** CardsManager.IsDeclarable / SearchCode, the original signed 32-bit stack program. */
export function isDeclarable(card: Card, filters: readonly number[]): boolean {
  if (!filters.length) return true; // AnnounceSearch bypasses IsDeclarable in this case.
  const stack: number[] = [];
  for (const word of filters) {
    const op = word | 0;
    if (op >= 0x40000000 && op <= 0x40000005) {
      if (stack.length < 2) continue;
      const rhs = stack.pop()!, lhs = stack.pop()!;
      if (op === 0x40000003 && (!rhs || (lhs === -2147483648 && rhs === -1))) return false;
      stack.push([
        () => (lhs + rhs) | 0, () => (lhs - rhs) | 0,
        () => Math.imul(lhs, rhs), () => (lhs / rhs) | 0,
        () => Number(!!lhs && !!rhs), () => Number(!!lhs || !!rhs),
      ][op - 0x40000000]());
    } else if (op === 0x40000006 || op === 0x40000007 || (op >= 0x40000100 && op <= 0x40000104)) {
      if (!stack.length) continue;
      const value = stack.pop()!;
      switch (op) {
        case 0x40000006: stack.push(-value | 0); break;
        case 0x40000007: stack.push(Number(!value)); break;
        case 0x40000100: stack.push(Number(value === card.id)); break;
        case 0x40000101: stack.push(Number(isSetCard(card.setcode, value))); break;
        case 0x40000102: stack.push(Number((value & card.type) !== 0)); break;
        case 0x40000103: stack.push(Number((value & card.race) !== 0)); break;
        case 0x40000104: stack.push(Number((value & card.attribute) !== 0)); break;
      }
    } else stack.push(op);
  }
  return stack.length === 1 && stack[0] !== 0 && (
    card.id === 78734254 || card.id === 13857930 || (!card.alias && (card.type & 0x4001) !== 0x4001)
  );
}

export function isSetCard(setcode: string, query: number): boolean {
  let packed = BigInt.asUintN(64, BigInt(setcode));
  for (; packed; packed >>= 16n) {
    const code = Number(packed & 0xffffn);
    if ((code & 0xfff) === (query & 0xfff) && (code & query & 0xf000) === (query & 0xf000)) return true;
  }
  return false;
}

type SetName = { code: number; name: string };
/** StringHelper.GetSetName: exact 16-bit codes, source string-file order, joined by '|'. */
export function sourceSetName(card: Pick<Card, 'setcode'>, names: readonly SetName[]): string {
  const packed = BigInt.asUintN(64, BigInt(card.setcode));
  const codes = Array.from({ length: 4 }, (_, i) => Number((packed >> BigInt(i * 16)) & 0xffffn));
  const result: string[] = [];
  for (const { code, name } of names) {
    for (const chunk of codes) if (code === chunk) result.push(name);
  }
  return result.join('|');
}

export function announceSetName(card: Card, names: readonly SetName[]): string {
  return sourceSetName(card, names).replace(/[【】]/g, '');
}

// Invariant IgnoreCase / IgnoreWidth / IgnoreKanaType fallback used by CardsManager.
const normalize = (text: string) => text.normalize('NFKC').toLowerCase()
  .replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
export function announceSearch(cards: Iterable<Card>, query: string, filters: readonly number[], names: readonly SetName[]) {
  let pattern: RegExp | undefined;
  try { pattern = new RegExp(query, 'i'); } catch { /* Original falls back to literal search for an invalid regex. */ }
  const match = (text: string) => !!text && (!!pattern?.test(text) || normalize(text).includes(normalize(query)));
  const unique = new Map<number, Card>();
  for (const card of cards) if (!unique.has(card.id) &&
    (!query || match(card.name) || match(announceSetName(card, names)) || String(card.id) === normalize(query)) &&
    isDeclarable(card, filters)
  ) unique.set(card.id, card);
  const matches = [...unique.values()].sort((a, b) => compareCards(a, b, query));
  // OcgCore.OnAnnounceCard deliberately caps >49 matches to 40.
  return { total: matches.length, cards: matches.slice(0, matches.length > 49 ? 40 : 49) };
}

export function announceCandidate(card: Card, sequence: number): NativeCard {
  return { code: card.id, name: card.name, description: card.desc, type: card.type,
    level: card.level & 0xff, attack: card.atk, defense: card.def,
    controller: 0, location: 0x800, sequence, position: 1 };
}
