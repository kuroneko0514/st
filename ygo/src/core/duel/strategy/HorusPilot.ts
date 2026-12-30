import { CardPolicy } from './SharedCardPolicy.ts';
import { spentInterruption } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import { HORUS_BODIES, horusActivation, horusSelection, horusSummon } from './SharedHorusEngine.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldFollowupValue, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectMovesFromGrave, publicEffectRevivesFromGrave, publicEffectSpecialSummons,
  publicFieldEffectAlreadyNegated, publicNegationTargetValue, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import {
  calledEffectTarget, expandFieldFirstSelection, DRAW_HAND_TRAPS, graveInterruptionTargetValue, HAND_TRAPS, isDrawTax, standardHandTrapScore,
} from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

// Canonical IDs from CARDS_MANIFEST.md and the local Chinese cards.cdb.
// The four supplied sideboards and supported optional cards use the same catalog.
export const HORUS_CARDS = {
  crescendo: 703897, // 自奏圣乐之阶
  rabbit: 1528054, // 影法师 大礼帽野兔
  phoenix: 2857636, // 梦幻崩影·凤凰
  delta: 3129133, // 引诱之Δ
  hieraticSun: 3292267, // 圣刻天龙-九神龙
  orcustKnightmare: 4055337, // 自奏圣乐·梦幻崩影
  apollousa: 4280258, // 召命之神弓-阿波罗萨
  salvation: 5611760, // 拯救的桥梁
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  photonLord: 8165596, // No.90 银河眼光子卿
  numberOne: 10666000, // No.1 感染蝇王 巴力·西卜
  duamutef: 11335209, // 荷鲁斯的祝福-多姆泰夫
  garura: 11765832, // 共命之翼 迦楼罗
  gryphon: 12067160, // 美丽的磁律机坏
  ash: 14558127, // 灰流丽
  seyfert: 15381421, // 辉光龙 赛弗特龙
  sarcophagus: 16528181, // 王之棺
  athena: 18843291, // 光道雅典娜 密涅瓦
  punishmentDragon: 19959563, // 惩戒之龙
  conquistador: 20590515, // 黄金乡的征服者
  scarlet: 20612097, // 红化血染之黄金国永生药
  cymbal: 21441617, // 自奏圣乐·谐谑曲骷髅
  eagle: 21698716, // 宝玉兽 钴尖晶鹰
  glorious: 22669793, // 贵华黄金乡之黄金国永生药
  angel: 22850702, // 混沌之双翼
  tcboo: 24207889, // 千查万别
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  spheres: 24361622, // 天球之圣刻印
  talent: 25311006, // 三战之才
  stone: 26984177, // 王墓的石壁
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  worldCrown: 27918365, // 星遗物-『星冠』
  draglubion: 28400508, // No.97 龙影神 引力子龙
  spLittleKnight: 29301450, // S：P小夜骑士
  banshee: 29423048, // 狱火班西
  minerva: 30100551, // 光道圣女 密涅瓦
  coach: 30741334, // 热血指导王 巨人教练
  galatea: 30741503, // 自奏圣乐·伽拉忒亚
  cursed: 31434645, // 被诅咒的黄金国度
  lubellion: 32731036, // 深渊之兽 赫界龙
  fenrir: 32909498, // 俱舍怒威族·芬里尔狼
  majesty: 33746252, // 威光魔人
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  regained: 34090915, // 复烙印
  unicorn: 38342335, // 梦幻崩影·独角兽
  impulse: 40366667, // 灵王的波动
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  eldlichFusion: 43143567, // 黄金乡的堕落天使
  vanity: 47084486, // 虚无魔人
  hapi: 47330808, // 荷鲁斯的先导-哈碧
  superPoly: 48130397, // 超融合
  galateaI: 48835607, // 自奏圣乐·伽拉忒亚i
  extravagance: 49238328, // 强欲而金满之壶
  blackGoat: 49299410, // 嗤笑的黑山羊
  mudragon: 54757758, // 沼地的泥龙王
  goldenLandForever: 56984514, // 永久辉煌的黄金乡
  numeron: 57314798, // No.100 源数龙
  harp: 57835716, // 自奏圣乐·嬉游曲恶魔
  wulf: 58996430, // 光道兽 沃尔夫
  dragonling: 59481082, // 光道之龙
  saronir: 60242223, // 深渊之兽 萨隆魔龙
  collapserpent: 61901281, // 暗黑龙 坍缩星蛇
  hope: 63767246, // No.38 希望魁龙 银河巨神
  garunix: 64182380, // 炎王神 大鹏不死鸟·永炎
  ipMasquerena: 65741786, // I：P百变莱娜
  crozo: 66532962, // 精灵 克罗佐
  village: 68462976, // 魔法族之里
  girsu: 69811710, // 宵星之骑士 吉尔苏
  varudras: 70636044, // 终戒超兽-武尔德拉斯
  pressuredPlanet: 71832012, // 六世坏-天魔世界
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  zombieVampire: 73082255, // 真血公 吸血鬼
  felis: 73176465, // 光道弓手 费莉丝
  setRotation: 73468603, // 舞台旋转
  striker: 73539069, // 主动撞针龙
  terraforming: 73628505, // 星球改造
  belle: 73642296, // 屋敷童
  omega: 74586817, // PSY骨架王·Ω
  qebeh: 74725513, // 荷鲁斯的加护-凯布山纳夫
  enlilgirsu: 74820316, // 宵星之骑士 恩利尔吉尔苏
  madEldlich: 74889525, // 黄金狂 黄金国巫妖
  longirsu: 76145142, // 自奏圣乐·朗吉尔苏
  tantrum: 76721030, // 暴君的暴言
  raiden: 77558536, // 光道暗杀者 莱登
  scarred: 80666118, // 红莲魔龙·右红痕
  foolish: 81439173, // 愚蠢的埋葬
  skillDrain: 82732705, // 技能抽取
  prosperity: 84211599, // 金满而谦虚之壶
  imsety: 84941194, // 荷鲁斯的荣光-伊姆塞特
  dragonsMind: 85442146, // 龙之精神
  magia: 89851827, // 圣秘之龙骑士
  babel: 90351981, // 自奏圣乐的通天塔
  zeus: 90448279, // 天霆号 阿宙斯
  typhon: 93039339, // 灾厄之星 提·丰
  huaquero: 93191801, // 黄金乡的盗墓者
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  worldWand: 93920420, // 星遗物-『星杖』
  droll: 94145021, // 小丑与锁鸟
  charge: 94886282, // 光之援军
  eldlich: 95440946, // 黄金卿 黄金国巫妖
  weiss: 96576187, // 光道恶魔 魏丝
  purges: 97045737, // 圣王的粉碎
  spider: 98978921, // 连接蜘蛛
  wyverburster: 99234526, // 辉白龙 暴源翼龙
  chaosSpace: 99266988, // 混沌领域
  blackFlame: 99307040, // 荷鲁斯之黑炎神
  protoStar: 6728559, // 大星义初始龙
  starship: 19211362, // 星义旗舰兽
  darkRuler: 54693926, // 冥王结界波
  duster: 18144506, // 鹰身女妖的羽毛扫
  lightningStorm: 14532163, // 闪电风暴
  thrust: 35269904, // 三战之号
  brandedBeast: 32756828, // 烙印之兽
  barrier: 83326048, // 次元障壁
  evenly: 15693423, // 颉颃胜负
  retaliating: 46502744, // 应战的G
  lavaGolem: 102380, // 熔岩魔神
  blizzard: 51706604, // 雪暴
  deckLockdown: 1149109, // 卡组封锁
  warning: 84749824, // 神之警告
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  soulCrossing: 15735108, // 魔法卡「灵魂交错」
  rivalry: 90846359, // 群雄割据
  summonLimit: 23516703, // 召唤限制器
  darkVirus: 54974237, // 暗之卡组破坏病毒
  waterStatue: 10963799, // 豪雨之结界像
  earthStatue: 19740112, // 干旱之结界像
  lightStatue: 46145256, // 闪光之结界像
  fireStatue: 47961808, // 业火之结界像
  windStatue: 73356503, // 烈风之结界像
  darkStatue: 84478195, // 深渊之结界像
  white: 94224458, // 白化宿命之黄金国永生药
  felgrand: 1639384, // 神龙骑士 闪耀
  enlightenment: 46186135, // 神光之龙
  judgment: 57774843, // 裁决之龙
  macro: 30241314, // 大宇宙
  shifter: 91800273, // 次元吸引者
  fissure: 81674782, // 次元的裂缝
  necrovalley: 47355498, // 王家长眠之谷
} as const;

const C = HORUS_CARDS;
const PRINTED: Readonly<Record<number, readonly [type: number, levelOrRank: number, attribute: number, race: number, attack: number, defense: number]>> = {
  [C.rabbit]: [0x4000021, 2, 16, 33554432, 1500, 0],
  [C.phoenix]: [0x4000021, 2, 4, 8, 1900, 0],
  [C.hieraticSun]: [0x800021, 8, 16, 8192, 3000, 2400],
  [C.orcustKnightmare]: [0x21, 7, 32, 32, 100, 2000],
  [C.apollousa]: [0x4000021, 4, 8, 4, -2, 0],
  [C.druiswurm]: [0x21, 6, 32, 8192, 2500, 2000],
  [C.photonLord]: [0x800021, 8, 16, 1, 2500, 3000],
  [C.numberOne]: [0x800021, 8, 32, 8, 3000, 2500],
  [C.duamutef]: [0x21, 8, 2, 16384, 0, 0],
  [C.garura]: [0x61, 6, 32, 512, 1500, 2400],
  [C.gryphon]: [0x4000021, 3, 32, 524288, 100, 0],
  [C.ash]: [0x1021, 3, 4, 16, 0, 1800],
  [C.seyfert]: [0x21, 4, 16, 8192, 1800, 0],
  [C.athena]: [0x2021, 8, 16, 4, 2800, 1800],
  [C.punishmentDragon]: [0x2000021, 8, 32, 8192, 3000, 2600],
  [C.conquistador]: [0x20004, 5, 16, 16, 500, 1800],
  [C.huaquero]: [0x20004, 5, 16, 16, 1800, 1500],
  [C.glorious]: [0x20004, 10, 16, 16, 1500, 2800],
  [C.cymbal]: [0x21, 3, 32, 32, 1200, 1500],
  [C.eagle]: [0x21, 4, 8, 512, 1400, 800],
  [C.angel]: [0x2021, 10, 32, 8, 3500, 2800],
  [C.spheres]: [0x4000021, 2, 16, 8192, 0, 0],
  [C.disPater]: [0x2021, 10, 32, 8192, 3500, 3500],
  [C.worldCrown]: [0x21, 6, 32, 32, 2000, 2000],
  [C.draglubion]: [0x800021, 8, 32, 8192, 3000, 3000],
  [C.spLittleKnight]: [0x4000021, 2, 32, 1, 1600, 0],
  [C.banshee]: [0x800021, 4, 4, 128, 1700, 600],
  [C.minerva]: [0x800021, 4, 16, 4, 2000, 800],
  [C.coach]: [0x800021, 8, 4, 1, 2800, 2000],
  [C.galatea]: [0x4000021, 2, 32, 32, 1800, 0],
  [C.lubellion]: [0x2000021, 8, 16, 8192, 2500, 3000],
  [C.fenrir]: [0x21, 7, 1, 1048576, 2400, 2400],
  [C.majesty]: [0x21, 6, 16, 8, 2400, 1000],
  [C.magnamhut]: [0x21, 6, 32, 8192, 2500, 2000],
  [C.unicorn]: [0x4000021, 3, 32, 8, 2200, 0],
  [C.fuwalos]: [0x21, 4, 8, 512, 100, 600],
  [C.eldlichFusion]: [0x61, 10, 32, 16, 1800, 2500],
  [C.vanity]: [0x21, 6, 32, 8, 2400, 1200],
  [C.hapi]: [0x21, 8, 8, 32768, 2400, 1600],
  [C.galateaI]: [0x4000021, 1, 32, 32, 0, 0],
  [C.mudragon]: [0x61, 4, 2, 8388608, 1900, 1600],
  [C.numeron]: [0x800021, 1, 16, 8192, 0, 0],
  [C.harp]: [0x21, 4, 32, 32, 1700, 1400],
  [C.wulf]: [0x2000021, 4, 16, 32768, 2100, 300],
  [C.dragonling]: [0x21, 4, 16, 8192, 1500, 1300],
  [C.saronir]: [0x21, 6, 32, 8192, 2500, 2000],
  [C.collapserpent]: [0x2000021, 4, 32, 8192, 1800, 1700],
  [C.hope]: [0x800021, 8, 16, 8192, 3000, 2500],
  [C.garunix]: [0x800021, 8, 4, 128, 3000, 2000],
  [C.ipMasquerena]: [0x4000021, 2, 32, 16777216, 800, 0],
  [C.crozo]: [0x1061, 4, 32, 2, 1000, 2800],
  [C.girsu]: [0x21, 4, 32, 32, 1800, 0],
  [C.varudras]: [0x800021, 10, 32, 8388608, 3000, 3000],
  [C.baldrake]: [0x21, 6, 32, 8192, 2500, 2000],
  [C.zombieVampire]: [0x800021, 8, 32, 16, 3000, 2800],
  [C.felis]: [0x2001021, 4, 16, 32768, 1100, 2000],
  [C.striker]: [0x4000021, 1, 32, 8192, 1000, 0],
  [C.belle]: [0x1021, 3, 1, 16, 0, 1800],
  [C.omega]: [0x2021, 8, 16, 1048576, 2800, 2200],
  [C.qebeh]: [0x21, 8, 1, 512, 2500, 2000],
  [C.enlilgirsu]: [0x4000021, 4, 32, 32, 2600, 0],
  [C.madEldlich]: [0x61, 10, 16, 16, 3800, 3500],
  [C.longirsu]: [0x4000021, 3, 32, 32, 2500, 0],
  [C.raiden]: [0x1021, 4, 16, 1, 1700, 1000],
  [C.scarred]: [0x2021, 8, 32, 8192, 3000, 2500],
  [C.imsety]: [0x21, 8, 32, 2, 3000, 1800],
  [C.magia]: [0x61, 8, 16, 8192, 3000, 1500],
  [C.zeus]: [0x800021, 12, 16, 32, 3000, 3000],
  [C.typhon]: [0x800021, 12, 32, 8, 2900, 2900],
  [C.dingirsu]: [0x800021, 8, 32, 32, 2600, 2100],
  [C.worldWand]: [0x21, 8, 32, 32, 500, 2500],
  [C.droll]: [0x21, 1, 8, 2, 0, 0],
  [C.eldlich]: [0x21, 10, 16, 16, 2500, 2800],
  [C.weiss]: [0x1021, 4, 16, 8, 0, 1700],
  [C.spider]: [0x4000021, 1, 1, 16777216, 1000, 0],
  [C.wyverburster]: [0x2000021, 4, 16, 8192, 1700, 1800],
  [C.blackFlame]: [0x21, 8, 4, 8192, 3000, 1800],
  [C.protoStar]: [0x2000021, 11, 32, 8388608, 2500, 3000],
  [C.starship]: [0x21, 2, 4, 128, 1100, 200],
  [C.retaliating]: [0x21, 4, 1, 2048, 1400, 1400],
  [C.lavaGolem]: [0x2000021, 8, 4, 8, 3000, 2500],
  [C.purulia]: [0x21, 4, 2, 64, 100, 600],
  [C.waterStatue]: [0x21, 4, 2, 64, 1000, 1000],
  [C.earthStatue]: [0x21, 4, 1, 256, 1000, 1000],
  [C.lightStatue]: [0x21, 4, 16, 4, 1000, 1000],
  [C.fireStatue]: [0x21, 4, 4, 128, 1000, 1000],
  [C.windStatue]: [0x21, 4, 8, 512, 1000, 1000],
  [C.darkStatue]: [0x21, 4, 32, 8, 1000, 1000],
  [C.felgrand]: [0x800021, 8, 16, 1, 2800, 1800],
  [C.enlightenment]: [0x61, 10, 16, 8192, 3000, 3000],
  [C.judgment]: [0x2000021, 8, 16, 8192, 3000, 2600],
  [C.shifter]: [0x21, 6, 32, 2, 1200, 2200],
};

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { FACE_UP, ATTACK, DEFENSE } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, FUSION = 0x40, TUNER = 0x1000;
const SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const EARTH = 1, WATER = 2, FIRE = 4, WIND = 8, LIGHT = 16, DARK = 32;
const SPELLCASTER = 2, ZOMBIE = 16, MACHINE = 32, DRAGON = 8192;
const STANDBY = 0x02, MP1 = 0x04, BATTLE_START = 0x08, BATTLE_END = 0x80, MP2 = 0x100, END = 0x200;
const NATIVE_TRIGGER_CONFIRM = 221;
const BLOCK = -1000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505,
  add: 506, recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512,
  xyz: 513, face: 514, detach: 519, tribute: 531, link: 533, attack: 549, operate: 574,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const named = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const nameOf = (code: number) => named.get(code) ? `${named.get(code)} (${code})` : String(code);
// Nightmare Pain's attack restriction uses the Yubel archetype, including
// Phantom's secondary set code. Only the original form and its evolutions burn on contact.
const NIGHTMARE_PAIN = 65261141;
const YUBEL_MONSTERS = codes(78371393, 4779091, 31764700, 47172959, 80453041, 90829280);
const YUBEL_CONTACT_BURN = codes(78371393, 4779091, 31764700, 47172959);
const WORLD_LEGACY_TOKEN = C.girsu + 1;
const EQUIPPED_REFLECTORS = codes(6327734, 18377261, 54862960);
const HORUS_NAMES = codes(...HORUS_BODIES, C.blackFlame);
const ORCUST = codes(C.girsu, C.harp, C.orcustKnightmare, C.cymbal, C.galateaI, C.galatea, C.longirsu, C.enlilgirsu, C.dingirsu);
const ORCUST_LINK = codes(C.galateaI, C.galatea, C.longirsu, C.enlilgirsu);
const ORCUST_LOCK = codes(C.harp, C.orcustKnightmare, C.cymbal, C.worldWand);
const ORCUST_MILL = codes(C.harp, C.orcustKnightmare, C.cymbal, C.worldWand, C.girsu, C.worldCrown, C.babel, C.crescendo);
const ON_FIELD_ENGINES = codes(C.dragonling, C.girsu, C.zombieVampire, C.coach, C.minerva, C.athena);
const DELTA_PAYOFFS = codes(C.spider, C.eldlichFusion, C.rabbit);
const LIGHTSWORN = codes(C.dragonling, C.weiss, C.raiden, C.felis, C.wulf, C.minerva, C.athena);
const BYSTIAL = codes(C.magnamhut, C.druiswurm, C.saronir, C.baldrake);
const GOLD_MONSTERS = codes(C.eldlich, C.madEldlich, C.eldlichFusion);
const GOLD_LAND = codes(C.conquistador, C.huaquero, C.goldenLandForever);
const ELIXIRS = codes(C.scarlet, C.white, C.glorious);
const STATUES = codes(C.waterStatue, C.earthStatue, C.lightStatue, C.fireStatue, C.windStatue, C.darkStatue);
const FLOODGATES = codes(C.skillDrain, C.tcboo, C.rivalry, C.summonLimit, C.tantrum, C.deckLockdown);
const TRAPS = codes(...FLOODGATES, ...GOLD_LAND, C.scarlet, C.glorious, C.impulse, C.purges, C.dragonsMind,
  C.crescendo, C.blackGoat, C.salvation, C.evenly, C.barrier, C.warning, C.brandedBeast, C.darkVirus);
const FIELDS = codes(C.stone, C.village, C.pressuredPlanet, C.delta, C.babel, C.necrovalley);
const QUICK = codes(C.droplet, C.superPoly, C.called, C.white, C.blizzard, C.soulCrossing);
const COUNTERS = codes(C.photonLord, C.hope, C.varudras, C.apollousa, C.disPater, C.felgrand,
  C.spheres, C.crescendo, C.goldenLandForever, C.dragonsMind, C.warning, C.blizzard);
