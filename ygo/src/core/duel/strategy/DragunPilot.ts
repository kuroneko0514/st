import { accesscodePower, CardPolicy } from './SharedCardPolicy.ts';
import { typhonReturn } from './SharedBreakerPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, publicRemovalWindowValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicChainNegationTargetValue, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, PublicNamedNegation,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { additionalHandTrapScore, boardSpellScore, calledRevivalTargetInstance, DRAW_HAND_TRAPS, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';

const NIGHTMARE_PAIN = 65261141;
const YUBEL_MONSTERS = new Set([78371393, 90829280, 80453041, 4779091, 31764700, 47172959]);

export const DRAGUN_CARDS = {
  blackMagician: 342673, // 黑色魔术师-黑魔术师
  summonerMonk: 423585, // 召唤僧
  eye: 1784686, // 蒂迈欧之眼
  instantFusion: 1845204, // 简易融合
  hopEar: 1980574, // 跃空垂耳兔飞行队
  gandora: 2333466, // 破坏龙 甘多拉·禁忌
  apprentice: 2501624, // 魔术师的徒弟-黑魔术少女
  timaeus: 3078380, // 合体龙 蒂迈欧
  whiteForestSpoils: 3496543, // 白森林的罪宝
  wp: 4993187, // W：P变幻舞夜
  whiteForestTuner: 5800323, // 白森林的幻妖
  flash: 6325660, // 霆王的闪光
  rod: 7084129, // 魔术师之杖
  photonLord: 8165596, // No.90 银河眼光子卿
  dharc: 8264361, // 暗影之暗灵使 达克
  imperm: 10045474, // 无限泡影
  cosmicSynchro: 10515412, // 光辉暴风龙
  firstDragons: 10817524, // 始祖龙 古龙
  normalDragon: 11212437, // 魔龙阁-邪灵恶龙
  duamutef: 11335209, // 荷鲁斯的祝福-多姆泰夫
  magicalized: 11827244, // 圆融魔术
  machine: 12067160, // 美丽的磁律机坏
  illusion: 12266229, // 混沌之幻想魔术师
  raigeki: 12580477, // 雷击
  lightningStorm: 14532163, // 闪电风暴
  ash: 14558127, // 灰流丽
  sarcophagus: 16528181, // 王之棺
  atonement: 17749468, // 赎罪神女
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  piercedDarkness: 21862633, // 被斩裂的黑暗
  gaze: 22283204, // 蒂迈欧之眼光
  servant: 23020408, // 魂之仆人
  vengeance: 23151193, // 断罪之迪亚贝尔斯塔尔
  maxx: 23434538, // 增殖的G
  calledBy: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  talents: 25311006, // 三战之才
  nibiru: 27204311, // 原始生命态 尼比鲁
  charmer: 27519978, // 四花缭乱之灵使
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  drill: 29095457, // 原石的穿光
  sp: 29301450, // S：P小夜骑士
  artemis: 34755994, // 圣魔之少女 阿耳特弥斯
  thrust: 35269904, // 三战之号
  eclipse: 35480699, // 日全食之书
  opening: 36637374, // 烙印开幕
  cybersage: 37458564, // 电子界契约魔女
  dragun: 37818794, // 超魔导龙骑士-真红眼龙骑士
  girl: 38033121, // 黑魔术少女
  girlAlt: 38033123, // 黑魔术少女
  tradeIn: 38120068, // 抵价购物
  sanctifire: 38811586, // 真炎龙 白界龙
  impulse: 40366667, // 灵王的波动
  curtain: 41350417, // 黑魔导的幕帘
  millennium: 41578483, // 千年眼纳祭神
  darkMagicianDragon: 41721210, // 龙骑士 黑魔术师
  silvera: 41924516, // 白森林的魔狼 森厄狼
  kuriboh: 41999284, // 连接栗子球
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  bigfoot: 43316238, // 未界域的大脚怪
  mirrorjade: 44146295, // 冰剑龙 幻冰龙
  brandedFusion: 44362883, // 烙印融合
  queen: 46174776, // 杀戮圣徒 梦王鸦女
  wolf: 46396218, // 背信圣徒 森厄狼母
  darkMagician: 46986414, // 黑魔术师
  darkMagicianAlt: 46986419, // 黑魔术师
  circle: 47222536, // 黑魔导阵
  hapi: 47330808, // 荷鲁斯的先导-哈碧
  keeper: 48048590, // 龙魔导守护者
  eternalSoul: 48680970, // 永远之魂
  soldier: 49202162, // 混沌之战士 混沌战士
  magicians: 50237654, // 超魔导师-黑魔术师徒
  slumber: 53329234, // 微睡之罪宝-梦王鸦
  dragonKing: 53466722, // 始祖之龙王
  diabelle: 53765052, // 原罪之迪亚贝尔泽
  darkRuler: 54693926, // 冥王结界波
  lode: 56506740, // 原石的皇脉
  worldGears: 57282724, // 星神器 造物主机构
  destruction: 59400890, // 毁灭之黑魔术师
  diabellze: 60145298, // 白魔女 迪亚贝尔泽
  punisher: 60465049, // 念力终结处刑者
  bond: 60709218, // 师徒的牵绊
  aluber: 62962630, // 死狱乡的导化 阿鲁伯
  beryl: 63198739, // 原石龙 变种绿柱石龙
  crimson: 63436931, // 红龙
  hopeHarbinger: 63767246, // No.38 希望魁龙 银河巨神
  garunix: 64182380, // 炎王神 大鹏不死鸟·永炎
  curse: 64998567, // 恶魔迪亚贝尔的诅咒
  crossout: 65681983, // 抹杀之指名者
  ip: 65741786, // I：P百变莱娜
  deception: 66328392, // 罪宝的欺骗
  pesanta: 66429798, // 吟幽狮神 佩桑塔
  crozo: 66532962, // 精灵 克罗佐
  albaz: 68468459, // 阿不思的落胤
  necromancer: 69176851, // 瘴烟之死灵术师
  lubellion: 70534340, // 神炎龙 赫界龙
  diabellstar: 72270339, // 黑魔女 迪亚贝尔斯塔尔
  zombieVampire: 73082255, // 真血公 吸血鬼
  bat: 73391962, // 告死圣徒 濡血蝠鬼
  belle: 73642296, // 屋敷童
  fusionSubstitute: 74335036, // 置换融合
  redEyes: 74677422, // 真红眼黑龙
  qebehsenuef: 74725513, // 荷鲁斯的加护-凯布山纳夫
  affection: 78293584, // 恶魔迪亚贝尔的友爱
  future: 78679226, // 对未来的沉默
  snakeEyesDragon: 79415624, // 蛇眼断罪龙
  goldSarc: 79791878, // 光之黄金柜
  wanted: 80845034, // “罪宝狩猎之恶魔”
  prosperity: 84211599, // 金满而谦虚之壶
  baronne: 84815190, // 鲜花女男爵
  imsety: 84941194, // 荷鲁斯的荣光-伊姆塞特
  masterOfChaos: 85059922, // 超魔导战士-混沌制驭者
  azamina: 85065943, // 圣蓟花
  unitedTimaeus: 85899505, // 合体魔龙 蒂迈欧
  accesscode: 86066372, // 访问码语者
  albion: 87746184, // 烙印龙 白界龙
  royalMagician: 88570003, // 王之仆人-黑魔术师
  blueEyes: 89631139, // 青眼白龙
  roar: 92501449, // 原石的鸣狞
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  hallowed: 94845588, // 神圣蓟花
  salvation: 95477924, // 魔术师的救出
  veiler: 97268402, // 效果遮蒙者
  souls: 97631303, // 魔术师双魂
  underworld: 98127546, // 闭锁世界的冥神
  primiteFusion: 99161253, // 原石融合
  redEyesFusion: 6172122, // 真红眼融合
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  cosmic: 8267140, // 宇宙旋风
  chimera: 11321089, // 守护者·奇美拉
  evenly: 15693423, // 颉颃胜负
  subversion: 24081957, // 叛逆之罪宝-蛇眼
  mistWurm: 27315304, // 喷霞虫
  primiteTrap: 27556460, // 原石的反叫
  marshmallon: 31305911, // 棉花糖
  coralDragon: 42566602, // 瑚之龙
  mirrorForce: 44095762, // 神圣防护罩 -反射镜力-
  magicCylinder: 62279055, // 魔法筒
  prohibition: 64964750, // 禁发令
  swords: 72302403, // 光之护封剑
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  dragonSpirit: 85442146, // 龙之精神
  meowls: 87126721, // 欢聚友伴·喵喵豹猫
} as const;

const C = DRAGUN_CARDS;
// Printed fallback for prompts that carry a card address and passcode only.
const PRINTED: Readonly<Partial<Record<number, readonly [number, number, number, number, number, number]>>> = {
  [C.blackMagician]: [0x21, 7, 2500, 2100, 2, 32],
  [C.summonerMonk]: [0x21, 4, 800, 1600, 2, 32],
  [C.eye]: [0x2, 0, 0, 0, 0, 0],
  [C.instantFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.hopEar]: [0x1021, 2, 300, 600, 16384, 8],
  [C.gandora]: [0x21, 8, 0, 0, 8192, 32],
  [C.apprentice]: [0x21, 6, 2000, 1700, 2, 32],
  [C.timaeus]: [0x21, 8, 2800, 1800, 8192, 16],
  [C.whiteForestSpoils]: [0x10002, 0, 0, 0, 0, 0],
  [C.wp]: [0x4000021, 3, 2400, 133, 16777216, 32],
  [C.whiteForestTuner]: [0x3021, 4, 700, 2000, 33554432, 16],
  [C.flash]: [0x4, 0, 0, 0, 0, 0],
  [C.rod]: [0x21, 3, 1600, 100, 2, 32],
  [C.photonLord]: [0x800021, 8, 2500, 3000, 1, 16],
  [C.dharc]: [0x4000021, 2, 1850, 5, 2, 32],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.cosmicSynchro]: [0x2021, 9, 2700, 3000, 8192, 16],
  [C.firstDragons]: [0x61, 9, 2700, 2000, 8192, 32],
  [C.normalDragon]: [0x1011, 7, 2300, 2500, 8192, 32],
  [C.duamutef]: [0x21, 8, 0, 0, 16384, 2],
  [C.magicalized]: [0x2, 0, 0, 0, 0, 0],
  [C.machine]: [0x4000021, 3, 100, 448, 524288, 32],
  [C.illusion]: [0xa1, 7, 2100, 2500, 2, 32],
  [C.raigeki]: [0x2, 0, 0, 0, 0, 0],
  [C.lightningStorm]: [0x2, 0, 0, 0, 0, 0],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.sarcophagus]: [0x20002, 0, 0, 0, 0, 0],
  [C.atonement]: [0x61, 12, 4000, 4000, 33554432, 16],
  [C.piercedDarkness]: [0x20002, 0, 0, 0, 0, 0],
  [C.gaze]: [0x10002, 0, 0, 0, 0, 0],
  [C.servant]: [0x10002, 0, 0, 0, 0, 0],
  [C.vengeance]: [0x21, 8, 2500, 2100, 8, 32],
  [C.maxx]: [0x21, 2, 500, 200, 2048, 1],
  [C.calledBy]: [0x10002, 0, 0, 0, 0, 0],
  [C.droplet]: [0x10002, 0, 0, 0, 0, 0],
  [C.talents]: [0x2, 0, 0, 0, 0, 0],
  [C.nibiru]: [0x21, 11, 3000, 600, 256, 16],
  [C.charmer]: [0x4000021, 4, 1850, 45, 2, 16],
  [C.disPater]: [0x2021, 10, 3500, 3500, 8192, 32],
  [C.drill]: [0x10002, 0, 0, 0, 0, 0],
  [C.sp]: [0x4000021, 2, 1600, 40, 1, 32],
  [C.artemis]: [0x4000021, 1, 800, 128, 2, 16],
  [C.thrust]: [0x2, 0, 0, 0, 0, 0],
  [C.eclipse]: [0x10002, 0, 0, 0, 0, 0],
  [C.opening]: [0x10002, 0, 0, 0, 0, 0],
  [C.cybersage]: [0x4000021, 2, 800, 3, 16777216, 32],
  [C.dragun]: [0x61, 8, 3000, 2500, 2, 32],
  [C.girl]: [0x21, 6, 2000, 1700, 2, 32],
  [C.tradeIn]: [0x2, 0, 0, 0, 0, 0],
  [C.sanctifire]: [0x61, 8, 3000, 2500, 8192, 16],
  [C.impulse]: [0x4, 0, 0, 0, 0, 0],
  [C.curtain]: [0x10002, 0, 0, 0, 0, 0],
  [C.millennium]: [0x61, 1, 0, 0, 2, 32],
  [C.darkMagicianDragon]: [0x61, 8, 3000, 2500, 8192, 32],
  [C.silvera]: [0x3021, 6, 1900, 2400, 2, 16],
  [C.kuriboh]: [0x4000021, 1, 300, 2, 16777216, 32],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.bigfoot]: [0x21, 8, 3000, 0, 16384, 32],
  [C.mirrorjade]: [0x61, 8, 3000, 2500, 8388608, 32],
  [C.brandedFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.queen]: [0x61, 8, 3000, 2000, 33554432, 32],
  [C.wolf]: [0x61, 6, 1900, 1500, 33554432, 32],
  [C.darkMagician]: [0x11, 7, 2500, 2100, 2, 32],
  [C.circle]: [0x20002, 0, 0, 0, 0, 0],
  [C.hapi]: [0x21, 8, 2400, 1600, 32768, 8],
  [C.keeper]: [0x21, 4, 1800, 1300, 8192, 32],
  [C.eternalSoul]: [0x20004, 0, 0, 0, 0, 0],
  [C.soldier]: [0x4000021, 3, 3000, 133, 1, 1],
  [C.magicians]: [0x61, 8, 2800, 2300, 2, 32],
  [C.slumber]: [0x4, 0, 0, 0, 0, 0],
  [C.dragonKing]: [0x61, 11, 3700, 3000, 8192, 32],
  [C.diabelle]: [0x21, 7, 2500, 2000, 33554432, 16],
  [C.darkRuler]: [0x2, 0, 0, 0, 0, 0],
  [C.lode]: [0x20002, 0, 0, 0, 0, 0],
  [C.worldGears]: [0x4000021, 3, 3500, 42, 16777216, 32],
  [C.destruction]: [0x61, 8, 2800, 2600, 2, 32],
  [C.diabellze]: [0x21, 8, 2500, 2100, 33554432, 16],
  [C.punisher]: [0x2021, 11, 3500, 3500, 1048576, 16],
  [C.bond]: [0x2, 0, 0, 0, 0, 0],
  [C.aluber]: [0x21, 4, 1800, 0, 4, 32],
  [C.beryl]: [0x21, 4, 1600, 0, 8192, 1],
  [C.crimson]: [0x2021, 12, 0, 0, 8192, 16],
  [C.hopeHarbinger]: [0x800021, 8, 3000, 2500, 8192, 16],
  [C.garunix]: [0x800021, 8, 3000, 2000, 128, 4],
  [C.curse]: [0x4, 0, 0, 0, 0, 0],
  [C.crossout]: [0x10002, 0, 0, 0, 0, 0],
  [C.ip]: [0x4000021, 2, 800, 5, 16777216, 32],
  [C.deception]: [0x20002, 0, 0, 0, 0, 0],
  [C.pesanta]: [0x11, 8, 2500, 2500, 33554432, 32],
  [C.crozo]: [0x1061, 4, 1000, 2800, 2, 32],
  [C.albaz]: [0x21, 4, 1800, 0, 8192, 32],
  [C.necromancer]: [0x4000021, 2, 1800, 40, 2, 32],
  [C.lubellion]: [0x61, 8, 2500, 3000, 8192, 16],
  [C.diabellstar]: [0x21, 7, 2500, 2000, 2, 32],
  [C.zombieVampire]: [0x800021, 8, 3000, 2800, 16, 32],
  [C.bat]: [0x61, 6, 2000, 2400, 33554432, 32],
  [C.belle]: [0x1021, 3, 0, 1800, 16, 1],
  [C.fusionSubstitute]: [0x2, 0, 0, 0, 0, 0],
  [C.redEyes]: [0x11, 7, 2400, 2000, 8192, 32],
  [C.qebehsenuef]: [0x21, 8, 2500, 2000, 512, 1],
  [C.affection]: [0x2, 0, 0, 0, 0, 0],
  [C.future]: [0x10002, 0, 0, 0, 0, 0],
  [C.snakeEyesDragon]: [0x2021, 12, 3000, 2500, 8192, 4],
  [C.goldSarc]: [0x20002, 0, 0, 0, 0, 0],
  [C.wanted]: [0x10002, 0, 0, 0, 0, 0],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.baronne]: [0x2021, 10, 3000, 2400, 1, 8],
  [C.imsety]: [0x21, 8, 3000, 1800, 2, 32],
  [C.masterOfChaos]: [0x61, 8, 3000, 2500, 2, 32],
  [C.azamina]: [0x61, 10, 0, 4000, 33554432, 32],
  [C.unitedTimaeus]: [0x61, 10, 2800, 1800, 8192, 16],
  [C.accesscode]: [0x4000021, 4, 2300, 170, 16777216, 32],
  [C.albion]: [0x61, 8, 2500, 2000, 8192, 32],
  [C.royalMagician]: [0x21, 7, 2500, 2100, 2, 32],
  [C.blueEyes]: [0x11, 8, 3000, 2500, 8192, 16],
  [C.roar]: [0x10002, 0, 0, 0, 0, 0],
  [C.typhon]: [0x800021, 12, 2900, 2900, 8, 32],
  [C.droll]: [0x21, 1, 0, 0, 2, 8],
  [C.hallowed]: [0x2, 0, 0, 0, 0, 0],
  [C.salvation]: [0x80002, 0, 0, 0, 0, 0],
  [C.veiler]: [0x1021, 1, 0, 0, 2, 16],
  [C.souls]: [0x21, 1, 0, 0, 2, 32],
  [C.underworld]: [0x4000021, 5, 3000, 422, 8, 16],
  [C.primiteFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.redEyesFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.dingirsu]: [0x800021, 8, 2600, 2100, 32, 32],
  [C.cosmic]: [0x10002, 0, 0, 0, 0, 0],
  [C.chimera]: [0x61, 9, 3300, 3300, 16384, 32],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.subversion]: [0x2, 0, 0, 0, 0, 0],
  [C.mistWurm]: [0x2021, 9, 2500, 1500, 4096, 8],
  [C.primiteTrap]: [0x100004, 0, 0, 0, 0, 0],
  [C.marshmallon]: [0x21, 3, 300, 500, 4, 16],
  [C.coralDragon]: [0x3021, 6, 2400, 500, 8192, 2],
  [C.mirrorForce]: [0x4, 0, 0, 0, 0, 0],
  [C.magicCylinder]: [0x4, 0, 0, 0, 0, 0],
  [C.prohibition]: [0x2, 0, 0, 0, 0, 0],
  [C.swords]: [0x2, 0, 0, 0, 0, 0],
  [C.purulia]: [0x21, 4, 100, 600, 64, 2],
  [C.dragonSpirit]: [0x100004, 0, 0, 0, 0, 0],
  [C.meowls]: [0x21, 4, 100, 600, 16384, 1],
};

