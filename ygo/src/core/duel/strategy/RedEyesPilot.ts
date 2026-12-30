import { CardPolicy } from './SharedCardPolicy.ts';
import { zeusBase, zeusMaterial, zeusGain, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRemovalWindowValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectRevivesFromGrave, publicEffectSpecialSummons, publicFieldEffectAlreadyNegated,
  publicFieldEffectResponseValue, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import {
  additionalHandTrapScore, boardSpellScore, calledEffectTarget, calledRevivalTarget, drawHandTrapScore,
  drawInterruptionCounterTarget, expandFieldFirstSelection, isDrawTax, namedStarterProtection, standardHandTrapScore,
} from './SharedUtilityPolicy.ts';

export const REDEYES_CARDS = {
  faimena: 1498449, // 星辰炮手 宝瓶魔
  ultimateSlayer: 2263869, // 月女神之镞
  oneForOne: 2295440, // 一对一
  horn: 5431722, // 星辰的吼炎
  ketu: 6153210, // 计都星辰
  redEyesFusion: 6172122, // 真红眼融合
  druis: 6637331, // 深渊之兽 德鲁伊鳞虫
  dharc: 8264361, // 暗影之暗灵使 达克
  imperm: 10045474, // 无限泡影
  ash: 14558127, // 灰流丽
  timeEngine: 15216188, // 时间机械-时间引擎
  evenly: 15693423, // 颉颃胜负
  overblack: 17242022, // 真红眼超越黑龙
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  slash: 21140872, // 真红眼黑刃龙
  dracossack: 22110647, // 幻兽机 哥萨克龙
  limiter: 23171610, // 限制解除
  maxx: 23434538, // 增殖的G
  calledBy: 24224830, // 墓穴的指名者
  spheres: 24361622, // 天球之圣刻印
  mausoleum: 24382602, // 光之灵堂
  talents: 25311006, // 三战之才
  chocolat: 26435595, // 圣菓使 考维曲天使
  nibiru: 27204311, // 原始生命态 尼比鲁
  metalzoa: 27268998, // 钢铁恶魔兽灵X
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  blackMeteor: 27657173, // 真红眼黑星龙
  flameSwordsman: 27704731, // 钢炎之剑士
  drill: 29095457, // 原石的穿光
  illusionist: 29157292, // 钢铁幻想师
  sp: 29301450, // S：P小夜骑士
  meteorBlack: 30086349, // 流星龙 流星黑龙
  eater: 30350202, // 凶征龙-食龙
  riseheart: 31149212, // 俱舍怒威族·莱斯哈特
  rahu: 32548318, // 罗睺星辰
  lubellion: 32731036, // 深渊之兽 赫界龙
  fenrir: 32909498, // 俱舍怒威族·芬里尔狼
  gulamel: 33760966, // 星辰爪龙 巨蟹摩羯龙魔
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  rebirth: 34090915, // 复烙印
  theosis: 34447918, // 六世坏他化自在天
  dragoon: 37818794, // 超魔导龙骑士-真红眼龙骑士
  unicorn: 38342335, // 梦幻崩影·独角兽
  volnigesh: 38694052, // 黑熔龙骑 沃尔尼吉斯
  timeWizard: 40235813, // 时间黑魔术师
  millennium: 41578483, // 千年眼纳祭神
  linkuriboh: 41999284, // 连接栗子球
  spirit: 42097666, // 青色眼睛的精灵
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  undead: 43355214, // 不死的大军团
  doubleSummon: 43422537, // 二重召唤
  flare: 44405066, // 真红眼钢炎龙
  rebellion: 45627618, // 霸王黑龙 异色眼叛逆龙
  selene: 45819647, // 神圣魔皇后 塞勒涅
  metamorphosis: 46411259, // 突然变异
  darkMagician: 46986414, // 黑魔术师
  soldier: 49202162, // 混沌之战士 混沌战士
  blizzard: 51706604, // 雪暴
  happiness: 51822687, // 历练纯爱妖精·幸福妖精
  fiendBeast: 53753697, // 恶魔兽 恶魔兽灵
  darkRuler: 54693926, // 冥王结界波
  malefic: 55343236, // 罪 真红眼黑龙
  lode: 56506740, // 原石的皇脉
  beryl: 63198739, // 原石龙 变种绿柱石龙
  crossout: 65681983, // 抹杀之指名者
  ip: 65741786, // I：P百变莱娜
  blackStone: 66574418, // 传说的黑石
  kashtiraUnicorn: 68304193, // 俱舍怒威族·独角兽
  birth: 69540484, // 俱舍怒威族的停泊地
  lucias: 70871153, // 星辰龙 狮子龙
  planet: 71832012, // 六世坏-天魔世界
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  striker: 73539069, // 主动撞针龙
  terraforming: 73628505, // 星球改造
  belle: 73642296, // 屋敷童
  redEyes: 74677422, // 真红眼黑龙
  redEyesAlt: 74677424, // 真红眼黑龙
  urglua: 75003700, // 星辰枪手 巨蟹魔
  giltia: 77406972, // 魔导骑士 基尔提亚-灵魂之枪
  darkArmed: 78144171, // 击灭龙 暗黑武装
  arthall: 79755671, // 星辰法宫 狮子宝瓶龙魔
  bigEye: 80117527, // No.11 巨眼
  sting: 80208225, // 星辰的刺毒
  fullmetal: 80870883, // 真红眼黑重钢龙
  evilDragon: 81476402, // 邪恶龙 邪恶骑士龙
  fissure: 81674782, // 次元的裂缝
  metalClaw: 83711531, // 真红眼钢爪龙
  prosperity: 84211599, // 金满而谦虚之壶
  accesscode: 86066372, // 访问码语者
  leftArm: 86541496, // 左腕的代偿
  redmd: 88264978, // 真红眼暗钢龙
  maxMetalmorph: 89812483, // 金属化·强化反射装甲
  sealedKnight: 89851827, // 圣秘之龙骑士
  zeus: 90448279, // 天霆号 阿宙斯
  flameMetalmorph: 91152455, // 金属化·钢炎装甲
  insight: 92353449, // 真红眼看破
  roar: 92501449, // 原石的鸣狞
  typhon: 93039339, // 灾厄之星 提·丰
  malong: 93125329, // 金云兽-马龙
  blackMetal: 93969023, // 黑钢龙
  droll: 94145021, // 小丑与锁鸟
  anima: 94259633, // 纳祭之魔·阿尼玛
  incoming: 94661166, // 迫近的机械
  veiler: 97268402, // 效果遮蒙者
  goddess: 98127546, // 闭锁世界的冥神
  overlord: 98452268, // 霸王黑龙 异色眼叛逆龙-霸王
  linkSpider: 98978921, // 连接蜘蛛
  primiteFusion: 99161253, // 原石融合
} as const;

// Optional Xyz for configurations with a different Extra Deck.
const ARISE_HEART = 48626373;
const BARONNE = 84815190;
const NIGHTMARE_PAIN = 65261141;
const C = Object.fromEntries(Object.entries(REDEYES_CARDS).map(([key, code]) => [key, artworkCode(code)])) as
  Record<keyof typeof REDEYES_CARDS, number>;

// Printed facts for native prompts that carry only a passcode and address.
const PRINTED: Readonly<Partial<Record<number, readonly [number, number, number, number, number, number]>>> = {
  [C.faimena]: [0x21, 5, 1300, 2500, 2, 2],
  [C.ultimateSlayer]: [0x2, 0, 0, 0, 0, 0],
  [C.oneForOne]: [0x2, 0, 0, 0, 0, 0],
  [C.horn]: [0x4, 0, 0, 0, 0, 0],
  [C.ketu]: [0x2, 0, 0, 0, 0, 0],
  [C.redEyesFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.druis]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.dharc]: [0x4000021, 2, 1850, 5, 2, 32],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.timeEngine]: [0x4, 0, 0, 0, 0, 0],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.overblack]: [0x61, 9, 3400, 3000, 8192, 32],
  [C.duster]: [0x2, 0, 0, 0, 0, 0],
  [C.slash]: [0x61, 7, 2800, 2400, 8192, 32],
  [C.dracossack]: [0x800021, 7, 2600, 2200, 32, 8],
  [C.limiter]: [0x10002, 0, 0, 0, 0, 0],
  [C.maxx]: [0x21, 2, 500, 200, 2048, 1],
  [C.calledBy]: [0x10002, 0, 0, 0, 0, 0],
  [C.spheres]: [0x4000021, 2, 0, 5, 8192, 16],
  [C.mausoleum]: [0x80002, 0, 0, 0, 0, 0],
  [C.talents]: [0x2, 0, 0, 0, 0, 0],
  [C.chocolat]: [0x1000061, 5, 1700, 700, 4, 32],
  [C.nibiru]: [0x21, 11, 3000, 600, 256, 16],
  [C.metalzoa]: [0x2000021, 8, 3000, 2300, 32, 32],
  [C.disPater]: [0x2021, 10, 3500, 3500, 8192, 32],
  [C.blackMeteor]: [0x21, 6, 2000, 2000, 8192, 32],
  [C.flameSwordsman]: [0x2000021, 6, 2500, 1600, 32, 4],
  [C.drill]: [0x10002, 0, 0, 0, 0, 0],
  [C.illusionist]: [0x21, 1, 0, 0, 2, 16],
  [C.sp]: [0x4000021, 2, 1600, 40, 1, 32],
  [C.meteorBlack]: [0x61, 8, 3500, 2000, 8192, 32],
  [C.eater]: [0x800021, 7, 2700, 1900, 8192, 32],
  [C.riseheart]: [0x21, 4, 1500, 2100, 1, 4],
  [C.rahu]: [0x2, 0, 0, 0, 0, 0],
  [C.lubellion]: [0x2000021, 8, 2500, 3000, 8192, 16],
  [C.fenrir]: [0x21, 7, 2400, 2400, 1048576, 1],
  [C.gulamel]: [0x61, 8, 3000, 2500, 8192, 1],
  [C.magnamhut]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.rebirth]: [0x20002, 0, 0, 0, 0, 0],
  [C.theosis]: [0x2, 0, 0, 0, 0, 0],
  [C.dragoon]: [0x61, 8, 3000, 2500, 2, 32],
  [C.unicorn]: [0x4000021, 3, 2200, 42, 8, 32],
  [C.volnigesh]: [0x800021, 7, 2500, 2100, 8192, 32],
  [C.timeWizard]: [0x10002, 0, 0, 0, 0, 0],
  [C.millennium]: [0x61, 1, 0, 0, 2, 32],
  [C.linkuriboh]: [0x4000021, 1, 300, 2, 16777216, 32],
  [C.spirit]: [0x4000021, 1, 300, 1, 8192, 16],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.undead]: [0x800021, 7, 2700, 0, 16, 32],
  [C.doubleSummon]: [0x2, 0, 0, 0, 0, 0],
  [C.flare]: [0x800021, 7, 2800, 2400, 8192, 32],
  [C.rebellion]: [0x1800021, 7, 3000, 2500, 8192, 32],
  [C.selene]: [0x4000021, 3, 1850, 7, 2, 16],
  [C.metamorphosis]: [0x2, 0, 0, 0, 0, 0],
  [C.darkMagician]: [0x11, 7, 2500, 2100, 2, 32],
  [C.soldier]: [0x4000021, 3, 3000, 133, 1, 1],
  [C.blizzard]: [0x10002, 0, 0, 0, 0, 0],
  [C.happiness]: [0x800021, 7, 2500, 1100, 4, 16],
  [C.fiendBeast]: [0x21, 7, 2600, 1900, 8, 32],
  [C.darkRuler]: [0x2, 0, 0, 0, 0, 0],
  [C.malefic]: [0x2000021, 7, 2400, 2000, 8192, 32],
  [C.lode]: [0x20002, 0, 0, 0, 0, 0],
  [C.beryl]: [0x21, 4, 1600, 0, 8192, 1],
  [C.crossout]: [0x10002, 0, 0, 0, 0, 0],
  [C.ip]: [0x4000021, 2, 800, 5, 16777216, 32],
  [C.blackStone]: [0x21, 1, 0, 0, 8192, 32],
  [C.kashtiraUnicorn]: [0x21, 7, 2500, 2100, 1048576, 8],
  [C.birth]: [0x20002, 0, 0, 0, 0, 0],
  [C.lucias]: [0x21, 6, 2400, 1000, 8192, 4],
  [C.planet]: [0x80002, 0, 0, 0, 0, 0],
  [C.baldrake]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.striker]: [0x4000021, 1, 1000, 8, 8192, 32],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.belle]: [0x1021, 3, 0, 1800, 16, 1],
  [C.redEyes]: [0x11, 7, 2400, 2000, 8192, 32],
  [C.urglua]: [0x21, 4, 1800, 700, 2, 1],
  [C.giltia]: [0x21, 5, 1850, 1500, 1, 16],
  [C.darkArmed]: [0x800021, 7, 2800, 1000, 8192, 32],
  [C.arthall]: [0x61, 7, 2800, 2300, 2, 2],
  [C.bigEye]: [0x800021, 7, 2600, 2000, 2, 32],
  [C.sting]: [0x4, 0, 0, 0, 0, 0],
  [C.fullmetal]: [0x2000021, 8, 3400, 2400, 32, 32],
  [C.evilDragon]: [0x21, 7, 2350, 2400, 8192, 32],
  [C.fissure]: [0x20002, 0, 0, 0, 0, 0],
  [C.metalClaw]: [0x21, 7, 2400, 2000, 8192, 32],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.accesscode]: [0x4000021, 4, 2300, 170, 16777216, 32],
  [C.leftArm]: [0x2, 0, 0, 0, 0, 0],
  [C.redmd]: [0x21, 10, 2800, 2400, 8192, 32],
  [C.maxMetalmorph]: [0x4, 0, 0, 0, 0, 0],
  [C.sealedKnight]: [0x61, 8, 3000, 1500, 8192, 16],
  [C.zeus]: [0x800021, 12, 3000, 3000, 32, 16],
  [C.flameMetalmorph]: [0x4, 0, 0, 0, 0, 0],
  [C.insight]: [0x2, 0, 0, 0, 0, 0],
  [C.roar]: [0x10002, 0, 0, 0, 0, 0],
  [C.typhon]: [0x800021, 12, 2900, 2900, 8, 32],
  [C.malong]: [0x3021, 6, 2200, 1000, 8192, 16],
  [C.blackMetal]: [0x21, 1, 600, 600, 8192, 32],
  [C.droll]: [0x21, 1, 0, 0, 2, 8],
  [C.anima]: [0x4000021, 1, 0, 128, 2, 32],
  [C.incoming]: [0x2, 0, 0, 0, 0, 0],
  [C.veiler]: [0x1021, 1, 0, 0, 2, 16],
  [C.goddess]: [0x4000021, 5, 3000, 422, 8, 16],
  [C.overlord]: [0x1800021, 7, 3000, 2500, 8192, 32],
  [C.linkSpider]: [0x4000021, 1, 1000, 2, 16777216, 1],
  [C.primiteFusion]: [0x2, 0, 0, 0, 0, 0],
  [ARISE_HEART]: [0x800021, 7, 3000, 3000, 32, 32],
  [BARONNE]: [0x2021, 10, 3000, 2400, 1, 8],
  [NIGHTMARE_PAIN]: [0x20002, 0, 0, 0, 0, 0],
};

export type RedEyesDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };

type Card = GuardrailCard & {
  alias?: number; race?: number; attribute?: number; status?: number; overlays?: number[];
  direct?: boolean; forced?: boolean; flag?: number; description?: number; tribute?: number; parameter?: number;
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
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc?: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[]; activationNegated?: boolean };
type Source = { code: number; desc: number; hostile: boolean };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40;
const SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const DRAGON = 8192, SPELLCASTER = 2, FIEND = 8, WARRIOR = 1, MACHINE = 32, DARK = 32, LIGHT = 16;
const STANDBY = 2, MP1 = 4, MP2 = 0x100, END = 0x200, BLOCK = -10000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, normal: 508, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, equip: 518, detach: 519, replace: 521, reveal: 526, position: 528, tribute: 531,
  link: 533, attack: 549, target: 551, coin: 552, select: 560, operate: 574, fieldFirst: 575,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const FUSION_SOURCES = codes(C.redEyesFusion, C.primiteFusion, C.rahu, C.ketu, C.faimena, C.metamorphosis);
const MATERIAL_HINTS = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const NORMALS = codes(C.redEyes, C.darkMagician);
const REDEYES = codes(C.redEyes, C.redmd, C.blackMeteor, C.fullmetal, C.metalClaw, C.malefic,
  C.redEyesFusion, C.insight);
const PRIMITE = codes(C.beryl, C.lode, C.drill, C.primiteFusion, C.roar);
const METAL_TRAPS = codes(C.maxMetalmorph, C.flameMetalmorph, C.timeEngine);
const METAL_BOSSES = codes(C.fullmetal, C.metalzoa, C.flameSwordsman);
const KASHTIRA = codes(C.kashtiraUnicorn, C.fenrir, C.riseheart, C.theosis, C.birth);
const DRACOTAIL_MONSTERS = codes(C.faimena, C.urglua, C.lucias, C.arthall, C.gulamel);
const DRACOTAIL_BACKROW = codes(C.horn, C.sting, C.rahu, C.ketu);
const BYSTIALS = codes(C.magnamhut, C.druis, C.lubellion, C.baldrake);
const YUBEL = codes(78371393, 4779091, 31764700, 90829280, 80453041, 47172959);
const STARTER_EFFECTS = codes(C.blackMetal, C.beryl, C.blackMeteor, C.redmd, C.lode, C.maxMetalmorph,
  C.fiendBeast, C.urglua, C.rahu, C.faimena, C.redEyesFusion, C.theosis, C.kashtiraUnicorn, C.fenrir);
const BOSSES = codes(C.flare, C.dragoon, C.slash, C.fullmetal, C.metalzoa, C.flameSwordsman, C.spheres, C.arthall,
  C.gulamel, C.zeus, C.disPater, C.fenrir, C.typhon, C.overblack, C.undead, C.eater,
  C.sealedKnight, C.volnigesh, C.linkuriboh, C.goddess, BARONNE, ARISE_HEART);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, ...YUBEL, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const MATERIAL_DESTINATIONS = codes(C.striker, C.anima, C.spirit, C.spheres, C.ip, C.sp, C.accesscode, C.unicorn,
  C.dharc, C.selene, C.soldier, C.disPater, C.chocolat, C.malong, C.flare, C.bigEye, C.dracossack,
  C.undead, C.eater, C.happiness, C.zeus, C.typhon, C.volnigesh, C.darkArmed, C.linkuriboh, C.linkSpider,
  C.rebellion, C.overlord, C.goddess, ARISE_HEART);
const NON_MATERIAL = codes(C.redmd, C.flare, C.lode, C.drill, C.roar, C.maxMetalmorph, C.flameMetalmorph,
  C.gulamel, C.arthall, C.dragoon, C.spheres, C.birth, C.sting, C.overblack, C.sp, C.evenly, C.prosperity, C.volnigesh, C.darkArmed, C.baldrake, BARONNE, ARISE_HEART);
const KNOWN_HINTS = codes(...Object.values(H), 515, 516, 517, 520, 522, 523, 524, 525, 527, 529, 530,
  532, 550, 553, 554, 555, 556, 561, 562, 563, 564, 565, 567, 568, 569, 570, 571, 572, 573);
