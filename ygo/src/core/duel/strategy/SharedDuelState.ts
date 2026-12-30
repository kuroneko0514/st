import { artworkCode } from './SharedArtwork.ts';
import { GENERIC_CODES, isValidNativeMessage, parseNativeMessages, type NativeMessage } from './SharedPilotGuardrails.ts';

type FieldAddress = { controller: number; location: number; sequence: number };
export const fieldSlot = ({ controller, location, sequence }: FieldAddress) => `${controller}:${location}:${sequence}`;
const wireBytes = (raw: string) => Uint8Array.from(raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));

/** Native card snapshots omit equip relationships. Keep them by field address
 * as cards change control or leave the field. */
class EquipRelations {
  private readonly targets = new Map<string, string>();

  clear(): void {
    this.targets.clear();
  }

  observe(opcode: number, bytes: Uint8Array): void {
    const slot = (at: number) => fieldSlot({ controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] });
    if (opcode === 93 && bytes.length === 9) {
      this.targets.set(slot(1), slot(5));
      return;
    }
    if (opcode === 95 && bytes.length === 5) {
      this.targets.delete(slot(1));
      return;
    }
    if (!this.targets.size) return;

    const field = (at: number) => bytes[at + 1] === 4 || bytes[at + 1] === 8;
    const changed = new Map<string, string | undefined>();
    if (opcode === 50 && bytes.length === 17 && field(5)) {
      const stays = bytes[6] === bytes[10] && !!(bytes[12] & 5);
      changed.set(slot(5), stays ? slot(9) : undefined);
    } else if (opcode === 53 && bytes.length === 10 && !(bytes[9] & 5)) {
      changed.set(slot(5), undefined);
    } else if (opcode === 55 && bytes.length === 17) {
      const sameZone = bytes[6] === bytes[14];
      changed.set(slot(5), sameZone ? slot(13) : undefined);
      changed.set(slot(13), sameZone ? slot(5) : undefined);
    }
    if (!changed.size) return;
    const project = (address: string) => changed.has(address) ? changed.get(address) : address;
    const previous = [...this.targets];
    this.targets.clear();
    for (const [source, target] of previous) {
      const nextSource = project(source), nextTarget = project(target);
      if (nextSource !== undefined && nextTarget !== undefined) this.targets.set(nextSource, nextTarget);
    }
  }

  project(state: object): object {
    const { cards } = state as { cards?: FieldAddress[] };
    if (!this.targets.size || !Array.isArray(cards)) return state;
    const equipped = new Set(this.targets.values());
    const parseSlot = (key: string): FieldAddress => {
      const [controller, location, sequence] = key.split(':').map(Number);
      return { controller, location, sequence };
    };
    return {
      ...state,
      cards: cards.map(card => {
        const key = fieldSlot(card);
        const isTarget = equipped.has(key);
        const targetKey = this.targets.get(key);
        if (!isTarget && !targetKey) return card;
        const next: Record<string, unknown> = { ...card };
        if (isTarget) next.equipped = true;
        if (targetKey) {
          const target = parseSlot(targetKey);
          next.equipTarget = target;
          next.equippedTo = target;
        }
        return next;
      }),
    };
  }
}

export interface DuelLink {
  chainIndex: number;
  key: string;
  owner: number;
  card: number;
  location: number;
  sequence: number;
  description: number;
  effect: number;
  targets: FieldAddress[];
  activationNegated: boolean;
  effectDisabled: boolean;
  disabled: boolean;
  resolved: boolean;
  impermColumn?: number;
}

interface BattleAction {
  attacker: FieldAddress;
  defender?: FieldAddress;
  negated: boolean;
  battled: boolean;
}

/** Snapshot wire values, not references. A caller can edit the same cumulative array in place. */
export class NativeHistoryCursor {
  private readonly prefix: Array<Partial<NativeMessage> & { index?: number }> = [];

  matches(history: readonly unknown[]): boolean {
    return history.length >= this.prefix.length && this.prefix.every(({ opcode, raw, index }, i) => {
      const next = history[i] as (NativeMessage & { index?: number }) | undefined;
      return opcode === next?.opcode && raw === next?.raw && index === next?.index;
    });
  }

  get length() { return this.prefix.length; }
  reset() { this.prefix.length = 0; }
  append(message: unknown) {
    const m = message as (NativeMessage & { index?: number }) | undefined;
    this.prefix.push({ opcode: m?.opcode, raw: m?.raw, index: m?.index });
  }
}

/** Incremental public facts in seat-relative coordinates. Effect and attack logs last one turn.
 * A disabled link still finishes processing, but only successful effects enter resolvedEffects. */
