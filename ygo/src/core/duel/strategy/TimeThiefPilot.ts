import { zeusBase, zeusGain, zeusMaterial, zeusWipe } from './SharedZeusPolicy.ts';
import { hasLinkSummonZone, planLinkMaterials, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import cardCatalog from '../../../../assets/deck-editor/cards.json' with { type: 'json' };
import prereleaseCatalog from '../../../../assets/prerelease/cards.json' with { type: 'json' };
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicEffectRevivesFromGrave, publicEffectSummonsSource, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue, publicChainNegationTargetValue,
  publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, drawHandTrapScore,
  expandFieldFirstSelection, graveInterruptionTargetValue, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import { GENERIC_HANDTRAPS, guardNormalSummon, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { sourceFieldSendable, sourceSelectionMax, sourceSelectionSum } from '../SourceSelection.ts';
import type { NativePrompt } from '../NativeDuelClient';

export const TIMETHIEF = {
  // Original AI_Timethief main deck
  regulator: 19891131,      // 时间潜行者规范针表犬
  winder: 56308388,         // 时间潜行者·表冠操作员
  bezelShip: 82496097,      // 时间潜行者表圈潜艇
  chronocorder: 74578720,   // 时间潜行者考勤机蝶
  photonThrasher: 65367484, // 光子斩击者
  trickClown: 67696066,     // 魔术师戏法小丑
  raiOh: 71564252,          // 雷王
  ash: 14558127,            // 灰流丽
  maxx: 23434538,           // 增殖的G
  raigeki: 12580477,        // 雷击
  duster: 18144506,         // 羽毛扫
  desires: 35261759,        // 强欲而贪欲之壶
  extravagance: 49238328,   // 强欲而金满之壶
  foolish: 81439173,        // 愚蠢的埋葬
  startup: 10877309,        // 时间潜行者启动
  hack: 81670445,           // 时间潜行者停秒
  flyback: 18678554,        // 时间潜行者飞返
  shadeBrigandine: 98827725,// 幻影骑士团 阴暗布面甲
  crackdown: 36975314,      // 大逮捕
  solemnStrike: 40605147,   // 神之通告
  solemnJudgment: 41420027, // 神之宣告
  retrograde: 76587747,     // 时间潜行者逆跳
  solemnWarning: 84749824,  // 神之警告
  // Original AI_Timethief extra deck
  redoer: 55285840,         // 时间潜行者·表盘修复师
  perpetua: 59208943,       // 时间潜行者·恒动上链员
  utopia: 84013237,         // No.39 希望皇 霍普
  utopiaOne: 86532744,      // 闪光No.39 希望皇 霍普一
  utopiaLightning: 56832966,// SNo.39 希望皇 霍普·电光皇
  darkRebellion: 16195942,  // 暗叛逆超量龙
  exciton: 46772449,        // 励辉士 入魔蝇王
  cowboy: 12014404,         // 我我我枪手
  crazyBox: 42421606,       // No.85 疯狂箱
  // Modern TimeThief & R4 / Phantom Knights / Generic support
  adjuster: 64730881,       // 时间潜行者·腕表调校员
  tempwhaler: 52083044,     // 时间潜行者摆轮救生艇
  powerReserve: 42620460,   // 时间潜行者动力储存
  doubleBarrel: 91135480,   // 时间潜行者·双条盒驱动员
  parallelExceed: 71278040, // 并行超越龙
  zephyros: 14785765,       // 黑羽-精锐之泽费洛斯
  raiderWing: 52159691,     // 袭击队飞翼
  silentBoots: 36426778,    // 幻影骑士团 无声靴
  ancientCloak: 90432163,   // 幻影骑士团 古旧披风
  tornScales: 25538345,     // 幻影骑士团 破洞鳞甲
  fogBlade: 25542642,       // 幻影雾剑
  cherubini: 58699500,      // 彼岸的黑天使 基路伯
  bardiche: 26692769,       // 幻影骑士团 锈蚀月刃斧
  forceStrix: 73347079,     // 急袭猛禽-武力林鸮
  zeus: 90448279,           // 天霆号 阿宙斯
  baguoska: 90590303,       // No.41 泥睡魔兽 睡梦貘
  dweller: 21044178,        // 深渊潜伏者
  tornadoDragon: 6983839,   // 龙卷龙
  dugares: 48739166,        // No.60 刻不知之杜加雷斯
  ipMasquerena: 65741786,   // I:P伪装舞会莱娜
  spLittleKnight: 29301450, // S:P小夜
  accesscode: 86066372,     // 访问码语者
  utopicFuture: 65305468,   // FNo.0 未来皇 霍普
  utopicDraco: 26973555,    // FNo.0 未来龙皇 霍普
  veiler: 97268402,         // 效果遮蒙者
  imperm: 10045474,         // 无限泡影
  called: 24224830,         // 墓穴的指名者
  crossout: 65681983,       // 抹杀之指名者
  droplet: 24299458,        // 禁忌的一滴
  lightningStorm: 14532163, // 闪电风暴
  rota: 32807846,           // 增援
  monsterReborn: 83764718,  // 死者苏生
  nibiru: 27204311,         // 原始生命态 尼比鲁
} as const;

const C = TIMETHIEF;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MONSTER = 0x1, SPELL = 0x2, TRAP = 0x4, EXTRA_TYPES = 0x40 | 0x2000 | 0x800000 | 0x4000000;
const XYZ = 0x800000, LINK = 0x4000000;
const STANDBY = 2, MAIN1 = 4, BATTLE_START = 8, BATTLE_STEP = 16, DAMAGE = 32, DAMAGE_CAL = 64, BATTLE = 128, MAIN2 = 256, END = 512;

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, xyz: 513, faceup: 514, equip: 518, control: 520, toField: 527, attack: 549,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

const TIMETHIEF_MONSTERS = new Set<number>([
  C.regulator, C.winder, C.bezelShip, C.chronocorder, C.adjuster, C.tempwhaler,
]);
const TIMETHIEF_XYZ = new Set<number>([C.redoer, C.perpetua, C.doubleBarrel]);
const reserveMachines = new Set<number>([C.regulator, C.bezelShip, C.chronocorder, C.tempwhaler]);
const TIMETHIEF_CARDS = new Set<number>([
  C.regulator, C.winder, C.bezelShip, C.chronocorder, C.adjuster, C.tempwhaler,
  C.startup, C.hack, C.flyback, C.retrograde, C.powerReserve,
  C.redoer, C.perpetua, C.doubleBarrel,
]);
const phantomKnights = new Set<number>([C.tornScales, C.silentBoots, C.ancientCloak]);
const HANDTRAPS = GENERIC_HANDTRAPS;
const SET_TRAPS = new Set<number>([
  C.shadeBrigandine, C.retrograde, C.flyback, C.powerReserve, C.crackdown,
  C.solemnStrike, C.solemnJudgment, C.solemnWarning, C.imperm, C.fogBlade, C.called, C.crossout, C.droplet,
]);
const COUNTER_TRAPS = new Set<number>([C.retrograde, C.solemnStrike, C.solemnJudgment, C.solemnWarning]);
const PRINTED_SPELLS = new Set<number>([
  C.raigeki, C.duster, C.desires, C.extravagance, C.foolish, C.startup, C.hack, C.called, C.crossout,
  C.droplet, C.lightningStorm, C.rota, C.monsterReborn,
]);
const PRINTED_TRAPS = new Set<number>([...SET_TRAPS].filter(code => !PRINTED_SPELLS.has(code)));
const PRINTED_MONSTERS = new Set<number>(Object.values(C).filter(code => !PRINTED_SPELLS.has(code) && !PRINTED_TRAPS.has(code)));
let printedTypes: Map<number, number> | undefined;
export const localCardCatalog = () => [...prereleaseCatalog.cards, ...cardCatalog];
function printedType(code: number): number | undefined {
  printedTypes ??= new Map(localCardCatalog().map(card => [artworkCode(card.id), card.type]));
  return printedTypes.get(code);
}

type Card = PublicCard & {
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  link?: number; linkMarker?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; setcode?: number | string; counters?: Record<string, number>;
  overlaySequence?: number; equippedTo?: PublicTarget;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; code?: number; card?: Card;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; timing?: number[]; min?: number; max?: number; count?: number; counterType?: number;
  mode?: number; target?: number; forced?: boolean; finishable?: boolean; cancelable?: boolean;
  filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  fault?: string | null; counts?: Record<string, number>[];
};
type Message = { opcode?: number; raw?: string; [key: string]: unknown };
type ChainEntry = PublicEffect & {
  index: number;
  player: number;
  code: number;
  negated?: boolean;
  intent?: SelectionIntent;
};
type Decision = {
  program: 'timethief';
  reason: string;
  answer: Record<string, unknown>;
};

const address = (target: { controller?: number; location?: number; sequence?: number }) =>
  `${target.controller}:${target.location}:${target.sequence}`;
const sameSlot = (a: { controller?: number; location?: number; sequence?: number },
  b: { controller?: number; location?: number; sequence?: number }) => address(a) === address(b);
type DetachIntent = { monster: boolean; spell: boolean; trap: boolean };
type AttachPlan = { host: Card; card: Card; value: number };
type SelectionIntent = {
  detach?: DetachIntent;
  attach?: AttachPlan;
  called?: { code: number; target?: PublicTarget };
  linkMaterials?: Card[];
};

class Memory {
  turn = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  lastActionLoc = 0;
  lastActionSeq = -1;
  chosenAttacker?: Card;
  detach?: DetachIntent;
  attach?: AttachPlan;
  called?: { code: number; target?: PublicTarget };
  spFirst?: Card;
  linkMaterials?: Card[];
  readonly attacks = new Set<string>();
  readonly drawTaxes = new Set<number>();
  readonly origins = new Map<string, number>();
  readonly equips = new Map<string, PublicTarget>();
  readonly setBackrow = new Set<string>();
  readonly impermColumns = new Set<number>();
  readonly foreignMaterials = new Set<string>();
  readonly hackAttackers = new Set<string>();
  readonly pendingOrigins: (number | undefined)[] = [];
  readonly specialMonsters = new Set<string>();
  taxDraws = 0;
  drawLocked = false;
  ownTax = false;
  directAttackLock = false;
  opponentDamageLocked = false;
  selectionHint = 0;
  resolving?: number;

  summonTax(sources: readonly (number | undefined)[], normal = false) {
    if (this.drawLocked) return 0;
    return Number(!normal && this.drawTaxes.has(C.maxx)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.purulia) && sources.includes(HAND)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.fuwalos) && sources.some(loc => loc === DECK || loc === EXTRA)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.nyalus) && sources.some(loc => loc === GY || loc === BANISHED));
  }
  observedTypes = new Map<number, number>();
  usedExtravaganceTurn = 0;
  usedDesiresTurn = 0;
  usedRegulatorTurn = 0;
  usedWinderSearchTurn = 0;
  usedRedoerEffectTurn = 0;
  usedPerpetuaAttachTurn = 0;
  usedDoubleBarrelTurn = 0;
  usedShadeTurn = 0;
  usedStartupTurn = 0;
  usedFlybackTurn = 0;
  chain: ChainEntry[] = [];
  lastChainLength = 0;
  summoningCodes: number[] = [];
  attackingCard: { controller: number; sequence: number; code: number; attack: number } | null = null;
  attackTarget: { controller: number; sequence: number; code: number } | null = null;
  namedNegations = new PublicNamedNegation();
  confirmedSelections = new PublicConfirmedSelection();
  processedMessages = 0;
  retryGuard = new Map<string, number>();

  resetTurn(turn: number) {
    if (this.turn !== turn) {
      this.turn = turn;
      this.chain = [];
      this.lastActionCode = this.lastActionDesc = this.lastActionLoc = 0;
      this.lastActionSeq = -1;
      this.chosenAttacker = this.detach = this.attach = this.called = this.spFirst = this.linkMaterials = undefined;
      this.drawTaxes.clear();
      this.impermColumns.clear();
      this.attacks.clear();
      this.hackAttackers.clear();
      this.pendingOrigins.length = 0;
      this.taxDraws = 0;
      this.directAttackLock = this.drawLocked = this.ownTax = false;
      this.opponentDamageLocked = false;
      this.selectionHint = 0;
      this.resolving = undefined;
      this.summoningCodes = [];
      this.attackingCard = null;
      this.attackTarget = null;
      this.retryGuard.clear();
    }
  }
}

function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24)) >>> 0;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '0' + hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  return out;
}

function cardKey(c?: { controller?: number; location?: number; sequence?: number; code?: number } | null): string {
  if (!c) return '';
  return `${c.controller ?? -1}:${c.location ?? 0}:${c.sequence ?? -1}:${c.code ?? 0}`;
}

function isFaceUp(c?: Card | null): boolean {
  if (!c) return false;
  return ((c.position ?? 0) & 0x5) !== 0;
}

function isMonster(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & MONSTER) !== 0;
}

function isSpell(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & SPELL) !== 0;
}

function isTrap(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & TRAP) !== 0;
}

function isXyz(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & XYZ) !== 0;
}

function isLink(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & LINK) !== 0;
}

function isBattlePhase(phase: number): boolean {
  return phase === BATTLE_START || phase === BATTLE_STEP || phase === DAMAGE || phase === DAMAGE_CAL || phase === BATTLE;
}

function effectiveAtk(c?: Card | null): number {
  if (!c) return 0;
  return Math.max(0, c.attack ?? c.baseAttack ?? 0);
}

function effectiveDef(c?: Card | null): number {
  if (!c) return 0;
  return Math.max(0, c.defense ?? 0);
}

function battleStat(c?: Card | null): number {
  if (!c) return 0;
  if (!isFaceUp(c)) return 1500;
  return ((c.position ?? 1) & 0x3) !== 0 ? effectiveAtk(c) : effectiveDef(c);
}

function descIndex(code: number, desc?: number): number {
  if (!desc || desc < 16) return desc ?? 0;
  const base = code * 16;
  if (desc >= base && desc < base + 16) return desc - base;
  return desc;
}

type SumPrompt<T> = {
  opcode: number; cards?: T[]; mandatory?: T[]; target?: number; mode?: number; min?: number; max?: number;
};

/** The core allows either parameter value per card, including mandatory materials. */
export function selectNativeSum<T extends { parameter?: number }>(
  prompt: SumPrompt<T>, score: (card: T) => number, sourceColumns = false,
): number[] | undefined {
  const { cards = [], mandatory = [], target, mode = 0 } = prompt;
  if (target === undefined || !Number.isInteger(target) || target < 0 || (mode !== 0 && mode !== 1))
    throw new Error('Invalid SELECT_SUM mode or target');

  const weights = (card: T) => {
    if (!Number.isInteger(card.parameter)) throw new Error('Missing SELECT_SUM parameter');
    return sourceSelectionSum({ cards: [card] } as unknown as NativePrompt, [0]);
  };
  const candidates = cards.map((card, index) => ({ index, weights: weights(card), score: score(card) }));
  const min = mode ? 0 : prompt.min ?? 0;
  const max = mode ? cards.length : Math.min(cards.length, sourceSelectionMax(prompt as NativePrompt) ?? cards.length);
  type Totals = { exact: Set<number>; low: number; high: number; smallest: number };
  const add = (totals: Totals, pair: [number, number]): Totals => {
    if (!mode && sourceColumns) return { ...totals, low: totals.low + pair[0], high: totals.high + pair[1] };
    if (mode === 0) {
      const exact = new Set<number>();
      for (const sum of totals.exact)
        for (const weight of pair)
          if (sum + weight <= target) exact.add(sum + weight);
      return { ...totals, exact };
    }
    const low = Math.min(...pair);
    return { ...totals, low: totals.low + low, high: totals.high + Math.max(...pair), smallest: Math.min(totals.smallest, low) };
  };
  const initial = mandatory.map(weights).reduce(add, { exact: new Set([0]), low: 0, high: 0, smallest: Infinity });
  const covered = (totals: Totals) => mode ? totals.high >= target && totals.low - totals.smallest < target :
    sourceColumns ? totals.low === target || totals.high === target : totals.exact.has(target);
  if (mandatory.length && covered(initial)) return [];

  const picked: number[] = [];
  let best: { indices: number[]; score: number } | undefined;
  const visited = new Map<string, number>();
  const walk = (start: number, totals: Totals, value: number) => {
    if (mode ? totals.low - totals.smallest >= target :
      sourceColumns ? totals.low > target && totals.high > target : !totals.exact.size) return;
    if (picked.length >= Math.max(1, min) && covered(totals)) {
      if (!best || picked.length < best.indices.length || (picked.length === best.indices.length && value > best.score))
        best = { indices: [...picked], score: value };
      return;
    }
    if (picked.length >= (best?.indices.length ?? max) || picked.length + candidates.length - start < min) return;
    const sums = mode || sourceColumns ? [totals.low, totals.high, totals.smallest] : [...totals.exact].sort((a, b) => a - b);
    const key = `${start}:${picked.length}:${sums.join(',')}`;
    if ((visited.get(key) ?? -Infinity) >= value) return;
    visited.set(key, value);
    for (let i = start; i < candidates.length; i++) {
      const candidate = candidates[i]!;
      picked.push(candidate.index);
      walk(i + 1, add(totals, candidate.weights), value + candidate.score);
      picked.pop();
    }
  };
  walk(0, initial, 0);
  return best?.indices;
}

