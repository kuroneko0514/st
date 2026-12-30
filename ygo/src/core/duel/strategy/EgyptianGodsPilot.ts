import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain, spentInterruption } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { calledRevivalTargetInstance, drawHandTrapScore, expandFieldFirstSelection, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_CODES, GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS, canSafelyAttackTarget,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectMovesFromGrave, publicEffectSpecialSummons, publicMonsterTargetable,
  publicFieldEffectAlreadyNegated, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';

export const EGYPTIAN_GODS_CARDS = {
  canopic: 1490690, // 卡诺匹斯的守护者
  phoenix: 2857636, // 梦幻崩影·凤凰
  gangaridai: 3814632, // 超巨大空中宫殿 钟声协和号
  blazeCannon: 4059313, // 神威烈焰加农炮
  soulCrossing: 5253985, // 交错之魂
  mst: 5318639, // 旋风
  rollback: 6351147, // 事务回滚
  tornadoDragon: 6983839, // 龙卷龙
  photonLord: 8165596, // No.90 银河眼光子卿
  heavenlyPrison: 9822220, // 天狱之王
  obelisk: 10000000, // 欧贝利斯克之巨神兵
  ra: 10000010, // 拉之翼神龙
  slifer: 10000020, // 奥西里斯之天空龙
  sphereMode: 10000080, // 拉之翼神龙-球体形
  immortalPhoenix: 10000090, // 拉之翼神龙-不死鸟
  imperm: 10045474, // 无限泡影
  duamutef: 11335209, // 荷鲁斯的祝福-多姆泰夫
  trueSunGod: 11587414, // 真正的太阳神
  raigeki: 12580477, // 雷击
  darkSpellRegeneration: 12930501, // 暗黑之魔再生
  ash: 14558127, // 灰流丽
  soulExchange: 15735108, // 魔法卡「灵魂交错」
  guardianSlime: 15771991, // 守护者史莱姆
  kingsSarcophagus: 16528181, // 王之棺
  conquistador: 20590515, // 黄金乡的征服者
  scarlet: 20612097, // 红化血染之黄金国永生药
  avramax: 21887175, // 双穹之骑士 阿斯特拉姆
  trapTracks: 22377092, // 沉迷陷溺
  goldenGlorious: 22669793, // 贵华黄金乡之黄金国永生药
  chaosAngel: 22850702, // 混沌之双翼
  maxx: 23434538, // 增殖的G
  calledBy: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  talents: 25311006, // 三战之才
  liebe: 26096328, // 超重型炮塔列车 破天巨爱
  metalReflectSlime: 26905245, // 金属反射史莱姆
  stone: 26984177, // 王墓的石壁
  shuburo: 29081251, // 死相之冥鉴 许布洛
  sp: 29301450, // S：P小夜骑士
  giantTrainer: 30741334, // 热血指导王 巨人教练
  cursedEldland: 31434645, // 被诅咒的黄金国度
  primePhoton: 31801517, // No.62 银河眼光子龙皇
  absoluteDivine: 32247099, // 绝对的幻神兽
  sheridan: 32302078, // 交血鬼-吸血鬼·谢里丹
  iceBarrier: 34293667, // 冰结界
  brigrand: 34848821, // 痕食龙 盗兽龙
  deckDevastation: 35027493, // 魔之卡组破坏病毒
  thrust: 35269904, // 三战之号
  eclipse: 35480699, // 日全食之书
  foolishBurialGoods: 35726888, // 愚蠢的副葬
  vampireSucker: 37129797, // 吸血鬼吸食者
  unicorn: 38342335, // 梦幻崩影·独角兽
  millenniumRevelation: 41044418, // 千年的启示
  judgment: 41420027, // 神之宣告
  egyptianGodSlime: 42166000, // 神·史莱姆
  thunderforce: 42469671, // 超电导波 雷击炮
  eldlichFallenAngel: 43143567, // 黄金乡的堕落天使
  twinTwisters: 43898403, // 双龙卷
  brandedFusion: 44362883, // 烙印融合
  wallow: 45935145, // 死祖之隶龙 沃洛
  exciton: 46772449, // 励辉士 入魔蝇王
  hapi: 47330808, // 荷鲁斯的先导-哈碧
  dora: 49032236, // No.81 超重型炮塔列车 优越多拉炮
  tripleBurst: 49725936, // 三发点射龙
  mirrorArray: 50357013, // 十种神镜阵
  valkyria: 53871273, // 混沌女武神
  eradicator: 54974237, // 暗之卡组破坏病毒
  tremora: 55151012, // 冰水之透闪石精
  utopiaLightning: 56832966, // 闪光No.39 希望皇 霍普·电光皇
  gustav: 56910167, // 超重型炮塔列车 古斯塔夫最大炮
  revivalSkyGod: 59094601, // 苏生的天空神
  aluber: 62962630, // 死狱乡的导化 阿鲁伯
  hopeHarbinger: 63767246, // No.38 希望魁龙 银河巨神
  garunix: 64182380, // 炎王神 大鹏不死鸟·永炎
  heliopolis: 64332231, // 圣刻神龙-九神龙
  ip: 65741786, // I：P百变莱娜
  albaz: 68468459, // 阿不思的落胤
  blackAwakening: 68829754, // 黑化觉醒之黄金国永生药
  varudras: 70636044, // 终戒超兽-武尔德拉斯
  terraforming: 73628505, // 星球改造
  qebehsenuef: 74725513, // 荷鲁斯的加护-凯布山纳夫
  rasDisciple: 74875003, // 拉的使徒
  eldlichMadLord: 74889525, // 黄金狂 黄金国巫妖
  cerberus: 75452921, // 梦幻崩影·地狱犬
  gozuki: 76352503, // 灵道士 僵尸
  sunGodUnification: 77432167, // 太阳神合一
  ancientChant: 78665705, // 古之咒文
  coralAnemone: 79130389, // 海晶少女 奶嘴海葵
  reactorSlime: 79387392, // 增殖炉史莱姆
  fistOfFate: 79868386, // 神手粉碎拳
  monsterReborn: 83764718, // 死者苏生
  monsterRebornAlt: 83764719, // 死者苏生
  utopia: 84013237, // No.39 希望皇 霍普
  virusSwordsman: 84121193, // 代码破坏者·病毒剑士
  imsety: 84941194, // 荷鲁斯的荣光-伊姆塞特
  painGainer: 90162951, // No.35 极饿捕鸟蛛
  savior: 91420202, // 降灵复仇死者·救世侠
  typhon: 93039339, // 灾厄之星 提·丰
  huaquero: 93191801, // 黄金乡的盗墓者
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  whiteDestiny: 94224458, // 白化宿命之黄金国永生药
  eldlich: 95440946, // 黄金卿 黄金国巫妖
  underworld: 98127546, // 闭锁世界的冥神
  linkSpider: 98978921, // 连接蜘蛛
  blackFlame: 99307040, // 荷鲁斯之黑炎神
} as const;

const C = Object.fromEntries(Object.entries(EGYPTIAN_GODS_CARDS).map(([name, code]) => [name, artworkCode(code)])) as
  Record<keyof typeof EGYPTIAN_GODS_CARDS, number>;

// Native selection prompts may contain only a passcode and address.
const PRINTED: Partial<Record<number, readonly [type: number, level: number, attack: number,
  defense: number, race: number, attribute: number]>> = {
  [C.canopic]: [0x20004, 0, 0, 0, 0, 0],
  [C.phoenix]: [0x4000021, 2, 1900, 160, 8, 4],
  [C.gangaridai]: [0x800021, 10, 3400, 3000, 32, 8],
  [C.blazeCannon]: [0x10002, 0, 0, 0, 0, 0],
  [C.soulCrossing]: [0x10002, 0, 0, 0, 0, 0],
  [C.mst]: [0x10002, 0, 0, 0, 0, 0],
  [C.rollback]: [0x4, 0, 0, 0, 0, 0],
  [C.tornadoDragon]: [0x800021, 4, 2100, 2000, 8388608, 8],
  [C.photonLord]: [0x800021, 8, 2500, 3000, 1, 16],
  [C.heavenlyPrison]: [0x21, 10, 3000, 3000, 256, 32],
  [C.obelisk]: [0x21, 10, 4000, 4000, 2097152, 64],
  [C.ra]: [0x21, 10, -2, -2, 2097152, 64],
  [C.slifer]: [0x21, 10, -2, -2, 2097152, 64],
  [C.sphereMode]: [0x21, 10, -2, -2, 2097152, 64],
  [C.immortalPhoenix]: [0x2000021, 10, 4000, 4000, 2097152, 64],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.duamutef]: [0x21, 8, 0, 0, 16384, 2],
  [C.trueSunGod]: [0x20002, 0, 0, 0, 0, 0],
  [C.raigeki]: [0x2, 0, 0, 0, 0, 0],
  [C.darkSpellRegeneration]: [0x4, 0, 0, 0, 0, 0],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.soulExchange]: [0x2, 0, 0, 0, 0, 0],
  [C.guardianSlime]: [0x21, 10, 0, 0, 64, 2],
  [C.kingsSarcophagus]: [0x20002, 0, 0, 0, 0, 0],
  [C.conquistador]: [0x20004, 5, 500, 1800, 16, 16],
  [C.scarlet]: [0x4, 0, 0, 0, 0, 0],
  [C.avramax]: [0x4000021, 4, 3000, 45, 16777216, 16],
  [C.trapTracks]: [0x4, 0, 0, 0, 0, 0],
  [C.goldenGlorious]: [0x20004, 10, 1500, 2800, 16, 16],
  [C.chaosAngel]: [0x2021, 10, 3500, 2800, 8, 32],
  [C.maxx]: [0x21, 2, 500, 200, 2048, 1],
  [C.calledBy]: [0x10002, 0, 0, 0, 0, 0],
  [C.droplet]: [0x10002, 0, 0, 0, 0, 0],
  [C.talents]: [0x2, 0, 0, 0, 0, 0],
  [C.liebe]: [0x800021, 11, 4000, 4000, 32, 1],
  [C.metalReflectSlime]: [0x20004, 10, 0, 3000, 64, 2],
  [C.stone]: [0x80002, 0, 0, 0, 0, 0],
  [C.shuburo]: [0x21, 6, 1300, 1800, 16, 32],
  [C.sp]: [0x4000021, 2, 1600, 40, 1, 32],
  [C.giantTrainer]: [0x800021, 8, 2800, 2000, 1, 4],
  [C.cursedEldland]: [0x20002, 0, 0, 0, 0, 0],
  [C.primePhoton]: [0x800021, 8, 4000, 3000, 8192, 16],
  [C.absoluteDivine]: [0x20004, 0, 0, 0, 0, 0],
  [C.sheridan]: [0x800021, 6, 2600, 1000, 16, 32],
  [C.iceBarrier]: [0x4, 0, 0, 0, 0, 0],
  [C.brigrand]: [0x61, 8, 2500, 2000, 16384, 32],
  [C.deckDevastation]: [0x4, 0, 0, 0, 0, 0],
  [C.thrust]: [0x2, 0, 0, 0, 0, 0],
  [C.eclipse]: [0x10002, 0, 0, 0, 0, 0],
  [C.foolishBurialGoods]: [0x2, 0, 0, 0, 0, 0],
  [C.vampireSucker]: [0x4000021, 2, 1600, 5, 16, 32],
  [C.unicorn]: [0x4000021, 3, 2200, 42, 8, 32],
  [C.millenniumRevelation]: [0x20002, 0, 0, 0, 0, 0],
  [C.judgment]: [0x100004, 0, 0, 0, 0, 0],
  [C.egyptianGodSlime]: [0x61, 10, 3000, 3000, 64, 2],
  [C.thunderforce]: [0x10002, 0, 0, 0, 0, 0],
  [C.eldlichFallenAngel]: [0x61, 10, 1800, 2500, 16, 32],
  [C.twinTwisters]: [0x10002, 0, 0, 0, 0, 0],
  [C.brandedFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.wallow]: [0x800021, 6, 2400, 1300, 16, 32],
  [C.exciton]: [0x800021, 4, 1900, 0, 8, 16],
  [C.hapi]: [0x21, 8, 2400, 1600, 32768, 8],
  [C.dora]: [0x800021, 10, 3200, 4000, 32, 1],
  [C.tripleBurst]: [0x4000021, 3, 2400, 138, 8192, 32],
  [C.mirrorArray]: [0x2, 0, 0, 0, 0, 0],
  [C.valkyria]: [0x2000021, 4, 1800, 1050, 4, 16],
  [C.eradicator]: [0x4, 0, 0, 0, 0, 0],
  [C.tremora]: [0x21, 5, 1500, 1500, 64, 2],
  [C.utopiaLightning]: [0x800021, 5, 2500, 2000, 1, 16],
  [C.gustav]: [0x800021, 10, 3000, 3000, 32, 1],
  [C.revivalSkyGod]: [0x4, 0, 0, 0, 0, 0],
  [C.aluber]: [0x21, 4, 1800, 0, 4, 32],
  [C.hopeHarbinger]: [0x800021, 8, 3000, 2500, 8192, 16],
  [C.garunix]: [0x800021, 8, 3000, 2000, 128, 4],
  [C.heliopolis]: [0x800021, 8, 3000, 2400, 8192, 16],
  [C.ip]: [0x4000021, 2, 800, 5, 16777216, 32],
  [C.albaz]: [0x21, 4, 1800, 0, 8192, 32],
  [C.blackAwakening]: [0x2, 0, 0, 0, 0, 0],
  [C.varudras]: [0x800021, 10, 3000, 3000, 8388608, 32],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.qebehsenuef]: [0x21, 8, 2500, 2000, 512, 1],
  [C.rasDisciple]: [0x21, 4, 1100, 600, 4, 16],
  [C.eldlichMadLord]: [0x61, 10, 3800, 3500, 16, 16],
  [C.cerberus]: [0x4000021, 2, 1600, 136, 8, 1],
  [C.gozuki]: [0x21, 6, 2000, 0, 16, 32],
  [C.sunGodUnification]: [0x20004, 0, 0, 0, 0, 0],
  [C.ancientChant]: [0x2, 0, 0, 0, 0, 0],
  [C.coralAnemone]: [0x4000021, 2, 2000, 10, 16777216, 2],
  [C.reactorSlime]: [0x21, 4, 500, 500, 64, 2],
  [C.fistOfFate]: [0x10002, 0, 0, 0, 0, 0],
  [C.monsterReborn]: [0x2, 0, 0, 0, 0, 0],
  [C.utopia]: [0x800021, 4, 2500, 2000, 1, 16],
  [C.virusSwordsman]: [0x4000021, 2, 2300, 130, 1, 32],
  [C.imsety]: [0x21, 8, 3000, 1800, 2, 32],
  [C.painGainer]: [0x800021, 10, 0, 0, 2048, 32],
  [C.savior]: [0x4000021, 2, 1600, 5, 16, 32],
  [C.typhon]: [0x800021, 12, 2900, 2900, 8, 32],
  [C.huaquero]: [0x20004, 5, 1800, 1500, 16, 16],
  [C.dingirsu]: [0x800021, 8, 2600, 2100, 32, 32],
  [C.whiteDestiny]: [0x10002, 0, 0, 0, 0, 0],
  [C.eldlich]: [0x21, 10, 2500, 2800, 16, 16],
  [C.underworld]: [0x4000021, 5, 3000, 422, 8, 16],
  [C.linkSpider]: [0x4000021, 1, 1000, 2, 16777216, 1],
  [C.blackFlame]: [0x21, 8, 3000, 1800, 8192, 4],
};

export type EgyptianGodsDeck = {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
};

type Card = GuardrailCard & {
  race?: number;
  attribute?: number;
  status?: number;
  baseDefense?: number;
  overlays?: readonly number[];
  description?: number | string;
  direct?: boolean;
  forced?: boolean;
  tribute?: number;
  parameter?: number;
  available?: number;
  targetable?: boolean;
  destructible?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = Omit<GuardrailPrompt, 'card' | 'cards' | 'selected'> & {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: PublicTarget[];
  forced?: boolean;
  hint?: number | string;
  count?: number;
  mode?: number;
  target?: number;
};
type State = {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: readonly Card[];
  counts?: ReadonlyArray<Record<string, number>>;
  prompt?: Prompt | null;
};
type Reply = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Reply; reason: string; code?: number };
type Intent = { kind: 'activate' | 'summon' | 'attack'; card: Card; description: number };
type Source = { code: number; description: number; owner: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[] };
type SelectionContext = { source: Source; hint: number; min: number; max: number };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MP1 = 4, DAMAGE = 0x20, DAMAGE_CAL = 0x40, MP2 = 0x100, END = 0x200;
const MONSTER = 1, SPELL = 2, TRAP = 4, EFFECT = 0x20, FUSION = 0x40, TOKEN = 0x4000;
const XYZ = 0x800000, LINK = 0x4000000;
const AQUA = 0x40, ZOMBIE = 0x10, WATER = 2, LIGHT = 16, DARK = 32;
const BLOCK = -10000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, normal: 508, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, negate: 573,
  detach: 519, control: 520, operate: 574, tribute: 531, link: 533, attack: 549,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
// Card database set 0x107f (Utopia), with artwork variants normalized.
const UTOPIA_MATERIALS = codes(C.utopia, C.utopiaLightning, 21521304, 23187256, 56840427, 62517849, 66970002,
  68679595, 75402014, 76504386, 84124261, 86532744, 87911394, 93777634, 95134948);
const GODS = codes(C.ra, C.slifer, C.obelisk);
const DIVINE = codes(...GODS, C.sphereMode, C.immortalPhoenix);
const HORUS = codes(C.imsety, C.hapi, C.duamutef, C.qebehsenuef);
const GOLDEN_LAND = codes(C.conquistador, C.huaquero, C.goldenGlorious);
const ELDLIXIR = codes(C.scarlet, C.blackAwakening, C.whiteDestiny);
const VIRUSES = codes(C.deckDevastation, C.eradicator);
const ZOMBIE_VAMPIRE = 73082255;
const BORRELSWORD = 85289965;
const ZEUS = 90448279;
const SUMMON_OPTION = {
  normal: 1, special: 2, specialAction: 1152, tribute: 1167, fusion: 1169,
  godSlime: C.egyptianGodSlime * 16, ancientChant: C.ancientChant * 16 + 2,
};
const RANK_EIGHT = codes(C.hopeHarbinger, C.photonLord, C.dingirsu, ZOMBIE_VAMPIRE, C.garunix, C.heliopolis,
  C.primePhoton, C.giantTrainer);
const RANK_TEN = codes(C.varudras, C.dora, C.gustav, C.gangaridai, C.painGainer);
const FIELD_NEGATION_BOSSES = codes(C.photonLord, C.hopeHarbinger, C.varudras);
const BOSSES = codes(...DIVINE, C.egyptianGodSlime, ...RANK_EIGHT, ...RANK_TEN, C.liebe, C.eldlich, C.eldlichMadLord,
  C.chaosAngel, C.avramax, C.underworld, C.typhon, C.sp, C.brigrand, C.utopiaLightning, ZEUS);
const FUSION_SOURCES = codes(C.brandedFusion, C.albaz);
const NON_MATERIAL = codes(C.droplet, C.dingirsu, C.sp, C.trueSunGod, C.soulCrossing, C.soulExchange,
  C.kingsSarcophagus, C.imsety, C.stone, C.eldlich, C.rollback, C.blazeCannon);
const MATERIAL_HINTS = codes(H.release, H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const YUBEL_GUARDIAN = 47172959;
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, YUBEL_GUARDIAN, 80453041, 57566760, 75771170, 81260679);
const UNEQUIPPED_MIKANKO = codes(6327734, 18377261, 54862960);
const YUBEL_BURN = codes(78371393, 4779091, 31764700);
const YUBEL = codes(...YUBEL_BURN, YUBEL_GUARDIAN, 90829280, 80453041);
const RA_SUPPORT = codes(C.ancientChant, C.trueSunGod, C.millenniumRevelation, C.blazeCannon, C.sunGodUnification,
  C.darkSpellRegeneration);
const SET_QUICK = codes(C.soulCrossing, C.calledBy, C.droplet, C.mst, C.twinTwisters, C.eclipse, C.fistOfFate,
  C.thunderforce, C.blazeCannon, C.whiteDestiny);
const NAMES = new Map<number, string>(Object.entries(EGYPTIAN_GODS_CARDS)
  .filter(([, code]) => code === artworkCode(code)).map(([name, code]) => [code, name]));
