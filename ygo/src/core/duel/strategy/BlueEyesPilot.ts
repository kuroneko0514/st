// @ts-ignore TS5097: the standalone Node pilot imports TypeScript directly.
import { GENERIC_CODES, guardNormalSummon, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow,
  publicEffectClearsBoard, publicEffectSpecialSummons, publicEffectThreatensFieldTarget, publicMonsterTargetable,
  publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
  sharedCounterRegistry, PublicConfirmedSelection, PublicNamedNegation, type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const BLUE_EYES = {
  white: 89631139, alternative: 38517737, spiritWhite: 45467446, ancients: 71039903,
  legend: 79814787, sage: 8240199, veiler: 97268402, cyclone: 5133471, duster: 18144506,
  returnLords: 6853254, desires: 35261759, tradeIn: 38120068, consonance: 39701395,
  shrine: 41620959, melody: 48800175, soulCharge: 54447022, reborn: 83764718, cry: 87025064,
  castle: 63422098, azure: 40908371, spirit: 59822133, darkMatter: 58820923, blade: 2530830,
  armor: 39030163, prime: 31801517, cipher: 18963306, hope: 63767246, princess: 33909817,
  jet: 30576089, tyrant: 11443677, eyesSpirit: 42097666, prayer: 80326401, ultimateSpirit: 89604813,
  majesty: 43219114, mausoleum: 24382602, dictator: 66961194, ultimateFusion: 71143015,
  moon: 33698022, spheres: 24361622, trueLight: 62089826, maidenWhite: 17947697, maidenBlue: 88241506,
  ash: 14558127, maxx: 23434538, imperm: 10045474, called: 24224830,
  photon: 93717133, ultimate: 23995346, burst: 17655904,
} as const;

const C = BLUE_EYES;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 16, EFFECT = 32, FUSION = 64, RITUAL = 128;
const TUNER = 0x1000, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const LIGHT = 16, DRAGON = 8192, SPELLCASTER = 2, PLANT = 1024;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const TIMING_MAIN_END = 0x4;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505, hand: 506,
  special: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceup: 514, equip: 518,
  detach: 519, control: 520, reveal: 526, toField: 527, tribute: 531, link: 533, attack: 549,
  target: 551, negate: 573,
};
type Card = PublicCard & {
  alias?: number; renamed?: boolean; defense?: number; description?: number; rank?: number; link?: number;
  linkMarker?: number; tribute?: number; parameter?: number; available?: number; direct?: boolean;
  forced?: boolean; setcode?: string; specialSummoned?: boolean;
  originalType?: number; equipTarget?: PublicTarget | null; equippedTo?: PublicTarget | null;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; code?: number; card?: Card;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; timing?: number[]; min?: number; max?: number; count?: number; counterType?: number; mode?: number;
  target?: number; forced?: boolean; finishable?: boolean; cancelable?: boolean;
  filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  fault?: string | null; counts?: Record<string, number>[];
};
type Message = { opcode: number; raw: string; index?: number };
type Deck = { main: readonly number[]; extra: readonly number[] };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Plan = { code: number; materials: Card[]; score: number };
type CalledPlan = { code: number; target?: PublicTarget; lost?: boolean };
type Intent = { card: Card; effect: number; plan?: Plan; label: string; called?: CalledPlan; trueLightMode?: 1 | 2 };
type Chain = PublicEffect & { intent?: Intent; activationNegated?: boolean };
type MonsterStats = readonly [level: number, attack: number, defense: number, race?: number, flags?: number, rank?: number];
const stats: Readonly<Partial<Record<number, MonsterStats>>> = {
  [C.white]: [8, 3000, 2500, DRAGON, NORMAL], [C.alternative]: [8, 3000, 2500],
  [C.spiritWhite]: [8, 2500, 2000], [C.ancients]: [1, 600, 500, DRAGON, TUNER],
  [C.legend]: [1, 300, 250, DRAGON, TUNER], [C.sage]: [1, 0, 1500, SPELLCASTER, TUNER],
  [C.veiler]: [1, 0, 0, SPELLCASTER, TUNER], [C.maidenWhite]: [1, 0, 0, SPELLCASTER, TUNER],
  [C.maidenBlue]: [1, 0, 0, SPELLCASTER, TUNER], [C.jet]: [8, 3000, 0],
  [C.dictator]: [4, 1200, 1100, SPELLCASTER], [C.ash]: [3, 0, 1800, 16, TUNER],
  [C.maxx]: [2, 500, 200, 2048], [C.castle]: [9, 2900, 2800, 256, SYNCHRO],
  [C.azure]: [9, 2500, 3000, DRAGON, SYNCHRO], [C.spirit]: [9, 2500, 3000, DRAGON, SYNCHRO],
  [C.moon]: [7, 2400, 1800, DRAGON, SYNCHRO], [C.ultimateSpirit]: [12, 3500, 4000, DRAGON, SYNCHRO],
  [C.cipher]: [0, 3000, 2500, DRAGON, XYZ, 8], [C.armor]: [0, 4000, 3500, DRAGON, XYZ, 8],
  [C.blade]: [0, 3200, 2800, DRAGON, XYZ, 9], [C.darkMatter]: [0, 4000, 0, DRAGON, XYZ, 9],
  [C.prime]: [0, 4000, 3000, DRAGON, XYZ, 8], [C.hope]: [0, 3000, 2500, DRAGON, XYZ, 8],
  [C.princess]: [0, 1800, 100, PLANT, XYZ, 1], [C.tyrant]: [8, 3400, 2900, DRAGON, FUSION],
  [C.eyesSpirit]: [0, 300, 0, DRAGON, LINK], [C.spheres]: [0, 0, 0, DRAGON, LINK],
  [C.photon]: [8, 3000, 2500], [C.ultimate]: [12, 4500, 3800, DRAGON, FUSION],
};
const normalSummonHandTraps = new Set<number>([C.ash, C.maxx, C.veiler, 73642296, 59438930, 94145021,
  62015408, 24508238, 52038441, 27204311, DRAW_HAND_TRAPS.fuwalos, DRAW_HAND_TRAPS.purulia, DRAW_HAND_TRAPS.nyalus]);
const traps = new Set<number>([C.imperm, C.majesty, C.trueLight]);
const blue = new Set<number>([C.white, C.alternative, C.spiritWhite, C.jet, C.spirit, C.ultimateSpirit, C.tyrant, C.ultimate]);
const galaxy = new Set<number>([C.cipher, C.armor, C.prime, C.blade, C.darkMatter]);
const galaxyUpgrades = new Set<number>([C.armor, C.blade, C.darkMatter]);
const bosses = new Set<number>([C.spirit, C.hope, C.azure, C.ultimateSpirit, C.tyrant, C.jet, C.spheres]);
const imperialIronWall = 30459350;
const banishLocks = new Set<number>([imperialIronWall, 47355498]); // Imperial Iron Wall, Necrovalley
const graveRedirects = new Set<number>([30241314, 81674782, 61528025, 94853057]); // Macro Cosmos, Dimensional Fissure, the two Banishers
const darkLaw = 58481572;
const chaosDragons = new Set<number>([55410871, 20654247]);
const skillDrain = 82732705;
const yubelLovingDefender = 47172959;
const jetImmuneMonsters = new Set([27279764, 40061558, 54082269, 86221741]);
const disruptiveBackrow = new Set<number>([C.trueLight, skillDrain, 90846359, 53334471, 24207889, 58921041,
  23516703, 61740673, 85742772, 3136426]);
const blueBackrow: readonly number[] = [C.prayer, C.majesty, C.trueLight, C.ultimateFusion, C.mausoleum, C.burst, C.cry];
const developmentSpells = new Set<number>([C.shrine, C.melody, C.consonance, C.tradeIn, C.desires]);
const dictatorDiscards = new Set<number>([C.spiritWhite, C.jet, C.legend, C.maidenWhite, C.maidenBlue,
  C.dictator, C.prayer, C.majesty, C.trueLight, C.ultimateFusion, C.burst]);
const mirrorSpells = new Set<number>([C.melody, C.returnLords, C.reborn, C.soulCharge, C.shrine,
  C.desires, C.consonance, C.tradeIn, C.cry, C.duster]);
const mirrorGraveEffects = new Set<number>([C.ancients, C.returnLords, C.cyclone]);
const dragonRemoval = new Set<number>([C.alternative, C.armor, C.blade, C.cipher]);
const monsterWipes = new Set<number>([12580477, 53129443]);

const id = (code: number, effect = 0) => code * 16 + effect;
const effectIndex = (code: number, description: number) => Math.floor(description / 16) === code ? description % 16 : -1;
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;
const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const attackPosition = (c: Card) => Boolean((c.position ?? 1) & 1);
const live = (c: Card) => face(c) && !((c.status ?? 0) & 1);
const slot = (c: Pick<Card, 'controller' | 'location' | 'sequence'>) => `${c.controller}:${c.location}:${c.sequence ?? 0}`;
const sameSlot = (a: Parameters<typeof slot>[0], b: Parameters<typeof slot>[0]) => slot(a) === slot(b);
const same = (a: Card, b: Card) => a.code === b.code && sameSlot(a, b);
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const atk = (c: Card) => Math.max(0, c.attack ?? stats[c.code]?.[1] ?? 0);
const def = (c: Card) => Math.max(0, c.defense ?? stats[c.code]?.[2] ?? 0);
const battleStat = (c: Card) => attackPosition(c) ? atk(c) : def(c);
const level = (c: Card) => c.level ?? stats[c.code]?.[0] ?? 0;
const rank = (c: Card) => c.rank ?? stats[c.code]?.[5] ?? 0;
const type = (c: Card) => c.type ?? (stats[c.code] ?
  MONSTER | (stats[c.code]?.[4] ?? 0) | (c.code === C.white || c.code === C.ultimate ? 0 : EFFECT) :
  traps.has(c.code) ? TRAP : c.code ? SPELL : 0);
const eyesSpiritRestricts = (c: Card) => c.location === GY && (c.code === C.spiritWhite || Boolean(type(c) & EFFECT));
const race = (c: Card) => c.race ?? stats[c.code]?.[3] ?? (stats[c.code] ? DRAGON : 0);
const attribute = (c: Card) => c.attribute ?? (c.code === C.ash ? 4 : c.code === C.maxx || c.code === C.castle ? 1 :
  c.code === C.dictator || c.code === C.darkMatter ? 32 : stats[c.code] ? LIGHT : 0);
const dragon = (c: Card) => Boolean(race(c) & DRAGON);
const tuner = (c: Card) => Boolean(type(c) & TUNER);
const lightOne = (c: Card) => level(c) === 1 && tuner(c) && attribute(c) === LIGHT;
const normalDragon = (c: Card) => dragon(c) && (Boolean(type(c) & NORMAL) ||
  c.code === C.spiritWhite && [HAND, GY].includes(c.location));
const namedWhite = (c: Card) => c.code === C.white ||
  c.code === C.alternative && [MZ, GY].includes(c.location) && (c.location === GY || live(c)) ||
  !!c.renamed && artworkCode(c.alias ?? 0) === C.white;
const isBlue = (c: Card) => blue.has(c.code) || hasSet(c, 0xdd);
const cipherName = (c: Card) => c.code === C.cipher || !!c.renamed && artworkCode(c.alias ?? 0) === C.cipher;
const isGalaxyXyz = (c: Card) => (Boolean(type(c) & XYZ) || rank(c) > 0) &&
  (galaxy.has(c.code) || cipherName(c) || hasSet(c, 0x107b));
const canOverlayGalaxy = (code: number, c: Card, stolenCode?: number) => {
  const original = stolenCode ?? c.code;
  // The bundled No.95 and Cipher Blade have unnegatable material restrictions.
  return face(c) && original !== C.darkMatter && original !== C.blade &&
    (stolenCode === undefined ? isGalaxyXyz(c) : Boolean(type(c) & XYZ) || rank(c) > 0) &&
    (code !== C.armor || stolenCode !== undefined || original !== C.armor) &&
    (code !== C.blade || rank(c) === 8);
};
const battlePhase = (phase: number) => phase >= 8 && phase <= 128;
const activate = (label: string) => label === '发动' || label === '连锁发动';
const knownDescription = (c: Card, value: number) => effectIndex(c.code, artworkDescription(value));
const offeredDescription = (o: Choice) => artworkDescription(o.descriptionId ?? o.card?.description ?? 0);
const sortBy = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function hasSet(c: Card, setcode: number): boolean {
  for (let set = BigInt.asUintN(64, BigInt(c.setcode ?? '0')); set; set >>= 16n) {
    const word = Number(set & 0xffffn);
    if ((word & 0xfff) === (setcode & 0xfff) && (word & setcode & 0xf000) === (setcode & 0xf000)) return true;
  }
  return false;
}

function groups<T>(pool: readonly T[], min: number, max: number): T[][] {
  const result: T[][] = [];
  function visit(start: number, group: T[]) {
    if (group.length >= min) result.push(group);
    if (group.length === max) return;
    for (let i = start; i < pool.length; i++) visit(i + 1, [...group, pool[i]]);
  }
  visit(0, []);
  return result;
}

function removeGraveSequence(slots: Set<number>, sequence: number) {
  const remaining = [...slots];
  slots.clear();
  for (const n of remaining) if (n !== sequence) slots.add(n > sequence ? n - 1 : n);
}

class Memory {
  readonly trace: (Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number })[] = [];
  readonly confirmed = new PublicConfirmedSelection();
  readonly named = new PublicNamedNegation();
  readonly chains = new Map<number, Chain>();
  readonly used = new Set<string>();
  readonly enemyUsed = new Set<string>();
  readonly attacked = new Map<string, number>();
  readonly attackedTargets = new Map<string, Set<string>>();
  readonly noAttack = new Set<string>();
  readonly alternativeAttackLock = new Set<string>();
  readonly spentAlternativesInGrave = [new Set<number>(), new Set<number>()];
  readonly tagTargets = new Set<string>();
  readonly azureProtected = new Map<string, number>();
  readonly proper = new Set<string>();
  readonly specialSummoned = new Set<string>();
  readonly freshAncients = new Set<number>();
  readonly stolen = new Map<string, number>();
  readonly doubleAttack = new Set<string>();
  readonly equips = new Map<string, PublicTarget>();
  readonly taxes = new Set<number>();
  readonly impermColumns = new Set<number>();
  cursor = 0;
  turn = 0;
  hint = 0;
  resolving?: number;
  pending?: Intent;
  procedure?: Intent;
  attackChoice?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  cipherLock?: string;
  soulLock = false;
  alternativeSummoned = false;
  shrineSent = false;
  searchLock = false;
  recentSummons: Card[] = [];
  private summoning = false;
  private initialized = false;

  private newTurn() {
    this.hint = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.taxes.clear();
    this.impermColumns.clear();
    this.attacked.clear();
    this.attackedTargets.clear();
    this.freshAncients.clear();
    this.alternativeAttackLock.clear();
    for (const slots of this.spentAlternativesInGrave) slots.clear();
    this.doubleAttack.clear();
    this.pending = this.procedure = this.attackChoice = this.battle = undefined;
    this.cipherLock = undefined;
    this.soulLock = this.alternativeSummoned = this.searchLock = false;
    this.shrineSent = false;
    this.recentSummons = [];
    this.summoning = false;
    for (const [key, until] of this.azureProtected) if (until < this.turn) this.azureProtected.delete(key);
  }

  observe(state: State, history: readonly Message[]) {
    if (history.length < this.cursor || state.turn < this.turn) throw new Error('BlueEyes native history regressed');
    const incoming = history.slice(this.cursor);
    if (!this.initialized) {
      this.turn = state.turn - incoming.filter(e => e.opcode === 40).length;
      this.initialized = true;
    }
    if (this.turn < 0) throw new Error('BlueEyes native history has too many turns');
    for (const e of incoming) {
      if (!/^(?:[0-9a-f]{2})+$/i.test(e.raw) || parseInt(e.raw.slice(0, 2), 16) !== e.opcode)
        throw new Error(`BlueEyes malformed native event at ${e.index ?? '?'}`);
    }
    for (const e of artworkMessages(incoming)) {
      const b = Uint8Array.from(e.raw.match(/../g)!, x => parseInt(x, 16));
      const view = new DataView(b.buffer);
      const length = (n: number) => {
        if (b.length !== n) throw new Error(`BlueEyes native event ${e.opcode}: expected ${n} bytes`);
      };
      const zone = (i: number): PublicTarget => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2] });
      const code = () => artworkCode(view.getUint32(1, true) & 0x7fffffff);
      this.confirmed.observe(e.opcode, b);
      switch (e.opcode) {
        case 1: throw new Error('BlueEyes native RETRY');
        case 2:
          if (b.length === 1) break;
          length(7);
          if (b[1] === 3 && b[2] === 0) this.hint = view.getUint32(3, true);
          if (b[1] === 11 && this.resolving !== undefined) {
            const link = this.chains.get(this.resolving);
            const mask = view.getUint32(3, true);
            // The successful resolution reports the spell column relative to its owner.
            if (link?.card === GENERIC_CODES.imperm && !link.disabled && b[2] === link.owner) {
              for (let seq = 0; seq < 5; seq++)
                if (mask === 1 << (8 + seq)) this.impermColumns.add(link.owner === 0 ? seq : 4 - seq);
            }
          }
          break;
        case 40: length(2); this.turn++; this.newTurn(); break;
        case 41:
          length(3);
          this.hint = 0;
          this.pending = this.procedure = undefined;
          if (!battlePhase(view.getUint16(1, true))) this.battle = this.attackChoice = undefined;
          break;
        case 50:
          length(17);
          this.move(code(), zone(5), zone(9), view.getUint32(13, true), state.cards); break;
        case 53:
          length(10);
          if (b[9] & 10) this.noAttack.delete(slot(zone(5)));
          break;
        case 60: case 62: case 64:
          length(9);
          if (!this.summoning) this.recentSummons = [];
          this.summoning = true;
          const summoned = { ...zone(5), code: code(), position: b[8], specialSummoned: e.opcode === 62 };
          this.recentSummons.push(summoned);
          if (summoned.specialSummoned) this.specialSummoned.add(slot(summoned));
          break;
        case 61: case 63: case 65:
          length(1);
          if (e.opcode === 63 && this.procedure?.label === '特殊召唤') {
            for (const c of this.recentSummons) if (c.controller === 0 && (c.code === this.procedure.card.code))
              this.proper.add(slot(c));
          }
          this.procedure = undefined;
          this.summoning = false;
          break;
        case 70: {
          length(17);
          const card = code(), owner = b[9], location = b[6], sequence = b[7];
          const description = artworkDescription(view.getUint32(12, true)), index = b[16];
          if (owner > 1 || !index || this.chains.has(index)) throw new Error('BlueEyes invalid native chain link');
          const intent = owner === 0 && this.pending?.card.code === card ? this.pending : undefined;
          if (intent) this.pending = undefined;
          const described = card === C.eyesSpirit ? effectIndex(card, description) : -1;
          const effect = described >= 0 ? described :
            intent?.effect ?? inferEffect({ card, location, description }, [...this.chains.values()].at(-1));
          this.chains.set(index, { key: String(index), card, owner, location, sequence, description, effect, intent });
          if (owner === 0) {
            this.used.add(`${card}:${effect}`);
            this.used.add(`${card}:${effect}:${slot({ controller: owner, location, sequence })}`);
          } else this.enemyUsed.add(`${card}:${effect}:${location}`);
          if (card === C.alternative && location === MZ && effect === 0)
            this.alternativeAttackLock.add(slot({ controller: owner, location, sequence }));
          break;
        }
        case 72: case 73: case 75: case 76: {
          length(2);
          const link = this.chains.get(b[1]);
          if (!link) throw new Error('BlueEyes unknown native chain link');
          if (e.opcode === 72) this.resolving = b[1];
          else if (e.opcode === 73) {
            this.resolving = undefined;
            link.resolved = true;
            if (!link.disabled) this.resolve(link, state.cards);
          } else {
            link.disabled = true;
            link.activationNegated = e.opcode === 75 || link.activationNegated;
          }
          break;
        }
        case 74:
          length(1);
          this.soulLock ||= [...this.chains.values()].some(e => e.owner === 0 && e.card === C.soulCharge && !e.activationNegated);
          this.chains.clear();
          this.resolving = this.pending = undefined;
          this.hint = 0;
          break;
        case 83: {
          length(2 + 4 * b[1]);
          const link = this.chains.get(this.resolving ?? -1) ?? [...this.chains.values()].at(-1);
          if (link) link.targets = [...link.targets ?? [], ...Array.from({ length: b[1] }, (_, i) => zone(2 + 4 * i))];
          break;
        }
        case 93:
          length(9);
          this.equips.set(slot(zone(1)), zone(5));
          break;
        case 95: length(5); this.equips.delete(slot(zone(1))); break;
        case 110: {
          length(9);
          const attacker = zone(1), defender = b[6] ? zone(5) : undefined;
          const key = slot(attacker);
          this.attacked.set(key, (this.attacked.get(key) ?? 0) + 1);
          if (defender) {
            const targets = this.attackedTargets.get(key) ?? new Set<string>();
            targets.add(slot(defender));
            this.attackedTargets.set(key, targets);
          }
          this.battle = { attacker, defender };
          break;
        }
        case 112: case 114: this.battle = this.attackChoice = undefined; break;
      }
    }
    if (this.turn < state.turn) { this.turn = state.turn; this.newTurn(); }
    if (this.turn !== state.turn) throw new Error('BlueEyes native turn mismatch');
    this.cursor = history.length;
  }

  private resolve(link: Chain, cards: readonly Card[]) {
    if (link.card === C.azure && link.effect === 0)
      for (const c of cards) if (c.controller === link.owner && c.location === MZ && dragon(c) && face(c))
        this.azureProtected.set(slot(c), this.turn + 1);
    if (link.owner === 1) {
      if (isDrawTax(link.card)) this.taxes.add(link.card);
      if (link.card === 94145021) this.searchLock = true;
      return;
    }
    const key = slot({ controller: link.owner, location: link.location, sequence: link.sequence });
    if (link.card === C.cipher) this.cipherLock = key;
    if (link.card === C.darkMatter && link.effect === 2) this.doubleAttack.add(key);
  }

  private move(code: number, from: PublicTarget, to: PublicTarget, reason: number, cards: readonly Card[]) {
    const before = slot(from), after = slot(to);
    if (before === after) return;
    const source = this.chains.get(this.resolving ?? -1);
    if (source && to.location === BANISHED) this.named.observeBanish(source.card, code, from.location, this.turn);
    if (from.location === GY) {
      for (const plan of new Set([this.pending?.called, ...[...this.chains.values()].map(link => link.intent?.called)])) {
        const target = plan?.target;
        if (!plan || !target || target.controller !== from.controller) continue;
        if (target.sequence === from.sequence) plan.lost = true;
        else if (target.sequence > from.sequence) target.sequence--;
      }
      if (from.controller === 0) removeGraveSequence(this.freshAncients, from.sequence ?? 0);
      removeGraveSequence(this.spentAlternativesInGrave[from.controller], from.sequence ?? 0);
    }
    if (to.controller === 0 && to.location === GY && code === C.ancients) this.freshAncients.add(to.sequence);
    if (to.location === GY && code === C.alternative && this.alternativeAttackLock.has(before))
      this.spentAlternativesInGrave[to.controller].add(to.sequence ?? 0);
    const stays = from.location === MZ && to.location === MZ;
    for (const set of [this.noAttack, this.alternativeAttackLock, this.tagTargets, this.proper, this.specialSummoned, this.doubleAttack])
      if (set.delete(before) && stays) set.add(after);
    const stolenCode = this.stolen.get(before);
    this.stolen.delete(before);
    if (stolenCode !== undefined && stays && to.controller === 0) this.stolen.set(after, stolenCode);
    for (const map of [this.attacked, this.azureProtected]) {
      const value = map.get(before);
      map.delete(before);
      if (value !== undefined && stays) map.set(after, value);
    }
    if (from.location === MZ) {
      const targets = this.attackedTargets.get(before);
      this.attackedTargets.delete(before);
      if (targets && stays) this.attackedTargets.set(after, targets);
      for (const targets of this.attackedTargets.values()) {
        if (targets.delete(before) && stays) targets.add(after);
      }
    }
    if (this.cipherLock === before) this.cipherLock = stays ? after : 'removed';
    if (from.location === SZ) this.equips.delete(before);
    if (to.location === MZ && !stays) this.azureProtected.delete(after);
    if (to.controller !== 0 || to.location !== MZ) return;
    if (source?.owner === 0 && source.card === C.spirit && source.effect === 1 && from.location === EXTRA)
      this.tagTargets.add(after);
    if (source?.owner === 0 && source.card === C.cipher && from.controller === 1 && stays) this.stolen.set(after, code);
    if (source?.owner === 0 && source.card === C.eyesSpirit && source.effect === 2 && !source.disabled && from.location === GY) {
      const landed = cards.find(c => c.code === code && sameSlot(c, to));
      if (eyesSpiritRestricts({ ...from, code, type: landed?.type })) this.noAttack.add(after);
    }
    if (from.location === EXTRA && reason & 8) this.proper.add(after);
  }
}

