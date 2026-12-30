import { CardPolicy } from './SharedCardPolicy.ts';
import { offeredFlags } from './SharedNativePolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, SHARED_POS as P,
  parseNativeMessages, resolvePromptCardCode, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  shouldStopPairedUnselect, guardNormalSummon, guardHandTrapPhase,
  guardGenericEffectYn, guardTurnOneExtraSummon, guardBossCostScore,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  REFLECT_DAMAGE_MONSTERS, publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectSpecialSummons, publicSelectionDetails,
  publicEffectClearsBackrow, publicEffectRevivesFromGrave, publicEffectThreatensFieldTarget,
  publicMonsterTargetable, publicNegationTargetValue, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';

export const IGNISTER_CARDS = {
  magician: 64865, // 电子界代码魔术师
  allure: 1475311, // 暗之诱惑
  wizard: 3723262, // 男巫@火灵天星
  firewall: 5043010, // 防火龙
  igniter: 5088741, // 代码点火员
  meet: 6552971, // 不期而遇-妨“艾”-
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  lizard: 9763474, // 盛悴之致命毒蜥
  imperm: 10045474, // 无限泡影
  arrival: 11738489, // 电子界到临者@火灵天星
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  achichi: 15808381, // 辣辣妖@火灵天星
  pikari: 16020923, // 闪闪妖@火灵天星
  subtraction: 16360142, // 斩机 减武
  saber: 16926971, // 防火剑刃龙
  dotscaper: 18789533, // 点阵图跳离士
  march: 20938824, // 码丽丝<兵卒>三月兔
  singu: 21637210, // 防火龙·奇点
  gwc: 20726052, // 码丽丝<代码>GWC-06
  hearts: 21848500, // 码丽丝<王后>红心加密
  reborn: 22933016, // “艾”闲者苏生
  maxx: 23434538, // 增殖的G
  called: 24224830, // 墓穴的指名者
  linguriboh: 24842059, // 连环栗仔球
  phoenix: 24882256, // 炎凤凰@火灵天星
  talent: 25311006, // 三战之才
  sigma: 27182739, // 斩机 西格马
  spirit: 28270534, // 鼓气-无大“艾”-
  challenge: 28645123, // 生死决斗-节“艾”-
  sp: 29301450, // S：P小夜骑士
  backup: 30118811, // 备份员@火灵天星
  decoder: 30342076, // 连接解码员
  friendship: 32056070, // 友情-真“艾”-
  dormouse: 32061192, // 码丽丝<兵卒>睡鼠
  disciple: 32995276, // 连接弟子
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  circular: 36521307, // 斩机 圆武
  leviathan: 37061511, // 水海龙@火灵天星
  witch: 37458564, // 电子界契约魔女
  allied: 39138610, // 协心代码语者@火灵天星
  impulse: 40366667, // 灵王的波动
  hiyari: 41306080, // 冰冰妖@火灵天星
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  bururu: 42429678, // 抖抖妖@火灵天星
  transcode: 46947713, // 转码语者
  wicckid: 52698008, // 电子界小男巫
  show: 54374642, // 冤家作秀-喜与“艾”
  gussari: 55762976, // 刺刺妖@火灵天星
  tb: 57111661, // 码丽丝<代码>TB-11
  mining: 57160136, // 电脑网挖矿
  island: 59054773, // 火灵天星“艾”心乐园岛
  love: 59332125, // “艾”慕融合
  ogre: 59438930, // 幽鬼兔
  splash: 59859086, // 飞溅闪屏法师
  almiraj: 60303245, // 转生炎兽 独角兔
  linkslayer: 61168637, // 猞猁连接杀手@火灵天星
  heatsoul: 61245672, // 解码语者·炽热之魂
  lightDragon: 61399402, // 光龙王@火灵天星
  golem: 62111090, // 地石人@火灵天星
  terahertz: 64211118, // 防火龙·暗流体-新电磁泄密风
  sage: 65037172, // 电子界贤者
  crossout: 65681983, // 抹杀之指名者
  ip: 65741786, // I：P百变莱娜
  kurikurinku: 66102515, // 连接栗栗@火灵天星
  danmari: 66192538, // 默默妖@火灵天星
  ransom: 68059897, // 码丽丝<王后>红棋勒索
  underground: 68337209, // 码丽丝梦游地下界
  rabbit: 69272449, // 码丽丝<兵卒>白兔
  exceed: 71278040, // 并行超限龙
  terra: 73628505, // 星球改造
  infant: 74567889, // 暗幼童@火灵天星
  soul: 74652966, // 炽魂代码人
  sarc: 75500286, // 封印之黄金柜
  shadow: 77421977, // “艾”眼之影
  doshin: 78751195, // 沉沉妖@火灵天星
  connect: 79015062, // 相连相系-协“艾”-
  gatchiri: 82257671, // 牢牢妖@火灵天星
  ritual: 85327820, // “艾”之仪式
  alembertian: 85692042, // 块斩机 算子达朗贝尔
  access: 86066372, // 访问码语者
  superfactorial: 87804365, // 斩机超阶乘
  laplacian: 88021907, // 块斩机 算子拉普拉斯
  doyon: 88413677, // 郁郁妖@火灵天星
  sidekick: 91509824, // “艾”宝-搭档
  desavewurm: 92422871, // 电子界无效亚龙
  mirror: 93453053, // 码丽丝镜中奇像
  droll: 94145021, // 小丑与锁鸟
  mtp: 94722358, // 码丽丝<代码>MTP-07
  whiteBinder: 95454996, // 码丽丝<王后>白棋捆绑
  chessy: 96676583, // 码丽丝<兵卒>柴郡猫
  veiler: 97268402, // 效果遮蒙者
  templar: 97383507, // 暗骑士@火灵天星
  pegasus: 98506199, // 风飞马@火灵天星
  spider: 98978921, // 连接蜘蛛
  mistakenArrest: 4227096, // 误捕
  lightningStorm: 14532163, // 闪电风暴
  typhoon: 14883228, // 台风
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  dimensionalGround: 31849106, // 异次元竞技场
  lancea: 34267821, // 古遗物-圣枪
  thrust: 35269904, // 三战之号
  eclipse: 35480699, // 日全食之书
  gamma: 38814750, // PSY骨架装备·γ
  strike: 40605147, // 神之通告
  driver: 49036338, // PSY骨架驱动者
  delta: 74203495, // PSY骨架装备·δ
  fissure: 81674782, // 次元的裂缝
  barrier: 83326048, // 次元障壁
  update: 88093706, // 更新干扰员
  arrivalToken: 11738490, // @火灵天星衍生物
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  meowls: 87126721, // 欢聚友伴·喵喵豹猫
  nibiru: 27204311, // 原始生命态 尼比鲁
} as const;
const C = IGNISTER_CARDS;

type Print = readonly [type: number, level: number, attack: number, defenseOrArrows: number,
  race: number, attribute: number];
const PRINTED: Readonly<Partial<Record<number, Print>>> = {
  [C.magician]: [0xa1, 7, 2500, 2000, 0x1000000, 0x20],
  [C.allure]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.wizard]: [0x21, 4, 1800, 800, 0x1000000, 0x20],
  [C.firewall]: [0x4000021, 4, 2500, 0xaa, 0x1000000, 0x10],
  [C.igniter]: [0x800021, 4, 2300, 2000, 0x1000000, 0x20],
  [C.meet]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.druiswurm]: [0x21, 6, 2500, 2000, 0x2000, 0x20],
  [C.lizard]: [0x4000021, 2, 800, 0x22, 0x80000, 0x2],
  [C.imperm]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.arrival]: [0x4000021, 6, 0, 0xaf, 0x1000000, 0x20],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4],
  [C.achichi]: [0x21, 2, 800, 800, 0x1000000, 0x4],
  [C.pikari]: [0x21, 4, 1200, 600, 0x1000000, 0x10],
  [C.subtraction]: [0x21, 4, 1000, 1000, 0x1000000, 0x4],
  [C.saber]: [0x2021, 7, 2300, 2000, 0x1000000, 0x20],
  [C.dotscaper]: [0x21, 1, 0, 2100, 0x1000000, 0x1],
  [C.march]: [0x21, 3, 600, 300, 0x1000000, 0x20],
  [C.singu]: [0x4000021, 6, 3500, 0x1ea, 0x1000000, 0x20],
  [C.gwc]: [0x4, 0, 0, 0, 0, 0],
  [C.hearts]: [0x4000021, 3, 2500, 0x85, 0x1000000, 0x20],
  [C.reborn]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.maxx]: [0x21, 2, 500, 200, 0x800, 0x1],
  [C.called]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.linguriboh]: [0x4000021, 1, 300, 0x1, 0x1000000, 0x20],
  [C.phoenix]: [0x4000021, 3, 2300, 0x2a, 0x1000000, 0x4],
  [C.talent]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.sigma]: [0x1021, 4, 1000, 1500, 0x1000000, 0x10],
  [C.spirit]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.challenge]: [0x20004, 0, 0, 0, 0x0, 0x0],
  [C.sp]: [0x4000021, 2, 1600, 0x28, 0x1, 0x20],
  [C.backup]: [0x1021, 3, 1200, 800, 0x1000000, 0x20],
  [C.decoder]: [0x4000021, 1, 300, 0x2, 0x1000000, 0x20],
  [C.friendship]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.dormouse]: [0x21, 3, 900, 300, 0x1000000, 0x20],
  [C.disciple]: [0x4000021, 1, 500, 0x2, 0x1000000, 0x10],
  [C.magnamhut]: [0x21, 6, 2500, 2000, 0x2000, 0x20],
  [C.circular]: [0x21, 4, 1500, 1500, 0x1000000, 0x10],
  [C.leviathan]: [0xa1, 7, 2300, 2000, 0x1000000, 0x2],
  [C.witch]: [0x4000021, 2, 800, 0x3, 0x1000000, 0x20],
  [C.allied]: [0x4000021, 5, 2300, 0x2f, 0x1000000, 0x20],
  [C.impulse]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.hiyari]: [0x21, 1, 300, 400, 0x1000000, 0x2],
  [C.fuwalos]: [0x21, 4, 100, 600, 0x200, 0x8],
  [C.bururu]: [0x1021, 3, 600, 1000, 0x1000000, 0x8],
  [C.transcode]: [0x4000021, 3, 2300, 0xa2, 0x1000000, 0x1],
  [C.wicckid]: [0x4000021, 2, 800, 0x6, 0x1000000, 0x20],
  [C.show]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.gussari]: [0x21, 8, 3000, 3000, 0x1000000, 0x1],
  [C.tb]: [0x4, 0, 0, 0, 0, 0],
  [C.mining]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.island]: [0x80002, 0, 0, 0, 0x0, 0x0],
  [C.love]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.ogre]: [0x1021, 3, 0, 1800, 0x100000, 0x10],
  [C.splash]: [0x4000021, 2, 1100, 0x104, 0x1000000, 0x2],
  [C.almiraj]: [0x4000021, 1, 0, 0x4, 0x1000000, 0x4],
  [C.linkslayer]: [0x21, 5, 2000, 600, 0x1000000, 0x20],
  [C.heatsoul]: [0x4000021, 3, 2300, 0x85, 0x1000000, 0x4],
  [C.lightDragon]: [0x800021, 4, 2300, 1500, 0x1000000, 0x10],
  [C.golem]: [0x61, 7, 2300, 2000, 0x1000000, 0x1],
  [C.terahertz]: [0x4000021, 5, 3000, 0xad, 0x1000000, 0x20],
  [C.sage]: [0x10a1, 1, 0, 0, 0x1000000, 0x20],
  [C.crossout]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.ip]: [0x4000021, 2, 800, 0x5, 0x1000000, 0x20],
  [C.kurikurinku]: [0x21, 1, 300, 200, 0x1000000, 0x20],
  [C.danmari]: [0x21, 6, 2300, 0, 0x1000000, 0x20],
  [C.ransom]: [0x4000021, 3, 2300, 0x2a, 0x1000000, 0x20],
  [C.underground]: [0x80002, 0, 0, 0, 0x0, 0x0],
  [C.rabbit]: [0x21, 3, 1200, 300, 0x1000000, 0x20],
  [C.exceed]: [0x21, 8, 2000, 2000, 0x1000000, 0x8],
  [C.terra]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.infant]: [0x4000021, 1, 500, 0x8, 0x1000000, 0x20],
  [C.soul]: [0x21, 3, 500, 500, 0x1000000, 0x4],
  [C.sarc]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.shadow]: [0x20004, 0, 0, 0, 0x0, 0x0],
  [C.doshin]: [0x21, 1, 100, 800, 0x1000000, 0x1],
  [C.connect]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.gatchiri]: [0x21, 8, 0, 3000, 0x1000000, 0x1],
  [C.ritual]: [0x82, 0, 0, 0, 0x0, 0x0],
  [C.alembertian]: [0x800021, 4, 2000, 0, 0x1000000, 0x1],
  [C.access]: [0x4000021, 4, 2300, 0xaa, 0x1000000, 0x20],
  [C.superfactorial]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.laplacian]: [0x800021, 4, 2000, 0, 0x1000000, 0x1],
  [C.doyon]: [0x21, 4, 400, 1600, 0x1000000, 0x20],
  [C.sidekick]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.desavewurm]: [0x61, 6, 2300, 1500, 0x1000000, 0x20],
  [C.mirror]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8],
  [C.mtp]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.whiteBinder]: [0x4000021, 3, 2300, 0xa8, 0x1000000, 0x20],
  [C.chessy]: [0x21, 3, 1500, 300, 0x1000000, 0x20],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10],
  [C.templar]: [0x4000021, 3, 2300, 0x7, 0x1000000, 0x20],
  [C.pegasus]: [0x2021, 7, 2300, 1500, 0x1000000, 0x8],
  [C.spider]: [0x4000021, 1, 1000, 0x2, 0x1000000, 0x1],
  [C.mistakenArrest]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.lightningStorm]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.typhoon]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.duster]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.dimensionalGround]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.lancea]: [0x21, 5, 1700, 2300, 0x4, 0x10],
  [C.thrust]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.eclipse]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.gamma]: [0x2001021, 2, 1000, 0, 0x100000, 0x10],
  [C.strike]: [0x100004, 0, 0, 0, 0x0, 0x0],
  [C.driver]: [0x11, 6, 2500, 0, 0x100000, 0x10],
  [C.delta]: [0x2001021, 2, 1200, 0, 0x100000, 0x10],
  [C.fissure]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.barrier]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.update]: [0x4000021, 2, 2000, 0x88, 0x1000000, 0x8],
  [C.arrivalToken]: [0x4011, 1, 0, 0, 0x1000000, 0x20],
  [C.purulia]: [0x21, 4, 100, 600, 0x40, 0x2],
  [C.meowls]: [0x21, 4, 100, 600, 0x4000, 0x1],
  [C.nibiru]: [0x21, 11, 3000, 600, 0x100, 0x10],
};

export interface IgnisterDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Variant = 'firewall' | 'mathmech' | 'pure' | 'maliss';
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  alias?: number;
  linkMarker?: number;
  status?: number;
  overlays?: readonly number[];
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: number | string;
  equipped?: boolean;
  equipTarget?: Place | null;
  equippedTo?: Place | null;
  direct?: boolean | number;
  forced?: boolean;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  choices?: Choice[];
  announceCards?: readonly Card[];
  filters?: readonly number[];
  toBp?: boolean;
  toM2?: boolean;
  toEp?: boolean;
  kind?: string;
  hint?: number | string;
  count?: number;
  target?: number;
  mode?: number;
  forced?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  counts?: readonly Record<string, number>[];
  cards: readonly Card[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Action = 'normal' | 'special' | 'activate' | 'attack' | 'flip' | 'position' |
  'setMonster' | 'set' | 'battle' | 'main2' | 'end' | 'pass' | 'shuffle';
type Actor = { code: number; index: number; card?: Card };
type Intent = Actor & { action: Action; destination?: number };
type Effect = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }> & {
  negated?: boolean;
  solved?: boolean;
  islandSummoned?: boolean;
  impermColumn?: number;
  summons?: number;
  fromHand: boolean;
  targets: PublicTarget[];
};
type Selection = { card: Card; index: number; score: number };
type Plan = { cards: Card[]; score: number };

const CYBERSE = 0x1000000;
const MONSTER = 1, SPELL = 2, TRAP = 4, EFFECT = 0x20, FUSION = 0x40, RITUAL = 0x80;
const TUNER = 0x1000, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const EARTH = 1, WATER = 2, FIRE = 4, WIND = 8, LIGHT = 16, DARK = 32;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const H = {
  return: 249, release: 500, discard: 501, destroy: 502, banish: 503, grave: 504,
  hand: 506, deck: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  confirm: 516, detach: 519, ritual: 520, link: 533, attack: 549, target: 551, disable: 573,
  fieldOrGrave: 575,
};
const IGNISTERS = new Set<number>([
  C.wizard, C.achichi, C.pikari, C.backup, C.doyon, C.bururu, C.hiyari, C.danmari,
  C.doshin, C.gussari, C.gatchiri, C.kurikurinku, C.linkslayer, C.leviathan,
  C.infant, C.templar, C.arrival, C.allied, C.lightDragon, C.phoenix, C.pegasus, C.golem, C.arrivalToken,
]);
const MATH = new Set<number>([C.circular, C.sigma, C.subtraction]);
const PAWNS = new Set<number>([C.dormouse, C.rabbit, C.chessy, C.march]);
const QUEENS = new Set<number>([C.hearts, C.ransom, C.whiteBinder]);
const MALISS_TRAPS = new Set<number>([C.mtp, C.gwc, C.tb]);
const MALISS = new Set<number>([...PAWNS, ...QUEENS, ...MALISS_TRAPS, C.underground, C.mirror]);
const TAXES = new Set<number>([C.maxx, C.fuwalos, C.purulia, C.meowls]);
const TERMINALS = new Set<number>([
  C.arrival, C.allied, C.singu, C.terahertz, C.firewall, C.hearts, C.heatsoul, C.access, C.laplacian,
]);
const HARD_TERMINALS = new Set<number>([C.arrival, C.allied, C.singu, C.terahertz, C.hearts, C.access]);
const QUICK_LINK = new Set<number>([C.ip, C.soul]);
const FUSION_SOURCES = new Set<number>([C.love, C.sage]);
const NON_MATERIAL = new Set<number>([C.templar, C.allied, C.mtp, C.sp, C.superfactorial, C.witch]);
const ENGINE_EFFECTS: Readonly<Record<number, number>> = {
  44362883: 130, // Branded Fusion
  62962630: 105, // Aluber
  68468459: 115, // Fallen of Albaz
  56465981: 100, // Swordsoul Emergence
  20001443: 100, // Mo Ye's token
  1225009: 105, // Arianna
  92714517: 125, // Big Welcome Labrynth
  34022970: 100, // Ext Ryzeal
  35844557: 105, // Sword Ryzeal
};
const LOW_IMPACT_EFFECTS = new Set([29948294, 32731036, 49238328, C.heatsoul]);
const TARGETED_BACKROW_REMOVAL = new Set([5318639, 43898403, 8267140]); // MST, Twin Twisters, Cosmic Cyclone
const COMMANDS: Readonly<Record<string, Action>> = {
  通常召唤: 'normal', 特殊召唤: 'special', 反转召唤: 'flip', 改变表示形式: 'position',
  覆盖怪兽: 'setMonster', '覆盖魔法／陷阱': 'set', 发动: 'activate', 连锁发动: 'activate',
  攻击: 'attack', 直接攻击: 'attack', 进入战斗阶段: 'battle', '进入主要阶段 2': 'main2',
  结束回合: 'end', '不连锁／继续': 'pass', 洗切手牌: 'shuffle',
};

