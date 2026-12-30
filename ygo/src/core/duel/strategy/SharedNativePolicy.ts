import { artworkCode } from './SharedArtwork.ts';
import { isValidNativeMessage, parseNativeMessages } from './SharedPilotGuardrails.ts';
import type { PublicCard, PublicEffect, PublicTarget } from './SharedPublicEffects.ts';

/** SELECT_EFFECTYN carries the card separately. SELECT_YESNO may only carry a Stringid. */
export function nativeEffectCode(p: {
  opcode: number; code?: number; card?: { code: number }; description?: number;
}) {
  return artworkCode(p.card?.code || p.code || (p.opcode === 13 ? (p.description ?? 0) >>> 4 : 0));
}

/** A counter cost is mandatory even when its originating link is no longer in the snapshot. */
export function allocateCounters(p: { count?: number; cards?: readonly { available?: number }[] }) {
  let left = p.count ?? 0;
  if (!Number.isInteger(left) || left < 1 || left > 65535 || !p.cards?.length || p.cards.length > 128 ||
      p.cards.some(c => !Number.isInteger(c.available) || c.available! < 0 || c.available! > 65535))
    throw Error('Invalid native counter allocation');
  const counts = p.cards.map(c => {
    const take = Math.min(c.available!, left);
    left -= take;
    return take;
  });
  if (left) throw Error('Insufficient native counters');
  return { counts };
}

/** ANNOUNCE_RACE/ATTRIB encodes indices into the offered flags, never the bit masks themselves. */
export function offeredFlags(p: { count?: number; choices?: readonly { value: number }[] }) {
  const count = p.count ?? 1;
  if (!Number.isInteger(count) || count < 1 || !p.choices || count > p.choices.length ||
      p.choices.some(({ value }) => !Number.isInteger(value) || value < 1 || value > 0x80000000 ||
        (value & (value - 1)) !== 0) || new Set(p.choices.map(c => c.value)).size !== p.choices.length)
    throw Error('Invalid native flag declaration');
  return { indices: Array.from({ length: count }, (_, i) => i) };
}

export type Card = PublicCard & {
  link?: number; linkMarker?: number; destructible?: boolean; disabled?: boolean; targetable?: boolean; unaffected?: boolean; description?: number | string; forced?: boolean;
};
export type NativeCard = Omit<Card, 'overlays'> & { overlays?: readonly (number | { code: number })[] };
export function detail(c: NativeCard): Card {
  const { overlays, ...base } = c;
  return overlays ? { ...base, overlays: overlays.map(x => typeof x === 'number' ? x : x.code) } : base;
}
export type Choice = { value: number; label?: string; card?: NativeCard | null; description?: number; descriptionId?: number };
export type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; code?: number; description?: number;
  card?: NativeCard | null; choices?: readonly Choice[]; cards?: readonly NativeCard[]; selected?: readonly NativeCard[];
  hint?: number | string; min?: number; max?: number; cancelable?: boolean; finishable?: boolean;
};
export type Position = { turn: number; turnPlayer: number; phase: number; cards: readonly NativeCard[]; prompt?: Prompt | null };
export type Decision = { code: number; answer: { value: number } | { indices: number[] } | { cancel: true }; reason: string };
export const face = (c: NativeCard) => c.location === 4 && !!((c.position ?? 1) & 5);
export const same = (a: Pick<Card, 'controller' | 'location' | 'sequence'>, b: Pick<Card, 'controller' | 'location' | 'sequence'>) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;

export type NativeRecord = { opcode?: number; raw?: string };
type Link = PublicEffect & { index: number; targets: PublicTarget[] };

/** Read just the open chain in the cumulative native history. Target packets can
 * be split, and a resolving link need not be the last CHAINING packet. */
