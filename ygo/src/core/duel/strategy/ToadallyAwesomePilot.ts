import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { CardPolicy } from './SharedCardPolicy.ts';
import { zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import type { NativePrompt } from '../NativeDuelClient';
import { sourceSelectionSum } from '../SourceSelection.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectMovesFromGrave, publicFieldEffectAlreadyNegated, publicNegationTargetValue,
  publicMonsterTargetable, publicProtocolProtection, publicSelectionDetails, publicEffectSendsToGrave,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { calledEffectTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, graveInterruptionTargetValue, HAND_TRAPS, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

// Physical passcodes from the four unsided decklists. Strategy views normalize alternate art.
export const TOADALLY_CARDS = {
  lightningStorm: 14532163,
  powerFilter: 19844995,
  ennomotos: 24203749,
  ironWall: 30459350,
  gadarla: 36956512,
  ogre: 59438930,
  oceanVortex: 64233143,
  mizuchi: 72932673,
  diva: 78868119,
  threateningRoar: 91781589,
  antiMagicArrows: 97120394,
  bahamut: 440556, // 龙神鲨
  leanchoilia: 1154611, // 伯吉斯异兽·林乔利虫
  rayLancer: 1269512, // 重铠装-希望鳍条枪兵
  legendaryCity: 1280391, // 显现的传说之都
  carrot: 2311090, // 卫星闪灵·萝卜精灵
  judgeBuster: 3790062, // No.65 裁断魔人
  rollback: 6351147, // 事务回滚
  cutter: 7150545, // 切割鲨
  darkShark: 7628844, // 混沌No.32 海咬龙 鲨龙兽·海恶白煞
  swap: 9126351, // 鬼青蛙
  mirrorMage: 9396662, // 冰结界的镜魔师
  abysstrite: 9453320, // 海皇精 深渊特里忒
  dragite: 9464441, // 魔救之奇迹-巨龙晶石
  onibimaru: 9486959, // 神隐鬼火丸
  dragonGate: 9567495, // 斗龙门
  imperm: 10045474, // 无限泡影
  raigeki: 12580477, // 雷击
  penguin: 12975671, // 第一只企鹅
  jet: 13533678, // 卫星闪灵·喷流灵
  moulinGlace: 13959634, // 冰灵神 穆兰格雷斯
  ash: 14558127, // 灰流丽
  ashAlternate: 14558128, // 灰流丽
  starter: 15443125, // 卫星闪灵启辉器
  abyssrhine: 17080584, // 海皇精 深渊莱茵
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  fortress: 20145685, // 超量铠甲·要塞式
  dweller: 21044178, // 深渊的潜伏者
  neptabyss: 21565445, // 海皇子 尼普深渊王
  trapTracks: 22377092, // 沉迷陷溺
  abyssteus: 22446869, // 水精鳞-邓氏深渊鱼
  calledBy: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  utopicDracoFuture: 26973555, // 未来No.0 未来龙皇 霍普
  drill: 29095457, // 原石的穿光
  crumbleLog: 29208536, // No.45 灭亡之预言者
  spLittleKnight: 29301450, // S：P小夜骑士
  daruma: 30748475, // 魔炮战机 达磨羯磨
  mosquito: 32453837, // No.2 蚊学忍者 影蚊
  virtuousDragon: 33113958, // 海善龙
  deepSeaRepetiteur: 33467872, // 深海艺术指导
  hallucigenia: 35035481, // 伯吉斯异兽·拟油栉虫
  cambroraster: 36346532, // 伯吉斯异兽·寒武耙虾
  centaurea: 36776089, // 神骑 矢车菊圣人马
  atlantisArm: 37092104, // 亚特兰蒂斯的怪腕
  heavyInfantry: 37104630, // 海皇的重装兵
  opabinia: 37649320, // 伯吉斯异兽·欧巴宾海蝎
  atlantis: 38391684, // 龙都 亚特兰蒂斯
  armoredXyz: 39733924, // 重铠装超量
  dominus: 40366667, // 灵王的波动
  primiteRoar: 41488249, // 原石的号咆
  rageNeoDaedalus: 41570943, // 苍海龙神-尼奥泰达路斯·怒
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  gammaBurst: 42431833, // 卫星闪灵伽马暴
  xyzRemora: 43138260, // 超量印鲛
  iceBarrierWall: 43582229, // 冰结界的晶壁
  necrovalley: 47355498, // 王家长眠之谷
  primaDonna: 50793215, // 深海姬 首席女歌手
  graydleDragon: 52145422, // 灰篮龙
  shadowSquad: 53085623, // 水精鳞的深影队
  maneki: 54191698, // No.29 招财猫人偶
  gigantic: 54498517, // 巨大喷流卫星闪灵
  bigJaws: 55697723, // 浮上的大颚鲛
  lode: 56506740, // 原石的皇脉
  poseidraAbyss: 60517697, // 海皇龙神 波塞德拉·深渊
  anomalocaris: 61307542, // 伯吉斯异兽·奇虾
  elementalBurst: 61411502, // 元素爆发
  abyssShark: 61496006, // 渊鲨
  beryl: 63198739, // 原石龙 变种绿柱石龙
  atlantisVortex: 63481713, // 亚特兰蒂斯的妖涡
  readyFusion: 63854005, // 简素融合
  atlantisDaedalus: 64603351, // 亚特兰蒂斯的龙神-泰达路斯
  marrella: 64765016, // 伯吉斯异兽·马尔三叶形虫
  utopicFuture: 65305468, // 未来No.0 未来皇 霍普
  sharkDrake: 65676461, // No.32 海咬龙 鲨龙兽
  crossout: 65681983, // 抹杀之指名者
  ipMasquerena: 65741786, // I：P百变莱娜
  echoingCity: 65785782, // 呼应的传说之都
  kragen: 67557908, // No.4 猛毒刺胞 隐形水母怪
  darkKnightLancer: 67630394, // 重铠装-暗黑骑士枪兵
  gelslime: 67694706, // 魔溶生物 溶胶怪
  beaver: 68353324, // 迅捷河狸
  frogSlime: 68638985, // 蛙形史莱姆
  unveiledMail: 68663427, // 转生显形铠
  abyssLink: 69385019, // 皇者水精鳞-尼普深渊王
  ixeep: 70744296, // 虹蜥
  minstrel: 71978434, // 深海吟游诗人
  downerd: 72167543, // 扫兴书呆魔术师
  sprind: 72329844, // 卫星闪灵迅妖龙炮
  dragoons: 74311226, // 海皇的龙骑队
  abyssgaios: 74371660, // 水精鳞-撼地深渊王
  red: 75922381, // 卫星闪灵·红色精灵
  blue: 76145933, // 卫星闪灵·蓝色喷流灵
  trueDaedalus: 78579058, // 真海龙骑-泰达路斯
  coralAnemone: 79130389, // 海晶少女 奶嘴海葵
  rareFish: 80516007, // 珍鱼
  virtuousTorrent: 80534031, // 善德激流弹
  drakeShark: 81096431, // 龙兽鲨
  foolish: 81439173, // 愚蠢的埋葬
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  prosperity: 84211599, // 金满而谦虚之壶
  catShark: 84224627, // 猫鲨
  gymir: 86682165, // 冰水啼 霓石精·海神
  croco: 87188910, // 饥鳄龙 古鱼龙
  angler: 88686573, // 迅捷鮟鱇
  lifelessLeaffish: 89617515, // 摇海鱼 枯叶海龙
  atlantisWarrior: 90098000, // 亚特兰蒂斯的战将
  zeus: 90448279, // 天霆号 阿宙斯
  toad: 90809975, // 饼蛙
  shifter: 91800273, // 次元吸引者
  droll: 94145021, // 小丑与锁鸟
  veiler: 97268402, // 效果遮蒙者
  canadia: 98414735, // 伯吉斯异兽·加拿大虫
  crystalShark: 98881700, // 晶鲨
  poseidra: 99193444, // 轰海皇 波塞德拉
  crystalzeroLancer: 99469936, // 重铠装-晶零枪兵
} as const;

const C = {
  ...TOADALLY_CARDS,
  duster: artworkCode(TOADALLY_CARDS.duster),
};
const OPTIONAL_FROGS = {
  ronintoadin: 1357146, // 粹蛙
  dupeFrog: 46239604, // 魔知青蛙
} as const;

type Printed = readonly [type: number, levelOrRank: number, attribute: number, race: number, attack: number, defense: number];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.lightningStorm]: [0x2, 0, 0, 0, 0, 0],
  [C.powerFilter]: [0x20002, 0, 0, 0, 0, 0],
  [C.ennomotos]: [0x21, 10, 8, 1, 2500, 2000],
  [C.ironWall]: [0x20004, 0, 0, 0, 0, 0],
  [C.gadarla]: [0x21, 8, 8, 2048, 2700, 1600],
  [C.ogre]: [0x1021, 3, 16, 1048576, 0, 1800],
  [C.oceanVortex]: [0x100004, 0, 0, 0, 0, 0],
  [C.mizuchi]: [0x40002, 0, 0, 0, 0, 0],
  [C.diva]: [0x1021, 2, 2, 262144, 200, 400],
  [C.threateningRoar]: [0x4, 0, 0, 0, 0, 0],
  [C.antiMagicArrows]: [0x10002, 0, 0, 0, 0, 0],
  [C.bahamut]: [0x800021, 4, 2, 262144, 2600, 2100],
  [C.leanchoilia]: [0x4, 2, 2, 64, 1200, 0],
  [C.rayLancer]: [0x800021, 4, 2, 32768, 2500, 600],
  [C.legendaryCity]: [0x20002, 0, 0, 0, 0, 0],
  [C.carrot]: [0x21, 2, 4, 4096, 1000, 1900],
  [C.judgeBuster]: [0x800021, 2, 32, 8, 1300, 0],
  [C.rollback]: [0x4, 0, 0, 0, 0, 0],
  [C.cutter]: [0x21, 4, 2, 131072, 1600, 500],
  [C.darkShark]: [0x800021, 5, 2, 262144, 3100, 2600],
  [C.swap]: [0x21, 2, 2, 64, 1000, 500],
  [C.mirrorMage]: [0x1021, 2, 2, 64, 1000, 400],
  [C.abysstrite]: [0x800021, 7, 2, 262144, 2100, 2800],
  [C.dragite]: [0x2021, 8, 2, 256, 3000, 2200],
  [C.onibimaru]: [0x800021, 2, 32, 8, 1900, 1600],
  [C.dragonGate]: [0x800021, 6, 1, 16, 1100, 2800],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.raigeki]: [0x2, 0, 0, 0, 0, 0],
  [C.penguin]: [0x21, 1, 2, 512, 100, 100],
  [C.jet]: [0x21, 2, 32, 4096, 1300, 700],
  [C.moulinGlace]: [0x2000021, 8, 2, 262144, 2800, 2200],
  [C.ash]: [0x1021, 3, 4, 16, 0, 1800],
  [C.starter]: [0x10002, 0, 0, 0, 0, 0],
  [C.abyssrhine]: [0x21, 3, 2, 64, 1600, 1600],
  [C.duster]: [0x2, 0, 0, 0, 0, 0],
  [C.fortress]: [0x800021, 5, 2, 32, 2500, 1800],
  [C.dweller]: [0x800021, 4, 2, 262144, 1700, 1400],
  [C.neptabyss]: [0x21, 1, 2, 262144, 800, 0],
  [C.trapTracks]: [0x4, 0, 0, 0, 0, 0],
  [C.abyssteus]: [0x21, 7, 2, 64, 1700, 2400],
  [C.calledBy]: [0x10002, 0, 0, 0, 0, 0],
  [C.droplet]: [0x10002, 0, 0, 0, 0, 0],
  [C.utopicDracoFuture]: [0x800021, 1, 16, 1, 3000, 2000],
  [C.drill]: [0x10002, 0, 0, 0, 0, 0],
  [C.crumbleLog]: [0x800021, 2, 1, 16, 2200, 0],
  [C.spLittleKnight]: [0x4000021, 2, 32, 1, 1600, 0],
  [C.daruma]: [0x4, 0, 0, 0, 0, 0],
  [C.mosquito]: [0x800021, 2, 8, 2048, 0, 0],
  [C.virtuousDragon]: [0x800021, 3, 2, 262144, 2000, 0],
  [C.deepSeaRepetiteur]: [0x3021, 5, 2, 262144, 1800, 1500],
  [C.hallucigenia]: [0x4, 2, 2, 64, 1200, 0],
  [C.cambroraster]: [0x4000021, 2, 2, 64, 1200, 0],
  [C.centaurea]: [0x800021, 2, 16, 32768, 2000, 0],
  [C.atlantisArm]: [0x21, 4, 2, 262144, 1500, 1200],
  [C.heavyInfantry]: [0x21, 2, 2, 262144, 0, 1600],
  [C.opabinia]: [0x800021, 2, 2, 64, 0, 2400],
  [C.atlantis]: [0x80002, 0, 0, 0, 0, 0],
  [C.armoredXyz]: [0x4, 0, 0, 0, 0, 0],
  [C.dominus]: [0x4, 0, 0, 0, 0, 0],
  [C.primiteRoar]: [0x4, 0, 0, 0, 0, 0],
  [C.rageNeoDaedalus]: [0x4000021, 4, 2, 262144, 2900, 0],
  [C.fuwalos]: [0x21, 4, 8, 512, 100, 600],
  [C.gammaBurst]: [0x10002, 0, 0, 0, 0, 0],
  [C.xyzRemora]: [0x21, 4, 2, 131072, 800, 800],
  [C.iceBarrierWall]: [0x20002, 0, 0, 0, 0, 0],
  [C.necrovalley]: [0x80002, 0, 0, 0, 0, 0],
  [C.primaDonna]: [0x3021, 7, 2, 262144, 1500, 2700],
  [C.graydleDragon]: [0x2021, 8, 2, 64, 3000, 2000],
  [C.shadowSquad]: [0x21, 3, 2, 262144, 0, 1900],
  [C.maneki]: [0x800021, 2, 16, 16384, 2000, 900],
  [C.gigantic]: [0x800021, 2, 32, 4096, 1600, 1600],
  [C.bigJaws]: [0x21, 4, 2, 131072, 1800, 300],
  [C.lode]: [0x20002, 0, 0, 0, 0, 0],
  [C.poseidraAbyss]: [0x800021, 7, 2, 262144, 3000, 1800],
  [C.anomalocaris]: [0x800021, 2, 2, 64, 2400, 0],
  [C.elementalBurst]: [0x4, 0, 0, 0, 0, 0],
  [C.abyssShark]: [0x21, 5, 2, 131072, 1200, 700],
  [C.beryl]: [0x21, 4, 1, 8192, 1600, 0],
  [C.atlantisVortex]: [0x21, 4, 2, 262144, 1400, 1800],
  [C.readyFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.atlantisDaedalus]: [0x21, 7, 2, 262144, 2600, 1500],
  [C.marrella]: [0x4, 2, 2, 64, 1200, 0],
  [C.utopicFuture]: [0x800021, 1, 16, 1, 0, 0],
  [C.sharkDrake]: [0x800021, 4, 2, 262144, 2800, 2100],
  [C.crossout]: [0x10002, 0, 0, 0, 0, 0],
  [C.ipMasquerena]: [0x4000021, 2, 32, 16777216, 800, 0],
  [C.echoingCity]: [0x2, 0, 0, 0, 0, 0],
  [C.kragen]: [0x800021, 4, 2, 64, 1900, 1500],
  [C.darkKnightLancer]: [0x800021, 7, 2, 64, 2800, 1500],
  [C.gelslime]: [0x1021, 2, 2, 64, 400, 300],
  [C.beaver]: [0x21, 2, 2, 16384, 400, 100],
  [C.frogSlime]: [0x11, 2, 2, 64, 700, 500],
  [C.unveiledMail]: [0x40002, 0, 0, 0, 0, 0],
  [C.abyssLink]: [0x4000021, 3, 2, 262144, 2400, 0],
  [C.ixeep]: [0x21, 2, 1, 524288, 500, 500],
  [C.minstrel]: [0x1021, 3, 2, 262144, 1200, 1500],
  [C.downerd]: [0x800021, 4, 32, 2, 2100, 200],
  [C.sprind]: [0x4000021, 2, 4, 4096, 1400, 0],
  [C.dragoons]: [0x21, 4, 2, 262144, 1800, 0],
  [C.abyssgaios]: [0x800021, 7, 2, 64, 2800, 1600],
  [C.red]: [0x21, 2, 4, 4096, 1200, 1800],
  [C.blue]: [0x21, 2, 32, 4096, 1100, 1000],
  [C.trueDaedalus]: [0x4000021, 3, 2, 262144, 2600, 0],
  [C.coralAnemone]: [0x4000021, 2, 2, 16777216, 2000, 0],
  [C.rareFish]: [0x41, 4, 2, 131072, 1500, 1200],
  [C.virtuousTorrent]: [0x4, 0, 0, 0, 0, 0],
  [C.drakeShark]: [0x21, 4, 2, 131072, 1400, 1050],
  [C.foolish]: [0x2, 0, 0, 0, 0, 0],
  [C.purulia]: [0x21, 4, 2, 64, 100, 600],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.catShark]: [0x800021, 2, 2, 16384, 500, 500],
  [C.gymir]: [0x2021, 10, 2, 64, 3000, 1500],
  [C.croco]: [0x2021, 9, 2, 131072, 1000, 1000],
  [C.angler]: [0x21, 2, 2, 131072, 600, 100],
  [C.lifelessLeaffish]: [0x21, 4, 2, 131072, 1500, 1600],
  [C.atlantisWarrior]: [0x21, 5, 2, 262144, 2100, 1400],
  [C.zeus]: [0x800021, 12, 16, 32, 3000, 3000],
  [C.toad]: [0x800021, 2, 2, 64, 2200, 0],
  [C.shifter]: [0x21, 6, 32, 2, 1200, 2200],
  [C.droll]: [0x21, 1, 8, 2, 0, 0],
  [C.veiler]: [0x1021, 1, 16, 2, 0, 0],
  [C.canadia]: [0x4, 2, 2, 64, 1200, 0],
  [C.crystalShark]: [0x21, 5, 2, 131072, 1100, 800],
  [C.poseidra]: [0x21, 7, 2, 262144, 2800, 1600],
  [C.crystalzeroLancer]: [0x800021, 6, 2, 1, 2200, 1600],
  [OPTIONAL_FROGS.ronintoadin]: [0x21, 2, 2, 64, 100, 2000],
  [OPTIONAL_FROGS.dupeFrog]: [0x21, 2, 2, 64, 100, 2000],
};

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40, TRAP_MONSTER = 0x100;
const SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const WATER = 2, AQUA = 64, FISH = 131072, SEA_SERPENT = 262144;
const STANDBY = 2, MP1 = 4, MP2 = 0x100, END = 0x200, BLOCK = -1000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514,
  equip: 518, detach: 519, control: 520, confirm: 526, field: 527, tribute: 531,
  detachFrom: 532, link: 533, attack: 549, target: 551, disable: 573, operate: 574, fieldFirst: 575,
} as const;
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
} as const;

const COMMANDS: Readonly<Record<number, Readonly<Record<string, number>>>> = {
  10: { [L.activate]: 0, [L.attack]: 1, [L.main2]: 2, [L.end]: 3 },
  11: { [L.normal]: 0, [L.special]: 1, [L.repos]: 2, [L.setMonster]: 3, [L.setSpell]: 4,
    [L.activate]: 5, [L.battle]: 6, [L.end]: 7, [L.shuffle]: 8 },
  16: { [L.chain]: 0, [L.pass]: -1 },
};
const PHASE_COMMANDS = new Set<string>([L.pass, L.end, L.main2, L.battle, L.shuffle]);

const codes = (...values: number[]) => new Set(values);
const { ronintoadin, dupeFrog } = OPTIONAL_FROGS;
const FROGS = codes(C.swap, ronintoadin, dupeFrog);
const PALEO = codes(C.marrella, C.leanchoilia, C.hallucigenia, C.canadia);
const DRILL_PROTECTED_MONSTERS = codes(
  55410871, // 青眼混沌极龙
  20654247, // 青眼混沌龙
  37818794, // 超魔导龙骑士-真红眼龙骑士
  // The field query does not expose these monsters' summon conditions for protection.
  21887175, // 双穹之骑士 阿斯特拉姆
  49202162, // 混沌之战士 混沌战士
);
const SPRIGHT = codes(C.blue, C.jet, C.red, C.carrot);
const ATLANTEAN = codes(C.neptabyss, C.dragoons, C.heavyInfantry, C.shadowSquad, C.poseidra);
const MERMAIL = codes(C.abyssrhine, C.abyssteus, C.shadowSquad);
const ENGINE_THREATS = codes(C.bahamut, C.cutter, C.gigantic, C.blue, C.jet, C.starter, C.sprind,
  C.neptabyss, C.abyssrhine, C.abyssteus, C.poseidraAbyss, C.abyssgaios, C.zeus, C.kragen, C.toad);
const PRIORITY_EFFECTS = new Map([
  [44362883, [[SZ, 0]]], // 烙印融合
  [92714517, [[SZ, 0], [GY, 0]]], // 大欢迎拉比林斯
  [7511613, [[MZ, 1]]], // 雷火沸动油电双动机
  [34909328, [[MZ, 1]]], // 雷火沸动死旋爆震机
  [8633261, [[MZ, 1]]], // 内燃雷火沸动机
  [20001443, [[MZ, 0]]], // 相剑师-莫邪
  [93490856, [[HAND, 0]]], // 相剑军师-龙渊
  [65261141, [[SZ, 0]]], // 噩梦之苦痛
]);
const BOSSES = codes(C.toad, C.bahamut, C.dweller, C.kragen, C.opabinia, C.anomalocaris, C.gigantic, C.dragonGate,
  C.sprind, C.red, C.carrot, C.rayLancer, C.virtuousDragon, C.abyssgaios, C.poseidraAbyss, C.abysstrite,
  C.dragite, C.gymir, C.abyssLink, C.trueDaedalus, C.rageNeoDaedalus, C.darkKnightLancer, C.utopicDracoFuture, C.zeus, C.judgeBuster);
const HANDTRAPS = codes(...GENERIC_HANDTRAPS, C.shifter);
const MATERIAL_HINTS = codes(H.release, H.tribute, H.fusion, H.synchro, H.xyz, H.link);
const NON_MATERIAL = codes(C.toad, C.swap, C.bahamut, C.gigantic, C.abyssrhine, C.neptabyss, C.sprind,
  C.poseidraAbyss, C.spLittleKnight, C.droplet, C.daruma, C.rollback);
const FUSION_SOURCES = codes(C.readyFusion);
const NATIVE_PROMPTS = codes(10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132, 140, 141, 142, 143);
const NATIVE_EVENTS = codes(2, 3, 5, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42,
  50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65, 70, 71, 72, 73, 74, 75, 76, 80, 81, 83,
  90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111, 112, 113, 114, 120, 130, 131,
  133, 160, 162, 163, 164, 165, 170);
const PACKET_LENGTHS = new Map([
  [2, 7], [40, 2], [50, 17], [60, 9], [62, 9], [70, 17], [71, 2], [72, 2], [73, 2],
  [74, 1], [75, 2], [76, 2], [111, 27],
]);

const names = new Map<number, string>(Object.entries({ ...C, ...OPTIONAL_FROGS }).map(([name, code]) => [code, name]));
const nameOf = (code: number) => names.has(code) ? `${names.get(code)} (${code})` : String(code);
const effectId = (code: number, effect: number) => code * 16 + effect;
const effectIndex = (code: number, desc: number) => (desc >>> 4) === code ? desc & 15 : -1;
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool
  .map((item, index) => ({ item, index, score: evaluate(item) }))
  .sort((a, b) => b.score - a.score || a.index - b.index);

