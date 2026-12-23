import { artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import { isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import { HORUS, HORUS_BODIES, horusActivation, horusSelection, horusSummon } from './SharedHorusEngine.ts';
import { hasLinkSummonZone, planLinkMaterials, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import {
  assessPublicEffect, PublicConfirmedSelection, publicActivationNegationProtected, publicEffectClearsBackrow,
  publicEffectClearsBoard, publicEffectNegatesFaceupBoard, publicEffectOnlyNegatesFieldTargets,
  publicEffectSpecialSummons, publicEffectThreatensFieldTarget, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, sharedCounterRegistry, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicDoubleAttackWindow, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRemovalWindowValue, publicRequiredAttack,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  boardSpellScore, calledEffectTarget, calledRevivalTarget, controlTrapScore, drawInterruptionCounterTarget,
  DRAW_HAND_TRAPS, drawHandTrapScore, expandFieldFirstSelection, isDrawTax, reserveInterruptionValue, standardHandTrapScore,
  type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const GREN_MAJU = {
  gren: 36584821, boarder: 15397015, orochi: 71197066, eater: 63845230, ash: 14558127, maxx: 23434538,
  upstart: 70368879, feather: 18144506, duality: 98645731, desires: 35261759, demise: 59750328,
  scapegoat: 73915051, sheep: 73915052, macro: 30241314, fragrance: 58921041, judgment: 41420027,
  strike: 40605147, bribe: 77538567, imperm: 10045474, crackdown: 36975314, drowning: 47475363,
  duster: 23924608, nightmare: 69452756, waking: 10813327, falcon: 86221741,
  borreload: 31833038, borrelsword: 85289965, ningirsu: 30194529, unicorn: 38342335,
  phoenix: 2857636, electrumite: 24094258, cerberus: 75452921, halq: 50588353,
  missus: 3987233, kagari: 63288573, linkuriboh: 41999284, spider: 98978921,
  raiOh: 71564252, reaper: 62015408, jet: 9742784, moon: 19508728, evenly: 15693423,
  tcboo: 24207889, order: 61740673, sword: 61936647, reboot: 23002292, warning: 84749824,
  droll: 94145021, extravagance: 49238328, shifter: 91800273, fissure: 81674782, dyna: 42009836,
  ...HORUS, tradeIn: 38120068, gameciel: 55063751, jizukiru: 63941210, storm: 14532163, called: 24224830,
  harbinger: 63767246, dingirsu: 93854893, zeus: 90448279, typhon: 93039339, sp: 29301450, accesscode: 86066372,
} as const;

const C = GREN_MAJU;
const CREATURE_SWAP = 31036355, LOVING_DEFENDER = 47172959, GOZEN = 53334471, RIVALRY = 90846359;
const DECK = 1, HAND = 2, MONSTER = 4, SPELL = 8, GRAVE = 16, BANISHED = 32, EXTRA = 64;
const OVERLAY = 128, XYZ_TYPE = 0x800000, EXTRA_TYPE = 0x4802040;
const DRAW = 1, STANDBY = 2, MAIN1 = 4, DAMAGE = 32, DAMAGE_CALC = 64, MAIN2 = 256, END = 512;
const SPELL_CARD = 2, TRAP_CARD = 4, EFFECT = 0x20, TOKEN = 0x4000;
const CONTINUOUS = 0x20000, EQUIP = 0x40000, FIELD = 0x80000, PENDULUM = 0x1000000;
const summonTypes = [0x40, 0x80, 0x2000, 0x800000, PENDULUM, 0x4000000];
const HINT = {
  release: 500, discard: 501, destroy: 502, remove: 503, grave: 504, hand: 506, deck: 507, summon: 509,
  set: 510, xyz: 513, faceup: 514, equip: 518, detach: 519, control: 520, toField: 527, position: 528,
  link: 533, attackTarget: 549, target: 551, negate: 573, returnHand: 505, fieldFirst: 575,
};
const drawSpells = new Set<number>([C.upstart, C.duality, C.desires, C.demise, C.extravagance, C.tradeIn]);
const knownSpells = new Set<number>([...drawSpells, C.feather, C.scapegoat, C.moon, C.fissure, C.sarcophagus, C.storm, C.called]);
const judgmentBackrow = new Set<number>([C.desires, C.demise, C.scapegoat, C.feather, C.evenly, C.storm, C.extravagance]);
const strikeSummons = new Set<number>([C.eater, C.orochi, C.borreload, C.borrelsword]);
const unaffectedTowers = new Set<number>([C.falcon, 54082269, 11738489]);
const floodgates = new Set<number>([C.macro, C.fragrance, C.order, C.tcboo]);
const traps = new Set<number>([
  ...floodgates, C.judgment, C.strike, C.warning, C.bribe, C.imperm, C.crackdown, C.drowning, C.duster,
  C.nightmare, C.waking, C.evenly, C.sword, C.reboot,
]);
const xyzBosses = new Set<number>([C.harbinger, C.dingirsu, C.zeus, C.typhon]);
const bosses = new Set<number>([C.falcon, C.borreload, C.borrelsword, C.accesscode, ...xyzBosses]);
const protectedCards = new Set<number>([...bosses, C.boarder, C.gren, C.waking, C.dyna, C.sarcophagus, ...floodgates]);
const protectedEffects = new Set<number>([C.desires, C.demise, C.waking, C.orochi, C.scapegoat, C.imsety, C.extravagance]);
const mandatoryEffects = new Set<number>([
  C.waking, C.moon, C.ningirsu, C.borreload, C.crackdown, C.demise, C.falcon, C.sword, C.order, C.dyna,
]);
const normalBodies = new Set<number>([C.boarder, C.gren, C.raiOh, C.dyna]);
const kaijus = new Set<number>([C.gameciel, C.jizukiru]);
const printedAttack: Readonly<Record<number, number>> = {
  [C.boarder]: 2000, [C.raiOh]: 1900, [C.orochi]: 2450, [C.falcon]: 3500,
  [C.borreload]: 3000, [C.borrelsword]: 3000, [C.ningirsu]: 2500, [C.unicorn]: 2200,
  [C.phoenix]: 1900, [C.cerberus]: 1600, [C.missus]: 1400, [C.linkuriboh]: 300, [C.spider]: 1000,
  [C.dyna]: 1200, [C.imsety]: 3000, [C.hapi]: 2400, [C.qebeh]: 2500, [C.gameciel]: 2200, [C.jizukiru]: 3300,
  [C.harbinger]: 3000, [C.dingirsu]: 2600, [C.zeus]: 3000, [C.typhon]: 2900, [C.sp]: 1600, [C.accesscode]: 2300,
};
const linkMarkers: Readonly<Record<number, number>> = {
  [C.linkuriboh]: 2, [C.spider]: 2, [C.missus]: 5, [C.cerberus]: 136, [C.phoenix]: 160,
  [C.unicorn]: 42, [C.ningirsu]: 168, [C.borreload]: 45, [C.borrelsword]: 139, [C.halq]: 5,
  [C.sp]: 40, [C.accesscode]: 170,
};
type Card = UtilityCard & {
  description?: number; level?: number; link?: number; linkMarker?: number; overlays?: number[];
  forced?: boolean; direct?: boolean; available?: number; baseAttack?: number; tribute?: number; parameter?: number;
  summonType?: number; specialSummoned?: boolean;
  equipped?: boolean; equipTarget?: PublicTarget | null; equippedTo?: PublicTarget | null;
};
type Address = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; code?: number; card?: Card & { sequence: number };
  hint?: number | string; choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  min?: number; max?: number; count?: number; target?: number; mode?: number; finishable?: boolean; forced?: boolean; cancelable?: boolean;
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[];
  counts?: Record<number, number>[]; prompt?: Prompt;
};
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Trace = Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number };

const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const attacks = (c: Card) => Boolean((c.position ?? 1) & 1);
const disabled = (c: Card) => Boolean((c.status ?? 0) & 1);
const isSheep = (c: Card) => c.code === C.sheep;
const isToken = (c: Card) => isSheep(c) || Boolean((c.type ?? 0) & TOKEN);
const isLevelOne = (c: Card) => c.code !== C.eater && c.code !== C.linkuriboh &&
  (c.level === 1 || c.level === undefined && isSheep(c));
const effectMonster = (c: Card) => !isToken(c) && Boolean((c.type ?? EFFECT) & EFFECT);
const isXyz = (c: Card) => Boolean((c.type ?? 0) & XYZ_TYPE) || xyzBosses.has(c.code) || c.code === C.falcon;
const levelEight = (c: Card) => c.level === 8 ||
  c.level === undefined && (HORUS_BODIES.has(c.code) || c.code === C.orochi || c.code === C.gameciel);
const spellCard = (c: Card) => knownSpells.has(c.code) || Boolean((c.type ?? 0) & SPELL_CARD);
const trapCard = (c: Card) => traps.has(c.code) || Boolean((c.type ?? 0) & TRAP_CARD);
const inBattle = (phase: number) => phase >= 8 && phase <= 128;
const slot = (c: Address) => `${c.controller}:${c.location}:${c.sequence}`;
const sameSlot = (a: Address, b: Address) => slot(a) === slot(b);
const effectIndex = (code: number, description?: number) =>
  description !== undefined && Math.floor(description / 16) === code ? description % 16 : -1;
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

const linkRules: Readonly<Record<number, LinkMaterialRule>> = {
  [C.linkuriboh]: { rating: 1, min: 1, eligible: isLevelOne },
  [C.spider]: { rating: 1, min: 1, eligible: c => isSheep(c) || Boolean((c.type ?? 0) & 0x10) },
  [C.missus]: { rating: 2, min: 2, max: 2, eligible: c => isSheep(c) || c.attribute === 1 },
  [C.phoenix]: { rating: 2, min: 2, differentNames: true },
  [C.cerberus]: { rating: 2, min: 2, differentNames: true },
  [C.unicorn]: { rating: 3, min: 2, differentNames: true },
  [C.ningirsu]: { rating: 3, min: 2, eligible: c => (c.link ?? 0) > 0 },
  [C.borreload]: { rating: 4, min: 3, eligible: effectMonster },
  [C.borrelsword]: { rating: 4, min: 3, eligible: effectMonster },
  [C.sp]: { rating: 2, min: 2, max: 2, eligible: effectMonster },
  [C.accesscode]: { rating: 4, min: 2, eligible: effectMonster },
};

export class GrenMajuPilot {
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly trace: Trace[] = [];
  private readonly confirmed = new PublicConfirmedSelection();
  private readonly chains = new Map<number, PublicEffect>();
  private readonly used = new Set<string>();
  private readonly enemyUsed = new Set<string>();
  private readonly boarderUses = new Map<string, number>();
  private readonly setTurns = new Map<string, number>();
  private readonly attackCounts = new Map<string, number>();
  private readonly eaterUsed = new Set<string>();
  private readonly captured = new Set<string>();
  private readonly doubleAttack = new Set<string>();
  private readonly enemyExtraArrivals = new Map<string, number>();
  private readonly pendingEnemyExtra = new Set<string>();
  private enemyExtraThisTurn = 0;
  private enemyExtraPreviousTurn = 0;
  private cursor = 0;
  private hint = 0;
  private hintCard?: number;
  private turn = 0;
  private resolving?: number;
  private active?: Card;
  private summon?: Card;
  private materials: Card[] = [];
  private pending?: Card;
  private pendingSpecial = false;
  private specialSummoned = false;
  private normalSummoned = false;
  private duality = false;
  private demise = false;
  private noDamage = false;
  private goats = false;
  private drawLocked = false;
  private readonly enemyTaxes = new Map<number, number>();
  private readonly impermColumns = new Set<number>();
  private readonly pendingImperm = new Map<number, number>();
  private readonly equips = new Map<string, PublicTarget>();
  private readonly specialSlots = new Set<string>();
  private readonly summonOrigins = new Map<string, number>();
  private readonly ownSummonBatch = new Set<string>();
  private readonly accessAttributes = new Set<number>();
  private accessCost?: Card;
  private drawCostPaid = 0;
  private ownTax = false;

  private tax(sources: number[], normal = false) {
    if (this.drawLocked) return 0;
    const count = (id: number) => this.enemyTaxes.get(id) ?? 0;
    return (normal ? 0 : count(C.maxx)) +
      (sources.includes(HAND) ? count(DRAW_HAND_TRAPS.purulia) : 0) +
      (!normal && sources.some(x => x === EXTRA || x === DECK) ? count(DRAW_HAND_TRAPS.fuwalos) : 0) +
      (!normal && sources.some(x => x === GRAVE || x === BANISHED) ? count(DRAW_HAND_TRAPS.nyalus) : 0);
  }
  private noBattle = false;
  private main1Started = false;
  private extravagance = false;
  private directAttackLocked = false;
  private typhonLock = false;
  private shifterUntil = 0;
  private xyzBattled = false;
  private xyzInBattle = false;
  private battle?: { attacker: Address; defender?: Address };
  private moonTarget?: Address;
  private hapiTargets: Card[] = [];
  private damageStep = false;

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(Number.isInteger)))
      throw new Error('Expected main and extra deck arrays of card IDs');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'grenmaju', stage: 'development', trace: this.trace };
  }

  private resetTurn(consecutive = true) {
    this.used.clear();
    this.enemyUsed.clear();
    this.boarderUses.clear();
    this.attackCounts.clear();
    this.eaterUsed.clear();
    this.doubleAttack.clear();
    this.enemyExtraPreviousTurn = consecutive ? this.enemyExtraThisTurn : 0;
    this.enemyExtraThisTurn = 0;
    this.pendingEnemyExtra.clear();
    this.enemyExtraArrivals.clear();
    this.enemyTaxes.clear();
    this.impermColumns.clear();
    this.pendingImperm.clear();
    this.summonOrigins.clear();
    this.ownSummonBatch.clear();
    this.accessAttributes.clear();
    this.accessCost = undefined;
    this.drawCostPaid = 0;
    this.specialSummoned = this.normalSummoned = this.duality = this.demise = this.noDamage = this.goats =
      this.drawLocked = this.ownTax = this.noBattle = this.pendingSpecial = this.damageStep = false;
    this.main1Started = this.extravagance = this.directAttackLocked = this.typhonLock = this.xyzBattled = this.xyzInBattle = false;
    this.pending = this.battle = this.summon = undefined;
    this.materials = [];
  }

  private observe(messages: readonly Message[], state: State) {
    if (messages.length < this.cursor) throw new Error('Gren Maju duel message history regressed');
    const events = messages.slice(this.cursor);
    const newTurns = events.filter(e => e.opcode === 40).length;
    if (state.turn !== this.turn && !newTurns) this.resetTurn(state.turn === this.turn + 1);
    let eventTurn = state.turn - newTurns;
    let eventPlayer = newTurns ? state.turnPlayer ^ (newTurns & 1) : state.turnPlayer;
    let eventPhase = newTurns ? 0 : state.phase;
    this.turn = state.turn;
    for (const event of events) {
      const bytes = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (bytes[0] !== event.opcode) throw new Error(`Gren Maju invalid event ${event.opcode} at ${event.index ?? '?'}`);
      const view = new DataView(bytes.buffer);
      const address = (offset: number): PublicTarget => ({
        controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2],
      });
      const code = () => view.getUint32(1, true) & 0x7fffffff;
      this.confirmed.observe(event.opcode, bytes);
      switch (event.opcode) {
        case 1: throw new Error(`Gren Maju native RETRY at ${event.index ?? '?'} turn ${state.turn} phase ${state.phase}`);
        case 2:
          if (bytes.length >= 7 && bytes[1] === 3) this.hint = view.getUint32(3, true);
          if (bytes.length >= 7 && bytes[1] === 10) this.hintCard = view.getUint32(3, true);
          if (bytes.length === 7 && bytes[1] === 11 && this.resolving !== undefined) {
            const link = this.chains.get(this.resolving);
            if (link?.owner === 1 && link.card === C.imperm && link.location === SPELL &&
                link.sequence !== undefined && link.sequence < 5 &&
                view.getUint32(3, true) === 1 << (8 + link.sequence))
              this.pendingImperm.set(this.resolving, 4 - link.sequence);
          }
          break;
        case 40:
          this.resetTurn();
          eventTurn++;
          eventPlayer = bytes[1];
          eventPhase = 0;
          break;
        case 41:
          this.hintCard = this.active = this.pending = this.summon = undefined;
          this.materials = [];
          if (bytes.length >= 3) eventPhase = view.getUint16(1, true);
          if (!inBattle(eventPhase)) {
            this.battle = undefined;
            this.damageStep = this.xyzInBattle = false;
          }
          break;
        case 50: {
          if (bytes.length !== 17) break;
          const from = address(5), to = address(9);
          if (!sameSlot(from, to)) {
            this.enemyExtraArrivals.delete(slot(from));
            this.summonOrigins.delete(slot(from));
            if (this.specialSlots.delete(slot(from)) && to.location === MONSTER) this.specialSlots.add(slot(to));
            if (to.controller === 0 && to.location === MONSTER && from.location !== MONSTER)
              this.summonOrigins.set(slot(to), from.location);
            if (to.location === BANISHED && this.accessCost && sameSlot(this.accessCost, from) && this.accessCost.code === code()) {
              if (this.accessCost.attribute) this.accessAttributes.add(this.accessCost.attribute);
              this.accessCost = undefined;
            }
            this.pendingEnemyExtra.delete(slot(from));
            if (this.pending && sameSlot(this.pending, from) && to.location !== MONSTER) {
              this.pending = this.summon = undefined;
              this.materials = [];
              this.pendingSpecial = false;
            }
            if (from.location === EXTRA && to.location === MONSTER && to.controller === 1)
              this.enemyExtraArrivals.set(slot(to), code());
            const wasCaptured = this.captured.delete(slot(from));
            this.attackCounts.delete(slot(from));
            this.eaterUsed.delete(slot(from));
            this.doubleAttack.delete(slot(from));
            this.setTurns.delete(slot(from));
            if (from.location === MONSTER) this.clearBoarderUses(from);
            if (to.location === MONSTER) this.clearBoarderUses(to);
            const capture = [...this.chains.values()].some(e => e.owner === 0 && e.card === C.crackdown && !e.disabled &&
              e.targets?.some(t => sameSlot(t, from)));
            if (to.location === MONSTER && to.controller === 0 && (wasCaptured || capture))
              this.captured.add(slot(to));
            if (this.moonTarget && sameSlot(this.moonTarget, from)) this.moonTarget = undefined;
            this.equips.delete(slot(from));
            for (const [eqKey, target] of this.equips) if (sameSlot(target, from)) this.equips.delete(eqKey);
          }
          if (to.controller === 0 && to.location === SPELL && (bytes[12] & 10)) this.setTurns.set(slot(to), state.turn);
          if (to.controller === 0 && to.location === MONSTER && (bytes[12] & 10) && (view.getUint32(13, true) & 0x1000000))
            this.normalSummoned = true;
          break;
        }
        case 53:
          if (bytes.length === 10 && bytes[6] === SPELL && (bytes[9] & 5)) this.setTurns.delete(slot(address(5)));
          if (bytes.length === 10 && bytes[6] === MONSTER && (bytes[9] & 10)) this.clearBoarderUses(address(5));
          break;
        case 54:
          if (bytes.length === 9 && bytes[5] === 0 && bytes[6] === SPELL) this.setTurns.set(slot(address(5)), state.turn);
          break;
        case 60: case 62: case 64:
          if (bytes.length < 9) break;
          this.pending = { ...address(5), code: code(), position: bytes[8] };
          this.pendingSpecial = event.opcode === 62;
          if (this.pendingSpecial) {
            this.specialSlots.add(slot(this.pending));
            if (this.pending.controller === 0) this.ownSummonBatch.add(slot(this.pending));
          } else if (event.opcode === 60) {
            this.specialSlots.delete(slot(this.pending));
            if (this.pending.controller === 0) {
              this.drawCostPaid += this.tax([HAND], true);
              this.normalSummoned = true;
            }
          }
          if (this.pendingSpecial && this.pending.controller === 1 && this.enemyExtraArrivals.get(slot(this.pending)) === code()) {
            this.pendingEnemyExtra.add(slot(this.pending));
            this.enemyExtraArrivals.delete(slot(this.pending));
          }
          if (bytes[5] === 0 && eventPlayer === 0 && eventPhase === MAIN1) this.main1Started = true;
          break;
        case 61: case 63: case 65:
          if (event.opcode === 63) {
            if (this.ownSummonBatch.size) this.drawCostPaid += this.tax(
              [...this.ownSummonBatch].map(key => this.summonOrigins.get(key) ?? 0));
            for (const key of this.ownSummonBatch) this.summonOrigins.delete(key);
            this.ownSummonBatch.clear();
            this.enemyExtraThisTurn += this.pendingEnemyExtra.size;
            this.pendingEnemyExtra.clear();
            if (this.pending?.controller === 0) {
              this.specialSummoned = true;
              if (this.pending.code === C.typhon && this.summon?.code === C.typhon && this.materials.length !== 2)
                this.typhonLock = true;
            }
          }
          this.pending = this.summon = undefined;
          this.materials = [];
          this.pendingSpecial = false;
          break;
        case 70: {
          if (bytes.length !== 17) break;
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7];
          const description = view.getUint32(12, true), effect = Math.max(0, effectIndex(card, description));
          this.chains.set(bytes[16], { key: String(bytes[16]), card, owner, location, sequence, description, effect });
          if (owner === 1 && card === C.imperm && location === SPELL && sequence < 5 && (bytes[8] & 10))
            this.pendingImperm.set(bytes[16], 4 - sequence);
          const uses = owner === 0 ? this.used : this.enemyUsed;
          uses.add(`${card}:${effect}:${location}`);
          if (owner === 0 && eventPlayer === 0 && eventPhase === MAIN1) this.main1Started = true;
          if (location === SPELL && owner === 0) {
            this.duality ||= card === C.duality;
            this.demise ||= card === C.demise;
            this.goats ||= card === C.scapegoat;
            this.noBattle ||= card === C.duster && state.turnPlayer === 0;
          }
          if (location === MONSTER && card === C.eater) this.eaterUsed.add(slot({ controller: owner, location, sequence }));
          const knownType = state.cards.find(c => c.code === card && c.controller === owner)?.type;
          const monsterEffect = [MONSTER, GRAVE, BANISHED, HAND, EXTRA].includes(location) &&
            Boolean((knownType ?? (location === GRAVE && (traps.has(card) || knownSpells.has(card)) ? 0 : 1)) & 1);
          if (monsterEffect) {
            for (const boarder of state.cards.filter(c => c.code === C.boarder && c.location === MONSTER && face(c))) {
              const key = `${slot(boarder)}:${owner}`;
              this.boarderUses.set(key, (this.boarderUses.get(key) ?? 0) + 1);
            }
          }
          break;
        }
        case 72: this.resolving = bytes[1]; break;
        case 75: case 76: {
          const chain = this.chains.get(bytes[1]);
          if (chain) chain.disabled = true;
          // Activation negation removes the oath; effect negation leaves it in place.
          if (event.opcode === 75 && chain?.owner === 0) {
            if (chain.card === C.duality) this.duality = false;
            if (chain.card === C.demise) this.demise = false;
            if (chain.card === C.scapegoat) this.goats = false;
            if (chain.card === C.duster) this.noBattle = false;
          }
          break;
        }
        case 73: {
          const chain = this.chains.get(bytes[1]);
          this.resolving = undefined;
          if (!chain) break;
          chain.resolved = true;
          if (chain.disabled) break;
          if (chain.card === C.droll) this.drawLocked = true;
          if (chain.card === C.shifter) this.shifterUntil = eventTurn + 1;
          if (chain.card === C.extravagance && chain.owner === 0) this.extravagance = true;
          if (chain.card === C.sp && chain.owner === 0 && chain.effect === 0) this.directAttackLocked = true;
          if (isDrawTax(chain.card)) {
            if (chain.owner === 1) this.enemyTaxes.set(chain.card, (this.enemyTaxes.get(chain.card) ?? 0) + 1);
            else this.ownTax = true;
          }
          const column = this.pendingImperm.get(bytes[1]);
          if (column !== undefined) this.impermColumns.add(column);
          if (chain.card === C.demise && chain.owner === 0) this.noDamage = true;
          if (chain.card === C.borrelsword && chain.owner === 0 && chain.effect === 0)
            this.doubleAttack.add(slot({ controller: 0, location: MONSTER, sequence: chain.sequence }));
          break;
        }
        case 74:
          this.chains.clear();
          this.pendingImperm.clear();
          this.accessCost = undefined;
          this.resolving = this.active = this.hintCard = undefined;
          this.hapiTargets = [];
          break;
        case 83: {
          const top = [...this.chains.values()].at(-1);
          if (this.resolving !== undefined || !top) break;
          const targets = top.targets ? [...top.targets] : [];
          for (let i = 2; i + 3 < bytes.length; i += 4) {
            const next = address(i);
            if (!targets.some(t => sameSlot(t, next))) targets.push(next);
          }
          top.targets = targets;
          break;
        }
        case 93:
          if (bytes.length >= 9) this.equips.set(slot(address(1)), address(5));
          break;
        case 95:
          if (bytes.length >= 5) this.equips.delete(slot(address(1)));
          break;
        case 110:
          if (bytes.length === 9) {
            this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
            this.xyzInBattle = state.cards.some(c => isXyz(c) &&
              (sameSlot(this.battle!.attacker, c) || this.battle!.defender && sameSlot(this.battle!.defender, c)));
            const key = slot(this.battle.attacker);
            this.attackCounts.set(key, (this.attackCounts.get(key) ?? 0) + 1);
          }
          break;
        case 113: this.damageStep = true; break;
        case 111: this.xyzBattled ||= this.xyzInBattle; break;
        case 112: case 114:
          if (event.opcode === 114) this.xyzBattled ||= this.xyzInBattle;
          this.battle = undefined;
          this.damageStep = this.xyzInBattle = false;
          break;
        // Native prompts arrive through State. These other messages do not change policy memory.
        case 3: case 5:
        case 10: case 11: case 12: case 13: case 14: case 15: case 16:
        case 18: case 19: case 20: case 21: case 22: case 23: case 24: case 25: case 26:
        case 30: case 31: case 32: case 33: case 34: case 35: case 36: case 37: case 38: case 39: case 42:
        case 55: case 56: case 71: case 80: case 81:
        case 90: case 91: case 92: case 94: case 96: case 97:
        case 100: case 101: case 102: case 120: case 130: case 131: case 132: case 133:
        case 140: case 141: case 142: case 143: case 160: case 162: case 163: case 164: case 165: case 170:
          break;
        default:
          throw new Error(`Gren Maju turn ${state.turn} phase ${state.phase}: unsupported event opcode ${event.opcode} at ${event.index ?? '?'}`);
      }
    }
    this.cursor = messages.length;
  }

  private clearBoarderUses(c: Address) {
    for (const player of [0, 1]) this.boarderUses.delete(`${slot(c)}:${player}`);
  }

  answer(state: State, messages: readonly Message[]): Decision {
    state = artworkView(state);
    this.observe(artworkMessages(messages), state);
    const p = state.prompt;
    if (!p || p.retry || p.player !== undefined && p.player !== 0)
      throw new Error(`Gren Maju turn ${state.turn} phase ${state.phase}: expected a current non-retry player-zero prompt`);

    const { cards, turn, phase, lp: [lp, enemyLp] } = state;
    const own = cards.filter(c => c.controller === 0);
    const hand = own.filter(c => c.location === HAND);
    const extra = own.filter(c => c.location === EXTRA);
    const monsters = own.filter(c => c.location === MONSTER);
    const spells = own.filter(c => c.location === SPELL);
    const enemies = cards.filter(c => c.controller === 1 && c.location === MONSTER);
    const backrow = cards.filter(c => c.controller === 1 && c.location === SPELL);
    const enemyField = [...enemies, ...backrow];
    const board = [...monsters, ...enemies].map(c => ({ ...c, linkMarker: c.linkMarker ?? linkMarkers[c.code] }));
    const field = monsters.filter(face);
    const ours = state.turnPlayer === 0;
    const main = phase === MAIN1 || phase === MAIN2;
    const battleAvailable = ours && turn > 1 && !this.noBattle && (phase === MAIN1 || inBattle(phase));
    const inDamage = this.damageStep || phase === DAMAGE || phase === DAMAGE_CALC;
    const specialAllowed = !this.duality && !this.demise && !this.goats && !this.typhonLock &&
      !board.some(c => c.code === C.dyna && face(c) && !disabled(c));
    const backrowUsed = spells.filter(c => (c.sequence ?? 0) < 5).length;
    const deckCount = state.counts?.[0]?.[DECK] ?? own.filter(c => c.location === DECK).length;
    const banishedCount = (player: number) => state.counts?.[player]?.[BANISHED] ??
      cards.filter(c => c.controller === player && c.location === BANISHED).length;
    const banished = banishedCount(0);
    const hiddenBanished = banished + banishedCount(1) - cards.filter(c => c.location === BANISHED && face(c)).length;
    const extraCount = state.counts?.[0]?.[EXTRA] ?? extra.length;
    const handCount = state.counts?.[0]?.[HAND] ?? hand.length;
    const freeZones = 5 - monsters.filter(c => (c.sequence ?? 0) < 5).length;
    const chains = [...this.chains.values()].filter(e => !e.resolved && !e.disabled);
    const top = chains.at(-1);
    const opposing = top?.owner === 1 ? top : undefined;
    const lastEnemyEffect = chains.findLast(e => e.owner === 1);
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const hint = typeof p.hint === 'number' ? p.hint : this.hint;
    const promptCode = p.opcode === 12 ? resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card }) : undefined;
    const source = promptCode ?? p.card?.code ??
      (hint === HINT.toField && this.hintCard === C.sp ? C.sp : undefined) ??
      resolving?.card ?? (top?.owner === 0 ? top.card : undefined) ??
      this.active?.code ?? this.hintCard;
    const sourceEffect = resolving?.effect ?? (top?.card === source ? top?.effect : undefined) ??
      effectIndex(source ?? 0, this.active?.description);
    const cardsWithEquips = cards.map(c => {
      const equippedTo = c.equippedTo ?? c.equipTarget ?? this.equips.get(slot(c));
      return equippedTo ? { ...c, equippedTo } : c;
    });
    const frame: UtilityFrame = {
      ...state, cards: cardsWithEquips, chains, used: this.used, enemyUsed: this.enemyUsed, plannedSpecialSummons: specialAllowed,
    };
    const fail = (why: string): never => {
      throw new Error(`Gren Maju turn ${turn} phase ${phase} opcode ${p.opcode} hint ${hint} source ${source ?? '-'}: ${why}`);
    };
    const emit = (answer: Answer, reason: string, card?: number): Decision => {
      this.trace.push({ turn, phase, opcode: p.opcode, hint, source, card, answer, reason });
      return { answer, reason };
    };
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), cards);
    const at = (address?: Address) => address && cards.find(c => sameSlot(c, address));
    const has = (id: number, group: readonly Card[]) => group.some(c => c.code === id);
    const live = (id: number, group: readonly Card[]) => group.some(c => c.code === id && face(c) && !disabled(c));
    const allBackrow = [...spells, ...backrow];
    const ownGrave = own.filter(c => c.location === GRAVE);
    const graveCount = state.counts?.[0]?.[GRAVE] ?? ownGrave.length;
    const horusBuild = this.deck.main.some(id => HORUS_BODIES.has(id) || id === C.sarcophagus) ||
      own.some(c => HORUS_BODIES.has(c.code) || c.code === C.sarcophagus);
    const fullRedirect = this.shifterUntil >= turn || live(C.macro, allBackrow);
    const graveAvailable = !fullRedirect && !live(C.fissure, allBackrow);
    const drawProhibited = this.drawLocked || this.extravagance;
    const used = (c: Card, index = 0) => this.used.has(`${c.code}:${index}:${c.location}`);
    const enabled = (c: Card) => !disabled(c) && !this.captured.has(slot(c));
    const attack = (c: Card) => Math.max(0, c.attack !== undefined && c.attack >= 0 && c.location === MONSTER ? c.attack :
      c.code === C.gren ? disabled(c) ? 0 : banishedCount(c.controller) * 400 :
      c.code === C.eater ? disabled(c) ? 0 : hiddenBanished * 100 : c.attack ?? printedAttack[c.code] ?? 0);
    const power = (c: Card) => attacks(c) ? attack(c) : Math.max(0, c.defense ?? (face(c) ? 0 : 1900));
    const attacker = at(this.battle?.attacker);
    const defender = at(this.battle?.defender);
    const directThreat = !ours && inBattle(phase) && !inDamage && attacker?.controller === 1 && !this.battle?.defender;
    const enemyAttacking = !ours && inBattle(phase) && !inDamage && attacker?.controller === 1 ? attacker : undefined;
    const enemyAttackers = enemies.filter(c => face(c) && attacks(c) &&
      ((this.attackCounts.get(slot(c)) ?? 0) === 0 || attacker && sameSlot(attacker, c)));
    const pressure = enemyAttackers.reduce((total, c) => total + attack(c), 0);
    const targeted = (c: Card) => chains.some(e => e.owner === 1 && e.targets?.some(t => sameSlot(c, t)));
    const threatenedBackrow = (c: Card) => targeted(c) || Boolean(opposing && publicEffectClearsBackrow(opposing));
    const ownFieldValue = (c: Card) => {
      if (c.location === SPELL) return c.code === C.waking && !face(c) ? 180 :
        floodgates.has(c.code) && face(c) ? 170 : c.code === C.crackdown && face(c) ? 160 : 70;
      if (isToken(c)) return 5;
      if (bosses.has(c.code)) return 260;
      if (c.code === C.boarder && enabled(c)) return 200;
      if (c.code === C.gren) return 90 + attack(c) / 25;
      if (c.code === C.eater) return 115;
      return 25 + attack(c) / 25;
    };
    const unaffected = (c: Card) => face(c) && !disabled(c) && (unaffectedTowers.has(c.code) ||
      c.code === 83827392 && (c.overlays?.length ?? 0) >= 5);
    const removal = (c: Card, mode: RemovalMode, targeted = true) =>
      unaffected(c) ? -1 : publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode, targeted });
    const boarders = board.filter(c => c.code === C.boarder && face(c) && !disabled(c));
    const represented = summonTypes.filter(type => board.some(c => face(c) &&
      (Boolean((c.type ?? 0) & type) || type === 0x4000000 && Boolean(c.link ?? linkRules[c.code]) ||
        type === 0x800000 && c.code === C.falcon))).length;
    const monsterAllowed = (player: number, negate?: Card) => boarders.every(c =>
      (negate && sameSlot(c, negate)) || (this.boarderUses.get(`${slot(c)}:${player}`) ?? 0) < represented);
    const liveEater = (c: Card) => c.code === C.eater && face(c) && enabled(c) &&
      monsterAllowed(c.controller) && !this.eaterUsed.has(slot(c));
    const attackReady = (c: Card) => attacks(c) && !this.captured.has(slot(c)) &&
      (this.attackCounts.get(slot(c)) ?? 0) < (this.doubleAttack.has(slot(c)) ? 2 : 1);
    const safeDamage = (a: Card, b: Card) =>
      !(b.code === LOVING_DEFENDER && face(b) && !disabled(b)) &&
      publicBattleAttackValue({ ...a, attack: power(b) + 1 }, { ...b, attack: attack(b) }, frame) > 0;
    const damage = (a: Card, b?: Card) => this.noDamage ? 0 : b ?
      attacks(b) && safeDamage(a, b) ? Math.max(0, attack(a) - attack(b)) : 0 : this.directAttackLocked ? 0 : attack(a);
    const battleScore = (a: Card, b: Card) => publicBattleAttackValue({ ...a, attack: attack(a) },
      { ...b, attack: attack(b) }, frame);
    const winsBattle = (a: Card, b: Card) => attack(a) > power(b) && battleScore(a, b) > 0 &&
      (b.code !== C.borrelsword || disabled(b));
    const needsEaterEffect = (a: Card, b: Card) => !winsBattle(a, b) || liveEater(b) || !face(b) && b.defense === undefined;
    const eaterBanishValue = (c: Card) => {
      const value = removal(c, 'banish', false);
      if (value <= 0) return value;
      return value + power(c) / 35 + ([C.boarder, C.gren, C.eater, C.orochi].some(id => id === c.code) ? 45 : 0);
    };
    const usableCoffin = (s: Card) => s.code === C.sarcophagus && face(s) && enabled(s) &&
      !this.impermColumns.has(s.sequence ?? -1);
    const battleValue = (a: Card, b: Card) => {
      const coffin = sarcBattle(a, b);
      if (coffin > 0 && (!winsBattle(a, b) || liveEater(b))) return 1300 + coffin;
      if (a.code !== C.eater && liveEater(b)) return -3500 - ownFieldValue(a);
      if (attacks(a) && liveEater(a) && eaterBanishValue(b) > 0 && needsEaterEffect(a, b))
        return 1050 + eaterBanishValue(b);
      if (a.code === C.borreload && a.location === MONSTER && enabled(a) && monsterAllowed(0) &&
          stealValue(a, b) > 0 && !winsBattle(a, b)) return 820 + stealValue(a, b);
      if (!safeDamage(a, b)) return -3500 - ownFieldValue(a);
      if (damage(a, b) >= enemyLp) return 20000 + damage(a, b);
      if (winsBattle(a, b)) return battleScore(a, b) + damage(a, b) / 15;
      if (a.code === C.borrelsword && enabled(a) && monsterAllowed(0) && face(b) &&
          attack(a) + Math.floor(attack(b) / 2) > ((b.position ?? 1) & 12 ? power(b) : Math.ceil(attack(b) / 2)))
        return 450 + attack(b) / 25;
      if (equippedMoon(a) && a.code !== C.falcon && face(b)) return 490 + attack(b) / 25;
      return -100 - Math.max(0, power(b) - attack(a)) - ownFieldValue(a);
    };
    const equippedMoon = (c: Card) => spells.some(s => s.code === C.moon && face(s) && !disabled(s)) &&
      (this.moonTarget ? sameSlot(this.moonTarget, c) : field.length === 1 && sameSlot(field[0], c));
    const directValue = (c: Card) => damage(c) >= enemyLp ? 20000 + damage(c) : damage(c) > 0 ? 100 + damage(c) / 10 : -1;
    const attackValue = (c: Card) => Math.max(c.direct ? directValue(c) : -1, ...enemies.map(x => battleValue(c, x)));
    const openDamage = field.filter(attackReady).reduce((sum, c) => sum + damage(c) *
      ((this.doubleAttack.has(slot(c)) ? 2 : 1) - (this.attackCounts.get(slot(c)) ?? 0)), 0);
    const maxBattleDamage = (attackers: readonly Card[], defenders: readonly Card[], directLocked: boolean): number => {
      if (!battleAvailable || this.noDamage) return 0;
      const swings: Card[] = [];
      for (const a of attackers) {
        if (!attackReady(a)) continue;
        const rem = (this.doubleAttack.has(slot(a)) ? 2 : 1) - (this.attackCounts.get(slot(a)) ?? 0);
        for (let k = 0; k < rem; k++) swings.push(a);
      }
      if (!swings.length) return 0;
      const memo = new Map<number, number>();
      const dfs = (aMask: number, dMask: number): number => {
        if (!aMask) return 0;
        if (!dMask) {
          if (directLocked) return 0;
          let total = 0;
          for (let i = 0; i < swings.length; i++) if (aMask & (1 << i)) total += attack(swings[i]);
          return total;
        }
        const key = (aMask << 8) | dMask;
        const cached = memo.get(key);
        if (cached !== undefined) return cached;
        let best = 0;
        for (let i = 0; i < swings.length; i++) {
          if (!(aMask & (1 << i))) continue;
          const a = swings[i];
          for (let j = 0; j < defenders.length; j++) {
            if (!(dMask & (1 << j))) continue;
            const b = defenders[j];
            if (!winsBattle(a, b) || !safeDamage(a, b)) continue;
            best = Math.max(best, damage(a, b) + dfs(aMask ^ (1 << i), dMask ^ (1 << j)));
          }
        }
        memo.set(key, best);
        return best;
      };
      return dfs((1 << swings.length) - 1, (1 << defenders.length) - 1);
    };
    const winningAttack = battleAvailable && !enemies.length && openDamage >= enemyLp;
    const blockers = enemies.filter(e => !field.some(c => attackReady(c) && battleValue(c, e) > 0));
    const breakthrough = blockers.some(e => removal(e, 'banish', false) > 0);
    const eaterBlockers = enemies.filter(e => eaterBanishValue(e) > 0 && !field.some(c =>
      attackReady(c) && battleValue(c, e) > 0 && (c.code !== C.eater || !needsEaterEffect(c, e))));
    const eaterNeeded = eaterBlockers.length > field.filter(c => attackReady(c) && liveEater(c)).length;
    const grenFuel = [...hand, ...field].some(c => c.code === C.gren && enabled(c) &&
      (attack(c) < 2000 || enemies.some(e => attack(c) <= power(e) && attack(c) + 2000 > power(e)) ||
        !enemies.length && openDamage + (c.location === HAND ? damage(c) : 0) < enemyLp &&
        openDamage + (c.location === HAND ? damage(c) : 0) + 2000 >= enemyLp));
    const spellLocked = live(C.order, [...spells, ...backrow]);
    const fragrance = live(C.fragrance, [...spells, ...backrow]);
    const raiLock = live(C.raiOh, board);
    const ownSpells = hand.filter(spellCard);
    const usefulSpell = (c: Card) => c.code === C.feather ? backrow.length > 0 :
      c.code === C.desires ? deckCount > 12 && !this.demise : c.code !== C.duality || !this.specialSummoned;
    const canSet = (c: Card) => {
      if (backrowUsed >= (this.noDamage ? 5 : 4)) return false;
      if (this.noDamage) return spellCard(c) || trapCard(c);
      if (c.code === C.evenly && monsters.length + spells.length === 0 || c.code === C.imperm && !monsters.length && !spells.length)
        return false;
      if ((floodgates.has(c.code) || c.code === C.scapegoat || c.code === C.nightmare) && has(c.code, spells)) return false;
      return trapCard(c) || c.code === C.scapegoat || fragrance && spellCard(c);
    };
    const canOrochi = specialAllowed && freeZones > 0 && deckCount >= 11 && monsterAllowed(0) &&
      !has(C.orochi, monsters) && ![HAND, GRAVE].some(location =>
        this.used.has(`${C.orochi}:0:${location}`)) && !this.used.has(`${C.orochi}:1:${MONSTER}`);
    const eaterResources = specialAllowed && freeZones > 0 && extraCount >= 5;
    const canEater = eaterResources && monsterAllowed(0);
    const goatBodies = field.filter(isSheep).length;
    const hasLinkLine = goatBodies >= 2 && extra.some(c => linkRules[c.code]);
    const needSpecial = battleAvailable && !winningAttack &&
      (hasLinkLine || canEater && has(C.eater, hand) && (eaterNeeded || !enemies.length && !!monsters.length &&
        openDamage + (banished + 5) * 100 >= enemyLp ||
        !has(C.desires, hand) && grenFuel) ||
        canOrochi && has(C.orochi, [...hand, ...own.filter(c => c.location === GRAVE)]) &&
        (has(C.gren, hand) || has(C.gren, field) || !enemies.length ||
          blockers.some(c => power(c) < 2450)));
    const isSpecial = (c: Card) => c.specialSummoned ?? (this.specialSlots.has(slot(c)) ||
      Boolean((c.summonType ?? 0) & 0x40000000) || face(c) && ((c.type ?? 0) & EXTRA_TYPE) !== 0);
    const dynaFlipGain = () => enemies.filter(isSpecial).reduce((n, c) => n + Math.max(0, removal(c, 'destroy', false)), 0) -
      field.filter(isSpecial).reduce((n, c) => n + ownFieldValue(c), 0) -
      backrow.filter(c => face(c) && persistent(c) && !disabled(c)).length * 15;
    const normalScore = (c: Card) => {
      if (!ours || !main || this.goats || this.typhonLock || this.normalSummoned || !normalBodies.has(c.code)) return -1;
      if (c.code === C.gren) {
        if (battleAvailable && !enemies.length && damage(c) + openDamage >= enemyLp && damage(c) > 0) return 1230;
        if (battleAvailable && enemies.some(e => battleValue(c, e) > 0)) return 790 + attack(c) / 50;
        return banished >= 5 && !blockers.some(x => power(x) > attack(c)) ? 660 : -1;
      }
      if (c.code === C.boarder) {
        if (monsters.length || battleAvailable && breakthrough && needSpecial) return -1;
        if (battleAvailable && !enemies.length && damage(c) + openDamage >= enemyLp) return 1210;
        return turn === 1 || !enemies.length || enemies.some(e => battleValue(c, e) > 0) ? 775 : 555;
      }
      if (c.code === C.dyna)
        return !live(C.dyna, field) && (!battleAvailable || !needSpecial) ?
          !enemies.length || field.some(x => attack(x) >= 2000) ? 730 : 440 : -1;
      return 575;
    };
    const discardValue = (c: Card) => {
      const duplicate = hand.filter(x => x.code === c.code).length > 1 ? 90 : 0;
      if (c.code === C.orochi && !has(C.orochi, field)) return 180 + duplicate;
      if (c.code === C.desires && deckCount <= 12 || c.code === C.gren && banished < 5) return 170 + duplicate;
      if (!usefulSpell(c)) return 135 + duplicate;
      if (c.code === C.waking && has(C.falcon, extra) || floodgates.has(c.code) || c.code === C.imperm) return -80 + duplicate;
      return 50 + duplicate - reserveInterruptionValue(c, frame);
    };
    const sarcophagusUp = spells.some(usableCoffin);
    function sarcBattle(a: Card, b: Card): number {
      if (!HORUS_BODIES.has(a.code) || a.controller !== 0 || a.location !== MONSTER || !face(a) ||
          !spells.some(s => usableCoffin(s) && !used(s, 1)) || live(C.order, allBackrow)) return -1;
      return removal(b, 'send', false);
    }
    const horusContext = {
      graveAvailable, drawLocked: this.drawLocked, allowExtend: specialAllowed && freeZones > 0,
      reserveEmptyField: !monsters.length && !spells.length && has(C.evenly, hand) && phase === MAIN1 && enemyField.length >= 2,
      ownValue: (c: Card) => c.location === HAND ? 120 - discardValue(c) :
        HORUS_BODIES.has(c.code) ? 145 : attack(c) / 25,
    };
    const horusReady = (c: Card) => HORUS_BODIES.has(c.code) && c.location === GRAVE && sarcophagusUp &&
      (horusSummon(c, horusContext) ?? -1) > 0;
    const r8Available = extra.some(c => c.code === C.harbinger || c.code === C.dingirsu);
    const eightOnBoard = field.filter(x => levelEight(x) && !isToken(x)).length;
    const stockedHorus = new Set(ownGrave.filter(c => HORUS_BODIES.has(c.code) && !has(c.code, field)).map(c => c.code)).size;
    const payDraw = (from: number, immediate: boolean, toRankEight = false) => {
      const cost = this.tax([from]);
      if (!cost || immediate) return true;
      if (!ours || this.drawCostPaid >= 1 || cost > 1) return false;
      return !field.length || battleAvailable && toRankEight && eightOnBoard === 1 &&
        enemies.some(e => removal(e, 'send', false) >= 100);
    };
    const discardEight = (c: Card) => {
      if (c.controller !== 0 || c.location !== HAND || !levelEight(c)) return -Infinity;
      if (HORUS_BODIES.has(c.code)) {
        const duplicate = [...ownGrave, ...field].some(x => x.code === c.code);
        return (duplicate ? 300 : 650) - (c.code === C.imsety && !sarcophagusUp && !has(C.sarcophagus, hand) ? 420 : 0);
      }
      if (c.code === C.orochi) return graveAvailable ? 470 : 70;
      return kaijus.has(c.code) ? 300 + hand.filter(x => kaijus.has(x.code)).length * 40 : 250;
    };
    const calledTarget = (c: Card, effect = opposing) => {
      const context = effect && frame.chains.at(-1) !== effect ? { ...frame, chains: [...frame.chains.filter(e => e !== effect), effect] } : frame;
      const named = drawInterruptionCounterTarget(c, context) ?? calledEffectTarget(c, context) ?? calledRevivalTarget(c, context);
      if (named !== undefined) return named;
      return effect?.location === GRAVE && ownGrave.every(x => x.code !== effect.card) &&
        cards.some(x => x.code === effect.card && x.controller === 1 && x.location === GRAVE && !spellCard(x) && !trapCard(x)) &&
        (assessPublicEffect(effect, context).priority >= 80 || publicEffectSpecialSummons(effect)) ? effect.card : undefined;
    };
    const banishCost = (c: Card) => {
      if (c.controller !== 0) return -Infinity;
      if (c.location === EXTRA) {
        if (c.code === C.falcon && this.deck.main.length > 0 && !this.deck.main.includes(C.waking) &&
            !has(C.waking, [...hand, ...spells])) return 940;
        if (bosses.has(c.code)) return c.code === C.falcon && has(C.waking, [...hand, ...spells]) ? 5 : 20;
        const copies = extra.filter(x => x.code === c.code).length;
        if (c.code === C.linkuriboh) return copies > 2 && sameSlot(c, extra.find(x => x.code === c.code)!) ? 760 : 180;
        if ([C.kagari, C.electrumite, C.halq].some(id => id === c.code)) return 1000;
        if (c.code === C.missus) return copies > 1 && sameSlot(c, extra.find(x => x.code === c.code)!) ? 720 : 120;
        return [C.phoenix, C.cerberus].some(id => id === c.code) ? 620 : 330;
      }
      if (c.location === HAND) return -300 + discardValue(c);
      if (c.location === MONSTER || c.location === SPELL) return -700 - ownFieldValue(c);
      return -Infinity;
    };
    const materialValue = (c: Card) => isToken(c) ? 160 :
      this.captured.has(slot(c)) ? 155 : 100 - ownFieldValue(c);
    const linkMaterial = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) &&
      !protectedCards.has(c.code) && c.code !== C.eater;
    const modernLinkMaterial = (c: Card, destination: number) => c.controller === 0 && c.location === MONSTER &&
      face(c) && (destination === C.sp || destination === C.accesscode) &&
      (c.code === C.eater && (!liveEater(c) || field.filter(x => x.code === C.eater).length > 1) ||
        destination === C.sp && isXyz(c) && (disabled(c) || (c.overlays?.length ?? 0) === 0) && c.code !== C.falcon ||
        destination === C.accesscode && c.code !== C.accesscode && ((c.link ?? 0) >= 3) && disabled(c));
    const sameMaterial = (a: Card, b: Card) => a.code === b.code && sameSlot(a, b);
    const linkPlan = (code: number, candidates = field, selected: readonly Card[] = [], min = 0, max = 7) => {
      const rule = linkRules[code];
      if (!rule) return undefined;
      return planLinkMaterials(candidates.filter(c => linkMaterial(c) || modernLinkMaterial(c, code)).map(c => ({
        ...c, link: c.link ?? linkRules[c.code]?.rating,
      })), { ...rule, group: group => group.length >= min && group.length <= max &&
        selected.every(c => group.some(m => sameMaterial(m, c))) && hasLinkSummonZone(board, group) }, c =>
        materialValue(c) + (code === C.accesscode ? (c.link ?? 0) * 80 : 0));
    };
    const linkOneSupply = extra.filter(c => c.code === C.linkuriboh || c.code === C.spider).length;
    const hasLinkTwo = field.some(c => linkMaterial(c) && (c.link ?? linkRules[c.code]?.rating ?? 0) >= 2);
    const spareEffects = field.filter(c => linkMaterial(c) && effectMonster(c)).length;
    const buildingBoss = goatBodies > 0 && extra.some(c => c.code === C.borreload || c.code === C.borrelsword) &&
      (hasLinkTwo ? spareEffects + Math.min(goatBodies, linkOneSupply) >= 3 :
        goatBodies >= 2 && goatBodies + spareEffects >= 4 && linkOneSupply >= Math.max(0, 2 - spareEffects));
    const canContinueBoss = () => buildingBoss && (!hasLinkTwo || extra.some(c =>
      (c.code === C.linkuriboh || c.code === C.spider || c.code === C.borreload || c.code === C.borrelsword) && linkPlan(c.code)));
    const maxBackrow = (persistentOnly = false) => Math.max(-1, ...backrow.map(c => backrowValue(c, persistentOnly)));
    const persistent = (c: Card) => face(c) && Boolean((c.type ?? 0) & (CONTINUOUS | FIELD | PENDULUM | EQUIP) ||
      floodgates.has(c.code) || c.code === C.nightmare || c.code === C.crackdown);
    function backrowValue(c: Card, persistentOnly: boolean) {
      if (c.controller !== 1 || c.location !== SPELL || persistentOnly && !persistent(c)) return -Infinity;
      const value = removal(c, 'destroy');
      return value > 0 ? value + (persistent(c) ? 90 : 0) : value;
    }
    const monsterTarget = (c: Card, mode: RemovalMode) => {
      if (c.controller !== 1 || c.location !== MONSTER || !face(c)) return -Infinity;
      const value = removal(c, mode);
      if (value <= 0) return value;
      const onChain = opposing?.location === MONSTER && opposing.sequence === c.sequence;
      return value + Math.max(attack(c), power(c)) / 60 +
        (onChain && assessPublicEffect(opposing, frame).removalStops ? 100 : 0) +
        (attacker && sameSlot(c, attacker) && directThreat ? 80 : 0);
    };
    const orochiDestroyValue = (c: Card) => {
      // Chaos MAX and Beelze resist effect destruction. Borreload resists monster targeting.
      if (!disabled(c) && (c.code === 55410871 || c.code === 34408491 || c.code === C.borreload)) return -1;
      return monsterTarget(c, 'destroy');
    };
    const sameEffectSource = (c: Card, effect?: PublicEffect) =>
      effect?.owner === c.controller && effect.location === c.location && effect.sequence === c.sequence && effect.card === c.code;
    const threatensBattle = (c: Card) => {
      if (ours || !inBattle(phase) || inDamage || !attacks(c) ||
          (enemyAttacking ? !sameSlot(enemyAttacking, c) : !enemyAttackers.some(a => sameSlot(a, c)))) return false;
      if (defender) return defender.controller === 0 && attack(c) >= power(defender);
      return attack(c) >= Math.min(lp, 1500) || pressure >= lp;
    };
    const crackdownTarget = (c: Card) => {
      const value = monsterTarget(c, 'return');
      if (value <= 0) return value;
      const material = publicRemovalWindowValue(c, this.enemyUsed, { ...frame, mode: 'return', targeted: true });
      return Math.max(value, material + 25) + (threatensBattle(c) ? 200 : 0);
    };
    const impermTarget = (c: Card, effect?: PublicEffect) => {
      if (c.controller !== 1 || c.location !== MONSTER || !face(c) || disabled(c) || unaffected(c) ||
          !publicMonsterTargetable(c, frame)) return -1;
      const sourceEffect = sameEffectSource(c, effect) ? effect : undefined;
      if (sourceEffect && publicProtocolProtection(sourceEffect, frame)) return -1;
      const standard = publicNegationTargetValue(c, frame);
      if (c.code === C.orochi && sourceEffect?.effect === 1) return 410;
      if (c.code === C.gren && attack(c) >= Math.min(lp, 1600)) {
        if (threatensBattle(c)) return 430;
        if (battleAvailable && field.some(a => attackReady(a) && attack(a) > 0 && !winsBattle(a, c))) return 280;
      }
      if (c.code === C.eater && liveEater(c) && (enemyAttacking && sameSlot(enemyAttacking, c) ||
          !ours && inBattle(phase) && !inDamage && !enemyAttacking && attacks(c) && field.some(a => ownFieldValue(a) >= 80) ||
          battleAvailable && field.some(a => attackReady(a) && attack(a) > 0))) return 405;
      if (c.code === C.boarder && !monsterAllowed(0) && monsterAllowed(0, c)) {
        const orochiReady = specialAllowed && deckCount >= 11 && has(C.orochi, own.filter(x => [HAND, GRAVE, MONSTER].includes(x.location)));
        const eaterReady = field.some(x => x.code === C.eater && enabled(x) && !this.eaterUsed.has(slot(x))) ||
          eaterResources && has(C.eater, hand) && (eaterNeeded || grenFuel);
        const unlock = ours && (main || inBattle(phase)) && (orochiReady || eaterReady) ||
          !ours && (enemyAttacking && eaterReady || sourceEffect && has(C.ash, hand));
        if (unlock) return 360;
      }
      if (sourceEffect) {
        const threat = assessPublicEffect(sourceEffect, frame).priority;
        if (threat >= 55) return 155 + Math.max(standard, threat);
      }
      return ours && main && !effect && standard >= (enemies.length > 0 ? 95 : 105) ? standard : 0;
    };
    const safeCounter = (cost: number, stopped?: Card) => {
      if (lp <= cost) return false;
      if (ours || phase >= MAIN2 || monsters.length) return true;
      const remainingPressure = enemyAttackers.filter(c => !stopped || !sameSlot(c, stopped))
        .reduce((sum, c) => sum + attack(c), 0);
      return remainingPressure < lp - cost;
    };
    const kaijuThreat = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER || kaijus.has(c.code)) return -Infinity;
      if (unaffected(c)) return 420 + attack(c) / 25;
      return Math.max(removal(c, 'send', false), publicNegationTargetValue(c, { ...frame, targeted: false }), 0) +
        power(c) / 40 + (blockers.some(x => sameSlot(c, x)) ? 45 : 0);
    };
    const stormValue = (index: number) => (index === 0 ? enemies.filter(c => face(c) && attacks(c)) : backrow)
      .reduce((sum, c) => {
        const value = removal(c, 'destroy', false);
        return sum + (value > 0 ? value + (index === 0 ? power(c) / 50 : persistent(c) ? 40 : 0) : 0);
      }, 0);
    const sendThreat = (c: Card) => {
      const value = removal(c, 'send', false);
      return value > 0 ? value + (c.location === MONSTER ? power(c) / 65 : persistent(c) ? 45 : 0) : value;
    };
    const overlayCount = (c: Card) => c.overlays?.length ?? 0;
    const levelEightMaterial = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) &&
      !isToken(c) && levelEight(c);
    const levelTwelveMaterial = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) &&
      !isToken(c) && c.level === 12;
    const typhonReady = this.enemyExtraThisTurn >= 2 || this.enemyExtraPreviousTurn >= 2;
    const typhonAltAllowed = typhonReady && !this.normalSummoned && !this.specialSummoned;
    const xyzMaterials = (id: number, offered = field, committed: readonly Card[] = []) => {
      if (id === C.zeus)
        return ranked(offered.filter(c => c.controller === 0 && c.location === MONSTER && face(c) && isXyz(c)),
          c => overlayCount(c) * 120 + (c.code === C.dingirsu ? 50 : 0) - ownFieldValue(c) / 10).slice(0, 1).map(x => x.item);
      if (id === C.typhon) {
        if (typhonAltAllowed) {
          const highest = Math.max(0, ...field.map(attack));
          return ranked(offered.filter(c => c.controller === 0 && c.location === MONSTER && face(c) && !isToken(c) && attack(c) === highest),
            c => -ownFieldValue(c)).slice(0, 1).map(x => x.item);
        }
        return ranked(offered.filter(levelTwelveMaterial),
          c => (committed.some(m => sameMaterial(m, c)) ? 2000 : 0) - ownFieldValue(c)).slice(0, 2).map(x => x.item);
      }
      return ranked(offered.filter(levelEightMaterial), c => (this.captured.has(slot(c)) ? 1000 : 0) +
        (c.code === C.orochi && graveAvailable ? 100 : 0) + (committed.some(m => sameMaterial(m, c)) ? 2000 : 0) -
        attack(c) / 50).slice(0, 2).map(x => x.item);
    };
    const xyzScore = (c: Card) => {
      const materials = xyzMaterials(c.code);
      const fieldThreat = Math.max(0, ...enemyField.map(sendThreat));
      if (c.code === C.zeus)
        return phase === MAIN2 && this.xyzBattled && materials.some(x => overlayCount(x) > 0) &&
          (enemyField.length >= 2 || fieldThreat >= 115 || materials.some(x => x.code === C.dingirsu)) ? 1080 : -1;
      if (c.code === C.typhon) {
        const alt = typhonAltAllowed && materials.length === 1;
        const regular = materials.length === 2 && materials.every(levelTwelveMaterial);
        return (alt || regular) && monsters.length <= enemies.length + 1 &&
          (enemyField.length > monsters.length || blockers.some(x => face(x) && attack(x) >= 3000)) ? 935 : -1;
      }
      if (materials.length < 2) return -1;
      return c.code === C.dingirsu ? fieldThreat >= 78 ? 1030 : !has(C.harbinger, extra) && !has(c.code, field) ? 895 : -1
        : has(C.harbinger, field) ? -1 : 990;
    };
    const extraScore = (c: Card) => {
      if (!specialAllowed || !ours || !main || winningAttack) return -1;
      if (this.tax([EXTRA]) && !(c.code === C.dingirsu && blockers.some(e => sendThreat(e) >= 105) ||
          c.code === C.zeus && enemyField.length >= 2 || c.code === C.harbinger && !field.some(x => bosses.has(x.code)) &&
          this.drawCostPaid <= 1 && this.tax([EXTRA]) === 1 && field.filter(levelEightMaterial).length >= 2)) return -1;
      if (xyzBosses.has(c.code)) return xyzScore(c);
      const plan = linkPlan(c.code);
      if (!plan) return -1;
      const linkDamage = attack(c) + field.filter(x => attackReady(x) && !plan.some(m => sameSlot(m, x)))
        .reduce((sum, x) => sum + damage(x), 0);
      const swordDouble = field.some(x => !plan.some(m => sameSlot(m, x)) && attacks(x) && (x.link ?? 0) === 0);
      if (c.code === C.accesscode) {
        const boost = 1000 * Math.max(0, ...plan.map(x => x.link ?? 0));
        if (boost && battleAvailable && !enemies.length && linkDamage + boost >= enemyLp) return 1300;
        return boost >= 2000 && enemyField.some(x => removal(x, 'destroy', false) > 0) ? 1010 : boost >= 2000 ? 880 : -1;
      }
      if (c.code === C.sp) {
        const hasExtraMaterial = plan.some(x => (x.type ?? 0) & EXTRA_TYPE || (x.link ?? 0) > 0 || isXyz(x));
        return hasExtraMaterial && enemyField.some(x => removal(x, 'banish') >= 65) ? 970 :
          !has(C.sp, field) && enemies.length > 0 && plan.some(x => attack(x) < 2000 || disabled(x)) ? 645 : -1;
      }
      if (c.code === C.borrelsword) return battleAvailable && !enemies.length &&
        (linkDamage >= enemyLp || swordDouble && linkDamage + attack(c) >= enemyLp) ? 1280 :
        battleAvailable && enemies.some(x => face(x) && attacks(x) && attack(x) >= 2500 && !unaffected(x)) ? 995 : 885;
      if (c.code === C.borreload) return 950;
      if (c.code === C.ningirsu || c.code === C.unicorn) {
        if (battleAvailable && !enemies.length && linkDamage >= enemyLp) return 1140;
        if (canContinueBoss()) return -1;
        const valuable = c.code === C.ningirsu ?
          enemyField.some(x => removal(x, 'send', false) >= 65) && ownFieldValueForSend() :
          handCount > 0 && enemyField.some(x => removal(x, 'return') >= 65);
        if (valuable) return c.code === C.ningirsu ? 846 : 805;
        return c.code === C.ningirsu ? 510 : -1;
      }
      if (c.code === C.missus) return plan.filter(isSheep).length >= 2 && !has(C.missus, field) ? buildingBoss ? 910 : 815 : -1;
      if (c.code === C.phoenix || c.code === C.cerberus) {
        const target = c.code === C.phoenix ? maxBackrow() > 0 : enemies.some(cerberusTarget);
        if (canContinueBoss() && hasLinkTwo && plan.some(x => (x.link ?? 0) >= 2)) return -1;
        if (buildingBoss && !hasLinkTwo && plan.some(isSheep) && !extra.some(x => x.code === C.missus && linkPlan(x.code)))
          return 860;
        return target && handCount > 0 ? 825 : goatBodies > 0 && !plan.every(isToken) ? 480 : -1;
      }
      if (c.code === C.linkuriboh || c.code === C.spider)
        return plan.some(isToken) || buildingBoss ? (buildingBoss ? 875 : 600) + Number(c.code === C.linkuriboh) * 10 : -1;
      return -1;
    };
    const cerberusTarget = (c: Card) => (c.sequence ?? 0) < 5 && monsterTarget(c, 'destroy') >= 68;
    const ownFieldValueForSend = () => [...spells, ...monsters].some(c => ownFieldValue(c) <= 90);

    const shrinkValue = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER || !face(c) || unaffected(c) || c.code === C.borreload ||
          !publicMonsterTargetable(c, frame)) return -Infinity;
      const rival = attacker?.controller === 1 ? attacker : defender?.controller === 1 ? defender : undefined;
      const ally = attacker?.controller === 0 ? attacker : defender?.controller === 0 ? defender : undefined;
      const swingsBattle = ally && rival && sameSlot(c, rival) && attacks(c) &&
        (attack(ally) <= attack(c) && attack(ally) > attack(c) - 500 ||
          ours && damage(ally, c) + 500 >= enemyLp || !ours && attack(c) - attack(ally) >= lp);
      if (swingsBattle) return 1200;
      if (inDamage || power(c) < 1900 || !ours && !inBattle(phase) && !main) return 0;
      const weaken = field.some(x => (!ours || attackReady(x)) && attack(x) > power(c) - 500 && attack(x) <= power(c));
      return (weaken ? 400 : 100) + power(c) / 30;
    };
    function stealValue(a: Card, b: Card) {
      const value = removal(b, 'return', false);
      if (value <= 0 || isToken(b)) return -1;
      const seq = a.sequence ?? 0;
      const zones = seq >= 5 ? seq === 5 ? [0, 2] : [2, 4] : [seq - 1, seq + 1].filter(n => n >= 0 && n < 5);
      return zones.some(n => !monsters.some(c => c.sequence === n)) ? value + power(b) / 40 : -1;
    }
    const spTarget = (c: Card) => {
      if (c.controller !== 1) return -Infinity;
      if (c.location === GRAVE) return publicGraveRemovalValue(c, frame);
      if (![MONSTER, SPELL].includes(c.location)) return -Infinity;
      const value = removal(c, 'banish');
      return value > 0 ? value + (c.location === MONSTER ? power(c) / 55 : persistent(c) ? 40 : 0) : value;
    };
    const spEscape = (c: Card) => {
      if (c.location !== MONSTER || !face(c) || unaffected(c) || !publicMonsterTargetable(c, frame)) return -Infinity;
      if (c.controller === 1) return 500 + Math.max(0, spTarget(c)) + (attacker && sameSlot(c, attacker) ? 140 : 0);
      return targeted(c) || opposing && publicEffectClearsBoard(opposing) ? 350 + ownFieldValue(c) : 200 - ownFieldValue(c);
    };
    const zeusGain = (c: Card) => {
      const enemyValue = enemyField.reduce((sum, x) => sum + Math.max(0, sendThreat(x)), 0);
      const losses = [...monsters, ...spells].filter(x => !sameSlot(x, c) && !unaffected(x))
        .reduce((sum, x) => sum + ownFieldValue(x) * (targeted(x) ? 0.3 : 1), 0);
      return enemyValue - losses;
    };
    const swordTarget = (c: Card, sword: Card) => {
      if (c.location !== MONSTER || !face(c) || !attacks(c) || c.link || c.code === C.falcon ||
          !publicMonsterTargetable(c, frame)) return -Infinity;
      if (c.controller === 1) {
        if (!ours && attacker && sameSlot(c, attacker)) return 950 + attack(c) / 10;
        if (ours && damage(sword, c) >= enemyLp) return -Infinity;
        return ours ? 400 + attack(c) / 20 : -Infinity;
      }
      if (!ours || sameSlot(c, sword)) return -Infinity;
      return attackReady(c) ? 250 - attack(c) / 25 : 750;
    };
    const accessCostValue = (c: Card) => c.location === GRAVE ? (c.link ?? linkRules[c.code]?.rating ?? 1) * 5 :
      c.code === C.accesscode ? 950 : ownFieldValue(c) + 35;
    const accessCosts = () => [...ownGrave, ...field].filter(x =>
      (x.link ?? linkRules[x.code]?.rating ?? 0) > 0 && (!x.attribute || !this.accessAttributes.has(x.attribute)));
    const accessTarget = (c: Card) => {
      const value = removal(c, 'destroy', false);
      return value > 0 ? value + (c.location === MONSTER ? power(c) / 65 : persistent(c) ? 35 : 0) : value;
    };
    const activation = (raw: Card, description = raw.description) => {
      const c = detail(raw);
      const id = c.code;
      const index = effectIndex(id, description);
      if (!enabled(c) || c.location === SPELL && this.impermColumns.has(c.sequence ?? -1)) return -1;
      const drawTrap = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked, ownDrawTaxActive: this.ownTax || chains.some(e => e.owner === 0 && isDrawTax(e.card)),
        opponentDrawTaxActive: this.enemyTaxes.size > 0, canContinueWithoutSearch: sarcophagusUp,
      });
      if (drawTrap !== undefined) return drawTrap;
      if (c.location === SPELL && !face(c) && spellCard(c) && fragrance && this.setTurns.get(slot(c)) === turn) return -1;
      if (spellCard(c) && c.location !== GRAVE && (spellLocked || fragrance && c.location === HAND)) return -1;
      if (c.location === SPELL && trapCard(c) && !face(c) && this.setTurns.get(slot(c)) === turn) return -1;
      if (effectMonster(c) && [MONSTER, HAND, GRAVE].includes(c.location) && !spellCard(c) && !trapCard(c) && !monsterAllowed(0))
        return -1;
      if (drawSpells.has(id)) {
        if (!ours || !main || this.drawLocked || this.demise || (id !== C.tradeIn && used(c)) ||
            this.extravagance && id !== C.duality) return -1;
        if (id === C.extravagance)
          return phase === MAIN1 && !this.main1Started && extraCount - extra.filter(face).length >= 3 && deckCount > 0 ? 1550 : -1;
        if (id === C.tradeIn) {
          const fuel = Math.max(-Infinity, ...hand.map(discardEight));
          return deckCount >= 2 && fuel >= 180 ? fuel >= 450 ? 1260 : 1050 : -1;
        }
        if (id === C.upstart) return deckCount > 0 ? 1350 : -1;
        if (id === C.duality) return deckCount >= 3 && !raiLock && !this.specialSummoned && !this.goats && !needSpecial ? 1270 : -1;
        if (id === C.desires) return deckCount > 12 ? 1250 : -1;
        const otherCards = handCount - Number(c.location === HAND);
        if (!specialAllowed && !this.duality || this.specialSummoned || otherCards >= 3 || deckCount < 3 - otherCards ||
            phase === MAIN1 && battleAvailable && openDamage > 0 && (!enemies.length || blockers.length < enemies.length)) return -1;
        if (hand.some(x => !sameSlot(c, x) && canSet(x) && (!p.choices || p.choices.some(o =>
          o.label === '覆盖魔法／陷阱' && o.card && sameSlot(o.card, x))))) return -1;
        return 390 - otherCards * 50;
      }
      const horus = horusActivation(c, Math.max(0, index), frame, horusContext);
      if (horus !== undefined) {
        if (id === C.imsety && c.location === HAND) {
          if (!own.some(x => x.location === DECK && x.code === C.sarcophagus) || deckCount < 2 || drawProhibited) return -1;
          const coffinAccess = sarcophagusUp || has(C.sarcophagus, hand);
          const bonus = hand.some(x => !sameSlot(x, c) && HORUS_BODIES.has(x.code) &&
            !has(x.code, field) && !has(x.code, ownGrave));
          if (coffinAccess && !bonus && (stockedHorus || !r8Available)) return -1;
          if (coffinAccess && stockedHorus && this.tax([GRAVE]) && this.drawCostPaid > 0 && !bonus) return -1;
          return horus > 0 ? (bonus ? 1195 : coffinAccess ? 1000 : 1120) : -1;
        }
        if (id === C.duamutef && drawProhibited) return -1;
        if (id === C.sarcophagus && c.location === SPELL && face(c)) {
          if (index === 1) {
            const ally = attacker?.controller === 0 ? attacker : defender?.controller === 0 ? defender : undefined;
            const foe = attacker?.controller === 1 ? attacker : defender?.controller === 1 ? defender : undefined;
            return ally && foe && HORUS_BODIES.has(ally.code) && removal(foe, 'send', false) > 0 &&
              (!ours || !winsBattle(ally, foe) || damage(ally, foe) < enemyLp && liveEater(foe)) ? 1175 : -1;
          }
          if (!graveAvailable || this.tax([GRAVE]) && (stockedHorus > 0 || !payDraw(GRAVE, false, r8Available))) return -1;
        }
        return horus > 0 ? horus + 920 : -1;
      }
      switch (id) {
        case C.shifter:
          return !ours && c.location === HAND && graveCount === 0 && !fullRedirect && !horusBuild &&
            !inDamage && !chains.some(e => e.card === id) ? 1190 : -1;
        case C.fissure:
          return ours && main && !horusBuild && graveAvailable && !(c.location === SPELL && face(c)) ? 1015 : -1;
        case C.storm:
          return ours && main && !used(c) && ![...monsters, ...spells].some(face) && Math.max(stormValue(0), stormValue(1)) >= 55 ? 1340 : -1;
        case C.called:
          return calledTarget(c) !== undefined ? 1215 : -1;
        case C.harbinger:
          if (index === 1) return enemyAttacking && !sameSlot(c, defender ?? enemyAttacking) && !unaffected(enemyAttacking) &&
            overlayCount(c) > 0 && power(c) >= attack(enemyAttacking) &&
            (directThreat || defender && attack(enemyAttacking) >= power(defender)) ? 1130 : -1;
          if (index === 2) return field.some(isXyz) ? 900 : -1;
          return opposing && enemySpell(true) && !used(c) && !publicProtocolProtection(opposing, frame) &&
            (opposing.card === 74063034 && opposing.location === GRAVE || judgmentBackrow.has(opposing.card) || publicEffectClearsBackrow(opposing) ||
              opposing.card !== C.upstart && assessPublicEffect(opposing, frame).priority >= 65) ? 1155 : -1;
        case C.dingirsu:
          if (description === 96) return overlayCount(c) > 0 && (!this.xyzBattled || overlayCount(c) > 1 ||
            field.some(x => targeted(x) && ownFieldValue(x) >= 100) || pressure >= lp) ? 1160 : -1;
          return c.location === MONSTER && (enemyField.length > 0 || own.some(x => x.location === BANISHED && face(x) &&
            (x.race === 32 || x.code === C.orochi || x.code === C.jizukiru))) ? 1100 : -1;
        case C.zeus: {
          if (index === 2) return !used(c, 2) ? 990 : -1;
          const prev = chains.at(-2);
          const cl1ZeusNegated = Boolean(
            opposing && prev?.owner === 0 && prev.card === id && prev.effect === 1 && (
              (opposing.targets?.some(t => sameSlot(t, c)) && (opposing.card === C.imperm || opposing.card === 97268402 || publicEffectOnlyNegatesFieldTargets(opposing))) ||
              publicEffectNegatesFaceupBoard(opposing) || opposing.card === 82732705 || opposing.card === 24299458 ||
              sharedCounterRegistry.effects.some(e => e.card === opposing.card && e.effect === opposing.effect &&
                (!e.locations || e.locations.includes(opposing.location)) && e.tags.some(t => t.includes('negate'))) ||
              [84815190, 4280258, 27548199, 79606837, 10443957, 10604644, 80453041, 10774240, 27354732, 3611830, 82135803].includes(opposing.card)
            ),
          );
          const alreadyChained = chains.some(e => e.owner === 0 && e.card === id && e.effect === 1);
          return (!alreadyChained || cl1ZeusNegated) && overlayCount(c) >= 2 &&
            (zeusGain(c) >= 105 || enemyAttacking && pressure >= lp && zeusGain(c) > 0) ? 1150 : -1;
        }
        case C.typhon:
          return ours && main && overlayCount(c) > 0 && !used(c, 1) &&
            enemies.some(x => removal(x, 'return', false) > 0) ? 1100 : -1;
        case C.sp: {
          if (index === 1) {
            return opposing && (field.some(targeted) || publicEffectClearsBoard(opposing) ||
              enemies.some(x => sameEffectSource(x, opposing) && spTarget(x) >= 95 &&
                (assessPublicEffect(opposing, frame).removalStops || !ours && inBattle(phase)))) ? 1140 : -1;
          }
          if (winningAttack) return -1;
          if (battleAvailable && !this.directAttackLocked) {
            const keepDamage = maxBattleDamage(field, enemies, false);
            if (keepDamage >= enemyLp) {
              const bestBanish = ranked(enemyField, spTarget)[0]?.item;
              const remainingEnemies = bestBanish && bestBanish.location === MONSTER
                ? enemies.filter(e => !sameSlot(e, bestBanish))
                : enemies;
              if (maxBattleDamage(field, remainingEnemies, true) < enemyLp) return -1;
            }
          }
          return enemyField.some(x => spTarget(x) >= 65) ||
            (!battleAvailable || openDamage < 1600) &&
            cards.some(x => x.controller === 1 && x.location === GRAVE && spTarget(x) >= 78) ? 1010 : -1;
        }
        case C.accesscode:
          if (index !== 1) return 1110;
          const target = ranked(enemyField, accessTarget)[0];
          const cost = ranked(accessCosts(), x => -accessCostValue(x))[0]?.item;
          if (winningAttack || !cost || !target || target.score <= 0) return -1;
          const closesGame = battleAvailable && enemies.length === 1 && sameSlot(enemies[0], target.item) &&
            openDamage - (cost.location === MONSTER && attackReady(cost) ? damage(cost) : 0) >= enemyLp;
          return closesGame || target.score >= accessCostValue(cost) + 35 ||
            targeted(cost) && target.score >= 85 ? 1070 : -1;
        case C.gameciel: case C.jizukiru:
          return opposing && (assessPublicEffect(opposing, frame).priority >= 75 || publicEffectClearsBoard(opposing)) ? 1060 : -1;
        case C.feather:
          return (boardSpellScore(c, frame, { drawLocked: this.drawLocked, drawProhibited: false, ownValue: ownFieldValue }) ?? -1) > 0
            ? 1320 : -1;
        case C.orochi:
          if (index === 0 && [HAND, GRAVE].includes(c.location)) {
            const lethal = battleAvailable && !enemies.length && openDamage + attack(c) >= enemyLp;
            if (!canOrochi || winningAttack || opposing && publicEffectClearsBoard(opposing) || inDamage ||
                !payDraw(c.location, lethal || !ours && pressure >= lp && !monsters.length, r8Available)) return -1;
            if (ours && main && (battleAvailable || has(C.gren, field) || has(C.gren, hand) && !has(C.boarder, hand)))
              return breakthrough && canEater && has(C.eater, hand) ? 850 : 1030;
            return !ours && (phase === END || inBattle(phase) && pressure >= lp && !monsters.length) ? 1000 : -1;
          }
          if (index === 1 && c.location === MONSTER && ours && main && extraCount >= 3 && !used(c, 1) &&
              ![HAND, GRAVE].some(location => this.used.has(`${C.orochi}:0:${location}`))) {
            return enemies.some(e => {
              const value = orochiDestroyValue(e);
              return value > 0 && (value >= 105 || blockers.some(b => sameSlot(b, e)));
            }) ? 1100 : -1;
          }
          return -1;
        case C.eater: {
          const declares = attacker && sameSlot(c, attacker);
          const rival = declares ? defender : defender && sameSlot(c, defender) ? attacker : undefined;
          if (c.location !== MONSTER || !liveEater(c) || !rival || eaterBanishValue(rival) <= 0) return -1;
          const damageToRival = declares ? damage(c, rival) :
            Math.max(0, power(c) - attack(rival));
          if (damageToRival >= enemyLp) return -1;
          const needsRemoval = declares ? needsEaterEffect(c, rival) :
            !attacks(c) || attack(c) <= attack(rival) || liveEater(rival) ||
            rival.code === C.borrelsword && !disabled(rival);
          return needsRemoval ? 1250 : -1;
        }
        case C.waking:
          return specialAllowed && freeZones > 0 && (c.location === GRAVE || c.location === BANISHED) &&
            (this.deck.main.length > 0 || extraCount > 0) ? 1210 : -1;
        case C.scapegoat:
          return !ours && specialAllowed && !this.specialSummoned && !this.normalSummoned && freeZones >= 4 &&
            (phase === END || inBattle(phase) && !inDamage && pressure >= lp) &&
            (extra.some(x => linkRules[x.code]) || pressure >= lp) ? 890 : -1;
        case C.macro:
          return !live(id, [...spells, ...backrow]) && !chains.some(e => e.card === id) &&
            (threatenedBackrow(c) || !ours && !inDamage || ours && (phase === END || !!opposing)) ? 710 : -1;
        case C.fragrance:
          return !ours && !live(id, [...spells, ...backrow]) && !chains.some(e => e.owner === 0 && e.card === id) &&
            (ownSpells.filter(usefulSpell).length < 2 || threatenedBackrow(c)) &&
            (phase === DRAW || phase === STANDBY || phase === MAIN1 || threatenedBackrow(c)) ? 720 : -1;
        case C.order:
          return lp > 1400 && !spellLocked && enemySpell() && opposing?.card !== C.upstart &&
            (threatenedBackrow(c) || ownSpells.filter(usefulSpell).length < 2) ? 880 : -1;
        case C.judgment: case C.strike: case C.warning: case C.bribe: {
          if (opposing?.card === C.upstart || opposing && (publicProtocolProtection(opposing, frame) ||
              publicActivationNegationProtected(opposing, frame))) return -1;
          const incoming = this.pending?.controller === 1 ? detail(this.pending) : undefined;
          const cost = id === C.strike ? 1500 : id === C.warning ? 2000 : id === C.judgment ? Math.floor(lp / 2) : 0;
          if (id !== C.bribe && !safeCounter(cost, !top ? incoming : undefined) ||
              id === C.strike && !top && !this.pendingSpecial || id === C.judgment && lp <= 1) return -1;
          const protects = opposing && (publicEffectClearsBackrow(opposing) && spells.length > 1 ||
            opposing.targets?.some(t => t.controller === 0 && [...spells, ...field].some(x =>
              sameSlot(x, t) && protectedCards.has(x.code))));
          const threat = opposing ? assessPublicEffect(opposing, frame).priority : 0;
          const highThreat = threat >= 88;
          if (id === C.bribe) return opposing?.location === SPELL && (protects || highThreat || judgmentBackrow.has(opposing.card) ||
            opposing.card === C.judgment || opposing.card === C.strike || opposing.card === C.imperm && !!chains.at(-2)) ? 985 : -1;
          if (id === C.judgment && opposing?.location === SPELL && (judgmentBackrow.has(opposing.card) || protects || highThreat))
            return 1040;
          if (!top && incoming) {
            if (id === C.strike && strikeSummons.has(incoming.code)) return lp >= 3000 ? 1140 : 1050;
            const urgentBoarder = incoming.code === C.boarder && (!monsters.length || turn <= 2 ||
              represented === 0 && [...hand, ...field].some(x => x.code === C.eater || x.code === C.orochi));
            if (id === C.judgment && (urgentBoarder || incoming.code === C.gren && attack(incoming) >= 2000 ||
                incoming.code === C.borreload || incoming.code === C.borrelsword ||
                this.pendingSpecial && strikeSummons.has(incoming.code))) return lp < 3000 ? 1130 : 1080;
          }
          if (id === C.strike && opposing && opposing.location !== SPELL && !knownSpells.has(opposing.card) &&
              !traps.has(opposing.card) && (opposing.card === C.orochi || opposing.card === C.eater || protects ||
                publicEffectClearsBoard(opposing) || publicEffectThreatensFieldTarget(opposing) && threat >= 75 ||
                publicEffectSpecialSummons(opposing) && threat >= 70)) return 1085;
          if (!top && incoming && (attack(incoming) >= 2500 || removal(incoming, 'send', false) >= 100)) return 920;
          const shared = controlTrapScore(c, frame, protectedCards, protectedEffects, pressure, incoming);
          return shared !== undefined && shared > 0 ? shared + 700 : -1;
        }
        case C.imperm: {
          if (inDamage || top && !opposing) return -1;
          const best = Math.max(0, ...enemies.map(target => impermTarget(target, opposing)));
          return best > 0 ? 870 + best / 4 : -1;
        }
        case C.crackdown: {
          const sourceInPlay = opposing?.location === MONSTER && assessPublicEffect(opposing, frame).removalStops &&
            enemies.some(e => sameEffectSource(e, opposing) && crackdownTarget(e) >= 90);
          return !face(c) && !inDamage && freeZones > 0 && !chains.some(e => e.owner === 0 && e.card === id) &&
            (threatenedBackrow(c) || sourceInPlay || !ours && (phase === MAIN1 || phase === MAIN2 || inBattle(phase)) ||
              ours && (breakthrough || enemies.some(e => attack(e) >= 2600))) &&
            enemies.some(e => crackdownTarget(e) >= (threatenedBackrow(c) ? 60 : 90)) ? 905 : -1;
        }
        case C.drowning:
          return directThreat && (pressure >= lp || enemyAttackers.length >= 2 ||
            attacker && removal(attacker, 'return', false) >= 90) ? 1200 : -1;
        case C.duster:
          if (live(id, [c]) || maxBackrow() <= 0) return -1;
          return threatenedBackrow(c) || maxBackrow(true) > 0 ||
            backrow.filter(x => backrowValue(x, false) > 0).length >= 2 && (!ours || phase === MAIN2) ? 860 : -1;
        case C.nightmare:
          return lp > 1000 && maxBackrow(true) > 0 && !chains.some(e => e.owner === 0 && e.card === id) &&
            (!face(c) || index === 0 || description === 0) ? 885 : -1;
        case C.evenly:
          return ours && inBattle(phase) && !inDamage &&
            enemyField.length > monsters.length + spells.length + Number(c.location === HAND) ? 1280 : -1;
        case C.raiOh:
          return c.location === MONSTER && this.pendingSpecial && this.pending?.controller === 1 &&
            (!has(C.duality, hand) || attack(detail(this.pending)) >= 2000) ? 925 : -1;
        case C.maxx: {
          if (!graveAvailable || drawProhibited || used(c) || this.ownTax || deckCount <= 5) return -1;
          const summons = chains.filter(e => e.owner === 1 && publicEffectSpecialSummons(e)).length;
          const remainingMain = !ours && phase <= MAIN1;
          if (summons >= 2 || remainingMain && summons === 1) return 835;
          const visibleFollowup = enemies.some(e => face(e) && !disabled(e) && (e.link || removal(e, 'send') >= 80));
          return remainingMain && phase === MAIN1 && !top && visibleFollowup ||
            !ours && phase === MAIN2 && summons === 1 && visibleFollowup && enemyField.length >= 3 ? 835 : -1;
        }
        case C.borreload:
          if (index === 1 || description === 221) return attacker && defender && sameSlot(attacker, c) &&
            damage(c, defender) < enemyLp && stealValue(c, defender) > 0 &&
            (!winsBattle(c, defender) || stealValue(c, defender) >= 115) ? 1250 : -1;
          return !used(c) && enemies.some(e => shrinkValue(e) > 0) ? 1140 : -1;
        case C.borrelsword:
          if (index === 1) return attacker && defender && sameSlot(attacker, c) && face(defender) &&
            (damage(c, defender) < enemyLp || attack(c) <= power(defender)) ? 1240 : -1;
          return !this.doubleAttack.has(slot(c)) &&
            publicDoubleAttackWindow(board, phase, state.turnPlayer, C.borrelsword, new Set(this.attackCounts.keys())) &&
            (ours ? enemies.length > 0 || openDamage < enemyLp : !!attacker) &&
            board.some(x => swordTarget(x, c) > 0) ? 1060 : -1;
        case C.phoenix: case C.cerberus: case C.unicorn:
          return handCount > 0 && (id === C.phoenix ? maxBackrow() > 0 : id === C.cerberus ? enemies.some(cerberusTarget) :
            enemyField.some(x => removal(x, 'return') > 0)) ? 1020 : -1;
        case C.ningirsu:
          if (index === 0) return !this.drawLocked && deckCount > 0 ? 1000 : -1;
          if (index === 2) return specialAllowed && freeZones > 0 &&
            hand.some(x => x.code === C.gren && banished >= 5 || x.code === C.orochi) ? 725 : -1;
          return !used(c, 1) && ownFieldValueForSend() &&
            enemyField.some(x => removal(x, 'send', false) >= 65) ? 980 : -1;
        case C.missus:
          return c.location === GRAVE && own.some(x => x.location === GRAVE && x.attribute === 1) ? 820 : -1;
        case C.linkuriboh: {
          if (chains.some(e => e.owner === 0 && e.card === id)) return -1;
          if (c.location === GRAVE) {
            const tribute = field.some(x => isLevelOne(x) && (isToken(x) || attack(x) <= 700));
            const preparingBattle = inBattle(phase) && !inDamage && pressure >= Math.min(lp, 1600);
            return specialAllowed && tribute && !used(c) && !has(id, field) && (!ours && (phase === END || preparingBattle) ||
              ours && main && buildingBoss && freeZones > 0 && !has(id, extra)) ? 940 : -1;
          }
          if (c.location !== MONSTER || !enemyAttacking || unaffected(enemyAttacking) || attack(enemyAttacking) <= 0)
            return -1;
          const savesAttackedMonster = defender && defender.controller === 0 && !isToken(defender) &&
            (attacks(defender) ? attack(enemyAttacking) >= attack(defender) : attack(enemyAttacking) > power(defender)) &&
            (!liveEater(enemyAttacking) || sameSlot(c, defender));
          return threatensBattle(enemyAttacking) && (!defender || savesAttackedMonster) ? 1090 : -1;
        }
        case C.moon:
          if (c.location === GRAVE) return lp > 500 ? 730 : -1;
          return ours && field.some(x => x.code !== C.falcon && !isToken(x) && enemies.some(e => power(e) >= attack(x))) ? 965 : -1;
        case C.sword:
          if (c.location === GRAVE) return -1;
          if (description === 96) return 1160;
          return field.some(x => !isToken(x) && x.code !== C.falcon && (targeted(x) || enemies.some(e =>
            power(e) >= attack(x) && power(e) < attack(x) + 800))) ? 845 : -1;
        case C.tcboo:
          return !live(id, spells) && !ours && field.every((c, i) => !c.race || field.findIndex(x => x.race === c.race) === i) &&
            (hasDuplicateRace(enemies) || opposing && publicEffectSpecialSummons(opposing)) ? 755 : -1;
        case C.reboot:
          return opposing?.location === SPELL && (c.location !== HAND || lp > 3000) &&
            (traps.has(opposing.card) || cards.some(x => x.controller === 1 && x.code === opposing.card && trapCard(x))) &&
            (winningAttack || assessPublicEffect(opposing, frame).priority >= 95) ? 990 : -1;
        case C.falcon:
          return index === 0 ? 780 : -1;
        default:
          return standardHandTrapScore(c, frame, {
            stopDraw: () => hasLinkLine, protectBoard: !!field.length, preserveLightRoute: false,
            priorityFieldTargets: bosses, breakingBoard: ours && enemies.length > 0,
            minimumAshThreat: 60, minimumFieldThreat: 55,
          }) ?? -1;
      }
    };
    const enemySpell = (includeGrave = false) => opposing &&
      (opposing.location === SPELL || includeGrave && opposing.location === GRAVE) &&
      (knownSpells.has(opposing.card) || opposing.card === 74063034 ||
       cards.some(c => c.controller === 1 && c.location === opposing.location &&
         c.sequence === opposing.sequence && c.code === opposing.card && spellCard(c)) ||
       !traps.has(opposing.card) && publicEffectClearsBackrow(opposing));
    const hasDuplicateRace = (group: Card[]) => group.some((c, i) =>
      face(c) && c.race && group.some((other, j) => j > i && face(other) && other.race === c.race));
    const specialScore = (c: Card) => {
      if (c.location === EXTRA) return extraScore(c);
      if (!ours || !main || !specialAllowed) return -1;
      if (horusReady(c)) {
        const lethal = battleAvailable && !enemies.length && openDamage + attack(c) >= enemyLp;
        if (winningAttack || !payDraw(GRAVE, lethal, r8Available)) return -1;
        return field.filter(levelEightMaterial).length >= 2 && extra.some(x => x.code === C.harbinger || x.code === C.dingirsu) ?
          985 : 1060 + attack(c) / 200;
      }
      if (c.location === HAND && kaijus.has(c.code)) {
        if (winningAttack || turn === 1) return -1;
        if (enemies.some(e => face(e) && kaijus.has(e.code)))
          return freeZones > 0 && !field.some(e => kaijus.has(e.code)) && battleAvailable ? 920 + attack(c) / 100 : -1;
        const threat = Math.max(0, ...enemies.map(kaijuThreat));
        return threat >= 145 ? 1210 + threat / 7 - attack(c) / 60 : -1;
      }
      if (c.code !== C.eater || !canEater || !battleAvailable || phase !== MAIN1 || winningAttack ||
          !payDraw(HAND, !enemies.length && openDamage + (hiddenBanished + 5) * 100 >= enemyLp)) return -1;
      const closing = !enemies.length && damage(c) + 500 + openDamage >= enemyLp;
      return eaterNeeded || closing || grenFuel && !this.tax([HAND]) ? 1110 :
        !this.tax([HAND]) && !monsters.length && !enemies.length && !has(C.boarder, hand) ? 555 : -1;
    };
    const position = (c: Card) => {
      if (isToken(c)) return 4;
      if ([C.eater, C.gren, C.boarder, C.falcon, C.borrelsword, C.borreload].some(id => id === c.code)) return 1;
      return c.code === C.orochi && (!enemies.length || attack(c) >= Math.max(...enemies.map(power))) ? 1 :
        publicBattlePosition({ ...c, attack: attack(c) }, cards, battleAvailable);
    };

    const choose = (o: Choice, reason: string) => {
      if (o.card) {
        const c = detail(o.card);
        this.active = { ...c, description: o.descriptionId ?? o.card.description };
        if (c.code === C.hapi && (o.label === '发动' || o.label === '连锁发动')) this.hapiTargets = [];
        if (ours && phase === MAIN1) this.main1Started = true;
        if (['通常召唤', '特殊召唤', '覆盖怪兽'].includes(o.label)) {
          this.summon = c;
          this.materials = c.location === EXTRA ? xyzBosses.has(c.code) ? xyzMaterials(c.code) : linkPlan(c.code) ?? [] : [];
        }
        if (o.label === '攻击') this.battle = { attacker: c };
      }
      return emit({ value: o.value }, reason, o.card?.code);
    };
    const command = () => {
      const choices = p.choices ?? [];
      if (!choices.length) return fail('Empty command prompt');
      const actions = p.opcode === 16 ? ['连锁发动'] : p.opcode === 10 ? ['攻击', '发动'] :
        ['发动', '通常召唤', '特殊召唤', '覆盖怪兽', '覆盖魔法／陷阱', '改变表示形式'];
      const transitions = p.opcode === 16 ? ['不连锁／继续'] : p.opcode === 10 ? ['进入主要阶段 2', '结束回合'] :
        ['进入战斗阶段', '结束回合', '洗切手牌'];
      for (const o of choices) {
        if (!(o.card ? actions : transitions).includes(o.label)) return fail(`Unexpected command ${o.label}`);
      }
      if (p.opcode === 10) {
        const required = publicRequiredAttack(choices, o => attackValue(detail(o.card!)));
        if (required) return choose(required, 'take the mandatory attack with the best outcome');
      }
      if (p.opcode === 11 && battleAvailable && !monsters.length && !spells.length && enemyField.length >= 2 && has(C.evenly, hand)) {
        const pot = choices.find(o => o.label === '发动' && o.card?.code === C.extravagance &&
          activation(o.card, o.descriptionId) > 0);
        if (pot) return choose(pot, 'open Main Phase 1 with Extravagance while preserving the empty field');
        const battle = choices.find(o => o.label === '进入战斗阶段');
        if (battle) return choose(battle, 'enter battle with an empty field for Evenly Matched');
      }
      const forced = choices.filter(o => o.card?.forced);
      if (p.forced && !forced.length) return fail('Missing mandatory chain candidate');
      const uncovered = forced.filter(o => {
        const c = o.card!;
        const spReturn = c.code === C.sp && phase === END && (o.descriptionId ?? c.description) === 0;
        return !mandatoryEffects.has(c.code) && !spReturn;
      });
      if (uncovered.length)
        return fail(`Uncovered mandatory chain cards ${uncovered.map(o => o.card!.code).join(', ')}`);
      const candidates = forced.length ? forced : choices;
      const order = ranked(candidates, o => {
        if (!o.card) return -1;
        const c = detail(o.card);
        switch (o.label) {
          case '发动': case '连锁发动': return activation(o.card, o.descriptionId);
          case '通常召唤': return normalScore(c);
          case '特殊召唤': return specialScore(c);
          case '覆盖怪兽':
            if (c.code === C.dyna) return ours && main && !this.normalSummoned && !winningAttack &&
              enemies.filter(isSpecial).length >= 2 && dynaFlipGain() >= 115 && !field.some(isSpecial) ? 850 : -1;
            return ours && !this.goats && !monsters.length && c.code !== C.gren && c.code !== C.eater &&
              !(c.code === C.orochi && canOrochi) && !normalBodies.has(c.code) && pressure >= lp ? 500 : -1;
          case '覆盖魔法／陷阱':
            return canSet(c) ? 475 + (c.code === C.waking && has(C.falcon, extra) ? 40 : 0) +
              (c.code === C.imperm || c.code === C.crackdown || c.code === C.judgment ? 20 : 0) : -1;
          case '改变表示形式': {
            const wanted = position(c);
            return enabled(c) && wanted !== c.position && (wanted === 1 && battleAvailable ||
              wanted === 4 && !isToken(c) && enemies.some(e => power(e) > attack(c))) ? 600 : -1;
          }
          case '攻击': return attackValue(c);
          default: return -1;
        }
      });
      if (order[0]?.score > 0) {
        const best = order[0].item;
        return choose(best, best.label === '攻击' ? 'take lethal damage or remove the strongest reachable blocker' :
          `choose ${best.label} for ${best.card!.code} (priority ${Math.round(order[0].score)})`);
      }
      if (forced.length) return choose(candidates[0], 'resolve the covered mandatory chain effect');
      if (p.opcode === 16) {
        const pass = choices.find(o => !o.card && o.value === -1);
        return pass ? choose(pass, 'hold interactions for a better window') : fail('No covered chain response');
      }
      const goToBattle = battleAvailable && phase === MAIN1 && field.some(c => attackReady(c) &&
        attackValue({ ...c, direct: enemies.length === 0 }) > 0);
      const next = (goToBattle ? choices.find(o => o.label === '进入战斗阶段') : undefined) ??
        choices.find(o => o.label === '进入主要阶段 2' || o.label === '结束回合') ??
        choices.find(o => o.label === '进入战斗阶段');
      return next ? choose(next, 'advance the native phase') : fail('No covered phase transition');
    };

    const searchValue = (c: Card) => {
      if (c.controller !== 0 || c.location !== DECK || c.code === 0) return -Infinity;
      const duplicate = hand.filter(x => x.code === c.code).length;
      if (c.code === C.gren && banished >= 5 && !monsters.some(x => x.code === C.gren))
        return 730 + attack(c) / 8 - duplicate * 350;
      if (c.code === C.desires && deckCount > 12 && !used({ ...c, location: SPELL })) return 830 - duplicate * 470;
      if (c.code === C.boarder && !monsters.length && !this.normalSummoned && (!battleAvailable || !breakthrough))
        return 820 - duplicate * 480;
      if (c.code === C.feather && backrow.length) return 780 + backrow.length * 45 - duplicate * 400;
      if (c.code === C.imperm || c.code === C.crackdown) return 740 - duplicate * 220;
      if (c.code === C.demise && spells.length < 4 && handCount <= 2) return 735 - duplicate * 320;
      if (c.code === C.waking && has(C.falcon, extra)) return 640 - duplicate * 390;
      if (c.code === C.upstart) return 620 - duplicate * 150;
      if (c.code === C.duality || c.code === C.eater || c.code === C.orochi) return 200 - duplicate * 100;
      return (trapCard(c) ? 540 : 390) + reserveInterruptionValue(c, frame) - duplicate * 150;
    };
    const eaterCost = this.summon?.code === C.eater && hint === HINT.remove;
    const orochiCost = source === C.orochi && sourceEffect === 1 && hint === HINT.remove;
    const linkCost = hint === HINT.link && this.summon !== undefined && !!linkRules[this.summon.code];
    const xyzCost = this.summon !== undefined && xyzBosses.has(this.summon.code) &&
      (hint === HINT.xyz || p.cards?.length && p.cards.every(c => c.controller === 0 && c.location === MONSTER));
    // A destruction replacement can detach during the resolution of a different card's effect.
    const overlayOffers = [...(p.cards ?? []), ...(p.selected ?? [])];
    const overlayCost = (hint === HINT.detach || source !== undefined && xyzBosses.has(source)) &&
      overlayOffers.length > 0 && overlayOffers.every(c => c.controller === 0 && (c.location & OVERLAY) !== 0);
    const latestSwordsman = this.active?.code === C.borrelsword ? at(this.active) : field.find(c => c.code === C.borrelsword);
    const selectValue = (raw: Card): number => {
      const c = detail(raw);
      if (hint === HINT.attackTarget && attacker?.controller === 0 && p.opcode === 15 && p.cards &&
          p.cards.every((x): x is Card & { sequence: number } => x.sequence !== undefined) &&
          isBattleAttackTargetPrompt(ours, inBattle(phase), chains.length, p.min ?? 0, p.max ?? 0, p.cards))
        return battleValue(attacker, c);
      if (eaterCost || orochiCost) return orochiCost && c.location !== EXTRA ? -Infinity : banishCost(c);
      if (overlayCost && c.controller === 0 && (c.location & OVERLAY))
        return (graveAvailable && HORUS_BODIES.has(c.code) ? (sarcophagusUp ? 500 : 280) :
          graveAvailable && c.code === C.orochi ? 240 : 10) - (c.baseAttack ?? c.attack ?? printedAttack[c.code] ?? 0) / 100;
      if (this.summon && kaijus.has(this.summon.code) && (hint === HINT.release || hint === HINT.remove || p.opcode === 20))
        return kaijuThreat(c);
      if (source === C.tradeIn && (hint === HINT.discard || hint === HINT.grave)) return discardEight(c);
      if (source !== undefined && (HORUS_BODIES.has(source) || source === C.sarcophagus)) {
        const score = horusSelection(c, source, hint, frame, horusContext);
        if (score !== undefined) {
          if (source === C.hapi && c.controller === 1 && c.location === GRAVE) return publicGraveRemovalValue(c, frame);
          if (source === C.imsety && c.controller === 1 && [MONSTER, SPELL].includes(c.location)) return sendThreat(c);
          return score;
        }
      }
      if (source === C.called && hint === HINT.remove && c.controller === 1 && c.location === GRAVE) {
        const named = calledTarget({ code: C.called, controller: 0, location: SPELL }, lastEnemyEffect);
        return publicGraveRemovalValue(c, frame) + (c.code === named ? 1000 : 0) +
          (lastEnemyEffect?.targets?.some(t => sameSlot(t, c)) ? 40 : 0);
      }
      if (source === C.harbinger && hint === HINT.faceup && c.controller === 0 && isXyz(c))
        return c.location === MONSTER ? ownFieldValue(c) : (c.baseAttack ?? attack(c));
      if (source === C.dingirsu) {
        if (hint === HINT.grave && c.controller === 1 && [MONSTER, SPELL].includes(c.location)) return sendThreat(c);
        if (hint === HINT.xyz && c.controller === 0 && c.location === BANISHED) return c.code === C.orochi ? 700 : attack(c);
      }
      if (source === C.zeus && hint === HINT.xyz && c.controller === 0 && [HAND, DECK, EXTRA].includes(c.location)) {
        if (c.location === EXTRA) return banishCost(c) - 600;
        return c.code === C.orochi || HORUS_BODIES.has(c.code) && sarcophagusUp ? 700 :
          c.location === DECK ? 160 : discardValue(c) - 150;
      }
      if (source === C.typhon && hint === HINT.returnHand && c.location === MONSTER)
        return c.controller === 1 ? Math.max(removal(c, 'return', false), 0) + power(c) / 50 : -500 - ownFieldValue(c);
      if (source === C.sp) {
        if (hint === HINT.toField && c.controller === 0 && c.location === BANISHED) return ownFieldValue(c);
        if (hint === HINT.remove || hint === HINT.fieldFirst)
          return sourceEffect === 1 ? spEscape(c) : c.controller === 1 ? spTarget(c) : -500 - ownFieldValue(c);
      }
      if (source === C.accesscode) {
        if (hint === HINT.target && c.controller === 0 && [GRAVE, BANISHED].includes(c.location))
          return ((c.link ?? linkRules[c.code]?.rating) ?? 0) * 1000;
        if (hint === HINT.remove && c.controller === 0 && [GRAVE, MONSTER].includes(c.location))
          return c.attribute && this.accessAttributes.has(c.attribute) ? -Infinity : -accessCostValue(c);
        if (hint === HINT.destroy && c.controller === 1 && [SPELL, MONSTER].includes(c.location))
          return accessTarget(c);
      }
      if (source === C.jizukiru && hint === HINT.destroy && [SPELL, MONSTER].includes(c.location))
        return c.controller === 1 ? removal(c, 'destroy', false) : -ownFieldValue(c);
      if (source === C.duality && hint === HINT.hand) return searchValue(c);
      if (source === C.waking && hint === HINT.summon && c.controller === 0 && [EXTRA, DECK].includes(c.location))
        return c.code === C.falcon ? 10000 : Math.min(5000, (c.location === EXTRA ? 600 : 0) + attack(c));
      if (source === C.orochi && sourceEffect === 1 && hint === HINT.destroy && c.location === MONSTER && face(c))
        return c.controller === 1 ? Math.max(0, orochiDestroyValue(c)) : -ownFieldValue(c);
      if (source === C.crackdown && (hint === HINT.control || hint === HINT.target))
        return crackdownTarget(c);
      if (source === CREATURE_SWAP && hint === HINT.control && c.controller === 0 && c.location === MONSTER)
        return -ownFieldValue(c);
      if (source === C.imperm && [HINT.faceup, HINT.negate, HINT.target].some(id => id === hint) &&
          c.controller === 1 && c.location === MONSTER && face(c)) return impermTarget(c, lastEnemyEffect);
      if ((source === C.nightmare || source === C.duster || source === C.phoenix) && hint === HINT.destroy) {
        if (c.controller === 1 && c.location === SPELL) return backrowValue(c, false);
        if (c.controller === 0 && c.location === SPELL && source !== C.phoenix) return -500 - ownFieldValue(c);
        return -Infinity;
      }
      if (source === C.cerberus && hint === HINT.destroy) return monsterTarget(c, 'destroy');
      if (source === C.unicorn && hint === HINT.deck && [MONSTER, SPELL].includes(c.location))
        return c.controller === 1 ? removal(c, 'return') : -500 - ownFieldValue(c);
      if (source === C.ningirsu && hint === HINT.grave && [MONSTER, SPELL].includes(c.location))
        return c.controller === 1 ? removal(c, 'send', false) : -ownFieldValue(c);
      if (source === C.ningirsu && hint === HINT.summon && c.controller === 0 && c.location === HAND)
        return c.code === C.boarder ? -Infinity : attack(c);
      if (source === C.missus && hint === HINT.hand && c.controller === 0 && c.location === GRAVE)
        return c.code === C.maxx ? 950 : c.code === C.missus ? 800 : 150 + attack(c);
      if (source === C.linkuriboh && (this.active?.location === GRAVE || resolving?.location === GRAVE ||
          hint === HINT.release || hint === HINT.grave) && c.controller === 0 && c.location === MONSTER && isLevelOne(c))
        return materialValue(c) + (defender && sameSlot(c, defender) ? 10 : 0);
      if (source === C.borreload && (hint === HINT.faceup || hint === HINT.target))
        return c.controller === 1 ? shrinkValue(c) : -500 - ownFieldValue(c);
      if (source === C.borrelsword && latestSwordsman && hint === HINT.position)
        return swordTarget(c, latestSwordsman);
      if ((source === C.moon && hint === HINT.equip || source === C.sword && hint === HINT.faceup) &&
          c.controller === 0 && c.location === MONSTER && face(c))
        return c.code === C.falcon || isToken(c) ? -500 : ownsTargetValue(c);
      if (source === C.evenly && hint === HINT.remove && c.controller === 0 && [MONSTER, SPELL].includes(c.location))
        return -ownFieldValue(c);
      if ((source === C.tcboo || source === GOZEN || source === RIVALRY) && hint === HINT.grave && c.controller === 0 && c.location === MONSTER)
        return -ownFieldValue(c);
      if (source === C.reboot && hint === HINT.set && c.controller === 0 && c.location === DECK && trapCard(c))
        return valueOfSet(c);
      return -Infinity;
    };
    const ownsTargetValue = (c: Card) => Number(targeted(c)) * 350 + Number(attackReady(c)) * 200 +
      Number(blockers.some(e => power(e) >= attack(c))) * 120 + ownFieldValue(c) / 10;
    const valueOfSet = (c: Card) => c.code === C.waking && has(C.falcon, extra) ? 300 :
      c.code === C.imperm || c.code === C.crackdown ? 250 : 120 + reserveInterruptionValue(c, frame);
    const pickCards = () => {
      const { cards: offered, min, max, selected } = p;
      if (!offered || min === undefined || max === undefined || !Number.isInteger(min) || !Number.isInteger(max) ||
          min < 0 || max < min) return fail('Malformed card selection');
      const toggle = p.opcode === 26;
      if (toggle && !selected) return fail('Missing toggle selection history');
      if (linkCost || xyzCost) {
        const committed = (selected ?? []).map(detail);
        const candidates = [...committed, ...offered.map(detail)];
        const allowedMin = toggle ? 0 : min, allowedMax = toggle ? 7 : max;
        const planned = this.materials;
        const stillAvailable = planned.length > 0 && planned.length >= allowedMin && planned.length <= allowedMax &&
          planned.every(m => candidates.some(c => sameMaterial(c, m))) &&
          committed.every(c => planned.some(m => sameMaterial(m, c)));
        const expected = linkCost ? planned.length :
          this.summon?.code === C.zeus ? 1 :
          this.summon?.code === C.typhon ? (typhonAltAllowed ? 1 : 2) : 2;
        const group = stillAvailable ? planned : linkCost ? linkPlan(this.summon!.code, candidates, committed, allowedMin, allowedMax) :
          xyzMaterials(this.summon!.code, candidates, committed);
        if (!group || xyzCost && (group.length !== expected || group.length < allowedMin || group.length > allowedMax ||
            !committed.every(c => group.some(m => sameMaterial(m, c)))))
          return fail(`No covered summon materials (${offered.map(c => `${c.code}@${slot(c)}`).join(', ')})`);
        this.materials = group;
        if (toggle && committed.length === group.length)
          return p.finishable ? emit({ cancel: true }, 'confirm the planned summon materials') : fail('Native material group cannot finish');
        const indices = ranked(offered, raw => {
          const c = detail(raw);
          return group.some(m => sameMaterial(m, c)) ? materialValue(c) : -Infinity;
        }).filter(x => x.score > -Infinity).slice(0, toggle ? 1 : group.length).map(x => x.index);
        if (!indices.length) return fail('Native material prompt has no usable continuation');
        return emit({ indices }, linkCost ? 'select the planned Link materials' : 'select the planned Xyz materials', offered[indices[0]].code);
      }
      if (toggle && p.finishable && eaterCost && selected!.length >= 5)
        return emit({ cancel: true }, 'confirm exactly five face-down banish costs');
      if (toggle && p.finishable && overlayCost && selected!.length >= min)
        return emit({ cancel: true }, 'confirm the offered detach cost');
      const isGozen = source === GOZEN || live(GOZEN, allBackrow);
      const isRivalry = source === RIVALRY || live(RIVALRY, allBackrow);
      const isTcboo = source === C.tcboo || live(C.tcboo, allBackrow);
      const floodgatePool = [...(selected ?? []), ...offered];
      if (toggle && hint === HINT.grave && (isGozen || isRivalry || isTcboo) &&
          floodgatePool.length > 0 && floodgatePool.every(c => c.controller === 0 && c.location === MONSTER)) {
        if (p.finishable) return emit({ cancel: true }, 'confirm floodgate subgroup send-to-grave selection');
        const committed = selected!.map(detail);
        const unselected = offered.map((raw, index) => ({ raw, item: detail(raw), index }))
          .filter(x => !committed.some(s => sameSlot(s, x.item)));
        const fixedKept = field.filter(f => !committed.some(s => sameSlot(s, f)) && !unselected.some(u => sameSlot(u.item, f)));
        const extractBits = (vals: number[]) => {
          const bits = new Set<number>();
          for (let v of vals) {
            while (v > 0) {
              const b = v & -v;
              bits.add(b);
              v ^= b;
            }
          }
          return [...bits];
        };
        let toSend: typeof unselected = [];
        if (isGozen || isRivalry) {
          const getMask = (c: Card) => (isGozen ? c.attribute : c.race) ?? 0;
          const bits = extractBits([...fixedKept, ...unselected.map(x => x.item)].map(getMask));
          let bestKeepScore = -Infinity;
          for (const bit of bits) {
            if (!fixedKept.every(f => (getMask(f) & bit) !== 0)) continue;
            const kept = unselected.filter(x => (getMask(x.item) & bit) !== 0);
            const drop = unselected.filter(x => (getMask(x.item) & bit) === 0);
            if (!drop.length || committed.length + drop.length > max) continue;
            const keepScore = kept.reduce((sum, x) => sum + ownFieldValue(x.item), 0);
            if (keepScore > bestKeepScore) {
              bestKeepScore = keepScore;
              toSend = drop;
            }
          }
        } else if (isTcboo) {
          const byRace = new Map<number, typeof unselected>();
          for (const u of unselected) {
            const r = u.item.race ?? 0;
            const arr = byRace.get(r) ?? [];
            arr.push(u);
            byRace.set(r, arr);
          }
          for (const [r, group] of byRace) {
            const sorted = [...group].sort((a, b) => ownFieldValue(b.item) - ownFieldValue(a.item));
            const fixedHas = fixedKept.some(f => (f.race ?? 0) === r);
            toSend.push(...(fixedHas ? sorted : sorted.slice(1)));
          }
        }
        const pickPool = toSend.length ? toSend : unselected;
        const pick = [...pickPool].sort((a, b) => ownFieldValue(a.item) - ownFieldValue(b.item) || a.index - b.index)[0];
        if (!pick) return fail('No legal floodgate send-to-grave candidate');
        return emit({ indices: [pick.index] }, 'select floodgate subgroup card to send to grave', pick.item.code);
      }
      if (source === C.sp && sourceEffect !== 1 && expandFieldFirstSelection(p, hint)) {
        const bestField = Math.max(0, ...offered.map(c => spTarget(detail(c))));
        if (cards.some(c => c.location === GRAVE && spTarget(c) >= Math.max(78, bestField + 15)))
          return emit({ cancel: true }, 'open the complete pool for the stronger graveyard target');
      }
      const handDiscard = source !== C.tradeIn && source !== C.sarcophagus && (hint === HINT.discard ||
        source === C.demise && phase === END && hint === HINT.grave) &&
        offered.every(c => c.controller === 0 && c.location === HAND);
      let priority = ranked(offered, handDiscard ? c => discardValue(detail(c)) : selectValue)
        .filter(x => x.score > -Infinity && (!toggle || !selected!.some(c =>
          sameSlot(c, x.item) && (!overlayCost || c.position === x.item.position))));
      if (eaterCost && priority.filter(x => x.item.location === EXTRA).length >= (toggle ? 5 - selected!.length : 5))
        priority = priority.filter(x => x.item.location === EXTRA);
      let count = toggle ? 1 : eaterCost ? Math.max(min, Math.min(max, 5)) : min;
      if (!toggle && source === C.duster && hint === HINT.destroy)
        count = Math.max(min, Math.min(max, priority.filter(x => x.score > 0).length));
      if (priority.length === 0 || count > priority.length)
        return fail(`Uncovered or insufficient card selection (${offered.map(c => `${c.code}@${slot(c)}`).join(', ')})`);
      const picks = priority.slice(0, count);
      const first = picks[0]?.item;
      if (first && source === C.waking && hint === HINT.summon) this.summon = detail(first);
      if (first && source === C.moon && hint === HINT.equip) this.moonTarget = first;
      if (first && source === C.accesscode && hint === HINT.remove) this.accessCost = detail(first);
      if (source === C.hapi && hint === HINT.deck) this.hapiTargets = picks.map(pick => detail(pick.item));
      return emit({ indices: picks.map(x => x.index) }, eaterCost || orochiCost ? 'banish expendable cards face-down' :
        handDiscard ? 'discard the lowest-value hand cards' :
          `select using native hint ${hint}`, first?.code);
    };

    switch (p.opcode) {
      case 10: case 11: case 16: return command();
      case 12: {
        const code = promptCode, description = p.description ?? p.card?.description;
        if (!code || description === undefined || !Number.isInteger(description) || description < 0)
          return fail('Missing optional effect context');
        const dingirsu = code === C.dingirsu;
        const location = p.card?.location ?? (dingirsu ? MONSTER : undefined);
        const candidates = own.filter(c => c.code === code && ![DECK, EXTRA].includes(c.location) &&
          (location === undefined || c.location === location));
        const payable = dingirsu && description === 96 ? candidates.filter(c => overlayCount(c) > 0) : [];
        const summon = description === 221 ? this.pending : undefined;
        const link = chains.findLast(e => e.owner === 0 && e.card === code && e.description === description);
        const card = p.card ? { ...p.card, code } :
          candidates.find(c => summon?.code === code && sameSlot(c, summon)) ??
          candidates.find(c => link && c.location === link.location && c.sequence === link.sequence) ??
          (candidates.length === 1 ? candidates[0] : payable.length === 1 ? payable[0] : undefined);
        if (!card) return fail(`Cannot identify optional effect instance for ${code}/${description}`);
        if (activation(card, description) > 0)
          return choose({ value: 1, label: '发动', card, descriptionId: description }, 'accept the optional effect');
        return emit({ value: 0 }, 'decline the optional effect', code);
      }
      case 13:
        if (p.description === 30 && attacker?.controller === 0)
          return emit({ value: (enemies.length ? enemies.some(e => battleValue(attacker, e) > 0) : damage(attacker) > 0) ? 1 : 0 },
            'reassess the native attack replay');
        if (p.description === 31 && attacker?.controller === 0)
          return emit({ value: directValue(attacker) > Math.max(-1, ...enemies.map(e => battleValue(attacker, e))) ? 1 : 0 },
            'compare the direct attack against available targets');
        if (p.description === C.macro * 16) return emit({ value: 0 }, 'decline the optional Helios summon');
        if (p.description === C.phoenix * 16 + 1 || p.description === C.cerberus * 16 + 1 || p.description === C.unicorn * 16 + 1)
          return emit({ value: drawProhibited || deckCount === 0 ? 0 : 1 }, 'decide the Knightmare co-link draw');
        if (p.description === C.imsety * 16 + 2)
          return emit({ value: drawProhibited || deckCount === 0 ? 0 : 1 }, 'take Imsety’s optional draw');
        if (p.description === C.jizukiru * 16 + 1)
          return emit({ value: enemyField.some(x => removal(x, 'destroy', false) > 0) ? 1 : 0 }, 'decide Jizukiru’s optional destruction');
        if (this.summon && [C.dingirsu, C.typhon, C.zeus].some(id => id === this.summon?.code) &&
            p.description === this.summon.code * 16) {
          const useAlt = this.summon.code === C.typhon
            ? typhonAltAllowed && this.materials.length === 1
            : this.materials.length === 1;
          return emit({ value: useAlt ? 1 : 0 }, 'choose the planned alternate Xyz summon');
        }
        if (p.description === C.reboot * 16) return emit({ value: 1 }, 'set a trap from deck after Red Reboot');
        if (p.description === C.nightmare * 16 && (source === C.nightmare || has(C.nightmare, spells)))
          return emit({ value: lp > 1000 && maxBackrow(true) > 0 && !chains.some(e => e.owner === 0 &&
            e.card === C.nightmare && e.description === C.nightmare * 16) ? 1 : 0 }, 'decide the Unending Nightmare destruction');
        return fail(`Uncovered confirmation ${p.description ?? '-'}`);
      case 14: {
        if (p.choices?.length === 1) return emit({ value: p.choices[0].value }, 'resolve the sole native option');
        const option = (id: number, ...order: number[]) => order.map(index =>
          p.choices?.find(o => (o.descriptionId ?? Number(o.label)) === id * 16 + index)).find(o => o !== undefined);
        const preferredStorm = Number(stormValue(1) >= stormValue(0));
        const dingirsuSend = enemyField.some(c => sendThreat(c) > 0);
        const hapiDeck = this.hapiTargets.length > 0 && this.hapiTargets.some(c => c.controller === 1);
        const branches = [
          { choice: deckCount >= 2 ? option(C.extravagance, 1, 0) : option(C.extravagance, 0, 1),
            reason: 'banish up to six random Extra Deck cards for Extravagance' },
          { choice: option(C.storm, preferredStorm, 1 - preferredStorm), reason: 'clear the higher-threat side of the opposing field' },
          { choice: dingirsuSend ? option(C.dingirsu, 1, 2) : option(C.dingirsu, 2, 1),
            reason: 'send an opposing threat or attach a banished Machine' },
          { choice: hapiDeck ? option(C.hapi, 3, 2) : option(C.hapi, 2, 3), reason: 'choose where Hapi returns the selected cards' },
          { choice: option(C.moon, Number(deckCount <= 2), Number(deckCount > 2)),
            reason: 'place Moon Mirror Shield for the next draw or preserve deck capacity' },
        ];
        const branch = branches.find(entry => entry.choice);
        if (branch?.choice) return emit({ value: branch.choice.value }, branch.reason);
        return fail('Uncovered effect option');
      }
      case 15: case 26: return pickCards();
      case 20: {
        if (this.summon && kaijus.has(this.summon.code)) return pickCards();
        const offered = p.cards ?? [];
        const need = Math.max(1, p.min ?? 1), limit = Math.min(offered.length, Math.max(1, p.max ?? offered.length));
        if (!offered.length || limit < 1) return fail('Uncovered tribute selection');
        const groups = new Map<number, { indices: number[]; cost: number }>([[0, { indices: [], cost: 0 }]]);
        for (const [index, raw] of offered.entries()) {
          const c = detail(raw), weight = Math.max(1, raw.tribute ?? c.tribute ?? 1);
          const itemCost = 10 + (c.attack ?? 0) / 100 + (c.code === C.gren ? 1000 : 0);
          for (const [total, g] of [...groups]) {
            if (g.indices.length >= limit) continue;
            const key = Math.min(need, total + weight);
            const next = { indices: [...g.indices, index], cost: g.cost + itemCost };
            const old = groups.get(key);
            if (!old || next.indices.length < old.indices.length ||
                (next.indices.length === old.indices.length && next.cost < old.cost)) groups.set(key, next);
          }
        }
        const best = groups.get(need);
        if (best) return emit({ indices: best.indices }, 'select weighted tribute materials');
        if (p.cancelable) return emit({ cancel: true }, 'cancel unpayable tribute selection');
        return fail('Uncovered tribute selection');
      }
      case 23: {
        const cards = p.cards ?? [], mandatory = p.mandatory ?? [], target = p.target ?? 0;
        const min = p.min ?? 0, max = p.max ?? 0, mode = p.mode ?? 0;
        if (target <= 0 || !Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 ||
            (mode === 0 && max > 0 && max < min) || (mode !== 0 && mode !== 1)) return fail('Malformed SELECT_SUM prompt');
        const cap = mode === 0 && max > 0 ? Math.min(max, cards.length) : cards.length;
        type Sum = { indices: number[]; total: number; floor: number; least: number; cost: number };
        let sums = new Map<string, Sum>([['0', { indices: [], total: 0, floor: 0, least: Infinity, cost: 0 }]]);
        for (const [i, card] of [...mandatory, ...cards].entries()) {
          const fixed = i < mandatory.length;
          const u = (card.parameter ?? card.level ?? 1) >>> 0;
          const scalar = (u & 0x80000000) !== 0;
          const low = scalar ? (u & 0x7fffffff) : (u & 0xffff);
          const high = scalar ? 0 : (u >>> 16);
          const values = mode === 0 ? [...new Set([low, high].filter(Boolean))] : [Math.max(low, high)];
          const next = fixed ? new Map<string, Sum>() : new Map(sums);
          for (const sum of sums.values()) {
            if (!fixed && sum.indices.length >= cap) continue;
            for (const value of values) {
              const total = sum.total + value;
              const floor = sum.floor + (high ? Math.min(low, high) : low);
              const least = Math.min(sum.least, high ? Math.min(low, high) : low);
              if (mode === 0 ? total > target : floor - least >= target) continue;
              const indices = fixed ? sum.indices : [...sum.indices, i - mandatory.length];
              const cost = sum.cost + (fixed ? 0 : 1 + ((detail(card).attack ?? 0) / 100));
              const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
              if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, { indices, total, floor, least, cost });
            }
          }
          sums = next;
        }
        const best = [...sums.values()].filter(s => mode === 0
          ? s.total === target && (s.indices.length >= min || (!s.indices.length && mandatory.length > 0))
          : s.total >= target).sort((a, b) => a.indices.length - b.indices.length || a.cost - b.cost)[0];
        if (!best) return fail('No legal SELECT_SUM group');
        return emit({ indices: best.indices }, 'select legal SELECT_SUM materials');
      }
      case 22: {
        if (source !== C.gameciel && source !== C.jizukiru || !p.cards?.length || p.count === undefined || p.count <= 0)
          return fail('Uncovered counter allocation');
        let remaining = p.count;
        const allocation = p.cards.map(c => {
          const count = Math.min(remaining, c.available ?? 0);
          remaining -= count;
          return count;
        });
        return remaining === 0 ? emit({ counts: allocation }, 'pay the native Kaiju counter cost') : fail('Insufficient Kaiju counters');
      }
      case 18: case 24: {
        const count = p.count === undefined ? 0 : Math.max(1, p.count);
        if (!count || !Number.isInteger(count) || !p.places || p.places.length < count) return fail('Malformed place selection');
        const link = this.summon && linkRules[this.summon.code];
        const zones = ranked(p.places, z => {
          if (z.controller !== 0)
            return this.summon && kaijus.has(this.summon.code) && z.location === MONSTER ? (z.sequence === 0 || z.sequence === 4 ? 65 : 30) : -1000;
          if (z.location === SPELL) return ([90, 80, 60, 70, 85, 95, 0, 0][z.sequence] ?? 0) -
            Number(this.impermColumns.has(z.sequence)) * 2000 -
            Number(backrow.some(x => x.sequence === 4 - z.sequence && !face(x))) * 40;
          if (z.location !== MONSTER) return -1000;
          if (link) {
            if (z.sequence < 5) return 100 - Math.abs(2 - z.sequence);
            if (count === 1 && (this.summon?.code === C.linkuriboh || this.summon?.code === C.spider) &&
                board.some(c => c.controller === 0 && (c.sequence ?? 0) >= 5 && !this.materials.some(m => sameSlot(m, c)))) return 75;
            if (this.summon?.code === C.missus) {
              const pointed = z.sequence === 5 ? [0, 2] : [2, 4];
              const arrows = pointed.filter(sequence => !monsters.some(c => c.sequence === sequence &&
                !isSheep(c) && !this.materials.some(m => sameSlot(m, c)))).length;
              return 200 + arrows * 20 + Number(z.sequence === 5);
            }
            return 200 + Number(z.sequence === 5);
          }
          if (source === C.scapegoat) return [97, 99, 95, 98, 96][z.sequence] ?? 0;
          return [100, 77, 70, 75, 98][z.sequence] ?? 0;
        });
        return emit({ indices: zones.slice(0, count).map(x => x.index) }, 'choose offered edge, Link or backrow zones');
      }
      case 19: {
        if (!p.code || !p.choices?.length) return fail('Missing battle position options');
        const c = this.summon?.code === p.code ? this.summon : own.find(x => x.code === p.code) ??
          { code: p.code, controller: 0, location: MONSTER };
        const preferred = position(c);
        const chosen = [preferred, preferred === 4 ? 1 : 4, 8, 2]
          .map(value => p.choices!.find(o => o.value === value)).find(o => o !== undefined);
        return chosen ? emit({ value: chosen.value }, 'choose the incoming monster position', c.code) :
          fail('No covered battle position');
      }
      case 21: case 25:
        if (!p.cards?.length) return fail('Missing sort candidates');
        return emit({ indices: ranked(p.cards, c => c.code === C.waking ? 3 : c.code === C.ningirsu ? 2 : 0)
          .map(x => x.index) }, 'order the native simultaneous candidates');
      case 132:
        if (p.choices?.some(o => o.value === 2)) return emit({ value: 2 }, 'choose the opening rock-paper-scissors action');
        return fail('Missing rock-paper-scissors options');
      default: return fail('Unsupported native prompt');
    }
  }
}
