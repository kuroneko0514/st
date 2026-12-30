import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { accesscodePower, CardPolicy, goddessMaterials } from './SharedCardPolicy.ts';
import { spentInterruption } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { calledRevivalTargetInstance, expandFieldFirstSelection, isDrawTax } from './SharedUtilityPolicy.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS, canSafelyAttackTarget,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicOpponentFusionMaterial, publicRemovalWindowValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectSpecialSummons, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';

export const SHINING_SARCOPHAGUS_CARDS = {
  blackMagician: 342673, // 黑色魔术师-黑魔术师
  gandora: 2333466, // 破坏龙 甘多拉·禁忌
  apprentice: 2501624, // 魔术师的徒弟-黑魔术少女
  phoenix: 2857636, // 梦幻崩影·凤凰
  timeSilence: 5786513, // 时间沉默
  redEyesFusion: 6172122, // 真红眼融合
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  rod: 7084129, // 魔术师之杖
  photonLord: 8165596, // No.90 银河眼光子卿
  dharc: 8264361, // 暗影之暗灵使 达克
  lyna: 9839945, // 照耀之光灵使 莱娜
  imperm: 10045474, // 无限泡影
  duamutef: 11335209, // 荷鲁斯的祝福-多姆泰夫
  garura: 11765832, // 共命之翼 迦楼罗
  barricade: 13117073, // 警卫 路障山巨人
  ash: 14558127, // 灰流丽
  kingsSarcophagus: 16528181, // 王之棺
  gaze: 22283204, // 蒂迈欧之眼光
  chaosAngel: 22850702, // 混沌之双翼
  servant: 23020408, // 魂之仆人
  maxx: 23434538, // 增殖的G
  tcboo: 24207889, // 千查万别
  calledBy: 24224830, // 墓穴的指名者
  talents: 25311006, // 三战之才
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  draglubion: 28400508, // No.97 龙影神 引力子龙
  drill: 29095457, // 原石的穿光
  sp: 29301450, // S：P小夜骑士
  giantTrainer: 30741334, // 热血指导王 巨人教练
  ties: 32270212, // 同伴的牵绊
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  desires: 35261759, // 强欲而贪欲之壶
  dragun: 37818794, // 超魔导龙骑士-真红眼龙骑士
  unicorn: 38342335, // 梦幻崩影·独角兽
  unicornAlt: 38342336, // 梦幻崩影·独角兽
  marshmallon: 38505587, // 增量棉花糖
  silentSwordsman: 39321065, // 沉默剑士·零
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  selene: 45819647, // 神圣魔皇后 塞勒涅
  darkMagician: 46986414, // 黑魔术师
  yubelDefender: 47172959, // 于贝尔-永远之爱的守护者
  hapi: 47330808, // 荷鲁斯的先导-哈碧
  superPoly: 48130397, // 超融合
  hiita: 48815792, // 灼热之火灵使 希塔
  chaosSoldier: 49202162, // 混沌之战士 混沌战士
  archfiend: 53008933, // 恶魔光来
  mudragon: 54757758, // 沼地的泥龙王
  lode: 56506740, // 原石的皇脉
  numeron: 57314798, // No.100 源数龙
  destruction: 59400890, // 毁灭之黑魔术师
  secrets: 59514116, // 黑魔术的秘仪
  golem: 62111090, // 地石人@火灵天星
  beryl: 63198739, // 原石龙 变种绿柱石龙
  crimsonDragon: 63436931, // 红龙
  hopeHarbinger: 63767246, // No.38 希望魁龙 银河巨神
  garunix: 64182380, // 炎王神 大鹏不死鸟·永炎
  crossout: 65681983, // 抹杀之指名者
  silentMagician: 65726770, // 沉默魔术师·零
  ip: 65741786, // I：P百变莱娜
  crozo: 66532962, // 精灵 克罗佐
  necroquip: 69176851, // 瘴烟之死灵术师
  dragostapelia: 69946549, // 捕食植物 犀角龙
  verte: 70369116, // 捕食植物 食虫粉衣凤梨森蚺
  zombieVampire: 73082255, // 真血公 吸血鬼
  redEyes: 74677422, // 真红眼黑龙
  qebehsenuef: 74725513, // 荷鲁斯的加护-凯布山纳夫
  futureSilence: 78679226, // 对未来的沉默
  sarcophagus: 79791878, // 光之黄金柜
  fissure: 81674782, // 次元的裂缝
  prosperity: 84211599, // 金满而谦虚之壶
  baronne: 84815190, // 鲜花女男爵
  imsety: 84941194, // 荷鲁斯的荣光-伊姆塞特
  masterOfChaos: 85059922, // 超魔导战士-混沌制驭者
  unitedTimaeus: 85899505, // 合体魔龙 蒂迈欧
  accesscode: 86066372, // 访问码语者
  secreteer: 89851827, // 圣秘之龙骑士
  zeus: 90448279, // 天霆号 阿宙斯
  shifter: 91800273, // 次元吸引者
  gadget: 92110878, // 三色零件
  roar: 92501449, // 原石的鸣狞
  typhon: 93039339, // 灾厄之星 提·丰
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  droll: 94145021, // 小丑与锁鸟
  veiler: 97268402, // 效果遮蒙者
  souls: 97631303, // 魔术师双魂
  aussa: 97661969, // 崔嵬之地灵使 奥丝
  underworld: 98127546, // 闭锁世界的冥神
} as const;

const C = SHINING_SARCOPHAGUS_CARDS;

// Printed facts for native prompts that omit stats (e.g. position and material selection).
const PRINTED: Partial<Record<number, readonly [type: number, level: number, attack: number,
  defense: number, race: number, attribute: number]>> = {
  [C.blackMagician]: [0x21, 7, 2500, 2100, 2, 32],
  [C.gandora]: [0x21, 8, 0, 0, 8192, 32],
  [C.apprentice]: [0x21, 6, 2000, 1700, 2, 32],
  [C.phoenix]: [0x4000021, 2, 1900, 160, 8, 4],
  [C.timeSilence]: [0x10002, 0, 0, 0, 0, 0],
  [C.redEyesFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.druiswurm]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.rod]: [0x21, 3, 1600, 100, 2, 32],
  [C.photonLord]: [0x800021, 8, 2500, 3000, 1, 16],
  [C.dharc]: [0x4000021, 2, 1850, 5, 2, 32],
  [C.lyna]: [0x4000021, 2, 1850, 5, 2, 16],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.duamutef]: [0x21, 8, 0, 0, 16384, 2],
  [C.garura]: [0x61, 6, 1500, 2400, 512, 32],
  [C.barricade]: [0x4000021, 2, 1000, 10, 32, 32],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.kingsSarcophagus]: [0x20002, 0, 0, 0, 0, 0],
  [C.gaze]: [0x10002, 0, 0, 0, 0, 0],
  [C.chaosAngel]: [0x2021, 10, 3500, 2800, 8, 32],
  [C.servant]: [0x10002, 0, 0, 0, 0, 0],
  [C.maxx]: [0x21, 2, 500, 200, 2048, 1],
  [C.tcboo]: [0x20004, 0, 0, 0, 0, 0],
  [C.calledBy]: [0x10002, 0, 0, 0, 0, 0],
  [C.talents]: [0x2, 0, 0, 0, 0, 0],
  [C.disPater]: [0x2021, 10, 3500, 3500, 8192, 32],
  [C.draglubion]: [0x800021, 8, 3000, 3000, 8192, 32],
  [C.drill]: [0x10002, 0, 0, 0, 0, 0],
  [C.sp]: [0x4000021, 2, 1600, 40, 1, 32],
  [C.giantTrainer]: [0x800021, 8, 2800, 2000, 1, 4],
  [C.ties]: [0x2, 0, 0, 0, 0, 0],
  [C.magnamhut]: [0x21, 6, 2500, 2000, 8192, 32],
  [C.desires]: [0x2, 0, 0, 0, 0, 0],
  [C.dragun]: [0x61, 8, 3000, 2500, 2, 32],
  [C.unicorn]: [0x4000021, 3, 2200, 42, 8, 32],
  [C.marshmallon]: [0x21, 3, 300, 500, 4, 16],
  [C.silentSwordsman]: [0x21, 4, 1000, 1000, 1, 16],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.selene]: [0x4000021, 3, 1850, 7, 2, 16],
  [C.darkMagician]: [0x11, 7, 2500, 2100, 2, 32],
  [C.yubelDefender]: [0x61, 12, 0, 0, 8, 32],
  [C.hapi]: [0x21, 8, 2400, 1600, 32768, 8],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.hiita]: [0x4000021, 2, 1850, 5, 2, 4],
  [C.chaosSoldier]: [0x4000021, 3, 3000, 133, 1, 1],
  [C.archfiend]: [0x21, 6, 2500, 1200, 8, 32],
  [C.mudragon]: [0x61, 4, 1900, 1600, 8388608, 2],
  [C.lode]: [0x20002, 0, 0, 0, 0, 0],
  [C.numeron]: [0x800021, 1, 0, 0, 8192, 16],
  [C.destruction]: [0x61, 8, 2800, 2600, 2, 32],
  [C.secrets]: [0x10002, 0, 0, 0, 0, 0],
  [C.golem]: [0x61, 7, 2300, 2000, 16777216, 1],
  [C.beryl]: [0x21, 4, 1600, 0, 8192, 1],
  [C.crimsonDragon]: [0x2021, 12, 0, 0, 8192, 16],
  [C.hopeHarbinger]: [0x800021, 8, 3000, 2500, 8192, 16],
  [C.garunix]: [0x800021, 8, 3000, 2000, 128, 4],
  [C.crossout]: [0x10002, 0, 0, 0, 0, 0],
  [C.silentMagician]: [0x21, 4, 1000, 1000, 2, 16],
  [C.ip]: [0x4000021, 2, 800, 5, 16777216, 32],
  [C.crozo]: [0x1061, 4, 1000, 2800, 2, 32],
  [C.necroquip]: [0x4000021, 2, 1800, 40, 2, 32],
  [C.dragostapelia]: [0x61, 8, 2700, 1900, 1024, 32],
  [C.verte]: [0x4000021, 2, 500, 5, 1024, 32],
  [C.zombieVampire]: [0x800021, 8, 3000, 2800, 16, 32],
  [C.redEyes]: [0x11, 7, 2400, 2000, 8192, 32],
  [C.qebehsenuef]: [0x21, 8, 2500, 2000, 512, 1],
  [C.futureSilence]: [0x10002, 0, 0, 0, 0, 0],
  [C.sarcophagus]: [0x20002, 0, 0, 0, 0, 0],
  [C.fissure]: [0x20002, 0, 0, 0, 0, 0],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.baronne]: [0x2021, 10, 3000, 2400, 1, 8],
  [C.imsety]: [0x21, 8, 3000, 1800, 2, 32],
  [C.masterOfChaos]: [0x61, 8, 3000, 2500, 2, 32],
  [C.unitedTimaeus]: [0x61, 10, 2800, 1800, 8192, 16],
  [C.accesscode]: [0x4000021, 4, 2300, 170, 16777216, 32],
  [C.secreteer]: [0x61, 8, 3000, 1500, 8192, 16],
  [C.zeus]: [0x800021, 12, 3000, 3000, 32, 16],
  [C.shifter]: [0x21, 6, 1200, 2200, 2, 32],
  [C.gadget]: [0x21, 4, 1300, 1100, 32, 1],
  [C.roar]: [0x10002, 0, 0, 0, 0, 0],
  [C.typhon]: [0x800021, 12, 2900, 2900, 8, 32],
  [C.dingirsu]: [0x800021, 8, 2600, 2100, 32, 32],
  [C.droll]: [0x21, 1, 0, 0, 2, 8],
  [C.veiler]: [0x1021, 1, 0, 0, 2, 16],
  [C.souls]: [0x21, 1, 0, 0, 2, 32],
  [C.aussa]: [0x4000021, 2, 1850, 5, 2, 1],
  [C.underworld]: [0x4000021, 5, 3000, 422, 8, 16],
};

export type ShiningSarcophagusDeck = {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
};

type Card = GuardrailCard & {
  status?: number;
  race?: number;
  attribute?: number;
  alias?: number;
  renamed?: boolean;
  effectiveName?: number;
  setcode?: number | string;
  overlays?: readonly number[];
  description?: number;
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
  announceCards?: Card[];
  filters?: number[];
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
  lp: number[];
  cards: Card[];
  counts?: ReadonlyArray<Record<string, number>>;
  prompt?: Prompt | null;
};
type Reply = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Reply; reason: string; code?: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };
type Intent = { kind: 'activate' | 'summon' | 'attack'; card: Card; desc: number };
type Chain = PublicEffect & { index: number; type?: number; targets: PublicTarget[] };
type Source = { code: number; description: number; hostile?: boolean };
type MaterialSelection = { source: Source; hint: number; min: number; max: number; selected: Card[] };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MP1 = 4, MP2 = 0x100, END = 0x200, BLOCK = -10000;
const NIGHTMARE_PAIN = 65261141;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40;
const XYZ = 0x800000, LINK = 0x4000000, TOKEN = 0x4000;
const SPELLCASTER = 2, DRAGON = 8192, DARK = 32, LIGHT = 16;
const DARK_MAGICIAN_GIRL = 38033121, DARK_MAGICIAN_DRAGON_KNIGHT = 41721210;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514,
  detach: 519, control: 520, reveal: 526, attack: 549, tribute: 531, link: 533,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const HORUS = codes(C.imsety, C.hapi, C.duamutef, C.qebehsenuef);
const DRAGLUBION_DRAGONS = codes(C.numeron, C.hopeHarbinger);
const CORE_LOW = codes(C.gadget, C.silentMagician, C.silentSwordsman, C.marshmallon);
const CORE_MONSTERS = codes(...CORE_LOW, C.apprentice, C.blackMagician, C.gandora, C.archfiend);
const PRIMITE = codes(C.beryl, C.lode, C.drill, C.roar);
const NORMALS = codes(C.darkMagician, C.redEyes);
const HANDTRAPS = codes(...GENERIC_HANDTRAPS, C.shifter);
const BOSSES = codes(C.dragun, C.unitedTimaeus, C.hopeHarbinger, C.photonLord, C.baronne,
  C.disPater, C.chaosAngel, C.dingirsu, C.sp, C.zeus, C.secreteer);
const FUSION_SOURCES = codes(C.gaze, C.secrets, C.superPoly, C.redEyesFusion, C.verte);
const NON_MATERIAL = codes(C.ties, C.drill, C.lode, C.roar, C.gandora, C.sarcophagus, C.kingsSarcophagus,
  C.imsety, C.draglubion, C.dingirsu, C.prosperity, C.souls, C.redEyesFusion, C.verte, C.gaze);
const MATERIAL_HINTS = codes(H.release, H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const EQUIPPED_MIKANKO = codes(6327734, 18377261, 54862960);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, C.yubelDefender, 57566760, 75771170, 81260679);
const YUBEL_BATTLE_BURN = codes(78371393, 4779091, 31764700);
const YUBEL_MONSTERS = codes(...YUBEL_BATTLE_BURN, 90829280, 80453041, C.yubelDefender);
const PASSIVE_EXTRA = codes(C.barricade, C.golem, C.aussa, C.dharc, C.lyna, C.hiita, C.selene,
  C.accesscode, C.unicorn, C.phoenix, C.underworld, C.typhon, C.numeron);
