import { CardPolicy, goddessMaterials } from './SharedCardPolicy.ts';
import { zeusBase, zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { DRAW_HAND_TRAPS, isDrawTax } from './SharedUtilityPolicy.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS, canSafelyAttackTarget,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon,
  isBattleAttackTargetPrompt, isMaterialSelectionPrompt, parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectMovesFromGrave, publicEffectSpecialSummons, publicMonsterTargetable,
  publicNegationTargetValue, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';

export const BLACK_LUSTER_SOLDIER_CARDS = {
  shield: 799183, // 超战士之盾
  felgrand: 1639384, // 神龙骑士 闪耀
  nadir: 1984618, // 天底的使徒
  gallopingGaia: 2106266, // 走破的盖亚
  secureGardna: 2220237, // 安全守卫者
  phoenix: 2857636, // 梦幻崩影·凤凰
  reversal: 3160805, // 明与宵的逆转
  bls: 5405694, // 混沌战士
  beginningKnight: 6628343, // 开辟之骑士
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  infernalDragon: 7241272, // 狱炎诅咒之龙
  catapult: 7913375, // 炮击的弹射龟
  gaiaLord: 8910971, // 暗黑骑士 盖亚王
  garura: 11765832, // 共命之翼 迦楼罗
  ritual: 14094090, // 超战士的仪式
  ash: 14558127, // 灰流丽
  mysticalElf: 15025844, // 圣精灵
  magicalGaia: 15989522, // 龙魔道骑士 盖亚
  dweller: 21044178, // 深渊的潜伏者
  avramax: 21887175, // 双穹之骑士 阿斯特拉姆
  chaosAngel: 22850702, // 混沌之双翼
  maxx: 23434538, // 增殖的G
  heavyStormDuster: 23924608, // 沙尘之大风暴
  spheres: 24361622, // 天球之圣刻印
  granguignol: 24915933, // 赫焉龙 大木偶剧场龙
  talents: 25311006, // 三战之才
  nibiru: 27204311, // 原始生命态 尼比鲁
  drill: 29095457, // 原石的穿光
  sp: 29301450, // S：P小夜骑士
  bombardment: 29477860, // 螺旋炮击
  awakenedGaia: 29904964, // 觉醒的暗黑骑士 盖亚
  eveningKnight: 32013448, // 宵暗之骑士
  beginningOfHeavenAndEarth: 32360466, // 天地开辟
  lubellion: 32731036, // 深渊之兽 赫界龙
  brandedBeast: 32756828, // 烙印之兽
  rota: 32807846, // 增援
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  regained: 34090915, // 复烙印
  magicalKnight: 34130561, // 魔道骑士 盖亚
  eclipse: 35480699, // 日全食之书
  tradeIn: 38120068, // 抵价购物
  unicorn: 38342335, // 梦幻崩影·独角兽
  spiralFusion: 38590361, // 螺旋融合
  envoy: 38695361, // 混沌的使者
  chaosField: 40089744, // 混沌场
  titaniklad: 41373230, // 灰烬龙 落胤龙
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  selene: 45819647, // 神圣魔皇后 塞勒涅
  synthesis: 45948430, // 超战士的萌芽
  keeper: 48048590, // 龙魔导守护者
  soldierOfChaos: 49202162, // 混沌之战士 混沌战士
  spear: 49328340, // 螺旋枪杀
  origin: 50354944, // 暗黑骑士 盖亚本源
  torrential: 53582587, // 激流葬
  luluwalilith: 53971455, // 赫圣之妖骑士
  superSoldier: 54484652, // 超战士 混沌战士
  reborn: 56461575, // 螺旋苏生
  lode: 56506740, // 原石的皇脉
  saronir: 60242223, // 深渊之兽 萨隆魔龙
  almiraj: 60303245, // 转生炎兽 独角兔
  ecclesia: 60303688, // 教导的圣女 艾克莉西娅
  cursedDragon: 61525276, // 被诅咒的龙-诅咒之龙
  collapserpent: 61901281, // 暗黑龙 坍缩星蛇
  beryl: 63198739, // 原石龙 变种绿柱石龙
  ip: 65741786, // I：P百变莱娜
  lancelot: 66547759, // No.23 冥界的灵骑士 兰斯洛特
  dragonChampion: 66889139, // 龙骑士 盖亚
  trio: 68075840, // 球骑士三人娘
  fleur: 69680031, // 教导的骑士 弗勒德莉丝
  legendarySoldier: 70551291, // 传说的剑斗士 混沌战士
  curseFusion: 72064891, // 魔道骑龙 诅咒之龙
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  envoyBeginning: 72989439, // 混沌战士 -开辟的使者-
  vampire: 73082255, // 真血公 吸血鬼
  striker: 73539069, // 主动撞针龙
  terraforming: 73628505, // 星球改造
  reincarnation: 73694478, // 转生的超战士
  dynaMondo: 73898890, // 大傩主水
  omega: 74586817, // PSY骨架王·Ω
  greaterPoly: 76647978, // 超越融合
  envoyTwilight: 77498348, // 混沌战士 -宵暗的使者-
  soul: 79234734, // 超战士之魂
  herald: 79606837, // 虹光之宣告者
  ntss: 80532587, // 旧神 努茨
  foolish: 81439173, // 愚蠢的埋葬
  punishment: 82956214, // 教导的惩罚
  laJinn: 83764996, // 魔导绅士-J
  baronne: 84815190, // 鲜花女男爵
  accesscode: 86066372, // 访问码语者
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  roar: 92501449, // 原石的鸣狞
  sacredSoldier: 92510265, // 圣战士 混沌战士
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  manju: 95492061, // 万手神
  maximus: 95679145, // 教导的大神祇官
  dominus: 97045737, // 圣王的粉碎
  underworld: 98127546, // 闭锁世界的冥神
  spider: 98978921, // 连接蜘蛛
  wyverburster: 99234526, // 辉白龙 暴源翼龙
  chaosSpace: 99266988, // 混沌领域
} as const;

const C = BLACK_LUSTER_SOLDIER_CARDS;
const SUPPORT = {
  swiftGaia: 7841921, // 疾走的暗黑骑士 盖亚
  skyGaia: 2519690, // 天翔之龙骑士 盖亚
  lost: 18973184, // 失烙印
} as const;

// Printed facts supplement sparse native candidates, including private Main Deck offers.
const PRINTED: Readonly<Record<number, readonly number[]>> = {
  [C.shield]: [0x100004],
  [C.felgrand]: [0x800021, 8, 2800, 1800, 1, 16],
  [C.nadir]: [0x2],
  [C.gallopingGaia]: [0x80002],
  [C.secureGardna]: [0x4000021, 1, 1000, 0, 16777216, 16],
  [C.phoenix]: [0x4000021, 2, 1900, 0, 8, 4],
  [C.reversal]: [0x20004],
  [C.bls]: [0x81, 8, 3000, 2500, 1, 1],
  [C.beginningKnight]: [0x21, 4, 500, 2000, 1, 16],
  [C.druiswurm]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.infernalDragon]: [0x21, 5, 2000, 1500, 8192, 32],
  [C.catapult]: [0x21, 4, 1000, 2000, 64, 2],
  [C.gaiaLord]: [0x21, 7, 2300, 2100, 1, 1],
  [C.garura]: [0x61, 6, 1500, 2400, 512, 32],
  [C.ritual]: [0x82],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.mysticalElf]: [0x11, 4, 800, 2000, 2, 16],
  [C.magicalGaia]: [0x61, 7, 2600, 2100, 8192, 8],
  [C.dweller]: [0x800021, 4, 1700, 1400, 262144, 2],
  [C.avramax]: [0x4000021, 4, 3000, 0, 16777216, 16],
  [C.chaosAngel]: [0x2021, 10, 3500, 2800, 8, 32],
  [C.maxx]: [0x21, 2, 500, 200, 2048, 1],
  [C.heavyStormDuster]: [0x4],
  [C.spheres]: [0x4000021, 2, 0, 0, 8192, 16],
  [C.granguignol]: [0x61, 8, 2500, 2500, 2, 16],
  [C.talents]: [0x2],
  [C.nibiru]: [0x21, 11, 3000, 600, 256, 16],
  [C.drill]: [0x10002],
  [C.sp]: [0x4000021, 2, 1600, 0, 1, 32],
  [C.bombardment]: [0x20004],
  [C.awakenedGaia]: [0x21, 7, 2300, 2100, 1, 32],
  [C.eveningKnight]: [0x21, 4, 500, 2000, 1, 32],
  [C.beginningOfHeavenAndEarth]: [0x4],
  [C.lubellion]: [0x2000021, 8, 2500, 3000, 8192, 16],
  [C.brandedBeast]: [0x20004],
  [C.rota]: [0x2],
  [C.magnamhut]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.regained]: [0x20002],
  [C.magicalKnight]: [0x21, 7, 2300, 2100, 1, 16],
  [C.eclipse]: [0x10002],
  [C.tradeIn]: [0x2],
  [C.unicorn]: [0x4000021, 3, 2200, 0, 8, 32],
  [C.spiralFusion]: [0x2],
  [C.envoy]: [0x21, 4, 1500, 0, 1, 32],
  [C.chaosField]: [0x80002],
  [C.titaniklad]: [0x61, 8, 2500, 2000, 8192, 32],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.selene]: [0x4000021, 3, 1850, 0, 2, 16],
  [C.synthesis]: [0x82],
  [C.keeper]: [0x21, 4, 1800, 1300, 8192, 32],
  [C.soldierOfChaos]: [0x4000021, 3, 3000, 0, 1, 1],
  [C.spear]: [0x20002],
  [C.origin]: [0x21, 4, 1600, 1200, 1, 1],
  [C.torrential]: [0x4],
  [C.luluwalilith]: [0x2021, 12, 2500, 2500, 2, 16],
  [C.superSoldier]: [0xa1, 8, 3000, 2500, 1, 1],
  [C.reborn]: [0x4],
  [C.lode]: [0x20002],
  [C.saronir]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.almiraj]: [0x4000021, 1, 0, 0, 16777216, 4],
  [C.ecclesia]: [0x21, 4, 1500, 1500, 2, 16],
  [C.cursedDragon]: [0x21, 5, 2000, 1500, 8192, 32],
  [C.collapserpent]: [0x2000021, 4, 1800, 1700, 8192, 32],
  [C.beryl]: [0x21, 4, 1600, 0, 8192, 1],
  [C.ip]: [0x4000021, 2, 800, 0, 16777216, 32],
  [C.lancelot]: [0x800021, 8, 2000, 1500, 16, 32],
  [C.dragonChampion]: [0x41, 7, 2600, 2100, 8192, 8],
  [C.trio]: [0x11, 4, 1200, 2400, 1, 16],
  [C.fleur]: [0x21, 8, 2500, 2500, 2, 16],
  [C.legendarySoldier]: [0xa1, 8, 3000, 2500, 1, 1],
  [C.curseFusion]: [0x61, 5, 2000, 1500, 8192, 32],
  [C.baldrake]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.envoyBeginning]: [0x2000021, 8, 3000, 2500, 1, 16],
  [C.vampire]: [0x800021, 8, 3000, 2800, 16, 32],
  [C.striker]: [0x4000021, 1, 1000, 0, 8192, 32],
  [C.terraforming]: [0x2],
  [C.reincarnation]: [0x4],
  [C.dynaMondo]: [0x4000021, 2, 2200, 0, 16777216, 1],
  [C.omega]: [0x2021, 8, 2800, 2200, 1048576, 16],
  [C.greaterPoly]: [0x2],
  [C.envoyTwilight]: [0x2000021, 8, 3000, 2500, 1, 32],
  [C.soul]: [0x21, 1, 0, 0, 1, 1],
  [C.herald]: [0x2021, 4, 600, 1000, 4, 16],
  [C.ntss]: [0x61, 4, 2500, 1200, 4, 16],
  [C.foolish]: [0x2],
  [C.punishment]: [0x4],
  [C.laJinn]: [0x11, 4, 1500, 1600, 2, 32],
  [C.baronne]: [0x2021, 10, 3000, 2400, 1, 8],
  [C.accesscode]: [0x4000021, 4, 2300, 0, 16777216, 32],
  [C.zeus]: [0x800021, 12, 3000, 3000, 32, 16],
  [C.bagooska]: [0x800021, 4, 2100, 2000, 8, 1],
  [C.roar]: [0x10002],
  [C.sacredSoldier]: [0x21, 8, 3000, 2500, 1, 16],
  [C.typhon]: [0x800021, 12, 2900, 2900, 8, 32],
  [C.droll]: [0x21, 1, 0, 0, 2, 8],
  [C.manju]: [0x21, 4, 1400, 1000, 4, 16],
  [C.maximus]: [0x21, 8, 1500, 3000, 2, 16],
  [C.dominus]: [0x4],
  [C.underworld]: [0x4000021, 5, 3000, 0, 8, 16],
  [C.spider]: [0x4000021, 1, 1000, 0, 16777216, 1],
  [C.wyverburster]: [0x2000021, 4, 1700, 1800, 8192, 16],
  [C.chaosSpace]: [0x2],
  [SUPPORT.swiftGaia]: [0x21, 7, 2300, 2100, 1, 16],
  [SUPPORT.skyGaia]: [0x61, 7, 2600, 2100, 8192, 8],
  [SUPPORT.lost]: [0x20002],
};

export type BlackLusterSoldierDeck = {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
};