function fail(reason: string): never { throw new Error('IgnisterPilot: ' + reason); }
const integer = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const type = (c: Card, flag: number) => !!((c.type ?? 0) & flag);
const face = (c: Card) => !!((c.position ?? P.FACE_UP) & P.FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const cyberse = (c: Card) => c.race === CYBERSE;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const originalAttack = (c: Card) => c.baseAttack ?? PRINTED[c.code]?.[2] ?? attack(c);
const attr = (c: Card) => c.attribute ?? 0;
const originalAttr = (c: Card) => PRINTED[c.code]?.[5] ?? attr(c);
const same = (a: Place, b: Place) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const slot = (c: Place) => [c.controller, c.location, c.sequence].join(':');
const isBoss = (c: GuardrailCard) => TERMINALS.has(c.code) && !disabled(c);
const effectIndex = (code: number, desc: number) => code > 0 && Math.floor(desc / 16) === code ? desc % 16 : -1;
const numericDescription = (d: number | string | undefined) =>
  typeof d === 'number' ? d : typeof d === 'string' && /^\d+$/.test(d) ? Number(d) : 0;
const description = (c: Choice) => artworkDescription(c.descriptionId ||
  numericDescription(c.card?.description) || numericDescription(c.label));
const faceMonster = (c: Card) => c.location === L.MZ && face(c);
const ignister = (c: Card) => IGNISTERS.has(c.code);
const smallIgnister = (c: Card) => ignister(c) && (c.level ?? 0) > 0 && c.level! <= 4;
const malissLock = (code: number, index: number) =>
  index === 2 && [C.dormouse, C.rabbit, C.chessy].some(c => c === code);
const rank = <T>(xs: readonly T[], score: (x: T) => number) =>
  xs.map((card, index) => ({ card, index, score: score(card) })).sort((a, b) => b.score - a.score || a.index - b.index);

function facts(c: Card): Card {
  const print = PRINTED[c.code];
  if (!print) return c;
  const [type, level, attack, defense, race, attribute] = print;
  const scale = type & LINK ? { link: level, linkMarker: defense } :
    type & XYZ ? { rank: level, defense } : { level, defense };
  return { type, attack, race, attribute, ...scale, ...c };
}
function cardOf(code: number, location: number = L.MZ, sequence = 0): Card {
  return facts({ code, controller: 0, location, sequence });
}
function point(c: Place): [number, number] {
  const own = c.controller === 0;
  return c.sequence >= 5
    ? [own ? 2 * (c.sequence - 5) + 1 : 3 - 2 * (c.sequence - 5), 1]
    : [own ? c.sequence : 4 - c.sequence, own ? 0 : 2];
}
const ARROWS = [
  [1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0],
  [32, 1, 0], [64, -1, 1], [128, 0, 1], [256, 1, 1],
] as const;
function pointsTo(card: Card, place: Place): boolean {
  if (!faceMonster(card) || !type(card, LINK) || place.location !== L.MZ) return false;
  const [x, y] = point(card), [tx, ty] = point(place), direction = card.controller === 0 ? 1 : -1;
  return ARROWS.some(([bit, dx, dy]) => ((card.linkMarker ?? 0) & bit) &&
    tx === x + direction * dx && ty === y + direction * dy);
}
const MAIN_ZONES = Array.from({ length: 5 }, (_, i) => cardOf(0, L.MZ, i));
const EXTRA_ZONES = [cardOf(0, L.MZ, 5), cardOf(0, L.MZ, 6)];
function empty(place: Place, board: readonly Card[]) {
  const [x, y] = point(place);
  return !board.some(c => c.location === L.MZ && point(c)[0] === x && point(c)[1] === y);
}
const linkedFree = (card: Card, board: readonly Card[]) =>
  MAIN_ZONES.filter(p => empty(p, board) && pointsTo(card, p));

/** Link, tribute and Synchro groups are bounded by the physical field plus hand-material candidates. */
function groups<T>(pool: readonly T[], max: number, visit: (group: readonly T[]) => void) {
  const chosen: T[] = [];
  function step(start: number) {
    visit(chosen);
    if (chosen.length >= max) return;
    for (let i = start; i < pool.length; i++) {
      chosen.push(pool[i]);
      step(i + 1);
      chosen.pop();
    }
  }
  step(0);
}
function linkTotal(cards: readonly Card[], target: number) {
  let sums = 1;
  for (const c of cards) sums = (sums << 1) | (sums << (c.link || 1));
  return !!(sums & 1 << target);
}
const FLOODGATE_BACKROW = new Set<number>([
  30241314, 81674782, 47355498, 73599290, 82732705, 53334471, 90846359, 24207889,
  58921041, 61740673, 23516703, 68462976, 65261141,
]);

class Observation {
  turn = -1;
  cursor = 0;
  chain: Effect[] = [];
  resolving?: Effect;
  intent?: Intent;
  hint = 0;
  hintSource = 0;
  arriving?: Card;
  attacker?: Place;
  defender?: Place;
  private fieldRevision = 0;
  private stalledIsland = -1;
  summonCount = 0;
  normalSummoned = false;
  taxDraws = 0;
  taxedSummons = 0;
  summonsDuringTax = 0;
  taxes = new Map<number, number>();
  negateTarget?: Place & { code: number };
  readonly equips = new Map<string, Place>();
  readonly cannotAttack = new Set<string>();
  used = new Set<number>();
  islandAttributes = new Set<number>();
  impermColumns = new Set<number>();
  private opponentSetColumns = new Set<number>();
  readonly setThisTurn = new Set<number>();
  extraSummoned = new Set<string>();
  cyberseOnly = false;
  cyberseExtraOnly = false;
  cyberseEffectsOnly = false;
  linkExtraOnly = false;
  noSpecial = false;
  oneAttacker = false;
  noDirect = false;
  droll = false;
  impulse = false;
  nonCyberseSummoned = false;
  opponentBanish = false;
  attacked = new Set<string>();
  attackCount = new Map<string, number>();
  doubleAttack = new Set<string>();
  accessAttributes = new Set<number>();
  meetReveal?: Card;
  factorialDestination = 0;
  declinedAttack = new Set<string>();
  readonly sigmaRedirect = new Set<string>();
  private fromHandSpells = new Map<string, number>();
  private origins = new Map<string, number>();
  private pendingSummons: Array<{ card: Card; origin: number; summoner: number }> = [];
  private normal = false;

  private resetChain() {
    this.chain = [];
    this.intent = this.resolving = this.arriving = this.negateTarget = undefined;
    this.hint = this.hintSource = 0;
    this.meetReveal = undefined;
    this.factorialDestination = 0;
  }

  private resetTurn() {
    this.resetChain();
    this.attacker = this.defender = undefined;
    this.stalledIsland = -1;
    this.normalSummoned = false;
    this.summonCount = this.taxDraws = this.taxedSummons = this.summonsDuringTax = 0;
    this.taxes.clear();
    this.used.clear();
    this.islandAttributes.clear();
    this.impermColumns.clear();
    this.setThisTurn.clear();
    this.attacked.clear();
    this.cannotAttack.clear();
    this.attackCount.clear();
    this.doubleAttack.clear();
    this.accessAttributes.clear();
    this.declinedAttack.clear();
    this.cyberseOnly = this.cyberseExtraOnly = this.cyberseEffectsOnly = this.linkExtraOnly = this.noSpecial =
      this.oneAttacker = this.noDirect = this.droll = this.nonCyberseSummoned = this.opponentBanish = false;
    this.pendingSummons = [];
    this.origins.clear();
    this.fromHandSpells.clear();
    this.normal = false;
  }

  cost(origins: readonly number[], special = true) {
    if (this.droll || !origins.length) return 0;
    const count = (code: number) => this.taxes.get(code) ?? 0;
    return (special ? count(C.maxx) : 0) +
      (special && origins.some(x => x === L.DECK || x === L.EXTRA) ? count(C.fuwalos) : 0) +
      (special && origins.some(x => x === L.GY || x === L.BANISHED) ? count(C.meowls) : 0) +
      (origins.includes(L.HAND) ? count(C.purulia) : 0);
  }

  private resolve(e: Effect) {
    const n = effectIndex(e.code, e.desc);
    if (e.code === C.droll) this.droll = true;
    if (e.controller !== 0) {
      if (TAXES.has(e.code)) this.taxes.set(e.code, (this.taxes.get(e.code) ?? 0) + 1);
      if (e.impermColumn !== undefined) this.impermColumns.add(e.impermColumn);
      return;
    }
    if ((e.code === C.island || e.code === C.wizard || e.code === C.transcode) && n === 0 ||
      [C.connect, C.splash, C.magician].some(c => c === e.code) ||
      e.code === C.reborn && e.location !== L.GY) this.cyberseOnly = true;
    if (e.code === C.sigma || e.code === C.subtraction) this.cyberseExtraOnly = true;
    if (e.code === C.meet) this.cyberseEffectsOnly = true;
    if (malissLock(e.code, n)) this.linkExtraOnly = true;
    if (e.code === C.allied && n === 0) this.noSpecial = true;
    if (e.code === C.circular && n === 0) this.oneAttacker = true;
    if (e.code === C.sp && n === 0) this.noDirect = true;
    if (e.code === C.impulse && e.fromHand) this.impulse = true;
  }

  observe(turn: number, messages?: readonly NativeMessage[]) {
    if (messages && messages.length < this.cursor) fail('native history moved backwards');
    const pending = messages?.slice(this.cursor) ?? [];
    if (turn !== this.turn && !pending.some(m => m.opcode === 40)) this.resetTurn();
    if (pending.some(m => !m || typeof m.raw !== 'string' || !/^(?:[\da-f]{2})+$/i.test(m.raw) ||
      parseInt(m.raw.slice(0, 2), 16) !== m.opcode)) fail('malformed native message');
    for (const m of artworkMessages(pending)) {
      const hidden = m.raw.length === 2 && [2, 70, 72, 73, 75, 76].includes(m.opcode);
      if (hidden) {
        if (m.opcode === 72 || m.opcode === 73) this.resolving = undefined;
        continue;
      }
      const b = Uint8Array.from(m.raw.match(/../g)!, x => parseInt(x, 16));
      const sizes: Readonly<Partial<Record<number, number>>> = { 2: 7, 40: 2, 50: 17, 54: 9, 60: 9,
        62: 9, 70: 17, 72: 2, 73: 2, 75: 2, 76: 2, 83: 2, 110: 9 };
      if (b.length < (sizes[m.opcode] ?? 1)) fail('truncated native opcode ' + m.opcode);
      const word = (at: number) => new DataView(b.buffer).getUint32(at, true);
      const place = (at: number): Place => ({ controller: b[at], location: b[at + 1], sequence: b[at + 2] });

      if (m.opcode === 2 && b[2] === 0) {
        if (b[1] === 3) this.hint = word(3);
        if (b[1] === 2 || b[1] === 10) this.hintSource = artworkCode(word(3));
      }
      if (m.opcode === 2 && b[1] === 11 && this.resolving?.code === C.imperm &&
        this.resolving.controller === 1 && this.resolving.location === L.SZ) {
        const col = this.resolving.sequence;
        if (col < 5 && word(3) === 1 << (8 + col)) this.impermColumns.add(4 - col);
      }
      if (m.opcode === 83) {
        if (b.length !== 2 + 4 * b[1]) fail('malformed native target group');
        const e = this.resolving ?? this.chain.at(-1);
        for (let i = 0; e && i < b[1]; i++) e.targets.push(place(2 + i * 4));
      }
      if (m.opcode === 160 && b.length === 10 && b[1] === 0 && b[5] === 6 &&
          artworkDescription(word(6)) === C.update * 16 + 2) this.doubleAttack.add(slot(place(1)));
      if (m.opcode === 110) {
        this.attacker = place(1);
        this.defender = b[6] === L.MZ ? place(5) : undefined;
        if (b[1] === 0) {
          const address = slot(this.attacker);
          this.attacked.add(address);
          this.attackCount.set(address, (this.attackCount.get(address) ?? 0) + 1);
        }
      }
      if (m.opcode === 114) this.attacker = this.defender = undefined;
      if (m.opcode === 93 && b.length >= 9) this.equips.set(slot(place(1)), place(5));
      if (m.opcode === 95 && b.length >= 5) this.equips.delete(slot(place(1)));
      if (m.opcode === 90 && b[1] === 0 && b[2] > 0) this.fieldRevision++;
      if (m.opcode === 54 && b[6] === L.SZ && b[7] < 5)
        (b[5] === 1 ? this.opponentSetColumns : this.setThisTurn).add(b[7]);
      if (m.opcode === 50) {
        const from = place(5), to = place(9), code = word(1) & 0x7fffffff;
        if (from.location === L.SZ && !same(from, to))
          (from.controller === 1 ? this.opponentSetColumns : this.setThisTurn).delete(from.sequence);
        if (to.location === L.SZ && to.sequence < 5 && (b[12] & P.FACE_DOWN))
          (to.controller === 1 ? this.opponentSetColumns : this.setThisTurn).add(to.sequence);
        if (!same(from, to) && [from, to].some(p => p.controller === 0 &&
          (p.location === L.HAND || p.location === L.MZ))) this.fieldRevision++;
        if (from.location === L.SZ) this.fromHandSpells.delete(slot(from));
        if (!same(from, to)) {
          this.equips.delete(slot(from));
          for (const [gear, host] of this.equips) if (same(host, from)) this.equips.delete(gear);
        }
        if (to.location === L.SZ && from.location === L.HAND && (b[12] & P.FACE_UP))
          this.fromHandSpells.set(slot(to), code);
        const access = this.chain.at(-1);
        if (from.controller === 0 && (from.location === L.GY || from.location === L.MZ) && to.location === L.BANISHED &&
            (word(13) & 0x80) && (access?.code === C.access && access.controller === 0 && effectIndex(C.access, access.desc) === 1 ||
            this.intent?.code === C.access && this.intent.index === 1 && !this.resolving)) {
          const attribute = attr(cardOf(code));
          if (attribute) this.accessAttributes.add(attribute);
        }
        if (from.location === L.MZ) {
          const count = this.attackCount.get(slot(from));
          const twice = this.doubleAttack.delete(slot(from));
          this.attackCount.delete(slot(from));
          if (to.location === L.MZ && from.controller === to.controller && b[12] & P.FACE_UP) {
            if (count) this.attackCount.set(slot(to), count);
            if (twice) this.doubleAttack.add(slot(to));
          }
          const redirect = this.sigmaRedirect.delete(slot(from));
          if (redirect && to.location === L.MZ) this.sigmaRedirect.add(slot(to));
          const wasExtra = this.extraSummoned.delete(slot(from));
          if (wasExtra && to.location === L.MZ) this.extraSummoned.add(slot(to));
          const attacked = this.attacked.delete(slot(from));
          if (attacked && to.location === L.MZ && from.controller === to.controller) this.attacked.add(slot(to));
          const noAtk = this.cannotAttack.delete(slot(from));
          if (noAtk && to.location === L.MZ && from.controller === to.controller && (b[12] & P.FACE_UP))
            this.cannotAttack.add(slot(to));
          this.declinedAttack.delete(slot(from));
        }
        if (to.controller === 0 && to.location === L.MZ && !same(from, to))
          this.origins.set(slot(to), from.location);
        if (to.controller === 1 && to.location === L.BANISHED) this.opponentBanish = true;
      }
      if (m.opcode === 60) {
        this.normal = b[5] === 0;
        if (this.normal) this.arriving = { ...cardOf(word(1) & 0x7fffffff), ...place(5) };
      }
      if (m.opcode === 61 && this.normal) {
        this.normalSummoned = true;
        this.summonCount++;
        this.taxDraws += this.cost([L.HAND], false);
        this.normal = false;
      }
      if (m.opcode === 62 && b[5] === 0) {
        if (this.resolving?.controller === 0) this.resolving.summons = (this.resolving.summons ?? 0) + 1;
        const card = { ...cardOf(word(1) & 0x7fffffff), ...place(5) };
        const origin = this.origins.get(slot(card)) ??
          (this.intent?.code === card.code ? this.intent.card?.location : undefined) ?? 0;
        this.origins.delete(slot(card));
        this.pendingSummons.push({ card, origin, summoner: this.resolving?.controller ?? 0 });
        this.arriving = card;
      }
      if (m.opcode === 63 && this.pendingSummons.length) {
        const batch = this.pendingSummons;
        const own = batch.filter(x => x.summoner === 0);
        const draws = this.cost(own.map(x => x.origin));
        this.summonCount += own.length;
        if (this.taxes.size) this.summonsDuringTax += own.length;
        this.taxDraws += draws;
        if (draws) this.taxedSummons += own.length;
        for (const { card, origin, summoner } of batch) {
          if (origin === L.EXTRA) this.extraSummoned.add(slot(card));
          if (card.code === C.sigma && this.resolving?.code === C.sigma) this.sigmaRedirect.add(slot(card));
          if (card.code === C.subtraction && this.resolving?.code === C.subtraction) this.cannotAttack.add(slot(card));
          if (summoner === 0 && card.race && !cyberse(card)) this.nonCyberseSummoned = true;
          if (this.resolving?.code === C.island && origin === L.HAND) {
            this.islandAttributes.add(originalAttr(card));
            this.resolving.islandSummoned = true;
          }
        }
        this.pendingSummons = [];
      }

      for (const e of parseNativeMessages([m])) {
        if (e.kind === 'new_turn') this.resetTurn();
        if (e.kind === 'chain_end') this.resetChain();
        if (e.kind === 'chaining') {
          if (!integer(e.controller, 0, 1) || !e.chainIndex || this.chain.some(x => x.chainIndex === e.chainIndex))
            fail('invalid native chain address');
          const fromHand = e.location === L.HAND ||
            this.intent?.code === e.code && this.intent.card?.location === L.HAND ||
            this.fromHandSpells.get(slot(e)) === e.code;
          const fromSet = e.controller === 1 && e.location === L.SZ && !fromHand && this.opponentSetColumns.delete(e.sequence);
          const impermColumn = fromSet && e.code === C.imperm ? 4 - e.sequence : undefined;
          const desc = e.code === C.sage && e.location === L.GY && effectIndex(e.code, e.desc) < 0 ?
            C.sage * 16 + 1 : e.desc;
          this.chain.push({ ...e, desc, targets: [], fromHand, impermColumn });
          this.fromHandSpells.delete(slot(e));
          if (e.controller === 0) this.used.add(desc || e.code * 16);
          this.hint = this.hintSource = 0;
        }
        if (e.kind === 'chain_solving') {
          this.resolving = this.chain.find(c => c.chainIndex === e.chainIndex);
          this.hint = this.hintSource = 0;
        }
        if (e.kind === 'chain_negated') {
          const link = this.chain.find(c => c.chainIndex === e.chainIndex);
          if (link) link.negated = true;
        }
        if (e.kind === 'chain_solved') {
          const link = this.chain.find(c => c.chainIndex === e.chainIndex);
          if (link && !link.negated && !link.solved) this.resolve(link);
          if (link) {
            if (link.controller === 0 && link.code === C.island && effectIndex(link.code, link.desc) === 0)
              this.stalledIsland = link.islandSummoned ? -1 : this.fieldRevision;
            link.solved = true;
          }
          this.resolving = undefined;
        }
      }
    }
    this.turn = turn;
    if (messages) this.cursor = messages.length;
  }

  hasUsed(code: number, index = 0) { return this.used.has(code * 16 + index); }
  islandStalled() { return this.stalledIsland === this.fieldRevision; }
  impermBlocks(sequence: number) {
    return this.impermColumns.has(sequence) || this.chain.some(e => !e.negated && !e.solved && e.impermColumn === sequence);
  }
}

function variantFor(deck: IgnisterDeck): Variant {
  if (deck.main.some(c => PAWNS.has(c))) return 'maliss';
  if (deck.main.includes(C.circular) || deck.main.includes(C.superfactorial)) return 'mathmech';
  if (deck.extra.includes(C.terahertz)) return 'firewall';
  return 'pure';
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly main: Card[];
  private readonly grave: Card[];
  private readonly banished: Card[];
  private readonly backrow: Card[];
  private readonly foes: Card[];
  private readonly monsters: Card[];
  private readonly foeGrave: Card[];
  private readonly choices: Choice[];
  private readonly own: boolean;
  private readonly battle: boolean;
  private readonly lp: number;
  private readonly hint: number;
  private readonly chains: PublicEffect[];
  private readonly enemy?: PublicEffect;
  private readonly enemyThreat: number;
  private readonly field: Card[];

  constructor(private readonly s: State, private readonly p: Prompt, private readonly obs: Observation,
    private readonly deck: IgnisterDeck, private readonly variant: Variant) {
    const equippedHosts = new Set([...obs.equips.values()].map(slot));
    this.cards = s.cards.map(raw => {
      const c = facts(raw);
      const equippedTo = obs.equips.get(slot(c));
      const equipped = raw.equipped || equippedHosts.has(slot(c));
      return equipped || equippedTo ? { ...c, ...(equipped ? { equipped: true } : {}), ...(equippedTo ? { equippedTo } : {}) } : c;
    });
    const at = (ctrl: number, loc: number) => this.cards.filter(c => c.controller === ctrl && c.location === loc);
    this.hand = at(0, L.HAND);
    this.board = at(0, L.MZ);
    this.main = this.board.filter(c => c.sequence < 5);
    this.grave = at(0, L.GY);
    this.banished = at(0, L.BANISHED);
    this.backrow = at(0, L.SZ);
    this.monsters = at(1, L.MZ);
    this.field = [...this.board, ...this.monsters];
    this.foes = [...this.monsters, ...at(1, L.SZ)];
    this.foeGrave = at(1, L.GY);
    this.choices = [...(p.choices ?? [])];
    if (p.opcode === 11) {
      if (p.toBp && !this.choices.some(c => c.value === 6)) this.choices.push({ label: '进入战斗阶段', value: 6 });
      if (p.toEp && !this.choices.some(c => c.value === 7)) this.choices.push({ label: '结束回合', value: 7 });
    }
    if (p.opcode === 10) {
      if (p.toM2 && !this.choices.some(c => c.value === 2)) this.choices.push({ label: '进入主要阶段 2', value: 2 });
      if (p.toEp && !this.choices.some(c => c.value === 3)) this.choices.push({ label: '结束回合', value: 3 });
    }
    this.own = s.turnPlayer === 0;
    this.battle = s.phase >= 8 && s.phase <= 128;
    this.lp = s.lp[0];
    this.hint = Number(p.hint) || obs.hint;
    this.chains = obs.chain.filter(e => !e.solved && !e.negated).map(e => ({
      card: e.code, effect: effectIndex(e.code, e.desc), owner: e.controller, location: e.location,
      sequence: e.sequence, key: String(e.chainIndex), targets: e.targets,
      disabled: this.cards.some(c => c.controller === e.controller && c.location === e.location &&
        c.sequence === e.sequence && c.code === e.code && disabled(c)),
    }));
    const top = this.chains.at(-1);
    this.enemy = top?.owner === 1 && !top.disabled ? top : undefined;
    this.enemyThreat = this.enemy ? this.interactionValue(this.enemy) : 0;
  }

  private context() { return { cards: this.cards, chains: this.chains, lp: this.s.lp, phase: this.s.phase, turnPlayer: this.s.turnPlayer }; }
  private card(c: Card) { return facts(publicSelectionDetails(c, this.cards)); }
  private has(code: number, cards: readonly Card[] = this.hand) { return cards.some(c => c.code === code); }
  private live(code: number) { return this.board.some(c => c.code === code && face(c) && !disabled(c)); }
  private free() { return 5 - this.main.length; }
  private deckLeft(code: number, extra = false) {
    const section = extra ? L.EXTRA : L.DECK;
    const count = (extra ? this.deck.extra : this.deck.main).filter(c => c === code).length;
    const visible = this.cards.filter(c => c.controller === 0 && c.location === section);
    if (visible.some(c => c.code)) return visible.filter(c => c.code === code).length;
    if (!count) return 0;
    const overlap = this.deck.main.includes(code) && this.deck.extra.includes(code);
    if (overlap) return count;
    const outside = this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== section).length;
    const overlays = this.field.flatMap(c => c.overlays ?? []).filter(c => c === code).length;
    return Math.max(0, count - outside - overlays);
  }
  private extra(code: number) { return this.deckLeft(code, true) > 0; }
  private islandReady() {
    return !this.main.length && !this.obs.noSpecial && !this.obs.islandStalled() &&
      this.hand.some(c => smallIgnister(c) && !this.obs.islandAttributes.has(originalAttr(c)));
  }
  private islandAccess() {
    return this.has(C.island) || this.backrow.some(c => c.code === C.island && !disabled(c));
  }
  private extraCyberse() {
    return this.board.some(c => cyberse(c) && (c.sequence >= 5 || this.obs.extraSummoned.has(slot(c))));
  }
  private setup() {
    return this.board.some(isBoss) ||
      this.has(C.superfactorial, this.backrow) && this.superfactorialPrepared() ||
      this.backrow.some(c => MALISS_TRAPS.has(c.code)) && this.board.some(c => QUEENS.has(c.code)) ||
      this.has(C.danmari, this.grave) && this.board.some(c => (c.link ?? 0) >= 6);
  }
  private mirroredSet(sequence: number) {
    return sequence < 5 && this.foes.some(c => c.location === L.SZ && !face(c) && c.sequence === 4 - sequence);
  }

  private effectSummons(c: Card, n: number): number {
    const { code, location } = c;
    switch (code) {
      case C.templar: {
        if (n === 1) return 1;
        const open = linkedFree(c, this.field).length;
        const infant = this.board.find(x => x.code === C.infant && !disabled(x) && pointsTo(c, x));
        const extraZone = infant && !this.obs.hasUsed(C.infant, 1) &&
          linkedFree(infant, this.field).some(x => !pointsTo(c, x));
        return Math.min(open + Number(!!extraZone), this.templarCandidates().length);
      }
      case C.allied: return n === 0 ? Math.min(linkedFree(c, this.field).length,
        this.grave.filter(x => cyberse(x) && originalAttack(x) === 2300).length) : 0;
      case C.wizard: return n === 0 ? 2 : 0;
      case C.superfactorial: return this.superfactorialLine()?.count === 3 ? 4 : 3;
      case C.gamma: case C.delta: return 2;
      case C.friendship: return n === 0 && location === L.SZ && face(c) ? 1 : 0;
      case C.heatsoul: return n === 1 ? 1 : 0;
      case C.island: return n === 0 && location === L.SZ && face(c) ? 1 : 0;
      case C.connect:
        // The reveal can use a non-DARK card to search without summoning.
        return Number(!this.hand.some(x => cyberse(x) && attr(x) !== DARK));
      case C.achichi: case C.pikari: case C.doyon: return 0;
      case C.backup: case C.hiyari: case C.doshin: case C.gatchiri: case C.kurikurinku:
      case C.danmari: case C.gussari: case C.march: case C.circular: case C.desavewurm:
        return n === 0 ? 1 : 0;
      case C.bururu: case C.golem: case C.lightDragon: case C.singu: case C.firewall: case C.linguriboh:
        return n === (code === C.golem ? 0 : 1) ? 1 : 0;
      case C.dormouse: case C.rabbit: case C.chessy: case C.ransom: case C.whiteBinder: case C.phoenix:
        return n === 2 ? 1 : 0;
      case C.soul: case C.igniter: return n === (code === C.igniter ? 1 : 0) ||
        code === C.soul && n >= 2 ? 1 : 0;
      case C.hearts: return n === 1 ? 1 : 0;
      case C.alembertian: return n === 3 ? 1 : 0;
      case C.reborn: return location === L.GY ? 0 : 1;
      case C.spirit: return location === L.GY ? 0 : 1;
      case C.sidekick: return n === 1 ? 1 : 0;
      case C.challenge: return location === L.SZ && n === 0 && face(c) ? 1 : 0;
      case C.sage: return n === 0 ? 1 : 0;
      case C.transcode: case C.splash: case C.love: case C.ritual:
      case C.show: case C.decoder: case C.dotscaper: case C.exceed: case C.arrival:
      case C.sigma: case C.subtraction: case C.ip: return 1;
      case C.gwc: return n === 3 ? 0 : 1;
      case C.tb: return 1;
      case C.witch: return n === 1 ? 1 : 0;
      case C.magnamhut: case C.druiswurm: return location === L.HAND ? 1 : 0;
      default: return 0;
    }
  }

  private taxRoom() {
    if (!this.own || this.obs.droll || !this.obs.taxes.has(C.maxx)) return Infinity;
    const reserved = this.obs.chain.reduce((total, e) => {
      if (e.controller !== 0 || e.negated || e.solved) return total;
      const c = this.cards.find(x => x.code === e.code && same(x, e)) ?? cardOf(e.code, e.location, e.sequence);
      const index = effectIndex(e.code, e.desc);
      const n = index >= 0 ? index : this.inferEffect(c);
      return total + Math.max(0, this.effectSummons(c, n) - (e.summons ?? 0));
    }, 0);
    const prepared = this.setup() || this.live(C.linguriboh) || this.backrow.some(c =>
      (MALISS_TRAPS.has(c.code) || c.code === C.imperm || c.code === C.impulse) && !face(c));
    const ceiling = this.s.turn === 1 ? prepared ? 2 : 3 : 4;
    return ceiling - this.obs.summonsDuringTax - reserved;
  }

  private tax(score: number, origins: number[], payoff = false, special = true, additionalDraws = 0) {
    const draws = this.obs.cost(origins, special) + additionalDraws;
    if (score <= 0 || !this.own || !draws) return score;
    if (special && this.taxRoom() < 1) return -400;
    if (this.obs.taxDraws + draws > 3) return -180;
    if (this.setup() && !payoff) return -100;
    const allowance = payoff ? 42 : this.obs.taxDraws === 0 ? 108 : 190;
    return score - allowance - (draws - 1) * 100;
  }
  private summon(score: number, origin: number, payoff = false) {
    return this.obs.noSpecial || this.free() <= 0 ? -1000 : this.tax(score, [origin], payoff);
  }
  private allowed(c: Card) {
    if (this.obs.noSpecial || (this.obs.cyberseOnly || this.obs.cyberseExtraOnly && c.location === L.EXTRA) && !cyberse(c)) return false;
    return !(c.location === L.EXTRA && this.obs.linkExtraOnly && !type(c, LINK));
  }
  private mathNames(cards: readonly Card[]) {
    return new Set(cards.filter(c => MATH.has(c.code) && c.level === 4).map(c => c.code)).size;
  }
  private superfactorialLine(names = this.mathNames(this.grave), slots = this.free()) {
    if (names >= 3 && slots >= 3 && this.extra(C.laplacian))
      return { code: C.laplacian, count: 3 };
    if (names >= 2 && slots >= 2 && this.extra(C.alembertian))
      return { code: C.alembertian, count: 2 };
    return undefined;
  }
  private superfactorialPrepared() {
    return !!this.superfactorialLine();
  }
  private malissPay(code: number) {
    const payment = QUEENS.has(code) ? 900 : 300;
    // Match Hare recovers a banished card, including itself, and occupies no zone.
    return this.lp > payment && (code === C.march || this.free() > 0 && !this.obs.noSpecial);
  }
  private banishReward(c: Card) {
    const n = c.code === C.hearts ? 1 : 2;
    if (!(PAWNS.has(c.code) || QUEENS.has(c.code)) || !this.malissPay(c.code) || this.obs.hasUsed(c.code, n)) return 0;
    if (c.code === C.march) return this.obs.droll ? 0 : 14;
    if (this.tax(220, [L.BANISHED], true) <= 0) return 0;
    return QUEENS.has(c.code) ? 211 : 166;
  }
  private hasHarePartner() {
    return [...this.grave, ...this.hand].some(c => c.code !== C.march && PAWNS.has(c.code) && this.banishReward(c) >= 100);
  }
  private spareMalissBanish() {
    return this.board.some(c => MALISS.has(c.code) && !TERMINALS.has(c.code) && face(c) && this.banishReward(c) >= 100);
  }
  private canLinkFromField(code: number, field: readonly Card[]) {
    const rating = cardOf(code).link ?? 0;
    const materials = field.filter(c => c.controller === 0 && faceMonster(c) &&
      Number.isFinite(this.materialValue(c, code)));
    let possible = false;
    groups(materials, rating, group => {
      if (possible || !group.length || !linkTotal(group, rating) || !this.linkRule(code, group)) return;
      const destinations = this.destinations(code, group, field);
      if (code !== C.allied) {
        possible = destinations.length > 0;
        return;
      }
      const remaining = this.afterMaterials(group, field);
      const revivable = [...this.grave, ...group].some(c => cyberse(c) && originalAttack(c) === 2300 &&
        type(c, LINK) && !HARD_TERMINALS.has(c.code));
      possible = destinations.some(p => revivable && linkedFree(p, remaining).length ||
        remaining.some(c => c.controller === 0 && faceMonster(c) && type(c, LINK) &&
          !HARD_TERMINALS.has(c.code) && pointsTo(p, c)));
    });
    return possible;
  }
  private dotscaperRansom(dots: Card) {
    if (!this.extra(C.ransom) || this.obs.hasUsed(C.dotscaper, 0) || this.obs.noSpecial || this.taxRoom() < 1 ||
      !this.board.some(c => faceMonster(c) && PAWNS.has(c.code))) return false;
    const zone = MAIN_ZONES.find(p => empty(p, this.field));
    if (dots.location !== L.MZ && !zone) return false;
    const material = dots.location === L.MZ ? dots : cardOf(dots.code, L.MZ, zone!.sequence);
    const field = dots.location === L.MZ ? this.field : [...this.field, material];
    if (this.canLinkFromField(C.ransom, field)) return true;
    if (this.taxRoom() < 3) return false;
    return [C.linguriboh, C.disciple].some(code => this.extra(code) &&
      this.destinations(code, [material], field).some(p => {
        const after = [...this.afterMaterials([material], field), p];
        const returnZone = MAIN_ZONES.find(q => empty(q, after));
        return returnZone && this.canLinkFromField(C.ransom, [...after, cardOf(C.dotscaper, L.MZ, returnZone.sequence)]);
      }));
  }
  private consumesMalissEntry(group: readonly Card[], destination: number) {
    if (this.variant !== 'maliss' || !this.own || !this.extra(C.ransom) ||
      !group.some(c => PAWNS.has(c.code))) return false;
    const field = this.afterMaterials(group);
    if (field.some(c => c.controller === 0 && faceMonster(c) && (PAWNS.has(c.code) || QUEENS.has(c.code)))) return false;
    if (!this.obs.normalSummoned && this.hand.some(c => PAWNS.has(c.code))) return false;
    if (this.taxRoom() < 3) return true;
    if (this.has(C.wizard) && !this.obs.hasUsed(C.wizard) && cyberse(cardOf(destination)) &&
      field.filter(c => c.controller === 0 && c.sequence < 5).length <= 2 &&
      group.some(c => PAWNS.has(c.code) && attr(c) === DARK)) return false;
    const livePawn = [...this.grave, ...group].some(c => PAWNS.has(c.code) && this.banishReward(c) >= 100);
    return !(livePawn && this.has(C.march) && !this.obs.hasUsed(C.march) ||
      this.has(C.underground) && !this.obs.hasUsed(C.underground) && (livePawn ||
        this.deck.main.some(id => PAWNS.has(id) && this.deckLeft(id) && this.banishReward(cardOf(id)) >= 100)));
  }
  private canSpendCheshireCard(c: Card) {
    if (c.code === C.mtp && !this.has(C.mtp, this.backrow) && !this.deckLeft(C.mtp) &&
      !this.hand.some(x => x.code === C.mtp && !same(c, x))) return false;
    return !PAWNS.has(c.code) || this.banishReward(c) >= 100 || this.board.some(x => PAWNS.has(x.code) && faceMonster(x)) ||
      this.hand.some(x => PAWNS.has(x.code) && !same(c, x) && x.code !== C.chessy);
  }
  private wizardRansomRoute() {
    return this.variant === 'maliss' && this.extra(C.ransom) && this.has(C.wizard) &&
      !this.obs.hasUsed(C.wizard) && !this.obs.noSpecial && this.taxRoom() >= 4;
  }
  private backupRoute() {
    return this.has(C.backup) && !this.obs.hasUsed(C.backup) && (this.extraCyberse() ||
      (this.extra(C.linguriboh) || this.extra(C.disciple)) &&
      this.board.some(x => cyberse(x) && face(x) && (x.level ?? 99) <= 4));
  }
  private malissTrapTargets(c: Card) {
    return (c.location === L.GY && [C.gwc, C.tb].some(code => this.deckLeft(code)) ? 60 : 0) +
      Number(c.code === C.mtp) * 40 - Number(this.has(c.code, this.backrow)) * 120;
  }
  private safeInteractionColumn() {
    return [0, 1, 2, 3, 4].some(sequence => !this.backrow.some(c => c.sequence === sequence) &&
      !this.obs.impermBlocks(sequence) && !this.mirroredSet(sequence));
  }
  private respondingEnemy(code?: number): (Place & { code: number }) | undefined {
    if (this.obs.negateTarget && (!code || [C.imperm, C.veiler, C.danmari, C.sidekick, C.mirror].some(id => id === code)))
      return this.obs.negateTarget;
    if (this.enemy) return { controller: this.enemy.owner, location: this.enemy.location, sequence: this.enemy.sequence ?? 0, code: this.enemy.card };
    if (code) {
      const top = this.chains.at(-1);
      if (top?.owner === 0 && top.card === code) {
        const prev = this.chains.slice(0, -1).findLast(e => e.owner === 1 && !e.disabled);
        if (prev) return { controller: prev.owner, location: prev.location, sequence: prev.sequence ?? 0, code: prev.card };
      }
    }
    return undefined;
  }
  private negate(c: Card, source?: number) {
    if (c.controller === 1 && c.location === L.SZ && face(c) && !disabled(c)) {
      const resp = this.respondingEnemy(source);
      const isResolvingSource = resp?.code === c.code && resp.controller === c.controller &&
        resp.location === c.location && resp.sequence === c.sequence;
      if (FLOODGATE_BACKROW.has(c.code)) return isResolvingSource ? Math.max(130, 45 + this.enemyThreat) : 130;
      const persistent = Boolean((c.type ?? 0) & (0x20000 | 0x40000 | 0x80000));
      const rem = this.removal(c, 'destroy', true);
      if (isResolvingSource) return Math.max(rem > 0 ? rem : 0, 45 + this.enemyThreat);
      return persistent && rem > 0 ? Math.max(65, rem) : 0;
    }
    const value = publicNegationTargetValue(c, { ...this.context(), targeted: true });
    const resp = this.respondingEnemy(source);
    const isResolvingSource = resp?.code === c.code && resp.controller === c.controller &&
      resp.location === c.location && resp.sequence === c.sequence;
    return isResolvingSource && face(c) && !disabled(c) && publicMonsterTargetable(c, this.context())
      ? Math.max(value, 45 + this.enemyThreat) : value;
  }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (c.controller !== 1) return -Infinity;
    if (c.location === L.GY) return publicGraveRemovalValue(c, { ...this.context(), mode, targeted });
    return publicFieldRemovalValue(c, undefined, { ...this.context(), mode, targeted });
  }
  private canRemove(mode: RemovalMode = 'destroy', cards: Card[] = this.foes, targeted = true) {
    return cards.some(c => this.removal(c, mode, targeted) > 0);
  }
  private threatened(c: Card) { return this.chains.some(e => e.owner === 1 && e.targets?.some(t => same(c, t))); }
  private revival(c: Card, source: number) {
    if (!this.allowed(c) || c.controller !== 0) return -Infinity;
    if (source === C.templar) return 75 - Number(c.code === C.danmari) * 45 + (c.level ?? 0) * 2;
    if (source === C.allied) return (type(c, LINK) ? 180 : 30) +
      (c.code === C.templar ? 60 : c.code === C.ransom ? 45 : c.code === C.phoenix ? 25 : 0);
    return this.handValue(c) + (c.link ?? 0) * 22 + Number(isBoss(c)) * 75 - Number(c.code === C.danmari) * 95;
  }
  private materialValue(c: Card, destination: number) {
    if (c.controller !== 0) return -Infinity;
    if (c.location === L.MZ && (HARD_TERMINALS.has(c.code) || isBoss(c) && destination !== C.singu &&
      destination !== C.allied && destination !== C.access && destination !== C.arrival)) return -Infinity;
    let score = 110 - attack(c) / 100 - (c.link ?? 0) * 8;
    if (disabled(c)) score += 36;
    if (c.code === C.decoder && !this.obs.hasUsed(C.decoder) && (cardOf(destination).link ?? 0) >= 3) score += 110;
    if (c.code === C.doyon && type(cardOf(destination), LINK) && !this.obs.hasUsed(C.doyon, 1)) score += 40;
    if (c.code === C.igniter && type(cardOf(destination), LINK) && !this.obs.hasUsed(C.igniter, 2)) score += 55;
    if (MATH.has(c.code) && this.deck.main.includes(C.superfactorial) && !this.has(c.code, this.grave)) {
      const redirected = c.code === C.sigma && this.obs.sigmaRedirect.has(slot(c));
      if (type(cardOf(destination), LINK)) score += redirected ? -75 : 45;
      if (type(cardOf(destination), XYZ) && redirected) score += 100;
    }
    if (c.code === C.templar && !this.obs.hasUsed(C.templar) && this.templarCandidates().length && destination !== C.arrival)
      score -= 145;
    if (c.code === C.templar && destination === C.allied && this.obs.hasUsed(C.templar)) score += 60;
    if (c.code === C.ransom && destination === C.allied) score += 80;
    if (c.code === C.ransom && destination === C.hearts) score -= 190;
    if (c.code === C.dotscaper && (destination === C.linguriboh || destination === C.disciple) &&
      !this.obs.hasUsed(C.dotscaper, 0)) score += 175;
    score -= this.arrivalAttributeCost(c, destination);
    if (c.code === C.update && destination === C.access && this.s.turn > 1 && this.s.phase < MAIN2) score += 170;
    if (c.code === C.linkslayer && c.location === L.HAND) score -= this.canRemove() ? 5 : 40;
    if (c.code === C.magician && c.location === L.HAND) score += 75;
    return score;
  }
  private templarCandidates(cards = this.grave) {
    return cards.filter(smallIgnister);
  }
  private afterMaterials(group: readonly Card[], field: readonly Card[] = this.field) {
    return field.filter(c => !group.some(x => x.location === L.MZ && same(x, c)));
  }
  private destinations(code: number, group: readonly Card[], field: readonly Card[] = this.field) {
    const rest = this.afterMaterials(group, field);
    const extra = rest.some(c => c.controller === 0 && c.sequence >= 5) ? [] :
      EXTRA_ZONES.filter(p => empty(p, rest));
    const main = MAIN_ZONES.filter(p => empty(p, rest) && rest.some(c => pointsTo(c, p)));
    return [...extra, ...main].map(p => ({ ...p, code, type: cardOf(code).type, linkMarker: cardOf(code).linkMarker }));
  }
  private templarRevivals(knight: Card, group: readonly Card[]) {
    if (this.obs.hasUsed(C.templar) || this.obs.noSpecial || this.taxRoom() < 3) return 0;
    const field = this.afterMaterials(group).filter(c => !same(c, knight));
    const board = field.filter(c => c.controller === 0);
    const open = linkedFree(knight, field);
    if (open.length < 2) return 0;
    const grave = [...this.grave, ...group.filter(c => c.location === L.MZ && !type(c, LINK))];
    const targets = this.templarCandidates(grave).length;
    if (!targets) return 0;
    const hand = this.hand.filter(c => !group.some(x => same(c, x)));
    const available = (id: number) => this.has(id, hand) && !this.obs.hasUsed(id);
    const freshIslandBody = hand.some(c => smallIgnister(c) && !this.obs.islandAttributes.has(originalAttr(c)));
    const direct = available(C.exceed) || available(C.backup) || available(C.hiyari) || available(C.doshin) ||
      [C.reborn, C.spirit].some(available) ||
      !board.some(c => c.sequence < 5) && freshIslandBody && this.islandAccess() && !this.obs.islandStalled();
    const free = MAIN_ZONES.filter(p => !same(p, knight) && empty(p, field)).length;
    const wizard = available(C.wizard) && free >= 2 && grave.some(c => cyberse(c) && attr(c) === DARK && !type(c, LINK));
    const infant = this.extra(C.infant) && (board.some(c => faceMonster(c) && smallIgnister(c)) ||
      !this.obs.normalSummoned && hand.some(c => smallIgnister(c) && this.normal(c) > 0));
    const kurikurinku = available(C.kurikurinku) && board.some(c => ignister(c) && !isBoss(c) && disabled(c) &&
      this.arrivalAttributeCost(c, C.kurikurinku) === 0);
    const gatchiri = available(C.gatchiri) && board.some(c => cyberse(c) && type(c, EFFECT) && !disabled(c) && !isBoss(c));
    if (!(direct || wizard || infant || kurikurinku || gatchiri)) return 0;
    const arrowCost = infant && open.some(p => linkedFree(cardOf(C.infant, L.MZ, p.sequence), field)
      .some(to => !pointsTo(knight, to))) ? 0 : wizard && !direct && !infant ? Math.max(1, 2 - (free - open.length)) : 1;
    return Math.min(targets, open.length - arrowCost);
  }
  private arrivalAttributeCost(c: Card, destination: number) {
    if (!this.own || !faceMonster(c) || !this.extra(C.arrival) || destination === C.arrival || !this.live(C.templar) ||
      !attr(c) || attr(c) === DARK || attr(c) === attr(cardOf(destination))) return 0;
    return this.board.some(x => !same(c, x) && faceMonster(x) && attr(x) === attr(c)) ? 0 : 180;
  }
  private defendedArrival(group: readonly Card[]) {
    return this.has(C.danmari, this.grave) || this.backrow.some(c => c.code === C.imperm && !face(c)) ||
      this.board.some(c => !group.some(x => same(c, x)) &&
        (c.code === C.terahertz && this.has(C.desavewurm, this.grave) || c.code === C.hearts &&
          this.banished.some(x => MALISS.has(x.code) && face(x))));
  }
  private linkRule(code: number, g: readonly Card[]) {
    const fromHand = g.filter(c => c.location === L.HAND);
    if (fromHand.length > 1 || fromHand.some(c => c.code === C.linkslayer
      ? !IGNISTERS.has(code) || !g.some(m => m.location === L.MZ && cyberse(m))
      : c.code !== C.magician || !cyberse(cardOf(code)) || !g.some(m => m.location === L.MZ && type(m, LINK)))) return false;
    switch (code) {
      case C.infant: return g.length === 1 && ignister(g[0]) && !type(g[0], LINK);
      case C.decoder: case C.linguriboh: case C.disciple: return g.length === 1 && cyberse(g[0]) && (g[0].level ?? 99) <= 4;
      case C.spider: return g.length === 1 && !type(g[0], EFFECT) && faceMonster(g[0]);
      case C.almiraj: return g.length === 1 && faceMonster(g[0]) && !this.obs.extraSummoned.has(slot(g[0])) && attack(g[0]) <= 1000;
      case C.templar: return g.length === 3 && new Set(g.map(c => c.code)).size === 3;
      case C.arrival: return (g.length >= 4 || g.length === 3 && this.defendedArrival(g)) && g.length <= 6 && g.every(c => attr(c) > 0) &&
        new Set(g.map(attr)).size === g.length;
      case C.ransom: return g.length >= 2 && g.some(c => MALISS.has(c.code));
      case C.hearts: case C.whiteBinder: return g.length === 3 && g.some(c => MALISS.has(c.code));
      case C.splash: case C.phoenix: return g.length >= 2 && g.every(cyberse);
      case C.wicckid: return g.length === 2 && g.every(cyberse);
      case C.terahertz: return g.length >= 3 && g.every(cyberse);
      case C.heatsoul: return g.length >= 2 && g.every(cyberse) && new Set(g.map(attr)).size === g.length;
      case C.transcode: case C.access: return g.length >= 2 && g.every(c => type(c, EFFECT));
      case C.allied: case C.singu: return g.length >= 3 && g.every(c => type(c, EFFECT));
      case C.ip: return g.length === 2 && g.every(c => !type(c, LINK));
      case C.sp: return g.length === 2 && g.every(c => type(c, EFFECT));
      case C.witch: return g.length === 2 && g[0].race === g[1].race;
      case C.lizard: return g.length === 2 && g[0].code !== g[1].code;
      case C.update: return g.length === 2 && g.every(c => cyberse(c) && (c.level ?? 0) >= 2);
      case C.firewall: return g.length >= 2;
      default: return fail('unmapped Link procedure ' + code);
    }
  }
  private linkPlan(code: number, pool: readonly Card[], selected: readonly Card[] = [], required?: Card,
    min = 1, max = cardOf(code).link ?? 6): Plan | undefined {
    const link = cardOf(code).link;
    if (!link || selected.some(c => !Number.isFinite(this.materialValue(c, code)))) return;
    const valid = pool.filter(c => c.controller === 0 && (faceMonster(c) || c.location === L.HAND &&
      (c.code === C.linkslayer || c.code === C.magician)) && Number.isFinite(this.materialValue(c, code)));
    let best: Plan | undefined;
    groups(valid, Math.max(0, Math.min(link, max) - selected.length), rest => {
      const g = [...selected, ...rest];
      if (!g.length || g.length < min || required && !g.some(c => same(c, required)) ||
        !linkTotal(g, link) || !this.linkRule(code, g)) return;
      if ([C.witch, C.wicckid, C.lizard, C.sp, C.ip].some(id => id === code) && this.consumesMalissEntry(g, code)) return;
      const places = this.destinations(code, g);
      if (!places.length) return;
      const graveAttributes = code === C.templar && this.extra(C.arrival)
        ? new Set(this.templarCandidates([...this.grave, ...g]).map(attr).filter(a => a !== DARK)).size : 0;
      const preservesAllied = code === C.hearts && this.extra(C.allied) && places.some(p =>
        this.canLinkFromField(C.allied, [...this.afterMaterials(g), p]));
      const score = g.reduce((n, c) => n + this.materialValue(c, code) - 115, 0) +
        Math.max(...places.map(p => this.linkPlaceValue(p, code, g))) + graveAttributes * 45 +
        (code === C.arrival ? g.length * 400 : 0) + Number(preservesAllied) * 275;
      if (!best || score > best.score) best = { cards: g, score };
    });
    return best;
  }
  private linkPlaceValue(p: Card, code: number, group: readonly Card[] = []) {
    const board = this.field.filter(c => !same(c, p) && !group.some(x => x.location === L.MZ && same(x, c)));
    const open = linkedFree(p, board);
    let score = (p.sequence >= 5 ? 22 : 0) + open.length * 14;
    if (code === C.templar) {
      const edge = open.some(x => x.sequence > 0 && !open.some(y => y.sequence === x.sequence - 1) &&
        empty(cardOf(0, L.MZ, x.sequence - 1), board));
      score += open.length * 48 + Number(edge && this.extra(C.infant)) * 32 + this.templarRevivals(p, group) * 110;
    }
    if (code === C.infant) {
      const knight = board.find(c => c.controller === 0 && c.code === C.templar && !disabled(c));
      if (knight && pointsTo(knight, p) && this.templarCandidates().length >= 2) {
        score += 90;
        if (open.some(x => !pointsTo(knight, x))) score += 90;
      }
    }
    if (code === C.allied || code === C.hearts) {
      const linked = board.filter(c => c.controller === 0 && pointsTo(p, c) && (code === C.hearts || type(c, LINK)));
      score += linked.length * 22;
    }
    if ([C.splash, C.transcode, C.wicckid].some(c => c === code)) score += open.length * 14;
    return score;
  }

  private handValue(c: Card) {
    const duplicate = this.hand.filter(h => h.code === c.code).length;
    let value = 55;
    switch (c.code) {
      case C.island: value = this.islandAccess() && !this.has(C.island) ? 38 : 148; break;
      case C.circular: value = this.obs.hasUsed(C.circular) ? 55 : this.deckLeft(C.sigma) ? 210 : 165; break;
      case C.dormouse: value = this.obs.hasUsed(C.dormouse) ? 55 : 198; break;
      case C.rabbit: value = [...MALISS_TRAPS].some(x => this.deckLeft(x)) && !this.obs.hasUsed(C.rabbit) ? 175 : 80; break;
      case C.chessy: value = this.hand.some(h => h.code !== c.code && MALISS.has(h.code)) ? 140 : 72; break;
      case C.march: value = this.hasHarePartner() && !this.obs.hasUsed(C.march) ? 197 : 103; break;
      case C.underground: value = 170; break;
      case C.mtp: case C.gwc: case C.tb: value = 148; break;
      case C.achichi: value = this.obs.hasUsed(C.achichi) ? 75 : 172; break;
      case C.pikari: value = this.obs.hasUsed(C.pikari) ? 75 : this.islandAccess() ? 148 : 178; break;
      case C.backup: value = this.obs.hasUsed(C.backup) ? 70 : this.extraCyberse() || this.extra(C.infant) || this.variant === 'maliss' ? 190 : 141; break;
      case C.wizard: value = !this.obs.hasUsed(C.wizard) && this.grave.some(g => cyberse(g) && !type(g, LINK) && attr(g) === DARK) ? 207 : 99; break;
      case C.doyon: value = this.grave.some(ignister) ? 163 : 94; break;
      case C.bururu: value = this.has(C.danmari, this.grave) || !this.deckLeft(C.danmari) ? 123 : 151; break;
      case C.hiyari: case C.doshin: case C.gatchiri: value = this.board.some(ignister) ? 157 : 85; break;
      case C.exceed: value = this.deckLeft(C.exceed) ? 148 : 82; break;
      case C.linkslayer: value = this.canRemove() ? 145 : 70; break;
      case C.reborn: case C.spirit: value = this.grave.some(ignister) ? 156 : 80; break;
      case C.meet: case C.mining: value = this.obs.droll ? 30 : 141; break;
      case C.connect: value = this.hand.some(h => cyberse(h) && attr(h) === DARK) ? 171 : 102; break;
      case C.superfactorial: value = this.mathNames([...this.grave, ...this.board]) >= 2 ? 190 : 120; break;
      case C.danmari: case C.pegasus: case C.desavewurm: case C.dotscaper: value = 20; break;
      case C.ash: case C.imperm: case C.veiler: case C.maxx: case C.fuwalos: case C.droll: case C.impulse:
        value = 120; break;
    }
    return value - Math.max(0, duplicate - Number(this.has(c.code))) * 10;
  }
  private search(c: Card, source: number) {
    let score = this.handValue(c) - Number(this.has(c.code)) * 105;
    if (source === C.achichi && c.code === C.pikari && !this.islandAccess() && !this.extra(C.infant)) score += 120;
    if (source === C.achichi && c.code === C.backup && !this.obs.hasUsed(C.backup)) score += 28;
    if (source === C.backup && c.code === C.wizard && !this.obs.hasUsed(C.wizard) &&
      this.board.some(g => cyberse(g) && !type(g, LINK) && attr(g) === DARK)) score += 30;
    if (c.code === C.island && !this.islandAccess()) score += this.extra(C.infant) && this.deckLeft(C.island) === 1 ? 4 : 105;
    if (c.code === C.superfactorial && !this.has(C.superfactorial, this.backrow)) score += 190;
    if (c.code === C.meet && !this.board.length && !this.hand.some(h => smallIgnister(h) && this.handValue(h) > 140)) score += 70;
    if (c.code === C.sigma && this.has(C.circular) && !this.has(C.sigma, this.grave)) score -= 70;
    if (c.code === C.subtraction && this.has(C.circular, this.grave) && this.has(C.sigma, this.grave)) score += 200;
    if (source === C.igniter && c.code === C.sidekick) score += 170;
    if (source === C.rabbit && c.code === C.mtp) score += 220;
    if ([C.mtp, C.mirror, C.backup].some(x => x === source) && c.code === C.march &&
      !this.obs.hasUsed(C.march) && !this.has(C.march)) {
      // Hare immediately turns a live hand/GY pawn into two bodies, even after the normal summon.
      score += this.hasHarePartner() ? 260 : 15;
    }
    if (source === C.mtp && c.code === C.chessy && this.obs.normalSummoned && !this.extraCyberse())
      score -= 65;
    if (source === C.terra && this.variant === 'maliss' && c.code === C.underground) score += 100;
    return score;
  }
  private dump(c: Card, source: number) {
    if (this.has(c.code, this.grave)) return 10;
    if (source === C.circular) return c.code === C.sigma ? 300 : c.code === C.subtraction ? 210 : 0;
    if (source === C.terahertz) {
      if (c.code === C.desavewurm) return this.has(C.desavewurm, this.banished) ? 20 : 340;
      if (c.code === C.pegasus) return 285;
      if (c.code === C.danmari) return this.board.some(x => (x.link ?? 0) >= 6) ? 330 : 225;
    }
    if (c.code === C.dotscaper && !this.obs.hasUsed(C.dotscaper)) return this.free() > 0 ? 290 : 160;
    if (c.code === C.danmari) return 270;
    if (c.code === C.sigma && !this.obs.hasUsed(C.sigma)) return 230;
    if (c.code === C.doyon && !this.obs.hasUsed(C.doyon, 1)) return 165;
    if (c.code === C.wizard && this.variant === 'maliss') return 139;
    return this.handValue(c) / 2;
  }
  private discard(c: Card, source: number) {
    if (c.code === C.dotscaper && !this.obs.hasUsed(C.dotscaper)) return 260;
    if (c.code === C.danmari && !this.has(C.danmari, this.grave)) return 235;
    if (c.code === C.sigma && !this.obs.hasUsed(C.sigma)) return 215;
    if (c.code === C.magician && source !== C.allure) return 210;
    if (source === C.allure && MALISS.has(c.code)) return 120 + this.banishReward(c);
    if (this.hand.filter(x => x.code === c.code).length > 1) return 195 - this.handValue(c) / 3;
    return 170 - this.handValue(c);
  }
  private normal(c: Card) {
    const guard = guardNormalSummon(c.code, c.level ?? 0);
    if (guard !== undefined) return guard;
    if (c.code === C.dormouse && !this.obs.hasUsed(C.dormouse) &&
      this.deck.main.some(id => id !== C.dormouse && PAWNS.has(id) && this.deckLeft(id) &&
        this.banishReward(cardOf(id)) >= 100)) return this.obs.taxes.size && this.has(C.rabbit) ? 180 : 249;
    if (c.code === C.rabbit && [...MALISS_TRAPS].some(id => this.deckLeft(id)) && !this.obs.hasUsed(C.rabbit)) return 225;
    if (c.code === C.chessy && !this.obs.hasUsed(C.chessy) &&
      this.hand.some(x => PAWNS.has(x.code) && x.code !== C.chessy && x.code !== C.march && this.banishReward(x) >= 100))
      return 240;
    if (this.islandReady() && this.islandAccess() && this.board.length) return -50;
    if (this.variant === 'maliss' && c.code === C.dotscaper && this.dotscaperRansom(c)) return 289;
    if (PAWNS.has(c.code) && !this.board.length && this.wizardRansomRoute() &&
      (this.extra(C.linguriboh) || this.extra(C.disciple))) return 230;
    if (c.code === C.dotscaper && !this.obs.hasUsed(C.dotscaper) && !this.board.length && this.extra(C.disciple)) return 169;
    if (c.code === C.chessy && this.hand.some(h => h.code !== c.code && MALISS.has(h.code))) return 160;
    if (this.variant === 'maliss' && PAWNS.has(c.code) && !this.setup() && this.board.some(x => type(x, LINK))) return 139;
    if (c.code === C.achichi && !this.obs.hasUsed(C.achichi) && !this.obs.droll) return 240;
    if (c.code === C.pikari && !this.obs.hasUsed(C.pikari) && !this.obs.droll) return this.islandAccess() ? 210 : 236;
    if (c.code === C.backup && !this.obs.hasUsed(C.backup, 1) && !this.obs.droll) return this.extraCyberse() ? 81 : 205;
    if (c.code === C.doyon && this.grave.some(ignister) && !this.obs.hasUsed(C.doyon)) return 187;
    if (c.code === C.bururu && this.deckLeft(C.danmari) && !this.has(C.danmari, this.grave)) return 155;
    if (MATH.has(c.code) && this.hand.some(h => MATH.has(h.code) && h.code !== c.code)) return 140;
    if (!this.board.length && smallIgnister(c) && this.extra(C.infant)) return 110;
    if (this.board.length && cyberse(c) && !this.setup() && c.code !== C.danmari) return 90;
    return -60;
  }
  private special(c: Card, required?: Card) {
    if (!this.allowed(c)) return -1000;
    const guard = guardTurnOneExtraSummon(c.code, this.s.turn);
    if (guard !== undefined && c.location === L.EXTRA) return guard;
    if (c.location !== L.EXTRA) {
      if (c.code === C.magnamhut || c.code === C.druiswurm) return this.bystialSummon(c);
      return fail('unmapped non-Extra special summon ' + c.code);
    }
    if (type(c, LINK)) {
      const plan = this.linkPlan(c.code, [...this.board, ...this.hand], [], required);
      if (!plan) return -500;
      const group = plan.cards;
      const after = this.board.filter(x => !group.some(g => same(g, x)));
      const remainingMain = after.some(c => c.sequence < 5);
      const places = this.destinations(c.code, group);
      const opens = Math.max(...places.map(p => linkedFree(p, this.field.filter(x => !group.some(g => same(g, x)))).length));
      const payoff = [C.arrival, C.allied, C.singu, C.terahertz, C.hearts, C.heatsoul, C.sp, C.linguriboh,
        C.firewall, C.access, C.whiteBinder].some(x => x === c.code);
      let score: number;
      switch (c.code) {
        case C.infant: {
          const island = this.deckLeft(C.island) && !this.islandAccess() && !this.obs.hasUsed(C.infant) && !this.obs.droll;
          const knight = after.find(x => x.code === C.templar && !disabled(x));
          const trigger = knight && !this.obs.hasUsed(C.templar) &&
            places.some(p => pointsTo(knight, p)) && this.templarCandidates([...this.grave, ...group]).length >= 2;
          const moveOpensThird = trigger && this.templarCandidates([...this.grave, ...group]).length >= 3 &&
            places.some(p => pointsTo(knight, p) && linkedFree(p, this.afterMaterials(group)).some(q => !pointsTo(knight, q)));
          score = moveOpensThird ? 352 : trigger ? 277 : island ? 290 :
            !remainingMain && this.islandAccess() && this.hand.some(h => smallIgnister(h) && !this.obs.islandAttributes.has(originalAttr(h))) ? 248 :
              !this.extraCyberse() && this.hand.some(x => x.code === C.backup || x.code === C.wizard) ? 200 : -95;
          break;
        }
        case C.templar: {
          const revivals = Math.max(...places.map(p => this.templarRevivals(p, group)));
          if (!revivals && (this.s.turn === 1 || !this.monsters.some(x => this.battleValue(c, x) > 0))) return -400;
          score = revivals >= 2 ? 302 : revivals ? 262 : 125;
          break;
        }
        case C.arrival:
          score = group.length === 3 ? 365 : this.variant === 'pure' ? 460 : this.has(C.danmari, this.grave) ? 436 : 384;
          score += Math.max(0, group.length - 4) * 25; break;
        case C.terahertz: score = this.extra(C.desavewurm) || this.extra(C.pegasus) ? 408 : 305; break;
        case C.singu: score = new Set([...this.grave, ...after].filter(x => type(x, FUSION | RITUAL | SYNCHRO | XYZ))
          .map(x => (x.type ?? 0) & (FUSION | RITUAL | SYNCHRO | XYZ))).size ? 422 : 282; break;
        case C.allied: {
          const graveLinks = [...this.grave, ...group].some(x => type(x, LINK) && cyberse(x) && originalAttack(x) === 2300);
          const fodder = after.some(x => type(x, LINK) && places.some(p => pointsTo(p, x)));
          score = (graveLinks && opens > 0 || fodder) ? 395 : 252;
          // Keep the route through Templar open if a larger revive is still pending.
          if (group.some(x => x.code === C.templar) && !this.obs.hasUsed(C.templar) &&
            this.templarCandidates().length > 1 && this.extra(C.infant)) score -= 190;
          if (this.variant === 'maliss' && this.s.turn === 1 && !this.obs.taxes.size && this.extra(C.hearts) &&
            group.some(x => x.code === C.ransom) && (this.backupRoute() ||
              !this.obs.normalSummoned && this.hand.some(x => PAWNS.has(x.code)))) score -= 225;
          break;
        }
        case C.heatsoul: score = this.lp > 1000 && !this.obs.droll ? 236 : 118; break;
        case C.splash: score = !this.obs.hasUsed(C.splash) && this.free() + group.filter(x => x.sequence < 5).length > 0 &&
          [...this.grave, ...group].some(x => cyberse(x) && !type(x, LINK)) ? 234 : -60; break;
        case C.transcode: score = !this.obs.hasUsed(C.transcode) && !this.obs.nonCyberseSummoned && opens &&
          [...this.grave, ...group].some(x => type(x, LINK) && cyberse(x) && (x.link ?? 0) <= 3) ? 256 : 105; break;
        case C.wicckid: score = !this.obs.hasUsed(C.wicckid) && !this.obs.droll && opens &&
          (this.deckLeft(C.backup) || this.deckLeft(C.bururu)) && (this.hand.some(c => c.code === C.backup || c.code === C.wizard ||
            c.code === C.exceed || c.code === C.circular || PAWNS.has(c.code)) || this.variant === 'maliss') ? 222 : 40; break;
        case C.decoder: score = !this.obs.hasUsed(C.decoder) && !this.live(C.decoder) &&
          (this.board.length >= 2 || this.hand.some(x => x.code === C.backup || x.code === C.wizard)) ? 194 : -55; break;
        case C.firewall: score = this.variant === 'maliss' || this.variant === 'mathmech' ?
          places.some(p => after.some(x => pointsTo(p, x) && pointsTo(x, p))) ? 305 : 187 : 100; break;
        case C.ransom: score = !this.obs.hasUsed(C.ransom) && this.deckLeft(C.underground) &&
          !this.has(C.underground) && !this.has(C.underground, this.backrow) ? 350 :
          this.extra(C.hearts) && (after.length > 1 || this.hasHarePartner()) ? 340 : 285; break;
        case C.hearts: score = this.banished.some(x => MALISS.has(x.code) && face(x)) ? 450 :
          this.s.turn === 1 && group.some(x => x.code === C.ransom) ? 263 : 302; break;
        case C.whiteBinder: score = this.deckLeft(C.gwc) || this.deckLeft(C.mtp) ||
          this.grave.some(x => MALISS_TRAPS.has(x.code)) ? 422 : 301; break;
        case C.disciple: case C.almiraj: case C.linguriboh: case C.spider:
          if ((c.code === C.linguriboh || c.code === C.disciple) && this.wizardRansomRoute() &&
            group.some(x => PAWNS.has(x.code)) && after.filter(x => x.sequence < 5).length <= 2) {
            score = 242;
            break;
          }
          score = this.variant === 'maliss' && c.code === C.linguriboh && this.extra(C.ransom) &&
            group.some(x => PAWNS.has(x.code)) && after.some(x => PAWNS.has(x.code)) &&
            (this.has(C.backup) || this.hand.some(x => PAWNS.has(x.code)) || this.backrow.some(x => MALISS_TRAPS.has(x.code))) &&
            !this.obs.taxes.size ? 230 : !this.extraCyberse() && this.has(C.backup) ? 223 :
            group.some(x => x.code === C.dotscaper && !this.obs.hasUsed(C.dotscaper)) ? 228 :
              c.code === C.linguriboh && !this.setup() ? 140 : -76; break;
        case C.witch: score = this.deckLeft(C.magician) && !this.obs.hasUsed(C.witch) ? 252 :
          this.grave.some(c => MALISS.has(c.code)) && this.canRemove() ? 198 : 45; break;
        case C.ip: score = this.extra(C.sp) && !this.obs.cyberseOnly && !this.setup() ? 148 : 55; break;
        case C.sp:
          score = this.canRemove('banish', [...this.foes, ...this.foeGrave]) ? 316 : 144;
          if (this.variant === 'maliss' && this.own && this.s.turn === 1 && !this.foes.length &&
            this.extra(C.ransom) && group.some(x => PAWNS.has(x.code))) score -= 170;
          break;
        case C.lizard: score = this.foeGrave.length && this.canRemove() ? 170 : -50; break;
        case C.phoenix: score = this.s.turn > 1 && this.monsters.some(x =>
          this.battleValue({ ...c, attack: attack(c) + 200 }, x) > 0) ? 296 : 78; break;
        case C.update: score = this.s.turn > 1 && this.extra(C.access) && (after.some(x => (x.link ?? 0) >= 3) ||
          this.extra(C.transcode)) ? 346 : -40; break;
        case C.access: score = this.s.turn > 1 ? 372 + Number(group.some(x => x.code === C.update)) * 140 +
          Number(this.canRemove()) * 50 : -200; break;
        default: return fail('unmapped Link strategy ' + c.code);
      }
      if (this.variant === 'maliss' && [C.linguriboh, C.disciple, C.almiraj, C.spider].some(id => id === c.code) &&
        this.consumesMalissEntry(group, c.code) && !this.obs.normalSummoned &&
        this.hand.some(x => x.code === C.dotscaper && this.dotscaperRansom(x))) return -180;
      // Link plans only use finite-cost groups. Prefer a route that gives up fewer live resources.
      return this.tax(score + Math.max(-65, Math.min(24, plan.score / 16)), [L.EXTRA], payoff);
    }
    if (type(c, XYZ | SYNCHRO)) {
      const plan = this.nonLinkPlan(c.code, this.board);
      if (!plan) return -400;
      const values: Readonly<Partial<Record<number, number>>> = {
        [C.igniter]: this.extra(C.saber) && this.deckLeft(C.sage) ? 278 : this.extra(C.allied) ? 199 : 113,
        [C.saber]: this.grave.some(ignister) || this.extra(C.desavewurm) ? 230 : 145,
        [C.pegasus]: this.foes.some(x => x.location === L.SZ) ? 297 : this.setup() ? -40 : 95,
        [C.lightDragon]: this.monsters.some(x => face(x) && this.removal(x, 'destroy', false) > 0) ? 329 :
          this.setup() ? -70 : 155,
        [C.alembertian]: plan.cards.some(x => x.code === C.sigma && this.obs.sigmaRedirect.has(slot(x))) &&
          !this.has(C.sigma, this.grave) && (this.has(C.superfactorial) || this.has(C.superfactorial, this.backrow))
          ? 345 : this.deckLeft(C.circular) && !this.has(C.circular) ||
          this.deckLeft(C.superfactorial) && !this.has(C.superfactorial) ? 293 : 154,
        [C.laplacian]: this.has(C.superfactorial, this.backrow) && this.s.turn === 1 ? -180 : this.foes.length ? 315 : -30,
      };
      return this.tax(values[c.code] ?? fail('unmapped Synchro/Xyz strategy ' + c.code), [L.EXTRA],
        c.code === C.laplacian || c.code === C.lightDragon);
    }
    return fail('unexpected direct Extra Deck summon ' + c.code);
  }

  private nonLinkPlan(code: number, pool: readonly Card[], selected: readonly Card[] = []) {
    const destination = cardOf(code, L.EXTRA);
    const synchro = type(destination, SYNCHRO);
    const size = code === C.laplacian ? 3 : 2;
    let best: Plan | undefined;
    const max = synchro ? destination.level ?? 7 : size;
    groups(pool.filter(c => faceMonster(c) && Number.isFinite(this.materialValue(c, code))), Math.max(0, max - selected.length), g => {
      const cards = [...selected, ...g];
      if (cards.length < size || (!synchro && cards.length !== size) ||
        cards.some(c => !Number.isFinite(this.materialValue(c, code))) || (synchro
        ? cards.filter(c => type(c, TUNER)).length !== 1 || cards.reduce((n, c) => n + (c.level ?? 0), 0) !== destination.level
        : !cards.every(c => c.level === 4))) return;
      const score = cards.reduce((n, c) => n + this.materialValue(c, code) - 120, 0);
      if (!best || score > best.score) best = { cards, score };
    });
    return best;
  }

  private saberLevelValue(source: Card, target: Card) {
    if (!faceMonster(source) || !source.level || target.controller !== 0 || !faceMonster(target) ||
        !cyberse(target) || same(source, target) || !target.level || target.level === source.level) return -Infinity;
    const changed = { ...source, level: target.level };
    const rest = this.board.filter(c => !same(c, source));
    return Math.max(-Infinity, ...this.deck.extra.map(code => {
      const destination = cardOf(code, L.EXTRA);
      if (!type(destination, XYZ | SYNCHRO) || !this.extra(code) || !this.allowed(destination)) return -Infinity;
      const plan = this.nonLinkPlan(code, rest, [changed]);
      return plan ? 190 + Math.max(-60, Math.min(60, plan.score / 10)) +
        Number(code === C.igniter && this.deckLeft(C.sage) > 0) * 55 : -Infinity;
    }));
  }

  private sageRecoveryTarget(c: Card) {
    return c.controller === 0 && c.location === L.GY &&
      (cyberse(c) && type(c, MONSTER) || c.type === (SPELL | RITUAL));
  }

  private calledTargetCode() {
    const ownCalled = this.obs.chain.findLast(e => e.controller === 0 && e.code === C.called && !e.solved);
    const respondingTo = ownCalled
      ? this.obs.chain.find(e => e.chainIndex === ownCalled.chainIndex - 1) : this.obs.chain.at(-1);
    return respondingTo?.controller === 1 ? respondingTo.code : 0;
  }

  private interactionValue(e: PublicEffect) {
    const assessment = assessPublicEffect(e, this.context());
    const targets = e.targets ?? [];
    const threatensInteraction = targets.some(t => this.board.some(c => same(c, t) && isBoss(c)) ||
      this.backrow.some(c => same(c, t) && (MALISS_TRAPS.has(c.code) || c.code === C.superfactorial)));
    if (threatensInteraction || publicEffectClearsBackrow(e) && this.backrow.length)
      return Math.max(assessment.priority, 110);
    if (e.card === 20001443 && e.location === L.GY) return 30; // Mo Ye's draw
    if (LOW_IMPACT_EFFECTS.has(e.card)) return Math.min(assessment.priority, 38);
    return Math.max(assessment.priority, ENGINE_EFFECTS[e.card] ?? 0);
  }

  private singuTarget(c: Card) {
    const value = this.removal(c, 'return');
    if (value <= 0) return value;
    const returnsToHand = c.location === L.GY && !type(c, LINK | FUSION | SYNCHRO | XYZ);
    const recyclingCost = returnsToHand ? 45 : 0;
    if (!this.enemy) return value - recyclingCost;
    const source = this.enemy.card === c.code && same(c, { ...this.enemy, controller: 1, sequence: this.enemy.sequence ?? -1 });
    const removesMaterial = source && assessPublicEffect(this.enemy, this.context()).removalStops;
    const cutsRevival = c.location === L.GY && publicEffectRevivesFromGrave(this.enemy) &&
      this.enemy.targets?.some(t => same(c, t));
    return value - recyclingCost + Number(!!(removesMaterial || cutsRevival)) * 160;
  }

  private counter(c: Card) {
    const e = this.enemy;
    const phaseSensitive = TAXES.has(c.code) || c.code === C.droll;
    if (phaseSensitive && !guardHandTrapPhase(c.code, this.own, this.s.phase, this.s.phase === END)) return -180;
    if (TAXES.has(c.code)) return this.own ? -100 : this.s.phase <= MAIN1 ? 213 : -100;
    if (c.code === C.droll) return !this.own && !this.obs.droll ? 205 : -100;
    if (c.code === C.nibiru) return !this.own && this.monsters.filter(face).length >= 2 &&
      this.board.filter(x => isBoss(x)).length === 0 ? 220 : -100;
    if (c.code === C.called) return e && this.has(this.calledTargetCode(), this.foeGrave) ? 380 : -150;
    if (c.code === C.crossout) return e && this.deckLeft(e.card) ? 370 : -150;
    if (c.code === C.imperm || c.code === C.veiler) {
      const targets = this.monsters.filter(x => this.negate(x) > 0);
      if (e?.location === L.MZ && targets.some(x => x.code === e.card && x.sequence === e.sequence)) return 210 + this.enemyThreat;
      if (!this.own || this.s.phase !== MAIN1 || !targets.length) return -110;
      const threat = Math.max(...targets.map(x => this.negate(x)));
      return !e && this.s.turn > 1 && threat >= 80 ? 239 + threat : 108;
    }
    if (!e) return -150;
    const a = assessPublicEffect(e, this.context());
    if (c.code === C.ash) return this.enemyThreat >= 45 || TAXES.has(e.card) || e.card === C.circular ? 210 + this.enemyThreat : -60;
    if (c.code === C.ogre) return a.removalStops || this.enemyThreat >= 80 ? 185 + this.enemyThreat : -85;
    if (c.code === C.impulse) return publicEffectSpecialSummons(e) || this.enemyThreat >= 50 ? 230 + this.enemyThreat : -75;
    return -120;
  }
  private effect(c: Card, index: number, strict: boolean): number {
    const code = c.code, loc = c.location;
    const n = index < 0 ? this.inferEffect(c) : index;
    const foe = this.enemy;
    const enemyWindow = foe || !this.own && this.s.phase >= MAIN1 && this.s.phase !== END;
    const removable = this.canRemove();
    const gyIgnister = this.grave.some(ignister);
    const searchOK = !this.obs.droll;
    const good = (condition: unknown, score = 200) => condition ? score : -100;
    const from = (origin: number, score = 210, payoff = false) => this.summon(score, origin, payoff);
    const hasSearch = (predicate: (code: number) => boolean) =>
      searchOK && this.deck.main.some(id => predicate(id) && this.deckLeft(id));
    const source = this.board.find(x => x.code === code && x.sequence === c.sequence) ?? c;
    const linked = this.board.filter(x => pointsTo(source, x));
    const open = linkedFree(source, this.field);
    if (this.obs.cyberseEffectsOnly && type(c, MONSTER) && !cyberse(c) ||
      this.obs.impulse && type(c, MONSTER) && (attr(c) & (LIGHT | EARTH | WIND)) ||
      loc === L.MZ && disabled(c) ||
      loc === L.SZ && (face(c) && disabled(c) || this.obs.impermBlocks(c.sequence) ||
        (c.code === C.mtp || c.code === C.mirror) && this.mirroredSet(c.sequence))) return -400;
    if (this.effectSummons(c, n) > this.taxRoom()) return -410;
    const generic = guardGenericEffectYn(code, index < 0 ? 0 : code * 16 + index, {
      hasFoeFaceUpMonster: this.monsters.some(face), hasFoeAnyCard: this.foes.length > 0, foeGyLength: this.foeGrave.length,
    });
    if (generic === false && !(code === C.sp && n === 1 && foe)) return -400;
    switch (code) {
      case C.island:
        if (loc === L.HAND || loc === L.SZ && !face(c)) return good(this.hand.some(smallIgnister) &&
          !this.backrow.some(x => x.code === C.island && face(x) && !same(x, c)), this.main.length ? 120 : 315);
        if (n === 1 || loc === L.GY) return good(!this.islandAccess() && this.grave.some(g => ignister(g) && g.code !== C.danmari), 150);
        if (n === 0 || n < 0) return good(this.islandReady(), from(L.HAND, 306));
        break;
      case C.infant:
        if (n === 0) return good(searchOK && this.deckLeft(C.island) && !this.islandAccess(), 300);
        if (n === 1) return this.infantMove(source);
        if (n === 2) return good(this.attributeGain(source) > 0, 290);
        break;
      case C.templar:
        if (n === 0) {
          const count = Math.min(open.length, this.templarCandidates().length);
          const infant = linked.find(x => x.code === C.infant && !disabled(x));
          const improves = infant && linkedFree(infant, this.field).some(p => !pointsTo(source, p));
          const revivalCount = Math.min(count + Number(!!improves && !this.obs.hasUsed(C.infant, 1)), this.templarCandidates().length);
          return good(revivalCount > 0, from(L.GY, revivalCount >= 2 ? 371 : 237, revivalCount >= 2));
        }
        if (n === 1) return good(this.grave.some(cyberse), from(L.GY, 260, true));
        break;
      case C.arrival: return good(open.length && this.canRemove('destroy', this.monsters), from(L.MZ, 272, true));
      case C.allied:
        if (n === 0) {
          const bodies = this.grave.filter(x => cyberse(x) && originalAttack(x) === 2300);
          const useful = bodies.some(x => type(x, LINK)) || !this.own ||
            (this.s.turn > 1 && this.s.phase < MAIN2 && bodies.reduce((a, x) => a + attack(x), attack(c)) >= this.s.lp[1]);
          const more = this.board.filter(x => !isBoss(x) && face(x)).length >= 2 ||
            this.hand.some(x => [C.backup, C.wizard, C.reborn, C.circular].some(id => id === x.code) && !this.obs.hasUsed(x.code));
          return good(open.length && bodies.length && (useful || !more), from(L.GY, useful ? 280 : 118, useful));
        }
        if (n === 1) return good(foe && this.enemyThreat >= 55 &&
          linked.some(x => type(x, LINK) && !HARD_TERMINALS.has(x.code)), 185 + this.enemyThreat);
        break;
      case C.backup: return n === 0 ? good(this.extraCyberse(), from(L.HAND, 278)) :
        n === 1 ? good(hasSearch(id => id !== code && cyberse(cardOf(id)) && attr(cardOf(id)) === DARK), 295) :
          this.unknownEffect(code, n, strict);
      case C.wizard:
        if (n === 0) return good(this.extraCyberse() && this.free() >= 2 &&
          this.grave.some(x => cyberse(x) && attr(x) === DARK && !type(x, LINK)), this.tax(288, [L.HAND, L.GY]));
        if (n === 1) return good(this.own && this.s.turn > 1 && this.monsters.some(x => !type(x, LINK) &&
          attack(x) > (x.defense ?? 0) && this.board.some(y => attack(y) > (x.defense ?? 0))), 172);
        break;
      case C.achichi: return n === 0 ? good(hasSearch(id => id !== code && smallIgnister(cardOf(id))), 300) :
        n === 1 ? good(this.achichiPreventsDamage(), 165) :
          this.unknownEffect(code, n, strict);
      case C.pikari: return n === 0 ? good(searchOK, 295) : n === 1 ?
        good(this.board.some(x => x.code !== c.code && smallIgnister(x) && x.level !== 4) &&
          (this.extra(C.igniter) || this.extra(C.lightDragon) || this.extra(C.alembertian)), 255) :
        this.unknownEffect(code, n, strict);
      case C.doyon:
        if (n === 0) return good(searchOK && this.grave.some(x => ignister(x) && x.code !== c.code), 276);
        if (n === 1) return good(searchOK && this.grave.some(x => this.isAiSpell(x.code)), 238);
        break;
      case C.bururu:
        if (n === 0) return good(this.deckLeft(C.danmari) || this.deck.main.some(id => id !== c.code && ignister(cardOf(id)) && this.deckLeft(id)), 292);
        if (n === 1) return from(L.GY, 247);
        break;
      case C.hiyari:
        if (n === 0) return good(this.board.some(ignister), from(L.HAND, 177));
        if (n === 1) return good(this.variant === 'pure' && this.deckLeft(C.leviathan) && !this.has(C.leviathan) &&
          this.board.some(x => cyberse(x) && x.code !== c.code && !isBoss(x)), 159);
        break;
      case C.doshin:
        if (n === 0) return good(this.board.some(ignister), from(L.HAND, 177));
        if (n === 1) return good(this.extra(C.golem) && this.deckLeft(C.love) && !this.has(C.love) && searchOK, 155);
        break;
      case C.gatchiri:
        if (n === 0) return good(this.board.some(x => cyberse(x) && type(x, EFFECT) && !disabled(x) && !isBoss(x)), from(L.HAND, 218));
        if (n === 1) return good(this.board.some(face), 275);
        break;
      case C.kurikurinku:
        if (n === 0) return good(this.board.some(x => ignister(x) && !isBoss(x) &&
          (this.threatened(x) || this.arrivalAttributeCost(x, code) === 0 && (disabled(x) || !this.own && type(x, LINK)))),
        from(L.HAND, 216));
        if (n === 1) return good(foe && this.board.some(x => cyberse(x) && this.threatened(x)) &&
          this.board.some(x => ignister(x) && type(x, LINK)), 286 + this.enemyThreat);
        break;
      case C.linkslayer: {
        const removal = Math.max(0, ...this.foes.filter(x => x.location === L.SZ).map(x => this.removal(x)));
        const fodder = Math.max(0, ...this.hand.map(x => this.discard(x, code)));
        return good(n === 0 && removal >= 35 && fodder >= 45 && removal + fodder / 3 >= 75, 215 + removal / 3);
      }
      case C.danmari:
        if (n === 0) return good(!this.own && this.battle && this.lp > 0, from(L.HAND, 200, true));
        if (n === 1) {
          const floodgate = this.foes.some(x => x.location === L.SZ && face(x) && !disabled(x) && FLOODGATE_BACKROW.has(x.code));
          return good(this.board.some(x => (x.link ?? 0) >= 6) &&
            this.monsters.concat(this.foes.filter(x => x.location === L.SZ)).some(x => this.negate(x) > 0) &&
            (enemyWindow || floodgate), 266 + this.enemyThreat);
        }
        break;
      case C.gussari:
        if (n === 0) return from(L.HAND, 229);
        if (n === 1 || n === 2) return good(this.battle && this.monsters.some(face), 205);
        break;
      case C.meet: return good(searchOK && [...this.hand, ...this.deck.extra.filter(id => this.extra(id))
        .map(id => cardOf(id, L.EXTRA))].some(x => this.meetRevealValue(x) > 0), 287);
      case C.connect: {
        const base = this.main.length ? 243 : this.islandReady() && this.islandAccess() ? 256 : 309;
        const canDark = !this.obs.noSpecial && this.free() > 0 && this.hand.some(x => cyberse(x) && attr(x) === DARK);
        const canNonDark = searchOK && this.hand.some(x => cyberse(x) && attr(x) !== DARK);
        const darkScore = canDark ? this.tax(base, [L.HAND]) : -150;
        const nonDarkScore = canNonDark ? base : -150;
        return Math.max(darkScore, nonDarkScore);
      }
      case C.mining: return good(searchOK && this.hand.some(x => x.code !== code), this.board.length ? 218 : 259);
      case C.terra: return good(searchOK && (this.deckLeft(C.island) && !this.islandAccess() ||
        this.deckLeft(C.underground) && !this.has(C.underground)), 268);
      case C.reborn:
        return loc === L.GY ? good(n === 0 && searchOK && this.grave.some(x => x.code !== code && this.isAiSpell(x.code)), 145) :
          good(gyIgnister, from(L.GY, 257));
      case C.spirit: return n === 0 && loc === L.GY ? good(this.board.some(ignister), 185) : good(gyIgnister, from(L.GY, 241));
      case C.friendship:
        if (loc === L.HAND || loc === L.SZ && !face(c)) return good(this.board.some(x => cyberse(x) &&
          originalAttack(x) === 2300) || this.extra(C.templar) && this.board.length >= 2, 131);
        if (n === 0) return good(this.foes.length > 0 || !this.obs.noSpecial && this.free() > 0, 186);
        break;
      case C.sidekick: {
        if (n === 1 || loc === L.GY) return good(this.banished.some(cyberse), from(L.BANISHED, 238));
        const floodgate = this.foes.some(x => x.location === L.SZ && face(x) && !disabled(x) && FLOODGATE_BACKROW.has(x.code));
        return good((enemyWindow || floodgate) && this.board.some(x => face(x) && cyberse(x) && originalAttack(x) === 2300) &&
          this.foes.some(x => this.negate(x) > 0), 222 + this.enemyThreat);
      }
      case C.challenge: return good(n === 0 ? gyIgnister : this.board.some(ignister) && gyIgnister, n === 0 ? from(L.GY, 229) : 122);
      case C.shadow: return good(this.board.some(ignister) || loc === L.GY && searchOK, 143);
      case C.show: {
        const attacker = this.attacker();
        const options = this.deck.extra.filter(id => this.extra(id)).map(id => cardOf(id, L.EXTRA));
        return good(!this.own && this.battle && (!attacker || attacker.controller === 1 && attack(attacker) >= 2300) &&
          this.board.some(x => ignister(x) && face(x) && x.sequence >= 5 && (x.link ?? 0) >= 3) &&
          options.some(x => this.showValue(x) > 0), from(L.EXTRA, 248));
      }
      case C.ritual: return good(this.has(C.leviathan) || this.has(C.leviathan, this.grave), from(L.HAND, this.monsters.length ? 235 : 135));
      case C.love: {
        const ownMaterial = [...this.hand, ...this.board.filter(faceMonster)].filter(x => !TERMINALS.has(x.code));
        const ownLink = ownMaterial.some(x => type(x, LINK) &&
          ownMaterial.some(y => !same(x, y) && cyberse(y)));
        const opposingLink = ownMaterial.some(x => ignister(x) && cyberse(x)) &&
          this.monsters.some(x => face(x) && type(x, LINK) && this.removal(x, 'send', false) > 0);
        return good(this.extra(C.golem) && (ownLink || opposingLink), from(L.EXTRA, opposingLink ? 261 : 139));
      }
      case C.leviathan: return n === 0 ? good(this.monsters.length, 280) : n === 1 || n === 2 ?
        good(this.monsters.length && this.battle, 208) : this.unknownEffect(code, n, strict);
      case C.golem: return good(n === 0 && this.grave.some(cyberse), from(L.GY, 243));
      case C.sage:
        if (n === 1) return good(searchOK && this.grave.some(x => this.sageRecoveryTarget(x)), 247);
        return good(n === 0 && this.extra(C.desavewurm) &&
          [...this.board, ...this.grave].filter(cyberse).length >= 2, from(L.EXTRA, 247));
      case C.desavewurm:
        if (n === 0) return good(this.hand.some(cyberse), from(L.HAND, 241));
        if (n === 1) return good(foe && (PRINTED[foe.card] ? !type(cardOf(foe.card), MONSTER) : foe.location === L.SZ),
          282 + this.enemyThreat);
        break;
      case C.saber:
        if (n === 0) return good(searchOK && [...this.grave, ...this.banished].some(x => face(x) && type(x, MONSTER) && cyberse(x)), 272);
        if (n === 1) return Math.max(-100, ...this.board.map(x => this.saberLevelValue(c, x)));
        if (n === 2) return good(hasSearch(id => this.isAiSpell(id) && type(cardOf(id), SPELL)), 233);
        break;
      case C.igniter:
        if (n === 0) return good(hasSearch(id => type(cardOf(id), RITUAL) && cyberse(cardOf(id))), 273);
        if (n === 1) return good(this.has(C.sage) && this.extra(C.desavewurm) || this.has(C.leviathan) && this.monsters.length, from(L.HAND, 252));
        if (n === 2) return good(searchOK && [C.sidekick, C.show, C.shadow, C.challenge].some(id => this.deckLeft(id)), 246);
        break;
      case C.singu:
        if (n === 0) {
          const target = Math.max(0, ...[...this.foes, ...this.foeGrave].map(x => this.singuTarget(x)));
          return good(target > 0 && (this.own || target >= 80 || this.s.phase === END),
            192 + Math.min(125, target));
        }
        if (n === 1) return good(this.grave.some(cyberse), from(L.GY, 268, true));
        break;
      case C.terahertz:
        return good(n === 0 && (this.extra(C.desavewurm) && !this.has(C.desavewurm, this.grave) ||
          this.extra(C.pegasus) || this.deckLeft(C.danmari) || this.deckLeft(C.dotscaper) || this.battle || this.own && this.monsters.length), 295);
      case C.firewall:
        if (n === 0) return good(this.canRemove('return', [...this.foes, ...this.foeGrave]) && (enemyWindow || this.monsters.length), 240 + this.enemyThreat);
        if (n === 1) return good(this.hand.some(cyberse), from(L.HAND, 275));
        break;
      case C.splash: return good(n === 0 && this.grave.some(x => cyberse(x) && !type(x, LINK)), from(L.GY, 280));
      case C.transcode: return good(n === 0 && !this.obs.nonCyberseSummoned && open.length &&
        this.grave.some(x => cyberse(x) && type(x, LINK) && (x.link ?? 0) <= 3 && x.code !== code), from(L.GY, 283));
      case C.heatsoul:
        if (n === 0) return good(searchOK && this.lp > 1000 && (this.lp > 2000 || this.foes.length === 0), 259);
        if (n === 1) return good(this.lp <= 2000 && !this.obs.noSpecial && this.extra(C.transcode) && this.own, 180);
        break;
      case C.decoder: return from(L.GY, 280);
      case C.dotscaper: return from(loc, 283);
      case C.exceed: {
        const deckCopy = n === 1 || loc === L.MZ;
        const knight = this.board.find(x => x.code === C.templar && !disabled(x));
        const pending = this.obs.chain.some(e => e.code === C.templar && !e.solved && !e.negated);
        if (deckCopy && pending && knight && this.free() <= linkedFree(knight, this.field).length &&
          this.templarCandidates().length >= this.free()) return -100;
        return from(deckCopy ? L.DECK : L.HAND, 272);
      }
      case C.wicckid: return good(n === 0 && hasSearch(id => cyberse(cardOf(id)) && type(cardOf(id), TUNER)), 246);
      case C.soul:
        if (n === 0) return good(this.board.some(c => type(c, LINK)), from(L.HAND, 230));
        if (n === 1) return good(this.extra(C.splash) || this.extra(C.templar) || this.extra(C.allied), 180);
        if (n === 2 || n === 3) return good(enemyWindow && !this.obs.noSpecial && this.quickLink(source), 234);
        break;
      case C.phoenix:
        if (n === 0) return good(this.own && this.battle && (this.monsters.length > 0 || this.s.lp[1] <= attack(c)), 210);
        if (n === 1) return good(removable, 271);
        if (n === 2) return from(L.GY, 262, true);
        break;
      case C.lightDragon:
        if (n === 0) return good(this.canRemove('destroy', this.monsters.filter(face), false), 288);
        if (n === 1) return good(this.grave.some(x => cyberse(x) && type(x, LINK)), from(L.GY, 249));
        break;
      case C.pegasus:
        if (n === 0) return good(this.canRemove('destroy', this.foes.filter(x => x.location === L.SZ), false), 293);
        if (n === 1) return good(this.canRemove('return'), 286);
        break;
      case C.update:
        if (n === 1) return good(this.own && this.s.turn > 1 && this.s.phase < MAIN2, 315);
        if (n === 0) return good(this.own && this.battle && this.monsters.some(face), 225);
        break;
      case C.access:
        if (n === 0) return 317;
        if (n === 1) return good([...this.grave, ...this.board].some(x => this.accessCost(x) > 0), 340);
        break;
      case C.circular:
        if (n === 0) return good(this.deckLeft(C.sigma) || this.deckLeft(C.subtraction), from(L.HAND, 319));
        if (n === 1) return good(hasSearch(id => id === C.superfactorial), 303);
        break;
      case C.sigma:
        return good(!this.board.some(x => x.sequence >= 5) && (this.has(C.circular, this.board) ||
          this.hand.some(x => x.code !== code && x.level === 4) || this.board.length), from(loc, loc === L.GY ? 305 : 212));
      case C.subtraction: return good(this.board.some(x => face(x) && !isBoss(x)) || this.monsters.some(face), from(L.HAND, 250));
      case C.superfactorial: {
        const line = this.superfactorialLine();
        if (!line || !this.allowed(cardOf(line.code, L.EXTRA))) return -100;
        const threatened = this.threatened(c) || this.chains.some(x => x.owner === 1 && publicEffectClearsBackrow(x));
        if (line.count === 2 && !threatened && (this.own || this.s.phase !== END)) return -100;
        return good((!this.own || this.foes.length > 0) &&
          (threatened || this.monsters.some(face) || this.s.phase === END),
          this.tax(line.count === 3 ? 280 : 225, [L.GY], true, true, this.obs.cost([L.EXTRA])));
      }
      case C.laplacian:
        return good((n === 4 || n < 0) && (this.foes.length || this.foeHandCount() > 0), 296);
      case C.alembertian:
        if (n === 3) return good(this.board.some(x => !same(x, c) && !isBoss(x)) &&
          [...this.hand, ...this.grave].some(x => MATH.has(x.code)), from(L.GY, 241));
        if (n >= 0 && n <= 2) return good(searchOK && (n === 0 ? this.deck.main.some(x => (MATH.has(x) || x === C.superfactorial) &&
          this.deckLeft(x)) : n === 1 ? this.deckLeft(C.pikari) || this.deckLeft(C.circular) : this.deckLeft(C.superfactorial)), n === 0 ? 289 : 182);
        break;
      case C.dormouse:
        if (n === 0) return good(this.deck.main.some(id => id !== code && PAWNS.has(id) && this.deckLeft(id) &&
          this.banishReward(cardOf(id)) > 0), from(L.BANISHED, 311));
        if (n === 2) return good(this.malissPay(code), from(L.BANISHED, 290));
        break;
      case C.rabbit: return n === 0 ? good([...MALISS_TRAPS].some(id => this.deckLeft(id) && !this.has(id, this.backrow) &&
        (id !== C.mtp || this.safeInteractionColumn())), 319) :
        n === 2 ? good(this.malissPay(code), from(L.BANISHED, 291)) : this.unknownEffect(code, n, strict);
      case C.chessy:
        if (n === 0) return good(searchOK && this.hand.some(x => MALISS.has(x.code) && this.canSpendCheshireCard(x)), 270);
        if (n === 2) return good(this.malissPay(code), from(L.BANISHED, 284));
        if (n === 3) {
          const counts = (this.s as { counts?: Array<Record<string | number, number | undefined>> }).counts?.[0];
          const deckLeft = counts?.[L.DECK] ?? counts?.['1'] ?? counts?.deck;
          return good(!this.obs.droll && (deckLeft === undefined || deckLeft >= 3), 220);
        }
        break;
      case C.march:
        if (n === 0) {
          const taxOpening = this.own && this.s.turn === 1 && this.obs.taxes.size > 0;
          const pendingUnderground = this.obs.chain.some(e => e.controller === 0 && e.code === C.underground && !e.solved);
          if (taxOpening && (pendingUnderground && this.deckLeft(C.rabbit) ||
            this.taxRoom() <= 1 && this.backrow.some(x => MALISS_TRAPS.has(x.code) && !face(x)))) return -130;
          return good(this.hasHarePartner() || this.board.some(x => PAWNS.has(x.code) || QUEENS.has(x.code)) &&
            [...this.hand, ...this.grave].some(x => x.code !== code && MALISS.has(x.code)), from(L.HAND, 315));
        }
        if (n === 2) return good(this.malissPay(code) && searchOK && this.banished.some(x => MALISS.has(x.code)), 284);
        break;
      case C.ransom:
        if (n === 0) return good(hasSearch(id => id === C.underground || id === C.mirror), 308);
        if (n === 2) return good(this.malissPay(code), from(L.BANISHED, 332, true));
        if (n === 3) return good(this.deck.main.some(id => this.deckLeft(id) && this.banishReward(cardOf(id)) > 0), 271);
        break;
      case C.hearts:
        if (n === 0) return good(this.banished.some(x => MALISS.has(x.code) && face(x)) &&
          this.canRemove('banish', this.foes, false) && (enemyWindow || this.s.turn > 1 && this.monsters.length),
          271 + this.enemyThreat);
        if (n === 1) return good(this.malissPay(code), from(L.BANISHED, 365, true));
        break;
      case C.underground:
        return good([...this.hand, ...this.grave, ...this.deck.main.filter(id => this.deckLeft(id)).map(id => cardOf(id, L.DECK))]
          .some(x => MALISS.has(x.code) && (this.banishReward(x) > 0 || x.code === C.mirror)), 316);
      case C.whiteBinder:
        if (n === 0) return good(this.foeGrave.some(x => this.removal(x, 'banish') >= 30) ||
          this.grave.some(x => this.banishReward(x) > 100), 258);
        if (n === 1) return good([...MALISS_TRAPS].some(id => !this.has(id, this.backrow) &&
          (this.deckLeft(id) || this.has(id, this.grave))), 320);
        if (n === 2) return good(this.malissPay(code), from(L.BANISHED, 330, true));
        if (n === 3) return good(searchOK, 280);
        break;
      case C.gwc:
        if (n === 3) return good(this.lp < 7000, 230);
        if (n === 2) return good(this.board.some(x => this.banishReward(x) > 100 && !TERMINALS.has(x.code)) &&
          [...this.grave, ...this.banished].some(x => MALISS.has(x.code) && type(x, MONSTER)), 340);
        return good([...this.grave, ...this.banished].some(x => MALISS.has(x.code) && type(x, MONSTER)),
          from(L.GY, 310, true));
      case C.tb: {
        const hasPawn = this.deck.main.some(id => PAWNS.has(id) && this.deckLeft(id));
        const hasQueen = this.foes.length > 2 && [...QUEENS].some(id => this.extra(id));
        return good((hasPawn || hasQueen) && (n !== 2 && !this.obs.setThisTurn.has(c.sequence) || this.spareMalissBanish()),
          from(hasQueen ? L.EXTRA : L.DECK, 335));
      }
      case C.mtp: {
        if (n === 3) return good(this.canRemove('banish', this.foes, false), 313);
        const canRecur = this.spareMalissBanish();
        const canSearch = hasSearch(id => PAWNS.has(id));
        const canBanish = this.board.some(x => QUEENS.has(x.code)) && this.canRemove('banish', this.foes, false);
        const recycleRansom = this.own && this.s.turn === 1 && !this.obs.taxes.size &&
          this.extra(C.hearts) && this.board.some(x => x.code === C.ransom && this.banishReward(x) > 100) &&
          !this.banished.some(x => MALISS.has(x.code) && face(x));
        if (n === 2 || this.obs.setThisTurn.has(c.sequence)) {
          if (this.own && this.s.turn === 1 && !canBanish && this.backupRoute() && !recycleRansom) return -120;
          return good(canRecur && canSearch && (!this.obs.taxes.size || canBanish), recycleRansom ? 425 : 340);
        }
        if (!this.own) {
          if (canBanish && canSearch) return 310 + Math.min(110, this.enemyThreat);
          const endangered = foe && (foe.card === C.duster || publicEffectClearsBackrow(foe) ||
            (publicEffectThreatensFieldTarget(foe) || TARGETED_BACKROW_REMOVAL.has(foe.card)) &&
              foe.targets?.some(t => same(c, t)));
          return good(canSearch && (this.s.phase === END || endangered), endangered ? 290 : 167);
        }
        return good(canSearch && (this.own && (!this.setup() || canRecur && !this.obs.taxes.size) || canBanish),
          recycleRansom ? 425 : canRecur && this.own && this.extra(C.ransom) ? 342 : 270);
      }
      case C.mirror:
        if (n === 1) return good(searchOK && this.deck.main.some(id => PAWNS.has(id) && this.deckLeft(id)), 287);
        return good(this.foes.some(x => this.negate(x) > 0) &&
          this.board.some(x => MALISS.has(x.code) && !HARD_TERMINALS.has(x.code)), 263 + this.enemyThreat);
      case C.sarc: return good(this.deck.main.some(id => this.deckLeft(id) && this.banishReward(cardOf(id)) > 0), 308);
      case C.allure: return good(searchOK && this.hand.some(x => attr(x) === DARK), 277);
      case C.magician: return good(n === 1 && this.deck.main.some(id => cyberse(cardOf(id)) && this.deckLeft(id)), 283);
      case C.witch:
        if (n === 0) return good(this.deckLeft(C.magician) && searchOK && this.hand.length + this.backrow.length + this.board.length > 1, 282);
        if (n === 1) return good(this.grave.some(cyberse) && this.foes.some(x => this.negate(x) > 0), from(L.GY, 245));
        break;
      case C.magnamhut: case C.druiswurm: {
        if (loc === L.MZ && code === C.magnamhut) return good(searchOK, 200);
        if (loc === L.GY && code === C.druiswurm)
          return good(this.monsters.some(x => this.removal(x, 'send') > 0), 250);
        return this.bystialSummon(c);
      }
      case C.disciple: return good(this.board.some(x => pointsTo(source, x) && !isBoss(x)) && searchOK, 135);
      case C.almiraj: return good(loc === L.GY ? !this.own && this.board.length === 0 :
        this.board.some(x => this.threatened(x) && !isBoss(x)), loc === L.GY ? from(L.GY, 205) : 177);
      case C.linguriboh:
        if (n === 0) return good(foe && (type(cardOf(foe.card), TRAP) || foe.location === L.SZ && !PRINTED[foe.card]), 280 + this.enemyThreat);
        if (n === 1) return good(this.board.some(x => ignister(x) && !TERMINALS.has(x.code) &&
          disabled(x) && (x.sequence >= 5 || this.obs.extraSummoned.has(slot(x)))), from(L.GY, 170));
        break;
      case C.ip: return good(!this.own && !this.obs.noSpecial && this.quickLink(source), 242 + this.enemyThreat);
      case C.sp: return n === 0 ? good(this.directDamage() < this.s.lp[1] &&
        (this.canRemove('banish', this.foes) || this.foeGrave.some(x => this.removal(x, 'banish') >= 35)), 315) :
        n === 1 ? good(foe && this.monsters.some(x => face(x) && this.removal(x, 'banish') > 0), 220 + this.enemyThreat) :
          this.unknownEffect(code, n, strict);
      case C.lizard: return good(this.monsters.some(face) && this.grave.some(x => attack(x) < 2000 && !isBoss(x)), 176);
      case C.talent: return good(searchOK || this.monsters.some(face) || this.foeHandCount() > 0, 283);
      case C.ash: case C.imperm: case C.veiler: case C.ogre: case C.droll: case C.impulse:
      case C.fuwalos: case C.maxx: case C.meowls: case C.purulia: case C.nibiru:
      case C.called: case C.crossout: return this.counter(c);
      case C.duster: return good(this.foes.some(x => x.location === L.SZ), 350);
      case C.lightningStorm: return good(this.foes.length, 330);
      case C.eclipse: return good(this.monsters.some(x => face(x) && !type(x, LINK)) &&
        !this.board.some(x => face(x) && !type(x, LINK) && isBoss(x)), 245);
      case C.lancea: return good(this.obs.opponentBanish || foe?.card === C.underground || foe?.card === C.sarc, 245);
      case C.thrust: return good(this.monsters.length || !this.obs.droll, 212);
      case C.mistakenArrest: case C.typhoon: return good(this.foes.some(x => x.location === L.SZ), 190 + this.enemyThreat);
      case C.dimensionalGround: case C.barrier: return good(!this.own && this.enemyThreat >= 50, 258);
      case C.gamma: case C.delta: return good(foe && !this.board.length, 270 + this.enemyThreat);
      case C.strike: return good(this.lp > 1500 && enemyWindow, 258 + this.enemyThreat);
      case C.fissure: return good(!this.grave.length && !this.deck.main.includes(C.circular) && this.variant !== 'pure', 98);
    }
    return this.unknownEffect(code, n, strict);
  }

  private unknownEffect(code: number, n: number, strict: boolean): number {
    if (strict) fail('unmapped effect confirmation ' + code + '/' + n);
    return -450;
  }
  private inferEffect(c: Card) {
    // An omitted Stringid is legal for several single-effect activations.
    switch (c.code) {
      case C.island: return c.location === L.GY ? 1 : c.location === L.SZ && face(c) ? 0 : -1;
      case C.achichi: return c.location === L.GY ? 1 : 0;
      case C.backup: return c.location === L.HAND ? 0 : 1;
      case C.wizard: return c.location === L.HAND ? 0 : 1;
      case C.infant: return this.enemy || this.obs.chain.at(-1)?.code === C.templar ? 1 : 0;
      case C.templar: return this.battle ? 1 : 0;
      case C.danmari: return c.location === L.HAND ? 0 : 1;
      case C.hearts: return c.location === L.BANISHED ? 1 : 0;
      case C.dormouse: case C.rabbit: case C.chessy: case C.march: case C.ransom: case C.whiteBinder:
        return c.location === L.BANISHED ? 2 : 0;
      case C.circular: return c.location === L.HAND ? 0 : 1;
      case C.desavewurm: return c.location === L.GY ? 1 : 0;
      case C.sage: return c.location === L.GY ? 1 : 0;
      case C.pegasus: return c.location === L.GY ? 1 : 0;
      case C.phoenix: return c.location === L.GY ? this.s.phase === 2 ? 2 : 1 : 0;
      case C.doyon: return c.location === L.GY ? 1 : 0;
      case C.gatchiri: return c.location === L.HAND ? 0 : 1;
      case C.igniter: return c.location === L.GY ? 2 : 0;
      case C.allied: return this.enemy ? 1 : 0;
      case C.sp: return this.enemy ? 1 : 0;
      case C.linguriboh: return c.location === L.GY ? 1 : 0;
      case C.laplacian: return 4;
      default: return 0;
    }
  }
  private foeHandCount() {
    return this.s.cards.filter(c => c.controller === 1 && c.location === L.HAND).length ||
      this.s.counts?.[1]?.hand || this.s.counts?.[1]?.[String(L.HAND)] || 0;
  }
  private isAiSpell(code: number) {
    return [C.connect, C.meet, C.island, C.reborn, C.spirit, C.love, C.ritual, C.friendship,
      C.sidekick, C.show, C.challenge, C.shadow].some(id => id === code);
  }
  private bystialSummon(c: Card) {
    if (c.location !== L.HAND || !this.allowed(c) || !this.own && !this.monsters.length) return -100;
    const payoff = Math.max(0, ...[...this.grave, ...this.foeGrave].map(x => this.bystialTarget(x, this.enemy)));
    return payoff > 0 ? this.summon(payoff >= 180 ? 285 + payoff / 8 : this.own ? 162 : 190, L.HAND, payoff >= 180) : -100;
  }

  private bystialTarget(c: Card, response?: PublicEffect) {
    if (c.location !== L.GY || ![LIGHT, DARK].includes(attr(c))) return -Infinity;
    if (c.controller === 1) {
      const stops = response && (response.targets?.some(t => same(c, t)) ||
        response.location === L.GY && response.card === c.code && response.sequence === c.sequence &&
          publicEffectRevivesFromGrave(response));
      return stops ? 330 : 25 + this.removal(c, 'banish');
    }
    const ready = this.free() >= 2 && this.allowed(c) && (!type(c, LINK) || c.status === undefined || !!(c.status & 8));
    return ready && this.banishReward(c) >= 100 ? this.banishReward(c) + 15 : -120;
  }

  private accessCost(c: Card) {
    if (!type(c, LINK) || !face(c) || !attr(c) || this.obs.accessAttributes.has(attr(c))) return -Infinity;
    const removal = Math.max(0, ...this.foes.map(x => this.removal(x, 'destroy', false)));
    if (removal <= 0 || this.directDamage() >= this.s.lp[1]) return -Infinity;
    if (c.location === L.GY) return 340 - (c.link ?? 0) * 9 - this.banishReward(c) / 3;
    if (c.location !== L.MZ || !face(c)) return -Infinity;
    const lethal = this.own && this.s.turn > 1 && this.s.phase < MAIN2 && !this.obs.noDirect &&
      this.monsters.length === 1 && this.removal(this.monsters[0], 'destroy', false) > 0 &&
      this.directDamage(true, c) >= this.s.lp[1];
    if (isBoss(c) && !this.threatened(c) && !lethal && (removal < 135 || c.code === C.access)) return -Infinity;
    return lethal ? 290 : 110 - (c.link ?? 0) * 13 - Number(isBoss(c)) * 50;
  }

  private meetSearches(reveal: Card) {
    return [...new Set(this.deck.main)].map(id => cardOf(id, L.DECK)).filter(x =>
      ignister(x) && attr(x) === attr(reveal) && this.deckLeft(x.code));
  }

  private meetSummon(reveal: Card, search: Card) {
    if (!this.own || !this.allowed(reveal)) return false;
    const open = MAIN_ZONES.find(p => empty(p, this.field));
    const extra = reveal.location === L.EXTRA;
    if (!extra) {
      if (!open) return false;
      if (smallIgnister(reveal) && this.islandAccess() && !this.main.length &&
          !this.obs.islandAttributes.has(originalAttr(reveal))) return this.obs.cost([L.HAND]) === 0 || this.tax(250, [L.HAND]) > 0;
      return reveal.code === C.leviathan && this.has(C.ritual) && this.board.some(x => type(x, LINK)) ||
        reveal.code === C.gussari && this.battle && this.board.some(x => cyberse(x) && type(x, LINK));
    }
    if (this.tax(280, [L.EXTRA], true) <= 0) return false;
    const fields = [this.field];
    if (open) for (const body of [...this.hand, search]) {
      if (!smallIgnister(body)) continue;
      const normal = !this.obs.normalSummoned && this.s.phase <= MAIN1;
      const island = this.islandAccess() && !this.main.length && !this.obs.islandAttributes.has(originalAttr(body));
      if (normal || island) fields.push([...this.field, { ...body, ...open, position: P.ATTACK }]);
    }
    return fields.some(field => {
      const materials = field.filter(x => x.controller === 0 && faceMonster(x) && !isBoss(x));
      if (type(reveal, LINK)) return this.canLinkFromField(reveal.code, field);
      if (type(reveal, SYNCHRO | XYZ)) return !!this.nonLinkPlan(reveal.code, materials);
      return reveal.code === C.golem && this.has(C.love) && materials.filter(cyberse).length >= 2 &&
        materials.some(x => type(x, LINK));
    });
  }

  private meetRevealValue(c: Card) {
    if (!cyberse(c) || originalAttack(c) !== 2300 || !([L.HAND, L.EXTRA] as readonly number[]).includes(c.location)) return -Infinity;
    return Math.max(-Infinity, ...this.meetSearches(c).map(x => {
      const summon = this.meetSummon(c, x);
      if (this.lp <= 2300 && !summon) return -Infinity;
      return this.search(x, C.meet) + Number(summon) * 170 + Number(c.location === L.HAND) * 20 -
        Number(!summon && c.location === L.EXTRA && !this.allowed(c)) * 120;
    }));
  }

  private showValue(c: Card) {
    if (c.location !== L.EXTRA || !cyberse(c) || type(c, LINK) || attack(c) !== 2300 || !this.allowed(c)) return -Infinity;
    // Show bypasses the normal summoning procedure. Spend the least costly Extra copy first.
    const future = c.code === C.igniter && this.deckLeft(C.sage) ? 155 :
      c.code === C.lightDragon ? 110 : c.code === C.pegasus && this.grave.some(ignister) ? 75 : 30;
    return 240 - future + Number(this.deckLeft(c.code, true) > 1) * 55;
  }
  private quickLink(source: Card) {
    return this.deck.extra.some(id => this.extra(id) &&
      [C.sp, C.singu, C.allied, C.hearts, C.arrival, C.terahertz].some(x => x === id) &&
      this.special(cardOf(id, L.EXTRA), source.code === C.ip ? source : undefined) > 150);
  }
  private attributeGain(infant: Card, attribute?: number) {
    const rest = this.board.filter(x => !same(x, infant));
    const attrs = new Set(rest.filter(face).map(attr));
    const enabled = this.extra(C.arrival) && !this.has(C.arrival, this.board);
    if (!enabled) return 0;
    const revive = this.board.some(x => x.code === C.templar && !this.obs.hasUsed(C.templar)) ||
      this.obs.chain.some(e => e.code === C.templar && !e.negated && !e.solved);
    const pending = revive ? new Set(this.templarCandidates().map(attr)) : new Set<number>();
    const score = (a: number) => Number(!attrs.has(a)) * 80 + Number(!pending.has(a)) * 40;
    const attrsOffered = [EARTH, WATER, FIRE, WIND, LIGHT, DARK].filter(a => a !== attr(infant));
    const baseline = score(attr(infant));
    if (attribute !== undefined) return score(attribute) - baseline;
    return Math.max(0, ...attrsOffered.map(a => score(a) - baseline));
  }
  private infantMove(infant: Card) {
    const open = linkedFree(infant, this.field);
    if (!open.length) return -500;
    const knight = this.board.find(x => x.code === C.templar && !disabled(x));
    const freeForRevival = knight && pointsTo(knight, infant) && open.some(x => !pointsTo(knight, x));
    const pending = this.obs.chain.some(e => e.code === C.templar && effectIndex(e.code, e.desc) === 0 && !e.negated && !e.solved);
    if (pending && (freeForRevival || this.attributeGain(infant) > 0)) return 385;
    if (knight && !pointsTo(knight, infant) && open.every(x => pointsTo(knight, x)) && !this.obs.hasUsed(C.templar)) return -250;
    if (infant.sequence >= 5 && this.islandReady() && this.islandAccess() && !this.setup()) return -320;
    return this.attributeGain(infant) > 0 ? 207 : -120;
  }
  private attacker() {
    const current = this.obs.intent?.action === 'attack' ? this.obs.intent.card : this.obs.attacker;
    return current && this.field.find(c => same(c, current));
  }
  private achichiPreventsDamage() {
    if (!this.battle) return false;
    const attacker = this.attacker();
    const defender = this.obs.defender && this.field.find(c => same(c, this.obs.defender!));
    if (!attacker || !defender || attacker.controller === defender.controller) return false;
    const victim = attacker.controller === 0 ? attacker : defender;
    const foe = attacker.controller === 1 ? attacker : defender;
    if (!face(victim) || !face(foe) || !cyberse(victim) || TERMINALS.has(victim.code) || attack(victim) >= 2300)
      return false;
    if (attacker.controller === 0 && !disabled(foe) &&
      (REFLECT_DAMAGE_MONSTERS.has(foe.code) || foe.code === 80453041)) return attack(victim) > 0;
    // Only a confirmed battle loss with damage to our LP justifies the pop.
    // A defending enemy may win the comparison but cannot destroy our attacker.
    if (!((victim.position ?? 0) & P.ATTACK) || !((foe.position ?? 0) & P.ATTACK)) return false;
    const damage = attack(foe) - attack(victim);
    return damage > 0 && damage >= Math.min(1200, this.lp);
  }
  private phoenixBurn(c: Card) {
    return c.code === C.phoenix && !disabled(c) && !this.obs.hasUsed(C.phoenix) && this.own && this.s.turn > 1;
  }
  private battleValue(c: Card, foe: Card) {
    const value = publicBattleAttackValue({ ...c, attack: attack(c) }, foe, this.context());
    if (face(foe) && !disabled(foe) && (REFLECT_DAMAGE_MONSTERS.has(foe.code) ||
        [18377261, 54862960, 6327734].some(code => code === foe.code) && value <= 0 && attack(c) > attack(foe)))
      return -2000 - attack(c) / 10;
    if (this.phoenixBurn(c) && attack(c) >= this.s.lp[1]) {
      const damage = (foe.position ?? 0) & P.ATTACK ? Math.max(0, attack(foe) - attack(c)) :
        Math.max(0, (foe.defense ?? 0) - attack(c));
      if (damage < this.lp) return 1250 - damage / 20;
    }
    return value <= 0 ? value - Math.max(0, (foe.attack ?? 0) - attack(c)) / 50 : value;
  }
  private attackValue(c: Card, direct = !!c.direct) {
    if (this.obs.cannotAttack.has(slot(c)) || this.obs.declinedAttack.has(slot(c)) ||
      this.obs.oneAttacker && this.obs.attacked.size && !this.obs.attacked.has(slot(c))) return -500;
    if (direct || !this.monsters.length) return this.obs.noDirect || !attack(c) ? -500 :
      attack(c) >= this.s.lp[1] ? 1500 : 55 + attack(c) / 40;
    const best = Math.max(-200, ...this.monsters.map(x => this.battleValue(c, x)));
    return best > 0 ? 90 + best - attack(c) / 120 : best;
  }
  private directDamage(ignoreDefenders = false, excluded?: Card) {
    if (!this.own || this.s.turn < 2 || this.s.phase >= MAIN2 || this.obs.noDirect || this.monsters.length && !ignoreDefenders) return 0;
    const damage = this.board.filter(c => face(c) && (c.position ?? P.ATTACK) & P.ATTACK &&
      (!excluded || !same(c, excluded)) && !this.obs.cannotAttack.has(slot(c)) && !this.obs.declinedAttack.has(slot(c)) &&
      (!this.obs.oneAttacker || !this.obs.attacked.size || this.obs.attacked.has(slot(c)))).map(c =>
      attack(c) * Math.max(0, (this.obs.doubleAttack.has(slot(c)) ? 2 : 1) - (this.obs.attackCount.get(slot(c)) ?? 0)));
    return this.obs.oneAttacker ? Math.max(0, ...damage) : damage.reduce((sum, n) => sum + n, 0);
  }

  private forcedAttackValue(c: Card) {
    const reflectors = this.monsters.filter(x => face(x) && !disabled(x) &&
      REFLECT_DAMAGE_MONSTERS.has(x.code));
    const targets = reflectors.length ? reflectors : this.monsters;
    const outcome = Math.max(-4000, ...targets.map(x => this.battleValue(c, x)));
    return outcome - Number(TERMINALS.has(c.code)) * 160;
  }
  private actor(): Actor {
    const code = resolvePromptCardCode(this.p);
    const desc = artworkDescription(this.p.description || numericDescription(this.p.card?.description));
    const fromDescription = Math.floor(desc / 16);
    const top = this.obs.chain.at(-1);
    const solving = this.obs.resolving;
    const intent = this.obs.intent;
    if (code) {
      const index = effectIndex(code, desc);
      const matching = solving?.code === code ? solving : top?.code === code ? top : undefined;
      const sageLocation = code === C.sage && (this.p.card?.location ?? matching?.location);
      return { code, index: index >= 0 ? index : sageLocation ? Number(sageLocation === L.GY) : intent?.code === code ? intent.index :
        matching ? effectIndex(code, matching.desc) : -1, card: this.p.card && this.card(this.p.card) };
    }
    if (fromDescription && PRINTED[fromDescription]) return { code: fromDescription, index: desc % 16 };
    if (solving) return { code: solving.code, index: effectIndex(solving.code, solving.desc),
      card: this.cards.find(c => c.code === solving.code && same(c, solving)) };
    const hinted = this.obs.hintSource;
    if (hinted && intent?.action !== 'special') {
      if (intent && intent.code !== hinted) this.obs.intent = undefined;
      const matching = top?.code === hinted && !top.solved ? top : undefined;
      return { code: hinted, index: matching ? effectIndex(hinted, matching.desc) : intent?.code === hinted ? intent.index : -1 };
    }
    if (intent) return intent;
    if (top && !top.solved) return { code: top.code, index: effectIndex(top.code, top.desc) };
    return { code: hinted, index: -1 };
  }
  private value(value: number, reason: string, code?: number): Decision {
    if (!this.choices.some(c => c.value === value)) fail('response value absent from opcode ' + this.p.opcode);
    return { answer: { value }, reason, ...(code ? { code } : {}) };
  }
  private command() {
    const op = this.p.opcode;
    if (!this.choices.length) fail('empty native command menu ' + op);
    const rows = this.choices.map(choice => {
      const c = choice.card && this.card(choice.card);
      const command = choice.value & 0xffff;
      const action = op === 16 ? c ? 'activate' : choice.value === -1 ? 'pass' : undefined :
        COMMANDS[choice.label] ?? (op === 11
          ? (['normal', 'special', 'position', 'setMonster', 'set', 'activate', 'battle', 'end', 'shuffle'] as const)[command]
          : (['activate', 'attack', 'main2', 'end'] as const)[command]);
      if (!action || c && c.controller !== 0 || !c && !['end', 'pass', 'main2', 'battle', 'shuffle'].includes(action))
        fail('unknown native command ' + choice.label);
      const index = c ? effectIndex(c.code, description(choice)) : -1;
      let score: number;
      switch (action) {
        case 'activate': score = this.effect(c!, index, false); break;
        case 'normal': score = this.tax(this.normal(c!), [L.HAND], false, false); break;
        case 'special': score = this.special(c!); break;
        case 'attack': score = this.attackValue(c!, choice.label === '直接攻击' || !!c!.direct); break;
        case 'set':
          score = this.setValue(c!); break;
        case 'flip': score = cyberse(c!) && !this.islandReady() ? 124 : -50; break;
        case 'position': score = this.own && this.s.turn > 1 && this.s.phase === MAIN1 &&
          !((c!.position ?? 0) & P.ATTACK) && this.attackValue(c!) > 0 ? 95 : -100; break;
        case 'setMonster': score = !this.board.length && !this.hand.some(x => this.normal(x) > 0) &&
          (this.s.turn > 1 || this.obs.taxes.size) && (c!.defense ?? 0) >= 800 && c!.code !== C.danmari ? 40 : -170; break;
        case 'battle':
          score = this.directDamage() >= this.s.lp[1] ? 1200 : this.s.turn > 1 && this.board.some(x => face(x) && ((x.position ?? P.ATTACK) & P.ATTACK) &&
            this.attackValue(x) > 0) ? 43 : -30; break;
        case 'main2': score = 6; break;
        case 'end': case 'pass': score = 0; break;
        case 'shuffle': score = -500; break;
      }
      if (op === 16 && this.p.forced && c?.forced) score += 3000;
      return { choice, c, action, index, score };
    });
    // A legal one-card negate should cover an engine starter before a revival
    // chain commits three graveyard targets or Allied spends a linked monster.
    const ranked = rank(rows, row => {
      if (!this.enemy || row.action !== 'activate' || row.score <= 0 || this.enemyThreat < 65) return row.score;
      const code = row.c?.code;
      if (code === C.ash || (code === C.imperm || code === C.veiler) && this.enemy.location === L.MZ)
        return row.score + 115;
      return row.score;
    });
    const best = ranked[0].card;
    const exit = op === 11 && best.score < 0
      ? ranked.find(x => x.card.action === 'end' || x.card.action === 'battle')?.card : undefined;
    const attacks = rows.filter(r => r.action === 'attack' && r.c);
    const battleExit = op === 10 && !attacks.some(r => r.score > 0)
      ? rows.find(r => r.action === 'main2') ?? rows.find(r => r.action === 'end') : undefined;
    // Yubel can require an attack by hiding both phase exits in the native menu.
    const forcedAttack = op === 10 && !battleExit && best.score < 0
      ? rank(attacks, r => this.forcedAttackValue(r.c!))[0]?.card : undefined;
    const row = battleExit ?? forcedAttack ?? exit ?? best;
    if (row.score < 0 && !exit && !this.p.forced && row.action !== 'attack')
      fail('native command has no safe actionable response for opcode ' + op);
    this.obs.intent = row.c ? { action: row.action, code: row.c.code,
      index: row.index < 0 ? this.inferEffect(row.c) : row.index, card: row.c } : undefined;
    if (row.action === 'activate' && row.c && [C.imperm, C.veiler, C.danmari, C.sidekick, C.mirror].some(id => id === row.c!.code)) {
      this.obs.negateTarget = this.enemy
        ? { controller: this.enemy.owner, location: this.enemy.location, sequence: this.enemy.sequence ?? 0, code: this.enemy.card }
        : undefined;
    }
    this.obs.arriving = undefined;
    this.obs.hint = this.obs.hintSource = 0;
    return this.value(row.choice.value, forcedAttack
      ? '原核强制攻击，优先降低反伤和终场损失'
      : row.action + ' ' + (row.c?.code ?? row.choice.label), row.c?.code);
  }
  private setValue(c: Card) {
    if (c.code === C.superfactorial)
      return this.superfactorialPrepared() ? 158 : this.obs.taxes.size ? -95 : 101;
    if (MALISS_TRAPS.has(c.code)) {
      if (this.has(c.code, this.backrow) || c.code === C.mtp && !this.safeInteractionColumn()) return -80;
      return c.code === C.mtp && this.extra(C.ransom) && this.spareMalissBanish() && !this.obs.taxes.size ? 260 : 108;
    }
    if (c.code === C.mirror && !this.safeInteractionColumn()) return -80;
    if (c.code === C.imperm && !this.foes.length && !this.board.length) return -50;
    if ([C.imperm, C.impulse, C.called, C.crossout, C.sidekick, C.mirror, C.show, C.challenge, C.shadow,
      C.strike, C.barrier, C.dimensionalGround].some(id => id === c.code))
      return this.backrow.some(x => x.code === c.code) ? -50 : c.code === C.impulse && !this.board.length ? -25 : 88;
    return -120;
  }
  private yesNo() {
    const a = this.actor(), desc = this.p.description ?? 0;
    const source = a.card ?? this.cards.find(x => x.controller === 0 && x.code === a.code &&
      [L.MZ, L.HAND, L.GY, L.BANISHED, L.SZ].some(l => l === x.location)) ?? cardOf(a.code);
    const n = a.index < 0 ? this.inferEffect(source) : a.index;
    let yes: boolean;
    if (this.p.opcode === 13 && (desc === 30 || desc === 31)) {
      const c = this.attacker();
      if (!c) fail('battle confirmation has no attacker');
      yes = this.attackValue(c, desc === 31) > 0;
    } else if (desc === 96 && [C.lightDragon, C.laplacian, C.spirit].some(x => x === a.code)) {
      yes = this.board.some(x => isBoss(x) || x.code === C.lightDragon) && (!!this.enemy || !this.own);
    } else if (a.code === C.infant && n === 2) {
      yes = this.attributeGain(source) > 0;
    } else if (this.p.opcode === 13 && a.code === C.hiyari && n === 2) {
      yes = this.deckLeft(C.ritual) > 0 && !this.has(C.ritual) && this.deck.main.includes(C.leviathan);
    } else if (this.p.opcode === 13 && a.code === C.desavewurm && n === 2) {
      yes = this.monsters.some(x => this.negate(x) > 0);
    } else if (this.p.opcode === 13 && [C.underground, C.ransom, C.mtp, C.chessy].some(x => x === a.code) && n === 3) {
      yes = a.code === C.underground
        ? this.deck.main.some(id => this.deckLeft(id) && this.banishReward(cardOf(id)) > 0) ||
          [...this.grave, ...this.hand].some(x => this.banishReward(x) > 0)
        : this.effect(source, n, true) > 0;
    } else {
      if (!a.code) fail('unattributed native yes/no description ' + desc);
      yes = this.effect(source, n, true) > 0;
    }
    if (yes && this.p.opcode === 12 && !(a.code === C.infant && n === 2) && desc !== 96) {
      this.obs.intent = { action: 'activate', code: a.code, index: n, card: source };
      if ([C.imperm, C.veiler, C.danmari, C.sidekick, C.mirror].some(id => id === a.code)) {
        this.obs.negateTarget = this.enemy
          ? { controller: this.enemy.owner, location: this.enemy.location, sequence: this.enemy.sequence ?? 0, code: this.enemy.card }
          : undefined;
      }
    }
    return this.value(Number(yes), (yes ? '接受' : '保留') + '效果 ' + a.code + '/' + n, a.code);
  }
  private option() {
    const actor = this.actor();
    if (!this.choices.length) fail('empty native option menu');
    const list = this.choices.map(c => {
      const d = description(c);
      const code = PRINTED[Math.floor(d / 16)] ? Math.floor(d / 16) : actor.code;
      const n = effectIndex(code, d);
      let score = -Infinity;
      switch (code) {
        case C.talent:
          if (n === 0 && !this.obs.droll) score = 220;
          if (n === 1 && this.free() > 0 && this.monsters.some(x => this.removal(x, 'return', false) >= 70)) score = 325;
          if (n === 2 && this.foeHandCount()) score = this.setup() && !this.monsters.length ? 253 : 185;
          break;
        case C.superfactorial:
          if (n === 1 && this.superfactorialLine()) score = 290;
          if (n === 0) score = 97;
          break;
        case C.laplacian:
          if (n === 0) score = 115;
          if (n === 1) score = Math.max(140, ...this.monsters.map(x => 160 + this.removal(x, 'send', false)));
          if (n === 2) score = Math.max(125, ...this.foes.filter(x => x.location === L.SZ).map(x => 150 + this.removal(x, 'send', false)));
          break;
        case C.lightningStorm:
          if (n === 0) score = this.monsters.filter(x => (x.position ?? 0) & P.ATTACK)
            .reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)), 0);
          if (n === 1) score = this.foes.filter(x => x.location === L.SZ)
            .reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)), 0);
          break;
        case C.thrust:
          if (d === 1153) score = this.monsters.length ? 100 : 235;
          if (d === 1190) score = this.monsters.length ? 270 : 80;
          break;
        case C.barrier: {
          const types: Readonly<Record<number, number>> = { 1057: RITUAL, 1056: FUSION, 1063: SYNCHRO,
            1073: XYZ, 1074: 0x1000000 };
          if (types[d]) score = 100 + this.monsters.filter(x => type(x, types[d])).length * 180 -
            this.board.filter(x => type(x, types[d]) && isBoss(x)).length * 115 +
            Number(types[d] === XYZ) * 12;
          break;
        }
        case C.magician:
          if (d === 1191) score = this.deckLeft(C.dotscaper) || !this.has(C.danmari, this.grave) && this.deckLeft(C.danmari) ? 240 : 90;
          if (d === 1152) score = this.obs.noSpecial ? 20 : 210;
          break;
        case C.alembertian:
          if (n >= 0 && n <= 2) score = n === 0 ? 260 : n === 2 && this.deckLeft(C.superfactorial) ? 190 : 100;
          break;
      }
      return { c, code, n, score };
    });
    const { card: best } = rank(list, x => x.score)[0];
    if (!Number.isFinite(best.score)) fail('unmapped native option descriptions ' + this.choices.map(description).join(','));
    if (best.code === C.superfactorial) {
      this.obs.factorialDestination = best.n === 1 ? this.superfactorialLine()?.code ?? 0 : 0;
      if (this.obs.intent?.code === best.code) this.obs.intent.index = best.n;
    }
    return this.value(best.c.value, '选择效果分支 ' + best.n, best.code);
  }

  private selectScore(c: Card, a: Actor, pool: readonly Card[]) {
    const { code, index } = a, h = this.hint;
    const loc = c.location, own = c.controller === 0;
    if (!own && code === C.singu && index !== 1) return this.singuTarget(c);
    if (own && code === C.magnamhut && h === H.hand && (loc === L.DECK || loc === L.GY))
      return this.handValue(c) + Number(loc === L.DECK) * 20 - Number(this.has(c.code)) * 160;
    if (own && code === C.chessy && loc === L.HAND && !this.canSpendCheshireCard(c)) return -Infinity;
    if (code === C.meet && (loc === L.HAND || loc === L.EXTRA)) return this.meetRevealValue(c);
    if (code === C.meet && loc === L.DECK && this.obs.meetReveal) {
      const reveal = this.obs.meetReveal;
      return this.search(c, code) + Number(this.meetSummon(reveal, c)) * 220;
    }
    if ((code === C.magnamhut || code === C.druiswurm) && loc === L.GY && (h === H.banish || h === H.target)) {
      const active = this.obs.resolving?.code === code ? this.obs.resolving : this.obs.chain.findLast(e => e.controller === 0 && e.code === code);
      const response = active ? this.chains.find(e => e.owner === 1 && e.key === String(active.chainIndex - 1)) : this.enemy;
      return this.bystialTarget(c, response);
    }
    if (code === C.island && loc === L.HAND) {
      if (!smallIgnister(c) || this.obs.islandAttributes.has(originalAttr(c))) return -Infinity;
      const knightLive = this.live(C.templar) && !this.obs.hasUsed(C.templar);
      const concurrent = this.templarCandidates().filter(x => attr(x) === originalAttr(c)).length;
      const diversity = knightLive && this.extra(C.arrival) ? 145 - concurrent * 35 -
        Number(originalAttr(c) === DARK) * 145 : 0;
      return this.handValue(c) + diversity + Number(c.code === C.bururu && !this.has(C.danmari, this.grave)) * 30 -
        Number(c.code === C.wizard && this.extraCyberse() && !this.obs.hasUsed(C.wizard)) * 55;
    }
    if (code === C.connect && loc === L.HAND) {
      const dark = attr(c) === DARK;
      if (dark && this.taxRoom() < 1) return -Infinity;
      const useful = [C.achichi, C.pikari, C.backup, C.doyon, C.bururu, C.rabbit].some(x => x === c.code);
      if (dark) {
        const raw = (this.free() > 0 && !this.obs.noSpecial ? 270 : 130) +
          this.handValue(c) / 3 + Number(useful) * 35 - Number(c.code === C.wizard && this.extraCyberse()) * 100;
        const taxed = this.free() > 0 && !this.obs.noSpecial ? this.tax(raw, [L.HAND]) : raw;
        const hasTaxFreeNonDark = !this.obs.droll && this.hand.some(x => cyberse(x) && attr(x) !== DARK);
        if (this.obs.cost([L.HAND]) > 0 && hasTaxFreeNonDark) return Math.min(taxed, 50) - 100;
        return taxed;
      }
      return 130 - this.handValue(c) / 4;
    }
    if (code === C.terahertz || code === C.bururu && loc === L.DECK ||
      [C.circular, C.magician].some(id => id === code) && loc === L.DECK && h === H.grave) return this.dump(c, code);
    if (code === C.island && loc === L.GY) {
      const value = this.handValue(c) + Number(c.code === C.danmari) * 240 +
        Number(smallIgnister(c) && this.live(C.templar)) * 70;
      return 270 - value + Number(this.grave.filter(g => g.code === c.code).length > 1) * 65;
    }
    if (code === C.linguriboh && h === H.release && own) return this.compulsoryCost(c);
    if (code === C.linkslayer && h === H.destroy)
      return own || loc !== L.SZ ? -Infinity : 300 + this.removal(c);
    if (code === C.ritual && h === H.release && own)
      return Number(loc === L.GY) * 180 + (c.level ?? 0) * 9 + this.compulsoryCost(c) / 20 -
        Number(c.code === C.danmari) * 90;
    if (code === C.sage && index === 1)
      return this.sageRecoveryTarget(c) ? this.search(c, code) : -Infinity;
    if (code === C.saber && index === 1 && loc === L.MZ) {
      const source = a.card ?? this.board.find(x => x.code === code);
      return source ? this.saberLevelValue(source, c) : -Infinity;
    }
    if (code === C.saber && index === 2 && own && loc === L.DECK)
      return this.isAiSpell(c.code) && type(c, SPELL) ? this.search(c, code) : -Infinity;
    if (this.p.opcode === 15 && code === C.sp && index !== 1 && [L.MZ, L.SZ, L.GY].some(x => x === loc))
      return own ? -Infinity : (loc === L.GY ? 350 : 600) + this.removal(c, 'banish');
    if (code === C.allure || own && (h === H.discard || code === C.mining && loc === L.HAND ||
      code === C.backup && loc === L.HAND || code === C.disciple && loc === L.HAND)) return this.discard(c, code);
    if (code === C.crossout && own && loc === L.DECK) {
      const enemy = this.chains.findLast(e => e.owner === 1 && !e.disabled);
      return c.code === enemy?.card ? 500 : 130 - this.handValue(c);
    }
    if (code === C.circular && loc === L.DECK) return c.code === C.superfactorial ? 470 : this.dump(c, code);
    if (code === C.access && loc === L.GY && h !== H.banish)
      return (c.link ?? 0) * 100 + Number(c.code === C.update) * 20;
    if (code === C.called && !own && loc === L.GY && c.code === this.calledTargetCode()) return 5000;
    if (code === C.access && own && h === H.banish) return this.accessCost(c);
    if (code === C.witch && h === H.grave && own) {
      const guard = guardBossCostScore(c, code, isBoss);
      return guard !== undefined ? guard : this.discard(c, code);
    }
    if (code === C.allied && own && loc === L.MZ)
      return type(c, LINK) && !HARD_TERMINALS.has(c.code) ? this.materialValue(c, C.allied) + 30 : -Infinity;
    if (code === C.whiteBinder && h === H.banish)
      return own ? this.banishReward(c) : 200 + this.removal(c, 'banish');
    if ([C.rabbit, C.whiteBinder].some(id => id === code) && h === H.set && own && MALISS_TRAPS.has(c.code))
      return 250 + this.malissTrapTargets(c) - Number(c.code === C.mtp && !this.safeInteractionColumn()) * 100;
    if (code === C.hearts) {
      if (own && loc === L.BANISHED)
        return 135 - this.banishReward(c) / 2 + Number(c.code === C.ransom && this.lp > 900) * 60;
      if (loc === L.MZ || loc === L.SZ)
        return own ? -Infinity : 400 + this.removal(c, 'banish', false);
    }
    if ([C.underground, C.sarc, C.dormouse, C.march, C.ransom, C.chessy, C.mtp, C.gwc, C.tb, C.mirror].some(id => id === code) &&
      (h === H.banish || own && (loc === L.MZ || loc === L.HAND || loc === L.GY) &&
        code !== C.march && code !== C.mirror && code !== C.ransom && code !== C.gwc && code !== C.tb && code !== C.underground)) {
      if (!own) return 400 + this.removal(c, 'banish', code !== C.mtp);
      if (c.location === L.MZ && HARD_TERMINALS.has(c.code)) return -Infinity;
      if (code === C.mtp && loc === L.MZ && this.obs.resolving?.code === C.mtp &&
        pool.some(x => x.controller === 1)) return -Infinity;
      if (c.code === C.mirror && loc === L.DECK && !this.obs.droll) return 185;
      const spareBodies = this.board.filter(x => face(x) && !TERMINALS.has(x.code) && x.code !== C.ransom);
      const canStockHearts = code === C.underground && this.s.turn === 1 && !this.obs.taxes.size &&
        this.extra(C.hearts) && this.live(C.ransom) && (spareBodies.length >= 3 || spareBodies.length === 2 &&
          !this.obs.normalSummoned && this.hand.some(x => PAWNS.has(x.code)));
      const keepsFuel = canStockHearts && loc === L.GY && PAWNS.has(c.code) && this.banishReward(c) === 0;
      const standaloneDormouse = code === C.underground && c.code === C.dormouse && !this.obs.taxes.size &&
        this.banishReward(c) >= 100 && !this.obs.hasUsed(C.dormouse) &&
        !this.board.some(x => MALISS.has(x.code)) && !this.hand.some(x => PAWNS.has(x.code)) && this.deckLeft(C.rabbit);
      return this.banishReward(c) + Number(keepsFuel) * 340 + Number(standaloneDormouse) * 175 + Number(c.code === C.rabbit &&
        [...MALISS_TRAPS].some(id => this.deckLeft(id) && !this.has(id, this.backrow)) && !this.obs.hasUsed(C.rabbit)) * 115 +
        Number(c.code === C.dormouse && !this.obs.hasUsed(C.dormouse)) * 58 +
        Number(loc === L.GY) * 15 - (loc === L.MZ ? 35 : 0);
    }
    if ((code === C.templar || code === C.allied || code === C.superfactorial || code === C.singu && index === 1 ||
      code === C.wizard || code === C.transcode || code === C.splash || code === C.firewall && index === 1 ||
      code === C.reborn || code === C.spirit || code === C.sidekick || code === C.pegasus && index === 1 ||
      code === C.witch && h === H.summon || h === H.summon) && own && [L.GY, L.HAND, L.BANISHED].some(x => x === loc) &&
      h !== H.banish && h !== H.hand) return this.revival(c, code);
    if (loc === L.DECK && own) {
      if (h === H.banish) return this.banishReward(c);
      if (h === H.grave) return this.dump(c, code);
      if (h === H.summon) return code === C.tb ? this.handValue(c) + Number(c.code === C.dormouse) * 90 : this.revival(c, code);
      if (h === H.set && code === C.rabbit) return this.search(c, code);
      if (h === H.hand || [C.achichi, C.pikari, C.backup, C.infant, C.meet, C.connect, C.mining,
        C.terra, C.alembertian, C.wicckid, C.igniter, C.witch, C.mtp, C.ransom, C.mirror,
        C.thrust, C.hiyari, C.doshin].some(x => x === code)) return this.search(c, code);
    }
    if (!own) {
      if (code === C.friendship && h !== H.disable && loc === L.MZ) return attack(c);
      if (loc === L.HAND) return c.code ? this.handValue(c) : 10;
      if (h === H.disable || [C.danmari, C.imperm, C.veiler, C.sidekick, C.mirror].some(id => id === code)) {
        const target = this.respondingEnemy(code);
        const exact = Boolean(target && target.code === c.code && target.controller === c.controller &&
          target.location === c.location && target.sequence === c.sequence);
        return this.negate(c, code) + Number(exact) * 250;
      }
      if (code === C.subtraction) return attack(c) + Number(this.battle) * 150;
      if (code === C.wizard) return attack(c) - (c.defense ?? 0);
      if (code === C.talent) return this.removal(c, 'return', false) + attack(c) / 40;
      const mode: RemovalMode = h === H.banish || code === C.hearts || code === C.sp ? 'banish' :
        h === H.return || [C.singu, C.firewall, C.pegasus].some(id => id === code) ? 'return' :
          h === H.grave || code === C.laplacian || code === C.druiswurm ? 'send' : 'destroy';
      return 300 + this.removal(c, mode, ![C.hearts, C.access, C.lightDragon, C.laplacian].some(id => id === code));
    }
    if (loc === L.OVERLAY || h === H.detach) return (MATH.has(c.code) && !this.has(c.code, this.grave) ? 175 : 70) +
      this.dump(c, code) / 10;
    if (loc === L.GY || loc === L.BANISHED) {
      if (h === H.banish) return this.banishReward(c) + 120 - this.revival(c, code) -
        Number(c.code === C.danmari || c.code === C.desavewurm || c.code === C.pegasus) * 150;
      if (h === H.hand || code === C.doyon || code === C.saber || code === C.march) return this.search(c, code);
      if (h === H.deck) return 150 - this.revival(c, code);
      if (code === C.singu || code === C.firewall) return h === H.summon ? this.revival(c, code) : 60 + this.handValue(c) / 3;
    }
    if (loc === L.MZ) {
      if (code === C.gatchiri && index === 1 || code === C.almiraj && h !== H.release)
        return Number(isBoss(c)) * 230 + Number(this.threatened(c)) * 120 + attack(c) / 30;
      if (code === C.pikari)
        return c.level !== 4 && !type(c, TUNER) ? 190 : 95;
      if (code === C.shadow || code === C.friendship) return Number(isBoss(c)) * 220 + attack(c) / 20;
      if (code === C.subtraction) return isBoss(c) ? -Infinity : 90 - attack(c) / 30;
      const guard = guardBossCostScore(c, code, isBoss);
      if (h === H.destroy || code === C.arrival || code === C.phoenix || HARD_TERMINALS.has(c.code)) return -Infinity;
      if (guard !== undefined) return guard;
      if (h === H.release || [C.gatchiri, C.hiyari, C.kurikurinku, C.alembertian, C.igniter, C.disciple,
        C.linguriboh, C.witch, C.lizard, C.sp, C.leviathan].some(id => id === code))
        return this.materialValue(c, code) - Number(disabled(c) && code === C.gatchiri) * 200 +
          Number(code === C.kurikurinku && this.threatened(c)) * 260;
    }
    if (loc === L.EXTRA && own) {
      if (code === C.superfactorial) {
        const target = this.obs.factorialDestination || this.superfactorialLine()?.code;
        return c.code === target ? 380 : c.code === C.laplacian ? 220 : c.code === C.alembertian ? 140 : -Infinity;
      }
      if (FUSION_SOURCES.has(code)) return c.code === C.desavewurm ? 320 : c.code === C.golem ? 260 : -Infinity;
      if (code === C.show) return this.showValue(c);
      if (code === C.tb) return this.allowed(c) && QUEENS.has(c.code) ? 450 + Number(c.code === C.hearts) * 60 : -Infinity;
      if (QUICK_LINK.has(code)) {
        const ip = this.board.find(x => x.code === C.ip && !disabled(x));
        return this.special(c, code === C.ip ? ip : undefined);
      }
    }
    if (loc === L.HAND && own) {
      if (h === H.deck || h === H.banish) return this.discard(c, code);
      if (h === H.confirm) return this.handValue(c);
    }
    return this.compulsoryCost(c);
  }

  /** Use for a mandatory native cost or a selection imposed by an opposing effect. */
  private compulsoryCost(c: Card) {
    if (c.controller === 1) return 200 + Math.max(0, this.removal(c, 'send', false));
    if (c.location === L.MZ)
      return 160 - Number(TERMINALS.has(c.code)) * 1800 - attack(c) / 20 - (c.link ?? 0) * 22 +
        Number(disabled(c)) * 80;
    if (c.location === L.SZ) return 145 - Number(face(c) && c.code === C.island) * 175 - this.handValue(c) / 2;
    if (c.location === L.GY || c.location === L.BANISHED)
      return 140 - Number(c.code === C.danmari || c.code === C.desavewurm || c.code === C.pegasus) * 220 -
        this.handValue(c) / 2;
    return this.discard(c, 0);
  }

  private pick(rows: readonly Selection[], reason: string, code?: number): Decision {
    if (rows.length > 63 || rows.some(r => !Number.isFinite(r.score))) fail('no safe legal group for ' + reason);
    return { answer: { indices: rows.map(r => r.index) }, reason, ...(code ? { code } : {}) };
  }
  private finish(reason: string, code?: number): Decision {
    if (!this.p.finishable) fail('native group cannot be finished: ' + reason);
    return { answer: { cancel: true }, reason, ...(code ? { code } : {}) };
  }
  private selection() {
    const a = this.actor(), op = this.p.opcode;
    const { code } = a;
    if (!this.p.cards) fail('missing native selection candidates');
    const cards = this.p.cards.map(c => this.card(c));
    const selected = (this.p.selected ?? []).map(c => this.card(c));
    const pool = [...selected, ...cards];
    const min = this.p.min ?? 1, max = this.p.max ?? min;
    if (!integer(min, 0, 63) || !integer(max, 0, 255) || op !== 20 && min > max)
      fail('invalid selection bounds');
    if (op === 15 && (this.obs.intent?.action === 'attack' || this.hint === H.attack) &&
      isBattleAttackTargetPrompt(this.own, this.battle, this.chains.length, min, max, cards)) {
      const attacker = this.attacker();
      if (!attacker) fail('missing native attacker for target prompt');
      const rows = rank(cards, c => this.battleValue(attacker, c));
      const best = rows[0];
      if (best.score <= 0 && this.p.cancelable) {
        this.obs.declinedAttack.add(slot(attacker));
        return { answer: { cancel: true }, reason: '战斗对象均会反伤或亏损，放弃可取消的攻击', code: attacker.code };
      }
      return this.pick([best], '选择实际战斗对象', attacker.code);
    }

    const summoning = this.obs.intent?.action === 'special' ? this.obs.intent.code : 0;
    const destination = this.obs.intent?.destination || summoning ||
      (type(cardOf(code), LINK | SYNCHRO | XYZ) && (this.hint === H.link || this.hint === H.xyz ||
        this.hint === H.synchro || op === 26 && !this.obs.resolving && !NON_MATERIAL.has(code) &&
        pool.length && pool.every(faceMonster)) ? code : 0);
    const extraPick = pool.length > 0 && pool.every(c => c.location === L.EXTRA);
    const material = !extraPick && (op === 20 || [H.link, H.xyz, H.synchro, H.fusion, H.ritual].includes(this.hint) ||
      destination > 0 && isMaterialSelectionPrompt(op, destination, pool, NON_MATERIAL, FUSION_SOURCES) ||
      destination > 0 && pool.every(c => c.location === L.MZ) ||
      FUSION_SOURCES.has(code) && !(code === C.sage && a.index === 1) &&
        isMaterialSelectionPrompt(op, code, pool, NON_MATERIAL, FUSION_SOURCES));

    if (op === 20) {
      const ranked = rank(cards, c => this.materialValue(c, destination || code)).filter(r => Number.isFinite(r.score));
      let plan: Selection[] | undefined, best = -Infinity;
      groups(ranked, Math.min(max, 6), rows => {
        const value = rows.reduce((n, x) => n + (x.card.tribute ?? 1), 0);
        const score = rows.reduce((n, x) => n + x.score - 180, 0);
        if (value >= min && score > best) { best = score; plan = [...rows]; }
      });
      if (!plan) fail('no legal tribute group reaches ' + min);
      return this.pick(plan, '按解放权重支付召唤素材', code);
    }

    if (op === 15 && code === C.sp && a.index !== 1 &&
      cards.every(c => c.controller === 0 && [L.MZ, L.SZ, L.GY].some(loc => c.location === loc))) {
      if (this.hint === H.fieldOrGrave && this.p.cancelable && this.foeGrave.length)
        return { answer: { cancel: true }, reason: '小夜骑士切换至对方墓地除外', code };
      fail('S:P removal menu has no opposing target');
    }
    // SELECT_CARD starts a core Synchro procedure by asking for just the tuner.
    // The next SELECT_SUM carries that tuner as mandatory and supplies the weights.
    if (op === 15 && destination && type(cardOf(destination), SYNCHRO) &&
      this.hint === H.synchro && min === 1 && max === 1) {
      const rows = rank(cards, tuner => {
        const plan = this.nonLinkPlan(destination, this.board.filter(c => !same(c, tuner)), [tuner]);
        return plan ? 300 + plan.score / 10 : this.compulsoryCost(tuner) / 10;
      });
      if (!rows.length) fail('empty native Synchro tuner menu');
      return this.pick([rows[0]], '选择同调调整，交由原核询问余下素材', destination);
    }

    const math = code === C.superfactorial && !extraPick && pool.length > 0 && pool.every(c => c.location === L.GY);
    const mathCount = math ? this.obs.factorialDestination === C.laplacian ? 3 :
      this.obs.factorialDestination === C.alembertian ? 2 : this.superfactorialLine()?.count ?? 0 : 0;
    const pair = op === 26 && code === C.sp && !material && pool.some(c => c.controller === 1) &&
      pool.some(c => c.controller === 0);
    let rows: Selection[];
    let plan: Plan | undefined;
    if (material && destination && type(cardOf(destination), LINK | SYNCHRO | XYZ)) {
      const target = cardOf(destination);
      const ip = code === C.ip ? this.board.find(x => x.code === C.ip) : undefined;
      plan = type(target, LINK)
        ? this.linkPlan(destination, cards, selected, ip, op === 26 ? 1 : min, op === 26 ? target.link : max)
        : this.nonLinkPlan(destination, cards, selected);
      if (!plan && !type(target, SYNCHRO) && op !== 26) fail('no legal material group for ' + destination);
      rows = plan ? rank(cards, c => this.materialValue(c, destination))
        .filter(r => plan!.cards.some(x => same(x, r.card))) :
        rank(cards, c => this.compulsoryCost(c));
    } else if (math) {
      rows = rank(cards, c => MATH.has(c.code) && c.level === 4 &&
        !selected.some(x => x.code === c.code) ? this.revival(c, code) : -Infinity);
      // SelectSubGroup may advertise a per-toggle bound of one.
      if (op === 26 && this.p.finishable && selected.length >= mathCount) {
        this.obs.factorialDestination = selected.length >= 3 ? C.laplacian : C.alembertian;
        return this.finish('确认不同名斩机的超阶乘组合', code);
      }
    } else if (material) {
      rows = rank(cards, c => c.controller === 1 && code === C.love ? this.removal(c, 'send', false) + 250 :
        this.materialValue(c, code));
    } else {
      rows = rank(cards, c => this.selectScore(c, a, pool));
    }

    if (pair) {
      const own = selected.filter(c => c.controller === 0).length;
      const foe = selected.length - own;
      if (this.p.finishable && (own === 1 && foe === 1 || shouldStopPairedUnselect(selected, cards, isBoss)))
        return this.finish('确认双方暂时除外各一张', code);
      if (own !== foe) rows = rows.filter(r => r.card.controller === Number(own > foe));
      else if (!selected.length) rows = rows.filter(r => r.card.controller === 1);
    }
    let legal = rows.filter(r => Number.isFinite(r.score));
    if (op === 26) {
      const planDone = plan && plan.cards.length === selected.length;
      const moreMath = math && selected.length < mathCount && legal.length > 0;
      const showAttack = this.attacker();
      const showTotal = selected.reduce((sum, c) => sum + attack(c), 0);
      const showGroup = code === C.show && extraPick;
      if (showGroup && showAttack)
        legal = legal.filter(r => showTotal + attack(r.card) <= attack(showAttack));
      const moreShow = showGroup && legal.some(r => r.score >= 105) && selected.length < this.free();
      if (this.p.finishable && (planDone || !legal.length || !plan && !pair && !moreMath && !moreShow && selected.length >= min))
        return this.finish('确认原核允许提交的组合', destination || code);
      if (legal.length) return this.pick([legal[0]], '加入可完成当前组合的素材或对象', destination || code);
      // The engine has already filtered each offered extension for completion.
      // Our protection is a ranking here, after effects or materials are committed.
      const [required] = rank(cards, c => this.compulsoryCost(c));
      if (required) return this.pick([required], '选择原核要求的最低损失素材或对象', destination || code);
      const [undo] = rank(selected, c => -this.compulsoryCost(c));
      if (undo) return this.pick([{ ...undo, index: cards.length + undo.index }], '撤回选中卡以继续原核组合', destination || code);
      fail('empty unfinished native toggle menu ' + (destination || code));
    }

    let count = min;
    if (plan) count = plan.cards.length;
    if (math && mathCount) count = Math.max(min, Math.min(max, mathCount, new Set(legal.map(r => r.card.code)).size));
    if (code === C.show && extraPick && max > min) {
      const attacker = this.attacker();
      const budget = attacker ? Math.floor(attack(attacker) / 2300) : max;
      count = Math.max(min, Math.min(max, this.free(), budget, legal.filter(r => r.score >= 105).length));
    }
    if (code === C.templar && pool.every(c => c.location === L.GY) && a.index !== 1 ||
        code === C.allied && pool.every(c => c.location === L.GY)) {
      const source = a.card ?? this.board.find(x => x.code === code);
      const room = source ? linkedFree(source, this.field).length : max;
      count = Math.max(min, Math.min(max, room, legal.length));
    }
    if (code === C.linkslayer && this.hint === H.discard && max > min) {
      const targets = this.foes.filter(x => x.location === L.SZ && this.removal(x) >= 55).length;
      count = Math.max(min, Math.min(max, targets, legal.filter(r => r.score >= 90).length));
    }
    if (code === C.singu && pool.every(c => c.controller === 1) ||
      [C.lightDragon, C.pegasus, C.linkslayer].some(x => x === code) && pool.every(c => c.controller === 1))
      count = Math.max(min, Math.min(max, legal.filter(r => r.score > 300).length));
    if (count < min || count > max || cards.length < min) fail('invalid mandatory native selection size');
    let picked = legal.slice(0, count);
    if (code === C.templar && a.index !== 1 && pool.every(c => c.location === L.GY) &&
      count >= 2 && legal.length > count && this.extra(C.arrival)) {
      const fieldAttributes = new Set(this.board.filter(face).map(attr));
      let best = -Infinity;
      groups(legal, count, batch => {
        if (batch.length !== count) return;
        const attributes = new Set([...fieldAttributes, ...batch.map(x => attr(x.card))]);
        const score = attributes.size * 230 + batch.reduce((n, x) => n + x.score, 0);
        if (score > best) { best = score; picked = [...batch]; }
      });
    }
    if (picked.length < min) {
      if (code === C.sp && a.index !== 1 || code === C.achichi && a.index === 1)
        fail('mandatory removal has no permitted target for ' + code);
      const remaining = rank(cards, c => this.compulsoryCost(c)).filter(r => !picked.some(x => x.index === r.index));
      picked.push(...remaining.slice(0, min - picked.length));
    }
    if (extraPick && count === 1 && (this.hint === H.summon || QUICK_LINK.has(code) ||
      FUSION_SOURCES.has(code) || code === C.superfactorial)) {
      const prior = this.obs.intent;
      this.obs.intent = { ...(prior ?? { ...a, action: 'activate' }), destination: picked[0].card.code };
    }
    if (math && count) this.obs.factorialDestination = count >= 3 ? C.laplacian : C.alembertian;
    if (code === C.meet && picked[0] && [L.HAND, L.EXTRA].some(loc => picked[0].card.location === loc))
      this.obs.meetReveal = picked[0].card;
    return this.pick(picked, '为 ' + (destination || code) + ' 选择 ' + count + ' 张卡', destination || code);
  }

  private sum() {
    const mandatory = (this.p.mandatory ?? []).map(c => this.card(c));
    const cards = this.p.cards?.map(c => this.card(c));
    const { target, mode = 0, min = 0, max = 0 } = this.p;
    if (!cards || !integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) ||
      !integer(max, 0, 255) || mandatory.length > 63) fail('invalid native material sum');
    const actor = this.actor();
    const code = this.obs.intent?.destination ?? actor.code;
    // At-least groups must be irreducible. The low/high evaluation mirrors the
    // native sum procedure, including its single high-bit encoded weight.
    type Sum = { indices: number[]; total: number; floor: number; smallest: number; score: number };
    let states = new Map<string, Sum>([['0', { indices: [], total: 0, floor: 0, smallest: Infinity, score: 0 }]]);
    const limit = Math.min(63 - mandatory.length, mode ? cards.length : max || cards.length);
    for (const [i, c] of [...mandatory, ...cards].entries()) {
      const fixed = i < mandatory.length;
      const param = c.parameter ?? c.level;
      if (!integer(param, 1)) fail('missing native material weight');
      const low = param & 0x80000000 ? param & 0x7fffffff : param & 0xffff;
      const high = param & 0x80000000 ? low : param >>> 16 || low;
      const next = fixed ? new Map<string, Sum>() : new Map(states);
      const materialScore = this.materialValue(c, code);
      const score = Number.isFinite(materialScore) ? materialScore : this.compulsoryCost(c) - 3000;
      for (const state of states.values()) {
        if (!fixed && state.indices.length >= limit) continue;
        for (const weight of mode ? [Math.max(low, high)] : low === high ? [low] : [low, high]) {
          const total = state.total + weight;
          const floor = state.floor + Math.min(low, high), smallest = Math.min(state.smallest, low, high);
          if (mode ? floor - smallest >= target : total > target) continue;
          const indices = fixed ? state.indices : [...state.indices, i - mandatory.length];
          const value = state.score + (fixed ? 0 : score - 160);
          const key = mode ? [indices.length, total, floor, smallest].join(':') : indices.length + ':' + total;
          if (value > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, total, floor, smallest, score: value });
        }
      }
      states = next;
    }
    const [best] = rank([...states.values()].filter(g => mode ? g.total >= target :
      g.total === target && (g.indices.length >= min || g.indices.length === 0 && mandatory.length > 0)), g => g.score);
    if (!best) fail('no safe native material sum reaches ' + target);
    return { answer: { indices: best.card.indices }, reason: '提交等级或素材值合计 ' + target, ...(code ? { code } : {}) };
  }

  private places() {
    const a = this.actor();
    const places = this.p.places, rawCount = this.p.count ?? 1, count = Math.max(1, rawCount);
    if (!places || !integer(rawCount, 0, places.length) || count > places.length || places.some(p => p.location !== L.MZ && p.location !== L.SZ ||
      p.sequence > (p.location === L.MZ ? 6 : 7))) fail('invalid native place menu');
    const dest = this.obs.intent?.destination ?? (this.obs.intent?.action === 'special' ? this.obs.intent.code : 0);
    const moving = a.code === C.infant && a.index === 1 && this.p.opcode === 24;
    const infant = moving ? a.card ?? this.board.find(x => x.code === C.infant && !disabled(x)) : undefined;
    const knight = this.board.find(x => x.code === C.templar && !disabled(x));
    const allied = this.board.find(x => x.code === C.allied && !disabled(x));
    const source = this.board.find(x => x.code === a.code && !disabled(x));
    const revival = [C.templar, C.allied, C.transcode, C.splash].some(id => id === a.code) && !dest;
    const pendingTemplar = this.obs.chain.some(e => e.code === C.templar && !e.solved && !e.negated);
    const ranked = rank(places, p => {
      const center = 10 - Math.abs(2 - p.sequence);
      if (moving) {
        const linked = infant && p.controller === 0 && p.location === L.MZ && p.sequence < 5 &&
          pointsTo(infant, p) && empty(p, this.field);
        return center + Number(!!linked) * 220 + Number(!!linked && !!knight && !pointsTo(knight, p)) * 150;
      }
      if (this.p.opcode === 24) return Number(p.controller === 1) * 120 + Number(p.location === L.MZ) * 35 + center;
      if (p.controller !== 0) return -120 + center;
      if (p.location === L.SZ) {
        if ([C.island, C.underground].some(id => id === a.code) && p.sequence === 5) return 170;
        const backrow = [a.code, this.hint, this.obs.intent?.code];
        const protectColumn = backrow.includes(C.mtp) || backrow.includes(C.mirror);
        const mirror = this.mirroredSet(p.sequence);
        const preferredTrapColumn = protectColumn ? [4, 1, 0, 2, 3][p.sequence] ?? 0 : 0;
        return center + preferredTrapColumn * 4 - Number(mirror) * (protectColumn ? 220 : 25) -
          Number(this.obs.impermBlocks(p.sequence)) * 800;
      }
      if (dest && type(cardOf(dest), LINK)) {
        return this.linkPlaceValue(cardOf(dest, L.MZ, p.sequence), dest) + center;
      }
      if (revival && source && [C.templar, C.allied, C.transcode].some(id => id === a.code))
        return Number(pointsTo(source, p)) * 210 + center;
      if (a.code === C.exceed && pendingTemplar && knight)
        return center - Number(pointsTo(knight, p)) * 140;
      if (knight && !this.obs.hasUsed(C.templar) && this.templarCandidates().length && a.code !== C.templar) {
        // Use the edge of Templar's footprint first. A second Infant on that
        // edge can move out before Templar resolves.
        if (pointsTo(knight, p)) return 145 + Number(p.sequence >= 1 &&
          !pointsTo(knight, cardOf(0, L.MZ, p.sequence - 1))) * 35 + center;
      }
      const bridge = this.board.some(x => x.code === C.wicckid && !this.obs.hasUsed(C.wicckid) && pointsTo(x, p));
      const preserve = allied && pointsTo(allied, p);
      return 40 + center + Number(bridge) * 95 - Number(!!preserve) * 38 - Number(p.sequence >= 5) * 25;
    });
    if (ranked.slice(0, count).some(r => !Number.isFinite(r.score))) fail('no legal place for ' + a.code);
    return { answer: { indices: ranked.slice(0, count).map(r => r.index) },
      reason: moving ? '暗幼童移位并尽量腾出暗骑士连接端' : '按连接端与场地空间放置', ...(dest || a.code ? { code: dest || a.code } : {}) };
  }

  private declareCard(): Decision {
    if (this.actor().code !== C.crossout) fail('unmapped native card declaration');
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters)) fail('invalid Crossout declaration filter');
    // Crossout enumerates physical cards still in the Deck with an OR of
    // ISCODE predicates. Decode them before comparing normalized identities.
    const isCode = 0x40000100, or = 0x40000005;
    const allowed = new Set<number>();
    for (let i = 0; i < filters.length;) {
      const first = i === 0, code = filters[i++];
      if (!integer(code, 1, 0x3fffffff) || filters[i++] !== isCode || (!first && filters[i++] !== or))
        fail('invalid Crossout declaration filter');
      allowed.add(code);
    }
    const catalog = this.p.announceCards ?? [];
    const pool = new Set(catalog.filter(c => !c.alias && integer(c.code, 1, 0x7ffffffe) &&
      !type(c, 0x4000) && (allowed.size ? allowed.has(c.code) : this.deckLeft(artworkCode(c.code)) > 0)).map(c => c.code));
    // The core's physical ISCODE/OR filter enumerates all legal Main Deck cards
    // (monsters, spells, and traps alike), even when announceCards is omitted.
    for (const code of allowed) {
      const entry = catalog.find(x => x.code === code);
      if (entry ? (!entry.alias && !type(entry, 0x4000)) : (!catalog.length || !type(cardOf(artworkCode(code)), MONSTER))) pool.add(code);
    }
    const enemy = this.chains.findLast(e => e.owner === 1 && !e.disabled);
    const best = rank([...pool], code => Number(artworkCode(code) === enemy?.card) * 2000 -
      this.handValue(cardOf(artworkCode(code), L.DECK)))[0];
    if (!best) fail('Crossout has no legal native declaration');
    return { answer: { value: best.card }, reason: '抹杀宣言原核允许的实体卡号 ' + best.card, code: C.crossout };
  }

  private attributes() {
    const a = this.actor();
    if (!this.choices.length || !integer(this.p.count ?? 1, 1, 1) ||
      this.choices.some(c => ![EARTH, WATER, FIRE, WIND, LIGHT, DARK, 64].includes(c.value)))
      fail('invalid native attribute declaration');
    if (a.code === C.friendship || this.hint === C.friendship * 16 + 1) {
      const rows = rank(this.choices, c => {
        if (c.value === LIGHT || c.value === WIND) return this.foes.some(x => this.negate(x) > 0) ? 270 : -5;
        if (c.value === DARK || c.value === FIRE) return this.summon(235, L.MZ);
        return this.s.turn > 1 && this.monsters.some(x => attack(x) > 0) ? 190 : -10;
      });
      return { answer: { indices: [rows[0].index] }, reason: '按对方场面选择友情的属性效果', code: C.friendship };
    }
    if (a.code !== C.infant) return { answer: offeredFlags(this.p), reason: '宣言原核提供的属性' };
    const infant = a.card ?? this.board.find(x => x.code === C.infant);
    if (!infant) fail('attribute declaration has no Dark Infant');
    const ranking = rank(this.choices, c => this.attributeGain(infant, c.value) * 10 +
      ({ [EARTH]: 6, [WATER]: 5, [FIRE]: 4, [WIND]: 3, [LIGHT]: 2, [DARK]: 1, 64: 0 }[c.value] ?? 0));
    return { answer: { indices: [ranking[0].index] }, reason: '宣言能增加到临者素材种类的属性', code: C.infant };
  }
  private position() {
    const code = resolvePromptCardCode(this.p) || this.obs.arriving?.code || this.actor().code;
    const c = cardOf(code);
    const atk = this.own && this.s.turn > 1 && this.s.phase < MAIN2;
    const preferred = publicBattlePosition(c, this.cards, atk);
    const order = preferred === P.ATTACK ? [1, 4, 8, 2] : [4, 1, 8, 2];
    const value = order.find(v => this.choices.some(c => c.value === v));
    if (value === undefined) fail('no legal battle position');
    return this.value(value, '选择怪兽表示形式', code);
  }
  private counters() {
    const cards = this.p.cards?.map(c => this.card(c)), count = this.p.count;
    if (!cards || !integer(count, 0, 65535) || cards.some(c => !integer(c.available, 0, 65535)))
      fail('invalid native counter allocation');
    let left = count;
    const counts = cards.map(() => 0);
    const rows = rank(cards, c => Number(c.controller === 1) * 1000 -
      Number(isBoss(c)) * 350 + (c.available ?? 0));
    for (const r of rows) {
      counts[r.index] = Math.min(left, r.card.available!);
      left -= counts[r.index];
    }
    if (left) fail('native counter allocation cannot pay the cost');
    return { answer: { counts }, reason: '优先移除对方和低价值卡上的指示物' };
  }
  private sort() {
    const cards = this.p.cards?.map(c => this.card(c));
    if (!cards?.length) fail('empty native order prompt');
    const rows = rank(cards, c => this.p.opcode === 21 ?
      c.code === C.templar ? 340 : c.code === C.infant ? 300 : c.code === C.decoder ? 273 : this.handValue(c) :
      this.handValue(c));
    return this.pick(rows, this.p.opcode === 21 ? '按苏生与检索顺序排列连锁' : '按后续展开价值排列卡片');
  }

  answer(): Decision {
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: return this.value(2, '开局猜拳选择剪刀');
      case 140: {
        const choices = this.p.choices ?? [];
        const count = Math.max(1, this.p.count ?? 1);
        return { answer: { indices: Array.from({ length: Math.min(count, choices.length) }, (_, i) => i) }, reason: '宣言种族' };
      }
      case 141: return this.attributes();
      case 142: return this.declareCard();
      default: return fail('unsupported native opcode ' + this.p.opcode);
    }
  }
}