function inferEffect(e: Pick<PublicEffect, 'card' | 'location' | 'description'>, previous?: PublicEffect) {
  const idx = effectIndex(e.card, e.description ?? 0);
  if (idx >= 0) return idx;
  switch (e.card) {
    case C.dictator: return Number(e.location === MZ);
    case C.ancients: return 1;
    case C.cyclone: return Number(e.location === GY);
    case C.sage: return Number(e.location === HAND);
    case C.prayer: return Number(e.location === GY);
    case C.spirit: return previous?.location === GY ? 0 : 1;
    case C.armor: return 2;
    case C.blade: case C.darkMatter: return e.location === GY && e.card === C.blade ? 2 : 1;
    case C.ultimateSpirit: return e.location === GY ? 2 : 1;
    default: return 0;
  }
}

export class BlueEyesPilot {
  readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(c => integer(c) && c > 0 && c < 0x7fffffff)))
      throw new Error('BlueEyes requires native main and extra deck ID arrays');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'blueeyes', stage: 'development', trace: this.memory.trace };
  }

  answer(printed: State, messages: readonly Message[]): Decision | undefined {
    if (printed?.fault) throw new Error(`BlueEyes native fault: ${printed.fault}`);
    if (!printed || !integer(printed.turn) || ![0, 1].includes(printed.turnPlayer) || !integer(printed.phase) ||
        !Array.isArray(printed.lp) || printed.lp.length !== 2 || !printed.lp.every(integer) ||
        !Array.isArray(printed.cards) || !Array.isArray(messages)) throw new Error('BlueEyes malformed native state');
    const state = artworkView(printed);
    this.memory.observe(state, messages);
    if (!state.prompt || state.prompt.player === 1) return;
    state.cards = state.cards.map(c => this.memory.noAttack.has(slot(c)) ? { ...c, status: (c.status ?? 0) | 1 } : c);
    return new Window(state, state.prompt, this.memory, this.deck, printed).answer();
  }
}

class Window {
  readonly state: State;
  readonly p: Prompt;
  readonly m: Memory;
  readonly deck: Deck;
  readonly printed: State;
  readonly hand: Card[];
  readonly field: Card[];
  readonly grave: Card[];
  readonly library: Card[];
  readonly extra: Card[];
  readonly backrow: Card[];
  readonly enemy: Card[];
  readonly foes: Card[];
  readonly chains: Chain[];
  readonly opposing?: Chain;
  readonly intent?: Intent;
  readonly source?: number;
  readonly sourceEffect: number;
  readonly hint: number;
  readonly utility: UtilityFrame;
  readonly attacker?: Card;
  readonly defender?: Card;
  readonly ours: boolean;
  readonly canBattle: boolean;
  readonly free: number;
  private currentBattleDamage?: number;

  constructor(state: State, p: Prompt, m: Memory, deck: Deck, printed: State) {
    this.state = state;
    this.p = p;
    this.m = m;
    this.deck = deck;
    this.printed = printed;
    const own = state.cards.filter(c => c.controller === 0);
    this.hand = own.filter(c => c.location === HAND);
    this.field = own.filter(c => c.location === MZ);
    this.grave = own.filter(c => c.location === GY);
    this.library = own.filter(c => c.location === DECK);
    this.extra = own.filter(c => c.location === EXTRA);
    this.backrow = own.filter(c => c.location === SZ);
    this.enemy = state.cards.filter(c => c.controller === 1 && [MZ, SZ].includes(c.location));
    this.foes = this.enemy.filter(c => c.location === MZ);
    this.free = 5 - this.field.filter(c => (c.sequence ?? 0) < 5).length;
    this.ours = state.turnPlayer === 0;
    this.canBattle = this.ours && state.turn > 1 && !m.soulLock && (state.phase === MAIN1 || battlePhase(state.phase)) &&
      (p.opcode !== 11 || p.choices?.some(o => o.label === '进入战斗阶段') === true);
    this.chains = [...m.chains.values()].filter(c => !c.resolved);
    const last = this.chains.at(-1);
    const resolving = m.chains.get(m.resolving ?? -1);
    const selecting = [13, 14, 15, 20, 22, 23, 26].includes(p.opcode) || p.opcode === 12 && p.description === 94;
    const lower = last?.owner === 0 && selecting ? this.chains.slice(0, -1) : this.chains;
    const opposing = lower.at(-1);
    if (opposing?.owner === 1 && !opposing.disabled) this.opposing = opposing;
    this.intent = resolving?.intent ?? m.pending ?? last?.intent ?? m.procedure;
    this.source = resolving?.card ?? this.intent?.card.code ?? last?.card;
    this.sourceEffect = resolving?.effect ?? this.intent?.effect ?? last?.effect ?? 0;
    this.hint = integer(p.hint) ? p.hint : m.hint;
    this.attacker = this.at(m.battle?.attacker) ?? (m.attackChoice && this.detail(m.attackChoice));
    this.defender = this.at(m.battle?.defender);
    this.utility = {
      ...state,
      cards: state.cards.map(c => ({ ...c, type: type(c), race: race(c), attack: atk(c), defense: def(c), attribute: attribute(c) })),
      chains: lower, used: m.used, enemyUsed: m.enemyUsed,
      plannedSpecialSummons: this.free > 0 && (this.hand.some(isBlue) || this.grave.some(isBlue)),
    };
  }