type Card = GuardrailCard & {
  description?: number;
  race?: number;
  attribute?: number;
  status?: number;
  overlays?: readonly number[];
  linkMarker?: number;
  alias?: number;
  direct?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
  targetable?: boolean;
  destructible?: boolean;
  counters?: Record<number, number>;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
const choiceDescription = (choice: Choice) => choice.descriptionId ?? choice.card?.description;
type Prompt = Omit<GuardrailPrompt, 'card' | 'cards' | 'selected'> & {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  hint?: number | string;
  places?: PublicTarget[];
  announceCards?: Card[];
  filters?: number[];
  forced?: boolean;
  count?: number;
  mode?: number;
  target?: number;
};
type State = {
  cards: Card[];
  prompt?: Prompt | null;
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: number[];
  counts?: ReadonlyArray<Record<string, number>>;
};
type Decision = { answer: { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true }; reason: string; code?: number };
type Intent = { kind: 'activate' | 'summon' | 'attack'; card: Card; description: number; requiredAttack?: boolean };
type Source = { code: number; description: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[] };
type Ranked<T> = { item: T; index: number; score: number };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const DRAW = 1, MAIN1 = 4, MAIN2 = 0x100, END = 0x200;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40, RITUAL = 0x80, TOKEN = 0x4000;
const XYZ = 0x800000, LINK = 0x4000000, EXTRA_TYPE = FUSION | 0x2000 | XYZ | LINK;
const WATER = 2, FIRE = 4, LIGHT = 16, DARK = 32, DRAGON = 8192;
const BLOCK = -10000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514,
  detach: 519, control: 520, reveal: 526, tribute: 531, link: 533, attack: 549, fieldFirst: 575,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const RITUALS = codes(C.bls, C.legendarySoldier, C.superSoldier);
const RITUAL_SPELLS = codes(C.synthesis, C.ritual);
const KNIGHTS = codes(C.beginningKnight, C.eveningKnight);
const GAIA = codes(C.origin, C.magicalKnight, C.gaiaLord, C.awakenedGaia, SUPPORT.swiftGaia);
const GAIA_FUSIONS = codes(C.magicalGaia, SUPPORT.skyGaia, C.dragonChampion);
const SOLDIERS = codes(...RITUALS, C.sacredSoldier, C.envoyBeginning, C.envoyTwilight, C.soldierOfChaos);
const BYSTIALS = codes(C.magnamhut, C.saronir, C.druiswurm, C.baldrake);
const BRANDED = codes(C.regained, C.brandedBeast, SUPPORT.lost);
const DOGMATIKA = codes(C.ecclesia, C.fleur, C.maximus, C.punishment);
const EXTRA_SENDS = codes(C.herald, C.ntss, C.garura, C.titaniklad, C.granguignol, C.luluwalilith);
const PRIMITE = codes(C.beryl, C.lode, C.drill, C.roar);
const PROTECTED_CHAOS_DRAGONS = codes(20654247, 55410871);
const BOSSES = codes(...RITUALS, ...GAIA_FUSIONS, C.soldierOfChaos, C.baronne, C.avramax, C.chaosAngel,
  C.luluwalilith, C.spheres, C.zeus, C.sp, C.bagooska, C.felgrand, C.lancelot, C.dweller, C.underworld, C.herald);
const CHAOS_ANGEL_LINKS = codes(C.soldierOfChaos, C.ip, C.sp, C.avramax, C.accesscode, C.underworld,
  C.selene, C.unicorn, C.phoenix, C.dynaMondo);
const PASSIVE_FIRST_TURN = codes(C.phoenix, C.unicorn, C.underworld, C.typhon, C.vampire, C.omega, C.ntss);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const NIGHTMARE_PAIN = 65261141;
const YUBEL_BATTLE_BURN = codes(78371393, 4779091, 31764700);
const YUBEL_DEFENDER = 47172959;
const YUBEL_MONSTERS = codes(...YUBEL_BATTLE_BURN, 90829280, 80453041, YUBEL_DEFENDER);
const HANDTRAPS = codes(...GENERIC_HANDTRAPS, C.dominus);
const FUSION_SOURCES = codes(C.spiralFusion, C.infernalDragon, C.greaterPoly);
const NON_MATERIAL = codes(C.keeper, C.catapult, C.brandedBeast, C.baldrake, C.sp, C.drill, C.roar, C.lode,
  C.envoyBeginning, C.envoyTwilight, ...BYSTIALS, C.collapserpent, C.wyverburster, C.maximus, C.envoy, C.dynaMondo,
  C.sacredSoldier, C.reincarnation, C.chaosSpace, C.origin, C.manju, C.punishment, C.nadir);
const MATERIAL_HINTS = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const NAME = new Map<number, string>([...Object.entries(C), ...Object.entries(SUPPORT)].map(([key, code]) => [artworkCode(code), key]));
const name = (code: number) => NAME.get(code) ?? String(code);
const integer = (value: unknown, min = 0, max = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const validCard = (c: Card) => c && integer(c.code, 0, 0x7fffffff) && integer(c.controller, 0, 1) &&
  integer(c.location, 0, 0xff) && integer(c.sequence, 0, 0xff);
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const sameCard = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const typed = (c: Card, mask: number) => !!((c.type ?? 0) & mask);
const normalMonster = (c: Card) => typed(c, NORMAL) && typed(c, MONSTER) && !typed(c, TOKEN);
const dragonFive = (c: Card) => c.race === DRAGON && c.level === 5;
const lightDark = (c: Card) => c.attribute === LIGHT || c.attribute === DARK;
const field = (c: Card) => c.location === MZ || c.location === SZ;
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level ?? 0;
const isBoss = (c: Card) => BOSSES.has(c.code);
const isOwnChaosAngel = (c: Card) => c.code === C.chaosAngel && c.controller === 0 && c.location === MZ;
const isHighLevel = (c: Card) => level(c) >= 7 && !typed(c, XYZ | LINK);
const linkRating = (c: Card) => typed(c, LINK) ? c.link || level(c) : 0;
const effect = (code: number, desc: number) => code && desc >>> 4 === code ? desc & 15 : -1;
const rank = <T>(pool: readonly T[], score: (x: T) => number): Ranked<T>[] =>
  pool.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function printed(c: Card): Card {
  const values = PRINTED[c.code];
  if (!values) return c;
  const [type, lv = 0, attack = 0, defense = 0, race = 0, attribute = 0] = values;
  return { ...c, type: c.type || type, level: c.level ?? lv, attack: c.attack ?? c.baseAttack ?? attack,
    baseAttack: c.baseAttack ?? attack, defense: c.defense ?? defense, race: c.race || race, attribute: c.attribute || attribute };
}

const NATIVE_OPCODES = codes(2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  2: 7, 40: 2, 50: 17, 60: 9, 62: 9, 70: 17, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 110: 9,
};

class Observation {
  cursor = 0;
  turn = 0;
  intent?: Intent;
  hint = 0;
  hintSource = 0;
  chains: Chain[] = [];
  solving = 0;
  extraLockThrough = 0;
  fusionOnly = false;
  specialEffectsLock = false;
  specialSummoned = new Set<string>();
  dominusLock = false;
  searchLocked = false;
  normalUsed = false;
  extraSummoned = new Set<string>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  attacked = new Set<string>();
  declinedAttacks = new Set<string>();
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  ritualTarget = 0;
  fusionTarget = 0;
  linkTarget = 0;
  punishmentTarget?: Card;
  protectionMaterials: Card[] = [];
  ritualMaterials = new Map<string, ReadonlySet<number>>();
  protectedLinks = new Set<string>();
  spiralGaia = new Set<string>();
  attackCounts = new Map<string, number>();
  enemyTaxes = new Set<number>();
  impermColumns = new Set<number>();
  handImpermSlots = new Set<string>();
  lodeSpecialChains = new Set<number>();
  pendingTwilightAttr = 0;
  twilightAttrs = new Map<string, number>();
  directLock = false;

  private nextTurn(turn: number) {
    this.turn = turn;
    this.intent = undefined;
    this.hintSource = 0;
    this.chains = [];
    this.solving = 0;
    this.fusionOnly = this.specialEffectsLock = this.searchLocked = this.normalUsed = false;
    this.battle = undefined;
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.attackCounts.clear();
    this.enemyTaxes.clear();
    this.impermColumns.clear();
    this.handImpermSlots.clear();
    this.lodeSpecialChains.clear();
    this.pendingTwilightAttr = 0;
    this.twilightAttrs.clear();
    this.directLock = false;
    this.declinedAttacks.clear();
    this.clearSelection();
  }

  private clearSelection() {
    this.ritualTarget = this.fusionTarget = this.linkTarget = 0;
    this.punishmentTarget = undefined;
    this.protectionMaterials = [];
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor || state.turn < this.turn) throw new Error('BLS: native history or turn rewound');
    const batch = history.slice(this.cursor);
    for (const msg of batch) {
      if (!msg || !NATIVE_OPCODES.has(msg.opcode) || typeof msg.raw !== 'string' ||
          !/^(?:[0-9a-f]{2})+$/i.test(msg.raw) || Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode ||
          NATIVE_LENGTH[msg.opcode] !== undefined && msg.raw.length !== NATIVE_LENGTH[msg.opcode]! * 2 &&
          !(msg.opcode === 2 && msg.raw.length === 2) && !(msg.opcode === 62 && msg.raw.length === 20))
        throw new Error(`BLS: invalid native observation opcode ${msg?.opcode}`);
    }
    const start = state.turn - batch.filter(m => m.opcode === 40).length;
    if (start < this.turn) throw new Error('BLS: inconsistent native turn transitions');
    if (this.turn !== start) this.nextTurn(start);
    this.hint = 0;
    for (const msg of artworkMessages(batch)) {
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, x => Number.parseInt(x, 16));
      const data = new DataView(bytes.buffer);
      const address = (p: number) => ({ controller: bytes[p], location: bytes[p + 1], sequence: bytes[p + 2] });
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11 &&
          this.chains.find(c => c.index === this.solving)?.card === 10045474) {
        const viewer = bytes[2], mask = data.getUint32(3, true);
        for (let i = 0; i < 5; i++) {
          if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
          if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
        }
      }
      if (msg.opcode === 2 && bytes.length === 7 && (bytes[2] === 0 || bytes[1] === 10)) {
        const value = data.getUint32(3, true);
        if (bytes[1] === 3) this.hint = value;
        if (bytes[1] === 2 || bytes[1] === 10) this.hintSource = artworkCode(value);
      }
      if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const chain = this.chains.at(-1);
        for (let i = 2; chain && i < bytes.length; i += 4) chain.targets.push(address(i));
      }
      if (msg.opcode === 110) {
        this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
        if (bytes[1] === 0) {
          const attacker = slot(this.battle.attacker);
          this.attacked.add(attacker);
          this.attackCounts.set(attacker, (this.attackCounts.get(attacker) ?? 0) + 1);
        }
      }
      if (msg.opcode === 41 && !this.solving) this.intent = undefined;
      if (msg.opcode === 50 && bytes[5] === 0 && bytes[6] === GY && bytes[10] === BANISHED &&
          this.intent?.kind === 'summon' && this.intent.card.code === C.envoyTwilight && !this.pendingTwilightAttr) {
        const movedCode = artworkCode(data.getUint32(1, true) & 0x7fffffff);
        const movedCard = state.cards.find(c => c.controller === 0 && c.code === movedCode) ??
          printed({ code: movedCode, controller: 0, location: GY, sequence: 0 });
        if (movedCard.attribute === LIGHT || movedCard.attribute === DARK) this.pendingTwilightAttr = movedCard.attribute;
      }
      if (msg.opcode === 50 && bytes.length >= 13 && (data.getUint32(1, true) & 0x7fffffff) === 10045474 &&
          bytes[6] === HAND && bytes[10] === SZ && (bytes[12] & FACE_UP)) {
        this.handImpermSlots.add(`${bytes[9]}:${bytes[11]}`);
      }
      if (msg.opcode === 50 && bytes[6] === MZ) {
        const from = slot(address(5)), to = slot(address(9));
        if (from !== to) {
          const protectedLink = this.protectedLinks.delete(from);
          const materials = this.ritualMaterials.get(from);
          this.ritualMaterials.delete(from);
          const extra = this.extraSummoned.delete(from);
          const special = this.specialSummoned.delete(from);
          const spiral = this.spiralGaia.delete(from);
          const twilight = this.twilightAttrs.get(from);
          this.twilightAttrs.delete(from);
          const attacks = this.attackCounts.get(from);
          this.attackCounts.delete(from);
          this.attacked.delete(from);
          this.declinedAttacks.delete(from);
          if (bytes[10] === MZ && protectedLink) this.protectedLinks.add(to);
          if (bytes[10] === MZ && materials) this.ritualMaterials.set(to, materials);
          if (bytes[10] === MZ && extra) this.extraSummoned.add(to);
          if (bytes[10] === MZ && special) this.specialSummoned.add(to);
          if (bytes[10] === MZ && spiral) this.spiralGaia.add(to);
          if (bytes[10] === MZ && twilight !== undefined) this.twilightAttrs.set(to, twilight);
          if (bytes[10] === MZ && attacks !== undefined) this.attackCounts.set(to, attacks);
        }
      }
      if (msg.opcode === 60) {
        this.specialSummoned.delete(slot(address(5)));
        this.extraSummoned.delete(slot(address(5)));
      }
      if (msg.opcode === 60 && bytes[5] === 0) {
        this.normalUsed = true;
        this.intent = undefined;
      }
      // The shared parser accepts the extended SPSUMMONING message. The frozen
      // core also emits its nine-byte address-only form.
      if (msg.opcode === 62) {
        const where = address(5), code = artworkCode(data.getUint32(1, true) & 0x7fffffff);
        this.specialSummoned.add(slot(where));
        if (typed(printed({ ...where, code }), EXTRA_TYPE)) this.extraSummoned.add(slot(where));
        if (where.controller === 0) {
          const source = this.chains.find(c => c.index === this.solving && c.owner === 0 && !c.disabled);
          if (source?.card === C.spiralFusion && GAIA_FUSIONS.has(code)) this.spiralGaia.add(slot(where));
          if (source?.card === C.lode) this.lodeSpecialChains.add(source.index);
          if (code === C.envoyTwilight && this.pendingTwilightAttr) {
            this.twilightAttrs.set(slot(where), this.pendingTwilightAttr);
            this.pendingTwilightAttr = 0;
          }
          this.attacked.delete(slot(where));
          this.attackCounts.delete(slot(where));
          if (code === C.soldierOfChaos && this.protectionMaterials.some(isHighLevel)) this.protectedLinks.add(slot(where));
          if (RITUALS.has(code) && this.ritualTarget === code)
            this.ritualMaterials.set(slot(where), new Set(this.protectionMaterials.map(c => c.code)));
          if (this.intent?.kind === 'summon') this.intent = undefined;
          this.clearSelection();
        }
      }
      if (msg.opcode === 70 && bytes.length >= 17) {
        const chainCode = artworkCode(data.getUint32(1, true) & 0x7fffffff);
        if (chainCode === C.lode && bytes[9] === 0 && bytes[6] === SZ && (bytes[8] & FACE_UP)) {
          this.lodeSpecialChains.add(bytes[16] || this.chains.length + 1);
        }
      }
      for (const event of parseNativeMessages([msg])) {
        switch (event.kind) {
          case 'new_turn': this.nextTurn(this.turn + 1); break;
          case 'chain_end':
            this.chains = [];
            this.solving = 0;
            this.lodeSpecialChains.clear();
            this.intent = undefined;
            this.hintSource = 0;
            this.clearSelection();
            break;
          case 'chaining': {
            const { code, desc, controller, location, sequence, chainIndex } = event;
            const index = effect(code, desc);
            this.chains.push({ index: chainIndex, card: code, owner: controller, location, sequence,
              effect: index, description: desc, key: `${chainIndex}:${code}`, targets: [] });
            (controller === 0 ? this.used : this.enemyUsed).add(`${code}:${index}:${location}`);
            if (controller === 0 && this.intent?.kind === 'activate' && this.intent.card.code === code) this.intent = undefined;
            if (controller === 0 && code === C.keeper) this.fusionOnly = true;
            break;
          }
          case 'chain_solving': this.solving = event.chainIndex; break;
          case 'chain_negated': {
            const chain = this.chains.find(c => c.index === event.chainIndex);
            if (chain) chain.disabled = true;
            break;
          }
          case 'chain_solved': {
            const chain = this.chains.find(c => c.index === (event.chainIndex || this.solving));
            if (chain) {
              chain.resolved = true;
              if (!chain.disabled) this.resolve(chain, state.turnPlayer === 0);
            }
            this.solving = 0;
            break;
          }
        }
      }
    }
    this.cursor = history.length;
  }

  private resolve(chain: Chain, ownTurn: boolean) {
    if (chain.card === C.droll) this.searchLocked = true;
    if (chain.card === 10045474 && chain.location === SZ && chain.sequence !== undefined && chain.sequence < 5 &&
        !this.handImpermSlots.delete(`${chain.owner}:${chain.sequence}`)) {
      this.impermColumns.add(chain.owner === 0 ? chain.sequence : 4 - chain.sequence);
    }

    if (chain.owner !== 0) {
      if (isDrawTax(chain.card)) this.enemyTaxes.add(chain.card);
      return;
    }
    if (chain.card === C.sp && chain.effect === 0) this.directLock = true;
    if (chain.card === C.punishment) this.extraLockThrough = Math.max(this.extraLockThrough, this.turn + (ownTurn ? 2 : 1));
    if (chain.card === C.nadir || chain.card === C.ecclesia && chain.effect !== 0 || chain.card === C.maximus && chain.effect !== 0)
      this.extraLockThrough = Math.max(this.extraLockThrough, this.turn);
    if (chain.card === C.lode && (chain.effect === 1 || this.lodeSpecialChains.has(chain.index))) this.specialEffectsLock = true;
    if (chain.card === C.dominus && chain.location === HAND) this.dominusLock = true;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly foes: Card[];
  private readonly opponents: Card[];
  private readonly hand: Card[];
  private readonly grave: Card[];
  private readonly foeGrave: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly choices: Choice[];

  constructor(private readonly state: State, private readonly p: Prompt, private readonly memory: Observation,
    private readonly deck: BlackLusterSoldierDeck, private readonly announcements: readonly Card[]) {
    this.cards = state.cards.map(printed);
    this.board = this.zone(MZ);
    this.backrow = this.zone(SZ);
    this.foes = this.zone(MZ, 1);
    this.opponents = [...this.foes, ...this.zone(SZ, 1)];
    this.hand = this.zone(HAND);
    this.grave = this.zone(GY);
    this.foeGrave = this.zone(GY, 1);
    this.library = this.remaining(DECK, deck.main);
    this.extra = this.remaining(EXTRA, deck.extra);
    this.choices = p.choices ?? [];
  }

  private fail(reason: string): never {
    throw new Error(`BLS: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private zone(location: number, controller = 0) {
    return this.cards.filter(c => c.controller === controller && c.location === location);
  }

  private remaining(location: number, ids: readonly number[]) {
    const visible = this.zone(location).filter(c => c.code > 0);
    if (visible.length) return visible;
    const copies = [...ids];
    for (const c of this.cards) {
      if (c.controller !== 0 || c.location === DECK || c.location === EXTRA) continue;
      for (const code of [c.code, ...(c.overlays ?? [])]) {
        const i = copies.indexOf(code);
        if (i !== -1) copies.splice(i, 1);
      }
    }
    const count = this.state.counts?.[0]?.[String(location)];
    if (count === 0) return [];
    return copies.map((code, sequence) => printed({ code, location, sequence, controller: 0 }));
  }

  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private live(code: number) { return [...this.board, ...this.backrow].some(c => c.code === code && face(c) && !disabled(c)); }
  private access(code: number) { return this.held(code) || this.backrow.some(c => c.code === code); }
  private inDeck(code: number) { return this.library.some(c => c.code === code); }
  private used(code: number, index: number, location: number) { return this.memory.used.has(`${code}:${index}:${location}`); }
  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get main() { return this.state.phase === MAIN1 || this.state.phase === MAIN2; }
  private get battlePhase() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get space() { return 5 - this.board.filter(c => c.sequence < 5).length; }
  private get canSearch() { return !this.memory.searchLocked; }
  private get extraLocked() { return this.memory.extraLockThrough > 0 && this.memory.extraLockThrough >= this.state.turn; }
  private get chain() { return this.memory.chains.filter(c => !c.resolved && !c.disabled); }
  private get enemyLink() {
    const top = this.memory.chains.findLast(c => !c.resolved);
    return top?.owner === 1 && !top.disabled ? top : undefined;
  }
  private get context() {
    return { cards: this.cards, chains: this.chain, turnPlayer: this.state.turnPlayer, phase: this.state.phase,
      lp: this.state.lp, enemyUsed: this.memory.enemyUsed, plannedSpecialSummons: this.space > 0 };
  }

  private source(): Source {
    const explicit = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? this.p.card?.description;
    const described = desc !== undefined && desc >= 16 && NAME.has(desc >>> 4) ? desc >>> 4 : 0;
    const intent = this.memory.intent;
    const active = this.memory.chains.find(c => c.index === this.memory.solving);
    const last = this.memory.chains.findLast(c => !c.resolved);
    const pending = intent?.kind === 'attack' ? undefined : intent;
    const code = explicit || described || active?.card || pending?.card.code || last?.card || this.memory.hintSource || 0;
    const description = desc ?? (code === active?.card ? active.description : undefined) ??
      (code === pending?.card.code ? pending.description : undefined) ?? (code === last?.card ? last.description : undefined) ?? 0;
    return { code, description };
  }

  private hint() { return Number(this.p.hint) || this.memory.hint; }

  private removal(c: Card, mode: RemovalMode, targeted = true) {
    if (c.controller !== 1 || targeted && c.targetable === false || mode === 'destroy' && c.destructible === false) return BLOCK;
    if (c.location === MZ && face(c) && !disabled(c) && PROTECTED_CHAOS_DRAGONS.has(c.code) &&
        (targeted || mode === 'destroy')) return BLOCK;
    const context = { ...this.context, mode, targeted };
    return c.location === GY ? publicGraveRemovalValue(c, context) :
      publicFieldRemovalValue(c, this.memory.enemyUsed, context);
  }

  private bestRemoval(mode: RemovalMode, pool = this.opponents, targeted = true) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }

  private threat() {
    const chain = this.enemyLink;
    if (!chain) return 0;
    const assessment = assessPublicEffect(chain, this.context);
    return assessment.origin === 'shared-table' ? assessment.priority : Math.max(assessment.priority, 70);
  }

  private keep(c: Card) {
    if (c.controller === 1) return -this.removal(c, 'send', false);
    if (c.location === MZ) {
      if (isBoss(c) && !disabled(c)) return 135;
      if (c.code === C.lubellion || c.code === C.beryl || c.code === C.ecclesia && this.held(C.fleur)) return 105;
      if (c.code === C.druiswurm || c.code === C.saronir || c.code === C.collapserpent || c.code === C.wyverburster) return 30;
      if (c.code === C.magicalKnight || dragonFive(c)) return this.extra.some(x => GAIA_FUSIONS.has(x.code)) ? 90 : 50;
      if (normalMonster(c) && this.live(C.drill)) return 90;
      return 46 + atk(c) / 140;
    }
    const copies = this.hand.filter(x => x.code === c.code).length;
    if (copies > 1) return 28;
    if (HANDTRAPS.has(c.code) || c.code === C.drill || c.code === C.punishment) return 105;
    if (c.code === C.chaosField || c.code === C.gallopingGaia || c.code === C.spiralFusion) return 115;
    if (c.code === C.magicalKnight || c.code === C.manju || c.code === C.beryl) return 110;
    if (c.code === C.lubellion) return 112;
    if (RITUAL_SPELLS.has(c.code)) return this.ritualTargetAvailable(c.code) ? 135 : 90;
    if (RITUALS.has(c.code)) return this.hand.some(x => RITUAL_SPELLS.has(x.code)) ? 120 : 83;
    if (KNIGHTS.has(c.code)) return this.access(C.synthesis) ? 108 : 55;
    return 64;
  }

  private ownDestructionValue(c: Card) {
    if (c.destructible === false) return 300;
    let value = -this.keep(c);
    if (c.location !== MZ) return value;
    if (c.code === C.soul && this.canSearch && this.library.some(x => KNIGHTS.has(x.code))) value += 58;
    if (c.code === C.collapserpent && this.canSearch && this.inDeck(C.wyverburster) ||
        c.code === C.wyverburster && this.canSearch && this.inDeck(C.collapserpent)) value += 58;
    if (c.code === C.saronir && this.library.some(x => BRANDED.has(x.code) || x.code === C.lubellion)) value += 46;
    if (c.code === C.druiswurm && this.foes.some(x => typed(x, EXTRA_TYPE) || this.memory.specialSummoned.has(slot(x)))) value += 64;
    return value;
  }

  private ritualTargetAvailable(spell: number) {
    return this.hand.some(c => RITUALS.has(c.code)) ||
      spell === C.synthesis && this.grave.some(c => RITUALS.has(c.code));
  }

  private validSynthesisPair(a: Card, b: Card) {
    return a.controller === 0 && b.controller === 0 &&
      (a.location === HAND && b.location === DECK || b.location === HAND && a.location === DECK) &&
      lightDark(a) && lightDark(b) && a.attribute !== b.attribute && level(a) > 0 && level(b) > 0 &&
      level(a) + level(b) === 8;
  }

  private canSynthesize(hand = this.hand) {
    return hand.some(h => this.library.some(d => this.validSynthesisPair(h, d)));
  }

  private gaiaPair(pool: readonly Card[]) {
    return pool.some(c => GAIA.has(c.code)) && pool.some(dragonFive);
  }

  private liveDrill() { return this.board.some(c => face(c) && (normalMonster(c) || PRIMITE.has(c.code) && level(c) >= 5)); }

  private legendarySweep() {
    if (!this.ownTurn || this.state.turn < 2 || this.state.phase >= MAIN2 || this.painTargets.length) return 0;
    const soldier = printed({ code: C.legendarySoldier, controller: 0, location: MZ, sequence: 0, position: ATTACK });
    const targets = this.foes.filter(c => this.safeTarget(soldier, c) &&
      atk(soldier) > (c.position! & 12 ? c.defense ?? 0 : atk(c)));
    if (!targets.length) return 0;
    return Math.max(...targets.map(target => this.opponents.filter(c => !sameCard(c, target)).reduce((sum, c) =>
      sum + Math.max(0, this.removal(c, 'return', false)), 0)));
  }

  private normalPairAvailable() {
    return this.hand.some(h => this.library.some(d => this.validSynthesisPair(h, d) &&
      (normalMonster(h) || normalMonster(d))));
  }

  private ritualValue(code: number) {
    if (code === C.legendarySoldier) return this.legendarySweep() >= 75 && this.normalPairAvailable() ? 455 :
      this.ownTurn && this.state.turn > 1 ? 350 : 329;
    if (code === C.superSoldier) return this.live(C.superSoldier) ? 250 : 370;
    return 285;
  }

  private ritualSpellValue(code: number) {
    const target = this.ritualTargetAvailable(code);
    if (code === C.synthesis) return 270 + Number(target) * 55 + Number(this.canSynthesize()) * 75;
    return 235 + Number(target) * 50 + Number(this.hasRitualTribute()) * 75;
  }

  private ritualReady(code: number) {
    if (!this.ritualTargetAvailable(code)) return false;
    return code === C.synthesis ? this.canSynthesize() : this.hasRitualTribute();
  }

  private hasRitualTribute() {
    const fieldAndHand = [...this.hand, ...this.board, ...this.grave.filter(c => c.code === C.awakenedGaia)];
    const targets = this.hand.filter(c => RITUALS.has(c.code));
    return (targets.length ? targets : [undefined]).some(target => {
      const sums = new Set([0]);
      for (const c of fieldAndHand) {
        if (c === target || !typed(c, MONSTER) || level(c) < 1 || typed(c, XYZ | LINK)) continue;
        for (const total of [...sums]) {
          const next = total + level(c);
          if (next === 8) return true;
          if (next < 8) sums.add(next);
        }
      }
      return false;
    });
  }

  private searchValue(c: Card, src: number) {
    const code = c.code;
    const repeat = this.held(code) ? 130 : 0;
    if (RITUAL_SPELLS.has(code)) return this.ritualSpellValue(code) - repeat;
    if (RITUALS.has(code)) {
      const complete = this.access(C.synthesis) && this.canSynthesize() || this.access(C.ritual);
      return this.ritualValue(code) + Number(complete) * 95 -
        Number(this.ritualTargetAvailable(this.access(C.synthesis) ? C.synthesis : C.ritual)) * 100 - repeat;
    }
    if (KNIGHTS.has(code)) {
      const pair = this.library.some(d => this.validSynthesisPair({ ...c, location: HAND }, d));
      return 215 + Number(pair && !this.canSynthesize()) * 150 + Number(code === C.beginningKnight) * 8 - repeat;
    }
    if (code === C.magicalKnight) return 320 + Number([...this.hand, ...this.grave].some(dragonFive)) * 115 - repeat;
    if (code === C.cursedDragon) return 395 - repeat - Number(this.grave.some(dragonFive)) * 50;
    if (code === C.infernalDragon) return 295 - repeat - Number(this.grave.some(dragonFive)) * 50;
    if (GAIA.has(code)) return 232 + Number(src === C.gallopingGaia && this.access(C.spiralFusion)) * 50 - repeat;
    if (code === C.spiralFusion) return 460 - repeat * 2;
    if (code === C.spear) return 305 + Number(this.board.some(x => GAIA_FUSIONS.has(x.code))) * 70 - repeat * 2;
    if (code === C.gallopingGaia) return 335 + Number(this.hand.some(x => GAIA.has(x.code) || dragonFive(x))) * 90 -
      repeat - Number(this.live(code)) * 125;
    if (code === C.chaosField) return 330 + Number(!this.ritualTargetAvailable(C.synthesis) && this.access(C.synthesis)) * 95 - repeat;
    if (code === C.reborn) return 260 + Number(this.grave.some(x => GAIA_FUSIONS.has(x.code))) * 80 - repeat;
    if (code === C.lubellion) return 380 + Number(this.board.some(x => BYSTIALS.has(x.code))) * 50 - repeat;
    if (BYSTIALS.has(code)) return (code === C.magnamhut ? 367 : code === C.saronir ? 340 : 335) +
      Number(code === C.druiswurm && this.foes.some(face)) * 68 - repeat;
    if (code === C.collapserpent || code === C.wyverburster) {
      const requiredAttribute = code === C.collapserpent ? LIGHT : DARK;
      return 342 + Number(this.grave.some(x => x.attribute === requiredAttribute)) * 48 - repeat;
    }
    if (code === C.envoyBeginning) return 270 + Number(this.grave.some(c => c.attribute === LIGHT) &&
      this.grave.some(c => c.attribute === DARK)) * 95 - repeat;
    if (code === C.regained) return this.access(code) ? 154 : 390;
    if (code === C.brandedBeast) return this.access(code) ? 135 : this.live(C.regained) ? 400 : 350;
    if (code === SUPPORT.lost) return this.access(code) ? 112 : 280;
    if (code === C.beryl) return (this.memory.normalUsed ? 273 : 398) - repeat;
    if (code === C.lode) return (this.access(code) ? 145 : 390) + Number(this.normalSupply().length > 0) * 15;
    if (code === C.drill) return (this.access(code) ? 150 : 390) + Number(this.liveDrill()) * 55 +
      Number(src === C.beryl && this.zone(GY).some(x => x.code === C.drill)) * -75;
    if (code === C.roar) return 239 - repeat;
    if (code === C.ecclesia) return 405 - repeat;
    if (code === C.punishment) return this.access(code) ? 146 : this.extra.some(x => x.code === C.ntss) ? 420 : 346;
    if (code === C.fleur) return 326 + Number(this.hasExtraBody()) * 120 - repeat;
    if (code === C.maximus) return 284 + Number(this.grave.some(x => typed(x, EXTRA_TYPE)) && this.dogmatikaSends() >= 2) * 83 - repeat;
    return 130 - repeat;
  }

  private normalSupply(deckOnly = false) {
    return (deckOnly ? this.library : [...this.library, ...this.grave, ...this.hand]).filter(normalMonster);
  }

  private hasExtraBody() {
    return [...this.board, ...this.foes].some(c => face(c) && (typed(c, EXTRA_TYPE) || this.memory.extraSummoned.has(slot(c))));
  }

  private dogmatikaSends() {
    return new Set(this.extra.filter(c => EXTRA_SENDS.has(c.code)).map(c => c.code)).size;
  }

  private canNormalWithoutTribute(code: number) {
    if (this.space <= 0) return false;
    if (code === C.magicalKnight) return !this.board.length || this.foes.some(x => face(x) && atk(x) >= 2300);
    if (code === C.awakenedGaia) return this.foes.length > this.board.length;
    return code === SUPPORT.swiftGaia;
  }

  private normalScore(c: Card) {
    const guarded = guardNormalSummon(c.code, level(c), this.canNormalWithoutTribute(c.code));
    if (guarded !== undefined || HANDTRAPS.has(c.code)) return BLOCK;
    switch (c.code) {
      case C.magicalKnight:
        if (![...this.hand, ...this.grave].some(dragonFive)) return 165;
        // Summon the Dragon before fusing to collect its search and use one
        // material from the grave. A legal hand Fusion can also establish
        // removal first and leave the Normal Summon for Catapult.
        return this.space >= 2 && this.held(C.spiralFusion) && !this.held(C.catapult) &&
          !this.opponents.some(x => x.location === SZ && !face(x)) ? 504 : 455;
      case C.catapult: return this.library.some(x => GAIA.has(x.code) || dragonFive(x)) ? 385 : 80;
      case C.keeper: return this.inDeck(C.spiralFusion) && !this.access(C.spiralFusion) && this.hand.length >= 2 ? 345 : 137;
      case C.origin: return this.gaiaPair([...this.board, ...this.hand]) ? 298 : 132;
      case C.manju: return this.canSearch ? this.ritualTargetAvailable(C.synthesis) && this.access(C.synthesis) ? 300 : 425 : 95;
      case C.beryl: return this.library.some(x => PRIMITE.has(x.code) && typed(x, SPELL | TRAP)) ? 432 : 132;
      case C.ecclesia: return this.canSearch && !this.hasExtraBody() ? 320 : 115;
      case C.envoy:
        if (this.painTargets.length || this.state.phase === MAIN2 && this.board.some(x => SOLDIERS.has(x.code) || GAIA.has(x.code)))
          return BLOCK;
        return 105;
      case C.soul: return this.held(C.synthesis) && this.noteSoulRitual() || this.inDeck(C.beginningKnight) &&
        this.extra.some(x => x.code === C.almiraj) ? 210 : BLOCK;
      case C.beginningKnight: case C.eveningKnight:
        return this.access(C.synthesis) && this.hand.some(h => sameCard(h, c)) && !this.canSynthesize(this.hand.filter(h =>
          !sameCard(h, c))) ? BLOCK : this.access(C.ritual) || this.board.length > 0 || this.state.turn > 1 ? 138 : BLOCK;
      default: return c.code && atk(c) >= 1400 ? 105 : BLOCK;
    }
  }

  private noteSoulRitual() {
    return this.hand.some(c => SOLDIERS.has(c.code)) && !this.grave.some(c => RITUALS.has(c.code));
  }

  private specialScore(c: Card, requiredLinkMaterial?: Card) {
    if (c.location === EXTRA) {
      if (this.extraLocked || this.memory.fusionOnly && !typed(c, FUSION) ||
          guardTurnOneExtraSummon(c.code, this.state.turn) !== undefined ||
          this.state.turn === 1 && PASSIVE_FIRST_TURN.has(c.code)) return BLOCK;
      if (!this.canLinkWithChaosAngel(c.code, requiredLinkMaterial)) return BLOCK;
      const distinct = new Set(this.board.filter(face).map(x => x.code)).size;
      const goodLink = distinct >= 3 && this.board.some(x => face(x) && !isOwnChaosAngel(x) && isHighLevel(x));
      const loseBoss = this.board.some(x => isBoss(x) && !disabled(x));
      switch (c.code) {
        case C.soldierOfChaos: {
          if (this.board.some(x => this.memory.protectedLinks.has(slot(x)) && !disabled(x))) return BLOCK;
          if (!goodLink) return this.state.turn > 1 && !loseBoss && distinct >= 3 ? 174 : BLOCK;
          const spareBodies = this.board.filter(x => face(x) && (!isBoss(x) || RITUALS.has(x.code) &&
            ![...(this.memory.ritualMaterials.get(slot(x)) ?? [])].some(code => KNIGHTS.has(code))));
          const lowCostTower = this.deck.main.includes(C.beginningOfHeavenAndEarth) &&
            spareBodies.some(isHighLevel) && new Set(spareBodies.map(x => x.code)).size >= 3;
          return lowCostTower ? 394 : loseBoss ? 311 : 389;
        }
        case C.baronne: return 380;
        case C.chaosAngel: return this.board.some(x => x.attribute === LIGHT) || this.bestRemoval('banish') >= 60 ? 345 : 204;
        case C.spheres: return this.board.some(x => x.code === C.lubellion) && this.live(C.regained) ? BLOCK : 320;
        case C.ip: return !loseBoss && this.extra.some(x => x.code === C.sp || x.code === C.avramax) &&
          this.board.filter(x => face(x) && !typed(x, LINK)).length >= 3 ? 265 : BLOCK;
        case C.sp: return this.bestRemoval('banish') >= 55 && this.board.some(x => typed(x, EXTRA_TYPE)) ? 315 : BLOCK;
        case C.avramax: return !loseBoss || this.board.some(x => x.code === C.ip) ? 282 : BLOCK;
        case C.bagooska: return this.board.filter(x => face(x) && (x.position ?? 0) & DEFENSE).some(isBoss) ? BLOCK : 290;
        case C.dweller: return this.foeGrave.length >= 2 ? 325 : 253;
        case C.felgrand: case C.lancelot: return loseBoss ? BLOCK : 260;
        case C.dynaMondo: return this.grave.some(x => RITUALS.has(x.code)) && !loseBoss ? 251 : BLOCK;
        case C.striker: return this.board.some(x => x.code === C.collapserpent || x.code === C.wyverburster) &&
          !this.live(C.striker) ? 278 : BLOCK;
        case C.almiraj: return this.board.some(x => x.code === C.soul) ? 265 : BLOCK;
        case C.spider: return !this.liveDrill() && this.board.some(normalMonster) && (distinct >= 2 ||
          this.held(C.ecclesia) || this.held(C.fleur)) ? 199 : BLOCK;
        case C.secureGardna: return BLOCK;
        case C.phoenix: return this.zone(SZ, 1).length && this.hand.length ? 267 : BLOCK;
        case C.unicorn: return this.bestRemoval('return') >= 62 && this.hand.length ? 288 : BLOCK;
        case C.underworld: {
          const group = goddessMaterials([...this.board, ...this.foes]);
          return group?.some(x => x.controller === 1 && (atk(x) >= 3000 || this.removal(x, 'send', false) >= 90)) &&
            group.every(x => x.controller === 1 || !isBoss(x) || disabled(x)) ? 333 : BLOCK;
        }
        case C.typhon: return this.foes.some(x => atk(x) >= 3000) && !loseBoss ? 320 : BLOCK;
        case C.zeus: return this.state.phase === MAIN2 && this.board.some(x => zeusBase(x) &&
          zeusGain(this.cards, x, y => this.keep(y)) >= 60) ? 385 : BLOCK;
        case C.accesscode: return this.opponents.length > 0 || this.state.lp[1] <= 5300 ? 364 : BLOCK;
        case C.vampire: return !loseBoss && !this.held(C.synthesis) ? 222 : BLOCK;
        case C.selene: return this.extra.some(x => x.code === C.accesscode) && this.grave.some(x => x.race === 2) ? 218 : BLOCK;
        case C.luluwalilith: return 276;
        case C.herald: return 344;
        default: return BLOCK;
      }
    }
    if (this.space <= 0 && c.code !== C.lubellion) return BLOCK;
    if (c.code === C.lubellion) return this.library.some(x => BRANDED.has(x.code)) &&
      !this.used(C.lubellion, 1, MZ) ? 384 : 235;
    if (c.code === C.envoyBeginning) return 351;
    if (c.code === C.envoyTwilight) {
      const oppHasHand = this.state.counts?.[1]?.[String(HAND)] !== 0;
      const hasLight = this.grave.some(x => x.attribute === LIGHT);
      const hasDark = this.grave.some(x => x.attribute === DARK);
      if (this.bestRemoval('banish', this.foes) > 0 && (hasLight || !hasDark)) return 295;
      if (oppHasHand && (hasDark || this.state.turn === 1)) return 268;
      return this.foes.length || this.state.turn === 1 ? 268 : BLOCK;
    }
    if (c.code === C.collapserpent || c.code === C.wyverburster) return 316;
    return BLOCK;
  }

  private bystialTarget(c: Card) {
    if (c.location !== GY || !lightDark(c)) return BLOCK;
    if (c.controller === 1) {
      const e = this.chain.findLast(chain => chain.owner === 1);
      const usesGrave = e && (publicEffectMovesFromGrave(e) || e.card === C.regained && e.effect === 1 ||
        e.card === C.reborn);
      const usedByChain = usesGrave && e && (e.card === c.code && e.location === GY && e.sequence === c.sequence ||
        e.targets?.some(t => slot(t) === slot(c)) || !e.targets?.length && e.location !== GY && this.foeGrave.length === 1);
      return 165 + this.removal(c, 'banish') + Number(!!usedByChain) * 230;
    }
    const ritualSpell = c.code === C.beginningKnight && !this.access(C.synthesis) && this.inDeck(C.synthesis);
    const ritualBody = c.code === C.eveningKnight && !this.ritualTargetAvailable(C.synthesis);
    if (this.canSearch && (ritualSpell || ritualBody)) return 310;
    if (KNIGHTS.has(c.code) && this.canSearch) return 245;
    if (c.code === C.lubellion || RITUALS.has(c.code) && this.access(C.synthesis) || c.code === C.origin && this.live(C.magicalGaia))
      return 20;
    return 125 - Number(BYSTIALS.has(c.code) && this.live(C.regained)) * 65;
  }

  private wipeWorth(source: Card, monstersOnly: boolean) {
    const mode = source.code === C.zeus ? 'send' : source.code === C.nibiru ? 'tribute' : 'destroy';
    const enemies = monstersOnly ? this.foes : this.opponents;
    const ownProtectedSoldier = (c: Card) => c.controller === 0 && c.code === C.soldierOfChaos &&
      this.memory.protectedLinks.has(slot(c));
    const affected = (c: Card) => mode === 'destroy' ? c.destructible !== false || ownProtectedSoldier(c) :
      mode !== 'tribute' || face(c);
    const gain = enemies.filter(affected).reduce((sum, c) => sum + Math.max(0,
      this.removal(c, mode === 'tribute' ? 'send' : mode, false)), 0);
    const loss = [...this.board, ...(monstersOnly ? [] : this.backrow)].filter(c => !sameCard(c, source) && affected(c))
      .reduce((sum, c) => sum + (mode === 'destroy' && !ownProtectedSoldier(c) ? -this.ownDestructionValue(c) :
        c.location === MZ ? this.keep(c) : 53), 0);
    return gain > 0 && gain >= 42 + loss;
  }

  private taxCost(loc: number) {
    const taxes = this.memory.enemyTaxes;
    return Number(taxes.has(C.maxx)) + Number((loc === DECK || loc === EXTRA) && taxes.has(DRAW_HAND_TRAPS.fuwalos)) +
      Number(loc === HAND && taxes.has(DRAW_HAND_TRAPS.purulia)) +
      Number((loc === GY || loc === BANISHED) && taxes.has(DRAW_HAND_TRAPS.nyalus));
  }

  private taxedSummon(score: number, ...sources: number[]) {
    if (!this.ownTurn || score <= 0 || !sources.length) return score;
    const draws = Math.min(...sources.map(loc => this.taxCost(loc)));
    if (!draws) return score;
    if (this.live(C.regained) && this.backrow.some(c => c.code === C.brandedBeast && !disabled(c)) &&
      this.board.some(c => face(c) && BYSTIALS.has(c.code))) return BLOCK;
    return score - draws * 95;
  }

  private activate(c: Card, description: number, forced = false, chainPrompt = false): number {
    const score = this.rawActivation(c, description, forced, chainPrompt);
    if (score <= 0 || forced || !this.ownTurn || !this.memory.enemyTaxes.size) return score;
    const i = effect(c.code, description);
    if (BYSTIALS.has(c.code) && c.location === HAND) {
      if ([...this.grave, ...this.foeGrave].some(x => this.bystialTarget(x) >= 360)) return score;
      return this.taxedSummon(score, HAND);
    }
    switch (c.code) {
      case C.regained: return i === 1 ? this.taxedSummon(score, GY) : score;
      case C.spheres: return c.location === GY ? this.taxedSummon(score, DECK, ...this.hand.filter(x => x.race === DRAGON).map(() => HAND)) : score;
      case C.ecclesia: case C.fleur: case C.maximus: return c.location === HAND ? this.taxedSummon(score, HAND) : score;
      case C.lode: return c.location === SZ && face(c) ? this.taxedSummon(score, ...this.normalSupply().map(x => x.location)) : score;
      case C.spiralFusion: case C.infernalDragon: return i === 0 && c.code === C.infernalDragon ? score : this.taxedSummon(score, EXTRA);
      case C.synthesis: case C.ritual: return this.taxedSummon(score, ...this.hand.filter(x => RITUALS.has(x.code)).map(() => HAND),
        ...this.grave.filter(x => c.code === C.synthesis && RITUALS.has(x.code)).map(() => GY));
      default: return score;
    }
  }

  private rawActivation(c: Card, description: number, forced = false, chainPrompt = false): number {
    const code = c.code, i = effect(code, description), enemy = this.enemyLink, threat = this.threat();
    const inherited = description >>> 4;
    if (c.controller !== 0 || disabled(c) && field(c)) return BLOCK;
    if (this.memory.dominusLock && ((c.attribute ?? 0) & (DARK | WATER | FIRE)) !== 0 && typed(c, MONSTER)) return BLOCK;
    if (forced) return 1000;
    if (c.location === SZ && c.sequence < 5 && this.memory.impermColumns.has(c.sequence)) return BLOCK;
    if (c.location === HAND && typed(c, SPELL) && !typed(c, 0x80000) && this.memory.impermColumns.size > 0 &&
      ![0, 1, 2, 3, 4].some(seq => !this.memory.impermColumns.has(seq) && !this.backrow.some(b => b.sequence === seq))) {
      return BLOCK;
    }
    if (this.memory.specialEffectsLock && c.location === MZ &&
      (this.memory.specialSummoned.has(slot(c)) || typed(c, EXTRA_TYPE))) return BLOCK;
    const guard = guardGenericEffectYn(code, description, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.opponents.length > 0, foeGyLength: this.foeGrave.length,
    });
    if (guard === false && !(code === C.sp && i === 1)) return BLOCK;
    const monsterRemoval = this.bestRemoval('banish', this.foes);
    const destroy = this.bestRemoval('destroy');
    const foeMonsterLink = enemy && (enemy.location !== SZ || this.cards.some(x => x.code === enemy.card && typed(x, MONSTER)));
    const fromHand = c.location === HAND;
    const trigger = c.location === GY || c.location === BANISHED;
    const phase = this.state.phase;
    if (HANDTRAPS.has(code) && (!guardHandTrapPhase(code, this.ownTurn, phase, phase === END) &&
        !(this.ownTurn && enemy && (code === C.ash || code === C.dominus)) ||
        phase === END && code !== C.ash && code !== C.dominus)) return BLOCK;
    if (RITUALS.has(code) && KNIGHTS.has(inherited)) {
      if (inherited === C.beginningKnight && (description & 15) === 1) return this.battlePhase ? 540 : BLOCK;
      if (inherited === C.eveningKnight && (description & 15) === 1)
        return this.state.counts?.[1]?.[String(HAND)] === 0 ? BLOCK : 444;
      return monsterRemoval > 0 ? 451 : BLOCK;
    }
    if (RITUALS.has(code) && c.location === MZ && i === -1 && this.battlePhase && this.ownTurn) return 530;
    if (BYSTIALS.has(code)) {
      if (fromHand) {
        const best = Math.max(0, ...[...this.grave, ...this.foeGrave].map(x => this.bystialTarget(x)));
        if (!this.space || best <= 0) return BLOCK;
        if (this.ownTurn) return this.main && (!chainPrompt || best >= 360) ? 250 + best / 4 : BLOCK;
        if (!this.foes.length || phase === END && best < 360 && code !== C.magnamhut && !this.live(C.regained)) return BLOCK;
        return best >= 360 ? 498 : best >= 235 && (this.main || phase === END) ? 282 : BLOCK;
      }
      if (code === C.druiswurm) return this.bestRemoval('send', this.foes) > 0 ? 442 : BLOCK;
      if (code === C.baldrake) return monsterRemoval > 0 && this.board.some(x => x.code !== code && face(x) &&
        lightDark(x) && !isBoss(x)) ? 440 : BLOCK;
      if (code === C.saronir) return this.library.some(x => BRANDED.has(x.code) || BYSTIALS.has(x.code) || x.code === C.lubellion) ? 415 : BLOCK;
      return this.canSearch && [...this.library, ...this.grave].some(x => x.race === DRAGON && x.code !== code) ? 435 : BLOCK;
    }
    switch (code) {
      case C.chaosField:
        if (!this.canSearch || !this.ownTurn) return BLOCK;
        if (fromHand || !face(c)) return this.library.some(x => RITUALS.has(x.code) || GAIA.has(x.code)) ? 510 : BLOCK;
        if ((c.counters?.[1] ?? c.counters?.[0] ?? 3) < 3) return BLOCK;
        if (!this.library.some(x => RITUAL_SPELLS.has(x.code))) return BLOCK;
        if (!this.held(C.synthesis)) return 501;
        return this.deck.main.includes(C.beginningOfHeavenAndEarth) && !this.ritualReady(C.synthesis) &&
          !this.access(C.ritual) && this.inDeck(C.ritual) && this.ritualReady(C.ritual) ? 501 : BLOCK;
      case C.terraforming:
        return this.canSearch && this.library.some(x => (x.code === C.chaosField || x.code === C.gallopingGaia) && !this.access(x.code)) ? 507 : BLOCK;
      case C.rota: return this.canSearch && this.library.some(x => KNIGHTS.has(x.code) || x.code === C.origin || x.code === C.envoy) ? 453 : BLOCK;
      case C.manju: return this.canSearch && this.library.some(x => RITUALS.has(x.code) || RITUAL_SPELLS.has(x.code)) ? 475 : BLOCK;
      case C.synthesis: return this.space && this.ritualTargetAvailable(code) && this.canSynthesize() && !this.live(C.herald) ? 480 : BLOCK;
      case C.ritual:
        return trigger ? this.hand.some(x => RITUALS.has(x.code)) && this.grave.some(x => x.attribute === LIGHT) &&
          this.grave.some(x => x.attribute === DARK) ? 306 : BLOCK :
          this.access(C.synthesis) && this.canSynthesize() && this.ritualTargetAvailable(C.synthesis) ? 290 : 421;
      case C.legendarySoldier:
        if (fromHand) {
          if (!this.ownTurn || phase !== DRAW || !this.canSearch) return BLOCK;
          const heldSpells = this.hand.filter(x => RITUAL_SPELLS.has(x.code));
          if (heldSpells.length && (!this.deck.main.includes(C.beginningOfHeavenAndEarth) ||
              heldSpells.some(x => this.ritualReady(x.code)))) return BLOCK;
          return this.library.some(x => RITUAL_SPELLS.has(x.code) && !this.held(x.code) &&
            (!heldSpells.length || this.ritualReady(x.code))) ? 505 : BLOCK;
        }
        return i === 1 && this.bestRemoval('return', this.opponents, false) > 0 ? 530 : BLOCK;
      case C.superSoldier:
        if (trigger) return this.space && [...this.library, ...this.hand, ...this.grave].some(x => GAIA.has(x.code)) ? 455 : BLOCK;
        return this.battlePhase ? 530 : BLOCK;
      case C.bls: return BLOCK;
      case C.beginningKnight: case C.eveningKnight:
        return trigger && this.canSearch && this.library.some(x => code === C.beginningKnight ?
          RITUAL_SPELLS.has(x.code) : RITUALS.has(x.code)) ? 490 : BLOCK;
      case C.envoyBeginning:
        if (i === 2 || i === -1 && this.battlePhase) return this.battlePhase ? 525 : BLOCK;
        if (fromHand) return BLOCK;
        return this.memory.attacked.has(slot(c)) || !monsterRemoval || this.wantsEnvoyAttacks(c) ? BLOCK : 397 + monsterRemoval / 12;
      case C.envoyTwilight: {
        if (this.memory.attacked.size || this.battlePhase) return BLOCK;
        const paidAttr = this.memory.twilightAttrs.get(slot(c)) || this.memory.pendingTwilightAttr;
        const oppHasHand = this.state.counts?.[1]?.[String(HAND)] !== 0;
        const canBattle = this.ownTurn && this.state.turn > 1 && this.state.phase === MAIN1;
        if (canBattle && this.gaiaBattleDamage() >= this.state.lp[1]) return BLOCK;
        const hasSafeBattle = canBattle && this.board.some(a => this.safeAttack(a));
        const clearsThreat = monsterRemoval >= 70 || this.foes.some(f => face(f) && !this.board.some(a => this.safeTarget(a, f)));
        if (paidAttr === LIGHT) return monsterRemoval > 0 && (!hasSafeBattle || clearsThreat) ? 406 + monsterRemoval / 10 : BLOCK;
        if (paidAttr === DARK) return oppHasHand && (!hasSafeBattle || this.state.turn === 1 || this.state.phase === MAIN2) ? 432 : BLOCK;
        if (monsterRemoval > 0 && (!hasSafeBattle || clearsThreat)) return 406 + monsterRemoval / 10;
        return oppHasHand && (!hasSafeBattle || this.state.turn === 1 || this.state.phase === MAIN2) ? 432 : BLOCK;
      }
      case C.soldierOfChaos: return this.battlePhase && i <= 0 ? 533 : BLOCK;
      case C.soul:
        if (trigger) return this.canSearch && this.library.some(x => KNIGHTS.has(x.code)) ? 458 : BLOCK;
        return this.hand.some(x => SOLDIERS.has(x.code)) &&
          (this.access(C.synthesis) && this.noteSoulRitual() || this.state.turn > 1 && this.foes.some(x => atk(x) < 3000)) ? 392 : BLOCK;
      case C.tradeIn: {
        const cost = this.hand.filter(x => level(x) === 8);
        return cost.some(x => this.keep(x) <= 90 || RITUALS.has(x.code) && this.access(C.synthesis)) ? 343 : BLOCK;
      }
      case C.chaosSpace:
        if (trigger) return 277;
        return this.canSearch && this.hand.some(x => lightDark(x) && this.discard(x, code) >= 115) ? 365 : BLOCK;
      case C.reversal:
        return this.canSearch && this.hand.some(x => KNIGHTS.has(x.code)) && this.library.some(x => KNIGHTS.has(x.code)) &&
          !this.canSynthesize() ? 245 : BLOCK;
      case C.shield:
        if (trigger) return this.backrow.length < 5 && this.board.some(x => SOLDIERS.has(x.code)) ? 262 : BLOCK;
        return threat >= 48 && this.board.some(x => SOLDIERS.has(x.code)) ? 500 : BLOCK;
      case C.reincarnation:
        return this.board.some(x => RITUALS.has(x.code)) && this.grave.some(x => RITUALS.has(x.code)) &&
          (this.enemyLink?.targets.some(t => this.board.some(x => RITUALS.has(x.code) && slot(x) === slot(t))) ||
            this.board.some(x => x.code === C.bls || disabled(x))) ? 412 : BLOCK;
      case C.beginningOfHeavenAndEarth: return this.library.filter(x => KNIGHTS.has(x.code) || SOLDIERS.has(x.code) ||
        GAIA.has(x.code)).length >= 3 && (phase === END || !this.ownTurn && this.main && !enemy) ? 222 : BLOCK;
      case C.sacredSoldier: return i === 1 ? 358 : this.bestRemoval('banish') > 0 ? 467 : BLOCK;
      case C.awakenedGaia: return this.space ? 424 : BLOCK;
      case C.envoy: return trigger ? phase === END && this.grave.some(x => x.attribute === LIGHT) &&
        this.grave.some(x => x.attribute === DARK) ? 241 : BLOCK : this.envoyBoost() ? 488 : BLOCK;
      case C.gallopingGaia:
        if (fromHand || !face(c)) return 505;
        if (!this.canSearch) return BLOCK;
        if (i === 0) return this.hand.some(x => GAIA.has(x.code)) && this.library.some(dragonFive) &&
          (!this.hand.some(dragonFive) || !this.access(C.spiralFusion) && !this.hand.some(x => x.code === C.cursedDragon)) ? 495 : BLOCK;
        if (i === 1) return this.hand.some(dragonFive) && this.library.some(x => GAIA.has(x.code) && !this.held(x.code)) &&
          !this.held(C.magicalKnight) && !this.live(C.magicalKnight) ? 496 : BLOCK;
        return BLOCK;
      case C.magicalKnight: return this.space && [...this.hand, ...this.grave].some(dragonFive) ? 515 : BLOCK;
      case C.gaiaLord: return fromHand ? this.hand.some(dragonFive) && !this.memory.normalUsed && this.held(C.magicalKnight) ? BLOCK : 310 :
        this.battlePhase ? 456 : BLOCK;
      case SUPPORT.swiftGaia: return trigger && this.canSearch && this.library.some(x => SOLDIERS.has(x.code)) ? 409 : BLOCK;
      case C.origin:
        if (fromHand) return this.space && this.hand.some(x => level(x) >= 5 && this.discard(x, code) > 100) &&
          (this.live(C.magicalKnight) || !this.held(C.magicalKnight) || this.memory.normalUsed || this.foes.some(x => atk(x) >= 2300)) ? 344 : BLOCK;
        return this.battlePhase && [...this.board, ...this.foes].some(x => this.originReset(x) > 0) ? 465 : BLOCK;
      case C.cursedDragon:
        return trigger ? this.board.some(x => GAIA_FUSIONS.has(x.code)) && this.foes.some(x => face(x) && !disabled(x)) ? 465 : BLOCK :
          this.canSearch && this.library.some(x => [C.spiralFusion, C.spear, C.gallopingGaia, C.reborn, C.bombardment].some(id => id === x.code)) ? 520 : BLOCK;
      case C.infernalDragon:
        if (i === 0 || i === -1 && description === 221) return this.zone(SZ, 1).some(x => x.sequence === 5 && this.removal(x, 'destroy') > 0) ? 448 : BLOCK;
        return !this.extraLocked && this.gaiaPair(this.board) && !this.access(C.spiralFusion) ? 427 : BLOCK;
      case C.spiralFusion: return !this.extraLocked && this.gaiaPair([...this.board, ...this.hand]) &&
        this.extra.some(x => GAIA_FUSIONS.has(x.code) || x.code === C.curseFusion) ? 492 : BLOCK;
      case C.greaterPoly: return !this.extraLocked && (trigger ? this.space >= 2 && this.grave.some(x => GAIA.has(x.code)) :
        this.state.lp[0] > 2000 && this.gaiaPair(this.board) && !this.access(C.spiralFusion)) ? 408 : BLOCK;
      case C.keeper:
        if (i === 1) return !this.extraLocked && this.grave.some(x => GAIA.has(x.code) || dragonFive(x)) && this.space ? 322 : BLOCK;
        return this.canSearch && !this.access(C.spiralFusion) && this.inDeck(C.spiralFusion) &&
          this.hand.some(x => this.discard(x, code) >= 100) ? 477 : BLOCK;
      case C.catapult:
        if (this.library.some(x => x.code === C.magicalKnight) && [...this.hand, ...this.grave].some(dragonFive) ||
            this.board.some(x => GAIA.has(x.code) || dragonFive(x)) || this.held(C.spiralFusion)) return 473;
        return this.canSearch && this.inDeck(C.cursedDragon) && this.inDeck(C.spiralFusion) && !this.held(C.magicalKnight) ? 314 : BLOCK;
      case C.magicalGaia:
        if (i === 1 || i === -1 && this.battlePhase) return this.battlePhase ? 551 : BLOCK;
        if (!this.main || atk(c) < 2600 || destroy <= 0) return BLOCK;
        if (this.ownTurn && phase === MAIN1 && this.gaiaBattleDamage() >= this.state.lp[1]) return BLOCK;
        if (this.ownTurn && phase === MAIN1 && this.state.turn > 1 && atk(c) >= (c.baseAttack ?? 2600) + 2600 &&
            this.live(C.gallopingGaia) && this.foes.length > 0 && this.foes.every(x => this.safeTarget(c, x)) &&
            this.bestRemoval('destroy', this.zone(SZ, 1).filter(face)) < 72) return BLOCK;
        if (this.ownTurn) return phase === MAIN2 || this.foes.some(x => face(x) && !this.safeTarget(c, x)) ||
          this.opponents.some(x => this.removal(x, 'destroy') >= 72) && this.damage(c) < this.state.lp[1] ? 421 : BLOCK;
        return enemy || this.foes.some(x => atk(x) >= 2500) || destroy >= 70 ? 432 : BLOCK;
      case SUPPORT.skyGaia:
        return i === 1 ? this.battlePhase && this.foes.some(x => this.skyFlipsForValue(c, x)) ? 476 : BLOCK :
          this.canSearch && this.inDeck(C.spear) && !this.access(C.spear) ? 492 : BLOCK;
      case C.curseFusion: return this.grave.some(x => x.code === C.spiralFusion || x.code === C.reborn || x.code === C.spear) ? 428 : BLOCK;
      case C.spear: return fromHand || !face(c) ? this.board.some(x => GAIA_FUSIONS.has(x.code)) ? 353 : BLOCK : 465;
      case C.bombardment: return this.battlePhase && this.bestRemoval('destroy') > 0 ? 408 : BLOCK;
      case C.reborn: return this.space && this.grave.some(x => GAIA_FUSIONS.has(x.code) || x.code === C.cursedDragon) ? 410 : BLOCK;
      case C.foolish: return this.library.some(x => x.code === C.cursedDragon || x.code === C.origin || x.code === C.soul) ? 377 : BLOCK;
      case C.lubellion:
        return fromHand ? this.canSearch && this.library.some(x => BYSTIALS.has(x.code)) ? 480 : BLOCK :
          this.library.some(x => BRANDED.has(x.code) && !this.access(x.code)) ? 478 : BLOCK;
      case C.regained:
        return fromHand || !face(c) ? 399 : i === 1 ? this.space && this.grave.some(x => BYSTIALS.has(x.code)) ? 473 : BLOCK :
          [...this.zone(BANISHED), ...this.zone(BANISHED, 1)].some(lightDark) ? 451 : BLOCK;
      case C.brandedBeast:
        if (i === 1) return this.grave.some(x => BRANDED.has(x.code) && !this.live(x.code)) ? 469 : BLOCK;
        if (i < 0 && !face(c)) return this.board.some(x => BYSTIALS.has(x.code) || x.code === C.lubellion) ? 273 : BLOCK;
        return this.main && destroy > 0 && this.board.some(x => x.race === DRAGON && face(x) &&
          (x.code !== C.lubellion || this.grave.some(g => BYSTIALS.has(g.code)))) && (enemy || destroy >= 65) ? 443 : BLOCK;
      case SUPPORT.lost: return fromHand || !face(c) || this.canSearch ? 275 : BLOCK;
      case C.collapserpent: return this.canSearch && this.inDeck(C.wyverburster) ? 475 : BLOCK;
      case C.wyverburster: return this.canSearch && this.inDeck(C.collapserpent) ? 475 : BLOCK;
      case C.eclipse: {
        const benefit = this.foes.filter(x => face(x) && !typed(x, LINK)).reduce((sum, x) => sum +
          Math.max(0, this.removal(x, 'send', false) - 25) +
          Number(enemy?.card === x.code && enemy.location === MZ) * 35, 0);
        const loss = this.board.filter(x => face(x) && !typed(x, LINK)).reduce((sum, x) => sum + this.keep(x), 0);
        return (this.main || this.battlePhase) && benefit >= 40 + loss ? 425 : BLOCK;
      }
      case C.lode:
        if (fromHand || !face(c)) return this.canSearch && this.library.some(x => x.code !== code && PRIMITE.has(x.code)) ? 506 : BLOCK;
        if (!this.space || !this.normalSupply().length || this.liveDrill() ||
          !(this.access(C.drill) || this.held(C.synthesis) || !this.board.length || this.access(C.ritual))) return BLOCK;
        const ntssFirst = this.live(C.ntss) && this.hand.some(x => level(x) === 4 && !HANDTRAPS.has(x.code)) &&
          !this.used(C.ntss, 0, MZ);
        const dragonFirst = this.live(C.lubellion) && !this.live(C.regained) && !this.live(C.brandedBeast) &&
          this.library.some(x => BRANDED.has(x.code) && !this.access(x.code));
        return this.ownTurn && (ntssFirst || dragonFirst) ? 280 : 343;
      case C.beryl:
        if (c.location === GY) return !this.held(code) ? 392 : BLOCK;
        if (i === 1) return this.library.some(normalMonster) && (!this.extraLocked || this.access(C.synthesis)) ? 253 : BLOCK;
        return this.backrow.length < 5 && this.library.some(x => PRIMITE.has(x.code) && typed(x, SPELL | TRAP)) ? 507 : BLOCK;
      case C.drill:
        if (trigger) return this.ownTurn && this.main && this.backrow.length < 5 && this.board.some(x => PRIMITE.has(x.code)) ? 393 : BLOCK;
        return this.bestRemoval('banish', this.opponents.filter(face)) > 0 &&
          (this.liveDrill() || this.hand.some(x => x.code !== code && (PRIMITE.has(x.code) || normalMonster(x)))) &&
          (enemy || this.ownTurn && this.main && this.bestRemoval('banish', this.opponents.filter(face)) >= 55 ||
            !this.ownTurn && phase === END) ? 480 : BLOCK;
      case C.roar:
        if (trigger) return this.foes.some(x => face(x) && this.board.concat(this.grave).some(n => normalMonster(n) &&
          atk(n) > atk(x))) ? 424 : BLOCK;
        return !this.board.length && this.normalSupply(true).length && this.state.lp[0] >= 4000 &&
          (this.access(C.drill) || this.access(C.ritual) || !this.ownTurn && this.battlePhase) ? 310 : BLOCK;
      case C.ecclesia:
        if (fromHand) return this.space && this.hasExtraBody() && (this.ownTurn || this.main) ? 362 : BLOCK;
        return this.canSearch && this.library.some(x => DOGMATIKA.has(x.code) && x.code !== code) ? 457 : BLOCK;
      case C.fleur: return fromHand ? this.space && this.hasExtraBody() &&
        (this.ownTurn || this.board.some(x => x.code === C.ecclesia || x.code === C.maximus) &&
          this.foes.some(x => face(x) && !disabled(x)) && (enemy || phase === MAIN2)) ? 426 : BLOCK : this.battlePhase ? 510 : BLOCK;
      case C.maximus:
        if (fromHand) return this.space && this.grave.some(x => typed(x, EXTRA_TYPE)) ? 339 : BLOCK;
        return this.dogmatikaSends() >= 2 ? 284 : BLOCK;
      case C.nadir: return this.canSearch && this.extra.length && this.library.some(x => DOGMATIKA.has(x.code) && typed(x, MONSTER)) ? 292 : BLOCK;
      case C.punishment: {
        const targets = this.foes.filter(x => face(x) && this.extra.some(y => atk(y) >= atk(x)));
        const value = Math.max(0, ...targets.map(x => this.removal(x, 'destroy') +
          Number(enemy?.card === x.code && enemy.location === MZ && enemy.sequence === x.sequence) * 40));
        const liveLinks = this.extra.some(x => [C.soldierOfChaos, C.sp, C.ip, C.chaosAngel].some(code => code === x.code));
        const lockCost = liveLinks && !this.extraLocked ? this.board.filter(c => face(c) && !isBoss(c)).length >= 2 ? 98 : 71 : 38;
        const ntss = targets.some(x => this.extra.some(y => y.code === C.ntss && atk(y) >= atk(x))) &&
          this.opponents.length > 1 ? 35 : 0;
        return value > 0 && value + ntss >= lockCost ? 405 + value / 2 : BLOCK;
      }
      case C.herald: return trigger ? this.canSearch && this.library.some(x => RITUALS.has(x.code) || RITUAL_SPELLS.has(x.code)) ? 479 : BLOCK :
        threat >= 60 ? 535 : BLOCK;
      case C.ntss: return trigger ? destroy > 0 ? 488 : BLOCK : this.hand.some(x => level(x) === 4 && !HANDTRAPS.has(x.code)) ? 316 : BLOCK;
      case C.garura: return trigger ? 491 : BLOCK;
      case C.titaniklad: return this.library.some(x => DOGMATIKA.has(x.code) && typed(x, MONSTER)) ? 482 : BLOCK;
      case C.granguignol: return trigger && this.library.some(x => DOGMATIKA.has(x.code) && typed(x, MONSTER)) ? 461 : BLOCK;
      case C.luluwalilith: return trigger ? this.inDeck(C.ecclesia) || this.held(C.ecclesia) ? 475 : BLOCK : 465;
      case C.ash: case C.dominus:
        return threat >= 55 && (code !== C.dominus || !fromHand || this.dominusWorth(threat)) ? 430 + threat / 3 : BLOCK;
      case C.maxx: {
        if (this.ownTurn || phase > MAIN1) return BLOCK;
        if (enemy) return publicEffectSpecialSummons(enemy) ? 403 : BLOCK;
        if (phase < MAIN1) return 403;
        const reliableSignal = this.foes.length >= 2 || this.foes.some(f => face(f) && (typed(f, 0x1000) || typed(f, EXTRA_TYPE)));
        return reliableSignal ? 403 : BLOCK;
      }
      case C.fuwalos: return !this.ownTurn && phase <= MAIN1 && !this.board.length && !this.backrow.length ? 411 : BLOCK;
      case C.droll: return !this.ownTurn && !this.battlePhase && phase !== END && !this.memory.searchLocked ? 452 : BLOCK;
      case C.nibiru: return this.main && this.wipeWorth(c, true) ? 482 : BLOCK;
      case C.talents: return this.ownTurn && this.main ? 392 : BLOCK;
      case C.torrential: return this.wipeWorth(c, true) ? 465 : BLOCK;
      case C.heavyStormDuster: return this.bestRemoval('destroy', this.zone(SZ, 1)) > 0 &&
        (!this.ownTurn || phase === MAIN2 || this.zone(SZ, 1).length >= 2) ? 414 : BLOCK;
      case C.sp:
        if (i === 1) {
          const allies = this.board.filter(x => face(x) && publicMonsterTargetable(x, this.context));
          return threat >= 65 && allies.length > 0 && (this.foes.some(x => face(x) && this.removal(x, 'banish') >= 45) ||
            allies.length >= 2 && enemy?.targets.some(t => allies.some(x => isBoss(x) && slot(x) === slot(t)))) ? 445 : BLOCK;
        }
        if (i !== 0) return BLOCK;
        if (this.ownTurn && this.state.turn > 1 && phase < MAIN2 &&
          (this.gaiaBattleDamage() >= this.state.lp[1] || !this.foes.length &&
            !this.zone(SZ, 1).some(x => this.removal(x, 'banish') >= 85) &&
            this.board.some(x => ((x.position ?? ATTACK) & ATTACK) && atk(x) > 0))) return BLOCK;
        return this.bestRemoval('banish', [...this.opponents, ...this.foeGrave]) > 0 ? 467 : BLOCK;
      case C.ip: return !this.ownTurn && this.main && !this.extraLocked && this.board.length >= 2 &&
        (this.extra.some(x => x.code === C.sp && this.canLinkWithChaosAngel(x.code, c)) && this.opponents.length > 0 ||
          this.extra.some(x => x.code === C.avramax && this.canLinkWithChaosAngel(x.code, c)) &&
          this.board.filter(x => typed(x, EXTRA_TYPE)).length >= 2) ? 357 : BLOCK;
      case C.spheres:
        if (c.location === GY) return this.space && [...this.hand, ...this.library].some(x => x.race === DRAGON) ? 454 : BLOCK;
        return c.location === MZ && i !== 1 && this.bestRemoval('return', this.opponents.filter(face), false) > 0 &&
          (threat >= 62 || !this.ownTurn && this.main && this.foes.some(x => atk(x) >= 2500)) ? 453 : BLOCK;
      case C.striker: return i === 1 && this.grave.some(x => x.code === C.collapserpent || x.code === C.wyverburster) ? 379 : BLOCK;
      case C.phoenix: return this.bestRemoval('destroy', this.zone(SZ, 1)) > 0 && this.hand.length ? 447 : BLOCK;
      case C.unicorn: return this.bestRemoval('return') > 0 && this.hand.length ? 447 : BLOCK;
      case C.underworld: return threat >= 50 && enemy && publicEffectMovesFromGrave(enemy) ||
        this.foes.some(x => face(x) && !disabled(x)) && this.ownTurn ? 472 : BLOCK;
      case C.baronne: return i === 1 ? threat >= 60 ? 525 : BLOCK : i === 2 ?
        this.grave.some(x => x.code === C.magicalGaia || x.code === C.lubellion) && this.board.length < 2 ? 313 : BLOCK : destroy > 0 ? 452 : BLOCK;
      case C.felgrand: return foeMonsterLink && this.foes.some(x => x.code === enemy.card && face(x)) ? 479 : BLOCK;
      case C.chaosAngel: return this.bestRemoval('banish') > 0 ? 488 : BLOCK;
      case C.dweller: return !this.ownTurn && (phase <= MAIN1 && (this.foeGrave.length > 0 || !!enemy)) ? 421 : BLOCK;
      case C.zeus: return zeusReload(description) ? 410 : zeusWipe(c, this.chain, this.wipeWorth(c, false)) ? 487 : BLOCK;
      case C.typhon: return this.bestRemoval('return', this.foes, false) > 0 ? 433 : BLOCK;
      // Accesscode restricts each paid Attribute, not the number of activations.
      case C.accesscode: return i === 0 || this.bestRemoval('destroy', this.opponents, false) > 0 &&
        [...this.grave, ...this.board].some(x => typed(x, LINK) && slot(x) !== slot(c)) ? 473 : BLOCK;
      case C.avramax: return this.battlePhase || trigger && this.bestRemoval('return', this.opponents, false) > 0 ? 468 : BLOCK;
      case C.lancelot: return this.battlePhase && destroy > 0 ? 443 : BLOCK;
      case C.vampire: return this.ownTurn && this.space && (this.board.length < 3 || this.access(C.synthesis)) ? 338 : BLOCK;
      case C.dynaMondo: return this.grave.some(x => RITUALS.has(x.code)) &&
        (i === 1 ? !this.ownTurn : this.bestRemoval('return') > 0) ? 436 : BLOCK;
      case C.omega: return this.ownTurn && this.state.counts?.[1]?.[String(HAND)] !== 0 ? 297 : BLOCK;
      case C.almiraj: return trigger ? this.space > 0 ? 266 : BLOCK : enemy?.targets.some(t =>
        this.board.some(x => isBoss(x) && slot(x) === slot(t))) ? 385 : BLOCK;
      case C.selene: return this.grave.some(x => x.race === 2) && this.space ? 328 : BLOCK;
      default: return BLOCK;
    }
  }

  private dominusWorth(threat: number) {
    const restrictedEngine = [...this.hand, ...this.board, ...this.grave].some(x =>
      ((x.attribute ?? 0) & (DARK | WATER | FIRE)) !== 0 &&
      (isBoss(x) || BYSTIALS.has(x.code) || KNIGHTS.has(x.code) || x.code === C.soul));
    return threat >= (restrictedEngine ? 88 : 59);
  }

  private skyFlipsForValue(sky: Card, foe: Card) {
    if (typed(foe, LINK) || !face(foe)) return false;
    const after = { ...foe, position: (foe.position ?? ATTACK) & ATTACK ? DEFENSE : ATTACK };
    return this.battleScore(sky, after) > Math.max(0, this.battleScore(sky, foe)) + 15;
  }

  private battleDamage(a: Card, b: Card) {
    const defending = !!((b.position ?? ATTACK) & 12);
    const power = b.code ? defending ? b.defense ?? 0 : atk(b) : 1850;
    const battleDamage = defending && !(this.live(C.spear) && GAIA_FUSIONS.has(a.code)) ? 0 : Math.max(0, atk(a) - power);
    return battleDamage + (a.code === C.superSoldier && atk(a) > power ? b.baseAttack ?? atk(b) : 0);
  }

  private safeTarget(a: Card, b: Card): boolean {
    if (face(b) && REFLECTORS.has(b.code) && !disabled(b)) return false;
    if (!canSafelyAttackTarget(a, [b], c => c)) return false;
    if (publicBattleAttackValue(a, b, this.context) <= 0) return false;
    const defending = !!((b.position ?? ATTACK) & 12);
    return defending || !face(b) || atk(a) > atk(b) || this.keep(a) < this.battleRemovalValue(b);
  }

  private battleRemovalValue(c: Card) {
    return publicFieldRemovalValue(c, this.memory.enemyUsed, { ...this.context, mode: 'destroy', targeted: false });
  }

  private get painTargets() {
    if (!this.opponents.some(c => c.code === NIGHTMARE_PAIN && c.location === SZ && face(c) && !disabled(c))) return [];
    return this.foes.filter(c => face(c) && YUBEL_MONSTERS.has(c.code));
  }

  private attackTargets() {
    const forced = this.painTargets;
    return forced.length ? forced : this.foes;
  }

  private safeAttack(c: Card, direct = false) {
    if (!face(c) || atk(c) <= 0 || this.painTargets.length) return false;
    return !this.memory.directLock && (direct || !this.foes.length) || this.foes.some(x => this.battleScore(c, x) > 0);
  }

  private battleScore(a: Card, b: Card) {
    const safe = this.safeTarget(a, b);
    const damage = safe ? this.battleDamage(a, b) : 0;
    const bonus = this.ownTurn && this.held(C.envoy) ? this.envoyBattleBonus(a, b) : undefined;
    if (!safe && bonus === undefined) return -this.battleLoss(a, b);
    const projected = bonus ?? damage;
    const clearsOnBattle = a.code === C.legendarySoldier &&
      [...(this.memory.ritualMaterials.get(slot(a)) ?? [])].some(code => typed(printed({ ...a, code, type: undefined }), NORMAL));
    return (projected >= this.state.lp[1] ? 10000 : 0) + 60 + projected / 35 + this.battleRemovalValue(b) / 3 -
      Number(bonus !== undefined) * 24 +
      Number(clearsOnBattle) * this.opponents.length * 38 +
      Number(a.code === C.soldierOfChaos || a.code === C.magicalGaia) * 28;
  }

  private battleLoss(a: Card, b: Card) {
    const defending = (b.position ?? ATTACK) & 12;
    const power = b.code ? defending ? b.defense ?? 0 : atk(b) : 1850;
    const lostMonster = !defending && power >= atk(a) ? this.keep(a) : 0;
    if (this.painTargets.some(c => sameCard(c, b))) {
      const reflected = defending ? Math.max(0, power - atk(a)) : Math.abs(atk(a) - power);
      const burn = !disabled(b) && (b.code === YUBEL_DEFENDER || !defending && YUBEL_BATTLE_BURN.has(b.code));
      const damage = reflected + (burn ? atk(a) : 0);
      return 1 + damage / 25 + lostMonster + (damage >= this.state.lp[0] ? 10000 : 0);
    }
    if (face(b) && !disabled(b) && REFLECTORS.has(b.code)) return 400 + atk(a) / 10;
    return 1 + Math.max(0, power - atk(a)) / 25 + lostMonster;
  }

  private damage(c: Card) {
    return this.foes.length ? Math.max(0, ...this.foes.filter(x => this.safeTarget(c, x)).map(x => this.battleDamage(c, x))) : atk(c);
  }

  private gaiaBattleDamage(first?: Card, firstTarget?: Card) {
    if (!this.ownTurn || this.state.turn < 2 || this.state.phase >= MAIN2 || this.painTargets.length) return 0;
    const attackers = this.board.filter(c => ((c.position ?? ATTACK) & ATTACK) && atk(c) > 0 &&
      !this.memory.declinedAttacks.has(slot(c)));
    const gaia = attackers.find(c => GAIA_FUSIONS.has(c.code));
    if (!gaia) return 0;
    const spiral = this.memory.spiralGaia.has(slot(gaia)) ||
      atk(gaia) === (gaia.baseAttack ?? 2600) + 2600 && this.grave.some(x => x.code === C.spiralFusion);
    const original = attackers.map(c => Math.max(0, (sameCard(c, gaia) && spiral ? 2 : 1) -
      (this.memory.attackCounts.get(slot(c)) ?? 0)));
    const memo = new Map<string, number>();
    const solve = (left: number[], targets: number, power: number, boosted: boolean, opening = false): number => {
      const key = `${left.join('')}:${targets}:${power}:${boosted}`;
      const cached = memo.get(key);
      if (!opening && cached !== undefined) return cached;
      let result = 0;
      for (const [i, c] of attackers.entries()) {
        if (!left[i] || opening && first && !sameCard(c, first)) continue;
        const isGaia = sameCard(c, gaia);
        const actor = isGaia ? { ...c, attack: power } : c;
        const next = [...left];
        next[i]--;
        if ((!opening || !firstTarget) && (!targets || c.direct) && !this.memory.directLock && left[i] === original[i] &&
          (this.memory.attackCounts.get(slot(c)) ?? 0) === 0) {
          const direct = [...next];
          direct[i] = 0;
          result = Math.max(result, atk(actor) + solve(direct, targets, power, boosted));
        }
        for (const [j, target] of this.foes.entries()) {
          if (!(targets & 1 << j) || opening && firstTarget && !sameCard(target, firstTarget) ||
            !face(target) || !this.safeTarget(actor, target)) continue;
          const destroys = target.destructible !== false && atk(actor) > (target.position! & 12 ? target.defense ?? 0 : atk(target));
          if (!destroys) continue;
          const gainsAttack = isGaia && !boosted && !disabled(c) && c.code === C.magicalGaia && !this.used(c.code, 1, MZ);
          result = Math.max(result, this.battleDamage(actor, target) + solve(next, targets & ~(1 << j),
            power + Number(gainsAttack) * 2600, boosted || gainsAttack));
        }
      }
      if (!opening) memo.set(key, result);
      return result;
    };
    return solve(original, (1 << this.foes.length) - 1, atk(gaia), false, true);
  }

  private wantsEnvoyAttacks(c: Card) {
    if (this.state.turn === 1 || this.state.phase === MAIN2 || !this.ownTurn) return false;
    const safe = this.foes.filter(x => this.safeTarget(c, x));
    if (safe.length === 0) return false;
    const otherThreats = this.foes.filter(x => !safe.includes(x) && this.removal(x, 'banish') >= 45);
    if (otherThreats.length) return false;
    return this.damage(c) >= this.state.lp[1] || safe.length === this.foes.length &&
      (this.foes.length === 1 ? this.damage(c) + atk(c) >= this.state.lp[1] || this.zone(SZ, 1).length === 0 :
        safe.length >= 2 && this.zone(SZ, 1).length === 0);
  }

  private originReset(c: Card) {
    if (!face(c) || c.location !== MZ || c.baseAttack === undefined || atk(c) === c.baseAttack) return BLOCK;
    const difference = c.controller === 0 ? c.baseAttack - atk(c) : atk(c) - c.baseAttack;
    if (difference <= 0) return BLOCK;
    const battleCard = this.memory.battle && [this.memory.battle.attacker, this.memory.battle.defender].some(x => x && slot(x) === slot(c));
    if (c.controller === 0 && c.code === C.magicalGaia && c.baseAttack >= 2600 && atk(c) < 2600) return 420;
    return battleCard ? 200 + difference / 12 : BLOCK;
  }

  private envoyBattleBonus(own: Card, foe: Card): number | undefined {
    if (!face(own) || !(SOLDIERS.has(own.code) || GAIA.has(own.code)) || this.painTargets.length) return;
    const boosted = { ...own, attack: atk(own) + 1500 };
    const reset = { ...foe, attack: foe.baseAttack ?? atk(foe) };
    if (!this.safeTarget(boosted, reset)) return;
    const damage = this.battleDamage(boosted, reset);
    if (!this.safeTarget(own, foe) || this.battleDamage(own, foe) < this.state.lp[1] && damage >= this.state.lp[1]) return damage;
    return undefined;
  }

  private envoyBattleCard(controller: number) {
    const battle = this.memory.battle;
    if (!battle) return undefined;
    const address = battle.attacker.controller === controller ? battle.attacker : battle.defender;
    return address && this.cards.find(c => slot(c) === slot(address) && c.controller === controller);
  }

  private envoyBoost() {
    const own = this.envoyBattleCard(0);
    if (!this.battlePhase || !own || !(SOLDIERS.has(own.code) || GAIA.has(own.code))) return false;
    const foe = this.envoyBattleCard(1);
    if (foe) return this.envoyBattleBonus(own, foe) !== undefined;
    return this.ownTurn && atk(own) < this.state.lp[1] && atk(own) + 1500 >= this.state.lp[1];
  }

  private attackScore(c: Card) {
    if (this.memory.declinedAttacks.has(slot(c))) return BLOCK;
    if (this.painTargets.length) return BLOCK;
    if (!this.safeAttack(c, c.direct)) return this.foes.length ? Math.max(...this.foes.map(x => this.battleScore(c, x))) : BLOCK;
    const attack = atk(c);
    const damage = this.held(C.envoy) && (SOLDIERS.has(c.code) || GAIA.has(c.code)) &&
      attack < this.state.lp[1] && attack + 1500 >= this.state.lp[1] ? attack + 1500 : attack;
    if (this.gaiaBattleDamage(c) >= this.state.lp[1]) return 9500 + atk(c) / 40;
    const direct = !this.memory.directLock && (c.direct || !this.foes.length);
    return Math.max(direct ? 70 + damage / 40 + Number(damage >= this.state.lp[1]) * 10000 : BLOCK,
      ...this.foes.map(x => this.battleScore(c, x)));
  }

  private setScore(c: Card) {
    if (this.backrow.filter(x => x.sequence < 5).length >= 5 ||
        this.backrow.some(x => x.code === c.code && !face(x))) return BLOCK;
    switch (c.code) {
      case C.drill: return this.liveDrill() || this.hand.some(x => x.code !== c.code && (PRIMITE.has(x.code) || normalMonster(x))) ? 210 : 120;
      case C.punishment: return this.extra.some(x => atk(x) >= 2000) ? 203 : BLOCK;
      case C.dominus: return 191;
      case C.shield: return this.board.some(x => SOLDIERS.has(x.code)) ? 187 : BLOCK;
      case C.reborn: return this.grave.some(x => GAIA_FUSIONS.has(x.code) || x.code === C.cursedDragon) ? 185 : 115;
      case C.eclipse: case C.torrential: case C.heavyStormDuster: case C.beginningOfHeavenAndEarth: return 143;
      case C.brandedBeast: return this.access(C.lubellion) || this.board.some(x => BYSTIALS.has(x.code)) ? 187 : 105;
      case C.reversal: case C.bombardment: case C.reincarnation: return 112;
      default: return BLOCK;
    }
  }

  private val(value: number, reason: string, code?: number): Decision { return { answer: { value }, reason, code }; }
  private picks(indices: number[], reason: string, code?: number): Decision { return { answer: { indices }, reason, code }; }

  private command() {
    const opcode = this.p.opcode;
    const labels = opcode === 11 ? [L.activate, L.normal, L.special, L.repos, L.setMonster, L.setSpell, L.battle, L.end, L.shuffle] :
      opcode === 10 ? [L.chain, L.activate, L.attack, L.main2, L.end] : [L.chain, L.activate, L.pass];
    if (this.choices.some(x => !labels.includes(x.label) || ([L.normal, L.special, L.activate, L.chain, L.attack,
      L.repos, L.setMonster, L.setSpell] as string[]).includes(x.label) && !x.card))
      this.fail('unrecognized native command or missing card');
    const order = rank(this.choices, choice => {
      const c = choice.card && this.detail(choice.card), d = choiceDescription(choice) ?? 0;
      switch (choice.label) {
        case L.pass: return this.p.forced ? BLOCK : 0;
        case L.end: return 0;
        case L.main2: return 15;
        case L.battle: return this.gaiaBattleDamage() >= this.state.lp[1] ? 950 :
          this.state.turn > 1 && this.board.some(x => this.safeAttack(x) &&
            ((x.position ?? ATTACK) & ATTACK)) ? 325 : BLOCK;
        case L.activate: case L.chain:
          return this.activate(c!, d, !!this.p.forced, opcode === 16);
        case L.normal: return this.normalScore(c!);
        case L.special: return this.taxedSummon(this.specialScore(c!), c!.location);
        case L.attack: return this.attackScore(c!);
        case L.repos: return this.reposition(c!);
        case L.setMonster: return this.setMonsterScore(c!);
        case L.setSpell: return this.setScore(c!);
        default: return BLOCK;
      }
    });
    let best = order.find(x => x.score >= 0);
    const noPhaseExit = !this.choices.some(x => x.label === L.main2 || x.label === L.end);
    if (!best && opcode === 11 && noPhaseExit && this.ownTurn && this.state.phase === MAIN1 && this.state.turn > 1) {
      best = order.find(x => x.item.label === L.battle);
    }
    if (!best && opcode === 10 && this.ownTurn && this.battlePhase) {
      const targets = this.attackTargets();
      const required = publicRequiredAttack(this.choices, x => {
        const c = this.detail(x.card!);
        return targets.length ? -Math.min(...targets.map(t => this.battleLoss(c, t))) : atk(c);
      });
      if (required) best = order.find(x => x.item === required);
    }
    if (!best) this.fail('no supported legal command');
    const { label, value, card } = best.item;
    if (card && [L.special, L.normal, L.activate, L.chain, L.attack].some(l => l === label)) {
      const kind = label === L.attack ? 'attack' : label === L.special || label === L.normal ? 'summon' : 'activate';
      this.memory.intent = { kind, card: this.detail(card), description: choiceDescription(best.item) ?? 0,
        requiredAttack: kind === 'attack' && noPhaseExit };
      if (kind === 'summon') this.memory.protectionMaterials = [];
    } else {
      this.memory.intent = undefined;
    }
    const reason = label === L.attack ? best.score < 0 ? 'Required battle command · minimize loss' : 'Attack with' :
      label === L.battle && best.score < 0 ? 'Required battle phase · no legal end-turn option' :
      label === L.pass ? 'Hold responses · no profitable window' :
      label === L.end ? 'End turn · preserve remaining resources' : label;
    return this.val(value, card ? `${reason} ${name(card.code)}` : reason, card?.code);
  }

  private setMonsterScore(c: Card) {
    if (this.board.length || HANDTRAPS.has(c.code) || level(c) > 4 || (c.defense ?? 0) < 1900) return BLOCK;
    if (this.access(C.synthesis) && this.canSynthesize() && !this.canSynthesize(this.hand.filter(x => !sameCard(x, c)))) return BLOCK;
    return 72;
  }

  private reposition(c: Card) {
    if (!face(c)) return BLOCK;
    if (c.code === C.bagooska && this.state.turn === 1) return (c.position ?? 0) & ATTACK ? 162 : BLOCK;
    if (this.state.turn > 1 && this.state.phase === MAIN1 && (c.position ?? 0) & DEFENSE && this.safeAttack(c))
      return this.damage(c) >= this.state.lp[1] ? 570 : 225;
    return BLOCK;
  }

  private yesNo() {
    const source = this.source(), code = source.code, i = effect(code, source.description);
    let yes: boolean;
    if (this.p.opcode === 30 || this.p.description === 30) {
      const attacker = this.memory.intent?.kind === 'attack' ? this.memory.intent.card :
        this.board.find(c => this.memory.battle && slot(c) === slot(this.memory.battle.attacker));
      if (!attacker) this.fail('battle replay has no live attacker');
      yes = this.safeAttack(this.detail(attacker));
    } else if (this.p.opcode === 13 && this.p.description === C.zeus * 16) {
      yes = this.state.phase === MAIN2 && this.board.some(zeusBase);
    } else if (this.p.opcode === 13 && code === C.drill && i === 0) {
      yes = !this.liveDrill();
    } else if (this.p.opcode === 13 && code === C.roar && i === 0) {
      yes = !this.board.length && this.space > 0;
    } else if (this.p.opcode === 13 && code === C.fleur) {
      yes = this.foes.some(x => face(x) && !disabled(x));
    } else if (this.p.opcode === 13 && code === C.vampire && i === 1) {
      yes = this.space > 0;
    } else if (this.p.opcode === 13 && code === C.luluwalilith) {
      yes = this.foes.some(x => face(x) && !disabled(x));
    } else if (this.p.opcode === 13 && this.memory.fusionTarget && FUSION_SOURCES.has(this.memory.chains.find(c =>
      c.index === this.memory.solving)?.card ?? code)) {
      yes = false; // Use the ordinary printed Fusion procedure.
    } else {
      if (!NAME.has(code) || this.memory.chains.find(c => c.index === this.memory.solving)?.owner === 1 && !this.p.card)
        this.fail(`unrecognized yes/no effect ${source.description} for ${name(code)}`);
      const c = this.p.card ? this.detail(this.p.card) : [...this.board, ...this.hand, ...this.grave, ...this.backrow,
        ...this.zone(BANISHED)].find(x => x.code === code) ?? printed({ code, controller: 0, location: MZ, sequence: 0 });
      yes = this.activate(c, source.description, !!this.p.forced, !this.ownTurn) > 0;
      if (yes && this.p.opcode === 12) this.memory.intent = { kind: 'activate', card: c, description: source.description };
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(x => x.value === value)) this.fail('yes/no response unavailable');
    return this.val(value, this.p.opcode === 30 || this.p.description === 30 ? yes ? 'Continue attack replay' : 'Stop unsafe attack replay' :
      `${yes ? 'Accept' : 'Decline'} ${name(code)} effect ${source.description}`, code || undefined);
  }

  private option() {
    const src = this.source().code;
    const order = rank(this.choices, choice => {
      const desc = choice.descriptionId ?? Number(choice.label);
      const code = src || (Number.isFinite(desc) ? desc >>> 4 : 0);
      const i = effect(code, desc);
      switch (code) {
        case C.soldierOfChaos: {
          if (i === 1) return 310;
          if (i === 2) return this.state.lp[1] > 4500 && this.state.lp[1] <= 6000 &&
            this.foes.length === 0 && this.zone(SZ, 1).length === 0 ? 330 : 228;
          if (i === 3) {
            const soldier = this.board.find(x => x.code === code);
            const valuable = this.opponents.some(x => this.removal(x, 'banish', false) >= 72 ||
              this.removal(x, 'banish', false) > 0 && (x.location === SZ && !face(x) || soldier && x.location === MZ && !this.safeTarget(soldier, x)));
            return valuable ? 392 : 157;
          }
          return BLOCK;
        }
        case C.gallopingGaia: return i === 0 ? this.hand.some(x => !this.held(C.cursedDragon) && GAIA.has(x.code)) ? 385 : 216 :
          i === 1 ? this.held(C.magicalKnight) ? 182 : 378 : BLOCK;
        case C.magicalKnight: case C.awakenedGaia: case SUPPORT.swiftGaia:
          // The core offers system string 1 for the standard procedure and
          // Stringid(card, 0) for the procedure without Tributes.
          return i === 0 && this.canNormalWithoutTribute(code) && this.space > 0 ? 420 : BLOCK;
        case C.envoyTwilight: {
          const oppHasHand = this.state.counts?.[1]?.[String(HAND)] !== 0;
          const removal = this.bestRemoval('banish', this.foes);
          if (i === 0) return removal > 0 ? 368 + Math.min(40, removal / 3) : this.foes.length ? 260 : 170;
          if (i === 1) return oppHasHand ? (this.state.turn === 1 ? 375 : 310) : 120;
          return BLOCK;
        }
        case C.talents: return i === 0 ? 308 : i === 1 ? this.foes.some(x => atk(x) >= 2500) ? 412 : 277 : i === 2 ? 267 : BLOCK;
        case C.titaniklad: return desc === 1152 ? this.space > 0 ? 335 : BLOCK : desc === 1190 ? 290 : BLOCK;
        case C.dynaMondo: return desc === 1190 || i === 0 ? this.canSynthesize() ? 335 : 180 :
          desc === 1152 || i === 1 ? 300 : BLOCK;
        default: return BLOCK;
      }
    });
    const best = order[0];
    if (!best || best.score === BLOCK) this.fail(`unsupported options for ${name(src)}`);
    const pickedDesc = best.item.descriptionId ?? Number(best.item.label);
    const pickedCode = src || (Number.isFinite(pickedDesc) ? pickedDesc >>> 4 : 0);
    if (pickedCode === C.envoyTwilight) {
      const idx = effect(C.envoyTwilight, pickedDesc);
      if (idx === 0) this.memory.pendingTwilightAttr = LIGHT;
      else if (idx === 1) this.memory.pendingTwilightAttr = DARK;
    }
    return this.val(best.item.value, `Choose effect ${best.item.descriptionId ?? best.item.label} for ${name(src)}`, src || undefined);
  }

  private discard(c: Card, src: number) {
    if (c.controller !== 0 || c.location !== HAND) return BLOCK;
    let score = 200 - this.keep(c);
    if (RITUALS.has(c.code) && this.access(C.synthesis)) score += 36;
    if (src === C.origin && dragonFive(c)) {
      if (this.held(C.magicalKnight)) score += 88;
      if (c.code === C.cursedDragon) score += 24;
    }
    if (src === C.keeper && (GAIA.has(c.code) || dragonFive(c)) && this.gaiaPair([...this.board, ...this.hand]) &&
        !this.gaiaPair([...this.board, ...this.hand.filter(x => !sameCard(x, c))])) score -= 65;
    if (c.code === C.origin && this.board.some(x => GAIA_FUSIONS.has(x.code))) score += 39;
    if (c.code === C.soul && this.library.some(x => KNIGHTS.has(x.code))) score += 63;
    if (c.code === C.saronir && this.library.some(x => BRANDED.has(x.code) || x.code === C.lubellion)) score += 48;
    if (KNIGHTS.has(c.code) && this.access(C.synthesis) && !this.canSynthesize(this.hand.filter(x => !sameCard(x, c)))) score -= 90;
    return score;
  }

  private material(c: Card, src: number, selected: readonly Card[]) {
    if (src === C.zeus) return zeusMaterial(c);
    if (c.controller === 1) return src === C.underworld && !selected.some(x => x.controller === 1) ?
      490 + Math.max(0, this.removal(c, 'send', false)) : BLOCK;
    if (src === C.soldierOfChaos && selected.some(x => x.code === c.code)) return BLOCK;
    const ritual = RITUAL_SPELLS.has(src);
    const gaia = FUSION_SOURCES.has(src) && GAIA_FUSIONS.has(this.memory.fusionTarget);
    const protection = src === C.soldierOfChaos && !selected.some(isHighLevel) && isHighLevel(c) ? 250 : 0;
    const knight = ritual && KNIGHTS.has(c.code) ? 240 : 0;
    const normal = ritual && normalMonster(c) && this.memory.ritualTarget === C.legendarySoldier ? 110 : 0;
    const dragon = gaia && c.code === C.cursedDragon ? 110 : 0;
    const origin = gaia && c.code === C.origin ? 77 : 0;
    const usefulGrave = [C.collapserpent, C.wyverburster, C.saronir, C.druiswurm, C.soul].some(id => id === c.code) ? 65 : 0;
    return 190 - this.keep(c) + protection + knight + normal + dragon + origin + usefulGrave +
      Number(c.location === DECK || c.location === GY) * 55;
  }

  private canLinkWithChaosAngel(code: number, required?: Card) {
    if (!CHAOS_ANGEL_LINKS.has(code) || !this.board.some(isOwnChaosAngel)) return true;
    const candidates = code === C.underworld ? [...this.board, ...this.foes] : this.board;
    return !!this.linkMaterialsWithChaosAngel(code, candidates, required ? [required] : []);
  }

  private linkMaterialsWithChaosAngel(code: number, candidates: readonly Card[], chosen: readonly Card[]) {
    const rating = PRINTED[code][1];
    const min = code === C.soldierOfChaos ? 3 : code === C.underworld ? 4 : 2;
    const distinct = code === C.soldierOfChaos || code === C.unicorn || code === C.phoenix;
    const eligible = (c: Card) => {
      if (c.location !== MZ || !face(c) || c.code === C.secureGardna || c.controller === 1 && code !== C.underworld) return false;
      if (code === C.sp || code === C.accesscode || code === C.underworld) return typed(c, EFFECT);
      if (code === C.avramax) return this.memory.extraSummoned.has(slot(c));
      if (code === C.ip) return !typed(c, LINK);
      return true;
    };
    if (!chosen.every(eligible) || chosen.filter(c => c.controller === 1).length > 1 ||
        distinct && new Set(chosen.map(c => c.code)).size !== chosen.length) return undefined;
    const pool = candidates.filter(c => eligible(c) && !chosen.some(x => sameCard(x, c)));
    let best: Card[] | undefined;
    let bestScore = -Infinity;
    const walk = (start: number, group: Card[], sums: number) => {
      if (group.length >= min && (sums & (1 << rating)) &&
          (code !== C.selene || group.some(c => c.race === 2)) &&
          (code !== C.dynaMondo || group.some(c => typed(c, RITUAL))) &&
          this.hasLinkZoneAfter(group)) {
        const spendsAngel = group.some(isOwnChaosAngel);
        if (!spendsAngel || this.chaosAngelLinkLethal(code, group)) {
          const value = group.reduce((sum, c) => sum + this.material(c, code, []), 0);
          const score = value - group.length * 800 - Number(spendsAngel) * 10000;
          if (score > bestScore) {
            bestScore = score;
            best = group;
          }
        }
      }
      if (group.length === rating || !(sums & ((1 << rating) - 1))) return;
      for (let i = start; i < pool.length; i++) {
        const c = pool[i];
        if (group.some(x => distinct && x.code === c.code || x.controller === 1 && c.controller === 1)) continue;
        walk(i + 1, [...group, c], sums << 1 | (linkRating(c) > 1 ? sums << linkRating(c) : 0));
      }
    };
    const sums = chosen.reduce((bits, c) => bits << 1 | (linkRating(c) > 1 ? bits << linkRating(c) : 0), 1);
    walk(0, [...chosen], sums);
    return best;
  }

  private hasLinkZoneAfter(materials: readonly Card[]) {
    const remaining = [...this.board, ...this.foes].filter(c => !materials.some(m => sameCard(c, m)));
    const coordinate = (c: Card): [number, number] => c.sequence < 5
      ? c.controller === 0 ? [c.sequence, 0] : [4 - c.sequence, 2]
      : [(c.sequence === 5) === (c.controller === 0) ? 1 : 3, 1];
    const occupied = (x: number, y: number) => remaining.some(c => {
      const [cx, cy] = coordinate(c);
      return x === cx && y === cy;
    });
    if (!remaining.some(c => c.controller === 0 && c.sequence >= 5) && (!occupied(1, 1) || !occupied(3, 1))) return true;
    const arrows = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0], [64, -1, 1], [128, 0, 1], [256, 1, 1]];
    return remaining.some(c => {
      if (!face(c) || !c.linkMarker) return false;
      const [x, y] = coordinate(c), direction = c.controller === 0 ? 1 : -1;
      return arrows.some(([bit, dx, dy]) => {
        const column = x + dx * direction;
        return !!(c.linkMarker! & bit) && y + dy * direction === 0 && column >= 0 && column < 5 && !occupied(column, 0);
      });
    });
  }

  private chaosAngelLinkLethal(code: number, group: readonly Card[]) {
    if (code !== C.accesscode || !this.ownTurn || this.state.turn <= 1 || this.state.phase !== MAIN1 ||
        this.opponents.length || this.used(C.sp, 0, MZ) || this.memory.specialEffectsLock) return false;
    const attack = PRINTED[code][2] + 1000 * Math.max(...group.map(linkRating));
    const directDamage = this.board.reduce((sum, c) => sum + ((c.position ?? ATTACK) & ATTACK ? atk(c) : 0), 0);
    return attack >= this.state.lp[1] && directDamage < this.state.lp[1];
  }

  private heraldCompletesRitual() {
    if (!this.canSearch) return false;
    const hasBody = this.ritualTargetAvailable(C.synthesis);
    const synthesis = this.access(C.synthesis);
    return this.canSynthesize() && (hasBody && !synthesis && this.inDeck(C.synthesis) ||
      synthesis && !hasBody && this.library.some(x => RITUALS.has(x.code))) ||
      this.hasRitualTribute() && (this.ritualTargetAvailable(C.ritual) && !this.access(C.ritual) && this.inDeck(C.ritual) ||
        this.access(C.ritual) && !this.ritualTargetAvailable(C.ritual) && this.library.some(x => RITUALS.has(x.code)));
  }

  private extraSend(c: Card, src: number) {
    if (c.location !== EXTRA) return BLOCK;
    if (src === C.punishment && this.memory.punishmentTarget && atk(c) < atk(this.memory.punishmentTarget)) return BLOCK;
    const removal = this.bestRemoval('destroy', this.opponents.filter(x =>
      !this.memory.punishmentTarget || !sameCard(x, this.memory.punishmentTarget)));
    const score = c.code === C.ntss ? removal > 0 ? 346 + removal / 2 : 210 :
      c.code === C.herald ? this.heraldCompletesRitual() ? 465 : 243 :
      c.code === C.titaniklad ? this.inDeck(C.ecclesia) && !this.access(C.ecclesia) ||
        this.inDeck(C.fleur) && !this.access(C.fleur) && this.live(C.ecclesia) ? 352 : 215 :
      c.code === C.garura ? this.canSearch ? 334 + Number(this.hand.length < 3) * 28 : 198 : c.code === C.luluwalilith ? this.inDeck(C.ecclesia) ? 335 : 220 :
      c.code === C.granguignol ? 278 : c.code === C.omega ? 227 : isBoss(c) ? 140 : 190;
    const minimum = src === C.nadir && ![...this.library, ...this.grave].some(x => DOGMATIKA.has(x.code) &&
      typed(x, MONSTER) && atk(x) <= atk(c)) ? -200 : 0;
    return score + minimum;
  }

  private ritualPairScore(a: Card, b: Card) {
    const target = this.memory.ritualTarget || [...this.hand, ...this.grave].filter(c => RITUALS.has(c.code))
      .sort((x, y) => this.ritualValue(y.code) - this.ritualValue(x.code))[0]?.code;
    return this.material(a, C.synthesis, []) + this.material(b, C.synthesis, []) +
      Number(KNIGHTS.has(a.code) && KNIGHTS.has(b.code)) * 300 +
      Number(target === C.legendarySoldier && this.legendarySweep() >= 75 && (normalMonster(a) || normalMonster(b))) * 1000;
  }

  private synthesisMaterials(pool: Card[], selected: Card[]) {
    if (selected.length > 2 || selected.some(c => c.controller !== 0 || c.location !== HAND && c.location !== DECK))
      this.fail('invalid selected Synthesis materials');
    const order: { indices: number[]; score: number }[] = [];
    if (!selected.length) {
      for (const [i, a] of pool.entries()) {
        for (let j = i + 1; j < pool.length; j++) {
          const b = pool[j];
          if (this.validSynthesisPair(a, b)) order.push({ indices: [i, j], score: this.ritualPairScore(a, b) });
        }
      }
    } else if (selected.length === 1) {
      for (const [i, c] of pool.entries()) {
        if (this.validSynthesisPair(selected[0], c)) order.push({ indices: [i], score: this.ritualPairScore(selected[0], c) });
      }
    } else if (this.validSynthesisPair(selected[0], selected[1])) {
      order.push({ indices: [], score: this.ritualPairScore(selected[0], selected[1]) });
    }
    const group = order.sort((a, b) => b.score - a.score)[0];
    if (!group) this.fail('Synthesis requires opposite LIGHT/DARK from hand and deck totaling exactly 8');
    return group.indices;
  }

  private fusionValue(c: Card, src: number) {
    if (c.code === C.magicalGaia) return 460 + Number(src === C.spiralFusion) * 46 + Number(this.opponents.length > 0) * 22;
    if (c.code === SUPPORT.skyGaia) return 385 + Number(this.inDeck(C.spear) && !this.access(C.spear)) * 63 +
      Number(this.live(C.magicalGaia)) * 122;
    if (c.code === C.dragonChampion) return 265;
    if (c.code === C.curseFusion) return 225 + Number(this.grave.some(x => GAIA.has(x.code) || dragonFive(x))) * 65;
    return BLOCK;
  }

  private banishCost(c: Card, src: number, selected: readonly Card[]) {
    if (c.location !== GY || c.controller !== 0) return BLOCK;
    if (src === C.collapserpent && c.attribute !== LIGHT || src === C.wyverburster && c.attribute !== DARK) return BLOCK;
    if (src === C.envoyBeginning || src === C.ritual || src === C.envoy) {
      if (!lightDark(c) || selected.some(x => x.attribute === c.attribute)) return BLOCK;
    }
    return this.bystialTarget(c);
  }

  private selectValue(c: Card, src: Source, hint: number, material: boolean, selected: Card[], pool: Card[]) {
    const code = src.code, i = effect(code, src.description);
    if (material) return this.material(c, code, selected);
    if (hint === H.destroy && c.controller === 0 && field(c)) return BLOCK;
    const guard = guardBossCostScore(c, code, isBoss);
    if (BYSTIALS.has(code) && c.location === GY && hint !== H.add)
      return this.bystialTarget(c);
    if (code === C.envoyBeginning && c.location === GY || code === C.ritual && c.location === GY && hint === H.banish ||
        code === C.envoy && c.location === GY && hint === H.banish ||
        code === C.collapserpent && c.location === GY && hint !== H.add ||
        code === C.wyverburster && c.location === GY && hint !== H.add) return this.banishCost(c, code, selected);
    if (code === C.envoyTwilight && c.location === GY)
      return this.bystialTarget(c) + Number(c.attribute === (this.foes.length > 0 ? LIGHT : DARK)) * 55;
    if (code === C.regained && c.location === BANISHED) {
      if (!lightDark(c)) return BLOCK;
      return c.controller === 0 ? 233 + Number(BYSTIALS.has(c.code)) * 43 - Number(KNIGHTS.has(c.code)) * 108 :
        194 - Math.max(0, this.removal(c, 'banish')) / 3;
    }
    if (code === C.gallopingGaia && c.location === HAND) return GAIA.has(c.code) || dragonFive(c) ? 290 + this.keep(c) / 10 : BLOCK;
    if (code === C.drill && (hint === H.reveal || c.location === HAND)) return c.code !== code &&
      (PRIMITE.has(c.code) || normalMonster(c)) ? 300 - this.keep(c) / 3 : BLOCK;
    if (code === C.origin && c.location === MZ) return this.originReset(c);
    if (code === SUPPORT.skyGaia && c.controller === 1 && c.location === MZ) {
      const sky = this.board.find(x => x.code === code);
      return sky && this.skyFlipsForValue(sky, c) ? 190 + this.battleScore(sky, { ...c, position: (c.position ?? ATTACK) & ATTACK ?
        DEFENSE : ATTACK }) : BLOCK;
    }
    if (code === C.accesscode && c.controller === 0 && typed(c, LINK)) {
      if (i === 0) return 300 + (c.link ?? level(c)) * 45;
      if (hint === H.banish) return c.location === GY ? 290 - this.keep(c) : c.code === code ? 1 : 155 - this.keep(c);
    }
    if (code === C.punishment && c.location === EXTRA || (code === C.nadir || code === C.maximus) && c.location === EXTRA)
      return this.extraSend(c, code);
    if (FUSION_SOURCES.has(code) && c.location === EXTRA) return this.fusionValue(c, code);
    if (code === C.ip && c.location === EXTRA) {
      const activation = this.memory.chains.find(x => x.index === this.memory.solving);
      const ip = this.board.find(x => x.code === C.ip && (activation?.card !== C.ip || x.sequence === activation.sequence));
      return this.specialScore(c, ip);
    }
    if (code === C.keeper && c.location === EXTRA) return c.code === C.dragonChampion || c.code === SUPPORT.skyGaia ? 345 : 180;
    if (code === C.saronir && c.location === DECK && hint === H.send) {
      if (c.code === C.lubellion) return this.grave.some(x => x.code === C.lubellion) ? 140 : 405;
      if (c.code === C.regained && this.live(C.brandedBeast)) return 455;
      return BRANDED.has(c.code) ? 328 : BYSTIALS.has(c.code) ? 260 : BLOCK;
    }
    if (code === C.foolish && c.location === DECK) {
      if (c.code === C.cursedDragon) return this.held(C.magicalKnight) || this.live(C.magicalKnight) ? 425 : 283;
      if (c.code === C.origin) return this.live(C.magicalGaia) || this.held(C.spiralFusion) ? 389 : 204;
      return 193 + Number(c.code === C.soul) * 145 + Number(c.code === C.saronir) * 146;
    }
    if (code === C.beryl && c.location === DECK && hint === H.send)
      return normalMonster(c) ? 350 + Number(c.attribute === LIGHT || c.attribute === DARK) * 25 + atk(c) / 100 : BLOCK;
    if (code === C.beginningOfHeavenAndEarth && c.location === DECK) {
      if (pool.some(x => KNIGHTS.has(x.code))) {
        return KNIGHTS.has(c.code) ? 385 + Number(!this.grave.some(x => x.attribute === c.attribute)) * 55 :
          this.grave.some(x => x.attribute === c.attribute) ? 220 : 260;
      }
      return this.searchValue(c, code);
    }
    if (code === C.regained && c.location === GY && BYSTIALS.has(c.code)) return c.code === C.magnamhut ?
      421 : c.code === C.druiswurm ? 398 : 362;
    if (code === C.roar && c.controller === 0 && normalMonster(c) && hint !== H.summon)
      return 280 + atk(c) / 15;
    if (code === C.sacredSoldier && c.controller === 0 && c.location === BANISHED) return 310 +
      Number(KNIGHTS.has(c.code) || c.code === C.lubellion) * 40;
    if (code === C.sp && c.controller === 0 && this.enemyLink?.targets.some(t => slot(c) === slot(t))) return 375;
    if (code === C.sp && i === 1 && c.controller === 1 && selected.some(x => x.controller === 1)) return BLOCK;
    if (code === C.envoy && c.controller === 0 && c.location === MZ) {
      const battling = this.envoyBattleCard(0);
      return battling && sameCard(battling, c) ? 480 : BLOCK;
    }
    if (guard !== undefined && c.location !== HAND) return guard;
    if (c.location === OVERLAY || hint === H.detach) return 230 - this.keep(c) + Number(c.code === C.saronir || KNIGHTS.has(c.code)) * 45;
    if (c.location === HAND && (hint === H.discard || hint === H.send || hint === H.release || code === C.tradeIn ||
      code === C.keeper || code === C.origin || code === C.chaosSpace || code === C.spear)) return this.discard(c, code);
    if (c.controller === 1 && (field(c) || c.location === GY)) {
      if ((code === C.drill || code === C.punishment) && !face(c)) return BLOCK;
      if (code === C.punishment && !this.extra.some(x => atk(x) >= atk(c))) return BLOCK;
      if (code === C.fleur || code === C.luluwalilith || code === C.felgrand) {
        if (c.location !== MZ || !face(c) || disabled(c) || code === C.felgrand && !publicMonsterTargetable(c, this.context)) return BLOCK;
        return 175 + publicNegationTargetValue(c, { ...this.context, targeted: code === C.felgrand }) +
          Number(this.enemyLink?.card === c.code && this.enemyLink?.sequence === c.sequence) * 140;
      }
      if (hint === H.control || code === C.talents && c.location === MZ)
        return 300 + atk(c) / 10 + this.removal(c, 'return', false);
      const mode = hint === H.destroy || code === C.magicalGaia || code === C.ntss || code === C.punishment || code === C.brandedBeast ?
        'destroy' : hint === H.bounce || code === C.typhon || code === C.unicorn || code === C.spheres || code === C.dynaMondo ?
          'return' : hint === H.send || code === C.druiswurm ? 'send' : 'banish';
      const targeted = ![C.soldierOfChaos, C.spheres, C.underworld, C.typhon, C.avramax, C.roar, C.talents].some(id => id === code);
      const value = this.removal(c, mode, targeted);
      return value > 0 ? 285 + value + Number(code === C.punishment && this.extra.some(x =>
        x.code === C.ntss && atk(x) >= atk(c))) * 65 : BLOCK;
    }
    if (c.controller === 1 && c.location === HAND && (hint === H.banish || code === C.talents)) return 170;
    if (RITUAL_SPELLS.has(code) && RITUALS.has(c.code) && (c.location === HAND || c.location === GY))
      return this.ritualValue(c.code) + Number(c.location === GY) * 22;
    if (code === C.magicalKnight && dragonFive(c)) return 290 + Number(c.code === C.cursedDragon) * 85 + Number(c.location === GY) * 25;
    if (code === C.catapult && (c.location === DECK || c.location === HAND)) {
      if (c.code === C.magicalKnight) return 325 + Number([...this.board, ...this.hand, ...this.grave].some(dragonFive)) * 150;
      if (c.code === C.cursedDragon) return 363 + Number(this.board.some(x => GAIA.has(x.code) && x.code !== C.catapult)) * 60;
    }
    if (code === C.reborn && c.location === GY) return GAIA_FUSIONS.has(c.code) ? 460 + Number(c.code === C.magicalGaia) * 35 :
      c.code === C.cursedDragon ? 375 : 215;
    if (code === C.sp && i === 1 && c.location === MZ) return c.code === C.sp ? 250 : 215 - this.keep(c);
    if (code === C.spheres && (c.location === HAND || c.location === DECK) && c.race === DRAGON &&
      (i === 1 || hint === H.summon)) {
      if (c.code === C.magnamhut) return 580;
      if (c.code === C.druiswurm && this.foes.some(x => this.memory.specialSummoned.has(slot(x)) || typed(x, EXTRA_TYPE))) return 541;
      return 320 + Number(BYSTIALS.has(c.code)) * 40 + Number(c.location === DECK) * 30;
    }
    if (c.location === MZ && (hint === H.release || code === C.catapult || code === C.brandedBeast || code === C.lubellion ||
        code === C.baldrake || code === C.spheres)) return 210 - this.keep(c);
    if (c.location === DECK || hint === H.add || hint === H.summon || hint === H.set || c.location === GY && code === C.curseFusion)
      return this.searchValue(c, code);
    if (c.controller === 0 && field(c) && (hint === H.destroy || hint === H.banish || hint === H.bounce || hint === H.send)) return BLOCK;
    if (pool.every(x => x.controller === 0) && c.location === GY) return 250 - this.keep(c);
    return 120 - this.keep(c);
  }

  private selection(): Decision {
    const { opcode, min = 1, max = min, selected = [] } = this.p;
    const offered = this.p.cards;
    if (!offered || !integer(min, 0, 255) || !integer(max, opcode === 20 ? Math.min(min, 1) : min, 255))
      this.fail('invalid card-selection bounds or missing candidates');
    const pool = offered.map(c => this.detail(c));
    const picked = selected.map(c => this.detail(c));
    const src = this.source(), hint = this.hint();
    const attacker = this.memory.intent?.kind === 'attack' ? this.memory.intent.card : undefined;
    if (opcode === 15 && attacker && !resolvePromptCardCode(this.p) && (hint === H.attack || !hint && !src.code) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.memory.chains.length, min, max, pool)) {
      const current = this.board.find(c => sameCard(c, attacker));
      if (!current) this.fail('attack target offered without the declared attacker');
      const pain = this.painTargets.length > 0;
      const best = rank(pool, c => {
        if (pain) return -this.battleLoss(current, c);
        const score = this.battleScore(current, c);
        return score > 0 && this.gaiaBattleDamage(current, c) >= this.state.lp[1] ? score + 1000 : score;
      })[0];
      if (best.score > 0) return this.picks([best.index], `Battle target ${best.item.code} for ${current.code}`, best.item.code);
      if (this.p.cancelable && !this.memory.intent?.requiredAttack) {
        this.memory.declinedAttacks.add(slot(current));
        return { answer: { cancel: true }, reason: 'Decline unsafe attack target', code: current.code };
      }
      return this.picks([best.index], `Required attack on ${best.item.code} · minimize loss`, best.item.code);
    }
    const knownHint = hint >= 500 && hint <= 575;
    if (!src.code && !knownHint && opcode !== 20) this.fail(`card selection has no recognized source or hint ${hint}`);
    const emit = (items: Ranked<Card>[], reason: string) => {
      const first = items[0]?.item;
      if (first?.location === EXTRA && FUSION_SOURCES.has(src.code)) this.memory.fusionTarget = first.code;
      if (first?.location === EXTRA && src.code === C.ip) this.memory.linkTarget = first.code;
      if (first?.location === MZ && first.controller === 1 && src.code === C.punishment) this.memory.punishmentTarget = first;
      if (first && RITUAL_SPELLS.has(src.code) && RITUALS.has(first.code) && hint === H.summon) this.memory.ritualTarget = first.code;
      return this.picks(items.map(x => x.index), `${reason} for ${name(src.code)} · ${items.map(x => name(x.item.code)).join(', ')}`,
        first?.code ?? (src.code || undefined));
    };
    const ritualResult = RITUAL_SPELLS.has(src.code) && pool.length > 0 &&
      (hint === H.summon || pool.every(c => RITUALS.has(c.code)) && !picked.length && max === 1 && hint !== H.release);
    const synthesis = src.code === C.synthesis && !ritualResult && (opcode === 26 ||
      pool.length > 0 && pool.some(c => c.location === DECK) && hint !== H.add);
    if (synthesis) {
      const group = this.synthesisMaterials(pool, picked);
      if (opcode === 26 && picked.length === 2) {
        if (!this.p.finishable) this.fail('Synthesis pair complete without a native finish response');
        this.memory.protectionMaterials = picked;
        return { answer: { cancel: true }, reason: 'Finish Synthesis with exactly eight levels', code: src.code };
      }
      if (!group.length || opcode !== 26 && (group.length < min || group.length > max)) this.fail('invalid Synthesis material count');
      const indices = opcode === 26 ? group.slice(0, 1) : group;
      this.memory.protectionMaterials = [...picked, ...indices.map(index => pool[index])];
      return emit(indices.map(index => ({ item: pool[index], index, score: 0 })), 'Synthesis materials totaling 8');
    }
    const extraResult = pool.length > 0 && pool.every(x => x.location === EXTRA);
    const summonIntent = this.memory.intent?.kind === 'summon';
    const ipLink = src.code === C.ip ? this.memory.linkTarget : 0;
    const destination = ipLink || src.code;
    const linkMaterial = hint === H.link || CHAOS_ANGEL_LINKS.has(destination) && (summonIntent || !!ipLink) &&
      [...pool, ...picked].every(c => c.location === MZ);
    const material = !ritualResult && (opcode === 20 || !extraResult &&
      (linkMaterial || MATERIAL_HINTS.has(hint) || isMaterialSelectionPrompt(opcode, src.code, pool, NON_MATERIAL, FUSION_SOURCES) &&
        (summonIntent || FUSION_SOURCES.has(src.code) && hint !== H.destroy)));
    const guardedDestination = CHAOS_ANGEL_LINKS.has(destination);
    const guardAngel = material && linkMaterial && ([...pool, ...picked].some(isOwnChaosAngel) ||
      guardedDestination && this.board.some(isOwnChaosAngel));
    const plan = guardAngel && guardedDestination ?
      this.linkMaterialsWithChaosAngel(destination, pool, picked) : undefined;
    if (guardAngel && !plan && this.p.cancelable && !this.p.finishable &&
        (guardedDestination || pool.every(isOwnChaosAngel)))
      return { answer: { cancel: true }, reason: 'Decline Link Summon to retain Chaos Angel', code: C.chaosAngel };
    const materialSource = material && linkMaterial && ipLink ? { ...src, code: ipLink } : src;
    const order = rank(pool, c => {
      if (guardAngel && (plan ? !plan.some(x => sameCard(x, c)) : isOwnChaosAngel(c))) return BLOCK;
      return this.selectValue(c, materialSource, hint, material, picked, pool);
    })
      .filter(x => !picked.some(c => sameCard(c, x.item)));
    if (opcode === 26) {
      if (this.p.finishable) {
        if (material && src.code === C.soldierOfChaos && picked.length !== 3)
          this.fail('Soldier of Chaos requires three distinct material names');
        if (material) this.memory.protectionMaterials = picked;
        return { answer: { cancel: true }, reason: `Finish ${material ? 'materials' : 'selection'} for ${name(src.code)}`, code: src.code || undefined };
      }
      const best = order.find(x => x.score > BLOCK);
      if (!best || (max > 0 && picked.length >= max)) this.fail(`no legal toggle candidate for ${name(src.code)}`);
      if (material) this.memory.protectionMaterials = [...picked, best.item];
      return emit([best], material ? 'Select material' : 'Select card');
    }
    if (opcode === 20) {
      let groups = new Map<number, Ranked<Card>[]>([[0, []]]);
      for (const item of order) {
        const weight = item.item.tribute ?? 1;
        if (!integer(weight, 1, 255)) this.fail('invalid native tribute weight');
        const next = new Map(groups);
        for (const [total, group] of groups) {
          if (group.length >= max || item.score <= BLOCK) continue;
          const key = Math.min(min, total + weight), old = next.get(key);
          const choice = [...group, item];
          if (!old || old.length > choice.length || old.length === choice.length &&
            old.reduce((s, x) => s + x.score, 0) < choice.reduce((s, x) => s + x.score, 0)) next.set(key, choice);
        }
        groups = next;
      }
      const best = groups.get(min);
      if (!best) this.fail('no legal tribute combination');
      return emit(best, 'Select tributes');
    }
    const distinctLinkNames = src.code === C.soldierOfChaos && material;
    let valid = order.filter(x => x.score > BLOCK);
    if (distinctLinkNames) valid = valid.filter((x, i) => valid.findIndex(y => y.item.code === x.item.code) === i);
    let group = valid.slice(0, min);
    if (src.code === C.beginningOfHeavenAndEarth && hint === H.add && min === 2) {
      const light = valid.find(x => x.item.code === C.beginningKnight);
      const dark = valid.find(x => x.item.code === C.eveningKnight);
      if (light && dark) group = [light, dark];
    }
    if (src.code === C.sp && min === 2) {
      const own = valid.find(x => x.item.controller === 0);
      const foe = valid.find(x => x.item.controller === 1);
      if (own && foe) group = [own, foe];
    }
    if (src.code === C.heavyStormDuster && valid.length > min) group = valid.slice(0, Math.min(max, 2));
    if (group.length < min) {
      if (this.p.cancelable && pool.length >= min) return { answer: { cancel: true },
        reason: `Decline optional ${name(src.code)} selection without a beneficial target`, code: src.code || undefined };
      if (pool.length < min) this.fail('insufficient native card candidates');
      if (opcode === 15 && hint === H.destroy && pool.every(c => c.controller === 0 && field(c))) {
        return emit(rank(pool, c => this.ownDestructionValue(c)).slice(0, min), 'Required destruction of own cards');
      }
      // Forced opponent effects may require surrendering a protected body.
      const hostile = this.memory.chains.find(c => c.index === this.memory.solving)?.owner === 1;
      if (!hostile && !this.p.forced) this.fail(`no legal candidate for ${name(src.code)} hint ${hint}`);
      group = rank(pool, c => -this.keep(c)).slice(0, min);
    }
    if (material) this.memory.protectionMaterials = group.map(x => x.item);
    if (ritualResult && group[0]) this.memory.ritualTarget = group[0].item.code;
    return emit(group, material ? 'Choose materials' : 'Choose cards');
  }

  private sum() {
    const { target, mode = 0, min = 0, mandatory = [], cards } = this.p;
    if (!cards || !integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) ||
      !integer(this.p.max ?? 0, 0, 63) || mandatory.length > 63) this.fail('malformed native material sum');
    const source = this.source().code;
    const exact = mode === 0 || RITUAL_SPELLS.has(source);
    if (RITUAL_SPELLS.has(source) && target !== 8) this.fail('Black Luster Soldier Ritual requires exactly eight levels');
    const max = Math.min(63 - mandatory.length, exact && this.p.max ? this.p.max : cards.length);
    type Group = {
      indices: number[]; score: number; total: number; floor: number; least: number;
      zoneMask: number; attrMask: number; levelTotal: number;
    };
    let groups = new Map<string, Group>([['0', {
      indices: [], score: 0, total: 0, floor: 0, least: Infinity, zoneMask: 0, attrMask: 0, levelTotal: 0,
    }]]);
    for (const [index, raw] of [...mandatory, ...cards].entries()) {
      if (!integer(raw.parameter)) this.fail('missing native material sum parameter');
      const c = this.detail(raw), fixed = index < mandatory.length;
      const low = raw.parameter & 0x80000000 ? raw.parameter & 0x7fffffff : raw.parameter & 0xffff;
      const high = raw.parameter & 0x80000000 ? low : (raw.parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        if (source === C.synthesis && (c.controller !== 0 || c.location !== HAND && c.location !== DECK ||
            !lightDark(c) || g.zoneMask & c.location || g.attrMask & c.attribute!)) continue;
        for (const value of exact && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.total + value, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if (exact ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const score = g.score + this.material(c, source, []);
          const zoneMask = source === C.synthesis ? g.zoneMask | c.location : 0;
          const attrMask = source === C.synthesis ? g.attrMask | c.attribute! : 0;
          const levelTotal = source === C.synthesis ? g.levelTotal + level(c) : 0;
          const key = `${indices.length}:${total}:${exact ? `${zoneMask}:${attrMask}:${levelTotal}` : `${floor}:${least}`}`;
          if (score > (next.get(key)?.score ?? -Infinity))
            next.set(key, { indices, score, total, floor, least, zoneMask, attrMask, levelTotal });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => {
      if (source === C.synthesis && (g.zoneMask !== (HAND | DECK) || g.attrMask !== (LIGHT | DARK) ||
          g.indices.length + mandatory.length !== 2 || g.levelTotal !== 8)) return false;
      if (!exact) return g.total >= target;
      return g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0);
    }).sort((a, b) => RITUAL_SPELLS.has(source) ? b.score - a.score || a.indices.length - b.indices.length :
      a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for sum ${target}`);
    this.memory.protectionMaterials = [...mandatory, ...best.indices.map(i => cards[i])].map(c => this.detail(c));
    return this.picks(best.indices, `Material sum ${target} for ${name(source)} · ${this.memory.protectionMaterials.map(c => name(c.code)).join(', ')}`,
      source || undefined);
  }

  private declaration() {
    const source = this.source().code;
    if (source !== C.lode && source !== C.roar) this.fail(`unsupported card declaration for ${name(source)}`);
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters) || filters.some(x => !integer(x))) this.fail('malformed card announcement filters');
    const eligible = this.normalSupply(source === C.roar);
    const candidates = new Map(this.announcements.map(c => [c.code, c]));
    // An announcement is a physical passcode. Strategy rankings use its
    // canonical identity, but the reply must satisfy the native filter.
    for (const code of [...this.deck.main, ...eligible.map(c => c.code)]) {
      if (!candidates.has(code)) candidates.set(code, { code, location: DECK, sequence: 0, controller: 0 });
    }
    const order = rank([...candidates.values()].filter(c => {
      if (!validCard(c) || c.alias || !eligible.some(x => x.code === artworkCode(c.code))) return false;
      const metadata = printed({ ...c, code: artworkCode(c.code) });
      return this.matchesDeclaration(c.code, metadata, filters);
    }), c => {
      const code = artworkCode(c.code);
      const data = eligible.find(x => x.code === code)!;
      return atk(data) / 30 + Number(this.grave.some(x => x.code === code)) * 30 +
        Number(this.held(C.synthesis) && data.attribute === LIGHT) * 21;
    });
    const best = order[0];
    if (!best) this.fail(`no available Normal Monster matches ${name(source)} announcement`);
    return this.val(best.item.code, `Declare ${name(artworkCode(best.item.code))} for ${name(source)}`, artworkCode(best.item.code));
  }

  private matchesDeclaration(passcode: number, c: Card, filters: readonly number[]) {
    if (!filters.length) return true;
    const stack: number[] = [];
    const pop = () => stack.pop() ?? this.fail('malformed announcement filter stack');
    for (const op of filters) {
      switch (op) {
        case 0x40000004: { const b = pop(); stack.push(Number(!!pop() && !!b)); break; }
        case 0x40000005: { const b = pop(); stack.push(Number(!!pop() || !!b)); break; }
        case 0x40000007: stack.push(Number(!pop())); break;
        case 0x40000100: stack.push(Number(pop() === passcode)); break;
        case 0x40000102: stack.push(Number(typed(c, pop()))); break;
        case 0x40000103: stack.push(Number(!!(pop() & (c.race ?? 0)))); break;
        case 0x40000104: stack.push(Number(!!(pop() & (c.attribute ?? 0)))); break;
        default:
          if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
          stack.push(op | 0);
      }
    }
    if (stack.length !== 1) this.fail('malformed announcement filter result');
    return stack[0] !== 0;
  }

  private places() {
    const pool = this.p.places, count = this.p.count || 1;
    if (!Array.isArray(pool) || !integer(count, 1, pool.length) ||
        pool.some(x => !x || !integer(x.controller, 0, 1) || x.location !== MZ && x.location !== SZ ||
          !integer(x.sequence, 0, x.location === MZ ? 6 : 7)) || new Set(pool.map(slot)).size !== pool.length)
      this.fail('invalid native place selection');
    const order = rank(pool, x => {
      const center = 10 - Math.abs(2 - x.sequence);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 30 + center;
      const impermCol = x.controller === 0 && x.location === SZ && x.sequence < 5 && this.memory.impermColumns.has(x.sequence);
      const mirrorSet = this.opponents.some(c => c.location === SZ && c.sequence === 4 - x.sequence && !face(c));
      return Number(x.controller === 0) * 100 + (x.location === MZ ? Number(x.sequence < 5) * 15 : impermCol ? -80 : mirrorSet ? -20 : 10) + center;
    });
    return this.picks(order.slice(0, count).map(x => x.index), `Choose ${count} zone(s)`);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.detail(this.p.card) : printed({ code, controller: 0, location: MZ, sequence: 0 });
    if (!this.choices.length || this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const canBattle = this.ownTurn && this.state.turn > 1 && this.state.phase !== MAIN2;
    const desired = code === C.bagooska && !canBattle ? DEFENSE : code === C.magicalGaia || code === SUPPORT.skyGaia ?
      ATTACK : publicBattlePosition(c, this.cards, canBattle);
    const preferred = desired === DEFENSE ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2];
    const value = preferred.find(pos => this.choices.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal native position');
    return this.val(value, `Choose position ${value} for ${name(code)}`, code);
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards?.length || !integer(count, 0, 0xffff) || cards.some(c => !integer(c.available, 0, 0xffff)))
      this.fail('invalid native counter allocation');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const x of rank(cards, c => Number(c.controller === 1) * 100 + Number(c.code === C.chaosField) * -10)) {
      counts[x.index] = Math.min(remaining, x.item.available!);
      remaining -= counts[x.index];
    }
    if (remaining) this.fail('insufficient counters for selection');
    return { answer: { counts }, reason: `Allocate ${count} counters`, code: this.source().code || undefined };
  }

  private sort() {
    if (!this.p.cards?.length) this.fail('missing native sort candidates');
    const source = this.source().code;
    const order = rank(this.p.cards.map(c => this.detail(c)), c => this.p.opcode === 25 ? this.searchValue(c, source) :
      c.code === C.collapserpent || c.code === C.wyverburster || c.code === C.manju ? 380 : c.code === C.ntss ? 300 : this.keep(c));
    return this.picks(order.map(x => x.index), this.p.opcode === 21 ? 'Order simultaneous effects' : 'Order cards by continuation value');
  }

  private announceValue() {
    if (!this.choices.length) this.fail('missing native announcement choices');
    if (this.p.opcode === 143) {
      const best = rank(this.choices, c => this.foes.filter(x => level(x) === Number(c.label)).length)[0];
      return this.val(best.item.value, `Declare number ${best.item.label}`);
    }
    const count = this.p.count ?? 1;
    if (!integer(count, 1, this.choices.length) || this.choices.some(x => !integer(x.value, 1) || (x.value & (x.value - 1)) !== 0))
      this.fail('invalid native race or attribute choices');
    const attribute = this.p.opcode === 141;
    const order = rank(this.choices, c => this.foes.filter(x => ((attribute ? x.attribute : x.race) ?? 0) === c.value).length);
    return this.picks(order.slice(0, count).map(c => c.index), attribute ? 'Declare attributes' : 'Declare races');
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([this.p.cards, this.p.selected, this.p.mandatory].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || this.p.card && !validCard(this.p.card))
      this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(c => !c || !integer(c.value, -0x80000000) ||
      typeof c.label !== 'string' || c.card && !validCard(c.card)) || new Set(this.choices.map(c => c.value)).size !== this.choices.length)
      this.fail('malformed native choices');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: case 30: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const scissors = this.choices.find(x => x.value === 2);
        if (!scissors) this.fail('missing native rock-paper-scissors response');
        return this.val(scissors.value, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: case 143: return this.announceValue();
      case 142: return this.declaration();
      default: this.fail('unsupported native opcode');
    }
  }
}

