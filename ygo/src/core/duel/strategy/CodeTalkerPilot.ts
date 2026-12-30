import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_CODES, GENERIC_HANDTRAPS, SHARED_LOC as L, SHARED_POS as P,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  REFLECT_DAMAGE_MONSTERS, publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicMonsterEffectTax, publicRemovalInterruptionValue,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicChainNegationTargetValue, publicEffectClearsBackrow, publicEffectMovesFromGrave,
  publicEffectSpecialSummons, publicEffectThreatensFieldTarget, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect } from './SharedPublicEffects.ts';
import type { NativeAnswer } from '../NativeDuelClient';

export const CODE_TALKER_CARDS = {
  magician: 64865, // 电子界代码魔术师
  sanctuary: 1295111, // 转生炎兽的圣域
  decode: 1861629, // 解码语者
  micro: 2347477, // 微码编码员
  wizard: 3723262, // 男巫@火灵天星
  firewall: 5043010, // 防火龙
  igniter: 5088741, // 代码点火员
  encode: 6622715, // 编码语者
  conflict: 7403341, // 电脑网冲突
  imperm: 10045474, // 无限泡影
  iblee: 10158145, // 梦幻崩界 伊娃力丝
  equation: 14025912, // 斩机方程式
  ash: 14558127, // 灰流丽
  balelynx: 14812471, // 转生炎兽 烽火猞猁
  powercode: 15844566, // 力码语者
  debug: 16188701, // 调试瓢虫女郎
  subtraction: 16360142, // 斩机 减武
  saber: 16926971, // 防火剑刃龙
  diameter: 17946349, // 斩机 径武
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  dots: 18789533, // 点阵图跳离士
  defenser: 20455229, // 防火防守者
  singularity: 21637210, // 防火龙·奇点
  maxx: 23434538, // 增殖的G
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  linguriboh: 24842059, // 连环栗仔球
  talent: 25311006, // 三战之才
  sigma: 27182739, // 斩机 西格马
  generator: 30114823, // 代码生成员
  backup: 30118811, // 备份员@火灵天星
  decoder: 30342076, // 连接解码员
  extended: 30822527, // 解码语者·扩展
  destruction: 33062423, // 解码终结
  hack: 33750856, // 代码入侵
  shooting: 33897356, // 排错代码语者
  optimization: 34010534, // 电脑网优化
  circular: 36521307, // 斩机 圆武
  eclipse: 35480699, // 日全食之书
  exporter: 37119142, // 代码导出员
  witch: 37458564, // 电子界契约魔女
  allied: 39138610, // 协心代码语者@火灵天星
  excode: 40669071, // 余码语者
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  inverted: 45462149, // 码语者·翻转
  transcode: 46947713, // 转码语者
  meowmine: 48017189, // EM：P猫型手雷
  talker: 53413628, // 码语者
  mining: 57160136, // 电脑网挖矿
  rollback: 57900671, // 电脑网回滚
  phantom: 57940938, // 防火幻影
  protect: 58036229, // 保护码语者
  splash: 59859086, // 飞溅闪屏法师
  codec: 60018643, // 电脑网编解码
  almiraj: 60303245, // 转生炎兽 独角兔
  heatsoul: 61245672, // 解码语者·炽热之魂
  crystal: 61668670, // G石人·水晶心
  secretary: 63528891, // 备份秘书
  terahertz: 64211118, // 防火龙·暗流体-新电磁泄密风
  sage: 65037172, // 电子界贤者
  crossout: 65681983, // 抹杀之指名者
  darkfluid: 68934651, // 防火龙·暗流体
  recoded: 70238111, // 重编码存活
  exceed: 71278040, // 并行超限龙
  belle: 73642296, // 屋敷童
  belleAlt: 73642297, // 屋敷童
  soul: 74652966, // 炽魂代码人
  integration: 74665150, // 解码语者·集成
  radiator: 75130221, // 代码散热员
  rokket: 77189532, // 弹丸编码员
  connect: 79015062, // 相连相系-协“艾”-
  addition: 80965043, // 斩机 加武
  gatchiri: 82257671, // 牢牢妖@火灵天星
  alembertian: 85692042, // 块斩机 算子达朗贝尔
  access: 86066372, // 访问码语者
  guardian: 86605184, // 防火守护者
  limit: 86607583, // 限制代码
  factorial: 87804365, // 斩机超阶乘
  laplacian: 88021907, // 块斩机 算子拉普拉斯
  smallWorld: 89558743, // 小世界现象
  rivalry: 90846359, // 群雄割据
  sidekick: 91509824, // “艾”宝-搭档
  desave: 92422871, // 电子界无效亚龙
  droll: 94145021, // 小丑与锁鸟
  lancer: 96380700, // 对讲枪兵
  veiler: 97268402, // 效果遮蒙者
} as const;

const C = CODE_TALKER_CARDS;
const JAMMER = 88093706; // 更新干扰员，仅在原始 firewall 牌表的备牌中
const NIGHTMARE_PAIN = 65261141;
const YUBEL_MONSTERS = new Set([78371393, 90829280, 80453041, 4779091, 31764700, 47172959]);
const MONSTER = 1, SPELL = 2, TRAP = 4, EFFECT = 0x20, FUSION = 0x40, RITUAL = 0x80;
const TUNER = 0x1000, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000, CYBERSE = 0x1000000;
const PRINTED: Readonly<Partial<Record<number, readonly [type: number, attack: number, defenseOrArrows: number, level: number, race: number, attribute: number]>>> = {
  [C.magician]: [0xa1, 2500, 2000, 7, 0x1000000, 32],
  [C.decode]: [0x4000021, 2300, 133, 3, 0x1000000, 32],
  [C.micro]: [0x21, 300, 0, 1, 0x1000000, 32],
  [C.wizard]: [0x21, 1800, 800, 4, 0x1000000, 32],
  [C.firewall]: [0x4000021, 2500, 170, 4, 0x1000000, 16],
  [C.igniter]: [0x800021, 2300, 2000, 4, 0x1000000, 32],
  [C.encode]: [0x4000021, 2300, 134, 3, 0x1000000, 16],
  [C.iblee]: [0x21, 0, 0, 2, 0x1000000, 32],
  [C.ash]: [0x1021, 0, 1800, 3, 0x10, 4],
  [C.balelynx]: [0x4000021, 500, 2, 1, 0x1000000, 4],
  [C.powercode]: [0x4000021, 2300, 41, 3, 0x1000000, 4],
  [C.debug]: [0x21, 1700, 1400, 4, 0x1000000, 16],
  [C.subtraction]: [0x21, 1000, 1000, 4, 0x1000000, 4],
  [C.saber]: [0x2021, 2300, 2000, 7, 0x1000000, 32],
  [C.diameter]: [0x1021, 1000, 1500, 4, 0x1000000, 16],
  [C.dots]: [0x21, 0, 2100, 1, 0x1000000, 1],
  [C.defenser]: [0x21, 1200, 1500, 4, 0x1000000, 32],
  [C.singularity]: [0x4000021, 3500, 490, 6, 0x1000000, 32],
  [C.maxx]: [0x21, 500, 200, 2, 0x800, 1],
  [C.linguriboh]: [0x4000021, 300, 1, 1, 0x1000000, 32],
  [C.sigma]: [0x1021, 1000, 1500, 4, 0x1000000, 16],
  [C.generator]: [0x21, 1300, 500, 3, 0x1000000, 1],
  [C.backup]: [0x1021, 1200, 800, 3, 0x1000000, 32],
  [C.decoder]: [0x4000021, 300, 2, 1, 0x1000000, 32],
  [C.extended]: [0x4000021, 2300, 133, 3, 0x1000000, 32],
  [C.shooting]: [0x4000021, 2300, 138, 3, 0x1000000, 2],
  [C.circular]: [0x21, 1500, 1500, 4, 0x1000000, 16],
  [C.exporter]: [0x21, 500, 2300, 5, 0x1000000, 8],
  [C.witch]: [0x4000021, 800, 3, 2, 0x1000000, 32],
  [C.allied]: [0x4000021, 2300, 47, 5, 0x1000000, 32],
  [C.excode]: [0x4000021, 2300, 168, 3, 0x1000000, 8],
  [C.fuwalos]: [0x21, 100, 600, 4, 0x200, 8],
  [C.inverted]: [0x4000021, 1300, 40, 2, 0x1000000, 16],
  [C.transcode]: [0x4000021, 2300, 162, 3, 0x1000000, 1],
  [C.meowmine]: [0x21, 800, 0, 2, 0x1000000, 32],
  [C.talker]: [0x4000021, 1300, 130, 2, 0x1000000, 32],
  [C.phantom]: [0x21, 2000, 1300, 5, 0x1000000, 32],
  [C.protect]: [0x4000021, 2300, 168, 3, 0x1000000, 32],
  [C.splash]: [0x4000021, 1100, 260, 2, 0x1000000, 2],
  [C.almiraj]: [0x4000021, 0, 4, 1, 0x1000000, 4],
  [C.heatsoul]: [0x4000021, 2300, 133, 3, 0x1000000, 4],
  [C.crystal]: [0x4000021, 0, 10, 2, 0x1000000, 2],
  [C.secretary]: [0x21, 1200, 800, 3, 0x1000000, 16],
  [C.terahertz]: [0x4000021, 3000, 173, 5, 0x1000000, 32],
  [C.sage]: [0x10a1, 0, 0, 1, 0x1000000, 32],
  [C.darkfluid]: [0x4000021, 3000, 173, 5, 0x1000000, 32],
  [C.exceed]: [0x21, 2000, 2000, 8, 0x1000000, 8],
  [C.belle]: [0x1021, 0, 1800, 3, 0x10, 1],
  [C.soul]: [0x21, 500, 500, 3, 0x1000000, 4],
  [C.integration]: [0x4000021, 2300, 133, 3, 0x1000000, 32],
  [C.radiator]: [0x21, 1600, 800, 4, 0x1000000, 2],
  [C.rokket]: [0x21, 1700, 300, 4, 0x1000000, 32],
  [C.addition]: [0x21, 1000, 1000, 4, 0x1000000, 4],
  [C.gatchiri]: [0x21, 0, 3000, 8, 0x1000000, 1],
  [C.alembertian]: [0x800021, 2000, 0, 4, 0x1000000, 1],
  [C.access]: [0x4000021, 2300, 170, 4, 0x1000000, 32],
  [C.guardian]: [0x21, 100, 2000, 4, 0x1000000, 32],
  [C.laplacian]: [0x800021, 2000, 0, 4, 0x1000000, 1],
  [C.desave]: [0x61, 2300, 1500, 6, 0x1000000, 32],
  [C.droll]: [0x21, 0, 0, 1, 0x2, 8],
  [C.lancer]: [0x4000021, 1200, 2, 1, 0x1000000, 32],
  [C.veiler]: [0x1021, 0, 0, 1, 0x2, 16],
  [C.rivalry]: [0x20004, 0, 0, 0, 0, 0],
  [C.eclipse]: [0x10002, 0, 0, 0, 0, 0],
  [C.droplet]: [0x10002, 0, 0, 0, 0, 0],
  [JAMMER]: [0x4000021, 2000, 136, 2, 0x1000000, 8],
};

export interface CodeTalkerDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  race?: number;
  attribute?: number;
  linkMarker?: number;
  status?: number;
  counters?: Readonly<Record<number, number>>;
  overlays?: readonly number[];
  parameter?: number;
  tribute?: number;
  available?: number;
  direct?: boolean | number;
  forced?: boolean;
}
interface Choice { label: string; value: number; card?: (Card & { description?: number }) | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  filters?: number[];
  announceCards?: Card[];
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  hint?: string | number;
  count?: number;
  mode?: number;
  target?: number;
  forced?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: readonly Card[];
  counts?: readonly Readonly<Record<string, number>>[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Variant = 'cyberse' | 'firewall' | 'mathmech' | 'pure';
type Action = 'normal' | 'special' | 'reposition' | 'setMonster' | 'set' | 'activate' | 'battle' | 'main2' |
  'end' | 'shuffle' | 'attack' | 'flip' | 'pass';
type Intent = { action: Action; card: Card; effect: number };
type Actor = { code: number; effect: number; card?: Card; controller?: number };
type Link = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  negated?: boolean;
  resolved?: boolean;
  targets: Place[];
  exporterTarget?: Card;
  accessAttribute?: number;
};
type Ranked<T> = { item: T; index: number; score: number };
type LinkPlan = {
  group: Card[]; score: number; zone: number; opens: number; revival: number;
  funded: boolean; linkedTranscode: boolean; attached: boolean;
  placed: Card; remaining: Card[];
};

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505, hand: 506,
  deck: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, face: 514, detach: 519,
  control: 520, confirm: 526, position: 528, link: 533, attack: 549, target: 551, negate: 573,
};
const MP1 = 4, DAMAGE_STEP = 32, DAMAGE_CALCULATION = 64, MP2 = 256, END = 512;
const DARK = 32, EARTH = 1;
const DUSTER = artworkCode(C.duster);
const IS_CODE = 0x40000100, ANNOUNCE_OR = 0x40000005;
const SP = GENERIC_CODES.spLittleKnight;
const CREATURE_SWAP = 31036355; // 强制转移
const LOVELY = 2347656; // 白银之城的拉比林斯
const CHIXIAO = 69248256, CHENGYING = 96633955, RYZEAL_CROSS = 6798031, DETONATOR = 34909328;
const CARTESIA = 95515789;
const DIAMETER_NEGATE = C.diameter * 16 + 1;
// Keep granted effects separate from the handler's printed effects.
const GRANTED_DIAMETER_NEGATE = 16;
const COMPULSORY_EVACUATION = 94192409;
const TARGETED_BACKROW_REMOVAL = [43898403, 5318639, 8267140, 89882100]; // 双龙卷、旋风、宇宙旋风、夜摄
const SKILL_DRAIN = 82732705; // 技能抽取
const FOOLISH_BURIAL = 81439173; // 愚蠢的埋葬
const OPENING_CHOKE_POINTS: Readonly<Partial<Record<number, readonly [number, number]>>> = {
  44362883: [0, 140], // 烙印融合
  6498706: [0, 111], // 融合派兵
  62962630: [0, 118], // 死狱乡的导化 阿鲁伯
  32731036: [0, 94], // 深渊之兽 赫界龙
  36637374: [0, 109], // 烙印开幕
  68468459: [0, 136], // 阿不思的落胤
  [CARTESIA]: [1, 128], // 赫之圣女 卡尔特西娅融合
  5380979: [0, 109], // 拉比林斯迷宫欢迎
  92714517: [0, 135], // 拉比林斯迷宫欢迎欢迎大欢迎
  1225009: [0, 111], // 白银之城的召使 阿里安娜
  34022970: [1, 111], // 外燃雷火沸动机
  7511613: [1, 127], // 雷火沸动油电双动机检索
  [RYZEAL_CROSS]: [0, 113],
  [DETONATOR]: [1, 125],
  60394026: [0, 115], // 雷火沸动机插电
  20001443: [0, 125], // 相剑师-莫邪生衍生物
  93490856: [0, 125], // 相剑军师-龙渊手卡效果
  [CHIXIAO]: [0, 111],
  [CHENGYING]: [0, 119],
};
const TALKERS = new Set<number>([
  C.talker, C.inverted, C.protect, C.transcode, C.heatsoul, C.excode, C.encode, C.powercode,
  C.shooting, C.decode, C.extended, C.integration, C.access, C.allied,
]);
const HAND_MATERIAL = new Set<number>([C.micro, C.generator, C.exporter, C.radiator, C.rokket, C.magician]);
const MATH = new Set<number>([C.circular, C.sigma, C.diameter, C.addition, C.subtraction]);
const FIREWALL = new Set<number>([C.defenser, C.guardian, C.phantom, C.firewall, C.singularity, C.darkfluid, C.terahertz, C.saber]);
const TRAPS = new Set<number>([C.conflict, C.imperm, C.factorial, C.sidekick, C.recoded, C.limit, C.hack, C.rivalry]);
const CYNET = [C.codec, C.conflict, C.mining, C.optimization, C.rollback];
const QUICK = new Set<number>([C.called, C.crossout, C.rollback, C.eclipse, C.droplet]);
const BACKROW = new Set<number>([...CYNET, ...TRAPS, ...QUICK, C.sanctuary, C.connect, C.equation, C.talent, C.duster, C.destruction, C.smallWorld].map(artworkCode));
const KNOWN = new Set<number>([...Object.values(C).map(artworkCode), JAMMER]);
const TAX = new Set<number>([C.maxx, C.fuwalos, GENERIC_CODES.purulia, GENERIC_CODES.meowls]);
const WHOLE_TURN = new Set<number>([C.transcode, C.defenser]);
const ON_RESOLUTION = new Set<number>([C.splash, C.wizard, C.connect, C.magician, C.allied]);
const SEARCH_TRIGGERS = new Set<number>([C.debug, C.micro, C.phantom, C.balelynx, C.exporter, C.igniter]);

const normalCode = (code: number) => artworkCode(code & 0x7fffffff);
const staticCards = new Map(Object.entries(PRINTED).map(([code, info]) => [artworkCode(Number(code)), info]));
const slot = (p: Place) => `${p.controller}:${p.location}:${p.sequence}`;
const same = (a: Place, b: Place) => slot(a) === slot(b);
const sameCard = (a: Card, b: Card) => a.code === b.code && same(a, b);
const face = (c: Card) => !!((c.position ?? P.FACE_UP) & P.FACE_UP);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const type = (c: Card, flag: number) => !!((c.type ?? 0) & flag);
const cyberse = (c: Card) => c.race === CYBERSE;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const effectIndex = (code: number, desc = 0) =>
  (code === C.laplacian || code === C.alembertian) && desc === DIAMETER_NEGATE ? GRANTED_DIAMETER_NEGATE :
    code && Math.floor(desc / 16) === code ? desc % 16 : -1;
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? (/^\d+$/.test(c.label) ? Number(c.label) : 0);
const integer = (n: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const fail = (reason: string): never => { throw new Error('CodeTalkerPilot: ' + reason); };
const rank = <T>(items: readonly T[], score: (item: T) => number): Ranked<T>[] =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const emit = (answer: NativeAnswer, reason: string, code?: number): Decision => ({ answer, reason, ...(code ? { code } : {}) });
const inSet = (code: number, list: readonly number[]) => list.some(id => artworkCode(id) === code);

function facts(c: Card): Card {
  const printed = staticCards.get(c.code);
  if (!printed) return BACKROW.has(c.code) ? { type: TRAPS.has(c.code) ? TRAP : SPELL, ...c } : c;
  const [type, attack, defense, level, race, attribute] = printed;
  const isLink = type & LINK;
  return {
    type, attack, race, attribute, baseAttack: attack,
    ...(isLink ? { link: level, linkMarker: defense } : { defense, ...(type & XYZ ? { rank: level } : { level }) }),
    ...c,
  };
}

const cardAt = (code: number, location: number, sequence = 0): Card =>
  facts({ code, controller: 0, location, sequence, position: P.ATTACK });
const validPlace = (p: Place | undefined) => !!p && integer(p.controller, 0, 1) && integer(p.location, 0, 255) && integer(p.sequence, 0, 255);
const validCard = (c: Card | undefined) => !!c && validPlace(c) && integer(c.code, 0, 0x7fffffff);
const linkedOffsets = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0], [64, -1, 1], [128, 0, 1], [256, 1, 1]];
const mainZones = Array.from({ length: 5 }, (_, i) => cardAt(0, L.MZ, i));
const extraZones = [cardAt(0, L.MZ, 5), cardAt(0, L.MZ, 6)];
function xy(p: Place) {
  if (p.sequence < 5) return [p.controller ? 4 - p.sequence : p.sequence, p.controller ? 2 : 0];
  return [(p.sequence === 5) === (p.controller === 0) ? 1 : 3, 1];
}
function sameZone(a: Place, b: Place) {
  if (a.location !== L.MZ || b.location !== L.MZ) return same(a, b);
  const [x, y] = xy(a), [u, v] = xy(b);
  return x === u && y === v;
}
function points(a: Card, b: Place) {
  if (a.location !== L.MZ || b.location !== L.MZ || !face(a) || !a.linkMarker || sameZone(a, b)) return false;
  const [x, y] = xy(a), [u, v] = xy(b), dir = a.controller === 0 ? 1 : -1;
  return linkedOffsets.some(([bit, dx, dy]) => !!(a.linkMarker! & bit) && u === x + dir * dx && v === y + dir * dy);
}
const mutual = (a: Card, b: Card) => points(a, b) && points(b, a);

