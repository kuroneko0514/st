import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain } from './SharedBreakerPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicFieldFollowupValue, publicFieldRemovalValue,
  publicGraveRemovalValue, publicRemovalInterruptionValue, publicSynchroMaterialRemovalValue,
  publicXyzMaterialRemovalValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicDefenseMonsterEffectLock, publicEffectSpecialSummons, publicEffectThreatensFieldTarget, publicFieldEffectAlreadyNegated,
  publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, sharedCounterRegistry,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { controlTrapScore, DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

// Main and Extra Deck identities from CARDS_MANIFEST.md, plus sideboards and supported optional cards.
export const PHANTASM_CARDS = {
  unexpected: 911883, // 粗人预料
  wave: 1197847, // 幻煌龙的螺旋波
  clara: 1482001, // 副语术士克拉拉与洛希卡
  pacifis: 2819435, // 幻煌之都 帕西菲斯
  phoenix: 2857636, // 梦幻崩影·凤凰
  statue: 3129635, // 诅咒之像
  blackShine: 4148264, // G战队 黑亮
  tornado: 6983839, // 龙卷龙
  aggregator: 9940036, // 分体论聚合员
  imperm: 10045474, // 无限泡影
  raigeki: 12580477, // 雷击
  shellDragon: 18108166, // 幻壳龙
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  trident: 18969888, // 灿幻超龙 三超戟龙军王
  seaStealth: 19089195, // 潜海奇袭
  flawlessFist: 21834870, // 天威无双之拳
  avramax: 21887175, // 双穹之骑士 阿斯特拉姆
  vishuda: 23431858, // 天威龙-大同蟠龙
  gravityController: 23656668, // 重力控制者
  shamanFist: 23935886, // 天威之龙拳圣
  shthana: 24557335, // 天威龙-真知蟠龙
  pikaia: 24903843, // 伯吉斯异兽·皮卡虫
  drill: 29095457, // 原石的穿光
  cupsyLink: 30581601, // 味美喵★点心抓取猫
  cupsySynchro: 31603289, // 奶油蛋糕杯猫★味美喵奖品
  borreload: 31833038, // 装弹枪管龙
  spiderGuardian: 31897444, // 冥宫的番人
  ghostrick: 32224143, // 鬼计女夜魔
  monk: 32519092, // 天威之拳僧
  battle: 34302287, // 幻煌龙的战涡
  olenoides: 35035481, // 伯吉斯异兽·拟油栉虫
  spiderShark: 37279508, // No.37 希望织龙 蜘蛛鲨
  sahasrara: 38030232, // 天威龙-自觉蟠龙
  unicorn: 38342335, // 梦幻崩影·独角兽
  needleCeiling: 38411870, // 吊顶
  dinomischus: 38761908, // 伯吉斯异兽·高足杯虫
  triangle: 39719977, // 三角攻势
  impulse: 40366667, // 灵王的波动
  judgment: 41420027, // 神之宣告
  alexandrite: 43096270, // 紫翠玉龙
  heatWave: 45141013, // 大热波
  exciton: 46772449, // 励辉士 入魔蝇王
  thrust: 48308134, // 幻煌龙的螺旋突
  ark: 48739166, // No.101 寂静荣誉方舟骑士
  gagagigo: 49003308, // 魔蜥义豪
  extravagance: 49238328, // 强欲而金满之壶
  tripleBurst: 49725936, // 三发点射龙
  crossSheep: 50277355, // 交织绵羊
  geonator: 52119435, // 转晶之矿物协调者
  torrential: 53582587, // 激流葬
  mannequin: 54191698, // No.29 招财猫人偶
  blackMist: 55727845, // No.96 黑雾
  lode: 56506740, // 原石的皇脉
  spiral: 56649609, // 幻煌龙 螺旋
  songs: 58053438, // 列王诗篇
  demise: 59750328, // 削命的宝札
  power: 61397885, // 幻煌龙的浸涡
  marella: 64765016, // 伯吉斯异兽·马尔三叶形虫
  missus: 65170459, // 孩星老爷
  dugares: 66011101, // No.60 刻不知之杜加雷斯
  cookySynchro: 67098897, // 曲奇饼猫★味美喵奖品
  warwolf: 69247929, // 基因狼人
  blackRose: 73580471, // 黑蔷薇龙
  terraforming: 73628505, // 星球改造
  lostWind: 74003290, // 迷途风
  gryphon: 74852097, // 幻之狮鹫
  grip: 75702749, // 幻煌龙的螺旋绞
  shaman: 78917791, // 天威之龙仙女
  anemone: 79130389, // 海晶少女 奶嘴海葵
  fortress: 79229522, // 嵌合要塞龙
  charity: 79571449, // 天使的施舍
  megalosmasher: 81823360, // 巨噬者X
  bident: 82570174, // 灿幻升龙 双叉戟龙军王
  castel: 82633039, // 鸟铳士 卡斯泰尔
  skillDrain: 82732705, // 技能抽取
  reborn: 83764718, // 死者苏生
  rebornAlt: 83764719, // 死者苏生
  prosperity: 84211599, // 金满而谦虚之壶
  catShark: 84224627, // 猫鲨
  borrelsword: 85289965, // 刺刀枪管龙
  metaverse: 89208725, // 虚拟世界
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  roar: 92501449, // 原石的鸣狞
  typhon: 93039339, // 灾厄之星 提·丰
  lollipoSynchro: 93192592, // 棒棒糖猫★味美喵奖品
  direWolf: 95169481, // 恐牙狼 钻石恐狼
  nahata: 97036149, // 天威龙-仁爱蟠龙
  purge: 97045737, // 圣王的粉碎
  adhara: 98159737, // 天威龙-纯真蟠龙
  canadia: 98414735, // 伯吉斯异兽·加拿大虫
  duality: 98645731, // 强欲而谦虚之壶
  linkSpider: 98978921, // 连接蜘蛛
  cosmic: 8267140, // 宇宙旋风
  nibiru: 27204311, // 原始生命态 尼比鲁
  tactics: 35269904, // 三战之号
  darkRuler: 54693926, // 冥王结界波
  featherStorm: 87639778, // 鹰身女妖的羽毛吹雪
  pankratops: 82385847, // 恐龙摔跤手·潘克拉辛角龙
  droll: 94145021, // 小丑与锁鸟
  evenly: 15693423, // 颉颃胜负
  token: 2819436, // 幻煌龙衍生物
  beryl: 63198739, // 原石龙 变种绿柱石龙
  rivalry: 90846359, // 群雄割据
  tcboo: 24207889, // 千查万别
} as const;

const C = PHANTASM_CARDS;
type Printed = readonly [type: number, level: number, attribute: number, race: number, atk: number, def: number];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.unexpected]: [0x2, 0, 0, 0, 0, 0],
  [C.wave]: [0x40002, 0, 0, 0, 0, 0],
  [C.clara]: [0x4000021, 1, 1, 2, 0, 128],
  [C.pacifis]: [0x80002, 0, 0, 0, 0, 0],
  [C.phoenix]: [0x4000021, 2, 4, 8, 1900, 160],
  [C.statue]: [0x20004, 0, 0, 0, 0, 0],
  [C.blackShine]: [0x11, 4, 1, 2048, 2000, 0],
  [C.tornado]: [0x800021, 4, 8, 8388608, 2100, 2000],
  [C.aggregator]: [0x800021, 9, 32, 16777216, 2600, 3000],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.raigeki]: [0x2, 0, 0, 0, 0, 0],
  [C.shellDragon]: [0x11, 4, 32, 8388608, 2000, 0],
  [C.duster]: [0x2, 0, 0, 0, 0, 0],
  [C.trident]: [0x2021, 10, 4, 8192, 3000, 3000],
  [C.seaStealth]: [0x20004, 0, 0, 0, 0, 0],
  [C.flawlessFist]: [0x100004, 0, 0, 0, 0, 0],
  [C.avramax]: [0x4000021, 4, 16, 16777216, 3000, 45],
  [C.vishuda]: [0x21, 7, 32, 8388608, 1500, 2500],
  [C.gravityController]: [0x4000021, 1, 32, 1048576, 1000, 1],
  [C.shamanFist]: [0x4000021, 3, 16, 8388608, 2600, 7],
  [C.shthana]: [0x21, 4, 2, 8388608, 400, 2000],
  [C.pikaia]: [0x4, 0, 0, 0, 0, 0],
  [C.drill]: [0x10002, 0, 0, 0, 0, 0],
  [C.cupsyLink]: [0x4000021, 1, 16, 16384, 600, 2],
  [C.cupsySynchro]: [0x3021, 2, 16, 16384, 0, 2200],
  [C.borreload]: [0x4000021, 4, 32, 8192, 3000, 45],
  [C.spiderGuardian]: [0x4000021, 2, 1, 1, 1400, 5],
  [C.ghostrick]: [0x800021, 2, 32, 2, 1400, 1200],
  [C.monk]: [0x4000001, 1, 1, 8388608, 1000, 2],
  [C.battle]: [0x4, 0, 0, 0, 0, 0],
  [C.olenoides]: [0x4, 0, 0, 0, 0, 0],
  [C.spiderShark]: [0x800021, 4, 2, 262144, 2600, 2100],
  [C.sahasrara]: [0x4000021, 4, 16, 8388608, 3000, 390],
  [C.unicorn]: [0x4000021, 3, 32, 8, 2200, 42],
  [C.needleCeiling]: [0x4, 0, 0, 0, 0, 0],
  [C.dinomischus]: [0x4, 0, 0, 0, 0, 0],
  [C.triangle]: [0x2, 0, 0, 0, 0, 0],
  [C.impulse]: [0x4, 0, 0, 0, 0, 0],
  [C.judgment]: [0x100004, 0, 0, 0, 0, 0],
  [C.alexandrite]: [0x11, 4, 16, 8192, 2000, 100],
  [C.heatWave]: [0x2, 0, 0, 0, 0, 0],
  [C.exciton]: [0x800021, 4, 16, 8, 1900, 0],
  [C.thrust]: [0x40002, 0, 0, 0, 0, 0],
  [C.ark]: [0x800021, 4, 2, 64, 2100, 1000],
  [C.gagagigo]: [0x11, 4, 2, 524288, 1850, 1000],
  [C.extravagance]: [0x2, 0, 0, 0, 0, 0],
  [C.tripleBurst]: [0x4000021, 3, 32, 8192, 2400, 138],
  [C.crossSheep]: [0x4000021, 2, 1, 16384, 700, 5],
  [C.geonator]: [0x4000021, 2, 1, 256, 1200, 257],
  [C.torrential]: [0x4, 0, 0, 0, 0, 0],
  [C.mannequin]: [0x800021, 2, 16, 16384, 2000, 900],
  [C.blackMist]: [0x800021, 2, 32, 8, 100, 1000],
  [C.lode]: [0x20002, 0, 0, 0, 0, 0],
  [C.spiral]: [0x11, 8, 2, 8388608, 2900, 2900],
  [C.songs]: [0x4, 0, 0, 0, 0, 0],
  [C.demise]: [0x2, 0, 0, 0, 0, 0],
  [C.power]: [0x4, 0, 0, 0, 0, 0],
  [C.marella]: [0x4, 0, 0, 0, 0, 0],
  [C.missus]: [0x4000021, 2, 2, 64, 1400, 5],
  [C.dugares]: [0x800021, 4, 4, 8, 1200, 1200],
  [C.cookySynchro]: [0x3021, 2, 16, 16384, 1600, 0],
  [C.warwolf]: [0x11, 4, 1, 32768, 2000, 100],
  [C.blackRose]: [0x2021, 7, 4, 8192, 2400, 1800],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.lostWind]: [0x4, 0, 0, 0, 0, 0],
  [C.gryphon]: [0x11, 4, 8, 512, 2000, 0],
  [C.grip]: [0x40002, 0, 0, 0, 0, 0],
  [C.shaman]: [0x4000021, 2, 4, 8388608, 1600, 5],
  [C.anemone]: [0x4000021, 2, 2, 16777216, 2000, 10],
  [C.fortress]: [0x61, 8, 32, 32, 0, 0],
  [C.charity]: [0x2, 0, 0, 0, 0, 0],
  [C.megalosmasher]: [0x11, 4, 2, 65536, 2000, 0],
  [C.bident]: [0x3021, 7, 4, 8192, 2600, 2000],
  [C.castel]: [0x800021, 4, 8, 512, 2000, 1500],
  [C.skillDrain]: [0x20004, 0, 0, 0, 0, 0],
  [C.reborn]: [0x2, 0, 0, 0, 0, 0],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.catShark]: [0x800021, 2, 2, 16384, 500, 500],
  [C.borrelsword]: [0x4000021, 4, 32, 8192, 3000, 139],
  [C.metaverse]: [0x4, 0, 0, 0, 0, 0],
  [C.bagooska]: [0x800021, 4, 1, 8, 2100, 2000],
  [C.roar]: [0x10002, 0, 0, 0, 0, 0],
  [C.typhon]: [0x800021, 12, 32, 8, 2900, 2900],
  [C.lollipoSynchro]: [0x3021, 2, 16, 16384, 1200, 1200],
  [C.direWolf]: [0x800021, 4, 1, 16384, 2000, 1200],
  [C.nahata]: [0x21, 4, 8, 8388608, 800, 1000],
  [C.purge]: [0x4, 0, 0, 0, 0, 0],
  [C.adhara]: [0x1021, 1, 1, 8388608, 0, 0],
  [C.canadia]: [0x4, 0, 0, 0, 0, 0],
  [C.duality]: [0x2, 0, 0, 0, 0, 0],
  [C.linkSpider]: [0x4000021, 1, 1, 16777216, 1000, 2],
  [C.cosmic]: [0x10002, 0, 0, 0, 0, 0],
  [C.nibiru]: [0x21, 11, 16, 256, 3000, 600],
  [C.tactics]: [0x2, 0, 0, 0, 0, 0],
  [C.darkRuler]: [0x2, 0, 0, 0, 0, 0],
  [C.featherStorm]: [0x4, 0, 0, 0, 0, 0],
  [C.pankratops]: [0x21, 7, 1, 65536, 2600, 0],
  [C.droll]: [0x21, 1, 8, 2, 0, 0],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.token]: [0x4011, 8, 2, 8388608, 2000, 2000],
  [C.beryl]: [0x21, 4, 1, 8192, 1600, 0],
  [C.rivalry]: [0x20004, 0, 0, 0, 0, 0],
  [C.tcboo]: [0x20004, 0, 0, 0, 0, 0],
};

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { FACE_UP, ATTACK, DEFENSE } = SHARED_POS;
const MONSTER = 1, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, TOKEN = 0x4000;
const XYZ = 0x800000, LINK = 0x4000000;
const WATER = 2, WYRM = 0x800000, AQUA = 0x40, ROCK = 0x1000, DARK = 0x20;
const STANDBY = 0x02, MP1 = 0x04, MP2 = 0x100, END = 0x200;
const BLOCK = -1000;
const UMI = 22702055;
const DUSTER = artworkCode(C.duster), REBORN = artworkCode(C.reborn);
const PURGE_LOCK = DARK | WATER | 4;
const IMPULSE_LOCK = 0x10 | 1 | 8;
const BATTLE_REPLAY = 30;
const NATIVE_TRIGGER_CONFIRM = 221;
const NIGHTMARE_PAIN = 65261141;
const CHAOS_MAX = 55410871;
const LADY_LABRYNTH = 81497285;
const MAXX_C = 23434538;
const COMPULSORY_EVACUATION = 94192409;
const STRONG_OPPONENT_EFFECTS: Readonly<Partial<Record<number, readonly number[]>>> = {
  // Ritual summons and the searches used to assemble them.
  46052429: [100],
  95492061: [88],
  53303460: [82, 88],
  80701178: [82, 88],
  31036355: [100],
};
// Local priorities for the effects that decide these matchups. A material
// attachment or a small recycle is worth less than the same card's payoff.
const MATCHUP_EFFECTS: Readonly<Partial<Record<number, readonly number[]>>> = {
  44362883: [115],    // 烙印融合
  5380979: [104, 55], // 拉比林斯迷宫欢迎
  92714517: [112],    // 拉比林斯迷宫欢迎欢迎大欢迎
  7511613: [35, 106], // 雷火沸动油电双动机
  34909328: [40, 100], // 雷火沸动死旋爆震机
  65261141: [108, 108], // 噩梦之苦痛
  93729896: [111, 106], // 噩梦之玉座
  70368879: [30],       // 成金哥布林
};
const MATCHUP_SUMMON_EFFECTS = new Set([44362883, 5380979, 92714517]);
const YUBEL_MONSTERS = new Set([78371393, 4779091, 31764700, 47172959, 80453041, 90829280]);
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, equip: 518, detach: 519, tribute: 531, link: 533, attack: 549, operate: 574, fieldFirst: 575,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const PALEO = codes(C.canadia, C.olenoides, C.dinomischus, C.marella, C.pikaia);
const EQUIPS = codes(C.grip, C.wave, C.thrust);
const TENYI = codes(C.vishuda, C.shthana, C.nahata, C.adhara);
const PRIMITE = codes(C.lode, C.drill, C.roar, C.beryl);
const FIELD_SETUP = codes(C.pacifis, C.terraforming, C.metaverse, C.seaStealth);
const MAIN_PREPARATION = codes(...EQUIPS, ...FIELD_SETUP, ...TENYI, C.unexpected, C.lode, C.roar,
  C.duality, C.extravagance, C.prosperity, C.battle, C.power, C.catShark, C.duster, DUSTER, C.raigeki, REBORN,
  C.canadia, C.dinomischus, C.olenoides);
const PRE_BATTLE_SETS = codes(C.battle, C.power, C.metaverse, C.seaStealth, C.purge, C.impulse, C.songs,
  C.imperm, C.judgment, C.flawlessFist);
const SUMMON_LOCK_SPELLS = codes(C.duality, C.demise);
const BOSSES = codes(C.spiral, C.avramax, C.sahasrara, C.typhon, C.borrelsword, C.spiderShark, C.bagooska);
const MATERIAL_HINTS = codes(H.release, H.tribute, H.fusion, H.synchro, H.xyz, H.link);
const NON_MATERIAL = codes(C.roar, C.battle, C.power, C.catShark);
const FIELD_REMOVAL = codes(C.battle, C.olenoides, C.dinomischus, C.drill, C.tornado, C.cosmic,
  C.castel, C.ghostrick, C.unicorn);
