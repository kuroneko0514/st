import { fairState } from './SharedFairInfo.ts';
import { CardPolicy } from './SharedCardPolicy.ts';
import { zeusBase, zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { GENERIC_HANDTRAPS, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { planLinkMaterials, hasLinkSummonZone, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { spellcasterLinkRank, spellcasterLinkActivation, spellcasterLinkSelection } from './SharedSpellcasterLinks.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  assessPublicEffect,
  publicEffectSpecialSummons,
  publicEffectClearsBoard,
  publicEffectThreatensFieldTarget,
  publicMonsterTargetable,
  sharedCounterRegistry,
  publicSelectionDetails,
  choosePublicCounter,
  publicChainNegationTargetValue,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
  publicOpponentFusionMaterial,
  PublicBattleMemory,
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
  graveShuffleTargetValue,
  MALISS_GRAVE_RESOURCES,
  BanishFloodgateTracker,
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
import { solveSelectSum, solveWeightedTribute } from './SharedPilotGuardrails.ts';

export const TEARLAMENTS = {
  scheiren: 572850,
  reinoheart: 73956664,
  havnis: 37961969,
  merrli: 74078255,
  tearKashtira: 4928565,
  kitkallos: 92731385,
  rulkallos: 84330567,
  kaleido: 28226490,
  perlereino: 77103950,
  scream: 6767771,
  sulliek: 74920585,
  cryme: 1329620,
  metanoise: 38436986,
  heartbeat: 60362066,
  trivikarma: 7436169,
  grief: 33878367,
  kelbek: 25926710,
  agido: 62320425,
  mudora: 99937011,
  keldo: 63542003,
  diviner: 92919429,
  orange: 17266660,
  green: 21074344,
  eva: 40177746,
  beast: 3717252,
  squamata: 30328508,
  dragon: 77723643,
  ariel: 97518132,
  winda: 94977269,
  stapelia: 69946549,
  ntss: 80532587,
  baronne: 84815190,
  dragster: 33158448,
  dweller: 21044178,
  goddess: 98127546,
  avramax: 21887175,
  unicorn: 38342335,
  elf: 27381364,
  ip: 65741786, // I：P百变莱娜
  // Modern engines & extra deck
  imsety: 84941194,
  hapi: 47330808,
  duamutef: 11335209,
  qebehsenuef: 74725513,
  kingsSarc: 16528181,
  zombieVampire: 73082255,
  hopeHarbinger: 63767246,
  grass: 11110587,
  snow: 55623480,
  fenrir: 32909498,
  foolish: 81439173,
  foolishGoods: 35726888,
  destrudo: 5560911,
  kingOfSwamp: 79109599,
  poly: 24094653,
  superPoly: 48130397,
  grapha: 39552584,
  mudragon: 54757758,
  garura: 11765832,
  magnamhut: 33854624,
  druiswurm: 6637331,
  saronir: 60242223,
  lubellion: 32731036,
  regained: 34090915,
  redoer: 55285840,
  sprind: 72329844,
  zeus: 90448279,
  sp: 29301450, // S：P小夜骑士
  // No-Banlist unlimited power cards
  painfulChoice: 74191942,
  gracefulCharity: 79571449,
  potOfGreed: 55144522,
  instantFusion: 1845204,
} as const;

const M = { ...TEARLAMENTS, bagooska: 90590303 } as const;
const fusers = new Set<number>([M.merrli, M.havnis, M.scheiren]);
const tearMonsters = new Set<number>([M.merrli, M.havnis, M.scheiren, M.reinoheart, M.tearKashtira, M.kitkallos, M.rulkallos, M.kaleido]);
const tearCards = new Set<number>([...tearMonsters, M.perlereino, M.scream, M.sulliek, M.cryme, M.metanoise, M.heartbeat, M.grief]);
const millers = new Set<number>([M.agido, M.kelbek]);
const shufflers = new Set<number>([M.mudora, M.keldo]);
const fairies = new Set<number>([M.kelbek, M.agido, M.mudora, M.keldo, M.diviner, M.orange, M.green, M.eva]);
const shaddolls = new Set<number>([M.beast, M.squamata, M.dragon, M.ariel]);
const horusMonsters = new Set<number>([M.imsety, M.hapi, M.duamutef, M.qebehsenuef]);
const bystials = new Set<number>([M.magnamhut, M.druiswurm, M.saronir]);
const fusionTargets = new Set<number>([
  M.kitkallos, M.rulkallos, M.kaleido, M.winda, M.stapelia, M.grapha, M.garura, M.mudragon,
]);
const printedPositionStats: Record<number, readonly [number, number]> = {
  [M.rulkallos]: [3000, 2500],
  [M.kaleido]: [3000, 3000],
  [M.kitkallos]: [2300, 1200],
  [M.winda]: [2200, 800],
  [M.stapelia]: [2700, 1900],
  [M.baronne]: [3000, 2400],
  [M.dragster]: [0, 2100],
  [M.redoer]: [2400, 2000],
  [M.dweller]: [1700, 1400],
  [M.zeus]: [3000, 3000],
  [M.grapha]: [3200, 2300],
  [M.hopeHarbinger]: [3000, 2500],
  [M.zombieVampire]: [3000, 2800],
  [M.tearKashtira]: [2300, 1200],
  [M.fenrir]: [2400, 2400],
  [M.imsety]: [3000, 1800],
  [M.hapi]: [2400, 1600],
  [M.duamutef]: [0, 0],
  [M.qebehsenuef]: [2500, 2000],
  [M.lubellion]: [2500, 3000],
  [M.magnamhut]: [2500, 2000],
  [M.druiswurm]: [2500, 2000],
  [M.saronir]: [2500, 2000],
  [M.bagooska]: [2100, 2000],
  [M.reinoheart]: [1500, 2100],
  [M.scheiren]: [1800, 1300],
  [M.havnis]: [1600, 1000],
  [M.merrli]: [800, 2000],
  [M.beast]: [2200, 1700],
  [M.mudora]: [1500, 1800],
  [M.keldo]: [1200, 1600],
  [M.agido]: [1500, 1300],
  [M.kelbek]: [1500, 1800],
  [M.diviner]: [500, 300],
  [M.ntss]: [2500, 1200],
  [M.mudragon]: [1900, 1600],
  [M.garura]: [1500, 2400],
};
const bosses = new Set<number>([
  M.rulkallos, M.kaleido, M.stapelia, M.baronne, M.dragster, M.dweller, M.winda, M.avramax, M.goddess,
  M.grapha, M.hopeHarbinger, M.zeus, M.sp, M.redoer, M.bagooska,
]);
const starters = new Set<number>([
  M.perlereino, M.reinoheart, M.scheiren, M.diviner, M.merrli,
  M.tearKashtira, M.imsety, M.grass, M.fenrir, M.foolish, M.foolishGoods,
]);
const highPriorityEnemyMonsters = new Set<number>([
  M.kitkallos, M.reinoheart, M.merrli, M.havnis, M.scheiren, M.rulkallos, M.kaleido,
  M.diviner, M.agido, M.kelbek, M.dweller, M.baronne, M.elf, M.stapelia, M.ariel,
  M.orange, M.green, M.ntss, M.winda, M.eva,
]);

type Card = UtilityCard & {
  overlays?: number[];
  destructible?: boolean;
  disabled?: boolean;
  targetable?: boolean;
  level?: number;
  link?: number;
  linkMarker?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  tribute?: number;
  setcode?: number | string | bigint;
  available?: number;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number; description?: number };
type Prompt = {
  opcode: number;
  hint?: number | string;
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
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; counts?: Record<string, number>[]; cards: Card[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean; graveSource?: PublicTarget };
type ShufflePurpose = 'interrupt' | 'protect' | 'preventDeckout' | 'recoverExtra';

const slot = (a: { controller: number; location: number; sequence?: number }, b: { controller: number; location: number; sequence?: number }) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const isPendingGraveSource = (link: Link, c: Card) =>
  !link.disabled && !link.resolved && link.card === c.code && link.graveSource !== undefined && slot(link.graveSource, c);
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effective = (c: Card) => face(c) && !c.disabled && !((c.status ?? 0) & 1);
const activeWinda = (c: Card) => c.location === 4 && effective(c) && c.code === M.winda;
const cardAddress = (c: Card) => `${c.controller}:${c.location}:${c.sequence}`;
const isTear = (c: Card) => {
  if (tearCards.has(c.code)) return true;
  for (let bits = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); bits; bits >>= 16n)
    if ((bits & 0xfffn) === 0x181n) return true;
  return false;
};
const effect = (c: Card) =>
  c.description !== undefined && c.description >= 0 && c.description < 16 ? c.description :
  c.description !== undefined && c.description >= c.code * 16 && c.description < c.code * 16 + 16
    ? c.description - c.code * 16
    : 0;

export class TearlamentsPilot {
  private readonly cardPolicy = new CardPolicy();
  private materialPlan: Card[] = [];
  private attackedBodies = new Set<string>();
  private readonly combat = new PublicBattleMemory();
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private normalSummons = 0;
  private drawLocked = false;
  private ownTax = false;
  private readonly enemyTaxes = new Map<number, number>();
  private kitSummonedInChain = false;
  private readonly summonOrigins = new Set<number>();
  private observedSpecials = 0;
  private readonly banish = new BanishFloodgateTracker();
  private readonly windas = new Set<string>();
  private readonly specialGroup: Card[] = [];
  private ownWindaSpecials = 0;
  private enemyWindaSpecials = 0;
  private shufflePurpose?: ShufflePurpose;
  private givenDraws = 0;
  private readonly impermColumns = new Set<number>();
  private directAttackLocked = false;
  private readonly equips = new Map<string, PublicTarget>();
  private readonly knownTypes = new Map<number, number>();
  private readonly knownWater = new Set<number>([M.reinoheart, M.rulkallos, M.tearKashtira, M.kingOfSwamp, M.mudragon, M.dweller]);
  private battling?: {own:PublicTarget;enemy:PublicTarget};
  private ipTarget?: number;
  private superPolyTarget?: number;
  private fusionTarget?: number;
  private spFirst?: Card;
  private calledInstance?: PublicTarget & { code: number };
  private readonly fusionSummoned = new Set<string>();
  private readonly spentBaronne = new Set<string>();
  private ownDwellerActive = false;
  private enemyDwellerActive = false;
  private named = new PublicNamedNegation();
  private announced?: number;
  private summonTarget?: number;
  private kitTarget?: number;
  private attacker?: Card;
  private turn?: number;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  readonly trace: any[] = [];

  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'tearlaments', stage: 'development', trace: this.trace };
  }

  private resetTurn() {
    this.used.clear();
    this.enemyTaxes.clear();
    this.summonOrigins.clear();
    this.observedSpecials = this.ownWindaSpecials = this.enemyWindaSpecials = 0;
    this.specialGroup.length = 0;
    this.givenDraws = 0;
    this.impermColumns.clear();
    this.directAttackLocked = false;
    this.battling = undefined;
    this.attackedBodies.clear();
    this.normalSummons = 0;
    this.enemyUsed.clear();
    this.drawLocked = this.ownTax = this.ownDwellerActive = this.enemyDwellerActive = false;
  }

  private observe(messages: Message[], turn: number, cards: Card[]) {
    const fresh = messages.slice(this.cursor);
    let packetTurn = turn - fresh.filter(m => m.opcode === 40).length;
    const live = cards.filter(activeWinda).map(cardAddress);
    if (turn !== this.turn) {
      this.combat.newTurn();
      this.resetTurn();
    }
    // A snapshot may start mid-duel. Do not backdate a Winda whose
    // arrival is part of the history we are about to replay.
    if (this.turn === undefined && live.length) {
      const arrivals = new Set(fresh.filter(m => [60, 62, 64].includes(m.opcode)).map(m => {
        const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16));
        return `${b[5]}:${b[6]}:${b[7]}`;
      }));
      for (const key of live) if (!arrivals.has(key)) this.windas.add(key);
    }
    this.turn = turn;
    for (const m of fresh) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      if (m.opcode === 40) {
        packetTurn++;
        this.resetTurn();
      }
      this.banish.observe(m.opcode, b, packetTurn, cards);
      this.confirmed.observe(m.opcode, b);
      const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
      const origin = this.combat.observe(m, 0, resolving?.card === M.instantFusion && !resolving.disabled);
      const address = (offset:number) => `${b[offset]}:${b[offset+1]}:${b[offset+2]}`;
      const target = (offset:number) => ({controller:b[offset],location:b[offset+1],sequence:b[offset+2]});
      if (m.opcode === 93 && b.length === 9) this.equips.set(address(1),target(5));
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(1));
      if (m.opcode === 50 && b.length >= 13) {
        for (const [key, equipped] of this.equips)
          if (key === address(5) || slot(equipped,target(5))) this.equips.delete(key);
        if (address(5) !== address(9)) {
          const transferred = b[6] === 4 && b[10] === 4;
          if (this.windas.delete(address(5)) && transferred && (b[12] & 5)) this.windas.add(address(9));
          const pending = this.specialGroup.findIndex(c => slot(c, target(5)));
          if (pending >= 0) this.specialGroup.splice(pending, 1);
          if (this.attackedBodies.delete(address(5)) && transferred) this.attackedBodies.add(address(9));
          if (this.fusionSummoned.delete(address(5)) && transferred) this.fusionSummoned.add(address(9));
          if (this.spentBaronne.delete(address(5)) && transferred) this.spentBaronne.add(address(9));
        }
      }
      if (m.opcode === 110 && b.length >= 9) {
        const first = target(1), second = target(5);
        // MSG_ATTACK confirms the declaration, including direct attacks.
        if (first.controller === 0) this.attackedBodies.add(address(1));
        this.attacker = undefined;
        this.battling = second.location===4 ? (first.controller===0?{own:first,enemy:second}:{own:second,enemy:first}) : undefined;
      }
      if (m.opcode === 114) this.battling = undefined;
      if (m.opcode === 40 || m.opcode === 41 && b[1] === 8) {
        this.attacker = undefined;
      }
      if (m.opcode === 53 && b.length >= 10 && b[6] === 4) {
        if (!(b[9] & 5)) this.windas.delete(address(5));
        else if ((v.getUint32(1, true) & 0x7fffffff) === M.winda) this.windas.add(address(5));
      }
      if (!this.windas.size) this.ownWindaSpecials = this.enemyWindaSpecials = 0;
      // The native zone hint is emitted only when a set Imperm actually applies its column effect.
      if (m.opcode === 2 && b.length >= 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        const column = link?.sequence ?? -1;
        if (link?.card === HAND_TRAPS.imperm && link.owner === 1 && link.location === 8 && !link.disabled &&
            column >= 0 && column < 5 && v.getUint32(3, true) === 1 << (8 + column))
          this.impermColumns.add(4 - column);
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9 && b[5] === 0) {
        if (m.opcode === 62) {
          this.observedSpecials++;
          if (this.chains.size && (v.getUint32(1, true) & 0x7fffffff) === M.kitkallos) this.kitSummonedInChain = true;
          if (origin !== undefined) this.summonOrigins.add(origin || 1);
          if (origin === 64 && (v.getUint32(1, true) & 0x7fffffff) === M.rulkallos)
            this.fusionSummoned.add(address(5));
        } else if (!this.drawLocked && (origin === 2 || origin === undefined)) {
          this.givenDraws += this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0;
        }
      }
      if (m.opcode === 63 && this.observedSpecials) {
        if (!this.drawLocked) {
          this.givenDraws += (this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) +
            (this.summonOrigins.has(1)||this.summonOrigins.has(64)?this.enemyTaxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0:0) +
            (this.summonOrigins.has(2)?this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0:0) +
            (this.summonOrigins.has(16)||this.summonOrigins.has(32)?this.enemyTaxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0:0);
        }
        this.summonOrigins.clear();
        this.observedSpecials = 0;
      }
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9)
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
      if (m.opcode === 60 && b[5] === 0) this.normalSummons++;
      if (m.opcode === 62 && this.pendingSummon) this.specialGroup.push(this.pendingSummon);
      if (m.opcode === 63) {
        // One successful simultaneous summon is one event. Winda starts
        // applying only after its own group has successfully arrived.
        if (this.windas.size) {
          if (this.specialGroup.some(c => c.controller === 0)) this.ownWindaSpecials++;
          if (this.specialGroup.some(c => c.controller === 1)) this.enemyWindaSpecials++;
        }
        for (const c of this.specialGroup) if (activeWinda(c)) this.windas.add(cardAddress(c));
        this.specialGroup.length = 0;
      }
      if (m.opcode === 61 || m.opcode === 63) {
        this.materialPlan = [];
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
          graveSource: b[6] === 16 ? { controller: b[5], location: 16, sequence: b[7] } : undefined,
        });
        if (b[9] === 0) {
          this.used.add(`${card}:${n}`);
          this.used.add(`${card}:${n}:${b[6]}`);
          if (card === M.baronne && n === 1 && b[6] === 4) this.spentBaronne.add(address(5));
        } else {
          this.enemyUsed.add(`${card}:${n}:${b[6]}`);
        }
      }
      if (m.opcode === 83 && this.resolving === undefined && b.length === 2 + b[1] * 4) {
        const link = [...this.chains.values()].at(-1);
        if (link) {
          const targets = [...(link.targets ?? [])];
          for (let i = 2; i + 3 < b.length; i += 4) {
            const next = target(i);
            if (!targets.some(t => slot(t, next))) targets.push(next);
          }
          link.targets = targets;
        }
      }
      if (m.opcode === 72) {
        this.fusionTarget = undefined;
        this.resolving = b[1];
      }
      if (m.opcode === 75 || m.opcode === 76) {
        const link = this.chains.get(b[1]);
        if (link) link.disabled = true;
      }
      if (m.opcode === 50 && b.length >= 13) {
        const from = { controller: b[5], location: b[6], sequence: b[7] };
        const to = { controller: b[9], location: b[10], sequence: b[11] };
        if ((from.location === 16 || to.location === 16) && !slot(from, to)) {
          const update = (address: PublicTarget): PublicTarget | undefined => {
            if (address.location !== 16) return address;
            if (slot(address, from)) return undefined;
            let sequence = address.sequence;
            if (from.location === 16 && from.controller === address.controller && sequence > from.sequence) sequence--;
            if (to.location === 16 && to.controller === address.controller && sequence >= to.sequence) sequence++;
            return { ...address, sequence };
          };
          for (const link of this.chains.values()) {
            if (link.graveSource) link.graveSource = update(link.graveSource);
            if (link.targets) link.targets = link.targets.flatMap(address => {
              const updated = update(address);
              return updated ? [updated] : [];
            });
          }
          if (this.calledInstance) {
            const updated = update(this.calledInstance);
            if (!updated) this.calledInstance = undefined;
            else this.calledInstance = { ...updated, code: this.calledInstance.code };
          }
        }
        if (to.location === 32 && b[12] & 5) {
          const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
          if (link && !link.disabled) this.named.observeBanish(link.card, v.getUint32(1, true) & 0x7fffffff, from.location, turn);
        }
      }
      if (m.opcode === 73) {
        const link = this.chains.get(b[1]);
        if (link && !link.disabled) {
          if (link.owner === 0 && link.card === M.sp && link.effect === 0) this.directAttackLocked = true;
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
          }
          if (link.card === M.dweller) {
            if (link.owner === 0) this.ownDwellerActive = true;
            else this.enemyDwellerActive = true;
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.summonOrigins.clear();
        this.observedSpecials = 0;
        this.chains.clear();
        this.kitSummonedInChain = false;
        this.ipTarget = undefined;
        this.superPolyTarget = undefined;
        this.fusionTarget = undefined;
        this.kitTarget = undefined;
        this.spFirst = undefined;
        this.calledInstance = undefined;
        this.shufflePurpose = undefined;
        this.resolving = undefined;
        this.active = undefined;
        this.announced = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
      }
    }
    if (!live.some(key => this.windas.has(key))) this.ownWindaSpecials = this.enemyWindaSpecials = 0;
    this.windas.clear();
    for (const key of live) if (!this.specialGroup.some(c => cardAddress(c) === key)) this.windas.add(key);
    this.cursor = messages.length;
  }

  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    state = artworkView(fairState(state) as State);
    messages = artworkMessages(messages);
    this.observe(messages, state.turn, state.cards);
    const p = state.prompt;
    if (!p || (p.player !== undefined && p.player !== 0) || p.retry) return;
    // The generic quick-Link selector commits to S:P before it can compare
    // Avramax or reserve Elf. Keep both selection steps on the same plan.
    const current = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const selectingIP = [15, 26].includes(p.opcode) &&
      (current?.owner === 0 && current.card === M.ip || !current && this.active?.code === M.ip || p.code === M.ip);
    const offeringIP = p.card?.code === M.ip || p.choices?.some(o => o.card?.code === M.ip);
    if (!selectingIP && !offeringIP && !([15, 26].includes(p.opcode) && this.materialPlan.length)) {
      const quick = this.cardPolicy.answer(state, messages);
      if (quick) return quick;
    }

    for (const c of state.cards) {
      if (c.controller === 0 && c.attribute === 2 && c.code) this.knownWater.add(c.code);
      if (c.code && c.type && (c.controller===0 || c.location===16 || c.location===32&&face(c) || [4,8].includes(c.location)&&face(c)))
        this.knownTypes.set(c.code,c.type);
    }
    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === 4 && face(c)),
      hand = own.filter(c => c.location === 2),
      grave = own.filter(c => c.location === 16),
      enemies = enemy.filter(c => c.location === 4);
    const has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc);
    const used = (id: number, n = 0) => this.used.has(`${id}:${n}`);
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled && !last.resolved ? last : undefined;
    const resolving = current;
    const sourceLocation = resolving?.owner === 0 ? resolving.location : this.active?.location;
    const sourceEffect = resolving?.owner===0 ? resolving.effect : this.active && effect(this.active);
    const source = resolving?.owner === 0 ? resolving.card : this.active?.code;
    const frame: UtilityFrame = { ...state, used: this.used, enemyUsed: this.enemyUsed, chains: chain, plannedSpecialSummons: true };
    const ours = state.turnPlayer === 0;
    const beforeBattle = ours && state.turn > 1 && state.phase === 4;
    const floodgate = this.banish.detect(state.cards, state.turn);
    const avoidMill = floodgate.handDeckMonstersToBanish;
    const windaActive = this.windas.size > 0;
    const ownWindaRemaining = windaActive ? Math.max(0, 1 - this.ownWindaSpecials) : Infinity;
    const windaBlocksOwnSpecial = ownWindaRemaining === 0;
    const backrowNeedsTear = own.some(c => c.location === 8 && !c.disabled && !((c.status ?? 0) & 1) &&
      !this.impermColumns.has(c.sequence ?? -1) && [M.sulliek, M.cryme, M.scream].includes(c.code as never));
    const losesLastTear = (materials: readonly Card[]) => backrowNeedsTear && field.some(isTear) &&
      field.every(x => !isTear(x) || materials.some(c => slot(c, x)));
    const terminal = field.some(c => bosses.has(c.code));
    const drawsFor = (location: number) => {
      const tax = location === 2 ? DRAW_HAND_TRAPS.purulia :
        location === 16 || location === 32 ? DRAW_HAND_TRAPS.nyalus : DRAW_HAND_TRAPS.fuwalos;
      return this.drawLocked ? 0 : (this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) + (this.enemyTaxes.get(tax) ?? 0);
    };
    const hasLiveTerminal = field.some(c => bosses.has(c.code) && !((c.status ?? 0) & 1));
    const canSummon = (locations: readonly number[], urgent = false) => {
      const draws = locations.reduce((sum, location) => sum + drawsFor(location), 0);
      return !draws || urgent || !hasLiveTerminal && draws <= 1 && this.givenDraws + draws <= 2;
    };
    const enemyDeckCount = state.counts?.[1]?.deck ?? state.counts?.[1]?.['1'] ?? enemy.filter(c => c.location === 1).length;
    const opponentMillWins = enemyDeckCount === 3 && ours && !this.enemyTaxes.size;
    const imminentLethal = enemies.filter(c=>face(c)&&((c.position??1)&1)).reduce((n,c)=>n+(c.attack??0),0)>=state.lp[0] &&
      (!field.length || enemies.some(c=>(c.attack??0)>=state.lp[0]+Math.max(0,...field.map(x=>Math.max(x.attack??0,x.defense??0)))));
    const battleContext={cards:state.cards.map(c=>({...c,equippedTo:this.equips.get(`${c.controller}:${c.location}:${c.sequence}`)}))};
    const battleValue = (a: Card, b: Card) =>
      publicBattleAttackValue(this.combat.attacker(a, bosses.has(a.code) || fusionTargets.has(a.code)), b, battleContext);
    const remove = (c: Card) => (c.controller !== 1 ? -2000 : publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy' }));
    const perlereinoPop = (c: Card) => {
      if (![4, 8].includes(c.location)) return -Infinity;
      if (c.controller === 1) {
        if (c.targetable === false || c.destructible === false) return 0;
        return publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy', targeted: true });
      }
      if (bosses.has(c.code)) return -5000;
      if (c.code === M.elf || c.code === M.ip || c.code === M.kitkallos) return -4500;
      if (c.code === M.perlereino) return -3000;
      if (c.disabled || (c.status ?? 0) & 1) return -100;
      if (own.some(x => x.code === c.code && [4, 8].includes(x.location) && !slot(x, c))) return -150;
      if (c.location === 8) return -900;
      return -300 - Math.max(0, c.attack ?? 0) / 10;
    };
    const isProtectedBoss = (code: number) => bosses.has(code);
    const spare = field.filter(c => !isProtectedBoss(c.code) && c.code !== M.elf &&
      !(c.code === M.kitkallos && !used(M.kitkallos, 1)));
    const deck = own.filter(x => x.location === 1);
    const ownDeckCount = state.counts?.[0]?.deck ?? state.counts?.[0]?.['1'] ?? deck.length;
    const extraFusions = own.filter(c => c.location === 64 && fusionTargets.has(c.code)).map(c => c.code);
    const fuserUsedInGy = (id: number) => this.used.has(`${id}:0:16`) || this.used.has(`${id}:1:16`);
    const allFusersUsed = [...fusers].every(fuserUsedInGy);
    const monster = (c: Card) => !!((c.type ?? 0) & 1) || tearMonsters.has(c.code) || fairies.has(c.code) ||
      shaddolls.has(c.code) || horusMonsters.has(c.code) || bystials.has(c.code) || bosses.has(c.code) ||
      [M.kingOfSwamp, M.fenrir, M.snow, M.destrudo, M.lubellion, M.garura, M.mudragon, M.ntss, 34230233].includes(c.code as never);
    const liveShufflers = new Set(grave.filter(c => shufflers.has(c.code) &&
      !this.used.has(`${c.code}:0:16`) && !this.used.has(`${c.code}:0:4`) && !used(c.code, 1)).map(c => c.code));
    const followUp = liveShufflers.size < 2 || deck.some(c =>
      [M.sulliek, M.scream, M.diviner, M.beast, M.squamata, M.snow, M.trivikarma].includes(c.code as never) ||
      c.code === M.merrli && (has(M.elf, 4) || has(M.elf, 64)));
    const millLocked = avoidMill || windaBlocksOwnSpecial || this.enemyDwellerActive;
    const canMill = (minimum: number) => !millLocked &&
      (allFusersUsed ? ownDeckCount >= Math.max(12, minimum) && followUp : ownDeckCount >= minimum);
    // A prompt-only snapshot can omit the deck altogether. Preserve the
    // ordinary three-card triggers there, never assume a post-combo reserve.
    const canMillThree = canMill(6) || !allFusersUsed && !millLocked && !deck.length &&
      state.counts?.[0]?.deck === undefined && state.counts?.[0]?.['1'] === undefined;
    const publicEnemy = enemy.filter(c => c.location === 16 || [4, 8, 32].includes(c.location) && face(c));
    const maliss = publicEnemy.some(c => MALISS_GRAVE_RESOURCES.has(c.code) || [68059897, 95454996, 21848500].includes(c.code)) ||
      chain.some(e => e.owner === 1 && MALISS_GRAVE_RESOURCES.has(e.card));
    const graveMatchup = maliss || publicEnemy.some(c =>
      (tearMonsters.has(c.code) || millers.has(c.code) || shufflers.has(c.code) || horusMonsters.has(c.code) || c.code === M.snow));
    const kitJump = [...hand, ...grave].filter(c => tearMonsters.has(c.code) && c.code !== M.kitkallos);
    const merrliReady = kitJump.some(c => c.code === M.merrli) && !this.used.has(`${M.merrli}:0:4`);
    const scheirenReady = hand.some(c => c.code === M.scheiren && !used(c.code) && hand.some(x => !slot(c, x) && monster(x)));
    const kashReady = hand.some(c => c.code === M.tearKashtira && !used(c.code) &&
      [...hand, ...grave].some(x => !slot(c, x) && isTear(x)));
    const kitReady = field.some(c => c.code === M.kitkallos && effective(c)) && !used(M.kitkallos, 1) && kitJump.length > 0;
    const hasExtension = !millLocked && (kitReady || scheirenReady || kashReady);
    const normalStarter = !this.normalSummons && hand.some(c =>
      [M.diviner, M.reinoheart, M.merrli].includes(c.code as never) && !used(c.code) ||
      (millers.has(c.code) || shufflers.has(c.code)) && spare.some(x => x.level === 4) &&
        [M.dweller, M.redoer, M.bagooska].some(id => has(id, 64)));
    const fairyJump = hand.some(c => shufflers.has(c.code) && !used(c.code) &&
      hand.some(x => !slot(x, c) && (millers.has(x.code) || shufflers.has(x.code))));
    const earlyWinda = (fixed?: Card) => {
      if (!ours || millLocked) return false;
      const otherFusions = new Set(grave.filter(c => fusers.has(c.code) && c.code !== fixed?.code &&
        (!fuserUsedInGy(c.code) || chain.some(e => e.owner === 0 && isPendingGraveSource(e, c)))).map(c => c.code));
      const routes = [kitReady, normalStarter, scheirenReady, kashReady, fairyJump, baronneReady,
        has(M.instantFusion, 2) && has(M.kitkallos, 64) && state.lp[0] > 1000,
        has(M.elf, 4) && !used(M.elf) && grave.some(elfLevelTwo),
        spare.some(c => c.level === 4) && has(M.baronne, 64) && normalStarter && has(M.diviner, 2)];
      return routes.filter(Boolean).length + otherFusions.size > 1;
    };

    const isExtra = (c: Card) => !!((c.type ?? 0) & 0x4802040) || fusionTargets.has(c.code) ||
      bosses.has(c.code) || [M.ntss, M.ip, M.elf, M.sprind, M.unicorn, M.zombieVampire].includes(c.code as never);
    const protectedGrave = (c: Card) => chain.some(e => e.owner === 1 && !e.disabled && !e.resolved &&
      e.targets?.some(t => slot(t, c)));
    const ownPending = (c: Card) => chain.some(e => e.owner === 0 && isPendingGraveSource(e, c));
    const shuffleValue = (c: Card, purpose: ShufflePurpose) => {
      if (c.location !== 16) return -1000;
      if (c.controller === 1) {
        if (purpose === 'preventDeckout' || purpose === 'recoverExtra') return -1000;
        const value = graveShuffleTargetValue(c, frame);
        if (value >= 120) return 5000;
        if (value <= 0 || isExtra(c)) return -500;
        return shufflers.has(c.code) ? 2800 : fusers.has(c.code) ? 2600 : c.code === M.reinoheart ? 2200 : value * 15;
      }
      if (purpose !== 'preventDeckout' && protectedGrave(c)) return 5500;
      if (ownPending(c)) return -5000;
      if (isExtra(c)) return purpose === 'preventDeckout' ? -1000 : c.code === M.kitkallos ? 1800 : 1000;
      if (purpose !== 'preventDeckout') return -500;
      if (fusers.has(c.code)) return fuserUsedInGy(c.code) ? 3000 : 1900;
      if ([M.potOfGreed, M.gracefulCharity, M.reinoheart, M.painfulChoice].includes(c.code as never)) return 2600;
      return isTear(c) ? 2300 : liveShufflers.has(c.code) ? 50 : 1000;
    };
    const shuffleIntent = (c: Card): ShufflePurpose | undefined => {
      const ownTargets = grave.filter(x => !slot(x, c));
      if (ownTargets.some(protectedGrave)) return 'protect';
      if (enemy.some(x => shuffleValue(x, 'interrupt') >= 5000)) return 'interrupt';
      if (c.location === 4 && ours && state.turn > 1 && state.phase < 256 && !this.attackedBodies.has(cardAddress(c))) return;
      if (ownDeckCount <= 5) {
        if ((ours || state.phase === 512) && ownTargets.some(x => shuffleValue(x, 'preventDeckout') > 0))
          return 'preventDeckout';
        return;
      }
      if (c.location === 16 && ours && ownTargets.filter(x => x.code === M.kitkallos && !ownPending(x)).length >= 2)
        return 'recoverExtra';
    };

    const enemyGraveThreat = (c: Card): number => {
      if (c.controller !== 1 || c.location !== 16) return -1000;
      const inChain = chain.some(e => e.owner === 1 && isPendingGraveSource(e, c));
      const targetedByEnemy = chain.some(e => e.owner === 1 && !e.disabled && !e.resolved && e.targets?.some(t => slot(t, c)));
      if (inChain || targetedByEnemy) return 5000;
      // Never freely recycle idle opponent Extra Deck monsters (Kitkallos/Rulkallos/Kaleido/etc.) back into their Extra Deck!
      if (c.code === M.kitkallos || c.code === M.rulkallos || c.code === M.kaleido || c.code === M.ntss || bosses.has(c.code) || c.code === M.elf || c.code === M.ip || c.code === M.unicorn) return -500;
      if (shufflers.has(c.code)) return 2800;
      if (fusers.has(c.code)) return 2600;
      if (c.code === M.reinoheart) return 2200;
      if (c.code === M.sulliek || c.code === M.scream || c.code === M.eva || shaddolls.has(c.code)) return 1900;
      if (c.code === M.orange || c.code === M.green) return -300;
      return graveInterruptionTargetValue(c, frame) * 15;
    };

    const ownDiscardValue = (c: Card): number => {
      const id = c.code;
      if (avoidMill && (monster(c) || floodgate.allToBanish))
        return hand.filter(x => x.code === id).length > 1 ? 100 : starters.has(id) || isTear(c) || fairies.has(id) ? -500 : 0;
      if (id === M.beast && !used(id) && !this.drawLocked && !this.enemyDwellerActive) return 2370;
      if (id === M.eva && grave.filter(x => fairies.has(x.code)).length >= 1) return 2600;
      if (id === M.trivikarma && !used(M.trivikarma, 0)) return 2550;
      if (millers.has(id) && !this.enemyDwellerActive && !used(id, 0) && !used(id, 1)) return 2400;
      if (horusMonsters.has(id) && id !== M.imsety) return 2350;
      if (fusers.has(id) && !this.enemyDwellerActive && !this.used.has(`${id}:0:16`) && !this.used.has(`${id}:1:16`)) return 2300;
      if (id === M.tearKashtira && !this.enemyDwellerActive && !used(M.tearKashtira, 2)) return 2250;
      if (id === M.mudora) return 2150;
      if (id === M.keldo) return 2080;
      if (id === M.snow || id === M.destrudo) return 2050;
      if (id === M.beast || id === M.squamata || (id === M.dragon && enemy.some(x => x.location === 8)) || (id === M.ariel && enemy.some(x => x.location === 16))) return 2000;
      if (id === M.kingOfSwamp || id === M.saronir) return 1900;
      if (id === M.sulliek || id === M.scream || id === M.metanoise || id === M.cryme) return 1800;
      if (id === M.reinoheart && grave.some(x => tearMonsters.has(x.code))) return 1600;
      if (hand.filter(x => x.code === id).length > 1) return 1200;
      return 300;
    };

    const preciseKitSend = (id: number) => {
      if (millLocked || !fusers.has(id) || fuserUsedInGy(id) || !kitReady || merrliReady ||
          scheirenReady || kashReady || chain.some(e => e.owner === 0 && fusers.has(e.card) &&
            e.location === 16 && !e.resolved && !e.disabled)) return false;
      // Try the future grave trigger without spending the only target of Kit's ignition.
      const sent = { code: id, controller: 0, location: 16, sequence: -1 };
      const plan = profitableFusion(sent);
      return !!plan && !has(plan.target, 4) && kitJump.some(x => !plan.cards.some(c => slot(c, x)));
    };
    const ownSearchValue = (c: Card): number => {
      const id = c.code;
      if (source === M.kitkallos && !used(M.kitkallos, 1) && has(M.kitkallos, 4)) {
        if (!kitJump.length && tearMonsters.has(id)) return id === M.merrli ? 3000 : id === M.reinoheart ? 2850 : 2700;
        if (preciseKitSend(id)) return 2800;
        if (merrliReady && !has(id, 2) && !used(id) &&
            (id === M.tearKashtira || id === M.scheiren && hand.some(monster))) return id === M.tearKashtira ? 2750 : 2700;
      }
      if (source === M.sulliek && !has(id, 2) && !used(id)) {
        if (id === M.tearKashtira && [...hand, ...grave].some(isTear)) return 2670;
        if (id === M.scheiren && hand.some(monster)) return 2650;
        if (id === M.havnis && !ours) return 2600;
        if (id === M.merrli && has(M.kitkallos, 4) && !used(M.kitkallos, 1) && !kitJump.length) return 2700;
      }
      const hasNormalStarterInHand = this.normalSummons > 0 || has(M.reinoheart, 2) || has(M.diviner, 2) || has(M.merrli, 2);
      if (source === M.perlereino && hasNormalStarterInHand && id === M.scheiren && !has(M.scheiren, 2) && !used(M.scheiren, 0)) return 2650;
      if (id === M.perlereino && !has(M.perlereino, 2) && !has(M.perlereino, 8)) return 2600;
      if (id === M.sulliek && !has(M.sulliek, 2) && !has(M.sulliek, 8) && (field.some(x => tearMonsters.has(x.code)) || has(M.kitkallos, 4))) return 2400;
      if (id === M.cryme && !has(M.cryme, 2) && !has(M.cryme, 8) && field.some(x => tearMonsters.has(x.code)) && hand.some(monster)) return 2380;
      if (id === M.reinoheart && !has(id, 2) && this.normalSummons === 0 && !hasNormalStarterInHand) return 2350;
      if (id === M.tearKashtira && !has(id, 2) && !used(id) && (hand.some(x => tearCards.has(x.code)) || grave.some(x => tearCards.has(x.code)))) return 2280;
      if (id === M.scheiren && !has(id, 2) && !used(id, 0)) return hand.some(monster) ? 2250 : 1950;
      if (id === M.reinoheart && !has(id, 2) && this.normalSummons === 0) return 2200;
      if (id === M.merrli && !has(id, 2)) return 2100;
      if (id === M.havnis && !has(id, 2)) return 2000;
      if (id === M.metanoise && !has(id, 2) && !has(id, 8)) return 1900;
      if (id === M.scream && !has(id, 2) && !has(id, 8)) return 1800;
      if (id === M.orange && (this.normalSummons > 0 || has(M.diviner, 2)) && hand.some(x => fairies.has(x.code))) return 1750;
      if (id === M.diviner && !has(id, 2)) return 1700;
      if (id === M.orange && hand.some(x => fairies.has(x.code))) return 1650;
      if (id === M.green && hand.some(x => fairies.has(x.code))) return 1500;
      return 500 - (has(id, 2) ? 300 : 0);
    };

    const ownMillSendValue = (c: Card): number => {
      const id = c.code;
      const hasFusionPartner = [...field, ...hand, ...grave].some(x => !fusionBlocked(x) &&
        (tearMonsters.has(x.code) || shaddolls.has(x.code) || x.race === 64 || (x.type ?? 0) & 64));
      if (id === M.ntss && enemies.length + enemy.filter(x => x.location === 8).length > 0) return 2700;
      if (id === M.trivikarma && !used(M.trivikarma, 0)) return 2650;
      if (millers.has(id) && !this.enemyDwellerActive && !allFusersUsed && !used(id, 0) && !used(id, 1)) return 2600;
      if (!hasFusionPartner && id === M.tearKashtira && !this.enemyDwellerActive && !allFusersUsed && !used(M.tearKashtira, 2)) return 2580;
      if (fusers.has(id) && !this.enemyDwellerActive && !fuserUsedInGy(id)) return 2550;
      if (id === M.tearKashtira && canMill(6) && !used(M.tearKashtira, 2)) return 2450;
      if (id === M.scream && !this.drawLocked && !used(id, 1) && deck.some(x =>
        [M.cryme, M.sulliek, M.metanoise].includes(x.code as never))) return 2270;
      if (id === M.sulliek && !has(M.sulliek, 2) && !used(M.sulliek, 0) && !used(M.sulliek, 1)) return 2300;
      if (id === M.eva && !this.drawLocked && grave.filter(x => fairies.has(x.code)).length >= 2) return 2250;
      if (id === M.snow && !has(M.snow, 16)) return 2200;
      if (shufflers.has(id) && !has(id, 16)) return 2150;
      if (id === M.beast && !this.drawLocked) return 1950;
      if (id === M.ariel && enemy.some(x => x.location === 16)) return 1950;
      if (id === M.dragon && enemy.some(x => x.location === 8)) return 1950;
      if (id === M.squamata) return 1850;
      if (id === M.kingOfSwamp && !has(M.kingOfSwamp, 16)) return 1700;
      if (fusers.has(id)) return 400; // already used this turn
      return 500;
    };

    const expend = (c: Card): number =>
      c.controller === 1 ? 2000 + remove(c) :
      isProtectedBoss(c.code) ? -3000 :
      losesLastTear([c]) ? -2800 :
      c.code === M.elf ? -2200 :
      c.code === M.kitkallos && used(M.kitkallos, 1) ? 2000 :
      c.code === M.kitkallos ? -1800 :
      horusMonsters.has(c.code) && field.filter(x => x.level === 8).length >= 2 ? -1500 :
      c.code === M.imsety || c.code === M.lubellion || c.code === M.fenrir ? -900 :
      c.code === M.diviner ? 1600 :
      c.code === M.merrli || c.code === M.havnis ? 1500 :
      c.code === M.reinoheart || c.code === M.scheiren ? 1300 :
      1000;

    const sulliekCost = (c:Card) => {
      if(c.controller!==0 || c.location!==4 || c.code===0)return -1000;
      if (c.code === M.kitkallos && !used(c.code, 2) && !millLocked && (!allFusersUsed || canMill(9))) return 115;
      if(fusers.has(c.code)&&!fuserUsedInGy(c.code)&&!millLocked)return 110;
      if(c.code===M.rulkallos&&rulkallosReturns(c))return 45;
      if(isProtectedBoss(c.code)||c.code===M.elf)return -115;
      return avoidMill ? 15 : 55;
    };
    const rulkallosReturns = (c: Card) => !windaBlocksOwnSpecial && !floodgate.monstersToBanish && this.fusionSummoned.has(`${c.controller}:${c.location}:${c.sequence}`) &&
      !this.used.has(`${M.rulkallos}:1:16`) && !this.enemyDwellerActive && canSummon([16]);
    const rulkallosSendValue = (c: Card) => {
      if (c.controller !== 0 || !isTear(c) || !(c.location === 2 || [4, 8].includes(c.location) && face(c))) return -5000;
      if (fusers.has(c.code) && !fuserUsedInGy(c.code) && !millLocked) return 3000;
      if (c.location === 2) return ownDiscardValue(c) + 1000;
      if (c.code === M.kitkallos && !used(M.kitkallos, 2) && !millLocked) return 2400;
      if (c.code === M.rulkallos && rulkallosReturns(c)) return 1200;
      if (isProtectedBoss(c.code)) return -3000;
      if (c.location === 8) return [M.sulliek, M.cryme, M.scream, M.metanoise].includes(c.code as never) &&
        !used(c.code, 1) && !this.enemyDwellerActive && !floodgate.allToBanish ? 1950 : 700;
      return 900;
    };
    const baronneRevival = (c: Card) => c.controller === 0 && c.location === 16 && (c.level ?? 0) > 0 && (c.level ?? 0) <= 9 ?
      (c.code === M.kitkallos && !used(c.code) ? 170 : c.code === M.reinoheart && !used(c.code) ? 150 :
        c.code === M.fenrir ? 140 : c.code === M.diviner && !used(c.code) ? 120 : 55 + (c.attack ?? 0) / 100) : 0;
    const elfLevelTwo=(c:Card)=> (c.level??([M.merrli,M.diviner,M.orange,M.green].includes(c.code as never)?2:0))===2;
    const elfValue=(c:Card)=>{
      if(c.location!==16||c.controller!==0||(!elfLevelTwo(c)&&!(enemies.length&&(c.rank===2||c.link===2))))return -1;
      if (c.code === M.merrli && !this.used.has(`${c.code}:0:4`) && canMill(3)) return 115;
      if(c.code===M.diviner&&!used(c.code)&&
          (has(M.ntss,64) && (spare.some(x => x.level === 4) || enemy.some(x=>[4,8].includes(x.location)&&remove(x)>0)) ||
          own.some(x=>x.location===1&&(millers.has(x.code)||shufflers.has(x.code)))))return 120;
      if(c.code===M.merrli||c.code===M.diviner)return 66;
      return 45;
    };
    const sarcophagusReady = own.some(c=>c.code===M.kingsSarc&&c.location===8&&face(c)&&!c.disabled&&!((c.status??0)&1)&&
      !this.impermColumns.has(c.sequence??-1))&&!used(M.kingsSarc,1);
    const sendBattleTarget = (c:Card)=>publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'send'});
    const pendingEnemy = [...chain].reverse().find(e=>e.owner===1&&!e.resolved&&!e.disabled);
    const hapiRecovery = (c: Card) => {
      if (c.location !== 16 && c.location !== 32 || c.location === 32 && !face(c)) return -1000;
      if (c.controller === 1) return c.location === 16 ? enemyGraveThreat(c) / 25 : -150;
      if (chain.some(e => e.owner === 0 && isPendingGraveSource(e, c))) return -1000;
      if (bosses.has(c.code) || (c.type ?? 0) & 0x4802040) return 90;
      if (c.location === 16 && horusMonsters.has(c.code) && has(M.kingsSarc, 8)) return -100;
      if (c.location === 16 && fusers.has(c.code) && !fuserUsedInGy(c.code)) return -80;
      return starters.has(c.code) && !has(c.code, 2) ? 100 : isTear(c) ? 60 : 15;
    };
    const overlayType=(code:number,type?:number) => {
      const known=type||this.knownTypes.get(code);
      if(known)return known&1?1:known&2?2:known&4?4:0;
      if([M.sulliek,M.cryme,M.metanoise,HAND_TRAPS.imperm].includes(code as never))return 4;
      if([M.scream,M.perlereino,M.heartbeat,M.grief,M.kingsSarc,M.foolish,M.grass,M.superPoly].includes(code as never))return 2;
      return tearMonsters.has(code)||horusMonsters.has(code)||fairies.has(code)||bystials.has(code)||bosses.has(code)?1:0;
    };
    const redoerMaterialValue=(code:number,kind:number,body:Card)=>{
      if(kind===4)return Math.max(0,...enemy.filter(c=>[4,8].includes(c.location)&&face(c)).map(c=>
        publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'return'})));
      if(kind===2)return !this.drawLocked?65:0;
      if(kind!==1)return 0;
      const threatened=pendingEnemy&&(pendingEnemy.targets?.some(x=>slot(x,body))&&
        (publicEffectThreatensFieldTarget(pendingEnemy)||pendingEnemy.card===M.sp&&pendingEnemy.effect===1)||
        publicEffectClearsBoard(pendingEnemy));
      if (threatened) return !ours && fusers.has(code) && !fuserUsedInGy(code) ? 125 : 115;
      if(!ours && fusers.has(code)&&!fuserUsedInGy(code)&&!this.enemyDwellerActive&&canSummon([64]))return 90;
      return 0;
    };
    // A grave fusion has a fixed physical material. Native may omit it from
    // the subsequent SELECT_CARD / SELECT_UNSELECT_CARD prompts.
    const graveFusion = source !== undefined && fusers.has(source) && sourceLocation === 16 && (!resolving || resolving.owner === 0);
    const fusionSource = resolving?.owner === 0 ? resolving.graveSource : this.active;
    // Reserve one physical copy for Kit's shared once-per-turn effects.
    const kits = field.filter(c => c.code === M.kitkallos);
    const keepKit = kits.find(c => !c.disabled && !((c.status ?? 0) & 1)) ?? kits[0];
    const kitUnspent = this.kitSummonedInChain || !used(M.kitkallos) || !used(M.kitkallos, 1) ||
      chain.some(e => e.owner === 0 && e.card === M.kitkallos && !e.resolved);
    const fusionLoss = (c: Card) => {
      if (c.location === 4 && c.code === M.winda) return 40000;
      if (c.code === M.kaleido) return 40000;
      if (c.location === 16 && chain.some(e => e.owner === 0 && e !== resolving && isPendingGraveSource(e, c)))
        return 30000;
      if (c.location === 4 && c.code === M.kitkallos && kitUnspent && (!keepKit || slot(c, keepKit)))
        return 10000;
      return 0;
    };
    const fusionBlocked = (c: Card) => fusionLoss(c) > 0;
    const fusionMaterialValue = (c: Card, poly: boolean) => {
      const loss = fusionLoss(c);
      if (loss) return -loss;
      if (c.location === 16) {
        if (poly) return -40000;
        if (c.code === M.kitkallos) return 180;
        if (fusers.has(c.code)) return fuserUsedInGy(c.code) ? 155 : 65;
        if (shufflers.has(c.code) || c.code === M.diviner && !used(c.code)) return -80;
        return 120;
      }
      if (poly && (fusers.has(c.code) && !fuserUsedInGy(c.code) || shaddolls.has(c.code))) return 140;
      if (c.location === 2) return hand.filter(x => x.code === c.code).length > 1 ? -20 :
        starters.has(c.code) && !used(c.code) ? -300 : -140;
      if (c.code === M.kitkallos) return c.disabled || (c.status ?? 0) & 1 ? 150 : 90;
      if (c.code === M.reinoheart || c.disabled || (c.status ?? 0) & 1) return 45;
      if (isProtectedBoss(c.code) || c.code === M.elf || c.code === M.ip) return -1300;
      return -80;
    };
    const fusionPriority = (id: number) => {
      if (has(id, 4)) return 300;
      if (id === M.kitkallos) return !this.used.has(`summoned:${id}`) && !used(id) ? 4400 : 1950;
      if (id === M.winda) {
        if (!ours) return 4900;
        return terminal ? 4650 : has(M.kitkallos, 4) ? 3550 : 2950;
      }
      if (id === M.rulkallos) return 3750;
      if (id === M.grapha) return 3450;
      if (id === M.kaleido) return enemy.some(c => [4, 8].includes(c.location) &&
        publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'return', targeted: true }) > 0) ? 3830 : 3140;
      if (id === M.stapelia) return 3200;
      return id === M.mudragon ? 2050 : id === M.garura ? 2000 : 1000;
    };
    const fusionPlan = (targets: number[], fixed?: Card, offered?: Card[], selected: Card[] = [], forced = false) => {
      const poly = !fixed;
      const pool = [...own.filter(c => c.location === 4), ...hand, ...(poly ? [] : grave)];
      for (const c of [...(offered ?? []), ...selected, ...(fixed ? [fixed] : [])])
        if (!pool.some(x => slot(x, c) && x.code === c.code)) pool.push(c);
      const usable = pool.filter(c => c.controller === 0 && monster(c) && c.code !== M.kaleido && (forced || !fusionBlocked(c)) &&
        (!poly || c.location !== 16));
      const isFixed = (c: Card) => !!fixed && c.code === fixed.code && slot(c, fixed);
      const aqua = (c: Card) => c.race === 64 || !c.race && (fusers.has(c.code) ||
        [M.kitkallos, M.rulkallos, M.kingOfSwamp].includes(c.code as never));
      const dark = (c: Card) => c.attribute === 32 || !c.attribute && (fusers.has(c.code) ||
        shaddolls.has(c.code) && c.code !== M.ariel ||
        [M.kitkallos, M.winda, M.stapelia, M.grapha, M.imsety, 34230233].includes(c.code as never));
      const fusion = (c: Card) => !!((c.type ?? 0) & 64) || fusionTargets.has(c.code) || c.code === M.ntss;
      const named = (c: Card, id: number) => c.code === id || c.code === M.kingOfSwamp && !((c.status ?? 0) & 1);
      const pair = (id: number, a: Card, b: Card) => {
        switch (id) {
          case M.kitkallos: return isTear(a) && aqua(b);
          case M.rulkallos: return named(a, M.kitkallos) && isTear(b);
          case M.winda: return (shaddolls.has(a.code) || a.code === M.winda) && dark(b);
          case M.stapelia: return fusion(a) && dark(b);
          case M.grapha: return named(a, 34230233) && dark(b);
          case M.mudragon: case M.garura:
            return !!a.attribute && a.attribute === b.attribute && !!a.race && !!b.race &&
              (id === M.garura ? a.race === b.race && a.code !== b.code : a.race !== b.race);
          default: return false;
        }
      };
      // Use the same physical recipe for the current offer and the next chain link.
      function* recipes(id: number, pool: Card[], source?: Card): Generator<Card[]> {
        const partners = source ? pool.filter(c => !slot(c, source)) : pool;
        if (id === M.kaleido) {
          // A grave fuser supplies one Aqua. Reinoheart must be a different card.
          for (const reino of partners.filter(c => named(c, M.reinoheart))) {
            const others = partners.filter(c => !slot(c, reino) && aqua(c));
            if (source) {
              if (aqua(source)) for (const other of others) yield [reino, source, other];
            } else {
              for (const [i, a] of others.entries()) for (const b of others.slice(i + 1)) yield [reino, a, b];
            }
          }
        } else {
          for (const [i, a] of (source ? [source] : partners).entries())
            for (const b of source ? partners : partners.slice(i + 1))
              if (pair(id, a, b) || pair(id, b, a)) yield [a, b];
        }
      }
      let best: { target: number; cards: Card[]; value: number } | undefined;
      // Reserve the whole next group, excluding the freshly summoned Kit.
      const nextLink = [...chain].reverse().find(e => e !== resolving && e.owner === 0 && e.graveSource &&
        fusers.has(e.card) && !e.disabled && !e.resolved);
      const nextFuser = nextLink?.graveSource && detail({ ...nextLink.graveSource, code: nextLink.card });
      const remainingTargets = extraFusions.filter(id => !has(id, 4));
      const consider = (target: number, cards: Card[], priority: number) => {
        if (fixed && !cards.some(isFixed)) return;
        if (selected.some(x => !cards.some(y => slot(x, y)))) return;
        if (offered && cards.filter(x => offered.some(y => slot(x, y)) && !selected.some(y => slot(x, y))).length <
            (p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1))) return;
        let value = priority + cards.reduce((sum, c) => sum + (isFixed(c) ? 0 : fusionMaterialValue(c, poly)), 0);
        if (nextFuser && !cards.some(c => slot(c, nextFuser))) {
          const remaining = usable.filter(c => !cards.some(x => slot(x, c)) && !fusionBlocked(c));
          const spent = remainingTargets.indexOf(target);
          if (remainingTargets.some((id, i) => i !== spent && !recipes(id, remaining, nextFuser).next().done))
            value += 450;
        }
        if (!best || value > best.value) best = { target, cards, value };
      };
      for (const target of new Set(targets)) {
        if (!forced && target === M.winda && earlyWinda(fixed)) continue;
        const priority = fusionPriority(target);
        for (const group of recipes(target, usable, fixed)) consider(target, group, priority);
      }
      return best;
    };
    const profitableFusion = (fixed?: Card) => {
      if (windaBlocksOwnSpecial || !canSummon([64])) return;
      const plan = fusionPlan(extraFusions, fixed);
      return plan && plan.value > 0 ? plan : undefined;
    };
    const superPolyPlans = (pool: Card[] = [...field,...enemies]) => {
      const usable=pool.filter(c=>c.code!==M.kaleido && (c.controller===0 ? c.location===4 && c.code!==M.winda : publicOpponentFusionMaterial(c)));
      const attribute = (c: Card) => c.attribute ?? (this.knownWater.has(c.code) ? 2 : tearMonsters.has(c.code) ? 32 : 0);
      const race=(c:Card)=>c.race??(tearMonsters.has(c.code)?c.code===M.reinoheart?1:c.code===M.tearKashtira?1048576:64:0);
      const isFusion=(c:Card)=>!!((c.type??0)&64)||[M.kitkallos,M.rulkallos,M.kaleido,M.winda,M.stapelia,M.grapha].includes(c.code as never);
      const namedMaterial = (c: Card, code: number) => c.code === code || c.code === M.kingOfSwamp && !((c.status ?? 0) & 1);
      const records:{target:number;cards:Card[];value:number}[]=[];
      const offer=(target:number,materials:Card[])=>{
        if(!has(target,64)||!materials.some(c=>c.controller===1))return;
        const value=materials.reduce((sum,c)=>sum+(c.controller===1?
          30+Math.max(0,publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'send'})):
          isProtectedBoss(c.code)?-185:Math.min(0,sulliekCost(c)-75)),0);
        records.push({target,cards:materials,value});
      };
      for(const [i,a] of usable.entries())for(const [j,b] of usable.slice(i+1).entries()){
        if(attribute(a)&&attribute(a)===attribute(b)&&race(a)&&race(b)){
          if(race(a)!==race(b))offer(M.mudragon,[a,b]);
          else if(a.code!==b.code)offer(M.garura,[a,b]);
        }
        if(isFusion(a)&&attribute(b)===32||isFusion(b)&&attribute(a)===32)offer(M.stapelia,[a,b]);
        if(a.code===34230233&&attribute(b)===32||b.code===34230233&&attribute(a)===32)offer(M.grapha,[a,b]);
        if(namedMaterial(a,M.kitkallos)&&isTear(b)||namedMaterial(b,M.kitkallos)&&isTear(a))offer(M.rulkallos,[a,b]);
        for(const c of usable.slice(i+j+2)){
          const trio=[a,b,c];
          if(trio.some(x=>namedMaterial(x,M.reinoheart)&&trio.every(y=>x===y||race(y)===64)))offer(M.kaleido,trio);
        }
      }
      return records.sort((a,b)=>b.value-a.value);
    };
    const spFieldValue=(c:Card)=>publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'banish',targeted:true});
    const spBanishTargets=()=>enemy.filter(x=>[4,8].includes(x.location)?spFieldValue(x)>0:x.location===16&&enemyGraveThreat(x)>0);
    const spPermanentValue = (c: Card) => {
      if (c.controller !== 1) return -5000;
      const value = c.location === 16 ? enemyGraveThreat(c) : spFieldValue(c);
      if (value <= 0 || !ours || state.turn === 1 || state.phase !== 4 || this.directAttackLocked) return value;
      const baseline = projectedBattleDamage(readyAttackers, enemies, true);
      const after = projectedBattleDamage(readyAttackers, enemies.filter(x => !slot(x, c)), false);
      if (baseline >= state.lp[1] && after < state.lp[1]) return -5000;
      return baseline > after && (c.location === 16 || !enemies.length) ? -5000 : value + (after - baseline) / 100;
    };
    const spThreatened = (c: Card) => !!pendingEnemy && (publicEffectClearsBoard(pendingEnemy) ||
      (publicEffectThreatensFieldTarget(pendingEnemy) || pendingEnemy.card === M.sp && pendingEnemy.effect === 1) &&
      pendingEnemy.targets?.some(t => slot(t, c)));
    const spTemporaryValue = (c: Card, first?: Card) => {
      if (c.location !== 4 || !face(c) || !publicMonsterTargetable(c, frame) || first && slot(first, c)) return -5000;
      if (c.controller === 1) return first ? 45 + spFieldValue(c) : -5000;
      if (spThreatened(c)) return 240 + (bosses.has(c.code) ? 90 : 0) + (c.attack ?? 0) / 100;
      return -40 - (bosses.has(c.code) ? 90 : 0) - (c.attack ?? 0) / 100;
    };
    const spCanDodge = () => !!pendingEnemy && field.some(a => [...field, ...enemies].some(b => {
      const first = spTemporaryValue(a);
      const second = spTemporaryValue(b, a);
      return first > -5000 && second > -5000 && first + second >= 100;
    }));

    const levelFour = spare.filter(x => x.level === 4);
    const nonTuners = levelFour.filter(x => !((x.type ?? 0) & 0x1000));
    const divinerSix = spare.find(x => x.code === M.diviner && x.level === 6);
    const baronneReady = !!divinerSix && nonTuners.length > 0 && has(M.baronne, 64);
    const hasTowerThreat = enemies.some(x => face(x) && (x.attack ?? 0) >= 3500);
    // A pilot can attach to an existing board without the cards' summon packets.
    // Once an arrival is observed its origin takes precedence over printed type.
    const fromExtraDeck = (x: Card) => this.combat.identity(x)?.summonedFromExtraDeck ??
      (!!((x.type ?? 0) & 0x4802040) || !!x.link);
    const linkPlan = (id: number, ipResolving?: {sequence?:number}): Card[] | undefined => {
      const base: LinkMaterialRule = { rating: own.find(x => x.code === id)?.link ?? 2, min: 2 };
      if (id === M.elf || id === M.sprind) Object.assign(base, { rating: 2, max: 2, group: (xs: Card[]) => xs.some(x => elfLevelTwo(x) || x.rank === 2 || x.link === 2) });
      if (id === M.sp) Object.assign(base, { rating: 2, max: 2,
        eligible: (x: Card) => x.code === M.ip || x.code === M.elf || !!((x.type ?? 0) & 32) });
      if (id === M.ip) Object.assign(base, { rating: 2, max: 2, eligible: (x: Card) => !x.link && !((x.type ?? 0) & 0x4000000) });
      if (id === M.unicorn) Object.assign(base, { rating: 3, differentNames: true, eligible: (x: Card) => !!((x.type ?? 0) & 32) });
      if (id === M.avramax) Object.assign(base, { rating: 4, eligible: fromExtraDeck });
      if (id === M.goddess) Object.assign(base, { rating: 5, min: 4, max: 5, eligible: (x: Card) => !!((x.type ?? 0) & 32), group: (xs: Card[]) => xs.filter(x => x.controller === 1).length === 1 });
      const group = base.group;
      base.group = xs => (!group || group(xs)) && (!losesLastTear(xs) || hasTowerThreat && (id === M.goddess || id === M.avramax)) && (!ipResolving ||
        xs.some(x => x.code === M.ip && x.sequence === ipResolving.sequence)) && hasLinkSummonZone(state.cards, xs);
      const candidates = hasTowerThreat && (id === M.avramax || id === M.goddess) ? field :
        ipResolving ? field.filter(c => spare.includes(c) || c.code === M.elf ||
          id === M.avramax && ((c.status ?? 0) & 1 || c.code === M.dweller && !c.overlays?.length)) : spare;
      const ownPool = candidates.filter(x => x.code !== M.winda && !(x.code === M.elf && this.used.has(`summoned:${M.elf}`)) &&
        !(x.code === M.kitkallos && !used(x.code, 1)) && !(x.code === M.ip && !ipResolving && id === M.elf));
      const pool = id === M.goddess ? [...ownPool, ...enemies] : ownPool;
      return planLinkMaterials(pool, base, x => {
        if ((id === M.elf && x.code === M.diviner && x.level === 6) || (x.code === M.scheiren && has(M.redoer, 64))) return -800;
        if (id === M.elf && nonTuners.length === 1 && x === nonTuners[0]) return -600;
        return expend(x);
      });
    };

    const materialValue = (id: number, x: Card) => id === M.redoer && x.code === M.scheiren ? 4500 :
      id === M.dweller && x.code === M.reinoheart ? 3500 :
      x.code === M.scheiren && has(M.redoer, 64) ? -500 : expend(x);
    const materialGroup = (c: Card): Card[] | undefined => {
      const id = c.code;
      if (c.link || ((c.type ?? 0) & 0x4000000) ||
          [M.ip, M.elf, M.sprind, M.sp, M.unicorn, M.goddess, M.avramax].includes(id as never)) return linkPlan(id);
      if (id === M.baronne || id === M.dragster) {
        const target = id === M.baronne ? 10 : 7;
        const tuner = (x: Card) => x.code === M.diviner || !!((x.type ?? 0) & 0x1000);
        const nonTuners = spare.filter(x => !tuner(x) && x.level);
        let best: Card[] | undefined;
        for (const t of spare.filter(x => tuner(x) && x.level)) {
          const indices = solveSelectSum({ mandatory: [t], cards: nonTuners, target, min: 1 }, x => materialValue(id, x));
          if (!indices) continue;
          const group = [t, ...indices.map(i => nonTuners[i])];
          if (!losesLastTear(group) && (!best || group.length < best.length)) best = group;
        }
        return best;
      }
      if (id === M.zeus) return;
      const level = id === M.zombieVampire || id === M.hopeHarbinger ? 8 : 4;
      const pool = spare.filter(x => x.level === level);
      let best: Card[] | undefined, score = -Infinity;
      for (const [i, a] of pool.entries()) for (const b of pool.slice(i + 1)) {
        if (losesLastTear([a, b])) continue;
        const value = materialValue(id, a) + materialValue(id, b);
        if (value > score) { score = value; best = [a, b]; }
      }
      return best;
    };
    const sacrificesDamage = (c: Card, materials: Card[]) => {
      if (!beforeBattle) return false;
      const remaining = potentialAttackers.filter(x => !materials.some(m => slot(m, x)));
      const attack = c.code === M.bagooska ? 0 : c.attack ?? printedPositionStats[c.code]?.[0] ??
        (c.code === M.elf ? 1400 : c.code === M.ip ? 800 : 0);
      const after = [...remaining, { ...c, location: 4, sequence: -1, position: 1, attack }];
      const baseline = projectedBattleDamage(potentialAttackers, enemies, !this.directAttackLocked);
      const damage = projectedBattleDamage(after, enemies, !this.directAttackLocked);
      return damage < state.lp[1] && (baseline - damage >= 500 || baseline >= state.lp[1]);
    };
    const rank = (c: Card): number => {
      const id = c.code;
      if (windaBlocksOwnSpecial) return -1;
      if (!canSummon([64],imminentLethal&&[M.sp,M.goddess,M.avramax].includes(id as never))) return -1;
      const materials = materialGroup(c);
      if (id !== M.zeus && !materials) return -1;
      const breaksThreat = [M.sp, M.goddess, M.unicorn, M.avramax, M.baronne].includes(id as never) &&
        enemies.some(x => face(x) && ((x.attack ?? 0) >= 2600 || x.destructible === false || bosses.has(x.code)));
      if (materials && !breaksThreat && sacrificesDamage(c, materials)) return -1;
      if (avoidMill && [M.sprind, M.zombieVampire].includes(id as never)) return -1;
      if (id === M.zombieVampire) {
        const lv8 = spare.filter(x => x.level === 8);
        const liveHorus = lv8.some(x => horusMonsters.has(x.code) && !used(x.code, 1) && !((x.status ?? 0) & 1));
        const needInteraction = enemy.some(x => [4, 8].includes(x.location) && sendBattleTarget(x) >= 70);
        if (hasLiveTerminal && lv8.length === 2 && liveHorus && needInteraction &&
            (allFusersUsed || !own.some(x => x.location === 64 && [M.rulkallos, M.kitkallos, M.kaleido].includes(x.code as never)))) return -1;
        return !has(id, 4) && !allFusersUsed && !this.enemyDwellerActive && lv8.length >= 2 && canSummon([64,16]) ? 360 : -1;
      }
      if (id === M.hopeHarbinger) {
        const lv8 = spare.filter(x => x.level === 8);
        return !has(id, 4) && lv8.length >= 2 && (state.turn === 1 || state.phase === 256) ? 350 : -1;
      }
      if (id === M.dweller) {
        if (state.turn > 1 && state.phase < 256 && !has(M.rulkallos, 4) && !has(M.kaleido, 4)) return -1;
        if (has(id, 4) || levelFour.length < 2) return -1;
        const mirror = graveMatchup && !liveShufflers.size && !this.ownDwellerActive;
        return hasExtension || baronneReady ? 235 : mirror && levelFour.length < 4 ? 323 : 300;
      }
      if (id === M.bagooska) {
        // A fallback for the sidecar build. Do not blank an established interruption.
        return !hasLiveTerminal && (avoidMill || state.turn === 1 || state.phase === 256) &&
          levelFour.length >= 2 ? avoidMill ? 340 : 215 : -1;
      }
      if (id === M.redoer) {
        if (has(id, 4) || levelFour.length < 2) return -1;
        if (levelFour.some(x => x.code === M.scheiren)) return 318;
        return levelFour.some(x => isTear(x)) || has(M.dweller, 4) || !has(M.dweller, 64) ? 290 : -1;
      }
      if (id === M.zeus) {
        return !has(id, 4) && state.turn > 1 && state.phase === 256 && field.some(x =>
          zeusBase(x) && zeusGain(state.cards, x, zeusLoss) >= 60) ? 345 : -1;
      }
      if (id === M.baronne) return !has(id, 4) && spare.length >= 2 ? baronneReady ? 341 : 334 : -1;
      if (id === M.dragster) return !has(id, 4) && spare.length >= 2 ? 265 : -1;
      if (id === M.sprind) return !has(id, 4) && !this.enemyDwellerActive && !allFusersUsed && !fuserUsedInGy(M.merrli) && own.some(x => x.code === M.merrli && x.location === 1) && spare.length >= 2 ? 330 : -1;
      if (id === M.elf) {
        if (has(id, 4) || !materials) return -1;
        const revive = [...grave, ...materials.map(x => ({ ...x, location: 16 }))].map(elfValue);
        if (windaActive || !canSummon([64, 16])) return -1;
        return revive.some(v => v >= 90) ? 337 : revive.some(v => v > 0) ? 304 : -1;
      }
      if (id === M.sp) {
        // Never waste materials making a blank S:P on Turn 1 when opponent has no cards; avoid direct-attack lock in Turn 2+ Main Phase 1
        if (state.turn === 1 && !enemy.some(x => [4, 8, 16].includes(x.location))) return -1;
        const canDirectLockHurt = ours && state.turn > 1 && state.phase === 4;
        const fieldThreat = enemies.some(x => (x.attack ?? 0) >= 2600 || bosses.has(x.code)) || enemy.some(x => x.location === 8 && remove(x) > 0);
        const lowMat = spare.filter(
          x => !horusMonsters.has(x.code) && x.code !== M.lubellion && x.code !== M.fenrir && x.code !== M.zombieVampire && x.code !== M.tearKashtira,
        );
        if (canDirectLockHurt && !fieldThreat) return -1;
        return !has(id, 4) && lowMat.length >= 2 && (fieldThreat || state.phase === 256) ? 310 : -1;
      }
      if (id === M.unicorn && hand.length && enemies.some(x => publicFieldRemovalValue(x, this.enemyUsed, { ...frame, mode: 'return' }) >= 100 && remove(x) <= 0)) return 310;
      if (id === M.ip && materials) {
        const partner = field.some(x => x.code !== M.winda && !materials.some(m => slot(m, x)) &&
          !losesLastTear([...materials, x]) && (!x.type || (x.type & 32)));
        const immediate = !windaActive && !avoidMill && canSummon([64, 2]) && p.choices?.some(o =>
          o.label === '发动' && o.card?.location === 2 && (o.card.code === M.scheiren && scheirenReady && canMillThree ||
            o.card.code === M.tearKashtira && kashReady));
        return !has(id, 4) && !this.enemyTaxes.size && (partner || immediate) ? 285 : -1;
      }
      const towerPool = hasTowerThreat ? field : spare;
      if (id === M.avramax) return !has(id, 4) && towerPool.filter(fromExtraDeck).length >= 2 ? (hasTowerThreat ? 362 : 240) : -1;
      if (id === M.goddess) return enemies.some(x => (x.attack ?? 0) >= 3000) && towerPool.length >= 3 ? (hasTowerThreat ? 368 : 270) : -1;
      const link = spellcasterLinkRank(c, source === M.ip ? { ...frame, turnPlayer: 0 } : frame, new Set());
      if (link !== undefined) return spare.length >= 2 ? link : -1;
      return -1;
    };

    const counter = (c: Card, mode: 'monster_chain' | 'spell_trap_chain' | 'effect_chain', cost = 1, minPri = 75) =>
      choosePublicCounter(
        chain,
        [
          {
            id: 'tearlaments-counter',
            card: c.code,
            value: 310,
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
        ? 310
        : -1;

    const utilityContext = {
      banishValue: (c: UtilityCard) => (c.controller === 1 ? enemyGraveThreat(c as Card) : -1000),
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: true,
      protectedCards: bosses,
    };

    const ipPlan = (ip: {sequence?:number}, offered?: Card[]) => {
      const urgentBanish = !!pendingEnemy || spBanishTargets().some(x => x.location !== 4 ||
        bosses.has(x.code) || highPriorityEnemyMonsters.has(x.code) || (x.attack ?? 0) >= 2500);
      const choices = hasTowerThreat ? [M.goddess, M.avramax, M.sp, M.unicorn] :
        urgentBanish ? [M.sp, M.avramax, M.unicorn] : [M.avramax, M.sp, M.unicorn];
      return choices.find(id => (offered ? offered.some(c => c.code === id) : has(id, 64)) && linkPlan(id, ip) &&
        (id === M.sp ? spBanishTargets().length > 0 || opposing && enemies.some(x => face(x) && publicMonsterTargetable(x, frame)) :
          id === M.unicorn ? hand.length > 0 && enemy.some(x => [4, 8].includes(x.location)) : true));
    };
    const zeusLoss = (x: Card) => x.location === 4 && isProtectedBoss(x.code) ? 125 :
      x.location === 8 && [M.sulliek, M.cryme, M.scream, M.perlereino].includes(x.code as never) ? 80 :
      x.location === 4 ? Math.max(0, 55 - sulliekCost(x)) : 20;
    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(raw);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn)) return -1;
      const identity={card:id,effect:n,description:raw.description,location:c.location===2&&((c.type??0)&6)?8:c.location,owner:0,key:'offered'};
      const tags=sharedCounterRegistry.effects.find(e=>e.card===id&&e.effect===n&&(!e.locations||e.locations.includes(identity.location)))?.tags??[];
      const knownSources=tags.flatMap(tag=>tag==='hand_special'?[2]:tag==='grave_special'?[16]:tag==='banished_special'?[32]:
        tag==='deck_special'?[1]:tag==='extra_special'||tag==='fusion_summon'?[64]:[]);
      const summonSources=c.location===2 && (bystials.has(id)||shufflers.has(id)||millers.has(id)||
          [M.tearKashtira,M.scheiren,M.havnis].includes(id as never))?[2]:
        id===M.kitkallos && c.location===4 && n===1 ? [grave.some(x=>kitJump.includes(x))?16:2] :
        id===M.elf||id===M.snow||id===M.baronne&&n===2||[M.reinoheart,M.rulkallos,M.kaleido].includes(id as never)&&c.location===16?[16]:
        fusers.has(id)&&c.location===16||[M.superPoly,M.poly,M.ip,M.instantFusion].includes(id as never)?[64]:
        id===M.grief?[1]:
        id===M.kingsSarc||id===M.sulliek||id===M.redoer?[]:
        knownSources.length?knownSources:publicEffectSpecialSummons(identity)?[64]:[];
      const interruptsGrave=bystials.has(id)&&opposing?.location===16&&enemy.some(x=>isPendingGraveSource(opposing,x)&&!!((x.attribute??0)&48));
      if (windaBlocksOwnSpecial && summonSources.length) return -1;
      if (avoidMill) {
        if (millers.has(id) || shufflers.has(id) && c.location === 2 ||
            [M.grass, M.foolish, M.foolishGoods, M.painfulChoice, M.gracefulCharity, M.grief, M.diviner,
              M.reinoheart, M.squamata, M.sprind, M.zombieVampire, M.poly, M.instantFusion].includes(id as never) ||
            c.location === 2 && [M.scheiren, M.havnis, M.imsety, M.kingOfSwamp, M.lubellion].includes(id as never) ||
            id === M.kingsSarc && n !== 1 || id === M.metanoise && c.location === 8 ||
            id === M.kaleido && c.location === 16 || id === M.kitkallos && (n !== 0 || c.location === 16 || this.drawLocked))
          return -1;
      }
      if(!canSummon(summonSources,interruptsGrave||imminentLethal&&[M.superPoly,M.elf,M.snow,M.ip].includes(id as never)))return -1;

      if (c.location === 8 && c.sequence !== undefined && this.impermColumns.has(c.sequence)) return -1;
      if (c.location === 2 && ((c.type ?? (id === M.poly || id === M.superPoly ? 2 : 0)) & 6) &&
          !((c.type ?? 0) & 0x80000) && ![0, 1, 2, 3, 4].some(seq =>
            !this.impermColumns.has(seq) && !own.some(x => x.location === 8 && x.sequence === seq))) return -1;
      const named =
        namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame) ??
        calledRevivalTargetInstance(c, frame)?.code ??
        calledEffectTarget(c, frame);
      if (named !== undefined) {
        return 330;
      }

      const spellcaster = spellcasterLinkActivation(c, n, frame, this.drawLocked);
      if (spellcaster !== undefined) return spellcaster;

      if (id === M.dweller) {
        if (this.ownDwellerActive || chain.some(e => e.owner === 0 && e.card === id && !e.disabled)) return -1;
        const lastWater = c.overlays?.length === 1 && this.knownWater.has(c.overlays[0]);
        const threat = graveMatchup || enemy.some(x => x.location === 16 && enemyGraveThreat(x) >= 2200);
        if (!ours) return lastWater && !threat && field.some(x => x.code !== id && x.attribute === 2) ? -1 : 375;
        if (state.turn <= 1 || lastWater || !threat || state.phase === 4 && battleLethal(readyAttackers)) return -1;
        return 370;
      }

      // Perlereino field spell
      if (id === M.perlereino) {
        // Some trigger offers carry 0 or a generic confirmation description.
        // The search belongs to initial activation and its SELECT_YESNO.
        if (n === 1 || p.opcode === 12 || p.opcode === 16 || c.location === 8 && face(c))
          return enemy.some(x => perlereinoPop(x) > 0) ? 350 : -1;
        if (c.location === 2) return 360;
        return this.drawLocked ? -1 : 350;
      }

      // Scream: activate before summoning Tearlaments monsters to get the free mill-3!
      if (id === M.scream) {
        if (c.location === 2) return 359;
        if (c.location === 16) return this.drawLocked ? -1 : 340;
        return canMillThree ? 320 : -1;
      }

      // Sulliek
      if (id === M.sulliek) {
        if (c.location === 16) return this.drawLocked ? -1 : 345;
        if (c.location === 8 && enemies.some(x => face(x) && !((x.status ?? 0) & 1))) {
          const targets=enemies.filter(x=>face(x)&&!((x.status??0)&1)&&publicMonsterTargetable(x,frame));
          const threat=Math.max(0,...targets.map(x=>{
            const reacting=opposing?.location===4&&opposing.card===x.code&&opposing.sequence===x.sequence;
            return reacting?assessPublicEffect(opposing!,frame).priority:
              !ours&&(highPriorityEnemyMonsters.has(x.code)||state.phase===512)?publicChainNegationTargetValue(x,frame):0;
          }));
          const available=field.filter(x=>sulliekCost(x)>-1000);
          const cost=Math.max(-1000,...available.map(sulliekCost));
          if(available.length&&threat>0&&(cost>=55||threat>=75-cost/4||imminentLethal))return 335;
        }
        return -1;
      }

      // Kitkallos
      if (id === M.kitkallos) {
        if (c.location === 16) return canMill(9) ? 360 : -1;
        if (c.location === 4) {
          if (n === 0) return 357;
          if (n === 1) return kitReady && !this.enemyDwellerActive ? 356 : -1;
        }
        return 340;
      }

      // Tearlaments fusers (Merrli / Havnis / Scheiren)
      if (fusers.has(id)) {
        if (c.location === 16) {
          return !this.enemyDwellerActive && (!extraFusions.length || profitableFusion(c)) ? 355 : -1;
        }
        if (id === M.scheiren && c.location === 2) {
          return scheirenReady && canMillThree ? 350 : -1;
        }
        if (id === M.havnis && c.location === 2) return !ours && opposing && !allFusersUsed && !millLocked ? 340 : -1;
        if (id === M.merrli && c.location === 4) return canMillThree ? 345 : -1;
        return 300;
      }

      // Reinoheart
      if (id === M.reinoheart) {
        if (c.location === 16) return hand.some(x => tearCards.has(x.code)) ? 325 : -1;
        return !allFusersUsed || !has(M.sulliek, 2) ? 345 : -1;
      }

      // Boss monsters
      if (id === M.rulkallos) {
        if (c.location === 16) return 340;
        if (!opposing) return -1;
        // The send is conditional on actually destroying the activating card.
        const handler = enemy.find(x => [4, 8].includes(x.location) && face(x) && x.location === opposing.location &&
          x.code === opposing.card && x.sequence === opposing.sequence);
        if ([16, 32].includes(opposing.location) || handler && (handler.destructible === false ||
            handler.location === 4 && !((handler.status ?? 0) & 1) &&
            [37818794, 55410871, 47172959, 26973555, M.winda].includes(handler.code as never))) return 345;
        if (!own.some(x => rulkallosSendValue(x) > 0)) return -1;
        // Sending an unused fuser or Kitkallos as Rulkallos cost is a huge net plus (triggers our own fusion/mill-5)
        const bonusTrigger = hand.some(x => fusers.has(x.code) && !fuserUsedInGy(x.code)) || has(M.kitkallos, 4);
        if (!bonusTrigger && (shufflers.has(opposing.card) || (opposing.card === M.agido && opposing.location === 2))) return -1;
        return 345;
      }
      if (id === M.kaleido) {
        if (c.location === 16) return 340;
        return enemy.some(x => [4, 8].includes(x.location)) ? 345 : -1;
      }
      if (id === M.stapelia) {
        if (!opposing && ours && !enemies.some(x => face(x) && !((x.status ?? 0) & 1))) return -1;
        const best = Math.max(-1, ...enemies.filter(x => face(x) && !((x.status ?? 0) & 1)).map(x => publicChainNegationTargetValue(x, frame)));
        return best >= 75 || (!ours && enemies.some(x => face(x) && (x.level ?? 0) >= 4)) ? 320 : -1;
      }
      if (id === M.baronne) {
        if (n === 2) {
          if (windaActive && ours && state.turn > 1) return -1;
          const spent = this.spentBaronne.has(`${c.controller}:${c.location}:${c.sequence}`);
          return state.phase === 2 && canSummon([16]) && Math.max(0, ...grave.map(baronneRevival)) >= (spent ? 100 : 200) ? 330 : -1;
        }
        if (n === 1 || raw.description === undefined && p.opcode === 16) {
          if (opposing && (highPriorityEnemyMonsters.has(opposing.card) || [M.perlereino, M.scream, M.sulliek].includes(opposing.card as never))) return 365;
          return counter(c, 'effect_chain', 0, 75);
        }
        if (ours && enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0)) return 310;
        return -1;
      }
      if (id === M.dragster) {
        if (opposing && [M.perlereino, M.scream, M.sulliek].includes(opposing.card as never)) return 355;
        return counter(c, 'spell_trap_chain', 0, 75);
      }
      if (id === M.ntss) return enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 350 : -1;
      if (id === M.garura && c.location === 16)
        return !this.drawLocked && !this.enemyDwellerActive && ownDeckCount > 1 ? 335 : -1;
      if (id === M.winda) return 320;

      // Shufflers (Mudora / Keldo)
      if (shufflers.has(id)) {
        if (c.location === 16 || c.location === 4) {
          if (chain.some(e => e.owner === 0 && (shufflers.has(e.card) || e.card === M.ariel) && !e.disabled && !e.resolved)) return -1;
          const fieldCost = c.location === 4 ? (spare.some(x => !slot(x, c) && x.level === 4) ? 15 : 7) : 0;
          const purpose = shuffleIntent(c);
          return purpose ? { interrupt: 370, protect: 368, preventDeckout: 355, recoverExtra: 240 }[purpose] - fieldCost : -1;
        }
        if (c.location === 2) {
          const goodDiscard = hand.some(x => !slot(x, c) && fairies.has(x.code) && (millers.has(x.code) || x.code === M.eva || shufflers.has(x.code)));
          const makesDweller = !has(M.dweller, 4) && spare.some(x => x.level === 4 && x.code !== M.kitkallos) && hand.some(x => !slot(x, c) && fairies.has(x.code) && x.code !== M.orange && x.code !== M.green);
          if (!ours || !(goodDiscard || makesDweller)) return -1;
          // Prefer Keldo over Mudora from hand: Keldo gives a free Earth Fairy search (Kelbek/Agido/Mudora), whereas Mudora only places Gravekeeper's Trap.
          return id === M.keldo ? 328 : 315;
        }
        return -1;
      }

      // Millers (Agido / Kelbek)
      if (millers.has(id)) {
        if (c.location === 16) {
          if (millLocked || ownDeckCount < 10 || maliss && !this.ownDwellerActive) return -1;
          // Once all 3 Tearlaments fusers have already been used this turn, milling 5 only feeds the opponent!
          if (allFusersUsed) return -1;
          // On Turn 2+ opponent's turn when we already hold a terminal boss without Dweller, do not mill 5 for a mirror opponent!
          if (state.turn > 1 && terminal && !this.ownDwellerActive && graveMatchup) return -1;
          return 352;
        }
        const holdForHerald = (has(M.orange, 2) || has(M.green, 2)) && hand.filter(x => fairies.has(x.code) && x.code !== M.orange && x.code !== M.green).length <= 1;
        if (id === M.kelbek && c.location === 2) return !holdForHerald && opposing && enemies.length > 0 ? 315 : -1;
        if (id === M.agido && c.location === 2) {
          const hasEarthFairyInGy = grave.some(x => x.code === M.kelbek || x.code === M.mudora || x.code === M.keldo);
          const makesDweller = !has(M.dweller, 4) && spare.some(x => x.level === 4 && x.code !== M.kitkallos);
          const extraCopy = hand.filter(x => x.code === M.agido).length > 1;
          return ours && !holdForHerald && (hasEarthFairyInGy || makesDweller || extraCopy) && field.filter(x => (x.sequence ?? 0) < 5).length < 4 ? 305 : -1;
        }
        return -1;
      }

      // Diviner / Orange Light / Green Light / Eva
      if (id === M.diviner) return 350;
      if (id === M.orange) {
        const hasBonusFairy = hand.some(x => !slot(x, c) && (millers.has(x.code) || x.code === M.eva || shufflers.has(x.code)));
        if (opposing && (highPriorityEnemyMonsters.has(opposing.card) || hasBonusFairy)) return 355;
        return counter(c, 'monster_chain', hasBonusFairy ? 0 : 1, hasBonusFairy ? 55 : 70);
      }
      if (id === M.green) {
        const hasMillFairy = hand.some(x => !slot(x, c) && (millers.has(x.code) || x.code === M.eva));
        if (opposing && (opposing.card === M.perlereino || opposing.card === M.scream || hasMillFairy)) return 350;
        return counter(c, 'spell_trap_chain', 1, 75);
      }
      if (id === M.eva) return grave.filter(x => fairies.has(x.code) && x.code !== M.eva).length >= 1 && !this.drawLocked ? 340 : -1;

      // Shaddolls
      if (id === M.beast) return this.drawLocked || ownDeckCount < 4 ? -1 : 335;
      if (id === M.squamata) return 335;
      if (id === M.dragon) return enemy.some(x => x.location === 8 && remove(x) > 0) ? 335 : -1;
      if (id === M.ariel) return enemy.some(x => x.location === 16) ? 340 : -1;

      // Modern Tearlaments cards (Tearlaments Kashtira, Cryme, Metanoise, Trivikarma, Grief, Grapha)
      if (id === M.tearKashtira) {
        if (c.location === 2) {
          if (windaActive && !imminentLethal && (!ours || !beforeBattle ||
              !battleLethal([...readyAttackers, { ...c, position: 1, attack: c.attack ?? 2300 }]))) return -1;
          if (avoidMill && (!floodgate.allToBanish || maliss || !grave.some(isTear))) return -1;
          const hasBanishFodder = hand.some(x => !slot(x, c) && tearCards.has(x.code)) || grave.some(x => tearCards.has(x.code));
          return hasBanishFodder && field.filter(x => (x.sequence ?? 0) < 5).length < 5 ? 342 : -1;
        }
        return c.location === 4 && (opponentMillWins || floodgate.allToBanish && !maliss) || canMill(7) ? 350 : -1;
      }
      if (id === M.trivikarma) return c.location === 16 && !this.drawLocked ? 356 : -1;
      if (id === M.cryme) {
        if (c.location === 16) return 330;
        if (!opposing || !hand.some(monster)) return -1;
        const protects = publicEffectClearsBoard(opposing) || opposing.targets?.some(t =>
          field.some(x => slot(x, t) && (isProtectedBoss(x.code) || losesLastTear([x]))));
        if (protects || opposing.card === M.perlereino || opposing.card === 91800273) return 365;
        return counter(c, 'effect_chain', 1, 80);
      }
      if (id === M.metanoise) {
        if (c.location === 16) return 330;
        if (!ours && enemies.some(x => face(x) && !((x.type ?? 0) & 0x4000000))) return 340;
        return -1;
      }
      if (id === M.grief) return ours && !this.enemyDwellerActive ? 332 : -1;
      if (id === M.grapha) return opposing && hand.length > 0 ? 360 : -1;

      // No-Banlist power spells (Pot of Greed, Graceful Charity, Painful Choice, Instant Fusion) — with strict deckout guards!
      if (id === M.potOfGreed) return !this.drawLocked && ownDeckCount >= 6 ? 375 : -1;
      if (id === M.gracefulCharity) return !this.drawLocked && ownDeckCount >= 7 ? 372 : -1;
      if (id === M.painfulChoice) return !this.drawLocked && canMill(10) ? 370 : -1;
      if (id === M.instantFusion) return ours && state.lp[0] > 1000 && has(M.kitkallos, 64) ? 358 : -1;

      // Modern engines: Grass, Foolish, Foolish Goods, Horus, Zombie Vampire, Hope Harbinger, Fenrir, Snow, Bystials, Super Poly, Sprind, Redoer, S:P, Zeus
      if (id === M.grass) return own.filter(x => x.location === 1).length > enemy.filter(x => x.location === 1).length ? 368 : -1;
      if (id === M.foolish) return !this.enemyDwellerActive ? 354 : -1;
      if (id === M.foolishGoods) return 354;
      if (id === M.imsety && c.location === 2) return !this.drawLocked && hand.length >= 2 && own.some(x => x.code === M.kingsSarc && x.location === 1) ? 356 : -1;
      if (horusMonsters.has(id) && c.location === 4 && n === 1) {
        if (id === M.imsety) return enemy.some(x => [4, 8].includes(x.location) && sendBattleTarget(x) >= 35) ? 350 : -1;
        if (id === M.hapi) {
          const values = [...own, ...enemy].map(hapiRecovery).sort((a, b) => b - a);
          return values.length >= 2 && values[1] > -1000 && values[0] + values[1] >= 80 ? 345 : -1;
        }
        if (id === M.duamutef) {
          const draws = new Set(field.filter(x => (x.sequence ?? 0) < 5).map(x => x.code)).size;
          return !this.drawLocked && draws > 0 && ownDeckCount > draws ? 345 : -1;
        }
        return enemies.some(x => face(x) && (x.attack ?? 0) > 0) || !ours && state.phase < 512 ? 325 : -1;
      }
      if (id === M.kingsSarc) {
        if(n===1){
          const target=this.battling&&enemies.find(x=>slot(x,this.battling!.enemy));
          const attacker=this.battling&&field.find(x=>slot(x,this.battling!.own));
          if(!(state.phase&0x78))return -1;
          if(!target||!attacker)return enemies.length?350:-1; // The native trigger requires a paired Horus battle.
          const cleanBattle=ours&&battleValue(attacker,target)>0;
          return sendBattleTarget(target)>0&&(!cleanBattle||publicFieldRemovalValue(target,this.enemyUsed,{...frame,mode:'destroy'})<30)?360:-1;
        }
        if (c.location === 2 || !face(c)) return 355;
        if (!canSummon([16])&&!hand.some(x=>ownDiscardValue(x)>=2400))return -1;
        const horusInGyOrField = new Set([...field, ...grave].filter(x => horusMonsters.has(x.code)).map(x => x.code)).size;
        const hasGreatDiscard = hand.some(x => ownDiscardValue(x) >= 1800);
        const hasOkDiscard = hand.some(x => !Object.values(HAND_TRAPS).includes(x.code as never) && x.code !== M.reinoheart && x.code !== M.perlereino);
        return ours && hand.length > 0 && (hasGreatDiscard || (horusInGyOrField < 2 && hasOkDiscard)) ? 342 : -1;
      }
      if (id === M.zombieVampire) return !allFusersUsed && !this.enemyDwellerActive ? 362 : -1;
      if (id === M.hopeHarbinger) return opposing ? 355 : -1;
      if (id === M.fenrir) {
        if (n === 1) return !this.drawLocked ? 352 : -1;
        if (n === 2) return enemy.some(x => [4, 8].includes(x.location) && face(x) && spFieldValue(x) > 0) ? 350 : -1;
        return -1;
      }
      if (id === M.snow && c.location === 16) {
        const fodder = [...grave, ...hand].filter(x => !slot(x, c) && !(fusers.has(x.code) && !fuserUsedInGy(x.code)) && !shufflers.has(x.code));
        if (fodder.length < 7) return -1;
        if (!ours && enemies.some(x => face(x) && !((x.type ?? 0) & 0x4000000))) return 328;
        if (ours && state.turn > 1 && state.phase === 8) return 320;
        return -1;
      }
      if (id === M.destrudo) return ours && state.lp[0] > 3000 && field.some(x => (x.level ?? 0) >= 3 && (x.level ?? 0) <= 6) ? 300 : -1;
      if (id === M.kingOfSwamp && c.location === 2) return !this.drawLocked && !has(M.poly, 2) && own.some(x => x.code === M.poly && x.location === 1) ? 335 : -1;
      if (id === M.poly) return ours && (!extraFusions.length || profitableFusion()) ? 340 : -1;
      if (id === M.superPoly) {
        if(!hand.some(x=>c.location!==2||!slot(x,c)))return -1;
        return (superPolyPlans()[0]?.value??0)>=(imminentLethal?50:95)?358:-1;
      }
      if (id === M.lubellion) {
        if (c.location === 2) return !this.drawLocked ? 348 : -1;
        if (c.location === 4) return !has(M.regained, 8) ? 346 : -1;
        return -1;
      }
      if (id === M.regained) return 340;
      if (bystials.has(id)) {
        if (c.location === 2) {
          const enemyLD = enemy.filter(x => x.location === 16 && ((x.attribute ?? 0) & 48) !== 0);
          const ownLD = grave.some(x => ((x.attribute ?? 0) & 48) !== 0 && !(fusers.has(x.code) && !fuserUsedInGy(x.code)) && !shufflers.has(x.code));
          if (enemyLD.some(x => chain.some(e => e.owner === 1 && isPendingGraveSource(e, x)))) return 369;
          if (enemyLD.length) return 344;
          if (ours && ownLD) return 312;
          return -1;
        }
        return 340;
      }
      if (id === M.sprind) return !this.enemyDwellerActive && !allFusersUsed ? 358 : -1;
      if (id === M.redoer) {
        if(n===0)return state.phase===2?330:-1;
        const materialValues=(c.overlays??[]).map(code=>redoerMaterialValue(code,overlayType(code),c));
        return materialValues.some(v=>v>=85)||materialValues.some(v=>v>0)&&!ours&&state.phase===512?335:-1;
      }
      if (id === M.sp) {
        return n === 0 ? spBanishTargets().some(x => spPermanentValue(x) > 0) ? 355 : -1 :
          n === 1 && spCanDodge() ? 330 : -1;
      }
      if (id === M.zeus) {
        if (zeusReload(raw.description)) return 300;
        if (field.some(activeWinda) && !imminentLethal) return -1;
        return zeusWipe(c, chain, zeusGain(state.cards, c, zeusLoss) >= 60 ||
          imminentLethal && enemy.some(x => [4, 8].includes(x.location) && sendBattleTarget(x) > 0)) ? 345 : -1;
      }

      // Spright Elf / I:P / Avramax / Goddess
      if (id === M.elf) {
        const best=Math.max(-1,...grave.map(elfValue));
        return best>=90||best>0&&(ours||state.phase===512||imminentLethal)?315:-1;
      }
      if (id === M.ip) {
        if (ours || ![4, 256].includes(state.phase)) return -1;
        const plan = ipPlan(c);
        return plan !== undefined && (plan === M.sp || !!opposing || state.phase === 256 ||
          enemies.some(x => bosses.has(x.code) || (x.attack ?? 0) >= 2000)) ? 315 : -1;
      }
      if (id === M.goddess) return n === 0 ? 300 : counter(c, 'effect_chain', 0, 75);
      if (id === M.avramax) return 300;

      // Shared generic handtraps / spells / traps
      if (id === DRAW_HAND_TRAPS.droll && !ours && [256, 512].includes(state.phase)) return -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => ours && !terminal,
        protectBoard: terminal,
        preserveLightRoute: false,
        priorityFieldTargets: bosses,
        breakingBoard: ours,
        minimumFieldThreat: 60,
        minimumAshThreat: 60,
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
      const board = boardSpellScore(c, frame, { drawLocked: this.drawLocked, drawProhibited: false, ownValue: x => -ownDiscardValue(x) });
      if (board !== undefined) return board;
      const trap = controlTrapScore(c, frame, bosses, starters, 0, this.pendingSummon && detail(this.pendingSummon), this.recentSummon);
      if (trap !== undefined) return trap;
      return -1;
    };

    const enemyHasChaosMax = enemies.some(x => face(x) && x.code === 55410871);
    const position = (c: Card) => {
      if (c.code === M.bagooska) return 4;
      const base = printedPositionStats[c.code];
      const sized: Card = {
        ...c,
        attack: c.attack ?? base?.[0],
        defense: c.defense ?? base?.[1],
      };
      if (enemyHasChaosMax) {
        const atk = sized.attack ?? 0,
          def = sized.defense ?? 0;
        if (Math.max(0, 4000 - def) * 2 > Math.max(0, 4000 - atk)) return 1;
      }
      return publicBattlePosition(sized, state.cards, ours && state.turn > 1 && state.phase >= 4 && state.phase <= 128, false);
    };
    if (p.opcode === 10) this.combat.menu(state.turn, enemies, p);
    const availableAttacker = (c: Card) => !this.combat.identity(c)?.cannotAttackThisTurn &&
      !this.attackedBodies.has(cardAddress(c)) && !this.combat.cancelled(c);
    const readyAttackers = field.filter(x => ((x.position ?? 1) & 1) && availableAttacker(x));
    const avramaxLock = enemies.some(c => this.combat.locksAttacks(c));
    const enemyHasRulkallos = enemies.some(x => face(x) && x.code === M.rulkallos && !((x.status ?? 0) & 1));
    const battle = (a: Card, b: Card) => {
      if (avramaxLock && !this.combat.locksAttacks(b)) return -1;
      const base = battleValue(a, b);
      // King's Sarcophagus sends at the start of the Damage Step, before Avramax can gain ATK.
      if (sarcophagusReady && horusMonsters.has(a.code) && base <= 0 && sendBattleTarget(b) >= 45)
        return 300 + sendBattleTarget(b);
      if (base <= 0) return base;
      if (((b.position ?? 0) & 1) && (a.attack ?? 0) === (b.attack ?? 0) && remove(b) <= 0) return -1;
      // Under enemy Rulkallos, other enemy Aqua monsters cannot be destroyed by battle: do not waste attacks on DEF Aqua, prioritize Rulkallos!
      const aqua=b.race===64||b.race===undefined&&tearMonsters.has(b.code)&&b.code!==M.reinoheart&&b.code!==M.tearKashtira;
      if (enemyHasRulkallos && b.code !== M.rulkallos && aqua && ((b.position ?? 0) & 12)) return -1;
      const score = base + (enemyHasRulkallos && b.code === M.rulkallos ? 250 : 0);
      const otherCanBeatB = readyAttackers.some(x => !slot(x, a) && battleValue(x, b) > 0);
      const exclusiveHard = enemies.some(e => !slot(e, b) && battleValue(a, e) > 0 && !readyAttackers.some(x => !slot(x, a) && battleValue(x, e) > 0));
      return otherCanBeatB && exclusiveHard ? score - 200 : score;
    };
    const projectedBattleDamage = (attackers: Card[], defenders: Card[], allowDirect: boolean): number => {
      if (!defenders.length) return allowDirect ? attackers.reduce((sum, c) => sum + (c.attack ?? 0), 0) : 0;
      // Main Phase comparisons run for every offered normal summon. Evaluate
      // each attack pair once, then reuse equivalent remaining boards.
      const hits = attackers.map(a => defenders.map(b => {
        const attack = a.attack ?? 0;
        const defense = !face(b) ? 1850 : (b.position ?? 1) & 12 ? b.defense ?? 0 : b.attack ?? 0;
        if (attack <= defense || battle(a, b) <= 0) return -1;
        // Sending a monster before damage calculation deals no battle damage.
        if (sarcophagusReady && horusMonsters.has(a.code) && battleValue(a, b) <= 0) return 0;
        return (b.position ?? 1) & 1 ? attack - defense : 0;
      }));
      const memo = new Map<number, number>();
      const search = (available: number, remaining: number): number => {
        if (!remaining) return allowDirect ? attackers.reduce((sum, c, i) =>
          sum + ((available & (1 << i)) ? c.attack ?? 0 : 0), 0) : 0;
        const key = (available << defenders.length) | remaining;
        const cached = memo.get(key);
        if (cached !== undefined) return cached;
        let best = 0;
        for (let i = 0; i < attackers.length; i++) if (available & (1 << i)) {
          for (let j = 0; j < defenders.length; j++) if ((remaining & (1 << j)) && hits[i][j] >= 0) {
            best = Math.max(best, hits[i][j] + search(available ^ (1 << i), remaining ^ (1 << j)));
          }
        }
        memo.set(key, best);
        return best;
      };
      return search((1 << attackers.length) - 1, (1 << defenders.length) - 1);
    };
    const battleLethal = (attackers: Card[]) => ours && state.turn > 1 && state.phase === 4 &&
      enemies.every(c => face(c) && ((c.position ?? 1) & 1 ? c.attack !== undefined : c.defense !== undefined)) &&
      attackers.reduce((sum, a) => sum + (a.attack ?? 0), 0) >= state.lp[1] && projectedBattleDamage(attackers, enemies, !this.directAttackLocked) >= state.lp[1];
    const switches = (p.choices ?? []).filter(o => o.label === '改变表示形式' && o.card && o.card.location === 4 &&
      (detail(o.card).position ?? 1) === 4 && availableAttacker(o.card));
    const potentialAttackers = [...readyAttackers, ...switches.map(o => ({ ...detail(o.card!), position: 1 }))];
    const screamReady = own.some(x => x.code === M.scream && x.location === 8 && face(x) && !((x.status ?? 0) & 1)) &&
      !used(M.scream) && field.some(isTear) && canMillThree;
    const normalSummonWorthTax = (c: Card) => {
      const tax = this.drawLocked ? 0 : this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0;
      if (!tax) return true;
      const attack = c.attack ?? (c.code === M.reinoheart ? 1500 : 0);
      if (battleLethal([...potentialAttackers, { ...c, attack, position: 1 }])) return true;
      if (c.code === M.reinoheart && !used(c.code) && !this.enemyDwellerActive && !allFusersUsed &&
          canSummon([64]) && own.some(x => x.location === 1 && fusers.has(x.code) && !fuserUsedInGy(x.code)) &&
          own.some(x => x.location === 64 && [M.kitkallos, M.rulkallos, M.stapelia, M.kaleido].includes(x.code as never))) return true;
      return !hasLiveTerminal && this.givenDraws + tax <= 2;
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
        if (['发动', '连锁发动', '特殊召唤', '通常召唤'].includes(o.label)) {
          this.materialPlan = [];
          this.summonTarget = undefined;
        }
        if (['发动', '连锁发动'].includes(o.label)) {
          const c = this.active;
          if (shufflers.has(c.code)) this.shufflePurpose = c.location === 2 ? undefined : shuffleIntent(c);
          if (c.code === NAMED_COUNTERS.called)
            this.calledInstance = calledRevivalTargetInstance(c, frame);
          if (c.code === NAMED_COUNTERS.called || c.code === NAMED_COUNTERS.crossout)
            this.announced = namedStarterProtection(c, frame, starters) ?? drawInterruptionCounterTarget(c, frame) ??
              this.calledInstance?.code ?? calledEffectTarget(c, frame);
          if (c.code === M.sp) this.spFirst = undefined;
        }
        if(o.card.code===M.ip&&['发动','连锁发动'].includes(o.label))this.ipTarget=ipPlan(this.active);
        if (o.label === '特殊召唤') {
          this.materialPlan = this.active.location === 64 && this.active.code !== M.zeus ? materialGroup(this.active) ?? [] : [];
        }
        const plan = utilityPlans(frame, utilityContext).find(x => x.card === o.card!.code && x.location === o.card!.location);
        if (plan) {
          // The local grave selector tracks the actual chain source through grave reindexing.
          this.utilityQueue = plan.selectors.filter(selector => selector !== 'utility-bystial');
          this.utilitySource = o.card.code;
        }
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        if (o.label === '攻击') this.attacker = this.active;
      }
      return emit({ value: o.value }, 'rank legal Tearlaments routes and shared responses');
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
      const enterBattle = p.opcode === 11 && p.choices?.find(o => o.label === '进入战斗阶段');
      if (enterBattle) {
        if (battleLethal(readyAttackers)) return choose(enterBattle);
        if (switches.length && battleLethal(potentialAttackers)) return choose(switches[0]);
      }
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          const c = detail({ ...o.card!, description: o.description ?? o.descriptionId ?? o.card!.description }),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) score = activation(c);
          if (o.label === '特殊召唤')
            score =
              c.location === 64
                ? rank(c)
                : windaBlocksOwnSpecial || !canSummon([horusMonsters.has(id)?16:c.location],imminentLethal&&id===M.fenrir)
                  ? -1
                  : id === M.fenrir
                    ? 352
                    : horusMonsters.has(id)
                      ? 346
                      : id === M.lubellion
                        ? 338
                        : 280;
          if (o.label === '通常召唤' && !this.normalSummons && (c.level ?? 0) <= 4 && normalSummonWorthTax(c)) {
            score =
              id === M.reinoheart ? 350 :
              id === M.diviner ? 345 :
              id === M.merrli ? 335 :
              id === M.scheiren ? 300 :
              id === M.havnis ? 260 :
              id === M.kelbek || id === M.agido || id === M.mudora || id === M.keldo ? (spare.some(x => x.level === 4) ? 250 : !field.length ? 160 : -1) :
              !field.length && !GENERIC_HANDTRAPS.has(id) && id !== M.orange && id !== M.green ? 140 : -1;
            const attack = c.attack ?? printedPositionStats[id]?.[0] ?? 0;
            const withNormal = [...potentialAttackers, { ...c, position: 1, attack }];
            if (avoidMill) {
              const enablesTrap = isTear(c) && !field.some(isTear) && (backrowNeedsTear ||
                hand.some(x => x.code === M.sulliek || x.code === M.cryme));
              score = enablesTrap ? 245 : (millers.has(id) || shufflers.has(id)) && attack >= 1000 ? 200 : -1;
            }
            if (enterBattle && attack > 0 && battleLethal(withNormal)) score = 400;
            else if (screamReady && !GENERIC_HANDTRAPS.has(id)) score = Math.max(score, 331);
            else if (enterBattle && beforeBattle && attack >= 1000 && !GENERIC_HANDTRAPS.has(id) &&
                (!avoidMill || millers.has(id) || shufflers.has(id))) {
              const gain = projectedBattleDamage(withNormal, enemies, !this.directAttackLocked) -
                projectedBattleDamage(potentialAttackers, enemies, !this.directAttackLocked);
              const beats = enemies.some(x => face(x) && battleValue(withNormal.at(-1)!, x) > 0);
              if (gain > 0 || beats) score = Math.max(score, 255 + Math.min(35, gain / 100));
            }
          }
          if (o.label === '覆盖魔法／陷阱' && ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536 ||
              [M.sulliek, M.cryme, M.superPoly, HAND_TRAPS.imperm].includes(id as never)))
            score = id === M.cryme ? 230 : id === M.metanoise ? 225 : id === M.sulliek ? 220 : id === M.superPoly ? 215 : has(id, 8) ? 15 : 40;
          if (o.label === '改变表示形式' && (!face(c) || (c.position ?? 0) !== position(c))) score = 45;
          if (o.label === '攻击') {
            score = this.combat.cancelled(c) ? -1 :
              c.direct ? this.directAttackLocked ? -1 : (c.attack ?? 0) :
              Math.max(-1, ...enemies.map(x => battle(c, x)));
          }
          return { o: { ...o, card: c }, score };
        })
        .sort((a, b) => b.score - a.score);

      if (ranked[0]?.score > 0) return choose(ranked[0].o);
      if (p.opcode === 16)
        return p.forced && ranked[0] ? choose(ranked[0].o) : emit({ value: -1 }, 'reserve optional interaction');
      const required = publicRequiredAttack(p.choices ?? [], o =>
        o.card ? Math.max(-1000, ...enemies.map(c => battle(detail(o.card!), c))) : -1000,
      );
      if (required) return choose(required);
      const next =
        p.choices?.find(o => o.label === (ours && state.turn > 1 ? '进入战斗阶段' : '结束回合')) ??
        p.choices?.find(o => o.label === '进入主要阶段 2') ?? p.choices?.find(o => o.label === '结束回合');
      if (next) return choose(next);
    }

    if (p.opcode === 12) {
      const code = p.code || p.card?.code;
      if (!code) throw new Error('SELECT_EFFECTYN is missing a card code');
      const description = p.description ?? p.card?.description ?? (code === M.perlereino ? code * 16 + 1 : undefined);
      const location = code === M.perlereino ? 8 : undefined;
      const candidates = own.filter(c => c.code === code && (location === undefined || c.location === location));
      const snapshot = candidates.find(c => p.card && slot(c, p.card)) ?? candidates[0];
      const card: Card = { ...(snapshot ?? { controller: 0, location: location ?? 0 }), ...p.card, code, description };
      return activation(card) > 0 ? choose({ value: 1, label: '发动', card }) : emit({ value: 0 }, 'decline optional effect');
    }

    if (p.opcode === 142) return emit({ value: this.announced ?? 14558127 }, 'announce card name for Crossout Designator');

    if (p.opcode === 13) {
      if (source === M.perlereino) return emit({ value: this.drawLocked ? 0 : 1 }, 'confirm Perlereino search');
      if (source === M.kitkallos) return emit({ value: 1 }, 'confirm Kitkallos branch');
      return emit({ value: 1 }, 'accept native continuation');
    }

    if (p.opcode === 14 && p.choices?.length) {
      if (source === M.tearKashtira) {
        const description = (o: Choice) => Number(o.descriptionId ?? o.card?.description ?? o.description ?? o.label);
        const ownMill = p.choices.find(o => description(o) === M.tearKashtira * 16 + 1);
        const enemyMill = p.choices.find(o => description(o) === M.tearKashtira * 16 + 2);
        if (ownMill && enemyMill) {
          const enemyBenefits = enemy.some(c => c.location === 16 && (fusers.has(c.code) || shufflers.has(c.code) || horusMonsters.has(c.code)));
          const pick = floodgate.allToBanish || opponentMillWins || !canMill(7) &&
            !enemyBenefits && enemyDeckCount > 3 ? enemyMill : ownMill;
          return emit({ value: pick.value }, 'select Tearlaments Kashtira mill player');
        }
      }
      if (source === M.hapi) {
        const toHand = p.choices.find(o => Number(o.descriptionId ?? o.card?.description ?? o.label) === M.hapi * 16 + 2);
        const toDeck = p.choices.find(o => Number(o.descriptionId ?? o.card?.description ?? o.label) === M.hapi * 16 + 3);
        const targets = resolving?.targets?.map(t => state.cards.find(c => slot(c, t))).filter(c => c !== undefined) ?? [];
        const ownResources = targets.filter(c => c.controller === 0 && !((c.type ?? 0) & 0x4802040)).length;
        const chooseHand = !this.drawLocked && ownResources === 2;
        const pick = chooseHand ? toHand ?? toDeck : toDeck ?? toHand;
        if (pick) return emit({ value: pick.value }, 'recover Hapi targets to hand or deck');
      }
      // Kitkallos: 1190 = Add to hand, 1191 = Send to GY
      if (source === M.kitkallos) {
        const sendOpt = p.choices.find(o => Number(o.descriptionId ?? o.description ?? o.label) === 1191);
        const addOpt = p.choices.find(o => Number(o.descriptionId ?? o.description ?? o.label) === 1190);
        const wantSend = !avoidMill && (this.drawLocked || this.kitTarget !== undefined && preciseKitSend(this.kitTarget));
        const pick = wantSend ? (sendOpt ?? addOpt ?? p.choices[0]) : (addOpt ?? sendOpt ?? p.choices[0]);
        return emit({ value: pick.value }, 'select Kitkallos add/send option');
      }
      return emit({ value: p.choices[0].value }, 'select offered effect branch');
    }

    if (p.opcode === 23) {
      const indices = solveSelectSum(p, c => {
        const body = detail(c);
        const reserveScheiren = this.summonTarget === M.baronne && body.code === M.scheiren && has(M.redoer, 64);
        return expend(body) - (reserveScheiren ? 500 : 0) +
          (this.materialPlan.some(x => slot(x, body)) ? 10000 : 0);
      });
      if (indices && p.cancelable) {
        const group = [...(p.mandatory ?? []), ...indices.map(i => p.cards![i])].map(detail);
        if (group.some(activeWinda) || losesLastTear(group)) return emit({ cancel: true }, 'preserve field locks');
      }
      if (indices) return emit({ indices }, 'native synchro level sum');
      if (p.cancelable) return emit({ cancel: true }, 'no legal synchro material group');
      throw new Error(`No legal SELECT_SUM group for target ${p.target}`);
    }

    if ([18, 24].includes(p.opcode)) {
      const elfPoints = (seq: number) =>
        field.some(x => x.code === M.elf && ((x.sequence === 5 && [0, 2].includes(seq)) || (x.sequence === 6 && [2, 4].includes(seq))));
      const places = (p.places ?? [])
        .map((c, i) => ({
          c,
          i,
          value:
            c.controller === 0 && c.location === 4
              ? c.sequence >= 5
                ? this.summonTarget === M.elf ? 300 + field.filter(x => bosses.has(x.code) &&
                    (c.sequence === 5 ? [0, 2] : [2, 4]).includes(x.sequence ?? -1)).length * 100 :
                  ((own.find(x => x.code === this.summonTarget)?.type ?? 0) & 0x4000000) ? 100 : -100
                : (elfPoints(c.sequence) ? 200 : 0) + ([30, 50, 29, 48, 28][c.sequence] ?? 0)
              : c.controller === 0 && c.location === 8 && this.impermColumns.has(c.sequence) ? -1000 : 0,
        }))
        .sort((a, b) => b.value - a.value);
      return emit({ indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) }, 'select monster zone');
    }

    if (p.opcode === 19) {
      const code = p.code || p.card?.code || this.summonTarget || 0;
      const instance = p.card?.code === code ? p.card : { code, controller: 0, location: 4 };
      const attack = position(instance) === 1;
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }

    if (p.opcode === 21) {
      // Chain blocking: put highest-value monster triggers (Kitkallos/fusers/millers/Diviner) as CL1/CL2 and shield with Spell/Trap/Shaddoll at the end of the chain
      const chainOrderScore = (c: Card) => {
        const id = c.code;
        if (id === M.kitkallos) return 500;
        if (fusers.has(id)) return 450;
        if (millers.has(id)) return 420;
        if (id === M.diviner || id === M.reinoheart || id === M.eva) return 380;
        if (id === M.kaleido || id === M.rulkallos) return 300;
        if (id === M.scream || id === M.sulliek || id === M.perlereino) return 100;
        if (shaddolls.has(id)) return 150;
        return 200;
      };
      const ordered = (p.cards ?? [])
        .map((c, i) => ({ i, v: chainOrderScore(detail(c)) }))
        .sort((a, b) => b.v - a.v)
        .map(x => x.i);
      return emit({ indices: ordered }, 'chain-block high-value Tearlaments triggers');
    }
    if (p.opcode === 25) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order cards');
    if (p.opcode === 26 && !p.cards?.length && p.selected?.length && !p.finishable && !p.cancelable)
      return emit({ indices: [0] }, 'undo the only available material selection');
    if (p.opcode === 26 && p.finishable && !(source===M.redoer&&this.hint===519))
      return emit({ cancel:true }, 'finish native materials');

    if (p.opcode === 15 && (this.hint === 549 || Number(p.hint) === 549) && this.attacker &&
        p.cards?.every((c): c is Card & { sequence: number } => c.sequence !== undefined) &&
        isBattleAttackTargetPrompt(ours, !!(state.phase & 0xf8), chain.length, p.min ?? 0, p.max ?? 0, p.cards)) {
      const attacker = this.attacker;
      this.attacker = undefined;
      const targets = p.cards.map((c, i) => ({ i, value: battle(attacker, detail(c)) })).sort((a, b) => b.value - a.value);
      if (targets[0].value <= 0 && p.cancelable && this.combat.cancel(attacker)) {
        return emit({ cancel: true }, 'avoid retrying a restricted attack');
      }
      return emit({ indices: [targets[0].i] }, 'select a native battle target');
    }
    if (p.opcode === 20) {
      const offers = (p.cards ?? []).map((c, index) => ({ ...detail(c), index }));
      const safe = offers.filter(c => c.controller !== 0 || c.code !== M.winda);
      const tribute = (group: typeof offers) => solveWeightedTribute(group, p.min ?? 1, p.max, expend)
        ?.map(i => group[i].index);
      const preferred = tribute(safe);
      if (!preferred && p.cancelable) return emit({ cancel: true }, 'preserve Winda');
      const indices = preferred ?? tribute(offers);
      if (!indices) throw new Error('Tearlaments: no legal SELECT_TRIBUTE group');
      return emit({ indices }, 'select native tribute value within card count');
    }
    if (p.cards?.length && [15, 26].includes(p.opcode)) {
      if (graveFusion || source === M.poly && (!resolving || resolving.owner === 0)) {
        const offered = p.cards.map(detail);
        const selected = (p.selected ?? []).map(detail);
        // A MOVE may have invalidated the tracked address. Keep the mandatory
        // name for recipe checks without claiming a different physical copy.
        const fixed = !graveFusion ? undefined : fusionSource ? detail({ ...fusionSource, code: source! }) :
          selected.find(c => c.controller === 0 && c.location === 16 && c.code === source) ??
          { controller: 0, location: 16, sequence: -1, code: source! };
        const targets = offered.filter(c => c.location === 64);
        if (targets.length) {
          const ids = targets.map(c => c.code);
          const plan = fusionPlan(ids, fixed);
          if (!plan && p.cancelable) return emit({ cancel: true }, 'no safe fusion group');
          // A sparse snapshot may omit a legal partner. Prefer an unmodeled
          // native offer to a recipe known to consume the last Kit or a CL1 source.
          const target = plan?.target ?? ids.map(id => ({
            id, value: fusionPlan([id], fixed, undefined, [], true)?.value ?? fusionPriority(id) - 5000,
          })).sort((a, b) => b.value - a.value)[0].id;
          this.fusionTarget = this.summonTarget = target;
          return emit({ indices: [offered.findIndex(c => c.code === target)] },
            plan ? 'choose fusion with reserved materials' : 'minimize forced fusion loss');
        }
        const target = this.fusionTarget ?? p.code;
        const plan = target === undefined ? undefined : fusionPlan([target], fixed, offered, selected);
        // SELECT_UNSELECT_CARD toggles exactly one index even when min is
        // the size of the finished group. Native offers are already legal.
        const count = p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1);
        // Prefer fresh materials, but keep every native index for a mandatory group.
        const ranked = offered.map((c, i) => ({ i, selected: selected.some(y => slot(c, y)), blocked: fusionBlocked(c),
          value: fusionMaterialValue(c, source === M.poly) + (plan?.cards.some(x => slot(x, c)) ? 5000 : 0) +
            (fixed && slot(c, fixed) ? 10000 : 0) }))
          .sort((a, b) => Number(a.selected) - Number(b.selected) || Number(a.blocked) - Number(b.blocked) || b.value - a.value);
        const needsReserve = ranked.length < count || ranked.slice(0, count).some(x => x.blocked || x.selected);
        if (needsReserve && p.cancelable) return emit({ cancel: true }, 'preserve pending fusion sources');
        return emit({ indices: ranked.slice(0, count).map(x => x.i) },
          needsReserve ? 'minimize forced fusion loss' : 'select reserved fusion materials');
      }
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if (loc === 4 && (this.summonTarget === M.zeus || p.code === M.zeus) &&
            (p.opcode === 26 || this.hint === 513 || p.code === M.zeus)) return zeusMaterial(c);
        const summon = selectingIP ? this.summonTarget : p.code ?? this.summonTarget;
        if (loc === 4 && summon !== undefined && (source === summon || selectingIP || this.hint === 533 || this.hint === 513) &&
            this.materialPlan.some(x => slot(x, c))) return 10000 + materialValue(summon, c);
        if (loc === 4 && (this.hint === 513 || source === summon && sourceLocation === 64 || p.code === summon) &&
            (summon === M.redoer || summon === M.dweller)) {
          return materialValue(summon, c);
        }
        if (loc === 4 && summon === M.baronne && source === summon && sourceLocation === 64)
          return id === M.diviner && c.level === 6 ? 4500 : expend(c);
        if (source === NAMED_COUNTERS.called) {
          if (c.controller !== 1 || c.location !== 16) return -5000;
          const instance = this.calledInstance ?? calledRevivalTargetInstance({ code: source, controller: 0, location: 8 },
            { cards: frame.cards, chains: chain.filter(e => e !== resolving && e.card !== NAMED_COUNTERS.called) });
          return instance ? id === instance.code && slot(instance, c) ? 5000 : -5000 :
            id === this.announced ? 1000 : graveInterruptionTargetValue(c, frame);
        }
        if (source === DD_CROW) return graveInterruptionTargetValue(c, frame);

        const spellcaster = spellcasterLinkSelection(c, source, this.hint, frame);
        if (spellcaster !== undefined) return spellcaster;

        // Shufflers (Mudora / Keldo) target selection
        if (source !== undefined && shufflers.has(source)) {
          if (loc === 1) {
            if (id === M.kelbek && !has(M.kelbek, 2) && !used(M.kelbek, 0) && !used(M.kelbek, 1)) return 2700;
            if (id === M.agido && !has(M.agido, 2) && !used(M.agido, 1)) return 2450;
            if (id === M.kelbek && !has(M.kelbek, 2)) return 2300;
            if (id === M.mudora && !has(M.mudora, 2) && !has(M.mudora, 16)) return 2150;
            if (id === M.agido && !has(M.agido, 2)) return 2000;
            return ownSearchValue(c);
          }
          if (loc === 2) return ownDiscardValue(c);
          if (loc === 16) {
            // Activation pays the shuffler first, which may reindex every
            // grave address. Re-score the offered instances for the same goal.
            const intent = this.shufflePurpose ?? (ownDeckCount <= 5 &&
              !chain.some(e => e.owner === 1 && !e.disabled && !e.resolved) ? 'preventDeckout' : 'interrupt');
            return shuffleValue(c, intent);
          }
          return -500;
        }

        // Ariel banish selection
        if (source === M.ariel) {
          if (c.controller === 1 && loc === 16) return enemyGraveThreat(c);
          return -2000;
        }

        // Kitkallos selections
        if (source === M.kitkallos) {
          if (loc === 1) return ownSearchValue(c);
          if (loc === 4) return id === M.kitkallos ? 3000 : expend(c);
          if (loc === 2 || loc === 16) {
            const trigger = id === M.merrli && merrliReady ? 3000 : id === M.reinoheart && !used(id) ? 2800 :
              id === M.tearKashtira && !this.used.has(`${id}:0:4`) ? 2650 : 1200;
            return trigger + (loc === 16 ? 100 : 0);
          }
        }

        // Perlereino / N'tss / Baronne / Kaleido / Shaddoll Dragon removal
        if (source === M.perlereino) return loc === 1 ? ownSearchValue(c) : perlereinoPop(c);
        if (source === M.baronne && sourceEffect === 2) return baronneRevival(c);
        if (source === M.ntss || source === M.baronne || source === M.dragon) return remove(c);
        if (source === M.kaleido && loc === 1 && c.controller === 0) return ownMillSendValue(c);
        if (source === M.kaleido) return c.controller === 1 && [4, 8].includes(loc) ? publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'return' }) : -3000;

        // Sulliek / Stapelia / Rulkallos
        if (source === M.rulkallos) return rulkallosSendValue(c);
        if (source === HAND_TRAPS.imperm) return publicChainNegationTargetValue(c, frame);
        if (source === M.sulliek) {
          if (loc === 1 && c.controller === 0) return ownSearchValue(c);
          if (loc !== 4) return -3000;
          return c.controller === 1 ? publicChainNegationTargetValue(c, frame) : sulliekCost(c);
        }
        if (source === M.stapelia) return c.controller === 1 ? publicChainNegationTargetValue(c, frame) : -3000;

        // Dweller detach: prefer Mudora/Keldo into GY for instant shuffler disruption!
        if (source === M.dweller) return this.knownWater.has(id) || c.attribute === 2 ? -500 :
          shufflers.has(id) ? 3000 : id === M.eva ? 2500 : millers.has(id) ? 2000 : 1000;

        // No-Banlist spell selections
        if (source === M.painfulChoice) {
          // Pick 5 DISTINCT cards that all explode when sent to GY (Agido, Kelbek, Merrli, Scheiren, Havnis)
          const firstIdx = (p.cards ?? []).findIndex(x => detail(x).code === id);
          const dupPenalty = firstIdx !== -1 && p.cards?.[firstIdx] !== raw ? -2500 : 0;
          if (allFusersUsed) return (id === M.diviner && has(M.elf, 4) ? 2350 : ownMillSendValue(c)) + dupPenalty;
          if (millers.has(id) && !used(id, 0) && !used(id, 1)) return 3200 + dupPenalty;
          if (fusers.has(id) && !fuserUsedInGy(id)) return 3100 + dupPenalty;
          if (id === M.tearKashtira) return 2900 + dupPenalty;
          if (shufflers.has(id)) return 2700 + dupPenalty;
          if (id === M.sulliek || id === M.scream || id === M.trivikarma) return 2500 + dupPenalty;
          if (id === M.beast || id === M.reinoheart) return 2300 + dupPenalty;
          return 1000 + dupPenalty;
        }
        if (source === M.gracefulCharity) return ownDiscardValue(c);
        if (source === M.instantFusion) return id === M.kitkallos ? 4000 : id === M.winda ? 2000 : 1500;

        // Modern engine selections
        if (source === M.kingsSarc) {
          if(sourceEffect===1)return c.controller===1?sendBattleTarget(c):-1000;
          if (loc === 2) return ownDiscardValue(c);
          if (loc === 1) return id === M.hapi ? 2800 : id === M.duamutef ? 2600 : id === M.imsety ? 2500 : id === M.qebehsenuef ? 2400 : 1000;
        }
        if (source === M.imsety) return sourceEffect === 1 ? c.controller === 1 ? sendBattleTarget(c) : -1000 :
          loc === 2 ? ownDiscardValue(c) : ownSearchValue(c);
        if (source === M.hapi) return hapiRecovery(c);
        if (source === M.foolish || source === M.foolishGoods || source === M.sprind || source === M.squamata) return ownMillSendValue(c);
        if (source === M.trivikarma) return ownSearchValue(c);
        if (source === M.fenrir) {
          if (loc === 1) return id === M.tearKashtira ? 3000 : 2000;
          return c.controller === 1 ? publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'banish' }) : -3000;
        }
        if (source === M.tearKashtira) {
          if (chain.some(e => e.owner === 0 && isPendingGraveSource(e, c))) return -5000;
          if (id === M.kitkallos && has(M.rulkallos, 64) || id === M.merrli && kitReady && merrliReady) return -3500;
          if (fusers.has(id) && !fuserUsedInGy(id)) return -2000;
          return loc === 16 ? 2500 : 1000 - ownSearchValue(c) / 10;
        }
        if (source === M.cryme || source === M.grapha) return loc === 2 ? ownDiscardValue(c) : 2000;
        if (source === M.metanoise) {
          if (c.controller === 1) return publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy' });
          if (loc === 1) return ownMillSendValue(c);
          return ownSearchValue(c);
        }
        if (source === M.snow) {
          if (c.controller === 1 && loc === 4) return publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy' });
          // Banish 7 cost: prefer GY trash, avoid banishing unused fusers/shufflers/hand cards
          const baseLoc = loc === 16 ? 2000 : loc === 2 ? 200 : -2000;
          if (shufflers.has(id) || (fusers.has(id) && !fuserUsedInGy(id))) return baseLoc - 1500;
          return baseLoc;
        }
        if (source === M.sp) return sourceEffect === 1 ? spTemporaryValue(c, this.spFirst) : spPermanentValue(c);
        if (source === M.superPoly) {
          if (loc === 2) return ownDiscardValue(c);
          if (loc === 64) return superPolyPlans().find(x=>x.target===id)?.value??-5000;
          const selected=p.selected??[];
          const plan=superPolyPlans([...(p.cards??[]).map(detail),...selected.map(detail)]).find(x=>
            (this.superPolyTarget===undefined||x.target===this.superPolyTarget)&&selected.every(y=>x.cards.some(z=>slot(y,z))));
          return (plan?.cards.some(x=>slot(x,c))?5000:0)+(c.controller===1?4000+sendBattleTarget(c):bosses.has(id)?-5000:sulliekCost(c));
        }
        if (source !== undefined && (bystials.has(source) || source === M.lubellion || source === M.regained)) {
          if (loc === 16 && c.controller === 1) return enemyGraveThreat(c) + 2000;
          if (loc === 16 && c.controller === 0) return shufflers.has(id) || (fusers.has(id) && !fuserUsedInGy(id)) ? -2000 : 800;
          if (loc === 1) return id === M.magnamhut ? 2800 : id === M.druiswurm ? 2600 : id === M.saronir ? 2400 : id === M.lubellion ? 2500 : 1500;
        }
        if (source === M.redoer) {
          if(this.hint===519) {
            const kind=overlayType(id,c.type);
            if(p.selected?.some(x=>overlayType(x.code,x.type)===kind))return -1000;
            const body=field.find(x=>x.code===M.redoer&&x.sequence===(resolving?.sequence??this.active?.sequence))??field.find(x=>x.code===M.redoer);
            return body?redoerMaterialValue(id,kind,body):0;
          }
          return c.controller===1?publicFieldRemovalValue(c,this.enemyUsed,{...frame,mode:'return'}):-1000;
        }
        if (source === M.zombieVampire) return (c.controller === 0 ? 1500 : 1000) + (tearMonsters.has(id) ? 1500 : (c.attack ?? 0) / 5);

        // Diviner / Reinoheart / Scheiren / Orange / Green / Eva / Elf
        if (source === M.diviner) {
          if (millers.has(id) && !used(id, 1) && !allFusersUsed && !this.enemyDwellerActive &&
              !(graveMatchup && terminal && !this.ownDwellerActive)) return 3000;
          if (shufflers.has(id) && !liveShufflers.has(id)) return 2650;
          return ownMillSendValue(c);
        }
        if (source === M.reinoheart) return loc === 1 ? ownMillSendValue(c) : ownDiscardValue(c);
        if (source === M.scheiren || source === M.orange || source === M.green) return ownDiscardValue(c);
        if (source === M.eva) return loc === 1 ? ownSearchValue(c) : (id === M.eva ? -1000 : 1000);
        if (source === M.elf) return elfValue(c);
        if (selectingIP && loc === 64) {
          const plan = ipPlan({sequence:resolving?.sequence??this.active?.sequence}, p.cards) ?? this.ipTarget;
          return id===plan?5000:-1000;
        }

        if (c.controller === 1) return remove(c);
        if (loc === 1) return ownSearchValue(c);
        if (loc === 64) return rank(c);
        if (loc === 2) return ownDiscardValue(c);
        if (loc === 4 || loc === 8) return expend(c);
        return 0;
      };

      const ranked = p.cards.map((c, i) => ({ c, i, v: value(c) })).sort((a, b) => b.v - a.v);
      if (source !== undefined && shufflers.has(source) && ranked[0].c.location === 16 &&
          ranked[0].v <= 0 && p.cancelable) return emit({ cancel: true }, 'no beneficial shuffle target');
      if (source === M.perlereino && p.cancelable && ranked[0].v <= 0 && p.cards.every(c => [4, 8].includes(c.location)))
        return emit({ cancel: true }, 'decline an unproductive Perlereino target');
      if (source === M.sp && sourceEffect === 1 && !this.spFirst) this.spFirst = ranked[0]?.c;
      if (selectingIP && ranked[0]?.c.location === 64){
        this.summonTarget=ranked[0].c.code;
        this.materialPlan=linkPlan(this.summonTarget,{sequence:resolving?.sequence??this.active?.sequence})??[];
      }
      if(source===M.superPoly&&ranked[0]?.c.location===64)this.superPolyTarget=ranked[0].c.code;
      if(source===M.redoer&&this.hint===519){
        const kinds=new Set<number>();
        const valuable=ranked.filter(({c,v})=>{
          const kind=overlayType(c.code,c.type);
          if(v<=0||kinds.has(kind))return false;
          kinds.add(kind);
          return true;
        });
        if(p.opcode===26&&p.finishable&&!valuable.length)return emit({cancel:true},'finish distinct Redoer detach group');
        const take=p.opcode===26?1:Math.max(p.min??1,Math.min(p.max??1,valuable.length));
        return emit({indices:(valuable.length>=take?valuable:ranked).slice(0,take).map(x=>x.i)},'detach only useful Redoer material types');
      }
      if (this.hint === 509 && ranked[0]) this.summonTarget = ranked[0].c.code;
      if (source === M.kitkallos && ranked[0]?.c.location === 1) this.kitTarget = ranked[0].c.code;
      const count =
        p.opcode === 26
          ? 1
          : source !== undefined && (shufflers.has(source) || source === M.ariel || source === M.eva)
            ? Math.max(p.min ?? 1, Math.min(p.max ?? 1, ranked.filter(x => x.v > 0).length))
            : Math.max(1, p.min ?? 1);
      return emit({ indices: ranked.slice(0, count).map(x => x.i) }, 'select Tearlaments targets and materials');
    }

    return;
  }
}