class Observation {
  turn = -1;
  cursor = 0;
  chain: Link[] = [];
  solving?: Link;
  intent?: Intent;
  hint = 0;
  hintSource = 0;
  summon = 0;
  procedure = 0;
  lastExtra = 0;
  attacking?: Place;
  defending?: Place;
  placing: number[] = [];
  cyberseOnly = false;
  cyberseExtra = false;
  nonCyberseSummoned = false;
  circularAttack = false;
  oneAttacker?: string;
  droll = false;
  normalSpent = false;
  dotsUsed = false;
  dotsGraveUsed = false;
  dotsBanishedUsed = false;
  darkfluidCounters = 0;
  pendingSummon = new Map<string, { code: number; from: number; owner: number }>();
  origins = new Map<string, number>();
  tax = new Set<number>();
  draws = 0;
  taxSummons = 0;
  summonCount = 0;
  private normalSummoningOwn = false;
  imperm = new Set<number>();
  private opponentSets = new Set<number>();
  readonly pendingImperm = new Map<number, number>();
  readonly directlySummonedLinks = new Set<number>();
  readonly improperLinks = new Set<number>();
  readonly revivableExtra = new Set<number>();
  readonly accessAttributes = new Set<number>();
  crossSpent = false;
  nibiruSpent = false;
  crossoutName = 0;
  generatorTarget?: Card;
  used = new Set<number>();
  opponentUsed = new Set<number>();
  handMaterials = new Set<number>();
  codecAttributes = new Set<number>();
  attacks = new Map<string, number>();
  doubleAttack = new Set<string>();
  crystalCounters = new Map<string, number>();
  noDirect = false;
  declined = new Set<string>();
  // Follow-up target selection can happen before CHAINING or after its costs.
  option = -1;
  bridge?: Card;
  fusion = 0;
  private batch: Array<{ code: number; from: number; owner: number }> = [];

  private endChain() {
    this.chain = [];
    this.solving = this.intent = this.bridge = undefined;
    this.hint = this.hintSource = this.summon = this.fusion = 0;
    this.placing = [];
    this.pendingImperm.clear();
    this.crossoutName = 0;
    this.generatorTarget = undefined;
    this.option = -1;
  }

  private newTurn() {
    this.endChain();
    this.cyberseOnly = this.cyberseExtra = this.nonCyberseSummoned = this.circularAttack = this.droll = this.normalSpent = false;
    this.draws = 0;
    this.taxSummons = this.procedure = 0;
    this.summonCount = 0;
    this.normalSummoningOwn = false;
    this.dotsUsed = false;
    this.tax.clear();
    this.imperm.clear();
    this.used.clear();
    this.opponentUsed.clear();
    this.handMaterials.clear();
    this.codecAttributes.clear();
    this.attacks.clear();
    this.doubleAttack.clear();
    this.noDirect = false;
    this.accessAttributes.clear();
    this.crossSpent = this.nibiruSpent = false;
    this.declined.clear();
    this.pendingSummon.clear();
    this.taxCounts.clear();
    this.ownTax.clear();
    this.batch = [];
    this.attacking = this.defending = this.oneAttacker = undefined;
    this.lastExtra = 0;
  }

  readonly taxCounts = new Map<number, number>();
  readonly ownTax = new Set<number>();

  usedEffect(code: number, index = 0) { return this.used.has(code * 16 + index); }

  drawCost(origins: readonly number[], special = true) {
    if (this.droll) return 0;
    const count = (code: number) => this.taxCounts.get(code) ?? (this.tax.has(code) ? 1 : 0);
    return (special ? count(C.maxx) : 0) +
      (origins.some(x => x === L.DECK || x === L.EXTRA) ? count(C.fuwalos) : 0) +
      (origins.includes(L.HAND) ? count(GENERIC_CODES.purulia) : 0) +
      (special && origins.some(x => x === L.GY || x === L.BANISHED) ? count(GENERIC_CODES.meowls) : 0);
  }

  private resolve(link: Link, ownTurn: boolean) {
    const index = effectIndex(link.code, link.desc);
    if (link.controller === 1 && TAX.has(link.code) && ownTurn) {
      this.tax.add(link.code);
      this.taxCounts.set(link.code, (this.taxCounts.get(link.code) ?? 0) + 1);
    }
    if (link.controller === 0 && TAX.has(link.code)) this.ownTax.add(link.code);
    if (link.code === C.droll) this.droll = true;
    if (link.controller !== 0) return;
    if (link.code === C.access && link.accessAttribute) this.accessAttributes.add(link.accessAttribute);
    if (ON_RESOLUTION.has(link.code) && (link.code !== C.wizard || index === 0) &&
        (link.code !== C.allied || index === 0)) this.cyberseOnly = true;
    if (link.code === C.codec && index === 0) this.cyberseExtra = true;
    if (link.code === C.optimization && index === 0) this.cyberseExtra = true;
    if (link.code === C.circular && index === 0) this.circularAttack = true;
    if (link.code === SP && index === 0) this.noDirect = true;
  }

  observe(turn: number, turnPlayer: number, history?: readonly NativeMessage[]) {
    if (history && history.length < this.cursor) fail('native history moved backwards');
    const pending = history?.slice(this.cursor) ?? [];
    if (turn !== this.turn && !pending.some(m => m.opcode === 40)) this.newTurn();
    let ownTurn = turnPlayer === 0;
    const firstTurn = pending.findIndex(m => m.opcode === 40);
    if (firstTurn > 0 && this.turn >= 0) ownTurn = !ownTurn;
    for (const m of pending) {
      if (!m || typeof m.raw !== 'string' || !/^(?:[\da-f]{2})+$/i.test(m.raw) || parseInt(m.raw.slice(0, 2), 16) !== m.opcode)
        fail('malformed native message');
      const raw = Uint8Array.from(m.raw.match(/../g)!, byte => parseInt(byte, 16));
      const minBytes: Readonly<Record<number, number>> = { 2: 7, 40: 2, 50: 17, 60: 9, 62: 9, 70: 17, 72: 2, 73: 2, 75: 2, 76: 2, 83: 2, 101: 8, 102: 8, 110: 9 };
      // The host projects private messages down to the opcode.
      if (raw.length === 1 && m.opcode !== 40 && minBytes[m.opcode]) continue;
      if (raw.length < (minBytes[m.opcode] ?? 1)) fail('truncated native opcode ' + m.opcode);
      const view = new DataView(raw.buffer);
      const at = (i: number): Place => ({ controller: raw[i], location: raw[i + 1], sequence: raw[i + 2] });
      const word = (i: number) => view.getUint32(i, true);
      const events = parseNativeMessages([m]);
      const event = events[0];
      if (event?.kind === 'new_turn') {
        this.newTurn();
        ownTurn = raw[1] === 0;
      }
      if (m.opcode === 2) {
        if (raw[2] === 0 && raw[1] === 3) this.hint = word(3);
        if (raw[2] === 0 && (raw[1] === 2 || raw[1] === 10)) this.hintSource = normalCode(word(3));
        if (raw[1] === 10 && word(3) === RYZEAL_CROSS) this.crossSpent = true;
        if (raw[1] === 11 && this.solving?.controller === 1 && this.solving.code === C.imperm &&
            this.solving.location === L.SZ && this.solving.sequence < 5 &&
            word(3) === 1 << (this.solving.sequence + 8)) this.imperm.add(4 - this.solving.sequence);
      }
      if (m.opcode === 83) {
        if (raw.length !== 2 + raw[1] * 4) fail('malformed native target group');
        const link = this.solving ?? this.chain.at(-1);
        if (link) for (let i = 0; i < raw[1]; i++) link.targets.push(at(2 + i * 4));
      }
      if (event?.kind === 'move') {
        const from = at(5), to = at(9), code = normalCode(event.code);
        if (from.controller === 1 && from.location === L.SZ && !same(from, to)) this.opponentSets.delete(from.sequence);
        if (to.controller === 1 && to.location === L.SZ && (raw[12] & P.FACE_DOWN)) this.opponentSets.add(to.sequence);
        if (from.location === L.MZ) {
          const key = slot(from), count = this.attacks.get(key), double = this.doubleAttack.delete(key);
          const crystal = this.crystalCounters.get(key);
          this.crystalCounters.delete(key);
          if (crystal && to.location === L.MZ && (raw[12] & P.FACE_UP)) this.crystalCounters.set(slot(to), crystal);
          this.origins.delete(key);
          this.attacks.delete(key);
          this.declined.delete(key);
          if (to.location === L.MZ && from.controller === to.controller) {
            if (count) this.attacks.set(slot(to), count);
            if (double) this.doubleAttack.add(slot(to));
            if (this.oneAttacker === key) this.oneAttacker = slot(to);
          }
        }
        if (from.controller === 0 && from.location === L.HAND && event.reason & 0x10000000) this.handMaterials.add(code);
        const top = this.chain.at(-1);
        if (top?.code === C.access && top.controller === 0 && effectIndex(top.code, top.desc) === 1 &&
            from.controller === 0 && (from.location === L.GY || from.location === L.MZ) &&
            to.location === L.BANISHED && event.reason & 0x80)
          top.accessAttribute = cardAt(code, from.location).attribute;
        if (to.controller === 0 && to.location === L.MZ && event.reason & 0x800) {
          const summoner = this.solving?.controller ??
            (ownTurn || this.intent?.action === 'special' || this.summon === code || this.procedure === code ? 0 : 1);
          this.pendingSummon.set(slot(to), { code, from: from.location, owner: summoner });
          const i = this.placing.indexOf(code);
          if (i >= 0) this.placing.splice(i, 1);
        }
        if (this.solving?.code === C.codec && this.solving.controller === 0 && from.location === L.DECK &&
            to.controller === 0 && to.location === L.HAND) this.codecAttributes.add(cardAt(code, L.DECK).attribute ?? 0);
        if (code === C.darkfluid && from.location === L.MZ) this.darkfluidCounters = 0;
      }
      if ((m.opcode === 101 || m.opcode === 102) && raw[3] === 0 && view.getUint16(1, true) === 0x52) {
        const amount = view.getUint16(6, true);
        this.darkfluidCounters = Math.max(0, this.darkfluidCounters + (m.opcode === 101 ? amount : -amount));
      }
      if ((m.opcode === 101 || m.opcode === 102) && view.getUint16(1, true) === 0x64) {
        const key = slot(at(3)), amount = view.getUint16(6, true);
        this.crystalCounters.set(key, Math.max(0, (this.crystalCounters.get(key) ?? 0) + (m.opcode === 101 ? amount : -amount)));
      }
      if (m.opcode === 110) {
        this.attacking = at(1);
        this.defending = raw[6] ? at(5) : undefined;
        if (this.attacking.controller === 0) {
          const key = slot(this.attacking);
          this.attacks.set(key, (this.attacks.get(key) ?? 0) + 1);
          if (this.circularAttack) this.oneAttacker ??= key;
        }
      }
      if (m.opcode === 114) this.attacking = this.defending = undefined;
      if (m.opcode === 160 && raw.length === 10 && raw[1] === 0 && raw[5] === 6 &&
          artworkDescription(word(6)) === JAMMER * 16 + 2) this.doubleAttack.add(slot(at(1)));
      if (m.opcode === 60) {
        this.normalSummoningOwn = raw[5] === 0;
        if (this.normalSummoningOwn) this.normalSpent = true;
      }
      if (m.opcode === 61 && this.normalSummoningOwn) {
        this.summonCount++;
        this.normalSummoningOwn = false;
        if (ownTurn) this.draws += this.drawCost([L.HAND], false);
      }
      if (m.opcode === 62 && raw[5] === 0) {
        const code = normalCode(event?.kind === 'sp_summoning' ? event.code : (word(1) & 0x7fffffff)), key = slot(at(5));
        const origin = this.pendingSummon.get(key);
        const from = origin?.code === code ? origin.from : this.intent?.card.code === code ? this.intent.card.location :
          this.summon === code && type(cardAt(code, L.EXTRA), LINK | XYZ | SYNCHRO | FUSION) ? L.EXTRA : 0;
        const summoner = origin?.owner ?? this.solving?.controller ??
          (ownTurn || this.intent?.action === 'special' || this.summon === code || this.procedure === code ? 0 : 1);
        this.batch.push({ code, from, owner: summoner });
        if (summoner === 0 && from === L.EXTRA) {
          this.lastExtra = code;
          if (type(cardAt(code, L.EXTRA), LINK)) {
            // Limit Code, Recoded Alive and Heatsoul Special Summon from Extra
            // without a Link Summon. Those copies cannot later be revived.
            if (this.solving && inSet(this.solving.code, [C.limit, C.recoded, C.heatsoul]))
              this.improperLinks.add(code);
            else if (!this.solving || this.solving.code === C.soul) this.directlySummonedLinks.add(code);
          } else this.revivableExtra.add(code);
        }
        if (summoner === 0 && from === L.HAND && this.solving?.code === C.igniter && type(cardAt(code, L.HAND), RITUAL))
          this.revivableExtra.add(code);
        this.origins.set(key, from);
        this.pendingSummon.delete(key);
        if (this.procedure === code) this.procedure = 0;
      }
      if (m.opcode === 63 && this.batch.length) {
        const own = this.batch.filter(x => x.owner === 0);
        this.summonCount += own.length;
        this.draws += this.drawCost(own.map(x => x.from), own.length > 0);
        if (ownTurn && this.tax.size && !this.droll) this.taxSummons += own.length;
        if (own.some(x => !cyberse(cardAt(x.code, L.MZ)))) this.nonCyberseSummoned = true;
        this.batch = [];
      }
      if (event?.kind === 'chaining') {
        if (!integer(event.controller, 0, 1) || !event.chainIndex || this.chain.some(l => l.chainIndex === event.chainIndex))
          fail('invalid native chain address');
        const link: Link = { ...event, code: normalCode(event.code), targets: [] };
        this.chain.push(link);
        if (link.code === C.imperm && link.controller === 1 && link.location === L.SZ &&
            link.sequence < 5 && this.opponentSets.has(link.sequence)) this.pendingImperm.set(link.chainIndex, 4 - link.sequence);
        this.hint = this.hintSource = 0;
        const index = effectIndex(link.code, link.desc);
        if (link.controller === 0) {
          if (link.code !== C.codec && index !== GRANTED_DIAMETER_NEGATE)
            this.used.add(link.code * 16 + Math.max(0, index));
          if (link.code === C.dots) {
            this.dotsUsed = true;
            if (link.location === L.BANISHED) this.dotsBanishedUsed = true;
            else this.dotsGraveUsed = true;
          }
          if (WHOLE_TURN.has(link.code) && link.desc !== 96) this.cyberseOnly = true;
          if (inSet(link.code, [C.sigma, C.addition, C.subtraction]) && link.location !== L.MZ) this.cyberseExtra = true;
        } else if (index >= 0) this.opponentUsed.add(link.code * 16 + index);
      }
      if (event?.kind === 'chain_solving') this.solving = this.chain.find(l => l.chainIndex === event.chainIndex);
      if (event?.kind === 'chain_negated' || event?.kind === 'chain_solved') {
        const link = this.chain.find(l => l.chainIndex === event.chainIndex);
        if (link && event.kind === 'chain_negated') link.negated = true;
        if (link && event.kind === 'chain_solved' && !link.resolved) {
          if (link.controller === 1 && link.code === GENERIC_CODES.nibiru) this.nibiruSpent = true;
          if (!link.negated) this.resolve(link, ownTurn);
          link.resolved = true;
        }
        if (event.kind === 'chain_solved') this.solving = undefined;
      }
      if (event?.kind === 'chain_end') this.endChain();
    }
    this.turn = turn;
    if (history) this.cursor = history.length;
  }
}