export class BlackLusterSoldierPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: BlackLusterSoldierDeck;
  private readonly physicalDeck: BlackLusterSoldierDeck;
  private readonly memory = new Observation();
  private readonly trace: Array<{ code?: number; reason: string; turn: number; opcode: number }> = [];
  private decisions = 0;

  constructor(deck: BlackLusterSoldierDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff))))
      throw new Error('BLS: expected physical Main, Extra and optional Side Deck passcodes');
    this.physicalDeck = { main: [...deck.main], extra: [...deck.extra], side: deck.side && [...deck.side] };
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x)))
      throw new Error('BLS: invalid visible native state');
    if (!state.prompt) return null;
    const { announceCards, ...prompt } = state.prompt;
    const view = artworkView({ ...state, prompt });
    this.memory.observe(view, history);
    const physical = new Map((announceCards ?? []).map(c => [c.code, c]));
    if (prompt.opcode === 142) {
      for (const code of this.physicalDeck.main) {
        if (!physical.has(code)) physical.set(code, { code, controller: 0, location: DECK, sequence: 0 });
      }
    }
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt, this.memory, this.deck, [...physical.values()]).answer();
    this.decisions++;
    this.trace.push({ code: decision.code, reason: decision.reason, turn: view.turn, opcode: prompt.opcode });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'bls' as const,
      turn: m.turn,
      decisions: this.decisions,
      locks: { extraThrough: m.extraLockThrough, fusionOnly: m.fusionOnly, specialMonsterEffects: m.specialEffectsLock, dominus: m.dominusLock },
      terminals: {
        protectedLink: C.soldierOfChaos,
        knightRitual: C.superSoldier,
        knightMaterials: [C.beginningKnight, C.eveningKnight],
        gaiaRemoval: C.magicalGaia,
        gaiaPiercing: SUPPORT.skyGaia,
        primiteDogmatika: [C.drill, C.punishment, C.fleur],
        bystialBranded: [C.lubellion, C.regained, C.brandedBeast],
      },
      protectedLinks: [...m.protectedLinks],
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
