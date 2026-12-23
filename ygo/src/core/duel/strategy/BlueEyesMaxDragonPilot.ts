import { planLinkMaterials, hasLinkSummonZone, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode, solveSelectSum } from './SharedPilotGuardrails.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicEffectRevivesFromGrave, publicProtocolProtection,
  publicSelectionDetails,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue, publicGraveRemovalValue,
  publicBattleAttackValue,
  publicBattlePosition,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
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
  type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const BLUE_EYES_MAX = {
  // Core Blue-Eyes & Rituals
  bewd: 89631139,
  alternative: 38517737,
  chaosMax: 55410871,
  chaosDragon: 20654247,
  jetDragon: 30576089,
  abyssDragon: 64202399,
  dictator: 66961194,
  sage: 8240199,
  // Impcantation & Ritual searchers
  talismandra: 80701178,
  candoll: 53303460,
  penciplume: 82085295,
  bookstone: 18474999,
  chalislime: 65877963,
  manju: 95492061,
  diviner: 92919429,
  heraldArcLight: 79606837,
  // Core Spells & Traps
  creatureSwap: 31036355,
  shienSpy: 7672244,
  melody: 48800175,
  upstart: 70368879,
  potExtravagance: 49238328,
  chaosForm: 21082832,
  advancedRitualArt: 46052429,
  inception: 86758915,
  bingoMachine: 93437091,
  tradeIn: 38120068,
  ultimateFusion: 71143015,
  trueLight: 62089826,
  scapegoat: 73915051,
  recklessGreed: 37576645,
  // Extra Deck (Scapegoat Link ladder & utility)
  borreload: 31833038,
  borrelsword: 85289965,
  saryuja: 74997493,
  firewall: 5043010,
  gryphon: 65330383,
  unicorn: 38342335,
  phoenix: 2857636,
  underclock: 77058170,
  akashicMagician: 28776350,
  cerberus: 75452921,
  missus: 3987233,
  security: 99111753,
  linkSpider: 98978921,
  linkuriboh: 41999284,
  spiritDragon: 59822133,
  tyrantDragon: 11443677,
  ultimateDragon: 23995346,
  // Tokens
  sheepToken: 73915052,
} as const;

const M = BLUE_EYES_MAX;
const LOVING_DEFENDER = 47172959;
const sheepTokens = new Set<number>([73915052, 73915053, 73915054, 73915055]);
const impcantations = new Set<number>([M.talismandra, M.candoll, M.penciplume, M.bookstone]);
const ritualMonsters = new Set<number>([M.chaosMax, M.chaosDragon, M.chalislime]);
const dictatorDiscards = new Set<number>([M.bewd, M.alternative, M.jetDragon, M.abyssDragon, M.dictator, M.sage,
  M.bingoMachine, M.ultimateFusion, M.trueLight, 45467446, 79814787, 17947697, 88241506,
  80326401, 43219114, 17655904, 87025064, M.chaosMax, M.chaosDragon]);
const linkMarkers: Readonly<Partial<Record<number, number>>> = {
  [M.borreload]: 45, [M.borrelsword]: 139, [M.saryuja]: 135, [M.firewall]: 170, [M.gryphon]: 170,
  [M.security]: 130, [M.missus]: 5, [M.phoenix]: 160, [M.cerberus]: 136, [M.unicorn]: 42,
  [M.linkuriboh]: 2, [M.linkSpider]: 2, [M.akashicMagician]: 130, [M.underclock]: 10,
};
const idOf = (code: number, n = 0) => code * 16 + n;
const isDragon = (c: Card) => c.race === 8192 || [M.bewd, M.chaosMax, M.chaosDragon, M.alternative,
  M.jetDragon, M.abyssDragon, M.tyrantDragon, M.ultimateDragon, M.spiritDragon, M.borreload, M.borrelsword].includes(c.code as never);
const level = (c: Card) => c.level ?? (c.code === M.chalislime ? 7 : c.code === M.talismandra ? 6 :
  c.code === M.candoll ? 4 : c.code === M.penciplume ? 3 : c.code === M.bookstone ? 5 : isDragon(c) ? 8 : 0);
const atk = (c: Card) => Math.max(0, c.attack ?? (c.code === M.chaosMax ? 4000 :
  c.code === M.borreload || c.code === M.borrelsword ? 3000 : 0));
const live = (c: Card) => face(c) && !((c.status ?? 0) & 1);
const attackPosition = (c: Card) => !!((c.position ?? 1) & 1);
const key = (c: Card) => `${c.controller}:${c.location}:${c.sequence}`;
const ritualSpells = new Set<number>([M.advancedRitualArt, M.chaosForm, M.inception]);
const bosses = new Set<number>([M.chaosMax, M.chaosDragon, M.borrelsword, M.borreload, M.tyrantDragon, M.spiritDragon, M.jetDragon]);
const starters = new Set<number>([M.melody, M.manju, M.diviner, M.talismandra, M.candoll, M.advancedRitualArt, M.chaosForm, M.bingoMachine, M.tradeIn, M.chalislime, M.potExtravagance]);

type Card = UtilityCard & {
  overlays?: number[];
  level?: number;
  link?: number;
  linkMarker?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  canChangePosition?: boolean;
  canChangeControl?: boolean;
  forced?: boolean;
  tribute?: number;
  parameter?: number;
  available?: number;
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
  hint?: number | string;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean };

const slot = (a: { controller: number; location: number; sequence?: number }, b: { controller: number; location: number; sequence?: number }) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effect = (code: number, description?: number) =>
  description !== undefined && description >= code * 16 && description < code * 16 + 16
    ? description - code * 16
    : 0;