const LINK_MIN = new Map<number, number>([
  [C.balelynx, 1], [C.almiraj, 1], [C.linguriboh, 1], [C.decoder, 1], [C.lancer, 1],
  [C.powercode, 3], [C.allied, 3], [C.singularity, 3], [C.darkfluid, 3], [C.terahertz, 3],
]);
const CYBERSE_LINK = new Set<number>([C.splash, C.inverted, C.encode, C.shooting, C.heatsoul, C.excode, C.terahertz, C.crystal]);
const UNRESTRICTED_LINK = new Set<number>([C.firewall, C.powercode, C.witch, C.almiraj, JAMMER]);
const EFFECT_SELECTION = new Set<number>([...KNOWN, SP, CREATURE_SWAP, LOVELY]);
const ROUTE_VALUE: Readonly<Partial<Record<number, number>>> = {
  [C.defenser]: 155, [C.debug]: 132, [C.circular]: 178, [C.backup]: 133, [C.iblee]: 118,
  [C.micro]: 107, [C.generator]: 103, [C.wizard]: 109, [C.guardian]: 88, [C.phantom]: 85,
  [C.dots]: 83, [C.soul]: 66, [C.exceed]: 87, [C.diameter]: 103, [C.sigma]: 83,
  [C.rokket]: 78, [C.radiator]: 75, [C.exporter]: 73, [C.secretary]: 63, [C.meowmine]: 64,
  [C.magician]: 82, [C.sage]: 57, [C.gatchiri]: 79, [C.addition]: 65, [C.subtraction]: 65,
};
const MATERIAL_HINTS = [H.fusion, H.synchro, H.xyz, H.link] as readonly number[];
const PLACE_FIELD = [L.MZ, L.SZ] as readonly number[];

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly enemies: Card[];
  private readonly foeMonsters: Card[];
  private readonly foeGrave: Card[];
  private readonly own: boolean;
  private readonly battle: boolean;
  private readonly hint: number;
  private readonly chains: PublicEffect[];

  constructor(private readonly state: State, private readonly p: Prompt, private readonly obs: Observation,
    private readonly deck: CodeTalkerDeck, private readonly variant: Variant) {
    this.cards = state.cards.map(facts);
    const ours = (loc: number) => this.cards.filter(c => c.controller === 0 && c.location === loc);
    this.hand = ours(L.HAND);
    this.board = ours(L.MZ);
    this.backrow = ours(L.SZ);
    this.grave = ours(L.GY);
    this.enemies = this.cards.filter(c => c.controller === 1 && PLACE_FIELD.includes(c.location));
    this.foeMonsters = this.enemies.filter(c => c.location === L.MZ);
    this.foeGrave = this.cards.filter(c => c.controller === 1 && c.location === L.GY);
    this.own = state.turnPlayer === 0;
    this.battle = state.phase >= 8 && state.phase <= 128;
    this.hint = this.obs.hint || Number(this.p.hint) || 0;
    this.chains = obs.chain.map(l => ({
      card: l.code, effect: effectIndex(l.code, l.desc), description: l.desc, owner: l.controller,
      location: l.location, sequence: l.sequence, disabled: l.negated, resolved: l.resolved,
      key: String(l.chainIndex), targets: l.targets,
    }));
  }

  private detail(c: Card) { return facts(publicSelectionDetails(c, this.cards)); }
  private get context() {
    return { cards: this.cards, chains: this.chains, phase: this.state.phase, turnPlayer: this.state.turnPlayer, lp: this.state.lp };
  }
  private get freeMain() { return 5 - this.board.filter(c => c.sequence < 5).length; }
  private get firstMain() { return this.own && this.state.turn === 1 && this.state.phase === MP1; }
  private get foeLink() {
    const top = this.chains.at(-1);
    return top?.owner === 1 && !top.disabled && !top.resolved ? top : undefined;
  }
  private responseTarget(code: number) {
    const index = this.chains.findLastIndex(link => link.owner === 0 && link.card === code && !link.resolved);
    const link = index > 0 ? this.chains[index - 1] : index < 0 ? this.foeLink : undefined;
    return link?.owner === 1 && !link.disabled && !link.resolved ? link : undefined;
  }
  private has(code: number, cards = this.hand) { return cards.some(c => c.code === artworkCode(code)); }
  private live(code: number) { return this.board.some(c => c.code === code && face(c) && !disabled(c)); }
  private deckLeft(code: number) {
    const visible = this.cards.filter(c => c.controller === 0 && c.location === L.DECK && c.code);
    if (visible.length) return visible.some(c => c.code === code);
    const seen = this.cards.filter(c => c.controller === 0 && c.location !== L.DECK && c.location !== L.EXTRA && c.code === code).length +
      this.board.reduce((sum, c) => sum + (c.overlays ?? []).filter(x => x === code).length, 0);
    return this.deck.main.filter(x => x === code).length > seen;
  }
  private extraLeft(code: number) {
    const visible = this.cards.filter(c => c.controller === 0 && c.location === L.EXTRA);
    if (visible.some(c => c.code === code)) return true;
    const count = this.deck.extra.filter(x => x === code).length;
    const outside = this.cards.filter(c => c.controller === 0 && c.location !== L.EXTRA && c.code === code).length;
    return !visible.length && count > outside;
  }
  private legalSpecial(c: Card) {
    if (this.board.some(x => x.code === C.iblee && face(x) && !disabled(x)) && !type(c, LINK)) return false;
    return cyberse(c) || !this.obs.cyberseOnly && !(this.obs.cyberseExtra && c.location === L.EXTRA);
  }
  private kinds(cards: readonly Card[], cyberseOnly = false) {
    return [RITUAL, FUSION, SYNCHRO, XYZ].filter(t => cards.some(c => type(c, t) && (!cyberseOnly || cyberse(c)))).length;
  }
  private factorialReady(grave = this.grave) {
    return this.extraLeft(C.laplacian) && this.mathNames(grave) >= 3;
  }
  private mathNames(cards: readonly Card[]) {
    return new Set(cards.filter(c => MATH.has(c.code)).map(c => c.code)).size;
  }
  private factorialPrepared() {
    return this.factorialReady() || this.extraLeft(C.alembertian) &&
      this.mathNames([...this.grave, ...this.board.filter(c => face(c) && c.level === 4)]) >= 3;
  }
  private factorialNeedsDiameter() {
    return this.variant === 'mathmech' && this.extraLeft(C.laplacian) &&
      this.has(C.factorial, [...this.hand, ...this.backrow]) && this.deckLeft(C.diameter) &&
      !this.has(C.diameter, this.grave) && this.mathNames(this.grave) >= 2;
  }
  private setValue(c: Card) {
    const code = c.code;
    let score = code === C.factorial ? this.factorialPrepared() ? 364 : 258 :
      code === C.conflict ? this.board.some(x => TALKERS.has(x.code) && face(x)) ? 362 : 251 :
        code === C.recoded ? this.grave.concat(this.board).some(x => TALKERS.has(x.code) && x.link === 3) ? 339 : 224 :
          TRAPS.has(code) || QUICK.has(code) ? 96 : -125;
    if (this.backrow.some(x => x.code === code && !face(x)) && code !== C.imperm) score -= 130;
    return this.openSpellColumns().length ? score : -290;
  }
  private funded(c: Card, board: readonly Card[] = this.board) {
    if (!face(c) || disabled(c)) return false;
    switch (c.code) {
      case C.allied: return this.linkedRelease(c, board);
      case C.firewall: return board.some(x => mutual(c, x));
      case C.singularity: return this.kinds([...board, ...this.grave]) > 0;
      case C.darkfluid: return this.obs.darkfluidCounters > 0;
      case C.terahertz: return this.has(C.desave, this.grave) || this.extraLeft(C.desave);
      case C.heatsoul: return this.state.lp[0] > 1000;
      case C.linguriboh: return true;
      default: return false;
    }
  }
  private endboard() {
    return this.board.some(c => this.funded(c)) ||
      this.board.some(c => face(c) && TALKERS.has(c.code)) && this.has(C.conflict, [...this.hand, ...this.backrow]) ||
      this.factorialReady() && this.has(C.factorial, [...this.hand, ...this.backrow]);
  }
  private taxScore(score: number, origins: readonly number[], payoff = false, special = true, bodies = 1) {
    if (!this.own || score <= 0 || !this.obs.tax.size) return score;
    if (special && !this.obs.droll && this.obs.taxSummons + bodies > 4) return -260;
    // Nibiru also counts Normal Summons and summons made before Maxx "C".
    if (this.variant === 'pure' && this.obs.tax.has(C.maxx) && !this.obs.nibiruSpent &&
        this.obs.summonCount + bodies >= 5) return -260;
    if (score >= 900) return score;
    const cost = this.obs.drawCost(origins, special);
    if (!cost) return score;
    // Count individual summons for the ceiling and draws per native summon event.
    // A short conversion can use the last summons to put an interruption online.
    if (!payoff && (this.obs.draws >= 2 || this.endboard() || this.obs.draws && this.board.length >= 2)) return -200;
    return score - cost * (payoff ? 47 : 94) - this.obs.draws * (payoff ? 24 : 43);
  }
  private bridgeExtension(bodies = 1) {
    if (!this.firstMain || this.endboard() || this.freeMain < bodies) return false;
    if (this.obs.tax.size && this.obs.taxSummons + bodies >= 4) return false;
    const board = this.board.filter(x => face(x) && cyberse(x));
    const rating = board.reduce((sum, c) => sum + (c.link || 1), bodies);
    return board.length > 0 && (rating >= 3 &&
      [C.transcode, C.heatsoul, C.allied, C.terahertz, C.singularity].some(code => this.extraLeft(code)) ||
      this.variant === 'mathmech' && this.extraLeft(C.alembertian) && board.some(x => x.level === 4));
  }
  private remove(c: Card, mode: 'destroy' | 'return' | 'send' | 'banish' = 'destroy', targeted = true) {
    const context = { ...this.context, targeted, mode };
    if (c.controller !== 1) return 0;
    return c.location === L.GY ? publicGraveRemovalValue(c, context) : publicFieldRemovalValue(c, undefined, context);
  }
  private bestRemoval(mode: 'destroy' | 'return' | 'send' | 'banish', targeted = true) {
    return Math.max(0, ...this.enemies.map(c => this.remove(c, mode, targeted)));
  }
  private negate(c: Card) { return publicChainNegationTargetValue(c, this.context); }
  private get foeNegate() { return Math.max(0, ...this.foeMonsters.map(c => this.negate(c))); }
  private threatensBackrow(link: PublicEffect | undefined, c: Card) {
    return !!link && (link.card === DUSTER || publicEffectClearsBackrow(link) ||
      inSet(link.card, TARGETED_BACKROW_REMOVAL) && !!link.targets?.some(t => same(t, c)));
  }

  private priority(link: PublicEffect) {
    if (publicFieldEffectAlreadyNegated(link, this.cards) || publicProtocolProtection(link, this.context)) return 0;
    const base = assessPublicEffect(link, this.context).priority;
    if (this.own) return base;
    const choke = OPENING_CHOKE_POINTS[link.card];
    if (choke && link.location !== L.GY && (link.card !== CARTESIA || link.location === L.MZ) &&
        (link.effect === choke[0] || link.description === 0))
      return Math.max(base, choke[1]);
    if (link.card === FOOLISH_BURIAL) return 55;
    const lower = this.chains[this.chains.indexOf(link) - 1];
    if (link.card === GENERIC_CODES.ogre && lower?.owner === 0 && lower.card === C.codec) return 35;
    return base;
  }

  private get threat() {
    const foe = this.foeLink;
    return foe ? this.priority(foe) : 0;
  }

  private laplacianModes(max: number) {
    const hand = this.state.counts?.[1]?.[L.HAND];
    // The native max is computed from the same three zones as the Lua effect.
    if (hand === undefined) return max;
    return Number(hand > 0) + Number(this.foeMonsters.length > 0) +
      Number(this.enemies.some(c => c.location === L.SZ || type(c, SPELL | TRAP)));
  }

  private skillDrainLive() {
    return this.cards.some(c => c.code === SKILL_DRAIN && c.location === L.SZ && face(c) && !disabled(c));
  }

  private accessFuel(source: Card, usedMaterials: readonly Card[] = []) {
    return new Set([...this.grave, ...this.board, ...usedMaterials].filter(c =>
      type(c, LINK) && face(c) && c.attribute && !this.obs.accessAttributes.has(c.attribute) && !sameCard(c, source)
    ).map(c => c.attribute!));
  }

  private liveBoardAnswer(c: Card) {
    if (!face(c) || disabled(c)) return false;
    if (c.code === RYZEAL_CROSS) return publicMonsterEffectTax(this.cards, this.obs.crossSpent ? new Set([RYZEAL_CROSS]) : undefined) > 0;
    const index = c.code === DETONATOR || c.code === CHIXIAO ? 1 : 0;
    if (this.obs.opponentUsed.has(c.code * 16 + index)) return false;
    return c.code === CHIXIAO || c.code === DETONATOR && (c.overlays?.length ?? 0) > 0;
  }

  private suppliesConflict(c: Card) {
    return c.location === L.MZ && TALKERS.has(c.code) &&
      this.has(C.conflict, [...this.backrow, ...this.hand]) &&
      !this.board.some(x => !sameCard(x, c) && face(x) && TALKERS.has(x.code));
  }

  private recodedMaterial(c: Card) {
    return (c.location === L.GY || c.location === L.MZ && face(c)) && c.link === 3 && cyberse(c);
  }

  private recodedMaterials() {
    return [...this.grave, ...this.board].filter(c => this.recodedMaterial(c));
  }

  private accessRemoval(c: Card) {
    const value = this.remove(c, 'destroy', false);
    return value > 0 ? value + Number(this.liveBoardAnswer(c)) * 84 : value;
  }
  private blockedSpellColumn(sequence: number) {
    return this.obs.imperm.has(sequence) || this.obs.chain.some(link =>
      !link.negated && !link.resolved && this.obs.pendingImperm.get(link.chainIndex) === sequence);
  }

  private exposedSpellColumn(sequence: number) {
    return sequence < 5 && this.enemies.some(x => x.location === L.SZ && !face(x) && x.sequence + sequence === 4);
  }

  private openSpellColumns() {
    return mainZones.filter(p => !this.backrow.some(x => x.sequence === p.sequence) && !this.blockedSpellColumn(p.sequence));
  }

  private liveFirewallExtender(c: Card) {
    if (!cyberse(c) || this.obs.usedEffect(c.code)) return false;
    if (c.code === C.wizard) return this.grave.some(g => g.attribute === DARK && cyberse(g) &&
      !type(g, LINK | RITUAL | FUSION | SYNCHRO | XYZ));
    if (c.code === C.exceed) return this.deckLeft(C.exceed);
    if (c.code === C.backup || c.code === C.secretary) return true;
    return HAND_MATERIAL.has(c.code) && !this.obs.handMaterials.has(c.code);
  }

  private keepDotsStarter() {
    return this.variant === 'firewall' && this.firstMain && !this.obs.normalSpent && !this.obs.dotsGraveUsed &&
      this.extraLeft(C.linguriboh) && this.has(C.dots) &&
      this.hand.filter(x => cyberse(x) && !type(x, RITUAL)).every(x => x.code === C.dots);
  }

  private linkedRelease(c: Card, board: readonly Card[]) {
    return board.some(x => x.controller === 0 && type(x, LINK) && points(c, x));
  }

  private properlySummonedLink(c: Card) {
    return !this.obs.improperLinks.has(c.code) || this.obs.directlySummonedLinks.has(c.code);
  }

  private transcodeTargets(grave: readonly Card[]) {
    return grave.filter(c => c.code !== C.transcode && type(c, LINK) && cyberse(c) &&
      (c.link ?? 9) <= 3 && this.properlySummonedLink(c));
  }

  private alliedRevival(c: Card, board: readonly Card[], grave: readonly Card[]) {
    const empty = mainZones.filter(p => points(c, p) && !board.some(x => sameZone(x, p)));
    const pool = grave.filter(x => x.baseAttack === 2300 && cyberse(x) &&
      (type(x, LINK) ? this.properlySummonedLink(x) :
        !type(x, RITUAL | FUSION | SYNCHRO | XYZ) || this.obs.revivableExtra.has(x.code)));
    return { count: Math.min(empty.length, pool.length), link: empty.length > 0 && pool.some(x => type(x, LINK)) };
  }

  private normal(c: Card) {
    const guard = guardNormalSummon(c.code, c.level ?? 0);
    if (guard !== undefined || !cyberse(c)) return guard ?? -300;
    const handFuel = this.hand.some(x => x.code !== c.code && HAND_MATERIAL.has(x.code) && !this.obs.handMaterials.has(x.code));
    const singleLink = [C.balelynx, C.decoder, C.linguriboh, C.almiraj, C.lancer].some(code =>
      this.extraLeft(code) && this.linkEligible({ ...c, location: L.MZ, position: P.ATTACK }, code));
    const body = this.board.length || handFuel || singleLink;
    switch (c.code) {
      case C.defenser: return this.obs.nonCyberseSummoned ? body ? 85 : 25 : body ? 240 : 80;
      case C.debug: return this.obs.usedEffect(c.code) || this.obs.droll ? 68 : 219;
      case C.diameter: return this.grave.some(x => MATH.has(x.code) && x.level === 4) ? 250 : body ? 105 : 42;
      case C.backup: return this.obs.droll ? 63 : !this.board.length ? 177 : 103;
      case C.iblee: return this.grave.some(x => type(x, LINK)) ? 214 : body ? 139 : -50;
      case C.circular: return this.obs.usedEffect(c.code) ? 95 : 103;
      case C.guardian: return body ? 126 : 43;
      case C.dots: return body && !this.obs.dotsUsed ? this.keepDotsStarter() ? 285 : 143 : 37;
      case C.micro: return this.variant === 'pure' && handFuel ? 155 : body ? 85 : 15;
      default: return body ? (ROUTE_VALUE[c.code] ?? 49) + Number(this.variant === 'pure' && handFuel) * 40 : 25;
    }
  }

  private handValue(c: Card) {
    const copies = this.hand.filter(x => x.code === c.code).length;
    if (c.code === C.conflict || c.code === C.factorial) return 185 - 50 * Number(copies > 1);
    if (c.code === C.codec) return this.has(c.code, this.backrow) ? 22 : 162 - 65 * Number(copies > 1);
    if (GENERIC_HANDTRAPS.has(c.code)) return 115 - 32 * Math.max(0, copies - 1);
    const special = c.code === C.exceed && !this.deckLeft(c.code) ? 66 : 0;
    return (ROUTE_VALUE[c.code] ?? (TRAPS.has(c.code) ? 69 : 60)) - special - Math.max(0, copies - 1) * 30;
  }

  private search(c: Card, source: number) {
    const duplicate = this.has(c.code) ? 75 : 0;
    if (this.variant === 'firewall' && this.firstMain) {
      if (source === C.mining && this.board.some(x => face(x) && type(x, LINK)) &&
          this.liveFirewallExtender(c)) return 285 + Number(c.code === C.wizard) * 39 - duplicate * 2;
      if (source === C.backup && c.code === C.micro && this.board.length === 1 && this.obs.normalSpent &&
          !this.hand.some(x => this.liveFirewallExtender(x)) &&
          !this.has(C.wizard, this.grave) && !this.grave.some(x => x.attribute === DARK &&
            !type(x, LINK | RITUAL | FUSION | SYNCHRO | XYZ))) return 293 - duplicate;
    }
    if (source === C.circular || source === C.alembertian) {
      if (c.code === C.factorial) return 260 + Number(this.factorialReady()) * 50 - duplicate * 3;
      if (c.code === C.diameter) return 244 + Number(this.has(C.factorial) || this.has(C.factorial, this.backrow)) * 46 -
        Number(this.has(C.diameter, this.grave) || this.has(C.diameter, this.board)) * 96 - duplicate;
      if (c.code === C.circular) return 266 - duplicate - Number(this.obs.usedEffect(C.circular)) * 160;
      if (c.code === C.equation) return 175 + Number(this.grave.some(x => MATH.has(x.code))) * 63 - duplicate;
      if (source === C.alembertian && inSet(c.code, [C.addition, C.subtraction]) && !this.obs.usedEffect(c.code))
        return 209 + Number(!this.has(c.code, this.grave)) * 23 - duplicate;
    }
    if (source === C.igniter || source === C.witch) {
      if (c.code === C.sage) return (this.live(C.igniter) && this.extraLeft(C.desave) ? 275 : 115) - duplicate;
      if (c.code === C.magician) return 250 - duplicate;
      if (c.code === C.sidekick) return 242 - duplicate;
    }
    if (c.code === C.codec || c.code === C.conflict) {
      const codec = this.has(C.codec, this.backrow) || this.has(C.codec);
      const progress = this.board.length + this.hand.filter(cyberse).length;
      return (c.code === C.codec ? codec ? 25 : progress >= 2 && !this.obs.tax.size ? 295 : 180 :
        this.has(C.conflict, this.backrow) ? 30 : 240) - duplicate * 2;
    }
    if (c.code === C.micro && !this.obs.usedEffect(C.micro) && !this.obs.handMaterials.has(C.micro)) return 247 - duplicate * 2;
    if (c.code === C.generator && this.deckLeft(C.dots) && !this.obs.dotsUsed && !this.obs.dotsGraveUsed && this.board.length) return 219 - duplicate;
    if (c.code === C.backup && this.board.some(x => type(x, LINK)) && !this.obs.usedEffect(C.backup)) return 254 - duplicate;
    if (c.code === C.wizard && this.board.some(x => type(x, LINK)) && this.grave.some(x => x.attribute === DARK && cyberse(x)))
      return (source === C.backup ? 283 : 228) - duplicate;
    if (c.code === C.circular && !this.obs.usedEffect(c.code)) return 264 - duplicate;
    if (c.code === C.defenser && !this.obs.normalSpent && !this.obs.nonCyberseSummoned) return 250 - duplicate;
    if (c.code === C.debug && !this.obs.normalSpent && !this.obs.usedEffect(c.code)) return 218 - duplicate;
    return this.handValue(c) + 65 - duplicate;
  }

  private dump(c: Card, source: number) {
    if (source === C.circular) {
      if (c.code === C.sigma && !this.board.some(x => x.sequence >= 5) && !this.obs.usedEffect(C.sigma)) return 310;
      if (c.code === C.diameter && !this.has(C.diameter, this.grave)) return 270;
    }
    if (c.code === C.desave && c.location === L.EXTRA && !this.has(C.desave, this.grave)) return 320;
    if (source === C.terahertz && c.code === C.diameter && this.factorialNeedsDiameter()) return 311;
    if (c.code === C.dots && !this.obs.dotsUsed && !this.obs.dotsGraveUsed && !this.has(C.dots, this.grave)) return 290;
    if (c.code === C.diameter && !this.has(c.code, this.grave) &&
        (this.factorialNeedsDiameter() || this.deckLeft(C.factorial))) return 268;
    if (c.code === C.soul && this.board.some(x => type(x, LINK))) return 245;
    if (c.code === C.phantom && !this.has(c.code, this.grave)) return 173;
    if (source === C.terahertz || source === C.integration) {
      const uniqueType = this.kinds([...this.grave, c]) > this.kinds(this.grave);
      if (c.location === L.EXTRA && uniqueType && (this.extraLeft(C.singularity) || this.extraLeft(C.darkfluid)))
        return 236 - Number(c.code === C.saber && this.has(C.backup, this.board)) * 40;
      if (source === C.terahertz && c.attribute !== DARK) return 105 + Number(c.attribute !== undefined) * 12;
    }
    return 90 - this.handValue(c) / 3;
  }

  private generatorGravePayoff(c: Card) {
    if (c.code === C.dots) return !this.obs.dotsUsed && !this.obs.dotsGraveUsed;
    if (c.code === C.sigma) return !this.obs.usedEffect(C.sigma) && !this.board.some(x => x.sequence >= 5);
    if (c.code === C.phantom || c.code === C.circular || c.code === C.diameter)
      return !this.has(c.code, this.grave);
    return c.code === C.soul && this.board.some(x => type(x, LINK));
  }

  private recruit(c: Card, source: number) {
    if (source === C.defenser) {
      if (c.code === C.guardian) return this.obs.usedEffect(C.guardian) ? 211 : 310;
      if (c.code === C.phantom) return 242 - Number(this.obs.usedEffect(C.phantom)) * 100;
    }
    if (source === C.allied && type(c, LINK) && !this.board.some(x => x.code === C.allied && this.funded(x))) {
      return 350 + Number(c.code === C.transcode && !this.obs.usedEffect(c.code)) * 40 +
        Number(c.code === C.heatsoul && this.state.lp[0] > 1000) * 28;
    }
    if (source === C.transcode && this.firstMain && c.location === L.GY &&
        (this.variant === 'firewall' || this.variant === 'cyberse')) {
      const leader = this.board.find(x => x.code === C.transcode && face(x) && !disabled(x));
      if (leader) {
        const next = this.transcodeFollowup({
          placed: leader, remaining: [...this.board.filter(x => !sameCard(x, leader)), ...this.foeMonsters], group: [],
        }, [c], this.grave);
        return 170 + next * 2 + Number(c.code === C.heatsoul && this.state.lp[0] > 1000) * 35 + (c.link ?? 0) * 12;
      }
    }
    if (source === C.transcode || source === C.allied || source === C.firewall || source === C.singularity || source === C.crystal) {
      if (c.code === C.transcode && !this.obs.usedEffect(c.code) && this.grave.some(x => type(x, LINK) && x.link! <= 3 && x.code !== c.code)) return 310;
      if (c.code === C.heatsoul && this.state.lp[0] > 1000) return 285;
      if (c.code === C.firewall || c.code === C.singularity) return 275;
      if (c.code === C.inverted && this.hand.some(cyberse) && source !== C.transcode) return 205;
    }
    if (c.code === C.backup && !this.obs.usedEffect(c.code, 1) && source !== C.wizard && source !== C.splash) return 264;
    if (c.code === C.guardian && !this.obs.usedEffect(c.code)) return 215;
    if (c.code === C.defenser && !this.obs.usedEffect(c.code) && !this.obs.nonCyberseSummoned) return 205;
    if (c.code === C.phantom && !this.obs.usedEffect(c.code)) return 201;
    if (c.code === C.diameter && source !== C.factorial) return 189;
    return 100 + (c.link ?? 0) * 27 + attack(c) / 100;
  }

  private materialValue(c: Card, destination: number) {
    let score = -36 - (c.link ?? 1) * 8;
    if (this.funded(c) && c.location === L.MZ) score -= c.code === C.linguriboh ? 76 : 230;
    if (disabled(c)) score += 29;
    if (c.code === C.iblee && c.location === L.MZ) score += 75;
    if (c.code === C.defenser && !this.obs.usedEffect(c.code) && !this.obs.nonCyberseSummoned) score += 120;
    if (c.code === C.guardian && !this.obs.usedEffect(c.code)) score += 94;
    if (c.code === C.phantom && !this.obs.usedEffect(c.code) && !this.obs.droll) score += 108;
    if (c.code === C.dots && !this.obs.dotsUsed && !this.obs.dotsGraveUsed) score += 92;
    if (c.code === C.igniter && TALKERS.has(destination) && this.deckLeft(C.sidekick) && !this.obs.droll) score += 88;
    if (c.code === C.diameter && this.variant === 'mathmech' && this.has(C.factorial, [...this.hand, ...this.backrow])) score += 54;
    if (c.code === C.decoder && (cardAt(destination, L.EXTRA).baseAttack ?? 0) >= 2300 && !this.obs.usedEffect(c.code)) score += 93;
    if (c.code === JAMMER && destination === C.access && this.state.turn > 1 && this.state.phase === MP1) score += 295;
    if (c.code === C.magician && !this.obs.usedEffect(c.code, 1)) score += 111;
    if (TALKERS.has(destination) && !this.obs.usedEffect(c.code)) {
      if (c.code === C.micro) score += this.obs.droll ? 0 : this.has(C.codec, this.backrow) ? 122 : 165;
      if (c.code === C.generator) score += this.deckLeft(C.dots) && !this.obs.dotsUsed && !this.obs.dotsGraveUsed ? 148 : 86;
      if (c.code === C.exporter && this.grave.some(cyberse)) score += 81;
      if (c.code === C.radiator && this.foeNegate > 0) score += 128;
    }
    if (c.location === L.HAND) score -= 25;
    return score;
  }

  private linkEligible(c: Card, destination: number) {
    if (c.location !== L.MZ && c.location !== L.HAND) return false;
    if (c.controller !== 0 || c.location === L.MZ && !face(c)) return false;
    if (c.location === L.HAND && (!HAND_MATERIAL.has(c.code) || this.obs.handMaterials.has(c.code) ||
        (c.code === C.magician ? !cyberse(cardAt(destination, L.EXTRA)) : !TALKERS.has(destination)))) return false;
    switch (destination) {
      case C.balelynx: case C.decoder: return cyberse(c) && (c.level ?? 9) <= 4;
      case C.lancer: return cyberse(c) && (c.level ?? 9) <= 2;
      case C.linguriboh: return cyberse(c) && (c.level ?? 9) <= 4;
      case C.almiraj: return c.location === L.MZ && !this.obs.origins.has(slot(c)) && (c.baseAttack ?? attack(c)) <= 1000;
      case JAMMER: return cyberse(c) && (c.level ?? 0) >= 2;
      default: return UNRESTRICTED_LINK.has(destination) || (CYBERSE_LINK.has(destination) ? cyberse(c) : type(c, EFFECT));
    }
  }

  private linkZones(board: readonly Card[]) {
    const empty = (p: Place) => !board.some(c => sameZone(c, p));
    return [
      ...mainZones.filter(p => empty(p) && board.some(c => points(c, p))),
      ...extraZones.filter(p => empty(p) && !board.some(c => c.controller === 0 && c.sequence >= 5)),
    ];
  }

  private placeValue(p: Place, code: number, board: readonly Card[], grave = this.grave) {
    const c = { ...cardAt(code, L.MZ, p.sequence), controller: p.controller };
    const others = board.filter(x => !sameZone(p, x));
    const free = mainZones.filter(x => !sameZone(x, p) && !others.some(y => sameZone(x, y)));
    const opened = free.filter(x => points(c, x));
    const incoming = others.filter(x => x.controller === 0 && points(x, c));
    const linked = others.filter(x => mutual(c, x));
    const central = 5 - Math.abs(c.sequence - 2);
    if (!type(c, LINK)) {
      const protectedZone = incoming.some(x => x.code === C.excode || x.code === C.encode);
      return central + Number(protectedZone) * 10 - incoming.length * 9;
    }
    let score = 10 + central + opened.length * 13 + incoming.length * 5 + linked.length * 48;
    for (const peer of linked) {
      if (inSet(peer.code, [C.transcode, C.firewall]) || inSet(code, [C.transcode, C.firewall])) score += 30;
      if (peer.controller === 1 && !inSet(code, [C.firewall, C.transcode])) score -= 35;
    }
    if (p.sequence >= 5) score += code === C.integration ? 60 : 8;
    if (code === C.transcode || code === C.inverted) {
      const fuel = code === C.inverted ? this.hand.filter(cyberse) : this.transcodeTargets(grave);
      if (fuel.length && opened.length) score += 40;
      if (code === C.transcode) {
        score += Math.max(0, ...opened.flatMap(zone => fuel.map(g =>
          mutual(c, { ...g, location: L.MZ, sequence: zone.sequence }) ? 30 : 0)));
      }
    }
    if (code === C.allied) {
      const revived = this.alliedRevival(c, others, grave);
      const releases = this.linkedRelease(c, others);
      score += revived.count * 55 + Number(revived.link || releases) * 180 + Number(revived.link && releases) * 30;
    }
    if (code === C.heatsoul && this.firstMain && this.variant !== 'mathmech' &&
        linked.some(x => x.controller === 0 && x.code === C.transcode)) score += 110;
    if (code === C.singularity && others.some(x => x.controller === 0 && points(c, x))) score += 23;
    // Keep empty pointed zones that can be reached by the next Code Talker.
    const potential = [C.transcode, C.inverted, C.heatsoul, C.firewall, C.allied].filter(x => x !== code && this.extraLeft(x));
    score += Math.max(0, ...opened.flatMap(zone => potential.map(next =>
      mutual(c, cardAt(next, L.MZ, zone.sequence)) ? 28 + Number(next === C.transcode) * 7 : 0)));
    return score;
  }

  private linkPlan(code: number, cards: readonly Card[], selected: readonly Card[] = [], min = 0, max = 99,
    field: readonly Card[] = [...this.board, ...this.foeMonsters], graveyard = this.grave) {
    const rating = cardAt(code, L.EXTRA).link ?? 0;
    const required = Math.max(min, LINK_MIN.get(code) ?? 2);
    const limit = Math.min(max, rating);
    if (!rating || selected.some(c => !this.linkEligible(c, code))) return;
    const pool = cards.filter(c => this.linkEligible(c, code) && !selected.some(x => sameCard(x, c)));
    let best: LinkPlan | undefined;
    const walk = (at: number, group: Card[], sums: ReadonlySet<number>) => {
      if (group.length > limit || sums.size === 0) return;
      if (group.length >= required && sums.has(rating) && this.linkGroupLegal(code, group)) {
        const remaining = field.filter(c => !group.some(m => sameCard(c, m)));
        const zones = this.linkZones(remaining);
        const grave = [...graveyard, ...group.filter(x => x.location === L.MZ)];
        const zone = rank(zones, p => this.placeValue(p, code, remaining, grave))[0];
        if (zone) {
          const placed = cardAt(code, L.MZ, zone.item.sequence);
          const opens = mainZones.filter(p => points(placed, p) && !remaining.some(c => sameZone(c, p))).length;
          const revived = code === C.allied ? this.alliedRevival(placed, remaining, grave) : undefined;
          const revival = revived?.count ?? 0;
          const funded = code === C.allied ? !!revived?.link || this.linkedRelease(placed, remaining) :
            code === C.firewall && remaining.some(x => mutual(placed, x));
          const linkedTranscode = code === C.heatsoul && remaining.some(x => x.code === C.transcode && x.controller === 0 && mutual(placed, x));
          const attached = remaining.some(x => x.controller === 0 && points(placed, x));
          const rankForHand = code === C.inverted && opens > 0 &&
            this.hand.some(x => cyberse(x) && !type(x, RITUAL) && !group.some(m => sameCard(m, x))) ? 170 : 0;
          const score = group.reduce((sum, c) => sum + this.materialValue(c, code), 0) +
            Math.min(240, zone.score) / 4 + revival * 28 + Number(funded) * (code === C.allied ? 85 : 42) + rankForHand +
            Number(linkedTranscode && this.firstMain && this.variant !== 'mathmech') * 150;
          if (!best || score > best.score) best = {
            group: [...group], score, zone: zone.score, opens, revival, funded, linkedTranscode, attached, placed, remaining,
          };
        }
      }
      if (group.length === limit) return;
      for (let i = at; i < pool.length; i++) {
        const c = pool[i], weights = c.link && c.link > 1 ? [1, c.link] : [1];
        const next = new Set([...sums].flatMap(n => weights.map(w => n + w).filter(w => w <= rating)));
        walk(i + 1, [...group, c], next);
      }
    };
    const base = selected.reduce<Set<number>>((sums, c) =>
      new Set([...sums].flatMap(n => c.link && c.link > 1 ? [n + 1, n + c.link] : [n + 1]).filter(n => n <= rating)), new Set([0]));
    walk(0, [...selected], base);
    return best;
  }

  private linkGroupLegal(code: number, group: readonly Card[]) {
    const fields = group.filter(c => c.location === L.MZ), hand = group.filter(c => c.location === L.HAND);
    if (!fields.length || new Set(hand.map(c => c.code)).size !== hand.length) return false;
    if (hand.some(c => c.code === C.magician ? !fields.some(x => type(x, LINK)) : !fields.some(cyberse))) return false;
    if (code === C.heatsoul && new Set(group.map(c => c.attribute)).size !== group.length) return false;
    if (code === C.witch && new Set(group.map(c => c.race)).size !== 1) return false;
    return true;
  }

  private summonScore(c: Card) {
    if (!this.legalSpecial(c)) return -450;
    if (c.location !== L.EXTRA) {
      if (c.code === C.sigma && this.board.some(x => x.sequence >= 5)) return -200;
      const score = c.code === C.sigma ? this.live(C.circular) ? 305 : 145 :
        c.code === C.secretary ? 143 : c.code === C.iblee ? -130 : c.code === C.exceed ? 190 : 95;
      return this.taxScore(score, [c.location]);
    }
    const code = c.code, guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined) return guard;
    const ahead = this.endboard(), board = this.board.filter(face);
    const ranks = board.filter(x => x.level === 4 && !type(x, LINK | XYZ));
    const tunerPair = board.some(x => type(x, TUNER) && board.some(y => !type(y, TUNER) &&
      (x.level ?? 0) + (y.level ?? 0) === 7));
    const plan = type(c, LINK) ? this.linkPlan(code, [...board, ...this.hand.filter(x => HAND_MATERIAL.has(x.code))]) : undefined;
    if (type(c, LINK) && !plan) return -280;
    let score: number, payoff = false;
    const group = plan?.group ?? [];
    const loses = group.some(x => this.funded(x) && x.code !== C.linguriboh);
    const revival = this.grave.some(x => cyberse(x) && !type(x, RITUAL | FUSION | SYNCHRO | XYZ | LINK));
    const materials = [...board, ...this.grave];
    const graveAfter = [...this.grave, ...group.filter(x => x.location !== L.HAND)];
    const materialKinds = this.kinds(materials);
    const inReach = (target: number) => this.extraLeft(target) && this.legalSpecial(cardAt(target, L.EXTRA));
    const shortLink = this.firstMain && !ahead && this.board.length >= 2;
    const knowsFactorial = this.has(C.factorial, [...this.hand, ...this.backrow]);
    const transcodeFuel = code === C.transcode && plan && plan.opens && !this.obs.nonCyberseSummoned &&
      !this.obs.usedEffect(code) ? this.transcodeTargets(graveAfter) : [];
    const transcodeFollowup = plan && transcodeFuel.length && this.firstMain &&
      (this.variant === 'firewall' || this.variant === 'cyberse') ? this.transcodeFollowup(plan, transcodeFuel, graveAfter) : 0;
    const recoversHeatsoul = transcodeFollowup > 0 && group.some(x => x.code === C.heatsoul) &&
      transcodeFuel.some(x => x.code === C.heatsoul) && group.every(x => x.code === C.heatsoul || !this.funded(x) || x.code === C.linguriboh);
    const feedsFactorial = this.factorialNeedsDiameter();
    switch (code) {
      case C.access: {
        const jammer = group.some(x => x.code === JAMMER);
        const projected = 2300 + Math.max(0, ...group.map(x => x.link ?? 0)) * 1000;
        const swings = jammer ? 2 : 1;
        if (this.state.phase === MP1 && this.lethalDamage() >= this.state.lp[1]) return -205;
        const removalBudget = this.accessFuel(c, group).size;
        const activeAnswers = this.enemies.filter(x => this.liveBoardAnswer(x));
        const protection = group.some(x => x.code === C.gatchiri && !this.obs.usedEffect(x.code, 1));
        const exposed = activeAnswers.length > 0 && !protection || this.skillDrainLive();
        const canClear = !exposed && this.foeMonsters.length <= removalBudget &&
          this.foeMonsters.every(x => this.accessRemoval(x) > 0);
        const lethal = this.state.phase === MP1 && projected * swings >= this.state.lp[1] && canClear;
        score = lethal ? 1000 : (this.enemies.length && removalBudget ? 301 : 165) + Number(jammer) * 285 -
          Number(loses) * 150 - Number(exposed) * 220;
        payoff = !exposed;
        break;
      }
      case C.allied:
        if (this.firstMain && !plan?.funded) return -195;
        score = (plan?.funded ? 451 : 212) + (plan?.revival ?? 0) * 31 - Number(loses) * 135;
        payoff = !!plan?.funded;
        break;
      case C.singularity:
        score = materialKinds ? 386 + 46 * materialKinds - Number(loses) * 151 : 132;
        payoff = materialKinds > 0;
        if (this.firstMain && this.variant !== 'mathmech' && payoff) score += 139;
        if (this.firstMain && this.variant !== 'mathmech' && payoff &&
            group.every(x => !this.funded(x) || inSet(x.code, [C.linguriboh, C.heatsoul])) &&
            group.some(x => x.code === C.heatsoul && this.obs.usedEffect(x.code))) score += 98;
        break;
      case C.darkfluid:
        score = this.kinds(graveAfter, true) ? 375 + this.kinds(graveAfter, true) * 34 - Number(loses) * 150 : -55;
        payoff = this.kinds(graveAfter, true) > 0;
        break;
      case C.terahertz:
        score = this.has(C.desave, this.grave) || this.extraLeft(C.desave) ? 395 - Number(loses) * 153 :
          feedsFactorial ? 518 - Number(loses) * 95 :
            this.variant === 'mathmech' && this.deckLeft(C.diameter) ? 362 - Number(loses) * 133 :
            this.state.turn > 1 ? 273 - Number(loses) * 138 : 239;
        payoff = this.extraLeft(C.desave) || this.state.turn > 1 || feedsFactorial;
        break;
      case C.firewall:
        score = (plan?.funded ? 398 : this.hand.some(cyberse) ? 240 : 155) - Number(loses) * 145;
        payoff = !!plan?.funded;
        break;
      case C.heatsoul: {
        const opening = this.firstMain && this.variant !== 'mathmech';
        const terminal = opening ? this.variant === 'pure' ? 558 : 403 : 272;
        score = (this.state.lp[0] > 1000 ? Math.max(terminal, this.obs.tax.size ? 485 : 0) : 72) -
          Number(loses) * 215 + Number(opening && plan?.linkedTranscode) * 100;
        payoff = this.state.lp[0] > 1000;
        break;
      }
      case C.transcode:
        payoff = !!transcodeFuel.length && (shortLink || transcodeFollowup > 0);
        score = (transcodeFuel.length ? 371 + transcodeFollowup : 176) - Number(loses && !recoversHeatsoul) * 155;
        break;
      case JAMMER:
        score = this.extraLeft(C.access) && this.state.turn > 1 && this.state.phase === MP1 ? 359 - Number(loses) * 130 : -35;
        break;
      case C.splash:
        payoff = shortLink && (inReach(C.transcode) || inReach(C.heatsoul)) &&
          !this.obs.usedEffect(code) && (revival || group.some(x => !type(x, LINK)));
        score = !this.obs.usedEffect(code) && (revival || group.some(x => !type(x, LINK))) ? 280 - Number(loses) * 195 : 83;
        break;
      case C.inverted: {
        payoff = !this.obs.usedEffect(code) && !!plan?.opens &&
          this.hand.some(x => cyberse(x) && !type(x, RITUAL) && !group.some(y => sameCard(x, y)));
        const guardianReturns = this.variant === 'firewall' && !this.obs.usedEffect(C.guardian) &&
          group.some(x => x.code === C.guardian) && (!this.obs.tax.size || this.obs.taxSummons <= 1);
        if (this.firstMain && !plan?.opens && group.some(x => x.code === C.linguriboh && this.funded(x)) &&
            !guardianReturns && !this.hand.some(x => cyberse(x) && !group.some(y => sameCard(x, y)))) return -190;
        score = (payoff || guardianReturns ? 329 : this.firstMain && this.has(C.codec, this.backrow.filter(face)) ? 176 : 88) -
          Number(loses) * 178;
        payoff ||= guardianReturns;
        break;
      }
      case C.alembertian: {
        const connectsFactorial = knowsFactorial && !this.factorialReady() && this.factorialPrepared();
        const searchFactorial = !knowsFactorial && this.deckLeft(C.factorial);
        const extend = this.deckLeft(C.circular) && !this.obs.usedEffect(C.circular) ||
          [C.diameter, C.equation, C.addition, C.subtraction].some(x => this.deckLeft(x)) ||
          this.grave.some(x => MATH.has(x.code));
        payoff = ranks.length >= 2 && this.variant === 'mathmech' && !this.obs.usedEffect(code) &&
          (connectsFactorial || !this.obs.droll && searchFactorial);
        score = payoff ? 478 : this.variant === 'mathmech' && ranks.length >= 2 && extend ?
          (!this.obs.droll && !this.obs.usedEffect(code) ? 404 : 284) : 118;
        if (this.firstMain && this.variant === 'cyberse' && !this.obs.tax.size && !this.kinds(this.grave) &&
            inReach(C.singularity) && this.alembertianBridge(ranks)) score = 449;
        break;
      }
      case C.laplacian:
        if (this.firstMain && knowsFactorial && this.factorialPrepared()) return -165;
        score = this.enemies.length || this.state.turn > 1 ? 335 : ranks.some(x => x.code === C.diameter) ? 252 : 35;
        break;
      case C.igniter:
        payoff = shortLink && !this.obs.droll && [C.sage, C.magician].some(x => this.deckLeft(x));
        score = payoff ? 390 : !this.obs.droll && [C.sage, C.magician].some(x => this.deckLeft(x)) ? 313 : 118;
        break;
      case C.saber:
        score = tunerPair && this.kinds(materials) < 3 && (this.extraLeft(C.singularity) || this.extraLeft(C.darkfluid)) ? 325 : 198;
        break;
      case C.desave:
        score = this.hand.some(cyberse) ? 290 : 180;
        break;
      case C.witch:
        score = this.hand.some(x => type(x, SPELL)) && !this.obs.droll && this.deckLeft(C.magician) ? 255 : 118;
        break;
      case C.crystal:
        payoff = !!plan?.opens && this.grave.some(x => x.attribute === EARTH && type(x, LINK)) && !this.obs.usedEffect(code);
        if (this.firstMain && !payoff && group.some(x => x.code === C.linguriboh && this.funded(x))) return -175;
        score = payoff ? 343 : 63;
        break;
      case C.integration:
        payoff = this.firstMain && this.extraLeft(C.desave) && inReach(C.singularity) &&
          board.length > group.filter(x => x.location === L.MZ).length;
        if (this.variant === 'cyberse') payoff = payoff && !!plan?.attached;
        score = this.state.turn > 1 && this.state.phase === MP1 ? 287 : (payoff ? 350 : 222) - Number(loses) * 170;
        break;
      case C.decoder: case C.almiraj: case C.balelynx: case C.linguriboh: case C.lancer: {
        const engine = group.some(x => inSet(x.code, [C.defenser, C.guardian, C.phantom, C.dots]) && !this.obs.usedEffect(x.code));
        const extension = this.hand.some(x => x.code === C.exceed && this.deckLeft(C.exceed) ||
          inSet(x.code, [C.backup, C.wizard, C.soul]) && !this.obs.usedEffect(x.code));
        score = (engine ? 285 : extension ? 216 : 60) +
          (code === C.balelynx && this.deckLeft(C.sanctuary) ? 52 : code === C.decoder ? 42 :
            code === C.linguriboh ? this.enemies.some(x => x.location === L.SZ) ? 65 : 29 : 0);
        payoff = code === C.linguriboh && engine;
        if (group.some(x => x.code === C.iblee)) score += 95;
        break;
      }
      default:
        if (!TALKERS.has(code)) return -130;
        score = this.variant === 'pure' ? 224 : 159;
        if (code === C.protect && this.board.some(x => FIREWALL.has(x.code))) score += 110;
        if (code === C.powercode && this.foeNegate > 0) score += 115;
        if (code === C.excode && (plan?.zone ?? 0) > 100) score += 45;
        if (code === C.talker && group.some(x => inSet(x.code, [C.micro, C.generator]) && !this.obs.usedEffect(x.code))) score += 65;
    }
    if (loses && score < 900) {
      const improves = code === C.allied && (plan?.revival ?? 0) > 0 || recoversHeatsoul ||
        code === C.singularity && (materialKinds >= 2 || this.firstMain && this.variant !== 'mathmech' && materialKinds > 0 &&
          group.every(x => !this.funded(x) || x.code === C.linguriboh ||
            x.code === C.heatsoul && this.obs.usedEffect(x.code))) ||
        code === C.darkfluid && this.kinds(graveAfter, true) >= 2 ||
        code === C.terahertz && (this.extraLeft(C.desave) || feedsFactorial) ||
        code === C.access && this.state.turn > 1 && this.foeMonsters.length > 0;
      if (!improves) return -170;
    }
    if (TALKERS.has(code) && code !== C.access) {
      if (!ahead && this.has(C.conflict, [...this.hand, ...this.backrow])) { score += 72; payoff = true; }
      const attr = c.attribute ?? 0;
      if (this.has(C.codec, this.backrow) && !this.obs.droll && !this.obs.codecAttributes.has(attr) &&
          this.deck.main.some(id => this.deckLeft(id) && cardAt(id, L.DECK).attribute === attr && cyberse(cardAt(id, L.DECK)))) {
        score += 73;
        if (shortLink && (plan?.opens ?? 0) > 0) payoff = true;
      }
    }
    if (loses && !recoversHeatsoul && score < 900 && code !== C.allied &&
        code !== C.firewall && code !== C.terahertz && code !== C.singularity && code !== C.darkfluid) score -= 110;
    if (ahead && !payoff && group.length && group.every(x => this.materialValue(x, code) < 0)) score -= 110;
    score += Math.min(116, Math.max(-230, (plan?.score ?? 0) / 3));
    if (shortLink && (plan?.opens ?? 0) > 0 && !loses && score > 0) score += 38;
    return this.taxScore(score, [L.EXTRA], payoff);
  }

  private transcodeFollowup(plan: Pick<LinkPlan, 'placed' | 'remaining' | 'group'>, fuel: readonly Card[], grave: readonly Card[]) {
    const field = [...plan.remaining, plan.placed];
    const hand = this.hand.filter(x => HAND_MATERIAL.has(x.code) && !plan.group.some(y => sameCard(x, y)));
    const endpoints = [C.singularity, C.darkfluid, C.allied, C.heatsoul, C.firewall].filter(x => this.extraLeft(x));
    let best = 0;
    for (const zone of mainZones.filter(x => points(plan.placed, x) && !field.some(y => sameZone(x, y)))) {
      for (const link of fuel) {
        const revived = { ...link, ...zone, position: P.ATTACK };
        const projected = [...field, revived];
        const nextGrave = grave.filter(x => !sameCard(x, link));
        const pool = [...projected, ...hand];
        if (mutual(plan.placed, revived)) best = Math.max(best, revived.code === C.heatsoul ? 142 : 102);
        for (const end of endpoints) {
          if (end === revived.code || end === C.singularity && !this.kinds([...projected, ...nextGrave]) ||
              end === C.darkfluid && !this.kinds(nextGrave, true)) continue;
          const route = this.linkPlan(end, pool, [], 0, 99, projected, nextGrave);
          if (!route) continue;
          const live = end === C.allied || end === C.firewall ? route.funded :
            end === C.heatsoul ? this.state.lp[0] > 1000 : true;
          if (live) best = Math.max(best, route.linkedTranscode ? 146 : 118);
        }
      }
    }
    return best;
  }

  private alembertianBridge(ranks: readonly Card[]) {
    if (ranks.length < 2) return false;
    const materials = rank(ranks, c => this.selectionScore(c, { code: C.alembertian, effect: -1 }, true, ranks))
      .slice(0, 2).map(row => row.item);
    const field = [...this.board, ...this.foeMonsters].filter(x => !materials.some(y => sameCard(x, y)));
    const hands = this.hand.filter(x => cyberse(x) && !type(x, RITUAL | FUSION | SYNCHRO | XYZ | LINK));
    for (const place of mainZones.filter(zone => !field.some(x => sameZone(x, zone)))) {
      const xyz = cardAt(C.alembertian, L.MZ, place.sequence);
      const projected = [...field, xyz];
      const pool = [...projected, ...hands];
      if (this.linkPlan(C.singularity, pool, [], 0, 99, projected)) return true;
      if (!this.extraLeft(C.inverted) || this.obs.usedEffect(C.inverted) || !hands.length) continue;
      const inverted = this.linkPlan(C.inverted, pool, [], 0, 99, projected);
      if (!inverted?.opens || hands.every(x => inverted.group.some(y => sameCard(x, y)))) continue;
      const nextRating = 1 + (inverted.placed.link ?? 0) +
        inverted.remaining.filter(x => x.controller === 0 && face(x)).reduce((sum, x) => sum + (x.link || 1), 0);
      if (nextRating >= 4) return true;
    }
    return false;
  }

  private handTrap(c: Card) {
    const code = c.code, foe = this.foeLink;
    const phaseOK = guardHandTrapPhase(code, this.own, this.state.phase, this.state.phase === END);
    const ownTaxActive = this.obs.ownTax.size > 0 ||
      this.obs.chain.some(l => l.controller === 0 && !l.negated && TAX.has(l.code));
    const enemyTaxActive = this.obs.tax.size > 0 ||
      this.obs.chain.some(l => l.controller === 1 && !l.negated && TAX.has(l.code));
    if (TAX.has(code)) {
      if (this.obs.droll || this.obs.usedEffect(code)) return -150;
      if (code === C.maxx) {
        if (this.own) return foe && publicEffectSpecialSummons(foe) && !ownTaxActive ? 277 : -150;
        if (!phaseOK || this.state.phase > MP2) return -150;
        return foe && publicEffectSpecialSummons(foe) ? 277 : this.state.phase <= MP1 ? 186 : -85;
      }
      if (!phaseOK || this.state.phase > MP2) return -150;
      return this.board.length || this.backrow.length ? -250 : 225;
    }
    if (code === C.droll) {
      if (this.obs.droll || ownTaxActive) return -250;
      if (!this.own) return phaseOK ? 200 : -250;
      if (this.state.phase > MP2 || !enemyTaxActive) return -250;
      const canContinueWithoutSearch =
        this.board.filter(x => face(x) && cyberse(x)).length >= 2 ||
        this.board.some(x => face(x) && cyberse(x)) && (
          !this.obs.normalSpent && this.hand.some(x => x.code !== C.droll && cyberse(x) && (x.level ?? 0) <= 4) ||
          this.hand.some(x => x.code !== C.droll && inSet(x.code, [
            C.circular, C.sigma, C.addition, C.subtraction, C.secretary, C.backup, C.wizard,
            C.exceed, C.micro, C.generator, C.gatchiri, C.meowmine, C.soul, C.equation,
          ])) ||
          this.grave.some(x => cyberse(x)) && this.board.some(x => face(x) && inSet(x.code, [C.transcode, C.splash, C.allied]))
        ) ||
        !this.obs.normalSpent && this.hand.filter(x => x.code !== C.droll && cyberse(x)).length >= 2;
      return canContinueWithoutSearch ? 240 : -250;
    }
    if (code === C.ash && foe) {
      if (TAX.has(foe.card)) return this.board.length || this.hand.some(cyberse) ? 660 : -90;
      const threat = this.threat;
      if (threat < 35 || !this.own && this.state.phase === END && foe.card === FOOLISH_BURIAL) return -100;
      return (threat >= 105 ? 378 : 165) + threat;
    }
    if ((code === C.belle || code === artworkCode(C.belle)) && foe) return publicEffectMovesFromGrave(foe) || foe.card === C.called ? 260 : this.threat >= 65 ? 145 + this.threat : -85;
    if (code === C.imperm || code === C.veiler) {
      if (code === C.veiler && !phaseOK) return -250;
      const target = foe && this.foeMonsters.find(x => x.code === foe.card && x.location === foe.location && x.sequence === foe.sequence);
      if (target && this.negate(target) >= 65 && this.threat >= 55)
        return (this.threat >= 105 ? 394 : 225) + this.threat;
      return this.own && this.foeNegate >= 65 ? 131 + this.foeNegate / 2 : -200;
    }
    return phaseOK && this.foeMonsters.length && this.threat >= 45 ? 116 + this.threat : -160;
  }

  private activation(c: Card, effect: number) {
    const { code, location } = c, foe = this.foeLink, threat = this.threat;
    if (location === L.SZ && this.blockedSpellColumn(c.sequence)) return -310;
    if (location === L.HAND && type(c, SPELL | TRAP) && code !== C.sanctuary && !this.openSpellColumns().length) return -310;
    if (location === L.MZ && disabled(c)) return -230;
    if (GENERIC_HANDTRAPS.has(code) || TAX.has(code) || code === artworkCode(C.belle)) return this.handTrap(c);
    const summon = (value: number, origins: readonly number[], payoff = false, bodies = 1) =>
      this.freeMain >= bodies ? this.taxScore(value, origins, payoff, true, bodies) : -250;
    const search = (value: number) => this.obs.droll ? -280 : value;
    const counter = (value: number, minimum = 30) => foe && (threat >= minimum || TAX.has(foe.card)) ? value + threat : -220;
    const negateActivation = (value: number, minimum = 30) =>
      foe && !publicActivationNegationProtected(foe, this.context) ? counter(value, minimum) : -260;
    switch (code) {
      case C.codec:
        if (effect < 0 && (location === L.HAND || !face(c))) return search(this.board.length || this.hand.some(cyberse) ? 429 : 115);
        // A set card can turn into Imperm higher on the chain than this
        // optional search from Codec's original column.
        if (location === L.SZ && this.exposedSpellColumn(c.sequence) &&
            this.board.some(x => face(x) && !disabled(x))) return -310;
        return search(this.obs.lastExtra && this.obs.codecAttributes.has(cardAt(this.obs.lastExtra, L.EXTRA).attribute ?? 0) ? -230 : 320);
      case C.conflict:
        return this.board.some(x => face(x) && TALKERS.has(x.code)) ? negateActivation(357, this.own ? 30 : 75) : -280;
      case C.called: {
        if (!foe) return !this.own && this.state.phase === END && this.foeGrave.some(x => this.remove(x, 'banish') >= 105) ? 148 : -205;
        const target = this.foeGrave.find(g => g.code === foe.card);
        return target && threat >= 35 || target && TAX.has(foe.card) ? counter(365) :
          publicEffectMovesFromGrave(foe) && foe.targets?.some(t => this.foeGrave.some(g => same(g, t))) ? 245 : -250;
      }
      case C.crossout: return foe && this.deckLeft(foe.card) ? counter(354) : -250;
      case C.mining:
        return search(this.hand.some(x => x.code !== code) ?
          this.obs.normalSpent && this.board.length && this.hand.some(x => inSet(x.code, [C.backup, C.wizard, C.micro, C.generator, C.exceed])) ?
            141 : !this.hand.some(x => this.normal(x) >= 170) ? 335 : 171 : -210);
      case C.connect: {
        if (this.keepDotsStarter()) return 82;
        const dark = this.hand.some(x => cyberse(x) && x.attribute === DARK && !type(x, RITUAL));
        if (dark && !this.obs.droll) return summon(this.board.length ? 340 : 411, [L.HAND]);
        return search(this.hand.some(x => cyberse(x) && x.attribute !== DARK) ? 243 : -215);
      }
      case C.debug: case C.micro: case C.balelynx: return search(315);
      case C.backup: return effect === 1 || location === L.MZ ? search(365) : summon(382, [L.HAND], this.bridgeExtension());
      case C.wizard:
        if (effect === 1) return this.foeMonsters.some(x => face(x) && !!((x.position ?? 0) & P.ATTACK) && !type(x, LINK)) ? 217 : -160;
        return summon(386, [L.HAND, L.GY], this.bridgeExtension(2), 2);
      case C.iblee:
        return effect === 1 || location === L.GY ? this.state.turn === 1 || this.state.phase === MP2 ? 310 : -130 :
          summon(310, [L.GY]);
      case C.defenser:
        return effect === 1 ? this.board.some(x => FIREWALL.has(x.code) && face(x)) ? 285 : -230 :
          !this.obs.nonCyberseSummoned ? summon(391, [L.DECK]) : -280;
      case C.guardian:
        if (effect !== 1) return summon(352, [L.GY]);
        return this.guardianBattleValue();
      case C.phantom: return effect === 1 ? 147 : search(335);
      case C.dots: return !this.obs.dotsUsed && !(location === L.BANISHED ? this.obs.dotsBanishedUsed : this.obs.dotsGraveUsed) ? summon(290, [location]) : -220;
      case C.generator:
        return this.deckLeft(C.dots) && !this.obs.dotsUsed && !this.obs.dotsGraveUsed ? 336 : !this.obs.droll ? 264 : -120;
      case C.exporter: return 246;
      case C.radiator: case C.sidekick:
        return effect === 1 && code === C.sidekick ? summon(275, [L.BANISHED]) : this.foeNegate > 0 ||
          code === C.sidekick && this.enemies.some(x => face(x) && x.location === L.SZ && !disabled(x)) ? 315 : -270;
      case C.exceed:
        return effect === 1 || location === L.MZ ? this.deckLeft(C.exceed) ? summon(370, [L.DECK]) : -220 :
          summon(this.deckLeft(C.exceed) ? 395 : 213, [L.HAND]);
      case C.circular:
        if (effect === 1 || location === L.MZ) return search(384);
        if (this.state.turn > 1 && this.lethalDamage() >= this.state.lp[1]) return -280;
        return summon(393, [L.HAND]);
      case C.sigma:
        return this.board.some(x => x.sequence >= 5) ? -260 : summon(this.live(C.circular) ? 397 : 260, [location]);
      case C.addition: case C.subtraction: case C.secretary:
        return summon(c.code === C.secretary ? 267 : 316, [L.HAND]);
      case C.diameter: return effect === 0 || effect < 0 && location === L.MZ ? summon(331, [L.GY], this.bridgeExtension()) : counter(408);
      case C.equation: return summon(344, [L.GY]);
      case C.alembertian:
        if (effect === GRANTED_DIAMETER_NEGATE) return counter(340, this.own ? 30 : 65);
        if (effect === 3) {
          const feedsGrave = this.board.some(x => MATH.has(x.code) && !this.has(x.code, this.grave));
          const recoversCircular = this.has(C.circular, this.grave) && !this.obs.usedEffect(C.circular, 1);
          if (!feedsGrave && this.board.length <= 1 && !this.hand.some(x => MATH.has(x.code)) && !recoversCircular) return -175;
          return summon(feedsGrave || recoversCircular ? 302 : 180, [L.HAND, L.GY], feedsGrave && this.bridgeExtension());
        }
        return search(effect === 0 || effect === 2 ? 375 : 272);
      case C.laplacian:
        if (effect === GRANTED_DIAMETER_NEGATE) return counter(340, this.own ? 30 : 65);
        return (effect === 4 || effect < 0) && (this.enemies.length || this.laplacianModes(3) > 0 && this.state.turn > 1) ? 387 : -210;
      case C.factorial:
        if (foe && this.freeMain >= 3 && this.factorialReady() && this.threatensBackrow(foe, c)) return 590;
        if (this.own && threat < 95) return -220;
        return this.freeMain >= 3 && this.factorialReady() && (this.foeMonsters.length || threat >= 75 || this.state.phase === END) ? 360 + threat / 4 :
          this.freeMain >= 2 && this.extraLeft(C.alembertian) && threat >= 92 && this.has(C.diameter, this.grave) ? 240 : -200;
      case C.desave: return effect === 1 || location === L.GY ? counter(314) : summon(307, [L.HAND]);
      case C.sage:
        return effect < 0 && location === L.GY ? 219 : this.extraLeft(C.desave) ? summon(352, [L.EXTRA], true) : -260;
      case C.magician: return effect === 1 || location === L.GY ? 326 : -245;
      case C.saber:
        return effect === 1 ? this.board.some(x => x.sequence < 5 && x.level === 4) ? 96 : -170 :
          effect === 2 ? search(295) : 305;
      case C.igniter:
        if (effect === 1) return summon(this.has(C.sage) || this.has(C.magician) ? 396 : -190, [L.HAND], true);
        return search(344);
      case C.witch:
        return effect === 1 ? summon(276, [L.GY]) : search(this.hand.some(x => type(x, SPELL)) ? 290 : -190);
      case C.transcode:
        return !this.obs.nonCyberseSummoned && this.board.some(x => x.code === code &&
          mainZones.some(p => points(x, p) && !this.board.some(y => sameZone(y, p)))) ? summon(374, [L.GY], this.bridgeExtension()) : -270;
      case C.splash: return summon(352, [L.GY], this.bridgeExtension());
      case C.inverted: {
        const canPoint = mainZones.some(p => points(c, p) && !this.board.some(x => sameZone(x, p)));
        return canPoint && this.hand.some(x => cyberse(x) && !type(x, RITUAL)) ?
          summon(394, [L.HAND], this.bridgeExtension()) : -215;
      }
      case C.firewall:
        if (effect === 1) return summon(344, [L.HAND], this.bridgeExtension());
        return this.funded(c, [...this.board, ...this.foeMonsters]) &&
          (this.bestRemoval('return') >= (this.own ? 38 : 72) || this.foeGrave.some(x => this.remove(x, 'return') >= 93)) ?
          232 + threat : -203;
      case C.singularity:
        if (effect === 1) return summon(348, [L.GY]);
        return this.kinds([...this.board, ...this.grave]) &&
          (this.bestRemoval('return') >= (this.own ? 36 : 70) || this.foeGrave.some(x => this.remove(x, 'return') >= 91)) ?
          239 + threat : -205;
      case C.allied: {
        if (effect === 1) return this.linkedRelease(c, this.board) ? negateActivation(326, this.own ? 30 : 65) : -260;
        const revival = this.alliedRevival(c, this.board, this.grave);
        const live = this.linkedRelease(c, this.board) || revival.link;
        return revival.count ? summon(live ? 463 : 280, [L.GY], live, revival.count) : -260;
      }
      case C.darkfluid:
        return effect === 1 ? negateActivation(320) : this.kinds(this.grave, true) ? 410 : -215;
      case C.terahertz:
        return this.extraLeft(C.desave) && !this.has(C.desave, this.grave) ? 485 :
          this.factorialNeedsDiameter() ? 465 :
          this.own && (this.battle || this.state.phase === MP1) ? 303 : this.state.phase === END ? 214 : -150;
      case C.heatsoul:
        if (this.state.lp[0] <= 1000 || this.obs.droll) return -290;
        return this.state.lp[0] <= 3000 && this.heatsoulThreat(c) && this.heatsoulExchanges(c).length ? 415 + threat :
          this.state.lp[0] > 2000 || !this.own && this.state.phase === END ? 310 : 162;
      case C.access:
        if (effect === 0 || effect < 0 && this.p.opcode === 12) return 455;
        if (this.skillDrainLive() || !this.enemies.some(x => this.accessRemoval(x) > 0)) return -330;
        return this.accessFuel(c).size ? 375 : -330;
      case C.integration:
        return this.extraLeft(C.desave) || this.extraLeft(C.singularity) && this.kinds(this.grave) < 2 ||
          this.own && this.foeMonsters.length >= 2 ? 263 : -198;
      case C.decoder: return !this.obs.usedEffect(C.decoder) ? summon(350, [L.GY]) : -225;
      case C.crystal: return summon(353, [L.GY]);
      case C.lancer:
        return this.grave.some(x => TALKERS.has(x.code)) && this.board.some(x => x.code !== code && cyberse(x) && !this.funded(x)) ?
          summon(295, [L.GY], this.bridgeExtension()) : -160;
      case C.linguriboh:
        // The sole Extra Deck @Ignister in these lists is Allied. Preserve it.
        return effect !== 1 && location === L.MZ ? counter(365, this.own ? 30 : 55) : -206;
      case C.decode: return counter(280);
      case C.extended: return this.own && this.battle && this.foeMonsters.length > 0 ? 240 : -220;
      case C.encode: return this.own && this.battle && !!this.obs.attacking ? 224 : -200;
      case C.powercode: return effect === 1 ? this.battle && this.board.length > 1 ? 234 : -215 : this.foeNegate > 0 ? 329 : -200;
      case C.shooting: return this.foeMonsters.length ? 221 : -170;
      case C.excode: return this.foeMonsters.some(x => x.sequence >= 5) || this.board.some(x => x.sequence >= 5) ? 192 : -180;
      case C.protect: return !this.live(C.protect) ? summon(277, [L.GY]) : -190;
      case C.almiraj: return this.board.some(x => this.funded(x) && x.code !== code && foe?.targets?.some(p => same(p, x))) ? 252 : -216;
      case C.recoded:
        if (location === L.SZ && (this.exposedSpellColumn(c.sequence) &&
            this.chains.some(l => l.owner === 0 && !l.disabled && !l.resolved) && threat < 90)) return -260;
        if (location === L.SZ) {
          const threatened = this.board.some(x => this.recodedMaterial(x) && foe?.targets?.some(t => same(t, x)));
          const spare = this.recodedMaterials().some(x => x.location === L.GY ||
            !this.funded(x) && !this.suppliesConflict(x) && x.code !== C.transcode);
          if (!this.own && !threatened && (!spare || this.state.phase < MP1 ||
              this.state.phase !== END && !this.threatensBackrow(foe, c))) return -240;
          if (this.own && !spare && !threatened) return -220;
        }
        return summon(!this.own && location === L.SZ ? 305 : 226, [location === L.GY ? L.BANISHED : L.EXTRA]);
      case C.limit: return summon(226, [location === L.GY ? L.BANISHED : L.EXTRA]);
      case C.rollback: {
        const banished = this.cards.filter(x => x.controller === 0 && x.location === L.BANISHED && face(x) && cyberse(x));
        if (location === L.GY || effect === 1) return this.own && (this.state.phase === MP1 || this.state.phase === MP2) &&
          this.state.lp[0] <= 2000 && banished.length >= 2 ? 260 : -240;
        return banished.some(x => this.legalSpecial(x) && (!type(x, LINK | FUSION | SYNCHRO | XYZ | RITUAL) ||
          (x.status === undefined ? this.obs.revivableExtra.has(x.code) || this.obs.directlySummonedLinks.has(x.code) : x.status & 8))) ?
          summon(226, [L.BANISHED]) : -240;
      }
      case C.optimization: return effect === 0 ? this.hand.some(x => this.normal(x) > 70) ? 281 : -203 :
        !this.has(C.optimization, this.backrow.filter(face)) ? 229 : -200;
      case C.hack:
        if (location === L.GY || effect === 1) {
          const attacker = this.attacker();
          return this.own && inSet(this.state.phase, [DAMAGE_STEP, DAMAGE_CALCULATION]) &&
            attacker && TALKERS.has(attacker.code) && foe && !publicActivationNegationProtected(foe, this.context) && (threat >= 45 || this.defendedAttackerThreat(attacker)) ?
            230 + threat : -203;
        }
        return effect < 0 && !face(c) ? 128 : this.codeHackBattle();
      case C.rivalry: {
        const races = (cards: readonly Card[]) => new Set(cards.filter(face).map(x => x.race).filter(Boolean));
        if (face(c) || races(this.board).size > 1 || this.hand.some(x => !cyberse(x) &&
            x.level && this.normal(x) > 100 && !this.board.length)) return -235;
        return races(this.foeMonsters).size > 1 ? 330 :
          !this.own && this.state.phase !== END && this.foeMonsters.some(face) &&
            (this.board.some(cyberse) || !!foe && publicEffectSpecialSummons(foe)) ? 190 : -220;
      }
      case C.eclipse: {
        const turnable = (x: Card) => face(x) && !type(x, LINK | 0x4000);
        const impact = this.foeMonsters.filter(turnable).reduce((sum, x) => sum +
          Math.max(0, publicNegationTargetValue(x, { ...this.context, targeted: false })), 0);
        const loss = this.board.filter(turnable).reduce((sum, x) => sum + (this.funded(x) ? 130 : 25), 0);
        const relevance = this.own && this.state.phase === MP1 || foe && (this.threat >= 60 || publicEffectSpecialSummons(foe));
        return relevance && impact - loss >= 85 ? 275 + impact / 3 - loss : -220;
      }
      case C.droplet: {
        const targets = this.foeMonsters.filter(x => this.dropletTarget(x) >= 65);
        const fodder = [...this.hand, ...this.board, ...this.backrow].some(x => !sameCard(c, x) && this.dropletCost(x) > 0);
        return fodder && targets.length && (foe || this.own && this.state.phase === MP1 || this.battle) ?
          255 + Math.max(...targets.map(x => this.dropletTarget(x))) : -240;
      }
      case C.destruction: return this.own && this.state.phase === MP1 && this.foeMonsters.length ? 370 : -230;
      case C.sanctuary:
        if (location === L.SZ && face(c) || effect >= 0)
          return Math.max(-215, ...this.board.map(x => this.sanctuaryTarget(x, false) >= 700 ? 650 : -215));
        return this.board.some(x => x.code === C.balelynx) ? 58 : -190;
      case C.soul:
        if (effect === 2 || location === L.GY) return this.threat > 40 || !this.own && this.state.phase === MP1 ?
          this.quickLinkOptions().length ? 275 : -245 : -200;
        return effect === 0 ? summon(320, [L.HAND]) : this.live(C.balelynx) && this.extraLeft(C.balelynx) ? 239 : -185;
      case C.meowmine: {
        if (location !== L.HAND && location !== L.GY) return -245;
        const bounce = Math.max(
          0,
          ...this.enemies
            .filter(x => x.location !== L.MZ || (publicMonsterTargetable(x, this.context) && !(x.code === 37818794 && face(x) && !disabled(x))))
            .map(x => this.remove(x, 'return', true)),
        );
        return bounce >= 35 ? 200 + bounce / 2 + threat / 2 : -245;
      }
      case C.gatchiri:
        return location === L.GY || effect === 1 ? this.board.some(x => this.funded(x) || x.code === C.access) ? 274 : 135 :
          this.board.some(x => cyberse(x) && !this.funded(x)) ? summon(285, [L.HAND]) : -239;
      case DUSTER: return this.enemies.some(x => x.location === L.SZ) ? 517 : -290;
      case C.talent: return this.own && (!this.obs.droll || this.foeMonsters.length || this.state.turn === 1) ? 290 : -206;
      case C.smallWorld: return search(!this.hand.some(x => this.normal(x) >= 170) && this.smallWorldPaths().length ? 352 : -190);
      case JAMMER: return effect === 1 || location === L.GY ? this.state.turn > 1 && this.state.phase < MP2 ? 400 : -100 :
        this.battle && this.foeMonsters.length && !!this.obs.attacking ? 185 : -218;
      case LOVELY:
        if (effect === 0) return this.grave.some(x => TRAPS.has(x.code)) && this.openSpellColumns().length ? 245 : -200;
        return this.bestRemoval('destroy', false) > 0 || this.cards.some(x => x.controller === 1 && x.location === L.HAND) ? 225 : -140;
      default:
        if (this.cards.some(x => sameCard(c, x))) return -240;
        return fail('unsupported effect source ' + code + '/' + effect);
    }
  }

  private quickLinkOptions() {
    return this.deck.extra.map(id => cardAt(id, L.EXTRA)).filter(c => cyberse(c) && (c.link ?? 0) >= 3 &&
      this.extraLeft(c.code) && this.summonScore(c) > 220);
  }

  private sanctuaryTarget(c: Card, afterCost: boolean) {
    if (c.controller !== 0 || c.location !== L.MZ || !type(c, LINK) || !face(c) || !attack(c)) return -500;
    const a = this.obs.attacking, d = this.obs.defending;
    const attacker = a && this.cards.find(x => same(x, a)), defender = d && this.cards.find(x => same(x, d));
    if (!this.battle || !attacker || !defender) return -180;
    const ownAttacker = attacker.controller === 0, damage = (atk: number, def: number) => {
      if (ownAttacker && face(defender) && REFLECT_DAMAGE_MONSTERS.has(defender.code)) return atk;
      if (ownAttacker) return Math.max(0, def - atk);
      return (defender.position ?? P.ATTACK) & P.ATTACK ? Math.max(0, atk - def) : 0;
    };
    const def = (defender.position ?? P.ATTACK) & 0xc ? defender.defense ?? 0 : attack(defender);
    const before = this.state.lp[0] + (afterCost ? 1000 : 0), recover = Math.max(0, c.baseAttack ?? attack(c));
    const pending = damage(attack(attacker), def);
    const withEffect = damage(ownAttacker && same(c, attacker) ? 0 : attack(attacker),
      !ownAttacker && same(c, defender) && ((defender.position ?? P.ATTACK) & P.ATTACK) ? 0 : def);
    if (before > 1000 && pending >= before && before - 1000 + recover > withEffect)
      return 800 + (before - 1000 + recover - withEffect) / 20 - Number(this.funded(c)) * 42;
    return recover / 75 + this.cost(c, C.sanctuary) / 8;
  }

  private smallWorldPaths(reveal?: Card, bridge?: Card) {
    const pool = [...new Set(this.deck.main)].filter(code => this.deckLeft(code)).map(code => cardAt(code, L.DECK)).filter(c => type(c, MONSTER));
    const sharesOne = (a: Card, b: Card) => ['level', 'race', 'attribute', 'attack', 'defense'].filter(
      key => a[key as keyof Card] !== undefined && a[key as keyof Card] === b[key as keyof Card]).length === 1;
    return (reveal ? [reveal] : this.hand.filter(c => type(c, MONSTER))).flatMap(from =>
      (bridge ? [bridge] : pool).filter(mid => sharesOne(from, mid)).flatMap(mid =>
        pool.filter(to => sharesOne(mid, to)).map(to => ({ from, mid, to, value: this.search(to, C.smallWorld) - this.handValue(from) / 2 }))));
  }

  private guardianBattleValue() {
    const from = this.obs.attacking, to = this.obs.defending;
    const attacker = from && this.cards.find(x => same(x, from)), target = to && this.cards.find(x => same(x, to));
    if (!attacker || !target) return -180;
    if (attacker.controller === 0) return this.battleValue(attacker, target) < 0 ? 227 : -190;
    return attack(attacker) > attack(target) && this.funded(target) ? 275 :
      attack(attacker) - attack(target) >= this.state.lp[0] ? 450 : -170;
  }

  private defendedAttackerThreat(c: Card) {
    return !!this.foeLink && publicEffectThreatensFieldTarget(this.foeLink) &&
      !!this.foeLink.targets?.some(t => same(t, c));
  }

  private codeHackBattle() {
    const from = this.obs.attacking, to = this.obs.defending;
    const attacker = from && this.cards.find(c => same(c, from));
    const defender = to && this.cards.find(c => same(c, to));
    if (!this.battle || !attacker || !defender) return -203;
    const own = attacker.controller === 0 ? attacker : defender;
    const enemy = attacker.controller === 1 ? attacker : defender;
    const defending = (defender.position ?? P.ATTACK) & P.DEFENSE;
    const power = defending ? defender.defense ?? 0 : attack(defender);
    const damage = attacker.controller === 1 && !defending ? Math.max(0, attack(enemy) - attack(own)) : 0;
    if (attacker.controller === 0 && this.battleValue(own, enemy) > 0) return -203;
    const losingBody = attacker.controller === 0 ? !defending && attack(own) <= power : attack(enemy) >= power;
    if (attacker.controller === 1 && damage >= this.state.lp[0] ||
        attacker.controller === 0 && (face(enemy) && !disabled(enemy) && REFLECT_DAMAGE_MONSTERS.has(enemy.code) ||
          power - attack(own) >= this.state.lp[0])) return 470;
    const followUp = this.own && !defending && this.board.some(x => !sameCard(x, own) && this.remainingSwings(x) > 0 &&
      this.battleValue(x, enemy) <= 0 && this.battleValue(x, { ...enemy, attack: 0 }) > 0);
    return losingBody && (this.funded(own) || this.materialValue(own, 0) < 0) || followUp ? 217 : -203;
  }

  private heatsoulThreat(c: Card) {
    return this.chains.some(link => !link.disabled && !link.resolved && link.owner === 1 &&
      (link.card === COMPULSORY_EVACUATION || publicEffectThreatensFieldTarget(link)) && link.targets?.some(t => same(t, c)));
  }

  private heatsoulExchanges(c: Card) {
    const field = [...this.board, ...this.foeMonsters].filter(x => !sameCard(x, c));
    if (!this.linkZones(field).length || this.taxScore(260, [L.EXTRA], true) <= 0) return [];
    return this.deck.extra.map(code => cardAt(code, L.EXTRA)).filter(x => this.extraLeft(x.code) &&
      x.code !== C.heatsoul && cyberse(x) && type(x, LINK) && (x.link ?? 99) <= 3 && this.legalSpecial(x) &&
      this.heatsoulReplacement(x) > 0);
  }

  private heatsoulReplacement(c: Card) {
    if (!cyberse(c) || c.code === C.heatsoul || !type(c, LINK) || (c.link ?? 99) > 3) return -Infinity;
    if (c.code === C.linguriboh) return 295;
    if (TALKERS.has(c.code) && this.backrow.some(x => x.code === C.conflict && !this.blockedSpellColumn(x.sequence))) return 270;
    if (this.own && (c.code === C.transcode && this.grave.some(x => cyberse(x) && type(x, LINK)) ||
      c.code === C.crystal && this.grave.some(x => type(x, LINK) && x.attribute === EARTH))) return 220;
    return 55 + attack(c) / 30 + (c.link ?? 0) * 25;
  }

  private dropletCost(c: Card) {
    if (c.controller !== 0 || c.code === C.droplet || c.code === C.factorial ||
        c.location === L.MZ && (this.funded(c) || this.suppliesConflict(c) ||
          inSet(c.code, [C.firewall, C.singularity, C.darkfluid, C.terahertz, C.allied, C.access]))) return -365;
    if (MATH.has(c.code) && !this.has(c.code, this.grave) &&
        this.has(C.factorial, [...this.hand, ...this.backrow])) return 280 + Number(c.code === C.diameter) * 30;
    if (c.location === L.SZ && this.chains.some(x => x.owner === 0 && !x.resolved && !x.disabled && x.card === c.code &&
        x.sequence === c.sequence) && !type(c, 0x20000 | 0x80000 | 0x40000)) return 300;
    if (c.location === L.SZ && inSet(c.code, [C.conflict, C.codec, C.rivalry])) return -250;
    return this.cost(c, C.droplet);
  }

  private dropletTarget(c: Card) {
    if (c.controller !== 1 || c.location !== L.MZ || !face(c)) return -400;
    const chainTarget = this.chains.find(x => x.owner === 1 && !x.disabled && !x.resolved &&
      x.card === c.code && x.location === L.MZ && x.sequence === c.sequence);
    return publicNegationTargetValue(c, { ...this.context, targeted: false }) +
      (chainTarget ? assessPublicEffect(chainTarget, this.context).priority : 0) +
      Number(this.own && this.board.some(x => this.battleValue(x, c) <= 0 &&
        this.battleValue(x, { ...c, attack: Math.floor(attack(c) / 2), disabled: true }) > 0)) * 45;
  }

  private crystalLinks(c: Card) {
    return c.attribute === EARTH ? this.board.filter(x => x.code === C.crystal && face(x) && !disabled(x) && mutual(c, x)) : [];
  }

  private battleAttack(c: Card) {
    const visible = this.state.cards.find(x => sameCard(c, x))?.attack;
    if (visible !== undefined) return Math.max(0, visible);
    const counters = this.crystalLinks(c).reduce((sum, x) =>
      sum + (x.counters?.[0x64] ?? this.obs.crystalCounters.get(slot(x)) ?? 0), 0);
    return attack(c) + counters * 600;
  }

  private remainingSwings(c: Card) {
    if (!face(c) || !((c.position ?? P.ATTACK) & P.ATTACK) || this.obs.declined.has(slot(c)) ||
      this.obs.oneAttacker && this.obs.oneAttacker !== slot(c)) return 0;
    const twice = this.obs.doubleAttack.has(slot(c)) || this.crystalLinks(c).length > 0;
    return Math.max(0, (twice ? 2 : 1) - (this.obs.attacks.get(slot(c)) ?? 0));
  }

  private battleDamage(c: Card, target: Card) {
    const defending = (target.position ?? P.ATTACK) & P.DEFENSE;
    if (defending && !this.crystalLinks(c).length) return 0;
    const defense = target.code ? defending ? target.defense ?? 0 : attack(target) : 1850;
    return Math.max(0, this.battleAttack(c) - defense);
  }

  private nightmarePainYubels() {
    const pain = this.enemies.some(c => c.location === L.SZ && c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
    return pain ? this.foeMonsters.filter(c => face(c) && YUBEL_MONSTERS.has(c.code)) : [];
  }

  private battleValue(attacker: Card, target: Card) {
    const painYubels = this.nightmarePainYubels();
    if (painYubels.length) {
      if (!face(target) || !YUBEL_MONSTERS.has(target.code)) return -500;
      return -500 - this.battleDamage(attacker, target);
    }
    const value = publicBattleAttackValue({ ...attacker, attack: this.battleAttack(attacker) }, target, this.context);
    if (value <= 0) return value - 450;
    const damage = this.battleDamage(attacker, target);
    return damage >= this.state.lp[1] ? 1350 : value + damage / 70;
  }

  private attackValue(c: Card) {
    const power = this.battleAttack(c);
    if (!power || this.obs.declined.has(slot(c)) || this.obs.oneAttacker && this.obs.oneAttacker !== slot(c)) return -550;
    const painYubels = this.nightmarePainYubels();
    if (painYubels.length) return Math.max(-550, ...painYubels.map(foe => this.battleValue(c, foe)));
    if (c.direct || !this.foeMonsters.length)
      return this.obs.noDirect ? -550 : power >= this.state.lp[1] ? 1350 + power / 100 : 73 + power / 24;
    return Math.max(-550, ...this.foeMonsters.map(foe => this.battleValue(c, foe)));
  }

  private lethalDamage() {
    if (!this.own || this.state.turn < 2) return 0;
    if (this.nightmarePainYubels().length) return 0;
    const attackers = this.board.filter(c => this.battleAttack(c) > 0 && this.remainingSwings(c) > 0);
    const defenders = this.foeMonsters;
    const full = (1 << defenders.length) - 1;
    const damage = (group: readonly Card[]) => {
      let outcomes = new Map([[0, { battle: 0, withDirect: 0 }]]);
      for (const c of group) {
        const swings = this.remainingSwings(c);
        const wins = defenders.flatMap((target, i) => this.battleValue(c, target) > 0 &&
          (!!target.code && ((target.position ?? P.ATTACK) & P.DEFENSE ? target.defense !== undefined : target.attack !== undefined)) &&
          this.remove(target, 'destroy', false) > 0 &&
          this.battleAttack(c) > (target.code ? (target.position ?? P.ATTACK) & P.DEFENSE ? target.defense ?? 0 : attack(target) : 1850) ?
          [{ mask: 1 << i, damage: this.battleDamage(c, target) }] : []);
        const options = [{ mask: 0, damage: 0 }, ...wins];
        if (swings > 1) for (let i = 0; i < wins.length; i++) for (const other of wins.slice(i + 1))
          options.push({ mask: wins[i].mask | other.mask, damage: wins[i].damage + other.damage });
        const next = new Map<number, { battle: number; withDirect: number }>();
        for (const [mask, value] of outcomes) for (const option of options) {
          if (mask & option.mask) continue;
          const used = option.mask === 0 ? 0 : option.mask & (option.mask - 1) ? 2 : 1;
          const combined = mask | option.mask;
          const previous = next.get(combined) ?? { battle: 0, withDirect: 0 };
          next.set(combined, {
            battle: Math.max(previous.battle, value.battle + option.damage),
            withDirect: Math.max(previous.withDirect, value.withDirect + option.damage +
              (this.obs.noDirect ? 0 : (swings - used) * this.battleAttack(c))),
          });
        }
        outcomes = next;
      }
      return Math.max(outcomes.get(full)?.withDirect ?? 0, ...[...outcomes.values()].map(x => x.battle));
    };
    return this.obs.circularAttack ? Math.max(0, ...attackers.map(c => damage([c]))) : damage(attackers);
  }

  private actor(): Actor {
    const explicit = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? 0, described = Math.floor(desc / 16);
    const active = this.obs.solving;
    const top = this.obs.chain.at(-1);
    const intent = this.obs.intent;
    const fromChain = (link: Link): Actor => ({
      code: link.code, effect: effectIndex(link.code, link.desc),
      card: this.cards.find(c => c.code === link.code && c.controller === link.controller && c.location === link.location && c.sequence === link.sequence),
      controller: link.controller,
    });
    if (explicit) {
      const descIndex = effectIndex(explicit, desc);
      return { code: explicit, effect: descIndex >= 0 ? descIndex :
        active?.code === explicit ? effectIndex(explicit, active.desc) : intent?.card.code === explicit ? intent.effect :
          top?.code === explicit ? effectIndex(explicit, top.desc) : -1, card: this.p.card && this.detail(this.p.card),
      controller: this.p.card?.controller ?? (active?.code === explicit ? active.controller :
        top?.code === explicit ? top.controller : undefined) };
    }
    if (KNOWN.has(described)) return { code: described, effect: desc % 16 };
    if (MATERIAL_HINTS.includes(this.hint) && (this.obs.procedure || this.obs.summon))
      return { code: this.obs.procedure || this.obs.summon, effect: -1, controller: 0 };
    if (active) return fromChain(active);
    if (intent) return { code: intent.card.code, effect: intent.effect, card: intent.card, controller: intent.card.controller };
    if (top?.controller === 0 && !top.resolved) return fromChain(top);
    return { code: this.obs.hintSource, effect: -1 };
  }

  private get choices() { return this.p.choices ?? []; }

  private declareCrossout() {
    const filters = this.p.filters ?? [];
    // Crossout builds a postfix OR of exact passcodes from the remaining deck.
    // Its catalogue lists monsters only, so the filter also controls spell and trap legality.
    const exact: number[] = [];
    for (let i = 0; i < filters.length;) {
      const id = filters[i++];
      if (!integer(id, 1, 0x3fffffff) || filters[i++] !== IS_CODE ||
          (exact.length > 0 && filters[i++] !== ANNOUNCE_OR)) return fail('invalid Crossout passcode filter');
      exact.push(id);
    }
    const chain = this.chains.filter(l => l.owner === 1 && !l.disabled && !l.resolved).reverse();
    const target = chain[0]?.card;
    const legal = exact.length ? exact : (this.p.announceCards ?? []).map(x => x.code)
      .filter(code => this.deckLeft(artworkCode(code)));
    const picked = rank(legal, code => {
      const canonical = artworkCode(code), index = chain.findIndex(link => link.card === canonical);
      if (index >= 0) return 850 - index * 40;
      return (GENERIC_HANDTRAPS.has(canonical) ? 150 : 0) - this.handValue(cardAt(canonical, L.DECK)) / 2;
    })[0]?.item;
    if (!picked) return fail('Crossout declaration has no legal deck passcode');
    this.obs.crossoutName = artworkCode(picked);
    return emit({ value: picked }, this.obs.crossoutName === target ? '宣言当前对手连锁的卡名' : '宣言合法牌组卡名', this.obs.crossoutName);
  }

  private command() {
    const op = this.p.opcode;
    const labels: Readonly<Record<string, Action>> = {
      通常召唤: 'normal', 特殊召唤: 'special', 反转召唤: 'flip', 发动: 'activate', 连锁发动: 'activate',
      覆盖怪兽: 'setMonster', '覆盖魔法／陷阱': 'set', 改变表示形式: 'reposition',
      进入战斗阶段: 'battle', '进入主要阶段 2': 'main2', 结束回合: 'end', '不连锁／继续': 'pass',
      洗切手牌: 'shuffle', 攻击: 'attack', 直接攻击: 'attack',
    };
    const native: readonly Action[] = op === 11 ?
      ['normal', 'special', 'reposition', 'setMonster', 'set', 'activate', 'battle', 'end', 'shuffle'] :
      ['activate', 'attack', 'main2', 'end'];
    const forcedChoices = op === 16 && this.p.forced ? this.choices.filter(choice => choice.card?.forced) : [];
    const scored = (forcedChoices.length ? forcedChoices : this.choices).map(choice => {
      const action = op === 16 ? choice.card ? 'activate' : choice.value === -1 ? 'pass' : undefined :
        labels[choice.label] ?? native[choice.value & 0xffff];
      const c = choice.card ? this.detail(choice.card) : undefined;
      if (!action || c?.controller === 1 || !c && !['pass', 'battle', 'main2', 'end', 'shuffle'].includes(action))
        fail('invalid command ' + choice.label + ' for ' + op);
      const effect = c ? effectIndex(c.code, description(choice)) : -1;
      let score: number;
      switch (action) {
        case 'normal': score = this.taxScore(this.normal(c!), [L.HAND], false, false); break;
        case 'special': score = this.summonScore(c!); break;
        case 'activate':
          score = forcedChoices.length && !KNOWN.has(c!.code) ? 260 : this.activation(c!, effect);
          break;
        case 'attack': score = this.attackValue(choice.label === '直接攻击' ? { ...c!, direct: true } : c!); break;
        case 'battle':
          score = this.lethalDamage() >= this.state.lp[1] ? 920 :
            this.board.some(x => face(x) && !!((x.position ?? P.ATTACK) & P.ATTACK) && this.attackValue(x) > 0) ? 84 : -120;
          break;
        case 'set': score = this.setValue(c!); break;
        case 'reposition': score = this.state.turn > 1 && this.state.phase === MP1 && ((c!.position ?? 0) & P.DEFENSE) ? this.attackValue(c!) - 8 : -180; break;
        case 'flip': score = cyberse(c!) && this.normal(c!) >= 35 ? 151 : -190; break;
        case 'setMonster': score = !this.board.length && (c!.defense ?? 0) >= 1600 &&
          !GENERIC_HANDTRAPS.has(c!.code) && (this.state.turn > 1 || c!.code === C.dots) ? 52 : -175; break;
        case 'main2': score = 9; break;
        case 'pass': case 'end': score = 0; break;
        case 'shuffle': score = -450; break;
        default: return fail('unknown native command ' + choice.value);
      }
      return { choice, action, card: c, effect, score: score + Number(op === 16 && !!this.p.forced && !!c?.forced) * 3000 };
    });
    const eligible = op === 16 && this.p.forced ? scored.filter(x => x.action === 'activate') : scored;
    const pick = rank(eligible, x => x.score)[0]?.item;
    if (!pick) return fail('empty command menu ' + op);
    this.obs.intent = pick.card ? { action: pick.action, card: pick.card, effect: pick.effect } : undefined;
    this.obs.placing = [];
    this.obs.procedure = 0;
    this.obs.summon = pick.card && ['normal', 'special', 'flip', 'setMonster'].includes(pick.action) ? pick.card.code : 0;
    if (pick.action === 'activate') {
      this.obs.option = -1;
      this.obs.bridge = undefined;
    }
    const reason = pick.action === 'attack' && pick.score < 0 ? '原核要求攻击，选择损失最低的攻击者' :
      pick.action === 'pass' ? '保留连锁资源' : `${pick.action} ${pick.card?.code ?? pick.choice.label}`;
    return emit({ value: pick.choice.value }, reason, pick.card?.code);
  }

  private attacker() {
    const source = this.obs.intent?.action === 'attack' ? this.obs.intent.card : this.obs.attacking;
    return source?.controller === 0 ? this.board.find(x => same(x, source)) : undefined;
  }

  private yesNo() {
    const { code, effect, card, controller } = this.actor(), desc = this.p.description ?? 0;
    const c = card ?? this.obs.intent?.card ?? this.cards.find(x => x.controller === 0 && x.code === code) ?? cardAt(code, L.MZ);
    let yes: boolean;
    if (this.p.opcode === 13 && (desc === 30 || desc === 31)) {
      const attacker = this.attacker();
      yes = !!attacker && this.own && this.battle && this.attackValue({ ...attacker, direct: desc === 31 }) > 0;
      if (!yes && attacker) this.obs.declined.add(slot(attacker));
    } else if (desc === 96) {
      yes = inSet(code, [C.laplacian, C.defenser, C.balelynx]) && this.board.some(x => face(x) &&
        (code === C.defenser ? FIREWALL.has(x.code) : code === C.laplacian ? MATH.has(x.code) : x.code === C.balelynx));
    } else if (this.p.opcode === 13 && inSet(desc, [90, 92, 98])) {
      yes = true;
    } else if (this.p.opcode === 13 && desc === 91) {
      yes = !!code && this.normal(c) > 0;
    } else if (this.p.opcode === 13 && inSet(desc, [93, 210])) {
      yes = false;
    } else if (this.p.opcode === 13 && (code === C.heatsoul && effect === 1 || code === C.desave && effect === 2)) {
      yes = code === C.heatsoul ? this.state.lp[0] <= 2000 && this.heatsoulThreat(c) && this.heatsoulExchanges(c).length > 0 :
        this.hand.concat(this.board).some(x => x.level === 4 && x.code !== C.desave) &&
          (this.extraLeft(C.igniter) || this.extraLeft(C.alembertian));
    } else {
      if (!code) return fail('confirmation has no effect source, description ' + desc);
      const guard = guardGenericEffectYn(code, desc, {
        hasFoeFaceUpMonster: this.foeMonsters.some(face), hasFoeAnyCard: !!this.enemies.length, foeGyLength: this.foeGrave.length,
      });
      yes = guard ?? (controller === 1 ? false : this.p.forced ||
        this.activation(c.code === code ? c : cardAt(code, L.MZ), effect) > 0);
      if (yes && this.p.opcode === 12) this.obs.intent = { action: 'activate', card: c, effect };
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(x => x.value === value)) fail('missing native confirmation response ' + value);
    return emit({ value }, `${yes ? '接受' : '保留'}效果 ${code}/${effect} (${desc})`, code);
  }

  private option() {
    const actor = this.actor();
    const exporter = actor.code === C.exporter && this.choices.some(c => inSet(description(c), [1190, 1152]));
    const reviveExporterTarget = exporter && this.exporterRevival();
    const modes = this.choices.map(choice => {
      const desc = description(choice), code = Math.floor(desc / 16), index = desc % 16;
      let score = -Infinity;
      switch (code) {
        case C.talent:
          if (index === 0) score = this.obs.droll ? -230 : 254;
          if (index === 1) score = this.freeMain && this.bestRemoval('return', false) >= 65 ? 335 : 124;
          if (index === 2) score = this.endboard() || this.obs.droll ? 297 : 159;
          break;
        case C.factorial:
          if (index === 0) score = 140;
          if (index === 1) score = this.factorialReady() ? 385 : 248;
          break;
        case C.laplacian:
          if (index === 0) score = 204;
          if (index === 1) score = 210 + Math.max(0, ...this.foeMonsters.map(c => this.remove(c, 'send', false)));
          if (index === 2) score = 165 + Math.max(0, ...this.enemies.filter(c => c.location === L.SZ).map(c => this.remove(c, 'send', false)));
          break;
        case C.alembertian:
          if (index === 0) score = this.deckLeft(C.factorial) && !this.has(C.factorial, [...this.backrow, ...this.hand]) ? 350 : 295;
          if (index === 1) score = 180;
          if (index === 2) score = 199;
          break;
      }
      if (actor.code === C.magician && desc === 1191) score = !this.obs.dotsUsed && this.deckLeft(C.dots) ? 295 : 165;
      if (actor.code === C.magician && desc === 1152) score = this.freeMain ? 260 : 90;
      if (actor.code === C.generator && (desc === 1190 || desc === 1191)) {
        const target = this.obs.generatorTarget;
        const graveValue = target && this.generatorGravePayoff(target);
        score = desc === 1191 ? graveValue || this.obs.droll ? 340 : 160 : 270;
      }
      if (exporter && inSet(desc, [1190, 1152]))
        score = desc === (reviveExporterTarget ? 1152 : 1190) ? 340 : 160;
      if (actor.code === LOVELY && code === LOVELY && (index === 3 || index === 4))
        score = actor.controller === 1 ? index === 3 ? 210 : 270 : index === 4 && this.bestRemoval('destroy', false) >= 70 ? 320 : index === 3 ? 260 : 190;
      if (this.hint === 556 && KNOWN.has(code) && !Number.isFinite(score)) {
        const c = this.cards.find(x => x.controller === 0 && x.code === code) ?? cardAt(code, L.GY);
        score = this.activation(c, index);
      }
      return { choice, code: KNOWN.has(code) ? code : actor.code, index, desc, score };
    });
    const picked = rank(modes, x => x.score)[0]?.item;
    if (!picked || !Number.isFinite(picked.score))
      return fail('unknown native option descriptions ' + modes.map(x => x.desc).join(','));
    this.obs.option = picked.index;
    if (picked.code === C.generator) this.obs.generatorTarget = undefined;
    return emit({ value: picked.choice.value }, '选择效果分支 ' + picked.desc, picked.code);
  }

  private exporterLink() {
    const link = this.obs.solving ?? this.obs.chain.at(-1);
    return link?.controller === 0 && link.code === C.exporter && !link.resolved ? link : undefined;
  }

  private exporterRevival() {
    const link = this.exporterLink();
    const target = link?.exporterTarget ?? this.grave.find(c => link?.targets.some(t => same(t, c)));
    if (!target) return fail('Code Exporter option has no selected graveyard target');
    const zone = mainZones.find(p => !this.board.some(c => sameZone(c, p)));
    if (!this.own || !zone || this.endboard() || this.taxScore(245, [L.GY]) <= 0) return false;
    const keepSummonTrigger = inSet(target.code, [C.debug, C.backup, C.diameter]) &&
      !this.obs.usedEffect(target.code, Number(target.code === C.backup)) &&
      (!this.obs.normalSpent || target.code === C.backup && this.board.some(c => type(c, LINK))) && !this.obs.droll;
    if (keepSummonTrigger) return false;
    const body = { ...target, location: L.MZ, sequence: zone.sequence, position: P.ATTACK, disabled: true };
    const field = [...this.board, ...this.foeMonsters, body];
    return this.deck.extra.some(code => this.extraLeft(code) && type(cardAt(code, L.EXTRA), LINK) &&
      this.linkPlan(code, this.board, [body], 0, 99, field));
  }

  private cost(c: Card, source: number) {
    if (c.controller !== 0) return -500;
    const guarded = guardBossCostScore(c, source, x => this.funded(this.detail(x)));
    if (guarded !== undefined) return guarded;
    if (c.location === L.HAND) {
      if (c.code === C.dots && !this.obs.dotsUsed && !this.obs.dotsGraveUsed) return 262;
      if (c.code === C.sigma && !this.obs.usedEffect(c.code)) return 228;
      if (c.code === C.magician && !this.obs.usedEffect(c.code, 1)) return 223;
      return 160 - this.handValue(c);
    }
    if (c.location === L.GY) {
      if (c.code === C.desave || c.code === C.diameter && this.has(C.factorial, [...this.hand, ...this.backrow])) return -165;
      return 95 - this.recruit(c, source) / 3 + Number(c.code === C.dots && !this.obs.dotsUsed && !this.obs.dotsGraveUsed) * 95;
    }
    return 155 + this.materialValue(c, source);
  }

  private selectionScore(c: Card, actor: Actor, material: boolean, pool: readonly Card[]) {
    const { code, effect } = actor, hint = this.hint, own = c.controller === 0;
    if (material) {
      if (!own) return -500;
      if (hint === H.xyz || type(cardAt(code, L.EXTRA), XYZ))
        return 115 - this.handValue(c) / 2 + Number(c.code === C.diameter && code === C.laplacian) * 150 -
          Number(c.code === C.defenser && !this.obs.usedEffect(c.code)) * 90 +
          Number(code === C.alembertian && MATH.has(c.code) && !this.has(c.code, this.grave)) * 125;
      return this.materialValue(c, code);
    }
    switch (code) {
      case SP:
        if (actor.controller === 1) return this.forcedSelection(c, actor);
        if (!own) return 230 + this.remove(c, 'banish');
        if (effect === 1) return this.cost(c, code) +
          Number(this.foeLink?.targets?.some(t => same(c, t))) * 280;
        return -470 + this.cost(c, code) / 5;
      case C.called:
        if (own) return -500;
        {
          const target = this.responseTarget(C.called);
          if (c.code === target?.card) return 600 + Number(c.location === target.location && c.sequence === target.sequence) * 50;
          if (target?.targets?.some(t => same(t, c))) return 370;
          return this.remove(c, 'banish');
        }
      case C.crossout:
        if (this.obs.crossoutName) return c.code === this.obs.crossoutName ? 550 : -500;
        return c.code === this.foeLink?.card || this.chains.some(l => l.owner === 1 && !l.resolved && l.card === c.code) ? 450 : -500;
      case C.imperm: case C.veiler: case C.radiator: case C.powercode:
        if (code === C.powercode && (effect === 1 || own)) return this.cost(c, code);
        return own ? -500 : this.negate(c) + Number(this.liveBoardAnswer(c)) * 50;
      case C.sidekick:
        if (own && c.location === L.BANISHED) return this.recruit(c, code);
        return own ? -500 : c.location === L.MZ ? this.negate(c) : this.remove(c, 'send');
      case C.access:
        if (!own) return this.accessRemoval(c);
        if (effect === 0 || hint === H.target) return (c.link ?? 0) * 120;
        return this.cost(c, code) + Number(c.location === L.GY) * 140 - Number(c.code === C.access && c.location === L.MZ) * 600 -
          Number(!!c.attribute && this.obs.accessAttributes.has(c.attribute)) * 600 +
          Number(this.grave.filter(x => type(x, LINK) && x.attribute === c.attribute).length > 1) * 35;
      case C.firewall: case C.singularity: case C.meowmine:
        if (!own) return this.remove(c, 'return') + Number(this.liveBoardAnswer(c)) * 60 +
          publicRemovalInterruptionValue(c, { ...this.context, targeted: true, mode: 'return' });
        if (hint === H.summon || code === C.firewall && effect === 1 || code === C.singularity && effect === 1) return this.recruit(c, code);
        return c.location === L.GY && c.code !== C.desave && c.code !== C.diameter ? Math.max(5, this.search(c, code) / 3) : -500;
      case C.wizard:
        return own ? this.recruit(c, code) : this.remove(c, 'return') + Number(!!((c.position ?? 0) & P.ATTACK)) * 55 - Number(type(c, LINK)) * 100;
      case C.laplacian:
        return own ? this.cost(c, code) - Number(c.code === C.diameter) * 45 :
          c.location === L.HAND ? 100 : this.remove(c, 'send', false);
      case C.factorial:
        if (c.location === L.EXTRA) return c.code === C.laplacian ? 360 : c.code === C.alembertian ? 280 : 100;
        return MATH.has(c.code) ? (c.code === C.diameter ? 350 : c.code === C.circular ? 270 : 200) : -500;
      case C.igniter:
        if (effect === 1) {
          if (c.location === L.OVERLAY || hint === H.detach) return this.cost(c, code);
          if (type(c, RITUAL) && c.location === L.HAND) return c.code === C.sage && this.extraLeft(C.desave) ? 335 : 245;
        }
        return this.search(c, code);
      case C.generator:
        return this.generatorGravePayoff(c) ? 300 + this.dump(c, code) / 4 : this.search(c, code);
      case C.terahertz:
        return hint === H.hand ? this.search(c, code) : this.dump(c, code);
      case C.sanctuary: return this.sanctuaryTarget(c, true);
      case C.magician:
        return hint === H.summon || c.location === L.DECK ? this.dump(c, code) : this.cost(c, code);
      case C.integration:
        return c.location === L.EXTRA ? this.dump(c, code) : this.cost(c, code);
      case C.alembertian:
        if (hint === H.detach || hint === H.release || c.location === L.OVERLAY || c.location === L.MZ) return this.cost(c, code);
        if (hint === H.summon || effect === 3) return this.recruit(c, code);
        return this.search(c, code);
      case C.allied: case C.lancer: case C.crystal:
        return c.location === L.MZ ? this.cost(c, code) : this.recruit(c, code);
      case C.witch:
        return hint === H.grave || hint === H.release ? this.cost(c, code) :
          hint === H.summon || effect === 1 ? this.recruit(c, code) : this.search(c, code);
      case C.talent:
        if (c.location === L.HAND && !own) return c.code ? (ROUTE_VALUE[c.code] ?? 95) + Number(GENERIC_HANDTRAPS.has(c.code)) * 55 : 75;
        if (!own) return this.remove(c, 'return', false) + Number(c.level === 4 || type(c, LINK)) * 19;
        return -500;
      case C.smallWorld: {
        if (hint === H.hand) return this.search(c, code);
        const paths = c.location === L.HAND ? this.smallWorldPaths(c) :
          this.obs.bridge ? this.smallWorldPaths(this.obs.bridge, c) : [];
        return Math.max(-300, ...paths.map(x => x.value));
      }
      case C.connect:
        return c.location === L.HAND ? (c.attribute === DARK ? this.recruit(c, code) + 90 :
          c.code === C.dots && this.keepDotsStarter() ? -140 : 175 - this.handValue(c) / 4) : this.search(c, code);
      case C.soul: return c.location === L.EXTRA ? this.summonScore(c) : this.materialValue(c, this.obs.summon);
      case C.heatsoul: return c.location === L.EXTRA ? this.heatsoulReplacement(c) : -Infinity;
      case C.rollback:
        return own && c.location === L.BANISHED && cyberse(c) ?
          effect === 1 || hint === H.hand ? this.handValue(c) + Number(c.code === C.backup) * 40 : this.recruit(c, code) : -Infinity;
      case C.droplet: return own ? this.dropletCost(c) : this.dropletTarget(c);
      case C.rivalry:
        return own && c.location === L.MZ ? -this.materialValue(c, code) - Number(this.funded(c)) * 200 : -Infinity;
      case C.recoded: case C.limit:
        if (c.location === L.EXTRA) return (c.code === C.heatsoul ? 290 : c.code === C.integration ? 260 :
          c.code === C.transcode ? 245 : c.code === C.access ? 65 : 140);
        if (code === C.recoded && hint === H.banish) return this.cost(c, code) +
          Number(c.location === L.GY) * 120 - Number(this.suppliesConflict(c) || c.location === L.MZ && c.code === C.transcode) * 220;
        return hint === H.banish ? this.cost(c, code) : this.recruit(c, code);
      case C.gatchiri:
        if (!own) return -500;
        return effect === 1 || actor.card?.location === L.GY ? Number(this.funded(c) || c.code === C.access) * 220 + attack(c) / 14 :
          this.cost(c, code) + Number(disabled(c) || this.obs.usedEffect(c.code)) * 80;
      case C.destruction: case C.almiraj:
        return own ? Number(this.funded(c)) * 110 + attack(c) / 20 : -500;
      case C.saber:
        return hint === H.hand || c.location !== L.MZ ? this.search(c, code) :
          (c.level ?? 0) === 4 && this.board.filter(x => x.level === 4).length === 2 ? -130 : 200;
      case C.addition: case C.subtraction:
        return code === C.addition ? own ? 200 + attack(c) / 100 : -200 :
          own ? -130 : this.remove(c, 'return') + attack(c) / 95;
      case C.optimization: return this.normal(c);
      case LOVELY:
        if (actor.controller !== 1 && c.location === L.GY && own && type(c, TRAP))
          return this.setValue(c);
        break;
    }
    if (hint === H.discard || hint === H.release || hint === H.banish || hint === H.detach) return this.cost(c, code);
    if (hint === H.grave) return c.location === L.DECK || c.location === L.EXTRA ? this.dump(c, code) :
      own ? this.cost(c, code) : this.remove(c, 'send', false);
    if (hint === H.summon) return this.recruit(c, code);
    if (hint === H.destroy) return own ? this.cost(c, code) : this.remove(c, 'destroy');
    if (hint === H.negate) return own ? -500 : this.negate(c);
    if (hint === H.bounce) return own ? this.search(c, code) / 3 : this.remove(c, 'return');
    if (hint === H.deck) return own ? this.search(c, code) / 2 : this.remove(c, 'return');
    if (code === C.codec && c.location === L.MZ) return this.obs.codecAttributes.has(c.attribute ?? 0) ? -200 : 170;
    if (hint === H.hand || (c.location === L.DECK || c.location === L.GY) &&
        (SEARCH_TRIGGERS.has(code) || inSet(code, [C.mining, C.codec, C.backup, C.circular, C.rollback]))) return this.search(c, code);
    if (hint === H.target && !own) return this.remove(c);
    if (hint === H.target && own) return this.recruit(c, code);
    if (inSet(code, [C.iblee, C.backup, C.defenser, C.inverted, C.splash, C.transcode, C.equation, C.diameter, C.desave, C.protect, C.sage]) &&
        pool.every(x => x.controller === 0)) return this.recruit(c, code);
    return -Infinity;
  }

  private forcedSelection(c: Card, actor: Actor) {
    const own = c.controller === 0, hint = this.hint;
    if (!own) {
      if (actor.controller === 1 && (hint === H.summon || hint === H.hand || hint === H.set))
        return -this.remove(c, 'send', false) - attack(c) / 20;
      return this.remove(c, hint === H.banish ? 'banish' : hint === H.grave ? 'send' : 'destroy', false);
    }
    if (hint === H.control || actor.code === CREATURE_SWAP) {
      const usefulTrigger = !this.obs.usedEffect(c.code) && inSet(c.code, [C.guardian, C.defenser, C.dots]);
      return this.cost(c, actor.code) - attack(c) / 10 - Number(usefulTrigger) * 100;
    }
    if (hint === H.summon) return this.recruit(c, actor.code);
    if (hint === H.hand || hint === H.set) return this.search(c, actor.code);
    return this.cost(c, actor.code);
  }

  private pick(rows: readonly Ranked<Card>[], actor: Actor, why: string) {
    if (rows.length > 63) return fail('native response would exceed card selection capacity');
    const first = rows[0]?.item;
    if (first?.location === L.EXTRA && this.hint === H.summon) {
      this.obs.summon = first.code;
      if (actor.code === C.sage) this.obs.fusion = first.code;
      // These effects enqueue a native summon after MSG_CHAIN_END.
      if (actor.code === C.soul || actor.code === C.factorial) this.obs.procedure = first.code;
    }
    if (this.hint === H.summon && this.p.opcode !== 26 && first?.location !== L.EXTRA && actor.code !== C.factorial) {
      this.obs.placing = [...rows].sort((a, b) => a.item.sequence - b.item.sequence).map(row => row.item.code);
    }
    if (actor.code === C.igniter && actor.effect === 1 && first?.location === L.HAND && type(first, RITUAL)) this.obs.summon = first.code;
    if (actor.code === C.smallWorld && first?.location === L.HAND) this.obs.bridge = first;
    if (actor.code === C.generator && first?.location === L.DECK) this.obs.generatorTarget = first;
    if (actor.code === C.exporter && first?.controller === 0 && first.location === L.GY) {
      const link = this.exporterLink();
      if (link) link.exporterTarget = first;
    }
    return emit({ indices: rows.map(x => x.index) }, why + ' ' + rows.map(x => x.item.code).join(', ') + ' for ' + actor.code, first?.code);
  }

  private selection() {
    const actor = this.actor(), { code } = actor, op = this.p.opcode;
    if (!Array.isArray(this.p.cards)) return fail('missing cards for opcode ' + op);
    const cards = this.p.cards.map(c => this.detail(c)), selected = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1, max = this.p.max ?? min, pool = [...selected, ...cards];
    if (!integer(min, 0, 255) || !integer(max, 0, 255) || op !== 20 && max < min) return fail('invalid native card bounds');
    if (op === 15 && (this.obs.intent?.action === 'attack' || this.hint === H.attack) &&
        isBattleAttackTargetPrompt(this.own, this.battle, this.chains.length, min, max, cards)) {
      const attacker = this.attacker();
      if (!attacker) return fail('missing current attacker');
      const [target] = rank(cards, c => this.battleValue(attacker, c));
      if (target.score < 0 && this.p.cancelable) {
        this.obs.declined.add(slot(attacker));
        return emit({ cancel: true }, '取消没有安全对象的攻击', attacker.code);
      }
      return this.pick([target], actor, '战斗对象');
    }

    const dest = this.obs.fusion && this.hint === H.fusion ? this.obs.fusion : this.obs.procedure || this.obs.summon || code;
    const material = (dest !== 0 && actor.controller !== 1 && isMaterialSelectionPrompt(op, code, pool, EFFECT_SELECTION, new Set())) ||
      MATERIAL_HINTS.includes(this.hint) || this.obs.intent?.action === 'special' && pool.some(c => c.location === L.MZ) ||
      op === 26 && !this.obs.solving && type(cardAt(dest, L.EXTRA), LINK | XYZ | SYNCHRO) &&
        pool.every(c => c.location === L.MZ || c.location === L.HAND);
    const isLink = material && type(cardAt(dest, L.EXTRA), LINK);
    const external = actor.controller === 1 || inSet(code, [CREATURE_SWAP, LOVELY, SP]);
    let ranked = rank(cards, c => {
      if (isLink) return this.materialValue(c, dest);
      if (!material && (!code || actor.controller === 1 || code === CREATURE_SWAP)) return this.forcedSelection(c, actor);
      const score = this.selectionScore(c, material ? { ...actor, code: dest || code } : actor, material, pool);
      return !Number.isFinite(score) && (external || !code || op === 26) ? this.forcedSelection(c, actor) : score;
    });
    if (isLink && pool.length) {
      const group = this.linkPlan(dest, cards, selected, op === 26 ? 0 : min, op === 26 ? 99 : max)?.group;
      if (group) ranked = ranked.filter(row => group.some(x => sameCard(x, row.item)));
      else {
        if (op === 26) {
          const exit = this.toggleExit(cards, selected, c => this.materialValue(c, dest), dest);
          if (exit) return exit;
        }
        return fail('no complete Link material group for ' + dest);
      }
    }

    if (op === 20) {
      let best: Ranked<Card>[] | undefined, score = -Infinity;
      const walk = (at: number, group: Ranked<Card>[], total: number, value: number) => {
        if (total >= min && group.length) {
          if (value > score) { best = group; score = value; }
          return;
        }
        if (group.length >= max) return;
        for (let i = at; i < ranked.length; i++) {
          const row = ranked[i];
          walk(i + 1, [...group, row], total + (row.item.tribute ?? 1), value + this.cost(row.item, code) - 270);
        }
      };
      walk(0, [], 0, 0);
      if (!best) return fail('tribute selection cannot reach ' + min);
      return this.pick(best, actor, '支付上级召唤解放素材');
    }

    const factorial = code === C.factorial && pool.some(c => c.location === L.GY);
    const limit = factorial ? (this.obs.option !== 0 && this.extraLeft(C.laplacian) && this.freeMain >= 3 &&
      new Set(pool.map(c => c.code)).size >= 3 ? 3 : 2) : max;
    if (factorial) ranked = ranked.filter(row => !selected.some(c => c.code === row.item.code));
    if (op === 26) {
      const mixedSides = pool.some(x => x.controller === 0) && pool.some(x => x.controller === 1);
      const paired = !material && mixedSides && (code === SP && (actor.effect === 1 || this.hint === H.banish) ||
        !code && min === 2 && max === 2 && inSet(this.hint, [H.banish, H.grave, H.destroy]));
      if (paired) {
        const ourCount = selected.filter(c => c.controller === 0).length;
        const theirCount = selected.length - ourCount;
        if (ourCount !== theirCount) {
          const opposite = ranked.filter(row => row.item.controller === Number(ourCount > theirCount));
          if (opposite.length) ranked = opposite;
        }
        if (ourCount === theirCount && this.p.finishable && shouldStopPairedUnselect(selected, cards, c => this.funded(this.detail(c))))
          return emit({ cancel: true }, '提交配对对象并保留终场怪兽', code);
      }
      if (this.p.finishable && (!ranked.length || !isLink && (factorial ? selected.length >= limit : material || selected.length >= min)))
        return emit({ cancel: true }, '确认原核允许提交的组合', dest);
      if (!ranked.length || !Number.isFinite(ranked[0].score)) {
        const exit = this.toggleExit(cards, selected, c => this.selectionScore(c, actor, material, pool), code);
        return exit ?? fail('no native toggle candidate for ' + code);
      }
      return this.pick([ranked[0]], actor, isLink ? '逐张提交连接素材' : factorial ? '选取不同名斩机' : '逐张提交效果对象');
    }

    if (isLink) return this.pick(ranked, actor, '提交完整连接素材组');
    if (factorial) {
      const ids = new Set<number>();
      ranked = ranked.filter(row => !ids.has(row.item.code) && !!ids.add(row.item.code));
    }
    const laplacianDetach = code === C.laplacian && this.hint === H.detach && cards.every(c => c.location & L.OVERLAY);
    let count = factorial ? Math.max(min, Math.min(max, limit)) :
      laplacianDetach ? Math.max(min, Math.min(max, this.laplacianModes(max))) : min;
    if (code === C.droplet && max > min && cards.every(x => x.controller === 0)) {
      const threats = this.foeMonsters.filter(x => this.dropletTarget(x) >= 65).length;
      count = Math.max(min, Math.min(max, threats, ranked.filter(x => x.score >= 85).length));
    }
    if (inSet(code, [C.firewall, C.singularity, C.radiator, C.allied]) && max > min)
      count = Math.max(min, Math.min(max, ranked.filter(x => x.score > (code === C.allied ? 0 : 52)).length));
    if (ranked.length < count || ranked.slice(0, count).some(x => !Number.isFinite(x.score)))
      return fail(`unsupported card selection opcode ${op}, source ${code}, effect ${actor.effect}, hint ${this.hint}`);
    return this.pick(ranked.slice(0, count), actor, material ? '选择召唤素材' : '选择效果对象');
  }

  private toggleExit(cards: Card[], selected: Card[], score: (c: Card) => number, code: number) {
    if (this.p.finishable) return emit({ cancel: true }, '提交原核认可的组合', code);
    if (this.p.cancelable) return emit({ cancel: true }, '取消无法完成的可选组合', code);
    const undo = rank(selected, c => -score(c))[0];
    return undo && emit({ indices: [cards.length + undo.index] }, '撤选一张卡以继续原核选择', undo.item.code);
  }

  private places() {
    const places = this.p.places ?? [], count = Math.max(1, this.p.count ?? 1);
    if (!integer(count, 1, places.length) || places.some(p =>
      p.location === L.MZ ? p.sequence > 6 : p.location === L.SZ ? p.sequence > 7 : true))
      return fail('invalid native zone menu');
    const actor = this.actor(), announced = KNOWN.has(this.hint) ? this.hint : 0;
    const code = resolvePromptCardCode(this.p) || announced || this.obs.placing[0] || this.obs.procedure || this.obs.summon || actor.code;
    const board = [...this.board, ...this.foeMonsters];
    const remaining = [...places.entries()];
    const indices: number[] = [];
    for (let i = 0; i < count; i++) {
      const ranked = rank(remaining, ([, place]) => {
        const center = 5 - Math.abs(place.sequence - 2);
        if (this.p.opcode === 24) {
          const peer = this.foeMonsters.find(x => points(x, place));
          const protectsOurArrows = this.board.some(x => points(x, place));
          return (place.controller === 1 ? 250 : 0) + (place.location === L.MZ ? 40 : 0) +
            (peer ? 38 : 0) - Number(protectsOurArrows && place.controller === 0) * 90 + center;
        }
        if (place.controller !== 0) return actor.code === C.iblee ? center : -200;
        if (place.location === L.SZ) {
          if (actor.code === C.sanctuary && place.sequence === 5) return 350;
          const codecEdge = code === C.codec && this.variant === 'pure' && this.firstMain &&
            (place.sequence === 0 || place.sequence === 4) ? 7 : 0;
          return center + codecEdge - Number(this.exposedSpellColumn(place.sequence)) * 24 -
            Number(this.blockedSpellColumn(place.sequence)) * 1000;
        }
        return this.placeValue(place, code, board);
      });
      const next = ranked[0];
      if (!next) return fail('not enough distinct native zones');
      const [index, place] = next.item;
      indices.push(index);
      remaining.splice(next.index, 1);
      if (place.location === L.MZ) board.push({ ...cardAt(this.p.opcode === 18 ? code : 0, L.MZ, place.sequence), controller: place.controller });
    }
    return emit({ indices }, this.p.opcode === 24 ? '封锁对方可用区域' : '按连接箭头、互相连接和泡影纵列选择落点', code);
  }

  private position() {
    const actor = this.actor(), code = resolvePromptCardCode(this.p) || this.obs.summon || actor.code;
    const c = cardAt(code, L.MZ);
    const desired = publicBattlePosition(c, this.cards, this.own && this.state.turn > 1 && this.state.phase === MP1);
    const scores = new Map([[desired, 100], [desired === P.ATTACK ? P.DEFENSE : P.ATTACK, 80], [8, 40], [2, 20]]);
    const chosen = rank(this.choices, x => scores.get(x.value) ?? -Infinity)[0];
    if (!chosen || !Number.isFinite(chosen.score)) return fail('missing legal monster position');
    return emit({ value: chosen.item.value }, '选择怪兽表示形式', code);
  }

  private counters() {
    const cards = this.p.cards?.map(c => this.detail(c)), count = this.p.count;
    if (!cards || !integer(count, 0, 65535) || cards.some(c => !integer(c.available, 0, 65535)))
      return fail('invalid native counter cost');
    const { code } = this.actor();
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const row of rank(cards, c => Number(c.code === C.darkfluid && code !== C.darkfluid) * -200 + this.cost(c, code))) {
      counts[row.index] = Math.min(remaining, row.item.available!);
      remaining -= counts[row.index];
    }
    if (remaining) return fail('available counters cannot pay the cost');
    return emit({ counts }, '支付原核要求的指示物数量', code);
  }

  private sum() {
    const cards = this.p.cards?.map(c => this.detail(c)), fixed = (this.p.mandatory ?? []).map(c => this.detail(c));
    const { target, mode = 0, min = 0, max = 0 } = this.p;
    if (!cards || !integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) || !integer(max, 0, 255) || fixed.length > 63)
      return fail('invalid native material sum');
    const { code } = this.actor();
    const limit = Math.min(63 - fixed.length, mode ? cards.length : max || cards.length);
    type Total = { indices: number[]; sum: number; floor: number; least: number; score: number };
    let groups = new Map<string, Total>([['0', { indices: [], sum: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [i, c] of [...fixed, ...cards].entries()) {
      const mandatory = i < fixed.length, weight = c.parameter ?? c.level;
      if (!mandatory && weight === 0) continue;
      if (!integer(weight, 1, 0xffffffff)) return fail('missing native material sum weight');
      const low = weight & 0x80000000 ? weight & 0x7fffffff : weight & 0xffff;
      const high = weight & 0x80000000 ? low : (weight >>> 16) || low;
      const next = mandatory ? new Map<string, Total>() : new Map(groups);
      for (const g of groups.values()) {
        if (!mandatory && g.indices.length >= limit) continue;
        for (const n of mode ? [Math.max(low, high)] : new Set([low, high])) {
          const sum = g.sum + n, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if (mode ? floor - least >= target : sum > target) continue;
          const indices = mandatory ? g.indices : [...g.indices, i - fixed.length];
          const score = g.score + (mandatory ? 0 : this.materialValue(c, this.obs.summon || code) - 125);
          const key = mode ? [indices.length, sum, floor, least].join(':') : indices.length + ':' + sum;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, sum, floor, least, score });
        }
      }
      groups = next;
    }
    const valid = [...groups.values()].filter(g => mode ? g.sum >= target :
      g.sum === target && g.indices.length >= min);
    const winner = rank(valid, g => g.score)[0]?.item;
    if (!winner) return fail('no valid native material sum for ' + target);
    return emit({ indices: winner.indices }, '提交符合原核权重的召唤素材 ' + target, code);
  }

  private sort() {
    const cards = this.p.cards?.map(c => this.detail(c));
    if (!cards?.length) return fail('missing cards to sort');
    const order = rank(cards, c => this.p.opcode === 21 ? SEARCH_TRIGGERS.has(c.code) ? 0 :
      inSet(c.code, [C.defenser, C.guardian, C.dots, C.exceed]) ? 100 : 40 : this.handValue(c));
    return emit({ indices: order.map(x => x.index) }, this.p.opcode === 21 ? '先放检索诱饵，再排列展开触发' : '按续航价值排序');
  }

  answer(): Decision {
    const op = this.p.opcode;
    switch (op) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 142: return this.declareCrossout();
      case 132: case 133: {
        const wanted = op === 132 ? 2 : 1;
        if (this.choices.length && !this.choices.some(x => x.value === wanted)) return fail('invalid opening menu');
        return emit({ value: wanted }, op === 132 ? '猜拳选择剪刀' : '选择先攻');
      }
      default: return fail('unsupported native opcode ' + op);
    }
  }
}

