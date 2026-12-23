import { sourceFieldSendable, sourceSelectionMax, sourceSelectionSum } from '../SourceSelection.ts';
import type { NativePrompt } from '../NativeDuelClient.ts';
import { planLinkMaterials, hasLinkSummonZone, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  publicSelectionDetails,
  publicEffectClearsBoard,
  publicEffectSpecialSummons,
  publicEffectRevivesFromGrave,
  publicEffectSummonsSource,
  publicMonsterTargetable,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
  publicGraveRemovalValue,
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
} from './SharedUtilityPolicy.ts';

export const ZEFRA = {
  // Core Zefra & Pendulum Main Deck
  zefraath: 29432356,
  zefraniu: 58990362, // Scale 7, Lv6, searches Zefra S/T
  zefraxa: 20773176, // Scale 7, Lv5
  zefraxciton: 22617205, // Scale 7, Lv4
  zefracore: 95401059, // Scale 7, Lv4
  zefrathuban: 96223501, // Scale 1, Lv4
  zefraxi: 21495657, // Scale 1, Lv3, makes Tuner
  zeframpilica: 57777714, // Scale 1, Lv3, revives Zefra
  oracle: 32354768,
  providence: 74580251,
  divineStrike: 35561352,
  zefraWar: 96073342,
  ninePillars: 57831349,
  // Endymion & Mythical Beast engine
  endymion: 3611830, // Scale 8, Lv7
  jackalKing: 27354732, // Scale 4, Lv6
  masterCerberus: 53842431, // Scale 4, Lv8
  servant: 92559258, // Scale 2, Lv3
  mastery: 38943357,
  spellPowerGrasp: 75014062,
  upstartGoblin: 70368879,
  tripleTactics: 25311006,
  // Supreme King & Dragon & Astrograph engine
  astrograph: 76794549, // Scale 1, Lv7
  gateZero: 96227613, // Scale 0, Lv7
  darkwurm: 69610326, // Scale 5, Lv4
  destrudo: 5560911,
  dragonShrine: 41620959,
  foolish: 81439173,
  terraforming: 73628505,
  oneForOne: 2295440,
  // DD / Halq / Auroradon / Yang Zing Tuners
  kepler: 11609969, // Scale 10, Lv1
  gateContract: 46372010,
  lamia: 19580308, // Lv1 Tuner
  jetSynchron: 9742784, // Lv1 Tuner
  deskbot001: 94693857, // Lv1 Machine Tuner
  olion: 72291078, // Lv2 Machine Tuner
  chiwen: 61488417, // Lv1 Yang Zing Tuner
  // Raidraptor / Blackwing / PSY-Frame
  zephyros: 14785765,
  singingLanius: 31314549,
  raidersWing: 52159691,
  soulShave: 23581825,
  gamma: 38814750,
  driver: 49036338,
  // Extra Deck
  savage: 27548199,
  omega: 74586817,
  meteorburst: 80696379,
  dawnDragster: 33158448,
  denglong: 65536818,
  herald: 79606837,
  vfd: 88581108,
  arsenalFalcon: 96157835,
  forceStrix: 73347079,
  saryuja: 74997493,
  auroradon: 44097050,
  auroradonToken: 44097051,
  electrumite: 24094258,
  halq: 50588353,
  wiseStrix: 36429703,
  linkuriboh: 41999284,
  // Modern Pendulum optional extras
  beyondPendulum: 22125101,
  baronne: 84815190,
  apollousa: 4280258,
  sp: 29301450,
  ip: 65741786,
  accesscode: 86066372,
  promethean: 54594017,
} as const;

const M = ZEFRA;
const highScales = new Set<number>([M.zefraniu, M.zefraxa, M.zefraxciton, M.zefracore, M.endymion]);
const lowScales = new Set<number>([M.gateZero, M.zefraxi, M.zeframpilica, M.zefrathuban, M.astrograph, M.servant]);
const zefraMonsters = new Set<number>([M.zefraath, M.zefraniu, M.zefraxa, M.zefraxciton, M.zefracore, M.zefrathuban, M.zefraxi, M.zeframpilica]);
const yangZingCards = new Set<number>([M.zefraniu, M.zefraxi, M.chiwen, M.denglong]);
const bosses = new Set<number>([M.savage, M.omega, M.dawnDragster, M.herald, M.vfd, M.jackalKing, M.endymion, M.baronne, M.apollousa, M.sp, M.accesscode]);
const starters = new Set<number>([M.oracle, M.providence, M.dragonShrine, M.foolish, M.terraforming, M.mastery, M.gateContract, M.kepler, M.darkwurm, M.electrumite, M.halq, M.auroradon, M.denglong, M.beyondPendulum]);

const SCALE_MAP: Record<number, number> = {
  [M.gateZero]: 0,
  [M.zefraxi]: 1,
  [M.zeframpilica]: 1,
  [M.zefrathuban]: 1,
  [M.astrograph]: 1,
  [M.servant]: 2,
  [M.jackalKing]: 4,
  [M.masterCerberus]: 4,
  [M.zefraath]: 5,
  [M.darkwurm]: 5,
  [M.zefraniu]: 7,
  [M.zefraxa]: 7,
  [M.zefraxciton]: 7,
  [M.zefracore]: 7,
  [M.endymion]: 8,
  [M.kepler]: 10,
};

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
  available?: number;
  tribute?: number;
  lscale?: number;
  rscale?: number;
  counters?: Record<string, number>;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number; description?: number };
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
  available?: number;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean };

const slot = (a: { controller: number; location: number; sequence?: number }, b: { controller: number; location: number; sequence?: number }) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effect = (code:number,description?:number) =>
  description!==undefined&&description>=code*16&&description<code*16+16?description-code*16:undefined;
type AuroradonBranch = 1|2|3;
const auroradonBranches:Record<number,AuroradonBranch>={[M.auroradon*16+2]:1,[M.auroradon*16+3]:2,[M.auroradon*16+4]:3};
const address = (c: Pick<Card, 'controller' | 'location' | 'sequence'>) => `${c.controller}:${c.location}:${c.sequence}`;
const zefraScalePartners = new Map<number, number>([
  [M.zefraniu, 0x9e], [M.zefraxi, 0x9e], [M.zeframpilica, 0xb5], [M.zefraxa, 0xb4],
  [M.zefracore, 0x9d], [M.zefraxciton, 0x9c], [M.zefrathuban, 0x9c],
]);
const inSet = (c: Card, id: number) => Array.from({ length: 4 }, (_, i) =>
  Number(BigInt(c.setcode ?? 0) >> BigInt(i * 16) & 0xfffn)).includes(id);
const scalePermits = (scale: Card, body: Card) => {
  if (scale.code === M.kepler) return body.code === M.kepler || body.code === M.lamia || inSet(body, 0xaf);
  const partner = zefraScalePartners.get(scale.code);
  return partner === undefined || zefraMonsters.has(body.code) || inSet(body, 0xc4) || inSet(body, partner);
};
const isPendulum = (c: Card) => ((c.type ?? 0) & 0x1000000) !== 0;
const isTuner = (c: Card) => ((c.type ?? 0) & 0x1000) !== 0;
const cardScale = (c: Card) => c.lscale ?? c.rscale ?? SCALE_MAP[c.code] ?? -1;