  private fail(why: string): never {
    throw new Error(`BlueEyes turn ${this.state.turn} phase ${this.state.phase} opcode ${this.p.opcode} hint ${this.hint}: ${why}`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    const decision = { answer, reason };
    this.m.trace.push({ ...decision, turn: this.state.turn, phase: this.state.phase, opcode: this.p.opcode,
      hint: this.hint, source: this.source, card });
    return decision;
  }

  private at(zone?: PublicTarget) { return zone && this.state.cards.find(c => slot(c) === slot(zone)); }

  private detail(c: Card) {
    if (!c || !integer(c.code) || ![0, 1].includes(c.controller) || !integer(c.location))
      return this.fail('malformed native candidate');
    const card = this.m.confirmed.card(publicSelectionDetails(c, this.state.cards));
    return this.m.noAttack.has(slot(card)) ? { ...card, status: (card.status ?? 0) | 1 } : card;
  }

  private confirmationCard(code: number, description: number) {
    if (this.p.card) return this.detail({ ...this.p.card, code });
    const shown = this.state.cards.filter(c => c.controller === 0 && c.code === code);
    const link = this.chains.findLast(c => c.owner === 0 && c.card === code &&
      (!description || c.description === description || description === 94 && c.location === SZ));
    const linked = link && shown.find(c => c.location === link.location && c.sequence === link.sequence);
    const summoned = this.m.recentSummons.findLast(c => c.controller === 0 && c.code === code);
    const recent = summoned && shown.find(c => same(c, summoned));
    const field = code === C.trueLight ? shown.find(c => c.location === SZ && face(c)) : undefined;
    const card = linked ?? recent ?? field ?? (shown.length === 1 ? shown[0] : undefined);
    if (!card) return this.fail(`cannot identify native effect source ${code}`);
    return this.detail(card);
  }

  private used(code: number, effect = 0) { return this.m.used.has(`${code}:${effect}`); }
  private usedHere(c: Card, effect = 0) { return this.m.used.has(`${c.code}:${effect}:${slot(c)}`); }
  private held(code: number) { return has(this.hand, code) || has(this.backrow, code); }
  private count(cards: readonly Card[], code: number) { return cards.filter(c => c.code === code).length; }

  private deckCopies(code: number) {
    if (this.library.length || this.state.counts?.[0]?.[DECK] === 0) return this.count(this.library, code);
    const outside = this.state.cards.filter(c => c.controller === 0 && c.location !== DECK);
    return Math.max(0, this.deck.main.filter(n => n === code).length - this.count(outside, code));
  }

  private deckHas(code: number) { return this.deckCopies(code) > 0; }

  private extraHas(code: number) {
    if (this.extra.length || this.state.counts?.[0]?.[EXTRA] === 0) return has(this.extra, code);
    return this.deck.extra.includes(code) && !this.state.cards.some(c => c.controller === 0 && c.code === code);
  }

  private offersSummon(code: number) {
    return this.p.choices?.some(o => o.label === '特殊召唤' && o.card?.location === EXTRA && o.card.code === code);
  }

  private deckBlue() { return [C.white, C.spiritWhite, C.jet].some(c => this.deckHas(c)); }
  private spheresTargets() {
    const deck = this.library.length ? this.library : this.deck.main.filter(code => this.deckHas(code))
      .map(code => ({ code, controller: 0, location: DECK }));
    return [...this.hand, ...deck].filter(dragon);
  }

  private tunerSearch(exclude?: number) {
    return [C.ancients, C.legend, C.sage, C.veiler, C.maidenWhite, C.maidenBlue].some(c => c !== exclude && this.deckHas(c));
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (targeted && !this.targetable(c)) return 0;
    if (mode === 'destroy' && (c.location === MZ && live(c) && chaosDragons.has(c.code) || this.m.azureProtected.has(slot(c)) ||
        this.foes.some(j => j.code === C.jet && !same(c, j) && live(j)))) return 0;
    return publicFieldRemovalValue({ ...c, type: type(c), attack: atk(c) }, this.m.enemyUsed,
      { ...this.utility, mode, targeted });
  }

  private targetable(c: Card) {
    return !this.m.azureProtected.has(slot(c)) &&
      !(c.location === MZ && live(c) && chaosDragons.has(c.code)) &&
      !(c.location === MZ && face(c) && namedWhite(c) && this.spellTargets(true).some(t => t.code === C.trueLight && live(t))) &&
      publicMonsterTargetable(c, this.utility);
  }

  private best(cards: readonly Card[], score: (c: Card) => number) {
    return Math.max(0, ...cards.map(score));
  }

  private spellTargets(up?: boolean) {
    return this.enemy.filter(c => c.location === SZ && (up === undefined || up === face(c)));
  }

  private dangerousBackrow(c: Card) {
    return c.location === SZ && live(c) && (disruptiveBackrow.has(c.code) || banishLocks.has(c.code) ||
      graveRedirects.has(c.code) || this.removal(c, 'send', false) >= 90);
  }

  private skillDrainActive() {
    return this.state.cards.some(x => x.location === SZ && x.code === skillDrain && live(x));
  }

  private threatened(c: Card, link = this.opposing) {
    return !!link && (link.targets?.some(t => slot(t) === slot(c)) ||
      c.location === MZ && publicEffectClearsBoard(link) ||
      c.location === SZ && publicEffectClearsBackrow(link));
  }

  private alreadyProtected(c: Card) {
    return this.m.azureProtected.has(slot(c)) ||
      this.field.some(j => j.code === C.jet && !same(c, j) && live(j));
  }

  private canRevive(c: Card) {
    if (c.location !== GY || !(type(c) & MONSTER)) return false;
    const restricted = c.code === C.alternative || Boolean(type(c) & (FUSION | RITUAL | SYNCHRO | XYZ | LINK | 0x2000000));
    return !restricted || c.status === undefined || Boolean(c.status & 8);
  }

  private summonValue(c: Card, effectsAvailable = true) {
    const body = 15 + atk(c) / 60 + def(c) / 250 + Number(isBlue(c)) * 11;
    if (!effectsAvailable) return body;
    if (c.code === C.spiritWhite && this.best(this.spellTargets(), x => this.removal(x, 'banish')) > 0) return 145;
    if (c.code === C.ultimateSpirit) return 143;
    if (c.code === C.spirit) return 124;
    if (c.code === C.azure) return 114;
    if (c.code === C.jet && (!has(this.field, C.jet) || this.foes.length > 0)) return 119;
    if (c.code === C.alternative && this.foes.length && !this.lethal()) return 128;
    if (c.code === C.white) return this.field.some(x => x.code === C.ancients) ? 111 : 106;
    if (c.code === C.tyrant && this.foes.length > 1) return 124;
    if (c.code === C.maidenWhite && this.deckHas(C.trueLight)) return 91;
    if (tuner(c) && this.field.some(x => isBlue(x) && level(x) === 8)) return 83;
    return body;
  }

  private revivalTargets(code: number) {
    const own = this.grave.filter(c => this.canRevive(c));
    switch (code) {
      case C.returnLords: return own.filter(c => dragon(c) && [7, 8].includes(level(c)));
      case C.cry: case C.azure: return own.filter(normalDragon);
      case C.eyesSpirit: return [...own, ...this.hand.filter(c => c.code !== C.alternative)].filter(isBlue);
      case C.dictator: return own.filter(isBlue);
      case C.trueLight: return [...own, ...this.hand].filter(namedWhite);
      case C.maidenWhite: return own.filter(c => namedWhite(c) || lightOne(c));
      case C.ultimateSpirit: return own.filter(c => c.code !== C.ultimateSpirit && dragon(c) && attribute(c) === LIGHT);
      case C.reborn: return [...own, ...this.state.cards.filter(c => c.controller === 1 && this.canRevive(c))];
      case C.blade: return own.filter(cipherName);
      default: return own;
    }
  }

  private revivalValue(c: Card, source: number) {
    if (!this.canRevive(c) || source === C.returnLords &&
        (c.controller !== 0 || !dragon(c) || ![7, 8].includes(level(c)))) return -1000;
    if (c.code === C.spiritWhite) return !this.skillDrainActive() && this.spellTargets().some(x => this.removal(x, 'banish') > 0 &&
      (!face(x) || this.dangerousBackrow(x))) ? 220 : 102;
    if (c.code === C.alternative) {
      const fresh = !this.m.spentAlternativesInGrave[c.controller].has(c.sequence ?? 0) &&
        !this.m.named.active(c.code, this.state.turn);
      if (fresh && !this.skillDrainActive() && this.foes.some(x => this.cleanDestroy(x)) && !this.lethal()) return 215;
      const neededAttack = this.canBattle && !this.lethal() && (!this.foes.length || this.foes.some(x =>
        face(x) && battleStat(x) >= 2500 && this.canBeatInBattle(this.projectedMonster(c.code), x)));
      return fresh && source === C.returnLords && neededAttack ? 138 : 114;
    }
    if (c.code === C.jet) return !has(this.field, C.jet) && [...this.field, ...this.grave].some(x =>
      (x.location === GY || face(x)) && namedWhite(x)) ? 163 : 116;
    if (c.code === C.white) return 125;
    if (source === C.reborn) {
      switch (c.code) {
        case C.ultimateSpirit: return 190;
        case C.darkMatter: return 185;
        case C.hope: return 180;
        case C.spirit: return 176;
        case C.azure: return 172;
      }
    }
    return this.summonValue(c);
  }

  private whiteReserve() {
    return !this.m.alternativeSummoned && has(this.hand, C.alternative) && this.count(this.hand, C.white) <= 1;
  }

  private legendOpensHand() {
    return !this.m.searchLock && !has(this.hand, C.white) && this.deckHas(C.white) &&
      (!this.m.alternativeSummoned && has(this.hand, C.alternative) ||
        this.held(C.tradeIn) && !this.hand.some(x => this.drawFuel(x, C.tradeIn)));
  }

  private openingTerminals(field: readonly Card[]) {
    const bodies = field.filter(c => face(c) && level(c) === 8 && !(type(c) & (XYZ | LINK)));
    const spirit = this.extraHas(C.spirit) && !field.some(c => c.code === C.spirit && live(c)) &&
      field.some(c => face(c) && level(c) === 1 && tuner(c)) && bodies.some(isBlue);
    const hope = this.extraHas(C.hope) && !field.some(c => c.code === C.hope && live(c)) && bodies.length >= 2;
    return spirit && hope && bodies.length >= 3 ? 2 : Number(spirit || hope);
  }

  private cryOpeningExtension(c: Card) {
    return level(c) === 8 && this.openingTerminals([...this.field, { ...c, location: MZ, position: 1 }]) >
      this.openingTerminals(this.field);
  }

  private expend(c: Card) {
    if (c.location === MZ && this.m.stolen.has(slot(c))) return 160;
    if (c.code === C.ancients) return this.deckBlue() ? 145 : 89;
    if (c.code === C.legend) return this.deckHas(C.white) ? 120 : 72;
    if (c.code === C.cyclone) return 105;
    if (c.code === C.white && c.location === HAND) return this.whiteReserve() ? -140 : this.count(this.hand, C.white) > 1 ? 110 : 46;
    if (c.code === C.spiritWhite && c.location === HAND) return 94;
    if (c.code === C.alternative && c.location === HAND) return this.count(this.hand, C.alternative) > 1 ? 100 : has(this.hand, C.white) ? 8 : 64;
    if (c.code === C.jet && c.location === HAND) return 59;
    if (bosses.has(c.code) && live(c)) return -95;
    if (c.code === C.sage) return c.location === MZ ? 95 : this.count(this.hand, C.sage) > 1 ? 82 : 20;
    if (c.code === C.maidenWhite && this.deckHas(C.trueLight)) return -25;
    return 55 - atk(c) / 75 + (c.location === MZ && this.m.noAttack.has(slot(c)) ? 42 : 0);
  }

  private materialValue(c: Card) {
    if (this.m.alternativeAttackLock.has(slot(c))) return this.expend(c) + 200;
    return this.expend(c) - (this.canBattle && this.attacksLeft(c) > 0 ? atk(c) / 65 : 0);
  }

  private searchValue(c: Card) {
    if (c.code === C.maidenWhite && this.deckHas(C.trueLight) && !this.held(C.maidenWhite)) return 167;
    if (c.code === C.white) return !has(this.hand, C.white) ? 146 : 60;
    if (c.code === C.alternative) return !this.m.alternativeSummoned && !has(this.hand, C.alternative) ? 136 : 100;
    if (c.code === C.ancients) return this.held(C.consonance) || !has(this.hand, C.ancients) && this.deckBlue() ? 148 : 112;
    if (c.code === C.legend) return !has(this.hand, C.white) && has(this.hand, C.alternative) && this.deckHas(C.white) ? 153 :
      this.held(C.consonance) || !has(this.hand, C.white) ? 121 : 84;
    if (c.code === C.veiler) return has(this.hand, C.ancients) || !this.held(C.consonance) && has(this.hand, C.legend) ? 143 : 119;
    if (c.code === C.trueLight) return this.held(C.trueLight) ? 28 : 145;
    if (c.code === C.ultimateFusion) return this.fusionPlan() ? 153 : 88;
    if (c.code === C.majesty) return this.state.cards.some(x => x.controller === 0 && namedWhite(x)) ? 140 : 78;
    if (c.code === C.prayer) return this.hand.some(x => this.expend(x) >= 80) ? 144 : 108;
    if (c.code === C.mausoleum) return this.hand.some(lightOne) || this.field.some(face) ? 130 : 72;
    return 75 + this.summonValue(c) / 10;
  }

  private drawFuel(c: Card, source: number) {
    if (source === C.consonance) return dragon(c) && tuner(c) && atk(c) <= 1000;
    if (c.code === C.alternative && !this.m.alternativeSummoned && has(this.hand, C.white) &&
        this.count(this.hand, C.alternative) <= 1) return false;
    return level(c) === 8 && Boolean(type(c) & MONSTER) && !(namedWhite(c) && this.whiteReserve());
  }

  private summonTax(...sources: number[]) {
    const tax = this.m.taxes;
    return Number(tax.has(C.maxx)) +
      Number(tax.has(DRAW_HAND_TRAPS.fuwalos) && sources.some(x => x === DECK || x === EXTRA)) +
      Number(tax.has(DRAW_HAND_TRAPS.purulia) && sources.includes(HAND)) +
      Number(tax.has(DRAW_HAND_TRAPS.nyalus) && sources.some(x => x === GY || x === BANISHED));
  }

  private battlePower(c: Card, againstMonster: boolean) {
    if (againstMonster && c.code === C.prime && live(c) && (c.overlays?.length ?? 1) > 0) {
      const fieldRank = this.state.cards.filter(x => x.location === MZ && face(x)).reduce((n, x) => n + rank(x), 0);
      return atk(c) + 200 * (fieldRank + (this.field.some(x => same(c, x)) ? 0 : rank(c)));
    }
    return atk(c);
  }

  private damage(c: Card, difference: number) {
    const half = c.code === C.prime && live(c) && !c.overlays?.includes(C.photon);
    return Math.floor(Math.max(0, difference) / (half ? 2 : 1));
  }

  private attacksLeft(c: Card, foes: readonly Card[] = this.foes, extraAttack?: string) {
    const key = slot(c);
    if (!face(c) || !attackPosition(c) || !atk(c) || this.m.noAttack.has(key) || this.m.alternativeAttackLock.has(key)) return 0;
    const used = this.m.attacked.get(key) ?? 0;
    if (c.code === C.tyrant && live(c) && foes.length) {
      return foes.filter(d => !this.m.attackedTargets.get(key)?.has(slot(d))).length;
    }
    const limit = foes.length && (this.m.doubleAttack.has(key) || key === extraAttack) ? 2 : 1;
    return Math.max(0, limit - used);
  }

  private battleDamage(field: readonly Card[], foes: readonly Card[], lock = this.m.cipherLock,
    extraAttack?: string, directAttacker?: string) {
    if (!this.canBattle) return 0;
    const attackers = field.filter(c => this.attacksLeft(c, foes, extraAttack) > 0);
    if (directAttacker && (lock && lock !== directAttacker || !attackers.some(c => slot(c) === directAttacker))) return 0;
    const initial = attackers.map(c => this.attacksLeft(c, foes, extraAttack));
    const left = initial.slice();
    const attackedTargets = attackers.map(a => a.code === C.tyrant && live(a) ?
      foes.reduce((mask, d, j) => mask | (this.m.attackedTargets.get(slot(a))?.has(slot(d)) ? 1 << j : 0), 0) : -1);
    const memo = new Map<string, number>();
    const fieldRank = field.filter(face).reduce((n, c) => n + rank(c), 0);
    const walk = (mask: number, needed: number, canBounce: boolean): number => {
      if (mask === 0) {
        return attackers.reduce((n, c, i) => n + (left[i] === initial[i] && !this.m.attacked.has(slot(c)) &&
          (!lock || slot(c) === lock) ? this.damage(c, atk(c)) : 0), 0);
      }
      const key = `${mask}:${needed}:${canBounce}:${left.join(',')}:${attackedTargets.join(',')}`;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = directAttacker ? -Infinity : 0;
      const battleRank = fieldRank + foes.reduce((n, c, i) => n + ((mask & (1 << i)) && face(c) ? rank(c) : 0), 0);
      for (let i = 0; i < attackers.length; i++) {
        const a = attackers[i];
        if (!left[i] || slot(a) === directAttacker) continue;
        for (let j = 0; j < foes.length; j++) {
          if (!(mask & (1 << j)) || attackedTargets[i] >= 0 && attackedTargets[i] & (1 << j)) continue;
          const d = foes[j];
          if (canBounce && this.jetAvailable(a) && this.jetRemoval(d) > 0) {
            left[i]--;
            best = Math.max(best, walk(mask ^ (1 << j), needed, false));
            left[i]++;
          }
          if (!face(d)) continue;
          const power = atk(a) + (a.code === C.prime && live(a) && (a.overlays?.length ?? 1) > 0 ? 200 * battleRank : 0);
          if (!this.safeBattle(a, d, power)) continue;
          const diff = power - (attackPosition(d) ? atk(d) : def(d));
          const trade = diff === 0 && attackPosition(d) && power > 0;
          if (diff <= 0 && !trade) continue;
          const falls = !this.canReplaceBattle(d);
          if (trade && !falls) continue;
          const before = left[i];
          left[i] = trade ? 0 : before - 1;
          const damage = attackPosition(d) ? this.damage(a, diff) : 0;
          const priorTargets = attackedTargets[i];
          if (priorTargets >= 0) attackedTargets[i] |= 1 << j;
          const result = damage + walk(falls ? mask ^ (1 << j) : mask, Math.max(0, needed - damage), canBounce);
          attackedTargets[i] = priorTargets;
          if (!trade || this.favorableTrade(a, d) || result >= needed) best = Math.max(best, result);
          left[i] = before;
        }
      }
      memo.set(key, best);
      return best;
    };
    return walk((1 << foes.length) - 1, this.state.lp[1], !this.used(C.jet, 1));
  }

  private lethal(field = this.field, foes = this.foes) {
    const damage = field === this.field && foes === this.foes ?
      (this.currentBattleDamage ??= this.battleDamage(field, foes)) : this.battleDamage(field, foes);
    return damage >= this.state.lp[1];
  }

  private preservesAlternativeLethal(c: Card) {
    return this.battleDamage(this.field, this.foes, this.m.cipherLock, undefined, slot(c)) >= this.state.lp[1];
  }

  private hasProfitableBattle() {
    if (!this.canBattle) return false;
    if ((this.currentBattleDamage ??= this.battleDamage(this.field, this.foes)) >= Math.min(2500, this.state.lp[1])) return true;
    return this.foes.some(foe => face(foe) && (atk(foe) >= 2500 || bosses.has(foe.code) ||
      Boolean(type(foe) & (FUSION | RITUAL | SYNCHRO | XYZ | LINK)) || this.removal(foe, 'send', false) >= 90) &&
      this.field.some(own => this.attacksLeft(own) > 0 && this.attackTarget(own, foe) > 0));
  }

  private projectedMonster(code: number, sequence = 7): Card {
    return { code, controller: 0, location: MZ, sequence, position: 1 };
  }

  private galaxyDumpReady() {
    return (this.state.counts?.[1]?.[DECK] ?? 30) >= 3 && this.sendNames() >= 3 &&
      !this.state.cards.some(c => (c.location === MZ || c.location === SZ) && live(c) &&
        (c.code === imperialIronWall || graveRedirects.has(c.code) || c.code === darkLaw && c.controller === 1));
  }

  private cleanDestroy(c: Card) {
    return this.removal(c) > 0 && !(dragon(c) &&
      this.state.cards.some(x => x.controller === 1 && x.location === GY && x.code === C.returnLords));
  }

  private cleanXyzRemoval(target: Card, field: readonly Card[]) {
    const prime = this.extraHas(C.prime) && field.filter(c => face(c) && level(c) === 8 && !bosses.has(c.code)).length >= 2;
    const sources = field.filter(c => live(c) || this.m.stolen.has(slot(c)));
    if (prime) sources.push(this.projectedMonster(C.prime));
    const armor = this.extraHas(C.armor) && sources.some(c => canOverlayGalaxy(C.armor, c, this.m.stolen.get(slot(c))));
    const blade = this.extraHas(C.blade) && sources.some(c => canOverlayGalaxy(C.blade, c, this.m.stolen.get(slot(c))));
    if (this.canBattle && [...sources, ...(armor ? [this.projectedMonster(C.armor)] : [])].some(c =>
      this.attacksLeft(c) > 0 && this.attackTarget(c, target) >= 100)) return true;
    return this.cleanDestroy(target) && (armor || blade || sources.some(c =>
      c.code === C.alternative && !this.m.alternativeAttackLock.has(slot(c)) && !this.m.attacked.has(slot(c)) ||
      c.code === C.armor && (c.overlays?.length ?? 1) > 0 && !this.usedHere(c, 2)));
  }

  private alternativeBattleDamage(field: readonly Card[], allowRankEight = false) {
    let damage = this.battleDamage(field, this.foes);
    const targets = this.foes.filter(c => this.cleanDestroy(c));
    const withPop = (board: readonly Card[], armor: boolean) => {
      for (const target of targets) {
        if (armor && !face(target)) continue;
        damage = Math.max(damage, this.battleDamage(board, this.foes.filter(c => !same(c, target))));
      }
    };
    const armor = this.projectedMonster(C.armor, 8);
    const matter = this.projectedMonster(C.darkMatter, 8);
    for (const c of field.filter(live)) {
      const remainder = field.filter(x => !same(x, c));
      if (c.code === C.alternative && !this.m.alternativeAttackLock.has(slot(c)) && !this.m.attacked.has(slot(c))) withPop(remainder, false);
      if (c.code === C.armor && !this.usedHere(c, 2) && (c.overlays?.length ?? 1) > 0) withPop(field, true);
      if (c.code === C.darkMatter && (c.overlays?.length ?? 1) > 0)
        damage = Math.max(damage, this.battleDamage(field, this.foes, this.m.cipherLock, slot(c)));
      if (!isGalaxyXyz(c) || c.code === C.blade || c.code === C.darkMatter) continue;
      if (c.code !== C.armor && this.extraHas(C.armor)) withPop([...remainder, armor], true);
      if (this.extraHas(C.darkMatter))
        damage = Math.max(damage, this.battleDamage([...remainder, matter], this.foes, this.m.cipherLock, slot(matter)));
    }
    if (allowRankEight && this.extraHas(C.prime)) {
      const levelEights = field.filter(c => face(c) && level(c) === 8 && !(type(c) & (XYZ | LINK)) && !bosses.has(c.code));
      for (const pair of groups(levelEights, 2, 2)) {
        const remainder = field.filter(c => !pair.includes(c));
        damage = Math.max(damage, this.battleDamage([...remainder, this.projectedMonster(C.prime, 8)], this.foes));
        if (this.extraHas(C.armor)) withPop([...remainder, armor], true);
      }
    }
    return damage;
  }

  private cipherTargets(c: Card, field: readonly Card[] = this.field, free = this.free, before?: number) {
    if (!this.ours || this.state.phase !== MAIN1 || free < 1 || this.m.cipherLock || !this.foes.length) return [];
    const cleanDamage = before ?? this.alternativeBattleDamage(field, true);
    if (cleanDamage >= this.state.lp[1]) return [];
    const upgrades = [...galaxyUpgrades].filter(code => this.extraHas(code));
    if (!upgrades.length) return [];
    return sortBy(this.foes.filter(face), target => {
      const value = this.removal(target, 'send');
      if (value <= 0 || (rank(target) < 8 && atk(target) < 3000 && value < 90) ||
          this.cleanXyzRemoval(target, field)) return -1;
      const legal = upgrades.filter(code => canOverlayGalaxy(code, target, target.code));
      if (!legal.length) return -1;
      const remaining = this.foes.filter(x => !same(x, target));
      const damage = Math.max(...legal.map(code => {
        const upgrade = this.projectedMonster(code, 9);
        return this.battleDamage([...field, upgrade], remaining, slot(c), code === C.darkMatter ? slot(upgrade) : undefined);
      }));
      if (damage < cleanDamage) return -1;
      return value + (damage >= this.state.lp[1] ? 400 : damage / 60) + atk(target) / 50;
    }).filter(x => x.score > 0);
  }

  private battleTargetPrompt(cards: Card[]) {
    return this.p.opcode === 15 && this.hint === H.attack && this.attacker?.controller === 0 &&
      isBattleAttackTargetPrompt(this.ours, battlePhase(this.state.phase), this.m.chains.size,
        this.p.min ?? 0, this.p.max ?? 0, cards.map(c => ({ ...c, sequence: c.sequence ?? 0 })));
  }

  private safeBattle(a: Card, d: Card, power: number) {
    if (d.code === yubelLovingDefender && live(d) && !this.skillDrainActive()) return false;
    const equipped = [...this.m.equips.values()].some(x => sameSlot(x, d));
    return publicBattleAttackValue({ ...a, attack: power }, { ...d, equipped: equipped || undefined,
      attack: atk(d), defense: def(d) }, this.utility) >= 0;
  }

  private jetAvailable(c: Card) {
    return c.code === C.jet && live(c) && !this.skillDrainActive() && !this.used(C.jet, 1) &&
      [...this.field, ...this.grave].some(x => namedWhite(x) && (x.location === GY || face(x)));
  }

  private jetRemoval(c: Card) {
    if (c.location === MZ && live(c) && jetImmuneMonsters.has(c.code)) return 0;
    return this.removal(c, 'return');
  }

  private jetReturnScore(c: Card) {
    const removal = this.jetRemoval(c);
    if (removal <= 0) return -1;
    const attacker = this.attacker, defender = this.defender;
    const fighting = attacker?.controller === 1 ? attacker : defender;
    const jet = attacker?.controller === 0 ? attacker : defender;
    if (!fighting || !jet || !sameSlot(c, fighting)) return removal;
    const removed = this.foes.filter(x => !sameSlot(x, c));
    const opensLethal = this.ours && this.lethal(this.field.filter(x => !sameSlot(x, jet)), removed);
    const unsafe = !this.safeBattle(jet, fighting, this.battlePower(jet, true));
    return removal + Number(unsafe) * 190 + Number(opensLethal) * 400 + Number(!this.ours) * 70;
  }

  private attackTarget(a: Card, d: Card) {
    const returnValue = this.jetAvailable(a) ? this.jetRemoval(d) : 0;
    const bounceScore = returnValue > 0 ? (this.lethal(this.field.filter(x => !sameSlot(x, a)),
      this.foes.filter(x => !sameSlot(x, d))) ? 995 : 104 + returnValue / 4) : -1;
    if (!face(d)) return Math.max(bounceScore, atk(a) >= 1800 ? 85 + atk(a) / 60 : this.grave.some(c => c.code === C.returnLords) && dragon(a) ? 20 : -1);
    const power = this.battlePower(a, true);
    const diff = power - battleStat(d);
    if (diff < 0 || diff === 0 && !attackPosition(d) || !this.safeBattle(a, d, power)) return bounceScore;
    if (bounceScore === 995) return bounceScore;
    if (diff > 0) {
      const damage = attackPosition(d) ? this.damage(a, diff) : 0;
      return damage >= this.state.lp[1] ? 1000 : 125 + damage / 30 + this.removal(d, 'send', false) / 4;
    }
    if (!power || this.canReplaceBattle(d)) return -1;
    if (this.lethal(this.field.filter(c => !sameSlot(c, a)), this.foes.filter(c => !sameSlot(c, d)))) return 990;
    return this.favorableTrade(a, d) ? 82 + this.removal(d, 'send', false) / 4 : -1;
  }

  private canReplaceBattle(c: Card) {
    return dragon(c) && this.state.cards.some(x => x.controller === c.controller && x.location === GY &&
      x.code === C.returnLords) &&
      !this.state.cards.some(x => x.location === SZ && banishLocks.has(x.code) && live(x));
  }

  private favorableTrade(a: Card, d: Card) {
    return this.canReplaceBattle(a) || this.battleThreat(d) >= this.battleThreat(a) + 30;
  }

  private battleThreat(c: Card) {
    if (!live(c)) return 0;
    if (bosses.has(c.code) || galaxy.has(c.code) && (c.overlays?.length ?? 1) > 0) return 48;
    if (c.code === C.alternative) return 12;
    return type(c) & (FUSION | RITUAL | SYNCHRO | XYZ | LINK) ? 18 : 0;
  }

  private attackValue(c: Card, authoritative = false) {
    if (!this.canBattle || this.m.alternativeAttackLock.has(slot(c)) || this.m.noAttack.has(slot(c)) ||
      !authoritative && !this.attacksLeft(c)) return -1;
    if ((!this.foes.length || c.direct) && (!this.m.cipherLock || this.m.cipherLock === slot(c))) {
      const damage = this.damage(c, atk(c));
      return damage >= this.state.lp[1] ? 1000 : damage > 0 ? 140 + damage / 35 : 0;
    }
    const targets = c.code === C.tyrant && live(c) ?
      this.foes.filter(x => !this.m.attackedTargets.get(slot(c))?.has(slot(x))) : this.foes;
    return this.best(targets, x => this.attackTarget(c, x));
  }

  private soulTargets(cards: readonly Card[], cap = this.free) {
    const budget = Math.min(cap, Math.floor((this.state.lp[0] - 2000) / 1000),
      this.state.cards.some(c => c.location === MZ && c.code === C.spirit && live(c)) ? 1 : 5);
    if (budget <= 0) return [];
    const preferred = this.state.turn === 1 ? cards : cards.filter(c => this.summonValue(c) >= 65);
    const seeds = sortBy(preferred, c => this.summonValue(c)).slice(0, budget).map(x => x.item);
    if (this.extraHas(C.spirit) && ![...seeds, ...this.field].some(tuner)) {
      const t = sortBy(cards.filter(lightOne), c => this.expend(c))[0]?.item;
      if (t && [...seeds, ...this.field].some(c => level(c) === 8 && isBlue(c))) {
        if (seeds.length < budget) seeds.push(t);
        else if (budget > 1 || this.field.some(c => level(c) === 8 && isBlue(c))) seeds[seeds.length - 1] = t;
      }
    }
    return seeds;
  }

  private fusionPlan() {
    if (!this.extraHas(C.tyrant) && !this.extraHas(C.ultimate)) return;
    const available = [...this.hand, ...this.grave, ...this.field.filter(face)].filter(dragon);
    const destruction = this.best(this.enemy.filter(face), x => this.removal(x, 'destroy', false));
    const materialScore = (c: Card) => {
      if (c.location === GY) return 180 - this.summonValue(c) / 2;
      if (c.location === HAND) return 65 + this.expend(c);
      const protectedBody = bosses.has(c.code) && live(c);
      const pop = namedWhite(c) && destruction > 0 ? (this.ours ? 90 : 80 + destruction) : 0;
      return (protectedBody ? -130 : 20) + pop + Number(!this.ours && this.threatened(c)) * 95;
    };
    const plans = [C.tyrant, C.ultimate].filter(code => this.extraHas(code)).flatMap(code =>
      groups(available, code === C.ultimate ? 3 : 2, code === C.ultimate ? 3 : 2)
        .filter(g => (code === C.ultimate ? g.every(namedWhite) : g.some(namedWhite)) &&
          (this.free > 0 || g.some(c => c.location === MZ && (c.sequence ?? 0) < 5)))
        .map(materials => {
          const pops = materials.filter(c => c.location === MZ && namedWhite(c)).length;
          const victims = sortBy(this.foes.filter(face), c => this.removal(c, 'destroy', false))
            .filter(x => x.score > 0).slice(0, pops).map(x => x.item);
          const remaining = this.field.filter(c => !materials.some(x => sameSlot(c, x)));
          const damage = this.battleDamage([...remaining, this.projectedMonster(code)],
            this.foes.filter(c => !victims.some(x => sameSlot(c, x))));
          const lethal = damage >= this.state.lp[1];
          return { code, materials, lethal, score: Number(lethal) * 10000 + damage / 30 +
            materials.reduce((n, c) => n + materialScore(c), 0) + (code === C.tyrant ? 50 : -140) };
        }));
    return sortBy(plans, p => p.score)[0]?.item;
  }

  private tagScore(c: Card, source = this.intent?.card) {
    const wipe = this.opposing && (monsterWipes.has(this.opposing.card) || publicEffectClearsBoard(this.opposing));
    const threatened = source && (this.threatened(source) || this.spiritBattleDanger(source) || this.dragonLineThreatened());
    if (c.code === C.azure) {
      // Azure's summon trigger starts a new chain. It needs replacement to
      // survive an already pending wipe before its own protection resolves.
      if (wipe && !has(this.grave, C.returnLords)) return -1;
      return 120 + this.field.filter(x => dragon(x) && !same(x, source ?? c) && !this.alreadyProtected(x)).length * 18 +
        (this.revivalTargets(C.azure).length ? 28 : 0) +
        (threatened ? 125 : !this.ours && this.state.phase === END && this.azureFollowUp() ? 85 : 0);
    }
    if (c.code === C.moon) return !wipe && this.moonTarget() > 0 ?
      110 + this.moonTarget() - (!this.ours && this.state.phase === END && this.revivalTargets(C.azure).length ? 65 : 0) : -1;
    if (c.code === C.ultimateSpirit) return this.revivalTargets(C.ultimateSpirit).length ||
      source && this.properlySummoned(source) ? 143 + (this.state.phase !== END && !this.ours ? 35 : 0) +
        (this.opposing && publicEffectClearsBoard(this.opposing) ? 45 : 0) : 79;
    return -1;
  }

  private moonTarget() {
    // Native filters for Special Summoned monsters. A known Normal Summon
    // cannot justify trading away a live Spirit Dragon.
    const targets = this.foes.filter(c => face(c) && ((type(c) & (FUSION | RITUAL | SYNCHRO | XYZ | LINK | 0x2000000)) ||
      this.m.specialSummoned.has(slot(c)) || c.specialSummoned));
    return this.best(targets, c => this.removal(c, 'return'));
  }

  private properlySummoned(c: Card) {
    return this.m.proper.has(slot(c)) || Boolean((c.status ?? 0) & 8);
  }

  private calledPlan(c: Card): CalledPlan | undefined {
    const target = calledRevivalTargetInstance(c, this.utility);
    if (target) return { code: target.code, target };
    const code = drawInterruptionCounterTarget(c, this.utility) ?? calledEffectTarget(c, this.utility);
    return code === undefined ? undefined : { code };
  }

  private activation(c: Card, effect: number): number {
    const code = c.code, m = this.m, libraryCount = this.state.counts?.[0]?.[DECK] ?? (this.library.length || this.deck.main.length);
    const enemyEffect = this.opposing;
    const danger = enemyEffect ? assessPublicEffect(enemyEffect, this.utility).priority : 0;
    const faceup = this.enemy.filter(face);
    const threatened = this.threatened(c);
    const revive = () => this.free > 0 && !this.summonTax(GY) && this.revivalTargets(code).length > 0;
    if (c.location === SZ && this.m.impermColumns.has(c.sequence ?? -1)) return -1;
    if (c.controller !== 0 || m.named.active(code, this.state.turn) ||
        c.location === MZ && !live(c) || c.location === SZ && face(c) && !live(c)) return -1;

    const drawTrap = drawHandTrapScore(c, this.utility, {
      drawLocked: m.searchLock, ownDrawTaxActive: this.chains.some(x => x.owner === 0 && isDrawTax(x.card)),
      opponentDrawTaxActive: m.taxes.size > 0, canContinueWithoutSearch: this.openingTerminals(this.field) > 0,
    });
    if (drawTrap !== undefined) return drawTrap;
    const handTrap = standardHandTrapScore(c, this.utility, {
      stopDraw: () => !!this.utility.plannedSpecialSummons, protectBoard: this.field.length > 0,
      preserveLightRoute: true, priorityFieldTargets: bosses, minimumAshThreat: 60, minimumFieldThreat: 65,
      breakingBoard: this.ours,
    });
    if (code === C.maxx) {
      if (this.ours || m.chains.size && [...m.chains.values()].some(x => x.owner === 0 && x.card === code)) return -1;
      return enemyEffect && publicEffectSpecialSummons(enemyEffect) ? 227 :
        !this.ours && this.state.phase === MAIN1 && m.recentSummons.some(x => x.controller === 1 && !x.specialSummoned) ? 144 : -1;
    }
    if (code === C.veiler) {
      const target = this.foes.find(x => enemyEffect?.card === x.code && enemyEffect.sequence === x.sequence);
      return !this.ours && [MAIN1, MAIN2].includes(this.state.phase) && enemyEffect?.location === MZ &&
        target && live(target) && danger >= 65 && !publicProtocolProtection(enemyEffect, this.utility) &&
        this.targetable(target) ? 194 : -1;
    }
    if (handTrap !== undefined) return code === C.imperm && !this.foes.some(x => live(x) && this.targetable(x) &&
      (enemyEffect?.location !== MZ || enemyEffect.sequence === x.sequence)) ? -1 : handTrap;

    switch (code) {
      case C.duster:
        return this.best(this.spellTargets(), x => this.removal(x, 'destroy', false)) > 0 ?
          710 + this.spellTargets().length * 12 : -1;
      case C.cyclone:
        return this.best(this.spellTargets(effect === 1 || c.location === GY), x => this.removal(x)) > 0 ? 674 : -1;
      case C.shrine:
        return !this.used(code) && [C.white, C.spiritWhite, C.ancients, C.legend, C.jet].some(x => this.deckHas(x)) ? 650 : -1;
      case C.melody:
        return !m.searchLock && [C.white, C.alternative, C.jet, C.photon].some(x => this.deckHas(x)) &&
          this.hand.some(x => !same(c, x) && this.expend(x) >= 0) ? 625 : -1;
      case C.consonance:
        return !m.searchLock && libraryCount >= 2 && this.hand.some(x => this.drawFuel(x, code)) ? 550 : -1;
      case C.tradeIn:
        return !m.searchLock && libraryCount >= 2 && this.hand.some(x => this.drawFuel(x, code)) ? 525 : -1;
      case C.desires: {
        const engineReady = this.field.some(x => isBlue(x) && level(x) >= 8) || this.hand.some(x => isBlue(x) && level(x) >= 8) ||
          this.grave.some(x => this.canRevive(x) && isBlue(x));
        const thin = this.deckHas(C.white) || this.deckHas(C.spiritWhite);
        return !m.searchLock && !this.used(code) && libraryCount >= 12 &&
          (engineReady || libraryCount >= 18 || !thin) ? 205 : -1;
      }
      case C.alternative: {
        if (!this.ours || c.location !== MZ || m.alternativeAttackLock.has(slot(c)) || m.attacked.has(slot(c))) return -1;
        const candidates = this.foes.filter(x => this.removal(x) > 0);
        if (!candidates.length || this.preservesAlternativeLethal(c)) return -1;
        if (candidates.some(target => this.alternativeOpensLethal(c, target))) return 980;
        return !this.canBattle || !this.attacksLeft(c) || this.hasAlternativeMaterial(c) ||
          candidates.some(target => this.alternativeThreat(target)) ? 960 : -1;
      }
      case C.spiritWhite:
        if (effect === 0) return this.best(this.spellTargets(), x => this.removal(x, 'banish')) > 0 ? 607 : -1;
        if (!this.foes.length || !has(this.hand, C.white)) return -1;
        if (threatened || !this.ours && this.defender && same(this.defender, c) && this.attacker &&
            this.battlePower(this.attacker, true) >= def(c) && this.battlePower(this.attacker, true) < 3000) return 282;
        if (this.canBattle && battlePhase(this.state.phase) && (m.attacked.has(slot(c)) ||
            this.foes.some(x => face(x) && (attackPosition(x) ? atk(x) : def(x)) >= atk(c) &&
              (attackPosition(x) ? atk(x) : def(x)) < 3000))) return 293;
        return !this.ours && this.state.phase === END && !this.whiteReserve() &&
          (this.grave.some(x => x.code === C.maidenWhite) || !this.revivalTargets(C.azure).length && has(this.field, C.azure)) ? 185 : -1;
      case C.sage:
        if (c.location !== HAND) return !m.searchLock && this.tunerSearch(C.sage) ? 610 : -1;
        return !this.used(C.sage, 1) && !this.summonTax(DECK) && this.deckBlue() && this.field.some(x => this.sageTarget(x) > 0) ? 453 : -1;
      case C.ancients:
        if (effect !== 0) return this.free > 0 && !this.summonTax(DECK) && this.deckBlue() ? 323 : -1;
        if (m.searchLock || this.used(code)) return -1;
        return this.grave.some(x => !same(x, c) && this.recoveryValue(x) >
          (this.deckBlue() && m.freshAncients.has(c.sequence ?? 0) ? 140 : 0)) ? 379 : -1;
      case C.legend: return !m.searchLock && this.deckHas(C.white) ? 610 : -1;
      case C.returnLords:
        return c.location === GY ? this.replaceDestruction() ? 350 : -1 : revive() ? 408 : -1;
      case C.reborn: return revive() ? 399 : -1;
      case C.cry: {
        const target = this.revivalTargets(code);
        if (!target.length || this.free < 1 || this.summonTax(GY)) return -1;
        if (this.ours && this.state.turn === 1)
          return this.state.phase === MAIN1 && target.some(x => this.cryOpeningExtension(x)) ? 392 : -1;
        if (this.canBattle && battlePhase(this.state.phase) &&
            (this.foes.length === 0 || target.some(x => this.attackValue({ ...x, position: 1 }, true) > 0))) return 518;
        if (this.ours && !battlePhase(this.state.phase)) return 392;
        if (!this.ours) {
          if (c.location !== SZ || enemyEffect && (monsterWipes.has(enemyEffect.card) || publicEffectClearsBoard(enemyEffect))) return -1;
          if (this.state.phase === END) return 256;
          const banish = target.some(x => x.code === C.spiritWhite) &&
            this.spellTargets(true).some(x => live(x) && this.removal(x, 'banish') >= 72);
          if (banish && ([MAIN1, MAIN2].includes(this.state.phase) || battlePhase(this.state.phase) && this.state.phase <= 32)) return 274;
          const directThreat = this.attacker?.controller === 1 && !this.defender && atk(this.attacker) >= this.state.lp[0];
          const exposed = !this.field.length && this.foes.filter(x => face(x) && attackPosition(x))
            .reduce((damage, x) => damage + (this.attacksLeft(x) > 0 ? atk(x) : 0), 0) >= this.state.lp[0];
          if (battlePhase(this.state.phase) && this.state.phase <= 32 && (directThreat || exposed)) return 268;
        }
        return threatened && enemyEffect && !publicEffectClearsBoard(enemyEffect) ? 253 : -1;
      }
      case C.soulCharge: {
        if (this.state.phase !== MAIN1 || !this.ours || this.summonTax(GY) || this.used(code) ||
          this.chains.length || this.hasProfitableBattle()) return -1;
        const targets = this.soulTargets(this.revivalTargets(code));
        const board = [...targets, ...this.field.filter(face)];
        const hope = this.extraHas(C.hope) && board.filter(x => level(x) === 8 && !tuner(x) && !bosses.has(x.code)).length >= 2 &&
          targets.some(x => level(x) === 8);
        const spirit = this.extraHas(C.spirit) && board.some(x => level(x) === 1 && tuner(x)) &&
          board.some(x => level(x) === 8 && isBlue(x)) && targets.some(x => tuner(x) || level(x) === 8 && isBlue(x));
        if (this.state.turn === 1) return targets.length >= 2 ? 760 : targets.length === 1 && (hope || spirit) ? 375 : -1;
        const newBosses = targets.filter(x => bosses.has(x.code) || level(x) === 8 && atk(x) >= 2500).length;
        return targets.length >= 2 && (this.foes.length > 0 || !this.currentBattleDamage) &&
          (hope || spirit || newBosses >= 2) ? 760 : -1;
      }
      case C.spirit:
        if (this.chains.some(link => link.owner === 0 && link.card === C.spirit && link.sequence === c.sequence)) return -1;
        if (effect === 0) return enemyEffect?.location === GY && !publicActivationNegationProtected(enemyEffect, this.utility) &&
          !this.usedHere(c) && (mirrorGraveEffects.has(enemyEffect.card) || danger >= 60 || threatened) ?
          (mirrorGraveEffects.has(enemyEffect.card) ? 335 : 293) : -1;
        if (this.chains.some(link => link.owner === 0 && link.card === C.spirit) &&
            !threatened && !(enemyEffect && publicEffectClearsBoard(enemyEffect))) return -1;
        return this.tagActivation(c);
      case C.azure:
        return effect === 0 ? this.field.some(dragon) ? 610 : -1 : revive() ? 443 : -1;
      case C.hope:
        if (effect === 0) {
          const source = this.at(enemyEffect && { controller: enemyEffect.owner, location: enemyEffect.location, sequence: enemyEffect.sequence ?? 0 });
          if (enemyEffect?.location !== SZ || publicProtocolProtection(enemyEffect, this.utility) || this.usedHere(c)) return -1;
          if (mirrorSpells.has(enemyEffect.card)) return 340;
          return source && source.code === enemyEffect.card && Boolean(type(source) & SPELL) ? 289 : -1;
        }
        if (effect === 1) {
          if (!this.attacker || this.attacker.controller === 0 || this.defender && same(this.defender, c)) return -1;
          const targetPower = this.defender ? attackPosition(this.defender) ? atk(this.defender) : def(this.defender) : 0;
          const attackerPower = this.battlePower(this.attacker, true);
          return attackerPower > targetPower && atk(c) > attackerPower ? 273 : -1;
        }
        return 174;
      case C.cipher: {
        if ((c.overlays?.length ?? 1) === 0 || this.usedHere(c)) return -1;
        const target = this.cipherTargets(c)[0];
        return target ? 685 + Math.min(100, target.score / 3) : -1;
      }
      case C.armor:
        return effect === 1 ? [...m.equips.values()].some(x => slot(x) === slot(c)) ? 451 : -1 :
          this.best(faceup, x => this.removal(x)) > 0 ? 690 : -1;
      case C.blade:
        return effect === 2 || c.location === GY ? revive() ? 445 : -1 : this.best(this.enemy, x => this.removal(x)) > 0 ? 498 : -1;
      case C.darkMatter:
        // The dump is paid as a cost before MSG_CHAINING. The native trigger offer
        // is authoritative if the third name has already been sent.
        if (effect !== 2) return 614;
        return this.canBattle && this.attacksLeft(c) > 0 && !this.lethal() &&
          this.foes.filter(x => this.attackTarget(c, x) >= 100).length >= 2 ? 566 : -1;
      case C.prime:
        if (effect === 1) return this.free > 0 ? 373 : -1;
        if (!this.attacker || !this.defender) return -1;
        return this.battlePower(c, true) > atk(c) ? 277 : -1;
      case C.princess:
        return effect === 1 ? revive() ? 418 : -1 : libraryCount > 0 && !m.searchLock ? 434 : -1;
      case C.jet:
        if (effect === 1) return this.best(this.enemy, x => this.jetReturnScore(x)) > 0 ? 235 : -1;
        return this.free > 0 && !this.summonTax(c.location) && this.state.cards.some(x => x.controller === 0 && [MZ, GY].includes(x.location) && namedWhite(x)) ? 427 : -1;
      case C.tyrant: return this.grave.some(x => Boolean(type(x) & TRAP)) && this.backrow.filter(x => (x.sequence ?? 0) < 5).length < 5 ? 350 : -1;
      case C.eyesSpirit:
        if (effect === 0) return this.deckHas(C.mausoleum) ? 615 : -1;
        return (this.free > 0 || (c.sequence ?? 0) < 5) && this.revivalTargets(code).some(x => !this.summonTax(x.location)) ? 465 : -1;
      case C.prayer:
        if (c.location === GY || effect === 1) return this.ours && this.field.some(x => face(x) && namedWhite(x)) &&
          [C.ultimate, C.tyrant, C.ultimateSpirit, C.spirit].some(x => this.extraHas(x)) &&
          (!this.extraHas(C.tyrant) || this.extra.filter(x => x.code === C.tyrant).length > 1 || this.extraHas(C.ultimate) || this.extraHas(C.ultimateSpirit) || this.extraHas(C.spirit)) ? 396 : -1;
        return !m.searchLock && this.tunerSearch() && blueBackrow.some(x => x !== code && this.deckHas(x)) &&
          this.hand.some(x => !same(c, x) && this.expend(x) > 0) ? 640 : -1;
      case C.ultimateSpirit:
        return effect === 2 || c.location === GY ? revive() ? 449 : -1 :
          enemyEffect && [MZ, SZ].includes(enemyEffect.location) && !publicActivationNegationProtected(enemyEffect, this.utility) &&
            danger >= 60 ? 268 : -1;
      case C.majesty: {
        if (c.location === GY || effect === 1) {
          const ritual = this.hand.filter(x => Boolean(type(x) & RITUAL) && level(x) >= 8 && level(x) % 8 === 0);
          const fodder = [...this.hand, ...this.field.filter(face)].filter(x => namedWhite(x) && this.expend(x) >= 0);
          return this.free > 0 && ritual.some(x => level(x) / 8 <= fodder.length) ? 314 : -1;
        }
        const removal = this.best(this.enemy, x => this.removal(x, 'destroy', false));
        return removal > 0 && (this.ours || danger >= 65 || threatened || battlePhase(this.state.phase) || this.state.phase === END) ? 517 : -1;
      }
      case C.mausoleum:
        if (c.location === GY) return !m.searchLock && this.deckHas(C.burst) ? 411 : -1;
        if (c.location === HAND || !face(c)) return (this.hand.some(lightOne) || this.field.some(face)) ? 632 : -1;
        return this.field.some(face) && (this.deckHas(C.white) || this.hand.some(x => normalDragon(x) && this.expend(x) > 0)) ? 476 : -1;
      case C.dictator:
        if (c.location === HAND) return this.free > 0 && !this.summonTax(HAND) && (this.deckHas(C.white) ||
          !this.whiteReserve() && this.hand.some(x => x.code === C.white)) ? 574 : -1;
        return revive() && this.hand.some(x => this.dictatorDiscardValue(x) >= 0) ? 467 : -1;
      case C.ultimateFusion: {
        // Ultimate Fusion is Main-Phase-only in the native script.
        if (![MAIN1, MAIN2].includes(this.state.phase)) return -1;
        const plan = this.fusionPlan();
        if (!plan || this.summonTax(EXTRA) && !plan.lethal) return -1;
        if (plan.lethal && !this.lethal()) return 950;
        const destruction = plan.materials.some(x => x.location === MZ && namedWhite(x)) ?
          this.best(faceup, x => this.removal(x, 'destroy', false)) : 0;
        if (this.ours) {
          if (this.state.turn === 1 && destruction < 72 &&
            (this.openingTerminals(this.field) > 0 || this.backrow.filter(x => (x.sequence ?? 0) < 5).length < 5)) return -1;
          return this.lethal() ? 0 : 458;
        }
        if (c.location !== SZ || enemyEffect && (monsterWipes.has(enemyEffect.card) || publicEffectClearsBoard(enemyEffect))) return -1;
        const dodge = plan.materials.some(x => x.location === MZ && this.threatened(x));
        const mainEnd = this.p.timing?.some(timing => timing & TIMING_MAIN_END);
        const combatPressure = this.foes.some(x => face(x) && attackPosition(x) && atk(x) >= 2500);
        return dodge || threatened || destruction >= 72 || destruction > 0 && danger >= 70 ||
          mainEnd && combatPressure ? 458 : -1;
      }
      case C.moon: return this.best(this.foes.filter(face), x => this.removal(x, 'return')) > 0 ? 490 : -1;
      case C.spheres:
        if (effect === 1) return this.free > 0 && this.spheresTargets().length ? 447 : -1;
        return !this.ours && (c.sequence ?? 0) >= 5 && this.best(faceup, x => this.removal(x, 'return', false)) > 0 &&
          (danger >= 65 || threatened || this.state.phase === END || m.recentSummons.some(x => x.controller === 1) ||
           this.attacker?.controller === 1) ? 258 : -1;
      case C.trueLight: return this.trueLightScore(threatened);
      case C.maidenWhite:
        if (effect === 0) return this.backrow.filter(x => (x.sequence ?? 0) < 5).length < 5 &&
          !this.backrow.some(x => x.code === C.trueLight && face(x)) &&
          (this.deckHas(C.trueLight) || has(this.hand, C.trueLight) || has(this.grave, C.trueLight)) ? 659 : -1;
        if (effect === 1) return this.free > 0 && !this.summonTax(GY) ? 430 : -1;
        return revive() ? 469 : -1;
      case C.maidenBlue:
        return this.free > 0 && (this.deckHas(C.white) && !this.summonTax(DECK) ||
          has(this.hand, C.white) && !this.summonTax(HAND) || has(this.grave, C.white) && !this.summonTax(GY)) ? 423 : -1;
      case C.called: return this.calledPlan(c) !== undefined ? 305 : -1;
      case C.burst:
        return this.foes.length >= 2 && this.field.some(x => face(x) && namedWhite(x)) && !this.lethal() ? 529 : -1;
      default: return -1;
    }
  }

  private dictatorDiscardValue(c: Card) {
    if (c.controller !== 0 || c.location !== HAND || c.code !== C.white && !dictatorDiscards.has(c.code)) return -1000;
    return c.code === C.white && this.whiteReserve() ? -1000 : this.expend(c);
  }

  private sageTarget(c: Card) {
    if (c.controller || c.location !== MZ || !face(c) || !(type(c) & EFFECT) || bosses.has(c.code)) return -1;
    if (c.code === C.maidenWhite && live(c) && !this.used(C.maidenWhite, 2) &&
        (!this.used(C.sage, 1) || this.source === C.sage && [15, 26].includes(this.p.opcode)) &&
        !this.summonTax(GY) && !this.summonTax(DECK) && this.free > 0 &&
        this.revivalTargets(C.maidenWhite).length && this.deckBlue()) return 260;
    if ([C.ancients, C.legend, C.sage, C.veiler, C.maidenBlue].some(code => code === c.code)) {
      const keepTuner = this.extraHas(C.spirit) && this.field.some(x => isBlue(x) && level(x) === 8) &&
        this.field.filter(tuner).length === 1 && !this.hand.some(x => lightOne(x) && x.code !== C.sage);
      return keepTuner && !this.threatened(c) ? -1 : 95 + this.expend(c);
    }
    return atk(c) < 1600 && this.threatened(c) ? 140 : -1;
  }

  private recoveryValue(c: Card) {
    if (!isBlue(c) || c.location !== GY || Boolean(type(c) & (FUSION | SYNCHRO | XYZ | LINK))) return -1;
    if (c.code === C.alternative && !has(this.hand, C.alternative) && has(this.hand, C.white) && !this.m.alternativeSummoned) return 150;
    if (c.code === C.white && !has(this.hand, C.white) && has(this.hand, C.alternative) && !this.m.alternativeSummoned) return 149;
    if (c.code === C.spiritWhite && this.held(C.cry)) return -1;
    return this.held(C.tradeIn) && !this.hand.some(x => this.drawFuel(x, C.tradeIn)) && level(c) === 8 ? 102 :
      c.code === C.white && has(this.grave, C.white) && this.hand.length < 2 ? 78 : -1;
  }

  private replaceDestruction() {
    const dragons = this.field.filter(c => dragon(c) && face(c));
    const battleVictim = this.attacker?.controller === 0 ? this.attacker : this.defender?.controller === 0 ? this.defender : undefined;
    const chainTargets = this.chains.flatMap(e => e.disabled ? [] : e.targets ?? []);
    const report = this.m.resolving === undefined ? this.chains : this.chains.filter(e => e.key === String(this.m.resolving));
    const wipe = report.some(e => e.owner === 1 && (monsterWipes.has(e.card) || publicEffectClearsBoard(e)));
    const eligible = battleVictim && battlePhase(this.state.phase) && !report.length ? dragons.filter(c => same(c, battleVictim)) :
      wipe ? dragons : dragons.some(c => chainTargets.some(x => slot(x) === slot(c))) ?
        dragons.filter(c => chainTargets.some(x => slot(x) === slot(c))) : dragons;
    return eligible.some(c => (!this.m.tagTargets.has(slot(c)) || wipe && c.code === C.azure) &&
      (bosses.has(c.code) || atk(c) >= 2300)) ||
      eligible.length >= 2 || eligible.some(c => this.state.lp[0] <= 2500 && this.foes.length > 0 && !this.field.some(x => !same(x, c)));
  }

  private tagActivation(c: Card) {
    const options = [C.azure, C.moon, C.ultimateSpirit].filter(code => this.extraHas(code))
      .map(code => ({ code, controller: 0, location: EXTRA }));
    if (!options.some(x => this.tagScore(x, c) > 0)) return -1;
    const grave = this.opposing;
    if (grave?.location === GY && mirrorGraveEffects.has(grave.card) && !this.usedHere(c) &&
      !publicActivationNegationProtected(grave, this.utility) && this.p.choices?.some(o =>
        o.card?.code === C.spirit && sameSlot(o.card, c) && this.effect(c, offeredDescription(o)) === 0)) return -1;
    if (this.threatened(c) || !this.ours && this.dragonLineThreatened()) return 322;
    if (this.summonTax(EXTRA)) return -1;
    if (this.spiritBattleDanger(c)) return 315;
    if (this.ours || this.opposing) return -1;
    const moon = options.some(x => x.code === C.moon && this.tagScore(x, c) >= 175) &&
      this.m.recentSummons.some(x => x.controller === 1 && x.specialSummoned);
    if (moon) return 247;
    const secondSpirit = this.field.some(x => x.code === C.spirit && !sameSlot(x, c) && live(x) && !this.usedHere(x));
    const ultimate = options.some(x => x.code === C.ultimateSpirit && this.tagScore(x, c) >= 143) &&
      !this.field.some(x => x.code === C.ultimateSpirit && live(x));
    if (ultimate && [MAIN1, MAIN2].includes(this.state.phase) && secondSpirit &&
        (this.foes.some(x => face(x) && live(x)) || this.p.timing?.some(timing => timing & TIMING_MAIN_END))) return 248;
    if (this.state.phase !== END) return -1;
    if (ultimate && !this.azureFollowUp() && this.properlySummoned(c)) return 245;
    return options.some(x => x.code === C.azure && (this.azureFollowUp() ||
      this.field.filter(x => !same(x, c) && dragon(x) && !this.alreadyProtected(x)).length >= 2)) ? 282 : -1;
  }

  private azureFollowUp() {
    return this.revivalTargets(C.azure).some(c => c.code === C.white || c.code === C.spiritWhite);
  }

  private dragonLineThreatened() {
    const e = this.opposing;
    if (!e) return false;
    const wipe = monsterWipes.has(e.card) || publicEffectClearsBoard(e);
    if (!wipe && !dragonRemoval.has(e.card) && !publicEffectThreatensFieldTarget(e)) return false;
    return this.field.some(c => face(c) && dragon(c) && !this.m.azureProtected.has(slot(c)) &&
      (wipe || e.targets?.some(t => sameSlot(t, c))));
  }

  private spiritBattleDanger(c: Card) {
    if (this.ours || !battlePhase(this.state.phase)) return false;
    const destroys = (attacker: Card) => {
      const power = this.battlePower(attacker, true);
      return power >= 2500 && (attackPosition(c) ? power >= atk(c) : power > def(c));
    };
    if (this.attacker && this.m.battle)
      return this.attacker.controller === 1 && !!this.m.battle.defender && sameSlot(c, this.m.battle.defender) &&
        destroys(this.attacker);
    return this.foes.some(x => attackPosition(x) && this.attacksLeft(x) > 0 && destroys(x));
  }

  private trueLightSet(c: Card) {
    return blueBackrow.includes(c.code) && !this.backrow.some(x => x.code === c.code) && !has(this.grave, c.code);
  }

  private trueLightModes(threatened: boolean, setOffered = false) {
    const exposed = threatened ? this.field.filter(c => !this.alreadyProtected(c)).length : 0;
    const safeRevival = this.free > 0 && exposed < 2 && this.revivalTargets(C.trueLight).some(c => !this.summonTax(c.location));
    const emergency = this.attacker?.controller === 1 && !this.defender;
    const settable = this.backrow.filter(c => (c.sequence ?? 0) < 5).length < 5 &&
      (setOffered || blueBackrow.some(code => this.deckHas(code) && this.trueLightSet({ code, controller: 0, location: DECK })));
    const timing = this.ours || this.state.phase === END;
    return {
      1: safeRevival && (timing || emergency) ? 451 - Number(threatened) * 100 : -1,
      2: settable && exposed < 2 && (timing || setOffered) ? 422 - Number(threatened) * 70 : -1,
    };
  }

  private trueLightScore(threatened = false) {
    if (this.used(C.trueLight, 1) || this.used(C.trueLight, 2)) return -1;
    const scores = this.trueLightModes(threatened);
    return Math.max(scores[1], scores[2]);
  }

  private sendNames() {
    return this.library.length ? new Set(this.library.filter(dragon).map(c => c.code)).size :
      new Set(this.deck.main.filter(code => this.deckHas(code) && dragon({ code, controller: 0, location: DECK }))).size;
  }

  private alternativeThreat(c: Card) {
    return face(c) && (atk(c) >= 2500 || def(c) >= 2500 || this.battleThreat(c) >= 48 ||
      this.removal(c) >= 90);
  }

  private alternativeOpensLethal(source: Card, target: Card) {
    return this.cleanDestroy(target) && this.lethal(
      this.field.filter(c => !sameSlot(c, source)), this.foes.filter(c => !sameSlot(c, target)));
  }

  private synchroMaterials(c: Card, pool: Card[]) {
    return groups(pool, 2, pool.length).filter(group => {
      const tuners = group.filter(tuner), bodies = group.filter(x => !tuner(x));
      if (!bodies.length || group.reduce((n, x) => n + level(x), 0) !== level(c)) return false;
      if (c.code === C.ultimateSpirit) return tuners.length >= 2 && bodies.length === 1 && bodies.every(isBlue);
      if (tuners.length !== 1) return false;
      if (c.code === C.spirit) return bodies.every(isBlue);
      if (c.code === C.azure) return bodies.every(normalDragon);
      return c.code === C.castle || c.code === C.moon;
    });
  }

  private canBeatInBattle(source: Card, target: Card) {
    return this.battlePower(source, true) > battleStat(target) && this.attackTarget(source, target) >= 100;
  }

  private hasBetterRemoval(target: Card) {
    return this.field.some(c => this.attacksLeft(c) > 0 && this.canBeatInBattle(c, target)) ||
      this.cleanDestroy(target) && this.p.choices?.some(o => {
        if (!activate(o.label) || o.card?.location !== MZ ||
            o.card.code !== C.alternative && o.card.code !== C.armor) return false;
        const source = this.detail(o.card);
        const effect = this.effect(source, offeredDescription(o));
        return source.controller === 0 && live(source) &&
          (source.code === C.alternative || effect === 2 && !this.usedHere(source, effect)) &&
          this.activation(source, effect) > 0;
      });
  }

  private hasAlternativeMaterial(source: Card) {
    if (!face(source)) return false;
    const board = this.field.filter(face);
    return this.p.choices?.some(o => {
      if (o.label !== '特殊召唤' || o.card?.location !== EXTRA) return false;
      const card = this.detail(o.card);
      if (type(card) & SYNCHRO) return this.synchroMaterials(card, board).some(g => g.some(c => sameSlot(c, source)));
      if (!(type(card) & XYZ) || rank(card) !== level(source)) return false;
      const required = galaxyUpgrades.has(card.code) ? 3 : 2;
      return board.filter(c => level(c) === rank(card) && !(type(c) & (XYZ | LINK))).length >= required;
    });
  }

  private summonPlan(c: Card): Plan | undefined {
    if (c.controller !== 0) return;
    const code = c.code;
    if (c.location === HAND && code === C.alternative && !this.m.alternativeSummoned && has(this.hand, C.white) &&
        this.free > 0 && !this.summonTax(HAND)) return { code, materials: [], score: 483 };
    if (c.location !== EXTRA) return;
    const liveHope = this.field.some(x => x.code === C.hope && live(x));
    if (this.field.some(x => x.code === C.eyesSpirit && live(x)) && !dragon(c)) return;

    const board = this.field.filter(face);
    const game = this.lethal();
    const usable = board.filter(x => !bosses.has(x.code) || !live(x) || this.m.stolen.has(slot(x)));
    const opponentWall = (target: Card) => this.canBattle && this.foes.some(x => this.attackTarget(target, x) >= 100 &&
      !this.field.some(y => this.attacksLeft(y) > 0 && this.attackTarget(y, x) >= 100));
    const effectLock = this.skillDrainActive();
    const summoned = { ...c, location: MZ, sequence: 7, position: 1,
      status: (c.status ?? 0) | Number(effectLock) };
    const primeWithMaterials = (materials: readonly Card[]) => ({ ...summoned, overlays: materials.map(x => x.code) });
    const boardAfter = (materials: readonly Card[], body: Card = summoned) => [
      ...this.field.filter(x => !materials.includes(x)),
      body === summoned && code === C.prime ? primeWithMaterials(materials) : body,
    ];
    const levelGroup = (l: number, n: number, pool = usable) =>
      groups(pool.filter(x => level(x) === l && !(type(x) & (XYZ | LINK))), n, n);
    const rankEight = () => levelGroup(8, 2);
    const preserveHope = this.canBattle && this.state.phase === MAIN1 && !liveHope &&
      this.offersSummon(C.hope) && levelGroup(8, 2, board).length === 1;
    const primeArmor = code === C.prime && this.extraHas(C.armor);
    const primeMatter = code === C.prime && this.extraHas(C.darkMatter) && this.galaxyDumpReady();
    const projectMatter = primeMatter && (this.foes.length > 0 ||
      this.field.filter(x => level(x) === 8 && this.attacksLeft(x) > 0).length < 2);
    const projectedMatter = this.projectedMonster(C.darkMatter);
    const projectedArmor = this.projectedMonster(C.armor);
    const armorTargets = (galaxyUpgrades.has(code) || primeArmor) && !effectLock ?
      this.enemy.filter(x => face(x) && this.cleanDestroy(x)) : [];
    const armorLethal = (materials: Card[]) => {
      const field = boardAfter(materials, projectedArmor);
      return this.lethal(field) || armorTargets.some(target => target.location === MZ &&
        this.lethal(field, this.foes.filter(x => !same(x, target))));
    };
    const needsPrimePower = (base: Card, upgrade: Card, canPop = false) => {
      if (base.code !== C.prime || !this.canBattle || !this.attacksLeft(base)) return false;
      const walls = this.foes.filter(target => face(target) && this.canBeatInBattle(base, target) &&
        !this.canBeatInBattle(upgrade, target) &&
        !this.field.some(x => x !== base && this.attacksLeft(x) > 0 && this.canBeatInBattle(x, target)));
      return walls.length > 0 && !(canPop && walls.length === 1 && armorTargets.includes(walls[0]));
    };
    const matterDamage = (materials: Card[]) =>
      this.battleDamage(boardAfter(materials, projectedMatter), this.foes, this.m.cipherLock, slot(projectedMatter));
    const preserveDamage = this.state.phase === MAIN1 && this.canBattle && Boolean(type(c) & XYZ) &&
      this.field.reduce((n, x) => n + this.attacksLeft(x), 0) >= this.foes.length &&
      !this.foes.some(target => !this.field.some(x => this.attacksLeft(x) > 0 && this.attackTarget(x, target) >= 100)) &&
      !this.spellTargets().some(x => x.code && this.removal(x) >= 60);
    const damageAfter = (materials: Card[]) => this.battleDamage(boardAfter(materials), this.foes, this.m.cipherLock,
      code === C.darkMatter ? slot(summoned) : undefined);
    const keepsDamage = (materials: Card[]) => {
      if (!preserveDamage || materials.some(x => this.m.stolen.has(slot(x)))) return true;
      if (code === C.darkMatter && materials.length === 1) return true;
      if (code === C.blade && materials.length === 1 && this.spellTargets(false).some(x => this.removal(x) > 0)) return true;
      const before = this.currentBattleDamage ??= this.battleDamage(this.field, this.foes);
      const after = damageAfter(materials);
      const armor = code === C.armor || primeArmor;
      const upgrade = boardAfter(materials, projectedArmor);
      const upgraded = primeArmor && this.foes.length > 0 ? this.battleDamage(upgrade, this.foes) : 0;
      const afterPop = armor ? this.best(armorTargets.filter(x => x.location === MZ), target =>
        this.battleDamage(upgrade, this.foes.filter(x => !same(x, target)))) : 0;
      return Math.max(after, upgraded, afterPop, projectMatter ? matterDamage(materials) : 0) >= before ||
        armor && !this.lethal() && armorLethal(materials);
    };
    const make = (list: Card[][], score: number, direct = false) => {
      if (score <= 0) return;
      const legal = list.filter(group => (this.free > 0 || group.some(x => (x.sequence ?? 0) < 5)) && keepsDamage(group));
      const choices = sortBy(legal, g => g.reduce((n, x) => n + this.materialValue(x), 0));
      const materials = choices[0]?.item;
      if (!materials) return;
      const lethal = (game || direct) && damageAfter(materials) >= this.state.lp[1];
      if (game && !lethal &&
          !materials.every(x => this.m.stolen.has(slot(x)))) return;
      const immediate = direct && lethal;
      const tax = this.summonTax(EXTRA);
      const terminal = [C.hope, C.spirit, C.spheres].some(x => x === code);
      if (!immediate && tax && (!terminal || tax > 1 || this.field.some(x => bosses.has(x.code) && live(x)))) return;
      return { code, materials, score: immediate ? 913 : score + Math.max(-40, Math.min(40, choices[0].score / 8)) - tax * 180 };
    };

    if (code === C.eyesSpirit || code === C.spheres) {
      const one = code === C.eyesSpirit;
      const link = planLinkMaterials(usable, {
        rating: one ? 1 : 2, min: one ? 1 : 2, max: one ? 1 : 2,
        eligible: x => dragon(x) || one && Boolean(race(x) & SPELLCASTER),
        group: g => (!one || g.every(x => level(x) >= 1 && level(x) <= 4)) &&
          hasLinkSummonZone(this.state.cards, g),
      }, x => this.materialValue(x));
      if (!link) return;
      if (one && (this.deckHas(C.mausoleum) || this.revivalTargets(C.eyesSpirit).length) &&
          !this.used(code) && !this.used(code, 2)) return make([link], 422);
      if (!one && (this.state.turn === 1 || this.state.phase === MAIN2 || !this.canBattle) &&
          this.spheresTargets().length && !has(this.field, C.spheres))
        return make([link], 301);
      return;
    }

    if (code === C.tyrant) {
      const equipped = usable.filter(x => this.backrow.some(gear => {
        const host = gear.equippedTo ?? gear.equipTarget ?? this.m.equips.get(slot(gear));
        if (!host || !sameSlot(host, x) || !face(gear)) return false;
        const known = stats[gear.code];
        const original = gear.originalType ?? (known ? known[4] ?? 0 : undefined);
        // An offered procedure with a known equip relation can establish legality
        // even when the snapshot only supplies the current Equip Spell type.
        return original === undefined ? namedWhite(x) || Boolean(type(gear) & FUSION) : Boolean(original & FUSION);
      }));
      const breakthrough = this.canBattle && this.foes.some(x => face(x) && this.canBeatInBattle(summoned, x) &&
        !this.hasBetterRemoval(x));
      return make(equipped.map(x => [x]),
        breakthrough ? 615 : this.foes.length > 1 || this.grave.some(x => Boolean(type(x) & TRAP)) ? 469 : 315, true);
    }

    if (type(c) & SYNCHRO) {
      const synchros = this.synchroMaterials(c, usable);
      switch (code) {
        case C.spirit: {
          const plans = preserveHope ? synchros.filter(group => !group.some(x => level(x) === 8) ||
            this.battleDamage(boardAfter(group), this.foes) >
              (this.currentBattleDamage ??= this.battleDamage(this.field, this.foes)) ||
            this.foes.some(target => face(target) && this.canBeatInBattle(summoned, target) && !this.hasBetterRemoval(target))) : synchros;
          return make(plans, this.state.phase === MAIN2 ? 820 : this.canBattle ? 442 : 605, true);
        }
        case C.azure: return make(synchros, this.revivalTargets(C.azure).length || board.filter(dragon).length >= 3 ? 369 : 245);
        case C.ultimateSpirit: return make(synchros, 590, true);
        case C.castle: {
          if (!this.canBattle || game) return;
          const lp = this.state.lp[1];
          const spirit = this.projectedMonster(C.spirit);
          const castle = (materials: Card[]) => ({
            ...summoned, attack: 2900 + 200 * materials.filter(x => !tuner(x)).length,
          });
          const walls = this.foes.filter(x => face(x) && battleStat(x) >= 2500 && battleStat(x) < 3100 &&
            !this.hasBetterRemoval(x));
          const spiritLethal = this.offersSummon(C.spirit) && this.synchroMaterials(spirit, usable)
            .some(group => this.lethal(boardAfter(group, spirit)));
          const lethal = synchros.filter(materials => {
            const spiritDamage = this.battleDamage(boardAfter(materials, spirit), this.foes);
            return !spiritLethal && spiritDamage >= lp - 600 && spiritDamage < lp &&
              this.lethal(boardAfter(materials, castle(materials)));
          });
          return make(lethal, 920) ?? make(
            synchros.filter(materials => walls.some(target => this.canBeatInBattle(castle(materials), target))), 565);
        }
        case C.moon: return this.moonTarget() > 0 ? make(synchros, 459) : undefined;
      }
    }

    if (code === C.princess) {
      const pairs = levelGroup(1, 2);
      const holdingForSpirit = this.extraHas(C.spirit) && this.field.some(x => level(x) === 8 && isBlue(x));
      return !holdingForSpirit || board.filter(lightOne).length >= 3 ? make(pairs, 327, true) : undefined;
    }
    if (code === C.hope) {
      const finish = !this.canBattle;
      const handTuner = this.free > 0 && this.p.choices?.some(o =>
        o.label === '通常召唤' && o.card?.location === HAND && lightOne(this.detail(o.card)));
      const needSpirit = this.state.turn === 1 && !board.some(x => x.code === C.spirit && live(x));
      const fieldSpirit = needSpirit && this.offersSummon(C.spirit);
      const pairs = finish ? levelGroup(8, 2, board) : rankEight();
      const spiritBodies = usable.filter(x => level(x) === 8 && isBlue(x));
      const available = needSpirit && this.extraHas(C.spirit) && handTuner && spiritBodies.length ?
        pairs.filter(pair => spiritBodies.some(x => !pair.includes(x))) : pairs;
      return make(available, liveHope ? (this.state.phase === MAIN2 ? 341 : 0) :
        this.state.phase === MAIN2 ? 890 : finish ? (fieldSpirit ? 550 : 695) : this.hasProfitableBattle() ||
          this.field.some(x => this.attackValue(x) > 0) ? 0 : 365);
    }
    if (code === C.cipher) {
      const cleanDamage = this.alternativeBattleDamage(this.field, true);
      const lines = rankEight().flatMap(pair => {
        const board = [...this.field.filter(x => !pair.includes(x)), summoned];
        const freeAfter = this.free + pair.filter(x => (x.sequence ?? 0) < 5).length - 1;
        const target = this.cipherTargets(summoned, board, freeAfter, Math.max(cleanDamage, this.alternativeBattleDamage(board)))[0];
        return target ? [{ pair, value: target.score }] : [];
      });
      const best = sortBy(lines, x => x.value + x.pair.reduce((n, material) => n + this.materialValue(material), 0) / 8)[0];
      return best ? make([best.item.pair], 580 + Math.min(60, best.item.value / 6)) : undefined;
    }
    if (code === C.prime) {
      const pairs = rankEight();
      if (this.canBattle && this.state.phase === MAIN1) {
        const possible = levelGroup(8, 2, board);
        const walls = this.foes.filter(x => face(x) && battleStat(x) >= 3000 && !this.hasBetterRemoval(x));
        const armorThreat = primeArmor && armorTargets.some(x => walls.includes(x) || this.dangerousBackrow(x));
        const battlePlan = make(possible.filter(pair =>
          armorThreat || walls.some(x => this.canBeatInBattle(primeWithMaterials(pair), x))), 650, true) ??
          make(possible.filter(pair => damageAfter(pair) >= this.state.lp[1] || primeArmor && armorLethal(pair)), 620, true);
        if (battlePlan) return battlePlan;
      }
      if (!primeMatter) return;
      const gain = this.canBattle && pairs.some(group => {
        const armored = this.foes.length && primeArmor ? this.battleDamage(boardAfter(group, projectedArmor), this.foes) :
          damageAfter(group);
        return Math.max(armored, projectMatter ? matterDamage(group) : 0) >
          (this.currentBattleDamage ??= this.battleDamage(this.field, this.foes));
      });
      return make(pairs, this.state.phase === MAIN2 ? 535 :
        opponentWall(summoned) ? 545 : this.enemy.length || gain ? 525 : 0, true);
    }
    if (code === C.armor || code === C.blade || code === C.darkMatter) {
      if (code === C.blade && game) return;
      const overlay = usable.filter(x => this.m.cipherLock !== slot(x) && canOverlayGalaxy(code, x, this.m.stolen.get(slot(x))));
      const stolen = overlay.filter(x => this.m.stolen.has(slot(x)));
      const stacks = (stolen.length ? stolen : overlay).map(x => [x]);
      const replacement = code === C.armor ? levelGroup(8, 3) : levelGroup(9, 3);
      const faceupRemoval = this.enemy.some(x => face(x) && this.cleanDestroy(x));
      const untappedPop = (x: Card) => x.code === C.armor && (x.overlays?.length ?? 1) > 0 &&
        faceupRemoval && !this.usedHere(x, 2) && live(x) && this.p.choices?.some(o =>
          activate(o.label) && o.card && same(x, o.card) && this.effect(x, offeredDescription(o)) === 2);
      const preferArmor = (base: Card) => base.code === C.prime && faceupRemoval && this.offersSummon(C.armor) &&
        !needsPrimePower(base, projectedArmor, true) && (!game || this.lethal(boardAfter([base], projectedArmor)));
      const theft = stolen.length > 0;
      const dump = this.galaxyDumpReady();
      if (code === C.armor) {
        const matterNext = this.extraHas(C.darkMatter) && dump;
        const ladder = (this.state.phase === MAIN1 || this.state.phase === MAIN2) && (matterNext ||
          this.extraHas(C.blade) && this.enemy.some(x => !face(x) && this.removal(x) > 0));
        const upgrade = overlay.some(x => atk(x) < 4000 && !this.m.attacked.has(slot(x)));
        const directMatter = !theft && !faceupRemoval && matterNext && this.offersSummon(C.darkMatter);
        if (theft) return make(stacks, 695, true);
        const importantPop = armorTargets.some(x => this.dangerousBackrow(x) || x.location === MZ && battleStat(x) >= 3000);
        const canAttack = this.state.phase === MAIN1 && this.canBattle;
        const lines = [...(directMatter ? [] : stacks), ...replacement].filter(group => {
          if (group.length === 1 && group[0].code !== C.prime) return true;
          if (group.length === 1 && needsPrimePower(group[0], projectedArmor, true)) return false;
          return matterNext || canAttack && (importantPop || armorLethal(group) ||
            group.length > 1 && this.foes.some(x => face(x) && battleStat(x) >= 3000 &&
              this.canBeatInBattle(projectedArmor, x) && !this.hasBetterRemoval(x)));
        });
        return make(lines, faceupRemoval ? 660 : ladder ? 620 :
          canAttack && lines.some(armorLethal) ? 575 : opponentWall(summoned) || upgrade ? 552 : 0, true);
      }
      const finished = stacks.filter(([x]) => !untappedPop(x) && !preferArmor(x));
      if (theft) return make(finished, code === C.blade ? 641 : 685, true);
      if (code === C.blade) {
        const battleClears = (target: Card) => this.field.some(x => this.attacksLeft(x) > 0 && this.attackTarget(x, target) >= 100);
        const lines = [...finished, ...replacement].filter(materials => {
          const field = [...this.field.filter(x => !materials.includes(x)), summoned];
          return this.enemy.some(target => this.removal(target) > 0 && (target.location === SZ ||
            !battleClears(target) || this.lethal(field, this.foes.filter(x => !same(x, target)))));
        });
        const critical = lines.filter(materials => {
          const matterLethal = matterDamage(materials) >= this.state.lp[1];
          return this.foes.some(target => this.cleanDestroy(target) &&
            (face(target) && !battleClears(target) && !this.canBeatInBattle(projectedMatter, target) ||
              !matterLethal && this.lethal(boardAfter(materials), this.foes.filter(x => !same(x, target)))));
        });
        const needed = make(critical, 735);
        return needed || (dump && this.offersSummon(C.darkMatter) ? undefined : make(lines, 570, true));
      }
      if (!dump) return;
      const plans = [...finished, ...replacement].filter(materials => materials.length !== 1 ||
        !needsPrimePower(materials[0], summoned));
      return make(plans, 685, true);
    }
    return undefined;
  }

  private normal(c: Card) {
    if (guardNormalSummon(c.code, level(c)) !== undefined || normalSummonHandTraps.has(c.code)) return -1;
    if (c.code === C.sage && !this.m.searchLock && this.tunerSearch(C.sage)) return 585;
    if (c.code === C.maidenWhite && !this.held(C.trueLight) && this.deckHas(C.trueLight)) return 450;
    if (c.code === C.maidenBlue && (this.held(C.mausoleum) || this.hand.some(x => x.code === C.sage))) return 425;
    if (lightOne(c)) {
      const liveTuner = this.field.some(x => tuner(x) && face(x));
      const levelEight = this.field.some(x => level(x) === 8 && isBlue(x) && face(x));
      if (!liveTuner && levelEight && [C.spirit, C.castle, C.azure].some(x => this.extraHas(x))) return 442 + this.expend(c) / 20;
      if (liveTuner && this.extraHas(C.princess) && !this.hand.some(x => isBlue(x) && level(x) === 8)) return 331 + this.expend(c) / 20;
      if (this.extraHas(C.eyesSpirit) && !this.field.some(x => x.code === C.eyesSpirit) &&
          (this.deckHas(C.mausoleum) || this.revivalTargets(C.eyesSpirit).length)) return 403;
      if ((c.code === C.ancients || c.code === C.legend) && has(this.hand, C.sage) && this.deckBlue() && !this.field.some(x => this.sageTarget(x) > 0))
        return 365;
    }
    if (this.canBattle && !this.foes.length && atk(c) >= this.state.lp[1]) return 930;
    return -1;
  }

  private setScore(c: Card) {
    if (traps.has(c.code) && this.backrow.some(x => x.code === c.code)) return -1;
    if (c.code === C.trueLight) return this.field.length > 1 && !this.field.some(x => this.alreadyProtected(x)) &&
      this.spellTargets(true).length > 1 ? 89 : 152;
    if (c.code === C.majesty || c.code === C.imperm && this.field.length + this.backrow.length > 0) return 151;
    if (this.ours && this.state.turn === 1 && this.state.phase === MAIN1) {
      if (c.code === C.cry) {
        const stock = this.revivalTargets(C.cry).length > 0 ||
          this.deckBlue() && this.held(C.shrine) && !this.used(C.shrine) ||
          this.deckHas(C.white) && (this.held(C.mausoleum) || has(this.hand, C.dictator)) ||
          this.held(C.tradeIn) && this.hand.some(x => normalDragon(x) && this.drawFuel(x, C.tradeIn));
        return stock && !has(this.backrow, C.cry) ? 148 : -1;
      }
      if (c.code === C.ultimateFusion) return (this.extraHas(C.tyrant) || this.extraHas(C.ultimate)) && !has(this.backrow, c.code) ? 147 : -1;
    }
    if (c.code === C.cry && this.revivalTargets(c.code).length && (!this.ours || this.state.phase === MAIN2 ||
        this.used(c.code) || this.field.some(x => this.attackValue(x) > 0))) return 148;
    if (c.code === C.called && this.ours && this.state.turn === 1) return 149;
    if (c.code === C.ultimateFusion && this.fusionPlan() && this.ours && this.state.phase !== MAIN1) return 147;
    return -1;
  }

  private position(c: Card) {
    if (c.code === C.hope || c.code === C.castle) return 1;
    if (lightOne(c) && atk(c) < 1000) return 4;
    if (atk(c) >= 2400) return this.canBattle || atk(c) >= def(c) ? 1 : 4;
    return publicBattlePosition({ ...c, attack: atk(c), defense: def(c) },
      this.foes.map(x => ({ ...x, attack: atk(x), defense: def(x) })), this.canBattle, !this.foes.length);
  }

  private options() {
    if (!this.p.choices?.length || this.p.choices.some(x => typeof x.label !== 'string' || !Number.isInteger(x.value)))
      return this.fail('missing or malformed native choices');
    return this.p.choices;
  }

  private effect(c: Card, description: number) {
    const idx = knownDescription(c, description);
    if (idx >= 0) return idx;
    if (c.code === C.spiritWhite) return this.p.opcode === 12 ||
      this.m.recentSummons.some(x => same(x, c)) && !this.usedHere(c) && this.spellTargets().length ? 0 : 1;
    return inferEffect({ card: c.code, location: c.location, description }, this.opposing);
  }

  private choose(o: Choice, score: number, plan?: Plan) {
    if (o.card) {
      const c = this.detail(o.card);
      const intent: Intent = { card: c, effect: this.effect(c, offeredDescription(o)), label: o.label, plan };
      if (activate(o.label)) {
        if (c.code === C.shrine) this.m.shrineSent = false;
        if (c.code === C.ultimateFusion) intent.plan = this.fusionPlan();
        if (c.code === C.called) intent.called = this.calledPlan(c);
        if (c.code === C.trueLight) {
          const scores = this.trueLightModes(this.threatened(c));
          intent.trueLightMode = scores[1] >= scores[2] ? 1 : 2;
        }
        this.m.pending = intent;
      } else if (o.label === '攻击') this.m.attackChoice = c;
      else if (['通常召唤', '特殊召唤', '覆盖怪兽', '改变表示形式'].includes(o.label)) {
        this.m.procedure = intent;
        if (c.code === C.alternative && o.label === '特殊召唤') this.m.alternativeSummoned = true;
      }
    }
    return this.emit({ value: o.value }, `${o.label}${o.card ? ` ${o.card.code} (priority ${Math.round(score)})` : ''}`, o.card?.code);
  }

  private command() {
    const options = this.options();
    const plans = new Map<Choice, Plan>();
    const forced = options.filter(x => x.card?.forced);
    if (this.p.forced && !forced.length) return this.fail('forced chain has no mandatory candidate');
    const game = this.p.opcode === 11 && this.lethal();
    const keepAlternative = game && this.field.some(c => c.code === C.alternative && this.preservesAlternativeLethal(c));
    const entries = sortBy(forced.length ? forced : options, o => {
      if (!o.card) {
        if (!['进入战斗阶段', '进入主要阶段 2', '结束回合', '不连锁／继续', '洗切手牌'].includes(o.label))
          return this.fail(`unsupported command ${o.label}`);
        return o.label === '进入战斗阶段' && game ? (keepAlternative ? 1000 : this.foes.length ? 935 : 900) : 0;
      }
      const c = this.detail(o.card);
      if (activate(o.label)) return this.activation(c, this.effect(c, offeredDescription(o)));
      switch (o.label) {
        case '攻击': return this.attackValue(c, true);
        case '通常召唤': return this.normal(c);
        case '特殊召唤': {
          const plan = this.summonPlan(c);
          if (plan) plans.set(o, plan);
          return plan?.score ?? -1;
        }
        case '覆盖魔法／陷阱': return this.setScore(c);
        case '覆盖怪兽':
          return (c.code === C.ancients || c.code === C.legend) && !this.field.length &&
            (!this.hand.some(x => this.drawFuel(x, C.consonance)) || !this.held(C.consonance)) ? 175 : -1;
        case '改变表示形式':
          if (!face(c)) return this.field.some(x => x !== c && level(x) === 8 && isBlue(x)) && lightOne(c) ? 436 :
            this.canBattle && atk(c) >= 1600 ? 390 : -1;
          if (!attackPosition(c) && this.canBattle && this.position(c) === 1 && this.attackValue({ ...c, position: 1 }) > 0) return 470;
          return attackPosition(c) && this.state.phase === MAIN2 && this.position(c) === 4 ? 310 : -1;
        default: return this.fail(`unsupported command ${o.label}`);
      }
    });
    const top = entries[0];
    const terminal = plans.get(top.item);
    const charging = top.item.card?.code === C.soulCharge && activate(top.item.label) && top.score > 0;
    const develop = this.ours && this.state.phase === MAIN1 && !game && (charging || terminal &&
      (terminal.code === C.spirit || terminal.code === C.hope ||
        this.state.turn === 1 && top.item.card && Boolean(type(this.detail(top.item.card)) & (SYNCHRO | XYZ))));
    const setup = develop && entries.find(({ item, score }) => {
      if (score <= 0 || !item.card) return false;
      const code = item.card.code;
      if (item.label === '通常召唤') return (!charging || this.free > 2) &&
        code === C.sage && !this.m.searchLock && this.tunerSearch(C.sage);
      return activate(item.label) && (developmentSpells.has(code) || !charging && code === C.cry && this.state.turn === 1);
    });
    const best = setup || top;
    if (best.score > 0 || forced.length) return this.choose(best.item, best.score, plans.get(best.item));
    if (this.p.opcode === 10) {
      const required = publicRequiredAttack(options, x => x.card ? this.attackValue(this.detail(x.card), true) : -1);
      if (required) return this.choose(required, 1);
    }
    const battle = options.find(x => x.label === '进入战斗阶段');
    const cryFollowUp = this.backrow.some(x => x.code === C.cry) && this.revivalTargets(C.cry).length && this.free > 0;
    if (battle && this.canBattle && (this.field.some(x => this.attackValue(x) > 0) || cryFollowUp && !this.foes.length ||
        this.state.phase === MAIN1 && this.field.filter(x => level(x) === 8 && face(x)).length >= 2 && this.extraHas(C.hope)))
      return this.choose(battle, 1);
    const next = options.find(x => x.label === '不连锁／继续') ?? options.find(x => x.label === '进入主要阶段 2') ??
      options.find(x => x.label === '结束回合') ?? (this.canBattle ? battle : undefined);
    if (!next) return this.fail('no legal command advances this window');
    return this.choose(next, 0);
  }

  private sendValue(c: Card) {
    if (this.source === C.shrine) {
      const fetchWhite = this.legendOpensHand();
      const keepLastWhite = fetchWhite && this.deckCopies(C.white) === 1 && this.deckHas(C.legend);
      if (c.code === C.legend && fetchWhite && (this.m.shrineSent || keepLastWhite && !this.deckHas(C.spiritWhite))) return 235;
      if (c.code === C.white || c.code === C.spiritWhite) {
        const secondSend = this.m.shrineSent;
        if (secondSend) return c.code === C.white ? 90 : 79;
        if (c.code === C.white && keepLastWhite) return 71;
        return (this.deckHas(C.ancients) || this.deckHas(C.legend) ? 150 : 114) +
          (c.code === C.spiritWhite && this.spellTargets().length && this.held(C.cry) ? 18 : c.code === C.white ? 9 : 0);
      }
      return c.code === C.ancients ? (this.m.shrineSent ? 205 : 140) :
        c.code === C.legend ? 112 : c.code === C.jet ? 105 : this.expend(c);
    }
    if (this.source === C.darkMatter) return c.code === C.ancients ? 230 : c.code === C.legend ? 215 :
      c.code === C.spiritWhite ? 195 : c.code === C.white ? 190 : c.code === C.jet ? 165 : c.code === C.alternative ? 160 : 40;
    if (this.source === C.mausoleum)
      return c.code === C.white ? c.location === DECK ? 255 : this.whiteReserve() ? -180 : 205 :
        c.location === DECK ? 144 + level(c) * 8 : 70 + level(c) * 8;
    return this.expend(c);
  }

  private materialPreference(c: Card) {
    const plan = this.intent?.plan;
    const taken = this.hint === H.xyz && this.source !== undefined && galaxyUpgrades.has(this.source) &&
      this.m.stolen.has(slot(c));
    return this.materialValue(c) + (plan?.materials.some(x => sameSlot(x, c)) ? 1000 : 0) + (taken ? 2000 : 0);
  }

  private chooseScore(c: Card) {
    const h = this.hint, source = this.source;
    if (source === C.dictator && c.controller === 0) {
      if (h === H.grave || this.sourceEffect === 0 && [DECK, HAND].includes(c.location)) {
        return c.code === C.white ? c.location === DECK ? 400 : c.location === HAND && !this.whiteReserve() ? 100 : -1000 : -1000;
      }
      if (h === H.discard || this.sourceEffect === 1 && c.location === HAND) return this.dictatorDiscardValue(c);
    }
    if (h === H.detach || (c.location & OVERLAY)) return this.expend(c) - (source === C.prime && c.code === C.photon ? 400 : 0);
    if (c.controller === 1 && [MZ, SZ].includes(c.location)) {
      if (source === C.imperm || source === C.veiler) {
        return !this.targetable(c) ? -1 : publicNegationTargetValue(c, { ...this.utility, targeted: true }) +
          (this.opposing?.card === c.code && this.opposing?.sequence === c.sequence ? 500 : 0);
      }
      if (source === C.jet && this.sourceEffect === 1) return this.jetReturnScore(c);
      if (source === C.cipher) {
        const caster = this.intent?.card;
        const ranked = caster && this.cipherTargets(caster).find(x => same(x.item, c));
        return ranked?.score ?? this.removal(c, 'send') - 400;
      }
      const mode = h === H.banish || source === C.spiritWhite ? 'banish' : h === H.bounce ||
        source === C.moon || source === C.spheres || source === C.jet ? 'return' : 'destroy';
      const targeted = ![C.majesty, C.ultimateFusion, C.spheres, C.duster].some(code => code === source);
      const removal = this.removal(c, mode, targeted);
      if ((source === C.armor || source === C.blade) && removal > 0) {
        const field = this.field;
        const danger = c.location === MZ ? Math.max(atk(c), def(c)) / 100 + Number(bosses.has(c.code) && live(c)) * 25 : 0;
        const wins = this.canBattle && this.lethal(field, this.foes.filter(x => !same(x, c)));
        return removal + danger + Number(wins) * 200;
      }
      if (source === C.alternative && removal > 0) {
        if (this.intent && this.alternativeOpensLethal(this.intent.card, c)) return removal + 500;
        return removal + (this.alternativeThreat(c) ? 45 + Math.max(atk(c), def(c)) / 100 : 0);
      }
      return removal;
    }
    if (source === C.called && c.location === GY) {
      const plan = this.intent?.called ?? this.calledPlan({ code: C.called, controller: 0, location: SZ });
      if (c.controller !== 1 || plan && c.code !== plan.code) return -1000;
      if (plan?.target) return !plan.lost && sameSlot(c, plan.target) ? 2000 : -1000;
      return publicGraveRemovalValue(c, { ...this.utility, mode: 'banish' });
    }
    if (c.location === GY && (source === C.returnLords && this.sourceEffect === 0 || source === C.reborn))
      return this.revivalValue(c, source);
    if (h === H.special) {
      if (source === C.spheres && [HAND, DECK].includes(c.location))
        return c.code === C.spiritWhite && this.spellTargets(true).length ? 185 :
          c.code === C.ancients ? 145 : c.code === C.jet ? 137 : c.code === C.white ? 126 :
          (tuner(c) ? 105 : 40) - Number(c.location === HAND) * 12;
      if (c.location === EXTRA && source === C.spirit) return this.tagScore(c);
      if (c.location === EXTRA && source === C.ultimateFusion) return c.code === this.intent?.plan?.code ? 600 : c.code === C.tyrant ? 400 : -1;
      if (source === C.cry && this.ours && this.state.turn === 1 && this.cryOpeningExtension(c)) return 300 + this.summonValue(c);
      const exhausted = source === C.eyesSpirit && eyesSpiritRestricts(c);
      const taxed = source === C.eyesSpirit || source === C.trueLight || source === C.maidenBlue ? this.summonTax(c.location) : 0;
      const reveal = (source === C.eyesSpirit || source === C.trueLight) && c.location === HAND && c.code === C.white && this.whiteReserve();
      return this.summonValue(c, !exhausted) - (exhausted ? 70 : 0) - (reveal ? 85 : 0) - taxed * 180;
    }
    if (h === H.synchro || h === H.xyz || h === H.link || h === H.fusion ||
        this.intent?.plan?.materials.some(x => sameSlot(x, c))) return this.materialPreference(c);
    if (source === C.alternative && h === H.reveal) return namedWhite(c) ? 400 : -1;
    if (source === C.majesty && h === H.reveal) return namedWhite(c) ? 400 + Number(c.location === GY) * 10 : -1;
    if (h === H.release || h === H.tribute) {
      if (source === C.spheres && c.code === C.spheres) return 500;
      if (source === C.tyrant && this.intent?.label === '特殊召唤')
        return Number(this.intent.plan?.materials.some(x => sameSlot(x, c)) ?? false) * 500 + this.expend(c);
      return this.expend(c);
    }
    if (source === C.sage && this.sourceEffect === 1 && c.location === MZ) return this.sageTarget(c);
    if (h === H.discard || c.location === HAND && [C.melody, C.prayer, C.tradeIn, C.consonance].some(code => code === source)) {
      if (source === C.tradeIn && !this.drawFuel(c, source)) return -200;
      if (source === C.consonance) {
        if (!this.drawFuel(c, source)) return -200;
        if (c.code === C.legend && this.legendOpensHand()) return 235;
      }
      return this.expend(c);
    }
    if (h === H.grave || source === C.shrine && c.location === DECK ||
        source === C.darkMatter && c.location === DECK && dragon(c)) return this.sendValue(c);
    if (source === C.ancients && this.sourceEffect === 0 && c.location === GY) return this.recoveryValue(c);
    if (source === C.maidenWhite && h === H.toField) return c.code === C.trueLight ? 410 + Number(c.location === DECK) * 30 : -1;
    if (source === C.prayer && h === H.equip) {
      if (c.location !== EXTRA) return namedWhite(c) ? this.summonValue(c) : -1;
      if (type(c) & FUSION && this.extraHas(C.tyrant) &&
          (c.code !== C.tyrant || this.count(this.extra, C.tyrant) > 1)) return 450;
      return c.code === C.spirit && this.count(this.extra, C.spirit) > 1 ? 340 : c.code === C.tyrant ? 20 : 170;
    }
    if (source === C.tyrant && h === H.set) return c.code === C.majesty ? 190 : c.code === C.imperm ? 175 : this.searchValue(c);
    if (source === C.trueLight && h === H.set) return this.trueLightSet(c) ? this.searchValue(c) : -1000;
    if (h === H.hand || h === H.set || c.location === DECK && c.controller === 0 && this.intent?.label !== '特殊召唤')
      return this.searchValue(c);
    if (source === C.mausoleum && c.location === MZ && h === H.faceup)
      return c.code === C.maidenBlue ? 500 : this.attackValue(c) > 0 ? 240 + atk(c) / 50 : atk(c) / 50;
    if (source === C.moon && c.location === MZ) return this.removal(c, 'return');
    if (source === C.trueLight && c.location === HAND) return this.summonValue(c);
    if (source === C.called || h === H.negate) return c.controller ? publicNegationTargetValue(c, this.utility) : -1;
    if (h === H.banish && c.controller === 0) return this.expend(c);
    if (this.intent?.plan) return this.materialPreference(c);
    if (c.location === GY) return c.controller ? publicGraveRemovalValue(c, this.utility) : this.summonValue(c);
    return c.controller ? 10 : this.expend(c);
  }

  private cards() {
    const p = this.p, toggle = p.opcode === 26;
    if (!Array.isArray(p.cards) || !integer(p.min) || !integer(p.max) || p.opcode !== 20 && p.min > p.max ||
        toggle && !Array.isArray(p.selected)) return this.fail('malformed native selection');
    const cards = p.cards.map(c => this.detail(c)), selected = (p.selected ?? []).map(c => this.detail(c));
    const battleTarget = this.battleTargetPrompt(cards);
    const ordered = sortBy(cards, c => battleTarget ? this.attackTarget(this.attacker!, c) : this.chooseScore(c));
    if (this.source === C.called && this.intent?.called?.target && !ordered.some(x => x.score === 2000))
      return this.fail('Called by revival target is missing from the native offer');
    if (battleTarget && p.cancelable && !ordered.some(x => x.score > 0))
      return this.emit({ cancel: true }, 'cancel the attack when the native targets offer no profitable battle');
    if (p.opcode === 20) {
      if (p.max > 7 || cards.length > 14 || cards.some(c => !integer(c.tribute ?? 1) || c.tribute === 0)) return this.fail('invalid tribute quantities');
      const groupsOfTributes = groups(ordered, 1, p.max).filter(g => g.reduce((n, x) => n + (x.item.tribute ?? 1), 0) >= p.min!);
      const best = sortBy(groupsOfTributes, g => g.reduce((n, c) => n + this.expend(c.item) - 190, 0))[0];
      if (!best) return this.fail('no legal tribute group');
      return this.emit({ indices: best.item.map(x => x.index) }, 'pay the native tribute requirement');
    }

    let wanted = p.min;
    let preferred = ordered;
    const { source, hint } = this;
    if (source === C.melody && hint === H.hand) {
      wanted = Math.min(p.max, cards.length + selected.length, Math.max(wanted, 2));
      const pool = ordered.slice();
      preferred = [];
      let white = has(this.hand, C.white) || has(selected, C.white);
      const needAlt = !has(this.hand, C.alternative) && !has(selected, C.alternative);
      if (!white && needAlt && wanted - selected.length === 1) {
        const one = pool.find(x => x.item.code === C.white) ?? pool.find(x => x.item.code === C.alternative);
        if (one) preferred.push(...pool.splice(pool.indexOf(one), 1));
      }
      while (pool.length) {
        const next = (!white ? pool.find(x => x.item.code === C.white) : undefined) ??
          pool.find(x => x.item.code === C.alternative) ?? pool[0];
        preferred.push(...pool.splice(pool.indexOf(next), 1));
        white ||= next.item.code === C.white;
      }
    } else if (source === C.soulCharge && hint === H.special && cards.every(c => c.controller === 0 && c.location === GY)) {
      const max = Math.min(p.max, Math.floor((this.state.lp[0] - 1) / 1000));
      if (p.min > max) return p.cancelable ? this.emit({ cancel: true }, 'preserve enough LP to survive') :
        this.fail('mandatory revival group exceeds the safe LP budget');
      const targets = this.soulTargets([...selected, ...cards], Math.min(max, this.free));
      wanted = Math.max(p.min, targets.length);
      const remaining = targets.filter(x => !selected.some(c => same(x, c)));
      preferred = sortBy(ordered, x => remaining.some(y => same(x.item, y)) ? 1000 + x.score : x.score).map(x => x.item);
    } else if (source === C.darkMatter && cards.every(c => c.location === DECK && c.controller === 0) && hint === H.grave) {
      const seen = new Set(selected.map(c => c.code));
      preferred = ordered.filter(x => !seen.has(x.item.code) && dragon(x.item) && Boolean(seen.add(x.item.code)));
      wanted = Math.min(p.max, 3);
    } else if (source === C.majesty && (hint === H.reveal || hint === H.destroy)) {
      const relevant = hint === H.reveal ? this.enemy.filter(x => this.removal(x, 'destroy', false) > 0).length :
        ordered.filter(x => x.score > 0).length;
      wanted = Math.min(p.max, cards.length + selected.length, Math.max(p.min, relevant));
    } else if (source === C.ultimateFusion && hint === H.destroy) {
      wanted = Math.min(p.max, ordered.filter(x => x.score > 0).length);
      wanted = Math.max(p.min, wanted);
    } else if (toggle && this.intent?.plan) {
      const planned = this.intent.plan.materials;
      if (selected.every(x => planned.some(y => sameSlot(x, y))) && cards.some(x => planned.some(y => sameSlot(x, y))))
        wanted = Math.max(p.min, Math.min(p.max, planned.length));
    }

    if (toggle && p.finishable && (selected.length >= wanted || preferred.length === 0))
      return this.emit({ cancel: true }, 'finish the native material group');
    if (toggle && selected.length >= p.max) return this.fail('native material group cannot finish');
    if (!preferred.length && p.cancelable) return this.emit({ cancel: true }, 'decline optional selection');
    const n = toggle ? 1 : wanted;
    if (preferred.length < n || n > 63) return this.fail('insufficient legal candidates for the requested selection');
    const picks = preferred.slice(0, n), first = picks[0]?.item;
    if (source === C.shrine && first?.location === DECK) this.m.shrineSent = true;
    if (battleTarget && first && this.attacker) this.m.battle = { attacker: this.m.battle?.attacker ?? {
      controller: this.attacker.controller, location: this.attacker.location, sequence: this.attacker.sequence ?? 0,
    }, defender: { controller: first.controller, location: first.location, sequence: first.sequence ?? 0 } };
    return this.emit({ indices: picks.map(x => x.index) }, `select ${n} native candidate(s) for hint ${hint}`, first?.code);
  }

  private confirm() {
    const d = this.p.description;
    if (!integer(d)) return this.fail('missing native confirmation description');
    let yes: boolean;
    switch (d) {
      case id(C.shrine): yes = [C.ancients, C.legend, C.white, C.spiritWhite, C.jet].some(code => this.deckHas(code)); break;
      case id(C.returnLords): case 96: yes = this.replaceDestruction(); break;
      case id(C.blade): case id(C.armor): case id(C.darkMatter):
        yes = this.intent?.plan?.materials.length === 1; break;
      case id(C.trueLight): case 94: {
        const light = this.intent?.card ?? this.backrow.find(c => c.code === C.trueLight);
        yes = this.source === C.trueLight && !!light && this.activation(light, 0) > 0;
        break;
      }
      case id(C.ultimateFusion): yes = this.best(this.enemy.filter(face), x => this.removal(x, 'destroy', false)) > 0; break;
      case id(C.maidenBlue, 2): yes = this.activation({ code: C.maidenBlue, location: MZ, controller: 0, position: 1 }, 2) > 0; break;
      case 30: case 31:
        if (!this.attacker || this.attacker.controller !== 0) return this.fail('missing attacker for native confirmation');
        yes = d === 30 ? this.attackValue(this.attacker, true) > 0 : atk(this.attacker) > 0 &&
          (!this.m.cipherLock || this.m.cipherLock === slot(this.attacker)) &&
          (this.damage(this.attacker, atk(this.attacker)) >= this.state.lp[1] ||
            140 + this.damage(this.attacker, atk(this.attacker)) / 35 >= this.best(this.foes, c => this.attackTarget(this.attacker!, c)));
        break;
      case id(95376428, 1): // Summon Limit - Extra Net: draw one card.
        yes = !this.m.searchLock && (this.state.counts?.[0]?.[DECK] ?? this.library.length) > 0;
        break;
      case id(15967552, 1): // Small Scuffle offers us a summon in the opposing column.
        yes = this.free > 0 && [...this.hand, ...this.library].some(c => type(c) & MONSTER &&
          !this.summonTax(c.location) && this.summonValue(c) >= 70);
        break;
      case id(19322865, 2): // Line Walker offers a replacement from the Extra Deck.
        yes = this.free > 0 && !this.summonTax(EXTRA);
        break;
      case id(23002292): // Red Reboot offers a set for the next turn.
        yes = this.backrow.filter(c => (c.sequence ?? 0) < 5).length < 5;
        break;
      case id(21496848, 4): // The opponent offers a discard to negate its effect.
        yes = this.hand.some(c => this.expend(c) >= 100);
        break;
      default: return this.fail(`unsupported native confirmation ${d}`);
    }
    return this.emit({ value: Number(yes) }, yes ? 'accept the native follow-up' : 'decline the optional follow-up');
  }

  private option() {
    const options = this.options().map(item => {
      const description = artworkDescription(item.descriptionId ?? item.card?.description ?? Number(item.label));
      if (!integer(description)) return this.fail('malformed option description');
      return { item, description };
    });
    const light = this.intent?.card.code === C.trueLight ? this.intent.card : this.backrow.find(c => c.code === C.trueLight);
    const lightModes = this.trueLightModes(Boolean(light && this.threatened(light)),
      options.some(x => x.description === id(C.trueLight, 2)));
    const active = this.m.chains.get(this.m.resolving ?? -1) ?? this.chains.at(-1);
    const score = (description: number) => {
      const idx = description % 16;
      const code = Math.floor(description / 16);
      if (description === 1190 || description === 1191) return description === 1190 && !this.m.searchLock ? 200 : 100;
      if (description === 80 || description === 81) return description === (this.field.some(x => this.attackValue(x) > 0) ? 80 : 81) ? 100 : 0;
      if (description === 1 && ['通常召唤', '覆盖怪兽'].includes(this.intent?.label ?? '')) return 60;
      if (code === 39238953 && [0, 1].includes(idx)) {
        const dangerousBody = this.foes.some(x => face(x) && (isBlue(x) || tuner(x) || level(x) === 8)) ||
          !this.field.length && this.state.lp[0] <= 3000;
        return idx === (dangerousBody ? 0 : 1) ? 180 : 0;
      }
      if (code === C.trueLight && (idx === 1 || idx === 2))
        return lightModes[idx] + Number(this.intent?.trueLightMode === idx) / 10;
      if (code === 1804528 && (idx === 1 || idx === 2)) { // Curse of the Coffin: discard or lose a monster.
        const discard = this.hand.reduce((sum, c) => sum + Math.max(0, 180 - this.expend(c)), 0) / Math.max(1, this.hand.length);
        const destroy = Math.min(...this.field.map(c => this.alreadyProtected(c) ? 0 : Math.max(0, 190 - this.expend(c))));
        return idx === 1 ? -discard : -destroy;
      }
      if (code === 51522296 && (idx === 1 || idx === 2)) {
        const extraLoss = this.field.filter(c => type(c) & (FUSION | SYNCHRO | XYZ | LINK));
        const count = Math.floor((this.state.counts?.[0]?.[EXTRA] ?? this.extra.length) / 2);
        const fodder = sortBy([...this.hand, ...this.extra], c => this.expend(c)).slice(0, count);
        return idx === 1 ? -fodder.reduce((n, x) => n + Math.max(0, 170 - x.score), 0) :
          -extraLoss.reduce((n, c) => n + Math.max(0, 170 - this.expend(c)), 0);
      }
      if (active?.card === 86937530 && (description === 1213 || description === 1214)) {
        const target = active.targets?.map(z => this.at(z)).find(c => c?.controller === 0);
        const pay = target && this.deckHas(target.code) && (bosses.has(target.code) || this.expend(target) < 90);
        return description === (pay ? 1213 : 1214) ? 180 : 0;
      }
      if (code === C.mausoleum) return 120;
      if (code === C.dictator) return idx === 1 ? 120 : 100;
      if (code === C.prayer) return idx === 0 ? 120 : 100;
      if (!active || active.card !== code) return;
      const branch = sharedCounterRegistry.effects.find(e => e.card === code &&
        (!e.locations || e.locations.includes(active.location)) &&
        (e.descriptions?.includes(description) ?? e.effect === idx));
      if (!branch) return;
      const priority = assessPublicEffect({ ...active, description, effect: idx }, this.utility).priority;
      return active.owner === 0 ? priority : -priority;
    };
    const ranked = options.map(option => ({ ...option, score: score(option.description) })).sort((a, b) =>
      (b.score ?? -Infinity) - (a.score ?? -Infinity) || a.description - b.description);
    const best = ranked[0];
    return this.emit({ value: best.item.value }, best.score !== undefined ? 'choose the strongest native effect option' :
      `choose a legal option with no public scoring data: ${best.description}`);
  }

  private places() {
    const { count, places } = this.p;
    if (!integer(count) || !places || places.length < Math.max(1, count) ||
        places.some(c => ![0, 1].includes(c.controller) || !integer(c.sequence) ||
          c.sequence >= (c.location === MZ ? 7 : c.location === SZ ? 8 : 0))) return this.fail('malformed native placement mask');
    const score = (c: PublicTarget) => {
      if (this.p.opcode === 24) return Number(c.controller === 1) * 100 + Number(c.location === MZ) * 30;
      const own = Number(c.controller === 0) * 100;
      if (c.location === MZ) return own + (this.intent?.card.code === C.spheres || this.intent?.card.code === C.eyesSpirit ?
        Number(c.sequence >= 5) * 40 : Number(c.sequence < 5) * 30) + Math.abs(c.sequence - 2);
      if (c.controller === 0 && this.m.impermColumns.has(c.sequence)) return -1000;
      const opposite = this.spellTargets().find(x => x.sequence === 4 - c.sequence);
      return own + (this.intent?.card.code === C.mausoleum ? Number(c.sequence === 5) * 40 : Number(c.sequence < 5) * 30) +
        (opposite ? this.intent?.card.code === C.imperm ? 15 : -10 : 0) + Math.abs(c.sequence - 2);
    };
    return this.emit({ indices: sortBy(places, score).slice(0, Math.max(1, count)).map(x => x.index) }, 'use legal field zones');
  }

  private sum() {
    const { cards, mandatory, min, max, mode, target } = this.p;
    if (!cards || !mandatory || !integer(min) || !integer(max) || !integer(target) || !target ||
        ![0, 1].includes(mode!) || mandatory.length > 63) return this.fail('malformed native sum selection');
    type PartialSum = { indices: number[]; total: number; floor: number; least: number; score: number };
    let seen = new Map<string, PartialSum>([['0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    const capacity = Math.min(63 - mandatory.length, mode === 1 || !max ? cards.length : max);
    for (const [i, offered] of [...mandatory, ...cards].entries()) {
      const c = this.detail(offered), fixed = i < mandatory.length, p = c.parameter;
      if (!integer(p) || p > 0xffffffff) return this.fail('invalid native sum contribution');
      const scalar = p >= 0x80000000;
      const low = scalar ? p & 0x7fffffff : p & 0xffff, high = scalar ? low : p >>> 16;
      const values = mode === 1 ? [Math.max(low, high)] : [...new Set([low, high].filter(n => n > 0))];
      if (!values.length || !values[0]) return this.fail('empty native sum contribution');
      const next = fixed ? new Map<string, PartialSum>() : new Map(seen);
      for (const g of seen.values()) {
        if (!fixed && g.indices.length >= capacity) continue;
        for (const n of values) {
          const smallest = mode === 1 && low && high ? Math.min(low, high) : n;
          const total = g.total + n, floor = g.floor + smallest, least = Math.min(g.least, smallest);
          if (mode === 1 ? floor - least >= target : total > target) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const score = g.score + (fixed ? 0 : this.materialPreference(c) - 200);
          const key = `${indices.length}:${total}:${mode === 1 ? `${floor}:${least}` : ''}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, total, floor, least, score });
        }
      }
      seen = next;
    }
    const feasible = [...seen.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0));
    const best = sortBy(feasible, g => g.score)[0];
    if (!best) return this.fail('no native sum group meets the requested total');
    return this.emit({ indices: best.item.indices }, 'satisfy the native sum with the planned materials');
  }

  private announcement() {
    const filters = this.p.filters;
    if (!filters || filters.some(n => !integer(n) || n > 0xffffffff)) return this.fail('malformed declaration filters');
    const original = this.printed.prompt?.announceCards ?? this.printed.cards;
    const legal = original.filter(c => {
      if (!c.code || c.alias && ![78734254, 13857930].includes(c.code) || type(c) & 0x4000) return false;
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('declaration filter stack underflow');
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          const b = pop(), a = pop();
          if (op === 0x40000003 && (!b || a === -2147483648 && b === -1)) return false;
          stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
        } else if (op === 0x40000006) stack.push(-pop() | 0);
        else if (op === 0x40000007) stack.push(Number(!pop()));
        else if (op >= 0x40000100 && op <= 0x40000104) {
          const value = pop();
          stack.push(Number(op === 0x40000100 ? c.code === value : op === 0x40000101 ? hasSet(c, value) :
            !!((op === 0x40000102 ? type(c) : op === 0x40000103 ? race(c) : attribute(c)) & value)));
        } else if ((op & 0xffff0000) === 0x40000000) return this.fail(`unsupported declaration operator ${op}`);
        else stack.push(op | 0);
      }
      if (stack.length !== 1) return this.fail('native declaration must leave one predicate');
      return Boolean(stack[0]);
    });
    const chosen = sortBy(legal, c => this.state.cards.filter(x => x.controller === 1 && x.code === artworkCode(c.code)).length * 40 -
      this.deck.main.filter(x => x === artworkCode(c.code)).length * 30)[0];
    if (!chosen) return this.fail('no legal native card declaration');
    return this.emit({ value: chosen.item.code }, 'declare a legal printed ID', artworkCode(chosen.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) return this.fail('invalid native prompt owner or RETRY');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: {
        const code = p.code || p.card?.code;
        const offered = p.description === undefined ? p.card?.description : p.description;
        if (!integer(code) || !code || p.code !== undefined && !integer(p.code) ||
            offered !== undefined && !integer(offered)) return this.fail('missing or malformed native effect confirmation');
        const description = offered ?? 0;
        const c = this.confirmationCard(code, description);
        if (c.code === C.returnLords && c.location === GY)
          return this.emit({ value: Number(this.replaceDestruction()) }, 'evaluate the actual threatened Dragons', c.code);
        if (description === 94 && c.code === C.trueLight) {
          const score = this.activation(c, 0);
          if (score > 0) return this.choose({ label: '连锁发动', value: 1, card: c, descriptionId: description }, score);
          return this.emit({ value: 0 }, 'hold the optional True Light effect', c.code);
        }
        const score = this.activation(c, this.effect(c, description));
        return score > 0 ? this.choose({ label: '连锁发动', value: 1, card: c, descriptionId: description }, score) :
          this.emit({ value: 0 }, 'hold the optional effect', c.code);
      }
      case 13: return this.confirm();
      case 14: return this.option();
      case 15: case 20: case 26: return this.cards();
      case 18: case 24: return this.places();
      case 19: {
        if (!integer(p.code) || !p.code) return this.fail('missing position card ID');
        const code = artworkCode(p.code), options = this.options();
        const c = this.intent?.plan?.code === code ? this.intent.card :
          this.state.cards.find(x => x.code === code && x.controller === 0 && [EXTRA, HAND, GY].includes(x.location)) ??
          { code, controller: 0, location: MZ };
        const coverBattle = !this.ours && this.source === C.cry && battlePhase(this.state.phase) &&
          this.foes.some(x => face(x) && attackPosition(x) && this.battlePower(x, true) > atk(c));
        const desired = coverBattle || this.source === C.spirit && this.sourceEffect === 1 && code !== C.spirit ? 4 : this.position(c);
        if (options.some(x => ![1, 2, 4, 8].includes(x.value))) return this.fail('invalid position mask');
        const value = [desired, desired === 1 ? 4 : 1, 8, 2].find(n => options.some(x => x.value === n));
        if (value === undefined) return this.fail('no legal battle position');
        return this.emit({ value }, 'choose a legal battle position', code);
      }
      case 21: case 25: {
        if (!p.cards?.length || p.cards.length > 64) return this.fail('invalid native sort group');
        const cards = p.cards.map(c => this.detail(c));
        const score = (c: Card) => p.opcode === 25 ? this.searchValue(c) :
          c.code === C.azure ? 30 : c.code === C.sage || c.code === C.legend ? 20 : c.code === C.spiritWhite ? 5 : 10;
        return this.emit({ indices: sortBy(cards, score).map(x => x.index) }, 'order all offered native slots');
      }
      case 22: {
        if (!p.cards?.length || p.cards.length > 32 || !integer(p.count) || !integer(p.counterType) ||
            !p.count || p.cards.some(c => !integer(c.available))) return this.fail('invalid native counter request');
        let rest = p.count;
        const counts = p.cards.map(() => 0);
        for (const { item, index } of sortBy(p.cards.map(c => this.detail(c)), c => this.expend(c))) {
          counts[index] = Math.min(rest, item.available!);
          rest -= counts[index];
        }
        if (rest) return this.fail('not enough offered counters');
        return this.emit({ counts }, 'allocate the requested native counters');
      }
      case 23: return this.sum();
      case 132: {
        const value = this.options().find(x => x.value === 2)?.value;
        if (value === undefined) return this.fail('invalid rock-paper-scissors choices');
        return this.emit({ value }, 'choose scissors');
      }
      case 140: case 141: {
        const options = this.options(), count = p.count, stat = p.opcode === 140 ? race : attribute;
        if (!integer(count) || !count || count > options.length ||
            options.some(x => x.value <= 0 || x.value > 0x80000000 || (x.value & (x.value - 1)) !== 0))
          return this.fail('invalid declaration flags');
        const score = (x: Choice) => this.foes.filter(c => stat(c) === x.value).length * 2 -
          this.field.filter(c => stat(c) === x.value).length;
        return this.emit({ indices: sortBy(options, score).slice(0, count).map(x => x.index) }, 'declare legal public-board flags');
      }
      case 142: return this.announcement();
      case 143: {
        const best = sortBy(this.options(), x => this.foes.filter(c => level(c) === Number(x.label)).length)[0];
        return this.emit({ value: best.item.value }, 'declare an offered number');
      }
      default: return this.fail('unsupported native prompt');
    }
  }
}