export type DragunDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };

type Card = GuardrailCard & {
  alias?: number; race?: number; attribute?: number; status?: number; overlays?: number[];
  direct?: boolean; forced?: boolean; description?: number; tribute?: number; parameter?: number;
  available?: number; setcode?: number | string; targetable?: boolean; destructible?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; code?: number; description?: number;
  hint?: string | number; min?: number; max?: number; count?: number; mode?: number; target?: number;
  cancelable?: boolean; finishable?: boolean; card?: Card; cards?: Card[]; selected?: Card[];
  mandatory?: Card[]; choices?: Choice[]; places?: PublicTarget[]; filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; phase: number; turnPlayer: number; lp: number[]; cards: Card[];
  counts?: Record<string, number>[]; prompt?: Prompt | null;
};
type Reply = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Reply; reason: string; code?: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[]; activationNegated?: boolean; mirrorjadeSource?: PublicTarget };
type Source = { code: number; desc: number; hostile?: boolean };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40;
const SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const DRAGON = 8192, SPELLCASTER = 2, DARK = 32;
const MP1 = 4, MP2 = 0x100, END = 0x200, BLOCK = -10000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, detach: 519, tribute: 531, reveal: 526, attack: 549, link: 533, operate: 574,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const HORUS = codes(C.imsety, C.hapi, C.qebehsenuef, C.duamutef);
const MAGICIANS = codes(C.darkMagician, C.blackMagician, C.royalMagician, C.destruction, C.darkMagicianDragon);
const DIABELL = codes(C.diabellstar, C.diabelle, C.diabellze, C.vengeance);
const SIN_SPOILS = codes(C.deception, C.wanted, C.slumber, C.whiteForestSpoils, C.subversion, ...DIABELL);
const AZAMINA = codes(C.azamina, C.atonement, C.bat, C.wolf, C.queen);
const PRIMITE = codes(C.lode, C.beryl, C.drill, C.primiteFusion, C.roar, C.primiteTrap);
const ALBAZ_FUSIONS = codes(C.albion, C.lubellion, C.mirrorjade, C.sanctifire);
const BOSSES = codes(C.dragun, C.mirrorjade, C.sanctifire, C.darkMagicianDragon, C.unitedTimaeus, C.azamina,
  C.atonement, C.wolf, C.queen, C.photonLord, C.hopeHarbinger, C.baronne, C.dragonKing, C.silvera,
  C.snakeEyesDragon, C.firstDragons, C.millennium, C.disPater);
const FUSION_SOURCES = codes(C.brandedFusion, C.redEyesFusion, C.albaz, C.timaeus, C.albion, C.lubellion,
  C.magicalized, C.fusionSubstitute, C.primiteFusion, C.whiteForestSpoils);
const NON_MATERIAL = codes(C.dragun, C.drill, C.lode, C.roar, C.hallowed, C.gaze, C.keeper, C.droplet,
  C.sarcophagus, C.imsety, C.deception, C.servant, C.souls, C.eternalSoul, C.sanctifire, C.mirrorjade);
const MATERIAL_HINTS = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679, C.azamina);
const UNTARGETABLE = codes(C.dragun, C.sanctifire);
const EFFECT_INDESTRUCTIBLE = codes(C.dragun, C.atonement);
const THREATS = codes(C.brandedFusion, C.redEyesFusion, C.hallowed, C.gaze, C.primiteFusion, C.mirrorjade,
  C.underworld, C.raigeki, C.duster, C.lightningStorm, C.droplet, C.eclipse, C.darkRuler, C.evenly,
  C.nibiru, C.gandora, C.ash, C.aluber, C.sarcophagus, C.flash);
const ENGINE_BACKROW = codes(C.eternalSoul, C.circle, C.sarcophagus, C.lode);
const REACTIVE_HANDTRAPS = codes(C.ash, C.belle, C.imperm, C.veiler, C.impulse, C.flash);
const MULCHARMIES = codes(C.fuwalos, C.purulia, C.meowls);
const LOW_IMPACT = codes(70368879, 55144522);
const KNOWN_SELECT_HINTS = codes(...Object.values(H), 515, 516, 517, 520, 521, 522, 523, 524, 525, 526, 527,
  528, 529, 530, 532, 534, 550,
  551, 552, 553, 554, 555, 556, 560, 561, 562, 563, 564, 565, 566, 567, 568, 569, 570, 571, 572, 573, 575);
