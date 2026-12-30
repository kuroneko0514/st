import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { CardPolicy } from './SharedCardPolicy.ts';
import { calledRevivalTargetInstance, DRAW_HAND_TRAPS, expandFieldFirstSelection, isDrawTax } from './SharedUtilityPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_CODES, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode, SHARED_LOC, SHARED_POS,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicOpponentFusionMaterial, publicRemovalInterruptionValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectSpecialSummons, publicFieldEffectAlreadyNegated, publicMonsterTargetable,
  publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';

export const BUSTER_BLADER_CARDS = {
  oneForOne: 2295440, // 一对一
  wizardBuster: 2602411, // 破坏剑-魔法破坏之剑
  retrainedBlader: 3428069, // 使破坏剑的高手-破坏之剑士
  chasma: 4965193, // 极征龙-烛龙
  dragonChaos: 5405694, // 混沌战士
  emblem: 6390406, // 龙破坏之证
  sage: 8240199, // 青色眼睛的贤士
  abyss: 9753964, // 琰魔龙 红莲魔·渊
  imperm: 10045474, // 无限泡影
  azureStorm: 10515412, // 光辉暴风龙
  busterDragon: 11790356, // 破戒蛮龙-破坏龙
  dragonMaster: 12381100, // 究极龙魔导师
  pisty: 13143275, // 守护龙 毗斯缇
  ash: 14558127, // 灰流丽
  destructionFlash: 15155568, // 破坏剑一闪
  maiden: 17947697, // 白色少女
  transcendent: 18969888, // 灿幻超龙 三超戟龙军王
  pile: 19153590, // 打桩武装龙
  armedFive: 21546416, // 武装龙·雷电 LV5
  dracossack: 22110647, // 幻兽机 哥萨克龙
  chaosWings: 22850702, // 混沌之双翼
  maxx: 23434538, // 增殖的G
  blueEyesUltimate: 23995346, // 青眼究极龙
  calledBy: 24224830, // 墓穴的指名者
  spheres: 24361622, // 天球之圣刻印
  mausoleum: 24382602, // 光之灵堂
  ancientFairy: 25862681, // 古代妖精龙
  redRose: 26118970, // 赤蔷薇龙
  tidal: 26400609, // 瀑征龙-潮龙
  stream: 27415516, // 水征龙-流龙
  drillbeam: 29095457, // 原石的穿光
  sp: 29301450, // S：P小夜骑士
  summoning: 30336082, // 杯满的灿幻庄
  fission: 30350202, // 凶征龙-食龙
  accel: 30983281, // 加速同调星尘龙
  chidori: 31114334, // 强袭黑羽-丛云之草薙剑鸟
  memories: 32104431, // 破坏剑的追忆
  prologue: 33280639, // 破坏剑士的摇篮
  robotBuster: 38601126, // 破坏剑-武器破坏之剑
  volo: 38694052, // 黑熔龙骑 沃尔尼吉斯
  consonance: 39701395, // 调和的宝札
  paidra: 39931513, // 天杯龙 白龙
  shrine: 41620959, // 龙之灵庙
  clockwork: 41739381, // 机械驱动的骑士
  fusion: 41940225, // 破坏剑士融合
  spiritLink: 42097666, // 青色眼睛的精灵
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  coral: 42566602, // 瑚之龙
  majesty: 43219114, // 白龙的威光
  priest: 45644898, // 青色眼睛的祭司
  sacredSword: 45725480, // 七星宝刀
  guardian: 47158777, // 破坏剑士的守护绊龙
  artillery: 49181828, // 威胁武装龙
  extravagance: 49238328, // 强欲而金满之壶
  whelp: 49823708, // 破坏剑士的伴龙
  crystalWing: 50954680, // 水晶翼同调龙
  burner: 53797637, // 炎征龙-燃龙
  blaster: 53804307, // 焰征龙-爆龙
  pot: 55144522, // 强欲之壶
  lode: 56506740, // 原石的皇脉
  doomed: 58071334, // 蛇眼原罪龙
  lightRuler: 58201062, // 光征龙-彩龙
  spiritDragon: 59822133, // 青眼精灵龙
  trishula: 61775475, // 次世代兵器 还零
  trueLight: 62089826, // 真正之光
  ravine: 62265044, // 龙之溪谷
  cylinder: 62279055, // 魔法筒
  beryl: 63198739, // 原石龙 变种绿柱石龙
  crimson: 63436931, // 红龙
  hope: 63767246, // No.38 希望魁龙 银河巨神
  fadra: 65326118, // 天杯龙 发龙
  crossout: 65681983, // 抹杀之指名者
  ip: 65741786, // I：P百变莱娜
  kaimen: 66730191, // 灿幻开门
  eclipse: 67359907, // 超征龙-灾龙
  heavenlySaviour: 70088809, // 调和之天救龙
  ultimateFusion: 71143015, // 究极融合
  protectorEyes: 72855441, // 青色眼睛的护人
  omega: 74586817, // PSY骨架王·Ω
  dna: 74701381, // DNA改造手术
  dragonBuster: 76218313, // 破坏剑-龙破坏之剑
  blader: 78193831, // 破坏之剑士
  karma: 78348934, // 破坏剑士的宿命
  condemned: 79415624, // 蛇眼断罪龙
  graceful: 79571449, // 天使的施舍
  trapTrick: 80101899, // 蛊惑谋陷
  bigEye: 80117527, // No.11 巨眼
  prayers: 80326401, // 青色眼睛的祈祷
  burial: 81439173, // 愚蠢的埋葬
  bident: 82570174, // 灿幻升龙 双叉戟龙军王
  reborn: 83764718, // 死者苏生
  muddymudragon: 84040113, // 泥糊泥龙王
  prosperity: 84211599, // 金满而谦虚之壶
  baronne: 84815190, // 鲜花女男爵
  borrelsword: 85289965, // 刺刀枪管龙
  dragonDestroyer: 86240887, // 龙破坏的剑士-破坏之剑士
  guardragon: 87571563, // 星遗物的守护龙
  rumble: 88901994, // 同调鸣动
  lightning: 89185742, // 风征龙-霆龙
  tempest: 89399912, // 岚征龙-飙龙
  ultimateSpirit: 89604813, // 青眼究极灵龙
  blueEyes: 89631139, // 青眼白龙
  blueEyesAlt: 89631143, // 青眼白龙
  redox: 90411554, // 岩征龙-锈龙
  reactan: 91020571, // 地征龙-迹龙
  chundra: 91810826, // 天杯龙 中龙
  typhon: 93039339, // 灾厄之星 提·丰
  roxrose: 93708824, // 十六夜蔷薇龙
  armedSeven: 94141712, // 武装龙·雷电 LV7
  darkRuler: 94655777, // 暗征龙-朦龙
  chengying: 96633955, // 相剑大公-承影
  dominus: 97045737, // 圣王的粉碎
  veiler: 97268402, // 效果遮蒙者
  knightArmed: 98007437, // 铠骑士龙-骑士武装龙-
} as const;

const C = BUSTER_BLADER_CARDS;
// Printed data from the local card database. Live native values take precedence.
// Entries hold type, level, ATK, DEF, race and attribute.
const PRINTED: Readonly<Record<number, readonly [number, number, number, number, number, number]>> = {
  [C.wizardBuster]: [0x21, 3, 1200, 900, 2, 32],
  [C.retrainedBlader]: [0x21, 7, 2600, 2300, 1, 1],
  [C.chasma]: [0x800021, 7, 3000, 1600, 8192, 16],
  [C.dragonChaos]: [0x81, 8, 3000, 2500, 1, 1],
  [C.sage]: [0x1021, 1, 0, 1500, 2, 16],
  [C.abyss]: [0x2021, 9, 3200, 2500, 8192, 32],
  [C.azureStorm]: [0x2021, 9, 2700, 3000, 8192, 16],
  [C.busterDragon]: [0x2021, 8, 1200, 2800, 8192, 32],
  [C.dragonMaster]: [0x61, 12, 5000, 4000, 8192, 16],
  [C.pisty]: [0x4000021, 1, 1000, 32, 8192, 32],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.maiden]: [0x1021, 1, 0, 0, 2, 16],
  [C.transcendent]: [0x2021, 10, 3000, 3000, 8192, 4],
  [C.pile]: [0x21, 7, 2800, 1000, 8192, 8],
  [C.armedFive]: [0x21, 5, 2400, 1700, 8192, 8],
  [C.dracossack]: [0x800021, 7, 2600, 2200, 32, 8],
  [C.chaosWings]: [0x2021, 10, 3500, 2800, 8, 32],
  [C.maxx]: [0x21, 2, 500, 200, 2048, 1],
  [C.blueEyesUltimate]: [0x41, 12, 4500, 3800, 8192, 16],
  [C.spheres]: [0x4000021, 2, 0, 5, 8192, 16],
  [C.ancientFairy]: [0x2021, 7, 2100, 3000, 8192, 16],
  [C.redRose]: [0x1021, 3, 1000, 1800, 8192, 32],
  [C.tidal]: [0x21, 7, 2600, 2000, 8192, 2],
  [C.stream]: [0x21, 4, 1600, 2000, 8192, 2],
  [C.sp]: [0x4000021, 2, 1600, 40, 1, 32],
  [C.fission]: [0x800021, 7, 2700, 1900, 8192, 32],
  [C.accel]: [0x2021, 8, 2500, 2000, 8192, 8],
  [C.chidori]: [0x2021, 9, 3000, 1000, 512, 32],
  [C.robotBuster]: [0x21, 4, 1600, 1200, 32, 32],
  [C.volo]: [0x800021, 7, 2500, 2100, 8192, 32],
  [C.paidra]: [0x21, 3, 1700, 1000, 8192, 4],
  [C.clockwork]: [0x4000021, 1, 500, 8, 32, 1],
  [C.spiritLink]: [0x4000021, 1, 300, 1, 8192, 16],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.coral]: [0x3021, 6, 2400, 500, 8192, 2],
  [C.priest]: [0x1021, 1, 300, 1200, 2, 16],
  [C.guardian]: [0x4000021, 2, 400, 5, 8192, 16],
  [C.artillery]: [0x21, 5, 2400, 1700, 8192, 8],
  [C.whelp]: [0x1021, 1, 400, 300, 8192, 16],
  [C.crystalWing]: [0x2021, 8, 3000, 2500, 8192, 8],
  [C.burner]: [0x21, 3, 1000, 200, 8192, 4],
  [C.blaster]: [0x21, 7, 2800, 1800, 8192, 4],
  [C.doomed]: [0x61, 8, 3000, 2500, 8192, 4],
  [C.lightRuler]: [0x21, 2, 600, 1000, 8192, 16],
  [C.spiritDragon]: [0x2021, 9, 2500, 3000, 8192, 16],
  [C.trishula]: [0x2021, 10, 3100, 2950, 32, 32],
  [C.beryl]: [0x21, 4, 1600, 0, 8192, 1],
  [C.crimson]: [0x2021, 12, 0, 0, 8192, 16],
  [C.hope]: [0x800021, 8, 3000, 2500, 8192, 16],
  [C.fadra]: [0x21, 3, 1600, 1000, 8192, 4],
  [C.ip]: [0x4000021, 2, 800, 5, 16777216, 32],
  [C.eclipse]: [0x800021, 7, 0, 0, 8192, 16],
  [C.heavenlySaviour]: [0x1021, 7, 2500, 2000, 8192, 32],
  [C.protectorEyes]: [0x1021, 1, 800, 1300, 2, 16],
  [C.omega]: [0x2021, 8, 2800, 2200, 1048576, 16],
  [C.dragonBuster]: [0x1021, 1, 400, 300, 8192, 32],
  [C.blader]: [0x21, 7, 2600, 2300, 1, 1],
  [C.condemned]: [0x2021, 12, 3000, 2500, 8192, 4],
  [C.bigEye]: [0x800021, 7, 2600, 2000, 2, 32],
  [C.bident]: [0x3021, 7, 2600, 2000, 8192, 4],
  [C.muddymudragon]: [0x2021, 6, 500, 2200, 8192, 32],
  [C.baronne]: [0x2021, 10, 3000, 2400, 1, 8],
  [C.borrelsword]: [0x4000021, 4, 3000, 139, 8192, 32],
  [C.dragonDestroyer]: [0x61, 8, 2800, 2500, 1, 16],
  [C.lightning]: [0x21, 3, 500, 1800, 8192, 8],
  [C.tempest]: [0x21, 7, 2400, 2200, 8192, 8],
  [C.ultimateSpirit]: [0x2021, 12, 3500, 4000, 8192, 16],
  [C.blueEyes]: [0x11, 8, 3000, 2500, 8192, 16],
  [C.redox]: [0x21, 7, 1600, 3000, 8192, 1],
  [C.reactan]: [0x21, 4, 1800, 1200, 8192, 1],
  [C.chundra]: [0x1021, 4, 1500, 1000, 8192, 4],
  [C.typhon]: [0x800021, 12, 2900, 2900, 8, 32],
  [C.roxrose]: [0x1021, 3, 1600, 1200, 8192, 32],
  [C.armedSeven]: [0x21, 7, 2800, 1000, 8192, 8],
  [C.darkRuler]: [0x21, 2, 1000, 600, 8192, 32],
  [C.chengying]: [0x2021, 10, 3000, 3000, 8388608, 2],
  [C.veiler]: [0x1021, 1, 0, 0, 2, 16],
  [C.knightArmed]: [0x21, 3, 1400, 1900, 8192, 8],
};

export type BusterBladerDeck = {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
};

type Card = GuardrailCard & {
  destructible?: boolean;
  releasable?: boolean;
  race?: number;
  attribute?: number;
  status?: number;
  description?: number;
  alias?: number;
  setcode?: number | string;
  direct?: boolean;
  forced?: boolean;
  parameter?: number;
  available?: number;
  tribute?: number;
  overlays?: readonly number[];
  targetable?: boolean;
  linkMarker?: number;
  rank?: number;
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
  hint?: number | string;
  count?: number;
  target?: number;
  mode?: number;
  forced?: boolean;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: readonly number[]; cards: Card[]; prompt?: Prompt | null };
type Reply = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Reply; reason: string; code?: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[]; lodeSummon?: boolean; dominusFromHand?: boolean };
type Source = { code: number; description: number; owner: number };
type Intent = { kind: 'activate' | 'summon' | 'attack'; card: Card; description: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MP1 = 4, MP2 = 0x100, END = 0x200;
const MONSTER = 1, SPELL = 2, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40, TRAP_MONSTER = 0x100;
const TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000;
const XYZ = 0x800000, LINK = 0x4000000;
const DRAGON = 8192, FIRE = 4, LIGHT = 16;
const DOMINUS_ATTRIBUTES = 2 | FIRE | 32;
const LINKURIBOH = 41999284;
const BLOCK = -10000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514,
  equip: 518, detach: 519, control: 520, reveal: 526, tribute: 531, link: 533, attack: 549,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const BIG_RULERS = codes(C.blaster, C.tidal, C.tempest, C.redox);
// Each small Ruler discards itself and another Dragon for its listed big Ruler.
const SMALL_TO_BIG = new Map<number, number>([
  [C.stream, C.tidal], [C.burner, C.blaster], [C.lightning, C.tempest], [C.reactan, C.redox],
]);
const SMALL_RULERS = codes(...SMALL_TO_BIG.keys(), C.lightRuler, C.darkRuler);
const TENPAI = codes(C.paidra, C.chundra, C.fadra);
const SANGEN = codes(C.summoning, C.kaimen);
const BLUE_TUNERS = codes(C.sage, C.maiden, C.protectorEyes, C.priest);
const SWORDS = codes(C.dragonBuster, C.wizardBuster, C.robotBuster);
const BUSTER = codes(C.whelp, C.blader, C.retrainedBlader, ...SWORDS, C.prologue, C.memories, C.fusion, C.destructionFlash, C.karma);
const FUSION_SOURCES = codes(C.memories, C.fusion, C.muddymudragon, C.ultimateFusion);
const MATERIAL_HINTS = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute, H.release);
const NON_MATERIAL_TOGGLE = codes(C.prologue, C.trapTrick, C.prayers, C.eclipse,
  C.shrine, C.guardragon, C.extravagance, C.prosperity, C.graceful, C.heavenlySaviour, C.kaimen);
const LOCK_BOSSES = codes(C.busterDragon, C.dragonDestroyer, C.spiritDragon, C.ultimateSpirit);
const BOSSES = codes(...LOCK_BOSSES, C.dragonMaster,
  C.baronne, C.crystalWing, C.abyss, C.hope, C.eclipse, C.chasma, C.fission, C.volo, C.spheres, C.chengying, C.transcendent);
const PASSIVE_TURN_ONE = codes(C.borrelsword, C.typhon, C.bigEye, C.coral, C.dracossack,
  C.trishula, C.doomed, C.condemned, C.chaosWings, C.bident);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, 47172959, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const SETTABLE = codes(C.prologue, C.memories, C.trapTrick, C.dna, C.imperm, C.dominus, C.cylinder,
  C.trueLight, C.majesty, C.destructionFlash, C.calledBy, C.crossout, C.fusion, C.kaimen, C.ultimateFusion);
