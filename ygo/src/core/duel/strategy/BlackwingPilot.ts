import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  REFLECT_DAMAGE_MONSTERS, publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  calledEffectTarget, calledRevivalTargetInstance, drawHandTrapScore, drawInterruptionCounterTarget, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const BLACKWING = {
  kris: 81105204, bora: 49003716, gale: 2009101, shura: 58820853, sirocco: 75498415,
  blizzard: 22835145, kalut: 85215458, mistral: 46710683, whirlwind: 91351370,
  darkHole: 53129443, mst: 5318639, mirrorForce: 44095762, prison: 70342110, deltaCrow: 59839761,
  armorMaster: 69031175, armedWing: 76913983, gram: 17377751, silverwind: 33236860, dragon: 9012916,
  simoon: 81470373, sudri: 70465810, shamal: 8571567, vata: 71187462, chinook: 34976176,
  auster: 17465972, zephyros: 14785765, featherWhirlwind: 7602800, twinShadow: 69973414,
  fullArmor: 54082269, assaultDragon: 73218989, boreastorm: 10602628, nothung: 95040215,
  raikiri: 16051717, baronne: 84815190, disPater: 27572350, chaosAngel: 22850702,
  allure: 1475311, token: 70465811, wiseStrix: 36429703,
  ash: 14558127, maxx: 23434538, veiler: 97268402, imperm: 10045474, called: 24224830,
} as const;

const C = BLACKWING;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64;
const TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000, LINK = 0x4000000;
const DARK = 32, WINGED_BEAST = 512, DRAGON = 8192, MAIN1 = 4, DAMAGE = 32, DAMAGE_CAL = 64, MAIN2 = 256, END = 512;
const WEDGE = 0x1002, FEATHER = 0x10;
const DIS_PATER_REVIVE = 2;
const H = { release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, faceup: 514, control: 520, toField: 527, link: 533, attack: 549 };
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

type Card = PublicCard & {
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  link?: number; linkMarker?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; setcode?: number | string; counters?: Record<string, number>;
  equipped?: boolean; equipTarget?: PublicTarget | null; equippedTo?: PublicTarget | null;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; code?: number; card?: Card & PublicTarget;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; timing?: number[]; min?: number; max?: number; count?: number; counterType?: number;
  mode?: number; target?: number; forced?: boolean; finishable?: boolean; cancelable?: boolean;
  filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  fault?: string | null; counts?: Record<string, number>[];
};
type Deck = { main: readonly number[]; extra: readonly number[] };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Plan = { code: number; materials: Card[]; score: number; procedure?: 'banish' };
type OpeningBoard = {
  field: Card[]; grave: Card[]; extra: number[];
  darkOnly: boolean; vataSpent: boolean; boreastormSpent: boolean; nonDarkExtra: boolean; featherReady: boolean;
};
type Intent = {
  card: Card; label: string; effect: number; plan?: Plan; target?: Card; preferredTarget?: Card;
  calledTarget?: PublicTarget & { code: number };
  counterTarget?: string; counterAmount?: number;
};
type Chain = PublicEffect & { intent?: Intent; impermColumn?: number };
type MonsterStats = readonly [level: number, attack: number, defense: number, flags?: number, attribute?: number, race?: number];