export function nativeWindow(history: readonly NativeRecord[]) {
  const links: Link[] = [];
  let solving = 0, hint = 0;
  const end = history.findLastIndex(m => m.opcode === 40 || m.opcode === 74);
  for (let i = end + 1; i < history.length; i++) {
    const m = history[i];
    if (!isValidNativeMessage(m)) continue;
    if (m.opcode === 70) {
      const e = parseNativeMessages([m])[0];
      if (e?.kind !== 'chaining') continue;
      links.push({ index: e.chainIndex, key: String(e.chainIndex), card: e.code, owner: e.controller,
        location: e.location, sequence: e.sequence, description: e.desc, targets: [],
        effect: e.desc >>> 4 === e.code ? e.desc & 15 : 0 });
      hint = 0;
    } else if (m.opcode === 83 && !solving && links.length) {
      const count = parseInt(m.raw.slice(2, 4), 16);
      if (m.raw.length !== 4 + count * 8) continue;
      for (let j = 4; j < m.raw.length; j += 8) {
        const at = (n: number) => parseInt(m.raw.slice(j + n, j + n + 2), 16);
        links.at(-1)!.targets.push({ controller: at(0), location: at(2), sequence: at(4) });
      }
    } else if ([72, 73, 75, 76].includes(m.opcode)) {
      const index = parseInt(m.raw.slice(2, 4), 16);
      const link = links.find(e => e.index === index);
      if (m.opcode === 72) solving = index;
      else if (m.opcode === 73) {
        if (link) link.resolved = true;
        solving = 0;
      } else if (link) link.disabled = true;
      hint = 0;
    } else if (m.opcode === 2 && m.raw.startsWith('020300') && m.raw.length === 14) {
      hint = parseInt(m.raw.slice(8, 10) + m.raw.slice(6, 8), 16);
    }
  }
  const chain = links.filter(e => !e.resolved);
  return { chain, source: solving ? chain.find(e => e.index === solving) : chain.at(-1), hint };
}

/** A spell pays before CHAINING reports its code. Identify the most recent
 * hand activation or flip, stopping at any subsequent chain or card movement. */
export function activatingSpell(history: readonly NativeRecord[]) {
  const m = history.findLast(x => [40, 50, 53, 70, 72, 73, 74].includes(x.opcode ?? 0));
  if (!isValidNativeMessage(m)) return;
  const byte = (i: number) => parseInt(m.raw.slice(i * 2, i * 2 + 2), 16);
  const hand = m.opcode === 50 && m.raw.length === 34 && !byte(5) && byte(6) === 2 &&
    !byte(9) && byte(10) === 8 && (byte(12) & 5);
  const flip = m.opcode === 53 && m.raw.length === 20 && !byte(5) && byte(6) === 8 &&
    (byte(8) & 10) && (byte(9) & 5);
  if (hand || flip) return artworkCode((byte(1) | byte(2) << 8 | byte(3) << 16 | byte(4) << 24) & 0x7fffffff);
}

/** Accesscode's removal cost precedes CHAINING. The same Attribute is locked
 * only when that link resolves, even if the destruction itself fails. */
export function accesscodeAttributes(history: readonly NativeRecord[], cards: readonly Card[]) {
  const start = history.findLastIndex(m => m.opcode === 40) + 1;
  const events = history.slice(start).filter(m => [50, 70, 73, 74, 75, 76].includes(m.opcode ?? 0))
    .filter(isValidNativeMessage);
  let mask = 0, cost = 0, link = 0;
  for (const e of parseNativeMessages(events)) {
    if (e.kind === 'move' && !link && e.reason & 0x80) {
      cost = !e.prevController && e.newLocation === 32 && [4, 16].includes(e.prevLocation) ?
        cards.find(c => !c.controller && c.code === e.code && c.location === 32)?.attribute ?? 0 : 0;
    } else if (e.kind === 'chaining' && !link) {
      if (!e.controller && e.code === 86066372 && e.desc === e.code * 16 + 1) link = e.chainIndex;
      else cost = 0;
    } else if (e.kind === 'chain_end') link = cost = 0;
    else if (link && (e.kind === 'chain_negated' || e.kind === 'chain_solved') && e.chainIndex === link) {
      if (e.kind === 'chain_solved') mask |= cost;
      link = cost = 0;
    }
  }
  return mask;
}