const QUICK = codes(C.calledBy, C.crossout, C.imperm, C.timeSilence, C.futureSilence, C.superPoly, C.drill, C.gaze, C.secrets);
const META = new Map<number, string>(Object.entries(C).map(([key, code]) => [artworkCode(code), key]));
const name = (code: number) => META.get(code) ?? String(code);
const id = (v: unknown, min = 0, max = 0xffffffff): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const field = (c: Card) => c.location === MZ || c.location === SZ;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const typed = (c: Card, mask: number) => !!((c.type ?? 0) & mask);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level ?? 0;
const effect = (code: number, description: number) => code && description >>> 4 === code ? description & 15 : -1;
const rank = <T>(pool: readonly T[], score: (item: T) => number) => pool.map((item, index) =>
  ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const validCard = (c: Card) => c && id(c.code, 0, 0x7fffffff) && id(c.controller, 0, 1) &&
  id(c.location, 0, 255) && id(c.sequence, 0, 255);
const isNormal = (c: Card) => typed(c, MONSTER) && typed(c, NORMAL) && !typed(c, TOKEN);
const isMagician = (c: Card) => (c.effectiveName ?? c.code) === C.darkMagician;
const isGirl = (c: Card) => (c.effectiveName ?? c.code) === DARK_MAGICIAN_GIRL;
const isBoss = (c: Card) => BOSSES.has(c.code) || c.code === DARK_MAGICIAN_DRAGON_KNIGHT;
const printed = (c: Card): Card => {
  const data = PRINTED[artworkCode(c.code)];
  if (!data) return c;
  const [type, lv, attack, defense, race, attribute] = data;
  return { ...c, type: c.type || type, level: c.level || lv, attack: c.attack ?? attack,
    defense: c.defense ?? defense, race: c.race || race, attribute: c.attribute || attribute };
};

const NATIVE_OPCODES = codes(2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  40: 2, 50: 17, 60: 9, 62: 9, 70: 17, 71: 2, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 110: 9,
};

class Observation {
  cursor = 0;
  turn = 0;
  hint = 0;
  hintSource = 0;
  intent?: Intent;
  attacker?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  materialSelection?: MaterialSelection;
  chains: Chain[] = [];
  solving = 0;
  used = new Set<string>();
  revived = new Set<number>();
  attacked = new Set<string>();
  specialSummoned = new Map<string, number>();
  renamedApprentices = new Set<string>();
  apprenticeSummoning?: PublicTarget;
  summonCount = [0, 0];
  normalSummoned = false;
  coffinMills = 0;
  extraLock = false;
  summonLock = false;
  specialEffectsLock = false;
  onlyNumeronAttack = false;
  searchLocked = false;
  damageHalved = false;
  readonly drawTaxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  readonly equipTargets = new Map<string, PublicTarget>();
  calledTarget?: PublicTarget & { code: number };
  noDirectAttacks = false;
  ownDrawTax = false;
  shifterUntil = 0;
  fusionTarget = 0;
  draglubionTarget = 0;

  private reset(turn: number) {
    Object.assign(this, {
      turn, hint: 0, hintSource: 0, intent: undefined, attacker: undefined, battle: undefined, materialSelection: undefined,
      chains: [], solving: 0, coffinMills: 0, extraLock: false, summonLock: false, specialEffectsLock: false,
      onlyNumeronAttack: false, searchLocked: false, damageHalved: false, noDirectAttacks: false,
      ownDrawTax: false, fusionTarget: 0, draglubionTarget: 0, apprenticeSummoning: undefined,
      calledTarget: undefined, summonCount: [0, 0], normalSummoned: false,
    });
    this.used.clear();
    this.revived.clear();
    this.attacked.clear();
    this.drawTaxes.clear();
    this.impermColumns.clear();
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('ShiningSarcophagusPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    for (const msg of batch) {
      if (!msg || !NATIVE_OPCODES.has(msg.opcode) || typeof msg.raw !== 'string' ||
          !/^(?:[0-9a-f]{2})+$/i.test(msg.raw) || Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode ||
          NATIVE_LENGTH[msg.opcode] !== undefined && msg.raw.length !== NATIVE_LENGTH[msg.opcode]! * 2 &&
          !(msg.opcode === 62 && msg.raw.length === 20))
        throw new Error(`ShiningSarcophagusPilot: invalid native observation opcode ${msg?.opcode}`);
    }
    const startTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (startTurn < 0) throw new Error('ShiningSarcophagusPilot: too many native turn transitions');
    if (this.turn !== startTurn) this.reset(startTurn);
    this.hint = 0;
    for (const msg of artworkMessages(batch)) {
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, x => Number.parseInt(x, 16));
      const data = new DataView(bytes.buffer);
      const address = (p: number) => ({ controller: bytes[p], location: bytes[p + 1], sequence: bytes[p + 2] });
      if ([41, 50, 60, 62, 70, 74].includes(msg.opcode)) this.materialSelection = undefined;
      if (msg.opcode === 2 && bytes.length === 7 && (bytes[2] === 0 || bytes[1] === 10)) {
        if (bytes[1] === 3) this.hint = data.getUint32(3, true);
        if (bytes[1] === 2 || bytes[1] === 10) this.hintSource = data.getUint32(3, true);
      }
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
        const trap = this.chains.find(c => c.index === this.solving);
        if (trap?.card === C.imperm && !trap.disabled && trap.sequence !== undefined && trap.sequence < 5 &&
            data.getUint32(3, true) === 1 << (8 + trap.sequence))
          this.impermColumns.add(trap.owner === 0 ? trap.sequence : 4 - trap.sequence);
      }
      if (msg.opcode === 114) this.battle = undefined;
      if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const chain = this.chains.at(-1);
        for (let i = 2; chain && i < bytes.length; i += 4) chain.targets.push(address(i));
      }
      if (msg.opcode === 110) {
        this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
        if (bytes[1] === 0) this.attacked.add(slot(this.battle.attacker));
      }
      if (msg.opcode === 93 && bytes.length === 9) this.equipTargets.set(slot(address(1)), address(5));
      if (msg.opcode === 95 && bytes.length === 5) this.equipTargets.delete(slot(address(1)));
      if (msg.opcode === 50) {
        const from = address(5), to = address(9);
        if (slot(from) !== slot(to)) {
          this.equipTargets.delete(slot(from));
          for (const [k, t] of this.equipTargets) if (slot(t) === slot(from)) this.equipTargets.delete(k);
        }
        const moved = this.specialSummoned.get(slot(from));
        if (from.location === MZ) this.specialSummoned.delete(slot(from));
        if (moved && to.location === MZ) this.specialSummoned.set(slot(to), moved);
        const renamed = this.renamedApprentices.delete(slot(from));
        if (renamed && to.location === MZ && (bytes[12] & FACE_UP)) this.renamedApprentices.add(slot(to));
        if (this.apprenticeSummoning && slot(this.apprenticeSummoning) === slot(from)) this.apprenticeSummoning = undefined;
      }
      if (msg.opcode === 53 && bytes.length === 10 && !(bytes[9] & FACE_UP)) {
        const targetKey = slot(address(5));
        this.renamedApprentices.delete(targetKey);
        this.equipTargets.delete(targetKey);
        for (const [k, t] of this.equipTargets) if (slot(t) === targetKey) this.equipTargets.delete(k);
      }
      if (msg.opcode === 55 && bytes.length === 17) {
        const a = slot(address(5)), b = slot(address(13));
        const first = this.renamedApprentices.delete(a), second = this.renamedApprentices.delete(b);
        if (first) this.renamedApprentices.add(b);
        if (second) this.renamedApprentices.add(a);
      }
      if (msg.opcode === 63 && this.apprenticeSummoning) {
        this.renamedApprentices.add(slot(this.apprenticeSummoning));
        this.apprenticeSummoning = undefined;
      }
      if (msg.opcode === 60 || msg.opcode === 62) {
        const where = address(5), player = where.controller;
        const code = artworkCode(data.getUint32(1, true) & 0x7fffffff);
        this.renamedApprentices.delete(slot(where));
        if (msg.opcode === 62 && where.location === MZ && player === 0 && code === C.apprentice &&
            !this.solving && this.intent?.kind === 'summon' && this.intent.card.code === code &&
            this.intent.card.location === HAND) this.apprenticeSummoning = where;
        if (player <= 1) this.summonCount[player]++;
        if (where.location === MZ && msg.opcode === 62) this.specialSummoned.set(slot(where), code);
        if (where.location === MZ && msg.opcode === 60) this.specialSummoned.delete(slot(where));
        if (msg.opcode === 60 && player === 0) this.normalSummoned = true;
        if (msg.opcode === 62 && player === 0 && HORUS.has(code) && this.solving === 0) this.revived.add(code);
        if (player === 0 && this.intent?.kind === 'summon') this.intent = undefined;
      }
      for (const event of parseNativeMessages([msg])) {
        switch (event.kind) {
          case 'new_turn': this.reset(this.turn + 1); break;
          case 'chain_end':
            this.chains = [];
            this.solving = 0;
            this.intent = undefined;
            this.calledTarget = undefined;
            this.hintSource = 0;
            this.fusionTarget = 0;
            this.draglubionTarget = 0;
            break;
          case 'chaining': {
            const { code, desc, controller, location, sequence, chainIndex } = event;
            const index = effect(code, desc);
            const pending = this.intent;
            const card = state.cards.find(c => c.code === code && c.controller === controller &&
              c.location === location && c.sequence === sequence);
            const type = card?.type || PRINTED[code]?.[0] || (location === MZ ? MONSTER : undefined);
            this.chains.push({ index: chainIndex, card: code, owner: controller, location, sequence,
              effect: index, description: desc, type, targets: [], key: `${chainIndex}:${code}` });
            if (controller === 0) {
              this.used.add(`${code}:${index}:${location}`);
              if (code === C.kingsSarcophagus && (index === 0 || location === SZ &&
                  pending?.card.code === code && face(pending.card) && index !== 1)) this.coffinMills++;
              if (pending?.kind === 'activate' && pending.card.code === code) this.intent = undefined;
            }
            break;
          }
          case 'chain_solving': this.solving = event.chainIndex; break;
          case 'chain_negated': {
            const chain = this.chains.find(c => c.index === event.chainIndex);
            if (chain) chain.disabled = true;
            break;
          }
          case 'chain_solved': {
            const i = event.chainIndex || this.solving;
            const chain = this.chains.find(c => c.index === i);
            if (chain) {
              chain.resolved = true;
              if (!chain.disabled) this.resolve(chain);
              if (chain.owner === 0 && chain.card === C.calledBy) this.calledTarget = undefined;
            }
            this.solving = 0;
            break;
          }
          case 'move':
          case 'sp_summoning':
            break;
        }
      }
    }
    this.cursor = history.length;
  }

  private resolve(c: Chain) {
    if (c.card === C.shifter) this.shifterUntil = this.turn + 1;
    if (c.card === C.droll) this.searchLocked = true;
    if (isDrawTax(c.card)) {
      if (c.owner === 0) this.ownDrawTax = true;
      else this.drawTaxes.set(c.card, (this.drawTaxes.get(c.card) ?? 0) + 1);
    }
    if (c.owner === 1) return;
    if (c.card === C.sp && c.effect === 0) this.noDirectAttacks = true;
    if (c.card === C.ties) this.extraLock = true;
    if (c.card === C.redEyesFusion || c.card === C.verte && c.effect === 1 || c.card === C.draglubion) this.summonLock = true;
    if (c.card === C.lode && !c.description && this.used.has(`${C.lode}:declare:${SZ}`)) this.specialEffectsLock = true;
    if (c.card === C.draglubion) this.onlyNumeronAttack = true;
    if (c.card === C.prosperity) this.damageHalved = true;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly opponents: Card[];
  private readonly foes: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly choices: Choice[];

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Observation,
    deck: ShiningSarcophagusDeck, private readonly physical: Prompt, private readonly mainPasscodes: readonly number[]) {
    const equippedSlots = new Set([...m.equipTargets.values()].map(slot));
    this.cards = state.cards.map(raw => {
      const c = this.withEffectiveName(printed(raw));
      const ext = c as Card & { equipped?: boolean; equipTarget?: PublicTarget; equippedTo?: PublicTarget };
      const eqTarget = c.location === SZ ? (ext.equipTarget ?? ext.equippedTo ?? m.equipTargets.get(slot(c))) : undefined;
      const equipped = Boolean(ext.equipped) || c.location === MZ && equippedSlots.has(slot(c));
      return eqTarget || equipped
        ? { ...c, ...(equipped ? { equipped: true } : {}), ...(eqTarget ? { equipTarget: eqTarget, equippedTo: eqTarget } : {}) }
        : c;
    });
    this.hand = this.zone(HAND);
    this.board = this.zone(MZ);
    this.backrow = this.zone(SZ);
    this.grave = this.zone(GY);
    this.opponents = this.cards.filter(c => c.controller === 1 && field(c));
    this.foes = this.zone(MZ, 1);
    this.library = this.remaining(DECK, deck.main);
    this.extra = this.remaining(EXTRA, deck.extra);
    this.choices = p.choices ?? [];
  }

  private fail(reason: string): never {
    throw new Error(`ShiningSarcophagusPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
  private zone(location: number, controller = 0) {
    return this.cards.filter(c => c.controller === controller && c.location === location);
  }
  private remaining(location: number, ids: readonly number[]) {
    const visible = this.zone(location).filter(c => c.code);
    if (visible.length) return visible;
    const copies = [...ids];
    for (const c of this.cards) {
      if (c.controller !== 0 || !c.code || !(location === DECK ? c.location !== EXTRA : c.location !== DECK)) continue;
      const i = copies.indexOf(c.code);
      if (i !== -1) copies.splice(i, 1);
      for (const code of c.overlays ?? []) {
        const j = copies.indexOf(code);
        if (j !== -1) copies.splice(j, 1);
      }
    }
    return copies.map((code, sequence) => printed({ code, location, sequence, controller: 0 }));
  }

  private withEffectiveName(c: Card): Card {
    let effectiveName = c.code;
    if (c.location === MZ && face(c)) {
      if ((c.code === C.blackMagician || c.code === C.destruction) && !disabled(c)) effectiveName = C.darkMagician;
      if (c.code === C.apprentice && (c.renamed !== false && c.alias === DARK_MAGICIAN_GIRL ||
          c.alias === undefined && this.m.renamedApprentices.has(slot(c)))) effectiveName = DARK_MAGICIAN_GIRL;
    } else if (c.location === GY && c.code === C.destruction) effectiveName = C.darkMagician;
    return { ...c, effectiveName };
  }
  private detail(c: Card) { return this.withEffectiveName(printed(publicSelectionDetails(c, this.cards))); }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private access(code: number) { return this.held(code) || this.backrow.some(c => c.code === code); }
  private live(code: number) { return [...this.backrow, ...this.board].some(c => c.code === code && face(c) && !disabled(c)); }
  private inDeck(code: number) { return this.library.some(c => c.code === code); }
  private inExtra(code: number) { return this.extra.some(c => c.code === code); }
  private used(code: number, index: number, location: number) { return this.m.used.has(`${code}:${index}:${location}`); }
  private get cabinet() { return this.live(C.sarcophagus); }
  private get coffin() { return this.live(C.kingsSarcophagus); }
  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get main() { return this.state.phase === MP1 || this.state.phase === MP2; }
  private get battlePhase() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get space() { return 5 - this.board.filter(c => c.sequence < 5).length; }
  private get chains() { return this.m.chains.filter(c => !c.resolved); }
  private get enemyLink() {
    const chain = this.chains.at(-1);
    return chain?.owner === 1 && !chain.disabled ? chain : undefined;
  }
  private get context() {
    return { cards: this.cards, chains: this.chains, lp: this.state.lp, phase: this.state.phase,
      turnPlayer: this.state.turnPlayer, plannedSpecialSummons: this.space > 0 && !this.m.summonLock };
  }
  private removal(c: Card, mode: RemovalMode, targeted = false) {
    if (targeted && c.targetable === false || mode === 'destroy' && (c.destructible === false ||
        face(c) && !disabled(c) && c.code === C.dragun)) return BLOCK;
    return publicFieldRemovalValue(c, undefined, { ...this.context, mode, targeted });
  }
  private threat(e = this.enemyLink) {
    if (!e) return 0;
    const scored = assessPublicEffect(e, this.context);
    return scored.origin === 'shared-table' ? scored.priority : Math.max(scored.priority, e.type && (e.type & MONSTER) ? 78 : 74);
  }
  private coreBoard() { return this.board.some(c => face(c) && CORE_MONSTERS.has(c.code)); }
  private spellLink(e = this.enemyLink) { return !!e && !!((e.type ?? (e.location === SZ ? SPELL : 0)) & SPELL); }
  private monsterLink(e = this.enemyLink) { return !!e && !!((e.type ?? (e.location === SZ ? 0 : MONSTER)) & MONSTER); }
  private targetedNegate() {
    const e = this.enemyLink;
    return !!e && e.targets.some(t => t.controller === 0 && this.cards.some(c => slot(c) === slot(t) &&
      (c.code === C.sarcophagus || CORE_MONSTERS.has(c.code))));
  }
  private canSearch() { return !this.m.searchLocked; }
  private get banishedInstead() { return this.live(C.fissure) || this.m.shifterUntil >= this.state.turn && this.m.shifterUntil > 0; }

  private wipeWorth(source: number, bothBackrows = true) {
    const enemies = bothBackrows ? this.opponents : this.foes;
    const removable = enemies.filter(c => this.removal(c, 'destroy') > 0);
    if (!removable.length) return false;
    const loss = [...this.board, ...(bothBackrows ? this.backrow : [])].filter(c => c.code !== source &&
      !(c.code === C.sarcophagus && face(c) && !disabled(c)) &&
      !(c.code === C.dragun && face(c) && !disabled(c)));
    const benefit = removable.reduce((sum, c) => sum + this.removal(c, 'destroy') + (source === C.gandora ? 16 : 0), 0);
    const cost = loss.reduce((sum, c) => sum + (isBoss(c) && !disabled(c) ? 145 :
      (c.code === C.silentMagician || c.code === C.silentSwordsman) && this.cabinet ? 78 :
      c.code === C.kingsSarcophagus || c.code === C.lode ? 82 : 35), 0);
    const opensLethal = source === C.gandora && this.state.turn > 1 && removable.length >= this.foes.length &&
      !this.hasLethal() && (this.zone(BANISHED).length + this.zone(BANISHED, 1).length +
      removable.length + loss.length) * 300 + Math.max(0, ...this.library.filter(c =>
        CORE_MONSTERS.has(c.code) && c.code !== C.gandora).map(atk)) >= this.state.lp[1];
    return benefit > cost + 22 || opensLethal;
  }

  private rankEightBodies() {
    return this.board.filter(c => face(c) && level(c) === 8 && !typed(c, XYZ | LINK));
  }
  private draglubionCandidate(c: Card) {
    return c.controller === 0 && (c.location === EXTRA || c.location === GY) &&
      c.race === DRAGON && typed(c, XYZ) && DRAGLUBION_DRAGONS.has(c.code);
  }
  private draglubionTargets() {
    const pool = [...this.extra, ...this.grave].filter(c => this.draglubionCandidate(c));
    return pool.filter(c => (c.location === EXTRA || !!((c.status ?? 0) & 8)) &&
      pool.some(other => other.code !== c.code));
  }
  private numeronRoute() {
    return this.draglubionTargets().some(c => c.code === C.numeron) &&
      this.state.turn > 1 && this.state.phase === MP1 && this.ownTurn;
  }
  private numeronLethal(projected: boolean) {
    if (!this.numeronRoute() || this.hasLethal() || this.foes.length > 1) return false;
    const foe = this.foes[0];
    if (foe && (!face(foe) || !((foe.position ?? 0) & ATTACK) || this.reflects(foe))) return false;
    const ranks = (projected ? 9 : 1) + this.cards.filter(c => c.location === MZ && face(c) && typed(c, XYZ) &&
      c.code !== C.numeron).reduce((sum, c) => sum + (c.rank ?? level(c)), 0);
    return (ranks * 1000 - (foe ? atk(foe) : 0)) * (this.m.damageHalved ? 0.5 : 1) >= this.state.lp[1];
  }

  private fusionMaterials(): Card[] { return [...this.hand, ...this.board.filter(face)]; }
  private hasMagicianTarget() { return [...this.board.filter(face), ...this.grave].some(c => isMagician(c) || isGirl(c)); }
  private gazeTarget(c: Card) {
    if (c.controller !== 0 || !(c.location === GY || c.location === MZ && face(c))) return false;
    return isGirl(c) && this.inExtra(C.unitedTimaeus) || isMagician(c) &&
      this.extra.some(x => [C.dragun, C.unitedTimaeus, C.destruction, C.masterOfChaos, DARK_MAGICIAN_DRAGON_KNIGHT].some(code => code === x.code));
  }
  private disPaterRevival(c: Card) {
    return c.location === BANISHED && typed(c, MONSTER) && face(c) && (c.attribute === LIGHT || c.attribute === DARK) &&
      (!typed(c, FUSION | XYZ | LINK | 0x2080) || !!((c.status ?? 0) & 8));
  }

  private timaeusBoost(c: Card) {
    const battle = this.m.battle;
    const boost = this.cards.filter(x => (x.location === GY || x.location === BANISHED && face(x)) && typed(x, SPELL)).length * 100;
    if (!battle || !boost || !this.battlePhase || !((c.position ?? ATTACK) & ATTACK)) return BLOCK;
    const attacking = slot(battle.attacker) === slot(c);
    if (!attacking && (!battle.defender || slot(battle.defender) !== slot(c))) return BLOCK;
    const otherSlot = attacking ? battle.defender : battle.attacker;
    if (!otherSlot) return 240;
    const other = this.foes.find(x => slot(x) === slot(otherSlot));
    if (!other || this.reflects(other)) return BLOCK;
    const opposingPower = (other.position ?? ATTACK) & ATTACK ? atk(other) : other.defense ?? 0;
    if (atk(c) <= opposingPower && atk(c) + boost > opposingPower) return 310;
    return !attacking || ((other.position ?? ATTACK) & ATTACK) || atk(c) + boost > opposingPower ? 240 : BLOCK;
  }
  private availableNormals(deckOnly = false) {
    return [...this.library, ...(deckOnly ? [] : [...this.hand, ...this.grave])].filter(isNormal);
  }

  private fusionPair(result: number, a: Card, b: Card, source: number): boolean {
    const sameRace = !!a.race && a.race === b.race, sameAttribute = !!a.attribute && a.attribute === b.attribute;
    const magician = (x: Card, y: Card) => {
      switch (result) {
        case C.dragun: return isMagician(x) && y.race === DRAGON && (y.code === C.redEyes || typed(y, EFFECT));
        case C.destruction: return isMagician(x) && !!((y.attribute ?? 0) & (LIGHT | DARK));
        case C.unitedTimaeus: return (isMagician(x) || isGirl(x)) && [DRAGON, SPELLCASTER].includes(y.race ?? 0);
        case DARK_MAGICIAN_DRAGON_KNIGHT: return isMagician(x) && y.race === DRAGON;
        case C.secreteer: return x.race === SPELLCASTER && y.race === DRAGON;
        case C.dragostapelia: return typed(x, FUSION) && y.attribute === DARK;
        default: return false;
      }
    };
    if (source === C.secrets && ![a, b].some(c => isMagician(c) || isGirl(c))) return false;
    if (result === C.garura) return a.code !== b.code && sameRace && sameAttribute;
    if (result === C.mudragon) return !!a.race && !!b.race && !sameRace && sameAttribute;
    return magician(a, b) || magician(b, a);
  }

  private superPolyPool(): Card[] {
    return [...this.board.filter(face), ...this.foes.filter(publicOpponentFusionMaterial)];
  }

  private guardianGroups(pool: readonly Card[], selected: readonly Card[], min: number, max: number): Card[][] {
    const valid = (c: Card) => c.location === MZ && face(c) && typed(c, EFFECT) &&
      (c.controller === 0 || publicOpponentFusionMaterial(c));
    if (!selected.every(valid)) return [];
    const useful = pool.filter(c => valid(c) && !selected.some(x => slot(x) === slot(c)));
    const groups: Card[][] = [];
    const visit = (from: number, group: Card[]) => {
      if (group.length >= min && group.some(c => YUBEL_MONSTERS.has(c.code)) && group.some(c => c.controller === 1))
        groups.push(group);
      if (group.length === max) return;
      for (let i = from; i < useful.length; i++) visit(i + 1, [...group, useful[i]]);
    };
    if (selected.length <= max) visit(0, [...selected]);
    return groups;
  }

  private superPolyMaterial(c: Card): number {
    return c.controller === 1 ? 175 + this.removal(c, 'send') : 65 - this.keep(c);
  }

  private guardianValue(group: readonly Card[]): number {
    const burn = group.length * (this.m.damageHalved ? 250 : 500);
    return group.reduce((sum, c) => sum + this.superPolyMaterial(c), 0) +
      85 + burn / 15 + Number(burn >= this.state.lp[1]) * 1200;
  }

  private fusionChoices(source: number) {
    const pool = source === C.superPoly ? this.superPolyPool() : this.fusionMaterials();
    return this.extra.filter(c => typed(c, FUSION) && (c.code === C.yubelDefender ?
      source === C.superPoly && this.guardianGroups(pool, [], 2, pool.length).some(group => this.guardianValue(group) > 0) :
      pool.some((a, i) => pool.slice(i + 1).some(b =>
      (source !== C.superPoly || a.controller === 1 || b.controller === 1) &&
      this.fusionPair(c.code, a, b, source)))));
  }

  private canUseRedEyesFusion() {
    const pool = [...this.library, ...this.hand, ...this.board];
    return this.inExtra(C.dragun) && pool.some(isMagician) && pool.some(c => c.code === C.redEyes) &&
      !this.banishedInstead;
  }

  private taxed(score: number, source: number, payoff = false, normal = false): number {
    if (score <= 0 || this.m.searchLocked || !this.m.drawTaxes.size) return score;
    const draws = summonDrawCost(this.m.drawTaxes, source, normal);
    if (!draws) return score;
    if (!payoff && this.interruptions() >= 2) return BLOCK;
    return score - draws * (payoff ? 35 : 82);
  }

  private activate(c: Card, description: number): number {
    const score = this.activationValue(c, description);
    if (score <= 0 || !this.m.drawTaxes.size) return score;
    const index = effect(c.code, description);
    switch (c.code) {
      case C.ties: return this.taxed(score, this.tieSource());
      case C.blackMagician:
        return c.location === HAND || c.location === GY ? this.taxed(score, c.location, !this.coreBoard()) : score;
      case C.gandora:
        return this.taxed(score, c.location === HAND ? HAND : DECK, this.wipeWorth(c.code));
      case C.marshmallon:
        return c.location === HAND || c.location === GY ?
          this.taxed(score, c.location, this.opponentCanKill()) : score;
      case C.gaze: case C.secrets: case C.redEyesFusion: case C.verte:
        return this.taxed(score, EXTRA, !this.interruptions() ||
          c.code === C.gaze && this.enemyLink?.targets.some(t => this.board.some(x => slot(x) === slot(t) && this.gazeTarget(x))));
      case C.superPoly: return this.taxed(score, EXTRA, true);
      case C.draglubion: return this.taxed(score, this.inExtra(C.numeron) ? EXTRA : GY, this.numeronLethal(false));
      case C.disPater: return description === 0 ? this.taxed(score, BANISHED) : score;
      case C.lode:
        return c.location === SZ && face(c) ? this.taxed(score, this.availableNormals().sort((a, b) =>
          this.revive(b, C.lode) - this.revive(a, C.lode))[0]?.location ?? DECK) : score;
      case C.roar: return c.location !== GY ? this.taxed(score, DECK) : score;
      case C.souls: return c.location === HAND ? this.taxed(score, HAND) : score;
      case C.zombieVampire: case C.masterOfChaos: case C.garunix: case C.selene:
        return c.code === C.zombieVampire && index !== 1 || c.code === C.masterOfChaos && index !== 0 ||
          c.code === C.garunix && index !== 2 ? score : this.taxed(score, GY);
      case C.dharc: case C.lyna: case C.aussa: case C.hiita:
        return c.location === MZ && index === 0 ? this.taxed(score, GY) : score;
      case C.magnamhut: case C.druiswurm:
        return c.location === HAND ? this.taxed(score, HAND, !this.ownTurn && this.threat() >= 82) : score;
      default: return score;
    }
  }

  private opponentCanKill(): boolean {
    return !this.ownTurn && this.foes.filter(c => (c.position ?? ATTACK) & ATTACK)
      .reduce((sum, c) => sum + atk(c), 0) >= this.state.lp[0];
  }

  private tieTargets() {
    return [...this.library, ...this.hand].filter(c => CORE_LOW.has(c.code) && level(c) <= 4);
  }

  private tieSource(): number {
    const targets = this.tieTargets();
    // Mixed Deck/hand summons share a single Maxx “C” draw.
    const deck = targets.some(c => c.location === DECK);
    const hand = targets.some(c => c.location === HAND);
    return deck && hand ? (summonDrawCost(this.m.drawTaxes, DECK) >= summonDrawCost(this.m.drawTaxes, HAND) ? DECK : HAND) :
      deck ? DECK : HAND;
  }

  private rankEightBeforeTies(): boolean {
    if (this.m.extraLock || this.m.summonLock ||
        ![C.photonLord, C.hopeHarbinger, C.dingirsu].some(id => this.inExtra(id))) return false;
    const bodies = this.rankEightBodies().filter(c => this.keep(c) < 220);
    const reachable = this.coffin ? new Set(this.grave.filter(c => HORUS.has(c.code) &&
      !this.m.revived.has(c.code) && !this.board.some(x => x.code === c.code)).map(c => c.code)).size : 0;
    const ties = Math.min(this.space, new Set(this.tieTargets().map(c => c.code)).size);
    return bodies.length < 2 && bodies.length + Math.min(reachable, this.space) >= 2 &&
      (ties < 2 || this.space < ties + 2);
  }

  private activationValue(c: Card, description: number): number {
    const { code, location } = c;
    const index = effect(code, description);
    const e = this.enemyLink;
    const threat = this.threat(e);
    const own = this.ownTurn;
    const grave = location === GY;
    const hand = location === HAND;
    const fieldSpell = location === SZ && face(c) && !hand;
    const canSummon = !this.m.summonLock && this.space > 0;
    const canExtra = !this.m.extraLock && !this.m.summonLock;
    if (disabled(c) && field(c) || location === SZ && this.m.impermColumns.has(c.sequence)) return BLOCK;
    if (this.m.specialEffectsLock && location === MZ && this.m.specialSummoned.get(slot(c)) === code) return BLOCK;
    const guarded = guardGenericEffectYn(code, description, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.opponents.length > 0, foeGyLength: this.zone(GY, 1).length,
    });
    if (guarded === false) return BLOCK;
    if (HANDTRAPS.has(code)) return this.handTrap(c);
    switch (code) {
      case C.sarcophagus:
        if (index === 1 && fieldSpell) return this.foes.some(x => face(x) && this.removal(x, 'send', true) > 0) &&
          this.hand.some(x => typed(x, SPELL) && this.keep(x) < 225) ? 250 : BLOCK;
        if (!fieldSpell) return this.cabinet ? BLOCK : 380;
        return own && this.canSearch() && !this.used(code, 0, SZ) ? 365 : BLOCK;
      case C.gadget:
        return index === 1 ? BLOCK : this.canSearch() ? 335 : BLOCK;
      case C.apprentice:
        return this.canSearch() && this.inDeck(C.sarcophagus) && !this.cabinet && !this.held(C.sarcophagus) ? 345 :
          this.canSearch() && this.inDeck(C.sarcophagus) ? 195 : BLOCK;
      case C.futureSilence:
        if (!this.canSearch() || !this.library.some(x => CORE_MONSTERS.has(x.code))) return BLOCK;
        if (own && this.main && !this.access(C.sarcophagus))
          return this.held(C.gadget) || this.held(C.apprentice) ? 247 : 358;
        if (this.battlePhase && this.cabinet && this.coreBoard()) {
          const enemyHand = this.state.counts?.[1]?.[HAND] ?? this.zone(HAND, 1).length;
          const ourHandAfterCost = this.hand.length - Number(hand);
          return ourHandAfterCost <= 3 && enemyHand >= ourHandAfterCost + 1 ? 262 : BLOCK;
        }
        return own && this.main ? 238 : this.state.phase === END && !own ? 162 : BLOCK;
      case C.silentMagician:
        return index === 0 ? 230 : this.cabinet && this.spellLink(e) && threat >= 65 ? 338 : BLOCK;
      case C.silentSwordsman:
        return index === 0 ? 225 : this.cabinet && this.targetedNegate() ? 345 : BLOCK;
      case C.gandora:
        if (!this.cabinet) return BLOCK;
        if (hand) return canSummon && (this.wipeWorth(code) || this.rankEightBodies().length === 1 &&
          !this.opponents.length && !this.m.extraLock && this.inExtra(C.hopeHarbinger)) ? 321 : BLOCK;
        return own && this.main && this.wipeWorth(code) && this.library.some(x =>
          CORE_MONSTERS.has(x.code) && x.code !== code) ? 415 : BLOCK;
      case C.blackMagician:
        return canSummon && (!hand || this.cabinet || this.opponents.some(x => x.code === C.sarcophagus && face(x))) ?
          hand ? 286 : 255 : BLOCK;
      case C.archfiend:
        return this.space >= 0 && this.foes.some(x => this.removal(x, 'send', true) > 0) ? 320 : BLOCK;
      case C.marshmallon: {
        if (!canSummon) return BLOCK;
        if (index === 1 || !hand) return 222;
        if (own || !this.cabinet) return BLOCK;
        if (this.state.phase >= MP1 && this.state.phase <= 0x80)
          return this.foes.length || this.state.lp[0] <= 3500 ? 173 : BLOCK;
        if (this.state.phase === 0x100 || this.state.phase === END) return 165;
        return BLOCK;
      }
      case C.ties:
        if (!canSummon || !this.cabinet || !this.coreBoard() || !this.tieTargets().length ||
            this.rankEightBeforeTies()) return BLOCK;
        // An offered Extra Deck conversion or Fusion effect is scored ahead of this lock.
        if (canExtra && (this.access(C.gaze) && this.hasMagicianTarget() || this.access(C.secrets) &&
            this.fusionChoices(C.secrets).some(x => this.fusionValue(x, C.secrets) > 0))) return 117;
        return 151;
      case C.timeSilence:
        if (grave) return this.battlePhase && this.endBattle() ? 345 : BLOCK;
        return this.cabinet && this.coreBoard() && this.monsterLink(e) && threat >= 75 ? 328 : BLOCK;
      case C.imsety:
        if (!hand) return this.opponents.some(x => this.removal(x, 'send') > 0) ? 300 : BLOCK;
        return !this.banishedInstead && this.canSearch() && !this.access(C.kingsSarcophagus) &&
          this.inDeck(C.kingsSarcophagus) && this.hand.length >= 2 ? 318 : BLOCK;
      case C.kingsSarcophagus:
        if (!fieldSpell) return this.coffin ? BLOCK : 335;
        if (index === 1) return this.foes.some(face) ? 270 : BLOCK;
        return !this.banishedInstead && this.m.coffinMills < 4 && canSummon &&
          this.hand.some(x => this.keep(x) < (this.live(C.hopeHarbinger) || this.live(C.photonLord) ? 125 : 225)) &&
          this.library.some(x => HORUS.has(x.code) && !this.reachableHorus(x.code)) &&
          (this.rankEightBodies().length + this.grave.filter(x => HORUS.has(x.code) && !this.m.revived.has(x.code)).length < 2 ||
            this.hand.some(c => HORUS.has(c.code) && !this.reachableHorus(c.code))) ? 278 : BLOCK;
      case C.hapi:
        return this.zone(GY).length + this.zone(BANISHED).length >= 2 ? 252 : BLOCK;
      case C.duamutef: return this.canSearch() ? 244 : BLOCK;
      case C.qebehsenuef: return this.board.some(x => HORUS.has(x.code)) ? 234 : BLOCK;
      case C.photonLord:
        return index === 0 ? this.monsterLink(e) && threat >= 73 ? 342 : BLOCK : !own && this.canSearch() ? 223 : BLOCK;
      case C.hopeHarbinger:
        if (index === 0) return this.spellLink(e) && e?.location === SZ && threat >= 65 ? 336 : BLOCK;
        if (index === 1) return !own && this.endBattle(c) ? 245 : BLOCK;
        return this.board.some(x => typed(x, XYZ)) ? 221 : BLOCK;
      case C.dingirsu: return this.opponents.length || this.zone(BANISHED).some(x => x.race === 32) ? 304 : BLOCK;
      case C.zombieVampire:
        return canSummon && !this.banishedInstead && (own || index === 1) && this.library.length > 4 ? 265 : BLOCK;
      case C.draglubion:
        return canExtra && c.overlays?.length !== 0 && (this.numeronLethal(false) || this.draglubionTargets().length &&
          this.state.turn > 1 && this.state.phase === MP1 && own && this.opponents.length === 0 &&
          this.interruptions() === 0 && this.rankEightBodies().length < 2) ? 355 : BLOCK;
      case C.numeron:
        return index === 0 ? own && this.state.turn > 1 && this.state.phase !== MP2 ? 380 : BLOCK :
          index === 1 ? this.foes.length > this.board.length && !this.hasLethal() ? 235 : BLOCK :
          this.backrow.length < 3 ? 169 : BLOCK;
      case C.garunix:
        return index === 0 ? this.wipeWorth(code, false) ? 367 : BLOCK :
          index === 1 ? this.opponents.some(x => x.location === SZ && this.removal(x, 'destroy', true) > 0) ? 273 : BLOCK :
          canSummon ? 225 : BLOCK;
      case C.giantTrainer: return this.canSearch() && this.library.length > 3 ? 235 : BLOCK;
      case C.gaze:
        return canExtra && [...this.board, ...this.grave].some(x => this.gazeTarget(x)) ?
          own && this.main ? 319 : this.state.phase === END || e?.targets.some(t => this.board.some(x =>
            slot(t) === slot(x) && this.gazeTarget(x))) ? 290 : BLOCK : BLOCK;
      case C.secrets:
        return canExtra && this.fusionChoices(code).some(x => this.fusionValue(x, code) > 0) ? 312 : BLOCK;
      case C.superPoly:
        return canExtra && this.hand.some(x => x.code !== code) && this.fusionChoices(code).length ?
          own && this.main ? 367 : this.opponents.length >= 2 || threat >= 82 ? 312 : BLOCK : BLOCK;
      case C.redEyesFusion:
        return canExtra && !this.m.summonCount[0] && this.canUseRedEyesFusion() ? 305 : BLOCK;
      case C.verte:
        if (index === 1) return canExtra && this.state.lp[0] > 2000 &&
          this.inDeck(C.redEyesFusion) && this.canUseRedEyesFusion() ? 314 : BLOCK;
        return BLOCK;
      case C.dragun:
        if (index === 1) return e && threat >= 77 && this.hand.length ? 335 : BLOCK;
        return own && this.main && this.foes.some(x => this.removal(x, 'destroy') > 0) ? 294 : BLOCK;
      case C.destruction:
        return this.canSearch() && this.library.some(x => this.darkSearch(x) > 0) ? 301 : BLOCK;
      case C.unitedTimaeus:
        if (index === 0) return this.timaeusBoost(c);
        return index === 1 && !own &&
          this.opponents.some(x => x.location === SZ && this.removal(x, 'destroy', true) >= 70) ? 250 : BLOCK;
      case C.masterOfChaos:
        return index === 0 ? canSummon && this.grave.some(x => typed(x, MONSTER)) ? 245 : BLOCK :
          index === 1 ? this.foes.length >= 2 && this.board.filter(x => !isBoss(x)).length >= 2 ? 352 : BLOCK : 230;
      case C.secreteer:
        return canSummon && this.grave.some(x => x.race === DRAGON) && this.grave.some(x => x.race === SPELLCASTER) ? 267 : BLOCK;
      case C.beryl:
        return index === 1 ? !this.banishedInstead && (this.access(C.gaze) || this.live(C.lode)) &&
          this.availableNormals(true).length && !this.hasMagicianTarget() ? 215 : BLOCK : 275;
      case C.lode:
        if (!fieldSpell) return this.canSearch() ? 346 : BLOCK;
        return canSummon && this.availableNormals().length > 0 && !this.m.specialEffectsLock &&
          !this.board.some(isNormal) ? 143 : BLOCK;
      case C.drill:
        if (grave) return own && this.main && this.backrow.filter(x => x.sequence < 5).length < 5 &&
          this.board.some(x => face(x) && this.primiteMonster(x)) ? 177 : BLOCK;
        if (!this.drillLive()) return BLOCK;
        return this.opponents.some(x => face(x) && this.removal(x, 'banish', true) > 0 &&
          (own && this.main || this.removalWindow(x, 'banish') >= 78 || this.state.phase === END)) ? 310 : BLOCK;
      case C.roar:
        if (grave) return this.foes.some(x => this.removal(x, 'banish') >= 73 &&
          [...this.board, ...this.grave].some(y => isNormal(y) && atk(y) > atk(x))) ? 272 : BLOCK;
        return canSummon && !this.board.length && this.availableNormals(true).length &&
          this.state.lp[0] > 3400 && !this.hasMagicianTarget() ? 213 : BLOCK;
      case C.rod:
        return grave ? this.board.some(x => x.race === SPELLCASTER && !isBoss(x) && !CORE_MONSTERS.has(x.code)) ? 170 : BLOCK :
          this.canSearch() ? 282 : BLOCK;
      case C.souls:
        if (hand) return canSummon && !this.banishedInstead && this.library.some(x => x.race === SPELLCASTER && level(x) >= 6) ? 265 : BLOCK;
        return !this.banishedInstead && this.canSearch() && [...this.hand, ...this.backrow].some(x =>
          typed(x, SPELL | TRAP) && this.keep(x) < 75) ? 195 : BLOCK;
      case C.servant:
        if (grave) return this.canSearch() && [...this.board, ...this.grave].some(x => isMagician(x) || isGirl(x)) ? 281 : BLOCK;
        return this.grave.some(x => isMagician(x) || isGirl(x)) || !own && this.state.phase === END ? 218 : BLOCK;
      case C.chaosSoldier: return index === 0 || description === 221 ? 253 : BLOCK;
      case C.disPater: {
        if (description === 0) return canSummon && [...this.zone(BANISHED), ...this.zone(BANISHED, 1)]
          .some(x => this.disPaterRevival(x)) ? 243 : BLOCK;
        if (!e || !this.monsterLink(e)) return BLOCK;
        if (index === 0) return this.zone(BANISHED, 1).length && !publicProtocolProtection(e, this.context) ? 326 : BLOCK;
        const source = this.foes.find(x => x.code === e.card && x.location === e.location && x.sequence === e.sequence);
        return index === 1 && this.zone(BANISHED).length && source &&
          this.removal(source, 'destroy') > 0 ? 317 : BLOCK;
      }
      default: return this.staple(c, index);
    }
  }

  private removalWindow(c: Card, mode: RemovalMode) {
    const e = this.enemyLink;
    if (e && e.card === c.code && e.location === c.location && e.sequence === c.sequence) return this.threat(e);
    return publicRemovalWindowValue(c, new Set(), { ...this.context, mode, targeted: true });
  }

  private primite(c: Card): boolean {
    if (PRIMITE.has(c.code)) return true;
    for (let setcode = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); setcode; setcode >>= 16n)
      if ((setcode & 0xfffn) === 0x1b9n) return true;
    return false;
  }

  private primiteMonster(c: Card): boolean {
    return typed(c, MONSTER) && this.primite(c);
  }

  private drillWaivesReveal(): boolean {
    return this.board.some(c => face(c) && (isNormal(c) || this.primiteMonster(c) && level(c) >= 5));
  }

  private drillLive(): boolean {
    return this.drillWaivesReveal() || this.hand.some(c => c.code !== C.drill && (this.primite(c) || isNormal(c)));
  }
  private reachableHorus(code: number) {
    return this.m.revived.has(code) || [...this.board, ...this.grave].some(c => c.code === code);
  }

  private handTrap(c: Card) {
    const { code } = c;
    if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END) &&
        !(this.ownTurn && (code === C.ash || code === C.veiler || code === C.imperm))) return BLOCK;
    const e = this.enemyLink;
    switch (code) {
      case C.ash: return e && this.threat(e) >= 73 ? 304 : BLOCK;
      case C.imperm: case C.veiler:
        return this.foes.some(x => face(x) && publicNegationTargetValue(x, this.context) >= 70 &&
          (this.ownTurn && this.main || this.removalWindow(x, 'banish') >= 76)) ? 298 : BLOCK;
      case C.droll: return !this.ownTurn && this.state.phase <= MP1 && !this.m.ownDrawTax ? 292 : BLOCK;
      case C.fuwalos: return !this.ownTurn && this.state.phase <= MP1 && this.canSearch() &&
        !this.board.length && !this.backrow.length ? 307 : BLOCK;
      case C.maxx: {
        const summoning = e && (publicEffectSpecialSummons(e) || e.card === C.ties || e.card === C.lode ||
          FUSION_SOURCES.has(e.card) || e.card === C.gandora || e.card === C.blackMagician || e.card === C.draglubion);
        return !this.ownTurn && this.state.phase <= MP1 && this.canSearch() && (summoning ||
          this.foes.some(x => face(x) && level(x) <= 4 && this.removalWindow(x, 'send') >= 88)) ? 319 : BLOCK;
      }
      case C.shifter:
        return this.grave.length === 0 && !this.banishedInstead && !this.access(C.kingsSarcophagus) &&
          !this.access(C.superPoly) && (!this.ownTurn && this.state.phase <= MP1 ||
          this.ownTurn && this.main && this.access(C.sarcophagus)) ? 392 : BLOCK;
      default: return !this.ownTurn && e && this.threat(e) >= 85 ? 275 : BLOCK;
    }
  }

  private calledRevival(c: Card, beforeCalled = false): (PublicTarget & { code: number }) | undefined {
    if (c.code !== C.calledBy) return undefined;
    const chains = this.m.chains;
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
    const pubChains: PublicEffect[] = slice.slice(0, topIdx + 1).map(e => ({ ...e, effect: Math.max(0, e.effect) }));
    return calledRevivalTargetInstance(c, { cards: this.cards, chains: pubChains });
  }

  private staple(c: Card, index: number): number {
    const code = c.code;
    const cardThreat = this.threat();
    const enemy = this.enemyLink;
    switch (code) {
      case C.calledBy: {
        const revival = this.calledRevival(c);
        if (revival) {
          this.m.calledTarget = revival;
          return 326;
        }
        return this.zone(GY, 1).some(x => (enemy?.card === x.code && cardThreat >= 65) ||
          publicGraveRemovalValue(x, this.context) >= 90) ? 322 : BLOCK;
      }
      case C.crossout: return enemy && this.inDeck(enemy.card) && cardThreat >= 65 ? 309 : BLOCK;
      case C.prosperity:
        return this.canSearch() && this.extra.length >= 3 && (!this.access(C.sarcophagus) && !this.held(C.gadget) ||
          !this.hasLethal() && this.state.turn === 1) ? 268 : BLOCK;
      case C.desires:
        return this.canSearch() && this.library.length >= 13 && (this.cabinet || !this.held(C.gadget)) ? 222 : BLOCK;
      case C.talents: return this.canSearch() || this.foes.length ? 261 : BLOCK;
      case C.fissure: return !this.coffin && !this.live(code) && !this.access(C.gaze) ? 147 : BLOCK;
      case C.tcboo: {
        const races = this.foes.filter(face).map(x => x.race).filter(Boolean);
        const ours = this.board.filter(face).map(x => x.race).filter(Boolean);
        return new Set(ours).size === ours.length && (new Set(races).size < races.length || !this.ownTurn &&
          this.foes.length > 0 && cardThreat >= 83) ? 246 : BLOCK;
      }
      case C.magnamhut: case C.druiswurm:
        if (c.location === HAND) return !this.m.summonLock && this.space > 0 &&
          (this.zone(GY, 1).some(x => x.attribute === DARK || x.attribute === LIGHT) ||
          this.ownTurn && this.grave.some(x => (x.attribute === DARK || x.attribute === LIGHT) && !isMagician(x))) ? 224 : BLOCK;
        return code === C.magnamhut ? 234 : this.foes.some(x => this.removal(x, 'send', true) > 0) ? 276 : BLOCK;
      case C.sp:
        return index === 1 ? enemy && this.board.some(x => x.code === C.sp || !isBoss(x)) &&
          this.foes.some(x => this.removal(x, 'banish', true) > 0) ? 289 : BLOCK :
          this.ownTurn && this.state.phase === MP1 && this.hasLethal() ? BLOCK :
          this.opponents.some(x => this.removal(x, 'banish', true) > 0) ||
          this.zone(GY, 1).some(x => publicGraveRemovalValue(x, this.context) >= 65 && x.targetable !== false) ? 280 : BLOCK;
      case C.ip:
        return !this.ownTurn && !this.m.extraLock && !this.m.summonLock && this.board.length >= 2 &&
          this.inExtra(C.sp) && !!this.opponents.length ? 253 : BLOCK;
      case C.zeus:
        return index === 2 || zeusReload(this.p.description) ? 180 : zeusWipe(c, this.chains, zeusGain(this.cards, c) >= 60) ? 335 : BLOCK;
      case C.typhon:
        return this.foes.some(x => this.removal(x, 'return') > 0) ? 267 : BLOCK;
      case C.baronne:
        if (index === 1) return enemy && cardThreat >= 76 ? 340 : BLOCK;
        if (index === 2) return this.grave.some(x => isBoss(x) && level(x) <= 9) ? 211 : BLOCK;
        return this.opponents.some(x => this.removal(x, 'destroy', true) > 0) ? 282 : BLOCK;
      case C.accesscode: case C.phoenix: case C.unicorn: case C.chaosAngel:
        if (code === C.accesscode && index === 0) return 285;
        if ((code === C.phoenix || code === C.unicorn) && !this.hand.length) return BLOCK;
        return this.opponents.some(x => (code !== C.phoenix || x.location === SZ) &&
          this.removal(x, code === C.chaosAngel ? 'banish' : code === C.unicorn ? 'return' : 'destroy', code !== C.accesscode) > 0) ? 277 : BLOCK;
      case C.garura: return this.canSearch() ? 218 : BLOCK;
      case C.mudragon: return enemy && enemy.targets.some(t => t.controller === 0) ? 209 : BLOCK;
      case C.dragostapelia: return this.monsterLink(enemy) && enemy?.location === MZ && cardThreat >= 70 ? 294 : BLOCK;
      case C.dharc: case C.lyna: case C.aussa: case C.hiita:
        return !this.m.summonLock && this.space > 0 || index === 1 && this.canSearch() ? 222 : BLOCK;
      case C.selene: return !this.m.summonLock && this.space > 0 && [...this.grave, ...this.hand].some(x => x.race === SPELLCASTER) ? 215 : BLOCK;
      case C.barricade:
        return this.hand.some(x => this.keep(x) < 90) && this.grave.some(x => typed(x, SPELL) && typed(x, 0xa0000)) ? 170 : BLOCK;
      case C.crozo: {
        const battle = this.m.battle;
        if (!battle) return BLOCK;
        if (battle.attacker.controller === 1) return this.endBattle() ? 214 : BLOCK;
        const attacker = this.board.find(x => slot(x) === slot(battle.attacker));
        const target = this.foes.find(x => battle.defender && slot(x) === slot(battle.defender));
        return attacker && target && !this.safeBattleTarget(attacker, target) &&
          this.battleLoss(attacker, target) >= this.state.lp[0] ? 214 : BLOCK;
      }
      case C.necroquip: return 205;
      case C.underworld: return index !== 2 || enemy?.location === GY ? 266 : BLOCK;
      case C.yubelDefender: return this.opponents.length ? 234 : BLOCK;
      case C.crimsonDragon: return this.board.some(x => x.code !== code && level(x) >= 7 && typed(x, 0x2000)) ? 227 : BLOCK;
      case DARK_MAGICIAN_DRAGON_KNIGHT: return BLOCK;
      default: return BLOCK;
    }
  }

  private interruptions() {
    return this.board.filter(c => !disabled(c) && (isBoss(c) ||
      this.cabinet && [C.silentMagician, C.silentSwordsman].some(code => code === c.code))).length +
      this.backrow.filter(c => c.code === C.imperm || c.code === C.superPoly ||
        c.code === C.timeSilence && this.cabinet && this.coreBoard() || c.code === C.drill && this.drillLive()).length;
  }

  private normalSummon(c: Card) {
    const freeArchfiend = c.code === C.archfiend && this.cabinet;
    const guarded = guardNormalSummon(c.code, level(c), freeArchfiend);
    if (!this.ownTurn || !this.main || guarded !== undefined || HANDTRAPS.has(c.code)) return BLOCK;
    switch (c.code) {
      case C.gadget:
        return this.inDeck(C.sarcophagus) && !this.access(C.sarcophagus) ? 369 : 280;
      case C.beryl:
        return this.inDeck(C.lode) && !this.access(C.lode) ? 301 : this.inDeck(C.drill) && !this.access(C.drill) ? 286 : 213;
      case C.rod: return this.library.some(c => this.darkSearch(c) > 0) ? 292 : BLOCK;
      case C.archfiend: return this.foes.length ? 347 : 174;
      case C.silentMagician: case C.silentSwordsman:
        return this.cabinet ? (!this.live(c.code) ? 240 : 172) : this.held(C.ties) ? 190 : BLOCK;
      case C.marshmallon: return this.cabinet && this.held(C.ties) ? 183 : BLOCK;
      default: return BLOCK;
    }
  }

  private specialSummon(c: Card) {
    const score = this.specialValue(c);
    const payoff = c.code === C.apprentice && !this.access(C.sarcophagus) && !this.cabinet ||
      c.code === C.draglubion && this.numeronLethal(true) ||
      this.opponents.length > 0 && [C.dingirsu, C.garunix, C.zeus, C.typhon, C.accesscode, C.underworld].some(code => code === c.code);
    return this.taxed(score, c.location, payoff);
  }

  private specialValue(c: Card) {
    if (this.m.summonLock) return BLOCK;
    if (c.location === HAND && c.code === C.apprentice) {
      const cost = this.hand.filter(x => slot(x) !== slot(c));
      if (!cost.length || this.space <= 0) return BLOCK;
      if (!this.access(C.sarcophagus) && this.inDeck(C.sarcophagus)) return 354;
      const line = this.access(C.gaze) && this.inExtra(C.dragun) || this.inExtra(C.destruction) ||
        this.access(C.secrets) && this.inExtra(C.dragun);
      return line && cost.some(x => this.keep(x) < 225) ? 303 : this.held(C.ties) && this.cabinet ||
        this.state.turn > 1 && cost.some(x => this.keep(x) < 95) ? 236 : BLOCK;
    }
    if (c.location === GY && HORUS.has(c.code)) return this.coffin && !this.m.revived.has(c.code) && this.space > 0 ? 285 + atk(c) / 100 : BLOCK;
    if (c.location !== EXTRA || this.m.extraLock) return BLOCK;
    const code = c.code;
    const turn = this.state.turn;
    if (guardTurnOneExtraSummon(code, turn) !== undefined || turn === 1 && PASSIVE_EXTRA.has(code)) return BLOCK;
    const spare = this.board.filter(x => face(x) && this.keep(x) <= 120);
    const rankEight = this.rankEightBodies();
    const ranks = rankEight.filter(x => this.keep(x) < 220);
    switch (code) {
      case C.hopeHarbinger: return ranks.length >= 2 && !this.live(code) ? 270 + (this.live(C.silentMagician) ? 0 : 14) : BLOCK;
      case C.photonLord: return ranks.length >= 2 && !this.live(code) ? (this.live(C.silentMagician) ? 292 : 276) : BLOCK;
      case C.dingirsu: return ranks.length >= 2 ? this.opponents.some(x => this.removal(x, 'send') >= 73) ? 321 :
        this.cabinet && !this.live(code) ? 159 : BLOCK : BLOCK;
      case C.zombieVampire: return ranks.length >= 2 && !this.banishedInstead && this.library.length > 8 &&
        (!this.inExtra(C.hopeHarbinger) && !this.inExtra(C.photonLord) || turn > 1 && rankEight.length >= 3) ? 225 : BLOCK;
      case C.draglubion: return ranks.length >= 2 && this.numeronLethal(true) ? 358 : BLOCK;
      case C.garunix: return ranks.length >= 2 && this.wipeWorth(code, false) && this.foes.length >= 2 ? 334 : BLOCK;
      case C.giantTrainer: return ranks.length >= 3 && this.canSearch() && this.library.length > 6 ? 216 : BLOCK;
      case C.zeus: return this.state.phase === MP2 && this.board.some(x => zeusBase(x) &&
        zeusGain(this.cards, x) >= 60) ? 268 : BLOCK;
      case C.typhon: return turn > 1 && this.foes.length && this.board.some(x => face(x) &&
        (spare.includes(x) || spentInterruption(x)) && atk(x) === Math.max(...this.board.filter(face).map(atk))) ? 213 : BLOCK;
      case C.destruction: {
        if (this.live(code) || this.m.specialEffectsLock) return BLOCK;
        const material = this.board.some(x => face(x) && x.race === SPELLCASTER && x.attribute === DARK && level(x) >= 6 &&
          (!isBoss(x) || disabled(x)) && !this.reserveDrillNormal(x));
        if (!material) return BLOCK;
        return this.access(C.gaze) && this.hasMagicianTarget() ? 279 : 300;
      }
      case C.verte: return spare.filter(x => typed(x, EFFECT)).length >= 2 && this.state.lp[0] > 2000 &&
        this.inDeck(C.redEyesFusion) && this.canUseRedEyesFusion() ? 261 : BLOCK;
      case C.sp: return spare.length >= 2 && (this.opponents.length || !this.live(C.ip)) && !this.live(code) ? 173 : BLOCK;
      case C.ip: return turn === 1 && this.inExtra(C.sp) && !this.live(C.sp) && this.ipMaterials() ? 177 : BLOCK;
      case C.chaosAngel: case C.baronne: case C.disPater:
        return spare.length >= 2 && !this.live(code) ? 265 : BLOCK;
      case C.secreteer: case C.crozo: case C.necroquip:
        return spare.length >= 2 && (this.access(C.gaze) || this.inExtra(C.baronne) || this.inExtra(C.disPater)) ? 175 : BLOCK;
      case C.crimsonDragon: return spare.length >= 2 && this.board.some(x => typed(x, 0x2000) && level(x) === 10) &&
        this.inExtra(C.baronne) ? 180 : BLOCK;
      case C.accesscode: {
        const power = accesscodePower([...this.board, ...this.foes], x => this.keep(x) <= 120 || HANDTRAPS.has(x.code));
        return power && (this.opponents.length || !this.m.noDirectAttacks && this.state.phase === 4 &&
          this.state.lp[1] <= power) ? 238 : BLOCK;
      }
      case C.underworld: {
        const group = goddessMaterials([...this.board, ...this.foes]);
        return group?.some(x => x.controller === 1 && (atk(x) >= 3000 || this.removal(x, 'send', false) >= 90)) &&
          group.every(x => x.controller === 1 || this.keep(x) <= 120 || HANDTRAPS.has(x.code)) ? 243 : BLOCK;
      }
      case C.unicorn: case C.phoenix: case C.chaosSoldier:
        return spare.length >= 2 && this.opponents.some(x => code !== C.phoenix || x.location === SZ) &&
          (code !== C.phoenix && code !== C.unicorn || this.hand.length > 0) ? 200 : BLOCK;
      case C.selene: return turn > 1 && spare.length >= 2 && this.inExtra(C.accesscode) && this.opponents.length ? 180 : BLOCK;
      case C.dharc: case C.aussa: case C.lyna: case C.hiita:
        return spare.length >= 2 && this.zone(GY, 1).some(x => x.attribute === c.attribute) ? 155 : BLOCK;
      case C.barricade: return turn > 1 && spare.length >= 2 && this.grave.some(x => x.code === C.sarcophagus) ? 138 : BLOCK;
      case C.golem: return turn > 1 && spare.length >= 2 && this.library.some(x => typed(x, MONSTER) && x.race === 32) ? 146 : BLOCK;
      default: return BLOCK;
    }
  }

  private set(c: Card) {
    if (!this.ownTurn || !this.main || this.backrow.length >= 5 ||
        this.live(C.dragun) && this.hand.length <= 1 || this.backrow.some(x => x.code === c.code && !face(x))) return BLOCK;
    switch (c.code) {
      case C.timeSilence: return this.cabinet && this.coreBoard() ? 115 : BLOCK;
      case C.imperm: return this.board.length || this.backrow.length ? 108 : BLOCK;
      case C.drill: return this.drillLive() ? 122 : BLOCK;
      case C.superPoly: return this.hand.length > 1 ? 113 : BLOCK;
      case C.gaze: case C.secrets: return this.hasMagicianTarget() || this.fusionChoices(c.code).length ? 112 : BLOCK;
      case C.calledBy: case C.crossout: case C.tcboo: return 103;
      default: return BLOCK;
    }
  }

  private isEquipped(c: Card) {
    const ext = c as Card & { equipped?: boolean };
    if (ext.equipped) return true;
    const targetSlot = slot(c);
    if ([...this.m.equipTargets.values()].some(t => slot(t) === targetSlot)) return true;
    return this.cards.some(s => {
      const eq = (s as Card & { equipTarget?: PublicTarget; equippedTo?: PublicTarget }).equipTarget ??
        (s as Card & { equippedTo?: PublicTarget }).equippedTo;
      return s.location === SZ && face(s) && eq !== undefined && slot(eq) === targetSlot;
    });
  }
  private reflects(c: Card) {
    if (!face(c) || disabled(c)) return false;
    if (EQUIPPED_MIKANKO.has(c.code)) return this.isEquipped(c);
    return REFLECTORS.has(c.code);
  }
  private get painActive() {
    return this.opponents.some(c => c.location === SZ && c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
  }
  private attackTargets() {
    if (!this.painActive) return this.foes;
    const required = this.foes.filter(x => face(x) && YUBEL_MONSTERS.has(x.code));
    return required.length ? required : this.foes;
  }
  private safeBattleTarget(attacker: Card, target: Card) {
    if (this.reflects(target) || this.painActive && face(target) && YUBEL_MONSTERS.has(target.code) ||
        !canSafelyAttackTarget(attacker, [target], c => c)) return false;
    if (face(target) && publicBattleAttackValue(attacker, target, { cards: this.cards }) <= 0) return false;
    const power = !face(target) || !target.code ? 1850 : (target.position ?? ATTACK) & 12 ? target.defense ?? 0 : atk(target);
    return atk(attacker) > power;
  }
  private safeBattle(c: Card) {
    const targets = this.attackTargets();
    return atk(c) > 0 && (!this.m.noDirectAttacks && (!targets.length || c.direct && targets === this.foes) ||
      targets.some(x => this.safeBattleTarget(c, x)));
  }
  private battleDamage(c: Card, target?: Card) {
    const damage = !target ? atk(c) : (target.position ?? ATTACK) & ATTACK ? Math.max(0, atk(c) - atk(target)) : 0;
    return damage * (this.m.damageHalved ? 0.5 : 1);
  }
  private projectedDamage(group: readonly Card[], foes = this.foes): number {
    const memo = new Map<number, number>();
    const hits = group.map(c => foes.map(x => face(x) && x.code && this.safeBattleTarget(c, x) &&
      x.code !== C.marshmallon ? this.battleDamage(c, x) : -1));
    const visit = (attackMask: number, defended: number): number => {
      if (!attackMask) return 0;
      const key = (attackMask << foes.length) | defended;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (const [i, attacker] of group.entries()) {
        const bit = 1 << i;
        if (!(attackMask & bit)) continue;
        const forced = this.painActive && foes.some((x, j) => defended & (1 << j) && face(x) && YUBEL_MONSTERS.has(x.code));
        if (!this.m.noDirectAttacks && (!defended || attacker.direct && !forced))
          best = Math.max(best, this.battleDamage(attacker) + visit(attackMask ^ bit, defended));
        for (const [j, damage] of hits[i].entries()) {
          const target = 1 << j;
          if (damage >= 0 && (defended & target) && (!forced || YUBEL_MONSTERS.has(foes[j].code))) best = Math.max(best, damage + visit(attackMask ^ bit, defended ^ target));
        }
      }
      memo.set(key, best);
      return best;
    };
    return visit((1 << group.length) - 1, (1 << foes.length) - 1);
  }

  private get attackers() {
    return this.board.filter(c => ((c.position ?? ATTACK) & ATTACK) && !this.m.attacked.has(slot(c)) &&
      (!this.m.onlyNumeronAttack || c.code === C.numeron));
  }
  private hasLethal() { return this.ownTurn && this.state.turn > 1 && this.projectedDamage(this.attackers) >= this.state.lp[1]; }
  private attackScore(attacker: Card, target: Card) {
    if (!this.safeBattleTarget(attacker, target)) return BLOCK;
    if (this.battleDamage(attacker, target) >= this.state.lp[1]) return 2000;
    const rest = this.attackers.filter(c => slot(c) !== slot(attacker));
    const blockers = this.foes.filter(c => slot(c) !== slot(target));
    const lethal = face(target) && target.code !== C.marshmallon &&
      this.battleDamage(attacker, target) + this.projectedDamage(rest, blockers) >= this.state.lp[1];
    return (lethal ? 1000 : 0) + publicBattleAttackValue(attacker, target, this.context);
  }
  private battleLoss(c: Card, target: Card) {
    const defending = !!((target.position ?? ATTACK) & 12);
    if (this.painActive && face(target) && YUBEL_MONSTERS.has(target.code)) {
      const power = defending ? target.defense ?? 0 : atk(target);
      const battleDamage = defending ? Math.max(0, power - atk(c)) : Math.abs(atk(c) - power);
      const burn = !disabled(target) && (target.code === C.yubelDefender || !defending && YUBEL_BATTLE_BURN.has(target.code));
      const battleLoss = !defending && power >= atk(c) ? this.keep(c) : 0;
      const loss = battleDamage + (burn ? atk(c) : 0);
      return loss + (loss >= this.state.lp[0] ? 100000 : 0) + battleLoss +
        (burn && target.code === C.yubelDefender ? this.keep(c) : 0);
    }
    if (this.reflects(target)) return atk(c) + (atk(c) >= this.state.lp[0] ? 100000 : 0) +
      (target.code === C.yubelDefender ? this.keep(c) : 0);
    const power = !face(target) ? 1850 : defending ? target.defense ?? 0 : atk(target);
    return Math.max(0, power - atk(c)) + (power >= atk(c) ? this.keep(c) : 0);
  }
  private endBattle(redirect?: Card) {
    const battle = this.m.battle;
    if (!battle || battle.attacker.controller !== 1) return false;
    const attacker = this.foes.find(c => slot(c) === slot(battle.attacker));
    const defender = this.board.find(c => battle.defender && slot(c) === slot(battle.defender));
    if (!attacker) return false;
    if (redirect && !this.safeBattleTarget(redirect, attacker)) return false;
    return !defender || (defender.position ?? ATTACK) & ATTACK ?
      atk(attacker) > (defender ? atk(defender) : 0) : atk(attacker) > (defender.defense ?? 0);
  }

  private command() {
    const forced = this.choices.filter(x => x.card?.forced);
    if (this.p.forced && !forced.length && this.choices.some(x => x.label === L.pass)) this.fail('forced chain offers a pass');
    const order = rank(forced.length ? forced : this.choices, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.battle:
          if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return BLOCK;
          return this.hasLethal() ? 700 : this.attackers.some(x => this.safeBattle(x)) ? 145 : BLOCK;
        case L.chain: case L.activate: return this.activate(c ?? this.fail('activation has no card'), o.descriptionId ?? c?.description ?? 0);
        case L.normal: return this.taxed(this.normalSummon(c ?? this.fail('normal summon has no card')), HAND, false, true);
        case L.special: return this.specialSummon(c ?? this.fail('special summon has no card'));
        case L.repos: return c && this.ownTurn && this.state.turn > 1 && this.main && !((c.position ?? ATTACK) & ATTACK) &&
          this.safeBattle(c) ? 190 : BLOCK;
        case L.setSpell: return this.set(c ?? this.fail('spell set has no card'));
        case L.setMonster: return c?.code === C.marshmallon && !this.board.length && !this.held(C.ties) ? 58 : BLOCK;
        case L.attack:
          if (!c) this.fail('attack has no card');
          if (!this.safeBattle(c)) return BLOCK;
          if (!this.m.noDirectAttacks && (!this.foes.length || c.direct && this.attackTargets() === this.foes))
            return this.battleDamage(c) >= this.state.lp[1] ? 3000 : 160 + atk(c) / 100;
          return 160 + Math.max(...this.attackTargets().map(x => this.attackScore(c, x))) - atk(c) / 100;
        default: this.fail(`unrecognized native command ${o.label}`);
      }
    });
    let best: Choice | undefined = order[0]?.item;
    let required: string | undefined;
    if ((order[0]?.score ?? BLOCK) < 0 && !forced.length && !this.p.forced &&
        !(this.p.opcode === 16 && !this.choices.some(x => x.label === L.pass))) {
      best = undefined;
      if (this.p.opcode === 11 && this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 &&
          !this.choices.some(o => o.label === L.end)) {
        best = this.choices.find(o => o.label === L.battle);
        required = 'Required battle phase · no legal end-turn option';
      } else if (this.p.opcode === 10 && this.ownTurn && this.battlePhase) {
        best = publicRequiredAttack(this.choices, o => {
          const c = this.detail(o.card!);
          return -Math.min(...this.attackTargets().map(x => this.battleLoss(c, x)));
        });
        if (best) required = `Required attack with ${best.card!.code} · minimize loss`;
      }
      if (!best) this.fail('no scored command or legal pass');
    }
    if (!best) this.fail('no native command choices');
    const c = best.card ? this.detail(best.card) : undefined;
    if (c && (best.label === L.activate || best.label === L.chain)) {
      this.m.intent = { kind: 'activate', card: c, desc: best.descriptionId ?? c.description ?? 0 };
    } else if (c && (best.label === L.normal || best.label === L.special || best.label === L.setMonster)) {
      this.m.intent = { kind: 'summon', card: c, desc: 0 };
      this.m.attacker = undefined;
    } else if (c && best.label === L.attack) {
      this.m.attacker = c;
      this.m.intent = { kind: 'attack', card: c, desc: 0 };
    } else if (best.label !== L.pass) {
      this.m.intent = undefined;
      this.m.attacker = undefined;
    }
    const reason = required ?? (best.label === L.battle && this.hasLethal() ? 'Battle phase · projected lethal' :
      c ? `${best.label} ${name(c.code)}` : best.label);
    return this.emit({ value: best.value }, reason, c?.code);
  }

  private source(): Source {
    const current = this.m.chains.find(c => c.index === this.m.solving);
    const pending = this.m.intent;
    const desc = this.p.description ?? this.p.card?.description;
    const explicit = resolvePromptCardCode(this.p) || (desc !== undefined && desc >= 0x10000 ? desc >>> 4 : 0);
    if (explicit) {
      const match = [current, this.chains.at(-1)].find(c => c?.card === explicit);
      return { code: explicit, description: desc ?? match?.description ??
        (pending?.card.code === explicit ? pending.desc : 0), hostile: match?.owner === 1 };
    }
    if (current) return { code: current.card, description: current.description ?? 0, hostile: current.owner === 1 };
    if (pending && pending.kind !== 'attack') return { code: pending.card.code, description: pending.desc };
    const chain = this.chains.at(-1);
    if (chain) return { code: chain.card, description: chain.description ?? 0, hostile: chain.owner === 1 };
    return { code: this.m.hintSource, description: desc ?? 0 };
  }

  private ipMaterials() {
    const free = this.board.filter(x => face(x) && this.keep(x) <= 120);
    if (free.length < 3) return;
    return planLinkMaterials(free.filter(c => !typed(c, LINK)), {
      rating: 2, min: 2,
      group: materials => hasLinkSummonZone(this.cards, materials) &&
        free.some(x => !materials.includes(x) && typed(x, EFFECT)),
    }, c => -this.keep(c));
  }

  private keep(c: Card) {
    if (c.location === MZ && isBoss(c) && !disabled(c)) return 285;
    if (c.code === C.sarcophagus) return this.cabinet && c.location === HAND ? 36 : 275;
    if (c.code === C.kingsSarcophagus) return this.coffin && c.location === HAND ? 35 : 243;
    if (c.code === C.lode) return this.live(c.code) && c.location === HAND ? 38 : 232;
    if (c.code === C.silentMagician || c.code === C.silentSwordsman)
      return c.location === MZ && this.cabinet && !disabled(c) ? 250 : this.cabinet && !this.live(c.code) ? 174 : 110;
    if (c.location === HAND && this.hand.filter(x => x.code === c.code).length > 1) return 40;
    if (c.code === C.gadget) return !this.access(C.sarcophagus) ? 241 : c.location === MZ ? 65 : 130;
    if (c.code === C.apprentice || c.code === C.futureSilence) return !this.access(C.sarcophagus) ? 226 : 112;
    if (c.code === C.gandora) return this.cabinet && this.wipeWorth(c.code) ? 230 : 58;
    if (c.code === C.blackMagician || c.code === C.destruction || isNormal(c))
      return this.access(C.gaze) || this.access(C.secrets) ? c.location === GY ? 183 : 155 : 83;
    if (c.code === C.beryl || c.code === C.rod) return c.location === HAND ? 165 : 62;
    if (c.code === C.ties) return this.cabinet && this.coreBoard() ? 157 : 95;
    if (c.code === C.drill || c.code === C.timeSilence) return 192;
    if (c.code === C.tcboo) return 167;
    if (HANDTRAPS.has(c.code) || QUICK.has(c.code)) return c.code === C.gaze && this.hasMagicianTarget() ? 210 : 147;
    if (HORUS.has(c.code)) return c.location === HAND && this.coffin && !this.reachableHorus(c.code) ? 20 : 100;
    return 58 + atk(c) / 75;
  }

  private coreSearch(c: Card, source: number) {
    const code = c.code;
    const duplicate = this.access(code) || this.live(code);
    if (code === C.sarcophagus) return this.access(code) ? 90 : 400;
    if (source === C.futureSilence && !this.access(C.sarcophagus)) {
      if (code === C.gadget && !this.held(code) && this.inDeck(C.sarcophagus))
        return this.m.normalSummoned ? 201 : 375;
      if (code === C.apprentice && !this.held(code) && this.inDeck(C.sarcophagus))
        return this.hand.some(x => x.code !== C.futureSilence) || this.hand.length > 1 ? 361 : 265;
    }
    if (code === C.gandora) return this.ownTurn && this.state.turn > 1 && !duplicate && this.wipeWorth(code) ? 388 : 62;
    if (code === C.archfiend) return this.ownTurn && this.foes.some(x => this.removal(x, 'send', true) >= 70) && !duplicate ? 335 : 96;
    if (code === C.ties) {
      const targets = new Set([...this.library, ...this.hand].filter(x => CORE_LOW.has(x.code) && !this.live(x.code)).map(x => x.code));
      return duplicate ? 65 : targets.size >= 2 && this.coreBoard() && this.space >= 2 ? 367 : targets.size ? 208 : 44;
    }
    if (code === C.silentMagician) return duplicate ? 105 : this.live(C.hopeHarbinger) ? 282 : 345;
    if (code === C.silentSwordsman) return duplicate ? 104 : this.live(C.silentMagician) ? 339 : 323;
    if (code === C.blackMagician) return duplicate ? 75 : this.access(C.gaze) || this.access(C.secrets) ||
      this.inExtra(C.destruction) ? 359 : 281;
    if (code === C.apprentice) return duplicate ? 78 : this.access(C.gaze) || this.inExtra(C.destruction) ? 333 : 249;
    if (code === C.timeSilence) return duplicate ? 90 : this.coreBoard() && this.board.some(c => face(c) && level(c)) ? 317 : 224;
    if (code === C.gadget) return duplicate ? 45 : this.access(C.sarcophagus) ? 192 : 295;
    if (code === C.marshmallon) return duplicate ? 65 : this.state.lp[0] <= 3000 ? 278 : 175;
    if (code === C.futureSilence) return duplicate ? 55 : 182;
    return 0;
  }

  private darkSearch(c: Card) {
    if (c.code === C.gaze && !this.access(c.code) && this.inExtra(C.dragun)) return 365;
    if (c.code === C.secrets && !this.access(c.code) && this.inExtra(C.dragun)) return 335;
    if (c.code === C.servant && !this.access(c.code)) return 285;
    if (c.code === C.souls && !this.held(c.code)) return 278;
    if (c.code === C.blackMagician && !this.held(c.code) && this.cabinet) return 258;
    if (c.code === C.apprentice && !this.held(c.code)) return this.access(C.sarcophagus) ? 230 : 280;
    if (c.code === C.darkMagician) return this.held(c.code) ? 74 : 179;
    if (c.code === C.redEyesFusion) return this.canUseRedEyesFusion() ? 245 : 68;
    if (c.code === C.rod) return this.held(c.code) ? 70 : 142;
    return 0;
  }

  private primiteSearch(c: Card) {
    if (c.code === C.lode) return this.access(c.code) ? 74 : 325;
    if (c.code === C.drill) return this.access(c.code) ? 102 : 294 +
      (this.drillLive() || this.live(C.lode) && this.availableNormals().length ? 25 : 0);
    if (c.code === C.beryl) return this.held(c.code) ? 68 : !this.drillLive() ? 309 : 250;
    if (c.code === C.roar) return this.availableNormals(true).length && !this.board.length ? 220 : 96;
    return 0;
  }

  private search(c: Card, source: number) {
    if (source === C.kingsSarcophagus || source === C.imsety) return c.code === C.kingsSarcophagus ? 400 :
      HORUS.has(c.code) && !this.reachableHorus(c.code) ? 290 + atk(c) / 100 - (this.held(c.code) ? 40 : 0) : 0;
    if (source === C.lode || source === C.beryl) return this.primiteSearch(c);
    if (source === C.rod || source === C.destruction || source === C.blackMagician || source === C.servant)
      return this.darkSearch(c);
    if (source === C.sarcophagus || source === C.gadget || source === C.apprentice || source === C.futureSilence)
      return this.coreSearch(c, source);
    if (c.code === C.imsety && !this.coffin && !this.held(c.code)) return 320;
    if (c.code === C.lode || c.code === C.drill || c.code === C.beryl) return this.primiteSearch(c);
    const core = this.coreSearch(c, source), dark = this.darkSearch(c);
    return Math.max(core, dark, HANDTRAPS.has(c.code) && !this.held(c.code) ? 190 : this.keep(c));
  }

  private revive(c: Card, source: number) {
    if (source === C.ties || source === C.gandora) {
      if (c.code === C.archfiend && this.foes.some(x => this.removal(x, 'send', true) > 0)) return 390;
      if (c.code === C.blackMagician && this.access(C.gaze) && this.inExtra(C.dragun)) return 356;
      if (c.code === C.silentMagician && !this.live(c.code)) return this.ownTurn && this.state.turn > 1 &&
        this.state.lp[1] <= 2500 && source === C.gandora && !this.foes.length ? 300 : 350;
      if (c.code === C.silentSwordsman && !this.live(c.code)) return 341;
      if (c.code === C.gadget && !this.used(C.gadget, 0, MZ) && this.canSearch() && this.library.some(x =>
        this.coreSearch(x, C.gadget) >= 275 && typed(x, SPELL))) return 325;
      if (c.code === C.apprentice && this.canSearch() && this.inDeck(C.sarcophagus) && !this.access(C.sarcophagus)) return 360;
      return 166 + atk(c) / 22 - (this.live(c.code) ? 40 : 0);
    }
    if (source === C.draglubion) return c.code === C.numeron && this.numeronLethal(false) ? 400 :
      c.code === C.hopeHarbinger ? 345 : 290;
    if (source === C.lode || source === C.roar) return this.normalName(c.code) + (c.location === GY ? 16 : c.location === DECK ? 12 : 0);
    return (c.controller === 1 ? 18 : 0) + (isBoss(c) ? 160 : 96) + atk(c) / 28 +
      (isMagician(c) && this.access(C.gaze) ? 150 : 0) + (this.live(c.code) ? -55 : 0);
  }

  private fusionValue(c: Card, source: number) {
    if (source === C.superPoly) {
      const pool = this.superPolyPool();
      if (c.code === C.yubelDefender)
        return Math.max(BLOCK, ...this.guardianGroups(pool, [], 2, pool.length).map(group => this.guardianValue(group)));
      const value = (x: Card) => this.superPolyMaterial(x);
      const pairs = pool.flatMap((a, i) => pool.slice(i + 1).filter(b => (a.controller === 1 || b.controller === 1) &&
        this.fusionPair(c.code, a, b, source)).map(b => value(a) + value(b)));
      return Math.max(BLOCK, ...pairs) + (c.code === C.dragun ? 145 : c.code === C.garura ? 45 :
        c.code === C.dragostapelia ? 70 : c.code === C.secreteer ? 55 : 0);
    }
    switch (c.code) {
      case C.dragun: return this.live(c.code) ? 216 : 395;
      case C.destruction: return this.access(C.gaze) && this.inExtra(C.dragun) ? 365 : 314;
      case C.unitedTimaeus: return this.opponents.some(x => x.location === SZ) ? 338 : 295;
      case DARK_MAGICIAN_DRAGON_KNIGHT: return this.cabinet || this.coffin || this.live(C.lode) ? 332 : 225;
      case C.masterOfChaos: return this.foes.length >= 2 ? 350 : this.grave.length ? 276 : 185;
      case C.secreteer: return this.foes.some(x => [DRAGON, SPELLCASTER].includes(x.race ?? 0)) ? 303 : 218;
      case C.dragostapelia: return 288;
      case C.garura: return 215;
      case C.mudragon: return 205;
      default: return 95 + atk(c) / 40;
    }
  }

  private cost(c: Card, source: number) {
    if (HORUS.has(c.code) && (source === C.imsety || source === C.kingsSarcophagus || this.coffin) &&
        c.location === HAND && !this.reachableHorus(c.code)) return 390 + atk(c) / 100;
    if (source === C.apprentice && isNormal(c) && this.access(C.gaze)) return c.code === C.darkMagician ? 380 : 230;
    if (source === C.souls && c.location === DECK) return isMagician(c) ? 385 : isGirl(c) ? 340 :
      c.code === C.blackMagician ? 376 : c.code === C.apprentice ? 341 : 140;
    const guard = guardBossCostScore(c, source, isBoss);
    if (guard !== undefined) return guard;
    return 180 - this.keep(c) + (c.location === OVERLAY && HORUS.has(c.code) ? 110 : 0);
  }

  private material(c: Card, source: number, selected: readonly Card[]) {
    if (source === C.zeus) return zeusMaterial(c);
    if (source === C.ip && this.m.intent?.kind === 'summon' &&
        !this.ipMaterials()?.some(x => slot(x) === slot(c))) return BLOCK;
    const result = this.m.fusionTarget || source;
    const guard = guardBossCostScore(c, source, isBoss);
    if (c.controller === 1) return 285 + this.removal(c, 'send');
    let value = guard ?? this.cost(c, source);
    if (HORUS.has(c.code) && c.location === MZ)
      value += c.code === C.imsety ? 85 : 130;
    if (c.location === DECK && (source === C.redEyesFusion || source === C.verte)) value += 245;
    if (c.location === MZ && this.reserveDrillNormal(c)) value -= 200;
    if (source === C.destruction && isMagician(c)) value += 30;
    if (FUSION_SOURCES.has(source) && result && source !== C.gaze) {
      if (!selected.length && result === C.dragun && c.code === C.redEyes) value += 185;
      if (!selected.length && result === C.dragun && isMagician(c)) value += 120;
      if (selected.length && this.fusionPair(result, selected[0], c, source)) value += 165;
    }
    return value;
  }

  private reserveDrillNormal(c: Card) {
    return isNormal(c) && this.access(C.drill) && !this.hand.some(x => x.code !== C.drill &&
      (PRIMITE.has(x.code) || isNormal(x))) && !this.board.some(x => slot(x) !== slot(c) && face(x) && isNormal(x));
  }

  private selectValue(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]) {
    const code = source.code;
    if (material) return this.material(c, code, selected);
    if (source.hostile) {
      if (c.controller === 1 && (field(c) || c.location === GY))
        return field(c) ? this.removal(c, 'banish') : publicGraveRemovalValue(c, this.context);
      const gift = hint === H.summon || hint === H.add;
      return gift ? this.search(c, 0) : this.cost(c, code);
    }
    if (c.location === EXTRA && (FUSION_SOURCES.has(code) || code === C.ip)) {
      if (code === C.verte && typed(c, SPELL)) return c.code === C.redEyesFusion ? 400 : 70;
      return code === C.ip ? c.code === C.sp ? 375 : 125 : this.fusionValue(c, code);
    }
    if (code === C.ties) return selected.some(x => x.code === c.code) ? BLOCK : this.revive(c, code) + (c.location === DECK ? 20 : 0);
    if (code === C.kingsSarcophagus && c.location === DECK) return this.search(c, code);
    if (code === C.prosperity && c.location === EXTRA) {
      if (c.code === C.dragun || c.code === C.photonLord || c.code === C.hopeHarbinger) return 10;
      if (c.code === C.numeron || c.code === C.draglubion) return this.state.turn === 1 ? 95 : 34;
      if (c.code === C.garura || c.code === C.mudragon) return this.access(C.superPoly) ? 22 : 68;
      if (c.code === C.destruction || c.code === C.sp || c.code === C.dingirsu) return 44;
      return PASSIVE_EXTRA.has(c.code) ? 225 : 113;
    }
    if (code === C.gaze && (c.location === GY || c.location === MZ)) return !this.gazeTarget(c) ? BLOCK :
      c.location === GY ? 400 : 280 - this.keep(c) + (isMagician(c) && this.inExtra(C.dragun) ? 95 : 0);
    if (code === C.disPater && c.location === BANISHED) {
      const index = effect(code, source.description);
      if (index === 0) return c.controller === 1 ? 240 + this.keep(c) / 4 : BLOCK;
      if (index === 1) return c.controller === 0 ? 240 + this.keep(c) / 4 : BLOCK;
      return source.description === 0 && this.disPaterRevival(c) ? this.revive(c, code) : BLOCK;
    }
    if (code === C.timeSilence && c.controller === 0 && c.location === MZ)
      return c.code === C.silentMagician || c.code === C.silentSwordsman ? 320 - atk(c) / 55 :
        level(c) + 3 === 8 && this.inExtra(C.hopeHarbinger) ? 260 : 170 - this.keep(c) / 3;
    if (code === C.drill && hint === H.reveal) return isNormal(c) ? 285 : 210;
    if (code === C.chaosSoldier && hint === H.banish && field(c))
      return c.controller === 1 ? this.removal(c, 'banish') : -this.keep(c);
    if (code === C.sp && c.controller === 0)
      return effect(code, source.description) === 1 ? guardBossCostScore(c, code, isBoss) ?? this.cost(c, code) : BLOCK;
    if (code === C.hapi && (hint === H.recycle || c.location === BANISHED)) return c.controller === 0 ?
      183 + (HORUS.has(c.code) || c.code === C.sarcophagus ? 100 : this.keep(c) / 3) : publicGraveRemovalValue(c, this.context);
    if (code === C.beryl && c.location === DECK && isNormal(c)) return c.code === C.darkMagician ? 370 : 280;
    if (code === C.numeron && c.location === GY && typed(c, SPELL | TRAP)) return this.search(c, code);
    if (hint === H.detach || c.location & OVERLAY || hint === H.release || hint === H.discard) return this.cost(c, code);
    if (hint === H.summon || code === C.zombieVampire && c.location === GY ||
        code === C.gandora && c.location === DECK) return this.revive(c, code);
    if (c.controller === 1 && field(c)) {
      if (code === C.imperm || code === C.veiler)
        return Math.max(publicNegationTargetValue(c, this.context), this.removalWindow(c, 'banish'));
      const mode = hint === H.destroy || code === C.dragun || code === C.phoenix ? 'destroy' :
        hint === H.bounce || code === C.unicorn || code === C.typhon ? 'return' :
        hint === H.send || code === C.dingirsu || code === C.imsety || code === C.sarcophagus ? 'send' : 'banish';
      const targeted = ![C.dingirsu, C.imsety, C.dragun, C.typhon, C.accesscode].some(x => x === code);
      const value = this.removal(c, mode, targeted);
      return value > 0 ? value + (targeted && this.enemyLink?.card === c.code ? this.removalWindow(c, mode) : 0) +
        (code === C.archfiend || hint === H.control ? atk(c) / 25 : 0) : value;
    }
    if (c.controller === 1 && c.location === GY) {
      if (code === C.calledBy) {
        const revival = this.calledRevival({ code: C.calledBy, controller: 0, location: SZ, sequence: 0 }, true) ??
          this.m.calledTarget;
        if (revival && slot(c) === slot(revival) && c.code === revival.code)
          return 500 + publicGraveRemovalValue(c, this.context);
        const ownIdx = this.m.chains.findLastIndex(e => e.owner === 0 && e.card === C.calledBy && !e.disabled);
        const prior = (ownIdx >= 0 ? this.m.chains.slice(0, ownIdx) : this.m.chains)
          .findLast(e => e.owner === 1 && !e.disabled && !e.resolved);
        if (prior?.location === GY && prior.sequence === c.sequence && prior.card === c.code)
          return 350 + publicGraveRemovalValue(c, this.context);
        const named = revival?.code ?? prior?.card ?? this.enemyLink?.card;
        return publicGraveRemovalValue(c, this.context) + (c.code === named ? 170 : 0);
      }
      return publicGraveRemovalValue(c, this.context);
    }
    if (c.controller === 1 && c.location === HAND) return this.keep(c);
    if (c.location === DECK || c.location === EXTRA || hint === H.add || hint === H.set) {
      if (code === C.verte && c.code === C.redEyesFusion) return 400;
      if (code === C.souls) return this.cost(c, code);
      if (code === C.redEyesFusion) return 210 + (c.code === C.darkMagician || c.code === C.redEyes ? 140 : 0);
      if (code === C.crossout) return c.code === this.enemyLink?.card ? 400 : 100;
      return this.search(c, code);
    }
    if (c.location === GY && (hint === H.recycle || hint === H.bounce)) return this.search(c, code);
    if (c.location === GY && (code === C.roar || code === C.photonLord)) return this.revive(c, code);
    if (code === C.accesscode && c.location === GY && typed(c, LINK)) return 215 - this.keep(c) / 2;
    return this.cost(c, code);
  }

  private selection() {
    const p = this.p;
    if (!p.cards) this.fail('selection has no native card list');
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    let source = this.source();
    let hint = id(p.hint) ? p.hint : this.m.hint;
    const min = p.min ?? 1, max = p.max ?? min;
    if (!id(min, 0, 63) || !id(max, p.opcode === 20 ? 1 : min, 255) || max > 0 && selected.length > max)
      this.fail('invalid native selection bounds');
    if (source.code === C.draglubion && (hint === H.summon || hint === H.xyz)) {
      const attaching = hint === H.xyz;
      const targets = this.draglubionTargets();
      const best = rank(pool, c => {
        if (!this.draglubionCandidate(c)) return BLOCK;
        if (attaching) return c.code !== this.m.draglubionTarget ? 260 : BLOCK;
        return targets.some(x => x.code === c.code && x.location === c.location) ? this.revive(c, source.code) : BLOCK;
      })[0];
      if (p.opcode !== 15 || min !== 1 || max !== 1 || !best || best.score <= BLOCK ||
          attaching && !this.m.draglubionTarget) this.fail('invalid Draglubion summon or overlay selection');
      if (!attaching) this.m.draglubionTarget = best.item.code;
      return this.emit({ indices: [best.index] }, attaching ? 'Attach the other Dragon Number' : 'Summon a Dragon Number', best.item.code);
    }
    const previous = this.m.materialSelection;
    this.m.materialSelection = undefined;
    const continuing = p.opcode === 26 && previous !== undefined && (!source.code || source.code === previous.source.code) &&
      (!hint || hint === previous.hint) && min === previous.min && max === previous.max &&
      selected.length === previous.selected.length && selected.every(c => previous.selected.some(prior =>
        c.code === prior.code && slot(c) === slot(prior)));
    if (continuing) {
      if (!source.code) source = previous.source;
      if (!hint) hint = previous.hint;
    }
    const attacker = this.m.attacker;
    if (p.opcode === 15 && attacker && !resolvePromptCardCode(p) && (hint === H.attack || !hint && !source.code) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.m.chains.length, min, max, pool)) {
      const current = this.board.find(c => slot(c) === slot(attacker) && c.code === attacker.code);
      if (!current) this.fail('battle target has no live attacker');
      const best = rank(pool, c => this.attackScore(current, c))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${current.code}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel unsafe attack', current.code);
      const least = rank(pool, c => -this.battleLoss(current, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
    }
    const explicitEffect = NON_MATERIAL.has(source.code) &&
      !(source.code === C.verte || source.code === C.redEyesFusion) ||
      source.code === C.ip && pool.every(c => c.location === EXTRA);
    const fusionResults = pool.length > 0 && pool.every(c => c.location === EXTRA);
    const material = continuing || p.opcode === 20 || !fusionResults && !explicitEffect &&
      (MATERIAL_HINTS.has(hint) || isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES) &&
        (FUSION_SOURCES.has(source.code) || this.m.intent?.kind === 'summon' || hint === H.link));
    const knownHint = id(hint, 500, 534) || id(hint, 549, 556) || id(hint, 560, 575);
    if (!source.code && !material && !knownHint) this.fail(`selection has no recognized source or hint ${hint}`);
    if (!material && source.code === C.sp && !source.hostile && effect(C.sp, source.description) !== 1 &&
        expandFieldFirstSelection(p, hint) && !pool.some(c => c.controller === 1 && this.removal(c, 'banish', true) > 0))
      return this.emit({ cancel: true }, 'Open full S:P target list', C.sp);
    if (source.code === C.superPoly && this.m.fusionTarget === C.yubelDefender && !fusionResults &&
        (material || p.opcode === 26 && pool.every(c => c.location === MZ))) {
      const remaining = p.opcode === 26 ? this.superPolyPool().filter(c =>
        !selected.some(x => slot(x) === slot(c))) : pool;
      const limit = max === 0 ? remaining.length + selected.length : max;
      const groups = this.guardianGroups(remaining, selected, Math.max(2, min), limit)
        .filter(group => p.opcode !== 26 || group.length === selected.length ||
          group.some(c => pool.some(x => slot(c) === slot(x))));
      const best = rank(groups, group => this.guardianValue(group))[0]?.item;
      if (p.opcode === 26 && p.finishable && (!best || this.guardianValue(selected) >= this.guardianValue(best)))
        return this.emit({ cancel: true }, 'Finish Guardian Fusion materials', C.yubelDefender);
      if (!best) this.fail('no compatible Guardian Fusion material group');
      const picks = pool.flatMap((c, index) => best.some(x => slot(x) === slot(c)) &&
        !selected.some(x => slot(x) === slot(c)) ? [index] : []);
      if (!picks.length) this.fail('no offered continuation for Guardian Fusion');
      return this.emit({ indices: p.opcode === 26 ? picks.slice(0, 1) : picks }, 'Select Guardian Fusion materials', C.yubelDefender);
    }
    const order = rank(pool, c => this.selectValue(c, source, hint, material, selected)).filter(x =>
      !selected.some(c => c.code === x.item.code && slot(c) === slot(x.item)));
    const description = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} · hint ${hint || 'none'}`;
    const group = (picks: typeof order) => {
      if (fusionResults && FUSION_SOURCES.has(source.code) && picks[0]) this.m.fusionTarget = picks[0].item.code;
      return this.emit({ indices: picks.map(x => x.index) }, `${description} · ${picks.map(x => name(x.item.code)).join(', ') || 'zero'}`,
        picks[0]?.item.code ?? source.code);
    };
    if (p.opcode === 26) {
      const anotherTie = source.code === C.ties && selected.length < max && selected.length < 2 && order.some(x => x.score > BLOCK);
      if (p.finishable && !anotherTie && selected.length >= min)
        return this.emit({ cancel: true }, `Finish ${description} · ${selected.length} selected`, source.code);
      const best = order.find(x => x.score > BLOCK);
      if (best && (max === 0 || selected.length < max)) {
        if (material) this.m.materialSelection = { source, hint, min, max, selected: [...selected, best.item] };
        return group([best]);
      }
      if (p.cancelable && selected.length === 0 && order.length > 0)
        return this.emit({ cancel: true }, `Decline optional ${description}`, source.code);
      this.fail(`no legal candidate for ${description}`);
    }
    if (p.opcode === 20) {
      const groups = new Map<number, typeof order>([[0, []]]);
      for (const x of order) {
        const weight = x.item.tribute ?? 1;
        if (!id(weight, 1, 255)) this.fail('invalid tribute weight');
        for (const [total, pick] of [...groups]) {
          if (pick.length >= max) continue;
          const next = [...pick, x], key = Math.min(min, total + weight), old = groups.get(key);
          if (!old || old.length > next.length || old.length === next.length &&
              old.reduce((s, y) => s + y.score, 0) < next.reduce((s, y) => s + y.score, 0)) groups.set(key, next);
        }
      }
      const best = groups.get(min);
      if (!best) this.fail('no legal tribute combination');
      return group(best);
    }
    let picks = order.slice(0, min);
    if (source.code === C.ties)
      picks = order.filter((x, i) => order.findIndex(y => y.item.code === x.item.code) === i).slice(0, Math.min(2, max));
    if (source.code === C.sp && effect(C.sp, source.description) === 1 && min === 2) {
      const own = order.find(x => x.item.controller === 0), other = order.find(x => x.item.controller === 1);
      if (own && other) picks = [own, other];
    }
    if (picks.length < min) this.fail(`insufficient candidates for ${description}`);
    if (p.cancelable && min > 0 && picks.every(x => x.score <= BLOCK))
      return this.emit({ cancel: true }, `Decline optional ${description}`, source.code);
    return group(picks);
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.typhon * 16)
      return this.emit({ value: Number(this.m.intent?.kind === 'summon' && this.m.intent.card.code === C.typhon) },
        'Confirm chosen TY-PHON overlay', C.typhon);
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', C.zeus);
    const p = this.p;
    const source = this.source(), code = source.code;
    const index = effect(code, source.description);
    let yes: boolean;
    if (p.opcode === 30 || p.description === 30) {
      const attacker = this.m.attacker ?? this.board.find(c => this.m.battle && slot(c) === slot(this.m.battle.attacker));
      if (!attacker) this.fail('battle replay has no known attacker');
      yes = this.safeBattle(this.detail(attacker));
    } else if (p.description === 31) {
      const attacker = this.m.attacker ?? this.board.find(c => this.m.battle && slot(c) === slot(this.m.battle.attacker)) ??
        (this.m.intent?.kind === 'attack' ? this.m.intent.card : undefined);
      const live = attacker ? this.detail(attacker) : undefined;
      if (!live || this.m.noDirectAttacks || atk(live) <= 0 || this.m.onlyNumeronAttack && live.code !== C.numeron) {
        yes = false;
      } else {
        const directDmg = this.battleDamage(live);
        const bestMonsterDmg = Math.max(0, ...this.attackTargets()
          .filter(t => this.safeBattleTarget(live, t))
          .map(t => this.battleDamage(live, t)));
        yes = directDmg >= this.state.lp[1] || directDmg >= bestMonsterDmg;
      }
    } else if (p.opcode === 13 && code === C.drill && index === 0) {
      yes = !this.drillWaivesReveal() && this.drillLive();
    } else if (p.opcode === 13 && code === C.imsety && index === 2) {
      yes = this.canSearch() && this.library.length > 1;
    } else if (p.opcode === 13 && code === C.blackMagician && index === 2) {
      yes = this.backrow.length < 5 && this.library.some(c => typed(c, SPELL | TRAP) && this.darkSearch(c) > 0);
    } else if (p.opcode === 13 && code === C.zombieVampire && index === 1) {
      yes = this.space > 0 && !this.m.summonLock && this.taxed(220, GY) > 0;
    } else if (p.opcode === 13 && code === C.souls && index === 2) {
      yes = this.grave.some(c => isMagician(c) || isGirl(c));
    } else if (p.opcode === 13 && code === C.roar && index === 0) {
      yes = this.space > 0 && !this.board.length && !this.m.summonLock;
    } else if (code === C.dingirsu && p.description === 96) {
      yes = this.board.some(c => isBoss(c) && !disabled(c)) || this.cabinet || this.coffin;
    } else if (p.opcode === 13 && code === C.crozo && index === 1) {
      yes = this.m.battle?.attacker.controller === 1;
    } else if (p.opcode === 13 && this.m.fusionTarget && FUSION_SOURCES.has(this.m.chains.find(c =>
      c.index === this.m.solving)?.card ?? code)) {
      yes = false; // Keep the printed Fusion procedure when an alternate is offered.
    } else {
      if (!code || source.hostile || !META.has(code)) this.fail(`unrecognized yes/no question ${source.description} for ${name(code)}`);
      const c = p.card ? this.detail(p.card) : this.board.find(x => x.code === code) ??
        this.cards.find(x => x.code === code && x.controller === 0 && x.location !== DECK && x.location !== EXTRA) ??
        printed({ code, controller: 0, location: MZ, sequence: 0 });
      yes = this.activate(c, source.description) > 0;
      if (yes && p.opcode === 12) this.m.intent = { kind: 'activate', card: c, desc: source.description };
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(x => x.value === value)) this.fail('missing native yes/no response');
    const reason = p.opcode === 30 || p.description === 30
      ? (yes ? 'Continue attack replay' : 'Stop unsafe attack replay')
      : p.description === 31
        ? (yes ? 'Confirm direct attack' : 'Decline direct attack')
        : `${yes ? 'Accept' : 'Decline'} ${name(code)} effect ${index}`;
    return this.emit({ value }, reason, code || undefined);
  }

  private option() {
    const { code } = this.source();
    const order = rank(this.choices, o => {
      const description = o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : -1);
      const index = effect(code, description);
      switch (code) {
        case C.archfiend: return index === 0 && this.cabinet ? 350 : description === 1 ? 120 : BLOCK;
        case C.chaosSoldier: return this.chaosSoldierOption(index);
        case C.dingirsu: return index === 1 ? 300 : index === 2 ? 200 : BLOCK;
        case C.hapi: return index === 2 ? 300 : index === 3 ? 200 : BLOCK;
        case C.prosperity: return index === 0 ? 300 : index === 1 ? 240 : BLOCK;
        case C.souls: return index === 0 ? 220 : index === 1 ? this.availableNormals(true).some(isMagician) ||
          this.hasMagicianTarget() || this.access(C.gaze) ? 300 : 180 : BLOCK;
        case C.talents:
          return index === 0 ? 270 : index === 1 ? this.foes.some(c => face(c) && atk(c) >= 2600) ? 355 : 215 :
            index === 2 ? this.hand.length >= 5 ? 290 : 195 : BLOCK;
        case C.secrets: return index === 0 ? 300 : index === 1 ? 180 : BLOCK;
        default: return BLOCK;
      }
    });
    if (!order.length || (order[0].score <= BLOCK && (order.length !== 1 || !META.has(code))))
      this.fail(`unrecognized options for ${name(code)}`);
    return this.emit({ value: order[0].item.value }, `Option ${order[0].item.descriptionId ?? order[0].item.label} for ${name(code)}`, code);
  }

  private chaosSoldierOption(index: number) {
    const soldier = this.board.find(c => c.code === C.chaosSoldier && face(c) && !disabled(c));
    switch (index) {
      case 1: return 250;
      case 2: {
        if (!soldier) return 200;
        const boosted = { ...soldier, attack: atk(soldier) + 1500 };
        const lethalNextTurn = this.projectedDamage([soldier, soldier]) >= this.state.lp[1] &&
          this.projectedDamage([boosted]) < this.state.lp[1];
        return lethalNextTurn ? 285 : 200;
      }
      case 3: {
        const threat = this.opponents.some(c => {
          const value = this.removal(c, 'banish');
          return value >= 72 || value > 0 && (c.location === SZ && !face(c) ||
            c.location === MZ && face(c) && soldier && !this.safeBattleTarget(soldier, c));
        });
        return threat ? 350 : 100;
      }
      default: return BLOCK;
    }
  }

  private normalName(code: number) {
    if (code === C.darkMagician) return this.access(C.gaze) || this.inExtra(C.destruction) || this.access(C.secrets) ? 385 : 315;
    if (code === C.redEyes) return this.hasMagicianTarget() && !this.board.some(c => c.code === C.redEyes) ? 355 : 290;
    return NORMALS.has(code) ? 240 : 192;
  }

  private declare() {
    const { code } = this.source();
    const primite = code === C.lode || code === C.roar;
    if (!primite && code !== C.crossout) this.fail(`unrecognized declaration for ${name(code)}`);
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters) || filters.some(op => !id(op))) this.fail('invalid announcement filter');
    const candidates = new Map((this.physical.announceCards ?? []).map(c => [c.code, c]));
    // The projected announcement catalog can be monster-only. Crossout can
    // also declare a Spell/Trap whose physical passcode passes the filter.
    for (const passcode of [...this.mainPasscodes, ...this.library.map(c => c.code)]) {
      if (!candidates.has(passcode)) candidates.set(passcode, printed({ code: passcode, controller: 0, location: DECK, sequence: 0 }));
    }
    const eligible = primite ? this.availableNormals(code === C.roar) : this.library;
    const e = this.enemyLink ?? this.chains.findLast(c => c.owner === 1);
    const order = rank([...candidates.values()].filter(c => validCard(c) && c.code && !c.alias && !typed(c, TOKEN) &&
      eligible.some(x => x.code === artworkCode(c.code)) && this.matchesDeclaration(c, filters)), c => {
      const canonical = artworkCode(c.code);
      return primite ? this.normalName(canonical) + Number(c.code === canonical) : canonical === e?.card ? 400 : 100;
    });
    if (!order.length || !primite && order[0].score < 400) this.fail(`no legal matching declaration for ${name(code)}`);
    if (code === C.lode) this.m.used.add(`${code}:declare:${SZ}`);
    const chosen = order[0].item.code;
    return this.emit({ value: chosen }, `Declare ${name(artworkCode(chosen))} for ${name(code)}`, artworkCode(chosen));
  }

  private matchesDeclaration(c: Card, filters: readonly number[]) {
    if (!filters.length) return true;
    const card = printed(c), stack: number[] = [];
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
        let match = false;
        for (let packed = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); packed; packed >>= 16n) {
          const value = Number(packed & 0xffffn);
          if ((value & 0xfff) === (set & 0xfff) && (value & set & 0xf000) === (set & 0xf000)) match = true;
        }
        stack.push(Number(match));
      } else if (op >= 0x40000102 && op <= 0x40000104) {
        const mask = [card.type, card.race, card.attribute][op - 0x40000102] ?? 0;
        stack.push(Number(!!(pop() & mask)));
      } else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  private places() {
    const pool = this.p.places, count = this.p.count || 1;
    if (!Array.isArray(pool) || !id(count, 1, pool.length) || pool.some(x => !x || !id(x.controller, 0, 1) ||
      ![MZ, SZ].some(zone => zone === x.location) || !id(x.sequence, 0, x.location === MZ ? 6 : 7)) ||
      new Set(pool.map(slot)).size !== pool.length) this.fail('invalid native place selection');
    const order = rank(pool, x => {
      const center = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 30 + center;
      if (x.controller === 0 && x.location === SZ && this.m.impermColumns.has(x.sequence)) return -1000;
      const opposingSet = this.opponents.some(c => c.location === SZ && c.sequence === 4 - x.sequence && !face(c));
      return Number(x.controller === 0) * 100 + (x.location === MZ ? Number(x.sequence < 5) * 15 : opposingSet ? -20 : 10) + center;
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} zone(s)`);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.detail(this.p.card) : printed({ code, controller: 0, location: MZ, sequence: 0 });
    if (!this.choices.length || this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const position = code === C.numeron || code === C.gandora && this.ownTurn && this.state.turn > 1 ? ATTACK :
      publicBattlePosition(c, this.cards, this.ownTurn && this.state.turn > 1 && this.state.phase !== MP2);
    const order = position === DEFENSE ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2];
    const value = order.find(pos => this.choices.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal native position');
    return this.emit({ value }, `Position ${value} for ${name(code)}`, code);
  }

  private sum() {
    const { target, mode = 0, min = 0, mandatory = [], cards } = this.p;
    if (!id(target, 1) || !id(mode, 0, 1) || !id(min, 0, 63) || !cards) this.fail('malformed native material sum');
    const max = Math.min(63 - mandatory.length, mode === 1 ? cards.length : this.p.max || cards.length);
    if (!id(max, 0, 63)) this.fail('invalid native material sum bounds');
    const source = this.source().code;
    type Group = { indices: number[]; score: number; total: number; floor: number; least: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, total: 0, floor: 0, least: Infinity }]]);
    for (const [i, offered] of [...mandatory, ...cards].entries()) {
      if (!id(offered.parameter)) this.fail('missing native material sum parameter');
      const card = this.detail(offered), fixed = i < mandatory.length;
      const low = offered.parameter & 0x80000000 ? offered.parameter & 0x7fffffff : offered.parameter & 0xffff;
      const high = offered.parameter & 0x80000000 ? low : (offered.parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.total + value, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const score = g.score + (fixed ? 0 : this.material(card, source, []));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score, total, floor, least });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && g.indices.length >= min)
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${name(source)}`, source);
  }

  private sort() {
    if (!this.p.cards?.length) this.fail('missing native sort candidates');
    const source = this.source().code;
    const order = rank(this.p.cards.map(c => this.detail(c)), c => this.p.opcode === 25 ? this.search(c, source) :
      c.code === C.gadget || c.code === C.apprentice ? !this.access(C.sarcophagus) ? 400 : 210 :
        c.code === C.destruction ? 375 : isBoss(c) ? 300 : 160);
    return this.emit({ indices: order.map(c => c.index) }, this.p.opcode === 21 ?
      'Order simultaneous effects · protect engine search' : 'Order cards by continuation value', source);
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards?.length || !id(count, 0, 0xffff) || cards.some(c => !id(c.available, 0, 0xffff)))
      this.fail('invalid native counter allocation');
    const counts = cards.map(() => 0);
    let rest = count;
    for (const c of rank(cards.map(c => this.detail(c)), c => c.controller === 1 ?
      250 + this.removal(c, 'send') : 180 - this.keep(c))) {
      counts[c.index] = Math.min(rest, c.item.available!);
      rest -= counts[c.index];
    }
    if (rest) this.fail('native counter capacity is insufficient');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private flags() {
    const count = this.p.count ?? 1;
    if (!id(count, 1, this.choices.length) || this.choices.some(o => !id(o.value, 1) || (o.value & (o.value - 1)) !== 0))
      this.fail('invalid native attribute or race selection');
    const key = this.p.opcode === 140 ? 'race' : 'attribute';
    const group = this.source().code === C.mudragon ? this.board : this.foes;
    const order = rank(this.choices, o => group.filter(c => face(c) && !!((c[key] ?? 0) & o.value)).length * 100 +
      this.library.filter(c => !!((c[key] ?? 0) & o.value)).length);
    return this.emit({ indices: order.slice(0, count).map(o => o.index) }, `Declare ${key}`);
  }

  answer() {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([this.p.cards, this.p.selected, this.p.mandatory].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || this.p.card && !validCard(this.p.card))
      this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(o => !o || !id(o.value, -0x80000000) ||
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
        const scissors = this.choices.find(x => x.value === 2);
        if (!scissors) this.fail('missing native rock-paper-scissors response');
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declare();
      case 143: {
        const best = rank(this.choices, o => this.foes.filter(x => face(x) && level(x) === Number(o.label)).length)[0];
        if (!best) this.fail('missing native number options');
        return this.emit({ value: best.item.value }, `Declare number ${best.item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }
}

export class ShiningSarcophagusPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: ShiningSarcophagusDeck;
  private readonly mainPasscodes: readonly number[];
  private readonly memory = new Observation();
  private readonly trace: Trace[] = [];
  private decisions = 0;

  constructor(deck: ShiningSarcophagusDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => id(code, 1, 0x7fffffff))))
      throw new Error('ShiningSarcophagusPilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.mainPasscodes = [...deck.main];
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !id(state.turn) || !id(state.turnPlayer, 0, 1) || !id(state.phase, 0, END) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => id(x)))
      throw new Error('ShiningSarcophagusPilot: invalid visible native state');
    if (!state.prompt) return null;
    const { announceCards, ...prompt } = state.prompt;
    const view = artworkView({ ...state, prompt });
    this.memory.observe(view, history);
    if (view.prompt.opcode !== 26) this.memory.materialSelection = undefined;
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt, this.memory, this.deck, { ...prompt, announceCards }, this.mainPasscodes).answer();
    this.decisions++;
    this.trace.push({ code: decision.code, reason: decision.reason, turn: view.turn, opcode: prompt.opcode });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'shiningsarcophagus' as const,
      turn: m.turn,
      decisions: this.decisions,
      locks: { extra: m.extraLock, specialSummon: m.summonLock, specialMonsterEffects: m.specialEffectsLock },
      terminals: {
        cabinet: C.sarcophagus, spellNegate: [C.silentMagician, C.hopeHarbinger], targetedNegate: C.silentSwordsman,
        omniNegate: C.dragun, monsterInterruption: C.timeSilence, banishNegate: C.drill, fusionRemoval: C.superPoly,
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
