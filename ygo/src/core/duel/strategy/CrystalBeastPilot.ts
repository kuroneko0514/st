import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, resolvePromptCardCode,
  SHARED_LOC as L, SHARED_POS as P, shouldStopPairedUnselect,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicMonsterEffectTax, publicRemovalWindowValue, publicXyzMaterialRemovalValue, publicSynchroMaterialRemovalValue,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow,
  publicEffectClearsBoard, publicEffectSpecialSummons, publicFieldEffectAlreadyNegated, publicMonsterTargetable,
  publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
  type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';

import { DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax } from './SharedUtilityPolicy.ts';

export const CRYSTAL_BEAST_CARDS = {
  decode: 1861629, // 解码语者
  oneForOne: 2295440, // 一对一
  promethean: 2772337, // 赐炎之咎姬
  goldenRule: 3574681, // 金科玉条
  apollousa: 4280258, // 召命之神弓-阿波罗萨
  salvation: 5611760, // 拯救的桥梁
  tornado: 6983839, // 龙卷龙
  sapphire: 7093411, // 宝玉兽 青玉飞马
  promise: 8275702, // 宝玉的契约
  bond: 9334391, // 宝玉的牵绊
  snakeAsh: 9674034, // 蛇眼梣树灵
  reptilianne: 9763474, // 盛悴之致命毒蜥
  imperm: 10045474, // 无限泡影
  heart: 10938846, // 心之桥梁
  miracle: 11155484, // 宝玉的奇迹
  advancedDark: 12644061, // 高等暗黑结界
  awakening: 12877076, // 宝玉神觉醒
  ash: 14558127, // 灰流丽
  colossus: 15291624, // 超雷龙-雷龙
  arionpos: 19211362, // 星义旗舰兽
  amblowhale: 20665527, // 登陆群舰 游走巨鲸
  cobalt: 21698716, // 宝玉兽 钴尖晶鹰
  chidori: 22653490, // 电光千鸟
  proxyDragon: 22862454, // 代理龙
  talents: 25311006, // 三战之才
  geri: 28373620, // 神碑之牙 格利
  sp: 29301450, // S：P小夜骑士
  banshee: 29423048, // 狱火班西
  freezing: 30430448, // 冰冻诅咒的神碑
  tip: 31562086, // 神碑的锋芒
  ruby: 32710364, // 宝玉兽 红玉兽
  amethyst: 32933942, // 宝玉兽 紫晶猫
  archnemeses: 33212663, // 大星义终极龙
  ruins: 34487429, // 虹之古代都市
  desires: 35261759, // 强欲而贪欲之壶
  burial: 35726888, // 愚蠢的副葬
  crystalRainbow: 36795102, // 究极宝玉兽 虹龙
  rainbowBridgeDragon: 37440988, // 究极宝玉神 虹桥龙
  unicorn: 38342335, // 梦幻崩影·独角兽
  zealantis: 45112597, // 世海龙 西兰提斯
  advancedCobalt: 45236142, // 高等宝玉兽 钴尖晶鹰
  oak: 45663742, // 蛇眼橡树灵
  advancedEmerald: 46358784, // 高等宝玉兽 翠玉龟
  pitknight: 47759571, // 维修区骑士·阿莉
  flamberge: 48452496, // 蛇眼炎龙
  chaosSoldier: 49202162, // 混沌之战士 混沌战士
  crossSheep: 50277355, // 交织绵羊
  temple: 53639887, // 蛇眼神殿
  hugin: 55990317, // 神碑之翼 胡基
  ragingPhoenix: 57134592, // 转生炎兽 烈火凤凰
  doomedDragon: 58071334, // 蛇眼原罪龙
  cherubini: 58699500, // 彼岸的黑天使 基路伯
  rainbowBridge: 63945693, // 虹之桥梁
  gryphon: 65330383, // 梦幻崩影·狮鹫
  ip: 65741786, // I：P百变莱娜
  dugares: 66011101, // No.60 刻不知之杜加雷斯
  chickenGame: 67616300, // 试胆竞速
  slumber: 67835547, // 微睡的神碑
  emerald: 68215963, // 宝玉兽 翠玉龟
  flashing: 68957034, // 辉耀之炎的神碑
  amber: 69937550, // 宝玉兽 琥珀猛犸
  advancedSapphire: 71620241, // 高等宝玉兽 青玉飞马
  keaf: 72090076, // 星义绿廊兽
  sleipnir: 74659582, // 神碑之鬣 史莱普尼尔
  saryuja: 74997493, // 锁龙蛇-骷髅四面鬼
  rainbowDragon: 79856792, // 究极宝玉神 虹龙
  advancedRuby: 83575471, // 高等宝玉兽 红玉兽
  prosperity: 84211599, // 金满而谦虚之壶
  overdrive: 84544192, // 究极宝玉神 虹龙 超越
  bonfire: 85106525, // 篝火
  accesscode: 86066372, // 访问码语者
  conclave: 87259933, // 宝玉的集结
  poplar: 90241276, // 蛇眼炎磷
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  fountain: 92107604, // 神碑之泉
  typhon: 93039339, // 灾厄之星 提·丰
  storm: 93229151, // 愤怒风暴的神碑
  droll: 94145021, // 小丑与锁鸟
  destruction: 94445733, // 破坏的神碑
  diamondDire: 95169481, // 恐牙狼 钻石恐狼
  guide: 95326659, // 宝玉的引导
  topaz: 95600067, // 宝玉兽 黄玉虎
  veiler: 97268402, // 效果遮蒙者
  goddess: 98127546, // 闭锁世界的冥神
} as const;

const C = CRYSTAL_BEAST_CARDS;

