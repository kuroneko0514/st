import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { GENERIC_HANDTRAPS, guardNormalSummon, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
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
  calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const NEKROZ = {
  // Original AI_Nekroz main deck
  dancePrincess: 52738610,
  senju: 23401839,
  manju: 95492061,
  phantomOfChaos: 30312361,
  shurit: 90307777,
  decisiveArmor: 88240999,
  trishula: 52068432,
  gungnir: 74122412,
  brionac: 26674724,
  unicore: 89463537,
  clausolas: 99185129,
  rota: 32807846,
  darkHole: 53129443,
  prep: 96729612,
  mirror: 14735698,
  kaleidoscope: 51124303,
  cycle: 97211663,
  mst: 5318639,
  royalDecree: 51452091,
  // Original AI_Nekroz extra deck
  quasar: 35952884,
  starEater: 41517789,
  shootingStar: 24696097,
  synchroTrishula: 52687916,
  omega: 74586817,
  zeta: 37192109,
  coralDragon: 42566602,
  librarian: 90953320,
  arcLight: 79606837,
  exciton: 46772449,
  // Classic & modern Nekroz / Ritual / Dogmatika / Handtrap extensions
  valkyrus: 25857246,
  avance: 51618973,
  emilia: 87003671,
  divineMirror: 50596425,
  metaltron: 13408726,
  diviner: 92919429,
  nadir: 1984618,
  ntss: 80532587,
  maximus: 95679145,
  ecclesia: 60303688,
  fleurdelis: 69680031,
  punishment: 82956214,
  garura: 11765832,
  ash: 14558127,
  maxx: 23434538,
  veiler: 97268402,
  imperm: 10045474,
  called: 24224830,
  duster: 18144506,
  lightningStorm: 14532163,
  droplet: 24299458,
  trias: 26866984,
  baronne: 84815190,
  abyssDweller: 21044178,
  baguoska: 90590303,
} as const;

const C = NEKROZ;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64;
const MONSTER = 0x1, SPELL = 0x2, TRAP = 0x4, RITUAL = 0x80, FUSION = 0x40, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000, TOKEN = 0x4000, PENDULUM = 0x1000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const WATER = 0x2, LIGHT = 0x10, DARK = 0x20;
const WARRIOR = 0x1, SPELLCASTER = 0x2, FAIRY = 0x4, FIEND = 0x8, DRAGON = 0x2000, MACHINE = 0x20, WYRM = 0x800000;
const MAIN1 = 4, BATTLE_START = 8, BATTLE_STEP = 16, DAMAGE = 32, DAMAGE_CAL = 64, BATTLE_END = 128, MAIN2 = 256, END = 512;
const inBattleStep = (phase: number) => phase === BATTLE_START || phase === BATTLE_STEP;
const inBattlePhase = (phase: number) => phase >= BATTLE_START && phase <= BATTLE_END;

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, xyz: 513, faceup: 514, control: 520, toField: 527, attack: 549,
  tribute: 500, rmaterial: 500,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

type Card = PublicCard & {
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  link?: number; linkMarker?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; destructible?: boolean; setcode?: number | string; counters?: Record<string, number>;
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
type Intent = {
  card: Card; label: string; effect: number; target?: Card; preferredTarget?: Card;
  counterTarget?: string; ritualTarget?: Card; ritualSpell?: number;
};
type Chain = PublicEffect & { intent?: Intent };
type MonsterStats = readonly [level: number, attack: number, defense: number, flags?: number, attribute?: number, race?: number];

export const NEKROZ_MONSTERS: Readonly<Partial<Record<number, MonsterStats>>> = {
  [C.dancePrincess]: [4, 1600, 800, 0, WATER, SPELLCASTER],
  [C.senju]: [4, 1400, 1000, 0, LIGHT, FAIRY],
  [C.manju]: [4, 1400, 1000, 0, LIGHT, FAIRY],
  [C.phantomOfChaos]: [4, 0, 0, 0, DARK, FIEND],
  [C.shurit]: [3, 300, 1800, 0, WATER, WARRIOR],
  [C.decisiveArmor]: [10, 3300, 2300, RITUAL, WATER, MACHINE],
  [C.trishula]: [9, 2700, 2000, RITUAL, WATER, WARRIOR],
  [C.gungnir]: [7, 2500, 1700, RITUAL, WATER, SPELLCASTER],
  [C.brionac]: [6, 2300, 1400, RITUAL, WATER, WARRIOR],
  [C.unicore]: [4, 2300, 1000, RITUAL, WATER, SPELLCASTER],
  [C.clausolas]: [3, 1200, 2300, RITUAL, WATER, WARRIOR],
  [C.valkyrus]: [8, 2900, 1700, RITUAL, WATER, SPELLCASTER],
  [C.avance]: [4, 1500, 800, 0, WATER, SPELLCASTER],
  [C.emilia]: [4, 1600, 800, 0, WATER, SPELLCASTER],
  [C.metaltron]: [9, 2500, 3000, RITUAL | PENDULUM, LIGHT, WYRM],
  [C.quasar]: [12, 4000, 4000, SYNCHRO, LIGHT, DRAGON],
  [C.starEater]: [11, 3200, 2800, SYNCHRO, LIGHT, DRAGON],
  [C.shootingStar]: [10, 3300, 2500, SYNCHRO, WIND_ATTR(), DRAGON],
  [C.synchroTrishula]: [9, 2700, 2000, SYNCHRO, WATER, DRAGON],
  [C.omega]: [8, 2800, 2200, SYNCHRO, LIGHT, 0x100000],
  [C.zeta]: [7, 2500, 1800, SYNCHRO, LIGHT, 0x100000],
  [C.coralDragon]: [6, 2400, 500, SYNCHRO, WATER, DRAGON],
  [C.librarian]: [5, 2400, 1800, SYNCHRO, DARK, SPELLCASTER],
  [C.arcLight]: [4, 600, 1000, SYNCHRO, LIGHT, FAIRY],
  [C.exciton]: [4, 1900, 0, XYZ, LIGHT, FIEND],
  [C.abyssDweller]: [4, 1700, 1400, XYZ, WATER, 0x40000],
  [C.baguoska]: [4, 2100, 2000, XYZ, 1, FIEND],
  [C.diviner]: [2, 500, 300, 0x1000, LIGHT, FAIRY],
  [C.ntss]: [4, 2500, 1200, FUSION, LIGHT, FAIRY],
  [C.maximus]: [8, 1500, 3000, 0, LIGHT, SPELLCASTER],
  [C.ecclesia]: [4, 1500, 1500, 0, LIGHT, SPELLCASTER],
  [C.fleurdelis]: [8, 2500, 2500, 0, LIGHT, SPELLCASTER],
  [C.garura]: [6, 1500, 2400, FUSION, DARK, 512],
  [C.trias]: [9, 1900, 2900, 0, LIGHT, FAIRY],
  [C.baronne]: [10, 3000, 2400, SYNCHRO, WIND_ATTR(), WARRIOR],
  [C.ash]: [3, 0, 1800, 0x1000, 4, 16],
  [C.maxx]: [2, 500, 200, 0, 1, 2048],
  [C.veiler]: [1, 0, 0, 0x1000, LIGHT, SPELLCASTER],
};

function WIND_ATTR() { return 0x8; }

const stats = NEKROZ_MONSTERS;
const NEKROZ_RITUALS = new Set<number>([
  C.clausolas, C.unicore, C.brionac, C.gungnir, C.valkyrus, C.trishula, C.metaltron, C.decisiveArmor,
]);
const NEKROZ_WARRIOR_RITUALS = new Set<number>([C.clausolas, C.brionac, C.trishula]);
const NEKROZ_SPELLS = new Set<number>([C.mirror, C.kaleidoscope, C.cycle, C.divineMirror]);
const OLD_NEKROZ_SPELLS = new Set<number>([C.mirror, C.kaleidoscope, C.cycle]);
const FULL_TRIBUTE_MONSTERS = new Set<number>([C.shurit, C.avance, C.emilia]);
const NEKROZ_MAIN_MONSTERS = new Set<number>([
  C.dancePrincess, C.shurit, C.avance, C.emilia, ...NEKROZ_RITUALS,
]);
const SETTABLE_CARDS = new Set<number>([
  C.mst, C.royalDecree, C.imperm, C.called, C.divineMirror, C.punishment, C.droplet,
]);

const validId = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 0x7fffffff;
const integer = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const attackPosition = (c: Card) => Boolean((c.position ?? 1) & 1);
const live = (c: Card) => !((c.status ?? 0) & 1);
const level = (c: Card) => c.level ?? stats[c.code]?.[0] ?? 0;
const atk = (c: Card) => Math.max(0, c.attack ?? stats[c.code]?.[1] ?? 0);
const def = (c: Card) => Math.max(0, c.defense ?? stats[c.code]?.[2] ?? 0);
const type = (c: Card) => c.type ?? (stats[c.code] ? 33 | (stats[c.code]?.[3] ?? 0) : 0);
const attribute = (c: Card) => c.attribute ?? (stats[c.code] ? stats[c.code]?.[4] ?? WATER : 0);
const race = (c: Card) => c.race ?? (stats[c.code] ? stats[c.code]?.[5] ?? SPELLCASTER : 0);
const isMonster = (c: Card) => Boolean(type(c) & MONSTER);
const isSpell = (c: Card) => Boolean(type(c) & SPELL);
const isTrap = (c: Card) => Boolean(type(c) & TRAP);
const isRitualMonster = (c: Card) => Boolean((type(c) & (MONSTER | RITUAL)) === (MONSTER | RITUAL)) || NEKROZ_RITUALS.has(c.code);
const isExtraType = (c: Card) => Boolean(type(c) & EXTRA_TYPES);
const slot = (c: Pick<Card, 'controller' | 'location' | 'sequence'>) => `${c.controller}:${c.location}:${c.sequence ?? 0}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const id = (code: number, effect = 0) => code * 16 + effect;
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const activate = (label: string) => label === L.activate || label === L.chain;
const projected = (code: number, location = MZ): Card => ({ code, controller: 0, location, position: 1, sequence: -code });
const hitStat = (c: Card) => attackPosition(c) ? atk(c) : face(c) || c.controller === 0 ? def(c) : 1700;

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

function isNekroz(c: Card) {
  return NEKROZ_MAIN_MONSTERS.has(c.code) || NEKROZ_SPELLS.has(c.code) || hasSet(c, 0xb4);
}

function isNekrozMonster(c: Card) {
  return isMonster(c) && (NEKROZ_MAIN_MONSTERS.has(c.code) || hasSet(c, 0xb4));
}

function ranked<T>(items: readonly T[], score: (item: T) => number) {
  return items.map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function effectIndex(card: number, description = 0) {
  const d = artworkDescription(description);
  return Math.floor(d / 16) === card ? d % 16 : -1;
}

function effectOf(card: Card, description = 0, _trigger = false) {
  const explicit = effectIndex(card.code, description);
  if (explicit >= 0) return explicit;
  if (NEKROZ_SPELLS.has(card.code)) return card.location === GY ? 1 : 0;
  if (card.code === C.gungnir) return card.location === HAND ? 0 : 1;
  if (card.code === C.decisiveArmor) return card.location === HAND ? 0 : 1;
  if (card.code === C.trishula) return card.location === HAND ? 0 : 1;
  if (card.code === C.brionac) return card.location === HAND ? 0 : 1;
  if (card.code === C.clausolas) return card.location === HAND ? 0 : 1;
  if (card.code === C.valkyrus) return card.location === HAND ? 0 : 1;
  if (card.code === C.emilia) return card.location === HAND ? 0 : 1;
  if (card.code === C.avance) return card.location === GY ? 1 : 0;
  if (card.code === C.arcLight) return card.location === GY ? 1 : 0;
  if (card.code === C.ntss) return card.location === GY ? 1 : 0;
  if (card.code === C.maximus || card.code === C.ecclesia) return card.location === HAND ? 0 : 1;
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
  readonly knownFromExtra = new Set<string>();
  readonly knownNotFromExtra = new Set<string>();
  readonly impermColumns = new Set<number>();
  readonly copiedAsShurit = new Set<string>();
  cursor = 0;
  turn = -1;
  hint = 0;
  resolving?: number;
  pending?: Intent;
  procedure?: Intent;
  attackChoice?: Card;
  lastNormal?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  readonly drawTaxes = new Map<number, number>();
  searchLock = false;
  extraLockThrough = -1;
  turnPlayer = 0;
  kaleidoscopeMaterial?: Card;
  excitonZeroDamage = false;
  avanceRecycleUsed = false;

  private newTurn(turn: number) {
    this.turn = turn;
    this.hint = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.impermColumns.clear();
    this.copiedAsShurit.clear();
    this.pending = this.procedure = this.attackChoice = this.lastNormal = undefined;
    this.battle = undefined;
    this.drawTaxes.clear();
    this.searchLock = this.excitonZeroDamage = false;
    this.kaleidoscopeMaterial = undefined;
  }

  observe(state: State, history: readonly Message[]) {
    if (this.cursor > history.length || this.turn > state.turn) throw new Error('Nekroz native history regressed');
    const incoming = history.slice(this.cursor);
    if (this.turn === -1) {
      const turns = incoming.filter(x => x.opcode === 40).length;
      this.newTurn(state.turn - turns);
      this.turnPlayer = state.turnPlayer ^ (turns & 1);
    }
    if (this.turn < 0) throw new Error('Nekroz inconsistent initial turn');
    for (const e of incoming) {
      if (!/^(?:[0-9a-f]{2})+$/i.test(e.raw) || parseInt(e.raw.slice(0, 2), 16) !== e.opcode)
        throw new Error(`Nekroz malformed native event at ${e.index ?? '?'}`);
    }
    for (const e of artworkMessages(incoming)) {
      const bytes = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
      const view = new DataView(bytes.buffer);
      const length = (n: number) => {
        if (bytes.length !== n) throw new Error(`Nekroz native event ${e.opcode}: expected ${n} bytes`);
      };
      const zone = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => artworkCode(view.getUint32(1, true) & 0x7fffffff);
      this.confirmed.observe(e.opcode, bytes);
      switch (e.opcode) {
        case 1: throw new Error('Nekroz native RETRY');
        case 2:
          if (bytes.length === 1) break;
          length(7);
          if (bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
          if (bytes[1] === 11 || bytes[1] === 10) {
            const val = view.getUint32(3, true);
            const link = this.resolving !== undefined ? this.chains.get(this.resolving) : undefined;
            if (link?.card === C.imperm && !link.disabled && link.location === SZ && link.sequence !== undefined && link.sequence < 5) {
              const col = link.sequence;
              const mirror = 4 - col;
              if (val === (1 << (8 + col)) ||
                  link.owner === 1 && (val === (1 << (24 + col)) || bytes[2] === 0 && val === (1 << (8 + mirror)))) {
                this.impermColumns.add(link.owner === 0 ? col : mirror);
              }
            } else if (bytes[1] === 11 && !link) {
              for (let col = 0; col < 5; col++) {
                if (val === (1 << (8 + col))) this.impermColumns.add(bytes[2] === 0 ? col : 4 - col);
                else if (val === (1 << (24 + col))) this.impermColumns.add(bytes[2] === 0 ? 4 - col : col);
              }
            }
          }
          break;
        case 40: length(2); this.newTurn(this.turn + 1); this.turnPlayer = bytes[1]; break;
        case 41:
          length(3); this.hint = 0;
          this.pending = this.procedure = this.attackChoice = undefined;
          this.battle = undefined;
          break;
        case 50: {
          length(17);
          const from = zone(5), to = zone(9);
          this.move(from, to);
          break;
        }
        case 60: case 62: {
          length(9);
          const card = { code: code(), ...zone(5), position: bytes[8] };
          if (!card.controller && e.opcode === 60) this.lastNormal = card;
          break;
        }
        case 61: case 63: case 65: {
          length(1);
          this.procedure = undefined;
          this.hint = 0;
          break;
        }
        case 70: {
          length(17);
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7], index = bytes[16];
          if (owner > 1 || !index || this.chains.has(index)) throw new Error('Nekroz invalid native chain link');
          const description = artworkDescription(view.getUint32(12, true));
          const intent = owner === 0 && this.pending?.card.code === card ? this.pending : undefined;
          if (intent) this.pending = undefined;
          const nativeEffect = effectIndex(card, description);
          const effect = nativeEffect >= 0 ? nativeEffect :
            intent?.effect ?? effectOf({ code: card, controller: owner, location, sequence }, description);
          const origin = { controller: owner, location, sequence };
          this.chains.set(index, {
            key: String(index), card, effect, description, owner, location, sequence, intent,
            counterTarget: intent?.counterTarget,
            targets: intent?.target ? [intent.target as PublicTarget] : undefined,
          });
          if (owner === 0 && card === C.avance && effect === 1) this.avanceRecycleUsed = true;
          const used = owner === 0 ? this.used : this.enemyUsed;
          used.add(`${card}:${effect}`);
          used.add(`${card}:${effect}:${owner === 0 ? slot(origin) : location}`);
          break;
        }
        case 72: case 73: case 75: case 76: {
          length(2);
          const link = this.chains.get(bytes[1]);
          if (!link) throw new Error('Nekroz unknown native chain link');
          if (e.opcode === 72) this.resolving = bytes[1];
          if (e.opcode === 73) {
            this.resolving = undefined;
            link.resolved = true;
            if (!link.disabled) this.resolve(link);
          }
          if (e.opcode === 75 || e.opcode === 76) {
            link.disabled = true;
          }
          break;
        }
        case 74:
          length(1);
          this.chains.clear();
          this.resolving = undefined;
          this.pending = this.kaleidoscopeMaterial = undefined;
          this.hint = 0;
          break;
        case 83: {
          length(2 + 4 * bytes[1]);
          const link = this.chains.get(this.resolving ?? -1) ?? [...this.chains.values()].at(-1);
          if (link) {
            const targets = [...(link.targets ?? [])];
            for (let index = 0; index < bytes[1]; index++) {
              const t = zone(2 + 4 * index);
              if (!targets.some(x => x.controller === t.controller && x.location === t.location && x.sequence === t.sequence)) targets.push(t);
            }
            link.targets = targets;
          }
          break;
        }
        case 110: {
          length(9);
          const attacker = zone(1), defender = bytes[6] ? zone(5) : undefined;
          this.battle = { attacker, defender };
          if (attacker.controller === 0) this.attacked.add(slot(attacker));
          break;
        }
        case 111: case 113: case 114:
          this.battle = undefined;
          break;
        default: break;
      }
    }
    this.cursor = history.length;
    if (!this.chains.size) this.hint = 0;
  }

  private move(from: PublicTarget, to: PublicTarget) {
    const f = slot(from), t = slot(to);
    if (from.location === EXTRA && to.location === MZ) {
      this.knownFromExtra.add(t);
      this.knownNotFromExtra.delete(t);
    } else if (from.location !== MZ && to.location === MZ) {
      this.knownFromExtra.delete(t);
      this.knownNotFromExtra.add(t);
    } else if (from.location === MZ && to.location === MZ) {
      if (f !== t) {
        const wasFromExtra = this.knownFromExtra.delete(f);
        const wasNotFromExtra = this.knownNotFromExtra.delete(f);
        const wasShurit = this.copiedAsShurit.delete(f);
        if (wasFromExtra) this.knownFromExtra.add(t); else this.knownFromExtra.delete(t);
        if (wasNotFromExtra) this.knownNotFromExtra.add(t); else this.knownNotFromExtra.delete(t);
        if (wasShurit) this.copiedAsShurit.add(t); else this.copiedAsShurit.delete(t);
      }
    } else if (from.location === MZ) {
      this.knownFromExtra.delete(f);
      this.knownNotFromExtra.delete(f);
      this.copiedAsShurit.delete(f);
    }
  }

  private resolve(link: Chain) {
    if (link.owner === 1 && isDrawTax(link.card))
      this.drawTaxes.set(link.card, (this.drawTaxes.get(link.card) ?? 0) + 1);
    if (link.card === 94145021) this.searchLock = true;
    if (link.owner === 0) {
      if (link.card === C.nadir || (link.card === C.maximus || link.card === C.ecclesia) && link.effect === 1)
        this.extraLockThrough = Math.max(this.extraLockThrough, this.turn);
      if (link.card === C.punishment)
        this.extraLockThrough = Math.max(this.extraLockThrough, this.turn + (this.turnPlayer === 0 ? 2 : 1));
      if (link.card === C.exciton) this.excitonZeroDamage = true;
    }
    if (link.owner === 0 && link.card === C.phantomOfChaos && link.intent?.target?.code === C.shurit) {
      this.copiedAsShurit.add(slot({ controller: 0, location: MZ, sequence: link.sequence }));
    }
    if (link.card === C.called && link.intent?.target) {
      this.named.observeBanish(C.called, link.intent.target.code, GY, this.turn);
    }
  }
}

class Engine {
  private readonly s: State;
  private readonly p: Prompt;
  private readonly m: Memory;
  private readonly deck: Deck;
  private readonly printed: State;

  readonly cards: Card[];
  readonly hand: Card[];
  readonly board: Card[];
  readonly backrow: Card[];
  readonly gy: Card[];
  readonly banished: Card[];
  readonly extra: Card[];
  readonly foes: Card[];
  readonly enemyBackrow: Card[];
  readonly enemyGy: Card[];
  readonly enemyHandCount: number;
  readonly chains: Chain[];

  constructor(state: State, printed: State, memory: Memory, deck: Deck) {
    this.s = state;
    this.printed = printed;
    this.p = state.prompt!;
    this.m = memory;
    this.deck = deck;
    this.cards = state.cards;
    this.hand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.board = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.backrow = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.gy = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.banished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.extra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.enemyBackrow = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.enemyGy = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.enemyHandCount = this.s.counts?.[1]?.hand ?? this.cards.filter(c => c.controller === 1 && c.location === HAND).length;
    this.chains = [...this.m.chains.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  }

  private get myTurn() { return this.s.turnPlayer === 0; }
  private get canBattle() { return this.myTurn && this.s.turn > 1 && this.s.phase === MAIN1 && !this.m.excitonZeroDamage; }
  private get hint() { return typeof this.p.hint === 'number' ? this.p.hint : this.m.hint; }
  private get resolvingChain() { return this.m.resolving !== undefined ? this.m.chains.get(this.m.resolving) : undefined; }
  private get source() {
    return this.resolvingChain?.card ?? this.m.pending?.card.code ?? this.m.procedure?.card.code ?? this.p.card?.code ?? this.p.code;
  }
  private get intent() { return this.resolvingChain?.intent ?? this.m.pending ?? this.m.procedure; }
  private get attacker() {
    if (this.m.battle) {
      const { controller, location, sequence } = this.m.battle.attacker;
      return this.cards.find(c => c.controller === controller && c.location === location && c.sequence === sequence);
    }
    return this.m.attackChoice;
  }
  private get decreeActive() {
    return this.cards.some(c => c.code === C.royalDecree && c.location === SZ && face(c) && live(c));
  }
  private get unicoreActive() {
    return this.board.some(c => c.code === C.unicore && face(c) && live(c));
  }
  private get dancePrincessActive() {
    return this.board.some(c => c.code === C.dancePrincess && face(c) && live(c));
  }
  private get skillDrainActive() {
    return this.cards.some(c => c.code === 82732705 && c.location === SZ && face(c) && live(c));
  }
  private get openMz() {
    const occupied = new Set(this.board.filter(c => (c.sequence ?? 0) < 5).map(c => c.sequence));
    return 5 - occupied.size;
  }
  private get openSz() {
    const occupied = new Set(this.backrow.filter(c => (c.sequence ?? 0) < 5).map(c => c.sequence));
    return 5 - occupied.size;
  }

  private fail(reason: string): never {
    throw new Error(`Nekroz pilot failure (turn ${this.s.turn}, phase ${this.s.phase}, opcode ${this.p.opcode}): ${reason}`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    const decision = { answer, reason };
    this.m.trace.push({
      ...decision, turn: this.s.turn, phase: this.s.phase, opcode: this.p.opcode,
      hint: this.hint, source: this.source, card,
    });
    return decision;
  }

  private detail(raw: Card): Card {
    const found = this.cards.find(c => same(c, raw));
    return found ? { ...found, ...raw, code: artworkCode(raw.code || found.code) } : { ...raw, code: artworkCode(raw.code) };
  }

  private options() {
    const list = this.p.choices;
    if (!list?.length) this.fail('missing native choices');
    return list;
  }

  private used(code: number, effect = 0) {
    return this.m.used.has(`${code}:${effect}`);
  }

  private remainingInDeck(code: number) {
    const total = this.deck.main.filter(x => x === code).length;
    const seen = this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK).length;
    return Math.max(0, total - seen);
  }

  private remainingInExtra(code: number) {
    const total = this.deck.extra.filter(x => x === code).length;
    const seen = this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== EXTRA).length;
    return Math.max(0, total - seen);
  }

  private isFromExtra(c: Card) {
    const key = slot(c);
    if (this.m.knownFromExtra.has(key)) return true;
    if (this.m.knownNotFromExtra.has(key)) return false;
    return isExtraType(c);
  }

  private isFullTribute(c: Card) {
    if (c.code === C.shurit) return true;
    if ((c.code === C.avance || c.code === C.emilia) && c.location === MZ) return true;
    if (c.code === C.phantomOfChaos && c.location === MZ && this.m.copiedAsShurit.has(slot(c))) return true;
    return false;
  }

  private canSummonTrishulaLive() {
    return this.enemyHandCount > 0 && (this.foes.length + this.enemyBackrow.length > 0) && this.enemyGy.length > 0;
  }

  private ritualMaterialValid(ritual: Card, material: Card) {
    if (ritual.code === C.trishula && level(material) === 9) return false;
    if (ritual.code === C.decisiveArmor && level(material) === 10) return false;
    if (ritual.code === C.gungnir && level(material) === 7) return false;
    if (ritual.code === C.valkyrus && level(material) === 8) return false;
    if (ritual.code === C.metaltron && level(material) === 9) return false;
    if (ritual.code === C.brionac && material.code === C.brionac) return false;
    return true;
  }

  private hasUsableKaleidoscopeLine() {
    const rituals = this.hand.filter(c => isRitualMonster(c));
    if (!rituals.length) return false;
    // Check extra deck exact level matches
    for (const ex of this.extra) {
      const lv = level(ex);
      if (lv <= 0) continue;
      if (rituals.some(r => level(r) === lv && this.ritualMaterialValid(r, ex))) return true;
      for (let i = 0; i < rituals.length; i++) {
        for (let j = i + 1; j < rituals.length; j++) {
          if (level(rituals[i]) + level(rituals[j]) === lv &&
              this.ritualMaterialValid(rituals[i], ex) && this.ritualMaterialValid(rituals[j], ex)) {
            return true;
          }
        }
      }
    }
    // Check shurit / full tribute in hand or field
    if (this.hand.some(c => c.code === C.shurit) || this.board.some(c => this.isFullTribute(c))) return true;
    return false;
  }

  private bestRitualScore(r: Card, fromLocation = HAND) {
    let score = 0;
    const enemyExtra = this.foes.filter(f => face(f) && this.isFromExtra(f));
    const maxEnemyAtk = Math.max(0, ...this.foes.map(f => hitStat(f)));
    const faceDownFoes = this.foes.filter(f => !face(f)).length + this.enemyBackrow.filter(f => !face(f)).length;

    if (r.code === C.trishula) {
      if (this.canSummonTrishulaLive() && !this.used(C.trishula, 1)) score += 360;
      else if (this.s.turn === 1) score += 20; // Never waste Trishula as a vanilla 2700 beatstick on Turn 1! Keep in hand as protection!
      else if (maxEnemyAtk <= 2700 && this.s.turn > 1) score += 130;
      else score += 85;
    } else if (r.code === C.unicore) {
      score += 185;
      if (enemyExtra.length > 0 && !this.unicoreActive) score += 120;
      if (this.s.turn === 1 && !this.unicoreActive) score += 105;
      if (this.unicoreActive) score -= 90;
    } else if (r.code === C.brionac) {
      score += 115;
      if (enemyExtra.length > 0 && !this.used(C.brionac, 1)) score += 165 + Math.min(2, enemyExtra.length) * 55;
      if (this.s.turn === 1) score -= 40;
    } else if (r.code === C.decisiveArmor) {
      score += 185;
      if (this.s.turn === 1) score += 85; // 3300 ATK wall is huge on Turn 1 (especially in mirror!)
      if (maxEnemyAtk >= 2700 && maxEnemyAtk <= 3300) score += 85;
      if (faceDownFoes > 0 && !this.used(C.decisiveArmor, 1)) score += 65;
      if (this.canBattle && this.foes.length === 0) score += 75;
    } else if (r.code === C.valkyrus) {
      score += 180;
      if (this.s.turn === 1) score += 80; // 2900 ATK + draw 2 engine
      if (maxEnemyAtk <= 2900 && maxEnemyAtk > 2300) score += 55;
    } else if (r.code === C.gungnir) {
      score += 165;
      if (this.foes.length + this.enemyBackrow.length > 0 && this.hand.filter(isNekroz).length >= 2) score += 75;
      if (this.s.turn === 1 && this.hand.filter(isNekroz).length >= 2) score += 85; // Quick-effect pop on opponent's turn!
    } else if (r.code === C.metaltron) {
      score += 220;
      if (this.s.turn === 1) score += 115; // Top-tier Turn-1 quick-effect banish interruption!
      else if (this.foes.some(f => face(f))) score += 95;
    } else if (r.code === C.clausolas) {
      score += 110;
      if (enemyExtra.length > 0) score += 90;
      if (this.s.turn === 1 && !has(this.board, C.clausolas)) score += 70;
    }
    if (fromLocation === GY) score += 35; // Cycle reviving from GY saves hand cards
    if (fromLocation === BANISHED) score += 45; // Divine Mirror from banished
    return score;
  }

  private publicContext() {
    return {
      enemyUsed: this.m.enemyUsed,
      chains: this.chains,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      cards: this.cards,
      lp: this.s.lp,
      plannedSpecialSummons: this.hand.some(x => NEKROZ_SPELLS.has(x.code)),
    };
  }

  private removalContext(mode: RemovalMode = 'destroy', targeted = true) {
    return {
      mode,
      targeted,
      cards: this.cards,
      chains: this.chains,
      enemyUsed: this.m.enemyUsed,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      lp: this.s.lp,
    };
  }

  private threat(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(c, this.m.enemyUsed, this.removalContext(mode, targeted));
  }

  private utilityFrame(): UtilityFrame {
    return {
      cards: this.cards,
      chains: this.chains,
      used: this.m.used,
      enemyUsed: this.m.enemyUsed,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      turn: this.s.turn,
      lp: this.s.lp,
      plannedSpecialSummons: this.hand.some(x => NEKROZ_SPELLS.has(x.code)),
    };
  }

  private keepValue(c: Card): number {
    if (c.location === MZ) {
      let base = atk(c) / 10 + 100;
      if (c.code === C.unicore && live(c)) base += 180;
      if (c.code === C.metaltron && live(c)) base += 160;
      if (c.code === C.dancePrincess && live(c)) base += 110;
      if (c.code === C.clausolas && live(c)) base += 100;
      if (c.code === C.gungnir && live(c)) base += 110;
      if (c.code === C.decisiveArmor) base += 120;
      if (c.code === C.valkyrus) base += 110;
      if (c.code === C.trishula) base += 90;
      if (c.code === C.arcLight && live(c)) base += 200;
      if (c.code === C.shurit || c.code === C.avance || c.code === C.emilia) base -= 40;
      if (c.code === C.senju || c.code === C.manju || c.code === C.diviner) base -= 60;
      return base;
    }
    if (c.location === HAND) {
      if (c.code === C.shurit) return 90; // Want to tribute Shurit!
      if (c.code === C.trishula) return this.canSummonTrishulaLive() ? 240 : 190;
      if (c.code === C.brionac && !this.used(C.brionac, 0)) return 260;
      if (c.code === C.clausolas && !this.used(C.clausolas, 0)) return 245;
      if (c.code === C.unicore) return 220;
      if (c.code === C.valkyrus) return 210;
      if (c.code === C.gungnir) return 185;
      if (c.code === C.decisiveArmor) return 175;
      if (c.code === C.metaltron) return 215;
      if (NEKROZ_SPELLS.has(c.code)) return 230;
      if (c.code === C.ash || c.code === C.maxx || c.code === C.imperm || c.code === C.veiler || c.code === C.called) return 220;
      if (c.code === C.avance || c.code === C.emilia || c.code === C.diviner) return 210;
      if (c.code === C.manju || c.code === C.senju) return 150;
      if (c.code === C.dancePrincess) return 120;
      return 110;
    }
    if (c.location === GY) {
      if (c.code === C.shurit) return 40; // Great to banish for Mirror
      if (NEKROZ_SPELLS.has(c.code)) return 140; // Graveyard search fuel
      return 70;
    }
    return 100;
  }

  private searchValue(c: Card): number {
    const hasSpell = this.hand.some(x => NEKROZ_SPELLS.has(x.code));
    const hasKaleido = has(this.hand, C.kaleidoscope);
    const hasMirror = has(this.hand, C.mirror);
    const hasCycle = has(this.hand, C.cycle);
    const hasDivine = has(this.hand, C.divineMirror);
    const hasShurit = has(this.hand, C.shurit) || this.board.some(x => this.isFullTribute(x));
    const hasUnicore = has(this.hand, C.unicore);
    const hasTrishula = has(this.hand, C.trishula);
    const hasBrionac = has(this.hand, C.brionac);
    const hasClausolas = has(this.hand, C.clausolas);
    const hasArcLightInExtra = this.extra.some(x => x.code === C.arcLight);
    const hasRitualInHand = this.hand.some(x => isRitualMonster(x));
    const hasNekrozInGy = this.gy.some(x => isNekrozMonster(x));
    const hasRitualInGy = this.gy.some(x => isRitualMonster(x));
    const hasWarriorInGyOrField = [...this.board, ...this.gy].some(x => isNekrozMonster(x) && Boolean(race(x) & WARRIOR));

    const needSpell = !hasSpell && !hasClausolas;
    const canSearchSpellViaClaus = !this.used(C.clausolas, 0);

    // Gap-aware priority: if we have NO ritual spell in hand, prioritize Clausolas (searches any Nekroz spell!) or Emilia (if summonable) or Brionac (into Clausolas)
    if (c.code === C.clausolas) {
      if (needSpell && canSearchSpellViaClaus) return 450;
      if (!hasSpell && !hasClausolas) return 380;
      if (!hasClausolas && hasKaleido && hasTrishula && this.extra.some(x => level(x) === 12)) return 290;
      return hasClausolas ? 80 : 185;
    }
    if (c.code === C.brionac) {
      if (needSpell && !canSearchSpellViaClaus && !hasBrionac && !this.used(C.brionac, 0)) return 410;
      if (!hasBrionac && !this.used(C.brionac, 0)) return hasSpell ? 355 : 400;
      if (this.foes.some(f => face(f) && this.isFromExtra(f))) return 270;
      return 120;
    }
    if (c.code === C.unicore) {
      if (needSpell && canSearchSpellViaClaus) return 220; // Don't brick by grabbing Unicore when we have no Ritual Spell!
      if (!hasUnicore && hasArcLightInExtra && (hasKaleido || hasClausolas || hasSpell)) return 390;
      if (!hasUnicore && this.gy.some(x => x.code === C.brionac || x.code === C.shurit)) return 270;
      return hasUnicore ? 90 : 210;
    }
    if (c.code === C.shurit) {
      if (!hasShurit) return (hasSpell || hasRitualInHand) ? 360 : 270;
      return 100;
    }
    if (c.code === C.emilia) {
      if (!has(this.hand, C.emilia) && hasWarriorInGyOrField && !this.used(C.emilia, 0)) return 435;
      return !has(this.hand, C.emilia) && !this.m.lastNormal ? 310 : 120;
    }
    if (c.code === C.avance) {
      return !this.m.lastNormal && !has(this.hand, C.avance) ? 350 : 140;
    }
    if (c.code === C.trishula) {
      const untargetableBoss = this.foes.some(f => face(f) && (atk(f) >= 3000 || !publicMonsterTargetable(f, this.publicContext())));
      if (!hasTrishula && this.canSummonTrishulaLive() && (hasMirror || hasShurit || hasDivine)) return 405;
      if (!hasTrishula && untargetableBoss) return 365;
      if (!hasTrishula && this.s.turn === 1 && this.board.length > 0) return 295; // Hand protection!
      if (!hasTrishula) return 230;
      return 110;
    }
    if (c.code === C.valkyrus) {
      if (!has(this.hand, C.valkyrus)) return hasShurit ? 310 : 265;
      return 115;
    }
    if (c.code === C.metaltron) {
      if (!has(this.hand, C.metaltron) && (hasShurit || hasDivine || hasMirror)) return 375;
      if (!has(this.hand, C.metaltron)) return 300;
      return 115;
    }
    if (c.code === C.decisiveArmor) {
      const bigFoe = this.foes.some(f => hitStat(f) >= 2700);
      const hugeFoe = this.foes.some(f => hitStat(f) >= 3300);
      if (hugeFoe && has(this.board, C.decisiveArmor)) return 340; // Hand +1000 boost beats 4000 ATK Chaos MAX!
      if (!has(this.hand, C.decisiveArmor) && (bigFoe || hasShurit || hasMirror)) return hugeFoe ? 330 : 250;
      return 130;
    }
    if (c.code === C.gungnir) {
      if (!has(this.hand, C.gungnir)) return 200;
      return 95;
    }
    if (c.code === C.dancePrincess) {
      if (!has(this.hand, C.dancePrincess) && this.banished.some(x => isNekrozMonster(x) && x.code !== C.dancePrincess)) return 210;
      return !this.m.lastNormal && !has(this.hand, C.dancePrincess) ? 160 : 75;
    }
    // Spells
    if (c.code === C.kaleidoscope) {
      if (!hasKaleido && !this.used(C.kaleidoscope, 0) && hasArcLightInExtra && (hasUnicore || !hasRitualInHand)) return 355;
      if (!hasKaleido && !this.used(C.kaleidoscope, 0) && this.extra.length > 0) return 280;
      return 110;
    }
    if (c.code === C.divineMirror) {
      if (!hasDivine && !this.used(C.divineMirror, 0)) return 345;
      return 120;
    }
    if (c.code === C.mirror) {
      if (!hasMirror && !this.used(C.mirror, 0) && (hasShurit || hasNekrozInGy)) return 340;
      if (!hasMirror && !this.used(C.mirror, 0)) return 270;
      return 105;
    }
    if (c.code === C.cycle) {
      if (!hasCycle && !this.used(C.cycle, 0) && hasRitualInGy && (hasShurit || this.hand.some(x => isMonster(x)))) return 330;
      if (!hasCycle && !this.used(C.cycle, 0)) return 210;
      return 90;
    }
    if (c.code === C.ecclesia) return !has(this.hand, C.ecclesia) ? 260 : 100;
    if (c.code === C.maximus) return !has(this.hand, C.maximus) && this.gy.some(isExtraType) ? 290 : 180;
    if (c.code === C.fleurdelis) return 220;
    if (c.code === C.punishment) return 200;
    return 100;
  }

  private reflects(c: Card) {
    return face(c) && live(c) && REFLECT_DAMAGE_MONSTERS.has(c.code);
  }

  private attackTarget(attacker: Card, defender: Card, replay = false): number {
    if (this.reflects(defender) || !attackPosition(attacker) || !replay && this.m.attacked.has(slot(attacker))) return -1000;
    const a = atk(attacker);
    const hasDecisiveBoost = !this.used(C.decisiveArmor, 0) && has(this.hand, C.decisiveArmor) && isNekroz(attacker);
    const effA = a + (hasDecisiveBoost ? 1000 : 0);
    const target = { ...defender, attack: atk(defender), defense: def(defender) };
    const context = this.removalContext('destroy', false);
    const baseVal = publicBattleAttackValue({ ...attacker, attack: a }, target, context);
    if (baseVal >= 0) return 150 + baseVal;
    if (hasDecisiveBoost) {
      const boosted = publicBattleAttackValue({ ...attacker, attack: effA }, target, context);
      if (boosted >= 0) return 140 + boosted;
    }
    const defending = !attackPosition(defender);
    const power = defender.code ? (defending ? def(defender) : atk(defender)) : 1850;
    if (!defending && a === power && this.keepValue(attacker) < this.threat(defender) * 0.85) return 120;
    return -200;
  }

  private attackScore(attacker: Card, followUp = false): number {
    if (!attackPosition(attacker) || !followUp && this.m.attacked.has(slot(attacker))) return -1000;
    if (attacker.code === C.phantomOfChaos && !this.foes.length) return -100; // 0 battle damage
    if (!this.foes.length) return atk(attacker) > 0 ? 250 + atk(attacker) / 10 : -50;
    if (attacker.direct && atk(attacker) >= this.s.lp[1]) return 500;
    return Math.max(...this.foes.map(f => this.attackTarget(attacker, f, followUp)));
  }

  private divineRituals() {
    return [...this.hand, ...this.banished.filter(face)].filter(isRitualMonster);
  }

  private ritualPayoff(ritual: Card) {
    return this.bestRitualScore(ritual, ritual.location) +
      (ritual.code === C.trishula && this.canSummonTrishulaLive() ? 90 : 0) +
      (ritual.code === C.unicore && !this.unicoreActive && this.foes.some(c => face(c) && this.isFromExtra(c)) ? 65 : 0);
  }

  private divineMaterialCost(ritual: Card) {
    const tributes = [...this.hand, ...this.board.filter(face)].filter(c =>
      !same(c, ritual) && isMonster(c) && this.ritualMaterialValid(ritual, c));
    const target = level(ritual), cost = Array<number>(target + 1).fill(Infinity);
    cost[0] = 0;
    for (const c of tributes) {
      const lv = level(c);
      if (lv <= 0) continue;
      const value = Math.max(30, this.keepValue(c) / 2 - (this.isFullTribute(c) ? 55 : 0));
      const totals = cost.slice();
      for (let n = 0; n < target; n++) {
        const contribution = this.isFullTribute(c) ? target : lv;
        const sum = Math.min(target, n + contribution);
        cost[sum] = Math.min(cost[sum], totals[n] + value);
      }
    }
    const send = this.extra.filter(c => isNekrozMonster(c) && this.ritualMaterialValid(ritual, c));
    for (const c of send) {
      const totals = cost.slice();
      for (let n = 0; n < target; n++) {
        const sum = Math.min(target, n + level(c));
        cost[sum] = Math.min(cost[sum], totals[n] + 35);
      }
    }
    return cost[target];
  }

  private baronneLine() {
    if (this.s.turn <= this.m.extraLockThrough || this.unicoreActive || !has(this.extra, C.baronne)) return false;
    const levels = this.board.filter(c => face(c) && level(c) === 4 && !(type(c) & 0x1000));
    const normal = (this.p.choices ?? []).some(o => o.label === L.normal && o.card?.code === C.diviner);
    return levels.length > 0 && (this.board.some(c => c.code === C.diviner && face(c) &&
      (level(c) === 6 || !this.used(C.diviner) && live(c) && has(this.extra, C.arcLight))) ||
      normal && has(this.extra, C.arcLight));
  }

  private avanceRecovery() {
    return new Set(this.banished.filter(c => face(c) && isNekroz(c)).map(c => c.code)).size;
  }

  private valkyrusTributeValue(c: Card) {
    if (this.m.searchLock || c.controller !== 0 || !isMonster(c) || ![HAND, MZ].includes(c.location)) return -Infinity;
    const recovered = c.code === C.avance && !this.m.avanceRecycleUsed ? this.avanceRecovery() : 0;
    const spentBody = c.location === MZ && !isRitualMonster(c) &&
      [C.senju, C.manju, C.avance, C.emilia, C.diviner].some(code => code === c.code) &&
      !(c.code === C.diviner && this.baronneLine());
    return 130 - this.keepValue(c) * (spentBody ? 0.45 : 0.8) +
      recovered * 75 + (c.code === C.shurit && !this.used(C.shurit, 1) ? 80 : 0);
  }

  private activation(c: Card, effect: number, description: number, trigger = false): number {
    const score = this.activationBase(c, effect, description, trigger);
    if (score <= 0 || this.m.searchLock || !this.m.drawTaxes.size) return score;
    let locations: number[] = [];
    let payoff = 0;
    if (NEKROZ_SPELLS.has(c.code) && c.location !== GY && effect !== 1) {
      const pool = c.code === C.divineMirror ? this.divineRituals().filter(r => Number.isFinite(this.divineMaterialCost(r))) :
        c.code === C.cycle ? [...this.hand, ...this.gy].filter(isRitualMonster) : this.hand.filter(isRitualMonster);
      locations = pool.map(r => r.location);
      payoff = Math.max(0, ...pool.map(r => this.ritualPayoff(r))) - 180;
    } else if ([C.emilia, C.ecclesia, C.maximus, C.fleurdelis].some(code => code === c.code) && c.location === HAND) {
      locations = [HAND];
      payoff = c.code === C.fleurdelis && !this.myTurn ? 160 : 0;
    } else if (c.code === C.avance && effect === 0) {
      locations = [DECK];
    } else if (c.code === C.trias && c.location === GY) {
      locations = [GY];
    }
    const draws = Math.min(...locations.map(location => summonDrawCost(this.m.drawTaxes, location)));
    if (!locations.length || !draws) return score;
    if (this.unicoreActive && payoff < 120 * draws) return -100;
    return score - 85 * draws;
  }

  private activationBase(c: Card, effect: number, description: number, trigger = false): number {
    const d = artworkDescription(description);
    const topChain = this.chains[this.chains.length - 1];
    const enemyChaining = Boolean(topChain && topChain.owner === 1 && !topChain.disabled);
    const ownChaining = Boolean(topChain && topChain.owner === 0 && !topChain.disabled);
    if (this.m.searchLock && (
      [C.rota, C.prep, C.nadir, C.senju, C.manju].some(code => code === c.code) ||
      c.code === C.emilia && c.location !== HAND || c.code === C.ecclesia && c.location !== HAND ||
      (c.code === C.clausolas || c.code === C.brionac) && c.location === HAND ||
      c.code === C.arcLight && c.location === GY || c.code === C.shurit ||
      NEKROZ_SPELLS.has(c.code) && (c.location === GY || effect === 1))) return -100;

    // Avoid activating Spells/Traps in a resolved Infinite Impermanence column
    if (c.location === SZ && c.sequence !== undefined && c.sequence < 5 && this.m.impermColumns.has(c.sequence)) return -500;
    if (c.location === HAND && Boolean(type(c) & (SPELL | TRAP)) && !(type(c) & 0x80000) && this.m.impermColumns.size > 0 &&
        ![0, 1, 2, 3, 4].some(seq => !this.m.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq))) {
      return -500;
    }

    // Never pointlessly chain Quick-Play spells or traps onto our own chain link!
    if (ownChaining && (c.code === C.divineMirror || c.code === C.mst || c.code === C.imperm || c.code === C.called || c.code === C.royalDecree)) {
      return -500;
    }

    // 1. Handtraps & Shared Utility
    if (c.code === C.ash || c.code === C.maxx || c.code === C.veiler || c.code === C.imperm || c.code === C.called) {
      if (c.code === C.imperm && this.decreeActive) return -500;
      if (c.code === C.maxx) {
        if (this.myTurn || this.m.searchLock) return -500;
        if (enemyChaining && publicEffectSpecialSummons(topChain)) return 340;
        if (this.s.phase === MAIN1) return 180;
        return -100;
      }
      if (c.code === C.called) {
        const effTarget = calledEffectTarget(c, this.utilityFrame());
        if (effTarget !== undefined) return 310;
        const revTarget = calledRevivalTargetInstance(c, this.utilityFrame());
        if (revTarget !== undefined) return 260;
        return -100;
      }
      const score = standardHandTrapScore(c, this.utilityFrame(), {
        stopDraw: () => true,
        protectBoard: this.board.length > 0,
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
      });
      if (score !== undefined && score > 0) return score + 100;
      return -100;
    }

    // 2. Mandatory / Free advantage triggers
    if (c.code === C.arcLight) {
      if (c.location === GY || effect === 1 || d === id(C.arcLight, 1)) return 450; // Free ritual search!
      // On-field omni-negate
      if (enemyChaining && !publicActivationNegationProtected(topChain, this.publicContext())) {
        const val = assessPublicEffect(topChain, this.publicContext()).priority;
        if (val >= 70) return 320 + val;
      }
      return -100;
    }
    if (c.code === C.shurit) return 450; // Free warrior Nekroz search on tribute!
    if (c.code === C.senju || c.code === C.manju) return 430;
    if (c.code === C.diviner) return 440;
    if (c.code === C.avance) {
      if (effect === 1 || c.location === GY || d === id(C.avance, 1)) {
        return !this.m.avanceRecycleUsed && this.banished.some(x => face(x) && isNekroz(x)) ? 420 : -50;
      }
      return 430;
    }
    if (c.code === C.emilia) {
      if (c.location === HAND && (effect === 0 || d === id(C.emilia, 0))) {
        return this.openMz > 0 ? 330 : -100;
      }
      return 430; // On summon search
    }
    if (c.code === C.dancePrincess && (trigger || c.location === GY)) {
      return this.banished.some(x => isNekrozMonster(x) && x.code !== C.dancePrincess) ? 390 : -100;
    }
    if (c.code === C.ntss && (c.location === GY || trigger)) {
      return (this.foes.length + this.enemyBackrow.length > 0) ? 400 : -200;
    }
    if (c.code === C.garura && (c.location === GY || trigger)) return this.m.searchLock ? -100 : 440;
    if (c.code === C.ecclesia) {
      if (c.location === HAND) return this.openMz > 0 ? 310 : -100;
      return 410;
    }
    if (c.code === C.maximus) {
      if (c.location === HAND) return this.openMz > 0 && this.gy.some(isExtraType) ? 320 : -100;
      return this.extra.length >= 2 ? this.baronneLine() ? 205 : 360 : -100;
    }

    // 3. Hand discard searchers & starters (Main Phase)
    if (c.code === C.rota) return (this.remainingInDeck(C.shurit) > 0 || this.remainingInDeck(C.avance) > 0) ? 380 : -100;
    if (c.code === C.prep) return 395;
    if (c.code === C.nadir) {
      if (!this.extra.length) return -100;
      return this.baronneLine() ? 210 : 375;
    }

    if (c.code === C.brionac && c.location === HAND && (effect === 0 || d === id(C.brionac, 0))) {
      // Discard Brionac to search Nekroz monster
      return this.myTurn ? 360 : -100;
    }
    if (c.code === C.clausolas && c.location === HAND && (effect === 0 || d === id(C.clausolas, 0))) {
      // Discard Clausolas to search Nekroz spell
      const needSpell = !this.hand.some(x => NEKROZ_SPELLS.has(x.code)) || !has(this.hand, C.kaleidoscope);
      return this.myTurn ? (needSpell ? 355 : 230) : -100;
    }
    if (c.code === C.unicore && c.location === HAND) {
      // Discard Unicore to recover Nekroz card from GY — only if we have a good GY target and aren't better off summoning Unicore!
      const gyTargets = this.gy.filter(x => isNekroz(x) && x.code !== C.unicore);
      if (!gyTargets.length) return -100;
      const canKaleidoUnicore = has(this.hand, C.kaleidoscope) && !this.used(C.kaleidoscope, 0) && this.extra.some(x => x.code === C.arcLight);
      if (canKaleidoUnicore) return -60; // Prefer summoning Unicore via Kaleidoscope + Arc Light!
      const hasHighValueGy = gyTargets.some(x => x.code === C.shurit || x.code === C.brionac || NEKROZ_SPELLS.has(x.code) || x.code === C.trishula);
      return hasHighValueGy ? 245 : 140;
    }

    // 4. Ritual Spells (Hand activation vs GY search)
    if (NEKROZ_SPELLS.has(c.code)) {
      if (c.location === GY || effect === 1 || (c.code === C.divineMirror && d === id(C.divineMirror, 1))) {
        // GY banish search for Nekroz spell (free +1 when board is empty, or Divine Mirror anytime)
        return 350;
      }
      // Hand/Field Ritual Summon
      if (c.code === C.kaleidoscope) {
        if (this.hasUsableKaleidoscopeLine()) return 325;
        return 260;
      }
      if (c.code === C.divineMirror) {
        if (this.myTurn) {
          // If we already have a strong Turn-1 board and Trishula/Metaltron in hand, prefer setting Divine Mirror for opponent's turn disruption!
          const alreadyEstablished = this.s.turn === 1 && this.board.some(m => m.code === C.unicore || m.code === C.metaltron || m.code === C.clausolas);
          if (alreadyEstablished && this.openSz > 0 && has(this.hand, C.trishula)) return -60;
          return 315;
        }
        // Quick-play on opponent's Main Phase: summon Trishula or Unicore or Metaltron as disruption!
        const available = this.divineRituals().filter(r => Number.isFinite(this.divineMaterialCost(r)));
        if (has(available, C.trishula) && this.canSummonTrishulaLive()) return 365;
        if (has(available, C.unicore) && !this.unicoreActive && this.foes.some(f => face(f) && this.isFromExtra(f))) return 340;
        if (has(available, C.metaltron) && this.foes.some(f => face(f))) return 330;
        return -80;
      }
      if (c.code === C.mirror) return 305;
      if (c.code === C.cycle) return 295;
    }

    // 5. Nekroz Ritual Monster Hand & Field Effects
    if (c.code === C.trishula) {
      if (c.location === HAND && (effect === 0 || d === id(C.trishula, 0))) {
        // Negate targeting effect on our Nekroz monster!
        return enemyChaining ? 390 : -100;
      }
      if (c.location === MZ && (trigger || effect === 1 || d === id(C.trishula, 1))) {
        // On Ritual Summon banish 1 hand, 1 field, 1 GY!
        return this.canSummonTrishulaLive() ? 460 : -100;
      }
    }
    if (c.code === C.valkyrus) {
      if (c.location === HAND && (effect === 0 || d === id(C.valkyrus, 0))) {
        // End Battle Phase on opponent attack
        const incomingAtk = this.attacker ? atk(this.attacker) : 0;
        const defCard = this.m.battle?.defender
          ? this.cards.find(x => slot(x) === slot(this.m.battle!.defender!))
          : undefined;
        if (defCard && defCard.controller === 0) {
          const defStat = hitStat(defCard);
          const lethal = attackPosition(defCard) && incomingAtk - defStat >= this.s.lp[0];
          const destroyed = attackPosition(defCard) ? incomingAtk >= defStat : incomingAtk > defStat;
          if (lethal || destroyed && (this.board.length === 1 || isRitualMonster(defCard) || this.keepValue(defCard) >= 260)) {
            return 360;
          }
          return -80;
        }
        const ownBest = Math.max(0, ...this.board.map(m => hitStat(m)));
        if (!this.board.length || incomingAtk >= this.s.lp[0] ||
            (this.m.battle && !this.m.battle.defender && incomingAtk >= 1500) ||
            (!this.m.battle && incomingAtk >= ownBest)) return 360;
        return -80;
      }
      if (c.location === MZ && this.myTurn) {
        const remaining = this.s.counts?.[0]?.[DECK] ?? Infinity;
        const gain = ranked([...this.hand, ...this.board], x => this.valkyrusTributeValue(x))
          .slice(0, Math.min(2, remaining)).reduce((total, x) => total + Math.max(0, x.score), 0);
        return gain > 0 ? 210 + Math.min(gain, 155) : -80;
      }
    }
    if (c.code === C.gungnir) {
      if (c.location === HAND) {
        // Protect a Nekroz monster from battle/effect destruction
        if (enemyChaining && (publicEffectClearsBoard(topChain) || assessPublicEffect(topChain, this.publicContext()).priority >= 50)) {
          return 310;
        }
        if (inBattlePhase(this.s.phase)) {
          const defCard = this.m.battle?.defender
            ? this.cards.find(x => slot(x) === slot(this.m.battle!.defender!))
            : undefined;
          const attCard = this.attacker;
          if (defCard && defCard.controller === 0 && isNekroz(defCard) && attCard && atk(attCard) >= hitStat(defCard)) {
            return 330;
          }
        }
        return -120;
      }
      if (c.location === MZ) {
        // Discard 1 Nekroz card to destroy 1 card on field (Quick Effect!)
        const bestTarget = this.bestDestructionTarget();
        if (!bestTarget) return -150;
        const discardables = this.hand.filter(x => isNekroz(x));
        if (!discardables.length) return -150;
        if (!this.myTurn) {
          return bestTarget.score >= 60 ? 290 + bestTarget.score / 4 : -80;
        }
        return bestTarget.score >= 80 && discardables.length >= 2 ? 235 : (bestTarget.score >= 120 ? 255 : -60);
      }
    }
    if (c.code === C.decisiveArmor) {
      if (c.location === HAND) {
        // +1000 ATK/DEF boost during battle/damage step
        if (inBattlePhase(this.s.phase)) {
          const att = this.attacker;
          const defTarget = this.m.battle?.defender
            ? this.cards.find(x => slot(x) === slot(this.m.battle!.defender!))
            : undefined;
          if (att && att.controller === 0 && isNekroz(att)) {
            if (!defTarget && atk(att) + 1000 >= this.s.lp[1] && atk(att) < this.s.lp[1]) return 420; // Lethal!
            if (defTarget && !this.reflects(defTarget) && atk(att) <= hitStat(defTarget) && atk(att) + 1000 > hitStat(defTarget)) return 360;
          }
          if (defTarget && defTarget.controller === 0 && isNekroz(defTarget) && att) {
            if (hitStat(defTarget) <= atk(att) && hitStat(defTarget) + 1000 > atk(att)) return 350;
          }
        }
        return -150;
      }
      if (c.location === MZ) {
        // Destroy & banish 1 Set card opponent controls
        const setFoes = [...this.foes, ...this.enemyBackrow].filter(x => !face(x) && publicMonsterTargetable(x, this.publicContext()));
        return setFoes.length > 0 ? 290 : -150;
      }
    }
    if (c.code === C.brionac && c.location === MZ) {
      // Bounce up to 2 monsters Special Summoned from Extra Deck
      const extraFoes = this.foes.filter(f => face(f) && this.isFromExtra(f) && publicMonsterTargetable(f, this.publicContext()));
      return extraFoes.length > 0 ? 330 : -150;
    }
    if (c.code === C.clausolas && c.location === MZ) {
      // Quick Effect: reduce ATK of 1 Extra Deck monster to 0 & negate its effects
      const extraFoes = this.foes.filter(f => face(f) && this.isFromExtra(f) && publicMonsterTargetable(f, this.publicContext()) &&
        (live(f) || atk(f) > 0));
      if (!extraFoes.length) return -150;
      if (enemyChaining && topChain.location === MZ && !publicFieldEffectAlreadyNegated(topChain, this.cards)) {
        const src = this.foes.find(f => f.sequence === topChain.sequence && this.isFromExtra(f) && publicMonsterTargetable(f, this.publicContext()));
        if (src) return 360;
      }
      if (!this.myTurn && (inBattleStep(this.s.phase) || this.s.phase === DAMAGE) && this.attacker && this.attacker.controller === 1 && this.isFromExtra(this.attacker)) {
        return 350;
      }
      if (this.myTurn && extraFoes.some(f => atk(f) >= 1800)) return 290;
      return !this.myTurn && extraFoes.some(f => atk(f) >= 2000) ? 260 : -80;
    }
    if (c.code === C.metaltron) {
      if (c.location === HAND) {
        // Do NOT waste Metaltron by placing it into the Pendulum Zone unless we specifically have no ritual line and opponent has dangerous backrow
        return -200;
      }
      if (c.location === SZ) {
        // Pendulum effect: banish 1 S/T when Nekroz card is banished
        return this.enemyBackrow.length > 0 ? 340 : -150;
      }
      if (c.location === MZ) {
        const targetable = this.foes.filter(f => face(f) && publicMonsterTargetable(f, this.publicContext()));
        if (!targetable.length) return -150;
        if (!this.myTurn) {
          if (enemyChaining && topChain.location === MZ) return 360;
          if (targetable.some(f => this.threat(f) >= 65 || atk(f) >= 1800)) return 315;
          return -60;
        }
        return targetable.some(f => this.threat(f) >= 95 || atk(f) >= 2400) ? 285 : -80;
      }
    }

    // 6. Phantom of Chaos, Exciton, Spells & Traps
    if (c.code === C.phantomOfChaos && c.location === MZ) {
      if (this.gy.some(x => x.code === C.shurit)) return 310;
      if (this.gy.some(x => x.code === C.brionac || x.code === C.decisiveArmor || x.code === C.gungnir)) return 220;
      return -100;
    }
    if (c.code === C.exciton && c.location === MZ) {
      const enemyPower = [...this.foes, ...this.enemyBackrow].reduce((sum, x) =>
        sum + Math.max(0, this.threat(x, 'destroy', false)), 0);
      const ownPower = this.board.filter(x => !same(x, c) && x.destructible !== false)
        .reduce((sum, x) => sum + this.keepValue(x) / 2, 0) +
        this.backrow.reduce((sum, x) => sum + (x.code === C.divineMirror || x.code === C.punishment ? 135 : 60), 0);
      const imminentLethal = !this.myTurn && inBattlePhase(this.s.phase) &&
        this.attacker?.controller === 1 && atk(this.attacker) >= this.s.lp[0] &&
        !this.m.battle?.defender && this.threat(this.attacker, 'destroy', false) > 0;
      return imminentLethal || enemyPower >= ownPower + 110 ? 300 + Number(!this.myTurn) * 50 : -150;
    }
    if (c.code === C.abyssDweller && c.location === MZ) {
      if (!this.myTurn && (this.s.phase === MAIN1 || enemyChaining)) return 310;
      return -100;
    }
    if (c.code === C.darkHole) {
      if (this.foes.length === 0) return -300;
      const enemyScore = this.foes.reduce((s, x) => s + this.threat(x), 0);
      const ownScore = this.board.reduce((s, x) => s + this.keepValue(x), 0);
      if (this.board.length === 0 && enemyScore >= 90) return 310;
      if (enemyScore > ownScore + 120 && !this.board.some(x => x.code === C.unicore && atk(x) > Math.max(0, ...this.foes.map(hitStat)))) {
        return 250;
      }
      return -200;
    }
    if (c.code === C.duster || c.code === C.lightningStorm) {
      if (this.enemyBackrow.length >= 1) return 340;
      if (c.code === C.lightningStorm && this.foes.some(f => attackPosition(f))) return 320;
      return -200;
    }
    if (c.code === C.mst) {
      const target = this.bestMstTarget();
      if (!target) return -200;
      if (enemyChaining && topChain.location === SZ && (isTrap(projected(topChain.card, SZ)) || publicEffectClearsBackrow(topChain) || publicEffectClearsBoard(topChain))) {
        return 290;
      }
      if (!this.myTurn && this.s.phase === END) return 260;
      if (this.myTurn && target.score >= 85) return 245;
      return -100;
    }
    if (c.code === C.royalDecree) {
      if (this.decreeActive) return -300;
      if (enemyChaining && isTrap(projected(topChain.card, SZ))) return 380;
      if (!this.myTurn && this.enemyBackrow.length > 0 && this.s.phase === MAIN1) return 220;
      if (this.myTurn && this.enemyBackrow.length > 0) return 260;
      return -100;
    }
    if (c.code === C.baronne && c.location === MZ) {
      if (effect === 1 && enemyChaining && !publicActivationNegationProtected(topChain, this.publicContext())) {
        const val = assessPublicEffect(topChain, this.publicContext()).priority;
        if (val >= 65) return 340 + val;
      }
      if (effect === 0 && this.myTurn && this.bestDestructionTarget()) return 290;
      return -100;
    }
    if (c.code === C.punishment) {
      if (this.decreeActive) return -500;
      if (!this.myTurn && this.foes.some(f => face(f) && publicMonsterTargetable(f, this.publicContext()) &&
          this.extra.some(c => atk(c) >= atk(f)))) return 295;
      return -100;
    }
    if (c.code === C.fleurdelis) {
      if (d === id(C.fleurdelis, 2) || effect === 2) {
        return this.foes.some(f => face(f) && live(f)) ? 300 : -150;
      }
      if (c.location === HAND) {
        if (!this.myTurn && this.foes.some(f => face(f) && live(f))) return 320;
        return this.myTurn && this.canBattle ? 260 : -100;
      }
    }
    if (c.code === C.trias) {
      return this.board.some(x => x.code === C.diviner || x.code === C.senju || x.code === C.manju) ? 260 : -100;
    }

    // Default fallback for any other legal activation
    return trigger ? 200 : (this.myTurn ? 120 : -80);
  }

  private bestDestructionTarget() {
    const candidates = [...this.foes, ...this.enemyBackrow].filter(c => publicMonsterTargetable(c, this.publicContext()));
    if (!candidates.length) return undefined;
    const best = ranked(candidates, c => {
      if (c.location === MZ) return this.threat(c);
      return face(c) ? 110 : 75;
    })[0];
    return best;
  }

  private bestMstTarget() {
    const candidates = this.enemyBackrow.filter(c => publicMonsterTargetable(c, this.publicContext()));
    if (!candidates.length) return undefined;
    return ranked(candidates, c => {
      if (c.code === 82732705 || c.code === C.royalDecree) return 180; // Skill Drain / Decree
      if (face(c)) return 120;
      return 85;
    })[0];
  }

  private normalSummonScore(c: Card): number {
    const guarded = guardNormalSummon(c.code, level(c));
    if (guarded !== undefined) return guarded;
    if (this.m.searchLock && [C.senju, C.manju, C.ecclesia, C.emilia].some(code => code === c.code))
      return this.board.length ? -100 : 75;
    if (c.code === C.avance) return 350;
    if (c.code === C.diviner) return 345;
    if (c.code === C.manju) return 340;
    if (c.code === C.senju) return 325;
    if (c.code === C.emilia) return 310;
    if (c.code === C.phantomOfChaos) {
      return this.gy.some(x => x.code === C.shurit) && this.hand.some(x => NEKROZ_SPELLS.has(x.code)) ? 315 : 80;
    }
    if (c.code === C.dancePrincess) {
      // Great when we're about to Ritual Summon so opponent can't respond or target!
      const hasSpell = this.hand.some(x => NEKROZ_SPELLS.has(x.code));
      return hasSpell ? 265 : 155;
    }
    if (c.code === C.ecclesia) return 240;
    if (c.code === C.shurit) return 50; // Prefer keeping Shurit in hand unless desperate
    return -100;
  }

  private specialSummonScore(c: Card): number {
    if (c.location === EXTRA && this.s.turn <= this.m.extraLockThrough) return -100;
    const score = this.specialSummonBase(c);
    if (score <= 0 || this.m.searchLock) return score;
    const draws = summonDrawCost(this.m.drawTaxes, c.location);
    return draws && this.unicoreActive ? -100 : score - 85 * draws;
  }

  private specialSummonBase(c: Card): number {
    if (c.code === C.exciton) {
      const enemyCount = this.enemyHandCount + this.foes.length + this.enemyBackrow.length;
      const ownCount = this.hand.length + this.board.length + this.backrow.length;
      const enemyPower = this.foes.reduce((s, x) => s + this.threat(x), 0) + this.enemyBackrow.length * 50;
      if (enemyCount > ownCount - 1 && enemyPower >= 150) return 310;
      return -150;
    }
    if (c.code === C.abyssDweller) {
      const lv4NonRitual = this.board.filter(x => level(x) === 4 && !isRitualMonster(x));
      return lv4NonRitual.length >= 2 && this.s.turn === 1 ? 260 : -80;
    }
    if (c.code === C.baguoska) {
      const lv4NonRitual = this.board.filter(x => level(x) === 4 && !isRitualMonster(x));
      return lv4NonRitual.length >= 2 && this.s.turn === 1 && !this.unicoreActive ? 250 : -100;
    }
    if (c.code === C.baronne) {
      return 340;
    }
    return 180;
  }

  private setSpellScore(c: Card): number {
    if (!SETTABLE_CARDS.has(c.code) || this.openSz <= 0) return -200;
    if (c.code === C.royalDecree) {
      if (this.decreeActive || has(this.backrow, C.royalDecree)) return -100;
      return 120;
    }
    if (c.code === C.imperm || c.code === C.called || c.code === C.punishment) return 145;
    if (c.code === C.divineMirror) return this.s.turn === 1 || this.s.phase === MAIN2 ? 150 : -50;
    if (c.code === C.mst) return this.s.turn === 1 || this.s.phase === MAIN2 ? 115 : -80;
    if (c.code === C.droplet) return 130;
    return -100;
  }

  private reposScore(c: Card): number {
    const want = this.position(c);
    if (want === 1 && !attackPosition(c)) {
      if (this.canBattle && atk(c) >= 1400) return 135;
    }
    if (want === 4 && attackPosition(c) && this.s.phase === MAIN2) {
      if (def(c) > atk(c) + 400) return 110;
    }
    return -100;
  }

  private position(c: Card): number {
    if (c.code === C.clausolas && (this.s.turn === 1 || !this.canBattle)) return 4; // 2300 DEF!
    if (c.code === C.metaltron && (this.s.turn === 1 || !this.canBattle)) return 4; // 3000 DEF!
    if (c.code === C.shurit || c.code === C.maximus || c.code === C.baguoska) return 4;
    if (c.code === C.arcLight && this.s.turn === 1) return 4;
    if (def(c) > atk(c) && (this.s.turn === 1 || !this.canBattle)) return 4;
    return 1;
  }

  private description(choice: Choice) {
    const nested = choice.card?.description;
    return artworkDescription(choice.descriptionId ?? (typeof nested === 'number' ? nested : 0));
  }

  private choose(choice: Choice, score: number): Decision {
    const c = choice.card ? this.detail(choice.card) : undefined;
    if (c) {
      const desc = this.description(choice);
      const eff = effectOf(c, desc, this.p.opcode === 12 || this.p.opcode === 16);
      if (activate(choice.label)) {
        const intent: Intent = { card: c, label: choice.label, effect: eff };
        if (NEKROZ_SPELLS.has(c.code) && c.location !== GY) intent.ritualSpell = c.code;
        const enemy = this.chains.at(-1);
        if (enemy?.owner === 1 && !enemy.disabled && !enemy.resolved) {
          if (c.code === C.called && calledEffectTarget(c, this.utilityFrame()) === undefined) {
            const revival = calledRevivalTargetInstance(c, this.utilityFrame());
            if (revival) intent.preferredTarget = this.cards.find(x => x.code === revival.code && slot(x) === slot(revival));
          }
          if ([C.imperm, C.veiler, C.clausolas].some(code => code === c.code) && enemy.location === MZ) {
            intent.preferredTarget = this.foes.find(x => x.sequence === enemy.sequence && x.code === enemy.card &&
              (c.code !== C.clausolas || this.isFromExtra(x)) && publicMonsterTargetable(x, this.publicContext()));
          }
        }
        if (c.code === C.clausolas && !intent.preferredTarget && !this.myTurn && (inBattleStep(this.s.phase) || this.s.phase === DAMAGE) &&
            this.attacker?.controller === 1 && this.isFromExtra(this.attacker)) intent.preferredTarget = this.attacker;
        this.m.pending = intent;
      } else if (choice.label === L.special || choice.label === L.normal) {
        this.m.procedure = { card: c, label: choice.label, effect: 0 };
      } else if (choice.label === L.attack) {
        this.m.attackChoice = c;
      }
    }
    return this.emit({ value: choice.value }, `${choice.label} (score ${Math.round(score)})`, c?.code);
  }

  private command(): Decision {
    const opts = this.options();
    if (this.p.opcode === 16) {
      // Chain window
      const acts = opts.filter(o => activate(o.label) && o.card);
      const best = ranked(acts, o => {
        const c = this.detail(o.card!);
        const d = this.description(o);
        return this.activation(c, effectOf(c, d, true), d, true);
      })[0];
      if (best && best.score > 0) return this.choose(best.item, best.score);
      const pass = opts.find(o => o.label === L.pass || o.value === -1);
      if (pass) return this.emit({ value: pass.value }, 'pass chain window');
      return this.choose(opts[0], 0);
    }

    if (this.p.opcode === 10) {
      // Battle Phase
      const scored = ranked(opts, o => {
        if (o.label === L.attack && o.card) return this.attackScore(this.detail(o.card));
        if (activate(o.label) && o.card) {
          const c = this.detail(o.card);
          const d = this.description(o);
          return this.activation(c, effectOf(c, d), d);
        }
        if (o.label === L.main2) return 10;
        if (o.label === L.end) return 5;
        return -500;
      });
      return this.choose(scored[0].item, scored[0].score);
    }

    // Main Phase (opcode 11)
    const scored = ranked(opts, o => {
      if (activate(o.label) && o.card) {
        const c = this.detail(o.card);
        const d = this.description(o);
        return this.activation(c, effectOf(c, d), d);
      }
      if (o.label === L.normal && o.card) return this.normalSummonScore(this.detail(o.card));
      if (o.label === L.special && o.card) return this.specialSummonScore(this.detail(o.card));
      if (o.label === L.setSpell && o.card) return this.setSpellScore(this.detail(o.card));
      if (o.label === L.setMonster && o.card) {
        const c = this.detail(o.card);
        if (!this.board.length && !this.hand.some(x => NEKROZ_SPELLS.has(x.code)) && !GENERIC_HANDTRAPS.has(c.code) && level(c) <= 4 && (c.code === C.shurit || def(c) >= 1800)) return 95;
        return -150;
      }
      if (o.label === L.repos && o.card) return this.reposScore(this.detail(o.card));
      if (o.label === L.battle) {
        if (!this.canBattle) return -500;
        const canWinBattle = this.board.some(m => this.attackScore(m) > 0);
        return canWinBattle ? 90 : -200;
      }
      if (o.label === L.end) return 20;
      if (o.label === L.shuffle) return -500;
      return -300;
    });
    return this.choose(scored[0].item, scored[0].score);
  }

  private selectionValue(c: Card): number {
    const src = this.source;
    const h = this.hint;

    // 1. Attack target selection
    if (h === H.attack && this.attacker) {
      return this.attackTarget(this.attacker, c, true);
    }
    const reserved = this.intent?.preferredTarget;
    if (reserved && same(c, reserved)) return 1000;

    // 1b. Extra Deck Synchro / Xyz material selection (never confuse with Baronne destruction!)
    if (h === H.synchro || h === H.xyz || (this.m.procedure?.label === L.special && c.controller === 0 && c.location === MZ)) {
      if (c.code === C.diviner || c.code === C.senju || c.code === C.manju) return 380;
      if (c.code === C.avance || c.code === C.emilia || c.code === C.ecclesia) return 330;
      if (c.code === C.dancePrincess) return 260;
      return 250 - this.keepValue(c) / 2;
    }

    // 2. Kaleidoscope special flow: first selects material (Extra Deck or Hand/Field), then selects Ritual Monster(s) to summon
    if (src === C.kaleidoscope) {
      if (c.location === EXTRA) {
        // Sending 1 Extra Deck monster to GY for Kaleidoscope
        const lv = level(c);
        const rituals = this.hand.filter(isRitualMonster);
        let best = -50;
        if (c.code === C.arcLight && rituals.some(r => r.code === C.unicore)) return 520;
        if (c.code === C.ntss && rituals.some(r => r.code === C.unicore) && (this.foes.length + this.enemyBackrow.length > 0)) return 490;
        for (const r of rituals) {
          if (level(r) === lv && this.ritualMaterialValid(r, c)) {
            best = Math.max(best, this.bestRitualScore(r, HAND) + 40);
          }
        }
        for (let i = 0; i < rituals.length; i++) {
          for (let j = i + 1; j < rituals.length; j++) {
            if (level(rituals[i]) + level(rituals[j]) === lv &&
                this.ritualMaterialValid(rituals[i], c) && this.ritualMaterialValid(rituals[j], c)) {
              best = Math.max(best, this.bestRitualScore(rituals[i], HAND) + this.bestRitualScore(rituals[j], HAND) + 90);
            }
          }
        }
        return best;
      }
      if (h === H.special || (c.location === HAND && isRitualMonster(c) && this.p.opcode === 23)) {
        return this.bestRitualScore(c, HAND);
      }
      if (c.code === C.shurit || this.isFullTribute(c))
        return 410 + (c.code === C.avance && !this.m.avanceRecycleUsed ? this.avanceRecovery() * 65 : 0);
      return 120 - this.keepValue(c) / 2;
    }

    // 3. Mirror / Cycle / Divine Mirror: first selects Ritual Monster (H.special), then selects materials
    if (src === C.mirror || src === C.cycle || src === C.divineMirror) {
      if (h === H.special || (this.p.opcode === 15 && isRitualMonster(c) && (c.location === HAND || c.location === GY || c.location === BANISHED) && h !== H.banish && h !== H.release)) {
        const payoff = this.ritualPayoff(c) - (src === C.divineMirror ? Math.min(220, this.divineMaterialCost(c)) : 0);
        return payoff - (this.m.searchLock ? 0 : summonDrawCost(this.m.drawTaxes, c.location) * 85);
      }
      if (h === H.banish && c.location === GY) {
        // GY search cost or Mirror banish material
        if (c.code === C.shurit) return 320;
        if (c.code === C.dancePrincess) return 260;
        if (c.code === C.clausolas) return 240;
        return 220 - this.keepValue(c) / 2;
      }
      if (h === H.hand) return this.searchValue(c);
      // Material selection in selectSum
      if (c.location === GY) return 380 - this.keepValue(c) / 3; // Mirror banish from GY is cheapest!
      if (c.location === EXTRA) return c.code === C.arcLight ? 450 : 350;
      if (c.code === C.shurit) return 420; // Tribute Shurit to trigger search!
      if (c.code === C.avance && c.location === MZ) return 390;
      if (c.code === C.emilia && c.location === MZ) return 370;
      if (c.code === C.phantomOfChaos && c.location === MZ && this.m.copiedAsShurit.has(slot(c))) return 410;
      if (c.code === C.dancePrincess) return this.banished.some(x => isNekrozMonster(x) && x.code !== C.dancePrincess) ? 310 : 180;
      if (c.code === C.senju || c.code === C.manju || c.code === C.diviner) return 300;
      return 200 - this.keepValue(c) / 2;
    }

    // 4. Trishula banish selection (enemy field / enemy GY / enemy hand)
    if (src === C.trishula) {
      if (c.controller === 1) {
        if (c.location === MZ) return this.threat(c, 'banish', false) + 100;
        if (c.location === SZ) return face(c) ? 140 : 100;
        if (c.location === GY) return publicGraveRemovalValue(c, this.removalContext('banish', false)) + 60;
      }
      return 100;
    }

    // 5. Brionac bounce / Clausolas negate / Decisive Armor / Gungnir / Metaltron / MST / N'tss
    if (src === C.brionac) {
      if (c.controller === 1 && c.location === MZ) return this.isFromExtra(c) ? this.threat(c, 'return', true) : -1000;
      return this.searchValue(c);
    }
    if (src === C.clausolas) {
      if (c.controller === 1 && c.location === MZ) return this.isFromExtra(c) ? this.threat(c) + atk(c) / 10 : -1000;
      return this.searchValue(c);
    }
    if (src === C.decisiveArmor) {
      if (c.controller === 1) return c.location === MZ ? 180 : 140;
      if (c.controller === 0 && c.location === MZ) {
        if (this.attacker && same(c, this.attacker)) return 400;
        if (this.m.battle?.defender && slot(c) === slot(this.m.battle.defender)) return 400;
        return atk(c);
      }
    }
    if (src === C.gungnir) {
      if (c.controller === 0 && c.location === HAND && h === H.discard) {
        return 300 - this.keepValue(c);
      }
      if (c.controller === 0 && c.location === MZ) {
        if (this.m.battle?.defender && slot(c) === slot(this.m.battle.defender)) return 400;
        return this.keepValue(c);
      }
      if (c.controller === 1) return c.location === MZ ? this.threat(c) + 50 : (face(c) ? 120 : 80);
    }
    if (src === C.metaltron) {
      if (c.controller === 1) return c.location === MZ ? this.threat(c, 'banish', true) : (face(c) ? 140 : 90);
      return -200;
    }
    if (src === C.valkyrus && h === H.release) {
      return this.valkyrusTributeValue(c);
    }
    if (src === C.phantomOfChaos) {
      if (c.code === C.shurit) return 500;
      if (c.code === C.brionac) return 320;
      if (c.code === C.decisiveArmor) return 280;
      if (c.code === C.gungnir) return 260;
      return atk(c) / 10;
    }
    if (src === C.mst || src === C.ntss || src === C.baronne) {
      if (c.controller === 1) return c.location === MZ ? this.threat(c) + 60 : (c.code === 82732705 ? 240 : face(c) ? 140 : 90);
      return -300;
    }
    if (src === C.diviner || src === C.nadir || src === C.maximus || src === C.punishment) {
      if (c.location === EXTRA) {
        if (src === C.punishment) {
          if (c.code === C.ntss && (this.foes.length + this.enemyBackrow.length > 0)) return 520;
          if (c.code === C.arcLight) return this.board.some(x => x.code === C.diviner && level(x) === 2) &&
            this.extra.filter(x => x.code === C.arcLight).length === 1 ? 410 : 460;
          if (c.code === C.garura) return 430;
          if (c.code === C.baronne && this.extra.some(x => x.code !== C.baronne && atk(x) >= atk(c))) return -100;
          return 120;
        }
        if (c.code === C.arcLight) return 470;
        if (c.code === C.ntss && (this.foes.length + this.enemyBackrow.length > 0)) return 440;
        if (c.code === C.garura) return 410;
        return 100;
      }
      if (src === C.punishment && c.controller === 1) {
        const ntss = this.extra.find(x => x.code === C.ntss);
        const solid = this.extra.filter(x => atk(x) >= atk(c) && x.code !== C.baronne);
        return this.threat(c) + Number(!!ntss && atk(ntss) >= atk(c) &&
          [...this.foes, ...this.enemyBackrow].some(x => !same(x, c) && this.threat(x) >= 65)) * 65 -
          Number(!solid.length && has(this.extra, C.baronne)) * 80;
      }
      return this.searchValue(c);
    }
    if (src === C.avance) {
      if (c.location === DECK) {
        if (c.code === C.emilia && !this.used(C.emilia, 1)) return 460;
        if (c.code === C.shurit) return 400;
        if (c.code === C.dancePrincess) return 260;
        return 200;
      }
      if (c.location === BANISHED) return this.searchValue(c) + 100;
    }
    if (src === C.called) {
      const eff = calledEffectTarget(projected(C.called, HAND), this.utilityFrame());
      if (eff !== undefined && c.code === eff) return 500;
      const rev = calledRevivalTargetInstance(projected(C.called, HAND), this.utilityFrame());
      if (rev && c.code === rev.code && slot(c) === slot(rev)) return 510;
      return publicGraveRemovalValue(c, this.removalContext('banish', true));
    }
    if (src === C.imperm || src === C.veiler) {
      if (c.controller === 1 && c.location === MZ) return this.threat(c) + 80;
      return -300;
    }
    if (src === C.fleurdelis) {
      if (c.controller === 1 && c.location === MZ && face(c)) {
        return (live(c) ? 120 : 10) + Math.max(0, publicNegationTargetValue(c, { ...this.publicContext(), targeted: false })) + this.threat(c);
      }
      return -500 - this.keepValue(c);
    }

    // 6. Generic hints
    if (h === H.hand || c.location === DECK) return this.searchValue(c);
    if (h === H.discard || h === H.release || h === H.grave) return 280 - this.keepValue(c);
    if (h === H.banish) {
      if (c.controller === 1) return c.location === MZ ? this.threat(c, 'banish', true) : publicGraveRemovalValue(c, this.removalContext('banish', true));
      return 260 - this.keepValue(c);
    }
    if (h === H.destroy || h === H.bounce) {
      if (c.controller === 1) return c.location === MZ ? this.threat(c) : 100;
      return -200;
    }
    if (h === H.xyz) {
      if (c.code === C.senju || c.code === C.manju) return 350;
      if (c.code === C.dancePrincess) return 260;
      return 250 - this.keepValue(c);
    }
    if (h === H.special) return this.bestRitualScore(c, c.location);
    if (c.controller === 1) return this.threat(c);
    return this.searchValue(c);
  }

  private selectCards(): Decision {
    const rawCards = this.p.cards;
    const selected = this.p.selected ?? [];
    if (!Array.isArray(rawCards)) this.fail('empty native card selection');
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const detailed = rawCards.map(c => this.detail(c));
    const scored = ranked(detailed, c => this.selectionValue(c));

    if (this.p.opcode === 26) {
      // MSG_SELECT_UNSELECT_CARD: toggle exactly one card per prompt, or finish with { cancel: true }
      const wantMore = this.source === C.avance && detailed.every(c => c.location === BANISHED)
        ? scored.some(x => x.score > 0)
        : this.source === C.brionac && detailed.every(c => c.controller === 1)
          ? selected.length < max && scored.some(x => x.score > 0)
          : this.source === C.valkyrus && this.hint === H.release ?
            selected.length < 2 && scored.some(x => x.score > 0) : selected.length < min;
      if (this.p.finishable && (!wantMore || !scored.length || (max > 0 && selected.length >= max))) {
        return this.emit({ cancel: true }, 'finish native toggle selection');
      }
      const next = scored[0];
      if (!next) {
        if (this.p.cancelable || this.p.finishable) return this.emit({ cancel: true }, 'cancel empty toggle selection');
        this.fail('no legal native toggle candidate');
      }
      return this.emit({ indices: [next.index] }, 'toggle best native candidate', next.item.code);
    }

    if (!rawCards.length) this.fail('empty native card selection');
    const cappedMax = Math.min(max, rawCards.length);

    if (this.p.opcode === 20) {
      // MSG_SELECT_TRIBUTE: choose a legal weighted tribute group satisfying min within max cards
      const limit = Math.min(Math.max(1, max), rawCards.length);
      const groups = new Map<number, typeof scored>([[0, []]]);
      for (const item of scored) {
        const weight = Math.max(1, rawCards[item.index]?.tribute ?? item.item.tribute ?? 1);
        for (const [total, pick] of [...groups]) {
          if (pick.length >= limit) continue;
          const next = [...pick, item], key = Math.min(min, total + weight), old = groups.get(key);
          if (!old || old.length > next.length || old.length === next.length &&
              old.reduce((s, y) => s + y.score, 0) < next.reduce((s, y) => s + y.score, 0)) groups.set(key, next);
        }
      }
      const picks = groups.get(min);
      if (!picks) {
        if (this.p.cancelable) return this.emit({ cancel: true }, 'decline insufficient tribute');
        this.fail('no native release group meets the tribute requirement');
      }
      return this.emit({ indices: picks.map(x => x.index) }, 'release sufficient legal tributes', picks[0]?.item.code);
    }

    // Decide how many to pick between min and cappedMax
    let count = min;
    if (cappedMax > min) {
      if (this.source === C.brionac && detailed.every(c => c.controller === 1)) {
        count = Math.min(cappedMax, scored.filter(x => x.score > 0).length);
      } else if (this.source === C.avance && detailed.every(c => c.location === BANISHED)) {
        count = cappedMax; // Recover all distinct banished Nekroz cards!
      } else if (this.source === C.valkyrus && this.hint === H.release) {
        count = Math.min(cappedMax, Math.max(min, scored.filter(x => x.score > 0).length));
      } else {
        count = Math.max(min, Math.min(cappedMax, scored.filter(x => x.score > 0).length));
      }
    }
    count = Math.max(min, Math.min(cappedMax, count));

    const picks = scored.slice(0, count);
    const first = picks[0]?.item;
    if (first && this.source === C.kaleidoscope && this.hint === H.release &&
        (first.location === EXTRA || this.isFullTribute(first))) this.m.kaleidoscopeMaterial = first;
    if (first && this.hint === H.attack && this.attacker) {
      this.m.battle = { attacker: this.attacker as PublicTarget, defender: first as PublicTarget };
    }
    if (first && this.m.pending && (this.source === C.phantomOfChaos || this.source === C.called || this.source === C.mst)) {
      this.m.pending.target = first;
    }
    return this.emit({ indices: picks.map(x => x.index) }, `select ${count} native candidate(s)`, first?.code);
  }

  private selectSum(): Decision {
    const { cards, mandatory = [], target, mode = 0, min = 0, max = 0 } = this.p;
    if (!cards || !integer(target) || !target || !integer(min) || !integer(max) ||
        ![0, 1].includes(mode) || mandatory.length > 63) this.fail('malformed native sum request');

    type Sum = { total: number; floor: number; least: number; picks: number[]; score: number };
    let partial = new Map<string, Sum>([['0', { total: 0, floor: 0, least: Infinity, picks: [], score: 0 }]]);
    const cap = Math.min(63 - mandatory.length, mode || !max ? cards.length : max);

    for (const [i, raw] of [...mandatory, ...cards].entries()) {
      const c = this.detail(raw), fixed = i < mandatory.length, p = c.parameter;
      if (!integer(p) || p > 0xffffffff) this.fail('invalid native sum contribution');
      const low = p >= 0x80000000 ? p & 0x7fffffff : p & 0xffff;
      const high = p >= 0x80000000 ? low : p >>> 16;
      const choices = [...new Set([low, high].filter(n => n > 0))];
      if (!choices.length) this.fail('empty native sum contribution');

      const next = fixed ? new Map<string, Sum>() : new Map(partial);
      const preference = fixed ? 0 : this.selectionValue(c);
      for (const old of partial.values()) {
        if (!fixed && old.picks.length >= cap) continue;
        for (const amount of mode ? [Math.max(...choices)] : choices) {
          const total = old.total + amount;
          const smallest = mode ? Math.min(...choices) : amount;
          const floor = old.floor + smallest;
          const least = Math.min(old.least, smallest);
          if (mode ? floor - least >= target : total > target) continue;
          const picks = fixed ? old.picks : [...old.picks, i - mandatory.length];
          const score = old.score + (fixed ? 0 : preference - 60);
          const key = `${picks.length}:${total}:${mode ? `${floor}:${least}` : ''}`;
          if (score > (next.get(key)?.score ?? -Infinity)) {
            next.set(key, { total, floor, least, picks, score });
          }
        }
      }
      partial = next;
    }

    const best = ranked([...partial.values()].filter(x =>
      mode ? x.total >= target : x.total === target && (x.picks.length >= min || (!x.picks.length && mandatory.length))
    ), x => x.score)[0];

    if (!best) this.fail('no native material group satisfies the sum');
    return this.emit({ indices: best.item.picks }, 'satisfy the native ritual/sum total with legal materials');
  }

  private kaleidoscopeFullTribute(material = this.m.kaleidoscopeMaterial): boolean {
    const rituals = this.hand.filter(c => isRitualMonster(c) && (!material || !same(c, material)) &&
      (!material || this.ritualMaterialValid(c, material)));
    if (!material) {
      const candidates = [...this.hand, ...this.board].filter(c => this.isFullTribute(c));
      if (candidates.length === 1) return this.kaleidoscopeFullTribute(candidates[0]);
      return true; // The native prompt confirms that this tribute mode exists.
    }
    const capacity = this.openMz + Number(material.location === MZ);
    const exactValue = (index: number, left: number, slots: number): number => {
      if (!left) return 0;
      if (!slots || index === rituals.length) return -Infinity;
      const c = rituals[index];
      return Math.max(exactValue(index + 1, left, slots), level(c) <= left ?
        this.ritualPayoff(c) + exactValue(index + 1, left - level(c), slots - 1) : -Infinity);
    };
    if (!rituals.length) return true; // The core already established both legal branches.
    return Math.max(...rituals.map(c => this.ritualPayoff(c))) > exactValue(0, level(material), capacity);
  }

  private confirmation(): Decision {
    const d = this.p.description;
    if (!integer(d)) this.fail('missing native confirmation description');
    let yes: boolean;
    if (d === id(C.prep, 0)) {
      // Preparation of Rites: recover Ritual Spell from GY? Always yes!
      yes = true;
    } else if (d === id(C.kaleidoscope, 0)) {
      yes = this.kaleidoscopeFullTribute();
    } else if (d === id(C.fleurdelis, 2)) {
      yes = this.foes.some(f => face(f) && live(f));
    } else if (d === 96) {
      yes = true;
    } else if (d === 30 || d === 31) {
      const a = this.attacker;
      if (!a || a.controller !== 0) this.fail('missing attacker for native follow-up');
      const direct = atk(a) >= this.s.lp[1] || !this.foes.some(x => this.attackTarget(a, x, true) >= 135);
      yes = d === 30 ? this.attackScore(a, true) > 0 : atk(a) > 0 && direct;
    } else {
      // Known optional effect confirmations (e.g. Ritual Spell recovery / extra draw)
      yes = true;
    }
    return this.emit({ value: Number(yes) }, yes ? 'accept the legal follow-up' : 'decline the optional follow-up');
  }

  private option(): Decision {
    const rank = ranked(this.options(), o => {
      const d = artworkDescription(o.descriptionId ?? Number(o.label));
      if (!integer(d)) this.fail('malformed native option description');
      if (this.source === C.lightningStorm) {
        return d === id(C.lightningStorm, 1) ? (this.enemyBackrow.length > 0 ? 120 : 10) : (this.foes.some(f => attackPosition(f)) ? 100 : 0);
      }
      if (d === 80 || d === 81) return d === (this.canBattle ? 80 : 81) ? 50 : 0;
      return 0;
    });
    return this.emit({ value: rank[0].item.value }, 'choose an offered effect or procedure');
  }

  private places(): Decision {
    const { places, count } = this.p;
    if (!integer(count) || !places || places.length < Math.max(count, 1) ||
        places.some(c => ![0, 1].includes(c.controller) || !integer(c.sequence) ||
          c.sequence >= (c.location === MZ ? 7 : c.location === SZ ? 8 : 0))) this.fail('malformed native placement mask');
    const rank = ranked(places, c => {
      if (this.p.opcode === 24) return Number(c.controller === 1) * 100 + Number(c.location === MZ) * 30;
      const side = c.controller === 0 ? 100 : 0;
      if (c.location === MZ) return side + Number(c.sequence < 5) * 40;
      const opposite = this.enemyBackrow.some(t => t.sequence === 4 - c.sequence);
      const negatedCol = c.controller === 0 && c.location === SZ && c.sequence < 5 && this.m.impermColumns.has(c.sequence);
      return side + Number(c.sequence < 5) * 40 - Number(negatedCol) * 200 + Number(opposite) * (this.source === C.imperm ? 20 : -12) + Math.abs(c.sequence - 2);
    });
    return this.emit({ indices: rank.slice(0, Math.max(count, 1)).map(x => x.index) }, 'use offered field slots');
  }

  private counters(): Decision {
    const { cards, count, counterType } = this.p;
    if (!cards || !integer(count) || !count || !integer(counterType) || cards.length > 32 ||
        cards.some(c => !integer(c.available))) this.fail('malformed native counter allocation');
    const counts = cards.map(() => 0);
    let left = count;
    for (const { index, item } of ranked(cards.map(c => this.detail(c)), c => 120 - this.keepValue(c))) {
      counts[index] = Math.min(left, item.available!);
      left -= counts[index];
    }
    if (left) this.fail('insufficient native counters');
    return this.emit({ counts }, 'allocate native counters');
  }

  private announcement(): Decision {
    const filters = this.p.filters;
    if (!filters || filters.some(n => !integer(n) || n > 0xffffffff)) this.fail('malformed native declaration filters');
    const legal = (this.printed.prompt?.announceCards ?? this.printed.cards).filter(c => {
      if (!validId(c.code) || (c.alias && ![78734254, 13857930].includes(c.code)) || (type(c) & TOKEN)) return false;
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('native declaration predicate underflow');
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          const b = pop(), a = pop();
          if (op === 0x40000003 && (!b || (a === -2147483648 && b === -1))) return false;
          stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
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
    if (!choice) this.fail('no legal printed declaration');
    return this.emit({ value: choice.item.code }, 'declare an original printed ID', artworkCode(choice.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || (p.player !== undefined && p.player !== 0)) this.fail('invalid native prompt owner or RETRY');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card });
        if (!validId(code) || !integer(p.description)) this.fail('missing native effect confirmation');
        const d = artworkDescription(p.description), index = effectIndex(code, d);
        const location = code === C.arcLight || code === C.ntss || code === C.avance
          ? (index === 0 ? MZ : index === 1 ? GY : undefined)
          : code === C.dancePrincess || code === C.shurit || code === C.garura || NEKROZ_SPELLS.has(code) && index === 1
            ? GY : undefined;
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
        return this.choose({ label: L.chain, value: 1, card: c, descriptionId: d }, score);
      }
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: {
        if (!validId(p.code)) this.fail('missing native position card ID');
        const c = this.intent?.card.code === p.code ? this.intent.card :
          this.cards.find(x => x.controller === 0 && x.code === p.code && [HAND, EXTRA, GY, BANISHED].includes(x.location)) ??
          projected(artworkCode(p.code));
        const options = this.options();
        if (options.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position mask');
        const wanted = this.position(c);
        const value = [wanted, wanted === 1 ? 4 : 1, 8, 2].find(x => options.some(o => o.value === x));
        if (value === undefined) this.fail('no legal native battle position');
        return this.emit({ value }, 'choose an offered battle position', c.code);
      }
      case 21: case 25:
        if (!p.cards?.length || p.cards.length > 64) this.fail('invalid native sort group');
        return this.emit({
          indices: ranked(p.cards.map(c => this.detail(c)),
            c => p.opcode === 25 ? this.searchValue(c) : this.activation(c, effectOf(c, 0, true), 0, true)).map(x => x.index),
        }, 'order every original native candidate');
      case 22: return this.counters();
      case 23: return this.selectSum();
      case 132: {
        const value = this.options().find(x => x.value === 2)?.value;
        if (value === undefined) this.fail('malformed native rock-paper-scissors choices');
        return this.emit({ value }, 'choose scissors');
      }
      case 140: case 141: {
        const count = p.count, options = this.options(), stat = p.opcode === 140 ? race : attribute;
        if (!integer(count) || !count || count > options.length ||
            options.some(x => x.value <= 0 || x.value > 0x80000000 || (x.value & (x.value - 1)) !== 0))
          this.fail('invalid native declaration flags');
        return this.emit({
          indices: ranked(options, x => this.foes.filter(c => stat(c) === x.value).length * 2 -
            this.board.filter(c => stat(c) === x.value).length).slice(0, count).map(x => x.index),
        }, 'declare the requested number of offered flags');
      }
      case 142: return this.announcement();
      case 143: {
        const option = ranked(this.options(), c => this.foes.filter(x => level(x) === Number(c.label)).length)[0];
        return this.emit({ value: option.item.value }, 'declare an offered number');
      }
      default: this.fail('unsupported native prompt');
    }
  }
}

export class NekrozPilot {
  private readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    return new Engine(view, state, this.memory, this.deck).answer();
  }

  status() {
    return {
      program: 'nekroz' as const,
      decisions: this.memory.trace.length,
      turn: this.memory.turn,
      trace: this.memory.trace.slice(-32),
    };
  }
}