const NATIVE_OPCODES = codes(1, 2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const OBSERVED_SIZE: Readonly<Partial<Record<number, number>>> = {
  40: 2, 50: 17, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1, 70: 17, 71: 2, 72: 2,
  73: 2, 74: 1, 75: 2, 76: 2, 110: 9,
};
const names = new Map<number, string>(Object.entries(REDEYES_CARDS)
  .filter(([, code]) => code === artworkCode(code)).map(([key, code]) => [code, key]));
const name = (code: number) => code === ARISE_HEART ? 'Arise-Heart' : code === BARONNE ? 'Baronne' :
  names.get(code) ?? String(code);
const int = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const has = (c: Card, mask: number) => !!((c.type ?? 0) & mask);
const normalMonster = (c: Card) => has(c, NORMAL) && has(c, MONSTER) && !has(c, TOKEN);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const originalAttack = (c: Card) => Math.max(0, c.baseAttack ?? PRINTED[c.code]?.[2] ?? attack(c));
const effectOf = (code: number, desc: number) => code && desc >>> 4 === code ? desc & 15 : -1;
const rank = <T>(items: readonly T[], evaluate: (x: T) => number) => items.map((item, index) =>
  ({ item, index, score: evaluate(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const validCard = (c: Card) => c && int(c.code, 0, 0x7fffffff) && int(c.controller, 0, 1) &&
  int(c.location, 0, 255) && int(c.sequence, 0, 255);
const validCards = (cards: Card[]) => Array.isArray(cards) && cards.every(validCard);
const printed = (c: Card): Card => {
  const [type, rating, atk, def, race, attribute] = PRINTED[c.code] ?? [];
  const resolvedType = c.type || type || 0;
  return { ...c, type: resolvedType, level: c.level || (resolvedType & (XYZ | LINK) ? 0 : rating),
    rank: c.rank || (resolvedType & XYZ ? rating : 0), link: c.link || (resolvedType & LINK ? rating : 0),
    attack: c.attack ?? c.baseAttack ?? atk, defense: c.defense ?? def, race: c.race || race,
    attribute: c.attribute || attribute, status: (c.status ?? 0) | Number(!!c.disabled) };
};

class Memory {
  turn = 0;
  cursor = 0;
  hint = 0;
  intent?: Intent;
  attacker?: Card;
  battleAttacker?: PublicTarget;
  pendingSummons: Card[] = [];
  recentSummon?: Card;
  chains: Chain[] = [];
  solving = 0;
  building = 0;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  attacked = new Map<string, number>();
  baronneSpent = new Set<string>();
  overlordTriple = new Set<string>();
  rebellionTriple = new Set<string>();
  requiredAttack = false;
  namedNegation = new PublicNamedNegation();
  specialBodies = new Set<string>();
  confirmed = new PublicConfirmedSelection();
  summoned = false;
  redEyesLock = false;
  fusionOnly = false;
  xyzOnly = false;
  lodeLock = false;
  lodeDeclared = false;
  typhonLock = false;
  fusionTarget?: number;
  drawLocked = false;
  ownDrawTax = false;
  readonly drawTaxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  noDirectAttacks = false;
  noEnemyDamage = false;
  prosperityDrawLock = false;
  halfDamage = false;

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('RedEyesPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    for (const msg of batch) {
      if (!msg || typeof msg.raw !== 'string' || !/^(?:[\da-f]{2})+$/i.test(msg.raw) ||
          Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode || !NATIVE_OPCODES.has(msg.opcode))
        throw new Error(`RedEyesPilot: invalid native message opcode ${msg?.opcode}`);
      const length = msg.raw.length / 2;
      if (OBSERVED_SIZE[msg.opcode] && OBSERVED_SIZE[msg.opcode] !== length ||
          msg.opcode === 2 && length !== 1 && length !== 7 ||
          msg.opcode === 83 && length !== 2 + Number.parseInt(msg.raw.slice(2, 4), 16) * 4)
        throw new Error(`RedEyesPilot: malformed native message opcode ${msg.opcode}`);
    }
    const start = state.turn - batch.filter(m => m.opcode === 40).length;
    if (start !== this.turn) this.reset(start);
    if (batch.length && !(state.prompt?.opcode === 26 && batch.every(m => m.opcode === 26))) this.hint = 0;
    for (const msg of artworkMessages(batch)) {
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, x => Number.parseInt(x, 16));
      const view = new DataView(bytes.buffer);
      const address = (at: number): PublicTarget => {
        if (!int(bytes[at], 0, 1)) throw new Error(`RedEyesPilot: invalid controller in native message ${msg.opcode}`);
        return { controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] };
      };
      this.confirmed.observe(msg.opcode, bytes);
      if (msg.opcode === 2 && bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
        const trap = this.chains[this.solving - 1];
        if (trap?.card === C.imperm && !trap.disabled && trap.sequence !== undefined && trap.sequence < 5 &&
            view.getUint32(3, true) === 1 << (8 + trap.sequence))
          this.impermColumns.add(trap.owner === 0 ? trap.sequence : 4 - trap.sequence);
      }
      if (msg.opcode === 71) this.building = 0;
      if (msg.opcode === 83 && (this.building || this.solving)) {
        const link = this.link(this.building || this.solving);
        for (let at = 2; at < bytes.length; at += 4) link.targets.push(address(at));
      }
      if (msg.opcode === 60 || msg.opcode === 62 || msg.opcode === 64) {
        const c = printed({ ...address(5), code: view.getUint32(1, true) & 0x7fffffff, position: bytes[8] });
        if (msg.opcode !== 64) this.pendingSummons.push(c);
      }
      if (msg.opcode === 61 || msg.opcode === 63 || msg.opcode === 65) {
        for (const c of this.pendingSummons) {
          this.recentSummon = c;
          if (c.controller !== 0 || msg.opcode === 65) continue;
          this.summoned = true;
          if (msg.opcode === 63) this.specialBodies.add(slot(c));
          if (c.code === C.typhon) this.typhonLock = true;
        }
        this.pendingSummons = [];
        if (this.intent?.kind === 'summon') this.intent = undefined;
      }
      if (msg.opcode === 50 && bytes[6] === MZ) {
        const from = slot(address(5));
        const to = slot(address(9));
        this.attacked.delete(from);
        this.specialBodies.delete(from);
        for (const markers of [this.baronneSpent, this.overlordTriple, this.rebellionTriple]) {
          if (markers.delete(from) && bytes[10] === MZ && (bytes[12] & FACE_UP)) markers.add(to);
        }
      }
      if (msg.opcode === 53 && bytes[6] === MZ && !(bytes[9] & FACE_UP)) {
        const key = slot(address(5));
        this.baronneSpent.delete(key);
        this.overlordTriple.delete(key);
        this.rebellionTriple.delete(key);
      }
      if (msg.opcode === 160 && bytes.length === 10 && bytes[5] === 6) {
        const desc = view.getUint32(6, true);
        if (desc === BARONNE * 16 + 3) this.baronneSpent.add(slot(address(1)));
        if (desc === C.overlord * 16 + 4) this.overlordTriple.add(slot(address(1)));
      }
      if (msg.opcode === 110) {
        this.battleAttacker = address(1);
        const key = slot(this.battleAttacker);
        this.attacked.set(key, (this.attacked.get(key) ?? 0) + 1);
      }
      if (msg.opcode === 114) {
        this.battleAttacker = undefined;
        this.attacker = undefined;
        this.requiredAttack = false;
        if (this.intent?.kind === 'attack') this.intent = undefined;
      }
      for (const event of parseNativeMessages([msg])) this.event(event, msg.opcode);
    }
    this.cursor = history.length;
  }

  private reset(turn: number) {
    this.turn = turn;
    this.hint = this.solving = this.building = 0;
    this.chains = [];
    this.pendingSummons = [];
    this.intent = this.attacker = this.battleAttacker = this.recentSummon = undefined;
    this.fusionTarget = undefined;
    this.summoned = this.redEyesLock = this.fusionOnly = this.xyzOnly = this.lodeLock = this.lodeDeclared =
      this.typhonLock = this.drawLocked = this.ownDrawTax = this.prosperityDrawLock =
      this.halfDamage = this.requiredAttack = this.noDirectAttacks = this.noEnemyDamage = false;
    this.drawTaxes.clear();
    this.impermColumns.clear();
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.rebellionTriple.clear();
  }

  private link(index: number) {
    const chain = this.chains[index - 1];
    if (!chain) throw new Error(`RedEyesPilot: invalid native chain link ${index}`);
    return chain;
  }

  source() {
    return this.chains[(this.solving || this.building) - 1];
  }

  private event(event: ParsedNativeEvent, opcode: number) {
    switch (event.kind) {
      case 'new_turn': this.reset(this.turn + 1); break;
      case 'chaining': {
        if (!int(event.controller, 0, 1) || event.chainIndex !== this.chains.length + 1)
          throw new Error('RedEyesPilot: invalid native chain address');
        const effect = Math.max(0, effectOf(event.code, event.desc));
        this.chains.push({ card: event.code, owner: event.controller, location: event.location,
          sequence: event.sequence, description: event.desc, effect, key: String(event.chainIndex),
          index: event.chainIndex, targets: [] });
        this.building = event.chainIndex;
        if (event.code === BARONNE && effect === 1 && event.location === MZ)
          this.baronneSpent.add(slot({ controller: event.controller, location: event.location, sequence: event.sequence }));
        (event.controller === 0 ? this.used : this.enemyUsed).add(`${event.code}:${effect}:${event.location}`);
        break;
      }
      case 'chain_solving':
        this.solving = this.link(event.chainIndex).index;
        this.building = 0;
        this.fusionTarget = undefined;
        break;
      case 'chain_negated': {
        const link = this.link(event.chainIndex);
        link.disabled = true;
        link.activationNegated ||= opcode === 75;
        break;
      }
      case 'chain_solved': {
        const link = this.link(event.chainIndex || this.solving);
        if (!link.disabled && link.card === C.droll) this.drawLocked = true;
        if (!link.disabled && isDrawTax(link.card)) {
          if (link.owner === 0) this.ownDrawTax = true;
          else this.drawTaxes.set(link.card, (this.drawTaxes.get(link.card) ?? 0) + 1);
        }
        if (link.owner === 0) {
          if (!link.disabled && link.card === C.darkRuler) this.noEnemyDamage = true;
          if (!link.disabled && link.card === C.sp && link.effect === 0) this.noDirectAttacks = true;
          if (link.card === C.prosperity) {
            this.prosperityDrawLock ||= !link.activationNegated;
            this.halfDamage ||= !link.disabled;
          }
          if (link.card === C.rebellion && link.effect === 1 && !link.disabled && link.sequence !== undefined)
            this.rebellionTriple.add(slot({ controller: 0, location: MZ, sequence: link.sequence }));
          if (link.card === C.redEyesFusion && !link.activationNegated) this.redEyesLock = true;
          if (!link.disabled && (link.card === C.theosis && link.location !== BANISHED ||
              link.card === C.riseheart && link.location === HAND)) this.xyzOnly = true;
          if (!link.disabled && link.card === C.rahu) this.fusionOnly = true;
          if (link.card === C.lode && this.lodeDeclared) {
            if (!link.disabled) this.lodeLock = true;
            this.lodeDeclared = false;
          }
        }
        link.resolved = true;
        this.solving = 0;
        this.fusionTarget = undefined;
        break;
      }
      case 'chain_end':
        this.chains = [];
        this.solving = this.building = 0;
        this.fusionTarget = undefined;
        this.lodeDeclared = false;
        if (this.intent?.kind === 'activate') this.intent = undefined;
        break;
      case 'move': {
        const source = this.chains[this.solving - 1];
        if (source && event.newLocation === BANISHED)
          this.namedNegation.observeBanish(source.card, event.code, event.prevLocation, this.turn);
        break;
      }
    }
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly row: Card[];
  private readonly grave: Card[];
  private readonly removed: Card[];
  private readonly deckCards: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeRow: Card[];
  private readonly foeGrave: Card[];
  private readonly choices: Choice[];

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Memory,
    deck: RedEyesDeck) {
    this.cards = state.cards.map(printed);
    const own = this.cards.filter(c => c.controller === 0);
    this.hand = own.filter(c => c.location === HAND);
    this.board = own.filter(c => c.location === MZ);
    this.row = own.filter(c => c.location === SZ);
    this.grave = own.filter(c => c.location === GY);
    this.removed = own.filter(c => c.location === BANISHED && face(c));
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.foeRow = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.foeGrave = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.choices = p.choices ?? [];
    const remaining = (location: number, list: readonly number[]) => {
      const known = own.filter(c => c.location === location);
      if (known.length) return known;
      const spent = [...own.filter(c => c.location !== DECK && c.location !== EXTRA).map(c => c.code),
        ...this.cards.flatMap(c => c.overlays ?? [])];
      return list.filter(code => {
        const used = spent.indexOf(code);
        if (used < 0) return true;
        spent.splice(used, 1);
        return false;
      }).map((code, sequence) => printed({ code, controller: 0, location, sequence }));
    };
    this.deckCards = remaining(DECK, deck.main);
    this.extra = remaining(EXTRA, deck.extra);
  }

  private fail(reason: string): never {
    throw new Error(`RedEyesPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get canDraw() { return !this.m.drawLocked && !this.m.prosperityDrawLock; }
  private get main() { return this.state.phase === MP1 || this.state.phase === MP2; }
  private get battlePhase() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get enemyField() { return [...this.foes, ...this.foeRow]; }
  private get liveBoard() { return this.board.filter(c => face(c) && !disabled(c)); }
  private get zones() { return this.board.filter(c => c.sequence < 5).length < 5; }
  private get freeBackrow() { return this.row.filter(c => c.sequence < 5).length < 5; }
  private get summonLocked() { return this.m.redEyesLock || this.m.typhonLock; }
  private get linkOne() { return this.inExtra(C.striker) || this.inExtra(C.anima); }
  private get activeChains() {
    return this.m.chains.filter(c => !c.resolved).map(c => ({ ...c,
      disabled: c.disabled || this.m.namedNegation.active(c.card, this.state.turn) ||
        publicFieldEffectAlreadyNegated(c, this.cards) }));
  }
  private get enemyLink() {
    const link = this.activeChains.at(-1);
    return link?.owner === 1 && !link.disabled ? link : undefined;
  }
  private get context() {
    return { cards: this.cards, chains: this.activeChains, enemyUsed: this.m.enemyUsed,
      turnPlayer: this.state.turnPlayer, phase: this.state.phase, lp: this.state.lp,
      plannedSpecialSummons: this.ownTurn && !this.summonLocked };
  }
  private get frame() { return { ...this.context, turn: this.state.turn, used: this.m.used }; }
  private detail(c: Card) { return printed(publicSelectionDetails(this.m.confirmed.card(c), this.cards)); }
  private inDeck(code: number) { return this.deckCards.some(c => c.code === code); }
  private inExtra(code: number) { return this.extra.some(c => c.code === code); }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private access(code: number) { return this.held(code) || this.row.some(c => c.code === code); }
  private live(code: number) { return [...this.board, ...this.row].some(c => c.code === code && face(c) && !disabled(c)); }
  private used(code: number, effect?: number) {
    const prefix = effect === undefined ? `${code}:` : `${code}:${effect}:`;
    return [...this.m.used].some(key => key.startsWith(prefix));
  }
  private extraAllowed(c: Card) {
    return !this.summonLocked && (!this.m.xyzOnly || has(c, XYZ)) && (!this.m.fusionOnly || has(c, FUSION));
  }
  private get normalSupply() {
    return [...this.hand, ...this.deckCards, ...this.grave].filter(normalMonster);
  }
  private get levelSeven() { return this.liveBoard.filter(c => c.level === 7); }
  private get threatened() {
    const enemy = this.enemyLink;
    return !!enemy && (publicEffectClearsBoard(enemy) || publicEffectClearsBackrow(enemy) ||
      enemy.targets?.some(t => t.controller === 0 &&
        [...this.board, ...this.row].some(c => slot(c) === slot(t) && (BOSSES.has(c.code) || METAL_TRAPS.has(c.code)))));
  }
  private threat() {
    const enemy = this.enemyLink;
    if (!enemy) return 0;
    const terminal = enemy.location === MZ && BOSSES.has(enemy.card) ? 96 : 0;
    return Math.max(this.threatened ? 125 : 0, terminal, assessPublicEffect(enemy, this.context).priority);
  }
  private removal(c: Card, mode: RemovalMode, targeted = false) {
    if (c.controller !== 1) return BLOCK;
    if (face(c) && !disabled(c) && c.location === MZ) {
      if (targeted && (c.targetable === false || c.code === C.dragoon)) return BLOCK;
      if (mode === 'destroy' && (c.destructible === false || c.code === C.dragoon ||
          c.code === C.flare && !!c.overlays?.length)) return BLOCK;
    }
    const context = { ...this.context, mode, targeted };
    if (c.location === GY) return publicGraveRemovalValue(c, context);
    const value = publicFieldRemovalValue(c, this.m.enemyUsed, context);
    return value > 0 && c.location === MZ && face(c) && !disabled(c) && BOSSES.has(c.code) ?
      Math.max(value, 95) : value;
  }
  private removalWindow(c: Card, mode: RemovalMode, targeted = true) {
    return publicRemovalWindowValue(c, this.m.enemyUsed, { ...this.context, mode, targeted });
  }
  private drillValue(c: Card) {
    if (!face(c) || c.targetable === false || normalMonster(c)) return BLOCK;
    const removal = this.removal(c, 'banish', true);
    if (removal <= 0) return removal;
    const enemy = this.enemyLink;
    const negation = enemy && !disabled(c) ? publicFieldEffectResponseValue(c, enemy, this.context) : 0;
    return removal + negation;
  }
  private get hasDrillReveal() {
    return this.liveBoard.some(c => normalMonster(c) || PRIMITE.has(c.code) && (c.level ?? 0) >= 5) ||
      this.hand.some(c => c.code !== C.drill && (PRIMITE.has(c.code) || normalMonster(c)));
  }
  private preserve(c: Card) {
    if (BOSSES.has(c.code) && field(c) && face(c) && !disabled(c)) return 180;
    if (c.code === C.redmd && field(c) && !this.used(C.redmd)) return 160;
    if (c.location === SZ && METAL_TRAPS.has(c.code)) return this.metalBodies().length ? 140 : 75;
    if (c.code === C.drill || c.code === C.lode) return 115;
    if (c.code === C.blackMetal) return c.location === MZ ? 5 : 125;
    if (c.code === C.faimena || c.code === C.urglua) return 115;
    if (DRACOTAIL_BACKROW.has(c.code)) return 85;
    if (GENERIC_HANDTRAPS.has(c.code)) return 95;
    if (normalMonster(c)) return c.location === HAND ? 32 : 65;
    if (c.location === MZ) return 45 + attack(c) / 80;
    return 40 + attack(c) / 150;
  }

  private source(): Source {
    const link = this.m.source();
    const intent = this.m.intent;
    const explicit = resolvePromptCardCode(this.p);
    const inferred = this.p.description && this.p.description >= 0x10000 ? this.p.description >>> 4 : 0;
    const code = explicit || inferred || (link?.card ?? (intent?.kind !== 'attack' ? intent?.card.code : 0)) || 0;
    const desc = this.p.description ?? (link?.card === code ? link?.description : undefined) ??
      (intent?.card.code === code ? intent.desc : undefined) ?? 0;
    return { code, desc, hostile: link?.owner === 1 && link.card === code };
  }

  private metalBody(c: Card, boss: number) {
    if (c.controller !== 0 || !face(c)) return false;
    const race = boss === C.fullmetal ? DRAGON : boss === C.metalzoa ? FIEND : WARRIOR;
    return c.race === race && (c.level ?? 0) + (c.code === C.illusionist && this.ownTurn ? 4 : 0) >= 5;
  }
  private metalBodies(nextTurn = true) {
    const targets = this.metalTargets();
    return this.liveBoard.filter(c => targets.some(b => this.metalBody(c, b.code) &&
      (nextTurn || (c.level ?? 0) >= 5)));
  }
  private metalTargets() {
    return [...this.deckCards, ...this.hand, ...this.grave].filter(c => METAL_BOSSES.has(c.code));
  }
  private metalBossValue(code: number) {
    if (code === C.fullmetal) return this.live(C.fullmetal) ? 160 : 300;
    if (code === C.metalzoa) return this.foes.length || !this.live(C.fullmetal) ? 270 : 225;
    return code === C.flameSwordsman ? 200 : BLOCK;
  }
  private metalTrapValue(code: number) {
    return code === C.maxMetalmorph ? 300 - (this.access(code) ? 60 : 0) :
      code === C.flameMetalmorph ? 160 + (this.liveBoard.some(c => METAL_BOSSES.has(c.code)) ? 60 : 0) :
      code === C.timeEngine ? 138 : BLOCK;
  }

  private get redEyesFusionAvailable() {
    return this.extra.some(c => this.redEyesFusionTarget(c.code) && this.extraAllowed(c) &&
      this.canFuse(c.code, C.redEyesFusion));
  }
  private redEyesFusionTarget(code: number) {
    return code === C.dragoon || code === C.meteorBlack || code === C.slash;
  }
  private fusionSupply(source: number, skip?: Card) {
    const available = source === C.primiteFusion ? [...this.board, ...this.grave, ...this.removed] :
      source === C.rahu || source === C.redEyesFusion ? [...this.hand, ...this.board, ...this.deckCards] :
      [...this.hand, ...this.board];
    return available.filter(c => has(c, MONSTER) && (!skip || slot(c) !== slot(skip)));
  }
  private canFuse(result: number, source: number, skip?: Card) {
    if (source === C.rahu && result !== C.gulamel && result !== C.arthall) return false;
    const supply = this.fusionSupply(source, skip);
    const validPair = (a: Card, b: Card) => {
      switch (result) {
        case C.dragoon: return a.code === C.darkMagician &&
          (b.code === C.redEyes || source !== C.redEyesFusion && b.race === DRAGON && has(b, EFFECT));
        case C.gulamel: case C.arthall:
          return DRACOTAIL_MONSTERS.has(a.code) && b.location === HAND;
        case C.meteorBlack: return REDEYES.has(a.code) && a.level === 7 && b.race === DRAGON && b.level === 6;
        case C.slash: return a.code === C.redEyes && b.race === WARRIOR;
        case C.sealedKnight: return a.race === DRAGON && b.race === SPELLCASTER;
        default: return false;
      }
    };
    return supply.some(a => supply.some(b => a !== b && validPair(a, b) &&
      (source !== C.primiteFusion || normalMonster(a) || normalMonster(b))));
  }
  private fusionScore(c: Card, source: number) {
    switch (c.code) {
      case C.dragoon: return 345 + (this.hand.length >= 2 ? 18 : -16);
      case C.gulamel: return this.foes.some(x => this.removal(x, 'return', true) >= 75) ? 333 :
        this.foeGrave.some(x => this.removal(x, 'return', true) >= 90) ? 300 : 251;
      case C.arthall: return !this.live(C.arthall) ? 314 : 235;
      case C.sealedKnight: return this.foes.some(x => [DRAGON, SPELLCASTER].includes(x.race ?? 0)) ? 318 : 249;
      case C.meteorBlack: return this.state.lp[1] <= this.damageToEnemy(1700) ? 410 : 273;
      case C.slash: return 255;
      case C.overblack: return 281;
      case C.millennium: return source === C.metamorphosis ? 276 : 134;
      default: return has(c, FUSION) ? 120 + attack(c) / 100 : BLOCK;
    }
  }
  private fusionLine(source: number, skip?: Card) {
    return this.extra.some(c => this.extraAllowed(c) && this.canFuse(c.code, source, skip));
  }

  private normalScore(c: Card) {
    if (!this.ownTurn || !this.main || this.summonLocked) return BLOCK;
    const birthNormal = this.live(C.birth) && c.level === 7;
    const beastNormal = c.code === C.fiendBeast && this.foes.length > 0;
    const giltiaNormal = c.code === C.giltia && this.foes.length > 0 && !this.board.length;
    const guarded = guardNormalSummon(c.code, c.level ?? 0, birthNormal || beastNormal || giltiaNormal);
    if (guarded !== undefined) return guarded;
    switch (c.code) {
      case C.blackMetal: return this.linkOne && !this.m.xyzOnly && !this.m.fusionOnly ? 284 : 83;
      case C.beryl: return this.deckCards.some(x => PRIMITE.has(x.code) && !has(x, MONSTER)) ? 260 : 127;
      case C.illusionist: return this.inDeck(C.maxMetalmorph) && this.metalTargets().length ? 265 : 91;
      case C.urglua: return this.inDeck(C.faimena) && !this.held(C.faimena) ? 266 : 208;
      case C.blackStone: return this.inDeck(C.redEyes) || this.inDeck(C.blackMeteor) ? 248 : 65;
      case C.fiendBeast: return this.inDeck(C.maxMetalmorph) && !this.access(C.maxMetalmorph) ? 259 : 178;
      case C.riseheart: return this.levelSeven.length && this.deckCards.some(x => KASHTIRA.has(x.code)) ? 244 : 98;
      case C.giltia: return giltiaNormal && this.foes.some(x => this.removal(x, 'banish', true) > 0) ? 235 : BLOCK;
      case C.redEyes: case C.fenrir: case C.kashtiraUnicorn: case C.metalClaw:
        return birthNormal ? 218 + this.levelSeven.length * 22 : BLOCK;
      default: return BLOCK;
    }
  }

  private stableBoard(): boolean {
    return this.liveBoard.some(c => (METAL_BOSSES.has(c.code) || [C.dragoon, C.spheres, C.fenrir, C.eater, C.undead, BARONNE].includes(c.code)) &&
      !this.used(c.code, c.code === C.fenrir ? 2 : undefined)) ||
      this.access(C.maxMetalmorph) && this.metalBodies().length > 0 ||
      this.access(C.drill) && this.hasDrillReveal;
  }

  private taxed(score: number, sources: readonly number[], payoff = false, normal = false): number {
    if (score <= 0 || this.m.drawLocked || !this.m.drawTaxes.size) return score;
    const draws = sources.reduce((sum, source) => sum + summonDrawCost(this.m.drawTaxes, source, normal), 0);
    if (!draws) return score;
    if (!payoff && this.stableBoard() && !(this.ownTurn && this.state.turn > 1 && this.foes.length && !this.attackers.some(c => this.safe(c))))
      return BLOCK;
    return score - draws * (payoff ? 40 : 86);
  }

  private specialScore(c: Card): number {
    const score = this.specialValue(c);
    const sources = this.live(C.blackMetal) && [C.striker, C.anima, C.linkuriboh].includes(c.code) &&
      !this.access(C.maxMetalmorph) && (this.held(C.redmd) || this.inDeck(C.redmd)) ? [EXTRA, HAND, GY] :
      c.code === C.rebellion ? [EXTRA, EXTRA] : [c.location];
    const payoff = c.code === C.overlord && this.rebellionDamage() >= this.state.lp[1] ||
      c.code === C.rebellion && this.rebellionDamage() >= this.state.lp[1] ||
      this.foes.length > 0 && [C.goddess, C.bigEye, C.zeus, C.typhon].includes(c.code);
    return this.taxed(score, sources, payoff);
  }

  private specialValue(c: Card): number {
    if (this.summonLocked) return BLOCK;
    if (c.location !== EXTRA) {
      if (c.code === C.kashtiraUnicorn || c.code === C.fenrir)
        return !this.board.length ? (c.code === C.kashtiraUnicorn && (this.inDeck(C.theosis) || this.inDeck(C.birth)) ? 345 : 336) : BLOCK;
      if (c.code === C.redmd) {
        const goodCost = this.liveBoard.some(x => x.race === DRAGON && this.banishForRedmd(x) > 0);
        const follow = [...this.hand, ...this.grave].some(x => x.race === DRAGON && x.code !== C.redmd &&
          !METAL_BOSSES.has(x.code) && !has(x, LINK | XYZ | SYNCHRO | FUSION));
        return goodCost && follow ? 293 : this.liveBoard.some(x => x.code === C.striker) ? 157 : BLOCK;
      }
      if (c.code === C.lubellion) return this.liveBoard.some(x => x.race === DRAGON && (x.level ?? 0) >= 6 &&
        !BOSSES.has(x.code)) && this.inDeck(C.rebirth) ? 230 : BLOCK;
      if (c.code === C.malefic) return this.live(C.planet) || this.live(C.mausoleum) ? 235 : BLOCK;
      return this.state.turn > 1 && attack(c) > 0 && this.safe(c) ? 178 : BLOCK;
    }
    if (!this.extraAllowed(c)) return BLOCK;
    const guarded = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (guarded !== undefined) return guarded;
    const foes = this.enemyField.length > 0;
    switch (c.code) {
      case C.striker: return this.live(C.blackMetal) ? 310 : BLOCK;
      case C.linkuriboh:
        return this.live(C.blackMetal) ? 249 : this.liveBoard.some(x => x.level === 1 && x.code !== C.illusionist) ? 184 : BLOCK;
      case C.linkSpider:
        return this.liveBoard.some(x => normalMonster(x) || has(x, TOKEN)) && this.inExtra(C.sp) &&
          this.liveBoard.filter(x => has(x, EFFECT) && !BOSSES.has(x.code)).length >= 1 ? 204 : BLOCK;
      case C.goddess: {
        const clear = this.foes.some(x => this.removal(x, 'send') >= 86 || REFLECTORS.has(x.code));
        return clear && this.liveBoard.filter(x => has(x, EFFECT) && this.preserve(x) < 150).length >= 3 ? 302 : BLOCK;
      }
      case C.anima: return this.live(C.blackMetal) ? 303 : foes && this.animaTargets().length ? 225 : BLOCK;
      case C.spirit: return this.live(C.beryl) || this.live(C.blackMetal) ? 202 : BLOCK;
      case C.spheres:
        return this.liveBoard.filter(x => x.race === DRAGON && !BOSSES.has(x.code)).length >= 2 &&
          !(this.live(C.redmd) && !this.used(C.redmd)) ? (this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 ? 147 : 223) : BLOCK;
      case C.flare: {
        const burn = this.state.lp[1] <= this.damageToEnemy(500) ? 450 :
          this.state.lp[1] <= this.damageToEnemy(1500) && this.foeHandSize() >= 2 ? 65 : 0;
        const liveNormal = this.grave.some(x => x.code === C.redEyes && normalMonster(x));
        const bodies = this.levelSeven;
        const spare = bodies.filter(x => x.code !== C.fenrir || this.used(C.fenrir, 2) || disabled(x));
        const threatenedFenrir = bodies.some(x => x.code === C.fenrir &&
          this.enemyLink?.targets?.some(t => slot(t) === slot(x)));
        if (bodies.length >= 2 && spare.length < 2 && !burn && !threatenedFenrir && !this.flareResistsBoard()) return BLOCK;
        return 226 + burn + (liveNormal ? 27 : 0) -
          (this.state.phase === MP1 && this.state.turn > 1 && this.projectDamage() >= this.state.lp[1] ? 240 : 0);
      }
      case C.volnigesh:
        return this.levelSeven.some(x => x.race === DRAGON) ? 242 : foes ? 184 : BLOCK;
      case C.darkArmed:
        return this.enemyField.some(x => this.removal(x, 'destroy', true) >= 60) ? 275 : BLOCK;
      case C.rebellion:
        return this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 && this.inExtra(C.overlord) &&
          this.levelSeven.filter(x => x.race === DRAGON).length >= 2 && this.rebellionDamage() >= this.state.lp[1] &&
          this.projectDamage() < this.state.lp[1] ? 386 : BLOCK;
      case C.overlord:
        return this.ownTurn && this.state.phase === MP1 && this.live(C.rebellion) && !this.nightmarePain ? 409 : BLOCK;
      case ARISE_HEART: return this.levelSeven.length >= 3 || this.live(C.riseheart) ? 261 : 235;
      case C.eater: return 239;
      case C.undead: return this.state.turn === 1 ? 241 : 200;
      case C.bigEye: return this.foes.some(x => this.removal(x, 'send', true) >= 75) ? 289 : BLOCK;
      case C.happiness: return this.foes.filter(x => publicNegationTargetValue(x, this.context) >= 70).length >= 2 ? 282 : BLOCK;
      case C.dracossack: return foes ? 184 : BLOCK;
      case C.zeus: return this.state.phase === MP2 && (this.board.length ?
        this.board.some(x => zeusBase(x) && zeusGain(this.cards, x, y => this.preserve(y)) >= 85) :
        zeusGain(this.cards, c, y => this.preserve(y)) >= 85) ? 275 : BLOCK;
      case C.typhon:
        return this.foes.some(x => this.removal(x, 'return') >= 78) &&
          !this.liveBoard.some(x => BOSSES.has(x.code)) ? (this.main && this.state.phase === MP2 ? 197 : 118) : BLOCK;
      case C.overblack: return foes || this.grave.some(x => this.revive(x) >= 200) ? 280 : 206;
      case C.disPater: return this.removed.length || this.state.turn > 1 ? 244 : 168;
      case C.ip: return this.inExtra(C.sp) && this.liveBoard.filter(x => !has(x, LINK) && !BOSSES.has(x.code)).length >= 3 ? 168 : BLOCK;
      case C.sp: return foes && this.liveBoard.some(x => has(x, FUSION | SYNCHRO | XYZ | LINK) && !BOSSES.has(x.code)) ? 218 :
        !this.ownTurn && this.enemyLink && foes ? 220 : BLOCK;
      case C.accesscode: return this.state.turn > 1 && (foes || this.state.lp[1] <= 4300) ? 295 : BLOCK;
      case C.selene: return this.inExtra(C.accesscode) && this.grave.some(x => x.race === SPELLCASTER) ? 198 : BLOCK;
      case C.dharc: return this.foeGrave.some(x => x.attribute === DARK && has(x, MONSTER)) ? 192 : BLOCK;
      case C.unicorn: return foes && this.hand.length ? 206 : BLOCK;
      case C.soldier: return this.state.turn > 1 && this.liveBoard.some(x => (x.level ?? 0) >= 7) ? 170 : BLOCK;
      case C.chocolat: case C.malong: return this.state.turn > 1 && foes ? 177 : BLOCK;
      default: return BLOCK;
    }
  }

  private flareResistsBoard(): boolean {
    return this.foes.some(c => face(c) && !disabled(c) && [BARONNE, C.metalzoa, C.darkArmed, C.volnigesh].includes(c.code)) &&
      this.levelSeven.every(c => !this.safe(c));
  }

  private get attackers() {
    return this.board.filter(c => !!((c.position ?? ATTACK) & ATTACK) && attack(c) > 0 &&
      (this.m.attacked.get(slot(c)) ?? 0) < this.attackLimit(c));
  }
  private attackLimit(c: Card) {
    const key = slot(c);
    return !disabled(c) && (this.m.overlordTriple.has(key) || this.m.rebellionTriple.has(key) ||
      c.code === C.overlord && c.overlays?.includes(C.rebellion)) ? 3 : 1;
  }
  private get nightmarePain() {
    return this.foeRow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
  }
  private battleTargets(foes: readonly Card[]) {
    const yubel = this.nightmarePain ? foes.filter(c => face(c) && YUBEL.has(c.code)) : [];
    return yubel.length ? yubel : foes;
  }
  private safe(c: Card, foes = this.foes) {
    const targets = this.battleTargets(foes);
    if (!targets.length && this.m.noDirectAttacks) return false;
    const direct = !this.m.noDirectAttacks && c.direct && targets === foes;
    return canSafelyAttackTarget(c, targets, x => x, direct) &&
      (direct || !targets.length || targets.some(x => this.battleValue(c, x) > 0));
  }
  private battleValue(attacker: Card, target: Card) {
    if (face(target) && REFLECTORS.has(target.code)) return BLOCK;
    return publicBattleAttackValue(attacker, target, this.context);
  }
  private battleLoss(attacker: Card, target: Card) {
    const attackPosition = !!((target.position ?? ATTACK) & ATTACK);
    const power = attackPosition ? attack(target) : target.defense ?? 0;
    const atk = attack(attacker);
    const defender = face(target) && YUBEL.has(target.code);
    const reflected = defender && this.nightmarePain ? Math.max(0, atk - power) : 0;
    const effectDamage = face(target) && !disabled(target) &&
      (target.code === 47172959 || target.code === 78371393 || target.code === 4779091 || target.code === 31764700 ? attackPosition || target.code === 31764700 :
        REFLECTORS.has(target.code) && !defender) ? atk : 0;
    const damage = Math.max(0, power - atk) + reflected + effectDamage;
    const destroyed = attackPosition && power >= atk;
    return damage + (damage >= this.state.lp[0] ? 100000 : 0) + (destroyed || target.code === 47172959 && face(target) && !disabled(target) ? this.preserve(attacker) : 0);
  }
  private damageToEnemy(damage: number) {
    return this.m.noEnemyDamage ? 0 : this.m.halfDamage ? Math.floor(damage / 2) : damage;
  }
  private projectDamage(attackers = this.attackers, foes = this.foes, attacking?: Card) {
    const swings = attackers.flatMap(c => Array<Card>(Math.max(0, this.attackLimit(c) -
      (this.m.attacked.get(slot(c)) ?? 0) - Number(!!attacking && slot(attacking) === slot(c)))).fill(c));
    const hits = swings.map(attacker => foes.map(target => face(target) && this.battleValue(attacker, target) > 0 ?
      ((target.position ?? ATTACK) & ATTACK ? this.damageToEnemy(Math.max(0, attack(attacker) - attack(target))) : 0) : -1));
    // Seven field slots bound the state space. Set defenders stay on the
    // board in the lethal projection because their combat stats are unknown.
    const cache = new Map<number, number>();
    const visit = (available: number, remaining: number): number => {
      if (!available) return 0;
      const key = available * 128 + remaining;
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (let i = 0; i < swings.length; i++) {
        const bit = 1 << i, c = swings[i];
        if (!(bit & available)) continue;
        const next = available ^ bit;
        const targets = this.battleTargets(foes.filter((_, j) => remaining & (1 << j)));
        const required = this.nightmarePain && targets.some(x => face(x) && YUBEL.has(x.code));
        if (!this.m.noDirectAttacks && (!remaining || c.direct && !required))
          best = Math.max(best, this.damageToEnemy(attack(c)) + visit(next, remaining));
        for (let j = 0; j < foes.length; j++) {
          const foeBit = 1 << j, damage = hits[i][j];
          if (remaining & foeBit && damage >= 0 && targets.includes(foes[j])) best = Math.max(best, damage + visit(next, remaining ^ foeBit));
        }
      }
      cache.set(key, best);
      return best;
    };
    return visit((1 << swings.length) - 1, (1 << foes.length) - 1);
  }
  private attackLine(attacker: Card, target?: Card) {
    if (!target) return this.m.noDirectAttacks ? BLOCK :
      this.damageToEnemy(attack(attacker)) + this.projectDamage(this.attackers, this.foes, attacker);
    const value = this.battleValue(attacker, target);
    if (value <= 0 || !face(target)) return value;
    const damage = (target.position ?? ATTACK) & ATTACK ? this.damageToEnemy(Math.max(0, attack(attacker) - attack(target))) : 0;
    const projected = damage + this.projectDamage(this.attackers, this.foes.filter(c => slot(c) !== slot(target)), attacker);
    return value + (projected >= this.state.lp[1] ? 1000 : 0);
  }

  private rebellionDamage() {
    const blockers = this.foes;
    if (this.nightmarePain || blockers.length > 2 || blockers.some(x => !face(x) || REFLECTORS.has(x.code) ||
        ((x.position ?? ATTACK) & ATTACK ? attack(x) : x.defense ?? 0) >= 3000)) return 0;
    return blockers.reduce((damage, c) => (c.position ?? ATTACK) & ATTACK ?
      damage - this.damageToEnemy(attack(c)) : damage - this.damageToEnemy(3000), this.damageToEnemy(3000) * 3);
  }

  private animaTargets() {
    return this.foes.filter(c => face(c) && c.sequence < 5 && this.removal(c, 'send', true) > 0);
  }

  private originTax(location: number) {
    return this.m.drawLocked || !this.m.drawTaxes.size ? 0 : summonDrawCost(this.m.drawTaxes, location, false);
  }
  private lodeSummonScore(c: Card) {
    return this.normalValue(c) + (c.location === DECK ? 12 : c.location === GY ? 6 : 0) - this.originTax(c.location) * 120;
  }
  private metalSummonScore(c: Card) {
    return this.metalBossValue(c.code) + Number(c.location === GY) * 12 - this.originTax(c.location) * 120;
  }

  private activation(c: Card, desc: number): number {
    const score = this.activationValue(c, desc);
    if (score <= 0 || !this.m.drawTaxes.size) return score;
    const effect = effectOf(c.code, desc);
    let sources: number[] = [];
    let payoff = !this.ownTurn && this.threatened;
    switch (c.code) {
      case C.redEyesFusion:
        return this.m.drawLocked ? score : this.taxed(Math.max(score, 355), [EXTRA], true);
      case C.primiteFusion: case C.rahu: case C.metamorphosis:
        sources = [EXTRA]; payoff ||= this.foes.length > 0; break;
      case C.faimena:
        if (c.location === HAND && effect !== 1) sources = [EXTRA];
        payoff ||= this.foes.length > 0; break;
      case C.redmd:
        sources = [[...this.hand, ...this.grave].filter(x => x.race === DRAGON && x.code !== C.redmd &&
          !METAL_BOSSES.has(x.code)).sort((a, b) => this.revive(b) - this.revive(a))[0]?.location ?? GY]; break;
      case C.blackMeteor: case C.riseheart: case C.fiendBeast: case C.metalClaw:
        if (c.location === HAND) sources = [HAND]; break;
      case C.lode:
        if (c.location === SZ && face(c) && effect !== 0) {
          const bestNormal = this.normalSupply.toSorted((a, b) => this.lodeSummonScore(b) - this.lodeSummonScore(a))[0];
          sources = [bestNormal?.location ?? DECK];
          payoff ||= this.access(C.drill) && !this.hasDrillReveal;
        }
        break;
      case C.roar: if (c.location !== GY && !this.board.length) sources = [DECK]; break;
      case C.blackStone: case C.oneForOne: case C.theosis:
        if (c.location !== GY && c.location !== BANISHED && effect !== 1) sources = [DECK]; break;
      case C.maxMetalmorph: case C.flameMetalmorph: {
        if (c.code === C.flameMetalmorph && desc === 96) break;
        const legalTargets = c.code === C.maxMetalmorph
          ? this.metalTargets().filter(b => this.metalBodies(false).some(m => this.metalBody(m, b.code)))
          : this.deckCards.filter(x => METAL_BOSSES.has(x.code));
        const bestTarget = legalTargets.toSorted((a, b) => this.metalSummonScore(b) - this.metalSummonScore(a))[0];
        sources = [bestTarget?.location ?? DECK];
        payoff = true;
        break;
      }
      case C.birth:
        if (c.location === SZ && effect === 1) sources = [GY]; break;
      case C.flare: case C.gulamel: case C.arthall: case C.dharc: case C.linkuriboh:
        if (c.location === GY || c.code === C.flare || c.code === C.dharc && effect !== 1) sources = [GY];
        break;
      case C.ip: sources = [EXTRA]; break;
      case C.disPater: if (desc === 0) sources = [BANISHED]; break;
      default: break;
    }
    return this.taxed(score, sources, payoff);
  }

  private activationValue(c: Card, desc: number): number {
    if (c.location === SZ && this.m.impermColumns.has(c.sequence)) return BLOCK;
    const code = c.code;
    const effect = effectOf(code, desc);
    const enemy = this.enemyLink;
    const threat = this.threat();
    const enemyWouldBeNegated = !!enemy && !publicActivationNegationProtected(enemy, this.context);
    const removing = (mode: RemovalMode, minimum = 1, targeted = false) =>
      this.enemyField.some(x => (this.ownTurn ? this.removal(x, mode, targeted) : this.removalWindow(x, mode, targeted)) >= minimum);
    const guarded = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemyField.length > 0, foeGyLength: this.foeGrave.length,
    });
    if (guarded === false) return BLOCK;
    if (c.controller !== 0 || disabled(c) && c.location === MZ) return BLOCK;
    if (this.m.lodeLock && c.location === MZ && this.m.specialBodies.has(slot(c))) return BLOCK;

    if (code === C.maxx) {
      if (this.ownTurn || !this.canDraw || this.m.ownDrawTax || this.state.phase >= 8) return BLOCK;
      if (enemy && publicEffectSpecialSummons(enemy)) return 258;
      return this.state.phase === MP1 && (this.foes.length || enemy && threat >= 70) ? 194 : BLOCK;
    }
    if (code === C.calledBy || code === C.crossout) {
      return this.namedCounterTarget(c) !== undefined ? (code === C.calledBy ? 270 : 265) : BLOCK;
    }
    if (code === C.prosperity) {
      if (!this.ownTurn || !this.main || this.m.drawLocked || this.extra.length < 3) return BLOCK;
      if (this.state.phase === MP1 && this.projectDamage() >= this.state.lp[1]) return BLOCK;
      return !this.hasOpeningLine() ? 305 : this.liveBoard.some(x => BOSSES.has(x.code)) ? 153 : 193;
    }
    if (code === C.talents) {
      return this.ownTurn && this.main && (this.canDraw || this.foes.length || this.foeHandSize() > 0) ?
        (this.foes.some(x => this.talentsTarget(x) >= 240) ? 340 : 273) : BLOCK;
    }
    if (GENERIC_HANDTRAPS.has(code)) {
      const ownTurnResponse = this.ownTurn && enemy && (code === C.ash || code === C.belle || code === C.imperm);
      const boardBreak = code === C.imperm && this.ownTurn && this.main && this.state.turn > 1;
      if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END) &&
          !ownTurnResponse && !boardBreak) return BLOCK;
      const draw = drawHandTrapScore(c, this.frame, { drawLocked: !this.canDraw,
        ownDrawTaxActive: this.m.ownDrawTax, opponentDrawTaxActive: this.m.drawTaxes.size > 0, canContinueWithoutSearch: false });
      if (draw !== undefined) return code === C.fuwalos && this.m.ownDrawTax ? BLOCK : draw;
      const standard = standardHandTrapScore(c, this.frame, {
        stopDraw: () => !this.summonLocked && !this.access(C.redEyesFusion),
        protectBoard: this.liveBoard.some(x => BOSSES.has(x.code)), preserveLightRoute: false,
        priorityFieldTargets: BOSSES, minimumAshThreat: 65, minimumFieldThreat: 65,
        breakingBoard: this.ownTurn && this.state.turn > 1,
      });
      if (standard !== undefined) return standard;
      return additionalHandTrapScore(c, this.frame, {}, this.m.recentSummon) ?? BLOCK;
    }
    const boardSpell = boardSpellScore(c, this.frame, { drawLocked: this.m.drawLocked,
      drawProhibited: this.m.prosperityDrawLock, ownValue: x => this.preserve(x as Card) });
    if (boardSpell !== undefined) return boardSpell >= 200 ? boardSpell + 116 : boardSpell;

    switch (code) {
      case C.blackMetal:
        if (c.location === GY || effect === 1) return this.deckCards.some(x => REDEYES.has(x.code)) ? 317 : BLOCK;
        return this.battlePhase && this.board.some(x => REDEYES.has(x.code) && this.safe(x)) ? 218 : BLOCK;
      case C.redmd: return this.canReviveWithRedmd() ? 312 : BLOCK;
      case C.blackMeteor:
        if (c.location === GY || effect === 1) return !this.held(C.redEyesFusion) &&
          (this.inDeck(C.redEyesFusion) || this.grave.some(x => x.code === C.redEyesFusion)) ? 195 : BLOCK;
        return !this.summonLocked && this.zones && this.normalSupply.some(x => x.location !== GY && (x.level ?? 0) >= 5) ?
          263 + (this.levelSeven.length ? 23 : 0) : BLOCK;
      case C.redEyesFusion:
        if (!this.ownTurn || !this.main || this.summonLocked || this.m.summoned || this.m.xyzOnly) return BLOCK;
        return this.redEyesFusionAvailable ? (this.betterSummonLine() ? 200 : 303) : BLOCK;
      case C.flare: {
        const materials = c.overlays?.length ?? 2;
        const live = this.grave.some(x => x.code === C.redEyes && normalMonster(x));
        const activeBurn = this.state.lp[1] <= this.damageToEnemy(1500);
        return !this.summonLocked && this.zones && live && (materials >= 2 ||
          !activeBurn && (this.threatened || this.ownTurn && this.state.turn > 1 && this.foes.length === 0)) ?
          (this.ownTurn ? 246 : 173) : BLOCK;
      }
      case C.meteorBlack:
        if (c.location === GY || effect === 1) return !this.summonLocked && this.zones && this.grave.some(normalMonster) ? 255 : BLOCK;
        return this.deckCards.some(x => REDEYES.has(x.code) && has(x, MONSTER)) ||
          this.hand.some(x => REDEYES.has(x.code) && has(x, MONSTER)) ? 275 : BLOCK;
      case C.dragoon:
        if (effect === 1 || effect < 0 && enemy) {
          if (!enemyWouldBeNegated || !this.hand.length) return BLOCK;
          return threat >= 72 ? 241 + threat / 10 : BLOCK;
        }
        return removing('destroy') && this.foes.some(x => this.burnValue(x) > 0) ?
          (this.foes.some(x => this.burnValue(x) >= 1000) ? 1100 : 282) : BLOCK;
      case C.slash: {
        if (c.location === GY || effect === 2) return !this.summonLocked && this.zones ? 220 : BLOCK;
        const targetsValuable = !!enemy?.targets?.some(t => t.controller === 0 &&
          [...this.board, ...this.row].some(x => slot(x) === slot(t) &&
            (slot(x) === slot(c) || BOSSES.has(x.code) || METAL_TRAPS.has(x.code) || this.preserve(x) >= 100)));
        if (effect === 1 || enemy && targetsValuable) {
          const hasEquip = !this.row.length || this.row.some(x => face(x) &&
            (has(x, MONSTER) || Boolean((x.type ?? 0) & 0x40000) || Boolean((x as Card & { equipTarget?: unknown }).equipTarget) || METAL_TRAPS.has(x.code)));
          return enemyWouldBeNegated && targetsValuable && hasEquip ? 251 : BLOCK;
        }
        return this.battlePhase && this.grave.some(x => x.race === WARRIOR) ? 205 : BLOCK;
      }
      case C.overblack:
        return !this.summonLocked && this.zones && [...this.hand, ...this.grave].some(x => (x.level ?? 0) <= 8 && this.revive(x) > 0) ?
          287 : BLOCK;
      case C.blackStone:
        return c.location === GY || effect === 1 ?
          this.grave.some(x => REDEYES.has(x.code) && has(x, MONSTER) && (x.level ?? 0) <= 7) ? 137 : BLOCK :
          !this.summonLocked && this.deckCards.some(x => REDEYES.has(x.code) && has(x, MONSTER) &&
            (x.level ?? 0) <= 7 && x.code !== C.malefic) ? 275 : BLOCK;
      case C.insight:
        return this.deckCards.some(x => REDEYES.has(x.code) && has(x, MONSTER)) ? 247 : BLOCK;
      case C.lode:
        if (c.location === HAND || !face(c) || effect === 0) return 300;
        if (this.summonLocked || this.m.lodeLock || !this.normalSupply.length || !this.zones) return BLOCK;
        if (this.live(C.redmd) && !this.used(C.redmd) && this.canReviveWithRedmd() ||
            this.live(C.blackMetal) && this.linkOne && !this.m.xyzOnly ||
            this.access(C.primiteFusion) && this.fusionLine(C.primiteFusion) ||
            this.held(C.faimena) && this.fusionLine(C.faimena, this.hand.find(x => x.code === C.faimena))) return BLOCK;
        return this.normalSupply.some(x => x.code === C.redEyes) && (this.levelSeven.length || this.access(C.maxMetalmorph)) ? 238 :
          this.access(C.drill) || this.held(C.primiteFusion) || !this.board.length ? 214 : 130;
      case C.beryl:
        if (c.location === GY || !effect && this.state.phase === 2) return 275;
        if (effect === 1) return this.deckCards.some(normalMonster) &&
          (this.access(C.primiteFusion) || this.live(C.redmd) || this.access(C.lode)) &&
          (!this.grave.some(normalMonster) || !this.fusionLine(C.primiteFusion)) ? 213 : BLOCK;
        return this.freeBackrow && this.deckCards.some(x => PRIMITE.has(x.code) && !has(x, MONSTER)) ? 310 : BLOCK;
      case C.drill:
        if (c.location === GY || effect === 1) return this.freeBackrow && this.liveBoard.some(x => PRIMITE.has(x.code)) ? 200 : BLOCK;
        if (!this.hasDrillReveal || !this.enemyField.some(x => this.drillValue(x) > 0)) return BLOCK;
        return this.ownTurn && !enemy || this.enemyField.some(x => this.drillValue(x) >= 120) ||
          removing('banish', 74, true) ? 249 + threat / 10 : BLOCK;
      case C.primiteFusion:
        if (c.location === GY || effect === 1) return BLOCK;
        return this.fusionLine(code) ? 277 : BLOCK;
      case C.roar:
        if (c.location === GY) return [...this.liveBoard, ...this.grave].some(x => this.roarTarget(x) > 0) ? 221 : BLOCK;
        return this.state.lp[0] > 2000 && this.normalSupply.length &&
          (!this.board.length && !this.summonLocked && this.deckCards.some(normalMonster) || this.battlePhase && this.threatened) ? 166 : BLOCK;
      case C.incoming:
        if (c.location === GY || effect === 1) return this.foes.some(x => !((x.position ?? ATTACK) & ATTACK) &&
          this.attackers.some(y => attack(y) > attack(x))) && this.ownTurn ? 174 : BLOCK;
        return this.metalBodies().length || this.held(C.fiendBeast) || this.held(C.redmd) ||
          this.inDeck(C.illusionist) || this.inDeck(C.fiendBeast) ? 281 : 138;
      case C.fiendBeast:
        if (c.location === HAND || effect === 1)
          return !this.summonLocked && this.zones && !this.live(C.fiendBeast) &&
            (this.inDeck(C.maxMetalmorph) && !this.access(C.maxMetalmorph) || this.access(C.maxMetalmorph) ||
             this.levelSeven.length) ? (this.grave.some(x => x.code === C.maxMetalmorph) ? 291 : 250) : BLOCK;
        return this.freeBackrow && this.deckCards.some(x => METAL_TRAPS.has(x.code)) ? 315 : BLOCK;
      case C.illusionist:
        if (effect === 1) return this.metalTargets().length && this.access(C.maxMetalmorph) &&
          !this.metalTargets().some(x => this.metalBody(c, x.code)) ? 245 : BLOCK;
        return this.freeBackrow && this.deckCards.some(x => METAL_TRAPS.has(x.code)) ? 315 : BLOCK;
      case C.fullmetal: case C.metalzoa: case C.flameSwordsman:
        if (c.location === HAND || effect === 0)
          return !this.access(C.maxMetalmorph) && this.freeBackrow && this.inDeck(C.maxMetalmorph) ?
            (this.metalBodies().length ? 293 : 228) : BLOCK;
        if (code === C.fullmetal) return enemyWouldBeNegated && (threat >= 74 || this.fullmetalLethal()) ? 271 + threat / 10 : BLOCK;
        return code === C.metalzoa && enemy && removing('destroy', 65, true) ? 237 + threat / 10 : BLOCK;
      case C.maxMetalmorph: case C.flameMetalmorph: {
        if (code === C.flameMetalmorph && desc === 96) return 300;
        const ready = code === C.maxMetalmorph ? this.metalBodies(false).length :
          this.liveBoard.some(x => METAL_BOSSES.has(x.code) || x.code === C.fiendBeast || x.code === C.illusionist ||
            x.code === C.metalClaw) &&
            this.deckCards.some(x => METAL_BOSSES.has(x.code));
        if (this.summonLocked || !ready || c.location !== SZ) return BLOCK;
        if (!this.ownTurn) return this.threatened || this.state.phase < MP1 || this.state.phase === END ? 295 : 258;
        return this.threatened || this.state.turn > 1 && this.main && this.foes.length ? 241 : BLOCK;
      }
      case C.metalClaw:
        if (c.location === HAND || effect === 0) return !this.summonLocked && this.zones &&
          this.row.some(x => !face(x) && (!METAL_TRAPS.has(x.code) || !this.metalBodies().length)) ? 232 : BLOCK;
        return effect !== 2 && [...this.deckCards, ...this.grave].some(x => METAL_TRAPS.has(x.code)) ? 258 : BLOCK;
      case C.kashtiraUnicorn: case C.fenrir:
        if (effect < 2 && !enemy && this.main && this.ownTurn) {
          return this.deckCards.some(x => KASHTIRA.has(x.code) &&
            (code === C.fenrir ? has(x, MONSTER) : !has(x, MONSTER))) ? 320 : BLOCK;
        }
        return code === C.kashtiraUnicorn ? 224 : this.enemyField.some(x => face(x) && this.removal(x, 'banish', true) > 0) ? 245 : BLOCK;
      case C.planet:
        if (c.location === HAND || !face(c) || effect === 0) return 303;
        return removing('destroy', 1, true) ? 238 : BLOCK;
      case C.terraforming: return this.inDeck(C.planet) ? 303 : BLOCK;
      case C.theosis:
        if (c.location === BANISHED) return this.removed.some(x => KASHTIRA.has(x.code) && x.code !== C.theosis) ? 260 : BLOCK;
        return !this.summonLocked && !this.m.fusionOnly && this.zones && this.liveBoard.some(x => KASHTIRA.has(x.code) &&
          this.deckCards.some(y => KASHTIRA.has(y.code) && has(y, MONSTER) && y.attribute !== x.attribute)) ? 285 : BLOCK;
      case C.riseheart:
        if (c.location === HAND || effect === 0) return !this.summonLocked && !this.m.fusionOnly &&
          this.levelSeven.some(x => KASHTIRA.has(x.code)) && this.zones ? 266 : BLOCK;
        return this.levelSeven.length && c.level !== 7 &&
          this.deckCards.some(x => KASHTIRA.has(x.code) && x.code !== C.riseheart) ? 292 : BLOCK;
      case C.birth:
        if (c.location === HAND || !face(c) || effect === 0) return 284;
        if (effect === 2 || !this.ownTurn) return this.foeGrave.length >= 3 && this.foeGrave.some(x =>
          this.removal(x, 'banish') >= 72) ? 222 : BLOCK;
        return !this.summonLocked && this.zones && [...this.grave, ...this.removed].some(x =>
          KASHTIRA.has(x.code) && has(x, MONSTER)) ? 288 : BLOCK;
      case C.faimena:
        if (c.location === GY || effect === 1) return this.dracotailSetAvailable() ? 315 : BLOCK;
        if (!this.fusionLine(code, c)) return BLOCK;
        return this.threatened ? 297 : this.ownTurn ? 270 : this.state.phase === END || this.foes.length ? 242 : 173;
      case C.urglua:
        if (c.location === GY || effect === 1) return this.dracotailSetAvailable() ? 314 : BLOCK;
        return this.deckCards.some(x => DRACOTAIL_MONSTERS.has(x.code) && x.code !== code) ? 313 : BLOCK;
      case C.lucias:
        if (effect === 1) return this.grave.some(x => DRACOTAIL_MONSTERS.has(x.code) && x.race === SPELLCASTER) ? 252 : BLOCK;
        return this.dracotailSetAvailable() ? 315 : BLOCK;
      case C.ketu:
        return this.deckCards.some(x => DRACOTAIL_MONSTERS.has(x.code) && has(x, MONSTER)) ? 298 : BLOCK;
      case C.rahu:
        return this.fusionLine(code) && (!this.live(C.blackMetal) || !this.linkOne || this.m.fusionOnly) ? 266 : BLOCK;
      case C.gulamel:
        if (c.location === GY || effect === 1) return !this.summonLocked && this.zones ? 264 : BLOCK;
        return removing('return', 1, true) || this.foeGrave.some(x => this.removal(x, 'return') >= 69) ||
          this.board.some(x => x.code === C.blackMetal) ? 273 : BLOCK;
      case C.arthall:
        if (c.location === GY || effect === 1) return !this.summonLocked && this.zones ? 264 : BLOCK;
        return removing('destroy', 1, true) ? 272 : BLOCK;
      case C.horn: {
        const oppSpell = !!enemy && enemy.location === SZ && this.foeRow.some(x =>
          x.code === enemy.card && (enemy.sequence === undefined || x.sequence === enemy.sequence) &&
          face(x) && !disabled(x) && Boolean((x.type ?? 0) & 0x2));
        return oppSpell && !publicProtocolProtection(enemy, this.context) && threat >= 69 ? 250 : BLOCK;
      }
      case C.sting:
        return this.foeGrave.some(x => this.removal(x, 'banish') >= (enemy?.location === GY ? 60 : 88)) ? 237 : BLOCK;
      case C.sealedKnight:
        return !this.summonLocked && this.zones && this.grave.some(x => x.race === DRAGON) &&
          this.grave.some(x => x.race === SPELLCASTER) ? 251 : BLOCK;
      case C.volnigesh:
        return this.enemyField.some(x => face(x) && this.removal(x, 'destroy', true) >= 65) &&
          (this.ownTurn || removing('destroy', 68, true) || this.threatened) ? 266 : BLOCK;
      case C.darkArmed: return removing('destroy', 60, true) ? 277 : BLOCK;
      case C.rebellion:
        if (c.location === SZ) return this.deckCards.some(x => has(x, 0x1000000)) ? 141 : BLOCK;
        if (effect === 2 || c.location === EXTRA) return 185;
        return this.foes.some(x => (x.level ?? 0) > 0 && (x.level ?? 0) <= 7 && this.removal(x, 'destroy') > 0) ||
          this.state.phase === MP1 && this.foes.length === 0 ? 306 : BLOCK;
      case C.overlord:
        if (c.location === SZ) return !this.summonLocked && this.inExtra(C.rebellion) && !this.m.fusionOnly ? 284 : BLOCK;
        return effect === 2 || c.location === EXTRA ? 187 : BLOCK;
      case C.goddess:
        return effect === 1 ? enemy && enemyWouldBeNegated && publicEffectRevivesFromGrave(enemy) ? 270 : BLOCK :
          this.foes.some(x => face(x) && publicNegationTargetValue(x, { ...this.context, targeted: false }) > 0) ? 295 : BLOCK;
      case C.linkuriboh: {
        if (this.ownTurn || !this.battlePhase) return BLOCK;
        const attacker = this.foes.find(x => this.m.battleAttacker && slot(x) === slot(this.m.battleAttacker));
        if (c.location === GY) return !this.summonLocked && this.board.some(x => x.level === 1 && this.preserve(x) < 90) ? 193 : BLOCK;
        return (attacker ? attack(attacker) > 0 : this.foes.some(x => attack(x) >= 1000)) ? 278 : BLOCK;
      }
      case C.linkSpider:
        return !this.summonLocked && this.zones && this.hand.some(x => normalMonster(x) && (x.level ?? 0) <= 4) ? 219 : BLOCK;
      case BARONNE:
        if (effect === 2 || desc === 0 && this.state.phase === STANDBY) return this.baronneReturn(c) ? 251 : BLOCK;
        if (effect === 1) return enemyWouldBeNegated && threat >= 70 ? 259 : BLOCK;
        return removing('destroy', 55, true) ? 272 : BLOCK;
      default: return this.supportActivation(c, effect, desc);
    }
  }

  private namedCounterTarget(c: Card, building = false) {
    const top = this.activeChains.at(-1);
    const chains = building && top?.owner === 0 && top.card === c.code ? this.activeChains.slice(0, -1) : this.activeChains;
    const frame = { ...this.frame, chains, cards: [...this.cards, ...this.deckCards.filter(x =>
      !this.cards.some(y => y.controller === 0 && y.location === DECK && y.code === x.code))] };
    const enemy = chains.at(-1);
    if (!enemy || enemy.owner !== 1 || enemy.disabled) return;
    if (this.ownTurn && (enemy.card !== C.droll || this.hasOpeningLine()) &&
        (!this.summonLocked || enemy.card === C.droll)) {
      const tax = drawInterruptionCounterTarget(c, frame);
      if (tax !== undefined) return tax;
    }
    const protectsStarter = namedStarterProtection(c, frame, STARTER_EFFECTS, e => e.location === MZ);
    if (protectsStarter !== undefined) return protectsStarter;
    if (c.code === C.calledBy) return calledEffectTarget(c, frame) ?? calledRevivalTarget(c, frame);
    return (BOSSES.has(enemy.card) && enemy.location === MZ || assessPublicEffect(enemy, frame).priority >= 90) &&
      this.inDeck(enemy.card) ? enemy.card : undefined;
  }

  private foeHandSize() {
    return this.state.counts?.[1]?.[String(HAND)] ?? this.cards.filter(c => c.controller === 1 && c.location === HAND).length;
  }
  private talentsTarget(c: Card) {
    if (c.controller !== 1 || c.location !== MZ) return BLOCK;
    const value = this.removal(c, 'send');
    if (value <= 0) return 75;
    const lethal = this.state.phase === MP1 && this.safe(c, this.foes.filter(x => slot(x) !== slot(c))) &&
      this.damageToEnemy(attack(c)) >= this.state.lp[1];
    return 102 + value + attack(c) / 40 + (BOSSES.has(c.code) && face(c) ? 25 : 0) + (lethal ? 240 : 0);
  }
  private hasOpeningLine() {
    return this.hand.some(x => this.normalScore(x) >= 200) || this.access(C.lode) ||
      this.held(C.blackMeteor) && this.normalSupply.some(x => x.location !== GY && (x.level ?? 0) >= 5) ||
      this.held(C.fiendBeast) && this.inDeck(C.maxMetalmorph);
  }
  private prosperityCost(c: Card, duplicate: boolean) {
    if (duplicate) return 350;
    switch (c.code) {
      case C.rebellion: case C.overlord:
        return this.state.turn > 1 && this.rebellionDamage() >= this.state.lp[1] ? 30 : 245;
      case C.darkArmed: return this.enemyField.length >= 2 ? 110 : 294;
      case C.linkSpider: return 300;
      case C.typhon: case C.zeus: return this.state.turn > 1 && this.enemyField.length ? 75 : 255;
      case C.goddess: return this.foes.some(x => REFLECTORS.has(x.code) || x.code === C.dragoon) ? 56 : 214;
      case C.striker: return this.held(C.blackMetal) || this.inDeck(C.blackMetal) ? 18 : 173;
      case C.spheres: case C.volnigesh: case C.flare: case C.sp: case C.linkuriboh: return 100;
      default: return 170;
    }
  }
  private prosperityPick(c: Card) {
    if (c.code === C.blackMetal) return !this.held(c.code) && this.linkOne ? 340 : 135;
    if (c.code === C.beryl || c.code === C.lode) return !this.access(c.code) && !this.hasOpeningLine() ? 330 :
      !this.access(c.code) ? 244 : 135;
    if (c.code === C.drill && !this.access(c.code)) return this.hasDrillReveal ? 325 : 229;
    if (c.code === C.maxMetalmorph && !this.access(c.code) && this.metalBodies().length) return 314;
    if (c.code === C.incoming && !this.held(c.code) && (this.inDeck(C.fiendBeast) || this.metalBodies().length)) return 276;
    if (c.code === C.maxx || c.code === C.ash || c.code === C.imperm || c.code === C.calledBy)
      return this.held(c.code) ? 149 : 247;
    if (c.code === C.blackMeteor && !this.held(c.code) && this.normalSupply.some(normalMonster))
      return this.levelSeven.length ? 319 : 258;
    return 90 + this.preserve(c) / 2;
  }
  private baronneReturn(c: Card) {
    if (c.controller !== 0 || c.location !== MZ || disabled(c) || this.summonLocked || this.state.phase !== STANDBY) return false;
    const score = Math.max(BLOCK, ...this.grave.map(x => this.baronneTarget(x)));
    return score >= (this.m.baronneSpent.has(slot(c)) ? 215 : 310);
  }
  private baronneTarget(c: Card) {
    if (c.controller !== 0 || c.location !== GY || (c.level ?? 0) < 1 || (c.level ?? 0) > 9) return BLOCK;
    if (c.code === C.fenrir) return 304;
    if (c.code === C.fullmetal && (c.status ?? 0) & 8) return 349;
    return this.revive(c) + (this.ownTurn ? 0 : c.code === C.kashtiraUnicorn ? 18 : 0);
  }

  private canReviveWithRedmd() {
    return !this.summonLocked && this.zones && [...this.grave, ...this.hand].some(x =>
      x.code !== C.redmd && x.race === DRAGON && this.revive(x) > 0 &&
      (x.location === GY || !has(x, FUSION | SYNCHRO | XYZ | LINK)));
  }

  private betterSummonLine() {
    return this.held(C.blackMetal) && this.linkOne && this.inDeck(C.redmd) ||
      this.held(C.beryl) && (this.inDeck(C.lode) || this.access(C.lode)) && (this.inDeck(C.drill) || this.access(C.drill)) ||
      this.held(C.kashtiraUnicorn) && (this.inDeck(C.theosis) || this.access(C.theosis)) ||
      this.held(C.faimena) && this.fusionLine(C.faimena, this.hand.find(c => c.code === C.faimena)) ||
      this.access(C.rahu) && this.fusionLine(C.rahu) ||
      this.held(C.fiendBeast) && (this.inDeck(C.maxMetalmorph) || this.access(C.maxMetalmorph));
  }
  private dracotailSetAvailable() {
    return this.freeBackrow && this.deckCards.some(c => DRACOTAIL_BACKROW.has(c.code));
  }
  private burnValue(c: Card) {
    if (c.location !== MZ || this.removal(c, 'destroy') <= 0) return BLOCK;
    const damage = this.damageToEnemy(originalAttack(c));
    return (damage >= this.state.lp[1] ? 1000 : 0) + damage / 25 + this.removal(c, 'destroy') / 8;
  }
  private fullmetalLethal() {
    return this.foes.some(c => (c.position ?? ATTACK) & ATTACK && this.damageToEnemy(originalAttack(c)) >= this.state.lp[1]);
  }

  private roarTarget(c: Card): number {
    if (c.controller !== 0 || !normalMonster(c) || c.location !== MZ && c.location !== GY ||
        c.location === MZ && (!face(c) || c.targetable === false)) return BLOCK;
    const removal = Math.max(BLOCK, ...this.foes.filter(x => face(x) && !has(x, TOKEN) && attack(x) < attack(c))
      .map(x => this.removal(x, 'banish')));
    return removal > 0 ? removal + attack(c) / 1000 : BLOCK;
  }

  private paterRevival(c: Card): number {
    if (c.location !== BANISHED || !face(c) || !has(c, MONSTER) || !((c.attribute ?? 0) & (LIGHT | DARK)) ||
        c.targetable === false || has(c, FUSION | SYNCHRO | XYZ | LINK) && c.status !== undefined && !(c.status & 8) ||
        this.m.fusionOnly || this.m.xyzOnly || this.m.lodeLock && has(c, EFFECT)) return BLOCK;
    return Math.max(80, this.revive(c)) + Number(c.controller === 1) * 40 + attack(c) / 100;
  }

  private paterCounter(c: Card, enemy = this.enemyLink): number {
    if (c.location !== BANISHED || !face(c) || c.targetable === false || !enemy ||
        !((this.cards.find(x => x.code === enemy.card && x.controller === 1)?.type ??
          PRINTED[enemy.card]?.[0] ?? (enemy.location === SZ ? 0 : MONSTER)) & MONSTER) || this.threat() < 72) return BLOCK;
    if (c.controller === 1)
      return publicProtocolProtection(enemy, this.context) ? BLOCK : 420 - this.removal(c, 'banish');
    const source = this.foes.find(x => x.code === enemy.card && x.sequence === enemy.sequence && enemy.location === MZ);
    if (!source) return BLOCK;
    const destroy = this.removal(source, 'destroy');
    return destroy >= 80 || destroy > 0 && assessPublicEffect(enemy, this.context).removalStops ?
      destroy + 120 - this.preserve(c) / 2 : BLOCK;
  }

  private supportActivation(c: Card, effect: number, desc: number): number {
    const enemy = this.enemyLink;
    const threat = this.threat();
    const worthwhile = (cards: Card[], mode: RemovalMode, threshold = 65) =>
      cards.some(x => this.removal(x, mode, true) >= threshold);
    switch (c.code) {
      case C.spheres:
        if (c.location === GY || effect === 1) return !this.summonLocked && this.zones &&
          [...this.deckCards, ...this.hand].some(x => x.race === DRAGON && !METAL_BOSSES.has(x.code)) ? 317 : BLOCK;
        if (this.ownTurn || c.sequence < 5 || !this.enemyField.some(x => face(x) && this.removalWindow(x, 'return', false) >= 70))
          return BLOCK;
        return threat >= 80 || this.battlePhase || this.state.phase === END || this.foes.length >= 2 || enemy && publicEffectSpecialSummons(enemy) ? 257 : BLOCK;
      case C.striker:
        return effect === 1 && this.board.some(x => x.code === C.blackMetal) &&
          this.grave.some(x => x.code !== C.striker && x.code !== C.redmd) ? 231 : BLOCK;
      case C.anima: return this.animaTargets().length ? 246 : BLOCK;
      case C.sp:
        if (effect === 1) return !!enemy && this.foes.some(x => face(x) && this.removalWindow(x, 'banish', true) >= 78) ? 245 : BLOCK;
        if (this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 && this.projectDamage() >= this.state.lp[1])
          return BLOCK;
        return worthwhile(this.enemyField, 'banish', 57) || worthwhile(this.foeGrave, 'banish', 65) ? 244 : BLOCK;
      case C.ip:
        return !this.ownTurn && this.inExtra(C.sp) && this.enemyField.length > 0 &&
          this.liveBoard.some(x => x.code !== C.ip && this.preserve(x) < 100) &&
          (this.threatened || this.enemyField.some(x => this.removalWindow(x, 'banish') >= 88)) ? 238 : BLOCK;
      case C.zeus: {
        if (zeusReload(desc)) return (c.overlays?.length ?? 0) < 2 ? 300 : 180;
        return zeusWipe(c, this.activeChains, zeusGain(this.cards, c, x => this.preserve(x)) >=
          (this.threatened ? 35 : 85)) ? 286 : BLOCK;
      }
      case C.typhon: return this.foes.some(x => this.removal(x, 'return', false) >= 65) ? 245 : BLOCK;
      case ARISE_HEART:
        if (effect === 1) return 300;
        return worthwhile(this.enemyField, 'banish', 78) ? 259 : BLOCK;
      case C.bigEye:
        return worthwhile(this.foes, 'send') ? 306 : BLOCK;
      case C.undead:
        return !this.ownTurn && worthwhile([...this.foes.filter(x => !!((x.position ?? ATTACK) & ATTACK)), ...this.foeGrave], 'send') ?
          269 : BLOCK;
      case C.eater:
        return enemyWouldBeCountered(enemy, this.context) && threat >= 68 ? 243 : BLOCK;
      case C.happiness:
        return this.foes.some(x => publicNegationTargetValue(x, this.context) >= 90) ? 273 : BLOCK;
      case C.dracossack:
        return effect === 0 && this.zones ? 220 : worthwhile(this.enemyField, 'destroy') ? 244 : BLOCK;
      case C.disPater: {
        if (desc === 0) return !this.summonLocked && this.zones &&
          this.cards.some(x => this.paterRevival(x) > 0) ? 271 : BLOCK;
        if (effect !== 0 && effect !== 1) return BLOCK;
        const best = Math.max(BLOCK, ...this.cards.filter(x => x.controller === 1 - effect)
          .map(x => this.paterCounter(x, enemy)));
        return best > 0 ? 230 + best / 5 : BLOCK;
      }
      case C.accesscode: return effect === 0 ? 304 : worthwhile(this.enemyField, 'destroy') ? 305 : BLOCK;
      case C.dharc:
        if (c.location === GY) return this.inDeck(C.blackMetal) || this.inDeck(C.urglua) ? 229 : BLOCK;
        return !this.summonLocked && this.zones && this.foeGrave.some(x => x.attribute === DARK && has(x, MONSTER)) ? 260 : BLOCK;
      case C.selene: return !this.summonLocked && this.zones && [...this.grave, ...this.hand].some(x => x.race === SPELLCASTER) ? 252 : BLOCK;
      case C.unicorn: return this.hand.length && worthwhile(this.enemyField, 'return') ? 249 : BLOCK;
      case C.soldier: return worthwhile(this.enemyField, 'banish') ? 247 : this.ownTurn && this.battlePhase ? 171 : BLOCK;
      case C.chocolat: return !this.summonLocked && worthwhile(this.foes, 'send') ? 208 : BLOCK;
      case C.malong: return worthwhile(this.enemyField, 'return') ? 236 : BLOCK;
      case C.millennium:
        return !!enemy && (enemy.location & (HAND | MZ | GY)) !== 0 &&
          [...this.foes, ...this.foeGrave].some(x => x.code === enemy.card && has(x, MONSTER)) && threat >= 60 ? 255 : BLOCK;
      case C.ultimateSlayer:
        return this.foes.some(x => this.slayerValue(x) > 0) ? 348 : BLOCK;
      case C.evenly:
        return this.enemyField.length >= this.board.length + this.row.length + (c.location === HAND ? 2 : 1) ? 281 : BLOCK;
      case C.blizzard:
        return !!enemy && enemy.location === SZ && threat >= 73 &&
          this.foeRow.some(x => x.code === enemy.card && has(x, SPELL) && face(x)) ? 253 : BLOCK;
      case C.oneForOne:
        return !this.summonLocked && this.zones && this.hand.some(x => has(x, MONSTER)) &&
          (this.inDeck(C.blackMetal) && this.linkOne || this.inDeck(C.illusionist) || this.inDeck(C.blackStone)) ? 288 : BLOCK;
      case C.evilDragon:
        return c.location === GY ? !this.summonLocked && this.zones && worthwhile(this.foes, 'send') ? 244 : BLOCK :
          !this.summonLocked && this.zones && (this.levelSeven.length || this.access(C.maxMetalmorph) && !this.metalBodies().length) &&
            [...this.hand, ...this.board].some(x => x !== c && x.code !== c.code && x.attribute === DARK && this.preserve(x) <= 95) ? 225 : BLOCK;
      case C.timeWizard:
        return this.inDeck(C.timeEngine) || this.inDeck(C.giltia) ? 203 :
          this.timeWizardFlipValue() > 0 ? 219 : BLOCK;
      case C.timeEngine:
        if (c.location === GY) return this.inDeck(C.timeWizard) ? 208 : BLOCK;
        return !this.summonLocked && this.zones ? 245 : BLOCK;
      case C.mausoleum:
        if (effect === 0) return this.board.some(normalMonster) && this.deckCards.some(normalMonster) &&
          this.access(C.primiteFusion) ? 241 : BLOCK;
        return this.roomForMausoleum() ? 200 : BLOCK;
      case C.spirit:
        if (effect === 2 || c.location === GY) return BLOCK;
        return this.inDeck(C.mausoleum) ? 240 : BLOCK;
      case C.fissure: return !this.board.length && this.state.phase === END ? 150 :
        !this.hand.some(x => x.code === C.blackMetal || x.code === C.fiendBeast) && !this.live(C.blackMetal) ? 130 : BLOCK;
      case C.limiter: {
        if (!this.ownTurn || !this.battlePhase) return BLOCK;
        const readyMachines = this.attackers.filter(x => x.race === MACHINE && attack(x) > 0);
        if (!readyMachines.length) return BLOCK;
        const affectedMachines = this.liveBoard.filter(x => x.race === MACHINE);
        const endPhaseLoss = affectedMachines.reduce((sum, x) =>
          sum + (BOSSES.has(x.code) && !disabled(x) ? 130 : 40) + attack(x) / 100, 0);
        if (!this.foes.length) {
          const baseDirect = this.damageToEnemy(this.attackers.reduce((sum, x) =>
            sum + (this.safe(x) ? attack(x) : 0), 0));
          const boostedDirect = this.damageToEnemy(this.attackers.reduce((sum, x) =>
            sum + (this.safe(x) ? (x.race === MACHINE ? attack(x) * 2 : attack(x)) : 0), 0));
          return boostedDirect >= this.state.lp[1] && baseDirect < this.state.lp[1] ? 340 : BLOCK;
        }
        let bestBossClear = 0;
        for (const m of readyMachines) {
          const doubled = { ...m, attack: attack(m) * 2 };
          for (const f of this.foes) {
            if (!face(f) || REFLECTORS.has(f.code) && !disabled(f)) continue;
            const defending = Boolean((f.position ?? ATTACK) & 12);
            const foePower = defending ? (f.defense ?? 0) : attack(f);
            const baseWins = attack(m) > foePower && publicBattleAttackValue(m, f, { cards: this.cards }) > 0;
            const boostedWins = attack(doubled) > foePower && publicBattleAttackValue(doubled, f, { cards: this.cards }) > 0;
            if (!boostedWins) continue;
            const battleDmg = defending ? 0 : this.damageToEnemy(Math.max(0, attack(doubled) - foePower));
            const baseDmg = baseWins && !defending ? this.damageToEnemy(Math.max(0, attack(m) - foePower)) : 0;
            const otherDirect = this.foes.length === 1
              ? this.damageToEnemy(this.attackers.filter(x => slot(x) !== slot(m) && this.safe(x))
                  .reduce((sum, x) => sum + (x.race === MACHINE ? attack(x) * 2 : attack(x)), 0))
              : 0;
            const baseOtherDirect = this.foes.length === 1
              ? this.damageToEnemy(this.attackers.filter(x => slot(x) !== slot(m) && this.safe(x))
                  .reduce((sum, x) => sum + attack(x), 0))
              : 0;
            if (battleDmg + otherDirect >= this.state.lp[1] && baseDmg + baseOtherDirect < this.state.lp[1]) return 340;
            const anyAlreadyBeats = this.attackers.some(x =>
              attack(x) > foePower && publicBattleAttackValue(x, f, { cards: this.cards }) > 0);
            if (!anyAlreadyBeats) {
              const clearVal = this.removal(f, 'send', false);
              if (clearVal >= 95 && clearVal > endPhaseLoss) bestBossClear = Math.max(bestBossClear, clearVal);
            }
          }
        }
        return bestBossClear > 0 ? 260 : BLOCK;
      }
      case C.doubleSummon:
        return this.hand.filter(x => this.normalScore(x) >= 180).length >= (this.m.summoned ? 1 : 2) ? 273 : BLOCK;
      case C.leftArm:
        return !this.redEyesFusionAvailable || this.m.summoned || this.betterSummonLine() ? BLOCK :
          this.inDeck(C.redEyesFusion) && !this.access(C.redEyesFusion) && this.hand.length <= 4 ? 163 : BLOCK;
      case C.metamorphosis:
        return !this.summonLocked && !this.m.xyzOnly && this.inExtra(C.millennium) &&
          this.liveBoard.some(x => x.level === 1 && x.code !== C.blackMetal && !BOSSES.has(x.code)) ? 181 : BLOCK;
      case C.giltia:
        return effect === 1 ? worthwhile(this.foes, 'banish') ? 272 : BLOCK : this.hand.length && this.inDeck(C.fiendBeast) ? 235 : BLOCK;
      case C.lubellion:
        return c.location === HAND && this.deckCards.some(x => BYSTIALS.has(x.code) && x.code !== c.code) ? 251 :
          this.inDeck(C.rebirth) && !this.access(C.rebirth) ? 266 : BLOCK;
      case C.magnamhut: case C.druis: case C.baldrake:
        if (c.location === HAND) return !this.summonLocked && this.zones &&
          [...this.grave, ...this.foeGrave].some(x => this.bystialTarget(x) >= (this.ownTurn ? 0 : 75)) ? 253 : BLOCK;
        if (c.code === C.baldrake) return this.foes.some(x => has(x, 0x80 | FUSION | SYNCHRO | XYZ | LINK) && face(x) &&
          this.removal(x, 'banish', true) >= 76) && this.board.some(x => slot(x) !== slot(c) &&
          !!((x.attribute ?? 0) & (LIGHT | DARK)) && this.preserve(x) < 130) ? 276 : BLOCK;
        return c.code === C.magnamhut ? 271 : worthwhile(this.foes, 'send') ? 273 : BLOCK;
      case C.rebirth:
        if (this.enemyLink || !this.ownTurn) return !this.summonLocked && this.zones &&
          this.grave.some(x => x.code === C.magnamhut || x.code === C.druis) &&
          (this.m.recentSummon?.controller === 1 || this.threatened) ? 242 : BLOCK;
        return this.hand.some(x => BYSTIALS.has(x.code)) || this.grave.some(x => BYSTIALS.has(x.code)) ? 192 : BLOCK;
      default: return BLOCK;
    }
  }

  private timeWizardFlipValue() {
    const opposing = this.foes.reduce((sum, c) => sum + Math.max(0, this.removal(c, 'destroy')), 0);
    const own = this.board.reduce((sum, c) => sum + (c.code === C.dragoon || c.code === C.flare && !!c.overlays?.length ?
      0 : this.preserve(c)), 0);
    if (!opposing) return 0;
    const canUseOverblack = !this.summonLocked && !this.m.xyzOnly && this.inExtra(C.overblack);
    return opposing - own + (canUseOverblack ? 100 : 0) - 65;
  }

  private roomForMausoleum() {
    return !this.access(C.planet) && (this.inDeck(C.darkMagician) || this.inDeck(C.redEyes));
  }
  private ancientAlternatives() {
    return this.board.some(normalMonster) || this.row.some(c => face(c) && normalMonster(c));
  }
  private slayerValue(c: Card) {
    const mask = FUSION | SYNCHRO | XYZ | LINK | 0x1000000;
    return this.extra.some(x => (x.type ?? 0) & (c.type ?? 0) & mask) ? this.removal(c, 'return', true) : BLOCK;
  }
  private bystialTarget(c: Card) {
    if (!has(c, MONSTER) || !((c.attribute ?? 0) & (LIGHT | DARK))) return BLOCK;
    if (c.controller === 1) return 50 + this.removal(c, 'banish');
    if (c.code === C.redEyes || c.code === C.blackMetal && this.held(C.redmd)) return -140;
    return 32 - this.preserve(c) / 4;
  }
  private banishForRedmd(c: Card) {
    if (c.code === C.striker || c.code === C.spirit) return 290;
    if (c.code === C.blackMetal && this.linkOne && !this.m.xyzOnly && !this.m.fusionOnly) return BLOCK;
    if (BOSSES.has(c.code) || c.code === C.beryl && this.access(C.primiteFusion)) return BLOCK;
    if (this.access(C.maxMetalmorph) && this.metalBodies().length === 1 && this.metalBodies()[0] && slot(c) === slot(this.metalBodies()[0]))
      return BLOCK;
    return 140 - this.preserve(c);
  }

  private backrowScore(c: Card) {
    if (this.live(C.dragoon) && this.hand.length === 1 && !this.used(C.dragoon, 1)) return BLOCK;
    if (c.code === C.imperm) return this.board.length ? 120 : 82;
    if (c.code === C.calledBy) return this.board.length && !this.row.some(x => x.code === c.code) ? 108 : BLOCK;
    if (c.code === C.maxMetalmorph) return !this.row.some(x => x.code === c.code) ? this.metalBodies().length ? 175 : 108 : BLOCK;
    if (c.code === C.flameMetalmorph) return this.liveBoard.some(x => METAL_BOSSES.has(x.code) || x.code === C.fiendBeast) ? 125 : BLOCK;
    if (c.code === C.drill) return this.hasDrillReveal && !this.row.some(x => x.code === c.code) ? 157 : BLOCK;
    if (c.code === C.horn || c.code === C.sting || c.code === C.blizzard || c.code === C.timeEngine)
      return this.row.some(x => x.code === c.code) ? BLOCK : 104;
    if (c.code === C.evenly) return this.board.length < 2 && this.row.length < 2 && this.state.phase === MP2 ? 78 : BLOCK;
    return BLOCK;
  }

  private command() {
    const mandatory = this.choices.filter(x => x.card?.forced);
    if (this.p.forced && !mandatory.length) this.fail('forced chain has no forced candidates');
    const phaseExit = this.choices.some(x => x.label === L.main2 || x.label === L.end || x.label === L.pass);
    const forcedBattle = this.p.opcode === 11 && !phaseExit && this.choices.some(x => x.label === L.battle);
    const order = rank(mandatory.length ? mandatory : this.choices, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      const desc = o.descriptionId ?? c?.description ?? 0;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.battle:
          if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return BLOCK;
          if (forcedBattle) return 2;
          if (this.projectDamage() >= this.state.lp[1]) return 390;
          if (this.attackers.some(x => this.safe(x))) return 131;
          return !this.nightmarePain && this.access(C.evenly) &&
            this.enemyField.length >= this.board.length + this.row.length + 2 ? 127 : BLOCK;
        case L.activate: case L.chain: {
          if (!c?.code) this.fail('activation has no card');
          const score = this.activation(c, desc);
          if (this.ownTurn && c.location === HAND && this.live(C.dragoon) && this.hand.length === 1 &&
              !this.used(C.dragoon, 1) && score < 1000 && o.label !== L.chain) return BLOCK;
          return score;
        }
        case L.normal: return this.taxed(this.normalScore(c ?? this.fail('normal summon has no card')), [HAND], false, true);
        case L.special: return this.specialScore(c ?? this.fail('special summon has no card'));
        case L.attack:
          if (!c) this.fail('attack has no card');
          if (!this.safe(c)) return BLOCK;
          const targets = this.battleTargets(this.foes);
          const direct = !this.m.noDirectAttacks && (!targets.length || c.direct && targets === this.foes);
          return direct ? 180 + attack(c) / 80 + (this.attackLine(c) >= this.state.lp[1] ? 1000 : 0) :
            170 + Math.max(...targets.map(x => this.attackLine(c, x))) - attack(c) / 90;
        case L.repos:
          if (!c) this.fail('position change has no card');
          if (forcedBattle && this.nightmarePain && !has(c, LINK) && !!((c.position ?? ATTACK) & ATTACK) &&
              this.battleTargets(this.foes).some(x => this.battleLoss(c, x) > 0)) return 191;
          return this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 &&
            !((c.position ?? ATTACK) & ATTACK) && this.safe(c) ? 175 + attack(c) / 100 : BLOCK;
        case L.setSpell: return this.backrowScore(c ?? this.fail('backrow set has no card'));
        case L.setMonster:
          if (!c) this.fail('monster set has no card');
          return !this.board.length && !this.summonLocked && !GENERIC_HANDTRAPS.has(c.code) &&
            (c.level ?? 0) < 5 && (c.defense ?? 0) >= 1400 ? 62 : BLOCK;
        default: this.fail(`unrecognized native command ${o.label}`);
      }
    });
    let best = order[0];
    if (!best) this.fail('native command has no choices');
    let required = false;
    if (!mandatory.length && !phaseExit && this.ownTurn && this.battlePhase && this.p.opcode === 10) {
      const targets = this.battleTargets(this.foes);
      const forced = publicRequiredAttack(this.choices, o => o.card?.direct || !targets.length ? 0 :
        -Math.min(...targets.map(foe => this.battleLoss(this.detail(o.card!), foe))));
      if (forced && (best.score < 0 || best.item.label === L.attack)) {
        best = order.find(x => x.item === forced)!;
        required = true;
      }
    }
    if (!mandatory.length && !required && best.score < 0) this.fail('no safe native command or legal pass');
    const o = best.item;
    const c = o.card ? this.detail(o.card) : undefined;
    if (c) {
      const kind = o.label === L.attack ? 'attack' : o.label === L.activate || o.label === L.chain ? 'activate' :
        o.label === L.normal || o.label === L.special || o.label === L.setMonster ? 'summon' : 'set';
      this.m.intent = { kind, card: c, desc: o.descriptionId ?? c.description };
      this.m.attacker = kind === 'attack' ? c : undefined;
      this.m.requiredAttack = kind === 'attack' && required;
    } else if (o.label !== L.pass) {
      this.m.intent = this.m.attacker = undefined;
      this.m.requiredAttack = false;
    }
    const reason = required && c ? `Required attack with ${name(c.code)} · minimize loss` :
      o.label === L.battle && forcedBattle ? 'Enter required Battle Phase' :
      o.label === L.battle && this.projectDamage() >= this.state.lp[1] ? 'Battle phase · projected lethal' :
      c ? `${o.label} ${name(c.code)}` : o.label;
    return this.emit({ value: o.value }, reason, c?.code);
  }

  private revive(c: Card) {
    if (!has(c, MONSTER) || METAL_BOSSES.has(c.code) || c.code === C.malefic) return BLOCK;
    switch (c.code) {
      case C.redmd: return this.used(C.redmd) ? 203 : 285;
      case C.blackMetal: return this.linkOne && !this.m.xyzOnly && !this.m.fusionOnly && !this.m.lodeLock ? 271 : 174;
      case C.redEyes: return (this.levelSeven.length || this.access(C.maxMetalmorph) ? 245 : 204) + Number(this.access(C.drill)) * 18;
      case C.darkMagician: return this.held(C.faimena) && this.inExtra(C.dragoon) ? 251 : 181;
      case C.beryl: return this.access(C.primiteFusion) ? 242 : 161;
      case C.urglua: return this.inDeck(C.faimena) ? 262 : 163;
      case C.fenrir: case C.kashtiraUnicorn: return 250;
      case C.illusionist: return this.inDeck(C.maxMetalmorph) ? 253 : 112;
      default: return 95 + attack(c) / 30 + Number((c.level ?? 0) === 7) * this.levelSeven.length * 22;
    }
  }

  private normalValue(c: Card) {
    if (!normalMonster(c)) return BLOCK;
    if (c.code === C.darkMagician && this.inExtra(C.dragoon) && !this.board.some(x => x.code === c.code) &&
        (this.held(C.faimena) || !this.normalSupply.some(x => x.code === C.redEyes))) return 290;
    if (c.code === C.redEyes) return 270 + this.levelSeven.length * 15 + Number(this.access(C.maxMetalmorph)) * 12;
    return 183 + attack(c) / 65;
  }

  private blackMetalSearch(code: number) {
    switch (code) {
      case C.redmd:
        return !this.held(code) && this.liveBoard.some(c => c.race === DRAGON && this.banishForRedmd(c) > 0) &&
          !this.summonLocked ? 360 : this.held(code) ? 74 : 214;
      case C.blackMeteor:
        return !this.held(code) && this.normalSupply.some(c => (c.level ?? 0) >= 5 && c.location !== GY) && !this.summonLocked ?
          (this.levelSeven.length ? 347 : 310) : 104;
      case C.fullmetal: return !this.access(C.maxMetalmorph) && this.inDeck(C.maxMetalmorph) && !this.held(code) ?
        (this.metalBodies().length ? 333 : 238) : 80;
      case C.metalClaw: return this.access(C.maxMetalmorph) && !this.held(code) ? 246 : 119;
      case C.redEyesFusion: return this.redEyesFusionAvailable && !this.access(code) ? 252 : 90;
      case C.insight: return !this.held(code) && this.inDeck(C.redEyesFusion) ? 225 : 78;
      case C.redEyes: return this.live(C.birth) || this.live(C.redmd) ? 227 : 112;
      default: return 90;
    }
  }

  private primiteValue(c: Card, source: number) {
    const preparing = this.held(C.faimena) || this.live(C.redmd) && !this.used(C.redmd);
    switch (c.code) {
      case C.lode:
        return !this.access(c.code) && this.normalSupply.length ? 319 : 111;
      case C.beryl:
        return !this.held(c.code) && !this.live(c.code) && !this.m.lodeLock && source === C.lode ? 304 : 146;
      case C.drill:
        return !this.access(c.code) ? (this.hasDrillReveal || this.live(C.lode) || this.normalSupply.length ? 295 : 203) : 132;
      case C.primiteFusion:
        return !this.access(c.code) && this.inExtra(C.sealedKnight) && (this.grave.some(normalMonster) ||
          this.board.some(normalMonster)) && (this.live(C.beryl) || this.held(C.beryl) || this.fusionLine(c.code)) ?
          (this.live(C.beryl) && !preparing ? 335 : 310) : 186;
      case C.roar: return this.normalSupply.length && this.inDeck(C.redEyes) ? 227 : 109;
      default: return 110;
    }
  }

  private kashtiraSearch(c: Card, source: number) {
    const available = !this.access(c.code);
    switch (c.code) {
      case C.theosis:
        return available && this.deckCards.some(x => x.code !== C.kashtiraUnicorn && KASHTIRA.has(x.code) && has(x, MONSTER)) ?
          (this.levelSeven.length < 2 ? 345 : 275) : 131;
      case C.birth:
        return available ? (this.held(C.redEyes) || this.removed.some(x => KASHTIRA.has(x.code)) ? 355 : 304) : 105;
      case C.fenrir: return available && !this.live(c.code) ? 314 : 140;
      case C.kashtiraUnicorn: return available && !this.live(c.code) ? 325 : 139;
      case C.riseheart: return available && (this.levelSeven.length > 0 || source === C.fenrir) ? 331 : 125;
      default: return 100;
    }
  }

  private dracotailSearch(c: Card) {
    if (c.code === C.faimena) return this.held(c.code) ? 145 : 333;
    if (c.code === C.urglua) return this.held(c.code) ? 143 : 306;
    return c.code === C.lucias ? 260 : 175;
  }
  private dracotailSet(c: Card) {
    if (c.code === C.rahu) return !this.access(c.code) &&
      (this.live(C.arthall) || !this.row.some(x => DRACOTAIL_BACKROW.has(x.code))) ? 315 : 163;
    if (c.code === C.horn) return !this.access(c.code) ? this.foeRow.some(face) ? 340 : 288 : 120;
    if (c.code === C.sting) return !this.access(c.code) ? this.foeGrave.length ? 337 : 283 : 119;
    return c.code === C.ketu ? 218 : BLOCK;
  }

  private materialScore(c: Card, source: number, picked: readonly Card[]) {
    if (source === C.zeus && c.location === MZ) return zeusMaterial(c);
    const result = this.m.fusionTarget || source;
    if (c.controller === 1) {
      if (source === C.goddess && c.location === MZ) return 380 + Math.max(0, this.removal(c, 'send')) +
        Number(REFLECTORS.has(c.code) && this.nightmarePain) * 80;
      return field(c) ? 185 + this.removal(c, 'send') : 150;
    }
    if (BOSSES.has(c.code) && c.location === MZ && !(source === C.overlord && c.code === C.rebellion)) return -350;
    if (source === C.overlord && c.code === C.rebellion && c.location === MZ) return 390;
    if (source === C.volnigesh && c.race === DRAGON && c.location === MZ) return 280 - this.preserve(c) / 3;
    if (c.code === C.blackMetal && c.location === MZ) return 344;
    if (c.code === C.redmd && c.location === MZ) return this.used(C.redmd) ? 205 : -220;
    if (result === C.typhon) return has(c, XYZ) ? 190 + (c.overlays?.length ?? 0) * 29 - this.preserve(c) / 4 :
      180 - this.preserve(c);
    if (source === C.primiteFusion) {
      const fieldNormal = c.location === MZ && normalMonster(c);
      if (normalMonster(c)) return 245 + Number(c.location === BANISHED) * 48 - Number(fieldNormal) * 75 +
        Number(c.code === C.darkMagician && !this.held(C.faimena)) * 25;
    }
    if (FUSION_SOURCES.has(source) || has(printed({ code: result, controller: 0, location: EXTRA, sequence: 0 }), FUSION)) {
      if (result === C.dragoon && (c.code === C.darkMagician || c.code === C.redEyes))
        return 355 + Number(c.location === DECK) * 20;
      if (DRACOTAIL_MONSTERS.has(c.code) && !has(c, FUSION)) {
        const effect = c.code === C.lucias ? 0 : 1;
        return this.dracotailSetAvailable() && !this.used(c.code, effect) && !picked.some(x => x.code === c.code) ?
          320 + Number(c.code === C.lucias) * 19 + Number(c.location === DECK) * 15 : 214 - this.preserve(c) / 5;
      }
    }
    return 225 - this.preserve(c) + (c.location === DECK ? 29 : 0) +
      (normalMonster(c) && result === C.flare ? 45 : 0);
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean, picked: readonly Card[]) {
    const code = source.code;
    const effect = effectOf(code, source.desc);
    if (material) return this.materialScore(c, code, picked);
    if (source.hostile) {
      if (code === C.evenly || c.controller === 0)
        return 180 - this.preserve(c) + Number(c.code === C.blackMetal && hint !== H.banish) * 50;
      if (hint === H.summon) return this.revive(c);
      return 110 - this.removal(c, 'send');
    }
    if (code === C.roar && (effect === 1 || this.m.source()?.location === GY)) {
      if (hint === H.banish) return c.controller === 1 ? this.removal(c, 'banish') : BLOCK;
      return this.roarTarget(c);
    }
    if (code === C.zeus && effect === 2) {
      if (c.controller !== 0 || ![HAND, DECK, EXTRA].some(zone => zone === c.location)) return BLOCK;
      const copies = this.cards.filter(x => x.controller === 0 && x.code === c.code && x.location === c.location).length;
      return 170 + Number(c.location !== HAND) * 85 + Number(copies > 1) * 155 -
        this.preserve(c) - Number(c.code === C.blackMetal || c.code === C.beryl || c.code === C.redEyes) * 85;
    }
    if (code === C.disPater && c.location === BANISHED) {
      if (source.desc === 0) return this.paterRevival(c);
      return (effect === 0 || effect === 1) && c.controller === 1 - effect ? this.paterCounter(c) : BLOCK;
    }
    if (code === C.sp && effect !== 1 && c.controller === 0) return BLOCK;
    if (code === BARONNE && (hint === H.summon || c.location === GY && c.controller === 0)) return this.baronneTarget(c);
    if (code === C.calledBy && c.controller === 1 && c.location === GY) {
      const counter = this.cards.find(x => x.controller === 0 && x.code === code) ?? printed({ code, controller: 0, location: SZ, sequence: 0 });
      const named = this.namedCounterTarget(counter, true);
      const slotTarget = this.enemyLink?.targets?.some(t => slot(t) === slot(c));
      return Number(c.code === named) * 450 + Number(slotTarget) * 55 + this.removal(c, 'banish');
    }
    if (code === C.prosperity && c.location === DECK) return this.prosperityPick(c);
    if (code === C.talents && c.controller === 1) return c.location === HAND ?
      assessPublicEffect({ card: c.code, owner: 1, location: HAND, effect: 0, key: '' }, this.context).priority +
        Number(GENERIC_HANDTRAPS.has(c.code)) * 55 + Number(STARTER_EFFECTS.has(c.code)) * 35 : this.talentsTarget(c);
    if (code === C.darkArmed || code === C.volnigesh) {
      if (c.controller === 1) return this.removal(c, 'destroy', true);
      if (hint === H.detach || c.location === OVERLAY) return 200 - this.preserve(c) + Number(c.code === C.redEyes) * 90;
      if (code === C.darkArmed && c.location === GY) return 180 - this.preserve(c) -
        Number(normalMonster(c) && (this.access(C.drill) || this.live(C.lode))) * 95;
      if (code === C.volnigesh && c.location === MZ && hint !== H.destroy)
        return Number(this.safe(c) && c.code !== C.volnigesh) * 130 + attack(c) / 100;
      return BLOCK;
    }
    if (code === C.baldrake) {
      if (c.location === GY) return this.bystialTarget(c);
      if (c.location === MZ && c.controller === 0) return guardBossCostScore(c, code, x => BOSSES.has(x.code)) ??
        215 - this.preserve(c) + Number(c.code === C.blackMetal) * 100;
      if (c.location === MZ && c.controller === 1) return this.removal(c, 'banish', true) +
        Number(this.m.recentSummon?.controller === 1 && slot(this.m.recentSummon) === slot(c)) * 100;
    }
    if (code === C.overlord && c.location === EXTRA) return c.code === C.rebellion ? 300 : 150;
    if (code === C.dragoon && c.controller === 1 && c.location === MZ) return this.burnValue(c);
    if (code === C.fullmetal && c.controller === 1 && c.location === MZ) return this.damageToEnemy(originalAttack(c)) + Number(this.damageToEnemy(originalAttack(c)) >= this.state.lp[1]) * 10000;
    if (code === C.metalzoa && c.controller === 1 && c.location === MZ) return this.removal(c, 'destroy', true);
    if (code === C.blackMetal) {
      if (c.location === DECK || hint === H.add) return this.blackMetalSearch(c.code);
      if (c.controller === 0 && c.location === MZ) return this.safe(c) ? 180 + attack(c) / 55 : 105;
    }
    if (code === C.redmd) return c.location === MZ ? this.banishForRedmd(c) : this.revive(c);
    if (code === C.blackMeteor && hint !== H.add) return normalMonster(c) ?
      160 + Number(c.code === C.redEyes) * 62 + Number(c.location === DECK) * 18 : BLOCK;
    if (code === ARISE_HEART) return c.controller === 1 && field(c) ? this.removal(c, 'banish', true) :
      180 + Number(KASHTIRA.has(c.code) && this.live(C.birth)) * 65 - this.preserve(c) / 2;
    if (code === C.flare) return c.location === OVERLAY ?
      150 + Number(c.code === C.redEyes) * 135 + Number(KASHTIRA.has(c.code) && this.live(C.birth)) * 60 - attack(c) / 120 :
      c.code === C.redEyes ? 330 : this.revive(c);
    if (code === C.meteorBlack && hint === H.send) {
      const damage = Math.floor(originalAttack(c) / 2);
      return damage >= this.state.lp[1] ? 1000 + damage :
        (c.code === C.blackMeteor && this.inDeck(C.redEyesFusion) ? 190 : 0) +
        (c.code === C.redEyes && !this.grave.some(normalMonster) ? 195 : 0) + damage / 10 - this.preserve(c) / 3;
    }
    if (code === C.blackStone && (c.location === DECK || c.location === HAND))
      return (c.code === C.redEyes ? 270 : c.code === C.redmd ? 310 : 214) +
        (c.code === C.redEyes && this.levelSeven.length ? 60 : 0);
    if (code === C.insight && hint === H.send)
      return c.code === C.redEyes ? 275 : c.code === C.blackMeteor ? 250 : 150 - this.preserve(c);
    if (code === C.lode && (hint === H.summon || !hint && normalMonster(c)) || code === C.roar && c.controller === 0)
      return this.lodeSummonScore(c);
    if (code === C.lode || code === C.beryl && (hint === H.set || !has(c, MONSTER))) return this.primiteValue(c, code);
    if (code === C.drill && c.controller === 0 && c.location === HAND)
      return 275 - this.preserve(c);
    if (code === C.drill) {
      const value = this.drillValue(c);
      return value > 0 ? value + this.removalWindow(c, 'banish', true) : BLOCK;
    }
    if (code === C.primiteFusion && hint === H.add) return this.primiteValue(c, code);
    if (METAL_TRAPS.has(code)) {
      if (c.location === MZ && c.controller === 0 && !METAL_BOSSES.has(c.code)) {
        if (code === C.flameMetalmorph) return 195 - this.preserve(c);
        const bosses = this.metalTargets().filter(b => this.metalBody(c, b.code));
        return bosses.length ? Math.max(...bosses.map(x => this.metalSummonScore(x))) - this.preserve(c) / 3 : BLOCK;
      }
      if (METAL_BOSSES.has(c.code)) return this.metalSummonScore(c);
    }
    if ((code === C.fiendBeast && effect !== 1 || code === C.illusionist || code === C.fullmetal || code === C.metalzoa ||
        code === C.metalClaw && hint === H.add) && METAL_TRAPS.has(c.code)) return this.metalTrapValue(c.code);
    if (code === C.metalClaw && c.controller === 0 && c.location === SZ && hint === H.send)
      return 250 - this.preserve(c) - (METAL_TRAPS.has(c.code) && this.metalBodies().length ? 180 : 0);
    if (code === C.incoming || code === C.flameSwordsman && c.location === DECK) {
      if (METAL_TRAPS.has(c.code)) return this.metalTrapValue(c.code) + (this.metalBodies().length ? 80 : 0);
      if (c.code === C.fiendBeast) return !this.held(c.code) && !this.live(c.code) ? 325 : 91;
      if (c.code === C.illusionist) return !this.held(c.code) && !this.live(c.code) ? 307 : 92;
      if (METAL_BOSSES.has(c.code)) return this.metalBossValue(c.code) - (this.access(C.maxMetalmorph) ? 120 : 0);
      if (c.code === C.metalClaw) return this.access(C.maxMetalmorph) ? 271 : 156;
    }
    if (code === C.planet || code === C.kashtiraUnicorn || code === C.fenrir || code === C.birth || code === C.theosis || code === C.riseheart) {
      if (c.controller === 1) {
        if (c.location === EXTRA) return 120 + Number(has(c, FUSION | XYZ | LINK | SYNCHRO)) * 40 + attack(c) / 80;
        return this.removal(c, code === C.planet ? 'destroy' : 'banish', true);
      }
      if (code === C.riseheart && c.location === DECK && hint === H.banish)
        return c.code === C.theosis && this.removed.some(x => KASHTIRA.has(x.code) && x.code !== c.code) ?
          340 : c.code === C.fenrir && this.live(C.birth) ? 355 : c.code === C.theosis ? 286 : 175;
      if (hint === H.summon) return c.code === C.fenrir && !this.live(c.code) ? 332 : this.revive(c);
      return this.kashtiraSearch(c, code);
    }
    if ((DRACOTAIL_MONSTERS.has(code) || code === C.ketu) && hint === H.set) return this.dracotailSet(c);
    if ((code === C.urglua || code === C.ketu || code === C.lucias) && hint === H.add) return this.dracotailSearch(c);
    if ((code === C.gulamel || code === C.arthall) && c.controller === 1)
      return this.removal(c, code === C.gulamel ? 'return' : 'destroy', true) + (field(c) ? 35 : 0);
    if (code === C.timeEngine && c.controller === 0) return c.race === MACHINE && (c.level ?? 0) >= 5 ?
      300 + originalAttack(c) / 30 : this.revive(c);
    if (code === C.gulamel && c.controller === 0)
      return c.code === C.blackMetal && c.location === GY && !this.held(c.code) ? 102 :
        c.code === C.faimena && c.location === GY ? 123 : BLOCK;
    if (code === C.spheres) {
      if (hint === H.summon || c.location === DECK) return c.code === C.blackMetal ? 290 :
        c.code === C.beryl && this.access(C.drill) ? 279 : c.code === C.redmd ? 255 : this.revive(c);
      if (c.controller === 0 && hint === H.release) return c.code === C.spheres ? 335 : 165 - this.preserve(c);
    }
    if (code === C.sp && effect === 1 && c.controller === 0)
      return guardBossCostScore(c, code, x => BOSSES.has(x.code)) ?? 145 - this.preserve(c);
    if (code === C.sting && c.controller === 1 || code === C.sp && c.controller === 1)
      return this.removal(c, 'banish', true) + (slot(c) === (this.enemyLink?.targets?.[0] && slot(this.enemyLink.targets[0])) ? 90 : 0);
    if (code === C.ultimateSlayer) {
      if (c.controller === 1) return this.slayerValue(c);
      const mode = FUSION | SYNCHRO | XYZ | LINK | 0x1000000;
      const best = Math.max(0, ...this.foes.filter(x => (x.type ?? 0) & (c.type ?? 0) & mode)
        .map(x => this.removal(x, 'return', true)));
      return best * 2 + (c.code === C.malong ? 45 : c.code === C.gulamel ? 28 : 0) - this.preserve(c) / 2;
    }
    if ((code === C.mausoleum || code === C.beryl) && hint === H.send)
      return c.code === C.redEyes || c.code === C.darkMagician ? 350 :
        c.code === C.blackMeteor && this.inDeck(C.redEyesFusion) ? 295 : c.code === C.blackMetal ? 105 : 197;
    if (code === C.oneForOne)
      return hint === H.send || hint === H.discard ? 260 - this.preserve(c) + Number(normalMonster(c)) * 100 :
        c.code === C.blackMetal && this.linkOne ? 340 : c.code === C.illusionist ? 320 : c.code === C.blackStone ? 280 : 100;
    if (code === C.horn && c.location === SZ) {
      if (c.controller === 0) return -500 - this.preserve(c);
      if (!face(c) || !((c.type ?? 0) & 0x2)) return BLOCK;
      const chains = this.context.chains;
      const ownIdx = chains.findLastIndex(e => e.owner === 0 && e.card === C.horn && !e.disabled);
      const before = ownIdx >= 0 ? chains.slice(0, ownIdx) : chains;
      const responded = before.findLast(e => e.owner === 1 && !e.disabled && !e.resolved) ?? this.enemyLink;
      const exact = responded?.location === SZ && responded.owner === c.controller &&
        responded.sequence === c.sequence && responded.card === c.code;
      return (exact ? 500 : 0) + (responded?.card === c.code ? 200 : 0) +
        Math.max(50, this.removal(c, 'send', true));
    }
    if (BYSTIALS.has(code) && c.location === GY && hint === H.banish) return this.bystialTarget(c);
    if (hint === H.summon || hint === H.normal) return this.revive(c);
    if (hint === H.reveal || hint === H.equip) return 160 - this.preserve(c);
    if (c.controller === 1) {
      if (code === C.imperm || code === C.veiler) {
        const enemy = this.enemyLink;
        return publicNegationTargetValue(c, this.context) +
          Number(enemy?.card === c.code && enemy.sequence === c.sequence) * 100;
      }
      const mode = hint === H.destroy || code === C.accesscode ? 'destroy' :
        hint === H.banish ? 'banish' : hint === H.bounce || code === C.typhon ? 'return' : 'send';
      return this.removal(c, mode, code !== C.typhon);
    }
    if (hint === H.discard || hint === H.release || hint === H.send || hint === H.detach || hint === H.banish)
      return guardBossCostScore(c, code, x => BOSSES.has(x.code)) ?? 170 - this.preserve(c);
    if (hint === H.set) return this.backrowScore(c) + 10;
    if (hint === H.add || c.location === DECK) return 80 + this.blackMetalSearch(c.code) / 4 + this.preserve(c) / 2;
    if (hint === H.replace) return 185 - this.preserve(c);
    return 150 - this.preserve(c);
  }

  private selection() {
    const { p } = this;
    if (!p.cards) this.fail('selection has no native card list');
    const pool = p.cards.map(c => this.detail(c));
    const picked = (p.selected ?? []).map(c => this.detail(c));
    const source = this.source();
    const hint = Number(p.hint) || this.m.hint;
    const min = p.min ?? 1, max = p.max ?? min;
    if (!int(min, 0, 255) || !int(max, p.opcode === 20 ? 0 : min, 255) ||
        p.opcode === 26 && max > 0 && picked.length > max)
      this.fail('invalid native selection bounds');
    if (p.opcode === 15 && (hint === H.attack || !hint && !source.code && this.m.attacker) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.m.chains.length, min, max, pool)) {
      const attacker = this.m.attacker && this.board.find(c => slot(c) === slot(this.m.attacker!) && c.code === this.m.attacker!.code);
      if (!attacker) this.fail('battle target has no live attacker');
      const best = rank(pool, c => this.attackLine(attacker, c))[0];
      if (this.m.requiredAttack && !p.cancelable) {
        const least = rank(pool, c => -this.battleLoss(attacker, c) +
          Math.max(0, this.attackLine(attacker, c)) / 10000)[0];
        return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
      }
      if (best.score > 0)
        return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${name(attacker.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', attacker.code);
      const least = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
    }
    if (source.code === C.sp && effectOf(source.code, source.desc) !== 1 && expandFieldFirstSelection(p, hint) &&
        !pool.some(c => c.controller === 1 && this.removal(c, 'banish', true) >= 57))
      return this.emit({ cancel: true }, 'Open full S:P target list', source.code);
    const fusionPool = FUSION_SOURCES.has(source.code) && pool.length > 0 && pool.every(x => x.location === EXTRA);
    const extraPool = source.code === C.ip && pool.length > 0 && pool.every(x => x.location === EXTRA);
    const nativeMaterial = isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES);
    const attaching = source.code === C.zeus && effectOf(source.code, source.desc) === 2 ||
      source.code === ARISE_HEART && hint === H.xyz && pool.every(c => c.location === BANISHED);
    const material = !fusionPool && !extraPool && !attaching && (p.opcode === 20 || MATERIAL_HINTS.has(hint) ||
      nativeMaterial && (FUSION_SOURCES.has(source.code) || MATERIAL_DESTINATIONS.has(source.code) && this.m.intent?.kind === 'summon'));
    if (!PRINTED[source.code] && !source.hostile && !KNOWN_HINTS.has(hint) && !material)
      this.fail(`selection has no recognized source or hint ${hint}`);
    const copies = new Set<number>();
    const order = rank(pool, c => {
      if (fusionPool) return this.fusionScore(c, source.code);
      if (extraPool) return this.specialScore(c);
      if (source.code === C.prosperity && c.location === EXTRA) {
        const value = this.prosperityCost(c, copies.has(c.code));
        copies.add(c.code);
        return value;
      }
      return this.selectionScore(c, source, hint, material, picked);
    })
      .filter(x => p.opcode !== 26 || !picked.some(c => c.code === x.item.code && slot(c) === slot(x.item)));
    const description = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} · hint ${hint || 'none'}`;
    const remember = (c: Card | undefined) => {
      if (c && (fusionPool || extraPool)) this.m.fusionTarget = c.code;
    };
    if (p.opcode === 26) {
      // Only expand a legal group for a distinct, useful trigger or a passive
      // Garnet threshold. Native remains responsible for group legality.
      const best = order[0];
      const extraDracotail = this.m.fusionTarget === C.gulamel && best && best.item.location === HAND &&
        DRACOTAIL_MONSTERS.has(best.item.code) && !picked.some(x => x.code === best.item.code) &&
        best.score >= 310 && this.deckCards.filter(x => DRACOTAIL_BACKROW.has(x.code)).length >= 2 && this.hand.length >= 3;
      if (p.finishable && !(material && extraDracotail))
        return this.emit({ cancel: true }, `Finish ${description} · ${picked.length} selected`, source.code);
      if (!best) this.fail(`no candidate for ${description}`);
      remember(best.item);
      return this.emit({ indices: [best.index] }, `${description} · pick ${name(best.item.code)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const groups = new Map<number, { indices: number[]; score: number }>([[0, { indices: [], score: 0 }]]);
      for (const x of order) {
        const tribute = x.item.tribute ?? 1;
        if (!int(tribute, 1, 255)) this.fail('invalid tribute weight');
        for (const [weight, group] of [...groups]) {
          if (group.indices.length >= max) continue;
          const total = Math.min(min, weight + tribute);
          const next = { indices: [...group.indices, x.index], score: group.score + x.score };
          const current = groups.get(total);
          if (!current || current.indices.length > next.indices.length ||
              current.indices.length === next.indices.length && current.score < next.score) groups.set(total, next);
        }
      }
      const best = groups.get(min);
      if (!best) this.fail('no legal tribute combination');
      return this.emit({ indices: best.indices }, description, source.code);
    }
    if (order.length < min || min > 63) this.fail(`insufficient candidates for ${description}`);
    const safe = order.filter(x => x.score > BLOCK);
    const targetedEffect = !material && !source.hostile && (source.code === C.disPater || source.code === C.roar && effectOf(source.code, source.desc) === 1 ||
      source.code === C.zeus && effectOf(source.code, source.desc) === 2 || source.code === C.sp);
    if (safe.length < min && (p.cancelable || targetedEffect)) {
      if (!p.cancelable) this.fail(`no admissible target for ${description}`);
      return this.emit({ cancel: true }, `Decline optional ${description} · protect own resources`, source.code);
    }
    const usable = safe.length >= min ? safe : order;
    const multiple = (source.code === C.gulamel || source.code === C.sting) && !material;
    const size = multiple ? Math.max(min, Math.min(max, 63, usable.filter(x => x.score >= 65).length)) : min;
    let picks = usable.slice(0, size);
    if (source.code === C.sp && effectOf(source.code, source.desc) === 1 && min === 2) {
      const own = usable.find(x => x.item.controller === 0);
      const foe = usable.find(x => x.item.controller === 1);
      if (!own || !foe) this.fail('S:P requires one recoverable own card and one opposing target');
      picks = [own, foe];
    }
    if (source.code === C.sting && max === 2 && min < 2) {
      const monster = usable.find(x => has(x.item, MONSTER) && x.score >= 65);
      const backrow = usable.find(x => has(x.item, SPELL | TRAP) && x.score >= 65);
      if (monster && backrow) picks = [monster, backrow];
      else picks = usable.slice(0, Math.min(size, 1));
    }
    remember(picks[0]?.item);
    const pickedNames = picks.map(x => name(x.item.code)).join(', ');
    return this.emit({ indices: picks.map(x => x.index) }, `${description} · ${pickedNames || 'select zero'}`, picks[0]?.item.code);
  }

  private answerYes() {
    const p = this.p;
    const source = this.source();
    const { code, desc } = source;
    const effect = effectOf(code, desc);
    const c = p.card ? this.detail(p.card) : this.cards.find(x => x.code === code && x.controller === 0 && field(x)) ??
      this.cards.find(x => x.code === code && x.controller === 0) ??
      (code ? printed({ code, controller: 0, location: MZ, sequence: 0 }) : undefined);
    let yes: boolean;
    let reason: string | undefined;
    if (p.opcode === 13 && p.description === C.zeus * 16) {
      return this.emit({ value: Number(this.state.phase === MP2 && this.board.some(zeusBase)) }, 'Confirm Zeus overlay', C.zeus);
    } else if (p.opcode === 30 || p.opcode === 13 && desc === 30) {
      const attacker = this.m.attacker ?? this.board.find(x => this.m.battleAttacker && slot(x) === slot(this.m.battleAttacker));
      if (!attacker) this.fail('battle replay has no known attacker');
      yes = !this.m.requiredAttack && this.safe(attacker);
      this.m.attacker = yes ? attacker : undefined;
      this.m.intent = yes ? { kind: 'attack', card: attacker } : undefined;
      return this.emit({ value: Number(yes) }, yes ? 'Continue attack replay' : 'Stop unsafe attack replay', attacker.code);
    }
    if (p.opcode === 12 && code === BARONNE && c && this.state.phase === STANDBY && (desc === 0 || effect === 2)) {
      yes = this.baronneReturn(c);
      reason = yes ? 'Return Baronne to revive an interruption in Standby Phase' :
        'Keep Baronne on the field in Standby Phase';
    } else if (p.opcode === 12 && (code === C.flameMetalmorph || p.card?.code === C.flameMetalmorph) && (desc === 96 || p.description === 96)) {
      yes = true;
      reason = 'Send equipped Flame Coating Metalmorph to protect monster from destruction';
    } else if (p.opcode === 13 && code === C.volnigesh && effect === 1) {
      yes = this.board.some(x => x.code !== C.volnigesh && face(x) && this.safe(x));
    } else if (p.opcode === 13 && code === C.overlord && effect === 3) {
      yes = this.row.some(x => face(x) && has(x, 0x1000000));
    } else if (p.opcode === 13 && code === C.drill && effect === 0) {
      // Lua asks whether to reveal even though a Normal Monster can waive the reveal.
      yes = !this.liveBoard.some(x => normalMonster(x) || PRIMITE.has(x.code) && (x.level ?? 0) >= 5) &&
        this.hand.some(x => x.code !== C.drill && (PRIMITE.has(x.code) || normalMonster(x)));
    } else if (p.opcode === 13 && code === C.fiendBeast && effect === 3 && source.hostile) {
      yes = !this.summonLocked && this.zones && this.hand.some(x => !GENERIC_HANDTRAPS.has(x.code) && this.revive(x) >= 204);
    } else if (p.opcode === 13 && (code === C.maxMetalmorph && effect === 2 || code === C.flameMetalmorph && effect === 1)) {
      yes = this.freeBackrow;
    } else if (p.opcode === 13 && code === C.fullmetal && effect === 2) {
      yes = this.foes.some(x => face(x) && !!((x.position ?? ATTACK) & ATTACK) && this.damageToEnemy(originalAttack(x)) > 0);
    } else if (p.opcode === 13 && code === C.timeEngine && (effect === 2 || effect === 3)) {
      yes = effect === 3 || this.foes.some(x => this.removal(x, 'destroy') > 0);
    } else if (p.opcode === 13 && code === C.illusionist && effect === 2) {
      yes = !this.m.drawLocked;
    } else if (p.opcode === 13 && code === C.ketu && effect === 1) {
      yes = this.fusionLine(code);
    } else if (p.opcode === 13 && code === C.lucias && effect === 2) {
      yes = this.foeRow.some(x => this.removal(x, 'destroy') > 0);
    } else if (p.opcode === 13 && (code === C.horn || code === C.sting)) {
      yes = !this.m.drawLocked && [...this.grave, ...this.removed].some(x =>
        DRACOTAIL_BACKROW.has(x.code) || DRACOTAIL_MONSTERS.has(x.code) && !has(x, FUSION));
    } else if (p.opcode === 13 && code === C.roar && effect === 0) {
      yes = !this.summonLocked && !this.board.length && this.deckCards.some(normalMonster);
    } else if (p.opcode === 13 && this.m.solving && this.m.fusionTarget && FUSION_SOURCES.has(this.m.source()?.card ?? 0)) {
      yes = false; // Use the selected Fusion's own material procedure.
    } else if (p.opcode === 13 && this.m.intent?.kind === 'summon' && (code === C.typhon || code === ARISE_HEART)) {
      yes = !this.summonLocked && (code === ARISE_HEART || this.foes.length > 0);
    } else if (c && PRINTED[code] && !source.hostile) {
      yes = this.activation(c, desc) > 0;
    } else {
      this.fail(`unrecognized yes/no question ${desc} for ${name(code)}`);
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(x => x.value === value)) this.fail('missing native yes/no response');
    if (yes && p.opcode === 12 && c && desc !== 96 && p.description !== 96) this.m.intent = { kind: 'activate', card: c, desc };
    return this.emit({ value }, reason ?? `${yes ? 'Accept' : 'Decline'} ${name(code)} effect ${effect}`, code || undefined);
  }

  private option() {
    const source = this.source(), code = source.code;
    const hint = Number(this.p.hint) || this.m.hint;
    const values = this.choices.map(o => {
      const value = o.descriptionId ?? (/^\d+$/.test(o.label.trim()) ? Number(o.label) : -1);
      return int(value) ? artworkDescription(value) : -1;
    });
    const summon = this.m.intent?.kind === 'summon' ? this.m.intent.card : undefined;
    const birthProcedure = C.birth * 16;
    const ownProcedure = summon && (summon.code === C.fiendBeast || summon.code === C.giltia) ? summon.code * 16 : 0;
    const score = (value: number) => {
      if (ownProcedure && value === ownProcedure) return 370;
      if (summon?.level === 7 && this.live(C.birth) && values.includes(birthProcedure)) {
        if (value === birthProcedure) return 350;
        if (value === 1) return 65; // The core's printed Normal Summon procedure.
      }
      const effect = effectOf(code, value);
      switch (code) {
        case C.talents:
          if (effect === 0) return this.canDraw ? this.hand.length <= 3 ? 285 : 224 : BLOCK;
          if (effect === 1) return Math.max(100, ...this.foes.map(x => this.talentsTarget(x)));
          if (effect === 2) return this.hand.length >= 4 ? 254 : 190;
          break;
        case C.prosperity:
          if (effect === 0) return this.hasOpeningLine() || this.extra.length < 9 ? 295 : 265;
          if (effect === 1) return !this.hasOpeningLine() && this.extra.length >= 9 ? 306 : 227;
          break;
        case C.timeWizard:
          if (effect === 1) return this.inDeck(C.timeEngine) ? 268 : 180;
          if (effect === 2) return this.timeWizardFlipValue() > 0 ? 282 : 85;
          break;
        case C.spirit:
          if (value === 1190 || value === 1191) return value === 1190 ? 290 : 160;
          break;
        case C.soldier:
          if (effect === 0 || effect === 1 || effect === 2)
            return effect === 2 && this.enemyField.length ? 300 : effect === 0 && this.battlePhase ? 240 : 180;
          break;
        case C.gulamel:
          if (effect === 0 || effect === 1) return this.foes.length && effect === 0 ? 290 : effect === 1 ? 240 : 90;
          break;
      }
      if (hint === H.coin && (value === 60 || value === 61)) return value === 60 ? 2 : 1;
      if (effect >= 0 && PRINTED[code]) {
        const c = this.m.intent?.card ?? this.cards.find(x => x.controller === 0 && x.code === code);
        if (c?.code === code) return this.activation(c, value);
      }
      return BLOCK;
    };
    const ranked = rank(values, score);
    const best = ranked[0];
    if (!best || best.score === BLOCK)
      this.fail(`unrecognized native options for ${name(code)}: ${values.join(', ')}`);
    return this.emit({ value: this.choices[best.index].value }, `Choose effect ${best.item} for ${name(code)}`, code);
  }

  private declare() {
    const code = this.source().code;
    if (code === C.crossout) return this.declareCrossout();
    if (code !== C.lode && code !== C.roar) this.fail(`unrecognized declaration for ${name(code)}`);
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters) || filters.some(x => !int(x))) this.fail('invalid announcement filter');
    const available = code === C.lode ? this.normalSupply : [...this.deckCards, ...this.board].filter(normalMonster);
    const offered: Card[] = this.p.announceCards ?? [...new Set(available.map(c => c.code))]
      .map(id => ({ code: id, controller: 0, location: DECK, sequence: 0 }));
    if (!validCards(offered)) this.fail('invalid native announcement candidates');
    const ranked = rank(offered.filter(c => !c.alias && c.code > 0 && NORMALS.has(artworkCode(c.code)) &&
      normalMonster(printed({ ...c, code: artworkCode(c.code) })) && this.declarationMatches(c, filters)), c => {
      const id = artworkCode(c.code);
      const reachable = available.find(x => x.code === id);
      return reachable ? this.normalValue(reachable) + Number(c.code === id) : BLOCK;
    });
    const best = ranked[0];
    if (!best || best.score === BLOCK) this.fail(`no available Normal Monster to declare for ${name(code)}`);
    this.m.lodeDeclared ||= code === C.lode;
    return this.emit({ value: best.item.code }, `Declare ${name(artworkCode(best.item.code))} (${best.item.code}) for ${name(code)}`,
      artworkCode(best.item.code));
  }

  private declareCrossout() {
    const counter = printed({ code: C.crossout, controller: 0, location: SZ, sequence: 0 });
    const target = this.namedCounterTarget(counter, true);
    if (target === undefined || !this.inDeck(target)) this.fail('Crossout declaration lacks a matching copy and opposing effect');
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters) || filters.some(x => !int(x))) this.fail('invalid announcement filter');
    const offered = this.p.announceCards ?? [];
    if (!validCards(offered)) this.fail('invalid native announcement candidates');
    // The experiment's announcement catalog is monster-only. The native
    // filter can also list Spells and Traps that are still in our own deck.
    const known = this.deckCards.find(x => x.code === target);
    const printedTarget = offered.find(x => x.code === target && !x.alias && this.declarationMatches(x, filters))
      ?? offered.find(x => artworkCode(x.code) === target && !x.alias && this.declarationMatches(x, filters))
      ?? (known && !has(known, MONSTER) && this.declarationMatches(known, filters) ? known : undefined)
      ?? (!this.p.announceCards && known && this.declarationMatches(known, filters) ? known : undefined);
    if (!printedTarget) this.fail(`Crossout cannot declare ${name(target)} through native filter`);
    return this.emit({ value: printedTarget.code }, `Declare ${name(target)} for Crossout`, target);
  }

  private declarationMatches(physical: Card, filters: readonly number[]) {
    if (!filters.length) return true;
    const c = printed({ ...physical, code: artworkCode(physical.code) });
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
      else if (op === 0x40000100) stack.push(Number(pop() === physical.code));
      else if (op === 0x40000101) {
        const set = pop();
        let matched = false;
        for (let packed = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); packed; packed >>= 16n) {
          const chunk = Number(packed & 0xffffn);
          if ((chunk & 0xfff) === (set & 0xfff) && (chunk & set & 0xf000) === (set & 0xf000)) matched = true;
        }
        stack.push(Number(matched));
      } else if (op >= 0x40000102 && op <= 0x40000104) {
        stack.push(Number(!!(pop() & ([c.type, c.race, c.attribute][op - 0x40000102] ?? 0))));
      } else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  private choosePlace() {
    const code = this.source().code;
    const { places } = this.p;
    const count = this.p.count || 1;
    if (!Array.isArray(places) || !int(count, 1, places.length) || places.some(x => !x || !int(x.controller, 0, 1) ||
      x.location !== MZ && x.location !== SZ || !int(x.sequence, 0, x.location === MZ ? 6 : 7)) ||
      new Set(places.map(slot)).size !== places.length) this.fail('invalid native place selection');
    const ranked = rank(places, x => {
      const column = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 30 + column;
      if (x.controller === 1) return -50 + column;
      if (x.location === SZ && x.sequence === 5 && [C.planet, C.mausoleum].some(id => id === code)) return 120;
      if (x.location === MZ && x.sequence >= 5) {
        if (code === C.spheres) return 130 + column;
        if (code === C.anima && this.foes.some(c => face(c) && c.sequence === (x.sequence === 5 ? 3 : 1))) return 125;
        return (PRINTED[code]?.[0] ?? 0) & LINK ? 70 + column : 4;
      }
      if (x.location === SZ && this.m.impermColumns.has(x.sequence)) return -1000;
      return column - (x.location === SZ && this.foeRow.some(c => c.sequence === 4 - x.sequence && !face(c)) ? 20 : 0);
    });
    return this.emit({ indices: ranked.slice(0, count).map(x => x.index) }, 'Choose native field zones', code);
  }

  private choosePosition() {
    const code = this.source().code;
    if (this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const c = this.p.card ? this.detail(this.p.card) : printed({ code, controller: 0, location: MZ, sequence: 0 });
    const prefer = publicBattlePosition(c, this.cards, this.ownTurn && this.state.turn > 1 && this.state.phase === MP1);
    const position = (prefer === ATTACK ? [ATTACK, DEFENSE, 8, 2] : [DEFENSE, ATTACK, 8, 2])
      .find(x => this.choices.some(o => o.value === x));
    if (position === undefined) this.fail('no legal native position');
    return this.emit({ value: position }, `Position ${position} for ${name(code)}`, code);
  }

  private materialSum() {
    const { p } = this, { target } = p;
    const mode = p.mode ?? 0, min = p.min ?? 0;
    if (!int(target, 1) || !int(mode, 0, 1) || !int(min, 0, 63) || !p.cards)
      this.fail('malformed native material sum');
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const pool = p.cards.map(c => this.detail(c));
    const max = Math.min(63 - mandatory.length, mode === 1 ? pool.length : p.max || pool.length);
    if (!int(max, 0, 63) || mode === 0 && min > max && !mandatory.length) this.fail('invalid material sum bounds');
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
          const score = group.score + (fixed ? 0 : this.materialScore(c, source, []));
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

  private flags() {
    const code = this.source().code;
    const count = this.p.count ?? 1;
    if (!int(count, 1, this.choices.length) || this.choices.some(c => !int(c.value, 1) || (c.value & (c.value - 1)) !== 0))
      this.fail('invalid native race or attribute options');
    const key = this.p.opcode === 140 ? 'race' : 'attribute';
    const metalRaces = new Map<number, number>([[DRAGON, C.fullmetal], [FIEND, C.metalzoa], [WARRIOR, C.flameSwordsman]]);
    const order = rank(this.choices, o => {
      if (code === C.illusionist && key === 'race') {
        const boss = metalRaces.get(o.value);
        return boss && this.metalTargets().some(x => x.code === boss) ? this.metalBossValue(boss) : -10;
      }
      return this.foes.filter(x => face(x) && !!((x[key] ?? 0) & o.value)).length * 100 +
        this.deckCards.filter(x => !!((x[key] ?? 0) & o.value)).length;
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${key} for ${name(code)}`, code);
  }

  private counters() {
    const { count, cards } = this.p;
    if (!int(count, 0, 0xffff) || !cards?.length || cards.some(c => !int(c.available, 0, 0xffff)))
      this.fail('invalid native counter allocation');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const x of rank(cards.map(c => this.detail(c)), c => c.controller === 1 ?
      250 + Math.max(0, this.removal(c, 'send')) : 180 - this.preserve(c))) {
      counts[x.index] = Math.min(remaining, x.item.available!);
      remaining -= counts[x.index];
    }
    if (remaining) this.fail('native counter capacity is insufficient');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  answer() {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([p.cards, p.selected, p.mandatory].some(pool => pool !== undefined && !validCards(pool)) ||
      (p.card != null && !validCard(p.card))) this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(o => !o || !int(o.value, -0x80000000) ||
      typeof o.label !== 'string' || o.card && !validCard(o.card)) ||
      new Set(this.choices.map(o => o.value)).size !== this.choices.length) this.fail('malformed native choices');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: case 30: return this.answerYes();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.choosePlace();
      case 19: return this.choosePosition();
      case 21: case 25: {
        if (!p.cards?.length || p.cards.length > 64) this.fail('invalid native sort');
        const source = this.source();
        const order = rank(p.cards.map(c => this.detail(c)), c => p.opcode === 21 ?
          c.code === C.blackMetal ? 330 : c.code === C.meteorBlack ? 290 : DRACOTAIL_MONSTERS.has(c.code) ? 250 : 150 :
          this.selectionScore(c, source, Number(p.hint) || this.m.hint, false, []));
        return this.emit({ indices: order.map(x => x.index) }, p.opcode === 21 ? 'Order simultaneous effects' : 'Order native cards by value');
      }
      case 22: return this.counters();
      case 23: return this.materialSum();
      case 132: {
        const scissors = this.choices.find(x => x.value === 2);
        if (!scissors) this.fail('native rock-paper-scissors response is missing');
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declare();
      case 143: {
        if (!this.choices.length || this.choices.some(x => !/^\d+$/.test(x.label))) this.fail('invalid native number choices');
        const best = rank(this.choices, o => this.foes.filter(c => face(c) && (c.level === Number(o.label) ||
          c.rank === Number(o.label))).length)[0];
        return this.emit({ value: best.item.value }, `Declare number ${best.item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }
}

function enemyWouldBeCountered(enemy: PublicEffect | undefined, context: Parameters<typeof publicActivationNegationProtected>[1]) {
  return !!enemy && !publicActivationNegationProtected(enemy, context);
}

export class RedEyesPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: RedEyesDeck;
  private readonly memory = new Memory();
  private readonly trace: Array<Omit<Decision, 'answer'> & { turn: number; opcode: number }> = [];
  private decisions = 0;

  constructor(deck: RedEyesDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => int(id, 1, 0x7fffffff))))
      throw new Error('RedEyesPilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !validCards(state.cards) ||
      !int(state.turn) || !int(state.phase, 0, END) || !int(state.turnPlayer, 0, 1) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => int(x)))
      throw new Error('RedEyesPilot: invalid visible native state');
    if (!state.prompt) return null;
    const { announceCards, ...nativePrompt } = state.prompt;
    const view = artworkView({ ...state, prompt: nativePrompt });
    // The core validates declarations using the physical offered passcode.
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, { ...view.prompt, announceCards }, this.memory, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: view.prompt.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'redeyes' as const, turn: m.turn, decisions: this.decisions, summoned: m.summoned,
      locks: { redEyesFusion: m.redEyesLock, fusionOnly: m.fusionOnly, xyzOnly: m.xyzOnly, lode: m.lodeLock, typhon: m.typhonLock },
      terminals: { flare: C.flare, spheres: C.spheres, primite: C.drill, banish: C.drill, metal: C.fullmetal,
        metalRemoval: C.metalzoa, kashtira: C.fenrir, kashtiraXyz: ARISE_HEART, dracotail: C.arthall, dracotailBounce: C.gulamel, omniNegate: C.dragoon },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