function validPlace(c: unknown): c is Place {
  if (!c || typeof c !== 'object') return false;
  const p = c as Place;
  return integer(p.controller, 0, 1) && integer(p.location, 1, 255) && integer(p.sequence, 0, 255);
}
function validCard(c: unknown): c is Card {
  return validPlace(c) && integer((c as Card).code, 0, 0x7fffffff);
}

export class IgnisterPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: IgnisterDeck;
  private readonly variant: Variant;
  private readonly obs = new Observation();
  private decisions = 0;
  private readonly trace: Array<{ turn: number; opcode: number; code?: number; reason: string }> = [];

  constructor(deck: IgnisterDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => integer(id, 1, 0x7ffffffe)))) fail('expected physical deck IDs');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.variant = variantFor(this.deck);
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(lp => integer(lp)) ||
      messages !== undefined && !Array.isArray(messages)) fail('invalid visible native state');
    if (state.prompt == null) return null;
    const p = state.prompt;
    if (!integer(p.opcode, 1, 255) || p.retry || p.player !== undefined && p.player !== 0 ||
      p.code !== undefined && !integer(p.code, 0, 0x7fffffff) ||
      p.description !== undefined && !integer(p.description) ||
      p.card !== undefined && !validCard(p.card) ||
      [p.cards, p.selected, p.mandatory].some(xs => xs !== undefined && (!Array.isArray(xs) || !xs.every(validCard))) ||
      p.places !== undefined && (!Array.isArray(p.places) || !p.places.every(validPlace)) ||
      p.choices !== undefined && (!Array.isArray(p.choices) || p.choices.some(c => !c || typeof c.label !== 'string' ||
        !integer(c.value, -1) || c.card != null && !validCard(c.card) ||
        c.descriptionId !== undefined && !integer(c.descriptionId)))) fail('invalid native prompt or RETRY ' + p.opcode);
    const { announceCards, ...prompt } = p;
    const view = artworkView({ ...state, prompt });
    this.obs.observe(view.turn, messages);
    const decision = this.cardPolicy.answer(view, messages) ??
      new Policy(view, { ...view.prompt, announceCards }, this.obs, this.deck, this.variant).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: p.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const obs = this.obs;
    return {
      program: 'ignister' as const, variant: this.variant, turn: Math.max(0, obs.turn), decisions: this.decisions,
      locks: { cyberseOnly: obs.cyberseOnly, cyberseExtraOnly: obs.cyberseExtraOnly, linkExtraOnly: obs.linkExtraOnly,
        cyberseEffectsOnly: obs.cyberseEffectsOnly, noSpecial: obs.noSpecial, impulse: obs.impulse },
      islandAttributes: [...obs.islandAttributes], summonCount: obs.summonCount,
      drawTax: { active: [...obs.taxes.keys()], draws: obs.taxDraws, taxedSummons: obs.taxedSummons },
      summonsDuringTax: obs.summonsDuringTax,
      trace: this.trace.map(x => ({ ...x })),
    };
  }
}