export class BlueEyesMaxDragonPilot {
  private materialPlan: Card[] = [];
  private readonly attackedBodies = new Map<string, number>();
  private readonly doubleAttack = new Set<string>();
  private readonly swordBoosted = new Set<string>();
  private readonly summonOrigins = new Map<string, number>();
  private readonly specialBatch = new Set<string>();
  private readonly enemyTaxes = new Map<number, number>();
  private readonly impermColumns = new Set<number>();
  private readonly pendingImperm = new Map<number, number>();
  private drawsGiven = 0;
  private turn = 0;
  private ritualTarget?: number;
  private calledTarget?: PublicTarget & { code: number };
  private defender?: PublicTarget;
  private chalislimeRisk = false;
  private drawProhibited = false;
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private chainingLink?: number;
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private drawLocked = false;
  private ownTax = false;
  private named = new PublicNamedNegation();
  private announced?: number;
  private summonTarget?: number;
  private attacker?: Card;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  readonly trace: any[] = [];

  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'blueeyesmaxdragon', stage: 'development', trace: this.trace };
  }

  private resetTurn() {
    this.used.clear();
    this.attackedBodies.clear();
    this.doubleAttack.clear();
    this.swordBoosted.clear();
    this.enemyUsed.clear();
    this.enemyTaxes.clear();
    this.impermColumns.clear();
    this.pendingImperm.clear();
    this.summonOrigins.clear();
    this.specialBatch.clear();
    this.attacker = this.defender = undefined;
    this.chainingLink = undefined;
    this.ritualTarget = undefined;
    this.drawsGiven = 0;
    this.drawLocked = this.drawProhibited = this.ownTax = this.chalislimeRisk = false;
  }

  private tax(sources: readonly number[], normal = false) {
    if (this.drawLocked) return 0;
    const copies = (code: number) => this.enemyTaxes.get(code) ?? 0;
    return (normal ? 0 : copies(HAND_TRAPS.maxx)) +
      (sources.includes(2) ? copies(DRAW_HAND_TRAPS.purulia) : 0) +
      (!normal && sources.some(loc => loc === 1 || loc === 64) ? copies(DRAW_HAND_TRAPS.fuwalos) : 0) +
      (!normal && sources.some(loc => loc === 16 || loc === 32) ? copies(DRAW_HAND_TRAPS.nyalus) : 0);
  }

  private observe(messages: Message[], turn: number, turnPlayer = 0) {
    if (messages.length < this.cursor) throw new Error('BlueEyesMaxDragonPilot: native history regressed');
    const events = messages.slice(this.cursor);
    const newTurns = events.filter(e => e.opcode === 40).length;
    let relTurnPlayer = turnPlayer ^ (newTurns & 1);
    if (turn !== this.turn && !newTurns) this.resetTurn();
    this.turn = turn;
    for (const m of events) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      if (b[0] !== m.opcode || m.opcode === 1)
        throw new Error(`BlueEyesMaxDragonPilot: invalid native event ${m.opcode}`);
      this.confirmed.observe(m.opcode, b);
      if (m.opcode === 40) {
        this.resetTurn();
        relTurnPlayer ^= 1;
      }
      if (m.opcode === 41) {
        this.active = this.attacker = this.defender = undefined;
        this.materialPlan = [];
        this.summonTarget = this.ritualTarget = undefined;
      }
      const address = (at: number): PublicTarget => ({ controller: b[at], location: b[at + 1], sequence: b[at + 2] });
      if (m.opcode === 110 && b.length === 9) {
        const from: PublicTarget = { controller: relTurnPlayer, location: b[2], sequence: b[3] };
        this.defender = b[6] === 4 ? { controller: 1 - relTurnPlayer, location: b[6], sequence: b[7] } : undefined;
        if (from.controller === 0 && !slot(from, this.attacker ?? { controller: -1, location: 0 })) {
          this.attacker = { ...from, code: 0 };
          const addr = key(this.attacker);
          this.attackedBodies.set(addr, (this.attackedBodies.get(addr) ?? 0) + 1);
        }
      }
      if (m.opcode === 114) this.defender = undefined;
      if (m.opcode === 2 && b.length === 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        if (link?.owner === 1 && link.card === HAND_TRAPS.imperm && link.location === 8 &&
            link.sequence !== undefined && link.sequence < 5 && v.getUint32(3, true) === 1 << (8 + link.sequence))
          this.pendingImperm.set(this.resolving, 4 - link.sequence);
      }
      if (m.opcode === 50 && b.length === 17) {
        const from = address(5), to = address(9);
        if (from.location === 4 && !slot(from, to)) {
          this.attackedBodies.delete(key({ ...from, code: 0 }));
          this.doubleAttack.delete(key({ ...from, code: 0 }));
          this.swordBoosted.delete(key({ ...from, code: 0 }));
          this.summonOrigins.delete(key({ ...from, code: 0 }));
        }
        if (to.controller === 0 && to.location === 4 && from.location !== 4)
          this.summonOrigins.set(key({ ...to, code: 0 }), from.location);
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9)
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
      if (m.opcode === 60 && this.pendingSummon?.controller === 0) {
        this.drawsGiven += this.tax([2], true);
        this.summonOrigins.delete(key(this.pendingSummon));
      }
      if (m.opcode === 62 && this.pendingSummon?.controller === 0) {
        this.specialBatch.add(key(this.pendingSummon));
        if (ritualMonsters.has(this.pendingSummon.code) && ritualSpells.has(this.active?.code ?? -1)) this.chalislimeRisk = false;
      }
      if (m.opcode === 61 || m.opcode === 63) {
        if (m.opcode === 63 && this.specialBatch.size) {
          this.drawsGiven += this.tax([...this.specialBatch].map(addr => this.summonOrigins.get(addr) ?? 0));
          for (const addr of this.specialBatch) this.summonOrigins.delete(addr);
          this.specialBatch.clear();
        }
        if (m.opcode === 63 && this.pendingSummon?.controller === 0) this.used.add(`summoned:${this.pendingSummon.code}`);
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect(card, description);
        this.chains.set(b[16], {
          card,
          description,
          effect: n,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
        });
        this.chainingLink = b[16];
        if (b[9] === 1 && card === HAND_TRAPS.imperm && b[6] === 8 && b[7] < 5 && (b[8] & 10))
          this.pendingImperm.set(b[16], 4 - b[7]);
        if (b[9] === 0) {
          this.used.add(`${card}:${n}`);
          this.used.add(`${card}:${n}:${b[6]}`);
        } else {
          this.enemyUsed.add(`${card}:${n}:${b[6]}`);
        }
      }
      if (m.opcode === 71) this.chainingLink = undefined;
      if (m.opcode === 83 && this.resolving === undefined && this.chainingLink !== undefined) {
        const link = this.chains.get(this.chainingLink);
        if (link) {
          const targets = (link.targets ??= []) as PublicTarget[];
          for (let i = 2; i + 3 < b.length; i += 4) {
            const next = address(i);
            if (!targets.some(t => slot(t, next))) targets.push(next);
          }
        }
      }
      if (m.opcode === 72) {
        this.resolving = b[1];
        this.chainingLink = undefined;
      }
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
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
          }
          const column = this.pendingImperm.get(b[1]);
          if (column !== undefined) this.impermColumns.add(column);
          if (link.owner === 0) {
            if (link.card === M.potExtravagance) this.drawProhibited = true;
            if (link.card === M.chalislime && link.location === 2) this.chalislimeRisk = true;
            if (link.card === M.borrelsword && link.location === 4) {
              const addr = key({ code: M.borrelsword, controller: 0, location: 4, sequence: link.sequence });
              (link.effect === 0 ? this.doubleAttack : this.swordBoosted).add(addr);
            }
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.chains.clear();
        this.chainingLink = undefined;
        this.pendingImperm.clear();
        this.calledTarget = undefined;
        this.resolving = undefined;
        this.active = undefined;
        this.announced = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    state = artworkView(state);
    messages = artworkMessages(messages);
    this.observe(messages, state.turn, state.turnPlayer);
    const p = state.prompt;
    if (!p || (p.player !== undefined && p.player !== 0)) return;
    const hint = typeof p.hint === 'number' ? p.hint : this.hint;
    const fail = (why: string): never => {
      throw new Error(`BlueEyesMaxDragonPilot turn ${state.turn} phase ${state.phase} opcode ${p.opcode} hint ${hint}: ${why}`);
    };
    if (p.retry) return fail('native RETRY prompt');

    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === 4 && face(c)),
      hand = own.filter(c => c.location === 2),
      grave = own.filter(c => c.location === 16),
      deckCards = own.filter(c => c.location === 1),
      enemies = enemy.filter(c => c.location === 4);
    const has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc);
    const count = (id: number, loc: number) => own.filter(c => c.code === id && c.location === loc).length;
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()].filter(e => !e.resolved),
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled ? last : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving?.card ?? this.active?.code;
    const sourceEffect = resolving?.effect ?? effect(source ?? 0, this.active?.description);
    const frame: UtilityFrame = { ...state, used: this.used, enemyUsed: this.enemyUsed, chains: chain, plannedSpecialSummons: true };
    const ours = state.turnPlayer === 0;
    const inBattle = state.phase >= 8 && state.phase <= 128;
    const canBattle = ours && state.turn > 1 && (state.phase === 4 || inBattle);
    const extraLocked = field.some(x => impcantations.has(x.code) && live(x));
    const board = state.cards.map(c => ({ ...c, linkMarker: c.linkMarker ?? linkMarkers[c.code] }));
    const extra = own.filter(c => c.location === 64);
    const backrow = own.filter(c => c.location === 8);
    const usableSpell = (c: Card) => c.location !== 8 || !this.impermColumns.has(c.sequence ?? -1);
    const free = 5 - own.filter(x => x.location === 4 && (x.sequence ?? 0) < 5).length;
    const drawOkay = !this.drawLocked && !this.drawProhibited;
    const tax = (...locations: number[]) => this.tax(locations);
    const terminal = field.some(c => bosses.has(c.code));
    const remove = (c: Card) => (c.controller !== 1 ? -2000 : publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy' }));
    const spare = field.filter(c => !bosses.has(c.code));

    // Core Ritual availability checks
    const artUsable = count(M.bewd, 1) > 0;
    const chaosFormUsable =
      grave.some(x => x.code === M.bewd || x.code === M.alternative || x.code === 46986414) ||
      [...hand, ...field].filter(x => !ritualMonsters.has(x.code)).reduce((sum, c) =>
        sum + level(c), 0) >= 8;
    const hasRitualMonsterInHand = hand.some(x => x.code === M.chaosMax || x.code === M.chaosDragon);
    const ritualSpellUsable = (code: number) => code === M.advancedRitualArt ? artUsable :
      code === M.chaosForm ? chaosFormUsable : code === M.inception;
    const ritualSpellsInDeck = deckCards.filter(x => ritualSpells.has(x.code) && ritualSpellUsable(x.code));
    const practicalRitualSpell = [...hand, ...backrow].some(x => ritualSpells.has(x.code) &&
      ritualSpellUsable(x.code) && usableSpell(x));
    const hasUsableRitualSpellInHand =
      (has(M.advancedRitualArt, 2) && artUsable) ||
      (has(M.chaosForm, 2) && chaosFormUsable) ||
      has(M.inception, 2);

    const ownDiscardValue = (c: Card): number => {
      const id = c.code;
      // Blue-Eyes White Dragon in hand is great to discard for Melody: fuels Chaos Form GY banish!
      if (id === M.bewd && !has(M.alternative, 2)) return 2900;
      if (id === M.melody && count(M.melody, 2) >= 2) return 2800;
      if (id === M.advancedRitualArt && (!artUsable || count(M.advancedRitualArt, 2) >= 2)) return 2700;
      if (id === M.chaosMax && count(M.chaosMax, 2) >= 2) return 2600;
      if (id === M.talismandra && count(M.talismandra, 2) >= 2) return 2500;
      if (id === M.candoll && count(M.candoll, 2) >= 2) return 2500;
      if (id === M.creatureSwap && count(M.creatureSwap, 2) >= 2) return 2400;
      if (id === M.recklessGreed) return 2200;
      if (id === M.bewd) return 2100;
      if (id === M.creatureSwap && !field.some(x => impcantations.has(x.code)) && !has(M.talismandra, 2) && !has(M.candoll, 2)) return 1900;
      if (id === M.scapegoat) return 1700;
      if (id === M.manju && count(M.manju, 2) >= 2) return 1600;
      if (Object.values(HAND_TRAPS).includes(id as never)) return 400;
      if (id === M.chaosMax || id === M.advancedRitualArt || id === M.chaosForm) return 100;
      return 1100;
    };

    const expend = (c: Card): number =>
      c.controller === 1 ? 3000 + remove(c) :
      bosses.has(c.code) ? -4000 :
      sheepTokens.has(c.code) ? 2600 :
      c.code === M.linkSpider ? 2400 :
      c.code === M.linkuriboh ? 2300 :
      c.code === M.missus ? 2200 :
      c.code === M.manju ? 1800 :
      impcantations.has(c.code) ? 1500 :
      1000;

    const coordinates = (c: Card): [number, number] => (c.sequence ?? -1) < 5 ?
      [c.controller === 0 ? c.sequence ?? -1 : 4 - (c.sequence ?? -1), c.controller === 0 ? 0 : 2] :
      [c.sequence === (c.controller === 0 ? 5 : 6) ? 1 : 3, 1];
    const pointsAt = (from: Card, to: Card) => {
      const [x, y] = coordinates(from), [tx, ty] = coordinates(to);
      const sign = from.controller === 0 ? 1 : -1;
      const dx = (tx - x) * sign, dy = (ty - y) * sign;
      const marker = [[1, 2, 4], [8, 0, 32], [64, 128, 256]][dy + 1]?.[dx + 1] ?? 0;
      return Boolean(marker & (from.linkMarker ?? linkMarkers[from.code] ?? 0));
    };
    const mutual = (a: Card, b: Card) => face(b) && !slot(a, b) && pointsAt(a, b) && pointsAt(b, a);
    const linkPlaces = (id: number, materials: readonly Card[]) => {
      const remaining = board.filter(c => c.location === 4 && !materials.some(x => slot(c, x)));
      return [0, 1, 2, 3, 4, 5, 6].flatMap(sequence => {
        const card = { code: id, controller: 0, location: 4, sequence };
        const [x, y] = coordinates(card);
        if (remaining.some(c => {
          const [mx, my] = coordinates(c);
          return mx === x && my === y;
        })) return [];
        if (sequence >= 5 ? remaining.some(c => c.controller === 0 && (c.sequence ?? 0) >= 5) :
            !remaining.some(c => face(c) && pointsAt(c, card))) return [];
        return [{ sequence, mutual: remaining.filter(c => mutual(card, c)).length }];
      });
    };
    const linkPlan = (id: number, pool = spare, committed: readonly Card[] = []): Card[] | undefined => {
      if (extraLocked) return undefined;
      const base: LinkMaterialRule = { rating: own.find(x => x.code === id)?.link ?? 2, min: 2 };
      if (id === M.linkuriboh) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => (x.level ?? 0) === 1 && x.code !== M.linkuriboh });
      if (id === M.linkSpider) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => ((x.type ?? 0) & 0x4010) !== 0 && !((x.type ?? 0) & 32) });
      if (id === M.missus) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => (x.attribute ?? 0) === 1 && !bosses.has(x.code) });
      if (id === M.borrelsword) Object.assign(base, { rating: 4, min: 3, max: 4, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !bosses.has(x.code) });
      if (id === M.borreload) Object.assign(base, { rating: 4, min: 3, max: 4, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !bosses.has(x.code) });
      if (id === M.unicorn) Object.assign(base, { rating: 3, min: 2, max: 3, differentNames: true });
      if (id === M.security) Object.assign(base, { rating: 2, min: 2, max: 2 });
      if ([M.saryuja, M.firewall, M.gryphon].some(code => id === code))
        Object.assign(base, { rating: 4, min: 2, max: 4, differentNames: id !== M.firewall });
      if (id === M.phoenix || id === M.cerberus) Object.assign(base, { rating: 2, min: 2, max: 2, differentNames: true });
      const group = base.group;
      base.group = xs => (!group || group(xs)) && committed.every(c => xs.some(x => slot(x, c))) &&
        hasLinkSummonZone(board, xs) &&
        (id !== M.security && id !== M.firewall || linkPlaces(id, xs).some(z => z.mutual > 0) ||
          id === M.security && extra.some(x => x.code === M.saryuja || x.code === M.gryphon));
      return planLinkMaterials(pool.filter(c => !bosses.has(c.code)), base,
        c => (id === M.saryuja ? 10000 : 0) + expend(c) - 2350);
    };

    const rank = (c: Card): number => {
      const id = c.code;
      if (extraLocked) return -1;
      const plan = linkPlan(id);
      if (((c.type ?? 0) & 0x4000000) && !plan) return -1;
      if (id === M.gryphon) return plan && hand.length > 0 && grave.some(x => recoveryTrap(x) >= 50) ? 366 :
        plan && !terminal && state.turn === 1 ? 338 : -1;
      if (id === M.saryuja) return plan && (plan.length === 4 || plan.length >= 3 &&
        hand.some(x => isDragon(x) && !ritualMonsters.has(x.code))) ? 361 : -1;
      if (id === M.firewall) return plan && linkPlaces(id, plan).some(z => z.mutual) &&
        (enemies.length || grave.some(x => x.code === M.bewd || x.code === M.manju)) ? 369 : -1;
      if (id === M.security) return plan && enemies.some(x => bounce(x) >= 60) &&
        linkPlaces(id, plan).some(z => z.mutual) ? 374 : plan && field.length >= 3 &&
        extra.some(x => [M.saryuja, M.gryphon, M.firewall, M.borrelsword, M.borreload].some(code => x.code === code)) ? 354 : -1;

      const untargetableTower = enemies.some(x => face(x) && (x.code === M.chaosMax || (x.attack ?? 0) >= 3500));
      // Borreload steals opponent's untargetable Chaos MAX; Borrelsword runs over Chaos MAX & OTKs!
      if (id === M.borrelsword) return ours && state.turn > 1 ? 372 : 340;
      if (id === M.borreload) return ours && state.turn > 1 && untargetableTower ? 375 : 335;

      // Scapegoat 4-token Link ladder: 2 Tokens -> Missus Radiant, 1 Token -> Linkuriboh, 1 Token -> Link Spider -> Borrelsword/Borreload!
      const tokenCount = field.filter(x => sheepTokens.has(x.code)).length;
      if (id === M.missus) return !has(M.missus, 4) && tokenCount >= 2 ? 364 : -1;
      if (id === M.linkuriboh) return !has(M.linkuriboh, 4) && field.some(x => (x.level ?? 0) === 1 && x.code !== M.linkuriboh) ? 360 : -1;
      if (id === M.linkSpider) return !has(M.linkSpider, 4) && tokenCount >= 1 && (has(M.missus, 4) || has(M.linkuriboh, 4)) ? 358 : -1;

      if (id === M.phoenix) return ours && enemy.some(x => x.location === 8) && hand.length > 0 && spare.length >= 2 ? 330 : -1;
      if (id === M.cerberus) return ours && enemies.some(x => face(x) && x.code !== M.chaosMax) && hand.length > 0 && spare.length >= 2 ? 328 : -1;
      if (id === M.unicorn) return ours && enemy.some(x => [4, 8].includes(x.location) &&
        publicFieldRemovalValue(x, this.enemyUsed, { ...frame, mode: 'return', targeted: true }) > 0) &&
        hand.length > 0 && spare.length >= 2 ? 332 : -1;
      return -1;
    };

    const recoveryTrap = (c: Card) => c.code === M.trueLight ? 100 :
      c.code === HAND_TRAPS.imperm || c.code === NAMED_COUNTERS.called ? 95 :
      c.code === M.scapegoat ? 85 : c.code === M.recklessGreed ? 65 :
      ritualSpells.has(c.code) && ritualSpellUsable(c.code) ? 80 : ((c.type ?? 0) & 6) ? 25 : 0;
    const bounce = (c: Card) => publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'return' });
    const namedWhite = (c: Card) => c.code === M.bewd || c.code === M.alternative && c.location !== 2 ||
      c.alias === M.bewd && c.location !== 2;
    const liveWhite = [...field, ...grave].some(namedWhite);
    const impTarget = (c: Card) => {
      if (!impcantations.has(c.code)) return -Infinity;
      const findsMonster = c.code === M.talismandra && !this.drawLocked &&
        deckCards.some(x => x.code === M.chaosMax || x.code === M.chaosDragon);
      const findsSpell = c.code === M.candoll && !this.drawLocked && ritualSpellsInDeck.length > 0;
      const recoversMonster = c.code === M.penciplume && grave.some(x => ritualMonsters.has(x.code));
      const recoversSpell = c.code === M.bookstone && grave.some(x => ritualSpells.has(x.code) && ritualSpellUsable(x.code));
      return 40 + level(c) * 3 + Number(!hasRitualMonsterInHand && (findsMonster || recoversMonster)) * 180 +
        Number(!practicalRitualSpell && (findsSpell || recoversSpell)) * 170 +
        Number(findsMonster || findsSpell || recoversMonster || recoversSpell) * 35 -
        Number(this.used.has(`${c.code}:0:4`)) * 140;
    };
    const impFuel = (c: Card) => c.controller === 0 && (impcantations.has(c.code) || c.code === M.chalislime) ?
      (c.location === 4 && impcantations.has(c.code) ? 3500 : c.code === M.chalislime ? 900 : ownDiscardValue(c)) : -Infinity;
    const materialValue = (c: Card) => c.controller !== 0 ? -Infinity : c.location === 1 ? 5000 :
      c.location === 16 ? (c.code === M.bewd && !has(M.bewd, 4) && grave.filter(namedWhite).length === 1 ? 2600 : 4100) :
      bosses.has(c.code) ? -5000 : c.location === 4 && impcantations.has(c.code) ? 4400 :
      c.location === 2 ? ownDiscardValue(c) : expend(c);
    const fusionPlans = () => {
      const pool = [...hand, ...field, ...grave].filter(c => !ritualMonsters.has(c.code) || c.location === 16);
      const whites = pool.filter(namedWhite);
      const groups: { code: number; materials: Card[]; score: number }[] = [];
      for (let i = 0; i < whites.length; i++) {
        const a = whites[i];
        if (has(M.tyrantDragon, 64)) for (const b of pool) {
          if (!slot(a, b) && isDragon(b)) groups.push({ code: M.tyrantDragon, materials: [a, b], score: 0 });
        }
        if (has(M.ultimateDragon, 64)) for (let j = i + 1; j < whites.length; j++)
          for (let k = j + 1; k < whites.length; k++)
            groups.push({ code: M.ultimateDragon, materials: [a, whites[j], whites[k]], score: 0 });
      }
      for (const plan of groups) {
        plan.score = (plan.code === M.tyrantDragon ? 450 : 325) +
          plan.materials.reduce((n, c) => n + (c.location === 16 ? 80 : c.location === 4 ? -190 : -80) +
            Number(c.location === 4 && namedWhite(c) && enemy.some(x => face(x) && remove(x) >= 65)) * 190 -
            Number(bosses.has(c.code) && c.location === 4) * 350, 0);
      }
      return groups.sort((a, b) => b.score - a.score);
    };
    const canBuySummon = (locations: number[], payoff: number) => {
      const draws = tax(...locations);
      return !draws || payoff >= (terminal ? 180 : 85) + (draws - 1) * 75 + this.drawsGiven * 85;
    };

    const utilityContext = {
      banishValue: (c: UtilityCard) => (c.controller === 1 ? graveInterruptionTargetValue(c, frame) * 15 : -1000),
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: false,
      protectedCards: bosses,
    };

    const namedTarget = (c: Card) => {
      const revive = c.code === NAMED_COUNTERS.called && opposing && publicEffectRevivesFromGrave(opposing);
      if (revive) return calledRevivalTargetInstance(c, frame)?.code ?? calledEffectTarget(c, frame);
      return namedStarterProtection(c, frame, starters) ?? drawInterruptionCounterTarget(c, frame) ?? calledEffectTarget(c, frame);
    };
    const activation = (raw: Card, description?: number): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(id, description ?? raw.description ?? c.description);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn) || !usableSpell(c)) return -1;

      const named = namedTarget(c);
      if (named !== undefined) return 365;

      // Draw & Filter Spells
      if (id === M.potExtravagance) return drawOkay ? 380 : -1;
      if (id === M.upstart) return drawOkay && !battleLethal() ? 375 : -1;
      if (id === M.tradeIn) return drawOkay && hand.some(x => x.code === M.bewd || (x.code === M.chaosMax && count(M.chaosMax, 2) >= 2)) ? 368 : -1;
      if (id === M.bingoMachine) return !this.drawLocked ? 366 : -1;

      // Diviner of the Herald & Herald of the Arc Light & Modern Blue-Eyes support
      if (id === M.diviner) return !this.drawLocked && own.some(x => x.location === 64 && x.code === M.heraldArcLight) ? 364 : -1;
      if (id === M.heraldArcLight) {
        if (c.location === 16 || n === 1) return !this.drawLocked ? 366 : -1;
        if (c.location === 4) {
          if (!opposing || publicActivationNegationProtected(opposing, frame) || publicProtocolProtection(opposing, frame)) return -1;
          const priority = assessPublicEffect(opposing, frame).priority;
          const hitsBoss = opposing.targets?.some(t => t.controller === 0 && t.location === 4 &&
            field.some(x => slot(x, t) && bosses.has(x.code)));
          return priority >= 65 || publicEffectClearsBoard(opposing) || hitsBoss ? 372 : -1;
        }
        return -1;
      }
      if (id === M.dictator) {
        if (c.location === 2) return [...hand, ...deckCards].some(x => x.code === M.bewd) &&
          canBuySummon([2], grave.some(x => x.code === M.abyssDragon) && !practicalRitualSpell && !this.drawLocked ? 140 : 88) ? 356 : -1;
        return hand.some(x => dictatorDiscards.has(x.code) && ownDiscardValue(x) >= 800) &&
          grave.some(x => dictatorRevive(x) > 0) && canBuySummon([16], 145) ? 352 : -1;
      }
      if (id === M.jetDragon) {
        if (c.location === 2 || c.location === 16) return canBuySummon([c.location], 170) ? 358 : -1;
        return enemies.length > 0 ? 360 : -1;
      }
      if (id === M.abyssDragon) {
        if (n === 2 || c.location === 16) {
          if (!canBattle || !liveWhite) return -1;
          const boosted = readyAttackers.map(x => isDragon(x) && level(x) >= 8 ? { ...x, attack: atk(x) + 1000 } : x);
          const before = battleReach(readyAttackers, enemies);
          const after = battleReach(boosted, enemies);
          return after >= state.lp[1] && before < state.lp[1] ? 490 : after > before && !openLethal() &&
            (after - before >= 1800 || enemies.some(x => boosted.some(a => battle(a, x) > 0) &&
              !readyAttackers.some(a => battle(a, x) > 0))) ? 352 : -1;
        }
        if (this.drawLocked || !liveWhite) return -1;
        if (n === 1) return ours && state.phase === 512 &&
          deckCards.some(x => isDragon(x) && level(x) >= 8) ? 356 : -1;
        return ritualSpellsInDeck.length && !practicalRitualSpell ? 367 :
          ritualSpellsInDeck.some(x => !has(x.code, 2)) ? 336 : -1;
      }
      if (id === M.chaosDragon) return enemies.length > 0 ? 365 : -1;
      if (id === M.shienSpy) {
        const gain = Math.max(-1, ...field.map(x => giftGain(x, false)));
        return canBattle && state.phase === 4 && enemies.filter(x => (x.sequence ?? 0) < 5).length < 5 &&
          gain >= 600 ? 372 : -1;
      }

      // The Melody of Awakening Dragon: discard 1 to grab 2 big Blue-Eyes dragons (Chaos MAX + Alternative / Chaos MAX)!
      if (id === M.melody) {
        if (this.drawLocked) return -1;
        const targetsInDeck = deckCards.filter(x => x.code === M.chaosMax || x.code === M.alternative || x.code === M.bewd).length;
        if (targetsInDeck === 0) return -1;
        const discardable = hand.filter(x => !slot(x, c) && ownDiscardValue(x) >= 1100);
        if (!hasRitualMonsterInHand && hand.length >= 2) return 362;
        if (discardable.length > 0 && count(M.chaosMax, 1) > 0) return 358;
        return -1;
      }

      // Manju of the Ten Thousand Hands
      if (id === M.manju) return !this.drawLocked ? 360 : -1;

      // Impcantations (Talismandra / Candoll / Penciplume / Bookstone / Chalislime)
      if (impcantations.has(id)) {
        if (c.location === 4) {
          if (id === M.penciplume) return grave.some(x => ritualMonsters.has(x.code)) ? 362 : -1;
          if (id === M.bookstone) return grave.some(x => ritualSpells.has(x.code) && ritualSpellUsable(x.code)) ? 362 : -1;
          return !this.drawLocked ? 362 : -1;
        }
        if (c.location === 2) {
          if (this.drawLocked || !canBuySummon([2, 1], hasRitualMonsterInHand && practicalRitualSpell ? 138 : 95)) return -1;
          // Don't flood field with extra Impcantations if we already have Chaos MAX on board and no Creature Swap
          const haveLowBodyForSwap = field.some(x => impcantations.has(x.code));
          if (has(M.chaosMax, 4) && hasRitualMonsterInHand && hasUsableRitualSpellInHand && (haveLowBodyForSwap || !has(M.creatureSwap, 2))) return -1;
          if (id === M.talismandra && count(M.candoll, 1) === 0 && !deckCards.some(x => impcantations.has(x.code) && x.code !== id)) return -1;
          if (id === M.candoll && count(M.talismandra, 1) === 0 && !deckCards.some(x => impcantations.has(x.code) && x.code !== id)) return -1;
          // Prioritize Impcantation that searches the missing piece!
          if (id === M.talismandra && !hasUsableRitualSpellInHand) return 356;
          if (id === M.candoll && !hasRitualMonsterInHand) return 356;
          if (has(M.creatureSwap, 2) && !haveLowBodyForSwap) return 352;
          return !hasRitualMonsterInHand || !hasUsableRitualSpellInHand ? 350 : -1;
        }
        return -1;
      }
      if (id === M.chalislime) {
        if (c.location === 2) {
          const best = Math.max(-1, ...deckCards.map(impTarget));
          const risk = !(hasRitualMonsterInHand && practicalRitualSpell);
          return !this.drawLocked && free > 0 && best >= 90 && canBuySummon([1], best / 2) &&
            hand.some(x => !slot(x, c) && ownDiscardValue(x) >= 800) &&
            (!risk || best >= 220 && (hasRitualMonsterInHand || practicalRitualSpell) || state.lp[0] > 5000 && !terminal)
            ? 355 : -1;
        }
        const cost = [...field, ...hand].filter(x => !slot(x, c)).some(x => impFuel(x) >= 1000);
        return c.location === 4 && ours && cost && !openLethal() &&
          enemies.some(x => remove(x) >= 65) ? 381 : -1;
      }

      // Ritual Spells: Advanced Ritual Art & Chaos Form
      if (ritualSpells.has(id)) {
        if (id === M.inception && c.location === 16) return !this.drawLocked &&
          [...field, ...hand].some(x => impFuel(x) > 1000) && deckCards.some(x => impTarget(x) >= 80) &&
          canBuySummon([1], 125) ? 346 : -1;
        if (!canBuySummon([2], this.chalislimeRisk ? 260 : !terminal ? 180 : 80) && !ritualCompletesLethal()) return -1;
        const priority = id === M.advancedRitualArt ? 354 : id === M.chaosForm ? 350 : 348;
        return ritualSpellUsable(id) && hasRitualMonsterInHand ? priority + Number(this.chalislimeRisk) * 60 : -1;
      }
      if (id === M.ultimateFusion) return !extraLocked && canBuySummon([64], 150) &&
        (fusionPlans()[0]?.score ?? 0) > 360 && !openLethal() ? 353 : -1;

      if (id === M.creatureSwap) {
        if (!ours || state.phase !== 4 || !enemies.length) return -1;
        const swing = Math.max(-1, ...field.map(x => giftGain(x, true)));
        return swing >= 600 ? 370 : -1;
      }

      // Blue-Eyes Alternative White Dragon
      if (id === M.alternative) {
        if (c.location === 2) return canBuySummon([2], 120) ?
          (ours && state.turn > 1 ? 348 : !has(M.chaosMax, 4) ? 335 : -1) : -1;
        // Field pop effect (cannot attack this turn if used): use if enemy has a monster >= 3000 ATK or annoying threat (not Chaos MAX since it's untargetable)
        const target = enemies.some(x => face(x) && x.code !== M.chaosMax && ((x.attack ?? 0) >= 3000 || remove(x) >= 180));
        return ours && target ? 344 : -1;
      }

      // Scapegoat: fire in opponent's End Phase (or Battle Phase to block lethal, or when targeted)
      if (id === M.scapegoat) {
        if (ours || !canBuySummon([0], 115) && state.phase === 512) return -1;
        if (state.phase === 512) return 360;
        if (opposing && opposing.targets?.some(t => slot(t, c))) return 358;
        if (state.phase >= 8 && state.phase <= 128) {
          const enemyAtk = enemies.filter(x => face(x) && ((x.position ?? 0) & 1)).reduce((s, x) => s + (x.attack ?? 0), 0);
          if (enemyAtk >= state.lp[0]) return 362;
        }
        return -1;
      }

      // Reckless Greed: chain multiple copies together, or fire when desperate / digging for ritual combo!
      if (id === M.recklessGreed) {
        if (!drawOkay) return -1;
        const setCount = own.filter(x => x.location === 8 && x.code === M.recklessGreed).length;
        if (opposing && opposing.targets?.some(t => slot(t, c))) return 356;
        if (chain.some(x => x.owner === 0 && x.card === M.recklessGreed)) return 372; // Always chain 2nd/3rd copy!
        if (ours && state.phase === 4) {
          if (setCount >= 2 || state.lp[0] <= 4000 || !has(M.chaosMax, 4)) return 346;
        }
        return -1;
      }

      if (id === M.borrelsword) {
        if (n === 0) {
          if (!inBattle || this.doubleAttack.has(key(c))) return -1;
          return swordPositionTargets(c).some(x => swordPositionValue(c, x) > 0) ? 360 : -1;
        }
        return currentAttacker && slot(c, currentAttacker) && currentDefender && face(currentDefender) &&
          safeDamage(c, currentDefender) && atk(currentDefender) > 0 ? 365 : -1;
      }
      if (id === M.borreload) {
        if (n === 1) {
          const target = currentDefender ?? (!this.attacker && state.phase === 64 && enemies.length === 1 ? enemies[0] : undefined);
          return target && ours && inBattle && (!currentAttacker || slot(c, currentAttacker)) &&
            canSteal(c, target) && outcome(c, target).damage < state.lp[1] ? 370 : -1;
        }
        return enemies.some(x => face(x) && (x.attack ?? 0) >= 2500 && safeDamage(c, x)) ? 345 : -1;
      }
      if (id === M.security || id === M.firewall) {
        if (id === M.firewall && n === 1)
          return canBuySummon([2], 100) && hand.some(x => x.race === 0x1000000 && !ritualMonsters.has(x.code)) ? 348 : -1;
        const colinked = board.some(x => x.location === 4 && mutual(c, x));
        const target = enemies.some(x => bounce(x) >= 65);
        return colinked && (target || id === M.firewall && grave.some(x => x.code === M.manju || x.code === M.bewd) &&
          (state.phase === 512 || !opposing)) ? 369 : -1;
      }
      if (id === M.gryphon) return hand.some(x => ownDiscardValue(x) >= 1000) &&
        backrow.filter(x => (x.sequence ?? 0) < 5).length < 5 && grave.some(x => recoveryTrap(x) >= 50) ? 365 : -1;
      if (id === M.saryuja) return n === 0 ? 350 : n === 2 ? drawOkay ? 371 : -1 :
        canBuySummon([2], 125) && hand.some(x => isDragon(x) && !ritualMonsters.has(x.code) &&
          x.code !== M.alternative) ? 359 : -1;
      if (id === M.linkuriboh) {
        if (c.location === 4) return !ours ? 355 : -1;
        return !extraLocked && canBuySummon([16], 125) && field.some(x => x.code === M.sheepToken) && !ours ? 340 : -1;
      }
      if (id === M.missus) return 350;
      if (id === M.unicorn) return enemy.some(x => [4, 8].includes(x.location) &&
        publicFieldRemovalValue(x, this.enemyUsed, { ...frame, mode: 'return', targeted: true }) > 0) ? 352 : -1;
      if (id === M.phoenix || id === M.cerberus) return enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 352 : -1;

      // Generic handtraps / spells / traps
      if (id === HAND_TRAPS.maxx && (this.drawLocked || this.ownTax || chain.some(e => e.owner === 0 && isDrawTax(e.card)) ||
          [256, 512].includes(state.phase) && !chain.some(e => e.owner === 1 && !e.disabled && publicEffectSpecialSummons(e)))) return -1;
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
      const draw = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked,
        ownDrawTaxActive: this.ownTax,
        opponentDrawTaxActive: this.enemyTaxes.size > 0,
        canContinueWithoutSearch: terminal,
      });
      if (draw !== undefined) return draw;
      const gy = graveInterruptionScore(c, frame);
      if (gy !== undefined) return gy;
      const add = additionalHandTrapScore(c, frame, { drawLocked: this.drawLocked }, this.recentSummon);
      if (add !== undefined) return add;
      const genericSpell = boardSpellScore(c, frame, { drawLocked: this.drawLocked, drawProhibited: this.drawProhibited, ownValue: x => bosses.has(x.code) ? 180 : 40 + atk(x) / 100 });
      if (genericSpell !== undefined) return genericSpell;
      const trap = controlTrapScore(c, frame, bosses, starters, 0, this.pendingSummon && detail(this.pendingSummon), this.recentSummon);
      if (trap !== undefined) return trap;
      return -1;
    };

    const dictatorRevive = (c: Card) => c.code === M.abyssDragon && (!this.drawLocked && liveWhite) ?
      (practicalRitualSpell ? 3900 : 4900) :
      c.code === M.jetDragon && liveWhite ? 4400 : namedWhite(c) ? 3900 : c.code === M.abyssDragon ? 2800 : 0;
    const currentAttacker = this.attacker && (
      field.find(x => slot(x, this.attacker!)) ??
      (ours ? field.find(x => x.location === this.attacker!.location && x.sequence === this.attacker!.sequence) : undefined)
    );
    const currentDefender = this.defender && (
      enemies.find(x => slot(x, this.defender!)) ??
      (ours ? enemies.find(x => x.location === this.defender!.location && x.sequence === this.defender!.sequence) : undefined)
    );
    const attacksLeft = (c: Card) => Math.max(0, (this.doubleAttack.has(key(c)) ? 2 : 1) -
      (this.attackedBodies.get(key(c)) ?? 0));
    const readyAttackers = field.filter(x => attackPosition(x) && attacksLeft(x) > 0);
    const safeDamage = (a: Card, b: Card) => !(b.code === LOVING_DEFENDER && live(b)) &&
      publicBattleAttackValue({ ...a, attack: 1 + Math.max(atk(b), b.defense ?? 0, 1850) },
        b, { cards: state.cards }) > 0;
    const canSteal = (a: Card, b: Card) => live(a) && b.canChangeControl !== false &&
      !((b.type ?? 0) & 0x4000) && b.code !== 86221741 && b.code !== 11738489 &&
      [0, 1, 2, 3, 4].some(sequence => !own.some(x => x.location === 4 && x.sequence === sequence) &&
        pointsAt(a, { code: 0, controller: 0, location: 4, sequence }));
    const outcome = (a: Card, b: Card, boosted = this.swordBoosted.has(key(a))) => {
      if (!safeDamage(a, b)) return { damage: 0, clears: false, survives: false, safe: false, gain: 0 };
      const defending = !attackPosition(b);
      const swing = a.code === M.borrelsword && live(a) && !boosted && face(b) && atk(b) > 0;
      const gain = swing ? Math.ceil(atk(b) / 2) : 0;
      const bPower = defending ? (face(b) ? b.defense ?? 0 : 1850) :
        swing && b.code !== 86221741 && b.code !== 11738489 ? Math.ceil(atk(b) / 2) : atk(b);
      const delta = atk(a) + gain - bPower;
      const piercing = a.code === M.chaosMax && live(a) ? 2 : 0;
      return { damage: Math.max(0, delta) * (defending ? piercing : 1),
        clears: delta > 0 || !defending && delta === 0, survives: defending || delta > 0,
        safe: delta >= 0, gain };
    };
    const battle = (a: Card, b: Card) => {
      const hit = outcome(a, b);
      if (hit.damage >= state.lp[1]) return 20000 + hit.damage;
      if (a.code === M.borreload && canSteal(a, b) && (!hit.survives || atk(b) >= 2500))
        return 8000 + Math.max(0, bounce(b)) * 3 + atk(b);
      if (!hit.safe || !hit.clears) return -1;
      if (!hit.survives && (bosses.has(a.code) && readyAttackers.filter(x => !slot(x, a)).length === 0 ||
          atk(a) === 0)) return -1;
      const clears = Math.max(0, remove(b));
      return (hit.survives ? 60 : -15) + hit.damage / 20 + clears / 3;
    };
    const battleReach = (attackers: readonly Card[], defenders: readonly Card[], extraAttack?: Card) => {
      const initial = attackers.map(c => ({ c, remaining: attacksLeft(c) + Number(!!extraAttack && slot(c, extraAttack)),
        boosted: this.swordBoosted.has(key(c)) }));
      const memo = new Map<string, number>();
      const walk = (bodies: typeof initial, foes: number): number => {
        if (!foes) return bodies.reduce((sum, x) => sum + x.remaining * atk(x.c), 0);
        const k = `${foes}|${bodies.map(x => `${x.remaining}:${atk(x.c)}:${Number(x.boosted)}`).join(',')}`;
        const cached = memo.get(k);
        if (cached !== undefined) return cached;
        let best = 0;
        bodies.forEach((a, i) => {
          if (!a.remaining) return;
          defenders.forEach((b, j) => {
            if (!(foes & 1 << j)) return;
            const hit = outcome(a.c, b, a.boosted);
            const steal = a.c.code === M.borreload && canSteal(a.c, b) && !hit.clears;
            if (!hit.clears && !steal) return;
            const rest = bodies.map((x, n) => n === i ?
              { c: { ...a.c, attack: atk(a.c) + hit.gain }, remaining: hit.survives && !steal ? a.remaining - 1 : 0,
                boosted: a.boosted || hit.gain > 0 } : x);
            best = Math.max(best, (steal ? 0 : hit.damage) + walk(rest, foes ^ (1 << j)));
          });
        });
        memo.set(k, best);
        return best;
      };
      return walk(initial, (1 << defenders.length) - 1);
    };
    const battleLethal = (extraLp = 0) => canBattle && enemies.every(face) &&
      battleReach(readyAttackers, enemies) >= state.lp[1] + extraLp;
    const openLethal = () => battleLethal();
    const ritualCompletesLethal = () => canBattle && hand.some(x => x.code === M.chaosMax) &&
      battleReach([...readyAttackers, { code: M.chaosMax, controller: 0, location: 4, sequence: 9, attack: 4000 }],
        enemies) >= state.lp[1];
    const giftGain = (gift: Card, swap: boolean) => {
      if (!canBattle || !field.some(x => slot(x, gift)) || bosses.has(gift.code) ||
          !face(gift) || gift.canChangeControl === false) return -Infinity;
      const recipients = swap ? enemies.filter(x => x.canChangeControl !== false) : [undefined];
      if (!recipients.length) return -Infinity;
      const base = battleReach(readyAttackers, enemies);
      if (base >= state.lp[1]) return -Infinity;
      return Math.min(...recipients.map(acquired => {
        const yours = readyAttackers.filter(x => !slot(x, gift));
        if (acquired && face(acquired) && attackPosition(acquired) && atk(acquired) > 0)
          yours.push({ ...acquired, controller: 0, sequence: 10 });
        const theirs = [...enemies.filter(x => !acquired || !slot(x, acquired)), { ...gift, controller: 1, sequence: 10 }];
        const reach = battleReach(yours, theirs);
        return reach >= state.lp[1] ? 16000 + reach : reach - base + (acquired ?
          Math.max(0, atk(acquired) - atk(gift)) / 2 + Math.max(0, bounce(acquired)) * 6 : 0);
      }));
    };
    const canGiftDefense = (c: Card) => canBattle && state.phase === 4 && impcantations.has(c.code) &&
      [...hand, ...backrow].some(x => (x.code === M.shienSpy || x.code === M.creatureSwap && enemies.length > 0) && usableSpell(x)) &&
      (readyAttackers.some(x => x.code === M.chaosMax && live(x)) || has(M.chaosMax, 2) && practicalRitualSpell);
    const position = (c: Card) => {
      if (impcantations.has(c.code)) return canGiftDefense(c) ? 4 : 1;
      if (bosses.has(c.code)) return 1;
      if (sheepTokens.has(c.code)) return 4;
      return publicBattlePosition(c, state.cards, canBattle, false);
    };
    const swordPositionTargets = (sword: Card) => [...field, ...enemies].filter(c =>
      !slot(c, sword) && attackPosition(c) && face(c) && c.canChangePosition !== false &&
      !((c.type ?? 0) & 0x4000000) && !linkMarkers[c.code]);
    const swordPositionValue = (sword: Card, target: Card) => {
      if (!swordPositionTargets(sword).some(c => slot(c, target))) return -Infinity;
      if (!ours) return target.controller === 1 && atk(target) >= 2500 ? atk(target) / 10 : -1;
      const current = battleReach(readyAttackers, enemies);
      if (current >= state.lp[1]) return -1;
      const ally = target.controller === 0;
      const boardAfter = ally ? enemies : enemies.map(c => slot(c, target) ? { ...c, position: 4 } : c);
      const bodiesAfter = (ally ? readyAttackers.filter(c => !slot(c, target)) : readyAttackers).slice();
      if (!bodiesAfter.some(c => slot(c, sword)) && currentAttacker && slot(currentAttacker, sword)) bodiesAfter.push(sword);
      const reach = battleReach(bodiesAfter, boardAfter, sword);
      return (reach >= state.lp[1] ? 10000 : 0) + reach - current +
        (ally && !attacksLeft(target) ? 100 : 0);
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
        this.active = detail(o.card);
        const description = o.descriptionId ?? o.card.description;
        if (description !== undefined) this.active = { ...this.active, description };
        if (o.label === '特殊召唤' && ((this.active.type ?? 0) & 0x4000000)) this.materialPlan = linkPlan(o.card.code) ?? [];
        if (['发动', '连锁发动'].includes(o.label)) {
          if (o.card.code === NAMED_COUNTERS.called) this.calledTarget = calledRevivalTargetInstance(this.active, frame);
          if (o.card.code === NAMED_COUNTERS.called || o.card.code === NAMED_COUNTERS.crossout)
            this.announced = namedTarget(this.active);
          if (o.card.code === M.ultimateFusion) this.materialPlan = fusionPlans()[0]?.materials ?? [];
          if (ritualSpells.has(o.card.code)) this.ritualTarget = undefined;
        }
        const plan = utilityPlans(frame, utilityContext).find(x => x.card === o.card!.code && x.location === o.card!.location);
        this.utilityQueue = plan ? [...plan.selectors] : [];
        this.utilitySource = plan?.card;
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        if (o.label === '攻击') {
          this.attacker = detail(o.card);
          this.defender = undefined;
          const addr = key(this.attacker);
          this.attackedBodies.set(addr, (this.attackedBodies.get(addr) ?? 0) + 1);
        }
      }
      return emit({ value: o.value }, 'rank legal Blue-Eyes Chaos MAX routes');
    };

    if (this.utilityQueue.length && source === this.utilitySource) {
      const d = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (d) {
        if (d.advance) this.utilityQueue.shift();
        return emit(d.answer, 'shared utility selection');
      }
    }
    if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'expand native field-first selection');

    if ([10, 11, 16].includes(p.opcode)) {
      const choices = p.choices ?? [];
      if (!choices.length || choices.some(o => !Number.isInteger(o.value))) return fail('malformed native command options');
      const required = publicRequiredAttack(choices, o => o.card ? Math.max(-1000,
        ...enemies.map(c => battle(detail(o.card!), c))) : -1000);
      if (required) return choose(required);
      const battleStart = p.opcode === 11 && state.phase === 4 && choices.find(o => o.label === '进入战斗阶段');
      if (battleStart && openLethal()) return choose(battleStart);
      const forced = choices.filter(o => o.card?.forced);
      const ranked = (forced.length ? forced : choices).filter(o => o.card).map(o => {
        const c = detail(o.card!);
        const id = c.code;
        let score = -1;
        if (['发动', '连锁发动'].includes(o.label)) score = activation(o.card!, o.descriptionId);
        if (o.label === '特殊召唤') {
          if (c.location === 64) score = canBuySummon([64], id === M.security || id === M.firewall || id === M.gryphon ? 155 : 100) ? rank(c) : -1;
          else if (canBuySummon([c.location], id === M.alternative ? 135 : 85))
            score = id === M.alternative ? (ours && state.turn > 1 ? 350 : 335) : 310;
        }
        if (o.label === '通常召唤' && guardNormalSummon(id, level(c)) === undefined) {
          score = id === M.diviner && extra.some(x => x.code === M.heraldArcLight) ? 364 :
            id === M.manju && !this.drawLocked ? 360 :
            id === M.sage && (hand.some(x => x.code === M.bewd || x.code === M.jetDragon) || grave.some(namedWhite)) ? 350 :
            id === M.dictator && grave.some(x => dictatorRevive(x) > 0) && hand.some(x => dictatorDiscards.has(x.code)) ? 350 :
            !field.length && (level(c) === 1 && has(M.linkuriboh, 64) ||
              attackPosition(c) && canBattle && !enemies.length && atk(c) >= state.lp[1]) ? 140 : -1;
          const normalTax = this.tax([2], true);
          if (score > 0 && normalTax > 0) {
            const directLethalNs = attackPosition(c) && canBattle && !enemies.length && atk(c) >= state.lp[1];
            if (!directLethalNs) {
              const missingRitualPiece = !hasRitualMonsterInHand || !hasUsableRitualSpellInHand;
              const nsPayoff =
                id === M.manju || id === M.diviner ? (missingRitualPiece ? 145 : 30) :
                id === M.sage || id === M.dictator ? (missingRitualPiece ? 115 : 40) : 40;
              if (terminal || this.drawsGiven + normalTax > 2 || nsPayoff < 85 + (normalTax - 1) * 75 + this.drawsGiven * 85) {
                score = -1;
              } else {
                score -= normalTax * 40;
              }
            }
          }
        }
        if (o.label === '覆盖魔法／陷阱' && ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536)) {
          if (id === M.recklessGreed) score = 230;
          else if (id === M.scapegoat) score = 225;
          else if (id === HAND_TRAPS.imperm) score = field.length > 0 ? 180 : -1;
          else if (id === NAMED_COUNTERS.called) score = 170;
          else score = has(id, 8) ? 15 : 40;
        }
        if (o.label === '改变表示形式') {
          const wantsDefense = canGiftDefense(c) && [...hand, ...backrow].some(x =>
            usableSpell(x) && (x.code === M.shienSpy && giftGain({ ...c, position: 4 }, false) >= 600 ||
              x.code === M.creatureSwap && giftGain({ ...c, position: 4 }, true) >= 600));
          if (wantsDefense && attackPosition(c)) score = 385;
          else if (!(canGiftDefense(c) && !attackPosition(c)) && (!face(c) || (c.position ?? 0) !== position(c))) score = 45;
        }
        if (o.label === '攻击') score = c.direct ?
          atk(c) + Number(atk(c) >= state.lp[1]) * 20000 : Math.max(-1, ...enemies.map(x => battle(c, x)));
        return { o, score };
      }).sort((a, b) => b.score - a.score);

      if (ranked[0]?.score > 0 || forced.length) return choose(ranked[0].o);
      if (p.opcode === 16) {
        if (p.forced && ranked.length) return choose(ranked[0].o);
        const pass = choices.find(o => !o.card && o.value === -1);
        return pass ? choose(pass) : fail('missing native chain pass');
      }
      const next = (battleStart && readyAttackers.some(c => !enemies.length && atk(c) > 0 || enemies.some(x => battle(c, x) > 0))
        ? battleStart : undefined) ?? choices.find(o => ['结束回合', '进入主要阶段 2'].includes(o.label)) ??
        (battleStart || undefined);
      return next ? choose(next) : fail('no legal phase transition');
    }

    if (p.opcode === 12) {
      const code = resolvePromptCardCode({ opcode: p.opcode, code: p.code || p.card?.code });
      const link = resolving?.owner === 0 && resolving.card === code ? resolving : undefined;
      const active = this.active?.code === code ? this.active : undefined;
      const visible = own.filter(c => c.code === code && c.location !== 1 && c.location !== 64);
      const description = p.description ?? p.card?.description ?? link?.description ?? active?.description;
      const n = effect(code, description);
      const knownLocation = code === M.abyssDragon ? n === 2 ? 16 : 4 :
        code === M.heraldArcLight ? n === 1 ? 16 : 4 :
        code === M.borreload || code === M.borrelsword ? 4 : undefined;
      const matching = visible.filter(c => knownLocation === undefined || c.location === knownLocation);
      const card = p.card?.code === code ? p.card :
        visible.find(c => link && c.location === link.location && c.sequence === link.sequence) ??
        visible.find(c => active && slot(c, active)) ??
        visible.find(c => this.recentSummon && slot(c, this.recentSummon)) ??
        (matching.length === 1 ? matching[0] : active);
      if (!card) return fail(`cannot identify offered effect ${code}/${description ?? '-'}`);
      if (activation(card, description) > 0)
        return choose({ value: 1, label: '发动', card, descriptionId: description });
      return emit({ value: 0 }, 'decline optional effect');
    }

    if (p.opcode === 142) return this.announced !== undefined ?
      emit({ value: this.announced }, 'announce the selected counter target') : fail('missing card declaration');
    if (p.opcode === 13) {
      if (p.description === 30 || p.description === 31) {
        if (!ours || !inBattle || !currentAttacker || chain.length) return fail('battle confirmation without an active attack');
        const target = Math.max(-1, ...enemies.map(x => battle(currentAttacker, x)));
        const direct = atk(currentAttacker);
        const yes = p.description === 30 ? (enemies.length ? target > 0 : direct > 0) :
          direct >= state.lp[1] || direct > 0 && 60 + direct / 20 > target;
        if (!yes && p.description === 30) this.attacker = undefined;
        return emit({ value: Number(yes) }, p.description === 30 ? 'reassess the attack replay' : 'compare direct damage with the remaining targets');
      }
      if ([M.phoenix, M.cerberus, M.unicorn, M.gryphon].some(code => p.description === idOf(code, 1)))
        return emit({ value: Number(drawOkay && deckCards.length > 0) }, 'decide the co-link draw');
      if (p.description === idOf(M.ultimateFusion))
        return emit({ value: Number(enemy.some(x => [4, 8].includes(x.location) && face(x) && remove(x) > 0)) }, 'check the fusion destruction targets');
      if (!Number.isInteger(p.description)) return fail('malformed native confirmation');
      return emit({ value: 0 }, `decline unclassified confirmation ${p.description} from ${source ?? '-'}`);
    }
    if (p.opcode === 14) {
      const choices = p.choices;
      if (!choices?.length || choices.some(o => !Number.isInteger(o.value))) return fail('malformed native branch options');
      if (choices.length === 1) return emit({ value: choices[0].value }, 'accept the single legal branch');
      const id = (o: Choice) => o.descriptionId ?? Number(o.label);
      if (choices.every(o => [idOf(M.potExtravagance), idOf(M.potExtravagance, 1)].includes(id(o)))) {
        const protectLinks = !has(M.chaosMax, 4) && (field.some(c => sheepTokens.has(c.code)) ||
          [...hand, ...backrow].some(c => c.code === M.scapegoat)) && extra.length <= 9;
        const spend = choices.find(o => id(o) === idOf(M.potExtravagance, Number(!protectLinks)));
        if (spend) return emit({ value: spend.value }, 'weigh the extra draw against the remaining Link routes');
      }
      if (choices.every(o => [idOf(39238953), idOf(39238953, 1)].includes(id(o)))) {
        const preferHand = enemies.length >= 2 || readyAttackers.every(c => atk(c) < 3000);
        const option = choices.find(o => id(o) === idOf(39238953, Number(!preferHand)));
        if (option) return emit({ value: option.value }, 'weigh the opposing hand resource against its summoned body');
      }
      return emit({ value: choices[0].value }, `unclassified options ${choices.map(id).join(',')} from ${source ?? '-'}`);
    }

    if ([18, 24].includes(p.opcode)) {
      const count = Math.max(1, p.count ?? 0);
      if (!Number.isInteger(p.count) || !p.places || p.places.length < count) return fail('malformed native zone selection');
      const upcoming = this.summonTarget;
      const spots = upcoming === undefined ? [] : linkPlaces(upcoming, this.materialPlan);
      const places = p.places.map((c, i) => {
        let value = c.controller === 0 ? 0 : -100;
        if (c.controller === 0 && c.location === 4)
          value = (c.sequence >= 5 ? (upcoming && linkMarkers[upcoming] ? 100 : -100) :
            [30, 50, 29, 48, 28][c.sequence] ?? 0) + (spots.find(z => z.sequence === c.sequence)?.mutual ?? 0) * 150;
        if (c.controller === 0 && c.location === 8) {
          value = ([40, 49, 45, 48, 39, 50][c.sequence] ?? 0) -
            Number(this.impermColumns.has(c.sequence)) * 2000 -
            Number(enemy.some(x => x.location === 8 && x.sequence === 4 - c.sequence && !face(x))) * 45 -
            Number(backrow.some(x => Math.abs((x.sequence ?? -9) - c.sequence) === 1 && recoveryTrap(x) >= 85)) * 8;
        }
        return { i, value };
      }).sort((a, b) => b.value - a.value);
      return emit({ indices: places.slice(0, count).map(x => x.i) }, 'choose legal zones using columns and Link arrows');
    }

    if (p.opcode === 19) {
      if (!p.code || !p.choices?.length) return fail('missing native position options');
      const c = own.find(x => x.code === p.code) ?? { code: p.code, controller: 0, location: 4 };
      const wanted = position(c);
      const o = p.choices.find(o => o.value === wanted) ?? p.choices.find(o => o.value === (wanted === 1 ? 4 : 1)) ??
        p.choices.find(o => o.value === 8 || o.value === 2);
      return o ? emit({ value: o.value }, 'choose battle position for the current line') : fail('no legal battle position');
    }

    if ([21, 25].includes(p.opcode)) {
      if (!p.cards?.length) return fail('missing native ordering pool');
      return emit({ indices: p.cards.map((_, i) => i) }, 'keep the native trigger order');
    }

    if (p.opcode === 23) {
      const material = (c: Card) => {
        const known = detail(c);
        return { ...known, parameter: c.parameter ?? known.level };
      };
      const indices = solveSelectSum({
        ...p, cards: p.cards?.map(material), mandatory: p.mandatory?.map(material),
      }, materialValue);
      if (!indices || indices.length + (p.mandatory?.length ?? 0) > 63)
        return fail('no legal native sum group');
      return emit({ indices }, 'select legal summed ritual materials');
    }

    if ([15, 20, 26].includes(p.opcode)) {
      const toggle = p.opcode === 26;
      if (!Array.isArray(p.cards) || !Number.isInteger(p.min) || !Number.isInteger(p.max) ||
          p.min! < 0 || p.max! < 0 || p.opcode !== 20 && p.max! < p.min! ||
          toggle && !Array.isArray(p.selected)) return fail('malformed native card selection');
      const cards = p.cards.map(detail);
      const selected = (p.selected ?? []).map(detail);
      const remaining = cards.filter(c => !selected.some(x => slot(c, x)));
      const isAttackTarget = hint === 549 && p.opcode === 15 && !!currentAttacker &&
        cards.every((c): c is Card & { sequence: number } => c.sequence !== undefined) &&
        isBattleAttackTargetPrompt(ours, inBattle, chain.length, p.min!, p.max!, cards);
      const ritual = source !== undefined && ritualSpells.has(source) && !(source === M.inception && sourceEffect === 1);
      const ritualMaterial = ritual && ([500, 503, 504, 511, 531].includes(hint) ||
        toggle && this.ritualTarget !== undefined && ![501, 509, 526, 551].includes(hint));
      const linkMaterial = this.summonTarget !== undefined && !!linkMarkers[this.summonTarget] &&
        (hint === 533 || toggle && (source === undefined || source === this.summonTarget) && [...selected, ...cards].every(c => c.controller === 0 && c.location === 4));
      const fusionMaterial = source === M.ultimateFusion && (hint === 511 || toggle && this.summonTarget !== undefined &&
        [...selected, ...cards].every(c => c.controller === 0 && [2, 4, 16].includes(c.location)));
      if (isAttackTarget && p.cancelable && !cards.some(c => battle(currentAttacker!, c) > 0))
        return emit({ cancel: true }, 'cancel an unprofitable attack replay');
      if (linkMaterial || fusionMaterial || ritualMaterial || p.opcode === 20) {
        const min = p.min!, max = p.max!;
        const fixed = this.materialPlan;
        let group: Card[] | undefined;
        if (linkMaterial) {
          const matchesPlan = selected.every(x => fixed.some(y => slot(x, y))) &&
            fixed.every(x => [...selected, ...remaining].some(y => slot(x, y)));
          group = matchesPlan && fixed.length ? fixed :
            linkPlan(this.summonTarget!, [...selected, ...remaining], selected);
        } else if (fusionMaterial) {
          const possible = fusionPlans().filter(x => this.summonTarget === undefined || x.code === this.summonTarget);
          group = possible.find(x => selected.every(c => x.materials.some(y => slot(c, y))) &&
            x.materials.every(c => [...selected, ...remaining].some(y => slot(c, y))))?.materials;
        } else {
          const target = this.ritualTarget ?? hand.find(x => x.code === M.chaosMax)?.code ??
            hand.find(x => x.code === M.chaosDragon)?.code;
          const pool = remaining.filter(c => materialValue(c) > -Infinity &&
            (!ritualMaterial || c.code !== target || c.location !== 2 || hand.filter(x => x.code === target).length > 1) &&
            (!ritualMaterial || source !== M.advancedRitualArt || c.location === 1 && (((c.type ?? 0) & 16) || c.code === M.bewd)) &&
            (!ritualMaterial || source !== M.inception || impcantations.has(c.code) || c.code === M.chalislime) &&
            (!ritualMaterial || source !== M.chaosForm || c.location !== 16 || namedWhite(c) || c.code === 46986414));
          let score = -Infinity;
          const required = ritualMaterial ? target === M.chalislime ? 7 : 8 : min;
          const exact = ritualMaterial && source !== M.inception;
          const contribution = (c: Card) => ritualMaterial ? level(c) : c.tribute ?? 1;
          const search = (start: number, chosen: Card[], sum: number, value: number) => {
            if (sum >= required && (!exact || sum === required) &&
                chosen.length >= (p.opcode === 20 ? 1 : min) && value > score) {
              group = chosen;
              score = value;
            }
            if (chosen.length >= Math.min(max, 8) || sum >= required && exact) return;
            for (let i = start; i < pool.length; i++) {
              const c = pool[i], n = contribution(c);
              if (n <= 0 || exact && sum + n > required) continue;
              search(i + 1, [...chosen, c], sum + n, value + materialValue(c) / 10 - 510);
            }
          };
          search(0, selected, selected.reduce((n, c) => n + contribution(c), 0), 0);
        }
        if (group && (group.length > max || p.opcode !== 20 && group.length < min)) group = undefined;
        if (group && toggle && p.finishable && group.every(c => selected.some(x => slot(x, c))))
          return emit({ cancel: true }, 'submit the completed material group');
        if (group && group.some(c => !selected.some(x => slot(x, c)))) {
          const picks = cards.flatMap((c, i) => group!.some(x => slot(x, c)) &&
            !selected.some(x => slot(x, c)) ? [i] : []);
          if (picks.length) return emit({ indices: toggle ? picks.slice(0, 1) : picks }, 'pay the planned material group');
        }
        if (toggle && p.finishable && selected.length >= min)
          return emit({ cancel: true }, 'submit the legal native group after material offers changed');
        if (p.cancelable) return emit({ cancel: true }, 'decline a material route without a legal continuation');
        return fail('no legal native material continuation');
      }
      if (toggle && p.finishable && selected.length >= p.min! &&
          (source !== M.melody || hint !== 506 || selected.length >= p.max! || !remaining.length))
        return emit({ cancel: true }, 'finish the selected targets');
      if (toggle && selected.length >= p.max!) return fail('native selector reached max without finishing');
      if (!cards.length && !toggle && p.min === 0) return emit({ indices: [] }, 'accept empty native selection');
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (isAttackTarget) return battle(currentAttacker!, c);
        if (source === NAMED_COUNTERS.called) {
          if (this.calledTarget) return slot(this.calledTarget, c) && this.calledTarget.code === c.code ? 1000 : -Infinity;
          const target = this.announced ?? (resolving?.key ? undefined : namedTarget(this.active ?? c));
          return c.controller === 1 && loc === 16 && id === target ? 1000 : -Infinity;
        }
        if (source === DD_CROW) return graveInterruptionTargetValue(c, frame);

        if (source === M.creatureSwap || source === M.shienSpy) {
          if (c.controller !== 0 || loc !== 4) return -Infinity;
          if (resolving?.owner === 1) return expend(c) - Math.max(atk(c), c.defense ?? 0) / 3;
          const gain = giftGain(c, source === M.creatureSwap);
          return Number.isFinite(gain) ? gain : expend(c) - atk(c);
        }
        if (source === M.chalislime || source === M.inception && sourceEffect === 1) {
          if (loc === 1 && hint === 509) return impTarget(c);
          if (source === M.chalislime && loc === 2 && hint === 501)
            return ownDiscardValue(c) - Number(c.code === M.chalislime && !hasRitualMonsterInHand) * 700;
          if (hint === 504 && c.controller === 0) return impFuel(c);
          if (hint === 502 && c.controller === 1) return remove(c);
        }
        if (source === M.security || source === M.firewall && sourceEffect === 0)
          return c.controller === 1 ? (loc === 16 ? publicGraveRemovalValue(c, frame) : 150 + bounce(c)) :
            loc === 16 ? dictatorDiscards.has(id) || id === M.manju ? 100 : 20 : -500 - atk(c);
        if (source === M.firewall && sourceEffect === 1 || source === M.saryuja && hint === 509)
          return loc === 2 && !ritualMonsters.has(id) ? atk(c) + Number(isDragon(c)) * 600 : -Infinity;
        if (source === M.saryuja && (hint === 507 || loc === 2)) return ownDiscardValue(c);
        if (source === M.gryphon) return loc === 16 ? recoveryTrap(c) : ownDiscardValue(c);
        if (source === M.ultimateFusion) {
          if (loc === 64) return fusionPlans().find(x => x.code === id)?.score ?? -Infinity;
          if (hint === 502) return remove(c);
        }

        // Diviner / Herald of the Arc Light / Bingo Machine / Dictator / Jet / Abyss
        if (source === M.diviner) return id === M.heraldArcLight ? 5000 : 2000;
        if (source === M.heraldArcLight) {
          if (!hasRitualMonsterInHand && id === M.chaosMax) return 4400;
          if (!hasUsableRitualSpellInHand) {
            if (id === M.advancedRitualArt && artUsable) return 4300;
            if (id === M.chaosForm && chaosFormUsable) return 4200;
          }
          if (id === M.chaosMax) return 3800;
          if (id === M.advancedRitualArt && artUsable) return 3600;
          return id === M.chaosForm ? 3400 : 2000;
        }
        if (source === M.bingoMachine) {
          if (!hasRitualMonsterInHand && id === M.chaosMax) return 4200;
          if (!hasUsableRitualSpellInHand && id === M.chaosForm) return 4100;
          return id === M.chaosMax ? 3800 : id === M.chaosForm ? 3600 : id === M.alternative ? 3400 : 2500;
        }
        if (source === M.dictator) {
          if (loc === 1) return id === M.bewd ? 4500 : 2000;
          if (loc === 16) return dictatorRevive(c);
          if (hint === 504 && id === M.bewd) return 4500;
          return dictatorDiscards.has(id) ? ownDiscardValue(c) + Number(id === M.bewd && !liveWhite) * 800 : -Infinity;
        }
        if (source === M.jetDragon) return c.controller === 1 ? 4500 + remove(c) : -3000;
        if (source === M.abyssDragon) return sourceEffect === 1 ?
          (id === M.chaosMax && !has(M.chaosMax, 2) ? 4900 : id === M.jetDragon ? 4300 : id === M.bewd ? 4000 : 2500 + atk(c) / 10) :
          (ritualSpellUsable(id) ? 3900 + Number(!has(id, 2)) * 500 + Number(id === M.advancedRitualArt) * 100 : 2300);

        // Melody of Awakening Dragon: discard cost vs Deck search (prefer Chaos MAX + Chaos MAX / Alternative)
        if (source === M.melody) {
          if (loc === 2) return ownDiscardValue(c);
          if (loc === 1) {
            if (id === M.chaosMax) return 4000;
            if (id === M.alternative && (has(M.bewd, 2) || count(M.chaosMax, 1) <= 1)) return 3600;
            if (id === M.bewd && !has(M.bewd, 2) && has(M.alternative, 2)) return 3400;
            return 2500;
          }
        }

        // Manju / Impcantations: search missing piece (Ritual Monster vs usable Ritual Spell)
        if (source === M.manju) {
          if (!hasRitualMonsterInHand && id === M.chaosMax) return 4200;
          if (!hasUsableRitualSpellInHand) {
            if (id === M.advancedRitualArt && artUsable) return 4100;
            if (id === M.chaosForm && chaosFormUsable) return 4000;
          }
          if (id === M.chaosMax) return 3500;
          if (id === M.advancedRitualArt && artUsable) return 3400;
          if (id === M.chaosForm) return 3200;
          return 2000;
        }
        if (impcantations.has(source ?? 0)) {
          // Reveal from hand / summon from deck / search from deck
          if (loc === 1) {
            if (hint === 509) return impTarget(c);
            if (id === M.chaosMax) return 4200;
            if (id === M.advancedRitualArt && artUsable) return 4100;
            if (id === M.chaosForm && chaosFormUsable) return 4000;
            if (id === M.candoll && !hasUsableRitualSpellInHand) return 3900;
            if (id === M.talismandra && !hasRitualMonsterInHand) return 3900;
            if (impcantations.has(id)) return 3500;
            return 2000;
          }
          if (loc === 2) {
            if (id === M.chaosMax) return 3800;
            if (id === M.advancedRitualArt && artUsable) return 3700;
            if (id === M.chaosForm) return 3500;
            return 2500;
          }
        }

        if (ritual && loc === 2 && (hint === 509 || !hint) && ritualMonsters.has(id))
          return id === M.chaosMax ? 4500 : id === M.chaosDragon ? 4000 : 1000;

        if (source === M.alternative) return c.controller === 1 ? 4000 + remove(c) : id === M.bewd ? 3500 : 2000;
        if (source === M.missus) return id === HAND_TRAPS.maxx ? 4000 : id === M.missus ? 3500 : 2500;
        if (source === M.borrelsword) {
          const sword = field.find(x => x.code === M.borrelsword);
          return sword && sourceEffect === 0 ? swordPositionValue(sword, c) : c.controller === 1 ? 4000 + atk(c) : -3000;
        }
        if (source === M.borreload) return c.controller === 1 ? 4000 + atk(c) : -3000;
        if (source === M.unicorn) {
          if (hint === 501 || loc === 2 && c.controller === 0) return ownDiscardValue(c);
          if (c.controller === 1 && [4, 8].includes(loc)) {
            const val = publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'return', targeted: true });
            return val > 0 ? 500 + val : (p.cancelable ? -Infinity : val);
          }
          if (p.cancelable) return -Infinity;
          return id === M.unicorn || bosses.has(id) ? -5000 : -2000 + expend(c) / 100;
        }

        if (c.controller === 1) return remove(c);
        if (loc === 64) return rank(c);
        if (loc === 2) return ownDiscardValue(c);
        if (loc === 4 || loc === 8) return expend(c);
        return 0;
      };

      const ranked = cards.map((c, i) => ({ c, i, v: value(c) }))
        .filter(x => x.v > -Infinity && (!toggle || !selected.some(c => slot(c, x.c))))
        .sort((a, b) => b.v - a.v);
      const wantCount = source === M.melody && cards.every(x => x.location === 1) ?
        toggle ? 1 : Math.min(p.max!, ranked.length) : toggle ? 1 : p.min!;
      if (wantCount > ranked.length) {
        if (p.cancelable) return emit({ cancel: true }, 'decline the remaining target selection');
        return fail('insufficient covered native targets');
      }
      if (ranked[0] && (hint === 509 || ritual && !hint)) {
        this.summonTarget = ranked[0].c.code;
        if (ritual && ranked[0].c.location === 2 && ritualMonsters.has(ranked[0].c.code))
          this.ritualTarget = ranked[0].c.code;
      }
      return emit({ indices: ranked.slice(0, wantCount).map(x => x.i) }, 'select the legal targets for the current effect');
    }

    return fail('unsupported native prompt');
  }
}