const BOSSES = codes(C.majesty, C.vanity, ...STATUES, C.dingirsu, C.madEldlich, C.zeus, C.typhon,
  C.hieraticSun, C.varudras, C.photonLord, C.hope, C.disPater, C.ipMasquerena, C.apollousa,
  C.spheres, C.galatea, C.enlilgirsu, C.garunix, C.enlightenment, C.felgrand, C.gryphon);
const FUSION_SOURCES = codes(C.superPoly);
const NON_MATERIAL = codes(C.droplet, C.sarcophagus, C.imsety, C.stone, C.seyfert, C.athena, C.hapi,
  C.crescendo, C.eldlich, C.enlilgirsu, C.longirsu, C.spLittleKnight, C.garunix, C.minerva, C.prosperity,
  C.salvation, C.blackFlame, C.evenly, C.tcboo, C.rivalry, C.blackGoat, C.dingirsu, C.regained);

export type HorusDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  tribute?: number; specialSummoned?: boolean; direct?: boolean;
  equipped?: boolean; equipTarget?: PublicTarget; equippedTo?: PublicTarget; forced?: boolean; description?: number; alias?: number;
  available?: number; parameter?: number; attribute?: number; race?: number; status?: number;
  overlays?: number[]; setcode?: number | string;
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
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { negated?: boolean; resolved?: boolean; fromHand?: boolean; impermColumn?: number; targets?: PublicTarget[]; darkMachineOath?: boolean };
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc: number };

const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level || PRINTED[c.code]?.[1] || 0;
const attr = (c: Card) => c.attribute || PRINTED[c.code]?.[2] || 0;
const race = (c: Card) => c.race || PRINTED[c.code]?.[3] || 0;
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || (TRAPS.has(c.code) ? TRAP : named.has(c.code) ? SPELL : 0);
const monster = (c: Card) => !!(type(c) & MONSTER);
const onField = (c: Card) => c.location === MZ || c.location === SZ;
const boss = (c: GuardrailCard) => BOSSES.has(c.code);
const sameSlot = (a: Card, b: Card) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const effectId = (code: number, index: number) => code * 16 + index;
const effectIndex = (code: number, desc: number) => Math.floor(desc / 16) === code ? desc % 16 : -1;
const choiceDesc = (o: Choice) => o.descriptionId ?? o.card?.description ?? 0;
const optionDesc = (o: Choice) => {
  // The replay view enriches descriptionId. The live wire view still has a decimal label.
  const raw = o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : 0);
  return Number.isInteger(raw) && raw >= 0 && raw <= 0xffffffff ? artworkDescription(raw) : 0;
};
const token = (c: Card) => c.code === WORLD_LEGACY_TOKEN || !!(type(c) & TOKEN);
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function printed(c: Card): Card {
  const data = PRINTED[c.code];
  return { ...c, type: type(c), level: c.level ?? data?.[1], attribute: c.attribute || data?.[2],
    race: c.race || data?.[3], attack: c.attack ?? data?.[4], defense: c.defense ?? data?.[5] };
}
const candidate = (code: number, location: number): Card => printed({ code, location, controller: 0, sequence: 0 });
const usedKey = (code: number, location: number, index: number) => `${code}:${location}:${index}`;

class Memory {
  turn = -1;
  cursor = 0;
  hint = 0;
  redirectThrough = -1;
  chain: Chain[] = [];
  solving = 0;
  intent?: Intent;
  lastAttacker?: Card;
  hapiTargets: Card[] = [];
  used = new Map<string, number>();
  coffinMills = 0;
  revived = new Set<number>();
  readonly taxes: number[] = [];
  readonly equips = new Map<string, PublicTarget>();
  readonly specialSlots = new Set<string>();
  taxDraws = 0;
  readonly impermColumns = new Set<number>();
  private readonly summonOrigins = new Map<string, number>();
  private normalSummon?: { opcode: number; address: PublicTarget };
  private specialSummons = new Map<string, {
    code: number; controller: number; tax: number; revived: boolean; typhon: boolean;
  }>();
  readonly attacked = new Set<number>();
  noDirect = false;

