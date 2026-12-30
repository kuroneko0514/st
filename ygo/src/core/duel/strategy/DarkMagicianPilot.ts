import { isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection,
  publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, publicRemovalWindowValue,
  publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, calledEffectTarget, calledRevivalTarget, calledRevivalTargetInstance, controlTrapScore, drawInterruptionCounterTarget,
  standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const DARK_MAGICIAN = {
  magician: 46986414, apprentice: 30603688, rod: 7084129, ice: 43722862, glass: 71007216, snow: 70117860,
  ash: 14558127, maxx: 23434538, blueBoy: 14824019, eye: 1784686, attack: 2314238, knowledge: 23314220,
  upstart: 70368879, secrets: 89739383, inheritance: 41735184, illusion: 73616671, circle: 47222536,
  wand: 67775894, navigation: 7922915, eternal: 48680970, strike: 40605147, dragonKnight: 41721210,
  crystal: 50954680, oddWing: 58074177, fast: 90036274, winter: 14577226, absolute: 16691074,
  dracossack: 22110647, bigEye: 80117527, witchling: 71384012, clara: 1482001,
  souls: 97631303, chaos: 12266229, preparation: 96729612, servant: 23020408, salvation: 95477924,
  secretsDark: 59514116, timaeus: 3078380, girl: 38033121, dragoon: 37818794, magicians: 50237654,
  master: 85059922, ebon: 96471335, artemis: 34755994, selene: 45819647,
  skillDrain: 82732705, imperm: 10045474, called: 24224830,
  token: 22110648, redEyes: 74677422, thousandKnives: 63391643,
} as const;

const C = DARK_MAGICIAN;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 16, EFFECT = 32, TUNER = 0x1000;
const FUSION = 64, RITUAL = 128, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const WIND = 8, DARK = 32, LIGHT = 16, SPELLCASTER = 2, DRAGON = 8192;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const H = {
  release: 500, discard: 501, banish: 503, grave: 504, deck: 507, special: 509, set: 510,
  fusion: 511, synchro: 512, xyz: 513, detach: 519, attack: 549, negate: 573,
};
const stats: Readonly<Partial<Record<number, readonly [number, number, number, number, number, number?]>>> = {
  [C.magician]: [7, 2500, 2100, DARK, SPELLCASTER, NORMAL], [C.apprentice]: [6, 2000, 1700, DARK, SPELLCASTER],
  [C.rod]: [3, 1600, 100, DARK, SPELLCASTER], [C.blueBoy]: [2, 500, 400, 2, SPELLCASTER],
  [C.ice]: [3, 1000, 1000, WIND, SPELLCASTER], [C.glass]: [4, 1500, 1500, WIND, SPELLCASTER, TUNER],
  [C.snow]: [1, 100, 100, WIND, SPELLCASTER, TUNER], [C.winter]: [7, 2400, 2000, WIND, SPELLCASTER, SYNCHRO],
  [C.crystal]: [8, 3000, 2500, WIND, DRAGON, SYNCHRO], [C.fast]: [7, 2500, 2000, WIND, DRAGON, SYNCHRO],
  [C.oddWing]: [8, 3000, 2500, DARK, DRAGON, SYNCHRO],
  [C.ash]: [3, 0, 1800, 4, 16, TUNER], [C.maxx]: [2, 500, 200, 1, 2048],
  [C.dragonKnight]: [8, 3000, 2500, DARK, DRAGON, FUSION], [C.absolute]: [0, 2800, 2500, 2, DRAGON, XYZ],
  [C.dracossack]: [0, 2600, 2200, WIND, 32, XYZ], [C.bigEye]: [0, 2600, 2000, DARK, SPELLCASTER, XYZ],
  [C.witchling]: [0, 1400, 0, DARK, SPELLCASTER, LINK], [C.clara]: [0, 0, 0, 1, SPELLCASTER, LINK],
  [C.souls]: [1, 0, 0, DARK, SPELLCASTER], [C.chaos]: [7, 2100, 2500, DARK, SPELLCASTER, RITUAL],
  [C.timaeus]: [8, 2800, 1800, LIGHT, DRAGON], [C.girl]: [6, 2000, 1700, DARK, SPELLCASTER],
  [C.dragoon]: [8, 3000, 2500, DARK, SPELLCASTER, FUSION], [C.magicians]: [8, 2800, 2300, DARK, SPELLCASTER, FUSION],
  [C.master]: [8, 3000, 2500, DARK, SPELLCASTER, FUSION], [C.ebon]: [0, 2500, 2100, DARK, SPELLCASTER, XYZ],
  [C.artemis]: [0, 800, 0, LIGHT, SPELLCASTER, LINK], [C.selene]: [0, 1850, 0, LIGHT, SPELLCASTER, LINK],
  [C.token]: [3, 0, 0, WIND, 32, NORMAL], [C.redEyes]: [7, 2400, 2000, DARK, DRAGON, NORMAL],
};
const traps = new Set<number>([C.navigation, C.eternal, C.strike, C.skillDrain, C.imperm]);
const links = new Map<number, number>([[C.clara, 1], [C.witchling, 2], [C.artemis, 1], [C.selene, 3]]);
const fusionBosses = [C.dragonKnight, C.dragoon, C.master, C.magicians] as const;
const fusionSources = new Set<number>([C.eye, C.secretsDark, C.timaeus]);
const windwitches = new Set<number>([C.ice, C.glass, C.snow, C.winter]);
const rankSevens = new Set<number>([C.bigEye, C.dracossack, C.absolute, C.ebon]);
const namedSpells = new Set<number>([
  C.circle, C.eternal, C.navigation, C.attack, C.inheritance, C.illusion, C.servant, C.salvation, C.secretsDark, C.thousandKnives,
]);
const interaction = new Set<number>([C.ash, C.maxx, C.strike, C.called, C.imperm, C.crystal, C.fast, C.dragoon]);
const protectedCards = new Set<number>([C.crystal, C.dragoon, C.dragonKnight]);
const protectedEffects = new Set<number>([C.ice, C.glass, C.rod, C.circle, C.eternal, C.navigation, C.secretsDark, C.eye]);
const catalog = new Set<number>(Object.values(C));
const responseOpcodes = new Set([10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132, 140, 141, 142, 143]);
const passiveEvents = new Set([
  3, 5, 31, 32, 33, 34, 35, 36, 37, 38, 39, 42, 53, 54, 55, 56, 71, 80, 81, 90, 91, 92,
  94, 96, 97, 100, 101, 102, 111, 120, 130, 131, 133, 160, 162, 163, 164, 165, 170,
]);

type Card = PublicCard & {
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number | string;
  tribute?: number; parameter?: number; available?: number; direct?: boolean; forced?: boolean;
  link?: number; linkMarker?: number; rank?: number; setcode?: string;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; card?: Card; code?: number;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; places?: PublicTarget[]; mandatory?: Card[];
  hint?: number | string; min?: number; max?: number; count?: number; forced?: boolean; finishable?: boolean;
  cancelable?: boolean; counterType?: number; target?: number; mode?: number; filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt; fault?: string | null;
  counts?: Record<string, number>[];
};
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Deck = { main: readonly number[]; extra: readonly number[] };
type Zone = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Plan = { code: number; materials: Card[]; score: number };
type Intent = { card: Card; label: string; effect: number; plan?: Plan; option?: number; stacked?: number; calledTarget?: PublicTarget & { code: number } };
type Chain = PublicEffect & { impermColumn?: number; intent?: Intent; activationNegated?: boolean };
const id = (code: number, index = 0) => code * 16 + index;
const descriptionIndex = (code: number, description: number) => Math.floor(description / 16) === code ? description % 16 : -1;
const desc = (o: Choice) => o.descriptionId ?? (typeof o.card?.description === 'number' ? o.card.description : 0);
const optionId = (o: Choice) => o.descriptionId ?? (/^\d+$/.test(o.label) ? artworkDescription(Number(o.label)) : NaN);
const LULLABY_OF_OBEDIENCE = 39238953;
const natural = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
const finite = (n: number | undefined, fallback = 0) => n !== undefined && Number.isFinite(n) ? n : fallback;
const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const attackPosition = (c: Card) => Boolean((c.position ?? 1) & 1);
const live = (c: Card) => face(c) && !((c.status ?? 0) & 1);
const fieldCard = (c: Card) => c.location === MZ || c.location === SZ;
const battlePhase = (phase: number) => phase >= 8 && phase <= 128;
const slot = (c: Zone) => `${c.controller}:${c.location}:${c.sequence ?? 0}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const hasSlot = (cards: readonly Card[], card: Card) => cards.some(c => same(c, card));
const atk = (c: Card) => Math.max(0, finite(c.attack, stats[c.code]?.[1]));
const def = (c: Card) => Math.max(0, finite(c.defense, stats[c.code]?.[2]));
const level = (c: Card) => finite(c.level, stats[c.code]?.[0]);
const attribute = (c: Card) => c.attribute ?? stats[c.code]?.[3] ?? 0;
const race = (c: Card) => c.race ?? stats[c.code]?.[4] ?? 0;
const type = (c: Card) => c.type ?? (stats[c.code] ? MONSTER | (stats[c.code]?.[5] ?? 0) |
  (stats[c.code]?.[5] === NORMAL ? 0 : EFFECT) : traps.has(c.code) ? TRAP : catalog.has(c.code) ? SPELL : 0);
const spellcaster = (c: Card) => Boolean(race(c) & SPELLCASTER);
const wind = (c: Card) => Boolean(attribute(c) & WIND);
const darkCaster = (c: Card) => Boolean(attribute(c) & DARK) && spellcaster(c);
const dm = (c: Card) => c.code === C.magician || c.renamed && artworkCode(c.alias ?? 0) === C.magician ||
  c.code === C.dragonKnight && (c.location === GY || c.location === MZ && live(c));
const effectLabel = (label: string) => label === '发动' || label === '连锁发动';
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: finite(score(item), -10000) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
const pairs = <T>(items: readonly T[]) => items.flatMap((x, i) => items.slice(i + 1).map(y => [x, y] as const));

class DuelMemory {
  readonly trace: (Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number })[] = [];
  readonly confirmed = new PublicConfirmedSelection();
  readonly namedNegation = new PublicNamedNegation();
  readonly chains = new Map<number, Chain>();
  readonly used = new Set<string>();
  readonly enemyUsed = new Set<string>();
  readonly normalSummoned = new Set<string>();
  readonly fromExtra = new Set<string>();
  readonly cannotAttack = new Set<string>();
  readonly snowProtected = new Set<string>();
  readonly equips = new Map<string, PublicTarget>();
  readonly sentNavigation = new Map<string, number>();
  readonly iceRecruits = new Set<string>();
  readonly taxes = new Set<number>();
  readonly impermColumns = new Set<number>();
  private readonly handImperm = new Set<number>();
  cursor = 0;
  turn = 0;
  hint = 0;
  resolving?: number;
  pending?: Intent;
  procedure?: Intent;
  attackChoice?: Card;
  battle?: { attacker: Zone; defender?: Zone };
  summons: Card[] = [];
  summonComplete = true;
  normalUsed = false;
  damageStep = false;
  iceLock = false;
  glassLock = false;
  nonWindExtra = false;
  get drawTax() { return this.taxes.has(C.maxx); }
  searchLock = false;
  knownTop: number[] = [];
  private oathPending = false;
  private snowMaterial = false;

  private nextTurn() {
    this.hint = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.taxes.clear();
    this.impermColumns.clear();
    this.handImperm.clear();
    this.cannotAttack.clear();
    this.sentNavigation.clear();
    this.pending = this.procedure = this.attackChoice = this.battle = undefined;
    this.summons = [];
    this.summonComplete = true;
    this.damageStep = false;
    this.normalUsed = this.iceLock = this.oathPending = this.glassLock = this.nonWindExtra = this.searchLock = false;
  }

  observe(state: State, history: readonly Message[]) {
    if (history.length < this.cursor || state.turn < this.turn) throw new Error('DarkMagician native history regressed');
    const incoming = history.slice(this.cursor);
    if (!this.cursor) this.turn = state.turn - incoming.filter(e => e.opcode === 40).length;
    if (this.turn < 0) throw new Error('DarkMagician native history has too many turns');
    for (const e of incoming) {
      if (!/^(?:[0-9a-f]{2})+$/i.test(e.raw)) throw new Error(`DarkMagician malformed bytes at ${e.index ?? '?'}`);
    }
    for (const e of artworkMessages(incoming)) {
      const bytes = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
      const view = new DataView(bytes.buffer);
      const fail = (why: string): never => { throw new Error(`DarkMagician native event ${e.opcode} at ${e.index ?? '?'}: ${why}`); };
      const length = (n: number) => { if (bytes.length !== n) fail(`expected ${n} bytes`); };
      const zone = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => artworkCode(view.getUint32(1, true) & 0x7fffffff);
      if (bytes[0] !== e.opcode) fail('opcode mismatch');
      this.confirmed.observe(e.opcode, bytes);
      switch (e.opcode) {
        case 1: fail('RETRY'); break;
        case 2:
          if (bytes.length === 1) break;
          length(7);
          if (bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
          if (bytes[1] === 11 && this.resolving !== undefined) {
            const link = this.chains.get(this.resolving);
            if (link && !link.disabled && link.card === C.imperm) {
              const mask = view.getUint32(3, true);
              const viewer = bytes[2];
              const column = link.impermColumn;
              if (column !== undefined && mask === 1 << (12 - column)) {
                this.impermColumns.add(column);
              } else {
                for (let i = 0; i < 5; i++) {
                  if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
                  if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
                }
              }
            }
          }
          break;
        case 32: case 37: case 38:
          if (e.opcode !== 32 || bytes[1] === 0) this.knownTop = [];
          break;
        case 40:
          length(2);
          this.turn++;
          this.nextTurn();
          break;
        case 41:
          length(3);
          this.pending = this.procedure = undefined;
          this.summons = [];
          this.summonComplete = true;
          if (!battlePhase(view.getUint16(1, true))) {
            this.attackChoice = this.battle = undefined;
            this.damageStep = false;
          }
          this.hint = 0;
          break;
        case 50:
          length(17);
          const movedFrom = zone(5);
          for (const link of this.chains.values()) {
            const col = link.impermColumn;
            if (col !== undefined && !link.resolved && slot(movedFrom) !== slot(zone(9)) &&
                (movedFrom.controller === 1 && movedFrom.location === SZ && movedFrom.sequence === 4 - col ||
                 link.targets?.some(target => slot(target) === slot(movedFrom)))) link.impermColumn = undefined;
          }
          if (code() === C.imperm) {
            const from = zone(5), to = zone(9);
            if (from.controller === 1 && from.location === SZ) this.handImperm.delete(from.sequence);
            if (from.controller === 1 && from.location === HAND && to.controller === 1 && to.location === SZ &&
                (bytes[12] & 5)) this.handImperm.add(to.sequence);
          }
          this.move(code(), zone(5), zone(9), view.getUint32(13, true));
          break;
        case 53:
          length(10);
          if (bytes[9] & 10) for (const link of this.chains.values())
            if (!link.resolved && link.targets?.some(target => slot(target) === slot(zone(5)))) link.impermColumn = undefined;
          break;
        case 60: case 62: case 64: {
          length(9);
          const summoned = { ...zone(5), code: code(), position: bytes[8] };
          if (this.summonComplete) this.summons = [];
          this.summonComplete = false;
          this.summons.push(summoned);
          if (summoned.controller === 0 && e.opcode === 60) this.normalUsed = true;
          break;
        }
        case 61: case 63: case 65:
          length(1);
          this.summonComplete = true;
          if (e.opcode === 61) for (const c of this.summons) this.normalSummoned.add(slot(c));
          this.procedure = undefined;
          this.snowMaterial = false;
          break;
        case 70: {
          length(17);
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7];
          const description = view.getUint32(12, true), index = bytes[16];
          if (![0, 1].includes(owner) || !index || this.chains.has(index)) fail('invalid chain address');
          const intent = owner === 0 && this.pending?.card.code === card ? this.pending : undefined;
          if (intent) this.pending = undefined;
          const effect = intent?.effect ?? (card === C.crystal && description === 0 ? 1 :
            Math.max(0, descriptionIndex(card, description)));
          const activationColumn = bytes[11];
          const setImperm = owner === 1 && card === C.imperm && location === SZ && bytes[10] === SZ &&
            activationColumn < 5 && !this.handImperm.delete(activationColumn);
          const impermColumn = setImperm ? 4 - activationColumn : undefined;
          this.chains.set(index, { impermColumn, key: String(index), card, owner, location, sequence, description, effect, intent });
          (owner === 0 ? this.used : this.enemyUsed).add(owner === 0 ? `${card}:${effect}` : `${card}:${effect}:${location}`);
          if (owner === 0 && card === C.ice && (intent?.card.location === HAND || !intent && location === HAND && effect === 0))
            this.oathPending = true;
          break;
        }
        case 72: case 73: case 75: case 76: {
          length(2);
          const link = this.chains.get(bytes[1]) ?? fail('unknown chain link');
          if (e.opcode === 72) this.resolving = bytes[1];
          else if (e.opcode === 73) {
            this.resolving = undefined;
            link.resolved = true;
            if (!link.disabled) {
              if (link.owner === 0 && link.card === C.glass) this.glassLock = true;
              if (link.owner === 0 && link.intent?.stacked) this.knownTop = [link.intent.stacked];
              if (link.owner === 1 && isDrawTax(link.card)) this.taxes.add(link.card);
              if (link.owner === 1 && link.card === 94145021) this.searchLock = true;
            }
          } else {
            link.disabled = true;
            if (e.opcode === 75) link.activationNegated = true;
          }
          break;
        }
        case 74:
          length(1);
          if (this.oathPending) {
            this.iceLock ||= [...this.chains.values()].some(e => e.card === C.ice && e.owner === 0 &&
              (e.intent?.card.location ?? e.location) === HAND && !e.activationNegated);
            this.oathPending = false;
          }
          this.chains.clear();
          this.resolving = undefined;
          this.pending = undefined;
          this.hint = 0;
          break;
        case 83: {
          length(2 + 4 * bytes[1]);
          const link = [...this.chains.values()].at(-1);
          if (link && this.resolving === undefined)
            link.targets = [...link.targets ?? [], ...Array.from({ length: bytes[1] }, (_, i) => zone(2 + 4 * i))];
          break;
        }
        case 30:
          length(3 + 7 * bytes[2]);
          if (bytes[1] === 0)
            this.knownTop = Array.from({ length: bytes[2] }, (_, i) => artworkCode(view.getUint32(3 + i * 7, true) & 0x7fffffff));
          break;
        case 90:
          length(3 + 4 * bytes[2]);
          if (bytes[1] === 0) this.knownTop.splice(0, bytes[2]);
          break;
        case 93:
          length(9);
          this.equips.set(slot(zone(1)), zone(5));
          break;
        case 95:
          length(5);
          this.equips.delete(slot(zone(1)));
          break;
        case 110: {
          length(9);
          this.battle = { attacker: zone(1), defender: bytes[6] ? zone(5) : undefined };
          this.attackChoice = undefined;
          break;
        }
        case 113:
          length(1);
          this.damageStep = true;
          break;
        case 112: case 114:
          length(1);
          this.damageStep = false;
          this.battle = undefined;
          break;
        default:
          if (!passiveEvents.has(e.opcode) && !responseOpcodes.has(e.opcode)) fail('unsupported opcode');
      }
    }
    if (this.turn !== state.turn) throw new Error('DarkMagician native turn history does not match state');
    this.cursor = history.length;
  }

  private move(code: number, from: PublicTarget, to: PublicTarget, reason: number) {
    if (slot(from) === slot(to)) return;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    if (from.location === GY && to.location === BANISHED && resolving) this.namedNegation.observeBanish(resolving.card, code, GY, this.turn);
    if (code === C.navigation && to.controller === 0 && to.location === GY) this.sentNavigation.set(slot(to), this.turn);
    if (from.location === DECK && from.controller === 0) {
      if (this.knownTop[0] === code) this.knownTop.shift();
      else if (resolving?.card !== C.circle) this.knownTop = [];
    }
    if (to.location === MZ) {
      if (from.location === EXTRA) {
        this.fromExtra.add(slot(to));
        if (to.controller === 0 && (stats[code]?.[3] !== WIND || (stats[code]?.[0] ?? 0) < 5)) this.nonWindExtra = true;
        if (this.snowMaterial && stats[code]?.[3] === WIND && stats[code]?.[5] === SYNCHRO) this.snowProtected.add(slot(to));
        this.snowMaterial = false;
      }
      if (from.location === DECK && resolving?.card === C.ice && resolving.owner === to.controller)
        this.iceRecruits.add(slot(to));
      if (from.location === HAND && resolving?.card === C.winter && resolving.effect === 1)
        this.cannotAttack.add(slot(to));
    }
    for (const set of [this.normalSummoned, this.fromExtra, this.snowProtected, this.cannotAttack, this.iceRecruits]) {
      if (set.delete(slot(from)) && from.location === MZ && to.location === MZ) set.add(slot(to));
    }
    if (code === C.snow && from.location === MZ && reason & 0x80000) this.snowMaterial = true;
    if (from.location === SZ) this.equips.delete(slot(from));
  }
}

export class DarkMagicianPilot {
  readonly deck: Deck;
  private readonly memory = new DuelMemory();

  constructor(deck: Deck) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(c => natural(c) && c > 0 && c < 0x7fffffff)))
      throw new Error('DarkMagician requires native main and extra deck ID arrays');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'darkmagician', stage: 'development', trace: this.memory.trace };
  }

  answer(printed: State, messages: readonly Message[]): Decision | undefined {
    if (printed?.fault) throw new Error(`DarkMagician native fault: ${printed.fault}`);
    if (!printed || !natural(printed.turn) || ![0, 1].includes(printed.turnPlayer) || !natural(printed.phase) ||
        !Array.isArray(printed.lp) || printed.lp.length !== 2 || !printed.lp.every(natural) ||
        !Array.isArray(printed.cards) || !Array.isArray(messages)) throw new Error('DarkMagician malformed native state');
    const state = artworkView(printed);
    this.memory.observe(state, messages);
    if (!state.prompt || state.prompt.player === 1) return;
    return new Window(state, state.prompt, this.memory, this.deck, printed).answer();
  }
}

class Window {
  readonly hand: Card[];
  readonly library: Card[];
  readonly extra: Card[];
  readonly field: Card[];
  readonly grave: Card[];
  readonly backrow: Card[];
  readonly enemy: Card[];
  readonly foes: Card[];
  readonly chains: Chain[];
  readonly opposing?: Chain;
  readonly intent?: Intent;
  readonly source?: number;
  readonly hint: number;
  readonly attacker?: Card;
  readonly defender?: Card;
  readonly ours: boolean;
  readonly canBattle: boolean;
  readonly utility: UtilityFrame;

  constructor(readonly state: State, readonly p: Prompt, readonly m: DuelMemory,
    readonly deck: Deck, readonly printed: State) {
    const own = state.cards.filter(c => c.controller === 0);
    this.hand = own.filter(c => c.location === HAND);
    this.library = own.filter(c => c.location === DECK);
    this.extra = own.filter(c => c.location === EXTRA);
    this.field = own.filter(c => c.location === MZ);
    this.grave = own.filter(c => c.location === GY);
    this.backrow = own.filter(c => c.location === SZ);
    this.enemy = state.cards.filter(c => c.controller === 1 && fieldCard(c));
    this.foes = this.enemy.filter(c => c.location === MZ);
    this.chains = [...m.chains.values()].filter(c => !c.resolved);
    const last = this.chains.at(-1);
    const selecting = [13, 14, 15, 20, 26].includes(p.opcode) || p.opcode === 12 && p.description === 94;
    const interactionLinks = last?.owner === 0 && selecting ? this.chains.slice(0, -1) : this.chains;
    const opposing = interactionLinks.at(-1);
    if (opposing?.owner === 1 && !opposing.disabled) this.opposing = opposing;
    const resolving = m.resolving === undefined ? undefined : m.chains.get(m.resolving);
    this.intent = resolving ? resolving.intent : m.pending ?? last?.intent ?? m.procedure;
    this.source = resolving?.card ?? this.intent?.card.code ?? last?.card;
    this.hint = typeof p.hint === 'number' ? p.hint : m.hint;
    this.attacker = this.at(m.battle?.attacker) ?? (m.attackChoice && this.detail(m.attackChoice));
    this.defender = this.at(m.battle?.defender);
    this.ours = state.turnPlayer === 0;
    this.canBattle = this.ours && state.turn > 1 && (state.phase === MAIN1 || battlePhase(state.phase));
    this.utility = {
      ...state, cards: state.cards.map(c => c.code && !c.type && stats[c.code] ? { ...c, type: type(c), attack: atk(c),
        defense: def(c), attribute: attribute(c), race: race(c) } : c),
      chains: interactionLinks, used: m.used, enemyUsed: m.enemyUsed,
      plannedSpecialSummons: this.freeMain > 0 && (this.hand.some(c => c.code === C.ice) || this.revivableMagicians.length > 0),
      trapActivationExtends: this.circleLive && this.revivableMagicians.length > 0,
    };
  }

  private fail(why: string): never {
    throw new Error(`DarkMagician turn ${this.state.turn} phase ${this.state.phase} prompt ${this.p.opcode} hint ${this.hint} source ${this.source ?? '-'}: ${why}`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    this.m.trace.push({ answer, reason, turn: this.state.turn, phase: this.state.phase, opcode: this.p.opcode,
      hint: this.hint, source: this.source, card });
    return { answer, reason };
  }

  private at(zone?: Zone) { return zone && this.state.cards.find(c => slot(c) === slot(zone)); }

  private detail(c: Card): Card {
    if (c.location & OVERLAY) {
      const host = this.at({ ...c, location: c.location & ~OVERLAY || MZ }) ?? this.intent?.card;
      return { ...c, code: c.code || host?.overlays?.[c.position ?? 0] || 0 };
    }
    return publicSelectionDetails(this.m.confirmed.card(c), this.state.cards);
  }

  private active(code: number) {
    return this.backrow.some(c => c.code === code && live(c) && !this.m.impermColumns.has(c.sequence ?? -1));
  }
  private held(code: number) { return has(this.hand, code) || has(this.backrow, code); }
  private used(code: number, effect = 0) { return this.m.used.has(`${code}:${effect}`); }
  private get freeMain() { return 5 - this.field.filter(c => (c.sequence ?? 0) < 5).length; }
  private get freeBackrow() { return 5 - this.backrow.filter(c => (c.sequence ?? 0) < 5).length; }
  private get normalAvailable() { return !this.m.normalUsed; }
  private get circleLive() { return this.active(C.circle) && !this.used(C.circle, 1); }
  private get hasDM() { return this.field.some(c => face(c) && dm(c)); }
  private get revivableMagicians() { return [...this.grave, ...this.hand].filter(c => dm(c) && this.canSpecial(c)); }
  private get libraryCount() { return this.state.counts?.[0]?.['1'] ?? (this.library.length || this.deck.main.length); }
  private deckHas(code: number) {
    if (this.library.length || this.state.counts?.[0]?.['1'] === 0) return has(this.library, code);
    const known = this.state.cards.filter(c => c.controller === 0 && c.code === code && [HAND, MZ, SZ, GY, BANISHED].includes(c.location)).length;
    return this.deck.main.filter(n => n === code).length > known;
  }

  private canSpecial(c: Card, location = c.location) {
    return (!this.m.glassLock || wind(c)) &&
      (location !== EXTRA || !this.m.iceLock || wind(c) && level(c) >= 5);
  }

  private strongest(cards: readonly Card[], score: (c: Card) => number) {
    return Math.max(0, ...cards.map(c => finite(score(c))));
  }

  private keep(c: Card): number {
    if (c.location === MZ) {
      if (c.code === C.crystal) return this.m.snowProtected.has(slot(c)) ? 205 : 185;
      if (c.code === C.dragoon || c.code === C.dragonKnight && this.active(C.eternal)) return 190;
      if (dm(c) && this.active(C.eternal)) return 150;
      if (c.code === C.token || c.code === C.clara) return 5;
      if (c.code === C.rod || c.code === C.blueBoy || c.code === C.souls) return 26;
      return 25 + atk(c) / 55;
    }
    if (c.location === SZ && live(c)) {
      if (c.code === C.eternal) return 260;
      if (c.code === C.circle) return 170;
      if (c.code === C.skillDrain) return 125;
      if (c.code === C.salvation && (has(this.grave, C.girl) || this.grave.some(dm))) return 117;
    }
    if (c.location === GY && c.code === C.servant) return 155;
    if (c.location === GY && c.code === C.navigation && this.hasDM) return 130;
    if (dm(c) && c.location === GY) return this.held(C.eternal) || this.held(C.souls) ? 125 : 65;
    return this.search(c);
  }

  private search(c: Card, ignore?: Card): number {
    const copies = [...this.hand, ...this.backrow].filter(x => x.code === c.code && !same(x, c) && (!ignore || !same(x, ignore))).length;
    const surplus = copies * 35;
    const soul = this.held(C.eternal);
    const nav = this.held(C.navigation);
    const magician = has(this.hand, C.magician);
    const fuel = magician || this.grave.some(dm);
    let value: number;
    switch (c.code) {
      case C.ice: value = !this.field.length && !this.m.nonWindExtra && this.deckHas(C.glass) ? 140 : 82; break;
      case C.glass: value = has(this.field, C.ice) ? 104 : 38; break;
      case C.snow: value = has(this.field, C.ice) && has(this.field, C.glass) ? 145 : 25; break;
      case C.rod: value = this.normalAvailable && !this.used(C.rod) ? 125 : 85; break;
      case C.circle: value = !this.active(C.circle) ? (nav || soul ? 152 : 127) : 40; break;
      case C.eternal: value = soul ? 41 : fuel ? 161 : 119; break;
      case C.navigation: value = nav ? 37 : magician ? 144 : 75; break;
      case C.magician: value = magician ? 62 : nav ? 166 : soul ? 149 : 96; break;
      case C.apprentice: value = magician ? 67 : nav || soul ? 122 : 91; break;
      case C.illusion: value = !magician && nav ? 135 : this.field.some(x => this.drawBody(x)) ? 88 : 46; break;
      case C.inheritance: value = this.grave.filter(x => type(x) & SPELL).length >= 2 ? 104 : 43; break;
      case C.knowledge: value = this.hasDrawFuel() ? 117 : 64; break;
      case C.blueBoy: value = this.normalAvailable && !has(this.hand, C.rod) && !has(this.hand, C.blueBoy) ? 118 : 57; break;
      case C.secrets: value = this.deckHas(C.knowledge) || this.deckHas(C.blueBoy) ? 99 : 40; break;
      case C.wand: value = this.field.some(x => this.drawBody(x)) ? 98 : 48; break;
      case C.attack: value = this.wipeBackrow() && (this.hasDM || soul && fuel) ? 146 : 28; break;
      case C.thousandKnives: value = this.hasDM && this.foes.length ? 109 : 20; break;
      case C.eye: value = this.hasDM && soul ? 151 : this.hasDM || fuel ? 98 : 53; break;
      case C.souls: value = !this.m.glassLock && this.soulsFuel() ? 156 : 81; break;
      case C.chaos: value = this.used(C.chaos) ? 55 : 123; break;
      case C.preparation: value = this.deckHas(C.chaos) ? 114 : 20; break;
      case C.servant: value = this.servantCount() > 0 || this.held(C.circle) ? 139 : 91; break;
      case C.salvation: value = !soul && this.deckHas(C.eternal) ? 150 : 59; break;
      case C.timaeus: value = this.hasDM || magician ? 131 : 69; break;
      case C.secretsDark: value = this.fusionPlans(c.code).length ? 156 : 77; break;
      case C.girl: value = has(this.grave, C.girl) ? 45 : this.held(C.servant) ? 92 : 60; break;
      case C.ash: case C.maxx: case C.imperm: case C.strike: case C.called: value = 91; break;
      case C.upstart: value = 105; break;
      default: value = c.code ? 35 + atk(c) / 100 : 10;
    }
    return value - surplus;
  }

  private handCost(c: Card) {
    if (c.code === C.magician && c.location === HAND && this.held(C.eternal) && !this.grave.some(dm) &&
        (!this.held(C.navigation) || this.hand.filter(dm).length > 1)) return 5;
    if (c.code === C.servant && c.location !== GY && this.servantCount() > 0 && !this.used(C.servant, 1))
      return c.location === HAND && this.held(C.circle) ? 72 : 16;
    return this.keep(c);
  }

  private drawBody(c: Card) {
    if (c.location !== MZ || !face(c)) return false;
    if ([C.rod, C.blueBoy, C.souls, C.clara, C.artemis].includes(c.code as never)) return true;
    // A lone, spent Windwitch can dig for an answer to an established boss
    // and leave an empty field for the Ice Bell in hand.
    return (c.code === C.ice || c.code === C.glass) && !this.field.some(x => !same(x, c) && wind(x)) &&
      this.foes.some(x => face(x) && atk(x) >= 2500) && this.attackValue(c) <= 0;
  }

  private hasDrawFuel() {
    return this.field.some(c => this.drawBody(c)) || [...this.hand, ...this.backrow].some(c => c.code === C.secrets &&
      (c.location === SZ && face(c) || c.location === HAND &&
        (this.used(C.secrets) || !this.deckHas(C.blueBoy) || !this.normalAvailable)));
  }

  private soulsFuel() {
    return [C.magician, C.girl, C.apprentice, C.chaos].some(code => this.deckHas(code));
  }

  private servantCount() {
    const names = new Set<number>();
    for (const c of this.state.cards) {
      if (c.location !== GY && (!fieldCard(c) || !face(c))) continue;
      if (dm(c)) names.add(C.magician);
      else if (c.code === C.girl || (this.setCard(c, 0x139) && (type(c) & MONSTER))) names.add(c.code);
    }
    return names.size;
  }

  private setCard(c: Card, code: number) {
    if (!c.setcode || !/^-?\d+$/.test(c.setcode)) return false;
    for (let set = BigInt.asUintN(64, BigInt(c.setcode)); set; set >>= 16n) {
      const word = Number(set & 0xffffn);
      if ((word & 0xfff) === (code & 0xfff) && (word & code & 0xf000) === (code & 0xf000)) return true;
    }
    return false;
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true): number {
    if (c.controller !== 1 || !fieldCard(c)) return -100;
    const opponentKnight = this.foes.some(x => x.code === C.dragonKnight && live(x));
    const opponentSoul = this.enemy.some(x => x.code === C.eternal && live(x));
    if (c.location === SZ && opponentKnight && (targeted || mode === 'destroy')) return -100;
    if (c.location === MZ && ((opponentSoul && face(c) && dm(c)) ||
      c.code === C.dragoon && live(c) && (targeted || mode === 'destroy') ||
      mode === 'destroy' && this.m.snowProtected.has(slot(c)) ||
      mode === 'destroy' && c.code === C.dracossack && live(c) && has(this.foes, C.token))) return -100;
    const score = finite(publicFieldRemovalValue({ ...c, type: type(c), attack: atk(c) }, this.m.enemyUsed,
      { ...this.utility, chains: this.chains, mode, targeted }), -100);
    if (score <= 0) return score;
    if (c.location === SZ && live(c)) {
      if (c.code === C.eternal) return 192 + this.foes.length * 12;
      if (c.code === C.circle) return 145;
      if (c.code === C.skillDrain) return 138;
    }
    if (live(c) && [C.dragoon, C.crystal, C.fast, C.dragonKnight].includes(c.code as never)) return Math.max(score, 119);
    return score;
  }

  private wipeBackrow() {
    const targets = this.enemy.filter(c => c.location === SZ && this.removal(c, 'destroy', false) > 0);
    return targets.length >= 2 || targets.some(c => this.removal(c, 'destroy', false) >= 105);
  }

  private threatens(link: Chain, c: Card) {
    return link.owner === 1 && !link.disabled && (link.targets?.some(t => slot(t) === slot(c)) ||
      (c.location === SZ ? publicEffectClearsBackrow(link) : publicEffectClearsBoard(link)));
  }

  private threatened(c: Card) {
    return this.chains.some(link => this.threatens(link, c));
  }

  private opponentSource() {
    const top = this.opposing;
    return top && this.enemy.find(c => c.code === top.card && c.location === top.location && (c.sequence ?? 0) === (top.sequence ?? 0));
  }

  private threat(monstersOnly = false, negateActivation = false) {
    const top = this.opposing;
    if (!top || publicProtocolProtection(top, this.utility) ||
        negateActivation && publicActivationNegationProtected(top, this.utility)) return 0;
    const c = this.opponentSource() ?? this.state.cards.find(x => x.controller === 1 && x.code === top.card);
    const activeType = top.location === MZ || top.location === HAND || top.location === GY ?
      (c ? type(c) : type({ code: top.card, controller: 1, location: top.location })) : 0;
    if (monstersOnly && (top.location === SZ || activeType !== 0 && !(activeType & MONSTER))) return 0;
    if (c && c.location === top.location && (c.status ?? 0) & 1 || this.m.namedNegation.active(top.card, this.state.turn)) return 0;
    const previous = this.utility.chains.at(-2);
    const protects = previous?.owner === 0 && !previous.disabled && protectedEffects.has(previous.card) &&
      (top.card === C.ash || top.card === C.maxx || top.card === C.strike || top.card === C.imperm ||
       top.card === C.crystal && top.effect === 0);
    // The shared table has no entries for several mirror starters. Rate the
    // active link by its effect, including Rod's distinct graveyard recycle.
    const starter = top.card === C.ice && top.location === HAND || top.card === C.glass ||
      top.card === C.rod && top.location === MZ || top.card === C.apprentice && top.effect === 0;
    const major = [C.bigEye, C.dragoon, C.circle, C.navigation, C.eternal].includes(top.card as never) ||
      top.card === C.crystal && top.effect === 0;
    const priority = assessPublicEffect(top, this.utility).priority;
    return Math.max(priority, protects ? 120 : 0,
      this.field.some(x => this.threatens(top, x)) || this.backrow.some(x => this.threatens(top, x)) ? 110 : 0,
      starter ? 96 : major ? 93 : 0);
  }

  private fastTarget(c: Card) {
    if (!face(c) || !publicMonsterTargetable(c, this.utility) ||
        c.code === C.dragoon && live(c) || dm(c) && this.enemy.some(x => x.code === C.eternal && live(x))) return -100;
    const extra = this.m.fromExtra.has(slot(c)) || Boolean(type(c) & (FUSION | SYNCHRO | XYZ | LINK));
    if (!extra) return -100;
    return Math.max(finite(publicNegationTargetValue({ ...c, type: type(c) }, this.utility)), atk(c) / 25) +
      (c === this.opponentSource() ? 38 : 0) + (this.attacker && same(this.attacker, c) ? 50 : 0);
  }

  private fusionPlans(source: number, arrival?: Card): Plan[] {
    const own = [...this.hand, ...this.field, ...(arrival ? [arrival] : [])];
    const material = own.filter(c => (type(c) & MONSTER) && c.code !== C.token);
    const access = (code: number) => this.extra.length ? has(this.extra, code) : this.deck.extra.includes(code);
    const alreadyLocked = this.active(C.eternal) && this.field.some(c => c.code === C.dragonKnight && live(c));
    const soul = this.held(C.eternal) || this.held(C.salvation) && this.deckHas(C.eternal);
    const fuel = this.hand.filter(c => c.code !== source).length >= (source === C.eye ? 1 : 2);
    const plans: Plan[] = [];
    for (const code of fusionBosses) {
      if (!access(code) || !this.canSpecial({ code, controller: 0, location: EXTRA })) continue;
      const materialPairs: readonly (readonly Card[])[] = source === C.eye
        ? material.filter(c => c.location === MZ && face(c) && (dm(c) || c.code === C.girl && code === C.magicians)).map(c => [c])
        : pairs(material).filter(pair => pair.some((first, i) => {
          const second = pair[1 - i];
          if (source === C.secretsDark && !pair.some(c => dm(c) || c.code === C.girl)) return false;
          if (source === C.timaeus && !pair.some(spellcaster)) return false;
          if (code === C.magicians) return (dm(first) || first.code === C.girl) && spellcaster(second);
          if (!dm(first)) return false;
          if (code === C.master) return second.code === C.chaos || (type(second) & RITUAL) !== 0 && this.setCard(second, 0xcf);
          if (code === C.dragoon) return second.code === C.redEyes || race(second) === DRAGON && Boolean(type(second) & EFFECT);
          return race(second) === DRAGON;
        }));
      for (const group of materialPairs) {
        if (alreadyLocked && group.some(c => c.code === C.dragonKnight)) continue;
        const addsLock = code === C.dragonKnight && soul && !alreadyLocked;
        const base = addsLock ? 335 : code === C.dragoon ? (fuel ? 324 : 280) :
          code === C.master ? 204 + this.foes.length * 16 : code === C.magicians ? 248 : 223;
        const saved = group.filter(c => c.location === MZ && this.threatened(c)).length;
        const score = base + saved * 70 - group.reduce<number>((sum, c) => sum + this.keep(c) * 0.55, 0);
        plans.push({ code, materials: [...group], score });
      }
    }
    return ranked(plans, x => x.score).map(x => x.item);
  }

  private spellCount() {
    return this.state.cards.filter(c => (c.location === GY || c.location === SZ && face(c)) && (type(c) & SPELL)).length;
  }

  private soulSearch() {
    if (!this.held(C.attack) && this.deckHas(C.attack) && this.wipeBackrow()) return 291;
    if (!this.held(C.thousandKnives) && this.deckHas(C.thousandKnives) &&
        this.hasDM && this.strongest(this.foes, c => this.removal(c)) >= 100) return 255;
    return 0;
  }

  private circleBanish(c: Card) {
    const score = this.removal(c, 'banish');
    if (score <= 0) return score;
    const source = this.opponentSource();
    // A continuous Spell or Trap needs to stay on the field for its current
    // link. Break the mirror engine now if this Circle is chained above it.
    return source && same(source, c) && c.location === SZ &&
      (c.code === C.circle || c.code === C.eternal) ? score + 55 : score;
  }

  private get bestBanish() { return this.strongest(this.enemy, c => this.circleBanish(c)); }

  private dmArrivalWindow(exclude?: Intent) {
    const pending = this.chains.some(e => e.owner === 0 && !e.disabled && (!exclude || e.intent !== exclude) &&
      (e.card === C.navigation && e.location !== GY || e.card === C.eternal && (e.intent?.option ?? 1) === 1 ||
       e.card === C.souls && e.intent?.option === 1));
    if (pending) return false;
    if (this.ours) return !this.held(C.circle) || this.active(C.circle) || this.state.phase === END;
    if (this.state.phase === END || battlePhase(this.state.phase)) return true;
    const threatenedBlockers = this.opposing?.targets?.some(t => t.controller === 0 && t.location === MZ);
    if (threatenedBlockers && this.field.length === 1 && this.foes.some(x => attackPosition(x) && atk(x) >= 2000))
      return true;
    if (this.state.phase === MAIN1 && !this.field.length &&
        !this.chains.some(e => e.owner === 1 && publicEffectClearsBoard(e))) {
      const attackers = this.foes.filter(c => face(c) && attackPosition(c) && atk(c) > 0);
      const power = attackers.reduce((sum, c) => sum + atk(c), 0);
      if (power >= this.state.lp[0] || attackers.length >= 2 && power >= 3500) return true;
    }
    if (!this.circleLive) return false;
    if (this.bestBanish >= 115) return true;
    const source = this.opponentSource();
    return Boolean(source && this.circleBanish(source) > 0 &&
      publicRemovalWindowValue({ ...source, type: type(source), level: level(source), attack: atk(source) },
        this.m.enemyUsed, { ...this.utility, mode: 'banish', targeted: true }) >= 90);
  }

  private soulAction(c: Card, exclude?: Intent) {
    if (!live(c) && face(c) || this.threatened(c)) return 0;
    if (this.freeMain > 0 && this.revivableMagicians.length > 0 && this.dmArrivalWindow(exclude))
      return this.circleLive && this.bestBanish > 0 ? 567 : 414;
    return !this.m.searchLock && this.soulSearch() > 0 && (this.ours || this.state.phase === END) ? 404 : 0;
  }

  private lethalArrival(c: Card, second?: Card) {
    if (!this.canBattle || this.foes.length > 0 && (!this.circleLive || this.foes.length > 1 ||
        this.removal(this.foes[0], 'banish') <= 0)) return false;
    const power = this.field.filter(x => face(x) && attackPosition(x) && this.canAttack(x)).reduce((n, x) => n + atk(x), 0);
    return power + atk(c) + (second ? atk(second) : 0) >= this.state.lp[1];
  }

  private navigationTarget(c: Card) {
    return c.controller === 1 && c.location === SZ && face(c) && live(c) &&
      this.removal(c, 'banish') > 0;
  }

  private gravedNavigation(c: Card) {
    if (!this.hasDM || this.m.sentNavigation.get(slot(c)) === this.state.turn) return 0;
    const active = this.opponentSource();
    if (active?.location === SZ && live(active) && this.threat() >= 75) return 605;
    // Hold the grave negate for the activation unless it reopens an immediate
    // own-turn play through a continuous floodgate.
    return this.ours && !this.chains.length && this.enemy.some(x => x.code === C.skillDrain && this.navigationTarget(x)) ? 575 : 0;
  }

  private navigationSummon(c: Card) {
    if (this.freeMain < 2 || !this.hand.some(x => dm(x) && this.canSpecial(x))) return 0;
    if (this.threatened(c)) return 571;
    const magician: Card = { code: C.magician, controller: 0, location: HAND };
    const recruit = [C.apprentice, C.magician, C.rod, C.girl, C.souls].find(code => this.deckHas(code));
    const partner: Card | undefined = recruit ? { code: recruit, controller: 0, location: DECK } : undefined;
    if (this.lethalArrival(magician, partner)) return 904;
    if (!this.dmArrivalWindow() || this.m.drawTax && !battlePhase(this.state.phase)) return 0;
    if (!this.ours) return 547;
    if (this.state.phase !== MAIN1 && !battlePhase(this.state.phase)) return 0;
    const removesEngine = this.circleLive && this.bestBanish >= 90;
    const pressesBattle = this.canBattle && (!this.foes.length || this.attackValue(magician) > 0 ||
      partner && this.attackValue(partner) > 0);
    const enablesEye = this.held(C.eye) && !this.hasDM;
    const iceReady = !this.field.length && !this.m.nonWindExtra && has(this.hand, C.ice) &&
      (this.deckHas(C.glass) || has(this.hand, C.glass));
    if (removesEngine || enablesEye || pressesBattle && !iceReady && !this.active(C.eternal)) return 551;
    return 0;
  }

  private apprenticeBoost(c: Card) {
    if (!this.attacker || !this.defender) return false;
    const attacking = this.attacker.controller === 0;
    const friendly = attacking ? this.attacker : this.defender;
    if (!darkCaster(friendly) || same(c, friendly) ||
        attacking && !this.safeBattle(friendly, this.defender)) return false;
    const before = this.combatMargin(this.attacker, this.defender);
    const after = this.combatMargin(this.attacker, this.defender, attacking ? 2000 : 0, attacking ? 0 : 2000);
    if (!attacking) return before > 0 && (after < 0 || after === 0 && !attackPosition(friendly));
    return before <= 0 && after > 0 || attackPosition(this.defender) &&
      before < this.state.lp[1] && after >= this.state.lp[1];
  }

  private effect(c: Card, description: number, label: string) {
    const index = descriptionIndex(c.code, description);
    if (index >= 0) return index;
    switch (c.code) {
      case C.ice: return c.location === HAND ? 0 : 2;
      case C.rod: return c.location === GY ? 1 : 0;
      case C.apprentice: return c.location === HAND ||
        (this.m.damageStep || [32, 64].includes(this.state.phase)) && this.defender ? 1 : 0;
      case C.wand: return this.m.equips.has(slot(c)) ? 1 : 0;
      case C.circle:
        return c.location === SZ && face(c) && (label === '连锁发动' || this.p.opcode === 12) ? 1 : 0;
      case C.eternal: return [HAND, SZ].includes(c.location) ? 0 : 3;
      case C.winter: return battlePhase(this.state.phase) ? 1 : 0;
      case C.fast: return c.location === SZ ? 0 : c.location === MZ ? 1 : 2;
      case C.oddWing: return c.location === SZ ? 0 : c.location !== MZ ? 3 : battlePhase(this.state.phase) ? 2 : 1;
      case C.absolute: return c.location === GY ? 1 : 0;
      case C.souls: return c.location === HAND ? 0 : 3;
      case C.chaos: case C.timaeus: return c.location === HAND ? 0 : 1;
      case C.servant: return c.location === GY ? 1 : 0;
      case C.salvation: return c.location === SZ && face(c) && (label === '连锁发动' || this.p.opcode === 12) ? 1 : 0;
      case C.dragoon: return label === '连锁发动' || this.p.opcode === 12 ? 1 : 0;
      case C.magicians: return c.location === MZ ? 1 : 3;
      case C.master: return c.location !== MZ ? 2 : label === '连锁发动' || this.p.opcode === 12 ? 0 : 1;
      case C.ebon: return label === '连锁发动' || this.p.opcode === 12 ? 2 : 1;
      case C.selene: return 0;
      default: return 0;
    }
  }

  private get skillDrainActive() {
    return this.state.cards.some(x => x.location === SZ && x.code === C.skillDrain && live(x) &&
      !(x.controller === 0 && this.m.impermColumns.has(x.sequence ?? -1)));
  }

  private summonTax(origins: number | readonly number[], isNormal = false) {
    if (!this.ours) return 0;
    const list = Array.isArray(origins) ? origins : [origins];
    const tax = this.m.taxes;
    return Number(!isNormal && tax.has(C.maxx)) +
      Number(!isNormal && tax.has(DRAW_HAND_TRAPS.fuwalos) && list.some(x => x === DECK || x === EXTRA)) +
      Number(tax.has(DRAW_HAND_TRAPS.purulia) && list.includes(HAND)) +
      Number(!isNormal && tax.has(DRAW_HAND_TRAPS.nyalus) && list.some(x => x === GY || x === BANISHED));
  }

  private activation(c: Card, effect: number): number {
    if (this.m.namedNegation.active(c.code, this.state.turn)) return 0;
    if (c.location === SZ && this.m.impermColumns.has(c.sequence ?? -1)) return 0;
    const costLeavesField = c.code === C.apprentice && effect === 1 && face(c) && this.skillDrainActive;
    if (c.location === MZ && !live(c) && !costLeavesField || c.location === SZ && face(c) && !live(c)) return 0;
    const free = this.freeMain > 0, search = !this.m.searchLock;
    const special = free && this.canSpecial({ code: C.magician, controller: 0, location: HAND });
    const protectedChain = this.threat(false, true);
    const enemyAttacker = this.attacker?.controller === 1 ? this.attacker : undefined;
    const damage = enemyAttacker ? atk(enemyAttacker) : this.foes.reduce((n, x) => n + (attackPosition(x) ? atk(x) : 0), 0);
    const drawTrap = drawHandTrapScore(c, this.utility, {
      drawLocked: this.m.searchLock, ownDrawTaxActive: this.chains.some(x => x.owner === 0 && isDrawTax(x.card)),
      opponentDrawTaxActive: this.m.taxes.size > 0, canContinueWithoutSearch: this.field.some(x => protectedCards.has(x.code)),
    });
    if (drawTrap !== undefined) return Math.max(0, drawTrap);
    if (interaction.has(c.code)) {
      const standard = standardHandTrapScore(c, this.utility, {
        stopDraw: () => this.ours && (has(this.hand, C.ice) || this.utility.plannedSpecialSummons === true),
        protectBoard: this.field.length > 0 || this.active(C.circle),
        preserveLightRoute: false, priorityFieldTargets: protectedEffects, breakingBoard: this.ours,
      });
      if (standard !== undefined) {
        if (c.code === C.ash && (this.threat() === 0 || this.opposing?.card === C.upstart)) return 0;
        if (c.code === C.maxx) {
          if (this.ours) return 0;
          const link = this.opposing;
          const extension = link && (link.card === C.eternal
            ? link.description === id(C.eternal, 1) && this.foes.length < 5 &&
              this.state.cards.some(x => x.controller === 1 && [GY, HAND].includes(x.location) && dm(x))
            : publicEffectSpecialSummons(link) || link.card === C.ice && link.location === HAND);
          if (extension && this.libraryCount > 5) return 563;
          if (!this.opposing && this.foes.length < 2 && this.state.phase === MAIN1) return Math.max(0, standard);
          return 0;
        }
        return standard > 0 ? standard + (c.code === C.ash ? 350 : 335) : 0;
      }
    }
    if (c.code === C.strike || c.code === C.skillDrain) {
      const summon = !this.m.summonComplete ? this.m.summons.find(x => x.controller === 1) : undefined;
      const recent = this.m.summonComplete ? this.m.summons.find(x => x.controller === 1) : undefined;
      if (c.code === C.skillDrain && this.field.some(x => live(x) &&
          (x.code === C.dragoon && !this.used(C.dragoon, 1) && this.hand.length > 0 ||
           x.code === C.dragonKnight && this.active(C.eternal))) && damage < this.state.lp[0]) return 0;
      const score = controlTrapScore(c, this.utility, protectedCards, protectedEffects, damage, summon, recent) ?? 0;
      if (c.code === C.strike && this.state.lp[0] > 1500) {
        const priority = this.threat(true, true);
        if (priority >= 88) return Math.max(574 + (priority >= 110 ? 21 : 0), score + 370);
        if (summon && [C.crystal, C.fast, C.bigEye, C.dragonKnight, C.dragoon].includes(summon.code as never))
          return Math.max(565, score + 370);
      }
      return score > 0 ? score + 370 : 0;
    }
    switch (c.code) {
      case C.ice:
        if (c.location !== HAND) return 535;
        const source = this.deckHas(C.glass) ? DECK : HAND;
        const tax = this.summonTax([HAND, source]) + this.summonTax(EXTRA) +
          (this.deckHas(C.snow) || has(this.hand, C.snow) ? this.summonTax([HAND, EXTRA]) : 0);
        return !this.field.length && !this.m.nonWindExtra && (tax <= 1 ||
          this.canBattle && !this.foes.length && this.state.lp[1] <= 500) &&
          (this.deckHas(C.glass) || has(this.hand, C.glass) || this.foes.length === 0 && this.state.lp[1] <= 500) ? 920 : 0;
      case C.glass: {
        const fullWind = has(this.field, C.ice) && (this.deckHas(C.snow) || has(this.hand, C.snow) || has(this.field, C.snow));
        return search && (fullWind || !this.revivableMagicians.length || !this.couldReviveNow()) ? 765 : 0;
      }
      // Native MSG_SELECT_IDLECMD offers Snow Bell under ACTIVATE.
      case C.snow: return this.snowScore(c);
      case C.winter:
        if (effect === 0) {
          const burn = 200 * this.strongest(this.grave.filter(x => windwitches.has(x.code)), level);
          if (burn >= this.state.lp[1]) return 940;
          const upgrading = has(this.field, C.snow) && (has(this.extra, C.crystal) ||
            !this.extra.length && this.deck.extra.includes(C.crystal));
          // Take the attack before giving Strike a window to destroy a lone Winter Bell.
          if (!upgrading && this.state.phase === MAIN1 && this.canBattle && this.attackValue(c) > 0 &&
              this.p.choices?.some(choice => choice.label === '进入战斗阶段')) return 0;
          return 895;
        }
        if (this.foes.some(x => x.code === C.crystal && live(x)) && !this.m.enemyUsed.has(`${C.crystal}:0:${MZ}`))
          return 0;
        return free && !this.m.drawTax && this.hand.some(x => (type(x) & MONSTER) && this.canSpecial(x) &&
          level(x) <= this.strongest(this.field.filter(y => windwitches.has(y.code) && face(y)), level) &&
          (dm(x) && this.circleLive || x.code === C.apprentice && !has(this.hand, C.magician))) ? 465 : 0;
      case C.crystal:
        return this.threat(true, true) >= 75 ? 613 : 0;
      case C.fast:
        if (effect === 2) return 360;
        if (effect !== 1) return 0;
        return this.strongest(this.foes, x => this.fastTarget(x)) >= 70 &&
          (this.opposing?.location === MZ || enemyAttacker || this.ours && this.foes.some(x => this.fastTarget(x) >= 115)) ? 568 : 0;
      case C.circle:
        if (effect === 1) return this.foes.some(x => this.circleBanish(x) > 0 && this.lethalAfterRemoval(x)) ? 1040 :
          this.bestBanish > 0 ? 835 : 0;
        return !this.active(C.circle) ? 779 + Number(c.location === SZ) : 0;
      case C.eternal: {
        if (effect === 3) return 100;
        if (this.threatened(c)) return 0;
        const shield = !face(c) && this.hasDM && this.field.some(x => face(x) && dm(x) && this.threatened(x));
        return Math.max(this.soulAction(c), shield ? 569 : 0);
      }
      case C.navigation: return c.location === GY ? this.gravedNavigation(c) : this.navigationSummon(c);
      case C.rod:
        if (c.location !== GY) return search ? 800 : 0;
        return !this.ours && !has(this.hand, C.rod) && this.field.some(x => this.tributable(x) && this.keep(x) <= 60) ? 495 : 0;
      case C.apprentice: return effect === 1 ? (this.apprenticeBoost(c) ? 690 : 0) : search ? 795 : 0;
      case C.blueBoy: return search ? 800 : 0;
      case C.upstart:
        return search && this.libraryCount > 0 && !this.canEndWithDamage(1000) ?
          (this.m.knownTop.length ? 815 : 802) : 0;
      case C.secrets: return search && (this.deckHas(C.blueBoy) || this.deckHas(C.knowledge)) ? 738 : 0;
      case C.knowledge: return search && this.libraryCount >= 2 && this.hasDrawFuel() ? 685 : 0;
      case C.wand: {
        const equipped = this.at(this.m.equips.get(slot(c)));
        const draw = effect === 0 && equipped || effect === 1;
        if (draw) return search && this.libraryCount >= 2 && equipped && this.drawBody(equipped) ? 673 : 0;
        return search && this.libraryCount >= 2 && this.field.some(x => this.drawBody(x)) ? 667 : 0;
      }
      case C.inheritance:
        return search && this.grave.filter(x => (type(x) & SPELL) && (x.code !== C.servant || this.used(C.servant, 1))).length >= 2 ? 728 : 0;
      case C.illusion:
        return search && this.field.some(x => this.tributable(x) && this.keep(x) <= 65) &&
          (!has(this.hand, C.magician) && (this.held(C.navigation) || this.held(C.eye) || !this.revivableMagicians.length) ||
          this.threatened(c) && this.field.some(x => this.tributable(x) && this.threatened(x))) ? 710 : 0;
      case C.attack: return this.wipeBackrow() ? 884 : 0;
      case C.thousandKnives: return this.strongest(this.foes, x => this.removal(x)) > 0 ? 848 : 0;
      case C.bigEye: return this.strongest(this.foes, x => this.theft(x)) >= 38 ? 865 : 0;
      case C.dracossack:
        if (effect === 0) return this.freeMain >= 2 ? 732 : 0;
        return has(this.field, C.token) && this.strongest(this.enemy, x => this.removal(x)) > 0 ? 849 : 0;
      case C.absolute:
        if (effect === 1) return this.canSpecial({ code: C.oddWing, controller: 0, location: EXTRA }) ? 839 : 0;
        return enemyAttacker && (!this.defender || this.combatMargin(enemyAttacker, this.defender) >= 0) ? 584 : 0;
      case C.oddWing:
        if (effect === 3) return 360;
        if (effect === 2) return this.foes.some(x => level(x) >= 5 && this.removal(x, 'destroy', false) > 0) ? 594 : 0;
        if (effect === 0) return this.attacker && this.defender ? 570 : 0;
        return this.strongest(this.foes, x => publicNegationTargetValue(x, this.utility)) > 0 ? 569 : 0;
      case C.witchling: return search ? 791 : 0;
      case C.chaos:
        return c.location === HAND ? (search ? 810 : 0) : (this.threat(true) >= 75 ? 610 : 0);
      case C.preparation: return search && this.deckHas(C.chaos) ? 806 : 0;
      case C.souls:
        if (c.location === HAND) return special && this.soulsFuel() && !this.summonTax([HAND, GY]) ? 755 : 0;
        return search && this.libraryCount > 0 && this.soulsDrawFuel().length > 0 ? 705 : 0;
      case C.servant: {
        const known = this.m.knownTop[0];
        if (c.location === GY) {
          const count = this.servantCount();
          return search && count > 0 && count <= this.libraryCount ?
            (has(this.hand, C.servant) && !known && count === 1 ? 743 : 814) : 0;
        }
        if (!search) return this.state.phase === END && !known && this.libraryCount > 0 ? 408 : 0;
        if (this.ours && has(this.hand, C.circle) && !this.active(C.circle) &&
            (!known || known !== C.magician && !namedSpells.has(known))) return 824;
        if (known) return 0;
        if (this.ours && this.servantCount() > 0 && !this.used(C.servant, 1)) return 817;
        return this.state.phase === END && (!this.ours || this.threatened(c)) ? 408 : 0;
      }
      case C.salvation:
        if (effect === 1) return special && !this.summonTax(GY) && (this.grave.some(dm) || has(this.grave, C.girl)) ? 760 : 0;
        return this.freeBackrow > 0 && !this.held(C.eternal) && this.deckHas(C.eternal) && !this.active(C.salvation) ? 782 : 0;
      case C.timaeus:
        if (c.location === HAND) {
          const materials = this.fusionPlans(c.code).find(x => x.materials.some(y => same(y, c)));
          const spare = [...this.hand, ...this.field, ...this.backrow].some(x => this.timaeusFuel(x) &&
            (!materials || !hasSlot(materials.materials, x)));
          return special && !this.summonTax(HAND) && spare && (materials || this.canBattle && this.field.length <= 1) ? 724 : 0;
        }
        return this.fusionPlans(c.code).length && !this.summonTax(EXTRA) ? 861 : 0;
      case C.eye: return this.fusionPlans(c.code).length ? 876 : 0;
      case C.secretsDark: {
        const plans = this.fusionPlans(c.code);
        if (this.ours) return plans.length || this.ritualReady() ? 859 : 0;
        const circleResolved = this.m.summons.some(x => x.controller === 0 && dm(x)) && this.used(C.circle, 1) &&
          !this.chains.some(link => link.owner === 0 && link.card === C.circle);
        const interaction = circleResolved && this.hand.some(x => x.code !== C.secretsDark) &&
          plans.some(p => p.code === C.dragoon && !p.materials.some(x => protectedCards.has(x.code) && live(x)));
        return plans.some(p => p.materials.some(x => x.location === MZ && this.threatened(x))) ? 574 :
          interaction && [MAIN1, MAIN2].includes(this.state.phase) && !this.chains.length ? 553 :
          plans.length && (this.state.phase === END || battlePhase(this.state.phase) && plans.some(p => p.code === C.dragoon)) ? 448 : 0;
      }
      case C.dragoon:
        if (effect === 1) return this.hand.length && protectedChain >= 83 ? 626 : 0;
        if (this.foes.some(x => this.dragoonLethal(x))) return 1040;
        return this.strongest(this.foes, x => this.removal(x, 'destroy', false)) > 0 ? 879 : 0;
      case C.magicians:
        return effect === 1 ? (search && this.libraryCount > 0 ? 733 : 0) : (special ? 836 : 0);
      case C.master:
        if (effect === 0) return free ? 831 : 0;
        if (effect === 2) return search ? 789 : 0;
        const material = this.masterMaterials(c);
        if (!material.length) return 0;
        if (this.foes.some(x => this.removal(x, 'banish', false) > 0 && this.lethalAfterRemoval(x, 0, material))) return 1035;
        return this.strongest(this.foes, x => this.removal(x, 'banish', false)) >= 95 ? 867 : 0;
      case C.ebon:
        if (effect === 2) return this.strongest(this.enemy, x => this.removal(x, 'banish')) > 0 ? 818 : 0;
        return special ? 815 : 0;
      case C.artemis: return 400;
      case C.selene:
        if (effect === 0) return 830;
        return special && (this.ours || this.dmArrivalWindow()) ? (this.circleLive ? 554 : 446) : 0;
      case C.called: {
        if (this.calledTarget(c) !== undefined) return 605;
        const publicTargets = this.state.cards.filter(x => x.controller === 1 && x.location === GY && dm(x));
        return this.opposing?.card === C.eternal && publicTargets.length === 1 ? 545 : 0;
      }
      default: return 0;
    }
  }

  private calledRevivalTarget(): (PublicTarget & { code: number }) | undefined {
    let topEnemy = -1;
    for (let i = this.chains.length - 1; i >= 0; i--) {
      if (this.chains[i].owner === 1 && !this.chains[i].disabled && !this.chains[i].resolved) { topEnemy = i; break; }
    }
    if (topEnemy < 0) return undefined;
    const typed = {
      ...this.utility,
      cards: this.state.cards.map(x => ({ ...x, type: type(x) })),
      chains: this.chains.slice(0, topEnemy + 1),
    };
    return calledRevivalTargetInstance({ code: C.called, controller: 0, location: SZ }, typed);
  }

  private calledTarget(c: Card) {
    const shared = drawInterruptionCounterTarget(c, this.utility) ?? calledEffectTarget(c, this.utility) ??
      this.calledRevivalTarget()?.code ?? calledRevivalTarget(c, this.utility);
    if (shared !== undefined) return shared;
    if (this.opposing?.card === C.ash && this.threat() >= 100 &&
        this.state.cards.some(x => x.controller === 1 && x.location === GY && x.code === C.ash)) return C.ash;
  }

  private couldReviveNow() {
    return this.active(C.eternal) || this.backrow.some(x => x.code === C.eternal && Boolean(this.ours)) ||
      this.hand.some(x => x.code === C.souls || x.code === C.timaeus || x.code === C.secretsDark);
  }

  private tributable(c: Card) {
    return c.location === MZ && c.controller === 0 && !this.m.iceRecruits.has(slot(c));
  }

  private soulsDrawFuel() {
    return [...this.hand, ...this.backrow].filter(c => (type(c) & (SPELL | TRAP)) && this.handCost(c) <= 76 &&
      !(c.code === C.eternal && face(c) && c.location === SZ));
  }

  private timaeusFuel(c: Card) {
    return (c.location === HAND || face(c)) && (spellcaster(c) || namedSpells.has(c.code)) &&
      !(c.location === SZ && c.code === C.eternal && face(c));
  }

  private ritualReady() {
    if (!has(this.hand, C.chaos) || !this.canSpecial({ code: C.chaos, controller: 0, location: HAND })) return false;
    const materials = [...this.hand, ...this.field.filter(c => this.tributable(c))].filter(c => c.code !== C.chaos);
    return materials.some(dm) || materials.some(c => c.code === C.girl) &&
      materials.some(c => c.code !== C.girl && level(c) > 0);
  }

  private snowScore(c: Card) {
    return c.location === HAND && this.freeMain > 0 && this.field.length >= 2 &&
      this.field.every(x => face(x) && wind(x)) ? 932 : 0;
  }

  private summonPlan(c: Card): Plan | undefined {
    const code = c.code;
    if (!this.canSpecial(c)) return;
    if (code === C.snow) {
      const score = this.snowScore(c);
      if (score > 0) return { code, materials: [], score };
      return;
    }
    if (code === C.apprentice && c.location === HAND) {
      const cost = ranked(this.hand.filter(x => !same(x, c)), x => -this.handCost(x))[0]?.item;
      if (cost && this.freeMain && !this.summonTax(HAND) && (!has(this.hand, C.magician) && this.deckHas(C.magician) ||
        this.handCost(cost) < 52 || this.canBattle && this.lethalArrival(c))) {
        return { code, materials: [], score: 722 };
      }
      return;
    }
    if (c.location !== EXTRA) return;
    const faceUp = this.field.filter(face);
    if ([C.winter, C.crystal, C.fast].includes(code as never)) {
      const groups = pairs(faceUp).filter(g => {
        const [tuner, other] = type(g[0]) & TUNER ? g : [g[1], g[0]];
        if (!(type(tuner) & TUNER) || type(other) & TUNER || level(tuner) + level(other) !== level(c)) return false;
        return code === C.crystal ? Boolean(type(other) & SYNCHRO) : wind(other);
      });
      const materials = ranked(groups, g => g.reduce((sum, x) => sum - this.keep(x) +
        (code === C.crystal && x.code === C.snow ? 250 : 0), 0))[0]?.item;
      if (!materials) return;
      if (code === C.winter && !has(this.field.filter(face), C.snow)) return;
      return { code, materials: [...materials], score: code === C.crystal ? 890 : code === C.winter ? 888 : 868 };
    }
    if (rankSevens.has(code)) {
      const every = pairs(faceUp.filter(x => level(x) === 7));
      if (code === C.ebon) {
        for (const card of faceUp.filter(x => (type(x) & XYZ) && spellcaster(x) && x.rank === 6)) {
          if (!every.length && this.keep(card) < 125) return { code, materials: [card], score: 625 };
        }
      }
      const group = ranked(every, xs => -xs.reduce((sum, x) => sum + this.keep(x), 0))[0]?.item;
      if (!group) return;
      const theft = this.strongest(this.foes, x => this.theft(x));
      const pressure = this.strongest(this.enemy, x => this.removal(x));
      const loss = group.reduce((sum, x) => sum + this.keep(x), 0);
      const breaking = this.canBattle && this.canEndWithDamage();
      if (breaking || this.summonTax(EXTRA) > 1 || this.m.drawTax || loss >= 245) return;
      if (code === C.bigEye && theft >= (loss >= 170 ? 105 : 69)) return { code, materials: [...group], score: 749 + theft / 4 };
      if (code === C.ebon && (has(this.hand, C.magician) || this.deckHas(C.magician)) &&
          (!this.hasDM || this.circleLive || theft < 85)) return { code, materials: [...group], score: 746 };
      if (code === C.dracossack && this.freeMain >= 1 && (pressure >= 70 || !this.active(C.eternal) && !this.canBattle))
        return { code, materials: [...group], score: 732 + pressure / 10 };
      if (code === C.absolute && (this.extra.length ? has(this.extra, C.oddWing) : this.deck.extra.includes(C.oddWing)) &&
          (this.foes.some(x => atk(x) >= 2500) || loss < 130 && this.state.phase === MAIN2))
        return { code, materials: [...group], score: 691 };
      return;
    }
    const rating = links.get(code);
    if (!rating || this.summonTax(EXTRA) > 0) return;
    if (code === C.clara && this.state.phase !== MAIN2) return;
    if (code === C.selene && (this.spellCount() < 3 || ![...this.hand, ...this.grave].some(x => spellcaster(x) && this.canSpecial(x)))) return;
    const materials = planLinkMaterials(faceUp.map(x => ({ ...x, link: x.link ?? links.get(x.code) })), {
      rating, min: rating === 1 ? 1 : 2,
      eligible: x => this.keep(x) < 125 && (code === C.clara ?
        this.m.normalSummoned.has(slot(x)) || (!this.m.cursor && this.drawBody(x)) :
        code === C.artemis ? spellcaster(x) && level(x) > 0 && level(x) <= 4 && this.drawBody(x) :
        code === C.witchling ? attribute(x) === DARK : true),
      group: g => (code !== C.selene || g.some(spellcaster)) && hasLinkSummonZone(this.state.cards, g),
    }, x => -this.keep(x));
    if (!materials) return;
    if (code === C.witchling && (materials.reduce((sum, x) => sum + atk(x), 0) > 2500 ||
      this.canEndWithDamage() || !this.grave.some(x => attribute(x) === DARK) && !this.hasDM)) return;
    if (code === C.clara && (!has(this.hand, C.wand) && !has(this.hand, C.knowledge) && !has(this.hand, C.illusion) &&
        !(has(this.grave, C.rod) && !has(this.hand, C.rod)))) return;
    if (code === C.artemis && !this.held(C.wand) && !this.held(C.knowledge) && !this.held(C.illusion) &&
        !(this.extra.some(x => x.code === C.selene) && faceUp.length >= 2 && this.spellCount() >= 3)) {
      // Link off Rod to recover it next turn, or turn spent Souls into a usable attacker.
      if (!materials.some(x => x.code === C.rod && this.backrow.some(x => type(x) & TRAP) ||
          x.code === C.souls && this.canBattle && !this.foes.length)) return;
    }
    return { code, materials, score: code === C.selene ? 743 : code === C.witchling ? 617 : 550 };
  }

  private normal(c: Card) {
    if (!this.normalAvailable) return 0;
    if (c.location === HAND && this.summonTax(HAND, true) > 0 && !this.lethalArrival(c) &&
        !(c.code === C.ice && this.state.lp[1] <= 500) &&
        (this.field.length > 0 || this.backrow.length > 0 || this.hand.some(x => !same(x, c) && this.setScore(x) > 0)))
      return 0;
    switch (c.code) {
      case C.rod: return this.m.searchLock ? 375 : 760;
      case C.blueBoy: return this.m.searchLock ? 0 : 740;
      case C.glass: return this.field.some(x => x.code === C.ice) ? 915 : !this.m.searchLock && this.deckHas(C.ice) ? 670 : 0;
      case C.ice:
        return has(this.hand, C.glass) || has(this.field, C.glass) ? 712 : this.state.lp[1] <= 500 ? 880 : 0;
      case C.magician: case C.girl:
        return this.field.filter(x => this.tributable(x) && this.keep(x) <= 75).length >= (level(c) >= 7 ? 2 : 1) &&
          (this.circleLive && dm(c) || this.lethalArrival(c)) ? 554 : 0;
      case C.apprentice:
        return this.field.some(x => this.tributable(x) && this.keep(x) <= 30) && !has(this.hand, C.magician) ? 530 : 0;
      case C.souls: return this.field.length === 0 && this.hasDrawFuel() && this.held(C.wand) ? 559 : 0;
      default: return 0;
    }
  }

  private setScore(c: Card) {
    if (this.freeBackrow < 1 || has(this.backrow, c.code)) return 0;
    const room = this.freeBackrow > 1 || this.active(C.circle) || !has(this.hand, C.circle) && !has(this.hand, C.salvation);
    if (!room) return 0;
    switch (c.code) {
      case C.eternal: return 394;
      case C.navigation: return this.hand.some(dm) || this.held(C.apprentice) ? 385 : 316;
      case C.strike: return this.state.lp[0] > 1500 ? 384 : 0;
      case C.skillDrain: return this.state.lp[0] > 1400 && !this.field.some(x => protectedCards.has(x.code) && live(x)) ? 367 : 0;
      case C.imperm: return this.field.length || this.backrow.length || has(this.hand, C.eternal) ? 371 : 0;
      case C.called: return 366;
      case C.secretsDark: {
        if (this.m.glassLock) return 0;
        const soul = this.backrow.some(x => x.code === C.eternal && !this.threatened(x) && (!face(x) || live(x)));
        const revived = soul && this.revivableMagicians.find(x => x.location === GY);
        const nextZone = [0, 1, 2, 3, 4].find(i => !this.field.some(x => x.sequence === i));
        const arrival = revived && nextZone !== undefined
          ? { ...revived, location: MZ, sequence: nextZone, position: 1 } : undefined;
        return this.fusionPlans(c.code).length || arrival && this.fusionPlans(c.code, arrival).length ? 365 : 0;
      }
      case C.servant: return this.held(C.circle) && !this.active(C.circle) ? 0 : 345;
      case C.illusion: return !has(this.hand, C.magician) && this.field.some(x => this.tributable(x) && this.keep(x) <= 60) ? 357 : 0;
      default: return 0;
    }
  }

  private theft(c: Card) {
    if (!face(c)) return this.removal(c, 'send');
    const value = this.removal(c, 'send');
    return value > 0 ? value + atk(c) / 100 + (c.code === C.crystal ? 24 : 0) : value;
  }

  private canAttack(c: Card) {
    return !this.m.cannotAttack.has(slot(c)) && !(c.code === C.bigEye && this.used(C.bigEye)) &&
      !(c.code === C.dracossack && this.used(C.dracossack, 1));
  }

  private combatMargin(attacker: Card, defender: Card, attackBoost = 0, defenderBoost = 0) {
    const defending = !attackPosition(defender);
    const gainsAttack = (crystal: Card, other: Card) => crystal.code === C.crystal && live(crystal) && face(other) && level(other) >= 5;
    const power = atk(attacker) + attackBoost + (gainsAttack(attacker, defender) ? atk(defender) + defenderBoost : 0);
    const defense = defending ? face(defender) ? def(defender) : Math.max(1300, def(defender)) :
      atk(defender) + (gainsAttack(defender, attacker) ? atk(attacker) + attackBoost : 0);
    return power - defense - defenderBoost;
  }

  private safeBattle(c: Card, foe: Card) {
    if (foe.code === 47172959 && live(foe)) return false;
    const equipped = [...this.m.equips.values()].some(x => slot(x) === slot(foe));
    // Use a margin that isolates damage redirection from the combat stats.
    return publicBattleAttackValue({ ...c, attack: Infinity }, { ...foe, equipped: equipped || undefined },
      this.utility) >= 0;
  }

  private attackTarget(c: Card, foe: Card) {
    if (!this.safeBattle(c, foe)) return -1000;
    const defense = !attackPosition(foe), margin = this.combatMargin(c, foe);
    const boosted = this.combatMargin(c, foe, 2000);
    const boost = darkCaster(c) && !this.m.namedNegation.active(C.apprentice, this.state.turn) &&
      [...this.hand, ...this.field].some(x => x.code === C.apprentice && !same(c, x) &&
        (x.location === HAND || live(x) || face(x) && this.skillDrainActive)) &&
      (margin <= 0 && boosted > 0 || !defense && margin < this.state.lp[1] && boosted >= this.state.lp[1]);
    const adjusted = boost ? boosted : margin;
    const damage = defense ? 0 : Math.max(0, adjusted);
    if (foe.code === C.dracossack && live(foe) && has(this.foes, C.token) && !damage) return -85;
    if (adjusted < 0) return !face(foe) && atk(c) >= 1800 ? 20 : -100;
    if (adjusted === 0 && defense) return -70;
    return damage / 25 + Number(damage >= this.state.lp[1]) * 650 + 62 - (boost ? 18 : 0) -
      (adjusted === 0 ? this.keep(c) / 2 : 0) + Math.max(0, this.removal(foe, 'destroy', false)) / 4;
  }

  private attackValue(c: Card) {
    if (!this.canAttack(c) || !atk(c)) return -100;
    const direct = !this.foes.length || c.direct;
    return Math.max(direct ? 90 + atk(c) / 25 + Number(atk(c) >= this.state.lp[1]) * 650 : -100,
      ...this.foes.map(x => this.attackTarget(c, x)));
  }

  private masterMaterials(source: Card) {
    const eligible = this.field.filter(x => !same(x, source) && this.tributable(x));
    return [LIGHT, DARK].flatMap(attr => ranked(eligible.filter(x => attribute(x) === attr), x => -this.keep(x) -
      Number(this.canBattle && attackPosition(x) && this.canAttack(x)) * atk(x) / 24)[0]?.item ?? []);
  }

  private lethalAfterRemoval(target: Card, burn = 0, costs: Card[] = []) {
    return this.canBattle && this.foes.length === 1 && same(this.foes[0], target) &&
      this.field.filter(x => face(x) && attackPosition(x) && this.canAttack(x) && !hasSlot(costs, x))
        .reduce((total, x) => total + atk(x), burn) >= this.state.lp[1];
  }

  private dragoonLethal(foe: Card) {
    if (!face(foe) || this.removal(foe, 'destroy', false) <= 0) return false;
    const burn = finite(foe.baseAttack, stats[foe.code]?.[1] ?? atk(foe));
    return burn >= this.state.lp[1] || this.lethalAfterRemoval(foe, burn);
  }

  private canEndWithDamage(extraLP = 0) {
    return this.canBattle && !this.foes.length && this.field.filter(x => face(x) && attackPosition(x) && this.canAttack(x))
      .reduce((n, x) => n + atk(x), 0) >= this.state.lp[1] + extraLP;
  }

  private position(c: Card) {
    if ([C.snow, C.token, C.souls].includes(c.code as never)) return 4;
    if (c.code === C.ice && !this.canBattle) return 4;
    if (c.code === C.crystal || c.code === C.dragoon || c.code === C.dragonKnight || c.code === C.fast) return 1;
    if (c.code === C.winter && this.attackValue(c) > 0) return 1;
    return publicBattlePosition({ ...c, attack: atk(c), defense: def(c) }, this.foes, this.canBattle);
  }

  private options() {
    const choices = this.p.choices;
    if (!choices?.length || choices.some(c => !Number.isInteger(c.value) || typeof c.label !== 'string') ||
        new Set(choices.map(x => x.value)).size !== choices.length) return this.fail('malformed native choices');
    return choices;
  }

  private choose(o: Choice, reason: string, plan?: Plan) {
    if (o.card) {
      const card = this.detail(o.card);
      const effect = this.effect(card, desc(o), o.label);
      const intent: Intent = { card, label: o.label, effect, plan };
      if (effectLabel(o.label)) {
        if (fusionSources.has(card.code) && (card.code !== C.timaeus || card.location === MZ))
          intent.plan = this.fusionPlans(card.code)[0];
        if (card.code === C.called) intent.calledTarget = this.calledRevivalTarget();
        this.m.pending = intent;
      } else if (o.label === '攻击') this.m.attackChoice = card;
      else if (['通常召唤', '特殊召唤', '覆盖怪兽', '改变表示形式'].includes(o.label)) {
        this.m.procedure = intent;
        if (['通常召唤', '覆盖怪兽'].includes(o.label)) this.m.normalUsed = true;
      }
    }
    return this.emit({ value: o.value }, reason, o.card?.code);
  }

  private command() {
    const choices = this.options();
    const plans = new Map<Choice, Plan>();
    const forced = choices.filter(x => x.card?.forced);
    if (this.p.forced && !forced.length) return this.fail('forced chain lacks a mandatory effect');
    const score = (o: Choice) => {
      if (!o.card) {
        if (!['进入战斗阶段', '进入主要阶段 2', '结束回合', '洗切手牌', '不连锁／继续'].includes(o.label))
          return this.fail(`unknown transition ${o.label}`);
        return o.label === '进入战斗阶段' && this.canEndWithDamage() ? 1000 : 0;
      }
      const c = this.detail(o.card);
      if (effectLabel(o.label)) return this.activation(c, this.effect(c, desc(o), o.label));
      switch (o.label) {
        case '攻击': return this.attackValue(c);
        case '特殊召唤': {
          const plan = this.summonPlan(c);
          if (plan) plans.set(o, plan);
          return plan?.score ?? 0;
        }
        case '通常召唤': return this.normal(c);
        case '覆盖怪兽':
          return !this.field.length && this.foes.some(x => atk(x) > 0) && c.code === C.ash &&
            (this.hand.filter(x => x.code === C.ash).length > 1 || this.foes.reduce((n, x) => n + atk(x), 0) >= this.state.lp[0]) ? 280 : 0;
        case '覆盖魔法／陷阱': return this.setScore(c);
        case '改变表示形式':
          if (!face(c)) return c.code === C.blueBoy || this.canBattle && this.attackValue(c) > 0 ? 361 : 0;
          return !attackPosition(c) && this.canBattle && this.position(c) === 1 && this.attackValue(c) > 0 ? 360 :
            attackPosition(c) && this.state.phase === MAIN2 && this.position(c) === 4 ? 275 : 0;
        default: return this.fail(`unknown card command ${o.label}`);
      }
    };
    const top = ranked(forced.length ? forced : choices, score)[0];
    if (top.score > 0 || forced.length) return this.choose(top.item, `${top.item.label} ${top.item.card?.code} (priority ${Math.round(top.score)})`, plans.get(top.item));
    if (this.p.opcode === 10) {
      const required = publicRequiredAttack(choices, o => o.card ? this.attackValue(this.detail(o.card)) : 0);
      if (required) return this.choose(required, 'make the required attack with the best battle outcome');
    }
    const battle = choices.find(x => x.label === '进入战斗阶段');
    if (battle && this.canBattle && this.field.some(x => face(x) && (attackPosition(x) && this.attackValue(x) > 0 ||
        this.extra.some(y => y.code === C.clara) && this.m.normalSummoned.has(slot(x)) &&
        this.drawBody(x) && has(this.grave, C.rod)))) return this.choose(battle, 'enter battle with a profitable attack or a Main Phase 2 conversion');
    const transition = choices.find(c => c.label === '不连锁／继续') ??
      choices.find(c => c.label === '进入主要阶段 2') ?? choices.find(c => c.label === '结束回合') ?? battle;
    if (!transition) return this.fail('no legal phase or chain transition');
    return this.choose(transition, this.p.opcode === 16 ? 'hold interaction for a stronger window' : 'advance the native phase');
  }

  private revival(c: Card) {
    if (c.code === C.dragonKnight && c.location === GY) return this.held(C.eternal) ? 260 : 186;
    if (dm(c)) return 185 + (c.location === GY ? 35 : 0);
    if (c.code === C.girl) return 125 + (this.held(C.servant) && !has(this.field, C.girl) ? 28 : 0);
    return 60 + atk(c) / 45;
  }

  private drawCost(c: Card) {
    if (this.drawBody(c)) return 180 - this.keep(c);
    if (c.code === C.secrets && (this.used(C.secrets) || !this.deckHas(C.blueBoy) || !this.normalAvailable)) return 166;
    if (c.code === C.eternal && c.location === SZ && face(c)) return -1000;
    return -this.handCost(c) - Number(c.location === MZ) * 70;
  }

  private selectScore(c: Card) {
    const source = this.source, hint = this.hint, effect = this.intent?.effect;
    const plan = this.intent?.plan;
    if (plan && (c.location === EXTRA && c.code === plan.code || hasSlot(plan.materials, c))) return 5000 - this.keep(c);
    if (c.location & OVERLAY || hint === H.detach) {
      return dm(c) && this.held(C.eternal) ? 220 : 125 - this.keep(c);
    }
    if (c.controller === 1) {
      if (source === C.called) {
        const exact = this.intent?.calledTarget ?? this.calledRevivalTarget();
        if (exact && slot(c) === slot(exact) && c.code === exact.code) return 1000;
        const named = exact?.code ?? this.calledTarget({ code: C.called, controller: 0, location: SZ });
        return (c.code === named ? 500 : dm(c) && this.opposing?.card === C.eternal ? 290 : 0) +
          finite(publicGraveRemovalValue(c, this.utility));
      }
      if (source === C.bigEye) return this.theft(c);
      if (source === C.navigation && c.location === SZ) {
        const active = this.opponentSource();
        return Number(Boolean(active && same(c, active))) * 350 +
          Number(this.navigationTarget(c)) * 60 + this.removal(c, 'banish');
      }
      if (source === C.fast) return this.fastTarget(c);
      if (source === C.imperm || source === C.oddWing && c.location === MZ || hint === H.negate) {
        const opposing = this.opponentSource();
        return (opposing && same(c, opposing) ? 300 : 0) + finite(publicNegationTargetValue(c, this.utility), -100);
      }
      if (c.location === GY) return finite(publicGraveRemovalValue(c, this.utility), -100);
      if (source === C.circle) {
        const value = this.circleBanish(c);
        return value > 0 && this.lethalAfterRemoval(c) ? value + 800 : value;
      }
      const banish = source === C.ebon || hint === H.banish;
      const removal = this.removal(c, banish ? 'banish' : 'destroy', source !== C.dragoon);
      if (source !== C.dragoon || removal <= 0) return removal;
      const burn = finite(c.baseAttack, stats[c.code]?.[1] ?? atk(c));
      return removal + burn / 70 + Number(this.dragoonLethal(c)) * 650;
    }
    if (this.intent?.label === '特殊召唤' && c.location === MZ) return -this.keep(c);
    switch (source) {
      case C.ice:
        if (c.location === DECK) return c.code === C.glass ? 265 : c.code === C.snow && has(this.hand, C.glass) ? 190 : 90;
        break;
      case C.glass:
        if (c.location === DECK) return c.code === C.snow && has(this.field, C.ice) && !this.hand.some(x => x.code === C.snow)
          ? 280 : c.code === C.ice ? 160 : 80;
        break;
      case C.winter:
        if (c.location === GY) return level(c) * 40;
        if (c.location === MZ) return level(c) * 40;
        if (c.location === HAND) return this.revival(c);
        break;
      case C.navigation:
        if (c.location === DECK) return (c.code === C.apprentice ? (this.deckHas(C.magician) ? 255 : 212) :
          c.code === C.rod && !has(this.grave, C.rod) ? 230 : dm(c) ? 217 : 40) + atk(c) / 100;
        return this.revival(c);
      case C.eternal: return c.location === DECK ? Number(c.code === C.attack) * 80 + this.search(c) : this.revival(c);
      case C.secrets:
        if (c.location === DECK && c.code === C.blueBoy && this.normalAvailable && !has(this.hand, C.rod) && !has(this.hand, C.blueBoy)) return 247;
        if (c.code === C.knowledge) return 202;
        break;
      case C.blueBoy:
        if (c.code === C.secrets && !this.used(C.secrets) && !has(this.hand, C.secrets) && this.deckHas(C.knowledge)) return 220;
        if (c.code === C.knowledge) return 208;
        break;
      case C.knowledge: return this.drawCost(c);
      case C.wand: return c.location === MZ ? this.drawCost(c) : -this.keep(c);
      case C.inheritance: return c.location === GY ? -this.keep(c) : this.search(c);
      case C.illusion:
        if (c.location === MZ) return -this.keep(c);
        if (dm(c)) return (c.location === DECK ? 200 : 120) + Number(this.held(C.navigation)) * 30;
        break;
      case C.rod: return c.location === MZ ? -this.keep(c) : this.search(c);
      case C.apprentice:
        if (c.location === HAND && (hint === H.discard || this.intent?.label === '特殊召唤')) return -this.handCost(c);
        if (c.location === DECK) return dm(c) ? 300 : 15;
        break;
      case C.circle:
        if (c.location === DECK) return (dm(c) || namedSpells.has(c.code) ? 80 : 0) + this.search(c);
        break;
      case C.chaos:
        if (c.location === HAND) {
          if (c.code === C.chaos) return 250;
          if (c.code === C.magician && this.held(C.souls) && !this.deckHas(C.magician) && !this.held(C.navigation)) return 265;
          return -this.handCost(c);
        }
        if (c.location === GY) return this.revival(c);
        return this.search(c) + (c.code === C.souls && !has(this.hand, C.souls) ? 22 : 0);
      case C.preparation: return c.code === C.chaos ? 270 : this.search(c);
      case C.souls:
        if (c.location === DECK) {
          const graveDM = this.grave.some(dm);
          if (c.code === C.magician) return graveDM && !this.deckHas(C.girl) ? 240 : graveDM ? 180 : 275;
          if (c.code === C.girl) return graveDM || has(this.hand, C.magician) && this.held(C.servant) ? 265 : 227;
          return 70 - this.search(c) / 4;
        }
        if (c.location === GY) return this.revival(c);
        return this.drawCost(c);
      case C.servant: return this.search(c) + (c.location === DECK ? 12 : c.location === GY && !dm(c) ? 22 : -27);
      case C.salvation:
        if (c.location === DECK) return c.code === C.eternal ? 300 : 0;
        if (c.location === MZ) return dm(c) && has(this.grave, C.girl) || c.code === C.girl && this.grave.some(dm) ? 300 : 0;
        return this.revival(c);
      case C.eye: case C.secretsDark: case C.timaeus:
        if (c.location === EXTRA) return this.fusionPlans(source).find(p => p.code === c.code)?.score ?? 100 + atk(c) / 50;
        if (source === C.timaeus && this.intent?.card.location === HAND)
          return -this.handCost(c) - (dm(c) && !this.grave.some(dm) && this.fusionPlans(source).some(p => hasSlot(p.materials, c)) ? 190 : 0);
        if (source === C.secretsDark && this.intent?.option === 1 && c.location === HAND && hint === H.special) return c.code === C.chaos ? 500 : level(c) * 5;
        return -this.keep(c);
      case C.dragoon: return -this.handCost(c);
      case C.magicians: case C.selene:
        if (hint === H.set || c.location === HAND && source === C.magicians && effect === 1) return (type(c) & TRAP ? 60 : 0) + this.search(c);
        return this.revival(c);
      case C.master:
        if (effect === 1 || c.location === MZ) return -this.keep(c) +
          Number(this.intent && this.masterMaterials(this.intent.card).some(x => same(x, c))) * 600;
        if (c.location === GY && (type(c) & SPELL)) return this.search(c);
        return this.revival(c);
      case C.absolute:
        if (c.location === EXTRA) return c.code === C.oddWing ? 300 : 100 + atk(c) / 50;
        return this.revival(c);
      case C.ebon: return this.revival(c);
      case C.dracossack: return c.code === C.token ? 350 : -this.keep(c) - 75;
      case C.witchling: return this.search(c) + Number(c.code === C.rod && this.normalAvailable) * 28;
    }
    if ([H.discard, H.release, H.grave, H.fusion, H.synchro, H.xyz, 533].includes(hint as never)) return -this.handCost(c);
    if (hint === H.special) return this.revival(c);
    return this.search(c);
  }

  private cards() {
    const p = this.p, toggle = p.opcode === 26;
    if (!p.cards || !natural(p.min) || !natural(p.max) || p.opcode !== 20 && p.min > p.max || toggle && !p.selected)
      return this.fail('malformed native selection bounds');
    const cards = p.cards.map(c => this.detail(c)), selected = (p.selected ?? []).map(c => this.detail(c));
    if (p.opcode === 20) {
      const min = p.min, max = Math.min(p.max, cards.length);
      if (!min || !max || max > 7 || cards.some(c => c.tribute !== undefined && (!natural(c.tribute) || c.tribute === 0)))
        return this.fail('malformed native tribute quantities');
      const legal: number[][] = [];
      const walk = (start: number, paid: number, group: number[]) => {
        if (paid >= min) { legal.push(group); return; }
        if (group.length >= max) return;
        for (let i = start; i < cards.length; i++) walk(i + 1, paid + (cards[i].tribute ?? 1), [...group, i]);
      };
      walk(0, 0, []);
      const best = ranked(legal, g => g.reduce((n, i) => n - 100 - this.keep(cards[i]), 0))[0];
      if (!best) {
        if (p.cancelable) return this.emit({ cancel: true }, 'cancel unsatisfied tribute selection');
        return this.fail('native tributes cannot meet the required value');
      }
      return this.emit({ indices: best.item }, 'pay the native tribute value with expendable monsters');
    }
    const battleTarget = p.opcode === 15 && this.hint === H.attack && this.attacker?.controller === 0 &&
      isBattleAttackTargetPrompt(this.ours, battlePhase(this.state.phase), this.m.chains.size, p.min, p.max,
        cards.map(c => ({ ...c, sequence: c.sequence ?? -1 })));
    const ordered = ranked(cards, c => battleTarget ? this.attackTarget(this.attacker!, c) : this.selectScore(c));
    if (battleTarget && p.cancelable && !ordered.some(x => x.score > 0))
      return this.emit({ cancel: true }, 'decline unsafe battle targets');
    const needed = this.intent?.plan?.materials.filter(c => !hasSlot(selected, c)) ?? [];
    if (p.cancelable && needed.length > 0 && !ordered.some(x => x.score > 0)) {
      this.m.procedure = undefined;
      return this.emit({ cancel: true }, 'cancel material selection without acceptable candidates');
    }
    let wanted = p.min;
    if (needed.length && cards.some(c => hasSlot(needed, c)))
      wanted = Math.max(wanted, Math.min(p.max, selected.length + cards.filter(c => hasSlot(needed, c)).length));
    if (this.source === C.illusion && cards.length && cards.every(dm)) {
      const reserve = this.hand.filter(dm).length;
      const wantTwo = this.held(C.navigation) || this.held(C.eternal) || this.held(C.secretsDark);
      wanted = Math.max(wanted, Math.min(p.max, cards.length, wantTwo ? 2 - reserve : 1));
    }
    if (this.source === C.souls && cards.length && cards.every(c => (type(c) & (SPELL | TRAP)) && c.controller === 0)) {
      wanted = Math.max(wanted, Math.min(p.max, this.libraryCount, cards.filter(c => this.handCost(c) <= 76).length));
    }
    if (toggle && p.finishable && (selected.length >= wanted || !ordered.length))
      return this.emit({ cancel: true }, 'finish the native material group');
    if (toggle && selected.length >= p.max) {
      if (p.cancelable) return this.emit({ cancel: true }, 'cancel full toggle selection');
      return this.fail('native toggle cannot finish a full group');
    }
    const count = toggle ? 1 : wanted;
    if (count > 63 || ordered.length < count) {
      if (p.cancelable) {
        this.m.procedure = undefined;
        return this.emit({ cancel: true }, 'cancel selection with insufficient offered cards');
      }
      return this.fail('native selection has too few offered cards');
    }
    const picks = ordered.slice(0, count);
    const first = picks[0]?.item;
    if (first && this.intent && fusionSources.has(this.intent.card.code) && first.location === EXTRA)
      this.intent.plan = this.fusionPlans(this.intent.card.code).find(p => p.code === first.code);
    if (first?.code && this.intent && (this.source === C.servant && this.hint === id(C.servant, 2) ||
        this.source === C.chaos && first.location === HAND && this.hint === H.deck)) this.intent.stacked = first.code;
    if (first && this.m.battle && battleTarget) this.m.battle.defender = first;
    return this.emit({ indices: picks.map(x => x.index) }, `select ${count} legal candidate(s) for native hint ${this.hint}`, first?.code);
  }

  private confirm() {
    const d = this.p.description;
    if (!natural(d)) return this.fail('missing native confirmation description');
    let yes: boolean;
    switch (d) {
      case id(C.ice, 1): yes = !this.summonTax(DECK) || this.state.lp[1] <= 500; break;
      case id(C.circle): yes = !this.m.searchLock; break;
      case id(C.eternal):
        yes = Boolean(this.intent && this.soulAction(this.intent.card, this.intent) > 0);
        break;
      case id(C.salvation): yes = this.freeBackrow > 0 && !this.held(C.eternal); break;
      case id(C.souls, 2): yes = this.freeMain > 0 && !this.summonTax(GY) && [...this.revivableMagicians, ...this.grave.filter(c => c.code === C.girl)].length > 0; break;
      case id(C.absolute, 2): yes = this.freeMain > 0; break;
      case id(C.preparation): yes = !this.m.searchLock; break;
      case id(C.magicians): yes = this.freeBackrow > 0 && !this.threatened({ code: 0, controller: 0, location: SZ }); break;
      case id(C.ebon): yes = this.intent?.plan?.materials.length === 1; break;
      case 30: case 31:
        if (this.attacker?.controller !== 0) return this.fail('missing attacker for a native battle confirmation');
        yes = d === 30 ? this.attackValue(this.attacker) > 0 : atk(this.attacker) > 0 &&
          (atk(this.attacker) >= this.state.lp[1] || 90 + atk(this.attacker) / 25 >=
            this.strongest(this.foes, c => this.attackTarget(this.attacker!, c)));
        break;
      default: return this.fail(`uncovered confirmation ${d}`);
    }
    return this.emit({ value: Number(yes) }, yes ? 'accept the native follow-up effect' : 'decline the native optional follow-up');
  }

  private continuousFollowUp(c: Card) {
    const link = this.chains.at(-1);
    if (c.controller !== 0 || c.location !== SZ || !face(c) || link?.owner !== 0 ||
        link.card !== c.code || link.location !== SZ || (link.sequence ?? 0) !== (c.sequence ?? 0))
      return this.fail('optional activation effect has no matching face-up Spell/Trap chain link');
    // MSG_CHAINING already describes the flip. This answer attaches Eternal
    // Soul's free-chain effect to that link and may lead to SELECT_OPTION.
    // Circle and Salvation have their own on-activation scripts and triggers.
    const intent = link.intent ??= { card: c, label: '连锁发动', effect: link.effect };
    const yes = c.code === C.eternal && this.soulAction(c, intent) > 0;
    if (!yes && c.code === C.eternal) intent.option = 0;
    return this.emit({ value: Number(yes) }, yes ? 'apply Eternal Soul’s effect to its current activation' :
      'resolve the current Spell/Trap activation without an optional effect', c.code);
  }

  private confirmationCard(code: number, description: number) {
    if (this.p.card) return this.detail({ ...this.p.card, code });
    const shown = this.state.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK);
    const link = this.chains.findLast(c => c.owner === 0 && c.card === code &&
      (!description || c.description === description || description === 94 && c.location === SZ));
    const linked = link && shown.find(c => c.location === link.location && c.sequence === link.sequence);
    const summon = this.m.summons.findLast(c => c.controller === 0 && c.code === code);
    const recent = summon && shown.find(c => same(c, summon));
    const continuous = code === C.circle || code === C.salvation || code === C.eternal;
    const active = continuous ? shown.find(c => c.location === SZ && face(c)) : undefined;
    const card = linked ?? recent ?? active ?? (shown.length === 1 ? shown[0] : undefined);
    if (!card) return this.fail(`cannot identify native effect source ${code}`);
    return this.detail(card);
  }

  private option() {
    const options = this.options().map(choice => {
      const description = optionId(choice);
      if (!natural(description) || description > 0xffffffff) return this.fail('malformed option description');
      return { choice, description, code: Math.floor(description / 16) };
    });
    const resolving = this.m.resolving === undefined ? undefined : this.m.chains.get(this.m.resolving);
    const source = resolving?.card ?? (this.p.code || this.p.card?.code || this.source);
    const score = (d: number) => {
      if (d === 80 || d === 81) return d === (this.field.some(c => this.attackValue(c) > 0) ? 80 : 81) ? 100 : 0;
      if (d === 1 && ['通常召唤', '覆盖怪兽'].includes(this.intent?.label ?? '')) return 50;
      const code = Math.floor(d / 16), idx = d % 16;
      if (code === LULLABY_OF_OBEDIENCE && [0, 1].includes(idx)) return idx === 0 ? 200 : 100;
      if (code === C.eternal && [1, 2].includes(idx)) {
        const revive = this.revivableMagicians.length && this.freeMain > 0 ?
          (this.circleLive && this.enemy.length || this.revivableMagicians.some(x => x.code === C.dragonKnight) ||
           !this.hasDM && this.held(C.eye) ? 360 : 265) : 0;
        return idx === 1 ? revive : this.soulSearch();
      }
      if (code === C.souls && [0, 1].includes(idx)) {
        const target = this.grave.some(c => dm(c) || c.code === C.girl);
        const handPen = this.summonTax(HAND) * 200, gyPen = this.summonTax(GY) * 200;
        return idx === 1 && target && (this.circleLive || this.held(C.eye) || !this.hasDM && !this.soulsDrawFuel().length)
          ? 300 - gyPen
          : idx === 0 ? 220 - handPen : target ? 180 - gyPen : 0;
      }
      if (code === C.secretsDark && [0, 1].includes(idx)) return (idx === 0 ? this.fusionPlans(code).length > 0 : this.ritualReady()) ?
        (idx === 0 ? 300 : 200) : 0;
      if (code === C.ebon && idx === 0) return 150;
      return undefined;
    };
    const scored = options.map(o => ({ ...o, score: score(o.description) }));
    const uncovered = scored.filter(o => o.score === undefined);
    if (options.length > 1 && uncovered.length)
      console.warn(`DarkMagician uncovered native options for ${source ?? 'unknown source'}: ${uncovered.map(o => o.description).join(', ')}`);
    const best = ranked(scored, o => (o.code === source ? 1000 : 0) + (o.score ?? -1))[0].item;
    if (this.intent && best.score !== undefined && (best.code === this.intent.card.code || best.description < 0x10000))
      this.intent.option = best.description % 16;
    return this.emit({ value: best.choice.value }, options.length === 1 ? 'choose the only legal native option' :
      best.score === undefined ? 'choose a legal native option with no covered mode' :
      'choose the native option with the strongest current outcome');
  }

  private places() {
    const { count, places } = this.p;
    if (!natural(count) || !places || places.length < Math.max(1, count) || places.some(z => ![0, 1].includes(z.controller) ||
        !natural(z.sequence) || z.sequence >= (z.location === MZ ? 7 : z.location === SZ ? 8 : 0)))
      return this.fail('malformed native zone mask');
    const score = (z: PublicTarget) => {
      if (this.p.opcode === 24) return Number(z.controller === 1) * 100 + Number(z.location === MZ) * 30;
      const own = Number(z.controller === 0) * 100;
      if (z.location === SZ) {
        if (z.controller === 0 && this.m.impermColumns.has(z.sequence)) return -1000;
        const opposite = this.enemy.find(c => c.location === SZ && c.sequence === 4 - z.sequence);
        const column = this.intent?.card.code === C.imperm ? opposite ? 18 : 0 : opposite && !face(opposite) ? -12 : 0;
        return own + Number(z.sequence < 5) * 20 + column + Math.abs(z.sequence - 2);
      }
      const link = this.intent && links.has(this.intent.card.code);
      return own + (z.sequence >= 5 ? (link ? 22 : 0) : 15) + Math.abs(z.sequence - 2);
    };
    return this.emit({ indices: ranked(places, score).slice(0, Math.max(1, count)).map(x => x.index) },
      'select legal zones with usable Link arrows and trap columns');
  }

  private sum() {
    const { cards, mandatory, min, max, mode, target } = this.p;
    if (!cards || !mandatory || !natural(min) || !natural(max) || !natural(target) || target === 0 ||
        (mode !== 0 && mode !== 1) || mode === 0 && max > 0 && min > max || mandatory.length > 63)
      return this.fail('malformed native sum selection');
    type Sum = { indices: number[]; total: number; floor: number; least: number; cost: number };
    const limit = Math.min(63 - mandatory.length, mode === 1 ? cards.length : (max || cards.length));
    let groups = new Map<string, Sum>([['0', { indices: [], total: 0, floor: 0, least: Infinity, cost: 0 }]]);
    const step = (c: Card, fixed: boolean, optionalIndex: number) => {
      if (typeof c.parameter !== 'number' || !Number.isInteger(c.parameter) ||
          c.parameter < -0x80000000 || c.parameter > 0xffffffff)
        return this.fail('missing native sum contribution');
      const raw = c.parameter >>> 0;
      const scalar = (raw & 0x80000000) !== 0;
      const low = scalar ? raw & 0x7fffffff : raw & 0xffff;
      const high = scalar ? 0 : (raw >>> 16) & 0xffff;
      if (!fixed && !low && !high) return;
      const values = mode === 1 ? [Math.max(low, high)] : [low, high].filter(n => n > 0);
      if (!values.length || values.some(n => !n)) return this.fail('invalid native sum contribution');
      const next = fixed ? new Map<string, Sum>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= limit) continue;
        for (const n of values) {
          const smallest = mode === 1 && !scalar && high ? Math.min(low, high) : n;
          const total = g.total + n, floor = g.floor + smallest, least = Math.min(smallest, g.least);
          if (mode === 1 ? !fixed && floor - least >= target : total > target) continue;
          const indices = fixed ? g.indices : [...g.indices, optionalIndex];
          const cost = g.cost + (fixed ? 0 : 150 + this.keep(c) - (this.intent?.plan && hasSlot(this.intent.plan.materials, c) ? 300 : 0));
          const key = `${indices.length}:${total}:${mode === 1 ? `${floor}:${least}` : 0}`;
          if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, { indices, total, floor, least, cost });
        }
      }
      groups = next;
    };
    for (const c of mandatory.map(x => this.detail(x))) step(c, true, -1);
    if (mandatory.length > 0 && (mode || min === 0) && [...groups.values()].some(g => mode === 1 ? g.total >= target : g.total === target))
      return this.emit({ indices: [] }, 'mandatory cards already satisfy the native material sum');
    for (const [i, c] of cards.map(x => this.detail(x)).entries()) step(c, false, i);
    const legal = [...groups.values()].filter(g =>
      mode === 1 ? g.total >= target : g.total === target && g.indices.length >= min);
    const best = ranked(legal, g => -g.cost)[0];
    if (!best) return this.fail('no legal native sum group');
    return this.emit({ indices: best.item.indices }, 'satisfy the native material sum with expendable cards');
  }

  private announcement() {
    const filters = this.p.filters;
    if (!filters || filters.some(n => !natural(n) || n > 0xffffffff)) return this.fail('malformed card declaration filters');
    const candidates = this.printed.prompt?.announceCards ?? this.printed.cards.filter(c => c.code);
    const valid = candidates.filter(c => {
      if (!c.code || c.alias && ![78734254, 13857930].includes(c.code) || type(c) & 0x4000) return false;
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('native declaration filter stack underflow');
      for (const n of filters) {
        if (n >= 0x40000000 && n <= 0x40000005) {
          const b = pop(), a = pop();
          if (n === 0x40000003 && (!b || a === -2147483648 && b === -1)) return false;
          const values = [(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)];
          stack.push(values[n - 0x40000000]);
        } else if (n === 0x40000006) stack.push(-pop() | 0);
        else if (n === 0x40000007) stack.push(Number(!pop()));
        else if (n >= 0x40000100 && n <= 0x40000104) {
          const value = pop();
          if (n === 0x40000101) {
            let match = false;
            for (let set = BigInt.asUintN(64, BigInt(c.setcode ?? '0')); set; set >>= 16n) {
              const word = Number(set & 0xffffn);
              if ((word & 0xfff) === (value & 0xfff) && (word & value & 0xf000) === (value & 0xf000)) match = true;
            }
            stack.push(Number(match));
          } else if (n === 0x40000100) stack.push(Number(c.code === value));
          else {
            const field = n === 0x40000102 ? type(c) : n === 0x40000103 ? c.race ?? 0 : c.attribute ?? 0;
            stack.push(Number(Boolean(field & value)));
          }
        } else if ((n & 0xffff0000) === 0x40000000) return this.fail(`unsupported native declaration operator ${n}`);
        else stack.push(n | 0);
      }
      if (stack.length !== 1) return this.fail('native declaration filter must leave one result');
      return Boolean(stack[0]);
    });
    const chosen = ranked(valid, x => this.state.cards.filter(c => c.controller === 1 && c.code === artworkCode(x.code)).length * 50 -
      this.deck.main.filter(c => c === artworkCode(x.code)).length * 30)[0];
    if (!chosen) return this.fail('no legal physical card available for announcement');
    return this.emit({ value: chosen.item.code }, 'announce a legal physical card code', artworkCode(chosen.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry) return this.fail('native RETRY');
    if (p.player !== undefined && p.player !== 0) return this.fail('invalid prompt player');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = p.code || p.card?.code;
        const offered = p.description === undefined ? p.card?.description : p.description;
        if (!natural(code) || !code || p.code !== undefined && !natural(p.code) ||
            offered !== undefined && !natural(offered)) return this.fail('missing or malformed optional trigger context');
        const description = offered ?? 0;
        const c = this.confirmationCard(code, description);
        if (description === 94) return this.continuousFollowUp(c);
        if (![0, 221].includes(description) && descriptionIndex(c.code, description) < 0)
          return this.fail(`uncovered optional description ${description}`);
        const label = this.chains.length ? '连锁发动' : '发动';
        const effect = this.effect(c, description, label);
        return this.activation(c, effect) > 0 ?
          this.choose({ label, value: 1, card: c, descriptionId: description }, `accept trigger ${c.code} effect ${effect}`) :
          this.emit({ value: 0 }, 'decline an optional effect with insufficient benefit', c.code);
      }
      case 13: return this.confirm();
      case 14: return this.option();
      case 15: case 20: case 26: return this.cards();
      case 18: case 24: return this.places();
      case 19: {
        const code = p.code === undefined ? undefined : artworkCode(p.code);
        if (!natural(code) || !code) return this.fail('missing monster ID for position');
        const c = this.intent?.card.code === code ? this.intent.card :
          this.state.cards.find(x => x.controller === 0 && x.code === code && [HAND, GY, EXTRA].includes(x.location)) ??
          { code, controller: 0, location: MZ };
        const options = this.options(), desired = this.position(c);
        if (options.some(x => ![1, 2, 4, 8].includes(x.value))) return this.fail('invalid monster position mask');
        const value = [desired, desired === 1 ? 4 : 1, 8, 2].find(n => options.some(x => x.value === n));
        if (value === undefined) return this.fail('no legal monster position');
        return this.emit({ value }, 'select a legal position for the current battle outlook', code);
      }
      case 21: case 25: {
        if (!p.cards?.length || p.cards.length > 64) return this.fail('malformed native ordering');
        const cards = p.cards.map(c => this.detail(c));
        if (p.opcode === 25 && cards.every(c => c.controller === 0 && c.location === DECK)) {
          // The wire encoder expects top-first indices and converts them to
          // one rank per original candidate. Preserve all native slots.
          const order = ranked(cards, c => this.search(c));
          this.m.knownTop = order.flatMap(x => x.item.code ? [x.item.code] : []);
          return this.emit({ indices: order.map(x => x.index) }, 'put the most valuable next draw on top of the deck', order[0].item.code);
        }
        const order = ranked(cards, c => c.code === C.ice ? 100 : c.code === C.glass ? 15 :
          c.code === C.circle ? 20 : finite(this.search(c)));
        return this.emit({ indices: order.map(x => x.index) }, 'order all native candidates with the stronger triggers last');
      }
      case 22: {
        const { cards, count, counterType } = p;
        if (!cards?.length || cards.length > 32 || !natural(counterType) || !natural(count) || !count ||
            cards.some(c => !natural(c.available))) return this.fail('malformed native counter allocation');
        let remaining = count;
        const counts = cards.map(() => 0);
        for (const { item, index } of ranked(cards.map(c => this.detail(c)), c => -this.keep(c))) {
          counts[index] = Math.min(remaining, item.available!);
          remaining -= counts[index];
        }
        if (remaining) return this.fail('insufficient offered counters');
        return this.emit({ counts }, 'pay native counters from expendable cards');
      }
      case 23: return this.sum();
      case 132: {
        if (!this.options().some(x => x.value === 2)) return this.fail('invalid rock-paper-scissors options');
        return this.emit({ value: 2 }, 'choose scissors');
      }
      case 140: case 141: {
        const options = this.options(), count = p.count, stat = p.opcode === 140 ? race : attribute;
        if (!natural(count) || !count || count > options.length ||
            options.some(c => c.value <= 0 || c.value > 0x80000000 || (c.value & (c.value - 1)) !== 0))
          return this.fail('invalid native flag declaration');
        const score = (x: Choice) => 2 * this.foes.filter(c => stat(c) === x.value).length -
          this.field.filter(c => stat(c) === x.value).length;
        return this.emit({ indices: ranked(options, score).slice(0, count).map(x => x.index) }, 'declare flags from the public board');
      }
      case 142: return this.announcement();
      case 143: {
        const options = this.options();
        if (options.some(x => !natural(Number(x.label)))) return this.fail('invalid native number declaration');
        return this.emit({ value: ranked(options, x => this.foes.filter(c => level(c) === Number(x.label)).length)[0].item.value },
          'choose a number from visible monster levels');
      }
      default: return this.fail('unsupported native prompt');
    }
  }
}