const BACKROW_REMOVAL = codes(C.olenoides, C.tornado, C.cosmic);
const FIELD_NEGATION = codes(C.power, C.imperm, C.lostWind, C.drill);
const LINK_NEGATION = codes(C.purge, C.impulse, C.songs, C.flawlessFist, C.judgment);
const NO_FUSION_EFFECTS = new Set<number>();
const NATIVE_OPCODES = codes(1, 2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65, 70, 71, 72,
  73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111, 112, 113, 114, 120,
  130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  40: 2, 50: 17, 54: 9, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1,
  70: 17, 71: 2, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 93: 9, 95: 5, 110: 9,
};
const names = new Map<number, string>(Object.entries(C)
  .filter(([, code]) => code === artworkCode(code)).map(([name, code]) => [code, name]));
const nameOf = (code: number) => names.has(code) ? `${names.get(code)} (${code})` : String(code);
const effectIndex = (code: number, desc: number) => desc >>> 4 === code && code !== 0 ? desc & 15 : -1;
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool
  .map((item, index) => ({ item, index, score: evaluate(item) }))
  .sort((a, b) => b.score - a.score || a.index - b.index);

export type PhantasmDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  attribute?: number; race?: number; status?: number; overlays?: number[]; alias?: number; setcode?: number | string;
  direct?: boolean; forced?: boolean; description?: number; tribute?: number; parameter?: number; available?: number;
  originalLevel?: number; effectImmune?: boolean;
  equipped?: boolean; equipTarget?: PublicTarget; equippedTo?: PublicTarget;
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
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  initial: boolean; fromHand: boolean; negated?: boolean; activationNegated?: boolean;
  resolved?: boolean; targets: PublicTarget[];
};
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc: number };
type Source = { code: number; desc: number; opponent?: boolean };

const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[4] ?? 0);
const level = (c: Card) => c.level || PRINTED[c.code]?.[1] || 0;
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const attribute = (c: Card) => c.attribute || PRINTED[c.code]?.[2] || 0;
const race = (c: Card) => c.race || PRINTED[c.code]?.[3] || 0;
const normal = (c: Card) => !!(type(c) & NORMAL);
const nonEffect = (c: Card) => face(c) && !!(type(c) & MONSTER) && !(type(c) & EFFECT);
const monsterEffect = (c: Card) => !!(type(c) & EFFECT) || c.code === C.statue && c.location === MZ;
const isBoss = (c: GuardrailCard) => BOSSES.has(c.code);
const isUmi = (c: Card) => c.code === C.pacifis || c.code === UMI || c.alias === UMI;
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? 0;

function printed(c: Card): Card {
  const data = PRINTED[c.code] ?? (c.code === DUSTER ? PRINTED[C.duster] : c.code === REBORN ? PRINTED[C.reborn] : undefined);
  const paleo = c.location === MZ && PALEO.has(c.code);
  const statue = c.location === MZ && c.code === C.statue;
  return {
    ...c, type: paleo ? MONSTER | NORMAL : statue ? MONSTER | EFFECT | TRAP : c.type || data?.[0],
    level: c.level || (paleo ? 2 : statue ? 4 : data?.[1]),
    attribute: c.attribute || (paleo ? WATER : statue ? DARK : data?.[2]),
    race: c.race || (paleo ? AQUA : statue ? ROCK : data?.[3]),
    attack: c.attack ?? c.baseAttack ?? (paleo ? 1200 : statue ? 1800 : data?.[4]),
    defense: c.defense ?? (paleo ? 0 : statue ? 1000 : data?.[5]),
    status: (c.status ?? 0) | Number(!!c.disabled),
  };
}
const candidate = (code: number, location: number, sequence = 0): Card =>
  printed({ code, location, sequence, controller: 0 });
const usedKey = (c: PublicEffect) => `${c.card}:${c.effect}:${c.location}`;

class Memory {
  turn = -1;
  cursor = 0;
  hint = 0;
  solving = 0;
  chains: Chain[] = [];
  intent?: Intent;
  lastAttacker?: Card;
  lastSelection?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  pendingSummon?: Card;
  specialSlots = new Set<string>();
  equips = new Map<string, PublicTarget>();
  attacked = new Set<string>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  pacifisLock = false;
  effectSummoned = false;
  specialSummoned = false;
  noSpecial = false;
  lodeLock = false;
  drawLocked = false;
  ownDrawTax = false;
  readonly taxes: number[] = [];
  readonly impermColumns = new Set<number>();
  opponentDrawLocked = false;

  taxFor(origin: number, special = true) {
    if (this.opponentDrawLocked) return 0;
    return this.taxes.filter(code => special && code === MAXX_C ||
      code === DRAW_HAND_TRAPS.purulia && origin === HAND ||
      special && code === DRAW_HAND_TRAPS.fuwalos && (origin === DECK || origin === EXTRA) ||
      special && code === DRAW_HAND_TRAPS.nyalus && (origin === GY || origin === BANISHED)).length;
  }
  damageScale = 1;
  effectAttributes = 0;
  songsUntil = -1;
  decisions = 0;
  trace: Trace[] = [];
  private attackPhase = -1;
  private priorPacifisActivation = false;
  private priorNoSpecial = false;
  private buildingChain = 0;

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('PhantasmPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const firstTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (this.turn !== firstTurn) this.resetTurn(firstTurn);
    if (state.phase !== this.attackPhase && !(state.phase >= 8 && state.phase <= 0x80))
      this.battle = undefined;
    this.attackPhase = state.phase;
    if (batch.length) this.hint = 0;
    for (const msg of batch) {
      if (!msg || typeof msg.raw !== 'string' || !/^(?:[\da-f]{2})+$/i.test(msg.raw) ||
        Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode || !NATIVE_OPCODES.has(msg.opcode) || msg.opcode === 1)
        throw new Error(`PhantasmPilot: invalid native message opcode ${msg?.opcode}`);
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, byte => Number.parseInt(byte, 16));
      const length = NATIVE_LENGTH[msg.opcode];
      if ((length && bytes.length !== length) ||
        (msg.opcode === 2 && bytes.length !== 1 && bytes.length !== 7) ||
        (msg.opcode === 83 && bytes.length !== 2 + bytes[1] * 4))
        throw new Error(`PhantasmPilot: malformed native message opcode ${msg.opcode}`);
      const view = new DataView(bytes.buffer);
      const address = (offset: number): PublicTarget => {
        if (bytes[offset] > 1) throw new Error(`PhantasmPilot: invalid controller in native message ${msg.opcode}`);
        return { controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] };
      };
      if (msg.opcode === 2 && bytes.length === 7) {
        const payload = view.getUint32(3, true);
        if (bytes[1] === 3 && bytes[2] === 0) this.hint = payload;
        if (bytes[1] === 11 && this.solving) {
          const link = this.chainAt(this.solving);
          if (!link.negated && link.code === C.imperm) {
            const viewer = bytes[2];
            for (let i = 0; i < 5; i++) {
              if (payload & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
              if (payload & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
            }
          }
        }
      }
      if (msg.opcode === 83) {
        // GPS4 reports activation targets between CHAINING and CHAINED, and
        // targets chosen during resolution between CHAIN_SOLVING and CHAIN_SOLVED.
        const index = this.buildingChain || this.solving;
        if (index) {
          const targets = this.chainAt(index).targets;
          for (let offset = 2; offset < bytes.length; offset += 4) targets.push(address(offset));
        }
      }
      if (msg.opcode === 71) this.buildingChain = 0;
      if (msg.opcode === 50 && bytes[6] === MZ) {
        const previous = slot(address(5));
        this.specialSlots.delete(previous);
        for (const [equip, target] of this.equips) if (slot(target) === previous) this.equips.delete(equip);
      }
      if (msg.opcode === 50 && bytes[6] === SZ) this.equips.delete(slot(address(5)));
      if (msg.opcode === 93) this.equips.set(slot(address(1)), address(5));
      if (msg.opcode === 95) this.equips.delete(slot(address(1)));
      if ([60, 62, 64].includes(msg.opcode)) {
        const code = artworkCode(view.getUint32(1, true) & 0x7fffffff);
        this.pendingSummon = printed({ ...address(5), code, position: bytes[8] });
        if (msg.opcode === 62 && this.pendingSummon.location === MZ)
          this.specialSlots.add(slot(this.pendingSummon));
      }
      if ([61, 63, 65].includes(msg.opcode)) {
        if (msg.opcode !== 65 && this.pendingSummon?.controller === 0) {
          this.specialSummoned ||= msg.opcode === 63;
          const summon = this.pendingSummon;
          const known = state.cards.find(c => c.controller === 0 && c.code === summon.code && slot(c) === slot(summon));
          const body = printed(known ?? summon);
          this.effectSummoned ||= monsterEffect(body);
        }
        this.pendingSummon = undefined;
        if (this.intent?.kind === 'summon') this.intent = undefined;
      }
      if (msg.opcode === 110) {
        const attacker = address(1);
        this.battle = { attacker, defender: bytes[6] ? address(5) : undefined };
        this.attacked.add(slot(attacker));
      }
      if ([113, 114].includes(msg.opcode)) this.battle = undefined;
      // The shared parser expects one extra byte beyond the GPS4 special-summon payload.
      const native = msg.opcode === 62 ? { ...msg, raw: msg.raw + '00' } : msg;
      for (const event of parseNativeMessages([native])) this.observeEvent(event, bytes);
    }
    this.cursor = history.length;
  }

  private resetTurn(turn: number) {
    this.turn = turn;
    this.hint = this.solving = this.buildingChain = 0;
    this.chains = [];
    this.intent = this.lastAttacker = this.lastSelection = this.pendingSummon = this.battle = undefined;
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.pacifisLock = this.effectSummoned = this.specialSummoned = false;
    this.priorPacifisActivation = this.priorNoSpecial = false;
    this.noSpecial = this.lodeLock = this.drawLocked = this.ownDrawTax = false;
    this.taxes.length = 0;
    this.impermColumns.clear();
    this.opponentDrawLocked = false;
    this.damageScale = 1;
  }

  private observeEvent(event: ParsedNativeEvent, bytes: Uint8Array) {
    switch (event.kind) {
      case 'new_turn': this.resetTurn(this.turn + 1); break;
      case 'chain_end':
        this.priorPacifisActivation = this.pacifisLock;
        this.priorNoSpecial = this.noSpecial;
        this.chains = [];
        this.solving = this.buildingChain = 0;
        this.lastSelection = undefined;
        if (this.intent?.kind === 'activate') this.intent = undefined;
        break;
      case 'chaining': {
        if (event.controller > 1 || event.chainIndex !== this.chains.length + 1)
          throw new Error('PhantasmPilot: invalid native chain address');
        const intent = event.controller === 0 && this.intent?.kind === 'activate' &&
          this.intent.card.code === event.code ? this.intent : undefined;
        const fromHand = event.location === HAND || intent?.card.location === HAND || bytes[6] === HAND;
        const initial = intent ? intent.card.location === HAND || intent.card.location === SZ && !face(intent.card) :
          effectIndex(event.code, event.desc) < 0;
        const chain: Chain = { ...event, initial, fromHand, targets: [] };
        this.chains.push(chain);
        this.buildingChain = chain.chainIndex;
        (event.controller === 0 ? this.used : this.enemyUsed).add(usedKey(this.publicEffect(chain)));
        if (this.pacifisEffect(chain)) this.pacifisLock = true;
        if (this.summonLockSpell(chain)) this.noSpecial = true;
        break;
      }
      case 'chain_solving':
        this.chainAt(event.chainIndex);
        this.buildingChain = 0;
        this.solving = event.chainIndex;
        break;
      case 'chain_negated': {
        const chain = this.chainAt(event.chainIndex);
        chain.negated = true;
        if (bytes[0] === 75) {
          chain.activationNegated = true;
          if (this.pacifisEffect(chain))
            this.pacifisLock = this.priorPacifisActivation || this.chains.some(c => this.pacifisEffect(c) && !c.activationNegated);
          if (this.summonLockSpell(chain))
            this.noSpecial = this.priorNoSpecial || this.chains.some(c => this.summonLockSpell(c) && !c.activationNegated);
        }
        break;
      }
      case 'chain_solved': {
        const chain = this.chainAt(event.chainIndex || this.solving);
        if (!chain.negated && !chain.resolved) this.resolve(chain);
        chain.resolved = true;
        this.solving = 0;
        break;
      }
    }
  }

  private chainAt(index: number) {
    const chain = this.chains[index - 1];
    if (!chain || chain.chainIndex !== index) throw new Error(`PhantasmPilot: invalid native chain link ${index}`);
    return chain;
  }

  private pacifisEffect(c: Chain) {
    return c.controller === 0 && c.code === C.pacifis && effectIndex(c.code, c.desc) >= 0;
  }

  private summonLockSpell(c: Chain) {
    return c.controller === 0 && SUMMON_LOCK_SPELLS.has(c.code);
  }

  publicEffect(c: Chain): PublicEffect {
    return {
      card: c.code, owner: c.controller, sequence: c.sequence, location: c.location,
      description: c.desc, effect: Math.max(0, effectIndex(c.code, c.desc)), key: String(c.chainIndex), targets: c.targets,
    };
  }

