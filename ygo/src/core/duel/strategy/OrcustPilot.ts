import { CardPolicy } from './SharedCardPolicy.ts';
import { planLinkMaterials, hasLinkSummonZone, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import type { NativePrompt } from '../NativeDuelClient';
import { sourceFieldSendable } from '../SourceSelection.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, solveSelectSum } from './SharedPilotGuardrails.ts';
import { HORUS, HORUS_BODIES, horusActivation, horusSelection, horusSummon } from './SharedHorusEngine.ts';
import {
  publicEffectSpecialSummons,
  publicEffectRevivesFromGrave,
  publicEffectSummonsSource,
  publicEffectClearsBoard,
  publicMonsterTargetable,
  publicSelectionDetails,
  choosePublicCounter,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
  publicGraveRemovalValue,
  publicBanishEngine,
  publicBanishTriggerValue,
  publicRemovalWindowValue,
  publicPendingRemovalTargets,
  publicBattleAttackValue,
  publicBattlePosition,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
  BanishFloodgateTracker,
  HAND_TRAPS,
  DRAW_HAND_TRAPS,
  NAMED_COUNTERS,
  isDrawTax,
  standardHandTrapScore,
  namedStarterProtection,
  calledEffectTarget,
  calledRevivalTargetInstance,
  drawInterruptionCounterTarget,
  drawHandTrapScore,
  graveInterruptionScore,
  graveInterruptionTargetValue,
  additionalHandTrapScore,
  boardSpellScore,
  controlTrapScore,
  DD_CROW,
  utilityPlans,
  utilitySelection,
  expandFieldFirstSelection,
  type UtilityCard,
} from './SharedUtilityPolicy.ts';

export const ORCUST = {
  // Core Orcust Main Deck
  knightmare: 4055337,
  harp: 57835716,
  cymbal: 21441617,
  wand: 93920420,
  girsu: 69811710,
  babel: 90351981,
  crescendo: 703897,
  orcustReturn: 26845680, // 自奏圣乐的主音
  // Phantom Knights engine
  cloak: 90432163,
  boots: 36426778,
  brigandine: 98827725,
  fogBlade: 25542642, // 幻影雾剑
  // Trickstar & Sky Striker & Starter engines
  carobein: 98169343,
  candina: 61283655,
  lightStage: 35371948,
  engage: 63166095,
  eagleBooster: 25733157,
  drones: 52340444,
  dronesToken: 52340445,
  armageddon: 28985331,
  scrapRecycler: 4334811,
  destrudo: 5560911,
  jetSynchron: 9742784,
  rota: 32807846,
  terraforming: 73628505,
  foolish: 81439173, // 愚蠢的埋葬
  // Handtraps in deck
  belle: 73642296, // 屋敷童
  // Extra Deck
  savage: 27548199,
  riser: 68431965,
  dingirsu: 93854893,
  borrelsword: 85289965,
  longirsu: 76145142,
  enlilgirsu: 74820316,
  bardiche: 26692769,
  phoenix: 2857636,
  unicorn: 38342335,
  galatea: 30741503,
  galateaI: 48835607,
  halq: 50588353,
  kagari: 63288573,
  mermaid: 3679218,
  almiraj: 60303245,
  ip: 65741786,
  sp: 29301450, // S：P小夜骑士
  // Modern Horus & 2025 Orcust optional support
  worldCrown: 27918365,
  worldSuccession: 99674361,
  pankratops: 82385847,
  phantazmay: 78661338,
  lancea: 34267821,
  mindControl: 37520316,
  worldToken: 69811711,
  linkuriboh: 41999284,
  accesscode: 86066372,
  imsety: HORUS.imsety,
  hapi: HORUS.hapi,
  duamutef: HORUS.duamutef,
  qebehsenuef: HORUS.qebeh,
  sarcophagus: HORUS.sarcophagus,
} as const;

const M = ORCUST;
const orcustMonsters = new Set<number>([M.knightmare, M.harp, M.cymbal, M.girsu, M.galatea, M.galateaI, M.longirsu, M.enlilgirsu, M.dingirsu]);
const bosses = new Set<number>([M.savage, M.dingirsu, M.bardiche, M.borrelsword, M.accesscode, M.enlilgirsu, M.longirsu, M.ip, M.sp]);
const starters = new Set<number>([M.lightStage, M.candina, M.engage, M.drones, M.armageddon, M.scrapRecycler, M.girsu, M.rota, M.terraforming, M.foolish, M.mermaid, M.imsety]);

type Card = UtilityCard & {
  equippedTo?: PublicTarget;
  setcode?: number;
  overlays?: number[];
  level?: number;
  link?: number;
  linkMarker?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
  counters?: Record<number, number>;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number;
  player?: number;
  retry?: boolean;
  card?: Card;
  code?: number;
  description?: number;
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  target?: number;
  mode?: number;
  min?: number;
  max?: number;
  count?: number;
  forced?: boolean;
  finishable?: boolean;
  cancelable?: boolean;
  places?: PublicTarget[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; counts?: Record<number, number>[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean };

const slot = (a: { controller: number; location: number; sequence?: number }, b: { controller: number; location: number; sequence?: number }) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const address = (c: Pick<Card, 'controller' | 'location' | 'sequence'>) => `${c.controller}:${c.location}:${c.sequence}`;
const darkMachine = (c: Card) => orcustMonsters.has(c.code) || c.code === M.wand ||
  (c.attribute === 32 && c.race === 32);
const worldLegacy = (c: Card) => c.code === M.worldCrown || c.code === M.wand || c.code === M.worldSuccession ||
  Array.from({ length: 4 }, (_, i) => Number(BigInt(c.setcode ?? 0) >> BigInt(i * 16) & 0xfffn)).includes(0xfe);
const worldLegacyMonster = (c: Card) => worldLegacy(c) && c.code !== M.worldSuccession && !((c.type ?? 0) & 6);
const worldLegacyBackrow = (c: Card) => worldLegacy(c) && (c.code === M.worldSuccession || Boolean((c.type ?? 0) & 6));
const BORREL_COUNTER = 0x4b;
const LIGHTNING_STORM = 14532163;
const integer = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const effect = (c: Card) =>
  c.description !== undefined && c.description >= c.code * 16 && c.description < c.code * 16 + 16
    ? c.description - c.code * 16
    : 0;

export class OrcustPilot {
  private readonly cardPolicy = new CardPolicy();
  private materialPlan: Card[] = [];
  private attackedBodies = new Set<string>();
  private cursor = 0;
  private banish = new BanishFloodgateTracker();
  private observedTurn = 0;
  private confirmed = new PublicConfirmedSelection();
  private savageCounters = new Map<string, number>();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private normalSummons = 0;
  private darkLocked = false;
  private drawLocked = false;
  private ownTax = false;
  private readonly drawTaxes = new Set<number>();
  private taxDraws = 0;
  private readonly summonOrigins = new Map<string, number>();
  private readonly pendingOrigins: (number | undefined)[] = [];
  private readonly pendingSpecials: Card[] = [];
  private readonly equips = new Map<string, PublicTarget>();
  private readonly setBackrow = new Set<string>();
  private readonly impermColumns = new Set<number>();
  private machineLocked = false;
  private summonedNonDarkMachine = false;
  private directAttackLock = false;
  private spFirst?: Card;
  private hapiTargets: Card[] = [];
  private battleTarget?: PublicTarget;
  private controlTarget?: Card;
  private swordExtraAttack = new Set<string>();
  private attackCounts = new Map<string, number>();
  private named = new PublicNamedNegation();
  private announced?: number;
  private calledTarget?: PublicTarget & { code: number };
  private summonTarget?: number;
  private attacker?: Card;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private bardicheTarget?: PublicTarget;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  readonly trace: any[] = [];

  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'orcust', stage: 'development', trace: this.trace };
  }

  private summonTax(sources: readonly (number | undefined)[], normal = false) {
    if (this.drawLocked) return 0;
    return Number(!normal && this.drawTaxes.has(HAND_TRAPS.maxx)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.purulia) && sources.includes(2)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.fuwalos) && sources.some(loc => loc === 1 || loc === 64)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.nyalus) && sources.some(loc => loc === 16 || loc === 32));
  }

  private observe(messages: Message[], turn: number, cards: Card[]) {
    if (turn < this.observedTurn || this.cursor > messages.length) {
      this.cursor = 0;
      this.banish = new BanishFloodgateTracker();
    }
    this.observedTurn = turn;
    const fresh = messages.slice(this.cursor);
    let packetTurn = turn - fresh.filter(m => m.opcode === 40).length;
    for (const m of fresh) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      if (m.opcode === 40) packetTurn++;
      this.banish.observe(m.opcode, b, packetTurn, cards);
      this.confirmed.observe(m.opcode, b);
      if (m.opcode === 40) {
        this.used.clear();
        this.attackedBodies.clear();
        this.swordExtraAttack.clear();
        this.attackCounts.clear();
        this.controlTarget = undefined;
        this.normalSummons = 0;
        this.darkLocked = false;
        this.enemyUsed.clear();
        this.drawLocked = this.ownTax = this.machineLocked = this.summonedNonDarkMachine = this.directAttackLock = false;
        this.drawTaxes.clear();
        this.impermColumns.clear();
        this.pendingOrigins.length = this.pendingSpecials.length = 0;
        this.taxDraws = this.hint = 0;
        this.attacker = this.spFirst = this.battleTarget = undefined;
      }
      const place = (i: number): PublicTarget => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2] });
      if (m.opcode === 41 || m.opcode === 112 || m.opcode === 114) this.attacker = this.battleTarget = undefined;
      if (m.opcode === 110 && b.length === 9) {
        this.battleTarget = b[6] ? place(5) : undefined;
        const key = address(place(1));
        this.attackCounts.set(key, (this.attackCounts.get(key) ?? 0) + 1);
        this.attackedBodies.add(key);
      }
      if (m.opcode === 93 && b.length === 9) this.equips.set(address(place(1)), place(5));
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(place(1)));
      if (m.opcode === 54 && b.length === 9 && b[6] === 8) this.setBackrow.add(address(place(5)));
      if (m.opcode === 50 && b.length === 17) {
        const from = place(5), to = place(9);
        if (!slot(from, to)) {
          const key = address(from);
          this.summonOrigins.delete(key);
          this.setBackrow.delete(key);
          this.attackedBodies.delete(key);
          this.swordExtraAttack.delete(key);
          this.attackCounts.delete(key);
          this.equips.delete(key);
          for (const [equip, target] of this.equips) if (slot(target, from)) this.equips.delete(equip);
          if (to.controller === 0 && to.location === 4 && from.location !== 4)
            this.summonOrigins.set(address(to), from.location);
        }
        if (to.location === 8 && b[12] & 10) this.setBackrow.add(address(to));
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (link?.owner === 0 && link.card === M.mindControl && from.controller === 1 && from.location === 4 &&
            to.controller === 0 && to.location === 4) this.controlTarget = { ...to, code: v.getUint32(1, true) & 0x7fffffff };
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if ((m.opcode === 101 || m.opcode === 102) && b.length === 8 && v.getUint16(1, true) === BORREL_COUNTER) {
        const key = `${b[3]}:${b[4]}:${b[5]}`;
        const change = v.getUint16(6, true) * (m.opcode === 101 ? 1 : -1);
        this.savageCounters.set(key, Math.max(0, (this.savageCounters.get(key) ?? 0) + change));
      }
      if (m.opcode === 50 && b.length === 17 && b[6] === 4) {
        const from = `${b[5]}:${b[6]}:${b[7]}`, to = `${b[9]}:${b[10]}:${b[11]}`;
        const counters = this.savageCounters.get(from);
        this.savageCounters.delete(from);
        if (counters !== undefined && b[10] === 4 && (b[12] & 5)) this.savageCounters.set(to, counters);
      }
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9)
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
      if (m.opcode === 60 && b[5] === 0) {
        this.normalSummons++;
        this.taxDraws += this.summonTax([2], true);
      }
      if (m.opcode === 62 && this.pendingSummon?.controller === 0) {
        this.pendingSpecials.push(this.pendingSummon);
        this.pendingOrigins.push(this.summonOrigins.get(address(this.pendingSummon)) ??
          (this.deck.extra.includes(this.pendingSummon.code) ? 64 : undefined));
      }
      if (m.opcode === 61 || m.opcode === 63) {
        if (m.opcode === 63 && this.pendingOrigins.length) {
          this.taxDraws += this.summonTax(this.pendingOrigins);
          this.pendingOrigins.length = 0;
        }
        if (m.opcode === 63 && this.pendingSummon?.controller === 0) this.used.add(`summoned:${this.pendingSummon.code}`);
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect({ code: card, description, controller: b[9], location: b[6] });
        this.chains.set(b[16], {
          card,
          description,
          effect: n,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
        });
        if (b[9] === 0) {
          if (card === M.crescendo && b[6] === 16) this.machineLocked = true;
          this.used.add(`${card}:${n}`);
          this.used.add(`${card}:${n}:${b[6]}`);
        } else {
          this.enemyUsed.add(`${card}:${n}:${b[6]}`);
        }
      }
      if (m.opcode === 83 && this.resolving === undefined) {
        const link = [...this.chains.values()].at(-1);
        if (link) {
          const targets: PublicTarget[] = [...(link.targets ?? [])];
          for (let i = 2; i + 3 < b.length; i += 4) {
            const target: PublicTarget = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
            if (!targets.some(t => t.controller === target.controller && t.location === target.location && t.sequence === target.sequence))
              targets.push(target);
          }
          link.targets = targets;
        }
      }
      if (m.opcode === 72) this.resolving = b[1];
      if (m.opcode === 75 || m.opcode === 76) {
        const link = this.chains.get(b[1]);
        if (link) link.disabled = true;
      }
      if (m.opcode === 50 && b.length >= 13 && b[10] === 32 && b[12] & 5) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (link && !link.disabled) this.named.observeBanish(link.card, v.getUint32(1, true) & 0x7fffffff, b[6], turn);
      }
      if (m.opcode === 73) {
        const link = this.chains.get(b[1]);
        if (link && !link.disabled) {
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (link.owner === 0 && link.card === M.borrelsword && link.effect === 0)
            this.swordExtraAttack.add(address({ controller: 0, location: 4, sequence: link.sequence }));
          if (link.owner === 0 && link.card === M.sp && link.effect === 0) this.directAttackLock = true;
          if (link.owner === 1 && link.card === HAND_TRAPS.imperm && link.location === 8 && link.sequence !== undefined &&
              link.sequence < 5 && this.setBackrow.has(address({ controller: 1, location: 8, sequence: link.sequence })))
            this.impermColumns.add(4 - link.sequence);
          if (link.owner === 0 && (link.card === M.knightmare || link.card === M.harp || link.card === M.cymbal ||
              link.card === M.wand && link.location === 16 && link.effect === 1)) {
            this.darkLocked = true;
          }
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.drawTaxes.add(link.card);
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.chains.clear();
        this.resolving = undefined;
        this.active = this.spFirst = undefined;
        this.hapiTargets = [];
        this.announced = undefined;
        this.calledTarget = undefined;
        this.bardicheTarget = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    state = artworkView(state);
    messages = artworkMessages(messages);
    this.observe(messages, state.turn, state.cards);
    const avoidDump = this.banish.detect(state.cards, state.turn).monstersToBanish;
    const p = state.prompt;
    if (!p || (p.player !== undefined && p.player !== 0) || p.retry) return;
    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;

    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === 4 && face(c)),
      hand = own.filter(c => c.location === 2),
      grave = own.filter(c => c.location === 16),
      banished = own.filter(c => c.location === 32 && face(c)),
      deckCards = own.filter(c => c.location === 1),
      enemies = enemy.filter(c => c.location === 4);
    const has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc);
    const used = (id: number, n = 0) => this.used.has(`${id}:${n}`);
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled && !last.resolved ? last : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving?.owner === 0 ? resolving.card : this.active?.code;
    const frame = { ...state, cards: state.cards.map(c => ({ ...c, equippedTo: this.equips.get(address(c)) ?? c.equippedTo })), used: this.used, enemyUsed: this.enemyUsed, chains: chain, plannedSpecialSummons: true };
    const ours = state.turnPlayer === 0;
    const hasBabel = own.some(c => c.location === 8 && face(c) && c.code === M.babel && !((c.status ?? 0) & 1));
    const terminal = field.some(c => c.code === M.savage || c.code === M.bardiche || c.code === M.galatea || c.code === M.dingirsu);
    if (this.pendingSpecials.length && !this.pendingOrigins.length) {
      this.summonedNonDarkMachine ||= this.pendingSpecials.some(c =>
        !darkMachine(state.cards.find(x => x.code === c.code && slot(x, c)) ?? c));
      this.pendingSpecials.length = 0;
    }
    const liveEndboard = field.some(c => c.code === M.savage && ((c.counters?.[BORREL_COUNTER] ??
      this.savageCounters.get(address(c)) ?? 0) > 0) || c.code === M.sp && !used(M.sp, 1)) ||
      field.some(c => orcustMonsters.has(c.code) && (c.link ?? 0) > 0) &&
        own.some(c => c.code === M.crescendo && c.location === 8) ||
      hasBabel && has(M.cymbal, 16) && has(M.dingirsu, 16) && !used(M.cymbal) ||
      own.some(c => c.code === M.fogBlade && c.location === 8 && !face(c));
    const affordable = (from: number, payoff = 2) => {
      const cost = this.summonTax([from]);
      return !cost || this.taxDraws + cost <= payoff && (!liveEndboard || payoff > 2);
    };
    const canBattle = ours && state.turn > 1 && state.phase >= 4 && state.phase < 256;
    const remainingAttacks = (c: Card) => Math.max(0, 1 + Number(this.swordExtraAttack.has(address(c))) -
      (this.attackCounts.get(address(c)) ?? Number(this.attackedBodies.has(address(c)))));
    const directDamage = !this.directAttackLock && !enemies.length && canBattle ? field.filter(c =>
      ((c.position ?? 1) & 1) && !(this.controlTarget?.code === c.code && slot(this.controlTarget, c)))
      .reduce((sum, c) => sum + (c.attack ?? 0) * remainingAttacks(c), 0) : 0;
    const remove = (c: Card) => (c.controller !== 1 ? -2000 : publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy' }));
    const spare = field.filter(c => !bosses.has(c.code));
    const enemyBoard = enemy.filter(c => [4, 8].includes(c.location));
    const sendValue = (c: Card) => publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'send', targeted: false });
    const materialWindow = (c: Card) => publicRemovalWindowValue(c, this.enemyUsed, { ...frame, mode: 'send', targeted: false });
    const threatened = (c: Card) => chain.some(link => link.owner === 1 && !link.disabled && !link.resolved &&
      (link.targets?.some(t => slot(t, c)) || publicEffectClearsBoard(link)));
    const spRemoval = (c: Card) => c.controller !== 1 ? -Infinity : c.location === 16
      ? publicGraveRemovalValue(c, frame) : [4, 8].includes(c.location)
        ? publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'banish' }) : -Infinity;
    const bardiche = field.find(c => c.code === M.bardiche);
    const bardicheLinked = (seq: number) => {
      if (bardiche?.sequence === undefined || seq >= 5) return false;
      const marker = bardiche.linkMarker ?? 37;
      if (bardiche.sequence < 5) return Boolean(marker & 32) && seq === bardiche.sequence + 1 ||
        Boolean(marker & 8) && seq === bardiche.sequence - 1;
      const column = bardiche.sequence === 5 ? 1 : 3;
      return Math.abs(seq - column) <= 1 && Boolean(marker & (1 << (seq - column + 1)));
    };
    const enliReturnValue = (c: Card) => (starters.has(c.code) || c.code === M.harp || c.code === M.knightmare) &&
      hand.filter(x => x.code === c.code).length === 1 ? -Infinity :
      c.code === M.crescendo || isDrawTax(c.code) ? -1000 : hand.filter(x => x.code === c.code).length > 1 ? 120 : 40;
    const stealValue = (c: Card) => face(c) && c.controller === 1 && c.location === 4
      ? sendValue(c) + (c.attack ?? 0) / 55 : -Infinity;

    const preserveEngine = (id: number) => avoidDump && (orcustMonsters.has(id) || id === M.wand || HORUS_BODIES.has(id));
    const spareDiscard = hand.some(x => !preserveEngine(x.code));

    // Discard cost value for Mermaid / Jet Synchron / Phoenix / Babel / Horus
    const ownDiscardValue = (c: Card): number => {
      const id = c.code;
      if (preserveEngine(id)) return 200;
      if (id === M.cymbal) return 3000;
      if (id === M.knightmare) return 2950;
      if (id === M.harp) return 2900;
      if (id === M.wand) return 2850;
      if (id === M.destrudo) return 2800;
      if (id === M.cloak) return 2700;
      if (id === M.boots) return 2650;
      if (id === M.jetSynchron) return 2600;
      if (HORUS_BODIES.has(id) && id !== M.imsety) return 2550;
      if (id === M.lightStage && (has(M.lightStage, 8) || hand.filter(x => x.code === id).length > 1)) return 2100;
      if (id === M.terraforming && has(M.lightStage, 8)) return 2000;
      if (id === M.rota && !deckCards.some(x => x.code === M.armageddon)) return 1950;
      if (hand.filter(x => x.code === id).length > 1) return 1600;
      if (id === M.engage || id === M.crescendo || id === M.fogBlade || id === M.babel) return 350;
      if (Object.values(HAND_TRAPS).includes(id as never) || id === M.belle) return 300;
      return 1000;
    };

    const sendDingirsuToGy = !avoidDump && has(M.dingirsu, 4) && !has(M.dingirsu, 16) && (state.turn === 1 || state.phase === 256);
    const expend = (c: Card): number =>
      c.controller === 1 ? 3000 + remove(c) :
      c.code === M.savage || c.code === M.bardiche || c.code === M.borrelsword || c.code === M.enlilgirsu ? -4000 :
      c.code === M.mermaid ? 2800 :
      c.code === M.knightmare ? 2750 :
      c.code === M.boots || c.code === M.cloak || c.code === M.brigandine ? 2720 :
      c.code === M.dingirsu && sendDingirsuToGy ? 2710 :
      c.code === M.cymbal ? 2700 :
      c.code === M.harp ? 2600 :
      c.code === M.dronesToken ? 2550 :
      c.code === M.kagari ? 2500 :
      c.code === M.candina || c.code === M.carobein ? 2450 :
      c.code === M.armageddon || c.code === M.scrapRecycler ? 2400 :
      c.code === M.halq ? 2350 :
      c.code === M.almiraj ? 2300 :
      c.code === M.jetSynchron ? (has(M.savage, 64) && !has(M.savage, 4) && (this.darkLocked || has(M.galatea, 4) || has(M.bardiche, 4)) ? -500 : 2200) :
      c.code === M.destrudo ? 2200 :
      c.code === M.galatea ? 1800 :
      c.code === M.dingirsu ? 1200 :
      1500;

    const linkPlan = (id: number, candidates = field, board = state.cards, required?: Card,
      accept?: (cards: readonly Card[]) => boolean): Card[] | undefined => {
      const base: LinkMaterialRule = { rating: own.find(x => x.code === id)?.link ?? 2, min: 2 };
      if (id === M.kagari) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => x.code === M.dronesToken });
      if (id === M.linkuriboh) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => (x.level ?? 0) === 1 && !((x.type ?? 0) & 0x4000000) });
      if (id === M.almiraj) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => (x.attack ?? 0) <= 1000 && [M.jetSynchron, M.cloak, M.boots, M.cymbal, M.harp].includes(x.code as never) });
      if (id === M.mermaid) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => x.code === M.phoenix || x.code === M.unicorn });
      if (id === M.galateaI) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => (orcustMonsters.has(x.code) || worldLegacyMonster(x)) && !((x.type ?? 0) & 0x4000000) && !bosses.has(x.code) });
      if (id === M.phoenix) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !bosses.has(x.code) && x.code !== M.galatea, group: (xs: Card[]) => xs.length === 2 && xs[0].code !== xs[1].code });
      if (id === M.unicorn) Object.assign(base, { rating: 3, min: 2, max: 3, eligible: (x: Card) => !bosses.has(x.code) || x === required, group: (xs: Card[]) => new Set(xs.map(x => x.code)).size === xs.length });
      if (id === M.halq) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !bosses.has(x.code), group: (xs: Card[]) => xs.some(x => ((x.type ?? 0) & 0x1000) !== 0) });
      if (id === M.galatea) {
        // Prefer linking Mermaid + Orcust Knightmare first, or Dingirsu + 1 monster at end of combo to put Dingirsu in GY!
        Object.assign(base, {
          rating: 2,
          min: 2,
          max: 2,
          eligible: (x: Card) => !!((x.type ?? 0) & 32) && x.code !== M.savage && x.code !== M.bardiche && x.code !== M.borrelsword && x.code !== M.galatea,
          group: (xs: Card[]) => xs.some(x => orcustMonsters.has(x.code)),
        });
      }
      if (id === M.bardiche) {
        Object.assign(base, {
          rating: 3,
          min: 2,
          max: 3,
          eligible: (x: Card) => (x.attribute ?? 0) === 32 && x.code !== M.savage && x.code !== M.borrelsword && x.code !== M.dingirsu,
        });
      }
      if (id === M.enlilgirsu) {
        Object.assign(base, {
          rating: 4,
          min: 2,
          max: 4,
          eligible: (x: Card) => x.code !== M.savage && x.code !== M.bardiche && x.code !== M.borrelsword && x.code !== M.enlilgirsu,
          group: (xs: Card[]) => xs.some(x => [M.galatea, M.galateaI, M.longirsu].includes(x.code as never)),
        });
      }
      if (id === M.longirsu) Object.assign(base, { rating: 3, min: 2, max: 3, eligible: (x: Card) => !!((x.type ?? 0) & 32) && x.code !== M.savage && x.code !== M.bardiche, group: (xs: Card[]) => xs.some(x => orcustMonsters.has(x.code)) });
      if (id === M.ip) {
        base.max = 2;
        base.eligible = x => !((x.type ?? 0) & 0x4000000) && !x.link;
        const revive = hasBabel && has(M.cymbal, 16) && has(M.dingirsu, 16) && !used(M.cymbal);
        base.group = materials => {
          const rest = candidates.filter(x => !bosses.has(x.code) && !materials.includes(x));
          return has(M.sp, 64) && (revive || rest.some(x => (x.type ?? 0) & 32)) ||
            has(M.unicorn, 64) && spareDiscard && rest.some(x => x.code !== M.ip);
        };
      }
      if (id === M.sp) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !!((x.type ?? 0) & 32) && x.code !== M.savage && x.code !== M.bardiche });
      if (id === M.borrelsword) Object.assign(base, { rating: 4, min: 3, max: 4, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !bosses.has(x.code) && (x.attack ?? 0) <= 2000 });
      if (id === M.accesscode) Object.assign(base, { rating: 4, min: 2, max: 4, eligible: (x: Card) => !!((x.type ?? 0) & 32) && x.code !== M.savage && x.code !== M.accesscode && x.code !== M.borrelsword, group: (xs: Card[]) => xs.some(x => ((x.type ?? 0) & 0x4000000) !== 0 && (x.link ?? 1) >= 2) });
      const group = base.group;
      base.group = xs => (!group || group(xs)) && hasLinkSummonZone(board, xs) && (!required || xs.includes(required)) && (!accept || accept(xs));
      const pool = id === M.galatea || id === M.bardiche || id === M.enlilgirsu || id === M.longirsu || id === M.borrelsword || id === M.accesscode
        ? candidates : candidates.filter(x => !bosses.has(x.code) || x === required ||
          required?.code === M.ip && x.code === M.dingirsu && this.used.has(`summoned:${M.dingirsu}`));
      return planLinkMaterials(pool, base, c => expend(c) + Number(this.controlTarget?.code === c.code && slot(c, this.controlTarget)) * 4500);
    };

    const canMermaidLine =
      !this.darkLocked &&
      has(M.mermaid, 64) &&
      hand.length > 0 &&
      deckCards.some(x => x.code === M.knightmare);

    const allowedSummon = (c: Card) => (!this.machineLocked || darkMachine(c)) &&
      (!this.darkLocked || c.attribute === 32 || c.attribute === undefined &&
        (darkMachine(c) || [M.bardiche, M.borrelsword, M.worldCrown, M.linkuriboh, M.accesscode, M.sp, M.ip, M.unicorn,
          M.jetSynchron, M.destrudo, M.boots, M.phantazmay].some(id => id === c.code)));
    const horusContext = {
      graveAvailable: !avoidDump, drawLocked: this.drawLocked, allowExtend: affordable(16),
      reserveEmptyField: false, ownValue: (c: UtilityCard) => 155 - ownDiscardValue(c) / 26,
    };
    const overlayLinks = field.filter(x => [M.galatea, M.longirsu, M.enlilgirsu].some(id => id === x.code));
    const dingirsuEights = field.filter(x => x.level === 8 && !bosses.has(x.code))
      .sort((a, b) => Number(HORUS_BODIES.has(b.code)) - Number(HORUS_BODIES.has(a.code)) ||
        (a.attack ?? 0) - (b.attack ?? 0));
    const dingirsuMaterials = () => {
      const setReady = overlayLinks.some(x => x.code === M.galatea) && !used(M.galatea) &&
        banished.some(x => x.race === 32 || orcustMonsters.has(x.code)) &&
        deckCards.some(x => x.code === M.babel || x.code === M.crescendo);
      const overlay = overlayLinks.find(x => x.code !== M.galatea || !setReady);
      const breaksBoard = enemyBoard.some(x => sendValue(x) >= 105);
      if (overlay && (overlay.code === M.galatea && used(M.galatea) || dingirsuEights.length < 2 ||
          !breaksBoard && terminal && !banished.some(x => x.code === M.cymbal))) return [overlay];
      return dingirsuEights.length >= 2 ? dingirsuEights.slice(0, 2) : [];
    };
    const stormValue = (backrow: boolean) => enemyBoard.filter(x => backrow
      ? x.location === 8 : x.location === 4 && Boolean((x.position ?? 0) & 1))
      .reduce((sum, c) => {
        const easyBattle = !backrow && ((c.attack ?? 0) <= 1200 || Boolean((c.type ?? 0) & 0x4000));
        return sum + Math.max(0, remove(c) + (backrow && !face(c) ? 15 : easyBattle ? -45 : 0));
      }, 0);
    const returnCost = (c: Card) => orcustMonsters.has(c.code) || worldLegacyMonster(c);
    const cymbalEndPhaseTarget = (c: Card) => c.controller === 0 && c.location === 16 && c.code !== M.cymbal &&
      orcustMonsters.has(c.code) && allowedSummon(c) && (c.code === M.galatea || (c.link ?? 0) > 0) &&
      (has(M.crescendo, 8) && !field.some(x => orcustMonsters.has(x.code) && (x.link ?? 0) > 0) || !field.length);
    const accesscodeTarget = (c: Card) => publicFieldRemovalValue(c, this.enemyUsed,
      { ...frame, mode: 'destroy', targeted: false }) > 0;
    const accesscodeLethalPlan = () => {
      if (this.directAttackLock || enemies.length || !canBattle || directDamage >= state.lp[1]) return;
      return linkPlan(M.accesscode, field, state.cards, undefined, materials => {
        const power = 2300 + Math.max(...materials.map(c => c.link ?? 0)) * 1000;
        const spareDamage = field.filter(c => !materials.includes(c) && ((c.position ?? 1) & 1) &&
          !(this.controlTarget?.code === c.code && slot(this.controlTarget, c)))
          .reduce((sum, c) => sum + (c.attack ?? 0) * remainingAttacks(c), 0);
        return power + spareDamage >= state.lp[1];
      });
    };
    const horusNeedsNonDark = () => {
      const removalPayoff = enemyBoard.some(x => sendValue(x) >= 105 ||
        sendValue(x) >= 85 && x.location === 4 && (x.attack ?? 0) >= 2500);
      if (!ours || this.darkLocked || this.machineLocked || !has(M.dingirsu, 64) ||
          this.used.has(`summoned:${M.dingirsu}`) || overlayLinks.length ||
          !removalPayoff && (!hasBabel || terminal)) return false;
      const coffin = own.find(c => c.code === M.sarcophagus && c.location === 8 && face(c) && !((c.status ?? 0) & 1));
      if (!coffin) return false;
      const bodies = [...HORUS_BODIES].filter(id => !this.used.has(`summoned:${id}`) && (has(id, 4) || has(id, 16) || has(id, 1)));
      const undeployed = bodies.filter(id => !has(id, 4));
      const missing = Math.max(0, 2 - dingirsuEights.length);
      if (!missing || bodies.length < 2 || undeployed.length < missing ||
          !undeployed.some(id => id !== M.imsety) || field.filter(c => (c.sequence ?? 0) < 5).length + missing > 5) return false;
      const mills = Math.max(0, missing - undeployed.filter(id => has(id, 16)).length);
      const payable = hand.filter(c => ownDiscardValue(c) > 650 || HORUS_BODIES.has(c.code)).length >= mills;
      const draws = this.summonTax([16]) * missing + this.summonTax([64]);
      return payable && (!draws || this.taxDraws + draws <= (removalPayoff ? 3 : 2));
    };
    const rank = (c: Card): number => {
      const id = c.code;
      const breaksBoard = id === M.dingirsu && enemyBoard.some(x => sendValue(x) >= 105);
      if (!allowedSummon(c) || !affordable(64, (breaksBoard && this.taxDraws < 2 || id === M.accesscode && accesscodeLethalPlan()) ? 3 : 2)) return -1;
      if (id !== M.ip && ((c.type ?? 0) & 0x4000000) && !linkPlan(id)) return -1;

      // 1. Non-DARK bridges MUST happen BEFORE Orcust GY dark-lock!
      if (id === M.kagari) return !this.darkLocked && has(M.drones, 16) ? 374 : -1;
      if (id === M.mermaid) return canMermaidLine && field.some(x => x.code === M.phoenix || x.code === M.unicorn) ? 372 : -1;
      if (id === M.halq) {
        if (this.darkLocked || has(M.halq, 4)) return -1;
        const hasLv3Tuner = [...deckCards, ...hand].some(x => ((x.type ?? 0) & 0x1000) !== 0 && (x.level ?? 9) <= 3);
        return hasLv3Tuner ? 368 : -1;
      }
      if (id === M.phoenix) {
        if (this.darkLocked) return -1;
        if (canMermaidLine) return 366;
        return enemy.some(x => x.location === 8 && remove(x) > 0) && hand.length > 0 ? 330 : -1;
      }
      if (id === M.unicorn) {
        if (this.darkLocked || hand.length === 0) return -1;
        const hardThreat = enemies.some(x => x.code === M.borrelsword || x.code === M.savage || x.code === M.dingirsu || (x.attack ?? 0) >= 2600);
        return hardThreat && spare.length >= 2 ? 358 : -1;
      }
      if (id === M.almiraj) {
        if (this.darkLocked || field.length !== 1) return -1;
        const lone = field[0];
        if (lone.code === M.jetSynchron && hand.length > 0) return 362;
        if ((lone.code === M.cloak || lone.code === M.boots) && deckCards.some(x => x.code === M.brigandine)) return 362;
        return -1;
      }

      // 2. Core Orcust + Phantom Knights DARK engine!
      if (id === M.linkuriboh) return !has(M.linkuriboh, 4) && field.some(x => x.code === M.worldToken || x.code === 46647145) ? 367 : -1;
      if (id === M.galateaI) {
        const plan = linkPlan(id);
        if (!plan?.length || has(id, 4) || used(id) || !spareDiscard) return -1;
        if (plan[0].code === M.worldCrown && (!hand.length || ![...deckCards, ...grave].some(x =>
            x.code === M.babel && !hasBabel || worldLegacyMonster(x)))) return -1;
        return 360;
      }
      if (id === M.galatea) {
        // First Galatea: immediately convert Mermaid + Orcust Knightmare!
        if (has(M.mermaid, 4) && has(M.knightmare, 4)) return 365;
        // Second Galatea: at end of Turn 1 / Main 2, send Dingirsu to GY (with 1 spare) so Cymbal can revive Dingirsu on opponent's turn!
        if (!has(M.galatea, 4) && has(M.dingirsu, 4) && !has(M.dingirsu, 16) && (state.turn === 1 || state.phase === 256)) return 348;
        if (!has(M.galatea, 4) && spare.filter(x => x.code !== M.galatea).length >= 2) return 342;
        return -1;
      }
      if (id === M.bardiche) {
        if (has(M.bardiche, 4)) return -1;
        // Classic line: Galatea + Cymbal Skeleton (or any DARK) -> Rusty Bardiche AFTER Knightmare/Harp/Galatea-set!
        const hasPkTargets = deckCards.some(x => x.code === M.cloak || x.code === M.boots) && deckCards.some(x => x.code === M.fogBlade || x.code === M.brigandine);
        const canPopWithDingirsu = has(M.dingirsu, 64) || has(M.dingirsu, 16);
        return (hasPkTargets || canPopWithDingirsu) && (has(M.galatea, 4) || field.filter(x => (x.attribute ?? 0) === 32 && x.code !== M.savage).length >= 3) ? 355 : -1;
      }
      if (id === M.dingirsu) {
        if (this.used.has(`summoned:${M.dingirsu}`)) return -1;
        // Finish Knightmare/Harp -> Bardiche combo before overlaying Galatea into Dingirsu!
        const pendingOrcustCombo =
          has(M.galatea, 4) &&
          !has(M.bardiche, 4) &&
          deckCards.some(x => x.code === M.cloak || x.code === M.boots) &&
          deckCards.some(x => x.code === M.fogBlade || x.code === M.brigandine) &&
          ((has(M.knightmare, 16) && !used(M.knightmare, 0) && deckCards.some(x => x.code === M.harp || x.code === M.wand || x.code === M.cymbal)) ||
            (has(M.harp, 16) && !used(M.harp, 0) && deckCards.some(x => x.code === M.cymbal || x.code === M.knightmare)));
        if (pendingOrcustCombo && affordable(1) && dingirsuMaterials().length === 1) return -1;
        const materials = dingirsuMaterials();
        if (materials.length === 2) return breaksBoard ? 367 :
          !terminal || banished.some(x => x.code === M.cymbal) ? 349 : -1;
        return materials.length === 1 ? 353 : -1;
      }
      if (id === M.savage) {
        const hasLinkInGy = grave.some(x => ((x.type ?? 0) & 0x4000000) !== 0);
        return !has(M.savage, 4) && hasLinkInGy ? 364 : -1;
      }
      if (id === M.enlilgirsu) return !has(M.enlilgirsu, 4) && banished.some(x => orcustMonsters.has(x.code) || x.code === M.wand) ? 357 : -1;
      if (id === M.longirsu) {
        if (has(M.longirsu, 4) || has(M.bardiche, 4) || has(M.dingirsu, 64)) return -1;
        const hardEnemy = enemies.some(x => x.code === M.borrelsword);
        return hardEnemy && banished.filter(x => (x.race ?? 0) === 32 || orcustMonsters.has(x.code)).length >= 2 && spare.length >= 2 ? 340 : -1;
      }
      if (id === M.borrelsword) return ours && state.turn > 1 && state.phase === 4 && !has(M.borrelsword, 4) ? 360 : -1;
      if (id === M.accesscode) {
        if (!ours || state.turn <= 1 || state.phase !== 4 || has(M.accesscode, 4)) return -1;
        const hasPopTarget = enemyBoard.some(accesscodeTarget);
        const fuel = [...grave, ...(linkPlan(id) ?? [])].some(x => !!((x.type ?? 0) & 0x4000000));
        return accesscodeLethalPlan() ? 390 : hasPopTarget && fuel ? 362 : -1;
      }
      if (id === M.ip) return !has(M.ip, 4) && (state.turn === 1 || state.phase === 256) && linkPlan(id) ? 336 : -1;
      if (id === M.sp) {
        if (state.turn === 1 && !enemy.some(x => [4, 8, 16].includes(x.location))) return -1;
        const canDirectLockHurt = ours && state.turn > 1 && state.phase === 4;
        const fieldThreat = enemies.some(x => (x.attack ?? 0) >= 2600 || remove(x) >= 120) || enemy.some(x => x.location === 8 && remove(x) > 0);
        if (canDirectLockHurt && !fieldThreat) return -1;
        return !has(M.sp, 4) && spare.length >= 2 && (fieldThreat || state.phase === 256) ? 332 : -1;
      }
      return -1;
    };

    const counter = (c: Card, mode: 'monster_chain' | 'spell_trap_chain' | 'effect_chain', cost = 0, minPri = 55) =>
      choosePublicCounter(
        chain,
        [
          {
            id: 'orcust-counter',
            card: c.code,
            value: 340,
            source: { controller: c.controller, location: c.location, sequence: c.sequence ?? 0 },
            capability: {
              mode,
              negation: 'activation',
              cost,
              flexibility: mode === 'effect_chain' ? 3 : 1,
              minimumPriority: minPri,
            },
          },
        ],
        frame,
      ).action === 'counter'
        ? 340
        : -1;

    const utilityContext = {
      banishValue: (c: UtilityCard) => (c.controller === 1 ? graveInterruptionTargetValue(c, frame) * 15 : -1000),
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: true,
      protectedCards: bosses,
    };

    const controlRoute = (foe: Card) => {
      if (!face(foe) || !publicMonsterTargetable(foe, frame)) return -Infinity;
      const sequence = [0, 1, 2, 3, 4].find(i => !own.some(c => c.location === 4 && c.sequence === i));
      if (sequence === undefined) return -Infinity;
      const body = { ...foe, controller: 0, sequence };
      const board = [...state.cards.filter(x => !slot(x, foe)), body];
      const canLink = own.filter(x => x.location === 64 && !face(x) && allowedSummon(x)).some(x =>
        [M.sp, M.galatea, M.bardiche, M.phoenix, M.unicorn, M.accesscode].some(id => id === x.code) &&
        linkPlan(x.code, [...field, body], board, body));
      return canLink ? sendValue(foe) : -Infinity;
    };
    const namedTarget = (c: Card): { code: number; score: number; target?: PublicTarget & { code: number } } | undefined => {
      const ownCoreOrcust = (code: number) =>
        (orcustMonsters.has(code) || code === M.bardiche) && own.some(x => x.code === code && [1, 2, 4, 16, 64].includes(x.location));
      const revival = calledRevivalTargetInstance(c, frame);
      if (revival && !ownCoreOrcust(revival.code)) return { code: revival.code, score: 368, target: revival };
      const named = namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame) ?? calledEffectTarget(c, frame);
      if (named !== undefined && !ownCoreOrcust(named)) return { code: named, score: 368 };
      if (c.code !== NAMED_COUNTERS.called) return;
      if (opposing && [2, 4, 16, 32].includes(opposing.location)) {
        const target = enemy.find(x => x.location === 16 && Boolean((x.type ?? 0) & 1) &&
          x.code === opposing.card && !ownCoreOrcust(x.code));
        if (target) return { code: target.code, score: 368 };
      }
      const ownUsesCard = (code: number) => own.some(x => x.code === code && [1, 2, 4, 16, 64].includes(x.location));
      const enemyHasBabel = enemy.some(x => x.location === 8 && face(x) && x.code === M.babel);
      const snipe = enemy.find(x => x.location === 16 && x.code === M.dingirsu && !ownUsesCard(M.dingirsu)) ??
        (enemyHasBabel || !ours ? enemy.find(x => x.location === 16 &&
          (x.code === M.cymbal || x.code === M.harp) && !ownUsesCard(x.code)) : undefined);
      return snipe && (ours || opposing || enemyHasBabel) ? { code: snipe.code, score: 366 } : undefined;
    };
    const ipRoute = (ip: Card, candidates = own) => {
      if (ours || ![4, 256].includes(state.phase) || !affordable(64, threatened(ip) ? 3 : 2)) return;
      const targets = candidates.filter(x => x.location === 64 && [M.sp, M.unicorn].some(id => id === x.code) &&
        allowedSummon(x) && (x.code !== M.unicorn || hand.length > 0));
      return targets.sort((a, b) => Number(b.code === M.sp) - Number(a.code === M.sp)).map(target => {
        const material = linkPlan(target.code, field, state.cards, field.find(c => c.code === M.ip && slot(c, ip)));
        if (!material?.some(c => c.code === M.ip && slot(c, ip))) return;
        const urgent = target.code === M.sp
          ? enemyBoard.some(c => spRemoval(c) >= 65) || opposing && enemy.some(c => c.location === 16 && spRemoval(c) >= 65)
          : enemyBoard.some(c => sendValue(c) >= 80);
        return urgent ? { target, material } : undefined;
      }).find(Boolean);
    };

    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(raw);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn)) return -1;

      if (avoidDump && (id === M.foolish || id === M.armageddon || id === M.scrapRecycler ||
          id === M.girsu && n !== 1 || id === M.knightmare || id === M.orcustReturn ||
          id === M.sarcophagus && n !== 1 ||
          !spareDiscard && (id === M.mermaid || id === M.jetSynchron || id === M.galateaI && c.location === 4) ||
          id === M.babel && c.location === 16 || id === M.bardiche && p.opcode === 11 ||
          id === M.riser && n === 0)) return -1;

      // Counter Traps & Omni-Negates
      if (id === M.crescendo) {
        if (c.location === 8) {
          if (!opposing) return -1;
          // Save Crescendo for high-impact choke points instead of wasting on Light Stage / ROTA / Terraforming / Candina!
          if ([M.lightStage, M.terraforming, M.rota, M.candina].includes(opposing.card as never)) return -1;
          return counter(c, 'effect_chain', 0, 45) > 0 || [M.mermaid, M.galatea, M.bardiche, M.halq, M.dingirsu, M.knightmare, M.harp, M.cymbal, M.engage, M.destrudo, M.drones, M.savage, M.borrelsword].includes(opposing.card as never) ? 378 : -1;
        }
        if (c.location === 16 && !this.drawLocked && !this.summonedNonDarkMachine && state.phase === 512 &&
            !used(M.crescendo) && [...deckCards, ...banished].some(darkMachine) &&
            (!ours || !hand.some(x => starters.has(x.code)))) return 330;
        return -1;
      }
      if (id === M.savage) {
        if (raw.description === id * 16 || raw.description === 221 || (!raw.description && !opposing)) {
          return grave.some(x => ((x.type ?? 0) & 0x4000000) !== 0 || (x.link ?? 0) > 0) ? 370 : -1;
        }
        const counters = c.counters?.[BORREL_COUNTER] ?? this.savageCounters.get(address(c)) ?? 0;
        if (n !== 1 || !opposing || counters < 1) return -1;
        if (!ours && [M.lightStage, M.terraforming, M.rota, M.candina].includes(opposing.card as never)) return -1;
        return counter(c, 'effect_chain', 0, 45) > 0 || [M.mermaid, M.galatea, M.bardiche, M.halq, M.dingirsu, M.knightmare, M.harp, M.cymbal, M.engage, M.destrudo, M.drones, M.foolish, M.borrelsword].includes(opposing.card as never) ? 376 : -1;
      }
      if (id === M.eagleBooster) {
        if (opposing && field.some(x => (x.sequence ?? 0) >= 5)) return 375;
        return -1;
      }
      if (id === M.fogBlade) {
        if (c.location === 8) {
          if (chain.some(x => x.owner === 0 && x.card === M.fogBlade)) return -1;
          const chokeMon = (x: Card) =>
            face(x) &&
            !((x.status ?? 0) & 1) &&
            ((x.type ?? 0) & 32) &&
            ([M.mermaid, M.galatea, M.bardiche, M.halq, M.dingirsu, M.borrelsword, M.savage].includes(x.code as never) ||
              ((x.type ?? 0) & 0x48020c0) !== 0 ||
              (x.attack ?? 0) >= 2200);
          if (!ours && opposing?.location === 4 && [M.mermaid, M.galatea, M.bardiche, M.halq, M.dingirsu, M.savage].includes(opposing.card as never)) return 372;
          // Against non-Orcust meta decks (Albaz/Ryzeal/Swordsoul/Labrynth), negate high-priority monster starters/effects on chain!
          if (!ours && opposing?.location === 4 && ![M.candina, M.carobein, M.kagari, M.armageddon, M.scrapRecycler].includes(opposing.card as never) && counter(c, 'monster_chain', 0, 45) > 0) return 371;
          // In opponent's Battle Phase, lock down any attacking threat (>= 1500 ATK) to stop T2 OTK!
          if (!ours && state.phase >= 8 && state.phase <= 128 && enemies.some(x => face(x) && !((x.status ?? 0) & 1) && ((x.position ?? 0) & 1) && (x.attack ?? 0) >= 1500)) return 370;
          if (!ours && enemies.some(chokeMon) && (opposing?.location === 4 || state.phase >= 8)) return 366;
          return ours && opposing?.location === 4 && enemies.some(chokeMon) ? 362 : -1;
        }
        // GY revive Bardiche / PK: high priority so Dingirsu summoned after can trigger Bardiche pop!
        if (c.location === 16 && affordable(16) && !this.machineLocked && ours && has(M.bardiche, 16) && !has(M.bardiche, 4)) return 362;
        if (c.location === 16 && affordable(16) && !this.machineLocked && ours && field.length < 2) return 345;
        return -1;
      }

      // Named counters share the name-based safety check. Called By also retains
      // the exact graveyard address when it is interrupting a revival.
      const named = namedTarget(c);
      if (named) return named.score;
      if (id === NAMED_COUNTERS.called) return -1;

      // Starter Spells & Non-DARK engine activations (before Orcust dark lock!)
      if (id === M.terraforming) return !this.drawLocked ? 373 : -1;
      if (id === M.engage) return !this.drawLocked ? 372 : -1;
      if (id === M.drones) return !this.darkLocked && !this.machineLocked && affordable(0) &&
        !field.some(x => (x.sequence ?? 0) < 5) ? 371 : -1;
      if (id === M.rota) return !this.drawLocked ? 370 : -1;
      if (id === M.foolish) return 369;
      if (id === M.kagari) return has(M.drones, 16) || has(M.engage, 16) ? 374 : -1;
      if (id === M.lightStage) {
        if (c.location === 2) {
          if (hasBabel && field.length >= 2) return -1;
          return !this.drawLocked ? 369 : -1;
        }
        // Lock down opponent's set Fog Blade / Crescendo BEFORE committing our combo!
        return enemy.some(x => x.location === 8 && !face(x)) ? 368 : -1;
      }
      if (id === M.carobein) {
        if (c.location !== 2) return -1;
        // Battle Phase ATK boost (+1800) for Candina to beat over bosses!
        if (state.phase >= 8 && state.phase <= 128 && has(M.candina, 4)) return 372;
        if (this.darkLocked || this.machineLocked || !affordable(2)) return -1;
        // Special Summon Carobein BEFORE normal summoning Armageddon/ScrapRecycler when field is empty!
        return field.length === 0 || has(M.candina, 4) ? 368 : -1;
      }
      if (id === M.candina) return !this.drawLocked ? 365 : -1;
      if (id === M.armageddon || id === M.scrapRecycler) return 365;
      if (id === M.girsu) return n === 1 ? !this.machineLocked && affordable(0) ? 365 : -1 : 366;
      if (id === M.destrudo) return allowedSummon(c) && affordable(c.location) && field.length < 4 && (has(M.halq, 64) || has(M.phoenix, 64)) ? 370 : -1;
      if (id === M.halq) {
        if (ours) return [...deckCards, ...hand].some(x => ((x.type ?? 0) & 0x1000) !== 0 &&
          (x.level ?? 9) <= 3 && allowedSummon(x) && affordable(x.location)) ? 369 : -1;
        return !this.darkLocked && !this.machineLocked && affordable(64) && has(M.riser, 64) ? 355 : -1;
      }
      if (id === M.riser) return !ours && opposing ? 358 : 352;
      if (id === M.mermaid) return affordable(1) && hand.length > 0 && deckCards.some(x => x.code === M.knightmare) ? 373 : -1;
      if (id === M.phoenix) {
        const hasFloodgate = enemy.some(x => x.location === 8 && remove(x) >= 120);
        const plentyCost = hand.filter(x => ownDiscardValue(x) >= 2400).length >= 2;
        return enemy.some(x => x.location === 8) && (hasFloodgate || plentyCost) ? 355 : -1;
      }
      if (id === M.unicorn) return hand.length > 0 && enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 366 : -1;
      if (id === M.longirsu) return banished.filter(x => (x.race ?? 0) === 32 || orcustMonsters.has(x.code)).length >= 2 && enemies.length > 0 ? 358 : -1;
      if (id === M.jetSynchron) {
        if (c.location !== 16 || hand.length === 0 || !affordable(16) || !allowedSummon(c)) return -1;
        const canImmediateSavage =
          has(M.savage, 64) &&
          !has(M.savage, 4) &&
          field.some(x => x.level === 3 && !((x.type ?? 0) & 0x1000)) &&
          field.some(x => x.level === 4 && !((x.type ?? 0) & 0x1000));
        return (canImmediateSavage || hand.some(x => ownDiscardValue(x) >= 1000) || field.length < 2) && (!this.darkLocked || has(M.savage, 64)) ? 361 : -1;
      }
      if (id === M.brigandine) {
        if (field.length < 4 && !this.machineLocked && affordable(8)) return 363;
        if (opposing && opposing.targets?.some(t => slot(t, c))) return 354;
        return -1;
      }

      // Core Orcust & Phantom Knights Engine Activations (strict golden ladder: Knightmare 360 -> Harp 359 -> Wand 358 -> Cloak 357 -> Bardiche 356 -> Cymbal 355 -> Galatea 354 -> Dingirsu 353 -> Boots 352 -> Brigandine 351 -> Savage 364!)
      if (id === M.knightmare) {
        if (c.location !== 16) return -1;
        // Wait until non-DARK bridges (Mermaid/Phoenix/Kagari/Halq) are done!
        if (canMermaidLine && (has(M.phoenix, 4) || has(M.mermaid, 4))) return -1;
        const canDumpHarp = !has(M.harp, 16) && deckCards.some(x => x.code === M.harp);
        const canDumpWand = !has(M.wand, 16) && deckCards.some(x => x.code === M.wand);
        const canDumpCymbal = !has(M.cymbal, 16) && deckCards.some(x => x.code === M.cymbal);
        return field.length > 0 && (canDumpHarp || canDumpWand || canDumpCymbal) ? 360 : -1;
      }
      if (id === M.harp) {
        if (c.location !== 16 || !affordable(1)) return -1;
        if (canMermaidLine && (has(M.phoenix, 4) || has(M.mermaid, 4))) return -1;
        return deckCards.some(x => x.code === M.cymbal || x.code === M.knightmare || x.code === M.girsu) ? 359 : -1;
      }
      if (id === M.wand) {
        if (c.location !== 16) return affordable(2) && hand.some(x => worldLegacyMonster(x) && allowedSummon(x)) ? 350 : -1;
        if (!affordable(32)) return -1;
        if (canMermaidLine && (has(M.phoenix, 4) || has(M.mermaid, 4)) || !this.darkLocked && has(M.halq, 64) &&
            linkPlan(M.halq) && affordable(64)) return -1;
        // Don't pull sole banished Cymbal Skeleton before Dingirsu has been summoned to attach it!
        const nonCymbalBanished = banished.some(x => orcustMonsters.has(x.code) && x.code !== M.cymbal);
        const waitingForDingirsu = !this.used.has(`summoned:${M.dingirsu}`) && has(M.galatea, 4) && !nonCymbalBanished;
        if (waitingForDingirsu) return -1;
        return banished.some(x => orcustMonsters.has(x.code)) ? 357 : -1;
      }
      if (id === M.cymbal) {
        if (c.location !== 16) return -1;
        if (ours) {
          if (!affordable(16)) return -1;
          // Own turn: revive Galatea (if we haven't summoned Dingirsu yet) OR revive Dingirsu!
          if (has(M.galatea, 16) && !has(M.galatea, 4) && !this.used.has(`summoned:${M.dingirsu}`)) return 354;
          if (has(M.dingirsu, 16) && !this.used.has(`summoned:${M.dingirsu}`)) return 352;
          return -1;
        }
        // Opponent's turn (with Babel!): Quick-Effect revive Dingirsu under Bardiche for double removal on real choke points (NOT Carobein / DroneTok / Kagari!)
        if (has(M.dingirsu, 16) && !this.used.has(`summoned:${M.dingirsu}`)) {
          const realThreat = enemies.some(
            x =>
              face(x) &&
              x.code !== M.dronesToken &&
              x.code !== M.kagari &&
              x.code !== M.carobein &&
              ([M.mermaid, M.phoenix, M.unicorn, M.galatea, M.bardiche, M.halq, M.dingirsu, M.savage, M.borrelsword, M.longirsu, M.enlilgirsu, M.sp, M.ip].includes(x.code as never) ||
                (x.attack ?? 0) >= 2500 ||
                (((x.type ?? 0) & 0x48020c0) !== 0 && ((x.link ?? 0) >= 2 || (x.rank ?? 0) >= 4 || (x.level ?? 0) >= 7))),
          );
          const sameRank4Pair = enemies.filter(x => face(x) && x.level === 4 && ![M.armageddon, M.candina, M.harp].includes(x.code as never)).length >= 2;
          const heavyBackrow = enemy.filter(x => x.location === 8).length >= 3;
          const nextMaterial = enemies.some(x => materialWindow(x) >= 98);
          const doubleRemoval = bardiche && [0, 1, 2, 3, 4].some(i => bardicheLinked(i) &&
            !own.some(x => x.location === 4 && x.sequence === i)) && enemyBoard.filter(x => sendValue(x) >= 55).length >= 2;
          const worthy = (realThreat || sameRank4Pair || nextMaterial || heavyBackrow || doubleRemoval ||
            state.phase >= 8 && state.phase < 256 && enemies.length >= 2 || state.phase === 512) &&
            (affordable(16) || (nextMaterial || doubleRemoval) && this.taxDraws < 2 && affordable(16, 3));
          if (worthy) return 368;
        }
        return hasBabel && state.phase === 512 && affordable(16) && grave.some(cymbalEndPhaseTarget) ? 351 : -1;
      }
      if (id === M.galatea) {
        return banished.some(x => (x.race ?? 0) === 32 || orcustMonsters.has(x.code)) && deckCards.some(x => x.code === M.babel || x.code === M.crescendo) ? 358 : -1;
      }
      if (id === M.galateaI) {
        if (c.location === 16) {
          // GY self-revive: banish another Orcust card (NOT sole Dingirsu!)
          const fodder = grave.some(x => x.code !== M.galateaI && x.code !== M.dingirsu && (orcustMonsters.has(x.code) || x.code === M.babel || x.code === M.crescendo));
          return fodder && affordable(16) && field.length < 4 ? 360 : -1;
        }
        return hand.length > 0 && !this.drawLocked && (!hasBabel ||
          [...deckCards, ...grave].some(worldLegacyMonster)) ? 362 : -1;
      }
      if (id === M.enlilgirsu) {
        if (c.location === 16) return enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 365 : -1;
        return banished.some(x => orcustMonsters.has(x.code) || x.code === M.wand || x.code === M.crescendo || x.code === M.babel) ? 363 : -1;
      }
      if (id === M.dingirsu) {
        // Replacement protection (description 96): protect our board on opponent's turn or chain!
        if (raw.description === 96) {
          if (ours && (state.phase === 4 || state.phase === 256) && chain.length === 0) return -1;
          return 365;
        }
        return 362; // On-summon trigger (send 1 enemy card OR attach banished Cymbal!)
      }
      if (id === M.bardiche) {
        // Ignition effect in Main Phase (opcode 11): send PK monster (Cloak) and set PK Spell/Trap (Fog Blade / Brigandine)!
        if (p.opcode === 11) {
          return deckCards.some(x => x.code === M.cloak || x.code === M.boots) ? 362 : -1;
        }
        // Trigger effect when DARK Xyz (Dingirsu) is summoned to its linked zone (opcode 12 / 16): pop best enemy card!
        return enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 368 : -1;
      }
      if (id === M.cloak) return c.location === 16 && !this.drawLocked ? 356 : -1;
      if (id === M.boots) return c.location === 16 && !this.drawLocked ? 348 : -1;
      if (id === M.babel) {
        if (c.location === 16) return hand.some(x => ownDiscardValue(x) >= 2400) && !hasBabel ? 344 : -1;
        return !hasBabel && (field.some(x => orcustMonsters.has(x.code)) || grave.some(x => orcustMonsters.has(x.code))) ? 362 : -1;
      }
      if (id === M.orcustReturn) return !this.drawLocked && hand.some(returnCost) ? 364 : -1;

      // Horus & World Crown & Accesscode modern package
      if (id === M.worldCrown) {
        if (n === 2 || c.location === 16) return !this.drawLocked && deckCards.some(worldLegacyBackrow) ? 366 : -1;
        if (c.location === 4 && opposing?.location === 4 && enemies.some(x => x.sequence === opposing.sequence &&
            ((x.type ?? 0) & 0x4802040) !== 0)) return 374;
        return -1;
      }
      if (id === M.accesscode) {
        if (p.opcode === 12) return 372; // Gain ATK from GY Link monster!
        return enemyBoard.some(accesscodeTarget) ? 368 : -1;
      }
      if (id === M.imsety && c.location === 2 && (hand.length < 2 || !deckCards.some(x => x.code === M.sarcophagus))) return -1;
      if (id === M.hapi && ([...grave, ...banished].filter(x => !slot(x, c)).length +
          enemy.filter(x => x.location === 16 || x.location === 32 && face(x)).length < 2 ||
          ![...grave, ...banished].some(x => !slot(x, c)) && !enemy.some(x => publicGraveRemovalValue(x, frame) >= 100)))
        return -1;
      if (id === M.qebehsenuef && !field.some(x => HORUS_BODIES.has(x.code))) return -1;
      if (id === M.sarcophagus && n === 1 && !enemyBoard.some(x => sendValue(x) > 0)) return -1;
      const horus = horusActivation(c, n, frame, horusContext);
      if (horus !== undefined) return horus > 0
        ? id === M.sarcophagus && n !== 1 && horusNeedsNonDark() ? 367
          : horus >= 240 ? 371 : id === M.imsety ? 366 : horus === 190 ? 363 : 355
        : -1;

      if (id === M.pankratops) return c.location === 4 && enemyBoard.some(x => remove(x) >= 75) &&
        (threatened(c) || !ours || enemyBoard.some(x => remove(x) >= 110)) ? 372 : -1;
      if (id === M.phantazmay) return c.location === 2 ? affordable(2) && allowedSummon(c) && !this.drawLocked &&
        (state.counts?.[0]?.[1] ?? deckCards.length) > 3 && enemies.some(x => (x.link ?? 0) > 0) ? 365 : -1 :
        opposing && field.some(threatened) && hand.some(x => ownDiscardValue(x) >= 1000) ? 375 : -1;
      if (id === M.lancea) return !ours && state.phase < 512 && (opposing && publicBanishEngine(opposing) ||
        enemy.some(x => [4, 8, 16].includes(x.location) && publicBanishTriggerValue(x, this.enemyUsed) >= 90)) ? 373 : -1;
      if (id === M.mindControl) return ours && affordable(64) && enemies.some(x => controlRoute(x) > 0) ? 370 : -1;

      // Borrelsword / S:P / I:P
      if (id === M.borrelsword) {
        if (n === 1) {
          const target = enemies.find(x => this.battleTarget && slot(x, this.battleTarget));
          return target && battle(c, target, true) > 0 ? 368 : -1;
        }
        // Quick effect (switch Attack monster to Defense for 2nd attack): prefer our OWN already-attacked non-Link monster, or enemy Attack non-Link when we have no other Attack non-Link!
        const ownAttackedNonLink = field.some(
          x => ((x.position ?? 0) & 1) && !((x.type ?? 0) & 0x4000000) && this.attackedBodies.has(`${x.controller}:${x.location}:${x.sequence}`),
        );
        const ownAnyAttackNonLink = field.some(x => ((x.position ?? 0) & 1) && !((x.type ?? 0) & 0x4000000));
        const enemyAttackNonLink = enemies.some(x => face(x) && ((x.position ?? 0) & 1) && !((x.type ?? 0) & 0x4000000));
        if (canBattle && (ownAttackedNonLink || !ownAnyAttackNonLink && enemyAttackNonLink ||
          !enemies.length && field.some(x => ((x.position ?? 1) & 1) && !((x.type ?? 0) & 0x4000000) &&
            directDamage + (c.attack ?? 3000) - (x.attack ?? 0) * remainingAttacks(x) >= state.lp[1] &&
            directDamage < state.lp[1]))) return 362;
        if (!ours && state.phase >= 8 && state.phase <= 128 && enemies.some(x => face(x) && ((x.position ?? 0) & 1) && (x.attack ?? 0) >= 2500)) return 358;
        return -1;
      }
      if (id === M.sp) {
        if (n !== 1) {
          const urgent = enemyBoard.some(x => spRemoval(x) >= 100);
          if (canBattle && !enemies.length && directDamage > 0 && (!urgent || directDamage >= state.lp[1])) return -1;
          return enemy.some(x => spRemoval(x) >= 65) ? 356 : -1;
        }
        const allies = field.filter(x => publicMonsterTargetable(x, frame));
        const targets = enemies.filter(x => face(x) && publicMonsterTargetable(x, frame));
        return opposing && (allies.filter(threatened).length >= 2 ||
          allies.length && targets.length && (allies.some(threatened) || !ours && enemies.some(x => materialWindow(x) >= 98)))
          ? 365 : -1;
      }
      if (id === M.ip) return ipRoute(c) ? 355 : -1;

      // Generic handtraps (Ash, Maxx C, Ghost Belle, Called By, etc.)
      if (id === HAND_TRAPS.ash && opposing) {
        if (!ours && [M.lightStage, M.terraforming, M.rota, M.candina, M.armageddon, M.scrapRecycler, M.engage].includes(opposing.card as never)) return -1;
        if ([M.mermaid, M.harp, M.knightmare, M.halq, HAND_TRAPS.maxx].includes(opposing.card as never)) return 372;
      }
      if (id === M.belle && opposing) {
        // Save Ghost Belle for high-impact GY revivals / Called By, NOT Kagari or low-value GY effects!
        if (opposing.card === M.kagari) return -1;
        if ([M.cymbal, NAMED_COUNTERS.called, M.fogBlade, M.wand].includes(opposing.card as never)) return 368;
        return counter(c, 'effect_chain', 0, 60) > 0 ? 355 : -1;
      }
      if (id === HAND_TRAPS.maxx) {
        if (ours || this.drawLocked || this.ownTax) return -1;
        if ((state.phase === 256 || state.phase === 512) && !chain.some(e =>
          e.owner === 1 && !e.disabled && !e.resolved && publicEffectSpecialSummons(e))) return -1;
      }
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => ours && !terminal,
        protectBoard: terminal,
        preserveLightRoute: false,
        priorityFieldTargets: bosses,
        breakingBoard: ours,
        minimumFieldThreat: 50,
        minimumAshThreat: 50,
      });
      if (standard !== undefined) return standard;
      if (id === DRAW_HAND_TRAPS.nyalus && state.phase > 4 && !chain.some(e =>
        e.owner === 1 && !e.disabled && !e.resolved && (publicEffectRevivesFromGrave(e) ||
          (e.location === 16 || e.location === 32) && publicEffectSummonsSource(e) && publicEffectSpecialSummons(e)))) return -1;
      const draw = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked,
        ownDrawTaxActive: this.ownTax,
        opponentDrawTaxActive: this.drawTaxes.size > 0,
        canContinueWithoutSearch: terminal,
      });
      if (draw !== undefined) return draw;
      const gy = graveInterruptionScore(c, frame);
      if (gy !== undefined) return gy;
      const add = additionalHandTrapScore(c, frame, { drawLocked: this.drawLocked }, this.recentSummon);
      if (add !== undefined) return add;
      if (id === LIGHTNING_STORM) {
        const value = Math.max(stormValue(false), stormValue(true));
        return ours && !own.some(x => [4, 8].includes(x.location) && face(x)) && value >= 45 ? 370 + value / 20 : -1;
      }
      const board = boardSpellScore(c, frame, { drawLocked: this.drawLocked, drawProhibited: false, ownFieldLoss: x => 40 + Math.max(0, x.attack ?? 0) / 50 });
      if (board !== undefined) return board;
      const trap = controlTrapScore(c, frame, bosses, starters, 0, this.pendingSummon && detail(this.pendingSummon), this.recentSummon);
      if (trap !== undefined) return trap;
      return -1;
    };

    const position = (c: Card) => {
      if (bosses.has(c.code)) return 1;
      if ((c.attack ?? 0) <= 1000) return 4;
      if (state.turn === 1 && ours && (c.attack ?? 0) < 2000) return 4;
      return publicBattlePosition(c, state.cards, ours && state.turn > 1 && state.phase >= 4 && state.phase <= 128, false);
    };

    const readyAttackers = field.filter(x => ((x.position ?? 0) & 1) && !this.attackedBodies.has(`${x.controller}:${x.location}:${x.sequence}`));
    const battle = (a: Card, b: Card, resolvingBoost = false) => {
      if (a.code === M.borrelsword && !((a.status ?? 0) & 1) && face(b) && (b.attack ?? 0) > 0 &&
          (resolvingBoost || !used(M.borrelsword, 1))) {
        const gain = Math.ceil((b.attack ?? 0) / 2);
        const boosted = { ...a, attack: (a.attack ?? 3000) + gain };
        const weakened = { ...b, attack: gain };
        const value = publicBattleAttackValue(boosted, weakened, frame);
        if (value > 0) return value + (boosted.attack - gain >= state.lp[1] && ((b.position ?? 1) & 1) ? 7000 : 70);
      }
      if (((b.position ?? 0) & 1) && (a.attack ?? 0) === (b.attack ?? 0) && remove(b) <= 0) return -1;
      const base = publicBattleAttackValue(a, b, frame);
      if (base <= 0) {
        const power = (b.position ?? 1) & 12 ? b.defense ?? 0 : b.attack ?? 0;
        return (a.attack ?? 0) > power ? -3000 - (a.attack ?? 0) : base - (power - (a.attack ?? 0));
      }
      const otherCanBeatB = readyAttackers.some(x => !slot(x, a) && publicBattleAttackValue(x, b, frame) > 0);
      const exclusiveHard = enemies.some(e => !slot(e, b) && publicBattleAttackValue(a, e, frame) > 0 && !readyAttackers.some(x => !slot(x, a) && publicBattleAttackValue(x, e, frame) > 0));
      return otherCanBeatB && exclusiveHard ? base - 200 : base;
    };

    const fail = (message: string): never => {
      throw new Error(`OrcustPilot: ${message} (opcode=${p.opcode})`);
    };
    const emit = (answer: Answer, reason: string) => {
      this.trace.push({
        turn: state.turn,
        phase: state.phase,
        opcode: p.opcode,
        hint: this.hint,
        source,
        answer,
        reason,
      });
      return { answer, reason };
    };

    const choose = (o: Choice) => {
      if (o.card) {
        this.active = detail({ ...o.card, description: o.descriptionId ?? o.card.description });
        if (o.label === '发动' || o.label === '连锁发动') {
          const named = namedTarget(this.active);
          if (named) {
            this.announced = named.code;
            this.calledTarget = named.target;
          }
          if (this.active.code === M.ip) this.materialPlan = ipRoute(this.active)?.material ?? [];
        }
        if (o.label === '特殊召唤') this.materialPlan = o.card.code === M.dingirsu
          ? dingirsuMaterials() : (this.active.code === M.ip || (this.active.type ?? 0) & 0x4000000)
            ? (o.card.code === M.accesscode ? accesscodeLethalPlan() : undefined) ?? linkPlan(o.card.code) ?? [] : [];
        const plan = utilityPlans(frame, utilityContext).find(x => x.card === o.card!.code && x.location === o.card!.location);
        if (plan) {
          this.utilityQueue = [...plan.selectors];
          this.utilitySource = o.card.code;
        }
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        if (o.label === '攻击') {
          this.battleTarget = undefined;
          this.attacker = detail(o.card);
          this.attackedBodies.add(`${o.card.controller}:${o.card.location}:${o.card.sequence}`);
        }
      }
      return emit({ value: o.value }, 'rank legal Orcust routes and shared responses');
    };

    if (this.utilityQueue.length && source === this.utilitySource && p.opcode !== 20) {
      const d = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (d) {
        if (d.advance) this.utilityQueue.shift();
        return emit(d.answer, 'shared utility selection');
      }
    }
    if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'expand native field-first selection');

    if ([10, 11, 16].includes(p.opcode)) {
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          const c = detail(o.card!),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) {
            const description = Number.isInteger(o.descriptionId) ? o.descriptionId : o.card!.description;
            score = activation({ ...o.card!, description });
          }
          if (o.label === '特殊召唤') {
            if (c.location === 64) score = rank(c);
            else if (!allowedSummon(c)) score = -1;
            else if (id === M.boots) score = affordable(2) ? 352 : -1;
            else if (id === M.worldCrown) score = affordable(2) ? 363 : -1;
            else if (id === M.pankratops) score = enemies.length > field.length && affordable(2, 3) &&
              enemyBoard.some(x => remove(x) >= 75) ? 367 : -1;
            else if (HORUS_BODIES.has(id)) score = (horusSummon(c, horusContext) ?? -1) > 0 ? horusNeedsNonDark() ? 369 : 354 : -1;
            else score = affordable(c.location) ? 310 : -1;
          }
          if (o.label === '通常召唤' && !(avoidDump && (orcustMonsters.has(id) || id === M.wand ||
              id === M.armageddon || id === M.scrapRecycler)) && guardNormalSummon(id, c.level ?? 0) === undefined && id !== M.lancea &&
              (!this.summonTax([2], true) || this.taxDraws < 2)) {
            score =
              id === M.girsu ? 366 :
              id === M.armageddon ? 365 :
              id === M.scrapRecycler ? 364 :
              id === M.candina ? 362 :
              id === M.jetSynchron && (field.length > 0 || has(M.almiraj, 64)) ? 356 :
              (id === M.cloak || id === M.boots) && (field.length > 0 || has(M.almiraj, 64)) ? 352 :
              (id === M.cymbal || id === M.harp) && field.length > 0 ? 345 :
              field.length === 1 && !this.darkLocked && has(M.phoenix, 64) ? 332 :
              !field.length && !Object.values(HAND_TRAPS).includes(id as never) && id !== M.belle ? 140 : -1;
          }
          if (o.label === '覆盖魔法／陷阱' && ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536)) {
            if (id === M.brigandine) score = 364; // Set Brigandine after empty-field starters (Engage/Drones/Carobein)!
            else if (id === M.crescendo) score = 250;
            else if (id === M.fogBlade) score = 245;
            else if (id === NAMED_COUNTERS.called || id === M.eagleBooster) score = 180;
            else score = has(id, 8) ? 15 : 40;
          }
          if (o.label === '改变表示形式' && (!face(c) || (c.position ?? 0) !== position(c))) score = 45;
          if (o.label === '攻击') {
            if (c.direct && !this.directAttackLock) score = (c.attack ?? 0) > 0 ? (c.attack ?? 0) : -1;
            else score = Math.max(-1, ...enemies.map(x => battle(c, x)));
          }
          return { o, score };
        })
        .sort((a, b) => b.score - a.score);

      const enterBattle = p.choices?.find(o => o.label === '进入战斗阶段');
      if (enterBattle && directDamage >= state.lp[1] && !enemyBoard.length) return choose(enterBattle);
      if (ranked[0]?.score > 0) return choose(ranked[0].o);
      if (p.opcode === 16)
        return p.forced && ranked[0] ? choose(ranked[0].o) : emit({ value: -1 }, 'reserve optional interaction');
      const required = publicRequiredAttack(p.choices ?? [], o =>
        o.card ? Math.max(-1000, ...enemies.map(c => battle(detail(o.card!), c))) : -1000,
      );
      if (required) return choose(required);
      const next =
        p.choices?.find(o => o.label === (ours && state.turn > 1 ? '进入战斗阶段' : '结束回合')) ??
        p.choices?.find(o => ['结束回合', '进入主要阶段 2'].includes(o.label));
      if (next) return choose(next);
    }

    if (p.opcode === 12) {
      const code = p.code || p.card?.code;
      if (!code || !Number.isInteger(code) || code < 0) throw new Error('OrcustPilot: missing native effect confirmation card ID');
      const description = Number.isInteger(p.description) ? p.description :
        Number.isInteger(p.card?.description) ? p.card?.description : undefined;
      const onField = code === M.savage || code === M.dingirsu;
      const copies = own.filter(c => c.code === code && (!onField || c.location === 4));
      const card = p.card?.location ? { ...p.card, code, description } :
        { ...(copies.length === 1 ? copies[0] : { controller: p.player ?? 0, location: onField ? 4 : 0 }), code, description };
      return activation(card) > 0
        ? choose({ value: 1, label: '发动', card })
        : emit({ value: 0 }, 'decline optional effect');
    }

    if (p.opcode === 142) return emit({ value: this.announced ?? 14558127 }, 'announce card name');
    if (p.opcode === 13 || p.opcode === 30) {
      if (p.opcode === 30 || p.description === 30 || p.description === 31) {
        const attacker = this.attacker && field.find(c => slot(c, this.attacker!) && c.code === this.attacker!.code);
        if (!attacker) return fail('battle continuation has no live attacker');
        const direct = !this.directAttackLock && (attacker.attack ?? 0) > 0 && (!enemies.length || attacker.direct);
        const safe = direct || p.description !== 31 && enemies.some(c => battle(attacker, c) > 0);
        return emit({ value: Number(safe) }, safe ? 'continue safe attack' : 'decline unsafe attack replay');
      }
      if (p.description === M.enlilgirsu * 16 + 2) {
        const spareCard = hand.some(x => enliReturnValue(x) > 0);
        const best = enemies.filter(face).sort((a, b) => stealValue(b) - stealValue(a))[0];
        const lethal = canBattle && enemies.length === 1 && best && !this.directAttackLock &&
          field.filter(x => ((x.position ?? 1) & 1) && x.code !== M.mindControl)
            .reduce((sum, x) => sum + (x.attack ?? 0) * remainingAttacks(x), (best.position ?? 1) & 1 ? best.attack ?? 0 : 0) >= state.lp[1];
        return emit({ value: best && (lethal || spareCard && stealValue(best) >= 95) ? 1 : 0 }, 'weigh Enlilgirsu control against hand cost');
      }
      return emit({ value: 1 }, 'accept native continuation');
    }

    if (p.opcode === 14 && p.choices?.length) {
      if (source === LIGHTNING_STORM) {
        const modes = p.choices.flatMap(choice => {
          const desc = choice.descriptionId ?? Number(choice.label);
          return desc === LIGHTNING_STORM * 16 || desc === LIGHTNING_STORM * 16 + 1
            ? [{ choice, score: stormValue(desc === LIGHTNING_STORM * 16 + 1) }] : [];
        }).sort((a, b) => b.score - a.score);
        if (!modes.length) return fail('unrecognized Lightning Storm options');
        return emit({ value: modes[0].choice.value }, 'choose the more valuable Lightning Storm wipe');
      }
      if (source === M.hapi) {
        const targets = this.hapiTargets.length ? this.hapiTargets : (resolving?.targets ?? [])
          .flatMap(t => state.cards.filter(c => slot(c, t)));
        const hand = !this.drawLocked && targets.length === 2 && targets.every(c => c.controller === 0 && !(c.type && c.type & 0x4802040));
        const modes = hand ? [2, 3] : [3, 2];
        const choice = modes.map(n => p.choices!.find(x => (x.descriptionId ?? Number(x.label)) === M.hapi * 16 + n)).find(Boolean);
        if (choice) return emit({ value: choice.value }, 'resolve Hapi recovery by the selected owners');
        if (p.choices.length !== 1) return fail('unrecognized Hapi recovery options');
      }
      if (source === M.dingirsu) {
        const hasEnemyTarget = enemy.some(x => [4, 8].includes(x.location) && publicFieldRemovalValue(x, this.enemyUsed, { mode: 'send', targeted: false, cards: state.cards, chains: [...this.chains.values()] }) > 0);
        const wantSend = hasEnemyTarget && (!ours || state.turn > 1 || enemies.length > 0);
        const idx = wantSend ? 0 : Math.min(1, p.choices.length - 1);
        return emit({ value: p.choices[idx].value }, wantSend ? 'Dingirsu non-targeting send enemy card' : 'Dingirsu attach banished Cymbal Skeleton');
      }
      return emit({ value: p.choices[0].value }, 'select offered effect branch');
    }

    if ([18, 24].includes(p.opcode)) {
      const places = (p.places ?? [])
        .map((c, i) => ({
          c,
          i,
          value:
            c.controller === 0 && c.location === 4
              ? this.summonTarget === M.dingirsu && bardicheLinked(c.sequence)
                ? 200 // Put Dingirsu directly under Rusty Bardiche's arrow to trigger Bardiche pop!
                : c.sequence >= 5
                  ? ((own.find(x => x.code === this.summonTarget)?.type ?? 0) & 0x4000000) ? 100 : -100
                  : ([30, 50, 29, 48, 28][c.sequence] ?? 0)
              : c.controller === 0 && c.location === 8
                ? -Number(this.impermColumns.has(c.sequence)) * 2000 -
                  Number(enemyBoard.some(x => x.location === 8 && !face(x) && x.sequence === 4 - c.sequence)) * 40
                : 0,
        }))
        .sort((a, b) => b.value - a.value);
      return emit({ indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) }, 'select zone');
    }

    if (p.opcode === 19) {
      const c = own.find(x => x.code === p.code),
        attack = c ? position(c) === 1 : true;
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }

    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order chain/cards');
    if (p.opcode === 26 && p.finishable) return emit({ cancel: true }, 'finish native materials');

    if (p.opcode === 23) {
      const { cards = [], mandatory = [], target, mode = 0 } = p;
      if (!integer(target) || (mode !== 0 && mode !== 1) ||
          !integer(p.min ?? 0) || !integer(p.max ?? 0)) return fail('malformed native sum request');
      for (const { parameter } of [...mandatory, ...cards]) {
        if (parameter === undefined || !Number.isInteger(parameter) || parameter < -0x80000000 || parameter > 0xffffffff)
          fail('invalid native sum contribution');
      }
      // In exact mode, sending an additional Orcust to the grave can be the better route.
      const scores = cards.map(card => expend(detail(card)));
      const score = (_: Card, i: number) => scores[i];
      let indices = solveSelectSum(p, score);
      if (!mode && indices?.length) {
        const value = (group: number[]) => group.reduce((sum, i) => sum + scores[i], 0);
        for (let n = indices.length + 1; n <= Math.min(cards.length, p.max || cards.length); n++) {
          const alternative = solveSelectSum({ ...p, min: n, max: n }, score);
          if (alternative && value(alternative) > value(indices)) indices = alternative;
        }
      }
      if (indices) return emit({ indices }, 'select a legal native sum group');
      if (p.cancelable) return emit({ cancel: true }, 'no legal sum group');
      return fail('no native material group satisfies selectSum');
    }

    if (p.opcode === 20) {
      const cards = p.cards ?? [];
      const min = p.min ?? 1;
      const max = Math.min(p.max ?? cards.length, cards.length);
      const groups = Array.from({ length: max + 1 }, () => new Map<number, { indices: number[]; score: number }>());
      groups[0].set(0, { indices: [], score: 0 });

      for (const [index, card] of cards.entries()) {
        const value = card.location === 2 && card.controller === 0 ? ownDiscardValue(detail(card)) : expend(detail(card));
        for (let count = max; count > 0; count--) {
          for (const [sum, group] of groups[count - 1]) {
            const total = Math.min(min, sum + (card.tribute ?? 1));
            const score = group.score + value;
            if (score > (groups[count].get(total)?.score ?? -Infinity)) {
              groups[count].set(total, { indices: [...group.indices, index], score });
            }
          }
        }
      }
      const indices = groups.find(g => g.has(min))?.get(min)?.indices;
      if (indices && sourceFieldSendable(p as unknown as NativePrompt, indices)) {
        if (source === this.utilitySource && this.utilityQueue[0] === 'utility-tribute') this.utilityQueue.shift();
        return emit({ indices }, 'release a legal native tribute group');
      }
      if (p.cancelable) return emit({ cancel: true }, 'no legal tribute group');
      return fail('no native release group meets the tribute requirement');
    }

    if (p.cards?.length && [15, 26].includes(p.opcode)) {
      if (source === M.ip && p.cards.every(c => c.location === 64)) {
        const ip = field.find(c => c.code === M.ip && (resolving?.sequence === undefined || c.sequence === resolving.sequence));
        if (!ip) return fail('I:P Extra Deck choice without its field instance');
        const offered = p.cards.map(detail);
        const route = ipRoute(ip, offered);
        const target = route?.target ?? offered.find(c => allowedSummon(c) && linkPlan(c.code, field, state.cards, ip));
        if (!target) return fail('I:P exhausted its legal Link Summon routes');
        this.materialPlan = route?.material ?? linkPlan(target.code, field, state.cards, ip) ?? [];
        this.summonTarget = target.code;
        return emit({ indices: [offered.indexOf(target)] }, 'select an offered Link target using I:P');
      }
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if (this.hint === 549 && this.attacker &&
          p.cards!.every((x): x is Card & { sequence: number } => x.sequence !== undefined) && isBattleAttackTargetPrompt(ours, canBattle && state.phase >= 8,
          chain.length, p.min ?? 0, p.max ?? 0, p.cards!)) return battle(this.attacker, c);
        if (this.hint === 533 || source === M.ip && loc === 4 && this.active?.location === 64)
          return expend(c) + (this.materialPlan.some(x => slot(x, c)) ? 10000 : 0);
        if (source === NAMED_COUNTERS.called) {
          if (c.controller !== 1 || loc !== 16) return -Infinity;
          if (this.calledTarget?.code === id && slot(c, this.calledTarget)) return 5000;
          return id === this.announced ? 1000 : publicGraveRemovalValue(c, frame);
        }

        if (source === DD_CROW) return graveInterruptionTargetValue(c, frame);

        // Starters & Searchers
        if (source === M.terraforming) return id === M.lightStage ? 4000 : id === M.babel ? 3200 : 2000;
        if (source === M.rota) return id === M.armageddon ? 4000 : 2500;
        if (source === M.foolish) {
          const hasFieldLv6 = field.some(x => ((x.type ?? 0) & 1) !== 0 && (x.level ?? 9) >= 1 && (x.level ?? 9) <= 6);
          const hasNormalLv4 =
            this.normalSummons === 0 &&
            hand.some(x => ((x.type ?? 0) & 1) !== 0 && (x.level ?? 9) >= 1 && (x.level ?? 9) <= 4 && !Object.values(HAND_TRAPS).includes(x.code as never) && x.code !== M.belle);
          const canUseDestrudo = !this.darkLocked && (hasFieldLv6 || hasNormalLv4);
          if (canUseDestrudo && id === M.destrudo) return 4200;
          if (!this.darkLocked && (hasFieldLv6 || hasNormalLv4) && hand.length > 0 && id === M.jetSynchron) return 4050;
          return id === M.harp ? 3900 : id === M.cymbal ? 3500 : 2500;
        }
        if (source === M.lightStage) {
          if (loc === 1) {
            const hasOtherNormal = has(M.candina, 2) || has(M.candina, 4) || has(M.armageddon, 2) || has(M.scrapRecycler, 2) || has(M.rota, 2);
            return hasOtherNormal && id === M.carobein ? 4100 : id === M.candina ? 3900 : id === M.carobein ? 3800 : 2500;
          }
          return c.controller === 1 ? 4000 : 1000;
        }
        if (source === M.candina) return has(M.lightStage, 8) && !has(M.carobein, 2) && id === M.carobein ? 4100 : id === M.lightStage ? 4000 : id === M.carobein ? 3800 : 2500;
        if (source === M.engage) {
          // ALWAYS prioritize Hornet Drones first for free Link-2 (Kagari + Token) while MMZ is empty; only search Eagle Booster if we already have Drones!
          if ((has(M.drones, 2) || used(M.drones, 0)) && id === M.eagleBooster) return 4100;
          return id === M.drones ? 4000 : id === M.eagleBooster ? 3500 : 2500;
        }
        if (source === M.kagari) return id === M.drones ? 4000 : id === M.engage ? 3800 : 2500;
        if (source === M.armageddon) return !this.darkLocked && has(M.halq, 64) && id === M.destrudo ? 4000 : id === M.harp ? 3900 : id === M.knightmare ? 3700 : 2500;
        if (source === M.scrapRecycler) {
          const alreadyHaveTuner = has(M.destrudo, 2) || has(M.destrudo, 16) || field.some(x => ((x.type ?? 0) & 0x1000) !== 0);
          if (!alreadyHaveTuner && !this.darkLocked && id === M.jetSynchron) return 4200;
          return id === M.harp ? 4000 : id === M.knightmare ? 3800 : id === M.jetSynchron ? 3600 : 2500;
        }
        if (source === M.girsu) return id === M.harp ? 4100 : id === M.knightmare ? 3900 : id === M.wand ? 3700 : id === M.cymbal ? 3500 : 2500;
        if (source === M.halq) return id === M.jetSynchron ? 4200 : id === M.belle ? 3800 : id === HAND_TRAPS.ash ? 3600 : 2500;
        if (source === M.mermaid || source === M.jetSynchron) return loc === 1 ? (id === M.knightmare ? 4200 : 2500) : ownDiscardValue(c);

        // Orcust GY & Link & Xyz selections
        if (source === M.knightmare) {
          if (loc === 1) {
            if (!has(M.harp, 16) && id === M.harp) return 4200;
            if (!has(M.wand, 16) && id === M.wand) return 4000;
            if (!has(M.cymbal, 16) && id === M.cymbal) return 3800;
            return 2500;
          }
          return c.controller === 0 ? (id === M.galatea ? 3600 : 3000 + (c.attack ?? 0)) : 1000;
        }
        if (source === M.harp) return id === M.cymbal ? 4200 : id === M.knightmare ? 3800 : id === M.girsu ? 3600 : 2500;
        if (source === M.wand) {
          const keepCymbalForDingirsu = !this.used.has(`summoned:${M.dingirsu}`) && has(M.galatea, 4);
          if (keepCymbalForDingirsu && id === M.cymbal) return 1500;
          return id === M.harp ? 4200 : id === M.knightmare ? 4000 : id === M.cymbal ? 3800 : 3000;
        }
        if (source === M.cymbal) {
          if (ours && has(M.galatea, 16) && !has(M.galatea, 4) && !this.used.has(`summoned:${M.dingirsu}`)) {
            return id === M.galatea ? 4300 : id === M.dingirsu ? 4000 : 3000;
          }
          if (!ours && this.used.has(`summoned:${M.dingirsu}`)) return cymbalEndPhaseTarget(c) ? 4400 : 3000;
          return id === M.dingirsu ? 4400 : id === M.galatea ? 4000 : id === M.enlilgirsu ? 3800 : 3000;
        }
        if (source === M.galatea) {
          if (loc === 32) return id === M.knightmare ? 4200 : id === M.harp ? 4000 : id === M.wand ? 3800 : 3200;
          if (loc === 1) {
            if (!hasBabel && !has(M.babel, 2) && id === M.babel) return 4300;
            if (id === M.crescendo) return 4200;
            return id === M.babel ? 3800 : 2500;
          }
        }
        if (source === M.galateaI) {
          if (loc === 1 || loc === 16) {
            if (p.cards?.every(x => x.location === 16) && this.hint === 503) {
              // Banish cost from GY to self-revive Galatea-I (never banish sole Dingirsu!)
              if (id === M.dingirsu) return -2000;
              return id === M.crescendo ? 4200 : id === M.knightmare ? 4000 : id === M.harp ? 3900 : id === M.cymbal ? 3800 : 3000;
            }
            return !hasBabel && id === M.babel ? 4400 : id === M.worldCrown ? 4300 : id === M.wand ? 4200 : id === M.babel ? 3800 : 3000;
          }
          return ownDiscardValue(c);
        }
        if (source === M.accesscode) {
          if (c.controller === 1) return 4800 + remove(c);
          if (loc === 16) return p.opcode === 15 && this.hint === 503 ? (id === M.enlilgirsu || id === M.galatea ? 3000 : 4200) : (c.link ?? 1) * 1000;
          return 2000;
        }
        if (source === M.worldCrown && loc === 1) return id === M.worldSuccession ? 4500 : worldLegacyBackrow(c) ? 4000 : -1;
        if (source === M.mindControl) return controlRoute(c);
        if (source === M.phantazmay && loc === 2) return c.code === M.lancea ? 0 : ownDiscardValue(c);
        if (source === M.pankratops) return c.controller === 1 ? 4500 + remove(c) : c.code === M.pankratops ? 2000 : -Infinity;
        if (source === M.enlilgirsu) {
          if (loc === 32) return id === M.girsu ? 4400 : id === M.harp ? 4300 : id === M.knightmare ? 4200 : id === M.crescendo ? 4100 : 3500;
          if (c.controller === 1) return 4600 + ((resolving?.effect ?? effect(this.active ?? c)) === 1
            ? Math.max(sendValue(c), materialWindow(c)) : stealValue(c));
          if (loc === 2) return enliReturnValue(c);
          return 2000;
        }
        if (source === M.orcustReturn) {
          // Always send from HAND (never sacrifice field Galatea/Dingirsu/Enlilgirsu!)
          if (loc === 2 && returnCost(c)) {
            const onlyStarter = starters.has(id) && !field.length && !grave.some(x => orcustMonsters.has(x.code)) &&
              !hand.some(x => !slot(c, x) && starters.has(x.code));
            return 4000 + ownDiscardValue(c) - Number(onlyStarter) * 4000;
          }
          return -3000;
        }
        if (source === M.dingirsu) {
          if (!resolving && loc === 4 && c.controller === 0 && (this.hint === 513 || this.hint === 533))
            return id === M.galateaI ? -Infinity : Number(this.materialPlan.some(x => slot(x, c))) * 10000 + expend(c);
          if (loc === 32) return id === M.cymbal ? 4500 : id === M.harp ? 4000 : 3200;
          if (c.controller === 1) {
            const alreadyPoppedByBardiche =
              (this.bardicheTarget && slot(c, this.bardicheTarget)) ||
              chain.some(x => x.owner === 0 && x.card === M.bardiche && x.targets?.some(t => slot(t, c)));
            const swordBonus = id === M.borrelsword || id === M.savage ? 500 : 0;
            return (alreadyPoppedByBardiche ? -5000 : 4500) + swordBonus + Math.max(sendValue(c), materialWindow(c));
          }
          return id === M.cymbal ? 4200 : 2000;
        }
        if (source === M.bardiche) {
          if (c.controller === 1) return 4500 + Math.max(remove(c), materialWindow(c)) -
            Number(publicPendingRemovalTargets(chain).some(t => slot(t, c))) * 3000;
          if (loc === 1) {
            if (id === M.cloak) return 4200;
            if (id === M.boots) return 4000;
            const jetReady = has(M.jetSynchron, 4) || (has(M.jetSynchron, 16) && hand.length > 0);
            if (jetReady && !field.some(x => x.level === 4) && !has(M.brigandine, 8) && has(M.savage, 64) && id === M.brigandine) return 4300;
            if (id === M.fogBlade) return 4100;
            return id === M.brigandine ? 3800 : 2500;
          }
        }
        if (source === M.cloak) return has(M.almiraj, 4) && id === M.brigandine ? 4200 : id === M.boots ? 4100 : 3000;
        if (source === M.boots) return has(M.almiraj, 4) && id === M.brigandine ? 4200 : id === M.fogBlade ? 4100 : 3000;
        if (source === M.unicorn && this.hint === 507) return c.controller === 1 ? remove(c) : -Infinity;
        if (source === M.savage) return loc === 16 ? (c.link ?? 1) * 1000 + (c.attack ?? 0) / 10 : 2000;
        if (source === M.fogBlade) {
          if (c.controller === 1) {
            const isChaining = opposing && opposing.location === 4 && c.code === opposing.card && c.sequence === opposing.sequence;
            return (isChaining ? 8000 : 4500) + remove(c);
          }
          return id === M.bardiche ? 4200 : 3000;
        }
        if (source === M.eagleBooster) return (c.sequence ?? 0) >= 5 ? 4200 : 3000;
        if (source === M.crescendo) return id === M.cymbal ? 4200 : id === M.harp ? 4100 : id === M.girsu ? 3900 : 3000;
        const horus = horusSelection(c, source, this.hint, frame, horusContext);
        if (source === M.hapi) return c.controller === 0 ? (horus ?? 0) + Number(darkMachine(c) && !has(id, 2)) * 100 +
          Number(loc === 32) * 60 : Math.max(0, publicGraveRemovalValue(c, frame)) - 20;
        if (horus !== undefined) return horus;
        if (source === M.sarcophagus && c.controller === 1) return sendValue(c);
        if (source === M.borrelsword) {
          if (ours && c.controller === 0 && this.attackedBodies.has(`${c.controller}:${c.location}:${c.sequence}`)) return 5000;
          if (ours && c.controller === 1) return 3500 + (c.attack ?? 0);
          if (!ours && c.controller === 1) return 4500 + (c.attack ?? 0);
          return c.controller === 0 ? 3000 - (c.attack ?? 0) : -2000;
        }
        if (source === M.sp) {
          if ((resolving?.effect ?? effect(this.active ?? c)) === 1) {
            if (this.spFirst && slot(c, this.spFirst)) return -Infinity;
            if (c.controller === 1) return 4500 + Math.max(spRemoval(c), materialWindow(c));
            return (threatened(c) ? 9000 - expend(c) : id === M.sp ? 6000 : 1000 + expend(c));
          }
          return c.controller === 1 ? 5000 + spRemoval(c) : -5000 - (c.attack ?? 0);
        }

        if (c.controller === 1) return remove(c);
        if (loc === 64) return rank(c);
        if (loc === 2) return ownDiscardValue(c);
        if (loc === 4 || loc === 8) return expend(c);
        return 0;
      };

      const ranked = p.cards.map((c, i) => ({ c, i, v: value(c) })).sort((a, b) => b.v - a.v);
      if (source === M.hapi) this.hapiTargets = ranked.slice(0, p.min ?? 2).map(x => detail(x.c));
      if (source === M.sp && ranked[0] && (resolving?.effect ?? effect(this.active ?? ranked[0].c)) === 1)
        this.spFirst ??= ranked[0].c;
      if (source === M.bardiche && ranked[0]?.c.controller === 1) {
        this.bardicheTarget = { controller: ranked[0].c.controller, location: ranked[0].c.location, sequence: ranked[0].c.sequence ?? 0 };
      }
      if ((this.hint === 509 || source === M.cymbal) && ranked[0]) this.summonTarget = ranked[0].c.code;
      const count = p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1);
      return emit({ indices: ranked.slice(0, count).map(x => x.i) }, 'select Orcust targets and materials');
    }

    return;
  }
}