const NATIVE_OPCODES = codes(1, 2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  2: 7, 40: 2, 41: 3, 50: 17, 60: 9, 62: 9, 70: 17, 71: 2, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 110: 9,
};
const NAMES = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const name = (code: number) => NAMES.get(code) ?? String(code);
const integer = (v: unknown, min = 0, max = 0xffffffff): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const sameCard = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const typed = (c: Card, mask: number) => !!((c.type ?? 0) & mask);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level ?? 0;
const effect = (code: number, description: number) => description >>> 4 === code && code ? description & 15 : -1;
const rank = <T>(pool: readonly T[], score: (item: T) => number) => pool.map((item, index) =>
  ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const validCard = (c: Card) => c && integer(c.code, 0, 0x7fffffff) && integer(c.controller, 0, 1) &&
  integer(c.location, 0, 255) && integer(c.sequence, 0, 255);
const exactBlader = (c: Card) => c.code === C.blader ||
  c.code === C.retrainedBlader && (c.location === GY || c.location === MZ && face(c) && !disabled(c));
const bladerMonster = (c: Card) => c.code === C.blader || c.code === C.retrainedBlader || c.code === C.dragonDestroyer;
const dragon = (c: Card) => c.race === DRAGON;
const fireDragon = (c: Card) => dragon(c) && c.attribute === FIRE;
const live = (c: Card) => face(c) && !disabled(c);
const printed = (c: Card): Card => {
  const data = PRINTED[c.code];
  if (!data) return c;
  const [type, lv, attack, defense, race, attribute] = data;
  return { ...c, type: c.type || type, level: c.level || lv, attack: c.attack ?? c.baseAttack ?? attack,
    defense: c.defense ?? defense, race: c.race || race, attribute: c.attribute || attribute };
};

class Observation {
  cursor = 0;
  turn = 0;
  hint = 0;
  hintSource = 0;
  intent?: Intent;
  attacker?: Card;
  chain: Chain[] = [];
  solving = 0;
  normal = false;
  summons = [0, 0];
  attacks = 0;
  attacked = new Set<string>();
  declinedAttacks = new Set<string>();
  used = new Set<number>();
  usedEffects = new Set<number>();
  pendingMaterial?: { source: Source; hint: number; selected: Card[] };
  spFirstTarget?: Card;
  declinedSummons = new Set<number>();
  fusionResult = 0;
  recentSummon?: { code: number; controller: number };
  lastAttacker?: PublicTarget;
  cradlePending = false;
  usedProsperity = false;
  drawTaxes = new Set<number>();
  directLock = false;
  specialEffectsLock = false;
  dominusLock = false;
  private dominusHandZone?: number;
  private lodeEntryZone?: number;
  private pendingLodeDeclaration = false;
  specialSummoned = new Set<string>();
  tenpaiRevived = new Set<number>();
  impermColumns = new Set<number>();
  private setColumns = new Set<number>();
  private handColumns = new Set<number>();
  private impermLinks = new Map<number, number>();
  ownDrawTax = false;
  dragonOnlyTurn = false;
  damageHalved = false;
  searchLocked = false;
  cradleSent = 0;

  private newTurn(turn: number) {
    Object.assign(this, { turn, hint: 0, hintSource: 0, intent: undefined, attacker: undefined, chain: [],
      solving: 0, normal: false, summons: [0, 0], attacks: 0, pendingMaterial: undefined, spFirstTarget: undefined, fusionResult: 0,
      recentSummon: undefined, lastAttacker: undefined, cradlePending: false, directLock: false, specialEffectsLock: false, ownDrawTax: false, damageHalved: false,
      searchLocked: false, usedProsperity: false, dragonOnlyTurn: false, cradleSent: 0 });
    this.drawTaxes.clear();
    this.impermColumns.clear();
    this.impermLinks.clear();
    this.attacked.clear();
    this.declinedAttacks.clear();
    this.declinedSummons.clear();
    this.used.clear();
    this.usedEffects.clear();
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('BusterBladerPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    for (const msg of batch) {
      if (!msg || !NATIVE_OPCODES.has(msg.opcode) || typeof msg.raw !== 'string' ||
          !/^(?:[0-9a-f]{2})+$/i.test(msg.raw) || Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode ||
          NATIVE_LENGTH[msg.opcode] !== undefined && msg.raw.length !== NATIVE_LENGTH[msg.opcode]! * 2 &&
          !(msg.opcode === 62 && msg.raw.length === 20) && !(msg.opcode === 2 && msg.raw.length === 2))
        throw new Error(`BusterBladerPilot: invalid native observation opcode ${msg?.opcode}`);
    }
    const startTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (startTurn < 0 || state.turn < this.turn) throw new Error('BusterBladerPilot: invalid native turn progression');
    if (this.turn !== startTurn) this.newTurn(startTurn);
    this.hint = 0;
    for (const c of state.cards) if (c.controller === 1 && c.location === SZ && !face(c) && c.sequence < 5)
      this.setColumns.add(c.sequence);
    for (const msg of artworkMessages(batch)) {
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, x => Number.parseInt(x, 16));
      const data = new DataView(bytes.buffer);
      const address = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      if ([41, 50, 60, 62, 70, 74].includes(msg.opcode)) this.pendingMaterial = undefined;
      if (msg.opcode === 2 && bytes.length === 7 && (bytes[2] === 0 || bytes[1] === 10)) {
        if (bytes[1] === 3) this.hint = data.getUint32(3, true);
        const link = this.chain.find(x => x.index === this.solving);
        if (bytes[1] === 11 && link?.owner === 1 && link.card === C.imperm && link.location === SZ &&
          link.sequence !== undefined && link.sequence < 5 && data.getUint32(3, true) === 1 << (8 + link.sequence))
          this.impermLinks.set(link.index, 4 - link.sequence);
        if (bytes[1] === 2 || bytes[1] === 10) this.hintSource = data.getUint32(3, true) & 0x7fffffff;
      }
      if (msg.opcode === 41) {
        this.attacker = undefined;
        this.hintSource = 0;
        this.declinedAttacks.clear();
      }
      if (msg.opcode === 142 && bytes[1] === 0 && this.chain.at(-1)?.card === C.lode &&
          this.chain.at(-1)?.owner === 0 && !this.chain.at(-1)?.resolved)
        this.chain.at(-1)!.lodeSummon = true;
      if (msg.opcode === 83 && !this.solving) {
        if (bytes.length !== 2 + bytes[1] * 4) throw new Error('BusterBladerPilot: invalid native targets');
        const chain = this.chain.at(-1);
        for (let i = 2; chain && i < bytes.length; i += 4) chain.targets.push(address(i));
      }
      if (msg.opcode === 110) {
        this.attacks++;
        this.lastAttacker = address(1);
        if (bytes[1] === 0) this.attacked.add(slot(this.lastAttacker));
      }
      if (msg.opcode === 50) {
        const from = address(5), to = address(9);
        const code = data.getUint32(1, true) & 0x7fffffff;
        if (to.controller === 0 && to.location === SZ && from.location === HAND && bytes[12] & FACE_UP) {
          if (code === C.dominus) this.dominusHandZone = to.sequence;
          if (code === C.lode) this.lodeEntryZone = to.sequence;
        }
        if (from.controller === 0 && from.location === SZ && slot(from) !== slot(to)) {
          if (this.dominusHandZone === from.sequence) this.dominusHandZone = undefined;
          if (this.lodeEntryZone === from.sequence) this.lodeEntryZone = undefined;
        }
        if (from.controller === 1 && from.location === SZ && slot(from) !== slot(to)) {
          this.setColumns.delete(from.sequence);
          this.handColumns.delete(from.sequence);
        }
        if (to.controller === 1 && to.location === SZ) {
          if (bytes[12] & 10) this.setColumns.add(to.sequence);
          else if (from.location === HAND) this.handColumns.add(to.sequence);
        }
        if (from.location === MZ && slot(from) !== slot(to) && this.specialSummoned.delete(slot(from)) &&
          to.location === MZ) this.specialSummoned.add(slot(to));
        if (from.location === MZ && this.attacked.delete(slot(from)) && to.location === MZ) this.attacked.add(slot(to));
        if (from.location === MZ || to.location === MZ) {
          this.declinedAttacks.clear();
          this.declinedSummons.clear();
        }
      }
      if (msg.opcode === 53 || msg.opcode === 56) {
        this.declinedAttacks.clear();
        this.declinedSummons.clear();
      }
      if (msg.opcode === 53 && (data.getUint32(1, true) & 0x7fffffff) === C.lode && bytes[5] === 0 &&
          bytes[6] === SZ && bytes[8] & 10 && bytes[9] & FACE_UP) this.lodeEntryZone = bytes[7];
      if (msg.opcode === 60 || msg.opcode === 62) {
        const c = address(5), code = data.getUint32(1, true) & 0x7fffffff;
        this.recentSummon = { code, controller: c.controller };
        if (c.controller <= 1) this.summons[c.controller]++;
        if (c.controller === 0) {
          this.attacked.delete(slot(c));
          if (msg.opcode === 62) this.specialSummoned.add(slot(c));
          else this.specialSummoned.delete(slot(c));
          if (msg.opcode === 60) this.normal = true;
          if (this.intent?.kind === 'summon') this.intent = undefined;
        }
      }
      for (const event of parseNativeMessages([msg])) this.event(event);
    }
    if (state.prompt?.opcode === 142 && this.intent?.card.code === C.lode) {
      const link = this.chain.at(-1);
      if (link?.owner === 0 && link.card === C.lode && !link.resolved) link.lodeSummon = true;
      else this.pendingLodeDeclaration = true;
    }
    this.cursor = history.length;
  }

  private event(event: ParsedNativeEvent) {
    switch (event.kind) {
      case 'new_turn': this.newTurn(this.turn + 1); break;
      case 'chaining': {
        const { code, desc, controller, location, sequence, chainIndex } = event;
        const offered = this.intent?.kind === 'activate' && this.intent.card.code === code ? this.intent.card : undefined;
        const lodeSummon = controller === 0 && code === C.lode &&
          (this.pendingLodeDeclaration || location === SZ && this.lodeEntryZone !== sequence &&
            (!offered || offered.location === SZ && face(offered)));
        const dominusFromHand = controller === 0 && code === C.dominus &&
          (location === HAND || offered?.location === HAND || location === SZ && this.dominusHandZone === sequence);
        this.chain.push({ index: chainIndex, key: `${chainIndex}:${code}`, card: code, owner: controller,
          location, sequence, effect: effect(code, desc), description: desc, targets: [], lodeSummon, dominusFromHand });
        if (controller === 0 && code === C.lode) {
          this.lodeEntryZone = undefined;
          this.pendingLodeDeclaration = false;
        }
        if (controller === 0 && code === C.dominus) this.dominusHandZone = undefined;
        if (controller === 1 && location === SZ) {
          const fromSet = this.setColumns.delete(sequence);
          if (!this.handColumns.delete(sequence) && fromSet && code === C.imperm && sequence < 5)
            this.impermLinks.set(chainIndex, 4 - sequence);
        }
        if (controller === 0) {
          this.used.add(code);
          if (code === C.sp) this.spFirstTarget = undefined;
          if (effect(code, desc) >= 0) this.usedEffects.add(desc);
          if (this.intent?.kind === 'activate' && this.intent.card.code === code) this.intent = undefined;
        }
        break;
      }
      case 'chain_solving': this.solving = event.chainIndex; break;
      case 'chain_negated': {
        const link = this.chain.find(x => x.index === event.chainIndex);
        if (link) link.disabled = true;
        break;
      }
      case 'chain_solved': {
        const link = this.chain.find(x => x.index === (event.chainIndex || this.solving));
        if (link) {
          link.resolved = true;
          if (!link.disabled) {
            if (link.owner === 0 && link.card === C.prosperity) this.damageHalved = this.usedProsperity = true;
            if (link.owner === 0 && link.card === C.bident && link.effect === 0) this.dragonOnlyTurn = true;
            if (link.card === GENERIC_CODES.droll) this.searchLocked = true;
            if (isDrawTax(link.card)) {
              if (link.owner === 0) this.ownDrawTax = true;
              else this.drawTaxes.add(link.card);
            }
            if (link.owner === 0 && link.card === C.sp && link.effect === 0) this.directLock = true;
            if (link.lodeSummon) this.specialEffectsLock = true;
            if (link.dominusFromHand) this.dominusLock = true;
            if (link.owner === 0 && link.location === GY && (link.card === C.bident || link.card === C.transcendent))
              this.tenpaiRevived.add(link.card);
            const column = this.impermLinks.get(link.index);
            if (column !== undefined) this.impermColumns.add(column);
          }
        }
        this.solving = 0;
        break;
      }
      case 'chain_end':
        this.impermLinks.clear();
        Object.assign(this, { chain: [], solving: 0, intent: undefined, hintSource: 0,
          fusionResult: 0, cradlePending: false, cradleSent: 0, spFirstTarget: undefined, pendingLodeDeclaration: false });
        break;
      case 'move': break;
      case 'sp_summoning': break;
    }
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly own: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly banished: Card[];
  private readonly opponents: Card[];
  private readonly foes: Card[];
  private readonly foeGrave: Card[];
  private readonly choices: Choice[];

  constructor(private readonly s: State, private readonly p: Prompt, private readonly m: Observation,
    private readonly deck: BusterBladerDeck, private readonly physicalMain: readonly number[], private readonly rawPrompt: Prompt) {
    this.cards = s.cards.map(printed);
    this.own = this.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === HAND);
    this.board = this.own.filter(c => c.location === MZ);
    this.backrow = this.own.filter(c => c.location === SZ);
    this.grave = this.own.filter(c => c.location === GY);
    this.banished = this.own.filter(c => c.location === BANISHED);
    this.opponents = this.cards.filter(c => c.controller === 1);
    this.foes = this.opponents.filter(c => c.location === MZ);
    this.foeGrave = this.opponents.filter(c => c.location === GY);
    this.choices = p.choices ?? [];
  }

  private fail(reason: string): never { throw new Error(`BusterBladerPilot opcode ${this.p.opcode}: ${reason}`); }
  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private get ownTurn() { return this.s.turnPlayer === 0; }
  private get battlePhase() { return this.s.phase >= 8 && this.s.phase <= 0x80; }
  private get end() { return this.s.phase === END; }
  private get tenpai() { return this.deck.main.includes(C.paidra) || this.deck.main.includes(C.chundra); }
  private get battlePlan() { return this.tenpai && this.ownTurn && this.s.turn > 1 && this.s.phase < MP2; }
  private get rival() { return this.m.chain.at(-1)?.owner === 1 ? this.m.chain.at(-1) : undefined; }
  private get context() { return { cards: this.cards, chains: this.m.chain, turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: this.s.lp }; }
  private get threat() { return this.rival && !this.rival.disabled && !this.rival.resolved ? assessPublicEffect(this.rival, this.context).priority : 0; }
  private onBoard(code: number) { return this.board.some(c => c.code === code && live(c)); }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private inGrave(code: number) { return this.grave.some(c => c.code === code); }
  private faceBack(code: number) { return this.backrow.some(c => c.code === code && live(c)); }
  private setBack(code: number) { return this.backrow.some(c => c.code === code && !face(c)); }
  private accessible(code: number) { return this.held(code) || this.backrow.some(c => c.code === code); }
  private remaining(code: number, extra = false) {
    const location = extra ? EXTRA : DECK;
    const listed = (extra ? this.deck.extra : this.deck.main).filter(x => x === code).length;
    const away = this.own.filter(c => c.code === code && c.location !== location && !(c.location & OVERLAY)).length +
      this.cards.reduce((count, c) => count + (c.controller === 0 ? c.overlays?.filter(x => x === code).length ?? 0 : 0), 0);
    const visible = this.own.filter(c => c.code === code && c.location === location).length;
    return Math.max(visible, listed - away);
  }
  private extra(code: number) { return this.remaining(code, true) > 0; }
  private get dragonOnly() { return this.onBoard(C.pisty) || this.onBoard(C.spiritLink) || this.m.dragonOnlyTurn; }
  private get lockOnline() { return this.onBoard(C.dragonDestroyer) && (this.onBoard(C.busterDragon) || this.faceBack(C.dna)); }
  private get cradleTarget() { return this.extra(C.busterDragon) || this.inGrave(C.busterDragon); }
  private get busterInDeck() { return this.remaining(C.blader) > 0 || this.remaining(C.retrainedBlader) > 0; }
  private get graveDragon() { return this.grave.some(dragon); }
  private get graveBlader() { return this.grave.some(exactBlader); }
  private get spareBlader() { return [...this.hand, ...this.board, ...this.grave].some(exactBlader); }
  private get extraLock() { return this.faceBack(C.dragonBuster); }
  private get hasFoeCard() { return this.opponents.some(c => c.location === MZ || c.location === SZ); }
  private get foeFace() { return this.foes.some(face); }
  private get attacksLeft() { return this.board.filter(c => ((c.position ?? ATTACK) & ATTACK) && !this.m.attacked.has(slot(c))); }
  private get wantsCradle() { return this.cradleTarget && this.busterInDeck && !this.accessible(C.prologue); }
  private get canCradle() {
    return this.cradleTarget && this.busterInDeck &&
      [...BUSTER].some(code => code !== C.prologue && this.remaining(code) > 0 &&
        (code !== C.blader && code !== C.retrainedBlader || this.remaining(C.blader) + this.remaining(C.retrainedBlader) > 1));
  }
  private get canMemories() { return !this.dragonOnly && this.extra(C.dragonDestroyer) && this.graveBlader && this.graveDragon; }
  private foeDragon(c: Card) { return dragon(c) || face(c) && (this.onBoard(C.busterDragon) || this.faceBack(C.dna)); }
  private get enemyFusionFood() { return this.foes.some(c => this.foeDragon(c) && publicOpponentFusionMaterial(c)); }
  private get fusionReady() {
    return this.extra(C.dragonDestroyer) && !this.dragonOnly &&
      [...this.hand, ...this.board].some(exactBlader) &&
      (this.enemyFusionFood || [...this.hand, ...this.board.filter(face)].some(dragon));
  }
  private get lockThreatened() {
    const e = this.rival;
    return !!e && e.targets.some(t => this.board.some(c => BOSSES.has(c.code) && slot(c) === slot(t)) ||
      this.backrow.some(c => [C.prologue, C.fusion, C.dragonBuster, C.trueLight].some(code => code === c.code) && slot(c) === slot(t)));
  }

  private source(): Source {
    const current = this.m.chain.find(c => c.index === this.m.solving);
    const pending = this.m.intent;
    const top = this.m.chain.at(-1);
    const description = this.p.description ?? this.p.card?.description ?? 0;
    const explicit = resolvePromptCardCode(this.p) || (description >= 0x10000 ? description >>> 4 : 0);
    if (explicit) {
      const match = [current, top].find(x => x?.card === explicit);
      return { code: explicit, description: description || match?.description ||
        (pending?.card.code === explicit ? pending.description : 0), owner: match?.owner ?? this.p.card?.controller ?? 0 };
    }
    if (current) return { code: current.card, description: current.description ?? 0, owner: current.owner };
    if (pending && pending.kind !== 'attack') return { code: pending.card.code, description: pending.description, owner: 0 };
    if (top) return { code: top.card, description: top.description ?? 0, owner: top.owner };
    return { code: this.m.hintSource, description, owner: 0 };
  }

  private normalSummon(c: Card) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined) return guard;
    switch (c.code) {
      case C.whelp: return this.wantsCradle && this.remaining(C.prologue) ? 405 :
        this.remaining(C.memories) && !this.accessible(C.memories) ? 334 : 206;
      case C.paidra: return this.battlePlan ? 437 : this.accessible(C.prologue) ? 310 : 269;
      case C.chundra: return this.battlePlan && !this.board.some(fireDragon) ? 362 : 178;
      case C.fadra: return this.grave.some(fireDragon) ? 331 : this.battlePlan ? 255 : 127;
      case C.sage: return this.remaining(C.maiden) || this.hand.some(x => x.code === C.maiden) ? 386 : 288;
      case C.maiden: return this.onBoard(C.blueEyes) && this.extra(C.spiritDragon) ? 415 : 150;
      case C.priest: return this.grave.some(x => level(x) === 1 && x.attribute === LIGHT && typed(x, TUNER)) ? 317 : 185;
      case C.protectorEyes: return this.held(C.blueEyes) && this.hand.some(x => BLUE_TUNERS.has(x.code) && x.code !== c.code) ? 397 : 199;
      case C.beryl: return this.accessible(C.lode) ? 267 : 366;
      case C.redRose: case C.roxrose: return this.board.some(x => level(x) >= 5) ? 303 : 125;
      case C.dragonBuster: case C.wizardBuster: case C.robotBuster:
        return this.board.some(exactBlader) || this.board.some(x => level(x) >= 5) ? 302 :
          this.accessible(C.prologue) && (this.extra(C.pisty) || this.extra(C.guardian)) ? 181 : BLOCK;
      default: return SMALL_RULERS.has(c.code) ? BLOCK : this.battlePlan && fireDragon(c) ? 111 : BLOCK;
    }
  }

  private ipMaterials() {
    const free = this.board.filter(x => live(x) && !BOSSES.has(x.code));
    if (free.length < 3) return;
    return planLinkMaterials(free.filter(c => !typed(c, LINK)), {
      rating: 2, min: 2,
      group: materials => hasLinkSummonZone(this.cards, materials) &&
        free.some(x => !materials.includes(x) && typed(x, EFFECT)),
    }, c => -this.keep(c));
  }

  private summon(c: Card) {
    if (this.m.declinedSummons.has(c.code) || this.dragonOnly && !dragon(c)) return BLOCK;
    if (c.location !== EXTRA) {
      if (c.code === C.chundra) return this.battlePlan ? 413 : 296;
      return this.ownTurn && BIG_RULERS.has(c.code) ? 322 : BLOCK;
    }
    const guard = guardTurnOneExtraSummon(c.code, this.s.turn);
    if (guard !== undefined) return guard;
    if (this.s.turn === 1 && PASSIVE_TURN_ONE.has(c.code)) return BLOCK;
    if ((typed(c, LINK) || c.code === LINKURIBOH) && !this.canLinkAroundBoss(c.code)) return BLOCK;
    const bodies = this.board.filter(live);
    const spare = bodies.filter(x => !BOSSES.has(x.code));
    const sevens = bodies.filter(x => level(x) === 7 && !typed(x, XYZ));
    const expendableSevens = spare.filter(x => level(x) === 7 && !typed(x, XYZ));
    if (c.code !== C.typhon && typed(c, XYZ) && sevens.length >= 2 && expendableSevens.length < 2 && c.code !== C.hope && c.code !== C.eclipse) return BLOCK;
    if (this.battlePlan && this.s.phase === MP1 && [C.bident, C.transcendent].some(code => c.code === code) &&
        this.board.some(x => x.code === C.chundra && !this.usedEffect(C.chundra, 1))) return BLOCK;
    switch (c.code) {
      case C.busterDragon: return !this.onBoard(c.code) && (this.onBoard(C.dragonDestroyer) || this.graveBlader ||
        this.inGrave(C.memories) || this.grave.some(x => SWORDS.has(x.code))) ? 406 :
        !this.canCradle && this.foes.length > 0 && this.fusionReady ? 349 : BLOCK;
      case C.guardian: return spare.length >= 2 && !this.onBoard(c.code) &&
        (this.remaining(C.memories) || this.remaining(C.dragonBuster) || this.remaining(C.whelp)) &&
        (this.held(C.blader) || this.held(C.retrainedBlader) || this.wantsCradle || this.setBack(C.prologue) ||
          this.graveBlader || this.onBoard(C.busterDragon) || this.onBoard(C.pisty) ||
          this.ownTurn && this.s.turn > 1 && this.board.some(bladerMonster) && !this.foes.length) ? 365 : BLOCK;
      case C.pisty:
        // Pisty prevents summoning the Warrior Fusion. Link out before committing to the trap.
        return !this.onBoard(C.busterDragon) && !this.onBoard(C.dragonDestroyer) &&
          this.extra(C.spheres) && spare.some(x => x.code === C.whelp || x.code === C.dragonBuster) &&
          (spare.filter(dragon).length >= 2 || this.held(C.guardragon) || this.held(C.reborn)) ? 355 : BLOCK;
      case LINKURIBOH: return this.wantsDragonMaterial() && spare.some(x => level(x) === 1 && dragon(x)) ? 367 : BLOCK;
      case C.spiritLink: return !this.onBoard(c.code) &&
        spare.some(x => (dragon(x) || x.race === 2) && level(x) >= 1 && level(x) <= 4 && !typed(x, LINK | XYZ)) &&
        (this.remaining(C.mausoleum) || this.held(C.blueEyes) || this.inGrave(C.blueEyes)) ? 365 : BLOCK;
      case C.spiritDragon: return !this.onBoard(c.code) ? 480 : BLOCK;
      case C.ultimateSpirit: return !this.onBoard(c.code) ? 494 : BLOCK;
      case C.crimson: return this.crimsonTarget() || this.remaining(C.rumble) && spare.length >= 3 ? 452 : BLOCK;
      case C.spheres: return spare.filter(dragon).length >= 2 && !this.onBoard(c.code) &&
        (!this.battlePlan || this.s.phase === MP2) ? 338 : BLOCK;
      case C.ip: return (this.s.turn === 1 || this.s.phase === MP2) && !this.onBoard(c.code) &&
        this.extra(C.sp) && this.ipMaterials() ? 287 : BLOCK;
      case C.sp: return spare.filter(x => typed(x, EFFECT)).length >= 2 && this.hasFoeCard && !this.battlePlan ? 321 : BLOCK;
      case C.eclipse: {
        const ranks = this.board.filter(x => face(x) && this.isRankSeven(x))
          .sort((a, b) => this.rulerXyzKeep(a) - this.rulerXyzKeep(b));
        if (ranks.length < 2 || this.onBoard(C.eclipse)) return BLOCK;
        const payoff = this.eclipsePayoff(ranks.length);
        const cost = this.rulerXyzKeep(ranks[0]) + this.rulerXyzKeep(ranks[1]);
        return payoff * 65 >= cost ? 405 + Math.min(payoff * 12, 72) - cost / 4 : BLOCK;
      }
      case C.chasma: return sevens.length >= 2 && !this.onBoard(c.code) ? this.hasFoeCard ? 430 : 374 : BLOCK;
      case C.fission: return sevens.length >= 2 && !this.onBoard(c.code) ? 415 : BLOCK;
      case C.volo: return sevens.length >= 2 && !this.onBoard(c.code) ? this.foeFace ? 420 : 371 : BLOCK;
      case C.bigEye: return this.foeFace && sevens.length >= 2 ? 444 : BLOCK;
      case C.dracossack: return this.hasFoeCard && sevens.length >= 2 ? 397 : BLOCK;
      case C.hope: return !this.onBoard(c.code) && spare.filter(x => level(x) === 8).length >= 2 ? 416 : BLOCK;
      case C.muddymudragon:
        return this.muddyMaterials(spare).length ? this.foes.some(x => this.foeDragon(x)) ? 450 :
          this.setBack(C.prologue) || this.foeFace ? 367 : 402 : BLOCK;
      case C.bident: return this.battlePlan && !this.onBoard(c.code) && this.grave.some(fireDragon) ? 407 : BLOCK;
      case C.transcendent: return this.battlePlan && !this.lockOnline && !this.onBoard(c.code) ? 387 : BLOCK;
      case C.baronne: case C.abyss: case C.crystalWing: case C.omega: case C.chengying:
        return !this.onBoard(c.code) && spare.length >= 2 ? 392 : BLOCK;
      case C.ancientFairy: return (this.held(C.maiden) || this.held(C.whelp) || this.opponents.some(x => x.location === SZ && x.sequence === 5)) &&
        spare.length >= 2 ? 337 : BLOCK;
      case C.accel: return !this.onBoard(c.code) && spare.length >= 2 && this.extra(C.spiritDragon) &&
        this.inGrave(C.blueEyes) ? 302 : BLOCK;
      case C.azureStorm: case C.doomed: case C.condemned: case C.chaosWings: case C.trishula: case C.coral:
        return spare.length >= 2 && (!this.battlePlan || this.s.phase === MP2) &&
          this.opponents.some(x => x.location === MZ || c.code === C.azureStorm && x.location === SZ) ? 308 : BLOCK;
      case C.borrelsword: {
        const effects = spare.filter(x => typed(x, EFFECT));
        const linkFour = effects.length >= 4 || effects.length === 3 &&
          effects.some(x => typed(x, LINK) && (x.link ?? PRINTED[x.code]?.[1]) === 2);
        return this.s.turn > 1 && linkFour && !this.lockOnline ? 330 : BLOCK;
      }
      case C.typhon: {
        const highest = Math.max(...this.board.filter(face).map(atk));
        const materials = this.board.filter(x => face(x) && !typed(x, TOKEN) && (disabled(x) || !BOSSES.has(x.code)));
        const alternate = materials.some(x => atk(x) === highest);
        const pair = materials.filter(x => level(x) === 12 && !typed(x, XYZ | LINK)).length >= 2;
        return this.s.turn > 1 && this.foeFace && (alternate || pair) ? 257 : BLOCK;
      }
      case C.clockwork: return !this.onBoard(c.code) && this.inGrave(C.blueEyes) && !this.onBoard(C.spiritLink) &&
        spare.some(x => x.race === 32 && !typed(x, LINK) && (x.baseAttack ?? PRINTED[x.code]?.[2] ?? atk(x)) <= 1000) ? 285 : BLOCK;
      case C.chidori: return this.s.turn > 1 && spare.length >= 2 ? 264 : BLOCK;
      default: return BLOCK;
    }
  }

  private muddyMaterials(pool: readonly Card[]) {
    if (!this.extra(C.dragonDestroyer) || this.dragonOnly || this.onBoard(C.dragonDestroyer)) return [];
    const eligible = pool.filter(c => live(c) && level(c) > 0 && !BOSSES.has(c.code));
    const groups: Card[][] = [];
    for (const tuner of eligible.filter(c => typed(c, TUNER))) {
      const others = eligible.filter(c => !typed(c, TUNER));
      for (let mask = 1; mask < 1 << others.length; mask++) {
        const group = [tuner, ...others.filter((_, i) => mask & 1 << i)];
        if (group.reduce((sum, c) => sum + level(c), 0) === 6 &&
          this.board.some(c => live(c) && dragon(c) && !BOSSES.has(c.code) &&
            !group.some(material => sameCard(c, material)))) groups.push(group);
      }
    }
    return groups;
  }

  private isRankSeven(c: Card) { return typed(c, XYZ) && (c.rank ?? level(c)) === 7; }

  private rulerXyzKeep(c: Card) {
    if (!live(c) || !c.overlays?.length) return 0;
    if (c.code === C.fission && !this.usedEffect(c.code, 1) && !this.m.dominusLock) return 105;
    return c.code === C.chasma && !this.usedEffect(c.code, 1) ? 65 : 25;
  }

  private eclipsePayoff(ranks: number) {
    const attributes = new Set([...this.grave, ...this.banished].filter(c => BIG_RULERS.has(c.code)).map(c => c.attribute));
    return this.foes.filter(c => attributes.has(c.attribute)).length * 2 +
      this.foeGrave.filter(c => attributes.has(c.attribute)).length +
      Number(attributes.size === 4 && ranks >= 2) * 4;
  }

  private crimsonTarget() {
    return [...this.board, ...this.foes].find(c => c.code !== C.crimson && face(c) && typed(c, SYNCHRO) &&
      level(c) >= 7 && this.deck.extra.some(code => this.extra(code) && code !== C.crimson &&
        PRINTED[code]?.[1] === level(c) && PRINTED[code]?.[0] & SYNCHRO && PRINTED[code]?.[4] === DRAGON));
  }

  private usedEffect(code: number, index: number) { return this.m.usedEffects.has(code * 16 + index); }
  private wantsDragonMaterial() { return (this.accessible(C.prologue) || this.inGrave(C.memories)) && !this.graveDragon; }

  private setCard(c: Card) {
    if (!SETTABLE.has(c.code) || this.backrow.filter(x => x.sequence < 5).length >= 4 &&
        ![C.prologue, C.trapTrick, C.trueLight].some(code => code === c.code)) return BLOCK;
    if (this.setBack(c.code) && c.code !== C.imperm) return BLOCK;
    switch (c.code) {
      case C.prologue: return this.canCradle ? 280 : BLOCK;
      case C.trapTrick: return !this.accessible(C.prologue) && this.canCradle && this.remaining(C.prologue) >= 2 ? 264 :
        this.remaining(C.imperm) >= 2 || this.remaining(C.memories) >= 2 ? 117 : BLOCK;
      case C.memories: return this.busterInDeck && this.hand.some(x => BUSTER.has(x.code) && x.code !== C.memories && x.code !== C.prologue) ? 194 : BLOCK;
      case C.dna: return !this.deck.extra.includes(C.busterDragon) || !this.accessible(C.prologue) ? 158 : 86;
      case C.imperm: return this.board.length || this.backrow.length ? 157 : BLOCK;
      case C.fusion: return this.fusionReady || [...this.hand, ...this.board].some(exactBlader) ? 179 : BLOCK;
      case C.trueLight: return !this.faceBack(c.code) ? 178 : BLOCK;
      case C.majesty: return this.held(C.blueEyes) || this.inGrave(C.blueEyes) || this.onBoard(C.blueEyes) ? 161 : BLOCK;
      case C.destructionFlash: return this.onBoard(C.dragonDestroyer) ? 181 : BLOCK;
      case C.kaimen: return this.s.phase === MP2 || this.s.turn === 1 && this.hand.some(fireDragon) ? 98 : BLOCK;
      default: return 114;
    }
  }

  private handTrap(c: Card) {
    if ((isDrawTax(c.code) || c.code === GENERIC_CODES.droll) &&
        !guardHandTrapPhase(c.code, this.ownTurn, this.s.phase, this.end)) return BLOCK;
    const rival = this.rival;
    const monster = (rival?.location ?? 0) === MZ || !!(rival && PRINTED[rival.card]);
    const negated = rival && publicFieldEffectAlreadyNegated(rival, this.cards);
    switch (c.code) {
      case C.maxx: return !this.ownTurn && !this.end && !this.m.ownDrawTax &&
        (this.s.phase <= MP1 || rival && publicEffectSpecialSummons(rival)) &&
        (this.threat || this.s.phase <= 2 || this.m.summons[1]) ? 397 : BLOCK;
      case C.fuwalos: return !this.m.ownDrawTax && (this.s.phase <= 2 || this.s.phase === MP1 && this.threat > 0) ? 372 : BLOCK;
      case C.ash: return this.threat >= 65 || rival && (isDrawTax(rival.card) ||
        !this.ownTurn && this.s.phase === MP1 && this.m.recentSummon?.controller === 1 &&
        this.m.recentSummon.code === rival.card && this.m.summons[1] <= 2 && this.threat > 0) ? 437 : BLOCK;
      case C.veiler: case C.imperm: return rival && monster && rival.location === MZ && !negated && this.threat > 0 &&
        this.foes.some(x => x.code === rival.card && live(x) && publicMonsterTargetable(x, this.context)) &&
        (c.code === C.imperm || !this.ownTurn) ? 423 : BLOCK;
      case C.dominus: {
        const conflicts = !this.m.dominusLock && [...this.hand, ...this.board, ...this.grave].some(x =>
          (BUSTER.has(x.code) || TENPAI.has(x.code) || BIG_RULERS.has(x.code) || SMALL_RULERS.has(x.code) ||
            x.code === C.busterDragon) && typed(x, MONSTER) && !!((x.attribute ?? 0) & DOMINUS_ATTRIBUTES));
        return this.threat >= 60 && (c.location !== HAND || !conflicts) ? 417 : BLOCK;
      }
      default: return this.threat >= 90 ? 400 : BLOCK;
    }
  }

  private taxCost(location: number) {
    const taxes = this.m.drawTaxes;
    return Number(taxes.has(C.maxx)) +
      Number((location === DECK || location === EXTRA) && taxes.has(DRAW_HAND_TRAPS.fuwalos)) +
      Number(location === HAND && taxes.has(DRAW_HAND_TRAPS.purulia)) +
      Number((location === GY || location === BANISHED) && taxes.has(DRAW_HAND_TRAPS.nyalus));
  }

  private taxedSummon(score: number, locations: number[], essential = false) {
    if (score <= 0 || !this.ownTurn || !locations.length || essential) return score;
    const draws = Math.min(...locations.map(loc => this.taxCost(loc)));
    if (!draws) return score;
    if (this.lockOnline || this.setBack(C.prologue) && this.graveDragon && this.canCradle ||
      this.battlePlan && this.lethal) return BLOCK;
    return score - 100 * draws;
  }

  private activate(c: Card, desc: number): number {
    const score = this.rawActivation(c, desc);
    if (score <= 0 || !this.m.drawTaxes.size) return score;
    const i = effect(c.code, desc);
    const price = (...zones: number[]) => this.taxedSummon(score, zones);
    switch (c.code) {
      case C.whelp: return c.location === GY ? price(GY) : i === 0 ? price(HAND) : score;
      case C.prologue: case C.memories: case C.fusion: return score;
      case C.busterDragon: return i === 1 ? score : price(GY);
      case C.sage: return c.location === HAND ? price(DECK) : score;
      case C.protectorEyes: return price(HAND);
      case C.priest: case C.reborn: case C.rumble: return price(GY);
      case C.artillery: return c.location === GY ? price(GY) : this.foes.some(x => this.artilleryTarget(x, false) > 260) ? score :
        price(DECK, ...this.hand.filter(dragon).map(() => HAND));
      case C.bident: return this.battlePlan && this.lethal && c.location === GY ? score : price(GY);
      case C.transcendent: return c.location === GY && !this.battlePlan ? price(GY) : score;
      case C.spiritLink: return i === 2 ? price(...[...this.hand, ...this.grave].filter(x => x.code === C.blueEyes).map(x => x.location)) : score;
      case C.spiritDragon: return i === 0 ? score : price(EXTRA);
      case C.maiden: return i === 1 || i === 2 ? price(c.location) : score;
      case C.lode: return c.location === SZ && face(c) ? price(...[
        ...(this.blueEyesFromDeck() ? [DECK] : []), ...(this.held(C.blueEyes) ? [HAND] : []),
        ...(this.inGrave(C.blueEyes) ? [GY] : []),
      ]) : score;
      case C.kaimen: return this.battlePhase ? price(HAND) : score;
      case C.chundra:
        if (i === 1 && this.battlePlan && this.lethal) return score;
        return i === 0 && c.location === HAND ? price(HAND) : i === 1 ? price(DECK) : price(EXTRA);
      case C.paidra: return i === 1 ? price(EXTRA) : score;
      case C.fadra: return price(i === 0 ? GY : EXTRA);
      case C.pisty: return price(...[...this.grave, ...this.banished].filter(dragon).map(x => x.location));
      case C.guardragon: return c.location === HAND || !face(c) ? price(GY) : score;
      case C.majesty: return c.location === GY ? price(HAND) : score;
      case C.trueLight: return i === 1 ? price(...[...this.hand, ...this.grave].filter(x => x.code === C.blueEyes).map(x => x.location)) : score;
      case C.dracossack: return i === 0 ? price(0) : score;
      case C.chasma: return i === 1 ? price(...[...this.grave, ...this.banished].filter(x => BIG_RULERS.has(x.code)).map(x => x.location)) :
        price(DECK);
      case C.fission: return i === 1 ? score :
        price(...[...this.grave, ...this.banished].filter(x => SMALL_RULERS.has(x.code)).map(x => x.location));
      case C.lightRuler: return i === 1 && c.location === GY ? price(GY) : score;
      case C.darkRuler: return price(c.location === GY ? GY : BANISHED);
      case C.clockwork: return price(GY);
      case C.oneForOne: case C.spheres: return c.code === C.oneForOne || c.location === GY ? price(DECK) : score;
      case C.muddymudragon: case C.ultimateFusion: return price(EXTRA);
      case C.redox: return i === 2 ? price(GY) : i <= 0 ? price(c.location) : score;
      default:
        if (BIG_RULERS.has(c.code) && i <= 0) return price(c.location);
        if (SMALL_RULERS.has(c.code)) return price(DECK);
        return score;
    }
  }

  private rawActivation(c: Card, desc: number): number {
    if ((c.location === MZ || c.location === SZ) && disabled(c)) return BLOCK;
    const i = effect(c.code, desc);
    const enemy = this.rival;
    if (this.m.dominusLock && typed(c, MONSTER) && ((c.attribute ?? 0) & DOMINUS_ATTRIBUTES) ||
      c.location === SZ && this.m.impermColumns.has(c.sequence) ||
      c.location === MZ && this.m.specialEffectsLock && (this.m.specialSummoned.has(slot(c)) || typed(c, LINK | XYZ | SYNCHRO | FUSION)))
      return BLOCK;
    if (GENERIC_HANDTRAPS.has(c.code) || c.code === C.dominus) return this.handTrap(c);
    const generic = guardGenericEffectYn(c.code, desc,
      { hasFoeFaceUpMonster: this.foeFace, hasFoeAnyCard: this.hasFoeCard, foeGyLength: this.foeGrave.length });
    if (generic === false && !(c.code === C.sp && i === 1)) return BLOCK;
    switch (c.code) {
      case C.whelp:
        if (c.location === GY) return this.board.some(exactBlader) && !this.onBoard(C.dragonBuster) &&
          (this.extra(C.busterDragon) || this.extra(C.guardian) || this.extra(C.spiritDragon)) ? 329 : BLOCK;
        if (i === 0) return (this.held(C.blader) || this.grave.some(exactBlader)) &&
          (this.held(C.dragonBuster) || this.held(C.fusion) || this.onBoard(C.busterDragon) ||
            this.accessible(C.prologue) || this.board.some(x => SWORDS.has(x.code)) || this.s.turn > 1 && atk(c) < 1000)
          ? 348 : BLOCK;
        return !this.m.searchLocked ? 559 : BLOCK;
      case C.trapTrick: return this.onBoard(C.busterDragon) || this.setBack(C.prologue) ?
        (!this.ownTurn && this.threat >= 80 && this.remaining(C.imperm) >= 2 ? 386 : BLOCK) :
        this.canCradle && this.remaining(C.prologue) >= 2 && (!this.ownTurn || this.lockThreatened || this.graveDragon) ? 562 : BLOCK;
      case C.prologue:
        if (c.location === GY) return this.lockThreatened || enemy && this.threat >= 80 && this.lockOnline ? 473 : BLOCK;
        if (!this.canCradle || this.onBoard(C.busterDragon) || this.m.chain.some(x => x.card === c.code && !x.resolved)) return BLOCK;
        return !this.ownTurn || this.lockThreatened || this.onBoard(C.dragonDestroyer) ||
          this.graveDragon && (this.remaining(C.memories) > 0 || this.inGrave(C.memories)) ? 590 : BLOCK;
      case C.memories:
        if (c.location === GY) {
          if (!this.canMemories || this.onBoard(C.dragonDestroyer)) return BLOCK;
          return this.onBoard(C.busterDragon) || this.faceBack(C.dna) || this.m.cradlePending ||
            this.foes.some(x => this.foeDragon(x)) || !this.ownTurn && this.threat >= 60 || this.ownTurn && this.s.turn > 1 && this.foes.length ? 582 : BLOCK;
        }
        return this.busterInDeck && !this.board.some(bladerMonster) &&
          (!this.canCradle || this.held(C.dragonBuster) || this.inGrave(C.dragonBuster)) ? 369 : BLOCK;
      case C.busterDragon:
        if (i === 1) return !this.ownTurn && this.board.some(x => live(x) && bladerMonster(x)) &&
          ((!this.extraLock && this.inGrave(C.dragonBuster)) || !this.faceBack(C.wizardBuster) &&
            this.inGrave(C.wizardBuster) && (this.foeGrave.length > 0 || this.end) ||
            this.inGrave(C.robotBuster) && this.opponents.some(x => x.location === SZ && face(x))) ? 573 : BLOCK;
        return !this.board.some(bladerMonster) && this.graveBlader &&
          (!this.canMemories || !this.inGrave(C.memories) || this.grave.filter(exactBlader).length > 1) ? 455 : BLOCK;
      case C.guardian:
        if (i === 1) return this.ownTurn && this.battlePhase && this.foes.length === 0 &&
          this.board.some(x => bladerMonster(x) && atk(x) > 0 && !this.m.attacked.has(slot(x))) ? 740 : BLOCK;
        return 523;
      case C.dragonBuster: case C.wizardBuster: case C.robotBuster:
        if (c.location === SZ) {
          if (c.code === C.dragonBuster && this.extraLock) return BLOCK;
          return c.code !== C.dragonBuster && i !== 0 && !this.lockOnline && !this.foeGrave.length &&
            this.grave.some(x => x.code === C.whelp || x.code === C.dragonBuster) ? 301 : BLOCK;
        }
        return this.board.some(x => live(x) && exactBlader(x)) && !this.faceBack(c.code) ?
          c.code === C.dragonBuster ? 577 : 319 : BLOCK;
      case C.retrainedBlader: return i === 1 ? this.foes.length >= 2 && this.backrow.some(x => x.code && x.code !== C.dragonBuster &&
        this.foes.some(y => x.race === y.race)) ? 407 : BLOCK : 390;
      case C.fusion:
        if (c.location === GY) return !this.held(c.code) && this.hand.length >= 2 &&
          [...this.hand, ...this.board].some(exactBlader) && (this.enemyFusionFood || this.board.some(dragon)) ? 323 : BLOCK;
        return this.fusionReady && (this.enemyFusionFood || this.onBoard(C.busterDragon) || this.faceBack(C.dna) || this.foes.some(dragon)) ?
          (this.enemyFusionFood ? 565 : 495) : BLOCK;
      case C.dna: return !this.faceBack(c.code) && !this.onBoard(C.busterDragon) &&
        (this.onBoard(C.dragonDestroyer) || this.held(C.fusion) || this.setBack(C.fusion) ||
         this.canMemories && this.inGrave(C.memories)) ? 490 : BLOCK;
      case C.emblem: return !this.m.searchLocked && !this.held(C.blader) && (this.held(C.fusion) || this.held(C.dragonBuster) ||
        this.onBoard(C.guardian) || this.onBoard(C.whelp) || !this.busterInDeck && !this.accessible(C.prologue)) ? 371 : BLOCK;
      case C.guardragon: return c.location === HAND || !face(c) ? (this.grave.some(x => dragon(x) && level(x) <= 4) ? 412 : BLOCK) :
        this.onBoard(C.pisty) && [...this.grave, ...this.banished].some(dragon) ? 315 : BLOCK;
      case C.pisty: return this.grave.some(dragon) || this.banished.some(dragon) ? 384 : BLOCK;
      case C.destructionFlash: return c.location === GY ? this.lockThreatened ? 495 : BLOCK :
        this.onBoard(C.dragonDestroyer) && this.foes.length ? 495 : BLOCK;
      case C.karma: return this.foeGrave.some(x => typed(x, MONSTER)) || c.location === GY && this.hand.length > 1 ? 291 : BLOCK;
      case C.summoning:
        if (i === 2 || c.location === GY) return this.board.some(x => live(x) && dragon(x) && typed(x, SYNCHRO)) ? 581 : BLOCK;
        if (i === 1) return !this.m.searchLocked && this.hand.length > 0 && [...TENPAI].some(code => this.remaining(code) > 0) ? 491 : BLOCK;
        return this.battlePlan ? 553 : 373;
      case C.kaimen:
        if (this.battlePlan && this.s.phase <= MP1 && (this.held(C.paidra) || this.onBoard(C.paidra) ||
            this.onBoard(C.chundra)) && !this.lockThreatened) return BLOCK;
        if (this.ownTurn && this.battlePhase) return 568;
        return !this.m.searchLocked && !this.held(C.paidra) && !this.onBoard(C.paidra) && this.remaining(C.paidra) > 0 ? 474 :
          this.ownTurn && !this.m.normal && this.hand.some(fireDragon) ? 379 : BLOCK;
      case C.paidra: case C.chundra: case C.fadra:
        return this.tenpaiEffect(c, i, desc);
      case LINKURIBOH: return !this.ownTurn && this.battlePhase ? 420 : BLOCK;
      case C.bident:
        if (c.location === GY) return 569;
        return this.grave.some(fireDragon) && (!this.onBoard(C.busterDragon) || this.lockOnline || this.battlePlan) ? 544 : BLOCK;
      case C.transcendent:
        if (c.location === GY) return 579;
        return !this.lockOnline && (this.foes.length > 0 || this.board.some(x => !typed(x, LINK) && !((x.position ?? ATTACK) & ATTACK))) ? 506 : BLOCK;
      case C.maiden:
        if (i === 0) return !this.faceBack(C.trueLight) && !this.m.used.has(C.trueLight) &&
          (this.remaining(C.trueLight) > 0 || this.held(C.trueLight) || this.inGrave(C.trueLight)) ? 521 : BLOCK;
        return i === 1 || i === 2 ? 548 : BLOCK;
      case C.prayers:
        if (c.location === GY || i === 1) return this.onBoard(C.blueEyes) && this.extra(C.blueEyesUltimate) &&
          (this.held(C.ultimateFusion) || this.setBack(C.ultimateFusion) || this.battlePlan) ? 333 : BLOCK;
        return !this.m.searchLocked && this.hand.some(x => x.code !== c.code) ? 510 : BLOCK;
      case C.sage:
        if (c.location === HAND) return this.blueEyesFromDeck() && this.board.some(x => this.sageTarget(x) > 0) ? 454 : BLOCK;
        return !this.m.searchLocked ? 523 : BLOCK;
      case C.protectorEyes: return this.held(C.blueEyes) || this.hand.some(x => BLUE_TUNERS.has(x.code) && x.code !== c.code) ? 477 : BLOCK;
      case C.priest: return i === 1 ? this.grave.some(x => x.code === C.blueEyes) && this.board.some(x => this.sageTarget(x) > 0) ? 389 : BLOCK :
        this.grave.some(x => level(x) === 1 && x.attribute === LIGHT && typed(x, TUNER)) ? 480 : BLOCK;
      case C.trueLight:
        if (c.location === GY || i === 3) return 600;
        if (this.lockThreatened && !this.ownTurn && c.location === SZ && !face(c)) return BLOCK;
        return this.held(C.blueEyes) || this.inGrave(C.blueEyes) || this.remaining(C.prayers) ||
          this.remaining(C.ultimateFusion) || this.remaining(C.majesty) ? 507 : BLOCK;
      case C.spiritLink: return i === 2 ? (this.inGrave(C.blueEyes) || this.held(C.blueEyes)) &&
        (!this.onBoard(C.blueEyes) || this.extra(C.dragonDestroyer) && this.spareBlader && this.accessible(C.fusion)) ? 493 : BLOCK :
        this.remaining(C.mausoleum) && !this.m.searchLocked ? 519 : BLOCK;
      case C.spiritDragon:
        if (i === 0) return enemy?.location === GY && this.threat > 0 ? 565 : BLOCK;
        return this.extra(C.ultimateSpirit) && (this.lockThreatened || this.end && !this.ownTurn &&
          this.onBoard(C.crimson) && this.extraSynchros().some(code => PRINTED[code]?.[1] === 12)) ? 515 :
          this.extra(C.azureStorm) && this.lockThreatened && this.opponents.some(x => x.location === SZ) ? 477 : BLOCK;
      case C.crimson: return i === 1 ? this.crimsonTarget() ? 574 : BLOCK : this.remaining(C.rumble) && !this.m.searchLocked ? 513 : BLOCK;
      case C.ultimateSpirit: return i === 1 ? this.threat > 0 ? 559 : BLOCK : 508;
      case C.azureStorm: return i === 0 ? this.opponents.some(x => x.location === SZ) ? 470 : BLOCK : 351;
      case C.rumble: return c.location === GY ? this.lockThreatened || this.battlePhase ? 448 : BLOCK :
        this.grave.some(x => typed(x, TUNER) || dragon(x) && typed(x, SYNCHRO) && [7, 8].includes(level(x))) &&
        (!this.ownTurn || this.onBoard(C.spiritLink) || this.onBoard(C.blueEyes) || this.m.normal) ? 400 : BLOCK;
      case C.mausoleum:
        if (i === 0) return this.hand.some(x => BLUE_TUNERS.has(x.code)) ? 463 : BLOCK;
        if (c.location === GY) return this.remaining(C.blueEyes) && !this.held(C.blueEyes) && !this.m.searchLocked ? 305 : BLOCK;
        return this.remaining(C.blueEyes) && !this.inGrave(C.blueEyes) ? 453 : !face(c) || c.location === HAND ? 382 : BLOCK;
      case C.majesty:
        if (c.location === GY) return this.ritualTargets().length ? 443 : BLOCK;
        return this.hasFoeCard && (this.held(C.blueEyes) || this.inGrave(C.blueEyes) || this.onBoard(C.blueEyes)) ? 467 : BLOCK;
      case C.ultimateFusion: return this.ultimateFusionScore();
      case C.dragonMaster: return i === 0 ? this.threat > 0 ? 568 : BLOCK : 545;
      case C.heavenlySaviour: return this.threat > 0 && this.extraSynchros().length >= 1 ? 432 : BLOCK;
      case C.beryl: return i === 1 ? !this.inGrave(C.blueEyes) && this.remaining(C.blueEyes) > 0 &&
        this.ownTurn && (this.onBoard(C.spiritLink) || this.faceBack(C.trueLight)) ? 448 : BLOCK : 513;
      case C.lode:
        if (c.location === HAND || !face(c)) return 486;
        if (this.onBoard(C.blueEyes) || !(this.blueEyesFromDeck() || this.held(C.blueEyes) || this.inGrave(C.blueEyes)))
          return BLOCK;
        if (this.ownTurn && (this.onBoard(C.spiritLink) || this.onBoard(C.spiritDragon) || this.onBoard(C.ultimateSpirit) ||
          !this.m.normal && (this.held(C.whelp) || this.held(C.sage) || this.held(C.maiden)))) return BLOCK;
        return 468;
      case C.drillbeam: return (c.location === GY ? this.foeFace : this.opponents.some(x => this.drillbeamTarget(x))) &&
        (this.threat > 0 || this.ownTurn && !this.lockOnline) ? 428 : BLOCK;
      case C.muddymudragon: return this.extra(C.dragonDestroyer) && !this.dragonOnly &&
        this.board.some(x => dragon(x) && x.code !== c.code && !BOSSES.has(x.code)) && !this.onBoard(C.dragonDestroyer) ? 468 : BLOCK;
      case C.chasma:
        if (i === 1) return [...this.grave, ...this.banished].some(x => BIG_RULERS.has(x.code)) ? 552 : BLOCK;
        return this.hasFoeCard && this.remaining(C.blaster) ? 473 : this.ownTurn && (this.remaining(C.tidal) || this.remaining(C.redox)) ? 387 : BLOCK;
      case C.fission: return i === 1 ? this.threat > 0 && enemy && this.effectType(enemy) !== MONSTER ? 566 : BLOCK : 516;
      case C.eclipse: return this.eclipsePayoff(2) > 0 ? 522 : 258;
      case C.volo: case C.bigEye: return this.foeFace ? 469 : BLOCK;
      case C.dracossack: return i === 0 ? this.board.filter(x => x.sequence < 5).length <= 3 ? 426 : BLOCK : this.hasFoeCard ? 450 : BLOCK;
      case C.armedFive: case C.armedSeven:
        if (c.location === GY) return 518;
        return c.code === C.armedFive && this.remaining(C.armedSeven) ? 470 : c.code === C.armedSeven &&
          this.grave.some(x => x.code === C.pile || x.code === C.artillery) ? 377 : BLOCK;
      case C.pile: return c.location === HAND ? 423 : this.remaining(C.artillery) && !this.inGrave(C.artillery) &&
        (this.s.turn === 1 || this.attacksLeft.length <= 1) ? 391 : BLOCK;
      case C.artillery:
        return c.location === GY ? this.board.some(x => this.artilleryTarget(x, true) > 0) ? 420 : BLOCK :
          c.location === MZ && this.ownTurn && this.hand.length &&
          [...this.foes, ...this.board].some(x => this.artilleryTarget(x, false) > 0) ? 388 : BLOCK;
      case C.redRose: case C.roxrose: case C.knightArmed: return c.location === GY ? 350 : 340;
      case C.ravine: return this.ravineScore(c, i);
      case C.spheres: return c.location === GY ? 519 :
        this.hasFoeCard && (!this.ownTurn || this.threat > 0) && (this.foeFace || this.lockThreatened) ? 432 : BLOCK;
      case C.ip: return !this.ownTurn && this.extra(C.sp) && !this.m.declinedSummons.has(C.ip) &&
        this.canLinkAroundBoss(C.sp, [c]) &&
        this.summon(printed({ code: C.sp, location: EXTRA, controller: 0, sequence: 0 })) > 0 ? 453 : BLOCK;
      case C.sp:
        if (i === 1) {
          const allies = this.board.filter(x => this.faceUpTargetable(x));
          const opposing = this.foes.some(x => this.faceUpTargetable(x) &&
            this.removal(x, H.banish, true) >= 45);
          const savesAlly = allies.some(x => enemy?.targets.some(t => slot(t) === slot(x)) ||
            enemy?.card === 12580477 && this.keep(x) >= 100);
          return this.threat > 0 && allies.length > 0 && (opposing || allies.length >= 2 && savesAlly) ? 465 : BLOCK;
        }
        if (i !== 0) return BLOCK;
        if (this.ownTurn && this.s.turn > 1 && this.s.phase < MP2 && this.lethal) return BLOCK;
        if (this.ownTurn && this.s.turn > 1 && this.s.phase < MP2 && !this.foes.length &&
          this.attacksLeft.some(x => this.damage(x) > 0) &&
          !this.opponents.some(x => x.location === SZ && this.removal(x, H.banish, true) >= 85)) return BLOCK;
        return [...this.opponents, ...this.foeGrave].some(x => this.removal(x, H.banish, true) > 0) ? 465 : BLOCK;
      case C.baronne: case C.abyss: case C.crystalWing: case C.hope: case C.chengying:
        return this.bossEffect(c, i);
      case C.omega: return c.location === MZ && (!this.ownTurn && this.s.phase <= MP1 || this.lockThreatened) ? 373 : BLOCK;
      case C.ancientFairy: return this.ownTurn && this.s.phase === MP1 &&
        (this.s.turn === 1 || !this.battlePlan && this.attacksLeft.length === 0) ? 391 : BLOCK;
      case C.accel: return i === 0 && this.grave.some(x => typed(x, TUNER) && level(x) <= 2) || this.lockThreatened ? 463 : BLOCK;
      case C.doomed: case C.condemned: case C.trishula: case C.typhon: case C.coral: case C.chaosWings:
        return this.foeFace || c.location === GY ? 347 : BLOCK;
      case C.borrelsword: return i === 0 && this.battlePhase && this.m.attacked.has(slot(c)) && this.foeFace || i === 1 && this.battlePhase ? 490 : BLOCK;
      case C.chidori: return c.location === GY && this.grave.some(x => x.code !== c.code && typed(x, SYNCHRO)) ? 420 : BLOCK;
      case C.clockwork: return this.inGrave(C.blueEyes) || this.inGrave(C.maiden) ? 409 : BLOCK;
      case C.oneForOne: return this.hand.some(x => x.code !== c.code && typed(x, MONSTER)) &&
        (this.remaining(C.whelp) || this.remaining(C.maiden) || this.remaining(C.sage)) ? 479 : BLOCK;
      case C.shrine: case C.burial: return this.busterInDeck && !this.graveBlader || !this.graveDragon ||
        this.blueEyesFromDeck() || [...BIG_RULERS].some(code => this.remaining(code) > 0) ? 413 : BLOCK;
      case C.reborn: return [...this.grave, ...this.foeGrave].some(x => this.revive(x, c.code) >= 187) ? 425 : BLOCK;
      case C.consonance: return !this.m.usedProsperity && !this.m.searchLocked && this.hand.some(x => dragon(x) && typed(x, TUNER) && atk(x) <= 1000 &&
        (x.code !== C.whelp || this.m.normal || this.hand.filter(y => y.code === x.code).length > 1 || this.accessible(C.prologue))) ? 365 : BLOCK;
      case C.extravagance: return Math.max(this.extravagance(3), this.extravagance(6)) > 0 ? 610 : BLOCK;
      case C.prosperity: {
        const reserve = this.own.filter(x => x.location === EXTRA && this.extraCost(x) > 0).length;
        const configured = this.deck.extra.filter(code => this.extraCost(printed({ code, controller: 0, location: EXTRA, sequence: 0 })) > 0).length;
        return !this.m.searchLocked && !this.m.usedProsperity && !(this.battlePlan && this.board.some(fireDragon)) &&
          (reserve >= 3 || !this.own.some(x => x.location === EXTRA) && configured >= 3) ? 350 : BLOCK;
      }
      case C.pot: case C.graceful: return !this.m.searchLocked ? 603 : BLOCK;
      case C.sacredSword: return !this.m.searchLocked && this.hand.some(x => level(x) === 7 && BIG_RULERS.has(x.code)) ? 444 : BLOCK;
      case C.calledBy:
        return this.calledRevival(c) || enemy && this.threat > 0 && this.foeGrave.some(x => x.code === enemy.card && typed(x, MONSTER))
          ? 558 : BLOCK;
      case C.crossout: return enemy && this.remaining(enemy.card) && this.threat > 0 ? 555 : BLOCK;
      case C.cylinder: return !this.ownTurn && this.battlePhase ? 470 : BLOCK;
      default: return this.rulerEffect(c, i);
    }
  }

  private tenpaiEffect(c: Card, i: number, description: number): number {
    if (c.code === C.paidra && (i === 0 || i === -1 && !description)) return !this.m.searchLocked ? 546 : BLOCK;
    if (c.code === C.chundra && i === 0 && c.location === HAND) return this.battlePlan ? 493 : 347;
    if (c.code === C.chundra && i === 1) return this.battlePhase ? 570 : BLOCK;
    if (c.code === C.fadra && i === 0) return this.grave.some(fireDragon) ? 538 : BLOCK;
    if (!this.battlePhase) return BLOCK;
    if (this.m.chain.some(x => x.owner === 0 && !x.disabled && !x.resolved && TENPAI.has(x.card) &&
      (x.effect === 2 || x.card === C.paidra && x.description === 50091196 * 16 + 1))) return BLOCK;
    const fireBoard = this.board.filter(x => fireDragon(x) && live(x));
    const wantBident = this.extra(C.bident) && fireBoard.some(x => level(x) === 4 && typed(x, TUNER)) &&
      fireBoard.some(x => level(x) === 3 && !typed(x, TUNER));
    const wantTranscendent = this.extra(C.transcendent) && !this.lockOnline && this.onBoard(C.bident) &&
      fireBoard.some(x => level(x) === 3 && !typed(x, TUNER));
    if (!wantBident && !wantTranscendent && !this.lockThreatened) return BLOCK;
    if (!this.ownTurn) return this.foeFace || this.lockThreatened ? 484 : BLOCK;
    const fresh = fireBoard.some(x => this.safeAttack(x) && ((x.position ?? ATTACK) & ATTACK) && !this.m.attacked.has(slot(x)));
    if (fresh && !this.lockThreatened) return BLOCK;
    return wantTranscendent ? 550 : 525;
  }

  private rulerEffect(c: Card, i: number) {
    if (BIG_RULERS.has(c.code)) {
      if (i === 3) return this.m.searchLocked ? BLOCK : 515;
      if (i === 1) return 65;
      if (i === 2) {
        if (c.code === C.blaster) return this.hasFoeCard ? 453 : BLOCK;
        if (c.code === C.tidal) return !this.graveBlader && this.busterInDeck || this.remaining(C.artillery) || !this.graveDragon ? 438 : BLOCK;
        if (c.code === C.redox) return this.grave.some(x => this.revive(x, c.code) >= 230) ? 445 : BLOCK;
        return this.m.searchLocked ? BLOCK : 417;
      }
      return [...this.hand, ...this.grave].filter(x => !sameCard(x, c) && (dragon(x) || x.attribute === c.attribute) &&
        this.banishCost(x, c.code) > 0).length >= 2 ? 434 : BLOCK;
    }
    const big = SMALL_TO_BIG.get(c.code);
    if (big) return this.remaining(big) > 0 && this.hand.some(x => !sameCard(x, c) &&
      (dragon(x) || x.attribute === c.attribute) && this.discard(x, c.code) > 0) ? 471 : BLOCK;
    if (c.code === C.lightRuler || c.code === C.darkRuler) {
      if (c.location === GY) return this.inGrave(c.code === C.lightRuler ? C.chasma : C.fission) &&
        this.grave.some(x => !sameCard(x, c) && (dragon(x) || x.attribute === c.attribute) && this.banishCost(x, c.code) > 0) ? 446 : BLOCK;
      return c.code === C.lightRuler ? !this.m.searchLocked && [...BIG_RULERS, ...SMALL_RULERS].filter(code => this.remaining(code) > 0).length >= 2 ? 489 : BLOCK :
        new Set(this.banished.filter(x => BIG_RULERS.has(x.code) && face(x)).map(x => x.attribute)).size >= 2 ? 480 : BLOCK;
    }
    return BLOCK;
  }

  private effectType(e: PublicEffect) {
    const liveCard = this.cards.find(c => c.controller === e.owner && c.code === e.card &&
      c.location === e.location && (e.sequence === undefined || c.sequence === e.sequence));
    if (liveCard?.type) return liveCard.type & 7;
    if (PRINTED[e.card] || e.location === MZ) return MONSTER;
    if (e.location === SZ) return SPELL;
    return undefined;
  }

  private bossEffect(c: Card, i: number) {
    if (c.code === C.baronne) return i === 0 ? this.hasFoeCard ? 441 : BLOCK :
      i === 1 ? this.threat > 0 ? 570 : BLOCK :
      this.grave.some(x => x.code === C.busterDragon && !this.onBoard(C.busterDragon)) && this.onBoard(C.dragonDestroyer) ? 449 : BLOCK;
    if (c.code === C.abyss) return i === 0 ? this.threat > 0 && this.foeFace ? 554 : BLOCK : 498;
    if (c.code === C.hope) return i === 0 ? this.threat > 0 ? 563 : BLOCK : this.battlePhase && !this.ownTurn ? 461 : BLOCK;
    if (c.code === C.crystalWing) return this.rival && this.effectType(this.rival) === MONSTER && this.threat > 0 ? 564 : BLOCK;
    return (this.hasFoeCard || this.foeGrave.length > 0) ? 457 : this.lockThreatened ? 407 : BLOCK;
  }

  private ravineScore(c: Card, i: number) {
    if (!face(c) || c.location === HAND) return this.hand.some(x => !sameCard(x, c) && this.discard(x, c.code) > 0) ? 382 : BLOCK;
    if (i === 1) return BLOCK;
    return this.hand.some(x => this.discard(x, c.code) > 0) && (this.remaining(C.whelp) > 0 && !this.graveDragon ||
      this.remaining(C.dragonBuster) > 0 && !this.inGrave(C.dragonBuster) && !this.extraLock ||
      this.blueEyesFromDeck() || [...BIG_RULERS, C.artillery, C.paidra, C.chundra, C.fadra].some(code => this.remaining(code) > 0)) ? 403 : BLOCK;
  }

  private calledRevival(c: Card, lowerOnly = false) {
    const sourceIndex = this.m.chain.findIndex(link => link.index === this.m.solving);
    const top = this.m.chain.at(-1);
    const chains = lowerOnly && sourceIndex >= 0 ? this.m.chain.slice(0, sourceIndex) :
      lowerOnly && top?.owner === 0 && top.card === C.calledBy ? this.m.chain.slice(0, -1) : this.m.chain;
    if (chains.at(-1)?.disabled) return;
    return calledRevivalTargetInstance(c, { ...this.context, chains });
  }

  private ritualTargets() {
    const levels = [...this.hand, ...this.board].filter(x => x.code === C.blueEyes && level(x) > 0 && x.releasable !== false).map(level);
    const totals = new Set([0]);
    for (const lv of levels) for (const total of [...totals]) totals.add(total + lv);
    return this.hand.filter(x => typed(x, 0x80) && typed(x, MONSTER) && totals.has(level(x)));
  }

  private blueEyesFromDeck() { return this.remaining(C.blueEyes) > 0; }
  private extraSynchros() { return [...new Set(this.deck.extra)].filter(code => this.extra(code) && PRINTED[code]?.[0] & SYNCHRO); }
  private ultimateFusionScore() {
    const eyes = [...this.hand, ...this.board, ...this.grave].filter(x => x.code === C.blueEyes).length;
    const ultimate = [...this.board, ...this.grave].some(x => x.code === C.blueEyesUltimate);
    const chaos = [...this.hand, ...this.board, ...this.grave].some(x => x.code === C.dragonChaos);
    if (this.extra(C.dragonMaster) && chaos && (eyes >= 3 || ultimate)) return 564;
    return this.extra(C.blueEyesUltimate) && eyes >= 3 && this.hasFoeCard && this.s.turn > 1 ? 438 : BLOCK;
  }

  private keep(c: Card): number {
    if (c.controller !== 0) return 0;
    if (c.location === MZ && BOSSES.has(c.code) && live(c)) return 345;
    if (c.code === C.dragonBuster && c.location === SZ && face(c)) return 400;
    if (c.code === C.prologue && this.canCradle) return 305;
    if (c.code === C.memories && this.extra(C.dragonDestroyer)) return 242;
    if (exactBlader(c) || c.code === C.retrainedBlader) return 204 + Number(this.grave.filter(exactBlader).length <= 1) * 55;
    if (c.code === C.whelp) return this.accessible(C.prologue) || this.m.normal ? 99 : 253;
    if (SWORDS.has(c.code)) return c.code === C.dragonBuster && !this.extraLock ? 207 : 100;
    if (c.code === C.blueEyes) return this.inGrave(C.blueEyes) && c.location !== GY ? 121 : 225;
    if (BLUE_TUNERS.has(c.code)) return c.code === C.maiden ? 248 : 179;
    if (TENPAI.has(c.code)) return this.battlePlan ? 255 + Number(c.code === C.chundra && !this.onBoard(C.chundra)) * 30 : 152;
    if (SANGEN.has(c.code)) return this.battlePlan ? 263 : 154;
    if (GENERIC_HANDTRAPS.has(c.code) || SETTABLE.has(c.code)) return 157;
    if (BIG_RULERS.has(c.code) || SMALL_RULERS.has(c.code)) return 133;
    return (typed(c, TOKEN) ? 5 : 65) + atk(c) / 45;
  }

  private discard(c: Card, source: number): number {
    if (c.code === C.memories && !this.inGrave(C.memories) && this.extra(C.dragonDestroyer)) return 485;
    if (c.code === C.blader && !this.graveBlader && this.extra(C.dragonDestroyer)) return 463;
    if (c.code === C.retrainedBlader && !this.graveBlader && this.extra(C.dragonDestroyer)) return 470;
    if (c.code === C.dragonBuster && !this.inGrave(C.dragonBuster) && (this.accessible(C.prologue) || this.onBoard(C.busterDragon))) return 438;
    if (c.code === C.blueEyes && !this.inGrave(C.blueEyes) && (this.faceBack(C.trueLight) || this.extra(C.spiritLink) || this.held(C.mausoleum))) return 451;
    if (c.code === C.artillery || BIG_RULERS.has(c.code) || c.code === C.retrainedBlader) return 301;
    if (source === C.summoning && TENPAI.has(c.code) && this.hand.some(x => x.code === c.code && !sameCard(x, c))) return 324;
    if (TENPAI.has(c.code) && this.onBoard(C.fadra) && !this.m.used.has(C.fadra)) return 292;
    if (c.code === C.prologue && this.canCradle && this.hand.filter(x => x.code === c.code).length === 1) return -220;
    const duplicate = this.hand.some(x => x.code === c.code && !sameCard(x, c));
    return 183 - this.keep(c) + (duplicate ? 105 : 0);
  }

  private banishCost(c: Card, source: number): number {
    if (c.code === C.prologue || c.code === C.memories || exactBlader(c) || c.code === C.retrainedBlader ||
        c.code === C.whelp && this.inGrave(C.memories) && this.grave.filter(dragon).length <= 1 ||
        c.code === C.dragonBuster && !this.extraLock && (this.deck.main.includes(C.prologue) || this.onBoard(C.busterDragon))) return -900;
    if (BIG_RULERS.has(c.code)) return c.code === source ? -80 : (this.m.used.has(c.code) ? 231 : 364) + Number(c.location === GY) * 20;
    if (c.code === C.blueEyes && !this.onBoard(C.blueEyes) || c.code === C.artillery && !this.m.used.has(c.code)) return -170;
    if (SMALL_RULERS.has(c.code)) return c.code === C.darkRuler || c.code === C.lightRuler ? 161 : 312;
    return (c.location === GY ? 252 : 181) - this.keep(c) * 0.6;
  }

  private extravagance(cost: number) {
    if (this.m.searchLocked || this.m.usedProsperity) return BLOCK;
    const shown = this.own.filter(c => c.location === EXTRA && c.code);
    const copies = new Map([...new Set(this.deck.extra)].map(code => [code,
      shown.length ? shown.filter(c => c.code === code).length : this.remaining(code, true)]));
    const total = [...copies.values()].reduce((sum, n) => sum + n, 0);
    if (cost > total) return BLOCK;
    const lossProbability = (code: number) => {
      const count = copies.get(code) ?? 0;
      if (!count || count > cost) return 0;
      let probability = 1;
      for (let i = 0; i < count; i++) probability *= (cost - i) / (total - i);
      return probability;
    };
    const liveFusion = this.extra(C.dragonDestroyer) && !this.onBoard(C.dragonDestroyer);
    const liveCradle = this.extra(C.busterDragon) && !this.inGrave(C.busterDragon) && !this.onBoard(C.busterDragon);
    const risk = Number(liveFusion) * lossProbability(C.dragonDestroyer) +
      Number(liveCradle) * lossProbability(C.busterDragon);
    const supply = this.canCradle || this.canMemories || this.fusionReady;
    return cost / 3 * (supply && !this.lockOnline ? 85 : 55) - risk * 370;
  }

  private extraCost(c: Card): number {
    if (c.code === C.busterDragon || c.code === C.dragonDestroyer || c.code === C.spiritDragon ||
        c.code === C.spiritLink || c.code === C.ultimateSpirit || c.code === C.bident || c.code === C.transcendent ||
        c.code === C.chasma || c.code === C.fission || c.code === C.spheres) return -420;
    if (c.code === C.dragonMaster || c.code === C.blueEyesUltimate || c.code === C.crimson || c.code === C.guardian) return -210;
    return 140 - this.keep(c) / 5 + Number(PASSIVE_TURN_ONE.has(c.code)) * 75;
  }

  private revive(c: Card, source: number): number {
    if (c.code === C.dragonDestroyer) return -300;
    if (source === C.spheres && c.controller === 0 && c.location === DECK) {
      if (c.code === C.paidra && !this.m.used.has(c.code) && [...SANGEN].some(code => this.remaining(code) > 0)) return 449;
      if (c.code === C.blueEyes && this.inGrave(C.maiden)) return 451;
      if (c.code === C.whelp && this.setBack(C.prologue)) return 316;
    }
    if (c.code === C.blueEyes) return this.inGrave(C.maiden) || this.board.some(x => level(x) === 1 && typed(x, TUNER)) ? 478 : 301;
    if (exactBlader(c) || c.code === C.retrainedBlader) return this.board.some(bladerMonster) ? 187 :
      this.onBoard(C.busterDragon) || this.held(C.dragonBuster) || this.held(C.fusion) ? 456 :
      this.inGrave(C.memories) ? 86 : 298;
    if (c.code === C.busterDragon) return this.onBoard(C.dragonDestroyer) || this.graveBlader ? 492 : 252;
    if (c.code === C.spiritDragon || c.code === C.ultimateSpirit) return 445;
    if (c.code === C.maiden && this.onBoard(C.blueEyes)) return 447;
    if (c.code === C.chundra) return this.battlePlan ? 437 + Number(!this.m.used.has(c.code)) * 34 : 260;
    if (c.code === C.paidra) return !this.m.used.has(c.code) && [...SANGEN].some(code => this.remaining(code) > 0) ? 452 : 327;
    if (c.code === C.fadra) return this.grave.some(x => fireDragon(x) && !sameCard(x, c)) && !this.m.used.has(c.code) ? 440 : 306;
    if (BIG_RULERS.has(c.code)) return 354 + atk(c) / 100;
    if (c.code === C.chasma || c.code === C.fission) return 417;
    if (c.code === C.whelp) return this.graveBlader || this.setBack(C.prologue) || this.onBoard(C.blueEyes) ? 350 : 183;
    return 115 + atk(c) / 28 + Number(BOSSES.has(c.code)) * 170 + Number(typed(c, TUNER) && this.board.some(x => level(x) >= 5)) * 79;
  }

  private mill(c: Card, source: number) {
    if (source === C.prologue) {
      if (c.code === C.memories && !this.inGrave(C.memories) && this.extra(C.dragonDestroyer)) return 600;
      if (exactBlader(c) || c.code === C.retrainedBlader) return this.m.cradleSent ? (c.code === C.retrainedBlader ? 489 : 486) : 325;
      if (c.code === C.dragonBuster && !this.extraLock && !this.inGrave(c.code)) return 510;
      if (c.code === C.whelp && !this.graveDragon) return 502;
    }
    if (c.code === C.memories && this.extra(C.dragonDestroyer) && !this.inGrave(C.memories)) return 532;
    if ((exactBlader(c) || c.code === C.retrainedBlader) && !this.graveBlader) return 515;
    if (c.code === C.dragonBuster && !this.extraLock && !this.inGrave(c.code) &&
        (this.onBoard(C.busterDragon) || this.accessible(C.prologue))) return 528;
    if (source === C.chasma && BIG_RULERS.has(c.code)) {
      if (c.code === C.blaster && this.hasFoeCard) return 549;
      if (c.code === C.redox && this.grave.some(x => this.revive(x, source) >= 250)) return 492;
      if (c.code === C.tidal) return 469;
      if (c.code === C.tempest && !this.m.searchLocked) return 430;
    }
    if (c.code === C.blueEyes && !this.inGrave(C.blueEyes)) return 497;
    if (c.code === C.paidra && this.onBoard(C.fadra) && !this.m.used.has(C.paidra)) return 472;
    if (c.code === C.chundra && this.grave.some(x => x.code === C.fadra) && this.battlePlan) return 467;
    if (c.code === C.whelp && !this.graveDragon && this.extra(C.dragonDestroyer)) return 465;
    if (c.code === C.artillery && !this.inGrave(c.code)) return 450;
    if (c.code === C.prologue && this.remaining(c.code) <= 1) return -360;
    if (BIG_RULERS.has(c.code)) return 360 + atk(c) / 100;
    if (c.code === C.maiden) return 365;
    return 210 - this.keep(c) / 4;
  }

  private search(c: Card, source: number) {
    if (source === C.whelp || source === C.trapTrick) {
      if (c.code === C.prologue) return this.wantsCradle ? 570 : 166;
      if (c.code === C.memories) return this.extra(C.dragonDestroyer) && !this.accessible(C.memories) && !this.inGrave(C.memories) ? 505 : 304;
      if (c.code === C.dragonBuster) return !this.extraLock && !this.held(c.code) ? 477 : 222;
      if (c.code === C.fusion) return this.fusionReady ? 526 : this.spareBlader ? 406 : 310;
      if (c.code === C.imperm) return 406;
      if (c.code === C.dna) return 375;
    }
    if (source === C.summoning || source === C.kaimen || source === C.paidra) {
      if (c.code === C.summoning) return this.accessible(c.code) ? 185 : this.battlePlan && this.s.phase === MP1 ? 570 : 436;
      if (c.code === C.kaimen) return this.accessible(c.code) ? 240 : this.battlePhase || !this.battlePlan ? 551 : 500;
      if (c.code === C.paidra) return !this.held(c.code) && !this.onBoard(c.code) && (!this.m.normal || this.battlePhase) ? 537 : 282;
      if (c.code === C.chundra) return !this.held(c.code) && !this.onBoard(c.code) ?
        (this.board.some(fireDragon) || this.held(C.paidra) || this.battlePhase ? 556 : 505) : 260;
      if (c.code === C.fadra) return !this.held(c.code) && !this.onBoard(c.code) && this.grave.some(fireDragon) ? 534 : 315;
    }
    if (source === C.sage || source === C.priest || source === C.prayers || source === C.trueLight) {
      if (c.code === C.maiden) return !this.held(c.code) && !this.inGrave(c.code) && !this.onBoard(c.code) && !this.faceBack(C.trueLight) ? 561 : 376;
      if (c.code === C.sage) return !this.held(c.code) && !this.m.normal ? 536 : 411;
      if (c.code === C.mausoleum) return !this.accessible(c.code) ? 448 + Number(this.m.normal && this.hand.some(x => BLUE_TUNERS.has(x.code))) * 97 : 252;
      if (c.code === C.prayers) return !this.accessible(c.code) && this.hand.length >= 1 ? 520 : 334;
      if (c.code === C.majesty) return this.held(C.blueEyes) || this.inGrave(C.blueEyes) || this.onBoard(C.blueEyes) ? 492 : 415;
      if (c.code === C.trueLight) return !this.accessible(c.code) ? 465 : 254;
      if (c.code === C.ultimateFusion) return this.ultimateFusionScore() > 0 ? 568 : 371;
    }
    if (source === C.beryl || source === C.lode) {
      if (c.code === C.lode) return !this.accessible(c.code) ? 553 : 290;
      if (c.code === C.drillbeam) return !this.accessible(c.code) ? 506 : 260;
      if (c.code === C.beryl) return !this.held(c.code) && !this.m.normal ? 523 : 403;
    }
    if (BIG_RULERS.has(source) || source === C.lightRuler || source === C.pile || source === C.armedSeven || source === C.fission) {
      if (BIG_RULERS.has(c.code)) return this.held(c.code) || this.onBoard(c.code) ? 296 :
        c.code === C.blaster && this.hasFoeCard ? 529 : c.code === C.tempest ? 495 : 461;
      if (SMALL_TO_BIG.has(c.code)) return this.remaining(SMALL_TO_BIG.get(c.code)!) && !this.held(c.code) ? 502 : 294;
      if (c.code === C.pile) return !this.held(c.code) && this.hand.some(x => dragon(x) && (x.attribute === 8 || level(x) >= 7)) ? 513 : 370;
    }
    if (source === C.prosperity) {
      if (c.code === C.prologue && this.wantsCradle) return 558;
      if (c.code === C.whelp && this.wantsCradle && !this.m.normal && !this.held(C.whelp)) return 550;
      if (this.battlePlan && [C.paidra, C.kaimen, C.summoning].some(code => c.code === code) &&
          !this.hand.some(x => x.code === C.paidra || SANGEN.has(x.code))) return 580;
      if (c.code === C.sage && !this.m.normal && !this.held(c.code)) return 510;
    }
    return this.keep(c) + (!this.held(c.code) ? 80 : 0);
  }

  private removal(c: Card, hint: number, targeted = false) {
    if (c.controller === 0) return -120 - this.keep(c);
    if (c.location === GY) return publicGraveRemovalValue(c, { ...this.context, mode: 'banish' });
    const mode = hint === H.destroy ? 'destroy' : hint === H.bounce ? 'return' : hint === H.send ? 'send' : 'banish';
    return publicFieldRemovalValue(c, undefined, { ...this.context, mode, targeted });
  }

  private faceUpTargetable(c: Card) {
    return face(c) && c.targetable !== false && publicMonsterTargetable(c, this.context);
  }

  private drillbeamTarget(c: Card) {
    return c.controller === 1 && (c.location === SZ || c.location === MZ) && this.faceUpTargetable(c) &&
      (typed(c, TRAP_MONSTER) || !disabled(c) && (c.location === SZ || typed(c, EFFECT) || !!(PRINTED[c.code]?.[0] & EFFECT)));
  }

  private canLinkAroundBoss(code: number, required: readonly Card[] = []): boolean {
    if (!this.board.some(c => c.sequence >= 5 && LOCK_BOSSES.has(c.code))) return true;
    const rating = code === LINKURIBOH ? 1 : PRINTED[code]?.[1];
    if (!rating) return false;
    const minimum = code === C.borrelsword ? 3 : rating;
    const pool = this.board.filter(c => {
      if (!face(c) || BOSSES.has(c.code)) return false;
      if (code === C.sp || code === C.borrelsword) return typed(c, EFFECT);
      if (code === C.ip) return !typed(c, LINK);
      if (code === C.spheres) return dragon(c);
      if (code === C.pisty || code === C.spiritLink) return level(c) >= 1 && level(c) <= 4 && !typed(c, LINK | XYZ) &&
        (dragon(c) || code === C.spiritLink && c.race === 2);
      if (code === C.clockwork) return c.race === 32 && !typed(c, LINK) && (c.baseAttack ?? PRINTED[c.code]?.[2] ?? atk(c)) <= 1000;
      return code === LINKURIBOH ? level(c) === 1 && !typed(c, LINK | XYZ) : code === C.guardian;
    });
    const monsters = this.cards.filter(c => c.location === MZ);
    // The protected boss stays in our Extra Monster Zone, so the Link needs an open pointed main zone.
    const opensMainZone = (materials: readonly Card[]) => {
      const remaining = monsters.filter(c => !materials.some(m => sameCard(m, c)));
      return remaining.some(c => {
        if (!face(c) || !typed(c, LINK)) return false;
        const arrows = c.linkMarker ?? PRINTED[c.code]?.[3] ?? 0;
        const x = c.sequence < 5 ? (c.controller === 0 ? c.sequence : 4 - c.sequence) :
          ((c.sequence === 5) === (c.controller === 0) ? 1 : 3);
        const toward = c.sequence >= 5 ? (c.controller === 0 ? [1, 2, 4] : [256, 128, 64]) :
          c.controller === 0 ? [8, 0, 32] : [];
        return toward.some((bit, i) => {
          const sequence = x + i - 1;
          return !!(arrows & bit) && sequence >= 0 && sequence < 5 &&
            !remaining.some(m => m.controller === 0 && m.sequence === sequence);
        });
      });
    };
    const search = (start: number, materials: Card[], ratings: ReadonlySet<number>): boolean => {
      if (materials.length >= minimum && ratings.has(rating) &&
          required.every(c => materials.some(m => sameCard(c, m))) && opensMainZone(materials)) return true;
      if (materials.length === rating) return false;
      return pool.slice(start).some((c, i) => {
        const link = typed(c, LINK) ? c.link ?? PRINTED[c.code]?.[1] ?? 1 : 1;
        const next = new Set([...ratings].flatMap(n => [n + 1, n + link]).filter(n => n <= rating));
        return next.size > 0 && search(start + i + 1, [...materials, c], next);
      });
    };
    return search(0, [], new Set([0]));
  }

  private spTargets(pool: Card[], min: number) {
    const first = this.m.spFirstTarget;
    const threat = this.m.chain.findLast(e => e.owner === 1 && !e.disabled && !e.resolved);
    const targets = rank(pool, c => {
      if (c.location !== MZ || !this.faceUpTargetable(c) || first && sameCard(c, first)) return BLOCK;
      if (c.controller === 1) return this.removal(c, H.banish, true) +
        publicRemovalInterruptionValue(c, { ...this.context, mode: 'banish', targeted: true });
      if (threat?.targets.some(t => slot(c) === slot(t))) return 1000;
      return c.code === C.sp ? 800 : 300 - this.keep(c);
    }).filter(x => x.score > BLOCK);
    const friendly = targets.filter(x => x.item.controller === 0);
    const enemy = targets.find(x => x.item.controller === 1);
    // The Lua procedure offers our monsters first, then both fields without the first target.
    const second = min === 1 && (first !== undefined || enemy !== undefined);
    const picks = min === 2 ? [friendly[0], enemy ?? friendly[1]] : [second ? enemy ?? friendly[0] : friendly[0]];
    if (picks.some(x => !x)) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'Decline S:P temporary banish · no legal targets', C.sp);
      this.fail('S:P temporary banish lacks legal targets');
    }
    this.m.spFirstTarget = min === 1 && !second ? picks[0].item : undefined;
    return this.emit({ indices: picks.map(x => x.index) }, 'S:P temporary banish', picks[0].item.code);
  }

  private sageTarget(c: Card) {
    if (c.controller !== 0 || c.location !== MZ || !typed(c, MONSTER) || BOSSES.has(c.code)) return -350;
    if (c.code === C.maiden && !this.m.used.has(c.code)) return 550;
    if (c.code === C.whelp) return 449;
    if (c.code === C.spiritLink) return 375;
    return 200 - this.keep(c);
  }

  private artilleryUpgrade(c: Card) {
    return [...new Set([...this.deck.main, ...this.hand.map(x => x.code)])].some(code => {
      const candidate = printed({ code, location: DECK, controller: 0, sequence: 0 });
      return dragon(candidate) && level(candidate) === (PRINTED[c.code]?.[1] ?? level(c)) + 2 &&
        (this.remaining(code) > 0 || this.held(code));
    });
  }

  private artilleryTarget(c: Card, fromGrave: boolean) {
    if (c.location !== MZ || !face(c) || c.destructible === false) return BLOCK;
    if (c.controller === 1) {
      const gain = this.removal(c, H.destroy, true);
      return !fromGrave && atk(c) <= 2400 && gain > 0 ? gain + 260 : BLOCK;
    }
    if (BOSSES.has(c.code) || c.code === C.artillery || c.code === C.chundra && this.battlePlan) return BLOCK;
    if (fromGrave) return dragon(c) ? 185 - this.keep(c) : BLOCK;
    if (atk(c) > 2400) return BLOCK;
    return this.artilleryUpgrade(c) ? 305 - this.keep(c) : BLOCK;
  }

  private material(c: Card, source: Source, hint: number, selected: readonly Card[]): number {
    const src = source.code;
    if (src === C.ip && this.m.intent?.kind === 'summon')
      return this.ipMaterials()?.some(x => sameCard(x, c)) ? 400 - this.keep(c) : BLOCK;
    if (src === C.muddymudragon && (hint === H.synchro || this.m.intent?.kind === 'summon'))
      return this.muddyMaterials(this.board).some(group => [...selected, c].every(x =>
        group.some(y => sameCard(x, y)))) ? 400 - this.keep(c) : BLOCK;
    if (src === C.majesty && (c.location === HAND || c.location === MZ))
      return c.code === C.blueEyes ? 500 - this.keep(c) + Number(c.location === HAND) * 90 : BLOCK;
    if (src === C.eclipse && c.location === MZ)
      return this.isRankSeven(c) ? 500 - this.rulerXyzKeep(c) : BLOCK;
    const fusion = FUSION_SOURCES.has(src) || hint === H.fusion;
    if (fusion) {
      if (c.controller === 1) return src === C.fusion && this.foeDragon(c) && publicOpponentFusionMaterial(c) ?
        520 + this.removal(c, H.send) : BLOCK;
      if (src === C.ultimateFusion) {
        if (c.code === C.dragonChaos) return 600;
        if (c.code === C.blueEyesUltimate) return this.m.fusionResult === C.dragonMaster ? 565 : 420;
        return c.code === C.blueEyes ? 490 + Number(c.location === GY) * 90 - Number(c.location === MZ) * 70 : BLOCK;
      }
      if (src === C.muddymudragon && c.code === src) return 675;
      if (exactBlader(c)) return 590 + Number(c.code === C.retrainedBlader) * 9;
      if (dragon(c)) {
        if (c.code === C.dragonBuster && this.onBoard(C.busterDragon) && !this.extraLock) return -600;
        return 355 - this.keep(c) + Number(c.code === C.whelp && c.location === GY) * 100;
      }
      return BLOCK;
    }
    if (c.controller !== 0) return c.location === MZ ? 312 + this.removal(c, H.send) : BLOCK;
    if (BOSSES.has(c.code) && live(c)) return -670 - this.keep(c);
    if (c.code === C.whelp) return 487 + Number(!this.graveDragon && this.accessible(C.prologue)) * 125;
    if (c.code === C.pisty || c.code === C.spiritLink) return 600;
    if (c.code === C.bident && (src === C.transcendent || TENPAI.has(src))) return 517;
    if (typed(c, TOKEN)) return 461;
    if (c.code === C.dragonBuster && c.location === SZ) return -950;
    if (exactBlader(c) && this.extra(C.busterDragon) && !this.onBoard(C.busterDragon) &&
        (src === C.busterDragon || this.accessible(C.prologue))) return 457;
    if (TENPAI.has(c.code)) {
      const spent = this.m.attacked.has(slot(c));
      return 295 + Number(spent) * 155 + Number(this.m.used.has(c.code)) * 41 - Number(c.code === C.chundra && !spent) * 47;
    }
    if (c.code === C.blueEyes && src === C.spiritDragon) return 490;
    if (c.code === C.maiden && this.inGrave(C.blueEyes)) return 440;
    if (BIG_RULERS.has(c.code)) return 410 - atk(c) / 100 + Number(this.m.used.has(c.code)) * 32;
    if (hint === H.xyz && selected.some(x => level(x) > 0 && level(x) !== level(c))) return -480;
    return 351 - this.keep(c);
  }

  private selectValue(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]): number {
    const src = source.code;
    const i = effect(src, source.description);
    if (source.owner === 1) return c.controller === 0 ? 300 - this.keep(c) : this.removal(c, hint);
    if (material) return this.material(c, source, hint, selected);
    if (src === C.prologue && c.location === DECK) return this.mill(c, src);
    if (src === C.prologue && c.code === C.busterDragon) return 600 + Number(c.location === GY) * 21;
    if (src === C.trapTrick && c.location === DECK) return this.search(c, src);
    if (src === C.busterDragon) {
      if (c.controller === 0 && c.location === GY && SWORDS.has(c.code)) return c.code === C.dragonBuster ? 635 :
        c.code === C.wizardBuster ? 515 : 450;
      if (c.controller === 0 && c.location === MZ && bladerMonster(c)) return c.code === C.dragonDestroyer ? 590 : 550;
    }
    if (src === C.guardian && i === 1 && c.controller === 0 && c.location === MZ) return atk(c);
    if (src === C.guardian && c.location === DECK) return this.mill(c, src);
    if (src === C.maiden && c.code === C.trueLight) return c.location === DECK ? 580 : c.location === GY ? 565 : 550;
    if (src === C.sage && c.controller === 0 && c.location === MZ) return this.sageTarget(c);
    if (src === C.protectorEyes && c.controller === 0 && c.location === MZ && hint === H.send) return this.sageTarget(c);
    if (src === C.trueLight && c.code === C.blueEyes) return 625 + Number(c.location === GY);
    if (src === C.prayers && c.location === EXTRA && hint !== H.summon) return c.code === C.blueEyesUltimate ? 605 :
      c.code === C.spiritDragon || c.code === C.ultimateSpirit ? -355 : 170;
    if (src === C.spiritDragon && c.location === EXTRA) return c.code === C.ultimateSpirit ? 632 :
      c.code === C.crimson && this.board.some(x => x.code === C.ultimateSpirit) ? 648 :
        c.code === C.azureStorm && this.opponents.some(x => x.location === SZ) ? 594 : 275;
    if (src === C.crimson) {
      if (c.location === MZ && c.code !== C.crimson) return level(c) === 12 && this.extra(C.ultimateSpirit) ? 610 :
        c.code === C.spiritDragon && this.extra(C.azureStorm) ? 498 : level(c) * 32;
      if (c.location === EXTRA) return c.code === C.ultimateSpirit ? 621 : c.code === C.spiritDragon ? 606 : 425;
    }
    if (src === C.heavenlySaviour && c.location === EXTRA) return hint === H.send ?
      (c.code === C.accel || c.code === C.ancientFairy ? 502 : this.extraCost(c)) :
      c.code === C.accel || c.code === C.ancientFairy ? 501 : 413;
    if (c.location === EXTRA && FUSION_SOURCES.has(src)) {
      if (c.code === C.dragonDestroyer || c.code === C.dragonMaster) return 616;
      return c.code === C.blueEyesUltimate ? 475 : 80;
    }
    if (src === C.eclipse && (c.location === GY || c.location === BANISHED) && c.controller === 0) {
      const duplicates = selected.some(x => x.attribute === c.attribute);
      return (duplicates ? 112 : 300) + this.foes.filter(x => x.attribute === c.attribute).length * 135 +
        this.foeGrave.filter(x => x.attribute === c.attribute).length * 35 + Number(c.location === BANISHED) * 50;
    }
    if (src === C.fission && SMALL_RULERS.has(c.code) && (c.location === GY || c.location === BANISHED))
      return this.remaining(SMALL_TO_BIG.get(c.code) ?? 0) ? 540 : c.code === C.lightRuler && this.extra(C.chasma) ? 569 : 330;
    if (src === C.calledBy && c.location === GY && c.controller === 1) {
      const target = this.calledRevival({ ...c, code: C.calledBy }, true);
      if (target) return slot(target) === slot(c) && target.code === c.code ? 10000 : BLOCK;
      const rival = [...this.m.chain].reverse().find(x => x.owner === 1 && !x.resolved && !x.disabled);
      if (c.code === rival?.card) return 750 + this.removal(c, H.banish);
    }
    if (src === C.kaimen && c.location === HAND && fireDragon(c)) return this.revive(c, src);
    if (src === C.paidra && c.location === DECK) return this.search(c, src);
    if (src === C.summoning && c.controller === 0 && c.location === MZ &&
        (i === 2 || hint === 551 && dragon(c) && typed(c, SYNCHRO))) return atk(c) + Number(c.code === C.transcendent) * 750;
    if (src === C.artillery && c.location === MZ)
      return this.artilleryTarget(c, i === 0 || this.m.intent?.card.location === GY);
    if (src === C.imperm || src === C.veiler || src === C.abyss) {
      if (c.controller === 1 && c.code === this.rival?.card && c.location === this.rival.location &&
          c.sequence === this.rival.sequence && !disabled(c)) return 770;
    }
    if (src === C.sp && i === 0) return c.controller === 1 ? this.removal(c, H.banish, true) + 500 : BLOCK;
    if (src === C.majesty && c.location === HAND && this.ritualTargets().some(target => sameCard(target, c))) return 600;
    if (src === C.retrainedBlader && c.controller === 1 && c.location === GY && i === 0) return 450 + this.removal(c, H.banish);
    if (src === C.ancientFairy && c.location === HAND) return c.code === C.whelp ? 518 : c.code === C.sage ? 495 : this.revive(c, src);
    if (src === C.ip && c.location === EXTRA) return this.summon(c);
    if (c.location === EXTRA && TENPAI.has(src)) {
      return c.code === C.transcendent && this.onBoard(C.bident) ? 625 : c.code === C.bident ? 602 :
        c.code === C.baronne && !this.battlePlan ? 584 : 220;
    }
    if ((src === C.bident || src === C.transcendent) && c.controller === 0 && c.code === C.summoning && c.location === SZ)
      return this.ownTurn && this.battlePhase && this.board.some(x => dragon(x) && typed(x, SYNCHRO) &&
        live(x) && !this.m.attacked.has(slot(x))) ? 676 : -440;
    const boss = guardBossCostScore(c, src, x => BOSSES.has(x.code) || x.code === C.dragonBuster && x.location === SZ && face(x));
    if (boss !== undefined) return boss;
    if (c.controller === 1) return this.removal(c, hint);
    if (hint === H.discard || c.location === HAND && hint === H.send) return this.discard(c, src);
    if (hint === H.detach || hint === 532 || c.location & OVERLAY) return this.banishCost(c, src) + Number(BIG_RULERS.has(c.code)) * 130;
    if (hint === H.banish && c.location === EXTRA || src === C.prosperity && c.location === EXTRA) return this.extraCost(c);
    if (hint === H.banish || c.location === GY && (BIG_RULERS.has(src) || SMALL_RULERS.has(src)) && hint !== H.summon)
      return this.banishCost(c, src);
    if (hint === H.send) return c.location === DECK ? this.mill(c, src) : 250 - this.keep(c);
    if (hint === H.destroy || hint === H.bounce) return -180 - this.keep(c);
    if (hint === H.equip) return c.code === C.dragonBuster ? 600 : c.location === MZ && bladerMonster(c) ? 550 : this.keep(c);
    if (hint === H.summon || c.location === GY || c.location === BANISHED) {
      if (src === C.oneForOne) {
        if (c.code === C.maiden && !this.faceBack(C.trueLight) && !this.inGrave(C.maiden)) return 560;
        if (c.code === C.whelp) return this.m.normal && this.accessible(C.prologue) ? 550 : 430;
      }
      return this.revive(c, src);
    }
    if (hint === H.reveal && c.code === C.blueEyes) return 560;
    if (c.location === EXTRA) return this.summon(c);
    if (c.location === DECK || hint === H.add || hint === H.set) return this.search(c, src);
    return 200 - this.keep(c);
  }

  private guardBattle(c: Card) {
    // Paidra prevents battle damage, but does not prevent reflected effect damage.
    const normalized = c.disabled && !((c.status ?? 0) & 1) ? { ...c, status: (c.status ?? 0) | 1 } : c;
    return { ...normalized, attack: atk(c), position: c.position ?? ATTACK };
  }

  private reflects(c: Card) {
    return face(c) && !disabled(c) && (REFLECTORS.has(c.code) ||
      c.code === 80453041 && this.opponents.some(x => x.code === 65261141 && x.location === SZ && live(x)));
  }

  private safeTarget(c: Card, target: Card) {
    if (this.reflects(target)) return false;
    const fodder = c.code === C.chundra && !disabled(c) && !this.usedEffect(C.chundra, 1) &&
      !this.foes.some(x => x.code === C.dragonDestroyer && live(x)) &&
      (this.onBoard(C.fadra) || this.remaining(C.fadra) > 0);
    return canSafelyAttackTarget(this.guardBattle(c), [this.guardBattle(target)], x => x) ||
      fireDragon(c) && this.onBoard(C.paidra) && (fodder || this.onBoard(C.fadra) &&
        (c.code === C.fadra && !this.usedEffect(C.fadra, 0) && this.grave.some(fireDragon) ||
          this.m.attacks === 2 && (this.inGrave(C.bident) || this.inGrave(C.transcendent))));
  }

  private safeAttack(c: Card) {
    if (atk(c) <= 0) return false;
    if (!this.m.directLock && c.code !== C.dragonDestroyer && (c.direct || !this.foes.length)) return true;
    return this.foes.some(x => this.safeTarget(c, x));
  }

  private battlePower(c: Card) {
    return !face(c) && !c.code ? 1850 : ((c.position ?? ATTACK) & 12) ? Math.max(0, c.defense ?? 0) : atk(c);
  }

  private damage(c: Card, target?: Card, attack = atk(c)) {
    if (!target && (c.code === C.dragonDestroyer || this.m.directLock)) return 0;
    if (target && (((target.position ?? ATTACK) & 12) && c.code !== C.dragonDestroyer || !target.code || !face(target))) return 0;
    return Math.max(0, Math.floor((attack - (target ? this.battlePower(target) : 0)) / (this.m.damageHalved ? 2 : 1)));
  }

  private battleLoss(c: Card, target: Card) {
    if (this.reflects(target)) return atk(c) + 3900;
    const power = this.battlePower(target);
    return Math.max(0, power - atk(c)) + (power >= atk(c) ? this.keep(c) : 0);
  }

  private targetValue(c: Card, target: Card) {
    if (!this.safeTarget(c, target)) return BLOCK;
    const damage = this.damage(c, target);
    if (damage >= this.s.lp[1]) return 2500 + damage / 100;
    return 125 + publicBattleAttackValue(this.guardBattle(c), this.guardBattle(target), this.context) / 3 +
      damage / 35 + (c.code === C.dragonDestroyer ? 45 : 0);
  }

  private projectedDamage(first?: Card, firstTarget?: Card) {
    const bodies = this.attacksLeft.filter(c => atk(c) > 0);
    const foes = this.foes;
    if (bodies.length > 7 || foes.length > 7) return 0;
    const canRecruit = this.battlePlan && bodies.some(c => c.code === C.chundra && live(c)) &&
      !this.usedEffect(C.chundra, 1) && !this.onBoard(C.fadra) && this.remaining(C.fadra) > 0;
    const recruit = canRecruit ? [...bodies, printed({ code: C.fadra, controller: 0, location: DECK, sequence: 0 })] : bodies;
    const additions = [...recruit];
    if (this.battlePlan) {
      for (const code of [C.bident, C.transcendent]) {
        const copy = this.grave.find(c => c.code === code && ((c.status ?? 0) & 8 || c.status === undefined));
        if (copy && !this.m.tenpaiRevived.has(code)) additions.push(copy);
      }
    }
    const field = this.battlePlan && this.faceBack(C.summoning);
    const memo = new Map<string, number>();
    const start = (1 << bodies.length) - 1;
    const solve = (ready: number, targets: number, attacks: number, added: number, doubled: number, firstStep = false): number => {
      const key = `${ready}:${targets}:${attacks}:${added}:${doubled}`;
      const cached = memo.get(key);
      if (!firstStep && cached !== undefined) return cached;
      let best = 0;
      const occupied = this.board.filter(x => x.sequence < 5).length +
        additions.filter((_, i) => added & 1 << i).length;
      if (attacks >= 3 && occupied < 5) {
        for (let i = recruit.length; i < additions.length; i++) {
          const bit = 1 << i;
          if (added & bit) continue;
          best = Math.max(best, solve(ready | bit, targets, attacks, added | bit, doubled));
          if (!field || doubled >= 0) continue;
          for (const [j, synchro] of additions.entries()) {
            if ((ready | bit) & 1 << j && dragon(synchro) && typed(synchro, SYNCHRO) && live(synchro))
              best = Math.max(best, solve(ready | bit, targets, attacks, added | bit, j));
          }
        }
      }
      for (const [i, attacker] of additions.entries()) {
        if (!(ready & 1 << i) || firstStep && first && !sameCard(first, attacker)) continue;
        const bit = 1 << i;
        const next = ready & ~bit;
        const recruits = canRecruit && attacker.code === C.chundra && occupied < 5 && !(added & 1 << bodies.length);
        const fielded = recruits ? 1 << bodies.length : 0;
        const advance = (remaining: number) =>
          solve(next | fielded, remaining, Math.min(3, attacks + 1), added | fielded, doubled);
        const power = atk(attacker) * (i === doubled ? 2 : 1);
        if ((!firstStep || !firstTarget) && !this.m.directLock && (!targets || attacker.direct && attacker.code !== C.dragonDestroyer))
          best = Math.max(best, this.damage(attacker, undefined, power) + advance(targets));
        const removedBonus = attacker.code === C.dragonDestroyer && (this.onBoard(C.busterDragon) || this.faceBack(C.dna))
          ? foes.filter((c, j) => !(targets & 1 << j) && PRINTED[c.code]?.[4] !== DRAGON).length * 1000 : 0;
        const attack = Math.max(0, power - removedBonus);
        for (const [j, target] of foes.entries()) {
          if (!(targets & 1 << j) || firstStep && firstTarget && !sameCard(firstTarget, target) ||
            !face(target) || this.reflects(target) || attack <= this.battlePower(target) ||
            publicBattleAttackValue(this.guardBattle({ ...attacker, attack }), this.guardBattle(target), this.context) <= 0) continue;
          best = Math.max(best, this.damage(attacker, target, attack) + advance(targets & ~(1 << j)));
        }
      }
      if (!firstStep) memo.set(key, best);
      return best;
    };
    return solve(start, (1 << foes.length) - 1, Math.min(3, this.m.attacks), 0, -1, true);
  }

  private get lethal() { return this.ownTurn && this.s.turn > 1 && this.projectedDamage() >= this.s.lp[1]; }

  private command() {
    if (!this.choices.length) this.fail('missing command choices');
    const forced = this.choices.filter(x => x.card?.forced);
    if (this.p.forced && !forced.length && this.choices.some(x => x.label === L.pass)) this.fail('forced chain offers a pass');
    const score = (o: Choice) => {
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.battle: {
          if (!this.ownTurn || this.s.turn <= 1 || this.s.phase !== MP1) return BLOCK;
          if (this.lethal) return 900;
          if (this.battlePlan && (this.onBoard(C.chundra) || this.accessible(C.kaimen) && this.board.some(fireDragon))) return 394;
          if (this.onBoard(C.guardian) && !this.foes.length && this.board.some(x => bladerMonster(x) && atk(x) > 0)) return 250;
          return this.attacksLeft.some(x => this.safeAttack(x)) ? 235 : BLOCK;
        }
        case L.normal: return this.normalSummon(c ?? this.fail('normal summon lacks a card'));
        case L.special: {
          if (!c) this.fail('special summon lacks a card');
          return this.taxedSummon(this.summon(c), [c.location], c.code === C.dragonDestroyer && this.foeFace);
        }
        case L.activate: case L.chain:
          return this.activate(c ?? this.fail('activation lacks a card'), o.descriptionId ?? c?.description ?? 0);
        case L.setSpell: return this.setCard(c ?? this.fail('backrow set lacks a card'));
        case L.setMonster: return BLOCK;
        case L.repos: return c && this.ownTurn && this.s.turn > 1 && this.s.phase === MP1 &&
          !((c.position ?? ATTACK) & ATTACK) && this.safeAttack(c) ? 272 : BLOCK;
        case L.attack:
          if (!c) this.fail('attack lacks an attacker');
          if (this.m.declinedAttacks.has(slot(c)) || !this.safeAttack(c)) return BLOCK;
          if (this.battlePlan && this.lethal && this.projectedDamage(c) >= this.s.lp[1])
            return 2800 + Number(c.code === C.chundra && !this.usedEffect(c.code, 1)) * 100 + atk(c) / 100;
          if (!this.m.directLock && (c.direct || !this.foes.length)) {
            const damage = this.damage(c);
            if (damage >= this.s.lp[1]) return 3200 + damage / 100;
            if (this.onBoard(C.guardian) && bladerMonster(c) && this.board.some(x => !bladerMonster(x) && this.safeAttack(x))) return 158;
            return 192 + damage / 100 + (c.code === C.chundra && !this.usedEffect(c.code, 1) ? 68 : 0);
          }
          return 173 + Math.max(...this.foes.map(x => this.targetValue(c, x))) -
            atk(c) / 150 + (c.code === C.chundra && !this.usedEffect(c.code, 1) ? 65 : 0);
        default: this.fail(`unrecognized native command ${o.label}`);
      }
    };
    // Validate choices even when an effect is compulsory.
    const ranked = rank(this.choices, score);
    const allowed = forced.length ? ranked.filter(x => x.item.card?.forced) : ranked;
    let best: Choice | undefined = allowed[0]?.item;
    let required = '';
    if (allowed[0]?.score < 0 && !forced.length && !this.p.forced &&
        !(this.p.opcode === 16 && !this.choices.some(x => x.label === L.pass))) {
      best = undefined;
      if (this.p.opcode === 10 && this.ownTurn && this.battlePhase) {
        best = publicRequiredAttack(this.choices, o => {
          const c = this.detail(o.card!);
          return -Math.min(...this.foes.map(t => this.battleLoss(c, t)));
        });
        if (best) required = 'Required attack · minimize loss';
      } else if (this.p.opcode === 11 && this.ownTurn && this.s.turn > 1 && this.s.phase === MP1) {
        best = this.choices.find(x => x.label === L.battle);
        if (best) required = 'Required battle phase';
      }
    }
    if (!best) this.fail('no scored command or legal pass');
    const card = best.card ? this.detail(best.card) : undefined;
    if (card && (best.label === L.activate || best.label === L.chain)) {
      this.m.intent = { kind: 'activate', card, description: best.descriptionId ?? card.description ?? 0 };
      if (card.code === C.sp) this.m.spFirstTarget = undefined;
      if (card.code === C.prologue && card.location === SZ) {
        this.m.cradleSent = 0;
        this.m.cradlePending = true;
      }
    } else if (card && (best.label === L.special || best.label === L.normal)) {
      this.m.intent = { kind: 'summon', card, description: 0 };
      this.m.attacker = undefined;
    } else if (card && best.label === L.attack) {
      this.m.intent = { kind: 'attack', card, description: 0 };
      this.m.attacker = card;
      this.m.hintSource = 0;
    } else if (best.label !== L.pass) {
      this.m.intent = undefined;
      this.m.attacker = undefined;
    }
    const reason = required || (best.label === L.battle && this.lethal ? 'Battle phase · projected lethal' :
      card ? `${best.label} ${name(card.code)}` : best.label);
    return this.emit({ value: best.value }, reason, card?.code);
  }

  private chooseCards() {
    const { p, m } = this;
    if (!p.cards) this.fail('missing native candidates');
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!integer(min, 0, 63) || !integer(max, p.opcode === 20 ? 0 : min, 255) || max > 0 && selected.length > max)
      this.fail('invalid native selection bounds');
    let source = this.source();
    let hint = integer(p.hint) ? p.hint : m.hint;
    const prior = m.pendingMaterial;
    m.pendingMaterial = undefined;
    const continuing = p.opcode === 26 && prior !== undefined && (!source.code || source.code === prior.source.code) &&
      (!hint || hint === prior.hint) && prior.selected.length === selected.length &&
      selected.every(c => prior.selected.some(x => sameCard(x, c)));
    if (continuing) {
      if (!source.code) source = prior.source;
      if (!hint) hint = prior.hint;
    }
    if (p.opcode === 15 && m.attacker && !resolvePromptCardCode(p) && (hint === H.attack || !hint && !source.code) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, m.chain.length, min, max, pool)) {
      const attacker = this.board.find(c => sameCard(c, m.attacker!));
      if (!attacker) this.fail('attack target has no live attacker');
      const best = rank(pool, c => {
        const score = this.targetValue(attacker, c);
        return score > 0 && this.battlePlan && this.projectedDamage(attacker, c) >= this.s.lp[1] ? score + 1000 : score;
      })[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${attacker.code}`, best.item.code);
      if (p.cancelable && !m.declinedAttacks.has(slot(attacker))) {
        m.declinedAttacks.add(slot(attacker));
        return this.emit({ cancel: true }, 'Cancel unsafe attack', attacker.code);
      }
      const least = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
    }
    if (source.owner === 0 && source.code === C.sp && effect(C.sp, source.description) === 0 &&
        expandFieldFirstSelection(p, hint) && !pool.some(c => c.controller === 1 && this.removal(c, H.banish, true) > 0) &&
        this.foeGrave.some(c => this.removal(c, H.banish, true) > 0))
      return this.emit({ cancel: true }, 'Expand S:P banish to opposing graveyard', C.sp);
    const fieldTargets = pool.length > 0 && pool.every(c => c.location === MZ || c.location === SZ);
    if (p.opcode === 15 && source.owner === 0 && source.code === C.drillbeam && (hint === H.faceUp || fieldTargets)) {
      const targets = rank(pool, c => {
        if (!this.drillbeamTarget(c)) return BLOCK;
        const rival = this.rival;
        const interrupt = rival && !rival.disabled && !rival.resolved && rival.card === c.code &&
          rival.location === c.location && rival.sequence === c.sequence;
        return this.removal(c, H.banish, true) + (interrupt ? 400 + this.threat : 0);
      }).filter(x => x.score > BLOCK);
      const best = targets[0];
      if (best && min === 1) return this.emit({ indices: [best.index] }, 'Drillbeam negate and banish', best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Decline Drillbeam · no legal opponent target', C.drillbeam);
      this.fail('Drillbeam lacks a legal opponent target');
    }
    if (p.opcode === 15 && source.owner === 0 && source.code === C.sp && effect(C.sp, source.description) === 1 &&
        (hint === H.banish || fieldTargets) && (min === 1 || min === 2)) return this.spTargets(pool, min);
    const extra = pool.length > 0 && pool.every(x => x.location === EXTRA);
    const anonymousMaterials = p.opcode === 26 && !source.code && !hint && pool.length > 0 &&
      pool.every(c => c.location === MZ && c.controller === 0);
    const linkOrXyz = source.owner === 0 && !extra && (hint === H.link || hint === H.xyz ||
      anonymousMaterials || !hint && fieldTargets && !!(PRINTED[source.code]?.[0] & (LINK | XYZ)));
    const material = linkOrXyz || continuing || p.opcode === 20 || source.owner === 0 && !extra &&
      (MATERIAL_HINTS.has(hint) || isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL_TOGGLE, FUSION_SOURCES) &&
        (FUSION_SOURCES.has(source.code) || m.intent?.kind === 'summon'));
    const knownHint = integer(hint, 500, 534) || integer(hint, 549, 556) || integer(hint, 560, 575);
    if (!source.code && !material && !knownHint) this.fail(`selection has no recognized source or hint ${hint}`);
    const protectedBoss = (c: Card) => c.controller === 0 && c.location === MZ && LOCK_BOSSES.has(c.code) &&
      !(source.code === C.typhon && m.intent?.kind === 'summon' && m.intent.card.code === C.typhon && disabled(c));
    if (linkOrXyz && selected.some(protectedBoss)) this.fail('a protected boss is already selected as material');
    const strict = linkOrXyz || source.code === C.ip && extra;
    const order = rank(pool, c => {
      if (linkOrXyz && protectedBoss(c)) return BLOCK;
      if (p.opcode === 26 && (hint === H.link || !hint && !!(PRINTED[source.code]?.[0] & LINK)) &&
          source.code && source.code !== C.ip && !this.canLinkAroundBoss(source.code, [...selected, c])) return BLOCK;
      return this.selectValue(c, source, hint, material, selected);
    })
      .filter(x => (!strict || x.score > BLOCK) && !selected.some(c => sameCard(c, x.item)));
    const label = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} · hint ${hint || 'none'}`;
    const group = (picks: typeof order) => {
      if (extra && FUSION_SOURCES.has(source.code) && picks[0]) m.fusionResult = picks[0].item.code;
      if (source.code === C.prologue && picks.some(x => x.item.location === DECK)) m.cradleSent = picks[0].item.code;
      return this.emit({ indices: picks.map(x => x.index) }, `${label} · ${picks.map(x => name(x.item.code)).join(', ') || 'zero'}`,
        picks[0]?.item.code ?? source.code);
    };
    const decline = () => {
      if (strict) m.declinedSummons.add(source.code);
      return this.emit({ cancel: true }, `Decline optional ${label}`, source.code);
    };
    const variable = source.code === C.eclipse || source.code === C.heavenlySaviour && hint !== H.send || source.code === C.azureStorm && hint === H.destroy;
    if (p.opcode === 26) {
      const another = variable && order.some(x => x.score > 0) && selected.length < max;
      if (p.finishable && selected.length >= min && !another)
        return this.emit({ cancel: true }, `Finish ${label} · ${selected.length} selected`, source.code);
      const best = order.find(x => x.score > BLOCK);
      if (best && (max === 0 || selected.length < max)) {
        if (material) m.pendingMaterial = { source, hint, selected: [...selected, best.item] };
        return group([best]);
      }
      if (p.cancelable && (strict || selected.length === 0 && order.length)) return decline();
      this.fail(`no legal candidate for ${label}`);
    }
    if (p.opcode === 20) {
      const groups = new Map<number, typeof order>([[0, []]]);
      for (const x of order) {
        const weight = x.item.tribute ?? 1;
        if (!integer(weight, 1, 255)) this.fail('invalid tribute weight');
        for (const [total, picks] of [...groups]) {
          if (picks.length >= max) continue;
          const next = [...picks, x], key = Math.min(min, total + weight), past = groups.get(key);
          if (!past || next.length < past.length || past.length === next.length &&
              next.reduce((n, item) => n + item.score, 0) > past.reduce((n, item) => n + item.score, 0)) groups.set(key, next);
        }
      }
      const best = groups.get(min);
      if (!best) this.fail('no legal tribute combination');
      return group(best);
    }
    let picks = order.slice(0, variable ? Math.max(min, Math.min(max, order.filter(x => x.score > 0).length)) : min);
    if (min === 2 && source.code === C.prologue && pool.every(x => x.location === DECK)) {
      const buster = order.find(x => x.item.code === C.blader || x.item.code === C.retrainedBlader);
      const other = order.find(x => buster && x.index !== buster.index && BUSTER.has(x.item.code));
      if (buster && other) picks = [other, buster];
    }
    if (material && min === 2 && [C.fusion, C.memories, C.muddymudragon, C.dragonDestroyer].some(code => code === source.code)) {
      const blade = order.find(x => x.item.controller === 0 && (exactBlader(x.item) ||
        source.code === C.muddymudragon && x.item.code === C.muddymudragon));
      const food = order.find(x => blade && blade.index !== x.index && x.score > BLOCK &&
        (dragon(x.item) || x.item.controller === 1 && this.foeDragon(x.item)));
      if (blade && food) picks = [blade, food];
    }
    if (picks.length < min) {
      if (strict && p.cancelable) return decline();
      this.fail(`insufficient candidates for ${label}`);
    }
    if (p.cancelable && min > 0 && picks.every(x => x.score <= BLOCK)) return decline();
    return group(picks);
  }

  private yesNo() {
    const source = this.source();
    const code = source.code;
    const i = effect(code, source.description);
    const c = this.p.card ? this.detail(this.p.card) : this.board.find(x => x.code === code) ??
      this.grave.find(x => x.code === code) ?? this.hand.find(x => x.code === code);
    let yes: boolean;
    if (this.p.forced) yes = true;
    else if (this.p.opcode === 30 || this.p.description === 30 || this.p.description === 31) {
      const attacker = this.m.attacker ?? this.board.find(x => this.m.lastAttacker && slot(x) === slot(this.m.lastAttacker));
      if (!attacker) this.fail('battle replay has no known attacker');
      yes = this.safeAttack(this.detail({ ...attacker, direct: this.p.description === 31 }));
      if (!yes) this.m.declinedAttacks.add(slot(attacker));
    }
    else if (this.p.opcode === 12 && c) yes = this.activate(c, source.description) > 0;
    else if (this.p.opcode === 13 && this.p.description === C.typhon * 16)
      yes = this.m.intent?.kind === 'summon' && this.m.intent.card.code === C.typhon;
    else if (this.p.opcode === 13 && code === C.drillbeam && i === 0) {
      // Lua asks during cost payment. Declining the reveal is legal when the field satisfies the cost.
      yes = !this.board.some(card => {
        if (!face(card) || !typed(card, MONSTER) || typed(card, TOKEN)) return false;
        if (typed(card, NORMAL)) return true;
        if (level(card) < 5 || card.setcode === undefined) return false;
        for (let set = BigInt.asUintN(64, BigInt(card.setcode)); set; set >>= 16n) {
          if ((set & 0xfffn) === 0x1b9n) return true;
        }
        return false;
      });
    }
    else if (code === C.kaimen && i === 1) yes = !this.m.searchLocked &&
      (this.battlePhase || !this.hand.some(fireDragon) || !this.m.normal && !this.held(C.paidra) && !this.onBoard(C.paidra));
    else if (code === C.kaimen && i === 2) yes = this.board.filter(x => x.sequence < 5).length < 5 && this.battlePhase;
    else if (code === C.guardian && i === 2) yes = this.hand.some(x => x.code === C.blader || x.code === C.retrainedBlader);
    else if (code === C.bident && i === 2 || code === C.transcendent && i === 3) {
      yes = this.opponents.some(x => x.location === SZ || code === C.transcendent && x.location === MZ) ||
        this.ownTurn && this.battlePhase && this.faceBack(C.summoning) &&
          this.attacksLeft.some(x => dragon(x) && typed(x, SYNCHRO) && live(x) && this.safeAttack(x));
    } else if (code === C.ultimateFusion && i === 0) yes = this.opponents.some(x => (x.location === MZ || x.location === SZ) && face(x));
    else if (code === C.eclipse) yes = this.foes.length > 0 || this.foeGrave.length > 0;
    else if (code === C.volo) yes = this.board.some(x => x.code !== C.volo && ((x.position ?? ATTACK) & ATTACK) && atk(x) > 0);
    else if (code === C.artillery) yes = this.remaining(C.armedSeven) > 0 || this.held(C.armedSeven);
    else if (code === C.guardragon) yes = this.grave.some(x => dragon(x) && level(x) <= 4);
    else if (c && (source.description !== 0 || this.p.opcode === 12)) yes = this.activate(c, source.description) > 0;
    else this.fail(`unrecognized yes/no question ${source.description} for ${name(code)}`);
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(x => x.value === value)) this.fail('yes/no answer is not offered');
    if (this.p.opcode === 12 && yes && c) this.m.intent = { kind: 'activate', card: c, description: source.description };
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${name(code)} · effect ${i}`, code || undefined);
  }

  private option() {
    if (!this.choices.length) this.fail('missing native options');
    const source = this.source().code;
    const scored = this.choices.map(o => {
      if (!/^\d+$/.test(o.label)) this.fail(`invalid native option ${o.label}`);
      const description = artworkDescription(Number(o.label));
      const code = description >= 0x10000 ? description >>> 4 : source;
      const index = effect(code, description);
      if (this.m.intent?.kind === 'summon' && this.faceBack(C.mausoleum)) {
        if (code === C.mausoleum && index === 0) return 585;
        if (description === 1) return 415;
      }
      if (code === C.trueLight && (index === 1 || index === 2)) {
        return index === 1 ? this.onBoard(C.blueEyes) ? 240 : 570 : this.onBoard(C.blueEyes) ? 570 : 410;
      }
      if (code === C.extravagance && (index === 0 || index === 1)) return this.extravagance(index === 0 ? 3 : 6);
      if (code === C.prosperity && (index === 0 || index === 1)) return index === 0 ? 530 : 290;
      if (code === C.ravine && (index === 0 || index === 1)) return index === 1 ? 440 : 260;
      if ((code === C.paidra || code === C.spiritLink) && [1190, 1191, 1153].includes(description)) {
        if (description === 1190) return code === C.paidra && !this.battlePlan && this.s.turn === 1 ? 420 : 543;
        return description === 1153 && !this.battlePlan && this.s.turn === 1 ? 527 : 300;
      }
      if (code === C.guardragon && [1190, 1152].includes(description)) return description === 1152 ? 570 : 260;
      const offered = this.own.find(c => c.code === code && [HAND, MZ, GY, SZ, BANISHED].some(loc => c.location === loc));
      if (offered && index >= 0) return this.activate(offered, description);
      if (this.choices.length === 1) return 0;
      return undefined;
    });
    if (scored.some(x => x === undefined)) this.fail(`unrecognized native option for ${name(source)}: ${this.choices.map(x => x.label).join(', ')}`);
    const best = rank(scored, x => x!)[0];
    return this.emit({ value: this.choices[best.index].value }, `Choose effect option ${this.choices[best.index].label} for ${name(source)}`, source || undefined);
  }

  private places() {
    const pool = this.p.places, count = this.p.count || 1;
    if (!Array.isArray(pool) || !integer(count, 1, pool.length) || pool.some(x => !x || !integer(x.controller, 0, 1) ||
      ![MZ, SZ].some(z => z === x.location) || !integer(x.sequence, 0, x.location === MZ ? 6 : 7)) ||
      new Set(pool.map(slot)).size !== pool.length) this.fail('invalid native zone selection');
    const code = this.source().code;
    const order = rank(pool, x => {
      const center = 8 - Math.abs(2 - x.sequence);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 25 + center;
      if (x.location === MZ) {
        const prefersExtra = code === C.pisty || code === C.spheres || code === C.spiritLink || code === C.guardian;
        return Number(x.controller === 0) * 100 + Number(prefersExtra === (x.sequence >= 5)) * 20 + center;
      }
      const opposite = this.opponents.find(c => c.location === SZ && c.sequence === 4 - x.sequence);
      const column = code === C.imperm ? Number(!!opposite && !face(opposite)) * 20 : Number(!!opposite && !face(opposite)) * -20;
      return Number(x.controller === 0) * 100 + column + center -
        Number(x.controller === 0 && this.m.impermColumns.has(x.sequence)) * 250;
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} zone(s)`);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    if (!this.choices.length || this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const c = this.p.card ? this.detail(this.p.card) : printed({ code, controller: 0, location: MZ, sequence: 0 });
    let pos = publicBattlePosition(c, this.cards, this.ownTurn && this.s.turn > 1 && this.s.phase !== MP2);
    if (code === C.busterDragon || !this.battlePlan && code === C.spiritDragon) pos = DEFENSE;
    if (this.ownTurn && this.s.turn > 1 && (code === C.dragonDestroyer && this.foes.some(x => this.safeTarget(c, x)) ||
        this.battlePlan && fireDragon(c))) pos = ATTACK;
    const value = (pos === ATTACK ? [ATTACK, DEFENSE, 8, 2] : [DEFENSE, ATTACK, 8, 2])
      .find(x => this.choices.some(o => o.value === x));
    if (value === undefined) this.fail('no legal position');
    return this.emit({ value }, `Position ${value} for ${name(code)}`, code);
  }

  private sum() {
    const { target, mode = 0, min = 0, mandatory = [], cards } = this.p;
    if (!integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) || !cards) this.fail('malformed native material sum');
    const max = Math.min(63 - mandatory.length, mode === 1 ? cards.length : this.p.max || cards.length);
    if (!integer(max, 0, 63) || mode === 0 && min > max && !mandatory.length) this.fail('invalid native material sum bounds');
    const source = this.source();
    type Group = { indices: number[]; score: number; total: number; floor: number; least: number };
    const muddyGroups = source.code === C.muddymudragon ? this.muddyMaterials(this.board) : undefined;
    const required = muddyGroups ? mandatory.map(c => this.detail(c)) : [];
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, total: 0, floor: 0, least: Infinity }]]);
    for (const [i, offered] of [...mandatory, ...cards].entries()) {
      if (!integer(offered.parameter)) this.fail('missing native material sum parameter');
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
          if (muddyGroups && !muddyGroups.some(group => [...required, card, ...indices.map(j => cards[j])].every(x =>
            group.some(y => sameCard(x, y))))) continue;
          const score = g.score + (fixed ? 0 : this.material(card, source, H.synchro, []));
          const key = (mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`) +
            (muddyGroups ? ':' + indices.join(',') : '');
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score, total, floor, least });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && g.indices.length >= min)
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${name(source.code)}`, source.code || undefined);
  }

  private sort() {
    if (!this.p.cards?.length) this.fail('missing native sort candidates');
    const source = this.source().code;
    const priority = (x: Card) => x.code === C.whelp && this.wantsCradle ? 550 :
      x.code === C.sage || x.code === C.paidra ? 470 : x.code === C.maiden ? 445 : this.keep(x);
    const order = rank(this.p.cards.map(c => this.detail(c)), c => this.p.opcode === 25 ? this.search(c, source) : priority(c));
    return this.emit({ indices: order.map(c => c.index) }, 'Order native candidates', source || undefined);
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards?.length || !integer(count, 0, 0xffff) || cards.some(c => !integer(c.available, 0, 0xffff)))
      this.fail('invalid native counter allocation');
    const counts = cards.map(() => 0);
    let rest = count;
    for (const c of rank(cards.map(c => this.detail(c)), c => c.controller === 1 ? this.removal(c, H.send) : 180 - this.keep(c))) {
      counts[c.index] = Math.min(rest, c.item.available!);
      rest -= counts[c.index];
    }
    if (rest) this.fail('native counter capacity is insufficient');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private flags() {
    const count = this.p.count ?? 1;
    if (!integer(count, 1, this.choices.length) || this.choices.some(o => !integer(o.value, 1) || (o.value & (o.value - 1)) !== 0))
      this.fail('invalid native race or attribute choice');
    const race = this.p.opcode === 140, code = this.source().code;
    const group = race ? this.foes : this.board;
    const order = rank(this.choices, o => {
      if (race && code === C.dna && o.value === DRAGON) return 1000;
      return group.filter(c => face(c) && !!((race ? c.race ?? 0 : c.attribute ?? 0) & o.value)).length * 100;
    });
    return this.emit({ indices: order.slice(0, count).map(o => o.index) }, race ? 'Declare race' : 'Declare attribute', code || undefined);
  }

  private declare() {
    const src = this.source().code;
    let physical = 0;
    if (src === C.crossout || this.rival && this.m.intent?.card.code === C.crossout) {
      const code = this.rival?.card ?? this.m.chain.filter(x => x.owner === 1 && !x.resolved).at(-1)?.card;
      if (code && this.remaining(code) > 0) physical = this.physicalMain.find(id => artworkCode(id) === code) ?? 0;
    } else if (src === C.lode) {
      physical = this.rawPrompt.announceCards?.find(c => artworkCode(c.code) === C.blueEyes)?.code ??
        this.physicalMain.find(id => artworkCode(id) === C.blueEyes) ?? 0;
    }
    if (!physical) {
      if (this.rawPrompt.announceCards?.length === 1) physical = this.rawPrompt.announceCards[0].code;
      else this.fail(`unrecognized card declaration for ${name(src)}`);
    }
    return this.emit({ value: physical }, `Declare ${name(artworkCode(physical))}`, artworkCode(physical));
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
      case 15: case 20: case 26: return this.chooseCards();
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
        if (!best || this.choices.some(x => !/^\d+$/.test(x.label))) this.fail('invalid native number options');
        return this.emit({ value: best.item.value }, `Declare number ${best.item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }
}

export class BusterBladerPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: BusterBladerDeck;
  private readonly physicalMain: readonly number[];
  private readonly memory = new Observation();
  private readonly trace: Trace[] = [];
  private decisions = 0;
  private field = { dragonConversion: false, dragonNegation: false, extraDeckLock: false };
  private readonly variant: 'pure' | 'dragonruler' | 'blueeyes' | 'tenpai';

  constructor(deck: BusterBladerDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff))))
      throw new Error('BusterBladerPilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.physicalMain = [...deck.main];
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.variant = this.deck.main.includes(C.paidra) ? 'tenpai' : this.deck.main.includes(C.blueEyes) ? 'blueeyes' :
      this.deck.main.some(x => BIG_RULERS.has(x)) ? 'dragonruler' : 'pure';
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x)))
      throw new Error('BusterBladerPilot: invalid visible native state');
    if (!state.prompt) return null;
    const { announceCards, ...prompt } = state.prompt;
    const view = artworkView({ ...state, prompt });
    this.memory.observe(view, history);
    if (prompt.opcode !== 26) this.memory.pendingMaterial = undefined;
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt, this.memory, this.deck, this.physicalMain,
      { ...prompt, announceCards }).answer();
    const active = (code: number, location: number) => view.cards.some(c => c.controller === 0 &&
      c.code === code && c.location === location && live(c));
    this.field = {
      dragonConversion: active(C.busterDragon, MZ) || active(C.dna, SZ),
      dragonNegation: active(C.dragonDestroyer, MZ),
      extraDeckLock: active(C.dragonBuster, SZ),
    };
    this.decisions++;
    this.trace.push({ code: decision.code, reason: decision.reason, turn: view.turn, opcode: prompt.opcode });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    return {
      program: 'busterblader' as const,
      variant: this.variant,
      turn: this.memory.turn,
      decisions: this.decisions,
      locks: { ...this.field, busterLock: this.field.dragonConversion && this.field.dragonNegation },
      terminals: {
        dragonLock: [C.busterDragon, C.dragonDestroyer],
        extraDeckLock: C.dragonBuster,
        blueEyes: [C.spiritDragon, C.ultimateSpirit, C.crimson],
        dragonRuler: [C.fission, C.chasma, C.volo, C.eclipse],
        tenpai: [C.bident, C.transcendent],
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