export type ToadallyAwesomeDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Variant = 'paleo' | 'shark' | 'spright' | 'mermail';
type Card = GuardrailCard & {
  attribute?: number; race?: number; status?: number; overlays?: number[]; alias?: number; setcode?: number | string;
  direct?: boolean; forced?: boolean; description?: number; tribute?: number; parameter?: number; available?: number;
  owner?: number; physicalCode?: number;
  linkedZone?: number; canSet?: boolean; canSendToGrave?: boolean; effectImmune?: boolean;
  equipped?: boolean; equipTarget?: PublicTarget; equippedTo?: PublicTarget;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; cancelable?: boolean; finishable?: boolean;
  code?: number; description?: number; hint?: number | string; min?: number; max?: number; count?: number;
  target?: number; mode?: number; cards?: Card[]; selected?: Card[]; mandatory?: Card[];
  card?: Card; choices?: Choice[]; places?: PublicTarget[]; announceCards?: Card[]; filters?: number[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[];
  cards: Card[]; counts?: Record<string, number>[]; prompt?: Prompt | null;
};
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  negated?: boolean; activationNegated?: boolean; resolved?: boolean; fromHand?: boolean; initialActivation?: boolean;
  targets: PublicTarget[];
};
type Intent = { kind: 'activate' | 'summon' | 'set'; card: Card; desc: number };
type Source = { code: number; desc: number; opponent?: boolean };

const face = (c: GuardrailCard) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const field = (c: GuardrailCard) => c.location === MZ || c.location === SZ;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[4] ?? 0);
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const level = (c: Card) => (type(c) & (XYZ | LINK)) ? 0 : c.level || PRINTED[c.code]?.[1] || 0;
const attribute = (c: Card) => c.attribute || PRINTED[c.code]?.[2] || 0;
const race = (c: Card) => c.race || PRINTED[c.code]?.[3] || 0;
const two = (c: Card) => level(c) === 2 || c.rank === 2 || c.link === 2;
const water = (c: Card) => !!(attribute(c) & WATER);
const aqua = (c: Card) => !!(race(c) & AQUA);
const normalBody = (c: Card) => !!(type(c) & NORMAL) && !(type(c) & TOKEN);
const isBoss = (c: GuardrailCard) => BOSSES.has(c.code) && (c.location !== MZ || face(c));
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? 0;
const PRINTED_NUMBERS = codes(C.sharkDrake, C.kragen, C.centaurea, C.mosquito, C.darkShark);
function numberXyz(c: Card) {
  if (!(type(c) & XYZ)) return false;
  if (PRINTED_NUMBERS.has(c.code)) return true;
  for (let sets = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); sets; sets >>= 16n)
    if ((sets & 0xfffn) === 0x48n) return true;
  return false;
}
const slotContents = (cards: readonly Card[]) => cards.map(c => `${slot(c)}:${c.code}:${c.position ?? 0}`).sort().join('|');
const materialCount = (c: Card) => c.overlays?.length ?? 0;
const usedKey = (c: number, loc: number, effect: number) => `${c}:${effect}:${loc}`;
const integer = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;

function printed(c: Card): Card {
  const data = PRINTED[c.code];
  const trapBody = c.location === MZ && PALEO.has(c.code);
  return {
    ...c, type: trapBody ? MONSTER | NORMAL : type(c),
    level: c.level || (data && !(data[0] & (XYZ | LINK)) ? data[1] : undefined),
    rank: c.rank || (data && data[0] & XYZ ? data[1] : undefined),
    link: c.link || (data && data[0] & LINK ? data[1] : undefined),
    attribute: trapBody ? WATER : attribute(c), race: trapBody ? AQUA : race(c),
    status: (c.status ?? 0) | (c.disabled ? 1 : 0),
    attack: c.attack ?? c.baseAttack ?? data?.[4], defense: c.defense ?? data?.[5],
  };
}
const candidate = (code: number, location: number, sequence = 0): Card =>
  printed({ code, location, sequence, controller: 0 });

class Memory {
  turn = -1;
  cursor = 0;
  hint = 0;
  hintedSource = 0;
  solving = 0;
  building = 0;
  crossoutTarget?: number;
  recentSpecial?: { code: number; controller: number; sequence: number };
  currentBattle?: { attacker: PublicTarget; target?: PublicTarget };
  battleDestroyed?: Card;
  normalUsed = false;
  chain: Chain[] = [];
  intent?: Intent;
  attacker?: Card;
  lastSelection?: Card;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  rankTwoOnly = false;
  waterOnly = false;
  waterExtraOnly = false;
  xyzExtraOnly = false;
  waterSynchroOnly = false;
  primiteLock = false;
  effectAttributes = 0;
  banishUntil = -1;
  searchLocked = false;
  drawLocked = false;
  opponentDrawLocked = false;
  damageScale = 1;
  numberDouble = false;
  noMoreSpecial = false;
  noDirectAttack = false;
  readonly attacked = new Set<string>();
  private readonly summonOrigins = new Map<string, number>();
  private pendingTax?: number;
  private readonly pendingTaxOrigins = new Set<number>();
  private pendingNormalOrigin?: number;
  readonly taxes: number[] = [];
  readonly impermColumns = new Set<number>();
  calledTarget?: PublicTarget & { code: number };
  readonly equips = new Map<string, PublicTarget>();
  taxDraws = 0;

  taxFor(origin: number, special = true) {
    if (this.opponentDrawLocked) return 0;
    return this.taxes.filter(code => special && code === HAND_TRAPS.maxx ||
      code === DRAW_HAND_TRAPS.purulia && origin === HAND ||
      special && code === DRAW_HAND_TRAPS.fuwalos && (origin === DECK || origin === EXTRA) ||
      special && code === DRAW_HAND_TRAPS.nyalus && (origin === GY || origin === BANISHED)).length;
  }

