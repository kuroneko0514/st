import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue, publicRemovalWindowValue } from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectFusionSummons,
  publicEffectMovesFromGrave, publicEffectRevivesFromGrave, publicEffectSummonsSource,
  publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection, publicRankFourMaterial,
  publicSelectionDetails, sharedCounterRegistry,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import {
  controlTrapScore, DRAW_HAND_TRAPS, HAND_TRAPS, isDrawTax, graveInterruptionTargetValue, standardHandTrapScore,
} from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

// Physical passcodes printed in the four Main and Extra Decks.
export const YOSENJU_CARDS = {
  emerald: 581014, // 大薰风骑士 翠玉
  slayer: 2263869, // 月女神之镞
  heraldry: 2407234, // No.69 纹章神 盾徽
  phoenix: 2857636, // 梦幻崩影·凤凰
  apollousa: 4280258, // 召命之神弓-阿波罗萨
  cross: 6798031, // 雷火沸动交界机
  tornado: 6983839, // 龙卷龙
  tachyon: 7477101, // 时空之七皇
  duo: 7511613, // 雷火沸动油电双动机
  drake: 7628844, // 混沌No.32 海咬龙 鲨龙兽·海恶白煞
  cyclone: 8267140, // 宇宙旋风
  ice: 8633261, // 内燃雷火沸动机
  aggregator: 9940036, // 分体论聚合员
  imperm: 10045474, // 无限泡影
  swordGust: 10612222, // 妖仙兽的居太刀风
  garura: 11765832, // 共命之翼 迦楼罗
  cowboy: 12014404, // 我我我枪手
  raigeki: 12580477, // 雷击
  storm: 14532163, // 闪电风暴
  evenly: 15693423, // 颉颃胜负
  darkRebellion: 16195942, // 暗叛逆超量龙
  harpie: 18144506, // 鹰身女妖的羽毛扫
  harpieAlt: 18144507, // 鹰身女妖的羽毛扫
  hitotsume: 21364070, // 魔妖仙兽 独眼群主
  chidori: 22653490, // 电光千鸟
  ascension: 23153227, // 七皇升格
  loseOneTurn: 24348804, // 休息一回
  crow: 24508238, // D.D.乌鸦
  nibiru: 27204311, // 原始生命态 尼比鲁
  kama3: 28630501, // 妖仙兽 镰叁太刀
  bottomless: 29401950, // 奈落的落穴
  macro: 30241314, // 大宇宙
  wynn: 30674956, // 苍翠之风灵使 薇茵
  heraldryCrush: 31086840, // No.69 纹章神 盾徽-神之粉碎
  heartland: 31437713, // No.82 心园小龙
  hole: 33787730, // 雷火沸动霍尔洞推进器
  ext: 34022970, // 外燃雷火沸动机
  detonator: 34909328, // 雷火沸动死旋爆震机
  gadarla: 36956512, // 怪粉坏兽 加达拉
  roach: 37926346, // 侵入魔鬼·蟑蠊
  tradeIn: 38120068, // 抵价购物
  unicorn: 38342335, // 梦幻崩影·独角兽
  strike: 40605147, // 神之通告
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  twinTwi: 43898403, // 双龙卷
  eclipse: 45852939, // 蚀之双子
  exciton: 46772449, // 励辉士 入魔蝇王
  drowning: 47475363, // 波纹防护罩 -波浪之力-
  extravagance: 49238328, // 强欲而金满之壶
  darkHole: 53129443, // 黑洞
  torrential: 53582587, // 激流葬
  secret: 54903668, // 妖仙兽的秘技
  gameciel: 55063751, // 海龟坏兽 加美西耶勒
  redoer: 55285840, // 时间潜行者·表盘修复师
  tenki: 57103969, // 炎舞-「天玑」
  shiburo: 58981727, // 妖仙兽 侍郎风
  skullKnight: 59531356, // 中生代化石骑士 骷髅骑士
  demise: 59750328, // 削命的宝札
  plugin: 60394026, // 雷火沸动机插电
  palm: 61116514, // 掌式永磁雷火沸动机
  firewall: 61399402, // 光龙王@火灵天星
  oroshi: 61884774, // 妖仙兽的神颪
  utopiaDouble: 62517849, // No.39 希望皇 霍普·翻倍
  giantHand: 63746411, // No.106 巨岩掌 巨手
  leftPillar: 65025250, // 妖仙兽 左镰神柱
  kama1: 65247798, // 妖仙兽 镰壹太刀
  sharkDrake: 65676461, // No.32 海咬龙 鲨龙兽
  ip: 65741786, // I：P百变莱娜
  dugares: 66011101, // No.60 刻不知之杜加雷斯
  dimensionalWall: 67095270, // 次元壁
  skullMeister: 67750322, // 骷髅大王
  sakitama: 67972302, // 幸魂
  upstart: 70368879, // 成金哥布林
  star: 72238166, // 节式阳极雷火沸动机
  enigmastar: 72444406, // 谜式密码大师·紧缩位压缩员
  alpha: 73304257, // 兽王 阿尔法
  handDestruction: 74519184, // 手札断杀
  heraldryRage: 77571454, // No.69 纹章神 盾徽-神之愤怒
  fissure: 81674782, // 次元的裂缝
  barrier: 83326048, // 次元障壁
  utopia: 84013237, // No.39 希望皇 霍普
  prosperity: 84211599, // 金满而谦虚之壶
  sword: 84433129, // 星式热气雷火沸动机
  izna: 85970321, // 妖仙兽 饭纲鞭
  accesscode: 86066372, // 访问码语者
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  rightPillar: 91420254, // 妖仙兽 右镰神柱
  kama2: 92246806, // 妖仙兽 镰贰太刀
  malong: 93125329, // 金云兽-马龙
  dogoran: 93332803, // 怒炎坏兽 多哥兰
  daibakaze: 93368494, // 魔妖仙兽 大刃祸是
  droll: 94145021, // 小丑与锁鸟
  doubleChance: 94770493, // 翻倍机会
  tiger: 96381979, // 魁炎星王-宋虎
  duality: 98645731, // 强欲而谦虚之壶
  shade: 98827725, // 幻影骑士团 阴暗布面甲
  sleep: 99330325, // 遭受妨碍的坏兽安眠
  crystalZero: 99469936, // 重铠装-晶零枪兵
} as const;

// Additional physical passcodes in the supplied Side Decks.
const SIDE_CARDS = {
  mischief: 164710, // 小人的恶作剧
  storming: 5650082, // 神风防护罩 -大气之力-
  lavaGolem: 102380, // 熔岩魔神
  ironThunder: 12682213, // 铁骑的雷锤
  retaliatingC: 46502744, // 应战的G
  dragonSpirit: 85442146, // 龙之精神
  solflare: 97345699, // 宵星之闪光
} as const;

// The additional AI_Yosenju build uses Dweller beyond the original four-list manifest.
const C = { ...SIDE_CARDS, ...YOSENJU_CARDS, harpie: artworkCode(YOSENJU_CARDS.harpie), dweller: 21044178 };
type Printed = readonly [type: number, levelOrRank: number, attribute: number, race: number, atk: number, def: number];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.emerald]: [0x800021, 4, 8, 256, 1800, 800],
  [C.slayer]: [0x2, 0, 0, 0, 0, 0],
  [C.heraldry]: [0x800021, 4, 16, 1048576, 2600, 1400],
  [C.phoenix]: [0x4000021, 2, 4, 8, 1900, 160],
  [C.apollousa]: [0x4000021, 4, 8, 4, -2, 135],
  [C.cross]: [0x80002, 0, 0, 0, 0, 0],
  [C.tornado]: [0x800021, 4, 8, 8388608, 2100, 2000],
  [C.tachyon]: [0x2, 0, 0, 0, 0, 0],
  [C.duo]: [0x800021, 4, 4, 4096, 2500, 2000],
  [C.drake]: [0x800021, 5, 2, 262144, 3100, 2600],
  [C.cyclone]: [0x10002, 0, 0, 0, 0, 0],
  [C.ice]: [0x21, 4, 16, 128, 1700, 1000],
  [C.aggregator]: [0x800021, 9, 32, 16777216, 2600, 3000],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.swordGust]: [0x4, 0, 0, 0, 0, 0],
  [C.garura]: [0x61, 6, 32, 512, 1500, 2400],
  [C.cowboy]: [0x800021, 4, 1, 1, 1500, 2400],
  [C.raigeki]: [0x2, 0, 0, 0, 0, 0],
  [C.storm]: [0x2, 0, 0, 0, 0, 0],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.darkRebellion]: [0x800021, 4, 32, 8192, 2500, 2000],
  [C.harpie]: [0x2, 0, 0, 0, 0, 0],
  [C.hitotsume]: [0x1000021, 10, 8, 16384, 2000, 3000],
  [C.chidori]: [0x800021, 4, 8, 4096, 1900, 1600],
  [C.ascension]: [0x2, 0, 0, 0, 0, 0],
  [C.loseOneTurn]: [0x20004, 0, 0, 0, 0, 0],
  [C.crow]: [0x21, 1, 32, 512, 100, 100],
  [C.nibiru]: [0x21, 11, 16, 256, 3000, 600],
  [C.kama3]: [0x21, 4, 8, 32768, 1500, 800],
  [C.bottomless]: [0x4, 0, 0, 0, 0, 0],
  [C.macro]: [0x20004, 0, 0, 0, 0, 0],
  [C.wynn]: [0x4000021, 2, 8, 2, 1850, 5],
  [C.heraldryCrush]: [0x800021, 4, 16, 1048576, 2800, 1600],
  [C.heartland]: [0x800021, 4, 1, 8192, 2000, 1500],
  [C.hole]: [0x4, 0, 0, 0, 0, 0],
  [C.ext]: [0x21, 4, 16, 128, 500, 2000],
  [C.detonator]: [0x800021, 4, 16, 128, 3000, 2500],
  [C.gadarla]: [0x21, 8, 8, 2048, 2700, 1600],
  [C.roach]: [0x800021, 4, 32, 8, 1900, 0],
  [C.tradeIn]: [0x2, 0, 0, 0, 0, 0],
  [C.unicorn]: [0x4000021, 3, 32, 8, 2200, 42],
  [C.strike]: [0x100004, 0, 0, 0, 0, 0],
  [C.fuwalos]: [0x21, 4, 8, 512, 100, 600],
  [C.twinTwi]: [0x10002, 0, 0, 0, 0, 0],
  [C.eclipse]: [0x800021, 4, 16, 1, 2500, 1200],
  [C.exciton]: [0x800021, 4, 16, 8, 1900, 0],
  [C.drowning]: [0x4, 0, 0, 0, 0, 0],
  [C.extravagance]: [0x2, 0, 0, 0, 0, 0],
  [C.darkHole]: [0x2, 0, 0, 0, 0, 0],
  [C.torrential]: [0x4, 0, 0, 0, 0, 0],
  [C.secret]: [0x100004, 0, 0, 0, 0, 0],
  [C.gameciel]: [0x21, 8, 2, 64, 2200, 3000],
  [C.redoer]: [0x800021, 4, 32, 1048576, 2400, 2000],
  [C.tenki]: [0x20002, 0, 0, 0, 0, 0],
  [C.shiburo]: [0x21, 4, 8, 32768, 1700, 400],
  [C.skullKnight]: [0x61, 6, 1, 256, 2400, 1100],
  [C.demise]: [0x2, 0, 0, 0, 0, 0],
  [C.plugin]: [0x10002, 0, 0, 0, 0, 0],
  [C.palm]: [0x2000021, 4, 4, 4096, 1200, 2400],
  [C.firewall]: [0x800021, 4, 16, 16777216, 2300, 1500],
  [C.oroshi]: [0x2, 0, 0, 0, 0, 0],
  [C.utopiaDouble]: [0x800021, 4, 16, 1, 0, 2500],
  [C.giantHand]: [0x800021, 4, 1, 256, 2000, 2000],
  [C.leftPillar]: [0x1000021, 4, 8, 256, 0, 2100],
  [C.kama1]: [0x21, 4, 8, 32768, 1600, 500],
  [C.sharkDrake]: [0x800021, 4, 2, 262144, 2800, 2100],
  [C.ip]: [0x4000021, 2, 32, 16777216, 800, 5],
  [C.dugares]: [0x800021, 4, 4, 8, 1200, 1200],
  [C.dimensionalWall]: [0x4, 0, 0, 0, 0, 0],
  [C.skullMeister]: [0x21, 4, 32, 8, 1700, 400],
  [C.sakitama]: [0x221, 4, 16, 4, 400, 900],
  [C.upstart]: [0x2, 0, 0, 0, 0, 0],
  [C.star]: [0x21, 4, 4, 4096, 1400, 1600],
  [C.enigmastar]: [0x2021, 8, 2, 16777216, 2900, 2500],
  [C.alpha]: [0x2000021, 8, 1, 16384, 3000, 2500],
  [C.handDestruction]: [0x10002, 0, 0, 0, 0, 0],
  [C.heraldryRage]: [0x800021, 4, 16, 1048576, 3100, 1900],
  [C.fissure]: [0x20002, 0, 0, 0, 0, 0],
  [C.barrier]: [0x4, 0, 0, 0, 0, 0],
  [C.utopia]: [0x800021, 4, 16, 1, 2500, 2000],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.sword]: [0x21, 4, 16, 128, 1800, 0],
  [C.izna]: [0x21, 4, 8, 32768, 800, 1200],
  [C.accesscode]: [0x4000021, 4, 32, 16777216, 2300, 170],
  [C.zeus]: [0x800021, 12, 16, 32, 3000, 3000],
  [C.dweller]: [0x800021, 4, 2, 262144, 1700, 1400],
  [C.bagooska]: [0x800021, 4, 1, 8, 2100, 2000],
  [C.rightPillar]: [0x1000021, 4, 8, 256, 0, 2100],
  [C.kama2]: [0x21, 4, 8, 32768, 1800, 200],
  [C.malong]: [0x3021, 6, 16, 8192, 2200, 1000],
  [C.dogoran]: [0x21, 8, 4, 65536, 3000, 1200],
  [C.daibakaze]: [0x1000021, 10, 8, 16384, 3000, 300],
  [C.droll]: [0x21, 1, 8, 2, 0, 0],
  [C.doubleChance]: [0x10002, 0, 0, 0, 0, 0],
  [C.tiger]: [0x800021, 4, 4, 32768, 2200, 1800],
  [C.duality]: [0x2, 0, 0, 0, 0, 0],
  [C.shade]: [0x4, 4, 32, 1, 0, 300],
  [C.sleep]: [0x2, 0, 0, 0, 0, 0],
  [C.crystalZero]: [0x800021, 6, 2, 1, 2200, 1600],
  [C.mischief]: [0x4, 0, 0, 0, 0, 0],
  [C.storming]: [0x4, 0, 0, 0, 0, 0],
  [C.lavaGolem]: [0x2000021, 8, 4, 8, 3000, 2500],
  [C.ironThunder]: [0x100004, 0, 0, 0, 0, 0],
  [C.retaliatingC]: [0x21, 4, 1, 2048, 1400, 1400],
  [C.dragonSpirit]: [0x100004, 0, 0, 0, 0, 0],
  [C.solflare]: [0x10002, 0, 0, 0, 0, 0],
};

export type YosenjuDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  attribute?: number; race?: number; status?: number; overlays?: number[]; lscale?: number; rscale?: number;
  direct?: boolean; forced?: boolean; description?: number; tribute?: number; parameter?: number;
  available?: number; alias?: number; setcode?: string | number;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; cancelable?: boolean; finishable?: boolean;
  code?: number; description?: number; hint?: number | string; min?: number; max?: number; count?: number;
  target?: number; mode?: number; cards?: Card[]; selected?: Card[]; mandatory?: Card[];
  card?: Card; choices?: Choice[]; places?: PublicTarget[]; announceCards?: Card[]; filters?: number[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; counts?: Record<string, number>[]; cards: Card[]; prompt?: Prompt | null };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };
type Intent = { kind: 'activate' | 'normal' | 'special' | 'attack' | 'set'; card: Card; desc: number };
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { negated?: boolean; resolved?: boolean; targets: PublicTarget[]; setImperm?: boolean };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { FACE_UP, FACE_DOWN, ATTACK, DEFENSE } = SHARED_POS;
const SPELL = 2, TRAP = 4, RITUAL = 0x80, FUSION = 0x40, SYNCHRO = 0x2000, TOKEN = 0x4000;
const XYZ = 0x800000, PENDULUM = 0x1000000, LINK = 0x4000000;
const BEAST_WARRIOR = 0x8000, WIND = 8;
const DRAW = 0x01, MP1 = 0x04, MP2 = 0x100, END = 0x200;
const BLOCK = -1000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, normal: 508, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  detach: 519, confirm: 526, tribute: 531, detachFrom: 532, link: 533, attack: 549, target: 551,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const KAMAS = codes(C.kama1, C.kama2, C.kama3);
const YOSENJU = codes(...KAMAS, C.izna, C.shiburo, C.leftPillar, C.rightPillar, C.hitotsume, C.daibakaze);
const YOSENJU_CARDS_ON_FIELD = codes(...YOSENJU, C.secret, C.swordGust, C.oroshi);
const RETURNERS = codes(...KAMAS, C.izna, C.shiburo, C.hitotsume, C.daibakaze, C.sakitama);
const KAIJU = codes(C.gameciel, C.gadarla, C.dogoran);
const RYZEAL_LOCKING_BODIES = codes(C.ext, C.ice, C.star, C.sword);
const RYZEAL_BODIES = codes(...RYZEAL_LOCKING_BODIES, C.palm);
const RYZEAL_XYZ = codes(C.duo, C.detonator);
const RYZEAL_ST = codes(C.plugin, C.cross, C.hole);
const RYZEAL = codes(...RYZEAL_BODIES, ...RYZEAL_XYZ, ...RYZEAL_ST);
const BATTLE_TRAPS = codes(C.drowning, C.torrential, C.dimensionalWall, C.evenly);
const MAIN_PHASE_TRAPS = codes(C.strike, C.torrential, C.bottomless, C.barrier, C.loseOneTurn);
const ALPHA_RACES = 0x4000 | BEAST_WARRIOR | 0x10000;
// Rank, attribute and race of eligible Seventh Tachyon reveals in the local card database.
const TACHYON_REVEALS = new Map<number, readonly [number, number, number]>([
  [48739166, [4, 2, 64]], [2419596, [4, 2, 64]], [2419597, [4, 2, 64]],
  [49678559, [4, 16, 4]], [94380860, [4, 2, 4]],
  [2061963, [4, 16, 2]], [16908882, [4, 16, 2]], [59627393, [4, 4, 1]],
  [C.giantHand, [4, 1, 256]], [88177324, [8, 16, 8192]],
]);
const HAND_ONLY = codes(...GENERIC_HANDTRAPS, C.crow, C.skullMeister, C.retaliatingC);
const BOSSES = codes(C.detonator, C.duo, C.zeus, C.apollousa, C.dweller, C.bagooska, C.heraldryRage);
const NON_MATERIAL = codes(C.alpha, C.sleep, C.daibakaze, C.redoer, C.duo, C.detonator, C.plugin, C.hole);
const FUSION_EFFECTS = new Set<number>();
const MATERIAL_HINTS = codes(H.tribute, H.fusion, H.synchro, H.link);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, 80453041, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const NIGHTMARE_PAIN = 65261141;
const BATTLE_REPLAY = 30, DIRECT_ATTACK_CONFIRM = 31, DESTROY_REPLACEMENT = 96, SUMMON_TRIGGER_CONFIRM = 221;
const CHAOS_MAX = 55410871;
const KAIJU_PRIORITY_TARGETS = codes(CHAOS_MAX, 96633955, C.detonator, 58481572, 37818794, ...REFLECTORS);
const NATIVE_PROMPTS = codes(10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132, 140, 141, 142, 143);
const NATIVE_EVENTS = codes(1, 2, 3, 5, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42,
  50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65, 70, 71, 72, 73, 74, 75, 76, 80, 81, 83,
  90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111, 112, 113, 114, 120, 130, 131, 133, 160, 162, 163, 164, 165, 170);