  private resolve(c: Chain) {
    if (c.code === DRAW_HAND_TRAPS.droll) this.opponentDrawLocked = this.drawLocked = true;
    if (isDrawTax(c.code)) {
      if (c.controller === 1) this.taxes.push(c.code);
      else this.ownDrawTax = true;
    }
    if (c.controller !== 0) return;
    if (c.fromHand && c.code === C.purge) this.effectAttributes |= PURGE_LOCK;
    if (c.fromHand && c.code === C.impulse) this.effectAttributes |= IMPULSE_LOCK;
    if (c.fromHand && c.code === C.songs) this.songsUntil = this.turn + 1;
    if (c.code === C.lode && !c.initial) this.lodeLock = true;
    if (SUMMON_LOCK_SPELLS.has(c.code)) this.noSpecial = true;
    if (c.code === C.extravagance || c.code === C.prosperity) this.drawLocked = true;
    if (c.code === C.prosperity) this.damageScale *= 0.5;
    if (c.code === C.demise || c.code === C.darkRuler || c.code === C.exciton) this.damageScale = 0;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly deck: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGrave: Card[];
  private readonly enemies: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly battlePhase: boolean;
  private readonly normalBoard: boolean;
  private readonly nonEffectBoard: boolean;
  private readonly umi: boolean;
  private readonly pacifis: boolean;
  private readonly room: boolean;
  private readonly backroom: number;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Memory, deck: PhantasmDeck) {
    this.cards = state.cards.map(printed);
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.grave = zone(GY);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGrave = zone(GY, 1);
    this.enemies = [...this.foes, ...this.foeBackrow];
    this.deck = this.remaining(zone(DECK), deck.main, DECK);
    this.extra = this.remaining(zone(EXTRA), deck.extra, EXTRA);
    this.ownTurn = state.turnPlayer === 0;
    this.battlePhase = state.phase >= 8 && state.phase <= 0x80;
    this.normalBoard = this.board.length > 0 && this.board.every(c => face(c) && normal(c));
    this.nonEffectBoard = this.board.some(nonEffect);
    this.umi = [...this.backrow, ...this.foeBackrow].some(c => face(c) && isUmi(c));
    this.pacifis = this.live(C.pacifis);
    this.room = this.board.filter(c => c.sequence < 5).length < 5;
    this.backroom = 5 - this.backrow.filter(c => c.sequence < 5).length;
    const chains = m.chains.filter(c => !c.resolved && !c.negated).map(c => {
      const current = this.cards.find(card => card.code === c.code && slot(card) === slot({
        controller: c.controller, sequence: c.sequence, location: c.location,
      }));
      const previous = m.chains[c.chainIndex - 2];
      const counterTarget = c.controller === 0 && c.location !== GY && LINK_NEGATION.has(c.code) &&
        previous?.controller === 1 ? String(previous.chainIndex) : undefined;
      return { ...m.publicEffect(c), disabled: !!current && disabled(current), counterTarget };
    });
    this.frame = { cards: this.cards, chains, used: m.used, enemyUsed: m.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(known: Card[], list: readonly number[], location: number) {
    const count = this.state.counts?.[0]?.[String(location)];
    if (count === 0 || known.length && (count === undefined || count === known.length)) return known;
    const spent = new Map<number, number>();
    for (const c of this.cards) {
      if (c.controller !== 0 || c.location === DECK || c.location === EXTRA) continue;
      spent.set(c.code, (spent.get(c.code) ?? 0) + 1);
      for (const code of c.overlays ?? []) spent.set(code, (spent.get(code) ?? 0) + 1);
    }
    return list.filter(code => {
      const n = spent.get(code) ?? 0;
      spent.set(code, n - 1);
      return n <= 0;
    }).map((code, index) => candidate(code, location, index));
  }

  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private live(code: number) { return this.backrow.some(c => c.code === code && face(c) && !disabled(c)); }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private stocked(code: number) { return [...this.hand, ...this.backrow].some(c => c.code === code); }
  private available(code: number) { return this.deck.some(c => c.code === code); }
  private spiralReady() { return this.room && !this.m.noSpecial && [...this.deck, ...this.hand, ...this.grave].some(c => c.code === C.spiral); }
  private deckNormals() { return this.deck.filter(normal); }
  private engineAccess() {
    return this.backrow.some(c => face(c) && c.code === C.pacifis) || this.held(C.pacifis) ||
      this.available(C.pacifis) && (this.held(C.terraforming) || this.stocked(C.metaverse)) ||
      [...this.hand, ...this.grave].some(c => c.code === C.pacifis) && this.stocked(C.seaStealth);
  }
  private hasSpiralInteraction() {
    return [C.battle, C.power].some(code => this.stocked(code) || this.pacifis && this.available(code));
  }
  private ownChainPending(codes: ReadonlySet<number>) {
    return this.m.chains.some(c => c.controller === 0 && !c.resolved && codes.has(c.code));
  }
  private canOpenPacifisNow() {
    return this.held(C.pacifis) || this.held(C.terraforming) && this.available(C.pacifis) ||
      this.ownChainPending(FIELD_SETUP) ||
      !!this.p.choices?.some(o => o.label === L.activate && o.card &&
        (o.card.code === C.metaverse && this.available(C.pacifis) || o.card.code === C.seaStealth &&
          [...this.hand, ...this.grave].some(isUmi)));
  }
  private canSummonNormalMonster(maxTax = Infinity) {
    return this.m.taxFor(HAND, false) < maxTax && (this.p.choices?.some(o => o.label === L.normal && o.card &&
      normal(this.detail(o.card)) && this.normalSummon(this.detail(o.card)) > 0) ?? false);
  }
  private lodeNormals() {
    return [...this.deck, ...this.hand, ...this.grave].filter(c => normal(c) && !(type(c) & TOKEN));
  }
  private lodeWindow(c: Card) {
    if (c.location === HAND || !face(c)) return this.live(C.lode) ? BLOCK :
      this.available(C.drill) || this.available(C.roar) ? 300 : 188;
    if (!this.room || this.m.noSpecial || !this.lodeNormals().length ||
      this.state.phase === MP1 && !this.pacifis && this.canOpenPacifisNow()) return BLOCK;
    const minTax = Math.min(...this.lodeNormals().map(x => this.m.taxFor(x.location)));
    if (minTax > 0) {
      const normalSummon = this.canSummonNormalMonster(minTax);
      if (normalSummon || this.board.length && (!this.pacifis || this.normalBoard)) return BLOCK;
    }
    return this.state.phase === MP1 || this.state.phase === MP2 && !this.hasLethal() ||
      this.board.filter(normal).length < 2 ? 286 : BLOCK;
  }
  private roarSummonWindow() {
    if (this.state.lp[0] <= 2700 || !this.room || this.board.length > 0 || this.m.noSpecial ||
      !this.deckNormals().length || this.frame.chains.some(e => e.owner === 0 && e.card === C.roar)) return BLOCK;
    if (!this.ownTurn)
      return this.state.phase > STANDBY && this.recentThreat() >= (this.pacifis ? 1600 : 1800) ? 257 : BLOCK;
    // An empty-chain fast-effect window can precede MP1's first idle prompt.
    // Use Roar after the field has finished activating and Pot had its window.
    if (this.p.opcode !== 11 || this.state.phase !== MP1 || this.m.chains.length ||
      !this.pacifis && this.canOpenPacifisNow() || this.live(C.lode)) return BLOCK;
    const lodeInHand = this.held(C.lode) && this.lodeNormals().length > 0;
    const deckTax = this.m.taxFor(DECK);
    const normalSummon = this.canSummonNormalMonster();
    const cheaperNormal = deckTax > 0 && this.canSummonNormalMonster(deckTax);
    if (normalSummon && lodeInHand || cheaperNormal || lodeInHand && deckTax > 0) return BLOCK;
    return this.pacifis ? 321 : 257;
  }
  private canUse(c: Card) {
    return !monsterEffect(c) || !(attribute(c) & this.m.effectAttributes) &&
      !(this.state.turn <= this.m.songsUntil && (c.location === HAND || c.location === GY || c.location === BANISHED)) &&
      !(this.m.lodeLock && c.location === MZ && this.m.specialSlots.has(slot(c)));
  }
  private canEffectSummon() { return !this.m.noSpecial && !this.m.pacifisLock; }
  private topEnemy(): PublicEffect | undefined {
    const top = this.frame.chains.at(-1);
    return top?.owner === 1 && !top.disabled && !publicFieldEffectAlreadyNegated(top, this.cards) ? top : undefined;
  }
  private targetOf(e: PublicEffect, c: Card) {
    return e.card === c.code && e.owner === c.controller && e.sequence === c.sequence && e.location === c.location;
  }
  private threatens(e: PublicEffect, c: PublicTarget) {
    return e.targets?.some(t => slot(t) === slot(c)) ?? false;
  }
  private threatensBackrow(e: PublicEffect) {
    return publicEffectClearsBackrow(e) || this.backrow.some(c => face(c) && this.threatens(e, c));
  }
  private priority(e: PublicEffect) {
    const matchup = e.card === 92714517 && e.location === GY ? 80 : MATCHUP_EFFECTS[e.card]?.[e.effect];
    const base = matchup ?? Math.max(assessPublicEffect(e, this.frame).priority, STRONG_OPPONENT_EFFECTS[e.card]?.[e.effect] ?? 0);
    if (this.threatensBackrow(e) || publicEffectClearsBoard(e) ||
      this.board.some(c => (normal(c) || isBoss(c)) && this.threatens(e, c))) return Math.max(100, base);
    return base;
  }
  private interrupts(e: PublicEffect, response?: number) {
    // These traps already have a native search or field-monster window.
    // Keep the registry's fallback of 60 eligible even in the Draw Phase.
    const minimum = response === C.purge || response === C.imperm || response === C.songs
      ? 60 : this.state.phase <= STANDBY ? 90 : 75;
    return this.priority(e) >= minimum;
  }
  private targetable(c: Card) {
    return !(c.location === MZ && face(c) && c.code === CHAOS_MAX && !disabled(c)) &&
      publicMonsterTargetable(c, this.frame);
  }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (targeted && !this.targetable(c)) return 0;
    if (mode === 'destroy' && c.location === MZ && face(c) && !disabled(c) &&
      (c.code === CHAOS_MAX || c.code === LADY_LABRYNTH && !this.targetable(c))) return 0;
    const context = { mode, targeted, cards: this.cards, chains: this.frame.chains };
    if (c.location === GY) return publicGraveRemovalValue(c, context);
    return publicFieldRemovalValue(c, this.m.enemyUsed, context);
  }
  private bestRemoval(mode: RemovalMode = 'destroy', pool = this.enemies, targeted = true) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private negate(c: Card) {
    if (!face(c) || disabled(c) || !this.targetable(c) || !(type(c) & EFFECT)) return BLOCK;
    const pending = this.pendingFieldEffect(c);
    if (pending) return 100 + this.priority(pending);
    return Math.max(publicNegationTargetValue(c, this.frame), publicFieldFollowupValue(c, this.m.enemyUsed));
  }
  private pendingFieldEffect(c: Card) {
    if (!this.targetable(c)) return undefined;
    const i = this.frame.chains.findLastIndex(e => this.targetOf(e, c) && !e.disabled &&
      !publicProtocolProtection(e, this.frame) && !publicFieldEffectAlreadyNegated(e, this.cards));
    if (i < 0 || this.frame.chains.slice(i + 1).some(e => e.owner === 0 && !e.disabled &&
      (e.counterTarget === this.frame.chains[i].key || FIELD_NEGATION.has(e.card) && this.threatens(e, c)))) return undefined;
    return this.frame.chains[i];
  }
  private drillTarget(c: Card) {
    if (c.controller !== 1 || !face(c) || disabled(c) || !this.targetable(c) ||
      c.location === MZ && !monsterEffect(c) && !PALEO.has(c.code)) return BLOCK;
    const removal = this.removal(c, 'banish');
    const pending = this.pendingFieldEffect(c);
    // Drill negates related links. The shared removal value of a resolving
    // Normal Spell/Trap alone is zero because it would leave the field anyway.
    return pending && this.interrupts(pending) ? 80 + this.priority(pending) + Math.max(0, removal) / 2 : removal;
  }
  private removalTarget(c: Card, mode: RemovalMode) {
    return this.removal(c, mode) + publicRemovalInterruptionValue(c, {
      mode, cards: this.cards, chains: this.frame.chains, targeted: true,
    });
  }

  private retain(c: Card) {
    const code = c.code;
    const copies = this.hand.filter(x => x.code === code).length;
    if (code === C.pacifis) return this.pacifis || copies > 1 ? 55 : 220;
    if (code === C.token) return this.pacifis ? 40 : 75;
    if (code === C.spiral) return c.location === HAND ? 20 : 135;
    if (code === C.lode) return this.live(code) || copies > 1 ? 40 : 145;
    if (code === C.drill) return 125;
    if (code === C.battle || code === C.power) return copies > 1 ? 55 : 115;
    if (code === C.terraforming || code === C.metaverse) return this.pacifis ? 20 : 135;
    if (PALEO.has(code)) return c.location === HAND ? 15 : 45;
    if (c.location === HAND && normal(c)) return this.hand.filter(normal).length > 1 ? 42 : 90;
    if (isBoss(c)) return 130;
    return field(c) ? 45 + attack(c) / 75 : 55 + Number(!!(type(c) & TRAP)) * 20;
  }

  private recentThreat() {
    const total = this.foes.filter(c => face(c) && ((c.position ?? 0) & ATTACK)).reduce((n, c) => n + attack(c), 0);
    return this.ownTurn ? 0 : this.board.length ? Math.max(...this.foes.map(attack), 0) : total;
  }

  private neededRemoval(c: Card) {
    const phase = this.state.phase;
    if (c.location === MZ) {
      if (this.ownTurn && phase === MP1 && this.board.some(a => face(a) && attack(a) > 0) &&
        !this.board.some(a => face(a) && this.safeBattle(a, [c]))) return 55;
      if (!this.ownTurn && this.battlePhase && this.m.battle && slot(c) === slot(this.m.battle.attacker)) {
        const defender = this.m.battle.defender && this.board.find(a => slot(a) === slot(this.m.battle!.defender!));
        if (!defender || attack(c) > this.battlePower(defender)) return attack(c) >= this.state.lp[0] ? 170 : 72;
      }
    }
    if (this.ownTurn && phase === MP1 && c.code === NIGHTMARE_PAIN && face(c) && !disabled(c) &&
      this.foes.some(f => this.reflects(f)) && this.board.some(a => this.readyToAttack(a))) return 100;
    return 0;
  }
  private readyToAttack(c: Card) {
    return face(c) && attack(c) > 0 && (!!((c.position ?? ATTACK) & ATTACK) ||
      !!this.p.choices?.some(o => o.label === L.repos && o.card && slot(o.card) === slot(c)));
  }
  private removalWindow(pool: readonly Card[], mode: RemovalMode, minimum = 85) {
    if (this.frame.chains.at(-1)?.owner === 0) return BLOCK;
    const enemy = this.topEnemy();
    const best = rank(pool, c => {
      const value = this.removal(c, mode);
      if (value <= 0) return BLOCK;
      const stops = enemy && this.targetOf(enemy, c) && this.removalStops(enemy, c);
      const endWindow = !this.ownTurn && this.state.phase === END && (c.location === SZ || value >= 75);
      return value + this.neededRemoval(c) + (stops ? Math.max(70, this.priority(enemy)) : endWindow ? 25 : 0);
    })[0];
    return best && best.score >= minimum ? 140 + best.score / 3 : BLOCK;
  }

  private battleTrapWindow() {
    const enemy = this.topEnemy();
    const targets = this.state.phase > STANDBY ? this.enemies : this.enemies.filter(c =>
      enemy && this.earlyBattleTarget(c, enemy));
    const score = this.removalWindow(targets, 'destroy');
    const removesBlocker = this.ownTurn && this.state.phase === MP1 && !this.topEnemy() &&
      this.foes.some(c => this.neededRemoval(c) > 0 && this.removal(c, 'destroy') > 0);
    return score > 0 && removesBlocker ? score + 29 : score;
  }

  private earlyBattleTarget(c: Card, enemy: PublicEffect) {
    return this.interrupts(enemy) && this.targetOf(enemy, c) && this.removalStops(enemy, c);
  }

  private removalStops(enemy: PublicEffect, c: Card) {
    return assessPublicEffect(enemy, this.frame).removalStops ||
      c.location === SZ && face(c) && !!(type(c) & (0x20000 | 0x40000 | 0x80000));
  }

  private negateWindow(trap: Card) {
    const enemy = this.topEnemy();
    const targets = this.foes.filter(c => trap.code !== C.lostWind || this.specialBody(c));
    const pending = targets.map(c => face(c) && !disabled(c) && monsterEffect(c) ? this.pendingFieldEffect(c) : undefined);
    const priority = Math.max(0, ...pending.map(e => e && this.interrupts(e, trap.code) ? this.priority(e) : 0));
    if (priority) return 205 + priority / 3;
    if (this.frame.chains.length || this.state.phase <= STANDBY) return BLOCK;
    if (trap.code === C.power && targets.some(c => this.powerOpensBattle(c) ||
      !this.ownTurn && this.battlePhase && this.neededRemoval(c) > 0 && this.negate(c) > BLOCK)) return 221;
    if (this.ownTurn && this.state.phase === MP1 && !enemy && targets.some(c => this.negate(c) >= 100)) return 182;
    return BLOCK;
  }

  private powerOpensBattle(c: Card) {
    if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1 || !face(c) || !monsterEffect(c) ||
      !this.targetable(c) || this.reflects(c)) return false;
    const weaker = { ...c, attack: Math.max(0, attack(c) - 1000), defense: Math.max(0, (c.defense ?? 0) - 1000), disabled: true };
    return this.board.some(a => this.readyToAttack(a) &&
      this.battleValue(a, c) <= 0 && this.battleValue(a, weaker) > 0);
  }

  private drillHasReveal() {
    return this.hand.some(x => x.code !== C.drill && (PRIMITE.has(x.code) || normal(x))) ||
      this.board.some(x => face(x) && !(type(x) & TOKEN) && (normal(x) || x.code === C.beryl && level(x) >= 5));
  }

  private drillWindow() {
    if (!this.drillHasReveal()) return BLOCK;
    const scored = this.enemies.map(c => ({ c, score: this.drillTarget(c) }));
    const pending = rank(scored.flatMap(entry => {
      const effect = entry.score > 0 ? this.pendingFieldEffect(entry.c) : undefined;
      return effect && this.interrupts(effect) ? [{ ...entry, effect }] : [];
    }), ({ score }) => score)[0]?.item;
    if (pending) {
      const { c, effect } = pending;
      const consumable = c.location === SZ && !(type(c) & (0x20000 | 0x40000 | 0x80000));
      const threat = this.priority(effect);
      return (consumable ? 178 : 204) + threat / 3 + Number(this.threatensBackrow(effect)) * 18;
    }
    if (this.frame.chains.at(-1)?.owner === 0 || this.state.phase <= STANDBY) return BLOCK;
    const targets = scored.filter(x => x.score > 0).map(x => x.c);
    const material = targets.some(c => this.materialThreat(c) >= 90);
    const dangerous = targets.some(c => this.neededRemoval(c) > 0);
    return this.removalWindow(targets, 'banish', material || dangerous ? 82 : 100);
  }

  private counter(c: Card) {
    const enemy = this.topEnemy();
    if (!enemy || publicProtocolProtection(enemy, this.frame)) return BLOCK;
    const code = c.code;
    if (code === C.flawlessFist && (!this.nonEffectBoard || publicActivationNegationProtected(enemy, this.frame))) return BLOCK;
    if (code === C.flawlessFist && enemy.card === COMPULSORY_EVACUATION && this.ownTurn && this.state.phase <= STANDBY &&
      this.board.some(x => normal(x) && level(x) <= 4 && this.threatens(enemy, x) &&
        ![...EQUIPS].some(id => this.equipped(x, id)))) return BLOCK;
    if (code === C.songs && (enemy.location !== MZ || c.location === HAND && this.grave.some(x => type(x) & MONSTER))) return BLOCK;
    if ((code === C.purge || code === C.impulse) && c.location === HAND && !this.enemies.length) return BLOCK;
    // The summon/search category is checked by the native offer. Registry priorities measure the value of stopping it.
    if (!this.interrupts(enemy, code)) return BLOCK;
    const threat = this.priority(enemy);
    const continuingSummons = this.frame.chains.slice(0, -1).some(e => e.owner === 0 &&
      (publicEffectSpecialSummons(e) || [C.lode, C.roar, C.unexpected, C.pacifis].some(id => id === e.card)));
    if (code === C.purge && enemy.card === MAXX_C && (!this.ownTurn || !continuingSummons &&
      !this.held(C.unexpected) && !this.live(C.lode) && !this.held(C.lode))) return BLOCK;
    const mask = code === C.purge ? PURGE_LOCK : code === C.impulse ? IMPULSE_LOCK : 0;
    const liveMonsters = [...this.hand, ...this.board, ...this.grave].filter(x =>
      monsterEffect(x) && this.canUse(x) && (x.location !== GY || TENYI.has(x.code) || x.code === C.beryl));
    const lockCost = c.location !== HAND ? 0 : liveMonsters.filter(x =>
      code === C.songs ? x.location !== MZ : !!(attribute(x) & mask)).length * 21;
    if (lockCost > 0 && threat < Math.min(115, 75 + lockCost)) return BLOCK;
    const answersSummon = code === C.impulse && (publicEffectSpecialSummons(enemy) || enemy.card === 46052429 ||
      enemy.location === SZ && MATCHUP_SUMMON_EFFECTS.has(enemy.card));
    const removesSource = (code === C.purge || code === C.impulse) &&
      this.grave.some(x => type(x) & TRAP) && this.enemies.some(x => face(x) && this.targetOf(enemy, x));
    return 196 + threat / 3 + Number(answersSummon) * 9 + Number(removesSource) * 13 -
      lockCost - (c.location === HAND && code !== C.flawlessFist ? 18 : 0);
  }

  private specialBody(c: Card) {
    return this.m.specialSlots.has(slot(c)) || !!(type(c) & (0x40 | 0x80 | 0x2000 | XYZ | LINK));
  }

  private materialThreat(c: Card) {
    if (c.location !== MZ || !face(c)) return 0;
    const context = { cards: this.cards, targeted: true };
    return Math.max(publicXyzMaterialRemovalValue(c, context), publicSynchroMaterialRemovalValue(c, context));
  }

  private sweep(faceOnly: boolean) {
    const own = this.board.filter(c => !faceOnly || face(c));
    const enemy = this.foes.filter(c => !faceOnly || face(c));
    const gain = enemy.reduce((n, c) => n + Math.max(0, this.removal(c, 'destroy', false)), 0);
    const cost = own.reduce((n, c) => n + this.retain(c) + (PALEO.has(c.code) ? 25 : 0), 0);
    const latest = this.topEnemy();
    const combat = this.m.battle;
    const attacker = combat && enemy.find(c => slot(c) === slot(combat.attacker));
    const defender = combat?.defender && this.board.find(c => slot(c) === slot(combat.defender!));
    const battleDamage = attacker && this.battlePhase ? (!defender ? attack(attacker) :
      (defender.position ?? ATTACK) & ATTACK ? Math.max(0, attack(attacker) - attack(defender)) : 0) : 0;
    const left = this.state.lp[0];
    const total = (pool: readonly Card[]) => pool.filter(c => face(c) && !!((c.position ?? ATTACK) & ATTACK))
      .reduce((n, c) => n + attack(c), 0);
    const savesGame = !this.ownTurn && (
      !!attacker && battleDamage >= left && this.removal(attacker, 'destroy', false) > 0 ||
      !this.board.length && total(enemy) >= left && total(enemy.filter(c => this.removal(c, 'destroy', false) <= 0)) < left);
    const stops = latest && enemy.some(c => this.targetOf(latest, c) &&
      this.removal(c, 'destroy', false) > 0) && assessPublicEffect(latest, this.frame).removalStops;
    const favorable = gain - cost >= (enemy.length > 1 || stops ? 85 : 107) && (!faceOnly || gain >= cost * 1.6);
    return savesGame ? 320 : favorable ? 160 + (gain - cost) / 4 : BLOCK;
  }