  batchTaxFor(origins: ReadonlySet<number>, special = true) {
    if (this.opponentDrawLocked || !origins.size) return 0;
    return this.taxes.filter(code => special && code === HAND_TRAPS.maxx ||
      code === DRAW_HAND_TRAPS.purulia && origins.has(HAND) ||
      special && code === DRAW_HAND_TRAPS.fuwalos && (origins.has(DECK) || origins.has(EXTRA)) ||
      special && code === DRAW_HAND_TRAPS.nyalus && (origins.has(GY) || origins.has(BANISHED))).length;
  }
  specialSlots = new Set<string>();
  abandonedSummons = new Map<number, string>();
  decisions = 0;
  trace: Trace[] = [];

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('ToadallyAwesomePilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const initialTurn = state.turn - batch.filter(m => m?.opcode === 40).length;
    if (initialTurn < 0 || this.turn > initialTurn) throw new Error('ToadallyAwesomePilot: inconsistent native turn history');
    if (initialTurn !== this.turn) this.resetTurn(initialTurn);
    if (batch.length) {
      // GPS4 sends the Link material hint once. A bare next toggle must still
      // contain the material we just picked before it can inherit that hint.
      const picked = this.lastSelection;
      const prompt = state.prompt;
      const continuesLinkSelection = this.hint === H.link && prompt?.opcode === 26 &&
        batch.length === 1 && batch[0]?.opcode === 26 && history[this.cursor - 1]?.opcode === 26 &&
        picked?.location === MZ && Array.isArray(prompt.selected) &&
        prompt.selected.some(c => c?.code === picked.code && slot(c) === slot(picked));
      if (!continuesLinkSelection) this.hint = 0;
    }
    for (const msg of batch) {
      if (!msg || !integer(msg.opcode, 1, 255) || typeof msg.raw !== 'string' || !/^(?:[0-9a-f]{2})+$/i.test(msg.raw) ||
        Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode)
        throw new Error('ToadallyAwesomePilot: malformed native message');
      if (msg.opcode === 1) throw new Error('ToadallyAwesomePilot: native RETRY');
      if (!NATIVE_PROMPTS.has(msg.opcode) && !NATIVE_EVENTS.has(msg.opcode))
        throw new Error(`ToadallyAwesomePilot: unknown history opcode ${msg.opcode}`);
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, byte => Number.parseInt(byte, 16));
      const length = PACKET_LENGTHS.get(msg.opcode);
      // The privacy projection can reduce a private HINT to its opcode prefix.
      if (length !== undefined && bytes.length !== length && !(msg.opcode === 2 && bytes.length === 1))
        throw new Error(`ToadallyAwesomePilot: malformed native message length for opcode ${msg.opcode}`);
      if ((msg.opcode === 40 && bytes[1] > 1) ||
          ([60, 62].includes(msg.opcode) && (bytes[5] > 1 || bytes[6] !== MZ)) ||
          (msg.opcode === 70 && (bytes[5] > 1 || bytes[9] > 1 || bytes[16] === 0)))
        throw new Error(`ToadallyAwesomePilot: invalid native player or chain index for opcode ${msg.opcode}`);
      if (msg.opcode === 2 && bytes.length === 7) {
        const value = new DataView(bytes.buffer).getUint32(3, true);
        if (bytes[2] === 0) {
          if (bytes[1] === 3) this.hint = value;
          if (bytes[1] === 2) this.hintedSource = artworkCode(value);
        }
        if (bytes[1] === 11 && this.solving) {
          const link = this.chain.find(c => c.chainIndex === this.solving);
          if (link && !link.negated && link.code === C.imperm) {
            const viewer = bytes[2];
            for (let i = 0; i < 5; i++) {
              if (value & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
              if (value & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
            }
          }
        }
      }
      if (msg.opcode === 83) {
        const link = this.chain.find(c => c.chainIndex === (this.building || this.solving));
        if (link) {
          for (let offset = 2; offset < bytes.length; offset += 4)
            link.targets.push({ controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] });
        }
      }
      if (msg.opcode === 50 && bytes[6] === MZ) {
        const previous = slot({ controller: bytes[5], location: MZ, sequence: bytes[7] });
        this.specialSlots.delete(previous);
        this.attacked.delete(previous);
      }
      if (msg.opcode === 50 && bytes[10] === MZ && bytes[6] !== MZ)
        this.summonOrigins.set(slot({ controller: bytes[9], location: MZ, sequence: bytes[11] }), bytes[6]);
      const address = (at: number) => ({ controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] });
      if (msg.opcode === 93 || msg.opcode === 95) {
        const expected = msg.opcode === 93 ? 9 : 5;
        if (bytes.length !== expected) throw new Error(`ToadallyAwesomePilot: malformed equip packet ${msg.opcode}`);
        if (msg.opcode === 93) this.equips.set(slot(address(1)), address(5));
        else this.equips.delete(slot(address(1)));
      }
      if (msg.opcode === 50 && bytes.length === 17) {
        const from = slot(address(5));
        this.equips.delete(from);
        for (const [equip, target] of this.equips) if (slot(target) === from) this.equips.delete(equip);
      }
      if (msg.opcode === 60 && bytes[5] === 0) {
        this.normalUsed = true;
        const addr = slot({ controller: 0, location: MZ, sequence: bytes[7] });
        this.pendingNormalOrigin = this.summonOrigins.get(addr) ?? HAND;
        this.summonOrigins.delete(addr);
      }
      if (msg.opcode === 60 || msg.opcode === 41) this.recentSpecial = undefined;
      if (msg.opcode === 41) this.currentBattle = undefined;
      if (msg.opcode === 110 && bytes.length === 9 && bytes[2] === MZ) {
        const attacker = address(1);
        if (attacker.controller === 0) this.attacked.add(slot(attacker));
        this.battleDestroyed = undefined;
        this.currentBattle = { attacker, target: bytes[6] === MZ ? address(5) : undefined };
      }
      if (msg.opcode === 50 && bytes[5] === 1 && bytes[6] === MZ && bytes[10] === GY &&
        this.currentBattle?.attacker.controller === 0 && this.currentBattle.target &&
        slot(this.currentBattle.target) === slot(address(5))) {
        const view = new DataView(bytes.buffer);
        if (view.getUint32(13, true) & 0x20) {
          const code = artworkCode(view.getUint32(1, true) & 0x7fffffff);
          this.battleDestroyed = state.cards.find(c => c.code === code && slot(c) === slot(address(9))) ??
            printed({ ...address(9), code });
        }
      }
      if (msg.opcode === 111 && this.numberDouble && this.currentBattle?.target) {
        const combat = this.currentBattle;
        const friendly = combat.attacker.controller === 0 ? combat.attacker : combat.target;
        const known = friendly && (state.cards.find(x => slot(x) === slot(friendly)) ??
          (this.attacker && slot(this.attacker) === slot(friendly) ? this.attacker : undefined));
        if (known && numberXyz(known)) {
          const values = new DataView(bytes.buffer);
          const ownAttacker = combat.attacker.controller === 0;
          const defending = !!(bytes[17] & 12);
          const attackerAtk = values.getInt32(5, true);
          const defenderPower = values.getInt32(defending ? 22 : 18, true);
          if (ownAttacker ? !defending && attackerAtk > defenderPower : defenderPower > attackerAtk)
            this.numberDouble = false;
        }
      }
      if (msg.opcode === 114) this.currentBattle = undefined;
      if (msg.opcode === 62 && bytes[6] === MZ) {
        this.specialSlots.add(slot({ controller: bytes[5], location: MZ, sequence: bytes[7] }));
        const code = artworkCode(new DataView(bytes.buffer).getUint32(1, true) & 0x7fffffff);
        this.recentSpecial = { code, controller: bytes[5], sequence: bytes[7] };
        const address = slot({ controller: bytes[5], location: MZ, sequence: bytes[7] });
        if (bytes[5] === 0) {
          const origin = this.summonOrigins.get(address) ??
            (this.intent?.kind === 'summon' && this.intent.card.code === code ? this.intent.card.location : 0);
          this.pendingTax = origin;
          this.pendingTaxOrigins.add(origin);
        }
        this.summonOrigins.delete(address);
      }
      if (msg.opcode === 71 && bytes[1] === this.building) this.building = 0;
      // GPS4 MSG_SPSUMMONING has a 9-byte packet; the shared parser expects a trailing byte.
      const native = msg.opcode === 62 ? { ...msg, raw: msg.raw + '00' } : msg;
      for (const event of parseNativeMessages([native])) this.observeEvent(event, bytes);
      if (msg.opcode === 61 && this.pendingNormalOrigin !== undefined) {
        this.taxDraws += this.taxFor(this.pendingNormalOrigin, false);
        this.pendingNormalOrigin = undefined;
      }
      if (msg.opcode === 63 && (this.pendingTaxOrigins.size > 0 || this.pendingTax !== undefined)) {
        this.taxDraws += this.batchTaxFor(this.pendingTaxOrigins, true);
        this.pendingTaxOrigins.clear();
        this.pendingTax = undefined;
      }
      if ([61, 63, 65].includes(msg.opcode) && this.intent?.kind === 'summon' && !this.solving)
        this.intent = undefined;
    }
    this.cursor = history.length;
  }

  private resetTurn(turn: number) {
    this.turn = turn;
    this.hint = this.solving = this.hintedSource = this.building = 0;
    this.crossoutTarget = this.calledTarget = this.recentSpecial = undefined;
    this.normalUsed = this.noDirectAttack = false;
    this.pendingNormalOrigin = this.pendingTax = undefined;
    this.pendingTaxOrigins.clear();
    this.impermColumns.clear();
    this.currentBattle = this.battleDestroyed = undefined;
    this.chain = [];
    this.intent = this.attacker = this.lastSelection = undefined;
    this.used.clear();
    this.enemyUsed.clear();
    this.abandonedSummons.clear();
    this.attacked.clear();
    this.summonOrigins.clear();
    this.pendingTax = undefined;
    this.taxDraws = 0;
    this.taxes.length = 0;
    this.opponentDrawLocked = this.numberDouble = this.noMoreSpecial = false;
    this.damageScale = 1;
    this.rankTwoOnly = this.waterOnly = this.waterExtraOnly = this.xyzExtraOnly = this.waterSynchroOnly = false;
    this.primiteLock = this.searchLocked = this.drawLocked = false;
  }

  private observeEvent(event: ParsedNativeEvent, bytes: Uint8Array) {
    switch (event.kind) {
      case 'new_turn': this.resetTurn(this.turn + 1); break;
      case 'chain_end':
        this.chain = [];
        this.solving = this.hintedSource = this.building = 0;
        this.crossoutTarget = undefined;
        this.lastSelection = undefined;
        if (this.intent?.kind === 'activate') this.intent = undefined;
        break;
      case 'chaining': {
        const intent = event.controller === 0 && this.intent?.kind === 'activate' &&
          this.intent.card.code === event.code ? this.intent : undefined;
        if (this.chain.some(link => link.chainIndex === event.chainIndex))
          throw new Error(`ToadallyAwesomePilot: duplicate native chain index ${event.chainIndex}`);
        this.chain.push({
          ...event, fromHand: bytes[6] === HAND || intent?.card.location === HAND,
          initialActivation: !!intent && (intent.card.location === HAND || intent.card.location === SZ && !face(intent.card)),
          targets: [],
        });
        this.building = event.chainIndex;
        this.hintedSource = 0;
        (event.controller === 0 ? this.used : this.enemyUsed).add(usedKey(event.code, event.location, effectIndex(event.code, event.desc)));
        break;
      }
      case 'chain_solving':
        this.building = 0;
        if (!this.chain.some(c => c.chainIndex === event.chainIndex))
          throw new Error(`ToadallyAwesomePilot: missing native chain link ${event.chainIndex}`);
        this.solving = event.chainIndex;
        break;
      case 'chain_negated': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (link) {
          link.negated = true;
          link.activationNegated ||= bytes[0] === 75;
        }
        break;
      }
      case 'chain_solved': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (link && !link.resolved) {
          this.applyLocks(link);
          link.resolved = true;
          if (link.controller === 0 && link.code === C.calledBy) this.calledTarget = undefined;
        }
        this.solving = 0;
        break;
      }
    }
  }

  private applyLocks(link: Chain) {
    if (!link.negated && link.code === C.shifter) this.banishUntil = this.turn + 1;
    if (!link.negated && link.code === C.droll) this.opponentDrawLocked = this.searchLocked = this.drawLocked = true;
    if (!link.negated && link.controller === 1 && isDrawTax(link.code)) this.taxes.push(link.code);
    if (!link.negated && link.code === C.gigantic) this.rankTwoOnly = true; // Gigantic applies to both seats.
    if (link.controller !== 0 || link.activationNegated) return;
    const i = effectIndex(link.code, link.desc);
    // Prosperity (and Pot of Duality) apply oath restrictions on activation (kept on 76, rolled back on 75).
    // Hand Dominus Impulse and the summon locks below are registered during resolution (!link.negated).
    if (link.code === C.prosperity) this.drawLocked = true;
    if (link.code === 98645731) this.noMoreSpecial = true;
    if (link.negated) return;
    if (link.code === C.dominus && link.fromHand) this.effectAttributes |= 1 | 8 | 16;
    if (link.code === C.prosperity) this.damageScale *= 0.5;
    if (link.code === C.spLittleKnight && i !== 1) this.noDirectAttack = true;
    if (link.code === C.rageNeoDaedalus && (i === 1 || i < 0)) this.noMoreSpecial = true;
    if (link.code === C.starter) this.rankTwoOnly = true;
    if (link.code === C.cutter || link.code === C.bigJaws && i === 0 || link.code === C.crystalShark) this.xyzExtraOnly = true;
    if (link.code === C.abyssShark) this.waterOnly = this.numberDouble = true;
    if (link.code === C.coralAnemone && link.location === MZ && i !== 1 ||
        link.code === C.deepSeaRepetiteur && link.location === MZ) this.waterOnly = true;
    if (link.code === C.abyssrhine && i === 0 || link.code === C.shadowSquad && i === 1 ||
        link.code === C.penguin && i === 1) this.waterExtraOnly = true;
    if (link.code === C.mirrorMage && i === 0) this.waterSynchroOnly = true;
    if (link.code === C.lode && !link.initialActivation && link.location === SZ) this.primiteLock = true;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGrave: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly main: boolean;
  private readonly battle: boolean;

  constructor(
    private readonly state: State, private readonly p: Prompt, private readonly memory: Memory,
    deck: ToadallyAwesomeDeck, private readonly variant: Variant,
  ) {
    this.cards = state.cards.map(printed);
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.grave = zone(GY);
    // The projected own zones normally include their actual identities. The configured
    // deck is also usable with reduced fixtures that omit the deck/extra queries.
    this.library = this.remaining(DECK, deck.main);
    this.extra = this.remaining(EXTRA, deck.extra);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGrave = zone(GY, 1);
    this.ownTurn = state.turnPlayer === 0;
    this.main = state.phase === MP1 || state.phase === MP2;
    this.battle = state.phase >= 0x08 && state.phase <= 0x80;
    const chains = memory.chain.filter(c => !c.resolved && !c.negated).map((c): PublicEffect => {
      const current = this.cards.find(x => x.code === c.code && slot(x) === slot(c));
      return {
        card: c.code, owner: c.controller, sequence: c.sequence, location: c.location,
        description: c.desc, effect: Math.max(0, effectIndex(c.code, c.desc)), key: String(c.chainIndex),
        targets: c.targets, disabled: !!current && disabled(current),
      };
    });
    this.frame = { cards: this.cards, chains, used: memory.used, enemyUsed: memory.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(location: number, original: readonly number[]) {
    const known = this.cards.filter(c => c.controller === 0 && c.location === location);
    // The harness supplies a complete query and counts for both own deck zones.
    // Infer only for reduced callers that omit that information entirely.
    if (known.length || this.state.counts?.[0]?.[location] !== undefined) return known;
    const unavailable = this.cards.flatMap(c => {
      const owned = (c.owner ?? c.controller) === 0;
      const ownOverlays = c.controller === 0 ? c.overlays ?? [] : [];
      return [...(owned && c.location !== location ? [c.code] : []), ...ownOverlays];
    });
    return original.flatMap((code, index) => {
      const used = unavailable.indexOf(code);
      if (used < 0) return [candidate(code, location, index)];
      unavailable.splice(used, 1);
      return [];
    });
  }

  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private has(pool: readonly Card[], code: number) { return pool.some(c => c.code === code); }
  private live(code: number) { return [...this.board, ...this.backrow].some(c => c.code === code && face(c) && !disabled(c)); }
  private spent(code: number, effect: number) {
    return [...this.memory.used].some(key => key.startsWith(`${code}:${effect}:`));
  }
  private room() { return Math.max(0, 5 - this.board.filter(c => c.sequence < 5).length); }
  private backroom() { return Math.max(0, 5 - this.backrow.filter(c => c.sequence < 5).length); }
  private enemies() { return [...this.foes, ...this.foeBackrow]; }
  private bodies() { return this.board.filter(face); }
  private crossoutCounterTarget() {
    const enemy = this.topEnemy();
    if (!enemy || !this.library.some(c => c.code === enemy.card && c.location === DECK)) return undefined;
    return this.threat(enemy) >= 60 ? enemy : undefined;
  }

  private topEnemy() {
    const top = this.frame.chains.at(-1);
    return top?.owner === 1 && !top.disabled && !publicFieldEffectAlreadyNegated(top, this.cards) ? top : undefined;
  }
  private priorityEffect(e: PublicEffect) {
    return PRIORITY_EFFECTS.get(e.card)?.some(([location, effect]) => location === e.location && effect === e.effect) ?? false;
  }
  private threat(e: PublicEffect) {
    if (this.priorityEffect(e)) return 109;
    const assessed = assessPublicEffect(e, this.frame);
    if (assessed.origin === 'shared-table') return assessed.priority;
    if (e.card === C.toad && e.effect === 2 || e.card === C.sprind && e.effect === 1) return 70;
    return ENGINE_THREATS.has(e.card) ? 92 : assessed.priority;
  }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(c, this.memory.enemyUsed, { mode, targeted, cards: this.cards, chains: this.frame.chains });
  }
  private bestRemoval(mode: RemovalMode = 'destroy', cards = this.enemies(), targeted = true) {
    return Math.max(0, ...cards.map(c => this.removal(c, mode, targeted)));
  }
  private negate(c: Card, targeted = true) { return publicNegationTargetValue(c, { ...this.frame, targeted }); }
  private pendingFieldEffect(c: Card) {
    const pending = this.frame.chains.findLast(e => e.owner === 1);
    if (pending && !pending.disabled && pending.card === c.code && pending.location === c.location &&
      pending.sequence === c.sequence && !publicFieldEffectAlreadyNegated(pending, this.cards)) return pending;
    return undefined;
  }
  private drillTargetValue(c: Card) {
    if (c.controller !== 1 || !field(c) || !face(c) ||
      (!(type(c) & TRAP_MONSTER) && !(c.location === MZ && PALEO.has(c.code)) &&
        (disabled(c) || c.location === MZ && type(c) && !(type(c) & EFFECT))) ||
      c.location === MZ && !publicMonsterTargetable(c, this.frame)) return BLOCK;
    const pending = this.pendingFieldEffect(c);
    return this.removal(c, 'banish') + (pending ? this.threat(pending) * 0.65 : 0);
  }
  private graveThreat(c: Card) {
    return PRIORITY_EFFECTS.get(c.code)?.some(([location]) => location === GY) ||
      graveInterruptionTargetValue(c, this.frame) >= 75;
  }
  private canUpgradeBahamut(c: Card) {
    return c.code === C.bahamut && (materialCount(c) === 0 || disabled(c) ||
      this.spent(C.bahamut, 0) || this.spent(C.bahamut, -1) || this.live(C.toad));
  }
  private dragonGateMaterial(c: Card) {
    if (!c.rank || c.rank > 3 || !(type(c) & XYZ) || c.code === C.toad) return false;
    if (c.code === C.opabinia) {
      if (this.hand.some(x => PALEO.has(x.code))) return false;
      return materialCount(c) === 0 || this.spent(c.code, 0) && this.foes.length > 0;
    }
    return c.code === C.judgeBuster ? materialCount(c) < 2 : !isBoss(c) || disabled(c);
  }
  private penguinRevealValue(c: Card) {
    if (!(type(c) & SYNCHRO) || !water(c)) return BLOCK;
    return Math.max(BLOCK, ...this.library.filter(x =>
      water(x) && level(x) === level(c) - 1 && (race(x) & race(c)) && (type(x) & MONSTER))
      .map(x => this.searchValue(x, C.penguin, H.add)));
  }
  private penguinCost(c: Card) {
    if (c.code === C.penguin || c.location !== HAND) return BLOCK;
    const cost = this.waterCost(c, C.penguin);
    return cost > 180 ? cost : cost - Number(level(c) === 7 && water(c)) * 160;
  }
  private redirects() { return this.memory.banishUntil >= this.state.turn; }
  private summonAllowed(c: Card) {
    const t = type(c);
    if (this.memory.noMoreSpecial || this.live(C.powerFilter) && attack(c) <= 1000) return false;
    if (this.memory.rankTwoOnly && (t & LINK ? c.link !== 2 : t & XYZ ? c.rank !== 2 : level(c) !== 2)) return false;
    if (this.memory.waterOnly && !water(c)) return false;
    if (c.location !== EXTRA) return true;
    if (this.memory.waterExtraOnly && !water(c)) return false;
    if (this.memory.xyzExtraOnly && !(t & XYZ)) return false;
    return !this.memory.waterSynchroOnly || !!(t & SYNCHRO) && water(c);
  }

  private canReviveMirror() {
    return !this.live(C.necrovalley) && (this.has(this.hand, C.iceBarrierWall) ||
      this.backrow.some(c => c.code === C.iceBarrierWall && !face(c)) ||
      !this.memory.searchLocked && this.has(this.library, C.iceBarrierWall));
  }

  private frogRevivalLive() {
    return !this.redirects() && this.has(this.library, C.mirrorMage) && this.canReviveMirror();
  }

  private liveAngler() {
    return !this.redirects() && this.has(this.library, C.angler) && this.has(this.library, C.beaver);
  }

  private swapDumpValue(c: Card) {
    if (this.redirects() || c.controller !== 0 || !water(c) || !aqua(c) || level(c) > 2 || !(type(c) & MONSTER))
      return BLOCK;
    if (c.code === C.mirrorMage && this.canReviveMirror()) return c.location === DECK ? 380 : 230;
    if (c.location !== DECK) return BLOCK;
    if (c.code === ronintoadin) return this.has(this.grave, ronintoadin) ? 235 : 390;
    if (c.code === dupeFrog) return this.has(this.grave, ronintoadin) ? 355 : 319;
    if (c.code === C.gelslime) return this.variant === 'paleo' ? 341 : 225;
    if (c.code === C.frogSlime) return this.live(C.lode) ? 282 : 173;
    if (c.code === C.swap && (this.has(this.grave, ronintoadin) ||
      this.library.filter(x => x.code === C.swap).length > 1)) return 181;
    return BLOCK;
  }

  private sprindCanDump() {
    if (this.redirects() || this.spent(C.sprind, 0) || this.spent(C.sprind, 1)) return false;
    return this.liveAngler() || this.has(this.extra, C.toad) && this.frogRevivalLive();
  }

  private hasNormalStarter() {
    return !this.memory.normalUsed && this.hand.some(c => c.code === C.beaver || c.code === C.swap || c.code === C.neptabyss);
  }

  private liveSprightSearch(code: number) {
    return (code === C.blue || code === C.jet) && !this.spent(code, -1) && !this.spent(code, 0) && !this.memory.searchLocked;
  }

  private sprightMaterial(c: Card, destination: number) {
    if (!isBoss(c)) return true;
    if (c.code === C.sprind) return destination === C.gigantic;
    if (c.code === C.gigantic) return destination === C.sprind &&
      (materialCount(c) === 0 || disabled(c) || this.spent(C.gigantic, -1)) && this.sprindCanDump();
    return false; // Red, Carrot and Toad stay on the endboard.
  }

  private crystalTarget(c: Card) {
    return c.location === MZ && face(c) && water(c) && publicMonsterTargetable(c, this.frame);
  }

  private crystalExtends() {
    if (this.bodies().some(c => water(c) && (level(c) === 4 || c.code === C.abyssShark))) {
      const kragen = this.extra.find(c => c.code === C.kragen);
      if (kragen && this.summonAllowed(kragen)) return true;
    }
    const five = this.extra.find(c => c.code === C.fortress);
    return !!five && this.summonAllowed(five) &&
      this.bodies().some(c => level(c) === 5 && !(type(c) & EXTRA_TYPES));
  }

  private canFoolishCrystal() {
    return this.variant === 'shark' && !this.live(C.necrovalley) && !this.has(this.grave, C.crystalShark) &&
      !this.has(this.hand, C.crystalShark) && this.room() > 0 && this.summonAllowed(candidate(C.crystalShark, GY)) &&
      this.crystalExtends() && [...this.foes, ...this.board].some(c => this.crystalTarget(c));
  }

  private readyForAtlantis() {
    const waters = this.bodies().filter(water);
    const freshSevens = waters.filter(x => level(x) === 7);
    if (this.has(this.extra, C.toad) && !this.live(C.toad) && waters.filter(x => level(x) === 3 && aqua(x)).length >= 2)
      return true;
    if (freshSevens.length >= 2 || freshSevens.length && this.hand.some(x => water(x) && level(x) === 7)) return false;
    return !this.live(C.legendaryCity) || this.hand.some(x => x.code === C.atlantisDaedalus) ||
      this.grave.some(x => x.code === C.atlantisVortex) || this.foes.length > 0;
  }

  private isBattleCandidate(c: Card) {
    return this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 &&
      this.p.choices?.some(o => o.label === L.battle) === true &&
      (c.position ?? 0) === ATTACK && this.guardedAttack(c);
  }

  private retain(c: Card): number {
    if (isBoss(c) && c.location === MZ) return disabled(c) ? 135 : 340 + materialCount(c) * 10;
    if (c.code === C.swap || c.code === C.neptabyss || c.code === C.cutter || c.code === C.bigJaws)
      return c.location === HAND ? 145 : disabled(c) ? 25 : 66;
    if (c.code === C.starter || c.code === C.blue || c.code === C.beaver || c.code === C.abyssteus ||
        c.code === C.abyssrhine || c.code === C.poseidra || c.code === C.lode) return c.location === HAND ? 110 : 40;
    if (c.code === C.frogSlime && c.location === HAND) return 22;
    if (HANDTRAPS.has(c.code) || c.code === C.imperm || c.code === C.dominus) return 100;
    return 32 + attack(c) / 70;
  }

  private toadCost(c: Card): number {
    if (c.controller !== 0 || !aqua(c) || !(type(c) & MONSTER) || c.location !== HAND && !(c.location === MZ && face(c))) return BLOCK;
    if (c.code === C.toad && c.location === MZ) return -250;
    const guarded = guardBossCostScore(c, C.toad, isBoss);
    if (guarded !== undefined) return guarded;
    const expendable = PALEO.has(c.code) && c.location === MZ ? -70 : 0;
    const graveValue = c.code === C.mirrorMage || c.code === C.gelslime || c.code === dupeFrog ? 45 : 0;
    return 180 - this.retain(c) + graveValue + expendable;
  }

  private toadNegate(c: Card, enemy?: PublicEffect): number {
    if (!enemy || publicProtocolProtection(enemy, this.frame) || publicActivationNegationProtected(enemy, this.frame)) return BLOCK;
    const alternatives = [...this.hand, ...this.board].filter(x => x.code !== C.toad && this.toadCost(x) > -300);
    const expendable = alternatives.some(x => this.toadCost(x) >= 70);
    const onField = this.enemies().some(x => x.code === enemy.card && x.location === enemy.location);
    const priority = this.threat(enemy);
    const protectsBoard = publicEffectClearsBoard(enemy) || publicEffectClearsBackrow(enemy) ||
      enemy.targets?.some(t => t.controller === 0 && slot(t) === slot(c));
    if (!protectsBoard && priority < (expendable ? onField ? 60 : 70 : onField ? 67 : 82)) return BLOCK;
    return 150 + priority + Number(onField) * 20 + Number(protectsBoard) * 35 - Number(!alternatives.length) * 62;
  }

  private normalScore(c: Card) {
    const guarded = guardNormalSummon(c.code, level(c));
    if (!this.ownTurn || !this.main) return BLOCK;
    if (c.code === C.ennomotos) return !this.board.length &&
      this.foes.filter(c => this.removal(c, 'send', false) >= 50).length >= 2 ? 345 : BLOCK;
    if (guarded !== undefined) return guarded;
    switch (c.code) {
      case C.diva: return this.divaTargets().length ? (this.memory.taxFor(DECK) ? 188 : 288) : BLOCK;
      case C.neptabyss: return this.has(this.library, C.dragoons) ? 275 : 170;
      case C.cutter: return 248;
      case C.bigJaws: return 231;
      case C.beaver: return this.library.some(c => c.code === C.beaver || c.code === C.angler) ? 228 : 131;
      case C.angler:
        return this.hand.some(x => SPRIGHT.has(x.code) || x.code === C.starter) ||
          this.bodies().some(two) ? 138 : BLOCK;
      case C.beryl: return 220;
      case C.swap: {
        const freeExtender = this.variant === 'spright' && this.hand.some(x => SPRIGHT.has(x.code) || x.code === C.starter);
        const discardAngler = this.has(this.hand, C.angler) && this.has(this.library, C.beaver);
        const route = this.has(this.extra, C.toad) && !this.live(C.toad) && this.frogRevivalLive();
        return (route ? 255 : freeExtender ? 247 : 207) - (discardAngler ? 35 : 0);
      }
      case C.atlantisArm: return this.grave.some(c => codes(C.poseidra, C.atlantisWarrior, C.atlantisVortex).has(c.code)) ? 235 : 150;
      case C.drakeShark: case C.lifelessLeaffish: return 178;
      case C.shadowSquad: case C.heavyInfantry: case C.dragoons: case C.atlantisVortex: return 155;
      case C.abyssrhine: return this.hand.some(x => ATLANTEAN.has(x.code) || MERMAIL.has(x.code) && x.code !== c.code) ? 70 : 142;
      case C.red: case C.carrot: return !this.bodies().some(x => level(x) === 2 || x.rank === 2) ? 105 : BLOCK;
      case C.mirrorMage: return this.variant === 'mermail' || this.has(this.board, C.swap) ? 166 : 105;
      case C.minstrel:
        return this.bodies().some(x => level(x) === 7 && water(x)) && this.has(this.extra, C.gymir) ? 285 : 118;
      case C.penguin: case C.gelslime: case C.frogSlime: case dupeFrog: case ronintoadin: return 118;
      default: return type(c) & MONSTER && level(c) >= 1 && attack(c) >= 1400 ? 72 : BLOCK;
    }
  }

  private ipMaterials() {
    const free = this.bodies().filter(x => !isBoss(x));
    if (free.length < 3) return;
    return planLinkMaterials(free.filter(c => !(type(c) & LINK)), {
      rating: 2, min: 2,
      group: materials => hasLinkSummonZone(this.cards, materials) &&
        free.some(x => !materials.includes(x) && (type(x) & EFFECT)),
    }, c => -this.retain(c));
  }

  private summonScore(c: Card): number {
    if (!this.summonAllowed(c) || this.memory.abandonedSummons.get(c.code) === slotContents(this.board)) return BLOCK;
    const bodies = this.bodies();
    const free = bodies.filter(x => !isBoss(x));
    const aquas = free.filter(x => level(x) === 2 && aqua(x) && !(type(x) & EXTRA_TYPES)).length;
    const twos = bodies.filter(x => (level(x) === 2 || x.link === 2) && this.sprightMaterial(x, C.gigantic));
    const xyz = bodies.filter(x => (type(x) & XYZ) && (!isBoss(x) || x.code === C.bahamut && materialCount(x) === 0));
    const onTurnOne = this.state.turn === 1;
    const extraGuard = c.location === EXTRA ? guardTurnOneExtraSummon(c.code, this.state.turn) : undefined;
    if (extraGuard !== undefined) return extraGuard;
    if (c.location !== EXTRA) {
      switch (c.code) {
        case C.swap: {
          if (this.has(this.hand, C.angler) && this.has(this.library, C.beaver) && !this.redirects()) return 310;
          const fodder = this.hand.some(x => x.code !== C.swap && water(x) && (type(x) & MONSTER) &&
            (x.code === C.mirrorMage && this.canReviveMirror() || !this.redirects() && x.code === C.gelslime ||
              x.code !== C.beaver && x.code !== C.mirrorMage && this.retain(x) < 120));
          const extendsRoute = aquas === 1 && this.has(this.extra, C.toad) || this.hand.some(x => this.normalScore(x) >= 220);
          if (fodder && extendsRoute) return 269;
          return !this.memory.normalUsed && this.has(this.hand, C.swap) ? BLOCK : 138;
        }
        case C.blue: return this.memory.primiteLock ? 126 : 294;
        case C.jet: return this.memory.primiteLock ? 125 : 284;
        case C.red: case C.carrot: return this.live(c.code) ? 78 : 224;
        case C.drakeShark: return 275;
        case C.xyzRemora: return this.grave.filter(x => (race(x) & FISH) && level(x) === 4).length >= 2 ? 275 : BLOCK;
        case C.penguin:
          return !bodies.length && (this.hand.some(x => level(x) === 7 && water(x)) ||
            this.has(this.hand, C.neptabyss) || this.has(this.extra, C.dragite)) ? 356 : 134;
        case C.moulinGlace: return this.frame.chains.length ? 115 : 252;
        case C.gadarla: return this.foes.some(x => this.removal(x, 'send', false) >= 95 ||
          isBoss(x) && !disabled(x)) &&
          !this.foes.some(x => x.code === C.gadarla) ? 324 :
          this.foes.some(x => x.code === C.gadarla) && !this.live(C.gadarla) ? 206 : BLOCK;
        default: return type(c) & MONSTER && !HANDTRAPS.has(c.code) ? 126 : BLOCK;
      }
    }

    switch (c.code) {
      case C.toad: return this.live(C.toad) ? aquas >= 2 ? 246 : BLOCK : aquas >= 2 || !bodies.length ? 320 : BLOCK;
      case C.bahamut:
        return this.has(this.extra, C.toad) && !this.live(C.toad) ? 304 :
          this.has(this.extra, C.virtuousDragon) && free.filter(x => water(x) && level(x) === 4).length >= 2 ? 219 : BLOCK;
      case C.gigantic: {
        if (twos.length < 2 || this.spent(C.gigantic, -1) || this.spent(C.gigantic, 0) || this.memory.primiteLock)
          return BLOCK;
        if (!this.library.some(x => level(x) === 2 && (type(x) & MONSTER) && this.summonAllowed(x))) return BLOCK;
        const opensFrog = this.has(this.extra, C.toad) && !this.live(C.toad) && this.has(this.library, C.swap) &&
          (this.frogRevivalLive() || aquas === 1 && twos.length >= 3);
        if (this.variant === 'spright') return opensFrog || twos.some(x => x.link === 2) ? 303 : 271;
        return this.variant === 'paleo' && opensFrog ? 255 : 152;
      }
      case C.opabinia: {
        const paleoBodies = free.filter(x => PALEO.has(x.code));
        const paleoHand = this.hand.filter(x => PALEO.has(x.code)).length;
        if (paleoBodies.length && this.library.some(x => PALEO.has(x.code))) return paleoHand >= 2 ? 326 : paleoHand ? 305 : 284;
        return paleoHand ? 198 : BLOCK;
      }
      case C.anomalocaris: {
        const paleoBodies = free.filter(x => level(x) === 2 && PALEO.has(x.code)).length;
        if (free.filter(x => level(x) === 2).length < 3 || !paleoBodies) return BLOCK;
        return this.live(C.toad) || this.foes.length > 0 ? 299 : 281;
      }
      case C.sprind: {
        if (this.live(C.sprind)) return BLOCK;
        const usable = bodies.filter(x => this.sprightMaterial(x, C.sprind));
        const angler = this.has(this.library, C.angler) && this.has(this.library, C.beaver);
        if (usable.length >= 2 && this.sprindCanDump() && angler) {
          const needsAqua = this.has(this.extra, C.toad) && !this.live(C.toad);
          return needsAqua && aquas >= 2 && usable.length < 4 ? 297 : 315;
        }
        if (usable.length >= 2 && this.sprindCanDump() && aquas >= 1 && usable.length >= 3) return 282;
        const backed = bodies.some(x => materialCount(x) > 0);
        return free.length >= 2 && backed && (!this.has(this.extra, C.toad) || this.live(C.toad) || aquas === 0) ? 240 : BLOCK;
      }
      case C.kragen: return !this.live(C.kragen) && free.length >= 2 ? this.foes.length ? 297 : 267 : BLOCK;
      case C.dweller: {
        if (this.live(C.dweller) || free.length < 2) return BLOCK;
        return this.foeGrave.some(x => this.graveThreat(x)) ? 299 : this.live(C.toad) ? 273 : 251;
      }
      case C.virtuousDragon: return free.length >= 2 && !this.live(C.virtuousDragon) ? 218 : BLOCK;
      case C.rayLancer: {
        const upgrade = bodies.some(x => this.canUpgradeBahamut(x)) ||
          xyz.some(x => (x.rank ?? 0) <= 4 && (materialCount(x) < 1 || x.code === C.utopicFuture));
        const discard = this.hand.some(x => (type(x) & (SPELL | TRAP)) && x.code !== C.imperm && x.code !== C.dominus);
        if (upgrade && discard && (!onTurnOne || bodies.some(x => x.code === C.bahamut && materialCount(x) === 0)))
          return this.state.phase === MP1 ? 285 : 231;
        return free.filter(x => level(x) === 4).length >= 3 && !onTurnOne ? 216 : BLOCK;
      }
      case C.fortress: return xyz.some(x => (x.rank === 3 || x.rank === 4) && materialCount(x) < 2) &&
        this.library.some(x => x.code === C.armoredXyz || x.code === C.unveiledMail) ? 209 : BLOCK;
      case C.crystalzeroLancer: return !this.live(c.code) && xyz.some(x => x.rank === 5 && materialCount(x) > 0) ? 214 : BLOCK;
      case C.darkKnightLancer: return !this.live(c.code) && xyz.some(x => x.rank === 5 || x.rank === 6) &&
        (this.has(this.grave, C.unveiledMail) || this.has(this.hand, C.unveiledMail) || this.has(this.grave, C.armoredXyz)) ? 232 : BLOCK;
      case C.sharkDrake: return free.filter(x => level(x) === 4 || x.code === C.abyssShark).length >= 3 && !onTurnOne ?
        this.memory.numberDouble && this.foes.some(x => this.battleDamage(c, x, true) >= this.state.lp[1]) ? 445 : 194 : BLOCK;
      case C.darkShark: return this.has(this.board, C.sharkDrake) && this.hand.some(x => type(x) & SPELL) ? 229 : BLOCK;
      case C.utopicFuture: return xyz.length >= 2 && this.has(this.extra, C.utopicDracoFuture) ? 223 : BLOCK;
      case C.utopicDracoFuture: return this.has(this.board, C.utopicFuture) || xyz.length >= 3 ? 283 : BLOCK;
      case C.abysstrite: {
        if (free.length < 2 || this.live(c.code)) return BLOCK;
        const revival = this.grave.some(x => level(x) <= 7 && !!(race(x) & (AQUA | FISH | SEA_SERPENT)));
        const bounceRoute = !onTurnOne && this.has(this.extra, C.poseidraAbyss) &&
          this.enemies().filter(x => this.removal(x, 'return', false) >= 42).length >= 2;
        return bounceRoute ? 316 : revival ? 304 : 248;
      }
      case C.abyssgaios: return free.length >= 2 && !this.live(c.code) ? onTurnOne ? 297 : this.foes.length > 1 ? 291 : 269 : BLOCK;
      case C.poseidraAbyss: {
        const targets = this.enemies().filter(x => this.removal(x, 'return', false) >= 42);
        const trite = this.board.find(x => x.code === C.abysstrite && face(x));
        const needed = !this.live(C.abyssgaios) || targets.length >= 2;
        if (needed && (targets.length >= 2 || targets.length === 1 && this.bestRemoval('return', targets, false) >= 55)) return 325;
        if (trite && materialCount(trite) && !this.live(C.abyssgaios)) return onTurnOne ? 205 : 249;
        return free.filter(x => level(x) === 7).length >= 3 ? 230 : BLOCK;
      }
      case C.dragite:
        return !this.live(c.code) && free.length >= 2 && (this.grave.some(water) || free.some(water)) ? 319 : BLOCK;
      case C.gymir: return free.length >= 2 && !this.live(c.code) ? 302 : BLOCK;
      case C.primaDonna: case C.deepSeaRepetiteur: case C.croco: case C.graydleDragon:
        return free.length >= 2 ? this.bestRemoval() > 0 ? 237 : 201 : BLOCK;
      case C.coralAnemone: {
        const revivals = this.grave.filter(x => water(x) && attack(x) <= 1500 && !this.live(C.necrovalley));
        if (free.length < 2 || !revivals.length) return BLOCK;
        const preserveSeven = free.filter(x => level(x) !== 7).length >= 2;
        const liveTuner = revivals.some(x => x.code === C.minstrel || x.code === C.mirrorMage);
        if (free.some(x => level(x) === 7) && !preserveSeven) return 147;
        return preserveSeven && liveTuner ? 267 : 227;
      }
      case C.abyssLink: {
        const disposable = free.filter(x => level(x) !== 7 && x.code !== C.penguin).length;
        return !this.live(c.code) && (disposable >= 2 || free.length >= 3 && !this.ownTurn) ? 209 : BLOCK;
      }
      case C.rageNeoDaedalus: {
        if (this.live(c.code) || !this.rageMaterials(free)) return BLOCK;
        const revival = [...free, ...this.grave].filter(x => this.rageRevives(x)).length;
        const wipe = this.rageWipeValue();
        return wipe >= 62 ? 318 + wipe / 12 : revival >= 2 && this.rageExtraRoom(free) ? 277 : BLOCK;
      }
      case C.trueDaedalus: case C.atlantisDaedalus:
        return free.length >= 2 && (this.live(C.atlantis) || this.live(C.legendaryCity)) ? 226 : BLOCK;
      case C.judgeBuster: return free.length >= 2 && !this.live(c.code) ? this.live(C.toad) ? 238 : 207 : BLOCK;
      case C.catShark: return !onTurnOne && this.state.phase === MP1 && free.filter(x => level(x) === 2).length >= 2 &&
        bodies.some(x => this.catSharkGain(x) > 0) ? 258 : BLOCK;
      case C.ipMasquerena: return (onTurnOne || this.state.phase === MP2) &&
        this.has(this.extra, C.spLittleKnight) && this.ipMaterials() ? 207 : BLOCK;
      case C.spLittleKnight: {
        if (free.length < 2 || !free.some(x => type(x) & EXTRA_TYPES) || this.live(c.code)) return BLOCK;
        const fieldThreat = this.bestRemoval('banish') >= 45;
        const graveThreat = this.foeGrave.some(x => this.graveThreat(x));
        return fieldThreat || graveThreat ? (this.variant === 'paleo' ? 291 : 250) : BLOCK;
      }
      case C.zeus: {
        const upgrade = bodies.some(x => face(x) && !!(type(x) & XYZ) && this.worthZeus(x));
        return this.state.phase === MP2 && upgrade ? 315 : BLOCK;
      }
      case C.downerd: {
        const upgrade = bodies.some(x => (x.rank ?? 0) <= 3 && this.zeusPlatform(x) && materialCount(x) < 3);
        return this.state.phase === MP2 && upgrade && this.has(this.extra, C.zeus) && this.worthZeus() ? 335 : BLOCK;
      }
      case C.crumbleLog: case C.onibimaru: return free.length >= 2 && this.foes.some(face) ? 212 : BLOCK;
      case C.centaurea: return free.length >= 2 && !onTurnOne && this.foes.length && this.worthZeus() &&
        this.has(this.extra, C.zeus) && this.summonAllowed(candidate(C.zeus, EXTRA)) ? 273 : free.length >= 2 ? 142 : BLOCK;
      case C.dragonGate:
        return bodies.some(x => this.dragonGateMaterial(x)) ? this.state.turn > 1 && this.foes.length ? 256 : 169 : BLOCK;
      case C.mosquito: case C.cambroraster: case C.maneki:
        return free.length >= 2 && (!onTurnOne || !this.board.some(isBoss)) ? 142 : BLOCK;
      default: return BLOCK;
    }
  }

  private taxAdjusted(score: number, origin: number, card?: Card) {
    const tax = this.memory.taxFor(origin);
    if (score <= 0 || !tax) return score;
    const interaction = this.board.filter(c => face(c) && !disabled(c) &&
      (isBoss(c) && c.code !== C.gigantic || c.code === C.ipMasquerena)).length +
      this.backrow.filter(c => !face(c) && [C.imperm, C.daruma, C.droplet, 41420027].some(code => code === c.code)).length;
    const lethal = card && this.ownTurn && this.state.turn > 1 &&
      this.foes.some(c => this.battleDamage(card, c, this.memory.numberDouble) >= this.state.lp[1]);
    const breakthrough = this.ownTurn && this.bestRemoval('send') >= 110;
    if (interaction >= 2 && !lethal && !breakthrough ||
      interaction >= 1 && this.memory.taxDraws > 0 && score < 290 && !lethal && !breakthrough) return BLOCK;
    return score - tax * (lethal ? 0 : 72);
  }

  private divaTargets() {
    return this.library.filter(x => race(x) === SEA_SERPENT && level(x) > 0 && level(x) <= 3 && this.summonAllowed(x));
  }

  private isUmi(c: Card) {
    return c.alias === 22702055 || [22702055, C.atlantis, C.rageNeoDaedalus, C.trueDaedalus].includes(c.code);
  }

  private rageRevives(c: Card) {
    return !this.live(C.necrovalley) && this.summonAllowed({ ...c, location: GY }) &&
      [C.rageNeoDaedalus, C.trueDaedalus, C.atlantisVortex, C.atlantisDaedalus, C.atlantisWarrior,
        C.atlantisArm].some(code => code === c.code) && !!(type(c) & MONSTER);
  }

  private rageMaterials(free: readonly Card[]) {
    const city = this.live(C.atlantis);
    return free.length >= 4 || city && (free.length >= 3 ||
      free.length === 2 && [...this.hand, ...this.backrow].some(c => c.code === C.atlantisArm && !disabled(c)));
  }

  private rageLinkRoom(c: Card, board = this.board) {
    const mask = c.linkedZone ?? (c.sequence === 5 ? 0b00111 : c.sequence === 6 ? 0b11100 : 0);
    return [0, 1, 2, 3, 4].filter(sequence =>
      mask & (1 << sequence) && !board.some(x => x.sequence === sequence)).length;
  }

  private rageExtraRoom(materials: readonly Card[]) {
    return [5, 6].some(sequence =>
      !this.foes.some(x => x.sequence >= 5 && x.sequence + sequence === 11) &&
      !this.board.some(x => x.sequence === sequence && !materials.some(c => slot(c) === slot(x))));
  }

  private rageWipeValue(source?: Card) {
    const costs = [...this.board, ...this.backrow].filter(c => face(c) && this.isUmi(c) && c.canSendToGrave !== false &&
      (source || c.code !== C.rageNeoDaedalus));
    const cost = Math.min(Infinity, ...costs.map(c => this.retain(c) + (isBoss(c) ? 125 : 0)));
    const loss = [...this.board, ...this.backrow].filter(c => !face(c) || !this.isUmi(c))
      .reduce((sum, c) => sum + Math.max(14, this.retain(c) * (isBoss(c) && !disabled(c) ? 1 : 0.45)), 0);
    const gain = this.enemies().filter(c => !face(c) || !this.isUmi(c)).reduce((sum, c) =>
      sum + Math.max(0, this.removal(c, 'send', false)), 0);
    return gain - loss - cost * 0.45;
  }

  private darumaValue() {
    const own = this.bodies();
    const foe = this.foes.filter(face);
    const staysUp = (c: Card) => !!(type(c) & (LINK | TOKEN)) || c.canSet === false || c.effectImmune;
    if (![...own, ...foe].some(c => !staysUp(c))) return BLOCK;
    const losing = own.reduce((sum, c) => sum + (staysUp(c) ? isBoss(c) || c.code === C.ipMasquerena ? 140 : 63 :
      isBoss(c) && !disabled(c) ? 92 : 20), 0);
    const gain = foe.reduce((sum, c) => sum + (staysUp(c) ? Math.max(45, this.removal(c, 'send', false)) :
      Math.max(16, this.negate(c, false) * 0.72)), 0);
    const imminent = !this.ownTurn && this.battle && foe.filter(c => (c.position ?? 0) & ATTACK)
      .reduce((sum, c) => sum + attack(c), 0) >= this.state.lp[0] && !own.some(c => !staysUp(c));
    return gain > losing + 25 || imminent && gain > 0 ? 200 + Math.max(0, gain - losing) / 3 : BLOCK;
  }

  private activation(c: Card, desc: number): number {
    if (c.location === SZ && c.sequence < 5 && c.code !== C.imperm && (type(c) & 6) &&
      this.memory.impermColumns.has(c.sequence)) return BLOCK;
    if (c.location === HAND && c.code !== C.imperm && (type(c) & 6) && !(type(c) & 0x80000) &&
      this.memory.impermColumns.size > 0 &&
      ![0, 1, 2, 3, 4].some(seq => !this.memory.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq)))
      return BLOCK;
    const score = this.activationValue(c, desc);
    const id = c.code, i = effectIndex(id, desc);
    if ([C.starter, C.gigantic, C.angler, C.diva].some(code => code === id) ||
      id === C.toad && i === 0) return this.taxAdjusted(score, DECK);
    if (id === C.beaver || id === C.cutter) {
      const canUseGrave = id === C.beaver && this.grave.some(x => x.code === C.beaver || x.code === C.angler);
      return canUseGrave && this.memory.taxFor(GY) < this.memory.taxFor(DECK)
        ? this.taxAdjusted(score, GY) : this.taxAdjusted(score, DECK);
    }
    if (id === C.lode && c.location === SZ && face(c)) {
      const origins = [...this.library, ...this.hand, ...this.grave]
        .filter(x => (type(x) & MONSTER) && !(type(x) & 0x20) && !(type(x) & 0x4000))
        .map(x => x.location);
      const minOrigin = origins.sort((a, b) => this.memory.taxFor(a) - this.memory.taxFor(b))[0] ?? DECK;
      return this.taxAdjusted(score, minOrigin);
    }
    if (id === C.bahamut || id === C.readyFusion || id === C.kragen && i === 1)
      return this.taxAdjusted(score, EXTRA);
    if (id === C.abyssShark || id === C.bigJaws && c.location === HAND) return this.taxAdjusted(score, HAND);
    if (PALEO.has(id) && c.location === GY || id === ronintoadin || id === C.rageNeoDaedalus && i !== 2 ||
      id === C.coralAnemone && c.location === MZ && i !== 1)
      return this.taxAdjusted(score, GY);
    return score;
  }

  private activationValue(c: Card, desc: number): number {
    const id = c.code, i = effectIndex(id, desc), enemy = this.topEnemy();
    if (disabled(c) || type(c) & MONSTER && (attribute(c) & this.memory.effectAttributes)) return BLOCK;
    if (this.memory.primiteLock && c.location === MZ && this.memory.specialSlots.has(slot(c))) return BLOCK;
    const threat = enemy ? this.threat(enemy) : 0;
    const fresh = c.location === HAND || c.location === SZ && !face(c);
    const opponentWindow = !this.ownTurn && this.state.phase !== END && !this.battle;
    const pop = this.bestRemoval(), faceUp = this.foes.filter(face);
    const canExtend = this.room() > 0;
    const negate = Math.max(0, ...faceUp.map(x => this.negate(x)));
    if (HANDTRAPS.has(id) && id !== C.ash && id !== C.veiler && !guardHandTrapPhase(id, this.ownTurn, this.state.phase, this.state.phase === END))
      return BLOCK;
    if (id === C.dominus && !enemy) return BLOCK;
    if (id === C.dominus && c.location === HAND) {
      // Beaver (EARTH) and Dragite (WATER) make the restriction deck-dependent.
      const earthRoute = this.variant === 'spright' && this.has(this.hand, C.beaver) && !this.board.length;
      const lightRoute = this.hand.some(x => (attribute(x) & 16) && x.code !== C.veiler);
      if ((earthRoute || lightRoute) && threat < 96) return BLOCK;
    }
    const staple = standardHandTrapScore(c, this.frame, {
      stopDraw: () => this.ownTurn && this.hand.some(x => this.normalScore(x) >= 150 || x.code === C.starter || x.code === C.readyFusion),
      protectBoard: this.board.some(isBoss), preserveLightRoute: false, priorityFieldTargets: BOSSES,
      breakingBoard: this.ownTurn, minimumAshThreat: 60, minimumFieldThreat: 55,
    });
    if (staple !== undefined) {
      if (staple <= 0) return BLOCK;
      if (enemy && this.priorityEffect(enemy)) return staple + (id === C.imperm ? 120 : id === C.ash ? 115 : 103);
      return staple;
    }

    if (PALEO.has(id) && c.location === GY)
      return canExtend && !this.redirects() && this.summonAllowed(candidate(C.frogSlime, GY)) ? 167 + (this.live(C.opabinia) ? 10 : 0) : BLOCK;

    switch (id) {
      case C.toad:
        if (i === 2 || c.location === GY) return 350;
        if (i === 0 || i < 0 && this.state.phase === STANDBY && !enemy)
          return canExtend && this.library.some(x => FROGS.has(x.code) && this.summonAllowed(x)) ? 313 : BLOCK;
        return i === 1 || i < 0 ? this.toadNegate(c, enemy) : BLOCK;
      case C.swap:
        if (i === 0 || this.p.opcode === 11 && c.location === MZ) return canExtend && this.hand.some(x => x.code === dupeFrog || x.code === ronintoadin)
          && !this.spent(C.swap, 0) ? 161 : BLOCK;
        return [...this.library, ...this.bodies()].some(x => this.swapDumpValue(x) > 0) ? 344 : BLOCK;
      case ronintoadin: return c.location === GY && canExtend && this.summonAllowed(c) ? 297 : BLOCK;
      case dupeFrog: return c.location === GY && !this.memory.searchLocked ? 275 : BLOCK;
      case C.blue: case C.jet: return !this.memory.searchLocked ? 330 : BLOCK;
      case C.red: case C.carrot: {
        if (!enemy || publicProtocolProtection(enemy, this.frame)) return BLOCK;
        const fodder = this.bodies().filter(x => slot(x) !== slot(c) && two(x));
        const cheap = fodder.some(x => !isBoss(x) || disabled(x) ||
          x.code === C.gigantic && attack(x) < 2000 && this.spent(x.code, -1));
        const protectsBoard = publicEffectClearsBoard(enemy) ||
          enemy.targets?.some(t => t.controller === 0 && this.bodies().some(x => slot(x) === slot(t) && isBoss(x)));
        if (!cheap && !protectsBoard && !fodder.some(x => x.code === C.gigantic && threat >= 97)) return BLOCK;
        return threat >= (cheap ? 59 : 82) || protectsBoard ? 190 + threat : BLOCK;
      }
      case C.beaver: case C.angler:
        return canExtend && !this.redirects() ? 320 : BLOCK;
      case C.diva: return canExtend && this.divaTargets().length ? 322 : BLOCK;
      case C.ixeep: return canExtend && this.summonAllowed(c) ? 275 : BLOCK;
      case C.starter: {
        const legal = this.library.filter(x => SPRIGHT.has(x.code) && attack(x) < this.state.lp[0] && this.summonAllowed(x));
        if (!canExtend || !legal.length) return BLOCK;
        if (!this.ownTurn) return this.state.phase === END ? 154 : BLOCK;
        if (!this.main || this.shouldSaveZeus()) return BLOCK;
        const openingNormal = this.hasNormalStarter();
        if (openingNormal && !this.bodies().some(two)) return enemy ? 242 : 154;
        const freshSearch = legal.some(x => this.liveSprightSearch(x.code));
        return freshSearch ? 274 : this.bodies().some(two) ? 249 : 182;
      }
      case C.gigantic: return this.ownTurn && canExtend && !this.shouldSaveZeus() && this.library.some(x =>
        type(x) & MONSTER && level(x) === 2 && this.summonAllowed(x)) ? 303 : BLOCK;
      case C.sprind: {
        const summon = this.memory.recentSpecial;
        const justSummoned = summon?.code === id && summon.controller === c.controller && summon.sequence === c.sequence;
        if (i === 0 || i < 0 && (justSummoned || !summon && this.p.opcode === 12))
          return !this.memory.primiteLock && this.sprindCanDump() ? 349 : BLOCK;
        return this.bestRemoval('return', this.foes) >= (this.ownTurn ? 47 : 54) ? 225 + pop / 3 : BLOCK;
      }
      case C.gammaBurst: return this.gammaBurstScore(c);

      case C.beryl: {
        if (i === 2 || c.location === GY) return this.live(C.necrovalley) ? BLOCK : 294;
        if (i !== 1) return this.backroom() && this.library.some(x =>
          x.code === C.lode || x.code === C.drill || x.code === C.primiteRoar) ? 342 : BLOCK;
        const graveRoar = this.has(this.grave, C.primiteRoar) || this.has(this.backrow, C.primiteRoar) && this.bodies().length === 1;
        return !this.redirects() && this.has(this.library, C.frogSlime) && graveRoar && !this.live(C.lode) ? 151 : BLOCK;
      }
      case C.lode:
        if (fresh) return !this.memory.searchLocked ? 284 : BLOCK;
        if (!this.main || !canExtend || ![this.library, this.grave, this.hand].some(x => this.has(x, C.frogSlime))) return BLOCK;
        const partner = this.bodies().some(x => level(x) === 2 && aqua(x) && !isBoss(x));
        return partner && !this.live(C.toad) && this.has(this.extra, C.toad) ? 250 : 177;
      case C.drill: {
        if (c.location === GY || i === 1) return this.backroom() && !this.live(C.necrovalley) &&
          this.bodies().some(x => x.code === C.beryl || (BigInt(x.setcode ?? 0) & 0xfffn) === 0x1b9n) ? 295 : BLOCK;
        const target = Math.max(0, ...this.enemies()
          .filter(x => x.location !== MZ || !DRILL_PROTECTED_MONSTERS.has(x.code))
          .map(x => this.drillTargetValue(x)));
        return target >= (this.ownTurn ? 48 : 65) ? 226 + Math.min(target, 170) / 2 : BLOCK;
      }
      case C.primiteRoar: {
        if (this.ownTurn || this.state.phase < MP1) return BLOCK;
        if (c.location === GY) return (this.main || this.battle) && this.bestRemoval('return', faceUp) >= 51 ? 243 : BLOCK;
        const hasBody = this.has(this.library, C.frogSlime) || !this.live(C.necrovalley) && this.has(this.grave, C.frogSlime);
        if (!this.board.length && hasBody && (this.state.phase === END || this.battle && this.foes.some(x => attack(x) > 0))) return 213;
        const pair = this.memory.currentBattle;
        return this.battle && pair?.target && this.bodies().some(x => slot(x) === slot(pair.target!) &&
          (x.code === C.frogSlime || x.code === C.beryl)) ? 131 : BLOCK;
      }
      case C.gelslime:
        if (i === 1) return this.battle && !this.ownTurn && this.bodies().filter(x => !isBoss(x)).length >= 2 ? 190 : BLOCK;
        return canExtend && this.summonAllowed(c) ? 286 : BLOCK;
      case C.mirrorMage: return c.location === GY || i === 1 ? !this.memory.searchLocked ? 294 : BLOCK : BLOCK;
      case C.iceBarrierWall:
        return fresh && canExtend && this.has(this.grave, C.mirrorMage) && !this.live(C.necrovalley) ? 292 : BLOCK;
      case C.marrella: {
        if (!this.library.some(x => type(x) & TRAP) || this.redirects()) return BLOCK;
        const raisesPaleo = this.grave.some(x => PALEO.has(x.code)) && this.room() > 0;
        const setsUpRollback = !this.has(this.grave, C.rollback) && this.has(this.library, C.rollback);
        if (raisesPaleo) return 193;
        return setsUpRollback || this.state.phase === END ? 166 : 130;
      }
      case C.leanchoilia: return this.cards.some(x => x.location === BANISHED && face(x)) ? 158 : BLOCK;
      case C.hallucigenia:
        return this.battle && (this.ownTurn && this.bodies().length > 0 || !this.ownTurn && this.foes.some(x => attack(x) > 0)) ? 204 : BLOCK;
      case C.canadia:
        return faceUp.some(x => this.canadiaValue(x) >= (this.ownTurn ? 64 : 55)) ? 202 + threat / 4 : BLOCK;
      case C.opabinia: return !this.memory.searchLocked && this.library.some(x => PALEO.has(x.code)) ? 315 : BLOCK;
      case C.anomalocaris: return i === 0 ? !this.memory.drawLocked ? 285 : BLOCK : pop >= 50 ? 200 + pop / 2 : BLOCK;
      case C.cambroraster: return i === 1 ? 224 : this.backrow.some(x => !face(x)) && this.library.some(x => PALEO.has(x.code)) ? 177 : BLOCK;
      case C.trapTracks: return this.backrow.some(x => slot(x) !== slot(c) && (!face(x) || !this.live(C.lode))) &&
        this.library.some(x => type(x) & TRAP) ? this.grave.filter(x => type(x) & TRAP).length >= 2 ? 198 : this.state.phase === END ? 155 : BLOCK : BLOCK;
      case C.rollback: {
        const traps = c.location === GY ? this.grave : this.foeGrave;
        return this.state.lp[0] > 1700 && traps.some(x => this.trapCopyValue(x) > 100) ? 166 + threat / 4 : BLOCK;
      }
      case C.daruma: return this.darumaValue();
      case C.elementalBurst: return this.enemies().length >= 3 && !this.board.some(isBoss) ? 213 : BLOCK;
      case C.cutter: return canExtend && this.library.some(x => water(x) && (race(x) & FISH) && x.code !== id && level(x) === level(c))
        ? 308 : 180;
      case C.bigJaws:
        return c.location === HAND || i === 0 ? canExtend && this.summonAllowed(c) ? 280 : BLOCK :
          !this.memory.searchLocked ? 323 : BLOCK;
      case C.abyssShark:
        return canExtend && this.summonAllowed(c) && (!this.has(this.hand, C.readyFusion) || this.bodies().some(x => level(x) === 4))
          ? 265 : 188;
      case C.crystalShark: {
        if (!canExtend || !this.summonAllowed(c) || c.location === GY && this.live(C.necrovalley)) return BLOCK;
        if (![...this.foes, ...this.board].some(x => this.crystalTarget(x))) return BLOCK;
        if (this.crystalExtends()) return 308;
        return this.ownTurn && this.state.turn > 1 ? 209 : BLOCK;
      }
      case C.readyFusion: return this.state.lp[0] > 1000 && canExtend && this.extra.some(x => x.code === C.rareFish && this.summonAllowed(x)) ? 337 : BLOCK;
      case C.foolish:
        return !this.redirects() && (this.liveAngler() || this.frogRevivalLive() ||
          this.has(this.library, C.crystalShark) && this.canFoolishCrystal()) ? 236 : BLOCK;
      case C.lifelessLeaffish: return c.location === GY ? !this.memory.drawLocked ? 165 : BLOCK : !this.redirects() ? 312 : BLOCK;
      case C.drakeShark: return c.location === HAND ? canExtend && this.summonAllowed(c) ? 297 : BLOCK : this.foeBackrow.length ? 242 : BLOCK;
      case C.xyzRemora: return canExtend && this.summonAllowed(c) ? 270 : BLOCK;
      case C.bahamut: {
        if (!canExtend) return BLOCK;
        if (this.isBattleCandidate(c)) return BLOCK; // The effect prevents Bahamut from attacking for the rest of the turn.
        if (!this.live(C.toad) && this.extra.some(x => x.code === C.toad && this.summonAllowed(x))) return 344;
        return this.extra.some(x => x.code === C.virtuousDragon && this.summonAllowed(x)) ? 260 : BLOCK;
      }
      case C.sharkDrake: {
        const destroyed = this.memory.battleDestroyed;
        if (!this.ownTurn || !this.battle || !destroyed || this.live(C.necrovalley) ||
          c.overlays && !materialCount(c) || this.memory.noMoreSpecial) return BLOCK;
        const defender = { ...destroyed, location: MZ, position: ATTACK, attack: Math.max(0, attack(destroyed) - 1000) };
        const damage = this.battleDamage(c, defender, this.memory.numberDouble);
        if (damage >= this.state.lp[1]) return 450;
        const direct = this.foes.length ? 0 : Math.max(0, ...this.bodies().filter(x =>
          x.code !== C.sharkDrake && (x.position ?? 0) & ATTACK && !this.memory.attacked.has(slot(x))).map(x => this.battleDamage(x)));
        return damage > direct && damage >= 1000 && this.removal(defender, 'send', false) < 85
          ? this.taxAdjusted(230, GY) : BLOCK;
      }
      case C.kragen: {
        if (i === 1) return canExtend && this.summonAllowed(candidate(C.kragen, EXTRA)) ? 300 : BLOCK;
        // The live Kragen itself changes the attribute of all face-up monsters.
        const targets = this.live(C.kragen) ? faceUp : faceUp.filter(water);
        return this.bestRemoval('destroy', targets, false) >= 40 || targets.some(x => this.burnDamage(x) >= this.state.lp[1])
          ? 224 + pop / 3 : BLOCK;
      }
      case C.dweller: {
        const setup = enemy && enemy.location !== GY && (publicEffectMovesFromGrave(enemy) || publicEffectSendsToGrave(enemy));
        const graveThreat = this.foeGrave.some(x => this.graveThreat(x));
        const early = opponentWindow && this.state.phase <= MP1 && enemy?.location !== GY &&
          (graveThreat || this.state.phase === STANDBY && this.foeGrave.length === 0);
        return setup || early ? 245 : BLOCK;
      }
      case C.virtuousDragon:
        return i === 0 ? !this.memory.searchLocked ? 297 : BLOCK :
          i === 2 ? this.foes.some(c => (type(c) & XYZ) && materialCount(c)) ? 228 : BLOCK :
            this.grave.some(x => x.code !== id && !!(race(x) & (AQUA | FISH | SEA_SERPENT))) ? 205 : BLOCK;
      case C.virtuousTorrent:
        return pop >= 48 && (this.variant !== 'mermail' || this.board.some(x => type(x) & XYZ)) ? 229 + pop / 4 : BLOCK;
      case C.fortress: return this.library.some(x => x.code === C.armoredXyz || x.code === C.unveiledMail) && !this.memory.searchLocked ? 286 : BLOCK;
      case C.unveiledMail: return (c.location === GY || !this.ownTurn || this.main) && this.board.some(x => type(x) & XYZ) ? 167 : BLOCK;
      case C.armoredXyz: return c.location === GY ? this.grave.some(x => type(x) & XYZ) && this.board.some(x => type(x) & XYZ) ? 192 : BLOCK :
        this.bodies().filter(x => !isBoss(x)).length >= 1 ? 175 : BLOCK;
      case C.rayLancer: return this.foes.length && (this.battle || this.state.phase === 0x08) ? 223 : BLOCK;
      case C.darkKnightLancer: return i === 1 ? this.grave.some(x => x.code === C.armoredXyz || x.code === C.unveiledMail) ? 230 : 140 :
        this.foes.length ? 249 + pop / 3 : BLOCK;
      case C.crystalzeroLancer: return i === 0 ? negate >= 55 ? 228 : BLOCK : 175;
      case C.neptabyss:
        return c.location === GY || i === 1 ? canExtend ? 341 : BLOCK :
          !this.redirects() && this.library.some(x => ATLANTEAN.has(x.code) && x.code !== id) ? 346 : BLOCK;
      case C.dragoons: return !this.memory.searchLocked ? 340 : BLOCK;
      case C.heavyInfantry: return this.enemies().some(face) ? 302 : BLOCK;
      case C.abyssrhine:
        if (c.location === GY || i === 1) {
          const canTrigger = this.hand.some(x => x.code === C.shadowSquad || x.code === C.dragoons || x.code === C.neptabyss || x.code === C.heavyInfantry && pop > 0);
          return !this.memory.drawLocked && !this.redirects() && canTrigger ? 232 : BLOCK;
        }
        if (this.redirects() || !this.library.some(x => level(x) === 7 && (race(x) & (AQUA | FISH | SEA_SERPENT))))
          return BLOCK;
        const releases = [...this.hand, ...this.bodies()].filter(x => x.code !== id && (ATLANTEAN.has(x.code) || MERMAIL.has(x.code)));
        const cheapRelease = releases.some(x => x.code !== C.abyssteus && !isBoss(x) &&
          (x.code !== C.neptabyss || x.location !== MZ || this.spent(x.code, 0)));
        return cheapRelease && (canExtend || !this.memory.searchLocked) ? 308 : 234;
      case C.abyssteus:
        return c.location === HAND || i === 0 ? canExtend && !this.redirects() && this.summonAllowed(c) ? 301 : BLOCK :
          !this.memory.searchLocked ? 321 : BLOCK;
      case C.shadowSquad:
        if (c.location === GY || i === 1) return canExtend ? 335 : BLOCK;
        if (this.redirects() || !this.extra.some(x => (x.code === C.abysstrite || x.code === C.abyssgaios) && this.summonAllowed(x)) ||
            this.live(C.abysstrite) || this.live(C.abyssgaios)) return BLOCK;
        if (this.p.choices?.some(o => o.label === L.special &&
          (o.card?.code === C.toad || o.card?.code === C.dragite || o.card?.code === C.gymir))) return 178;
        return this.bodies().filter(x => water(x) && level(x) > 0).length >= 2 ? 314 : BLOCK;
      case C.poseidra:
        if (i === 0 || c.location === HAND) {
          const materialOnHand = this.hand.some(x => x.code !== id && water(x));
          const boardFodder = this.bodies().some(x => water(x) && !isBoss(x) &&
            (x.code !== C.neptabyss || this.spent(x.code, 0) || disabled(x)));
          return canExtend && !this.redirects() && this.summonAllowed(c) && (materialOnHand || boardFodder) ? 287 : BLOCK;
        }
        return this.enemies().length > 0 && !this.redirects() ? 332 : BLOCK;
      case C.atlantisArm: return i === 1 ? enemy && threat >= 63 ? 195 + threat : BLOCK : canExtend ? 298 : BLOCK;
      case C.atlantisWarrior:
        return c.location === GY ? canExtend && this.summonAllowed(c) ? 254 : BLOCK : !this.memory.searchLocked ? 239 : BLOCK;
      case C.legendaryCity:
        if (c.location === GY) return !this.memory.searchLocked ? 306 : BLOCK;
        if (fresh) return !this.live(C.legendaryCity) && !this.live(C.atlantis) ? 241 : BLOCK;
        return this.has(this.library, C.atlantis) && this.readyForAtlantis() ? 229 : BLOCK;
      case C.atlantis: return this.readyForAtlantis() ? 192 : BLOCK;
      case C.echoingCity: return i === 1 || c.location === GY ? this.battle || this.main && this.state.turn > 1 ? 172 : BLOCK :
        !this.memory.searchLocked ? 264 : BLOCK;
      case C.atlantisDaedalus:
        if (c.location === HAND) return canExtend && this.summonAllowed(c) ? 319 : BLOCK;
        if (i === 1) return this.bestRemoval('send', this.enemies(), false) >= 42 ? 327 : this.readyForAtlantis() ? 218 : BLOCK;
        return BLOCK;
      case C.rageNeoDaedalus:
        if (i === 2) {
          const wipe = this.rageWipeValue(c);
          return wipe >= 42 ? 265 + wipe / 8 : BLOCK;
        }
        return canExtend && this.rageLinkRoom(c) > 0 && this.grave.some(x => this.rageRevives(x)) &&
          (!this.ownTurn || !this.p.choices?.some(o => o.label === L.special && o.card &&
            o.card.code !== c.code && this.summonScore(this.detail(o.card)) > 220)) ? 225 : BLOCK;
      case C.atlantisVortex: case C.trueDaedalus:
        return i === 1 || c.location === GY ? 274 : this.bestRemoval('send') >= 50 || canExtend ? 255 : BLOCK;
      case C.abysstrite: return i === 1 ? this.backroom() && this.library.some(x => x.code === C.armoredXyz) ? 246 : BLOCK : canExtend ? 318 : BLOCK;
      case C.abyssgaios: {
        const relevant = faceUp.filter(x => !disabled(x) && attack(x) < attack(c));
        const activeSource = enemy?.location === MZ && threat >= 58 &&
          relevant.some(x => x.code === enemy.card && x.sequence === enemy.sequence);
        return activeSource || relevant.some(x => this.negate(x, false) >= 60) ? 220 + threat : BLOCK;
      }
      case C.poseidraAbyss: return c.location === GY || i === 2 ? this.room() >= 3 ? 295 : BLOCK :
        this.bestRemoval('return', this.enemies(), false) >= 45 ? 275 + pop / 4 : BLOCK;
      case C.abyssLink: {
        const recovery = i === 2 || i < 0 && c.location !== MZ;
        if (recovery) return !this.memory.searchLocked && this.library.some(x => ATLANTEAN.has(x.code) || MERMAIL.has(x.code)) ? 335 : BLOCK;
        return [...this.library, ...this.grave].some(x => this.isAbyssEquip(x) &&
          (x.location !== GY || !this.live(C.necrovalley))) ? 252 : BLOCK;
      }
      case C.penguin:
        return !this.memory.searchLocked && this.extra.some(x => this.penguinRevealValue(x) > 0) &&
          (this.hand.some(x => this.penguinCost(x) > 180) ||
            !this.bodies().some(x => level(x) === 7) && this.hand.some(x => this.penguinCost(x) > 0)) ? 277 : BLOCK;
      case C.minstrel:
        if (c.location !== HAND) return this.grave.some(x => water(x) && level(x) >= 3 && level(x) <= 7) ? 292 : BLOCK;
        if (!this.memory.normalUsed && this.bodies().some(x => level(x) === 7 && water(x))) return 106;
        return this.hand.some(x => x.code !== id && water(x) && this.waterCost(x, id) > 100) ? 271 : BLOCK;
      case C.dragite:
        if (i !== 1) return this.enemies().length && this.library.some(x => race(x) & 256) ? 208 : BLOCK;
        if (!enemy) return BLOCK;
        return threat >= 65 || publicEffectClearsBoard(enemy) || publicEffectClearsBackrow(enemy) ||
          (threat >= 60 && enemy.location === SZ && this.bodies().some(x => isBoss(x) && x.code !== C.dragite))
          ? 200 + threat : BLOCK;
      case C.gymir: return c.location === GY || i === 1 ? canExtend ? 271 : BLOCK :
        enemy && (enemy.location === MZ || enemy.location === SZ || enemy.location === GY || publicEffectClearsBoard(enemy)) ? 238 + threat / 2 : BLOCK;
      case C.coralAnemone: case C.deepSeaRepetiteur: case C.primaDonna:
        return (i === 1 && c.location === GY || canExtend) ? 250 : BLOCK;
      case C.graydleDragon: return c.location === GY ? canExtend ? 263 : BLOCK : pop > 0 ? 236 + pop / 3 : BLOCK;
      case C.croco: return i === 0 ? !this.memory.drawLocked ? 303 : BLOCK : this.hand.length >= 2 && pop >= 80 ? 235 : BLOCK;
      case C.lightningStorm: return ![...this.board, ...this.backrow].some(face) &&
        Math.max(this.stormValue(true), this.stormValue(false)) >= 55 ? 336 : BLOCK;
      case C.ennomotos:
        if (i === 2) return this.battle && (this.ownTurn ? this.foes.some(x => face(x) &&
          attack(x) >= 2500 && (x.defense ?? 0) < 2500) : this.foes.some(x => attack(x) > 2500)) ? 223 : BLOCK;
        return enemy && [HAND, GY, BANISHED].some(location => location === enemy.location) && threat >= 70 ? 220 + threat : BLOCK;
      case C.powerFilter:
        return !this.live(id) && this.board.some(x => x.code === C.toad && !disabled(x)) &&
          !this.library.some(x => attack(x) <= 1000 && x.code === C.red && !this.live(C.red)) &&
          (!this.ownTurn || !this.hand.some(x => attack(x) <= 1000 && SPRIGHT.has(x.code))) ? 154 : BLOCK;
      case C.ironWall:
        return !this.live(id) && (enemy && (publicEffectMovesFromGrave(enemy) ||
          enemy.card === C.shifter || enemy.card === C.calledBy || enemy.card === C.crossout) ||
          !this.ownTurn && this.foeGrave.some(x => this.graveThreat(x)) &&
          !this.has(this.grave, C.rollback) && !this.has(this.grave, C.primiteRoar)) ? 256 : BLOCK;
      case C.threateningRoar:
        return !this.ownTurn && this.state.phase === 2 && (this.foes.some(x => attack(x) >= 1800) ||
          this.state.lp[0] <= 3000 || this.board.some(isBoss)) ? 185 : BLOCK;
      case C.oceanVortex:
        if (c.location === GY || i === 1) return !this.redirects() &&
          [...this.board, ...this.backrow].some(x => face(x) && this.isUmi(x) && x.canSendToGrave !== false) &&
          this.bestRemoval('send', this.foes, true) >= 85 ? 242 : BLOCK;
        return this.live(C.atlantis) && !this.ownTurn ? 294 : BLOCK;
      case C.mizuchi:
        return this.board.some(x => face(x) && MERMAIL.has(x.code)) && !this.live(id) ? 217 : BLOCK;
      case C.antiMagicArrows:
        return this.ownTurn && this.state.phase === 8 && this.foeBackrow.some(x => !face(x) || type(x) & TRAP) &&
          this.bodies().some(x => this.guardedAttack(x)) ? 245 : BLOCK;
      case C.raigeki: return this.bestRemoval('destroy', this.foes, false) >= 50 ? 263 : BLOCK;
      case C.duster: return this.foeBackrow.length && (this.foeBackrow.some(c => !face(c)) ||
        this.bestRemoval('destroy', this.foeBackrow, false) >= 47) ? 274 : BLOCK;
      case C.prosperity: return !this.memory.searchLocked && !this.memory.drawLocked && this.extra.length >= 3 &&
        this.battleEntryScore() < 440 ? 183 : BLOCK;
      case C.necrovalley: return !this.live(c.code) && (!this.ownTurn || this.main && !this.frame.chains.length) &&
        !this.has(this.grave, C.mirrorMage) && !this.has(this.grave, ronintoadin) &&
        !(this.variant === 'spright' && this.has(this.extra, C.toad) && !this.live(C.toad) &&
          this.frogRevivalLive() && this.hasNormalStarter()) ? 70 : BLOCK;
      case C.calledBy: {
        const revival = this.calledRevivalTarget(c);
        if (revival) {
          this.memory.calledTarget = revival;
          return 315;
        }
        if (calledEffectTarget(c, this.frame) !== undefined) return 310;
        return enemy?.location === GY && this.has(this.foeGrave, enemy.card) ? 278 : BLOCK;
      }
      case C.crossout: return this.crossoutCounterTarget() ? 285 + threat / 3 : BLOCK;
      case C.droplet: return negate >= 65 && this.hand.length + this.backrow.length > 1 && !this.redirects() ? 199 + threat / 2 : BLOCK;
      case C.shifter: return opponentWindow && !this.grave.length && !this.live(C.toad) && !this.redirects() &&
        !this.hand.some(x => x.code === C.angler || x.code === C.mirrorMage) ? 160 : BLOCK;
      case C.droll: return 175;
      case C.fuwalos: case C.purulia: return !this.enemies().length || this.state.phase <= STANDBY ? 158 : 125;
      case C.veiler: return enemy?.location === MZ && threat >= 58 ? 205 : BLOCK;
      case C.ipMasquerena:
        return !this.ownTurn && this.bodies().filter(x => !isBoss(x)).length >= 2 && this.has(this.extra, C.spLittleKnight) &&
          (pop >= 54 || this.foeGrave.some(x => this.graveThreat(x))) ? 218 : BLOCK;
      case C.spLittleKnight: return i !== 1
        ? (!this.spRuinsLethal() && (this.bestRemoval('banish') >= 49 || this.foeGrave.length) ? 284 : BLOCK)
        : enemy && threat >= 65 && this.foes.some(face) ? 229 + threat / 4 : BLOCK;
      case C.utopicFuture: return this.battle && this.foes.length ? 177 : BLOCK;
      case C.utopicDracoFuture: return enemy && threat >= 58 ? 245 + threat : BLOCK;
      case C.judgeBuster: {
        if (!enemy || c.overlays && materialCount(c) < 2 ||
            publicProtocolProtection(enemy, this.frame) || publicActivationNegationProtected(enemy, this.frame)) return BLOCK;
        if (this.state.lp[1] <= 500) return 500;
        const urgent = publicEffectClearsBoard(enemy) || enemy.targets?.some(t => t.controller === 0 && t.location === MZ);
        const threshold = this.state.phase === END ? 99 : 80;
        return urgent || threat >= threshold ? 224 + threat : BLOCK;
      }
      case C.zeus: return zeusReload(desc) ? 219 : zeusWipe(c, this.frame.chains, this.worthZeus(c)) ? 278 : BLOCK;
      case C.onibimaru: return i === 0 ? this.bestRemoval('banish', this.foes) >= 40 ? 243 : BLOCK : 220;
      case C.crumbleLog: return this.enemies().some(face) && negate >= 45 ? 238 : BLOCK;
      case C.dragonGate: return this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 ? 275 : BLOCK;
      case C.centaurea: case C.mosquito: return this.battle && this.foes.length ? 210 : BLOCK;
      case C.maneki: return canExtend && (enemy || this.foeGrave.length) ? 192 : BLOCK;
      case C.catShark: return this.ownTurn && this.battle && this.bodies().some(x => this.catSharkGain(x) > 0) ? 346 : BLOCK;
      default: return BLOCK;
    }
  }

  private canadiaValue(c: Card) {
    if ((type(c) & LINK) || !face(c) || !publicMonsterTargetable(c, this.frame)) return BLOCK;
    const materialDenial = (type(c) & XYZ) && materialCount(c) > 0 ? 65 : 0;
    const battleDenial = this.battle && !this.ownTurn && ((c.position ?? 0) & ATTACK) && attack(c) >= 1800 ? 60 : 0;
    return Math.max(this.negate(c), materialDenial, battleDenial);
  }

  private isAbyssEquip(c: Card) {
    return c.code === C.mizuchi || typeof c.setcode !== 'undefined' && (BigInt(c.setcode) & 0xfffn) === 0x75n && !!(type(c) & 0x40000);
  }

  private trapCopyValue(c: Card) {
    if (!(type(c) & TRAP) || c.code === C.rollback) return BLOCK;
    if (c.code === C.daruma) return this.darumaValue();
    if (c.code === C.canadia || c.code === C.hallucigenia || c.code === C.marrella || c.code === C.leanchoilia)
      return this.activation({ ...c, location: SZ, position: 8 }, 0);
    if (c.code === C.imperm || c.code === C.dominus) return this.topEnemy() ? 174 : BLOCK;
    return BLOCK;
  }

  private waterCost(c: Card, source: number): number {
    if (c.controller !== 0) return BLOCK;
    const guarded = guardBossCostScore(c, source, isBoss);
    if (guarded !== undefined) return guarded;
    const base = 125 - this.retain(c);
    if (this.redirects()) return base;
    if (source === C.swap || source === C.sprind) {
      if (c.code === C.angler && c.location !== MZ && c.location !== OVERLAY && this.has(this.library, C.beaver)) return 310;
      if (c.code === C.mirrorMage && !this.memory.searchLocked && this.has(this.library, C.iceBarrierWall)) return 262;
      if (c.code === ronintoadin && c.location === DECK) return 296;
      if (c.code === C.gelslime) return 228;
    }
    if (this.variant === 'mermail' &&
        (attribute(candidate(source, HAND)) & WATER) && (type(candidate(source, HAND)) & MONSTER)) {
      if (c.code === C.heavyInfantry && this.enemies().some(face)) return 310 + this.bestRemoval();
      if (c.code === C.dragoons && !this.memory.searchLocked) return 320;
      if (c.code === C.shadowSquad && this.room()) return 306;
      if (c.code === C.neptabyss && this.grave.some(x => ATLANTEAN.has(x.code) && x.code !== C.neptabyss)) {
        if (c.location === MZ && !this.spent(C.neptabyss, 0) && !disabled(c)) return base - 70;
        return 281;
      }
    }
    if (c.code === C.swap) return this.has(this.grave, ronintoadin) ? 166 : base - 45;
    return base;
  }

  private zeusPlatform(c: Card) {
    if (!(type(c) & XYZ) || c.code === C.zeus) return false;
    if (c.code === C.judgeBuster) return materialCount(c) < 2;
    if (c.code === C.bahamut) return materialCount(c) === 0 || this.live(C.toad);
    if (c.code === C.gigantic) return this.spent(c.code, -1) || this.spent(c.code, 0) || disabled(c);
    return !isBoss(c) || disabled(c);
  }

  private worthZeus(host?: Card) {
    const live = (x: Card) => isBoss(x) && !disabled(x) && !this.zeusPlatform(x);
    if (host) {
      const upgrade = host.code !== C.zeus;
      const gain = zeusGain(this.cards, host, x => live(x) ? 115 : x.location === SZ ? 48 : 35);
      // An empty host only makes a 3000 ATK body. Prefer a funded wipe.
      if (upgrade && !materialCount(host)) return !live(host) && gain >= 95;
      return gain >= (upgrade && live(host) ? 125 : 85);
    }
    const enemies = this.enemies().filter(x => this.removal(x, 'send', false) >= 30);
    return enemies.length > this.bodies().filter(live).length &&
      (enemies.length >= 2 || enemies.some(x => attack(x) >= 3000));
  }

  private shouldSaveZeus() {
    return this.ownTurn && this.state.phase === MP1 && this.has(this.extra, C.zeus) &&
      this.summonAllowed(candidate(C.zeus, EXTRA)) && this.worthZeus() &&
      this.bodies().some(c => this.zeusPlatform(c) && this.guardedAttack(c));
  }

  private stormValue(monsters: boolean) {
    const targets = monsters ? this.foes.filter(x => (x.position ?? 0) & ATTACK) : this.foeBackrow;
    return targets.reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)), 0);
  }

  private reflects(foe: Card) {
    if (!face(foe) || disabled(foe)) return false;
    return REFLECT_DAMAGE_MONSTERS.has(foe.code) ||
      [18377261, 54862960, 6327734].includes(foe.code) && (foe.equipped || this.cards.some(c => {
        const target = c.equippedTo ?? c.equipTarget ?? this.memory.equips.get(slot(c));
        return c.location === SZ && face(c) && target && slot(foe) === slot(target);
      }));
  }

  private battleDamage(attacker: Card, foe?: Card, doubled = false) {
    if (!foe) return Math.floor(attack(attacker) * this.memory.damageScale);
    if (!face(foe) || !((foe.position ?? ATTACK) & ATTACK) || this.reflects(foe)) return 0;
    return Math.floor(Math.max(0, attack(attacker) - attack(foe)) * this.memory.damageScale *
      (doubled && numberXyz(attacker) ? 2 : 1));
  }

  private burnDamage(c: Card) {
    return Math.floor(Math.floor(attack(c) / 2) * this.memory.damageScale);
  }

  private battleValue(attacker: Card, foe: Card) {
    if (this.reflects(foe)) return BLOCK;
    const value = publicBattleAttackValue(attacker, foe, { cards: this.cards });
    // Avoid trading a live interruption for an equal-ATK monster.
    if (isBoss(attacker) && ((foe.position ?? 0) & ATTACK) && attack(foe) === attack(attacker)) return BLOCK;
    if (value > 0) return value;
    if (!face(foe) && ((foe.position ?? 0) & 12) && this.state.lp[0] > 4200 &&
      attack(attacker) >= 1600 && !isBoss(attacker)) return 16;
    const canOverlay = this.has(this.extra, C.zeus) && this.summonAllowed(candidate(C.zeus, EXTRA));
    const safeXyz = attacker.code === C.centaurea && materialCount(attacker) > 0 ||
      attacker.code === C.catShark && !!attacker.overlays?.some(code => water(candidate(code, OVERLAY)));
    if (!safeXyz || disabled(attacker) || !canOverlay || !this.worthZeus() || !face(foe)) return value;
    const damage = (foe.position ?? 0) & ATTACK ? Math.max(0, attack(foe) - attack(attacker)) : 0;
    return damage < Math.min(this.state.lp[0] / 2, 3000) ? 29 - damage / 160 : value;
  }

  private attackTargets(foes = this.foes) {
    if (!this.foeBackrow.some(c => c.code === 65261141 && face(c) && !disabled(c))) return foes;
    const forced = foes.filter(c => face(c) && [78371393, 4779091, 31764700, 90829280, 80453041, 47172959].includes(c.code));
    return forced.length ? forced : foes;
  }

  private calledRevivalTarget(c: Card, beforeCalled = false): (PublicTarget & { code: number }) | undefined {
    if (c.code !== C.calledBy) return undefined;
    const chains = this.frame.chains;
    const ownIdx = beforeCalled ? chains.findLastIndex(e => e.owner === 0 && e.card === C.calledBy && !e.disabled) : -1;
    const slice = ownIdx >= 0 ? chains.slice(0, ownIdx) : chains;
    let topIdx = -1;
    for (let i = slice.length - 1; i >= 0; i--) {
      if (slice[i].owner === 1 && !slice[i].disabled && !slice[i].resolved) {
        topIdx = i;
        break;
      }
    }
    if (topIdx < 0) return undefined;
    return calledRevivalTargetInstance(c, { ...this.frame, chains: slice.slice(0, topIdx + 1) });
  }

  private spRuinsLethal() {
    if (!this.ownTurn || this.state.turn <= 1 || this.state.phase >= 0x100 || this.memory.noDirectAttack) return false;
    const ready = this.bodies().filter(x => ((x.position ?? ATTACK) & ATTACK) !== 0);
    const withDirect = this.projectedDamage(ready);
    if (withDirect < this.state.lp[1]) return false;
    if (!this.foes.length) return true;
    this.memory.noDirectAttack = true;
    const withoutDirect = this.projectedDamage(ready);
    this.memory.noDirectAttack = false;
    return withoutDirect < this.state.lp[1];
  }

  private guardedAttack(attacker: Card) {
    if (level(attacker) >= 5 && [...this.foes, ...this.board].some(c =>
      c.code === C.abyssgaios && face(c) && !disabled(c) && materialCount(c))) return false;
    if (!this.memory.noDirectAttack && canSafelyAttackTarget(attacker, this.foes, c => c, !!attacker.direct)) {
      if (attacker.direct && this.attackTargets() === this.foes || !this.foes.length) return true;
    }
    return this.attackTargets().some(foe => this.battleValue(attacker, foe) > 0);
  }

  private battleTargetsValue(c: Card, ownBoost: number, boostBoth = false) {
    if (!this.foes.length) return attack(c) + ownBoost;
    return Math.max(0, ...this.foes.map(foe => {
      if (!face(foe) || this.reflects(foe)) return 0;
      const bonus = boostBoth && two(foe) ? ownBoost : 0;
      const defender = bonus ? { ...foe, attack: attack(foe) + bonus, defense: (foe.defense ?? 0) + bonus } : foe;
      const attacker = { ...c, attack: attack(c) + ownBoost };
      return Math.max(0, this.battleValue(attacker, defender)) * 18;
    }));
  }

  private catSharkGain(c: Card) {
    if (!c.rank || c.rank > 4 || !(type(c) & XYZ) || !((c.position ?? 0) & ATTACK)) return 0;
    const base = c.baseAttack ?? (c.code === C.gigantic && c.overlays?.some(code => type(candidate(code, OVERLAY)) & EXTRA_TYPES) ?
      3200 : PRINTED[c.code]?.[4] ?? attack(c));
    const bonus = 2 * base - attack(c);
    if (bonus <= 0) return 0;
    return this.battleTargetsValue(c, bonus) - this.battleTargetsValue(c, 0);
  }

  private projectedDamage(group: readonly Card[], foes = this.foes, twice = this.memory.numberDouble) {
    const attackers = group.filter(c => !this.memory.attacked.has(slot(c)) && this.guardedAttack(c));
    const hit = attackers.map(c => foes.map(foe => face(foe) && !this.reflects(foe) &&
      attack(c) > ((foe.position ?? ATTACK) & ATTACK ? attack(foe) : foe.defense ?? 0)));
    const memo = new Map<number, number>();
    const visit = (left: number, defending: number, doubled: boolean): number => {
      if (!left) return 0;
      const key = ((left << foes.length | defending) << 1) | Number(doubled);
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (const [i, card] of attackers.entries()) {
        const bit = 1 << i;
        if (!(left & bit)) continue;
        const next = left ^ bit;
        const living = foes.filter((_, j) => defending & (1 << j));
        const targets = this.attackTargets(living);
        if (!this.memory.noDirectAttack && (!defending || card.direct && targets === living))
          best = Math.max(best, this.battleDamage(card) + visit(next, defending, doubled));
        for (const [j, foe] of foes.entries()) {
          const target = 1 << j;
          if (!(defending & target) || !hit[i][j] || !targets.includes(foe)) continue;
          const damage = this.battleDamage(card, foe, doubled);
          const consume = damage > 0 && numberXyz(card);
          best = Math.max(best, damage + visit(next, defending ^ target, doubled && !consume));
        }
      }
      memo.set(key, best);
      return best;
    };
    return visit((1 << attackers.length) - 1, (1 << foes.length) - 1, twice);
  }

  private attackTargetScore(c: Card, foe: Card) {
    const value = this.battleValue(c, foe);
    if (value <= 0) return value;
    const damage = this.battleDamage(c, foe, this.memory.numberDouble);
    if (damage >= this.state.lp[1]) return 350 + value;
    const power = (foe.position ?? ATTACK) & ATTACK ? attack(foe) : foe.defense ?? 0;
    if (!face(foe) || attack(c) <= power) return value;
    const remaining = this.bodies().filter(x => (x.position ?? 0) & ATTACK && slot(c) !== slot(x));
    const later = this.projectedDamage(remaining, this.foes.filter(x => slot(x) !== slot(foe)),
      this.memory.numberDouble && !(damage > 0 && numberXyz(c)));
    return value + (this.memory.numberDouble ? (damage + later) / 30 : 0) +
      Number(damage + later >= this.state.lp[1]) * 280;
  }

  private battleEntryScore() {
    if (!this.ownTurn || this.state.turn === 1 || this.state.phase !== MP1) return BLOCK;
    const attackers = this.bodies().filter(x => ((x.position ?? 0) & ATTACK) && attack(x) > 0);
    if (this.projectedDamage(attackers) >= this.state.lp[1]) return 440;
    if (attackers.some(x => this.guardedAttack(x))) return 112;
    const burst = this.has(this.hand, C.gammaBurst) || this.backrow.some(x => x.code === C.gammaBurst && !face(x));
    if (burst && attackers.some(x => two(x) && this.battleTargetsValue(x, 1400, true) > 0)) return 112;
    const cat = this.bodies().some(x => x.code === C.catShark && materialCount(x) > 0 && !disabled(x));
    return cat && attackers.some(x => this.catSharkGain(x) > 0) ? 112 : BLOCK;
  }

  private gammaBurstScore(c: Card) {
    const fieldBoost = c.location !== GY;
    const ownTwos = this.bodies().filter(x => two(x) && (attack(x) > 0 || x.link));
    if (!ownTwos.length) return BLOCK;
    if (!this.ownTurn) {
      const pair = this.memory.currentBattle;
      if (!this.battle || !fieldBoost || !pair?.target || pair.attacker.controller !== 1) return BLOCK;
      const attacker = this.foes.find(x => slot(x) === slot(pair.attacker));
      const target = ownTwos.find(x => slot(x) === slot(pair.target!));
      if (!attacker || two(attacker) || !target || this.reflects(attacker)) return BLOCK;
      const strength = face(target) && ((target.position ?? 0) & ATTACK) ? attack(target) : target.defense ?? 0;
      return attack(attacker) >= strength && attack(attacker) < strength + 1400 ? 216 : BLOCK;
    }
    const enteringBattle = !fieldBoost && this.state.phase === MP1 && this.p.choices?.some(o => o.label === L.battle);
    if (this.state.turn === 1 || !(fieldBoost ? this.battle : enteringBattle)) return BLOCK;
    const attackers = ownTwos.filter(x => (x.position ?? 0) & ATTACK);
    const improvements = attackers.map(x => this.battleTargetsValue(x, 1400, fieldBoost) - this.battleTargetsValue(x, 0));
    const gain = fieldBoost ? improvements.reduce((sum, n) => sum + n, 0) : Math.max(0, ...improvements);
    if (fieldBoost) return gain >= 260 ? 285 + Math.min(gain / 60, 55) : BLOCK;
    return gain >= 260 ? 113 : BLOCK;
  }

  private battleLoss(attacker: Card, foe: Card) {
    if (this.reflects(foe)) return 2000 + attack(attacker);
    const defending = !!((foe.position ?? 0) & 12);
    const power = face(foe) ? defending ? foe.defense ?? 0 : attack(foe) : 1850;
    const diff = power - attack(attacker);
    return Math.max(0, defending ? diff / 10 : diff) + Number(!defending && diff >= 0) * this.retain(attacker);
  }

  private positionOf(c: Card) {
    if (type(c) & LINK || PALEO.has(c.code)) return ATTACK;
    if (c.code === C.opabinia || c.code === dupeFrog) return DEFENSE;
    const canBattle = this.ownTurn && this.state.turn > 1 && this.state.phase === MP1;
    const atk = attack(c);
    const def = c.defense ?? PRINTED[c.code]?.[5] ?? 0;
    if (canBattle && atk > 0 && (this.guardedAttack(c) || atk >= 1200 || this.variant === 'spright' && two(c))) return ATTACK;
    if (atk > 0 && def === 0 && (!this.battle || this.ownTurn)) return ATTACK;
    if (atk >= 1800 && atk >= def && !this.foes.some(x => face(x) && attack(x) > atk)) return ATTACK;
    return publicBattlePosition(c, this.cards, canBattle, !!c.direct);
  }

  private setScore(c: Card) {
    if (!this.ownTurn || !this.main || !this.backroom()) return BLOCK;
    if (PALEO.has(c.code) && this.live(C.opabinia)) return BLOCK;
    if (c.code === C.gammaBurst && this.state.phase === MP1 && this.state.turn > 1 && this.bodies().some(two)) return BLOCK;
    if (c.code === C.trapTracks && this.backroom() <= 1 && !this.backrow.length) return BLOCK;
    if (c.code === C.rollback && !this.foeGrave.some(x => this.trapCopyValue(x) > 100)) return 31;
    if (type(c) & TRAP) return 103 + Number(PALEO.has(c.code) && this.grave.some(x => PALEO.has(x.code))) * 12;
    if (!(type(c) & 0x10000) || this.backrow.some(x => x.code === c.code)) return BLOCK;
    return codes(C.calledBy, C.crossout, C.drill, C.starter, C.virtuousTorrent, C.gammaBurst).has(c.code) ? 75 : 30;
  }

  private command() {
    const choices = this.choices();
    const actions = COMMANDS[this.p.opcode];
    const scored = rank(choices, o => {
      if (!Object.hasOwn(actions, o.label)) this.fail(`unrecognized native command ${o.label}`);
      const phaseCommand = PHASE_COMMANDS.has(o.label);
      const value = phaseCommand ? o.value : this.p.opcode === 16 ? 0 : o.value & 0xffff;
      if (value !== actions[o.label] || phaseCommand && o.card || !phaseCommand && o.value < 0)
        this.fail(`malformed native command ${o.label}`);
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.battle: return this.battleEntryScore();
      }
      if (!c) this.fail(`missing card for ${o.label}`);
      switch (o.label) {
        case L.activate: case L.chain: return this.activation(c, description(o));
        case L.normal: return this.normalScore(c);
        case L.special: return this.taxAdjusted(this.summonScore(c), c.location, c);
        case L.setSpell: return this.setScore(c);
        case L.setMonster: return !HANDTRAPS.has(c.code) && level(c) > 0 && level(c) < 5 &&
          this.foes.length && !this.board.length ? 24 + (c.defense ?? 0) / 100 : BLOCK;
        case L.repos:
          if (!face(c)) return this.guardedAttack(c) || [C.swap, C.penguin].some(id => id === c.code) ? 89 : BLOCK;
          return !!((c.position ?? 0) & this.positionOf(c)) ? BLOCK : this.positionOf(c) === ATTACK ?
            (this.state.phase === MP1 && this.state.turn > 1 && this.guardedAttack(c) ? 125 : 86) : 25;
        case L.attack: {
          if (!this.guardedAttack(c)) return BLOCK;
          const direct = c.direct && this.attackTargets() === this.foes || !this.foes.length;
          if (direct && this.battleDamage(c) >= this.state.lp[1]) return 470;
          const clears = Math.max(0, ...this.foes.map(x => this.attackTargetScore(c, x)));
          return 164 + Math.max(clears, direct ? attack(c) / 30 : 0);
        }
        default: return this.fail('invalid native command');
      }
    });
    const mandatory = scored.filter(x => x.item.card?.forced);
    if (this.p.forced && !mandatory.length) this.fail('forced chain without a forced choice');
    let best = mandatory[0] ?? scored[0];
    let reason = '';
    if (best.score < 0 && !mandatory.length) {
      const forcedBattle = this.p.opcode === 11 && scored.find(x => x.item.label === L.battle);
      if (forcedBattle) {
        best = forcedBattle;
        reason = 'Required native battle phase';
      } else if (this.p.opcode === 10 && this.foes.length) {
        const required = rank(scored.filter(x => x.item.label === L.attack && x.item.card), x =>
          -Math.min(...this.foes.map(foe => this.battleLoss(this.detail(x.item.card!), foe))))[0];
        if (!required) this.fail('no legal battle action');
        best = required.item;
        reason = 'Required attack · minimize projected loss';
      } else {
        this.fail('no scored command or legal pass');
      }
    }
    const o = best.item;
    const card = o.card ? this.detail(o.card) : undefined;
    if (card && o.label !== L.repos) {
      this.memory.lastSelection = undefined;
      this.memory.hintedSource = 0;
      if (o.label === L.attack) {
        this.memory.intent = undefined;
        this.memory.attacker = card;
      } else {
        const kind = o.label === L.activate || o.label === L.chain ? 'activate' :
          o.label === L.special || o.label === L.normal ? 'summon' : 'set';
        this.memory.intent = { kind, card, desc: description(o) };
        if (kind === 'activate' && card.code === C.crossout)
          this.memory.crossoutTarget = this.crossoutCounterTarget()?.card;
      }
    } else if (this.p.opcode !== 16) {
      this.memory.intent = undefined;
    }
    return this.emit({ value: o.value }, `${reason || o.label}${card ? ' ' + nameOf(card.code) : ''}`, card?.code);
  }

  private source(): Source {
    const resolving = this.memory.chain.find(x => x.chainIndex === this.memory.solving);
    if (resolving) return { code: resolving.code, desc: resolving.desc, opponent: resolving.controller === 1 };
    const explicit = resolvePromptCardCode(this.p);
    const intent = this.memory.intent;
    if (explicit) return { code: explicit, desc: this.p.description ?? (intent?.card.code === explicit ? intent.desc : 0) };
    const described = (this.p.description ?? 0) >>> 4;
    if (names.has(described)) return { code: described, desc: this.p.description! };
    const building = this.memory.chain.find(x => x.chainIndex === this.memory.building);
    if (building && building.controller === 0) return { code: building.code, desc: building.desc };
    if (intent) return { code: intent.card.code, desc: intent.desc };
    return { code: this.memory.hintedSource, desc: 0 };
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', C.zeus);
    const p = this.p, source = this.source(), desc = p.description ?? source.desc;
    const code = resolvePromptCardCode(p) || (names.has(desc >>> 4) ? desc >>> 4 : source.code);
    const i = effectIndex(code, desc);
    const c = p.card ? this.detail(p.card) : this.cards.find(x => x.code === code && x.controller === 0) ?? candidate(code, MZ);
    const optionalEffect = p.opcode === 12;
    let yes: boolean | undefined;
    if (!optionalEffect && desc === 30) {
      yes = !!this.memory.attacker && this.guardedAttack(this.memory.attacker);
    } else if (!optionalEffect && desc === 221 && code) {
      // A confirmation for a trigger selected and scored earlier by the pilot.
      yes = source.code === code && this.memory.intent?.kind === 'activate' || this.activation(c, desc) > 0;
    } else if (code === C.toad && (i === 3 || i === 4)) {
      // Both Lua branches are already legal when offered. Accept monster and S/T theft.
      yes = true;
    } else if (code === C.toad && (i === 2 || c.location === GY)) {
      yes = true;
    } else if (!optionalEffect && i >= 0 && !source.opponent) {
      switch (desc) {
        case effectId(C.drill, 0): yes = false; break; // Waive an optional hand reveal.
        case effectId(C.red, 2): case effectId(C.carrot, 2): yes = true; break;
        case effectId(C.iceBarrierWall, 0): yes = true; break;
        case effectId(C.primiteRoar, 2): yes = this.room() > 0; break;
        case effectId(C.penguin, 2): yes = false; break;
        case effectId(C.dragite, 2): case effectId(C.gymir, 1): yes = this.enemies().length > 0; break;
        case effectId(C.oceanVortex, 2): {
          const own = this.board.filter(x => !face(x) || !water(x));
          const foe = this.foes.filter(x => !face(x) || !water(x));
          yes = this.bestRemoval('destroy', foe, false) > 40 && !own.some(isBoss) && foe.length > own.length;
          break;
        }
        case effectId(C.atlantisDaedalus, 2): case effectId(C.echoingCity, 2): yes = this.foes.length > 0; break;
      }
    }
    if (yes === undefined && (optionalEffect || i >= 0 && !source.opponent) && code) {
      if (code === C.spLittleKnight && i !== 1 && this.spRuinsLethal()) {
        yes = false;
      } else {
        yes = guardGenericEffectYn(code, desc, {
          hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies().length > 0, foeGyLength: this.foeGrave.length,
        }) ?? this.activation(c, desc) > 0;
      }
    }
    if (yes === undefined) this.fail(`unrecognized optional effect ${nameOf(code)} description ${desc}`);
    const value = Number(yes);
    if (p.choices) {
      const offered = this.choices();
      if (offered.length !== 2 || !offered.some(x => x.value === 0) || !offered.some(x => x.value === 1))
        this.fail('malformed native yes/no choices');
    }
    if (yes && optionalEffect) {
      this.memory.intent = { kind: 'activate', card: c, desc };
      if (code === C.crossout) this.memory.crossoutTarget = this.crossoutCounterTarget()?.card;
      this.memory.lastSelection = undefined;
    }
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} optional effect ${nameOf(code)} · description ${desc}`, code);
  }

  private option() {
    const source = this.source().code;
    const options = this.choices().map(o => {
      const raw = o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : NaN);
      if (!integer(raw)) return this.fail('option without a native description ID');
      const desc = artworkDescription(raw);
      return { o, desc, code: desc >>> 4, effect: desc & 15 };
    });
    const extraNormal = [effectId(C.heavyInfantry, 1), effectId(C.swap, 0)];
    if (options.some(x => extraNormal.includes(x.desc)) && options.every(x => x.desc === 1 || extraNormal.includes(x.desc))) {
      const pick = options.find(x => extraNormal.includes(x.desc))!;
      return this.emit({ value: pick.o.value }, `Use additional Normal Summon from ${nameOf(pick.code)}`, pick.code);
    }
    const modeOwners = new Set(options.map(x => x.code).filter(code => names.has(code)));
    if (modeOwners.size > 1 && options.every(x => names.has(x.code))) {
      const best = rank(options, x => this.activation(this.cards.find(c => c.controller === 0 && c.code === x.code) ??
        candidate(x.code, MZ), x.desc))[0].item;
      return this.emit({ value: best.o.value }, `Order simultaneous effect ${nameOf(best.code)}`, best.code);
    }
    const code = modeOwners.size === 1 ? [...modeOwners][0] : source;
    const last = this.memory.lastSelection;
    let preference: readonly number[] = [];
    const from = (effects: number[]) => effects.map(i => effectId(code, i));
    if (code === C.lightningStorm) {
      preference = from(this.stormValue(true) >= this.stormValue(false) ? [0, 1] : [1, 0]);
    } else if (code === C.abyssrhine || code === C.primaDonna) {
      preference = this.room() > 0 && (!last || this.summonAllowed(last)) ? [1152, 1190] : [1190, 1152];
    } else if (code === C.prosperity) {
      const starterInHand = this.hand.some(x => this.normalScore(x) >= 175 || x.code === C.readyFusion);
      preference = from(this.extra.length >= 12 && !starterInHand ? [1, 0] : [0, 1]);
    } else if (code === C.gelslime) {
      preference = from(this.has(this.extra, C.toad) && !this.live(C.toad) ? [3, 2] : [2, 3]);
    } else if (code === C.mosquito) {
      preference = from(this.foes.some(c => face(c) && attack(c) >= this.state.lp[1]) ? [2, 1, 0] : [1, 2, 0]);
    } else if (code === C.minstrel) {
      preference = from(this.memory.searchLocked ? [3, 2] : [2, 3]);
    } else if (code === C.abyssLink) {
      preference = [effectId(code, 3), 1190];
    }
    if (preference.length && options.every(x => preference.includes(x.desc))) {
      const pick = preference.map(desc => options.find(x => x.desc === desc)).find(x => x !== undefined)!;
      return this.emit({ value: pick.o.value }, `Choose ${nameOf(code)} mode ${pick.desc}`, code);
    }
    // A native procedure can offer several valid levels with the same effect text.
    if (options.every(x => x.desc === options[0].desc) && modeOwners.size === 1)
      return this.emit({ value: options[0].o.value }, `Use the offered ${nameOf(code)} procedure ${options[0].desc}`, code);
    return this.fail(`unrecognized option for ${nameOf(code)} [${options.map(x => x.desc).join(', ')}]`);
  }

  private recovery(c: Card) {
    if (c.code === C.swap) return this.has(this.hand, C.swap) ? 265 : 347;
    if (c.code === C.neptabyss || c.code === C.cutter || c.code === C.bigJaws) return this.has(this.hand, c.code) ? 210 : 330;
    if (c.code === C.abyssteus || c.code === C.abyssrhine || c.code === C.poseidra || c.code === C.mirrorMage ||
        c.code === C.beaver || c.code === C.abyssShark || c.code === dupeFrog) return 270;
    if (c.code === C.toad) return 182; // Returning it to the Extra Deck is useful when follow-up is covered.
    return 125 + this.retain(c) / 2;
  }

  private searchValue(c: Card, source: number, hint: number): number {
    const id = c.code;
    const duplicate = this.has(this.hand, id);
    switch (source) {
      case C.blue:
        if (id === C.jet) return duplicate ? 185 : 350;
        if (id === C.red || id === C.carrot) return (id === C.red ? 270 : 259) - (this.live(id) || duplicate ? 140 : 0);
        break;
      case C.jet:
        if (id === C.starter) return (this.spent(C.starter, -1) || this.spent(C.starter, 0) || duplicate) ? 223 : 345;
        if (id === C.gammaBurst) {
          const attackers = this.bodies().filter(x => two(x) && ((x.position ?? 0) & ATTACK));
          const pressure = this.ownTurn && this.state.turn > 1 && attackers.length >= 2 &&
            attackers.some(x => this.battleTargetsValue(x, 1400, true) > this.battleTargetsValue(x, 0));
          return pressure && !duplicate ? 361 : 175;
        }
        break;
      case C.lode:
        if (id === C.beryl) return duplicate || this.live(id) || this.memory.normalUsed ? 146 : 340;
        if (id === C.drill) return duplicate || this.has(this.backrow, id) ? 190 : 308;
        if (id === C.primiteRoar) return 201;
        break;
      case C.beryl:
        if (id === C.lode) return this.live(id) || duplicate ? 166 : 350;
        if (id === C.drill) return this.has(this.backrow, id) || duplicate ? 150 : 267;
        if (id === C.primiteRoar) return 221;
        break;
      case C.opabinia: case C.cambroraster:
        if (id === C.canadia) return duplicate ? 224 : 319;
        if (id === C.marrella) return !this.has(this.grave, C.rollback) && this.has(this.library, C.rollback) ? 288 : 242;
        if (id === C.hallucigenia) return 234;
        if (id === C.leanchoilia) return this.cards.some(x => x.location === BANISHED && face(x)) ? 260 : 197;
        break;
      case C.trapTracks:
        if (id === C.dominus) return this.topEnemy() ? 313 : 268;
        if (id === C.canadia) return this.foes.some(face) ? 316 : 231;
        if (id === C.imperm) return this.foes.some(face) ? 300 : 260;
        if (id === C.daruma) return this.foes.length >= this.bodies().length + 2 ? 345 : 240;
        if (id === C.marrella) return 232;
        break;
      case C.bigJaws:
        if (id === C.abyssShark) return duplicate ? 177 : 335;
        if (id === C.cutter) return duplicate ? 182 : 307;
        if (id === C.drakeShark) return duplicate ? 210 : 322;
        if (id === C.crystalShark) return duplicate ? 189 : 271;
        break;
      case C.abyssShark:
        if (id === C.drakeShark) return duplicate ? 170 : 350;
        if (id === C.cutter || id === C.bigJaws) return duplicate ? 190 : 300;
        if (id === C.crystalShark) return duplicate ? 191 : 271;
        break;
      case C.fortress: case C.darkKnightLancer:
        if (id === C.unveiledMail) return this.live(C.darkKnightLancer) ? 335 : 255;
        if (id === C.armoredXyz) return this.live(C.darkKnightLancer) ? 280 : 315;
        break;
      case C.neptabyss:
        if (id === C.poseidra) {
          const goodCost = this.hand.some(x => x.code === C.shadowSquad || x.code === C.dragoons ||
            x.code === C.heavyInfantry && this.enemies().some(face));
          return duplicate ? 187 : goodCost || this.enemies().length ? 351 : 305;
        }
        if (id === C.shadowSquad) return duplicate ? 183 : 343;
        if (id === C.heavyInfantry) return this.enemies().some(face) && !duplicate ? 332 : 230;
        if (id === C.dragoons) return duplicate ? 230 : this.hand.some(x => x.code === C.abyssrhine ||
          x.code === C.abyssteus || x.code === C.poseidra || x.code === C.minstrel) ? 334 : 281;
        break;
      case C.dragoons: case C.abyssLink:
        if (id === C.neptabyss) return duplicate || this.live(id) || this.spent(id, 0) ? 209 : this.memory.normalUsed ? 279 : 365;
        if (id === C.abyssrhine) return duplicate ? 189 : 341;
        if (id === C.abyssteus || id === C.poseidra) return duplicate ? 181 :
          this.hand.some(x => x.code === C.shadowSquad || x.code === C.dragoons || x.code === C.abyssrhine) ? 361 : 313;
        if (id === C.shadowSquad) return duplicate ? 183 : this.hand.some(x => x.code === C.abyssteus || x.code === C.poseidra || x.code === C.abyssrhine) ? 344 : 230;
        if (id === C.minstrel) return duplicate ? 186 : this.bodies().some(x => level(x) === 7) ? 329 : 275;
        if (id === C.heavyInfantry) {
          const outlet = this.hand.some(x => x.code === C.abyssteus || x.code === C.poseidra || x.code === C.abyssrhine);
          if (outlet && this.bestRemoval('destroy', this.enemies().filter(face)) >= 55 && !duplicate) return 367;
        }
        break;
      case C.abyssteus:
        if (id === C.abyssrhine) return duplicate ? 196 : this.board.some(x => ATLANTEAN.has(x.code) && !isBoss(x)) ? 349 : 318;
        if (id === C.shadowSquad) return duplicate ? 183 : 301;
        break;
      case C.legendaryCity:
        if (id === C.poseidra || id === C.atlantisDaedalus) {
          const umi = this.live(C.atlantis) || this.live(C.legendaryCity) || this.bodies().some(x => x.alias === 22702055);
          return duplicate ? 165 : id === C.atlantisDaedalus && umi ? 370 : id === C.poseidra ? 345 : 240;
        }
        break;
      case C.atlantisWarrior:
        if (id === C.legendaryCity) return duplicate || this.live(id) ? 226 : 320;
        if (id === C.echoingCity) return duplicate ? 220 : 288;
        break;
      case C.echoingCity:
        if (id === C.atlantisArm) return this.grave.some(x => x.code === C.poseidra) ? 331 : 277;
        if (id === C.atlantisWarrior) return duplicate ? 221 : 315;
        break;
    }
    if (c.location === GY || c.location === BANISHED) return this.recovery(c);
    return 100 + this.retain({ ...c, location: HAND }) + (hint === H.set && (type(c) & TRAP) ? 15 : 0) - (duplicate ? 34 : 0);
  }

  private summonValue(c: Card, source: Source): number {
    const id = c.code;
    if (!this.summonAllowed(c)) return BLOCK;
    switch (source.code) {
      case C.bahamut:
        return id === C.toad ? this.live(C.toad) ? 294 : 420 : id === C.virtuousDragon ? 360 : 100;
      case C.toad:
        if (id === C.swap) {
          const dumpTarget = this.library.some(x => x.code === ronintoadin || x.code === C.gelslime ||
            x.code === C.mirrorMage && this.has(this.library, C.iceBarrierWall));
          return dumpTarget || !this.has(this.hand, C.swap) && this.ownTurn ? 368 : 291;
        }
        if (id === dupeFrog) return this.ownTurn ? 316 : 351;
        if (id === ronintoadin) return 275;
        break;
      case C.gigantic: {
        const spareAqua = this.bodies().some(x => level(x) === 2 && aqua(x) && !isBoss(x));
        const needAqua = this.has(this.extra, C.toad) && !this.live(C.toad) && (spareAqua || this.has(this.hand, C.swap));
        if (id === C.swap) return needAqua || this.has(this.extra, C.toad) && !this.live(C.toad) && this.frogRevivalLive() ? 408 : 289;
        if (id === C.mirrorMage) return needAqua && this.has(this.hand, C.swap) ? 366 : 260;
        if (id === C.blue || id === C.jet)
          return this.liveSprightSearch(id) ? id === C.blue ? 375 : 358 : 216;
        if (id === C.red || id === C.carrot) return (id === C.red ? 313 : 304) - (this.live(id) ? 155 : 0);
        if (id === C.beaver) return 240;
        break;
      }
      case C.starter:
        if (this.liveSprightSearch(id))
          return (id === C.blue ? 375 : 353) - (this.has(this.hand, id) ? 81 : 0);
        if (id === C.red || id === C.carrot) {
          const spellPressure = this.foeBackrow.length > this.foes.length;
          return (id === C.carrot && spellPressure ? 322 : id === C.red ? 312 : 298) -
            (this.live(id) || this.has(this.hand, id) ? 158 : 0);
        }
        break;
      case C.beaver:
        if (id === C.beaver) return 323 + (c.location === GY ? 15 : 0);
        if (id === C.angler) return 230;
        break;
      case C.cutter:
        if (id === C.bigJaws || id === C.lifelessLeaffish) return 370;
        if (id === C.drakeShark) return 325;
        break;
      case C.coralAnemone:
        if (id === C.minstrel && this.bodies().some(x => level(x) === 7)) return 385;
        if (id === C.neptabyss) return this.spent(id, 0) ? 226 : 369;
        if (id === C.heavyInfantry && this.hand.some(x => race(x) & SEA_SERPENT && level(x) <= 4)) return 350;
        if (id === C.shadowSquad && this.bodies().some(x => level(x) === 7)) return 345;
        break;
      case C.neptabyss: case C.shadowSquad: case C.abysstrite: case C.poseidraAbyss: case C.abyssrhine:
        if (id === C.neptabyss) return this.live(id) || this.spent(id, 0) ? 238 : 369;
        if (id === C.atlantisArm) return this.grave.some(x => x.code === C.poseidra) ? 344 : 260;
        if (id === C.poseidra) return this.enemies().length > 0 ? 391 : 352;
        if (id === C.abyssteus) return 333;
        if (id === C.heavyInfantry && this.hand.some(x => x.code === C.neptabyss || x.code === C.atlantisArm)) return 377;
        if (id === C.shadowSquad && this.bodies().some(x => level(x) === 7)) return 355;
        break;
      case C.ipMasquerena: return id === C.spLittleKnight ? 375 : 120;
    }
    if (c.location === EXTRA) return 100 + Math.max(0, this.summonScore(c));
    return 145 + (level(c) === 2 && aqua(c) && !this.live(C.toad) ? 60 : 0) + attack(c) / 35 - (this.live(id) ? 30 : 0);
  }

  private materialScore(c: Card, source: Source, selected: readonly Card[]) {
    const id = source.code;
    if (id === C.ipMasquerena && this.memory.intent?.kind === 'summon' &&
        !this.ipMaterials()?.some(x => slot(x) === slot(c))) return BLOCK;
    if (id === C.ennomotos || id === C.gadarla)
      return c.controller === 1 ? this.removal(c, 'send', false) : -this.retain(c);
    if (c.controller !== 0) return 170 + this.removal(c, 'send', false);
    // Endboard monsters remain protected even when the core includes them
    // among viable materials. A spent Bahamut becomes an armor platform.
    if (id === C.zeus) return this.worthZeus(c) ? (materialCount(c) ? zeusMaterial(c) : 1) : -1200;
    if (id === C.rageNeoDaedalus && this.rageRevives(c)) return 245 - this.retain(c) - (isBoss(c) ? 220 : 0);
    if (id === C.dragonGate && this.dragonGateMaterial(c))
      return 185 + Number(!!c.overlays?.some(code => PALEO.has(code))) * 65 - attack(c) / 55;
    if (id === C.rayLancer && this.canUpgradeBahamut(c)) return 190 + materialCount(c) * 10;
    if (isBoss(c) && !((id === C.gigantic || id === C.sprind) && this.sprightMaterial(c, id)) &&
      !(id === C.downerd && this.zeusPlatform(c)) &&
      !(id === C.fortress && c.code === C.bahamut && materialCount(c) === 0) &&
      !(c.code === C.abysstrite && id === C.poseidraAbyss) && !(c.code === C.crystalzeroLancer && id === C.darkKnightLancer))
      return -310 - this.retain(c) / 5;
    let score = 166 - this.retain(c);
    if (id === C.gigantic && c.code === C.sprind) return 198; // Extra Deck material doubles Gigantic's ATK.
    if (id === C.downerd && this.zeusPlatform(c))
      return 190 + materialCount(c) * 22 - (c.code === C.judgeBuster && materialCount(c) < 2 ? 0 : attack(c) / 48);
    if (id === C.toad) return score + (aqua(c) ? 45 : -300) + (PALEO.has(c.code) ? -16 : 0);
    if (id === C.opabinia || id === C.anomalocaris) {
      if (PALEO.has(c.code) && !selected.some(x => PALEO.has(x.code))) return score + 180;
      if (aqua(c) && level(c) === 2 && this.has(this.extra, C.toad) && !this.live(C.toad)) return score - 50;
    }
    if (id === C.gigantic || id === C.sprind || id === C.judgeBuster || id === C.ipMasquerena) {
      if (aqua(c) && this.has(this.extra, C.toad) && !this.live(C.toad)) score -= 98;
      if (id === C.gigantic && type(c) & LINK) score += 43;
    }
    if (id === C.spLittleKnight && (type(c) & EXTRA_TYPES) && !selected.some(x => type(x) & EXTRA_TYPES)) score += 130;
    if (id === C.bahamut && !water(c)) return BLOCK;
    if (this.variant === 'mermail' && (type(candidate(id, EXTRA)) & LINK)) {
      if (level(c) === 7 && water(c)) score -= 190;
      if (c.code === C.penguin || c.code === C.minstrel && this.bodies().some(x => level(x) === 7)) score -= 120;
      if (c.code === C.neptabyss && (this.spent(c.code, 0) || disabled(c))) score += 43;
    }
    if ((id === C.dragite || id === C.gymir) && !this.grave.some(water) && water(c)) score += 22;
    return score;
  }

  private detachScore(c: Card, source: Source, selected: readonly Card[]) {
    if (c.controller !== 0) return this.removal(c, 'send', false) + 60;
    if (c.location === MZ) return (c.code === C.gigantic || c.code === C.sprind ? 175 : 75) - materialCount(c) * 2 -
      (c.code === C.toad || c.code === C.bahamut ? 155 : 0) - (isBoss(c) && materialCount(c) <= 1 ? 28 : 0);
    const trapMaterial = PALEO.has(c.code) || !!(type(c) & TRAP);
    const trapHost = this.board.find(x => x.code === source.code && x.overlays?.includes(c.code));
    if ((source.code === C.opabinia || source.code === C.anomalocaris) && trapMaterial &&
        (trapHost?.overlays?.filter(id => PALEO.has(id) || ((PRINTED[id]?.[0] ?? 0) & TRAP)).length ?? 1) <=
          1 + selected.filter(x => PALEO.has(x.code) || (type(x) & TRAP)).length) return 70;
    if (source.code === C.toad && c.code === ronintoadin) return 300;
    if (source.code === C.gigantic && type(c) & EXTRA_TYPES) return -72;
    if (trapMaterial) return 189;
    return this.waterCost(c, source.code) + 100;
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[], pool: readonly Card[]): number {
    const id = source.code, i = effectIndex(id, source.desc);
    if (material) return this.materialScore(c, source, selected);
    if (hint === H.detach || hint === H.detachFrom || c.location & OVERLAY) return this.detachScore(c, source, selected);
    if (source.opponent && c.controller === 0) {
      if (hint === H.control || hint === H.target && pool.some(x => x.controller === 1)) return -this.retain(c);
      return 250 - this.retain(c); // Opponent requires the pilot to choose its own losses.
    }
    if (id === C.rageNeoDaedalus || id === C.oceanVortex) {
      if (c.controller === 0 && (c.location === MZ || c.location === SZ) && hint === H.send)
        return this.isUmi(c) ? 240 - this.retain(c) - (isBoss(c) ? 125 : 0) : BLOCK;
      if (id === C.rageNeoDaedalus && c.location === GY) return this.rageRevives(c) ? this.summonValue(c, source) : BLOCK;
    }
    if (id === C.mizuchi && c.location === MZ && c.controller === 0) return MERMAIL.has(c.code) ? this.retain(c) : BLOCK;
    if (id === C.diva && c.location === DECK) return c.code === C.neptabyss ? 365 : this.summonValue(c, source);
    if (id === C.beaver && (c.location === DECK || c.location === GY) && this.memory.taxes.length)
      return this.summonValue(c, source) - this.memory.taxFor(c.location) * 120;
    if (id === C.toad) {
      if (hint === H.send || i === 1 && (c.location === MZ || c.location === HAND)) return this.toadCost(c);
      if (c.location === GY && c.controller === 0) return water(c) ? this.recovery(c) : BLOCK;
      if (c.location === DECK) return this.summonValue(c, source);
    }
    if (id === C.swap && i === 0 && hint === H.bounce && c.controller === 0)
      return c.code === C.swap ? 190 : 150 - this.retain(c);
    if (id === C.abyssrhine && i !== 1 && c.controller === 0 && (hint === H.release || c.location === MZ))
      return this.waterCost(c, id);
    if ((id === C.red || id === C.carrot) && c.controller === 0 && hint === H.release) {
      if (c.code === C.toad) return -600;
      const spentGigantic = c.code === C.gigantic && (this.spent(c.code, -1) || this.spent(c.code, 0));
      if (spentGigantic && attack(c) < 2000) return 50;
      return this.waterCost(c, id);
    }
    if (id === C.gammaBurst && c.controller === 0 && c.location === MZ)
      return ((c.position ?? 0) & ATTACK) ?
        this.battleTargetsValue(c, 1400) - this.battleTargetsValue(c, 0) + attack(c) / 15 : -100;
    if (id === C.catShark && c.controller === 0 && c.location === MZ) return this.catSharkGain(c);
    if (id === C.penguin && c.controller === 0) {
      if (c.location === HAND && hint === H.discard) return this.penguinCost(c);
      if (c.location === EXTRA && hint === H.confirm) return this.penguinRevealValue(c);
    }
    if (id === C.rayLancer && c.location === HAND && hint === H.discard)
      return this.waterCost(c, id) - Number(c.code === C.imperm || c.code === C.dominus) * 100;
    if (id === C.poseidraAbyss && hint === H.send && c.controller === 0) {
      if (c.code === C.heavyInfantry && this.enemies().filter(face).length >= 2) return 400 + this.bestRemoval();
      if (c.code === C.shadowSquad && this.room() && this.library.some(x => x.code === C.neptabyss || x.code === C.abyssrhine)) return 372;
      if (c.code === C.dragoons && !this.memory.searchLocked) return 353;
    }
    if (id === C.abyssrhine && hint === H.operate && c.location === DECK)
      return this.summonValue(c, source);
    if (id === C.primiteRoar && hint === H.control && c.controller === 1)
      return attack(c) / 30 + this.removal(c, 'return', false);
    if (id === C.primiteRoar && c.controller === 0 && normalBody(c) && hint !== H.summon)
      return 300 - attack(c) / 30;
    if (id === C.minstrel && c.controller === 1 && c.location === HAND && hint === H.banish)
      return HANDTRAPS.has(c.code) ? 270 + (c.code === C.ash || c.code === C.droll ? 30 : 0) : 100 + this.retain(c);
    if (id === C.kragen && c.controller === 1 && c.location === MZ)
      return this.removal(c, 'destroy', false) * 2 +
        (this.burnDamage(c) >= this.state.lp[1] && this.removal(c, 'destroy', false) > 0 ? 350 : this.burnDamage(c) / 50);
    if (id === C.cutter && c.controller === 0 && c.location === MZ && hint === H.target)
      return this.library.some(x => level(x) === level(c) && (race(x) & FISH) && x.code !== c.code) ?
        (level(c) === 4 ? 290 : 180) + Number(c.code === C.cutter) * 20 : 50;
    if (id === C.crystalShark && hint === H.target) return attack(c);
    if (id === C.rollback && c.location === GY && !selected.length && hint === H.target) return this.trapCopyValue(c);
    if (id === C.spLittleKnight && c.controller === 0) {
      const bothSides = pool.some(x => x.controller === 1);
      if (i !== 0 && selected.some(x => x.controller === c.controller) && bothSides) return BLOCK;
      return guardBossCostScore(c, id, isBoss) ?? 150 - this.retain(c);
    }
    if (id === C.spLittleKnight && i !== 0 && selected.some(x => x.controller === c.controller) && pool.some(x => x.controller === 0))
      return BLOCK;
    if (id === C.calledBy && c.controller === 1) {
      const revival = this.calledRevivalTarget({ code: C.calledBy, controller: 0, location: SZ, sequence: 0 }, true) ??
        this.memory.calledTarget;
      if (revival && c.location === revival.location && c.sequence === revival.sequence && c.code === revival.code)
        return 600 + graveInterruptionTargetValue(c, this.frame);
      const ownIdx = this.memory.chain.findLastIndex(x => x.controller === 0 && x.code === C.calledBy && !x.negated);
      const prior = (ownIdx >= 0 ? this.memory.chain.slice(0, ownIdx) : this.memory.chain)
        .findLast(x => x.controller === 1 && !x.negated && !x.resolved);
      if (prior?.location === GY && c.location === GY && c.sequence === prior.sequence && c.code === prior.code)
        return 500 + graveInterruptionTargetValue(c, this.frame);
      const target = revival?.code ?? prior?.code ?? this.topEnemy()?.card;
      return (c.code === target ? 400 : 100) + graveInterruptionTargetValue(c, this.frame);
    }
    if (id === C.leanchoilia && c.location === BANISHED)
      return c.controller === 0 ? this.recovery(c) + (c.code === C.rollback ? 210 : 0) :
        160 - graveInterruptionTargetValue(c, this.frame);
    if (id === C.trapTracks && c.controller === 0 && c.location === SZ)
      return 135 - this.retain(c) + (face(c) && c.code !== C.lode ? 135 : 0);
    if (id === C.canadia && c.controller === 1)
      return this.canadiaValue(c) * 1.5 + this.removal(c) / 3;
    if (id === C.hallucigenia && field(c))
      return c.controller === 1 ? 170 + attack(c) / 20 + this.removal(c) / 3 : -this.retain(c);
    if (id === C.virtuousDragon && i === 2 && field(c))
      return c.controller === 1 ? 230 + materialCount(c) * 10 : 130 - 30 * Number(isBoss(c));
    if (id === C.drill && hint === H.confirm) return 120 - this.retain(c);
    if (id === C.drill && field(c)) return this.drillTargetValue(c);
    if (id === C.prosperity && c.location === EXTRA) return this.extraBanishValue(c);
    if (id === C.zeus && i === 2) return (c.location === EXTRA ? this.extraBanishValue(c) : 150 - this.retain(c));
    if (id === C.marrella && c.location === DECK && hint === H.send) {
      if (c.code === C.rollback) return this.has(this.grave, C.rollback) ? 229 : 385;
      if (PALEO.has(c.code)) return this.has(this.grave, c.code) ? 259 : 320;
      if (c.code === C.primiteRoar) return 281;
      if (c.code === C.daruma && this.has(this.grave, C.rollback)) return 321;
      return 50;
    }
    if ((id === C.sprind || id === C.foolish) && hint === H.send && c.location === DECK) {
      if (c.code === C.crystalShark && this.canFoolishCrystal()) return 395;
      if (c.code === C.angler && this.has(this.library, C.beaver)) return 375;
      if (c.code === C.mirrorMage && this.canReviveMirror()) return 333;
      if (c.code === ronintoadin) return 319;
    }
    if (id === C.swap && hint === H.send) return this.swapDumpValue(c);
    if (id === C.lifelessLeaffish && hint === H.send && c.location === DECK && c.code === C.crystalShark) return 362;
    if (id === C.atlantisVortex && hint === H.send && c.location === DECK) {
      if (c.code === C.legendaryCity && !this.memory.searchLocked) return 370;
      if (c.code === C.atlantisWarrior && (this.live(C.atlantis) || this.live(C.legendaryCity))) return 320;
      if (c.code === C.atlantisArm) return 279;
    }
    if (id === C.bahamut || hint === H.summon || c.location === EXTRA && id !== C.prosperity && hint !== H.banish) {
      if (c.controller === 1) return -this.removal(c, 'send');
      return this.summonValue(c, source);
    }
    if (c.controller === 1) {
      if (c.location === GY || c.location === BANISHED) return graveInterruptionTargetValue(c, this.frame) + 100;
      if (id === C.imperm || id === C.veiler) {
        const pending = this.pendingFieldEffect(c);
        return this.negate(c) + (pending && face(c) && publicMonsterTargetable(c, this.frame) ? this.threat(pending) * 2 : 0);
      }
      if (hint === H.disable || id === C.droplet || id === C.crumbleLog) return this.negate(c);
      if (hint === H.banish || id === C.drill || id === C.spLittleKnight || id === C.onibimaru) return this.removal(c, 'banish');
      if (hint === H.bounce || id === C.poseidraAbyss || id === C.sprind)
        return this.removal(c, 'return', id !== C.poseidraAbyss);
      return this.removal(c, hint === H.send ? 'send' : 'destroy');
    }
    if (hint === H.equip) return c.code === C.darkKnightLancer ? 330 : c.code === C.toad ? 130 : 174 + attack(c) / 40;
    if (hint === H.add || hint === H.set || hint === H.operate && (c.location === DECK || c.location === GY))
      return this.searchValue(c, id, hint);
    if (hint === H.recycle && c.location === GY && id === C.lifelessLeaffish)
      return c.code === C.crystalShark && this.room() ? 20 : 230 - this.recovery(c) / 3;
    if (hint === H.banish && id === ronintoadin) return 220 - this.recovery(c) / 4;
    if (hint === H.banish || hint === H.discard || hint === H.send || hint === H.release || hint === H.destroy || field(c))
      return this.waterCost(c, id);
    if (c.location === DECK || c.location === GY || c.location === BANISHED) return this.searchValue(c, id, hint);
    return 130 - this.retain(c);
  }

  private extraBanishValue(c: Card) {
    const remaining = this.extra.filter(x => x.code === c.code).length;
    if (c.code === C.toad || c.code === C.bahamut || c.code === C.rareFish) return 10 + remaining * 12;
    if (c.code === C.kragen || c.code === C.dweller || c.code === C.virtuousDragon) return 60;
    return 150 + remaining * 12 - (isBoss(c) ? 35 : 0);
  }

  private selection() {
    const p = this.p, source = this.source(), hint = Number(p.hint) || this.memory.hint;
    const pool = this.pool();
    const selected = this.pool(p.selected ?? []);
    const min = p.min, max = p.max;
    if (!integer(min, 0, 255) || !integer(max, 0, 255) || p.opcode === 15 && max < min ||
      p.opcode === 26 && max > 0 && (max < min || selected.length > max)) this.fail('invalid native selection bounds');
    const attacker = this.memory.attacker;
    if (p.opcode === 15 && hint === H.attack && !attacker && this.ownTurn && this.battle && !this.frame.chains.length)
      this.fail('missing attacker for native battle target');
    if (p.opcode === 15 && attacker && (hint === H.attack || !source.code && !hint) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.frame.chains.length, min, max, pool)) {
      const best = rank(pool, c => this.attackTargetScore(attacker, c))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${nameOf(best.item.code)} for ${nameOf(attacker.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack · all native targets are unsafe', attacker.code);
      const leastLoss = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [leastLoss.index] }, `Required attack target ${nameOf(leastLoss.item.code)} · minimize damage`, leastLoss.item.code);
    }
    if (p.opcode === 15 && hint === H.fieldFirst && p.cancelable && source.code === C.spLittleKnight &&
        this.foeGrave.length && this.bestRemoval('banish', pool.filter(c => c.controller === 1)) < 45)
      return this.emit({ cancel: true }, 'Open native field and graveyard choices for S:P', source.code);

    const indicatedMaterial = MATERIAL_HINTS.has(hint) &&
      pool.some(c => c.location === MZ || c.location === GY) && ![C.red, C.carrot, C.abyssrhine].some(id => id === source.code);
    const material = p.opcode === 20 || indicatedMaterial ||
      isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES) &&
        (this.memory.intent?.kind === 'summon' && type(this.memory.intent.card) & EXTRA_TYPES ||
          source.code === C.ipMasquerena && pool.every(x => x.location === MZ));
    if (!source.code && !hint && !material && pool.length !== min && !(p.opcode === 26 && p.finishable))
      this.fail('unrecognized selection source and hint');
    const score = (c: Card) => this.selectionScore(c, source, hint, !!material, selected, pool);
    const drillTarget = source.code === C.drill && !source.opponent && hint !== H.confirm &&
      (hint === H.faceUp || hint === H.target || hint === H.banish || !hint && pool.some(field));
    const order = rank(pool, score).filter(x => !drillTarget || x.item.controller === 1 && field(x.item) && face(x.item));
    const label = `${material ? 'Materials' : 'Selection'} for ${nameOf(source.code)} · hint ${hint || 'none'}`;
    const describe = (c: Card) => `${c.controller === 0 ? 'own' : 'opponent'} ${nameOf(c.code)}`;
    if (drillTarget && order.length < min) {
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel Drill · no opposing face-up target', source.code);
      this.fail('Drill has no opposing face-up target');
    }

    if (p.opcode === 26) {
      const best = order[0];
      const paired = source.code === C.spLittleKnight && effectIndex(source.code, source.desc) !== 0;
      const fullPair = selected.some(x => x.controller === 0) && selected.some(x => x.controller === 1);
      if (p.finishable && (!best || (max > 0 && selected.length >= max) || material || best.score <= 0 ||
          paired && (fullPair || shouldStopPairedUnselect(selected, pool, isBoss))))
        return this.emit({ cancel: true }, `Finish ${label} · ${selected.length} selected`, source.code);
      if (!best && selected.length) {
        // GPS4 addresses the undo choices after the selectable array.
        const undo = rank(selected, c => -score(c))[0];
        return this.emit({ indices: [pool.length + undo.index] }, `Undo ${label} · release ${describe(undo.item)}`, undo.item.code);
      }
      if (!best) this.fail(`no candidate for ${label}`);
      if (p.cancelable && !selected.length && material && best.score <= -300 && this.memory.intent?.kind === 'summon') {
        this.memory.abandonedSummons.set(this.memory.intent.card.code, slotContents(this.board));
        return this.emit({ cancel: true }, `Cancel ${label} · preserve established interruptions`, source.code);
      }
      this.memory.lastSelection = best.item;
      return this.emit({ indices: [best.index] }, `${label} · pick ${describe(best.item)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const indices = this.selectTributes(pool, min, max, score);
      return this.emit({ indices }, `Tribute ${indices.map(index => describe(pool[index])).join(', ')} for ${nameOf(source.code)}`, source.code);
    }
    if (pool.length < min || min > 63) this.fail(`insufficient candidates for ${label}`);
    if (source.code === C.dragonGate && hint === H.detach) {
      const groups = new Set<number>();
      const distinct = order.filter(({ item }) => {
        const group = PALEO.has(item.code) ? TRAP : type(item) & (MONSTER | SPELL | TRAP);
        if (groups.has(group)) return false;
        groups.add(group);
        return true;
      });
      if (distinct.length >= min) {
        const indices = distinct.slice(0, Math.min(max, 63)).map(x => x.index);
        return this.emit({ indices }, `Detach ${indices.length} card types for ${nameOf(source.code)}`, source.code);
      }
    }
    const multi = (source.code === C.poseidraAbyss && hint === H.bounce) ||
      (source.code === C.rageNeoDaedalus && hint === H.summon) ||
      (source.code === C.angler && hint === H.summon) || (source.code === C.kragen && hint === H.summon) ||
      (source.code === C.droplet && [H.send, H.operate, H.disable].some(h => h === hint)) ||
      (source.code === C.dragite && hint === H.bounce);
    let count = multi ? Math.max(min, Math.min(max, 63, order.filter(x => x.score >= 40).length)) : min;
    if (source.code === C.droplet && hint === H.send) {
      const goodTargets = this.foes.filter(x => face(x) && this.negate(x, false) >= 65).length;
      const cheapCosts = order.filter(x => x.score >= 60).length;
      count = Math.max(min, Math.min(max, 63, goodTargets, cheapCosts));
    }
    const picks = order.slice(0, count);
    if (picks.length === 1) this.memory.lastSelection = picks[0].item;
    return this.emit({ indices: picks.map(x => x.index) }, `${label} · ${picks.map(x => describe(x.item)).join(', ') || 'choose none'}`, picks[0]?.item.code);
  }

  private places() {
    const places = this.p.places;
    const source = this.source().code;
    if (!Array.isArray(places) || places.some(x => !x || !integer(x.controller, 0, 1) ||
      x.location !== MZ && x.location !== SZ || !integer(x.sequence, 0, x.location === MZ ? 6 : 7)))
      this.fail('malformed native place options');
    const count = this.p.count;
    if (!integer(count, 0, places.length) || !places.length || new Set(places.map(slot)).size !== places.length)
      this.fail('invalid native place count or duplicate place');
    const last = this.memory.lastSelection;
    const order = rank(places, place => {
      if (this.p.opcode === 24)
        return Number(place.controller === 1) * 70 + Number(place.location === MZ) * 30 - Math.abs(place.sequence - 2);
      if (place.controller === 1) return -50;
      if (place.location === SZ && place.sequence === 5 && (source === C.legendaryCity || last?.code === C.atlantis)) return 230;
      if (place.location === MZ && place.sequence >= 5) {
        if (source === C.rageNeoDaedalus) return 78 + this.rageLinkRoom({ ...candidate(source, MZ), sequence: place.sequence }) * 10;
        return (type(last ?? candidate(source, EXTRA)) & LINK) ? 70 : 5;
      }
      const negated = place.location === SZ && place.sequence < 5 && this.memory.impermColumns.has(place.sequence);
      const mirrored = place.location === SZ && place.sequence < 5 && this.foeBackrow.some(c => c.sequence === 4 - place.sequence && !face(c));
      return 40 - Math.abs(place.sequence - 2) - (negated ? 120 : 0) - (mirrored ? 10 : 0);
    });
    const picks = order.slice(0, Math.max(1, count));
    return this.emit({ indices: picks.map(x => x.index) }, `Choose native zone(s) ${picks.map(x => slot(x.item)).join(', ')}`, source);
  }

  private position() {
    const id = resolvePromptCardCode(this.p);
    const c = this.p.card ? this.detail(this.p.card) : this.memory.lastSelection?.code === id ? this.memory.lastSelection : candidate(id, MZ);
    const offered = this.choices();
    if (offered.some(x => !codes(1, 2, 4, 8).has(x.value))) this.fail('invalid native position');
    const wanted = this.positionOf(c);
    const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(pos => offered.some(x => x.value === pos));
    if (value === undefined) this.fail('no legal battle position');
    return this.emit({ value }, `Position ${value} for ${nameOf(id)}`, id);
  }

  private selectTributes(pool: readonly Card[], min: number, max: number, score: (c: Card) => number) {
    type Group = { indices: number[]; score: number; weight: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, weight: 0 }]]);
    for (const [index, card] of pool.entries()) {
      if (!integer(card.tribute, 1, 255)) this.fail('invalid native tribute weight');
      const next = new Map(groups);
      for (const g of groups.values()) {
        if (g.indices.length >= Math.min(max, 63)) continue;
        const weight = Math.min(min, g.weight + card.tribute);
        const id = `${g.indices.length + 1}:${weight}`;
        const cost = g.score + score(card);
        if (cost > (next.get(id)?.score ?? -Infinity)) next.set(id, { indices: [...g.indices, index], score: cost, weight });
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => g.weight === min)
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no tribute combination reaches release value ${min}`);
    return best.indices;
  }

  private counters() {
    const count = this.p.count;
    const pool = this.pool();
    if (!integer(count, 0, 0xffff) || !pool.length || pool.length > 32 ||
        pool.some(c => !integer(c.available, 0, 0xffff))) this.fail('invalid native counter request');
    const counts = pool.map(() => 0);
    let remaining = count;
    for (const x of rank(pool, c => c.controller === 1 ? 250 + this.removal(c, 'send') : 180 - this.retain(c))) {
      counts[x.index] = Math.min(remaining, x.item.available!);
      remaining -= counts[x.index];
    }
    if (remaining) this.fail('offered counter capacities cannot meet the total');
    return this.emit({ counts }, `Allocate ${count} native counters`);
  }

  private sum() {
    const p = this.p, target = p.target, mode = p.mode, min = p.min, max = p.max;
    if (!integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 255) || !integer(max, 0, 255))
      this.fail('malformed native sum');
    const mandatory = this.pool(p.mandatory ?? []), pool = this.pool();
    const maximum = Math.min(63 - mandatory.length, mode === 1 ? pool.length : max || pool.length);
    if (maximum < 0) this.fail('too many mandatory native sum materials');
    const source = this.source();
    type Group = { indices: number[]; high: number; low: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0:0:0', { indices: [], high: 0, low: 0, least: Infinity, score: 0 }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      const fixed = index < mandatory.length;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      if (!integer(c.parameter)) this.fail('missing native sum parameter');
      // Bit 31 marks a single fixed contribution, not an alternate high word.
      const scalar = c.parameter & 0x7fffffff;
      const [low, high] = c.parameter & 0x80000000 ? [scalar, scalar] :
        sourceSelectionSum({ cards: [{ parameter: c.parameter }] } as NativePrompt, [0]);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= maximum) continue;
        for (const value of mode === 0 ? new Set([low, high]) : [Math.max(low, high)]) {
          const total = g.high + value;
          const floor = g.low + Math.min(low, high);
          const least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const score = g.score + (fixed ? 0 : this.materialScore(c, source, []));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, high: total, low: floor, least, score });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.high >= target :
      g.high === target && g.indices.length >= min)
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for native sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${nameOf(source.code)} · ${best.indices.map(i => nameOf(pool[i].code)).join(', ')}`, source.code);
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
      } else if (op >= 0x40000102 && op <= 0x40000104) stack.push(pop() & [type(c), race(c), attribute(c)][op - 0x40000102]);
      else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  private declareCard() {
    const source = this.source().code;
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters) || filters.some(x => !integer(x))) this.fail('invalid announcement filter');
    const printedCatalog = this.p.announceCards ?? [];
    const legal = (c: Card) => c.code > 0 && !(type(c) & TOKEN) && this.matchesDeclaration(c, filters);

    if (source === C.crossout) {
      // MSG_CHAINING for Crossout precedes this prompt. The intended enemy
      // effect is below it, even when it is still the chain's last enemy link.
      const last = this.memory.chain.findLast(x => x.controller === 0 && x.code === C.crossout)?.chainIndex ?? Infinity;
      const pendingEnemy = this.frame.chains.filter(x => x.owner === 1 && !x.disabled && Number(x.key) < last);
      const priorities = [this.memory.crossoutTarget, ...pendingEnemy.toReversed().map(x => x.card)];
      const valid = new Map<number, Card>();
      for (const c of this.library) {
        // Rule-name aliases can appear in the query even for an original print.
        // Match native predicates against the passcode we will actually return.
        if (legal(c)) valid.set(c.code, c);
        if (c.physicalCode === undefined || c.physicalCode === c.code) continue;
        const print = printedCatalog.find(x => x.code === c.physicalCode && !x.alias);
        if (print && legal(print)) valid.set(print.code, c);
      }
      for (const id of priorities) {
        const match = [...valid].find(([code]) => artworkCode(code) === id);
        if (match) return this.emit({ value: match[0] }, `Declare ${nameOf(match[1].code)} for Crossout`, match[1].code);
      }
      const fallback = rank([...valid], ([, c]) => {
        const copies = this.library.filter(x => x.code === c.code).length;
        const ownPending = this.frame.chains.some(x => x.owner === 0 && x.card === c.code) ? 250 : 0;
        return copies * 8 - this.retain({ ...c, location: HAND }) - ownPending;
      })[0];
      if (!fallback) this.fail('Crossout announcement has no legal remaining Main Deck name');
      const [code, c] = fallback.item;
      return this.emit({ value: code }, `Declare remaining ${nameOf(c.code)} for Crossout`, c.code);
    }

    if (source === C.lode || source === C.primiteRoar) {
      // QUERY_ALIAS reports GetCode(), including alias === code for Frog Slime.
      // The CDB metadata in announceCards, when available, uses original alias.
      const zones = source === C.lode ? [...this.library, ...this.hand, ...this.grave] : [...this.library, ...this.grave];
      const isNormal = (c: Card) => !!(type(c) & MONSTER) && normalBody(c) && !(type(c) & EXTRA_TYPES);
      const ownNormals = zones.filter(c => isNormal(c) && legal(c) &&
        (c.code === c.physicalCode || c.physicalCode === undefined || printedCatalog.some(x => x.code === c.code && !x.alias)));
      const preferred = rank(ownNormals, c => c.code === C.frogSlime ? 400 : 100 + attack(c) / 30)[0]?.item;
      // Roar can legally declare a normal name to grant battle protection even
      // after the only copy of Frog Slime has become material or been banished.
      const slime = candidate(C.frogSlime, DECK);
      const pick = preferred ?? (legal(slime) ? slime : printedCatalog.find(c => !c.alias && isNormal(c) && legal(c)));
      if (!pick) this.fail('Primite announcement has no legal Normal Monster name');
      return this.emit({ value: pick.code }, `Declare physical card ${nameOf(pick.code)}`, pick.code);
    }

    const offered = printedCatalog.filter(c => !c.alias && legal(c));
    const best = rank(offered, c => this.foes.filter(x => x.code === artworkCode(c.code) && face(x))
      .reduce((n, x) => n + this.removal(x, 'send'), 0) + this.foeGrave.filter(x => x.code === artworkCode(c.code)).length * 45)[0];
    if (!best || !source && !filters.length) this.fail('no legal card declaration');
    return this.emit({ value: best.item.code }, `Declare physical card ${nameOf(best.item.code)}`, artworkCode(best.item.code));
  }

  private declareFlags() {
    const options = this.choices(), count = this.p.count;
    if (!integer(count, 1, options.length) || options.some(o => o.value <= 0 || (o.value & (o.value - 1)) !== 0))
      this.fail('invalid native race or attribute choices');
    const property = this.p.opcode === 140 ? race : attribute;
    const ordered = rank(options, x => this.foes.filter(c => face(c) && (property(c) & x.value)).length * 15 +
      this.bodies().filter(c => property(c) & x.value).length * 8);
    return this.emit({ indices: ordered.slice(0, count).map(x => x.index) }, `Declare native ${this.p.opcode === 140 ? 'race' : 'attribute'}`);
  }

  private sort() {
    const pool = this.pool(), source = this.source();
    if (!pool.length || pool.length > 64) this.fail('invalid native sort');
    const order = rank(pool, c => this.p.opcode === 21 ? this.activation(c, c.description ?? 0) :
      this.searchValue(c, source.code, Number(this.p.hint) || this.memory.hint));
    return this.emit({ indices: order.map(c => c.index) }, this.p.opcode === 21 ? 'Order simultaneous chain effects' : 'Order native cards by resource value', source.code);
  }

  private choices() {
    const choices = this.p.choices;
    if (!Array.isArray(choices) || !choices.length || choices.some(c => !c || typeof c.label !== 'string' ||
      !integer(c.value, -1, 0x7fffffff) || c.card && !validCard(c.card) ||
      c.descriptionId !== undefined && !integer(c.descriptionId)) || new Set(choices.map(c => c.value)).size !== choices.length)
      this.fail('missing or malformed native choices');
    return choices;
  }
  private pool(cards = this.p.cards) {
    if (!Array.isArray(cards) || cards.some(c => !validCard(c))) this.fail('missing or malformed native candidates');
    return cards.map(c => this.detail(c));
  }
  private fail(reason: string): never {
    throw new Error(`ToadallyAwesomePilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }
  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0)
      this.fail('invalid prompt owner or native RETRY');
    if (this.p.card && !validCard(this.p.card) || this.p.description !== undefined && !integer(this.p.description) ||
        this.p.code !== undefined && !integer(this.p.code, 0, 0x7fffffff))
      this.fail('malformed prompt card or description');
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
      case 132: {
        const result = this.choices().find(x => x.value === 2);
        if (!result) this.fail('missing native rock-paper-scissors response');
        return this.emit({ value: result.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.declareFlags();
      case 142: return this.declareCard();
      case 143: {
        const source = this.source().code;
        const options = this.choices();
        if (options.some(x => !/^\d+$/.test(x.label))) this.fail('invalid native number');
        const best = rank(options, x => source === C.mirrorMage ? Number(x.label) : this.foes.filter(c =>
          face(c) && level(c) === Number(x.label)).length)[0];
        return this.emit({ value: best.item.value }, `Declare number ${best.item.label}`, source);
      }
      default: return this.fail('unsupported native opcode');
    }
  }
}

function validCard(card: unknown): card is Card {
  if (!card || typeof card !== 'object') return false;
  const c = card as Card;
  return integer(c.code, 0, 0x7fffffff) && integer(c.controller, 0, 1) &&
    integer(c.location, 0, 255) && integer(c.sequence, 0, 255);
}

export class ToadallyAwesomePilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: ToadallyAwesomeDeck;
  private readonly variant: Variant;
  private readonly memory = new Memory();

  constructor(deck: ToadallyAwesomeDeck) {
    const valid = (cards: readonly number[] | undefined) => Array.isArray(cards) && cards.every(code => integer(code, 1, 0x7fffffff));
    if (!deck || !valid(deck.main) || !valid(deck.extra) || deck.side !== undefined && !valid(deck.side))
      throw new Error('ToadallyAwesomePilot: expected a deck with physical numeric card IDs');
    this.deck = artworkDeck(deck);
    const has = (id: number) => this.deck.main.includes(id);
    this.variant = has(C.neptabyss) ? 'mermail' : has(C.cutter) ? 'shark' : has(C.blue) ? 'spright' : 'paleo';
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state?.prompt) return null;
    if (!integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase) ||
        !Array.isArray(state.cards) || state.cards.some(x => !validCard(x)) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(Number.isFinite) || !Array.isArray(history))
      throw new Error('ToadallyAwesomePilot: malformed state or native history');
    if (!NATIVE_PROMPTS.has(state.prompt.opcode))
      throw new Error(`ToadallyAwesomePilot: unsupported native opcode ${state.prompt.opcode}`);
    const cards = state.prompt.opcode === 142 ? state.cards.map(c => ({ ...c, physicalCode: c.code })) : state.cards;
    const view = artworkView({ ...state, cards, prompt: { ...state.prompt, announceCards: undefined } });
    const prompt: Prompt = view.prompt;
    // Keep physical passcodes for native declarations and normalize the strategy view.
    prompt.announceCards = state.prompt.announceCards;
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, prompt, this.memory, this.deck, this.variant).answer();
    this.memory.decisions++;
    this.memory.trace.push({ turn: state.turn, opcode: prompt.opcode, reason: decision.reason, code: decision.code });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'toadallyawesome' as const, variant: this.variant, turn: m.turn, decisions: m.decisions,
      locks: {
        rankTwoOnly: m.rankTwoOnly, waterOnly: m.waterOnly, waterExtraOnly: m.waterExtraOnly,
        xyzExtraOnly: m.xyzExtraOnly, waterSynchroOnly: m.waterSynchroOnly, primiteLock: m.primiteLock,
        effectAttributes: m.effectAttributes, redirectsToBanish: m.banishUntil >= 0 && m.banishUntil >= m.turn,
        searchLocked: m.searchLocked, drawLocked: m.drawLocked,
      },
      trace: [...m.trace],
    };
  }
}