export const BLACKWING_MONSTERS: Readonly<Partial<Record<number, MonsterStats>>> = {
  [C.kris]: [4, 1900, 300], [C.bora]: [4, 1700, 800], [C.gale]: [3, 1300, 400, TUNER],
  [C.shura]: [4, 1800, 1200], [C.sirocco]: [5, 2000, 900], [C.blizzard]: [2, 1300, 0, TUNER],
  [C.kalut]: [3, 1400, 1000], [C.mistral]: [2, 100, 1800, TUNER],
  [C.armorMaster]: [7, 2500, 1500, SYNCHRO], [C.armedWing]: [6, 2300, 1000, SYNCHRO],
  [C.gram]: [5, 2200, 1500, SYNCHRO], [C.silverwind]: [8, 2800, 2000, SYNCHRO],
  [C.dragon]: [8, 2800, 1600, SYNCHRO, DARK, 8192], [C.simoon]: [6, 1600, 2000],
  [C.sudri]: [4, 1400, 1400], [C.shamal]: [4, 1600, 0, TUNER], [C.vata]: [2, 800, 0, TUNER],
  [C.chinook]: [2, 100, 700], [C.auster]: [4, 1300, 0, TUNER], [C.zephyros]: [4, 1600, 1000],
  [C.fullArmor]: [10, 3000, 3000, SYNCHRO], [C.assaultDragon]: [10, 3200, 2800, SYNCHRO, DARK, 8192],
  [C.boreastorm]: [6, 2400, 1200, SYNCHRO | TUNER], [C.nothung]: [6, 2400, 1600, SYNCHRO],
  [C.raikiri]: [7, 2600, 2000, SYNCHRO], [C.baronne]: [10, 3000, 2400, SYNCHRO, 8, 1],
  [C.disPater]: [10, 3500, 3500, SYNCHRO, DARK, 8192], [C.chaosAngel]: [10, 3500, 2800, SYNCHRO, DARK, 8],
  [C.token]: [2, 700, 700, TOKEN | TUNER], [C.wiseStrix]: [0, 1400, 0, LINK],
  [C.ash]: [3, 0, 1800, TUNER, 4, 16], [C.maxx]: [2, 500, 200, 0, 1, 2048],
  [C.veiler]: [1, 0, 0, TUNER, 16, 2],
};
const stats = BLACKWING_MONSTERS;
const nonBlackwing = new Set<number>([C.dragon, C.assaultDragon, C.baronne, C.disPater, C.chaosAngel, C.token, C.wiseStrix, C.ash, C.maxx, C.veiler]);
const extenders = new Set<number>([C.kris, C.bora, C.gale, C.vata]);
const unrevivable = new Set<number>([C.blizzard, C.auster]);
const defenseTraps = new Set<number>([C.mirrorForce, C.prison]);
const fieldNegates = new Set<number>([C.chinook, C.imperm, C.veiler]);
const settable = new Set<number>([...defenseTraps, C.deltaCrow, C.mst, C.twinShadow, C.imperm, C.called]);
const blackwingTunerRequired = new Set<number>([C.armorMaster, C.silverwind, C.fullArmor]);
const sudriTargets = new Set<number>([C.shamal, C.vata, C.chinook, C.auster, C.featherWhirlwind, C.twinShadow]);
const validId = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 0x7fffffff;
const integer = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const attackPosition = (c: Card) => Boolean((c.position ?? 1) & 1);
const live = (c: Card) => !((c.status ?? 0) & 1);
const level = (c: Card) => c.level ?? stats[c.code]?.[0] ?? 0;
const atk = (c: Card) => Math.max(0, c.attack ?? stats[c.code]?.[1] ?? 0);
const def = (c: Card) => Math.max(0, c.defense ?? stats[c.code]?.[2] ?? 0);
const type = (c: Card) => c.type ?? (stats[c.code] ? 33 | (stats[c.code]?.[3] ?? 0) : 0);
const attribute = (c: Card) => c.attribute ?? (stats[c.code] ? stats[c.code]?.[4] ?? DARK : 0);
const race = (c: Card) => c.race ?? (stats[c.code] ? stats[c.code]?.[5] ?? WINGED_BEAST : 0);
const tuner = (c: Card) => Boolean(type(c) & TUNER);
const synchro = (c: Card) => Boolean(type(c) & SYNCHRO);
const slot = (c: Pick<Card, 'controller' | 'location' | 'sequence'>) => `${c.controller}:${c.location}:${c.sequence ?? 0}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const id = (code: number, effect = 0) => code * 16 + effect;
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const activate = (label: string) => label === L.activate || label === L.chain;
const projected = (code: number, location = MZ): Card => ({ code, controller: 0, location, position: 1, sequence: -code });
const hitStat = (c: Card) => attackPosition(c) ? atk(c) : face(c) || c.controller === 0 ? def(c) : 1700;
const canPierce = (c: Card) => live(c) && (c.code === C.bora || c.code === C.armedWing);

function hasSet(c: Card, set: number) {
  let packed: bigint;
  try { packed = BigInt(c.setcode ?? 0); } catch { return false; }
  const wanted = BigInt(set);
  while (packed > 0n) {
    const part = packed & 0xffffn;
    if ((part & 0xfffn) === (wanted & 0xfffn) && (part & wanted & 0xf000n) === (wanted & 0xf000n)) return true;
    packed >>= 16n;
  }
  return false;
}

function blackwing(c: Card) {
  return Boolean(type(c) & 1) && (!c.renamed && stats[c.code] && !nonBlackwing.has(c.code) ||
    hasSet(c, 0x33) || Boolean(c.renamed && c.alias && stats[artworkCode(c.alias)] && !nonBlackwing.has(artworkCode(c.alias))));
}

function ranked<T>(items: readonly T[], score: (item: T) => number) {
  return items.map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function groups<T>(pool: readonly T[], min: number, max: number): T[][] {
  const result: T[][] = [];
  const visit = (start: number, selected: T[]) => {
    if (selected.length >= min) result.push(selected);
    if (selected.length >= max) return;
    for (let i = start; i < pool.length; i++) visit(i + 1, [...selected, pool[i]]);
  };
  visit(0, []);
  return result;
}

function effectIndex(card: number, description = 0) {
  const d = artworkDescription(description);
  return Math.floor(d / 16) === card ? d % 16 : -1;
}

function effectOf(card: Card, description = 0, trigger = false) {
  const explicit = effectIndex(card.code, description);
  if (explicit >= 0) return explicit;
  // Only the ignition revival omits a Stringid.
  if (card.code === C.disPater) return DIS_PATER_REVIVE;
  if (card.code === C.shamal) return Number(card.location === GY);
  if (card.code === C.sirocco || card.code === C.vata) return 1;
  if (card.code === C.assaultDragon) return 1;
  if (card.code === C.sudri || card.code === C.armorMaster || card.code === C.auster)
    return trigger ? 0 : card.code === C.auster && card.location !== GY ? 0 : 1;
  return 0;
}

class Memory {
  readonly trace: (Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number })[] = [];
  readonly confirmed = new PublicConfirmedSelection();
  readonly named = new PublicNamedNegation();
  readonly chains = new Map<number, Chain>();
  readonly used = new Set<string>();
  readonly enemyUsed = new Set<string>();
  readonly attacked = new Set<string>();
  readonly counters = new Map<string, number>();
  readonly proper = new Set<string>();
  readonly linkRestricted = new Set<string>();
  readonly knownSpecial = new Set<string>();
  readonly baronneSpent = new Set<string>();
  readonly featherRevived = new Set<string>();
  cursor = 0;
  turn = -1;
  hint = 0;
  resolving?: number;
  pending?: Intent;
  procedure?: Intent;
  attackChoice?: Card;
  lastNormal?: Card;
  recentSpecial?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  concentrate?: PublicTarget;
  battleLocked = false;
  darkLocked = false;
  synchroLocked = false;
  readonly drawTaxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  readonly setBackrow = new Set<string>();
  readonly equips = new Map<string, PublicTarget>();
  searchLock = false;
  zephyrosSpent = false;
  krisJumped = false;
  vataJumped = false;
  usedNonDarkExtra = false;
  usedNonSynchroExtra = false;

  count(c: Card, kind: number) {
    return this.counters.get(`${slot(c)}:${kind}`) ?? c.counters?.[kind] ?? 0;
  }

  private newTurn(turn: number) {
    this.turn = turn;
    this.hint = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.featherRevived.clear();
    this.pending = this.procedure = this.attackChoice = this.lastNormal = this.recentSpecial = undefined;
    this.battle = this.concentrate = undefined;
    this.battleLocked = this.darkLocked = this.synchroLocked = this.searchLock = false;
    this.drawTaxes.clear();
    this.impermColumns.clear();
    this.krisJumped = this.vataJumped = this.usedNonDarkExtra = this.usedNonSynchroExtra = false;
  }

  observe(state: State, history: readonly Message[]) {
    if (this.cursor > history.length || this.turn > state.turn) throw new Error('Blackwing native history regressed');
    const incoming = history.slice(this.cursor);
    if (this.turn === -1) this.newTurn(state.turn - incoming.filter(x => x.opcode === 40).length);
    if (this.turn < 0) throw new Error('Blackwing inconsistent initial turn');
    for (const e of incoming) {
      if (!/^(?:[0-9a-f]{2})+$/i.test(e.raw) || parseInt(e.raw.slice(0, 2), 16) !== e.opcode)
        throw new Error(`Blackwing malformed native event at ${e.index ?? '?'}`);
    }
    for (const e of artworkMessages(incoming)) {
      const bytes = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
      const view = new DataView(bytes.buffer);
      const length = (n: number) => {
        if (bytes.length !== n) throw new Error(`Blackwing native event ${e.opcode}: expected ${n} bytes`);
      };
      const zone = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => artworkCode(view.getUint32(1, true) & 0x7fffffff);
      this.confirmed.observe(e.opcode, bytes);
      switch (e.opcode) {
        case 1: throw new Error('Blackwing native RETRY');
        case 2:
          if (bytes.length === 1) break;
          length(7);
          if (bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
          if (bytes[1] === 11) {
            const link = this.chains.get(this.resolving ?? -1);
            const column = link?.sequence ?? -1;
            if (link?.owner === 1 && link.card === C.imperm && !link.disabled && link.location === SZ &&
                column >= 0 && column < 5 && view.getUint32(3, true) === 1 << (8 + column))
              link.impermColumn = 4 - column;
          }
          break;
        case 40: length(2); this.newTurn(this.turn + 1); break;
        case 41:
          length(3); this.hint = 0;
          this.pending = this.procedure = this.attackChoice = undefined;
          this.battle = undefined;
          break;
        case 50: {
          length(17);
          if (bytes[6] === SZ) this.setBackrow.delete(slot(zone(5)));
          if (bytes[10] === SZ && bytes[12] & 10) this.setBackrow.add(slot(zone(9)));
          this.move(code(), zone(5), zone(9), view.getUint32(13, true));
          break;
        }
        case 54:
          if (bytes.length >= 9 && bytes[6] === SZ) this.setBackrow.add(slot(zone(5)));
          break;
        case 60: case 62: {
          length(9);
          const card = { code: code(), ...zone(5), position: bytes[8] };
          if (!card.controller) {
            if (e.opcode === 60) this.lastNormal = card;
            else {
              this.recentSpecial = card;
              this.knownSpecial.add(slot(card));
              if (this.procedure?.label === L.special && this.procedure.card.code === card.code) {
                if (card.code === C.kris) this.krisJumped = true;
                if (card.code === C.vata) this.vataJumped = true;
              }
              if (this.chains.get(this.resolving ?? -1)?.card === C.twinShadow) this.proper.add(slot(card));
              if (this.chains.get(this.resolving ?? -1)?.card === C.wiseStrix) this.linkRestricted.add(slot(card));
            }
          }
          break;
        }
        case 61: case 63: case 65: {
          length(1);
          if (e.opcode === 63 && this.recentSpecial && this.procedure?.label === L.special &&
              this.procedure.card.location === EXTRA && this.procedure.card.code === this.recentSpecial.code)
            this.proper.add(slot(this.recentSpecial));
          this.procedure = undefined;
          this.hint = 0;
          break;
        }
        case 70: {
          length(17);
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7], index = bytes[16];
          if (owner > 1 || !index || this.chains.has(index)) throw new Error('Blackwing invalid native chain link');
          const description = artworkDescription(view.getUint32(12, true));
          const intent = owner === 0 && this.pending?.card.code === card ? this.pending : undefined;
          if (intent) this.pending = undefined;
          const effect = card === C.disPater
            ? effectOf({ code: card, controller: owner, location, sequence }, description)
            : intent?.effect ?? effectOf({ code: card, controller: owner, location, sequence }, description);
          const origin = { controller: owner, location, sequence };
          if (owner === 1 && card === C.imperm && location === SZ && sequence < 5)
            this.setBackrow.delete(slot(origin));
          this.chains.set(index, { key: String(index), card, effect, description, owner, location, sequence, intent,
            counterTarget: intent?.counterTarget, targets: intent?.target ? [intent.target as PublicTarget] : undefined });
          const used = owner === 0 ? this.used : this.enemyUsed;
          used.add(`${card}:${effect}`);
          used.add(`${card}:${effect}:${owner === 0 ? slot(origin) : location}`);
          if (owner === 0) {
            if (card === C.featherWhirlwind && effectIndex(card, description) === 0) this.featherRevived.add(slot(origin));
            if (card === C.zephyros) this.zephyrosSpent = true;
            if (card === C.baronne && effect === 1) this.baronneSpent.add(slot(origin));
            if (card === C.sudri && effect === 1) this.synchroLocked = true;
            if (card === C.silverwind) this.battleLocked = true;
          }
          break;
        }
        case 72: case 73: case 75: case 76: {
          length(2);
          const link = this.chains.get(bytes[1]);
          if (!link) throw new Error('Blackwing unknown native chain link');
          if (e.opcode === 72) this.resolving = bytes[1];
          if (e.opcode === 73) {
            this.resolving = undefined;
            link.resolved = true;
            if (!link.disabled) this.resolve(link);
          }
          if (e.opcode === 75 || e.opcode === 76) {
            link.disabled = true;
            if (e.opcode === 75 && link.owner === 0 && link.card === C.sirocco) this.concentrate = undefined;
          }
          break;
        }
        case 74:
          length(1);
          this.chains.clear();
          this.resolving = this.pending = undefined;
          this.hint = 0;
          break;
        case 83: {
          length(2 + 4 * bytes[1]);
          const link = this.chains.get(this.resolving ?? -1) ?? [...this.chains.values()].at(-1);
          if (link) link.targets = [...link.targets ?? [], ...Array.from({ length: bytes[1] }, (_, i) => zone(2 + 4 * i))];
          break;
        }
        case 101: case 102: {
          length(8);
          const key = `${slot(zone(3))}:${view.getUint16(1, true)}`;
          const delta = view.getUint16(6, true) * (e.opcode === 101 ? 1 : -1);
          this.counters.set(key, Math.max(0, (this.counters.get(key) ?? 0) + delta));
          break;
        }
        case 93:
          if (bytes.length >= 9) this.equips.set(slot(zone(1)), zone(5));
          break;
        case 95:
          if (bytes.length >= 5) this.equips.delete(slot(zone(1)));
          break;
        case 110: {
          length(9);
          const attacker = zone(1);
          this.attacked.add(slot(attacker));
          this.battle = { attacker, defender: bytes[6] ? zone(5) : undefined };
          break;
        }
        case 112: case 114: this.battle = this.attackChoice = undefined; break;
      }
    }
    if (this.turn < state.turn) this.newTurn(state.turn);
    if (this.turn !== state.turn) throw new Error('Blackwing native turn mismatch');
    this.cursor = history.length;
  }

  private resolve(link: Chain) {
    if (link.owner === 1) {
      if (isDrawTax(link.card)) this.drawTaxes.set(link.card, (this.drawTaxes.get(link.card) ?? 0) + 1);
      if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
      this.searchLock ||= link.card === 94145021;
      return;
    }
    if (link.card === C.simoon || link.card === C.vata) this.darkLocked = true;
    if (link.card === C.sirocco) this.concentrate = link.targets?.find(c => c.controller === 0 && c.location === MZ);
  }

  private move(code: number, from: PublicTarget, to: PublicTarget, reason: number) {
    const before = slot(from), after = slot(to);
    if (before === after) return;
    this.equips.delete(before);
    for (const [eqSlot, target] of this.equips) if (slot(target) === before) this.equips.delete(eqSlot);
    const source = this.chains.get(this.resolving ?? -1) ?? [...this.chains.values()].at(-1);
    if (source && to.location === BANISHED) this.named.observeBanish(source.card, code, from.location, this.turn);
    if (from.location === SZ && this.featherRevived.delete(before) && to.location === SZ) this.featherRevived.add(after);
    if (from.location === MZ || from.location === SZ) {
      for (const key of [...this.used]) {
        if (!key.endsWith(`:${before}`)) continue;
        this.used.delete(key);
        if (from.location === to.location) this.used.add(key.slice(0, -before.length) + after);
      }
    }
    if (from.location === MZ) {
      const stays = to.location === MZ;
      for (const set of [this.attacked, this.linkRestricted, this.knownSpecial, this.baronneSpent]) {
        if (set.delete(before) && stays) set.add(after);
      }
      if (this.concentrate && before === slot(this.concentrate)) {
        // The effect restricts other attackers until end of turn even if its target leaves.
        this.concentrate = stays ? to : { controller: 0, location: 0, sequence: 0 };
      }
      for (const kind of [WEDGE, FEATHER]) {
        const count = this.counters.get(`${before}:${kind}`);
        this.counters.delete(`${before}:${kind}`);
        if (stays && count !== undefined) this.counters.set(`${after}:${kind}`, count);
      }
    }
    const proper = this.proper.has(before);
    if (from.location === GY || from.location === BANISHED) {
      const shifted: string[] = [];
      for (const address of [...this.proper]) {
        const [owner, loc, sequence] = address.split(':').map(Number);
        if (owner !== from.controller || loc !== from.location || sequence < from.sequence) continue;
        this.proper.delete(address);
        if (sequence > from.sequence) shifted.push(slot({ controller: owner, location: loc, sequence: sequence - 1 }));
      }
      for (const address of shifted) this.proper.add(address);
    } else this.proper.delete(before);
    if (proper && [MZ, GY, BANISHED].includes(to.location)) this.proper.add(after);
    if (!to.controller && to.location === MZ && from.location === EXTRA) {
      const card = projected(code);
      this.usedNonDarkExtra ||= attribute(card) !== DARK;
      this.usedNonSynchroExtra ||= !synchro(card);
      if (reason & 8 || this.procedure?.label === L.special && this.procedure.card.code === code || source?.card === C.twinShadow)
        this.proper.add(after);
      if (this.procedure?.plan?.materials.some(blackwing) && code === C.raikiri) this.knownSpecial.add(after);
    }
  }
}

export class BlackwingPilot {
  private readonly cardPolicy = new CardPolicy();
  readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(validId)))
      throw new Error('Blackwing requires native main and extra deck ID arrays');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'blackwing', stage: 'development', trace: this.memory.trace };
  }

  answer(printed: State, messages: readonly Message[]): Decision | undefined {
    if (printed?.fault) throw new Error(`Blackwing native fault: ${printed.fault}`);
    if (!printed || !integer(printed.turn) || ![0, 1].includes(printed.turnPlayer) || !integer(printed.phase) ||
      !Array.isArray(printed.lp) || printed.lp.length !== 2 || !printed.lp.every(integer) ||
      !Array.isArray(printed.cards) || !Array.isArray(messages)) throw new Error('Blackwing malformed native state');
    const state = artworkView(printed);
    this.memory.observe(state, messages);
    if (!state.prompt || state.prompt.player === 1) return;
    return this.cardPolicy.answer(state, messages) ?? new Window(state, state.prompt, this.memory, this.deck, printed).answer();
  }
}

class Window {
  private readonly s: State;
  private readonly p: Prompt;
  private readonly m: Memory;
  private readonly printed: State;
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly field: Card[];
  private readonly board: Card[];
  private readonly foes: Card[];
  private readonly backrow: Card[];
  private readonly enemyBackrow: Card[];
  private readonly grave: Card[];
  private readonly banished: Card[];
  private readonly chains: Chain[];
  private readonly opposing?: Chain;
  private readonly utility: UtilityFrame;
  private readonly own: boolean;
  private readonly free: number;
  private readonly freeSpells: number;
  private readonly canBattle: boolean;
  private readonly hint: number;
  private readonly intent?: Intent;
  private readonly source?: number;
  private readonly sourceEffect: number;
  private readonly attacker?: Card;
  private readonly defender?: Card;
  private readonly knownMain: Card[];
  private readonly knownExtra: Card[];
  private openingBaseline?: number;

  constructor(s: State, p: Prompt, m: Memory, deck: Deck, printed: State) {
    this.s = s;
    this.p = p;
    this.m = m;
    this.printed = printed;
    this.cards = s.cards;
    this.hand = this.zone(0, HAND);
    this.field = this.zone(0, MZ);
    this.board = this.field.filter(face);
    this.foes = this.zone(1, MZ);
    this.backrow = this.zone(0, SZ);
    this.enemyBackrow = this.zone(1, SZ);
    this.grave = this.zone(0, GY);
    this.banished = this.zone(0, BANISHED).filter(face);
    this.own = s.turnPlayer === 0;
    this.free = 5 - this.field.filter(c => (c.sequence ?? 0) < 5).length;
    this.freeSpells = 5 - this.backrow.filter(c => (c.sequence ?? 0) < 5).length;
    this.chains = [...m.chains.values()];
    const last = this.chains.at(-1);
    this.opposing = last?.owner === 1 && !last.disabled && !last.resolved ? last : undefined;
    this.hint = typeof p.hint === 'number' && p.hint ? p.hint : m.hint;
    const resolving = m.chains.get(m.resolving ?? -1);
    // Costs and activation targets are prompted before MSG_CHAINING.
    const pending = p.opcode !== 10 && p.opcode !== 11 && p.opcode !== 16 ? m.pending : undefined;
    const chain = resolving ?? (!pending && last?.owner === 0 ? last : undefined);
    this.intent = resolving?.intent ?? pending ?? chain?.intent ?? m.procedure;
    this.source = resolving?.card ?? pending?.card.code ?? chain?.card ?? m.procedure?.card.code;
    this.sourceEffect = resolving?.effect ?? pending?.effect ?? chain?.effect ?? m.procedure?.effect ?? 0;
    this.attacker = this.at(m.battle?.attacker) ?? m.attackChoice;
    this.defender = this.at(m.battle?.defender);
    this.canBattle = this.own && s.turn > 1 && !m.battleLocked && s.phase >= MAIN1 && s.phase < MAIN2 &&
      (p.opcode !== 11 || Boolean(p.choices?.some(c => c.label === L.battle)));
    const known = (loc: number, configured: readonly number[]) => {
      const visible = this.zone(0, loc).filter(c => c.code > 0);
      if (visible.length || s.counts?.[0]?.[loc] === 0) return visible;
      const remaining = [...configured];
      for (const c of this.cards) {
        if (c.controller !== 0 || c.location === loc || loc === EXTRA && !synchro(c) && !(type(c) & LINK) ||
            loc === DECK && (synchro(c) || type(c) & LINK)) continue;
        const i = remaining.indexOf(c.code);
        if (i >= 0) remaining.splice(i, 1);
      }
      return remaining.map((code, sequence) => ({ ...projected(code, loc), sequence }));
    };
    this.knownMain = known(DECK, deck.main);
    this.knownExtra = known(EXTRA, deck.extra);
    this.utility = {
      cards: this.cards.map(c => ({
        ...c, attack: atk(c), defense: def(c), type: type(c), attribute: attribute(c), race: race(c),
        equippedTo: c.equippedTo ?? c.equipTarget ?? m.equips.get(slot(c)),
      })),
      chains: this.chains.filter(c => !c.resolved), used: m.used, enemyUsed: m.enemyUsed,
      turn: s.turn, turnPlayer: s.turnPlayer, phase: s.phase, lp: s.lp,
      plannedSpecialSummons: this.board.some(blackwing) && this.hand.some(c => extenders.has(c.code)) ||
        this.knownExtra.some(c => synchro(c) && this.synchroGroups(c.code, this.board).length > 0),
    };
  }

  private zone(controller: number, location: number) {
    return this.cards.filter(c => c.controller === controller && c.location === location);
  }

  private at(address?: PublicTarget) {
    return address && this.cards.find(c => slot(c) === slot(address));
  }

  private detail(c: Card) {
    return publicSelectionDetails(this.m.confirmed.card(c), this.cards);
  }

  private fail(why: string): never {
    throw new Error(`Blackwing turn ${this.s.turn} phase ${this.s.phase} opcode ${this.p.opcode} source ${this.source ?? '-'} hint ${this.hint}: ${why}`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    const decision = { answer, reason };
    this.m.trace.push({ ...decision, turn: this.s.turn, phase: this.s.phase, opcode: this.p.opcode, hint: this.hint,
      source: this.source, card });
    return decision;
  }

  private used(c: Card, effect: number, perCopy = false) {
    return this.m.used.has(`${c.code}:${effect}${perCopy ? ':' + slot(c) : ''}`);
  }

  private keep(c: Card) {
    if (c.code === C.fullArmor) return 145;
    if (c.code === C.armorMaster || c.code === C.assaultDragon || c.code === C.baronne) return 112;
    if (c.code === C.whirlwind || c.code === C.featherWhirlwind) return 95;
    if (c.location === HAND && (c.code === C.kalut || c.code === C.chinook) || c.code === C.shura && live(c)) return 74;
    if (!face(c) && c.location === MZ) return 29;
    return 28 + atk(c) / 75 + Number(synchro(c)) * 18;
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (c.code === C.fullArmor && c.location === MZ && face(c) && live(c)) return 0;
    return publicFieldRemovalValue(c, this.m.enemyUsed, { ...this.utility, mode, targeted, proactive: this.own });
  }

  private targetable(c: Card) {
    return publicMonsterTargetable(c, this.utility) && !(c.code === C.fullArmor && face(c) && live(c));
  }

  private opponentSource() {
    const e = this.opposing;
    return e && this.foes.find(c => face(c) && c.code === e.card && c.sequence === e.sequence && e.location === MZ);
  }

  private fieldOnlyNegated(c: Card) {
    return !live(c) && (
      [...this.backrow, ...this.enemyBackrow].some(x => x.code === 82732705 && face(x) && live(x)) ||
      this.foes.some(x => x.code === 83965310 && face(x) && live(x))
    );
  }

  private chinookDefensiveBattle(c: Card) {
    if (this.own || !this.attacker || this.attacker.controller !== 1 || !same(c, this.attacker) || atk(c) <= 0) return -1000;
    if (!this.board.some(x => synchro(x) && attribute(x) === DARK)) return -1000;
    const before = atk(c), after = Math.max(0, before - 700);
    const d = this.defender?.controller === 0 ? this.defender : undefined;
    if (d) {
      if (this.battleProtected(d)) return -1000;
      const stat = hitStat(d);
      if (attackPosition(d) && before >= stat && after < stat) return 145;
      const lethalBefore = attackPosition(d) && before - stat >= this.s.lp[0];
      const lethalAfter = attackPosition(d) && after - stat >= this.s.lp[0];
      if (lethalBefore && !lethalAfter) return 140;
      if (before >= stat && after < stat && (synchro(d) || this.keep(d) >= 70)) return 120;
      return -1000;
    }
    return before >= this.s.lp[0] && after < this.s.lp[0] ? 135 : -1000;
  }

  private negateValue(source: number, c: Card) {
    if (c.controller !== 1 || c.location !== MZ || !face(c) || !this.targetable(c)) return -1000;
    const weaker = { ...c, attack: Math.max(0, atk(c) - 700) };
    const defBattle = source === C.chinook ? this.chinookDefensiveBattle(c) : -1000;
    const battle = Math.max(defBattle, source === C.chinook && this.canBattle && atk(c) > 0 && this.board.some(x =>
      this.attackAvailable(x) && !this.beats(x, c) && this.beats(x, weaker)) ? 115 : -1000);
    // Chinook's ATK reduction can matter independently of the negate. The
    // other two effects need a live effect monster to justify activation.
    if (!live(c) || c.type !== undefined && !(type(c) & 0x20)) return battle;
    const link = this.opponentSource();
    return Math.max(battle, (link && same(c, link) ? 200 : 0) +
      publicNegationTargetValue(c, { ...this.utility, targeted: true }));
  }

  private chainThreatens(c: Card) {
    return this.chains.some(e => e.owner === 1 && !e.resolved && !e.disabled &&
      (e.targets?.some(t => slot(t) === slot(c)) ||
      (c.location === SZ ? publicEffectClearsBackrow(e) : publicEffectClearsBoard(e))));
  }

  private body(code: number) {
    return code === C.disPater ? 158 : code === C.fullArmor ? 148 :
      code === C.baronne ? 144 : code === C.assaultDragon ? 134 : code === C.chaosAngel ? 118 :
      code === C.armorMaster ? 105 : code === C.raikiri ? 102 : code === C.silverwind ? 110 : 82;
  }

  private power(c: Card, defender?: Card) {
    return atk(c) + (defender && !attackPosition(defender) && c.code === C.armedWing && live(c) &&
      this.s.phase !== DAMAGE && this.s.phase !== DAMAGE_CAL ? 500 : 0);
  }

  private attackAvailable(c: Card) {
    return attackPosition(c) && !this.m.attacked.has(slot(c)) &&
      (!this.m.concentrate || slot(this.m.concentrate) === slot(c));
  }

  private reflects(c: Card) {
    if (!face(c) || !live(c)) return false;
    if (REFLECT_DAMAGE_MONSTERS.has(c.code)) return true;
    const probe = { code: 0, controller: 0, location: MZ, sequence: -1, position: 1, attack: Math.max(atk(c), def(c), 2000) + 10000 };
    return publicBattleAttackValue(probe, { ...c, attack: atk(c), defense: def(c) }, this.utility) < 0;
  }

  private battleProtected(c: Card) {
    return this.reflects(c) || face(c) && live(c) && c.code === C.armorMaster;
  }

  private damageToOpponent(c: Card, target: Card, difference: number) {
    return !this.battleProtected(target) && (attackPosition(target) || canPierce(c)) ? Math.max(0, difference) : 0;
  }

  private beats(c: Card, target: Card, boost = 0) {
    return !this.battleProtected(target) && this.power(c, target) + boost > hitStat(target);
  }

  private battleDamage(field = this.board, foes = this.foes, tricks = true, nextTurn = false) {
    const attackers = field.filter(c => (nextTurn ? attackPosition(c) : this.attackAvailable(c)) && atk(c) > 0);
    const kalut = tricks && this.hand.some(c => c.code === C.kalut && !this.m.named.active(c.code, this.s.turn));
    const memo = new Map<number, number>();
    const evaluate = (a: number, d: number, boost: boolean): number => {
      if (!a) return 0;
      if (!d) {
        const direct = attackers.reduce((n, c, i) => n + (a & (1 << i) ? atk(c) : 0), 0);
        return direct + (boost && attackers.some((c, i) => (a & (1 << i)) && blackwing(c)) ? 1400 : 0);
      }
      const key = (a << 8) | (d << 1) | Number(boost);
      const saved = memo.get(key);
      if (saved !== undefined) return saved;
      let best = 0;
      for (const [i, c] of attackers.entries()) {
        if (!(a & (1 << i))) continue;
        for (const [j, target] of foes.entries()) {
          if (!(d & (1 << j))) continue;
          const diff = this.power(c, target) - hitStat(target);
          if (this.reflects(target)) continue;
          const mayBoost = boost && blackwing(c) && diff + 1400 > 0;
          for (const spend of mayBoost ? [false, true] : [false]) {
            const adjusted = diff + (spend ? 1400 : 0);
            const kill = !this.battleProtected(target) &&
              (adjusted > 0 || adjusted === 0 && attackPosition(target) && face(target));
            const damage = this.damageToOpponent(c, target, adjusted);
            if (!kill && !damage) continue;
            best = Math.max(best, damage + evaluate(a ^ (1 << i), kill ? d ^ (1 << j) : d, boost && !spend));
          }
        }
      }
      memo.set(key, best);
      return best;
    };
    return evaluate((1 << attackers.length) - 1, (1 << foes.length) - 1, kalut);
  }

  private attackTarget(c: Card, target: Card, replay = false) {
    if (!replay && !this.attackAvailable(c) || this.reflects(target)) return -1;
    const power = this.power(c, target), diff = power - hitStat(target);
    const reserve = this.hand.some(x => x.code === C.kalut && !this.m.named.active(x.code, this.s.turn));
    const baseDamage = this.damageToOpponent(c, target, diff);
    const boostedDamage = this.damageToOpponent(c, target, diff + 1400);
    const trick = reserve && blackwing(c) && !this.battleProtected(target) &&
      (diff <= 0 && diff + 1400 > 0 || baseDamage < this.s.lp[1] && boostedDamage >= this.s.lp[1]);
    const kill = this.beats(c, target) || trick;
    const damage = this.damageToOpponent(c, target, diff + (trick ? 1400 : 0));
    const shared = publicBattleAttackValue({ ...c, attack: trick ? power + 1400 : power },
      { ...target, attack: atk(target), defense: def(target) }, this.utility);
    if (shared < 0 && (kill || damage > 0)) return -1;
    if (damage >= this.s.lp[1]) return 950 + damage / 100;
    if (kill) {
      const shura = c.code === C.shura && live(c) && this.free > 0 && this.knownMain.some(x => this.shuraTarget(x));
      return 135 + shared / 3 + damage / 32 + Number(shura) * 65 - Number(trick) * 25;
    }
    if (damage > 0) return 100 + damage / 32;
    if (!face(target)) return 50 + power / 100;
    if (c.code === C.armorMaster && live(c) && this.m.count(target, WEDGE) === 0 && this.targetable(target))
      return 59 + this.removal(target, 'banish', false) / 4;
    if (diff === 0 && attackPosition(target) && !this.battleProtected(target) && this.removal(target) > this.keep(c)) return 50;
    return -1;
  }

  private attackScore(c: Card, direct = false, replay = false) {
    if (!replay && !this.attackAvailable(c)) return -1;
    const hit = !this.foes.length || direct ? atk(c) : 0;
    if (hit >= this.s.lp[1]) return 980 + hit / 100;
    if (hit > 0 && hit + 1400 >= this.s.lp[1] && blackwing(c) &&
        this.hand.some(x => x.code === C.kalut && !this.m.named.active(x.code, this.s.turn))) return 970 + hit / 100;
    const removal = Math.max(-1, ...this.foes.map(target => this.attackTarget(c, target, replay)));
    return Math.max(hit > 0 ? 118 + hit / 35 : -1, removal);
  }

  private kalutScore() {
    const a = this.attacker, d = this.defender;
    if (this.s.phase !== DAMAGE || !a || this.chains.some(e => e.card === C.kalut && e.owner === 0 && !e.resolved && !e.disabled))
      return -1;
    const ours = a.controller === 0 ? a : d, enemy = a.controller === 1 ? a : d;
    if (!ours || !blackwing(ours) || !attackPosition(ours)) return -1;
    if (enemy && this.reflects(enemy)) return -1;
    const current = enemy ? this.power(ours, enemy) - hitStat(enemy) : atk(ours);
    const boosted = current + 1400;
    const dealsDamage = a.controller === 0 && (!enemy || this.damageToOpponent(ours, enemy, boosted) > 0);
    if (dealsDamage && current < this.s.lp[1] && boosted >= this.s.lp[1]) return 950;
    if (!enemy) return -1;
    const win = current <= 0 && boosted > 0 && !this.battleProtected(enemy) && (a.controller === 0 || attackPosition(enemy));
    const saves = current <= 0 && boosted > (a.controller === 0 && !attackPosition(enemy) ? -1 : 0) &&
      !this.battleProtected(ours) && (a.controller === 1 || attackPosition(enemy));
    const preventsLethal = current < 0 && -current >= this.s.lp[0] && -(current + 1400) < this.s.lp[0] &&
      !this.battleProtected(ours) && (a.controller === 0 || attackPosition(ours));
    const shura = a.controller === 0 && ours.code === C.shura && live(ours) && this.free > 0 &&
      this.knownMain.some(c => this.shuraTarget(c));
    return preventsLethal || win && (shura || this.removal(enemy, 'banish', false) >= 65) ||
      saves && (synchro(ours) || ours.code === C.shura) ? 290 : -1;
  }

  private siroccoLine(): Card | undefined {
    if (!this.canBattle || this.s.phase !== MAIN1) return;
    const attackers = this.board.filter(c => blackwing(c) && this.attackAvailable(c));
    const total = [...this.board, ...this.foes.filter(face)].filter(blackwing).reduce((n, c) => n + atk(c), 0);
    const baseline = this.battleDamage(this.board, this.foes, false);
    if (baseline >= this.s.lp[1]) return;
    const candidates = ranked(attackers, c => {
      const boost = total - atk(c);
      if (boost <= 0 || !this.targetable(c)) return -1;
      const solo = this.battleDamage([{ ...c, attack: total }], this.foes, false);
      if (solo >= this.s.lp[1]) return 1000 + solo / 50;
      if (!this.foes.length) return -1;
      const breakthroughs = this.foes.filter(t => face(t) && this.beats(c, t, boost) &&
        !this.board.some(x => this.attackAvailable(x) && this.beats(x, t) && !(c.code === C.shura && x.code !== C.shura)));
      if (!breakthroughs.length || solo < baseline) return -1;
      const trigger = c.code === C.shura && this.free > 0 && this.knownMain.some(x => this.shuraTarget(x));
      return Math.max(...breakthroughs.map(t => this.removal(t, 'banish', false))) + Number(trigger) * 36 + solo / 60;
    });
    return candidates[0]?.score > 0 ? candidates[0].item : undefined;
  }

  private galeTarget(c: Card) {
    return ranked(this.foes.filter(x => face(x) && this.targetable(x)), target => {
      const half = { ...target, attack: Math.floor(atk(target) / 2), defense: Math.floor(def(target) / 2) };
      const unlocks = this.board.some(x => this.attackAvailable(x) && this.beats(x, half) && !this.beats(x, target));
      const hard = this.battleProtected(target) ? 0 : Number(unlocks) * 105;
      return hard + hitStat(target) / 25 + this.removal(target, 'banish', false) / 3 -
        Number(this.m.used.has(`${C.gale}:target:${slot(target)}`)) * 120 + Number(this.beats(c, half)) * 10;
    })[0];
  }

  private shuraTarget(c: Card) {
    return blackwing(c) && atk(c) <= 1500 && !unrevivable.has(c.code);
  }

  private revival(c: Card, maxLevel = Infinity) {
    return (blackwing(c) || c.code === C.dragon) && level(c) <= maxLevel && !unrevivable.has(c.code) &&
      (!synchro(c) || this.m.proper.has(slot(c)));
  }

  private revivalValue(c: Card, source: number) {
    const material = { ...c, location: MZ, sequence: -c.code, position: 4 };
    const extra = this.knownExtra;
    const fields = this.board.some(x => x.code === source && x.location === MZ) || source === C.featherWhirlwind ?
      this.board : [...this.board, projected(source)];
    if (source === C.featherWhirlwind && this.own) {
      const dragon = fields.find(x => x.code === C.dragon && level(x) === 8 && !tuner(x));
      if (dragon && this.extraAvailable(C.fullArmor) && this.dragonTenPair([dragon, material]) &&
          (!this.drawCost(c.location) || !has(fields, C.fullArmor))) return 410 + Number(c.code === C.vata) * 10;
      const borea = fields.find(x => x.code === C.boreastorm);
      if (c.code === C.vata && borea && (level(borea) === 2 || this.boreastormMillsTwo()) &&
          this.extraAvailable(C.fullArmor) && this.vataMakesDragon(c)) return 395;
    }
    const line = extra.some(x => this.synchroGroups(x.code, [...fields, material]).some(group => group.includes(material)));
    const battle = this.own && this.canBattle && source === C.shura &&
      this.foes.some(t => this.beats(c, t));
    return this.body(c.code) / 3 + atk(c) / 75 + Number(line) * 110 + Number(battle) * 20 +
      Number(c.code === C.gale && source !== C.shura) * 24 +
      Number(c.code === C.gale && source === C.shura && ![...fields].some(tuner)) * 42 +
      Number(source === C.shura && c.code === C.kalut && this.foes.length <= 1 && this.canBattle) * 19;
  }

  private normalSource() {
    if (this.m.lastNormal) return this.at(this.m.lastNormal as PublicTarget) ?? this.m.lastNormal;
    const intent = this.m.procedure;
    if (intent?.label === L.normal) return this.board.find(c => c.code === intent.card.code) ?? intent.card;
    const birds = this.board.filter(c => blackwing(c) && !this.m.knownSpecial.has(slot(c)));
    return birds.length === 1 ? birds[0] : undefined;
  }

  private searchValue(c: Card, source?: number) {
    if (c.location !== DECK || c.controller !== 0) return -1000;
    if (source === C.sudri) {
      if (!sudriTargets.has(c.code)) return -1000;
      const whirlwindLive = this.backrow.some(x => x.code === C.whirlwind && face(x) && live(x)) && !this.m.searchLock;
      const needsFeather = !has(this.hand, C.shamal) && !has(this.backrow, C.featherWhirlwind) &&
        has(this.knownMain, C.featherWhirlwind);
      if (c.code === C.twinShadow && !has(this.hand, C.twinShadow) && !has(this.backrow, C.twinShadow) &&
          this.drawCost(EXTRA) && this.projectedShadowPlan()) return 290;
      if (c.code === C.shamal && needsFeather && (whirlwindLive || has(this.hand, C.vata))) return 268;
      if (c.code === C.vata && !has(this.hand, C.vata) && !this.m.vataJumped &&
          has(this.knownExtra, C.dragon) && this.vataFuel()) return 255;
      if (c.code === C.shamal && needsFeather) return 235;
      if (c.code === C.chinook && !has(this.hand, C.chinook)) return 205;
      if (c.code === C.auster && this.banished.some(x => this.revival(x, 4))) return 195;
      if (c.code === C.twinShadow && this.shadowPlan()) return 192;
      return 110 - Number(has(this.hand, c.code)) * 34;
    }
    if (!blackwing(c)) return -1000;
    const normal = this.normalSource();
    if (normal && atk(c) >= atk(normal)) return -1000;
    const duplicate = has(this.hand, c.code), fourInGrave = this.grave.some(x => this.revival(x, 4) && level(x) === 4 && !tuner(x));
    const current = [...this.board, ...this.hand.filter(x => this.canExtend(x)).slice(0, Math.max(0, this.free))];
    const next = { ...c, location: MZ, position: 1, sequence: -c.code };
    const extra = this.knownExtra.filter(x => synchro(x) && this.extraAllowed(x));
    const line = this.canExtend(c) && extra.some(x => this.synchroGroups(x.code, [...current, next]).some(g => g.includes(next)));
    const readySevenEight = extra.some(x => [7, 8].includes(level(x)) && this.synchroGroups(x.code, current).length > 0);
    const noExtension = !this.hand.some(x => this.canExtend(x));
    if (c.code === C.sudri && !duplicate && this.knownMain.some(x => sudriTargets.has(x.code))) {
      if (normal?.code === C.simoon) return 310;
      return 165 + Number(noExtension) * 28;
    }
    if (c.code === C.gale && !duplicate && this.canExtend(c))
      return 199 + Number(line) * 36 + Number(this.foes.some(x => face(x) && this.targetable(x))) * 39 +
        Number(has(this.hand, C.bora)) * 18 - Number(readySevenEight && !this.foes.length) * 38;
    if (c.code === C.bora && this.canExtend(c)) return 169 + Number(line) * 37 + Number(noExtension) * 62 - Number(duplicate) * 38;
    if (c.code === C.kris && this.canExtend(c)) return 173 + Number(line) * 37 + Number(noExtension) * 47 - Number(duplicate) * 64;
    if (c.code === C.vata && this.canExtend(c)) return 184 + Number(line) * 28 +
      Number(has(this.knownExtra, C.dragon) && this.vataFuel()) * 78 - Number(duplicate) * 94;
    if (c.code === C.kalut) return 157 + Number(this.foes.length > 0 || readySevenEight) * 22 - Number(duplicate) * 45;
    if (c.code === C.blizzard) return 129 + Number(fourInGrave) * 58 - Number(duplicate) * 50;
    if (c.code === C.auster) return 135 + Number(this.banished.some(x => this.revival(x, 4))) * 76 - Number(duplicate) * 45;
    if (c.code === C.shura) return 135 - Number(duplicate) * 45;
    if (c.code === C.chinook) return 153 + Number(this.board.some(x => synchro(x) && attribute(x) === DARK)) * 34 - Number(duplicate) * 62;
    if (c.code === C.shamal && has(this.knownMain, C.featherWhirlwind))
      return 172 + Number(!has(this.backrow, C.featherWhirlwind) && !noExtension) * 46 - Number(duplicate) * 58;
    return 80 + atk(c) / 45 - Number(duplicate) * 38;
  }

  private canExtend(c: Card, board = this.board) {
    return extenders.has(c.code) && this.free > 0 && board.some(x => c.code !== x.code && blackwing(x)) &&
      !(c.code === C.kris && this.m.krisJumped || c.code === C.vata && this.m.vataJumped);
  }

  private extraAllowed(c: Card) {
    return (!this.m.darkLocked || attribute(c) === DARK) && (!this.m.synchroLocked || synchro(c));
  }

  private extraAvailable(code: number) {
    return has(this.knownExtra, code) && this.extraAllowed(projected(code, EXTRA));
  }

  private synchroGroups(code: number, board: readonly Card[]) {
    const boss = projected(code);
    if (!synchro(boss) || !this.extraAllowed(boss)) return [];
    const candidates = board.filter(c => face(c) && level(c) > 0 && level(c) < level(boss));
    return groups(candidates, code === C.silverwind ? 3 : 2, candidates.length).filter(group => {
      if (group.reduce((sum, c) => sum + level(c), 0) !== level(boss)) return false;
      const tuners = group.filter(tuner);
      if (code === C.chaosAngel) {
        if (tuners.length === 1) return group.every(c => c === tuners[0] || attribute(c) === DARK || attribute(c) === 16);
        return tuners.length === 0 && group.every(c => attribute(c) === DARK || attribute(c) === 16);
      }
      return tuners.length === 1 &&
        (!blackwingTunerRequired.has(code) || blackwing(tuners[0])) &&
        (code !== C.boreastorm || attribute(tuners[0]) === DARK) &&
        (code !== C.disPater || group.every(c => c === tuners[0] || race(c) === 8192)) &&
        (code !== C.assaultDragon || synchro(tuners[0]));
    });
  }

  private vataFuel(required = 6) {
    const sums = new Set([0]);
    for (const c of this.knownMain.filter(x => blackwing(x) && !tuner(x))) {
      for (const n of [...sums]) if (level(c) > 0 && n + level(c) <= required) sums.add(n + level(c));
    }
    return required > 0 && sums.has(required);
  }

  private vataMills(required: number) {
    const pool = this.knownMain.filter(c => blackwing(c) && !tuner(c) && level(c) > 0 && level(c) <= required);
    const lines = new Map<string, Card[]>();
    const walk = (start: number, remaining: number, selected: Card[]) => {
      if (!remaining) {
        lines.set(selected.map(c => c.code).sort().join(':'), selected);
        return;
      }
      for (let index = start; index < pool.length; index++) {
        const c = pool[index];
        if (level(c) <= remaining) walk(index + 1, remaining - level(c), [...selected, c]);
      }
    };
    walk(0, required, []);
    return ranked([...lines.values()], line => line.reduce((score, c) => score +
      (c.code === C.zephyros && !this.m.zephyrosSpent ? 80 : c.code === C.chinook ? 30 : 10), 0))
      .slice(0, 4).map(x => x.item);
  }

  private vataMakesDragon(c: Card) {
    return live(c) && !this.used(c, 1) && !this.m.usedNonDarkExtra &&
      this.extraAvailable(C.dragon) && this.vataFuel(8 - level(c));
  }

  private dragonTenPair(board: readonly Card[]) {
    return board.length === 2 && board.some(c => c.code === C.dragon && face(c) && level(c) === 8 && !tuner(c)) &&
      board.some(c => face(c) && blackwing(c) && tuner(c) && level(c) === 2);
  }

  private featherAvailable() {
    return this.backrow.some(c => c.code === C.featherWhirlwind && face(c) && live(c) &&
      !this.m.featherRevived.has(slot(c)));
  }

  private boreastormMillsTwo() {
    return (!this.m.used.has(`${C.boreastorm}:0`) ||
      this.chains.some(e => e.owner === 0 && e.card === C.boreastorm && e.effect === 0 && !e.resolved && !e.disabled)) &&
      this.knownMain.some(c => blackwing(c) && level(c) === 2);
  }

  private projectedShadowPlan() {
    if (this.shadowPlan()) return true;
    return this.knownExtra.some(c => synchro(c) && this.extraAllowed(c) &&
      this.synchroGroups(c.code, this.board).some(materials =>
        materials.every(x => x.code !== C.fullArmor || !live(x)) &&
        !!this.shadowPlan(materials, c.code)));
  }

  private shadowPlan(materials: readonly Card[] = [], spent?: number): Plan | undefined {
    if (this.free <= 0 && !materials.length) return;
    const available = [...this.grave, ...this.banished, ...materials.map(c => ({ ...c, location: GY }))].filter(c => blackwing(c) && level(c) > 0);
    const remaining = [...this.knownExtra];
    const index = remaining.findIndex(c => c.code === spent);
    if (index >= 0) remaining.splice(index, 1);
    const lines = remaining.filter(c => this.extraAllowed(c) && (blackwing(c) && synchro(c) || c.code === C.dragon))
      .flatMap(c => groups(available, 2, 2).filter(g => tuner(g[0]) !== tuner(g[1]) &&
        level(g[0]) + level(g[1]) === level(c)).map(materials => {
        const interactive = c.code === C.fullArmor || c.code === C.silverwind || c.code === C.nothung;
        const score = this.body(c.code) + Number(interactive) * 27 -
          materials.reduce((n, x) => n + this.recycleCost(x), 0) / 3;
        return { code: c.code, materials, score };
      }));
    return ranked(lines, line => line.score)[0]?.item;
  }

  private recycleCost(c: Card) {
    return 25 + Number(c.location === GY && this.hand.some(x => x.code === C.blizzard) && this.revival(c, 4)) * 44 +
      Number(c.code === C.shamal || c.code === C.zephyros && !this.m.zephyrosSpent) * 32 +
      Number(c.location === BANISHED && has(this.hand, C.auster) && this.revival(c, 4)) * 28;
  }

  private silverTargets(c: Card) {
    return this.foes.filter(t => face(t) && !(type(t) & LINK) && def(t) < atk(c) && this.removal(t) > 0);
  }

  private silverScore(c: Card) {
    const targets = ranked(this.silverTargets(c), t => this.removal(t)).slice(0, 2);
    if (!targets.length || this.own && this.s.phase >= MAIN2 && this.s.phase !== END) return -1;
    const damage = this.canBattle ? this.battleDamage() : 0;
    if (this.own && damage >= this.s.lp[1]) return -1;
    const canClear = targets.every(({ item }) => this.board.some(x => this.attackAvailable(x) && this.beats(x, item)));
    if (this.canBattle && (damage >= 2400 || canClear && damage >= 900)) return -1;
    return 235 + targets.reduce((v, x) => v + x.score / 4, 0) - damage / 35;
  }

  private wiseMaterials(board: Card[]) {
    if (this.m.synchroLocked) return;
    const recruits = this.knownMain.filter(c => attribute(c) === DARK && race(c) === WINGED_BEAST &&
      level(c) === 4 && !unrevivable.has(c.code));
    if (!recruits.length) return;
    return planLinkMaterials(board, { rating: 2, min: 2, max: 2,
      eligible: x => face(x) && attribute(x) === DARK && race(x) === WINGED_BEAST && !this.m.linkRestricted.has(slot(x)),
      group: group => {
        if (!hasLinkSummonZone([...board, ...this.foes], group)) return false;
        if (!group.some(x => x.code === C.fullArmor && live(x))) return true;
        if (this.canBattle && this.battleDamage(board) >= this.s.lp[1]) return false;
        const remaining = board.filter(c => !group.some(x => same(c, x)));
        const armor = this.extraAvailable(C.fullArmor);
        const disPater = this.extraAvailable(C.disPater) && [...this.banished, ...this.zone(1, BANISHED)].some(face);
        return remaining.some(body => face(body) && level(body) === 6 && recruits.some(recruit => {
          if (tuner(body) === tuner(recruit)) return false;
          const [tuningMonster, partner] = tuner(body) ? [body, recruit] : [recruit, body];
          return armor && blackwing(tuningMonster) || disPater && race(partner) === DRAGON;
        }));
      },
    }, x => -this.keep(x));
  }

  private openMainZone(field: readonly Card[]) {
    return [0, 1, 2, 3, 4].find(sequence => !field.some(c => c.sequence === sequence));
  }

  private openingFieldValue(field: readonly Card[]) {
    return field.reduce((score, c) =>
      score + (!face(c) ? 0 : synchro(c) ? this.body(c.code) : c.code === C.wiseStrix ? 60 : 0), 0);
  }

  private openingEndboard(start: OpeningBoard, jumps: readonly Card[], summonsLeft = start.featherReady ? 4 : 3): number {
    // A hand summon is only productive if the projected board consumes it.
    // Count the remaining Extra Deck bodies so exchanges into a single weaker
    // body and interchangeable copies of an existing material earn no gain.
    let best = jumps.some(c => start.field.includes(c)) ? -Infinity : this.openingFieldValue(start.field);
    if (!summonsLeft) return best;

    const advance = (code: number, materials: Card[], mode: 'summon' | 'vata' | 'banish' = 'summon', mills: Card[] = []) => {
      const field = start.field.filter(c => !materials.includes(c));
      const zone = this.openMainZone(field);
      if (zone === undefined && code !== C.wiseStrix) return;
      const body = { ...projected(code), sequence: zone ?? 5 };
      const index = start.extra.indexOf(code);
      const extra = start.extra.filter((_, i) => i !== index);
      const grave = mode === 'banish' ? start.grave.filter(c => !materials.includes(c)) :
        [...start.grave, ...[...materials, ...mills].map(c => ({ ...c, location: GY }))];
      // A forecast for Boreastorm can use an observed legal mill to change level.
      const canMill = code === C.boreastorm && !start.boreastormSpent;
      const levels = canMill ?
        new Set([level(body), ...this.knownMain.filter(blackwing).map(level)]) : [level(body)];
      for (const lv of levels) {
        const next = { field: [...field, { ...body, level: lv }], grave, extra,
          darkOnly: start.darkOnly || mode === 'vata', vataSpent: start.vataSpent || mode === 'vata',
          boreastormSpent: start.boreastormSpent || canMill && lv !== level(body),
          nonDarkExtra: start.nonDarkExtra || attribute(body) !== DARK, featherReady: start.featherReady };
        best = Math.max(best, this.openingEndboard(next, jumps, summonsLeft - 1));
        if (next.featherReady && synchro(body) && attribute(body) === DARK && extra.includes(C.fullArmor)) {
          const reviveZone = this.openMainZone(next.field);
          const targets = grave.filter(c => blackwing(c) && this.revival(c) && atk(c) < atk(body));
          for (const target of targets.filter((c, i) => targets.findIndex(x => x.code === c.code) === i)) {
            if (reviveZone === undefined) break;
            const revived = { ...projected(target.code), sequence: reviveZone, position: 4 };
            best = Math.max(best, this.openingEndboard({ ...next, field: [...next.field, revived],
              grave: grave.filter(c => c !== target), featherReady: false }, jumps, summonsLeft - 1));
          }
        }
      }
    };

    const board = start.field.filter(face);
    for (const code of new Set(start.extra)) {
      if (start.darkOnly && attribute(projected(code)) !== DARK || !this.extraAllowed(projected(code))) continue;
      for (const materials of this.synchroGroups(code, board)) advance(code, materials);
      if (code === C.wiseStrix) {
        const materials = this.wiseMaterials(start.field);
        if (materials) advance(code, materials);
      }
      if (code === C.assaultDragon) {
        for (const pair of this.assaultPairs(board, start.grave, start.field)) advance(code, pair, 'banish');
      }
      if (code === C.dragon && !start.vataSpent && !start.nonDarkExtra) {
        const vata = board.find(c => c.code === C.vata && live(c) && !this.used(c, 1) && this.vataFuel(8 - level(c)));
        if (vata)
          for (const mills of this.vataMills(8 - level(vata))) advance(code, [vata], 'vata', mills);
      }
    }
    const zephyros = !this.m.zephyrosSpent && start.grave.find(c => c.code === C.zephyros);
    const zone = this.openMainZone(start.field);
    const bounce = this.backrow.find(c => c.code !== C.featherWhirlwind && face(c) && this.bounceCost(c) > 62) ??
      this.backrow.find(c => face(c) && this.bounceCost(c) > 62);
    if (zephyros && zone !== undefined && bounce && this.s.lp[0] > 400) {
      best = Math.max(best, this.openingEndboard({ ...start, featherReady: start.featherReady && bounce.code !== C.featherWhirlwind,
        field: [...start.field, { ...projected(C.zephyros), sequence: zone }],
        grave: start.grave.filter(c => c !== zephyros) }, jumps, summonsLeft - 1));
    }
    return best;
  }

  private openingJumpGain(card: Card) {
    const start: OpeningBoard = { field: this.field, grave: this.grave, extra: this.knownExtra.map(c => c.code),
      darkOnly: this.m.darkLocked, vataSpent: this.m.used.has(`${C.vata}:1`),
      boreastormSpent: this.m.used.has(`${C.boreastorm}:0`), nonDarkExtra: this.m.usedNonDarkExtra,
      featherReady: this.featherAvailable() };
    const baseline = this.openingBaseline ??= this.openingEndboard(start, []);
    const search = (field: Card[], jumps: Card[], next: Card, reserve: Card[]): number => {
      const zone = this.openMainZone(field);
      if (zone === undefined) return -Infinity;
      const body = { ...next, location: MZ, position: 1, sequence: zone };
      const after = [...field, body], spent = [...jumps, body];
      const holdCost = spent.reduce((sum, c) => sum + (c.code === C.gale ? 18 : 14), 0);
      let best = this.openingEndboard({ ...start, field: after }, spent) - baseline - holdCost;
      if (spent.length >= 3) return best;
      const seen = new Set<number>();
      for (const c of reserve) {
        if (seen.has(c.code) || !this.canExtend(c, after.filter(face)) ||
            (c.code === C.kris || c.code === C.vata) && has(spent, c.code)) continue;
        seen.add(c.code);
        best = Math.max(best, search(after, spent, c, reserve.filter(x => !same(x, c))));
      }
      return best;
    };
    return search(start.field, [], card, this.hand.filter(c => extenders.has(c.code) && !same(c, card)));
  }

  private summonPlan(c: Card): Plan | undefined {
    const opening = this.own && this.s.turn === 1 && this.s.phase === MAIN1;
    if (c.location === HAND && this.canExtend(c)) {
      if (this.drawCost(HAND) && this.board.length &&
          !(this.canBattle && this.battleDamage([...this.board, { ...c, location: MZ, position: 1, sequence: -c.code }]) >= this.s.lp[1] &&
            this.battleDamage() < this.s.lp[1])) return;
      if (opening) {
        const gain = this.openingJumpGain(c);
        return gain > 0 ? { code: c.code, materials: [], score: 435 + Math.min(gain, 140) } : undefined;
      }
      const withBody = [...this.board, { ...c, location: MZ, position: 1, sequence: -c.code }];
      const makesSynchro = this.knownExtra.some(x => this.synchroGroups(x.code, withBody).some(g => g.includes(withBody.at(-1)!)));
      return { code: c.code, materials: [], score: 435 + Number(makesSynchro) * 27 +
        (c.code === C.gale && this.foes.some(t => face(t) && this.targetable(t)) ? 55 : c.code === C.vata && this.extraAvailable(C.dragon) ? 38 : 0) +
        (c.code === C.kris ? 14 : 0) };
    }
    if (c.location !== EXTRA || !this.extraAllowed(c)) return;
    const taxed = this.drawCost(EXTRA) > 0;
    const all = this.synchroGroups(c.code, this.board);
    if (c.code === C.wiseStrix) {
      if (taxed) return;
      const materials = this.wiseMaterials(this.field);
      return materials && { code: c.code, materials, score: 210 };
    }
    const alternative = c.code === C.assaultDragon ? this.assaultPlan(taxed) : undefined;
    // The idle command lists the inherent procedure by card and may ask
    // which procedure to use afterwards. Keep the selected group with it.
    const damageBefore = this.canBattle ? this.battleDamage() : 0;
    const result = ranked(all, materials => {
      const dragonFinish = c.code === C.fullArmor && this.dragonTenPair(materials);
      // Maxx "C" still stops elective development. Already committed bodies
      // can finish a single durable terminal instead of ending exposed.

      const remaining = this.board.filter(x => !materials.some(y => same(x, y)));
      const boss = { ...projected(c.code), attack: atk(c), defense: def(c) };
      const after = [...remaining, boss];
      const damageAfter = this.canBattle ? this.battleDamage(after) : 0;
      if (taxed && (!dragonFinish || has(this.board, C.fullArmor) || this.drawCost(EXTRA) > 1) && damageAfter < this.s.lp[1] &&
          !((has(this.hand, C.twinShadow) || has(this.backrow, C.twinShadow)) &&
            !this.shadowPlan() && this.shadowPlan(materials, c.code))) return -1;
      const shura = materials.some(x => x.code === C.shura && live(x) && this.attackAvailable(x) &&
        this.knownMain.some(t => this.shuraTarget(t)) && this.foes.some(t => this.attackTarget(x, t) >= 160));
      const silver = c.code === C.silverwind ? this.silverTargets(boss) : [];
      if (this.canBattle && (damageBefore >= this.s.lp[1] || this.foes.length === 0 && damageBefore > damageAfter + 450 ||
          shura && damageAfter < this.s.lp[1]) && !(silver.length >= 2 && damageBefore < 1500 && !shura)) return -1;
      if (!opening && alternative && remaining.length < 2) return -1;
      let score = 245 + this.body(c.code) - materials.reduce((n, x) => n + this.keep(x), 0) / 2;
      if (c.code === C.armorMaster) score += 28 + Number(materials.length === 2 && materials.some(x => x.code === C.gale)) * 29;
      if (c.code === C.armedWing) score += 18 + Number(this.canBattle && this.foes.some(t => !attackPosition(t))) * 41;
      if (c.code === C.gram && this.hand.some(x => blackwing(x) && !tuner(x) && level(x) <= 4 && !unrevivable.has(x.code))) score += 46;
      if (c.code === C.silverwind) score += silver.length >= 2 && damageAfter < 2200 && this.s.phase === MAIN1 ? 100 : -34;
      if (c.code === C.raikiri && remaining.some(blackwing) && [...this.foes, ...this.enemyBackrow].some(t => this.removal(t) >= 65)) score += 90;
      if (c.code === C.nothung) score += 45 + Number(this.hand.some(blackwing)) * 30 + Number(this.s.lp[1] <= 800) * 480;
      if (c.code === C.boreastorm) {
        score += this.boreaLine(boss, remaining) ? 77 : 12;
        if (this.boreastormMillsTwo() && this.boreastormTenLine(remaining, materials))
          score = Math.max(score, 535 + Number(this.extraAvailable(C.assaultDragon)) * 25);
      }
      if (c.code === C.fullArmor || c.code === C.baronne) score += 55;
      if (c.code === C.disPater) {
        const hasBanished = this.banished.length > 0 || this.zone(1, BANISHED).some(face);
        score += hasBanished ? 78 : 28;
      }
      if (c.code === C.chaosAngel) {
        const banishThreat = [...this.foes, ...this.enemyBackrow].some(t => this.removal(t, 'banish') >= 65);
        score += banishThreat ? 88 : (opening ? -15 : 12);
      }
      if (dragonFinish && opening) score += 32;
      if (damageAfter >= this.s.lp[1]) score += 460;
      else if (damageAfter > damageBefore) score += Math.min(100, (damageAfter - damageBefore) / 28);
      if (materials.some(x => x.code === C.gale && live(x) && !this.used(x, 0, true) &&
          this.foes.some(t => face(t) && this.targetable(t)) && this.p.choices?.some(o => activate(o.label) && o.card && same(o.card, x))))
        score = Math.min(score, 480);
      return score;
    })[0];
    if (!result || result.score <= 0) return alternative;
    if (alternative && opening) {
      const preserves = (materials: Card[]) =>
        this.openingFieldValue(this.board.filter(c => !materials.some(x => same(x, c))));
      const gain = preserves(result.item) - preserves(alternative.materials);
      if (gain > 0) return { code: c.code, materials: result.item, score: Math.max(result.score, alternative.score) };
      if (gain < 0) return alternative;
    }
    return !alternative || alternative.score < result.score ?
      { code: c.code, materials: result.item, score: result.score } : alternative;
  }

  private assaultPairs(board: Card[], grave: Card[], field: Card[]) {
    return groups([...board, ...grave].filter(x => x.code === C.dragon || synchro(x) && tuner(x)), 2, 2)
      .filter(g => g.some(x => x.code === C.dragon) && g.some(x => synchro(x) && tuner(x)) &&
        this.openMainZone(field.filter(c => !g.includes(c))) !== undefined);
  }

  private assaultPlan(taxed: boolean): Plan | undefined {
    if (taxed && (!this.own || has(this.board, C.assaultDragon))) return;
    const pairs = this.assaultPairs(this.board, this.grave, this.field)
      .filter(g => !taxed || g.every(c => c.location === GY));
    const best = ranked(pairs, g => g.reduce((n, x) => n + (x.location === GY ? 85 : 45 - this.keep(x) / 2), 0))[0];
    if (!best) return;
    const damageBefore = this.canBattle ? this.battleDamage() : 0;
    if (damageBefore >= this.s.lp[1]) return;
    return { code: C.assaultDragon, materials: best.item, score: 310 + best.score, procedure: 'banish' };
  }

  private boreaLine(c: Card, board: readonly Card[]) {
    return this.knownMain.some(x => blackwing(x) && level(x) > 0 && this.knownExtra.some(target =>
      target.code !== C.boreastorm && this.synchroGroups(target.code, [...board, { ...c, level: level(x) }])
        .some(g => g.some(m => same(m, c)))));
  }

  private boreastormTenLine(board: readonly Card[], materials: readonly Card[] = []) {
    if (!this.extraAvailable(C.fullArmor)) return false;
    if (board.some(c => c.code === C.dragon && face(c) && level(c) === 8 && !tuner(c))) return true;
    if (board.some(c => c.code === C.vata && this.vataMakesDragon(c))) return true;
    const retained = this.field.filter(c => !face(c)).concat(board);
    return this.featherAvailable() && retained.length < 4 &&
      [...materials, ...this.grave, ...this.banished].some(c => c.code === C.vata && this.vataMakesDragon(c));
  }

  private sudriTribute(c: Card) {
    if (this.m.usedNonSynchroExtra || this.s.lp[0] <= 700 && !has(this.board, C.dragon)) return;
    const token = { ...projected(C.token), type: 33 | TOKEN | TUNER };
    const possible = ranked(this.field, body => {
      const after = [...this.board.filter(x => !same(x, body)), token];
      const routes = this.knownExtra.filter(target => this.synchroGroups(target.code, after).some(g => g.includes(token)));
      return routes.length ? Math.max(...routes.map(t => this.body(t.code))) - this.keep(body) +
        Number(body.code !== c.code && !tuner(body)) * 10 + Number(!face(body) || !live(body)) * 15 : -1;
    });
    return possible[0]?.score > 0 ? possible[0].item : undefined;
  }

  private bounceCost(c: Card) {
    if (c.code === C.whirlwind && c.location === SZ && face(c))
      return 180 + Number(this.p.choices?.some(x => x.label === L.normal) ?? false) * 48;
    if (c.code === C.featherWhirlwind && c.location === SZ && this.used(c, 0, true)) return 162;
    if (c.location === MZ && extenders.has(c.code) && this.canExtend(c, this.board.filter(x => !same(x, c))))
      return 120 - this.keep(c) / 3;
    return this.chainThreatens(c) ? 130 : 45 - this.keep(c);
  }

  private handCost(c: Card) {
    return 130 - this.keep(c) - Number(this.canExtend(c)) * 40 -
      Number(c.code === C.sudri || c.code === C.gale || c.code === C.vata && this.extraAvailable(C.dragon)) * 44 +
      Number(c.code === C.sirocco && this.board.length > 0 || c.code === C.zephyros && c.location === GY) * 26 +
      Number(this.hand.filter(x => x.code === c.code).length > 1) * 37;
  }

  private normalScore(c: Card) {
    if (!blackwing(c)) return -1;
    if (this.canBattle && !this.foes.length && atk(c) >= this.s.lp[1] && level(c) <= 4) return 880;
    if (c.code === C.sudri && this.knownMain.some(x => sudriTargets.has(x.code)) && !this.m.searchLock) return 405;
    const revival = c.code === C.blizzard ? this.grave : c.code === C.auster ? this.banished : undefined;
    if (revival?.some(x => this.revival(x, 4) && !tuner(x)) && this.free >= 2) return 417;
    if (level(c) > 4 && !(c.code === C.sirocco && this.foes.length && !this.field.length)) {
      // Simoon's free summon is handled inside its activation.
      return -1;
    }
    const starters = this.hand.filter(x => x.code !== c.code && blackwing(x) && ![C.kalut, C.chinook].includes(x.code as never));
    const seed = this.board.filter(blackwing).length === 0;
    const activateWhirlwind = this.backrow.some(x => x.code === C.whirlwind && face(x) && live(x));
    const search = activateWhirlwind && !this.m.searchLock && this.knownMain.some(x => blackwing(x) && atk(x) < atk(c));
    if (c.code === C.kalut || c.code === C.chinook) {
      if (starters.length || !seed || c.code === C.chinook && !this.hand.some(x => this.canExtend(x, [c]))) return -1;
      if (!search && !this.hand.some(x => this.canExtend(x, [c])) && (this.foes.length || this.backrow.some(x => defenseTraps.has(x.code)))) return -1;
    }
    if (c.code === C.mistral && !search && !this.foes.some(t => this.beats(c, t)) &&
        !this.knownExtra.some(x => this.synchroGroups(x.code, [...this.board, projected(c.code)]).length)) return -1;
    const after = [...this.board, projected(c.code)];
    const route = this.knownExtra.some(x => this.synchroGroups(x.code, after).some(g => g.includes(after.at(-1)!)));
    const shura = c.code === C.shura && this.canBattle && this.knownMain.some(x => this.shuraTarget(x)) &&
      this.foes.some(t => this.beats(c, t) || has(this.hand, C.kalut) && this.beats(c, t, 1400));
    return 192 + atk(c) / 25 + Number(seed) * 15 + Number(search) * 51 + Number(route) * 40 + Number(shura) * 46 +
      Number(c.code === C.kris) * 11 + Number(c.code === C.gale && this.foes.some(t => face(t) && atk(t) > 1600)) * 50 -
      Number(c.code === C.kalut || c.code === C.chinook) * 43 -
      Number(!seed && this.s.phase === MAIN2 && !search && !route && !this.hand.some(x => this.canExtend(x, after))) * 104;
  }

  private wipeScore(card: Card) {
    const enemyLosses = this.foes.filter(c => this.removal(c, 'destroy', false) > 0);
    const enemy = enemyLosses.reduce((sum, c) => sum + this.removal(c, 'destroy', false), 0);
    if (enemy <= 0 && card.code !== C.assaultDragon || this.canBattle && this.battleDamage() >= this.s.lp[1]) return -1;
    const survives = (c: Card) => face(c) && live(c) && (c.code === C.fullArmor || c.code === C.kris && card.code === C.darkHole);
    const losses = this.field.filter(c => !survives(c));
    if (card.code === C.assaultDragon) {
      const spells = this.enemyBackrow.reduce((n, x) => n + Math.max(0, this.removal(x, 'destroy', false)), 0);
      const extraLoss = this.backrow.reduce((n, x) => n + this.keep(x), 0);
      const threatened = this.chainThreatens(card) || this.fieldOnlyNegated(card) ||
        this.foes.some(x => attackPosition(x) && atk(x) >= this.s.lp[0]);
      const own = losses.reduce((sum, c) => sum + (same(c, card) && threatened ? 0 : this.keep(c)), 0);
      const trade = enemy + spells - own - extraLoss;
      return trade >= 50 || threatened && trade >= -15 && enemy + spells >= 70 ? 325 + trade : -1;
    }
    const own = losses.reduce((sum, c) => sum + this.keep(c) + (synchro(c) ? this.body(c.code) * 0.65 : 0), 0);
    const trade = enemy - own;
    if (this.s.phase === MAIN2) {
      // Our attacks have already passed. Judge the next open battle instead
      // of interpreting our spent attacks as proof that every enemy is a wall.
      if (trade < 54 + own / 3 || this.incomingBattleDamage(this.foes, this.field) < this.s.lp[0] ||
          this.incomingBattleDamage(this.foes.filter(c => !enemyLosses.includes(c)), this.field.filter(survives)) >= this.s.lp[0]) return -1;
      return 615 + Math.min(90, trade / 3);
    }
    const hard = enemyLosses.some(t =>
      !this.board.some(x => this.attackAvailable(x) && this.beats(x, t)) && hitStat(t) >= 2300);
    const follow = this.hand.some(c => blackwing(c) && (level(c) <= 4 || c.code === C.sirocco));
    return trade >= 54 && (hard || enemyLosses.length >= 2 || follow && !this.field.length) ?
      615 + Math.min(90, trade / 3) : -1;
  }

  private incomingBattleDamage(foes: Card[], defenders: Card[]) {
    const attackers = foes.filter(c => face(c) && attackPosition(c) && atk(c) > 0);
    const forecast = (field: Card[], into = defenders) => this.battleDamage(field, into, false, true);
    let damage = forecast(attackers);
    if (damage < this.s.lp[0]) return damage;
    const canSet = (code: number) => this.p.choices?.some(o => o.label === L.setSpell && o.card?.code === code);
    const ready = (code: number) => !this.m.named.active(code, this.s.turn + 1) &&
      (this.backrow.some(c => c.code === code && !face(c)) || canSet(code));
    if (ready(C.mirrorForce))
      damage = Math.min(damage, forecast(attackers.filter(c => this.removal(c, 'destroy', false) <= 0)));
    if (ready(C.prison)) for (const c of attackers.filter(x => this.removal(x, 'banish') > 0))
      damage = Math.min(damage, forecast(attackers.filter(x => x !== c)));
    if (has(this.hand, C.kalut) && !this.m.named.active(C.kalut, this.s.turn + 1)) {
      for (const c of defenders.filter(x => face(x) && attackPosition(x) && blackwing(x)))
        damage = Math.min(damage, forecast(attackers, defenders.map(x => x === c ? { ...c, attack: atk(c) + 1400 } : x)));
    }
    return damage;
  }

  private mstValue(c: Card) {
    const value = this.removal(c);
    if (value <= 0) return value;
    const ongoing = Boolean(type(c) & (0x20000 | 0x40000 | 0x80000 | 0x1000000));
    const source = this.opposing;
    return value + Number(ongoing && face(c)) * 34 +
      Number(ongoing && source?.location === SZ && source.sequence === c.sequence) * 72;
  }

  private battleTrap(c: Card) {
    const attacker = this.attacker, defender = this.defender;
    if (this.own || !attacker || attacker.controller !== 1 ||
        this.chains.some(e => e.owner === 0 && defenseTraps.has(e.card) && !e.resolved && !e.disabled)) return -1;
    const damage = defender && (!attackPosition(defender) && !canPierce(attacker) || this.battleProtected(defender)) ?
      0 : atk(attacker) - (defender ? hitStat(defender) : 0);
    const risk = damage >= this.s.lp[0] || defender && atk(attacker) > hitStat(defender) && !this.battleProtected(defender);
    const destroy = this.removal(attacker, 'destroy', false);
    if (c.code === C.prison) {
      const banish = this.removal(attacker, 'banish');
      if (banish <= 0 || atk(attacker) < 1000 && !risk) return -1;
      return 225 + banish / 2 + Math.max(0, banish - destroy) + Number(Boolean(risk)) * 26;
    }
    const targets = this.foes.filter(attackPosition).map(x => Math.max(0, this.removal(x, 'destroy', false)));
    const useful = targets.filter(n => n > 0).length;
    if (!useful || destroy <= 0 && (risk || useful < 2) || !risk && atk(attacker) < 1000 && useful < 2) return -1;
    return 217 + targets.reduce((a, b) => a + b / 2, 0) + Math.max(0, useful - 1) * 23 + Number(Boolean(risk)) * 26;
  }

  private chinookCost(c: Card) {
    if (!(c.code === C.dragon || blackwing(c) && synchro(c))) return -1000;
    const copies = this.knownExtra.filter(x => x.code === c.code).length;
    const combo = this.board.some(x => synchro(x) && tuner(x)) || this.grave.some(x => tuner(x) && synchro(x));
    if (c.code === C.boreastorm && this.extraAvailable(C.assaultDragon) && has(this.grave, C.dragon) &&
        !this.grave.some(x => tuner(x) && synchro(x)) &&
        (copies > 1 || !this.synchroGroups(c.code, this.board).length)) return 250;
    if (c.code === C.dragon && this.extraAvailable(C.assaultDragon) && combo &&
        !has(this.board, C.dragon) && !has(this.grave, C.dragon) && (!has(this.hand, C.vata) || copies > 1)) return 240;
    const liveRoute = this.synchroGroups(c.code, this.board).length > 0 ||
      c.code === C.dragon && this.board.some(x => x.code === C.vata && live(x)) && this.vataFuel();
    return 150 + Number(copies > 1) * 70 - Number(liveRoute && copies <= 1) * 59 - this.body(c.code) / 3;
  }

  private fieldNegateScore(source: number) {
    const chinook = source === C.chinook;
    if (chinook && (this.m.used.has(`${C.chinook}:0`) || !this.knownExtra.some(x => this.chinookCost(x) > 0) ||
        !this.own && !this.board.some(x => synchro(x) && attribute(x) === DARK))) return -1;
    if (this.opposing) {
      const target = this.opponentSource();
      if (!target || this.negateValue(source, target) < 200 || publicProtocolProtection(this.opposing, this.utility) ||
          publicFieldEffectAlreadyNegated(this.opposing, this.utility.cards)) return -1;
      const threshold = chinook ? 62 : source === C.veiler ? 68 : 64;
      return assessPublicEffect(this.opposing, this.utility).priority >= threshold ?
        chinook ? 248 : source === C.veiler ? 206 : 190 : -1;
    }
    if (!this.own) {
      return chinook && this.attacker?.controller === 1 && this.s.phase >= 16 && this.s.phase <= DAMAGE &&
        this.negateValue(source, this.attacker) >= 100 ? 246 : -1;
    }
    if (source === C.veiler || !chinook && (this.utility.chains.length ||
        ![MAIN1, MAIN2].includes(this.s.phase))) return -1;
    return this.foes.some(t => this.negateValue(source, t) >= (chinook ? 100 : 95)) ? chinook ? 246 : 185 : -1;
  }

  private drawCost(source: number) {
    return this.m.searchLock ? 0 : summonDrawCost(this.m.drawTaxes, source);
  }

  private boreastormBanishCost(x: Card, self: Card) {
    if (x.location === GY) return this.recycleCost(x);
    return this.keep(x) + 60 + Number(synchro(x)) * 80 + Number(tuner(x)) * 45 + Number(same(x, self)) * 60;
  }

  private specialEffectSource(c: Card, effect: number, description: number, trigger: boolean) {
    switch (c.code) {
      case C.sudri: return effect === 1 ? MZ : undefined;
      case C.shura: case C.wiseStrix: return DECK;
      case C.gram: return HAND;
      case C.blizzard: case C.zephyros: return GY;
      case C.boreastorm: return effect === 1 ? GY : undefined;
      case C.auster: return effect === 0 ? BANISHED : undefined;
      case C.baronne: return effect === 2 ? GY : undefined;
      case C.disPater: return effect === DIS_PATER_REVIVE ? BANISHED : undefined;
      case C.featherWhirlwind:
        return description !== 96 && (trigger || effectIndex(c.code, description) === 0 && c.location === SZ && face(c)) ?
          GY : undefined;
      case C.vata: case C.twinShadow: return EXTRA;
      default: return undefined;
    }
  }

  private activation(c: Card, effect: number, description = 0, trigger = false): number {
    if (c.location === SZ && this.m.impermColumns.has(c.sequence ?? -1)) return -1;
    const score = this.activationBase(c, effect, description, trigger);
    if (score <= 0 || !this.m.drawTaxes.size) return score;
    const source = this.specialEffectSource(c, effect, description, trigger);
    if (source === undefined || !this.drawCost(source)) return score;
    if (c.code === C.twinShadow && !this.own && this.opposing && this.shadowPlan()?.code === C.silverwind) return score - 80;
    if (c.code === C.featherWhirlwind && !has(this.board, C.fullArmor) && this.extraAvailable(C.fullArmor) &&
        has(this.board, C.dragon) && this.grave.some(x => x.code === C.vata && this.revival(x)) &&
        !this.drawCost(EXTRA)) return score - 110;
    if (c.code === C.vata && !this.board.some(x => synchro(x) && live(x))) return score - 120;
    if (this.canBattle && source !== MZ) {
      const pool = source === EXTRA ? this.knownExtra.filter(x => c.code === C.vata ? x.code === C.dragon : x.code === this.shadowPlan()?.code) :
        source === DECK ? this.knownMain.filter(x => c.code === C.shura ? this.shuraTarget(x) :
          attribute(x) === DARK && race(x) === WINGED_BEAST && level(x) === 4 && !unrevivable.has(x.code)) :
        source === GY ? this.grave.filter(x => c.code === C.zephyros ? x.code === c.code :
          c.code === C.featherWhirlwind ? this.revival(x) && atk(x) < atk(this.m.recentSpecial ?? c) :
          this.revival(x, c.code === C.blizzard ? 4 : 9)) :
        source === HAND ? this.hand.filter(x => blackwing(x) && !tuner(x) && level(x) <= 4 && !unrevivable.has(x.code)) :
        this.banished.filter(x => this.revival(x, c.code === C.auster ? 4 : Infinity));
      // Most revival effects place the monster in defense or after combat.
      if ([C.vata, C.gram, C.zephyros, C.twinShadow, C.disPater].some(code => code === c.code) &&
          pool.some(x => this.battleDamage([...this.board.filter(y => c.code !== C.vata || !same(y, c)),
            { ...x, sequence: -x.code, location: MZ, position: 1 }]) >= this.s.lp[1]) &&
          this.battleDamage() < this.s.lp[1]) return score - 65;
    }
    return -1;
  }

  private activationBase(c: Card, effect: number, description = 0, trigger = false): number {
    if (c.controller !== 0) return -1;
    if (c.code === C.featherWhirlwind && description === 96) return this.replaceDestruction() ? 225 : -1;
    const leavesFieldCost = c.code === C.assaultDragon && c.location === MZ && effect === 1 && this.fieldOnlyNegated(c);
    if (this.m.named.active(c.code, this.s.turn) || !live(c) && !leavesFieldCost) return -1;
    const e = this.opposing;
    switch (c.code) {
      case C.whirlwind: {
        const search = trigger || effectIndex(c.code, description) === 0 && c.location === SZ && face(c);
        if (search) {
          if (this.m.searchLock) return -1;
          const normal = this.normalSource();
          return this.knownMain.some(x => blackwing(x) && (!normal || atk(x) < atk(normal))) ? 485 : -1;
        }
        return this.own && !this.m.searchLock &&
          (c.location === HAND && this.freeSpells > 0 || c.location === SZ && !face(c)) ? 560 : -1;
      }
      case C.darkHole: return this.own && [MAIN1, MAIN2].includes(this.s.phase) ? this.wipeScore(c) : -1;
      case C.mst: {
        const target = ranked(this.enemyBackrow, x => this.mstValue(x))[0];
        if (!target || target.score <= 0 || this.chains.some(x => x.owner === 0 && x.card === C.mst && !x.resolved && !x.disabled &&
            x.targets?.some(t => slot(t) === slot(target.item)))) return -1;
        if (this.own && this.s.phase === MAIN1 && (!e || target.score >= 120)) return 570 + target.score / 4;
        if (target.score >= 120 || this.chainThreatens(c) || !this.own && (this.s.phase === END || this.p.timing?.some(x => x & 0x20)))
          return 130 + target.score;
        return -1;
      }
      case C.mirrorForce: case C.prison: return this.battleTrap(c);
      case C.deltaCrow: {
        const birds = this.board.filter(blackwing).length;
        const set = this.enemyBackrow.filter(x => !face(x) && this.removal(x, 'destroy', false) > 0).length;
        if (!birds || c.location === HAND && birds !== 3 || !set) return -1;
        if (this.chains.some(x => x.owner === 0 && x.card === C.deltaCrow && !x.resolved && !x.disabled)) return -1;
        return set >= 2 || this.own && this.s.phase === MAIN1 || this.s.phase === END || this.chainThreatens(c) ? 485 + set * 25 : -1;
      }
      case C.gale: {
        const best = this.galeTarget(c);
        return this.own && !this.used(c, effect, true) && best && best.score > 57 ? 730 + best.score / 5 : -1;
      }
      case C.kalut: return this.kalutScore();
      case C.sirocco: return !this.used(c, effect, true) && this.siroccoLine() ? 405 : -1;
      case C.shura: return this.free > 0 && this.knownMain.some(x => this.shuraTarget(x)) ? 435 : -1;
      case C.blizzard: case C.auster: {
        if (c.code === C.auster && effect === 1) {
          const dragon = this.board.find(x => x.code === C.dragon && live(x));
          return dragon && this.foes.some(x => face(x) && this.targetable(x) && atk(x) > 0) && !this.used(dragon, 0, true)
            ? 382 : -1;
        }
        if (c.code === C.auster && effect === 2) return this.foes.some(x => face(x) && !this.m.count(x, WEDGE)) &&
          this.board.some(x => live(x) && [C.armorMaster, C.fullArmor].includes(x.code as never)) ? 428 : -1;
        const zone = c.code === C.blizzard ? this.grave : this.banished;
        return this.free > 0 && zone.some(x => this.revival(x, 4) && blackwing(x)) ? 430 : -1;
      }
      case C.mistral: return 140;
      case C.armorMaster: return effect === 0 ? 310 :
        this.foes.some(t => this.m.count(t, WEDGE) && hitStat(t) > 0 && live(c)) &&
        (this.canBattle || this.s.phase === MAIN1 && this.foes.some(t => this.m.count(t, WEDGE) && atk(t) > 2500)) ? 695 : -1;
      case C.gram: return this.free > 0 && this.hand.some(x => blackwing(x) && !tuner(x) && level(x) <= 4 && !unrevivable.has(x.code))
        ? 435 : -1;
      case C.silverwind: return this.silverScore(c);
      case C.dragon: return this.foes.some(t => face(t) && this.targetable(t) && atk(t) > 0) &&
        !this.used(c, effect, true) ? 670 : -1;
      case C.simoon:
        return !this.field.length && this.freeSpells > 0 && has(this.knownMain, C.whirlwind) &&
          this.hand.some(x => !same(x, c) && blackwing(x)) && !this.used(c, effect) &&
          (this.s.lp[0] > 1000 || this.extraAvailable(C.dragon) && has(this.hand, C.vata)) ? 514 : -1;
      case C.sudri:
        if (effect === 0) return !this.m.searchLock && this.knownMain.some(x => sudriTargets.has(x.code)) ? 473 : -1;
        return !this.used(c, effect) && this.sudriTribute(c) && (!this.canBattle || this.battleDamage() < this.s.lp[1]) ? 391 : -1;
      case C.shamal:
        if (effect === 0) return !has(this.backrow.filter(face), C.featherWhirlwind) && this.freeSpells > 0 &&
          has(this.knownMain, C.featherWhirlwind) && !this.used(c, effect) &&
          (c.location === HAND || !this.knownExtra.some(x => this.synchroGroups(x.code, this.board).some(g => g.some(y => same(y, c))))) ? 507 : -1;
        return !this.used(c, effect) && (this.s.lp[0] > 700 || has(this.board, C.dragon)) &&
          this.grave.some(x => blackwing(x) && !same(x, c)) ? 439 : -1;
      case C.vata:
        return this.own && c.location === MZ && this.vataMakesDragon(c) &&
          (!this.canBattle || this.battleDamage() < this.s.lp[1]) ? 475 : -1;
      case C.chinook: case C.veiler: case C.imperm: return this.fieldNegateScore(c.code);
      case C.zephyros: {
        const target = ranked([...this.board, ...this.backrow.filter(face)], x => this.bounceCost(x))[0];
        return !this.m.zephyrosSpent && this.free > 0 && target && target.score > 62 &&
          (this.s.lp[0] > 400 || has(this.board, C.dragon)) ? 438 + target.score / 8 : -1;
      }
      case C.featherWhirlwind: {
        const search = trigger || effectIndex(c.code, description) === 0 && c.location === SZ && face(c);
        if (!search) return this.own && (c.location === HAND && this.freeSpells > 0 || c.location === SZ && !face(c)) ? 528 : -1;
        const arrival = this.m.recentSpecial && this.at(this.m.recentSpecial as PublicTarget);
        return this.free > 0 && [...this.grave, ...this.banished].some(x => this.revival(x) && (!arrival || atk(x) < atk(arrival))) ? 454 : -1;
      }
      case C.twinShadow: {
        const plan = this.shadowPlan();
        const ready = !this.own && (this.s.phase === END || plan && (
          [C.fullArmor, C.silverwind, C.nothung].includes(plan.code as never) && (Boolean(this.opposing) || this.foes.length >= 1)
        ) || this.foes.length >= 2) ||
          this.own && (this.s.phase === MAIN2 || plan && [C.nothung, C.raikiri, C.fullArmor].includes(plan.code as never));
        return plan && ready && !this.used(c, effect) && (c.location !== HAND || this.board.filter(blackwing).length >= 2) ?
          310 + plan.score / 3 : -1;
      }
      case C.boreastorm: {
        if (effect === 0) return this.knownMain.some(blackwing) ? 470 : -1;
        const costs = [...this.grave, ...this.board].filter(blackwing);
        if (!costs.length) return -1;
        const cheapest = Math.min(...costs.map(x => this.boreastormBanishCost(x, c)));
        const stolen = this.defender ?? this.zone(1, GY).at(-1);
        const reward = stolen
          ? 65 + Math.max(atk(stolen), def(stolen)) / 35 +
            Number(synchro(stolen) || Boolean(type(stolen) & (0x40 | 0x800000))) * 45 +
            Math.max(0, publicGraveRemovalValue(stolen, this.utility) - 20) / 2
          : 95;
        return (this.free > 0 || costs.some(x => x.location === MZ && this.boreastormBanishCost(x, c) < reward)) &&
          reward > cheapest ? 370 : -1;
      }
      case C.nothung: return 400;
      case C.raikiri: return this.board.some(x => !same(x, c) && blackwing(x)) &&
        [...this.foes, ...this.enemyBackrow].some(x => this.removal(x) > 0) && !this.used(c, effect, true) ? 610 : -1;
      case C.fullArmor: {
        const marked = this.foes.filter(x => face(x) && this.m.count(x, WEDGE) && this.targetable(x));
        return effect === 0 ? this.free > 0 && marked.length ? 660 : -1 :
          marked.reduce((n, x) => n + Math.max(0, this.removal(x, 'destroy', false)), 0) >
            this.board.reduce((n, x) => n + (this.m.count(x, WEDGE) && x.code !== C.fullArmor ? this.keep(x) : 0), 0) ? 446 : -1;
      }
      case C.assaultDragon:
        return !this.own && (this.m.count(c, FEATHER) >= 4 || this.m.count(c, FEATHER) === 0) ? this.wipeScore(c) : -1;
      case C.baronne: {
        if (effect === 0) return [...this.foes, ...this.enemyBackrow].some(x => this.removal(x) > 0) && !this.used(c, 0, true) ? 612 : -1;
        if (effect === 1) return e && !this.m.baronneSpent.has(slot(c)) && !publicActivationNegationProtected(e, this.utility) &&
          assessPublicEffect(e, this.utility).priority >= 72 ? 279 : -1;
        const upgrade = this.grave.some(x => level(x) <= 9 && this.revival(x, 9) && this.keep(x) >= 100);
        return this.m.baronneSpent.has(slot(c)) && upgrade ? 271 : -1;
      }
      case C.disPater: {
        if (effect === DIS_PATER_REVIVE) {
          return this.own && [MAIN1, MAIN2].includes(this.s.phase) && !e && this.free > 0 && !this.used(c, effect) &&
            [...this.banished, ...this.zone(1, BANISHED).filter(face)].some(x =>
              (type(x) & 1) && (attribute(x) === DARK || attribute(x) === 16)) ? 495 : -1;
        }
        if (!e || e.location === SZ || this.used(c, 0) || this.used(c, 1)) return -1;
        if (effect === 0) {
          return this.zone(1, BANISHED).length && !publicProtocolProtection(e, this.utility) &&
            !publicFieldEffectAlreadyNegated(e, this.utility.cards) &&
            assessPublicEffect(e, this.utility).priority >= 60 ? 285 : -1;
        }
        const target = this.opponentSource();
        return effect === 1 && this.zone(0, BANISHED).length && target &&
          this.removal(target, 'destroy', false) > 0 ? 238 : -1;
      }
      case C.chaosAngel:
        return [...this.foes, ...this.enemyBackrow].some(x => this.removal(x, 'banish') > 0) ? 625 : -1;
      case C.wiseStrix: return effect === 0 && this.free > 0 && this.knownMain.some(x =>
        blackwing(x) && attribute(x) === DARK && race(x) === WINGED_BEAST && level(x) === 4 && !unrevivable.has(x.code)) ? 414 : -1;
      case C.allure:
        return (this.s.counts?.[0]?.[DECK] ?? this.knownMain.length) >= 2 &&
          this.hand.some(x => attribute(x) === DARK && type(x) & 1) && (this.hand.some(x => attribute(x) === DARK && this.handCost(x) >= 60) ||
            this.hand.length >= 3) ? 353 : -1;
      case C.called: {
        const revival = calledRevivalTargetInstance(c, this.utility);
        const target = calledEffectTarget(c, this.utility) ?? revival?.code;
        const overlay = drawInterruptionCounterTarget(c, this.utility);
        return overlay !== undefined && this.utility.plannedSpecialSummons ? 305 :
          target !== undefined && e && !publicProtocolProtection(e, this.utility) &&
          assessPublicEffect(e, this.utility).priority >= 67 ? 264 : -1;
      }
      case C.maxx:
        if (this.used(c, 0)) return -1;
        return (this.s.counts?.[0]?.[DECK] ?? this.knownMain.length) > 5 &&
          (e && publicEffectSpecialSummons(e) || !this.own && this.s.phase === MAIN1 && this.foes.some(x => face(x) && atk(x) < 2200)) ? 187 : -1;
      case 42141493: case 84192580: case 87126721:
        return drawHandTrapScore(c, this.utility, { drawLocked: this.m.searchLock, ownDrawTaxActive: false,
          opponentDrawTaxActive: this.m.drawTaxes.size > 0, canContinueWithoutSearch: !this.utility.plannedSpecialSummons }) ?? -1;
      case C.ash:
        if (this.used(c, 0)) return -1;
        return standardHandTrapScore(c, this.utility, {
          stopDraw: () => Boolean(this.utility.plannedSpecialSummons), protectBoard: this.board.length > 0,
          preserveLightRoute: false, priorityFieldTargets: new Set<number>(), breakingBoard: this.own,
          minimumAshThreat: 63, minimumFieldThreat: 64,
        }) ?? -1;
      default: return -1;
    }
  }

  private replaceDestruction() {
    const victim = this.attacker?.controller === 0 ? this.attacker : this.defender?.controller === 0 ? this.defender : undefined;
    const available = this.board.filter(c => attribute(c) === DARK && c.code !== C.fullArmor);
    if (victim && !this.chains.some(e => !e.resolved && e.owner === 1)) return available.some(c => same(c, victim) &&
      !this.battleProtected(c) && (this.keep(c) >= 72 || this.field.length === 1));
    const threatened = available.filter(c => this.chainThreatens(c) ||
      this.chains.some(e => e.card === C.darkHole && !e.disabled && !e.resolved && c.code !== C.kris));
    const group = threatened.length ? threatened : available;
    return group.length >= 2 || group.some(c => this.keep(c) >= 72);
  }

  private options() {
    const options = this.p.choices;
    if (!options?.length || options.some(x => typeof x.label !== 'string' || !Number.isInteger(x.value)))
      return this.fail('missing or malformed native choices');
    return options;
  }

  private description(o: Choice) {
    return artworkDescription(o.descriptionId ?? (typeof o.card?.description === 'number' ? o.card.description : 0));
  }

  private choose(o: Choice, score: number, plan?: Plan, description = this.description(o)) {
    if (o.card) {
      const c = this.detail(o.card);
      const effect = effectOf(c, description, this.p.opcode === 12);
      const intent = { card: c, label: o.label, effect, plan };
      if (activate(o.label)) {
        const target = c.code === C.sirocco ? this.siroccoLine() : undefined;
        const preferredTarget = fieldNegates.has(c.code) ?
          (this.opponentSource() ??
            (c.code === C.chinook && !this.own && this.attacker?.controller === 1 && this.chinookDefensiveBattle(this.attacker) >= 100 ? this.attacker : undefined) ??
            ranked(this.foes, x => this.negateValue(c.code, x))[0]?.item) : undefined;
        const calledTarget = c.code === C.called ? calledRevivalTargetInstance(c, this.utility) : undefined;
        this.m.pending = { ...intent, target, preferredTarget, calledTarget, counterTarget: this.opposing?.key,
          counterAmount: c.code === C.dragon ? this.m.count(c, FEATHER) : undefined,
          plan: c.code === C.twinShadow ? this.shadowPlan() : plan };
        if (c.code === C.sirocco && target) this.m.concentrate = target as PublicTarget;
      } else if (o.label === L.attack) this.m.attackChoice = c;
      else this.m.procedure = intent;
    }
    return this.emit({ value: o.value }, o.card ? `${o.label} ${o.card.code} (priority ${Math.round(score)})` : o.label, o.card?.code);
  }

  private setScore(c: Card) {
    if (!settable.has(c.code) || this.backrow.some(x => x.code === c.code)) return -1;
    if (c.code === C.imperm && !this.field.length && !this.backrow.length && !this.hand.some(x =>
        x.code !== c.code && (blackwing(x) || settable.has(x.code)))) return -1;
    if (c.code === C.deltaCrow && !this.board.some(blackwing) && !this.hand.some(blackwing)) return -1;
    if (c.code === C.twinShadow && !this.shadowPlan() && this.knownExtra.every(x => !blackwing(x) && x.code !== C.dragon)) return -1;
    return c.code === C.mirrorForce ? 144 : c.code === C.prison ? 141 : c.code === C.imperm ? 139 : 130;
  }

  private setMonster(c: Card) {
    if (this.field.length) return -1;
    if (c.code === C.mistral) return 185;
    if (c.code === C.kalut || c.code === C.chinook || !blackwing(c)) return -1;
    if (c.code === C.shura && this.foes.some(t => attackPosition(t) && atk(t) >= atk(c))) return 129;
    return -1;
  }

  private position(c: Card) {
    if (c.code === C.armorMaster || c.code === C.fullArmor || c.code === C.armedWing) return 1;
    if (!this.canBattle && tuner(c) && def(c) > atk(c)) return 4;
    return publicBattlePosition({ ...c, attack: atk(c), defense: def(c) },
      this.foes.map(x => ({ ...x, attack: atk(x), defense: hitStat(x) })), this.canBattle, !this.foes.length);
  }

  private command() {
    const options = this.options(), forced = options.filter(c => c.card?.forced);
    if (this.p.forced && !forced.length) return this.fail('forced chain has no mandatory candidate');
    const plans = new Map<Choice, Plan>();
    const lethal = this.p.opcode === 11 && this.canBattle && this.battleDamage() >= this.s.lp[1];
    const activeWhirlwind = options.some(o => o.card?.code === C.whirlwind && activate(o.label) &&
      this.activation(this.detail(o.card), 0, this.description(o)) === 560);
    const accepted = ranked(forced.length ? forced : options, o => {
      if (!o.card) {
        if (!(Object.values(L) as string[]).includes(o.label)) return this.fail(`unsupported command ${o.label}`);
        if (o.label === L.battle) return lethal ? 920 : this.canBattle &&
          this.board.some(c => this.attackScore(c) > 0) ? 120 : 0;
        return 0;
      }
      const c = this.detail(o.card), d = this.description(o);
      if (activate(o.label)) return this.activation(c, effectOf(c, d), d);
      switch (o.label) {
        case L.normal: return activeWhirlwind ? Math.min(530, this.normalScore(c)) : this.normalScore(c);
        case L.special: {
          const plan = this.summonPlan(c);
          if (plan) plans.set(o, plan);
          return plan?.score ?? -1;
        }
        case L.attack: return this.attackScore(c, c.direct);
        case L.setMonster: return this.setMonster(c);
        case L.setSpell: return this.setScore(c);
        case L.repos:
          if (!face(c)) return this.canBattle && this.attackScore({ ...c, position: 1 }) > 0 ||
            this.knownExtra.some(x => this.synchroGroups(x.code, [...this.board, { ...c, position: 1 }]).length) ? 407 : -1;
          if (!attackPosition(c) && this.canBattle && this.attackScore({ ...c, position: 1 }) >= 50) return 396;
          return attackPosition(c) && this.s.phase === MAIN2 && def(c) > atk(c) && this.position(c) === 4 ? 180 : -1;
        default: return this.fail(`unsupported card command ${o.label}`);
      }
    })[0];
    if (accepted.score > 0 || forced.length) return this.choose(accepted.item, accepted.score, plans.get(accepted.item));
    if (this.p.opcode === 10) {
      const required = publicRequiredAttack(options, o => o.card ? this.attackScore(this.detail(o.card), o.card.direct) : -1);
      if (required) return this.choose(required, 1);
    }
    const next = [L.pass, L.main2, L.end, L.battle].map(label => options.find(x => x.label === label)).find(x => x);
    if (!next) return this.fail('no legal command advances this window');
    return this.choose(next, 0);
  }

  private levelDump(c: Card) {
    if (!blackwing(c) || c.location !== DECK) return -1000;
    const convert = this.board.find(x => x.code === C.boreastorm) ?? projected(C.boreastorm);
    if (this.source === C.boreastorm && this.own && this.s.turn === 1 && level(c) === 2 &&
        this.boreastormTenLine(this.board.filter(x => !same(x, convert)))) return 380 + Number(c.code === C.chinook) * 10;
    const after = [...this.board.filter(x => !same(x, convert)), { ...convert, level: level(c) }];
    const routes = this.knownExtra.filter(x => x.code !== C.boreastorm && this.synchroGroups(x.code, after)
      .some(g => g.some(x => same(x, convert))));
    const combo = this.extraAvailable(C.assaultDragon) && (has(this.grave, C.dragon) || has(this.board, C.dragon));
    return 50 + Math.max(0, ...routes.map(x => this.body(x.code))) - Number(combo && !routes.length) * 15 +
      (c.code === C.zephyros && !this.m.zephyrosSpent ? 92 : c.code === C.shamal ? 72 : c.code === C.auster ? 54 : 0) +
      Number(level(c) === 4 && !tuner(c) && has(this.hand, C.blizzard)) * 35;
  }

  private recoveryValue(c: Card) {
    return !blackwing(c) ? -1000 : 90 + Number(this.canExtend(c) && !has(this.hand, c.code)) * 75 +
      Number(c.code === C.kalut || c.code === C.chinook) * 45 +
      Number(tuner(c) && ![...this.board, ...this.hand].some(tuner)) * 32 +
      Number(c.code === C.gale && this.foes.some(x => face(x) && this.targetable(x))) * 40 -
      Number(has(this.hand, c.code)) * 40;
  }

  private banishValue(c: Card) {
    const source = this.source;
    if (source === C.called) {
      const chainsForCalled = this.utility.chains.at(-1)?.card === C.called ? this.utility.chains.slice(0, -1) : this.utility.chains;
      const revivalFrame = { ...this.utility, chains: chainsForCalled };
      const revival = this.intent?.calledTarget ?? calledRevivalTargetInstance(projected(C.called, SZ), revivalFrame);
      if (revival && c.controller === 1) {
        const exact = slot(c) === slot(revival) && c.code === revival.code;
        return (exact ? 500 : c.code === revival.code ? 100 : 0) + publicGraveRemovalValue(c, this.utility);
      }
      const target = drawInterruptionCounterTarget(projected(C.called, SZ), revivalFrame) ??
        calledEffectTarget(projected(C.called, SZ), revivalFrame) ??
        revival?.code;
      return (c.code === target ? 360 : 0) + publicGraveRemovalValue(c, this.utility);
    }
    if (source === C.boreastorm) {
      const self = this.intent?.card ?? projected(C.boreastorm);
      return 250 - this.boreastormBanishCost(c, self);
    }
    return this.handCost(c) + Number(this.hand.some(x => x.code === C.auster) && this.revival(c, 4) && !tuner(c)) * 50;
  }

  private materialValue(c: Card) {
    return 80 - this.keep(c) + (this.intent?.plan?.materials.some(x => same(x, c)) ? 1200 : 0);
  }

  private selectionValue(c: Card) {
    const h = this.hint, source = this.source;
    const ours = c.controller === 0;
    if (h === H.attack && this.attacker?.controller === 0) return this.attackTarget(this.attacker, c, true);
    if (this.p.opcode === 20) return this.materialValue(c);
    if (source === C.whirlwind && c.location === DECK) return this.searchValue(c, source);
    if (source === C.sudri) {
      if (this.sourceEffect === 0 && c.location === DECK) return this.searchValue(c, source);
      if (h === H.release || this.sourceEffect === 1 && ours && c.location === MZ) {
        const sudri = this.intent?.card ?? projected(C.sudri);
        return this.sudriTribute(sudri) && same(c, this.sudriTribute(sudri)!) ? 400 : -this.keep(c);
      }
    }
    if (source === C.simoon) {
      if (c.location === DECK) return c.code === C.whirlwind ? 500 : -1000;
      if (c.location === HAND) return c.code !== C.simoon && blackwing(c) ? this.banishValue(c) : -1000;
    }
    if (source === C.shamal) return c.location === DECK ? c.code === C.featherWhirlwind ? 500 : -1000 : this.recoveryValue(c);
    if (source === C.vata && c.location === EXTRA) return c.code === C.dragon ? 500 : -1000;
    if (source === C.vata && c.location === DECK) return this.levelDump(c);
    if (source === C.chinook && c.location === EXTRA) return this.chinookCost(c);
    if (source === C.zephyros && ours) return this.bounceCost(c);
    if (source === C.sirocco && ours) {
      const target = this.intent?.target ?? this.siroccoLine();
      return target && same(c, target) ? 600 : atk(c) / 50;
    }
    if (source === C.shura && c.location === DECK) return this.shuraTarget(c) ? this.revivalValue(c, source) : -1000;
    if (source === C.gram && c.location === HAND) return !tuner(c) && blackwing(c) && level(c) <= 4 && !unrevivable.has(c.code) ?
      this.revivalValue(c, source) + atk(c) / 45 - Number(c.code === C.kalut) * 65 : -1000;
    if ((source === C.blizzard || source === C.auster && this.sourceEffect === 0 || source === C.featherWhirlwind ||
        source === C.baronne && this.sourceEffect === 2) && ours && [GY, BANISHED].includes(c.location)) {
      const maximum = source === C.blizzard || source === C.auster ? 4 : source === C.baronne ? 9 : Infinity;
      const recent = this.m.recentSpecial && this.at(this.m.recentSpecial as PublicTarget);
      if (!this.revival(c, maximum) || source === C.featherWhirlwind && recent && atk(c) >= atk(recent)) return -1000;
      return this.revivalValue(c, source);
    }
    if (source === C.wiseStrix && c.location === DECK) return blackwing(c) && level(c) === 4 && attribute(c) === DARK &&
      race(c) === WINGED_BEAST && !unrevivable.has(c.code) ? this.revivalValue(c, source) : -1000;
    if (source === C.silverwind) return !ours && this.silverTargets(this.intent?.card ?? projected(C.silverwind)).some(t => same(c, t))
      ? this.removal(c) : -1000;
    if (source === C.mst && !ours) return this.mstValue(c);
    if (source === C.gale && !ours) {
      const best = this.galeTarget(this.intent?.card ?? projected(C.gale));
      return best && same(c, best.item) ? 500 : hitStat(c) / 25;
    }
    if (source === C.dragon && !ours) {
      const dragon = this.intent?.card ?? this.board.find(x => x.code === C.dragon);
      const markers = this.intent?.counterAmount ?? (dragon ? this.m.count(dragon, FEATHER) : 0);
      const cut = Math.min(atk(c), (markers || 1) * 700);
      return Number(cut >= this.s.lp[1]) * 400 + cut / 15 + atk(c) / 40 +
        Number(this.board.some(x => atk(x) > atk(c) - cut && atk(x) <= atk(c))) * 70;
    }
    if (source === C.nothung && !ours) return this.removal(c, 'banish', false) / 3 + hitStat(c) / 28 +
      Number(this.board.some(x => this.beats(x, c, 800) && !this.beats(x, c))) * 75;
    if (source === C.fullArmor && !ours) return this.m.count(c, WEDGE) ? this.removal(c, 'return') * 2 + atk(c) / 50 : -1000;
    if (source === C.chaosAngel && this.p.opcode !== 26 && h !== H.synchro && this.intent?.label !== L.special)
      return !ours ? this.removal(c, 'banish') : -1000;
    if (source === C.disPater && c.location === BANISHED) {
      if (this.sourceEffect === DIS_PATER_REVIVE)
        return this.body(c.code) + atk(c) / 30 + Number(synchro(c)) * 80 + Number(tuner(c)) * 24;
      return this.sourceEffect === 0 && !ours ? 420 + this.body(c.code) / 2 :
        this.sourceEffect === 1 && ours ? 120 - this.keep(c) / 3 : -1000;
    }
    if (source === C.prison && this.attacker && same(c, this.attacker)) return 500;
    if (source !== undefined && fieldNegates.has(source) && !ours) {
      const value = this.negateValue(source, c);
      const preferred = this.intent?.preferredTarget;
      return value > -1000 && preferred && same(c, preferred) ? value + 500 : value;
    }
    if (source === C.boreastorm && c.location === DECK) return this.levelDump(c);
    if (source === C.twinShadow && c.location === EXTRA && this.intent?.plan?.code === c.code) return 500;
    if (source === C.twinShadow && ours && [GY, BANISHED].includes(c.location)) return this.materialValue(c);
    if ([H.synchro, H.link].includes(h as never) || this.intent?.label === L.special && ours) return this.materialValue(c);
    if (source === C.called || h === H.banish && ours) return this.banishValue(c);
    if (!ours && (c.location === MZ || c.location === SZ)) return this.removal(c, h === H.banish ? 'banish' : 'destroy');
    if (!ours && c.location === GY) return publicGraveRemovalValue(c, this.utility);
    if (ours && c.location === DECK && h === H.hand) return this.searchValue(c, source);
    if (ours && c.location === EXTRA && h === H.special) return this.body(c.code);
    if (h === H.release || h === H.grave || h === H.discard || h === H.deck) return this.materialValue(c);
    return this.keep(c);
  }

  private selectCards() {
    const { cards, selected = [], min, max } = this.p;
    if (!Array.isArray(cards) || !integer(min) || !integer(max) || max > 255 || cards.length + selected.length > 255 ||
        this.p.opcode === 15 && min > max)
      return this.fail('malformed native card selection');
    const choices = cards.map(c => this.detail(c));
    const plan = this.intent?.plan;
    const rank = ranked(choices, c => this.selectionValue(c));
    const eligible = rank.filter(x => x.score > -1000);
    if (this.p.opcode === 26) {
      const wanted = plan?.materials.length || min;
      const existing = selected.map(c => this.detail(c));
      if (plan?.materials.length && this.p.finishable && selected.length >= min) {
        const extra = existing.findIndex(c => !plan.materials.some(x => same(c, x)));
        if (extra >= 0 && eligible.some(x => x.score >= 1000))
          return this.emit({ indices: [cards.length + extra] }, 'replace an unplanned native material');
      }
      const next = eligible.find(x => !plan?.materials.length || plan.materials.some(c => same(c, x.item))) ?? eligible[0];
      if (this.p.finishable && (selected.length >= wanted || !next || selected.length === max))
        return this.emit({ cancel: true }, 'finish the native material group');
      if (!next && this.p.cancelable) return this.emit({ cancel: true }, 'decline optional material selection');
      if (!next || selected.length >= max) return this.fail('no legal native material toggle');
      return this.emit({ indices: [next.index] }, 'add the best available native material', next.item.code);
    }
    if (this.p.opcode === 20) {
      const lines = groups(eligible, 1, Math.min(max, 5)).filter(g => g.reduce((n, x) => n + (x.item.tribute ?? 1), 0) >= min);
      const best = ranked(lines, g => g.reduce((n, x) => n + x.score - 180, 0))[0];
      if (!best) {
        if (this.p.cancelable) return this.emit({ cancel: true }, 'decline tribute');
        return this.fail('no native release group meets the tribute requirement');
      }
      return this.emit({ indices: best.item.map(x => x.index) }, 'release sufficient legal tributes');
    }
    const fill = this.source === C.silverwind || this.source === C.raikiri && this.hint === H.destroy;
    const planCount = plan?.materials.length && eligible.filter(x => plan.materials.some(c => same(c, x.item))).length;
    const count = fill ? Math.max(min, Math.min(max, eligible.filter(x => x.score > 0).length)) :
      Math.max(min, Math.min(max, planCount || 0));
    if (eligible.length < count) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'decline optional selection without legal targets');
      if (rank.length < count) return this.fail('insufficient offered native candidates for the requested minimum');
    }
    if (count > 63) return this.fail('native candidate response exceeds wire limit');
    // For SELECT_CARD the offered slots are the core's legal set. Tactical
    // exclusions may lower priority, but cannot invalidate a mandatory reply.
    const picks = (eligible.length < count ? rank : eligible).slice(0, count);
    const chosen = picks[0]?.item;
    if (chosen && this.hint === H.attack && this.attacker) this.m.battle = {
      attacker: this.attacker as PublicTarget, defender: chosen as PublicTarget,
    };
    if (chosen && this.source === C.gale)
      this.m.used.add(`${C.gale}:target:${slot(chosen)}`);
    if (chosen && this.m.pending && (this.source === C.sirocco || this.source === C.mst))
      this.m.pending.target = chosen;
    return this.emit({ indices: picks.map(x => x.index) }, `select ${count} native candidate(s)`, chosen?.code);
  }

  private selectSum() {
    const { cards, mandatory = [], target, mode = 0, min = 0, max = 0 } = this.p;
    if (!cards || !integer(target) || !target || !integer(min) || !integer(max) ||
        ![0, 1].includes(mode) || mandatory.length > 63) return this.fail('malformed native sum request');
    type Sum = { total: number; floor: number; least: number; picks: number[]; score: number };
    let partial = new Map<string, Sum>([['0', { total: 0, floor: 0, least: Infinity, picks: [], score: 0 }]]);
    const cap = Math.min(63 - mandatory.length, mode || !max ? cards.length : max);
    for (const [i, raw] of [...mandatory, ...cards].entries()) {
      const c = this.detail(raw), fixed = i < mandatory.length, p = c.parameter;
      if (!integer(p) || p > 0xffffffff) return this.fail('invalid native sum contribution');
      const low = p >= 0x80000000 ? p & 0x7fffffff : p & 0xffff;
      const high = p >= 0x80000000 ? low : p >>> 16;
      if (!fixed && !low && !high) continue;
      const choices = [...new Set([low, high].filter(n => n > 0))];
      if (!choices.length) return this.fail('empty native sum contribution');
      const next = fixed ? new Map<string, Sum>() : new Map(partial);
      const preference = fixed ? 0 : this.selectionValue(c);
      if (preference > -1000) for (const old of partial.values()) {
        if (!fixed && old.picks.length >= cap) continue;
        for (const amount of mode ? [Math.max(...choices)] : choices) {
          const total = old.total + amount, smallest = mode ? Math.min(...choices) : amount;
          const floor = old.floor + smallest, least = Math.min(old.least, smallest);
          if (mode ? floor - least >= target : total > target) continue;
          const picks = fixed ? old.picks : [...old.picks, i - mandatory.length];
          const score = old.score + (fixed ? 0 : preference - 180);
          const key = `${picks.length}:${total}:${mode ? `${floor}:${least}` : ''}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { total, floor, least, picks, score });
        }
      }
      partial = next;
    }
    const best = ranked([...partial.values()].filter(x => mode ? x.total >= target :
      x.total === target && x.picks.length >= min), x => x.score)[0];
    if (!best) return this.fail('no native material group satisfies the sum');
    return this.emit({ indices: best.item.picks }, 'satisfy the native total with legal materials');
  }

  private confirmation() {
    const d = this.p.description;
    if (!integer(d)) return this.fail('missing native confirmation description');
    let yes: boolean;
    if (d === 96 && this.source === C.featherWhirlwind) yes = this.replaceDestruction();
    else if (d === id(C.simoon, 1) || d === 1151) yes = this.source === C.simoon;
    else if (d === 30 || d === 31) {
      const a = this.attacker;
      if (!a || a.controller !== 0) return this.fail('missing attacker for native follow-up');
      const direct = atk(a) >= this.s.lp[1] || !this.foes.some(x => this.attackTarget(a, x, true) >= 135);
      yes = d === 30 ? this.attackScore(a, false, true) > 0 : atk(a) > 0 && direct;
    } else if ((this.source ?? (d >= 160000 ? Math.floor(d / 16) : undefined)) !== undefined &&
        !Object.values(C).includes((this.source ?? Math.floor(d / 16)) as never)) {
      yes = false;
    } else return this.fail(`unsupported native confirmation ${d}`);
    return this.emit({ value: Number(yes) }, yes ? 'accept the legal follow-up' : 'decline the optional follow-up');
  }

  private option() {
    const rank = ranked(this.options(), o => {
      const d = artworkDescription(o.descriptionId ?? Number(o.label));
      if (!integer(d)) return this.fail('malformed native option description');
      if (this.source === C.simoon && [1151, 1191].includes(d)) return d === 1151 ? 100 : 0;
      if (this.source === C.assaultDragon && this.intent?.plan)
        return (d === id(C.assaultDragon)) === (this.intent.plan.procedure === 'banish') ? 100 : 0;
      if (this.intent?.label === L.normal && d === id(C.sirocco)) return 100;
      if (d === id(C.nothung)) return 80;
      if (d === 80 || d === 81) return d === (this.canBattle ? 80 : 81) ? 50 : 0;
      return 0;
    });
    return this.emit({ value: rank[0].item.value }, 'choose an offered effect or procedure');
  }

  private places() {
    const { places, count } = this.p;
    if (!integer(count) || !places || places.length < Math.max(count, 1) ||
        places.some(c => ![0, 1].includes(c.controller) || !integer(c.sequence) ||
          c.sequence >= (c.location === MZ ? 7 : c.location === SZ ? 8 : 0))) return this.fail('malformed native placement mask');
    const rank = ranked(places, c => {
      if (this.p.opcode === 24) return Number(c.controller === 1) * 100 + Number(c.location === MZ) * 30;
      const side = c.controller === 0 ? 100 : 0;
      if (c.location === MZ) return side + Number((this.intent?.card.code === C.wiseStrix) === (c.sequence >= 5)) * 40;
      const opposite = this.enemyBackrow.some(t => t.sequence === 4 - c.sequence && !face(t));
      return side + Number(c.sequence < 5) * 40 + Number(opposite) * (this.source === C.imperm ? 20 : -12) +
        Math.abs(c.sequence - 2) - Number(c.controller === 0 && this.m.impermColumns.has(c.sequence)) * 1000;
    });
    return this.emit({ indices: rank.slice(0, Math.max(count, 1)).map(x => x.index) }, 'use offered field slots');
  }

  private counters() {
    const { cards, count, counterType } = this.p;
    if (!cards || !integer(count) || !count || !integer(counterType) || cards.length > 32 ||
        cards.some(c => !integer(c.available))) return this.fail('malformed native counter allocation');
    const counts = cards.map(() => 0);
    let left = count;
    for (const { index, item } of ranked(cards.map(c => this.detail(c)), c =>
      c.code === C.dragon ? 300 : 120 - this.keep(c))) {
      counts[index] = Math.min(left, item.available!);
      left -= counts[index];
    }
    if (left) return this.fail('insufficient native counters');
    return this.emit({ counts }, 'allocate counters while preserving Assault Dragon');
  }

  private announcement() {
    const filters = this.p.filters;
    if (!filters || filters.some(n => !integer(n) || n > 0xffffffff)) return this.fail('malformed native declaration filters');
    const legal = (this.printed.prompt?.announceCards ?? this.printed.cards).filter(c => {
      if (!validId(c.code) || c.alias && ![78734254, 13857930].includes(c.code) || type(c) & TOKEN) return false;
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('native declaration predicate underflow');
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          const b = pop(), a = pop();
          if (op === 0x40000003 && (!b || a === -2147483648 && b === -1)) return false;
          stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)]
            [op - 0x40000000]);
        } else if (op === 0x40000006) stack.push(-pop() | 0);
        else if (op === 0x40000007) stack.push(Number(!pop()));
        else if (op >= 0x40000100 && op <= 0x40000104) {
          const value = pop();
          stack.push(Number(op === 0x40000100 ? c.code === value : op === 0x40000101 ? hasSet(c, value) :
            Boolean((op === 0x40000102 ? type(c) : op === 0x40000103 ? race(c) : attribute(c)) & value)));
        } else if ((op & 0xffff0000) === 0x40000000) return this.fail(`unsupported declaration operator ${op}`);
        else stack.push(op | 0);
      }
      if (stack.length !== 1) return this.fail('native declaration must produce one predicate');
      return Boolean(stack[0]);
    });
    const choice = ranked(legal, c => this.foes.filter(x => x.code === artworkCode(c.code)).length * 40 -
      this.hand.filter(x => x.code === artworkCode(c.code)).length * 30)[0];
    if (!choice) return this.fail('no legal printed declaration');
    return this.emit({ value: choice.item.code }, 'declare an original printed ID', artworkCode(choice.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) return this.fail('invalid native prompt owner or RETRY');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card });
        if (!validId(code) || !integer(p.description)) return this.fail('missing native effect confirmation');
        const d = artworkDescription(p.description), index = effectIndex(code, d);
        const location = code === C.shamal && index !== 0 || code === C.zephyros || code === C.auster && index > 0 ? GY :
          code === C.featherWhirlwind || code === C.whirlwind ? SZ : undefined;
        const origin = this.chains.findLast(link => link.owner === 0 && link.card === code && link.description === d);
        const visible = this.cards.filter(c => c.controller === 0 && c.code === code && (location === undefined || c.location === location));
        const offered = p.card ? { ...p.card, code } :
          visible.find(c => origin && c.location === origin.location && c.sequence === origin.sequence) ??
          visible.find(c => this.m.pending && same(c, this.m.pending.card)) ??
          visible.find(c => this.m.lastNormal && same(c, this.m.lastNormal)) ?? visible[0] ??
          projected(code, location ?? origin?.location);
        const c = this.detail(offered);
        const score = this.activation(c, effectOf(c, d, true), d, true);
        if (score <= 0) return this.emit({ value: 0 }, 'hold the optional effect', c.code);
        if (d === 96) return this.emit({ value: 1 }, 'replace a valuable monster’s destruction', c.code);
        return this.choose({ label: L.chain, value: 1, card: c, descriptionId: d }, score);
      }
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: {
        if (!validId(p.code)) return this.fail('missing native position card ID');
        const c = this.intent?.card.code === p.code ? this.intent.card :
          this.cards.find(x => x.controller === 0 && x.code === p.code && [HAND, EXTRA, GY, BANISHED].includes(x.location)) ??
          projected(artworkCode(p.code));
        const options = this.options();
        if (options.some(x => ![1, 2, 4, 8].includes(x.value))) return this.fail('invalid native position mask');
        const wanted = this.position(c);
        const value = [wanted, wanted === 1 ? 4 : 1, 8, 2].find(x => options.some(o => o.value === x));
        if (value === undefined) return this.fail('no legal native battle position');
        return this.emit({ value }, 'choose an offered battle position', c.code);
      }
      case 21: case 25:
        if (!p.cards?.length || p.cards.length > 64) return this.fail('invalid native sort group');
        return this.emit({ indices: ranked(p.cards.map(c => this.detail(c)),
          c => p.opcode === 25 ? this.searchValue(c) : this.activation(c, effectOf(c, 0, true), 0, true)).map(x => x.index) },
        'order every original native candidate');
      case 22: return this.counters();
      case 23: return this.selectSum();
      case 132: {
        const value = this.options().find(x => x.value === 2)?.value;
        if (value === undefined) return this.fail('malformed native rock-paper-scissors choices');
        return this.emit({ value }, 'choose scissors');
      }
      case 140: case 141: {
        const count = p.count, options = this.options(), stat = p.opcode === 140 ? race : attribute;
        if (!integer(count) || !count || count > options.length ||
            options.some(x => x.value <= 0 || x.value > 0x80000000 || (x.value & (x.value - 1)) !== 0))
          return this.fail('invalid native declaration flags');
        return this.emit({ indices: ranked(options, x => this.foes.filter(c => stat(c) === x.value).length * 2 -
          this.board.filter(c => stat(c) === x.value).length).slice(0, count).map(x => x.index) },
        'declare the requested number of offered flags');
      }
      case 142: return this.announcement();
      case 143: {
        const option = ranked(this.options(), c => this.foes.filter(x => level(x) === Number(c.label)).length)[0];
        return this.emit({ value: option.item.value }, 'declare an offered number');
      }
      default: return this.fail('unsupported native prompt');
    }
  }
}