  private floodgate(code: number) {
    if (this.frame.chains.at(-1)?.owner === 0) return BLOCK;
    const races = (pool: readonly Card[]) => pool.filter(face).map(race).filter(Boolean);
    const pressure = (rs: number[]) => code === C.rivalry ? Math.max(0, new Set(rs).size - 1) : rs.length - new Set(rs).size;
    const own = races(this.board), enemy = races(this.foes);
    const restrictsToken = code === C.tcboo ? own.includes(WYRM) : own.some(r => r !== WYRM);
    return !pressure(own) && pressure(enemy) > 0 && (!restrictsToken || pressure(enemy) >= 2 || !this.pacifis)
      ? 197 + pressure(enemy) * 9 : BLOCK;
  }

  private seaProtection() {
    const enemy = this.topEnemy();
    if (!enemy) return BLOCK;
    const known = sharedCounterRegistry.effects.find(e => e.card === enemy.card && e.effect === enemy.effect &&
      (!e.locations || e.locations.includes(enemy.location)));
    const destroysSpells = publicEffectClearsBackrow(enemy) ||
      this.threatensBackrow(enemy) && (!known || known.tags?.includes('destroy'));
    const movingMonsters = !known || publicEffectThreatensFieldTarget(enemy) || publicEffectClearsBoard(enemy);
    if (!destroysSpells && !movingMonsters) return BLOCK;
    const protectedCards = this.backrow.filter(c => face(c) && (publicEffectClearsBackrow(enemy) || this.threatens(enemy, c)));
    const water = this.board.filter(c => face(c) && attribute(c) === WATER);
    if (!water.length) return BLOCK;
    if (this.battlePhase && this.board.length === 1 && this.foes.filter(x => face(x) && (x.position ?? ATTACK) & ATTACK)
      .reduce((n, x) => n + attack(x), 0) >= this.state.lp[0]) return BLOCK;
    const hasTemporaryCost = water.some(c => !(type(c) & TOKEN) && !PALEO.has(c.code));
    const savesEngine = destroysSpells && (protectedCards.some(c => c.code === C.pacifis || c.code === C.seaStealth || c.code === C.lode) ||
      protectedCards.length >= 2 && hasTemporaryCost);
    if (savesEngine) return 330;
    return movingMonsters && water.some(c => !(type(c) & TOKEN) && !PALEO.has(c.code) &&
      (this.threatens(enemy, c) || publicEffectClearsBoard(enemy) && attack(c) >= 1800)) ? 272 : BLOCK;
  }

  private equipWorth(code: number) {
    if (this.stocked(code) || !this.spiralReady() || !this.ownTurn || this.state.turn <= 1 ||
      !this.board.some(c => face(c) && normal(c)) || !this.backroom) return BLOCK;
    return this.equipTempo(code) ? 120 : BLOCK;
  }

  private equipTempo(code: number) {
    return this.board.some(c => face(c) && normal(c) && (
      code === C.grip ? this.foes.some(f => this.battleValue({ ...c, attack: attack(c) + 500 }, f) > 0) :
      code === C.thrust ? this.state.lp[1] > 100 && (!this.foes.length || this.foes.some(f => this.battleValue(c, f) > 0)) :
        this.foes.some(f => this.battleValue(c, f, false) > 0 || this.canBattleWithWave(c, f))));
  }

  private canExtendInBattle() {
    return this.state.phase === MP1 && this.spiralReady() &&
      [...this.hand, ...this.backrow].some(c => EQUIPS.has(c.code) && !disabled(c) && this.equipTempo(c.code));
  }

