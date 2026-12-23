import { addressKey, type NativeCard, type NativeState } from './NativeDuelClient';
import { nativeSetShuffle, shuffleSetMap } from './SourceSetShuffle';
import { hostedMaterials, nativeCardSwap, swapMappedCards } from './NativeCardSwap';
type Address = Pick<NativeCard, 'controller' | 'location' | 'sequence' | 'position'>;
type Token = { address: Address; effectTargets: Set<Token>; negated: boolean; disabledInChain: boolean };
type Event = NonNullable<NativeState['fieldEvents']>[number];
const relationOpcodes = new Set([4, 36, 50, 55, 70, 71, 73, 74, 75, 76, 81, 83, 93, 95, 96, 97, 162]);
/** Relations refer to card identities. Ordered-pile reindexing must never retarget an edge. */
export class NativeCardRelations {
  private tokens = new Map<string, Token>();
  private targets = new Map<Token, Set<Token>>();
  private equips = new Map<Token, Token>();
  private currentTargets = new Set<Token>();
  private chains: Array<{ card: Token; active: boolean; activationCode: number }> = [];
  private negatedInChain = new Set<number>();
  private history?: { session: string; viewer: number; packets: Array<[number, number, string]> };
  private token(a: Address) {
    const k = addressKey(a);
    let t = this.tokens.get(k);
    if (!t) {
      t = { address: { ...a }, effectTargets: new Set(), negated: false, disabledInChain: false };
      this.tokens.set(k, t);
    }
    return t;
  }
  clear() {
    this.history = undefined;
    this.tokens.clear();
    this.targets.clear();
    this.equips.clear();
    this.currentTargets.clear();
    this.chains = [];
    this.negatedInChain.clear();
  }
  rebuild(events: Event[]) {
    this.clear();
    for (const e of events) this.event(e);
  }
  /** Append immutable relevant packets; rewinds, replacements and viewer changes rebuild. */
  sync(state: NativeState | null | undefined, viewer = state?.sourceEventViewer ?? 0) {
    const events = (state?.fieldEvents ?? []).filter(e => relationOpcodes.has(e.opcode));
    const packets = events.map(e => [e.index, e.opcode, e.raw] as [number, number, string]);
    const old = this.history;
    const append = old?.session === (state?.session ?? '') && old.viewer === viewer
      && old.packets.length <= packets.length
      && old.packets.every((p, i) => p.every((value, j) => value === packets[i][j]));
    if (!append) this.clear();
    for (let i = append ? old.packets.length : 0; i < events.length; i++) this.event(events[i]);
    this.history = { session: state?.session ?? '', viewer, packets };
  }
  private unlink(token: Token) {
    this.targets.delete(token);
    this.equips.delete(token);
    for (const set of this.targets.values()) set.delete(token);
    for (const [source, target] of this.equips) if (target === token) this.equips.delete(source);
  }
  private moveMaterials(moves: readonly { from: Address; to: Address }[]) {
    const materials = hostedMaterials([...this.tokens.values()].map(token => token.address), moves)
      .map(({ card, to }) => ({ from: card, to }));
    swapMappedCards(this.tokens, materials, (token, move) => { token.address = move.to; return token; });
  }
  event(event: Event) {
    // Query packets can be large and carry no relation changes. Never decode them.
    if (!relationOpcodes.has(event.opcode)) return;
    // Direct playback can advance past a synced prefix; the next sync must not replay that suffix twice.
    this.history = undefined;
    if (event.opcode === 4 || event.opcode === 162) { this.clear(); return; }
    const shuffle = nativeSetShuffle(event);
    if (shuffle) {
      this.moveMaterials(shuffle);
      shuffleSetMap(this.tokens, shuffle, (token, to) => { token.address = to; return token; });
      return;
    }
    const swap = nativeCardSwap(event);
    if (swap) {
      this.moveMaterials(swap);
      swapMappedCards(this.tokens, swap, (token, move) => {
        if (move.from.location !== move.to.location || (move.to.position ?? 0) & 10) {
          this.unlink(token);
        }
        token.address = move.to;
        return token;
      });
      return;
    }
    const b = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
    const gps = (at: number): Address => ({ controller: b[at], location: b[at + 1], sequence: b[at + 2],
      ...(b[at + 1] & 128 ? { position: b[at + 3] } : {}) });
    if (event.opcode === 81 || event.opcode === 83) {
      const start = event.opcode === 81 ? 3 : 2;
      if (!/^(?:[\da-f]{2})+$/i.test(event.raw) || b[0] !== event.opcode || b.length !== start + b[start - 1] * 4)
        throw Error('Invalid native current target ' + (event.opcode === 81 ? 'RANDOM_SELECTED' : 'BECOME_TARGET'));
      for (let at = start; at < b.length; at += 4) {
        if (b[at] > 1) throw Error('Invalid native current target player');
        const target = this.token(gps(at));
        this.currentTargets.add(target);
        // DuelMessage.BecomeTarget records the last chain card's effectTargets.
        if (event.opcode === 83 && this.chains.length) this.chains.at(-1)!.card.effectTargets.add(target);
      }
    } else if (event.opcode === 70) this.chains.push({ card: this.token(gps(5)), active: false,
      activationCode: new DataView(b.buffer).getUint32(1, true) & 0x7fffffff });
    else if (event.opcode === 71 && this.chains.length) this.chains.at(-1)!.active = true;
    else if (event.opcode === 73 && this.chains[b[1] - 1]) this.chains[b[1] - 1].active = false;
    else if (event.opcode === 75) {
      this.negatedInChain.add(b[1]); this.chains[b[1] - 1].card.negated = true;
    } else if (event.opcode === 76) this.chains[b[1] - 1].card.disabledInChain = true;
    else if (event.opcode === 74) {
      for (const chain of this.chains) {
        chain.card.negated = false; chain.card.disabledInChain = false; chain.card.effectTargets.clear();
      }
      this.negatedInChain.clear(); this.currentTargets.clear(); this.chains = [];
    }
    if (event.opcode === 50 && b.length === 17) {
      const from = gps(5),
        to = gps(9),
        t = this.tokens.get(addressKey(from));
      this.tokens.delete(addressKey(from));
      const onField = (location: number) => location === 4 || location === 8;
      if (onField(from.location) && onField(to.location)) {
        // MOVE can change the host controller or sequence without individual material packets.
        this.moveMaterials([{ from, to }]);
      } else if (t) this.unlink(t);
      const ordered = (n: number) => [1, 2, 16, 32, 64].includes(n);
      if (ordered(from.location))
        for (const token of this.tokens.values())
          if (
            token.address.controller === from.controller &&
            token.address.location === from.location &&
            token.address.sequence > from.sequence
          )
            token.address.sequence--;
      if (ordered(to.location))
        for (const token of this.tokens.values())
          if (
            token.address.controller === to.controller &&
            token.address.location === to.location &&
            token.address.sequence >= to.sequence
          )
            token.address.sequence++;
      for (const [a, insert] of [[from, false], [to, true]] as const)
        if (a.location & 128)
          for (const token of this.tokens.values()) {
            const p = token.address;
            if (p.controller === a.controller && p.location === a.location && p.sequence === a.sequence &&
              (p.position ?? 0) >= (a.position ?? 0) + (insert ? 0 : 1)) p.position! += insert ? 1 : -1;
          }
      this.tokens = new Map([...this.tokens.values()].map(token => [addressKey(token.address), token]));
      if (t) {
        t.address = to;
        if (to.location) this.tokens.set(addressKey(to), t);
      }
    } else if ([93, 96, 97].includes(event.opcode) && b.length === 9) {
      const source = this.token(gps(1)),
        target = this.token(gps(5));
      if (event.opcode === 93) this.equips.set(source, target);
      else {
        const set = this.targets.get(source) ?? new Set<Token>();
        event.opcode === 96 ? set.add(target) : set.delete(target);
        this.targets.set(source, set);
      }
    } else if ([95, 97].includes(event.opcode) && b.length === 5) {
      const token = this.token(gps(1));
      if (event.opcode === 95) this.equips.delete(token);
      else this.targets.delete(token);
    }
  }
  /** GameCard.chains[0]: the first link still present, rather than the last declaration. */
  chainNumber(card: NativeCard) {
    if (!card.code || !card.location || card.location & 0x800) return 0;
    const token = this.tokens.get(addressKey(card));
    return token ? this.chains.findIndex(chain => chain.card === token && chain.active) + 1 : 0;
  }
  /** The original chain object and its current address, before later result moves.
   * OcgCore.CurrentChainDisabled scans pending packages only until ChainSolved. */
  resolution<T extends Address & { code: number; disabled?: boolean }>(index: number, cards: readonly T[], pendingEvents: readonly Event[] = []) {
    const chain = this.chains[index - 1];
    if (!chain) return undefined;
    const card = cards.find(c => addressKey(c) === addressKey(chain.card.address));
    if (!card) return undefined;
    let currentChainDisabled = false;
    for (const event of pendingEvents) {
      if (event.opcode === 73) break;
      if (event.opcode === 76 && parseInt(event.raw.slice(2, 4), 16) === index) { currentChainDisabled = true; break; }
    }
    return {
      chain: index, activationCode: chain.activationCode, card,
      targets: [...chain.card.effectTargets].map(target => ({ ...target.address })),
      negatedInChain: this.negatedInChain.has(index), currentChainDisabled,
      negated: chain.card.negated, disabledInChain: chain.card.disabledInChain,
    };
  }
  markResolutionDisabled(index: number) { this.chains[index - 1].card.disabledInChain = true; }
  activationCode(index: number) { return this.chains[index - 1]?.activationCode; }
  /** CardListItem/PopupDuelSelectCardItem prefer an active chain label over the target badge. */
  isCurrentTarget(card: NativeCard) {
    const token = this.tokens.get(addressKey(card));
    return !!card.code && !!card.location && !(card.location & 0x800) && !!token &&
      this.currentTargets.has(token) && !this.chains.some(chain => chain.card === token && chain.active);
  }
  lines(card: Address) {
    const t = this.tokens.get(addressKey(card));
    if (!t) return [];
    return [
      ...[...(this.targets.get(t) ?? [])]
        .filter(x => x.address.location === 4 || x.address.location === 8)
        .map(x => ({ kind: 'target' as const, from: t.address, to: x.address })),
      ...(this.equips.has(t) ? [{ kind: 'equip' as const, from: t.address, to: this.equips.get(t)!.address }] : []),
    ];
  }
  inspect() {
    return {
      targets: [...this.targets].map(([t, s]) => ({ from: t.address, to: [...s].map(v => v.address) })),
      equips: [...this.equips].map(([t, d]) => ({ from: t.address, to: d.address })),
    };
  }
}