export class ZefraPilot {
  private materialPlan: Card[] = [];
  private attackedBodies = new Set<string>();
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private normalSummons = 0;
  private pSummoned = false;
  private linkLocked = false;
  private drawLocked = false;
  private ownTax = false;
  private readonly drawTaxes = new Set<number>();
  private taxDraws = 0;
  private taxSummons = 0;
  private readonly disabledMonsters = new Set<string>();
  private readonly summonOrigins = new Map<string, number>();
  private readonly pendingOrigins: (number | undefined)[] = [];
  private readonly setBackrow = new Set<string>();
  private readonly impermColumns = new Set<number>();
  private readonly equips = new Map<string, PublicTarget>();
  private readonly spentBaronne = new Set<string>();
  private spFirst?: Card;
  private directAttackLock = false;
  private beyondLocked = false;
  private pendulumSelecting = false;
  private darkPendulumOnly = false;
  private named = new PublicNamedNegation();
  private announced?: number;
  private calledTarget?: PublicTarget & { code: number };
  private summonTarget?: number;
  private auroradonBranch?: AuroradonBranch;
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
    return { program: 'zefra', stage: 'development', trace: this.trace };
  }

  private summonTax(sources: readonly (number | undefined)[], normal = false) {
    if (this.drawLocked) return 0;
    return Number(!normal && this.drawTaxes.has(HAND_TRAPS.maxx)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.purulia) && sources.includes(2)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.fuwalos) && sources.some(loc => loc === 1 || loc === 64)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.nyalus) && sources.some(loc => loc === 16 || loc === 32));
  }

  private observe(messages: Message[], turn: number) {
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      this.confirmed.observe(m.opcode, b);
      if (m.opcode === 40) {
        this.used.clear();
        this.attackedBodies.clear();
        this.normalSummons = 0;
        this.pSummoned = false;
        this.linkLocked = false;
        this.enemyUsed.clear();
        this.drawLocked = this.ownTax = this.directAttackLock = this.beyondLocked = this.pendulumSelecting = this.darkPendulumOnly = false;
        this.drawTaxes.clear();
        this.impermColumns.clear();
        this.disabledMonsters.clear();
        this.pendingOrigins.length = 0;
        this.taxDraws = this.taxSummons = this.hint = 0;
        this.attacker = this.spFirst = this.calledTarget = undefined;
      }
      const place = (i: number): PublicTarget => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2] });
      if (m.opcode === 41 || m.opcode === 112 || m.opcode === 114) this.attacker = undefined;
      if (m.opcode === 110 && b.length >= 9) {
        if (b[1] === 0 && b[2] === 4) {
          if (!this.attacker || this.attacker.sequence !== b[3])
            this.attacker = { code: 0, controller: 0, location: 4, sequence: b[3] };
        } else {
          this.attacker = undefined;
        }
      }
      if (m.opcode === 93 && b.length === 9) this.equips.set(address(place(1)), place(5));
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(place(1)));
      if (m.opcode === 54 && b.length === 9 && b[6] === 8) this.setBackrow.add(address(place(5)));
      if (m.opcode === 53 && b.length >= 10 && !(b[9] & 5)) this.disabledMonsters.delete(address(place(5)));
      if (m.opcode === 50 && b.length === 17) {
        const from = place(5), to = place(9);
        if (!slot(from, to)) {
          const key = address(from);
          this.summonOrigins.delete(key);
          this.setBackrow.delete(key);
          this.spentBaronne.delete(key);
          this.disabledMonsters.delete(key);
          this.attackedBodies.delete(key);
          this.equips.delete(key);
          for (const [equip, target] of this.equips) if (slot(target, from)) this.equips.delete(equip);
          if (to.controller === 0 && to.location === 4 && from.location !== 4)
            this.summonOrigins.set(address(to), from.location);
        }
        if (to.location === 8 && b[12] & 10) this.setBackrow.add(address(to));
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
      if (m.opcode === 60 && b[5] === 0) {
        this.normalSummons++;
        this.taxDraws += this.summonTax([2], true);
      }
      if (m.opcode === 62 && this.pendingSummon?.controller === 0) {
        this.pendingOrigins.push(this.summonOrigins.get(address(this.pendingSummon)) ??
          (this.deck.extra.includes(this.pendingSummon.code) ? 64 : undefined));
        if (!this.drawLocked && this.drawTaxes.size > 0) this.taxSummons++;
      }
      if (m.opcode === 61 || m.opcode === 63) {
        if (m.opcode === 63 && this.pendingOrigins.length) {
          this.taxDraws += this.summonTax(this.pendingOrigins);
          this.pendingOrigins.length = 0;
          if (this.pendulumSelecting) this.beyondLocked = this.pendulumSelecting = false;
        }
        if (m.opcode === 63 && this.pendingSummon?.controller === 0) this.used.add(`summoned:${this.pendingSummon.code}`);
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect(card,description);
        this.chains.set(b[16], {
          card,
          description,
          effect: n??0,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
        });
        if (b[9] === 0 && card === M.baronne && n === 1) this.spentBaronne.add(address(place(5)));
        if(card!==M.auroradon||n!==undefined){
          const usage=n??0;
          if(b[9]===0)this.used.add(`${card}:${usage}`);
          (b[9]===0?this.used:this.enemyUsed).add(`${card}:${usage}:${b[6]}`);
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
        if (m.opcode === 76 && link && link.owner === 0 && link.location === 4 && this.resolving === b[1] && link.sequence !== undefined)
          this.disabledMonsters.add(address({ controller: 0, location: 4, sequence: link.sequence }));
      }
      if (m.opcode === 50 && b.length >= 13 && b[10] === 32 && b[12] & 5) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (link && !link.disabled) this.named.observeBanish(link.card, v.getUint32(1, true) & 0x7fffffff, b[6], turn);
      }
      if (m.opcode === 73) {
        const link = this.chains.get(b[1]);
        if (link && !link.disabled) {
          if (link.owner === 0 && link.card === M.sp && link.effect === 0) this.directAttackLock = true;
          if (link.owner === 0 && link.card === M.darkwurm && link.location === 8 && link.effect === 1)
            this.darkPendulumOnly = true;
          if (link.owner === 0 && link.card === M.beyondPendulum && link.effect === 0) this.beyondLocked = true;
          if (link.owner === 1 && link.card === HAND_TRAPS.imperm && link.location === 8 && link.sequence !== undefined &&
              link.sequence < 5 && this.setBackrow.has(address({ controller: 1, location: 8, sequence: link.sequence })))
            this.impermColumns.add(4 - link.sequence);
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (link.owner === 0 && link.card === M.auroradon && effect(link.card,link.description) === 0) this.linkLocked = true;
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.drawTaxes.add(link.card);
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.auroradonBranch=undefined;
        this.chains.clear();
        this.resolving = undefined;
        this.active = this.spFirst = undefined;
        this.announced = this.calledTarget = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    state = artworkView(state);
    messages = artworkMessages(messages);
    this.observe(messages, state.turn);
    const p = state.prompt;
    if (!p || (p.player !== undefined && p.player !== 0) || p.retry) return;

    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === 4 && face(c)),
      spells = own.filter(c => c.location === 8),
      hand = own.filter(c => c.location === 2),
      grave = own.filter(c => c.location === 16),
      extraFaceUp = own.filter(c => c.location === 64 && face(c)),
      extraFaceDown = own.filter(c => c.location === 64 && !face(c)),
      deckCards = own.filter(c => c.location === 1),
      enemies = enemy.filter(c => c.location === 4);
    const has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc);
    const used = (id: number, n = 0) => this.used.has(`${id}:${n}`);
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled ? last : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving?.owner === 0 ? resolving.card : this.active?.code;
    const frame = { ...state, cards: state.cards.map(c => ({ ...c, equippedTo: this.equips.get(address(c)) ?? c.equippedTo })), used: this.used, enemyUsed: this.enemyUsed, chains: chain, plannedSpecialSummons: true };
    const ours = state.turnPlayer === 0;
    const remove = (c: Card) => (c.controller !== 1 ? -2000 : publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy' }));
    const spare = field.filter(c => !bosses.has(c.code));
    const auroradonSummonsOlion = deckCards.some(x=>x.code===M.olion)&&spare.length>=2;
    const auroradonCanRemove = spare.length>=1&&enemy.some(x=>[4,8].includes(x.location)&&remove(x)>0);
    const auroradonCanRecover = spare.length>=3&&grave.some(x=>((x.type??0)&4)!==0);

    // Pendulum scales currently in SpellZone[0] and SpellZone[4]
    const pLeft = spells.find(c => c.sequence === 0 && face(c) && isPendulum(c));
    const pRight = spells.find(c => c.sequence === 4 && face(c) && isPendulum(c));
    const pZones = [pLeft, pRight].filter((x): x is Card => !!x);
    const hasHighScale = pZones.some(c => cardScale(c) >= 7);
    const hasLowScale = pZones.some(c => cardScale(c) >= 0 && cardScale(c) <= 2);
    const freeScales = [0, 4].filter(sequence => !spells.some(c => c.sequence === sequence));
    const openPZone = freeScales.length > 0;
    const freeMain = 5 - own.filter(c => c.location === 4 && (c.sequence ?? 0) < 5).length;
    const extraPendulumZone = hasLinkSummonZone(state.cards, []);
    const pendulumPool = (scales: readonly Card[], additional: readonly Card[] = []) => {
      if (scales.length !== 2) return [];
      const [low, high] = scales.map(cardScale).sort((a, b) => a - b);
      return [...hand, ...extraFaceUp, ...additional].filter(c => !scales.includes(c) && ((c.type ?? 0) & 1) !== 0 && c.code !== M.zefraath &&
        (!this.darkPendulumOnly || c.attribute === 32) &&
        (c.level ?? 0) > low && (c.level ?? 0) < high && scales.every(scale => scalePermits(scale, c)) &&
        (c.location === 64 ? isPendulum(c) && extraPendulumZone : freeMain > 0));
    };
    const beyondSearchValue = (target: Card) => {
      if (!isPendulum(target) || pZones.length + freeScales.length < 2 || this.pSummoned) return -1;
      const candidates = [...hand.filter(isPendulum), target].filter(c => cardScale(c) >= 0);
      const configurations = pZones.length === 2 ? [pZones] : pZones.length === 1 ?
        candidates.map(c => [...pZones, c]) : candidates.flatMap((a, i) => candidates.slice(i + 1).map(b => [a, b]));
      return Math.max(-1, ...configurations.map(scales => {
        const pool = pendulumPool(scales, [target]);
        return pool.length ? 3000 + pool.length * 120 + Number(pool.some(c => c.code === M.zefraniu)) * 250 : -1;
      }));
    };

    const nineReady = [...field, ...pZones].some(c => yangZingCards.has(c.code) || inSet(c, 0x9e));
    const divineReady = extraFaceUp.some(c => zefraMonsters.has(c.code) || inSet(c, 0xc4));
    const totalSpellCounters = [...field, ...spells].filter(face).reduce((sum, x) => sum + (x.counters?.['1'] ?? 0), 0);
    const isLiveInterruptMonster = (c: Card) => {
      if (!bosses.has(c.code) || ((c.status ?? 0) & 1) || this.disabledMonsters.has(address(c)) || c.code === M.accesscode) return false;
      if (c.code === M.baronne) return !this.spentBaronne.has(address(c));
      if (c.code === M.jackalKing) return totalSpellCounters >= 2;
      if (c.code === M.endymion) return totalSpellCounters >= 1;
      if (c.code === M.savage) return (c.counters?.['75'] ?? 0) > 0;
      if (c.code === M.apollousa) return (c.attack ?? 0) >= 800;
      if (c.code === M.dawnDragster) return (c.level ?? 7) >= 3 && !used(M.dawnDragster, 0);
      if (c.code === M.vfd) return (c.overlays === undefined || c.overlays.length > 0) && !used(M.vfd, 0);
      return true;
    };
    const hasInterrupt = field.some(isLiveInterruptMonster) ||
      (nineReady && (has(M.ninePillars, 8) || has(M.ninePillars, 2))) ||
      (divineReady && (has(M.divineStrike, 8) || has(M.divineStrike, 2)));
    const terminal = hasInterrupt;
    const underMaxx = !this.drawLocked && this.drawTaxes.has(HAND_TRAPS.maxx);
    const extraTax = this.summonTax([64]);
    const affordable = (from: number | number[], payoff = 2) => {
      const cost = this.summonTax(Array.isArray(from) ? from : [from]);
      if (!cost) return true;
      if (terminal) return false;
      const maxSummons = underMaxx ? 2 : 3;
      return this.taxDraws + cost <= payoff && this.taxSummons < maxSummons;
    };
    const livePendulumReady = !this.pSummoned && pZones.length === 2 && pendulumPool(pZones).some(x => affordable(x.location));
    const hasReplacementScale = (popped: Card) => {
      const kept = pZones.find(z => !slot(z, popped));
      if (!kept) return false;
      return hand.some(h => isPendulum(h) && cardScale(h) >= 0 && pendulumPool([kept, h]).some(x => affordable(x.location)));
    };
    const electrumiteSafePop = (c: Card) => {
      if (c.controller !== 0 || !face(c) || c.code === M.electrumite) return false;
      if (c.location === 8) {
        if (pZones.some(z => slot(z, c))) return !livePendulumReady || hasReplacementScale(c);
        return true;
      }
      return c.location === 4 && !bosses.has(c.code);
    };
    const jackalScaleTargetValue = (x: Card) => {
      if (x.location !== 64 || !face(x) || x.code === M.jackalKing) return -1;
      if (x.code !== M.masterCerberus && !inSet(x, 0x10d)) return -1;
      const canBanishEnemy = enemy.some(e => e.location === 4 && remove(e) > 0);
      const needsLinkBody = !this.linkLocked && field.length <= 1;
      return (x.code === M.masterCerberus ? 4700 : 4200) +
        Number(canBanishEnemy) * 200 +
        Number(needsLinkBody) * 150 +
        Number(has(M.servant, 2) || has(M.mastery, 2) || has(M.spellPowerGrasp, 2)) * 100;
    };
    const canJackalScaleRevive = extraPendulumZone && affordable(64) && extraFaceUp.some(x => jackalScaleTargetValue(x) > 0);
    const canBattle = ours && state.turn > 1 && state.phase >= 4 && state.phase < 256;
    const actualDamage = (c: Card) => ((c.position ?? 1) & 1) && !this.attackedBodies.has(address(c)) ? Math.max(0, c.attack ?? 0) : 0;
    const directDamage = !this.directAttackLock && canBattle && !enemies.length ? field.reduce((sum, c) => sum + actualDamage(c), 0) : 0;
    const safeBackrow = !enemy.some(c => c.location === 8 && (!face(c) || remove(c) >= 90));

    const ownDiscardValue = (c: Card): number => {
      const id = c.code;
      if (id === M.darkwurm) return 3200;
      if (id === M.destrudo) return 3100;
      if (id === M.zephyros) return 3000;
      if (id === M.jetSynchron) return 2900;
      if (id === M.olion) return 2850;
      if (id === M.deskbot001) return 2800;
      if (id === M.lamia) return 2700;
      if (id === M.raidersWing || id === M.singingLanius) return 2600;
      if (id === M.driver) return 2550;
      if (id === M.chiwen) return 2500;
      if (hand.filter(x => x.code === id).length > 1) return 1800;
      if (id === M.ninePillars || id === M.divineStrike || id === NAMED_COUNTERS.called) return 300;
      if (Object.values(HAND_TRAPS).includes(id as never) || id === M.gamma) return 350;
      if (id === M.zefraath) return 400;
      return 1200;
    };

    const expend = (c: Card): number =>
      c.controller === 1 ? 3000 + remove(c) :
      bosses.has(c.code) ? -4000 :
      c.code === M.auroradonToken ? 2900 :
      c.code === M.halq ? 2800 :
      c.code === M.electrumite ? 2700 :
      c.code === M.beyondPendulum ? 2650 :
      c.code === M.linkuriboh ? 2600 :
      c.code === M.kepler ? 2550 :
      c.code === M.darkwurm ? 2500 :
      c.code === M.zefraniu && has(M.ninePillars, 8) && !field.some(x => x !== c && yangZingCards.has(x.code)) ? 800 :
      c.code === M.zefraniu ? 2400 :
      c.code === M.zefraxi || c.code === M.zeframpilica || c.code === M.zefrathuban || c.code === M.zefraxciton || c.code === M.zefracore ? 2350 :
      c.code === M.astrograph ? 2250 :
      c.code === M.denglong ? 2200 :
      1800;

    const linkPlan = (id: number): Card[] | undefined => {
      const base: LinkMaterialRule = { rating: own.find(x => x.code === id)?.link ?? 2, min: 2 };
      if (id === M.linkuriboh) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => (x.level ?? 0) === 1 && !((x.type ?? 0) & 0x4000000) && !bosses.has(x.code) });
      if (id === M.electrumite) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => isPendulum(x) && !bosses.has(x.code) });
      if (id === M.beyondPendulum) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !bosses.has(x.code), group: (xs: Card[]) => xs.some(isPendulum) });
      if (id === M.halq) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !bosses.has(x.code), group: (xs: Card[]) => xs.some(isTuner) });
      if (id === M.auroradon) Object.assign(base, { rating: 3, min: 2, max: 3, eligible: (x: Card) => (x.race ?? 0) === 32 && !bosses.has(x.code) });
      if (id === M.wiseStrix) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => (x.attribute ?? 0) === 32 && (x.race ?? 0) === 512 && !bosses.has(x.code) });
      if (id === M.saryuja) Object.assign(base, { rating: 4, min: 3, max: 4, eligible: (x: Card) => !bosses.has(x.code), group: (xs: Card[]) => new Set(xs.map(x => x.code)).size === xs.length });
      if (id === M.apollousa) Object.assign(base, { rating: 4, min: 2, max: 4, eligible: (x: Card) => !bosses.has(x.code) && x.code !== M.auroradonToken, group: (xs: Card[]) => new Set(xs.map(x => x.code)).size === xs.length });
      if (id === M.sp) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !bosses.has(x.code) });
      if (id === M.ip) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !((x.type ?? 0) & 0x4000000) && !bosses.has(x.code) });
      if (id === M.accesscode) Object.assign(base, { rating: 4, min: 2, max: 4, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !bosses.has(x.code), group: (xs: Card[]) => xs.some(x => ((x.type ?? 0) & 0x4000000) !== 0) });
      const group = base.group;
      base.group = xs => (!group || group(xs)) && hasLinkSummonZone(state.cards, xs);
      return planLinkMaterials(spare, base, expend);
    };

    const rankExtra = (c: Card): number => {
      const id = c.code;
      if (!affordable(64) && id !== M.accesscode) return -1;
      if (((c.type ?? 0) & 0x4000000) && (this.linkLocked || !linkPlan(id))) return -1;

      // 1. Pendulum Link-2 bridges (BEFORE Pendulum Summon! After Pendulum Summon, prioritize Halqifibrax if we have a Tuner!)
      const hasTunerOnField = field.some(isTuner);
      const canHalqNow = !has(M.halq, 4) && !this.linkLocked && hasTunerOnField && [...deckCards, ...hand].some(x => isTuner(x) && (x.level ?? 9) <= 3);
      if (id === M.electrumite) {
        if (extraTax > 0 || has(M.electrumite, 4) || used(M.electrumite, 0)) return -1;
        // Wait for Zefraath in Pendulum Zone to dump a Zefra first!
        if (pZones.some(x => x.code === M.zefraath) && !used(M.zefraath, 0)) return -1;
        // After Pendulum Summon, do NOT eat our only Tuner for Electrumite when Halq is live!
        if (this.pSummoned && canHalqNow) return 358;
        return 372;
      }
      if (id === M.beyondPendulum) return !extraTax && !has(M.beyondPendulum, 4) && !this.pSummoned &&
        !this.drawLocked && state.lp[0] > 1200 && deckCards.some(x => beyondSearchValue(x) > 0) ? 371 : -1;

      // 2. Halqifibrax -> Auroradon -> Denglong -> Savage / Herald / Dawn Dragster / Baronne combo!
      if (id === M.halq) {
        if (extraTax > 0 || has(M.halq, 4) || this.linkLocked) return -1;
        const hasLv3Tuner = [...deckCards, ...hand].some(x => isTuner(x) && (x.level ?? 9) <= 3);
        return hasLv3Tuner ? (this.pSummoned ? 374 : 368) : -1;
      }
      if (id === M.auroradon) {
        if (extraTax > 0 || has(M.auroradon, 4) || this.linkLocked) return -1;
        const plan = linkPlan(M.auroradon);
        if (!plan) return -1;
        // Need room for 3 tokens (<= 2 monsters remaining in MMZ after linking!)
        const remainingMmz = field.filter(x => (x.sequence ?? 0) < 5 && !plan.some(m => slot(m, x))).length;
        return remainingMmz <= 2 && (deckCards.some(x => x.code === M.olion) || has(M.deskbot001, 4) || has(M.deskbot001, 16) || has(M.jetSynchron, 16)) ? 375 : -1;
      }
      // Denglong MUST be summoned BEFORE Borreload Savage Dragon so O-Lion (2) + Token (3) makes Denglong (search Nine Pillars + float Zefraniu) instead of skipping straight to Savage (2+3+3)!
      if (id === M.denglong) return !has(M.denglong, 4) && !used(M.denglong, 0) ? 376 : -1;
      if (id === M.savage) {
        const hasLinkInGy = grave.some(x => ((x.type ?? 0) & 0x4000000) !== 0);
        return !has(M.savage, 4) && hasLinkInGy ? 373 : -1;
      }
      if (id === M.baronne) return !has(M.baronne, 4) ? 372 : -1;
      if (id === M.herald) return !has(M.herald, 4) ? 366 : -1;
      if (id === M.dawnDragster) return !has(M.dawnDragster, 4) ? 364 : -1;
      if (id === M.omega) return !has(M.omega, 4) && (!has(M.savage, 64) || !grave.some(x => ((x.type ?? 0) & 0x4000000) !== 0)) ? 356 : -1;
      // Only enter Meteorburst -> Arsenal Falcon -> Wise Strix -> Force Strix -> Soul Shave -> VFD route BEFORE Auroradon link-locks us!
      // Rank VFD chain ABOVE Halq (374) so we finish VFD first, then transition remaining bodies into Halq -> Auroradon!
      if (id === M.vfd) return !has(M.vfd, 4) ? 380 : -1;
      if (id === M.wiseStrix) return !extraTax && !this.linkLocked && !has(M.wiseStrix, 4) && deckCards.some(x => x.code === M.raidersWing || x.code === M.singingLanius) ? 378 : -1;
      if (id === M.forceStrix) return !extraTax && has(M.wiseStrix, 4) && !has(M.forceStrix, 4) && deckCards.some(x => x.code === M.singingLanius || x.code === M.raidersWing) ? 378 : -1;
      if (id === M.arsenalFalcon) return !extraTax && !this.linkLocked && !has(M.arsenalFalcon, 4) && has(M.wiseStrix, 64) && deckCards.some(x => x.code === M.zephyros || x.code === M.raidersWing) ? 377 : -1;
      if (id === M.meteorburst) return !extraTax && !this.linkLocked && !has(M.meteorburst, 4) && pZones.some(x => x.code === M.gateZero) && has(M.arsenalFalcon, 64) && has(M.wiseStrix, 64) ? 376 : -1;
      if (id === M.saryuja) {
        // Saryuja Skull Dread digs 4 cards when we already Pendulum Summoned and have 4+ distinct spare bodies with no Halq route!
        const distinctSpare = new Set(spare.map(x => x.code)).size;
        return !extraTax && !has(M.saryuja, 4) && !this.linkLocked && this.pSummoned && !canHalqNow && distinctSpare >= 4 ? 355 : -1;
      }
      if (id === M.linkuriboh) {
        if (extraTax > 0 || has(M.linkuriboh, 4) || this.linkLocked) return -1;
        // Convert Lv1 non-tuner (Kepler) OR solo Jet Synchron (revives from GY into Halq -> Auroradon 4-negate board!) to Linkuriboh!
        const lv1NonTuner = field.some(x => x.level === 1 && !isTuner(x));
        const soloJet = has(M.jetSynchron, 4) && !used(M.jetSynchron, 0) && hand.length >= 1 && has(M.halq, 64);
        return lv1NonTuner || soloJet ? 366 : -1;
      }
      if (id === M.apollousa) return !has(M.apollousa, 4) && !this.linkLocked && spare.length >= 3 && (state.turn === 1 || state.phase === 256) ? 356 : -1;
      if (id === M.accesscode) {
        if (!canBattle || state.phase !== 4 || has(id, 4) || this.linkLocked) return -1;
        const materials = linkPlan(id);
        if (!materials) return -1;
        const link = Math.max(0, ...materials.map(x => x.link ?? 0));
        const damage = directDamage - materials.reduce((sum, x) => sum + actualDamage(x), 0) + 2300 + 1000 * link;
        if (!this.directAttackLock && !enemies.length && directDamage < state.lp[1] && damage >= state.lp[1]) return 392;
        return affordable(64) && enemy.some(x => [4, 8].includes(x.location) && remove(x) >= 65) ? 366 : -1;
      }
      if (id === M.ip) return !has(M.ip, 4) && !this.linkLocked && spare.length >= 2 && (state.turn === 1 || state.phase === 256) && has(M.sp, 64) ? 352 : -1;
      if (id === M.sp) return !has(M.sp, 4) && !this.linkLocked && spare.length >= 2 && (enemies.length > 0 || state.turn === 1 || state.phase === 256) ? 350 : -1;
      return -1;
    };

    const utilityContext = {
      banishValue: (c: UtilityCard) => (c.controller === 1 ? graveInterruptionTargetValue(c, frame) * 15 : -1000),
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: false,
      protectedCards: bosses,
    };

    // Pendulum Scale placement check (descriptionId === 1160 or Hand Pendulum Spell activation)
    const canPlaceScale = (c: Card): number => {
      if (!openPZone) return -1;
      const id = c.code;
      // Place Jackal King in empty Pendulum Zone first to bounce Master Cerberus from face-up Extra Deck without clogging scales!
      if (id === M.jackalKing && pZones.length === 0 && canJackalScaleRevive) return 382;
      // Always place Servant of Endymion early so Spells accumulate 3 Spell Counters!
      if (id === M.servant && deckCards.some(x => x.code === M.jackalKing || x.code === M.endymion)) return 381;
      // Place Mythical Beast Master Cerberus in empty Pendulum Zone to search Jackal King!
      if (id === M.masterCerberus && pZones.length === 0 && deckCards.some(x => x.code === M.jackalKing)) return 372;
      // Always place Zefraath before generic scales to dump a Zefra to Extra Deck and set its scale!
      if (id === M.zefraath && !used(M.zefraath, 0)) return 372;
      // Reserve 1 open Pendulum Zone if we have Zefraath in hand waiting to be placed!
      if (pZones.length === 1 && has(M.zefraath, 2) && !used(M.zefraath, 0)) return -1;
      const sc = cardScale(c);
      if (sc < 0) return -1;
      const partners = pZones.length ? [pZones[0]] : hand.filter(x => x !== c && isPendulum(x) && cardScale(x) >= 0);
      const maxSummons = Math.max(0, ...partners.map(x => pendulumPool([c, x]).length));
      if (id === M.kepler && maxSummons === 0) return -1;
      if (!this.pSummoned && maxSummons > 0) {
        const base =
          id === M.gateZero ? 360 :
          sc >= 7 ? (id === M.zefraniu ? 356 : 358) :
          sc <= 2 ? (id === M.zefraxi || id === M.zeframpilica ? 357 : 355) : 354;
        return base + Math.min(maxSummons, 4);
      }
      const needHigh = !hasHighScale && (hasLowScale || hand.some(x => x !== c && lowScales.has(x.code)) || hand.some(x => x !== c && x.code === M.zefraath));
      const needLow = !hasLowScale && (hasHighScale || hand.some(x => x !== c && highScales.has(x.code)) || hand.some(x => x !== c && x.code === M.zefraath));
      if (sc >= 7 && needHigh) return id === M.zefraniu ? 356 : 358;
      if (sc <= 2 && needLow) return id === M.gateZero ? 360 : id === M.zefraxi || id === M.zeframpilica ? 357 : 355;
      // Keep 1 Yang Zing in scale if Nine Pillars is set and no Yang Zing on field
      if (yangZingCards.has(id) && (has(M.ninePillars, 8) || has(M.ninePillars, 2)) && !field.some(x => yangZingCards.has(x.code))) return 345;
      return -1;
    };

    const effectCard = (offer:{card?:Card|null;code?:number;description?:number;descriptionId?:number}):Card|undefined => {
      const code=offer.code||offer.card?.code;
      if(!code)return;
      const candidates=own.filter(c=>c.code===code&&([2,4,8,16,32].includes(c.location)||c.location===64&&face(c))&&
        (code!==M.auroradon||c.location===4));
      const card=offer.card??(candidates.length===1?candidates[0]:undefined);
      const description=[offer.description,offer.descriptionId,offer.card?.description].find(value=>typeof value==='number');
      if(card)return {...card,code,description};
    };
    const threatenedByChain = (c: Card) => Boolean(opposing &&
      (opposing.targets?.some(t => slot(t, c)) || publicEffectClearsBoard(opposing)));
    const spRemoval = (c: Card) => c.controller !== 1 ? -Infinity : c.location === 16
      ? publicGraveRemovalValue(c, frame) : [4, 8].includes(c.location)
        ? publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'banish' }) : -Infinity;
    const baronneReviveValue = (c: Card) => {
      if (c.controller !== 0 || c.location !== 16 || !(c.level && c.level <= 9)) return -1;
      if (c.code === M.denglong) return 235;
      if (c.code === M.zefraniu && (has(M.ninePillars, 2) || has(M.ninePillars, 8))) return 230;
      if (isTuner(c) && field.some(x => !isTuner(x) && x.code !== M.baronne &&
        extraFaceDown.some(e => ((e.type ?? 0) & 0x2000) && e.level === (c.level ?? 0) + (x.level ?? 0)))) return 190;
      return (c.attack ?? 0) >= 2400 && !ours ? 150 : 0;
    };
    const servantTarget = (c: Card) => c.code === M.endymion && ours &&
      enemy.filter(x => [4, 8].includes(x.location) && remove(x) >= 70).length >= 2 && spells.length >= 2 ? 4800 :
      c.code === M.jackalKing && !has(M.jackalKing, 4) ? 4600 : c.code === M.endymion ? 4300 : 3500;
    const halqSynchroValue = (c: Card) => {
      if (((c.type ?? 0) & 0x3000) !== 0x3000) return -1;
      const followup = field.some(x => !isTuner(x) && x.code !== M.halq &&
        extraFaceDown.some(e => e !== c && ((e.type ?? 0) & 0x2000) && e.level === (c.level ?? 0) + (x.level ?? 0)));
      return (c.code === M.denglong && deckCards.some(x => yangZingCards.has(x.code) || x.code === M.ninePillars) ? 340 : 0) +
        Number(followup) * 200 + Number(c.code === 98558751 && enemy.some(x => x.location === 8 && remove(x) >= 75)) * 330;
    };
    const denglongLevelValue = (denglong: Card, send: Card) => {
      if (send.location !== 1 || send.race !== 8192 || !send.level || send.level === denglong.level) return -1;
      const best = (level: number) => Math.max(0, ...spare.filter(x => x !== denglong && !slot(x, denglong) && !isTuner(x)).flatMap(x =>
        extraFaceDown.filter(e => ((e.type ?? 0) & 0x2000) && e.level === level + (x.level ?? 0))
          .map(e => (e.code === M.savage && grave.some(g => (g.type ?? 0) & 0x4000000) ? 400 :
            e.code === M.baronne ? 375 : bosses.has(e.code) ? 260 : 160) -
            Number(yangZingCards.has(x.code) && !deckCards.some(g => yangZingCards.has(g.code)) && has(M.ninePillars, 8)) * 220)));
      return best(send.level) - best(denglong.level ?? 5) +
        Number(send.code === M.darkwurm && field.length <= 2 && !used(M.darkwurm)) * 35;
    };
    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(id,raw.description);
      const boardCopy = state.cards.find(x => slot(x, c) && x.code === c.code);
      const isDisabled = Boolean(((boardCopy?.status ?? c.status ?? 0) & 1) || (c.location === 4 && this.disabledMonsters.has(address(c))));
      if (isDisabled || this.named.active(id, state.turn)) return -1;
      if (this.beyondLocked && !(raw.description === 1160 && c.location === 2) &&
          (c.location === 4 || c.location === 16 && ((c.type ?? 0) & 1) || c.location === 2 && !((c.type ?? 0) & 6))) return -1;

      // Pendulum Scale placement from Hand!
      if (c.location === 2 && isPendulum(c) && raw.description === 1160) {
        return canPlaceScale(c);
      }

      // Hard-lock Negation: Zefra mirror & combo decks snowball from every single searcher/starter.
      // Negate ALL real opposing activations except bare Pendulum Scale placement (desc 1160) and trivial cantrips!
      const isBareScale = !!opposing && opposing.description === 1160;
      const isTrivialSpell = !!opposing && [M.terraforming, M.upstartGoblin, M.spellPowerGrasp].includes(opposing.card as never);
      const shouldNegate = !!opposing && !isBareScale;

      // Omni-negates & Counter Traps & Floodgates (ordered: Nine Pillars -> Divine Strike -> Jackal King -> Baronne/Savage -> Dawn Dragster -> Herald)
      if (id === M.vfd) {
        if (!ours && (state.phase === 2 || state.phase === 4 || opposing)) return 385;
        return -1;
      }
      if (id === M.ninePillars) return nineReady && shouldNegate && !isTrivialSpell ? 383 : -1;
      if (id === M.divineStrike) return divineReady && shouldNegate && !isTrivialSpell ? 382 : -1;
      if (id === M.gamma) return shouldNegate ? 381 : -1;
      if (id === M.jackalKing && c.location === 4) return shouldNegate ? 380 : -1;
      if (id === M.savage) {
        // On-summon equip Link from GY (n === 0 or no opposing chain on our turn!) MUST fire even under opcode 16 simultaneous trigger!
        if ((n===0||raw.description===0) && !opposing && grave.some(x => ((x.type ?? 0) & 0x4000000) !== 0)) return 384;
        if (p.opcode === 16) {
          if (!opposing) return !used(M.savage, 0) && grave.some(x => ((x.type ?? 0) & 0x4000000) !== 0) ? 384 : -1;
          return shouldNegate && !isTrivialSpell ? 379 : -1;
        }
        return 379;
      }
      if (id === M.baronne) {
        if (n === 2) return state.phase === 2 && this.spentBaronne.has(address(c)) &&
          affordable(16) && grave.some(x => baronneReviveValue(x) >= 150) ? 376 : -1;
        if (n === 1 || p.opcode === 16) return shouldNegate && !isTrivialSpell ? 379 : -1;
        if (ours && enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0)) return 366;
        return -1;
      }
      if (id === M.endymion && c.location === 4) return n === 1
        ? shouldNegate && !isTrivialSpell && opposing?.location !== 4 ? 378 : -1
        : !this.drawLocked ? 366 : -1;
      if (id === M.dawnDragster) return shouldNegate && !isTrivialSpell ? 377 : -1;
      if (id === M.apollousa) return shouldNegate ? 376 : -1;
      if (id === M.herald) {
        if (c.location === 4) {
          // Herald is a continuous Macro Cosmos on field! Keep it alive vs trivial cantrips, tribute last to stop real threats!
          return shouldNegate && !isTrivialSpell && opposing.card !== M.mastery ? 374 : -1;
        }
        return 360;
      }
      if (id === M.omega) {
        if (c.location === 4 && ours && enemy.some(x => x.location === 2)) return 352;
        if (c.location === 4 && !ours && state.phase === 2 && own.some(x => x.location === 32)) return 350;
        if (c.location === 16) return 340;
        return -1;
      }

      // Named counters / Called By (protect own Zefra/Pendulum core from self-banish lockout in mirrors!)
      const selfBanishRisk = (code: number) => zefraMonsters.has(code) || code === M.darkwurm || code === M.astrograph;
      const revivalTarget = calledRevivalTargetInstance(c, frame);
      const named =
        namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame) ??
        revivalTarget?.code ??
        calledEffectTarget(c, frame);
      if (named !== undefined && !(id === NAMED_COUNTERS.called && selfBanishRisk(named))) {
        this.announced = named;
        this.calledTarget = id === NAMED_COUNTERS.called && revivalTarget?.code === named ? revivalTarget : undefined;
        return 386;
      }
      if (id === NAMED_COUNTERS.called && opposing && !selfBanishRisk(opposing.card)) {
        const gyMatch = enemy.find(x => x.location === 16 && x.code === opposing.card);
        if (gyMatch) {
          this.announced = gyMatch.code;
          this.calledTarget = undefined;
          return 385;
        }
      }

      // Search & Setup Spells (activate AFTER Servant of Endymion is in Pendulum Zone if we have Servant!)
      if (id === M.mastery) {
        const servant = pZones.find(x => x.code === M.servant && !((x.status ?? 0) & 1));
        return !this.drawLocked ? servant && (servant.counters?.['1'] ?? 0) < 3 ? 376 : 374 : -1;
      }
      if (id === M.spellPowerGrasp) return !this.drawLocked && (pZones.length > 0 || field.some(x => [M.jackalKing, M.endymion, M.masterCerberus, M.servant].includes(x.code as never))) ? 371 : -1;
      if (id === M.upstartGoblin) return !this.drawLocked ? 370 : -1;
      if (id === M.tripleTactics) return 369;
      if (id === M.terraforming) return !this.drawLocked ? 372 : -1;
      if (id === M.providence) {
        if (c.location === 16) {
          const ownSelfPopSources = new Set<number>([M.electrumite, M.ninePillars, M.zefraWar, M.zefrathuban, M.zefraxciton]);
          const destructionLink = resolving ?? (!opposing ? last : undefined);
          const isOwnProactiveDestruction =
            (destructionLink?.owner === 0 && ownSelfPopSources.has(destructionLink.card)) ||
            (!resolving && !opposing && this.active?.controller === 0 && ownSelfPopSources.has(this.active.code));
          return isOwnProactiveDestruction ? -1 : 365;
        }
        return !this.drawLocked ? 371 : -1;
      }
      if (id === M.oracle) {
        if (c.location === 2 || (c.location === 8 && !face(c))) return !this.drawLocked ? 370 : -1;
        return affordable(2) ? 355 : -1; // Triggered bonus effect on Synchro/Xyz/Link
      }
      if (id === M.dragonShrine) return 371;
      if (id === M.foolish) return 369;
      if (id === M.gateContract) return !this.drawLocked ? 369 : -1;
      if (id === M.oneForOne) return affordable([1, 2]) && hand.some(x => ((x.type ?? 0) & 1) !== 0 && ownDiscardValue(x) >= 1200) ? 366 : -1;
      if (id === M.zefraWar) {
        if (!enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0)) return -1;
        return !ours || opposing ? 374 : 352;
      }

      // Pendulum Zone Monster Effects (Zefraath MUST dump Zefraniu/Zefraxi BEFORE Electrumite pops it! Servant summons Jackal King early to protect against Gamma/Ash/Nibiru!)
      if (id === M.zefraath && c.location === 8) return 378; // Dump Zefra to Extra Deck & change scale!
      if (id === M.jackalKing && c.location === 8 && (n === 0 || raw.description === undefined))
        return canJackalScaleRevive ? 377 : -1; // Self-destruct to revive face-up Extra Deck Master Cerberus!
      if (id === M.masterCerberus && c.location === 8) return 376; // Self-destruct to search Jackal King!
      if (id === M.servant && c.location === 8) return affordable([8, 1, 2]) ? 377 : -1; // 3 Spell Counters -> SS self + Jackal King / Endymion!
      if (id === M.endymion && c.location === 8) return affordable(8) &&
        enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? canBattle && !safeBackrow ? 390 : 364 : -1; // 6 Spell Counters -> SS & pop!

      // Monster Effects
      if (id === M.darkwurm) return c.location === 16 && !affordable(16) ? -1 : 370; // GY revive on empty field OR On-summon search Gate Zero!
      if (id === M.astrograph) return c.location === 2 && affordable(2, 1) ? 375 : -1;
      if (id === M.electrumite) {
        // Wait for Zefraath in Pendulum Zone to dump its Zefra before Electrumite pops it!
        if (p.opcode === 11 && pZones.some(x => x.code === M.zefraath) && !used(M.zefraath, 0)) return -1;
        // If scales are ready for Pendulum Summon and we have no safe pop target (e.g. used Oracle or replaceable scale), Pendulum Summon first!
        if (p.opcode === 11 && (n === 1 || raw.description === undefined) && livePendulumReady &&
            ![...spells, ...field].some(electrumiteSafePop)) return 360;
        return 373;
      }
      if (id === M.beyondPendulum) return n === 1
        ? enemy.filter(x => [4, 8].includes(x.location) && remove(x) > 0).length >= 2 ? 376 : -1
        : !this.drawLocked && state.lp[0] > 1200 && deckCards.some(c => beyondSearchValue(c) > 0) ? 372 : -1;
      if (id === M.saryuja) {
        if (p.opcode === 12 && (n === 0 || raw.description === 0)) return !this.drawLocked ? 372 : -1;
        const hasHandBody = hand.some(x => ((x.type ?? 0) & 1) !== 0 && !Object.values(HAND_TRAPS).includes(x.code as never) && x.code !== M.gamma && x.code !== M.driver);
        return affordable(2) && freeMain > 0 && hasHandBody ? 370 : -1;
      }
      if (id === M.sp) {
        if (n === 1) {
          if (!opposing) return -1;
          const enemiesToBanish = enemies.filter(x => face(x) && publicMonsterTargetable(x, frame));
          const allies = field.filter(x => publicMonsterTargetable(x, frame));
          const threatened = allies.filter(x => threatenedByChain(x));
          return enemiesToBanish.length && allies.length && (threatened.length || !ours && enemiesToBanish.length >= 2) ||
            threatened.length >= 2 ? 375 : -1;
        }
        if (canBattle && !enemies.length && field.some(x => actualDamage(x) > 0) &&
            !enemy.some(x => x.location === 8 && spRemoval(x) >= 90)) return -1;
        return enemy.some(x => spRemoval(x) >= 65) ? 374 : -1;
      }
      if (id === M.ip) return !ours && p.opcode === 16 && (!!linkPlan(M.sp) || !!linkPlan(M.apollousa)) ? 373 : -1;
      if (id === M.masterCerberus && c.location === 4) return enemy.some(x => x.location === 4 && remove(x) > 0) ? 366 : -1;
      if (id === M.kepler && c.location === 4) return !this.drawLocked ? 369 : -1;
      if (id === M.zefraniu) {
        const onPendulumSummon = c.location === 4;
        const onDestroyed = c.location === 16 || (c.location === 64 && face(c));
        return (onPendulumSummon || onDestroyed) && !this.drawLocked ? 372 : -1;
      }
      if (id === M.zefraxi && c.location === 4) return field.some(x => x !== c && (zefraMonsters.has(x.code) || yangZingCards.has(x.code)) && !isTuner(x)) ? 374 : -1;
      if (id === M.zeframpilica && c.location === 4) return affordable(16) ? 368 : -1;
      if (id === M.zefrathuban && c.location === 4) return enemy.some(x => [4, 8].includes(x.location) && face(x) && remove(x) > 0) ? 364 : -1;
      if (id === M.zefraxciton && c.location === 4) return enemy.some(x => [4, 8].includes(x.location) && !face(x)) ? 364 : -1;
      if (id === M.zefracore && c.location === 4) return affordable(8) && pZones.some(x => zefraMonsters.has(x.code)) ? 362 : -1;
      if (id === M.zefraxa && (c.location === 2 || c.location === 16)) return affordable(c.location) ? 360 : -1;

      // Halq / Auroradon / Denglong / O-Lion / Deskbot 001 / Jet / Lamia / Destrudo
      if (id === M.halq) return n === 1
        ? !ours && affordable(64) && extraFaceDown.some(x => halqSynchroValue(x) >= 200) &&
          (!opposing || threatenedByChain(c)) ? 372 : -1
        : !extraTax && affordable(deckCards.some(x => isTuner(x) && (x.level ?? 9) <= 3) ? 1 : 2) ? 371 : -1;
      if (id === M.auroradon) {
        if(n===0||raw.description===221&&p.opcode===12&&this.recentSummon?.code===id&&slot(this.recentSummon,c))
          return affordable(0) ? 373 : -1;
        if(n!==1)return -1;
        if(auroradonSummonsOlion && affordable(1))return 371;
        if(auroradonCanRemove)return 366;
        return auroradonCanRecover?350:-1;
      }
      if (id === M.deskbot001) return affordable(16) ? 372 : -1;
      if (id === M.olion) return affordable(c.location === 16 ? 0 : 2) ? 371 : -1;
      if (id === M.denglong) {
        if (n === 1) return ours && affordable(64) && deckCards.some(x => denglongLevelValue(c, x) >= 120) ? 373 : -1;
        if (n === 2 || c.location === 16) return affordable(1) ? 372 : -1;
        return !this.drawLocked ? 372 : -1;
      }
      if (id === M.chiwen) return affordable(c.location === 16 ? 16 : 1) ? 365 : -1;
      if (id === M.jetSynchron) return affordable(16) && c.location === 16 && hand.length >= 1 ? 365 : -1;
      if (id === M.lamia) return affordable(c.location) && (c.location === 2 || c.location === 16) && (has(M.gateContract, 8) || has(M.kepler, 4) || has(M.gateContract, 2)) ? 364 : -1;
      if (id === M.destrudo) {
        const mmz = field.filter(x => (x.sequence ?? 0) < 5).length;
        // Only pay half LP for Destrudo when we actually lack a Tuner on field (or going second breaking boards) and still have MMZ room!
        return affordable(c.location) && mmz < 4 && (!field.some(isTuner) || (!ours ? false : state.turn > 1)) && (has(M.halq, 64) || has(M.dawnDragster, 64) || has(M.meteorburst, 64)) ? 364 : -1;
      }
      if (id === M.meteorburst) return affordable(8) && pZones.some(x => x.code === M.gateZero) ? 377 : -1;
      if (id === M.arsenalFalcon) return affordable(1) ? 377 : -1;
      if (id === M.wiseStrix) return affordable(1) ? 378 : -1;
      if (id === M.forceStrix) return 378;
      if (id === M.raidersWing) return affordable(c.location) ? 376 : -1;
      if (id === M.soulShave) return affordable([16, 64]) && (has(M.vfd, 64) || has(M.arsenalFalcon, 16)) ? 379 : -1;
      if (id === M.zephyros) {
        const mmz = field.filter(x => (x.sequence ?? 0) < 5).length;
        return affordable(16) && c.location === 16 && mmz < 5 && (has(M.oracle, 8) || has(M.gateContract, 8) || pZones.length > 0) ? 376 : -1;
      }
      if (id === M.linkuriboh) return !ours ? 360 : -1;
      if (id === M.accesscode) return p.opcode === 12 ? 372 : enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 368 : -1;

      // Generic handtraps & utility
      if (id === HAND_TRAPS.maxx && (ours || this.drawLocked || this.ownTax)) return -1;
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
      const board = boardSpellScore(c, frame, { drawLocked: this.drawLocked, drawProhibited: false, ownValue: x => -ownDiscardValue(x) });
      if (board !== undefined) return board;
      const trap = controlTrapScore(c, frame, bosses, starters, 0, this.pendingSummon && detail(this.pendingSummon), this.recentSummon);
      if (trap !== undefined) return trap;
      return -1;
    };

    const position = (c: Card) => {
      if (bosses.has(c.code)) return 1;
      if ((c.attack ?? 0) <= 1000) return 4;
      if (state.turn === 1 && ours && (c.attack ?? 0) < 2000) return 4;
      if (ours && state.turn > 1 && state.phase <= 4 && (c.attack ?? 0) >= 1200) return 1;
      return publicBattlePosition(c, state.cards, ours && state.turn > 1 && state.phase >= 4 && state.phase <= 128, false);
    };

    const readyAttackers = field.filter(x => ((x.position ?? 0) & 1) && !this.attackedBodies.has(`${x.controller}:${x.location}:${x.sequence}`));
    const battle = (a: Card, b: Card) => {
      const atkA = a.attack ?? 0;
      const defending = Boolean((b.position ?? 0) & 12);
      const powerB = b.code ? (defending ? (b.defense ?? 0) : (b.attack ?? 0)) : 1850;
      if (face(b) && (atkA < powerB || (defending && atkA === powerB))) return -10000 - (powerB - atkA);
      if (!defending && atkA === powerB && (remove(b) <= 0 || bosses.has(a.code) && remove(b) < 95)) return -500;
      const base = publicBattleAttackValue(a, b, frame);
      if (base <= 0) return base;
      const otherCanBeatB = readyAttackers.some(x => !slot(x, a) && publicBattleAttackValue(x, b, frame) > 0);
      const exclusiveHard = enemies.some(e => !slot(e, b) && publicBattleAttackValue(a, e, frame) > 0 && !readyAttackers.some(x => !slot(x, a) && publicBattleAttackValue(x, e, frame) > 0));
      return otherCanBeatB && exclusiveHard ? base - 200 : base;
    };

    const emit = (answer: Answer, reason: string) => {
      this.trace.push({ turn: state.turn, phase: state.phase, opcode: p.opcode, hint: this.hint, source, answer, reason });
      return { answer, reason };
    };

    const choose = (o: Choice) => {
      if (o.card) {
        this.active = detail(o.card);
        if(o.card.code===M.auroradon)this.auroradonBranch=undefined;
        if (o.label === '特殊召唤' && ((this.active.type ?? 0) & 0x4000000)) this.materialPlan = linkPlan(o.card.code) ?? [];
        if (o.label === '灵摆召唤' || (o.label === '特殊召唤' && o.card.location === 8))
          this.pSummoned = this.pendulumSelecting = true;
        if (o.card.code === NAMED_COUNTERS.called && ['发动', '连锁发动'].includes(o.label)) {
          const selfBanishRisk = (code: number) => zefraMonsters.has(code) || code === M.darkwurm || code === M.astrograph;
          const revival = calledRevivalTargetInstance(this.active, frame);
          this.calledTarget = revival && !selfBanishRisk(revival.code) ? revival : undefined;
          if (this.calledTarget) this.announced = this.calledTarget.code;
        }
        const plan = utilityPlans(frame, utilityContext).find(x => x.card === o.card!.code && x.location === o.card!.location);
        if (plan) {
          this.utilityQueue = [...plan.selectors];
          this.utilitySource = o.card.code;
        }
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        if (o.label === '攻击') {
          this.attacker = detail(o.card);
          this.attackedBodies.add(`${o.card.controller}:${o.card.location}:${o.card.sequence}`);
        } else {
          this.attacker = undefined;
        }
      }
      return emit({ value: o.value }, 'rank legal Zefra Pendulum routes');
    };

    if (this.utilityQueue.length && source === this.utilitySource) {
      const normalizedPrompt = p.opcode === 14 && p.choices?.length
        ? { ...p, choices: p.choices.map(c => ({ ...c, description: c.description ?? c.descriptionId ?? c.card?.description })) }
        : p;
      const d = utilitySelection(normalizedPrompt, this.utilityQueue[0], frame, utilityContext);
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
          if (['发动', '连锁发动', '灵摆发动'].includes(o.label)) {
            const offered=effectCard(o);
            if(offered){o={...o,card:offered};score=activation(offered);}
          }
          if (o.label === '灵摆召唤' || (o.label === '特殊召唤' && c.location === 8)) {
            if (pZones.length === 2 && !pendulumPool(pZones).some(x => affordable(x.location))) score = -1;
            else {
              // Pendulum Summon! Prioritize after Electrumite / Beyond the Pendulum if we can make Electrumite first!
              const canMakeElectrumiteFirst = !extraTax && !this.linkLocked && has(M.electrumite, 64) && !has(M.electrumite, 4) && !!linkPlan(M.electrumite);
              score = this.beyondLocked ? 410 : canMakeElectrumiteFirst && affordable(64) ? 355 : 368;
            }
          } else if (o.label === '特殊召唤') {
            if (c.location === 64) score = rankExtra(c);
            else if (id === M.singingLanius) score = affordable(2) ? 362 : -1;
            else score = affordable(c.location) ? 340 : -1;
          }
          if (o.label === '通常召唤' && id !== M.gamma && guardNormalSummon(id, c.level ?? 0) === undefined &&
              (!this.summonTax([2], true) || !terminal && this.taxDraws < 2)) {
            score =
              id === M.kepler && deckCards.some(x => x.code === M.gateContract) ? 368 :
              id === M.darkwurm && !used(M.darkwurm, 0) && deckCards.some(x => x.code === M.gateZero) ? 366 :
              !this.pSummoned && !extraTax && !this.linkLocked && isPendulum(c) && field.some(isPendulum) && has(M.electrumite, 64) && !has(M.electrumite, 4) ? 369 :
              this.pSummoned && !extraTax && !this.linkLocked && isTuner(c) && !field.some(isTuner) && field.length > 0 && has(M.halq, 64) && !has(M.halq, 4) ? 367 :
              id === M.jetSynchron && !field.length && has(M.linkuriboh, 64) && has(M.halq, 64) && hand.length >= 2 ? 364 :
              id === M.zeframpilica && grave.some(x => zefraMonsters.has(x.code)) ? 362 :
              isTuner(c) && field.length > 0 && has(M.halq, 64) ? 358 :
              isPendulum(c) && field.some(isPendulum) && has(M.electrumite, 64) ? 359 :
              field.length === 1 && !this.linkLocked && (has(M.halq, 64) || has(M.electrumite, 64) || has(M.beyondPendulum, 64)) ? 350 :
              !field.length ? 180 : -1;
          }
          if (o.label === '覆盖魔法／陷阱' && ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536)) {
            if (id === M.ninePillars || id === M.divineStrike || id === M.zefraWar) score = 260;
            else if (id === NAMED_COUNTERS.called) score = 220;
            else score = 40;
          }
          if (o.label === '改变表示形式' && (!face(c) || (c.position ?? 0) !== position(c))) score = 45;
          if (o.label === '攻击') {
            if (c.direct && !this.directAttackLock) score = (c.attack ?? 0) > 0 ? (c.attack ?? 0) : -1;
            else score = Math.max(-1, ...enemies.map(x => battle(c, x)));
          }
          return { o, score };
        })
        .sort((a, b) => b.score - a.score);

      const goBattle = p.choices?.find(o => o.label === '进入战斗阶段');
      if (goBattle && safeBackrow && directDamage >= state.lp[1]) return choose(goBattle);
      if (ranked[0]?.score > 0) return choose(ranked[0].o);
      if (p.opcode === 16) return p.forced && ranked[0] ? choose(ranked[0].o) : emit({ value: -1 }, 'reserve optional interaction');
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
      const card=effectCard(p);
      if(!card)return;
      return activation(card)>0?choose({value:1,label:'发动',card}):emit({value:0},'decline optional effect');
    }

    // Announce Attribute (opcode 141, bits prompt): declare opponent's dominant revealed Attribute (locks Field + Hand + GY!) or DARK (0x20) / DIVINE (0x40)!
    if (p.opcode === 140) {
      const choices = p.choices ?? [];
      const count = Math.max(1, p.count ?? 1);
      return emit({ indices: Array.from({ length: Math.min(count, choices.length) }, (_, i) => i) }, 'declare race');
    }
    if (p.opcode === 141) {
      const count = Math.max(1, p.count ?? 1);
      const attrFreq = new Map<number, number>();
      for (const ec of enemy) {
        const attr = ec.attribute ?? 0;
        if (attr && (ec.location === 4 || ec.location === 16 || ec.location === 32 || (ec.location === 64 && face(ec)))) {
          attrFreq.set(attr, (attrFreq.get(attr) ?? 0) + (ec.location === 4 ? 2 : 1));
        }
      }
      const topAttr = [...attrFreq.entries()].sort((a, b) => b[1] - a[1])[0];
      const dominant = topAttr && topAttr[1] >= 2 ? topAttr[0] : undefined;
      const order = [...new Set([...(dominant ? [dominant] : []), 0x40, 0x20, 0x10, 0x04, 0x01, 0x02, 0x08])];
      if (p.choices?.length) {
        const ranked = p.choices
          .map((c, i) => ({ i, v: c.value, pri: order.indexOf(c.value) === -1 ? 99 : order.indexOf(c.value) }))
          .sort((a, b) => a.pri - b.pri);
        return emit({ indices: ranked.slice(0, count).map(x => x.i) }, 'VFD declare dominant opponent attribute');
      }
      const avail = p.available ?? 0x7f;
      const pick = order.find(x => (avail & x) !== 0) ?? (avail & -avail);
      return emit({ value: pick }, 'VFD declare dominant opponent attribute');
    }
    if (p.opcode === 142) return emit({ value: this.announced ?? 14558127 }, 'announce card name');
    if (p.opcode === 13) {
      if (p.description === 30 || p.description === 31) {
        const currentAttacker = this.attacker
          ? field.find(c => slot(c, this.attacker!)) ?? detail(this.attacker)
          : undefined;
        if (!currentAttacker || currentAttacker.location !== 4) {
          return emit({ value: 0 }, 'decline replay without valid attacker');
        }
        const shouldContinue = p.description === 31
          ? !this.directAttackLock && (currentAttacker.attack ?? 0) > 0
          : enemies.length
            ? enemies.some(e => battle(currentAttacker, e) > 0)
            : !this.directAttackLock && (currentAttacker.attack ?? 0) > 0;
        return emit({ value: Number(shouldContinue) }, shouldContinue ? 'continue favorable battle replay' : 'decline unfavorable battle replay');
      }
      return emit({ value: 1 }, 'accept native continuation');
    }

    // Effect option branch (opcode 14)
    if (p.opcode === 14 && p.choices?.length) {
      if (source === M.tripleTactics) {
        const order = enemies.some(c => face(c) && (c.attack ?? 0) >= 2000) ? [1, 0, 2] : hand.length < 4 ? [0, 2, 1] : [2, 0, 1];
        for (const eff of order) {
          if (eff === 0 && this.drawLocked) continue;
          const choice = p.choices.find(c => Number(c.descriptionId ?? c.description ?? c.card?.description ?? c.label) === M.tripleTactics * 16 + eff);
          if (choice) return emit({ value: choice.value }, 'select Triple Tactics Talent branch by description');
        }
      }
      if (source === M.auroradon) {
        this.auroradonBranch=undefined;
        const priorities:AuroradonBranch[]=auroradonSummonsOlion?[2,1,3]:auroradonCanRemove?[1,3,2]:[3,2,1];
        const options=p.choices.map(option=>({option,branch:auroradonBranches[Number(option.descriptionId??option.description??option.label)]}));
        for(const branch of priorities){
          const offered=options.find(x=>x.branch===branch);
          if(!offered)continue;
          this.auroradonBranch=branch;
          return emit({value:offered.option.value},'select Auroradon branch by description');
        }
        this.trace.push({opcode:p.opcode,source,reason:'unrecognized Auroradon options'});
        return;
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
              ? c.sequence >= 5
                ? ((own.find(x => x.code === this.summonTarget)?.type ?? 0) & 0x4000000) ? 120 : -80
                : ([40, 50, 35, 48, 30][c.sequence] ?? 0)
              : c.controller === 0 && c.location === 8
                ? ([10, 60, 55, 50, 12][c.sequence] ?? 0) - Number(this.impermColumns.has(c.sequence)) * 2000 -
                  Number(enemy.some(x => x.location === 8 && !face(x) && x.sequence === 4 - c.sequence)) * 40
                : 0,
        }))
        .sort((a, b) => b.value - a.value);
      return emit({ indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) }, 'select zone preserving Pendulum Zones');
    }

    if (p.opcode === 19) {
      const c = own.find(x => x.code === p.code),
        attack = c ? position(c) === 1 : true;
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }

    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order chain/cards');

    // MSG_SELECT_COUNTER (opcode 22): Remove Spell Counters for Servant of Endymion / Jackal King / Endymion!
    if (p.opcode === 22 && p.cards?.length) {
      let need = p.count ?? 1;
      const counts = p.cards.map(() => 0);
      // Prefer taking counters from Spell Zone / non-Jackal-King cards first so Jackal King keeps >= 2 counters to negate!
      const order = p.cards
        .map((c, i) => ({
          c: detail(c),
          i,
          avail: c.available ?? 0,
          pri: c.code === M.jackalKing ? 10 : c.location === 8 ? 30 : 20,
        }))
        .sort((a, b) => b.pri - a.pri || b.avail - a.avail);
      for (const it of order) {
        if (need <= 0) break;
        const take = Math.min(need, it.avail);
        counts[it.i] = take;
        need -= take;
      }
      return emit({ counts }, 'remove Spell Counters');
    }

    if(p.opcode===23){
      const native=p as unknown as NativePrompt;
      if(sourceFieldSendable(native,[]))return emit({indices:[]},'mandatory materials satisfy the native sum');
      const cards=p.cards??[],scores=cards.map(c=>expend(detail(c)));
      const min=p.mode?1:Math.max(1,p.min??0);
      const max=Math.min(cards.length,p.mode?cards.length:sourceSelectionMax(native)??cards.length);
      const picked:number[]=[];
      for(let count=min;count<=max;count++){
        let best:{indices:number[];score:number}|undefined;
        const find=(start:number,left:number,score:number)=>{
          if(!left){
            if((!best||score>best.score)&&sourceFieldSendable(native,picked))best={indices:[...picked],score};
            return;
          }
          if(!p.mode&&sourceSelectionSum(native,picked).every(sum=>sum>(p.target??0)))return;
          for(let i=start;i<=cards.length-left;i++){
            picked.push(i);
            find(i+1,left-1,score+scores[i]);
            picked.pop();
          }
        };
        find(0,count,0);
        if(best)return emit({indices:best.indices},'select materials satisfying the native sum');
      }
      this.trace.push({opcode:p.opcode,source,reason:'no legal native sum'});
      return;
    }

    // Pendulum Summon multi-selection (opcode 26 when pSummoned / hint 509 / selecting from Hand + face-up Extra)
    if (p.opcode === 26 && p.cards?.length && this.hint === 509) {
      const selectedNow = p.selected ?? [];
      const pendulumTaxed = this.summonTax([2, 64]) > 0;
      const stopUnderTax = pendulumTaxed && p.finishable && selectedNow.length >= 1 &&
        (selectedNow.some(s => s.code === M.zefraniu || bosses.has(s.code)) || selectedNow.length >= 2 || this.taxSummons + selectedNow.length >= 2);
      if (stopUnderTax) return emit({ cancel: true }, 'stop pendulum summon early under draw tax');
      const selectable = p.cards
        .map((c, i) => ({ c: detail(c), i }))
        .filter(x => !selectedNow.some(s => slot(s, x.c)) &&
          (!p.finishable || affordable([...selectedNow.map(c => c.location), x.c.location])))
        .sort((a, b) => {
          const scoreP = (x: Card) =>
            x.code === M.zefraniu ? 5000 :
            x.code === M.astrograph ? 4600 :
            x.code === M.darkwurm ? 4400 :
            x.code === M.zefraxi ? 4200 :
            x.code === M.zeframpilica ? 4100 :
            x.location === 64 ? 4000 :
            (x.level ?? 0) * 100 + (x.attack ?? 0);
          return scoreP(b.c) - scoreP(a.c);
        });
      if (selectable.length > 0 && selectedNow.length < (p.max ?? 5)) {
        return emit({ indices: [selectable[0].i] }, 'pendulum summon highest-value monster');
      }
      if (p.finishable) return emit({ cancel: true }, 'finish pendulum summon');
    }

    const auroradonCost=source===M.auroradon&&this.auroradonBranch!==undefined&&!resolving;
    if(p.opcode===26&&p.finishable&&(!auroradonCost||p.selected?.length===this.auroradonBranch))
      return emit({cancel:true},'finish native materials');

    if(p.cards&&(p.opcode===20||p.cards.length>0&&[15,26].includes(p.opcode))){
      const curAttacker = this.attacker ? (field.find(x => slot(x, this.attacker!)) ?? detail(this.attacker)) : undefined;
      const isAttackTarget = Boolean(
        curAttacker && p.opcode === 15 && p.cards.every((x): x is Card & { sequence: number } => x.sequence !== undefined) &&
        isBattleAttackTargetPrompt(ours, canBattle && state.phase >= 8 && state.phase <= 128, chain.length, p.min ?? 0, p.max ?? 0, p.cards) &&
        (this.hint === 549 || !source || source === curAttacker.code),
      );
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if(auroradonCost&&loc===4){
          // The O-Lion line needs the Link in the GY for Savage and two remaining tokens.
          if(id===M.auroradon)return this.auroradonBranch===2?4700:-3000;
          if(id===M.auroradonToken)return 4500;
          return expend(c);
        }
        if (isAttackTarget && curAttacker) return battle(curAttacker, c);
        if (this.hint === 533) return expend(c) + (this.materialPlan.some(x => slot(x, c)) ? 10000 : 0);
        if (source === NAMED_COUNTERS.called) {
          if (this.calledTarget) return slot(c, this.calledTarget) && id === this.calledTarget.code ? 1000 : -1000;
          return c.controller === 1 && id === this.announced ? 1000 : -1000;
        }
        if (source === DD_CROW) return graveInterruptionTargetValue(c, frame);

        // Zefra Searchers & Setup
        if (source === M.terraforming) return id === M.oracle ? 4500 : 2000;
        if (source === M.providence) {
          if (!has(M.oracle, 2) && !has(M.oracle, 8) && id === M.oracle) return 4600;
          if (!has(M.zefraath, 2) && !has(M.zefraath, 8) && id === M.zefraath) return 4500;
          const hasAnyLow = hasLowScale || hand.some(x => lowScales.has(x.code));
          const hasAnyHigh = hasHighScale || hand.some(x => highScales.has(x.code)) || has(M.zefraath, 2) || has(M.zefraath, 8);
          if (!this.pSummoned && !hasAnyLow && (id === M.zefraxi || id === M.zeframpilica)) return id === M.zefraxi ? 4450 : 4400;
          if (!this.pSummoned && !hasAnyHigh && id === M.zefraniu) return 4450;
          if (!has(M.divineStrike, 2) && !has(M.divineStrike, 8) && id === M.divineStrike) return 4350;
          const haveZefraniu = has(M.zefraniu, 2) || has(M.zefraniu, 8) || has(M.zefraniu, 64);
          const haveZefraxi = has(M.zefraxi, 2) || has(M.zefraxi, 8) || has(M.zefraxi, 64);
          if (haveZefraniu && !haveZefraxi && id === M.zefraxi) return 4250;
          return id === M.zefraniu ? 4100 : id === M.zefraxi ? 4000 : 3000;
        }
        if (source === M.oracle) {
          if (loc === 2) {
            // Synchro bonus: SS high-value monster from Hand (or Xyz bonus: discard lowest value)
            if (this.hint === 509) return id === M.zefraniu ? 4700 : id === M.jackalKing ? 4650 : id === M.endymion ? 4600 : isTuner(c) ? 4500 : (c.attack ?? 0) + 2000;
            return ownDiscardValue(c);
          }
          if (!has(M.zefraath, 2) && !has(M.zefraath, 8) && id === M.zefraath) return 4600;
          // If we already have Zefraath or a High Scale, search Low Scale / Tuner maker (Zefraxi) to complete 1-7 Pendulum Scales & Halq combo!
          const needLowNow = !hasLowScale && !hand.some(x => lowScales.has(x.code));
          const haveZefraniu = has(M.zefraniu, 2) || has(M.zefraniu, 8) || has(M.zefraniu, 64);
          const haveZefraxi = has(M.zefraxi, 2) || has(M.zefraxi, 8) || has(M.zefraxi, 64);
          if ((needLowNow || (haveZefraniu && !haveZefraxi)) && id === M.zefraxi) return 4550;
          if (!haveZefraniu && id === M.zefraniu) return 4400;
          if (!haveZefraxi && id === M.zefraxi) return 4250;
          return id === M.zeframpilica ? 4000 : 3000;
        }
        if (source === M.zefraath) {
          // Dump Zefraniu (Scale 7) if we need a High Scale, else Zefraxi (Scale 1) if we need a Low Scale!
          const handHigh = hand.some(x => highScales.has(x.code));
          const handLow = hand.some(x => lowScales.has(x.code));
          const needHigh = !hasHighScale && !(handHigh && !hasLowScale && !handLow);
          if (needHigh && id === M.zefraniu) return 4600;
          if (!needHigh && id === M.zefraxi) return 4600;
          return id === M.zefraniu ? 4300 : id === M.zefraxi ? 4200 : id === M.zeframpilica ? 4000 : 3000;
        }
        if (source === M.zefraniu) {
          if (!has(M.divineStrike, 2) && !has(M.divineStrike, 8) && id === M.divineStrike) return 4600;
          if (!has(M.providence, 2) && !used(M.providence, 0) && id === M.providence) return 4500;
          if (!has(M.oracle, 2) && !has(M.oracle, 8) && id === M.oracle) return 4400;
          return id === M.zefraWar ? 4200 : 3000;
        }
        if (source === M.zefraxi) return id === M.zefraniu ? 4500 : id === M.zeframpilica ? 4200 : 3500;
        if (source === M.zeframpilica) return id === M.zefraniu ? 4500 : id === M.zefraxi ? 4300 : 3500;
        if (source === M.zefrathuban || source === M.zefraxciton) {
          if (c.controller === 1) return 5000 + remove(c);
          if (loc === 8) return id === M.zefraath ? 4500 : 4000;
          return expend(c);
        }
        if (source === M.mastery) return !has(M.servant, 2) && !has(M.servant, 8) && id === M.servant ? 4600 : id === M.endymion ? 4300 : 3500;
        if (source === M.masterCerberus) return loc === 1 ? (id === M.jackalKing ? 4700 : 3500) : c.controller === 1 ? 4800 + remove(c) : 0;
        if (source === M.jackalKing) return jackalScaleTargetValue(c);
        if (source === M.spellPowerGrasp) return id === M.servant ? 4700 : id === M.jackalKing ? 4600 : id === M.endymion ? 4500 : 3800;
        if (source === M.saryuja) return loc === 2 ? (isTuner(c) ? 4700 : isPendulum(c) ? 4400 : ownDiscardValue(c)) : 3000;
        if (source === M.sp) {
          if ((resolving?.effect ?? effect(M.sp, this.active?.description)) === 1) {
            if (c.controller === 1) return this.spFirst ? 6000 + spRemoval(c) : -2000;
            return Number(threatenedByChain(c)) * 12000 + Number(c.code === M.sp) * 6000 + expend(c);
          }
          return spRemoval(c);
        }
        if (source === M.baronne && loc === 16) return baronneReviveValue(c);
        if (source === M.zefraWar) return c.controller === 1 ? 4800 + remove(c) : expend(c);
        if (source === M.servant) return servantTarget(c);
        if (source === M.endymion) {
          if (c.controller === 1) return publicFieldRemovalValue(c, this.enemyUsed, { ...frame, targeted: false, mode: 'destroy' });
          return c.code === M.endymion ? -6000 : c.code === M.jackalKing ? -5000 :
            c.location === 8 && !pZones.includes(c) ? 20 : -800;
        }
        if (source === M.dragonShrine || source === M.foolish) {
          if (!has(M.darkwurm, 16) && !has(M.darkwurm, 4) && id === M.darkwurm) return 4600;
          if (!has(M.destrudo, 16) && id === M.destrudo) return 4300;
          return id === M.jetSynchron ? 4100 : id === M.zephyros ? 3900 : 3000;
        }
        if (source === M.darkwurm) return id === M.gateZero ? 4600 : 3000;
        if (source === M.kepler) return id === M.gateContract ? 4600 : 3000;
        if (source === M.gateContract) return id === M.lamia ? 4600 : id === M.kepler ? 4100 : 3000;
        if (source === M.oneForOne) {
          if (loc === 1 || loc === 2) {
            if (p.cards?.some(x => x.location === 1)) return id === M.kepler ? 4600 : id === M.jetSynchron ? 4300 : id === M.deskbot001 ? 4200 : 3000;
            return ownDiscardValue(c);
          }
        }
        if (source === M.electrumite) {
          if (loc === 1) return id === M.astrograph ? 4800 : id === M.zefraniu ? 4300 : id === M.darkwurm ? 4100 : 3000;
          if (loc === 64) return id === M.astrograph ? 4800 : id === M.zefraniu ? 4400 : 3500;
          // Pop own expendable Field Spell / non-scale card first if scales are ready for Pendulum Summon without replacement
          if (loc === 8) {
            const isScale = pZones.some(z => slot(z, c));
            if (!isScale) return id === M.oracle ? 4700 : 4400;
            if (livePendulumReady && !hasReplacementScale(c)) return 2500;
            return id === M.zefraath ? 4500 : id === M.oracle ? 4200 : 3800;
          }
          return expend(c);
        }
        if (source === M.beyondPendulum) return loc === 1 ? beyondSearchValue(c) : remove(c);
        if (source === M.halq) return loc === 64 ? halqSynchroValue(c) : id === M.deskbot001 ? 4800 : id === M.jetSynchron ? 4600 : id === M.lamia ? 4400 : id === M.chiwen ? 4200 : id === M.olion ? 3800 : 3000;
        if (source === M.auroradon) {
          if (loc === 1) return id === M.olion ? 4800 : 3000;
          if (c.controller === 1) return 5000 + remove(c);
          return -1000;
        }
        if (source === M.denglong) {
          const branch = resolving?.effect ?? effect(M.denglong, this.active?.description);
          if (branch === 1) {
            const body = field.find(x => x.code === M.denglong);
            return body ? denglongLevelValue(body, c) : -1;
          }
          if (branch === 2) return id === M.zefraniu ? 4800 : id === M.chiwen && !field.some(isTuner) ? 4600 : id === M.zefraxi ? 4400 : 3000;
          if (loc === 1) return id === M.ninePillars ? 4800 : id === M.zefraniu ? 4500 : id === M.chiwen ? 4300 : id === M.zefraxi ? 4100 : 3000;
          return 3000;
        }
        if (source === M.savage) return loc === 16 ? (id === M.auroradon ? 4800 : (c.link ?? 1) * 1000) : 2000;
        if (source === M.ninePillars) return (id === M.zefraniu ? 4500 : id === M.zefraxi ? 4300 : id === M.denglong ? 3500 : 3000) + (loc === 8 ? 200 : 0);
        if (source === M.divineStrike) return id === M.zeframpilica || id === M.zefrathuban || id === M.zefraxciton ? 4400 : 3800;
        if (source === M.meteorburst) return id === M.gateZero ? 4800 : 3500;
        if (source === M.arsenalFalcon) return id === M.zephyros ? 4600 : id === M.raidersWing ? 4400 : id === M.singingLanius ? 4200 : 3000;
        if (source === M.wiseStrix) return id === M.raidersWing ? 4600 : id === M.soulShave ? 4700 : 3500;
        if (source === M.forceStrix) return id === M.singingLanius ? 4600 : id === M.raidersWing ? 4400 : 3000;
        if (source === M.zephyros) return loc === 8 ? (id === M.oracle ? 4600 : id === M.gateContract ? 4400 : 3800) : expend(c);
        if (source === M.accesscode) {
          if (c.controller === 1) return 4800 + remove(c);
          return (c.link ?? 1) * 1000;
        }

        if (c.controller === 1) return remove(c);
        if (loc === 64) return rankExtra(c);
        if (loc === 2) return ownDiscardValue(c);
        if (loc === 4 || loc === 8) return expend(c);
        return 0;
      };

      const ranked = p.cards.map((c, i) => ({ c, i, v: value(c) })).sort((a, b) => b.v - a.v);
      if (isAttackTarget && p.cancelable && (ranked[0]?.v ?? -1) <= 0)
        return emit({ cancel: true }, 'cancel unfavorable battle attack target');
      if(p.opcode===20){
        const native=p as unknown as NativePrompt;
        const max=Math.min(ranked.length,p.max??ranked.length);
        const picked:number[]=[];
        const find=(start:number,left:number):boolean=>{
          if(!left)return sourceFieldSendable(native,picked);
          for(let i=start;i<=ranked.length-left;i++){
            picked.push(ranked[i].i);
            if(find(i+1,left-1))return true;
            picked.pop();
          }
          return false;
        };
        const minCount=auroradonCost?this.auroradonBranch!:0;
        const maxCount=auroradonCost?Math.min(max,minCount):max;
        for(let count=minCount;count<=maxCount;count++)
          if(find(0,count))return emit({indices:picked},'pay native tribute value within the card limit');
        this.trace.push({opcode:p.opcode,source,reason:'no legal native tribute group'});
        return;
      }
      if(auroradonCost&&p.opcode===15){
        const count=this.auroradonBranch!;
        if(count>ranked.length||count<(p.min??0)||count>(p.max??ranked.length))return;
        return emit({indices:ranked.slice(0,count).map(x=>x.i)},'pay the selected Auroradon tribute cost');
      }
      // For Pendulum Summon via opcode 15 (if engine sends multi-select in opcode 15), pick up to max monsters!
      if (this.hint === 509 && p.opcode === 15 && (p.max ?? 1) > 1) {
        const pendulumTaxed = this.summonTax([2, 64]) > 0;
        const picked: typeof ranked = [];
        for (const candidate of ranked) {
          if (picked.length >= (p.max ?? 1)) break;
          if (pendulumTaxed && picked.length >= Math.max(1, p.min ?? 1) &&
              (picked.some(x => x.c.code === M.zefraniu || bosses.has(x.c.code)) || picked.length >= 2 || this.taxSummons + picked.length >= 2))
            break;
          if (picked.length < (p.min ?? 1) || affordable([...picked.map(x => x.c.location), candidate.c.location]))
            picked.push(candidate);
        }
        return emit({ indices: picked.map(x => x.i) }, 'pendulum summon within the draw budget');
      }
      const min = p.min ?? 1;
      const count = p.opcode === 26 ? 1 : source === M.endymion && this.hint === 502
        ? Math.max(min, Math.min(p.max ?? min, ranked.filter(x => x.c.controller === 1 && x.v >= 35).length)) : Math.max(1, min);
      if (source === M.sp && ranked[0] && (resolving?.effect ?? effect(M.sp, this.active?.description)) === 1)
        this.spFirst ??= ranked[0].c;
      return emit({ indices: ranked.slice(0, count).map(x => x.i) }, 'select Zefra targets and materials');
    }

    return;
  }
}