const cardName = (code: number) => NAMES.get(code) ?? String(code);
const integer = (value: unknown, min = 0, max = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const validCard = (c: Card) => c && integer(c.code, 0, 0x7fffffff) && integer(c.controller, 0, 1) &&
  integer(c.location, 0, 255) && integer(c.sequence, 0, 255);
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const field = (c: Card) => c.location === MZ || c.location === SZ;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const inAttack = (c: Card) => !!((c.position ?? ATTACK) & ATTACK);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const typed = (c: Card, mask: number) => !!((c.type ?? 0) & mask);
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level ?? 0;
const effect = (code: number, desc: number) => code && desc >>> 4 === code ? desc & 15 : -1;
const description = (c?: Card) => typeof c?.description === 'number' ? c.description : 0;
const ordered = <T>(items: readonly T[], score: (item: T) => number) => items.map((item, index) =>
  ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const isBoss = (c: Card) => BOSSES.has(c.code) || typed(c, FUSION | XYZ | LINK) && attack(c) >= 2800;
const zombie = (c: Card) => c.race === ZOMBIE || GOLDEN_LAND.has(c.code) && c.location === MZ;
const godSlimeMaterial = (c: Card) => c.controller === 0 && c.location === MZ && face(c) && attack(c) === 0 &&
  (c.code === C.guardianSlime || c.code === C.metalReflectSlime || level(c) === 10 && c.race === AQUA);
const brigrandMaterial = (c: Card) => typed(c, MONSTER) && !typed(c, XYZ | LINK) && level(c) >= 8;
const printed = (c: Card): Card => {
  const stat = PRINTED[artworkCode(c.code)];
  if (!stat) return c;
  const [type, lv, atk, def, race, attribute] = stat;
  return { ...c, type: c.type || type, level: c.level || lv, rank: c.rank || (type & XYZ ? lv : undefined),
    attack: c.attack ?? atk, defense: c.defense ?? def, baseAttack: c.baseAttack ?? atk,
    baseDefense: c.baseDefense ?? def, race: c.race || race, attribute: c.attribute || attribute };
};

const NATIVE_OPCODES = codes(1, 2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  40: 2, 50: 17, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1, 70: 17, 71: 2,
  72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 110: 9,
};

class Observation {
  cursor = 0;
  turn = 0;
  hint = 0;
  hintSource = 0;
  intent?: Intent;
  selection?: SelectionContext;
  tributeSummon?: { card: number; spell: number };
  attacker?: Card;
  defender?: PublicTarget;
  cannonRa = new Set<string>();
  cannonTarget?: Card;
  calledTarget?: PublicTarget & { code: number };
  priorAttack = false;
  chains: Chain[] = [];
  summoning: Card[] = [];
  solving = 0;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  revived = new Set<number>();
  attacked = new Set<string>();
  readonly liebeAttacks = new Map<string, number>();
  liebeOnly = false;
  special = new Map<string, number>();
  fusedBrigrand = new Set<string>();
  normalSummons = 0;
  coffinMills = 0;
  chantTribute = false;
  chantBoost = false;
  revelation = false;
  divineOnly = false;
  zombieOnly = false;
  fusionOnly = false;
  waterOnly = false;
  iceBarrierUntil = 0;
  turnPlayer = 0;
  crossPaid = false;
  crossAttempt?: Card;
  searchLocked = false;
  readonly drawTaxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  ownDrawTax = false;
  noDirectAttacks = false;
  crossedUntil = 0;
  crossRemaining = 1;

  get waterLocked() { return this.waterOnly || this.iceBarrierUntil > 0 && this.turn <= this.iceBarrierUntil; }

  private nextTurn(turn: number, turnPlayer: number) {
    Object.assign(this, {
      turn, turnPlayer, hint: 0, hintSource: 0, intent: undefined, selection: undefined, tributeSummon: undefined,
      crossPaid: false, crossAttempt: undefined,
      chains: [], summoning: [], solving: 0,
      attacker: undefined, defender: undefined, cannonTarget: undefined, calledTarget: undefined, priorAttack: false, normalSummons: 0, coffinMills: 0,
      chantTribute: false, chantBoost: false, revelation: false, divineOnly: false, zombieOnly: false,
      fusionOnly: false, waterOnly: false, searchLocked: false, ownDrawTax: false, noDirectAttacks: false, liebeOnly: false, crossRemaining: 1,
    });
    for (const set of [this.used, this.enemyUsed, this.revived, this.attacked, this.cannonRa]) set.clear();
    this.special.clear();
    this.drawTaxes.clear();
    this.liebeAttacks.clear();
    this.impermColumns.clear();
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('EgyptianGodsPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    for (const m of batch) {
      if (!m || !NATIVE_OPCODES.has(m.opcode) || typeof m.raw !== 'string' ||
          !/^(?:[0-9a-f]{2})+$/i.test(m.raw) || Number.parseInt(m.raw.slice(0, 2), 16) !== m.opcode ||
          NATIVE_LENGTH[m.opcode] !== undefined && m.raw.length !== NATIVE_LENGTH[m.opcode]! * 2 &&
          !(m.opcode === 62 && m.raw.length === 20))
        throw new Error(`EgyptianGodsPilot: invalid native observation opcode ${m?.opcode}`);
    }
    const start = state.turn - batch.filter(m => m.opcode === 40).length;
    if (start < 0 || state.turn < this.turn) throw new Error('EgyptianGodsPilot: invalid native turn transition');
    if (start !== this.turn) this.nextTurn(start, state.turnPlayer ^ ((state.turn - start) & 1));
    this.hint = 0;
    for (const m of artworkMessages(batch)) this.read(m, state);
    this.cursor = history.length;
  }

  private read(message: NativeMessage, state: State) {
    const { opcode, raw } = message;
    const bytes = Uint8Array.from(raw.match(/../g)!, x => Number.parseInt(x, 16));
    const data = new DataView(bytes.buffer);
    const address = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
    if ([41, 60, 62, 70, 74].includes(opcode)) this.selection = undefined;
    if ([41, 61, 63, 65, 72, 74].includes(opcode)) this.summoning = [];
    if (opcode === 41 || opcode === 64 && bytes[5] === 0) this.tributeSummon = undefined;
    if (opcode === 61 && this.crossAttempt) {
      this.crossedUntil = this.turn + 1;
      this.crossRemaining = 1;
      this.crossAttempt = undefined;
    }
    if (opcode === 41 || opcode === 114) {
      this.attacker = this.defender = undefined;
    }
    if (opcode === 41) {
      this.crossPaid = false;
      this.crossAttempt = undefined;
    }
    if (opcode === 2 && bytes.length === 7 && (bytes[2] === 0 || bytes[1] === 10)) {
      if (bytes[1] === 3) this.hint = data.getUint32(3, true);
      if (bytes[1] === 2 || bytes[1] === 10) this.hintSource = data.getUint32(3, true);
    }
    if (opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
      const trap = this.chains.find(c => c.index === this.solving);
      if (trap?.card === C.imperm && !trap.disabled && trap.sequence !== undefined && trap.sequence < 5 &&
          data.getUint32(3, true) === 1 << (8 + trap.sequence))
        this.impermColumns.add(trap.owner === 0 ? trap.sequence : 4 - trap.sequence);
    }
    if (opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
      for (let i = 2; i < bytes.length; i += 4) this.chains.at(-1)?.targets.push(address(i));
    }
    if (opcode === 53 && bytes.length >= 10 && !(bytes[9] & FACE_UP)) this.cannonRa.delete(slot(address(5)));
    if (opcode === 110) {
      const attacker = address(1);
      const known = state.cards.find(c => slot(c) === slot(attacker));
      if (known) this.attacker = printed(known);
      this.defender = bytes[6] ? address(5) : undefined;
      if (attacker.controller === 0) {
        const key = slot(attacker);
        this.attacked.add(key);
        if (known?.code === C.liebe) this.liebeAttacks.set(key, bytes[6] === MZ ?
          Math.max(0, this.liebeAttacks.get(key) ?? 0) + 1 : -1);
      }
    }
    if (opcode === 60 || opcode === 62 || opcode === 64) {
      const where = address(5), code = data.getUint32(1, true) & 0x7fffffff;
      // Special summons performed inside a resolving effect have no summon-negation window.
      if (!this.chains.length && where.location === MZ) {
        if (opcode !== 62) this.summoning = [];
        this.summoning.push({ ...where, code, position: bytes[8] });
      }
      if (opcode === 62 && where.location === MZ) this.special.set(slot(where), code);
      if (opcode === 62 && code === C.brigrand && where.location === MZ &&
          this.chains.some(c => c.index === this.solving && FUSION_SOURCES.has(c.card))) this.fusedBrigrand.add(slot(where));
      if (opcode === 60) {
        this.crossAttempt = this.crossPaid && DIVINE.has(code) &&
          (where.controller === 0 || this.tributeSummon?.card === code) ? { ...where, code } : undefined;
        this.crossPaid = false;
        this.special.delete(slot(where));
        if (where.controller === 0) {
          if (this.solving === 0 && !this.tributeSummon) this.normalSummons++;
          this.tributeSummon = undefined;
        }
      }
      if (opcode === 62 && where.controller === 0 && HORUS.has(code) && this.solving === 0) this.revived.add(code);
      if (this.intent?.kind === 'summon') this.intent = undefined;
    }
    for (const event of parseNativeMessages([message])) {
      switch (event.kind) {
        case 'new_turn': this.nextTurn(this.turn + 1, bytes[1]); break;
        case 'move': {
          const from = address(5), to = address(9), summoned = this.special.get(slot(from));
          if (this.crossAttempt?.code === event.code && slot(this.crossAttempt) === slot(from) && to.location !== MZ)
            this.crossAttempt = undefined;
          if (from.location === MZ) {
            if (slot(from) !== slot(to) || !(bytes[12] & FACE_UP)) this.cannonRa.delete(slot(from));
            this.special.delete(slot(from));
            this.attacked.delete(slot(from));
            this.liebeAttacks.delete(slot(from));
          }
          if (summoned === event.code && to.location === MZ) this.special.set(slot(to), summoned);
          if (event.code === C.brigrand && this.fusedBrigrand.delete(slot(from)) && to.location === MZ)
            this.fusedBrigrand.add(slot(to));
          const resolving = this.chains.find(c => c.index === this.solving);
          if ((this.tributeSummon?.spell === C.soulCrossing || resolving?.card === C.soulCrossing && resolving.owner === 0) &&
              from.controller === 1 &&
              from.location === MZ && (event.reason & 0x2) && (event.reason & 0x10)) {
            this.crossPaid = true;
          }
          break;
        }
        case 'chaining': {
          const { code, desc, controller, location, sequence, chainIndex } = event;
          const index = effect(code, desc);
          const chain = { index: chainIndex, card: code, owner: controller, location, sequence, effect: index,
            description: desc, targets: [], key: `${chainIndex}:${code}` };
          this.chains.push(chain);
          (controller === 0 ? this.used : this.enemyUsed).add(`${code}:${index}:${location}`);
          if (controller === 0) {
            if (code === C.kingsSarcophagus && (index === 0 || this.intent?.card.code === code &&
                this.intent.card.location === SZ && face(this.intent.card) && index !== 1)) this.coffinMills++;
            if (this.crossedUntil >= this.turn && !DIVINE.has(code)) this.crossRemaining--;
            if (this.intent?.kind === 'activate' && this.intent.card.code === code) this.intent = undefined;
          }
          break;
        }
        case 'chain_solving': this.solving = event.chainIndex; break;
        case 'chain_negated': {
          const chain = this.chains.find(c => c.index === event.chainIndex);
          if (chain) chain.disabled = true;
          if (chain?.card === C.soulCrossing && chain.owner === 0) {
            this.crossPaid = false;
            this.tributeSummon = undefined;
          }
          break;
        }
        case 'chain_solved': {
          const chain = this.chains.find(c => c.index === (event.chainIndex || this.solving));
          if (chain) {
            chain.resolved = true;
            if (!chain.disabled) this.resolve(chain, state);
          }
          this.solving = 0;
          break;
        }
        case 'chain_end':
          this.chains = [];
          this.solving = 0;
          this.intent = undefined;
          this.hintSource = 0;
          this.calledTarget = this.cannonTarget = undefined;
          break;
        case 'sp_summoning': break;
      }
    }
  }

  private resolve(c: Chain, state: State) {
    if (c.card === GENERIC_CODES.droll) this.searchLocked = true;
    if (isDrawTax(c.card)) {
      if (c.owner === 0) this.ownDrawTax = true;
      else this.drawTaxes.set(c.card, (this.drawTaxes.get(c.card) ?? 0) + 1);
    }
    if (c.owner !== 0) return;
    if (c.card === C.blazeCannon) {
      const ra = state.cards.filter(x => x.controller === 0 && x.location === MZ && x.code === C.ra && face(x) &&
        !this.cannonRa.has(slot(x)));
      const target = this.cannonTarget ?? (ra.length === 1 ? ra[0] : undefined);
      if (target) this.cannonRa.add(slot(target));
      this.cannonTarget = undefined;
    }
    if (c.card === C.sp && c.effect === 0) this.noDirectAttacks = true;
    if (c.card === C.liebe && c.location === MZ) this.liebeOnly = true;
    if (c.card === C.ancientChant && c.location === GY) this.chantBoost = true;
    if (c.card === C.ancientChant && c.location !== GY) this.chantTribute = true;
    if (c.card === C.millenniumRevelation && c.effect === 1) this.revelation = true;
    if (c.card === C.reactorSlime && c.effect === 0) this.divineOnly = true;
    if (ELDLIXIR.has(c.card) && c.location !== GY) this.zombieOnly = true;
    if (c.card === C.brandedFusion) this.fusionOnly = true;
    if (c.card === C.coralAnemone && c.effect === 0) this.waterOnly = true;
    if (c.card === C.iceBarrier && c.effect === 0)
      this.iceBarrierUntil = this.turn + (this.turnPlayer === 0 ? 2 : 1);
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly foes: Card[];
  private readonly enemyField: Card[];
  private readonly enemyGrave: Card[];
  private readonly choices: Choice[];
  private readonly knownMain: Map<number, number>;
  private readonly extra: Map<number, number>;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly memory: Observation,
    deck: EgyptianGodsDeck) {
    this.cards = state.cards.map(printed);
    this.hand = this.zone(HAND);
    this.board = this.zone(MZ);
    this.backrow = this.zone(SZ);
    this.grave = this.zone(GY);
    this.foes = this.zone(MZ, 1);
    this.enemyField = this.cards.filter(c => c.controller === 1 && field(c));
    this.enemyGrave = this.zone(GY, 1);
    this.choices = p.choices ?? [];
    this.knownMain = this.remaining(deck.main, DECK);
    this.extra = this.remaining(deck.extra, EXTRA);
  }

  private fail(reason: string): never {
    throw new Error(`EgyptianGodsPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private decision(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
  private zone(location: number, controller = 0) { return this.cards.filter(c => c.controller === controller && c.location === location); }
  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private hasGrave(code: number) { return this.grave.some(c => c.code === code); }
  private access(code: number) { return this.held(code) || this.backrow.some(c => c.code === code); }
  private live(code: number) { return [...this.backrow, ...this.board].some(c => c.code === code && face(c) && !disabled(c)); }
  private inDeck(code: number) { return (this.knownMain.get(code) ?? 0) > 0; }
  private inExtra(code: number) { return (this.extra.get(code) ?? 0) > 0; }
  private used(code: number, index: number, zone: number) { return this.memory.used.has(`${code}:${index}:${zone}`); }

  private remaining(ids: readonly number[], zone: number) {
    const visible = this.zone(zone).filter(c => c.code);
    const counts = new Map<number, number>();
    const change = (code: number, amount: number) => counts.set(code, Math.max(0, (counts.get(code) ?? 0) + amount));
    if (visible.length) {
      for (const c of visible) change(c.code, 1);
      return counts;
    }
    for (const code of ids) change(code, 1);
    for (const c of this.cards) {
      if (c.controller !== 0) continue;
      if (c.location !== zone) change(c.code, -1);
      for (const code of c.overlays ?? []) change(code, -1);
    }
    return counts;
  }

  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get main() { return this.state.phase === MP1 || this.state.phase === MP2; }
  private get battlePhase() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get space() { return 5 - this.board.filter(c => c.sequence < 5).length; }
  private get backrowSpace() { return 5 - this.backrow.filter(c => c.sequence < 5).length; }
  private get coffin() { return this.live(C.kingsSarcophagus) || this.live(C.stone); }
  private get apostleLock() { return this.live(C.rasDisciple); }
  private get chains() { return this.memory.chains.filter(c => !c.resolved); }
  private get enemyLink() {
    const top = this.memory.chains.at(-1);
    return top?.owner === 1 && !top.disabled && !top.resolved ? top : undefined;
  }
  private get context() {
    return { cards: this.cards, chains: this.chains.filter(c => c.index !== this.memory.solving),
      enemyUsed: this.memory.enemyUsed, turnPlayer: this.state.turnPlayer, phase: this.state.phase, lp: this.state.lp };
  }

  private removal(c: Card, mode: RemovalMode, targeted = false) {
    if (c.controller !== 1 || targeted && (c.targetable === false || !publicMonsterTargetable(c, this.context)) ||
        mode === 'destroy' && c.destructible === false) return BLOCK;
    return publicFieldRemovalValue(c, this.memory.enemyUsed, { ...this.context, mode, targeted, proactive: this.ownTurn });
  }

  private get threat() {
    return this.enemyLink ? assessPublicEffect(this.enemyLink, this.context).priority : 0;
  }
  private get publicEnemyHand() { return this.state.counts?.[1]?.[HAND] ?? this.state.counts?.[1]?.hand ?? this.zone(HAND, 1).length; }
  private get ra() { return this.board.find(c => c.code === C.ra && face(c)); }
  private get phoenixReady() { return this.hasGrave(C.immortalPhoenix) || this.inDeck(C.immortalPhoenix); }
  private get goldActive() {
    return this.board.some(c => face(c) && (c.code === C.eldlich || c.code === C.eldlichMadLord && !disabled(c)));
  }

  private get eldlichArchetypeOnBoard() {
    return this.board.some(c => face(c) && (c.code === C.eldlich || c.code === C.eldlichMadLord));
  }
  private get skySetup() { return this.hasGrave(C.slifer) && this.space > 0 && this.canSpecialCode(C.slifer); }
  private get heavenProtected() { return this.live(C.heavenlyPrison) || this.used(C.heavenlyPrison, 0, HAND); }
  private get opponentAttack() { return this.foes.filter(inAttack).reduce((sum, c) => sum + attack(c), 0); }

  private canSpecialCode(code: number, source = code) {
    const stat = PRINTED[code];
    return (!this.apostleLock || source === C.rasDisciple) &&
      (!this.memory.divineOnly || DIVINE.has(code)) &&
      (!this.memory.zombieOnly || stat?.[4] === ZOMBIE || GOLDEN_LAND.has(code)) &&
      (!this.memory.waterLocked || stat?.[5] === WATER) &&
      (!this.memory.fusionOnly || !this.inExtra(code) || !!((stat?.[0] ?? 0) & FUSION));
  }

  private canTributeBody(c: Card, god = 0) {
    return c.controller === 0 && c.location === MZ && (c.code !== C.rasDisciple || GODS.has(god));
  }

  private tributePlan(god: number, foreign = false, sphereEnemy = false): Card[] {
    const own = sphereEnemy ? [] : this.board.filter(c => this.canTributeBody(c, god));
    const foe = foreign || sphereEnemy ? this.foes : [];
    const need = DIVINE.has(god) ? 3 : (PRINTED[god]?.[1] ?? 0) >= 7 ? 2 : 1;
    const scores = ordered([...own, ...foe], c => this.material(c, god, H.tribute, foreign || sphereEnemy));
    const bodies = scores.filter(c => c.score > BLOCK).slice(0, need).map(c => c.item);
    const slime = need === 3 && own.find(c => c.code === C.egyptianGodSlime && face(c) && !disabled(c));
    if (bodies.length === need && bodies.some(c => c.controller === 1)) return bodies;
    if (slime && (bodies.length < need || bodies.some(isBoss))) return [slime];
    return bodies.length === need ? bodies : [];
  }

  private normalScore(c: Card, desc: number, via = 0) {
    if (!this.ownTurn && via !== C.soulCrossing || !this.main) return BLOCK;
    const god = GODS.has(c.code) || c.code === C.sphereMode;
    // Shuburo has a printed no-tribute summon procedure when a Main Monster Zone is open.
    const shuburo = c.code === C.shuburo && this.space > 0;
    const guarded = guardNormalSummon(c.code, level(c), god || shuburo);
    if (guarded !== undefined || c.code === C.immortalPhoenix || this.memory.divineOnly && !god) return BLOCK;
    if (shuburo) return this.inDeck(C.eldlich) && !this.hasGrave(C.eldlich) ? 550 : 255;
    if (!god) {
      if (level(c) >= 5 || this.apostleLock && c.code !== C.rasDisciple) return BLOCK;
      const availableGod = [...GODS].some(code => this.held(code)) || this.access(C.ancientChant) || this.access(C.trueSunGod);
      if (c.code === C.rasDisciple) {
        const copies = this.hand.filter(x => x.code === c.code).length - 1 + (this.knownMain.get(c.code) ?? 0);
        return copies >= 2 && this.space >= 3 && availableGod ? (this.access(C.ancientChant) || this.memory.chantTribute ? 650 : 420) :
          !this.board.length && !this.coffin && copies >= 1 && availableGod ? 185 : BLOCK;
      }
      if (c.code === C.reactorSlime) return this.space >= 3 && (availableGod || this.inDeck(C.metalReflectSlime)) ? 490 : BLOCK;
      if (c.code === C.aluber) return this.inDeck(C.brandedFusion) && !this.access(C.brandedFusion) && !this.memory.searchLocked ? 485 : 130;
      if (c.code === C.albaz) return this.albazFusion(c) ? 590 : 55;
      if (c.code === C.gozuki) return this.hasGrave(C.eldlich) ? 280 : 355;
      return BLOCK;
    }
    const sphereEnemy = c.code === C.sphereMode && (effect(c.code, desc) === 1 ||
      !desc && this.foes.length >= 3);
    const foreign = via === C.soulCrossing || via === C.soulExchange;
    const payment = this.tributePlan(c.code, foreign, sphereEnemy);
    if (!payment.length || c.code === C.sphereMode && !sphereEnemy &&
        (!this.ownTurn || !this.held(C.ra) && !this.inDeck(C.ra) || !this.canSpecialCode(C.ra, C.sphereMode))) return BLOCK;
    if (foreign && c.code === C.sphereMode && !sphereEnemy && payment.some(x => x.controller === 1) &&
        payment.some(x => x.controller === 0)) return BLOCK;
    if (sphereEnemy || foreign && payment.some(x => x.controller === 1)) {
      return (sphereEnemy ? 920 : 760) + payment.filter(x => x.controller === 1)
        .reduce((sum, x) => sum + Math.max(0, this.removal(x, 'send')), 0) / 5 + this.godValue(c.code);
    }
    if (payment.some(x => isBoss(x) && x.code !== C.egyptianGodSlime && !HORUS.has(x.code) &&
      !(x.code === C.eldlich && this.backrow.some(y => this.cost(y, C.eldlich) > 0)))) return BLOCK;
    if (c.code === C.ra && !this.memory.chantBoost && this.state.turn === 1 &&
        !(this.live(C.trueSunGod) && this.phoenixReady)) return BLOCK;
    if (c.code === C.ra && !this.memory.chantBoost && !this.payRa({ ...c, location: MZ }, payment) &&
      !this.hasGrave(C.immortalPhoenix) && !this.live(C.trueSunGod)) return BLOCK;
    return 415 + this.godValue(c.code) - Number(payment.some(x => x.code === C.egyptianGodSlime)) * 55;
  }

  private godValue(code: number) {
    if (code === C.slifer) return this.hand.length >= 4 ? 170 : this.hand.length >= 3 ? 100 : 35;
    if (code === C.obelisk) return 145;
    if (code === C.ra) return this.memory.chantBoost || this.state.turn > 1 ? 155 : 35;
    return 0;
  }

  private tributeSpell(code: number) {
    if (!this.main || code === C.soulExchange && !this.ownTurn) return BLOCK;
    const candidates = this.hand.filter(c => GODS.has(c.code));
    const best = ordered(candidates, c => this.normalScore(c, 0, code))[0];
    if (!best || best.score <= 0) return BLOCK;
    const enemyPayment = this.tributePlan(best.item.code, true).filter(c => c.controller === 1);
    if (!enemyPayment.length) return code === C.soulCrossing && (!this.ownTurn || this.memory.normalSummons > 0 && !this.memory.chantTribute) ?
      best.score - 120 : BLOCK;
    // Soul Exchange gives the opponent the same option when it goes to the GY.
    if (code === C.soulExchange && this.publicEnemyHand &&
        enemyPayment.length < 2 && this.board.some(isBoss) && !this.memory.chantBoost) return BLOCK;
    if (code === C.soulCrossing && this.ownTurn && this.memory.normalSummons === 0 && this.hand.some(c =>
      c.code === C.rasDisciple && this.normalScore(c, 0) > 0) && enemyPayment.length < 2) return best.score - 230;
    return best.score + 30;
  }

  private affordable(cost: number) { return this.state.lp[0] > cost; }
  private graveDanger() {
    return this.enemyGrave.some(c => publicGraveRemovalValue(c, this.context) >= 65);
  }
  private foeScore(mode: RemovalMode, targeted = false, pool = this.enemyField) {
    return Math.max(BLOCK, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private raDestructionValue(c: Card) {
    if (c.controller !== 1 || c.location !== MZ || !face(c) || c.destructible === false || c.targetable === false ||
        (c.code === 55410871 || c.code === 21082832) && !disabled(c)) return BLOCK;
    return this.removal(c, 'destroy', true);
  }
  private get liveThreat() {
    return this.foes.some(c => face(c) && !disabled(c) && publicNegationTargetValue(c, this.context) > 70);
  }

  private fieldNegate(c: Card, targeted: boolean) {
    if (c.controller !== 1 || c.location !== MZ || !face(c) || disabled(c) ||
        c.type && !typed(c, EFFECT) || targeted && c.targetable === false) return BLOCK;
    const shared = publicNegationTargetValue(c, { ...this.context, targeted });
    return FIELD_NEGATION_BOSSES.has(c.code) && c.overlays?.length !== 0 &&
      (!targeted || this.removalTargetable(c)) ? Math.max(shared, 90) : shared;
  }

  private eldlixirTarget(c: Card, source: number): boolean {
    const zones = source === C.scarlet ? [DECK, GY] : source === C.whiteDestiny ? [HAND, GY] : [HAND, DECK];
    return c.controller === 0 && zones.some(zone => zone === c.location) && zombie(c) && this.canSpecialCode(c.code, source) &&
      (this.eldlichArchetypeOnBoard || c.code === C.eldlich || c.code === C.eldlichMadLord) &&
      (!typed(c, FUSION | XYZ | LINK | 0x2000) || !!((c.status ?? 0) & 8));
  }

  private eldlixirTargets(source: number): Card[] {
    const deck = [...this.knownMain.keys()].filter(code => this.inDeck(code))
      .map(code => printed({ code, controller: 0, location: DECK, sequence: 0 }));
    return [...this.hand, ...this.grave, ...deck].filter(c => this.eldlixirTarget(c, source));
  }

  private canReviveGold() {
    return this.space > 0 && [...ELDLIXIR].some(code => this.eldlixirTargets(code).length);
  }

  private reachableHorus(c: Card) {
    return HORUS.has(c.code) && this.canSpecialCode(c.code) && !this.memory.revived.has(c.code) &&
      !this.board.some(x => x.code === c.code);
  }

  private rankEightBodies() {
    return this.board.filter(c => face(c) && level(c) === 8 && !typed(c, XYZ | LINK) && !isBoss(c));
  }

  private trainerPlan(): boolean {
    const bodies = this.rankEightBodies();
    const available = this.coffin ? new Set(this.grave.filter(c => this.reachableHorus(c)).map(c => c.code)).size : 0;
    const defense = this.backrow.some(c => !face(c) && [C.imperm, C.soulCrossing, C.revivalSkyGod, C.conquistador].includes(c.code)) ||
      this.board.some(c => FIELD_NEGATION_BOSSES.has(c.code) && !disabled(c)) ||
      this.hand.some(c => GENERIC_HANDTRAPS.has(c.code));
    return this.state.turn === 1 && this.ownTurn && this.inExtra(C.giantTrainer) &&
      !this.memory.searchLocked && this.canSpecialCode(C.giantTrainer) && this.hand.length <= 3 &&
      defense && bodies.length + Math.min(available, this.space) >= 3;
  }

  private wantsHorusBody() {
    return this.space > 0 && (this.rankEightBodies().length < (this.trainerPlan() ? 3 : 2) ||
      [...GODS].some(code => this.held(code) && this.tributePlan(code).length === 0));
  }

  private rankTenBodies() {
    return this.board.filter(c => face(c) && level(c) === 10 && !typed(c, XYZ | LINK) &&
      (!isBoss(c) || c.code === C.eldlich || c.code === C.egyptianGodSlime || c.code === C.immortalPhoenix));
  }

  private crushValue() {
    return this.foes.filter(c => this.removal(c, 'destroy') >= 0)
      .reduce((sum, c) => sum + 40 + this.removal(c, 'destroy') / 3 + Number(isBoss(c)) * 55, 0);
  }

  private skyTiming(): number {
    if (!this.skySetup || this.memory.searchLocked) return BLOCK;
    const ownDraw = Math.max(0, 6 - this.hand.length);
    const foeDraw = Math.max(0, 6 - this.publicEnemyHand);
    const advantage = ownDraw - foeDraw;
    if (this.ownTurn) return advantage >= 0 && (ownDraw >= 3 || this.state.lp[1] <= 4000) ? 535 : BLOCK;
    const e = this.enemyLink;
    const intercept = e && (publicEffectSpecialSummons(e) || e.card === C.brandedFusion);
    if (intercept && (advantage >= -1 || this.threat >= 90 && this.state.phase <= MP1)) return 710;
    if (this.battlePhase && this.opponentAttack >= this.state.lp[0]) return 760;
    if (this.state.phase === END) return advantage >= -1 ? 570 + ownDraw * 10 : BLOCK;
    return !e && this.state.phase <= MP1 && advantage >= 0 && ownDraw >= 4 ? 605 : BLOCK;
  }

  private eldlixirTiming(c: Card): number {
    if (c.location === GY) return this.backrowSpace > 0 && [...GOLDEN_LAND].some(code => this.inDeck(code)) ? 260 : BLOCK;
    const targets = this.eldlixirTargets(c.code);
    if (this.space <= 0 || !targets.length) return BLOCK;
    const sky = this.access(C.revivalSkyGod) && this.skySetup && !this.live(C.slifer);
    if (sky && !this.memory.searchLocked &&
        (this.skyTiming() > 0 || this.state.phase !== END && this.hand.length <= this.publicEnemyHand + 1)) return BLOCK;
    if (this.ownTurn && this.choices.some(o => o.label === L.special && o.card &&
        (HORUS.has(o.card.code) || !zombie(this.detail(o.card))))) return BLOCK;
    if (this.goldActive) {
      const rankTen = targets.some(x => x.code === C.eldlich) && this.rankTenBodies().length === 1 &&
        [...RANK_TEN].some(code => this.inExtra(code));
      const tribute = [...GODS].some(id => this.held(id)) && this.board.filter(c => this.canTributeBody(c)).length >= 2;
      const safeFollowup = this.state.phase === END && !this.ownTurn && this.space >= 1 &&
        targets.some(x => x.code === C.eldlich || x.code === C.gozuki || x.code === C.shuburo);
      return rankTen || tribute || safeFollowup ? (safeFollowup ? 530 : 402) : BLOCK;
    }
    if (!this.ownTurn && this.state.phase !== END && !this.battlePhase && !this.enemyLink && this.board.length && !this.graveDanger()) return BLOCK;
    return this.ownTurn ? 415 : 535;
  }

  private iceBarrierScore() {
    const waterMills = [...this.knownMain.keys()].filter(id => this.inDeck(id) && PRINTED[id]?.[5] === WATER &&
      (PRINTED[id]?.[1] ?? 0) >= 5);
    if (!waterMills.length || this.memory.searchLocked) return BLOCK;
    const slimeAccess = [C.guardianSlime, C.egyptianGodSlime, C.metalReflectSlime].some(code => this.live(code)) ||
      this.held(C.guardianSlime) || this.held(C.reactorSlime) && this.inExtra(C.egyptianGodSlime);
    const suppliesSlime = !slimeAccess && (waterMills.includes(C.guardianSlime) || this.hasGrave(C.guardianSlime));
    const recoverTremora = !this.held(C.tremora) && this.held(C.guardianSlime) &&
      !this.live(C.egyptianGodSlime) && this.inExtra(C.egyptianGodSlime) &&
      (this.hasGrave(C.tremora) || waterMills.includes(C.tremora));
    if (!suppliesSlime && !recoverTremora) return BLOCK;
    const blocksPhoenix = this.phoenixReady && (this.live(C.ra) || this.access(C.trueSunGod) && this.hasGrave(C.ra));
    const blocksReborn = this.held(C.monsterReborn) && this.grave.some(c => c.attribute !== WATER && this.revive(c, C.monsterReborn) >= 600);
    const blocksXyz = this.rankEightBodies().length >= 2 &&
      [...RANK_EIGHT].some(code => this.inExtra(code) && PRINTED[code]?.[5] !== WATER);
    return blocksPhoenix || blocksReborn || blocksXyz ? BLOCK : recoverTremora ? 575 : 540;
  }

  private handTrap(c: Card): number {
    const e = this.enemyLink;
    if (e && (publicProtocolProtection(e, this.context) || publicFieldEffectAlreadyNegated(e, this.cards))) return BLOCK;
    if (c.code === C.ash) {
      if (!e || this.ownTurn && isDrawTax(e.card) && !this.hasPlannedSpecials()) return BLOCK;
      const score = standardHandTrapScore(c, this.utilityFrame, {
        stopDraw: () => this.hasPlannedSpecials(), protectBoard: this.board.some(isBoss),
        preserveLightRoute: false, priorityFieldTargets: BOSSES, minimumAshThreat: this.ownTurn ? 50 : 60,
      });
      return (score ?? -1) > 0 ? 320 + this.threat : BLOCK;
    }
    if (c.code === C.maxx) {
      const summon = e && (publicEffectSpecialSummons(e) || e.card === C.brandedFusion);
      const twoSummons = this.chains.filter(link => link.owner === 1 && publicEffectSpecialSummons(link)).length >= 2;
      return !this.ownTurn && !this.memory.searchLocked && !this.memory.ownDrawTax && summon &&
        (this.state.phase <= MP1 || twoSummons) ? 610 : BLOCK;
    }
    const draw = drawHandTrapScore(c, this.utilityFrame, {
      drawLocked: this.memory.searchLocked, ownDrawTaxActive: this.memory.ownDrawTax,
      opponentDrawTaxActive: this.memory.drawTaxes.size > 0, canContinueWithoutSearch: this.coffin,
    });
    if (draw !== undefined) return draw;
    if (!guardHandTrapPhase(c.code, this.ownTurn, this.state.phase, this.state.phase === END)) return BLOCK;
    return e && this.threat >= 70 ? 270 + this.threat : BLOCK;
  }

  private get utilityFrame() {
    return { ...this.context, turn: this.state.turn, turnPlayer: this.state.turnPlayer, phase: this.state.phase,
      lp: [...this.state.lp], used: this.memory.used };
  }

  private hasPlannedSpecials(): boolean {
    return this.chains.some(e => e.owner === 0 && !e.disabled && publicEffectSpecialSummons(e)) ||
      this.coffin && this.space > 0 && this.grave.some(x => this.reachableHorus(x)) ||
      this.access(C.brandedFusion) && this.inExtra(C.brigrand) ||
      this.board.some(godSlimeMaterial) && this.inExtra(C.egyptianGodSlime) ||
      this.hand.some(c => [C.guardianSlime, C.ra, C.reactorSlime].includes(c.code)) && !this.board.some(isBoss);
  }

  private imperm(c: Card) {
    if (c.location === HAND && (this.board.length || this.backrow.length)) return BLOCK;
    const e = this.enemyLink;
    const target = e && this.foes.find(x => x.sequence === e.sequence && e.location === MZ && x.code === e.card);
    if (target && this.fieldNegate(target, true) >= 0) return 385 + this.threat;
    return this.ownTurn && this.main && this.foes.some(x => this.fieldNegate(x, true) >= 65) ? 365 : BLOCK;
  }

  private varudrasBattleTrigger(c: Card, index: number) {
    return index === 1 && c.location === MZ && this.state.phase === DAMAGE &&
      this.memory.attacker?.code === c.code && slot(this.memory.attacker) === slot(c);
  }

  private isFriendlyCounter(c: Card, desc: number) {
    const top = this.memory.chains.at(-1);
    if (top ? top.owner !== 0 : !this.memory.summoning.some(card => card.controller === 0)) return false;
    const index = effect(c.code, desc);
    return GENERIC_HANDTRAPS.has(c.code) || c.code === C.judgment || c.code === C.calledBy || c.code === C.droplet ||
      c.code === C.photonLord || c.code === C.hopeHarbinger && index <= 0 ||
      c.code === C.varudras && index <= 1 && !this.varudrasBattleTrigger(c, index) || c.code === C.underworld && index !== 0;
  }

  private albazFusion(albaz?: Card) {
    return this.inExtra(C.brigrand) && this.canSpecialCode(C.brigrand) &&
      this.foes.some(x => face(x) && brigrandMaterial(x)) &&
      this.hand.some(x => (!albaz || slot(x) !== slot(albaz)) && this.cost(x, C.albaz) > BLOCK);
  }

  private judgmentScore() {
    if (!this.affordable(200) || this.memory.solving) return BLOCK;
    if (this.memory.chains.length) {
      const link = this.enemyLink;
      if (!link || link.location !== SZ || publicProtocolProtection(link, this.context) ||
        publicActivationNegationProtected(link, this.context)) return BLOCK;
      // The core uses description 0 for many ordinary Spell/Trap activations.
      const priority = assessPublicEffect(link.description === 0 ? { ...link, effect: 0 } : link, this.context).priority;
      return priority >= 75 ? 610 + priority : BLOCK;
    }
    return this.memory.summoning.filter(c => c.controller === 1).map(c => this.detail(c))
      .some(c => attack(c) >= 2400 || isBoss(c) || this.fieldNegate(c, false) >= 75) ? 610 : BLOCK;
  }

  private taxed(score: number, source: number, payoff = false, normal = false): number {
    if (score <= 0 || this.memory.searchLocked || !this.memory.drawTaxes.size) return score;
    const draws = summonDrawCost(this.memory.drawTaxes, source, normal);
    if (!draws) return score;
    const established = this.board.some(c => face(c) && !disabled(c) &&
      (DIVINE.has(c.code) || FIELD_NEGATION_BOSSES.has(c.code) || c.code === C.eldlich && this.backrow.some(x => GOLDEN_LAND.has(x.code)))) ||
      this.skySetup && this.access(C.revivalSkyGod);
    return !payoff && established ? BLOCK : score - draws * (payoff ? 65 : 220);
  }

  private activate(c: Card, desc: number): number {
    const score = this.activationValue(c, desc);
    if (score <= 0 || !this.memory.drawTaxes.size) return score;
    const index = effect(c.code, desc);
    switch (c.code) {
      case C.guardianSlime: return c.location === HAND ? this.taxed(score, HAND, this.battlePhase) : score;
      case C.reactorSlime: return index === 0 ? this.taxed(score, 0) : score;
      case C.metalReflectSlime: return this.taxed(score, SZ, !this.ownTurn && this.battlePhase);
      case C.sphereMode:
        return this.taxed(score, this.held(C.ra) ? HAND : DECK, true);
      case C.immortalPhoenix:
        return c.location === GY ? this.taxed(score, GY, true) : score;
      case C.revivalSkyGod:
        return c.location === GY ? score : this.taxed(score, GY, true);
      case C.eldlich:
        return c.location === GY && !this.reopensBattle() ? this.taxed(score, HAND, !this.goldActive) : score;
      case C.scarlet: case C.blackAwakening: case C.whiteDestiny: {
        if (c.location === GY) return score;
        const best = ordered(this.eldlixirTargets(c.code), x => this.revive(x, c.code))[0]?.item;
        return best ? this.taxed(score, best.location, !this.goldActive) : BLOCK;
      }
      case C.brandedFusion: case C.albaz: return this.taxed(score, EXTRA, this.foes.length > 0 || !this.board.some(isBoss));
      case C.monsterReborn: case C.coralAnemone: case ZOMBIE_VAMPIRE:
        return c.code === C.coralAnemone && index !== 0 ? score : this.taxed(score, GY);
      case C.heavenlyPrison: return c.location === HAND && index === 1 ? this.taxed(score, HAND) : score;
      case C.rasDisciple: return this.taxed(score, this.inDeck(c.code) ? DECK : HAND, this.hand.some(x => GODS.has(x.code)));
      default: return score;
    }
  }

  private activationValue(c: Card, desc: number): number {
    const code = c.code, index = effect(code, desc), loc = c.location;
    const freshSpell = loc === HAND || loc === SZ && !face(c);
    const open = this.ownTurn && this.main && !this.enemyLink;
    const boss = this.foes.some(isBoss);
    if (disabled(c) || loc === SZ && this.memory.impermColumns.has(c.sequence) || this.isFriendlyCounter(c, desc) || this.memory.crossedUntil >= this.state.turn && this.memory.crossRemaining <= 0 &&
      !DIVINE.has(code)) return BLOCK;
    if (GENERIC_HANDTRAPS.has(code) && code !== C.imperm) return this.handTrap(c);
    const generic = guardGenericEffectYn(code, desc, { hasFoeFaceUpMonster: this.foes.some(face),
      hasFoeAnyCard: this.enemyField.length > 0, foeGyLength: this.enemyGrave.length });
    if (generic === false) return BLOCK;

    switch (code) {
      case C.trueSunGod:
        if (freshSpell) return !this.memory.searchLocked && [...RA_SUPPORT, C.guardianSlime, ...DIVINE, C.rasDisciple]
          .some(id => id !== code && this.inDeck(id)) ? 735 : BLOCK;
        if (!open || !this.ra) return BLOCK;
        if (!this.phoenixReady || !this.canSpecialCode(C.immortalPhoenix, C.trueSunGod)) return BLOCK;
        if (this.hasLethal() || attack(this.ra) >= 4000 && this.foes.length === 0 && this.state.phase !== MP2) return BLOCK;
        return attack(this.ra) < 4000 || disabled(this.ra) || this.opponentAttack >= this.state.lp[0] ||
          this.foes.some(f => this.reflects(f) || this.battlePower(f) > attack(this.ra!)) ? 630 : BLOCK;
      case C.ancientChant:
        if (!open) return BLOCK;
        if (loc !== GY) return !this.memory.searchLocked && (this.inDeck(C.ra) || this.hasGrave(C.ra)) ? 695 : BLOCK;
        if (!this.held(C.ra) || this.memory.chantBoost || this.used(code, 1, GY)) return BLOCK;
        return this.tributePlan(C.ra, this.access(C.soulCrossing) || this.access(C.soulExchange)).length ? 1120 : BLOCK;
      case C.guardianSlime:
        if (loc === HAND) return this.space > 0 && this.canSpecialCode(code) ? 765 : BLOCK;
        if (loc === MZ) return this.battlePhase && (!inAttack(c) || !this.ownTurn) ? 700 : BLOCK;
        if (loc === GY) return !this.memory.searchLocked &&
          [...RA_SUPPORT].some(id => this.inDeck(id)) ? 810 : BLOCK;
        return BLOCK;
      case C.rasDisciple:
        return loc === MZ && this.space > 0 && this.canSpecialCode(code, code) &&
          ((this.knownMain.get(code) ?? 0) > 0 || this.held(code)) ? 780 : BLOCK;
      case C.reactorSlime:
        if (index === 1 || this.battlePhase) {
          if (!this.backrowSpace || !this.inDeck(C.metalReflectSlime) && !this.held(C.metalReflectSlime) &&
              !this.hasGrave(C.metalReflectSlime)) return BLOCK;
          return !this.ownTurn || !this.memory.divineOnly && this.board.filter(x => typed(x, TOKEN)).length < 2 ? 530 : BLOCK;
        }
        if (!open || this.space < 2 || this.memory.zombieOnly || this.memory.fusionOnly || this.apostleLock) return BLOCK;
        return [...GODS].some(id => this.held(id)) || this.access(C.ancientChant) || this.board.length <= 1 ? 570 : BLOCK;
      case C.metalReflectSlime:
        if (this.space <= 0 || !this.canSpecialCode(code)) return BLOCK;
        if (this.ownTurn) return this.inExtra(C.egyptianGodSlime) || this.held(C.obelisk) || this.held(C.ra) ? 610 : BLOCK;
        return this.state.phase === END || this.battlePhase || this.enemyLink?.targets.some(t => slot(t) === slot(c)) ? 645 : BLOCK;
      case C.ra:
        if (loc !== MZ) return BLOCK;
        if (index < 0 && this.cannonEffect(c)) {
          if (this.cannonEffect(c) === 'send') return this.foeScore('send', false, this.foes) >= 0 ? 700 : BLOCK;
          return this.cannonReleases(this.blazeFodder(), 1, this.board.length, c).length ? 655 : BLOCK;
        }
        if (index === 0) return this.payRa(c) ? 855 : BLOCK;
        return (index === 1 || index === -1) && open && !this.memory.chains.length && this.affordable(1000) &&
          this.foes.some(foe => this.raDestructionValue(foe) > 0) &&
          (!this.hasLethal() || attack(c) >= this.state.lp[1] && this.foes.length === 1) ? 605 + (boss ? 75 : 0) : BLOCK;
      case C.sphereMode:
        return loc === MZ && index !== 0 && index !== 1 && (this.held(C.ra) || this.inDeck(C.ra)) &&
          this.canSpecialCode(C.ra, code) ? 805 : BLOCK;
      case C.immortalPhoenix:
        if (loc === GY) return this.space > 0 && this.canSpecialCode(code) ? 870 : BLOCK;
        if (index === 2) return 820;
        return open && this.affordable(1000) && this.foeScore('send', false, this.foes) >= 0 && !this.hasLethal() ? 695 : BLOCK;
      case C.soulCrossing:
      case C.soulExchange:
        if (code === C.soulExchange && loc === GY) return 755;
        return this.tributeSpell(code);
      case C.millenniumRevelation: {
        const reborn = this.inDeck(C.monsterReborn) || this.hasGrave(C.monsterReborn);
        const discard = this.hand.some(x => DIVINE.has(x.code) && this.cost(x, code) > BLOCK);
        if (index === 1) return open && this.hasGrave(C.ra) && this.held(C.monsterReborn) && this.space > 0 &&
          this.canSpecialCode(C.ra, C.monsterReborn) && (this.hasGrave(C.immortalPhoenix) ||
            this.access(C.sunGodUnification) || this.access(C.blazeCannon)) ? 675 : BLOCK;
        if (freshSpell) return open && reborn && discard ? 565 : BLOCK;
        return open && reborn && discard && !this.memory.searchLocked && !this.held(C.monsterReborn) ? 635 : BLOCK;
      }
      case C.monsterReborn: {
        const targets = [...this.grave, ...this.enemyGrave].filter(x => this.revive(x, code) > 0);
        return open && this.space > 0 && targets.length ? 535 : BLOCK;
      }
      case C.blazeCannon:
        if (!this.ra) return BLOCK;
        if (loc === MZ) return index === 1 ? this.foes.length ? 700 : BLOCK :
          this.blazeFodder().length && (this.foes.length || !this.hasLethal()) ? 655 : BLOCK;
        return this.enemyLink?.targets.some(t => slot(t) === slot(this.ra!)) ? 910 :
          this.ownTurn && (this.battlePhase || this.state.phase === MP1) && this.state.turn > 1 &&
          (this.foes.length || this.blazeFodder().length) ? 640 : BLOCK;
      case C.sunGodUnification:
        if (!this.ra) return BLOCK;
        if (index === 0) return this.payRa(this.ra) ? 835 : BLOCK;
        if (index === 1) return attack(this.ra) >= 1500 && (this.state.lp[0] <= 1000 && this.state.phase === END ||
          this.enemyLink?.targets.some(t => slot(t) === slot(this.ra!)) ||
          this.battlePhase && !this.ownTurn && this.opponentAttack >= this.state.lp[0] + attack(this.ra) ||
          this.state.phase === END && !!this.ra && this.wasSpecialSummoned(this.ra!) &&
            (this.memory.revelation || this.hasGrave(C.darkSpellRegeneration))) ? 755 : BLOCK;
        return this.payRa(this.ra) || attack(this.ra) >= 1500 && (this.state.lp[0] <= 1000 || this.enemyLink) ? 470 : BLOCK;
      case C.obelisk:
        if (index === 0) return 820;
        return open && !this.hasLethal() && this.crushValue() >= 175 &&
          this.board.filter(x => slot(x) !== slot(c) && this.canTributeBody(x) && !isBoss(x)).length >= 2 ? 685 : BLOCK;
      case C.slifer:
        return loc === MZ && (index === 0 || index === 1) ? 820 : BLOCK;
      case C.revivalSkyGod:
        return loc === GY ? this.hasGrave(C.monsterReborn) || this.inDeck(C.monsterReborn) ?
          !this.held(C.monsterReborn) && [...DIVINE].some(id => this.hasGrave(id)) ? 395 : BLOCK : BLOCK : this.skyTiming();
      case C.thunderforce:
        return this.live(C.slifer) && this.foes.some(x => face(x) && this.removal(x, 'destroy') >= 0) ? 675 : BLOCK;
      case C.fistOfFate:
        return this.live(C.obelisk) && this.foes.some(x => face(x) && this.removal(x, 'destroy') >= 0) ? 680 : BLOCK;
      case C.absoluteDivine:
        if (index === 1) return this.enemyField.length && this.board.some(x => GODS.has(x.code)) ? 650 : BLOCK;
        return !this.ownTurn && this.battlePhase && this.space > 0 &&
          this.grave.some(x => (x.code === C.obelisk || x.code === C.slifer) && this.canSpecialCode(x.code)) &&
          this.hand.some(x => typed(x, SPELL | TRAP) && this.cost(x, code) > 0) ? 650 : BLOCK;
      case C.darkSpellRegeneration:
        if (loc === GY) return this.hasGrave(C.ra) && this.access(C.monsterReborn) && this.space > 0 &&
          this.canSpecialCode(C.ra, code) && (this.foes.length || this.hasGrave(C.immortalPhoenix)) ? 660 : BLOCK;
        return !this.ownTurn && this.battlePhase && this.backrowSpace > 0 && this.enemyGrave.some(x => typed(x, SPELL)) ? 560 : BLOCK;
      case C.mirrorArray: {
        if (!open || this.memory.searchLocked) return BLOCK;
        const bodies = [...this.hand, ...this.board.filter(face)].filter(x =>
          typed(x, MONSTER) && !typed(x, XYZ | LINK) && !this.protectsTribute(x) && this.cost(x, code) >= 140);
        const reachable = new Set([0]);
        for (const body of bodies) {
          for (const total of [...reachable]) {
            if (total + level(body) <= 10) reachable.add(total + level(body));
          }
        }
        return reachable.has(10) ? 555 : BLOCK;
      }
      case C.iceBarrier:
        if (loc !== GY) return !this.ownTurn && this.battlePhase && this.opponentAttack > 0 ? 595 : BLOCK;
        return this.iceBarrierScore();
      case C.tremora:
        return this.space > 0 && this.hand.some(x => x.code === C.guardianSlime && this.canSpecialCode(x.code)) ? 650 :
          loc === GY && this.canSpecialCode(code) ? 450 : BLOCK;
      case C.imsety:
        if (loc === HAND) return open && !this.memory.searchLocked && this.inDeck(C.kingsSarcophagus) &&
          this.hand.some(x => slot(x) !== slot(c) && this.cost(x, code) > 0) && this.canSpecialCode(code) ?
          this.coffin && this.hasGrave(code) ? 405 : 695 : BLOCK;
        return loc === MZ && this.foeScore('send') >= 0 ? 740 : BLOCK;
      case C.kingsSarcophagus:
        if (freshSpell) return this.grave.some(x => this.reachableHorus(x)) || this.hand.some(x => HORUS.has(x.code)) ||
          this.wantsHorusBody() && [...HORUS].some(id => this.inDeck(id)) ? 670 : BLOCK;
        if (index === 1) return this.battlePhase && this.foes.length ? 760 : BLOCK;
        return open && this.memory.coffinMills < 4 && this.wantsHorusBody() &&
          this.hand.some(x => this.cost(x, code) >= 100) &&
          [...HORUS].some(id => this.inDeck(id) && !this.hasGrave(id) && this.reachableHorus(printed({
            code: id, controller: 0, location: DECK, sequence: 0,
          }))) ? 615 : BLOCK;
      case C.stone:
        if (freshSpell) return [...HORUS].some(id => this.held(id) || this.hasGrave(id) || this.inDeck(id)) ? 695 : BLOCK;
        if (index === 1) return !this.memory.searchLocked ? 510 : BLOCK;
        return open && !this.memory.searchLocked && [...HORUS].some(id => this.inDeck(id)) ? 595 : BLOCK;
      case C.terraforming:
        return open && !this.memory.searchLocked && this.inDeck(C.stone) && !this.access(C.stone) ? 655 : BLOCK;
      case C.canopic:
        if (loc === GY) return this.backrowSpace > 0 ? 515 : BLOCK;
        return this.enemyLink && this.space > 0 && [...this.grave, ...this.hand].some(x => this.reachableHorus(x)) ? 565 : BLOCK;
      case C.hapi: return this.zone(BANISHED).length + this.grave.length >= 2 ? 565 : BLOCK;
      case C.duamutef: return !this.memory.searchLocked ? 575 : BLOCK;
      case C.qebehsenuef: return this.board.some(x => HORUS.has(x.code)) ? 530 : BLOCK;
      case C.blackFlame:
        if (index === 1) return this.space > 0 && this.canSpecialCode(code) ? 725 : BLOCK;
        return open && this.foeScore('send') >= 0 && [...this.hand, ...this.backrow, ...this.board]
          .some(x => slot(x) !== slot(c) && this.cost(x, code) >= 100) ? 640 : BLOCK;
      case C.eldlich:
        if (loc === HAND) return open && this.foeScore('send', true) >= 0 && this.hand.some(x =>
          typed(x, SPELL | TRAP) && this.cost(x, code) > 0) ? 696 : BLOCK;
        if (loc !== GY || !open || !this.backrow.some(x => this.cost(x, code) > 0)) return BLOCK;
        if (this.reopensBattle()) return 1560;
        if (this.space > 0 && this.canSpecialCode(code)) return 632;
        return !this.held(code) && this.backrow.some(x => (x.code === C.cursedEldland || GOLDEN_LAND.has(x.code)) &&
          this.cost(x, code) > 0) ? 395 : BLOCK;
      case C.scarlet: case C.blackAwakening: case C.whiteDestiny: return this.eldlixirTiming(c);
      case C.conquistador: case C.huaquero: case C.goldenGlorious:
        if (loc === GY) return this.state.phase === END && this.backrowSpace > 0 &&
          [...ELDLIXIR].some(id => this.inDeck(id)) ? 580 : BLOCK;
        if (this.space <= 0 || !this.canSpecialCode(code)) return BLOCK;
        if (this.goldActive && code === C.huaquero && (this.graveDanger() ||
            this.enemyLink && (publicEffectMovesFromGrave(this.enemyLink) ||
              this.enemyLink.location === GY && this.enemyLink.card === C.eldlich))) return 675;
        if (this.goldActive && code === C.conquistador &&
            this.enemyField.some(x => face(x) && this.removal(x, 'destroy') >= 0) &&
            (this.ownTurn || this.threat >= 40 || this.battlePhase || this.state.phase === END)) return 680;
        if (this.goldActive && code === C.goldenGlorious && (this.hasGrave(C.eldlich) || this.hasGrave(C.scarlet))) return 557;
        return this.state.phase === END && !this.ownTurn && !this.board.length ||
          this.battlePhase && !this.ownTurn && this.opponentAttack >= this.state.lp[0] ? 500 : BLOCK;
      case C.cursedEldland:
        if (loc === GY) return this.inDeck(C.eldlich) || [...GOLDEN_LAND].some(id => this.inDeck(id)) ? 605 : BLOCK;
        if (freshSpell) return this.affordable(800) && (this.inDeck(C.eldlich) || [...GOLDEN_LAND].some(id => this.inDeck(id))) ? 645 : BLOCK;
        return this.affordable(800) && !this.memory.searchLocked &&
          (this.inDeck(C.eldlich) || [...GOLDEN_LAND].some(id => this.inDeck(id))) ? 660 : BLOCK;
      case C.eradicator:
      case C.deckDevastation:
        return this.board.some(x => this.virusFodder(x, code) && !isBoss(x)) &&
          (code === C.eradicator ? this.publicEnemyHand >= 2 || this.enemyField.some(x => x.location === SZ) :
            this.publicEnemyHand >= 2 || this.foes.some(x => face(x) && attack(x) <= 1500)) &&
          (!this.ownTurn || this.enemyLink?.targets.some(t => slot(t) === slot(c))) ? 645 : BLOCK;
      case C.rollback:
        if (this.state.lp[0] <= 1000) return BLOCK;
        if (loc === GY) return this.hasGrave(C.revivalSkyGod) && this.skyTiming() > 0 ? 690 :
          this.hasGrave(C.scarlet) && this.eldlixirTiming({ ...c, code: C.scarlet, location: SZ }) > 0 ? 490 :
          [...VIRUSES].some(id => this.hasGrave(id)) && this.publicEnemyHand >= 3 && !this.ownTurn ? 620 : BLOCK;
        return this.enemyGrave.some(x => x.code === C.raigeki && this.foes.length >= 2 || x.code === C.imperm && this.liveThreat) ? 490 : BLOCK;
      case C.heavenlyPrison:
        return loc === HAND && index === 1 ? this.space > 0 && this.canSpecialCode(code) ? 670 : BLOCK :
          this.ownTurn && this.backrow.some(x => !face(x)) && !this.heavenProtected ? 395 : BLOCK;
      case C.foolishBurialGoods:
        return open && (this.inDeck(C.revivalSkyGod) && this.access(C.rollback) ||
          this.inDeck(C.rollback) && (this.access(C.revivalSkyGod) || this.hasGrave(C.revivalSkyGod) || this.inDeck(C.revivalSkyGod)) ||
          this.canReviveGold() && [...GOLDEN_LAND, ...ELDLIXIR].some(id => this.inDeck(id))) ? 525 : BLOCK;
      case C.trapTracks:
        return this.board.some(x => !isBoss(x) && x.destructible !== false) && this.backrowSpace > 0 &&
          (this.inDeck(C.revivalSkyGod) && this.skySetup || this.inDeck(C.scarlet) && this.canReviveGold() && !this.goldActive) ? 550 : BLOCK;
      case C.shuburo: case C.gozuki: return this.zombieEngine(c, index);
      case C.aluber:
        if (loc === MZ) return !this.memory.searchLocked && this.inDeck(C.brandedFusion) ? 740 : BLOCK;
        return this.foes.some(x => this.fieldNegate(x, true) >= 0) && this.canSpecialCode(code) && this.space > 0 ? 535 : BLOCK;
      case C.albaz: return this.albazFusion() ? 705 : BLOCK;
      case C.brandedFusion:
        return open && this.inExtra(C.brigrand) && this.canSpecialCode(C.brigrand) &&
          (this.held(C.albaz) || this.inDeck(C.albaz) || this.live(C.albaz)) &&
          ([...this.hand, ...this.board].some(brigrandMaterial) ||
            [...this.knownMain.keys()].some(id => this.inDeck(id) && (PRINTED[id]?.[1] ?? 0) >= 8)) ? 620 : BLOCK;
      case C.valkyria: return loc === GY && [...DIVINE].some(id => this.inDeck(id)) ? 515 : BLOCK;
      default: return this.interaction(c, index, open);
    }
  }

  private virusFodder(c: Card, virus: number) {
    return face(c) && c.attribute === DARK && attack(c) >= (virus === C.eradicator ? 2500 : 2000);
  }

  private zombieEngine(c: Card, index: number) {
    if (c.code === C.gozuki) return c.location === MZ ? this.inDeck(C.eldlich) && !this.hasGrave(C.eldlich) ? 630 : BLOCK :
      this.held(C.eldlich) && this.canSpecialCode(C.eldlich) && this.space > 0 ? 570 : BLOCK;
    if (index === 1 || index < 0 && c.location === MZ) return this.inDeck(C.eldlich) &&
      (!this.hasGrave(C.eldlich) || !this.held(C.eldlich) && this.ownTurn) ? 645 : BLOCK;
    return index === 2 && this.board.filter(x => face(x) && level(x) === 6).length >= 2 &&
      [C.wallow, C.sheridan].some(id => this.inExtra(id) && this.canSpecialCode(id)) ? 580 : BLOCK;
  }

  private interaction(c: Card, index: number, open: boolean) {
    const e = this.enemyLink;
    const foeBackrow = this.enemyField.filter(x => x.location === SZ);
    switch (c.code) {
      case C.imperm: return this.imperm(c);
      case C.calledBy:
        return this.calledRevival(c) || e && (e.location === HAND || e.location === GY) &&
          this.enemyGrave.some(x => typed(x, MONSTER) && x.code === e.card && this.removalTargetable(x)) ? 490 + this.threat : BLOCK;
      case C.droplet: {
        const cost = [...this.hand, ...this.board, ...this.backrow].some(x => slot(x) !== slot(c) && this.cost(x, c.code) > 0);
        return cost && (this.liveThreat || e?.location === MZ && this.threat >= 35) ? 470 + this.threat : BLOCK;
      }
      case C.judgment: return this.judgmentScore();
      case C.mst: case C.twinTwisters: case C.tornadoDragon: case C.phoenix:
        return this.foeScore('destroy', true, foeBackrow) >= 0 &&
          (this.ownTurn || this.threat >= 55 || this.state.phase === END) &&
          (c.code !== C.twinTwisters && c.code !== C.phoenix || this.hand.length > 1 || c.location === MZ && this.hand.length > 0) ? 565 : BLOCK;
      case C.raigeki:
        return open && this.foeScore('destroy', false, this.foes) >= 0 && !this.hasLethal() ? 710 : BLOCK;
      case C.eclipse:
        return this.foes.filter(x => face(x) && !typed(x, LINK)).length >
          this.board.filter(x => face(x) && !typed(x, LINK)).length && (this.liveThreat || this.battlePhase || this.threat >= 70) ? 540 : BLOCK;
      case C.talents: return open && (!this.memory.searchLocked || this.foes.length || this.publicEnemyHand) ? 605 : BLOCK;
      case C.thrust:
        return open && [C.revivalSkyGod, C.foolishBurialGoods, C.brandedFusion, C.deckDevastation, C.eradicator]
          .some(id => this.inDeck(id) && !this.access(id)) ? 600 : BLOCK;
      case C.hopeHarbinger:
        if (index === 0 || index < 0 && this.enemyLink) return e && this.isSpell(e) && this.threat >= 30 ? 630 + this.threat : BLOCK;
        if (index === 1) return !this.ownTurn && this.battlePhase && this.memory.attacker &&
          attack(c) > attack(this.memory.attacker) ? 645 : BLOCK;
        return c.location === OVERLAY || c.location === GY ? 510 : BLOCK;
      case C.photonLord:
        return e && !this.isSpell(e) && e.location !== SZ && this.threat >= 35 ? 625 + this.threat : BLOCK;
      case C.varudras:
        if (!e && this.varudrasBattleTrigger(c, index) && this.foeScore('destroy') >= 0) return 650;
        return index === 1 && e && this.threat >= 35 ? 700 + this.threat :
          (index === 2 || index === 3) && this.foeScore('destroy') >= 0 ? 650 : BLOCK;
      case C.utopiaLightning: case C.primePhoton: {
        if (index !== (c.code === C.utopiaLightning ? 1 : 0) || this.state.phase !== DAMAGE_CAL) return BLOCK;
        const target = this.battlingOpponent(c);
        const boosted = this.battleAttack(c, target);
        if (boosted <= attack(c)) return BLOCK;
        const power = target ? this.battlePower(target) : 0;
        if (target?.controller === 1 && this.reflects(target)) return BLOCK;
        return boosted > power && (attack(c) <= power || this.ownTurn && (!target || inAttack(target))) ? 665 : BLOCK;
      }
      case C.dingirsu:
        if (index === 1) return this.board.some(x => isBoss(x) && slot(x) !== slot(c)) || this.foes.length ? 650 : BLOCK;
        return this.foeScore('send') >= 0 ? 720 : BLOCK;
      case ZOMBIE_VAMPIRE: return open && !this.memory.zombieOnly && this.space > 0 ? 515 : BLOCK;
      case C.giantTrainer: return open && !this.memory.searchLocked && !this.hasLethal() &&
        (this.state.turn === 1 || this.state.phase === MP2 || !this.attackers.some(x => x.code !== c.code && this.safeBattle(x))) ? 510 : BLOCK;
      case C.garunix: return this.crushValue() > this.board.filter(x => slot(x) !== slot(c)).length * 100 + 100 ? 610 : BLOCK;
      case C.heliopolis: return this.foeScore('destroy') >= 0 && this.hand.some(x => this.cost(x, c.code) >= 100) ? 565 : BLOCK;
      case C.gangaridai: return this.foeScore('destroy', true) >= 0 && !this.hasLethal() ? 605 : BLOCK;
      case C.gustav: return open && (this.state.lp[1] <= 2000 || !this.hasLethal()) ? (this.state.lp[1] <= 2000 ? 1800 : 570) : BLOCK;
      case C.liebe: {
        if (!open || this.state.turn <= 1 || this.state.phase !== MP1 || this.hasLethal()) return BLOCK;
        const projected = { ...c, attack: attack(c) + 2000, overlays: c.overlays?.slice(1) };
        const damage = this.damage([projected]);
        return damage >= this.state.lp[1] ? 1450 : damage > this.damage(this.attackers) ? 705 : BLOCK;
      }
      case C.dora: return e?.targets.some(t => this.board.some(b => slot(b) === slot(t) && isBoss(b))) ? 715 : BLOCK;
      case C.painGainer: return this.foes.filter(x => face(x) && (x.defense ?? 0) <= (c.defense ?? 0)).length >= 2 &&
        this.foeScore('destroy', false, this.foes) >= 0 ? 555 : BLOCK;
      case C.typhon: return this.foeScore('return', false, this.foes) >= 0 ? 580 : BLOCK;
      case C.unicorn: case C.sheridan:
        return this.foeScore(c.code === C.sheridan ? 'send' : 'return', true) >= 0 ? 580 : BLOCK;
      case C.sp:
        return index === 1 ? e && this.foes.some(face) &&
          (this.threat >= 70 || e.targets.some(t => this.board.some(b => slot(b) === slot(t)))) ? 655 : BLOCK :
          this.ownTurn && this.state.phase === MP1 && this.hasLethal() ? BLOCK :
          this.foeScore('banish', true) >= 0 || this.graveDanger() ? 640 : BLOCK;
      case C.ip:
        return !this.ownTurn && this.main && this.board.filter(x => face(x) && !isBoss(x)).length >= 2 &&
          (this.inExtra(C.sp) || this.inExtra(C.unicorn) || this.inExtra(C.avramax)) &&
          (this.threat >= 70 || this.foes.some(face)) ? 535 : BLOCK;
      case C.underworld: return index === 0 ? this.foes.some(face) ? 660 : BLOCK :
        e && publicEffectMovesFromGrave(e) ? 700 : BLOCK;
      case C.chaosAngel: return this.foeScore('banish', true) >= 0 ? 685 : BLOCK;
      case C.utopia:
        return index === 1 ? BLOCK : this.battlePhase && !this.ownTurn && !!this.memory.attacker &&
          attack(this.memory.attacker) >= Math.min(attack(c), this.state.lp[0]) ? 605 : BLOCK;
      case C.exciton:
        return !this.hasLethal() && !this.board.some(x => x.code !== c.code && isBoss(x) && !disabled(x)) &&
          excitonGain(this.state, c) >= 90 ? 620 : BLOCK;
      case C.coralAnemone:
        return index === 0 ? this.space > 0 && this.grave.some(x => x.attribute === WATER && attack(x) <= 1500) ? 545 : BLOCK :
          this.hasGrave(C.coralAnemone) ? 320 : BLOCK;
      case C.brigrand:
        return c.location === GY && this.state.phase === END && index === 0 &&
          this.inDeck(C.albaz) && (!this.memory.searchLocked || this.space > 0 && this.canSpecialCode(C.albaz)) ? 530 : BLOCK;
      case C.eldlichMadLord:
        return this.foes.some(x => face(x) && this.removal(x, 'send', true) >= 0) &&
          this.board.some(x => zombie(x) && !isBoss(x)) ? 640 : BLOCK;
      case C.eldlichFallenAngel:
        if (c.location !== GY || index !== 1) return BLOCK;
        return this.angelRevivalSources().reduce((best, source) => Math.max(best,
          this.taxed(690, source, !this.goldActive)), BLOCK);
      case C.cerberus: return this.foeScore('destroy', true, this.foes) >= 0 && this.hand.length ? 570 : BLOCK;
      case C.wallow: return this.graveDanger() ? 550 : BLOCK;
      case C.savior:
        return this.battlePhase && !!this.memory.attacker && this.inDeck(C.eldlich) ? 570 : BLOCK;
      case C.vampireSucker: return this.memory.searchLocked ? BLOCK : index === 0 && !this.enemyGrave.length ? BLOCK : 435;
      case ZEUS: return index === 2 || zeusReload(this.p.description) ? 610 : zeusWipe(c, this.chains, zeusGain(this.cards, c,
        x => isBoss(x) && !disabled(x) ? 170 : 50) >= 60) ? 690 : BLOCK;
      default: return BLOCK;
    }
  }

  private calledRevival(c: Card) {
    const target = calledRevivalTargetInstance(c, { cards: this.cards, chains: this.chains });
    return target && this.enemyGrave.some(x => slot(x) === slot(target) && this.removalTargetable(x)) ? target : undefined;
  }

  private angelRevivalSources() {
    return this.space > 0 && this.canSpecialCode(C.eldlich)
      ? [this.hasGrave(C.eldlich) ? GY : 0, this.inDeck(C.eldlich) ? DECK : 0].filter(Boolean) : [];
  }

  private angelTribute(c: Card) {
    return c.location === MZ && zombie(c) && c.attribute === LIGHT && (c.controller === 0 || face(c))
      ? c.controller === 1 ? 900 + this.removal(c, 'send') :
        c.code === C.eldlich || isBoss(c) ? 40 - this.keep(c) : 560 - this.keep(c) : BLOCK;
  }

  private isSpell(e: PublicEffect) {
    const type = PRINTED[e.card]?.[0] || this.cards.find(c => c.code === e.card)?.type;
    return type ? !!(type & SPELL) : e.location === SZ;
  }

  private removalTargetable(c: Card) { return c.targetable !== false && publicMonsterTargetable(c, this.context); }

  private specialScore(c: Card) {
    const score = this.specialValue(c);
    const payoff = c.code === C.egyptianGodSlime && ([...GODS].some(id => this.held(id)) || !this.board.some(isBoss)) ||
      c.code === C.gustav && this.state.lp[1] <= 2000 ||
      this.foes.length > 0 && [C.dingirsu, C.underworld, C.typhon, C.chaosAngel].includes(c.code);
    return this.taxed(score, c.location, payoff);
  }

  private specialValue(c: Card) {
    if (!this.ownTurn && this.memory.solving === 0 || !this.canSpecialCode(c.code)) return BLOCK;
    const guarded = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (guarded !== undefined) return guarded;
    if (c.location === GY && HORUS.has(c.code)) {
      return this.coffin && this.reachableHorus(c) && this.space > 0 && (this.wantsHorusBody() || this.state.turn > 1) ?
        710 + attack(c) / 100 : BLOCK;
    }
    if (c.location !== EXTRA) return c.code === C.valkyria && this.space > 0 && this.inDeck(C.slifer) ? 385 : BLOCK;
    if (c.code === C.eldlichFallenAngel) {
      const eldlich = this.hasGrave(C.eldlich) || this.board.some(x => x.code === C.eldlich && face(x));
      return eldlich && !this.live(c.code) && [...this.board, ...this.foes].some(x => this.angelTribute(x) > 0) ? 550 : BLOCK;
    }
    if (c.code === C.egyptianGodSlime) return this.board.some(godSlimeMaterial) && !this.live(c.code) ? 845 : BLOCK;
    if (RANK_EIGHT.has(c.code)) {
      const bodies = this.rankEightBodies();
      if (bodies.length < (c.code === C.giantTrainer ? 3 : 2) ||
          [...GODS].some(code => this.held(code) && this.tributePlan(code).length && this.normalScore(
            printed({ code, controller: 0, location: HAND, sequence: 0 }), 0) > 0)) return BLOCK;
      switch (c.code) {
        case C.hopeHarbinger: return this.trainerPlan() ? BLOCK : 585;
        case C.photonLord: return this.trainerPlan() ? BLOCK : 600;
        case C.dingirsu: return this.foeScore('send') >= 0 ? 715 : BLOCK;
        case ZOMBIE_VAMPIRE: return !this.memory.searchLocked && this.space > 0 && bodies.length >= 2 ? 540 : BLOCK;
        case C.garunix: return this.crushValue() > 225 ? 665 : BLOCK;
        case C.heliopolis: return this.enemyField.length >= 2 && this.hand.some(x => this.cost(x, c.code) >= 100) ? 620 : BLOCK;
        case C.giantTrainer: return !this.memory.searchLocked &&
          (this.state.turn === 1 || this.state.phase === MP2 || !this.attackers.some(x => this.safeBattle(x))) ?
          this.trainerPlan() ? 690 : 545 : BLOCK;
        case C.primePhoton: return this.state.turn > 1 && this.foes.some(x => inAttack(x) && attack(x) >= 3000) ? 590 : BLOCK;
      }
    }
    if (RANK_TEN.has(c.code)) {
      const bodies = this.rankTenBodies();
      if (bodies.length < 2 && !(c.code === C.painGainer && this.board.some(x => (x.rank ?? 0) >= 8 && x.attribute === DARK)))
        return BLOCK;
      if (bodies.some(b => b.code === C.egyptianGodSlime) && [...GODS].some(id => this.held(id))) return BLOCK;
      switch (c.code) {
        case C.varudras: return 591;
        case C.dora: return this.state.turn === 1 || this.foes.some(isBoss) ? 480 : BLOCK;
        case C.gustav: return this.state.lp[1] <= 2000 ? 1700 : this.state.turn > 1 && this.inExtra(C.liebe) ? 525 : BLOCK;
        case C.gangaridai: return this.foeScore('destroy', true) >= 0 ? 585 : BLOCK;
        case C.painGainer: return this.state.turn > 1 && (this.foes.length >= 2 || this.state.lp[1] <= 1500) ? 490 : BLOCK;
      }
    }
    const spare = this.board.filter(x => face(x) && !isBoss(x) && !(HORUS.has(x.code) && this.coffin));
    const spareLevel = (lv: number) => spare.filter(x => level(x) === lv && !typed(x, XYZ | LINK)).length;
    switch (c.code) {
      case C.liebe:
        return this.state.turn > 1 && this.board.some(x => [C.gustav, C.dora, C.gangaridai].some(id => id === x.code)) &&
          (this.state.lp[1] <= 6000 || this.foes.length >= 2) ? 615 : BLOCK;
      case C.typhon:
        return this.state.turn > 1 && this.foes.length && !this.board.some(x => isBoss(x) && !spentInterruption(x)) &&
          (spare.length || this.board.some(x => face(x) && spentInterruption(x))) ? 430 : BLOCK;
      case C.sp:
        return spare.length >= 2 && (this.enemyField.length || this.enemyGrave.length) ? 580 : BLOCK;
      case C.ip:
        return spare.length >= 3 && !this.live(C.ip) && [C.sp, C.unicorn, C.avramax].some(id => this.inExtra(id)) ? 445 : BLOCK;
      case C.underworld:
        return this.foes.some(x => this.reflects(x) || isBoss(x)) && spare.length >= 3 ? 655 : BLOCK;
      case C.phoenix: return spare.length >= 2 && this.hand.length && this.foeScore('destroy', true,
        this.enemyField.filter(x => x.location === SZ)) >= 0 ? 575 : BLOCK;
      case C.cerberus: return spare.length >= 2 && this.hand.length && this.foeScore('destroy', true, this.foes) >= 0 ? 545 : BLOCK;
      case C.unicorn: return spare.length >= 2 && this.hand.length && this.foeScore('return', true) >= 0 ? 570 : BLOCK;
      case C.avramax: return this.state.turn > 1 && spare.length >= 2 && this.foes.some(x => attack(x) > 3000) ? 520 : BLOCK;
      case C.coralAnemone: return spare.filter(x => x.attribute === WATER).length >= 2 &&
        this.grave.some(x => x.code === C.guardianSlime) ? 530 : BLOCK;
      case C.tornadoDragon: return spareLevel(4) >= 2 ? 490 : BLOCK;
      case C.exciton: return spareLevel(4) >= 2 && !this.hasLethal() && excitonGain(this.state, c) >= 90 ? 530 : BLOCK;
      case C.utopia: return this.state.turn > 1 && spareLevel(4) >= 2 && this.inExtra(C.utopiaLightning) &&
        this.foes.some(x => !this.reflects(x) && attack(x) >= 2500) ? 495 : BLOCK;
      case C.utopiaLightning: return this.state.turn > 1 && this.live(C.utopia) &&
        this.foes.some(x => !this.reflects(x) && attack(x) >= 2500) ? 565 : BLOCK;
      case C.sheridan: return spare.length >= 2 && this.enemyField.length ? 565 : BLOCK;
      case C.wallow: return spareLevel(6) >= 2 && this.graveDanger() ? 490 : BLOCK;
      case C.chaosAngel: return spare.length >= 2 && this.enemyField.length ? 630 : BLOCK;
      case C.vampireSucker: return spare.filter(zombie).length >= 2 && this.hasGrave(C.eldlich) ? 550 : BLOCK;
      case C.savior: return this.state.turn > 1 && spare.filter(zombie).length >= 2 && this.foes.length ? 465 : BLOCK;
      case C.linkSpider: return this.state.turn > 1 && spare.some(x => typed(x, TOKEN)) && this.inExtra(C.sp) ? 310 : BLOCK;
      case ZEUS: return this.state.phase === MP2 && this.board.some(x => zeusBase(x) &&
        zeusGain(this.cards, x, y => isBoss(y) && !disabled(y) ? 170 : 50) >= 60) ? 630 : BLOCK;
      default: return BLOCK;
    }
  }

  private setScore(c: Card) {
    if (!this.ownTurn || !this.backrowSpace) return BLOCK;
    if (c.code === C.revivalSkyGod) return this.hasGrave(C.slifer) ? 435 :
      this.held(C.slifer) || this.inDeck(C.slifer) || this.hasGrave(C.rollback) ? 245 : BLOCK;
    if (c.code === C.soulCrossing) return [...GODS].some(id => this.held(id) && this.tributePlan(id, true).length) ? 395 : 205;
    if (c.code === C.imperm) return this.board.length || this.backrow.length ||
      this.choices.some(o => o.label === L.setSpell && o.card?.code !== c.code) ? 280 : BLOCK;
    if (c.code === C.metalReflectSlime) return this.live(C.egyptianGodSlime) ? 140 : 365;
    if (c.code === C.sunGodUnification) return this.ra || this.held(C.ra) || this.access(C.ancientChant) ? 240 : BLOCK;
    if (VIRUSES.has(c.code)) return this.board.some(x => this.virusFodder(x, c.code) && !isBoss(x)) ? 320 : 165;
    if (typed(c, TRAP) || SET_QUICK.has(c.code)) {
      if (this.backrow.some(x => x.code === c.code && !face(x))) return BLOCK;
      return ELDLIXIR.has(c.code) || GOLDEN_LAND.has(c.code) ? 330 : 225;
    }
    return BLOCK;
  }

  private wasSpecialSummoned(c: Card) {
    return this.memory.special.get(slot(c)) === c.code || !!((c.status ?? 0) & 0x40000000);
  }

  private mayAttack(c: Card, withoutEldland = false) {
    return c.code !== C.sphereMode && c.code !== C.metalReflectSlime &&
      (!this.memory.liebeOnly || c.code === C.liebe) &&
      (withoutEldland || !this.live(C.cursedEldland) || zombie(c)) &&
      (!this.cards.some(x => x.location === SZ && x.code === C.trueSunGod && face(x) && !disabled(x)) ||
        c.code === C.ra || !this.wasSpecialSummoned(c));
  }

  private reopensBattle(): boolean {
    return this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 && this.live(C.cursedEldland) &&
      !this.hasLethal() && this.damage(this.board.filter(c => inAttack(c) && !this.memory.attacked.has(slot(c))), this.foes, true) >= this.state.lp[1];
  }

  private get attackers() {
    return this.board.filter(c => inAttack(c) && this.mayAttack(c) && this.remainingAttacks(c) > 0 && attack(c) > 0);
  }

  private remainingAttacks(c: Card): number {
    if (c.code !== C.liebe || disabled(c)) return Number(!this.memory.attacked.has(slot(c)));
    const attacked = this.memory.liebeAttacks.get(slot(c)) ?? 0;
    return attacked < 0 ? 0 : Math.max(0, 1 + (c.overlays?.length ?? 0) - attacked);
  }

  private reflects(c: Card) {
    if (!face(c)) return false;
    return REFLECTORS.has(c.code) && (!disabled(c) || YUBEL_BURN.has(c.code) && this.liveNightmarePain());
  }

  private liveNightmarePain() {
    return this.enemyField.some(c => c.code === 65261141 && face(c) && !disabled(c));
  }

  private battlePower(c: Card) {
    return (c.position ?? ATTACK) & 12 ? c.code && face(c) ? Math.max(0, c.defense ?? 0) : 2000 : attack(c);
  }

  private battleTargets(foes: readonly Card[] = this.foes) {
    const required = this.liveNightmarePain() ? foes.filter(x => face(x) && YUBEL.has(x.code)) : [];
    return (required.length ? required : foes).filter(x => !face(x) || x.code !== C.sphereMode);
  }

  private battlingOpponent(c: Card) {
    const a = this.memory.attacker, d = this.memory.defender;
    const other = a && slot(c) === slot(a) ? d : d && slot(c) === slot(d) ? a : undefined;
    return other && this.cards.find(x => slot(x) === slot(other));
  }

  private battleAttack(c: Card, target?: Card) {
    if (disabled(c)) return attack(c);
    if (c.code === C.utopiaLightning && target && (c.overlays?.length ?? 0) >= 2 &&
        c.overlays?.some(code => UTOPIA_MATERIALS.has(code))) return Math.max(attack(c), 5000);
    if (c.code === C.primePhoton && c.overlays?.length) {
      const totalRanks = [...this.board, ...this.foes].filter(x => face(x) && typed(x, XYZ))
        .reduce((total, x) => total + (x.rank ?? level(x)), 0);
      return attack(c) + totalRanks * 200;
    }
    return attack(c);
  }

  private battleDamage(c: Card, damage: number, target?: Card) {
    if (target && face(target) && !disabled(target) && UNEQUIPPED_MIKANKO.has(target.code)) return 0;
    return c.code === C.primePhoton && !disabled(c) && !c.overlays?.includes(93717133) ? Math.floor(damage / 2) : damage;
  }

  private safeBattleTarget(c: Card, foe: Card) {
    const power = this.battleAttack(c, foe);
    if (this.reflects(foe) || this.liveNightmarePain() && face(foe) && YUBEL.has(foe.code) ||
        !canSafelyAttackTarget({ ...c, attack: power }, [foe], x => ({ ...x, attack: attack(x) }), false, this.context)) return false;
    const difference = power - this.battlePower(foe);
    return difference > 0 || difference === 0 && inAttack(foe) && !isBoss(c) && isBoss(foe);
  }

  private canDirect(c: Card, foes: readonly Card[], replay = false): boolean {
    return !this.memory.noDirectAttacks && !(replay ? this.memory.priorAttack : this.memory.attacked.has(slot(c))) &&
      (!foes.length || !!c.direct && !(this.liveNightmarePain() && foes.some(x => face(x) && YUBEL.has(x.code))));
  }

  private safeBattle(c: Card, replay = false) {
    if (!this.mayAttack(c) || !replay && !this.remainingAttacks(c) || attack(c) === 0) return false;
    return this.canDirect(c, this.foes, replay) || this.battleTargets().some(x => this.safeBattleTarget(c, x));
  }

  private battleLoss(c: Card, target: Card) {
    const power = this.battleAttack(c, target);
    const difference = power - this.battlePower(target);
    const guardian = face(target) && !disabled(target) && target.code === YUBEL_GUARDIAN;
    const pain = this.liveNightmarePain() && face(target) && YUBEL.has(target.code) && inAttack(target);
    const reflected = this.reflects(target) && (guardian || YUBEL_BURN.has(target.code)) ? power :
      this.reflects(target) && !pain ? Math.max(0, difference) : 0;
    const damage = reflected + Math.max(0, -difference) + (pain ? Math.max(0, difference) : 0);
    const lost = guardian || difference <= 0 && inAttack(target);
    return damage + (damage >= this.state.lp[0] ? 100000 : 0) +
      (lost ? (isBoss(c) ? 500 : 100) : 0);
  }

  private attackScore(c: Card, target: Card) {
    const power = this.battleAttack(c, target);
    return this.safeBattleTarget(c, target) ? publicBattleAttackValue({ ...c, attack: power }, target, this.context) +
      (inAttack(target) ? this.battleDamage(c, power - this.battlePower(target), target) / 40 : 0) : BLOCK;
  }

  private damage(attackers: readonly Card[], foes = this.foes, withoutEldland = false): number {
    const group = attackers.filter(c => this.mayAttack(c, withoutEldland) && attack(c) > 0)
      .flatMap(c => Array<Card>(Math.min(this.remainingAttacks(c), Math.max(1, foes.length))).fill(c));
    const masks = group.map(c => group.reduce((mask, another, i) => another === c ? mask | (1 << i) : mask, 0));
    const hits = group.map(c => foes.map(foe => this.safeBattleTarget(c, foe) &&
      face(foe) && foe.destructible !== false && foe.code !== C.sphereMode ?
      (inAttack(foe) ? this.battleDamage(c, this.battleAttack(c, foe) - this.battlePower(foe), foe) : 0) : -1));
    const memo = new Map<number, number>();
    const visit = (unused: number, blockers: number): number => {
      if (!unused) return 0;
      const key = unused * (1 << foes.length) + blockers;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      const remaining = foes.filter((_, i) => blockers & (1 << i));
      const targets = this.battleTargets(remaining);
      let best = 0;
      for (let i = 0; i < group.length; i++) {
        const bit = 1 << i;
        if (!(unused & bit)) continue;
        const c = group[i], swings = unused & masks[i];
        // Multiple available attacks only apply to monsters. A direct attack
        // is a separate line that consumes all of this attacker's swings.
        if ((swings & -swings) !== bit) continue;
        const next = unused ^ bit;
        if (swings === masks[i] && this.canDirect(c, remaining))
          best = Math.max(best, this.battleDamage(c, this.battleAttack(c)) + visit(unused ^ swings, blockers));
        for (let j = 0; j < foes.length; j++) {
          const target = 1 << j;
          if (!(blockers & target) || hits[i][j] < 0 || !targets.includes(foes[j])) continue;
          const suicide = inAttack(foes[j]) && this.battleAttack(c, foes[j]) === this.battlePower(foes[j]);
          best = Math.max(best, hits[i][j] + visit(suicide ? unused ^ swings : next, blockers ^ target));
        }
      }
      memo.set(key, best);
      return best;
    };
    return visit((1 << group.length) - 1, (1 << foes.length) - 1);
  }

  private hasLethal() {
    return this.ownTurn && this.state.turn > 1 && this.damage(this.attackers) >= this.state.lp[1];
  }

  private cannonEffect(ra: Card) {
    if (!this.memory.cannonRa.has(slot(ra)) || ra.code !== C.ra || ra.controller !== 0 || !this.battlePhase) return;
    const attacker = this.memory.attacker, defender = this.memory.defender;
    const attacking = attacker?.code === C.ra && slot(attacker) === slot(ra);
    if (this.state.phase === DAMAGE && attacking) return 'send';
    if (this.state.phase === 0x10 && (attacking || defender && slot(defender) === slot(ra))) return 'boost';
    return undefined;
  }

  private cannonReleases(pool: Card[], min: number, max: number, ra: Card) {
    const target = this.battlingOpponent(ra);
    const direct = !target && this.ownTurn && !this.foes.length && !this.memory.noDirectAttacks;
    const eligible = pool.map((card, index) => ({ card, index, gain: Math.max(0, card.baseAttack ?? attack(card)) }))
      .filter(({ card, gain }) => gain > 0 && card.code !== C.ra && (card.controller === 1 || !isBoss(card)));
    const power = attack(ra);
    const threshold = target ? this.battlePower(target) + 1 : direct ? this.state.lp[1] : Infinity;
    const lethal = target && this.ownTurn && inAttack(target) ? this.battlePower(target) + this.state.lp[1] : threshold;
    if (target && this.ownTurn && this.reflects(target) || power >= lethal) return [];
    const groups: { indices: number[]; power: number; cost: number; otherDamage: number }[] = [];
    const visit = (start: number, indices: number[], boosted: number, cost: number, otherDamage: number) => {
      if (indices.length >= Math.max(1, min)) groups.push({ indices, power: boosted, cost, otherDamage });
      if (indices.length === max) return;
      for (let i = start; i < eligible.length; i++) {
        const { index, card, gain } = eligible[i];
        const lostAttack = direct && this.attackers.some(c => slot(c) === slot(card)) ? attack(card) : 0;
        visit(i + 1, [...indices, index], boosted + gain, cost + Math.max(1, 200 + this.keep(card)), otherDamage + lostAttack);
      }
    };
    visit(0, [], power, 0, 0);
    const directDamage = direct ? power + this.attackers.filter(c => slot(c) !== slot(ra)).reduce((sum, c) => sum + attack(c), 0) : 0;
    const decisive = groups.filter(g => direct ? directDamage < lethal && directDamage + g.power - power - g.otherDamage >= lethal :
      power < lethal && g.power >= lethal);
    const winning = power < threshold ? groups.filter(g => g.power >= threshold) : [];
    return (decisive.length ? decisive : winning).sort((a, b) => a.indices.length - b.indices.length || a.cost - b.cost)[0]?.indices ?? [];
  }

  private blazeFodder() {
    return this.board.filter(c => c.code !== C.ra && this.canTributeBody(c) && !isBoss(c) &&
      !this.memory.attacked.has(slot(c)) && (c.baseAttack ?? attack(c)) > 0);
  }

  private payRa(ra: Card, tributes: readonly Card[] = []) {
    if (!this.ownTurn || this.state.turn === 1 || this.state.phase === MP2 || this.state.phase === END || !this.affordable(100))
      return false;
    const boost = this.state.lp[0] - 100;
    const chant = this.memory.chantBoost && tributes.length ?
      tributes.reduce((sum, c) => sum + Math.max(0, c.baseAttack ?? attack(c)), 0) : 0;
    const payment = new Set(tributes.map(slot));
    const others = this.attackers.filter(c => c.code !== C.ra && !payment.has(slot(c)));
    const foes = this.foes.filter(c => !payment.has(slot(c)));
    const base = Math.max(attack(ra), chant);
    const projectedRa = { ...ra, position: ATTACK, attack: base + boost };
    const natural = this.damage([{ ...projectedRa, attack: base }, ...others], foes);
    if (natural >= this.state.lp[1]) return false;
    if (this.damage([projectedRa, ...others], foes) >= this.state.lp[1] && foes.every(face) &&
        (!this.enemyField.some(x => x.location === SZ && !face(x)) || this.access(C.blazeCannon))) return true;
    const fodder = this.blazeFodder().filter(c => !payment.has(slot(c)));
    const cannonAttack = base + boost + fodder.reduce((sum, c) => sum + (c.baseAttack ?? attack(c)), 0);
    if (this.access(C.blazeCannon) && foes.length > 0 &&
        this.damage([{ ...projectedRa, attack: cannonAttack }], foes) >= this.state.lp[1] && foes.every(face)) return true;
    return this.memory.chantBoost && this.access(C.blazeCannon) && this.access(C.sunGodUnification) &&
      foes.some(c => inAttack(c) && this.safeBattleTarget(projectedRa, c) && this.battlePower(c) > base) &&
      foes.every(c => face(c) && !this.reflects(c)) && this.enemyField.every(c => c.location === MZ);
  }

  private command() {
    if (this.p.opcode === 10 || this.p.opcode === 11) this.memory.tributeSummon = undefined;
    if (!this.choices.length && this.p.opcode === 16 && !this.p.forced)
      return this.decision({ value: -1 }, 'Pass empty native chain');
    const forced = this.choices.filter(x => x.card?.forced);
    const required = forced.length ? forced : this.choices;
    if (this.p.forced && !forced.length && required.some(x => x.label === L.pass)) this.fail('forced chain offers a pass');
    const order = ordered(required, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      const offered = () => c ?? this.fail(`missing card for ${o.label}`);
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.activate: case L.chain: return this.activate(offered(), o.descriptionId ?? (typeof o.card?.description === 'number' ? o.card.description : 0));
        case L.normal: return this.taxed(this.normalScore(offered(), o.descriptionId ?? description(c)), HAND, !!c && DIVINE.has(c.code), true);
        case L.special: return this.specialScore(offered());
        case L.setSpell: return this.setScore(offered());
        case L.setMonster: return !this.board.length && [C.guardianSlime, C.rasDisciple, C.reactorSlime].some(id => id === offered().code) ? 35 : BLOCK;
        case L.repos: return this.ownTurn && this.main && this.state.turn > 1 && !inAttack(offered()) && face(offered()) &&
          this.safeBattle({ ...offered(), position: ATTACK }) ? 440 : BLOCK;
        case L.battle:
          if (!this.ownTurn || this.state.turn === 1 || this.state.phase !== MP1) return BLOCK;
          return this.hasLethal() ? 1500 : this.attackers.some(c => this.safeBattle(c)) ? 380 : BLOCK;
        case L.attack:
          if (!this.safeBattle(offered())) return BLOCK;
          if (this.canDirect(offered(), this.foes)) {
            const damage = this.battleDamage(offered(), this.battleAttack(offered()));
            return damage >= this.state.lp[1] ? 1800 : 210 + damage / 100;
          }
          return 210 + Math.max(...this.battleTargets().map(x => this.attackScore(offered(), x))) - attack(offered()) / 50;
        default: this.fail(`unrecognized native command ${o.label}`);
      }
    });
    let best = order[0]?.item;
    let reason: string | undefined;
    if ((order[0]?.score ?? BLOCK) < 0 && !forced.length && !this.p.forced) {
      if (this.p.opcode === 10 && this.ownTurn && this.battlePhase) {
        best = publicRequiredAttack(this.choices, o => -Math.min(...this.battleTargets().map(x => this.battleLoss(this.detail(o.card!), x))))!;
        if (best) reason = 'Required attack · minimize battle damage and material loss';
      } else if (this.p.opcode === 11 && this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 &&
          !this.choices.some(o => o.label === L.end)) {
        best = this.choices.find(o => o.label === L.battle)!;
        if (best) reason = 'Required battle phase · no end-turn command offered';
      } else {
        this.fail('no scored command or legal pass');
      }
    }
    if (!best) this.fail('no native command choice');
    const c = best.card ? this.detail(best.card) : undefined;
    const { memory } = this;
    if (c && (best.label === L.activate || best.label === L.chain)) {
      const desc = best.descriptionId ?? description(c);
      if (this.isFriendlyCounter(c, desc)) this.fail('counter cannot respond to a friendly activation or summon');
      memory.intent = { kind: 'activate', card: c, description: desc };
      if (c.code === C.calledBy) memory.calledTarget = this.calledRevival(c);
    } else if (c && [L.special, L.normal, L.setMonster].some(label => label === best.label)) {
      memory.intent = { kind: 'summon', card: c, description: best.descriptionId ?? description(c) };
      memory.attacker = undefined;
    } else if (c && best.label === L.attack) {
      memory.intent = { kind: 'attack', card: c, description: 0 };
      memory.priorAttack = memory.attacked.has(slot(c));
      memory.attacker = c;
      memory.defender = undefined;
    } else if (best.label !== L.pass) {
      memory.intent = undefined;
      memory.attacker = undefined;
    }
    reason ??= best.label === L.battle && this.hasLethal() ? 'Battle phase · projected lethal' :
      c ? `${best.label} ${cardName(c.code)}` : best.label;
    return this.decision({ value: best.value }, reason, c?.code);
  }

  private source(): Source {
    const current = this.memory.chains.find(c => c.index === this.memory.solving);
    const last = this.chains.at(-1);
    const pending = this.memory.intent;
    const desc = this.p.description ?? description(this.p.card);
    const explicit = resolvePromptCardCode(this.p) || (desc >= 0x10000 ? artworkCode(desc >>> 4) : 0);
    const from = (link: Chain): Source => ({ code: link.card, description: link.description ?? 0, owner: link.owner });
    if (explicit) {
      const match = [current, last].find(c => c?.card === explicit);
      return { code: explicit, description: desc || match?.description ||
        (pending?.card.code === explicit ? pending.description : 0), owner: match?.owner ?? this.p.card?.controller ?? 0 };
    }
    if (current) return from(current);
    if (pending && pending.kind !== 'attack') return { code: pending.card.code, description: pending.description, owner: 0 };
    if (last) return from(last);
    // The core can queue the summon procedure until after MSG_CHAIN_END.
    if (this.memory.tributeSummon && [14, 15, 20, 26].includes(this.p.opcode))
      return { code: this.memory.tributeSummon.spell, description: desc, owner: 0 };
    return { code: this.memory.hintSource, description: desc, owner: 0 };
  }

  private keep(c: Card): number {
    if (c.code === C.brigrand && c.location === MZ) {
      const protectsAllies = this.memory.fusedBrigrand.has(slot(c)) && this.board.some(x => slot(x) !== slot(c));
      return !face(c) || disabled(c) ? 155 : protectsAllies ? 445 : 285;
    }
    if (c.location === MZ) return isBoss(c) ? 550 + attack(c) / 30 :
      c.code === C.reactorSlime && !this.used(c.code, 1, MZ) ? 150 :
        c.code === C.guardianSlime ? 55 : typed(c, TOKEN) ? 5 : 75 + attack(c) / 30;
    if (c.location === SZ && face(c) && !disabled(c)) {
      if (c.code === C.cursedEldland) return 35;
      if (c.code === C.kingsSarcophagus || c.code === C.stone) return 450;
      if (c.code === C.trueSunGod) return this.ra && this.phoenixReady ? 335 : 145;
      if (c.code === C.millenniumRevelation && this.used(c.code, 0, SZ)) return 50;
    }
    if (c.code === C.revivalSkyGod) return this.hasGrave(C.slifer) ? 390 : 230;
    if (c.code === C.guardianSlime) return this.inExtra(C.egyptianGodSlime) ? 210 : 120;
    if (c.code === C.ancientChant || c.code === C.trueSunGod) return this.hand.filter(x => x.code === c.code).length > 1 ? 60 : 350;
    if (c.code === C.rasDisciple || c.code === C.reactorSlime || c.code === C.imsety && !this.coffin) return 280;
    if (c.code === C.sphereMode) return this.foes.length >= 3 ? 430 : 165;
    if (c.code === C.ra || c.code === C.obelisk) return this.hand.filter(x => x.code === c.code).length > 1 ? 100 : 310;
    if (c.code === C.slifer) return this.access(C.revivalSkyGod) && this.tributePlan(c.code).length === 0 ? 50 : 275;
    if (GENERIC_HANDTRAPS.has(c.code) || SET_QUICK.has(c.code)) return 235;
    if (c.code === C.kingsSarcophagus || c.code === C.stone) return this.coffin ? 75 : 320;
    if (GOLDEN_LAND.has(c.code) || ELDLIXIR.has(c.code)) return 140;
    return c.code ? 130 : 70;
  }

  private protectsTribute(c: Card) {
    return c.location === MZ && (isBoss(c) || this.canTributeBody(c) &&
      [...GODS].some(id => this.held(id) && this.tributePlan(id).some(x => slot(x) === slot(c))));
  }

  private cost(c: Card, source: number): number {
    if (c.controller !== 0) return BLOCK;
    const boss = guardBossCostScore(c, source, isBoss);
    if (c.location === MZ && (isBoss(c) || boss !== undefined && boss < 0))
      return source === C.sp && c.code === C.sp ? 400 : BLOCK;
    if (c.code === C.guardianSlime && (c.location === HAND || c.location === MZ) && !this.memory.searchLocked &&
        [...RA_SUPPORT].some(id => this.inDeck(id))) return 385;
    if (c.code === C.immortalPhoenix && c.location === HAND) return 410;
    if (c.code === C.slifer && c.location === HAND && (this.access(C.revivalSkyGod) || this.inDeck(C.revivalSkyGod) ||
        this.hasGrave(C.rollback)) && this.tributePlan(C.slifer).length === 0) return 430;
    if (c.code === C.ra && source === C.millenniumRevelation && (this.phoenixReady ||
        this.access(C.sunGodUnification) || this.access(C.blazeCannon))) return 395;
    if (c.code === C.eldlich && c.location === HAND && (this.backrow.length || this.access(C.scarlet) ||
        this.access(C.blackAwakening)) && !this.hasGrave(C.eldlich)) return 325;
    if (HORUS.has(c.code) && c.location === HAND && !this.hasGrave(c.code) &&
        (this.coffin || source === C.imsety)) return 360 + attack(c) / 100;
    if (c.code === C.rollback && c.location !== GY && this.hasGrave(C.revivalSkyGod)) return 370;
    if (c.code === C.cursedEldland && c.location === SZ && source === C.eldlich && this.reopensBattle()) return 800;
    if (c.code === C.cursedEldland && c.location === SZ || GOLDEN_LAND.has(c.code) || ELDLIXIR.has(c.code))
      return this.live(C.eldlich) && c.code === C.scarlet && !this.used(c.code, 0, SZ) ? 160 : 300;
    if (c.code === C.rasDisciple && c.location === MZ) return source === C.droplet || source === C.kingsSarcophagus ?
      this.held(C.ra) || this.held(C.obelisk) || this.held(C.slifer) ? 15 : 240 : BLOCK;
    if (source === C.droplet && c.location === SZ && face(c) && !disabled(c) && typed(c, 0x10000) &&
        this.chains.some(e => e.owner === 0 && e.card === c.code && e.sequence === c.sequence)) return 345;
    return 260 - this.keep(c);
  }

  private material(c: Card, source: number, hint: number, allowOpponent = false): number {
    if (source === C.eldlichFallenAngel) return this.angelTribute(c);
    if (c.controller === 1) {
      return (allowOpponent || source === C.underworld) && c.location === MZ ? 900 + this.removal(c, 'send') : BLOCK;
    }
    if (c.location === OVERLAY) {
      if (source === C.utopiaLightning && UTOPIA_MATERIALS.has(c.code) || source === C.primePhoton && c.code === 93717133)
        return 10;
      if (HORUS.has(c.code) && this.coffin && !this.memory.revived.has(c.code) && !this.hasGrave(c.code)) return 395;
      return this.cost(c, source) + 60;
    }
    if (source === C.egyptianGodSlime) return godSlimeMaterial(c) ? 600 + this.cost(c, source) / 5 : BLOCK;
    if (source === C.mirrorArray) return this.protectsTribute(c) ? BLOCK : this.cost(c, source);
    if (GODS.has(source) || source === C.sphereMode) {
      if (!this.canTributeBody(c, source)) return BLOCK;
      if (c.code === C.rasDisciple) return 490;
      if (c.code === C.egyptianGodSlime && face(c) && !disabled(c)) return 300;
      if (HORUS.has(c.code)) return (this.coffin ? 390 : 220) + (source === C.ra && this.memory.chantBoost ?
        Math.max(0, c.baseAttack ?? attack(c)) / 65 : 0);
      if (isBoss(c) && !(c.code === C.eldlich && this.backrow.length)) return BLOCK;
      if (typed(c, TOKEN)) return 395;
      return 415 - this.keep(c) / 2 + (source === C.ra && this.memory.chantBoost ?
        Math.max(0, c.baseAttack ?? attack(c)) / 60 : 0);
    }
    if (VIRUSES.has(source)) return this.virusFodder(c, source) ? 380 - this.keep(c) : BLOCK;
    if (source === C.liebe && typed(c, XYZ) && c.rank === 10) return c.code === C.gustav ? 540 : 390;
    if (source === ZEUS || source === C.painGainer || source === C.typhon || source === C.utopiaLightning) {
      if (typed(c, XYZ)) return 480 - this.keep(c) / 2 + (c.overlays?.length ?? 0) * 90;
    }
    if (source === C.ip || hint === H.link) {
      if (!face(c) || c.code === C.rasDisciple && this.apostleLock) return BLOCK;
      if (isBoss(c)) return BLOCK;
      return 345 - this.keep(c) + (typed(c, TOKEN) ? 95 : 0);
    }
    if (RANK_EIGHT.has(source)) return level(c) === 8 && !typed(c, XYZ | LINK) && !isBoss(c) ?
      430 - this.keep(c) + (HORUS.has(c.code) ? 95 : 0) : BLOCK;
    if (RANK_TEN.has(source)) return level(c) === 10 && !typed(c, XYZ | LINK) ?
      c.code === C.immortalPhoenix ? 435 : c.code === C.eldlich ? 290 :
        c.code === C.egyptianGodSlime ? 135 : isBoss(c) ? BLOCK : 390 - this.keep(c) : BLOCK;
    if (FUSION_SOURCES.has(source)) {
      if (c.code === C.albaz) return 550;
      if (c.location === DECK && c.code === C.eldlich && !this.hasGrave(c.code)) return 760;
      if (c.location === DECK && c.code === C.slifer && !this.hasGrave(c.code) &&
          (this.access(C.revivalSkyGod) || this.inDeck(C.revivalSkyGod))) return 790;
      if (c.location === DECK || c.location === HAND) return 550 + this.cost(c, source);
      return isBoss(c) ? BLOCK : 300 - this.keep(c) / 2;
    }
    if (c.location === MZ && (c.code === C.rasDisciple && hint !== H.xyz || isBoss(c))) return BLOCK;
    return 310 - this.keep(c);
  }

  private search(c: Card, source: number, hint: number) {
    if (c.controller !== 0 && hint !== H.add) return BLOCK;
    const code = c.code;
    if (source === C.trueSunGod || source === C.guardianSlime) {
      if (code === C.sphereMode) return !this.held(code) && this.foes.length >= 3 ? 800 : 160;
      if (code === C.ancientChant) return !this.access(code) && !this.memory.chantTribute ? 735 : 245;
      if (code === C.trueSunGod) return !this.access(code) ? 690 : 220;
      if (code === C.guardianSlime) return !this.held(code) && !this.live(code) && this.inExtra(C.egyptianGodSlime) ? 605 : 255;
      if (code === C.millenniumRevelation) return !this.access(code) &&
        (this.held(C.immortalPhoenix) || this.held(C.ra) && !this.tributePlan(C.ra).length) &&
        (this.inDeck(C.monsterReborn) || this.hasGrave(C.monsterReborn)) ? 645 : 285;
      if (code === C.immortalPhoenix) return !this.held(code) && !this.hasGrave(code) &&
        (this.access(C.millenniumRevelation) || this.coffin || this.held(C.droplet)) ? 615 : 115;
      if (code === C.ra) return !this.held(code) && !this.access(C.ancientChant) && this.tributePlan(code).length ? 675 : 290;
      if (code === C.rasDisciple) return !this.held(code) && this.space >= 3 && this.access(C.ancientChant) ? 648 : 270;
      if (code === C.soulCrossing) return !this.access(code) && this.tributeSpell(code) > 0 ? 780 : 285;
      if (code === C.blazeCannon) return this.ra && (this.foes.length || this.enemyLink) && !this.access(code) ? 748 : 265;
      if (code === C.sunGodUnification) return this.ra && this.state.lp[0] <= 1000 ? 790 : 230;
    }
    if (source === C.ancientChant) return code === C.ra ? 700 + Number(c.location === GY) : BLOCK;
    if (source === C.millenniumRevelation || source === C.revivalSkyGod) return code === C.monsterReborn ? 725 : BLOCK;
    if (source === C.terraforming) return code === C.stone ? 715 : this.keep(c);
    if (source === C.stone || source === C.kingsSarcophagus || source === C.imsety || source === C.hapi || source === C.canopic) {
      if (code === C.kingsSarcophagus) return 740;
      if (HORUS.has(code)) {
        const duplicate = this.hasGrave(code) || this.board.some(x => x.code === code) || this.held(code);
        return (duplicate ? 160 : 540) + attack(c) / 50 + (code === C.imsety && !this.held(code) &&
          (!this.access(C.kingsSarcophagus) || source === C.stone) ? 145 : 0) + (code === C.hapi ? 35 : 0);
      }
    }
    if (source === C.cursedEldland || GOLDEN_LAND.has(source) || ELDLIXIR.has(source) || source === C.trapTracks) {
      if (code === C.eldlich) return this.goldActive || this.held(code) || this.hasGrave(code) ? 420 : 745;
      if (code === C.revivalSkyGod) return this.skySetup && !this.access(code) ? 815 : 430;
      if (code === C.scarlet) return !this.access(code) ? 705 : 400;
      if (code === C.conquistador) return this.enemyField.length > 0 || !this.access(C.huaquero) ? 665 : 530;
      if (code === C.huaquero) return this.graveDanger() ? 695 : 560;
      if (code === C.whiteDestiny) return 595;
      if (code === C.blackAwakening) return 570;
      if (code === C.goldenGlorious) return 545;
    }
    if (source === C.thrust || source === C.heavenlyPrison) {
      if (code === C.revivalSkyGod) return this.skySetup && !this.access(code) ? 815 : 535;
      if (code === C.scarlet) return this.canReviveGold() && !this.goldActive && !this.access(code) ? 650 : 450;
      if (code === C.brandedFusion) return this.inExtra(C.brigrand) && !this.access(code) ? 650 : 430;
      if (code === C.foolishBurialGoods) return this.hasGrave(C.slifer) && this.inDeck(C.revivalSkyGod) && this.inDeck(C.rollback) ? 655 : 490;
      if (VIRUSES.has(code)) return this.board.some(x => this.virusFodder(x, code) && !isBoss(x)) ? 645 : 270;
    }
    if (source === C.iceBarrier) {
      if (code === C.guardianSlime) return this.held(C.tremora) || !this.hasGrave(code) ? 725 : 560;
      if (code === C.tremora) return this.held(C.guardianSlime) ? 730 : 515;
    }
    return this.keep(c);
  }

  private revive(c: Card, source: number) {
    if (ELDLIXIR.has(source) && !this.eldlixirTarget(c, source)) return BLOCK;
    if (source === C.revivalSkyGod) return c.code === C.slifer && c.controller === 0 ? 900 : BLOCK;
    if (source === C.sphereMode || source === C.darkSpellRegeneration) return c.code === C.ra && c.controller === 0 ? 900 : BLOCK;
    if (source === C.immortalPhoenix) return c.code === C.sphereMode && c.controller === 0 ?
      900 + Number(c.location === GY) * 20 + Number(c.location === DECK) * 10 : BLOCK;
    if (source === C.reactorSlime) return c.code === C.metalReflectSlime ?
      800 + Number(c.location === GY) * 20 + Number(c.location === DECK) * 10 : BLOCK;
    if (source === C.rasDisciple) return c.code === C.rasDisciple ? 780 + Number(c.location === DECK) * 10 : BLOCK;
    if (source === C.canopic) return this.reachableHorus(c) ? 700 + attack(c) / 50 : BLOCK;
    if (source === C.brandedFusion || source === C.albaz) return c.code === C.brigrand ? 870 : BLOCK;
    if (source === C.eldlichFallenAngel) {
      return c.controller === 0 && this.canSpecialCode(c.code)
        ? c.code === C.eldlich ? 870 : c.code === C.eldlichMadLord ? 810 : BLOCK : BLOCK;
    }
    if (c.code === C.ra) return source === C.monsterReborn && c.controller === 0 && this.memory.revelation ? 875 : BLOCK;
    if (c.code === C.sphereMode || c.code === C.immortalPhoenix) return BLOCK;
    if (!this.canSpecialCode(c.code, source)) return BLOCK;
    if (c.code === C.slifer) return this.access(C.revivalSkyGod) && source !== C.absoluteDivine ? 145 :
      this.hand.length >= 3 ? 715 : 485;
    if (c.code === C.obelisk) return 635;
    if (c.code === C.eldlich) return ELDLIXIR.has(source) || source === C.eldlich || source === C.shuburo ? 890 : 695;
    if (c.code === C.guardianSlime && c.controller === 0 && this.inExtra(C.egyptianGodSlime)) return 735;
    if (c.code === C.egyptianGodSlime) return 730;
    if (RANK_EIGHT.has(c.code)) return 590;
    return 130 + attack(c) / 15 + Number(isBoss(c)) * 100;
  }

  private sendToGrave(c: Card, source: number) {
    if (source === C.trueSunGod) {
      if (c.code === C.immortalPhoenix && c.location === DECK) return this.hasGrave(c.code) ? 680 : 980;
      if (c.code === C.trueSunGod && c.location === SZ) return this.hasGrave(C.immortalPhoenix) ? 970 : 100;
      if (c.code === C.ra && c.location === MZ) return 695 - attack(c) / 50;
    }
    if (source === C.kingsSarcophagus) return c.location === DECK ? this.search(c, source, H.send) :
      c.controller === 1 ? this.removal(c, 'send') : this.cost(c, source);
    if (source === C.foolishBurialGoods) {
      if (c.code === C.revivalSkyGod) return this.hasGrave(C.rollback) || this.access(C.rollback) ? 880 : 510;
      if (c.code === C.rollback) return this.hasGrave(C.revivalSkyGod) ||
        this.access(C.revivalSkyGod) || this.inDeck(C.revivalSkyGod) && this.hasGrave(C.slifer) ? 835 : 530;
      if (ELDLIXIR.has(c.code) || GOLDEN_LAND.has(c.code)) return 590 + Number(c.code === C.scarlet) * 25;
    }
    if (source === C.cursedEldland) return c.code === C.eldlich && !this.hasGrave(C.eldlich) ? 815 :
      this.search(c, source, H.send) - Number(c.code === C.eldlich) * 320;
    if (source === C.shuburo || source === C.gozuki || source === C.savior) return c.code === C.eldlich && c.location === DECK ?
      870 : this.cost(c, source);
    if (source === C.valkyria && c.code === C.slifer && this.access(C.revivalSkyGod)) return 815;
    if (source === C.iceBarrier) return this.search(c, source, H.send);
    if (source === C.eldlich || source === C.dingirsu || source === C.immortalPhoenix || source === C.imsety ||
        source === C.blackFlame || source === C.darkSpellRegeneration) {
      if (c.controller === 1) return 440 + this.removal(c, 'send', source === C.eldlich);
      if (source === C.darkSpellRegeneration && c.code === C.monsterReborn) return 790;
    }
    return this.cost(c, source);
  }

  private selectScore(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]) {
    const code = source.code;
    const incoming = source.owner === 1;
    const tributeEffect = code === C.soulCrossing || code === C.soulExchange;
    if (hint === H.release && (code === C.blazeCannon || code === C.ra && this.used(C.blazeCannon, -1, SZ))) {
      if (c.code === C.ra || c.controller === 0 && isBoss(c)) return BLOCK;
      return 380 + Math.max(0, c.baseAttack ?? attack(c)) / 20 - this.keep(c) / 2;
    }
    if (material) {
      if (code === C.sunGodUnification) return c.controller === 0 && c.code === C.ra ? 850 - attack(c) / 100 : BLOCK;
      if (code === C.obelisk && effect(code, source.description) === 1) return this.cost(c, code);
      if (incoming && c.controller === 0) return 280 - this.keep(c);
      if (code === C.sphereMode && selected.length && selected.some(x => x.controller !== c.controller)) return BLOCK;
      if (tributeEffect) return this.material(c, this.memory.tributeSummon?.card ?? C.ra, hint, true);
      if (this.p.opcode === 20 && this.memory.tributeSummon?.card === code) return this.material(c, code, hint, true);
      if (FUSION_SOURCES.has(code) && c.location === EXTRA) return this.revive(c, code);
      if (code === C.albaz && c.controller === 1 && c.location === MZ) return 800 + this.removal(c, 'send');
      return this.material(c, code, hint, code === C.sphereMode);
    }
    if (tributeEffect && c.location === HAND && c.controller === 0) return this.normalScore(c, 0, code);
    if (code === C.calledBy && c.location === GY) {
      const target = this.memory.calledTarget;
      if (target && slot(c) === slot(target) && c.code === target.code) return 1500;
    }
    if (code === C.droplet) {
      if (c.controller === 1) return this.fieldNegate(c, false);
      if (slot(c) === slot(this.memory.intent?.card ?? { controller: 2, location: 0, sequence: 0 })) return BLOCK;
      const usedType = selected.some(x => (x.type! & 7) === (c.type! & 7));
      return this.cost(c, code) + (usedType ? 0 : typed(c, MONSTER) ? 80 : 25);
    }
    if (code === C.sp && c.controller === 0 && field(c)) {
      if (effect(C.sp, source.description) !== 1) return BLOCK;
      const protects = this.chains.some(e => e.owner === 1 && e.targets.some(t => slot(t) === slot(c)));
      return protects ? 530 : guardBossCostScore(c, code, isBoss) ?? 170;
    }
    if (code === C.rollback && c.location === GY && hint !== H.summon && typed(c, TRAP)) {
      if (c.controller === 0 && c.code === C.revivalSkyGod && this.skyTiming() > 0) return 940;
      if (c.controller === 0 && c.code === C.scarlet && !this.goldActive && this.canReviveGold()) return 800;
      if (VIRUSES.has(c.code) && this.publicEnemyHand >= 3) return 715;
      return c.controller === 1 && c.code === C.raigeki && this.foes.length >= 2 ? 785 : 100;
    }
    if (hint === H.detach || hint === 532 || c.location === OVERLAY) return this.material(c, code, H.detach);
    if (hint === H.summon || c.location === EXTRA && FUSION_SOURCES.has(code)) return this.revive(c, code);
    if (hint === H.normal) return c.controller === 0 ? this.normalScore(c, 0, tributeEffect ? code : C.soulExchange) : BLOCK;
    if (hint === H.add || hint === H.set || hint === H.recycle && c.location === GY && code !== C.stone)
      return this.search(c, code, hint);
    if (hint === H.discard || hint === H.recycle && c.location === HAND) return this.cost(c, code);
    if (hint === H.send || code === C.eldlich || code === C.dingirsu || code === C.immortalPhoenix ||
        code === C.trueSunGod && (c.location === SZ || c.location === MZ)) return this.sendToGrave(c, code);
    if (hint === H.banish || code === C.huaquero && c.location === GY || code === C.calledBy && c.location === GY ||
        code === C.sp && !field(c)) {
      if (c.controller === 1 && c.location === GY) {
        const sourceMatch = this.enemyLink?.card === c.code || this.chains.some(e => e.owner === 1 && e.card === c.code && e.location === GY);
        return 250 + publicGraveRemovalValue(c, this.context) + Number(sourceMatch) * 340;
      }
      return c.controller === 1 ? 260 + this.removal(c, 'banish', code === C.sp || code === C.chaosAngel) : this.cost(c, code);
    }
    if (hint === H.negate || code === C.imperm || code === C.aluber) return this.fieldNegate(c, true);
    if (hint === H.destroy || hint === H.bounce || hint === H.control || field(c) && c.controller === 1) {
      const mode = hint === H.destroy ? 'destroy' : hint === H.bounce || hint === H.control ? 'return' : 'send';
      if (c.controller === 1) return 250 + this.removal(c, mode, ![C.conquistador, C.typhon, C.garunix].some(id => id === code));
      return c.code === C.cursedEldland || c.code === C.guardianSlime && !isBoss(c) ? 280 : this.cost(c, code) - 200;
    }
    if (code === C.sunGodUnification && c.code === C.ra || code === C.blazeCannon && c.code === C.ra) return 850;
    if (code === C.trapTracks && c.location === MZ || c.location === HAND && c.controller === 0) return this.cost(c, code);
    if (c.location === GY && c.controller === 1) return publicGraveRemovalValue(c, this.context);
    if (c.location === GY && hint !== H.operate) return this.revive(c, code);
    if (c.location === DECK || c.location === EXTRA) return this.search(c, code, hint);
    return incoming && c.controller === 0 ? 250 - this.keep(c) : this.keep(c);
  }

  private selection() {
    const { p, memory } = this;
    if (!p.cards) this.fail('selection has no native card list');
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!integer(min, 0, 63) || !integer(max, p.opcode === 20 ? 0 : min, 255) || selected.length > max)
      this.fail('invalid native selection bounds');
    let source = this.source();
    let hint = integer(p.hint) ? p.hint : memory.hint;
    if (p.opcode === 26 && memory.selection?.min === min && memory.selection.max === max) {
      if (!source.code) source = memory.selection.source;
      if (!hint) hint = memory.selection.hint;
    }
    const explicitEffect = resolvePromptCardCode(p) || p.description;
    if (p.opcode === 15 && !explicitEffect && (hint === H.attack || !hint && !source.code) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, memory.chains.length, min, max, pool) &&
        (memory.intent?.kind === 'attack' || hint === H.attack)) {
      const attacker = memory.attacker;
      const live = attacker && this.board.find(c => slot(c) === slot(attacker) && c.code === attacker.code);
      if (!live) this.fail('attack selection has no live attacker');
      const best = ordered(pool, x => this.attackScore(live, x))[0];
      if (best.score > 0) return this.decision({ indices: [best.index] }, `Battle target ${best.item.code} for ${live.code}`, best.item.code);
      if (p.cancelable) return this.decision({ cancel: true }, 'Cancel unsafe attack target selection', live.code);
      const least = ordered(pool, x => -this.battleLoss(live, x))[0];
      return this.decision({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
    }
    if (hint === H.attack) this.fail('attack-target hint is inconsistent with the native battle window');

    if (source.code === C.brigrand && source.owner === 0) {
      const index = pool.findIndex(c => c.controller === 0 && c.location === DECK && c.code === C.albaz);
      if (p.opcode !== 15 || min !== 1 || max !== 1 || index < 0) this.fail('Brigrand offers no legal Albaz selection');
      return this.decision({ indices: [index] }, 'Select Fallen of Albaz from the Deck', C.albaz);
    }

    if (p.opcode === 15 && source.code === C.blazeCannon && hint === H.operate) {
      const best = ordered(pool, c => c.controller === 0 && c.code === C.ra && c.location === MZ && face(c) ?
        attack(c) + Number(this.memory.attacker?.code === C.ra && slot(c) === slot(this.memory.attacker)) * 10000 : BLOCK)[0];
      if (!best || best.score === BLOCK) this.fail('Blaze Cannon has no eligible Ra');
      memory.cannonTarget = best.item;
      return this.decision({ indices: [best.index] }, 'Grant Blaze Cannon to Ra', C.ra);
    }
    if (p.opcode === 15 && hint === H.release && (source.code === C.blazeCannon || source.code === C.ra && this.battlePhase)) {
      const ra = this.board.find(c => c.code === C.ra && memory.cannonRa.has(slot(c)) &&
        (memory.attacker && slot(c) === slot(memory.attacker) || memory.defender && slot(c) === slot(memory.defender)));
      if (!ra) this.fail('Blaze Cannon release has no participating Ra');
      const indices = this.cannonReleases(pool, min, max, ra);
      const paid = indices.length >= min ? indices : ordered(pool, c => Math.max(0, c.baseAttack ?? attack(c)) - this.keep(c))
        .slice(0, min).map(x => x.index);
      if (paid.length < min) this.fail('Blaze Cannon release has too few native candidates');
      return this.decision({ indices: paid }, 'Release for Blaze Cannon attack boost', C.ra);
    }

    if (p.opcode === 15 && source.code === C.ra && (hint === H.destroy || effect(C.ra, source.description) === 1)) {
      if (min !== 1 || max !== 1) this.fail('invalid Ra destruction selection bounds');
      const best = ordered(pool, c => this.raDestructionValue(c))[0];
      if (best && best.score > 0)
        return this.decision({ indices: [best.index] }, `Ra destroys opposing monster ${best.item.code}`, best.item.code);
      if (p.cancelable) return this.decision({ cancel: true }, 'Decline Ra destruction without an eligible opposing monster', C.ra);
      this.fail('Ra destruction has no eligible opposing monster');
    }

    const tributeEffect = source.code === C.soulCrossing || source.code === C.soulExchange;
    const choosingGod = tributeEffect && pool.length > 0 && pool.every(c => c.location === HAND && c.controller === 0);
    if (source.code === C.sp && source.owner === 0 && effect(C.sp, source.description) !== 1 &&
        expandFieldFirstSelection(p, hint) && !pool.some(c => c.controller === 1 && this.removal(c, 'banish', true) >= 0))
      return this.decision({ cancel: true }, 'Open full S:P target list', C.sp);
    const material = !choosingGod && (p.opcode === 20 || MATERIAL_HINTS.has(hint) ||
      isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES));
    const score = (c: Card) => this.selectScore(c, source, hint, material, selected);
    if (!source.code && !material && !Object.values(H).some(x => x === hint) &&
        ![514, 515, 526, 527, 528, 532, 550, 551, 556, 560, 568, 575].includes(hint) &&
        (pool.length !== min || p.cancelable)) this.fail(`selection has no recognized source or hint ${hint}`);
    const order = ordered(pool, score);
    const best = order[0];
    const reason = `${material ? 'Materials' : 'Selection'} for ${cardName(source.code)} · hint ${hint || 'none'}`;
    if (p.opcode === 26) {
      memory.selection = { source, hint, min, max };
      const wanted = source.code === C.droplet && !material && [...pool, ...selected].every(c => c.controller === 0) ?
        Math.max(min, Math.min(max, this.foes.filter(x => this.fieldNegate(x, false) >= 70).length)) : min;
      if (p.finishable && (selected.length >= wanted || !best || best.score <= 0))
        return this.decision({ cancel: true }, `Finish ${reason}`, source.code);
      if (best && selected.length < max && best.score > BLOCK) {
        if (choosingGod) memory.tributeSummon = { card: best.item.code, spell: source.code };
        return this.decision({ indices: [best.index] }, reason, best.item.code);
      }
      if (p.cancelable) return this.decision({ cancel: true }, `Decline optional ${reason} · preserve board`, source.code);
      if (best && selected.length < max) return this.decision({ indices: [best.index] }, `Required ${reason} · least loss`, best.item.code);
      this.fail('unselect prompt has no legal continuation');
    }
    if (p.opcode === 20) return this.tributeGroup(pool, score, min, max, source);
    if (choosingGod) {
      if (!best) this.fail('tribute effect offers no summon candidate');
      memory.tributeSummon = { card: best.item.code, spell: source.code };
    }
    const extraTargets = source.code === C.rasDisciple || source.code === C.twinTwisters && hint === H.destroy ||
      source.code === C.blazeCannon && material;
    const positive = extraTargets ? order.filter(x => x.score > 0).length : min === 0 && best?.score > 0 ? 1 : 0;
    const count = Math.max(min, Math.min(max, positive));
    if (count > order.length) this.fail('not enough native candidates for selection');
    if (p.cancelable && count > 0 && order[count - 1].score <= BLOCK)
      return this.decision({ cancel: true }, `Decline optional ${reason} · preserve board`, source.code);
    return this.decision({ indices: order.slice(0, count).map(x => x.index) }, reason, order[0]?.item.code);
  }

  private tributeGroup(pool: Card[], score: (c: Card) => number, min: number, max: number, source: Source) {
    type Group = { indices: number[]; score: number; value: number; side: number };
    const sphere = source.code === C.sphereMode || this.memory.tributeSummon?.card === C.sphereMode;
    let groups = new Map<string, Group>([['empty', { indices: [], score: 0, value: 0, side: -1 }]]);
    for (const [i, c] of pool.entries()) {
      if (c.tribute !== undefined && !integer(c.tribute, 0, 255)) this.fail('invalid native tribute weight');
      const next = new Map(groups);
      for (const g of groups.values()) {
        if (g.value >= min || g.indices.length === max || sphere && g.side >= 0 && g.side !== c.controller) continue;
        const value = g.value + (c.tribute ?? 1), paid = g.score + score(c) - 420;
        const indices = [...g.indices, i], side = sphere ? c.controller : -1;
        const key = `${Math.min(value, min)}:${indices.length}:${side}`;
        if (paid > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score: paid, value, side });
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => g.value >= min).sort((a, b) => b.score - a.score ||
      a.indices.length - b.indices.length || a.value - b.value)[0];
    if (!best) this.fail('native tribute pool cannot satisfy release value');
    if (this.p.cancelable && best.indices.some(i => score(pool[i]) <= BLOCK))
      return this.decision({ cancel: true }, 'Decline optional tribute · preserve end board', source.code);
    return this.decision({ indices: best.indices },
      `Tribute ${best.value} for ${cardName(this.memory.tributeSummon?.card ?? source.code)}`, source.code);
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.typhon * 16)
      return this.decision({ value: Number(this.memory.intent?.kind === 'summon' && this.memory.intent.card.code === C.typhon) },
        'Confirm chosen TY-PHON overlay', C.typhon);
    if (this.p.opcode === 13 && this.p.description === ZEUS * 16)
      return this.decision({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', ZEUS);
    const p = this.p, source = this.source();
    const code = source.code, index = effect(code, source.description);
    let yes: boolean;
    if (p.opcode === 30 || p.description === 30 || p.description === 31) {
      const attacker = this.memory.attacker;
      if (!attacker) this.fail('battle continuation has no known attacker');
      const live = this.board.find(c => c.code === attacker.code && slot(c) === slot(attacker));
      yes = Boolean(live && (p.description === 31
        ? this.mayAttack(live) && attack(live) > 0 && this.canDirect(live, this.foes, true)
        : this.safeBattle(live, true)));
    } else if (p.opcode === 12 && source.owner === 0 && code === BORRELSWORD &&
        (source.description === 221 || index === 1)) {
      yes = true;
    } else if (p.opcode === 12 && code === 60465049) {
      yes = true;
    } else if (p.opcode === 12 && code === 3657444) {
      yes = false;
    } else if (p.opcode === 13 && code === C.eldlich && index === 2) {
      yes = this.space > 0 && this.canSpecialCode(C.eldlich) &&
        this.taxed(320, HAND, !this.goldActive || this.hasLethal()) > 0;
    } else if (p.opcode === 13 && code === C.imsety && index === 2) {
      yes = !this.memory.searchLocked && (this.state.counts?.[0]?.[DECK] ?? this.state.counts?.[0]?.deck ?? 2) > 1;
    } else if (p.opcode === 13 && code === C.soulExchange && index === 2) {
      yes = this.ownTurn && this.main && this.hand.some(c => this.normalScore(c, 0, code) > 0 && GODS.has(c.code));
    } else if (p.opcode === 13 && code === C.thunderforce) {
      yes = !this.memory.searchLocked && (this.state.phase === MP2 || this.attackers.length <= 1 || !this.hasLethal());
    } else if (p.opcode === 13 && code === C.fistOfFate && index === 0) {
      yes = this.foeScore('destroy', false, this.enemyField.filter(c => c.location === SZ)) >= 0;
    } else if (p.opcode === 13 && code === C.darkSpellRegeneration && index === 2) {
      yes = this.foeScore('send', false, this.foes) >= 0;
    } else if (p.opcode === 13 && code === C.iceBarrier && index === 1) {
      yes = !this.memory.searchLocked && this.grave.some(c => c.attribute === WATER);
    } else if (p.opcode === 13 && index === 1 && [C.phoenix, C.unicorn, C.cerberus].includes(code)) {
      yes = !this.memory.searchLocked && (this.state.counts?.[0]?.[DECK] ?? 2) > 1;
    } else if (p.opcode === 13 && code === C.heavenlyPrison && index === 2) {
      yes = this.backrowSpace > 0;
    } else if (p.opcode === 13 && code === C.conquistador && index === 2) {
      yes = this.foeScore('destroy', false, this.enemyField.filter(face)) >= 0;
    } else if (p.opcode === 13 && code === C.huaquero && index === 2) {
      yes = this.enemyGrave.length > 0;
    } else if (p.opcode === 13 && code === C.goldenGlorious && index === 3) {
      yes = this.enemyField.some(c => this.removal(c, 'return') >= 0);
    } else if (p.opcode === 13 && code === C.blackFlame && index === 2) {
      yes = this.foeScore('send', false, this.foes) >= 0 &&
        this.foes.length > this.board.filter(c => isBoss(c) && c.code !== C.blackFlame).length + 1;
    } else if (p.opcode === 13 && code === C.varudras && index === 3) {
      yes = this.foeScore('destroy') >= 0;
    } else if (p.opcode === 13 && code === C.shuburo && index === 3) {
      yes = this.hasGrave(C.eldlich) && !this.held(C.eldlich);
    } else if (p.opcode === 13 && code === ZOMBIE_VAMPIRE) {
      yes = this.space > 0;
    } else if (p.opcode === 13 && code === C.dingirsu && p.description === 96) {
      yes = this.board.some(isBoss) || this.coffin;
    } else if (p.opcode === 13 && this.memory.chains.some(c => c.index === this.memory.solving && FUSION_SOURCES.has(c.card))) {
      yes = false; // Prefer the printed fusion materials to substituting a live field body.
    } else {
      const guarded = guardGenericEffectYn(code, source.description, { hasFoeFaceUpMonster: this.foes.some(face),
        hasFoeAnyCard: this.enemyField.length > 0, foeGyLength: this.enemyGrave.length });
      if (guarded !== undefined && !NAMES.has(code) && source.owner === 0) {
        const value = Number(guarded);
        if (this.choices.length && !this.choices.some(c => c.value === value)) this.fail('missing guarded yes/no response');
        return this.decision({ value }, `${guarded ? 'Accept' : 'Decline'} guarded effect ${code}`, code);
      }
      if ((!NAMES.has(code) && !GENERIC_HANDTRAPS.has(code) && code !== ZOMBIE_VAMPIRE && code !== ZEUS) || source.owner !== 0)
        this.fail(`unrecognized yes/no question ${source.description} for ${cardName(code)}`);
      const c = p.card ? this.detail(p.card) : [...this.board, ...this.hand, ...this.backrow, ...this.grave]
        .find(x => x.code === code) ?? printed({ code, controller: 0, location: MZ, sequence: 0 });
      yes = !this.isFriendlyCounter(c, source.description) &&
        (p.forced || c.forced || (code === C.ra && p.opcode === 12 && index !== 1 && !this.cannonEffect(c) ?
          this.payRa(c) : this.activate(c, source.description) > 0));
      if (yes && p.opcode === 12) {
        this.memory.intent = { kind: 'activate', card: c, description: source.description };
        if (c.code === C.calledBy) this.memory.calledTarget = this.calledRevival(c);
      }
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(c => c.value === value)) this.fail('missing native yes/no response');
    const reason = p.description === 31 ? yes ? 'Confirm direct attack' : 'Decline direct attack' :
      p.opcode === 30 || p.description === 30 ? yes ? 'Continue attack replay' : 'Stop unsafe attack replay' :
      code === BORRELSWORD && yes ? 'Accept Borrelsword attack swing' :
      `${yes ? 'Accept' : 'Decline'} ${cardName(code)} effect ${index}`;
    return this.decision({ value }, reason, code || undefined);
  }

  private summonOption(source: Source, describe: (o: Choice) => number): Decision | undefined {
    const options = this.choices.map(describe);
    const { memory } = this;
    const additionalTribute = this.choices.find(o => describe(o) === SUMMON_OPTION.ancientChant);
    if (additionalTribute && options.every(desc =>
        desc === SUMMON_OPTION.ancientChant || desc === SUMMON_OPTION.normal || desc === 0)) {
      const normal = this.choices.find(o => describe(o) === SUMMON_OPTION.normal || describe(o) === 0);
      const chosen = this.memory.normalSummons > 0 ? additionalTribute : normal ?? additionalTribute;
      return this.decision({ value: chosen.value }, chosen === additionalTribute ?
        'Use Ancient Chant additional tribute summon' : 'Use regular tribute summon and retain Ancient Chant', C.ancientChant);
    }
    // The tribute spells grant extra release targets to the printed procedure.
    // The core still offers the God and God Slime descriptions during resolution.
    const printedGod = options.map(desc => desc >>> 4).find(code => GODS.has(code) ?
      options.includes(code * 16 + 2) : code === C.sphereMode &&
        options.some(desc => effect(code, desc) === 0 || effect(code, desc) === 1));
    const god = [printedGod, memory.tributeSummon?.card, source.code].find(code =>
      code !== undefined && (GODS.has(code) || code === C.sphereMode)) ?? 0;
    const tributeSpell = [memory.tributeSummon?.spell, memory.chains.find(c => c.index === memory.solving)?.card, source.code]
      .some(code => code === C.soulCrossing || code === C.soulExchange);
    const slimeTribute = options.includes(SUMMON_OPTION.godSlime);
    if (god || slimeTribute) {
      const eligibleFoes = tributeSpell || god === C.sphereMode ?
        this.foes.filter(c => god === C.sphereMode || !!((c.position ?? ATTACK) & (ATTACK | 8))) : [];
      const ownTributes = this.board.filter(c => this.material(c, god, H.tribute) > BLOCK);
      const useOpponent = eligibleFoes.length > 0 && eligibleFoes.length + ownTributes.length >= 3;
      const order = ordered(this.choices, o => {
        const desc = describe(o);
        if (desc === SUMMON_OPTION.godSlime) return 730;
        if (desc === SUMMON_OPTION.ancientChant) return memory.normalSummons > 0 ? 840 : 550;
        if (god === C.sphereMode) {
          if (effect(god, desc) === 1) return eligibleFoes.length >= 3 ? 1000 : 510;
          if (effect(god, desc) === 0) return 620;
        }
        if (GODS.has(god) && effect(god, desc) === 2 ||
            desc === SUMMON_OPTION.tribute || desc === SUMMON_OPTION.normal) return useOpponent ? 970 : 640;
        if (tributeSpell && (desc === C.soulCrossing * 16 || desc === C.soulExchange * 16)) return useOpponent ? 980 : 630;
        return BLOCK;
      });
      const best = order[0];
      if (best && best.score > BLOCK) {
        const desc = describe(best.item);
        const route = desc === SUMMON_OPTION.godSlime ? 'God Slime as three tributes' :
          desc === SUMMON_OPTION.ancientChant ? 'Ancient Chant additional tribute summon' :
            useOpponent && (god !== C.sphereMode || effect(god, desc) === 1) ?
              'Tribute summon using opposing monsters' : 'Printed tribute summon';
        return this.decision({ value: best.item.value }, route, god || C.egyptianGodSlime);
      }
    }
    if (source.code === C.egyptianGodSlime && !slimeTribute) {
      const release = this.board.some(godSlimeMaterial);
      const best = ordered(this.choices, o => {
        switch (describe(o)) {
          case 0: case SUMMON_OPTION.special: case SUMMON_OPTION.specialAction: return release ? 740 : 480;
          case SUMMON_OPTION.fusion: return 540;
          default: return BLOCK;
        }
      })[0];
      if (best && best.score > BLOCK) return this.decision({ value: best.item.value },
        describe(best.item) === SUMMON_OPTION.fusion ? 'God Slime Fusion Summon' : 'God Slime contact summon', source.code);
    }
    return undefined;
  }

  private virusOption(o: Choice, desc: number) {
    const trap = this.enemyField.filter(c => c.location === SZ && (!face(c) || typed(c, TRAP))).length +
      this.enemyGrave.filter(c => typed(c, TRAP)).length;
    const spell = this.enemyField.filter(c => c.location === SZ && face(c) && typed(c, SPELL)).length +
      this.enemyGrave.filter(c => typed(c, SPELL)).length;
    const index = effect(C.eradicator, desc);
    if (index === 0 || o.label === '魔法卡' || o.label === '魔法') return 350 + spell * 35;
    if (index === 1 || o.label === '陷阱卡' || o.label === '陷阱') return 340 + trap * 35;
    return BLOCK;
  }

  private option() {
    const source = this.source();
    const optionDescription = (o: Choice) => o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : -1);
    const summon = this.summonOption(source, optionDescription);
    if (summon) return summon;
    const decoded = this.choices.map(o => optionDescription(o) >>> 4).find(code => NAMES.has(code));
    const code = source.code || decoded || 0;
    const best = ordered(this.choices, o => {
      const desc = optionDescription(o), index = effect(code, desc);
      switch (code) {
        case C.shuburo: return index === 0 && this.space > 0 ? 800 : BLOCK;
        case C.hapi: return index === 2 ? !this.memory.searchLocked ? 650 : 100 : index === 3 ? 515 : BLOCK;
        case C.photonLord: return index === 2 ? 675 : desc === 1190 ? 480 : BLOCK;
        // CheckActivateEffect calls the copied trap's target function
        // before Rollback itself becomes a chain link.
        case C.rollback: case C.eradicator: return this.virusOption(o, desc);
        case C.dingirsu: return index === 1 ? this.enemyField.length ? 650 : 100 : index === 2 ? 470 : BLOCK;
        case C.sunGodUnification: return index === 0 ? this.ra && this.payRa(this.ra) ? 790 : 100 :
          index === 1 ? 650 : BLOCK;
        case C.talents:
          return index === 0 ? this.memory.searchLocked ? BLOCK : this.hand.length <= 3 ? 650 : 530 :
            index === 1 ? this.foes.some(c => isBoss(c) || attack(c) >= 2500) ? 725 : 475 :
              index === 2 ? this.publicEnemyHand > 0 ? 545 : BLOCK : BLOCK;
        case C.thrust: return desc === 1190 ? 630 : desc === 1153 ? 530 : BLOCK;
        case C.brigrand:
          if (!this.inDeck(C.albaz)) return BLOCK;
          if (desc === 1152) return this.space > 0 && this.canSpecialCode(C.albaz) ? this.albazFusion() ? 690 : 480 : BLOCK;
          return desc === 1190 && !this.memory.searchLocked ? 560 : BLOCK;
        case C.goldenGlorious: return index === 1 ? this.space > 0 && this.goldActive ? 700 : 450 :
          index === 2 ? this.backrowSpace > 0 ? 540 : BLOCK : BLOCK;
        case C.ancientChant:
          return desc === C.ancientChant * 16 + 2 ? this.memory.normalSummons ? 555 : 395 : desc === 1 || desc === 0 ? 520 : BLOCK;
        default: return BLOCK;
      }
    })[0];
    if (!best || (best.score <= BLOCK && this.choices.length !== 1)) this.fail(`unrecognized options for ${cardName(code)}`);
    return this.decision({ value: best.item.value }, `Option ${optionDescription(best.item)} for ${cardName(code)}`, code);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.detail(this.p.card) : printed({ code, controller: 0, location: MZ, sequence: 0 });
    if (!this.choices.length || this.choices.some(o => ![1, 2, 4, 8].includes(o.value))) this.fail('invalid native position');
    const allowedAttack = this.ownTurn && this.state.turn > 1 && this.state.phase !== MP2 &&
      (code === C.ra || !this.live(C.trueSunGod));
    const position = code === C.guardianSlime || code === C.metalReflectSlime || code === C.sphereMode ? DEFENSE :
      code === C.ra && this.source().code === C.sphereMode ? ATTACK :
        publicBattlePosition({ ...c, attack: code === C.slifer ? Math.max(attack(c), this.hand.length * 1000) : attack(c) },
          this.cards, allowedAttack);
    const preferences = position === DEFENSE ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2];
    const value = preferences.find(pos => this.choices.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal native position');
    return this.decision({ value }, `Position ${value} for ${cardName(code)}`, code);
  }

  private places() {
    const pool = this.p.places, count = this.p.count || 1;
    if (!Array.isArray(pool) || !integer(count, 1, pool.length) || pool.some(x => !x || !integer(x.controller, 0, 1) ||
      x.location !== MZ && x.location !== SZ || !integer(x.sequence, 0, x.location === MZ ? 6 : 7)) ||
      new Set(pool.map(slot)).size !== pool.length) this.fail('invalid native place selection');
    const order = ordered(pool, x => {
      const center = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 30 + center;
      if (x.controller === 0 && x.location === SZ && this.memory.impermColumns.has(x.sequence)) return -1000;
      const opposingSet = this.enemyField.some(c => c.location === SZ && c.sequence === 4 - x.sequence && !face(c));
      return Number(x.controller === 0) * 100 + (x.location === MZ ? Number(x.sequence < 5) * 15 : opposingSet ? -20 : 10) + center;
    });
    return this.decision({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} zone(s)`);
  }

  private sum() {
    const { cards, mandatory = [], target, mode = 0, min = 0 } = this.p;
    if (!cards || !integer(mode, 0, 1) || !integer(target, 1) || !integer(min, 0, 63))
      this.fail('invalid native material sum');
    const max = Math.min(63 - mandatory.length, mode ? cards.length : this.p.max || cards.length);
    if (!integer(max, 0, 63)) this.fail('invalid native material sum bounds');
    const source = this.source().code;
    type Group = { indices: number[]; score: number; total: number; floor: number; least: number };
    let groups = new Map<string, Group>([['empty', { indices: [], score: 0, total: 0, floor: 0, least: Infinity }]]);
    for (const [i, offered] of [...mandatory, ...cards].entries()) {
      if (!integer(offered.parameter)) this.fail('missing native material sum parameter');
      const fixed = i < mandatory.length, card = this.detail(offered);
      const low = offered.parameter & 0x80000000 ? offered.parameter & 0x7fffffff : offered.parameter & 0xffff;
      const high = offered.parameter & 0x80000000 ? low : (offered.parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length === max) continue;
        for (const value of mode ? [Math.max(low, high)] : new Set([low, high])) {
          const total = g.total + value, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if ((!mode && total > target) || (mode && floor - least >= target)) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const score = g.score + (fixed ? 0 : this.material(card, source, H.synchro));
          const key = mode ? `${indices.length}:${total}:${floor}:${least}` : `${indices.length}:${total}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score, total, floor, least });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for sum ${target}`);
    return this.decision({ indices: best.indices }, `Material sum ${target} for ${cardName(source)}`, source);
  }

  private sort() {
    if (!this.p.cards?.length) this.fail('native sort has no candidates');
    const source = this.source().code;
    const order = ordered(this.p.cards.map(c => this.detail(c)), c => this.p.opcode === 25 ? this.search(c, source, H.add) :
      c.code === C.guardianSlime || c.code === C.aluber ? 450 : c.code === C.immortalPhoenix || c.code === C.slifer ? 300 :
        this.keep(c));
    return this.decision({ indices: order.map(c => c.index) }, this.p.opcode === 21 ?
      'Order simultaneous effects · preserve engine search' : 'Order cards by continuation value', source);
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards?.length || !integer(count, 0, 0xffff) || cards.some(c => !integer(c.available, 0, 0xffff)))
      this.fail('invalid native counter allocation');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const c of ordered(cards.map(c => this.detail(c)), c => c.controller === 1 ?
      250 + this.removal(c, 'send') : 180 - this.keep(c))) {
      counts[c.index] = Math.min(remaining, c.item.available!);
      remaining -= counts[c.index];
    }
    if (remaining) this.fail('native counter capacity is insufficient');
    return this.decision({ counts }, `Allocate ${count} counters`);
  }

  private flags() {
    const count = this.p.count ?? 1, key = this.p.opcode === 140 ? 'race' : 'attribute';
    if (!integer(count, 1, this.choices.length) || this.choices.some(o => o.value <= 0 || (o.value & (o.value - 1)) !== 0))
      this.fail('invalid native attribute or race selection');
    const best = ordered(this.choices, o => this.foes.filter(x => face(x) && !!((x[key] ?? 0) & o.value)).length * 100);
    return this.decision({ indices: best.slice(0, count).map(o => o.index) }, `Declare ${key}`);
  }

  answer() {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([this.p.cards, this.p.selected, this.p.mandatory].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || this.p.card && !validCard(this.p.card))
      this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(o => !o || !integer(o.value, -0x80000000) ||
      typeof o.label !== 'string' || o.card && !validCard(o.card)) ||
      new Set(this.choices.map(o => o.value)).size !== this.choices.length) this.fail('malformed native choices');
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
        if (!this.choices.some(o => o.value === 2)) this.fail('missing native rock-paper-scissors response');
        return this.decision({ value: 2 }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.flags();
      case 143: {
        const best = ordered(this.choices, o => this.foes.filter(x => face(x) && level(x) === Number(o.label)).length)[0];
        if (!best) this.fail('missing native number options');
        return this.decision({ value: best.item.value }, `Declare number ${best.item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }
}

export class EgyptianGodsPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: EgyptianGodsDeck;
  private readonly memory = new Observation();
  private readonly trace: Array<Omit<Decision, 'answer'> & { turn: number; opcode: number }> = [];
  private decisions = 0;

  constructor(deck: EgyptianGodsDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff))))
      throw new Error('EgyptianGodsPilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x)))
      throw new Error('EgyptianGodsPilot: invalid visible native state');
    if (!state.prompt) return null;
    const { announceCards: _catalog, ...prompt } = state.prompt as Prompt & { announceCards?: unknown };
    const view = artworkView({ ...state, prompt });
    this.memory.observe(view, history);
    if (view.prompt.opcode !== 26) this.memory.selection = undefined;
    const out = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt, this.memory, this.deck).answer();
    this.decisions++;
    this.trace.push({ code: out.code, reason: out.reason, turn: view.turn, opcode: view.prompt.opcode });
    if (this.trace.length > 32) this.trace.shift();
    return out;
  }

  status() {
    const m = this.memory;
    return {
      program: 'egyptiangods' as const,
      turn: m.turn,
      decisions: this.decisions,
      locks: { divineOnly: m.divineOnly, zombieOnly: m.zombieOnly, fusionOnly: m.fusionOnly, waterOnly: m.waterLocked,
        search: m.searchLocked, soulCrossingUntil: m.crossedUntil, nonDivineEffectsRemaining: Math.max(0, m.crossRemaining) },
      tribute: { normalSummons: m.normalSummons, chantAdditional: m.chantTribute, chantBoost: m.chantBoost },
      terminals: {
        godSlime: C.egyptianGodSlime, gods: [...GODS], rankEight: [...RANK_EIGHT].filter(code => this.deck.extra.includes(code)),
        skyGod: C.revivalSkyGod, goldenLand: [C.scarlet, ...GOLDEN_LAND],
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