export class SharedDuelState {
  private readonly equips = new EquipRelations();
  readonly chains: DuelLink[] = [];
  readonly usedEffects: DuelLink[] = [];
  readonly resolvedEffects: DuelLink[] = [];
  readonly blockedColumns = new Set<number>();
  readonly battleActions: BattleAction[] = [];
  battle?: BattleAction;
  solving?: number;
  turn = 0;
  turnPlayer?: number;
  phase = 0;
  chainEpoch = 0;

  project(state: object): object { return this.equips.project(state); }

  private endChain() {
    this.chains.length = 0;
    this.solving = undefined;
    this.chainEpoch++;
  }

  private clearTurn() {
    this.endChain();
    this.phase = 0;
    this.usedEffects.length = this.resolvedEffects.length = this.battleActions.length = 0;
    this.battle = undefined;
    this.blockedColumns.clear();
  }

  reset() {
    this.clearTurn();
    this.turn = 0;
    this.turnPlayer = undefined;
    this.equips.clear();
  }

  private link(index?: number) {
    return this.chains.find(link => link.chainIndex === index);
  }

  observe(message: unknown): void {
    if (Array.isArray(message)) {
      for (const item of message) this.observe(item);
      return;
    }
    if (!isValidNativeMessage(message)) return;
    const { opcode, raw } = message;
    if (opcode === 4 || opcode === 162) return this.reset();
    if (opcode === 74) return this.endChain();
    if (opcode === 70) {
      const [e] = parseNativeMessages([message]);
      if (e?.kind !== 'chaining') return;
      const link: DuelLink = {
        chainIndex: e.chainIndex, key: String(e.chainIndex), owner: e.controller,
        card: e.code, location: e.location, sequence: e.sequence, description: e.desc,
        effect: e.desc >>> 4 === e.code ? e.desc & 15 : 0, targets: [],
        activationNegated: false, effectDisabled: false, disabled: false, resolved: false,
      };
      this.chains.push(link);
      this.usedEffects.push(link);
      return;
    }
    if (![2, 40, 41, 50, 53, 55, 72, 73, 75, 76, 83, 93, 95, 110, 111, 112, 114].includes(opcode)) return;
    const b = wireBytes(raw);
    const address = (at: number) => ({ controller: b[at], location: b[at + 1], sequence: b[at + 2] });
    switch (opcode) {
      case 40:
        this.clearTurn();
        this.turn++;
        this.turnPlayer = b[1];
        break;
      case 41:
        this.phase = b[1] | (b[2] << 8);
        if (!(this.phase & 0xf8)) this.battle = undefined;
        break;
      case 50: case 53: case 55: case 93: case 95:
        this.equips.observe(opcode, b);
        break;
      case 72:
        this.solving = b[1];
        break;
      case 73: {
        const link = this.link(b[1] || this.solving);
        if (link && !link.resolved) {
          link.resolved = true;
          if (!link.disabled) {
            this.resolvedEffects.push(link);
            if (link.impermColumn !== undefined) this.blockedColumns.add(link.impermColumn);
          }
        }
        this.solving = undefined;
        break;
      }
      case 75: case 76: {
        const link = this.link(b[1]);
        if (!link || link.resolved) break;
        if (opcode === 75) link.activationNegated = true;
        else link.effectDisabled = true;
        link.disabled = true;
        break;
      }
      case 83: {
        const link = this.solving ? this.link(this.solving) : this.chains.at(-1);
        if (!link || link.resolved || b.length !== 2 + b[1] * 4) break;
        for (let i = 2; i < b.length; i += 4) {
          const target = address(i);
          if (!link.targets.some(t => fieldSlot(t) === fieldSlot(target))) link.targets.push(target);
        }
        break;
      }
      case 2: {
        const link = this.link(this.solving);
        if (b.length !== 7 || b[1] !== 11 || !link || artworkCode(link.card) !== GENERIC_CODES.imperm || link.disabled || b[2] !== link.owner) break;
        const mask = new DataView(b.buffer).getUint32(3, true);
        for (let i = 0; i < 5; i++) if (mask === 1 << (8 + i)) link.impermColumn = link.owner ? 4 - i : i;
        break;
      }
      case 110:
        if (b.length !== 9) break;
        this.battle = { attacker: address(1), defender: b[6] ? address(5) : undefined, negated: false, battled: false };
        this.battleActions.push(this.battle);
        break;
      case 111:
        if (this.battle) this.battle.battled = true;
        break;
      case 112: case 114:
        if (opcode === 112 && this.battle) this.battle.negated = true;
        this.battle = undefined;
        break;
    }
  }
}