  taxFor(origin: number) {
    if (this.searchLocked) return 0;
    return this.taxes.filter(code => code === HAND_TRAPS.maxx ||
      code === DRAW_HAND_TRAPS.purulia && origin === HAND ||
      code === DRAW_HAND_TRAPS.fuwalos && (origin === DECK || origin === EXTRA) ||
      code === DRAW_HAND_TRAPS.nyalus && (origin === GY || origin === BANISHED)).length;
  }
  summoned = [0, 0];
  darkOnly = false;
  private resolvedDarkMachineOath = false;
  get darkMachineOnly() { return this.resolvedDarkMachineOath || this.chain.some(link => link.darkMachineOath); }
  zombieOnly = false;
  summonLocked = false;
  damageHalved = false;
  drawLocked = false;
  searchLocked = false;
  effectLocks = 0;
  lastOpponentMoveToGrave = 0;
  lastSummon?: { code: number; controller: number };
  numberOneSummonSequence?: number;
  draglubionAttacker?: { code: number; sequence: number };
  draglubionLethal = false;
  superPolyMaterials: Card[] = [];
  trace: Trace[] = [];
  decisions = 0;

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('HorusPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const firstTurn = state.turn - batch.filter(message => message.opcode === 40).length;
    if (firstTurn !== this.turn) {
      this.turn = firstTurn;
      this.resetTurn();
    }
    this.hint = 0;
    for (const message of batch) {
      const raw = message.raw;
      if (message.opcode === 2 && raw.length === 14) {
        const bytes = Uint8Array.from(raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
        const value = new DataView(bytes.buffer).getUint32(3, true);
        if (bytes[1] === 3 && bytes[2] === 0) this.hint = value;
        const link = this.chain.find(c => c.chainIndex === this.solving);
        if (bytes[1] === 11 && link?.code === HAND_TRAPS.imperm && !link.negated &&
          link.location === SZ && link.sequence < 5 && value === 1 << (8 + link.sequence))
          link.impermColumn = link.controller === 0 ? link.sequence : 4 - link.sequence;
      }
      if ([50, 60, 62, 64, 83, 93, 95, 110].includes(message.opcode)) {
        const bytes = Uint8Array.from(raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
        const address = (at: number) => ({ controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] });
        if (message.opcode === 83) {
          if (bytes.length < 2 || bytes.length !== 2 + 4 * bytes[1]) throw new Error('HorusPilot: malformed target group');
          const link = this.chain.find(c => c.chainIndex === this.solving) ?? this.chain.at(-1);
          if (link) {
            const targets = link.targets ??= [];
            for (let at = 2; at < bytes.length; at += 4) {
              const target = address(at);
              if (!targets.some(t => slot(t) === slot(target))) targets.push(target);
            }
          }
        }
        if ((message.opcode === 60 || message.opcode === 64) && bytes.length >= 9 && bytes[5] < 2)
          this.normalSummon = { opcode: message.opcode, address: address(5) };
        if (message.opcode === 93 || message.opcode === 95) {
          const expected = message.opcode === 93 ? 9 : 5;
          if (bytes.length !== expected) throw new Error(`HorusPilot: malformed equip packet ${message.opcode}`);
          if (message.opcode === 93) this.equips.set(slot(address(1)), address(5));
          else this.equips.delete(slot(address(1)));
        }
        if (message.opcode === 50 && bytes.length === 17) {
          const from = slot(address(5));
          this.equips.delete(from);
          if (bytes[6] === MZ && slot(address(9)) !== from) {
            this.specialSummons.delete(from);
            if (this.normalSummon && slot(this.normalSummon.address) === from) this.normalSummon = undefined;
          }
          if (bytes[6] === MZ && bytes[5] === 0 && slot(address(9)) !== from) this.attacked.delete(bytes[7]);
          // Graveyards are ordered piles. A removed card invalidates its own target
          // and shifts addresses of cards that remain in the same graveyard.
          for (const link of this.chain) {
            if (!link.targets) continue;
            link.targets = link.targets.filter(t => t.location !== GY || slot(t) !== from).map(t => {
              if (t.location !== GY) return t;
              let sequence = t.sequence;
              if (bytes[6] === GY && t.controller === bytes[5] && sequence > bytes[7]) sequence--;
              if (bytes[10] === GY && t.controller === bytes[9] && sequence >= bytes[11]) sequence++;
              return { ...t, sequence };
            });
          }
          const wasSpecial = this.specialSlots.delete(from);
          if (wasSpecial && bytes[6] === MZ && bytes[10] === MZ) this.specialSlots.add(slot(address(9)));
          for (const [equip, target] of this.equips) if (slot(target) === from) this.equips.delete(equip);
        }
        if (message.opcode === 50 && bytes.length === 17 && bytes[10] === MZ && bytes[6] !== MZ)
          this.summonOrigins.set(`${bytes[9]}:${bytes[11]}`, bytes[6]);
        if (message.opcode === 62 && bytes.length >= 9) {
          const code = artworkCode(new DataView(bytes.buffer).getUint32(1, true) & 0x7fffffff);
          const key = `${bytes[5]}:${bytes[7]}`;
          const intent = this.intent?.kind === 'summon' && this.intent.card.code === code ? this.intent.card : undefined;
          const origin = this.summonOrigins.get(key) ?? intent?.location ?? 0;
          const own = bytes[5] === 0;
          if (bytes[5] < 2 && bytes[6] === MZ) this.specialSummons.set(slot(address(5)), {
            code, controller: bytes[5], tax: own ? this.taxFor(origin) : 0,
            revived: own && HORUS_BODIES.has(code) && origin === GY,
            typhon: own && code === C.typhon && origin === EXTRA,
          });
          if (own && this.chain.some(c => c.chainIndex === this.solving && c.controller === 0 && c.code === C.draglubion))
            this.draglubionAttacker = { code, sequence: bytes[7] };
          if (own && code === C.numberOne) this.numberOneSummonSequence = bytes[7];
          this.summonOrigins.delete(key);
        }
        if (message.opcode === 110 && bytes.length >= 9 && bytes[1] === 0) {
          this.attacked.add(bytes[3]);
          this.lastAttacker = state.cards.find(c => c.controller === 0 && c.location === MZ && c.sequence === bytes[3]) ?? this.lastAttacker;
        }
      }
      if (this.normalSummon && message.opcode === this.normalSummon.opcode + 1) {
        this.summoned[this.normalSummon.address.controller]++;
        this.normalSummon = undefined;
      }
      if (message.opcode === 63) {
        const group = [...this.specialSummons.values()];
        for (const controller of new Set(group.map(c => c.controller))) this.summoned[controller]++;
        this.lastSummon = group.at(-1);
        for (const [key, summoned] of this.specialSummons) {
          this.specialSlots.add(key);
          if (summoned.revived) this.revived.add(summoned.code);
          if (summoned.typhon) this.summonLocked = true;
          if (summoned.controller === 0 && this.intent?.kind === 'summon' && this.intent.card.code === summoned.code)
            this.intent = undefined;
        }
        this.taxDraws += Math.max(0, ...group.map(c => c.tax));
        this.specialSummons.clear();
      }
      if (message.opcode === 41) this.numberOneSummonSequence = undefined;
      if (message.opcode !== 62)
        for (const event of parseNativeMessages([message])) this.observeEvent(event, message.opcode);
    }
    this.cursor = history.length;
  }

  private observeEvent(event: ParsedNativeEvent, opcode: number) {
    switch (event.kind) {
      case 'new_turn':
        this.turn++;
        this.resetTurn();
        break;
      case 'chain_end':
        this.resolvedDarkMachineOath ||= this.chain.some(link => link.darkMachineOath);
        this.chain = [];
        this.draglubionLethal = false;
        this.superPolyMaterials = [];
        this.solving = 0;
        this.intent = undefined;
        this.hapiTargets = [];
        break;
      case 'chaining': {
        const fromHand = event.location === HAND ||
          (event.controller === 0 && this.intent?.kind === 'activate' &&
            this.intent.card.code === event.code && this.intent.card.location === HAND);
        const darkMachineOath = event.controller === 0 && event.code === C.crescendo && event.location === GY;
        this.chain.push({ ...event, fromHand, darkMachineOath });
        if (event.controller === 0 && event.code === C.numberOne &&
            event.sequence === this.numberOneSummonSequence && effectIndex(event.code, event.desc) === 1)
          this.numberOneSummonSequence = undefined;
        const key = usedKey(event.code, event.location, effectIndex(event.code, event.desc));
        if (event.controller === 0) this.used.set(key, (this.used.get(key) ?? 0) + 1);
        const intent = this.intent;
        if (event.controller === 0 && event.code === C.sarcophagus && intent?.kind === 'activate' &&
          intent.card.code === C.sarcophagus && intent.card.location === SZ && face(intent.card) &&
          effectIndex(event.code, event.desc) !== 1) this.coffinMills++;
        if (this.intent?.kind === 'activate' && this.intent.card.code === event.code && event.controller === 0) this.intent = undefined;
        break;
      }
      case 'chain_solving':
        this.solving = event.chainIndex;
        break;
      case 'chain_negated': {
        const entry = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (entry) {
          entry.negated = true;
          if (opcode === 75) entry.darkMachineOath = false;
        }
        break;
      }
      case 'chain_solved': {
        const entry = this.chain.find(c => c.chainIndex === (event.chainIndex || this.solving));
        if (entry && !entry.negated && !entry.resolved) this.resolve(entry);
        if (entry) entry.resolved = true;
        this.solving = 0;
        break;
      }
      case 'move':
        if (event.newController === 1 && event.newLocation === GY) this.lastOpponentMoveToGrave = event.code;
        break;
    }
  }

  private resetTurn() {
    this.chain = [];
    this.solving = 0;
    this.intent = undefined;
    this.lastAttacker = undefined;
    this.hapiTargets = [];
    this.used.clear();
    this.coffinMills = 0;
    this.revived.clear();
    this.taxes.length = 0;
    this.taxDraws = 0;
    this.draglubionAttacker = undefined;
    this.impermColumns.clear();
    this.summonOrigins.clear();
    this.lastSummon = undefined;
    this.numberOneSummonSequence = undefined;
    this.lastOpponentMoveToGrave = 0;
    this.summoned = [0, 0];
    this.darkOnly = this.resolvedDarkMachineOath = this.zombieOnly = this.summonLocked = false;
    this.normalSummon = undefined;
    this.specialSummons.clear();
    this.draglubionLethal = this.noDirect = false;
    this.superPolyMaterials = [];
    this.attacked.clear();
    this.damageHalved = false;
    this.drawLocked = this.searchLocked = false;
  }

  private resolve(entry: Chain) {
    if (entry.code === C.droll) this.searchLocked = this.drawLocked = true;
    if (entry.code === C.shifter) this.redirectThrough = this.turn + 1;
    if (entry.impermColumn !== undefined) this.impermColumns.add(entry.impermColumn);
    if (entry.controller === 1) {
      if (isDrawTax(entry.code)) this.taxes.push(entry.code);
      return;
    }
    if (entry.location === GY && ORCUST_LOCK.has(entry.code) && !(entry.code === C.worldWand && effectIndex(entry.code, entry.desc) === 0))
      this.darkOnly = true;
    if (entry.location !== GY && (entry.code === C.scarlet || entry.code === C.white)) this.zombieOnly = true;
    if (entry.code === C.draglubion) this.summonLocked = true;
    if (entry.code === C.spLittleKnight && effectIndex(entry.code, entry.desc) !== 1) this.noDirect = true;
    if (entry.code === C.prosperity) this.damageHalved = true;
    if (entry.code === C.prosperity || entry.code === C.extravagance) this.drawLocked = true;
    if (entry.fromHand && entry.code === C.impulse) this.effectLocks |= LIGHT | EARTH | WIND;
    if (entry.fromHand && entry.code === C.purges) this.effectLocks |= DARK | WATER | FIRE;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly gy: Card[];
  private readonly banished: Card[];
  private readonly extra: Card[];
  private readonly library: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGy: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly battle: boolean;
  private readonly main: boolean;
  private readonly grave: boolean;
  private readonly draws: boolean;
  private readonly searches: boolean;
  private readonly stun: boolean;
  private readonly gold: boolean;
  private readonly orcust: boolean;
  private readonly lightsworn: boolean;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly history: Memory, deck: HorusDeck) {
    this.cards = state.cards.map(printed);
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.gy = zone(GY);
    this.banished = zone(BANISHED);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGy = zone(GY, 1);
    this.library = this.remaining(zone(DECK), deck.main, DECK);
    this.extra = this.remaining(zone(EXTRA), deck.extra, EXTRA);
    this.ownTurn = state.turnPlayer === 0;
    this.battle = state.phase >= BATTLE_START && state.phase <= BATTLE_END;
    this.main = this.ownTurn && (state.phase === MP1 || state.phase === MP2);
    this.grave = ![C.macro, C.fissure].some(code => this.live(code)) &&
      history.redirectThrough < state.turn;
    this.draws = !history.drawLocked;
    this.searches = !history.searchLocked && !this.live(C.deckLockdown);
    this.stun = deck.main.some(code => code === C.vanity || code === C.majesty || STATUES.has(code));
    this.gold = deck.main.includes(C.eldlich);
    this.orcust = deck.main.some(code => ORCUST_LOCK.has(code));
    this.lightsworn = deck.main.some(code => LIGHTSWORN.has(code));
    const chains: PublicEffect[] = history.chain.filter(c => !c.resolved && !c.negated).map(c => ({
      card: c.code, owner: c.controller, sequence: c.sequence, location: c.location,
      description: c.desc, targets: c.targets, effect: Math.max(0, effectIndex(c.code, c.desc)), key: String(c.chainIndex),
    }));
    this.frame = { cards: this.cards, chains, used: new Set(history.used.keys()), turn: state.turn,
      turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(known: Card[], list: readonly number[], location: number) {
    const count = this.state.counts?.[0]?.[String(location)];
    if (count === 0 || known.length && (count === undefined || count === known.length)) return known;
    const seen = new Map<number, number>();
    const extra = location === EXTRA;
    for (const c of this.cards) {
      if (c.controller === 0 && c.location !== DECK && c.location !== EXTRA &&
        !!(type(c) & EXTRA_TYPES) === extra) seen.set(c.code, (seen.get(c.code) ?? 0) + 1);
      for (const material of c.overlays ?? []) {
        if (!!(PRINTED[material]?.[0] & EXTRA_TYPES) === extra)
          seen.set(material, (seen.get(material) ?? 0) + 1);
      }
    }
    return list.filter(code => {
      const n = seen.get(code) ?? 0;
      seen.set(code, n - 1);
      return n <= 0;
    }).map(code => candidate(code, location));
  }

  private detail(c: Card) {
    return printed(publicSelectionDetails(c, this.cards));
  }

  private live(code: number, controller?: number) {
    return this.cards.some(c => c.code === code && onField(c) && face(c) && !disabled(c) &&
      (controller === undefined || c.controller === controller));
  }

  private coffin() {
    return this.live(C.sarcophagus, 0) || this.live(C.stone, 0) ||
      this.backrow.some(c => c.alias === C.sarcophagus && face(c) && !disabled(c));
  }

  private inDeck(code: number) { return this.library.some(c => c.code === code); }
  private inHand(code: number) { return this.hand.some(c => c.code === code); }
  private ownCode(cards: readonly Card[], code: number) { return cards.some(c => c.code === code); }
  private enemyCards() { return [...this.foes, ...this.foeBackrow]; }
  private enemyChain() {
    const last = this.frame.chains.at(-1);
    return last?.owner === 1 && !publicFieldEffectAlreadyNegated(last, this.cards) ? last : undefined;
  }
  private graveTarget(c: Card, source: number) {
    const enemy = this.frame.chains.findLast(e => e.owner === 1);
    if (!enemy || publicFieldEffectAlreadyNegated(enemy, this.cards) ||
      !enemy.targets?.some(target => slot(target) === slot(c))) return false;
    return source === C.called ? c.controller === 1 && monster(c) && publicEffectRevivesFromGrave(enemy) :
      source === C.huaquero || BYSTIAL.has(source) && monster(c) && !!(attr(c) & (LIGHT | DARK));
  }

  private used(code: number, location: number, index = -1) {
    return this.history.used.get(usedKey(code, location, index)) ?? 0;
  }

  private canSummon(c: Card) {
    if (this.history.summonLocked || this.live(C.vanity)) return false;
    const a = attr(c), r = race(c);
    if (((this.history.darkOnly || this.history.darkMachineOnly) && a && a !== DARK) ||
      (this.history.darkMachineOnly && r && r !== MACHINE) || (this.history.zombieOnly && r && r !== ZOMBIE)) return false;
    if (this.live(C.summonLimit) && this.history.summoned[0] >= 2) return false;
    const statue = this.cards.find(x => x.location === MZ && STATUES.has(x.code) && face(x) && !disabled(x));
    return !statue || !a || a === attr(statue);
  }

  private horusReady(code: number) {
    return HORUS_BODIES.has(code) && this.gy.some(c => c.code === code) &&
      !this.ownCode(this.board, code) && !this.history.revived.has(code) && this.canSummon(candidate(code, GY)) &&
      !this.live(C.necrovalley);
  }

  private horusMills() {
    if (this.live(C.necrovalley)) return [];
    return this.library.filter(c => HORUS_BODIES.has(c.code) && !this.ownCode([...this.gy, ...this.board], c.code) &&
      !this.history.revived.has(c.code) && this.canSummon(c));
  }

  private level8s() {
    return this.board.filter(c => face(c) && level(c) === 8 && !(type(c) & (XYZ | LINK))).length;
  }

  private deckSize() { return this.state.counts?.[0]?.[String(DECK)] ?? this.library.length; }
  private goldUp() { return this.board.some(c => face(c) && GOLD_MONSTERS.has(c.code)); }
  private eldlichNameUp() {
    return this.board.some(c => face(c) && (c.code === C.eldlich || c.code === C.madEldlich && !disabled(c) && !this.live(C.skillDrain)));
  }
  private hasStarter() {
    return this.coffin() || this.inHand(C.sarcophagus) || this.inHand(C.stone) || this.inHand(C.imsety) ||
      this.inHand(C.girsu) || this.inHand(C.charge) || this.inHand(C.delta) || this.inHand(C.cursed);
  }
  private orcustReady() {
    return this.gy.some(c => ORCUST_LOCK.has(c.code) && !(this.used(c.code, GY, 0) || this.used(c.code, GY, 1) || this.used(c.code, GY)));
  }

  private retain(c: Card): number {
    if (c.code === C.sarcophagus) return this.live(C.sarcophagus, 0) ? 40 : 185;
    if (c.code === C.imsety) return !this.live(C.sarcophagus, 0) && !this.inHand(C.sarcophagus) && this.inDeck(C.sarcophagus) ? 175 : 65;
    if (c.code === C.stone) return this.coffin() ? 55 : 165;
    if (c.code === C.babel) return this.live(c.code, 0) ? 45 : 155;
    if (c.code === C.fuwalos || c.code === C.purulia) return this.board.length || this.backrow.length ? 35 : 110;
    if (GENERIC_HANDTRAPS.has(c.code) || COUNTERS.has(c.code)) return 120;
    if (FLOODGATES.has(c.code)) return 130;
    if (c.code === C.eldlich || c.code === C.girsu || c.code === C.charge || c.code === C.dragonling ||
      c.code === C.raiden || c.code === C.weiss || c.code === C.fenrir || c.code === C.scarlet || c.code === C.delta) return 145;
    if (c.code === C.superPoly || c.code === C.droplet || c.code === C.called) return 125;
    return 75;
  }

  private fodder(c: Card): number {
    if (c.controller === 1) return this.removal(c, 'send');
    if (c.location === OVERLAY || c.location & OVERLAY) {
      if (HORUS_BODIES.has(c.code) && !this.history.revived.has(c.code)) return 160;
      if (ORCUST_LOCK.has(c.code)) return 145;
      return 90 - this.retain(c) / 5;
    }
    const duplicate = this.hand.filter(x => x.code === c.code).length > 1;
    if (c.code === C.salvation && this.inDeck(C.eagle) && this.library.some(x => FIELDS.has(x.code))) return 190;
    if (HORUS_BODIES.has(c.code) && !this.ownCode([...this.gy, ...this.board], c.code) &&
      !this.history.revived.has(c.code) && this.canSummon(c) &&
      (c.code !== C.imsety || this.coffin() || this.inHand(C.sarcophagus) || duplicate)) return 175;
    if (c.code === C.eldlich && !this.ownCode(this.gy, c.code)) return 168;
    if (c.code === C.harp || c.code === C.orcustKnightmare) return this.ownCode(this.gy, c.code) ? 85 : 170;
    if (c.code === C.cymbal || c.code === C.worldWand) return this.ownCode(this.gy, c.code) ? 80 : 143;
    if (c.code === C.cursed && c.location === SZ) return 170;
    if (c.code === C.saronir && (this.inDeck(C.lubellion) || this.inDeck(C.regained))) return 157;
    if (c.code === C.lubellion && c.location === HAND) return 25;
    if (c.code === C.blackGoat || c.code === C.huaquero || c.code === C.regained ||
      c.code === C.dragonsMind || c.code === C.conquistador) return 130;
    if (c.code === C.scarlet && !this.goldUp()) return 12;
    if (c.code === C.felis || c.code === C.wulf) return 120;
    if (duplicate) return 125 - this.retain(c) / 3;
    return 125 - this.retain(c);
  }

  private removal(c: Card, mode: RemovalMode, targeted = false) {
    return publicFieldRemovalValue(c, undefined, { ...this.frame, mode, targeted });
  }

  private needR8() {
    return this.extra.some(c => type(c) & XYZ && PRINTED[c.code]?.[1] === 8 && this.canSummon(c));
  }

  private hasCoffinAccess() {
    return this.coffin() || this.inHand(C.sarcophagus) || this.inHand(C.stone);
  }

  private horusContext() {
    return {
      graveAvailable: this.grave, drawLocked: !this.draws, allowExtend: !this.history.summonLocked && !this.live(C.vanity),
      reserveEmptyField: this.main && this.board.length === 0 && this.inHand(C.fenrir) && this.canSummon(candidate(C.fenrir, HAND)),
      ownValue: (c: { code: number }) => this.retain(candidate(c.code, HAND)),
    };
  }

  private floodgate(code: number) {
    if (this.live(code, 0) || (!this.ownTurn && this.state.phase === END)) return BLOCK;
    const opponent = this.enemyChain();
    const threats = this.foes.filter(c => face(c) && !disabled(c));
    const own = this.board.filter(face);
    const enemyFieldEffect = opponent?.location === MZ && this.threat() >= 65;
    const ownMonsterEngine = own.some(c => !disabled(c) && (boss(c) ||
      ON_FIELD_ENGINES.has(c.code)));
    if (code === C.skillDrain) {
      if ((this.state.lp[0] ?? 0) <= 1000 || this.live(C.majesty) || ownMonsterEngine && this.threat() < 105) return BLOCK;
      return enemyFieldEffect || (!this.ownTurn && threats.length >= 2 && !ownMonsterEngine) ? 212 : BLOCK;
    }
    if (code === C.tantrum) {
      if (this.live(C.majesty) || this.history.chain.some(c => c.controller === 0 && c.location === MZ)) return BLOCK;
      const fuel = own.filter(c => !boss(c) && (!this.goldUp() || c.code !== C.eldlich));
      if (fuel.length < 2 || this.ownTurn) return BLOCK;
      return threats.length >= 2 || enemyFieldEffect ? 174 : BLOCK;
    }
    if (code === C.summonLimit)
      return !this.ownTurn && this.history.summoned[1] >= 2 ? 214 : BLOCK;
    if (code === C.deckLockdown)
      return this.main && !this.hasCoffinAccess() && !this.inHand(C.girsu) && !this.inHand(C.charge) && !this.inHand(C.imsety) ? 17 : BLOCK;
    const ownRaces = new Set(own.map(race).filter(Boolean));
    const enemyRaces = new Set(threats.map(race).filter(Boolean));
    const sameRace = code === C.tcboo;
    if (sameRace ? ownRaces.size < own.filter(c => race(c)).length : ownRaces.size > 1) return BLOCK;
    const cutsBoard = sameRace ? enemyRaces.size < threats.filter(c => race(c)).length : enemyRaces.size > 1;
    const conflictsWithFollowup = this.gy.some(c => this.horusReady(c.code) && own.length > 0 &&
      (sameRace ? ownRaces.has(race(c)) : !ownRaces.has(race(c))));
    if (this.ownTurn && (!cutsBoard || conflictsWithFollowup)) return BLOCK;
    return cutsBoard ? 226 : !this.ownTurn && threats.length > 0 && !conflictsWithFollowup ? 130 : BLOCK;
  }

  private threat() {
    const enemy = this.enemyChain();
    return enemy ? assessPublicEffect(enemy, this.frame).priority : 0;
  }

  private backrowRoom() { return this.backrow.filter(c => c.sequence < 5).length < 5; }
  private monsterRoom() { return this.board.filter(c => c.sequence < 5).length < 5; }

  private goodRemoval(mode: RemovalMode, targeted = false) {
    return Math.max(0, ...this.enemyCards().map(c => this.removal(c, mode, targeted)));
  }

  private dingirsuRemoval() {
    return Math.max(0, ...this.enemyCards().filter(c => !token(c)).map(c => this.removal(c, 'send')));
  }

  private bansheeTarget() {
    return this.library.some(c => race(c) === 128 && (!this.inHand(c.code) || c.code === C.starship && this.grave));
  }

  private hasBabelAccess() { return this.inHand(C.babel) || this.backrow.some(c => c.code === C.babel); }
  private keepOrcustLink() {
    return !this.used(C.crescendo, SZ) && !this.used(C.crescendo, SZ, 0) && (this.backrow.some(c => c.code === C.crescendo && !disabled(c) && !this.history.impermColumns.has(c.sequence)) ||
      this.main && this.backrowRoom() && this.inHand(C.crescendo)) &&
      this.board.filter(c => ORCUST_LINK.has(c.code) && face(c)).length < 2;
  }

  private liveSpell(c: Card) { return c.location === SZ && face(c); }

  private delayedLightLine() {
    if (!this.ownTurn || this.history.darkOnly || this.history.darkMachineOnly) return false;
    const possibleR8 = this.needR8() && this.level8s() + new Set(this.gy.filter(c => this.horusReady(c.code)).map(c => c.code)).size >= 2;
    return possibleR8 && this.extra.some(c => (c.code === C.photonLord || c.code === C.hope) && this.canSummon(c)) &&
      this.hasCoffinAccess() && !this.live(C.skillDrain);
  }

  private canMill(count: number) { return this.grave && this.deckSize() > count; }

  private zeusWorth(host: Card) {
    return zeusGain(this.cards, host, x => boss(x) && !disabled(x) ? 100 : this.fodder(x) > 140 ? 28 : 57) >= 54;
  }

  private wipeWorth(source: number, monstersOnly: boolean) {
    const enemy = monstersOnly ? this.foes : this.enemyCards();
    const ours = monstersOnly ? this.board : [...this.board, ...this.backrow];
    const gain = enemy.reduce((sum, c) => sum + Math.max(0, this.removal(c, 'send')), 0);
    const loss = ours.filter(c => c.code !== source).reduce((sum, c) => sum +
      (boss(c) ? 100 : this.fodder(c) > 140 ? 28 : 57), 0);
    return gain - loss;
  }

  private canStartGold() {
    return this.ownCode(this.gy, C.eldlich) || this.inDeck(C.eldlich);
  }

  private fusionPlan(fusions = this.extra) {
    const bodies = [...this.board, ...this.foes].filter(c => face(c) && monster(c));
    const plans = fusions.filter(fusion => this.canSummon(fusion)).flatMap(fusion =>
      bodies.flatMap((a, i) => bodies.slice(i + 1)
        .filter(b => (a.controller === 1 || b.controller === 1) && this.fusionPair(fusion.code, a, b))
        .map(b => {
          const enemies = [a, b].filter(x => x.controller === 1);
          const decisive = enemies.length === 2 || enemies.some(x =>
            face(x) && !disabled(x) && (boss(x) || FLOODGATES.has(x.code) || publicNegationTargetValue(x, this.frame) >= 110));
          const score = enemies.reduce((sum, x) => sum + 120 + this.removal(x, 'send'), 0) +
            [a, b].filter(x => x.controller === 0).reduce((sum, x) => sum - (boss(x) ? 320 : 25), 0);
          return { decisive, score, materials: [a, b] };
        })));
    return ranked(plans, plan => plan.score + (plan.decisive ? 80 : 0))[0]?.item;
  }

  private fusionPair(code: number, a: Card, b: Card) {
    const sameAttr = !!attr(a) && attr(a) === attr(b);
    const sameRace = !!race(a) && race(a) === race(b);
    const has = (test: (x: Card, y: Card) => boolean) => test(a, b) || test(b, a);
    switch (code) {
      case C.garura: return sameAttr && sameRace && a.code !== b.code;
      case C.mudragon: return sameAttr && !!race(a) && !!race(b) && !sameRace;
      case C.magia: return has((x, y) => race(x) === DRAGON && race(y) === SPELLCASTER);
      case C.eldlichFusion: return has((x, y) => x.code === C.eldlich && race(y) === ZOMBIE);
      case C.madEldlich: return has((x, y) => GOLD_MONSTERS.has(x.code) && race(y) === ZOMBIE && level(y) >= 5);
      case C.crozo: return has((x, y) => !!(type(x) & EXTRA_TYPES) && race(y) === SPELLCASTER);
      default: return false;
    }
  }

  private superPolyValue(c: Card) {
    if (!this.hand.some(x => !sameSlot(x, c) && this.fodder(x) >= 12)) return BLOCK;
    const plan = this.fusionPlan();
    if (!plan || plan.score <= 0) return BLOCK;
    const tax = this.history.taxFor(EXTRA);
    if (!tax || plan.decisive) return 271;
    if (plan.score < 140 + 35 * tax || this.history.taxDraws >= 1 && this.board.some(x => boss(x) && !disabled(x)))
      return BLOCK;
    return 271 - 65 * tax;
  }

  private activation(c: Card, desc: number) {
    if (c.location === SZ && this.history.impermColumns.has(c.sequence)) return BLOCK;
    const score = this.activationValue(c, desc);
    if (score <= 0) return score;
    const i = effectIndex(c.code, desc);
    let origin = 0;
    if (c.code === C.harp && c.location === GY || c.code === C.spheres && c.location === GY) origin = DECK;
    if (BYSTIAL.has(c.code) && c.location === HAND || c.code === C.dragonling && c.location === HAND) origin = HAND;
    if (c.code === C.worldWand && c.location === GY) origin = BANISHED;
    if ([C.wulf, C.felis, C.weiss, C.cymbal, C.regained].some(code => code === c.code) &&
      (c.location === GY || c.code === C.regained && i === 1)) origin = GY;
    if (c.code === C.draglubion) origin = this.numeronOrigin();
    if (!origin) return score;
    const tax = this.history.taxFor(origin);
    if (!tax || c.code === C.draglubion && this.numeronLethal()) return score;
    if (this.board.some(x => boss(x) && !disabled(x)) && this.history.taxDraws >= 1) return BLOCK;
    return score - 65 * tax;
  }

  private activationValue(c: Card, desc: number): number {
    const id = c.code, i = effectIndex(id, desc), loc = c.location;
    const enemy = this.enemyChain(), threat = this.threat(), opp = !this.ownTurn;
    const active = this.liveSpell(c);
    const foe = this.enemyCards().length > 0;
    const goodHandCost = this.hand.some(x => !sameSlot(x, c) && this.fodder(x) >= 65);
    const summoning = this.canSummon(c) && this.monsterRoom();
    const drain = this.live(C.skillDrain);
    const selfRelease = id === C.spheres && loc === MZ && i !== 1 && c.sequence >= 5 && face(c) &&
      [...this.foes, ...this.foeBackrow].some(face);
    if (monster(c) && ((this.history.effectLocks & attr(c)) || this.live(C.majesty) ||
      (loc === MZ && (drain ? !selfRelease : disabled(c))) ||
      ((loc === HAND || loc === MZ) && this.live(C.tantrum)))) return BLOCK;
    if (GENERIC_HANDTRAPS.has(id)) {
      // Reactive hand traps can answer an opponent's chain on our turn. The
      // shared phase guard is for proactive draw taxes and Droll windows.
      if ((id === C.fuwalos || id === C.purulia || id === C.droll) &&
        !guardHandTrapPhase(id, this.ownTurn, this.state.phase, this.state.phase === END)) return BLOCK;
      if (id === C.fuwalos || id === C.purulia)
        return !this.board.length && !this.backrow.length && this.draws ? 172 : BLOCK;
      if (id === C.droll) return this.searches && opp ? 207 : BLOCK;
      if (id === C.belle) return enemy && (publicEffectMovesFromGrave(enemy) || threat >= 75) ? 243 : BLOCK;
      return standardHandTrapScore(c, this.frame, {
        stopDraw: () => !this.stun || this.needR8(), protectBoard: true, preserveLightRoute: this.lightsworn,
        priorityFieldTargets: BOSSES, minimumAshThreat: 49,
      }) ?? (enemy && threat >= 74 ? 181 : BLOCK);
    }
    if (FLOODGATES.has(id)) return this.floodgate(id);
    if (id === C.imsety && loc === HAND) {
      const pairs = this.gy.filter(x => HORUS_BODIES.has(x.code)).length;
      const spare = this.hand.length >= 4 || this.hand.some(x => !sameSlot(x, c) && this.fodder(x) >= 38);
      return this.main && this.grave && this.searches && this.inDeck(C.sarcophagus) && spare &&
        !this.used(id, HAND, 0) && (!this.hasCoffinAccess() || pairs < 2 && goodHandCost)
        ? (this.hasCoffinAccess() ? 222 : 302) : BLOCK;
    }
    if (id === C.sarcophagus) {
      if (active && (i === 1 || desc === NATIVE_TRIGGER_CONFIRM && this.p.opcode === 12))
        return this.battle ? 258 : BLOCK;
      if (!active) {
        const path = this.hand.some(x => HORUS_NAMES.has(x.code)) || this.gy.some(x => HORUS_BODIES.has(x.code)) ||
          (this.grave && this.horusMills().length > 0 && goodHandCost);
        return this.main && !this.live(id, 0) && path ? 293 : BLOCK;
      }
      const stocked = this.level8s() + new Set(this.gy.filter(x => this.horusReady(x.code)).map(x => x.code)).size;
      const bestCost = Math.max(BLOCK, ...this.hand.map(x => this.fodder(x)));
      const limit = stocked >= 2 ? 125 : this.hand.length <= 1 ? 96 : 35;
      return this.main && this.grave && this.monsterRoom() && this.history.coffinMills < 4 && this.horusMills().length > 0 &&
        bestCost >= limit ? (stocked < 2 ? 245 : 142) : BLOCK;
    }
    if (id === C.stone) {
      if (!active) return this.main && !this.live(id, 0) && (!this.coffin() || !this.backrow.some(x => x.sequence === 5)) ? 280 : BLOCK;
      if (i === 1) return this.draws && this.deckSize() > 0 ? 230 : BLOCK;
      return this.main && this.searches && this.hand.some(x => this.stoneReturnValue(x) >= 55) &&
        this.library.some(x => this.stoneSearchValue(x) >= 200 &&
          (x.code !== C.imsety || this.hand.length >= 2)) ? 251 : BLOCK;
    }
    const horus = horusActivation(c, i, this.frame, this.horusContext());
    if (horus !== undefined) {
      if (id === C.imsety) return this.goodRemoval('send') > 0 ? horus : BLOCK;
      if (id === C.hapi && this.gy.length + this.banished.length < 2 && this.foeGy.length === 0) return BLOCK;
      return horus;
    }
    if (id === C.blackFlame) {
      if (i === 1) return summoning ? 246 : BLOCK;
      return this.main && this.coffin() && this.grave && this.goodRemoval('send') > 0 &&
        [...this.hand, ...this.backrow].some(x => !sameSlot(x, c) && this.fodder(x) >= 65 && x.code !== C.sarcophagus) ? 246 : BLOCK;
    }
    if (id === C.salvation) return loc === GY && this.searches && this.inDeck(C.eagle) &&
      this.library.some(x => FIELDS.has(x.code)) ? 297 : BLOCK;
    if (id === C.fenrir) return i === 2 ? (foe ? 260 : BLOCK) : this.searches && this.inDeck(id) ? 255 : BLOCK;
    if (id === C.pressuredPlanet) return !active && this.main && this.searches && this.inDeck(C.fenrir) ? 288 : BLOCK;
    if (id === C.terraforming || id === C.setRotation)
      return this.main && (id === C.setRotation
        ? !this.backrow.some(x => x.sequence === 5 && face(x)) && new Set(this.library.filter(x => FIELDS.has(x.code)).map(x => x.code)).size >= 2
        : this.searches && this.library.some(x => FIELDS.has(x.code))) ? 275 : BLOCK;
    if (id === C.village) return !active && this.main && this.board.some(x => face(x) && race(x) === SPELLCASTER) &&
      !this.foes.some(x => face(x) && race(x) === SPELLCASTER) && !(this.live(C.stone, 0) && !this.live(C.sarcophagus, 0)) ? 21 : BLOCK;

    if (id === C.eldlich) {
      if (loc === HAND) return this.main && this.grave && this.goodRemoval('send', true) > 0 &&
        this.hand.some(x => type(x) & (SPELL | TRAP)) ? 267 : BLOCK;
      const pay = this.backrow.some(x => x.code !== C.sarcophagus && x.code !== C.stone && this.fodder(x) >= 40) ||
        this.backrow.some(x => x.code === C.cursed || x.code === C.delta) ||
        this.live(C.cursed, 0);
      return this.main && this.grave && pay && (summoning || this.inHand(C.conquistador) || !this.inHand(id)) ? 254 : BLOCK;
    }
    if (id === C.cursed) {
      if (loc === GY) return this.grave && this.library.some(x => GOLD_MONSTERS.has(x.code) || GOLD_LAND.has(x.code)) ? 244 : BLOCK;
      if (active) return this.searches && this.state.lp[0] > 800 && this.library.some(x => x.code === C.eldlich || GOLD_LAND.has(x.code) || x.code === C.glorious) ? 250 : BLOCK;
      if (!this.searches || this.state.lp[0] <= 800) return BLOCK;
      return this.main && !this.live(id, 0) ? (this.state.turn === 1 || this.ownCode(this.gy, C.eldlich) ? 260 : 147) : BLOCK;
    }
    if (id === C.delta) {
      if (loc === GY) return 205;
      if (!active) return this.main && this.grave && this.inDeck(C.eldlich) && !this.ownCode(this.gy, C.eldlich) ? 268 : BLOCK;
      return summoning && this.main && this.board.some(x => race(x) === ZOMBIE) &&
        (this.extra.some(x => DELTA_PAYOFFS.has(x.code)) || this.ownCode(this.gy, C.eldlich)) ? 167 : BLOCK;
    }
    if (id === C.scarlet || id === C.white) {
      if (loc === GY) return this.backrowRoom() && this.library.some(x => GOLD_LAND.has(x.code) || x.code === C.glorious) ? 185 : BLOCK;
      if (!this.canStartGold() || !this.monsterRoom() || !this.canSummon(candidate(C.eldlich, GY))) return BLOCK;
      if (opp) return this.goldUp() ? (this.state.phase === END ? 150 : BLOCK) : 184;
      // Preserve the LIGHT/DARK Rank 8 or Link route before accepting Zombie-only.
      return this.main && this.hasCoffinAccess() && this.needR8() && this.level8s() < 2 &&
        this.gy.some(x => this.horusReady(x.code)) ? BLOCK : this.main && !this.goldUp()
        ? (this.state.turn > 1 && this.state.phase === MP1 ? 155 : 35) : BLOCK;
    }
    if (id === C.conquistador || id === C.huaquero) {
      if (loc === GY) return this.backrowRoom() && this.library.some(x => ELIXIRS.has(x.code)) ? 196 : BLOCK;
      if (!this.monsterRoom() || !this.canSummon(candidate(id, MZ))) return BLOCK;
      const utility = id === C.conquistador
        ? this.enemyCards().some(x => face(x) && this.removal(x, 'destroy') > 30)
        : [...this.foeGy, ...this.gy].some(x => this.graveTarget(x, id) || x.controller === 1 && graveInterruptionTargetValue(x, this.frame) >= 75);
      if (this.eldlichNameUp() && utility) return 225;
      return !this.goldUp() && this.ownCode(this.gy, C.eldlich) && this.main ? 65 : opp && this.state.phase === END ? 85 : BLOCK;
    }
    if (id === C.glorious) {
      if (!active && i < 0) return opp || !this.goldUp() ? 48 : 65;
      if (this.state.lp[0] <= 800) return BLOCK;
      const recover = this.backrowRoom() && this.banished.some(x => ELIXIRS.has(x.code) || GOLD_LAND.has(x.code));
      if (this.eldlichNameUp() && this.foes.length > 0 && summoning) return 215;
      if (recover) return 173;
      return summoning && this.goldUp() && this.board.some(x => level(x) === 10) &&
        this.extra.some(x => x.code === C.varudras) ? 172 : BLOCK;
    }
    if (id === C.eldlichFusion) return loc === GY && this.canSummon(candidate(C.eldlich, GY)) ? 247 : BLOCK;
    if (id === C.madEldlich) return this.foes.some(face) &&
      this.board.some(x => !sameSlot(x, c) && race(x) === ZOMBIE && !boss(x)) ? 238 : BLOCK;

    if (id === C.girsu) {
      if (i === 1) return this.main && this.board.length === 1 && this.monsterRoom() &&
        this.extra.some(x => ORCUST_LINK.has(x.code) || x.code === C.spider) ? 310 : BLOCK;
      return this.grave && this.library.some(x => ORCUST_MILL.has(x.code)) ? 278 : BLOCK;
    }
    if (ORCUST_LOCK.has(id) && loc === GY) {
      if (id === C.worldWand && i === 0) return this.hand.some(x => x.code === C.worldCrown || x.code === C.worldWand) ? 177 : BLOCK;
      if ((!this.ownTurn && !this.live(C.babel, 0)) || this.delayedLightLine()) return BLOCK;
      if (id === C.orcustKnightmare) return this.grave && this.library.some(x => ORCUST_MILL.has(x.code) && race(x) === MACHINE && x.code !== id) ? 212 : BLOCK;
      if (!summoning) return BLOCK;
      if (id === C.harp) return this.library.some(x => ORCUST.has(x.code) && x.code !== id) ? 218 : BLOCK;
      if (id === C.worldWand) return this.banished.some(x => face(x) && ORCUST.has(x.code) && this.canSummon(x)) ? 213 : BLOCK;
      if (this.gy.some(x => x.code === C.dingirsu && this.canSummon(x)) &&
        ((opp && foe) || this.ownTurn)) return 261;
      return this.gy.some(x => ORCUST.has(x.code) && x.code !== id && this.canSummon(x)) &&
        (this.ownTurn || this.state.phase === END || this.board.length === 0) ? 180 : BLOCK;
    }
    if (id === C.babel) return loc === GY
      ? this.main && goodHandCost && this.grave && !this.live(id, 0) ? 188 : BLOCK
      : this.main && !active && !this.live(id, 0) ? 230 : BLOCK;
    if (id === C.galateaI) {
      if (loc === GY) return summoning && this.gy.some(x => x.code !== id && (ORCUST.has(x.code) || x.code === C.crescendo)) &&
        (this.state.turn > 1 || this.board.length > 0 || this.orcustReady()) ? 205 : BLOCK;
      return !this.live(C.babel, 0) && !this.inHand(C.babel) && this.searches &&
        (this.inDeck(C.babel) || this.ownCode(this.gy, C.babel)) && goodHandCost && this.grave ? 282 : BLOCK;
    }
    if (id === C.galatea) return this.banished.some(x => race(x) === MACHINE && face(x)) &&
      (this.inDeck(C.babel) || this.inDeck(C.crescendo) || this.banished.length > 1) ?
      (this.inDeck(C.crescendo) || this.inDeck(C.babel) && !this.hasBabelAccess() ? 292 : 265) : BLOCK;
    if (id === C.longirsu) return this.banished.filter(x => race(x) === MACHINE && face(x)).length >= 2 &&
      (foe || this.state.phase === END) ? 194 : BLOCK;
    if (id === C.enlilgirsu) return loc === GY ? foe ? 242 : BLOCK :
      this.banished.some(x => ORCUST_MILL.has(x.code) || ORCUST.has(x.code)) ? 248 : BLOCK;
    if (id === C.dingirsu) return desc === 96 ? 275 :
      foe || this.banished.some(x => face(x) && race(x) === MACHINE) ? 272 : BLOCK;
    if (id === C.worldCrown) return enemy?.location === MZ && threat >= 58 ? 235 : BLOCK;
    if (id === C.crescendo && loc === GY) return this.searches && (opp && this.state.phase === END ||
      this.main && !this.delayedLightLine() && !this.gy.some(x => this.horusReady(x.code)) &&
      !this.inHand(C.girsu) && !this.live(C.babel, 0)) ? 138 : BLOCK;

    if (id === C.charge) return this.main && this.searches && this.canMill(3) &&
      this.library.some(x => LIGHTSWORN.has(x.code) && level(x) <= 4) ? 300 : BLOCK;
    if (id === C.foolish) return this.main && this.grave && this.library.some(x => monster(x) && this.millValue(x, id) >= 100) ? 276 : BLOCK;
    if (id === C.dragonling) {
      if (loc === HAND) return summoning && this.grave ? 252 : BLOCK;
      if (i === 2 || loc === GY) return this.searches && this.inDeck(C.punishmentDragon) ? 178 : BLOCK;
      return this.grave && this.library.some(x => LIGHTSWORN.has(x.code) && x.code !== id) ? 280 : BLOCK;
    }
    if (id === C.weiss) return loc === GY
      ? this.monsterRoom() && this.gy.some(x => x.code !== id && LIGHTSWORN.has(x.code) && this.canSummon(x)) ? 269 : BLOCK
      : summoning && this.canMill(2) && this.hand.some(x => x.code !== id && LIGHTSWORN.has(x.code)) ? 267 : BLOCK;
    if (id === C.wulf || id === C.felis && (loc === GY || i === 0)) return summoning ? 258 : BLOCK;
    if (id === C.felis) return this.canMill(3) && this.foes.some(x => this.removal(x, 'destroy', true) > 55) &&
      (!this.main || this.board.filter(x => level(x) === 4).length < 2) ? 249 : BLOCK;
    if (id === C.raiden) return this.canMill(2) ? 270 : BLOCK;
    if (id === C.athena) return i === 0 ? (this.grave && this.deckSize() > 2 ? 274 : BLOCK)
      : this.canMill(4) && this.gy.some(x => LIGHTSWORN.has(x.code)) ? 205 : BLOCK;
    if (id === C.minerva) return i === 0 ? (foe ? 250 : BLOCK) : this.canMill(3) ? 249 : BLOCK;
    if (id === C.punishmentDragon) return i === 1 ? (this.canMill(4) ? 235 : BLOCK) :
      this.state.lp[0] > 1000 && this.foeGy.length >= this.gy.length + 3 ? 207 : BLOCK;
    if (id === C.judgment) return i === 2 ? (this.canMill(4) ? 235 : BLOCK) :
      this.main && this.state.lp[0] > 1000 && this.wipeWorth(id, false) >= 55 ? 278 : BLOCK;
    if (id === C.enlightenment) return i === 0 ? (this.state.lp[0] > 2000 && this.wipeWorth(id, false) > 75 &&
      this.foeGy.length >= this.gy.length ? 267 : BLOCK) : 235;
    if (id === C.lubellion) {
      if (loc === HAND) return this.main && this.grave && this.searches && this.library.some(x => BYSTIAL.has(x.code)) ? 287 : BLOCK;
      return loc === MZ && ((this.inDeck(C.regained) && !this.live(C.regained, 0)) ||
        (this.inDeck(C.brandedBeast) && !this.live(C.brandedBeast, 0))) ? 279 : BLOCK;
    }
    if (BYSTIAL.has(id)) {
      if (loc === HAND) {
        if (!summoning) return BLOCK;
        const eligible = [...this.foeGy, ...this.gy].filter(x => monster(x) && (attr(x) & (LIGHT | DARK)));
        if (eligible.some(x => this.graveTarget(x, id))) return 265;
        if (opp && enemy?.location !== GY && this.state.phase === END && id !== C.magnamhut) return BLOCK;
        const score = Math.max(BLOCK, ...eligible.map(x => this.bystialTarget(x)));
        return score >= (opp && enemy ? 65 : 28) ? (opp && score >= 95 ? 245 : 194) : BLOCK;
      }
      if (id === C.magnamhut) return 234;
      if (id === C.saronir) return this.grave && (this.inDeck(C.regained) || this.inDeck(C.lubellion) || this.library.some(x => BYSTIAL.has(x.code))) ? 241 : BLOCK;
      if (id === C.druiswurm) return this.foes.length > 0 ? 246 : BLOCK;
      return this.foes.some(face) && this.board.some(x => !sameSlot(x, c) && !boss(x) && (attr(x) & (LIGHT | DARK))) ? 243 : BLOCK;
    }
    if (id === C.regained) {
      if (!active) return this.main && !this.live(id, 0) ? 219 : BLOCK;
      return i === 0 ? (this.draws ? 242 : BLOCK) :
        this.gy.some(x => BYSTIAL.has(x.code) && this.canSummon(x)) && this.monsterRoom() ? 242 : BLOCK;
    }
    if (id === C.seyfert) {
      if (loc === GY) return this.gy.some(x => x.code === C.lubellion || x.code === C.punishmentDragon) ? 175 : BLOCK;
      const options = this.hand.filter(x => race(x) === DRAGON && this.fodder(x) > 0);
      return this.main && this.grave && this.searches && (this.inDeck(C.wyverburster) || this.inDeck(C.collapserpent) ||
        options.some(x => this.library.some(y => x.code !== y.code && race(y) === DRAGON && level(x) === level(y)))) ? 223 : BLOCK;
    }
    if (id === C.collapserpent || id === C.wyverburster) return this.searches ? 246 : BLOCK;
    if (id === C.chaosSpace) return loc === GY
      ? this.draws ? 201 : BLOCK
      : this.main && this.grave && this.searches && [...this.hand].some(x => monster(x) && !!(attr(x) & (LIGHT | DARK)) && this.fodder(x) > 0) ? 263 : BLOCK;

    return this.terminalActivation(c, i, desc, enemy);
  }

  private terminalActivation(c: Card, i: number, desc: number, enemy?: PublicEffect): number {
    const id = c.code, loc = c.location, threat = this.threat(), foe = this.enemyCards().length > 0;
    const opp = !this.ownTurn;
    switch (id) {
      case C.photonLord:
        return i === 1 ? BLOCK : enemy ? 242 : BLOCK;
      case C.hope:
        if (i === 1) return opp && atk(c) >= Math.max(0, ...this.foes.filter(face).map(atk)) ? 193 : BLOCK;
        if (i === 2) return this.board.some(x => !sameSlot(x, c) && !!(type(x) & XYZ)) ? 157 : BLOCK;
        return enemy ? 245 : BLOCK;
      case C.disPater:
        return i === 1
          ? enemy && this.banishedOrEnemy().length > 0 ? 249 : BLOCK
          : this.monsterRoom() && this.banishedOrEnemy().some(x => monster(x) && !!(attr(x) & (LIGHT | DARK)) && this.canSummon(x)) ? 246 : BLOCK;
      case C.varudras:
        return i === 2 || !enemy && this.battle ? foe ? 251 : BLOCK : enemy && threat >= 64 ? 245 : BLOCK;
      case C.apollousa:
      case C.crescendo:
      case C.goldenLandForever:
      case C.dragonsMind:
      case C.warning:
      case C.blizzard:
        if (id === C.dragonsMind && loc === GY) return this.state.lp[0] > 4200 && this.backrowRoom() &&
          this.board.some(x => x.baseAttack === 2500 || x.attack === 2500 || x.defense === 2500) ? 152 : BLOCK;
        return enemy && threat >= (id === C.warning ? 80 : 65) ? 234 : id === C.warning &&
          this.history.lastSummon?.controller === 1 && this.foes.length > 0 && this.state.lp[0] > 3000 ? 205 : BLOCK;
      case C.impulse:
      case C.purges: {
        if (!enemy) return BLOCK;
        const shared = standardHandTrapScore(c, this.frame, {
          stopDraw: () => true, protectBoard: true, preserveLightRoute: this.lightsworn, priorityFieldTargets: BOSSES,
        }) ?? (threat >= 63 ? 188 : BLOCK);
        const conflicts = id === C.purges
          ? this.hasCoffinAccess() || this.orcust || this.inHand(C.imsety)
          : this.lightsworn || this.stun && this.inHand(C.fenrir) || this.gold && this.inHand(C.eldlich);
        return loc === HAND && conflicts && threat < 96 ? BLOCK : shared;
      }
      case C.called:
        return enemy && (this.foeGy.some(x => this.graveTarget(x, id)) || calledEffectTarget(c, this.frame) !== undefined ||
          this.foeGy.some(x => monster(x) && x.code === enemy.card) && threat >= 64) ? 255 : BLOCK;
      case C.droplet: {
        if (!this.grave || !this.foes.some(x => face(x) && !disabled(x))) return BLOCK;
        const hasCost = [...this.hand, ...this.backrow, ...this.board].some(x =>
          !sameSlot(x, c) && !boss(x) && x.code !== C.sarcophagus && x.code !== C.stone &&
          this.fodder(x) >= (threat >= 96 ? 0 : 65));
        const strong = this.foes.some(x => face(x) && !disabled(x) && (atk(x) >= 2400 || publicNegationTargetValue(x, this.frame) >= 85));
        return hasCost && (enemy?.location === MZ && threat >= 65 || this.main && strong || this.battle && strong) ? 264 : BLOCK;
      }
      case C.superPoly:
        return this.superPolyValue(c);
      case C.talent:
        return this.main && (this.draws || this.foes.length > 0 || (this.state.counts?.[1]?.[String(HAND)] ?? 1) > 0) ? 226 : BLOCK;
      case C.prosperity:
        return this.main && this.draws && this.searches && this.extra.length >= 3 && !this.hasStarter() ? 291 : BLOCK;
      case C.extravagance:
        return this.main && this.draws && this.extra.length >= 3 &&
          (!this.inHand(C.imsety) || this.hasCoffinAccess() || this.gold && this.inHand(C.delta)) ? 305 : BLOCK;
      case C.darkVirus:
        return opp && this.board.some(x => face(x) && attr(x) === DARK && atk(x) >= 2500 && !boss(x)) &&
          (this.state.phase !== END && (this.foeBackrow.length > 0 || this.state.phase <= MP1)) ? 216 : BLOCK;
      case C.draglubion:
        return this.main && this.state.phase === MP1 && this.state.turn > 1 && this.monsterRoom() &&
          (c.overlays === undefined || c.overlays.length > 0) && this.draglubionPackage() &&
          this.numeronLethal() && (this.history.taxFor(this.numeronOrigin()) === 0 || !this.foeBackrow.length) ? 298 : BLOCK;
      case C.numeron:
        if (i === 0) return this.main && this.state.phase === MP1 && this.state.turn > 1 &&
          this.numeronLethal(c) ? 330 : BLOCK;
        return loc === GY ? (this.board.length === 0 ? 255 : BLOCK) : this.wipeWorth(id, true) > 0 ? 240 : BLOCK;
      case C.zombieVampire:
        return this.canMill(4) && this.monsterRoom() && !this.history.zombieOnly && !this.history.darkMachineOnly ? 271 : BLOCK;
      case C.coach:
        return this.draws && this.deckSize() > 0 && (this.state.turn === 1 || this.state.phase === MP2 ||
          !this.board.some(x => this.safeAttack(x))) ? 284 : BLOCK;
      case C.hieraticSun:
        return this.main && this.foes.some(face) && this.board.some(x => !sameSlot(x, c) && !boss(x)) ? 249 : BLOCK;
      case C.felgrand:
        return enemy?.location === MZ || this.enemyCards().length && this.board.some(x => x.code === C.felgrand && !enemy)
          ? 207 : BLOCK;
      case C.numberOne: {
        // Opcode 12 can omit the effect's Stringid for either optional trigger.
        const summoned = this.history.numberOneSummonSequence === c.sequence;
        const trigger = desc === NATIVE_TRIGGER_CONFIRM && this.p.opcode === 12;
        if (i === 0 || trigger && this.state.phase === STANDBY && !summoned)
          return this.foeGy.length ? 239 + Math.max(...this.foeGy.map(x => publicGraveRemovalValue(x, this.frame))) / 10 : BLOCK;
        if (i === 1 || trigger) {
          // The native offer proves there is a legal target even while the Extra Deck is hidden.
          const revealed = this.cards.filter(x => x.controller === 1 && x.location === EXTRA && x.code);
          return 252 + Math.max(0, ...revealed.map(x => this.numberOneExtraValue(x))) / 20;
        }
        if (i === 2) {
          const gain = Math.max(0, ...this.enemyCards().map(x => this.numberOneDestroyValue(x)));
          return gain > 0 ? 246 + gain / 10 : BLOCK;
        }
        return BLOCK;
      }
      case C.garunix:
        return i === 0 ? this.wipeWorth(id, true) > 15 ? 263 : BLOCK :
          i === 1 ? this.goodRemoval('destroy') > 45 ? 233 : BLOCK : 156;
      case C.scarred:
        return this.wipeWorth(id, true) > 42 && this.foes.some(x => face(x) && atk(x) <= atk(c)) ? 262 : BLOCK;
      case C.angel:
      case C.unicorn:
      case C.phoenix:
      case C.typhon:
        return (id === C.phoenix ? this.foeBackrow.length : id === C.typhon ? this.foes.length : foe) &&
          (![C.unicorn, C.phoenix].some(x => x === id) || this.hand.some(x => this.fodder(x) >= 12)) ? 254 : BLOCK;
      case C.omega:
        return i !== 0 || (opp || this.state.turn === 1) && (this.state.counts?.[1]?.[String(HAND)] ?? 1) > 0 ? 208 : BLOCK;
      case C.zeus:
        return zeusReload(desc) ? 205 : zeusWipe(c, this.frame.chains, this.zeusWorth(c)) ? 277 : BLOCK;
      case C.spLittleKnight:
        return i === 1 ? this.foes.some(x => face(x) && this.removal(x, 'banish', true) >= 35) &&
          this.board.some(x => face(x) && (x.code === id || !boss(x))) &&
          (enemy && threat >= 67 || this.state.phase === END && opp) ? 233 : BLOCK
          : this.spBanishWorth() ? 256 : BLOCK;
      case C.ipMasquerena:
        return opp && this.foes.some(face) && this.extra.some(x => x.code === C.spLittleKnight || x.code === C.unicorn) &&
          this.board.some(x => !sameSlot(x, c) && !boss(x) && face(x)) &&
          (threat >= 75 || this.foes.length >= 2 || this.state.phase === END) ? 206 : BLOCK;
      case C.spheres:
        return i === 1 || loc === GY ? this.monsterRoom() ? 251 : BLOCK :
          opp && c.sequence >= 5 && [...this.foes, ...this.foeBackrow].some(face) &&
          (threat >= 62 || this.foes.length >= 2 || this.goodRemoval('return') >= 90) ? 232 : BLOCK;
      case C.rabbit:
        return i === 0 ? this.backrowRoom() && this.library.some(x => x.code === C.conquistador || x.code === C.glorious || x.code === C.huaquero) ? 241 : BLOCK
          : this.foeBackrow.length ? 247 : BLOCK;
      case C.crozo: return opp && this.battle && this.foes.length ? 210 : BLOCK;
      case C.mudragon: return enemy?.location === MZ && threat >= 75 ? 155 : BLOCK;
      case C.garura: return this.draws && this.deckSize() > 0 ? 236 : BLOCK;
      case C.magia: return this.monsterRoom() && this.gy.some(x => race(x) === DRAGON && this.canSummon(x)) &&
        this.gy.some(x => race(x) === SPELLCASTER) ? 221 : BLOCK;
      case C.banshee: return loc === BANISHED ? this.monsterRoom() ? 195 : BLOCK : this.bansheeTarget() ? 196 : BLOCK;
      case C.eagle: return i === 1 && this.backrowRoom() ? 137 : BLOCK;
      case C.blackGoat:
        return (loc === GY ? enemy?.location === MZ || this.foes.some(x => face(x) && !disabled(x))
          : enemy && publicEffectSpecialSummons(enemy) || !this.ownTurn && this.foes.length >= 1 && this.state.phase === MP1) ? 191 : BLOCK;
      case C.duster:
      case C.lightningStorm:
        return this.main && (this.foeBackrow.length > 0 || id === C.lightningStorm && this.foes.filter(x => !!((x.position ?? 0) & ATTACK)).length >= 2) ? 278 : BLOCK;
      case C.darkRuler:
        return this.main && (this.foes.filter(x => face(x) && !disabled(x)).length >= 2 ||
          this.foes.some(x => face(x) && !disabled(x) && publicNegationTargetValue(x, this.frame) >= 96)) ? 275 : BLOCK;
      case C.thrust:
        return this.main && this.library.some(x => (!this.hasStarter() && [C.charge, C.foolish, C.terraforming].some(k => k === x.code)) ||
          [C.talent, C.darkRuler, C.lightningStorm, C.scarlet, C.imsety].some(k => k === x.code)) ? 224 : BLOCK;
      case C.evenly:
        return this.battle && this.enemyCards().length >= this.board.length + this.backrow.length + 2 ? 260 : BLOCK;
      case C.barrier:
        return opp && (enemy && publicEffectSpecialSummons(enemy) || this.foes.filter(x => type(x) & (XYZ | SYNCHRO | FUSION)).length >= 2) ? 217 : BLOCK;
      case C.brandedBeast:
        return this.goodRemoval('destroy', true) > 50 && this.board.some(x => attr(x) === DARK && race(x) === DRAGON && !boss(x)) ||
          this.state.phase === END && this.ownCode(this.gy, C.regained) ? 214 : BLOCK;
      case C.retaliating: return opp && enemy && publicEffectSpecialSummons(enemy) && !this.hasCoffinAccess() ? 193 : BLOCK;
      case C.soulCrossing: return this.main && this.inHand(C.vanity) && this.foes.length >= 2 ? 238 : BLOCK;
      case C.protoStar:
        return this.main && this.foes.some(face) &&
          this.foes.filter(x => face(x) && attr(x) === DARK).length > this.board.filter(x => x.code !== id && attr(x) === DARK).length ? 246 : BLOCK;
      case C.starship:
        return loc === HAND ? this.main && this.canSummon(c) && this.monsterRoom() &&
          this.banished.some(x => monster(x) && face(x)) ? 221 : BLOCK :
          this.searches && this.inDeck(C.protoStar) && !this.inHand(C.protoStar) ? 244 : BLOCK;
      case C.spider:
      case C.striker:
        return BLOCK;
      default: return BLOCK;
    }
  }

  private banishedOrEnemy() {
    return [...this.banished, ...this.cards.filter(c => c.controller === 1 && c.location === BANISHED)].filter(face);
  }

  private bystialTarget(c: Card) {
    if (c.controller === 1) return graveInterruptionTargetValue(c, this.frame) + 10;
    if (!this.ownTurn && (this.history.effectLocks & DARK)) return BLOCK;
    if (HORUS_BODIES.has(c.code) || c.code === C.eldlich || c.code === C.lubellion ||
      LIGHTSWORN.has(c.code) && this.gy.filter(x => LIGHTSWORN.has(x.code)).length <= 2 ||
      ORCUST_LOCK.has(c.code) && this.orcustReady()) return BLOCK;
    if (this.lightsworn && LIGHTSWORN.has(c.code) && this.inHand(C.punishmentDragon) &&
      !this.ownCode(this.banished, c.code)) return 109;
    return c.code === C.seyfert || c.code === C.raiden || c.code === C.weiss ? 42 : 62;
  }

  private numeronOrigin() {
    return this.inExtra(C.numeron) ? EXTRA : GY;
  }

  private inExtra(code: number) { return this.ownCode(this.extra, code); }

  private draglubionPackage() {
    const origin = this.numeronOrigin();
    const available = [...this.extra, ...(!this.live(C.necrovalley) ? this.gy : [])];
    return this.ownCode(available, C.numeron) && this.ownCode(available, C.hope) && this.canSummon(candidate(C.numeron, origin));
  }

  private numeronLethal(numeron?: Card) {
    const rank = (c: Card) => type(c) & XYZ ? c.rank || PRINTED[c.code]?.[1] || 0 : 0;
    const total = [...this.board, ...this.foes].filter(c => face(c) && (!numeron || !sameSlot(c, numeron)))
      .reduce((sum, c) => sum + rank(c), 0);
    const attacker = { ...candidate(C.numeron, MZ), attack: (total + (numeron ? 1 : 9)) * 1000 };
    const targets = this.attackTargets();
    const damage = !targets.length ? this.history.noDirect ? 0 : attacker.attack : Math.max(0, ...targets.map(target =>
      face(target) && (target.position ?? ATTACK) & ATTACK && this.battleTarget(attacker, target) > 0
        ? attacker.attack - atk(target) : 0));
    return damage / (this.history.damageHalved ? 2 : 1) >= this.state.lp[1];
  }

  private lubellionTribute(c: Card) {
    return face(c) && level(c) >= 6 && attr(c) === DARK && race(c) === DRAGON;
  }

  private special(c: Card): number {
    const score = this.specialValue(c);
    const tax = this.history.taxFor(c.location);
    if (score <= 0 || !tax || c.code === C.draglubion && this.numeronLethal()) return score;
    if (this.history.taxDraws >= 1 && this.board.some(x => boss(x) && !disabled(x)) &&
      (c.location !== EXTRA || this.goodRemoval('send') < 90)) return BLOCK;
    return score - 52 * tax;
  }

  private specialValue(c: Card): number {
    if (!this.canSummon(c)) return BLOCK;
    if (c.location === GY && HORUS_BODIES.has(c.code)) {
      if (!this.coffin() || !this.horusReady(c.code)) return BLOCK;
      const shared = horusSummon(c, this.horusContext()) ?? BLOCK;
      if (shared <= 0) return BLOCK;
      const taxed = this.history.taxFor(GY) > 0 && this.history.taxDraws > 0;
      const bodies = this.level8s();
      if (taxed && (bodies >= 2 || this.board.length >= 2)) return BLOCK;
      const coach = bodies === 2 && this.state.turn === 1 && this.draws && this.extra.some(x => x.code === C.coach) &&
        !this.history.taxFor(GY) && !this.foes.length && !this.orcust && !this.lightsworn;
      const cheapTribute = this.stun && (this.inHand(C.vanity) || this.inHand(C.majesty));
      const preference = [C.imsety, C.hapi, C.qebeh, C.duamutef].findIndex(code => c.code === code);
      return shared + (coach ? 79 : bodies >= 2 && this.needR8() ? -44 : 41) + (cheapTribute ? 6 : 0) + (4 - preference);
    }
    if (c.code === C.fenrir) return this.board.length ? BLOCK : 320;
    if (c.code === C.lubellion) {
      const bystial = this.board.some(x => this.lubellionTribute(x));
      return bystial && (this.inDeck(C.regained) || this.level8s() === 1 || this.state.turn > 1) ? 244 : BLOCK;
    }
    if (c.code === C.wyverburster || c.code === C.collapserpent) {
      const required = c.code === C.wyverburster ? DARK : LIGHT;
      return this.gy.some(x => attr(x) === required && monster(x) && this.bystialTarget(x) >= 25) ?
        (this.level8s() >= 2 ? 174 : 229) : BLOCK;
    }
    if (c.code === C.worldCrown) return 195;
    if (c.code === C.punishmentDragon || c.code === C.judgment) return 227;
    if (c.code === C.protoStar) {
      const fuel = this.gy.filter(x => monster(x) && this.bystialTarget(x) >= 25);
      return new Set(fuel.map(attr).filter(Boolean)).size >= 3 && this.foes.some(face) ? 251 : BLOCK;
    }
    if (c.code === C.lavaGolem) return this.foes.length >= 2 && this.foes.some(x => boss(x) || publicNegationTargetValue(x, this.frame) >= 75) ? 294 : BLOCK;
    if (c.location !== EXTRA) return BLOCK;
    const early = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (early !== undefined) return early;
    if (this.live(C.skillDrain) || this.live(C.majesty)) return BLOCK;
    if (this.history.taxFor(EXTRA) > 0 && (this.history.taxDraws >= 2 ||
      this.history.taxDraws > 0 && this.board.some(x => boss(x) && !disabled(x))) &&
      !(c.code === C.draglubion && this.numeronLethal())) return BLOCK;
    return this.extraSummon(c);
  }

  private extraSummon(c: Card) {
    const id = c.code, first = this.state.turn === 1, foe = this.enemyCards().length > 0;
    const level8 = this.level8s(), removal = this.goodRemoval('send');
    const lightswornMaterials = this.board.filter(x => LIGHTSWORN.has(x.code) && level(x) === 4).length;
    const r8 = this.needR8();
    const availableOrcustLink = this.board.some(x => ORCUST_LINK.has(x.code) && face(x));
    if (this.board.some(x => x.code === id && face(x)) && ![C.galatea, C.dingirsu].some(x => x === id)) return BLOCK;
    switch (id) {
      case C.photonLord: return level8 >= 2 ? (first ? 252 : 220) + (this.live(C.hope, 0) ? 6 : 0) : BLOCK;
      case C.hope:
        return level8 >= 2 ? (first ? 248 : 226) + Math.min(20, this.foeBackrow.length * 5) +
          (this.live(C.photonLord, 0) ? 12 : 0) : BLOCK;
      case C.zombieVampire:
        return level8 >= 2 && this.canMill(4) ?
          this.lightsworn && (this.library.filter(x => x.code === C.weiss || x.code === C.wulf || x.code === C.felis).length >= 3)
            ? 283 : this.orcust && !this.orcustReady() && !this.board.some(x => ORCUST.has(x.code)) ? 264 : 209 : BLOCK;
      case C.coach: {
        if (level8 < 3 || !this.draws || !first && this.state.phase !== MP2) return BLOCK;
        const interaction = new Set([...this.hand, ...this.backrow].filter(x =>
          !disabled(x) && !this.history.impermColumns.has(x.location === SZ ? x.sequence : -1) &&
          (FLOODGATES.has(x.code) || COUNTERS.has(x.code))).map(x => x.code));
        const spareHorus = this.board.filter(x => face(x) && level(x) === 8 &&
          HORUS_BODIES.has(x.code) && !this.history.revived.has(x.code)).length >= 3 && this.hasCoffinAccess();
        return this.inExtra(C.photonLord) && interaction.size >= 2 && (this.stun || spareHorus) ? 217 : 279;
      }
      case C.dingirsu: {
        if (!availableOrcustLink && level8 < 2) return BLOCK;
        const meaningfulSend = this.dingirsuRemoval() >= 37;
        if (availableOrcustLink && this.keepOrcustLink()) return level8 >= 2 && meaningfulSend ? 249 : BLOCK;
        return meaningfulSend ? 288 : availableOrcustLink && this.banished.some(x => race(x) === MACHINE && face(x)) ? 228 : 195;
      }
      case C.numberOne: return level8 >= 2 ? (foe ? 260 : 232) : BLOCK;
      case C.draglubion:
        return level8 >= 2 && !first && this.state.phase === MP1 && this.board.length <= 6 &&
          this.draglubionPackage() && this.numeronLethal() ? 327 : BLOCK;
      case C.numeron: return !first && this.board.some(x => type(x) & XYZ) ? 188 : BLOCK;
      case C.hieraticSun: return level8 >= 2 && foe && this.board.length >= 3 ? 250 : BLOCK;
      case C.felgrand: return level8 >= 2 ? 240 : BLOCK;
      case C.garunix: return level8 >= 2 && this.foes.length >= 2 && this.wipeWorth(id, true) + 90 >= 65 ? 281 : BLOCK;
      case C.zeus: return this.state.phase === MP2 && foe && this.board.some(x => zeusBase(x) && this.zeusWorth(x)) ? 280 : BLOCK;
      case C.typhon:
        return foe && !this.board.some(x => boss(x) && !spentInterruption(x)) && !this.delayedLightLine() && !this.orcustReady() ? 153 : BLOCK;
      case C.varudras: return this.board.filter(x => face(x) && level(x) === 10 && !(type(x) & XYZ)).length >= 2 ? 299 : BLOCK;
      case C.galateaI:
        return this.board.some(x => ORCUST.has(x.code) || x.code === C.worldWand || x.code === C.worldCrown) &&
          (!this.live(C.babel, 0) && !this.inHand(C.babel) || !this.orcustReady() && this.board.length === 1) ? 262 : BLOCK;
      case C.galatea:
        return this.board.some(x => ORCUST.has(x.code)) && this.board.length >= 2 ? 263 : BLOCK;
      case C.longirsu:
        return this.banished.filter(x => race(x) === MACHINE).length >= 2 && foe && !this.live(C.crescendo, 0) ? 247 : BLOCK;
      case C.enlilgirsu:
        return availableOrcustLink && this.banished.some(x => ORCUST_MILL.has(x.code)) &&
          (foe || this.gy.some(x => x.code === C.cymbal) && this.live(C.babel, 0)) ? (foe ? 285 : 228) : BLOCK;
      case C.gryphon:
        return this.board.length >= 3 && this.board.filter(x => !boss(x)).length >= 3 &&
          (!this.ownTurn || this.history.darkOnly && !this.orcustReady()) ? 209 : BLOCK;
      case C.minerva:
        return this.canMill(3) && this.lightsworn && lightswornMaterials >= 1 ? 252 : BLOCK;
      case C.athena:
        return this.lightsworn && this.canMill(2) && lightswornMaterials >= 1 ? 288 : BLOCK;
      case C.disPater:
        return this.banishedOrEnemy().length > 0 ? 282 : 242;
      case C.angel:
        return foe ? 282 : this.board.some(x => attr(x) === LIGHT && !boss(x)) ? 253 : BLOCK;
      case C.omega: return first ? 232 : 212;
      case C.scarred: return this.foes.length >= 2 && this.wipeWorth(id, true) + 60 >= 65 ? 281 : BLOCK;
      case C.enlightenment: return (foe ? 277 : 221);
      case C.eldlichFusion:
        return this.board.some(x => race(x) === ZOMBIE && attr(x) === LIGHT && x.code !== C.eldlich && !boss(x)) ? 238 : BLOCK;
      case C.crozo: return foe && this.board.filter(x => !boss(x)).length >= 2 ? 178 : BLOCK;
      case C.rabbit:
        return this.gold && this.library.some(x => x.code === C.glorious || GOLD_LAND.has(x.code)) &&
          this.board.filter(x => face(x) && !boss(x) && x.code !== C.eldlich).length >= 2 ? 236 : BLOCK;
      case C.ipMasquerena:
        return (!r8 || level8 < 2) && this.board.filter(x => face(x) && !boss(x) && x.code !== C.eldlich).length >= 2 &&
          this.extra.some(x => x.code === C.spLittleKnight || x.code === C.unicorn) ? 187 : BLOCK;
      case C.spLittleKnight:
        return this.board.filter(x => face(x) && !boss(x) && x.code !== C.eldlich).length >= 2 &&
          (!r8 || level8 < 2 || removal >= 85) ? (foe && this.board.some(x => type(x) & EXTRA_TYPES) ? 255 : 182) : BLOCK;
      case C.spheres:
        return this.board.filter(x => face(x) && !boss(x) && race(x) === DRAGON && level(x) < 8).length >= 2 ? 235 : BLOCK;
      case C.apollousa:
        return this.board.filter(x => face(x) && !boss(x) && !(type(x) & TOKEN)).length >= 3 ? 236 : BLOCK;
      case C.unicorn:
      case C.phoenix:
        return (id === C.phoenix ? this.foeBackrow.length > 0 : foe) && this.hand.some(x => this.fodder(x) >= 30) &&
          this.board.filter(x => face(x) && !boss(x)).length >= 2 ? 230 : BLOCK;
      case C.spider:
        return this.board.some(x => !!(type(x) & TOKEN) && x.code !== C.girsu) &&
          this.extra.some(x => x.code === C.rabbit || x.code === C.galatea || x.code === C.ipMasquerena) ? 193 : BLOCK;
      case C.striker:
        return this.board.some(x => x.code === C.collapserpent && this.inDeck(C.wyverburster) ||
          x.code === C.wyverburster && this.inDeck(C.collapserpent) || x.code === C.dragonling && this.inDeck(C.punishmentDragon))
          ? 190 : BLOCK;
      case C.banshee: return this.bansheeTarget() ? 183 : BLOCK;
      default: return BLOCK;
    }
  }

  private normal(c: Card) {
    const tribute = c.code === C.majesty || c.code === C.vanity || c.code === C.worldCrown;
    const guarded = guardNormalSummon(c.code, level(c), tribute);
    if (guarded !== undefined) return guarded;
    if (this.history.summonLocked) return BLOCK;
    if (c.code === C.majesty || c.code === C.vanity) {
      if (this.live(C.skillDrain) || this.board.some(x => !disabled(x) && (boss(x) || x.code === C.girsu)) ||
        !this.board.some(x => !boss(x) && (HORUS_BODIES.has(x.code) || x.code === C.eagle))) return BLOCK;
      const early = this.hasCoffinAccess() && this.needR8() && this.level8s() + this.gy.filter(x => this.horusReady(x.code)).length >= 2;
      if (early && c.code === C.vanity) return 180;
      return 279 + (c.code === C.majesty && this.foes.some(face) ? 4 : 0);
    }
    if (STATUES.has(c.code)) {
      const followup = this.gy.some(x => this.horusReady(x.code) && attr(x) !== attr(c));
      return !this.live(C.skillDrain) && !followup && !this.board.some(x => boss(x) && !disabled(x)) ? 244 : BLOCK;
    }
    if (c.code === C.girsu) return this.grave && this.board.length === 0 ? 308 : 250;
    if (c.code === C.raiden) return this.canMill(2) ? 258 : 150;
    if (c.code === C.seyfert) return 233;
    if (c.code === C.dragonling) return !this.gy.some(x => LIGHTSWORN.has(x.code)) ? 144 : BLOCK;
    if (c.code === C.weiss) return this.hand.some(x => x.code !== c.code && LIGHTSWORN.has(x.code)) ? BLOCK : 97;
    if (c.code === C.eagle) return this.stun && !this.board.length && !this.hasCoffinAccess() && this.state.turn > 1 ? 65 : BLOCK;
    return BLOCK;
  }

  private reflectsDamage(foe: Card) {
    if (!face(foe) || disabled(foe)) return false;
    return YUBEL_MONSTERS.has(foe.code) || REFLECT_DAMAGE_MONSTERS.has(foe.code) ||
      EQUIPPED_REFLECTORS.has(foe.code) && (foe.equipped || this.cards.some(c => {
        const target = c.equippedTo ?? c.equipTarget ?? this.history.equips.get(slot(c));
        return c.location === SZ && face(c) && target && slot(foe) === slot(target);
      }));
  }

  private attackTargets() {
    const forcedTargets = this.live(NIGHTMARE_PAIN, 1)
      ? this.foes.filter(c => face(c) && YUBEL_MONSTERS.has(c.code))
      : [];
    return forcedTargets.length ? forcedTargets : this.foes;
  }

  private coffinCanSend(attacker: Card) {
    return this.live(C.sarcophagus, 0) && HORUS_NAMES.has(attacker.code) && !this.used(C.sarcophagus, SZ, 1);
  }

  private battleTarget(attacker: Card, foe: Card) {
    if (this.reflectsDamage(foe)) return BLOCK;
    const ordinary = publicBattleAttackValue(attacker, foe, this.frame);
    if (this.coffinCanSend(attacker))
      return Math.max(ordinary, this.removal(foe, 'send') + 12);
    return ordinary;
  }

  private spBanishWorth() {
    if (!this.enemyCards().some(c => this.removal(c, 'banish', true) > 0) && !this.foeGy.length) return false;
    if (!this.ownTurn || this.state.turn === 1 || this.state.phase > BATTLE_END || this.history.noDirect) return true;
    const attackers = this.board.filter(c => face(c) && (c.position ?? ATTACK) & ATTACK &&
      !this.history.attacked.has(c.sequence) && atk(c) > 0 && this.canDeclareAttack(c));
    const damage = (amount: number) => this.history.damageHalved ? Math.floor(amount / 2) : amount;
    let assignments = new Map<number, number>([[0, 0]]);
    const targets = this.attackTargets();
    for (const target of targets) {
      const next = new Map(assignments);
      const attacking = face(target) && !!((target.position ?? ATTACK) & ATTACK);
      const power = attacking ? atk(target) : target.defense ?? 1850;
      for (const [mask, total] of assignments) {
        for (const [i, attacker] of attackers.entries()) {
          const bit = 1 << i;
          if (mask & bit || atk(attacker) <= power || this.battleTarget(attacker, target) <= 0) continue;
          const hit = total + (attacking ? damage(atk(attacker) - power) : 0);
          next.set(mask | bit, Math.max(hit, next.get(mask | bit) ?? 0));
        }
      }
      assignments = next;
    }
    return ![...assignments].some(([mask, total]) => {
      const cleared = attackers.filter((_, i) => mask & 1 << i).length === this.foes.length;
      const direct = attackers.reduce((sum, card, i) =>
        sum + (!(mask & 1 << i) && (cleared || card.direct && targets === this.foes) ? damage(atk(card)) : 0), 0);
      return total + direct >= this.state.lp[1];
    });
  }

  private canDeclareAttack(c: Card) {
    const exclusive = this.history.draglubionAttacker;
    return (!exclusive || c.code === exclusive.code && c.sequence === exclusive.sequence) &&
      (race(c) === ZOMBIE || !this.live(C.cursed, 0));
  }

  private safeAttack(c: Card) {
    if (!this.canDeclareAttack(c)) return false;
    const targets = this.attackTargets();
    const ordinaryTargets = targets.filter(foe => !this.reflectsDamage(foe));
    if (this.history.noDirect && !targets.length) return false;
    const direct = !this.history.noDirect && !!c.direct && targets === this.foes;
    return ((direct || !targets.length || ordinaryTargets.length > 0) &&
      canSafelyAttackTarget(c, ordinaryTargets, x => x, direct)) ||
      ordinaryTargets.some(foe => this.battleTarget(c, foe) > 0);
  }

  private battleLoss(attacker: Card, target: Card) {
    const defending = !!((target.position ?? 0) & (DEFENSE | 8));
    const attack = atk(attacker);
    const power = target.code ? (defending ? target.defense ?? 0 : atk(target)) : 1850;
    if (face(target) && YUBEL_MONSTERS.has(target.code)) {
      if (this.coffinCanSend(attacker)) return 0;
      const reflected = !defending && this.live(NIGHTMARE_PAIN, 1) ? Math.max(0, attack - power) : 0;
      const contactBurn = !defending && YUBEL_CONTACT_BURN.has(target.code) && !disabled(target) ? attack : 0;
      return reflected + contactBurn + (target.code === 31764700 && contactBurn ? 300 : 0);
    }
    if (!defending && this.reflectsDamage(target)) return Math.max(0, attack - power);
    const losesBody = !defending && power >= attack;
    return Math.max(0, power - attack) + (losesBody ? (boss(attacker) ? 550 : 300) : 0);
  }

  private setBackrow(c: Card) {
    if (!this.backrowRoom() || this.ownCode(this.backrow, c.code)) return BLOCK;
    if (c.code === C.salvation) return BLOCK;
    if (c.code === C.superPoly && this.hand.filter(x => !sameSlot(x, c)).length === 0) return BLOCK;
    if (c.code === C.goldenLandForever && !this.goldUp() && !this.canStartGold()) return BLOCK;
    return TRAPS.has(c.code) || QUICK.has(c.code) || !!(type(c) & TRAP) ? 21 : BLOCK;
  }

  private commandScore(o: Choice, c?: Card): number {
    switch (o.label) {
      case L.end: return 0;
      case L.main2: return 2;
      case L.pass: return 0;
      case L.shuffle: return BLOCK;
      case L.battle: {
        if (this.state.turn === 1) return BLOCK;
        const attacking = this.board.filter(x => face(x) && !!((x.position ?? ATTACK) & ATTACK) && this.safeAttack(x));
        if (!attacking.length) return this.inHand(C.evenly) && this.enemyCards().length >= 3 && this.board.length === 0 ? 18 : BLOCK;
        const damage = attacking.reduce((sum, x) => sum + Math.floor(atk(x) / (this.history.damageHalved ? 2 : 1)), 0);
        const lethal = !this.foes.length && damage >= this.state.lp[1];
        return lethal ? 500 : 18;
      }
      case L.attack:
        if (!c || !this.safeAttack(c)) return BLOCK;
        return 301 + (this.foes.length && (!c.direct || this.history.noDirect) ? -atk(c) / 250 : atk(c) / 250);
      case L.chain:
      case L.activate: return c ? this.activation(c, choiceDesc(o)) : BLOCK;
      case L.special: return c ? this.special(c) : BLOCK;
      case L.normal: return c ? this.normal(c) : BLOCK;
      case L.setSpell: return c ? this.setBackrow(c) : BLOCK;
      case L.repos:
        return c && this.main && this.state.phase === MP1 && this.state.turn > 1 && ((c.position ?? 0) & DEFENSE) &&
          atk(c) >= 1400 && this.safeAttack(c) ? 24 : BLOCK;
      case L.setMonster:
        return c && !this.board.length && !this.hasStarter() && !GENERIC_HANDTRAPS.has(c.code) &&
          (c.defense ?? 0) >= 1400 && (guardNormalSummon(c.code, level(c)) ?? 0) >= 0 ? 8 : BLOCK;
      default: this.fail(`unknown command label ${JSON.stringify(o.label)}`);
    }
  }

  private command() {
    const choices = this.p.choices ?? [];
    const forced = this.p.opcode === 16 && this.p.forced;
    const forcedChoices = forced ? choices.filter(o => o.card?.forced) : [];
    const order = ranked(forcedChoices.length ? forcedChoices : choices,
      o => this.commandScore(o, o.card ? this.detail(o.card) : undefined));
    const top = order[0];
    if (!top) this.fail('no legal native command');
    let o = top.item;
    let required = '';
    if (top.score <= 0 && this.p.opcode === 11 && !choices.some(c => c.label === L.end)) {
      const enterBattle = choices.find(c => c.label === L.battle);
      if (enterBattle) {
        o = enterBattle;
        required = 'Required battle phase · native end turn unavailable';
      }
    }
    if (top.score <= 0 && this.p.opcode === 10 && !choices.some(c => c.label === L.main2 || c.label === L.end)) {
      const targets = this.attackTargets();
      const attacks = choices.filter(c => c.label === L.attack && c.card);
      const leastLoss = ranked(attacks, c => {
        const attacker = this.detail(c.card!);
        const loss = Math.min(...targets.map(target => this.battleLoss(attacker, target)));
        return (targets.length ? -loss : 0) - atk(attacker) / 10000;
      })[0];
      if (leastLoss) {
        o = leastLoss.item;
        required = 'Required attack · minimize projected damage';
      }
    }
    if (top.score <= BLOCK && !forced && !required) this.fail('no safe native command or legal pass');
    const c = o.card ? this.detail(o.card) : undefined;
    this.history.intent = undefined;
    if (c) {
      const kind = o.label === L.activate || o.label === L.chain ? 'activate' :
        o.label === L.attack ? 'attack' : o.label === L.setSpell ? 'set' : 'summon';
      this.history.intent = { kind, card: c, desc: choiceDesc(o) };
      if (kind === 'attack') this.history.lastAttacker = c;
      if (kind === 'activate' && c.code === C.draglubion) this.history.draglubionLethal = this.numeronLethal();
    }
    const declined = top.score === 0 ? order.filter(x => x.item.card).slice(0, 3).map(x => nameOf(x.item.card!.code)).join(', ') : '';
    return this.emit({ value: o.value }, required
      ? `${required}${c ? ` · ${nameOf(c.code)}` : ''}`
      : `${o.label}${c ? ` ${nameOf(c.code)} [${Math.round(top.score)}]` : ''}${declined ? ` · held ${declined}` : ''}`, c?.code);
  }

  private source(): { code: number; desc: number; opponent?: boolean } {
    const resolving = this.history.chain.find(x => x.chainIndex === this.history.solving);
    if (resolving) return { code: resolving.code, desc: resolving.desc, opponent: resolving.controller === 1 };
    const explicit = resolvePromptCardCode(this.p);
    if (explicit) return { code: explicit, desc: this.p.description ?? this.history.intent?.desc ?? 0 };
    if (this.history.intent && this.history.intent.kind !== 'attack') return { code: this.history.intent.card.code, desc: this.history.intent.desc };
    const descriptive = Math.floor((this.p.description ?? 0) / 16);
    if (named.has(descriptive)) return { code: descriptive, desc: this.p.description! };
    return { code: 0, desc: 0 };
  }

  private effectYesNo() {
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', C.zeus);
    const p = this.p, source = this.source();
    if (p.opcode === 13 && p.description === 30 && this.ownTurn && this.battle) {
      const previous = this.history.lastAttacker;
      const attacker = previous && this.board.find(c => sameSlot(c, previous) && c.code === previous.code);
      const yes = !!attacker && this.safeAttack({ ...attacker, direct: false });
      if (yes) this.history.intent = { kind: 'attack', card: attacker, desc: 0 };
      return this.emit({ value: Number(yes) }, yes ? 'Continue safe attack after rollback' : 'Decline unsafe attack after rollback', attacker?.code);
    }
    const code = resolvePromptCardCode(p) || Math.floor((p.description ?? 0) / 16) || source.code;
    const desc = p.description ?? source.desc;
    const i = effectIndex(code, desc);
    const ownEffect = !source.opponent || !!p.card && p.card.controller === 0;
    const guard = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemyCards().length > 0, foeGyLength: this.foeGy.length,
    });
    let yes = guard, reason = 'shared effect guard';
    if (code === C.spLittleKnight && ownEffect) {
      if (i === 1) yes = undefined;
      else if (!this.spBanishWorth()) yes = false;
      else yes = undefined;
    }
    if (yes === undefined && ownEffect) {
      switch (desc) {
        case effectId(C.imsety, 2): yes = this.draws && this.deckSize() > 0; reason = 'Imsety optional draw'; break;
        case effectId(C.delta, 3): yes = this.grave && this.inDeck(C.eldlich); reason = 'Delta sends Eldlich'; break;
        case effectId(C.eldlich, 2): yes = this.monsterRoom() && this.canSummon(candidate(C.eldlich, HAND)); reason = 'summon a boosted Zombie'; break;
        case effectId(C.blackFlame, 2): yes = this.wipeWorth(code, true) >= 30; reason = 'Black Flame board wipe value'; break;
        case effectId(C.zombieVampire, 1): yes = this.monsterRoom() && !this.history.summonLocked &&
          (!this.history.taxFor(GY) || this.history.taxDraws < 2) &&
          (!this.history.darkOnly && !this.history.zombieOnly && !this.history.darkMachineOnly ||
            this.gy.some(x => monster(x) && this.canSummon(x))); reason = 'Vampire mill revival'; break;
        case effectId(C.galatea, 1): yes = this.backrowRoom() || this.inDeck(C.babel); reason = 'set Babel or Crescendo'; break;
        case effectId(C.longirsu, 1): yes = this.foes.some(face); reason = 'send a linked enemy monster'; break;
        case effectId(C.enlilgirsu, 2): yes = this.foes.some(c => face(c) && this.removal(c, 'return') >= 40) &&
          this.hand.some(x => x.code === C.worldWand || x.code === C.worldCrown || this.retain(x) <= 115); reason = 'trade spare hand card for enemy monster'; break;
        case effectId(C.conquistador, 2): yes = this.enemyCards().some(c => face(c) && this.removal(c, 'destroy') > 0); reason = 'Conquistador enemy destruction'; break;
        case effectId(C.huaquero, 2): yes = [...this.foeGy, ...this.gy].some(c => this.graveTarget(c, code) || c.controller === 1 && graveInterruptionTargetValue(c, this.frame) > 0); reason = 'Huaquero graveyard interaction'; break;
        case effectId(C.glorious, 3): yes = this.foes.some(c => this.removal(c, 'return') > 0); reason = 'Glorious bounce'; break;
        case effectId(C.minerva, 0): yes = this.goodRemoval('destroy') > 0; reason = 'Minerva enemy destruction'; break;
        case effectId(C.varudras, 3): yes = this.goodRemoval('destroy') >= 65; reason = 'detach for meaningful destruction'; break;
        case effectId(C.pressuredPlanet, 0): yes = this.searches && this.inDeck(C.fenrir); reason = 'search Fenrir'; break;
        case effectId(C.phoenix, 1):
        case effectId(C.unicorn, 1): yes = this.draws && this.deckSize() > 0; reason = 'optional draw'; break;
        case effectId(C.enlightenment, 3): yes = this.monsterRoom() && !this.history.summonLocked; reason = 'restore Lightsworn dragons'; break;
        case effectId(C.crozo, 1): yes = !this.ownTurn; reason = 'return opposing attacker'; break;
        case effectId(C.dingirsu, 0): yes = !this.keepOrcustLink() && this.board.some(x => ORCUST_LINK.has(x.code));
          reason = 'overlay spent Orcust Link'; break;
      }
    }
    if (yes === undefined && p.opcode === 12 && code) {
      const c = p.card ? this.detail(p.card) : this.cards.find(x => x.controller === 0 && x.code === code) ?? candidate(code, MZ);
      yes = this.activation(c, desc) > 0;
      reason = `trigger value for ${nameOf(code)}`;
      if (yes && !this.history.solving) this.history.intent = { kind: 'activate', card: c, desc };
    }
    if (yes === undefined && p.opcode === 13 && ownEffect && code === C.superPoly && this.fusionPlan()) {
      yes = true;
      reason = 'resolve legal Super Polymerization fusion';
    }
    if (yes === undefined && p.opcode === 13 && ownEffect && i >= 0) {
      const own = this.cards.find(x => x.controller === 0 && x.code === code);
      if (own) {
        yes = this.activation(own, desc) > 0;
        reason = `optional effect value for ${nameOf(code)}`;
      }
    }
    if (yes === undefined) yes = false, reason = `no beneficial optional effect identified for ${nameOf(code)} (${desc})`;
    const value = Number(yes);
    if (p.choices?.length && !p.choices.some(x => x.value === value)) this.fail('missing native yes/no response');
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} · ${reason}`, code);
  }

  private option() {
    const choices = this.p.choices ?? [];
    if (!choices.length) this.fail('empty option prompt');
    const source = this.source();
    const options = choices.map(choice => ({ choice, desc: optionDesc(choice) }));
    const inferred = new Set(options.map(({ desc }) => desc >>> 4).filter(code => named.has(code)));
    const pending = this.history.chain.findLast(entry => !entry.resolved && !entry.negated);
    const code = inferred.size === 1 ? [...inferred][0] : source.code || (pending?.controller === 0 ? pending.code : 0);
    const choose = (descriptions: readonly number[]) =>
      descriptions.map(desc => options.find(option => option.desc === desc)?.choice).find(choice => choice !== undefined);
    let preferred: readonly number[] | undefined;
    switch (code) {
      case C.dingirsu: preferred = this.dingirsuRemoval() >= 37 ? [1, 2] : [2, 1]; break;
      case C.talent: {
        const steal = this.foes.some(c => face(c) && (this.removal(c, 'return') >= 90 || atk(c) >= 2500));
        preferred = steal ? [1, 0, 2] : this.draws && this.deckSize() > 2 ? [0, 2, 1] : [2, 1];
        break;
      }
      case C.prosperity: preferred = this.extra.length >= 11 && !this.hasStarter() ? [1, 0] : [0, 1]; break;
      case C.extravagance: preferred = this.extra.length >= 9 && (this.gold || !this.needR8()) ? [1, 0] : [0, 1]; break;
      case C.glorious: preferred = (this.eldlichNameUp() && this.foes.length > 0 ||
        this.board.some(x => level(x) === 10) && this.extra.some(x => x.code === C.varudras)) && this.canSummon(candidate(code, MZ))
        ? [1, 2] : [2, 1]; break;
      case C.hapi: {
        const targets = this.history.hapiTargets;
        const usefulHandReturn = targets.length ? targets.every(x => x.controller === 0 && !(type(x) & EXTRA_TYPES))
          : this.gy.some(x => !monster(x) && this.retain(x) >= 110);
        preferred = usefulHandReturn ? [2, 3] : [3, 2];
        break;
      }
      case C.darkVirus: preferred = this.foeBackrow.filter(x => type(x) & TRAP).length > this.foeBackrow.filter(x => type(x) & SPELL).length
        ? [1, 0] : [0, 1]; break;
      case C.photonLord: {
        const material = choose([effectId(code, 2), 1190]);
        if (material) return this.emit({ value: material.value }, `Photon Lord · ${material.label}`, code);
        break;
      }
      case C.lightningStorm: preferred = this.foeBackrow.length >= this.foes.filter(x => (x.position ?? 0) & ATTACK).length
        ? [1, 0] : [0, 1]; break;
      case C.banshee: {
        const pyro = choose([1190, 1191]);
        if (pyro) return this.emit({ value: pyro.value }, `Banshee · ${pyro.label}`, code);
        break;
      }
      case C.thrust: {
        const spellTrap = choose([1190, 1153]);
        if (spellTrap) return this.emit({ value: spellTrap.value }, `Thrust · ${spellTrap.label}`, code);
        break;
      }
      case C.barrier: {
        const types = new Map([[1057, 0x80], [1056, FUSION], [1063, SYNCHRO], [1073, XYZ], [1074, 0x1000000]]);
        const legal = options.filter(o => types.has(o.desc));
        const best = ranked(legal, o => {
          const mask = types.get(o.desc)!;
          return this.foes.filter(x => face(x) && !!(type(x) & mask)).length * 45 -
            this.board.filter(x => face(x) && !!(type(x) & mask)).length * 30 +
            (mask === FUSION && this.foes.length === 0 ? 8 : 0);
        })[0];
        if (best) return this.emit({ value: best.item.choice.value }, `Dimensional Barrier · ${best.item.choice.label}`, code);
        break;
      }
    }
    for (const index of preferred ?? []) {
      const hit = choose([effectId(code, index)]);
      if (hit) return this.emit({ value: hit.value }, `Choose ${nameOf(code)} mode ${index} · ${hit.label}`, code);
    }
    if (choices.length === 1) return this.emit({ value: choices[0].value }, `Only legal option · ${choices[0].label}`, code);
    // Option 14 also lets the core order simultaneous triggers with unrelated descriptions.
    if (inferred.size > 1 && options.every(o => named.has(o.desc >>> 4))) {
      const chosen = ranked(options, o => {
        const id = o.desc >>> 4;
        const c = this.cards.find(x => x.controller === 0 && x.code === id);
        return (c ? this.activation(c, o.desc) : 0) + (id === C.girsu ? 5 : 0);
      })[0];
      return this.emit({ value: chosen.item.choice.value }, `Order simultaneous effect · ${chosen.item.choice.label}`, chosen.item.desc >>> 4);
    }
    this.fail(`unrecognized option for ${nameOf(code)} [${options.map(o => o.desc || o.choice.label).join(', ')}]`);
  }

  private millValue(c: Card, source: number): number {
    if (HORUS_BODIES.has(c.code)) {
      if (this.ownCode([...this.gy, ...this.board], c.code) || this.history.revived.has(c.code)) return -60;
      const shared = horusSelection(c, C.sarcophagus, H.send, this.frame, this.horusContext()) ?? 500;
      return (source === C.sarcophagus || this.hasCoffinAccess() ? 147 : 56) + (shared - 500) / 10 -
        (this.inHand(c.code) ? 58 : 0) - (this.canSummon(c) ? 0 : 90);
    }
    if (c.code === C.eldlich) return this.ownCode(this.gy, c.code) ? 80 : 180;
    if (c.code === C.harp) return this.used(c.code, GY, 0) || this.ownCode(this.gy, c.code) ? 37 : 193;
    if (c.code === C.orcustKnightmare) return this.ownCode(this.gy, c.code) ? 48 : 173;
    if (c.code === C.worldWand) return this.banished.some(x => ORCUST.has(x.code) && !this.ownCode(this.gy, c.code)) ? 205 : 145;
    if (c.code === C.cymbal) return this.ownCode(this.gy, C.dingirsu) ? 198 : this.ownCode(this.gy, c.code) ? 52 : 127;
    if (c.code === C.conquistador || c.code === C.huaquero) return 145;
    if (c.code === C.lubellion) return this.board.some(x => BYSTIAL.has(x.code)) || this.inDeck(C.regained) ? 179 : 95;
    if (c.code === C.saronir && this.inDeck(C.lubellion)) return 164;
    if (c.code === C.regained) return this.inDeck(C.lubellion) ? 31 : 95;
    if (c.code === C.wulf) return this.canSummon(c) ? 180 : 47;
    if (c.code === C.felis) return this.canSummon(c) && monster(candidate(source, MZ)) ?
      (this.board.some(x => level(x) === 4 && !(type(x) & TUNER)) ? 194 : 169) : 53;
    if (c.code === C.weiss) return this.gy.some(x => LIGHTSWORN.has(x.code) && x.code !== c.code && this.canSummon(x)) ? 197 : 115;
    if (c.code === C.dragonling) return this.inDeck(C.punishmentDragon) ? 155 : 110;
    if (c.code === C.raiden) return this.inHand(C.weiss) ? 136 : 73;
    if (c.code === C.salvation && this.inDeck(C.eagle)) return 183;
    if (c.code === C.blackGoat) return 115;
    return 32;
  }

  private stoneSearchValue(c: Card) {
    const id = c.code;
    if (this.inHand(id)) return 30;
    const filled = this.level8s() + new Set(this.gy.filter(x => this.horusReady(x.code)).map(x => x.code)).size;
    if (id === C.imsety && this.inDeck(C.sarcophagus) && !this.live(C.sarcophagus, 0) &&
      !this.used(id, HAND, 0)) return 275;
    if (HORUS_BODIES.has(id) && this.coffin() && !this.history.revived.has(id) &&
      !this.ownCode([...this.board, ...this.gy], id) && this.canSummon(c) && this.grave && this.monsterRoom() &&
      filled < 2 && this.live(C.sarcophagus, 0) && this.history.coffinMills < 4) return id === C.hapi ? 267 : 258;
    if (id === C.blackFlame && this.board.some(x => HORUS_BODIES.has(x.code)))
      return this.goodRemoval('send') > 65 ? 280 : 248;
    return 125;
  }

  private stoneReturnValue(c: Card) {
    return 175 - this.retain(c) + (this.hand.filter(x => x.code === c.code).length > 1 ? 70 : 0) -
      (c.code === C.blackFlame && this.goodRemoval('send') > 50 ? 50 : 0);
  }

  private searchValue(c: Card, source: number) {
    const id = c.code, inHand = this.inHand(id);
    if (source === C.imsety) return id === C.sarcophagus ? 360 : 0;
    if (source === C.stone) return this.stoneSearchValue(c);
    if (source === C.setRotation && this.hint() === effectId(C.setRotation, 1))
      return id === C.village ? 310 : id === C.pressuredPlanet ? 20 : 100;
    if (FIELDS.has(id)) {
      if (id === C.stone) return !this.coffin() && !inHand ? 257 : 100;
      if (id === C.pressuredPlanet) return this.inDeck(C.fenrir) && !this.inHand(C.fenrir) ? 205 : 60;
      if (id === C.babel) return !inHand && !this.live(id, 0) ? 265 : 54;
      if (id === C.delta) return !this.ownCode(this.gy, C.eldlich) ? 255 : 142;
      if (id === C.village) return this.board.some(x => race(x) === SPELLCASTER) ? 181 : 45;
    }
    if (source === C.galatea) {
      if (id === C.babel) return !this.live(id, 0) && !this.inHand(id) ? 265 : 75;
      if (id === C.crescendo) return 249;
    }
    if (source === C.galateaI && id === C.babel && !this.live(id, 0)) return 275;
    if (source === C.lubellion && id === C.regained && !this.live(id, 0)) return 274;
    if (source === C.banshee && id === C.starship && !inHand) return 270;
    if (source === C.cursed) {
      if (id === C.eldlich) return !inHand && !this.goldUp() && !this.ownCode(this.gy, id) ? 265 : 91;
      if (id === C.conquistador) return this.goldUp() || this.canStartGold() ? 232 : 144;
      if (id === C.huaquero) return this.foeGy.length ? 205 : 145;
    }
    if (source === C.scarlet || source === C.white || source === C.rabbit) {
      if (id === C.conquistador) return 245;
      if (id === C.huaquero) return this.foeGy.length ? 221 : 162;
      if (id === C.glorious) return this.goldUp() ? 211 : 155;
      if (id === C.goldenLandForever) return this.goldUp() && this.board.filter(x => race(x) === ZOMBIE).length >= 2 ? 262 : 147;
    }
    if (ELIXIRS.has(id)) return id === C.scarlet ? 246 : id === C.white ? 222 : 174;
    if (source === C.charge) {
      if (id === C.dragonling && !inHand && this.gy.some(x => LIGHTSWORN.has(x.code))) return 281;
      if (id === C.raiden && !inHand) return 249;
      if (id === C.weiss && this.hand.some(x => LIGHTSWORN.has(x.code) && x.code !== C.weiss)) return 267;
      if (id === C.felis || id === C.wulf) return this.inHand(C.weiss) ? 170 : 24;
    }
    if (id === C.lubellion && !inHand && !this.ownCode(this.gy, id)) return 262;
    if (id === C.magnamhut && !inHand) return 253;
    if (id === C.druiswurm && this.foes.length) return 237;
    if (id === C.saronir && this.inDeck(C.lubellion)) return 225;
    if (id === C.wyverburster || id === C.collapserpent) return !inHand ? 185 : 82;
    if (source === C.crescendo && id === C.girsu) return inHand ? 144 : 261;
    if (id === C.sarcophagus && !this.live(id, 0) && !inHand) return 272;
    if (id === C.imsety && !inHand && this.inDeck(C.sarcophagus)) return 270;
    if (!this.hasStarter() && (id === C.girsu || id === C.delta || id === C.charge)) return 254;
    return this.retain(c) + (inHand ? -55 : 30);
  }

  private reviveValue(c: Card, source: number) {
    if (!this.canSummon(c)) return BLOCK;
    if (c.code === C.eldlich) return 271;
    if (c.code === C.dingirsu && (this.enemyCards().length || this.banished.some(x => race(x) === MACHINE))) return 268;
    if (source === C.harp && c.code === C.girsu) return this.used(c.code, MZ, 0) ? 199 : 278;
    if (c.code === C.galatea || c.code === C.enlilgirsu) return 222;
    if (c.code === C.dragonling && this.lightsworn) return 257;
    if (c.code === C.raiden || c.code === C.felis || c.code === C.weiss)
      return this.board.some(x => level(x) === 4 && !(type(x) & TUNER)) ? 258 : 200;
    if (c.code === C.magnamhut || c.code === C.druiswurm) return 227;
    if (HORUS_BODIES.has(c.code)) return this.horusReady(c.code) && this.coffin() ? 109 : 199;
    return 90 + atk(c) / 30 + (level(c) === 8 && this.needR8() ? 52 : 0);
  }

  private material(c: Card, source: number, selected: readonly Card[]) {
    if (source === C.lavaGolem) return this.removal(c, 'send');
    if (source === C.protoStar) return selected.some(x => attr(x) === attr(c)) ? BLOCK :
      c.location === GY ? this.bystialTarget(c) + 35 : boss(c) ? -350 : 30;
    if (source === C.darkVirus) return attr(c) === DARK && atk(c) >= 2500 ? (boss(c) ? -350 : 170 - atk(c) / 100) : BLOCK;
    if (source === C.superPoly) {
      if (this.history.superPolyMaterials.some(x => sameSlot(x, c) && x.code === c.code)) return 1000;
      if (c.controller === 1) return this.removal(c, 'send') + 185;
    }
    if (source === C.dingirsu && ORCUST_LINK.has(c.code)) {
      if (this.keepOrcustLink()) return -350;
      if (c.code === C.galateaI) return 239;
      return 220;
    }
    if (source === C.zeus && c.location === MZ) return this.zeusWorth(c) ? zeusMaterial(c) : BLOCK;
    if (source === C.typhon && type(c) & XYZ) return (c.overlays?.length ?? 0) * 28 + (boss(c) ? -100 : 0);
    if (source === C.lubellion && this.lubellionTribute(c)) {
      if (c.code === C.druiswurm && this.foes.some(x => face(x) && (x.specialSummoned ?? (this.history.specialSlots.has(slot(x)) || !!(type(x) & EXTRA_TYPES))))) return 270;
      if (c.code === C.saronir) return 245;
      if (c.code === C.baldrake) return this.used(c.code, MZ) || this.used(c.code, MZ, 1) ? 252 : 100;
      return boss(c) ? -300 : 150;
    }
    if (source === C.eldlichFusion && GOLD_LAND.has(c.code)) return 245;
    if (source === C.ipMasquerena && c.code === source) return 280;
    if (boss(c)) return -340;
    if (source === C.vanity || source === C.majesty) {
      if (c.code === C.eagle || type(c) & TOKEN) return 240;
      if (HORUS_BODIES.has(c.code)) return (c.code === C.imsety ? 120 : 180) - atk(c) / 100;
    }
    if (source === C.galateaI || source === C.galatea || source === C.longirsu || source === C.enlilgirsu) {
      if (source === C.galatea && ORCUST.has(c.code) && !selected.some(x => ORCUST.has(x.code))) return 233;
      if (ORCUST_LOCK.has(c.code) && c.location === MZ) return this.used(c.code, GY, 0) ? 158 : 220;
      if (c.code === C.girsu) return 212;
      if (c.code === C.galateaI) return 209;
    }
    if (source === C.athena && LIGHTSWORN.has(c.code)) return 208 + (c.code === C.dragonling ? 18 : 0);
    if (c.code === C.eldlich || c.code === C.fenrir || c.code === C.baldrake) return 13;
    if (HORUS_BODIES.has(c.code)) {
      const rank8Source = !!(PRINTED[source]?.[0] & XYZ) && PRINTED[source]?.[1] === 8;
      if (!rank8Source && this.needR8() && this.level8s() <= 2 && !this.live(C.skillDrain)) return 26;
      if (!this.history.revived.has(c.code)) return 172;
      return 152 - atk(c) / 140 - (c.code === C.hapi ? 8 : 0);
    }
    return 157 - atk(c) / 120 + (c.code === C.druiswurm || c.code === C.dragonling ? 32 : 0);
  }

  private hint() { return Number(this.p.hint) || this.history.hint; }

  private numberOneExtraValue(c: Card) {
    return (boss(c) ? 80 : 0) + publicFieldFollowupValue({ ...c, location: MZ, position: ATTACK }) + atk(c) / 100
      - publicGraveRemovalValue({ ...c, location: GY }) / 2;
  }

  private numberOneDestroyValue(c: Card) {
    const removal = this.removal(c, 'destroy', true);
    const damage = Math.floor(atk(c) / 2);
    if (removal <= 0 || c.location !== MZ || !face(c)) return removal;
    return removal + (damage >= this.state.lp[1] ? 3000 : damage / 30);
  }

  private selectionScore(c: Card, source: number, desc: number, hint: number, selected: readonly Card[], material: boolean): number {
    const loc = c.location, own = c.controller === 0, i = effectIndex(source, desc);
    if (loc & OVERLAY || hint === H.detach) return this.fodder({ ...c, location: OVERLAY });
    if (source === C.evenly) {
      if (!own) return this.removal(c, 'banish');
      const liveBoss = boss(c) && face(c) && !disabled(c);
      const restart = c.code === C.sarcophagus || c.code === C.stone;
      return -this.retain(c) - (liveBoss ? 230 : 0) -
        (restart && this.gy.some(x => HORUS_BODIES.has(x.code)) ? 110 : 0);
    }
    if (source === C.spheres && own && loc === MZ && c.code === source && (hint === H.release || this.p.opcode === 20))
      return 300;
    if (loc === GY && this.graveTarget(c, source)) return 1000;
    if (material) return this.material(c, source, selected);
    if (source === C.spLittleKnight && i !== 1 && own && onField(c)) return BLOCK - this.retain(c);
    if (source === C.setRotation && loc === DECK) return this.searchValue(c, source);
    if (source === C.zombieVampire && loc === GY || hint === H.summon && loc !== EXTRA) return this.reviveValue(c, source);
    if (source === C.draglubion && (loc === EXTRA || loc === GY)) return c.code === C.numeron ? (hint === H.xyz ? 0 : 310) :
      c.code === C.hope ? 290 : 110;
    if (source === C.prosperity && loc === EXTRA) return this.extraBanishValue(c);
    if (loc === EXTRA && (source === C.superPoly || source === C.ipMasquerena)) {
      if (!this.canSummon(c)) return BLOCK;
      if (source === C.ipMasquerena) return c.code === C.spLittleKnight ? 269 : c.code === C.unicorn ? 244 : 70;
      const plan = this.fusionPlan([c]);
      return (plan ? plan.score + (plan.decisive ? 80 : 0) : BLOCK) +
        (c.code === C.madEldlich ? 35 : c.code === C.garura ? 24 : 0);
    }
    if (!own && source === C.numberOne) {
      if (loc === EXTRA) return this.numberOneExtraValue(c);
      if (loc === GY) return publicGraveRemovalValue(c, this.frame);
      if (onField(c) && (i === 2 || hint === H.destroy)) return this.numberOneDestroyValue(c);
    }
    if (!own && (loc === HAND || loc === DECK)) return this.retain(c) + (monster(c) && level(c) <= 4 ? 35 : 0);
    if (!own && onField(c)) {
      if (source === C.orcustKnightmare && hint === H.face) return -280;
      if (source === C.droplet || source === C.felgrand) return publicNegationTargetValue(c, { ...this.frame, targeted: source === C.felgrand });
      const mode = hint === H.destroy || source === C.conquistador || source === C.phoenix || source === C.minerva ? 'destroy' :
        hint === H.banish || source === C.spLittleKnight || source === C.fenrir || source === C.baldrake ? 'banish' :
        hint === H.bounce || hint === H.recycle || [C.spheres, C.unicorn, C.glorious, C.typhon, C.talent].some(x => x === source) ? 'return' : 'send';
      if (source === C.spLittleKnight && i === 1 && selected.some(x => x.controller === 1)) return -250;
      return this.removal(c, mode, ![C.imsety, C.dingirsu, C.blackFlame, C.conquistador, C.typhon].some(x => x === source));
    }
    if (!own && loc === GY)
      return source === C.called && calledEffectTarget(candidate(C.called, SZ), this.frame) === c.code ? 325 :
        source === C.hapi ? (publicGraveRemovalValue(c, this.frame) > 105 ? 80 : -75) :
          BYSTIAL.has(source) ? this.bystialTarget(c) : publicGraveRemovalValue(c, this.frame);
    if (loc === DECK) {
      if (hint === H.send || [C.sarcophagus, C.foolish, C.girsu, C.orcustKnightmare, C.athena, C.saronir].some(x => x === source))
        return this.millValue(c, source);
      if ([C.harp, C.scarlet, C.white, C.eldlichFusion, C.spheres].some(x => x === source) && hint !== H.set)
        return this.reviveValue(c, source);
      return this.searchValue(c, source);
    }
    if (source === C.sarcophagus || source === C.imsety && loc === HAND) return this.fodder(c);
    if (loc === HAND) {
      if (source === C.weiss && (c.code === C.felis || c.code === C.wulf)) return 262;
      if (source === C.stone || source === C.enlilgirsu && hint === H.recycle) return this.stoneReturnValue(c);
      if (source === C.eldlich && (hint === H.summon || monster(c))) return this.reviveValue(c, source);
      return this.fodder(c);
    }
    if (loc === GY || loc === BANISHED) {
      if (BYSTIAL.has(source) && i !== 1) return this.bystialTarget(c);
      if (source === C.wyverburster || source === C.collapserpent) return this.bystialTarget(c);
      if (source === C.cymbal || source === C.weiss || source === C.worldWand || source === C.regained && i === 1)
        return this.reviveValue(c, source);
      if (source === C.dingirsu) return ORCUST_LOCK.has(c.code) ? 179 : 124;
      if (source === C.galatea || source === C.longirsu)
        return (c.code === C.harp ? 190 : c.code === C.orcustKnightmare ? 176 : 130) - (this.ownCode(this.gy, C.worldWand) && ORCUST.has(c.code) ? 22 : 0);
      if (source === C.galateaI && (hint === H.banish || i === 1)) return ORCUST_LOCK.has(c.code) && !this.used(c.code, GY, 0) ? 10 : 130;
      if (source === C.starship) return HORUS_BODIES.has(c.code) && !this.ownCode(this.gy, c.code) ? 145 : 164 - this.retain(c) / 4;
      if (source === C.athena && loc === GY)
        return (this.ownCode(this.banished, c.code) ? 22 : 118) -
          (c.code === C.dragonling || c.code === C.raiden ? 27 : 0);
      if (source === C.regained && i === 0) return 150 - this.retain(c) / 3;
      if (source === C.disPater) return i === 0 ? this.reviveValue(c, source) : c.controller === 1 ? 180 : 105;
      const shared = horusSelection(c, source, hint, this.frame, this.horusContext());
      return shared ?? this.searchValue(c, source);
    }
    if (!own) return -25;
    if (source === C.orcustKnightmare && hint === H.face) return atk(c) / 30 + 100;
    if (source === C.droplet && loc === SZ && (c.code === C.sarcophagus || c.code === C.stone)) return -370;
    if (source === C.eldlich && loc === SZ) return [C.sarcophagus, C.stone].some(x => x === c.code) ? -330 :
      (c.code === C.cursed || c.code === C.delta ? 248 : this.fodder(c));
    if (source === C.spLittleKnight && i === 1 && selected.some(x => x.controller === 0)) return -280;
    if (source === C.spheres && c.code === source && hint === H.release) return 270;
    const guard = guardBossCostScore(c, source, boss);
    if (guard !== undefined) return guard;
    return this.fodder(c) - (source ? 0 : 30);
  }

  private extraBanishValue(c: Card) {
    if (c.code === C.banshee && !this.bansheeTarget()) return 265;
    if (this.extra.filter(x => x.code === c.code).length > 1) return 255;
    if (c.code === C.numeron || c.code === C.draglubion) return this.state.turn === 1 ? 175 : 10;
    if (c.code === C.felgrand || c.code === C.garunix || c.code === C.numberOne || c.code === C.typhon || c.code === C.coach) return 179;
    if (c.code === C.zombieVampire || c.code === C.photonLord || c.code === C.hope || c.code === C.dingirsu ||
      c.code === C.varudras || c.code === C.galatea || c.code === C.athena) return -70;
    return 126;
  }

  private selectCards() {
    const p = this.p, hint = this.hint();
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const { code: source, desc, opponent } = this.source();
    const min = p.min ?? 1, max = p.max ?? min;
    if (source === C.spLittleKnight && effectIndex(source, desc) !== 1 && expandFieldFirstSelection(p, hint) &&
      !pool.some(c => c.controller === 1 && this.removal(c, 'banish', true) > 0) && this.foeGy.length)
      return this.emit({ cancel: true }, 'Open the graveyard targets for S:P Little Knight', source);
    if (p.opcode === 15 && !opponent && (this.history.intent?.kind === 'attack' || hint === H.attack) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.frame.chains.length, min, max, pool)) {
      const previous = this.history.lastAttacker;
      const attacker = previous ? this.board.find(c => sameSlot(c, previous)) ?? previous
        : this.board.find(c => (c.position ?? 0) & ATTACK);
      if (!attacker) this.fail('attack target offered without an observed attacker');
      const best = ranked(pool, c => this.battleTarget(attacker, c))[0];
      if (best.score > 0)
        return this.emit({ indices: [best.index] }, `Battle target ${nameOf(best.item.code)} for ${nameOf(attacker.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', attacker.code);
      const required = ranked(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [required.index] },
        `Required attack target ${nameOf(required.item.code)} for ${nameOf(attacker.code)} · minimize projected damage`, required.item.code);
    }
    const explicitMaterial = [H.fusion, H.synchro, H.xyz, H.link, H.tribute].includes(hint);
    const summonIntent = this.history.intent?.kind === 'summon';
    const material = (explicitMaterial || summonIntent && (source === C.protoStar || source === C.enlightenment)) &&
      pool.some(c => c.location === MZ || c.location === GY) ||
      isMaterialSelectionPrompt(p.opcode, source, pool, NON_MATERIAL, FUSION_SOURCES) &&
      (p.opcode === 20 || summonIntent || source === C.superPoly || source === C.ipMasquerena ||
        !source && ![H.send, H.destroy, H.banish, H.add, H.summon, H.operate].includes(hint));
    const reason = `${material ? 'Materials' : 'Selection'} for ${nameOf(source)} · hint ${hint || 'none'}`;
    const targetName = (c: Card) => `${c.controller === 0 ? 'own' : 'opponent'} ${nameOf(c.code)}`;
    const score = (c: Card) => this.selectionScore(c, source, desc, hint, selected, material);
    const order = ranked(pool, score);
    if (p.opcode === 20) {
      const indices = this.selectTributes(pool, min, max, score);
      return this.emit({ indices }, `Tribute ${indices.map(i => targetName(pool[i])).join(', ')} for ${nameOf(source)}`, source);
    }
    if (p.opcode === 26) {
      const paired = source === C.spLittleKnight && effectIndex(source, desc) !== 0;
      const best = order[0];
      if (p.finishable && (
        !best ||
        paired && (shouldStopPairedUnselect(selected, pool, boss) ||
          selected.some(c => c.controller === 0) && selected.some(c => c.controller === 1)) ||
        material || selected.length >= max || best.score <= (source === C.droplet ? 120 : 0)
      )) return this.emit({ cancel: true }, `Finish ${reason} · ${selected.length} selected`, source);
      if (!best) {
        if (p.cancelable && selected.length === 0 && (source || hint))
          return this.emit({ cancel: true }, `Cancel ${reason} · no legal candidates`, source);
        this.fail('toggle prompt has no selectable candidate or supported finish');
      }
      return this.emit({ indices: [best.index] }, `${reason} · pick ${targetName(best.item)}`, best.item.code);
    }
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min || pool.length < min) {
      if (!pool.length && p.cancelable && (source || hint))
        return this.emit({ cancel: true }, `Cancel ${reason} · no legal candidates`, source);
      this.fail(`invalid card selection bounds ${min}..${max} for ${pool.length} candidates`);
    }
    const indices: typeof order = [];
    const races = new Set<number>();
    const attributes = new Set<number>();
    const extraCopies = new Map<number, number>();
    const variable = this.selectionCount(source, hint, order, min, max);
    for (const entry of order) {
      if (indices.length >= variable) break;
      if (source === C.athena && entry.item.location === DECK) {
        if (races.has(race(entry.item))) continue;
        races.add(race(entry.item));
      }
      if (source === C.protoStar && material) {
        if (attributes.has(attr(entry.item))) continue;
        attributes.add(attr(entry.item));
      }
      if (source === C.prosperity && entry.item.location === EXTRA) {
        const used = extraCopies.get(entry.item.code) ?? 0;
        const remaining = this.extra.filter(x => x.code === entry.item.code).length;
        if (used > 0 && remaining - used <= 1 && order.filter(x => x.item.code !== entry.item.code).length >= variable) continue;
        extraCopies.set(entry.item.code, used + 1);
      }
      indices.push(entry);
    }
    if (indices.length < min) this.fail(`cannot meet minimum ${min} for ${reason}`);
    if (source === C.hapi) this.history.hapiTargets = indices.map(x => x.item);
    if (source === C.superPoly && indices[0]?.item.location === EXTRA)
      this.history.superPolyMaterials = this.fusionPlan([indices[0].item])?.materials ?? [];
    return this.emit({ indices: indices.map(x => x.index) }, `${reason} · ${indices.map(x => targetName(x.item)).join(', ') || 'choose none'}`, indices[0]?.item.code);
  }

  private selectionCount(source: number, hint: number, order: readonly { item: Card; score: number }[], min: number, max: number) {
    if (min === max) return min;
    if (source === C.droplet && order[0]?.item.controller === 0) {
      const useful = this.foes.filter(x => face(x) && !disabled(x) && (publicNegationTargetValue(x, this.frame) > 85 || atk(x) >= 2400)).length;
      return Math.max(min, Math.min(max, useful, order.filter(x => x.score >= 120).length));
    }
    if (source === C.athena || source === C.minerva && hint === H.destroy) {
      const reserve = source === C.athena && order[0]?.item.location === GY ? 1 : 0;
      return Math.max(min, Math.min(max, Math.max(0, order.filter(x => x.score >= 60).length - reserve)));
    }
    return min;
  }

  private selectTributes(pool: readonly Card[], min: number, max: number, score: (c: Card) => number) {
    if (min < 0 || max < 0) this.fail('invalid tribute bounds');
    type Group = { indices: number[]; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0 }]]);
    for (const [index, card] of pool.entries()) {
      const next = new Map(groups);
      for (const [key, g] of groups) {
        if (g.indices.length >= max) continue;
        const weight = Math.min(min, Number(key.split(':')[1]) + (card.tribute ?? 1));
        const count = g.indices.length + 1;
        const cost = g.score + score(card);
        const id = `${count}:${weight}`;
        if (cost > (next.get(id)?.score ?? -Infinity)) next.set(id, { indices: [...g.indices, index], score: cost });
      }
      groups = next;
    }
    const legal = [...groups].filter(([key]) => Number(key.split(':')[1]) === min).map(([, group]) => group);
    const best = legal.sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no tribute combination reaches release value ${min}`);
    return best.indices;
  }

  private sum() {
    const p = this.p, target = p.target, mode = p.mode ?? 0;
    if (target === undefined || !Number.isInteger(target) || target <= 0 || mode !== 0 && mode !== 1) this.fail('malformed native sum');
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const maximum = Math.min(63 - mandatory.length, mode === 1 ? pool.length : (p.max || pool.length));
    const min = p.min ?? 0;
    const source = this.source().code;
    type Group = { indices: number[]; high: number; low: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0:0:0', { indices: [], high: 0, low: 0, least: Infinity, score: 0 }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      const fixed = index < mandatory.length;
      const parameter = (c.parameter ?? level(c)) >>> 0;
      const low = parameter & 0x80000000 ? parameter & 0x7fffffff : parameter & 0xffff;
      const high = parameter & 0x80000000 ? low : (parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= maximum) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.high + value;
          const floor = g.low + Math.min(low, high);
          const least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const score = g.score + (fixed ? 0 : this.material(c, source, []));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, high: total, low: floor, least, score });
        }
      }
      groups = next;
    }
    const legal = [...groups.values()].filter(g => mode === 1 ? g.high >= target :
      g.high === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0));
    const best = legal.sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for native sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${nameOf(source)} · ${best.indices.map(i => nameOf(pool[i].code)).join(', ')}`, source);
  }

  private places() {
    const source = this.source().code;
    const count = Math.max(1, this.p.count ?? 1), pool = this.p.places ?? [];
    const backrows = this.foeBackrow.filter(c => !face(c));
    const otherSZoneColumns = (sequence: number) => backrows.some(x => x.sequence === 4 - sequence);
    const order = ranked(pool, p => {
      if (this.p.opcode === 24) return (p.controller === 1 ? 20 : 0) + (p.location === MZ ? 10 : 0);
      if (p.controller === 1) return -50;
      if (p.location === SZ && p.sequence === 5 && FIELDS.has(source)) return 50;
      if (p.location === MZ && p.sequence >= 5) return PRINTED[source]?.[0] & LINK ? 40 : 10;
      if (p.location === SZ && this.history.impermColumns.has(p.sequence)) return -100;
      if (p.location === SZ && source === C.impulse) return otherSZoneColumns(p.sequence) ? 5 : 20;
      return 20 - Math.abs(p.sequence - 2) - (p.location === SZ && otherSZoneColumns(p.sequence) ? 8 : 0);
    });
    if (order.length < count) this.fail(`expected ${count} distinct offered places`);
    const selected = order.slice(0, count);
    return this.emit({ indices: selected.map(x => x.index) },
      `Choose native zone(s) ${selected.map(x => `${x.item.controller}/${x.item.location}/${x.item.sequence}`).join(', ')}`, source);
  }

  private position() {
    const code = resolvePromptCardCode(this.p);
    const c = this.history.intent?.card.code === code ? this.history.intent.card : candidate(code, MZ);
    const attackNow = this.state.phase === MP1 && this.ownTurn && this.state.turn > 1 && this.safeAttack(c);
    const draglubionLethal = code === C.numeron && this.source().code === C.draglubion &&
      (this.history.draglubionLethal || this.numeronLethal());
    const wanted = draglubionLethal || type(c) & LINK || attackNow && this.coffinCanSend(c)
      ? ATTACK : publicBattlePosition(c, this.cards, attackNow);
    const options = this.p.choices ?? [];
    const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(pos => options.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal position');
    return this.emit({ value }, `Position ${value} for ${nameOf(code)}`, code);
  }

  private counters() {
    const count = this.p.count, cards = (this.p.cards ?? []).map(c => this.detail(c));
    if (count === undefined || !Number.isInteger(count) || count < 0) this.fail('invalid requested counter count');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const entry of ranked(cards, c => c.controller === 1 ? Math.max(0, this.removal(c, 'send')) : -this.retain(c))) {
      counts[entry.index] = Math.min(remaining, entry.item.available ?? 0);
      remaining -= counts[entry.index];
    }
    if (remaining !== 0) this.fail('offered counter capacities cannot meet the requested count');
    return this.emit({ counts }, `Allocate ${count} counters within native capacities`);
  }

  private declareFlags() {
    const choices = this.p.choices ?? [], count = this.p.count ?? 1;
    const source = this.source().code;
    const valueOf = this.p.opcode === 140 ? race : attr;
    const order = ranked(choices, o =>
      this.foes.filter(x => face(x) && valueOf(x) & o.value).length * 20 +
      this.board.filter(x => face(x) && valueOf(x) & o.value && (source !== C.protoStar || x.code !== C.protoStar)).length *
        (source === C.mudragon ? 32 : -14));
    if (!count || order.length < count) this.fail('missing native race/attribute options');
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${this.p.opcode === 140 ? 'race' : 'attribute'}`, source);
  }

  private declareCard() {
    const filters = this.p.filters ?? [];
    const pool = this.p.announceCards ?? [...this.cards.filter(c => monster(c) && c.code), ...this.library];
    const valid = pool.filter(c => c.code > 0 && !(type(c) & TOKEN) && !c.alias && this.matchesDeclaration(c, filters));
    const enemy = this.enemyChain();
    const mostUrgent = enemy?.location === MZ ? enemy.card : this.history.lastSummon?.controller === 1
      ? this.history.lastSummon.code : this.history.lastOpponentMoveToGrave;
    const top = ranked(valid, c => {
      const code = artworkCode(c.code);
      const threats = this.foes.filter(x => x.code === code && face(x) && !disabled(x));
      return Number(mostUrgent === code) * 150 + threats.reduce((sum, x) => sum + Math.max(0, this.removal(x, 'send')), 0) +
        this.foeGy.filter(x => x.code === code).length * 38 - this.cards.filter(x => x.code === code && x.controller === 0).length * 43 +
        (boss(c) ? 25 : 0);
    })[0];
    if (!top) this.fail('native announcement yielded no declarable card');
    return this.emit({ value: top.item.code }, `Declare ${nameOf(artworkCode(top.item.code))} from public threats`, artworkCode(top.item.code));
  }

  private matchesDeclaration(c: Card, filters: readonly number[]) {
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
        let matched = false;
        for (let packed = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); packed; packed >>= 16n) {
          const chunk = Number(packed & 0xffffn);
          if ((chunk & 0xfff) === (set & 0xfff) && (chunk & set & 0xf000) === (set & 0xf000)) matched = true;
        }
        stack.push(Number(matched));
      } else if (op >= 0x40000102 && op <= 0x40000104) stack.push(Number(!!(pop() & [type(c), race(c), attr(c)][op - 0x40000102])));
      else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.effectYesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const cards = (this.p.cards ?? []).map(c => this.detail(c));
        const source = this.source().code;
        const order = ranked(cards, c => this.p.opcode === 25 ? this.searchValue(c, source) :
          this.activation(c, c.description ?? 0));
        if (!order.length) this.fail('empty native sort');
        return this.emit({ indices: order.map(c => c.index) }, this.p.opcode === 25 ? 'Order cards by follow-up value' : 'Order native chain candidates');
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const available = this.p.choices?.find(o => o.value === 2);
        if (!available) this.fail('missing rock-paper-scissors response');
        return this.emit({ value: available.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.declareFlags();
      case 142: return this.declareCard();
      case 143: {
        const options = this.p.choices ?? [];
        const pick = ranked(options, o => this.foes.filter(c => face(c) && level(c) === Number(o.label)).length)[0];
        if (!pick) this.fail('missing number declaration options');
        return this.emit({ value: pick.item.value }, `Declare number ${pick.item.label}`);
      }
      default: return this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`HorusPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class HorusPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: HorusDeck;
  private readonly memory = new Memory();

  constructor(deck: HorusDeck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    // Card declaration filters and answers use physical IDs, like native choice indices.
    view.prompt!.announceCards = state.prompt.announceCards;
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt!, this.memory, this.deck).answer();
    this.memory.decisions++;
    this.memory.trace.push({ turn: view.turn, opcode: view.prompt!.opcode, reason: decision.reason, code: decision.code });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'horus' as const, turn: m.turn, decisions: m.decisions,
      locks: { darkOnly: m.darkOnly, darkMachineOnly: m.darkMachineOnly, zombieOnly: m.zombieOnly, summonLocked: m.summonLocked,
        drawLocked: m.drawLocked, searchLocked: m.searchLocked, effectAttributes: m.effectLocks },
      trace: [...m.trace],
    };
  }
}