// Printed data is used when a native candidate carries only its address and passcode.
const PRINTED = new Map<number, Pick<Card, 'type' | 'level' | 'attack' | 'defense' | 'race' | 'attribute'>>([
  [C.decode, { type: 0x4000021, level: 3, attack: 2300, defense: 0, race: 0x1000000, attribute: 0x20 }],
  [C.oneForOne, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.promethean, { type: 0x4000021, level: 3, attack: 2700, defense: 0, race: 0x8, attribute: 0x4 }],
  [C.goldenRule, { type: 0x40002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.apollousa, { type: 0x4000021, level: 4, attack: -2, defense: 0, race: 0x4, attribute: 0x8 }],
  [C.salvation, { type: 0x4, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.tornado, { type: 0x800021, level: 4, attack: 2100, defense: 2000, race: 0x800000, attribute: 0x8 }],
  [C.sapphire, { type: 0x21, level: 4, attack: 1800, defense: 1200, race: 0x4000, attribute: 0x8 }],
  [C.promise, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.bond, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.snakeAsh, { type: 0x21, level: 1, attack: 800, defense: 1000, race: 0x80, attribute: 0x4 }],
  [C.reptilianne, { type: 0x4000021, level: 2, attack: 800, defense: 0, race: 0x80000, attribute: 0x2 }],
  [C.imperm, { type: 0x4, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.heart, { type: 0x20002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.miracle, { type: 0x100004, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.advancedDark, { type: 0x80002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.awakening, { type: 0x10002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.ash, { type: 0x1021, level: 3, attack: 0, defense: 1800, race: 0x10, attribute: 0x4 }],
  [C.colossus, { type: 0x61, level: 8, attack: 2600, defense: 2400, race: 0x1000, attribute: 0x20 }],
  [C.arionpos, { type: 0x21, level: 2, attack: 1100, defense: 200, race: 0x80, attribute: 0x4 }],
  [C.amblowhale, { type: 0x4000021, level: 4, attack: 2600, defense: 0, race: 0x20, attribute: 0x4 }],
  [C.cobalt, { type: 0x21, level: 4, attack: 1400, defense: 800, race: 0x200, attribute: 0x8 }],
  [C.chidori, { type: 0x800021, level: 4, attack: 1900, defense: 1600, race: 0x1000, attribute: 0x8 }],
  [C.proxyDragon, { type: 0x4000021, level: 2, attack: 1400, defense: 0, race: 0x1000000, attribute: 0x10 }],
  [C.talents, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.geri, { type: 0x61, level: 4, attack: 0, defense: 1000, race: 0x4000, attribute: 0x20 }],
  [C.sp, { type: 0x4000021, level: 2, attack: 1600, defense: 0, race: 0x1, attribute: 0x20 }],
  [C.banshee, { type: 0x800021, level: 4, attack: 1700, defense: 600, race: 0x80, attribute: 0x4 }],
  [C.freezing, { type: 0x10002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.tip, { type: 0x10002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.ruby, { type: 0x21, level: 3, attack: 300, defense: 300, race: 0x4, attribute: 0x10 }],
  [C.amethyst, { type: 0x21, level: 3, attack: 1200, defense: 400, race: 0x4000, attribute: 0x1 }],
  [C.archnemeses, { type: 0x2000021, level: 11, attack: 3000, defense: 2500, race: 0x2000, attribute: 0x10 }],
  [C.ruins, { type: 0x80002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.desires, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.burial, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.crystalRainbow, { type: 0x21, level: 8, attack: 3000, defense: 0, race: 0x2000, attribute: 0x10 }],
  [C.rainbowBridgeDragon, { type: 0x61, level: 12, attack: 4000, defense: 0, race: 0x2000, attribute: 0x10 }],
  [C.unicorn, { type: 0x4000021, level: 3, attack: 2200, defense: 0, race: 0x8, attribute: 0x20 }],
  [C.zealantis, { type: 0x4000021, level: 4, attack: 2500, defense: 0, race: 0x40000, attribute: 0x2 }],
  [C.advancedCobalt, { type: 0x21, level: 4, attack: 1400, defense: 800, race: 0x200, attribute: 0x8 }],
  [C.oak, { type: 0x21, level: 1, attack: 900, defense: 200, race: 0x80, attribute: 0x4 }],
  [C.advancedEmerald, { type: 0x21, level: 3, attack: 600, defense: 2000, race: 0x40, attribute: 0x2 }],
  [C.pitknight, { type: 0x4000021, level: 2, attack: 1500, defense: 0, race: 0x1000000, attribute: 0x4 }],
  [C.flamberge, { type: 0x21, level: 8, attack: 3000, defense: 2500, race: 0x2000, attribute: 0x4 }],
  [C.chaosSoldier, { type: 0x4000021, level: 3, attack: 3000, defense: 0, race: 0x1, attribute: 0x1 }],
  [C.crossSheep, { type: 0x4000021, level: 2, attack: 700, defense: 0, race: 0x4000, attribute: 0x1 }],
  [C.temple, { type: 0x80002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.hugin, { type: 0x61, level: 2, attack: 0, defense: 0, race: 0x4, attribute: 0x10 }],
  [C.ragingPhoenix, { type: 0x4000021, level: 4, attack: 2800, defense: 0, race: 0x1000000, attribute: 0x4 }],
  [C.doomedDragon, { type: 0x61, level: 8, attack: 3000, defense: 2500, race: 0x2000, attribute: 0x4 }],
  [C.cherubini, { type: 0x4000021, level: 2, attack: 500, defense: 0, race: 0x4, attribute: 0x20 }],
  [C.rainbowBridge, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.gryphon, { type: 0x4000021, level: 4, attack: 2500, defense: 0, race: 0x8, attribute: 0x10 }],
  [C.ip, { type: 0x4000021, level: 2, attack: 800, defense: 0, race: 0x1000000, attribute: 0x20 }],
  [C.dugares, { type: 0x800021, level: 4, attack: 1200, defense: 1200, race: 0x8, attribute: 0x4 }],
  [C.chickenGame, { type: 0x80002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.slumber, { type: 0x10002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.emerald, { type: 0x21, level: 3, attack: 600, defense: 2000, race: 0x40, attribute: 0x2 }],
  [C.flashing, { type: 0x10002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.amber, { type: 0x21, level: 4, attack: 1700, defense: 1600, race: 0x4000, attribute: 0x1 }],
  [C.advancedSapphire, { type: 0x21, level: 4, attack: 1800, defense: 1200, race: 0x4000, attribute: 0x8 }],
  [C.keaf, { type: 0x21, level: 4, attack: 1900, defense: 600, race: 0x1000, attribute: 0x8 }],
  [C.sleipnir, { type: 0x61, level: 9, attack: 1500, defense: 1500, race: 0x4000, attribute: 0x10 }],
  [C.saryuja, { type: 0x4000021, level: 4, attack: 2800, defense: 0, race: 0x2000, attribute: 0x1 }],
  [C.rainbowDragon, { type: 0x2000021, level: 10, attack: 4000, defense: 0, race: 0x2000, attribute: 0x10 }],
  [C.advancedRuby, { type: 0x21, level: 3, attack: 300, defense: 300, race: 0x4, attribute: 0x10 }],
  [C.prosperity, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.overdrive, { type: 0x61, level: 12, attack: 4000, defense: 0, race: 0x2000, attribute: 0x10 }],
  [C.bonfire, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.accesscode, { type: 0x4000021, level: 4, attack: 2300, defense: 0, race: 0x1000000, attribute: 0x20 }],
  [C.conclave, { type: 0x20004, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.poplar, { type: 0x21, level: 1, attack: 700, defense: 200, race: 0x80, attribute: 0x4 }],
  [C.bagooska, { type: 0x800021, level: 4, attack: 2100, defense: 2000, race: 0x8, attribute: 0x1 }],
  [C.fountain, { type: 0x80002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.typhon, { type: 0x800021, level: 12, attack: 2900, defense: 2900, race: 0x8, attribute: 0x20 }],
  [C.storm, { type: 0x10002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.droll, { type: 0x21, level: 1, attack: 0, defense: 0, race: 0x2, attribute: 0x8 }],
  [C.destruction, { type: 0x10002, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.diamondDire, { type: 0x800021, level: 4, attack: 2000, defense: 1200, race: 0x4000, attribute: 0x1 }],
  [C.guide, { type: 0x2, level: 0, attack: 0, defense: 0, race: 0x0, attribute: 0x0 }],
  [C.topaz, { type: 0x21, level: 4, attack: 1600, defense: 1000, race: 0x4000, attribute: 0x1 }],
  [C.veiler, { type: 0x1021, level: 1, attack: 0, defense: 0, race: 0x2, attribute: 0x10 }],
  [C.goddess, { type: 0x4000021, level: 5, attack: 3000, defense: 0, race: 0x8, attribute: 0x10 }],
]);

export interface CrystalBeastDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  status?: number;
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: number;
  direct?: boolean;
  equipped?: boolean;
  equipTarget?: Place;
  equippedTo?: Place;
  forced?: boolean;
  overlays?: readonly number[];
}

interface Choice {
  value: number;
  label: string;
  card?: Card | null;
  descriptionId?: number;
}

interface Place {
  controller: number;
  location: number;
  sequence: number;
}

interface Prompt extends GuardrailPrompt {
  choices?: Choice[];
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  count?: number;
  target?: number;
  mode?: number;
  hint?: number | string;
  forced?: boolean;
  announceCards?: Card[];
}

interface State {
  session?: string;
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: Card[];
  counts?: readonly Record<string, number>[];
  prompt?: Prompt | null;
}

interface Decision {
  answer: { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
  reason: string;
  code?: number;
}

const MP1 = 0x04, MP2 = 0x100, END = 0x200;
const MONSTER = 0x1, EFFECT = 0x20, LINK = 0x4000000, XYZ = 0x800000, TOKEN = 0x4000;
const FIRE = 0x4, WIND = 0x8, THUNDER = 0x1000, DRAGON = 0x2000;
const DETONATOR = 34909328, DUODRIVE = 7511613, CROSS = 6798031;
const PHANTOM = 80453041, NIGHTMARE_PAIN = 65261141;
const YUBEL = new Set<number>([78371393, 4779091, 31764700, 90829280, PHANTOM]);
const KEY_BACKROW = new Set<number>([CROSS, NIGHTMARE_PAIN, 18973184, 47679935]);
const BACKROW_DESTRUCTION = new Set<number>([DETONATOR, 18144506, 19613556, 14532163, 43898403, 5318639, 11321089, 2347656]);
const SEED_BANISH = new Set<number>([C.crystalRainbow, C.sapphire, C.banshee, C.hugin, C.geri]);
const CRYSTALS = new Set<number>([C.sapphire, C.crystalRainbow, C.ruby, C.amber, C.topaz,
  C.cobalt, C.emerald, C.amethyst, C.advancedCobalt, C.advancedEmerald, C.advancedRuby, C.advancedSapphire]);
const ADVANCED = new Set<number>([C.advancedCobalt, C.advancedEmerald, C.advancedRuby, C.advancedSapphire]);
const RUNICK = new Set<number>([C.tip, C.freezing, C.flashing, C.destruction, C.slumber, C.storm]);
const RUNICK_FUSIONS = new Set<number>([C.hugin, C.geri, C.sleipnir]);
const SNAKE = new Set<number>([C.snakeAsh, C.oak, C.poplar, C.flamberge]);
const CRYSTAL_ST = new Set<number>([C.heart, C.bond, C.goldenRule, C.awakening, C.miracle,
  C.conclave, C.guide, C.promise, C.ruins]);
const BOSSES = new Set<number>([C.overdrive, C.apollousa, C.bagooska, C.colossus, C.sp, C.rainbowBridgeDragon,
  C.rainbowDragon, C.flamberge, C.sleipnir, C.gryphon, C.accesscode, C.typhon, C.archnemeses]);
const FUSION_COSTS = new Set<number>([C.overdrive, C.rainbowBridgeDragon, C.doomedDragon, C.colossus]);
const EFFECT_TOGGLES = new Set<number>([C.goldenRule, C.fountain, C.conclave, C.sp, C.promethean,
  C.awakening, C.miracle, C.heart, C.bond, C.saryuja, C.zealantis, C.prosperity]);
const NEGATES = new Set<number>([C.miracle, C.apollousa, C.imperm, C.veiler, C.ash, C.freezing, C.decode, C.ruins]);
const HINTS: Readonly<Record<string, number>> = {
  请选择要解放的卡: 500, 请选择要丢弃的手卡: 501, 请选择要破坏的卡: 502, 请选择要除外的卡: 503,
  请选择要送去墓地的卡: 504, 请选择要返回手卡的卡: 505, 请选择要加入手卡的卡: 506,
  请选择要返回卡组的卡: 507, 请选择要特殊召唤的卡: 509, 请选择要作为融合素材的卡: 511,
  请选择要作为同调素材的卡: 512, 请选择要作为超量素材的卡: 513, 请选择表侧表示的卡: 514,
  请选择要取除的超量素材: 519, 请选择要放置到场上的卡: 527, 请选择要作为连接素材的卡: 533,
  请选择攻击的对象: 549, 请选择效果的对象: 551, 请选择要无效的卡: 573,
  '请选择场上的卡（按取消可选择其他区域的卡）': 575,
};

const integer = (n: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const validPlace = (c: Place) => c && integer(c.controller, 0, 1) && integer(c.location, 1, 255)
  && integer(c.sequence, 0, 255);
const validCard = (c: Card) => validPlace(c) && integer(c.code, 0, 0x7fffffff);
const face = (c: Card) => Boolean((c.position ?? P.FACE_UP) & P.FACE_UP);
const live = (c: Card) => !c.disabled && !(c.status && c.status & 1);
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED.get(c.code)?.attack ?? 0);
const samePlace = (a: Place, b: Place) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const effectIndex = (code: number, description = 0) =>
  Math.floor(description / 16) === code && code > 0 ? description % 16 : -1;
const choiceDescription = (o: Choice) => o.descriptionId ?? o.card?.description
  ?? (/^\d+$/.test(o.label) ? artworkDescription(Number(o.label)) : 0);
const rank = <T>(pool: readonly T[], score: (item: T) => number) =>
  pool.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score);
const isBattle = (phase: number) => phase >= 8 && phase <= 0x80;
const isMain = (phase: number) => phase === MP1 || phase === MP2;
const address = (c: Place) => `${c.controller}:${c.location}:${c.sequence}`;
const onField = (c: Card) => c.location === L.MZ || c.location === L.SZ;
const isCrystal = (c: GuardrailCard) => CRYSTALS.has(c.code);
const isBoss = (c: GuardrailCard) => BOSSES.has(c.code);
const linkRating = (c: Card) => (c.type ?? 0) & LINK ? (c.link || c.level || 1) : 1;
const linkBody = (c: Card) => face(c) && Boolean((c.type ?? 0) & EFFECT);
const isSpellMonster = (c: Card) =>
  c.location === L.SZ && c.sequence < 5 && face(c) && Boolean((PRINTED.get(c.code)?.type ?? c.type ?? 0) & MONSTER);

function detail(c: Card, cards: readonly Card[]): Card {
  const merged = publicSelectionDetails(c, cards);
  return { ...PRINTED.get(c.code), ...merged, code: c.code };
}

type ChainLink = PublicEffect & { index: number; selectedCode?: number; optionDescription?: number };
type Intent = { code: number; description: number; action: string; selectedCode?: number; optionDescription?: number };

class Observation {
  equips = new Map<string, Place>();
  turn = 0;
  turnPlayer = -1;
  phase = 0;
  processed = 0;
  chain: ChainLink[] = [];
  resolving?: ChainLink;
  intent?: Intent;
  attacker?: Card;
  attacked = new Set<string>();
  battleSkipFrom = 0;
  halfDamage = false;
  noDirect = false;
  drawLocked = false;
  enemyTaxes = new Map<number, number>();
  ownTax = false;
  searchLocked = false;
  normalCommitted = false;
  used = new Set<number>();
  opponentUsed = new Set<string>();
  revealedEffects = new Set<number>();
  oncePerDuel = new Set<number>();
  hint = 0;

  private nextTurn(turn: number, player: number) {
    if (this.battleSkipFrom && turn > this.turn && this.turnPlayer === 0 &&
      this.turn > 1 && this.turn >= this.battleSkipFrom) this.battleSkipFrom = 0;
    this.turn = turn;
    this.turnPlayer = player;
    this.phase = 0;
    this.chain = [];
    this.resolving = undefined;
    this.intent = undefined;
    this.attacker = undefined;
    this.attacked.clear();
    this.hint = 0;
    this.halfDamage = this.noDirect = this.drawLocked = this.searchLocked = false;
    this.normalCommitted = false;
    this.enemyTaxes.clear();
    this.ownTax = false;
    this.used.clear();
    this.opponentUsed.clear();
    this.revealedEffects.clear();
    this.impermColumns.clear();
    this.dugaresBoostTarget = undefined;
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.processed) this.processed = 0;
    const fresh = history.slice(this.processed);
    if (fresh.some(m => !m || !integer(m.opcode, 0, 255) || !/^(?:[\da-f]{2})+$/i.test(m.raw) ||
      Number.parseInt(m.raw.slice(0, 2), 16) !== m.opcode)) {
      throw new Error('CrystalBeastPilot: malformed native observation');
    }
    this.processed = history.length;
    const turns = fresh.filter(m => m.opcode === 40).length;
    if (turns === 0 && (this.turn !== state.turn || this.turnPlayer !== state.turnPlayer)) {
      this.nextTurn(state.turn, state.turnPlayer);
    }

    let turn = state.turn - turns;
    for (const message of fresh) {
      const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], hex => Number.parseInt(hex, 16));
      const slot = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const key = (c: ReturnType<typeof slot>) => `${c.controller}:${c.location}:${c.sequence}`;
      if (message.opcode === 93 && bytes.length === 9) this.equips.set(key(slot(1)), slot(5));
      if (message.opcode === 95 && bytes.length === 5) this.equips.delete(key(slot(1)));
      if (message.opcode === 50 && bytes.length >= 17) {
        const from = key(slot(5));
        if (from !== key(slot(9))) {
          this.equips.delete(from);
          for (const [equip, target] of this.equips) if (key(target) === from) this.equips.delete(equip);
        }
      }
      // The shared parser owns card identities and the native chain layout. These
      // additional messages carry only phase, target addresses, and selection hints.
      const read = (at: number) => Number.parseInt(message.raw.slice(at * 2, at * 2 + 2), 16);
      if (message.opcode === 110 && message.raw.length === 18) {
        this.attacked.add(address({ controller: read(1), location: read(2), sequence: read(3) }));
      }
      if (message.opcode === 160 && message.raw.length === 20 && read(1) === 1 && read(5) === 6 &&
        read(6) + read(7) * 256 + read(8) * 65536 + read(9) * 16777216 === CROSS * 16 + 4) {
        this.revealedEffects.add(CROSS);
      }
      if (message.opcode === 41 && message.raw.length === 6) this.phase = read(1) + read(2) * 256;
      if (message.opcode === 2 && message.raw.length === 14 && read(1) === 3 && read(2) === 0) {
        this.hint = read(3) + read(4) * 256 + read(5) * 65536 + read(6) * 16777216;
      }
      if (message.opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
        const link = this.resolving ?? this.chain.at(-1);
        if (link && !link.disabled && link.card === C.imperm) {
          const mask = new DataView(bytes.buffer).getUint32(3, true);
          const viewer = bytes[2];
          for (let i = 0; i < 5; i++) {
            if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
            if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
          }
        }
      }
      if (message.opcode === 83 && message.raw.length === 4 + read(1) * 8) {
        const link = this.resolving ?? this.chain.at(-1);
        if (link) {
          const targets: PublicTarget[] = [...(link.targets ?? [])];
          for (let i = 2; i < 2 + read(1) * 4; i += 4) {
            targets.push({ controller: read(i), location: read(i + 1), sequence: read(i + 2) });
          }
          link.targets = targets;
        }
      }

      for (const event of parseNativeMessages([message])) {
        switch (event.kind) {
          case 'new_turn':
            this.nextTurn(++turn, message.raw.length >= 4 ? read(1) : state.turnPlayer);
            break;
          case 'chaining': {
            const link: ChainLink = {
              card: event.code, owner: event.controller, location: event.location, sequence: event.sequence,
              description: event.desc, effect: Math.max(0, effectIndex(event.code, event.desc)),
              index: event.chainIndex, key: String(event.chainIndex),
            };
            this.chain.push(link);
            if (link.owner === 0) {
              if (this.intent?.code === link.card) link.optionDescription = this.intent.optionDescription;
              this.used.add(link.card);
              if (link.card === C.salvation && link.location === L.GY) this.oncePerDuel.add(link.card);
              const previous = this.chain.at(-2);
              if (previous?.owner === 1 && NEGATES.has(link.card)) link.counterTarget = previous.key;
            } else {
              this.opponentUsed.add(`${link.card}:${link.effect}:${link.location}`);
            }
            break;
          }
          case 'chain_solving':
            this.resolving = this.chain.find(link => link.index === event.chainIndex);
            break;
          case 'chain_negated': {
            const link = this.chain.find(link => link.index === event.chainIndex);
            if (link) link.disabled = true;
            break;
          }
          case 'chain_solved': {
            const link = this.chain.find(link => link.index === event.chainIndex);
            if (link) {
              link.resolved = true;
              if (!link.disabled && isDrawTax(link.card)) {
                if (link.owner === 1) this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
                else this.ownTax = true;
              }
              if (!link.disabled && link.card === C.droll) this.drawLocked = this.searchLocked = true;
              if (!link.disabled && link.owner === 0) {
                if (RUNICK.has(link.card)) {
                  const phase = this.phase || state.phase;
                  const from = this.turnPlayer === 0 && phase <= MP1 ? this.turn : this.turn + 1;
                  const expired = this.turnPlayer === 0 && this.turn > 1 &&
                    phase >= MP2 && this.battleSkipFrom <= this.turn;
                  this.battleSkipFrom = expired ? from : Math.min(this.battleSkipFrom || from, from);
                }
                if (link.card === C.prosperity) this.halfDamage = this.drawLocked = true;
                if (link.card === C.sp && link.effect === 0) this.noDirect = true;
                if (link.card === C.dugares && effectIndex(C.dugares, link.optionDescription) === 2) {
                  this.battleSkipFrom ||= this.turn + 1;
                }
              }
            }
            this.resolving = undefined;
            break;
          }
          case 'chain_end':
            this.chain = [];
            this.resolving = undefined;
            this.intent = undefined;
            this.dugaresBoostTarget = undefined;
            break;
        }
      }
    }
    this.phase = state.phase;
  }

  readonly impermColumns = new Set<number>();
  dugaresBoostTarget?: string;
}

class Policy {
  private readonly cards: Card[];
  private readonly choices: Choice[];
  private readonly hand: Card[];
  private readonly mz: Card[];
  private readonly sz: Card[];
  private readonly gy: Card[];
  private readonly crystals: Card[];
  private readonly foes: Card[];
  private readonly foeMz: Card[];
  private readonly foeGy: Card[];
  private readonly backrowSlots: number;
  private readonly monsterSlots: number;
  private readonly own: boolean;
  private readonly chains: ChainLink[];

  constructor(private readonly s: State, private readonly p: Prompt, private readonly m: Observation,
    private readonly deck: CrystalBeastDeck) {
    this.cards = s.cards.map(c => detail(c.location === L.SZ && !c.equipTarget && !c.equippedTo ?
      { ...c, equipTarget: m.equips.get(address(c)) } : c, []));
    this.choices = p.choices ?? [];
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(L.HAND);
    this.mz = zone(L.MZ);
    this.sz = zone(L.SZ);
    this.gy = zone(L.GY);
    this.crystals = this.sz.filter(c => c.sequence < 5 && face(c) && isCrystal(c));
    this.foes = this.cards.filter(c => c.controller === 1 && onField(c));
    this.foeMz = zone(L.MZ, 1);
    this.foeGy = zone(L.GY, 1);
    this.backrowSlots = 5 - this.sz.filter(c => c.sequence < 5).length;
    this.monsterSlots = 5 - this.mz.filter(c => c.sequence < 5).length;
    this.own = s.turnPlayer === 0;
    this.chains = m.chain.filter(c => !c.resolved && !c.disabled);
  }

  private get source() {
    return this.m.resolving?.card ?? (this.m.intent?.code || undefined) ?? this.m.chain.at(-1)?.card ?? 0;
  }

  private get description() {
    return this.m.resolving?.description ?? this.m.intent?.description ?? this.m.chain.at(-1)?.description ?? 0;
  }

  private get selectionMemory() {
    return this.m.resolving ?? this.m.intent;
  }

  private get hint() {
    return typeof this.p.hint === 'number' ? this.p.hint
      : this.p.hint ? HINTS[this.p.hint] ?? 0 : this.m.hint;
  }

  private get context() {
    return { cards: this.cards, chains: this.chains, enemyUsed: this.m.opponentUsed, lp: this.s.lp,
      turnPlayer: this.s.turnPlayer, phase: this.s.phase, revealedEffects: this.m.revealedEffects };
  }

  private get canBattle() {
    return this.own && this.s.turn > 1 && this.s.phase < MP2 &&
      (isBattle(this.s.phase) || !this.m.battleSkipFrom || this.s.turn < this.m.battleSkipFrom);
  }

  private get advancedDark() {
    return this.sz.some(c => c.code === C.advancedDark && face(c) && live(c));
  }

  private get fountain() {
    return this.sz.some(c => c.code === C.fountain && face(c) && live(c));
  }

  private get snakeEye() { return this.deck.main.some(c => SNAKE.has(c)); }

  private hasHand(code: number) { return this.hand.some(c => c.code === code); }
  private hasField(code: number) { return [...this.mz, ...this.sz].some(c => c.code === code && face(c) && live(c)); }
  private hasCrystal(code: number) { return this.crystals.some(c => c.code === code); }
  private inDeck(code: number) {
    const visible = this.cards.filter(c => c.controller === 0 && c.location === L.DECK);
    return visible.some(c => c.code === code) || (!visible.length &&
      this.deck.main.filter(id => id === code).length > this.cards.filter(c =>
        c.controller === 0 && c.location !== L.EXTRA && c.code === code).length);
  }

  private inExtra(code: number) {
    const visible = this.cards.filter(c => c.controller === 0 && c.location === L.EXTRA);
    return visible.some(c => c.code === code) || (!visible.length &&
      this.s.counts?.[0]?.[L.EXTRA] !== 0 && this.deck.extra.filter(id => id === code).length >
      this.cards.filter(c => c.controller === 0 && c.location !== L.DECK && c.code === code).length);
  }

  private get liveSalvation() {
    return !this.m.oncePerDuel.has(C.salvation) && [...CRYSTALS].some(code => this.inDeck(code)) &&
      [C.fountain, C.advancedDark, C.ruins, C.chickenGame, C.temple].some(code => this.inDeck(code));
  }

  private get crystalNames() {
    return new Set([...this.mz.filter(face), ...this.crystals, ...this.gy].filter(isCrystal).map(c => c.code));
  }

  private get extraBodies() {
    return this.mz.filter(c => face(c) && !isBoss(c));
  }

  private get banishedMonsters() {
    return this.cards.filter(c => c.controller === 0 && c.location === L.BANISHED && face(c) &&
      ((c.type ?? 0) & MONSTER));
  }

  private get readyCrystalTrap() {
    return [...this.hand, ...this.sz].some(c => c.code === C.miracle || c.code === C.conclave);
  }

  private get crystalFuel() {
    return [...this.mz.filter(face), ...this.crystals].filter(isCrystal);
  }

  private get runickDeck() { return this.deck.main.includes(C.fountain); }

  private get enemyBackrowFull() {
    return this.foes.filter(c => c.location === L.SZ && c.sequence < 5).length >= 5;
  }

  private get fountainInDanger() {
    const enemy = this.pendingEnemy;
    if (!enemy || !this.fountain || !BACKROW_DESTRUCTION.has(enemy.card)) return false;
    return publicEffectClearsBackrow(enemy) || enemy.targets?.some(t =>
      this.sz.some(c => c.code === C.fountain && samePlace(t, c))) ||
      (enemy.card === 2347656 || enemy.card === 11321089) && this.sz.length <= 2;
  }

  private get comboBody() {
    return this.mz.some(c => face(c) && [C.sapphire, C.advancedSapphire, C.snakeAsh].some(id => id === c.code)) ||
      this.hasHand(C.sapphire) || this.hasHand(C.advancedSapphire) && this.advancedDark;
  }

  private get canSeedBanish() {
    return this.gy.some(c => (c.type ?? 0) & MONSTER && attack(c) <= 2000) &&
      (this.hasField(C.reptilianne) || this.inExtra(C.reptilianne) && this.extraBodies.filter(linkBody).length >= 2);
  }

  private keepCrystal(c: Card) {
    return this.readyCrystalTrap && this.crystalFuel.length <= 2 && isCrystal(c) && this.crystalFuel.some(x => samePlace(x, c));
  }

  private keepBoard(c: Card) {
    if (!face(c) || !live(c)) return false;
    if (c.code === C.apollousa) return attack(c) >= 800;
    if (c.code === C.bagooska) return Boolean((c.position ?? 0) & P.DEFENSE) && (c.overlays?.length ?? 1) > 0;
    return isBoss(c);
  }

  private spareLinks() { return this.mz.filter(c => linkBody(c) && !this.keepBoard(c)); }

  private apollousaMaterials(including?: Card) {
    const bodies = this.spareLinks().filter(c => !((c.type ?? 0) & TOKEN) && !this.keepCrystal(c));
    if (including && !bodies.some(c => samePlace(c, including))) bodies.push(including);
    const names = new Set(bodies.map(c => c.code));
    if (names.size >= 4) return 4;
    if (names.size >= 3 && bodies.some(c => linkRating(c) === 2)) return 3;
    if (names.size >= 2 && bodies.some(c => linkRating(c) === 3)) return 2;
    return bodies.some(c => linkRating(c) === 2 && bodies.some(x => x.code !== c.code && linkRating(x) === 2)) ? 2 : 0;
  }

  private canPlaceEnemy(c: Card) {
    return !this.enemyBackrowFull && c.location === L.MZ && face(c) && publicMonsterTargetable(c, this.context);
  }

  private nonDestruction(c: Card, mode: 'banish' | 'return' | 'send', targeted = true) {
    if (targeted && !publicMonsterTargetable(c, this.context)) return -200;
    const value = this.removal(c, mode, targeted);
    if (c.controller !== 1 || c.location !== L.MZ || !face(c)) return value;
    if (c.code === DETONATOR) return value + ((c.overlays?.length ?? 1) > 0 ? 145 : 60);
    if (YUBEL.has(c.code)) return value + (c.code === PHANTOM ? 130 : 90);
    return value;
  }

  private spBanishValue(c: Card, temporary: boolean) {
    if (c.controller === 1) return this.nonDestruction(c, 'banish') +
      (temporary ? this.interruptibleBody(c, 'banish') : 0);
    if (!temporary && this.canSeedColossus() && c.location === L.GY && ((c.type ?? 0) & MONSTER)) {
      const willRevive = c.code === C.banshee && this.mz.some(x => face(x) && x.race === 0x80);
      return (SEED_BANISH.has(c.code) ? 138 : 105) + this.disposable(c) / 4 - Number(willRevive) * 155;
    }
    if (!temporary) return -450;
    const guarded = guardBossCostScore(c, C.sp, isBoss) ?? 0;
    return guarded + (this.pendingEnemy?.targets?.some(t => samePlace(t, c)) ? 515 : 0);
  }

  private matchingEnemyTarget(c: Card) {
    return this.pendingEnemy?.card === c.code && this.pendingEnemy.sequence === c.sequence &&
      this.pendingEnemy.location === c.location && c.controller === 1;
  }

  private interruptibleBody(c: Card, mode: 'banish' | 'return' | 'destroy') {
    const context = { ...this.context, mode, targeted: true };
    return Math.max(publicRemovalWindowValue(c, this.m.opponentUsed, context),
      publicXyzMaterialRemovalValue(c, context), publicSynchroMaterialRemovalValue(c, context));
  }

  private summonTax(...origins: number[]) {
    if (this.m.drawLocked) return 0;
    return (this.m.enemyTaxes.get(23434538) ?? 0) +
      Number(origins.some(z => z === L.DECK || z === L.EXTRA)) * (this.m.enemyTaxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0) +
      Number(origins.includes(L.HAND)) * (this.m.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0) +
      Number(origins.some(z => z === L.GY || z === L.BANISHED)) * (this.m.enemyTaxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0);
  }

  private taxed(score: number, ...origins: number[]) {
    const draws = this.summonTax(...origins);
    if (score <= 0 || !draws) return score;
    const terminal = [C.bagooska, C.apollousa, C.colossus, C.sp, C.overdrive].some(code => this.hasField(code));
    return terminal && (this.readyCrystalTrap || !this.canBattle) && score < 950 ? -120 : score - draws * 135;
  }

  private summonOrigins(code: number, mode: number, location: number): number[] {
    switch (code) {
      case C.ruby: case C.advancedRuby: case C.promise: case C.temple: return [L.SZ];
      case C.crossSheep: case C.promethean: return [L.GY];
      case C.flamberge: return location === L.GY || mode === 2 ? [L.GY] : mode === 1 ? [L.SZ] : [];
      case C.crystalRainbow: return [location === L.SZ ? L.DECK : L.HAND];
      case C.goldenRule: return [L.HAND, L.GY];
      case C.guide: case C.snakeAsh: case C.oneForOne: return [L.DECK];
      case C.oak: return mode === 0 ? [L.GY, L.BANISHED] : [L.DECK];
      case C.awakening: return mode > 0 ? [L.HAND, L.DECK, L.GY, L.SZ] : [];
      case C.poplar: return location === L.HAND ? [L.HAND] : [];
      case C.conclave: return mode === 1 ? [L.DECK] : [];
      case C.ruins: return mode === 3 ? [L.SZ] : [];
      default: return [];
    }
  }

  private get pendingEnemy() {
    const top = this.m.chain.at(-1);
    return top?.owner === 1 && !top.resolved && !top.disabled &&
      !this.chains.some(c => c.owner === 0 && c.counterTarget === top.key) &&
      !publicFieldEffectAlreadyNegated(top, this.cards) ? top : undefined;
  }

  private ipResponse() {
    if (this.own || !isMain(this.s.phase)) return -175;
    const danger = this.pendingEnemy;
    const partner = this.spareLinks().some(c => c.code !== C.ip) ||
      this.hasField(C.flamberge) && this.gy.filter(c => this.lowFire(c)).length >= 2;
    const materialWindow = this.foeMz.some(c => this.interruptibleBody(c, 'banish') >= 55);
    const endangered = danger && (publicEffectClearsBoard(danger) || danger.targets?.some(t =>
      this.mz.some(c => samePlace(t, c) && (c.code === C.ip || this.keepBoard(c)))));
    if (partner && (this.inExtra(C.sp) || this.inExtra(C.unicorn) && this.hand.length) &&
      (materialWindow || endangered || this.foeMz.some(c => this.nonDestruction(c, 'banish') >= 88) ||
        this.foeGy.some(c => this.removal(c, 'banish') >= 87))) return 802;
    if (this.inExtra(C.goddess) && this.spareLinks().length >= 3 &&
      this.foeMz.some(c => this.nonDestruction(c, 'send', false) >= 100)) return 897;
    if (this.inExtra(C.apollousa) && this.apollousaMaterials() >= 3 && (danger || !this.chains.length)) return 765;
    return -175;
  }

  private spResponse(enemy?: PublicEffect) {
    if (!enemy || !this.mz.some(c => c.code === C.sp)) return -165;
    const endangered = publicEffectClearsBoard(enemy) ||
      enemy.targets?.some(t => this.mz.some(c => samePlace(t, c) && (c.code === C.sp || this.keepBoard(c))));
    const interruption = this.foeMz.some(c => face(c) && (this.interruptibleBody(c, 'banish') >= 63 ||
      this.nonDestruction(c, 'banish') >= 120 && (this.matchingEnemyTarget(c) || this.foeMz.length >= 2)));
    return endangered || interruption ? 804 : -166;
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return c.location === L.GY ? publicGraveRemovalValue(c, { ...this.context, mode }) :
      publicFieldRemovalValue(c, this.m.opponentUsed, { ...this.context, mode, targeted });
  }

  private wipeWorthwhile(source: number) {
    if (!this.foes.length || (this.own && this.lethal())) return false;
    const threatened = this.pendingEnemy;
    const saved = this.mz.some(c => c.code === source &&
      threatened?.targets?.some(target => samePlace(target, c)));
    const enemy = this.foes.reduce((sum, c) => sum + Math.max(0, this.removal(c, 'return', false)), 0);
    const own = [...this.mz, ...this.sz].filter(c => c.code !== source)
      .reduce((sum, c) => sum + (isBoss(c) || c.code === C.fountain ? 95 : isCrystal(c) ? 28 : 38), 0);
    const refill = source === C.overdrive
      ? this.cards.filter(c => c.controller === 0 && c.location === L.BANISHED && face(c) && isCrystal(c)).length : 0;
    return enemy > own + (refill >= 2 ? 35 : 90) || (saved && enemy >= 40) ||
      (isBattle(this.s.phase) && !this.own && enemy > own && this.foeMz.some(c => attack(c) >= this.s.lp[0]));
  }

  private fail(reason: string): never {
    throw new Error(`CrystalBeastPilot: ${reason} (opcode ${this.p.opcode}, source ${this.source}, hint ${this.hint})`);
  }

  private emit(answer: Decision['answer'], reason: string, code = this.source): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  private selectChoice(choice: Choice, reason: string, action?: string) {
    if (action && choice.card) {
      this.m.intent = { code: choice.card.code, description: choiceDescription(choice), action };
      if (action === 'attack') this.m.attacker = detail(choice.card, this.cards);
      if (action === 'normal' || action === 'monsterSet') this.m.normalCommitted = true;
    }
    return this.emit({ value: choice.value }, reason, choice.card?.code || this.source);
  }

  private action(o: Choice): string {
    if (this.p.opcode === 16) {
      if (o.value === -1 && !o.card) return 'pass';
      if (o.card && o.value >= 0) return 'activate';
    } else {
      if (o.label.includes('通常召唤')) return 'normal';
      if (o.label.includes('特殊召唤')) return 'special';
      if (o.label.includes('发动')) return 'activate';
      if (o.label.startsWith('攻击')) return 'attack';
      if (o.label.includes('结束回合')) return 'end';
      if (o.label.includes('战斗阶段')) return 'battle';
      if (/主要阶段\s*2/.test(o.label)) return 'main2';
      if (o.label.includes('覆盖怪兽') || o.label.includes('盖放怪兽') || o.label === '放置') return 'monsterSet';
      if (/覆盖魔法|盖放魔法/.test(o.label)) return 'spellSet';
      if (o.label.includes('表示形式')) return 'position';
      if (o.label.includes('洗切手牌')) return 'shuffle';
    }
    return this.fail(`unrecognized native command ${o.label}/${o.value}`);
  }

  private commands() {
    if (!this.choices.length) {
      if (this.p.opcode === 16 && this.p.forced === false) return this.emit({ value: -1 }, 'Pass empty optional chain', 0);
      return this.fail('empty command list');
    }
    const offered = this.choices.map(o => ({ o, action: this.action(o) }));
    const forced = this.p.opcode === 16 && offered.some(({ o }) => o.card?.forced);
    const best = rank(forced ? offered.filter(({ o }) => o.card?.forced) : offered, ({ o, action }) => {
      if (action === 'pass' || action === 'end') return 0;
      if (action === 'main2') return 5;
      if (action === 'shuffle') return -Infinity;
      if (action === 'battle') return this.battleEntry();
      if (!o.card || !validCard(o.card)) return this.fail(`missing card for ${action}`);
      const c = detail(o.card, this.cards);
      switch (action) {
        case 'normal': return this.normal(c);
        case 'special': return this.taxed(this.special(c), c.location);
        case 'activate': return this.activation(c, choiceDescription(o), this.p.opcode);
        case 'attack': return this.attackScore(c);
        case 'spellSet': return this.m.impermColumns.size && !this.hasSafeBackrowZone() ? -190 : this.spellSet(c);
        case 'monsterSet': return !this.mz.length && !this.hasHand(C.sapphire) && !GENERIC_HANDTRAPS.has(c.code) &&
          (!ADVANCED.has(c.code) || this.advancedDark) &&
          (isCrystal(c) || attack(c) === 0 && (c.defense ?? 0) >= 1800) ? 18 + (c.defense ?? 0) / 250 : -100;
        case 'position': return this.reposition(c);
        default: return this.fail(`unsupported command ${action}`);
      }
    })[0];
    if (!best || best.item.action === 'shuffle') return this.fail('no actionable native command');
    const { o, action } = best.item;
    if ((action === 'pass' && this.p.forced) || (best.score === -Infinity && action !== 'attack' && !forced && !this.p.forced)) {
      return this.fail(`no safe legal command for ${action}`);
    }
    if (action === 'battle' || action === 'main2' || action === 'end' || action === 'pass') {
      if (action !== 'pass' && action !== 'battle') this.m.attacker = undefined;
      return this.selectChoice(o, action === 'battle' && this.lethal() ? 'Enter Battle Phase for lethal' : o.label);
    }
    return this.selectChoice(o, `${o.label} ${o.card?.code} (priority ${best.score})`, action);
  }

  private battleStat(c: Card) {
    return c.code ? (c.position ?? P.ATTACK) & 12 ? Math.max(0, c.defense ?? 0) : attack(c) : 1850;
  }

  private safeBattle(attacker: Card, target: Card) {
    const boosted = attacker.code === C.topaz && live(attacker) ? { ...attacker, attack: attack(attacker) + 400 } : attacker;
    return canSafelyAttackTarget(boosted, [target], c => c, false, this.context);
  }

  private direct(c: Card, defenders = this.foeMz) {
    const pain = this.foes.some(x => x.code === NIGHTMARE_PAIN && x.location === L.SZ && face(x) && live(x));
    if (pain && defenders.some(x => YUBEL.has(x.code) && face(x))) return false;
    return !this.m.noDirect && (defenders.length === 0 || live(c) && (c.direct === true || c.code === C.amethyst));
  }

  private damageAllowed() {
    return !this.cards.some(c => c.location === L.SZ && c.code === C.chickenGame && face(c) && live(c)) ||
      this.s.lp[1] >= this.s.lp[0];
  }

  private hasSafeBackrowZone() {
    return [0, 1, 2, 3, 4].some(seq => !this.m.impermColumns.has(seq) &&
      !this.cards.some(x => x.controller === 0 && x.location === L.SZ && x.sequence === seq));
  }

  private defenseBagooskaActive() {
    return this.cards.some(x => x.location === L.MZ && x.code === C.bagooska && face(x) && live(x) &&
      ((x.position ?? P.ATTACK) & P.DEFENSE) !== 0 && (x.overlays === undefined || x.overlays.length > 0));
  }

  private lethal(boostTarget: number | Card = 0, boost = 0, sendCrystals = false) {
    if (!this.canBattle || !this.damageAllowed()) return false;
    const attackers = this.mz.filter(c =>
      ((c.position ?? P.ATTACK) & P.ATTACK) && attack(c) > 0 && !this.m.attacked.has(address(c)) &&
      !(sendCrystals && isCrystal(c) && face(c)));
    let boostedKey = '';
    if (boost && boostTarget) {
      if (typeof boostTarget === 'number') {
        const picked = attackers.filter(c => c.code === boostTarget).sort((a, b) => attack(b) - attack(a))[0];
        if (picked) boostedKey = address(picked);
      } else {
        boostedKey = address(boostTarget);
      }
    }
    const power = (c: Card) => attack(c) + (boostedKey && address(c) === boostedKey ? boost : 0);
    const need = this.s.lp[1] * (this.m.halfDamage ? 2 : 1);
    if (attackers.reduce((sum, c) => sum + power(c), 0) < need) return false;
    // Match the remaining attacks to known defenders in any legal order.
    // Direct attacks open only once those defenders have left the field.
    const memo = new Map<string, number>();
    const damage = (available: number, defenders: number): number => {
      if (!available) return 0;
      const key = `${available}:${defenders}`;
      const previous = memo.get(key);
      if (previous !== undefined) return previous;
      let best = 0;
      const remainingFoes = this.foeMz.filter((_, j) => defenders & 1 << j);
      for (const [i, a] of attackers.entries()) {
        if (!(available & 1 << i)) continue;
        const remaining = available ^ (1 << i);
        const atk = power(a);
        if (this.direct(a, remainingFoes)) {
          best = Math.max(best, (defenders && a.code === C.amethyst && live(a) ? Math.floor(atk / 2) : atk) +
            damage(remaining, defenders));
        }
        for (const [j, f] of this.foeMz.entries()) {
          if (!(defenders & 1 << j) || !f.code || !this.safeBattle({ ...a, attack: atk }, f)) continue;
          const total = atk + (a.code === C.topaz && live(a) ? 400 : 0);
          const hit = ((f.position ?? P.ATTACK) & P.ATTACK) ? Math.max(0, total - this.battleStat(f)) : 0;
          const protectedByMaterial = f.code === DETONATOR && live(f) && (f.overlays?.length ?? 0) > 0;
          best = Math.max(best, hit + damage(remaining, total >= this.battleStat(f) && !protectedByMaterial ? defenders ^ (1 << j) : defenders));
        }
      }
      memo.set(key, best);
      return best;
    };
    return damage((1 << attackers.length) - 1, (1 << this.foeMz.length) - 1) >= need;
  }

  private battleEntry() {
    if (this.s.phase !== MP1 || !this.canBattle) return -Infinity;
    if (this.lethal()) return 1000;
    return this.mz.some(c => ((c.position ?? P.ATTACK) & P.ATTACK) && this.attackScore(c) > 0) ? 32 : -90;
  }

  private unsafeBattleLoss(a: Card, c: Card) {
    const atk = attack(a) + (a.code === C.topaz && live(a) ? 400 : 0);
    const defending = Boolean((c.position ?? P.ATTACK) & 12);
    const defStat = this.battleStat(c);
    const pain = this.foes.some(x => x.code === NIGHTMARE_PAIN && x.location === L.SZ && face(x) && live(x));
    const isYubel = face(c) && YUBEL.has(c.code);
    const yubelBurn = isYubel && live(c) && !defending &&
      [78371393, 80453041, 4779091, 31764700, 47172959].includes(c.code) ? atk : 0;
    const reflected = !defending && atk > defStat && (pain && isYubel || !this.safeBattle(a, c)) ? atk - defStat : 0;
    const normalDamage = Math.max(0, defStat - atk);
    const lpLoss = yubelBurn + reflected + normalDamage;
    const fatal = lpLoss >= this.s.lp[0] ? 100000 : 0;
    const bodyLoss = !defending && defStat >= atk ? (isBoss(a) ? 400 : 150) : 0;
    return fatal + lpLoss + bodyLoss;
  }

  private attackScore(c: Card) {
    if (!this.canBattle) return -Infinity;
    const direct = this.direct(c);
    if (direct && this.damageAllowed() && attack(c) > 0) {
      const damage = c.code === C.amethyst && this.foeMz.length && live(c) ? Math.floor(attack(c) / 2) : attack(c);
      if (damage >= this.s.lp[1] * (this.m.halfDamage ? 2 : 1)) return 1000 + damage / 100;
      const extender = isCrystal(c) && this.hasHand(C.crystalRainbow) ? 110 : 0;
      if (!this.foeMz.length || extender || !this.foeMz.some(f => this.safeBattle(c, f))) return 100 + damage / 100 + extender;
    }
    const pain = this.foes.some(x => x.code === NIGHTMARE_PAIN && x.location === L.SZ && face(x) && live(x));
    const yubelTargets = pain ? this.foeMz.filter(x => YUBEL.has(x.code) && face(x)) : [];
    const pool = yubelTargets.length ? yubelTargets : this.foeMz;
    const targets = attack(c) > 0 ? pool.filter(f => this.safeBattle(c, f)) : [];
    if (!targets.length) {
      const minLoss = pool.length ? Math.min(...pool.map(f => this.unsafeBattleLoss(c, f))) : 0;
      return -200 - minLoss;
    }
    // Lead with a small attacker that can clear a blocker so the larger one
    // can still swing directly after the board opens.
    const target = Math.max(...targets.map(f => this.attackTarget(c, f)));
    return 360 + target / 20 - attack(c) / 70;
  }

  private attackTarget(a: Card, c: Card) {
    if (!this.safeBattle(a, c)) return -500 - this.unsafeBattleLoss(a, c);
    const boosted = a.code === C.topaz && live(a) ? { ...a, attack: attack(a) + 400 } : a;
    const damage = ((c.position ?? P.ATTACK) & P.ATTACK) ? attack(boosted) - this.battleStat(c) : 0;
    if (this.damageAllowed() && damage >= this.s.lp[1] * (this.m.halfDamage ? 2 : 1)) return 2000 + damage;
    return publicBattleAttackValue(boosted, c, this.context) + this.removal(c, 'destroy', false) / 2;
  }

  private dugaresTarget() {
    return this.mz
      .filter(c => ((c.position ?? P.ATTACK) & P.ATTACK) && attack(c) > 0 && !this.m.attacked.has(address(c)) &&
        this.lethal(c, attack(c)))
      .sort((a, b) => attack(b) - attack(a))[0];
  }

  private dugaresMode(mode: number) {
    if (mode === 2) return !this.lethal() && Boolean(this.dugaresTarget()) ? 990 : -160;
    if (mode === 1) {
      const ruby = this.gy.some(c => c.code === C.ruby || c.code === C.advancedRuby && this.advancedDark);
      const count = Math.min(this.crystals.length, this.monsterSlots - 1);
      return ruby && count >= 1 ? this.taxed(675 + count * 50, L.GY, L.SZ) : -160;
    }
    return !this.m.drawLocked ? this.hand.length <= 3 ? 574 : 315 : -160;
  }

  private cobaltRecovery(c: Card) {
    if (c.controller !== 0 || !ADVANCED.has(c.code) || !face(c) || c.location !== L.SZ) return -150;
    if (c.code === C.advancedRuby && this.rubyAvailable()) return -130;
    const normal = !this.m.normalCommitted || this.hasField(C.heart);
    if (c.code === C.advancedSapphire && normal && !this.hasHand(c.code)) return 315;
    return this.backrowSlots <= 1 && !this.readyCrystalTrap && !this.rubyAvailable() ? 110 : -130;
  }

  private sheepZones(sequence: number) {
    return sequence === 5 ? [0, 2] : sequence === 6 ? [2, 4] : [];
  }

  private sheepRevive() {
    return this.gy.some(c => isCrystal(c) && (c.level ?? 0) <= 4 && (!ADVANCED.has(c.code) || this.advancedDark));
  }

  private sheepRoute() {
    if (!this.sheepRevive() || this.hasField(C.crossSheep) || this.mz.some(c => c.sequence >= 5 && this.keepBoard(c))) return false;
    const bodies = this.spareLinks();
    const fusion = this.inExtra(C.doomedDragon) && this.sz.filter(isSpellMonster).length >= 2 ||
      this.inExtra(C.rainbowBridgeDragon) && (this.hasField(C.rainbowDragon) ||
        this.hasHand(C.rainbowDragon) && this.crystalNames.size >= 7) ||
      this.inExtra(C.overdrive) && new Set([...this.mz, ...this.gy].filter(isCrystal).map(c => c.code)).size >= 7 &&
        [...this.mz, ...this.gy].some(c => c.code === C.rainbowDragon || c.code === C.rainbowBridgeDragon) &&
        this.gy.some(c => (c.level ?? 0) <= 4 && isCrystal(c) && [...this.mz, ...this.gy].some(x => x !== c && x.code === c.code));
    return fusion && new Set(bodies.map(c => c.code)).size >= 2;
  }

  private reposition(c: Card) {
    if ((c.position ?? 0) & P.FACE_DOWN) return isCrystal(c) || c.code === C.snakeAsh ? this.normal(c) - 20 : 10;
    if (c.code === C.bagooska) {
      if ((c.position ?? 0) & P.DEFENSE && this.canBattle && !this.foeMz.length &&
        this.mz.filter(x => samePlace(c, x) || ((x.position ?? P.ATTACK) & P.ATTACK))
          .reduce((sum, x) => sum + attack(x), 0) >= this.s.lp[1] * (this.m.halfDamage ? 2 : 1)) return 943;
      return (c.position ?? 0) & P.ATTACK && (!this.own || this.s.turn === 1 ||
        !this.foeMz.some(f => this.safeBattle(c, f))) ? 120 : -150;
    }
    if ((c.position ?? 0) & P.DEFENSE) return this.canBattle && this.attackScore({ ...c, position: P.ATTACK }) > 0 ? 58 : -80;
    return !this.canBattle && (c.defense ?? 0) >= attack(c) + 400 && !isBoss(c) ? 12 : -80;
  }

  private normal(c: Card) {
    const code = c.code;
    const block = guardNormalSummon(code, (c.level ?? 0) & 0xff);
    if (block !== undefined) return block;
    if (ADVANCED.has(code) && !this.advancedDark) return -200;
    if (code === C.sapphire || code === C.advancedSapphire) {
      if (this.defenseBagooskaActive()) {
        const opponentBagooska = this.foeMz.some(x => x.code === C.bagooska && face(x) && live(x) &&
          ((x.position ?? P.ATTACK) & P.DEFENSE) !== 0 && (x.overlays === undefined || x.overlays.length > 0));
        return opponentBagooska && this.mz.length > 0 ? 120 : -40;
      }
      const useful = this.backrowSlots > 1 || this.backrowSlots > 0 && !this.m.used.has(C.crystalRainbow) && this.inDeck(C.crystalRainbow);
      return useful ? 680 : 270;
    }
    if (code === C.snakeAsh) return 695;
    if (code === C.oak) return this.gy.some(c => this.lowFire(c)) ? 625 : 190;
    if (code === C.poplar) return this.inDeck(C.temple) ? 565 : 220;
    if (isCrystal(c)) {
      if (code === C.ruby && this.crystals.length >= 2 && this.hand.some(c => ([C.goldenRule, C.awakening] as number[]).includes(c.code))) return -20;
      const quartets = (c.level ?? 0) === 4 && this.mz.some(x => (x.level ?? 0) === 4);
      return (quartets ? 487 : 137) + attack(c) / 50;
    }
    if (code === C.arionpos) return !this.banishedMonsters.length && !this.m.searchLocked ? 540 : -100;
    if (code === C.keaf) return this.banishedMonsters.length || this.canSeedBanish ? -140 :
      this.mz.some(x => (x.level ?? 0) === 4) ? 470 : this.canBattle ? 110 : -70;
    return attack(c) >= 1600 && !this.mz.length ? 85 : -100;
  }

  private special(c: Card) {
    const code = c.code;
    const guarded = guardTurnOneExtraSummon(code, this.s.turn);
    if (guarded !== undefined) return guarded;
    const foe = this.foes.length > 0;
    const enoughBodies = this.extraBodies.length >= 2;
    switch (code) {
      case C.overdrive: return 935;
      case C.rainbowDragon: return 849;
      case C.rainbowBridgeDragon: return this.inExtra(C.overdrive) ? 850 :
        this.mz.some(x => x.code === C.crossSheep && live(x) && this.sheepZones(x.sequence).some(z => !this.mz.some(m => m.sequence === z))) &&
          this.sheepRevive() ? 810 : this.canBattle ? 565 : -100;
      case C.doomedDragon: {
        const fuel = this.sz.filter(isSpellMonster);
        const spare = fuel.filter(c => c.code !== C.crystalRainbow && c.code !== C.flamberge &&
          !(c.code === C.ruby && this.rubyAvailable())).length;
        const target = Math.max(0, ...this.foeMz.filter(c => this.canPlaceEnemy(c)).map(c => this.nonDestruction(c, 'return')));
        const canConvert = this.snakeEye && this.inExtra(C.promethean) && this.mz.some(c =>
          linkRating(c) === 2 && !this.keepBoard(c)) && this.gy.some(c => c.attribute === FIRE);
        const pressure = this.canBattle && !this.foeMz.length && this.s.lp[1] <= 3000;
        return target >= 45 && fuel.length >= 2 ? (target >= 120 ? 915 : 813) :
          spare >= 2 && (canConvert || pressure) ? 588 : -250;
      }
      case C.bagooska:
        if (this.hasField(code) || this.hasField(C.promethean)) return -160;
        if (this.readyCrystalTrap && !this.crystals.length && this.crystalFuel.length &&
          this.mz.filter(c => !isCrystal(c) && (c.level ?? 0) === 4).length < 2 &&
          this.mz.filter(c => (c.level ?? 0) === 4).length <= 2) return 167;
        return !this.canBattle ? 651 : foe && !this.mz.some(c => this.attackScore(c) > 0) ? 345 : -150;
      case C.apollousa: {
        const count = this.apollousaMaterials();
        return !this.hasField(code) && (count >= 3 || count === 2 && !this.canBattle) ? 675 + count * 7 : -150;
      }
      case C.colossus: return !this.hasField(code) ? 858 : -150;
      case C.accesscode:
        return this.canBattle && (this.foes.some(x => this.removal(x, 'destroy', false) >= 25) ||
          this.s.lp[1] <= 5300 && !this.foeMz.some(x => YUBEL.has(x.code) || x.code === DETONATOR)) ? 755 : -100;
      case C.goddess:
        return this.foeMz.some(x => this.nonDestruction(x, 'send', false) >= 100 || attack(x) >= 2800) ? 925
          : this.foeMz.length && this.spareLinks().length >= 3 ? 760 : -150;
      case C.chidori:
        return this.foes.some(x => !face(x) || this.nonDestruction(x, 'return') >= 50) ? 810 : -170;
      case C.typhon: {
        const highest = Math.max(...this.mz.map(attack));
        const spare = this.mz.some(x => attack(x) === highest && !this.keepBoard(x));
        const blocker = this.foeMz.some(x => this.nonDestruction(x, 'return', false) >= 100 || attack(x) >= 3000);
        return foe && spare && blocker ? 315 : -150;
      }
      case C.tornado: return this.foes.some(c => c.location === L.SZ) ? 662 : enoughBodies && !this.hasField(code) ? 403 : -130;
      case C.diamondDire: return foe && this.foes.some(f =>
        (f.location === L.SZ || !this.mz.some(x => this.safeBattle(x, f))) && this.removal(f) >= 25) ? 622 : -180;
      case C.dugares: return this.dugaresMode(2) > 0 ? 760 : this.dugaresMode(1) > 0 && this.extraBodies.length >= 2 ? 632 :
        !this.m.drawLocked && !this.canBattle && !this.hasField(C.bagooska) && this.hand.length < 3 ? 390 : -115;
      case C.banshee:
        if (this.runickDeck) return this.inDeck(C.arionpos) && !this.hasHand(C.arionpos) &&
          (this.banishedMonsters.length > 0 || this.hasCrystal(C.crystalRainbow) || this.canSeedBanish) ? 725 : -145;
        return [C.poplar, C.snakeAsh, C.oak].some(id => this.inDeck(id)) && !this.hasField(C.flamberge) ? 609 : -110;
      case C.promethean: return this.gy.some(c => c.attribute === FIRE) && !this.hasField(code) &&
        [C.amblowhale, C.ragingPhoenix].some(id => this.inExtra(id)) ? 661 : -105;
      case C.amblowhale: case C.ragingPhoenix:
        return this.hasField(C.promethean) ? (code === C.ragingPhoenix ? 715 : 708) : this.canBattle && enoughBodies ? 455 : -175;
      case C.zealantis:
        return this.zealantisValue(true) >= 80 && this.mz.some(x => linkRating(x) === 4 && !this.keepBoard(x)) ? 847
          : this.canBattle && this.zealantisValue(true) >= 85 && this.spareLinks().length >= 3 ? 683 : -160;
      case C.ip: {
        const spare = this.mz.filter(x => face(x) && !((x.type ?? 0) & LINK) && !this.keepBoard(x) && !this.keepCrystal(x));
        const nonEffects = spare.filter(c => !linkBody(c)).length;
        const partner = this.spareLinks().length - Math.max(0, 2 - nonEffects);
        const later = this.hasField(C.flamberge) && this.sz.some(isSpellMonster) ||
          this.hasField(C.temple) && this.sz.some(isSpellMonster);
        const route = this.inExtra(C.sp) || this.inExtra(C.unicorn) && this.hand.length > 0 ||
          this.inExtra(C.apollousa) && partner >= 2;
        return !this.canBattle && !this.hasField(code) && spare.length >= 2 && route && (partner >= 1 || later) ? 509 : -150;
      }
      case C.sp: {
        if (this.canSeedColossus() && this.spareLinks().some(x => (x.type ?? 0) & (LINK | XYZ | 0x2040))) return 775;
        if (!foe || this.lethal()) return -145;
        const spare = this.spareLinks().filter(x => !this.keepCrystal(x));
        const threat = Math.max(0, ...this.foes.map(x => this.nonDestruction(x, 'banish')),
          ...this.foeGy.map(x => this.removal(x, 'banish')));
        if (spare.length < 2) return threat >= 160 && this.mz.some(x => x.code === C.bagooska && !live(x)) ? 743 : -180;
        const removal = spare.some(x => (x.type ?? 0) & (LINK | XYZ | 0x2040));
        return threat >= 45 && removal ? (threat >= 125 ? 891 : 714)
          : threat >= 100 && !this.canBattle && !this.hasField(C.sp) ? 499 : -145;
      }
      case C.saryuja: return this.extraBodies.length >= 4 && !this.m.drawLocked ? 643 : -160;
      case C.gryphon:
        return this.apollousaMaterials() >= 2 && !this.hasField(code) && this.hand.length &&
          this.gy.some(c => c.type && c.type & 6) ? 495 : -120;
      case C.chaosSoldier: return this.canBattle && new Set(this.spareLinks().map(x => x.code)).size >= 3 ? 455 : -110;
      case C.unicorn: return foe && this.hand.length && enoughBodies ? 610 : -130;
      case C.pitknight: return this.extraBodies.length >= 3 && !this.hasField(code) ? 389 : -140;
      case C.decode:
        return !this.hasField(code) && this.spareLinks().length >= 4 && !this.inExtra(C.apollousa) &&
          !this.inExtra(C.bagooska) ? 350 : -175;
      case C.crossSheep: return this.sheepRoute() ? 595 : -130;
      case C.cherubini: return this.extraBodies.length >= 3 && this.inDeck(C.ruby) ? 390 : -150;
      case C.proxyDragon: return this.canBattle && !this.mz.some(c => this.attackScore(c) > 0) && !foe ? 100 : -130;
      case C.reptilianne: return this.canBattle && this.foeMz.some(c => attack(c) >= 2200) &&
        this.gy.some(c => attack(c) < 1000) ? 480 :
        this.canSeedColossus() && this.canSeedBanish ? 721 : -150;
      case C.archnemeses: {
        const graveRaces = new Set(this.gy.filter(x => x.race).map(x => x.race));
        return graveRaces.size >= 3 && (foe || this.foeGy.length || this.hasHand(C.keaf)) ? 764 :
          this.bestRaceValue(true) >= 65 && this.spareLinks().length > 0 ? 640 : -100;
      }
      default: return c.location !== L.EXTRA && attack(c) >= 2000 ? 190 : -110;
    }
  }

  private spellSet(c: Card) {
    if (!this.backrowSlots || c.location !== L.HAND) return -100;
    if (c.code === C.miracle || c.code === C.conclave) {
      return [...this.mz, ...this.crystals].some(isCrystal) || this.backrowSlots >= 2 ? 98 : -90;
    }
    if (c.code === C.imperm) {
      if (!this.mz.length && !this.sz.length) return -20;
      return this.backrowSlots >= 2 ? 83 : -20;
    }
    if (RUNICK.has(c.code)) {
      if (this.fountain || this.backrowSlots < 2 ||
        this.sz.some(other => other.code === c.code && !face(other))) return -90;
      return ([C.freezing, C.flashing, C.destruction, C.slumber] as number[]).includes(c.code) ? 72 : 25;
    }
    return -100;
  }

  private rubyAvailable() {
    return this.hand.some(c => ([C.goldenRule, C.guide, C.promise, C.awakening] as number[]).includes(c.code)) ||
      this.m.intent?.code === C.goldenRule || this.m.resolving?.card === C.goldenRule;
  }

  private lowFire(c: Card) { return c.attribute === FIRE && (c.level ?? 0) === 1; }

  private canSeedColossus() {
    return this.runickDeck && this.hasHand(C.keaf) && this.inExtra(C.colossus) &&
      !this.hasField(C.colossus) && !this.banishedMonsters.length && !this.hasField(C.bagooska) &&
      this.gy.some(c => (c.type ?? 0) & MONSTER);
  }

  private zealantisValue(usingLinkFour = false) {
    const own = this.mz.filter(face);
    const enemy = this.foeMz.filter(face);
    const field = [...own, ...enemy];
    const ownReentry = own.filter(c => c.code === C.sapphire || c.code === C.ruby && this.crystals.length >= 2).length * 42;
    const lost = own.filter(c => ((c.type ?? 0) & TOKEN) ||
      ((c.type ?? 0) & XYZ) && (c.overlays?.length ?? 0) > 0 ||
      c.code === C.apollousa || c.code === C.accesscode && !usingLinkFour).length * 65;
    const foeReset = enemy.reduce((score, c) => {
      if (c.code === DETONATOR && (c.overlays?.length ?? 1) > 0) return score + 148;
      if ((c.type ?? 0) & (TOKEN | XYZ) && ((c.type ?? 0) & TOKEN || (c.overlays?.length ?? 0) > 0)) return score + 86;
      if (YUBEL.has(c.code) && c.code !== PHANTOM) return score + 60;
      if (!((c.type ?? 0) & LINK) && live(c)) return score + 36;
      return score - (c.code === C.apollousa || c.code === C.accesscode ? -32 : 0);
    }, 0);
    if (this.hasField(C.promethean)) return -200; // A live FIRE lock also prevents summoning Zealantis.
    if (!field.length || enemy.some(c => c.code === C.flamberge && !((c.type ?? 0) & LINK))) return -100;
    return foeReset + ownReentry - lost;
  }

  private runickFusionScore(code: number) {
    if (code === C.hugin) {
      if (this.fountainInDanger) return 946;
      return !this.fountain && !this.hasHand(C.fountain) && this.inDeck(C.fountain) &&
        this.hand.length >= 1 && !this.m.searchLocked ? 815 : -130;
    }
    if (code === C.geri) return !this.fountain && !this.hasHand(C.fountain) &&
      this.gy.some(c => c.code === C.fountain) ? 884 : -90;
    if (code === C.sleipnir) {
      const threat = Math.max(0, ...this.foeMz.filter(face).map(c => this.nonDestruction(c, 'banish')));
      if (this.own && isMain(this.s.phase) && threat >= 95) return 624;
      if (!this.own && isBattle(this.s.phase) && threat >= 60) return 638;
      if (this.own && isMain(this.s.phase) && this.fountain && !this.foeMz.length) return 265;
      return -120;
    }
    return -200;
  }

  private runickDeckOut(code: number) {
    const deck = this.s.counts?.[1]?.[L.DECK];
    if (deck === undefined) return false;
    const banish = new Map<number, number>([[C.tip, 1], [C.freezing, 3], [C.flashing, 2],
      [C.destruction, 4], [C.slumber, 3], [C.storm, this.foes.length]]);
    const amount = banish.get(code) ?? 0;
    const legalTarget = code === C.freezing ? this.foeMz.some(c => face(c) &&
      publicMonsterTargetable(c, this.context) && ((c.type ?? EFFECT) & EFFECT)) :
      code === C.flashing ? this.foeMz.some(c =>
        (c.code !== DETONATOR || !live(c) || (c.overlays?.length ?? 0) === 0) && this.removal(c) > 0) :
      code === C.destruction ? this.foes.some(c => c.location === L.SZ && (!c.code || this.removal(c) > 0)) :
      code === C.slumber ? [...this.mz, ...this.foeMz].some(face) :
      code === C.tip ? !this.m.searchLocked && [...RUNICK].some(id => id !== code && this.inDeck(id)) : true;
    return amount > 0 && deck <= amount && legalTarget;
  }

  private runickMainEffect(code: number) {
    if (this.runickDeckOut(code)) return 990;
    const enemy = this.pendingEnemy;
    const destroyable = (cards: Card[]) => cards.some(c => this.removal(c) >= 30 && !YUBEL.has(c.code));
    const deckCount = this.s.counts?.[1]?.[L.DECK];
    switch (code) {
      case C.tip: return !this.fountain && !this.hasHand(C.fountain) && this.inDeck(C.fountain) ? 897
        : this.fountain && (this.own && isMain(this.s.phase) || this.s.phase === END) ? 477
        : this.own && isMain(this.s.phase) && !this.hasHand(C.fountain) ? 409 : -80;
      case C.freezing: {
        const targets = this.foeMz.filter(c => face(c) && live(c) && ((c.type ?? EFFECT) & EFFECT));
        if (enemy?.location === L.MZ && targets.some(c => c.code === enemy.card && c.sequence === enemy.sequence &&
          publicMonsterTargetable(c, this.context))) return this.counter(C.freezing) + 30;
        return this.own && isMain(this.s.phase) &&
          targets.some(c => (c.code === DETONATOR && (c.overlays?.length ?? 1) > 0 ||
            publicNegationTargetValue(c, this.context) >= 85) && !this.chains.some(l => l.owner === 0 && l.card === C.freezing)) ? 796 : -120;
      }
      case C.flashing:
        // The offer proves at least one legal Special Summoned target exists.
        if (!destroyable(this.foeMz.filter(c => c.code !== DETONATOR || (c.overlays?.length ?? 0) === 0 || !live(c)))) return -150;
        return this.own || isBattle(this.s.phase) || this.foeMz.some(c => this.interruptibleBody(c, 'destroy') >= 55) ? 722 :
          this.s.phase === END ? 557 : -110;
      case C.destruction: {
        const backrow = this.foes.filter(c => c.location === L.SZ);
        const clearEngine = backrow.some(c => face(c) && live(c) && this.removal(c) >= 20 &&
          (c.code === CROSS ? publicMonsterEffectTax(this.cards, this.m.revealedEffects) > 0 ||
            this.foeMz.some(x => x.code === DETONATOR || x.code === DUODRIVE) : KEY_BACKROW.has(c.code)));
        return clearEngine ? 856 : destroyable(backrow) && (this.own || this.s.phase === END ||
          backrow.some(c => face(c) && this.removal(c) >= 74)) ? 677 : -160;
      }
      case C.slumber: {
        const threatened = this.mz.some(c => (isBoss(c) || isCrystal(c)) &&
          enemy?.targets?.some(t => samePlace(t, c)));
        if (threatened || enemy && publicEffectClearsBoard(enemy)) return 710;
        if (!this.own && isBattle(this.s.phase) && this.foeMz.some(c =>
          face(c) && ((c.position ?? 0) & P.ATTACK) && (attack(c) >= this.s.lp[0] || !this.mz.length))) return 720;
        return this.fountain && this.s.phase === END && this.gy.filter(c => RUNICK.has(c.code)).length >= 2 &&
          this.foeMz.some(face) ? 240 : -110;
      }
      case C.storm:
        return this.foes.length && (this.fountain || deckCount !== undefined && deckCount <= this.foes.length) ? 355 : -110;
      default: return -150;
    }
  }

  private runickEffect(c: Card, desc: number) {
    const reaction = this.pendingEnemy && (publicEffectClearsBoard(this.pendingEnemy) ||
      this.pendingEnemy.targets?.some(t => this.mz.some(x => samePlace(t, x) && this.keepBoard(x))) ||
      this.foeMz.some(x => x.code === DETONATOR && this.matchingEnemyTarget(x)));
    if (this.own && this.lethal() && !reaction) return -300;
    const fusion = Math.max(-150, ...[...RUNICK_FUSIONS].filter(id => this.inExtra(id) &&
      (id !== C.hugin || this.fountainInDanger || c.location !== L.HAND || this.hand.some(x => !samePlace(c, x))))
      .map(id => this.runickFusionScore(id)));
    const canSpawn = this.mz.every(c => c.sequence < 5) && !this.hasField(C.promethean);
    const availableAnswer = c.code !== C.storm && this.hand.filter(x => x.code === c.code).length <= 1;
    const fusionScore = canSpawn && fusion >= 800 ? fusion :
      canSpawn && fusion > 0 && !availableAnswer ? fusion : canSpawn && fusion >= 600 && this.foeMz.length > 0 ? fusion - 85 : -150;
    const mode = effectIndex(c.code, desc);
    if (mode === 1) return this.taxed(fusionScore, L.EXTRA);
    const normal = this.runickMainEffect(c.code);
    return mode === 0 ? normal : Math.max(normal, this.taxed(fusionScore, L.EXTRA));
  }

  private counter(code: number) {
    const threat = this.pendingEnemy;
    if (!threat || publicProtocolProtection(threat, this.context)) return -200;
    if (([C.miracle, C.decode, C.ruins] as number[]).includes(code) && publicActivationNegationProtected(threat, this.context)) return -190;
    if (code === C.apollousa && this.mz.some(c => c.code === code && attack(c) < 800)) return -170;
    if (([C.veiler, C.imperm, C.freezing] as number[]).includes(code) &&
      (threat.location !== L.MZ || !this.foeMz.some(c =>
        c.code === threat.card && c.sequence === threat.sequence && face(c) && live(c) && publicMonsterTargetable(c, this.context)))) return -160;
    if (code === C.apollousa && threat.location === L.SZ) return -150;
    if (code === C.miracle && ![...this.mz.filter(face), ...this.crystals].some(isCrystal)) return -155;
    const assessment = assessPublicEffect(threat, this.context);
    const urgency = assessment.priority;
    const chainDanger = publicEffectClearsBoard(threat) || this.sz.length > 1 && publicEffectClearsBackrow(threat);
    const attackingOurBoard = threat.targets?.some(target => [...this.mz, ...this.sz].some(c => samePlace(target, c) &&
      (this.keepBoard(c) || c.code === C.fountain || c.code === C.miracle)));
    if (urgency < (code === C.miracle ? 55 : 50) && !chainDanger && !attackingOurBoard) return -100;
    if (code === C.miracle && assessment.origin === 'default' && threat.location === L.GY &&
      !chainDanger && !attackingOurBoard && this.crystalFuel.length === 1 && this.crystals.length === 1 &&
      (this.hasField(C.bagooska) || this.hasField(C.apollousa))) return -105;
    if ([C.miracle, C.imperm, C.veiler, C.freezing, C.apollousa, C.ash].some(id => id === threat.card)) {
      return this.chains.some(c => c.owner === 0) ? 790 + urgency : -100;
    }
    const efficiency = code === C.ash ? 60 : code === C.apollousa ? 70 : code === C.miracle ? 13 : 46;
    return 675 + urgency + efficiency + (chainDanger ? 40 : 0);
  }

  private activation(c: Card, desc: number, opcode: number): number {
    const origins = this.summonOrigins(c.code, effectIndex(c.code, desc), c.location);
    const score = this.activationScore(c, desc, opcode);
    return origins.length && !c.forced ? this.taxed(score, ...origins) : score;
  }

  private activationScore(c: Card, desc: number, opcode: number): number {
    const code = c.code;
    const mode = effectIndex(code, desc);
    if (c.forced) return 1100;
    if (!live(c) && !([L.GY, L.HAND, L.BANISHED] as number[]).includes(c.location)) return -180;
    if (c.location === L.MZ && ((c.position ?? P.ATTACK) & P.DEFENSE) !== 0 &&
      !((c.type ?? 0) & LINK) && code !== C.bagooska && this.defenseBagooskaActive()) return -180;
    if (c.location === L.SZ && c.sequence < 5 && this.m.impermColumns.has(c.sequence)) return -180;
    if (c.location === L.HAND && (c.type ?? 0) & 6 && !((c.type ?? 0) & 0x80000) &&
      (!this.backrowSlots || this.m.impermColumns.size > 0 && !this.hasSafeBackrowZone())) return -190;
    if (RUNICK.has(code)) return this.runickEffect(c, desc);
    if (isDrawTax(code) || code === C.droll) {
      if (opcode === 11) return -130;
      const score = drawHandTrapScore(c, {
        cards: this.cards, chains: this.chains, used: new Set(), turn: this.s.turn,
        turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: [...this.s.lp],
      }, { drawLocked: this.m.drawLocked, ownDrawTaxActive: this.m.ownTax,
        opponentDrawTaxActive: this.m.enemyTaxes.size > 0, canContinueWithoutSearch: this.mz.length > 1 });
      if (score !== undefined) return score;
      return !this.own && !this.m.drawLocked && !this.m.ownTax &&
        (this.s.phase <= MP1 || this.pendingEnemy && publicEffectSpecialSummons(this.pendingEnemy)) ? 780 : -130;
    }
    if (GENERIC_HANDTRAPS.has(code)) {
      if (opcode === 11 && code !== C.imperm) return -130;
      return ([C.imperm, C.veiler, C.ash] as number[]).includes(code) ? this.counter(code) : -130;
    }
    const enemy = this.pendingEnemy;
    const monsterRoom = this.monsterSlots > 0;
    const field = c.location === L.HAND || c.location === L.SZ && !face(c);
    const positiveRemoval = (mode: RemovalMode, filter: (c: Card) => boolean = () => true) =>
      this.foes.some(c => filter(c) && this.removal(c, mode) >= 15);
    switch (code) {
      case C.bond:
        return this.backrowSlots >= (c.location === L.HAND ? 2 : 1) && !this.m.searchLocked ?
          (this.hasHand(C.sapphire) ? 748 : 873) : -210;
      case C.rainbowBridge: return !this.m.searchLocked ? 860 : -200;
      case C.heart:
        if (field) {
          if (this.hasField(C.heart)) return -190;
          return this.backrowSlots >= (c.location === L.HAND ? 2 : 1) ||
            this.hand.some(isCrystal) || this.crystals.length > 0 ? 823 : -180;
        }
        if (mode === 2 || opcode === 16 || opcode === 12 && mode < 0) {
          return this.foes.some(x => this.nonDestruction(x, 'return') >= 25) ? 789 : -140;
        }
        return !this.m.searchLocked ? (this.mz.some(c => isCrystal(c) && face(c)) && this.backrowSlots > 0 ? 817 : 711) : -190;
      case C.goldenRule:
        return monsterRoom && this.backrowSlots >= (c.location === L.HAND ? 3 : 2) ?
          (this.backrowSlots < 4 && this.hasHand(C.bond) ? 839 : 850) : -180;
      case C.awakening:
        if (!this.own && this.s.phase !== END && !this.crystals.length && !enemy) return -90;
        return monsterRoom || this.liveSalvation ? (this.crystals.length >= 2 && this.rubyAvailable() ? 891 : 805) : -120;
      case C.sapphire: case C.advancedSapphire:
        return this.backrowSlots > 0 && (!ADVANCED.has(code) || this.advancedDark) ? 885 : -190;
      case C.ruby:
        return this.crystals.length > 0 && monsterRoom ? 915 : -140;
      case C.advancedRuby:
        return this.advancedDark && monsterRoom ? 899 : -190;
      case C.crystalRainbow:
        if (c.location === L.HAND) return isBattle(this.s.phase) && monsterRoom ? 887 : -160;
        return c.location === L.SZ && monsterRoom && !this.m.searchLocked ?
          (this.backrowSlots <= 1 || this.inDeck(C.rainbowDragon) ? 876 : 745) -
            (this.crystals.length === 1 && this.readyCrystalTrap && this.hasField(C.bagooska) ? 230 : 0) : -160;
      case C.promise:
        return monsterRoom && this.crystals.length && (this.hasCrystal(C.ruby) && this.crystals.length > 1 ||
          this.hasCrystal(C.sapphire) || this.hasCrystal(C.crystalRainbow) && this.m.used.has(C.crystalRainbow)) ? 789 : -145;
      case C.guide: return monsterRoom && this.crystals.length >= 2 ? 841 : -200;
      case C.burial:
        return this.liveSalvation && this.inDeck(C.salvation) && !this.gy.some(c => c.code === C.salvation) ? 881 :
          this.inDeck(C.miracle) && !this.gy.some(c => c.code === C.miracle) ? 470 : -140;
      case C.salvation:
        return c.location === L.GY ? (this.liveSalvation && !this.m.searchLocked ?
          this.runickDeck && (this.fountain || this.hasHand(C.fountain)) && this.hasHand(C.sapphire) && this.s.phase !== END ?
            550 : 924 : -150) :
          this.foes.length >= 3 && this.mz.length <= 1 && this.hand.length <= 2 ? 821 : -150;
      case C.miracle:
        if (c.location !== L.GY) return this.counter(code);
        return this.backrowSlots >= 2 || (this.backrowSlots > 0 && !this.hasCrystal(C.crystalRainbow) &&
          monsterRoom && !this.m.used.has(C.crystalRainbow) && this.inDeck(C.rainbowDragon)) ? 702 : -160;
      case C.conclave:
        if (mode === 1) return monsterRoom && [...CRYSTALS].some(id => this.inDeck(id)) ? 866 : -140;
        if (mode === 2) return [...this.mz.filter(face), ...this.crystals].some(isCrystal) &&
          positiveRemoval('return') ? (enemy || isBattle(this.s.phase) || this.own ? 768 : 320) : -150;
        return this.sz.some(x => x.code === code && face(x)) ? -120 :
          [...this.mz.filter(face), ...this.crystals].some(isCrystal) ? 316 : -140;
      case C.advancedDark:
        return field && !this.advancedDark && (this.hand.some(x => ADVANCED.has(x.code)) ||
          this.deck.main.some(id => ADVANCED.has(id))) ? 855 : -130;
      case C.ruins:
        if (field) return !this.fountain ? 544 : -170;
        if (mode === 1) return this.counter(code);
        if (mode === 2) return this.m.drawLocked ? -140 : 780;
        if (mode === 3) return monsterRoom && this.crystals.length ? 797 : -160;
        return !this.own && isBattle(this.s.phase) ? 400 : -120;
      case C.advancedCobalt:
        if (mode === 0) return !this.advancedDark && !this.hasHand(C.advancedDark) && this.inDeck(C.advancedDark) ? 935 : -140;
        return this.advancedDark && this.sz.some(x => this.cobaltRecovery(x) > 0) ? 746 : -140;
      case C.cobalt: return this.hasCrystal(C.sapphire) && this.backrowSlots <= 1 ? 531 : -120;
      case C.advancedEmerald: return !this.own && isBattle(this.s.phase) && this.foeMz.some(face) ? 650 : -125;
      case C.emerald: return this.s.phase >= MP2 ? 150 : -130;
      case C.amber: return -150;
      case C.overdrive: return this.wipeWorthwhile(code) ? 913 : -175;
      case C.rainbowBridgeDragon:
        if (mode === 1) return this.wipeWorthwhile(code) ? 897 : -180;
        return this.canBattle && !this.lethal() && this.gy.some(c =>
          isCrystal(c) && (this.lethal(code, attack(c)) || this.foeMz.some(f =>
            !this.safeBattle({ ...this.mz.find(x => x.code === code) ?? c, attack: 4000 }, f) && this.battleStat(f) < 4000 + attack(c)))) ? 817 : -160;
      case C.rainbowDragon:
        if (mode === 1) return this.wipeWorthwhile(code) ? 834 : -160;
        return this.lethal(code, this.mz.filter(x => isCrystal(x) && face(x)).length * 1000, true) && !this.lethal() ? 1003 : -180;
      case C.fountain:
        if (field) return this.fountain ? -180 : 957;
        return this.gy.some(c => RUNICK.has(c.code)) && !this.m.drawLocked ? 908 : -160;
      case C.hugin:
        return c.location === L.MZ && (mode === 1 || desc === 96) ?
          (this.fountain || this.mz.some(c => isBoss(c)) ? 820 : 155) :
          !this.fountain && !this.hasHand(C.fountain) && this.inDeck(C.fountain) &&
          this.hand.length && !this.m.searchLocked ? 933 : -150;
      case C.geri:
        return mode === 1 || c.location === L.GY ? (positiveRemoval('destroy') ? 735 : -160) :
          this.gy.some(c => c.code === C.fountain) ? 915 : -125;
      case C.sleipnir:
        return mode === 1 || opcode === 12 && mode < 0 ? (monsterRoom ? 846 : -110) :
          this.foeMz.some(c => this.nonDestruction(c, 'banish') >= 60) &&
          (this.own && isMain(this.s.phase) || !this.own && isBattle(this.s.phase)) ? 791 : -170;
      case C.chickenGame:
        if (field) return this.fountain ? -210 : 545;
        if (mode === 1) return this.canBattle && !this.damageAllowed() ? 965 : -110;
        return mode <= 0 && !this.m.drawLocked && this.s.lp[0] > 1800 ? 527 : -190;
      case C.desires:
        return !this.m.drawLocked && (this.s.counts?.[0]?.[L.DECK] ?? 25) > 13 ? 558 : -210;
      case C.prosperity:
        return !this.m.drawLocked && !this.lethal() &&
          (this.s.turn === 1 || !this.comboBody || this.foes.length >= 2 && this.hand.length <= 3) ? 612 : -160;
      case C.talents: return this.foeMz.some(face) || !this.m.drawLocked || (this.s.counts?.[1]?.[L.HAND] ?? 0) ? 779 : -140;
      case C.bonfire: return !this.m.searchLocked ? 863 : -185;
      case C.oneForOne:
        return monsterRoom && this.hand.some(x => (x.type ?? 0) & MONSTER && this.disposable(x) > -25) ? 786 : -180;
      case C.temple:
        if (field) return this.backrowSlots && !this.hasField(C.temple) ? 804 : -140;
        return monsterRoom && this.cards.some(isSpellMonster) ? 791 : -160;
      case C.snakeAsh: case C.oak:
        if (mode === 1 || opcode === 11) {
          const fuel = [...this.mz, ...this.sz].some(x => x.code !== code && face(x) && this.snakeCost(x) >= 30);
          return fuel ? (this.hasField(C.flamberge) ? 655 : 782) : -205;
        }
        return code === C.oak ? 891 : !this.m.searchLocked ? 892 : -150;
      case C.poplar:
        if (c.location === L.GY || mode === 2) return this.backrowSlots > 0 ? 733 : -150;
        return c.location === L.HAND ? (monsterRoom ? 893 : -180) : this.m.searchLocked ? -125 : 892;
      case C.flamberge:
        if (c.location === L.GY || mode === 2) return this.monsterSlots >= 2 ? 923 : -160;
        // The core checks original monster type before offering this effect.
        if (mode === 1 || !this.own) return monsterRoom ? 823 : -155;
        return this.foeMz.some(x => this.canPlaceEnemy(x) && this.nonDestruction(x, 'return') >= 35) ? 912 :
          this.backrowSlots >= 2 && this.gy.some(x => isCrystal(x) && !this.hasCrystal(x.code)) &&
          (this.hasField(C.temple) || this.inExtra(C.doomedDragon) || this.rubyAvailable()) ? 735 : -150;
      case C.doomedDragon:
        return this.foeMz.some(x => this.canPlaceEnemy(x) && this.nonDestruction(x, 'return') >= 15) ? 926 : -230;
      case C.promethean:
        if (c.location !== L.GY && mode !== 1) return monsterRoom && this.gy.some(x => x.attribute === FIRE) ? 889 : -155;
        return this.mz.some(x => x.attribute === FIRE && face(x) && this.snakeCost(x) >= 30) &&
          this.foeMz.some(x => this.removal(x) >= 25) ? 801 : -195;
      case C.ragingPhoenix: return c.location === L.GY && monsterRoom ? 874 : -145;
      case C.amblowhale: return c.location === L.GY && mode === 1 ? (positiveRemoval('destroy') ? 777 : -180) :
        monsterRoom && [...this.gy, ...this.foeGy].some(x => (x.type ?? 0) & LINK && (x.link ?? 0) <= 3) ? 859 : -155;
      case C.zealantis:
        return mode === 1 ? (positiveRemoval('destroy') ? 809 : -145) :
          this.own && isMain(this.s.phase) && this.zealantisValue() >= 70 ? 902 : -165;
      case C.banshee: return mode === 1 || c.location === L.BANISHED ? (monsterRoom ? 877 : -155) : 779;
      case C.arionpos: case C.keaf:
        if (c.location !== L.HAND) return !this.m.searchLocked || code === C.keaf ? 799 : -155;
        if (!monsterRoom || !this.banishedMonsters.some(x => x.code !== code)) return -160;
        return code === C.keaf && this.inExtra(C.colossus) ? 892 : 795;
      case C.archnemeses: return this.bestRaceValue() >= 60 ? 870 : -150;
      case C.colossus: return desc === 96 && this.gy.some(x => x.race === 0x1000) ? 854 : -145;
      case C.ip:
        return this.ipResponse();
      case C.sp:
        if (mode === 1) return this.spResponse(enemy);
        if (this.canSeedColossus()) return 864;
        return !this.lethal() && (positiveRemoval('banish') || this.foeGy.some(x => this.removal(x, 'banish') > 30)) ? 861 : -170;
      case C.unicorn: return positiveRemoval('return') && this.hand.length ? 799 : -150;
      case C.apollousa: case C.decode: return this.counter(code);
      case C.accesscode: return opcode === 12 && mode <= 0 || mode === 0 && opcode === 16 ? 932 :
        this.foes.some(x => this.removal(x, 'destroy', false) >= 15) ? 835 : -170;
      case C.gryphon: return this.backrowSlots > 0 && this.gy.some(x => (x.type ?? 0) & 6) && this.hand.length ? 809 : -150;
      case C.tornado: return positiveRemoval('destroy', x => x.location === L.SZ) && (this.own || enemy || this.s.phase === END) ? 726 : -110;
      case C.chidori: return positiveRemoval('return') ? 841 : -130;
      case C.diamondDire: return positiveRemoval('destroy') ? 718 : -130;
      case C.typhon: return this.foeMz.some(x => this.removal(x, 'return', false) >= 20) ? 762 : -170;
      case C.pitknight: return c.location === L.GY ? 807 : this.foeMz.some(x => face(x) && live(x)) ? 760 : -160;
      case C.goddess:
        return mode === 0 || opcode === 12 && mode < 0 ?
          (this.foeMz.some(x => face(x) && live(x)) ? 901 : -150) : this.counter(code);
      case C.dugares: return mode >= 0 && mode <= 2 ? this.dugaresMode(mode) : Math.max(...[0, 1, 2].map(i => this.dugaresMode(i)));
      case C.saryuja: return opcode === 11 ? (this.hand.length && monsterRoom ? 785 : -170) : !this.m.drawLocked ? 891 : -130;
      case C.crossSheep: return monsterRoom && this.sheepRevive() ? 835 : -115;
      case C.cherubini: return opcode === 11 && this.inDeck(C.ruby) ? 525 : 130;
      case C.chaosSoldier: return 740;
      case C.reptilianne:
        return this.canSeedColossus() && this.gy.some(x => (x.type ?? 0) & MONSTER && attack(x) <= 2000) ? 858 :
          this.canBattle && this.foeMz.some(x => attack(x) >= 1900 && !YUBEL.has(x.code)) ? 665 : -155;
      case C.proxyDragon: return desc === 96 && this.mz.some(x => !isBoss(x)) ? 200 : -160;
      case C.bagooska: return -160;
      default: return -140;
    }
  }

  private yesNo() {
    const desc = this.p.description ?? 0;
    const described = Math.floor(desc / 16);
    const code = resolvePromptCardCode(this.p) || (PRINTED.has(described) ? described : this.source);
    const c = this.p.card ? detail(this.p.card, this.cards) :
      [...this.mz, ...this.sz, ...this.hand, ...this.gy].find(c => c.code === code);
    let yes: boolean;
    if (this.p.opcode === 30 || desc === 30 || desc === 31) {
      const attacker = this.m.attacker;
      yes = Boolean(attacker && (desc === 31 ? this.direct(attacker) && this.damageAllowed() &&
        (!this.foeMz.length || !this.foeMz.some(x => this.safeBattle(attacker, x)) ||
          (attacker.code === C.amethyst ? attack(attacker) / 2 : attack(attacker)) >=
            this.s.lp[1] * (this.m.halfDamage ? 2 : 1)) :
        this.direct(attacker) && this.damageAllowed() || this.foeMz.some(x => this.safeBattle(attacker, x))));
    } else if ((desc === 97 || desc === 0 && this.p.opcode === 12) && CRYSTALS.has(code) &&
      (!c || c.controller === 0 && c.location === L.MZ)) {
      yes = this.backrowSlots > 0;
    } else if (desc === 91) {
      yes = Boolean(c && isCrystal(c) || this.m.intent?.action === 'normal' && CRYSTALS.has(this.source));
    } else if (desc === 93) {
      yes = false; // Stop after a legal material group has been formed.
    } else if (code === C.temple && effectIndex(code, desc) === 1) {
      yes = this.backrowSlots >= 2 || this.backrowSlots > 0 && !this.hasField(C.flamberge);
    } else if (code === C.advancedRuby && this.p.opcode === 13) {
      yes = this.advancedDark && this.monsterSlots > 0 && this.crystals.some(x => ADVANCED.has(x.code));
    } else if (code === C.ruins && desc < 16) {
      yes = !this.own && isBattle(this.s.phase);
    } else if (this.p.opcode === 12 || code) {
      const guard = guardGenericEffectYn(code, desc, {
        hasFoeFaceUpMonster: this.foeMz.some(face), hasFoeAnyCard: this.foes.length > 0, foeGyLength: this.foeGy.length,
      });
      const synthetic: Card = { code, controller: 0, location: L.MZ, sequence: 0, ...PRINTED.get(code) };
      yes = (guard !== false || code === C.sp && this.canSeedColossus()) && this.activation(c ?? synthetic, desc, 12) > 0;
    } else {
      return this.fail(`unrecognized yes/no description ${desc}`);
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(o => o.value === value)) return this.fail('yes/no value is missing');
    if (yes && code && desc !== 97 && desc !== 30 && desc !== 31) {
      this.m.intent = { code, description: desc, action: 'activate' };
    }
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${desc || 'optional effect'} for ${code}`, code);
  }

  private disposable(c: Card): number {
    if (!c.code) return 0;
    if (isBoss(c) && onField(c)) return -400;
    if (c.code === C.salvation) return this.liveSalvation ? 215 : 75;
    if (c.code === C.rainbowDragon && c.location === L.HAND) {
      return this.hand.filter(x => x.code === c.code).length > 1 ? 170 :
        this.hasHand(C.awakening) || this.crystalNames.size >= 6 ? -85 : 85;
    }
    if (c.code === C.flamberge && ([L.HAND, L.MZ, L.SZ] as number[]).includes(c.location)) {
      return this.gy.filter(x => this.lowFire(x)).length >= 2 ? 163 : -75;
    }
    if (c.code === C.fountain) return this.fountain && c.location === L.HAND ? 92 : -260;
    if (c.code === C.sapphire && c.location === L.HAND && !this.hasField(c.code)) return -75;
    if (c.location === L.HAND && ([C.bond, C.heart, C.goldenRule, C.awakening, C.poplar, C.snakeAsh] as number[]).includes(c.code) &&
      this.hand.filter(x => x.code === c.code).length < 2) return -55;
    if (c.code === C.crystalRainbow && c.location === L.SZ && !this.m.used.has(C.crystalRainbow)) return -140;
    if (c.code === C.ruby && c.location === L.SZ && this.rubyAvailable()) return -110;
    if (GENERIC_HANDTRAPS.has(c.code)) return 8;
    if (ADVANCED.has(c.code) && !this.advancedDark) return 90;
    if (RUNICK.has(c.code)) return c.code === C.storm ? 65 : this.fountain ? 5 : 27;
    return 65 - attack(c) / 90;
  }

  private snakeCost(c: Card) {
    if (c.code === C.temple && this.sz.some(isSpellMonster)) return -170;
    if (c.code === C.heart || c.code === C.goldenRule || c.code === C.miracle || c.code === C.conclave) return -100;
    return this.disposable(c) + (isSpellMonster(c) ? 42 : 0) -
      (c.code === C.ruby && c.location === L.SZ && (this.rubyAvailable() || this.crystals.length >= 3) ? 180 : 0);
  }

  private spellSearch(c: Card) {
    const code = c.code;
    if (code === C.fountain) return this.fountain || this.hasHand(code) ? 34 : 356;
    if (code === C.salvation) return this.liveSalvation ? 304 : 20;
    if (code === C.advancedDark) return !this.advancedDark && !this.hasHand(code) ? 285 : 22;
    if (code === C.ruins || code === C.temple) return this.hasHand(code) || this.hasField(code) ? 25 : 206;
    if (code === C.chickenGame) return this.fountain || this.hasHand(C.fountain) ? 26 : 150;
    if (code === C.heart) return this.hasHand(code) || this.hasField(code) ? 115 : 303;
    if (code === C.bond) return this.hasHand(C.sapphire) || this.hasHand(code) ? 170 : 333;
    if (code === C.goldenRule) return this.backrowSlots >= 3 && [...this.hand, ...this.gy].some(isCrystal)
      && !this.hasHand(code) ? 320 : 155;
    if (code === C.awakening) return (this.hasHand(C.rainbowDragon) || this.hasField(C.rainbowDragon)) &&
      !this.hasHand(code) ? 315 : 137;
    if (code === C.promise) return this.hasCrystal(C.ruby) && this.crystals.length >= 2 ? 345 : 112;
    if (code === C.guide) return this.crystals.length >= 2 ? 283 : 110;
    if (code === C.miracle || code === C.conclave) {
      const liveCost = this.crystalFuel.length > 0;
      const usableBackrow = this.backrowSlots >= 2 || this.backrowSlots > 0 &&
        (liveCost || !this.hand.some(x => x.code === C.goldenRule || x.code === C.bond));
      const repeat = this.hasHand(code) || this.sz.some(x => x.code === code);
      if (repeat) return 108;
      if (this.s.turn === 1 && usableBackrow && (liveCost || this.comboBody)) {
        const alreadyHaveOther = this.readyCrystalTrap && this.crystalFuel.length < 2;
        if (!alreadyHaveOther) return code === C.miracle ? 402 : this.hasHand(C.miracle) ? 341 : 368;
      }
      return (liveCost && usableBackrow ? 262 : 170) + Number(code === C.miracle) * 17;
    }
    if (code === C.tip) return !this.hasHand(C.fountain) && !this.fountain ? 310 : 200;
    if (RUNICK.has(code)) return (this.hasHand(code) ? 80 : 170) + Math.max(0, this.runickMainEffect(code)) / 12;
    if (code === C.rainbowBridge) return !this.hasHand(code) ? 260 : 122;
    if (code === C.burial) return this.liveSalvation && this.inDeck(C.salvation) ? 290 : 48;
    if (code === C.bonfire || code === C.oneForOne) return this.snakeEye ? 255 : 85;
    return CRYSTAL_ST.has(code) ? 100 : GENERIC_HANDTRAPS.has(code) ? 160 : 40;
  }

  private addMonster(c: Card) {
    if (c.code === C.sapphire) return this.hasHand(c.code) ? 201 : 345;
    if (c.code === C.crystalRainbow) return this.hasHand(c.code) ? 117 : 228;
    if (c.code === C.rainbowDragon) return this.hasHand(c.code) ? 76 : 212;
    if (c.code === C.ruby) return this.hasHand(c.code) ? 86 : this.crystals.length >= 2 && this.rubyAvailable() ? 274 : 204;
    if (c.code === C.poplar) return !this.hasHand(c.code) && !this.m.used.has(c.code) ? 350 : 145;
    if (c.code === C.snakeAsh) return this.hasHand(c.code) ? 180 : 331;
    if (c.code === C.oak) return this.gy.some(x => this.lowFire(x)) ? 285 : 195;
    if (c.code === C.flamberge) return 120;
    if (c.code === C.arionpos || c.code === C.keaf || c.code === C.archnemeses) return this.hasHand(c.code) ? 100 : 224;
    if (c.code === C.advancedSapphire || c.code === C.advancedCobalt) {
      return this.advancedDark && !this.hasHand(c.code) ? 255 : c.code === C.advancedCobalt && !this.hasHand(C.advancedDark) ? 215 : 80;
    }
    return (isCrystal(c) && !this.crystalNames.has(c.code) ? 150 : 92) + attack(c) / 100;
  }

  private placeCrystal(c: Card, selected: Card[]) {
    const code = c.code;
    const distinct = !this.crystalNames.has(code) && !selected.some(x => x.code === code);
    const duplication = Number(this.hasCrystal(code)) * 65 + Number(selected.some(x => x.code === code)) * 140;
    if (code === C.crystalRainbow && !this.m.used.has(code)) {
      return (this.inDeck(C.rainbowDragon) && this.monsterSlots > 0 ? 345 : 223) - duplication;
    }
    if (code === C.ruby) return (this.rubyAvailable() ? 320 : 245) - duplication;
    if (code === C.advancedRuby) return (this.advancedDark ? 320 : 80) - duplication;
    if (ADVANCED.has(code) && !this.advancedDark) return 60 + Number(distinct) * 30;
    if (code === C.sapphire) return (this.backrowSlots > 1 && this.rubyAvailable() ? 225 : 125) - duplication;
    return 135 + Number(distinct) * 55 + ((c.level ?? 0) === 4 ? 15 : 0) - duplication +
      (c.location === L.GY ? -7 : c.location === L.HAND ? -16 : 0);
  }

  private summonTarget(c: Card, source: number) {
    if (RUNICK_FUSIONS.has(c.code) && RUNICK.has(source)) return this.runickFusionScore(c.code);
    if (ADVANCED.has(c.code) && !this.advancedDark) return -160;
    if (source === C.crystalRainbow) {
      // Rainbow negates the Deck summon, so keep the live Pegasus/Ruby lines.
      const chidori = c.attribute === WIND && (c.level ?? 0) === 4 && this.inExtra(C.chidori) &&
        this.foes.some(x => this.nonDestruction(x, 'return') >= 65 || !face(x)) &&
        (this.hasHand(C.sapphire) || this.mz.some(x => x.attribute === WIND && (x.level ?? 0) === 4));
      return ((c.level ?? 0) === 4 ? 130 : 40) + attack(c) / 35 +
        (this.crystalNames.has(c.code) ? 0 : 48) + Number(chidori) * 145 -
        (([C.sapphire, C.ruby] as number[]).includes(c.code) ? 85 : 0);
    }
    if (c.code === C.ruby) return this.crystals.filter(x => !samePlace(x, c)).length >= 2 ? 410 : 180;
    if (c.code === C.advancedRuby) return this.advancedDark ? 371 : -110;
    if (c.code === C.sapphire || c.code === C.advancedSapphire) return this.backrowSlots > 0 || c.location === L.SZ ? 342 : 241;
    if (c.code === C.flamberge) return source === C.promethean || source === C.snakeAsh || source === C.oak ? 380 : 328;
    if (c.code === C.snakeAsh) return this.m.used.has(c.code) ? 236 : 350;
    if (c.code === C.oak) return this.gy.some(x => this.lowFire(x)) ? 349 : 237;
    if (c.code === C.poplar) return 260;
    if (c.code === C.crystalRainbow) return this.canBattle || this.mz.length === 0 ? 235 : 162;
    return 112 + ((c.level ?? 0) === 4 ? 40 : 0) + attack(c) / 35 +
      (isCrystal(c) && !this.crystalNames.has(c.code) ? 25 : 0);
  }

  private material(c: Card, src: number, selected: Card[]) {
    if (c.controller === 1) return src === C.goddess ? 500 + this.nonDestruction(c, 'send', false) : -240;
    if (src === C.doomedDragon && c.location === L.SZ) return this.snakeCost(c);
    if (src === C.overdrive) {
      if (c.code === C.rainbowDragon || c.code === C.rainbowBridgeDragon) return c.location === L.GY ? 400 : 150;
      const duplicate = selected.some(x => x.code === c.code) ||
        this.cards.some(x => x.controller === 0 && x.location === L.BANISHED && face(x) && x.code === c.code);
      return 200 + (c.location === L.GY ? 65 : 0) - (duplicate ? 120 : 0) + this.summonTarget(c, src) / 30;
    }
    if (src === C.rainbowBridgeDragon && c.code === C.rainbowDragon) return 220;
    if (src === C.zealantis && this.hasField(C.promethean) && c.code === C.promethean) return 225;
    if (([C.ragingPhoenix, C.amblowhale] as number[]).includes(src) && c.code === C.promethean) return 330;
    if (src === C.ip && (c.type ?? 0) & LINK) return -320;
    if (src === C.colossus && c.code === C.keaf) return 260;
    if (src === C.archnemeses) {
      const fromGrave = c.location === L.GY;
      const reviveBanshee = c.code === C.banshee && this.mz.some(x => x.race === 0x80 && face(x));
      const protectionFuel = c.race === THUNDER && this.hasField(C.colossus);
      return this.disposable(c) + (fromGrave ? 125 : -95) + Number(reviveBanshee) * 66 -
        Number(protectionFuel) * 100 - (selected.some(x => x.race === c.race) ? 280 : 0);
    }
    if ((src === C.ip || src === C.promethean || src === C.sp || src === C.ragingPhoenix) &&
      c.code === C.flamberge && this.gy.filter(x => this.lowFire(x)).length >= 2) return 247;
    if (this.keepCrystal(c) && src !== C.overdrive) return -210;
    if (this.keepBoard(c) && src !== C.goddess) return -280;
    const guarded = guardBossCostScore(c, src, isBoss);
    if (guarded !== undefined && this.keepBoard(c)) return guarded;
    if (src === C.sp && !selected.some(x => (x.type ?? 0) & (LINK | XYZ | 0x2040)) &&
      ((c.type ?? 0) & (LINK | XYZ | 0x2040))) return 210 + this.disposable(c) / 4;
    if (src === C.apollousa) {
      const similar = selected.some(x => x.code === c.code);
      return this.disposable(c) - Number(similar) * 150 + (this.apollousaMaterials() >= 3 && linkRating(c) >= 3 ? -70 : 0);
    }
    const boost = src === C.accesscode && (c.type ?? 0) & LINK ? (c.link ?? c.level ?? 0) * 42 : 0;
    return this.disposable(c) + boost + (c.disabled ? 55 : 0) + (RUNICK_FUSIONS.has(c.code) ? 39 : 0) -
      (selected.some(x => x.code === c.code) ? 12 : 0);
  }

  private selectScore(c: Card, src: number, selected: Card[], pool: Card[]): number {
    const mode = effectIndex(src, this.description);
    const hint = this.hint;
    const own = c.controller === 0;
    const pick = this.selectionMemory?.selectedCode;
    if (c.location & L.OVERLAY || hint === 519) {
      return (isCrystal(c) && !this.crystalNames.has(c.code) ? 115 : 0) +
        (c.code === C.flamberge ? 80 : 0) + this.disposable(c);
    }
    if (src === C.advancedCobalt && c.location !== L.DECK) return this.cobaltRecovery(c);
    if (src === C.bond) {
      if (hint === 527 || pick) return this.placeCrystal(c, selected) +
        (c.code === C.ruby && this.crystals.length >= 1 && this.rubyAvailable() && !this.hasCrystal(C.ruby) ? 38 : 0);
      if (c.code === C.sapphire && this.inDeck(C.crystalRainbow) && !this.hasCrystal(C.crystalRainbow) &&
        !this.m.used.has(C.crystalRainbow)) return this.addMonster(c) + 65;
      return this.addMonster(c);
    }
    if (src === C.goldenRule) {
      if (c.location !== L.DECK) {
        if (c.code === C.ruby && this.crystals.filter(x => x.code !== C.ruby).length >= 2) return 420;
        return this.summonTarget(c, src);
      }
      const revive = [...this.hand, ...this.gy].filter(x =>
        isCrystal(x) && !selected.some(s => s.code === x.code) && (!ADVANCED.has(x.code) || this.advancedDark));
      const quality = (r: Card) => r.code === C.ruby ? 520 : this.summonTarget(r, src);
      const continuation = Math.max(-700, ...revive.filter(x => x.code !== c.code).map(quality));
      return this.placeCrystal(c, selected) + continuation - (selected.some(x => x.code === c.code) ? 200 : 0);
    }
    if (([C.sapphire, C.advancedSapphire] as number[]).includes(src)) return this.placeCrystal(c, selected);
    if (src === C.miracle && (hint === 527 || !pool.every(onField))) return this.placeCrystal(c, selected);
    if (src === C.salvation && c.location === L.DECK) return isCrystal(c) ? this.addMonster(c) : this.spellSearch(c);
    if (src === C.burial) return c.code === C.salvation && this.liveSalvation ? 365 : c.code === C.miracle ? 225 : 85;
    if (src === C.heart && hint === 502 || src === C.miracle) {
      if (!own || !isCrystal(c)) return -300;
      if (c.location === L.MZ && this.backrowSlots > 0) {
        if (c.code === C.crystalRainbow && !this.m.used.has(C.crystalRainbow)) return 275;
        if (c.code === C.ruby && this.rubyAvailable()) return 245;
        return 145 + this.disposable(c) + (!live(c) ? 35 : 0);
      }
      return this.disposable(c) + (c.location === L.SZ ? 70 : c.location === L.HAND ? 12 : -65);
    }
    if (src === C.rainbowBridge || src === C.heart && (hint === 506 || c.location === L.DECK)) return this.spellSearch(c);
    if (src === C.heart) return own ? -350 : this.nonDestruction(c, 'return');
    if (src === C.awakening) {
      if (pool.every(x => ([C.rainbowDragon, C.rainbowBridgeDragon, C.overdrive] as number[]).includes(x.code))) return 150;
      if (c.code === C.salvation || c.code === C.rainbowBridge) return this.spellSearch(c);
      return this.summonTarget(c, src);
    }
    if (src === C.crystalRainbow) return c.code === C.rainbowDragon ? this.addMonster(c) : this.summonTarget(c, src);
    if (([C.promise, C.guide, C.ruby, C.advancedRuby, C.crossSheep] as number[]).includes(src) ||
      src === C.ruins && mode === 3 || src === C.conclave && (mode === 1 || c.location === L.DECK)) return this.summonTarget(c, src);
    if (src === C.conclave) {
      if (!own) return 320 + this.removal(c, 'return');
      if (pool.some(x => x.controller === 1)) return -500;
      if (c.code === C.sapphire) return 246;
      return this.disposable(c) + (c.location === L.SZ ? 50 : 0);
    }
    if (src === C.fountain) return RUNICK.has(c.code) ? this.spellSearch(c) : -250;
    if (src === C.geri && c.location === L.GY && own) return c.code === C.fountain ? 360 : 0;
    if (src === C.hugin) return c.location === L.DECK ? this.spellSearch(c) : this.disposable(c);
    if (RUNICK.has(src)) {
      if (c.location === L.EXTRA) return this.runickFusionScore(c.code);
      if (src === C.tip) return this.spellSearch(c);
      if (src === C.freezing) return own ? -250 : publicNegationTargetValue(c, this.context) +
        (this.matchingEnemyTarget(c) ? 400 : 0) +
        (c.code === DETONATOR && live(c) && (c.overlays?.length ?? 1) > 0 ? 30 : 0);
      if (src === C.slumber) {
        if (own) return (isBoss(c) ? 105 : 35) + attack(c) / 100 +
          (this.pendingEnemy?.targets?.some(t => samePlace(t, c)) ? 210 : 0);
        return !this.own && isBattle(this.s.phase) && ((c.position ?? 0) & P.ATTACK) ?
          150 + attack(c) / 30 : -100;
      }
      return own || YUBEL.has(c.code) ? -300 : this.removal(c) +
        (src === C.destruction && KEY_BACKROW.has(c.code) && face(c) ? 95 : 0) +
        (src === C.flashing && this.interruptibleBody(c, 'destroy') >= 55 ? 60 : 0);
    }
    if (([C.snakeAsh, C.oak, C.oneForOne, C.bonfire, C.poplar, C.temple, C.banshee, C.flamberge, C.promethean] as number[]).includes(src)) {
      if (src === C.promethean && own && c.location === L.MZ) return this.snakeCost(c);
      if (([C.snakeAsh, C.oak] as number[]).includes(src) && own && onField(c)) return this.snakeCost(c);
      if (src === C.oneForOne && c.location === L.HAND && hint !== 509) return this.disposable(c);
      if (src === C.bonfire) {
        if (c.code === C.snakeAsh && !this.m.normalCommitted && !this.hasHand(c.code) && !this.hasField(c.code) &&
          !this.m.used.has(c.code) && this.inDeck(C.poplar)) return 420;
        return this.addMonster(c);
      }
      if (src === C.snakeAsh && (mode === 0 || hint === 506)) return this.addMonster(c);
      if (src === C.banshee && c.location === L.DECK) {
        if (c.code === C.arionpos && this.runickDeck) return 460;
        if (c.code === C.poplar && !this.hasHand(c.code) && !this.m.used.has(c.code) &&
          (this.hasField(C.snakeAsh) || this.hasHand(C.snakeAsh) || this.m.used.has(C.snakeAsh))) return 410;
        return this.addMonster(c);
      }
      if (src === C.poplar && c.code === C.temple) return this.spellSearch(c);
      if (src === C.temple && hint === 527 || src === C.poplar && c.location === L.GY) {
        return (c.code === C.flamberge ? 450 : c.code === C.poplar ? 215 : 155) +
          (this.sz.some(x => x.code === c.code && face(x)) ? -100 : 0);
      }
      if (src === C.flamberge && mode !== 1 && (mode === 0 || hint === 551 && c.location !== L.SZ)) {
        if (!own && c.location === L.MZ) return 330 + this.nonDestruction(c, 'return');
        if (own && c.location === L.GY && isCrystal(c)) return this.placeCrystal(c, selected) + 48;
        return own ? -350 : this.removal(c, 'banish');
      }
      if (!own && c.location === L.MZ) return this.removal(c);
      if (c.location === L.GY && src === C.oak && c.code === C.poplar) return 415;
      return this.summonTarget(c, src);
    }
    if (src === C.doomedDragon) return own ? -440 : this.nonDestruction(c, 'return');
    if (src === C.goddess && c.location === L.EXTRA) return this.special(c);
    if (src === C.ip && c.location === L.EXTRA) {
      if (c.code === C.goddess && this.foeMz.some(f => this.nonDestruction(f, 'send', false) >= 125)) return 830;
      if (c.code === C.sp) return this.foes.some(x => this.nonDestruction(x, 'banish') >= 55) ? 745 : 420;
      if (c.code === C.unicorn && this.hand.length) return this.foes.some(x => this.nonDestruction(x, 'return') >= 55) ? 652 : 330;
      if (c.code === C.apollousa && this.apollousaMaterials() >= 3) return 704;
      return this.special(c);
    }
    if (src === C.sp) return this.spBanishValue(c, mode === 1);
    if (src === C.accesscode) {
      if (own && (mode === 0 || !pool.some(x => x.controller === 1) && hint !== 503)) return linkRating(c) * 110;
      return own ? this.disposable(c) + (c.location === L.GY ? 120 : 0) : this.removal(c, 'destroy', false);
    }
    if (src === C.rainbowBridgeDragon && own && c.location === L.GY) return attack(c) / 10 -
      (this.crystalNames.size === 7 && !this.mz.some(x => x.code === C.overdrive) ? 50 : 0);
    if (src === C.prosperity && c.location === L.EXTRA) {
      if (this.cards.some(x => x.controller === 0 && x.location === L.EXTRA && x.code === c.code && x.sequence !== c.sequence) &&
        !selected.some(x => x.code === c.code)) return 260;
      const expensive: number[] = [C.overdrive, C.rainbowBridgeDragon, C.apollousa, C.accesscode, C.bagooska, C.colossus, C.sp];
      return expensive.some(id => id === c.code) ? -140 : 150 - this.special(c) / 12;
    }
    if (src === C.dugares && own && c.location === L.MZ) {
      const canAttack = Boolean((c.position ?? P.ATTACK) & P.ATTACK) && !this.m.attacked.has(address(c));
      const planned = this.m.dugaresBoostTarget !== undefined && address(c) === this.m.dugaresBoostTarget;
      return (canAttack ? attack(c) : -500 + attack(c) / 10) +
        (planned ? 6000 : this.lethal(c, attack(c)) ? 5000 : 0);
    }
    if (src === C.dugares && c.location === L.GY) return this.summonTarget(c, src);
    if (src === C.gryphon && c.location === L.GY && own) return this.spellSearch(c);
    if (src === C.reptilianne && hint === 503) {
      return (2000 - attack(c)) / 12 + (c.location === L.GY ? 220 : 0) +
        (this.canSeedColossus() && SEED_BANISH.has(c.code) ? 75 : 0) - (this.keepBoard(c) && onField(c) ? 400 : 0);
    }
    if (src === C.reptilianne) return own ? (c.code === C.reptilianne ? 90 : 45) - attack(c) / 20 : 190 + attack(c) / 12;
    if (src === C.ragingPhoenix && own && c.location === L.GY) return attack(c);
    if (src === C.amblowhale && c.location === L.GY) return (c.link ?? c.level ?? 0) * 50 + attack(c) / 100;
    if (src === C.diamondDire && own) return pool.some(x => x.controller === 1) ? -350 :
      isCrystal(c) && this.backrowSlots > 0 ? 200 + this.disposable(c) / 2 : c.code === C.diamondDire ? 160 : this.disposable(c);
    if (src === C.cherubini && c.location === L.DECK) return c.code === C.ruby ? 270 : this.addMonster(c);
    if (src === C.imperm || src === C.veiler || src === C.pitknight) {
      return own ? -250 : publicNegationTargetValue(c, this.context) +
        (this.pendingEnemy?.card === c.code && this.pendingEnemy.sequence === c.sequence ? 400 : 0);
    }
    if (src === C.arionpos || src === C.keaf) {
      if (c.location === L.BANISHED) {
        const reusable = c.code === C.crystalRainbow && !this.inDeck(c.code) ? 168 :
          c.code === C.sapphire && !this.inDeck(c.code) ? 152 : c.location === L.BANISHED && RUNICK_FUSIONS.has(c.code) ? 130 : 75;
        return reusable + (isCrystal(c) && this.hasField(C.overdrive) ? -220 : 0) +
          (c.code === C.banshee && this.mz.some(x => x.race === 0x80) ? -33 : 0);
      }
      if (src === C.arionpos && c.location === L.DECK) {
        const threeRaces = new Set(this.gy.filter(x => x.race).map(x => x.race)).size >= 3;
        if (c.code === C.archnemeses) return !this.hasHand(c.code) && (threeRaces || this.bestRaceValue(true) >= 64) ? 370 : 180;
        if (c.code === C.keaf) return this.inExtra(C.colossus) && (this.banishedMonsters.length || this.canSeedBanish ||
          this.hasCrystal(C.crystalRainbow)) ? 360 : 235;
      }
      return this.addMonster(c);
    }
    if (src === C.sleipnir || src === C.chaosSoldier) return own ? -250 : this.nonDestruction(c, 'banish');
    if (!own) return ([C.unicorn, C.chidori, C.typhon] as number[]).includes(src) ?
      this.nonDestruction(c, 'return', src !== C.typhon) : this.removal(c);
    if (hint === 501 || hint === 504 || hint === 500 || c.location === L.HAND) return this.disposable(c);
    if (hint === 509 || c.location === L.EXTRA || c.location === L.BANISHED && src === C.overdrive) return this.summonTarget(c, src);
    if (hint === 527 && isCrystal(c)) return this.placeCrystal(c, selected);
    if (hint === 506 || c.location === L.DECK) return (c.type ?? 0) & MONSTER ? this.addMonster(c) : this.spellSearch(c);
    if (hint === 507) return this.disposable(c);
    if (src === C.emerald || src === C.advancedEmerald) return attack(c) * -0.04 + (c.defense ?? 0) / 60;
    return this.disposable(c);
  }

  private selection() {
    const { opcode, min = 1, max = min, finishable, cancelable } = this.p;
    const validBounds = opcode === 20
      ? integer(min, 1, 255) && integer(max, 1, 255)
      : integer(min, 0, 255) && integer(max, min, 255);
    if (!validBounds || !this.p.cards) return this.fail('malformed card selection');
    const pool = this.p.cards.map(c => detail(c, this.cards));
    const selected = (this.p.selected ?? []).map(c => detail(c, this.cards));
    const src = this.source;
    if (opcode === 15 && src === C.sp && cancelable && this.hint === 575 && pool.length && pool.every(onField)) {
      const field = Math.max(...pool.map(c => this.spBanishValue(c, false)));
      const grave = Math.max(0, ...[...this.gy, ...this.foeGy].map(c => this.spBanishValue(c, false)));
      // This callback's cancel opens the wider native pool, including the graves.
      if (grave > Math.max(35, field)) return this.emit({ cancel: true }, 'Use the wider S:P target pool for the graveyard');
    }
    const attackTarget = opcode === 15 && this.m.attacker && (this.hint === 549 || this.hint === 0) &&
      isBattleAttackTargetPrompt(this.own, isBattle(this.s.phase), this.chains.length, min, max, pool);
    if (attackTarget && this.m.attacker) {
      const best = rank(pool, c => this.attackTarget(this.m.attacker!, c))[0];
      if (best.score <= -500 && cancelable) return this.emit({ cancel: true }, 'Decline unsafe attack target');
      return this.emit({ indices: [best.index] }, 'Choose battle target', best.item.code);
    }
    const cost = [500, 503, 504, 511, 512, 513, 533].includes(this.hint);
    const summon = this.m.intent?.action === 'special' ||
      this.m.intent?.action === 'activate' && src === C.ip && (this.hint === 533 || opcode === 26);
    const material = [511, 512, 513, 533].includes(this.hint) ||
      (src !== C.overdrive || this.hint !== 509) && (summon || cost || opcode === 20) &&
      isMaterialSelectionPrompt(opcode, src, pool, EFFECT_TOGGLES, FUSION_COSTS);
    const materialGoal = src === C.ip ? this.selectionMemory?.selectedCode || src : src;
    const score = (c: Card, group: Card[]) => material ? this.material(c, materialGoal, group) : this.selectScore(c, src, group, pool);
    if (opcode === 26) {
      const canFinish = Boolean(finishable);
      const paired = (src === C.sp || src === C.conclave || src === C.promethean) &&
        pool.some(c => c.controller === 1) && selected.some(c => c.controller === 1) && selected.some(c => c.controller === 0);
      const best = rank(pool, c => score(c, selected))[0];
      const widen = src === C.fountain || src === C.overdrive && this.hint === 509 ||
        materialGoal === C.apollousa && selected.length < this.apollousaMaterials() ||
        src === C.saryuja && selected.length < 4;
      if (canFinish && (paired && shouldStopPairedUnselect(selected, pool, isBoss) ||
        !widen || !best || best.score <= 0 || selected.length >= max)) {
        return this.emit({ cancel: true }, `Finish legal selection (${selected.length} selected)`);
      }
      if (!best || selected.length >= max) return this.fail('no legal next selection');
      return this.emit({ indices: [best.index] }, `Select ${best.item.code} for ${src}`, best.item.code);
    }
    if (opcode === 20) {
      const grouped = this.bestGroup(pool, min, max, c => c.tribute ?? 1, c => score(c, selected));
      return this.emit({ indices: grouped }, 'Select required tributes');
    }
    if (pool.length < min) return this.fail('too few native candidates');
    const indices: number[] = [];
    const maximize = src === C.fountain || src === C.overdrive && !material && this.hint === 509 ||
      (src === C.ruby || src === C.advancedRuby || src === C.zealantis) && !material;
    const limit = Math.min(pool.length, max, 63);
    if (min > limit) return this.fail('card count exceeds the native buffer');
    while (indices.length < limit && (indices.length < min || maximize)) {
      const group = [...selected, ...indices.map(i => pool[i])];
      const best = rank(pool, c => score(c, group)).find(x => !indices.includes(x.index));
      if (!best || (indices.length >= min && best.score <= 0)) break;
      indices.push(best.index);
    }
    if (this.selectionMemory && indices.length === 1) {
      this.selectionMemory.selectedCode = pool[indices[0]].code;
    }
    return this.emit({ indices }, `Select ${indices.map(i => pool[i].code).join(', ')} for ${src}`);
  }

  private bestGroup(pool: Card[], min: number, max: number, weight: (c: Card) => number, score: (c: Card) => number) {
    const cap = Math.min(max, pool.length, 63);
    let groups = new Map<string, { indices: number[]; sum: number; score: number }>([
      ['0:0', { indices: [], sum: 0, score: 0 }],
    ]);
    for (const [i, c] of pool.entries()) {
      const w = Math.max(1, weight(c));
      const s = score(c);
      const next = new Map(groups);
      for (const group of groups.values()) {
        if (group.indices.length >= cap) continue;
        const count = group.indices.length + 1;
        const sum = Math.min(min, group.sum + w);
        const value = group.score + s;
        const key = `${count}:${sum}`;
        if (value > (next.get(key)?.score ?? -Infinity)) {
          next.set(key, { indices: [...group.indices, i], sum, score: value });
        }
      }
      groups = next;
    }
    const legal = [...groups.values()].filter(g => g.indices.length >= 1 && g.indices.length <= cap && g.sum >= min);
    const best = rank(legal, g => g.score - g.indices.length * 200)[0];
    if (!best) return this.fail('no legal tribute group');
    return best.item.indices;
  }

  private sum() {
    const { cards, mandatory = [], target, min = 0, max = 0, mode = 0 } = this.p;
    if (!cards || !integer(target, 1) || !integer(min, 0, 63) || !integer(max, 0, 255) || !integer(mode, 0, 1)) {
      return this.fail('malformed native sum');
    }
    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [i, item] of [...mandatory, ...cards].entries()) {
      const c = detail(item, this.cards);
      const fixed = i < mandatory.length;
      const parameter = c.parameter ?? c.level;
      if (!fixed && parameter === 0) continue;
      if (!integer(parameter, 1, 0xffffffff)) return this.fail('missing material contribution');
      const a = parameter & 0x80000000 ? parameter & 0x7fffffff : parameter & 0xffff;
      const b = parameter & 0x80000000 ? a : (parameter >>> 16) || a;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const group of groups.values()) {
        if (!fixed && group.indices.length >= Math.min(63 - mandatory.length, mode ? cards.length : max || cards.length)) continue;
        for (const amount of !mode && a !== b ? [a, b] : [Math.max(a, b)]) {
          const total = group.total + amount;
          const floor = group.floor + Math.min(a, b);
          const least = Math.min(group.least, a, b);
          if (!mode && total > target || mode && floor - least >= target) continue;
          const indices = fixed ? group.indices : [...group.indices, i - mandatory.length];
          const score = group.score + (fixed ? 0 : this.material(c, this.source, []) - 90);
          const key = mode ? `${indices.length}:${total}:${floor}:${least}` : `${indices.length}:${total}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, total, floor, least, score });
        }
      }
      groups = next;
    }
    const legal = [...groups.values()].filter(g =>
      mode ? g.total >= target : g.total === target && g.indices.length >= min);
    const best = rank(legal, g => g.score)[0];
    if (!best) return this.fail(`no legal sum for ${target}`);
    return this.emit({ indices: best.item.indices }, `Select material sum ${target}`);
  }

  private option() {
    const src = this.source || Math.floor(choiceDescription(this.choices[0]) / 16);
    if (this.m.intent?.action === 'normal') {
      const extra = this.choices.find(c => choiceDescription(c) === C.heart * 16);
      if (extra) return this.selectChoice(extra, 'Use Heart of the Crystal Beast extra Normal Summon');
    }
    const opt = (o: Choice) => choiceDescription(o);
    const modes = (order: number[]) => order.map(i => src * 16 + i);
    let order: number[];
    if (RUNICK.has(src)) {
      const normal = this.runickMainEffect(src);
      const fusion = this.taxed(Math.max(-150, ...[...RUNICK_FUSIONS].filter(id => this.inExtra(id)).map(id => this.runickFusionScore(id))), L.EXTRA);
      order = modes(fusion > normal ? [1, 0] : [0, 1]);
    } else {
      switch (src) {
        case C.awakening:
          order = this.choices.some(o => opt(o) === 1190 || opt(o) === 1191) ?
            this.selectionMemory?.selectedCode === C.salvation && this.liveSalvation ? [1191, 1190] : [1190, 1191] :
            modes(this.monsterSlots > 0 && (this.crystals.length >= 2 || !this.liveSalvation || !this.inDeck(C.salvation)) ?
              [2, 1, 0] : [2, 0, 1]);
          break;
        case C.dugares:
          order = modes(rank([0, 1, 2], i => this.dugaresMode(i)).map(x => x.item));
          break;
        case C.talents:
          order = modes(this.foeMz.some(c => face(c) && (attack(c) >= 2500 || this.removal(c, 'send', false) >= 100)) ?
            [1, 0, 2] : this.m.drawLocked ? [2, 1, 0] : [0, 2, 1]);
          break;
        case C.prosperity: {
          const protectedExtra: number[] = [C.rainbowBridgeDragon, C.overdrive, C.apollousa, C.accesscode];
          const expendable = this.deck.extra.filter(id => !protectedExtra.includes(id)).length;
          order = modes(!this.hasHand(C.sapphire) && !this.hasHand(C.bond) && expendable >= 6 ? [1, 0] : [0, 1]);
          break;
        }
        case C.banshee: order = [1190, 1191]; break;
        case C.oak: order = [1152, 1190]; break;
        case C.advancedCobalt: order = modes([2, 3]); break;
        case C.chaosSoldier:
          order = modes(this.foes.some(c => this.nonDestruction(c, 'banish') > 0) ? [3, 1, 2] : [1, 2, 3]);
          break;
        case 0: order = [100, 101]; break;
        default: order = []; break;
      }
    }
    if (!order.length && this.choices.length > 0 && this.choices.every(c => opt(c) === 80 || opt(c) === 81)) {
      order = this.canBattle && this.s.cards.some(c => c.controller === 0 && c.location === 4 && face(c) && ((c.position ?? 0) & 1)) ? [80, 81] : [81, 80];
    }
    const choice = order.map(desc => this.choices.find(c => opt(c) === desc)).find(c => c !== undefined)
      ?? (this.choices.length === 1 ? this.choices[0] : undefined);
    if (!choice) return this.fail(`unrecognized effect options ${this.choices.map(opt).join(', ')}`);
    if (this.selectionMemory && effectIndex(src, opt(choice)) >= 0) this.selectionMemory.optionDescription = opt(choice);
    if (src === C.dugares && effectIndex(src, opt(choice)) === 2) {
      const target = this.dugaresTarget();
      this.m.dugaresBoostTarget = target ? address(target) : undefined;
    }
    return this.selectChoice(choice, `Choose option ${opt(choice)} for ${src}`);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source;
    const c = detail(this.p.card ?? { code, controller: 0, location: L.MZ, sequence: 0 }, this.cards);
    let prefer = publicBattlePosition(c, this.cards, this.canBattle, !this.foeMz.length);
    if (code === C.hugin || code === C.geri || code === C.bagooska &&
      (!this.canBattle || this.foeMz.length > 0 && !this.foeMz.some(f => this.safeBattle(c, f)))) prefer = P.DEFENSE;
    if (BOSSES.has(code) && code !== C.bagooska) prefer = P.ATTACK;
    const opponentReturn = this.source === C.zealantis && (this.p.card?.controller === 1 ||
      this.cards.some(x => x.code === code && x.location === L.BANISHED && x.controller === 1) &&
      !this.cards.some(x => x.code === code && x.location === L.BANISHED && x.controller === 0));
    if (opponentReturn) {
      const faceDown = this.choices.find(o => o.value === 8);
      if (faceDown) return this.emit({ value: faceDown.value }, 'Return opposing monster face-down with Zealantis', code);
      prefer = P.DEFENSE;
    }
    const order = prefer === P.DEFENSE ? [4, 1, 8, 2] : [1, 4, 8, 2];
    const choice = order.map(value => this.choices.find(o => o.value === value)).find(o => o !== undefined);
    if (!choice) return this.fail('missing position choice');
    return this.emit({ value: choice.value }, `Choose position for ${code}`, code);
  }

  private places() {
    const { places, count = 1 } = this.p;
    if (!places || !places.every(validPlace) || !integer(count, 0, places.length) || places.length < 1) {
      return this.fail('malformed place selection');
    }
    const source = this.source;
    const sheep = this.mz.find(c => c.code === C.crossSheep && face(c) && live(c));
    const sheepZones = sheep ? this.sheepZones(sheep.sequence) : [];
    const extraZone = Boolean((PRINTED.get(source)?.type ?? 0) & LINK) || RUNICK.has(source);
    const ordered = rank(places, place => {
      const middle = -Math.abs(2 - place.sequence);
      const opposing = 4 - place.sequence;
      if (this.p.opcode === 24) return (place.controller === 1 ? 100 : 0) + (place.location === L.MZ ? 20 : 0) + middle;
      if (place.location === L.MZ) {
        const fusion = RUNICK.has(source) || ((PRINTED.get(source)?.type ?? 0) & 0x40) !== 0;
        const linked = place.controller !== 0 ? 0 : fusion && sheepZones.includes(place.sequence) ? 100 :
          source === C.crossSheep ? 20 * this.sheepZones(place.sequence).filter(z => !this.mz.some(c => c.sequence === z)).length : 0;
        return linked + (extraZone === (place.sequence >= 5) ? 35 : 0) + middle;
      }
      if (place.location === L.SZ) {
        const imperm = place.controller === 0 && place.sequence < 5 && this.m.impermColumns.has(place.sequence);
        const set = this.foes.some(c => c.location === L.SZ && c.sequence === opposing && !face(c));
        const mirror = this.foeMz.some(c => c.sequence === opposing && face(c) && live(c));
        return (source === C.imperm ? Number(mirror) * 40 + Number(set) * 12 + middle :
          Number(!set) * 40 - middle) - (imperm ? 200 : 0);
      }
      return middle;
    });
    return this.emit({ indices: ordered.slice(0, Math.max(1, count)).map(x => x.index) }, 'Choose native zones');
  }

  private sort() {
    const { cards } = this.p;
    if (!cards?.length || cards.length > 64) return this.fail('invalid card order');
    const first = new Set<number>([C.sapphire, C.advancedSapphire, C.ruby, C.flamberge, C.hugin]);
    const sorted = rank(cards, c => this.p.opcode === 21 ? Number(first.has(c.code)) :
      c.location === L.DECK ? this.spellSearch(c) : 0);
    return this.emit({ indices: sorted.map(x => x.index) }, 'Order all native candidates');
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards?.length || cards.length > 32 || !integer(count) || !cards.every(c => integer(c.available, 0, 65535))) {
      return this.fail('malformed counter allocation');
    }
    let left = count;
    const counts = cards.map(c => {
      const n = Math.min(left, c.available!);
      left -= n;
      return n;
    });
    if (left) return this.fail('insufficient counters');
    return this.emit({ counts }, 'Allocate requested counters');
  }

  private declarationValue(value: number, characteristic: 'race' | 'attribute') {
    const enemyField = this.foeMz.filter(c => face(c) && c[characteristic] === value);
    const enemyGrave = this.foeGy.filter(c => c[characteristic] === value && ((c.type ?? MONSTER) & MONSTER) &&
      !GENERIC_HANDTRAPS.has(c.code));
    const knownEngine = new Map(enemyGrave.map(c => [c.code,
      17 + (this.removal(c, 'banish') >= 55 ? 12 : 0) + (YUBEL.has(c.code) || c.code === DETONATOR || c.code === DUODRIVE ? 13 : 0)]));
    const expected = [...knownEngine.values()].sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0);
    const removalValue = enemyField.reduce((sum, c) => sum + Math.max(0, this.removal(c, 'destroy', false)) +
      (live(c) && (c.code === DETONATOR || YUBEL.has(c.code)) ? 36 : 13), 0);
    const ownBoard = this.mz.filter(c => face(c) && c[characteristic] === value && c.code !== C.archnemeses)
      .reduce((sum, c) => sum + (this.keepBoard(c) ? 140 : this.keepCrystal(c) ? 88 : 44 + attack(c) / 100), 0);
    const ownFollowup = this.hand.filter(c => c[characteristic] === value &&
      (c.code === C.keaf && this.inExtra(C.colossus) || c.code === C.arionpos && !this.m.used.has(c.code)))
      .reduce((sum, c) => sum + (c.code === C.keaf ? 100 : 52), 0);
    const fusionLock = characteristic === 'race' && this.fountain && !this.mz.some(c => c.sequence >= 5) &&
      [...RUNICK_FUSIONS].some(code => PRINTED.get(code)?.race === value && this.inExtra(code)) ? 23 : 0;
    return removalValue + expected - ownBoard - ownFollowup - fusionLock;
  }

  private bestRaceValue(includingArchnemeses = false) {
    const available = [...this.mz, ...this.foeMz].filter(face).map(c => c.race ?? 0);
    if (includingArchnemeses) available.push(DRAGON);
    return Math.max(0, ...available.filter(Boolean).map(race => this.declarationValue(race, 'race')));
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) return this.fail('invalid prompt owner or native RETRY');
    if (!Array.isArray(this.choices) || this.choices.some(c => !c || typeof c.label !== 'string' || !integer(c.value, -1, 0xffffffff) ||
      c.card != null && !validCard(c.card))) return this.fail('malformed native choices');
    if ([this.p.cards, this.p.selected, this.p.mandatory, this.p.announceCards].some(cards => cards &&
      (!Array.isArray(cards) || !cards.every(validCard))) || this.p.card && !validCard(this.p.card)) {
      return this.fail('malformed card candidate');
    }
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.commands();
      case 12: case 13: case 30: return this.yesNo();
      case 14: return this.choices.length ? this.option() : this.fail('missing option choices');
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const choice = this.choices.find(c => c.value === 2);
        if (!choice) return this.fail('invalid rock-paper-scissors choices');
        return this.selectChoice(choice, 'Choose scissors');
      }
      case 140: case 141: {
        const count = this.p.count ?? 1;
        if (!integer(count, 1, this.choices.length)) return this.fail('invalid declaration count');
        const ordered = rank(this.choices, c => this.declarationValue(c.value, this.p.opcode === 140 ? 'race' : 'attribute'));
        return this.emit({ indices: ordered.slice(0, count).map(x => x.index) }, 'Declare offered race or attribute');
      }
      case 142: {
        const card = rank(this.p.announceCards ?? [], c =>
          (this.foeMz.some(x => x.code === c.code) ? 100 : 0) + this.addMonster(c))[0]?.item;
        if (!card?.code) return this.fail('missing legal card declaration catalog');
        return this.emit({ value: card.code }, 'Declare a legal card', card.code);
      }
      case 143:
        if (!this.choices.length) return this.fail('missing number choices');
        return this.selectChoice(this.choices[0], 'Declare an offered number');
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class CrystalBeastPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: CrystalBeastDeck;
  private observation = new Observation();
  private session?: string;
  private decisions = 0;
  private readonly trace: { turn: number; opcode: number; code?: number; reason: string }[] = [];

  constructor(deck: CrystalBeastDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7ffffffe)))) {
      throw new Error('CrystalBeastPilot: expected physical Main, Extra and optional Side Deck passcodes');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(lp => integer(lp))) {
      throw new Error('CrystalBeastPilot: invalid visible native state');
    }
    if (state.session !== this.session) {
      this.session = state.session;
      this.observation = new Observation();
      this.decisions = 0;
      this.trace.length = 0;
    }
    const view = artworkView(state);
    this.observation.observe(view, history);
    if (!view.prompt) return null;
    const result = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt, this.observation, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: view.prompt.opcode, code: result.code, reason: result.reason });
    if (this.trace.length > 32) this.trace.shift();
    return result;
  }

  status() {
    return {
      program: 'crystalbeast' as const,
      turn: this.observation.turn,
      decisions: this.decisions,
      flags: {
        battleSkipFrom: this.observation.battleSkipFrom || null,
        salvationUsed: this.observation.oncePerDuel.has(C.salvation),
      },
      terminals: this.deck.extra.filter((code, i, all) => BOSSES.has(code) && all.indexOf(code) === i),
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