export function selectNativeTributes<T extends { tribute?: number }>(
  prompt: { opcode: number; cards?: T[]; min?: number; max?: number }, score: (card: T) => number,
): number[] | undefined {
  const cards = prompt.cards ?? [];
  const max = Math.min(prompt.max ?? cards.length, cards.length);
  const ordered = cards.map((card, index) => ({ index, score: score(card) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  let best: { indices: number[]; score: number } | undefined;
  const walk = (start: number, picked: number[], value: number) => {
    if (sourceFieldSendable(prompt as NativePrompt, picked)) {
      if (!best || picked.length < best.indices.length || (picked.length === best.indices.length && value > best.score))
        best = { indices: picked, score: value };
      return;
    }
    if (picked.length >= (best?.indices.length ?? max)) return;
    for (let i = start; i < ordered.length; i++) {
      const item = ordered[i];
      walk(i + 1, [...picked, item.index], value + item.score);
    }
  };
  walk(0, [], 0);
  return best?.indices;
}

class Engine {
  private readonly prompt: Prompt;
  private readonly cards: Card[];
  private readonly ownMZ: Card[];
  private readonly ownSZ: Card[];
  private readonly ownHand: Card[];
  private readonly ownGY: Card[];
  private readonly ownExtra: Card[];
  private readonly oppMZ: Card[];
  private readonly oppSZ: Card[];
  private readonly oppGY: Card[];

  constructor(
    private readonly state: State,
    private readonly memory: Memory,
    private readonly deck: { main: number[]; extra: number[] },
  ) {
    this.prompt = state.prompt!;
    this.cards = state.cards.map(c => ({ ...c, equippedTo: memory.equips.get(address(c)) ?? c.equippedTo }));
    this.ownMZ = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.ownSZ = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.ownHand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.ownGY = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.ownExtra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.oppMZ = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.oppSZ = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.oppGY = this.cards.filter(c => c.controller === 1 && c.location === GY);
    for (const c of this.cards) {
      if (c.code && c.type && (c.location === HAND || c.location === GY || c.location === EXTRA))
        this.memory.observedTypes.set(c.code, c.type);
    }
  }

  private materialDetail(c: Card): Card {
    const type = printedType(c.code) ?? (PRINTED_TRAPS.has(c.code) ? TRAP : PRINTED_SPELLS.has(c.code) ? SPELL :
      c.type ?? this.memory.observedTypes.get(c.code) ?? this.cards.find(x => x.code === c.code && x.type)?.type ??
      (PRINTED_MONSTERS.has(c.code) ? MONSTER : undefined));
    return { ...c, type };
  }

  private get selectionHint(): number {
    return typeof this.prompt.hint === 'number' ? this.prompt.hint : this.memory.selectionHint;
  }

  private get selectionAction() {
    const chain = this.memory.chain.find(e => e.index === this.memory.resolving);
    return chain ? { code: chain.owner === 0 ? chain.code : 0, effect: chain.effect, sequence: chain.sequence,
      intent: chain.owner === 0 ? chain.intent : undefined } :
      { code: this.memory.lastActionCode, effect: this.memory.lastActionDesc, sequence: this.memory.lastActionSeq, intent: this.memory };
  }

  private overlaysOf(xyz: Card): Card[] {
    const host = this.ownMZ.find(c => c.controller === xyz.controller && c.sequence === xyz.sequence && c.code === xyz.code);
    const location = xyz.location | OVERLAY;
    const cards = (host?.overlays ?? xyz.overlays ?? []).map((code, position): Card => ({
      code, controller: xyz.controller, location, sequence: xyz.sequence, position,
    }));
    const flat = this.cards.filter(
      c => c.controller === xyz.controller && (c.location === location || c.location === OVERLAY) && c.sequence === xyz.sequence,
    );
    const matched = new Set<number>();
    for (const card of flat) {
      const position = card.overlaySequence ?? card.position;
      const index = cards.findIndex((c, i) => !matched.has(i) && c.code === card.code && c.position === position);
      const match = index >= 0 ? index : cards.findIndex((c, i) => !matched.has(i) && c.code === card.code);
      if (match < 0) {
        matched.add(cards.length);
        cards.push(card);
      } else {
        matched.add(match);
        cards[match] = { ...cards[match], ...card };
      }
    }
    return cards.map(c => this.materialDetail(c));
  }

  private materialKinds(xyz: Card): { monster: boolean; spell: boolean; trap: boolean; count: number; cards: Card[] } {
    const mats = this.overlaysOf(xyz);
    let monster = false, spell = false, trap = false;
    for (const m of mats) {
      if (isTrap(m)) trap = true;
      else if (isSpell(m)) spell = true;
      else if (isMonster(m)) monster = true;
    }
    return { monster, spell, trap, count: mats.length, cards: mats };
  }

  private wingMaterialScore(c: Card): number {
    if (isTrap(c)) return 0;
    return this.scoreSelectCard(c, 0, H.grave, []);
  }

  private wingHostScore(c: Card): number {
    const { cards } = this.materialKinds(c);
    if (!cards.length) return -1000;
    const traps = cards.filter(isTrap).length;
    if (c.code === C.redoer && traps === 1 && cards.length === 1) return -1000;
    return Math.max(...cards.map(card => this.wingMaterialScore(card))) + (c.code === C.redoer ? 0 : 100);
  }

  private ownDeckCount(): number {
    return this.state.counts?.[0]?.deck ?? this.state.counts?.[0]?.['1'] ?? 20;
  }

  private ownExtraCount(): number {
    return this.ownExtra.length || (this.state.counts?.[0]?.extra ?? 0);
  }

  private oppHandCount(): number {
    return this.state.counts?.[1]?.hand ?? this.state.counts?.[1]?.['2'] ?? 0;
  }

  private hasOwnTrapInGY(): boolean {
    return this.ownGY.some(c => isTrap(c));
  }

  private hasOwnXyz(code?: number): boolean {
    return this.ownMZ.some(c => isFaceUp(c) && isXyz(c) && (!code || c.code === code));
  }

  private hasOwnTimeThiefXyz(): boolean {
    return this.ownMZ.some(c => isFaceUp(c) && TIMETHIEF_XYZ.has(c.code));
  }

  private ownRedoer(): Card | undefined {
    return this.ownMZ.find(c => isFaceUp(c) && c.code === C.redoer);
  }

  private hasOwnRaiOh(): boolean {
    return this.ownMZ.some(c => isFaceUp(c) && c.code === C.raiOh);
  }

  private oppHasRaiOh(): boolean {
    return this.oppMZ.some(c => isFaceUp(c) && c.code === C.raiOh);
  }

  private ownFreeSZ(): number {
    const occupied = new Set(this.ownSZ.filter(c => (c.sequence ?? 0) < 5).map(c => c.sequence));
    return Math.max(0, 5 - occupied.size);
  }

  private oppBestAttack(): number {
    let best = 0;
    for (const m of this.oppMZ) {
      if (isFaceUp(m)) best = Math.max(best, effectiveAtk(m));
    }
    return best;
  }

  private oppStrongestFaceUpMonster(): Card | undefined {
    let best: Card | undefined;
    let bestScore = -1;
    for (const m of this.oppMZ) {
      if (!isFaceUp(m)) continue;
      const sc = publicFieldRemovalValue(m, new Set(), { mode: 'return' }) + effectiveAtk(m) / 200;
      if (sc > bestScore) {
        bestScore = sc;
        best = m;
      }
    }
    return best;
  }

  private ownBestAttack(): number {
    let best = 0;
    for (const m of this.ownMZ) {
      if (isFaceUp(m) && ((m.position ?? 1) & 0x3) !== 0) best = Math.max(best, effectiveAtk(m));
    }
    return best;
  }

  private ownTotalAttack(): number {
    let sum = 0;
    for (const m of this.ownMZ) {
      if (isFaceUp(m) && ((m.position ?? 1) & 1) !== 0 && m.code !== C.crazyBox &&
          !this.memory.attacks.has(address(m))) sum += effectiveAtk(m);
    }
    return sum;
  }

  private canLethalThisTurn(): boolean {
    return this.state.turn > 1 && this.state.turnPlayer === 0 && this.state.phase <= BATTLE &&
      !this.memory.opponentDamageLocked && !this.memory.directAttackLock &&
      !this.oppSZ.some(c => !isFaceUp(c) || publicFieldRemovalValue(c) >= 95) &&
      (!this.oppMZ.length ? this.ownTotalAttack() >= this.state.lp[1] :
        this.ownMZ.some(c => this.memory.hackAttackers.has(address(c)) && (c.position ?? 1) & 1 &&
          !this.memory.attacks.has(address(c)) && effectiveAtk(c) >= this.state.lp[1]));
  }

  private hasExtravaganceRestriction(): boolean {
    return this.memory.usedExtravaganceTurn === this.state.turn;
  }

  private canStartRegulator(): boolean {
    return this.ownMZ.length === 0
      && this.ownHand.some(c => c.code === C.regulator)
      && this.memory.usedRegulatorTurn !== this.state.turn
      && !this.oppHasRaiOh();
  }

  private isOwnMainLevel4Count(): number {
    return this.ownMZ.filter(c => isFaceUp(c) && (c.level ?? 0) === 4 && !isXyz(c) && !isLink(c)).length;
  }

  private knownSummonSource(c: Card, d: number): number | undefined {
    if (c.code === C.regulator && c.location === MZ || c.code === C.parallelExceed && c.location === MZ) return DECK;
    if (c.code === C.powerReserve && c.location === SZ) return SZ;
    if (c.code === C.startup && c.location !== GY || c.code === C.winder && c.location === HAND ||
        c.code === C.parallelExceed && c.location === HAND || c.code === C.adjuster && c.location === HAND ||
        c.code === C.tempwhaler && c.location === HAND) return HAND;
    if (c.code === C.shadeBrigandine && c.location === SZ) return SZ;
    if (c.code === C.perpetua && d === 0 || c.code === C.monsterReborn || c.location === GY &&
        [C.bezelShip, C.zephyros, C.trickClown, C.regulator, C.chronocorder, C.tornScales, C.fogBlade, C.tempwhaler].some(id => id === c.code))
      return GY;
    if (c.code === C.raiderWing && c.location !== MZ) return c.location;
    if (c.code === C.ipMasquerena && c.location === MZ) return EXTRA;
    return undefined;
  }

  private affordable(location: number, payoff = 2, normal = false): boolean {
    const cost = this.memory.summonTax([location], normal);
    const liveControl = this.ownMZ.some(x => isFaceUp(x) && !((x.status ?? 0) & 1) &&
      (x.code === C.redoer && this.materialKinds(x).trap || x.code === C.doubleBarrel &&
        (this.materialKinds(x).trap || this.materialKinds(x).spell) || x.code === C.baguoska && (x.position ?? 0) === 4 ||
        TIMETHIEF_XYZ.has(x.code) && this.ownSZ.some(y => y.code === C.retrograde)));
    return !cost || !liveControl && this.memory.taxDraws + cost <= payoff;
  }

  private reserveTargets(): Card[] {
    const publicCards = [...this.ownHand, ...this.ownGY,
      ...this.cards.filter(c => c.controller === 0 && c.location === DECK)];
    const remaining = new Set(this.deck.main.filter(code => reserveMachines.has(code) &&
      this.deck.main.filter(id => id === code).length > this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK).length));
    return [...publicCards, ...[...remaining].map(code => ({ code, controller: 0, location: DECK }))]
      .filter(c => reserveMachines.has(c.code) && this.affordable(c.location));
  }

  private fogBladeValue(c: Card): number {
    if (c.controller !== 1 || c.location !== MZ || !isFaceUp(c) || !publicMonsterTargetable(c, { cards: this.cards }))
      return -1000;
    const value = publicChainNegationTargetValue(c, this.hasUtilityFrame());
    if (value >= 200) return value + 250;
    const attack = this.memory.attackingCard;
    if (attack?.controller === 1 && attack.sequence === c.sequence && isBattlePhase(this.state.phase))
      return 180 + effectiveAtk(c) / 100;
    return 0;
  }

  private bardichePopValue(c: Card): number {
    return c.controller === 1 ? publicFieldRemovalValue(c, undefined, {
      mode: 'destroy', targeted: true, cards: this.cards, chains: this.memory.chain,
    }) : -this.ownFieldValue(c);
  }

  private bardichePointsAt(card: Card, sequence: number): boolean {
    if (card.sequence === undefined || sequence >= 5) return false;
    const arrows = card.linkMarker ?? 0x25;
    if (card.sequence < 5) return !!(arrows & 0x20) && sequence === card.sequence + 1;
    const column = card.sequence === 5 ? 1 : 3;
    return !!(arrows & 0x1) && sequence === column - 1 || !!(arrows & 0x4) && sequence === column + 1;
  }

  private spBanishValue(c: Card): number {
    if (c.controller !== 1) return -5000;
    const frame = this.hasUtilityFrame();
    const value = c.location === GY ? publicGraveRemovalValue(c, frame) :
      publicFieldRemovalValue(c, undefined, { ...frame, mode: 'banish', targeted: true });
    if (value < (c.location === GY ? 65 : 1) || this.state.turnPlayer !== 0 || this.state.turn === 1 ||
        this.state.phase > BATTLE || this.memory.opponentDamageLocked || this.memory.directAttackLock) return value;
    const attackers = this.ownMZ.filter(a => isFaceUp(a) && ((a.position ?? 1) & 1) &&
      a.code !== C.crazyBox && !this.memory.attacks.has(address(a)));
    const damage = (own: Card[], opp: Card[], direct: boolean): number => {
      if (!opp.length) return direct ? own.reduce((total, a) => total + effectiveAtk(a), 0) : 0;
      let best = 0;
      for (const [i, a] of own.entries()) for (const [j, b] of opp.entries()) {
        const atk = this.battlePower(a);
        if (atk <= battleStat(b) || this.battleScore(a, b) <= 0) continue;
        const hit = (b.position ?? 1) & 1 ? atk - effectiveAtk(b) : 0;
        best = Math.max(best, hit + damage(own.filter((_, k) => k !== i), opp.filter((_, k) => k !== j), direct));
      }
      return best;
    };
    const before = damage(attackers, this.oppMZ, true);
    const after = damage(attackers, this.oppMZ.filter(b => !sameSlot(b, c)), false);
    if (this.canLethalThisTurn() || before >= this.state.lp[1] && after < this.state.lp[1]) return -5000;
    if (c.location === GY && before > after) return -5000;
    return value + (after - before) / 100;
  }

  private incomingBattleDamage(released?: Card): number {
    const atk = this.memory.attackingCard;
    if (atk?.controller !== 1) return 0;
    const attacker = this.oppMZ.find(c => c.sequence === atk.sequence && isFaceUp(c));
    if (!attacker) return 0;
    const mark = this.memory.attackTarget;
    const target = mark && this.ownMZ.find(c => c.sequence === mark.sequence && c.controller === mark.controller);
    if (!mark) return effectiveAtk(attacker);
    if (!target || released && sameSlot(released, target) || (target.position ?? 1) & 12) return 0;
    return Math.max(0, effectiveAtk(attacker) - effectiveAtk(target));
  }

  private threatened(c: Card): boolean {
    return this.memory.chain.some(e => e.owner === 1 && !e.disabled &&
      (publicEffectClearsBoard(e) && c.location === MZ || publicEffectClearsBackrow(e) && c.location === SZ ||
        e.targets?.some(t => sameSlot(t, c))));
  }

  private battlePower(c: Card): number {
    const mats = this.materialKinds(c);
    return c.code === C.utopiaLightning && !((c.status ?? 0) & 1) && mats.count >= 2 &&
      mats.cards.some(x => [C.utopia, C.utopiaOne].some(id => id === x.code)) && effectiveAtk(c) < 5000
      ? 5000 : effectiveAtk(c);
  }

  private battleScore(c: Card, foe: Card): number {
    const atk = this.battlePower(c);
    const score = publicBattleAttackValue({ ...c, attack: atk }, foe, { cards: this.cards });
    if (score <= 0) return atk >= battleStat(foe) ? -atk - 3000 : score - (battleStat(foe) - atk) * 2;
    if (isFaceUp(foe) && ((foe.position ?? 1) & 1)) {
      if (!this.memory.opponentDamageLocked && atk - effectiveAtk(foe) >= this.state.lp[1]) return 12000;
      if (atk === effectiveAtk(foe) && this.ownFieldValue(c) > 75) return -this.ownFieldValue(c);
    }
    return score;
  }

  private ownFieldValue(c: Card): number {
    if (c.code === C.redoer) return 70 + Number(this.materialKinds(c).trap) * 105;
    if (c.code === C.doubleBarrel || c.code === C.perpetua) return 98;
    if (c.code === C.bardiche || c.code === C.baguoska || c.code === C.zeus) return 125;
    if (c.location === SZ) return c.code === C.retrograde && this.hasOwnTimeThiefXyz() ? 115 :
      COUNTER_TRAPS.has(c.code) || c.code === C.fogBlade ? 84 : 42;
    if (c.code === C.silentBoots || c.code === C.ancientCloak || c.code === C.bezelShip) return 18;
    return 32 + effectiveAtk(c) / 110;
  }

  private wipeWorthwhile(source: Card): boolean {
    const destroy = source.code === C.exciton;
    if (destroy && this.oppHandCount() + this.oppMZ.length + this.oppSZ.length <=
      this.ownHand.length + this.ownMZ.length + this.ownSZ.length) return false;
    if (this.canLethalThisTurn()) return false;
    const pressure = this.state.turnPlayer === 1 && this.oppMZ.reduce((sum, c) => sum +
      ((c.position ?? 1) & 1 ? effectiveAtk(c) : 0), 0) >= this.state.lp[0];
    const cost = (c: Card) => this.ownFieldValue(c) * (this.threatened(c) ? 0.45 : 1);
    if (!destroy) return zeusGain(this.cards, source, cost) >= (pressure ? 20 : 85);
    const value = [...this.oppMZ, ...this.oppSZ].reduce((sum, c) => sum + Math.max(0, publicFieldRemovalValue(c,
      undefined, { cards: this.cards, chains: this.memory.chain, mode: 'destroy', targeted: false })), 0);
    const loss = [...this.ownMZ, ...this.ownSZ].filter(c => !sameSlot(c, source)).reduce((sum, c) => sum + cost(c), 0);
    const sameTurnDamage = !this.memory.opponentDamageLocked &&
      this.state.turnPlayer === 0 && this.state.phase === MAIN1 ? this.ownTotalAttack() / 120 : 0;
    return value - loss - sameTurnDamage >= (pressure ? 20 : 85);
  }

  private calledTarget(c: Card) {
    const frame = this.hasUtilityFrame();
    const target = calledRevivalTargetInstance(c, frame);
    if (target) return { code: target.code, target };
    const code = calledEffectTarget(c, frame);
    return code === undefined ? undefined : { code };
  }

  private detachIntent(c: Card): DetachIntent {
    const wrapped = this.materialKinds(c);
    const attacked = this.memory.attackTarget;
    const underAttack = isBattlePhase(this.state.phase) && this.state.turnPlayer === 1 && attacked?.controller === 0 &&
      attacked.sequence === c.sequence && (this.memory.attackingCard?.attack ?? 0) >= battleStat(c);
    const facingThreat = this.threatened(c) || underAttack;
    const foe = this.memory.chain.at(-1);
    const board = [...this.oppMZ, ...this.oppSZ].filter(isFaceUp);
    if (c.code === C.doubleBarrel) {
      return {
        monster: wrapped.cards.filter(isMonster).length > 1 || underAttack,
        spell: this.oppMZ.some(x => isFaceUp(x) && (effectiveAtk(x) >= 1700 || isLink(x) || isXyz(x))),
        trap: foe?.owner === 1 && foe.location === MZ && !foe.disabled && !publicFieldEffectAlreadyNegated(foe, this.cards) ||
          this.oppMZ.some(x => isFaceUp(x) && publicNegationTargetValue(x, this.hasUtilityFrame()) >= 90),
      };
    }
    return {
      monster: facingThreat,
      spell: !this.hasExtravaganceRestriction() && !this.memory.drawLocked,
      trap: board.some(x => publicFieldRemovalValue(x, undefined, { mode: 'return', cards: this.cards, targeted: false }) >= 45),
    };
  }

  private attachPlan(source: Card): AttachPlan | undefined {
    const foe = this.memory.chain.at(-1);
    const gy = source.code === C.flyback && source.location === GY;
    const candidates = gy ? this.oppGY : this.cards.filter(c => c.controller === 0 &&
      (c.location === DECK || source.code === C.flyback && c.location === HAND) && TIMETHIEF_CARDS.has(c.code));
    let best: AttachPlan | undefined;
    for (const host of this.ownMZ.filter(x => TIMETHIEF_XYZ.has(x.code) && isFaceUp(x) && !sameSlot(x, source))) {
      const kinds = this.materialKinds(host);
      for (const raw of candidates) {
        const c = this.materialDetail(raw);
        const graveTarget = gy && foe?.owner === 1 && !foe.disabled &&
          (foe.targets?.some(t => sameSlot(t, c)) || publicEffectRevivesFromGrave(foe) &&
            foe.location === GY && foe.sequence === c.sequence && foe.code === c.code);
        if (gy && !graveTarget && graveInterruptionTargetValue(c, this.hasUtilityFrame()) < 100) continue;
        const trap = isTrap(c) && !kinds.trap;
        const spell = isSpell(c) && !kinds.spell;
        const monster = isMonster(c) && !kinds.monster;
        const value = Number(Boolean(graveTarget)) * 480 +
          (host.code === C.redoer ? Number(trap) * 220 + Number(spell && !this.memory.drawLocked) * 100 + Number(monster) * 65 :
            host.code === C.doubleBarrel ? Number(trap) * 175 + Number(spell) * 190 + Number(monster) * 22 :
              Number(!kinds.count && this.ownGY.some(x => TIMETHIEF_MONSTERS.has(x.code))) * 140) +
          Number(c.code === C.flyback && trap) * 12 + Number(c.location === DECK) * 8 -
          Number(c.code === C.retrograde && c.location === HAND) * 80;
        if (value >= 78 && (!best || value > best.value)) best = { host, card: c, value };
      }
    }
    return best;
  }

  private linkPlan(code: number, ip?: Card): Card[] | undefined {
    const dark = (c: Card) => c.attribute === 32 || c.attribute === undefined &&
      (phantomKnights.has(c.code) || c.code === C.cherubini || c.code === C.ipMasquerena || c.code === C.spLittleKnight);
    const rules: Record<number, LinkMaterialRule> = {
      [C.cherubini]: { rating: 2, min: 2, max: 2, eligible: c => (c as Card).level === 3 },
      [C.bardiche]: { rating: 3, min: 2, max: 3, eligible: dark },
      [C.ipMasquerena]: { rating: 2, min: 2, max: 2, eligible: c => !isLink(c) },
      [C.spLittleKnight]: { rating: 2, min: 2, max: 2, eligible: c => Boolean((c.type ?? 0) & 32) },
      [C.accesscode]: { rating: 4, min: 2, max: 4, eligible: c => Boolean((c.type ?? 0) & 32) },
    };
    const rule = rules[code];
    if (!rule) return;
    const candidates = this.ownMZ.filter(c => isFaceUp(c) && c.code !== C.bardiche &&
      !(TIMETHIEF_XYZ.has(c.code) && this.materialKinds(c).count) &&
      !(c.code === C.zeus && this.materialKinds(c).count >= 2));
    return planLinkMaterials(candidates, { ...rule, group: group =>
      (!ip || group.some(x => sameSlot(x, ip))) && hasLinkSummonZone(this.cards, group) },
      c => -this.ownFieldValue(c) + Number(c.code === C.cherubini && code === C.bardiche) * 115);
  }

  private pkBridgeHasThirdBody(): boolean {
    const dark = (c: Card) => isFaceUp(c) && (c.attribute === 32 || phantomKnights.has(c.code));
    const count = this.ownMZ.filter(dark).length;
    return count >= 3 || count === 2 && (this.ownGY.some(c => c.code === C.fogBlade) && this.affordable(GY) ||
      this.ownHand.some(c => c.code === C.silentBoots) && this.affordable(HAND));
  }

  private pkBridgeAvailable(): boolean {
    return this.ownExtra.some(c => c.code === C.bardiche) &&
      [...this.ownExtra, ...this.ownMZ].some(c =>
        c.code === C.cherubini || c.code === C.ipMasquerena || c.code === C.spLittleKnight) &&
      this.affordable(EXTRA);
  }

  private hasUtilityFrame(): UtilityFrame {
    return {
      turn: this.state.turn,
      turnPlayer: this.state.turnPlayer,
      phase: this.state.phase,
      lp: this.state.lp,
      cards: this.cards,
      chains: this.memory.chain,
      used: new Set<string>(),
      plannedSpecialSummons: this.canStartRegulator() || this.isOwnMainLevel4Count() >= 2,
    };
  }

  private decide(reason: string, answer: Record<string, unknown>): Decision {
    return { program: 'timethief', reason, answer };
  }

  private recordChoice(choice: Choice) {
    const c = choice.card;
    if (!c) return;
    const d = descIndex(c.code, choice.descriptionId ?? c.description);
    this.memory.lastActionCode = c.code;
    this.memory.lastActionDesc = d;
    this.memory.lastActionLoc = c.location ?? 0;
    this.memory.lastActionSeq = c.sequence ?? -1;
    if (choice.label === L.attack) {
      this.memory.chosenAttacker = c;
      this.memory.attacks.add(address(c));
    }
    if (choice.label === L.special && c.location === EXTRA) this.memory.linkMaterials = this.linkPlan(c.code);
    if (choice.label === L.activate || choice.label === L.chain) {
      this.memory.linkMaterials = undefined;
      const live = this.cards.find(x => x.code === c.code && sameSlot(x, c)) ?? c;
      this.memory.detach = c.code === C.redoer && d === 1 || c.code === C.doubleBarrel ? this.detachIntent(live) : undefined;
      this.memory.attach = c.code === C.perpetua && d === 1 || c.code === C.flyback ? this.attachPlan(live) : undefined;
      this.memory.called = c.code === C.called ? this.calledTarget(live) : undefined;
      if (c.code === C.spLittleKnight) this.memory.spFirst = undefined;
      if (c.code === C.extravagance) this.memory.usedExtravaganceTurn = this.state.turn;
      if (c.code === C.desires) this.memory.usedDesiresTurn = this.state.turn;
      if (c.code === C.regulator && c.location === MZ) this.memory.usedRegulatorTurn = this.state.turn;
      if (c.code === C.winder && c.location === MZ) this.memory.usedWinderSearchTurn = this.state.turn;
      if (c.code === C.redoer && d === 1) this.memory.usedRedoerEffectTurn = this.state.turn;
      if (c.code === C.perpetua && d === 1) this.memory.usedPerpetuaAttachTurn = this.state.turn;
      if (c.code === C.doubleBarrel) this.memory.usedDoubleBarrelTurn = this.state.turn;
      if (c.code === C.shadeBrigandine) this.memory.usedShadeTurn = this.state.turn;
      if (c.code === C.startup) this.memory.usedStartupTurn = this.state.turn;
      if (c.code === C.flyback) this.memory.usedFlybackTurn = this.state.turn;
    }
  }

  answer(): Decision {
    const op = this.prompt.opcode;
    switch (op) {
      case 10:
      case 11:
        this.memory.chosenAttacker = undefined;
        return this.command();
      case 16:
        return this.command();
      case 12: {
        const code = this.prompt.code || this.prompt.card?.code;
        if (!code) throw new Error('SELECT_EFFECTYN is missing a card code');
        const offered = this.prompt.card;
        const description = this.prompt.description ?? offered?.description;
        const standbyXyz = code === C.redoer || code === C.perpetua;
        const d = code === C.zeus && description === 221 ? 2 : description === undefined && standbyXyz && this.state.phase !== STANDBY ? 1 : descIndex(code, description);
        const location = standbyXyz || code === C.spLittleKnight || code === C.winder ? MZ : undefined;
        const candidates = this.cards.filter(c => c.controller === 0 && c.code === code &&
          (offered || location === undefined || c.location === location));
        const snapshot = offered ? candidates.find(c => cardKey(c) === cardKey(offered)) :
          candidates.length === 1 ? candidates[0] : undefined;
        const c: Card = { controller: 0, location: location ?? 0, ...snapshot, ...offered, code, description };
        const { score, reason } = this.scoreQuickActivate(c, d);
        if (score <= 0) return this.decide(`efyn-no:${reason}`, { value: 0 });
        this.recordChoice({ label: L.chain, value: 1, card: c, descriptionId: description ?? d });
        return this.decide(`efyn-yes:${reason}`, { value: 1 });
      }
      case 13:
        return this.confirmation();
      case 14:
        return this.option();
      case 15:
      case 26:
        return this.selectCards();
      case 20:
        return this.selectTributes();
      case 18:
      case 24:
        return this.places();
      case 19:
        return this.position();
      case 21:
      case 25:
        return this.decide('default-order', { indices: (this.prompt.cards ?? []).map((_, i) => i) });
      case 22:
        return this.counters();
      case 23:
        return this.selectSum();
      case 132: {
        const opts = this.prompt.choices ?? [];
        const pick = opts.find(o => o.value === 2) ?? opts[0];
        return this.decide('rock-paper-scissors', { value: pick?.value ?? 2 });
      }
      case 140:
      case 141: {
        const count = Math.max(1, this.prompt.count ?? 1);
        const opts = this.prompt.choices ?? [];
        return this.decide('announce-attr-race', { indices: opts.slice(0, count).map((_, i) => i) });
      }
      case 142:
        return this.announcement();
      case 143: {
        const opts = this.prompt.choices ?? [];
        return this.decide('announce-number', { value: opts[0]?.value ?? 0 });
      }
      default:
        return this.fallback();
    }
  }

  private command(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.decide('empty-command', { value: -1 });
    if (this.prompt.opcode === 16) return this.chainCommand(choices);
    if (isBattlePhase(this.state.phase)) return this.battleCommand(choices);
    return this.mainCommand(choices);
  }

  private mainCommand(choices: Choice[]): Decision {
    let bestChoice = choices[choices.length - 1]!;
    let bestScore = -1e9;
    let bestReason = 'pass';

    for (const ch of choices) {
      const { score, reason } = this.scoreMainChoice(ch, choices);
      if (score > bestScore) {
        bestScore = score;
        bestChoice = ch;
        bestReason = reason;
      }
    }

    this.recordChoice(bestChoice);
    return this.decide(`main:${bestReason}`, { value: bestChoice.value });
  }

  private scoreMainChoice(ch: Choice, allChoices: Choice[]): { score: number; reason: string } {
    const c = ch.card;
    const label = ch.label;

    if (label === L.shuffle) return { score: -9999, reason: 'skip-shuffle' };
    if (label === L.end) return { score: 0, reason: 'end-turn' };
    if (label === L.main2) return { score: 0, reason: 'main2' };
    if (label === L.battle) {
      const canAttack = this.ownMZ.some(m => isFaceUp(m) && ((m.position ?? 1) & 0x3) !== 0 && m.code !== C.crazyBox && effectiveAtk(m) > 0);
      if (this.state.turn === 1 || !canAttack) return { score: -50, reason: 'no-battle' };
      if (this.canLethalThisTurn()) return { score: 1500, reason: 'available-direct-lethal' };
      if (this.oppMZ.some(m => isFaceUp(m)) && !this.ownMZ.some(a =>
        (a.position ?? 1) & 1 && (this.memory.hackAttackers.has(address(a)) && !this.memory.directAttackLock ||
          this.oppMZ.some(b => this.battleScore(a, b) > 0))))
        return { score: -20, reason: 'no-profitable-attack' };
      const bestAtk = this.ownBestAttack();
      const oppHasWall = this.oppMZ.length > 0 && this.oppMZ.every(m => isFaceUp(m) && battleStat(m) > bestAtk);
      if (oppHasWall && !this.hasOwnXyz(C.utopiaLightning)) return { score: -20, reason: 'opp-wall' };
      return { score: 45, reason: 'enter-battle' };
    }

    if (!c) return { score: -10, reason: 'no-card' };
    const code = c.code;
    const loc = c.location ?? 0;
    const d = descIndex(code, ch.descriptionId ?? c.description);

    if (label === L.special && !this.affordable(loc, code === C.zeus && this.oppMZ.length >= 2 ? 3 : 2))
      return { score: -100, reason: 'preserve-draw-budget' };
    if (label === L.activate) {
      const from = this.knownSummonSource(c, d);
      if (from !== undefined && !this.affordable(from)) return { score: -100, reason: 'preserve-draw-budget' };
    }

    // 1. Activate effects in Main Phase
    if (label === L.activate) {
      if (code === C.raiderWing && (loc === HAND || loc === GY)) {
        const hasHost = this.ownMZ.some(x => isFaceUp(x) && isXyz(x) && ((x.attribute ?? 0) & 0x20) && this.wingHostScore(x) >= 0);
        return hasHost ? { score: 750, reason: 'raiders-wing-detach-for-extension' } :
          { score: -80, reason: 'raiders-wing-preserve-xyz-material' };
      }
      // NEVER blindly discard handtraps (Maxx C / Ash / Veiler) in our own Main Phase!
      if (HANDTRAPS.has(code)) return { score: -500, reason: 'never-main-handtrap' };
      // Pot of Extravagance: MUST fire first at start of Main1 before any searches!
      if (code === C.extravagance) {
        if (this.ownExtraCount() >= 6) return { score: 980, reason: 'extravagance-6' };
        if (this.ownExtraCount() >= 3) return { score: 850, reason: 'extravagance-3' };
        return { score: -100, reason: 'extravagance-low-extra' };
      }
      // Harpie's Feather Duster / Lightning Storm
      if (code === C.duster) {
        if (this.oppSZ.length >= 2) return { score: 940, reason: 'duster-multi' };
        if (this.oppSZ.length >= 1) return { score: 820, reason: 'duster-single' };
        return { score: -50, reason: 'duster-empty' };
      }
      if (code === C.lightningStorm) {
        if (this.oppMZ.length + this.oppSZ.length >= 1) return { score: 910, reason: 'lstorm' };
        return { score: -50, reason: 'lstorm-empty' };
      }
      // Raigeki
      if (code === C.raigeki) {
        if (this.oppMZ.length >= 2 || (this.oppMZ.length >= 1 && this.oppBestAttack() >= 1900)) {
          return { score: 900, reason: 'raigeki' };
        }
        if (this.oppMZ.length >= 1) return { score: 700, reason: 'raigeki-1' };
        return { score: -50, reason: 'raigeki-empty' };
      }
      // ROTA
      if (code === C.rota) {
        return { score: 890, reason: 'rota' };
      }
      // Pot of Desires: after Extravagance check; don't waste if locked out of drawing
      if (code === C.desires) {
        if (this.hasExtravaganceRestriction()) return { score: -200, reason: 'desires-locked' };
        if (this.ownDeckCount() <= 13) return { score: -100, reason: 'desires-low-deck' };
        // If we have Regulator ready, prefer searching/summoning from deck first if deck is thin, else draw early
        if (this.canStartRegulator() && this.ownDeckCount() <= 22) return { score: 540, reason: 'desires-after-reg' };
        return { score: 870, reason: 'desires-draw' };
      }
      // Regulator on field: top priority 1-card combo!
      if (code === C.regulator && loc === MZ) {
        return { score: 960, reason: 'regulator-tribute' };
      }
      // Foolish Burial
      if (code === C.foolish) {
        if (this.canStartRegulator() || (this.ownMZ.length === 1 && this.ownMZ[0]?.code === C.regulator)) {
          return { score: 420, reason: 'foolish-after-reg' };
        }
        if ((this.state.lp[0] ?? 8000) > 1500) return { score: 810, reason: 'foolish-clown-or-bezel' };
        return { score: 660, reason: 'foolish-bezel' };
      }
      // Time Thief Startup
      if (code === C.startup) {
        if (loc === HAND || loc === SZ) {
          // If Regulator is in hand and field is empty, Startup can SS Regulator saving normal summon!
          if (this.ownMZ.length === 0 && this.ownHand.some(h => h.code === C.regulator)) {
            return { score: 930, reason: 'startup-ss-regulator' };
          }
          // Otherwise SS Winder/Adjuster/BezelShip as extender
          if (this.ownHand.some(h => TIMETHIEF_MONSTERS.has(h.code) && h.code !== C.regulator)) {
            if (this.canStartRegulator()) return { score: 380, reason: 'startup-wait-reg' };
            return { score: 740, reason: 'startup-ss-extender' };
          }
          return { score: -40, reason: 'startup-hold' };
        }
        if (loc === GY) {
          // Banish from GY to attach 3 types from GY to a Time Thief Xyz!
          if (this.ownRedoer()) return { score: 760, reason: 'startup-gy-attach' };
          return { score: 520, reason: 'startup-gy-attach-other' };
        }
      }
      // Time Thief Hack
      if (code === C.hack) {
        if (loc === HAND) {
          if (this.hasOwnXyz() || this.isOwnMainLevel4Count() >= 2 || this.canStartRegulator()) {
            return { score: 720, reason: 'hack-place' };
          }
          return { score: 300, reason: 'hack-place-early' };
        }
        if (loc === SZ) {
          // Only activate ATK boost in Main1 before battle, or on turn 2+
          if (this.state.turn >= 2 && this.state.phase === MAIN1 && this.hasOwnXyz()) {
            if (!this.memory.directAttackLock && this.ownMZ.some(x => this.hackValue(x) >= 1000))
              return { score: 1300, reason: 'hack-direct-lethal' };
            return { score: 690, reason: 'hack-boost' };
          }
          return { score: -40, reason: 'hack-hold-t1' };
        }
      }
      // Shade Brigandine (face-down in SZ, can activate same turn if no trap in GY!)
      if (code === C.shadeBrigandine && loc === SZ) {
        if (this.canStartRegulator()) return { score: 350, reason: 'shade-after-reg' };
        if (this.ownMZ.length < 5) return { score: 790, reason: 'shade-summon-lv4' };
        return { score: -50, reason: 'shade-full' };
      }
      // Power Reserve (GY banish non-target removal)
      if (code === C.powerReserve && loc === GY) {
        if (this.oppMZ.length + this.oppSZ.length > 0) return { score: 780, reason: 'power-reserve-banish' };
        return { score: -50, reason: 'power-reserve-no-target' };
      }
      // Winder in hand: detach 1 material to SS from hand!
      if (code === C.winder && loc === HAND) {
        if (this.ownMZ.length >= 5) return { score: -50, reason: 'winder-full' };
        // Prefer detaching from an Xyz with >=2 materials or a non-Redoer Xyz
        const hasSpareMat = this.ownMZ.some(m => isXyz(m) && this.materialKinds(m).count >= 2);
        const hasAnyMat = this.ownMZ.some(m => isXyz(m) && this.materialKinds(m).count >= 1);
        if (hasSpareMat) return { score: 775, reason: 'winder-ss-spare' };
        if (hasAnyMat && this.memory.usedWinderSearchTurn !== this.state.turn) return { score: 680, reason: 'winder-ss-search' };
        return { score: 420, reason: 'winder-ss-body' };
      }
      // Bezel Ship in GY: detach 1 material to SS from GY!
      if (code === C.bezelShip && loc === GY) {
        if (this.ownMZ.length >= 5) return { score: -50, reason: 'bezel-full' };
        const hasSpareMat = this.ownMZ.some(m => isXyz(m) && this.materialKinds(m).count >= 2);
        if (hasSpareMat) return { score: 755, reason: 'bezel-gy-ss' };
        // If we already have another lv4 on field to make a second Xyz, detach even 1-mat
        if (this.isOwnMainLevel4Count() >= 1) return { score: 690, reason: 'bezel-gy-pair' };
        return { score: -20, reason: 'bezel-keep-mat' };
      }
      // Bezel Ship on field: tribute to attach opp GY card to Time Thief Xyz
      if (code === C.bezelShip && loc === MZ) {
        // Don't tribute if we can Xyz summon with it right now!
        if (this.isOwnMainLevel4Count() >= 2) return { score: -40, reason: 'bezel-keep-for-xyz' };
        if (this.hasOwnTimeThiefXyz() && this.oppGY.length > 0) return { score: 460, reason: 'bezel-tribute-attach' };
        return { score: -60, reason: 'bezel-hold' };
      }
      // Perpetua main phase attach (desc 1)
      if (code === C.perpetua && loc === MZ && d === 1) {
        const plan = this.attachPlan(c);
        return plan ? { score: 640 + plan.value / 2, reason: 'perpetua-load-missing-material' } :
          { score: -40, reason: 'perpetua-hold-material' };
      }
      // Redoer main phase effect (desc 1): draw if spell material & not locked, or bounce strong opp card if trap material!
      if (code === C.redoer && loc === MZ && d === 1) {
        const mk = this.materialKinds(c);
        const oppFaceUp = this.oppMZ.some(isFaceUp) || this.oppSZ.some(isFaceUp);
        if (mk.trap && oppFaceUp && this.state.turn >= 2) {
          return { score: 785, reason: 'redoer-main-bounce' };
        }
        if (mk.spell && !this.hasExtravaganceRestriction() && !mk.trap) {
          return { score: 630, reason: 'redoer-main-draw' };
        }
        // Don't waste Redoer's quick effect on Turn 1 just to banish itself!
        return { score: -80, reason: 'redoer-hold-quick' };
      }
      // Exciton Knight nuke!
      if (code === C.exciton && loc === MZ) {
        const ownTotal = this.ownHand.length + this.ownMZ.length + this.ownSZ.length;
        const oppTotal = this.oppHandCount() + this.oppMZ.length + this.oppSZ.length;
        if (oppTotal > ownTotal && this.wipeWorthwhile(c)) {
          return { score: 935, reason: 'exciton-nuke' };
        }
        return { score: -100, reason: 'exciton-hold' };
      }
      // Dark Rebellion Xyz Dragon ATK steal
      if (code === C.darkRebellion && loc === MZ) {
        if (this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 1200)) {
          return { score: 830, reason: 'dark-rebellion-drain' };
        }
        return { score: -50, reason: 'dark-rebellion-no-target' };
      }
      // Gagaga Cowboy burn for lethal or ATK boost
      if (code === C.cowboy && loc === MZ) {
        const isDef = ((c.position ?? 1) & 0xC) !== 0;
        if (isDef && !this.memory.opponentDamageLocked) return { score: 880, reason: 'cowboy-burn' };
        if (this.state.phase === MAIN1 && this.oppMZ.length > 0) return { score: 640, reason: 'cowboy-atk' };
        return { score: -40, reason: 'cowboy-hold' };
      }
      // Tornado Dragon pop backrow
      if (code === C.tornadoDragon && loc === MZ) {
        if (this.oppSZ.length > 0) return { score: 770, reason: 'tornado-pop' };
        return { score: -80, reason: 'tornado-hold' };
      }
      // Abyss Dweller (save for opp turn unless opp has GY triggers right now)
      if (code === C.dweller && loc === MZ) {
        return { score: -60, reason: 'dweller-hold-opp-turn' };
      }
      // Force Strix search
      if (code === C.forceStrix && loc === MZ) {
        return this.forceStrixUseful() ? { score: 840, reason: 'force-strix-search' } : { score: -90, reason: 'preserve-material' };
      }
      // Phantom Knights / Bardiche / Zephyros / Tempwhaler / Monster Reborn
      if (code === C.bardiche && loc === MZ) return { score: 835, reason: 'bardiche-set' };
      if (code === C.cherubini && loc === MZ) return this.cards.some(x => x.controller === 0 &&
        x.location === DECK && phantomKnights.has(x.code)) && this.ownExtra.some(x => x.code === C.bardiche)
        ? { score: 840, reason: 'cherubini-load-phantom-knight' } : { score: -90, reason: 'cherubini-hold' };
      if (code === C.silentBoots && loc === GY) return { score: 730, reason: 'boots-search' };
      if (code === C.ancientCloak && loc === GY) return { score: 725, reason: 'cloak-search' };
      if (code === C.tornScales && loc === MZ) return this.ownHand.length &&
        this.cards.some(x => x.controller === 0 && x.location === DECK && x.code !== code &&
          (phantomKnights.has(x.code) || x.code === C.fogBlade || x.code === C.shadeBrigandine))
        ? { score: 745, reason: 'scales-foolish' } : { score: -60, reason: 'scales-hold' };
      if (code === C.zephyros && loc === GY) {
        if (this.ownSZ.some(s => isFaceUp(s) && s.code === C.hack) && (this.state.lp[0] ?? 8000) > 1000) {
          return { score: 710, reason: 'zephyros-bounce-hack' };
        }
        return { score: -40, reason: 'zephyros-hold' };
      }
      if (code === C.tempwhaler && loc === MZ) {
        if (this.oppMZ.length > 0 && this.isOwnMainLevel4Count() < 2) return { score: 700, reason: 'tempwhaler-banish' };
        return { score: -30, reason: 'tempwhaler-keep-xyz' };
      }
      if (code === C.monsterReborn) return { score: 760, reason: 'reborn' };
      if (code === C.crazyBox) return { score: -120, reason: 'avoid-crazybox-gamble' };
      if (code === C.utopiaOne) {
        const removed = this.oppMZ.filter(x => this.memory.specialMonsters.has(address(x)) &&
          publicFieldRemovalValue(x, undefined, { mode: 'destroy', targeted: false, cards: this.cards }) > 0);
        const burn = !this.memory.opponentDamageLocked && removed.length * 300 >= this.state.lp[1];
        const clear = removed.length >= 2 && removed.length === this.oppMZ.length &&
          !this.memory.directAttackLock && this.state.phase === MAIN1 && !this.oppSZ.length &&
          !this.memory.opponentDamageLocked && this.ownTotalAttack() + removed.length * 300 >= this.state.lp[1];
        if (burn || clear) {
          return { score: 820, reason: 'utopia-one-wipe' };
        }
        return { score: -150, reason: 'utopia-one-hold' };
      }
      if (code === C.flyback && loc === SZ) {
        const plan = this.attachPlan(c);
        if (plan && this.state.turn >= 2 && this.oppMZ.some(isFaceUp))
          return { score: 675 + plan.value / 2, reason: 'flyback-supply-live-xyz' };
        return { score: -30, reason: 'flyback-hold' };
      }
      if (code === C.flyback && loc === GY) {
        if (this.attachPlan(c)) return { score: 660, reason: 'flyback-gy-steal' };
        return { score: -50, reason: 'flyback-gy-hold' };
      }
      if ([C.spLittleKnight, C.accesscode, C.fogBlade, C.redoer, C.doubleBarrel, C.powerReserve, C.exciton, C.zeus].some(id => id === code))
        return this.scoreQuickActivate(c, d);
      if (code === C.droplet) {
        if (this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2400)) return { score: 750, reason: 'droplet-break' };
        return { score: -60, reason: 'droplet-hold' };
      }
      if (code === C.called || code === C.crossout || code === C.imperm) {
        return { score: -120, reason: 'hold-quick-interaction' };
      }
      return { score: 200, reason: `activate-${code}` };
    }

    // 2. Special Summon (from Hand or Extra Deck)
    if (label === L.special) {
      if (loc === HAND) {
        // Photon Thrasher: don't block Regulator!
        if (code === C.photonThrasher) {
          if (this.canStartRegulator()) return { score: -150, reason: 'thrasher-dont-block-reg' };
          return { score: 780, reason: 'ss-thrasher' };
        }
        if (code === C.silentBoots) return this.pkBridgeAvailable() && this.isOwnMainLevel4Count() < 2
          ? { score: 755, reason: 'boots-for-dark-link' } : { score: -90, reason: 'reserve-zone-for-rank-four' };
        return { score: 650, reason: `ss-hand-${code}` };
      }
      if (loc === EXTRA) {
        return this.scoreExtraSummon(code);
      }
    }

    // 3. Normal Summon
    if (label === L.normal) {
      // NEVER normal summon handtraps!
      if (guardNormalSummon(code, c.level ?? 0) !== undefined || !this.affordable(HAND, 2, true))
        return { score: -500, reason: 'preserve-handtrap-or-tribute' };
      // Regulator with empty field is #1 starter!
      if (code === C.regulator) {
        if (this.ownMZ.length === 0 && this.memory.usedRegulatorTurn !== this.state.turn) {
          return { score: 920, reason: 'ns-regulator-starter' };
        }
        return { score: 340, reason: 'ns-regulator-body' };
      }
      // Winder searches any Time Thief card on Normal Summon!
      if (code === C.winder) {
        if (this.hasOwnRaiOh()) return { score: 480, reason: 'ns-winder-under-raioh' };
        return { score: 760, reason: 'ns-winder-search' };
      }
      if (code === C.adjuster) return { score: 735, reason: 'ns-adjuster' };
      if (code === C.tornScales) return this.pkBridgeAvailable() || this.ownHand.some(x => x.code === C.silentBoots)
        ? { score: 720, reason: 'ns-scales' } : { score: 495, reason: 'ns-scales-for-grave-setup' };
      if (code === C.trickClown) return { score: 640, reason: 'ns-clown' };
      if (code === C.bezelShip) return { score: 620, reason: 'ns-bezel' };
      if (code === C.chronocorder) return { score: 600, reason: 'ns-chrono' };
      if (code === C.tempwhaler) return { score: 590, reason: 'ns-tempwhaler' };
      // Rai-Oh: great stun body, but summon AFTER Winder/Regulator searches if possible!
      if (code === C.raiOh) {
        const hasSearchStarter = allChoices.some(
          x => x.label === L.normal && x.card && (x.card.code === C.regulator || x.card.code === C.winder),
        );
        if (hasSearchStarter && this.ownMZ.length === 0) return { score: 410, reason: 'ns-raioh-after-combo' };
        return { score: 670, reason: 'ns-raioh-stun' };
      }
      return { score: 500, reason: `ns-${code}` };
    }

    // 4. Set Spell/Trap
    if (label === L.setSpell) {
      // Shade Brigandine: set & immediately activate if GY has no traps!
      if (code === C.shadeBrigandine) {
        if (!this.hasOwnTrapInGY() && this.memory.usedShadeTurn !== this.state.turn && !this.canStartRegulator()) {
          return { score: 830, reason: 'set-shade-live' };
        }
        if (this.ownFreeSZ() >= 1) return { score: 260, reason: 'set-shade-later' };
      }
      if (SET_TRAPS.has(code)) {
        // Leave 1 SZ slot if we still need to activate a spell in hand
        const hasHandSpellToUse = this.ownHand.some(
          h => (h.code === C.extravagance || h.code === C.desires || h.code === C.foolish || h.code === C.startup || h.code === C.hack || h.code === C.raigeki || h.code === C.duster),
        );
        if (this.ownFreeSZ() <= 1 && hasHandSpellToUse) return { score: -30, reason: 'keep-sz-slot' };
        // Priority order among traps to set
        if (code === C.retrograde && this.hasOwnTimeThiefXyz()) return { score: 310, reason: 'set-retrograde' };
        if (code === C.solemnJudgment) return { score: 300, reason: 'set-judgment' };
        if (code === C.solemnStrike) return { score: 295, reason: 'set-strike' };
        if (code === C.solemnWarning) return { score: 290, reason: 'set-warning' };
        if (code === C.imperm) return { score: 285, reason: 'set-imperm' };
        if (code === C.fogBlade) return { score: 280, reason: 'set-fogblade' };
        if (code === C.crackdown) return { score: 275, reason: 'set-crackdown' };
        if (code === C.flyback) return { score: 270, reason: 'set-flyback' };
        if (code === C.powerReserve) return { score: 265, reason: 'set-power-reserve' };
        if (code === C.called || code === C.droplet || code === C.crossout) return { score: 260, reason: 'set-quick-spell' };
        return { score: 240, reason: `set-trap-${code}` };
      }
      // Never pointlessly set normal spells like Desires/Raigeki/Foolish
      return { score: -200, reason: 'avoid-set-spell' };
    }

    // 5. Reposition monster
    if (label === L.repos) {
      const isDef = ((c.position ?? 1) & 0xC) !== 0;
      if (code === C.baguoska) return { score: -200, reason: 'keep-baguoska-def' };
      if (code === C.cowboy && !this.memory.opponentDamageLocked && (this.state.lp[1] ?? 8000) <= 800) {
        return isDef ? { score: -100, reason: 'keep-cowboy-def' } : { score: 400, reason: 'cowboy-to-def' };
      }
      if (this.state.turn >= 2 && this.state.phase === MAIN1 && isDef && effectiveAtk(c) >= 1800) {
        return { score: 350, reason: 'repos-to-atk' };
      }
      if (this.state.phase === MAIN2 && !isDef && effectiveDef(c) > effectiveAtk(c) && effectiveAtk(c) < 1800) {
        return { score: 180, reason: 'repos-to-def' };
      }
      return { score: -100, reason: 'skip-repos' };
    }

    // 6. Set Monster (only as last resort if we have a weak monster and can't attack/Xyz)
    if (label === L.setMonster) {
      if (guardNormalSummon(code, c.level ?? 0) !== undefined) return { score: -500, reason: 'preserve-handtrap-or-tribute' };
      if (this.ownMZ.length === 0 && (code === C.bezelShip || code === C.chronocorder)) {
        return { score: 80, reason: 'set-defensive-wall' };
      }
      return { score: -150, reason: 'avoid-set-monster' };
    }

    return { score: -10, reason: `other-${label}` };
  }

  private hackValue(c: Card): number {
    if (!isXyz(c) || !isFaceUp(c) || !((c.position ?? 1) & 1) || this.memory.attacks.has(address(c))) return -1;
    const boost = this.materialKinds(c).count * 300;
    const direct = !this.memory.directAttackLock && (!this.oppMZ.length || this.memory.foreignMaterials.has(address(c)));
    return (direct && !this.memory.opponentDamageLocked &&
      effectiveAtk(c) + boost + (!this.oppMZ.length ? this.ownTotalAttack() - effectiveAtk(c) : 0) >= this.state.lp[1]
      ? 1000 : 0) + boost + Number(direct) * 100;
  }

  private forceStrixUseful(): boolean {
    return !this.memory.drawLocked && this.cards.some(c => c.controller === 0 && c.location === DECK &&
      (c.code === C.raiderWing || c.code === C.zephyros) &&
      (c.code === C.raiderWing && this.affordable(HAND) || c.code === C.zephyros &&
        this.ownHand.some(x => x.code === C.tornScales)));
  }

  private scoreExtraSummon(code: number): { score: number; reason: string } {
    const oppBest = this.oppBestAttack();
    const ownTotal = this.ownHand.length + this.ownMZ.length + this.ownSZ.length;
    const oppTotal = this.oppHandCount() + this.oppMZ.length + this.oppSZ.length;

    // 1. Gagaga Cowboy lethal burn!
    if (code === C.cowboy) {
      if (!this.memory.opponentDamageLocked && (this.state.lp[1] ?? 8000) <= 800) return { score: 970, reason: 'xyz-cowboy-lethal' };
      return { score: -120, reason: 'xyz-cowboy-skip' };
    }
    // 2. Utopia -> Utopia ONE -> Utopia the Lightning ladder!
    if (code === C.utopiaLightning) {
      return { score: 955, reason: 'xyz-utopia-lightning' };
    }
    if (code === C.utopiaOne) {
      // Only rank-up Utopia into Utopia ONE if we have Lightning in Extra Deck!
      if (this.ownExtra.some(e => e.code === C.utopiaLightning) && this.hasOwnXyz(C.utopia)) {
        const needsLightning = this.state.phase === MAIN1 && this.oppMZ.some(c => battleStat(c) >= 2500 && battleStat(c) < 5000);
        const twoMoreSummons = this.memory.summonTax([EXTRA]) * 2;
        return { score: needsLightning && twoMoreSummons > 0 ? 950 : 960, reason: 'xyz-utopia-one-bridge' };
      }
      return { score: -150, reason: 'xyz-utopia-one-no-lightning' };
    }
    if (code === C.utopia) {
      const hasLightning = this.ownExtra.some(e => e.code === C.utopiaLightning);
      if (this.state.turn >= 2 && this.state.phase === MAIN1 && hasLightning && oppBest >= 2450 && oppBest < 5000) {
        return { score: 865, reason: 'xyz-utopia-for-lightning' };
      }
      return { score: -140, reason: 'xyz-utopia-skip' };
    }
    // 3. Exciton Knight board wipe when behind
    if (code === C.exciton) {
      if (this.state.turn >= 2 && oppTotal > ownTotal && this.wipeWorthwhile({ code, controller: 0, location: EXTRA })) {
        return { score: 875, reason: 'xyz-exciton-wipe' };
      }
      return { score: -130, reason: 'xyz-exciton-skip' };
    }
    // 4. AA-ZEUS in Main2 after battle!
    if (code === C.zeus) {
      if (this.state.phase === MAIN2 && this.ownMZ.some(x => zeusBase(x) &&
          zeusGain(this.cards, x, y => this.ownFieldValue(y)) >= 85)) {
        return { score: 860, reason: 'xyz-zeus' };
      }
      return { score: -80, reason: 'xyz-zeus-hold' };
    }
    // 5. FNo.0 Utopic Draco Future
    if (code === C.utopicDraco) return { score: 945, reason: 'xyz-draco-future' };
    if (code === C.utopicFuture) {
      if (this.ownExtra.some(e => e.code === C.utopicDraco) && this.ownMZ.filter(isXyz).length >= 2) {
        // Don't eat Redoer with trap material unless we have another Xyz pair
        const nonRedoerXyz = this.ownMZ.filter(m => isXyz(m) && m.code !== C.redoer).length;
        if (nonRedoerXyz >= 2) return { score: 810, reason: 'xyz-utopic-future' };
      }
      return { score: -120, reason: 'xyz-utopic-future-hold' };
    }
    // 6. Dark Rebellion when opponent has a big beatstick and we don't have Lightning
    if (code === C.darkRebellion) {
      if (this.state.turn >= 2 && this.state.phase === MAIN1 && oppBest >= 2450 && !this.ownExtra.some(e => e.code === C.utopiaLightning)) {
        return { score: 830, reason: 'xyz-dark-rebellion-beat' };
      }
      return { score: -120, reason: 'xyz-dark-rebellion-skip' };
    }
    // 7. Time Thief Redoer (#1 core boss!)
    if (code === C.redoer) {
      if (!this.hasOwnXyz(C.redoer)) return { score: 855, reason: 'xyz-redoer-primary' };
      if (this.isOwnMainLevel4Count() >= 2 && this.hasOwnXyz(C.perpetua)) return { score: 620, reason: 'xyz-redoer-second' };
      return { score: -60, reason: 'xyz-redoer-dup' };
    }
    // 8. Time Thief Perpetua (#2 core engine alongside Redoer!)
    if (code === C.perpetua) {
      if (this.hasOwnXyz(C.redoer) && !this.hasOwnXyz(C.perpetua)) {
        return { score: 845, reason: 'xyz-perpetua-pair' };
      }
      if (!this.hasOwnXyz(C.perpetua) && this.ownGY.some(c => c.code === C.redoer)) {
        return { score: 840, reason: 'xyz-perpetua-revive-redoer' };
      }
      return { score: -70, reason: 'xyz-perpetua-hold' };
    }
    // 9. Modern R4 / Link toolbox
    if (code === C.doubleBarrel) {
      if (this.hasOwnXyz(C.redoer) && !this.hasOwnXyz(C.doubleBarrel)) return { score: 790, reason: 'xyz-double-barrel' };
      return { score: 560, reason: 'xyz-double-barrel-backup' };
    }
    if (code === C.tornadoDragon) {
      if (this.oppSZ.length >= 2 && !this.hasOwnXyz(C.tornadoDragon)) return { score: 825, reason: 'xyz-tornado-backrow' };
      return { score: -80, reason: 'xyz-tornado-skip' };
    }
    if (code === C.dweller) {
      if (this.hasOwnXyz(C.redoer) && !this.hasOwnXyz(C.dweller)) return { score: 780, reason: 'xyz-dweller' };
      return { score: -60, reason: 'xyz-dweller-hold' };
    }
    if (code === C.baguoska) {
      if (this.state.turn === 1 && !this.hasOwnXyz(C.redoer) && this.ownHand.length <= 2) return { score: 770, reason: 'xyz-baguoska-planb' };
      return { score: -110, reason: 'xyz-baguoska-skip' };
    }
    if (code === C.forceStrix) {
      if (!this.hasOwnXyz(C.forceStrix) && this.forceStrixUseful()) return {
        score: this.isOwnMainLevel4Count() === 2 && this.hasOwnXyz(C.redoer) ? 852 : 835, reason: 'xyz-force-strix' };

      return { score: -80, reason: 'xyz-force-strix-dup' };
    }
    if (code === C.bardiche) {
      if (!this.ownMZ.some(m => m.code === C.bardiche) && this.linkPlan(code) &&
          this.cards.some(x => x.controller === 0 && x.location === DECK && (phantomKnights.has(x.code) || x.code === C.fogBlade))) return { score: 820, reason: 'link-bardiche' };
      return { score: -120, reason: 'link-bardiche-hold' };
    }
    if (code === C.ipMasquerena) {
      if (!this.ownMZ.some(m => m.code === C.ipMasquerena) && this.linkPlan(code) &&
          (this.hasOwnXyz(C.redoer) && this.ownExtra.some(x => x.code === C.spLittleKnight) ||
            this.pkBridgeAvailable() && this.pkBridgeHasThirdBody() && this.isOwnMainLevel4Count() < 2)) {
        return { score: 740, reason: 'link-ip' };
      }
      return { score: -120, reason: 'link-ip-hold' };
    }
    if (code === C.spLittleKnight) {
      const bridge = this.pkBridgeAvailable() && this.isOwnMainLevel4Count() < 2 && this.pkBridgeHasThirdBody();
      if (bridge && this.linkPlan(code)) return { score: 820, reason: 'sp-bridge-into-bardiche' };
      if (this.oppMZ.length + this.oppSZ.length >= 1 && this.linkPlan(code) && this.isOwnMainLevel4Count() < 2) {
        return { score: 785, reason: 'link-sp' };
      }
      return { score: -150, reason: 'link-sp-protect-xyz' };
    }
    if (code === C.accesscode) {
      const plan = this.linkPlan(code);
      if (this.state.turn >= 2 && plan && this.oppMZ.length + this.oppSZ.length >= 1)
        return { score: 850, reason: 'link-accesscode' };
      return { score: -100, reason: 'link-accesscode-hold' };
    }
    if (code === C.cherubini) return this.pkBridgeAvailable() && !this.ownMZ.some(x => x.code === C.cherubini) &&
      this.linkPlan(code) && this.isOwnMainLevel4Count() < 2 && this.pkBridgeHasThirdBody() ? { score: 840, reason: 'cherubini-pk-bridge' } :
      { score: -120, reason: 'cherubini-hold' };
    if (code === C.crazyBox) return { score: -300, reason: 'never-crazybox' };

    return { score: 400, reason: `extra-${code}` };
  }

  private battleCommand(choices: Choice[]): Decision {
    let bestChoice = choices[choices.length - 1]!;
    let bestScore = -1e9;
    let bestReason = 'battle-pass';

    for (const ch of choices) {
      const c = ch.card;
      if (ch.label === L.main2) {
        // 0 score so any profitable attack beats entering Main2 (prevents turn_limit stalls!)
        if (0 > bestScore) { bestScore = 0; bestChoice = ch; bestReason = 'to-main2'; }
        continue;
      }
      if (ch.label === L.end) {
        if (-5 > bestScore) { bestScore = -5; bestChoice = ch; bestReason = 'end-battle'; }
        continue;
      }
      if (ch.label === L.attack && c) {
        const attacker = this.ownMZ.find(x => x.code === c.code && sameSlot(x, c)) ?? c;
        const atk = effectiveAtk(attacker);
        const direct = !this.memory.directAttackLock && (!this.oppMZ.length || c.direct);
        const bestKill = Math.max(-3000, ...this.oppMZ.map(m => this.battleScore(attacker, m)));
        const score = Math.max(direct && atk > 0 && !this.memory.opponentDamageLocked ?
          atk >= this.state.lp[1] ? 15000 : 500 + atk / 10 : -3000, bestKill);
        const reason = direct && score > bestKill ? 'direct-attack' : 'battle-matchup';
        if (score > bestScore) {
          bestScore = score;
          bestChoice = ch;
          bestReason = reason;
        }
        continue;
      }
      if (ch.label === L.activate && c) {
        const sc = this.scoreQuickActivate(c, descIndex(c.code, ch.descriptionId ?? c.description));
        if (sc.score > bestScore) {
          bestScore = sc.score;
          bestChoice = ch;
          bestReason = sc.reason;
        }
      }
    }

    if (bestScore <= 0 && bestChoice.label === L.attack) {
      const required = publicRequiredAttack(choices, ch => ch.card ?
        Math.max(-10000, ...this.oppMZ.map(m => this.battleScore(ch.card!, m))) : -10000);
      if (required) bestChoice = required;
    }
    this.recordChoice(bestChoice);
    return this.decide(`battle:${bestReason}`, { value: bestChoice.value });
  }

  private chainCommand(choices: Choice[]): Decision {
    const passChoice = choices.find(ch => ch.label === L.pass || ch.value === -1);
    let bestChoice = passChoice ?? choices[choices.length - 1]!;
    let bestScore = 0;
    let bestReason = 'pass-chain';

    for (const ch of choices) {
      if (ch.label === L.pass || ch.value === -1) continue;
      if (!ch.card) continue;
      const c = publicSelectionDetails(ch.card, this.cards);
      const d = descIndex(c.code, ch.descriptionId ?? c.description);
      const { score, reason } = this.scoreQuickActivate(c, d);
      if (score > bestScore) {
        bestScore = score;
        bestChoice = ch;
        bestReason = reason;
      }
    }

    this.recordChoice(bestChoice);
    return this.decide(`chain:${bestReason}`, { value: bestChoice.value });
  }

  private scoreQuickActivate(c: Card, d: number): { score: number; reason: string } {
    const code = c.code;
    const loc = c.location ?? 0;
    const lastChain = this.memory.chain[this.memory.chain.length - 1];
    const oppChaining = !!lastChain && lastChain.player === 1 && !lastChain.negated;
    const ownChaining = !!lastChain && lastChain.player === 0;
    if ((c.status ?? 0) & 1 || this.memory.namedNegations.active(code, this.state.turn))
      return { score: -100, reason: 'disabled-effect' };
    const from = this.knownSummonSource(c, d);
    if (from !== undefined && !this.affordable(from)) return { score: -100, reason: 'preserve-draw-budget' };
    const ownNegateAlreadyOnChain = this.memory.chain.some(e => e.player === 0 && !e.negated && COUNTER_TRAPS.has(e.code));

    // --- Mandatory / Free Positive Triggers ---
    // Redoer Standby Phase steal (desc 0): ALWAYS!
    if (code === C.redoer && d === 0) {
      return { score: 950, reason: 'redoer-standby-steal' };
    }
    // Perpetua Standby Phase revive (desc 0): ALWAYS if space!
    if (code === C.perpetua && d === 0) {
      if (this.ownMZ.filter(x => (x.sequence ?? 0) < 5).length < 5 && this.ownGY.some(x => TIMETHIEF_MONSTERS.has(x.code) ||
          x.code === C.redoer && this.memory.origins.has(address(x)))) return { score: 930, reason: 'perpetua-standby-revive' };
      return { score: -50, reason: 'perpetua-full' };
    }
    // Winder on-summon search!
    if (code === C.winder && loc === MZ) {
      return { score: 940, reason: 'winder-search-trigger' };
    }
    // Adjuster trigger (hand SS or on-summon foolish)!
    if (code === C.adjuster) {
      return { score: 920, reason: 'adjuster-trigger' };
    }
    if (code === C.bardiche && loc === MZ && d === 0) {
      return [...this.oppMZ, ...this.oppSZ].some(x => this.bardichePopValue(x) >= 35) ?
        { score: 910, reason: 'bardiche-xyz-destroy' } : { score: -80, reason: 'bardiche-no-pop' };
    }
    if (code === C.utopicDraco && loc === MZ && d === 1) {
      const monster = oppChaining && (lastChain.location !== SZ) &&
        Boolean((printedType(lastChain.code) ?? this.cards.find(x => x.code === lastChain.code)?.type ?? 0) & MONSTER);
      if (!monster || ownNegateAlreadyOnChain || publicActivationNegationProtected(lastChain))
        return { score: -100, reason: 'draco-hold-negate' };
      const steal = lastChain.location === MZ && this.oppMZ.some(x =>
        x.code === lastChain.code && x.sequence === lastChain.sequence && isFaceUp(x));
      const priority = assessPublicEffect(lastChain, this.hasUtilityFrame()).priority;
      return steal || priority >= 55 ? { score: 855 + Math.min(100, priority) + (steal ? 25 : 0), reason: 'draco-monster-negate' } :
        { score: -80, reason: 'draco-save-material' };
    }
    if (code === C.spLittleKnight && loc === MZ && d === 0) {
      if ([...this.oppMZ, ...this.oppSZ, ...this.oppGY].some(x => this.spBanishValue(x) >= (x.location === GY ? 65 : 1))) {
        return { score: 925, reason: 'sp-on-summon-banish' };
      }
    }
    if (code === C.spLittleKnight && loc === MZ && d === 1) {
      const allies = this.ownMZ.filter(x => isFaceUp(x) && publicMonsterTargetable(x, this.hasUtilityFrame()));
      const rivals = this.oppMZ.filter(x => isFaceUp(x) && publicMonsterTargetable(x, this.hasUtilityFrame()));
      if (oppChaining && (allies.filter(x => this.threatened(x)).length >= 2 || allies.length && rivals.length &&
          (allies.some(x => this.threatened(x)) || this.state.turnPlayer === 1 && rivals.length >= 2)))
        return { score: 860, reason: 'sp-temporary-banish' };
    }
    if (code === C.ipMasquerena && loc === MZ && this.state.turnPlayer === 1 && this.state.phase === MAIN1) {
      if (this.ownExtra.some(x => x.code === C.spLittleKnight) && this.linkPlan(C.spLittleKnight, c) &&
          (this.threatened(c) || this.oppMZ.some(x => isFaceUp(x) && publicFieldRemovalValue(x, undefined,
            { cards: this.cards, mode: 'banish' }) >= 80))) return { score: 850, reason: 'ip-into-sp' };
    }
    if (code === C.accesscode && loc === MZ) {
      if (d === 0 && [...this.ownMZ, ...this.ownGY].some(x => isLink(x) && !sameSlot(x, c)))
        return { score: 965, reason: 'accesscode-gain-attack' };
      if (d === 1 && [...this.oppMZ, ...this.oppSZ].some(x => publicFieldRemovalValue(x, undefined,
          { cards: this.cards, targeted: false, mode: 'destroy' }) >= 55))
        return { score: 895, reason: 'accesscode-remove-blocker' };
    }
    if (code === C.fogBlade && loc === GY && this.ownGY.some(x => phantomKnights.has(x.code) || x.code === C.bardiche) &&
        this.ownMZ.filter(x => (x.sequence ?? 0) < 5).length < 5 &&
        (this.state.turnPlayer === 0 && (this.ownGY.some(x => x.code === C.bardiche) ||
          this.pkBridgeAvailable() && this.isOwnMainLevel4Count() < 2) ||
          this.state.turnPlayer === 1 && (this.state.phase === END || !this.ownMZ.length && isBattlePhase(this.state.phase))))
      return { score: 780, reason: 'fog-blade-revive' };
    if (code === C.utopiaLightning && loc === MZ && d === 1) {
      const attacker = this.memory.attackingCard, mark = this.memory.attackTarget;
      const foeSlot = attacker?.controller === 0 && attacker.sequence === c.sequence ? mark :
        mark?.controller === 0 && mark.sequence === c.sequence ? attacker : undefined;
      const foe = foeSlot && this.oppMZ.find(x => x.controller === foeSlot.controller && x.sequence === foeSlot.sequence);
      const lethal = foe && !this.memory.opponentDamageLocked && ((foe.position ?? 1) & 1) &&
        effectiveAtk(c) - effectiveAtk(foe) < this.state.lp[1] && 5000 - effectiveAtk(foe) >= this.state.lp[1];
      if (foe && this.battlePower(c) > effectiveAtk(c) && this.battleScore(c, foe) > 0 &&
          (effectiveAtk(c) <= battleStat(foe) || lethal))
        return { score: 950, reason: 'lightning-damage-calculation' };
      return { score: -90, reason: 'lightning-save-materials' };
    }
    // Phantom Knights Torn Scales GY revive!
    if (code === C.tornScales && loc === GY && this.ownMZ.length < 5) {
      return { score: 905, reason: 'torn-scales-gy-revive' };
    }
    // Trick Clown GY revive!
    if (code === C.trickClown && loc === GY) {
      if ((this.state.lp[0] ?? 8000) > 1200 && this.ownMZ.length < 5) {
        return { score: 910, reason: 'trick-clown-revive' };
      }
      return { score: -100, reason: 'trick-clown-low-lp' };
    }
    // Chronocorder GY SS when Xyz leaves field by effect!
    if (code === C.chronocorder && loc === GY) {
      if (this.ownMZ.length < 5) return { score: 890, reason: 'chrono-gy-revive' };
      return { score: -50, reason: 'chrono-full' };
    }
    // Regulator GY SS when Xyz destroyed by battle!
    if (code === C.regulator && loc === GY) {
      if (this.ownMZ.length < 5) return { score: 885, reason: 'regulator-gy-revive' };
      return { score: -50, reason: 'regulator-full' };
    }
    // Parallel eXceed hand SS!
    if (code === C.parallelExceed && loc === HAND) {
      return { score: 915, reason: 'parallel-exceed-ss' };
    }
    // Utopia attack negate (only if opponent's attack would kill Utopia or deal lethal)
    if (code === C.utopia && loc === MZ) {
      const atk = this.memory.attackingCard;
      if (atk && atk.controller === 1 && (atk.attack >= 2500 || atk.attack >= (this.state.lp[0] ?? 8000))) {
        return { score: 820, reason: 'utopia-negate-attack' };
      }
      return { score: -50, reason: 'utopia-save-mat' };
    }

    // --- Counter Traps & Summon/Effect Negation ---
    // Time Thief Retrograde (negate Spell/Trap activation & attach to Time Thief Xyz!)
    if (code === C.retrograde) {
      if (oppChaining && !ownNegateAlreadyOnChain && !publicActivationNegationProtected(lastChain)) {
        return { score: 900, reason: 'retrograde-negate-st' };
      }
      return { score: -100, reason: 'retrograde-skip-own' };
    }
    // Solemn Strike (1500 LP: negate monster effect or SS)
    if (code === C.solemnStrike) {
      if (ownChaining || ownNegateAlreadyOnChain) return { score: -100, reason: 'strike-skip' };
      if ((this.state.lp[0] ?? 8000) <= 1500) return { score: -200, reason: 'strike-no-lp' };
      if (oppChaining && !publicActivationNegationProtected(lastChain)) {
        const val = assessPublicEffect(lastChain).priority;
        if (val >= 15 || this.state.turnPlayer === 1) return { score: 860 + val, reason: 'strike-negate-eff' };
      }
      if (!lastChain && this.state.turnPlayer === 1) {
        // Negating an inherent Special Summon!
        return { score: 870, reason: 'strike-negate-ss' };
      }
      return { score: -50, reason: 'strike-hold' };
    }
    // Solemn Warning (2000 LP: negate summon or SS effect)
    if (code === C.solemnWarning) {
      if (ownChaining || ownNegateAlreadyOnChain) return { score: -100, reason: 'warning-skip' };
      if ((this.state.lp[0] ?? 8000) <= 2000) return { score: -200, reason: 'warning-no-lp' };
      if (oppChaining && !publicActivationNegationProtected(lastChain)) {
        return { score: 845, reason: 'warning-negate-eff' };
      }
      if (!lastChain && this.state.turnPlayer === 1) {
        return { score: 855, reason: 'warning-negate-summon' };
      }
      return { score: -50, reason: 'warning-hold' };
    }
    // Solemn Judgment (half LP: negate S/T or summon)
    if (code === C.solemnJudgment) {
      if (ownChaining || ownNegateAlreadyOnChain) return { score: -100, reason: 'judgment-skip' };
      if (oppChaining && !publicActivationNegationProtected(lastChain)) {
        const clears = publicEffectClearsBoard(lastChain) || publicEffectClearsBackrow(lastChain);
        if (clears) return { score: 890, reason: 'judgment-stop-wipe' };
        const val = assessPublicEffect(lastChain).priority;
        if (val >= 20 || (this.state.lp[0] ?? 8000) >= 3000) return { score: 810 + val, reason: 'judgment-negate-st' };
        return { score: -30, reason: 'judgment-save-lp' };
      }
      if (!lastChain && this.state.turnPlayer === 1) {
        return { score: 825, reason: 'judgment-negate-summon' };
      }
      return { score: -50, reason: 'judgment-hold' };
    }
    // Thunder King Rai-Oh (tribute to negate opponent's inherent SS)
    if (code === C.raiOh && loc === MZ) {
      if (this.state.turnPlayer === 1 && !lastChain) {
        return { score: 780, reason: 'raioh-negate-ss' };
      }
      return { score: -100, reason: 'raioh-keep-floodgate' };
    }

    // --- Shared Handtraps & Quick Spells ---
    if (HANDTRAPS.has(code)) {
      if (code === C.maxx && (this.memory.ownTax || this.memory.drawLocked ||
          (this.state.phase === MAIN2 || this.state.phase === END) &&
          !this.memory.chain.some(e => e.owner === 1 && !e.disabled && publicEffectSpecialSummons(e)))) return { score: -100, reason: 'reserve-maxx' };
      const frame = this.hasUtilityFrame();
      if (code === DRAW_HAND_TRAPS.nyalus && this.state.phase > MAIN1 && !this.memory.chain.some(e =>
        e.owner === 1 && !e.disabled && (publicEffectRevivesFromGrave(e) ||
          (e.location === GY || e.location === BANISHED) && publicEffectSummonsSource(e) && publicEffectSpecialSummons(e))))
        return { score: -70, reason: 'hold-nyalus-in-late-window' };
      const draw = drawHandTrapScore(c, frame, { drawLocked: this.memory.drawLocked, ownDrawTaxActive: this.memory.ownTax,
        opponentDrawTaxActive: this.memory.drawTaxes.size > 0, canContinueWithoutSearch: this.hasOwnTimeThiefXyz() });
      if (draw !== undefined) return { score: draw > 0 ? 700 + draw : -70, reason: 'draw-handtrap-window' };
      if (ownChaining) return { score: -100, reason: 'ht-skip-own' };
      const score = standardHandTrapScore(c, frame, {
        stopDraw: () => this.canStartRegulator() || this.isOwnMainLevel4Count() >= 2,
        protectBoard: this.hasOwnXyz(),
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
      }) ?? additionalHandTrapScore(c, frame) ?? -1;
      if (score > 0) return { score: 700 + score, reason: `ht-${code}` };
      return { score: -50, reason: `ht-hold-${code}` };
    }
    if (code === C.called) {
      const target = this.calledTarget(c);
      if (target) return { score: 830, reason: 'called-by-grave' };
      return { score: -60, reason: 'called-hold' };
    }

    // --- Time Thief Quick Effects ---
    // Redoer Quick Effect (desc 1)
    if (code === C.redoer && d === 1) {
      const mk = this.materialKinds(c);
      const oppFaceUp = this.oppMZ.some(isFaceUp) || this.oppSZ.some(isFaceUp);

      // 1) Opponent is about to clear board / target Redoer / lethal attack -> Dodge with monster material (and bounce if trap!)
      const intent = this.detachIntent(c);
      const dangerChain = intent.monster;
      const underLethalAttack = dangerChain && isBattlePhase(this.state.phase);
      if (dangerChain || underLethalAttack) {
        if (mk.monster || (mk.trap && oppFaceUp)) {
          return { score: 850, reason: 'redoer-dodge-or-disrupt' };
        }
      }
      // 2) Opponent's turn with TRAP material -> non-target spin top of deck!
      if (this.state.turnPlayer === 1 && mk.trap && oppFaceUp) {
        const strongOpp = this.oppMZ.some(m => isFaceUp(m) && (effectiveAtk(m) >= 1800 || isXyz(m) || isLink(m) || (m.type ?? 0) & EXTRA_TYPES));
        const strongST = this.oppSZ.some(s => isFaceUp(s));
        if (strongOpp || strongST || isBattlePhase(this.state.phase) || this.state.phase === END) {
          return { score: 800, reason: 'redoer-trap-spin' };
        }
      }
      // 3) End Phase of opponent's turn with SPELL material -> free draw 1!
      if (this.state.turnPlayer === 1 && this.state.phase === END && mk.spell && intent.spell) {
        return { score: 740, reason: 'redoer-end-draw' };
      }
      // 4) Don't banish Redoer needlessly on own turn or empty board!
      return { score: -80, reason: 'redoer-hold' };
    }

    // Perpetua Quick Effect (desc 1): attach Time Thief card from deck to Redoer/Double Barrel!
    if (code === C.perpetua && d === 1) {
      const plan = this.attachPlan(c);
      return plan ? { score: 690 + plan.value / 2, reason: 'perpetua-load-missing-material' } :
        { score: -40, reason: 'perpetua-quick-hold' };
    }

    // Double Barrel Quick Effect (when opp activates an effect)
    if (code === C.doubleBarrel && oppChaining) {
      const mk = this.materialKinds(c);
      const plan = this.detachIntent(c);
      if (mk.trap && plan.trap || mk.spell && plan.spell || mk.monster && plan.monster && isBattlePhase(this.state.phase))
        return { score: 830, reason: 'double-barrel-disrupt' };
      return { score: -40, reason: 'double-barrel-hold' };
    }

    if (code === C.flyback) {
      const plan = this.attachPlan(c);
      if (plan && (loc === GY || this.state.turnPlayer === 1 || this.state.phase === END))
        return { score: plan.value >= 400 ? 935 : 670 + plan.value / 2, reason: 'flyback-material-and-grave-disruption' };
      return { score: -50, reason: 'flyback-hold' };
    }

    // Crackdown (steal opponent's strong face-up monster!)
    if (code === C.crackdown && loc === SZ) {
      if (this.ownMZ.length >= 5) return { score: -100, reason: 'crackdown-full' };
      const bestOpp = this.oppStrongestFaceUpMonster();
      if (bestOpp && this.state.turnPlayer === 1) {
        const worthStealing = effectiveAtk(bestOpp) >= 1800
          || ((bestOpp.type ?? 0) & EXTRA_TYPES) !== 0
          || isBattlePhase(this.state.phase)
          || this.oppMZ.length >= 2;
        if (worthStealing) return { score: 790, reason: 'crackdown-steal' };
      }
      return { score: -60, reason: 'crackdown-hold' };
    }

    // Fog Blade (negate opp monster)
    if (code === C.fogBlade && loc === SZ) {
      if (this.oppMZ.some(x => this.fogBladeValue(x) > 0)) {
        return { score: 785, reason: 'fogblade-negate' };
      }
      return { score: -60, reason: 'fogblade-hold' };
    }

    // Shade Brigandine on opp turn (emergency blocker or chain to backrow removal)
    if (code === C.shadeBrigandine && loc === SZ) {
      if (oppChaining && publicEffectClearsBackrow(lastChain) && this.ownMZ.length < 5) {
        return { score: 750, reason: 'shade-dodge-backrow-wipe' };
      }
      if (isBattlePhase(this.state.phase) && this.state.turnPlayer === 1 && this.ownMZ.length === 0) {
        return { score: 770, reason: 'shade-block-attack' };
      }
      return { score: -60, reason: 'shade-hold-own-turn' };
    }

    // Power Reserve (Trap on field)
    if (code === C.powerReserve && loc === SZ) {
      if (this.ownMZ.filter(x => (x.sequence ?? 0) < 5).length < 5 &&
          (this.state.turnPlayer === 1 && (isBattlePhase(this.state.phase) || this.state.phase === END) ||
            this.state.turnPlayer === 0 && this.isOwnMainLevel4Count() > 0)) {
        return { score: 730, reason: 'power-reserve-ss' };
      }
      return { score: -50, reason: 'power-reserve-hold' };
    }

    // Chronocorder on field (opp Battle Phase reflect damage!)
    if (code === C.chronocorder && loc === MZ && isBattlePhase(this.state.phase) && this.state.turnPlayer === 1) {
      const damage = this.incomingBattleDamage(c);
      if (damage > 0 && (damage >= this.state.lp[0] || damage >= this.state.lp[1] || damage >= 1200)) {
        return { score: 790, reason: 'chrono-reflect-damage' };
      }
      return { score: -50, reason: 'chrono-hold' };
    }

    // Bezel Ship on field (opp turn quick tribute to snipe GY)
    if (code === C.bezelShip && loc === MZ && this.state.turnPlayer === 1) {
      if (this.hasOwnTimeThiefXyz() && this.oppGY.length > 0 && (oppChaining || this.state.phase === END)) {
        return { score: 690, reason: 'bezel-quick-snipe-gy' };
      }
      return { score: -60, reason: 'bezel-quick-hold' };
    }

    // Abyss Dweller on opponent's turn!
    if (code === C.dweller && loc === MZ && this.state.turnPlayer === 1) {
      return { score: 850, reason: 'dweller-lock-gy' };
    }

    // Tornado Dragon on opponent's turn
    if (code === C.tornadoDragon && loc === MZ && this.state.turnPlayer === 1 && this.oppSZ.length > 0) {
      return { score: 775, reason: 'tornado-quick-pop' };
    }

    if (code === C.zeus && loc === MZ && d === 2) {
      return { score: this.materialKinds(c).count < 2 ? 875 : 700, reason: 'zeus-reload-material' };
    }
    if (loc === MZ && (code === C.exciton && this.wipeWorthwhile(c) ||
        code === C.zeus && zeusWipe(c, this.memory.chain, this.wipeWorthwhile(c)))) {
      return { score: 870, reason: 'xyz-net-positive-wipe' };
    }

    return { score: -50, reason: `chain-hold-${code}` };
  }

  private confirmation(): Decision {
    const description = this.prompt.description ?? this.prompt.card?.description;
    if (description === 30) {
      const attacker = this.memory.chosenAttacker;
      const live = attacker && this.ownMZ.find(c => cardKey(c) === cardKey(attacker));
      const yes = live !== undefined && (this.oppMZ.length === 0
        ? !this.memory.directAttackLock && !this.memory.opponentDamageLocked && effectiveAtk(live) > 0
        : this.oppMZ.some(c => this.battleScore(live, c) > 0));
      return this.decide('confirm-battle-replay', { value: Number(yes) });
    }
    if (description === C.zeus * 16)
      return this.decide('confirm-zeus-overlay', { value: Number(this.state.phase === MAIN2 && this.ownMZ.some(zeusBase)) });
    if (description === C.powerReserve * 16 + 2 ||
        description === 2 && this.selectionAction.code === C.powerReserve) {
      const yes = this.ownMZ.filter(c => (c.sequence ?? 0) < 5).length < 5 && this.reserveTargets().length > 0;
      return this.decide('confirm-power-reserve-recruit', { value: Number(yes) });
    }
    const code = this.prompt.code || this.prompt.card?.code || this.selectionAction.code;
    // Pot of Extravagance / Power Reserve follow-up SS / Winder / Redoer optional prompts -> yes!
    if (code === C.powerReserve || code === C.redoer || code === C.perpetua || code === C.winder || code === C.regulator) {
      return this.decide('confirm-yes', { value: 1 });
    }
    // Redoer / Exciton / Cowboy / Utopia Lightning -> yes
    if (code === C.utopiaLightning || code === C.trickClown || code === C.adjuster) {
      return this.decide('confirm-yes-core', { value: 1 });
    }
    return this.decide(`confirm-unrecognized:${code}:${description}`, { value: 0 });
  }

  private option(): Decision {
    const choices = this.prompt.choices ?? [];
    const code = this.prompt.code ?? this.memory.lastActionCode;
    if (!choices.length) throw new Error('SELECT_OPTION is missing choices');
    if (choices.length === 1) return this.decide('sole-effect-option', { value: choices[0].value });
    const pick = (descriptions: number[]) => descriptions.map(id => choices.find(c =>
      (c.descriptionId ?? Number(c.label)) === id)).find(c => c !== undefined);
    if (code === C.ipMasquerena) {
      const option = pick([C.spLittleKnight, C.accesscode].map(x => x * 16));
      if (option) return this.decide('ip-choose-link', { value: option.value });
    }

    // Pot of Extravagance: 0=banish 3 draw 1, 1=banish 6 draw 2 -> prefer 1 if Extra >= 6!
    if (code === C.extravagance && choices.length >= 2) {
      const preferred = this.ownExtraCount() >= 6 ? [1, 0] : [0, 1];
      const option = pick(preferred.map(d => code * 16 + d));
      if (option) return this.decide('option-extravagance', { value: option.value });
    }
    // Lightning Storm: 0=attack monsters, 1=backrow
    if (code === C.lightningStorm && choices.length >= 2) {
      const oppAtkCount = this.oppMZ.filter(m => isFaceUp(m) && ((m.position ?? 1) & 0x3) !== 0).length;
      const preferred = oppAtkCount >= this.oppSZ.length ? [0, 1] : [1, 0];
      const option = pick(preferred.map(d => code * 16 + d));
      if (option) return this.decide('option-lstorm', { value: option.value });
    }
    // Redoer: 0=Standby steal, 1=Quick detach
    if (code === C.redoer && choices.length >= 2) {
      const idx = this.state.phase === 2 ? 0 : 1; // Standby = 2
      const option = pick([code * 16 + idx, code * 16 + (1 - idx)]);
      if (option) return this.decide('option-redoer', { value: option.value });
    }
    // Perpetua: 0=Standby revive, 1=Quick attach
    if (code === C.perpetua && choices.length >= 2) {
      const idx = this.state.phase === 2 ? 0 : 1;
      const option = pick([code * 16 + idx, code * 16 + (1 - idx)]);
      if (option) return this.decide('option-perpetua', { value: option.value });
    }

    throw new Error(`Unsupported Time Thief effect options for ${code}`);
  }

  private position(): Decision {
    const code = this.prompt.code ?? this.prompt.card?.code ?? this.memory.lastActionCode;
    const opts = this.prompt.choices ?? [];
    const legalValues = opts.length > 0 ? opts.map(o => o.value) : [1, 4, 8, 2].filter(v => ((this.prompt.mode ?? 5) & v) !== 0);
    const has = (v: number) => legalValues.includes(v);

    let wanted = 1;
    // Cowboy: DEF to burn 800 when opponent LP <= 800!
    if (code === C.cowboy && !this.memory.opponentDamageLocked && (this.state.lp[1] ?? 8000) <= 800) {
      wanted = 4;
    } else if (code === C.baguoska) {
      wanted = 4;
    } else if (code === C.trickClown || code === C.shadeBrigandine || code === C.bezelShip || code === C.chronocorder || code === C.regulator || code === C.adjuster) {
      wanted = 4;
    } else if (code === C.perpetua && (this.state.turn === 1 || this.state.phase === MAIN2)) {
      wanted = 4;
    }

    const picked = [wanted, wanted === 1 ? 4 : 1, 8, 2].find(has) ?? legalValues[0] ?? 1;
    return this.decide(`pos-${picked}`, { value: picked });
  }

  private places(): Decision {
    const places = this.prompt.places ?? [];
    if (places.length === 0) return this.decide('place-empty', { indices: [] });
    const count = Math.max(1, this.prompt.count ?? 1);

    const scored = places.map((p, idx) => {
      let sc = p.controller === 0 ? 100 : 0;
      if (this.prompt.opcode === 24) {
        sc = (p.controller === 1 ? 100 : 0) + (p.location === MZ ? 30 : 0);
      } else if (p.location === MZ) {
        sc += p.sequence < 5 ? 40 : 10;
        const summon = this.ownExtra.find(c => c.code === (this.prompt.code || this.memory.lastActionCode));
        const darkXyz = summon && (isXyz(summon) || TIMETHIEF_XYZ.has(summon.code)) &&
          ((summon.attribute ?? (TIMETHIEF_XYZ.has(summon.code) ? 32 : 0)) & 32);
        if (p.controller === 0 && darkXyz && this.ownMZ.some(c => c.code === C.bardiche && isFaceUp(c) &&
            !((c.status ?? 0) & 1) && this.bardichePointsAt(c, p.sequence)) &&
            [...this.oppMZ, ...this.oppSZ].some(c => this.bardichePopValue(c) >= 35)) sc += 100;
      } else {
        const oppSameCol = this.oppSZ.some(s => !isFaceUp(s) && s.sequence === 4 - p.sequence);
        if (p.controller === 0 && this.memory.impermColumns.has(p.sequence)) sc -= 2000;
        sc += (p.sequence < 5 ? 40 : 0) + (oppSameCol ? -12 : 10);
      }
      return { idx, sc };
    });
    scored.sort((a, b) => b.sc - a.sc || a.idx - b.idx);
    return this.decide('place-select', { indices: scored.slice(0, Math.min(count, scored.length)).map(s => s.idx) });
  }

  private counters(): Decision {
    const count = this.prompt.count ?? 1;
    const cards = this.prompt.cards ?? [];
    const counts = cards.map(() => 0);
    let rem = count;
    for (let i = 0; i < cards.length && rem > 0; i++) {
      const avail = Math.max(0, cards[i]!.available ?? rem);
      const take = Math.min(avail, rem);
      counts[i] = take;
      rem -= take;
    }
    return this.decide('counters-select', { counts });
  }

  private selectSum(): Decision {
    const pool = this.prompt.cards ?? [];
    const indices = selectNativeSum(this.prompt, c =>
      this.scoreSelectCard(publicSelectionDetails(c, this.cards), this.selectionAction.code, H.synchro, pool),
    );
    if (indices) return this.decide('sum-select', { indices });
    if (this.prompt.cancelable) return this.decide('sum-no-legal-group', { cancel: true });
    throw new Error(`No legal SELECT_SUM group for target ${this.prompt.target}`);
  }

  private selectTributes(): Decision {
    const cards = this.prompt.cards ?? [];
    const indices = selectNativeTributes(this.prompt, card =>
      this.scoreSelectCard(publicSelectionDetails(card, this.cards), this.selectionAction.code, H.release, cards));
    if (indices) return this.decide('select-tributes', { indices });
    if (this.prompt.cancelable) return this.decide('tribute-no-legal-group', { cancel: true });
    throw new Error('No legal SELECT_TRIBUTE group within the card count limit');
  }

  private announcement(): Decision {
    const announce = this.prompt.announceCards ?? [];
    const pick = announce.find(c => c.code === C.ash) ?? announce[0];
    return this.decide('announce-card', { value: pick?.code ?? C.ash });
  }

  private selectCards(): Decision {
    const materialDetails = (c: Card) => c.location & OVERLAY ? this.materialDetail(c) : c;
    const cards = (this.prompt.cards ?? []).map(materialDetails);
    const selected = (this.prompt.selected ?? []).map(materialDetails);
    const min = Math.max(0, this.prompt.min ?? 1);
    const max = this.prompt.max ?? min;
    const hint = this.selectionHint;
    const action = this.selectionAction;
    const act = action.code;
    if (act === C.spLittleKnight && action.effect === 0 && expandFieldFirstSelection(this.prompt, hint))
      return this.decide('sp-expand-field-and-grave', { cancel: true });

    // opcode 26: MSG_SELECT_UNSELECT_CARD — MUST toggle ONE card per prompt, or { cancel: true } to finish!
    if (this.prompt.opcode === 26) {
      return this.selectToggleCard(cards, selected, min, max, act, hint);
    }

    if (cards.length === 0) return this.decide('select-empty', { indices: [] });

    const chosenAttacker = this.memory.chosenAttacker;
    const attacker = chosenAttacker && this.ownMZ.find(m => cardKey(m) === cardKey(chosenAttacker) && isFaceUp(m));
    if (this.prompt.opcode === 15 && attacker && (hint === 0 || hint === H.attack) && cards.every((c): c is Card & { sequence: number } => c.sequence !== undefined) &&
      isBattleAttackTargetPrompt(this.state.turnPlayer === 0, isBattlePhase(this.state.phase), this.memory.chain.length, min, max, cards)) {
      const ranked = cards.map((c, i) => ({ i, sc: this.battleScore(attacker,
        this.cards.find(x => x.code === c.code && sameSlot(x, c)) ?? c) })).sort((a, b) => b.sc - a.sc);
      return this.decide('select-battle-target', { indices: [ranked[0]!.i] });
    }

    // Special handling for Redoer material detachment (opcode 15 / 26):
    // Redoer allows detaching up to 1 monster, 1 spell, 1 trap (min=1, max=3)
    if ((act === C.redoer && this.selectionAction.effect === 1 || act === C.doubleBarrel) && cards.every(c => (c.location & OVERLAY) !== 0)) {
      const pick = this.selectDetachMaterials(cards, [], min, max);
      return this.decide('select-redoer-mats', { indices: pick });
    }

    // Score each candidate contextually
    const ranked = cards.map((c, i) => ({ i, c, sc: this.scoreSelectCard(c, act, hint, cards) }));
    ranked.sort((a, b) => b.sc - a.sc || a.i - b.i);

    let take = min;
    if (max > min) {
      // For multi-select (e.g. Regulator summons 2, or Startup GY attaches 3), take up to max positive ones
      while (take < max && take < ranked.length && ranked[take]!.sc > 0) {
        // For Regulator (summon 2 different names from deck), avoid duplicate codes
        if (act === C.regulator) {
          const pickedCodes = new Set(ranked.slice(0, take).map(r => r.c.code));
          if (pickedCodes.has(ranked[take]!.c.code)) break;
        }
        take++;
      }
    }

    // Special: Regulator MUST pick 2 different Time Thief monsters
    if (act === C.regulator && min === 2) {
      const chosen: number[] = [];
      const seenCodes = new Set<number>();
      for (const r of ranked) {
        if (!seenCodes.has(r.c.code)) {
          seenCodes.add(r.c.code);
          chosen.push(r.i);
          if (chosen.length === 2) break;
        }
      }
      if (chosen.length === 2) return this.decide('select-regulator-pair', { indices: chosen });
    }

    const indices = ranked.slice(0, Math.min(take, ranked.length)).map(r => r.i);
    if (act === C.spLittleKnight && this.selectionAction.effect === 1 && indices.length)
      this.memory.spFirst ??= cards[indices[0]];
    if (act === C.ipMasquerena && indices.length && cards[indices[0]].location === EXTRA) {
      const ip = this.ownMZ.find(x => x.code === C.ipMasquerena && x.sequence === action.sequence);
      if (action.intent) action.intent.linkMaterials = ip && this.linkPlan(cards[indices[0]].code, ip);
    }
    if (indices.length === 0 && min === 0 && this.prompt.cancelable) {
      return this.decide('select-cancel', { cancel: true });
    }
    return this.decide(`select-${act || 'generic'}`, { indices });
  }

  private selectDetachMaterials(cards: Card[], selected: Card[], min: number, max: number): number[] {
    const { code, sequence, intent } = this.selectionAction;
    const host = this.ownMZ.find(x => x.code === code && x.sequence === sequence);
    const want = intent?.detach ?? (host ? this.detachIntent(host) : {
      monster: false, spell: !this.hasExtravaganceRestriction() && !this.memory.drawLocked,
      trap: [...this.oppMZ, ...this.oppSZ].some(isFaceUp),
    });
    const kinds = [
      { test: isMonster, desired: want.monster, score: want.monster ? 300 : 20 },
      { test: isTrap, desired: want.trap, score: want.trap ? 240 : 70 },
      { test: isSpell, desired: want.spell, score: want.spell ? 200 : 40 },
    ];
    const ranked = kinds.flatMap(kind => {
      if (selected.some(kind.test)) return [];
      const candidates = cards.map((c, index) => ({ c, index })).filter(x => kind.test(x.c) && !selected.includes(x.c))
        .sort((a, b) => Number(b.c.code === C.bezelShip || b.c.code === C.trickClown) -
          Number(a.c.code === C.bezelShip || a.c.code === C.trickClown));
      return candidates.length ? [{ ...kind, index: candidates[0].index }] : [];
    }).sort((a, b) => b.score - a.score);
    const count = Math.min(max - selected.length, Math.max(min - selected.length, ranked.filter(x => x.desired).length));
    if (ranked.length < min - selected.length) throw new Error('Insufficient legal distinct material types');
    return ranked.slice(0, count).map(x => x.index);
  }

  private selectToggleCard(
    cards: Card[],
    selected: Card[],
    min: number,
    max: number,
    act: number,
    hint: number,
  ): Decision {
    if (this.prompt.finishable && ((this.prompt.max ?? 0) > 0 && selected.length >= max || !cards.length)) {
      return this.decide('toggle-finish', { cancel: true });
    }
    if ((act === C.redoer && this.selectionAction.effect === 1 || act === C.doubleBarrel) && cards.every(c => (c.location & OVERLAY) !== 0)) {
      const pick = this.selectDetachMaterials(cards, selected, min, max);
      if (pick.length) return this.decide('toggle-selected-material-type', { indices: [pick[0]] });
      if (this.prompt.finishable) return this.decide('toggle-detach-finish', { cancel: true });
      throw new Error('Native detach prompt cannot finish the chosen material types');
    }

    const wantMore = selected.length < min;
    if (this.prompt.finishable && (!wantMore || cards.length === 0 || (max > 0 && selected.length >= max))) {
      return this.decide('toggle-finish', { cancel: true });
    }
    if (cards.length === 0) {
      if (this.prompt.cancelable) return this.decide('toggle-cancel-empty', { cancel: true });
      throw new Error('SELECT_UNSELECT_CARD has no candidates and cannot finish');
    }
    const ranked = cards
      .map((c, i) => ({ i, c, sc: this.scoreSelectCard(c, act, hint, cards) }))
      .sort((a, b) => b.sc - a.sc || a.i - b.i);
    if (act === C.spLittleKnight && this.selectionAction.effect === 1)
      this.memory.spFirst ??= ranked[0].c;
    return this.decide(`toggle-${act || 'generic'}`, { indices: [ranked[0]!.i] });
  }

  private scoreSelectCard(c: Card, act: number, hint: number, all: Card[]): number {
    const code = c.code;
    const loc = c.location ?? 0;
    const { effect, sequence, intent } = this.selectionAction;

    if (hint === 533 && intent?.linkMaterials?.some(x => sameSlot(x, c))) return 13000;
    if (hint === H.discard || hint === H.release) {
      if (code === C.trickClown) return 980;
      if (code === C.bezelShip || code === C.chronocorder || code === C.zephyros || code === C.silentBoots || code === C.ancientCloak) return 920;
      if (HANDTRAPS.has(code)) return 150;
      return loc === MZ ? 400 - this.ownFieldValue(c) : 400;
    }

    if (act === C.raiderWing) {
      if (c.controller === 0 && loc === MZ && all.every(x => x.controller === 0 && x.location === MZ)) return this.wingHostScore(c);
      if (loc & OVERLAY) return this.wingMaterialScore(c);
    }

    if (act === C.called && c.controller === 1 && loc === GY) {
      const plan = intent?.called;
      return plan ? plan.target && sameSlot(plan.target, c) && plan.code === code ? 30000 :
        plan.code === code ? 15000 : -500 : publicGraveRemovalValue(c, this.hasUtilityFrame());
    }
    if (act === C.bardiche && hint === H.destroy) return this.bardichePopValue(c);
    if (act === C.fogBlade && loc === MZ) return this.fogBladeValue(c);
    if (act === C.powerReserve && c.controller === 0 && [HAND, DECK, GY].includes(loc) && reserveMachines.has(code)) {
      const cost = this.memory.summonTax([loc]);
      return (this.affordable(loc) ? 1000 : -5000) - cost * 300 +
        (code === C.bezelShip ? 90 : code === C.chronocorder ? 70 : code === C.tempwhaler ? 60 : 25) +
        (loc === GY ? 15 : loc === HAND ? -20 : 0);
    }
    if (act === C.zeus && c.location === MZ) return zeusMaterial(c);
    if (act === C.zeus && effect === 2 && c.controller === 0)
      return (loc === EXTRA ? 900 : loc === DECK ? 600 : 350) -
        (TIMETHIEF_XYZ.has(code) || code === C.utopicDraco || code === C.zeus ? 700 : 0);
    if (act === C.spLittleKnight) {
      if (hint === H.toField && loc === BANISHED && c.controller === 0) return this.ownFieldValue(c);
      if (effect === 1) {
        if (c.controller === 1) return this.memory.spFirst ? 8000 + publicFieldRemovalValue(c) : -5000;
        return Number(this.threatened(c)) * 10000 + Number(code === C.spLittleKnight) * 5000 - this.ownFieldValue(c);
      }
      return this.spBanishValue(c);
    }
    if (act === C.hack && isXyz(c) && c.controller === 0 && loc === MZ) return this.hackValue(c);
    if (act === C.fogBlade && c.controller === 0 && loc === GY)
      return code === C.bardiche ? 900 : code === C.tornScales ? 820 : code === C.ancientCloak ? 730 : 650;
    if ((act === C.bardiche || act === C.tornScales) && loc === DECK) {
      if (code === C.fogBlade && (act === C.bardiche || this.ownGY.some(x => phantomKnights.has(x.code)))) return 1020;
      if (code === C.shadeBrigandine && act === C.bardiche) return this.isOwnMainLevel4Count() === 1 && !this.hasOwnTrapInGY() ? 1060 : 820;
      if (code === C.ancientCloak) return 990;
      if (code === C.silentBoots) return 970;
      if (code === C.tornScales) return 950;
    }
    if (act === C.cherubini && loc === DECK) return code === C.ancientCloak ? 1000 :
      code === C.tornScales && this.ownGY.some(x => x.code === C.silentBoots || x.code === C.ancientCloak) ? 960 :
        code === C.silentBoots ? 900 : 500;
    if (act === C.ipMasquerena && loc === EXTRA) {
      const ip = this.ownMZ.find(x => x.code === C.ipMasquerena && x.sequence === sequence);
      return ip && this.linkPlan(code, ip) && code === C.spLittleKnight ? 12000 : -500;
    }
    if (act === C.accesscode && c.controller === 0 && isLink(c)) {
      if (effect === 0) return (c.link ?? 0) * 900;
      if (loc === GY) return 1200 - Number(code === C.spLittleKnight) * 160 + Number(code === C.cherubini) * 100;
      return -this.ownFieldValue(c);
    }
    const attach = intent?.attach;
    if (attach && (act === C.flyback || act === C.perpetua && effect === 1)) {
      if (c.code === attach.host.code && sameSlot(c, attach.host)) return 11000;
      if (c.code === attach.card.code && sameSlot(c, attach.card)) return 12000;
    }

    // 1. Selecting opponent's card to remove / bounce / negate / steal
    if (c.controller === 1 && (loc === MZ || loc === SZ)) {
      const mode: RemovalMode = act === C.redoer ? 'return' : act === C.powerReserve ? 'banish' : 'destroy';
      let sc = publicFieldRemovalValue(c, new Set(), { mode }) * 20 + (isFaceUp(c) ? effectiveAtk(c) / 100 : 10);
      if (act === C.darkRebellion) sc = effectiveAtk(c);
      if (act === C.crackdown || act === C.doubleBarrel) sc = effectiveAtk(c) + publicFieldRemovalValue(c, new Set(), { mode: 'return' }) * 25;
      return sc;
    }

    // 2. Selecting opponent's GY card (Bezel Ship / Flyback / Called by the Grave)
    if (c.controller === 1 && loc === GY) {
      if (act === C.bezelShip || act === C.flyback) {
        // Prefer stealing a TRAP (gives Redoer bounce!), then SPELL (gives draw!), then high-value GY threat!
        let sc = publicGraveRemovalValue(c) * 10;
        if (isTrap(c)) sc += 300;
        else if (isSpell(c)) sc += 180;
        return sc;
      }
      return publicGraveRemovalValue(c) * 20;
    }

    // 3. Regulator summoning 2 from Deck
    if (act === C.regulator && loc === DECK) {
      if (code === C.winder) return 1000;
      if (code === C.bezelShip) return 900;
      if (code === C.adjuster) return 880;
      if (code === C.chronocorder) return 800;
      if (code === C.tempwhaler) return 750;
      return 500;
    }

    // 4. Winder searching Deck
    if (act === C.forceStrix && loc === DECK) return code === C.raiderWing ? 1000 : code === C.zephyros ? 800 : 200;
    if (act === C.winder && loc === DECK) {
      const hasOtherTTInHand = this.ownHand.some(h => TIMETHIEF_MONSTERS.has(h.code));
      const canMakeXyzNow = this.hasOwnTimeThiefXyz()
        || this.isOwnMainLevel4Count() >= 2
        || this.ownHand.some(h => h.code === C.shadeBrigandine && !this.hasOwnTrapInGY())
        || this.ownGY.some(g => g.code === C.bezelShip && this.hasOwnXyz());
      if (code === C.startup && hasOtherTTInHand && this.memory.usedStartupTurn !== this.state.turn && !this.ownHand.some(h => h.code === C.startup)) {
        return 970;
      }
      if (code === C.retrograde && canMakeXyzNow && !this.ownHand.some(h => h.code === C.retrograde)) return 950;
      if (code === C.flyback && canMakeXyzNow && !this.ownHand.some(h => h.code === C.flyback)) return 880;
      if (code === C.powerReserve && !this.ownHand.some(h => h.code === C.powerReserve)) return 860;
      if (code === C.regulator && !canMakeXyzNow && !this.ownHand.some(h => h.code === C.regulator)) return 910;
      if (code === C.hack && canMakeXyzNow && !this.ownSZ.some(s => s.code === C.hack) && !this.ownHand.some(h => h.code === C.hack)) return 830;
      if (code === C.adjuster) return 810;
      if (code === C.regulator) return 790;
      if (code === C.bezelShip) return 760;
      return 500;
    }

    // 5. Perpetua / Flyback attaching from Deck to Redoer
    if ((act === C.perpetua || act === C.flyback) && loc === DECK) {
      const redoer = this.ownRedoer();
      const hasTrap = redoer ? this.materialKinds(redoer).trap : false;
      if (!hasTrap) {
        if (code === C.flyback) return 1000;
        if (code === C.powerReserve) return 980;
        if (code === C.retrograde) return 920;
      }
      if (code === C.startup) return 860;
      if (code === C.hack) return 820;
      if (code === C.bezelShip) return 760;
      return 500;
    }

    // 6. Selecting which own Xyz to receive material (Perpetua / Flyback / Bezel Ship / Startup GY)
    if (c.controller === 0 && loc === MZ && isXyz(c) && (act === C.perpetua || act === C.flyback || act === C.bezelShip || act === C.startup || act === C.hack)) {
      if (code === C.redoer) return 1000;
      if (code === C.doubleBarrel) return 900;
      if (code === C.perpetua) return 700;
      return 500 + effectiveAtk(c) / 100;
    }

    // 7. Perpetua Standby Phase revive from GY
    if (act === C.perpetua && loc === GY) {
      if (code === C.redoer) return this.hasOwnXyz(C.redoer) ? 850 : 1000;
      if (code === C.winder) return this.memory.drawLocked || this.memory.usedWinderSearchTurn === this.state.turn ? 850 : 980;
      if (code === C.adjuster) return 860;
      if (code === C.bezelShip) return 820;
      if (code === C.regulator) return 780;
      return 500;
    }

    // 8. Foolish Burial / Adjuster send from Deck to GY
    if ((act === C.foolish || act === C.adjuster) && loc === DECK) {
      if (code === C.trickClown && (this.state.lp[0] ?? 8000) > 1500) return 1000;
      if (code === C.bezelShip) return 920;
      if (code === C.chronocorder) return 860;
      if (code === C.zephyros) return 850;
      if (code === C.flyback) return 800;
      if (code === C.startup) return 780;
      return 500;
    }

    // 9. Startup SS from Hand
    if (act === C.startup && loc === HAND) {
      if (code === C.regulator && this.ownMZ.length === 0) return 1000;
      if (code === C.winder) return 950;
      if (code === C.adjuster) return 900;
      if (code === C.bezelShip) return 840;
      if (code === C.chronocorder) return 800;
      return 500;
    }

    // 10. Detaching Xyz material (general)
    if ((loc & OVERLAY) !== 0) {
      // ALWAYS prefer detaching Trick Clown (revives itself!) or Bezel Ship (revives itself!)
      if (code === C.trickClown) return 1000;
      if (code === C.bezelShip) return 950;
      if (code === C.chronocorder) return 880;
      if (code === C.zephyros || code === C.silentBoots || code === C.ancientCloak) return 860;
      // Preserve Trap/Spell materials on Redoer!
      if (isTrap(c)) return 100;
      if (isSpell(c)) return 200;
      return 500;
    }

    // 11. Selecting Xyz/Link materials on field (hint === H.xyz or general MZ)
    if (hint === H.xyz || (c.controller === 0 && loc === MZ && all.every(x => x.controller === 0 && x.location === MZ))) {
      // Strongly protect live Time Thief Xyz from being linked away!
      if (TIMETHIEF_XYZ.has(code) && this.materialKinds(c).count > 0) return -500;
      // Prefer keeping Rai-Oh on field if we have other lv4s!
      if (code === C.shadeBrigandine) return 1000;
      if (code === C.trickClown) return 980;
      if (code === C.chronocorder) return 940;
      if (code === C.bezelShip) return 920;
      if (code === C.photonThrasher) return 880;
      if (code === C.winder) return 850;
      if (code === C.adjuster) return 840;
      if (code === C.regulator) return 820;
      if (code === C.raiOh) return 200; // Keep Rai-Oh floodgate!
      if (isXyz(c)) return 100;
      return 600 - effectiveAtk(c) / 100;
    }


    return 500 - effectiveAtk(c) / 1000;
  }

  private fallback(): Decision {
    if (this.prompt.choices?.length) return this.decide('fallback-choice', { value: this.prompt.choices[0]!.value });
    if (this.prompt.cards?.length) {
      const min = Math.max(0, this.prompt.min ?? 1);
      return this.decide('fallback-cards', { indices: Array.from({ length: Math.min(min, this.prompt.cards.length) }, (_, i) => i) });
    }
    if (this.prompt.places?.length) return this.decide('fallback-place', { places: [this.prompt.places[0]!] });
    return this.decide('fallback-empty', { value: 0 });
  }
}