  private activation(c: Card, desc: number): number {
    if (c.location === SZ && c.sequence < 5 && c.code !== C.imperm && (type(c) & 6) &&
      this.m.impermColumns.has(c.sequence)) return BLOCK;
    if (c.location === HAND && c.code !== C.imperm && (type(c) & 6) && !(type(c) & 0x80000) &&
      this.m.impermColumns.size > 0 &&
      ![0, 1, 2, 3, 4].some(seq => !this.m.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq)))
      return BLOCK;
    const score = this.activationValue(c, desc);
    if (score <= 0) return score;
    const i = effectIndex(c.code, desc);
    if (PALEO.has(c.code) && c.location === GY && this.m.taxFor(GY))
      return this.normalBoard && this.hasSpiralInteraction() && !this.hasLethal() &&
        this.recentThreat() < this.state.lp[0] ? BLOCK : score - 115 * this.m.taxFor(GY);
    if (c.code === C.lode && c.location === SZ && face(c)) {
      const tax = Math.min(...this.lodeNormals().map(x => this.m.taxFor(x.location)));
      return score - 60 * tax;
    }
    if (c.code === C.unexpected && this.m.taxFor(DECK))
      return this.canSummonNormalMonster(this.m.taxFor(DECK)) ? BLOCK : score - 75 * this.m.taxFor(DECK);
    if (TENYI.has(c.code) && i === 0) return score - 68 * this.m.taxFor(HAND);
    if (c.code === C.roar && c.location !== GY) return score - 65 * this.m.taxFor(DECK);
    return score;
  }

  private activationValue(c: Card, desc: number): number {
    const code = c.code, effect = effectIndex(code, desc), enemy = this.topEnemy();
    if (disabled(c) || !this.canUse(c)) return BLOCK;
    const set = c.location === SZ && !face(c);
    switch (code) {
      case C.pacifis:
        if (effect === 0) return 380;
        if (effect === 1) return this.room && !this.m.noSpecial && !this.m.effectSummoned && !this.board.some(x => type(x) & TOKEN) ? 370 : BLOCK;
        if (this.pacifis) return BLOCK;
        if (this.tenyiBreakthrough() || !this.m.pacifisLock &&
          this.nonEffectBoard && this.grave.some(x => x.code === C.vishuda && this.canUse(x) &&
            !this.m.used.has(`${C.vishuda}:1:${GY}`)) && this.removalWindow(this.enemies, 'return', 62) > 0)
          return 190;
        return 365;
      case C.terraforming: case C.metaverse:
        return !this.pacifis && !this.held(C.pacifis) && this.available(C.pacifis) ? 345 : BLOCK;
      case C.seaStealth:
        if (effect === 2) return 375;
        if (effect === 1) return this.umi ? this.seaProtection() : BLOCK;
        if (this.backrow.some(x => x.code === code && slot(x) !== slot(c) && face(x) && !disabled(x)) ||
          this.m.chains.some(e => e.controller === 0 && e.code === code && !e.resolved && !e.negated &&
            e.location === SZ && e.sequence !== c.sequence)) return BLOCK;
        if (!this.umi && [...this.hand, ...this.grave].some(x => x.code === C.pacifis)) return 355;
        if (!set || !this.umi) return BLOCK;
        if (this.board.some(x => this.seaBattler(x, false))) return 245;
        return this.pacifis && !this.frame.chains.length && this.board.some(x => face(x) && attribute(x) === WATER)
          ? 201 : BLOCK;
      case C.battle: case C.power:
        if (c.location === GY)
          return this.equipTempo(C.wave) && this.spiralReady() &&
            (code === C.battle ? this.backrow.filter(x => EQUIPS.has(x.code) && face(x)).length > 1 :
              [...this.hand, ...this.grave].some(x => EQUIPS.has(x.code))) ? 173 : BLOCK;
        if (!this.normalBoard || c.location === HAND && !this.umi) return BLOCK;
        return code === C.battle ? this.battleTrapWindow() : this.negateWindow(c);
      case C.flawlessFist:
        if (c.location === GY || effect === 1) return !this.m.noSpecial ? 320 : BLOCK;
        return this.counter(c);
      case C.purge: case C.impulse: case C.songs:
        return this.counter(c);
      case C.imperm:
        return this.negateWindow(c);
      case C.lostWind:
        if (c.location === GY) return this.backroom > 0 ? 270 : BLOCK;
        return this.negateWindow(c);
      case C.torrential: case C.needleCeiling:
        if (this.frame.chains.at(-1)?.owner === 0) return BLOCK;
        return code === C.torrential || this.foes.length + this.board.length >= 4 ? this.sweep(code === C.needleCeiling) : BLOCK;
      case C.rivalry: case C.tcboo: return this.floodgate(code);
      case C.skillDrain: {
        const shared = controlTrapScore(c, this.frame, BOSSES, codes(C.pacifis), this.recentThreat(), this.m.pendingSummon) ?? BLOCK;
        const liveFoes = this.foes.filter(x => face(x) && monsterEffect(x) && !disabled(x));
        const active = enemy?.location === MZ && liveFoes.some(x => this.targetOf(enemy, x));
        if (this.state.lp[0] <= 1000 || this.board.some(x => face(x) && monsterEffect(x) && !disabled(x))) return shared;
        return active && this.priority(enemy) >= 70 || !this.frame.chains.length && liveFoes.length >= 2 ? 214 : shared;
      }
      case C.judgment: {
        const pending = this.m.pendingSummon;
        const shared = controlTrapScore(c, this.frame, BOSSES, codes(C.pacifis), this.recentThreat(), pending) ?? BLOCK;
        if (this.state.lp[0] <= 1400) return shared > 0 && enemy && this.threatensBackrow(enemy) ? shared : BLOCK;
        if (enemy && !publicActivationNegationProtected(enemy, this.frame) && !publicProtocolProtection(enemy, this.frame) &&
          this.threatensBackrow(enemy) && this.pacifis) return 244;
        if (pending?.controller === 1 && type(pending) & (XYZ | LINK | 0x2040) && attack(pending) >= 2300) return 206;
        return shared;
      }
      case C.lode:
        return this.lodeWindow(c);
      case C.drill:
        if (c.location === GY) return this.backroom > 0 ? 282 : BLOCK;
        return this.drillWindow();
      case C.roar:
        if (this.m.chains.some(e => e.controller === 0 && e.code === C.terraforming && !e.resolved)) return BLOCK;
        if (c.location === GY) {
          if (this.frame.chains.some(e => e.owner === 0 && e.card === C.roar && e.location === GY)) return BLOCK;
          if (!this.ownTurn && enemy?.location === MZ && this.priority(enemy) >= 82 &&
            this.foes.some(x => this.targetOf(enemy, x) && this.targetable(x) && !disabled(x)) &&
            (this.stocked(C.drill) && this.drillHasReveal() || this.stocked(C.imperm) || this.normalBoard &&
              (this.umi && this.held(C.power) || this.backrow.some(x => x.code === C.power)))) return BLOCK;
          const base = [...this.board.filter(face), ...this.grave].filter(normal);
          return base.some(x => this.foes.some(f => face(f) && attack(f) < attack(x) && this.removal(f, 'banish', false) >= 55))
            ? 225 : BLOCK;
        }
        return this.roarSummonWindow();
      case C.beryl:
        if (effect === 0) return this.backroom > 0 ? 310 : BLOCK;
        if (effect === 1) return this.deckNormals().length && (!this.ownTurn || !this.hasLethal()) ? 235 : BLOCK;
        if (effect === 2) return 275;
        return BLOCK;
      case C.unexpected:
        return !this.board.length && !this.m.noSpecial && this.deckNormals().some(x => level(x) <= 4) ? 313 : BLOCK;
      case C.extravagance:
        return !this.m.drawLocked && this.extra.length >= 3 ? 396 : BLOCK;
      case C.prosperity:
        if (this.m.drawLocked || this.extra.length < 3 || this.hasLethal()) return BLOCK;
        if (this.ownTurn && this.state.turn > 1 && this.board.some(x => this.canAttackInBattle(x)) &&
          (this.engineAccess() || this.hasSpiralInteraction())) return BLOCK;
        return this.engineAccess() ? 155 : 325;
      case C.duality:
        if (this.m.specialSummoned || this.canExtendInBattle() ||
          this.p.choices?.some(o => o.label === L.activate && o.card?.code === C.unexpected &&
            this.activation(this.detail(o.card), description(o)) > 0)) return BLOCK;
        return this.engineAccess() || this.stocked(C.lode) && this.lodeNormals().length > 0 ? 160 : 300;
      case C.demise:
        return !this.m.drawLocked && !this.m.specialSummoned && this.hand.length <= 2 && !this.hasLethal() ? 95 : BLOCK;
      case C.heatWave:
        return this.state.turn === 1 || !this.board.some(monsterEffect) && this.foes.length < 2 && !this.hasLethal() ? 385 : BLOCK;
      case C.charity:
        return this.m.drawLocked ? BLOCK : this.engineAccess() ? 278 : 340;
      case C.raigeki:
        return this.wipeScore(this.foes, this.board.length && this.state.turn > 1 ? 55 : 75);
      case DUSTER:
        return this.wipeScore(this.foeBackrow, 65);
      case C.cosmic:
        return this.state.lp[0] > 1000 ? this.removalWindow(this.foeBackrow, 'banish', 90) : BLOCK;
      case C.darkRuler:
        return !this.hasLethal() && (this.foes.filter(x => this.negate(x) >= 65).length >= 2 ||
          this.foes.some(x => this.negate(x) >= 105)) ? 300 : BLOCK;
      case C.evenly:
        return controlTrapScore(c, this.frame, BOSSES, codes(C.pacifis), this.recentThreat()) ?? BLOCK;
      case C.tactics:
        return !this.engineAccess() || this.foes.length > 0 ? 263 : BLOCK;
      case C.featherStorm:
        return !this.ownTurn && (enemy?.location === MZ || this.foes.filter(monsterEffect).length >= 2) ? 226 : BLOCK;
      case C.triangle:
        return this.foes.length && !this.hasLethal() ? 260 : BLOCK;
      case REBORN:
        return this.room && !this.m.noSpecial && [...this.grave, ...this.foeGrave].some(x =>
          normal(x) || !this.pacifis && this.canEffectSummon() && attack(x) >= 2300) ? 251 : BLOCK;
      case C.statue:
        if (c.location === MZ) return 275;
        return this.canEffectSummon() && this.room &&
          (!(this.engineAccess() || this.normalBoard && this.hasSpiralInteraction()) || this.recentThreat() >= this.state.lp[0]) &&
          (!this.board.length && this.battlePhase || this.ownTurn && this.state.phase === MP1 && this.board.length < 2 ||
            !this.ownTurn && this.state.phase === END || this.board.some(x => PALEO.has(x.code))) ? 149 : BLOCK;
      case C.pankratops:
        return this.removalWindow(this.enemies, 'destroy', 88);
    }
    if (EQUIPS.has(code)) {
      if (c.location === SZ && face(c)) {
        if (!this.spiralReady()) return BLOCK;
        const options = [...this.deck, ...this.hand, ...this.grave].filter(x => x.code === C.spiral);
        const tax = Math.min(...options.map(x => this.m.taxFor(x.location)));
        return this.hasLethal() ? 361 : 361 - tax * 75;
      }
      const body = this.board.some(x => face(x) && normal(x));
      if (body && this.ownTurn && this.state.phase === MP1 && this.state.turn > 1)
        return 226 + Number(this.equipTempo(code)) * 20;
      return body && (this.equipTempo(code) || this.spiralReady() && this.ownTurn && this.state.turn > 1 ||
        code === C.wave && !this.ownTurn) ? 187 : BLOCK;
    }
    if (PALEO.has(code)) return this.paleo(c);
    if (TENYI.has(code)) return this.tenyi(c, effect);
    if (code === DRAW_HAND_TRAPS.droll || isDrawTax(code)) {
      if (this.state.phase === END) return BLOCK;
      const ownTaxActive = this.m.ownDrawTax ||
        this.m.chains.some(e => e.controller === 0 && !e.negated && !e.resolved && isDrawTax(e.code));
      const drawScore = drawHandTrapScore(c, this.frame, {
        drawLocked: this.m.drawLocked,
        ownDrawTaxActive: ownTaxActive,
        opponentDrawTaxActive: this.m.taxes.length > 0,
        canContinueWithoutSearch: this.board.length > 0 && (this.pacifis || this.normalBoard),
      });
      if (drawScore !== undefined) return drawScore > 0 ? drawScore : BLOCK;
    }
    if (GENERIC_HANDTRAPS.has(code)) {
      if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END)) return BLOCK;
      return standardHandTrapScore(c, this.frame, {
        stopDraw: () => false, protectBoard: this.pacifis, preserveLightRoute: false, priorityFieldTargets: BOSSES,
        minimumFieldThreat: 65, minimumAshThreat: 65,
      }) ?? BLOCK;
    }
    return this.extraEffect(c, effect);
  }

  private wipeScore(pool: readonly Card[], threshold: number) {
    const total = pool.reduce((sum, c) => sum + Math.max(0, this.removal(c, 'destroy', false)), 0);
    return total >= threshold && (total >= 100 || this.ownTurn && !this.hasLethal()) ? 270 + total / 10 : BLOCK;
  }

  private paleo(c: Card) {
    if (c.location === GY) {
      if (!this.room || this.m.noSpecial) return BLOCK;
      if (this.frame.chains.some(e => e.owner === 0 && PALEO.has(e.card) && e.location === GY)) return BLOCK;
      const resolvingWipe = this.frame.chains.some(e => e.card === C.torrential || e.card === C.needleCeiling ||
        publicEffectClearsBoard(e));
      return resolvingWipe ? BLOCK : 249 + (this.pacifis ? 36 : 0);
    }
    const feedGrave = this.grave.some(x => PALEO.has(x.code)) && this.room && !this.m.noSpecial;
    switch (c.code) {
      case C.canadia: {
        if (this.frame.chains.at(-1)?.owner === 0) return BLOCK;
        const score = Math.max(0, ...this.foes.map(x => this.canadiaValue(x)));
        return score >= 85 ? 146 + score / 2 : BLOCK;
      }
      case C.olenoides: {
        const targets = this.foeBackrow;
        const score = this.removalWindow(targets, 'destroy', feedGrave ? 64 : 85);
        const proactive = this.ownTurn && this.state.phase === MP1 && this.board.some(x => face(x) && this.safeBattle(x)) &&
          targets.some(x => !face(x) && this.removal(x) > 0);
        return score > 0 ? score : proactive ? 182 : BLOCK;
      }
      case C.dinomischus:
        return this.hand.length > 0 ? this.removalWindow(this.enemies.filter(face), 'banish',
          this.hand.some(x => this.discardCost(x, C.dinomischus) < 70) ? 76 : feedGrave ? 98 : 118) : BLOCK;
      case C.marella: {
        if (this.state.phase <= STANDBY) return BLOCK;
        const targets = this.deck.some(x => this.marellaValue(x) >= 175);
        const setup = this.grave.filter(x => PALEO.has(x.code)).length < 2 || feedGrave && this.board.length < 2;
        const anotherTrap = this.backrow.some(x => x.code !== C.marella && !face(x) && (type(x) & TRAP));
        const main = this.state.phase === MP1;
        const open = !this.frame.chains.length;
        const usefulNow = this.state.phase === END || main && (open && anotherTrap ||
          feedGrave && (this.ownTurn || this.frame.chains.at(-1)?.owner !== 0));
        return targets && setup && usefulNow ? (this.ownTurn && main && feedGrave ? 264 : 173) : BLOCK;
      }
      case C.pikaia:
        return !this.m.drawLocked && this.state.phase > STANDBY &&
          this.hand.some(x => PALEO.has(x.code) && slot(x) !== slot(c)) &&
          (!this.frame.chains.some(e => e.owner === 0 && e.card === C.pikaia && e.location === SZ)) ? 190 : BLOCK;
      default: return BLOCK;
    }
  }

  private canadiaValue(c: Card) {
    if (c.controller !== 1 || c.location !== MZ || !face(c) || type(c) & (LINK | TOKEN) || !this.targetable(c)) return BLOCK;
    const enemy = this.topEnemy();
    const assessment = enemy && this.targetOf(enemy, c) ? assessPublicEffect(enemy, this.frame) : undefined;
    if (this.battlePhase && this.neededRemoval(c) > 0) return 145 + this.neededRemoval(c) / 3;
    if (this.state.phase <= STANDBY) return assessment?.removalStops && enemy && this.interrupts(enemy)
      ? this.priority(enemy) : BLOCK;
    if (assessment?.removalStops) return Math.max(95, assessment.priority + 25);
    if (this.ownTurn && this.state.phase === MP1 && !this.hasLethal() && !this.reflects(c)) {
      const lowered = { ...c, position: DEFENSE };
      if (this.board.some(x => face(x) && !!((x.position ?? ATTACK) & ATTACK) &&
        this.battleValue(x, c) <= 0 && attack(x) > (c.defense ?? 0) && this.battleValue(x, lowered) > 0)) return 112;
    }
    return !this.ownTurn && this.state.phase === MP1 ? this.materialThreat(c) : BLOCK;
  }

  private marellaValue(c: Card) {
    const duplicate = this.grave.some(x => x.code === c.code);
    if (PALEO.has(c.code)) {
      const missingStarter = !this.grave.some(x => PALEO.has(x.code));
      return 240 + Number(missingStarter) * 55 - Number(duplicate) * 50 +
        Number(c.code === C.pikaia || c.code === C.marella) * 13;
    }
    if (!this.grave.some(x => PALEO.has(x.code))) return c.code === C.lostWind && !duplicate ? 188 : 20;
    if (c.code === C.lostWind) return duplicate ? 130 : this.foes.some(x => this.specialBody(x)) ? 265 : 188;
    if (c.code === C.power && this.spiralReady() && [...this.hand, ...this.grave].some(x => EQUIPS.has(x.code)) && !duplicate)
      return this.normalBoard ? 270 : 190;
    if (c.code === C.battle && this.spiralReady() && this.backrow.filter(x => EQUIPS.has(x.code) && face(x)).length > 1 && !duplicate)
      return 265;
    // Sea Stealth itself has no grave effect. Keep it available to recover Umi.
    return c.code === C.seaStealth ? 0 : 20;
  }

  private discardCost(c: Card, source: number) {
    if (source !== C.dinomischus && source !== C.pikaia) return this.retain(c);
    if (PALEO.has(c.code)) {
      return Number(c.code === C.dinomischus) * 12 + Number(c.code === C.canadia) * 8 -
        Number(this.stocked(c.code) && this.hand.filter(x => x.code === c.code).length > 1) * 5;
    }
    if (this.hand.some(x => x.code === c.code && slot(x) !== slot(c)) ||
      c.code === C.pacifis && this.pacifis || c.code === C.seaStealth && this.backrow.some(x => x.code === c.code)) return 28;
    if (c.code === C.pacifis || c.code === C.battle || c.code === C.power) return 180 + this.retain(c);
    if (EQUIPS.has(c.code) && !this.spiralReady()) return 32;
    if (c.code === C.seaStealth && !this.engineAccess() && !this.grave.some(isUmi)) return 40;
    return Math.max(50, this.retain(c));
  }
  private tenyiBreakthrough() {
    if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1 || !this.canEffectSummon() ||
      !this.room || this.board.some(monsterEffect) || !this.extra.some(x => x.code === C.monk) ||
      this.m.taxFor(HAND) + this.m.taxFor(EXTRA) > 1) return false;
    const vishuda = this.hand.find(x => x.code === C.vishuda);
    if (!vishuda || !this.canUse(vishuda) || !this.canUse({ ...vishuda, location: GY }) ||
      this.m.used.has(`${C.vishuda}:1:${GY}`)) return false;
    if (this.normalBoard && this.stocked(C.battle) && this.umi) return false;
    return this.foes.length === 1 && this.removal(this.foes[0], 'return', true) >= 65 &&
      !this.board.some(c => this.canAttackInBattle(c)) &&
      !this.hand.some(c => normal(c) && this.safeBattle({ ...c, position: ATTACK }));
  }

  private tenyi(c: Card, effect: number) {
    if (effect === 0) {
      if (c.code === C.vishuda && this.tenyiBreakthrough()) return 389;
      return this.canEffectSummon() && !this.engineAccess() && (!this.normalBoard || !this.hasSpiralInteraction()) &&
        this.room && !this.board.some(monsterEffect) && this.extra.some(x => x.code === C.monk) &&
        (this.stocked(C.flawlessFist) || this.foes.length > 0 || !this.hand.some(normal)) ? 208 : BLOCK;
    }
    // Shthana's trigger is still live when the destroyed monster was our only non-effect body.
    if (c.code === C.shthana && effect === 1) return this.room && !this.m.noSpecial ? 279 : BLOCK;
    if (!this.nonEffectBoard) return BLOCK;
    switch (c.code) {
      case C.vishuda: {
        const score = this.removalWindow(this.enemies, 'return', 62);
        return score > 0 && this.ownTurn && this.state.phase === MP1 && this.foes.length === 1 &&
          this.board.some(x => x.code === C.monk) && !this.board.some(x => this.canAttackInBattle(x)) ? 282 : score;
      }
      case C.nahata: {
        const battle = this.m.battle;
        const own = battle && this.board.find(x => slot(x) === slot(this.ownTurn ? battle.attacker : battle.defender ?? battle.attacker));
        const foe = battle && this.foes.find(x => slot(x) === slot(this.ownTurn ? battle.defender ?? battle.attacker : battle.attacker));
        if (!own || !foe || this.reflects(foe) || (foe.position ?? ATTACK) & DEFENSE) return BLOCK;
        const mine = this.battlePower(own), theirs = attack(foe), weakened = Math.max(0, theirs - 1500);
        const wins = mine <= theirs && mine > weakened;
        const lethal = this.ownTurn && Math.max(0, mine - weakened) * this.m.damageScale >= this.state.lp[1] &&
          Math.max(0, mine - theirs) * this.m.damageScale < this.state.lp[1];
        const survives = !this.ownTurn && (own.position ?? ATTACK) & ATTACK && theirs - mine >= this.state.lp[0] &&
          weakened - mine < this.state.lp[0];
        return wins || lethal || survives ? 245 : BLOCK;
      }
      case C.adhara:
        return this.cards.some(x => x.controller === 0 && x.location === BANISHED && face(x) &&
          race(x) === WYRM && x.code !== C.adhara) ? 228 : BLOCK;
      default: return BLOCK;
    }
  }

  private extraEffect(c: Card, effect: number): number {
    switch (c.code) {
      case C.catShark: return this.board.some(x => this.catBoost(x) > 0) ? 266 : BLOCK;
      case C.borrelsword: {
        if (!this.battlePhase) return BLOCK;
        if (effect === 0) {
          const cost = this.board.some(x => slot(x) !== slot(c) && !((type(x) & LINK)) &&
            (x.position ?? ATTACK) & ATTACK && (this.m.attacked.has(slot(x)) || attack(x) < attack(c)));
          return cost || !this.hasLethal() && this.foes.some(x => !(type(x) & LINK) &&
            (x.position ?? ATTACK) & ATTACK && !this.reflects(x)) ? 272 : BLOCK;
        }
        const target = this.m.battle?.defender;
        return target && this.foes.some(x => slot(x) === slot(target) && face(x) && attack(x) > 0 &&
          !this.reflects(x)) ? 272 : BLOCK;
      }
      case C.blackMist: case C.avramax: case C.spiderShark:
        return this.battlePhase ? 272 : c.location === GY && c.code === C.spiderShark && this.room ? 215 : BLOCK;
      case C.ark: return effect === 1 ? 270 : this.removalWindow(this.foes.filter(x => this.arkTarget(x)), 'send', 55);
      case C.tornado: case C.phoenix: return this.removalWindow(this.foeBackrow, 'destroy', 59);
      case C.typhon: {
        const score = Math.max(0, ...this.foes.map(x => this.extraRemovalValue(x, c.code)));
        return score >= 65 ? 223 + score / 4 : BLOCK;
      }
      case C.unicorn: return this.removalWindow(this.enemies, 'return', 58);
      case C.castel: {
        if (effect === 0) {
          const flip = Math.max(0, ...this.foes.map(x => this.castelFlipValue(x)));
          return flip > 0 ? 217 + flip / 6 : BLOCK;
        }
        const shuffle = Math.max(0, ...this.enemies.map(x => this.extraRemovalValue(x, c.code)));
        return shuffle >= 65 ? 242 + shuffle / 5 : BLOCK;
      }
      case C.exciton: return this.excitonTrade(c) ? 312 : BLOCK;
      case C.blackRose:
        return this.bestRemoval('destroy', this.enemies, false) >= 75 && this.enemies.length >= this.board.length + this.backrow.length + 1
          ? 268 : BLOCK;
      case C.direWolf: case C.ghostrick: case C.shamanFist:
        return this.removalWindow(this.enemies, 'destroy', 75);
      case C.borreload: return this.battlePhase && this.foes.length ? 263 : BLOCK;
      case C.dugares:
        return this.board.some(x => this.doubleDamage(x)) || !this.m.drawLocked && this.hand.length <= 2 ? 243 : BLOCK;
      case C.mannequin:
        return effect === 1 && this.room && this.spiralReady() ? 248 : BLOCK;
      case C.sahasrara: return this.room && this.foes.some(x => face(x) && monsterEffect(x)) ? 249 : BLOCK;
      case C.shaman: return effect === 1 ? this.removalWindow(this.enemies, 'destroy', 58) :
        this.hand.length && this.room && this.grave.some(x => race(x) === WYRM) ? 212 : BLOCK;
      case C.spiderGuardian: case C.missus:
        return c.location === GY && this.room ? 240 : BLOCK;
      case C.anemone: return effect === 0 && this.room && this.grave.some(x => attribute(x) === WATER && attack(x) <= 1500) ? 202 : BLOCK;
      case C.linkSpider:
        return this.room && this.hand.some(x => normal(x) && level(x) <= 4) ? 226 : BLOCK;
      case C.aggregator:
        return c.location === GY && this.enemies.some(x => face(x) && !disabled(x)) ? 241 : BLOCK;
      case C.bident: case C.trident:
        return this.room && this.canEffectSummon() ? 220 : BLOCK;
      case C.tripleBurst: return this.topEnemy() && this.battlePhase ? 238 : BLOCK;
      default: return BLOCK;
    }
  }

  private doubleDamage(c: Card, boosted = attack(c) * 2) {
    if (!this.ownTurn || !((c.position ?? ATTACK) & ATTACK) || this.m.attacked.has(slot(c)) || boosted <= attack(c)) return false;
    return this.projectedDamage(this.board.map(x => slot(x) === slot(c) ? { ...x, attack: boosted } : x)) *
      this.m.damageScale >= this.state.lp[1] && !this.hasLethal();
  }

  private catBoost(c: Card) {
    if (!face(c) || !(type(c) & XYZ) || (c.rank ?? level(c)) > 4) return BLOCK;
    const base = this.xyzBaseAttack(c);
    const gain = base * 2 - attack(c);
    if (gain <= 0) return BLOCK;
    if (this.doubleDamage(c, base * 2)) return 280 + gain / 10;
    const combat = this.m.battle;
    const opposing = combat && this.foes.find(f => slot(f) === slot(this.ownTurn ? combat.defender ?? combat.attacker : combat.attacker));
    if (opposing && !this.reflects(opposing) && (slot(c) === slot(combat.attacker) || combat.defender && slot(c) === slot(combat.defender)) &&
      this.battlePower(c) < this.battlePower(opposing) && base * 2 > this.battlePower(opposing)) return 218;
    return this.ownTurn && this.state.phase === MP1 && this.safeBattle({ ...c, attack: base * 2 }) ? gain / 15 : BLOCK;
  }

  private normalSummon(c: Card) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined) return guard;
    if (c.code === C.beryl && !this.pacifis && !this.m.pacifisLock && !this.normalBoard &&
      this.backroom > 0 && this.deck.some(x => x.code !== C.beryl && PRIMITE.has(x.code)))
      return 231;
    if (normal(c)) return 234 + attack(c) / 80 + (attribute(c) === WATER && this.stocked(C.seaStealth) ? 16 : 0);
    if (TENYI.has(c.code) && !this.engineAccess() && !this.m.pacifisLock && !this.board.length &&
      this.extra.some(x => x.code === C.monk) && (this.stocked(C.flawlessFist) || this.foes.length > 0)) return 188;
    return BLOCK;
  }

  private specialSummon(c: Card) {
    if (this.m.noSpecial || monsterEffect(c) && this.m.pacifisLock) return BLOCK;
    const guard = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (guard !== undefined) return guard;
    const id = c.code;
    if (id === C.monk) return this.board.some(x => TENYI.has(x.code)) ? 330 : BLOCK;
    if (id === C.fortress && this.foes.some(x => race(x) === 0x20 && face(x))) return 335;
    if (monsterEffect(c) && (this.m.lodeLock || !this.canUse({ ...c, location: MZ }) ||
      [...this.backrow, ...this.foeBackrow].some(x => x.code === C.skillDrain && face(x) && !disabled(x)) ||
      publicDefenseMonsterEffectLock(this.cards))) return BLOCK;
    const lethal = this.extraLethal(c);
    if (lethal > 0) return 305 + lethal / 100;
    if (this.hasLethal()) return BLOCK;
    const preserve = this.engineAccess() || this.held(C.battle) || this.held(C.power) || this.normalBoard && this.hasSpiralInteraction() ||
      this.nonEffectBoard && this.stocked(C.flawlessFist);
    if (id === C.castel || id === C.ark || id === C.typhon || id === C.exciton) return this.extraAnswer(c);
    const paleoAnswer = this.paleoExtraAnswer(c);
    if (paleoAnswer > 0) return paleoAnswer;
    if (preserve) return BLOCK;
    if (id === C.bagooska) {
      const spare = this.board.filter(x => face(x) && level(x) === 4 && !(type(x) & (XYZ | LINK)) && !BOSSES.has(x.code));
      return spare.length >= 2 && !this.board.some(x => BOSSES.has(x.code) && !disabled(x)) &&
        (this.state.turn === 1 || this.state.phase === MP2 || this.foes.some(x => face(x) && !(type(x) & LINK))) ? 215 : BLOCK;
    }
    if (id === C.catShark) {
      const pair = this.board.filter(x => level(x) === 2 && !(type(x) & XYZ));
      const boost = this.board.find(x => this.catBoost(x) >= 110);
      return pair.length >= 2 && boost ? 220 : BLOCK;
    }
    if (id === C.blackMist) {
      const strongAttack = this.foes.some(x => face(x) && (x.position ?? ATTACK) & ATTACK &&
        !this.reflects(x) && attack(x) >= 2500);
      return strongAttack && this.board.filter(x => level(x) === 2 && normal(x)).length >= 3 ? 230 : BLOCK;
    }
    const tall = this.foes.some(f => attack(f) >= 2300 && face(f));
    if (!this.foes.length && !this.foeBackrow.length) return BLOCK;
    switch (id) {
      case C.tornado: case C.phoenix:
        return this.bestRemoval('destroy', this.foeBackrow) >= 75 ? 220 : BLOCK;
      case C.unicorn: case C.shamanFist:
        return tall && this.bestRemoval('return') >= 80 ? 224 : BLOCK;
      case C.sahasrara: case C.avramax: case C.borrelsword: case C.borreload: case C.spiderShark:
        return tall && this.board.reduce((n, x) => n + this.retain(x), 0) < 280 ? 215 : BLOCK;
      case C.blackRose:
        return this.enemies.length >= this.board.length + this.backrow.length + 2 ? 230 : BLOCK;
      case C.direWolf:
        return this.bestRemoval() >= 95 ? 206 : BLOCK;
      default: return BLOCK;
    }
  }

  private paleoExtraAnswer(c: Card) {
    if (c.code !== C.spiderGuardian && c.code !== C.mannequin && c.code !== C.catShark ||
      !this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return BLOCK;
    const bodies = rank(this.board.filter(x => PALEO.has(x.code) && face(x) && level(x) === 2), x => this.paleoMaterial(x));
    if (bodies.length < 2) return BLOCK;
    const attackers = this.board.filter(x => face(x) && !!((x.position ?? ATTACK) & ATTACK));
    const blockers = this.foes.filter(f => !this.reflects(f) && !attackers.some(x => this.safeBattle(x, [f])));
    if (!blockers.length || this.normalBoard && this.p.choices?.some(o => o.label === L.activate &&
      (o.card?.code === C.battle && blockers.some(f => this.removal(f, 'destroy') > 0) ||
        o.card?.code === C.power && blockers.some(f => this.powerOpensBattle(f))))) return BLOCK;
    const material = new Set(bodies.slice(0, 2).map(x => x.item));
    const rest = attackers.filter(x => !material.has(x));
    const summoned = { ...c, location: MZ, sequence: -1, position: ATTACK };
    if (c.code === C.spiderGuardian) {
      const buffed = rest.map(x => nonEffect(x) ? { ...x, attack: attack(x) + 500 } : x);
      if (!buffed.some(x => blockers.some(f => this.safeBattle(x, [f], false)))) return BLOCK;
      const lethal = this.projectedDamage([...buffed, summoned]) * this.m.damageScale >= this.state.lp[1];
      return lethal ? 354 : blockers.length === 1 ? 268 : 218;
    }

    if (c.code === C.catShark) {
      const opensAttack = rest.some(x => type(x) & XYZ && (x.rank ?? level(x)) <= 4 && blockers.some(f =>
        this.safeBattle({ ...x, attack: this.xyzBaseAttack(x) * 2 }, [f], false)));
      return opensAttack ? 270 : BLOCK;
    }
    const canClear = blockers.some(f => this.safeBattle(summoned, [f], false));
    const canBoost = bodies.length >= 4 && this.extra.some(x => x.code === C.catShark) &&
      blockers.some(f => this.safeBattle({ ...summoned, attack: attack(summoned) * 2 }, [f], false));
    return canClear || canBoost ? 245 : BLOCK;
  }

  private xyzBaseAttack(c: Card) {
    return c.baseAttack ?? PRINTED[c.code]?.[4] ?? attack(c);
  }

  private paleoMaterial(c: Card) {
    return 260 - this.retain(c) - attack(c) / 25 -
      Number(this.equipped(c, C.wave) || this.equipped(c, C.grip) || this.equipped(c, C.thrust)) * 48;
  }

  private arkTarget(c: Card) {
    return c.controller === 1 && c.location === MZ && !!((c.position ?? ATTACK) & ATTACK) &&
      face(c) && this.specialBody(c) && this.targetable(c);
  }

  private extraRemovalValue(c: Card, source: number) {
    if (c.controller !== 1 || !face(c) && source !== C.typhon) return BLOCK;
    if (source === C.typhon && c.location !== MZ || source === C.ark && !this.arkTarget(c)) return BLOCK;
    const value = this.removal(c, source === C.ark ? 'send' : 'return', source !== C.typhon);
    return value > 0 ? value + this.neededRemoval(c) + (this.pendingFieldEffect(c) ? 20 : 0) : BLOCK;
  }

  private castelFlipValue(c: Card) {
    if (c.controller !== 1 || c.location !== MZ || !face(c) || type(c) & (LINK | TOKEN) || !this.targetable(c)) return BLOCK;
    const lowered = { ...c, position: DEFENSE };
    return this.board.some(x => face(x) && attack(x) > (c.defense ?? 0) &&
      !this.safeBattle(x, [c]) && this.safeBattle(x, [lowered])) ? 110 : BLOCK;
  }

  private excitonTrade(c: Card) {
    if (this.pacifis || this.hasLethal()) return false;
    const beforeSummon = c.location === EXTRA;
    if (this.ownTurn && this.state.phase === MP1 && this.foes.length <= this.board.length && this.foes.every(f =>
      this.board.some(x => this.canAttackInBattle(x, [f], false)))) return false;
    if (beforeSummon && this.p.choices?.some(o => o.label === L.activate && o.card?.code === C.raigeki &&
      this.wipeScore(this.foes, 55) > 0)) return false;
    const gain = excitonGain(this.state, c, x => 1.45 * (x.code === C.pacifis && face(x) ? 210 : this.retain(x)),
      x => this.removal(x, 'destroy', false));
    return gain >= 60 && this.foes.some(x => face(x) && this.removal(x, 'destroy', false) > 0);
  }

  private extraAnswer(c: Card) {
    const blockers = this.foes.filter(f => face(f) && !this.board.some(x => face(x) && this.safeBattle(x, [f])) &&
      (this.battlePower(f) >= 2000 || this.reflects(f)));
    if (!blockers.length || this.state.turn === 1) return BLOCK;
    if (c.code === C.typhon && this.normalBoard && this.hasSpiralInteraction() && !this.pacifis &&
      this.stocked(C.metaverse) && this.available(C.pacifis) &&
      this.board.some(x => !!((x.position ?? ATTACK) & ATTACK) && this.safeBattle(x))) return BLOCK;
    const liveBattle = this.normalBoard && this.p.choices?.some(o => o.label === L.activate && o.card?.code === C.battle);
    const livePower = this.normalBoard && this.p.choices?.some(o => o.label === L.activate && o.card?.code === C.power);
    const liveSea = this.umi && this.board.some(x => this.seaBattler(x, false)) &&
      this.p.choices?.some(o => o.label === L.activate && o.card?.code === C.seaStealth && !face(o.card));
    if (blockers.every(f => liveBattle && this.removal(f, 'destroy') > 0 || livePower && this.powerOpensBattle(f) ||
      liveSea && this.removal(f, 'destroy', false) > 0 && !this.reflects(f))) return BLOCK;
    if (c.code === C.exciton) return blockers.some(x => this.removal(x, 'destroy', false) > 0) && this.excitonTrade(c) ? 267 : BLOCK;
    if (c.code !== C.typhon && blockers.length > 1) return BLOCK;
    const future = { ...c, location: MZ, position: ATTACK };
    const target = rank(blockers, f => this.extraRemovalValue(f, c.code))[0];
    if (target.score < 80) return BLOCK;
    const remaining = this.foes.filter(f => f !== target.item);
    if (!this.safeBattle(future, remaining) && !(c.code === C.typhon && remaining.some(f =>
      face(f) && monsterEffect(f) && !disabled(f) && attack(f) >= 3000))) return BLOCK;
    return 241 + target.score / 6;
  }

  private reflects(c: Card) {
    if (!face(c) || disabled(c)) return false;
    if (REFLECT_DAMAGE_MONSTERS.has(c.code) || YUBEL_MONSTERS.has(c.code)) return true;
    return [18377261, 54862960, 6327734].includes(c.code) && (c.equipped || this.cards.some(e => {
      const target = e.equippedTo ?? e.equipTarget ?? this.m.equips.get(slot(e));
      return e.location === SZ && face(e) && target && slot(c) === slot(target);
    }));
  }
  private attackTargets(foes: readonly Card[] = this.foes) {
    const forced = this.foeBackrow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c))
      && this.foes.some(c => face(c) && YUBEL_MONSTERS.has(c.code));
    return forced ? foes.filter(c => face(c) && YUBEL_MONSTERS.has(c.code)) : foes;
  }
  private battlePower(c: Card) {
    return (c.position ?? ATTACK) & (DEFENSE | 8) ? Math.max(0, c.defense ?? 0) : attack(c);
  }
  private seaBattler(c: Card, requireLive = true) {
    return face(c) && attribute(c) === WATER && (c.originalLevel ?? PRINTED[c.code]?.[1] ?? level(c)) >= 5 &&
      (!requireLive || this.umi && this.live(C.seaStealth));
  }
  private equipped(c: Card, code: number) {
    return this.backrow.some(equip => {
      const target = equip.equippedTo ?? equip.equipTarget ?? this.m.equips.get(slot(equip));
      return equip.code === code && face(equip) && !disabled(equip) && target && slot(target) === slot(c);
    });
  }
  private spiralBattleBonus(attacker: Card, foe?: Card) {
    if (!this.spiralReady() || foe && (this.reflects(foe) || this.seaBattler(attacker) &&
      this.removal(foe, 'destroy', false) > 0)) return 0;
    if (!foe) return this.equipped(attacker, C.thrust) ? 105 : 0;
    const wins = this.battleValue(attacker, foe, false) > 0;
    if (!wins) return 0;
    const power = face(foe) ? this.battlePower(foe) : 1850;
    if (this.equipped(attacker, C.grip)) return 95;
    return this.equipped(attacker, C.thrust) && attack(attacker) > power ? 76 : 0;
  }
  private canBattleWithWave(attacker: Card, foe: Card) {
    if (!this.ownTurn || this.reflects(foe) || attack(attacker) <= 0 || this.m.attacked.has(slot(attacker))) return false;
    const damage = Math.max(0, (face(foe) ? this.battlePower(foe) : 2300) - attack(attacker));
    return damage <= Math.min(1200, this.state.lp[0] / 4) && !this.seaBattler(attacker);
  }

  private battleStats(attacker: Card, foe: Card): [Card, Card] {
    const borrelsword = attacker.code === C.borrelsword && face(foe) && !disabled(attacker) &&
      this.canUse(attacker) && !this.m.used.has(`${C.borrelsword}:1:${MZ}`);
    if (borrelsword) {
      const half = Math.ceil(attack(foe) / 2);
      return [{ ...attacker, attack: attack(attacker) + half }, foe.effectImmune ? foe : { ...foe, attack: half }];
    }
    const blackMist = attacker.code === C.blackMist && !disabled(attacker) && this.canUse(attacker) &&
      face(foe) && (attacker.overlays?.length ?? 0) > 0;
    if (blackMist) {
      if (foe.effectImmune) return [attacker, foe];
      const half = Math.ceil(attack(foe) / 2);
      return [{ ...attacker, attack: attack(attacker) + half }, { ...foe, attack: half }];
    }
    const boost = attacker.code === C.avramax && !disabled(attacker) && this.m.specialSlots.has(slot(foe)) ? attack(foe) : 0;
    return [{ ...attacker, attack: attack(attacker) + boost }, foe];
  }

  private battleValue(attacker: Card, foe: Card, allowWave = true, probe = false) {
    if (this.reflects(foe)) return BLOCK;
    if (this.seaBattler(attacker) && this.removal(foe, 'destroy', false) > 0) return 95 + this.battlePower(foe) / 80;
    const [projected, target] = this.battleStats(attacker, foe);
    const natural = publicBattleAttackValue(projected, target, { cards: this.cards });
    if (natural > 0) return natural;
    if (probe && !foe.code && !face(foe) && this.ownTurn && this.state.lp[0] > Math.max(2400, 4000 - attack(projected)) &&
      (attack(projected) >= 1600 || PALEO.has(attacker.code) && this.board.filter(nonEffect).length >= 2)) return 8;
    if (allowWave && this.spiralReady() && this.canBattleWithWave(attacker, foe) && this.equipped(attacker, C.wave)) return 15;
    if (!nonEffect(attacker) || !face(foe) || !((foe.position ?? ATTACK) & ATTACK)) return natural;
    const nahata = [...this.hand, ...this.grave].find(c => c.code === C.nahata && this.canUse(c) &&
      !this.m.used.has(`${C.nahata}:1:${c.location}`));
    return nahata ? publicBattleAttackValue(projected, { ...target, attack: Math.max(0, attack(target) - 1500) },
      { cards: this.cards }) : natural;
  }
  private safeBattle(c: Card, foes: readonly Card[] = this.foes, direct = !!c.direct, probe = false) {
    if (!foes.length || direct) return canSafelyAttackTarget(c, foes, x => x, direct);
    return this.attackTargets(foes).some(f => this.battleValue(c, f, true, probe) > 0);
  }
  private canAttackInBattle(c: Card, foes = this.foes, probe = true) {
    return face(c) && !!((c.position ?? ATTACK) & ATTACK) && this.safeBattle(c, foes, !!c.direct, probe);
  }
  private battleLoss(c: Card, f: Card) {
    return this.reflects(f) ? attack(c) + 600 : Math.max(0, this.battlePower(f) - attack(c)) +
      (this.battleValue(c, f) <= 0 ? this.retain(c) : 0);
  }
  private damageWhileClearing(c: Card, target: Card) {
    if (this.reflects(target)) return -1;
    if (this.seaBattler(c) && this.removal(target, 'destroy', false) > 0) return 0;
    const [attacker, defender] = this.battleStats(c, target);
    if (!target.code || attack(attacker) === 0 || publicBattleAttackValue(attacker, defender, { cards: this.cards }) <= 0) return -1;
    return (target.position ?? ATTACK) & ATTACK || this.equipped(c, C.thrust)
      ? Math.max(0, attack(attacker) - this.battlePower(defender)) : 0;
  }

  private thrustSummonAvailable() {
    return this.spiralReady() && !this.m.used.has(`${C.thrust}:0:${SZ}`);
  }

  private projectedDamage(group: readonly Card[], foes = this.foes, spiralAdded = false): number {
    const attackers = group.filter(c => !this.m.attacked.has(slot(c)) && face(c) && !!((c.position ?? ATTACK) & ATTACK));
    const canSummon = !spiralAdded && this.thrustSummonAvailable() && attackers.some(c => this.equipped(c, C.thrust));
    const spiral = { ...candidate(C.spiral, MZ, -1), position: ATTACK };
    const bodies = canSummon ? [...attackers, spiral] : attackers;
    const memo = new Map<string, number>();
    const damage = bodies.map(c => foes.map(target => this.damageWhileClearing(c, target)));
    const visit = (remaining: number, defenders: number, canAdd: boolean): number => {
      if (!remaining) return 0;
      const key = `${remaining}:${defenders}:${canAdd}`;
      const previous = memo.get(key);
      if (previous !== undefined) return previous;
      const living = foes.filter((_, i) => defenders & (1 << i));
      const targets = this.attackTargets(living);
      let best = 0;
      for (const [i, c] of bodies.entries()) {
        const bit = 1 << i;
        if (!(remaining & bit)) continue;
        const thrust = canAdd && this.equipped(c, C.thrust);
        const rest = remaining ^ bit;
        const follow = (dealt: number, left: number) => thrust && dealt * this.m.damageScale > 0
          ? visit(rest | 1 << attackers.length, left, false) : visit(rest, left, canAdd);
        if (!defenders || c.direct) best = Math.max(best, attack(c) + follow(attack(c), defenders));
        for (const [j, target] of foes.entries()) {
          if (!(defenders & (1 << j)) || !targets.includes(target) || damage[i][j] < 0) continue;
          const dealt = c === spiral && !((target.position ?? ATTACK) & ATTACK) &&
            !(this.seaBattler(c) && this.removal(target, 'destroy', false) > 0)
            ? Math.max(0, attack(c) - this.battlePower(target)) : damage[i][j];
          best = Math.max(best, dealt + follow(dealt, defenders ^ (1 << j)));
        }
      }
      memo.set(key, best);
      return best;
    };
    return visit((1 << attackers.length) - 1, (1 << foes.length) - 1, canSummon);
  }

  private closesBattle(attacker: Card, target: Card) {
    const damage = this.damageWhileClearing(attacker, target);
    if (damage < 0) return false;
    const rest = this.board.filter(c => face(c) && slot(c) !== slot(attacker));
    const added = damage * this.m.damageScale > 0 && this.equipped(attacker, C.thrust) && this.thrustSummonAvailable();
    if (added) rest.push({ ...candidate(C.spiral, MZ, -1), position: ATTACK });
    return (damage + this.projectedDamage(rest, this.foes.filter(c => slot(c) !== slot(target)), added)) *
      this.m.damageScale >= this.state.lp[1];
  }

  private attackTargetValue(attacker: Card, target: Card) {
    const value = this.battleValue(attacker, target, true, true);
    return value > 0 ? value + this.spiralBattleBonus(attacker, target) + Number(this.closesBattle(attacker, target)) * 300 : value;
  }
  private hasLethal() {
    return this.ownTurn && this.state.turn > 1 && this.state.phase !== MP2 &&
      this.projectedDamage(this.board.filter(face)) * this.m.damageScale >= this.state.lp[1];
  }
  private extraLethal(c: Card) {
    if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1 || this.hasLethal()) return 0;
    const lp = this.state.lp[1];
    if (c.code === C.catShark) {
      if (this.m.lodeLock || this.live(C.skillDrain) || !this.canUse({ ...c, location: MZ })) return 0;
      const pair = this.board.filter(x => level(x) === 2 && !(type(x) & XYZ) && face(x)).sort((a, b) => attack(a) - attack(b));
      if (pair.length < 2) return 0;
      const rest = this.board.filter(x => !pair.slice(0, 2).includes(x));
      const target = rank(rest.filter(x => type(x) & XYZ && (x.rank ?? level(x)) <= 4),
        x => 2 * this.xyzBaseAttack(x) - attack(x))[0]?.item;
      if (!target) return 0;
      const damage = this.projectedDamage(rest.map(x => x === target
        ? { ...x, attack: 2 * this.xyzBaseAttack(x) } : x)) * this.m.damageScale;
      return damage >= lp ? damage : 0;
    }
    if (c.code === C.mannequin && this.board.filter(x => level(x) === 2 && normal(x)).length === 2 && !this.foes.length) {
      const damage = (attack(c) + this.board.filter(x => level(x) !== 2 && face(x)).reduce((n, x) => n + attack(x), 0)) * this.m.damageScale;
      return damage >= lp ? damage : 0;
    }
    return 0;
  }
  private bestPosition(c: Card) {
    if (c.code === C.bagooska) return DEFENSE;
    if (type(c) & LINK || PALEO.has(c.code) || attack(c) >= (c.defense ?? 0)) return ATTACK;
    if (this.state.turn === 1 && this.ownTurn) return DEFENSE;
    if (this.ownTurn && this.state.phase !== MP2 && this.safeBattle({ ...c, position: ATTACK })) return ATTACK;
    return this.foes.some(x => face(x) && !!((x.position ?? ATTACK) & ATTACK) && attack(x) > attack(c)) ? DEFENSE : ATTACK;
  }
  private setBackrow(c: Card) {
    if (this.backroom <= 0) return BLOCK;
    const code = c.code;
    if (this.backroom === 1 && this.umi && this.hand.some(x => x.code === C.battle || x.code === C.power) &&
      [C.battle, C.power, C.seaStealth, C.skillDrain, C.drill].every(id => id !== code)) return BLOCK;
    const copies = this.backrow.filter(x => x.code === code).length;
    if (code === C.metaverse) return !this.pacifis && !this.held(C.pacifis) && this.available(C.pacifis) ? 211 - copies * 130 : BLOCK;
    if (code === C.seaStealth) return !copies && (this.engineAccess() || this.umi || this.grave.some(isUmi)) ? 182 : BLOCK;
    if (code === C.battle || code === C.power) {
      if (!this.board.length || this.normalBoard) {
        if (!this.pacifis) return 134 - copies * 55;
        const backup = this.backrow.some(x => !face(x) && (x.code === C.battle || x.code === C.power));
        const removalShown = this.m.chains.some(e => e.controller === 1 &&
          publicEffectClearsBackrow(this.m.publicEffect(e))) ||
          [...this.foeGrave, ...this.foeBackrow].some(x => [DUSTER, C.cosmic, 5318639, 43898403].includes(x.code));
        const recovers = this.stocked(C.seaStealth);
        if (!backup && this.normalBoard) return 126 + Number(removalShown) * 40 - Number(recovers) * 24;
      }
      return BLOCK;
    }
    if (code === C.flawlessFist) return this.nonEffectBoard ||
      this.hand.some(x => normal(x) || TENYI.has(x.code)) ? 181 - copies * 50 : 61;
    if (code === C.drill && !this.hand.some(x => x.code !== C.drill && (PRIMITE.has(x.code) || normal(x))) &&
      !this.board.some(x => normal(x) && !(type(x) & TOKEN))) return 66;
    if (code === C.evenly && !this.board.length && !this.backrow.length && this.enemies.length >= 2) return BLOCK;
    if (code === C.pikaia && !this.hand.some(x => PALEO.has(x.code) && slot(x) !== slot(c))) return 24;
    if (PALEO.has(code)) {
      const live = code === C.pikaia && this.hand.some(x => PALEO.has(x.code) && slot(x) !== slot(c)) ||
        code === C.marella && !this.grave.some(x => PALEO.has(x.code)) ||
        code === C.dinomischus && this.hand.some(x => slot(x) !== slot(c) && this.discardCost(x, code) <= 40);
      return 137 + Number(live) * 32 - copies * 55;
    }
    if (type(c) & TRAP) return 140 - copies * 44;
    if ([C.drill, C.roar, C.cosmic].some(id => id === code)) return 121 - copies * 54;
    return BLOCK;
  }

  private command() {
    const options = this.p.choices ?? [];
    const order = rank(options, o => {
      const card = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: return 0;
        case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.battle: {
          if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return BLOCK;
          if (this.board.some(c => this.canAttackInBattle(c))) return this.hasLethal() ? 350 : 255;
          return this.held(C.evenly) && !this.board.length && !this.backrow.length && this.enemies.length >= 2 ? 178 : BLOCK;
        }
        case L.activate: case L.chain:
          return card ? this.activation(card, description(o)) : this.fail('activation has no card');
        case L.normal: return card ? this.normalSummon(card) : this.fail('normal summon has no card');
        case L.special:
          return card ? this.specialSummon(card) - 58 * this.m.taxFor(card.location) : this.fail('special summon has no card');
        case L.attack: {
          if (!card) this.fail('attack has no card');
          if (!this.canAttackInBattle(card)) return BLOCK;
          const value = card.direct || !this.foes.length ? attack(card) / 25 + this.spiralBattleBonus(card) :
            Math.max(...this.attackTargets().map(f => this.attackTargetValue(card, f)));
          return 120 + value - attack(card) / 100;
        }
        case L.repos:
          if (!card) this.fail('position change has no card');
          if (!this.ownTurn || this.state.phase !== MP1 || this.state.turn <= 1 ||
            ((card.position ?? ATTACK) & ATTACK) || !this.canAttackInBattle({ ...card, position: ATTACK })) return BLOCK;
          return !face(card) && !normal(card) && this.hasSpiralInteraction() ? BLOCK : this.hasLethal() ? 205 : 247;
        case L.setSpell: return card ? this.setBackrow(card) : this.fail('spell set has no card');
        case L.setMonster:
          if (!card) this.fail('monster set has no card');
          return !this.board.length && this.foes.length > 0 && !this.engineAccess() && normal(card) &&
            guardNormalSummon(card.code, level(card)) === undefined && (card.defense ?? 0) >= 1800 ? 50 : BLOCK;
        default: return this.fail(`unrecognized native command ${o.label}`);
      }
    });
    const mandatory = order.filter(x => x.item.card?.forced);
    if (this.p.forced && !mandatory.length) this.fail('forced chain missing mandatory candidates');
    const lethalBattle = this.hasLethal() ? order.find(x => x.item.label === L.battle && x.score > 0) : undefined;
    const clearVisibleBattleTrap = lethalBattle && order.find(({ item, score }) => score > 0 && item.label === L.activate &&
      (item.card?.code === DUSTER || item.card?.code === C.cosmic) &&
      this.foeBackrow.some(c => c.code && type(c) & TRAP && this.removal(c, 'banish') >= 65));
    const beforeBattle = !lethalBattle && this.ownTurn && this.state.phase === MP1 && order[0]?.item.label === L.battle
      ? order.find(({ item, score }) => score > 0 && (item.label === L.normal || item.label === L.special ||
        item.label === L.repos || item.card && (item.label === L.activate && MAIN_PREPARATION.has(item.card.code) ||
          item.label === L.setSpell && PRE_BATTLE_SETS.has(item.card.code) && !this.hasLethal())))
      : undefined;
    let best = mandatory[0] ?? clearVisibleBattleTrap ?? lethalBattle ?? beforeBattle ?? order[0];
    if (!best) this.fail('empty command prompt');
    let required = '';
    if (best.score < 0 && !mandatory.length) {
      const battle = this.p.opcode === 11 && order.find(x => x.item.label === L.battle);
      if (battle) {
        best = battle;
        required = 'Required battle phase';
      } else if (this.p.opcode === 10) {
        const attacks = order.filter(x => x.item.label === L.attack && x.item.card);
        const least = rank(attacks, ({ item }) => -Math.min(...this.foes.map(f => this.battleLoss(this.detail(item.card!), f))))[0];
        if (!least) this.fail('no legal attack or phase transition');
        best = least.item;
        required = 'Required attack · minimize projected loss';
      } else this.fail('no scored command or legal pass');
    }
    const choice = best.item;
    const c = choice.card ? this.detail(choice.card) : undefined;
    if (c) {
      this.m.lastSelection = undefined;
      const kind = choice.label === L.attack ? 'attack' : choice.label === L.special || choice.label === L.normal ? 'summon' :
        choice.label === L.setSpell || choice.label === L.setMonster ? 'set' : 'activate';
      this.m.intent = { kind, card: c, desc: description(choice) };
      if (kind === 'attack') this.m.lastAttacker = c;
    } else if (this.p.opcode !== 16) this.m.intent = undefined;
    const skippedBattle = choice.label === L.end && this.p.opcode === 11 && this.ownTurn &&
      this.state.turn > 1 && this.state.phase === MP1 && this.board.some(x => face(x) && attack(x) > 0) ?
      options.some(o => o.label === L.battle) ? ' · no favorable attack' : ' · battle phase not offered' : '';
    return this.emit({ value: choice.value }, `${required || choice.label}${c ? ' ' + nameOf(c.code) : skippedBattle}`, c?.code);
  }

  private source(): Source {
    const resolving = this.m.chains.find(c => c.chainIndex === this.m.solving);
    if (resolving) return { code: resolving.code, desc: resolving.desc, opponent: resolving.controller === 1 };
    const explicit = resolvePromptCardCode(this.p);
    if (explicit) return { code: explicit, desc: this.p.description ?? this.m.intent?.desc ?? 0, opponent: this.p.card?.controller === 1 };
    const intent = this.m.intent;
    if (intent && intent.kind !== 'attack') return { code: intent.card.code, desc: intent.desc };
    const desc = this.p.description ?? 0;
    return { code: names.has(desc >>> 4) ? desc >>> 4 : 0, desc };
  }

  private yesNo() {
    const p = this.p;
    const source = this.source(), desc = p.description ?? source.desc;
    const code = resolvePromptCardCode(p) || (names.has(desc >>> 4) ? desc >>> 4 : source.code);
    const effect = effectIndex(code, desc);
    const arkReplacement = p.opcode === 12 && code === C.ark && desc === 96;
    const replay = p.opcode === 13 && desc === BATTLE_REPLAY;
    const ownEffect = !source.opponent || p.card?.controller === 0;
    const pending = this.m.chains.findLast(e => e.controller === 0 && e.code === code && !e.resolved);
    const card = p.card ? this.detail({ ...p.card, code }) : this.cards.find(c => c.controller === 0 && c.code === code &&
      (!pending || c.location === pending.location && c.sequence === pending.sequence)) ??
      (code ? candidate(code, pending?.location ?? MZ, pending?.sequence) : undefined);
    let yes = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies.length > 0, foeGyLength: this.foeGrave.length,
    });
    if (replay) {
      const last = this.m.lastAttacker;
      const current = last && this.board.find(c => c.code === last.code && slot(c) === slot(last));
      yes = !!current && this.canAttackInBattle(current);
    } else if (arkReplacement) {
      const instance = card && this.board.find(c => c.code === code && slot(c) === slot(card));
      const ark = p.card ? card : instance;
      // A native replacement prompt already checked the cost if no overlay list was exposed.
      yes = !!ark && ark.controller === 0 && ark.location === MZ && !disabled(ark) && (ark.overlays?.length ?? 1) > 0;
    } else if (ownEffect && code === C.drill && (effect === 1 || card?.location === GY)) {
      yes = this.backroom > 0;
    } else if (ownEffect && p.opcode === 12 && desc === NATIVE_TRIGGER_CONFIRM && card &&
      (card.location === HAND || card.location === GY) && (code === C.shthana || code === C.nahata)) {
      yes = !disabled(card) && this.canUse(card) && (code === C.shthana ?
        this.room && !this.m.noSpecial : !this.m.battle || this.tenyi(card, 1) > 0);
    } else if (ownEffect && p.opcode === 13) {
      if (code === C.seaStealth && effect === 0)
        yes = !this.pacifis && [...this.hand, ...this.grave].some(x => x.code === C.pacifis);
      if (code === C.drill && effect === 0) yes = false; // The on-field condition waives the optional reveal.
      if (code === C.roar && effect === 0) yes = !this.board.length && this.room && !this.m.noSpecial;
      if (code === C.songs && effect === 2) yes = [C.songs, C.purge, C.impulse].some(id => this.available(id));
      if (code === C.thrust && effect === 1) yes = this.foes.some(c => face(c) && !this.reflects(c) &&
        (c.position ?? ATTACK) & ATTACK && (c.defense ?? 0) < attack(c));
      if (code === C.shthana && effect === 2) yes = this.bestRemoval('destroy', this.foes, false) > 0;
      if ((code === C.phoenix || code === C.unicorn) && effect === 1) yes = !this.m.drawLocked && this.deck.length > 0;
      if (code === C.bident && effect === 2) yes = this.bestRemoval('destroy', this.foeBackrow) > 0;
      if (code === C.trident && effect === 3) yes = this.bestRemoval() > 0;
      if (code === C.tripleBurst && effect === 2)
        yes = this.room && this.hand.some(c => race(c) === 0x2000 && level(c) <= 4 && (normal(c) || this.canEffectSummon()));
    }
    if (yes === undefined && ownEffect && card && (names.has(code) || GENERIC_HANDTRAPS.has(code)) &&
      (p.opcode === 12 || effect >= 0)) yes = this.activation(card, desc) > 0;
    if (yes === undefined) this.fail(`unrecognized optional effect ${nameOf(code)} description ${desc}`);
    const value = Number(yes);
    if (p.choices?.length && !p.choices.some(c => c.value === value)) this.fail('missing native yes/no response');
    if (yes && p.opcode === 12 && card && !arkReplacement) this.m.intent = { kind: 'activate', card, desc };
    return this.emit({ value }, replay ? `${yes ? 'Continue' : 'Stop'} attack after battle replay` :
      `${yes ? 'Accept' : 'Decline'} optional effect ${nameOf(code)} · description ${desc}`, code);
  }

  private option() {
    const source = this.source().code;
    const options = (this.p.choices ?? []).map(choice => {
      const raw = choice.descriptionId ?? (/^\d+$/.test(choice.label) ? Number(choice.label) : NaN);
      if (!Number.isInteger(raw) || raw < 0 || raw > 0xffffffff) this.fail('option without a native description ID');
      const desc = artworkDescription(raw);
      return { choice, desc, code: desc >>> 4, effect: desc & 15 };
    });
    if (!options.length) this.fail('empty option prompt');
    const exact = (code: number, indices: readonly number[]) => options.every(x => x.code === code && indices.includes(x.effect));
    const select = (code: number, effects: readonly number[]) => effects
      .map(effect => options.find(x => x.code === code && x.effect === effect)).find(x => x !== undefined);
    let pick: typeof options[number] | undefined;
    if (source === C.metaverse && options.every(x => [1190, 1150].includes(x.desc))) {
      pick = options.find(x => x.desc === (this.pacifis ? 1190 : 1150)) ?? options[0];
    } else if (exact(C.extravagance, [0, 1]) || exact(C.prosperity, [0, 1])) {
      const keepExtra = this.extra.filter(x => x.code === C.catShark || x.code === C.monk).length > 0;
      pick = select(options[0].code, keepExtra || source === C.prosperity && this.engineAccess() ? [0, 1] : [1, 0]);
    } else if (exact(C.dugares, [0, 1, 2])) {
      pick = select(C.dugares, this.board.some(c => this.doubleDamage(c)) ? [2, 0, 1] : [0, 2, 1]);
    } else if (source === C.tactics && options.every(x => [1190, 1153].includes(x.desc))) {
      pick = options.find(x => x.desc === (this.m.lastSelection && type(this.m.lastSelection) & TRAP ? 1153 : 1190)) ?? options[0];
    } else if (options.every(x => names.has(x.code)) && new Set(options.map(x => x.code)).size > 1) {
      pick = rank(options, x => this.activation(this.cards.find(c => c.controller === 0 && c.code === x.code) ??
        candidate(x.code, MZ), x.desc))[0].item;
    }
    if (!pick) this.fail(`unrecognized option for ${nameOf(source)} [${options.map(x => x.desc).join(', ')}]`);
    return this.emit({ value: pick.choice.value }, `Choose ${nameOf(source || pick.code)} mode ${pick.desc}`, source || pick.code);
  }

  private lookupValue(c: Card, source: number, hint: number): number {
    const id = c.code;
    const copies = this.hand.filter(x => x.code === id).length + this.backrow.filter(x => x.code === id).length;
    if (source === C.pacifis) {
      if (EQUIPS.has(id)) {
        const match = this.equipWorth(id) > 0;
        const lethal = match && id === C.grip && this.foes.length === 1 &&
          this.board.some(x => normal(x) && attack(x) + 500 > this.battlePower(this.foes[0]) &&
            (attack(x) + 500 - this.battlePower(this.foes[0])) * this.m.damageScale + 1000 >= this.state.lp[1]);
        return lethal ? 370 : match ? 195 : 45;
      }
      if (id === C.battle) return 300 - copies * 100 + (this.foeBackrow.length > 0 ? 25 : 0);
      if (id === C.power) return 285 - copies * 100 + (this.foes.some(monsterEffect) ? 35 : 0);
      return 10;
    }
    if (source === C.lode || source === C.beryl) {
      if (id === C.drill) {
        const reveal = this.hand.some(x => normal(x) || PRIMITE.has(x.code) && x.code !== C.lode) ||
          this.board.some(x => normal(x) && !(type(x) & TOKEN));
        return 320 + (reveal ? 45 : 0) - copies * 115;
      }
      if (id === C.lode) return this.live(id) || this.held(id) ? 115 : 300;
      if (id === C.roar) return 223 - copies * 75 + (!this.board.length && this.pacifis && this.state.lp[0] > 2700 ? 25 : 0);
      if (id === C.beryl) return this.pacifis || this.hand.some(normal) ? 120 : 218;
    }
    if (source === C.marella && hint === H.send) {
      return this.marellaValue(c);
    }
    if (hint === H.summon || source === C.unexpected || source === REBORN || source === C.flawlessFist) {
      if (monsterEffect(c) && (this.m.pacifisLock || this.pacifis)) return BLOCK;
      const fromDeck = c.location === DECK ? 15 : 0;
      const water = attribute(c) === WATER && this.stocked(C.seaStealth) ? 35 : 0;
      const taxPenalty = this.m.taxFor(c.location) * 90;
      return (normal(c) ? 130 : 0) + attack(c) / 20 + water + fromDeck - taxPenalty;
    }
    if (id === C.pacifis) return this.pacifis || this.held(id) ? 80 : 390;
    if (id === C.terraforming || id === C.metaverse) return this.engineAccess() ? 40 : 310;
    if (id === C.lode) return this.live(id) || this.held(id) ? 42 : 300;
    if (id === C.seaStealth) return this.stocked(id) ? 60 : this.engineAccess() ? 250 : 125;
    if (id === C.battle || id === C.power) return (this.engineAccess() ? 220 : 85) - copies * 80;
    if (id === C.raigeki || id === DUSTER) return (id === DUSTER ? this.foeBackrow : this.foes).length >= 2 ? 267 : 62;
    if (normal(c) && level(c) <= 4) return (this.hand.some(normal) ? 85 : 195) + attack(c) / 80;
    if (type(c) & TRAP) return 145 - copies * 52 + ([C.purge, C.impulse, C.songs, C.imperm].some(x => x === id) ? 30 : 0);
    return 40 + this.retain(c) / 4;
  }

  private material(c: Card, source: number) {
    if (c.controller === 1) return 200 + this.removal(c, 'send', false);
    if (source === C.monk) return TENYI.has(c.code) ? 260 - this.retain(c) : BLOCK;
    const guard = guardBossCostScore(c, source, isBoss);
    if (guard !== undefined) return guard;
    if (source === C.catShark || source === C.blackMist || source === C.mannequin || source === C.spiderGuardian)
      return level(c) === 2 && PALEO.has(c.code) ? this.paleoMaterial(c) : 120 - this.retain(c);
    return 220 - this.retain(c) + (type(c) & TOKEN ? 60 : 0);
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean): number {
    const id = source.code;
    if (material) return this.material(c, id);
    if (source.opponent) return c.controller === 0 ? 160 - this.retain(c) : 100 + this.removal(c);
    if (id === C.roar && hint === H.banish) {
      const base = this.m.lastSelection;
      return c.controller === 1 ? 180 + this.removal(c, 'banish', false) : base ? BLOCK : this.roarBase(c);
    }
    if (id === C.roar && c.controller === 0 && (c.location === GY || c.location === MZ)) return this.roarBase(c);
    if (id === C.catShark) return c.location & OVERLAY || hint === H.detach
      ? 220 - this.retain(c) - (attribute(c) === WATER ? 80 : 0) : this.catBoost(c);
    if (hint === H.detach || c.location & OVERLAY) return 200 - this.retain(c);
    if (hint === H.discard) return 220 - this.discardCost(c, id);
    if (id === C.shthana && hint === H.destroy) return c.controller === 1 && c.location === MZ ?
      this.removal(c, 'destroy', false) + this.neededRemoval(c) : BLOCK;
    if (id === C.seaStealth) {
      if (hint === H.banish || c.location === MZ && c.controller === 0)
        return 245 - this.retain(c) - Number(!!(type(c) & TOKEN) || PALEO.has(c.code)) * 65 -
          Number(this.seaBattler(c) && this.battlePhase) * 55 +
          Number(!(type(c) & TOKEN) && !PALEO.has(c.code) && this.frame.chains.some(e =>
            e.owner === 1 && this.threatens(e, c))) * 165;
      if (c.code === C.pacifis) return c.location === GY ? 350 : 340;
    }
    if (id === C.drill) {
      if (c.location === HAND && c.controller === 0) return 220 - this.retain(c);
      if (field(c) && c.controller === 1) return this.drillTarget(c);
    }
    if (id === C.olenoides && c.controller === 1 && c.location === SZ) return this.removalTarget(c, 'destroy');
    if (id === C.dinomischus && c.controller === 1 && field(c)) {
      const effect = this.frame.chains.findLast(e => this.targetOf(e, c) && !e.disabled);
      return this.removalTarget(c, 'banish') + this.neededRemoval(c) + (effect && this.threatensBackrow(effect) ? 35 : 0);
    }
    if ((id === C.battle || id === C.power) && c.controller === 0) {
      if (EQUIPS.has(c.code)) return (this.equipTempo(c.code) ? 220 : 90) + (c.location === GY ? 15 : 0);
      if (c.location === MZ && normal(c)) return this.equipTarget(c);
    }
    if (EQUIPS.has(id) && c.controller === 0 && c.location === MZ) return this.equipTarget(c, id);
    if (c.controller === 1 && field(c)) {
      if (id === C.battle && hint === H.destroy && this.state.phase <= STANDBY) {
        const enemy = this.frame.chains.findLast(e => e.owner === 1 && !e.disabled);
        if (enemy && this.earlyBattleTarget(c, enemy)) return 300 + this.removalTarget(c, 'destroy');
      }
      if ([C.power, C.imperm, C.lostWind, C.aggregator].some(x => x === id)) return this.negate(c) +
        (id === C.power ? this.neededRemoval(c) + Number(this.powerOpensBattle(c)) * 55 : 0);
      if (id === C.canadia) return this.canadiaValue(c);
      if (id === C.typhon || id === C.castel || id === C.ark)
        return id === C.castel && effectIndex(id, source.desc) === 0 ? this.castelFlipValue(c) : this.extraRemovalValue(c, id);
      const mode = hint === H.banish || id === C.dinomischus || id === C.cosmic ? 'banish' :
        hint === H.bounce || [C.vishuda, C.typhon, C.castel, C.unicorn].some(x => x === id) ? 'return' :
          id === C.ark ? 'send' : 'destroy';
      return this.removalTarget(c, mode) + this.neededRemoval(c);
    }
    if (id === C.direWolf && c.controller === 0 && c.location === MZ) return 210 - this.retain(c);
    if (id === C.typhon && c.controller === 0 && c.location === MZ) return -150 - this.retain(c);
    if (c.location === HAND && [C.pikaia, C.charity, C.dinomischus, C.phoenix, C.unicorn, C.shaman].some(x => x === id))
      return 220 - this.discardCost(c, id);
    if (c.location === EXTRA && (hint === H.banish || id === C.prosperity))
      return 200 - this.retain(c) - (c.code === C.monk || c.code === C.catShark ? 95 : 0);
    if (id === C.beryl && hint === H.send)
      return (this.grave.some(x => x.code === c.code) ? 130 : 230) + attack(c) / 35;
    if (c.location === DECK || c.location === EXTRA || hint === H.add || hint === H.set || hint === H.summon ||
      [C.lode, C.roar, C.spiderGuardian, C.spiderShark, C.missus, C.shaman, C.anemone, REBORN].some(x => x === id))
      return this.lookupValue(c, id, hint);
    if (id === C.dugares && c.controller === 0 && c.location === MZ)
      return attack(c) + Number(this.doubleDamage(c)) * 5000;
    if (c.controller === 0 && [H.banish, H.destroy, H.send, H.release].some(x => x === hint)) return 190 - this.retain(c);
    if (c.location === GY && c.controller === 1) return this.removal(c, 'banish');
    return this.lookupValue(c, id, hint);
  }

  private roarBase(c: Card) {
    const gain = Math.max(0, ...this.foes.filter(x => attack(x) < attack(c)).map(x => this.removal(x, 'banish', false)));
    return gain * 2 + attack(c) / 50;
  }

  private equipTarget(c: Card, code?: number) {
    const vulnerable = this.foes.length && !this.safeBattle(c) ? -70 : 0;
    const defensive = (c.position ?? ATTACK) & ATTACK ? 25 : 0;
    const opensBattle = code === C.grip && this.ownTurn && this.state.phase === MP1 && this.readyToAttack(c) &&
      this.attackTargets().some(f => !this.reflects(f) && this.battleValue(c, f, false) <= 0 &&
        this.battleValue({ ...c, attack: attack(c) + 500 }, f, false) > 0 &&
        !this.board.some(x => slot(x) !== slot(c) && this.canAttackInBattle(x, [f], false)));
    return attack(c) / 12 + defensive + vulnerable + Number(opensBattle) * 145 -
      (c.code === C.spiral && this.spiralReady() ? 25 : 0);
  }

  private selection() {
    const p = this.p, source = this.source(), hint = Number(p.hint) || this.m.hint;
    if (!Array.isArray(p.cards)) this.fail('selection has no native card list');
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 ||
      p.opcode === 15 && max < min || p.opcode === 26 && max > 0 && selected.length > max)
      this.fail('invalid native selection bounds');
    const attacker = this.m.lastAttacker;
    if (p.opcode === 15 && attacker && (hint === H.attack || !source.code) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.m.chains.length, min, max, pool)) {
      const current = this.board.find(c => slot(c) === slot(attacker) && c.code === attacker.code);
      if (!current) this.fail('battle target prompt has no live attacker');
      const legalTargets = this.attackTargets(pool);
      const best = rank(pool, c => legalTargets.includes(c) ? this.attackTargetValue(current, c) : BLOCK)[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${nameOf(best.item.code)} for ${nameOf(current.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', current.code);
      const least = rank(pool, c => -this.battleLoss(current, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack target ${nameOf(least.item.code)} · minimize damage`, least.item.code);
    }
    if (p.opcode === 15 && hint === H.fieldFirst && p.cancelable && source.code === REBORN &&
      pool.every(c => c.controller === 1 || monsterEffect(c)) && this.grave.some(normal))
      return this.emit({ cancel: true }, 'Expand legal Reborn targets to own Normal Monsters', source.code);

    const recognizedMaterial = isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, NO_FUSION_EFFECTS);
    const arkTarget = source.code === C.ark && this.m.intent?.kind !== 'summon';
    const material = p.opcode === 20 || !arkTarget && MATERIAL_HINTS.has(hint) && pool.some(c => field(c)) ||
      recognizedMaterial && this.m.intent?.kind === 'summon';
    if (!source.code && !hint && !material) this.fail('unrecognized selection source and hint');
    const score = (c: Card) => this.selectionScore(c, source, hint, material);
    const wolfSecondTarget = source.code === C.direWolf && hint === H.destroy && this.m.lastSelection?.location === MZ;
    const graveBattle = source.code === C.battle && hint !== H.destroy && (effectIndex(C.battle, source.desc) === 0 ||
      this.m.intent?.card.code === C.battle && this.m.intent.card.location === GY);
    const opponentRemoval = !source.opponent && !material && !graveBattle && (wolfSecondTarget ||
      FIELD_REMOVAL.has(source.code) && (hint === H.destroy || pool.some(field)));
    const equipBody = !source.opponent && EQUIPS.has(source.code) && hint === H.equip && pool.every(c => c.location === MZ);
    const order = rank(pool, score).filter(({ item }) =>
      (!equipBody || item.controller === 0) && (!opponentRemoval ||
        item.controller === 1 && field(item) && (!BACKROW_REMOVAL.has(source.code) || item.location === SZ || !!(type(item) & TRAP))));
    const reason = `${material ? 'Materials' : 'Selection'} for ${nameOf(source.code)} · hint ${hint || 'none'}`;
    const describe = (c: Card) => `${c.controller === 0 ? 'own' : 'opponent'} ${nameOf(c.code)}`;
    if (p.opcode === 26) {
      if (p.finishable) return this.emit({ cancel: true }, `Finish ${reason} · ${selected.length} selected`, source.code);
      const best = order[0];
      if (!best) this.fail(`no candidate for ${reason}`);
      this.m.lastSelection = best.item;
      return this.emit({ indices: [best.index] }, `${reason} · pick ${describe(best.item)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const groups = new Map<number, { indices: number[]; score: number }>([[0, { indices: [], score: 0 }]]);
      for (const [index, c] of pool.entries()) {
        for (const [value, group] of [...groups]) {
          if (group.indices.length >= max) continue;
          const weight = Math.min(min, value + (c.tribute ?? 1));
          const proposal = { indices: [...group.indices, index], score: group.score + score(c) };
          const old = groups.get(weight);
          if (!old || proposal.indices.length < old.indices.length ||
            proposal.indices.length === old.indices.length && proposal.score > old.score) groups.set(weight, proposal);
        }
      }
      const best = groups.get(min);
      if (!best) this.fail(`no tribute combination reaches release value ${min}`);
      return this.emit({ indices: best.indices }, `${reason} · ${best.indices.map(i => describe(pool[i])).join(', ')}`, source.code);
    }
    if (opponentRemoval && order.length < min) this.fail(`no legal opposing target for ${nameOf(source.code)}`);
    if (order.length < min || min > 63) this.fail(`insufficient candidates for ${reason}`);
    const beneficial = source.code === C.cookySynchro || source.code === C.lollipoSynchro || source.code === C.cupsySynchro;
    const count = beneficial ? Math.max(min, Math.min(max, order.filter(x => x.score > 0).length)) : min;
    const picks = order.slice(0, count);
    if (picks.length === 1) this.m.lastSelection = picks[0].item;
    return this.emit({ indices: picks.map(x => x.index) },
      `${reason} · ${picks.map(x => describe(x.item)).join(', ') || 'choose none'}`, picks[0]?.item.code);
  }

  private places() {
    const source = this.source().code;
    const count = this.p.count === 0 ? 1 : this.p.count ?? 1;
    const order = rank(this.p.places ?? [], place => {
      if (place.controller !== 0 && place.controller !== 1 || place.location !== MZ && place.location !== SZ ||
        !Number.isInteger(place.sequence) || place.sequence < 0 || place.sequence >= (place.location === MZ ? 7 : 8))
        this.fail('malformed native place');
      const center = 8 - Math.abs(place.sequence - 2);
      if (this.p.opcode === 24) return Number(place.controller === 1) * 100 + Number(place.location === MZ && place.sequence < 5) * 30 + center;
      if (place.controller === 1) return -50 + center;
      if (place.location === SZ && place.sequence === 5 && source === C.pacifis) return 100;
      if (place.location === MZ && place.sequence >= 5) return (PRINTED[source]?.[0] ?? 0) & LINK ? 70 : 4;
      const negated = place.location === SZ && place.sequence < 5 && this.m.impermColumns.has(place.sequence);
      const mirrored = place.location === SZ && place.sequence < 5 && this.foeBackrow.some(c => c.sequence === 4 - place.sequence && !face(c));
      return center - (negated ? 120 : 0) - (mirrored ? 20 : 0);
    });
    if (!Number.isInteger(count) || count < 1 || count > order.length || new Set(order.map(x => slot(x.item))).size !== order.length)
      this.fail(`need ${count} distinct offered places`);
    const picks = order.slice(0, count);
    return this.emit({ indices: picks.map(x => x.index) }, `Choose native zone(s) ${picks.map(x => slot(x.item)).join(', ')}`, source);
  }

  private position() {
    const id = resolvePromptCardCode(this.p);
    const intent = this.m.intent?.card;
    const c = PALEO.has(id) || id === C.statue ? candidate(id, MZ) :
      this.p.card ? this.detail(this.p.card) : intent?.code === id ? intent : candidate(id, MZ);
    const wanted = this.bestPosition(c);
    const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(pos => this.p.choices?.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal battle position');
    return this.emit({ value }, `Position ${value} for ${nameOf(id)}`, id);
  }

  private sum() {
    const p = this.p, target = p.target, mode = p.mode ?? 0;
    if (target === undefined || !Number.isInteger(target) || target <= 0 || mode !== 0 && mode !== 1)
      this.fail('malformed native sum');
    if (!Array.isArray(p.cards)) this.fail('material sum has no native candidates');
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const pool = p.cards.map(c => this.detail(c));
    const max = Math.min(63 - mandatory.length, mode === 1 ? pool.length : (p.max || pool.length));
    const min = p.min ?? 0, source = this.source().code;
    if (!Number.isInteger(min) || min < 0 || !Number.isInteger(max) || max < 0) this.fail('invalid material sum bounds');
    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0:0:0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      const fixed = index < mandatory.length;
      const parameter = (c.parameter ?? level(c)) >>> 0;
      const low = parameter & 0x80000000 ? parameter & 0x7fffffff : parameter & 0xffff;
      const high = parameter & 0x80000000 ? low : (parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.total + value, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const score = g.score + (fixed ? 0 : this.material(c, source));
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

  private declareCard() {
    const source = this.source();
    const pool = source.code === C.roar ? (!this.board.length ? this.deck : this.board.filter(normal)) :
      [...this.deck, ...this.hand, ...this.grave];
    const byIdentity = new Map(pool.filter(c => normal(c) && !(type(c) & TOKEN) &&
      !(source.code === C.roar && c.location === MZ && !face(c))).map(c => [c.code, c]));
    const announced = this.p.announceCards ?? [...byIdentity.values()];
    const offered = announced.filter(c => c.code > 0 && (!c.alias || c.alias === c.code) && this.matchesDeclaration(c, this.p.filters ?? []));
    const best = rank(offered, c => {
      const own = byIdentity.get(artworkCode(c.code));
      if (!source.opponent && [C.lode, C.roar].some(id => id === source.code)) return own ?
        attack(own) + (this.pacifis && own.code === C.spiral && this.stocked(C.seaStealth) ? 100 : 0) : BLOCK;
      return this.foes.some(x => x.code === artworkCode(c.code)) ? 250 + attack(this.detail(c)) / 30 :
        this.foeGrave.some(x => x.code === artworkCode(c.code)) ? 140 : own ? 50 : 0;
    })[0];
    if (!best || best.score < 0) this.fail(`no declarable card for ${nameOf(source.code)}`);
    return this.emit({ value: best.item.code }, `Declare physical card ${nameOf(artworkCode(best.item.code))}`, artworkCode(best.item.code));
  }

  private matchesDeclaration(c: Card, filters: readonly number[]) {
    if (!filters.length) return true;
    const stack: number[] = [];
    const pop = () => stack.pop() ?? this.fail('announcement filter stack underflow');
    for (const op of filters) {
      if (op >= 0x40000000 && op <= 0x40000005) {
        const b = pop(), a = pop();
        if (op === 0x40000003 && (!b || a === -2147483648 && b === -1)) this.fail('invalid division in announcement filter');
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
      } else if (op >= 0x40000102 && op <= 0x40000104) stack.push(Number(!!(pop() & [type(c), race(c), attribute(c)][op - 0x40000102])));
      else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  private flags() {
    const count = this.p.count ?? 1;
    const valueOf = this.p.opcode === 140 ? race : attribute;
    const order = rank(this.p.choices ?? [], o =>
      this.foes.filter(c => face(c) && valueOf(c) & o.value).length * 18 +
      this.board.filter(c => face(c) && valueOf(c) & o.value).length * 9);
    if (!Number.isInteger(count) || count < 1 || order.length < count) this.fail('missing native race or attribute options');
    return this.emit({ indices: order.slice(0, count).map(x => x.index) },
      `Declare ${this.p.opcode === 140 ? 'race' : 'attribute'}`, this.source().code);
  }

  private counters() {
    const count = this.p.count;
    const cards = this.p.cards?.map(c => this.detail(c));
    if (!cards || count === undefined || !Number.isInteger(count) || count < 0 ||
      cards.some(c => !Number.isInteger(c.available) || c.available! < 0)) this.fail('invalid counter request');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const e of rank(cards, c => c.controller === 1 ? 250 + this.removal(c, 'send') : 180 - this.retain(c))) {
      counts[e.index] = Math.min(remaining, e.item.available!);
      remaining -= counts[e.index];
    }
    if (remaining) this.fail('offered counter capacities cannot meet the requested total');
    return this.emit({ counts }, `Allocate ${count} native counters`);
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    const validCard = (c: Card) => c && Number.isInteger(c.code) && c.code >= 0 &&
      (c.controller === 0 || c.controller === 1) && Number.isInteger(c.location) && Number.isInteger(c.sequence);
    if ([this.p.cards, this.p.selected, this.p.mandatory].some(pool =>
      pool !== undefined && (!Array.isArray(pool) || !pool.every(validCard))) ||
      this.p.card && !validCard(this.p.card)) this.fail('malformed native card candidates');
    const choices = this.p.choices ?? [];
    if (!Array.isArray(choices) || choices.some(c => !c || !Number.isInteger(c.value) || typeof c.label !== 'string' ||
      c.card && !validCard(c.card)) ||
      new Set(choices.map(c => c.value)).size !== choices.length) this.fail('malformed native choices');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const pool = this.p.cards?.map(c => this.detail(c));
        const source = this.source().code;
        if (!pool?.length || pool.length > 64) this.fail('invalid native sort');
        const order = rank(pool, c => this.p.opcode === 21 ? this.activation(c, c.description ?? 0) :
          this.lookupValue(c, source, Number(this.p.hint) || this.m.hint));
        return this.emit({ indices: order.map(c => c.index) },
          this.p.opcode === 21 ? 'Order simultaneous chain effects' : 'Order native cards by resource value', source);
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132:
        if (!choices.some(x => x.value === 2)) this.fail('rock-paper-scissors response is missing');
        return this.emit({ value: 2 }, 'Opening rock-paper-scissors · scissors');
      case 140: case 141: return this.flags();
      case 142: return this.declareCard();
      case 143: {
        const order = rank(choices, o => this.foes.filter(c => face(c) && level(c) === Number(o.label)).length);
        if (!order.length) this.fail('no native number choices');
        return this.emit({ value: order[0].item.value }, `Declare number ${order[0].item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`PhantasmPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class PhantasmPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: PhantasmDeck;
  private readonly memory = new Memory();

  constructor(deck: PhantasmDeck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    if (!Array.isArray(history) || !Array.isArray(state.cards) ||
      !Number.isInteger(state.turn) || state.turn < 0 || !Number.isInteger(state.phase) ||
      (state.turnPlayer !== 0 && state.turnPlayer !== 1) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(Number.isFinite))
      throw new Error('PhantasmPilot: invalid visible native state');
    const view = artworkView(state), prompt = view.prompt!;
    // Declarations require an original physical passcode. All other comparisons use the strategy projection.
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
      program: 'phantasm' as const, turn: m.turn, decisions: m.decisions,
      locks: {
        pacifisLock: m.pacifisLock, effectSummoned: m.effectSummoned, noSpecial: m.noSpecial, lodeLock: m.lodeLock,
        effectAttributes: m.effectAttributes, songsUntil: m.songsUntil, drawLocked: m.drawLocked,
      },
      trace: [...m.trace],
    };
  }
}