const impulse = 40366667, purge = 97045737;
const knownAttribute = new Map<number, number>([
  [23434538, 1], [14558127, 4], [94145021, 8], [4280258, 8], [84815190, 8],
  [97268402, 16], [27204311, 16], [98127546, 16], [21887175, 16],
  [29301450, 32], [65741786, 32], [86066372, 32], [22850702, 32],
]);

/** Dominus hand activations install an attribute restriction on resolution.
 * The current slot in CHAINING may already be the spell/trap zone. A facedown
 * move into that zone is a set and never establishes a hand activation. */
export class DominusLocks {
  private cursor = 0;
  private last?: string;
  private readonly moved = new Map<number, number>();
  private readonly resolving = new Map<number, number>();
  private mask = 0;

  observe(history: readonly NativeRecord[]) {
    if (this.cursor > history.length || this.cursor && history[this.cursor - 1]?.raw !== this.last) {
      this.cursor = this.mask = 0;
      this.resolving.clear();
      this.moved.clear();
    }
    for (; this.cursor < history.length; this.cursor++) {
      const m = history[this.cursor];
      if (m.opcode === 40 || m.opcode === 74) {
        this.resolving.clear();
        this.moved.clear();
        continue;
      }
      if (![50, 70, 73, 75, 76].includes(m.opcode ?? 0) || !isValidNativeMessage(m)) continue;
      const byte = (i: number) => parseInt(m.raw.slice(i * 2, i * 2 + 2), 16);
      if (m.opcode === 50 && m.raw.length === 34) {
        if (!byte(5) && byte(6) === 8) this.moved.delete(byte(7));
        if (byte(9) || byte(10) !== 8) continue;
        const code = artworkCode((byte(1) | byte(2) << 8 | byte(3) << 16 | byte(4) << 24) & 0x7fffffff);
        this.moved.delete(byte(11));
        if ((code === impulse || code === purge) && !byte(5) && byte(6) === 2 && byte(12) & 5)
          this.moved.set(byte(11), code);
      } else if (m.opcode === 70 && m.raw.length >= 34 && byte(9) === 0) {
        const e = parseNativeMessages([m])[0];
        if (e?.kind !== 'chaining' || e.code !== impulse && e.code !== purge) continue;
        if (e.location === 2 || byte(10) === 2 || e.location === 8 && this.moved.get(e.sequence) === e.code)
          this.resolving.set(e.chainIndex, e.code === impulse ? 0x19 : 0x26);
        this.moved.delete(e.sequence);
      } else if (m.opcode === 73 || m.opcode === 75 || m.opcode === 76) {
        const index = byte(1);
        if (m.opcode === 73) this.mask |= this.resolving.get(index) ?? 0;
        this.resolving.delete(index);
      }
    }
    this.last = history.at(-1)?.raw;
  }

  filter(state: Position, p: Prompt): Decision | undefined {
    if (!this.mask || ![11, 12, 16].includes(p.opcode)) return;
    const blocked = (c?: NativeCard | null) => {
      if (!c || c.controller !== 0) return false;
      const card = state.cards.find(x => same(c, x) && x.code === c.code) ?? c;
      if (card.type && !(card.type & 1)) return false;
      return !!((card.attribute || knownAttribute.get(c.code) || 0) & this.mask);
    };
    const reason = 'Resolved Dominus hand restriction';
    if (p.opcode === 12) {
      if (blocked(p.card)) return { code: p.card!.code, answer: { value: 0 }, reason };
      return;
    }
    const choices = p.choices ?? [];
    const legal = choices.filter(o => p.opcode === 11 && o.label !== '发动' || !blocked(o.card));
    if (legal.length === choices.length || !legal.length) return;
    if (legal.length === 1 && !legal[0].card)
      return { code: 0, answer: { value: legal[0].value }, reason };
    p.choices = legal;
  }
}