function ingestMessages(memory: Memory, messages: readonly Message[], extra: readonly number[], observedTurn: number) {
  let turn = observedTurn - messages.slice(memory.processedMessages).filter(msg => msg.opcode === 40).length;
  memory.resetTurn(turn);
  for (let i = memory.processedMessages; i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || typeof msg.raw !== 'string') continue;
    const op = msg.opcode ?? 0;
    const b = hexToBytes(msg.raw);
    if (op === 40) memory.resetTurn(++turn);
    const place = (i: number): PublicTarget => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2] });
    if (op === 2 && b.length >= 7 && b[1] === 3) memory.selectionHint = readU32(b, 3);
    if ([10, 11, 12, 16, 40, 74].includes(op)) memory.selectionHint = 0;
    if (op === 93 && b.length === 9) memory.equips.set(address(place(1)), place(5));
    if (op === 95 && b.length === 5) memory.equips.delete(address(place(1)));
    if (op === 54 && b.length === 9 && b[6] === SZ) memory.setBackrow.add(address(place(5)));
    if (op === 50 && b.length === 17) {
      const from = place(5), to = place(9);
      if (!sameSlot(from, to)) {
        const wasSpecial = memory.specialMonsters.delete(address(from));
        if (wasSpecial && from.location === MZ && to.location === MZ) memory.specialMonsters.add(address(to));
        memory.attacks.delete(address(from));
        memory.setBackrow.delete(address(from));
        memory.origins.delete(address(from));
        memory.equips.delete(address(from));
        memory.hackAttackers.delete(address(from));
        memory.foreignMaterials.delete(address(from));
        for (const [key, target] of memory.equips) if (sameSlot(target, from)) memory.equips.delete(key);
        if (to.controller === 0 && (to.location === MZ || to.location === GY)) memory.origins.set(address(to), from.location);
        if (from.controller === 1 && to.controller === 0 && (to.location & OVERLAY))
          memory.foreignMaterials.add(address({ ...to, location: MZ }));
      }
      if (to.location === SZ && (b[12] & 10)) memory.setBackrow.add(address(to));
    }
    if (op === 60 && b.length === 9 && b[5] === 0) memory.taxDraws += memory.summonTax([HAND], true);
    if (op === 62 && b.length === 9) {
      memory.specialMonsters.add(address(place(5)));
      if (b[5] === 0) memory.pendingOrigins.push(memory.origins.get(address(place(5))) ??
        (extra.includes(artworkCode(readU32(b, 1) & 0x7fffffff)) ? EXTRA : undefined));
    }
    if (op === 63 && memory.pendingOrigins.length) {
      memory.taxDraws += memory.summonTax(memory.pendingOrigins);
      memory.pendingOrigins.length = 0;
    }
    if (op === 72) memory.resolving = b[1];
    if (op === 83 && memory.resolving === undefined && b.length === 2 + b[1] * 4) {
      const link = memory.chain.at(-1);
      if (link) {
        const targets = [...(link.targets ?? [])];
        for (let offset = 2; offset < b.length; offset += 4) {
          const target = place(offset);
          if (!targets.some(t => sameSlot(t, target))) targets.push(target);
        }
        link.targets = targets;
      }
    }

    // MSG_CHAINING = 70 (raw[0] is opcode header!)
    if (op === 70 && b.length >= 17) {
      const code = artworkCode(readU32(b, 1) & 0x7fffffff);
      const location = b[6] ?? 0;
      const sequence = b[7] ?? 0;
      const owner = b[9] ?? 0;
      const desc = artworkDescription(readU32(b, 12));
      const index = b[16] ?? (memory.chain.length + 1);
      const effect = descIndex(code, desc);
      const pending = owner === 0 && code === memory.lastActionCode && effect === memory.lastActionDesc &&
        sequence === memory.lastActionSeq;
      memory.chain.push({
        index,
        player: owner,
        owner,
        code,
        card: code,
        effect,
        location,
        sequence,
        description: desc,
        negated: false,
        disabled: false,
        intent: pending ? { detach: memory.detach, attach: memory.attach, called: memory.called, linkMaterials: memory.linkMaterials } : {},
        key: `${index}:${code}:${location}:${sequence}`,
      });
    } else if (op === 73 && b.length >= 2) {
      // MSG_CHAIN_SOLVED = 73
      const idx = b[1] ?? 0;
      const link = memory.chain.find(e => e.index === idx);
      if (link && !link.disabled) {
        if (link.card === DRAW_HAND_TRAPS.droll) memory.drawLocked = true;
        if (isDrawTax(link.card)) {
          if (link.owner === 1) memory.drawTaxes.add(link.card);
          else memory.ownTax = true;
        }
        if (link.owner === 0 && link.card === C.spLittleKnight && link.effect === 0) memory.directAttackLock = true;
        if (link.owner === 0 && link.card === C.exciton) memory.opponentDamageLocked = true;
        if (link.owner === 0 && link.card === C.hack) {
          for (const t of link.targets ?? []) if (memory.foreignMaterials.has(address(t))) memory.hackAttackers.add(address(t));
        }
        if (link.owner === 1 && link.card === C.imperm && link.location === SZ && link.sequence !== undefined &&
          link.sequence < 5 && memory.setBackrow.has(address({ controller: 1, location: SZ, sequence: link.sequence })))
          memory.impermColumns.add(4 - link.sequence);
      }
      memory.resolving = undefined;
      memory.chain = memory.chain.filter(e => e.index !== idx);
    } else if (op === 74) {
      // MSG_CHAIN_END = 74
      memory.chain = [];
      memory.resolving = undefined;
    } else if ((op === 75 || op === 76) && b.length >= 2) {
      // MSG_CHAIN_NEGATED / MSG_CHAIN_DISABLED
      const idx = b[1] ?? 0;
      const entry = memory.chain.find(e => e.index === idx);
      if (entry) {
        entry.negated = true;
        entry.disabled = true;
      }
    } else if (op === 110 && b.length >= 9) {
      // MSG_ATTACK = 110 (raw[0] is opcode header!)
      const ac = b[1] ?? 0;
      const as = b[3] ?? 0;
      memory.attackingCard = { controller: ac, sequence: as, code: 0, attack: 0 };
      memory.attacks.add(address(place(1)));
      if (b[6]) {
        memory.attackTarget = { controller: b[5] ?? 0, sequence: b[7] ?? 0, code: 0 };
      } else {
        memory.attackTarget = null;
      }
    } else if (op === 41 || op === 112 || op === 114) {
      memory.chosenAttacker = undefined;
      memory.attackingCard = null;
      memory.attackTarget = null;
    }
  }
  memory.processedMessages = messages.length;
}

export class TimeThiefPilot {
  private readonly memory = new Memory();
  private readonly deck: { main: number[]; extra: number[] };

  constructor(deck: { main?: number[]; extra?: number[] } = {}) {
    this.deck = artworkDeck({ main: deck.main ?? [], extra: deck.extra ?? [] });
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state) return null;
    const normalizedMessages = artworkMessages(history as never);
    ingestMessages(this.memory, normalizedMessages as readonly Message[], this.deck.extra, state.turn);
    if (!state.prompt) return null;
    const view = artworkView(state as never) as unknown as State;
    // Enrich attackingCard attack value from current board
    if (this.memory.attackingCard) {
      const atkCard = (view.cards ?? []).find(
        c => c.controller === this.memory.attackingCard!.controller && c.location === MZ && c.sequence === this.memory.attackingCard!.sequence,
      );
      if (atkCard) {
        this.memory.attackingCard.code = atkCard.code;
        this.memory.attackingCard.attack = effectiveAtk(atkCard);
      }
    }
    return new Engine(view, this.memory, this.deck).answer();
  }

  status() {
    return { program: 'timethief' as const };
  }
}