const NATIVE_OPCODES = codes(2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  40: 2, 50: 17, 53: 10, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1, 70: 17, 71: 2, 72: 2, 73: 2,
  74: 1, 75: 2, 76: 2, 110: 9,
};
const name = (id: number) => LABELS.get(id) ?? String(id);
const LABELS = new Map<number, string>(Object.entries(C).filter(([, id]) => id === artworkCode(id)).map(([key, id]) => [id, key]));
const rank = <T>(items: readonly T[], evaluate: (item: T) => number) => items.map((item, index) =>
  ({ item, index, score: evaluate(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const int = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const descOf = (c: Choice) => c.descriptionId ?? c.card?.description ?? 0;
const effectOf = (code: number, desc: number) => code && desc >>> 4 === code ? desc & 15 : -1;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const hasType = (c: Card, mask: number) => !!((c.type ?? 0) & mask);
const normal = (c: Card) => hasType(c, NORMAL) && hasType(c, MONSTER) && !hasType(c, TOKEN);
const dragonEffect = (c: Card) => c.race === DRAGON && hasType(c, EFFECT) && c.code !== C.sanctifire;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const reflects = (c: Card) => face(c) && !disabled(c) && REFLECTORS.has(c.code);
const sameSlot = (a: PublicTarget, b: PublicTarget) => slot(a) === slot(b);
const boss = (c: GuardrailCard) => BOSSES.has(c.code);
const validCard = (c: Card) => c && int(c.code, 0, 0x7fffffff) && int(c.controller, 0, 1) &&
  int(c.location, 0, 255) && int(c.sequence, 0, 255);

function printed(c: Card): Card {
  const [type, level, attack, defense, race, attribute] = PRINTED[c.code] ?? [];
  return { ...c, type: c.type || type, level: c.level || level, race: c.race || race,
    attribute: c.attribute || attribute, attack: c.attack ?? c.baseAttack ?? attack, defense: c.defense ?? defense,
    status: (c.status ?? 0) | Number(!!c.disabled) };
}

function fusionRestriction(code: number) {
  return code === C.brandedFusion || code === C.lubellion || code === C.keeper;
}

class Memory {
  turn = 0;
  cursor = 0;
  hint = 0;
  chains: Chain[] = [];
  solving = 0;
  building = 0;
  intent?: Intent;
  attacker?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  recentSummon?: Card;
  pendingSummon?: Card;
  private summonOrigins = new Map<string, number>();
  called = new PublicNamedNegation();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  attacked = new Set<string>();
  fusionTarget?: number;
  fusionLock = false;
  nonFusionExtra = false;
  redEyesLock = false;
  lodeLock = false;
  summoned = false;
  normalSummoned = false;
  readonly mirrorjadeCooldowns = new Map<string, number>();
  gazeBanishTurn = -1;
  gazeTarget?: PublicTarget;
  lodeDeclaration = false;
  damageScale = 1;
  noDirectAttack = false;
  drawLocked = false;
  readonly taxes: number[] = [];
  taxDraws = 0;
  readonly specialSlots = new Set<string>();

  taxFor(origin: number) {
    if (this.drawLocked) return 0;
    return this.taxes.filter(code => code === C.maxx ||
      code === C.purulia && origin === HAND ||
      code === C.fuwalos && (origin === DECK || origin === EXTRA) ||
      code === C.meowls && (origin === GY || origin === BANISHED)).length;
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('DragunPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const start = state.turn - batch.filter(m => m?.opcode === 40).length;
    if (start !== this.turn) this.reset(start);
    if (batch.length && !(state.prompt?.opcode === 26 && batch.every(m => m.opcode === 26))) this.hint = 0;
    for (const msg of batch) {
      if (!msg || typeof msg.raw !== 'string' || !/^(?:[\da-f]{2})+$/i.test(msg.raw) ||
          Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode || !NATIVE_OPCODES.has(msg.opcode))
        throw new Error(`DragunPilot: invalid native message opcode ${msg?.opcode}`);
    }
    for (const msg of artworkMessages(batch)) {
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, b => Number.parseInt(b, 16));
      const size = NATIVE_LENGTH[msg.opcode];
      if ((size && bytes.length !== size) || msg.opcode === 2 && ![1, 7].includes(bytes.length) ||
          msg.opcode === 83 && bytes.length !== 2 + bytes[1] * 4)
        throw new Error(`DragunPilot: malformed native message opcode ${msg.opcode}`);
      const view = new DataView(bytes.buffer);
      const address = (at: number): PublicTarget => {
        if (!int(bytes[at], 0, 1)) throw new Error(`DragunPilot: invalid native controller in ${msg.opcode}`);
        return { controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] };
      };
      if (msg.opcode === 2 && bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11 && this.solving) {
        const link = this.link(this.solving);
        if (!link.disabled && link.card === C.imperm) {
          const mask = view.getUint32(3, true);
          const viewer = bytes[2];
          for (let i = 0; i < 5; i++) {
            if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
            if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
          }
        }
      }
      if (msg.opcode === 83 && (this.building || this.solving)) {
        const chain = this.link(this.building || this.solving);
        for (let at = 2; at < bytes.length; at += 4) chain.targets.push(address(at));
      }
      if (msg.opcode === 71) this.building = 0;
      if ([60, 62, 64].includes(msg.opcode)) {
        const summoned = printed({ ...address(5), code: view.getUint32(1, true) & 0x7fffffff, position: bytes[8] });
        this.pendingSummon = summoned;
        this.pendingSummons.push(summoned);
        if (msg.opcode !== 64) this.recentSummon = summoned;
      }
      if ([61, 63, 65].includes(msg.opcode)) {
        const summoned = this.pendingSummons.length ? this.pendingSummons : this.pendingSummon ? [this.pendingSummon] : [];
        const solvingLink = this.solving ? this.link(this.solving) : undefined;
        const ownAction = solvingLink
          ? solvingLink.owner === 0
          : (summoned.some(c => c.controller === 0) || this.intent?.kind === 'summon' ||
              (!batch.some(m => m.opcode === 40) && state.turnPlayer === 0));
        if (ownAction && summoned.length && msg.opcode !== 65) {
          this.summoned = true;
          if (msg.opcode === 61) this.normalSummoned = true;
          const batchOrigins = new Set<number>();
          for (const c of summoned) {
            const origin = this.summonOrigins.get(slot(c));
            if (msg.opcode === 63) {
              if (c.controller === 0) this.specialSlots.add(slot(c));
              const intended = this.intent?.kind === 'summon' && this.intent.card.code === c.code ? this.intent.card.location : undefined;
              batchOrigins.add(origin ?? intended ?? (hasType(c, FUSION | XYZ | LINK | SYNCHRO) ? EXTRA : 0));
              if (c.controller === 0 && hasType(c, XYZ | LINK | SYNCHRO) && (origin === undefined || origin === EXTRA))
                this.nonFusionExtra = true;
              if (c.controller === 0 && solvingLink?.card === C.gaze) {
                this.gazeBanishTurn = this.turn + 1;
                this.gazeTarget = c;
              }
            }
          }
          if (msg.opcode === 63) this.taxDraws += this.taxForBatch(batchOrigins);
        }
        for (const c of summoned) this.summonOrigins.delete(slot(c));
        this.pendingSummons = [];
        this.pendingSummon = undefined;
        if (this.intent?.kind === 'summon') this.intent = undefined;
      }
      if (msg.opcode === 50) {
        if (bytes[6] === MZ) {
          const from = address(5);
          this.attacked.delete(slot(from));
          const wasSpecial = this.specialSlots.delete(slot(from));
          if (wasSpecial && bytes[10] === MZ) this.specialSlots.add(slot(address(9)));
          this.summonOrigins.delete(slot(from));
          if (this.gazeTarget && sameSlot(this.gazeTarget, from)) this.gazeTarget = undefined;
          const to = bytes[10] === MZ && bytes[12] & FACE_UP ? address(9) : undefined;
          this.moveMirrorjade(from, to);
        }
        if (bytes[10] === MZ && bytes[6] !== MZ) this.summonOrigins.set(slot(address(9)), bytes[6]);
      }
      if (msg.opcode === 53 && bytes[6] === MZ && !(bytes[9] & FACE_UP)) this.moveMirrorjade(address(5));
      if (msg.opcode === 110) {
        const attacker = address(1);
        this.battle = { attacker, defender: bytes[6] ? address(5) : undefined };
        this.attacked.add(slot(attacker));
      }
      if (msg.opcode === 114) this.battle = undefined;
      // The GPS4 summon payload is nine bytes. Summon success is paired above.
      for (const event of parseNativeMessages([msg])) this.event(event, msg.opcode);
    }
    this.cursor = history.length;
  }

  readonly impermColumns = new Set<number>();
  private pendingSummons: Card[] = [];

  private taxForBatch(origins: ReadonlySet<number>) {
    if (this.drawLocked || !origins.size) return 0;
    let total = 0;
    for (const code of this.taxes) {
      if (code === C.maxx ||
          code === DRAW_HAND_TRAPS.fuwalos && (origins.has(DECK) || origins.has(EXTRA)) ||
          code === DRAW_HAND_TRAPS.purulia && origins.has(HAND) ||
          code === DRAW_HAND_TRAPS.nyalus && (origins.has(GY) || origins.has(32))) {
        total++;
      }
    }
    return total;
  }

  private reset(turn: number) {
    this.turn = turn;
    this.hint = this.solving = this.building = 0;
    this.chains = [];
    this.intent = this.attacker = this.battle = this.recentSummon = this.pendingSummon = undefined;
    this.pendingSummons = [];
    this.fusionTarget = undefined;
    this.fusionLock = this.nonFusionExtra = this.redEyesLock = this.lodeLock = this.summoned = this.normalSummoned = this.lodeDeclaration = false;
    this.attacked.clear();
    this.impermColumns.clear();
    this.taxes.length = 0;
    this.taxDraws = 0;
    this.damageScale = 1;
    this.noDirectAttack = this.drawLocked = false;
    this.summonOrigins.clear();
    this.used.clear();
    this.enemyUsed.clear();
    for (const [key, expires] of this.mirrorjadeCooldowns)
      if (expires < turn) this.mirrorjadeCooldowns.delete(key);
  }

  private moveMirrorjade(from: PublicTarget, to?: PublicTarget) {
    const before = slot(from);
    const cooldown = this.mirrorjadeCooldowns.get(before);
    this.mirrorjadeCooldowns.delete(before);
    if (cooldown !== undefined && to) this.mirrorjadeCooldowns.set(slot(to), cooldown);
    for (const chain of this.chains)
      if (chain.mirrorjadeSource && sameSlot(chain.mirrorjadeSource, from)) chain.mirrorjadeSource = to;
  }

  private link(index: number) {
    const chain = this.chains[index - 1];
    if (!chain) throw new Error(`DragunPilot: invalid native chain link ${index}`);
    return chain;
  }

  private event(event: ParsedNativeEvent, opcode: number) {
    switch (event.kind) {
      case 'new_turn': this.reset(this.turn + 1); break;
      case 'chaining': {
        if (event.chainIndex !== this.chains.length + 1 || !int(event.controller, 0, 1))
          throw new Error('DragunPilot: invalid native chain address');
        const chain: Chain = {
          card: event.code, owner: event.controller, location: event.location, sequence: event.sequence,
          description: event.desc, effect: Math.max(0, effectOf(event.code, event.desc)),
          key: String(event.chainIndex), index: event.chainIndex, targets: [],
        };
        if (chain.card === C.mirrorjade && chain.location === MZ && chain.effect === 0)
          chain.mirrorjadeSource = { controller: chain.owner, location: chain.location, sequence: chain.sequence ?? 0 };
        this.chains.push(chain);
        this.building = chain.index;
        (chain.owner === 0 ? this.used : this.enemyUsed).add(`${chain.card}:${chain.effect}:${chain.location}`);
        break;
      }
      case 'chain_solving':
        this.solving = this.link(event.chainIndex).index;
        this.building = 0;
        this.fusionTarget = undefined;
        break;
      case 'chain_solved': {
        const chain = this.link(event.chainIndex || this.solving);
        if (!chain.disabled) {
          if (chain.card === C.droll) this.drawLocked = true;
          if (chain.owner === 1 && isDrawTax(chain.card)) this.taxes.push(chain.card);
          if (chain.owner === 0 && chain.card === C.prosperity) this.damageScale *= 0.5;
          if (chain.owner === 0 && chain.card === C.darkRuler) this.damageScale = 0;
          if (chain.owner === 0 && chain.card === C.sp && chain.effect === 0) this.noDirectAttack = true;
        }
        if (chain.owner === 0) {
          this.fusionLock ||= fusionRestriction(chain.card) && chain.card !== C.lubellion && !chain.activationNegated ||
            (chain.card === C.lubellion || chain.card === C.opening && chain.location !== GY) && !chain.disabled && !chain.activationNegated;
          this.redEyesLock ||= chain.card === C.redEyesFusion && !chain.activationNegated;
          this.lodeLock ||= chain.card === C.lode && (this.lodeDeclaration || chain.effect === 1) && !chain.disabled;
          if (chain.card === C.lode) this.lodeDeclaration = false;
        }
        if (chain.mirrorjadeSource && !chain.disabled)
          this.mirrorjadeCooldowns.set(slot(chain.mirrorjadeSource), this.turn + 1);
        chain.mirrorjadeSource = undefined;
        chain.resolved = true;
        this.solving = 0;
        this.fusionTarget = undefined;
        break;
      }
      case 'chain_negated': {
        const chain = this.link(event.chainIndex);
        chain.disabled = true;
        chain.activationNegated = opcode === 75;
        break;
      }
      case 'chain_end':
        this.chains = [];
        this.solving = this.building = 0;
        this.fusionTarget = undefined;
        if (this.intent?.kind === 'activate') this.intent = undefined;
        break;
      case 'move': {
        const source = this.chains[this.solving - 1];
        if (source && event.newLocation === BANISHED)
          this.called.observeBanish(source.card, event.code, event.prevLocation, this.turn);
        break;
      }
    }
  }

  source(): Chain | undefined { return this.chains[(this.solving || this.building) - 1]; }
}

class Policy {
  private readonly cards: Card[];
  private readonly own: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly choices: Choice[];

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Memory,
    private readonly deck: DragunDeck) {
    this.cards = state.cards.map(printed);
    this.own = this.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === HAND);
    this.board = this.own.filter(c => c.location === MZ);
    this.backrow = this.own.filter(c => c.location === SZ);
    this.grave = this.own.filter(c => c.location === GY);
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.foeBackrow = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.library = this.remaining(DECK, deck.main);
    this.extra = this.remaining(EXTRA, deck.extra);
    this.choices = p.choices ?? [];
  }

  private remaining(location: number, listed: readonly number[]) {
    const visible = this.own.filter(c => c.location === location);
    if (visible.length) return visible;
    const spent = this.own.filter(c => c.location !== DECK && c.location !== EXTRA).map(c => c.code);
    return listed.filter(code => {
      const index = spent.indexOf(code);
      if (index < 0) return true;
      spent.splice(index, 1);
      return false;
    }).map((code, sequence) => printed({ code, controller: 0, location, sequence }));
  }

  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get main() { return this.state.phase === MP1 || this.state.phase === MP2; }
  private get battlePhase() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get activeChains() {
    return this.m.chains.filter(c => !c.resolved).map(c => {
      const instance = this.cards.find(x => x.code === c.card && x.controller === c.owner &&
        x.location === c.location && x.sequence === c.sequence);
      return { ...c, disabled: c.disabled || this.m.called.active(c.card, this.state.turn) ||
        !!(instance && disabled(instance) && c.location === MZ) };
    });
  }
  private get enemyLink() {
    const last = this.activeChains.at(-1);
    return last?.owner === 1 && !last.disabled ? last : undefined;
  }
  private get context() {
    return {
      cards: this.cards, chains: this.activeChains, enemyUsed: this.m.enemyUsed,
      turnPlayer: this.state.turnPlayer, phase: this.state.phase, lp: this.state.lp,
      plannedSpecialSummons: this.ownTurn && !this.m.redEyesLock,
    };
  }
  private get dragun() { return this.board.find(c => c.code === C.dragun && !disabled(c)); }
  private get foesOnField() { return [...this.foes, ...this.foeBackrow]; }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private access(code: number) { return this.held(code) || this.backrow.some(c => c.code === code); }
  private inDeck(code: number) { return this.library.some(c => c.code === code); }
  private inExtra(code: number) { return this.extra.some(c => c.code === code); }
  private live(code: number) { return this.own.some(c => c.code === code && field(c) && face(c) && !disabled(c)); }
  private used(code: number, effect?: number) {
    const prefix = effect === undefined ? `${code}:` : `${code}:${effect}:`;
    return [...this.m.used].some(key => key.startsWith(prefix));
  }
  private detail(c: Card) {
    return printed(publicSelectionDetails(c, this.cards));
  }
  private magician(c: Card) {
    return c.code === C.darkMagician || c.alias === C.darkMagician ||
      MAGICIANS.has(c.code) && (c.location === MZ || c.location === GY && c.code !== C.blackMagician);
  }
  private girl(c: Card) {
    return c.code === C.girl || c.alias === C.girl || c.code === C.apprentice && c.location === MZ;
  }
  private canSpend(c: Card, number = 1, createsBoss = false) {
    const available = this.hand.length - Number(c.location === HAND);
    return available >= number && (createsBoss || !this.dragun ||
      !this.ownTurn || available > number);
  }
  private legalTarget(c: Card, actor = 0) {
    if (c.targetable === false) return false;
    const hostileAzamina = this.cards.find(x => x.controller !== actor && x.code === C.azamina &&
      x.location === MZ && face(x) && !disabled(x));
    if (hostileAzamina && (sameSlot(c, hostileAzamina) ||
      c.controller === actor && (field(c) || c.location === GY || c.location === BANISHED))) return false;
    if (c.controller !== actor && c.location === SZ && this.cards.some(x =>
      x.controller === c.controller && x.code === C.darkMagicianDragon && x.location === MZ && face(x) && !disabled(x))) return false;
    return !face(c) || disabled(c) || !UNTARGETABLE.has(c.code) && publicMonsterTargetable(c, this.context);
  }

  private protectedMagician(c: Card) {
    return c.location === MZ && this.magician(c) && face(c) && this.foeBackrow.some(x =>
      x.code === C.eternalSoul && face(x) && !disabled(x));
  }
  private removal(c: Card, mode: RemovalMode, targeted = false) {
    if (c.controller !== 1 || !field(c) || targeted && !this.legalTarget(c) || this.protectedMagician(c)) return BLOCK;
    if (mode === 'destroy' && (c.destructible === false ||
      face(c) && !disabled(c) && EFFECT_INDESTRUCTIBLE.has(c.code) ||
      c.location === SZ && this.foes.some(x => x.code === C.darkMagicianDragon && face(x) && !disabled(x)))) return BLOCK;
    const value = publicFieldRemovalValue(c, this.m.enemyUsed, { ...this.context, mode, targeted });
    return value > 0 ? value + (boss(c) && !disabled(c) ? 18 : 0) : BLOCK;
  }
  private drillValue(c: Card) {
    return face(c) && !disabled(c) && (!hasType(c, MONSTER) || hasType(c, EFFECT | TRAP)) ?
      this.removal(c, 'banish', true) : BLOCK;
  }
  private burnValue(c: Card) {
    if (c.location !== MZ || reflects(c) || this.removal(c, 'destroy') <= 0) return BLOCK;
    const original = Math.max(0, c.baseAttack ?? PRINTED[c.code]?.[2] ?? c.attack ?? 0);
    const lethal = original * this.m.damageScale >= this.state.lp[1] ? 1000 : 0;
    return lethal + original / 25 + attack(c) / 100 + this.removal(c, 'destroy') / 8;
  }
  private threat(enemy: PublicEffect) {
    if (enemy.disabled || LOW_IMPACT.has(enemy.card) || publicFieldEffectAlreadyNegated(enemy, this.cards)) return 0;
    if (enemy.card === C.maxx || enemy.card === C.fuwalos || enemy.card === C.purulia || enemy.card === C.meowls)
      return this.ownTurn && !this.m.redEyesLock && this.state.phase <= MP1 &&
        (this.hand.some(c => !GENERIC_HANDTRAPS.has(c.code)) || this.board.length > 1) ? 92 : 20;
    const targetsBoss = enemy.targets?.some(t => this.board.some(c => boss(c) && sameSlot(t, c)) ||
      this.backrow.some(c => ENGINE_BACKROW.has(c.code) && sameSlot(t, c)));
    if (targetsBoss || publicEffectClearsBoard(enemy) || publicEffectClearsBackrow(enemy) && this.backrow.length > 0)
      return 120;
    if (THREATS.has(enemy.card)) {
      if (enemy.card === C.nibiru && !this.board.length || enemy.card === C.duster && !this.backrow.length) return 20;
      return 105;
    }
    const value = assessPublicEffect(enemy, this.context).priority;
    return this.ownTurn && value >= 70 && this.activeChains.some(c => c.owner === 0 &&
      (FUSION_SOURCES.has(c.card) || c.card === C.hallowed || c.card === C.gaze)) ? value + 16 : value;
  }
  private negate(c: Card, activation: boolean, threshold = 82) {
    const enemy = this.enemyLink;
    if (!enemy || publicProtocolProtection(enemy, this.context) ||
        activation && publicActivationNegationProtected(enemy, this.context)) return BLOCK;
    const threat = this.threat(enemy);
    if (threat < threshold) return BLOCK;
    if (c.code === C.dragun) return this.hand.length > 0 ? 205 + threat / 4 : BLOCK;
    return 222 + threat / 4;
  }
  private removalWindow(pool: readonly Card[], mode: RemovalMode, targeted = false) {
    const best = rank(pool, c => this.removal(c, mode, targeted))[0];
    if (!best || best.score <= 0) return BLOCK;
    if (this.ownTurn && this.main && this.state.turn > 1) {
      const obstructsBattle = best.item.location === MZ && this.board.some(c =>
        attack(c) > 0 && !this.safeTarget(c, best.item));
      if (obstructsBattle || best.score >= 85 || this.foesOnField.length > 1) return 205 + best.score / 5;
    }
    const window = publicRemovalWindowValue(best.item, this.m.enemyUsed, { ...this.context, mode, targeted });
    if (window >= 85 || this.enemyLink && best.score >= 85 && this.threat(this.enemyLink) >= 92 ||
      !this.ownTurn && (this.battlePhase || this.state.phase === END)) return 177 + best.score / 5;
    return BLOCK;
  }
  private get soulPair() { return this.live(C.darkMagicianDragon); }
  private eternalSafe() {
    const enemy = this.enemyLink;
    const soul = this.backrow.find(c => c.code === C.eternalSoul);
    const threatened = enemy && (publicEffectClearsBackrow(enemy) || publicEffectClearsBoard(enemy) ||
      !!soul && enemy.targets?.some(t => sameSlot(t, soul)));
    return !threatened && (this.soulPair || !this.board.some(c => c.code !== C.dragun && boss(c)) ||
      this.live(C.circle) || this.ownTurn && this.hasFusionBridge());
  }
  private hasFusionBridge() {
    return this.access(C.gaze) || this.access(C.eye) || this.access(C.brandedFusion) || this.access(C.primiteFusion) ||
      this.held(C.timaeus) || this.live(C.timaeus) || this.held(C.magicalized) || this.held(C.fusionSubstitute);
  }
  private magicianFusionLine() {
    const fieldMagician = this.board.some(c => this.magician(c));
    const buriedMagician = this.grave.some(c => this.magician(c));
    const soulsAccess = !this.used(C.souls, 1) && (this.held(C.souls) ||
      this.held(C.illusion) && this.inDeck(C.souls));
    const liveSouls = soulsAccess && (buriedMagician || this.inDeck(C.darkMagician));
    if (this.access(C.gaze)) return fieldMagician || buriedMagician || liveSouls;
    if (this.access(C.eye)) return fieldMagician || liveSouls || this.live(C.eternalSoul) && buriedMagician;
    if (this.held(C.timaeus) || this.live(C.timaeus))
      return fieldMagician || this.held(C.darkMagician) || liveSouls;
    return false;
  }
  private primiteNormals(fromDeck = false) {
    return (fromDeck ? this.library : [...this.library, ...this.hand, ...this.grave]).filter(normal);
  }
  private primiteFusionValue() {
    const normals = this.own.filter(x => normal(x) && (x.location === MZ || x.location === GY ||
      x.location === BANISHED && face(x)));
    const recoverMagician = normals.some(x => x.location === BANISHED && this.magician(x)) ? 35 : 0;
    if (normals.length >= 3 && this.inExtra(C.dragonKing)) return 315 + recoverMagician;
    if (normals.length >= 2 && this.inExtra(C.firstDragons)) return 272 + recoverMagician;
    return 0;
  }

  private normalPriority(c: Card) {
    if (c.code === C.darkMagician && !this.board.some(x => this.magician(x))) return 320;
    if (c.code === C.redEyes && this.own.some(x => this.magician(x)) && this.access(C.primiteFusion)) return 285;
    return 100 + attack(c) / 30;
  }
  private lodeReady() {
    if (this.m.lodeLock || !this.primiteNormals().length) return false;
    if (this.inExtra(C.destruction) && this.inDeck(C.gaze) && !this.access(C.gaze) &&
      !this.used(C.destruction, 0) && this.board.some(c => c.race === SPELLCASTER &&
        c.attribute === DARK && (c.level ?? 0) >= 6 && !boss(c))) return false;
    if (this.access(C.hallowed) && !this.used(C.hallowed, 0) && this.inExtra(C.azamina) &&
      this.hallowedSpoils().length >= 2) return false;
    if (this.dragun && this.foes.some(c => this.burnValue(c) > 0)) return false;
    return !this.board.some(c => !disabled(c) && (boss(c) && !this.used(c.code) ||
      c.code === C.bat && !this.used(C.bat) ||
      c.code === C.destruction && !this.used(C.destruction, 0) ||
      c.code === C.timaeus && !this.used(C.timaeus, 1)));
  }
  private fusionSpellOpen(code: number) {
    if (this.m.redEyesLock) return false;
    if (code === C.redEyesFusion)
      return !this.m.summoned && !this.board.length && !this.dragun;
    if (code === C.brandedFusion || code === C.keeper)
      return !this.m.nonFusionExtra;
    return true;
  }
  private eternalScore() {
    const canRevive = [...this.grave, ...this.hand].some(c => this.magician(c));
    if (!this.eternalSafe()) return BLOCK;
    if (canRevive) return this.ownTurn || this.live(C.circle) || this.battlePhase || this.state.phase === END ? 191 : BLOCK;
    return this.ownTurn && this.main && this.board.some(c => this.magician(c)) &&
      (this.soulPair || this.foesOnField.length === 0) ? 120 : BLOCK;
  }
  private r8Count() {
    return this.board.filter(c => c.level === 8 && face(c) && !boss(c)).length;
  }
  private r8InExtra() {
    return this.extra.some(c => c.level === 8 && hasType(c, XYZ));
  }
  private hasActiveSarcophagus() { return this.live(C.sarcophagus); }

  private drawTaxAdjusted(score: number, origin: number, summon?: Card) {
    const tax = this.m.taxFor(origin);
    if (score <= 0 || !tax || summon && this.extraLethal(summon)) return score;
    if (this.hasLethal()) return BLOCK;
    const defended = this.board.some(x => boss(x) && !disabled(x));
    const urgent = this.ownTurn && this.foes.some(x => this.removal(x, 'banish') >= 110);
    if (defended && !urgent || this.m.taxDraws >= 2 && score < 280) return BLOCK;
    return score - 65 * tax;
  }

  private summonOrigin(c: Card, desc: number) {
    const effect = effectOf(c.code, desc);
    if ([C.eye, C.gaze, C.brandedFusion, C.redEyesFusion, C.hallowed, C.instantFusion,
      C.albaz, C.lubellion, C.magicalized, C.fusionSubstitute, C.primiteFusion].some(code => code === c.code) &&
      c.location !== GY) return EXTRA;
    if (c.code === C.azamina || c.code === C.bat && effect === 1) return this.inExtra(C.wolf) ? EXTRA : DECK;
    if (c.code === C.opening && c.location !== GY || c.code === C.roar && c.location !== GY) return DECK;
    if (c.code === C.lode && c.location === SZ && face(c)) {
      return this.primiteNormals().sort((a, b) => this.normalPriority(b) - this.normalPriority(a) ||
        this.m.taxFor(a.location) - this.m.taxFor(b.location))[0]?.location ?? DECK;
    }
    if (c.code === C.sanctifire || c.code === C.zombieVampire) return GY;
    if (c.code === C.timaeus) return c.location === HAND ? HAND : EXTRA;
    if (c.code === C.souls && c.location === HAND) return this.dragun || !this.access(C.gaze) ? HAND : GY;
    if (c.code === C.eternalSoul) return this.grave.some(x => this.magician(x)) ? GY : HAND;
    return 0;
  }

  private activation(c: Card, desc: number) {
    const score = this.activationValue(c, desc);
    if (score <= 0) return score;
    const origin = this.summonOrigin(c, desc);
    return origin ? this.drawTaxAdjusted(score, origin) : score;
  }

  private activationValue(c: Card, desc: number): number {
    const { code, location } = c;
    const effect = effectOf(code, desc);
    const foeFace = this.foes.some(face);
    const foeCards = this.foesOnField.length;
    const enemy = this.enemyLink;
    if (disabled(c) || this.m.called.active(code, this.state.turn) ||
      this.m.lodeLock && location === MZ && (this.m.specialSlots.has(slot(c)) || hasType(c, FUSION | XYZ | LINK | SYNCHRO))) return BLOCK;
    const generic = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: foeFace, hasFoeAnyCard: foeCards > 0,
      foeGyLength: this.cards.filter(x => x.controller === 1 && x.location === GY).length,
    });
    if (generic === false) return BLOCK;

    const frame = { ...this.context, turn: this.state.turn, used: this.m.used };
    if (GENERIC_HANDTRAPS.has(code) || code === C.impulse || code === C.flash) {
      if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END) &&
          !(this.ownTurn && REACTIVE_HANDTRAPS.has(code))) return BLOCK;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => !!enemy && this.threat(enemy) >= 82, protectBoard: this.board.length > 0,
        preserveLightRoute: this.hasFusionBridge(), breakingBoard: this.ownTurn,
        priorityFieldTargets: BOSSES, minimumFieldThreat: 76, minimumAshThreat: 75,
      });
      const additional = additionalHandTrapScore(c, frame, {}, this.m.recentSummon);
      if (code === C.maxx)
        return !this.ownTurn && this.state.phase <= MP1 && (enemy && publicEffectSpecialSummons(enemy) || this.state.phase < MP1) ? 180 : BLOCK;
      if (code === C.belle) return enemy && this.threat(enemy) >= 78 ? 209 : BLOCK;
      if (code === C.flash) return this.foes.some(x => this.removal(x, 'banish', true) >= 86) &&
        (this.ownTurn || location === SZ || this.grave.some(x => hasType(x, TRAP))) ?
        this.removalWindow(this.foes, 'banish', true) : BLOCK;
      const score = standard ?? additional;
      if (score !== undefined) return score > 0 ? score + (code === C.ash || code === C.imperm || code === C.veiler ? 48 : 0) : BLOCK;
      return !this.ownTurn && this.state.phase <= MP1 && MULCHARMIES.has(code) ? 165 :
        code === C.droll && !this.ownTurn && this.state.phase !== END ? 170 : BLOCK;
    }

    switch (code) {
      case C.dragun:
        if (effect === 1 || effect < 0 && this.m.chains.length > 0) return this.negate(c, true);
        return rank(this.foes, x => this.burnValue(x))[0]?.score > 0 ? 325 : BLOCK;
      case C.mirrorjade:
        if (effect === 1 || location !== MZ) return 220;
        if (this.m.mirrorjadeCooldowns.get(slot(c)) === this.state.turn || !this.extra.some(x => ALBAZ_FUSIONS.has(x.code))) return BLOCK;
        return this.removalWindow(this.foes, 'banish');
      case C.brandedFusion: {
        if (!this.fusionSpellOpen(code)) return BLOCK;
        if (this.dragun && !this.canSpend(c) &&
          !this.board.some(x => !boss(x) && hasType(x, FUSION | XYZ | SYNCHRO | LINK))) return BLOCK;
        return !this.dragun && this.magicianFusionLine() ? 255 : 292;
      }
      case C.opening:
        if (location === GY) return this.board.some(x => hasType(x, FUSION) && !disabled(x)) ? 245 : BLOCK;
        return this.canSpend(c, 1, !this.dragun) && (this.inDeck(C.aluber) || this.inDeck(C.albaz)) ?
          (this.access(C.brandedFusion) ? 183 : 286) : BLOCK;
      case C.aluber:
        return location === GY ? foeFace && !!this.enemyLink ? 213 : BLOCK : 289;
      case C.albaz:
        return this.foes.some(face) && this.canSpend(c, 1, !this.dragun) ? 263 : BLOCK;
      case C.lubellion:
        return this.fusionSpellOpen(code) && this.canSpend(c, 1, !this.dragun) ? 304 : BLOCK;
      case C.albion:
        return location === GY || this.state.phase === END ? 238 : 303;
      case C.sanctifire:
        if (location === GY) return this.foes.length >= 2 && this.board.filter(boss).length <= 1 ? 193 : BLOCK;
        return !this.ownTurn && this.board.filter(x => x.sequence < 5).length < 5 &&
          this.foes.filter(x => x.sequence < 5).length < 5 &&
          (this.sanctifirePair(this.sanctifireCandidates())?.score ?? BLOCK) >= 110 ? 208 : BLOCK;
      case C.redEyesFusion:
        return this.fusionSpellOpen(code) && this.inExtra(C.dragun) ? 319 : BLOCK;
      case C.primiteFusion:
        return location === GY ? 159 : this.m.redEyesLock ? BLOCK : this.dragun ? 233 : 255;
      case C.lode:
        if (location === HAND || !face(c)) return 281;
        if (!this.lodeReady()) return BLOCK;
        return this.access(C.primiteFusion) || this.access(C.gaze) || this.access(C.eye) ||
          this.access(C.magicalized) || this.access(C.fusionSubstitute) ? 244 : 159;
      case C.beryl:
        return effect === 1 ? (this.inDeck(C.darkMagician) && (this.hasFusionBridge() || this.live(C.lode)) ||
          this.access(C.primiteFusion) && this.primiteNormals(true).length > 0 ? 195 : BLOCK) : 278;
      case C.drill:
        if (location === GY) return this.board.some(x => PRIMITE.has(x.code)) ? 193 : BLOCK;
        return this.removalWindow(this.foesOnField.filter(x => this.drillValue(x) > 0), 'banish', true);
      case C.roar:
        if (location === GY) return this.removalWindow(this.foes, 'banish');
        return !this.board.length && this.primiteNormals(true).length && this.state.lp[0] > 3000 &&
          (!this.live(C.lode) || !this.ownTurn) ? 220 : BLOCK;
      case C.wanted:
        return location === GY ? this.grave.some(x => x.code !== C.wanted && SIN_SPOILS.has(x.code)) ? 213 : BLOCK : 278;
      case C.diabellstar:
        return effect === 2 ? this.canSpend(c) || this.backrow.some(x => x.code === C.deception) ? 207 : BLOCK : 286;
      case C.diabellze:
        return location === HAND && !this.canSpend(c) && !this.backrow.some(x => x.code === C.deception) ? BLOCK : 242;
      case C.deception:
        if (effect === 1 || effect === 2 || location === GY) return 228;
        if (effect === 0 && ![...this.hand, ...this.board].some(x => hasType(x, MONSTER) &&
            (!boss(x) || !field(x)) && (x.location !== HAND || this.hand.length > 1 || !this.dragun))) return BLOCK;
        return this.access(C.hallowed) && face(c) && location === SZ ? 134 : 275;
      case C.hallowed:
        if (location === GY) return this.grave.some(x => AZAMINA.has(x.code)) ? 173 : BLOCK;
        return this.m.redEyesLock ? BLOCK : 290;
      case C.azamina: case C.bat:
        return 279;
      case C.wolf:
        return effect === 1 || location === GY ? 235 : this.negate(c, false, 85);
      case C.queen:
        return effect === 1 ? this.removalWindow(this.foesOnField, 'destroy', true) : 242;
      case C.slumber:
        if (location === GY) return 185;
        return this.removalWindow(this.foes.filter(x => face(x) && !hasType(x, LINK)), 'send', true);
      case C.whiteForestSpoils:
        return location === GY ? 205 : 247;
      case C.affection:
        return location === BANISHED ? 154 : 232;
      case C.curse:
        return !field(c) ? 211 : this.foesOnField.filter(x => face(x) && this.removal(x, 'destroy') > 0).length >= 2 ? 230 : BLOCK;
      case C.vengeance:
        if (location !== MZ) return 231;
        return this.state.lp[0] > 2000 && this.foesOnField.some(x =>
          this.removal(x, 'destroy', true) >= 85) ? this.removalWindow(this.foesOnField, 'destroy', true) : BLOCK;
      case C.diabelle:
        return location === HAND ? 227 : this.own.some(x => field(x) && !boss(x) &&
          (x.code === C.deception || this.retain(x) < 70)) ? this.removalWindow(this.foesOnField, 'destroy', true) : BLOCK;
      case C.illusion:
        return location === HAND ? 272 : this.negate(c, false, 78);
      case C.rod:
        return location === GY ? this.board.some(x => x.race === SPELLCASTER && !boss(x) &&
          !(this.magician(x) && this.live(C.eternalSoul))) ? 173 : BLOCK : 283;
      case C.souls:
        if (location === HAND) return 269;
        return [...this.hand, ...this.backrow].some(x => hasType(x, SPELL | TRAP) && this.retain(x) < 70) ? 192 : BLOCK;
      case C.servant:
        if (location === GY) return 273;
        return this.used(C.servant, 1) ? this.state.phase === END && !this.ownTurn ? 172 : BLOCK :
          this.servantDraw() || this.live(C.souls) || this.state.phase === END ? 274 : BLOCK;
      case C.eternalSoul:
        return this.eternalScore();
      case C.salvation:
        return effect === 1 ? 206 : this.access(C.eternalSoul) ? 118 : 252;
      case C.circle:
        return effect === 1 ? this.removalWindow(this.foesOnField, 'banish', true) > 0 ? 260 :
          this.foesOnField.some(x => this.removal(x, 'banish', true) > 0) ? 212 : BLOCK : 254;
      case C.timaeus:
        if (location === HAND) return this.canSpend(c, 1, !this.dragun) || this.board.some(x =>
          x.race === SPELLCASTER && !this.magician(x) && !boss(x)) ?
            this.access(C.brandedFusion) && this.magicianFusionLine() ? 266 : 248 : BLOCK;
        return this.dragun ? 197 : 302;
      case C.eye: case C.gaze:
        return this.dragun ? 179 : 310;
      case C.destruction: return effect <= 0 ? 298 : BLOCK;
      case C.unitedTimaeus:
        return effect === 0 ? 240 : this.removalWindow(this.foeBackrow, 'destroy', true);
      case C.royalMagician:
        if (location === HAND) return this.hand.some(x => hasType(x, SPELL)) ? 285 : BLOCK;
        return this.canSpend(c) && this.foeBackrow.length && this.hand.some(x => hasType(x, SPELL)) ?
          185 + Math.min(60, this.foeBackrow.length * 22) : BLOCK;
      case C.apprentice: case C.blackMagician:
        return 275;
      case C.goldSarc:
        return effect === 1 ? this.canSpend(c) && this.foes.some(x => this.legalTarget(x)) ? 213 : BLOCK :
          effect === 0 ? 279 : 250;
      case C.future:
        return this.ownTurn || this.state.phase === END || this.battlePhase && this.hand.length + 2 <
          this.foeHandSize() ? 222 : BLOCK;
      case C.curtain:
        return this.state.lp[0] > 2000 && (!this.dragun || !this.board.some(x => this.magician(x))) ? 275 : BLOCK;
      case C.bond:
        return this.board.some(x => this.magician(x)) && this.inDeck(C.girl) ? 228 : BLOCK;
      case C.sarcophagus: {
        if (effect === 1) return this.m.battle?.attacker.controller === 0 || this.foes.some(x =>
          reflects(x) || attack(x) >= Math.max(0, ...this.board.filter(b => HORUS.has(b.code)).map(attack))) ? 252 : 155;
        if (location === HAND || !face(c)) return 269;
        const fuel = this.library.some(x => HORUS.has(x.code) &&
          !this.own.some(y => y.code === x.code && (y.location === GY || y.location === MZ)));
        return fuel && this.canSpend(c) && this.r8InExtra() && this.r8Count() < 2 ? 240 : BLOCK;
      }
      case C.imsety:
        if (location === HAND) return !this.access(C.sarcophagus) && this.inDeck(C.sarcophagus) && this.canSpend(c) ? 278 : BLOCK;
        return this.removalWindow(this.foesOnField, 'send') > 0 ? 251 : foeCards ? 191 : BLOCK;
      case C.hapi: case C.qebehsenuef: case C.duamutef:
        return 216;
      case C.keeper:
        if (!this.fusionSpellOpen(code)) return BLOCK;
        return effect === 1 ? this.grave.some(x => this.magician(x) || x.code === C.albaz || x.code === C.redEyes) ? 238 : BLOCK :
          (this.inDeck(C.redEyesFusion) || this.inDeck(C.brandedFusion) || this.inDeck(C.primiteFusion) ||
           this.inDeck(C.fusionSubstitute) || this.inDeck(C.magicalized)) && this.canSpend(c, 1, !this.dragun) ? 263 : BLOCK;
      case C.summonerMonk:
        if (!this.canSpend(c) || !this.hand.some(x => hasType(x, SPELL))) return BLOCK;
        return !this.m.redEyesLock && this.library.some(x => x.code === C.keeper) ? 246 : BLOCK;
      case C.photonLord:
        return effect === 1 ? 130 : this.negate(c, false, 77);
      case C.hopeHarbinger:
        return effect === 0 || enemy ? this.negate(c, false, 77) : this.battlePhase && !this.ownTurn ? 220 : BLOCK;
      case C.zombieVampire:
        return this.dragun && this.grave.some(x => HORUS.has(x.code)) ? 169 : 228;
      case C.dragonKing:
        return this.foeBackrow.filter(x => this.removal(x, 'destroy') > 0).length > this.backrow.length ? 233 : BLOCK;
      case C.dingirsu:
        return foeCards ? 245 : 121;
      case C.tradeIn:
        return this.hand.some(x => x.level === 8 && (HORUS.has(x.code) || x.code === C.bigfoot ||
          x.code === C.blueEyes)) ? 238 : BLOCK;
      case C.magicalized: case C.fusionSubstitute:
        return this.m.redEyesLock ? BLOCK : location === GY ? 157 : this.dragun ? 191 : 278;
      case C.piercedDarkness:
        return location === HAND ? this.primiteNormals().length && (this.access(C.lode) || this.access(C.roar)) ? 280 : 174 : 232;
      case C.hopEar:
        return this.board.some(x => !boss(x) && face(x) && this.extra.some(y =>
          hasType(y, SYNCHRO) && y.level === (x.level ?? 0) + 2)) ? 189 : BLOCK;
      case C.bigfoot:
        return location === GY ? this.foesOnField.some(x => face(x) && this.removal(x, 'destroy', true) > 0) ? 210 : BLOCK :
          this.canSpend(c) && this.hand.every(x => this.retain(x) < 80) ? 127 : BLOCK;
      default: return this.supportActivation(c, desc);
    }
  }

  private servantDraw() {
    return new Set(this.cards.filter(c => c.location === GY || c.location === MZ && face(c))
      .map(c => this.magician(c) ? C.darkMagician : this.girl(c) ? C.girl : 0).filter(Boolean)).size;
  }
  private foeHandSize() {
    return this.state.counts?.[1]?.[String(HAND)] ??
      this.cards.filter(c => c.controller === 1 && c.location === HAND).length;
  }
  private calledRevivalTarget(): (PublicTarget & { code: number }) | undefined {
    const active = this.activeChains;
    let topEnemy = -1;
    for (let i = active.length - 1; i >= 0; i--) {
      if (active[i].owner === 1 && !active[i].disabled) { topEnemy = i; break; }
    }
    if (topEnemy < 0) return undefined;
    return calledRevivalTargetInstance(
      { code: C.calledBy, controller: 0, location: SZ },
      { cards: this.cards.map(x => printed(x)), chains: active.slice(0, topEnemy + 1) },
    );
  }
  private supportActivation(c: Card, desc: number): number {
    const { code, location } = c;
    const effect = effectOf(code, desc);
    const enemy = this.enemyLink;
    const from = enemy && this.cards.find(x => x.code === enemy.card && x.controller === 1 &&
      x.location === enemy.location && x.sequence === enemy.sequence);
    switch (code) {
      case C.calledBy:
        return this.calledRevivalTarget() || enemy && this.threat(enemy) >= 80 &&
          this.cards.some(x => x.controller === 1 && x.location === GY && x.code === enemy.card) ? 265 : BLOCK;
      case C.crossout:
        return enemy && this.threat(enemy) >= 82 && this.inDeck(enemy.card) ? 262 : BLOCK;
      case C.droplet:
        return this.foes.some(x => publicNegationTargetValue(x, this.context) >= (this.ownTurn ? 85 : 95)) &&
          (this.canSpend(c) || this.backrow.some(x => !boss(x) && x.code !== C.eternalSoul && x.code !== C.lode)) ? 255 : BLOCK;
      case C.eclipse:
        return this.foes.filter(x => face(x) && !hasType(x, LINK)).length >
          this.board.filter(x => face(x) && !hasType(x, LINK)).length ? 254 : BLOCK;
      case C.duster:
        return this.foeBackrow.length ? 328 : BLOCK;
      case C.cosmic:
        return this.state.lp[0] > 1000 ? this.removalWindow(this.foeBackrow, 'banish', true) : BLOCK;
      case C.raigeki:
        return this.foes.some(x => this.removal(x, 'destroy') > 0) ? 330 : BLOCK;
      case C.lightningStorm:
        return Math.max(this.wipeValue(this.foes.filter(x => !!((x.position ?? ATTACK) & ATTACK)), 'destroy'),
          this.wipeValue(this.foeBackrow, 'destroy')) > 0 ? 332 : BLOCK;
      case C.darkRuler:
        return this.foes.filter(x => publicNegationTargetValue(x, this.context) >= 75).length >= 1 ? 330 : BLOCK;
      case C.prosperity:
        return this.state.phase === MP1 && (!this.hasFusionBridge() || !this.hand.some(x =>
          x.code === C.rod || x.code === C.aluber || x.code === C.beryl)) ? 310 : 182;
      case C.thrust:
        return !this.hasFusionBridge() || this.foes.length > 0 ? 264 : 182;
      case C.talents:
        return 264;
      case C.evenly:
        return this.foesOnField.length - this.board.length - this.backrow.length >= 2 ? 300 : BLOCK;
      case C.instantFusion:
        return this.state.lp[0] > 1500 && this.inExtra(C.millennium) ? 252 : BLOCK;
      case C.gandora:
        if (location === HAND) return 232;
        return this.state.lp[0] > 2000 &&
          this.wipeValue(this.foesOnField, 'destroy') > 75 + this.board.filter(x => boss(x) && x.code !== C.dragun).length * 100 ?
          320 : BLOCK;
      case C.sp:
        if (effect === 1) {
          const threatened = enemy && this.threat(enemy) >= 90 &&
            (enemy.targets?.some(t => this.board.some(x => boss(x) && sameSlot(t, x))) ||
              publicEffectClearsBoard(enemy));
          return threatened && this.foesOnField.some(x => this.legalTarget(x)) ? 235 : BLOCK;
        }
        return (!this.ownTurn || !this.hasLethal()) && (this.foesOnField.some(x => this.removal(x, 'banish', true) > 0) ||
          this.cards.some(x => x.controller === 1 && x.location === GY && this.legalTarget(x))) ? 219 : BLOCK;
      case C.ip:
        return !this.ownTurn && !this.m.fusionLock && this.board.some(x => x.code !== code && !boss(x)) &&
          this.inExtra(C.sp) && this.foesOnField.length &&
          (this.board.some(x => x.code !== code && !boss(x) && x.location === MZ && hasType(x, EFFECT)) ||
           this.foes.some(x => x.code === C.dragun)) ? 196 : BLOCK;
      case C.baronne:
        if (effect === 1) return this.negate(c, true, 76);
        if (effect === 2) return this.grave.some(x => x.code === C.dragun || x.code === C.albaz) ? 194 : BLOCK;
        return this.removalWindow(this.foesOnField, 'destroy', true);
      case C.millennium:
        return enemy && from && this.threat(enemy) >= 77 ? 248 : BLOCK;
      case C.magicians:
        return 235;
      case C.masterOfChaos:
        return effect === 1 ? this.wipeValue(this.foes, 'banish') >= 165 ? 268 : BLOCK : 232;
      case C.worldGears:
        return effect === 0 && this.wipeValue(this.foesOnField, 'destroy') >
          100 + this.board.filter(x => x.code !== code && boss(x)).length * 110 + this.backrow.length * 38 ? 274 : BLOCK;
      case C.cosmicSynchro:
        return effect === 1 ? 210 : this.foeBackrow.some(x => this.removal(x, 'destroy', true) > 0) ? 271 : BLOCK;
      case C.punisher:
        return effect === 1 ? 260 : this.state.lp[0] > 1700 && this.board.some(x => !boss(x) && x.code !== code) ?
          this.removalWindow(this.foesOnField, 'banish', true) : BLOCK;
      case C.silvera:
        return this.foes.some(x => face(x) && !hasType(x, LINK)) ? 269 : BLOCK;
      case C.snakeEyesDragon:
        return this.removalWindow(this.foesOnField.filter(x => x.location === MZ && face(x)), 'send', true);
      case C.wp:
        if (effect === 0) return this.negate(c, false, 77);
        return !this.ownTurn && this.inExtra(C.sp) && this.foes.some(x => x.link && x.link <= 2) ? 210 : BLOCK;
      case C.crozo:
        return !this.ownTurn && this.m.battle?.attacker.controller === 1 ? 210 : BLOCK;
      case C.crimson:
        return effect === 1 ? 232 : 167;
      case C.charmer:
        return this.board.length <= 3 && this.grave.filter(x => hasType(x, MONSTER)).length >= 2 ? 205 : BLOCK;
      case C.cybersage:
        return effect === 1 ? 215 : this.inDeck(C.illusion) && (this.canSpend(c) ||
          this.backrow.some(x => hasType(x, SPELL) && this.retain(x) <= 35)) ? 230 : BLOCK;
      case C.necromancer:
        return effect === 0 ? 203 : this.hand.some(x => x.code === C.rod) && this.canSpend(c) ? 225 : BLOCK;
      case C.kuriboh:
        return location === GY ? this.board.some(x => x.level === 1 && !boss(x)) ? 151 : BLOCK :
          !this.ownTurn && this.battlePhase ? 215 : BLOCK;
      case C.underworld:
        return effect === 0 ? this.foes.some(x => face(x) && !disabled(x)) ? 274 : BLOCK :
          this.negate(c, true, 76);
      case C.soldier: case C.dharc: case C.whiteForestTuner: case C.coralDragon: case C.chimera:
        return location === GY || location === BANISHED ? 210 :
          code === C.soldier ? 252 : code === C.coralDragon ? this.removalWindow(this.foesOnField, 'destroy', true) : 204;
      case C.accesscode:
        return effect === 0 ? 300 : this.foesOnField.some(x => this.removal(x, 'destroy') > 0) ? 295 : BLOCK;
      case C.typhon:
        return this.removalWindow(this.foes, 'return');
      case C.garunix:
        return effect === 0 ? this.wipeValue(this.foes, 'destroy') > this.board.filter(x => x.code !== code && boss(x)).length * 110 ?
          269 : BLOCK : effect === 1 ? this.removalWindow(this.foeBackrow, 'destroy', true) : 196;
      case C.disPater:
        return effect === 0 ? 215 : this.negate(c, false, 82);
      case C.mirrorForce: case C.magicCylinder:
        return !this.ownTurn && this.battlePhase && this.foes.some(x => attack(x) >= 1500) ? 215 : BLOCK;
      default: {
        const utility = boardSpellScore(c, { ...this.context, used: this.m.used, turn: this.state.turn }, {
          drawLocked: false, drawProhibited: false, ownValue: x => boss(x as Card) ? 100 : 25,
        });
        if (utility !== undefined) return utility > 0 ? utility : BLOCK;
        return BLOCK;
      }
    }
  }

  private wipeValue(pool: readonly Card[], mode: RemovalMode) {
    return pool.reduce((sum, c) => sum + Math.max(0, this.removal(c, mode)), 0);
  }
  private normalSummon(c: Card) {
    if (this.m.redEyesLock) return BLOCK;
    const guard = guardNormalSummon(c.code, c.level ?? 0);
    if (guard !== undefined) return guard;
    switch (c.code) {
      case C.aluber: return this.access(C.brandedFusion) ? 183 : 282;
      case C.rod: return 262;
      case C.beryl: return this.live(C.lode) ? 253 : 276;
      case C.albaz: return this.foes.some(face) && this.canSpend(c, 1, !this.dragun) ? 262 : BLOCK;
      case C.keeper: return this.fusionSpellOpen(c.code) && this.canSpend(c, 1, !this.dragun) ? 254 : BLOCK;
      case C.summonerMonk: return this.canSpend(c, 2) && this.inDeck(C.keeper) &&
        this.hand.some(x => hasType(x, SPELL)) && !this.held(C.keeper) ? 251 : BLOCK;
      default: return this.state.turn > 1 && !GENERIC_HANDTRAPS.has(c.code) && attack(c) >= 1000 &&
        this.safeBattle({ ...c, position: ATTACK }) ? 105 : BLOCK;
    }
  }

  private specialSummon(c: Card) {
    if (this.m.redEyesLock || this.m.fusionLock && c.location === EXTRA && !hasType(c, FUSION)) return BLOCK;
    const guard = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (guard !== undefined) return guard;
    if (c.location !== EXTRA) {
      if (c.code === C.diabellstar || c.code === C.apprentice) return this.canSpend(c) ||
        c.code === C.diabellstar && this.backrow.some(x => x.code === C.deception || x.code === C.wanted) ?
        (c.code === C.diabellstar ? 273 : 271) : BLOCK;
      if (HORUS.has(c.code)) {
        const canBuildRank = this.r8InExtra() && !this.m.fusionLock &&
          (this.r8Count() || this.grave.some(x => x.code !== c.code && HORUS.has(x.code)) || this.hand.length >= 2);
        return (canBuildRank ? 251 : 190) + (c.code === C.imsety ? 8 : c.code === C.hapi ? 4 : 0);
      }
      return 202;
    }
    const foeMonster = this.foes.length > 0;
    const interruptions = this.board.filter(x => boss(x) && !disabled(x)).length;
    switch (c.code) {
      case C.destruction: {
        const material = this.board.some(x => !boss(x) && x.race === SPELLCASTER && x.attribute === DARK && (x.level ?? 0) >= 6);
        if (!material || disabled(c) || this.m.lodeLock && !this.access(C.gaze)) return BLOCK;
        if (this.access(C.gaze) && this.board.some(x => this.magician(x))) return 233;
        return this.inDeck(C.gaze) || this.access(C.gaze) ? 302 : 235;
      }
      case C.atonement: return this.live(C.azamina) && foeMonster ? 279 : BLOCK;
      case C.photonLord: return this.r8Count() >= 2 && !this.live(C.photonLord) ? 268 : BLOCK;
      case C.hopeHarbinger: return this.r8Count() >= 2 && !this.live(C.hopeHarbinger) ?
        (this.live(C.photonLord) ? 274 : this.foeBackrow.length >= 2 ? 270 : 263) : BLOCK;
      case C.zombieVampire: return this.r8Count() >= 2 && this.board.length <= 4 && !this.live(c.code) &&
        (this.access(C.magicalized) || this.access(C.primiteFusion) || foeMonster ||
        this.grave.some(x => !this.magician(x) && HORUS.has(x.code))) ? 264 : BLOCK;
      case C.dingirsu: return this.r8Count() >= 2 && foeMonster && this.foesOnField.some(x => this.removal(x, 'send') > 0) ? 283 : BLOCK;
      case C.worldGears:
        return this.board.filter(x => !boss(x) && (x.level ?? 0) >= 5).length >= 3 &&
          this.wipeValue(this.foesOnField, 'destroy') > 180 + this.backrow.length * 38 ? 277 : BLOCK;
      case C.cosmicSynchro:
        return this.foeBackrow.length && this.board.filter(x => !boss(x)).length >= 2 ? 261 : BLOCK;
      case C.machine:
        return this.ownTurn && this.state.turn > 1 && this.foes.some(x => x.sequence >= 1 && x.sequence <= 3 &&
          publicNegationTargetValue(x, this.context) >= 95) && this.board.filter(x => !boss(x)).length >= 3 ? 208 : BLOCK;
      case C.garunix: return this.r8Count() >= 2 && this.wipeValue(this.foes, 'destroy') >
        110 * interruptions + 80 ? 281 : BLOCK;
      case C.typhon: return foeMonster && this.foes.some(x => this.removal(x, 'return') >= 86) && !interruptions ? 214 : BLOCK;
      case C.underworld: return foeMonster && this.foes.some(x => this.removal(x, 'banish') >= 85 || reflects(x)) &&
        this.board.filter(x => !boss(x)).length >= 3 ? 250 : BLOCK;
      case C.accesscode: {
        if (!this.ownTurn || this.state.turn <= 1 || this.hasLethal()) return BLOCK;
        const attack = accesscodePower([...this.board, ...this.foes], x => !boss(x) || disabled(x));
        return attack && (this.extraLethal({ ...c, attack }) ||
          this.foesOnField.some(x => this.removal(x, 'destroy', false) > 0)) ? 266 : BLOCK;
      }
      case C.sp: return this.board.filter(x => !boss(x)).length >= 2 &&
        (foeMonster || this.foeBackrow.length || !interruptions && this.battlePhase) ? 205 : BLOCK;
      case C.ip: return this.inExtra(C.sp) && this.board.filter(x => !boss(x)).length >= 3 && !this.live(C.ip) ? 162 : BLOCK;
      case C.artemis: case C.kuriboh:
        return this.state.turn > 1 && (this.hasFusionBridge() || this.inExtra(C.sp)) && this.board.some(x => !boss(x)) ? 118 : BLOCK;
      case C.baronne: case C.disPater: case C.silvera: case C.wp: case C.snakeEyesDragon:
        return !this.live(c.code) && this.board.filter(x => !boss(x)).length >= 2 ? 237 : BLOCK;
      case C.crozo: case C.crimson:
        return this.board.some(x => hasType(x, SYNCHRO) && x.level === 10 && !boss(x)) ||
          this.inExtra(C.baronne) && this.board.some(x => x.level === 6 && !boss(x)) ? 198 : BLOCK;
      default:
        return this.ownTurn && this.state.turn > 1 && (this.extraLethal(c) ||
          !interruptions && this.safeBattle({ ...c, position: ATTACK }) && attack(c) >= 2600) ? 214 : BLOCK;
    }
  }

  private setBackrow(c: Card) {
    if (this.dragun && this.hand.length <= 1) return BLOCK;
    if (c.code === C.eternalSoul) return this.grave.some(x => this.magician(x)) ||
      this.board.some(x => this.magician(x)) || this.held(C.darkMagician) || this.live(C.circle) ? 104 : BLOCK;
    if (c.code === C.drill) return this.board.some(x => normal(x) || PRIMITE.has(x.code)) ||
      this.hand.some(x => x.code !== C.drill && (normal(x) || PRIMITE.has(x.code))) ? 115 : BLOCK;
    return hasType(c, TRAP) || codes(C.calledBy, C.crossout, C.eclipse, C.droplet, C.slumber, C.opening).has(c.code) ? 105 : BLOCK;
  }

  private nightmarePainActive() {
    return this.foeBackrow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
  }
  private legalBattleTargets(foes = this.foes) {
    if (!this.nightmarePainActive()) return foes;
    const yubels = foes.filter(c => face(c) && YUBEL_MONSTERS.has(c.code));
    return yubels.length ? yubels : foes;
  }
  private safeTarget(attacker: Card, target: Card) {
    if (this.nightmarePainActive()) {
      const yubels = this.foes.filter(c => face(c) && YUBEL_MONSTERS.has(c.code));
      if (yubels.length && (!face(target) || !YUBEL_MONSTERS.has(target.code))) return false;
      if (face(target) && YUBEL_MONSTERS.has(target.code)) return false;
    }
    if (reflects(target) || !canSafelyAttackTarget(attacker, [target], c => c)) return false;
    const defense = !!((target.position ?? 0) & 12);
    const power = target.code ? defense ? target.defense ?? 0 : attack(target) : 1850;
    return attack(attacker) > power;
  }
  private safeBattle(c: Card, foes = this.foes) {
    const targets = this.legalBattleTargets(foes);
    const painLocked = this.nightmarePainActive() && foes.some(x => face(x) && YUBEL_MONSTERS.has(x.code));
    return attack(c) > 0 && (!painLocked && !this.m.noDirectAttack && (c.direct || foes.length === 0) || targets.some(x => this.safeTarget(c, x)));
  }
  private battleTarget(attacker: Card, target: Card) {
    if (!this.safeTarget(attacker, target)) return BLOCK;
    const damage = (target.position ?? ATTACK) & ATTACK ? attack(attacker) - attack(target) : 0;
    return (damage * this.m.damageScale >= this.state.lp[1] ? 1000 : 0) + publicBattleAttackValue(attacker, target, this.context);
  }
  private projectedDamage(group: readonly Card[], foes = this.foes): number {
    if (this.nightmarePainActive() && foes.some(x => face(x) && YUBEL_MONSTERS.has(x.code))) return 0;
    const memo = new Map<number, number>();
    const attacks = group.map(attack);
    const clearDamage = group.map(c => foes.map(target => {
      if (!target.code || !this.safeTarget(c, target) ||
          target.code === C.dragonKing && !disabled(target) ||
          target.code === C.firstDragons && !disabled(target) && !normal(c)) return -1;
      return (target.position ?? ATTACK) & ATTACK ? attack(c) - attack(target) : 0;
    }));
    // Field size bounds each bitmask to seven slots. Attacks may be ordered
    // freely, so a large attacker can clear a blocker for a smaller one.
    const visit = (remaining: number, defended: number): number => {
      if (!remaining) return 0;
      if (!defended) return this.m.noDirectAttack ? 0 : attacks.reduce((sum, atk, i) => sum + (remaining & (1 << i) ? atk : 0), 0);
      const key = (remaining << foes.length) | defended;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (const [i, attacker] of group.entries()) {
        const bit = 1 << i;
        if (!(remaining & bit)) continue;
        if (attacker.direct && !this.m.noDirectAttack) best = Math.max(best, attacks[i] + visit(remaining ^ bit, defended));
        for (const [j, damage] of clearDamage[i].entries()) {
          const target = 1 << j;
          if (defended & target && damage >= 0)
            best = Math.max(best, damage + visit(remaining ^ bit, defended ^ target));
        }
      }
      memo.set(key, best);
      return best;
    };
    return visit((1 << group.length) - 1, (1 << foes.length) - 1) * this.m.damageScale;
  }
  private get attackers() {
    return this.board.filter(x => ((x.position ?? ATTACK) & ATTACK) && !this.m.attacked.has(slot(x)) &&
      !(x.code === C.lubellion && this.used(C.lubellion, 0)));
  }
  private hasLethal() { return this.projectedDamage(this.attackers) >= this.state.lp[1]; }
  private extraLethal(c: Card) {
    // Even under the favorable assumption of an attack-position summon,
    // a Link/Fusion replaces its materials' attacks.
    if (this.hasLethal()) return false;
    return this.projectedDamage([{ ...c, position: ATTACK }]) >= this.state.lp[1];
  }

  private command() {
    const mandatory = this.choices.filter(x => x.card?.forced);
    if (this.p.forced && !mandatory.length) this.fail('forced chain has no forced candidates');
    const order = rank(mandatory.length ? mandatory : this.choices, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.battle:
          if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return BLOCK;
          if (this.hasLethal()) return 317;
          if (this.attackers.some(x => this.safeBattle(x))) return 136;
          return this.access(C.evenly) && this.foesOnField.length >= this.board.length + this.backrow.length + 2 ? 125 : BLOCK;
        case L.chain: case L.activate: {
          if (!c) this.fail('activation has no card');
          if (c.location === SZ && c.sequence < 5 && this.m.impermColumns.has(c.sequence)) return BLOCK;
          if (c.location === HAND && hasType(c, 6) && !hasType(c, 0x80000) && this.m.impermColumns.size > 0 &&
              ![0, 1, 2, 3, 4].some(seq => !this.m.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq)))
            return BLOCK;
          const score = this.activation(c, descOf(o));
          if (this.ownTurn && this.dragun && this.hand.length === 1 && c.location === HAND &&
              score < 300 && !hasType(c, MONSTER) &&
              c.code !== C.servant && c.code !== C.wanted && c.code !== C.sarcophagus) return BLOCK;
          return score;
        }
        case L.normal: return this.normalSummon(c ?? this.fail('normal summon has no card'));
        case L.special:
          if (!c) this.fail('special summon has no card');
          return this.drawTaxAdjusted(this.specialSummon(c), c.location, c);
        case L.attack:
          if (!c) this.fail('attack has no card');
          if (!this.safeBattle(c)) return BLOCK;
          if (!this.m.noDirectAttack && (c.direct || !this.foes.length))
            return 165 + attack(c) / 80 + (attack(c) * this.m.damageScale >= this.state.lp[1] ? 1000 : 0);
          return 160 + Math.max(...this.legalBattleTargets().map(x => this.battleTarget(c, x))) - attack(c) / 130;
        case L.repos:
          if (!c) this.fail('position change has no card');
          return this.ownTurn && this.state.turn > 1 && this.main && !((c.position ?? ATTACK) & ATTACK) &&
            attack(c) > 0 && this.safeBattle({ ...c, position: ATTACK }) ? 144 + attack(c) / 100 : BLOCK;
        case L.setSpell: return this.setBackrow(c ?? this.fail('spell set has no card'));
        case L.setMonster:
          if (!c) this.fail('monster set has no card');
          return !this.board.length && !this.hasFusionBridge() && c.code === C.marshmallon ? 62 : BLOCK;
        default: this.fail(`unrecognized native command ${o.label}`);
      }
    });
    let best = order[0];
    if (!best) this.fail('no native command choices');
    if (!mandatory.length && best.score < 0) {
      const attacks = order.filter(x => x.item.label === L.attack && x.item.card);
      if (attacks.length && this.battlePhase) {
        best = rank(attacks, x => -Math.min(...this.foes.map(foe => this.battleLoss(this.detail(x.item.card!), foe))))[0].item;
      } else {
        const nonShuffle = order.find(x => x.item.label !== L.shuffle);
        if (!nonShuffle) this.fail('no safe native command or legal pass');
        best = nonShuffle;
      }
    }
    const { item } = best;
    const c = item.card ? this.detail(item.card) : undefined;
    if (c && (item.label === L.activate || item.label === L.chain)) {
      this.m.intent = { kind: 'activate', card: c, desc: descOf(item) };
      this.m.attacker = undefined;
    } else if (c && (item.label === L.normal || item.label === L.special || item.label === L.setMonster)) {
      this.m.intent = { kind: 'summon', card: c, desc: 0 };
      this.m.attacker = undefined;
    } else if (c && item.label === L.attack) {
      this.m.attacker = c;
      this.m.intent = { kind: 'attack', card: c, desc: 0 };
    } else if (item.label !== L.pass) {
      this.m.intent = c && item.label === L.setSpell ? { kind: 'set', card: c, desc: 0 } : undefined;
      this.m.attacker = undefined;
    }
    return this.emit({ value: item.value }, item.label === L.battle && this.hasLethal() ? 'Battle phase · projected lethal' :
      c ? `${item.label} ${name(c.code)}` : item.label, c?.code);
  }

  private source(): Source {
    const chain = this.m.source();
    const intent = this.m.intent;
    const desc = this.p.description ?? chain?.description ?? intent?.desc ?? 0;
    const explicit = resolvePromptCardCode(this.p);
    const described = this.p.description && this.p.description >= 0x10000 ? this.p.description >>> 4 : 0;
    if (explicit || described)
      return { code: explicit || described, desc, hostile: chain?.card === (explicit || described) && chain.owner === 1 };
    if (chain && (this.m.solving || !intent || chain.owner === 0)) {
      return { code: chain.card, desc, hostile: chain.owner === 1 };
    }
    return { code: intent?.kind === 'attack' ? 0 : intent?.card.code ?? 0, desc };
  }

  private answerYes() {
    const p = this.p;
    const source = this.source();
    const code = source.code;
    const card = p.card ? this.detail({ ...p.card, code }) : this.own.find(c => c.code === code && field(c)) ??
      this.own.find(c => c.code === code) ?? (code ? printed({ code, controller: 0, location: MZ, sequence: 0 }) : undefined);
    const description = p.opcode === 12 && source.desc === 221 && code === C.sarcophagus &&
      card?.controller === 0 && card.location === SZ && face(card) && this.battlePhase ? code * 16 + 1 : source.desc;
    const effect = effectOf(code, description);
    let yes: boolean;
    if (p.opcode === 30 || p.description === 30) {
      const attacker = this.m.attacker ?? this.board.find(c => this.m.battle && sameSlot(c, this.m.battle.attacker));
      if (!attacker) this.fail('battle replay has no known attacker');
      yes = this.safeBattle(attacker);
      this.m.attacker = yes ? attacker : undefined;
      this.m.intent = yes ? { kind: 'attack', card: attacker, desc: 0 } : undefined;
    } else if (p.opcode === 13 && code === C.drill && effect === 0) {
      yes = this.foesOnField.some(c => this.drillValue(c) > 0) &&
        this.hand.some(c => c.code !== C.drill && (PRIMITE.has(c.code) || normal(c)));
    } else if (p.opcode === 13 && code === C.souls && effect === 2) {
      yes = this.grave.some(c => this.magician(c) || this.girl(c));
    } else if (p.opcode === 13 && code === C.royalMagician && effect === 2) {
      yes = this.inDeck(C.gaze) || this.inDeck(C.servant) || this.inDeck(C.eternalSoul);
    } else if (p.opcode === 13 && code === C.curtain && effect > 0) {
      yes = effect === 2 || this.inDeck(C.darkMagician) || this.inDeck(C.royalMagician);
    } else if (p.opcode === 13 && code === C.zombieVampire && effect === 1) {
      yes = this.board.length < 5;
    } else if (p.opcode === 13 && code === C.imsety && effect === 2) {
      yes = true;
    } else if (p.opcode === 13 && code === C.flash && effect === 2) {
      yes = this.hand.some(x => this.magician(x) || HORUS.has(x.code) && this.hasActiveSarcophagus());
    } else if (p.opcode === 13 && code === C.magicians && effect === 0) {
      yes = this.hand.length > 1 || !this.dragun || this.used(C.dragun, 1);
    } else if (p.opcode === 13 && code === C.crozo && effect === 1) {
      yes = this.m.battle?.attacker.controller === 1;
    } else if (p.opcode === 13 && code === C.roar && effect === 0) {
      yes = !this.board.length && this.primiteNormals(true).length > 0;
    } else if (p.opcode === 13 && this.m.solving && this.m.fusionTarget && FUSION_SOURCES.has(this.m.source()?.card ?? 0)) {
      // The fusion script offers an alternate material procedure. The route
      // uses the printed procedure to retain the selected Fusion's identity.
      yes = false;
    } else if (p.opcode === 13 && source.desc === 221 && card) {
      yes = this.activation(card, 0) > 0;
    } else if (card && PRINTED[code] && !source.hostile) {
      yes = this.activation(card, description) > 0;
    } else {
      this.fail(`unrecognized yes/no question ${source.desc} for ${name(code)}`);
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(c => c.value === value)) this.fail('missing native yes/no response');
    if (yes && p.opcode === 12 && card) this.m.intent = { kind: 'activate', card, desc: description };
    return this.emit({ value }, p.opcode === 30 || p.description === 30 ?
      (yes ? 'Continue attack replay' : 'Stop unsafe attack replay') :
      `${yes ? 'Accept' : 'Decline'} ${name(code)} effect ${effect}`, code || undefined);
  }

  private option() {
    const { code, desc } = this.source();
    const values = this.choices.map(o => {
      const description = o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : NaN);
      if (!int(description)) return this.fail('malformed native option description');
      return artworkDescription(description);
    });
    if (!values.length) this.fail('empty native options');
    const sources = values.map(value => value >>> 4);
    if (!this.m.solving && new Set(sources).size > 1 && sources.every(source => source && PRINTED[source])) {
      const best = rank(sources, source => this.triggerPriority(source))[0];
      return this.emit({ value: this.choices[best.index].value }, `Order simultaneous trigger · ${name(best.item)}`, best.item);
    }
    const score = (value: number) => {
      const effect = effectOf(code, value);
      switch (code) {
        case C.opening:
          if (value === 1152) return this.inDeck(C.aluber) && !this.access(C.brandedFusion) ? 300 : 220;
          if (value === 1190) return this.access(C.brandedFusion) ? 260 : 200;
          break;
        case C.albion:
          if (value === 1190) return this.ownTurn && this.state.phase !== END ? 230 : 190;
          if (value === 1153) return this.ownTurn && this.state.phase !== END ? 185 : 220;
          break;
        case C.souls:
          if (effect === 0) return this.grave.some(x => (this.magician(x) || this.girl(x)) &&
            !this.live(x.code)) ? 110 : 210;
          if (effect === 1) return this.grave.some(x => this.magician(x)) || this.inDeck(C.darkMagician) &&
            (!this.access(C.circle) || this.access(C.gaze) || this.access(C.eye)) ? 265 : 105;
          break;
        case C.eternalSoul:
          if (effect === 1 || effect === 2) return effect === 1 ? 250 : 100;
          break;
        case C.lightningStorm:
          if (effect === 0 || effect === 1) return effect === 0 ?
            this.wipeValue(this.foes.filter(x => !!((x.position ?? ATTACK) & ATTACK)), 'destroy') :
            this.wipeValue(this.foeBackrow, 'destroy');
          break;
        case C.talents:
          if (effect === 0 || effect === 1 || effect === 2) return effect === 0 ? 230 :
            effect === 1 ? (this.foes.length && (this.state.lp[1] <= 3500 || this.foes.some(x => x.level === 8)) ? 270 : 185) :
            this.hand.length >= 4 ? 235 : 180;
          break;
        case C.thrust:
          if (value === 1190) return this.ownTurn ? 240 : 180;
          if (value === 1153) return this.ownTurn ? 180 : 240;
          break;
        case C.whiteForestSpoils:
          if (effect === 0 || effect === 1 || effect === 2 || effect === 3)
            return effect === 1 || effect === 3 ? (this.hasFusionBridge() ? 235 : 200) : 215;
          break;
        case C.affection:
          if (value === 1190 || value === 1152 || value === 1153) return value === 1152 ? 240 : 200;
          break;
        case C.dingirsu:
          if (effect === 0 || effect === 1) return effect === 0 && this.foesOnField.length ? 250 : effect === 1 ? 180 : 100;
          break;
        case C.soldier:
          if (effect === 1 || effect === 2 || effect === 3)
            return effect === 3 && this.foesOnField.some(c => this.removal(c, 'banish') >= 85) ? 280 :
              effect === 1 ? 230 : effect === 2 ? 210 : 120;
          break;
        case C.hapi:
          if (effect === 2 || effect === 3) return effect === 2 ? 250 : 180;
          break;
        case C.prosperity:
          if (effect === 0 || effect === 1 || value === 3 || value === 6 || value === 3 + code * 16 || value === 6 + code * 16)
            return effect === 0 || value === 3 || value === 3 + code * 16 ?
              (this.state.turn > 1 || this.hasFusionBridge() ? 260 : 200) : 230;
          break;
        default: break;
      }
      return BLOCK;
    };
    const best = rank(values, score)[0];
    if (best.score === BLOCK && values.length !== 1)
      this.fail(`unrecognized options ${values.join(', ')} for ${name(code)} (${desc})`);
    if (best.score === BLOCK && !PRINTED[code]) this.fail('unrecognized source for sole option');
    return this.emit({ value: this.choices[best.index].value }, `Option ${best.item} for ${name(code)}`, code);
  }

  private retain(c: Card) {
    if (c.location === MZ && boss(c)) {
      if (disabled(c)) return 150;
      if (this.m.gazeTarget && sameSlot(c, this.m.gazeTarget) && this.m.gazeBanishTurn <= this.state.turn) return 210;
      return 300;
    }
    if (c.location === SZ && (c.code === C.lode || c.code === C.sarcophagus || c.code === C.eternalSoul)) return 180;
    if (c.location === SZ && c.code === C.deception) return 18;
    const duplicate = this.hand.some(x => x !== c && x.sequence !== c.sequence && x.code === c.code);
    if (duplicate) return 25;
    if (c.code === C.brandedFusion || c.code === C.redEyesFusion || c.code === C.hallowed || c.code === C.gaze ||
        c.code === C.eye || c.code === C.primiteFusion) return this.dragun ? 76 : 155;
    if (c.code === C.darkMagician || c.code === C.redEyes)
      return this.access(C.magicalized) || this.access(C.primiteFusion) || this.access(C.gaze) ? 9 : this.dragun ? 24 : 82;
    if (HORUS.has(c.code)) return this.hasActiveSarcophagus() && !this.grave.some(x => x.code === c.code) ? 7 :
      c.code === C.imsety && !this.access(C.sarcophagus) ? 120 : 37;
    if (c.code === C.servant || c.code === C.opening || c.code === C.curse || c.code === C.wanted) return 20;
    if (c.code === C.albaz) return this.access(C.brandedFusion) || this.live(C.sanctifire) ? 22 : 66;
    if (c.code === C.pesanta || c.code === C.normalDragon || c.code === C.girl || c.code === C.blueEyes) return 30;
    if (GENERIC_HANDTRAPS.has(c.code)) return this.ownTurn && this.state.turn > 1 ? 59 : 89;
    if (c.code === C.rod || c.code === C.aluber || c.code === C.beryl || c.code === C.illusion) return 87;
    return field(c) ? 42 + attack(c) / 120 : 53;
  }

  private search(c: Card, source: number, hint: number) {
    const code = c.code;
    const missing = (id: number) => !this.access(id) && !this.live(id);
    const handBodyForGaze = [...this.board, ...this.grave].some(x => this.magician(x) || this.girl(x));
    if (source === C.opening) return code === C.aluber ? 360 : code === C.albaz ? this.foes.length ? 290 : 130 : 0;
    if (source === C.aluber || source === C.albion) {
      if (code === C.brandedFusion) return missing(code) ? 350 : 150;
      if (code === C.opening) return this.inDeck(C.aluber) ? 251 : 170;
    }
    if (source === C.keeper) {
      if (code === C.redEyesFusion) return this.fusionSpellOpen(code) ? 350 : 95;
      if (code === C.magicalized) return this.grave.some(x => this.magician(x)) ? 325 : 255;
      if (code === C.primiteFusion) return this.own.some(x => normal(x) && (x.location === MZ || x.location === GY || x.location === BANISHED)) ? 335 : 247;
      if (code === C.brandedFusion) return 350;
    }
    if (source === C.lode || source === C.beryl || source === C.primiteFusion) {
      if (code === C.lode) return missing(code) ? 360 : 100;
      if (code === C.drill) return missing(code) ? (this.own.some(x => normal(x) || PRIMITE.has(x.code) && x.level && x.level >= 5) ?
        310 : 274) : 120;
      if (code === C.primiteFusion) return missing(code) && this.primiteFusionValue() &&
        (this.dragun || !this.access(C.magicalized) && !this.access(C.fusionSubstitute)) ? this.primiteFusionValue() : 228;
      if (code === C.beryl) {
        const needsDragon = (this.access(C.magicalized) || this.access(C.fusionSubstitute)) &&
          !this.held(C.keeper) && ![...this.board, ...this.grave].some(x => dragonEffect(x) || x.code === C.redEyes);
        return missing(code) && !this.m.normalSummoned && needsDragon ? 365 :
          missing(code) && !this.board.some(x => PRIMITE.has(x.code)) ? 290 : 220;
      }
      if (code === C.roar) return missing(code) && !this.board.length && this.primiteNormals(true).length ? 255 : 152;
    }
    if (source === C.royalMagician && hint === H.set) {
      if (code === C.salvation && this.inDeck(C.eternalSoul) && missing(C.eternalSoul)) return 395;
      if (code === C.circle && missing(code)) return this.held(C.souls) || this.grave.some(c => this.magician(c)) ? 382 : 317;
      if (code === C.eternalSoul && missing(code)) return 360;
      if (code === C.gaze && !this.dragun && this.inExtra(C.destruction) &&
        this.library.filter(x => x.code === C.gaze).length <= 1) return 105;
    }
    if (source === C.wanted) return code === C.diabellstar ? missing(code) ? 345 : 180 :
      code === C.diabellze ? 270 : code === C.vengeance ? 240 : 195;
    if ([C.diabellstar, C.diabellze, C.deception, C.bat, C.wolf, C.queen, C.curse].some(id => id === source)) {
      if (source === C.diabellze)
        return code === C.curse ? 365 : code === C.wanted && this.grave.some(x => SIN_SPOILS.has(x.code)) ? 288 :
          code === C.whiteForestSpoils ? 271 : 155;
      if (code === C.hallowed) return missing(code) ? 370 : 146;
      if (code === C.deception) return missing(code) && this.inDeck(C.hallowed) ? 350 : 210;
      if (code === C.wanted) return missing(code) && this.inDeck(C.diabellstar) ? 316 : 167;
      if (code === C.slumber) return this.access(C.hallowed) || this.access(C.deception) ? 292 : 215;
      if (code === C.affection) return this.inDeck(C.diabellze) || this.inDeck(C.vengeance) ? 285 : 146;
      if (code === C.curse) return 251;
    }
    if (source === C.summonerMonk) {
      if (code === C.keeper) return this.hasFusionBridge() ? 255 : 350;
      if (code === C.beryl) return 240;
    }
    if (code === C.sarcophagus && source === C.imsety) return 390;
    if (code === C.gaze || code === C.eye) return !this.dragun && missing(code) ? handBodyForGaze ||
      source === C.destruction || source === C.royalMagician ? 380 : 283 : 155;
    if (code === C.souls) return missing(code) && !this.used(code, 1) &&
      (this.library.some(x => x.level && x.level >= 6 && x.race === SPELLCASTER) || handBodyForGaze) ? 325 : 178;
    if (code === C.royalMagician) return missing(code) && this.hand.some(x => hasType(x, SPELL)) ? 310 : 230;
    if (code === C.blackMagician) return this.live(C.goldSarc) ? 321 : 225;
    if (code === C.apprentice) return this.inDeck(C.goldSarc) && !this.access(C.goldSarc) ? 285 : 212;
    if (code === C.servant) return missing(code) && (this.servantDraw() || this.live(C.souls)) ?
      this.used(C.servant, 1) ? 228 : 335 : 212;
    if (code === C.eternalSoul) return missing(code) && (handBodyForGaze || this.held(C.darkMagician)) ? 300 : 166;
    if (code === C.curtain) return missing(code) && this.state.lp[0] > 2000 &&
      (this.inDeck(C.darkMagician) || this.inDeck(C.royalMagician)) ? 315 : 211;
    if (code === C.salvation) return missing(C.eternalSoul) && this.inDeck(C.eternalSoul) ? 281 : 161;
    if (code === C.illusion) return missing(code) && (this.inDeck(C.souls) || this.inDeck(C.rod)) ? 292 : 176;
    if (code === C.rod) return missing(code) && !this.board.length ? 300 : 230;
    if (code === C.circle) return missing(code) && (handBodyForGaze || this.held(C.souls)) ? 283 : 212;
    if (code === C.darkMagician) return source === C.souls || source === C.eternalSoul ? 330 :
      (this.access(C.gaze) || this.access(C.eternalSoul) || this.access(C.brandedFusion)) ? 260 : 155;
    if (code === C.brandedFusion || code === C.redEyesFusion)
      return missing(code) && this.fusionSpellOpen(code) && !this.dragun ? 340 : 165;
    if (code === C.sarcophagus && missing(code)) return this.grave.some(x => HORUS.has(x.code)) ? 321 : 270;
    if (code === C.imsety && missing(C.sarcophagus)) return 279;
    if (hint === H.summon && c.location !== DECK) return this.revive(c);
    return 100 + this.retain(c) / 2 + (missing(code) ? 30 : 0);
  }

  private revive(c: Card) {
    if (c.controller === 1) return 105 + attack(c) / 20 + (this.enemyLink?.card === c.code ? 30 : 0);
    if (c.code === C.albaz && this.foes.some(face) && this.hand.length) return 335;
    if (c.code === C.dragun && !this.live(C.dragun)) return this.hand.length ? 330 : 262;
    if (c.code === C.wolf || c.code === C.baronne || c.code === C.mirrorjade) return 290;
    if (this.magician(c)) return this.access(C.gaze) || this.live(C.circle) ? 320 : 260;
    if (c.code === C.destruction || c.code === C.aluber) return 286;
    if (HORUS.has(c.code)) return 235 + (!this.hasActiveSarcophagus() ? 30 : 0);
    return 130 + attack(c) / 40;
  }

  private sanctifireCandidates() {
    return this.cards.filter(c => c.location === GY && hasType(c, MONSTER) &&
      (!hasType(c, FUSION | SYNCHRO | XYZ | LINK) || boss(c)));
  }
  private sanctifireKeep(c: Card) {
    if (c.controller === 1) return this.revive(c) / 2 + publicGraveRemovalValue(c, this.context);
    return this.revive(c) - 85;
  }
  private sanctifireGive(c: Card) {
    return 30 + attack(c) / 35 + (boss(c) ? 105 : 0) +
      (hasType(c, EFFECT) ? 28 : 0) + (c.controller === 0 ? this.retain(c) / 5 : 0);
  }
  private sanctifirePair(pool: readonly Card[]) {
    return rank(pool.flatMap((keep, index) => pool.flatMap((give, second) =>
      index === second || sameSlot(keep, give) ? [] : [{ index, second, score: this.sanctifireKeep(keep) - this.sanctifireGive(give) }]
    )), pair => pair.score)[0]?.item;
  }

  private hallowedSpoils() {
    return [...this.hand, ...this.board, ...this.backrow].filter(c => c.code !== C.hallowed &&
      (SIN_SPOILS.has(c.code) || (BigInt(c.setcode ?? 0) & 0xfffn) === 0x19en));
  }

  private hallowedCost(c: Card) {
    if (field(c) && boss(c)) return BLOCK;
    const recyclable = c.code === C.wanted && !this.used(C.wanted, 1) ||
      c.code === C.whiteForestSpoils && !this.used(C.whiteForestSpoils, 1) ||
      c.code === C.slumber && !this.used(C.slumber, 1);
    const unusedStarter = c.code === C.deception && !this.used(C.deception, 0) ||
      c.code === C.wanted && !this.used(C.wanted, 0);
    return 205 - this.retain(c) + (recyclable ? 55 : 0) - (unusedStarter ? 60 : 0) +
      (field(c) && c.code === C.deception && this.used(C.deception, 0) ? 105 : 0);
  }

  private fusionResult(c: Card, source: number) {
    if (c.controller !== 0 || c.location !== EXTRA) return BLOCK;
    const { code } = c;
    if (code === C.dragun) {
      if (source === C.brandedFusion || source === C.primiteFusion) return BLOCK;
      return this.dragun ? 175 : this.hand.length ? 395 : 362;
    }
    if (source === C.brandedFusion) {
      if (code === C.lubellion) {
        const fuel = this.hand.length - Number(this.held(C.brandedFusion));
        if (this.dragun && fuel > 0 && this.inExtra(C.mirrorjade)) return 420;
        const dm = this.inDeck(C.darkMagician) || this.held(C.darkMagician) ||
          this.own.some(x => this.magician(x) && x.location !== BANISHED);
        return fuel > 0 && this.inExtra(C.dragun) && !this.dragun && dm ? 387 : fuel > 0 ? 270 : 130;
      }
      if (code === C.albion) return this.dragun || this.inExtra(C.mirrorjade) ? 318 : 289;
      if (code === C.mirrorjade) return this.board.some(x => !boss(x) && hasType(x, FUSION | XYZ | SYNCHRO | LINK)) ?
        this.dragun ? 430 : 352 : BLOCK;
    }
    if (source === C.hallowed || source === C.azamina) {
      const spoils = this.hallowedSpoils();
      const scarce = source === C.hallowed && spoils.length === 2 &&
        spoils.some(x => this.hallowedCost(x) >= 190) &&
        !this.used(C.bat) && !this.access(C.deception) &&
        (this.inDeck(C.deception) || this.inDeck(C.wanted)) &&
        !this.foes.some(x => publicNegationTargetValue(x, this.context) >= 95);
      if (code === C.azamina) return this.live(C.azamina) ? 70 : 395;
      if (code === C.bat && scarce) return 425;
      if (code === C.wolf) return this.live(C.wolf) ? 165 : this.live(C.dragun) || source === C.azamina ? 372 : 315;
      if (code === C.bat) return this.access(C.hallowed) && this.inDeck(C.hallowed) && !this.used(C.bat) ? 378 :
        !this.used(C.bat) && !this.access(C.deception) ? 342 : 292;
      if (code === C.queen) return this.grave.some(x => x.race === 0x2000000) ? 345 : this.foes.length ? 325 : 294;
      if (code === C.atonement) return this.foes.length ? 360 : 322;
    }
    if (code === C.mirrorjade) {
      if (this.live(code)) return 95;
      return !this.dragun && this.magicianFusionLine() && (source === C.lubellion || source === C.albion) ? 415 : 343;
    }
    if (code === C.sanctifire) return this.live(code) ? 95 : this.grave.some(x => x.code === C.albaz) ? 325 : 286;
    if (code === C.destruction) return this.inDeck(C.gaze) || this.access(C.gaze) ? 337 : 290;
    if (code === C.darkMagicianDragon) return this.access(C.eternalSoul) ? 335 : 275;
    if (code === C.unitedTimaeus) return this.foeBackrow.length || this.state.turn > 1 ? 330 : 288;
    if (code === C.dragonKing) return this.backrow.length < 2 ? 330 : 289;
    if (code === C.firstDragons) return 299;
    if (code === C.albion || code === C.lubellion) return 240;
    if (code === C.millennium) return 262;
    return 145 + (boss(c) ? 64 : 0) + attack(c) / 100;
  }

  private materialScore(c: Card, source: number, selected: readonly Card[] = []) {
    const target = this.m.fusionTarget;
    if (target === C.underworld && c.controller === 1) return 270 + Math.max(0, this.removal(c, 'send'));
    if (c.controller === 1) return source === C.albaz || source === C.underworld || source === C.atonement ?
      250 + Math.max(0, this.removal(c, 'send')) : BLOCK;
    const guarded = guardBossCostScore(c, source, boss);
    if (guarded !== undefined) return guarded;
    if (c.code === C.sanctifire && (target || FUSION_SOURCES.has(source))) return BLOCK;
    if (target === C.dragun || source === C.redEyesFusion || source === C.brandedFusion && target === C.lubellion) {
      const needsMagician = !selected.some(x => this.magician(x));
      if (this.magician(c)) {
        if (!needsMagician) return BLOCK;
        return 420 + (normal(c) ? 55 : 0) + (c.location === MZ ? -28 : c.location === DECK ? 15 : 0);
      }
      if (source === C.brandedFusion) return c.code === C.albaz ? 330 : 35 - this.retain(c);
      if (c.code === C.redEyes) return 390 + (c.location === MZ ? -30 : 0);
      if (source === C.lubellion && c.code === C.lubellion && this.inExtra(C.mirrorjade)) return 335;
      if (c.code === C.albaz) return source === C.lubellion && this.inExtra(C.mirrorjade) ? 265 : 315;
      if (dragonEffect(c)) return 319 - this.retain(c) / 5 + (c.location !== MZ ? 22 : 0);
      return -100;
    }
    if (target === C.mirrorjade || target === C.sanctifire || target === C.albion || target === C.lubellion) {
      if (c.code === C.albaz) return 350;
      if (c.code === C.lubellion || c.code === C.albion) return 309;
    }
    if (target === C.dragonKing || target === C.firstDragons || source === C.primiteFusion) {
      if (normal(c)) return 310 + (source === C.primiteFusion && this.magician(c) && c.location === BANISHED ? 85 : 0) -
        (this.magician(c) && c.location !== BANISHED && !this.dragun && this.access(C.magicalized) ? 90 : 0) -
        (c.location === MZ ? attack(c) / 50 : 0);
    }
    if (source === C.destruction) return 180 - this.retain(c) - (this.magician(c) ? 60 : 0);
    if (HORUS.has(c.code) && c.location === MZ) return 249 - (c.code === C.imsety ? 20 : 0);
    if (c.code === C.rod || c.code === C.aluber || c.code === C.summonerMonk) return 180 - attack(c) / 130;
    return 150 - this.retain(c) + (c.location === GY || c.location === BANISHED ? 28 : 0) +
      (disabled(c) ? 15 : 0);
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]) {
    const id = source.code;
    const effect = effectOf(id, source.desc);
    if (source.hostile) {
      // The opponent controls the operation. Keep our highest-value cards
      // when the script asks us to submit removals, and reverse this for
      // effects such as Evenly Matched which ask for cards to remove.
      if (c.controller === 0) return hint === H.operate || hint === H.banish || hint === H.send ? 300 - this.retain(c) : this.retain(c);
      return this.removal(c, 'send');
    }
    if (id === C.dragun && c.controller === 1 && c.location === MZ) return this.burnValue(c);
    if (id === C.drill && field(c)) return this.drillValue(c);
    if (id === C.sanctifire && c.location === GY) {
      return this.sanctifireKeep(c) + this.sanctifireGive(c);
    }
    if (id === C.mirrorjade) {
      if (c.location === EXTRA) return c.code === C.albion ? 360 :
        c.code === C.sanctifire && this.grave.length >= 2 ? 300 : c.code === C.lubellion ? 280 : 120;
      return this.removal(c, 'banish');
    }
    if (id === C.hallowed && c.location === EXTRA) return this.fusionResult(c, id);
    if (id === C.ip && c.location === EXTRA) {
      if (c.code === C.sp) return 380;
      if (c.code === C.underworld) return this.board.filter(x => !boss(x) && hasType(x, EFFECT)).length >= 3 &&
        this.foes.some(x => hasType(x, EFFECT) && (this.removal(x, 'send') >= 86 || reflects(x))) ? 350 : 70;
      return this.specialSummon(c);
    }
    if (id === C.azamina && (c.location === EXTRA || c.location === DECK))
      return c.location === EXTRA ? this.fusionResult(c, id) : this.search(c, id, hint);
    if (c.location === EXTRA && (FUSION_SOURCES.has(id) || id === C.eye || id === C.gaze || id === C.instantFusion))
      return this.fusionResult(c, id);
    if (id === C.keeper && c.location === EXTRA) return c.code === C.dragun ? 310 :
      c.code === C.destruction ? 290 : ALBAZ_FUSIONS.has(c.code) ? 275 : -100;
    if (id === C.gaze || id === C.eye) {
      if (c.controller !== 0 || !this.magician(c) && !this.girl(c)) return BLOCK;
      return (this.magician(c) && !this.dragun ? 390 : 230) + (c.location === GY ? 45 : 0) +
        (c.code === C.destruction ? 25 : 0);
    }
    if (material) return this.materialScore(c, id, selected);
    if (id === C.lode && hint === H.summon && c.controller === 0 && normal(c))
      return this.normalPriority(c) - 80 * this.m.taxFor(c.location);
    if (id === C.roar && c.controller === 0 && normal(c)) return this.normalPriority(c);
    if (id === C.roar && c.controller === 1 && field(c)) return this.removal(c, 'banish');
    if (id === C.circle && field(c)) return this.removal(c, 'banish', true);
    if (id === C.calledBy && c.location === GY && c.controller === 1) {
      const revival = this.calledRevivalTarget();
      if (revival && sameSlot(c, revival) && c.code === revival.code) return 1000;
      const enemy = this.activeChains.findLast(e => e.owner === 1 && !e.disabled);
      if (enemy?.location === GY && enemy.sequence === c.sequence && enemy.card === c.code) return 600;
      return (revival?.code ?? enemy?.card) === c.code ? 400 : publicGraveRemovalValue(c, { ...this.context, mode: 'banish' });
    }
    if (id === C.droplet || id === C.imperm || id === C.veiler) {
      if (c.controller === 1) return (id === C.droplet || this.legalTarget(c)) && face(c) ?
        (id === C.imperm ? publicChainNegationTargetValue : publicNegationTargetValue)
          (c, { ...this.context, targeted: id !== C.droplet }) : BLOCK;
      if (id === C.droplet) {
        if (c.code === C.lode || c.code === C.eternalSoul || c.code === C.sarcophagus || field(c) && boss(c)) return BLOCK;
        const type = (c.type ?? 0) & 7;
        return 170 - this.retain(c) + (selected.some(x => ((x.type ?? 0) & 7) === type) ? 0 : 35);
      }
    }
    if (id === C.sp && effect !== 1 && c.controller === 0) return BLOCK;
    if (id === C.typhon && c.location === MZ) return typhonReturn(c);
    if (id === C.sp && effect === 1 && c.controller === 0 && field(c)) return guardBossCostScore(c, id, boss) ?? BLOCK;
    if (c.controller === 1 && field(c)) {
      if (id === C.slumber) return c.location === MZ && face(c) && !hasType(c, LINK) ?
        this.removal(c, 'send', true) : BLOCK;
      if (id === C.talents) return 130 + attack(c) / 20 + (c.level === 8 && this.r8InExtra() ? 90 : 0);
      if (id === C.unitedTimaeus || id === C.cosmic || id === C.garunix && effect === 1) {
        if (c.location !== SZ) return BLOCK;
      }
      if ([C.sp, C.cosmic, C.subversion, C.primiteTrap, C.soldier, C.punisher, C.flash].some(x => x === id) || hint === H.banish)
        return this.removal(c, 'banish', id !== C.primiteTrap);
      if (id === C.dingirsu || id === C.imsety || id === C.goldSarc) return this.removal(c, 'send', id === C.goldSarc);
      if (id === C.mistWurm || hint === H.bounce) return this.removal(c, 'return');
      return this.removal(c, 'destroy', id !== C.dragun);
    }
    if (c.controller === 1 && c.location === GY)
      return id === C.zombieVampire ? this.revive(c) : publicGraveRemovalValue(c, this.context);
    if (c.controller === 1 && c.location === HAND) return 100;
    if (c.controller === 1) return BLOCK;

    if (id === C.hapi && (c.location === GY || c.location === BANISHED)) {
      if (c.code === C.sarcophagus) return 360;
      if (HORUS.has(c.code) && c.location === BANISHED) return 330;
      if (c.code === C.magicalized || c.code === C.primiteFusion) return 300;
    }
    if (id === C.sarcophagus && c.location === DECK)
      return HORUS.has(c.code) && !this.own.some(x => x.code === c.code && (x.location === GY || x.location === MZ)) ?
        330 + (c.code === C.imsety ? 33 : c.code === C.hapi ? 20 : c.code === C.qebehsenuef ? 12 : 0) : 20;
    if (id === C.souls && c.location === DECK && hint === H.send) {
      if (c.code === C.darkMagician) return 380;
      if (c.code === C.royalMagician && !this.held(c.code)) return 350;
      if (c.code === C.girl || c.code === C.apprentice) return 318;
      return 240 - this.retain(c);
    }
    if (id === C.beryl && c.location === DECK && hint === H.send) return normal(c) ? this.normalPriority(c) : BLOCK;
    if (id === C.keeper && c.location === GY && hint === H.summon)
      return this.magician(c) ? 370 : c.code === C.redEyes ? 292 : this.revive(c);
    if (id === C.hallowed && hint === H.recycle) return c.location === GY ?
      250 + (c.code === C.bat || c.code === C.wolf ? 60 : 0) : 110 - this.retain(c);
    if (id === C.hallowed && hint === H.send) return this.hallowedCost(c);
    if (id === C.hallowed && field(c) && boss(c)) return BLOCK;
    if (id === C.royalMagician && hint === H.reveal) return 170 - this.retain(c);
    if (hint === H.detach || c.location === OVERLAY) return 300 - this.retain(c) + (HORUS.has(c.code) ? 55 : 0);
    if (id === C.servant && hint !== H.discard) return this.search(c, id, hint);
    if (hint === H.add || hint === H.set || hint === H.summon || c.location === DECK || c.location === BANISHED && hint === H.recycle) {
      if (id === C.zombieVampire || hint === H.summon && c.location !== DECK) return this.revive(c);
      return this.search(c, id, hint);
    }
    if (c.location === EXTRA && hint === H.banish && id === C.prosperity) {
      const copies = this.extra.filter(x => x.code === c.code).length;
      return 200 - (c.code === C.dragun || c.code === C.lubellion || c.code === C.mirrorjade ||
        c.code === C.destruction || c.code === C.wolf ? 190 / Math.max(1, copies) : boss(c) ? 110 : 50) +
        (c.code === C.accesscode && this.state.turn === 1 ? 30 : 0);
    }
    if (id === C.eternalSoul || id === C.salvation || id === C.masterOfChaos) return this.revive(c);
    if (id === C.wanted && c.location === GY) return 180 - this.retain(c) + (c.code === C.slumber ? 45 : 0);
    if (id === C.souls && !hasType(c, SPELL | TRAP)) return this.revive(c);
    if (id === C.diabellstar && c.code === C.deception && field(c)) return 365;
    if (id === C.deception && c.code === C.pesanta) return 320;
    if (id === C.hallowed && c.code === C.deception && field(c)) return 359;
    if (id === C.sarcophagus && HORUS.has(c.code) && !this.grave.some(x => x.code === c.code)) return 345;
    if (id === C.summonerMonk && !hasType(c, SPELL)) return BLOCK;
    if (id === C.tradeIn && HORUS.has(c.code)) return 322 - this.retain(c);
    if (id === C.sp || id === C.droplet || id === C.drill) return guardBossCostScore(c, id, boss) ?? (170 - this.retain(c));
    if (field(c) && (boss(c) || c.code === C.eternalSoul || c.code === C.lode || c.code === C.sarcophagus))
      return BLOCK;
    return 180 - this.retain(c);
  }

  private battleLoss(c: Card, foe: Card) {
    const painReflected = this.nightmarePainActive() && face(foe) && YUBEL_MONSTERS.has(foe.code);
    if (reflects(foe) || painReflected) return attack(c) + 6000;
    const power = foe.code ? (foe.position ?? ATTACK) & ATTACK ? attack(foe) : foe.defense ?? 0 : 1850;
    return Math.max(0, power - attack(c)) + (power >= attack(c) ? (boss(c) ? 500 : 100) : 0);
  }

  private selection() {
    const { p } = this;
    if (!p.cards) this.fail('selection has no native card list');
    const { cards, selected = [] } = p;
    const pool = cards.map(c => this.detail(c));
    const previous = selected.map(c => this.detail(c));
    const source = this.source();
    const hint = Number(p.hint) || this.m.hint;
    const min = p.min ?? 1, max = p.max ?? min;
    const validBounds = p.opcode === 20
      ? int(min, 1, 255) && int(max, 1, 255)
      : int(min, 0, 255) && int(max, min, 255);
    if (!validBounds || p.opcode === 26 && max > 0 && previous.length > max)
      this.fail('invalid native selection bounds');
    if (p.opcode === 15 && this.m.attacker && (hint === H.attack || !source.code && !hint) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.m.chains.length, min, max, pool)) {
      const attacker = this.board.find(c => this.m.attacker && sameSlot(this.m.attacker, c) && this.m.attacker.code === c.code);
      if (!attacker) this.fail('battle target has no live attacker');
      const best = rank(pool, c => this.battleTarget(attacker, c))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${name(attacker.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', attacker.code);
      const least = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
    }
    if (source.code === C.sp && effectOf(source.code, source.desc) !== 1 && p.cancelable &&
      pool.length && pool.every(c => c.controller === 0 && field(c)))
      return this.emit({ cancel: true }, 'Choose S:P opponent graveyard target', source.code);
    const fusionPool = pool.length > 0 && pool.every(x => x.location === EXTRA) &&
      (FUSION_SOURCES.has(source.code) || [C.eye, C.gaze, C.hallowed, C.ip].some(id => id === source.code));
    const nativeMaterial = isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES);
    const material = !fusionPool && (p.opcode === 20 || MATERIAL_HINTS.has(hint) ||
      nativeMaterial && (FUSION_SOURCES.has(source.code) || this.m.intent?.kind === 'summon' ||
        hasType(printed({ code: source.code, controller: 0, location: EXTRA, sequence: 0 }), LINK | XYZ | SYNCHRO)));
    if (!source.code && !KNOWN_SELECT_HINTS.has(hint) && !material)
      this.fail(`selection has no recognized source or hint ${hint}`);
    const ranked = rank(pool, c => this.selectionScore(c, source, hint, material, previous)).filter(x =>
      p.opcode !== 26 || !previous.some(c => sameSlot(c, x.item) && c.code === x.item.code));
    let order = ranked.filter(x => x.score > BLOCK);
    if (p.opcode === 26 && !p.finishable && !order.length && ranked.length) {
      order = ranked;
    } else if (!p.cancelable && order.length < min && ranked.length >= min) {
      order = ranked;
    }
    const description = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} · hint ${hint || 'none'}`;
    const remember = (c: Card | undefined) => {
      if (fusionPool && c) this.m.fusionTarget = c.code;
    };
    if (p.opcode === 26) {
      if (p.finishable) {
        const extraDrop = source.code === C.droplet && previous.length < this.foes.filter(x =>
          publicNegationTargetValue(x, this.context) >= 90).length && order[0] &&
          order[0].item.location !== MZ && this.retain(order[0].item) <= 25;
        if (!extraDrop) return this.emit({ cancel: true }, `Finish ${description} · ${previous.length} selected`, source.code);
      }
      const best = order[0];
      if (!best) this.fail(`no legal candidate for ${description}`);
      remember(best.item);
      return this.emit({ indices: [best.index] }, `${description} · pick ${name(best.item.code)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const solveTribute = (list: typeof ranked) => {
        type Group = { indices: number[]; total: number; score: number };
        const groups = new Map<string, Group>([['0:0', { indices: [], total: 0, score: 0 }]]);
        for (const x of list) {
          const tribute = x.item.tribute ?? 1;
          if (!int(tribute, 1, 255)) this.fail('invalid tribute weight');
          for (const group of [...groups.values()]) {
            if (group.indices.length >= max) continue;
            const total = Math.min(min, group.total + tribute);
            const next = { indices: [...group.indices, x.index], total, score: group.score + x.score };
            const key = `${next.indices.length}:${total}`;
            const current = groups.get(key);
            if (!current || current.score < next.score) groups.set(key, next);
          }
        }
        return rank([...groups.values()].filter(g => g.indices.length >= 1 && g.total >= min),
          g => g.score - g.indices.length * 120)[0]?.item;
      };
      const best = solveTribute(order) ?? (!p.cancelable ? solveTribute(ranked) : undefined);
      if (!best) {
        if (p.cancelable) return this.emit({ cancel: true }, `Cancel ${description}`, source.code);
        this.fail('no legal tribute combination');
      }
      return this.emit({ indices: best.indices }, description, source.code);
    }
    if (order.length < min || min > 63) this.fail(`insufficient candidates for ${description}`);
    const desired = hint === H.destroy && [C.queen, C.curse, C.cosmicSynchro].some(code => code === source.code) ?
      order.filter(x => x.score > 0).length : min;
    let picks = order.slice(0, Math.min(63, Math.max(min, Math.min(max, desired))));
    if (source.code === C.sp && effectOf(source.code, source.desc) === 1 && min === 2) {
      const own = order.find(x => x.item.controller === 0);
      const enemy = order.find(x => x.item.controller === 1);
      if (!own || !enemy) this.fail('S:P requires one recoverable own card and one opposing target');
      picks = [own, enemy];
    }
    if (source.code === C.sanctifire && min === 2 && picks.every(x => x.item.location === GY)) {
      const pair = this.sanctifirePair(pool);
      if (!pair) this.fail('Sanctifire requires two distinct graveyard monsters');
      return this.emit({ indices: [pair.index, pair.second] }, 'Choose Sanctifire revival and opposing gift', source.code);
    }
    remember(picks[0]?.item);
    const names = picks.map(x => name(x.item.code)).join(', ');
    return this.emit({ indices: picks.map(x => x.index) }, names ? `${description} · ${names}` : `${description} · select zero`, picks[0]?.item.code);
  }

  private declare() {
    const source = this.source().code;
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters) || filters.some(x => !int(x))) this.fail('invalid announcement filter');
    const primite = source === C.lode || source === C.roar;
    if (!primite && source !== C.crossout && source !== C.prohibition) this.fail(`unrecognized declaration for ${name(source)}`);
    const baseCandidates = this.p.announceCards ?? [...this.deck.main, ...this.library.map(c => c.code)].map(code =>
      printed({ code: artworkCode(code), controller: 0, location: DECK, sequence: 0 }));
    const extraCandidates = source === C.crossout
      ? this.library.filter(c => !baseCandidates.some(x => artworkCode(x.code) === c.code))
      : [];
    const candidates = extraCandidates.length ? [...baseCandidates, ...extraCandidates] : baseCandidates;
    const eligible = primite ? this.primiteNormals(source === C.roar) : this.library;
    const matching = candidates.filter(c => validCard(c) && !c.alias && c.code > 0 &&
      !hasType(c, TOKEN) && (!primite || normal(printed({ ...c, code: artworkCode(c.code) }))) &&
      this.matchesDeclaration(c, filters));
    const order = rank(matching, physical => {
      const code = artworkCode(physical.code);
      if (primite) {
        const copy = eligible.find(c => c.code === code);
        if (!copy) return source === C.roar && this.board.some(c => c.code === code) ? 20 : BLOCK;
        return this.normalPriority(copy) + (code === physical.code ? 1 : 0);
      }
      const enemy = this.activeChains.findLast(c => c.owner === 1 && !c.disabled);
      if (source === C.crossout) {
        if (!this.inDeck(code)) return BLOCK;
        return code === enemy?.card ? 400 : 30;
      }
      return code === enemy?.card ? 400 : this.foesOnField.some(c => c.code === code) ? 250 : BLOCK;
    });
    const best = order[0];
    if (!best || best.score === BLOCK) this.fail(`no legal available declaration for ${name(source)}`);
    const id = artworkCode(best.item.code);
    if (source === C.lode) this.m.lodeDeclaration = true;
    return this.emit({ value: best.item.code }, `Declare ${name(id)} (${best.item.code}) for ${name(source)}`, id);
  }

  private matchesDeclaration(c: Card, filters: readonly number[]) {
    if (!filters.length) return true;
    const stack: number[] = [];
    const pop = () => stack.pop() ?? this.fail('malformed announcement filter');
    for (const op of filters) {
      if (op >= 0x40000000 && op <= 0x40000005) {
        const b = pop(), a = pop();
        if (op === 0x40000003 && !b) this.fail('division by zero in announcement filter');
        stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0,
          Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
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
      } else if (op >= 0x40000102 && op <= 0x40000104) {
        const printedMeta = PRINTED[artworkCode(c.code)];
        const mask = [c.type ?? printedMeta?.[0], c.race ?? printedMeta?.[4], c.attribute ?? printedMeta?.[5]][op - 0x40000102] ?? 0;
        stack.push(Number(!!(pop() & mask)));
      } else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  private choosePlace() {
    const source = this.source().code;
    const count = this.p.count || 1;
    const pool = this.p.places;
    if (!Array.isArray(pool) || !int(count, 1, pool.length) || pool.some(x =>
      !x || !int(x.controller, 0, 1) || ![MZ, SZ].some(zone => x.location === zone) ||
      !int(x.sequence, 0, x.location === MZ ? 6 : 7)) || new Set(pool.map(slot)).size !== pool.length)
      this.fail('invalid native place selection');
    const order = rank(pool, x => {
      const column = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 30 + column;
      if (x.controller === 1) return -50 + column;
      if (x.location === SZ && x.sequence === 5 && source === C.salvation) return 100;
      if (x.location === MZ && x.sequence >= 5) return (PRINTED[source]?.[0] ?? 0) & LINK ? 70 : 3;
      const imperm = x.controller === 0 && x.location === SZ && x.sequence < 5 && this.m.impermColumns.has(x.sequence);
      return column - (x.location === SZ && this.foeBackrow.some(c => c.sequence === 4 - x.sequence && !face(c)) ? 20 : 0) - (imperm ? 200 : 0);
    });
    const picks = order.slice(0, count);
    return this.emit({ indices: picks.map(x => x.index) }, `Choose native zone ${picks.map(x => slot(x.item)).join(', ')}`, source);
  }

  private choosePosition() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.detail(this.p.card) : printed({ code, controller: 0, location: MZ, sequence: 0 });
    if (this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const protectLowAttack = attack(c) < (c.defense ?? 0) &&
      (this.state.turn <= 1 || !this.ownTurn || !this.safeBattle(c));
    const defense = c.code === C.azamina || c.code === C.summonerMonk || protectLowAttack;
    const value = (defense ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2]).find(pos =>
      this.choices.some(x => x.value === pos));
    if (value === undefined) this.fail('no legal native position');
    return this.emit({ value }, `Position ${value} for ${name(code)}`, code);
  }

  private sum() {
    const { p } = this, { target } = p;
    const mode = p.mode ?? 0, min = p.min ?? 0;
    if (!int(target, 1) || !int(mode, 0, 1) || !int(min, 0, 63) || !p.cards)
      this.fail('malformed native material sum');
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const pool = p.cards.map(c => this.detail(c));
    const max = Math.min(63 - mandatory.length, mode === 1 ? pool.length : p.max || pool.length);
    if (!int(max, 0, 63) || mode === 0 && min > max && !mandatory.length) this.fail('invalid native material sum bounds');
    const source = this.source().code;
    type Group = { indices: number[]; score: number; total: number; floor: number; least: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, total: 0, floor: 0, least: Infinity }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      if (!int(c.parameter)) this.fail('missing material sum parameter');
      const fixed = index < mandatory.length;
      const low = c.parameter & 0x80000000 ? c.parameter & 0x7fffffff : c.parameter & 0xffff;
      const high = c.parameter & 0x80000000 ? low : (c.parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const group of groups.values()) {
        if (!fixed && group.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = group.total + value, floor = group.floor + Math.min(low, high);
          const least = Math.min(group.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? group.indices : [...group.indices, index - mandatory.length];
          const score = group.score + (fixed ? 0 : this.materialScore(c, source));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score, total, floor, least });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${name(source)}`, source);
  }

  private sort() {
    if (!this.p.cards?.length || this.p.cards.length > 64) this.fail('invalid native sort');
    const source = this.source().code;
    const order = rank(this.p.cards.map(c => this.detail(c)), c => {
      if (this.p.opcode === 25) return this.search(c, source, Number(this.p.hint) || this.m.hint);
      return this.triggerPriority(c.code);
    });
    return this.emit({ indices: order.map(c => c.index) },
      this.p.opcode === 21 ? 'Order simultaneous chain effects' : 'Order native cards by search value', source);
  }

  private triggerPriority(code: number) {
    // Place valuable effects lower in the chain, where the next trigger can cover them.
    if (code === C.salvation) {
      const target = rank(this.grave.filter(c => this.magician(c) || this.girl(c)), c => this.revive(c))[0];
      return target && this.board.filter(c => c.sequence < 5).length < 5 ? 285 + target.score / 10 : 180;
    }
    if (code === C.circle) {
      const target = rank(this.foesOnField, c => this.removal(c, 'banish', true))[0];
      return target && target.score > 0 ? 230 + target.score / 3 : 180;
    }
    return code === C.lubellion || code === C.destruction || code === C.albion ? 400 :
      code === C.aluber || code === C.rod || code === C.bat ? 290 : 200;
  }

  private counters() {
    const { count, cards } = this.p;
    if (!int(count, 0, 0xffff) || !cards?.length || cards.some(c => !int(c.available, 0, 0xffff)))
      this.fail('invalid native counter allocation');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const x of rank(cards.map(c => this.detail(c)), c => c.controller === 1 ?
      250 + Math.max(0, this.removal(c, 'send')) : 180 - this.retain(c))) {
      counts[x.index] = Math.min(remaining, x.item.available!);
      remaining -= counts[x.index];
    }
    if (remaining) this.fail('native counter capacity is insufficient');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private flags() {
    const count = this.p.count ?? 1;
    if (!int(count, 1, this.choices.length) || this.choices.some(c => !int(c.value, 1) || (c.value & (c.value - 1)) !== 0))
      this.fail('invalid native race or attribute options');
    const key = this.p.opcode === 140 ? 'race' : 'attribute';
    const order = rank(this.choices, o => this.foes.filter(x => face(x) && !!((x[key] ?? 0) & o.value)).length * 100 +
      this.library.filter(x => !!((x[key] ?? 0) & o.value)).length);
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${key}`);
  }

  answer() {
    const { p } = this;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([p.cards, p.selected, p.mandatory].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || p.card && !validCard(p.card))
      this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(o => !o || !int(o.value, -0x80000000) ||
      typeof o.label !== 'string' || o.card && !validCard(o.card)) ||
      new Set(this.choices.map(o => o.value)).size !== this.choices.length)
      this.fail('malformed native choices');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: case 30: return this.answerYes();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.choosePlace();
      case 19: return this.choosePosition();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const scissors = this.choices.find(c => c.value === 2);
        if (!scissors) this.fail('native rock-paper-scissors response is missing');
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declare();
      case 143: {
        if (!this.choices.length) this.fail('no native number choices');
        const best = rank(this.choices, o => this.foes.filter(c => face(c) && c.level === Number(o.label)).length)[0];
        return this.emit({ value: best.item.value }, `Declare number ${best.item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`DragunPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }
  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class DragunPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: DragunDeck;
  private readonly memory = new Memory();
  private readonly trace: Trace[] = [];
  private decisions = 0;

  constructor(deck: DragunDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => int(id, 1, 0x7fffffff))))
      throw new Error('DragunPilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !int(state.turn) || !int(state.phase, 0, END) || !int(state.turnPlayer, 0, 1) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(Number.isFinite))
      throw new Error('DragunPilot: invalid visible native state');
    if (!state.prompt) return null;
    const { announceCards, ...nativePrompt } = state.prompt;
    const view = artworkView({ ...state, prompt: nativePrompt });
    // The core validates the declaration against printed passcodes before
    // normalizing its identity. Return the original offered print.
    const prompt = Object.assign(view.prompt, { announceCards });
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, prompt, this.memory, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: prompt.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'dragun' as const, turn: m.turn, decisions: this.decisions,
      locks: {
        fusionOnly: m.fusionLock, redEyesFusion: m.redEyesLock, lode: m.lodeLock, nonFusionExtra: m.nonFusionExtra,
      },
      terminals: { omniNegate: C.dragun, brandedRemoval: C.mirrorjade, azaminaNegate: C.wolf,
        rankEightMonsterNegate: C.photonLord, rankEightSpellNegate: C.hopeHarbinger },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
