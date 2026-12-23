import { addressKey, type NativeCard, type NativeState } from './NativeDuelClient';
import { nativeCardSwap, swapMappedCards } from './NativeCardSwap';
import { sourceCardQueryRows } from './SourceCardQueryValues';
import { normalizeBattleValue } from './SourceBattleValues';
import type { Card } from '../deck/DeckEditorModel';

type Event = NonNullable<NativeState['fieldEvents']>[number];
export type SourceAttackPlan = { direct?: boolean; finalBlow?: boolean; climax?: boolean; hideFinal?: boolean };

/** Only the monster values read by DuelMessage.Attack / OcgCore.GetAllAtk.
 * Seed from the previous displayed query, then consume the ordered wire/query
 * prefix. A returned final snapshot must never predict an earlier attack. */
export class SourceAttackState {
  private monsters = new Map<string, NativeCard>();
  private lp = [8000, 8000];
  private turnPlayer = 0;
  catalog: ReadonlyMap<number, Card> = new Map();
  seed(state: NativeState) {
    this.monsters = new Map(state.cards.filter(c => c.location === 4).map(c => [addressKey(c), { ...c }]));
    this.lp = [...state.lp];
    this.turnPlayer = state.turnPlayer;
  }
  private attack(card: NativeCard) {
    // GameCard.SetData uses NormalizeBattleValue(..., false).
    return normalizeBattleValue(card.attack ?? this.catalog.get(card.code)?.atk ?? 0, false);
  }
  event(event: Event): SourceAttackPlan {
    if (![6, 7, 10, 40, 41, 50, 53, 55, 64, 91, 92, 94, 100, 110, 111, 112].includes(event.opcode)) return {};
    const b = Uint8Array.from(event.raw.match(/../g) ?? [], v => parseInt(v, 16)), v = new DataView(b.buffer);
    const gps = (at: number) => ({ controller: b[at], location: b[at + 1], sequence: b[at + 2], position: b[at + 3] });
    const op = event.opcode;
    if (op === 6 || op === 7) {
      // Validate the entire packet before mutating the attack snapshot.
      for (const { address, values } of [...sourceCardQueryRows(event, b)]) {
        if (address?.location !== 4) continue;
        const card = this.monsters.get(addressKey(address));
        if (!card) continue;
        Object.assign(card, address);
        if (values.code !== undefined) {
          const code = values.code & 0x7fffffff;
          if (code !== card.code) card.attack = this.catalog.get(code)?.atk;
          card.code = code;
        }
        if (values.attack !== undefined) card.attack = normalizeBattleValue(values.attack, false);
      }
    } else if (op === 50 || op === 53 || op === 64) {
      const from = gps(5), to = op === 50 ? gps(9) : { ...from, position: op === 64 ? 1 : b[9] };
      const code = v.getUint32(1, true) & 0x7fffffff, card = this.monsters.get(addressKey(from));
      this.monsters.delete(addressKey(from));
      if (to.location === 4) this.monsters.set(addressKey(to), {
        ...(card ?? { code, name: '' }), ...to, code,
        ...(from.location !== to.location || to.position & 10 ? { attack: this.catalog.get(code)?.atk } : {}),
      });
    } else if (op === 55) {
      swapMappedCards(this.monsters, nativeCardSwap(event)!, (card, move) => ({ ...card, ...move.to, code: move.code }));
      for (const [key, card] of this.monsters) if (card.location !== 4) this.monsters.delete(key);
    } else if (op === 40) this.turnPlayer = b[1];
    else if ([91, 92, 94, 100].includes(op)) {
      const side = b[1], amount = v.getUint32(2, true);
      this.lp[side] = op === 92 ? this.lp[side] + amount : op === 94 ? amount : Math.max(0, this.lp[side] - amount);
    } else if (op === 110) {
      const attacker = this.monsters.get(addressKey(gps(1))), target = this.monsters.get(addressKey(gps(5)));
      // Original Attack returns after DebugNoCard when the attacker is absent.
      if (!attacker) return {};
      // A missing snapshot entry does not turn a targeted attack into a direct attack.
      if (b[6] && !target) return { direct: false, finalBlow: false };
      const damage = this.attack(attacker) - (target ? this.attack(target) : 0);
      return { direct: !target, finalBlow: (!target || !!(target.position! & 3)) && damage >= this.lp[1 - attacker.controller] };
    } else if (op === 111) {
      for (const at of [1, 14]) {
        const card = this.monsters.get(addressKey(gps(at)));
        if (card) card.attack = normalizeBattleValue(v.getInt32(at + 4, true), false);
      }
      return { hideFinal: true };
    } else if (op === 41) {
      const allAttack = [...this.monsters.values()].filter(c => c.controller === this.turnPlayer && c.position! & 1)
        .reduce((sum, c) => sum + this.attack(c), 0);
      return { hideFinal: true, climax: v.getUint16(1, true) === 8 && allAttack >= this.lp[1 - this.turnPlayer] };
    } else if (op === 10 || op === 112) return { hideFinal: true };
    return {};
  }
  clear() { this.monsters.clear(); }
  inspect() { return { lp: [...this.lp], turnPlayer: this.turnPlayer, monsters: [...this.monsters.values()].map(c => ({ ...c })) }; }
}