export class CodeTalkerPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: CodeTalkerDeck;
  private readonly variant: Variant;
  private readonly observation = new Observation();
  private readonly trace: { turn: number; opcode: number; code?: number; reason: string }[] = [];
  private decisions = 0;

  constructor(deck: CodeTalkerDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => integer(id, 1, 0x7ffffffe)))) fail('expected valid Main, Extra and optional Side Deck IDs');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.variant = this.deck.main.includes(C.circular) || this.deck.main.includes(C.factorial) ? 'mathmech' :
      this.deck.extra.includes(C.darkfluid) ? 'firewall' :
        this.deck.main.includes(C.optimization) || this.deck.main.includes(C.rokket) ? 'pure' : 'cyberse';
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) || !integer(state.turn) ||
        !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) || !Array.isArray(state.lp) ||
        state.lp.length !== 2 || !state.lp.every(lp => integer(lp)) || messages !== undefined && !Array.isArray(messages))
      return fail('invalid visible native state');
    const p = state.prompt;
    if (p == null) return null;
    if (!integer(p.opcode, 1, 255) || p.retry || p.player !== undefined && p.player !== 0 ||
        p.code !== undefined && !integer(p.code, 0, 0x7fffffff) ||
        p.description !== undefined && !integer(p.description) ||
        p.card !== undefined && !validCard(p.card) ||
        [p.cards, p.selected, p.mandatory].some(x => x !== undefined && (!Array.isArray(x) || !x.every(validCard))) ||
        p.places !== undefined && (!Array.isArray(p.places) || !p.places.every(validPlace)) ||
        p.filters !== undefined && (!Array.isArray(p.filters) || !p.filters.every(x => integer(x, 0, 0xffffffff))) ||
        p.announceCards !== undefined && (!Array.isArray(p.announceCards) || !p.announceCards.every(validCard)) ||
        p.choices !== undefined && (!Array.isArray(p.choices) || p.choices.some(x => !x || typeof x.label !== 'string' ||
          !integer(x.value, -1, 0x7fffffff) || x.card != null && !validCard(x.card) ||
          x.descriptionId !== undefined && !integer(x.descriptionId))))
      return fail('invalid native prompt or RETRY for opcode ' + p.opcode);
    const view = artworkView(state);
    this.observation.observe(view.turn, view.turnPlayer, messages);
    const decision = this.cardPolicy.answer(view, messages) ??
      new Policy(view, view.prompt!, this.observation, this.deck, this.variant).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: p.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const obs = this.observation;
    return {
      program: 'codetalker' as const, variant: this.variant, turn: Math.max(0, obs.turn), decisions: this.decisions,
      locks: { cyberseOnly: obs.cyberseOnly, cyberseExtra: obs.cyberseExtra, priorNonCyberse: obs.nonCyberseSummoned, oneAttacker: obs.circularAttack },
      drawTax: { active: [...obs.tax], draws: obs.draws },
      taxedSummons: obs.taxSummons,
      codecAttributes: [...obs.codecAttributes],
      impermColumns: [...obs.imperm],
      trace: this.trace.map(x => ({ ...x })),
    };
  }
}