const PACKET_LENGTH: Partial<Record<number, number>> = {
  2: 7, 40: 2, 50: 17, 54: 9, 60: 9, 62: 9, 70: 17, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 110: 9, 111: 27,
};
const names = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const nameOf = (code: number) => names.has(code) ? `${names.get(code)} (${code})` : String(code);
const effectId = (code: number, index: number) => code * 16 + index;
const effectIndex = (code: number, desc: number) => (desc >>> 4) === code ? desc & 15 : -1;
const choiceDescription = (choice: Choice) => choice.descriptionId ??
  (typeof choice.card?.description === 'number' ? choice.card.description : 0);
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const level = (c: Card) => c.level || (type(c) & (XYZ | LINK) ? 0 : PRINTED[c.code]?.[1]) || 0;
const rankOf = (c: Card) => c.rank ?? (type(c) & XYZ ? PRINTED[c.code]?.[1] : 0) ?? 0;
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[4] ?? 0);
const def = (c: Card) => Math.max(0, c.defense ?? PRINTED[c.code]?.[5] ?? 0);
const attribute = (c: Card) => c.attribute || PRINTED[c.code]?.[2] || 0;
const race = (c: Card) => c.race || PRINTED[c.code]?.[3] || 0;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const effectKey = (code: number, index: number) => `${code}:${index}`;
const rawCode = (view: DataView, offset: number) => artworkCode(view.getUint32(offset, true) & 0x7fffffff);
const scoreOrder = <T>(items: readonly T[], evaluate: (item: T) => number) => items
  .map((item, index) => ({ item, index, score: evaluate(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function details(c: Card): Card {
  return {
    ...c, type: c.code === C.shade && c.location === MZ ? type(c) | 0x11 : type(c),
    level: level(c), rank: rankOf(c), attack: atk(c), defense: def(c), attribute: attribute(c), race: race(c),
    status: (c.status ?? 0) | Number(disabled(c)),
  };
}

const candidate = (code: number, location: number = MZ, sequence = 0): Card => details({ code, controller: 0, location, sequence });
const isBoss = (c: GuardrailCard) => BOSSES.has(c.code);
const printedScale = (card: Card) => ({
  [C.leftPillar]: 3, [C.rightPillar]: 5, [C.hitotsume]: 3, [C.daibakaze]: 7,
})[card.code] ?? 0;
const isScale = (c: Card) => c.location === SZ && face(c) && type(c) & PENDULUM &&
  [0, 4, 6, 7].includes(c.sequence);
const scale = (c: Card) => (c.sequence === 0 || c.sequence === 6 ? c.lscale : c.rscale) || printedScale(c);

const YUBEL_MONSTERS = new Set<number>([78371393, 4779091, 31764700, 90829280, 80453041, 47172959]);
const EQUIPPED_MIKANKO = new Set<number>([18377261, 54862960, 6327734]);

class Memory {
  turn = -1;
  cursor = 0;
  decisions = 0;
  trace: Trace[] = [];
  hint = 0;
  solving = 0;
  private building = 0;
  chain: Chain[] = [];
  holeEclipse?: { chainIndex: number; resolved?: boolean; materials?: [Card, Card] };
  ipLink?: { chainIndex: number; target: number; material: PublicTarget; resolved?: boolean; selected?: Card[] };
  intent?: Intent;
  attacker?: Card;
  attackTarget?: Card;
  attackSlot?: string;
  battleDefenseSpent = false;
  pendingSummons: Card[] = [];
  recentSummon?: Card;
  recentSummons: Card[] = [];
  kaijuTargets = new Map<string, number>();
  rejectedKaiju = new Set<number>();
  specialSlots = new Set<string>();
  loanedSlots = new Set<string>();
  normalReturns = new Set<string>();
  attacked = new Set<string>();
  ryzealSpecials = new Set<number>();
  pendulumSpent = false;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  ownSummons = 0;
  ownNormalSummons = 0;
  enemySummons = 0;
  enemyDeckSummons = 0;
  rank4Only = false;
  xyzOnly = false;
  yosenjuOnly = false;
  summonLocked = false;
  iznaProtected = false;
  xyzAttacksOnly = false;
  alphaDirectLocked = false;
  heartlandOnly = false;
  cowboyBoost = false;
  doubleBoost = false;
  drawLocked = false;
  searchLocked = false;
  private drollLockedTurn = -1;
  get drollLocked() { return this.drollLockedTurn === this.turn; }
  damageRatio = 1;
  enemyDrawTaxes = new Map<number, number>();
  summonOrigins = new Map<string, number>();
  taxedSummons = 0;
  renamed = new Set<string>();
  impermColumns = new Set<number>();
  equipTargets = new Map<string, PublicTarget>();
  private setBackrow = new Set<string>();
  barrierType = 0;
  pendingBarrierType = 0;

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('YosenjuPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const firstTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (firstTurn < 0 || this.turn > firstTurn) throw new Error('YosenjuPilot: inconsistent native turn history');
    const packets = batch.map(message => {
      const { opcode, raw } = message;
      if ((!NATIVE_PROMPTS.has(opcode) && !NATIVE_EVENTS.has(opcode)) || typeof raw !== 'string' || raw.length % 2 !== 0 ||
        !/^[\da-f]+$/i.test(raw) || Number.parseInt(raw.slice(0, 2), 16) !== opcode)
        throw new Error(`YosenjuPilot: unknown or malformed native packet ${opcode}`);
      const bytes = Uint8Array.from(raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
      const length = PACKET_LENGTH[opcode];
      const redactedHint = opcode === 2 && bytes.length === 1;
      if (length !== undefined && bytes.length !== length && !redactedHint && !(opcode === 62 && bytes.length === 10) ||
        opcode === 83 && bytes.length !== 2 + bytes[1] * 4)
        throw new Error(`YosenjuPilot: invalid native packet length for opcode ${opcode}`);
      if (opcode === 1) throw new Error('YosenjuPilot: native RETRY in history');
      return { message, bytes };
    });
    if (firstTurn !== this.turn) this.resetTurn(firstTurn);
    if (batch.length) this.hint = 0;
    for (const { message, bytes } of packets) {
      const op = message.opcode;
      const view = new DataView(bytes.buffer);
      if (op === 2 && bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
      // The bundled GPS4 special-summoning event has no trailing byte.
      const native = op === 62 && bytes.length === 9 ? { ...message, raw: message.raw + '00' } : message;
      if (op === 93 && bytes.length === 9) {
        this.equipTargets.set(
          slot({ controller: bytes[1], location: bytes[2], sequence: bytes[3] }),
          { controller: bytes[5], location: bytes[6], sequence: bytes[7] },
        );
      }
      if (op === 95 && bytes.length === 5) {
        this.equipTargets.delete(slot({ controller: bytes[1], location: bytes[2], sequence: bytes[3] }));
      }
      if (op === 53 && bytes[6] === SZ && bytes[8] & FACE_DOWN)
        this.setBackrow.add(slot({ controller: bytes[5], location: SZ, sequence: bytes[7] }));
      if (op === 53 && bytes.length >= 10 && (bytes[9] & FACE_DOWN)) {
        const targetSlot = slot({ controller: bytes[5], location: bytes[6], sequence: bytes[7] });
        this.equipTargets.delete(targetSlot);
        for (const [k, t] of this.equipTargets) if (slot(t) === targetSlot) this.equipTargets.delete(k);
      }
      if (op === 50) {
        const from = { controller: bytes[5], location: bytes[6], sequence: bytes[7] };
        const to = { controller: bytes[9], location: bytes[10], sequence: bytes[11] };
        if (slot(from) !== slot(to)) {
          this.equipTargets.delete(slot(from));
          for (const [k, t] of this.equipTargets) if (slot(t) === slot(from)) this.equipTargets.delete(k);
        }
        if (bytes[6] === SZ) this.setBackrow.delete(slot(from));
        if (bytes[10] === SZ && bytes[12] & FACE_DOWN)
          this.setBackrow.add(slot(to));
      }
      for (const event of parseNativeMessages([native])) this.observeEvent(event);
      if (op === 71 && bytes[1] === this.building) this.building = 0;
      if (op === 83) {
        const link = this.chain.find(c => c.chainIndex === (this.building || this.solving));
        if (link) {
          for (let offset = 2; offset < bytes.length; offset += 4)
            link.targets.push({ controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] });
        }
      }
      if ([60, 62, 64].includes(op)) {
        const card = details({ code: rawCode(view, 1), controller: bytes[5], location: bytes[6], sequence: bytes[7], position: bytes[8] });
        if (op !== 62) this.pendingSummons = [];
        this.pendingSummons.push(card);
      }
      if ([61, 63, 65].includes(op)) {
        this.recentSummons = this.pendingSummons;
        for (const card of this.pendingSummons) {
          this.recentSummon = card;
          if (card.controller === 0) {
            this.ownSummons++;
            if (op === 61) this.ownNormalSummons++;
            if (op === 63) this.taxedSummons += this.drawCost(this.summonOrigins.get(slot(card)) ?? 0);
            this.summonOrigins.delete(slot(card));
          } else this.enemySummons++;
          if (op === 61 && card.controller === 0 && RETURNERS.has(card.code)) this.normalReturns.add(slot(card));
          if (op === 63) {
            this.specialSlots.add(slot(card));
            const ownGift = this.intent?.kind === 'special' && this.intent.card.code === card.code ||
              this.chain.some(c => c.chainIndex === this.solving && c.controller === 0 && c.code === C.sleep);
            if (card.controller === 1 && KAIJU.has(card.code) && ownGift) this.loanedSlots.add(slot(card));
            if (card.controller === 0 && this.intent?.kind === 'special') {
              if (isScale(this.intent.card)) this.pendulumSpent = true;
              if (RYZEAL_LOCKING_BODIES.has(card.code) && this.intent.card.code === card.code) {
                this.ryzealSpecials.add(card.code);
                this.rank4Only = true;
              }
            }
          }
        }
        this.pendingSummons = [];
        if (this.intent?.kind === 'normal' || this.intent?.kind === 'special') this.intent = undefined;
      }
      if (op === 50 && bytes[5] === 1 && (bytes[6] === DECK || bytes[6] === EXTRA) &&
        bytes[9] === 1 && bytes[10] === MZ) this.enemyDeckSummons++;
      if (op === 50 && bytes[6] !== MZ && bytes[9] === 0 && bytes[10] === MZ)
        this.summonOrigins.set(slot({ controller: 0, location: MZ, sequence: bytes[11] }), bytes[6]);
      if (op === 53 && bytes[6] === MZ && bytes[9] & FACE_DOWN)
        this.renamed.delete(slot({ controller: bytes[5], location: MZ, sequence: bytes[7] }));
      if (op === 50 && bytes[6] === MZ) {
        const prev = slot({ controller: bytes[5], location: MZ, sequence: bytes[7] });
        const next = slot({ controller: bytes[9], location: MZ, sequence: bytes[11] });
        for (const slots of [this.specialSlots, this.normalReturns, this.loanedSlots, this.renamed]) {
          if (slots.delete(prev) && bytes[10] === MZ) slots.add(next);
        }
      }
      if (op === 110) {
        const key = slot({ controller: bytes[1], location: bytes[2], sequence: bytes[3] });
        if (key !== this.attackSlot) this.battleDefenseSpent = false;
        this.attackSlot = key;
        const lookup = (offset: number) => state.cards.find(c => c.controller === bytes[offset] &&
          c.location === bytes[offset + 1] && c.sequence === bytes[offset + 2]);
        this.attacker = lookup(1) ?? (bytes[1] === 0 ? this.attacker : undefined);
        this.attackTarget = bytes[6] ? lookup(5) : undefined;
        this.attacked.add(key);
      }
      if (op === 114) this.attackSlot = undefined;
    }
    this.setBackrow = new Set(state.cards.filter(c => c.location === SZ && !face(c)).map(slot));
    this.cursor = history.length;
  }

  private resetTurn(turn: number) {
    this.turn = turn;
    this.hint = this.building = this.solving = this.ownSummons = this.ownNormalSummons = this.enemySummons = this.enemyDeckSummons = 0;
    this.chain = [];
    this.pendingSummons = [];
    this.recentSummons = [];
    this.holeEclipse = undefined;
    this.ipLink = undefined;
    this.intent = this.attacker = this.attackTarget = this.recentSummon = undefined;
    this.attackSlot = undefined;
    this.battleDefenseSpent = this.pendulumSpent = false;
    this.attacked.clear();
    this.ryzealSpecials.clear();
    this.kaijuTargets.clear();
    this.rejectedKaiju.clear();
    this.normalReturns.clear();
    this.used.clear();
    this.enemyUsed.clear();
    this.rank4Only = this.xyzOnly = this.yosenjuOnly = this.summonLocked = this.iznaProtected = false;
    this.xyzAttacksOnly = this.alphaDirectLocked = this.heartlandOnly = this.cowboyBoost = this.doubleBoost = false;
    this.drawLocked = this.searchLocked = false;
    this.enemyDrawTaxes.clear();
    this.impermColumns.clear();
    this.summonOrigins.clear();
    this.taxedSummons = 0;
    this.barrierType = this.pendingBarrierType = 0;
    this.damageRatio = 1;
  }

  private observeEvent(event: ParsedNativeEvent) {
    switch (event.kind) {
      case 'new_turn': this.resetTurn(this.turn + 1); break;
      case 'chain_end':
        this.chain = [];
        this.building = this.solving = 0;
        if (!this.holeEclipse?.resolved) this.holeEclipse = undefined;
        if (!this.ipLink?.resolved) this.ipLink = undefined;
        if (this.intent?.kind === 'activate') this.intent = undefined;
        break;
      case 'chaining': {
        if (![0, 1].includes(event.controller) || event.chainIndex < 1 ||
          this.chain.some(x => x.chainIndex === event.chainIndex)) throw new Error('YosenjuPilot: invalid native chain link');
        if (this.ipLink?.resolved && !this.chain.length) this.ipLink = undefined;
        const setImperm = event.code === C.imperm && event.location === SZ && event.sequence < 5 &&
          this.setBackrow.delete(slot(event));
        this.chain.push({ ...event, targets: [], setImperm });
        this.building = event.chainIndex;
        if (event.controller === 0 && this.attackSlot && BATTLE_TRAPS.has(event.code)) this.battleDefenseSpent = true;
        const index = effectIndex(event.code, event.desc);
        const used = event.controller === 0 ? this.used : this.enemyUsed;
        used.add(effectKey(event.code, index));
        used.add(`${event.code}:${index}:${event.location}`);
        break;
      }
      case 'chain_solving':
        this.building = 0;
        this.requireLink(event.chainIndex);
        this.solving = event.chainIndex;
        break;
      case 'chain_negated': {
        this.requireLink(event.chainIndex).negated = true;
        break;
      }
      case 'chain_solved': {
        const entry = this.requireLink(event.chainIndex || this.solving);
        if (!entry.negated && !entry.resolved) this.resolve(entry);
        if (this.holeEclipse?.chainIndex === entry.chainIndex && !entry.negated) this.holeEclipse.resolved = true;
        if (this.ipLink?.chainIndex === entry.chainIndex && !entry.negated) this.ipLink.resolved = true;
        entry.resolved = true;
        this.solving = 0;
        break;
      }
    }
  }

  private requireLink(index: number) {
    const entry = this.chain.find(x => x.chainIndex === index);
    if (!entry) throw new Error(`YosenjuPilot: missing native chain link ${index}`);
    return entry;
  }

  drawCost(location: number) {
    const tax = location === HAND ? DRAW_HAND_TRAPS.purulia : location === EXTRA || location === DECK ? DRAW_HAND_TRAPS.fuwalos :
      location === GY || location === BANISHED ? DRAW_HAND_TRAPS.nyalus : 0;
    return this.drollLocked ? 0 : (this.enemyDrawTaxes.get(HAND_TRAPS.maxx) ?? 0) + (this.enemyDrawTaxes.get(tax) ?? 0);
  }

  private resolve(entry: Chain) {
    if (entry.setImperm) this.impermColumns.add(entry.controller === 0 ? entry.sequence : 4 - entry.sequence);
    if (entry.code === C.droll) {
      this.searchLocked = this.drawLocked = true;
      this.drollLockedTurn = this.turn;
    }
    if (entry.code === C.barrier) this.barrierType = this.pendingBarrierType;
    if (entry.controller !== 0) {
      if (isDrawTax(entry.code)) this.enemyDrawTaxes.set(entry.code, (this.enemyDrawTaxes.get(entry.code) ?? 0) + 1);
      return;
    }
    if (entry.code === C.heraldryRage)
      for (const target of entry.targets) if (target.controller === 1 && target.location === MZ) this.renamed.add(slot(target));
    const index = effectIndex(entry.code, entry.desc);
    if (entry.code === C.oroshi || entry.code === C.hitotsume && entry.location === SZ && index === 0 ||
      entry.code === C.rightPillar && entry.location === SZ && index === 0) this.yosenjuOnly = true;
    if (entry.code === C.tachyon) this.xyzOnly = true;
    if (entry.code === C.duality || entry.code === C.demise) this.summonLocked = true;
    if (entry.code === C.izna && entry.location === HAND) this.iznaProtected = true;
    if (entry.code === C.plugin) this.xyzAttacksOnly = true;
    if (entry.code === C.alpha) this.alphaDirectLocked = true;
    if (entry.code === C.heartland) this.heartlandOnly = true;
    if (entry.code === C.cowboy) this.cowboyBoost = true;
    if (entry.code === C.doubleChance) this.doubleBoost = true;
    if (entry.code === C.extravagance || entry.code === C.prosperity) this.drawLocked = true;
    if (entry.code === C.prosperity) this.damageRatio *= 0.5;
    if (entry.code === C.demise || entry.code === C.exciton) this.damageRatio = 0;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGrave: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly faceUpExtra: Card[];
  private readonly scales: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly battlePhase: boolean;
  private readonly ryzeal: boolean;
  private readonly kaiju: boolean;
  private readonly pendulum: boolean;
  private battleForecast?: number;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Memory, deck: YosenjuDeck) {
    this.cards = state.cards.map(details);
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.grave = zone(GY);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGrave = zone(GY, 1);
    this.library = this.remaining(zone(DECK), deck.main, DECK);
    this.extra = this.remaining(zone(EXTRA), deck.extra, EXTRA);
    this.faceUpExtra = zone(EXTRA).filter(c => !!(type(c) & PENDULUM) && !!((c.position ?? 0) & FACE_UP));
    this.scales = this.backrow.filter(isScale);
    this.ownTurn = state.turnPlayer === 0;
    this.battlePhase = state.phase >= 0x08 && state.phase <= 0x80;
    this.ryzeal = deck.main.some(code => RYZEAL_BODIES.has(code));
    this.kaiju = deck.main.some(code => KAIJU.has(code));
    this.pendulum = deck.main.includes(C.hitotsume) || deck.main.includes(C.daibakaze);
    const chains = m.chain.filter(c => !c.resolved && !c.negated).map(c => {
      const current = this.cards.find(card => card.code === c.code && card.controller === c.controller &&
        card.location === c.location && card.sequence === c.sequence);
      return {
        card: c.code, owner: c.controller, sequence: c.sequence, location: c.location,
        description: c.desc, effect: Math.max(0, effectIndex(c.code, c.desc)), key: String(c.chainIndex),
        targets: c.targets, disabled: !!current && disabled(current) ||
          c.controller === 1 && c.location === MZ && this.board.some(x => x.code === C.heraldryRage && face(x) && !disabled(x)) &&
          (c.code === 77571455 || m.renamed.has(slot(c))),
      };
    });
    this.frame = { cards: this.cards, chains, used: m.used, enemyUsed: m.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(known: Card[], deck: readonly number[], location: number) {
    const count = this.state.counts?.[0]?.[String(location)];
    if (count === 0 || known.length && (count === undefined || count === known.length)) return known;
    const spent = new Map<number, number>();
    const mark = (code: number) => spent.set(code, (spent.get(code) ?? 0) + 1);
    for (const card of this.cards) {
      if (card.controller === 0 && card.location !== DECK && card.location !== EXTRA ||
        this.m.loanedSlots.has(slot(card))) mark(card.code);
      if (card.controller === 0) for (const material of card.overlays ?? []) mark(material);
    }
    return deck.filter(code => {
      const copies = spent.get(code) ?? 0;
      spent.set(code, copies - 1);
      return copies <= 0;
    }).map((code, index) => candidate(code, location, index));
  }

  private detail(c: Card) { return details(publicSelectionDetails(c, this.cards)); }
  private inHand(code: number) { return this.hand.some(c => c.code === code); }
  private inDeck(code: number) { return this.library.some(c => c.code === code); }
  private inExtra(code: number) { return this.extra.some(c => c.code === code); }
  private onBoard(code: number) { return this.board.some(c => c.code === code && face(c) && !disabled(c)); }
  private backrowHas(code: number) { return this.backrow.some(c => c.code === code); }
  private activeBackrow(code: number) { return this.backrow.some(c => c.code === code && face(c) && !disabled(c)); }
  private enemies() { return [...this.foes, ...this.foeBackrow]; }
  private freeMonsters() { return 5 - this.board.filter(c => c.sequence < 5).length; }
  private freeSpells() { return 5 - this.backrow.filter(c => c.sequence < 5).length; }
  private used(code: number, index: number) { return this.m.used.has(effectKey(code, index)); }
  private expectedDamage(damage: number) { return Math.floor(damage * this.m.damageRatio); }
  private canEnterBattle() { return this.ownTurn && this.state.turn > 1 && this.state.phase === MP1; }
  private ryzealBodies() { return this.board.filter(c => face(c) && level(c) === 4 && RYZEAL_BODIES.has(c.code)); }
  private levelFours() { return this.board.filter(c => face(c) && level(c) === 4); }
  private hasXyzForNode() { return [...this.board, ...this.grave].some(c => type(c) & XYZ && (c.location === GY || face(c))); }
  private materialCount() { return this.board.reduce((n, c) => n + (c.overlays?.length ?? 0), 0); }

  private shadeHasStarter() {
    return this.inHand(C.sakitama) || this.m.ownNormalSummons === 0 && this.hand.some(c =>
      level(c) === 4 && (YOSENJU.has(c.code) || RYZEAL_LOCKING_BODIES.has(c.code)));
  }

  private shadeFreesRyzealMaterial() {
    return this.ryzeal && this.inExtra(C.duo) && this.ryzealBodies().length > 0 &&
      this.levelFours().filter(c => !RYZEAL_BODIES.has(c.code)).length === 1;
  }

  private canMakeDuoWithoutRyzeal() {
    if (!this.ryzeal || !this.inExtra(C.duo) || !this.canSpecial(candidate(C.duo, EXTRA))) return false;
    const spare = this.levelFours().filter(c => !RYZEAL_BODIES.has(c.code)).length;
    const starters = this.hand.filter(c => KAMAS.has(c.code));
    const namesInHand = new Set(starters.map(c => c.code)).size;
    const normalBodies = this.m.ownNormalSummons === 0 ? Math.min(this.freeMonsters(), namesInHand) : 0;
    return spare + normalBodies >= 2;
  }

  private canExtendKama(source: number) {
    // Special Summon restrictions leave additional Normal Summons legal.
    return this.ownTurn && this.freeMonsters() > 0 &&
      this.hand.some(c => c.code !== source && YOSENJU.has(c.code) && level(c) <= 4);
  }

  private tachyonTargets(code: number) {
    const reveal = TACHYON_REVEALS.get(code);
    if (!reveal) return [];
    const [rank, attr, tribe] = reveal;
    return this.library.filter(x => !!(type(x) & 1) && level(x) === rank &&
      (attribute(x) === attr || race(x) === tribe));
  }

  private enemyChain() {
    const top = this.frame.chains.at(-1);
    return top?.owner === 1 && !top.disabled && !publicProtocolProtection(top, this.frame) ? top : undefined;
  }

  private threat(effect = this.enemyChain()) {
    return effect ? assessPublicEffect(effect, this.frame).priority : 0;
  }

  private removal(c: Card, mode: RemovalMode, targeted = true) {
    if (c.code === CHAOS_MAX && c.location === MZ && face(c) && !disabled(c) && (targeted || mode === 'destroy'))
      return BLOCK;
    const value = publicFieldRemovalValue(c, this.m.enemyUsed, { ...this.frame, mode, targeted });
    if (value <= 0) return value;
    const reflect = this.reflects(c) || c.code === NIGHTMARE_PAIN ? 75 : 0;
    return value + reflect + (c.location === MZ && this.ownTurn ? Math.min(atk(c) / 80, 36) : 0);
  }

  private bestRemoval(pool: readonly Card[], mode: RemovalMode, targeted = true) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }

  private wipeWorth(pool: readonly Card[], mode: RemovalMode, source = 0, monstersOnly = false) {
    const losses = (monstersOnly ? this.board : [...this.board, ...this.backrow])
      .filter(c => c.code !== source).reduce((sum, c) => sum + this.retain(c) * 0.6, 0);
    return pool.reduce((sum, c) => sum + Math.max(0, this.removal(c, mode, false)), 0) - losses;
  }

  private yosenjuSupport() {
    return [...this.board, ...this.backrow].some(c => face(c) && YOSENJU_CARDS_ON_FIELD.has(c.code));
  }

  private secretLive(afterReturns = false) {
    const monsters = this.board.filter(c => face(c) && (!afterReturns || !this.willReturn(c)));
    if (monsters.some(c => !YOSENJU.has(c.code))) return false;
    return monsters.length > 0 || this.backrow.some(c => face(c) && YOSENJU_CARDS_ON_FIELD.has(c.code) &&
      (!afterReturns || c.code !== C.hitotsume && (!!isScale(c) || !!(type(c) & 0x20000))));
  }

  private secretBackedByScale() {
    return this.scales.some(c => c.code !== C.hitotsume) && this.board.every(c => !face(c) || YOSENJU.has(c.code)) &&
      (this.backrowHas(C.secret) || this.inHand(C.secret));
  }

  private willReturn(c: Card) {
    if (!RETURNERS.has(c.code)) return false;
    if (c.code === C.hitotsume || c.code === C.daibakaze) return this.m.specialSlots.has(slot(c)) || !this.m.cursor;
    return this.m.normalReturns.has(slot(c)) || !!((c.status ?? 0) & 0x0800) || !this.m.cursor;
  }

  private retain(c: Card) {
    if (c.location === MZ && isBoss(c)) return disabled(c) ? 105 : 230;
    if (isScale(c)) return this.scales.length === 1 ? 175 : 135;
    if (KAMAS.has(c.code)) return c.location === MZ && this.willReturn(c) ? 108 : 128;
    if (c.code === C.secret) return this.pendulum || this.secretLive() ? 157 : 79;
    if (c.code === C.extravagance || c.code === C.prosperity || c.code === C.tenki ||
      c.code === C.ascension || c.code === C.ext || c.code === C.ice) return 134;
    if (KAIJU.has(c.code)) return this.hand.some(x => KAIJU.has(x.code) && slot(x) !== slot(c)) ? 73 : 136;
    if (this.pendulum && printedScale(c)) return 135;
    if (c.code === C.izna || c.code === C.shiburo || RYZEAL_BODIES.has(c.code)) return 110;
    if (HAND_ONLY.has(c.code) || type(c) & TRAP) return 101;
    if (c.code === C.doubleChance) return this.inExtra(C.utopiaDouble) ? 45 : 30;
    return 53 + atk(c) / 95;
  }

  private handDestructionCost(c: Card) {
    if (KAMAS.has(c.code) || c.code === C.extravagance || c.code === C.prosperity) return -1000;
    const redundant = this.hand.some(x => x.code === c.code && slot(x) !== slot(c));
    const situational = c.code === C.drowning || c.code === C.dimensionalWall || c.code === C.evenly;
    return 93 - this.retain(c) + (redundant || situational ? 27 : 0);
  }

  private chainLength(first: number, hand: readonly Card[], room: number): number {
    if (room <= 0 || !KAMAS.has(first)) return 0;
    return Math.max(0, ...hand.map((next, index) => {
      if (next.code === first || !YOSENJU.has(next.code) || level(next) > 4) return 0;
      return 1 + this.chainLength(next.code, hand.filter((_, n) => index !== n), room - 1);
    }));
  }

  private normalScore(c: Card, extraNormal = false) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined || HAND_ONLY.has(c.code)) return guard ?? BLOCK;
    const remaining = this.hand.filter(x => slot(x) !== slot(c) || x.code !== c.code);
    const available = Math.max(0, this.freeMonsters() - 1);
    if (KAMAS.has(c.code)) {
      const length = this.chainLength(c.code, remaining, available);
      const payoff = c.code === C.kama3 && this.canEnterBattle() ? 16 : c.code === C.kama2 ? 11 : 0;
      const bounce = c.code === C.kama1 && this.board.some(x => face(x) && YOSENJU.has(x.code)) &&
        this.bestRemoval(this.enemies().filter(face), 'return') > 0;
      return 175 + length * 30 + payoff + (bounce ? 26 : 0) +
        (c.code === C.kama1 && !this.board.length && length > 0 ? -12 : 0);
    }
    if (c.code === C.shiburo) return this.yosenjuSupport() && !this.m.searchLocked &&
      this.library.some(x => printedScale(x) && !this.inHand(x.code)) ? this.pendulum && this.scales.length === 1 ? 252 : 227 :
      extraNormal ? 83 : 126;
    if (c.code === C.izna) {
      if (this.yosenjuSupport() && !this.m.drawLocked) return 189;
      return extraNormal ? 103 : 82;
    }
    if (c.code === C.leftPillar || c.code === C.rightPillar) {
      const supportsSecret = (this.inHand(C.secret) || this.backrowHas(C.secret)) && !this.yosenjuSupport();
      return this.pendulum && this.scalePlacement(c) > 0 ? 70 : supportsSecret ? 170 : extraNormal ? 98 : 90;
    }
    if (extraNormal && !YOSENJU.has(c.code)) return BLOCK;
    if (c.code === C.ice && this.library.some(x => RYZEAL_BODIES.has(x.code) && x.code !== C.ice)) return 235;
    if (c.code === C.ext && !this.m.searchLocked && this.library.some(x => attribute(x) === 4 && race(x) === 0x1000)) return 166;
    if (c.code === C.sword && !this.m.searchLocked && !this.board.length && this.inDeck(C.ext)) return 168;
    if (c.code === C.star || c.code === C.sword || c.code === C.ext || c.code === C.ice)
      return this.ryzeal && this.board.some(x => level(x) === 4) ? 155 : 87;
    return BLOCK;
  }

  private projectedScales(low: Card, high: Card) {
    const [left, right] = [scale(low), scale(high)].sort((a, b) => a - b);
    const boost = !this.m.summonLocked && (high.code === C.rightPillar || low.code === C.rightPillar ||
      low.code === C.hitotsume || high.code === C.hitotsume);
    return { low: left, high: right, boost };
  }

  private pendulumPool(excluded: readonly Card[] = []) {
    const usedSlots = new Set(excluded.map(slot));
    return [...this.hand, ...this.faceUpExtra]
      .filter(c => (c.location !== HAND || !usedSlots.has(slot(c))) && YOSENJU.has(c.code));
  }

  private betweenScales(card: Card, a: Card, b: Card, boosted = false) {
    const range = this.projectedScales(a, b);
    const high = boosted && range.boost ? 11 : range.high;
    return level(card) > range.low && level(card) < high;
  }

  private scalePairs(hand = this.hand): [Card, Card][] {
    if (this.scales.length === 2) return [[this.scales[0], this.scales[1]]];
    const emptyEdges = 2 - this.backrow.filter(c => c.sequence === 0 || c.sequence === 4).length;
    if (emptyEdges < 2 - this.scales.length) return [];
    const scales = hand.filter(c => printedScale(c));
    if (this.scales.length === 1) return scales.map(c => [this.scales[0], c]);
    return scales.flatMap((c, i) => scales.slice(i + 1).map((other): [Card, Card] => [c, other]));
  }

  private canPendulumSummon() {
    return this.pendulum && this.ownTurn && !this.m.summonLocked && !this.m.pendulumSpent &&
      !(this.m.barrierType & PENDULUM) && this.freeMonsters() > 0;
  }

  private oroshiMode() {
    const pillars = !this.scales.length && this.inDeck(C.leftPillar) && this.inDeck(C.rightPillar) &&
      !this.backrow.some(x => x.sequence === 0 || x.sequence === 4);
    const pool = this.canPendulumSummon() ? this.pendulumPool() : [];
    if (pillars && (this.inHand(C.secret) || this.backrowHas(C.secret)) && !this.canPendulumSummon()) return 1;
    if (pillars && pool.some(x => level(x) === 10)) return 1;
    if (this.canPendulumSummon() && !this.m.searchLocked && (this.inDeck(C.hitotsume) || this.inDeck(C.daibakaze)) &&
      this.scalePairs().some(([a, b]) => this.betweenScales(candidate(C.daibakaze), a, b, true))) return 0;
    const kamaPair = new Set(this.hand.filter(x => KAMAS.has(x.code) || x.code === C.shiburo).map(x => x.code)).size >= 2 &&
      this.hand.some(x => KAMAS.has(x.code));
    const rankFourDefense = this.state.turn === 1 && kamaPair &&
      [C.bagooska, C.tiger, C.giantHand].some(x => this.inExtra(x) && this.canSpecial(candidate(x, EXTRA)));
    if (rankFourDefense) return -1;
    if (pillars && (pool.filter(x => level(x) === 4).length >= 2 ||
      this.inHand(C.secret) || this.backrowHas(C.secret))) return 1;
    return this.m.searchLocked || !this.inDeck(C.hitotsume) && !this.inDeck(C.daibakaze) ? -1 : 0;
  }

  private scalePlacement(c: Card) {
    if (!this.pendulum || this.scales.length >= 2 || !printedScale(c) || this.freeSpells() < 1) return BLOCK;
    const pair = Math.max(0, ...this.scalePairs().filter(pair => pair.some(x => slot(x) === slot(c))).map(([a, b]) => {
      const pool = this.pendulumPool([a, b]);
      const natural = pool.filter(x => this.betweenScales(x, a, b));
      const extended = this.canPendulumSummon() && pool.filter(x => this.betweenScales(x, a, b, true)) || [];
      const equal = scale(a) === scale(b);
      if (equal && !extended.length) return 0;
      const bosses = extended.filter(x => level(x) === 10).length;
      const starters = Math.min(this.freeMonsters(), natural.length || extended.length);
      const stable = [a, b].filter(x => x.code === C.leftPillar || x.code === C.rightPillar).length;
      const consumesBoss = level(c) === 10 && !pool.some(x => level(x) === 10);
      const liveExtension = starters >= 2 || natural.some(x => x.location === EXTRA) ||
        this.board.some(x => YOSENJU.has(x.code) && face(x)) ||
        this.m.ownNormalSummons > 0;
      if (consumesBoss && !liveExtension) return 0;
      return 204 + stable * 16 + (c.code === C.leftPillar ? 8 : c.code === C.rightPillar ? 5 : 0) +
        (this.canPendulumSummon() ? starters * 10 + Math.min(bosses, 2) * 56 : 0) - (equal ? 25 : 0);
    }));
    if (this.scales.length || this.backrow.some(x => x.sequence === 0) && this.backrow.some(x => x.sequence === 4)) return pair || BLOCK;
    const normal = this.p.choices?.filter(x => x.label === L.normal && x.card).map(x => x.card!.code) ?? [];
    const canSearchPartner = this.inHand(C.shiburo) && normal.some(id => id === C.shiburo ||
      KAMAS.has(id) && this.freeMonsters() >= 2) && !this.m.searchLocked && this.library.some(x =>
      printedScale(x) !== 0 && printedScale(x) !== printedScale(c));
    const counter = this.inHand(C.secret) || this.backrowHas(C.secret);
    const keepsBoss = level(c) < 10 || this.pendulumPool([c]).some(x => level(x) === 10);
    if (canSearchPartner) return Math.max(pair, keepsBoss ? 271 : c.code === C.hitotsume ? 238 : 248);
    if (c.code !== C.hitotsume && counter && (keepsBoss || this.state.turn === 1)) return Math.max(pair, 208);
    return pair || BLOCK;
  }

  private scaleBoost(c: Card) {
    if (this.scales.length !== 2 || !this.canPendulumSummon() || this.scales.some(x => scale(x) === 11))
      return BLOCK;
    const partner = this.scales.find(x => slot(x) !== slot(c));
    if (!partner) return BLOCK;
    const low = c.code === C.rightPillar ? scale(partner) : Math.min(scale(c), scale(partner));
    const newBodies = this.pendulumPool().filter(x => level(x) > low && level(x) < 11 && !this.betweenScales(x, c, partner));
    if (!newBodies.length) return BLOCK;
    return newBodies.some(x => level(x) === 10) ? 370 : 307;
  }

  private pendulumSummon() {
    if (!this.canPendulumSummon() || this.scales.length !== 2) return BLOCK;
    const [a, b] = this.scales;
    const ready = this.pendulumPool().filter(c => this.betweenScales(c, a, b));
    if (!ready.length) return BLOCK;
    if (ready.some(c => level(c) === 10)) return 400;
    if (this.scales.some(x => [C.rightPillar, C.hitotsume].some(code => code === x.code) && this.scaleBoost(x) > 0)) return 154;
    const kamaRecovery = (this.onBoard(C.kama1) && !this.used(C.kama1, 1) ||
      ready.some(x => x.code === C.kama1) && this.board.some(x => YOSENJU.has(x.code) && face(x))) &&
      this.foes.some(x => face(x) && this.loaned(x) && this.bounce(x, C.kama1) > 0);
    if (kamaRecovery) return 353;
    if (ready.length >= 2 || ready.some(c => !KAMAS.has(c.code) || this.board.some(x => KAMAS.has(x.code))) ||
      this.canEnterBattle() && this.foes.length > 0) return 264;
    const normal = this.p.choices?.some(x => x.label === L.normal && x.card && KAMAS.has(x.card.code));
    return normal ? 155 : 221;
  }

  private ryzealRevivalTargets(includeBanished = false) {
    const banished = includeBanished ? this.cards.filter(x => x.controller === 0 && x.location === BANISHED && face(x)) : [];
    return [...this.grave, ...banished].filter(x => RYZEAL_BODIES.has(x.code) && level(x) === 4);
  }

  private duoPairValue(pair: readonly Card[]) {
    if (!this.inExtra(C.detonator) || !this.canSpecial(candidate(C.detonator, EXTRA))) return 0;
    const hand = new Set([...this.hand, ...pair].map(c => c.code));
    const live = new Set(this.ryzealBodies().map(c => c.code));
    const normalIce = hand.has(C.ice) && this.m.ownNormalSummons === 0;
    const canExtend = (id: number) => hand.has(id) && !this.m.ryzealSpecials.has(id);
    const ext = canExtend(C.ext) && this.extra.some(x => type(x) & XYZ);
    if (ext) live.add(C.ext);
    if (canExtend(C.sword) && this.materialCount() > 0) live.add(C.sword);
    if (canExtend(C.star) && (this.hasXyzForNode() || ext)) live.add(C.star);
    const extSearch = this.board.every(c => !face(c) || level(c) === 4 || rankOf(c) === 4);
    if (ext && extSearch && !this.used(C.ext, 1) && (canExtend(C.star) || this.inDeck(C.star) && !this.m.ryzealSpecials.has(C.star)))
      live.add(C.star);
    if (hand.has(C.palm) && (this.ryzealRevivalTargets().some(x => x.code !== C.palm) ||
      [...hand].some(id => id !== C.palm && RYZEAL_BODIES.has(id) && !live.has(id) && !(id === C.ice && normalIce)))) live.add(C.palm);
    if (normalIce || canExtend(C.ice) && [...hand].some(id => id !== C.ice)) live.add(C.ice);
    if (normalIce && !this.used(C.ice, 1)) {
      const recruit = this.library.find(x => x.code !== C.ice && RYZEAL_BODIES.has(x.code) && !live.has(x.code) && !hand.has(x.code));
      if (recruit) live.add(recruit.code);
    }
    const revive = this.ryzealRevivalTargets(hand.has(C.plugin)).find(x => !live.has(x.code) &&
      (x.location === GY && live.has(C.star) && !this.used(C.star, 1) && x.code !== C.star ||
        hand.has(C.plugin) && this.freeSpells() > 0 && !this.used(C.plugin, 0)));
    if (revive) live.add(revive.code);
    const bodies = Math.min(2, live.size, this.ryzealBodies().length + this.freeMonsters());
    const cross = hand.has(C.cross) || this.backrowHas(C.cross) ||
      live.has(C.sword) && !this.used(C.sword, 1) && this.inDeck(C.cross);
    return bodies * 160 + (bodies === 2 && cross ? 75 : 0);
  }

  private searchValue(c: Card, source: number, selected: readonly Card[] = []): number {
    const id = c.code;
    const duplicate = this.inHand(id) || selected.some(x => x.code === id);
    if (KAMAS.has(id)) {
      const own = this.hand.filter(x => KAMAS.has(x.code));
      const chain = this.chainLength(id, own, 4);
      const existing = Math.max(0, ...own.map(x => this.chainLength(x.code, own.filter(y => slot(x) !== slot(y)), 4)));
      const direct = (id === C.kama2 && this.foes.length > 0) ? 19 : 0;
      const bounce = id === C.kama1 && this.enemies().some(face) ? 21 : 0;
      const drawn = id === C.kama3 && (this.inHand(C.kama2) || this.onBoard(C.kama2)) ? 18 : 0;
      return 190 + Math.max(0, 1 + chain - (own.length > 0 ? 1 + existing : 0)) * 29 +
        direct + bounce + drawn + (duplicate ? -37 : 16);
    }
    if (id === C.secret) return duplicate || this.backrowHas(id) ? 109 : this.scales.length || this.pendulum ? 272 : 159;
    if (id === C.izna) return duplicate ? 113 : this.board.some(x => YOSENJU.has(x.code)) && !this.m.drawLocked ? 194 : 168;
    if (id === C.shiburo) return !duplicate && this.yosenjuSupport() ? 195 : 122;
    if (printedScale(c)) {
      if (source === C.shiburo || source === C.kama3 || source === C.oroshi) {
        const incoming = { ...c, location: HAND, sequence: -1 };
        const enable = this.scalePairs([...this.hand, incoming]).some(([a, b]) => {
          const bodies = [...this.pendulumPool([a, b]), ...([a, b].includes(incoming) ? [] : [incoming])];
          return bodies.some(x => level(x) === 10 && this.betweenScales(x, a, b, true));
        });
        if (enable && !duplicate) return 335 + (id === C.rightPillar ? 12 : 0);
      }
      const match = [...this.scales, ...this.hand.filter(x => printedScale(x))].some(x => scale(x) !== printedScale(c));
      if (id === C.hitotsume || id === C.daibakaze) {
        const boost = this.scales.some(x => [C.rightPillar, C.hitotsume].some(code => code === x.code));
        return (duplicate ? 123 : 189) + (boost && this.scales.length > 0 ? 78 : 0) +
          (id === C.daibakaze && this.foes.length + this.foeBackrow.length > 1 ? 16 : 0);
      }
      return (duplicate || this.backrowHas(id) ? 103 : 185) + (match ? 56 : 0) + (this.scales.length === 1 ? 18 : 0);
    }
    if (id === C.tachyon) return duplicate ? 110 : 287;
    if (RYZEAL.has(id)) {
      if (duplicate) return 115;
      const liveXyz = this.board.some(x => face(x) && RYZEAL_XYZ.has(x.code));
      const crossReady = this.backrowHas(C.cross) || this.inHand(C.cross) || selected.some(x => x.code === C.cross);
      const revive = this.grave.some(x => RYZEAL_BODIES.has(x.code) && x.code !== C.star);
      const needsBodies = source === C.duo && this.inExtra(C.detonator) && this.ryzealBodies().length === 0;
      const extSearch = !this.used(C.ext, 1) && this.extra.some(x => type(x) & XYZ);
      const hasExt = this.inHand(C.ext) || selected.some(x => x.code === C.ext);
      const nodeAvailable = this.inDeck(C.star) || this.inHand(C.star);
      if (id === C.ext) return !extSearch ? 172 : needsBodies ? 358 : 313;
      if (id === C.ice) return this.m.ownNormalSummons === 0 && !this.board.some(x => this.m.normalReturns.has(slot(x))) ? 317 : 269;
      if (id === C.sword) {
        const material = this.materialCount() || source === C.duo && !this.m.cursor;
        return material ? !crossReady && this.inDeck(C.cross) ? 327 : 280 : 173;
      }
      if (id === C.star) {
        const live = this.hasXyzForNode() || selected.some(x => x.code === C.ext);
        if (live) return revive ? 346 : source === C.ext ? 329 : 300;
        return source === C.ext && this.canMakeDuoWithoutRyzeal() ? 313 : 179;
      }
      if (id === C.palm) return revive || this.hand.some(x => RYZEAL_BODIES.has(x.code)) ? 285 : 209;
      if (id === C.cross) return crossReady ? 108 : !crossReady && (liveXyz || source === C.duo || source === C.sword) ?
        source === C.sword ? 389 : 334 : 160;
      if (id === C.plugin) {
        if (needsBodies && revive && hasExt && !nodeAvailable) return 354;
        return revive || this.grave.some(x => RYZEAL_XYZ.has(x.code)) ? 332 : 164;
      }
      if (id === C.hole) return this.backrowHas(id) ? 124 : liveXyz ? 251 : 164;
    }
    if (KAIJU.has(id)) return (duplicate ? 128 : 181) + (this.foes.length ? 44 : 0) + (3000 - atk(c)) / 40;
    const boardBreaker = [C.raigeki, C.storm, C.harpie, C.darkHole, C.evenly, C.slayer].some(x => x === id);
    if (boardBreaker && this.enemies().length > 1) return 222 + this.enemies().length * 9;
    if (id === C.tenki) return duplicate ? 136 : 251;
    return this.retain(c) + (duplicate ? -25 : 21);
  }

  private isEquipped(c: Card) {
    const ext = c as Card & { equipped?: boolean };
    if (ext.equipped) return true;
    const key = slot(c);
    if ([...this.m.equipTargets.values()].some(t => slot(t) === key)) return true;
    return this.cards.some(s => {
      const eq = (s as Card & { equipTarget?: PublicTarget; equippedTo?: PublicTarget }).equipTarget ??
        (s as Card & { equippedTo?: PublicTarget }).equippedTo;
      return s.location === SZ && face(s) && eq !== undefined && slot(eq) === key;
    });
  }

  private painActive(backrow = this.foeBackrow) {
    return backrow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
  }

  private reflects(c: Card, backrow = this.foeBackrow) {
    if (!face(c)) return false;
    if (this.painActive(backrow) && YUBEL_MONSTERS.has(c.code)) return true;
    if (disabled(c)) return false;
    if (EQUIPPED_MIKANKO.has(c.code)) return this.isEquipped(c);
    return REFLECTORS.has(c.code);
  }

  private battleTargets(foes = this.foes, backrow = this.foeBackrow) {
    if (!this.painActive(backrow)) return foes;
    const required = foes.filter(c => face(c) && YUBEL_MONSTERS.has(c.code));
    return required.length ? required : foes;
  }

  private canAttack(c: Card) {
    return (!this.m.xyzAttacksOnly || rankOf(c) === 4) && (!this.m.heartlandOnly || c.code === C.heartland);
  }

  private canUtopiaDoubleStrike(c: Card, foe: Card) {
    if (c.code !== C.utopia || disabled(c) || this.m.doubleBoost || this.used(C.doubleChance, 0) ||
        !(this.inHand(C.doubleChance) || this.backrowHas(C.doubleChance)) ||
        (c.overlays?.length ?? 1) <= 0) return false;
    if (!face(foe) || !((foe.position ?? ATTACK) & ATTACK) || this.reflects(foe)) return false;
    const doubled = { ...c, attack: atk(c) * 2 };
    return publicBattleAttackValue(doubled, foe, this.frame) > 0 &&
      this.expectedDamage(atk(doubled) - atk(foe)) >= this.state.lp[1] && this.state.lp[1] > 0;
  }

  private directDamage(c: Card, blockers: readonly Card[], backrow = this.foeBackrow) {
    if (!this.canAttack(c) || c.code === C.alpha && this.m.alphaDirectLocked ||
      c.code === C.utopia && this.used(C.utopiaDouble, 0) ||
      this.painActive(backrow) && blockers.some(x => face(x) && YUBEL_MONSTERS.has(x.code))) return 0;
    if (!blockers.length) return atk(c);
    if (!(c.direct ?? (c.code === C.kama2 && !disabled(c)))) return 0;
    return c.code === C.kama2 ? Math.floor(atk(c) / 2) : atk(c);
  }

  private battleValue(attacker: Card, foe: Card) {
    if (this.reflects(foe)) return BLOCK;
    const doubleStrike = this.canUtopiaDoubleStrike(attacker, foe);
    const boosted = {
      ...attacker,
      attack: atk(attacker) * ((this.m.doubleBoost || doubleStrike) && attacker.code === C.utopia ? 2 : 1) +
        (attacker.code === C.cowboy && this.m.cowboyBoost ? 1000 : 0),
    };
    const nerfed = attacker.code === C.cowboy && this.m.cowboyBoost ? { ...foe, attack: Math.max(0, atk(foe) - 500) } : foe;
    return publicBattleAttackValue(boosted, nerfed, this.frame);
  }

  private battleDamage(c: Card, foe: Card) {
    if (!face(foe) || this.reflects(foe)) return 0;
    const doubleStrike = this.canUtopiaDoubleStrike(c, foe);
    const power = atk(c) * ((this.m.doubleBoost || doubleStrike) && c.code === C.utopia ? 2 : 1) +
      (c.code === C.cowboy && this.m.cowboyBoost ? 1500 : 0);
    if ((foe.position ?? ATTACK) & ATTACK) return Math.max(0, power - atk(foe));
    return c.code === C.drake || c.code === C.skullKnight ? Math.max(0, power - def(foe)) : 0;
  }

  private safeBattle(c: Card, foes = this.foes) {
    if (!this.canAttack(c)) return false;
    const targets = this.battleTargets(foes).filter(x => !this.reflects(x));
    const direct = this.directDamage(c, foes) > 0;
    if (!targets.length && !direct) return false;
    const adjusted = c.code === C.utopia && this.m.doubleBoost ? { ...c, attack: atk(c) * 2 } : c;
    return canSafelyAttackTarget(adjusted, targets, x => x, direct) ||
      targets.some(x => this.battleValue(c, x) > 0);
  }

  private availableAttackers() {
    return this.board.filter(c => c.position === ATTACK && this.canAttack(c) && !this.m.attacked.has(slot(c)));
  }

  private clearsByBattle(attacker: Card, foe: Card) {
    if (!face(foe) || this.reflects(foe)) return false;
    const doubleStrike = this.canUtopiaDoubleStrike(attacker, foe);
    const power = atk(attacker) * ((this.m.doubleBoost || doubleStrike) && attacker.code === C.utopia ? 2 : 1);
    const bonus = attacker.code === C.cowboy && this.m.cowboyBoost ? (foe.position === ATTACK ? 1500 : 1000) : 0;
    const target = foe.position === ATTACK ? atk(foe) : def(foe);
    const protectedCard = !disabled(foe) && (foe.code === C.heraldryRage ||
      foe.code === C.detonator && (foe.overlays?.length ?? 0) > 0);
    return !protectedCard && power + bonus > target;
  }

  private projectBattle(fighters: readonly Card[], defenders: readonly Card[], backrow = this.foeBackrow) {
    const memo = new Map<number, number>();
    const damage = (ready: number, blocked: number): number => {
      const key = ready * 128 + blocked;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      const foes = defenders.filter((_, n) => blocked & 1 << n);
      const targets = this.battleTargets(foes, backrow);
      let best = 0;
      for (const [index, fighter] of fighters.entries()) {
        if (!(ready & 1 << index)) continue;
        const next = ready & ~(1 << index);
        const direct = this.directDamage(fighter, foes, backrow);
        if (direct > 0) best = Math.max(best, direct + damage(next, blocked));
        for (const [i, foe] of defenders.entries()) {
          if (!(blocked & 1 << i) || !targets.includes(foe) || !face(foe) || this.battleValue(fighter, foe) <= 0) continue;
          const hit = this.battleDamage(fighter, foe);
          const clear = this.clearsByBattle(fighter, foe);
          if (hit > 0 || clear) best = Math.max(best, hit + damage(next, clear ? blocked & ~(1 << i) : blocked));
        }
      }
      memo.set(key, best);
      return best;
    };
    return damage((1 << fighters.length) - 1, (1 << defenders.length) - 1);
  }

  private forecastBattle() {
    if (!this.canEnterBattle() && !(this.ownTurn && this.battlePhase)) return 0;
    return this.battleForecast ??= this.expectedDamage(this.projectBattle(this.availableAttackers(), this.foes));
  }

  private doubledDamage(target: Card, fighters: readonly Card[] = this.availableAttackers()) {
    return this.expectedDamage(this.projectBattle(fighters.map(x => slot(x) === slot(target) ?
      { ...x, attack: 2 * atk(x) } : x), this.foes));
  }

  private dugaresLethal() {
    return this.canEnterBattle() && this.availableAttackers().some(c => this.doubledDamage(c) >= this.state.lp[1]);
  }

  private dugaresSummonDamage() {
    const materials = this.levelFours().filter(x => !isBoss(x));
    const current = this.availableAttackers();
    return Math.max(0, ...materials.flatMap((a, i) => materials.slice(i + 1).map(b => {
      const boss = { ...candidate(C.dugares), position: ATTACK, sequence: -1 };
      const fighters = [boss, ...current.filter(x => slot(x) !== slot(a) && slot(x) !== slot(b))];
      return Math.max(...fighters.map(x => this.doubledDamage(x, fighters)));
    })));
  }

  private incomingDamage(attacker: Card, target?: Card) {
    if (!target) return atk(attacker);
    const piercing = disabled(attacker) ? 0 : attacker.code === 55410871 ? 2 : attacker.code === 1546123 ? 1 : 0;
    return (target.position === ATTACK ? 1 : piercing) *
      Math.max(0, atk(attacker) - (target.position === ATTACK ? atk(target) : def(target)));
  }

  private dimensionWall() {
    const attacker = this.m.attacker, target = this.m.attackTarget;
    if (!attacker || attacker.controller !== 1 || !this.m.attackSlot) return BLOCK;
    const hit = this.incomingDamage(attacker, target);
    if (hit <= 0) return BLOCK;
    if (hit >= this.state.lp[1]) return 420;
    if (hit >= this.state.lp[0]) return 215;
    const later = this.foes.filter(x => slot(x) !== slot(attacker) && x.position === ATTACK && !this.m.attacked.has(slot(x)))
      .map(x => target && (target.position === ATTACK ? atk(attacker) <= atk(target) : atk(attacker) <= def(target)) ?
        Math.max(...this.board.map(y => this.incomingDamage(x, y)), 0) : atk(x));
    return hit >= Math.max(0, ...later) || hit + later.reduce((sum, x) => sum + x, 0) >= this.state.lp[0] ? 194 : BLOCK;
  }

  private crossWithDuo() {
    const canFund = this.grave.some(x => RYZEAL_BODIES.has(x.code) || RYZEAL_XYZ.has(x.code));
    const cross = this.inHand(C.cross) || this.backrowHas(C.cross) ||
      !this.m.searchLocked && this.inDeck(C.cross) &&
      new Set(this.library.filter(x => RYZEAL.has(x.code)).map(x => x.code)).size >= 2;
    return cross && canFund && this.ryzealBodies().length >= 2;
  }

  private taxSpecial(c: Card) {
    const draws = this.m.drawCost(c.location);
    if (!this.ownTurn || !draws || !(RYZEAL_BODIES.has(c.code) || type(c) & (XYZ | LINK))) return 0;
    if (this.onBoard(C.detonator) || this.onBoard(C.duo) && this.activeBackrow(C.cross)) return 500;
    if (c.code === C.detonator || c.code === C.duo && this.crossWithDuo()) return 45 * draws;
    if (c.location !== EXTRA && this.ryzealBodies().length === 1 && this.inExtra(C.detonator) &&
        this.m.taxedSummons < 2) return 55 * draws;
    return (this.m.taxedSummons ? 330 : 140) * draws;
  }

  private productiveBattle() {
    return this.availableAttackers().some(c => this.safeBattle(c));
  }

  private projectedAfterAttack(attacker: Card, target?: Card) {
    const hit = target ? this.battleDamage(attacker, target) : this.directDamage(attacker, this.foes);
    const remaining = this.availableAttackers().filter(c => slot(c) !== slot(attacker));
    // Unknown or protected defenders continue to block the other attacks.
    const clear = target && this.clearsByBattle(attacker, target);
    const survivors = this.foes.filter(c => !clear || slot(c) !== slot(target));
    return this.expectedDamage(hit + this.projectBattle(remaining, survivors));
  }

  private attackScore(c: Card) {
    if (!this.safeBattle(c)) return BLOCK;
    const direct = this.directDamage(c, this.foes);
    const targets = this.battleTargets();
    const damage = Math.max(direct, ...targets.map(x => this.battleDamage(c, x)));
    if (this.expectedDamage(damage) >= this.state.lp[1] && this.state.lp[1] > 0) return 550 + damage / 100;
    if (this.forecastBattle() >= this.state.lp[1] && (direct > 0 && this.projectedAfterAttack(c) >= this.state.lp[1] ||
      targets.some(x => this.battleValue(c, x) > 0 && this.projectedAfterAttack(c, x) >= this.state.lp[1]))) return 420;
    const kama3Search = c.code !== C.kama3 && YOSENJU.has(c.code) && this.onBoard(C.kama3) &&
      !this.m.searchLocked && !this.used(C.kama3, 1) && this.expectedDamage(damage) > 0;
    const value = Math.max(0, ...targets.map(x => this.battleValue(c, x)));
    const breakGuard = atk(c) / 100;
    return 125 + Math.max(value - breakGuard, direct / 44) + (kama3Search ? 80 : 0);
  }

  private canRecoverWithKama() {
    const options = this.p.opcode === 11 ? this.p.choices ?? [] : [];
    const normalStarters = options.filter(x => x.label === L.normal && x.card).map(x => this.detail(x.card!));
    const bounceOffered = options.some(x => x.label === L.activate && x.card?.code === C.kama1 &&
      effectIndex(C.kama1, choiceDescription(x)) === 1);
    const kama1OnBoard = this.onBoard(C.kama1) && (bounceOffered || !this.used(C.kama1, 1));
    const yosenju = this.board.filter(x => face(x) && YOSENJU.has(x.code));
    return kama1OnBoard && (yosenju.length >= 2 || normalStarters.some(x => x.code !== C.kama1 && YOSENJU.has(x.code))) ||
      normalStarters.some(x => x.code === C.kama1 && this.freeMonsters() > 0 &&
        (yosenju.length > 0 || this.freeMonsters() >= 2 && this.hand.some(y => YOSENJU.has(y.code) && y.code !== C.kama1 && level(y) <= 4))) ||
      this.hand.some(x => x.code === C.kama1) && normalStarters.some(x =>
        x.code !== C.kama1 && KAMAS.has(x.code) && this.freeMonsters() >= 2);
  }

  private kaijuFollowup(gift: Card, tribute: Card) {
    const foePower = atk(gift) + this.foes.filter(x => face(x) && slot(x) !== slot(tribute)).reduce((n, x) => n + atk(x), 0);
    const alpha = !this.used(C.alpha, 0) && (this.onBoard(C.alpha) || this.inHand(C.alpha) && this.freeMonsters() > 0 &&
      foePower > this.board.filter(face).reduce((n, x) => n + atk(x), 0));
    const pendulumBoss = this.canPendulumSummon() && this.scalePairs().some(([a, b]) =>
      this.pendulumPool([a, b]).some(x => level(x) === 10 && this.betweenScales(x, a, b, true)));
    const chidori = this.inExtra(C.chidori) && this.canSpecial(candidate(C.chidori, EXTRA)) &&
      this.board.filter(x => face(x) && level(x) === 4 && attribute(x) === WIND).length >= 2;
    const battle = this.canEnterBattle() && this.board.some(x => face(x) && x.position === ATTACK && this.canAttack(x) && atk(x) > atk(gift));
    const wipe = this.p.opcode === 11 && this.p.choices?.some(x => x.label === L.activate &&
      [C.raigeki, C.storm, C.darkHole].some(id => id === x.card?.code));
    return this.canRecoverWithKama() || alpha || pendulumBoss || chidori || battle || !!wipe;
  }

  private kaijuTributeValue(tribute: Card, gift: Card, followup: boolean) {
    const removal = this.removal(tribute, 'send', false);
    const boss = face(tribute) && (KAIJU_PRIORITY_TARGETS.has(tribute.code) ||
      !disabled(tribute) && (this.negateValue(tribute) >= 95 ||
        (type(tribute) & (RITUAL | FUSION | SYNCHRO | XYZ | LINK)) && removal >= 105));
    const saferBody = atk(tribute) >= atk(gift) + 600 || boss &&
      (atk(gift) < this.state.lp[0] || tribute.position === ATTACK && atk(tribute) >= atk(gift) ||
        this.reflects(tribute) || tribute.code === C.detonator && (tribute.overlays?.length ?? 0) > 0);
    if (!followup && !(boss && saferBody)) return BLOCK;
    if (KAIJU.has(tribute.code) || followup && removal < 42) return BLOCK;
    return 275 + Math.max(0, removal) / 3 + (boss ? 75 : 0) + (followup ? 25 : 0);
  }

  private priorityKaiju(c: Card) {
    if (this.m.rejectedKaiju.has(c.code)) return BLOCK;
    if (this.foes.some(x => face(x) && KAIJU.has(x.code))) {
      return this.board.some(x => face(x) && KAIJU.has(x.code)) ? BLOCK : 177 + atk(c) / 45;
    }
    const value = Math.max(BLOCK, ...this.foes.map(x => this.kaijuTributeValue(x, c, this.kaijuFollowup(c, x))));
    return value > 0 ? value + (3000 - atk(c)) / 18 : BLOCK;
  }

  private canSpecial(c: Card) {
    if (this.m.summonLocked || this.m.yosenjuOnly && !YOSENJU.has(c.code) && c.location !== SZ) return false;
    if (this.m.barrierType !== 0 && type(c) & this.m.barrierType) return false;
    if (c.location !== EXTRA) return true;
    if ((this.m.rank4Only || this.onBoard(C.palm)) && (!(type(c) & XYZ) || rankOf(c) !== 4)) return false;
    if (this.m.xyzOnly && !(type(c) & XYZ)) return false;
    return !this.activeBackrow(C.cross) || !(type(c) & XYZ) ||
      ![...this.board, ...this.backrow].some(x => x.code === c.code && face(x));
  }

  private breakWithUtopia() {
    return this.canEnterBattle() && this.inDeck(C.doubleChance) && this.inExtra(C.utopia) &&
      this.foes.some(c => face(c) && c.position === ATTACK && !this.reflects(c) &&
        this.expectedDamage(10000 - atk(c)) >= this.state.lp[1]);
  }

  private special(c: Card) {
    if (!this.canSpecial(c)) return BLOCK;
    const id = c.code;
    if (c.location === SZ && isScale(c)) return this.pendulumSummon();
    if (this.kaiju && KAIJU.has(id) && c.location === HAND) return this.priorityKaiju(c);
    if (id === C.alpha) {
      const enemy = this.foes.filter(face);
      if (enemy.some(x => this.loaned(x) && this.bounce(x, C.kama1) > 0) && this.canRecoverWithKama()) return 105;
      return this.bestRemoval(enemy, 'return', false) >= 70 || enemy.some(x => KAIJU.has(x.code)) ? 291 :
        this.canEnterBattle() && this.safeBattle(c) ? 213 : 110;
    }
    if (RYZEAL_BODIES.has(id) && c.location !== EXTRA) {
      if (id === C.ice && c.location === HAND) {
        const hasSafeCost = [...this.hand, ...this.board, ...this.backrow].some(x =>
          slot(x) !== slot(c) &&
          (x.location === MZ ? (!isBoss(x) || disabled(x)) && !(type(x) & TOKEN)
            : x.location === SZ ? !(x.code === C.cross && face(x) && !disabled(x)) : true));
        if (!hasSafeCost) return BLOCK;
      }
      const existing = this.levelFours().length;
      if (this.inExtra(C.detonator) && this.ryzealBodies().length === 1 && this.freeMonsters() > 0) return 360;
      if (id === C.sword && this.onBoard(C.duo) && this.materialCount() >= 3 && !this.used(C.duo, 1)) return 333;
      if (id === C.ext && !this.m.searchLocked && this.library.some(x => attribute(x) === 4 && race(x) === 0x1000)) return 262;
      if (id === C.star && (this.ryzealBodies().length > 0 || this.inHand(C.ext) ||
        this.ryzealRevivalTargets().some(x => x.code !== C.star))) return 281;
      if (id === C.sword && this.library.some(x => RYZEAL_ST.has(x.code))) return this.inDeck(C.cross) && !this.backrowHas(C.cross) ? 274 : 249;
      if (id === C.ice && this.board.length === 0 && this.inHand(C.ext)) return 116;
      return existing || this.inHand(C.ice) || id === C.star ? 215 : 125;
    }
    const guard = guardTurnOneExtraSummon(id, this.state.turn);
    if (guard !== undefined) return guard;
    const lethal = this.forecastBattle() >= this.state.lp[1] && this.state.lp[1] > 0;
    if (lethal || this.activeBackrow(C.loseOneTurn) && id !== C.zeus) return BLOCK;
    if (id === C.cowboy && this.expectedDamage(800) >= this.state.lp[1]) return 480;
    if (id === C.utopiaDouble && this.breakWithUtopia()) return 405;
    if (id === C.zeus) {
      return this.state.phase === MP2 && this.board.some(x => zeusBase(x) &&
        zeusGain(this.cards, x, y => this.retain(y) * 0.6) >= 55) ? 273 : BLOCK;
    }
    if (this.secretBackedByScale() && this.state.turn === 1 &&
      this.board.every(c => YOSENJU.has(c.code))) return BLOCK;
    const available = this.board.filter(x => face(x) && !isBoss(x) && !this.willReturn(x)).length;
    const ryzealBodies = this.ryzealBodies().length;
    if (id === C.duo) {
      if (this.onBoard(id)) return BLOCK;
      if (this.crossWithDuo() && (this.m.searchLocked || this.m.drawCost(EXTRA))) return 386;
      if (this.library.filter(x => RYZEAL.has(x.code)).length < 2 || this.m.searchLocked) return BLOCK;
      return 310 + (ryzealBodies < 2 ? 18 : 0);
    }
    if (id === C.detonator) {
      if (this.onBoard(id) || ryzealBodies < 2) return BLOCK;
      const spare = this.board.filter(x => face(x) && level(x) === 4 && !RYZEAL_BODIES.has(x.code)).length;
      return this.onBoard(C.duo) || this.foes.some(x => x.position === ATTACK && atk(x) >= 2400) ? 381 : spare >= 2 ? 306 : 348;
    }
    const pressured = this.foes.length > 0 && this.forecastBattle() < 1000;
    const twoLive = this.foes.filter(x => face(x) && !disabled(x)).length >= 2;
    const damage = this.forecastBattle();
    const battleFirst = this.canEnterBattle() && this.p.choices?.some(x => x.label === L.battle) &&
      this.productiveBattle() && (damage >= 900 || !this.foes.length ||
        this.foes.every(foe => this.availableAttackers().some(c => this.clearsByBattle(c, foe))));
    const closeBattle = this.canEnterBattle() && this.forecastBattle() > 0 && this.forecastBattle() + this.expectedDamage(800) >= this.state.lp[1];
    if (closeBattle) return BLOCK;
    const committed = this.board.some(x => KAMAS.has(x.code) && this.inHand(C.kama1) && !this.onBoard(C.kama1));
    if (committed && this.state.phase === MP1 && this.foes.some(face)) return BLOCK;
    switch (id) {
      case C.chidori: {
        const recover = this.foes.some(x => face(x) && this.loaned(x) && this.bounce(x, id) > 0);
        const value = Math.max(this.chidoriTarget(false), this.chidoriTarget(true));
        return recover || value >= (battleFirst && !this.foes.length ? 95 : 60) ? 271 : BLOCK;
      }
      case C.dweller: {
        const engine = this.foeGrave.some(x => graveInterruptionTargetValue(x, this.frame) >= 80);
        return !battleFirst && !this.onBoard(id) && this.levelFours().length >= 2 &&
          (engine || this.state.turn === 1 && !this.inExtra(C.bagooska)) ? 248 : BLOCK;
      }
      case C.bagooska: {
        const largeBlocker = this.foes.some(x => face(x) && x.position === ATTACK && !disabled(x) &&
          atk(x) >= 2800 && !(type(x) & LINK) && !this.levelFours().some(own => this.safeBattle(own)));
        const exposed = this.state.phase === MP2 && available === 0 &&
          ![...this.hand, ...this.backrow].some(x => MAIN_PHASE_TRAPS.has(x.code));
        if (battleFirst || this.board.some(x => isBoss(x))) return BLOCK;
        return this.state.turn === 1 || pressured && (twoLive || largeBlocker) ? 249 : exposed ? 222 : BLOCK;
      }
      case C.tiger: return !battleFirst && (this.inDeck(C.tenki) && this.freeSpells() > 0 && !this.backrowHas(C.tenki) ||
        this.foes.some(x => race(x) !== BEAST_WARRIOR && this.negateValue(x) >= 60)) ? 235 : BLOCK;
      case C.darkRebellion: return !battleFirst && this.canEnterBattle() && pressured && this.foes.some(x => face(x) && atk(x) >= 2000 &&
        !this.reflects(x) && this.removal(x, 'return') > 0) ? 249 : BLOCK;
      case C.cowboy: return this.state.phase === MP2 && this.state.lp[1] <= this.expectedDamage(1600) ? 181 :
        pressured && this.foes.some(x => !this.reflects(x) && atk(x) < 2800) ? 195 : BLOCK;
      case C.redoer: {
        if (battleFirst || this.onBoard(id)) return BLOCK;
        const stalledDuo = this.ryzeal && this.board.some(x => x.code === C.duo && face(x)) &&
          (this.used(C.duo, 1) || this.used(C.duo, -1) || !this.onBoard(C.duo)) && this.levelFours().length >= 2;
        const openingFallback = this.state.turn === 1 && this.ryzeal && this.m.searchLocked;
        return this.board.some(x => x.code === C.shade) ? 249 : stalledDuo || openingFallback ? 238 : available >= 2 ? 192 : BLOCK;
      }
      case C.tornado: return this.bestRemoval(this.foeBackrow, 'destroy') >= 54 ? 248 : BLOCK;
      case C.firewall: return this.bestRemoval(this.foes.filter(face), 'destroy', false) >= 64 ? 249 : BLOCK;
      case C.exciton: return this.forecastBattle() < this.state.lp[1] && excitonGain(this.state, c, x => this.retain(x) * 0.6) >= 75 ? 257 : BLOCK;
      case C.sharkDrake: return this.inExtra(C.drake) && this.hand.some(x => type(x) & SPELL && this.retain(x) < 110) &&
        this.foes.length > 0 ? 240 : BLOCK;
      case C.drake: return this.onBoard(C.sharkDrake) ? 283 : BLOCK;
      case C.crystalZero: return this.onBoard(C.drake) && (this.state.phase === MP2 || twoLive && !this.safeBattle(candidate(C.drake))) ? 231 : BLOCK;
      case C.utopia: return !battleFirst && available >= 2 && !this.onBoard(id) ? 157 : BLOCK;
      case C.heraldry: {
        const freeBodies = this.levelFours().filter(x => !RYZEAL_BODIES.has(x.code)).length;
        const foeXyz = this.foes.some(x => face(x) && type(x) & XYZ && !disabled(x));
        const ownLoss = this.board.filter(x => face(x) && type(x) & XYZ && !disabled(x))
          .reduce((sum, x) => sum + (isBoss(x) || RYZEAL_XYZ.has(x.code) ? 180 : 45), 0);
        const gain = this.foes.filter(x => face(x) && type(x) & XYZ && !disabled(x))
          .reduce((sum, x) => sum + Math.max(0, this.negateValue(x)), 0);
        if (ownLoss > 0 && gain <= ownLoss + 35) return BLOCK;
        return (available >= 3 || freeBodies >= 3 && (foeXyz || pressured || this.state.turn === 1)) &&
          this.inExtra(C.heraldryCrush) && this.inExtra(C.heraldryRage) ? foeXyz ? 344 : 254 : BLOCK;
      }
      case C.heraldryCrush: return this.inExtra(C.heraldryRage) && (this.onBoard(C.heraldry) ||
        this.levelFours().filter(x => !RYZEAL_BODIES.has(x.code)).length >= 4) ? 305 : BLOCK;
      case C.heraldryRage: return available >= 5 ? 280 : BLOCK;
      case C.giantHand: case C.roach: return !this.board.some(x => isBoss(x) || x.code === id) &&
        !battleFirst && (this.state.turn === 1 || this.state.phase === MP2 || pressured) ? (id === C.giantHand ? 244 : 214) : BLOCK;
      case C.heartland: return this.canEnterBattle() && this.foes.length > 0 && this.expectedDamage(2000) >= this.state.lp[1] ? 372 : BLOCK;
      case C.eclipse: return pressured && this.foes.filter(x => !this.reflects(x) && atk(x) < 2500).length >= 2 ? 243 : BLOCK;
      case C.emerald: {
        const recoverable = this.grave.filter(x => type(x) & 1);
        const fallback = this.ryzeal && (this.state.phase === MP2 || this.forecastBattle() === 0) &&
          this.levelFours().length >= 2 && recoverable.some(x => RYZEAL_BODIES.has(x.code) || RYZEAL_XYZ.has(x.code));
        return !battleFirst && recoverable.length >= 3 && !this.m.drawLocked && (available >= 2 || fallback) ? 224 : BLOCK;
      }
      case C.dugares: return this.canEnterBattle() && available >= 2 &&
        this.dugaresSummonDamage() >= this.state.lp[1] ? 425 : BLOCK;
      case C.phoenix: return this.hand.length > 0 && this.bestRemoval(this.foeBackrow, 'destroy') >= 65 ? 258 : BLOCK;
      case C.unicorn: return this.hand.length > 0 && this.bestRemoval(this.enemies(), 'return') >= 95 ? 254 : BLOCK;
      case C.apollousa: return this.board.filter(x => face(x) && !isBoss(x) && !(type(x) & TOKEN)).length >= 3 &&
        !this.onBoard(id) && (this.state.turn === 1 || this.state.phase === MP2) ? 246 : BLOCK;
      case C.accesscode: return this.board.some(x => type(x) & LINK) &&
        (this.enemies().length > 0 || this.state.lp[1] <= 4300) ? 280 : BLOCK;
      case C.wynn: return this.foeGrave.some(x => attribute(x) === WIND && atk(x) >= 1700) ? 240 : BLOCK;
      case C.ip: return this.inExtra(C.unicorn) && this.hand.length > 0 && this.board.length >= 3 && available >= 1 ? 202 : BLOCK;
      default: return BLOCK;
    }
  }

  private negateValue(c: Card) {
    if (!face(c) || disabled(c) || !publicMonsterTargetable(c, this.frame)) return BLOCK;
    const chain = this.enemyChain();
    const responding = chain?.card === c.code && chain.sequence === c.sequence && chain.location === c.location;
    return (responding ? this.threat(chain) + 115 : 0) + publicNegationTargetValue(c, this.frame);
  }

  private loaned(c: Card) {
    return KAIJU.has(c.code) && (this.m.loanedSlots.has(slot(c)) || this.kaiju && this.m.cursor === 0);
  }

  private bounce(c: Card, source: number) {
    if (c.controller !== 1) return BLOCK;
    const value = this.removal(c, 'return', source !== C.alpha);
    if (value <= 0) return value;
    return Math.max(value, this.loaned(c) ? 265 : 0);
  }

  private alphaCost(c: Card) {
    if (c.code === C.alpha) return 83;
    return this.willReturn(c) ? 165 - atk(c) / 100 : 50 - this.retain(c) / 2;
  }

  private alphaBounce() {
    const targets = this.foes.filter(face);
    if (targets.some(x => this.loaned(x) && this.bounce(x, C.kama1) > 0) && this.canRecoverWithKama()) return BLOCK;
    const cost = scoreOrder(this.board.filter(x => face(x) && race(x) & ALPHA_RACES), x => this.alphaCost(x))[0]?.item;
    if (!cost) return BLOCK;
    const ready = this.availableAttackers();
    const afterCost = ready.filter(x => slot(x) !== slot(cost) && x.code !== C.alpha);
    const battleOffered = this.canEnterBattle() && this.p.choices?.some(x => x.label === L.battle);
    const now = battleOffered ? this.forecastBattle() : 0;
    if (battleOffered && now >= this.state.lp[1]) return BLOCK;
    const best = Math.max(0, ...targets.map(target => {
      const value = this.bounce(target, C.alpha);
      if (value < 72) return 0;
      const clearable = battleOffered && ready.some(x => this.clearsByBattle(x, target));
      const gain = battleOffered ? this.expectedDamage(this.projectBattle(
        afterCost, this.foes.filter(x => slot(x) !== slot(target)),
      )) - now : 0;
      if (battleOffered && (clearable || this.productiveBattle()) && gain <= 0) return 0;
      return KAIJU.has(target.code) || !clearable && (value >= 100 || cost.code !== C.alpha) || gain > 0 ? value : 0;
    }));
    return best > 0 ? 256 + best / 5 : BLOCK;
  }

  private chidoriTarget(faceUp: boolean) {
    return Math.max(0, ...this.enemies().filter(x => face(x) === faceUp).map(x => this.bounce(x, C.chidori)));
  }

  private pendulumBounce(c: Card, source: number, selected: readonly Card[]) {
    const value = this.bounce(c, source);
    if (value <= 0 || !this.canEnterBattle()) return value;
    const targets = [...selected, c];
    const foes = this.foes.filter(x => !targets.some(t => slot(t) === slot(x)));
    const backrow = this.foeBackrow.filter(x => !targets.some(t => slot(t) === slot(x)));
    const supported = this.onBoard(C.hitotsume);
    const attackers = this.availableAttackers().map(x => supported && YOSENJU.has(x.code) ? { ...x, attack: atk(x) + 500 } : x);
    const lethal = this.expectedDamage(this.projectBattle(attackers, foes, backrow)) >= this.state.lp[1];
    return value + (lethal ? 330 : 0);
  }

  private needsRecovery(c: Card) {
    return this.frame.chains.some(e => e.owner === 1 && !e.disabled &&
      (publicEffectClearsBoard(e) || e.targets?.some(t => slot(t) === slot(c))));
  }

  private redoerDetach(c: Card, source: Card | undefined, selected: readonly Card[]) {
    const cardType = type(c) & 7;
    if (selected.some(x => (type(x) & 7) === cardType)) return BLOCK;
    if (cardType & TRAP) return this.bestRemoval(this.enemies().filter(face), 'return', false) > 0 ? 220 : 0;
    if (cardType & SPELL) return this.m.drawLocked ? 0 : 195;
    return source && this.needsRecovery(source) ? 245 : 0;
  }

  private detonatorTarget(c: Card) {
    if (c.controller !== 1) return -500 - this.retain(c);
    const destruction = this.removal(c, 'destroy');
    if (destruction <= 0) return destruction;
    const window = publicRemovalWindowValue(c, this.m.enemyUsed, { ...this.frame, mode: 'destroy', targeted: true });
    const source = this.frame.chains.findLast(x => x.owner === 1 && !x.disabled);
    const activating = source?.card === c.code && source.location === c.location && source.sequence === c.sequence;
    const continuous = c.location === SZ && face(c) && !!(type(c) & (0x20000 | 0x40000 | 0x80000));
    const removalStops = activating && assessPublicEffect(source, this.frame).removalStops;
    return destruction + window + (removalStops || activating && continuous ? 100 : continuous ? 25 : 0);
  }

  private battleTrapCommitted() {
    return this.battlePhase && this.m.battleDefenseSpent ||
      this.m.chain.some(x => x.controller === 0 && BATTLE_TRAPS.has(x.code));
  }

  private trapScore(c: Card) {
    const enemy = this.enemyChain();
    const threat = this.threat(enemy);
    const early = this.state.phase < MP1;
    const danger = enemy && ((this.board.length > 0 && publicEffectClearsBoard(enemy)) ||
      (this.backrow.length >= 2 && publicEffectClearsBackrow(enemy)) ||
      enemy.targets?.some(t => t.controller === 0 && [...this.board, ...this.scales].some(x => slot(x) === slot(t))));
    const recent = this.foes.filter(x => this.m.recentSummons.some(s => s.code === x.code && slot(s) === slot(x)));
    const removalQueued = this.frame.chains.some(x => x.owner === 0 && !x.disabled &&
      [C.torrential, C.bottomless, C.drowning].some(id => id === x.card));
    if (BATTLE_TRAPS.has(c.code) && this.battleTrapCommitted()) return BLOCK;
    switch (c.code) {
      case C.secret:
        return this.secretLive() && enemy && (danger || threat >= (early || this.state.phase === END ? 92 : 56)) ?
          245 + threat / 4 : BLOCK;
      case C.swordGust: {
        const values = this.enemies().filter(face).map(x => this.bounce(x, c.code)).sort((a, b) => b - a);
        const value = (values[0] ?? 0) + (new Set(this.hand.filter(x => YOSENJU.has(x.code)).map(x => x.code)).size > 1 ?
          Math.max(0, values[1] ?? 0) : 0);
        const attackLethal = this.battlePhase && !this.ownTurn && !this.battleTrapCommitted() &&
          atk(this.m.attacker ?? candidate(0)) >= this.state.lp[0];
        return attackLethal || danger && value >= 75 || !removalQueued && value >= (early ? 190 : 89) ? 194 : BLOCK;
      }
      case C.bottomless: {
        const eligible = recent.filter(x => face(x) && atk(x) >= 1500);
        if (removalQueued || !eligible.length) return BLOCK;
        const worth = this.bestRemoval(eligible, 'destroy', false);
        return eligible.length > 1 && worth >= 55 || worth >= (early ? 103 : 73) ? 210 : BLOCK;
      }
      case C.torrential: {
        if (removalQueued || !this.foes.length) return BLOCK;
        const worth = this.wipeWorth(this.foes, 'destroy', c.code, true);
        const imminent = this.foes.filter(x => face(x) && x.position === ATTACK).reduce((sum, x) => sum + atk(x), 0);
        return worth >= (this.ownTurn && this.board.length ? 115 : early ? 112 : 80) ||
          worth >= 58 && !this.ownTurn && imminent >= this.state.lp[0] ? 207 : BLOCK;
      }
      case C.drowning: {
        const attackers = this.foes.filter(x => x.position === ATTACK);
        const worth = this.bestRemoval(attackers, 'return', false);
        const incoming = atk(this.m.attacker ?? candidate(0));
        return !this.ownTurn && this.battlePhase && !removalQueued &&
          (worth >= 83 || attackers.length >= 2 && worth >= 40 || incoming >= this.state.lp[0]) ? 228 : BLOCK;
      }
      case C.strike:
        if (removalQueued && !danger || early && enemy && !danger && threat < 96) return BLOCK;
        return controlTrapScore(c, this.frame, BOSSES, KAMAS, atk(this.m.attacker ?? candidate(0)),
          this.m.pendingSummons.at(-1), this.m.recentSummon) ?? BLOCK;
      default: return BLOCK;
    }
  }

  private activation(c: Card, desc: number): number {
    const id = c.code, index = effectIndex(id, desc);
    if (c.location === SZ && this.m.impermColumns.has(c.sequence)) return BLOCK;
    const enemy = this.enemyChain();
    const threat = this.threat(enemy);
    const phase = this.state.phase;
    if (c.location === MZ && disabled(c)) return BLOCK;
    if (HAND_ONLY.has(id) && !guardHandTrapPhase(id, this.ownTurn, phase, phase === END) &&
      ![C.imperm, C.nibiru, C.crow, C.skullMeister].some(x => x === id)) return BLOCK;
    const standard = standardHandTrapScore(c, this.frame, {
      stopDraw: () => false, protectBoard: this.board.length > 0, priorityFieldTargets: BOSSES,
      preserveLightRoute: false, breakingBoard: this.ownTurn, minimumFieldThreat: 49,
    });
    if (standard !== undefined && ![C.nibiru, C.droll, C.fuwalos].some(x => x === id)) return standard;
    if (id === C.crow) {
      if (!enemy) return BLOCK;
      const targeted = this.foeGrave.some(x => enemy.targets?.some(t => slot(t) === slot(x)) &&
        graveInterruptionTargetValue(x, this.frame) >= 100);
      const engine = publicEffectMovesFromGrave(enemy) || publicEffectSummonsSource(enemy) && enemy.location === GY;
      return targeted || engine && this.foeGrave.some(x => graveInterruptionTargetValue(x, this.frame) >= 85) ? 203 : BLOCK;
    }
    if (id === C.nibiru) return this.m.enemySummons >= 5 || this.foes.length >= 3 ?
      this.wipeWorth(this.foes.filter(face), 'send', id, true) >= 75 ? 194 : BLOCK : BLOCK;
    if (id === C.fuwalos) {
      if (this.m.drawLocked || this.ownTurn || phase > MP1 || this.m.enemySummons >= 4 ||
        this.used(id, 0) || this.used(id, -1)) return BLOCK;
      const pending = enemy && (publicEffectFusionSummons(enemy) || sharedCounterRegistry.effects.some(e =>
        e.card === enemy.card && e.effect === enemy.effect && (!e.locations || e.locations.includes(enemy.location)) &&
        e.tags.some(tag => tag === 'deck_special' || tag === 'extra_special')));
      const rankFour = this.foes.filter(x => face(x) && level(x) === 4 &&
        (publicRankFourMaterial(x) || !disabled(x) && !!(type(x) & 0x20))).length >= 2;
      return pending || rankFour || this.m.enemyDeckSummons > 0 ? 168 : BLOCK;
    }
    if (id === C.droll) return !this.ownTurn && phase !== END && !this.m.searchLocked ? 175 : BLOCK;
    if (id === C.skullMeister) {
      if (enemy?.location !== GY) return BLOCK;
      const revives = publicEffectRevivesFromGrave(enemy) || publicEffectFusionSummons(enemy) || enemy.card === C.eclipse;
      const threatensBoard = publicEffectClearsBoard(enemy) || enemy.targets?.some(t => t.controller === 0 &&
        this.board.some(x => slot(x) === slot(t) && (isBoss(x) || KAMAS.has(x.code))));
      return revives || threatensBoard || threat >= 84 ? 192 : BLOCK;
    }
    if (id === C.retaliatingC) return enemy && !this.ownTurn ? 172 : BLOCK;

    if (KAMAS.has(id)) {
      if (id === C.kama3 && (index === 1 || desc === SUMMON_TRIGGER_CONFIRM && this.battlePhase))
        return !this.m.searchLocked && this.library.some(x => x.code !== id && YOSENJU_CARDS_ON_FIELD.has(x.code)) ? 310 : BLOCK;
      if (desc === SUMMON_TRIGGER_CONFIRM && c.location === MZ) return this.canExtendKama(id) ? 285 : BLOCK;
      if (phase === END) return 290;
      if (index === 0) return this.canExtendKama(id) ? 285 : BLOCK;
      if (id === C.kama1 && index === 1) {
        const value = Math.max(0, ...this.enemies().filter(face).map(x => this.bounce(x, id)));
        const recover = this.foes.some(x => this.loaned(x) && this.bounce(x, id) > 0);
        const interaction = this.foes.some(x => face(x) && this.bounce(x, id) >= 100 && this.negateValue(x) >= 90);
        return this.board.some(x => face(x) && slot(x) !== slot(c) && YOSENJU.has(x.code)) && value > 0 ?
          244 + value / 4 + (recover ? 56 : interaction ? 80 : 0) : BLOCK;
      }
      return BLOCK;
    }

    if (c.location === HAND && printedScale(c)) return this.scalePlacement(c);
    switch (id) {
      case C.izna:
        if (phase === END) return 300;
        if (c.location === HAND) {
          const namesInHand = new Set(this.hand.filter(x => KAMAS.has(x.code)).map(x => x.code));
          const risk = this.foeBackrow.some(x => !face(x)) || this.foes.some(x => this.negateValue(x) >= 85);
          return !this.m.iznaProtected && risk && namesInHand.size >= 2 ? 316 : BLOCK;
        }
        return !this.m.drawLocked && this.board.some(x => x.code !== id && YOSENJU.has(x.code)) ? 273 : BLOCK;
      case C.shiburo: return phase === END ? 300 : !this.m.searchLocked && this.library.some(x => printedScale(x)) ? 202 : BLOCK;
      case C.leftPillar: return c.location === MZ || desc === DESTROY_REPLACEMENT ? 205 : BLOCK;
      case C.rightPillar: return c.location === SZ ? this.scaleBoost(c) : 213;
      case C.hitotsume:
        if (phase === END || index === 3) return 302;
        if (c.location === SZ) return this.scaleBoost(c);
        return this.bestRemoval(this.enemies(), 'return') > 0 ? 299 : BLOCK;
      case C.daibakaze:
        if (phase === END || c.location === SZ && this.battlePhase) return 302;
        return this.bestRemoval(this.enemies(), 'return') > 0 ? 300 : BLOCK;
      case C.oroshi: return !this.board.length && this.pendulum && this.oroshiMode() >= 0 ? 294 : BLOCK;
      case C.tenki: return !this.m.searchLocked && this.library.some(x => race(x) === BEAST_WARRIOR && level(x) <= 4) ? 322 : BLOCK;
      case C.secret: case C.swordGust: case C.bottomless: case C.torrential: case C.drowning: case C.strike:
        return this.trapScore(c);
      case C.ext: return !this.m.searchLocked ? 288 : BLOCK;
      case C.sword: return this.freeSpells() > 0 && this.library.some(x => RYZEAL_ST.has(x.code)) ? 312 : BLOCK;
      case C.ice: return this.freeMonsters() > 0 && (!this.m.drawCost(DECK) ||
        !this.onBoard(C.detonator) && !this.onBoard(C.duo) && this.ryzealBodies().length === 1 &&
        this.m.taxedSummons < 2 && this.inExtra(C.detonator)) ? 286 : BLOCK;
      case C.star: return this.ownTurn && !this.m.summonLocked && !this.m.yosenjuOnly &&
        (!this.m.drawCost(GY) || !this.onBoard(C.detonator) && !this.onBoard(C.duo) && this.m.taxedSummons < 2) &&
        this.grave.some(x => RYZEAL_BODIES.has(x.code) && x.code !== id && level(x) === 4) ? 315 : BLOCK;
      case C.palm: return this.battlePhase ? 233 : BLOCK;
      case C.sakitama: return phase === END || c.location === GY ? 240 : this.freeMonsters() > 0 ? 219 : BLOCK;
      case C.ascension: return index !== 1 && !this.m.searchLocked && this.inDeck(C.tachyon) &&
        this.extra.some(x => this.tachyonTargets(x.code).length > 0) ? 292 : BLOCK;
      case C.tachyon: return this.m.searchLocked || !this.extra.some(x => this.tachyonTargets(x.code).length > 0) ? BLOCK :
        this.inHand(C.ext) && this.inHand(C.ice) ? 173 : 247;
      case C.duo:
        if (index === 0 || desc === SUMMON_TRIGGER_CONFIRM)
          return this.grave.some(x => RYZEAL_BODIES.has(x.code) || RYZEAL_XYZ.has(x.code)) ? 308 : BLOCK;
        return index === 1 && !this.m.searchLocked && this.materialCount() >= 2 &&
          new Set(this.library.filter(x => RYZEAL.has(x.code)).map(x => x.code)).size >= 2 ?
          this.inHand(C.sword) && !this.m.ryzealSpecials.has(C.sword) && this.ryzealBodies().length === 1 &&
            this.inExtra(C.detonator) ? 265 : 323 : BLOCK;
      case C.detonator:
        if (index === 0 || desc === SUMMON_TRIGGER_CONFIRM) return this.grave.some(x => type(x) & 1) ? 310 : BLOCK;
        if (desc === DESTROY_REPLACEMENT) return 260;
        if (!enemy) return BLOCK;
        {
          const materials = c.overlays?.length ?? 0;
          const committedBoss = materials >= 3 && this.foes.some(x => face(x) && atk(x) >= 2300 &&
            x.code === enemy.card && x.location === enemy.location && x.sequence === enemy.sequence);
          const threshold = materials <= 1 && this.activeBackrow(C.cross) ? 185 : committedBoss || threat >= 72 ? 75 : 125;
          return Math.max(0, ...this.enemies().map(x => this.detonatorTarget(x))) >= threshold ? 218 + threat / 5 : BLOCK;
        }
      case C.cross:
        if (index === 1) return !this.m.drawLocked && (!this.inHand(C.plugin) ||
          this.grave.filter(x => RYZEAL.has(x.code) && !RYZEAL_XYZ.has(x.code)).length >= 2) ? 236 : BLOCK;
        if (this.activeBackrow(id) || !this.board.some(x => face(x) && RYZEAL_XYZ.has(x.code))) return BLOCK;
        return this.foes.some(x => this.negateValue(x) >= 85) &&
          this.board.some(x => RYZEAL_XYZ.has(x.code) && (x.overlays?.length ?? 0) > 0) ? 369 : 267;
      case C.plugin:
        if (this.m.summonLocked || this.m.yosenjuOnly || this.freeMonsters() < 1) return BLOCK;
        if (this.ownTurn && this.m.drawCost(GY) && (this.onBoard(C.detonator) ||
            this.onBoard(C.duo) && this.activeBackrow(C.cross) || this.m.taxedSummons >= 2)) return BLOCK;
        if (!this.ownTurn) return this.board.some(x => face(x) && RYZEAL_XYZ.has(x.code)) ? 143 : 212;
        if (this.canEnterBattle() && this.forecastBattle() >= this.state.lp[1]) return BLOCK;
        if (this.inExtra(C.detonator) && this.canSpecial(candidate(C.detonator, EXTRA)) &&
          this.ryzealBodies().length === 1 && this.ryzealRevivalTargets(true).length) return 321;
        if (this.canEnterBattle() && this.productiveBattle() && this.forecastBattle() >= 1500) return BLOCK;
        return (phase === MP2 || !this.board.some(x => YOSENJU.has(x.code) && atk(x) >= 1500) ||
          this.forecastBattle() < 1500) && this.forecastBattle() < this.state.lp[1] ? 226 : BLOCK;
      case C.hole:
        return index === 1 ? this.board.some(x => level(x) === 4 && RYZEAL_BODIES.has(x.code)) ? 210 : BLOCK :
          this.bestRemoval(this.enemies().filter(face), 'destroy') >= 65 ? 201 : BLOCK;
      case C.shade: return !this.m.summonLocked && !this.m.yosenjuOnly && this.ownTurn &&
        (this.levelFours().length > 0 || this.shadeHasStarter()) ? this.shadeFreesRyzealMaterial() ? 356 : 318 : BLOCK;
      case C.alpha: return this.alphaBounce();
      case C.gameciel: return enemy && threat >= 40 ? 239 : BLOCK;
      case C.gadarla: return !this.ownTurn && this.battlePhase && this.foes.length || this.ownTurn && this.forecastBattle() < 1000 ? 164 : BLOCK;
      case C.dogoran: return this.foes.length >= 2 && this.forecastBattle() < this.state.lp[1] ? 232 : BLOCK;
      case C.sleep:
        if (c.location === GY) return !this.m.searchLocked && this.library.some(x => KAIJU.has(x.code)) ? 277 : BLOCK;
        return this.wipeWorth(this.foes, 'destroy', id, true) >= 72 && !this.m.summonLocked && !this.m.yosenjuOnly ? 341 : BLOCK;
      case C.raigeki: return this.bestRemoval(this.foes, 'destroy', false) > 0 ? 305 + this.foes.length * 8 : BLOCK;
      case C.darkHole: return this.wipeWorth(this.foes, 'destroy', id, true) >= 55 ? 296 : BLOCK;
      case C.harpie: return this.bestRemoval(this.foeBackrow, 'destroy', false) > 0 ? 330 : BLOCK;
      case C.storm: return this.bestRemoval([...this.foes.filter(x => x.position === ATTACK), ...this.foeBackrow], 'destroy', false) > 0 ? 335 : BLOCK;
      case C.slayer: return this.foes.some(x => type(x) & (FUSION | SYNCHRO | XYZ | PENDULUM | LINK)) ? 327 : BLOCK;
      case C.cyclone: return this.state.lp[0] > 1000 && this.bestRemoval(this.foeBackrow, 'banish') >= 60 ? 263 : BLOCK;
      case C.twinTwi: return this.foeBackrow.length >= 2 || this.bestRemoval(this.foeBackrow, 'destroy') >= 85 ? 267 : BLOCK;
      case C.evenly: return !this.battleTrapCommitted() &&
        this.enemies().length > this.board.length + this.backrow.length + Number(c.location === HAND) ? 289 : BLOCK;
      case C.extravagance: return !this.m.drawLocked && this.extra.length >= 3 ? 355 : BLOCK;
      case C.prosperity: return !this.m.drawLocked && this.extra.length >= 3 &&
        (this.state.turn === 1 || this.forecastBattle() < this.state.lp[1] && this.hand.filter(x => KAMAS.has(x.code)).length < 2) ? 280 : BLOCK;
      case C.duality: return !this.m.searchLocked && !this.ryzeal && !this.hand.some(x => KAIJU.has(x.code)) &&
        !(this.pendulum && (this.scales.length || this.hand.some(x => printedScale(x)))) &&
        (new Set(this.hand.filter(x => KAMAS.has(x.code)).map(x => x.code)).size < 2 ||
          this.state.turn === 1 && this.inHand(C.loseOneTurn) &&
          [...this.hand, ...this.backrow].some(x => x.code !== C.loseOneTurn && MAIN_PHASE_TRAPS.has(x.code))) ? 265 : BLOCK;
      case C.demise: return !this.m.drawLocked && this.hand.length <= 2 && !this.board.some(x => this.willReturn(x)) &&
        (phase === MP2 || this.state.turn === 1) ? 92 : BLOCK;
      case C.upstart: return !this.m.drawLocked && !this.m.searchLocked &&
        (this.state.turn === 1 || this.forecastBattle() < this.state.lp[1]) ? 275 : BLOCK;
      case C.tradeIn: return !this.m.drawLocked && this.hand.some(x => level(x) === 8 &&
        (!KAIJU.has(x.code) || this.hand.filter(y => KAIJU.has(y.code)).length > 1 || this.foes.length === 0)) ? 254 : BLOCK;
      case C.handDestruction: return !this.m.drawLocked && !this.inHand(C.extravagance) &&
        !(this.ownTurn && phase === DRAW) &&
        this.hand.filter(x => (c.location !== HAND || slot(x) !== slot(c)) && this.handDestructionCost(x) > 0).length >= 2 ? 163 : BLOCK;
      case C.fissure: case C.macro: return !this.ryzeal && !this.activeBackrow(C.fissure) && !this.activeBackrow(C.macro) &&
        (!this.ownTurn || this.state.turn === 1 || phase === MP2 || this.foes.length > 0) ? 158 : BLOCK;
      case C.loseOneTurn: return !this.activeBackrow(id) && (!this.ownTurn || this.state.turn === 1 && !this.board.length) ? 200 : BLOCK;
      case C.barrier: return enemy?.owner === 1 && threat >= 75 || !this.ownTurn &&
        this.foes.some(x => face(x) && (type(x) & (RITUAL | FUSION | SYNCHRO | XYZ | PENDULUM))) ? 167 : BLOCK;
      case C.dimensionalWall: return !this.battleTrapCommitted() && !this.ownTurn && this.battlePhase &&
        this.m.attacker ? this.dimensionWall() : BLOCK;
      default: return this.extraEffect(c, index, desc);
    }
  }

  private extraEffect(c: Card, index: number, desc: number): number {
    const id = c.code;
    const enemy = this.enemyChain();
    const threat = this.threat(enemy);
    switch (id) {
      case C.cowboy: {
        if (c.position === DEFENSE) return this.expectedDamage(800) >= this.state.lp[1] ? 500 : 211;
        const boosted = { ...c, attack: atk(c) + 1500 };
        return this.canEnterBattle() && this.foes.some(x => !this.reflects(x) && atk(x) >= atk(c) &&
          this.battleValue(boosted, x) > 0) ? 265 : BLOCK;
      }
      case C.chidori: {
        const summon = index === 0 || desc === SUMMON_TRIGGER_CONFIRM;
        return this.chidoriTarget(!summon) > 0 ? summon ? 302 : 354 : BLOCK;
      }
      case C.redoer:
        if (index === 0 || this.state.phase === END && c.location === BANISHED) return 217;
        return this.needsRecovery(c) || c.overlays?.some(code => {
          return this.redoerDetach(candidate(code, OVERLAY), c, []) > 0;
        }) ? 189 : BLOCK;
      case C.dweller:
        // Prevent future Graveyard activations before the starter resolves.
        return !this.ownTurn && (this.state.phase <= MP1 || this.state.phase === MP2) &&
          (c.overlays?.length ?? 1) > 0 && !disabled(c) && (!enemy || enemy.location !== GY) ? 239 : BLOCK;
      case C.bagooska: return this.state.phase === 0x02 ? 225 : BLOCK;
      case C.zeus:
        if (zeusReload(desc)) return 184;
        return zeusWipe(c, this.frame.chains, this.forecastBattle() < this.state.lp[1] &&
          zeusGain(this.cards, c, x => this.retain(x) * 0.6) >= (this.ownTurn ? 55 : threat >= 90 ? 20 : 80)) ? 263 : BLOCK;
      case C.accesscode: return index === 0 || this.bestRemoval(this.enemies(), 'destroy', false) > 0 ? 314 : BLOCK;
      case C.darkRebellion:
        return this.canEnterBattle() && this.foes.some(x => face(x) && atk(x) >= 1000 && !this.reflects(x)) ? 289 : BLOCK;
      case C.roach: return this.m.pendingSummons.some(x => x.controller === 1) || !this.ownTurn ? 200 : BLOCK;
      case C.giantHand: case C.apollousa:
        return enemy && threat >= 48 ? 220 + threat / 5 : BLOCK;
      case C.heraldryRage: {
        const value = Math.max(0, ...this.foes.map(x => this.renameValue(x, enemy)));
        return (c.overlays?.length ?? 1) > 0 && value >= (this.ownTurn || enemy ? 80 : 115) ? 219 + value / 5 : BLOCK;
      }
      case C.heraldryCrush: return this.inExtra(C.heraldryRage) && (enemy || !this.ownTurn && this.battlePhase) ? 244 : BLOCK;
      case C.heraldry: return index === 0 || this.foes.some(x => face(x) && type(x) & XYZ) ? 190 : BLOCK;
      case C.exciton: return this.forecastBattle() < this.state.lp[1] && excitonGain(this.state, c, x => this.retain(x) * 0.6) >= 70 ? 259 : BLOCK;
      case C.heartland: return this.canEnterBattle() && this.foes.length > 0 &&
        (this.expectedDamage(atk(c)) >= this.state.lp[1] || this.forecastBattle() < this.expectedDamage(atk(c))) ? 286 : BLOCK;
      case C.emerald: return !this.m.drawLocked && this.grave.filter(x => type(x) & 1).length >= 3 ? 194 : BLOCK;
      case C.dugares: return this.dugaresLethal() ||
        !this.m.drawLocked && this.hand.length <= 1 ? 231 : BLOCK;
      case C.eclipse: return index === 1 || this.canEnterBattle() && this.foes.filter(x => this.battleValue(c, x) > 0).length >= 2 ? 214 : BLOCK;
      case C.firewall:
        return desc === DESTROY_REPLACEMENT || (index === 0 ? this.bestRemoval(this.foes.filter(face), 'destroy', false) > 0 :
          this.grave.some(x => type(x) & LINK)) ? 220 : BLOCK;
      case C.tornado: return this.bestRemoval(this.foeBackrow, 'destroy') >= 50 ? 213 : BLOCK;
      case C.tiger: return (index === 0 || desc === SUMMON_TRIGGER_CONFIRM) && this.inDeck(C.tenki) && this.freeSpells() > 0 ||
        index === 1 && this.foes.some(x => this.negateValue(x) >= 60 && race(x) !== BEAST_WARRIOR) ? 239 : BLOCK;
      case C.utopiaDouble: return this.canEnterBattle() && this.inDeck(C.doubleChance) && this.foes.some(x => face(x) &&
        x.position === ATTACK && !this.reflects(x) && (this.expectedDamage(10000 - atk(x)) >= this.state.lp[1] ||
          atk(x) >= 2500)) ? 378 : BLOCK;
      case C.utopia: {
        if (index === 1) return 250;
        const attacker = this.m.attacker;
        if (!attacker) return BLOCK;
        if (attacker.controller === 0) return attacker.code === C.utopia &&
          (this.inHand(C.doubleChance) || this.backrowHas(C.doubleChance)) && !this.m.doubleBoost &&
          this.m.attackTarget && !this.reflects(this.m.attackTarget) &&
          (this.expectedDamage(atk(attacker) * 2 - atk(this.m.attackTarget)) >= this.state.lp[1] ||
            atk(this.m.attackTarget) >= atk(attacker)) ? 366 : BLOCK;
        return !this.m.attackTarget || this.m.attackTarget && this.battleValue(attacker, this.m.attackTarget) > 0 ? 200 : BLOCK;
      }
      case C.doubleChance: return this.m.attacker?.controller === 0 &&
        (this.m.attackTarget ? !this.reflects(this.m.attackTarget) : this.foes.length === 0) ? 376 : BLOCK;
      case C.sharkDrake: return this.ownTurn && this.battlePhase ? 214 : BLOCK;
      case C.drake: case C.crystalZero:
        return desc === DESTROY_REPLACEMENT || this.foes.some(x => face(x) && this.negateValue(x) >= 55) ? 245 : BLOCK;
      case C.wynn: return index === 1 && !this.m.searchLocked ||
        index === 0 && this.foeGrave.some(x => attribute(x) === WIND) ? 218 : BLOCK;
      case C.ip: return !this.ownTurn && this.inExtra(C.unicorn) && this.hand.length > 0 &&
        this.bestRemoval(this.enemies(), 'return') >= 75 && this.board.some(x => x.code !== id && !isBoss(x)) ? 218 : BLOCK;
      case C.phoenix: return this.bestRemoval(this.foeBackrow, 'destroy') > 0 ? 213 : BLOCK;
      case C.unicorn: return this.bestRemoval(this.enemies(), 'return') > 0 ? 213 : BLOCK;
      case C.aggregator: return index !== 2 || this.foes.some(x => this.negateValue(x) > 0) || this.foeBackrow.some(face) ? 267 : BLOCK;
      case C.malong: return this.bestRemoval(this.enemies().filter(face), 'return') > 0 ? 260 : BLOCK;
      case C.skullKnight: return this.bestRemoval(this.foes, 'destroy') > 0 ? 267 : BLOCK;
      case C.garura: return !this.m.drawLocked && !this.m.searchLocked ? 206 : BLOCK;
      case C.enigmastar: return this.hand.length > 0 && (this.foes.some(face) || this.grave.length > 0) ? 229 : BLOCK;
      default: return BLOCK;
    }
  }

  private command() {
    const p = this.p;
    const options = p.choices ?? [];
    const expected = p.opcode === 10 ? new Set<string>([L.activate, L.attack, L.main2, L.end]) :
      p.opcode === 16 ? new Set<string>([L.chain, L.pass]) :
      new Set<string>([L.normal, L.special, L.repos, L.setMonster, L.setSpell, L.activate, L.battle, L.end, L.shuffle]);
    if (options.some(c => !expected.has(c.label) || !Number.isInteger(c.value) ||
      ([L.activate, L.chain, L.normal, L.special, L.repos, L.setMonster, L.setSpell, L.attack] as readonly string[]).includes(c.label) && !c.card))
      this.fail('malformed native command or missing card');
    const order = scoreOrder(options, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 2;
        case L.shuffle: return BLOCK;
        case L.activate: case L.chain: return this.activation(c!, choiceDescription(o));
        case L.normal: return this.normalScore(c!);
        case L.special: return this.special(c!) - this.taxSpecial(c!);
        case L.attack: return this.attackScore(c!);
        case L.battle: {
          const canHit = this.productiveBattle();
          const evenly = this.inHand(C.evenly) && this.enemies().length > this.board.length + this.backrow.length + 1;
          const salvage = this.state.turn > 1 && this.state.lp[1] <= this.expectedDamage(800) && this.inExtra(C.cowboy) &&
            this.board.filter(x => level(x) === 4 && face(x)).length >= 2;
          const lethal = this.forecastBattle() >= this.state.lp[1] && this.state.lp[1] > 0;
          return lethal ? 440 : canHit ? 170 : evenly || salvage ? 89 : BLOCK;
        }
        case L.repos:
          if (c!.code === C.bagooska && c!.position === ATTACK) return 290;
          if (c!.code === C.cowboy && c!.position === ATTACK && this.state.lp[1] <= this.expectedDamage(800)) return 355;
          return c!.position === DEFENSE && c!.code !== C.bagooska && this.canEnterBattle() && this.safeBattle(c!) ? 234 : BLOCK;
        case L.setSpell: {
          if (this.freeSpells() <= 0 || c!.code === C.evenly && this.board.every(x => this.willReturn(x)) && !this.backrow.length ||
            c!.code === C.secret && (this.backrowHas(C.secret) || !this.secretLive(true))) return BLOCK;
          if (c!.code === C.doubleChance && this.inExtra(C.utopiaDouble) && !this.onBoard(C.utopia)) return BLOCK;
          if (!(type(c!) & (TRAP | 0x10000))) return BLOCK;
          if (this.pendulum && this.freeSpells() <= 2 - this.scales.length && this.hand.some(x => this.scalePlacement(x) > 0)) return BLOCK;
          if (this.backrowHas(c!.code) && this.freeSpells() < 3) return BLOCK;
          if (c!.code === C.shade) {
            const live = !this.m.summonLocked && !this.m.yosenjuOnly && this.freeMonsters() > 0 &&
              !this.grave.some(x => !!(type(x) & TRAP)) && (this.levelFours().length > 0 || this.shadeHasStarter());
            return live ? this.shadeFreesRyzealMaterial() ? 355 : 317 : 101;
          }
          return 52;
        }
        case L.setMonster: return !this.board.length && this.foes.length > 0 && def(c!) >= 2000 &&
          [C.leftPillar, C.rightPillar].some(code => code === c!.code) && this.scalePlacement(c!) <= 0 ? 40 : BLOCK;
        default: return BLOCK;
      }
    });
    let best = order.find(x => x.item.card?.forced) ?? order[0];
    if (!best) this.fail('empty native command prompt');
    let reason = best.item.label;
    if (p.forced && !options.some(o => o.card?.forced)) this.fail('forced chain without a forced candidate');
    if (best.score < 0 && !best.item.card?.forced) {
      const requiredBattle = order.find(x => x.item.label === L.battle);
      if (requiredBattle) {
        best = requiredBattle;
        reason = 'Required native battle phase';
      } else {
        const required = scoreOrder(order.filter(x => x.item.label === L.attack && x.item.card),
          x => -Math.min(...this.battleTargets().map(c => this.battleLoss(this.detail(x.item.card!), c))))[0];
        if (!required) this.fail('no scored command or legal pass');
        best = required.item;
        reason = 'Required native attack · minimize loss';
      }
    }
    const choice = best.item;
    const card = choice.card ? this.detail(choice.card) : undefined;
    if (card) {
      const kind = choice.label === L.attack ? 'attack' : choice.label === L.normal ? 'normal' :
        choice.label === L.special ? 'special' : choice.label === L.setSpell || choice.label === L.setMonster ? 'set' : 'activate';
      this.m.intent = { kind, card, desc: choiceDescription(choice) };
      if (kind === 'special' && KAIJU.has(card.code)) {
        this.m.kaijuTargets = new Map(this.foes.map(x => [slot(x), this.kaijuTributeValue(x, card, this.kaijuFollowup(card, x))]));
      }
      if (kind === 'attack') {
        this.m.attacker = card;
        this.m.attackTarget = undefined;
      }
    } else if (p.opcode !== 16) this.m.intent = undefined;
    return this.emit({ value: choice.value }, reason + (card ? ' ' + nameOf(card.code) : ''), card?.code);
  }

  private source() {
    const entry = this.m.chain.find(c => c.chainIndex === this.m.solving);
    const explicit = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? this.m.intent?.desc ?? 0;
    if (entry) return { code: entry.code, desc: entry.desc, controller: entry.controller };
    if (explicit) return { code: explicit, desc, controller: this.p.card?.controller ?? 0 };
    if (this.m.intent && this.m.intent.kind !== 'attack') return { code: this.m.intent.card.code, desc, controller: 0 };
    return { code: names.has(desc >>> 4) ? desc >>> 4 : 0, desc, controller: 0 };
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', C.zeus);
    const p = this.p;
    const source = this.source();
    const desc = p.description ?? source.desc;
    const code = resolvePromptCardCode(p) || (names.has(desc >>> 4) ? desc >>> 4 : source.code);
    const attacker = this.m.attacker;
    let yes: boolean | undefined;
    if (desc === BATTLE_REPLAY || desc === DIRECT_ATTACK_CONFIRM) {
      if (!attacker && !p.card) this.fail('battle confirmation without attacker');
      const current = this.detail(p.card ?? attacker!);
      if (desc === BATTLE_REPLAY) yes = this.safeBattle({ ...current, direct: undefined });
      else {
        const targets = this.battleTargets().filter(x => this.battleValue(current, x) > 0);
        const direct = this.directDamage(current, this.foes);
        const directLine = this.projectedAfterAttack(current);
        const attackLine = Math.max(0, ...targets.map(x => this.projectedAfterAttack(current, x)));
        const cowboy = this.inExtra(C.cowboy) && this.board.filter(x => face(x) && level(x) === 4).length >= 2 &&
          this.canSpecial(candidate(C.cowboy, EXTRA)) ? this.expectedDamage(800) : 0;
        const search = current.code === C.kama2 && this.onBoard(C.kama3) && !this.used(C.kama3, 1) && !this.m.searchLocked;
        yes = direct > 0 && (directLine >= this.state.lp[1] ||
          attackLine < this.state.lp[1] && (directLine + cowboy >= this.state.lp[1] ||
            current.code === C.kama2 && (directLine >= attackLine || search && !targets.some(x => this.battleDamage(current, x) > 0)) ||
            !targets.some(x => this.battleValue(current, x) >= 65)));
      }
      return this.boolean(yes, desc === BATTLE_REPLAY ? 'Battle replay' : 'Direct attack', current.code);
    }
    const card = p.card ? this.detail(p.card) : this.cards.find(c => c.controller === 0 && c.code === code) ??
      (this.m.intent?.card.code === code ? this.m.intent.card : candidate(code));
    if (p.opcode === 12 && !resolvePromptCardCode(p)) this.fail('missing native effect card');
    if (source.controller === 1 && !p.card) this.fail(`unrecognized opponent confirmation ${desc}`);
    yes = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies().length > 0, foeGyLength: this.foeGrave.length,
    });
    if (code === C.cross && desc === effectId(C.cross, 3)) {
      const resolving = this.frame.chains.find(c => c.key === String(this.m.solving));
      yes = resolving?.owner === 1 && !resolving.disabled && this.threat(resolving) >= 45;
    } else if (p.opcode === 13 && code === C.heraldryCrush && desc === effectId(C.heraldryCrush, 0)) {
      yes = (this.m.intent?.kind === 'special' && this.m.intent.card.code === C.heraldryCrush || this.ownTurn && !this.m.solving) &&
        this.board.some(x => x.code === C.heraldry && face(x));
    } else if (code === C.tenki && desc === effectId(C.tenki, 0) && p.opcode === 13) {
      yes = !this.m.searchLocked && this.library.some(x => level(x) <= 4 && race(x) === BEAST_WARRIOR);
    } else if (code === C.loseOneTurn && desc === effectId(C.loseOneTurn, 0)) {
      yes = this.foes.some(x => x.position === ATTACK) && !this.ownTurn;
    } else if (code === C.hole && desc === effectId(C.hole, 2) || code === C.plugin && desc === effectId(C.plugin, 1)) {
      yes = this.board.some(x => rankOf(x) === 4);
    } else if ([C.phoenix, C.unicorn].some(x => x === code) && desc === effectId(code, 1)) {
      yes = !this.m.drawLocked && !this.m.searchLocked;
    } else if (desc === DESTROY_REPLACEMENT && [C.detonator, C.leftPillar, C.firewall, C.crystalZero].some(x => x === code)) {
      yes = true;
    } else if (yes === undefined && (names.has(code) || HAND_ONLY.has(code)) &&
      (p.opcode === 12 || effectIndex(code, desc) >= 0)) yes = this.activation(card, desc) > 0;
    if (yes === undefined) this.fail(`unrecognized yes/no for ${nameOf(code)} description ${desc}`);
    if (yes && p.opcode === 12 && !this.m.solving) this.m.intent = { kind: 'activate', card, desc };
    return this.boolean(yes, `Optional effect ${nameOf(code)} · description ${desc}`, code);
  }

  private boolean(yes: boolean, reason: string, code: number) {
    const value = Number(yes);
    if (this.p.choices?.length && !this.p.choices.some(c => c.value === value)) this.fail('missing native yes/no response');
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${reason}`, code);
  }

  private option() {
    const source = this.source().code;
    const options = (this.p.choices ?? []).map(choice => {
      const raw = choice.descriptionId ?? (/^\d+$/.test(choice.label) ? Number(choice.label) : NaN);
      if (!Number.isInteger(raw) || raw < 0 || raw > 0xffffffff) this.fail('missing native option description');
      const desc = artworkDescription(raw);
      return { choice, desc, code: desc >>> 4, index: desc & 15 };
    });
    if (!options.length) this.fail('empty native option prompt');
    const described = new Set(options.map(o => o.code).filter(code => names.has(code)));
    if (described.size > 1 && options.every(o => names.has(o.code))) {
      const order = scoreOrder(options, o => this.activation(this.cards.find(c => c.controller === 0 && c.code === o.code) ?? candidate(o.code), o.desc));
      return this.emit({ value: order[0].item.choice.value }, `Order simultaneous effect ${nameOf(order[0].item.code)}`, order[0].item.code);
    }
    const id = described.size === 1 ? [...described][0] : source;
    const modes = (valid: readonly number[]) => options.every(x => x.code === id && valid.includes(x.index));
    let preference: number[] | undefined;
    const modePreference = (...order: number[]) => order.map(i => effectId(id, i));
    if (id === C.storm && modes([0, 1])) {
      const monsters = this.foes.filter(c => c.position === ATTACK);
      const total = (cards: Card[]) => cards.reduce((sum, c) => sum + Math.max(0, this.removal(c, 'destroy', false)), 0);
      preference = total(this.foeBackrow) > total(monsters) ? modePreference(1, 0) : modePreference(0, 1);
    }
    if (id === C.oroshi && modes([0, 1])) {
      preference = this.oroshiMode() === 1 ? modePreference(1, 0) : modePreference(0, 1);
    }
    if (id === C.ascension && options.every(o => o.desc === 1190 || o.desc === effectId(id, 2)))
      preference = this.m.searchLocked ? [effectId(id, 2), 1190] : [1190, effectId(id, 2)];
    if (id === C.extravagance && modes([0, 1]))
      preference = this.extra.length >= (this.pendulum ? 12 : 9) ? modePreference(1, 0) : modePreference(0, 1);
    if (id === C.prosperity && modes([0, 1]))
      preference = this.extra.length >= 12 && !this.inHand(C.tenki) && !this.hand.some(c => KAMAS.has(c.code)) ?
        modePreference(1, 0) : modePreference(0, 1);
    if (id === C.emerald && modes([1, 2])) preference = this.m.drawLocked ? modePreference(2, 1) : modePreference(1, 2);
    if (id === C.dugares && modes([0, 1, 2]))
      preference = this.dugaresLethal() ? modePreference(2, 0, 1) :
        this.m.drawLocked ? modePreference(1, 0, 2) : modePreference(0, 1, 2);
    if (id === C.barrier) {
      const types = new Map<number, number>([[1057, RITUAL], [1056, FUSION], [1063, SYNCHRO], [1073, XYZ], [1074, PENDULUM]]);
      if (options.every(o => types.has(o.desc))) {
        const enemy = this.enemyChain();
        const active = enemy && this.foes.find(c => c.code === enemy.card && c.sequence === enemy.sequence && enemy.location === MZ);
        const best = scoreOrder(options, o => {
          const flag = types.get(o.desc)!;
          return this.foes.filter(c => face(c) && type(c) & flag).length * 30 +
            (enemy && this.barrierSummonType(enemy, active) === flag ? 300 : active && type(active) & flag ? 80 : 0) + (flag === XYZ ? 12 : flag === FUSION ? 10 : 0) -
            this.board.filter(c => face(c) && type(c) & flag).length * 40;
        })[0].item;
        this.m.pendingBarrierType = types.get(best.desc)!;
        preference = [best.desc];
      }
    }
    const pick = preference?.map(desc => options.find(x => x.desc === desc)).find(x => x !== undefined);
    if (!pick) this.fail(`unrecognized option for ${nameOf(id)} [${options.map(x => x.desc).join(', ')}]`);
    return this.emit({ value: pick.choice.value }, `Choose ${nameOf(id)} mode ${pick.desc}`, id);
  }

  private barrierSummonType(enemy: PublicEffect, active?: Card) {
    if (publicEffectFusionSummons(enemy) || enemy.card === 44362883 && enemy.location === SZ) return FUSION;
    // Halqifibrax, Accel Stardust, Accel Synchron and Shooting Riser.
    if (enemy.card === 50588353 && enemy.effect === 1 || enemy.card === 30983281 && enemy.effect === 1 ||
        enemy.location === MZ && (enemy.card === 37675907 && enemy.effect === 1 ||
          enemy.card === 68431965 && enemy.effect === 1 || enemy.card === 50091196 && enemy.effect === 1 ||
          [91810826, 65326118].includes(enemy.card) && enemy.effect === 2)) return SYNCHRO;
    if ([3298689, 23581825, 38044854, 41201386, 43476205, 58988903, 86196216, 88504133, 67517351, 57734012]
      .includes(enemy.card) && enemy.location === SZ ||
      enemy.card === C.hole && enemy.location === GY ||
      [37343995, 43863925, 5352328, 16474916, 79858629, 59242457].includes(enemy.card) && enemy.effect === 1)
      return XYZ;
    if ([22398665, 46052429, 21082832, 14735698, 51124303].includes(enemy.card) && enemy.location === SZ)
      return RITUAL;
    return active ? type(active) & (RITUAL | FUSION | SYNCHRO | XYZ | PENDULUM) : 0;
  }

  private renameValue(c: Card, enemy = this.enemyChain()) {
    if (!face(c) || c.code === 77571455 || this.m.renamed.has(slot(c)) || !publicMonsterTargetable(c, this.frame)) return BLOCK;
    const active = enemy?.location === MZ && enemy.card === c.code && enemy.sequence === c.sequence;
    return this.negateValue(c) + (active ? 90 : 0);
  }

  private battleLoss(c: Card, foe: Card) {
    if (this.reflects(foe)) return atk(c) + 600;
    const power = foe.code ? (foe.position === ATTACK ? atk(foe) : def(foe)) : 1850;
    return Math.max(0, power - atk(c)) + (foe.position === ATTACK && power >= atk(c) ? 300 : 0);
  }

  private pendulumIntent() {
    return this.m.intent?.kind === 'special' && isScale(this.m.intent.card);
  }

  private materialScore(c: Card, source: number, selected: readonly Card[]) {
    if (c.controller === 1) return this.removal(c, 'send', false) + (this.reflects(c) ? 100 : 0);
    if (source === C.zeus && type(c) & XYZ) return 300 + 50 * (c.overlays?.length ?? 0) -
      (c.code === C.detonator && !disabled(c) ? 105 : 0);
    const guard = guardBossCostScore(c, source, isBoss);
    if (guard !== undefined) return guard;
    if (source === C.dugares && c.location === MZ) {
      const group = this.levelFours().filter(x => slot(x) !== slot(c) && !isBoss(x) &&
        (!selected.length || selected.some(y => slot(y) === slot(x))));
      const boss = { ...candidate(C.dugares), position: ATTACK, sequence: -1 };
      const value = Math.max(0, ...group.map(x => {
        const fighters = [boss, ...this.availableAttackers().filter(y => slot(y) !== slot(c) && slot(y) !== slot(x))];
        return Math.max(...fighters.map(y => this.doubledDamage(y, fighters)));
      }));
      return value / 10 - this.retain(c);
    }
    if (source === C.redoer && c.code === C.shade) return 350;
    if (source === C.duo) {
      const shadeForRedoer = c.code === C.shade && this.inExtra(C.redoer) &&
        this.levelFours().filter(x => x.code !== C.shade && !RYZEAL_BODIES.has(x.code)).length >= 3;
      return 250 - this.retain(c) + (RYZEAL_BODIES.has(c.code) ? -70 : 36) - (shadeForRedoer ? 85 : 0);
    }
    if (source === C.detonator) return 230 - this.retain(c) + (RYZEAL_BODIES.has(c.code) ? 40 : 0);
    if (this.ryzeal && this.inExtra(C.detonator) && RYZEAL_BODIES.has(c.code)) return 65 - this.retain(c);
    if (source === C.ip && c.code === C.ip) return 315;
    if (source === C.apollousa && selected.some(x => x.code === c.code)) return BLOCK;
    if (source === C.accesscode && type(c) & LINK) return 216 + (c.link ?? PRINTED[c.code]?.[1] ?? 0) * 29 - this.retain(c);
    if ([C.kama1, C.kama2, C.kama3].some(x => x === c.code) && this.state.phase === MP2 && this.willReturn(c))
      return 134 - this.retain(c);
    return 190 - this.retain(c);
  }

  private extraCost(c: Card, source: number) {
    if (source === C.ext || source === C.slayer || source === C.aggregator) {
      if (c.code === C.aggregator && this.enemies().some(x => face(x) && !disabled(x))) return 325;
      if (c.code === C.enigmastar && this.foes.some(face) && this.hand.length >= 2 && !this.used(c.code, 0)) return 302;
      if (c.code === C.malong && this.bestRemoval(this.enemies().filter(face), 'return') > 0) return 304;
      if (c.code === C.skullKnight && this.bestRemoval(this.foes, 'destroy') >= 64) return 301;
      if (c.code === C.garura && !this.m.drawLocked) return 280;
      if (c.code === C.eclipse && this.grave.filter(x => rankOf(x) > 0 && rankOf(x) <= 4).length >= 2) return 275;
    }
    const copies = this.extra.filter(x => x.code === c.code).length;
    const payoff = isBoss(c) || [C.chidori, C.cowboy, C.utopiaDouble, C.utopia, C.accesscode].some(x => x === c.code);
    return 130 - (payoff ? 75 : 0) + (copies > 1 ? 35 : 0);
  }

  private summonValue(c: Card, source: number) {
    if (this.pendulumIntent()) {
      if (c.code === C.daibakaze) return 310 + (this.enemies().length >= 2 ? 40 : 0);
      if (c.code === C.hitotsume) return 333 + (this.enemies().length >= 2 ? -15 : 0);
      if (c.code === C.leftPillar || c.code === C.rightPillar) return 50;
      if (c.code === C.shiburo || c.code === C.izna) return c.location === EXTRA ? 173 : 135;
      return KAMAS.has(c.code) && c.location === HAND && !this.board.some(x => KAMAS.has(x.code)) ? 65 : 165;
    }
    if (source === C.ice) {
      if (c.code === C.ext) return this.inHand(C.ext) ? 205 : 350;
      if (c.code === C.sword) return this.inDeck(C.cross) && !this.backrowHas(C.cross) ? 338 : 270;
      if (c.code === C.star) return this.grave.some(x => RYZEAL_BODIES.has(x.code) && x.code !== C.star) ? 355 : 241;
    }
    if (source === C.plugin || source === C.star) {
      if (this.ownTurn && this.inExtra(C.detonator) && this.canSpecial(candidate(C.detonator, EXTRA)) &&
        this.ryzealBodies().length === 1 && RYZEAL_BODIES.has(c.code) && level(c) === 4) return 389 + atk(c) / 50;
      if (c.code === C.detonator) return 350;
      if (c.code === C.duo) return this.used(C.duo, 1) ? 290 : 342;
      if (source === C.plugin && c.code === C.star && this.grave.some(x => RYZEAL_BODIES.has(x.code) && x.code !== C.star)) return 324;
      if (source === C.plugin && c.code === C.sword && this.inDeck(C.cross) && !this.backrowHas(C.cross)) return 329;
    }
    if (KAMAS.has(source) || source === C.sakitama) return this.normalScore(c, true);
    return 150 + atk(c) / 30;
  }

  private selectScore(c: Card, source: number, hint: number, material: boolean, selected: readonly Card[]): number {
    const id = c.code;
    if (KAIJU.has(source) && c.controller === 1 && c.location === MZ && (hint === H.release || this.p.opcode === 20)) {
      const gift = this.m.intent?.card.code === source ? this.m.intent.card : candidate(source, HAND);
      return this.m.kaijuTargets.get(slot(c)) ?? this.kaijuTributeValue(c, gift, this.kaijuFollowup(gift, c));
    }
    if (source === C.heraldryCrush && c.controller === 0 && c.location === MZ && c.code === C.heraldry && face(c) &&
        (material || this.m.intent?.kind === 'special' && this.m.intent.card.code === C.heraldryCrush))
      return 600;
    if (source === C.ice && c.controller === 0 && c.location === MZ && isBoss(c) && !disabled(c))
      return BLOCK;
    if (material) return this.materialScore(c, source, selected);
    if (source === C.emerald && hint === H.recycle && c.controller === 0 && c.location === GY) {
      if (RYZEAL_XYZ.has(id)) return this.inExtra(id) ? 165 : this.inHand(C.plugin) ? 125 : 292;
      if (id === C.ext || id === C.ice) return this.inHand(C.plugin) || this.onBoard(C.star) ? 134 : 263;
      return this.searchValue(c, source, selected);
    }
    if (source === C.detonator && c.location !== GY && hint === H.destroy) return this.detonatorTarget(c);
    if (source === C.sword && c.location === MZ && c.controller === 0 && (c.overlays?.length ?? 0) > 0)
      return 235 + (c.overlays?.length ?? 0) * 10 - (c.code === C.detonator ? 80 : 0);
    if ((source === C.ice || source === C.star) && (hint === H.send || this.p.opcode === 26 && !material) && c.controller === 0) {
      if (c.location === MZ && isBoss(c) && !disabled(c)) return BLOCK;
      const reserve = isBoss(c) || c.code === C.cross || c.code === C.plugin && this.grave.some(x => RYZEAL_BODIES.has(x.code));
      const deadSearch = c.code === C.ascension && !this.extra.some(x => this.tachyonTargets(x.code).length > 0);
      return 205 - this.retain(c) + (deadSearch ? 110 : 0) - (reserve ? 260 : 0);
    }
    if ((source === C.cross || source === C.palm) && hint === H.recycle && c.location === GY && c.controller === 0) {
      const revive = this.inHand(C.plugin) || this.inHand(C.star) || this.onBoard(C.star);
      return 155 - this.retain(c) / 2 + (RYZEAL_ST.has(id) ? 90 : 0) -
        (id === C.detonator ? 100 : revive && RYZEAL_BODIES.has(id) ? 45 : 0);
    }
    if (source === C.sleep && c.location === DECK && hint !== H.add) {
      return (hint === effectId(C.sleep, 3) ? 330 - atk(c) / 20 : 100 + atk(c) / 20);
    }
    if (source === C.redoer && (c.location & OVERLAY || hint === H.detach))
      return this.redoerDetach(c, this.board.find(x => x.code === source), selected);
    if (hint === H.detachFrom) {
      if (c.location !== MZ || c.controller !== 0) return BLOCK;
      return 210 + (c.overlays?.length ?? 0) * 12 - (c.code === C.detonator && (c.overlays?.length ?? 0) <= 2 ? 80 : 0);
    }
    if (c.location & OVERLAY || hint === H.detach)
      return 200 - this.retain(c) + (id === C.aggregator ? 80 : 0) + (RYZEAL_BODIES.has(id) && this.inHand(C.plugin) ? 32 : 0) -
        (source === C.redoer && type(c) & TRAP ? 45 : 0);
    if (c.location === EXTRA && c.controller === 0) {
      if (hint === H.confirm && source === C.tachyon) {
        return Math.max(BLOCK, ...this.tachyonTargets(id).map(x => this.searchValue(x, source)));
      }
      if ([H.send, H.banish].some(x => x === hint) || [C.ext, C.slayer, C.prosperity, C.aggregator].some(x => x === source))
        return this.extraCost(c, source);
      return this.summonValue(c, source);
    }
    if (this.pendulumIntent() && (c.location === HAND || c.location === EXTRA)) return this.summonValue(c, source);
    if (c.location === DECK && c.controller === 0) {
      if (hint === H.xyz && source === C.plugin) return RYZEAL_BODIES.has(id) ? 161 - this.retain(c) : BLOCK;
      if (hint === H.send && source === C.palm) return atk(c) / 10 + (RYZEAL_BODIES.has(id) ? 42 : 0) - this.retain(c) / 4;
      if (hint === H.summon && source !== C.sleep) return this.summonValue(c, source);
      return this.searchValue(c, source, selected);
    }
    if (hint === H.normal || hint === H.summon && !(c.controller === 1 && c.location === GY))
      return this.summonValue(c, source);
    if (c.controller === 1) {
      if (c.location === GY) return source === C.wynn ? atk(c) : graveInterruptionTargetValue(c, this.frame);
      if (source === C.evenly) return this.removal(c, 'banish', false) + (isBoss(c) ? 120 : 0);
      if (source === C.heraldryRage) return this.renameValue(c);
      if ([C.imperm, C.giantHand, C.drake, C.aggregator].some(x => x === source) || hint === 573)
        return this.negateValue(c);
      if (source === C.darkRebellion) return this.reflects(c) ? BLOCK : atk(c) / 10 + this.negateValue(c) / 4;
      if (source === C.hitotsume || source === C.daibakaze) return this.pendulumBounce(c, source, selected);
      if ([C.kama1, C.alpha, C.hitotsume, C.daibakaze, C.swordGust, C.chidori, C.malong, C.unicorn, C.redoer].some(x => x === source) ||
        [H.bounce, H.recycle].some(x => x === hint)) return this.bounce(c, source);
      return this.removal(c, hint === H.banish || source === C.cyclone ? 'banish' : hint === H.release || source === C.slayer ? 'send' : 'destroy',
        ![C.firewall, C.slayer].some(x => x === source) && hint !== H.release);
    }
    if (source === C.hitotsume && c.location === SZ && hint === H.target) {
      const other = this.scales.find(x => slot(x) !== slot(c));
      return scale(c) !== 11 && other && scale(other) < 10 ? 260 - Math.abs(scale(other) - 3) * 15 : BLOCK;
    }
    if (source === C.alpha && c.location === MZ) {
      return this.alphaCost(c);
    }
    if (source === C.doubleChance && c.location === MZ) return this.m.attacker && slot(c) === slot(this.m.attacker) ? 450 : atk(c);
    if (source === C.dugares && hint === H.target && c.location === MZ)
      return this.availableAttackers().some(x => slot(x) === slot(c)) ? this.doubledDamage(c) : BLOCK;
    if (source === C.accesscode && c.location === GY && hint !== H.banish) return c.link ?? PRINTED[c.code]?.[1] ?? 0;
    if (source === C.plugin || source === C.hole || source === C.detonator || source === C.duo) {
      if (c.location === GY || c.location === BANISHED) {
        if (hint === H.xyz) return 160 + (id === C.aggregator ? 75 : 0) - (id === C.detonator ? 100 : 0) - this.retain(c) / 4;
        return this.summonValue(c, source);
      }
      if (hint === H.xyz && c.location === MZ) return 150 + Number(id === C.detonator) * 33 - (c.overlays?.length ?? 0) * 14;
    }
    if (source === C.swordGust && c.location === HAND && hint === H.confirm) {
      return 220 - this.retain(c) - (selected.some(x => x.code === id) ? 500 : 0);
    }
    if (source === C.prosperity && hint === H.add) return this.searchValue(c, source, selected);
    if (source === C.enigmastar && c.location === GY && hint === H.target)
      return this.foes.some(face) ? 20 : 125 + atk(c) / 100;
    if (source === C.zeus && hint === H.xyz) return 165 - this.retain(c) + (id === C.aggregator ? 95 : 0);
    if (source === C.tachyon && c.location === HAND) return 210 - this.retain(c);
    if (source === C.ascension && c.location === HAND && hint === H.send) return 210 - this.retain(c);
    if (source === C.handDestruction && c.location === HAND && hint === H.send) return this.handDestructionCost(c);
    if (hint === H.discard || hint === H.send || c.location === HAND) return 220 - this.retain(c);
    if (source === C.evenly) return 205 - this.retain(c);
    return guardBossCostScore(c, source, isBoss) ?? 150 - this.retain(c);
  }

  private selection() {
    const p = this.p;
    const origin = this.source();
    const nativeHint = Number(p.hint) || this.m.hint;
    if (!Array.isArray(p.cards) || p.opcode === 26 && !Array.isArray(p.selected)) this.fail('missing native selection arrays');
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 || max > 63 ||
      p.opcode === 15 && max < min) this.fail('invalid native selection bounds');
    const holeEclipse = this.m.holeEclipse;
    const offered = [...pool, ...selected];
    // Hole's Lua selects a subgroup during resolution. XyzSummon asks for
    // those same materials after CHAIN_END, with a hint only on its first toggle.
    const deferredEclipse = !!holeEclipse?.resolved && !this.m.chain.length && !origin.code &&
      p.opcode === 26 && (nativeHint === H.xyz || !nativeHint) && min === 2 && max === 2 &&
      offered.length === 2 && holeEclipse.materials?.every(x => offered.some(c => c.code === x.code && slot(c) === slot(x)));
    if (holeEclipse?.resolved && !this.m.chain.length && !deferredEclipse) this.m.holeEclipse = undefined;
    // I:P chooses the Link Monster during resolution. LinkSummon asks for
    // materials after CHAIN_END, and only its opening toggle carries hint 533.
    const ipLink = this.m.ipLink;
    const deferredLink = ipLink?.resolved && !this.m.chain.length && !origin.code && p.opcode === 26 &&
      min > 0 && max >= min && offered.every(c => c.controller === 0 && c.location === MZ) &&
      offered.some(c => c.code === C.ip && slot(c) === slot(ipLink.material)) &&
      (ipLink.selected === undefined ? nativeHint === H.link && selected.length === 0 :
        (nativeHint === H.link || !nativeHint) && selected.length === ipLink.selected.length &&
        ipLink.selected.every(x => selected.some(c => c.code === x.code && slot(c) === slot(x)))) ? ipLink : undefined;
    if (ipLink?.resolved && !this.m.chain.length && !deferredLink) this.m.ipLink = undefined;
    const source = deferredEclipse ? C.eclipse : deferredLink?.target ?? origin.code;
    const duoSearch = source === C.duo && (nativeHint === H.add || !nativeHint && p.opcode === 26) &&
      min === 2 && max === 2 && offered.length >= 2 && offered.every(c => c.controller === 0 && c.location === DECK && RYZEAL.has(c.code));
    const hint = deferredEclipse ? H.xyz : deferredLink ? H.link : duoSearch ? H.add : nativeHint;
    const attacker = this.m.attacker;
    if (p.opcode === 15 && isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.m.chain.length, min, max, pool) &&
      (hint === H.attack || !source && this.m.intent?.kind === 'attack')) {
      if (!attacker) this.fail('attack target without an attacker');
      const best = scoreOrder(pool, c => {
        const value = this.battleValue(attacker, c);
        return value <= 0 ? value : value + (this.projectedAfterAttack(attacker, c) >= this.state.lp[1] ? 400 : 0);
      })[0];
      if (best.score > 0) {
        this.m.attackTarget = best.item;
        return this.emit({ indices: [best.index] }, `Battle target ${nameOf(best.item.code)} for ${nameOf(attacker.code)}`, best.item.code);
      }
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', attacker.code);
      const required = scoreOrder(pool, c => -this.battleLoss(attacker, c))[0];
      this.m.attackTarget = required.item;
      return this.emit({ indices: [required.index] }, `Required attack target ${nameOf(required.item.code)} · minimize damage`, required.item.code);
    }

    const intent = this.m.intent;
    const extraSummon = intent?.kind === 'special' && intent.card.location === EXTRA;
    const material = !this.pendulumIntent() && (deferredEclipse || p.opcode === 20 || MATERIAL_HINTS.has(hint) ||
      (hint === H.xyz || p.opcode === 26) && pool.some(x => x.location === MZ) && (
        (extraSummon || source === C.hole && effectIndex(source, origin.desc) === 1 || source === C.ip) &&
        (isMaterialSelectionPrompt(p.opcode, source, pool, NON_MATERIAL, FUSION_EFFECTS) || hint === H.xyz || source === C.hole)));
    if (!source && !hint && !material && !this.pendulumIntent()) this.fail('unrecognized selection source and hint');
    const name = `${material ? 'Materials' : 'Selection'} for ${nameOf(source)} · hint ${hint || 'none'}`;
    const pairScore = (a: Card, b: Card) => this.searchValue(a, source) + this.searchValue(b, source, [a]) +
      this.duoPairValue([a, b]);
    const bestPartner = (c: Card) => scoreOrder(pool.filter(x => x.code !== c.code), x => pairScore(c, x))[0];
    const score = (c: Card) => {
      if (!duoSearch || selected.length > 1) return this.selectScore(c, source, hint, material, selected);
      if (selected.length === 0) {
        const partner = bestPartner(c);
        return partner ? partner.score + this.searchValue(c, source) / 10000 : BLOCK;
      }
      return c.code === selected[0].code ? BLOCK : pairScore(selected[0], c);
    };
    const order = scoreOrder(pool, score);
    const best = order[0];
    const multi = this.pendulumIntent() || source === C.duo && hint === H.add || source === C.daibakaze || source === C.alpha ||
      source === C.twinTwi && hint === H.destroy || source === C.hole && hint === H.destroy ||
      source === C.redoer && hint === H.detach || source === C.swordGust && (hint === H.confirm || hint === H.bounce);
    const describe = (c: Card) => `${c.controller === 0 ? 'own' : 'opponent'} ${nameOf(c.code)}`;

    if (p.opcode === 26) {
      const limit = max === 0 ? pool.length + selected.length : max;
      const bestScore = best?.score ?? BLOCK;
      const pair = shouldStopPairedUnselect(selected, pool, isBoss) && selected.some(c => c.controller === 0) &&
        selected.some(c => c.controller === 1);
      const wantsMoreMaterials = source === C.apollousa && selected.length < 3 && bestScore > 0;
      if (p.finishable && (!best || selected.length >= limit ||
        material && !wantsMoreMaterials || bestScore <= 0 || !multi && !wantsMoreMaterials && pair)) {
        if (deferredLink) this.m.ipLink = undefined;
        return this.emit({ cancel: true }, `Finish ${name} · ${selected.length} selected`, source);
      }
      if (!best) {
        if (!selected.length) this.fail(`no candidate for ${name}`);
        const worst = scoreOrder(selected, c => -score(c))[0];
        if (deferredLink) deferredLink.selected = selected.filter((_, index) => index !== worst.index);
        return this.emit({ indices: [pool.length + worst.index] }, `${name} · unselect ${describe(worst.item)}`, worst.item.code);
      }
      if (p.cancelable && selected.length === 0 && bestScore <= BLOCK) {
        if (deferredLink) this.m.ipLink = undefined;
        if (KAIJU.has(source) && hint === H.release) {
          this.m.rejectedKaiju.add(source);
          return this.emit({ cancel: true }, `Cancel ${name} · no safe Kaiju tribute`, source);
        }
        return this.emit({ cancel: true }, `Cancel ${name} · the offered action would spend a protected resource`, source);
      }
      if (selected.length === 1) {
        if (deferredEclipse) this.m.holeEclipse = undefined;
        else if (material && holeEclipse?.chainIndex === this.m.solving && source === C.hole)
          holeEclipse.materials = [selected[0], best.item];
      }
      if (deferredLink) deferredLink.selected = [...selected, best.item];
      return this.emit({ indices: [best.index] }, `${name} · ${describe(best.item)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const indices = this.tributes(pool, min, max, score);
      return this.emit({ indices }, `Tribute ${indices.map(i => describe(pool[i])).join(', ')} for ${nameOf(source)}`, source);
    }
    if (pool.length < min) this.fail(`insufficient candidates for ${name}`);
    const distinct = source === C.duo && hint === H.add || source === C.swordGust && hint === H.confirm;
    let eligible = order;
    if (duoSearch && best) {
      const partner = bestPartner(best.item);
      if (!partner) this.fail(`insufficient distinct candidates for ${name}`);
      eligible = [best, { ...partner, index: pool.indexOf(partner.item) }].sort((a, b) => a.index - b.index);
    }
    else if (distinct) eligible = order.filter((x, i) => order.findIndex(y => y.item.code === x.item.code) === i);
    if (source === C.redoer && hint === H.detach) eligible = order.filter((x, i) =>
      order.findIndex(y => (type(y.item) & 7) === (type(x.item) & 7)) === i);
    let useful = eligible.filter(x => x.score > 0).length;
    if (source === C.alpha && pool.every(x => x.controller === 0)) {
      const targets = this.foes.filter(x => face(x) && this.bounce(x, source) >= 70).length;
      useful = Math.min(useful, targets);
    }
    if (this.pendulumIntent()) useful = Math.min(useful, this.freeMonsters());
    const count = multi ? Math.max(min, Math.min(max, useful)) : min;
    const picks = eligible.slice(0, count);
    if (picks.length !== count) this.fail(`insufficient distinct candidates for ${name}`);
    if (p.opcode === 15 && source === C.hole && origin.controller === 0 && effectIndex(source, origin.desc) === 1 &&
      this.m.solving && hint === H.summon && picks.length === 1 &&
      picks[0].item.code === C.eclipse && picks[0].item.controller === 0 && picks[0].item.location === EXTRA)
      this.m.holeEclipse = { chainIndex: this.m.solving };
    const resolving = this.m.chain.find(c => c.chainIndex === this.m.solving);
    if (p.opcode === 15 && resolving?.code === C.ip && resolving.controller === 0 &&
      effectIndex(C.ip, resolving.desc) === 0 && hint === H.summon && picks.length === 1 &&
      picks[0].item.controller === 0 && picks[0].item.location === EXTRA && type(picks[0].item) & LINK)
      this.m.ipLink = { chainIndex: resolving.chainIndex, target: picks[0].item.code, material: resolving };
    return this.emit({ indices: picks.map(x => x.index) }, `${name} · ${picks.map(x => describe(x.item)).join(', ') || 'choose none'}`, picks[0]?.item.code);
  }

  private tributes(pool: Card[], min: number, max: number, score: (c: Card) => number) {
    type Group = { indices: number[]; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0 }]]);
    for (const [index, card] of pool.entries()) {
      const release = card.tribute ?? 1;
      if (!Number.isInteger(release) || release < 1) this.fail('invalid tribute weight');
      const next = new Map(groups);
      for (const [key, group] of groups) {
        if (group.indices.length >= max) continue;
        const weight = Math.min(min, Number(key.split(':')[1]) + release);
        const id = `${group.indices.length + 1}:${weight}`;
        const total = group.score + score(card);
        if (total > (next.get(id)?.score ?? -Infinity)) next.set(id, { indices: [...group.indices, index], score: total });
      }
      groups = next;
    }
    const valid = [...groups].filter(([key]) => Number(key.split(':')[1]) === min).map(([, group]) => group);
    const best = valid.sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no tribute combination reaches release value ${min}`);
    return best.indices;
  }

  private places() {
    const source = this.source().code;
    if (!Array.isArray(this.p.places) || this.p.count !== undefined && (!Number.isInteger(this.p.count) || this.p.count < 0))
      this.fail('malformed native places');
    const count = Math.max(1, this.p.count ?? 1);
    const intent = this.m.intent;
    const order = scoreOrder(this.p.places, place => {
      if (this.p.opcode === 24)
        return (place.controller === 1 ? 80 : 0) + (place.location === MZ ? 25 : 0) - Math.abs(place.sequence - 2);
      if (intent?.kind === 'special' && KAIJU.has(source) && !this.foes.some(x => face(x) && KAIJU.has(x.code)))
        return (place.controller === 1 && place.location === MZ ? 100 : 0) - Math.abs(place.sequence - 2);
      if (place.controller === 1) return -50;
      if (place.location === SZ && this.m.impermColumns.has(place.sequence)) return -150;
      if (source === C.cross && place.location === SZ && place.sequence === 5) return 135;
      if (intent?.kind === 'activate' && intent.card.location === HAND && printedScale(intent.card) && place.location === SZ) {
        const preferred = printedScale(intent.card) <= 3 ? [0, 6] : [4, 7];
        return preferred.includes(place.sequence) ? 148 : [0, 4, 6, 7].includes(place.sequence) ? 120 : -80;
      }
      if (place.location === MZ && place.sequence >= 5) return (PRINTED[source]?.[0] ?? 0) & LINK ? 65 : 3;
      const sameColumn = place.location === SZ && this.foeBackrow.some(c => !face(c) && c.sequence === 4 - place.sequence);
      const pendulumEdge = this.pendulum && place.location === SZ && [0, 4, 6, 7].includes(place.sequence);
      return 45 - Math.abs(place.sequence - 2) - (sameColumn ? 8 : 0) - (pendulumEdge ? 22 : 0);
    });
    if (order.length < count || new Set(this.p.places.map(slot)).size !== this.p.places.length) this.fail('insufficient or duplicate native places');
    const picks = order.slice(0, count);
    return this.emit({ indices: picks.map(x => x.index) }, `Native zones ${picks.map(x => slot(x.item)).join(', ')}`, source);
  }

  private position() {
    const code = resolvePromptCardCode(this.p);
    if (!code) this.fail('no card specified for native position');
    const existing = this.m.intent?.card;
    const card = this.p.card ? this.detail(this.p.card) : existing?.code === code ? existing : candidate(code);
    const bounceClears = this.pendulumIntent() && this.canEnterBattle() &&
      [C.hitotsume, C.daibakaze].some(id => id === code) &&
      this.foes.length <= (code === C.daibakaze ? 2 : 1) &&
      this.foes.every(c => this.bounce(c, code) > 0);
    const canPush = this.canEnterBattle() || this.ownTurn && this.battlePhase;
    const offensive = RYZEAL_XYZ.has(code) || canPush && (RYZEAL_BODIES.has(code) || YOSENJU.has(code));
    const openingSupport = this.state.turn === 1 && RYZEAL_BODIES.has(code) && atk(card) <= 1400 && def(card) > atk(card);
    const defensive = code === C.bagooska || code === C.cowboy &&
      (this.state.phase === MP2 || this.expectedDamage(800) >= this.state.lp[1] || !this.canEnterBattle()) ||
      openingSupport || !offensive && !bounceClears && !this.safeBattle(card) && def(card) > atk(card);
    const order = defensive ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2];
    const value = order.find(pos => this.p.choices?.some(c => c.value === pos));
    if (value === undefined) this.fail('no legal native position');
    return this.emit({ value }, `Position ${value} for ${nameOf(code)}`, code);
  }

  private counters() {
    const count = this.p.count;
    const pool = this.p.cards?.map(c => this.detail(c));
    if (count === undefined || !Number.isInteger(count) || count < 0 || !pool ||
      pool.some(c => !Number.isInteger(c.available) || (c.available ?? 0) < 0)) this.fail('malformed native counter allocation');
    const order = scoreOrder(pool, c => c.controller === 1 ? 250 + this.removal(c, 'send') : 180 - this.retain(c));
    const counts = pool.map(() => 0);
    let remaining = count;
    for (const { index, item } of order) {
      counts[index] = Math.min(remaining, item.available ?? 0);
      remaining -= counts[index];
    }
    if (remaining > 0) this.fail('insufficient offered counters');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private sum() {
    const { target, min = 0, mode = 0, cards, mandatory = [] } = this.p;
    if (!Array.isArray(cards) || !Array.isArray(mandatory) ||
      target === undefined || !Number.isInteger(target) || target <= 0 ||
      !Number.isInteger(min) || min < 0 || mode !== 0 && mode !== 1) this.fail('malformed native sum');
    const max = Math.min(63 - mandatory.length, mode === 1 ? cards.length : this.p.max || cards.length);
    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0:0:0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    const source = this.source().code;
    for (const [index, offered] of [...mandatory, ...cards].entries()) {
      const c = this.detail(offered);
      const fixed = index < mandatory.length;
      const parameter = (c.parameter ?? level(c)) >>> 0;
      const low = parameter & 0x80000000 ? parameter & 0x7fffffff : parameter & 0xffff;
      const high = parameter & 0x80000000 ? low : (parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const group of groups.values()) {
        if (!fixed && group.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = group.total + value;
          const floor = group.floor + Math.min(low, high);
          const least = Math.min(group.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? group.indices : [...group.indices, index - mandatory.length];
          const score = group.score + (fixed ? 0 : this.materialScore(c, source, []));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, total, floor, least, score });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for native sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${nameOf(source)}`, source);
  }

  private flags() {
    const count = this.p.count ?? 1;
    const valueOf = this.p.opcode === 140 ? race : attribute;
    const options = this.p.choices ?? [];
    const order = scoreOrder(options, o => this.foes.filter(c => face(c) && (valueOf(c) & o.value)).length * 12 +
      this.board.filter(c => face(c) && (valueOf(c) & o.value)).length * 8);
    if (!Number.isInteger(count) || count <= 0 || order.length < count) this.fail('missing native declaration flags');
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, 'Declare native race or attribute flags');
  }

  private declaration() {
    const pool = this.p.announceCards ?? [...this.hand, ...this.library];
    const filters = this.p.filters ?? [];
    const matches = (c: Card) => {
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('announcement filter stack underflow');
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          const b = pop(), a = pop();
          if (op === 0x40000003 && (!b || a === -2147483648 && b === -1)) return false;
          stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
        } else if (op === 0x40000006) stack.push(-pop() | 0);
        else if (op === 0x40000007) stack.push(Number(!pop()));
        else if (op === 0x40000100) stack.push(Number(pop() === c.code));
        else if (op === 0x40000101) {
          const set = pop();
          let found = false;
          for (let packed = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); packed; packed >>= 16n) {
            const chunk = Number(packed & 0xffffn);
            if ((chunk & 0xfff) === (set & 0xfff) && (chunk & set & 0xf000) === (set & 0xf000)) found = true;
          }
          stack.push(Number(found));
        } else if (op >= 0x40000102 && op <= 0x40000104) stack.push(Number(!!(pop() & [type(c), race(c), attribute(c)][op - 0x40000102])));
        else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
        else stack.push(op | 0);
      }
      if (stack.length !== 1) this.fail('malformed announcement filter');
      return stack[0] !== 0;
    };
    const source = this.source().code;
    const candidates = pool.filter(c => c.code > 0 && !c.alias && !(type(c) & TOKEN) && matches(c));
    const best = scoreOrder(candidates, c => this.foes.filter(x => x.code === artworkCode(c.code) && face(x))
      .reduce((n, x) => n + this.removal(x, 'send'), 0) + this.foeGrave.filter(x => x.code === artworkCode(c.code)).length * 30)[0];
    if (!best) this.fail('no legal native card declaration');
    return this.emit({ value: best.item.code }, `Declare physical card ${nameOf(artworkCode(best.item.code))}`, source);
  }

  answer(): Decision {
    if (this.m.holeEclipse?.resolved && !this.m.chain.length && this.p.opcode !== 26) this.m.holeEclipse = undefined;
    if (this.m.ipLink?.resolved && !this.m.chain.length && this.p.opcode !== 26) this.m.ipLink = undefined;
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    const choices = this.p.choices;
    if (choices !== undefined && (!Array.isArray(choices) ||
      choices.some(x => !x || typeof x.label !== 'string' || !Number.isInteger(x.value)) ||
      new Set(choices.map(c => c.value)).size !== choices.length)) this.fail('invalid native choices');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const pool = this.p.cards?.map(c => this.detail(c));
        if (!pool?.length) this.fail('empty native sort');
        const source = this.source().code;
        const order = scoreOrder(pool, c => this.p.opcode === 21 ? this.activation(c, typeof c.description === 'number' ? c.description : 0) :
          this.searchValue(c, source));
        return this.emit({ indices: order.map(c => c.index) }, this.p.opcode === 21 ? 'Order simultaneous chain effects' : 'Order native cards by resource value', source);
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const choice = choices?.find(x => x.value === 2);
        if (!choice) this.fail('opening scissors response is missing');
        return this.emit({ value: choice.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declaration();
      case 143: {
        const order = scoreOrder(choices ?? [], o => this.foes.filter(c => face(c) && level(c) === Number(o.label)).length);
        if (!order.length) this.fail('no native number choices');
        return this.emit({ value: order[0].item.value }, `Declare number ${order[0].item.label}`);
      }
      default: return this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`YosenjuPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class YosenjuPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: YosenjuDeck;
  private readonly memory = new Memory();

  constructor(deck: YosenjuDeck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    if (!NATIVE_PROMPTS.has(state.prompt.opcode))
      throw new Error(`YosenjuPilot: unsupported native opcode ${state.prompt.opcode}`);
    if (!Number.isInteger(state.turn) || state.turn < 0 || ![0, 1].includes(state.turnPlayer) ||
      !Number.isInteger(state.phase) || !Array.isArray(state.cards) || !Array.isArray(state.lp) ||
      state.lp.length !== 2 || !state.lp.every(x => Number.isInteger(x) && x >= 0))
      throw new Error('YosenjuPilot: malformed visible state');
    const view = artworkView(state);
    const prompt = view.prompt!;
    prompt.announceCards = state.prompt.announceCards;
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, prompt, this.memory, this.deck).answer();
    this.memory.decisions++;
    this.memory.trace.push({ turn: state.turn, opcode: prompt.opcode, reason: decision.reason, code: decision.code });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'yosenju' as const, turn: m.turn, decisions: m.decisions,
      locks: { rank4Only: m.rank4Only, xyzOnly: m.xyzOnly, yosenjuOnly: m.yosenjuOnly, summonLocked: m.summonLocked,
        drawLocked: m.drawLocked, searchLocked: m.searchLocked, iznaProtected: m.iznaProtected, xyzAttacksOnly: m.xyzAttacksOnly },
      trace: [...m.trace],
    };
  }
}
