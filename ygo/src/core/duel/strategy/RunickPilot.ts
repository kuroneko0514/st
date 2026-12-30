import { CardPolicy } from './SharedCardPolicy.ts';
import { effectDisabled } from './SharedBreakerPolicy.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
// @ts-ignore Native Node execution requires .ts extensions and the root tsconfig omits allowImportingTsExtensions.
import { solveSelectSum as selectNativeSum } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import {
  calledEffectTarget, calledRevivalTargetInstance, drawHandTrapScore, drawInterruptionCounterTarget,
  expandFieldFirstSelection, graveInterruptionTargetValue, graveShuffleTargetValue, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import { isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';

export const RUNICK = {
  // Core Runick Spells
  fountain: 92107604,          // 神碑之泉 (Field Spell)
  tip: 31562086,               // 神碑的锋芒 (Search + Banish 1)
  freezingCurses: 30430448,    // 冰冻诅咒的神碑 (Negate monster + Banish 3)
  flashingFire: 68957034,      // 辉耀之炎的神碑 (Destroy SS monster + Banish 2)
  destruction: 94445733,       // 破坏的神碑 (Destroy S/T + Banish 4)
  slumber: 67835547,           // 微睡的神碑 (Protect/prevent attack + Banish 3)
  dispelling: 66712905,        // 解咒的神碑 (Discard opp hand + Banish 2)
  goldenDroplet: 20618850,     // 黄金之雫的神碑 (Opp draws 1 + Banish 4)
  smitingStorm: 93229151,      // 愤怒风暴的神碑 (Banish up to opp field count)

  // Core Runick Extra Deck Fusions
  hugin: 55990317,             // 神碑之翼 胡基 (Lv2 LIGHT Fairy - discard to search Fountain, protect destroy)
  munin: 92385016,             // 神碑之翼 穆宁 (Lv3 LIGHT Fairy - protect target, +1000 LP)
  geri: 28373620,              // 神碑之牙 格利 (Lv4 DARK Beast - recover non-QP Runick from GY, battle destroy pop)
  freki: 47219274,             // 神碑之牙 弗利基 (Lv5 DARK Beast - recover QP on battle)
  sleipnir: 74659582,          // 神碑之鬣 史莱普尼尔 (Lv9 LIGHT Beast - quick banish self+opp, summon token)

  // Stun Axis
  inspectorBoarder: 15397015,  // 冲浪检察官 (Lv4 LIGHT Machine)
  majestysFiend: 33746252,     // 威光魔人 (Lv6 LIGHT Fiend)
  dimensionalFissure: 81674782,// 次元的裂缝 (Continuous Spell)
  skillDrain: 82732705,        // 技能抽取 (Continuous Trap)
  tcboo: 24207889,             // 千查万别 (Continuous Trap)
  gozenMatch: 53334471,        // 御前试合 (Continuous Trap)
  rivalry: 90846359,           // 群雄割据 (Continuous Trap)
  soulDrain: 73599290,         // 灵魂抽取 (Continuous Trap)
  graveSuperancient: 83266092, // 超古代生物的墓场 (Continuous Trap)
  synchroZone: 60306277,       // 同调区域 (Continuous Trap)
  tyrantsTirade: 76721030,     // 暴君的暴言 (Continuous Trap)
  mysticMine: 76375976,        // 魔钟洞 (Field Spell)
  demiseOfTheLand: 48934760,   // 终焉之地 (Quick-Play Spell)
  metaverse: 89208725,         // 虚拟世界 (Normal Trap)
  cardOfDemise: 59750328,      // 削命的宝札 (Normal Spell)
  potOfDesires: 35261759,      // 强欲而贪欲之壶 (Normal Spell)
  skyStrikerEngage: 63166095,  // 闪刀起动-交闪 (Normal Spell)
  widowAnchor: 98338152,       // 闪刀机-黑寡妇抓锚 (Quick-Play Spell)
  beatCop: 99011763,           // 魔界的警逻课 死亡警察 (Link-2)
  potOfDuality: 98645731,      // 强欲而谦虚之壶 (Normal Spell - no SS lock)
  terraforming: 73628505,      // 星球改造 (Normal Spell)
  oneDayOfPeace: 33782437,     // 一时休战 (Normal Spell)
  radiantTyphoon: 20508881,    // 绚岚之见神 (Quick-Play Spell)
  mulcharmyFuwalos: 42141493,  // 欢聚友伴·茸茸长尾山雀 (Handtrap)
  bagooska: 90590303,          // No.41 泥睡魔兽 睡梦貘 (Rank 4)
  aggregator: 9940036,         // 分体论聚合员 (Rank 9)

  // Spright Axis
  sprightBlue: 76145933,       // 卫星闪灵·蓝色喷流灵
  sprightJet: 13533678,        // 卫星闪灵·喷流灵
  sprightRed: 75922381,        // 卫星闪灵·红色精灵
  sprightCarrot: 2311090,      // 卫星闪灵·萝卜精灵
  sprightStarter: 15443125,    // 卫星闪灵启辉器
  sprightSmashers: 88836438,   // 卫星闪灵粉碎者群集
  sprightDoubleCross: 68250822,// 卫星闪灵双人交叉金臂勾
  giganticSpright: 54498517,   // 巨大喷流卫星闪灵 (Rank 2)
  mannequinCat: 54191698,      // No.29 招财猫人偶 (Rank 2)
  onibimaru: 9486959,          // 神隐鬼火丸 (Rank 2)
  capshell: 76722334,          // 扭蛋魔壳 (Lv2)
  ipiria: 70744296,            // 虹蜥 (Lv2)
  sphereMode: 10000080,
  dimensionShifter: 91800273,
  cosmicCyclone: 8267140,
  cursedSeal: 58851034,
  darkBribe: 77538567,
  ghostSister: 60643553,
  lavaGolem: 102380,           // 熔岩魔神
  forbiddenDroplet: 24299458,  // 禁忌的一滴
  muckraker: 71607202,         // 魔界特派员 死亡主播 (Link-2)
  donna: 8728498,              // 空牙团的怀剑 唐娜 (Link-2)
  knightmareCerberus: 75452921,// 梦幻崩影·地狱犬 (Link-2)
  knightmareUnicorn: 38342335, // 梦幻崩影·独角兽 (Link-3)
  pitknightEarlie: 28776350,   // 虚空俏丽魔术师 (Link-2)
  unchainedAbomination: 29479265, // 破械双王神 来迎 (Link-4)

  // Naturia Axis
  naturiaCamellia: 29942771,   // 自然山茶 (Lv4 EARTH Plant Tuner)
  naturiaMoleCricket: 93454062,// 自然蝼蛄 (Lv1 EARTH Insect)
  naturiaSunflower: 7478431,   // 自然向日葵 (Lv2 EARTH Plant - monster negate)
  naturiaSacredTree: 3734202,  // 自然的神星树 (Continuous Trap - GY search)
  naturiaBlessing: 34813545,   // 自然的春风 (Quick-Play Spell - SS/Synchro)
  naturiaForest: 37322745,     // 自然之森 (Field Spell)
  foolishBurialGoods: 35726888,// 愚蠢的副葬 (Normal Spell)
  oneForOne: 2295440,          // 一对一 (Normal Spell)
  naturiaBeast: 33198837,      // 自然兽 (Lv5 Synchro - Spell negate)
  naturiaBarkion: 2956282,     // 自然木鳞龙 (Lv6 Synchro - Trap negate)
  aromaseraphyJasmine: 21200905, // 芳香炽天使-茉莉 (Link-2)
  linkuriboh: 41999284,        // 连接栗子球 (Link-1)

  // Bystial + Virtuous/Ecclesia Synchro Axis
  bystialLubellion: 32731036,  // 深渊之兽 赫界龙 (Lv8 LIGHT Dragon)
  bystialSaronir: 60242223,    // 深渊之兽 萨隆魔龙 (Lv6 DARK Dragon)
  bystialMagnamhut: 33854624,  // 深渊之兽 玛格巨龙 (Lv6 DARK Dragon)
  bystialDruiswurm: 6637331,   // 深渊之兽 德鲁伊鳞虫 (Lv6 DARK Dragon)
  bystialBaldrake: 72656408,   // 深渊之兽 巴尔德鸟龙兽 (Lv6 DARK Dragon)
  brandedRegained: 34090915,   // 复烙印 (Continuous Spell)
  guidingQuem: 45883110,       // 引导的圣女 奎姆 (Lv4 FIRE Spellcaster Tuner)
  incredibleEcclesia: 55273560,// 白之圣女 艾克莉西娅 (Lv4 LIGHT Spellcaster Tuner)
  goldenSwordsoul: 82489470,   // 轩辕之相剑师 (Lv4 LIGHT Spellcaster Tuner)
  keldo: 63542003,             // 宿神像 凯尔多 (Lv4 EARTH Fairy)
  mudora: 99937011,            // 剑神官 姆多拉 (Lv4 EARTH Fairy)
  coralDragon: 42566602,       // 瑚之龙 (Lv6 WATER Dragon Synchro Tuner)
  triEdgeMaster: 52445243,     // 三刃大师 (Lv6 LIGHT Warrior Synchro)
  scarlight: 80666118,         // 红莲魔龙·右红痕 (Lv8 DARK Dragon Synchro)
  baronne: 84815190,           // 鲜花女男爵 (Lv10 WIND Warrior Synchro)
  disPater: 27572350,          // 深渊之神兽 狄斯·帕忒耳 (Lv10 DARK Dragon Synchro)
  chengying: 96633955,         // 相剑大公-承影 (Lv10 WATER Wyrm Synchro)
  chaosAngel: 22850702,        // 混沌之双翼 (Lv10 DARK Fiend Synchro)
  legatia: 15982593,           // 骑士皇 雷加蒂娅 (Lv12 LIGHT Machine Synchro)

  // Generic Extra & Staples
  typhon: 93039339,            // 灾厄之星 提·丰
  spLittleKnight: 29301450,    // S:P小夜骑士
  ipMasq: 65741786,            // I:P百变莱娜
  apollousa: 4280258,          // 召命之神弓-阿波罗萨
  accesscode: 86066372,        // 访问码语者
  ash: 14558127,               // 灰流丽
  nibiru: 27204311,            // 原始生命态 尼比鲁
  imperm: 10045474,            // 无限泡影
  called: 24224830,            // 墓穴的指名者
  crossout: 65681983,          // 抹杀之指名者
  maxx: 23434538,              // 增殖的G
  veiler: 97268402,            // 效果遮蒙者
  droll: 94145021,             // 小丑与锁鸟
  ogre: 59438930,              // 幽鬼兔
  belle: 73642296,             // 屋敷童
} as const;

const C = RUNICK;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MONSTER = 0x1, SPELL = 0x2, TRAP = 0x4;
const FUSION = 0x40, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const STANDBY = 2, MAIN1 = 4, BATTLE_START = 8, BATTLE_STEP = 16, DAMAGE = 32, DAMAGE_CAL = 64, BATTLE = 128, MAIN2 = 256, END = 512;

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, xyz: 513, faceup: 514, equip: 518,
  overlay: 519, control: 520, confirm: 526, toField: 527, attack: 549,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

const RUNICK_QPS = new Set<number>([
  C.tip, C.freezingCurses, C.flashingFire, C.destruction, C.slumber,
  C.dispelling, C.goldenDroplet, C.smitingStorm,
]);
const RUNICK_FUSIONS = new Set<number>([C.hugin, C.munin, C.geri, C.freki, C.sleipnir]);
const SPRIGHT_MAIN = new Set<number>([C.sprightBlue, C.sprightJet, C.sprightRed, C.sprightCarrot]);
const BYSTIAL_LV6 = new Set<number>([C.bystialMagnamhut, C.bystialSaronir, C.bystialDruiswurm, C.bystialBaldrake]);
const NATURIA_MONSTERS = new Set<number>([C.naturiaCamellia, C.naturiaMoleCricket, C.naturiaSunflower]);
const FLOODGATES = new Set<number>([
  C.skillDrain, C.tcboo, C.gozenMatch, C.rivalry, C.soulDrain,
  C.graveSuperancient, C.synchroZone, C.tyrantsTirade,
]);
const HANDTRAPS = new Set<number>([C.dimensionShifter, C.ghostSister, C.ash, C.nibiru, C.imperm, C.maxx, C.veiler, C.droll, C.ogre, C.belle, C.mulcharmyFuwalos]);
const BOSS_MONSTERS = new Set<number>([
  C.baronne, C.disPater, C.chengying, C.chaosAngel, C.legatia, C.naturiaBeast, C.naturiaBarkion,
  C.apollousa, C.accesscode, C.spLittleKnight, C.unchainedAbomination, C.inspectorBoarder, C.majestysFiend,
  C.bagooska, C.scarlight,
]);
const ALWAYS_SET_TRAPS = new Set<number>([
  C.skillDrain, C.tcboo, C.gozenMatch, C.rivalry, C.soulDrain, C.graveSuperancient, C.synchroZone,
  C.tyrantsTirade, C.demiseOfTheLand, C.metaverse, C.widowAnchor,
  C.imperm, C.called, C.crossout, C.cosmicCyclone, C.cursedSeal, C.darkBribe,
  C.sprightDoubleCross, C.sprightSmashers, C.forbiddenDroplet, C.naturiaSacredTree, C.naturiaBlessing,
]);

type Card = PublicCard & {
  sequence: number;
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  link?: number; linkMarker?: number; rank?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; disabled?: boolean; setcode?: number | string; counters?: Record<string, number>;
  overlaySequence?: number; overlays?: number[];
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; kind?: string; player?: number; retry?: boolean; description?: number; code?: number; card?: Card;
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
  target?: PublicTarget | null;
  negated?: boolean;
  targets?: PublicTarget[];
};
type Decision = {
  program: 'runick';
  reason: string;
  answer: Record<string, unknown>;
};

class Memory {
  turn = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  lastActionLoc = 0;
  lastActionSeq = -1;
  lastAttackCode = 0;
  attackSource?: Card;
  spFirstTarget = '';
  calledTarget?: { code: number; instance?: PublicTarget };
  directAttackLocked = false;
  drawLocked = false;
  readonly drawTaxes = new Map<number, number>();
  impermColumns = new Set<number>();
  shifterUntil = 0;
  attackDeclarationsThisTurn = 0;
  attackedKeys = new Set<string>();
  runickSkipFrom = 0;
  usedDualityTurn = 0;
  usedDemiseTurn = 0;
  usedGiganticLockTurn = 0;
  usedSprightStarterTurn = 0;
  usedTyphonTurn = 0;
  peaceUntil = 0;
  readonly spentBaronne = new Set<number>();
  usedFountainDrawTurn = 0;
  usedRegainedDrawTurn = 0;
  usedHuginSearchTurn = 0;
  oppAddedFromDeckTurn = 0;
  crossoutTargetCode = 0;
  chain: ChainEntry[] = [];
  resolvingIndex = 0;
  pendingChainIndex = 0;
  fountainDefense = new Map<number, { code: number; threatIndex: number }>();
  attackingCard: { controller: number; sequence: number; code: number; attack: number } | null = null;
  attackTarget: { controller: number; sequence: number; code: number } | null = null;
  processedMessages = 0;

  resetTurn(turn: number) {
    if (this.turn !== turn) {
      this.turn = turn;
      this.chain = [];
      this.resolvingIndex = this.pendingChainIndex = 0;
      this.fountainDefense.clear();
      this.lastAttackCode = 0;
      this.attackSource = undefined;
      this.spFirstTarget = '';
      this.calledTarget = undefined;
      this.directAttackLocked = this.drawLocked = false;
      this.drawTaxes.clear();
      this.impermColumns.clear();
      this.attackingCard = null;
      this.attackTarget = null;
      this.attackDeclarationsThisTurn = 0;
      this.attackedKeys.clear();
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
  return !!c && ((c.position ?? 0) & 0x5) !== 0;
}

function isAttackPos(c?: Card | null): boolean {
  return !!c && ((c.position ?? 1) & 0x3) !== 0;
}

function isMonster(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & MONSTER) !== 0;
}

function isSpellOrTrap(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & (SPELL | TRAP)) !== 0;
}

function isTuner(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & 0x1000) !== 0;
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

function descIndex(code: number, desc?: number): number {
  if (!desc || desc < 16) return desc ?? 0;
  const base = code * 16;
  if (desc >= base && desc < base + 16) return desc - base;
  return desc;
}

class Engine {
  private readonly prompt: Prompt;
  private readonly cards: Card[];
  private readonly ownMZ: Card[];
  private readonly ownSZ: Card[];
  private readonly ownHand: Card[];
  private readonly ownGY: Card[];
  private readonly ownBanished: Card[];
  private readonly ownExtra: Card[];
  private readonly oppMZ: Card[];
  private readonly oppSZ: Card[];
  private readonly oppGY: Card[];
  private readonly oppBanished: Card[];

  constructor(
    private readonly state: State,
    private readonly memory: Memory,
    private readonly deck: { main: number[]; extra: number[] },
  ) {
    this.prompt = state.prompt!;
    this.cards = state.cards ?? [];
    this.ownMZ = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.ownSZ = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.ownHand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.ownGY = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.ownBanished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.ownExtra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.oppMZ = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.oppSZ = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.oppGY = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.oppBanished = this.cards.filter(c => c.controller === 1 && c.location === BANISHED);
  }

  private hasFaceUpFountain(): boolean {
    return this.ownSZ.some(s => s.code === C.fountain && isFaceUp(s));
  }

  private hasFountainInHand(): boolean {
    return this.ownHand.some(h => h.code === C.fountain);
  }

  private hasFountainInGY(): boolean {
    return this.ownGY.some(g => g.code === C.fountain);
  }

  private hasFaceUpRegained(): boolean {
    return this.ownSZ.some(s => s.code === C.brandedRegained && isFaceUp(s));
  }

  private hasFaceUpSkillDrain(): boolean {
    return this.ownSZ.some(s => s.code === C.skillDrain && isFaceUp(s))
      || this.oppSZ.some(s => s.code === C.skillDrain && isFaceUp(s));
  }

  private hasFaceUpDifi(): boolean {
    return this.ownSZ.some(s => s.code === C.dimensionalFissure && isFaceUp(s));
  }

  private emzOccupied(): boolean {
    return this.ownMZ.some(m => (m.sequence ?? 0) >= 5);
  }

  private isLockedTo2(): boolean {
    return this.memory.usedGiganticLockTurn === this.state.turn || this.memory.usedSprightStarterTurn === this.state.turn;
  }

  private hasLevel2OrRank2OrLink2(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && (
      (m.level ?? 0) === 2 || (m.link ?? 0) === 2
      || m.code === C.giganticSpright || m.code === C.mannequinCat || m.code === C.onibimaru || m.code === C.hugin
    ));
  }

  private isSprightBuild(): boolean {
    return this.deck.main.some(code => SPRIGHT_MAIN.has(code));
  }

  private isNaturiaBuild(): boolean {
    return this.deck.main.some(code => NATURIA_MONSTERS.has(code));
  }

  private isBystialBuild(): boolean {
    return this.deck.main.some(code => code === C.bystialLubellion || code === C.guidingQuem);
  }

  private isStunBuild(): boolean {
    return this.deck.main.some(code => code === C.inspectorBoarder || code === C.skillDrain || code === C.potOfDuality);
  }

  private runickQPsInGY(): number {
    return this.ownGY.filter(g => RUNICK_QPS.has(g.code)).length;
  }

  private runickQPsInHand(): Card[] {
    return this.ownHand.filter(h => RUNICK_QPS.has(h.code));
  }

  private deckCount(player: number, fallback: number): number {
    const counts = this.state.counts?.[player];
    return counts?.[DECK] ?? counts?.deck ?? fallback;
  }

  private oppDeckCount(): number {
    return this.deckCount(1, 40);
  }

  private remainingInDeck(code: number): number {
    const total = this.deck.main.filter(c => c === code).length;
    if (total === 0) return 0;
    const seen = this.ownHand.filter(c => c.code === code).length
      + this.ownMZ.filter(c => c.code === code).length
      + this.ownSZ.filter(c => c.code === code).length
      + this.ownGY.filter(c => c.code === code).length
      + this.ownBanished.filter(c => c.code === code).length;
    return Math.max(0, total - seen);
  }

  private hasExtraCard(code: number): boolean {
    return this.ownExtra.some(e => e.code === code);
  }

  private needFountainNow(): boolean {
    return !this.hasFaceUpFountain() && !this.hasFountainInHand();
  }

  private utilityFrame(): UtilityFrame {
    return {
      turn: this.state.turn,
      turnPlayer: this.state.turnPlayer,
      phase: this.state.phase,
      lp: this.state.lp,
      cards: this.cards,
      chains: this.memory.chain,
      used: new Set<string>(),
      plannedSpecialSummons: this.runickQPsInHand().length > 0 || this.ownHand.some(h => SPRIGHT_MAIN.has(h.code) || BYSTIAL_LV6.has(h.code)),
    };
  }

  private resolveCard(ref?: Card | null): Card | undefined {
    if (!ref) return undefined;
    const full = this.cards.find(
      c => c.controller === ref.controller
        && c.location === ref.location
        && c.sequence === ref.sequence
        && (!ref.code || c.code === ref.code),
    );
    if (!full) return ref;
    return {
      ...full,
      code: ref.code || full.code,
      description: ref.description ?? full.description,
      direct: ref.direct ?? full.direct,
      parameter: ref.parameter ?? full.parameter,
      tribute: ref.tribute ?? full.tribute,
    };
  }

  private decide(reason: string, answer: Record<string, unknown>, trackCard?: Card | null, trackDesc?: number): Decision {
    if (trackCard) {
      this.memory.lastActionCode = trackCard.code;
      this.memory.lastActionLoc = trackCard.location ?? 0;
      this.memory.lastActionSeq = trackCard.sequence ?? -1;
      this.memory.lastActionDesc = trackDesc ?? trackCard.description ?? 0;
    }
    return { program: 'runick', reason, answer };
  }

  answer(): Decision {
    const op = this.prompt.opcode;
    switch (op) {
      case 10: return this.selectBattle();
      case 11: return this.selectIdle();
      case 12: return this.selectEffectYn();
      case 13: return this.selectYesNo();
      case 14: return this.selectOption();
      case 15: return this.selectCards();
      case 16: return this.selectChain();
      case 18: return this.selectPlace();
      case 19: return this.selectPosition();
      case 20: return this.selectCards();
      case 22: return this.selectCounter();
      case 23: return this.selectSum();
      case 24: return this.selectPlace();
      case 21:
      case 25: return this.selectOrder();
      case 26: return this.selectCards();
      case 140: return this.announceRaceOrAttrib();
      case 141: return this.announceRaceOrAttrib();
      case 142: return this.announceCard();
      case 143: return this.announceNumber();
      default: return this.fallback();
    }
  }

  // ==================== IDLE (MAIN PHASE 1 / 2) ====================

  private selectIdle(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();

    const isTurn1 = this.state.turn === 1;
    const isMain1 = this.state.phase === MAIN1;
    const isMain2 = this.state.phase === MAIN2;
    if (choices.some(c => c.label === L.battle) && this.battleSkipped()) this.memory.runickSkipFrom = 0;

    let best: { choice: Choice; score: number; reason: string } | null = null;
    const consider = (choice: Choice, score: number, reason: string) => {
      if (!best || score > best.score) best = { choice, score, reason };
    };

    for (const ch of choices) {
      const lbl = ch.label;
      const card = this.resolveCard(ch.card);
      const desc = ch.descriptionId ?? ch.card?.description;
      const code = card?.code ?? 0;

      if (lbl === L.shuffle) continue;

      if (lbl === L.battle) {
        if (!isTurn1 && isMain1 && this.shouldEnterBattle()) {
          consider(ch, this.hasDirectLethal() ? 2000 : 320, this.hasDirectLethal() ? 'enter-battle-lethal' : 'enter-battle');
        }
        continue;
      }

      if (lbl === L.end) {
        consider(ch, 10, 'end-turn');
        continue;
      }

      if (lbl === L.activate && card) {
        const s = this.scoreMainActivate(card, desc);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.normal && card) {
        const s = this.scoreNormalSummon(card);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.special && card) {
        const s = this.scoreMainSpecialSummon(card);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.repos && card) {
        const atk = effectiveAtk(card);
        const oppOpenOrBeatable = this.oppMZ.length === 0 || this.oppMZ.some(m => this.battleValue(card, m) > 0);
        if (!isTurn1 && isMain1 && !this.battleSkipped() && !isAttackPos(card) && atk >= 1400 && oppOpenOrBeatable) {
          consider(ch, 340, `repos-atk-${code}`);
        } else if ((isTurn1 || isMain2 || this.battleSkipped()) && isAttackPos(card) && effectiveDef(card) > atk && atk <= 1500) {
          consider(ch, 120, `repos-def-${code}`);
        }
        continue;
      }

      if (lbl === L.setSpell && card) {
        const s = this.scoreSetSpell(card, isTurn1, isMain2);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.setMonster && card) {
        if (isTurn1 && this.ownMZ.length === 0 && !HANDTRAPS.has(code) && !SPRIGHT_MAIN.has(code) && !NATURIA_MONSTERS.has(code)) {
          consider(ch, 20, `set-monster-${code}`);
        }
        continue;
      }
    }

    const safeDefault = choices.find(c => c.label === L.end) ?? choices.find(c => c.label === L.battle) ?? choices[0]!;
    const picked = best ?? { choice: safeDefault, score: 0, reason: 'idle-default' };
    const pickedCard = this.resolveCard(picked.choice.card);
    const pickedDesc = picked.choice.descriptionId ?? picked.choice.card?.description;
    if (picked.choice.label === L.activate && pickedCard) {
      this.trackMainActivation(pickedCard);
    }
    if (picked.choice.label === L.special && pickedCard?.code === C.typhon) {
      this.memory.usedTyphonTurn = this.state.turn;
    }
    return this.decide(picked.reason, { value: picked.choice.value }, pickedCard, pickedDesc);
  }

  private battleSkipped(): boolean {
    return this.memory.runickSkipFrom > 0 && this.memory.runickSkipFrom === this.state.turn;
  }

  private hasDirectLethal(): boolean {
    if (this.battleSkipped()) return false;
    if (this.state.turn <= this.memory.peaceUntil || this.memory.usedDemiseTurn === this.state.turn) return false;
    if (this.oppMZ.length > 0 || this.memory.directAttackLocked) return false;
    const totalAtk = this.ownMZ
      .filter(m => isFaceUp(m) && isAttackPos(m) && !this.memory.attackedKeys.has(cardKey(m)))
      .reduce((acc, m) => acc + this.directDamage(m), 0);
    return totalAtk >= (this.state.lp[1] ?? 8000);
  }

  private shouldEnterBattle(): boolean {
    if (this.battleSkipped()) return false;
    const attackers = this.ownMZ.filter(m => isFaceUp(m) && isAttackPos(m) && effectiveAtk(m) >= 500);
    if (attackers.length === 0) return false;
    if (this.oppMZ.length === 0) return !this.memory.directAttackLocked &&
      attackers.some(c => this.directDamage(c) > 0 || this.frekiMill(c) > 0);
    return attackers.some(a => this.oppMZ.some(o => this.battleValue(a, o) > 0));
  }

  private frekiMill(attacker: Card): number {
    return attacker.code === C.freki && attacker.sequence >= 5 && !attacker.disabled && !this.hasFaceUpSkillDrain() &&
      !((attacker.status ?? 0) & 1) && this.oppDeckCount() >= 2 ? this.oppDeckCount() <= 3 ? 150 : 20 : 0;
  }

  private directDamage(attacker: Card): number {
    return attacker.code === C.freki && !attacker.disabled && !((attacker.status ?? 0) & 1) && !this.hasFaceUpSkillDrain() ||
      this.state.turn <= this.memory.peaceUntil || this.memory.usedDemiseTurn === this.state.turn ? 0 : effectiveAtk(attacker);
  }

  private battleValue(attacker: Card, target: Card): number {
    if (target.code === 47172959 && isFaceUp(target) && !target.disabled && !((target.status ?? 0) & 1))
      return -4000 - effectiveAtk(attacker);
    const mill = this.frekiMill(attacker);
    const battle = publicBattleAttackValue({ ...attacker, attack: effectiveAtk(attacker) }, target, this.utilityFrame());
    if (battle <= 0) {
      // Freki can mill before damage calculation, even against a larger monster.
      const clearOfReflection = mill > 0 && isFaceUp(target) &&
        publicBattleAttackValue({ ...attacker, attack: Math.max(effectiveAtk(target), effectiveDef(target)) + 1 },
          target, this.utilityFrame()) > 0;
      return clearOfReflection && this.oppDeckCount() === 2 ? mill : battle;
    }
    return battle + mill - (this.directDamage(attacker) === 0 && isAttackPos(target) ?
      Math.max(0, effectiveAtk(attacker) - effectiveAtk(target)) / 30 : 0);
  }

  private trackMainActivation(card: Card) {
    const code = card.code;
    if (code === C.potOfDuality) this.memory.usedDualityTurn = this.state.turn;
  }

  private hasActiveMysticMine(): boolean {
    return this.ownSZ.some(s => s.code === C.mysticMine && isFaceUp(s));
  }

  private isMineLockingOpp(): boolean {
    return this.hasActiveMysticMine() && this.oppMZ.length > this.ownMZ.length;
  }

  private breaksMineLock(ownChange: number, oppChange: number): boolean {
    return this.isMineLockingOpp() && this.oppMZ.length + oppChange <= this.ownMZ.length + ownChange;
  }

  private usableDemiseSpaces(): number {
    return Math.max(0, 5 - this.ownSZ.filter(c => c.sequence < 5).length);
  }

  private hasShuffleTarget() {
    const frame = this.utilityFrame();
    return this.oppGY.some(c => graveShuffleTargetValue(c, frame) > 0);
  }

  private bystialSummonValue(): number {
    if (this.breaksMineLock(1, 0)) return 0;
    const lightDark = (g: Card) => isMonster(g) && !!((g.attribute ?? 0) & 0x30);
    const target = Math.max(0, ...this.oppGY.filter(lightDark).map(g =>
      graveInterruptionTargetValue(g, this.utilityFrame())));
    if (target >= 80) return 900;
    const ownFuel = this.ownGY.some(lightDark);
    if (this.state.turnPlayer === 0 && (target > 0 || ownFuel) && this.ownMZ.some(isTuner)) return 850;
    if (this.hasFaceUpRegained() && (target > 0 || ownFuel) && this.ownMZ.length < 4) return 820;
    return 0;
  }

  private dropletCost(card: Card): number {
    if (card.code === C.fountain || FLOODGATES.has(card.code) || BOSS_MONSTERS.has(card.code) && isFaceUp(card)) return -850;
    if (card.location === HAND) return this.scoreDiscardCost(card);
    return card.location === MZ && card.code === C.hugin && this.hasFaceUpFountain() ? -100 : 540;
  }

  private canPayDroplet(source: Card): boolean {
    if (this.memory.shifterUntil >= this.state.turn ||
        !this.oppMZ.some(m => isFaceUp(m) && !m.disabled && (effectiveAtk(m) >= 2200 || publicNegationTargetValue(m) >= 55))) return false;
    const costs = [...this.ownHand, ...this.ownMZ, ...this.ownSZ].filter(c => cardKey(c) !== cardKey(source) &&
      !(this.hasFaceUpDifi() && isMonster(c)));
    if (costs.some(c => this.dropletCost(c) > 0)) return true;
    const attacker = this.memory.attackingCard;
    return costs.length > 0 && attacker?.controller === 1 && this.ownMZ.length === 0 &&
      attacker.attack >= this.state.lp[0] && attacker.attack / 2 < this.state.lp[0];
  }

  private regainedScore(effect: number) {
    if (effect === 0) return { score: this.memory.drawLocked || this.deckCount(0, 25) <= 1 ? 0 : 940, reason: 'chain-regained-draw' };
    if (effect !== 1 || this.breaksMineLock(1, 0)) return { score: 0, reason: 'hold-regained' };
    const payoff = this.ownGY.some(c => c.code === C.bystialDruiswurm || c.code === C.bystialMagnamhut) ? 145 : 0;
    return this.drawAdjusted({ score: 940, reason: 'chain-regained-revive' }, [GY], payoff);
  }

  private geriEffectWorth(effect: number, location?: number) {
    if (effect === 0 && location !== GY) return this.hasFountainInGY() && !this.memory.drawLocked;
    if (effect !== 1) return false;
    return this.oppSZ.some(c => publicFieldRemovalValue(c, undefined, this.utilityFrame()) > 0) ||
      !this.breaksMineLock(0, -1) && this.oppMZ.some(c => publicFieldRemovalValue(c, undefined, this.utilityFrame()) > 0);
  }

  private spTemporaryWorth(): boolean {
    const threat = this.memory.chain.at(-1);
    if (threat?.player !== 1 || threat.negated) return false;
    const own = this.ownMZ.filter(c => isFaceUp(c) && publicMonsterTargetable(c, this.utilityFrame()));
    const enemy = this.oppMZ.filter(c => isFaceUp(c) && publicMonsterTargetable(c, this.utilityFrame()));
    const targeted = (c: Card) => threat.targets?.some(t => t.controller === 0 && t.location === MZ && t.sequence === c.sequence);
    return own.some(c => enemy.some(e => publicFieldRemovalValue(e, undefined, this.utilityFrame()) >= 55) ||
      targeted(c) && (enemy.length > 0 || own.some(other => other !== c &&
        (other.code === C.spLittleKnight || !BOSS_MONSTERS.has(other.code) || BOSS_MONSTERS.has(c.code) || targeted(other)))));
  }

  private floodgateValue(code: number, pendingSummon: boolean): number {
    const own = this.ownMZ.filter(isFaceUp), opp = this.oppMZ.filter(isFaceUp);
    if (code === C.skillDrain) {
      const live = (c: Card) => !c.disabled && !((c.status ?? 0) & 1) && !!((c.type ?? 0x21) & 0x20);
      const ownLoss = own.filter(live).reduce((n, c) => n + (BOSS_MONSTERS.has(c.code) ? 130 : c.code === C.hugin ? 75 : 25), 0);
      const oppLoss = opp.filter(live).reduce((n, c) => n + Math.max(35, publicNegationTargetValue(c)), 0);
      return oppLoss - ownLoss;
    }
    const group = (c: Card) => code === C.gozenMatch ? c.attribute : c.race;
    const forcedLoss = (cards: Card[]) => {
      const known = cards.filter(c => group(c));
      if (code === C.tcboo) return known.length - new Set(known.map(group)).size;
      return known.length - Math.max(0, ...known.map(c => known.filter(x => group(x) === group(c)).length));
    };
    return 90 * forcedLoss(opp) - 100 * forcedLoss(own) +
      (pendingSummon ? 45 : opp.length ? 25 : 0);
  }

  private spOnSummonWorth(): boolean {
    if (this.hasDirectLethal()) return false;
    if (this.state.turnPlayer === 0 && this.state.phase === MAIN1 && !this.oppMZ.length &&
        this.ownMZ.some(m => this.directDamage(m) > 0) && !this.oppSZ.some(c => publicFieldRemovalValue(c) >= 75)) return false;
    return this.oppGY.some(c => publicGraveRemovalValue(c) > 0) || this.oppMZ.concat(this.oppSZ).some(c =>
      publicFieldRemovalValue(c, undefined, { ...this.utilityFrame(), mode: 'banish', targeted: true }) > 0);
  }

  private drawAdjusted(result: { score: number; reason: string }, origins: number[], payoff = 0) {
    if (!this.memory.drawTaxes.size || this.memory.drawLocked || result.score <= 0) return result;
    const draws = origins.reduce((cost, source) => cost + summonDrawCost(this.memory.drawTaxes, source), 0);
    if (!draws) return result;
    const live = this.ownMZ.filter(c => isFaceUp(c) && !c.disabled);
    const established = live.some(c => BOSS_MONSTERS.has(c.code) || c.code === C.sprightRed || c.code === C.sprightCarrot) ||
      live.some(c => c.code === C.naturiaCamellia) && live.some(c => c.code === C.naturiaSunflower) ||
      this.hasFaceUpFountain() && (this.runickQPsInHand().length > 0 || this.ownSZ.some(c => RUNICK_QPS.has(c.code)));
    return payoff < draws * (established ? 150 : 85) && (established || draws > 1)
      ? { score: 0, reason: 'hold-under-draw-tax' }
      : { ...result, score: Math.max(0, result.score - draws * 240) };
  }

  private scoreMainActivate(card: Card, desc?: number): { score: number; reason: string } {
    const result = this.scoreMainActivateBase(card, desc);
    if (result.score <= 0) return result;
    const { code, location } = card;
    const idx = descIndex(code, desc);
    if (RUNICK_QPS.has(code) && idx === 1) {
      const access = this.needFountainNow() &&
        (this.hasExtraCard(C.hugin) && this.remainingInDeck(C.fountain) > 0 && this.ownHand.some(c => cardKey(c) !== cardKey(card)) ||
          this.hasExtraCard(C.geri) && this.hasFountainInGY());
      const further = !access && !this.hasFaceUpFountain() && this.hasExtraCard(C.hugin) &&
        (this.isSprightBuild() || this.ownMZ.some(isTuner));
      return this.drawAdjusted(result, further ? [EXTRA, EXTRA] : [EXTRA], access ? 165 : 0);
    }
    if (code === C.sprightStarter || code === C.giganticSpright || code === C.oneForOne ||
        code === C.naturiaMoleCricket && location === MZ || code === C.aromaseraphyJasmine && location === MZ)
      return this.drawAdjusted(result, [DECK], code === C.sprightStarter && !this.ownMZ.length ? 125 : 0);
    if (code === C.naturiaBlessing)
      return this.drawAdjusted(result, [idx === 1 ? EXTRA : this.naturiaBlessingSource()], this.naturiaBlessingPayoff(idx));
    if (code === C.incredibleEcclesia && location === MZ) return this.drawAdjusted(result, [this.ownHand.some(c =>
      c.code === C.goldenSwordsoul) ? HAND : DECK]);
    if (BYSTIAL_LV6.has(code) && location === HAND) return this.drawAdjusted(result, [HAND], result.score >= 875 ? 150 : 0);
    if (code === C.muckraker || code === C.brandedRegained && idx === 1) return this.drawAdjusted(result, [GY]);
    if (code === C.disPater && location === MZ) return this.drawAdjusted(result, [BANISHED]);
    if (code === C.sleipnir && idx === 1) return this.drawAdjusted(result, [0]);
    return result;
  }

  private naturiaBlessingSource(): number {
    const candidates = [...this.ownGY, ...this.ownHand].filter(c => NATURIA_MONSTERS.has(c.code));
    return candidates.sort((a, b) => this.scoreCardChoice(b, H.special, C.naturiaBlessing) -
      this.scoreCardChoice(a, H.special, C.naturiaBlessing))[0]?.location ?? GY;
  }

  private naturiaBlessingPayoff(mode: number): number {
    if (mode !== 0) return 0;
    const camellia = this.ownMZ.some(c => c.code === C.naturiaCamellia && isFaceUp(c) && !c.disabled);
    const sunflower = this.ownMZ.some(c => c.code === C.naturiaSunflower && isFaceUp(c) && !c.disabled);
    const pool = [...this.ownGY, ...this.ownHand];
    return camellia && !sunflower && pool.some(c => c.code === C.naturiaSunflower) ||
      sunflower && !camellia && pool.some(c => c.code === C.naturiaCamellia) ? 170 : 0;
  }

  private scoreMainActivateBase(card: Card, desc?: number): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;
    const idx = descIndex(code, desc);

    if (loc === SZ && card.sequence < 5 && this.memory.impermColumns.has(card.sequence))
      return { score: 0, reason: 'avoid-imperm-column' };
    if (code === C.bystialDruiswurm && loc === GY) return {
      score: !this.breaksMineLock(0, -1) && this.oppMZ.some(m => isFaceUp(m) && publicMonsterTargetable(m)) ? 910 : 0,
      reason: 'druiswurm-grave-send',
    };
    if (code === C.cosmicCyclone)
      return { score: this.state.lp[0] > 1000 && this.oppSZ.some(isFaceUp) ? 820 : 0, reason: 'cyclone-backrow' };

    // 0. Mystic Mine -> HARD LOCK when opponent has more monsters! Never activate on empty board!
    if (code === C.mysticMine) {
      if (!this.hasActiveMysticMine() && this.oppMZ.length > this.ownMZ.length) {
        return { score: 985, reason: 'activate-mystic-mine-lock' };
      }
      return { score: 0, reason: 'hold-mystic-mine' };
    }

    // 1. Runick Fountain placement & draw
    if (code === C.fountain) {
      if (loc === HAND || loc === SZ) {
        // Don't replace an active Mystic Mine lock unless we have 0 Runick QPs in hand and >= 2 in GY to refill!
        if (this.isMineLockingOpp() && (this.runickQPsInHand().length > 0 || this.runickQPsInGY() < 2)) {
          return { score: 0, reason: 'keep-mystic-mine-lock' };
        }
        if (!this.hasFaceUpFountain()) return { score: 960, reason: 'activate-fountain' };
        return { score: 0, reason: 'skip-duplicate-fountain' };
      }
      return { score: 0, reason: 'skip-fountain' };
    }

    // 2. Terraforming -> grab Mystic Mine (if locking opp) or Fountain immediately
    if (code === C.terraforming) {
      if (this.oppMZ.length > this.ownMZ.length && !this.hasActiveMysticMine() && this.remainingInDeck(C.mysticMine) > 0) {
        return { score: 980, reason: 'terraforming-mystic-mine' };
      }
      if (this.needFountainNow() && this.remainingInDeck(C.fountain) > 0) {
        return { score: 970, reason: 'terraforming-fountain' };
      }
      if (this.remainingInDeck(C.fountain) > 0 || this.remainingInDeck(C.mysticMine) > 0 || this.remainingInDeck(C.naturiaForest) > 0) {
        return { score: 620, reason: 'terraforming-backup' };
      }
      return { score: 0, reason: 'skip-terraforming' };
    }

    // 2b. Sky Striker Mobilize - Engage! -> search Widow Anchor + draw 1
    if (code === C.skyStrikerEngage) {
      return { score: 945, reason: 'sky-striker-engage' };
    }

    // 2c. Pot of Desires -> draw 2 AFTER securing our 1-of Fountain, and NEVER banish ourselves to deck-out!
    if (code === C.potOfDesires) {
      const ownDeck = this.deckCount(0, 25);
      if (ownDeck <= 16) return { score: 0, reason: 'skip-desires-low-deck' };
      const safeToBanish10 = this.hasFaceUpFountain() || this.hasFountainInHand() || this.remainingInDeck(C.fountain) === 0;
      if (safeToBanish10) return { score: 935, reason: 'pot-of-desires' };
      const access = this.ownHand.some(c => c.code === C.tip || c.code === C.terraforming) ||
        this.runickQPsInHand().length > 0 && !this.emzOccupied() && this.hasExtraCard(C.hugin);
      return { score: access ? 0 : ownDeck >= 28 && this.ownHand.length <= 2 ? 410 : 0, reason: 'pot-of-desires-fountain-risk' };
    }

    // 2d. Card of Demise -> draw until 3 AFTER setting traps/spells & normal summoning Boarder!
    if (code === C.cardOfDemise) {
      // Score 210: lower than setting traps (260) & normal summoning Boarder (760) & Fountain (960), higher than End Phase (10)!
      const remaining = this.ownHand.filter(c => cardKey(c) !== cardKey(card));
      const netDraw = 3 - remaining.length;
      const slots = this.usableDemiseSpaces() + Number(card.location === SZ && card.sequence < 5);
      const fieldSpace = !this.ownSZ.some(c => c.sequence === 5);
      const immediate = remaining.filter(c => c.code === C.fountain && fieldSpace ||
        [C.destruction, C.freezingCurses, C.flashingFire, C.slumber].some(code => code === c.code) &&
        this.prompt.choices?.some(choice => choice.label === L.activate && choice.card && cardKey(choice.card) === cardKey(c) &&
          descIndex(c.code, choice.descriptionId ?? choice.card.description) === 0));
      const playable = new Set(immediate.filter(c => c.code !== C.fountain).map(c => c.code));
      const field = immediate.find(c => c.code === C.fountain);
      const canStore = remaining.every(c => isSpellOrTrap(c)) &&
        remaining.length + netDraw <= slots + Number(!!field) + (slots > 0 ? playable.size : 0);
      const preservesHand = canStore && this.deckCount(0, 25) > netDraw;
      if (netDraw >= 2 && preservesHand && this.memory.shifterUntil < this.state.turn)
        return { score: 210, reason: 'card-of-demise-refill' };
      if (netDraw === 1 && preservesHand && this.isMineLockingOpp() && !this.hasFaceUpFountain())
        return { score: 160, reason: 'card-of-demise-refill-under-mine' };
      return { score: 0, reason: 'hold-card-of-demise' };
    }

    // 2e. Widow Anchor in Main Phase (going second board break)
    if (code === C.widowAnchor && this.oppMZ.some(m => isFaceUp(m) && !m.disabled && publicMonsterTargetable(m))) {
      if (!this.isMineLockingOpp()) return { score: 835, reason: 'widow-anchor-main' };
      return { score: 0, reason: 'hold-widow-anchor' };
    }

    // 3. One Day of Peace -> free draw + damage immunity
    if (code === C.oneDayOfPeace) {
      return { score: 920, reason: 'one-day-of-peace' };
    }

    // 4. Pot of Duality -> ONLY if we don't need to Special Summon this turn!
    if (code === C.potOfDuality) {
      const needHugin = this.needFountainNow() && this.runickQPsInHand().length > 0 && !this.emzOccupied() && this.hasExtraCard(C.hugin);
      if (!needHugin && !this.isSprightBuild() && !this.isNaturiaBuild() && !this.isBystialBuild()) {
        return { score: 930, reason: 'pot-of-duality-stun' };
      }
      if (this.hasFaceUpFountain() || this.hasFountainInHand()) {
        return { score: 850, reason: 'pot-of-duality-has-fountain' };
      }
      if (this.runickQPsInHand().length === 0) {
        return { score: 900, reason: 'pot-of-duality-dig-runick' };
      }
      return { score: 0, reason: 'skip-duality-for-hugin' };
    }

    // 5. Dimensional Fissure -> monsters banished, Runick spells STILL go to GY!
    if (code === C.dimensionalFissure) {
      if (!this.hasFaceUpDifi()) return { score: 910, reason: 'activate-difi' };
      return { score: 0, reason: 'skip-dup-difi' };
    }

    // 6. Radiant Typhoon (绚岚之见神) -> draw/filter
    if (code === C.radiantTyphoon) {
      return { score: 780, reason: 'radiant-typhoon' };
    }

    // 7. Runick Quick-Play Spells (idx === 0: effect+mill, idx === 1: SS Runick Fusion to EMZ)
    if (RUNICK_QPS.has(code)) {
      return this.scoreRunickMainActivate(card, idx);
    }

    // 8. Runick Sleipnir on-field quick banish (main phase removal & free EMZ)
    if (code === C.sleipnir && loc === MZ && idx === 0) {
      if (this.oppMZ.some(m => isFaceUp(m) && publicMonsterTargetable(m))) {
        return { score: 770, reason: 'sleipnir-banish-opp' };
      }
      return { score: 0, reason: 'skip-sleipnir' };
    }

    // 9. Bystial Axis
    if (code === C.bystialLubellion && loc === HAND) {
      return { score: 890, reason: 'lubellion-search-bystial' };
    }
    if (code === C.bystialLubellion && loc === MZ) {
      if (!this.hasFaceUpRegained() && this.remainingInDeck(C.brandedRegained) > 0) {
        return { score: 915, reason: 'lubellion-place-regained' };
      }
      return { score: 0, reason: 'skip-lubellion-place' };
    }
    if (code === C.brandedRegained && loc === HAND) {
      if (!this.hasFaceUpRegained()) return { score: 870, reason: 'activate-regained' };
      return { score: 0, reason: 'skip-dup-regained' };
    }
    if (BYSTIAL_LV6.has(code) && loc === HAND) {
      return { score: this.bystialSummonValue(), reason: `bystial-ss-${code}` };
    }
    if (code === C.incredibleEcclesia && loc === MZ) {
      const golden = this.remainingInDeck(C.goldenSwordsoul) > 0 || this.ownHand.some(c => c.code === C.goldenSwordsoul);
      const canSynchro = this.ownMZ.some(c => c !== card && isFaceUp(c) && !isTuner(c) && c.level);
      if (golden && !canSynchro && !this.hasFaceUpSkillDrain() && !this.breaksMineLock(0, 0) &&
          this.ownGY.some(c => c.code === C.guidingQuem && (c.attribute ?? 0x10) & 0x10))
        return { score: 750, reason: 'ecclesia-tag-out' };
      return { score: 0, reason: 'keep-ecclesia-tuner' };
    }
    if (code === C.disPater && loc === MZ) {
      if (idx === 0 || this.ownBanished.some(b => isMonster(b) && ((b.attribute ?? 0) & (0x10 | 0x20)) !== 0)) {
        return { score: 830, reason: 'dis-pater-ss-banished' };
      }
      return { score: 0, reason: 'skip-dis-pater' };
    }
    if (code === C.baronne && loc === MZ) {
      if (this.oppMZ.length > 0 || this.oppSZ.length > 0) {
        return { score: 810, reason: 'baronne-pop' };
      }
      return { score: 0, reason: 'skip-baronne-pop' };
    }
    if (code === C.coralDragon && loc === MZ) {
      if ((this.oppMZ.length > 0 || this.oppSZ.length > 0) && this.ownHand.length >= 2) {
        return { score: 740, reason: 'coral-dragon-pop' };
      }
      return { score: 0, reason: 'skip-coral-pop' };
    }
    if (code === C.scarlight && loc === MZ) {
      const oppBig = this.oppMZ.filter(m => isFaceUp(m) && effectiveAtk(m) <= 3000).length;
      const ownSmall = this.ownMZ.filter(m => m !== card && isFaceUp(m) && effectiveAtk(m) <= 3000).length;
      if (oppBig > ownSmall) return { score: 780, reason: 'scarlight-wipe' };
      return { score: 0, reason: 'skip-scarlight' };
    }
    if ((code === C.keldo || code === C.mudora) && loc === GY) {
      if (this.hasShuffleTarget()) return { score: 660, reason: 'ishizu-shuffle-gy' };
      return { score: 0, reason: 'hold-ishizu' };
    }

    // 10. Naturia Axis
    if (code === C.foolishBurialGoods) {
      if (this.remainingInDeck(C.naturiaSacredTree) > 0) return { score: 925, reason: 'fbg-send-sacred-tree' };
      return { score: 0, reason: 'skip-fbg' };
    }
    if (code === C.oneForOne) {
      if (this.remainingInDeck(C.naturiaMoleCricket) > 0 && this.ownHand.some(h => isMonster(h))) {
        return { score: 905, reason: 'one-for-one-cricket' };
      }
      return { score: 0, reason: 'skip-one-for-one' };
    }
    if (code === C.naturiaForest && loc === HAND) {
      if (!this.hasFaceUpFountain() && !this.hasFountainInHand() && this.runickQPsInHand().length === 0) {
        return { score: 150, reason: 'naturia-forest-fallback' };
      }
      return { score: 0, reason: 'keep-fountain-over-forest' };
    }
    if (code === C.naturiaBlessing) {
      const hasCamelliaOrCricketInHandOrGY = this.ownHand.some(h => NATURIA_MONSTERS.has(h.code))
        || this.ownGY.some(g => NATURIA_MONSTERS.has(g.code));
      if (idx === 0 && hasCamelliaOrCricketInHandOrGY) return { score: 835, reason: 'naturia-blessing-ss' };
      if (idx === 1) return { score: 760, reason: 'naturia-blessing-synchro' };
      return { score: 0, reason: 'skip-naturia-blessing' };
    }
    if (code === C.naturiaMoleCricket && loc === MZ) {
      return { score: 865, reason: 'cricket-ss-from-deck' };
    }
    if (code === C.aromaseraphyJasmine && loc === MZ) {
      if (this.ownMZ.length >= 2) return { score: 720, reason: 'jasmine-tribute-ss' };
      return { score: 0, reason: 'skip-jasmine' };
    }

    // 11. Spright Axis
    if (code === C.sprightStarter) {
      // Better after Hugin/Fountain or if we have no starter monster yet
      const hasFountain = this.hasFaceUpFountain();
      const score = hasFountain ? 835 : (this.needFountainNow() && this.runickQPsInHand().length > 0 ? 500 : 815);
      return { score, reason: 'spright-starter' };
    }
    if (code === C.giganticSpright && loc === MZ) {
      return { score: 855, reason: 'gigantic-spright-ss' };
    }
    if (code === C.sprightSmashers) {
      if (this.oppMZ.length > 0 || this.oppSZ.length > 0) return { score: 745, reason: 'spright-smashers-banish' };
      return { score: 0, reason: 'hold-smashers' };
    }
    if (code === C.muckraker && loc === MZ) {
      if (this.ownGY.some(g => isMonster(g) && ((g.race ?? 0) & 0x8) !== 0)) {
        return { score: 730, reason: 'muckraker-revive' };
      }
      return { score: 0, reason: 'skip-muckraker' };
    }
    if (code === C.donna && loc === MZ) {
      if (this.oppMZ.length > 0) return { score: 710, reason: 'donna-pop' };
      return { score: 0, reason: 'skip-donna' };
    }
    if (code === C.mannequinCat && loc === MZ) {
      if (this.oppGY.some(g => isMonster(g))) return { score: 715, reason: 'mannequin-cat-ss' };
      return { score: 0, reason: 'skip-mannequin' };
    }
    if (code === C.onibimaru && loc === MZ) {
      if (this.oppMZ.length > 0) return { score: 735, reason: 'onibimaru-banish' };
      return { score: 0, reason: 'skip-onibimaru' };
    }

    // 12. Generic Extra & Board Breakers
    if (code === C.forbiddenDroplet) {
      if (this.state.turn > 1 && this.canPayDroplet(card)) {
        return { score: 790, reason: 'droplet-break-board' };
      }
      return { score: 0, reason: 'hold-droplet' };
    }
    if (code === C.spLittleKnight && loc === MZ) {
      if (idx === 0 && this.spOnSummonWorth()) return { score: 750, reason: 'sp-banish' };
      return { score: 0, reason: 'hold-sp' };
    }
    if (code === C.typhon && loc === MZ) {
      if (!effectDisabled(card) && this.oppMZ.length > 0) return { score: 785, reason: 'typhon-bounce' };
      return { score: 0, reason: 'skip-typhon-eff' };
    }
    if (code === C.accesscode && loc === MZ) {
      if (this.oppMZ.length > 0 || this.oppSZ.length > 0) return { score: 840, reason: 'accesscode-pop' };
      return { score: 0, reason: 'skip-accesscode-pop' };
    }
    if (code === C.called) {
      if (this.oppGY.some(g => isMonster(g) && publicGraveRemovalValue(g) >= 50)) {
        return { score: 650, reason: 'called-main-gy' };
      }
      return { score: 0, reason: 'hold-called' };
    }

    return { score: 0, reason: `skip-main-act-${code}` };
  }

  private scoreRunickMainActivate(card: Card, idx: number): { score: number; reason: string } {
    const code = card.code;
    if (card.location === SZ && card.sequence < 5 && this.memory.impermColumns.has(card.sequence))
      return { score: 0, reason: 'avoid-imperm-column' };
    const hasFountain = this.hasFaceUpFountain();
    const needFountain = this.needFountainNow();
    const emzFree = !this.emzOccupied();

    // Branch 0: Runick Spell Effect + Banish Opponent's Deck
    if (idx === 0) {
      // Tip -> ALWAYS high priority to search Fountain or missing Runick QP!
      if (code === C.tip) {
        if (needFountain && this.remainingInDeck(C.fountain) > 0) {
          return { score: 965, reason: 'tip-search-fountain' };
        }
        return { score: 880, reason: 'tip-search-qp' };
      }

      // Destruction -> pop opponent S/T + banish 4!
      if (code === C.destruction) {
        if (this.oppSZ.length > 0) {
          return { score: hasFountain ? 860 : 740, reason: 'destruction-pop-st' };
        }
        return { score: 0, reason: 'destruction-no-target' };
      }

      // Flashing Fire -> pop opponent SS monster + banish 2!
      // NEVER pop opponent's ONLY monster while Mystic Mine is locking them!
      if (code === C.flashingFire) {
        if (this.breaksMineLock(0, -1)) {
          return { score: 0, reason: 'keep-opp-monster-for-mine-lock' };
        }
        if (this.oppMZ.length > 0) {
          return { score: hasFountain ? 855 : 730, reason: 'flashing-fire-pop' };
        }
        return { score: 0, reason: 'flashing-no-target' };
      }

      // Freezing Curses -> negate threatening opponent monster + banish 3!
      if (code === C.freezingCurses) {
        const oppThreat = this.oppMZ.some(m => isFaceUp(m) && !m.disabled && publicNegationTargetValue(m) >= 35);
        if (this.isMineLockingOpp() && this.oppMZ.some(m => isFaceUp(m))) {
          return { score: 865, reason: 'freezing-curses-mine-mill' };
        }
        if (oppThreat || (hasFountain && this.runickQPsInGY() < 3 && this.oppMZ.some(m => isFaceUp(m)))) {
          return { score: oppThreat ? 845 : 680, reason: 'freezing-curses-negate' };
        }
        return { score: 0, reason: 'hold-freezing-curses' };
      }

      // Smiting Storm -> banish up to opp field count!
      if (code === C.smitingStorm) {
        const oppCount = this.oppMZ.length + this.oppSZ.length;
        if (oppCount >= 2 || (oppCount >= 1 && (hasFountain || this.isMineLockingOpp() || this.oppDeckCount() <= 14))) {
          return { score: 780 + Math.min(80, oppCount * 15), reason: 'smiting-storm-mill' };
        }
        return { score: 0, reason: 'hold-smiting-storm' };
      }

      // Golden Droplet -> opp draws 1, banish 4! Under Mystic Mine lock or Fountain, ALWAYS fire to deck out!
      if (code === C.goldenDroplet) {
        if (this.isMineLockingOpp() || this.oppDeckCount() <= 12) return { score: 910, reason: 'droplet-deckout' };
        if (hasFountain && this.memory.usedFountainDrawTurn !== this.state.turn && this.runickQPsInGY() < 3) {
          return { score: 690, reason: 'droplet-fuel-fountain' };
        }
        return { score: 0, reason: 'hold-droplet' };
      }

      // Slumber -> protect own key monster or mill under Mystic Mine lock!
      if (code === C.slumber) {
        if (this.isMineLockingOpp() && this.oppMZ.length > 0) {
          return { score: 870, reason: 'slumber-mine-mill' };
        }
        if (hasFountain && this.memory.usedFountainDrawTurn !== this.state.turn && this.runickQPsInGY() < 3
          && (this.ownMZ.length > 0 || this.oppMZ.length > 0)) {
          return { score: 675, reason: 'slumber-fuel-fountain' };
        }
        if (this.oppDeckCount() <= 12 && (this.ownMZ.length > 0 || this.oppMZ.length > 0)) {
          return { score: 890, reason: 'slumber-deckout' };
        }
        return { score: 0, reason: 'hold-slumber' };
      }

      // Dispelling -> only legal after opp added from deck
      if (code === C.dispelling) {
        return { score: 850, reason: 'dispelling-handrip' };
      }
      return { score: 0, reason: 'skip-runick-b0' };
    }

    // Branch 1: Special Summon Runick Fusion Monster to EMZ
    if (idx === 1) {
      if (this.breaksMineLock(1, 0)) return { score: 0, reason: 'skip-ss-keep-mine-lock' };
      const demise = this.ownHand.find(h => h.code === C.cardOfDemise);
      if (demise && !needFountain && !hasFountain &&
          this.scoreMainActivate(demise).score > 0 && !this.ownMZ.some(isTuner)) {
        return { score: 0, reason: 'skip-ss-for-card-of-demise' };
      }
      if (this.memory.shifterUntil >= this.state.turn && needFountain && !this.hasFountainInGY())
        return { score: 0, reason: 'hold-hugin-under-shifter' };
      if (!emzFree) return { score: 0, reason: 'emz-occupied' };
      // Priority score by how expendable this Runick QP is for Fusion summon
      const fodderBonus = code === C.dispelling ? 45
        : code === C.goldenDroplet ? 40
        : code === C.slumber ? 35
        : code === C.smitingStorm ? 30
        : code === C.destruction ? 20
        : code === C.flashingFire ? 10
        : code === C.freezingCurses ? 5
        : 0; // Save Tip for search!

      // Case A: Need Fountain & have discard fodder -> Summon Hugin!
      if (needFountain && this.hasExtraCard(C.hugin) && this.remainingInDeck(C.fountain) > 0 && this.ownHand.length >= 2) {
        if (code === C.tip) return { score: 400, reason: 'tip-hugin-fallback' };
        return { score: 900 + fodderBonus, reason: `runick-ss-hugin-fountain-${code}` };
      }

      // Case B: Fountain is in GY & not on field -> Summon Geri to recover Fountain!
      if (needFountain && this.hasFountainInGY() && this.hasExtraCard(C.geri)) {
        return { score: 910 + fodderBonus, reason: `runick-ss-geri-recover-${code}` };
      }

      // Case C: Spright axis needs a Lv2 body (Hugin) to unlock Spright monsters!
      if (this.isSprightBuild() && !this.hasLevel2OrRank2OrLink2() && this.hasExtraCard(C.hugin)
        && this.ownHand.some(h => SPRIGHT_MAIN.has(h.code))) {
        return { score: 840 + fodderBonus, reason: `runick-ss-hugin-spright-${code}` };
      }

      // Case D: Naturia or Bystial Synchro axis needs a non-Tuner body (Hugin Lv2 or Geri Lv4) on board!
      const hasOwnTunerOnField = this.ownMZ.some(m => isFaceUp(m) && isTuner(m));
      if (hasOwnTunerOnField && (this.isNaturiaBuild() || this.isBystialBuild())
        && (this.hasExtraCard(C.hugin) || this.hasExtraCard(C.geri))) {
        return { score: 810 + fodderBonus, reason: `runick-ss-synchro-body-${code}` };
      }

      // In Mystic Mine builds, keep Monster Zone EMPTY after getting Fountain so Mystic Mine / Demise of the Land / Metaverse / Engage / Widow Anchor stay live!
      const isMineBuild = this.deck.main.includes(C.mysticMine);

      // Case E: Need Sleipnir to banish a big threat or get a body + fuel Fountain draw!
      if (!isMineBuild && hasFountain && this.memory.usedFountainDrawTurn !== this.state.turn && this.runickQPsInGY() < 3
        && (this.hasExtraCard(C.sleipnir) || this.hasExtraCard(C.hugin) || this.hasExtraCard(C.geri))) {
        if (code !== C.tip) return { score: 660 + fodderBonus, reason: `runick-ss-fuel-fountain-${code}` };
      }

      // Case F: Empty board on Turn 1 -> summon Hugin/Geri/Sleipnir as shield/protection for Fountain
      if (!isMineBuild && this.ownMZ.length === 0 && hasFountain && (this.hasExtraCard(C.hugin) || this.hasExtraCard(C.sleipnir))) {
        if (code !== C.tip && fodderBonus >= 20) return { score: 630 + fodderBonus, reason: `runick-ss-shield-${code}` };
      }

      return { score: 0, reason: `skip-runick-ss-${code}` };
    }

    return { score: 0, reason: 'skip-runick-unknown' };
  }

  private scoreNormalSummon(card: Card): { score: number; reason: string } {
    const code = card.code;

    if (code === C.sphereMode) {
      const targets = this.oppMZ.filter(isFaceUp);
      const value = targets.map(c => publicFieldRemovalValue(c, undefined, { mode: 'send', targeted: false }))
        .sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
      return { score: this.oppMZ.length >= 3 && value >= 130 && !this.breaksMineLock(0, -2) ? 1000 : 0,
        reason: 'tribute-opposing-board-for-sphere-mode' };
    }
    if (code === C.majestysFiend && this.ownMZ.filter(c => isMonster(c)).some(c => BOSS_MONSTERS.has(c.code)))
      return { score: 0, reason: 'protect-board-tribute' };
    if (code !== C.majestysFiend && this.breaksMineLock(1, 0))
      return { score: 0, reason: 'keep-mine-lock' };

    // Stun Axis: Inspector Boarder & Majesty's Fiend
    if (code === C.inspectorBoarder) {
      // Summon AFTER Hugin search (if we needed Hugin) so Boarder doesn't block our own Hugin!
      if (!this.needFountainNow() || this.runickQPsInHand().length === 0) {
        return { score: 895, reason: 'ns-inspector-boarder' };
      }
      return { score: 520, reason: 'ns-boarder-after-hugin' };
    }
    if (code === C.majestysFiend) {
      // Tribute an expended Hugin/Geri when Fountain is already up!
      const expendable = this.ownMZ.some(m => m.code === C.hugin || m.code === C.geri || m.code === C.freki);
      if (expendable && this.hasFaceUpFountain() && !this.ownMZ.some(m => m.code === C.inspectorBoarder)) {
        return { score: 825, reason: 'tribute-majestys-fiend' };
      }
      return { score: 0, reason: 'skip-majestys-fiend' };
    }

    // Naturia Axis: Camellia & Mole Cricket
    if (code === C.naturiaCamellia) return { score: 885, reason: 'ns-naturia-camellia' };
    if (code === C.naturiaMoleCricket) return { score: 875, reason: 'ns-naturia-cricket' };
    if (code === C.naturiaSunflower) {
      if (this.ownMZ.some(m => m.code === C.naturiaCamellia)) return { score: 780, reason: 'ns-sunflower-with-camellia' };
      return { score: 420, reason: 'ns-sunflower-solo' };
    }

    // Bystial + Virtuous Axis: Guiding Quem & Incredible Ecclesia
    if (code === C.guidingQuem) return { score: 885, reason: 'ns-guiding-quem' };
    if (code === C.incredibleEcclesia) return { score: 850, reason: 'ns-ecclesia' };
    if (code === C.goldenSwordsoul) return { score: 760, reason: 'ns-golden-swordsoul' };
    if (code === C.keldo || code === C.mudora) {
      if (this.ownMZ.some(m => isTuner(m))) return { score: 650, reason: 'ns-ishizu-for-synchro' };
      return { score: 220, reason: 'ns-ishizu-body' };
    }

    // Spright Axis: Ipiria / Capshell / Spright lv2
    if (code === C.ipiria) return { score: 865, reason: 'ns-ipiria-draw' };
    if (code === C.capshell) return { score: 820, reason: 'ns-capshell' };
    if (SPRIGHT_MAIN.has(code)) {
      if (!this.hasLevel2OrRank2OrLink2()) return { score: 810, reason: `ns-spright-starter-${code}` };
      return { score: 400, reason: `ns-spright-extra-${code}` };
    }

    if (code === C.ash && !this.isLockedTo2() && this.ownMZ.some(m => {
      if (!isFaceUp(m) || isTuner(m) || BOSS_MONSTERS.has(m.code)) return false;
      const sum = 3 + (m.level ?? 0);
      return sum === 6 && (this.hasExtraCard(C.coralDragon) || this.hasExtraCard(C.triEdgeMaster)) ||
        sum === 8 && this.hasExtraCard(C.scarlight) ||
        sum === 10 && (this.hasExtraCard(C.baronne) || this.hasExtraCard(C.chengying) ||
          this.hasExtraCard(C.disPater) && !!((m.race ?? 0) & 0x2000));
    })) return { score: 310, reason: 'ns-ash-for-real-synchro' };

    return { score: 0, reason: `skip-ns-${code}` };
  }

  private scoreMainSpecialSummon(card: Card): { score: number; reason: string } {
    const rank = card.rank;
    if (this.isLockedTo2() && (card.level || card.link || rank) &&
        ![card.level, card.link, rank].includes(2))
      return { score: 0, reason: 'spright-level-rank-link-lock' };
    const result = this.scoreMainSpecialSummonBase(card);
    if (card.code === C.sphereMode || card.code === C.lavaGolem) return result;
    const payoff = card.code === C.naturiaBeast && this.oppSZ.length || card.code === C.baronne && this.oppMZ.length ? 155 :
      card.code === C.sprightCarrot || card.code === C.sprightRed || BOSS_MONSTERS.has(card.code) ? 100 : 0;
    const extender = [C.sprightBlue, C.sprightJet, C.giganticSpright, C.coralDragon, C.incredibleEcclesia].some(code => code === card.code);
    const route = extender ? [card.location, card.code === C.giganticSpright ? DECK : EXTRA] : [card.location];
    return this.drawAdjusted(result, route, payoff);
  }

  private scoreMainSpecialSummonBase(card: Card): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;

    if (this.breaksMineLock(code === C.lavaGolem ? 0 : loc === EXTRA && this.ownMZ.length > 0 ? 0 : 1,
        code === C.lavaGolem ? -1 : 0)) return { score: 0, reason: 'keep-mine-lock' };

    // Lava Golem: break opponent's 2 threats!
    if (code === C.sphereMode && loc === HAND) return this.scoreNormalSummon(card);
    if (code === C.lavaGolem && loc === HAND) {
      const oppThreat = this.oppMZ.some(m => isFaceUp(m) && (effectiveAtk(m) >= 2000 || publicNegationTargetValue(m) >= 50));
      if (oppThreat || this.oppMZ.length >= 2) return { score: 895, reason: 'ss-lava-golem' };
      return { score: 0, reason: 'hold-lava-golem' };
    }

    // Incredible Ecclesia free SS going second
    if (code === C.incredibleEcclesia && loc === HAND) {
      return { score: 870, reason: 'ss-ecclesia-hand' };
    }

    // Bystial Lubellion SS from GY/Hand by tributing a Lv6 DARK Dragon
    if (code === C.bystialLubellion && (loc === GY || loc === HAND)) {
      if (!this.ownMZ.some(m => m.code === C.bystialLubellion)) {
        return { score: 860, reason: 'ss-lubellion-tribute' };
      }
      return { score: 0, reason: 'skip-dup-lubellion' };
    }

    // Spright Hand Special Summons
    if (code === C.sprightBlue && loc === HAND) return { score: 890, reason: 'ss-spright-blue' };
    if (code === C.sprightJet && loc === HAND) return { score: 870, reason: 'ss-spright-jet' };
    if (code === C.sprightRed && loc === HAND) return { score: 840, reason: 'ss-spright-red' };
    if (code === C.sprightCarrot && loc === HAND) return { score: 825, reason: 'ss-spright-carrot' };

    // Extra Deck Synchros (Naturia + Bystial axes)
    if (code === C.naturiaBeast) return { score: 910, reason: 'synchro-naturia-beast' };
    if (code === C.baronne) return { score: 905, reason: 'synchro-baronne' };
    if (code === C.disPater) return { score: 895, reason: 'synchro-dis-pater' };
    if (code === C.chengying) return { score: 890, reason: 'synchro-chengying' };
    if (code === C.chaosAngel) return { score: 880, reason: 'synchro-chaos-angel' };
    if (code === C.legatia) return { score: 875, reason: 'synchro-legatia' };
    if (code === C.naturiaBarkion) {
      // Keep Camellia + Sunflower (2x Monster Negates!) instead of turning them into Barkion unless opponent has backrow!
      const hasCamelliaAndSunflower = this.ownMZ.some(m => m.code === C.naturiaCamellia) && this.ownMZ.some(m => m.code === C.naturiaSunflower);
      if (!hasCamelliaAndSunflower || this.oppSZ.length >= 2) {
        return { score: 845, reason: 'synchro-naturia-barkion' };
      }
      return { score: 0, reason: 'keep-camellia-sunflower-lock' };
    }
    if (code === C.scarlight && this.oppMZ.length > 0) return { score: 830, reason: 'synchro-scarlight' };
    if (code === C.coralDragon) {
      // Stepping stone to Lv10 Synchro or pop+draw!
      return { score: 820, reason: 'synchro-coral-dragon' };
    }
    if (code === C.triEdgeMaster) return { score: 800, reason: 'synchro-tri-edge' };

    // Extra Deck Xyz
    if (code === C.giganticSpright) {
      const expendableLv2 = this.ownMZ.filter(m => isFaceUp(m) && ((m.level ?? 0) === 2 || (m.link ?? 0) === 2)
        && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (!this.ownMZ.some(m => m.code === C.giganticSpright) && expendableLv2.length >= 2) {
        return { score: 850, reason: 'xyz-gigantic-spright' };
      }
      return { score: 0, reason: 'skip-dup-gigantic' };
    }
    if (code === C.bagooska) {
      if (this.state.turn === 1 && !this.ownMZ.some(m => BOSS_MONSTERS.has(m.code))) {
        return { score: 780, reason: 'xyz-bagooska' };
      }
      return { score: 0, reason: 'skip-bagooska' };
    }
    if (code === C.mannequinCat && this.state.turn > 1 && this.oppGY.some(g => isMonster(g))) {
      const expendableLv2 = this.ownMZ.filter(m => isFaceUp(m) && (m.level ?? 0) === 2
        && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (expendableLv2.length >= 2) return { score: 720, reason: 'xyz-mannequin-cat' };
      return { score: 0, reason: 'protect-spright-negates-from-mannequin' };
    }
    if (code === C.onibimaru && this.state.turn > 1 && this.oppMZ.length > 0) {
      const expendableLv2 = this.ownMZ.filter(m => isFaceUp(m) && (m.level ?? 0) === 2
        && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (expendableLv2.length >= 2) return { score: 735, reason: 'xyz-onibimaru' };
      return { score: 0, reason: 'protect-spright-negates-from-onibimaru' };
    }
    if (code === C.typhon && this.state.turn > 1 && this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 3000)) {
      if (!this.ownMZ.some(m => BOSS_MONSTERS.has(m.code) && !effectDisabled(m))) return { score: 775, reason: 'xyz-typhon' };
    }

    // Extra Deck Links
    if (code === C.apollousa && this.ownMZ.length >= 3 && !this.ownMZ.some(m => m.code === C.apollousa)) {
      const expendable = this.ownMZ.filter(m => !BOSS_MONSTERS.has(m.code) && m.code !== C.naturiaCamellia && m.code !== C.naturiaSunflower && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (expendable.length >= 3) return { score: 865, reason: 'link-apollousa' };
    }
    if (code === C.ipMasq && !this.ownMZ.some(m => m.code === C.ipMasq)) {
      // Keep at least 1 tribute fodder for Spright Red/Carrot! Only make I:P if we have 3+ expendable bodies (or 2+ when no Red/Carrot)
      const hasNegateSpright = this.ownMZ.some(m => m.code === C.sprightRed || m.code === C.sprightCarrot);
      const expendable = this.ownMZ.filter(m => !BOSS_MONSTERS.has(m.code) && m.code !== C.giganticSpright && m.code !== C.sprightRed && m.code !== C.sprightCarrot && m.code !== C.naturiaCamellia && m.code !== C.naturiaSunflower);
      const minExpendable = hasNegateSpright ? 3 : 2;
      if (expendable.length >= minExpendable) return { score: 740, reason: 'link-ip-masq' };
    }
    if (code === C.spLittleKnight && !this.ownMZ.some(m => m.code === C.spLittleKnight)) {
      // NEVER link away Camellia/Sunflower/Quem/Ecclesia/Red/Carrot/Gigantic into Turn 1 S:P!
      const expendable = this.ownMZ.filter(m => !BOSS_MONSTERS.has(m.code) && m.code !== C.giganticSpright && m.code !== C.sprightRed && m.code !== C.sprightCarrot && m.code !== C.naturiaCamellia && m.code !== C.naturiaSunflower && m.code !== C.guidingQuem && m.code !== C.incredibleEcclesia);
      const hasOppTarget = this.oppMZ.length > 0 || this.oppSZ.length > 0;
      if (expendable.length >= 2 && (hasOppTarget || (this.state.turn === 1 && expendable.length >= 3))) {
        return { score: hasOppTarget ? 780 : 620, reason: 'link-sp-little-knight' };
      }
    }
    if (code === C.accesscode && this.state.turn > 1 && !this.battleSkipped()
      && this.ownMZ.some(m => ((m.type ?? 0) & LINK) !== 0)) {
      return { score: 840, reason: 'link-accesscode' };
    }
    if (code === C.knightmareUnicorn && this.state.turn > 1 && this.oppMZ.length > 0 && this.ownHand.length >= 1) {
      const expendable = this.ownMZ.filter(m => !BOSS_MONSTERS.has(m.code) && m.code !== C.giganticSpright && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (expendable.length >= 2) return { score: 745, reason: 'link-unicorn' };
    }
    if (code === C.knightmareCerberus && this.state.turn > 1 && this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2200) && this.ownHand.length >= 1) {
      const expendable = this.ownMZ.filter(m => !BOSS_MONSTERS.has(m.code) && m.code !== C.giganticSpright && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (expendable.length >= 2) return { score: 720, reason: 'link-cerberus' };
    }
    if (code === C.muckraker && this.state.turn > 1 && this.ownGY.some(g => isMonster(g) && ((g.race ?? 0) & 0x8) !== 0)) {
      const expendable = this.ownMZ.filter(m => !BOSS_MONSTERS.has(m.code) && m.code !== C.giganticSpright && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (expendable.length >= 2) return { score: 710, reason: 'link-muckraker' };
    }
    if (code === C.donna && this.state.turn > 1 && this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2400) && this.ownMZ.length >= 2) {
      const expendable = this.ownMZ.filter(m => !BOSS_MONSTERS.has(m.code) && m.code !== C.giganticSpright && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (expendable.length >= 2) return { score: 715, reason: 'link-donna' };
    }
    if (code === C.linkuriboh && this.ownMZ.some(m => m.code === C.naturiaMoleCricket) && !this.ownMZ.some(m => m.code === C.naturiaCamellia)) {
      return { score: 420, reason: 'link-linkuriboh' };
    }

    return { score: 0, reason: `skip-ss-${code}` };
  }

  private scoreSetSpell(card: Card, isTurn1: boolean, isMain2: boolean): { score: number; reason: string } {
    const code = card.code;
    const setCount = this.ownSZ.filter(s => s.sequence !== 5).length;
    // ALWAYS keep at least 1 open S/T zone so Runick Quick-Plays & Spells are NEVER locked out by our own floodgates!
    if (this.memory.usedDemiseTurn === this.state.turn && setCount < 5)
      return { score: 265 + Number(ALWAYS_SET_TRAPS.has(code)) * 15, reason: `set-after-demise-${code}` };
    if (setCount >= 4) return { score: 0, reason: 'keep-1-open-sz-for-runick' };

    // Always set Traps, Called, Crossout, Droplet, Double Cross, Smashers
    if (ALWAYS_SET_TRAPS.has(code)) {
      // Don't set duplicate floodgates if one is already set/faceup
      if (FLOODGATES.has(code) && this.ownSZ.some(s => s.code === code)) {
        return { score: 0, reason: 'skip-dup-floodgate-set' };
      }
      return { score: 260, reason: `set-backrow-${code}` };
    }

    // Runick Quick-Plays:
    // If Card of Demise was used this turn, set EVERYTHING so Demise doesn't discard them in End Phase!
    if (RUNICK_QPS.has(code)) {
      const demise = this.ownHand.find(c => c.code === C.cardOfDemise);
      if (demise && this.usableDemiseSpaces() >= 3 && !this.ownMZ.some(c => c.code === C.hugin) &&
          this.ownHand.filter(c => c.code !== C.cardOfDemise && isSpellOrTrap(c)).length > 1 &&
          (code === C.smitingStorm || code === C.dispelling || code === C.goldenDroplet))
        return { score: 245, reason: 'set-redundant-runick-for-demise' };
      if (this.hasFaceUpFountain()) return { score: 0, reason: 'keep-runick-in-hand-for-fountain' };
      // Without Fountain, set up to 2 strong disruption QPs so we can interact on opponent's turn!
      const setQPs = this.ownSZ.filter(s => RUNICK_QPS.has(s.code)).length;
      if (setQPs < 2 && (isTurn1 || isMain2 || this.battleSkipped())) {
        if (code === C.freezingCurses || code === C.flashingFire || code === C.destruction || code === C.slumber || code === C.tip) {
          return { score: 180, reason: `set-runick-no-fountain-${code}` };
        }
      }
      return { score: 0, reason: 'keep-runick-hand' };
    }

    // Radiant Typhoon: set if not used this turn
    if (code === C.radiantTyphoon && setCount < 4) {
      return { score: 160, reason: 'set-radiant-typhoon' };
    }

    return { score: 0, reason: `skip-set-${code}` };
  }

  // ==================== BATTLE PHASE (OPCODE 10) ====================

  private selectBattle(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();
    if (this.battleSkipped() && choices.some(c => c.label === L.attack)) this.memory.runickSkipFrom = 0;

    let bestAttack: { choice: Choice; score: number; card?: Card } | null = null;
    for (const ch of choices) {
      if (ch.label === L.attack && ch.card) {
        const card = this.resolveCard(ch.card) ?? ch.card;
        const atk = effectiveAtk(card);
        if (atk <= 0) continue;
        const direct = !!card.direct || this.oppMZ.length === 0;
        if (direct) {
          if (this.memory.directAttackLocked) continue;
          const damage = this.directDamage(card), mill = this.frekiMill(card);
          if (!damage && !mill) continue;
          const sc = 800 + damage + mill + Number(damage >= this.state.lp[1]) * 5000;
          if (!bestAttack || sc > bestAttack.score) bestAttack = { choice: ch, score: sc, card };
        } else {
          const beatable = this.oppMZ.some(o => this.battleValue(card, o) > 0);
          if (beatable) {
            const sc = 500 + atk;
            if (!bestAttack || sc > bestAttack.score) bestAttack = { choice: ch, score: sc, card };
          }
        }
      }
    }

    if (bestAttack) {
      this.memory.lastAttackCode = bestAttack.card?.code ?? 0;
      this.memory.attackSource = bestAttack.card;
      return this.decide(`battle-attack-${bestAttack.card?.code ?? 0}`, { value: bestAttack.choice.value }, bestAttack.card);
    }

    const main2 = choices.find(c => c.label === L.main2);
    if (main2) return this.decide('battle-to-main2', { value: main2.value });
    const end = choices.find(c => c.label === L.end) ?? choices[0]!;
    return this.decide('battle-end', { value: end.value });
  }

  // ==================== CHAIN / QUICK EFFECTS (OPCODE 16) ====================

  private selectChain(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();

    const pass = choices.find(c => c.label === L.pass);
    const forced = !!this.prompt.forced || !pass;
    const isOppTurn = this.state.turnPlayer === 1;
    const topChain = this.memory.chain[this.memory.chain.length - 1];
    const topIsOpp = !!topChain && topChain.player === 1 && !topChain.negated;

    let best = null as { choice: Choice; score: number; reason: string; card?: Card; desc?: number; threatIndex?: number } | null;
    const consider = (choice: Choice, score: number, reason: string, card?: Card, desc?: number, threatIndex?: number) => {
      if (!best || score > best.score) best = { choice, score, reason, card, desc, threatIndex };
    };

    for (const ch of choices) {
      if (ch.label === L.pass) continue;
      const card = this.resolveCard(ch.card);
      const desc = ch.descriptionId ?? ch.card?.description;
      if (!card) continue;
      const code = card.code;
      const loc = card.location ?? 0;
      const idx = descIndex(code, desc);

      if (loc === SZ && card.sequence < 5 && this.memory.impermColumns.has(card.sequence)) continue;
      if (code === C.dimensionShifter && loc === HAND) {
        const topOpp = topIsOpp ? topChain : undefined;
        const liveFountain = this.hasFaceUpFountain() || this.hasFountainInHand() ||
          this.runickQPsInHand().length > 0 && (this.hasExtraCard(C.hugin) || this.remainingInDeck(C.fountain) > 0);
        if (isOppTurn && this.state.phase <= MAIN1 && !liveFountain && topOpp &&
            assessPublicEffect(topOpp, this.utilityFrame()).priority >= 80 &&
            (publicEffectSpecialSummons(topOpp) || topOpp.location === GY))
          consider(ch, 945, 'chain-shifter-keep-fountain-line', card, desc);
        continue;
      }
      if (code === C.cosmicCyclone && this.state.lp[0] > 1000 &&
          this.oppSZ.some(c => isFaceUp(c) && publicFieldRemovalValue(c, undefined, { mode: 'banish' }) >= 55))
        consider(ch, 906, 'chain-cyclone-backrow', card, desc);
      if ((code === C.cursedSeal || code === C.darkBribe) && topIsOpp && topChain &&
          (publicEffectClearsBackrow(topChain) || publicEffectClearsBoard(topChain) ||
           assessPublicEffect(topChain, this.utilityFrame()).priority >= 90) &&
          !publicActivationNegationProtected(topChain, this.utilityFrame()))
        consider(ch, 951, 'chain-side-counter-trap', card, desc);
      if (code === C.ghostSister && isOppTurn && this.state.phase <= MAIN1 &&
          topIsOpp && topChain && publicEffectSpecialSummons(topChain) && this.state.lp[0] <= 3500)
        consider(ch, 890, 'chain-ghost-sister-survive', card, desc);

      // 1. ALWAYS trigger mandatory/high-value engine triggers!
      if (code === C.fountain && loc === SZ && desc === C.fountain * 16) {
        // Draw up to 3! Highest priority in the entire deck!
        consider(ch, 1000, 'chain-fountain-draw', card, desc);
        continue;
      }
      if (code === C.hugin && loc === MZ) {
        if (this.needFountainNow() && this.remainingInDeck(C.fountain) > 0 && this.ownHand.length >= 1) {
          consider(ch, 990, 'chain-hugin-search-fountain', card, desc);
        }
        continue;
      }
      if (code === C.geri) {
        if (this.geriEffectWorth(idx, loc))
          consider(ch, idx === 0 ? 985 : 960, idx === 0 ? 'chain-geri-recover-fountain' : 'chain-geri-pop', card, desc);
        continue;
      }
      if (code === C.freki && (idx === 0 && loc === MZ && this.frekiMill(card) ||
          idx === 1 && loc === GY && !this.memory.drawLocked && this.runickQPsInGY())) {
        consider(ch, 950, idx === 0 ? 'chain-freki-mill' : 'chain-freki-recover', card, desc);
        continue;
      }
      if (code === C.incredibleEcclesia && loc === GY && idx === 1 && this.state.phase === END && !this.memory.drawLocked) {
        consider(ch, 900, 'chain-ecclesia-recover', card, desc);
        continue;
      }
      if (code === C.munin && loc === MZ) {
        if (idx === 1 && topIsOpp && !publicActivationNegationProtected(topChain, this.utilityFrame())) {
          consider(ch, 975, 'chain-munin-negate-target', card, desc);
        } else if (idx === 2) {
          consider(ch, 850, 'chain-munin-gain-lp', card, desc);
        }
        continue;
      }
      if (code === C.sleipnir && loc === MZ) {
        if (idx === 1 && !this.breaksMineLock(1, 0)) {
          const result = this.drawAdjusted({ score: 935, reason: 'chain-sleipnir-token' }, [0]);
          if (result.score > 0) consider(ch, result.score, result.reason, card, desc);
          continue;
        }
        if (idx === 0 && (isBattlePhase(this.state.phase) || this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2000))) {
          consider(ch, 870, 'chain-sleipnir-banish', card, desc);
          continue;
        }
      }

      // 2. Engine triggers for Spright / Naturia / Bystial
      if (code === C.sprightBlue || code === C.sprightJet || code === C.ipiria || code === C.capshell
        || code === C.naturiaCamellia || code === C.naturiaSacredTree
        || code === C.guidingQuem || code === C.bystialMagnamhut || code === C.legatia || code === C.coralDragon || code === C.triEdgeMaster
        || code === C.chengying || code === C.brandedRegained || code === C.goldenSwordsoul) {
        if (code === C.bystialMagnamhut && loc === MZ) {
          consider(ch, 945, 'chain-magnamhut-search', card, desc);
          continue;
        }
        if (code === C.brandedRegained && loc === SZ) {
          const result = this.regainedScore(idx);
          if (result.score > 0) consider(ch, result.score, result.reason, card, desc);
          continue;
        }
        if (code === C.chengying && loc === MZ) {
          if (this.oppMZ.length > 0 || this.oppSZ.length > 0 || this.oppGY.length > 0) {
            consider(ch, 955, 'chain-chengying-banish', card, desc);
          }
          continue;
        }
        if (code === C.naturiaCamellia || code === C.naturiaSacredTree || code === C.guidingQuem
          || code === C.sprightBlue || code === C.sprightJet || code === C.ipiria || code === C.capshell
          || code === C.legatia
          || code === C.coralDragon || code === C.triEdgeMaster || code === C.goldenSwordsoul) {
          consider(ch, 930, `chain-trigger-${code}`, card, desc);
          continue;
        }
      }

      if (code === C.bystialSaronir && loc === GY) {
        if ([C.bystialLubellion, C.brandedRegained].some(id => this.remainingInDeck(id) > 0))
          consider(ch, 930, 'chain-saronir-send', card, desc);
        continue;
      }
      if (code === C.bystialDruiswurm && loc === GY) {
        if (!this.breaksMineLock(0, -1) && this.oppMZ.some(c => isFaceUp(c) && publicMonsterTargetable(c)))
          consider(ch, 930, 'chain-druiswurm-send', card, desc);
        continue;
      }
      if (code === C.disPater && loc === MZ && topIsOpp && topChain) {
        if (assessPublicEffect(topChain, this.utilityFrame()).priority >= 40) {
          if (idx === 0) consider(ch, 976, 'chain-dis-pater-negate', card, desc);
          if (idx === 1 && topChain.location === MZ &&
              this.oppMZ.some(c => c.sequence === topChain.sequence && c.code === topChain.code))
            consider(ch, 906, 'chain-dis-pater-destroy', card, desc);
        }
        continue;
      }

      // 3. Negates on Chain! (Baronne, Dis Pater, Naturia Beast/Barkion/Sunflower, Spright Red/Carrot, Apollousa)
      if (topIsOpp && topChain) {
        const oppAssessment = assessPublicEffect(topChain);
        const worthy = oppAssessment.priority >= 40;

        if (code === C.naturiaBeast && loc === MZ) {
          consider(ch, 965, 'chain-naturia-beast-negate-spell', card, desc);
          continue;
        }
        if (code === C.naturiaBarkion && loc === MZ) {
          consider(ch, 960, 'chain-naturia-barkion-negate-trap', card, desc);
          continue;
        }
        if ((code === C.baronne || code === C.apollousa
          || code === C.sprightRed || code === C.sprightCarrot || code === C.naturiaSunflower) && loc === MZ) {
          if (worthy && !publicActivationNegationProtected(topChain)) {
            consider(ch, 950, `chain-negate-${code}`, card, desc);
          }
          continue;
        }
      }

      // 4. Shared Handtraps (Ash, Imperm, Nibiru, Mulcharmy Fuwalos) & Called/Crossout
      if (code === C.maxx && loc === HAND) {
        const immediateThreat = topIsOpp && publicEffectSpecialSummons(topChain) && isBattlePhase(this.state.phase) &&
          this.ownMZ.length === 0 && this.state.lp[0] <= 2000;
        if (isOppTurn && !this.memory.drawLocked && this.deckCount(0, 25) > 1 &&
            (this.state.phase <= MAIN1 || immediateThreat))
          consider(ch, 930, 'chain-maxx', card, desc);
        continue;
      }
      if (code === C.mulcharmyFuwalos && loc === HAND) {
        const frame = this.utilityFrame();
        const responding = topIsOpp && publicEffectSpecialSummons(topChain);
        const score = drawHandTrapScore(card, responding ? { ...frame, phase: BATTLE_START, chains: [topChain] } : frame, {
          drawLocked: false, ownDrawTaxActive: false, opponentDrawTaxActive: false, canContinueWithoutSearch: false,
        });
        if (this.state.phase <= MAIN1 && (score ?? 0) > 0) consider(ch, 920, 'chain-fuwalos', card, desc);
        continue;
      }
      if (code === C.droll && this.state.phase === END) continue;
      if (code === C.ash || code === C.imperm || code === C.nibiru || code === C.veiler || code === C.droll) {
        const sc = standardHandTrapScore(card, this.utilityFrame(), {
          stopDraw: () => true,
          protectBoard: this.ownMZ.length > 0 || this.hasFaceUpFountain(),
          preserveLightRoute: false,
          priorityFieldTargets: new Set<number>(),
        }) ?? 0;
        if (sc >= 55) {
          consider(ch, 860 + Math.min(80, sc), `chain-handtrap-${code}`, card, desc);
        }
        continue;
      }
      if (code === C.called) {
        const frame = this.utilityFrame();
        const target = drawInterruptionCounterTarget(card, frame) ?? calledEffectTarget(card, frame) ??
          calledRevivalTargetInstance(card, frame)?.code;
        if (target) {
          consider(ch, 925, 'chain-called-by', card, desc);
        }
        continue;
      }
      if (code === C.crossout && topIsOpp && topChain) {
        const targetCode = drawInterruptionCounterTarget(card, this.utilityFrame());
        if (targetCode && this.remainingInDeck(targetCode) > 0) {
          this.memory.crossoutTargetCode = targetCode;
          consider(ch, 940, `chain-crossout-${targetCode}`, card, desc);
        }
        continue;
      }

      // 5. Floodgate Traps & Field-Trap Locks on opponent's turn
      if ((code === C.demiseOfTheLand || code === C.metaverse) && isOppTurn) {
        if (this.oppMZ.length > this.ownMZ.length && !this.hasActiveMysticMine() && this.remainingInDeck(C.mysticMine) > 0) {
          consider(ch, 975, `chain-mine-tutor-${code}`, card, desc);
          continue;
        }
        if (!this.hasFaceUpFountain() && !this.hasActiveMysticMine() && this.remainingInDeck(C.fountain) > 0) {
          consider(ch, 920, `chain-fountain-tutor-${code}`, card, desc);
          continue;
        }
        continue;
      }
      if (code === C.widowAnchor && isOppTurn && this.oppMZ.some(m => isFaceUp(m) && !m.disabled && publicMonsterTargetable(m))) {
        if (!this.isMineLockingOpp()) {
          consider(ch, 918, 'chain-widow-anchor', card, desc);
        }
        continue;
      }
      if (FLOODGATES.has(code) && loc === SZ && isOppTurn) {
        if (code === C.skillDrain || code === C.tcboo || code === C.gozenMatch || code === C.rivalry) {
          const pending = !!topChain && topIsOpp && publicEffectSpecialSummons(topChain);
          const value = this.floodgateValue(code, pending);
          if (value > 0) consider(ch, 885 + Math.min(60, value / 2), `chain-floodgate-${code}`, card, desc);
          continue;
        }
        if (code === C.soulDrain && (this.state.lp[0] ?? 8000) > 1000 && (this.oppGY.length >= 1 || topIsOpp)) {
          consider(ch, 915, 'chain-soul-drain', card, desc);
          continue;
        }
        if (code === C.graveSuperancient && (this.oppMZ.length >= 1 || topIsOpp || this.state.phase === MAIN1)) {
          consider(ch, 914, `chain-floodgate-${code}`, card, desc);
          continue;
        }
        if (code === C.synchroZone) {
          // Don't lock our own Inspector Boarder from attacking if opponent has no >=2000 ATK attacker!
          const boarderWinning = this.ownMZ.some(m => m.code === C.inspectorBoarder && isFaceUp(m))
            && !this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2000);
          if (!boarderWinning && (this.oppMZ.length >= 1 || topIsOpp)) {
            consider(ch, 914, `chain-floodgate-${code}`, card, desc);
          }
          continue;
        }
        if (code === C.tyrantsTirade && this.ownMZ.length >= 2 && this.hasFaceUpFountain()) {
          consider(ch, 840, 'chain-tyrants-tirade', card, desc);
          continue;
        }
      }

      // 6. Bystials & Ishizu shufflers as Quick Effects on opponent's turn
      if (BYSTIAL_LV6.has(code) && loc === HAND) {
        const value = this.bystialSummonValue();
        const result = this.drawAdjusted({ score: value, reason: `chain-bystial-${code}` }, [HAND], value >= 875 ? 150 : 0);
        if (result.score > 0) consider(ch, result.score, result.reason, card, desc);
        continue;
      }
      if (code === C.bystialBaldrake && loc === MZ && isOppTurn) {
        if (this.oppMZ.length > 0 && this.ownMZ.length >= 2 && !this.breaksMineLock(-1, -1)) {
          consider(ch, 880, 'chain-baldrake-banish', card, desc);
        }
        continue;
      }
      if ((code === C.keldo || code === C.mudora) && loc === GY && isOppTurn) {
        if (this.hasShuffleTarget() && (topIsOpp || this.state.phase === END)) {
          consider(ch, 875, 'chain-ishizu-shuffle', card, desc);
        }
        continue;
      }

      // 7. Spright / Naturia / Generic Quick Disruptions
      if (code === C.sprightDoubleCross && loc === SZ && isOppTurn) {
        if (this.oppMZ.length > 0 || this.oppGY.length > 0) {
          consider(ch, 885, 'chain-double-cross', card, desc);
        }
        continue;
      }
      if (code === C.sprightSmashers && isOppTurn && (this.oppMZ.length > 0 || this.oppSZ.length > 0)) {
        consider(ch, 880, 'chain-smashers', card, desc);
        continue;
      }
      if (code === C.forbiddenDroplet && isOppTurn && this.canPayDroplet(card)) {
        consider(ch, 890, 'chain-droplet', card, desc);
        continue;
      }
      if (code === C.ipMasq && loc === MZ && isOppTurn && [MAIN1, MAIN2].includes(this.state.phase) && this.ownMZ.length >= 2) {
        if (this.hasExtraCard(C.spLittleKnight) || this.hasExtraCard(C.knightmareUnicorn)) {
          consider(ch, 855, 'chain-ip-link', card, desc);
        }
        continue;
      }
      if (code === C.spLittleKnight && loc === MZ) {
        if (idx === 0 && this.spOnSummonWorth())
          consider(ch, 895, 'chain-sp-summon-banish', card, desc);
        if (idx === 1 && this.spTemporaryWorth())
          consider(ch, 885, 'chain-sp-temp-banish', card, desc);
        continue;
      }
      if (code === C.naturiaMoleCricket && loc === GY && !this.breaksMineLock(1, 0)) {
        const result = this.drawAdjusted({ score: 942, reason: 'chain-cricket-revive' }, [GY]);
        if (result.score > 0) consider(ch, result.score, result.reason, card, desc);
        continue;
      }
      if (code === C.naturiaMoleCricket && loc === MZ && isOppTurn) {
        if (!this.breaksMineLock(this.ownMZ.some(c => c.code === C.naturiaCamellia && !c.disabled) ? 1 : 0, 0)) {
          const result = this.drawAdjusted({ score: 900, reason: 'chain-cricket-opp-turn' }, [DECK], 125);
          if (result.score > 0) consider(ch, result.score, result.reason, card, desc);
        }
        continue;
      }
      if (code === C.naturiaBlessing && isOppTurn) {
        const camellia = this.ownMZ.some(c => c.code === C.naturiaCamellia && isFaceUp(c) && !c.disabled);
        const sunflower = this.ownMZ.some(c => c.code === C.naturiaSunflower && isFaceUp(c) && !c.disabled);
        if (idx === 0 && !this.breaksMineLock(1, 0) &&
            [...this.ownGY, ...this.ownHand].some(c => camellia && !sunflower && c.code === C.naturiaSunflower ||
              !camellia && c.code === C.naturiaCamellia ||
              c.code === C.naturiaMoleCricket && this.state.phase !== END)) {
          const result = this.drawAdjusted({ score: 925, reason: 'chain-blessing-revive-naturia' },
            [this.naturiaBlessingSource()], this.naturiaBlessingPayoff(0));
          if (result.score > 0) consider(ch, result.score, result.reason, card, desc);
        }
        if (idx === 1 && (!(camellia && sunflower) || this.oppSZ.length >= 2)) {
          const result = this.drawAdjusted({ score: 870, reason: 'chain-blessing-synchro' }, [EXTRA]);
          if (result.score > 0) consider(ch, result.score, result.reason, card, desc);
        }
        continue;
      }
      if (code === C.radiantTyphoon && isOppTurn && (this.state.phase === END || this.ownHand.length <= 2)) {
        consider(ch, 780, 'chain-radiant-typhoon', card, desc);
        continue;
      }

      // 8. Runick Quick-Plays on Opponent's Turn (from Hand via Fountain, or Set on Field!)
      if (RUNICK_QPS.has(code) && isOppTurn) {
        const s = this.scoreRunickOppChain(card, idx, topChain ?? null);
        const adjusted = idx === 1 ? this.drawAdjusted(s, [EXTRA], 230) : s;
        if (adjusted.score > 0) consider(ch, adjusted.score, adjusted.reason, card, desc, s.threatIndex);
        continue;
      }
    }

    if (best) {
      if (best.card?.code === C.spLittleKnight) this.memory.spFirstTarget = '';
      if (best.card?.code === C.called) {
        const frame = this.utilityFrame();
        const instance = calledRevivalTargetInstance(best.card, frame);
        const code = instance?.code ?? drawInterruptionCounterTarget(best.card, frame) ?? calledEffectTarget(best.card, frame);
        this.memory.calledTarget = code ? { code, instance } : undefined;
      }
      if (best.threatIndex !== undefined && best.card) {
        this.memory.fountainDefense.set(best.threatIndex + 1, { code: best.card.code, threatIndex: best.threatIndex });
      }
      return this.decide(best.reason, { value: best.choice.value }, best.card, best.desc);
    }

    if (pass && !forced) return this.decide('chain-pass', { value: pass.value });
    const fallbackCh = choices.find(c => c.label !== L.pass) ?? choices[0]!;
    return this.decide('chain-forced', { value: fallbackCh.value }, this.resolveCard(fallbackCh.card), fallbackCh.descriptionId);
  }

  private scoreRunickOppChain(card: Card, idx: number, topChain: ChainEntry | null): { score: number; reason: string; threatIndex?: number } {
    const code = card.code;
    const topIsOpp = !!topChain && topChain.player === 1 && !topChain.negated;

    // Branch 1: Emergency Hugin to protect Fountain/Backrow from Destruction!
    if (idx === 1) {
      if (this.breaksMineLock(1, 0)) return { score: 0, reason: 'keep-mine-lock' };
      if (!this.emzOccupied() && topIsOpp && topChain
        && (publicEffectClearsBackrow(topChain) || publicEffectClearsBoard(topChain))
        && this.hasFaceUpFountain() && this.hasExtraCard(C.hugin)) {
        return { score: 970, reason: `chain-hugin-protect-fountain-${code}`, threatIndex: topChain.index };
      }
      // Emergency shield during opponent Battle Phase when our MZ is empty!
      if (!this.emzOccupied() && isBattlePhase(this.state.phase) && this.ownMZ.length === 0
        && (this.hasExtraCard(C.sleipnir) || this.hasExtraCard(C.hugin) || this.hasExtraCard(C.geri))) {
        return { score: 875, reason: `chain-runick-battle-shield-${code}` };
      }
      return { score: 0, reason: 'skip-opp-runick-ss' };
    }

    // Branch 0: Runick Disruption + Mill!
    if (idx === 0) {
      if (code === C.dispelling) {
        return { score: 910, reason: 'chain-dispelling-handrip' };
      }
      if (code === C.freezingCurses) {
        const oppMonsterAct = topIsOpp && topChain && topChain.location === MZ;
        if (oppMonsterAct || this.oppMZ.some(m => isFaceUp(m) && !m.disabled && publicNegationTargetValue(m) >= 40)) {
          return { score: oppMonsterAct ? 915 : 850, reason: 'chain-freezing-curses' };
        }
        if (this.state.phase === END && this.hasFaceUpFountain() && this.oppMZ.some(m => isFaceUp(m))) {
          return { score: 790, reason: 'chain-freezing-end-fountain' };
        }
        return { score: 0, reason: 'hold-opp-freezing' };
      }
      if (code === C.flashingFire) {
        if (this.breaksMineLock(0, -1)) return { score: 0, reason: 'keep-mine-lock' };
        if (this.oppMZ.some(m => isFaceUp(m) && (effectiveAtk(m) >= 1800 || publicNegationTargetValue(m) >= 40))) {
          return { score: 895, reason: 'chain-flashing-fire' };
        }
        if ((isBattlePhase(this.state.phase) || this.state.phase === END) && this.oppMZ.length > 0) {
          return { score: 830, reason: 'chain-flashing-fire-bp-ep' };
        }
        return { score: 0, reason: 'hold-opp-flashing' };
      }
      if (code === C.destruction) {
        const oppSTAct = topIsOpp && topChain && topChain.location === SZ;
        if (oppSTAct || this.oppSZ.some(s => isFaceUp(s)) || this.state.phase === END) {
          if (this.oppSZ.length > 0) return { score: oppSTAct ? 905 : 845, reason: 'chain-destruction-st' };
        }
        return { score: 0, reason: 'hold-opp-destruction' };
      }
      if (code === C.slumber) {
        if (isBattlePhase(this.state.phase) && this.oppMZ.some(c => isFaceUp(c) && isAttackPos(c) &&
            publicMonsterTargetable(c, this.utilityFrame()) &&
            (!this.memory.attackingCard || c.sequence === this.memory.attackingCard.sequence && this.memory.attackingCard.controller === 1))) {
          return { score: 885, reason: 'chain-slumber-stop-attack' };
        }
        if (this.state.phase === END && this.hasFaceUpFountain() && (this.ownMZ.length > 0 || this.oppMZ.length > 0)) {
          return { score: 780, reason: 'chain-slumber-end-fountain' };
        }
        return { score: 0, reason: 'hold-opp-slumber' };
      }
      if (code === C.tip) {
        if (this.state.phase === END || (this.hasFaceUpFountain() && this.memory.usedFountainDrawTurn !== this.state.turn)) {
          return { score: 840, reason: 'chain-tip-opp-turn' };
        }
        return { score: 0, reason: 'hold-opp-tip' };
      }
      if (code === C.smitingStorm) {
        const oppCount = this.oppMZ.length + this.oppSZ.length;
        if (oppCount >= 2 && (this.state.phase === END || this.oppDeckCount() <= 10)) {
          return { score: 835, reason: 'chain-smiting-storm-ep' };
        }
        return { score: 0, reason: 'hold-opp-smiting' };
      }
      if (code === C.goldenDroplet) {
        if (this.oppDeckCount() <= 8 || (this.state.phase === END && this.hasFaceUpFountain() && this.memory.usedFountainDrawTurn !== this.state.turn)) {
          return { score: 820, reason: 'chain-droplet-ep' };
        }
        return { score: 0, reason: 'hold-opp-droplet' };
      }
    }

    return { score: 0, reason: 'skip-opp-runick' };
  }

  // ==================== EFFECT YES/NO & YES/NO & OPTION (12, 13, 14) ====================

  private selectEffectYn(): Decision {
    const code = artworkCode(this.prompt.code || this.prompt.card?.code || 0);
    const desc = artworkDescription(this.prompt.description ?? this.prompt.card?.description ?? 0);
    const accept = (reason: string) => {
      if (code) {
        this.memory.lastActionCode = code;
        this.memory.lastActionDesc = desc;
      }
      return this.decide(reason, { value: 1 });
    };

    if (code === C.baronne && (descIndex(code, desc) === 2 || this.state.phase === 2 && (desc === 0 || desc === 221))) {
      const slot = this.prompt.card?.sequence ?? 0;
      return this.memory.spentBaronne.has(slot) && this.ownGY.some(c =>
        isMonster(c) && (c.level ?? 0) >= 1 && (c.level ?? 0) <= 9) ?
        accept('baronne-revive') : this.decide('keep-baronne-negate', { value: 0 });
    }

    // Hugin destruction replacement (desc 96): ALWAYS protect Fountain / Floodgates!
    if (code === C.hugin) {
      if (desc === 96) {
        return accept('hugin-protect-yes');
      }
      if (this.needFountainNow() && this.remainingInDeck(C.fountain) > 0 && this.ownHand.length >= 1) {
        return accept('hugin-search-yes');
      }
      return this.decide('hugin-search-no', { value: 0 });
    }

    // S:P Little Knight on-summon banish: NEVER banish own cards when opponent has nothing on field or GY!
    if (code === C.spLittleKnight) {
      this.memory.spFirstTarget = '';
      if (descIndex(code, desc) === 1) return this.spTemporaryWorth()
        ? accept('sp-temp-banish-yes') : this.decide('sp-temp-banish-no', { value: 0 });
      if (this.spOnSummonWorth()) {
        return accept('sp-summon-banish-yes');
      }
      return this.decide('sp-summon-banish-no', { value: 0 });
    }

    if (code === C.bystialSaronir || code === C.bystialDruiswurm || code === C.naturiaMoleCricket) {
      const offered = this.prompt.card;
      const grave = offered?.location === GY || descIndex(code, desc) === 1;
      if (grave) {
        const yes = code === C.bystialSaronir ? [C.bystialLubellion, C.brandedRegained].some(id => this.remainingInDeck(id) > 0) :
          code === C.bystialDruiswurm ? !this.breaksMineLock(0, -1) && this.oppMZ.some(c => isFaceUp(c) && publicMonsterTargetable(c)) :
          !this.breaksMineLock(1, 0) && this.drawAdjusted({ score: 942, reason: 'cricket-revive' }, [GY]).score > 0;
        return yes ? accept('grave-trigger-yes') : this.decide('grave-trigger-no', { value: 0 });
      }
    }

    // Naturia Camellia replacement / send-to-GY -> ALWAYS YES!
    if (code === C.naturiaCamellia) {
      return accept('camellia-yes');
    }

    // Runick Fountain draw -> ALWAYS YES!
    if (code === C.fountain) {
      return accept('fountain-draw-yes');
    }

    if (code === C.brandedRegained) {
      return this.regainedScore(descIndex(code, desc)).score > 0 ?
        accept('regained-yes') : this.decide('regained-hold', { value: 0 });
    }

    // Spright Red / Carrot destroy? -> YES!
    if (code === C.sprightRed || code === C.sprightCarrot) {
      return accept('spright-destroy-yes');
    }

    // The summon trigger pays a discard before targeting. The optional draw is a separate question.
    if (code === C.knightmareUnicorn || code === C.knightmareCerberus) {
      if (this.prompt.opcode === 13 && desc === code * 16 + 1) return accept('knightmare-draw-yes');
      const target = this.oppMZ.length > 0 ||
        code === C.knightmareUnicorn && this.oppSZ.length > 0;
      return this.ownHand.length && target ? accept('knightmare-removal') :
        this.decide('knightmare-no-target-or-cost', { value: 0 });
    }

    // Legatia pop highest ATK opp monster -> YES if opponent has monsters!
    if (code === C.legatia) {
      return this.oppMZ.length > 0 ? accept('legatia-pop-yes') : this.decide('legatia-pop-no', { value: 0 });
    }

    if ((code === C.keldo || code === C.mudora) && this.prompt.card?.location !== HAND)
      return this.hasShuffleTarget() ? accept('ishizu-shuffle') : this.decide('hold-ishizu', { value: 0 });

    // Mudora place Gravekeeper's Trap -> NO (not in deck)
    if (code === C.mudora) {
      return this.decide('mudora-trap-no', { value: 0 });
    }

    if (code === C.geri) {
      return this.geriEffectWorth(descIndex(code, desc), this.prompt.card?.location)
        ? accept('geri-yes') : this.decide('geri-no', { value: 0 });
    }
    if (code === C.disPater && descIndex(code, desc) === 1 &&
        !this.oppMZ.some(c => this.memory.chain.at(-1)?.code === c.code &&
          this.memory.chain.at(-1)?.sequence === c.sequence))
      return this.decide('dis-pater-hold-destruction', { value: 0 });
    // Default YES for positive own triggers
    return accept(`effectyn-yes-${code}`);
  }

  private selectYesNo(): Decision {
    const desc = this.prompt.description ?? 0;
    const descCode = artworkCode(Math.floor(desc / 16));
    const act = this.memory.lastActionCode;
    if (act === C.mudora || descCode === C.mudora) return this.decide('yesno-mudora-no', { value: 0 });
    if (act === C.widowAnchor || descCode === C.widowAnchor) {
      return this.decide('yesno-widow-steal', { value: this.hasActiveMysticMine() ? 0 : 1 });
    }
    if (act === C.legatia || descCode === C.legatia) return this.decide('yesno-legatia', { value: this.oppMZ.length > 0 ? 1 : 0 });
    if (act === C.sprightRed || act === C.sprightCarrot || act === C.naturiaCamellia || act === C.hugin
      || descCode === C.sprightRed || descCode === C.sprightCarrot || descCode === C.naturiaCamellia || descCode === C.hugin) {
      return this.decide(`yesno-yes-${descCode || act}`, { value: 1 });
    }
    return this.decide(`yesno-default-${desc}`, { value: 1 });
  }

  private selectOption(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();

    const resolving = this.memory.chain.find(link => link.index === this.memory.resolvingIndex);
    const act = this.prompt.code ?? resolving?.code ?? this.memory.lastActionCode;
    const description = (c: Choice) => c.descriptionId ?? Number(c.label);

    // Metaverse uses the generic Add to hand / Activate options.
    const activate = choices.find(c => description(c) === 1150);
    const add = choices.find(c => description(c) === 1190);
    if (activate && (act === C.metaverse || add && !resolving && !this.prompt.code))
      return this.decide('opt-metaverse-activate', { value: activate.value });

    // Radiant Typhoon (绚岚之见神): prefer draw effect (idx 2) or activate (idx 0)
    if (act === C.radiantTyphoon) {
      const drawOpt = choices.find(c => descIndex(C.radiantTyphoon, c.descriptionId) === 2) ?? choices[0]!;
      return this.decide('opt-radiant-typhoon', { value: drawOpt.value });
    }

    // Spright Double Cross: steal monster (1) > revive (2) > attach (0)
    if (act === C.sprightDoubleCross) {
      const steal = choices.find(c => descIndex(C.sprightDoubleCross, c.descriptionId) === 1);
      const revive = choices.find(c => descIndex(C.sprightDoubleCross, c.descriptionId) === 2);
      const pick = steal ?? revive ?? choices[0]!;
      return this.decide('opt-double-cross', { value: pick.value });
    }

    // Spright Smashers: banish opp card (idx 2)
    if (act === C.sprightSmashers) {
      const ban = choices.find(c => descIndex(C.sprightSmashers, c.descriptionId) === 2) ?? choices[choices.length - 1]!;
      return this.decide('opt-smashers-banish', { value: ban.value });
    }

    // Naturia Blessing: prefer SS (0) over Synchro (1) if main phase
    if (act === C.naturiaBlessing) {
      const ss = choices.find(c => descIndex(C.naturiaBlessing, c.descriptionId) === 0) ?? choices[0]!;
      return this.decide('opt-naturia-blessing', { value: ss.value });
    }

    return this.decide('opt-first', { value: choices[0]!.value });
  }

  // ==================== PLACE / POSITION / COUNTER / ORDER / ANNOUNCE ====================

  private selectPlace(): Decision {
    const places = this.prompt.places ?? [];
    const count = Math.max(1, this.prompt.count ?? 1);
    if (places.length === 0) return this.fallback();

    const scored = places.map((p, idx) => {
      let sc = 100 - idx;
      if (p.location === MZ && (p.sequence ?? 0) >= 5) sc += 50; // EMZ
      if (p.location === MZ && (p.sequence === 1 || p.sequence === 3)) sc += 25;
      if (p.location === SZ && p.sequence === 2) sc += 15;
      if (this.prompt.opcode === 18 && p.controller === 0 && p.location === SZ &&
          this.memory.impermColumns.has(p.sequence)) sc -= 1000;
      return { idx, sc };
    });
    scored.sort((a, b) => b.sc - a.sc || a.idx - b.idx);
    return this.decide('place-select', { indices: scored.slice(0, Math.min(count, scored.length)).map(s => s.idx) });
  }

  private selectPosition(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();
    const code = artworkCode(this.prompt.code ?? this.prompt.card?.code ?? 0);

    const atkChoice = choices.find(c => c.value === 1);
    const defChoice = choices.find(c => c.value === 4);

    // Defensive summons: Hugin (0/0), Munin (0/2000), Geri (0/1000), Bagooska (2100/2000), I:P (800), Mole Cricket (0/0), Sunflower (500/0)
    if (defChoice && (code === C.hugin || code === C.munin || code === C.geri || code === C.bagooska
      || code === C.naturiaMoleCricket || code === C.capshell || code === C.ipiria
      || (this.state.turn === 1 && (code === C.sprightBlue || code === C.sprightJet || code === C.sprightRed || code === C.sprightCarrot || code === C.guidingQuem)))) {
      return this.decide(`pos-def-${code}`, { value: defChoice.value });
    }
    if (atkChoice) return this.decide(`pos-atk-${code}`, { value: atkChoice.value });
    return this.decide('pos-default', { value: choices[0]!.value });
  }

  private selectCounter(): Decision {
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

  private selectOrder(): Decision {
    const cards = this.prompt.cards ?? [];
    return this.decide('order-default', { indices: cards.map((_, i) => i) });
  }

  private announceCard(): Decision {
    const announce = this.prompt.announceCards ?? [];
    const lastOpp = [...this.memory.chain].reverse().find(e => e.player === 1 && !e.negated);
    const inDeckPick = (code: number) => code > 0 && this.remainingInDeck(code) > 0;
    if (this.memory.lastActionCode === C.crossout || this.deck.main.includes(C.crossout)) {
      const targetCode = this.memory.crossoutTargetCode || lastOpp?.code || 0;
      if (inDeckPick(targetCode)) {
        const match = announce.find(c => c.code === targetCode);
        if (match) return this.decide(`announce-counter-${match.code}`, { value: match.code });
        return this.decide(`announce-counter-${targetCode}`, { value: targetCode });
      }
      const inDeck = announce.find(c => inDeckPick(c.code));
      if (inDeck) return this.decide(`announce-crossout-indeck-${inDeck.code}`, { value: inDeck.code });
    }
    if (lastOpp) {
      const match = announce.find(c => c.code === lastOpp.code);
      if (match) return this.decide(`announce-counter-${match.code}`, { value: match.code });
    }
    const pick = announce.find(c => inDeckPick(c.code))
      ?? announce.find(c => c.code === C.ash || c.code === C.maxx)
      ?? announce[0];
    return this.decide('announce-card', { value: pick?.code ?? C.ash });
  }

  private announceRaceOrAttrib(): Decision {
    const choices = this.prompt.choices ?? [];
    const count = Math.max(1, this.prompt.count ?? 1);
    const isBits = this.prompt.kind === 'bits' || (this.prompt.count !== undefined && this.prompt.kind !== 'choice');
    if (choices.length === 0) return this.decide('announce-attr-race', isBits ? { indices: [] } : { value: 1 });
    // Gozen Match: keep LIGHT (0x10) if we control Inspector Boarder / Hugin / Majesty's Fiend
    const lightIdx = choices.findIndex(c => c.value === 0x10);
    if (isBits) {
      const order = choices.map((_, i) => i);
      if (lightIdx > 0 && this.ownMZ.some(m => isFaceUp(m) && ((m.attribute ?? 0) & 0x10) !== 0)) {
        order.splice(lightIdx, 1);
        order.unshift(lightIdx);
      }
      return this.decide('announce-attr-race', { indices: order.slice(0, Math.min(count, choices.length)) });
    }
    if (lightIdx >= 0 && this.ownMZ.some(m => isFaceUp(m) && ((m.attribute ?? 0) & 0x10) !== 0)) {
      return this.decide('announce-keep-light', { value: choices[lightIdx]!.value });
    }
    return this.decide('announce-attr-race', { value: choices[0]!.value });
  }

  private announceNumber(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.decide('announce-num-0', { value: 0 });
    // Smiting Storm: ALWAYS pick the MAXIMUM number to banish as many cards as possible!
    let best = choices[0]!;
    for (const ch of choices) {
      if (ch.value > best.value) best = ch;
    }
    return this.decide(`announce-num-max-${best.value}`, { value: best.value });
  }

  // ==================== SUM SELECTION (OPCODE 23) ====================

  private selectSum(): Decision {
    const prompt = this.prompt;
    const indices = selectNativeSum(prompt, c => this.scoreMaterial(this.resolveCard(c) ?? c));
    if (!indices) {
      if (prompt.cancelable) return this.decide('sum-no-legal-group', { cancel: true });
      throw new Error(`RunickPilot: no legal SELECT_SUM group for target ${prompt.target}`);
    }
    return this.decide('sum-exact', { indices });
  }

  // ==================== CARD SELECTION (OPCODES 15, 20, 26) ====================

  private selectCards(): Decision {
    const op = this.prompt.opcode;
    const rawCards = this.prompt.cards ?? [];
    const cards = rawCards.map(c => this.resolveCard(c) ?? c);
    const selected = (this.prompt.selected ?? []).map(c => this.resolveCard(c) ?? c);
    const min = Math.max(0, this.prompt.min ?? 1);
    const max = Math.min(cards.length, Math.max(min, this.prompt.max ?? min));
    const hint = typeof this.prompt.hint === 'number' ? this.prompt.hint : 0;
    const resolving = this.memory.chain.find(link => link.index === this.memory.resolvingIndex);
    const act = this.prompt.code || this.prompt.card?.code ||
      (resolving?.player === 0 ? resolving.code : this.memory.lastActionCode);

    if ((act === C.keldo || act === C.mudora) && cards.every(c => c.location === GY)) {
      const frame = this.utilityFrame();
      const ranked = cards.map((c, i) => ({ i, score: graveShuffleTargetValue(c, frame) }))
        .sort((a, b) => b.score - a.score);
      const useful = ranked.filter(x => x.score > 0).length;
      if ((!useful || selected.length >= 3) && (this.prompt.finishable || this.prompt.cancelable))
        return this.decide('finish-ishizu-shuffle', { cancel: true });
      const take = op === 26 ? 1 : Math.max(min, Math.min(max, useful));
      return this.decide('select-ishizu-shuffle', { indices: ranked.slice(0, take).map(x => x.i) });
    }

    if (op === 26) {
      if (this.prompt.finishable) {
        if (act === C.fountain && selected.length < 3 && cards.length > 0) {
          const bestIdx = this.pickBestIndices(cards, 1, 1, hint, act)[0];
          if (bestIdx !== undefined) return this.decide(`unselect-more-${act}`, { indices: [bestIdx] });
        }
        return this.decide('unselect-finish', { cancel: true });
      }
      if (cards.length === 0) return this.decide('unselect-cancel', { cancel: true });
      const idx = this.pickBestIndices(cards, 1, 1, hint, act)[0] ?? 0;
      return this.decide('unselect-pick', { indices: [idx] });
    }

    if (cards.length === 0) return this.decide('select-empty', { indices: [] });

    if (op === 20) {
      const need = Math.max(1, this.prompt.min ?? 1);
      const limit = Math.min(cards.length, Math.max(1, this.prompt.max ?? cards.length));
      const pool = cards.map((c, i) => ({
        i,
        v: this.scoreCardChoice(c, hint, act),
        w: Math.max(1, (rawCards[i] as Card & { tribute?: number }).tribute ?? (c as Card & { tribute?: number }).tribute ?? 1),
      })).sort((a, b) => b.v - a.v || a.i - b.i);
      let best: { indices: number[]; score: number } | undefined;
      const dfs = (at: number, chosen: number[], sum: number, score: number) => {
        if (sum >= need) {
          if (!best || score > best.score || (score === best.score && chosen.length < best.indices.length)) {
            best = { indices: [...chosen], score };
          }
          return;
        }
        if (chosen.length >= limit || at >= pool.length) return;
        dfs(at + 1, [...chosen, pool[at].i], sum + pool[at].w, score + pool[at].v);
        dfs(at + 1, chosen, sum, score);
      };
      if (pool.length <= 16) dfs(0, [], 0, 0);
      if (!best) {
        const picked: number[] = [];
        let sum = 0;
        for (const x of [...pool].sort((a, b) => b.w - a.w || b.v - a.v)) {
          if (picked.length >= limit) break;
          picked.push(x.i);
          sum += x.w;
          if (sum >= need) break;
        }
        if (sum >= need) best = { indices: picked, score: 0 };
      }
      if (best) return this.decide(`select-tribute-${act || hint}`, { indices: best.indices });
      if (this.prompt.cancelable) return this.decide('cancel-unpayable-tribute', { cancel: true });
    }

    // Battle Phase attack target selection
    if (op === 15 && (hint === H.attack || !hint && act === this.memory.lastAttackCode) && isBattleAttackTargetPrompt(
      this.state.turnPlayer === 0, isBattlePhase(this.state.phase), this.memory.chain.length,
      this.prompt.min ?? 0, this.prompt.max ?? 0, cards,
    )) {
      const attacker = this.resolveCard(this.memory.attackSource);
      if (!attacker) throw new Error('Runick attack selection missing attacker');
      const ranked = cards.map((c, i) => ({ i, sc: this.battleValue(attacker, c) })).sort((a, b) => b.sc - a.sc);
      if (ranked[0]!.sc <= 0 && this.prompt.cancelable) return this.decide('cancel-unsafe-attack', { cancel: true });
      return this.decide('select-battle-target', { indices: [ranked[0]!.i] });
    }
    const effect = descIndex(act, this.prompt.description ?? resolving?.description ?? this.memory.lastActionDesc);
    if (act === C.spLittleKnight && effect === 0 && expandFieldFirstSelection(this.prompt, hint) &&
        cards.every(c => c.controller === 0) && this.oppGY.length)
      return this.decide('sp-expand-to-opposing-graveyard', { cancel: true });

    let want = min;
    if (max > min) {
      // Fountain: ALWAYS recycle up to 3 Runick QPs to draw 3!
      // Mole Cricket: ALWAYS summon max (2) when opponent controls highest ATK monster!
      if (act === C.fountain || act === C.naturiaMoleCricket || cards.every(c => c.controller === 0 && c.location === GY && RUNICK_QPS.has(c.code))) {
        want = max;
      } else if (act === C.forbiddenDroplet) {
        const oppThreats = this.oppMZ.filter(m => isFaceUp(m) && (effectiveAtk(m) >= 2000 || publicNegationTargetValue(m) >= 50)).length;
        want = Math.min(max, Math.max(min, Math.min(2, oppThreats || 1)));
      } else if (hint === H.destroy || hint === H.banish || hint === H.bounce) {
        const oppCount = cards.filter(c => c.controller === 1).length;
        want = Math.min(max, Math.max(min, oppCount));
      }
    }

    const indices = this.pickBestIndices(cards, min, want, hint, act);
    if (act === C.spLittleKnight && effect === 1 &&
        !this.memory.spFirstTarget && cards[indices[0]]?.controller === 0)
      this.memory.spFirstTarget = cardKey(cards[indices[0]]);
    return this.decide(`select-cards-${act || hint}`, { indices });
  }

  private pickBestIndices(cards: Card[], min: number, want: number, hint: number, act: number): number[] {
    const scored = cards.map((c, idx) => ({ idx, sc: this.scoreCardChoice(c, hint, act) }));
    scored.sort((a, b) => b.sc - a.sc || a.idx - b.idx);
    const count = Math.max(min, Math.min(want, cards.length));
    return scored.slice(0, count).map(s => s.idx);
  }

  private resolvingFountainDefense(): boolean {
    const link = this.memory.resolvingIndex
      ? this.memory.chain.find(entry => entry.index === this.memory.resolvingIndex)
      : this.memory.chain.at(-1);
    if (!link || link.player !== 0 || link.negated || !RUNICK_QPS.has(link.code) ||
        descIndex(link.code, link.description) !== 1 || !this.hasFaceUpFountain()) return false;
    const intent = this.memory.fountainDefense.get(link.index);
    const lastThreatIndex = intent?.code === link.code ? intent.threatIndex : link.index - 1;
    return this.memory.chain.some(threat => threat.index <= lastThreatIndex && threat.player === 1 && !threat.negated &&
      (publicEffectClearsBackrow(threat) || publicEffectClearsBoard(threat)));
  }

  private scoreCardChoice(c: Card, hint: number, act: number): number {
    const code = c.code;
    const ctrl = c.controller ?? 0;
    const loc = c.location ?? 0;

    // 0. Field Spell Tutors (Demise of the Land / Metaverse / Terraforming) & Engage
    // Match by card identity too (immune to CL2 overwriting lastActionCode!)
    if (ctrl === 0 && loc === DECK) {
      if (code === C.mysticMine || code === C.fountain) {
        if (this.oppMZ.length > this.ownMZ.length && !this.hasActiveMysticMine() && code === C.mysticMine) return 1700;
        if (code === C.fountain) return 1650;
        if (code === C.mysticMine) return 1600;
      }
      if (act === C.skyStrikerEngage && code === C.widowAnchor) return 1680;
    }

    if (act === C.naturiaBlessing && ctrl === 0 && loc === EXTRA) {
      if (code === C.naturiaBeast) return 1800;
      if (code === C.naturiaBarkion && this.oppSZ.length) return 1650;
    }
    if (act === C.geri && ctrl === 0 && loc === GY && code === C.fountain) return 1800;

    // 1. Choosing which Runick Fusion to Special Summon from Extra Deck!
    if (ctrl === 0 && loc === EXTRA && RUNICK_FUSIONS.has(code)) {
      if (code === C.hugin && this.resolvingFountainDefense()) return 1700;
      if (this.needFountainNow() && this.remainingInDeck(C.fountain) > 0 && code === C.hugin) return 1600;
      if (this.needFountainNow() && this.hasFountainInGY() && code === C.geri) return 1580;
      if (this.isSprightBuild() && !this.hasLevel2OrRank2OrLink2() && code === C.hugin) return 1550;
      if (this.ownMZ.some(m => isFaceUp(m) && isTuner(m) && (m.level ?? 0) === 4)) {
        if (this.isBystialBuild() && code === C.geri) return 1500; // 4+4=8 or 4+2=6 Coral!
        if (code === C.hugin) return 1480; // 4+2=6 Barkion / Coral Dragon!
      }
      if (code === C.sleipnir) return 1450;
      if (code === C.geri) return 1400;
      if (code === C.hugin) return 1350;
      if (code === C.munin) return 1300;
      return 1200;
    }

    // 2. Runick Fountain GY recycle priority (prefer recycling highest-value QPs)
    if (ctrl === 0 && loc === GY && RUNICK_QPS.has(code) && (act === C.fountain || hint === H.deck)) {
      if (code === C.tip) return 1550;
      if (code === C.freezingCurses) return 1500;
      if (code === C.flashingFire) return 1480;
      if (code === C.destruction) return 1460;
      if (code === C.slumber) return 1420;
      if (code === C.smitingStorm) return 1380;
      if (code === C.dispelling) return 1350;
      return 1300;
    }

    if (act === C.forbiddenDroplet && ctrl === 0 && (loc === HAND || loc === MZ || loc === SZ) && hint === H.grave) {
      return this.dropletCost(c);
    }
    if (act === C.spLittleKnight && ctrl === 0 && loc === MZ) {
      const effect = this.memory.chain.find(e => e.index === this.memory.resolvingIndex)?.description ?? this.memory.lastActionDesc;
      if (descIndex(act, effect) !== 1) return -1000;
      if (this.memory.spFirstTarget) return code === C.spLittleKnight ? -40 : BOSS_MONSTERS.has(code) ? -950 : -180 - effectiveAtk(c) / 100;
      const target = this.memory.chain.some(e => e.owner === 1 && !e.disabled &&
        e.targets?.some(t => t.controller === ctrl && t.location === loc && t.sequence === c.sequence));
      return target ? 1850 : code === C.spLittleKnight ? 1400 : 0;
    }
    if (act === C.disPater && loc === BANISHED && hint === H.deck)
      return ctrl === 1 ? 1600 - publicGraveRemovalValue(c) :
        1500 - (isMonster(c) && ((c.attribute ?? 0) & 0x30) ? effectiveAtk(c) / 10 + 200 : 0);
    if (act === C.naturiaBlessing && ctrl === 0 && (loc === HAND || loc === GY) && hint === H.special) {
      const camellia = this.ownMZ.some(x => x.code === C.naturiaCamellia && isFaceUp(x) && !x.disabled);
      const priority = camellia ? [C.naturiaSunflower, C.naturiaMoleCricket, C.naturiaCamellia] :
        [C.naturiaCamellia, C.naturiaMoleCricket, C.naturiaSunflower];
      const index = priority.findIndex(id => id === code);
      return index >= 0 ? 1700 - index * 150 + (loc === GY ? 30 : 0) : 300;
    }
    // 3. Discarding cost (Hugin, Coral Dragon, Knightmare, One for One, Droplet)
    if (ctrl === 0 && loc === HAND && (hint === H.discard || act === C.hugin || act === C.oneForOne || act === C.forbiddenDroplet)) {
      return this.scoreDiscardCost(c);
    }

    // 3.5 Runick Slumber target: during own turn prefer shielding own key monster; during opp turn prefer locking opp highest-ATK monster!
    if (act === C.slumber && loc === MZ) {
      if (this.state.turnPlayer === 0) {
        if (ctrl === 0) return 1500 + (BOSS_MONSTERS.has(code) ? 200 : 0) + (code === C.hugin ? 120 : 0);
        return 800;
      }
      const attacker = this.memory.attackingCard;
      if (ctrl === 1) return attacker?.controller === 1 && c.sequence === attacker.sequence ? 2400 :
        1500 + effectiveAtk(c) / 10;
      return 900 + (BOSS_MONSTERS.has(code) ? 150 : 0);
    }

    // 4. Targeting opponent's cards on Field (Flashing Fire, Destruction, Freezing Curses, Sleipnir, Baronne, Chengying, etc.)
    if (ctrl === 1 && (loc === MZ || loc === SZ)) {
      if (act === C.forbiddenDroplet && loc === MZ) {
        const source = this.memory.chain.find(link => link.player === 1 && !link.negated &&
          link.code === code && link.location === loc && link.sequence === c.sequence);
        return (source ? 1000 : 0) + publicNegationTargetValue(c, { targeted: false }) * 10 + effectiveAtk(c) / 100;
      }
      const mode = hint === H.banish ? 'banish' : hint === H.bounce ? 'return' : 'destroy';
      const base = publicFieldRemovalValue(c, new Set(), { mode }) * 20;
      const atkBonus = loc === MZ ? effectiveAtk(c) / 10 : 120;
      const faceBonus = isFaceUp(c) ? 80 : 0;
      const topOpp = [...this.memory.chain].reverse().find(e => e.player === 1 && !e.negated);
      const chainBonus = topOpp && topOpp.location === loc && topOpp.sequence === c.sequence ? 600 : 0;
      return 1000 + base + atkBonus + faceBonus + chainBonus;
    }

    if (act === C.called && ctrl === 1 && loc === GY && this.memory.calledTarget) {
      const target = this.memory.calledTarget;
      return code === target.code && (!target.instance || c.sequence === target.instance.sequence) ? 3200 : 0;
    }
    if (BYSTIAL_LV6.has(act) && loc === GY && hint === H.banish)
      return ctrl === 1 ? 1250 + graveInterruptionTargetValue(c, this.utilityFrame()) * 5 :
        c.code === C.bystialLubellion || c.code === C.guidingQuem ? -150 : 450 + Math.max(0, 2600 - effectiveAtk(c)) / 20;
    // 5. Targeting opponent's GY (Bystials, Called By, Chengying)
    if (ctrl === 1 && loc === GY) {
      const topOpp = [...this.memory.chain].reverse().find(e => e.player === 1 && !e.negated);
      const chainBonus = topOpp && topOpp.code === code ? 800 : 0;
      return 1100 + publicGraveRemovalValue(c) * 15 + chainBonus;
    }

    // 6. Never destroy/banish own key cards if opponent cards exist!
    if (ctrl === 0 && (loc === MZ || loc === SZ) && (hint === H.destroy || hint === H.banish || hint === H.bounce)) {
      if (code === C.fountain) return -500;
      if (BOSS_MONSTERS.has(code)) return -400;
      if (FLOODGATES.has(code)) return -350;
      return 100;
    }

    // 7. Deck searches & Special Summons from Deck/GY
    if (ctrl === 0 && (loc === DECK || loc === GY || loc === HAND || loc === BANISHED)) {
      return this.scoreOwnSearchOrSS(c, act);
    }

    // 8. Material / Tribute selection
    if (ctrl === 0 && loc === MZ) {
      return this.scoreMaterial(c);
    }

    return 500;
  }

  private scoreOwnSearchOrSS(c: Card, act: number): number {
    const code = c.code;

    // Runick Tip search
    if (act === C.tip) {
      if (this.needFountainNow() && code === C.fountain) return 1600;
      if (this.oppSZ.length > 0 && code === C.destruction) return 1520;
      if (this.oppMZ.length > 0 && code === C.flashingFire) return 1510;
      if (code === C.freezingCurses) return 1490;
      if (code === C.slumber) return 1450;
      if (code === C.flashingFire) return 1440;
      if (code === C.destruction) return 1420;
      if (code === C.smitingStorm) return 1380;
      if (code === C.goldenDroplet) return 1340;
      return 1300;
    }

    // Pot of Duality reveal pick
    if (act === C.potOfDuality) {
      if (this.needFountainNow() && code === C.fountain) return 1600;
      if (code === C.tip) return 1560;
      if (code === C.inspectorBoarder) return 1520;
      if (code === C.skillDrain || code === C.tcboo || code === C.gozenMatch || code === C.dimensionalFissure) return 1490;
      if (code === C.freezingCurses || code === C.flashingFire || code === C.destruction) return 1450;
      if (code === C.oneDayOfPeace || code === C.radiantTyphoon) return 1400;
      return 1200;
    }

    // Spright Blue / Jet / Starter / Gigantic
    if (act === C.sprightBlue) {
      if (code === C.sprightJet && !this.ownHand.some(h => h.code === C.sprightJet)) return 1560;
      if (code === C.sprightRed && !this.ownHand.some(h => h.code === C.sprightRed) && !this.ownMZ.some(m => m.code === C.sprightRed)) return 1520;
      if (code === C.sprightCarrot && !this.ownHand.some(h => h.code === C.sprightCarrot) && !this.ownMZ.some(m => m.code === C.sprightCarrot)) return 1480;
      if (code === C.sprightJet) return 1450;
    }
    if (act === C.sprightJet) {
      const hasDoubleCross = this.ownHand.some(h => h.code === C.sprightDoubleCross) || this.ownSZ.some(s => s.code === C.sprightDoubleCross);
      const hasStarter = this.ownHand.some(h => h.code === C.sprightStarter);
      if (!hasDoubleCross && this.memory.usedSprightStarterTurn === this.state.turn && code === C.sprightDoubleCross) return 1570;
      if (!hasStarter && this.memory.usedSprightStarterTurn !== this.state.turn && code === C.sprightStarter) return 1550;
      if (!hasDoubleCross && code === C.sprightDoubleCross) return 1520;
      if (code === C.sprightSmashers) return 1490;
    }
    if (act === C.sprightStarter || act === C.giganticSpright) {
      const hasBlue = this.ownMZ.some(m => m.code === C.sprightBlue) || this.ownGY.some(g => g.code === C.sprightBlue);
      const hasJet = this.ownMZ.some(m => m.code === C.sprightJet) || this.ownGY.some(g => g.code === C.sprightJet);
      const hasRed = this.ownMZ.some(m => m.code === C.sprightRed) || this.ownHand.some(h => h.code === C.sprightRed);
      const hasCarrot = this.ownMZ.some(m => m.code === C.sprightCarrot) || this.ownHand.some(h => h.code === C.sprightCarrot);
      if (!hasBlue && code === C.sprightBlue) return 1580;
      if (!hasJet && code === C.sprightJet) return 1560;
      if (!hasRed && code === C.sprightRed) return 1550;
      if (!hasCarrot && code === C.sprightCarrot) return 1530;
      if (code === C.ipiria) return 1480;
      if (code === C.capshell) return 1440;
    }

    // Naturia Camellia / Sacred Tree / Mole Cricket / Blessing / FBG
    if (act === C.naturiaCamellia || act === C.foolishBurialGoods) {
      if (code === C.naturiaSacredTree) return 1600;
      if (code === C.naturiaBlessing) return 1520;
      if (code === C.naturiaMoleCricket) return 1480;
      if (code === C.naturiaSunflower) return 1440;
    }
    if (act === C.naturiaSacredTree) {
      if (code === C.naturiaBlessing) return 1560;
      if (code === C.naturiaCamellia && !this.ownHand.some(h => h.code === C.naturiaCamellia)) return 1530;
      if (code === C.naturiaMoleCricket) return 1500;
      if (code === C.naturiaSunflower) return 1460;
    }
    if (act === C.naturiaMoleCricket) {
      if (code === C.naturiaCamellia && !this.ownMZ.some(m => m.code === C.naturiaCamellia)) return 1580;
      if (code === C.naturiaSunflower) return 1540;
    }
    if (act === C.naturiaBlessing) {
      if (code === C.naturiaCamellia) return 1550;
      if (code === C.naturiaMoleCricket) return 1520;
      if (code === C.naturiaSunflower) return 1490;
    }

    // Bystial Lubellion / Magnamhut / Saronir / Quem / Regained
    if (act === C.bystialLubellion) {
      if (code === C.bystialMagnamhut) return 1580;
      if (code === C.bystialDruiswurm) return 1540;
      if (code === C.bystialSaronir) return 1500;
      if (code === C.bystialBaldrake) return 1460;
    }
    if (act === C.bystialMagnamhut) {
      if (code === C.bystialLubellion) return 1560;
      if (code === C.bystialDruiswurm) return 1540;
      if (code === C.bystialSaronir) return 1500;
      if (code === C.bystialBaldrake) return 1480;
    }
    if (act === C.guidingQuem) {
      if (code === C.incredibleEcclesia) return 1560;
      if (code === C.goldenSwordsoul) return 1500;
      if (code === C.bystialLubellion) return 1480;
    }
    if (act === C.bystialSaronir) {
      if (code === C.bystialLubellion) return 1580;
      if (code === C.brandedRegained) return 1520;
    }
    if (act === C.brandedRegained) {
      if (code === C.bystialDruiswurm) return 1560;
      if (code === C.bystialMagnamhut) return 1540;
      if (code === C.bystialBaldrake) return 1520;
      if (code === C.bystialSaronir) return 1500;
    }

    // General good cards
    if (code === C.fountain) return 1500;
    if (code === C.baronne || code === C.disPater || code === C.chengying) return 1480;
    return 1000;
  }

  private scoreDiscardCost(c: Card): number {
    const code = c.code;
    const dupCount = this.ownHand.filter(h => h.code === code).length;
    // God-tier discards that trigger in GY!
    if (code === C.naturiaSacredTree) return 1700;
    if (code === C.keldo || code === C.mudora) return 1650;
    if (code === C.bystialSaronir) return 1580;
    if (code === C.bystialLubellion && this.ownGY.some(g => g.code === C.bystialLubellion)) return 1500;
    // Duplicate Field/Continuous or dead Turn 1 cards
    if (code === C.fountain && (this.hasFaceUpFountain() || dupCount >= 2)) return 1450;
    if (code === C.brandedRegained && this.hasFaceUpRegained()) return 1420;
    if (code === C.dimensionalFissure && this.hasFaceUpDifi()) return 1400;
    if (code === C.naturiaForest) return 1380;
    if (code === C.lavaGolem && this.state.turn === 1) return 1350;
    if (code === C.nibiru && this.state.turn === 1) return 1250;
    // Duplicate Runick QPs (feeds Fountain draw!)
    if (RUNICK_QPS.has(code) && dupCount >= 2) return 1200;
    if (code === C.goldenDroplet || code === C.dispelling || code === C.smitingStorm) return 1150;
    if (code === C.slumber) return 1050;
    if (code === C.incredibleEcclesia || code === C.goldenSwordsoul) return 980;
    // Protect core starters & handtraps
    if (code === C.fountain || code === C.tip || code === C.inspectorBoarder || code === C.naturiaCamellia) return 200;
    if (code === C.ash || code === C.imperm || code === C.skillDrain || code === C.tcboo) return 450;
    return 850;
  }

  private scoreMaterial(c: Card): number {
    const code = c.code;
    // Protect Boss monsters & active Negates
    if (BOSS_MONSTERS.has(code)) return 50;
    if (code === C.sprightRed || code === C.sprightCarrot || code === C.naturiaSunflower) return 150;
    if (code === C.giganticSpright) return 220;
    // Prefer using expended bodies first!
    if (code === C.hugin || code === C.geri || code === C.freki) return 1300;
    if (code === C.capshell || code === C.ipiria) return 1250;
    if (code === C.sprightBlue || code === C.sprightJet) return 1180;
    if (code === C.bystialSaronir || code === C.bystialDruiswurm) return 1100; // GY trigger!
    if (code === C.coralDragon) return 1080; // GY draw 1!
    if (code === C.naturiaMoleCricket || code === C.naturiaCamellia) return 1050;
    if (code === C.guidingQuem || code === C.incredibleEcclesia) return 1000;
    return 800;
  }

  private fallback(): Decision {
    if (this.prompt.choices?.length) return this.decide('fallback-choice', { value: this.prompt.choices[0]!.value });
    if (this.prompt.cards?.length) {
      const min = Math.max(0, this.prompt.min ?? 1);
      return this.decide('fallback-cards', { indices: Array.from({ length: Math.min(min, this.prompt.cards.length) }, (_, i) => i) });
    }
    if (this.prompt.places?.length) return this.decide('fallback-place', { indices: [0] });
    return this.decide('fallback-empty', { value: 0 });
  }
}

function ingestMessages(memory: Memory, messages: readonly Message[], state: State) {
  const incoming = messages.slice(memory.processedMessages);
  const turns = incoming.filter(m => m.opcode === 40).length;
  let turn = state.turn - turns;
  let player = turns % 2 ? 1 - state.turnPlayer : state.turnPlayer;
  let phase = turns ? 0 : state.phase;
  for (let i = memory.processedMessages; i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || typeof msg.raw !== 'string') continue;
    const op = msg.opcode ?? 0;
    const b = hexToBytes(msg.raw);

    if (op === 40) {
      turn++;
      player = b[1] ?? (1 - player);
      phase = 1;
      memory.resetTurn(turn);
      if (player === 0 && memory.runickSkipFrom && memory.runickSkipFrom < turn) memory.runickSkipFrom = 0;
    }
    if (op === 41 && b.length >= 3) {
      phase = b[1] | b[2] << 8;
      if (player === 0 && (isBattlePhase(phase) || phase >= MAIN2) && memory.runickSkipFrom && memory.runickSkipFrom <= turn)
        memory.runickSkipFrom = 0;
    }
    if (op === 2 && b.length >= 7 && b[1] === 11) {
      const link = memory.chain.find(e => e.index === memory.resolvingIndex);
      const col = link?.sequence ?? -1;
      if (link?.code === C.imperm && link.owner === 1 && link.location === SZ && !link.disabled &&
          col >= 0 && col < 5 && readU32(b, 3) === 1 << (8 + col)) memory.impermColumns.add(4 - col);
    }
    if (op === 50 && b.length >= 13 && !b[5] && b[6] === MZ) memory.spentBaronne.delete(b[7]);
    if (op === 53 && b.length >= 10 && !b[5] && b[6] === MZ && b[9] & 10) memory.spentBaronne.delete(b[7]);
    if (op === 70 && b.length >= 17) {
      const code = artworkCode(readU32(b, 1) & 0x7fffffff);
      const location = b[6] ?? 0;
      const sequence = b[7] ?? 0;
      const owner = b[9] ?? 0;
      const desc = artworkDescription(readU32(b, 12));
      const index = b[16] ?? (memory.chain.length + 1);
      if (owner === 0 && code === C.baronne && descIndex(code, desc) === 1) memory.spentBaronne.add(sequence);
      if (owner === 0 && code === C.fountain && location === SZ && desc === C.fountain * 16) {
        memory.usedFountainDrawTurn = memory.turn;
      }
      if (owner === 0 && code === C.hugin && location === MZ) {
        memory.usedHuginSearchTurn = memory.turn;
      }
      memory.pendingChainIndex = index;
      memory.chain.push({
        index,
        player: owner,
        owner,
        code,
        card: code,
        effect: descIndex(code, desc),
        location,
        sequence,
        description: desc,
        negated: false,
        disabled: false,
        key: `${index}:${code}:${location}:${sequence}`,
      });
    } else if (op === 71) {
      memory.pendingChainIndex = 0;
    } else if (op === 72 && b.length >= 2) {
      memory.pendingChainIndex = 0;
      memory.resolvingIndex = b[1]!;
    } else if (op === 73 && b.length >= 2) {
      const idx = b[1] ?? 0;
      const link = memory.chain.find(e => e.index === idx);
      if (link && !link.negated) {
        if (link.code === C.dimensionShifter) memory.shifterUntil = turn + 1;
        // Gigantic applies to both players. Starter only binds its controller.
        if (link.code === C.giganticSpright) memory.usedGiganticLockTurn = turn;
        if (link.owner === 0 && link.code === C.sprightStarter) memory.usedSprightStarterTurn = turn;
        if (link.code === C.oneDayOfPeace) memory.peaceUntil = turn + 1;
        if (link.player === 1 && isDrawTax(link.code))
          memory.drawTaxes.set(link.code, (memory.drawTaxes.get(link.code) ?? 0) + 1);
        if (link.code === C.droll) memory.drawLocked = true;
        if (link.player === 0 && link.code === C.cardOfDemise) memory.usedDemiseTurn = turn;
        if (link.owner === 0 && RUNICK_QPS.has(link.code)) {
          const skipped = turn + (player !== 0 ? 1 : (phase || state.phase) > MAIN1 ? 2 : 0);
          if (!memory.runickSkipFrom || memory.runickSkipFrom > turn || skipped <= turn) memory.runickSkipFrom = skipped;
        }
        if (link.owner === 0 && link.code === C.spLittleKnight && link.effect === 0) memory.directAttackLocked = true;
      }
      memory.chain = memory.chain.filter(e => e.index !== idx);
      memory.fountainDefense.delete(idx);
      if (memory.resolvingIndex === idx) memory.resolvingIndex = 0;
    } else if (op === 74) {
      memory.chain = [];
      memory.resolvingIndex = memory.pendingChainIndex = 0;
      memory.fountainDefense.clear();
      memory.spFirstTarget = '';
      memory.calledTarget = undefined;
    } else if ((op === 75 || op === 76) && b.length >= 2) {
      const idx = b[1] ?? 0;
      const entry = memory.chain.find(e => e.index === idx);
      if (entry) {
        entry.negated = true;
        entry.disabled = true;
      }
    } else if (op === 83 && b.length === 2 + b[1] * 4) {
      const link = memory.chain.find(entry => entry.index === (memory.pendingChainIndex || memory.resolvingIndex));
      if (link) {
        const targets = link.targets ??= [];
        for (let offset = 2; offset < b.length; offset += 4) {
          const [controller, location, sequence] = b.subarray(offset, offset + 3);
          if (!targets.some(t => t.controller === controller && t.location === location && t.sequence === sequence))
            targets.push({ controller, location, sequence });
        }
      }
    } else if (op === 110 && b.length >= 9) {
      const ac = b[1] ?? 0;
      const as = b[3] ?? 0;
      memory.attackDeclarationsThisTurn += 1;
      if (ac === 0 && memory.attackSource?.sequence === as) memory.attackedKeys.add(cardKey(memory.attackSource));
      memory.attackingCard = { controller: ac, sequence: as, code: 0, attack: 0 };
      if (b[6]) {
        memory.attackTarget = { controller: b[5] ?? 0, sequence: b[7] ?? 0, code: 0 };
      } else {
        memory.attackTarget = null;
      }
    } else if (op === 111 || op === 113 || op === 114) {
      memory.attackingCard = null;
      memory.attackTarget = null;
    }
  }
  memory.processedMessages = messages.length;
}

export class RunickPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: { main: number[]; extra: number[] };
  private readonly memory = new Memory();

  constructor(deck: { main?: number[]; extra?: number[] } = {}) {
    const normalized = artworkDeck({ main: deck.main ?? [], extra: deck.extra ?? [] });
    this.deck = { main: normalized.main, extra: normalized.extra };
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state?.prompt) return null;
    if (state.prompt.retry) throw new Error('RunickPilot received a native RETRY');
    if (!history.slice(this.memory.processedMessages).some(m => m.opcode === 40))
      this.memory.resetTurn(state.turn);
    const normalizedMessages = artworkMessages(history as never);
    ingestMessages(this.memory, normalizedMessages as readonly Message[], state);
    const view = artworkView(state as never) as unknown as State;
    if (this.memory.attackingCard) {
      const atkCard = (view.cards ?? []).find(
        c => c.controller === this.memory.attackingCard!.controller && c.location === MZ && c.sequence === this.memory.attackingCard!.sequence,
      );
      if (atkCard) {
        this.memory.attackingCard.code = atkCard.code;
        this.memory.attackingCard.attack = effectiveAtk(atkCard);
      }
    }
    const quick = this.cardPolicy.answer(view, history);
    if (quick) return { ...quick, program: 'runick' };
    return new Engine(view, this.memory, this.deck).answer();
  }

  status() {
    return { program: 'runick' as const };
  }
}
