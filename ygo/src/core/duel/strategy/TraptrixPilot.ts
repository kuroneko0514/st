import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain, typhonReturn } from './SharedBreakerPolicy.ts';
import { zeusReload, zeusThreat, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS, canSafelyAttackTarget,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon,
  isBattleAttackTargetPrompt, isMaterialSelectionPrompt, parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, publicRemovalWindowValue,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { boardSpellScore, calledEffectTarget, DRAW_HAND_TRAPS, drawHandTrapScore, HAND_TRAPS, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';

export const TRAPTRIX_CARDS = {
  princess: 132308, // 六花的白姬
  cularia: 952523, // 库拉莉亚之虫惑魔
  voidHole: 1005587, // 炼狱的落穴
  pinguicula: 1688285, // 西托莉丝之虫惑魔
  strenna: 3828844, // 六花圣 力量女神花圈
  raikaBloom: 4841383, // 蕾祸缭乱狂咲
  rafflesia: 6511113, // 芙莉西亚之虫惑魔
  chainCoils: 6908161, // 蕾祸之锁蛇巳
  hyperyton: 9349094, // 神树兽 许珀利冬
  chainHole: 9581215, // 连锁空穴
  heavenlyPrison: 9822220, // 天狱之王
  imperm: 10045474, // 无限泡影
  regulus: 10604644, // 兽带斗神“王者”轩辕十四
  sargas: 11132674, // 巨大喷流“冠军”尾宿五
  ironThunder: 12682213, // 铁骑的雷锤
  garden: 12801833, // 虫惑之园
  mardel: 13903402, // 光界王战 玛多尔女王
  ash: 14558127, // 灰流丽
  evenly: 15693423, // 颉颃胜负
  jasmine: 21200905, // 芳香炽天使-茉莉
  called: 24224830, // 墓穴的指名者
  cicada: 26548709, // 蕾祸之矢筈天牛
  nibiru: 27204311, // 原始生命态 尼比鲁
  sp: 29301450, // S：P小夜骑士
  bottomless: 29401950, // 奈落的落穴
  traptrixHole: 29616929, // 虫惑的落穴
  gravedigger: 31548215, // 墓穴洞
  snowdrop: 33491462, // 六花精 雪花莲
  teardrop: 33779875, // 六花圣 泪滴花束雪花莲
  judgment: 41420027, // 神之宣告
  spiral: 42091632, // 命王的螺旋
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  stag: 42307760, // 蕾祸之大王鬼牙
  samurai: 43129357, // 蕾祸之武者髑髅
  mirrorForce: 44095762, // 神圣防护罩 -反射镜力-
  dionaea: 45803070, // 蒂奥之虫惑魔
  exciton: 46772449, // 励辉士 入魔蝇王
  drowning: 47475363, // 波纹防护罩 -波浪之力-
  atypus: 48183890, // 阿蒂普丝之虫惑魔
  merrymaker: 48285768, // 护宝炮妖欢乐制造机
  allure: 48805472, // 虫惑的引诱
  pudica: 49027020, // 普蒂卡之虫惑魔
  armorLizard: 52543404, // 蕾祸之铠石龙
  redoer: 55285840, // 时间潜行者·表盘修复师
  allomerus: 59071624, // 阿洛美勒丝之虫惑魔
  ogre: 59438930, // 幽鬼兔
  hellebore: 60880471, // 六花精 铁筷子
  ip: 65741786, // I：P百变莱娜
  dugares: 66011101, // No.60 刻不知之杜加雷斯
  chickenGame: 67616300, // 试胆竞速
  glamour: 69164989, // 六花绚烂
  floodgate: 69599136, // 无底的落穴
  shrine: 70514456, // 蕾祸之御拜神主
  mudan: 71002019, // 六花精 叶牡丹
  exceed: 71278040, // 并行超限龙
  petal: 71734607, // 六花的一瓣
  benghalancer: 73345237, // 回生之铁丹尼拘律树
  arias: 73602965, // 白银之城的执事 阿里亚斯
  sera: 73639099, // 塞拉之虫惑魔
  holeutea: 74577599, // 破洞露蒂亚之虫惑魔
  terrifying: 75294187, // 狂惑的落穴
  raikaMoon: 75352507, // 蕾祸之玄神凭月
  arachnocampa: 75416738, // 基诺之虫惑魔
  trapTrick: 80101899, // 蛊惑谋陷
  mantis: 82738277, // 兰卡之虫惑魔
  lily: 83610035, // 兽带斗神“百合”胃宿二
  ring: 84792926, // 圆盘斗技场 兽带斗神环形擂台
  genlisea: 88078306, // 莉塞之虫惑魔
  banishingHole: 89569453, // 断绝的落穴
  huntingDance: 89824842, // 蕾祸大轮首狩舞
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  myrmeleo: 91812341, // 特莱恩之虫惑魔
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  spellDeflector: 96474800, // 魔法偏转器
  evilEye: 97262307, // 蕾祸之姬邪眼
  seed: 99153051, // 蕾祸之毬首
} as const;

// Additional routes for decks that actually contain these cards.
const OPTIONAL = {
  treacherous: 99590524, // 狡猾的落穴
  konkon: 76869711, // 六花来来
  sheet: 68941332, // 六花的薄冰
  dryas: 93896655, // 圣天树之幼精
  loci: 27520594, // 圣种之地灵
  sowing: 53286626, // 圣蔓的播种
  healer: 65563871, // 圣蔓之治愈者
  dryades: 39880350, // 圣天树之精灵
  melias: 65285459, // 圣天树之大精灵
  dryatrentiay: 92770064, // 圣天树之大母神
  bloomSunavalon: 54340229, // 圣天树的开花
} as const;
const C: Readonly<Record<keyof typeof TRAPTRIX_CARDS | keyof typeof OPTIONAL, number>> = {
  ...TRAPTRIX_CARDS, ...OPTIONAL,
};

// Printed facts for code-only native selections and overlay materials.
type Printed = readonly [type: number, levelOrRank: number, race: number, atk: number, def: number];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.princess]: [0x21, 4, 0x400, 0, 0],
  [C.cularia]: [0x4000021, 2, 0x400, 1800, 34],
  [C.voidHole]: [0x4, 0, 0x0, 0, 0],
  [C.pinguicula]: [0x800021, 4, 0x400, 2500, 300],
  [C.strenna]: [0x800021, 4, 0x400, 2000, 2000],
  [C.raikaBloom]: [0x20002, 0, 0x0, 0, 0],
  [C.rafflesia]: [0x800021, 4, 0x400, 300, 2500],
  [C.chainCoils]: [0x4000021, 4, 0x80000, 2900, 39],
  [C.hyperyton]: [0x800021, 9, 0x400, 2600, 1900],
  [C.chainHole]: [0x4, 0, 0x0, 0, 0],
  [C.heavenlyPrison]: [0x21, 10, 0x100, 3000, 3000],
  [C.imperm]: [0x4, 0, 0x0, 0, 0],
  [C.regulus]: [0x21, 8, 0x20, 2800, 1600],
  [C.sargas]: [0x800021, 8, 0x20, 2800, 1500],
  [C.ironThunder]: [0x100004, 0, 0x0, 0, 0],
  [C.garden]: [0x80002, 0, 0x0, 0, 0],
  [C.mardel]: [0x21, 9, 0x400, 2400, 2400],
  [C.ash]: [0x1021, 3, 0x10, 0, 1800],
  [C.evenly]: [0x4, 0, 0x0, 0, 0],
  [C.jasmine]: [0x4000021, 2, 0x400, 1800, 5],
  [C.called]: [0x10002, 0, 0x0, 0, 0],
  [C.cicada]: [0x21, 3, 0x800, 1500, 0],
  [C.nibiru]: [0x21, 11, 0x100, 3000, 600],
  [C.sp]: [0x4000021, 2, 0x1, 1600, 40],
  [C.bottomless]: [0x4, 0, 0x0, 0, 0],
  [C.traptrixHole]: [0x4, 0, 0x0, 0, 0],
  [C.gravedigger]: [0x4, 0, 0x0, 0, 0],
  [C.snowdrop]: [0x21, 8, 0x400, 1200, 2600],
  [C.teardrop]: [0x800021, 8, 0x400, 2800, 2800],
  [C.judgment]: [0x100004, 0, 0x0, 0, 0],
  [C.spiral]: [0x4, 0, 0x0, 0, 0],
  [C.fuwalos]: [0x21, 4, 0x200, 100, 600],
  [C.stag]: [0x4000021, 5, 0x800, 3300, 47],
  [C.samurai]: [0x4000021, 2, 0x400, 1600, 5],
  [C.mirrorForce]: [0x4, 0, 0x0, 0, 0],
  [C.dionaea]: [0x21, 4, 0x400, 1700, 1100],
  [C.exciton]: [0x800021, 4, 0x8, 1900, 0],
  [C.drowning]: [0x4, 0, 0x0, 0, 0],
  [C.atypus]: [0x4000021, 3, 0x800, 1800, 42],
  [C.merrymaker]: [0x800021, 4, 0x20, 1100, 2000],
  [C.allure]: [0x2, 0, 0x0, 0, 0],
  [C.pudica]: [0x21, 4, 0x400, 900, 1900],
  [C.armorLizard]: [0x21, 4, 0x80000, 0, 2300],
  [C.redoer]: [0x800021, 4, 0x100000, 2400, 2000],
  [C.allomerus]: [0x800021, 4, 0x800, 2200, 600],
  [C.ogre]: [0x1021, 3, 0x100000, 0, 1800],
  [C.hellebore]: [0x21, 8, 0x400, 2600, 1200],
  [C.ip]: [0x4000021, 2, 0x1000000, 800, 5],
  [C.dugares]: [0x800021, 4, 0x8, 1200, 1200],
  [C.chickenGame]: [0x80002, 0, 0x0, 0, 0],
  [C.glamour]: [0x2, 0, 0x0, 0, 0],
  [C.floodgate]: [0x4, 0, 0x0, 0, 0],
  [C.shrine]: [0x4000021, 3, 0x800, 2300, 14],
  [C.mudan]: [0x21, 6, 0x400, 1000, 2400],
  [C.exceed]: [0x21, 8, 0x1000000, 2000, 2000],
  [C.petal]: [0x21, 1, 0x400, 0, 0],
  [C.benghalancer]: [0x4000021, 4, 0x400, 2500, 170],
  [C.arias]: [0x21, 6, 0x8, 1500, 2500],
  [C.sera]: [0x4000021, 1, 0x400, 800, 2],
  [C.holeutea]: [0x4, 4, 0x400, 400, 2400],
  [C.terrifying]: [0x4, 0, 0x0, 0, 0],
  [C.raikaMoon]: [0x4000021, 3, 0x80000, 2600, 42],
  [C.arachnocampa]: [0x21, 4, 0x800, 1300, 1500],
  [C.trapTrick]: [0x4, 0, 0x0, 0, 0],
  [C.mantis]: [0x21, 4, 0x800, 1500, 1300],
  [C.lily]: [0x21, 8, 0x400, 2400, 2500],
  [C.ring]: [0x80002, 0, 0x0, 0, 0],
  [C.genlisea]: [0x21, 4, 0x400, 1200, 1600],
  [C.banishingHole]: [0x4, 0, 0x0, 0, 0],
  [C.huntingDance]: [0x4, 0, 0x0, 0, 0],
  [C.zeus]: [0x800021, 12, 0x20, 3000, 3000],
  [C.bagooska]: [0x800021, 4, 0x8, 2100, 2000],
  [C.myrmeleo]: [0x21, 4, 0x800, 1600, 1200],
  [C.typhon]: [0x800021, 12, 0x8, 2900, 2900],
  [C.droll]: [0x21, 1, 0x2, 0, 0],
  [C.spellDeflector]: [0x4, 0, 0x0, 0, 0],
  [C.evilEye]: [0x21, 4, 0x800, 1800, 0],
  [C.seed]: [0x21, 1, 0x400, 0, 0],
  [C.treacherous]: [0x4, 0, 0x0, 0, 0],
  [C.konkon]: [0x80002, 0, 0x0, 0, 0],
  [C.sheet]: [0x4, 0, 0, 0, 0],
  [C.dryas]: [0x4000021, 1, 0x400, 0, 2],
  [C.loci]: [0x11, 1, 0x400, 0, 600],
  [C.sowing]: [0x2, 0, 0x0, 0, 0],
  [C.healer]: [0x4000021, 1, 0x400, 600, 128],
  [C.dryades]: [0x4000021, 2, 0x400, 0, 5],
  [C.melias]: [0x4000021, 3, 0x400, 0, 7],
  [C.dryatrentiay]: [0x4000021, 4, 0x400, 0, 135],
  [C.bloomSunavalon]: [0x20004, 0, 0x0, 0, 0],
};

export type TraptrixDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  description?: number; forced?: boolean; direct?: boolean; status?: number;
  race?: number; attribute?: number; overlays?: number[]; summonType?: number; specialSummoned?: boolean;
  targetable?: boolean; destructible?: boolean; parameter?: number; tribute?: number; setcode?: number | string;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; hint?: number;
  description?: number; code?: number; card?: Card; choices?: Choice[];
  cards?: Card[]; selected?: Card[]; mandatory?: Card[]; cancelable?: boolean; finishable?: boolean;
  min?: number; max?: number; places?: PublicTarget[]; count?: number;
  target?: number; mode?: number;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt | null };
type Reply = { value: number } | { indices: number[] } | { cancel: true };
type Decision = { answer: Reply; reason: string; code?: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[]; konkonSet?: boolean; spiralFromHand?: boolean };
type Intent = { kind: 'activate' | 'summon' | 'attack'; card: Card; desc: number };
type Summon = { card: Card; kind: 'normal' | 'special' | 'flip' };
type Source = { code: number; desc: number; hostile?: boolean };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, EFFECT = 0x20, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = 0x40 | 0x2000 | XYZ | LINK;
const MACHINE = 0x20, PLANT = 0x400, INSECT = 0x800, REPTILE = 0x80000;
const TRAPTRIX_RACES = PLANT | INSECT, RAIKA_RACES = TRAPTRIX_RACES | REPTILE;
const MP1 = 4, MP2 = 0x100, END = 0x200, STANDBY = 2;
const BLOCK = -10000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514, detach: 519,
  tribute: 531, link: 533, equip: 518, attack: 549, target: 551, negate: 573, operate: 574, fieldFirst: 575,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const STARTERS = codes(C.mantis, C.myrmeleo, C.pudica, C.dionaea, C.arachnocampa, C.genlisea);
const TRAPTRIX = codes(...STARTERS, C.holeutea, C.sera, C.rafflesia, C.pinguicula, C.allomerus, C.cularia, C.atypus);
const HOLES = codes(C.gravedigger, C.traptrixHole, C.floodgate, C.bottomless, C.banishingHole,
  C.terrifying, C.voidHole, C.chainHole, C.treacherous, C.holeutea);
const RAIKA_MAIN = codes(C.seed, C.evilEye, C.armorLizard, C.cicada);
const RAIKA_LINKS = codes(C.samurai, C.shrine, C.raikaMoon, C.chainCoils, C.stag);
const RIKKA = codes(C.petal, C.princess, C.mudan, C.snowdrop, C.hellebore, C.strenna, C.teardrop);
const THERION = codes(C.lily, C.regulus);
const SUNAVALON = codes(C.dryas, C.dryades, C.melias, C.dryatrentiay);
const BOSSES = codes(C.sera, C.rafflesia, C.pinguicula, C.cularia, C.atypus, C.redoer, C.bagooska, C.zeus,
  C.regulus, C.teardrop, C.hyperyton, C.stag, C.chainCoils, C.benghalancer, C.dryatrentiay);
const DARK_RULER_NO_MORE = 54693926;
const NIGHTMARE_PAIN = 65261141;
const YUBEL = codes(4779091, 31764700, 47172959, 78371393, 80453041, 90829280);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, ...YUBEL, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const RIKKA_COSTS = codes(C.princess, C.mudan, C.snowdrop, C.hellebore, C.glamour, C.sheet);
const RELEASE_COST = 0x2 | 0x80;
const RELEASE_OPPONENT_QUESTION = 98;
const MATERIAL_HINTS = codes(H.fusion, H.synchro, H.xyz, H.link);
const NON_MATERIAL = codes(C.rafflesia, C.redoer, C.pinguicula, C.regulus, C.strenna, C.zeus, C.atypus,
  C.shrine, C.raikaMoon, C.stag, C.sp, C.teardrop, C.benghalancer);
const NO_FUSION_SOURCES = new Set<number>();
const SUMMON_HOLES = codes(C.floodgate, C.bottomless, C.banishingHole, C.voidHole);
const NATIVE_OPCODES = codes(2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  40: 2, 50: 17, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1,
  70: 17, 71: 2, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 110: 9,
};
const labels = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const name = (code: number) => labels.get(code) ?? String(code);
const integer = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const validCard = (c: Card) => c && integer(c.code, 0, 0x7fffffff) && integer(c.controller, 0, 1) &&
  integer(c.location, 0, 255) && integer(c.sequence, 0, 255);
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool.map((item, index) =>
  ({ item, index, score: evaluate(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const sameCard = (x: Card, y: Card) => x.code === y.code && slot(x) === slot(y);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[3] ?? 0);
const kind = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const printedType = (code: number) => PRINTED[code]?.[0] ?? 0;
const plant = (c: Card) => !!((c.race || PRINTED[c.code]?.[2] || 0) & PLANT);
const boss = (c: GuardrailCard) => BOSSES.has(c.code) && !disabled(c);
const description = (c: Choice) => c.descriptionId ??
  (typeof c.card?.description === 'number' ? c.card.description : Number(c.label) || 0);
const effect = (code: number, desc: number) => code && desc >>> 4 === code ? desc & 15 : -1;
const normalTrap = (c: Card) => printedType(c.code) === TRAP || kind(c) === TRAP;
const activeTrap = (c: Card) => !!(kind(c) & TRAP);

function printed(c: Card): Card {
  const [type, lv, race, attack, defense] = PRINTED[c.code] ?? [];
  const isExtra = (c.type || type || 0) & EXTRA_TYPES;
  return { ...c, type: c.type || type, race: c.race || race,
    level: c.level || (isExtra ? undefined : lv), rank: c.rank || (isExtra & XYZ ? lv : undefined),
    link: c.link || (isExtra & LINK ? lv : undefined), attack: c.attack ?? c.baseAttack ?? attack,
    defense: c.defense ?? (isExtra & LINK ? undefined : defense), status: (c.status ?? 0) | Number(!!c.disabled) };
}

const candidate = (code: number, location: number, sequence = 0) => printed({ code, location, sequence, controller: 0 });

/** The CLI passes cumulative public native messages. Retain the timing and physical
 * slots needed by the policy, including summon groups that precede chain prompts. */
class Observation {
  cursor = 0;
  turn = 0;
  hint = 0;
  chains: Chain[] = [];
  solving = 0;
  building = 0;
  intent?: Intent;
  attacker?: Card;
  requiredAttack = false;
  defender?: PublicTarget;
  battleActor?: PublicTarget;
  target?: Card;
  copiedHole?: number;
  summons: Summon[] = [];
  pending: Summon[] = [];
  specialSlots = new Map<string, { code: number; turn: number; princessSelf: boolean }>();
  enemySpecial = false;
  enemyNormal = false;
  ownNormal = 0;
  attacked = new Set<string>();
  setThisTurn = new Set<string>();
  freeSetThisTurn = new Set<string>();
  konkonPaid = false;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  ownRemovedFoes = new Set<number>();
  plantOnly = false;
  raikaOnly = false;
  traptrixExtraOnly = false;
  allSummonsLocked = false;
  drawLocked = false;
  drawTax = false;
  readonly enemyDrawTaxes: number[] = [];
  readonly impermColumns = new Set<number>();
  directLocked = false;
  damageLocked = false;
  spiralHandLock = false;
  trapLimit = false;
  trapCount = 0;
  trapTrickTarget?: number;

  private newTurn(turn: number) {
    this.turn = turn;
    this.hint = 0;
    this.intent = this.attacker = this.target = this.defender = this.battleActor = undefined;
    this.summons = [];
    this.pending = [];
    this.chains = [];
    this.solving = this.building = this.ownNormal = this.trapCount = 0;
    this.enemySpecial = this.enemyNormal = this.plantOnly = this.raikaOnly = this.traptrixExtraOnly =
      this.allSummonsLocked = this.drawLocked = this.drawTax = this.trapLimit = false;
    this.copiedHole = this.trapTrickTarget = undefined;
    this.attacked.clear();
    this.setThisTurn.clear();
    this.freeSetThisTurn.clear();
    this.konkonPaid = this.requiredAttack = false;
    this.used.clear();
    this.enemyUsed.clear();
    this.ownRemovedFoes.clear();
    this.enemyDrawTaxes.length = 0;
    this.impermColumns.clear();
    this.directLocked = this.damageLocked = false;
  }

  private chain(index: number) {
    const link = this.chains[index - 1];
    if (!link) throw new Error(`TraptrixPilot: invalid native chain link ${index}`);
    return link;
  }

  private resolved(link: Chain) {
    if (link.disabled) return;
    if (link.card === C.droll) this.drawLocked = true;
    if (link.owner !== 0) {
      if (isDrawTax(link.card)) this.enemyDrawTaxes.push(link.card);
      return;
    }
    if (isDrawTax(link.card)) this.drawTax = true;
    this.directLocked ||= link.card === C.sp && link.effect === 0;
    this.damageLocked ||= link.card === DARK_RULER_NO_MORE;
    this.spiralHandLock ||= link.spiralFromHand === true;
    if (link.card === C.petal && link.effect === 0 || link.card === C.snowdrop && link.effect === 0 ||
        link.konkonSet || link.card === C.sowing) this.plantOnly = true;
    if (link.card === C.arachnocampa) this.traptrixExtraOnly = true;
    if (link.card === C.seed || link.card === C.samurai || RAIKA_LINKS.has(link.card) && link.location === GY) this.raikaOnly = true;
    if (link.card === C.trapTrick) {
      this.trapLimit = true;
      this.trapCount = 0;
    }
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('TraptrixPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    for (const msg of batch) {
      if (!msg || typeof msg.raw !== 'string' || !/^(?:[\da-f]{2})+$/i.test(msg.raw) ||
          Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode || !NATIVE_OPCODES.has(msg.opcode))
        throw new Error(`TraptrixPilot: invalid native message opcode ${msg?.opcode}`);
      const length = msg.raw.length / 2;
      if (NATIVE_LENGTH[msg.opcode] && length !== NATIVE_LENGTH[msg.opcode] ||
          msg.opcode === 2 && length !== 1 && length !== 7 ||
          msg.opcode === 83 && length !== 1 && length !== 2 + Number.parseInt(msg.raw.slice(2, 4), 16) * 4)
        throw new Error(`TraptrixPilot: malformed native message opcode ${msg.opcode}`);
    }
    const start = state.turn - batch.filter(m => m.opcode === 40).length;
    if (this.turn !== start) {
      this.newTurn(start);
      this.lastChainNormalTrap = this.lastChainTraptrixMonster = false;
      this.activeChainNormalTrap = this.activeChainTraptrixMonster = false;
      this.chainTriggers.clear();
    }
    if (batch.length && !(state.prompt?.opcode === 26 && batch.every(msg => msg.opcode === 26))) this.hint = 0;
    for (const msg of artworkMessages(batch)) this.observeMessage(msg, state);
    this.cursor = history.length;
  }

  lastChainNormalTrap = false;
  lastChainTraptrixMonster = false;
  private activeChainNormalTrap = false;
  private activeChainTraptrixMonster = false;
  private readonly chainTriggers = new Map<number, { normalTrap: boolean; traptrixMonster: boolean; activationNegated?: boolean }>();

  private observeMessage(msg: NativeMessage, state: State) {
    const bytes = Uint8Array.from(msg.raw.match(/../g)!, b => Number.parseInt(b, 16));
    const view = new DataView(bytes.buffer);
    const address = (at: number): PublicTarget => {
      if (!integer(bytes[at], 0, 1)) throw new Error(`TraptrixPilot: invalid controller in native message ${msg.opcode}`);
      return { controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] };
    };
    switch (msg.opcode) {
      case 2:
        if (bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
        if (bytes[1] === 11 && this.solving) {
          const link = this.chain(this.solving);
          if (link.owner === 1 && link.card === C.imperm && !link.disabled && link.sequence !== undefined && link.sequence < 5 &&
              view.getUint32(3, true) === 1 << (link.sequence + 8)) this.impermColumns.add(4 - link.sequence);
        }
        break;
      case 40:
        this.lastChainNormalTrap = this.lastChainTraptrixMonster = false;
        this.activeChainNormalTrap = this.activeChainTraptrixMonster = false;
        this.chainTriggers.clear();
        break;
      case 41:
        this.summons = [];
        this.lastChainNormalTrap = this.lastChainTraptrixMonster = false;
        this.activeChainNormalTrap = this.activeChainTraptrixMonster = false;
        this.chainTriggers.clear();
        break;
      case 54: {
        if (bytes.length !== 9) break;
        const c = address(5);
        if (c.controller === 0 && c.location === SZ) this.markSet(c);
        break;
      }
      case 60: case 62: case 64: {
        const c = printed({ ...address(5), code: view.getUint32(1, true) & 0x7fffffff, position: bytes[8] });
        this.pending.push({ card: c, kind: msg.opcode === 62 ? 'special' : msg.opcode === 64 ? 'flip' : 'normal' });
        if (this.pending.length === 1) this.summons = [];
        break;
      }
      case 61: case 63: case 65:
        this.summons = this.pending;
        for (const { card, kind } of this.summons) {
          if (kind === 'special') {
            const from = this.solving ? this.chain(this.solving) : undefined;
            this.specialSlots.set(slot(card), { code: card.code, turn: this.turn,
              princessSelf: card.code === C.princess && from?.card === C.princess && from.owner === card.controller });
            if (card.controller === 1) this.enemySpecial = true;
            if (card.controller === 0 && card.code === C.typhon) this.allSummonsLocked = true;
          } else if (kind === 'normal') {
            if (card.controller === 0) this.ownNormal++;
            else this.enemyNormal = true;
          }
        }
        this.pending = [];
        if (this.intent?.kind === 'summon') this.intent = undefined;
        break;
      case 71: this.building = 0; break;
      case 73: {
        const trigger = this.chainTriggers.get(bytes[1] || this.solving);
        if (trigger && !trigger.activationNegated) {
          if (trigger.normalTrap) this.activeChainNormalTrap = this.lastChainNormalTrap = true;
          if (trigger.traptrixMonster) this.activeChainTraptrixMonster = this.lastChainTraptrixMonster = true;
        }
        break;
      }
      case 74:
        this.lastChainNormalTrap = this.activeChainNormalTrap;
        this.lastChainTraptrixMonster = this.activeChainTraptrixMonster;
        this.activeChainNormalTrap = this.activeChainTraptrixMonster = false;
        this.chainTriggers.clear();
        break;
      case 75: {
        const trigger = this.chainTriggers.get(bytes[1]);
        if (trigger) trigger.activationNegated = true;
        break;
      }
      case 83:
        if (this.building || this.solving) {
          const link = this.chain(this.building || this.solving);
          for (let at = 2; at < bytes.length; at += 4) link.targets.push(address(at));
        }
        break;
      case 110: {
        const from = address(1);
        this.battleActor = from;
        this.attacked.add(slot(from));
        this.defender = bytes[6] ? address(5) : undefined;
        break;
      }
      case 114: this.defender = this.attacker = this.battleActor = undefined; this.requiredAttack = false; break;
    }
    for (const event of parseNativeMessages([msg])) {
      switch (event.kind) {
        case 'new_turn': this.newTurn(this.turn + 1); break;
        case 'chaining': {
          if (event.chainIndex !== this.chains.length + 1 || !integer(event.controller, 0, 1))
            throw new Error('TraptrixPilot: invalid native chain address');
          const link: Chain = {
            card: event.code, owner: event.controller, location: event.location, sequence: event.sequence,
            description: event.desc, effect: Math.max(0, effect(event.code, event.desc)),
            key: String(event.chainIndex), index: event.chainIndex, targets: [],
            konkonSet: event.controller === 0 && event.code === C.konkon && this.intent?.kind === 'activate' &&
              this.intent.card.code === C.konkon && this.intent.card.location === SZ && face(this.intent.card),
            spiralFromHand: event.controller === 0 && event.code === C.spiral &&
              (event.location === HAND || this.intent?.card.code === C.spiral && this.intent.card.location === HAND),
          };
          this.chains.push(link);
          this.building = link.index;
          if (link.index === 1) {
            this.activeChainNormalTrap = this.activeChainTraptrixMonster = false;
            this.lastChainNormalTrap = this.lastChainTraptrixMonster = false;
            this.chainTriggers.clear();
          }
          const live = state.cards.find(x => x.controller === link.owner && x.location === link.location &&
            x.sequence === link.sequence && x.code === link.card) ??
            state.cards.find(x => x.controller === link.owner && x.location === link.location && x.code === link.card);
          const info = printed({
            controller: link.owner, location: link.location, sequence: link.sequence ?? 0, code: link.card,
            ...(live?.type ? { type: live.type } : {}),
          });
          const isNormalTrapCard = (link.location === SZ || link.location === HAND) && normalTrap(info);
          const isTraptrixMonster = link.owner === 0 && link.card !== C.sera && link.card !== C.holeutea &&
            !HOLES.has(link.card) && TRAPTRIX.has(link.card) && Boolean(kind(info) & MONSTER);
          this.chainTriggers.set(link.index, { normalTrap: isNormalTrapCard, traptrixMonster: isTraptrixMonster });
          (link.owner === 0 ? this.used : this.enemyUsed).add(`${link.card}:${link.effect}:${link.location}`);
          if (link.owner === 0 && link.location === SZ && printedType(link.card) & TRAP) this.trapCount++;
          break;
        }
        case 'chain_solving':
          this.solving = this.chain(event.chainIndex).index;
          this.building = 0;
          break;
        case 'chain_solved': {
          const link = this.chain(event.chainIndex || this.solving);
          this.resolved(link);
          link.resolved = true;
          this.solving = 0;
          break;
        }
        case 'chain_negated': {
          const link = this.chain(event.chainIndex);
          link.disabled = true;
          break;
        }
        case 'chain_end':
          this.chains = [];
          this.solving = this.building = 0;
          this.copiedHole = this.target = undefined;
          if (this.intent?.kind === 'activate') this.intent = undefined;
          break;
        case 'move': {
          const from = address(5), to = address(9);
          if (from.location === MZ && slot(from) !== slot(to)) {
            const special = this.specialSlots.get(slot(from));
            this.specialSlots.delete(slot(from));
            this.attacked.delete(slot(from));
            if (to.location === MZ && special?.code === event.code) this.specialSlots.set(slot(to), special);
          }
          if (from.location === SZ) {
            this.setThisTurn.delete(slot(from));
            this.freeSetThisTurn.delete(slot(from));
          }
          if (to.controller === 0 && to.location === SZ && bytes[12] & 0xa) this.markSet(to);
          if (from.controller === 1 && from.location === MZ && (event.reason & RELEASE_COST) === RELEASE_COST &&
              this.intent?.kind === 'activate' && RIKKA_COSTS.has(this.intent.card.code)) this.konkonPaid = true;
          if (from.controller === 1 && from.location === MZ && (to.location === GY || to.location === BANISHED) &&
              (event.reason & 0x40) && this.solving && this.chain(this.solving).owner === 0)
            this.ownRemovedFoes.add(event.code);
          break;
        }
      }
    }
  }

  private markSet(c: PublicTarget) {
    this.setThisTurn.add(slot(c));
    const source = this.solving && this.chain(this.solving);
    if (source && source.owner === 0 && (source.card === C.trapTrick || source.card === C.arias))
      this.freeSetThisTurn.add(slot(c));
  }
  source(): Chain | undefined { return this.chains[(this.solving || this.building) - 1]; }
  usedEffect(code: number, index: number, location: number) {
    return this.used.has(`${code}:${index}:${location}`);
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly own: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly grave: Card[];
  private readonly backrow: Card[];
  private readonly foes: Card[];
  private readonly foesOnField: Card[];
  private readonly foeGrave: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly choices: Choice[];

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Observation, deck: TraptrixDeck) {
    this.cards = state.cards.map(printed);
    this.own = this.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === HAND);
    this.board = this.own.filter(c => c.location === MZ);
    this.grave = this.own.filter(c => c.location === GY);
    this.backrow = this.own.filter(c => c.location === SZ);
    this.foesOnField = this.cards.filter(c => c.controller === 1 && field(c));
    this.foes = this.foesOnField.filter(c => c.location === MZ);
    this.foeGrave = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.library = this.remaining(deck.main, DECK);
    this.extra = this.remaining(deck.extra, EXTRA);
    this.choices = p.choices ?? [];
  }

  private remaining(ids: readonly number[], location: number) {
    const visible = this.own.filter(c => c.location === location);
    if (visible.length) return visible;
    const spent = new Map<number, number>();
    const count = (id: number) => spent.set(id, (spent.get(id) ?? 0) + 1);
    for (const c of this.own) {
      if (c.location !== DECK && c.location !== EXTRA && c.location !== OVERLAY) count(c.code);
      if (c.location === MZ) for (const id of c.overlays ?? []) count(id);
    }
    return ids.flatMap((id, i) => {
      const n = spent.get(id) ?? 0;
      if (!n) return [candidate(id, location, i)];
      spent.set(id, n - 1);
      return [];
    });
  }

  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get main() { return this.state.phase === MP1 || this.state.phase === MP2; }
  private get battlePhase() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get chains() { return this.m.chains.filter(c => !c.resolved && !c.disabled); }
  private get enemyLink() {
    const links = this.m.solving ? this.chains.filter(c => c.index < this.m.solving) : this.chains;
    const last = links.at(-1);
    return last?.owner === 1 ? last : undefined;
  }
  private get context() { return { cards: this.cards, chains: this.chains, enemyUsed: this.m.enemyUsed }; }
  private get frame() {
    return { ...this.context, used: this.m.used, turn: this.state.turn, turnPlayer: this.state.turnPlayer,
      phase: this.state.phase, lp: this.state.lp, trapActivationExtends: this.live(C.sera),
      plannedSpecialSummons: this.hand.some(c => STARTERS.has(c.code)) };
  }
  private get room() { return this.board.filter(c => c.sequence < 5).length < 5; }
  private get backroom() { return 5 - this.backrow.filter(c => c.sequence < 5).length; }
  private get rk4() { return this.board.filter(c => face(c) && c.level === 4); }
  private get unlocked() { return !this.m.allSummonsLocked; }
  private get plantOnly() {
    return this.m.plantOnly || this.board.some(c => c.code === C.princess && face(c) &&
      this.m.specialSlots.get(slot(c))?.princessSelf);
  }
  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private has(pool: readonly Card[], code: number) { return pool.some(c => c.code === code); }
  private live(code: number) { return this.own.some(c => c.code === code && field(c) && face(c) && !disabled(c)); }
  private access(code: number) { return this.has(this.hand, code) || this.has(this.backrow, code); }
  private special(c: Card) {
    return c.specialSummoned ?? (!!((c.summonType ?? 0) & 0x40000000) || this.m.specialSlots.get(slot(c))?.code === c.code);
  }
  private canSummon(c: Card) {
    const race = c.race ?? 0;
    return this.unlocked && (!this.plantOnly || plant(c)) && (!this.m.raikaOnly || !!(race & RAIKA_RACES)) &&
      (!this.m.traptrixExtraOnly || !(kind(c) & EXTRA_TYPES) || !!(race & TRAPTRIX_RACES));
  }
  private specialThisTurn(c: Card) {
    const summon = this.m.specialSlots.get(slot(c));
    return this.special(c) && (!summon || summon.turn === this.state.turn);
  }
  private seenFoeSummons(pending = false) {
    return (pending && this.m.pending.length ? this.m.pending : this.m.summons).flatMap(s => {
      if (s.card.controller !== 1) return [];
      const live = this.foes.find(c => sameCard(c, s.card));
      return live ? [{ ...s, card: live }] : pending && this.m.pending.includes(s) ? [s] : [];
    });
  }
  private fromEffect(e: PublicEffect) {
    return this.cards.find(c => c.controller === e.owner && c.location === e.location &&
      c.sequence === e.sequence && c.code === e.card);
  }
  private threat(e = this.enemyLink) {
    if (!e || publicProtocolProtection(e, this.context)) return 0;
    const from = this.fromEffect(e);
    if (from && disabled(from)) return 0;
    const engine = e.location === MZ && (STARTERS.has(e.card) || e.card === C.sera || e.card === C.petal) ? 88 : 0;
    const score = Math.max(engine, assessPublicEffect(e, this.frame).priority);
    return Math.max(score, from?.location === MZ ? publicNegationTargetValue(from, { ...this.context, targeted: false }) : 0);
  }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (mode === 'destroy' && c.destructible === false || targeted && c.targetable === false) return 0;
    return publicFieldRemovalValue(c, this.m.enemyUsed, { ...this.context, mode, targeted });
  }
  private removalWindow(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (this.removal(c, mode, targeted) <= 0) return 0;
    return publicRemovalWindowValue(c, this.m.enemyUsed, { ...this.context, mode, targeted });
  }
  private best(pool = this.foesOnField, mode: RemovalMode = 'destroy', targeted = true) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private interrupt(pool = this.foesOnField, mode: RemovalMode = 'destroy', targeted = true) {
    return Math.max(0, ...pool.map(c => this.removalWindow(c, mode, targeted)));
  }
  private threatened(c: Card) {
    return this.chains.some(e => e.owner === 1 && (e.targets.some(t => slot(t) === slot(c)) ||
      (c.location === MZ ? publicEffectClearsBoard(e) : publicEffectClearsBackrow(e))));
  }

  private trapImmune(c: Card, hole = false) {
    return face(c) && !disabled(c) && (hole && STARTERS.has(c.code) ||
      TRAPTRIX.has(c.code) && (kind(c) & LINK || kind(c) & XYZ && !!c.overlays?.length));
  }

  private holeScore(code: number, copied = false): number {
    const enemy = this.enemyLink;
    const threat = this.threat(enemy);
    const source = enemy && this.fromEffect(enemy);
    const monsterEffect = enemy && (enemy.location !== SZ && (!source || !!(kind(source) & MONSTER)));
    switch (code) {
      case C.gravedigger:
        if (!monsterEffect || !(enemy.location === HAND || enemy.location === GY || enemy.location === BANISHED)) return BLOCK;
        if (this.state.lp[1] <= 2000) return 950;
        return threat >= 83 ? 285 + threat / 10 : BLOCK;
      case C.traptrixHole:
        return enemy?.location === MZ && source && this.specialThisTurn(source) && threat >= 82 ? 285 + threat / 10 : BLOCK;
      case C.chainHole:
        return monsterEffect && (enemy as Chain).index > 1 && threat >= 85 ? 275 + threat / 10 : BLOCK;
      case C.terrifying: {
        if (!this.m.enemySpecial && !this.foes.some(c => this.special(c))) return BLOCK;
        const pool = this.foes.filter(c => atk(c) >= 2000 && (copied || !this.trapImmune(c, true)));
        const value = this.interrupt(pool);
        return (this.ownTurn ? this.best(pool) : value) >= 85 ? 220 + value / 10 : BLOCK;
      }
      case C.treacherous: {
        if (this.grave.some(activeTrap)) return BLOCK;
        const targets = this.foes.filter(c => (copied || !this.trapImmune(c, true)) && this.removal(c) >= 65);
        return targets.length >= 2 && this.best(targets) >= 90 ? 265 : BLOCK;
      }
      case C.floodgate: case C.bottomless: case C.banishingHole: case C.voidHole: {
        if (this.p.opcode === 11 || this.chains.some(e => e.owner === 0 &&
          (SUMMON_HOLES.has(e.card) || e.card === C.rafflesia && SUMMON_HOLES.has(this.m.copiedHole ?? 0)))) return BLOCK;
        const eligible = this.seenFoeSummons().filter(({ card, kind: summonKind }) => face(card) &&
          (copied || !this.trapImmune(card, true)) &&
          (code !== C.floodgate || !(kind(card) & LINK)) &&
          (code !== C.bottomless || atk(card) >= 1500 && card.destructible !== false) &&
          (code !== C.banishingHole || atk(card) <= 1500) &&
          (code !== C.voidHole || summonKind === 'special' && atk(card) >= 2000 && !disabled(card)));
        const mode = code === C.bottomless || code === C.voidHole ? 'destroy' : 'banish';
        const scores = eligible.map(({ card }) => {
          const value = this.removal(card, mode, false);
          if (value <= 0) return 0;
          const negation = publicNegationTargetValue(card, { ...this.context, targeted: false });
          // Flipping a monster does not negate an already activated effect.
          const onSummon = source && sameCard(source, card) && threat >= 84;
          return Math.max(value, negation, onSummon ? threat : 0);
        });
        const highest = Math.max(0, ...scores);
        if (highest < 80 && scores.filter(x => x >= 55).length < 2) return BLOCK;
        return (code === C.banishingHole ? 263 : code === C.voidHole ? 259 : code === C.bottomless ? 255 : 249) +
          highest / 10 + (scores.length - 1) * 7;
      }
      default: return BLOCK;
    }
  }

  private holeStock(c: Card, setting: boolean) {
    const copies = this.library.filter(x => x.code === c.code).length;
    const covered = this.access(c.code);
    switch (c.code) {
      case C.holeutea:
        if (this.m.usedEffect(C.holeutea, 0, SZ) && !setting) return 27;
        return !covered && (this.hand.some(x => normalTrap(x) && x.code !== C.holeutea) ||
          !setting && this.has(this.extra, C.sera) && this.hand.some(x => normalTrap(x))) ? 155 : !covered ? 105 : 35;
      case C.gravedigger: return 121 - Number(this.live(C.rafflesia) && copies === 1) * 45 - Number(covered) * 65;
      case C.traptrixHole: return 110 - Number(covered) * 53;
      case C.banishingHole: return 107 - Number(covered) * 45;
      case C.floodgate: return 103 - Number(covered) * 45;
      case C.bottomless: return 95 - Number(covered) * 44;
      case C.chainHole: return 89 - Number(covered) * 42;
      case C.voidHole: return 87 - Number(covered) * 38;
      case C.terrifying: return 83 - Number(covered) * 38;
      case C.treacherous: return this.grave.some(activeTrap) ? 5 : 86;
      default: return 0;
    }
  }

  private seraTargets() {
    return this.library.filter(c => STARTERS.has(c.code) && this.canSummon(c) &&
      !this.own.some(x => field(x) && face(x) && x.code === c.code));
  }
  private reviveValue(c: Card) {
    if (!this.canSummon(c)) return BLOCK;
    const backrow = this.foesOnField.filter(x => x.location === SZ);
    switch (c.code) {
      case C.pudica:
        return 84 + this.best(this.foes.filter(x => this.special(x)), 'banish') +
          Number(!this.live(C.sera) && this.has(this.extra, C.sera)) * 10;
      case C.myrmeleo: return this.nightmarePain && this.removal(this.nightmarePain) > 0 ? 330 :
        backrow.length ? 120 + this.best(backrow) : 73;
      case C.dionaea: return this.grave.some(x => HOLES.has(x.code) && x.code !== C.holeutea) && this.backroom > 0 ? 183 : 82;
      case C.sera: return this.live(C.sera) ? 70 : 181;
      case C.rafflesia: case C.redoer: return 54;
      case C.pinguicula: return 75;
      case C.atypus: return this.grave.some(normalTrap) ? 165 : 129;
      case C.mardel: return 172;
      case C.petal: return this.ownTurn && !this.m.usedEffect(C.petal, 0, MZ) ? 160 : 82;
      case C.mudan: return this.library.some(x => [C.glamour, C.konkon, C.sheet].includes(x.code)) ? 167 : 120;
      case C.hellebore: case C.snowdrop: return 110 + atk(c) / 100;
      case C.seed: return this.m.usedEffect(c.code, 1, MZ) ? 80 : 172;
      case C.armorLizard: return this.foes.length && this.hand.some(x => (x.race ?? 0) & RAIKA_RACES) ? 145 : 95;
      case C.evilEye: case C.cicada: return 100;
      default: return 75 + atk(c) / 100;
    }
  }

  private raikaRevive(c: Card) {
    const cost = this.board.some(x => ((x.race ?? 0) & RAIKA_RACES) && this.retain(x) < 115);
    const genericRoute = this.rk4.length >= 2 && this.extra.some(x => [C.redoer, C.merrymaker].includes(x.code));
    return this.ownTurn && this.main && cost && !genericRoute && this.canSummon(c);
  }

  private futureGeneric() {
    return this.has(this.hand, C.exceed) && this.has(this.library, C.exceed) && !this.m.plantOnly ||
      this.rk4.length >= 2 && this.extra.some(x => [C.redoer, C.merrymaker, C.sp, C.zeus].includes(x.code));
  }

  private therionEquip(code: number) {
    return this.grave.filter(c => THERION.has(c.code) || !!((c.race ?? 0) & (code === C.regulus ? MACHINE : PLANT)));
  }
  private needsRegulusFuel() {
    return !this.live(C.regulus) && (this.has(this.hand, C.regulus) || this.has(this.library, C.regulus)) &&
      !this.therionEquip(C.regulus).length;
  }
  private liveSnowdropLine() {
    return this.has(this.hand, C.snowdrop) && this.plantRanks(8) &&
      this.hand.some(x => plant(x) && x.code !== C.snowdrop && x.code !== C.petal);
  }
  private get konkonTargets() {
    return this.live(C.konkon) && !this.m.konkonPaid ? this.foes.filter(face) : [];
  }
  private rikkaReleaseValue(c: Card, cost: boolean) {
    if (!cost && c.targetable === false) return 0;
    const value = this.removal(c, 'send', !cost);
    const battle = this.m.battleActor;
    const attackThreat = battle && slot(battle) === slot(c) && this.defenderDanger() ? 110 : 0;
    return Math.max(value, attackThreat, face(c) && atk(c) >= 2500 && cost ? 90 + atk(c) / 200 : 0);
  }
  private promotableStrenna(c: Card) {
    return c.code === C.strenna && !!c.overlays?.length &&
      [...this.extra, ...this.grave].some(x => plant(x) && (x.rank ?? 0) >= 5 && this.canSummon(x));
  }
  private ownRikkaTribute() {
    return this.board.some(c => plant(c) && (this.retain(c) < 110 || this.promotableStrenna(c)));
  }
  private rikkaTribute() {
    return this.ownRikkaTribute() || this.konkonTargets.length > 0;
  }
  private fundedPrincess() {
    return [...this.hand, ...this.grave].some(c => c.code === C.princess) &&
      this.board.some(c => face(c) && RIKKA.has(c.code)) && this.rikkaTribute();
  }
  private strennaPayoff() {
    return this.hand.some(c => c.code === C.mudan && !this.m.usedEffect(C.mudan, 0, HAND) ||
      c.code === C.snowdrop && !this.m.usedEffect(C.snowdrop, 0, HAND) &&
        this.hand.some(x => plant(x) && x.code !== C.snowdrop)) ||
      this.access(C.glamour) && !this.m.usedEffect(C.glamour, 0, SZ) && !this.m.usedEffect(C.glamour, 1, SZ) ||
      this.access(C.sheet) || this.live(C.jasmine) && !this.m.usedEffect(C.jasmine, 0, MZ) ||
      [...this.grave, ...this.hand].some(c => c.code === C.princess && !this.m.usedEffect(C.princess, 1, c.location));
  }
  private redoerModes(c: Card) {
    const types = new Set((c.overlays ?? []).map(printedType));
    const spell = types.has(SPELL) || [...types].some(t => !!(t & SPELL));
    const trap = [...types].some(t => !!(t & TRAP));
    const monster = types.size > 0 && [...types].some(t => t === 0 || !!(t & MONSTER));
    const bounce = this.foesOnField.filter(face);
    const danger = this.threatened(c) || this.defending(c);
    return {
      trap: trap && (this.ownTurn ? !!this.nightmarePain || this.best(bounce, 'return', false) >= 65 :
        this.interrupt(bounce, 'return', false) >= 82 || danger && this.best(bounce, 'return', false) >= 60),
      spell: spell && !this.m.drawLocked,
      monster: monster && danger,
    };
  }
  private defending(c: Card) {
    return !!this.m.defender && slot(this.m.defender) === slot(c) && !this.ownTurn;
  }

  private lightDark(c: Card) {
    return !!((c.attribute ?? 0) & 0x30) || [C.sp, C.typhon, C.zeus, C.ip, C.redoer, C.exciton].some(id => id === c.code);
  }
  private stopUnderTax(score: number, payoff: number, ...origins: number[]) {
    if (score <= 0 || this.m.drawLocked || !this.m.enemyDrawTaxes.length) return score;
    const draws = origins.reduce((n, loc) => n + this.m.enemyDrawTaxes.filter(code =>
      code === HAND_TRAPS.maxx || code === DRAW_HAND_TRAPS.purulia && loc === HAND ||
      code === DRAW_HAND_TRAPS.fuwalos && (loc === DECK || loc === EXTRA) ||
      code === DRAW_HAND_TRAPS.nyalus && (loc === GY || loc === BANISHED)).length, 0);
    if (!draws) return score;
    const established = this.live(C.rafflesia) || this.live(C.redoer) ||
      this.live(C.sera) && this.backrow.some(c => normalTrap(c) && c.code !== C.holeutea);
    return payoff >= draws * (established ? 105 : 72) ? score - 25 * draws : BLOCK;
  }
  private activation(c: Card, desc: number): number {
    const score = this.baseActivation(c, desc);
    if (score <= 0 || !this.m.enemyDrawTaxes.length) return score;
    const index = effect(c.code, desc);
    switch (c.code) {
      case C.exceed:
        return this.stopUnderTax(score, !this.live(C.rafflesia) && this.has(this.extra, C.rafflesia) ? 155 : 65,
          ...(c.location === HAND ? [HAND, DECK] : [DECK]));
      case C.arachnocampa:
        return this.stopUnderTax(score, this.backrow.some(x => this.threatened(x)) ? 185 :
          this.rk4.length === 1 && !this.live(C.rafflesia) ? 120 : 50, HAND);
      case C.regulus:
        return c.location === HAND ? this.stopUnderTax(score, 145, HAND) : score;
      case C.lily:
        return c.location === HAND ? this.stopUnderTax(score, this.therionRoute() ? 145 : 65, HAND) : score;
      case C.petal:
        return c.location === GY ? this.stopUnderTax(score, 135, GY) : score;
      case C.dionaea: case C.cularia: case C.allomerus:
        return index === 1 && c.code === C.dionaea ? score :
          this.stopUnderTax(score, !this.live(C.sera) || this.threatened(c) ? 125 : 60, GY);
      case C.princess:
        return c.location === HAND && !this.enemyLink ? this.stopUnderTax(score, 80, HAND) : score;
      case C.snowdrop:
        return c.location === HAND ? this.stopUnderTax(score, 155, HAND) : score;
      default:
        return score;
    }
  }

  private baseActivation(c: Card, desc: number): number {
    const code = c.code;
    const index = effect(code, desc);
    const enemy = this.enemyLink;
    const threat = this.threat();
    const from = enemy && this.fromEffect(enemy);
    const monsterLink = enemy && enemy.location !== SZ && (!from || !!(kind(from) & MONSTER));
    const ownMain = this.ownTurn && this.main;
    const extension = this.room && this.canSummon(c);
    if (disabled(c) && field(c) || c.location === SZ && this.m.impermColumns.has(c.sequence) ||
        this.m.spiralHandLock && this.lightDark(c) && (kind(c) & MONSTER)) return BLOCK;
    if (code === DARK_RULER_NO_MORE) {
      if (this.lethal() || !ownMain) return BLOCK;
      const value = boardSpellScore(c, this.frame, { drawLocked: this.m.drawLocked,
        drawProhibited: false, ownValue: x => this.retain(x as Card) });
      return value !== undefined && value > 0 ? value + 65 : BLOCK;
    }
    if (this.m.trapLimit && this.m.trapCount >= 1 && c.location !== GY && activeTrap(c)) return BLOCK;
    if (GENERIC_HANDTRAPS.has(code) && c.location === HAND && code !== C.ash && code !== C.ogre &&
        code !== C.imperm && !guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END)) return BLOCK;
    if (code === C.droll || code === C.fuwalos || [84192580, 87126721].includes(code)) {
      if (code === C.droll && this.state.phase > MP1 && this.state.phase !== MP2) return BLOCK;
      return drawHandTrapScore(c, this.frame, { drawLocked: this.m.drawLocked, ownDrawTaxActive: this.m.drawTax,
        opponentDrawTaxActive: this.m.enemyDrawTaxes.length > 0, canContinueWithoutSearch: this.live(C.sera) }) ?? BLOCK;
    }
    if (GENERIC_HANDTRAPS.has(code) && code !== C.imperm && !enemy && code !== C.nibiru) return BLOCK;
    if (GENERIC_HANDTRAPS.has(code) && code !== C.imperm && this.state.phase === END && threat < 95) return BLOCK;
    if (code === C.imperm || GENERIC_HANDTRAPS.has(code)) {
      const utility = standardHandTrapScore(c, this.frame, {
        stopDraw: () => !this.live(C.sera) || this.rk4.length >= 2, protectBoard: this.board.length > 0,
        preserveLightRoute: false, priorityFieldTargets: BOSSES, minimumAshThreat: 80, minimumFieldThreat: 84,
        opponentNormalUsed: this.m.enemyNormal, breakingBoard: ownMain,
      });
      if (utility !== undefined) return utility;
    }
    const guard = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.foesOnField.length > 0,
      foeGyLength: this.foeGrave.length,
    });
    if (guard === false && !(code === C.sp && index === 1 && this.threatened(c))) return BLOCK;
    if (HOLES.has(code) && code !== C.holeutea) return this.holeScore(code);
    switch (code) {
      case C.sera:
        return index === 1
          ? this.backroom > 0 && this.library.some(x => HOLES.has(x.code)) ? 345 : BLOCK
          : this.room && this.seraTargets().length ? this.stopUnderTax(350,
            this.seraTargets().some(x => x.code === C.pudica && this.best(this.foes.filter(f => this.special(f)), 'banish') >= 85 ||
              x.code === C.myrmeleo && this.foesOnField.some(f => f.location === SZ && this.removal(f) >= 65)) ? 150 :
              this.backroom && this.library.some(x => HOLES.has(x.code)) && !this.m.usedEffect(C.sera, 1, MZ) ? 95 : 40, DECK) : BLOCK;
      case C.holeutea:
        if (c.location === GY || index === 1) {
          const targets = this.grave.filter(x => TRAPTRIX.has(x.code) && x.code !== C.holeutea && this.canSummon(x));
          if (!extension || !targets.length) return BLOCK;
          const removal = this.best(this.foes.filter(x => this.special(x)), 'banish') >= 90 && this.has(targets, C.pudica);
          return ownMain || this.state.phase === END || removal || this.threatened(this.board.find(x => x.code === C.sera) ?? c)
            ? this.stopUnderTax(231, removal ? 150 : this.board.length ? 42 : 100, GY) : BLOCK;
        }
        if (!extension || !this.live(C.sera) && this.board.length && !ownMain) return BLOCK;
        if (this.m.setThisTurn.has(slot(c)) && !this.m.freeSetThisTurn.has(slot(c)) &&
            !this.hand.some(x => x.code !== C.holeutea && normalTrap(x))) return BLOCK;
        return ownMain || this.live(C.sera) && (this.state.phase === END || this.battlePhase || !enemy && this.state.phase <= STANDBY)
          ? this.stopUnderTax(ownMain ? 264 : 217, this.rk4.length && !this.live(C.rafflesia) ? 158 : 55, SZ,
            ...(ownMain && this.live(C.sera) && this.seraTargets().length ? [DECK] : [])) : BLOCK;
      case C.garden:
        if (c.location === HAND || !face(c)) return ownMain && !this.live(C.garden) ? 272 : BLOCK;
        if (index === 0 || desc === 0) return BLOCK;
        return this.ownTurn && this.board.some(x => x.sequence < 5 && this.retain(x) < 112) &&
          [...this.hand, ...this.grave].some(x => TRAPTRIX.has(x.code) && x.code !== C.holeutea && this.canSummon(x) &&
            (this.reviveValue(x) >= 145 || !this.live(C.sera) && STARTERS.has(x.code))) ? 210 : BLOCK;
      case C.mantis:
        if (index !== 1) return this.library.some(x => STARTERS.has(x.code)) && !this.m.drawLocked ? 341 : BLOCK;
        return this.backrow.some(x => !face(x) && this.threatened(x)) ? 277 : BLOCK;
      case C.myrmeleo:
        return index === 1 ? this.foesOnField.some(x => x.location === SZ) ? 328 : BLOCK
          : !this.m.drawLocked && this.library.some(x => HOLES.has(x.code)) ? 341 : BLOCK;
      case C.pudica:
        return index === 1 ? this.best(this.foes.filter(x => this.special(x)), 'banish') > 45 ? 333 : BLOCK
          : !this.access(C.garden) && !this.m.drawLocked && this.has(this.library, C.garden) ? 338 : BLOCK;
      case C.dionaea:
        if (index === 1) return this.backroom > 0 && this.grave.some(x => HOLES.has(x.code)) ? 327 : BLOCK;
        return this.room && this.grave.some(x => TRAPTRIX.has(x.code) && this.canSummon(x)) ? 340 : BLOCK;
      case C.arachnocampa:
        if (!extension || !this.board.some(x => face(x) && TRAPTRIX.has(x.code))) return BLOCK;
        if (ownMain) return this.futureGeneric() ? 130 : this.live(C.sera) ? 245 : 210;
        return this.live(C.sera) && (this.backrow.some(x => this.threatened(x)) || this.state.phase === END ||
          !this.m.usedEffect(C.sera, 1, MZ) && this.backroom > 0 && this.library.some(x => HOLES.has(x.code))) ? 221 : BLOCK;
      case C.genlisea: {
        const grave = this.grave.filter(x => HOLES.has(x.code));
        return this.live(C.sera) && this.backroom >= 2 && this.library.some(x => HOLES.has(x.code) &&
          grave.some(y => x.code !== y.code)) ? 254 : BLOCK;
      }
      case C.exceed:
        return extension && (index === 0 || c.location === HAND ?
          this.board.filter(x => x.sequence < 5).length <= 3 && this.has(this.library, C.exceed) : this.has(this.library, C.exceed)) ? 361 : BLOCK;
      case C.rafflesia: {
        if (c.overlays?.length === 0 || this.m.usedEffect(code, 0, MZ)) return BLOCK;
        const best = rank(this.library.filter(x => HOLES.has(x.code)), x => this.holeScore(x.code, true))[0];
        return best && best.score > 0 ? best.score - 2 + Number(this.live(C.sera) && !this.m.usedEffect(C.sera, 1, MZ)) * 5 : BLOCK;
      }
      case C.pinguicula:
        if (index === 1) return this.m.ownRemovedFoes.size || this.chains.some(e => e.owner === 0) ||
          this.foeGrave.some(x => kind(x) & MONSTER) || this.cards.some(x => x.controller === 1 && x.location === BANISHED) ? 305 : BLOCK;
        return ownMain && !this.m.drawLocked && c.overlays?.length !== 0 && this.library.some(x => STARTERS.has(x.code)) ? 252 : BLOCK;
      case C.cularia:
        return this.ownTurn && this.state.phase === END && this.room &&
          this.grave.some(x => TRAPTRIX.has(x.code) && this.canSummon(x)) ? 295 : BLOCK;
      case C.allomerus:
        if (!this.room) return BLOCK;
        return index === 1 ? (this.m.ownRemovedFoes.size > 0 || this.foeGrave.some(x => kind(x) & MONSTER)) ? 291 : BLOCK :
          ownMain && c.overlays?.length !== 0 && this.grave.some(x => x.level === 4 && ((x.race ?? 0) & TRAPTRIX_RACES) &&
            this.canSummon(x) && this.reviveValue(x) >= 130) ? 231 : BLOCK;
      case C.atypus:
        return ownMain && this.foesOnField.some(x => face(x) &&
          (x.location === MZ ? publicNegationTargetValue(x, this.context) >= 50 : this.removal(x) >= 65)) ? 306 : BLOCK;
      case C.redoer: {
        if (index === 0 || this.state.phase === STANDBY && desc === 0) return 312;
        const modes = this.redoerModes(c);
        if (modes.trap || modes.monster) return 256;
        return modes.spell && this.state.phase === END ? 218 : BLOCK;
      }
      case C.zeus:
        return zeusReload(desc) ? 300 : zeusWipe(c, this.chains, this.wipe(c, false) >= 85) ? 263 : BLOCK;
      case C.exciton:
        return this.wipe(c, true) >= 90 && !this.lethal() ? 276 : BLOCK;
      case C.typhon:
        return ownMain && this.best(this.foes, 'return', false) >= 58 ? 251 : BLOCK;
      case C.dugares:
        return ownMain && (this.doubledDamage() >= this.state.lp[1] || !this.m.drawLocked && this.hand.length <= 1) ? 238 : BLOCK;
      case C.ash: case C.nibiru: case C.ogre: case C.imperm: return BLOCK;
      case C.called:
        return calledEffectTarget(c, this.frame) !== undefined ||
          !!enemy && this.foeGrave.some(x => kind(x) & MONSTER && enemy.targets.some(t => slot(t) === slot(x))) && threat >= 85 ? 280 : BLOCK;
      case C.judgment:
        return this.m.pending.length > 0 &&
          this.seenFoeSummons(true).some(s => this.removal(s.card, 'banish', false) >= 86) ||
          threat >= 105 || this.chains.some(e => e.owner === 1 && publicEffectClearsBackrow(e)) ? 274 : BLOCK;
      case C.ironThunder: {
        if (!enemy || threat < 95 || publicProtocolProtection(enemy, this.frame)) return BLOCK;
        const onField = enemy.location === MZ || enemy.location === SZ;
        const enemyCol = onField && enemy.sequence !== undefined
          ? (enemy.location === SZ && enemy.sequence >= 5 ? -1
            : enemy.location === MZ && enemy.sequence === 5 ? 3
            : enemy.location === MZ && enemy.sequence === 6 ? 1
            : enemy.sequence >= 0 && enemy.sequence < 5 ? 4 - enemy.sequence : -1)
          : -1;
        const ownCol = (x: Card) => x.location === MZ && x.sequence === 5 ? 1
          : x.location === MZ && x.sequence === 6 ? 3
          : x.location === SZ && x.sequence >= 5 ? -1 : x.sequence;
        const foeCol = (x: Card) => x.location === MZ && x.sequence === 5 ? 3
          : x.location === MZ && x.sequence === 6 ? 1
          : x.location === SZ && x.sequence >= 5 ? -1 : 4 - x.sequence;
        const savedByNegate = (x: Card) =>
          x.location === MZ && publicEffectClearsBoard(enemy) ||
          x.location === SZ && publicEffectClearsBackrow(enemy);
        const collateral = enemyCol >= 0
          ? this.own.filter(x => field(x) && ownCol(x) === enemyCol && slot(x) !== slot(c) &&
              x.destructible !== false && !savedByNegate(x))
          : [];
        const ownLoss = collateral.reduce((sum, x) =>
          sum + Math.max(this.retain(x), boss(x) ? 140 : HOLES.has(x.code) ? 85 : 0), 0);
        const foeBonus = enemyCol >= 0
          ? this.foesOnField
              .filter(x => !(x.location === enemy.location && x.sequence === enemy.sequence) && foeCol(x) === enemyCol)
              .reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)) * 0.5, 0)
          : 0;
        const lpPenalty = this.state.lp[0] <= 2000 ? 45 : this.state.lp[0] <= 4000 ? 20 : 10;
        return threat + foeBonus - ownLoss - lpPenalty >= 45 ? 271 : BLOCK;
      }
      case C.evenly:
        return this.foesOnField.length - this.own.filter(field).length - Number(c.location === HAND) >= 2 ? 309 : BLOCK;
      case C.allure:
        if (c.location === GY) return this.cards.some(x => x.controller === 0 && x.location === BANISHED &&
          (normalTrap(x) || x.level === 4 && ((x.race ?? 0) & TRAPTRIX_RACES))) ? 178 : BLOCK;
        return ownMain && !this.m.drawLocked && this.hand.some(x =>
          (normalTrap(x) || x.level === 4 && ((x.race ?? 0) & TRAPTRIX_RACES)) && this.retain(x) < 76) ? 230 : BLOCK;
      case C.regulus:
        if (index === 0 || c.location === HAND) return ownMain && extension && this.backroom > 0 &&
          this.therionEquip(code).length ? 278 : BLOCK;
        return threat >= 88 && (this.hand.some(x => THERION.has(x.code)) ||
          this.own.some(x => field(x) && face(x) && THERION.has(x.code))) ? 268 + threat / 10 : BLOCK;
      case C.lily:
        if (c.location === HAND) return ownMain && extension && this.backroom > 0 &&
          this.therionEquip(code).length && (!this.has(this.hand, C.regulus) || this.has(this.library, C.ring) ||
          this.foes.length > 0 || !this.live(C.lily)) ? 265 : BLOCK;
        return ownMain && this.has(this.library, C.ring) && !this.access(C.ring) && !this.m.drawLocked &&
          (this.needsRegulusFuel() ||
            this.own.some(x => x.code !== C.lily && (x.location === HAND || field(x)) && this.retain(x) < 105)) ? 260 : BLOCK;
      case C.ring:
        return c.location === HAND || !face(c) ? ownMain && !this.live(C.ring) ?
          this.live(C.garden) && this.m.ownNormal < 2 && this.hand.some(x => STARTERS.has(x.code)) ? 208 : 268 : BLOCK :
          index === 1 ? this.grave.some(x => THERION.has(x.code)) ? 301 : BLOCK : BLOCK;
      case C.merrymaker:
        return index === 0 ? this.has(this.library, C.sargas) ? 240 : BLOCK :
          this.threatened(c) || this.defending(c) ? 248 : BLOCK;
      case C.sargas:
        return index === 2 ? this.best() >= 47 ? 305 : BLOCK :
          ownMain && !this.m.drawLocked && this.library.some(x => THERION.has(x.code) || x.code === C.ring) ? 277 : BLOCK;
      case C.mardel: return !this.m.drawLocked && this.library.some(plant) ? 337 : BLOCK;
      case C.raikaBloom:
        if (c.location === HAND || !face(c)) return ownMain && !this.live(code) ? 258 : BLOCK;
        return ownMain && (this.raikaBloomRevive() || !this.m.drawLocked && this.library.some(x => RAIKA_MAIN.has(x.code))) ? 246 : BLOCK;
      case C.seed:
        return !this.futureGeneric() && this.library.some(x => RAIKA_MAIN.has(x.code) && x.code !== C.seed ||
          x.code === C.raikaBloom || x.code === C.huntingDance) ? 336 : this.m.intent?.kind === 'summon' ? 336 : BLOCK;
      case C.evilEye:
        if (c.location === BANISHED || index === 1) return 310;
        return ownMain && this.room && this.hand.some(x => x.code !== C.evilEye && ((x.race ?? 0) & RAIKA_RACES) &&
          this.canSummon(x)) ? this.live(C.sera) ? 240 : 212 : BLOCK;
      case C.armorLizard:
        return ownMain && this.best(this.foes.filter(x => face(x) && !((x.race ?? 0) & RAIKA_RACES)), 'return') >= 75 &&
          this.hand.some(x => ((x.race ?? 0) & RAIKA_RACES) && this.retain(x) < 92) ? 251 : BLOCK;
      case C.cicada:
        return this.room && this.grave.some(x => x.code !== code && !!x.level && x.level <= 4 && this.canSummon(x)) ? 317 : BLOCK;
      case C.samurai:
        if (c.location === GY || index === 1) return this.raikaRevive(c) ? 201 : BLOCK;
        return ownMain && !this.futureGeneric() && this.room && this.grave.some(x => RAIKA_MAIN.has(x.code) && this.canSummon(x)) ? 263 : BLOCK;
      case C.shrine:
        if (c.location === GY || index === 1) return this.raikaRevive(c) ? 195 : BLOCK;
        return ownMain && !this.m.drawLocked && this.has(this.library, C.huntingDance) &&
          this.grave.filter(x => ((x.race ?? 0) & RAIKA_RACES)).length >= 2 ? 264 : BLOCK;
      case C.raikaMoon:
        if (c.location === GY || index === 1) return this.raikaRevive(c) ? 203 : BLOCK;
        return ownMain && this.best(this.foesOnField.filter(x => x.location === SZ)) > 0 ? 274 : BLOCK;
      case C.chainCoils: {
        if (c.location === GY || index === 1) return this.raikaRevive(c) ? 205 : BLOCK;
        const reserves = this.hand.filter(x => GENERIC_HANDTRAPS.has(x.code)).length;
        return monsterLink && !this.ownTurn && this.state.phase <= MP1 && (reserves < 2 || threat >= 90) ? 206 : BLOCK;
      }
      case C.stag:
        if (c.location === GY) return this.raikaRevive(c) ? 210 : BLOCK;
        return this.foes.filter(x => this.removal(x, 'destroy', false) >= 55).length >= 2 ||
          this.foes.length > 0 && this.board.some(x => x.code !== C.stag && this.retain(x) < 65) && this.best(this.foes) >= 95 ? 313 : BLOCK;
      case C.huntingDance:
        return this.interrupt() >= 82 || ownMain && this.best() >= 75 || c.location === GY && this.best(this.foes) >= 60 ? 255 : BLOCK;
      case C.petal:
        if (c.location === GY || index === 1) return this.room && this.canSummon(c) && this.board.every(plant) ? 302 : BLOCK;
        return ownMain && !this.pendingNonPlant() && this.library.some(x => RIKKA.has(x.code) && x.code !== C.petal) ?
          this.liveSnowdropLine() || this.has(this.hand, C.mudan) ? 280 : 248 : BLOCK;
      case C.princess:
        if (c.location === MZ && this.ownTurn && !enemy) return BLOCK;
        if (enemy) {
          const tributeValue = Math.max(0, ...this.konkonTargets.map(x => this.rikkaReleaseValue(x, true)));
          return monsterLink && this.fundedPrincess() && (threat >= 84 || tributeValue >= 100 && threat >= 60) ?
            tributeValue >= 85 ? 338 : 283 : BLOCK;
        }
        if (c.location !== HAND || !ownMain || this.pendingNonPlant() || !extension) return BLOCK;
        if (this.live(C.konkon) && this.board.some(x => face(x) && RIKKA.has(x.code)) &&
            !this.has(this.grave, C.princess) && this.hand.filter(x => x.code === C.princess).length < 2 &&
            !(this.rk4.length && this.has(this.extra, C.strenna) && this.grave.some(plant))) return BLOCK;
        return this.rk4.length && this.plantRanks(4) ||
          this.board.some(plant) && (this.has(this.extra, C.jasmine) || this.has(this.hand, C.mudan)) ? 245 : BLOCK;
      case C.mudan:
        return c.location !== HAND || index === 1 ? this.library.some(x => [C.glamour, C.konkon, C.sheet].includes(x.code)) &&
          !this.m.drawLocked ? 336 : BLOCK : ownMain && this.canSummon(c) && this.rikkaTribute() ? 252 : BLOCK;
      case C.snowdrop:
        if (c.location === HAND) return ownMain && this.canSummon(c) && this.rikkaTribute() && !this.pendingNonPlant() &&
          this.hand.some(x => plant(x) && x.code !== code) ? this.liveSnowdropLine() ? 271 : 248 : BLOCK;
        return ownMain && this.snowdropLevel() > 0 && this.plantRanks(this.snowdropLevel()) ?
          Number(this.board.filter(x => plant(x) && x.level === this.snowdropLevel()).length < 2) * 258 : BLOCK;
      case C.hellebore:
        if (c.location === GY) return ownMain && this.canSummon(c) && this.rikkaTribute() ? 226 : BLOCK;
        return monsterLink && enemy.targets.some(t => t.controller === 0 && t.location === MZ) && threat >= 82 ? 281 : BLOCK;
      case C.glamour:
        if (!ownMain || this.m.drawLocked || !this.library.some(x => RIKKA.has(x.code))) return BLOCK;
        if (index !== 1) return 250;
        return this.rikkaTribute() && (this.konkonTargets.some(x => this.rikkaReleaseValue(x, true) >= 78) ||
          this.board.filter(plant).length >= 2 || this.board.some(x => x.code === C.strenna && x.overlays?.length)) ? 258 : BLOCK;
      case C.konkon:
        return c.location === HAND || !face(c) ? ownMain && !this.live(code) ? 256 : BLOCK :
          ownMain && this.board.some(x => RIKKA.has(x.code)) && this.backroom > 0 && !this.pendingNonPlant() &&
          this.library.some(x => [C.glamour, C.sheet].includes(x.code)) ? 255 : BLOCK;
      case C.sheet: {
        const targets = this.foes.filter(x => !this.trapImmune(x) && publicNegationTargetValue(x, this.context) >= 75);
        if (index !== 1) return targets.length && !enemy && (this.ownTurn ? this.main : this.state.phase <= MP1) ? 232 : BLOCK;
        const pairs = this.konkonTargets.filter(x => targets.some(y => !sameCard(x, y)));
        if (pairs.some(x => this.rikkaReleaseValue(x, true) >= 82)) return 315;
        return this.ownRikkaTribute() && (this.interrupt(targets, 'send') >= 86 ||
          this.board.some(x => this.promotableStrenna(x)) && this.best(targets, 'send') >= 80) ? 263 : BLOCK;
      }
      case C.strenna:
        if (index === 1) return this.room && [...this.extra, ...this.grave].some(x => plant(x) && (x.rank ?? 0) >= 5 && this.canSummon(x)) ? 330 : BLOCK;
        return ownMain && this.grave.some(x => plant(x) || RIKKA.has(x.code)) &&
          (c.overlays?.length !== 1 || !this.promotableStrenna(c) || !this.strennaPayoff()) ? 236 : BLOCK;
      case C.teardrop: {
        if (index === 1) return 311;
        if (c.overlays?.length === 0 || !this.ownTurn && c.overlays && !c.overlays.some(code => plant(candidate(code, OVERLAY))))
          return BLOCK;
        const targets = this.foes.filter(x => this.rikkaReleaseValue(x, false) >= 65);
        return (ownMain ? Math.max(...targets.map(x => this.rikkaReleaseValue(x, false))) :
          Math.max(this.interrupt(targets, 'send'), ...targets.map(x =>
            this.m.battleActor && slot(x) === slot(this.m.battleActor) ? this.rikkaReleaseValue(x, false) : 0))) >= 80 ? 259 : BLOCK;
      }
      case C.hyperyton:
        return this.ownTurn ? this.chains.at(-1)?.owner === 0 ? 218 : BLOCK : threat >= 87 ? 273 : BLOCK;
      case C.jasmine:
        if (index === 1) return this.library.some(plant) && !this.m.drawLocked ? 313 : BLOCK;
        return ownMain && this.library.some(x => plant(x) && this.canSummon(x)) && this.board.some(x =>
          x.code !== code && this.retain(x) < 125) ? 259 : BLOCK;
      case C.benghalancer:
        if (c.location === GY) return this.room && this.canSummon(c) &&
          this.grave.filter(x => kind(x) & LINK).length >= 2 ? 202 : BLOCK;
        return (ownMain ? this.best(this.foes, 'return') : this.interrupt(this.foes, 'return')) >= 85 &&
          this.foes.some(x => (kind(x) & EFFECT) && atk(x) < this.state.lp[0] && this.removal(x, 'return') >= 75) ? 253 : BLOCK;
      case C.dryas: case C.dryades: case C.melias: case C.dryatrentiay: case C.sowing: case C.healer: case C.bloomSunavalon:
        return this.sunavalonEffect(c, index);
      case C.sp:
        if (index === 1) return enemy && (this.threatened(c) || this.best(this.foes, 'banish') >= 82 &&
          this.board.some(x => x.code === C.sp || this.retain(x) < 110)) ? 262 : BLOCK;
        if (this.ownTurn && this.state.phase === MP1 && this.lethal() && this.damage(this.attackers, false) < this.state.lp[1]) return BLOCK;
        return Math.max(this.best(this.foesOnField, 'banish'), ...this.foeGrave.map(x =>
          publicGraveRemovalValue(x, this.context))) >= 40 ? 316 : BLOCK;
      case C.ip:
        return !this.ownTurn && this.main && this.board.some(x => x.code !== C.ip && this.retain(x) < 115) &&
          this.has(this.extra, C.sp) && this.canSummon(candidate(C.sp, EXTRA)) && (this.foesOnField.length || this.foeGrave.length) ? 225 : BLOCK;
      case C.trapTrick: {
        const choices = this.trapTrickOptions();
        if (this.backroom <= 0 || !choices.length || this.m.trapLimit) return BLOCK;
        if (ownMain && this.has(choices, C.holeutea) && this.live(C.sera) && (!this.access(C.holeutea) ||
            !this.hand.some(x => x.code !== C.holeutea && normalTrap(x)))) return 269;
        return !this.ownTurn && (this.state.phase <= MP1 || choices.some(x => this.holeScore(x.code) > 0)) ? 212 : BLOCK;
      }
      case C.arias:
        if (c.location === GY) return extension ? 296 : BLOCK;
        return this.backroom > 0 && this.hand.some(x => normalTrap(x) &&
          (x.code === C.holeutea && this.live(C.sera) || this.holeScore(x.code) > 0 ||
            !this.ownTurn && this.state.phase <= MP1 && this.retain(x) >= 75)) ? 233 : BLOCK;
      case C.heavenlyPrison:
        return index === 1 ? extension ? 303 : BLOCK :
          ownMain && this.backrow.some(x => !face(x)) ? 201 : BLOCK;
      case C.spiral: {
        const value = ownMain ? this.best(this.foes, 'return') : this.interrupt(this.foes, 'return');
        const plannedBoss = [...this.board, ...this.extra].some(x => this.lightDark(x) &&
          (x.location === MZ && face(x) && !disabled(x) || x.code === C.sp && !!this.linkGroup(x) ||
           x.code === C.zeus && this.board.some(m => (m.overlays?.length ?? 0) > 0) ||
           x.code === C.typhon && this.state.turn > 1));
        const handCost = c.location === HAND && !this.m.spiralHandLock && plannedBoss ? 36 : 0;
        return value >= (this.grave.some(activeTrap) ? 78 : 101) + handCost ||
          c.location === HAND && this.defenderDanger() && this.foes.some(x => this.m.battleActor &&
            slot(x) === slot(this.m.battleActor) && this.removal(x, 'return') > 0) ? 254 : BLOCK;
      }
      case C.mirrorForce: case C.drowning:
        return !this.ownTurn && this.battlePhase && this.foes.some(x => face(x) && (x.position ?? ATTACK) & ATTACK) &&
          (this.defenderDanger() || this.foes.filter(x => face(x) && (x.position ?? ATTACK) & ATTACK).length >= 2) ? 267 : BLOCK;
      case C.spellDeflector:
        return enemy?.location === SZ && threat >= 85 && !!(from && kind(from) & (0x10000 | 0x20000 | 0x40000 | 0x80000)) ? 262 : BLOCK;
      case C.chickenGame:
        if (c.location === HAND || !face(c)) return ownMain && !this.live(C.garden) && !this.live(C.konkon) &&
          this.state.lp[0] > 1700 ? 267 : BLOCK;
        return index === 0 && !this.m.drawLocked && this.state.lp[0] > 1700 ? 266 : BLOCK;
      default: return BLOCK;
    }
  }

  private raikaBloomRevive() {
    return this.room && this.own.some(x => (x.location === HAND || x.location === GY || x.location === BANISHED) &&
      RAIKA_MAIN.has(x.code) && this.canSummon(x) && (x.code !== C.seed || !this.futureGeneric()));
  }
  private pendingNonPlant() {
    if (this.plantOnly) return false;
    const exceed = this.has(this.hand, C.exceed) && this.has(this.library, C.exceed) &&
      this.board.filter(c => c.sequence < 5).length <= 3 && !this.m.usedEffect(C.exceed, 0, HAND);
    const seraOpening = !this.live(C.sera) && this.has(this.extra, C.sera) &&
      (this.board.some(x => STARTERS.has(x.code) && face(x)) ||
        this.m.ownNormal === 0 && this.hand.some(x => STARTERS.has(x.code)));
    const offered = (code: number) => this.choices.some(c => c.label === L.special && c.card?.code === code);
    const rankFour = this.rk4.length >= 2 && (offered(C.redoer) && this.rk4.some(c => c.code === C.holeutea) ||
      offered(C.merrymaker) && this.has(this.extra, C.sargas));
    const boardBreaker = this.foesOnField.length > 0 && (offered(C.zeus) && this.board.some(x => this.zeusOverlayValue(x) > 0) ||
      !!this.nightmarePain && offered(C.atypus));
    return exceed || seraOpening || rankFour || boardBreaker ||
      this.has(this.hand, C.regulus) && !!this.therionEquip(C.regulus).length;
  }
  private plantRanks(level: number) {
    return this.extra.some(c => plant(c) && c.rank === level && this.canSummon(c));
  }
  private snowdropLevel() {
    const candidates = this.board.filter(x => plant(x) && face(x) && x.level && this.plantRanks(x.level));
    return rank(candidates, x => x.level === 8 ? 100 : x.level === 9 ? 98 : x.level === 4 ? 90 : 0)[0]?.item.level ?? 0;
  }
  private sunavalonEffect(c: Card, index: number) {
    switch (c.code) {
      case C.dryas: return index === 0 ? this.has(this.library, C.sowing) && !this.m.drawLocked ? 331 : BLOCK :
        this.room && this.has(this.extra, C.healer) ? 322 : BLOCK;
      case C.dryades: case C.melias: return this.room ? 307 : BLOCK;
      case C.dryatrentiay: return index === 0 ? this.has(this.library, C.bloomSunavalon) && !this.m.drawLocked ? 330 : BLOCK :
        this.best() >= 70 && this.board.some(x => x.code !== c.code && (kind(x) & LINK) && plant(x) && this.retain(x) < 115) ? 257 : BLOCK;
      case C.sowing:
        return c.location === GY ? 295 :
          this.state.lp[0] > 1000 && this.room && !this.pendingNonPlant() && this.has(this.library, C.loci) ? 257 : BLOCK;
      case C.healer: return 323;
      case C.bloomSunavalon: return this.live(C.dryatrentiay) && this.foes.some(x => publicNegationTargetValue(x, this.context) >= 75) ? 249 : BLOCK;
      default: return BLOCK;
    }
  }

  private trapTrickOptions() {
    return this.library.filter(x => x.code !== C.trapTrick && normalTrap(x) &&
      this.library.filter(y => y.code === x.code).length >= 2 &&
      (this.holeScore(x.code) > 0 || x.code === C.holeutea && this.live(C.sera) && this.room ||
        this.state.phase <= MP1 && [C.imperm, C.spiral].includes(x.code)));
  }
  private defenderDanger() {
    const ally = this.board.find(x => this.defending(x));
    return !ally && !this.board.length || !!ally &&
      this.foes.some(x => atk(x) >= ((ally.position ?? ATTACK) & ATTACK ? atk(ally) : ally.defense ?? 0));
  }
  private wipe(source: Card, destroy: boolean) {
    if (destroy) return excitonGain(this.state, source, c =>
      this.threatened(c) || this.live(C.rafflesia) && c.code !== C.rafflesia && TRAPTRIX.has(c.code) ?
        0 : this.retain(c) * 0.72, c => this.removal(c, 'destroy', false));
    const benefits = this.foesOnField.reduce((n, c) => n + zeusThreat(c, this.removal(c, 'send', false)), 0);
    const losses = this.own.filter(x => field(x) && !sameCard(x, source))
      .reduce((n, x) => n + (this.threatened(x) ? 0 : this.retain(x) * 0.72), 0);
    return benefits - losses;
  }

  private normalScore(c: Card) {
    const guard = guardNormalSummon(c.code, c.level ?? 0);
    if (guard !== undefined || !this.unlocked) return guard ?? BLOCK;
    const opening = !this.live(C.sera) && this.has(this.extra, C.sera) && this.canSummon(candidate(C.sera, EXTRA));
    const baseline = opening ? 255 : this.live(C.sera) ? 224 : 195;
    switch (c.code) {
      case C.mantis: return baseline + (this.has(this.library, C.arachnocampa) && !this.has(this.hand, C.arachnocampa) ? 26 : 17);
      case C.myrmeleo: {
        const canSearch = !this.m.drawLocked && this.library.some(x => HOLES.has(x.code) && x.code !== C.holeutea);
        const fundsHoleutea = canSearch && (opening || this.live(C.sera)) && this.access(C.holeutea) &&
          this.unlocked && !this.m.usedEffect(C.holeutea, 0, SZ) &&
          !this.hand.some(x => x.code !== C.holeutea && normalTrap(x));
        return baseline + (this.nightmarePain && this.live(C.garden) ? 42 : fundsHoleutea ? 37 : canSearch ? 23 : 5);
      }
      case C.pudica:
        return baseline + (!this.access(C.garden) && this.has(this.library, C.garden) ?
          this.hand.some(x => x.code !== c.code && STARTERS.has(x.code)) ? 35 : 18 : 0);
      case C.dionaea: return baseline + (this.grave.some(x => TRAPTRIX.has(x.code) && this.canSummon(x)) ? 42 : -12);
      case C.genlisea: return baseline - 8;
      case C.arachnocampa: return baseline - 15;
      case C.seed: return opening && this.hand.some(x => STARTERS.has(x.code)) ? 217 : 249;
      case C.evilEye: case C.armorLizard: case C.cicada:
        return this.hand.some(x => STARTERS.has(x.code) || x.code === C.seed) ? BLOCK :
          this.has(this.extra, C.samurai) && (this.board.length || this.hand.some(x => RAIKA_MAIN.has(x.code) && x.code !== c.code)) ? 160 : BLOCK;
      case C.petal:
        if (this.liveSnowdropLine() && !this.hand.some(x => normalTrap(x) && x.code !== C.holeutea) &&
            this.hand.filter(x => STARTERS.has(x.code)).length <= 1) return 292;
        return opening && this.hand.some(x => STARTERS.has(x.code)) ? 219 : 252;
      case C.princess: return this.live(C.sera) && this.rk4.length === 1 ? 208 : BLOCK;
      case C.loci: return this.has(this.extra, C.dryas) ? 254 : BLOCK;
      default: return BLOCK;
    }
  }

  private retain(c: Card) {
    if (disabled(c) && field(c)) return 30;
    if (c.code === C.strenna && c.overlays?.length && this.extra.some(x => plant(x) && (x.rank ?? 0) >= 5)) return 55;
    if (boss(c) && c.location === MZ) return 170;
    if (c.code === C.holeutea) return c.location === MZ ? 20 : c.location === GY ? 91 : 122;
    if (STARTERS.has(c.code)) {
      if (c.location === MZ) return c.code === C.arachnocampa && this.backrow.length >= 2 ? 85 : 46 + atk(c) / 100;
      if (c.location === HAND) return this.hand.filter(x => STARTERS.has(x.code)).length <= 1 ? 140 : 81;
      return this.reviveValue(c) >= 150 ? 93 : 59;
    }
    if (c.code === C.exceed) return c.location === MZ ? 22 : this.has(this.library, C.exceed) ? 96 : 26;
    if (c.code === C.petal) return c.location === MZ && this.ownTurn && !this.m.usedEffect(C.petal, 0, MZ) ? 88 : 25;
    if (c.code === C.princess) return c.location === GY || c.location === HAND && this.board.some(x => RIKKA.has(x.code)) ? 96 : 38;
    if (c.code === C.cicada) return c.location === MZ ? 25 : 61;
    if (c.code === C.evilEye) return c.location === GY ? 31 : 65;
    if (c.code === C.regulus || c.code === C.lily) return c.location === HAND && this.has(this.grave, c.code) ? 66 : 102;
    if (c.code === C.garden || c.code === C.konkon || c.code === C.ring) return face(c) && c.location === SZ ? 105 : 70;
    if (c.code === C.evenly) return this.backrow.length > 1 || this.foesOnField.length < 2 && this.ownTurn ? 29 : 100;
    if (c.code === C.imperm || c.code === C.judgment || c.code === C.ironThunder) return 105;
    if (HOLES.has(c.code)) return Math.max(35, this.holeStock(c, false) - (this.live(C.rafflesia) ? 10 : 0));
    if (RAIKA_LINKS.has(c.code)) return c.location === GY ? 95 : 81;
    if (RIKKA.has(c.code) || RAIKA_MAIN.has(c.code) || GENERIC_HANDTRAPS.has(c.code)) return 78;
    if (activeTrap(c)) return 50;
    return 30 + atk(c) / 100;
  }

  private linkGroup(target: Card) {
    const code = target.code;
    const rating = target.link ?? 0;
    const min = rating === 1 ? 1 : 2;
    const valid = this.board.filter(c => {
      if (!face(c)) return false;
      if (code === C.sera) return TRAPTRIX.has(c.code) && !(kind(c) & LINK);
      if (code === C.dryas) return plant(c) && c.level !== undefined && c.level <= 4 && !(kind(c) & EFFECT);
      if (code === C.jasmine || code === C.benghalancer || SUNAVALON.has(code)) return plant(c);
      if (code === C.ip) return !(kind(c) & LINK);
      if (code === C.sp) return !!(kind(c) & EFFECT);
      if (code === C.cularia) return !!((c.race ?? 0) & TRAPTRIX_RACES);
      if ([C.stag, C.raikaMoon].includes(code)) return !!((c.race ?? 0) & RAIKA_RACES);
      return true;
    });
    let best: Card[] | undefined;
    let score = -Infinity;
    const visit = (group: Card[], start: number, sum: number, weight: number) => {
      if (sum === rating && group.length >= min) {
        if ([C.atypus, C.samurai, C.shrine, C.chainCoils].includes(code) && !group.some(x =>
          !!((x.race ?? 0) & (code === C.atypus ? TRAPTRIX_RACES : RAIKA_RACES)))) return;
        if ((code !== C.samurai || group.length === 2) && (code !== C.jasmine || group.length === 2) &&
            (code !== C.ip && code !== C.sp && code !== C.cularia || group.length === 2) && weight > score) {
          score = weight;
          best = group;
        }
      }
      if (sum >= rating) return;
      for (let i = start; i < valid.length; i++) {
        const c = valid[i];
        const next = weight + this.materialScore(c, code);
        visit([...group, c], i + 1, sum + 1, next);
        if ((c.link ?? 0) > 1) visit([...group, c], i + 1, sum + c.link!, next);
      }
    };
    visit([], 0, 0, 0);
    return best;
  }

  private therionRoute() {
    if (!this.canSummon(candidate(C.sargas, EXTRA)) || this.m.drawLocked || this.live(C.regulus) ||
        ![...this.hand, ...this.library].some(x => x.code === C.regulus)) return false;
    if (this.therionEquip(C.regulus).length) return true;
    const lilyAccess = [...this.hand, ...this.library].some(x => x.code === C.lily) ||
      this.has(this.hand, C.ring) && this.has(this.library, C.lily);
    // Xyz materials stay attached to Sargas. Only cards already in the GY can fuel Lily.
    return this.live(C.lily) || lilyAccess && this.therionEquip(C.lily).length > 0 &&
      this.has(this.library, C.ring) && this.canSummon(candidate(C.lily, HAND));
  }

  private zeusPlatform(c: Card) {
    if (c.controller !== 0 || c.location !== MZ || !(kind(c) & XYZ) || !face(c)) return BLOCK;
    const materials = c.overlays?.length ?? 0;
    if (!materials) return BLOCK;
    const funded = Math.floor((materials + 1) / 2);
    const retainedEffect = disabled(c) ? 0 : this.retain(c);
    return 200 + funded * 90 - retainedEffect / 2;
  }

  private zeusOverlayValue(c: Card) {
    const platform = this.zeusPlatform(c);
    if (platform <= 0) return platform;
    const cutsRafflesia = c.code === C.rafflesia && !disabled(c) && this.library.some(x => HOLES.has(x.code)) &&
      !this.threatened(c);
    return this.wipe(c, false) >= (cutsRafflesia ? 125 : 90) ? platform : BLOCK + 1;
  }

  private summonScore(c: Card) {
    const score = this.baseSummonScore(c);
    const payoff = c.code === C.sera ? 150 : c.code === C.zeus ? 220 :
      [C.rafflesia, C.redoer, C.teardrop, C.hyperyton].some(id => id === c.code) ? 115 :
      c.code === C.atypus && score >= 380 ? 1000 : 62;
    return this.stopUnderTax(score, payoff, c.location);
  }

  private baseSummonScore(c: Card) {
    const code = c.code;
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined || !this.canSummon(c) || this.m.spiralHandLock && this.lightDark(c)) return guard ?? BLOCK;
    if (kind(c) & LINK) return this.linkScore(c);
    switch (code) {
      case C.rafflesia:
        return !this.live(code) && this.library.some(x => HOLES.has(x.code) && x.code !== C.holeutea) ? 244 : BLOCK;
      case C.redoer:
        if (this.live(code)) return BLOCK;
        return this.rk4.some(x => x.code === C.holeutea) ? 254 :
          !this.live(C.rafflesia) && this.has(this.extra, C.rafflesia) ? 191 : 224;
      case C.pinguicula:
        return !this.live(code) && (this.has(this.hand, C.arachnocampa) ||
          this.has(this.library, C.arachnocampa) && !this.m.usedEffect(C.arachnocampa, 0, HAND)) ? 242 : !this.live(code) ? 209 : BLOCK;
      case C.cicada:
        return this.ownTurn && this.board.some(x => ((x.race ?? 0) & RAIKA_RACES) && this.retain(x) < 110) &&
          this.own.some(x => x.location === BANISHED && ((x.race ?? 0) & RAIKA_RACES)) ? 245 : BLOCK;
      case C.seed:
        return this.ownTurn && !this.futureGeneric() && this.hand.some(x => x.code !== c.code && ((x.race ?? 0) & RAIKA_RACES) &&
          this.retain(x) < 135) ? 252 : BLOCK;
      case C.armorLizard:
        return this.ownTurn && this.grave.some(x => ((x.race ?? 0) & RAIKA_RACES) && this.retain(x) < 115) ? 241 : BLOCK;
      case C.allomerus:
        return !this.live(code) && this.grave.some(x => x.level === 4 && ((x.race ?? 0) & TRAPTRIX_RACES) &&
          this.reviveValue(x) >= 155) ? 231 : this.state.turn > 1 ? 175 : BLOCK;
      case C.bagooska:
        return !this.board.some(x => face(x) && this.retain(x) >= 110 && !(kind(x) & LINK)) &&
          !this.live(code) ? this.foes.some(x => face(x) && !(kind(x) & LINK) && this.removal(x) >= 90) ? 248 : 223 : BLOCK;
      case C.strenna:
        return !this.live(code) && this.rk4.some(plant) &&
          this.extra.some(x => plant(x) && (x.rank ?? 0) >= 5 && this.canSummon(x)) &&
          this.strennaPayoff() ? (this.rk4.filter(x => x.code !== C.princess).length >= 2 ||
            this.has(this.hand, C.princess) || this.has(this.grave, C.princess) ? 267 : 248) : BLOCK;
      case C.teardrop: return !this.live(code) && this.board.some(x => plant(x) && x.level === 8) ? 253 : 210;
      case C.hyperyton: return !this.live(code) ? 250 : BLOCK;
      case C.merrymaker: return this.has(this.extra, C.sargas) && this.therionRoute() ? 256 : BLOCK;
      case C.sargas: return this.board.some(x => x.code === C.merrymaker && this.therionRoute() ||
        x.level === 8 && !boss(x)) ? 276 : BLOCK;
      case C.exciton:
        return this.state.turn > 1 && !this.lethal() && this.wipe(c, true) >= 100 ? 245 : BLOCK;
      case C.dugares:
        return this.state.phase === MP1 && this.state.turn > 1 && !this.lethal() &&
          this.dugaresDamage(c) >= this.state.lp[1] ? 237 : BLOCK;
      case C.typhon:
        return this.state.turn > 1 && !this.m.ownNormal && this.foes.length > 0 &&
          !this.board.some(x => boss(x)) && this.best(this.foes, 'return', false) >= 75 ? 131 : BLOCK;
      case C.zeus: {
        return this.state.turn > 1 && this.state.phase === MP2 && this.board.some(x => this.zeusOverlayValue(x) > 0) ? 282 : BLOCK;
      }
      default: return BLOCK;
    }
  }

  private linkScore(c: Card) {
    const group = this.linkGroup(c);
    if (!group || this.live(c.code)) return BLOCK;
    const sacrificesSera = this.has(group, C.sera);
    const losesBoss = group.some(boss);
    const spare = !losesBoss;
    switch (c.code) {
      case C.sera: return spare ? 325 : group.some(x => x.code === C.pinguicula && x.overlays?.length === 0) ? 145 : BLOCK;
      case C.atypus: {
        if (this.m.damageLocked && this.state.phase === MP1 && this.has(this.extra, C.zeus) &&
            group.some(x => this.zeusPlatform(x) > 0 && this.safeAttack(x))) return BLOCK;
        const damage = this.atypusDamage(group, c);
        if (this.state.turn > 1 && this.state.phase === MP1 && damage >= this.state.lp[1] && !this.lethal()) return 380;
        return this.state.turn > 1 && (spare || sacrificesSera && this.foesOnField.length >= 2) &&
          this.foesOnField.some(x => face(x) && this.removal(x) >= 63) ? 269 : BLOCK;
      }
      case C.cularia:
        return spare && this.live(C.sera) && this.grave.some(x => TRAPTRIX.has(x.code) && this.canSummon(x)) &&
          this.backrow.some(x => HOLES.has(x.code)) ? 221 : BLOCK;
      case C.sp:
        return spare && this.state.turn > 1 && (this.best(this.foesOnField, 'banish') >= 69 || this.foeGrave.length) &&
          (this.state.phase === MP2 || this.foes.length > 0 || !this.safeBoardAttack()) ? 236 : BLOCK;
      case C.ip:
        return spare && this.has(this.extra, C.sp) && this.board.length > 2 ? 216 : BLOCK;
      case C.samurai:
        return spare && !this.futureGeneric() && (this.grave.some(x => RAIKA_MAIN.has(x.code)) ||
          group.some(x => RAIKA_MAIN.has(x.code))) ? 251 : BLOCK;
      case C.shrine:
        return spare && this.has(this.library, C.huntingDance) && !this.access(C.huntingDance) ? 255 : BLOCK;
      case C.raikaMoon:
        return spare && this.foesOnField.some(x => x.location === SZ) ? 267 : BLOCK;
      case C.chainCoils:
        return spare && !(this.extra.some(x => x.code === C.stag && this.canSummon(x) && this.linkGroup(x)))
          ? 237 + Number(this.foesOnField.length === 0) * 20 - this.hand.filter(x => GENERIC_HANDTRAPS.has(x.code)).length * 4
          : BLOCK;
      case C.stag:
        return (spare || !sacrificesSera && group.every(x => !boss(x) || RAIKA_LINKS.has(x.code))) ? 263 : BLOCK;
      case C.jasmine:
        return spare && this.library.some(x => plant(x) && this.canSummon(x)) &&
          (this.board.length >= 3 || this.has(this.hand, C.mudan) && this.has(this.library, C.snowdrop)) ? 256 : BLOCK;
      case C.benghalancer:
        return spare && (this.state.turn === 1 || this.best(this.foes, 'return') >= 80) ? 238 : BLOCK;
      case C.dryas: return spare ? 290 : BLOCK;
      case C.dryades: case C.melias: return spare && this.has(group, C.dryas) ? 255 : BLOCK;
      case C.dryatrentiay: return spare && this.has(this.library, C.bloomSunavalon) ? 259 : BLOCK;
      default: return BLOCK;
    }
  }

  private materialScore(c: Card, source: number) {
    if (c.controller === 1) return source === C.sp ? this.removal(c, 'banish') : 150;
    if (c.location === OVERLAY) {
      if (source === C.redoer) return activeTrap(c) ? 150 : kind(c) & SPELL ? 120 : 85;
      if (source === C.teardrop) return 120 - Number(plant(c)) * 70 - this.retain(c) / 8;
      if (source === C.strenna && c.code === C.princess && !this.has(this.grave, C.princess)) return 145;
      if (source === C.pinguicula) {
        const xyz = this.board.find(x => x.code === source);
        const duplicateRace = (xyz?.overlays ?? []).some(x => x !== c.code && PRINTED[x]?.[2] === c.race);
        return 95 + Number(duplicateRace) * 12 - (c.race === PLANT || c.race === INSECT ? 20 : 0);
      }
      return 110 - this.retain(c) / 8;
    }
    if (source === C.sera) return TRAPTRIX.has(c.code) && !(kind(c) & LINK) ? 170 - this.retain(c) : BLOCK;
    if (source === C.zeus && c.location === MZ) return this.zeusOverlayValue(c);
    if (source === C.strenna && c.code === C.princess && this.rk4.filter(x => x.code !== C.princess).length >= 2 &&
        !this.has(this.hand, C.princess) && !this.has(this.grave, C.princess)) return BLOCK;
    if (source === C.sargas && c.code === C.merrymaker) return 240;
    if (source === C.redoer && c.code === C.holeutea) return 250;
    if (source === C.teardrop) return (plant(c) ? 160 : 90) - this.retain(c) / 2;
    if (source === C.pinguicula && this.rk4.some(x => plant(x)) && (c.race ?? 0) === INSECT) return 133 - this.retain(c) / 2;
    if (RAIKA_LINKS.has(source) && c.code === C.cicada) return 200;
    if (RAIKA_LINKS.has(source) && RAIKA_LINKS.has(c.code) && c.code !== C.stag) return 114;
    if (source === C.sp && c.code === C.ip) return 200;
    if (source === C.dryas && c.code === C.loci) return 220;
    const guarded = guardBossCostScore(c, source, boss);
    return guarded ?? 120 - this.retain(c) - Number(c.code === C.holeutea && source !== C.redoer && this.has(this.extra, C.redoer)) * 30;
  }

  private get nightmarePain() {
    return this.foesOnField.find(c => c.code === NIGHTMARE_PAIN && c.location === SZ && face(c) && !disabled(c));
  }
  private painTarget(c: Card, source: number, index: number) {
    if (!this.nightmarePain || c.location !== MZ && c.code !== NIGHTMARE_PAIN) return false;
    if (c.code === NIGHTMARE_PAIN && c.location === SZ) {
      switch (source) {
        case C.atypus: return c.targetable !== false;
        case C.redoer: return this.removal(c, 'return', false) > 0;
        case C.sp: return index !== 1 && this.removal(c, 'banish') > 0;
        case C.myrmeleo: return index === 1 && this.removal(c) > 0;
        case C.raikaMoon: case C.huntingDance: return this.removal(c) > 0;
        case C.sargas: return this.removal(c, 'return') > 0;
        default: return false;
      }
    }
    if (!YUBEL.has(c.code) || !face(c)) return false;
    switch (source) {
      case C.pudica: return index === 1 && this.special(c) && this.removal(c, 'banish') > 0;
      case C.typhon: return this.removal(c, 'return', false) > 0;
      case C.spiral: case C.benghalancer: return this.removal(c, 'return') > 0;
      case C.teardrop: return this.removal(c, 'send') > 0;
      default: return false;
    }
  }
  private clearPain(c: Card, desc: number) {
    const pain = this.nightmarePain;
    if (!pain || disabled(c) && field(c) || this.state.turn <= 1) return false;
    const index = effect(c.code, desc);
    const yubel = this.battleTargets().filter(x => YUBEL.has(x.code));
    if (!yubel.length) return false;
    switch (c.code) {
      case C.atypus: return this.main && this.painTarget(pain, c.code, index);
      case C.redoer: return index !== 0 && !!c.overlays?.some(code => printedType(code) & TRAP);
      case C.raikaMoon: return this.main && c.location === MZ && index !== 1 && this.removal(pain) > 0;
      case C.zeus: return index !== 2 && (c.overlays?.length ?? 0) >= 2 && this.wipe(c, false) >= 25;
      case C.exciton: return this.wipe(c, true) >= 25;
      case C.huntingDance: return c.location === SZ && this.removal(pain) > 0;
      case C.myrmeleo: case C.sp: return this.painTarget(pain, c.code, index);
      case C.sargas: return index === 2 && this.painTarget(pain, c.code, index);
      case C.benghalancer:
        return index === 0 && yubel.length === 1 && this.painTarget(yubel[0], c.code, index) && atk(yubel[0]) < this.state.lp[0];
      case C.pudica: case C.typhon: case C.spiral: case C.teardrop:
        return yubel.length === 1 && this.painTarget(yubel[0], c.code, index);
      default: return false;
    }
  }
  private battleTargets() {
    const forced = this.nightmarePain ? this.foes.filter(c => face(c) && YUBEL.has(c.code)) : [];
    return forced.length ? forced : this.foes;
  }
  private reflects(c: Card) {
    return face(c) && REFLECTORS.has(c.code);
  }
  private safeAttack(c: Card) {
    const targets = this.battleTargets();
    const direct = !this.m.directLocked && !!c.direct && !(this.nightmarePain && targets.some(x => YUBEL.has(x.code)));
    const safe = targets.filter(x => this.battleTarget(c, x) > 0);
    return (direct || !targets.length && !this.m.directLocked || safe.length > 0) &&
      canSafelyAttackTarget(c, safe, x => x, direct);
  }
  private battleProtected(target: Card) {
    if (!face(target)) return false;
    return TRAPTRIX.has(target.code) && target.code !== C.rafflesia &&
      this.foes.some(x => x.code === C.rafflesia && face(x) && !disabled(x)) ||
      !!((target.race ?? 0) & TRAPTRIX_RACES) &&
      this.foesOnField.some(x => x.code === C.garden && face(x) && !disabled(x));
  }
  private battleTarget(c: Card, target: Card) {
    if (this.reflects(target)) return BLOCK;
    if (this.battleProtected(target) && (!((target.position ?? ATTACK) & ATTACK) || atk(c) <= atk(target))) return BLOCK;
    if (!target.code && !face(target)) return atk(c) >= 2000 ? 24 + atk(c) / 100 : BLOCK;
    return publicBattleAttackValue(c, target, this.context);
  }
  private get attackers() {
    return this.board.filter(c => face(c) && ((c.position ?? ATTACK) & ATTACK) &&
      !this.m.attacked.has(slot(c)) && atk(c) > 0);
  }
  private safeBoardAttack() { return this.attackers.some(c => this.safeAttack(c)); }
  private damage(attackers: readonly Card[], directAllowed = !this.m.directLocked) {
    if (this.m.damageLocked) return 0;
    const foes = this.battleTargets();
    if (this.nightmarePain && foes.some(x => YUBEL.has(x.code))) return 0;
    const memo = new Map<number, number>();
    const run = (available: number, remaining: number): number => {
      const key = available * 128 + remaining;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (let i = 0; i < attackers.length; i++) {
        if (!(available & 1 << i)) continue;
        const c = attackers[i];
        const rest = available ^ 1 << i;
        if (directAllowed && (!remaining || c.direct)) best = Math.max(best, atk(c) + run(rest, remaining));
        for (let j = 0; j < foes.length; j++) {
          const target = foes[j];
          if (!(remaining & 1 << j) || this.battleTarget(c, target) <= 0 ||
              !target.code || atk(c) <= ((target.position ?? ATTACK) & ATTACK ? atk(target) : target.defense ?? 0)) continue;
          const damage = (target.position ?? ATTACK) & ATTACK ? atk(c) - atk(target) : 0;
          const next = this.battleProtected(target) ? remaining : remaining ^ 1 << j;
          best = Math.max(best, damage + run(rest, next));
        }
      }
      memo.set(key, best);
      return best;
    };
    if (this.foesOnField.some(x => x.code === C.chickenGame && face(x)) || this.live(C.chickenGame)) {
      if (this.state.lp[1] < this.state.lp[0]) return 0;
    }
    return run((1 << attackers.length) - 1, (1 << foes.length) - 1);
  }
  private lethal() { return this.damage(this.attackers) >= this.state.lp[1]; }
  private doubledDamage(group: readonly Card[] = this.attackers) {
    return Math.max(0, ...group.map((_, idx) => this.damage(group.map((x, j) =>
      j === idx ? { ...x, attack: atk(x) * 2 } : x))));
  }
  private dugaresDamage(dugares: Card) {
    const levelFours = [...this.rk4].sort((a, b) =>
      Number(boss(a)) - Number(boss(b)) ||
      Number(this.attackers.some(x => sameCard(x, a))) - Number(this.attackers.some(x => sameCard(x, b))) ||
      atk(a) - atk(b) || this.retain(a) - this.retain(b));
    if (levelFours.length < 2) return 0;
    const consumed = levelFours.slice(0, 2);
    const remaining = this.attackers.filter(x => !consumed.some(m => sameCard(x, m)));
    const dugaresBody: Card = {
      ...dugares, controller: 0, location: MZ, sequence: 7, position: ATTACK, attack: atk(dugares) || 1200,
    };
    return this.doubledDamage([...remaining, dugaresBody]);
  }
  private atypusDamage(materials: readonly Card[], atypus: Card) {
    const boost = !this.live(C.atypus) && (this.grave.some(normalTrap) || materials.some(x => x.code === C.holeutea)) ? 1000 : 0;
    return this.damage([...this.attackers.filter(x => !materials.includes(x)), atypus].map(x =>
      TRAPTRIX.has(x.code) ? { ...x, attack: atk(x) + boost } : x));
  }
  private battleLoss(c: Card, target: Card) {
    if (this.reflects(target)) return 10000 + atk(c);
    const power = (target.position ?? ATTACK) & ATTACK ? atk(target) : target.defense ?? 2000;
    return Math.max(0, power - atk(c)) + (power >= atk(c) ? this.retain(c) : 0);
  }

  private setScore(c: Card) {
    if (this.backroom <= 0) return BLOCK;
    if (c.code === C.holeutea) {
      const fuel = this.hand.some(x => x.code !== c.code && normalTrap(x));
      return this.live(C.sera) && this.room && fuel && !this.m.usedEffect(C.holeutea, 1, GY) ? 268 : 104;
    }
    if (c.code === C.evenly && !this.board.length && !this.backrow.length && !this.ownTurn) return BLOCK;
    if (c.code === C.imperm && !this.board.length && !this.backrow.length &&
        this.hand.filter(x => activeTrap(x)).length === 1) return BLOCK;
    if (!activeTrap(c) && c.code !== C.called) return BLOCK;
    const duplicate = this.has(this.backrow, c.code);
    const reserve = HOLES.has(c.code) ? this.holeStock(c, true) : this.retain(c);
    // Keep an inexpensive normal trap in hand until Holeutea has spent its discard.
    if (normalTrap(c) && this.access(C.holeutea) && this.live(C.sera) &&
        this.hand.filter(x => normalTrap(x) && x.code !== C.holeutea).length === 1 &&
        !this.m.usedEffect(C.holeutea, 0, SZ) && (this.has(this.hand, C.holeutea) ||
          this.backrow.some(x => x.code === C.holeutea && this.m.setThisTurn.has(slot(x))))) return 8;
    const setTraps = this.backrow.filter(x => x.sequence < 5 && !face(x) && activeTrap(x)).length;
    if (setTraps >= 3 && (duplicate || reserve < 70)) return BLOCK;
    return 40 + reserve / 2 - Number(duplicate) * 34;
  }

  private command() {
    const forced = this.choices.filter(x => x.card?.forced);
    if (this.p.forced && !forced.length && this.choices.some(x => x.label === L.pass)) this.fail('forced chain offers an illegal pass');
    const eligible = forced.length ? forced : this.choices;
    const mayExit = eligible.some(o => o.label === L.end || o.label === L.main2 || o.label === L.pass);
    const scores = rank(eligible, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 1;
        case L.shuffle: return BLOCK;
        case L.battle:
          if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return BLOCK;
          if (this.lethal()) return 370;
          if (this.access(C.evenly) && this.foesOnField.length - this.own.filter(field).length >= 3) return 350;
          return this.safeBoardAttack() ? 157 : BLOCK;
      }
      if (!c) return this.fail(`missing card for ${o.label}`);
      switch (o.label) {
        case L.activate: case L.chain: {
          const value = this.activation(c, description(o));
          return this.ownTurn && this.clearPain(c, description(o)) ? Math.max(value, 392) : value;
        }
        case L.normal: return this.normalScore(c);
        case L.special: return this.summonScore(c);
        case L.setSpell: return this.setScore(c);
        case L.setMonster: return !this.board.length && !this.unlocked && (c.defense ?? 0) >= 1800 ? 50 : BLOCK;
        case L.repos:
          if (!this.ownTurn || !this.main) return BLOCK;
          if (c.code === C.bagooska && this.state.phase === MP2 && ((c.position ?? ATTACK) & ATTACK)) return 133;
          return this.state.phase === MP1 && this.state.turn > 1 && c.code !== C.bagooska &&
            !((c.position ?? ATTACK) & ATTACK) && this.safeAttack(c) ? 166 + atk(c) / 100 : BLOCK;
        case L.attack:
          if (!this.safeAttack(c)) return BLOCK;
          if (!this.m.directLocked && (c.direct || !this.foes.length))
            return !this.m.damageLocked && atk(c) >= this.state.lp[1] ? 1000 : 205 + atk(c) / 100;
          return 160 + Math.max(...this.battleTargets().map(x => this.battleTarget(c, x))) - atk(c) / 100;
        default: return this.fail(`unknown native command ${o.label}`);
      }
    });
    let best = scores[0]?.item;
    let required: 'attack' | 'battle' | undefined;
    if (!best) this.fail('empty command prompt');
    const phaseCommand = this.p.opcode === 10 || this.p.opcode === 11;
    if (scores[0].score < 0 && (phaseCommand || !forced.length && !this.p.forced)) {
      if (mayExit) this.fail('no safe native command or legal pass');
      const requiredAttack = publicRequiredAttack(eligible, o => {
        const c = this.detail(o.card!);
        const targets = this.battleTargets();
        if (this.nightmarePain && targets.length && targets.every(x => this.reflects(x))) return -atk(c);
        return (c.direct && !this.nightmarePain) || !targets.length ? 0 :
          -Math.min(...targets.map(x => this.battleLoss(c, x)));
      });
      const enterBattle = this.p.opcode === 11 && eligible.find(o => o.label === L.battle);
      if (requiredAttack) {
        best = requiredAttack;
        required = 'attack';
      } else if (enterBattle) {
        best = enterBattle;
        required = 'battle';
      } else {
        this.fail('no safe native command or legal pass');
      }
    }
    const card = best.card ? this.detail(best.card) : undefined;
    if (card && [L.activate, L.chain].some(x => x === best.label)) {
      this.m.intent = { kind: 'activate', card, desc: description(best) };
      this.m.target = undefined;
    } else if (card && [L.normal, L.special, L.setMonster].some(x => x === best.label)) {
      this.m.intent = { kind: 'summon', card, desc: 0 };
      this.m.attacker = undefined;
    } else if (card && best.label === L.attack) {
      this.m.attacker = card;
      this.m.requiredAttack = !mayExit;
      this.m.intent = { kind: 'attack', card, desc: 0 };
    } else if (best.label !== L.pass) {
      this.m.intent = this.m.attacker = undefined;
    }
    return this.emit({ value: best.value }, required === 'attack' ? `Required attack with ${name(card!.code)} · minimize loss` :
      required === 'battle' ? 'Required battle phase · native end turn unavailable' :
      best.label === L.battle && this.lethal() ? 'Battle phase · projected lethal' :
      card ? `${best.label} ${name(card.code)}` : best.label, card?.code);
  }

  private source(): Source {
    const p = this.p;
    const chain = this.m.source();
    const intent = this.m.intent;
    const explicit = resolvePromptCardCode(p) || (p.description && p.description >= 0x10000 ? p.description >>> 4 : 0);
    if (explicit) return { code: explicit, desc: p.description ?? (chain?.card === explicit ? chain.description : undefined) ??
      (intent?.card.code === explicit ? intent.desc : 0) ?? 0, hostile: chain?.card === explicit && chain.owner === 1 };
    if (chain && (this.m.solving || !intent || chain.owner === 0)) return {
      code: chain.card, desc: chain.description ?? 0, hostile: chain.owner === 1,
    };
    return { code: intent?.kind === 'attack' ? 0 : intent?.card.code ?? 0, desc: p.description ?? intent?.desc ?? 0 };
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', C.zeus);
    const { p } = this;
    const src = this.source();
    let index = effect(src.code, src.desc);
    const c = p.card ? this.detail(p.card) : this.own.find(x => x.code === src.code && field(x)) ??
      this.own.find(x => x.code === src.code) ?? candidate(src.code, MZ);
    if (p.opcode === 12 && p.description === C.cularia * 16 + 1) {
      // The native card is the resolved Trap, while the description belongs to Cularia.
      if (c.controller !== 0 || c.location !== SZ || !normalTrap(c))
        this.fail('Cularia reset confirmation has no own Normal Trap in the Spell & Trap Zone');
      const reserve = HOLES.has(c.code) ? this.holeStock(c, false) : this.retain(c);
      const value = Number(reserve >= 35);
      if (this.choices.length && !this.choices.some(x => x.value === value)) this.fail('missing native yes/no response');
      return this.emit({ value }, `${value ? 'Reset' : 'Decline to reset'} ${name(c.code)} with Cularia`, c.code);
    }
    let yes: boolean;
    if (p.opcode === 12 && p.description === 221) {
      // MSG_SELECT_EFFECTYN uses the generic trigger question for delayed effects.
      if (c.code === C.zeus) index = 2;
      if ([C.pudica, C.myrmeleo, C.dionaea].includes(c.code)) index = this.specialThisTurn(c) ? 1 : 0;
      if (c.code === C.sera) {
        const usedSummon = this.m.usedEffect(C.sera, 0, MZ);
        const usedSet = this.m.usedEffect(C.sera, 1, MZ);
        const canSummonTrigger = !usedSummon && (this.m.lastChainNormalTrap || !this.m.lastChainTraptrixMonster);
        const canSetTrigger = !usedSet && (this.m.lastChainTraptrixMonster || !this.m.lastChainNormalTrap);
        const summon = canSummonTrigger ? this.activation(c, c.code * 16) : BLOCK;
        const set = canSetTrigger ? this.activation(c, c.code * 16 + 1) : BLOCK;
        yes = Math.max(summon, set) > 0;
        const desc = summon >= set && canSummonTrigger ? c.code * 16 : c.code * 16 + 1;
        if (yes) this.m.intent = { kind: 'activate', card: c, desc };
        return this.emit({ value: Number(yes) }, yes ? 'Accept Sera trigger' : 'Decline Sera trigger · no usable deck target', c.code);
      }
      if ([C.pinguicula, C.allomerus].includes(c.code)) index = 1;
      if (c.code === C.redoer && this.state.phase === STANDBY) index = 0;
      if (c.code === C.strenna && c.location === GY) index = 1;
      if (c.code === C.dryas && c.sequence >= 5 && this.has(this.library, C.sowing)) index = 0;
    }
    if (p.opcode === 30 || p.description === 30) {
      const attacker = this.m.attacker;
      if (!attacker) this.fail('attack replay has no attacker');
      yes = this.m.requiredAttack || this.safeAttack({ ...attacker, direct: false });
      if (!yes) this.m.attacker = this.m.intent = undefined;
    } else if (p.opcode === 13 && p.description === RELEASE_OPPONENT_QUESTION && RIKKA_COSTS.has(src.code) && !src.hostile) {
      // The core asks whether to use the opponent's monster before offering the tribute pool.
      const options = this.konkonTargets.filter(x => src.code !== C.sheet ||
        this.foes.some(y => !sameCard(x, y) && face(y) && y.targetable !== false && !this.trapImmune(y)));
      yes = options.some(x => this.rikkaReleaseValue(x, true) >= 80) ||
        options.length > 0 && !this.ownRikkaTribute();
    } else if (p.opcode === 13 && src.code === C.atypus && index === 1) {
      const traps = this.grave.filter(normalTrap);
      const targets = this.m.source()?.targets;
      yes = traps.some(x => x.code !== C.holeutea || traps.length > 1) &&
        (traps.length > 1 || !this.lethal()) &&
        this.foesOnField.some(x => (targets?.length ? targets.some(t => slot(t) === slot(x)) : face(x)) &&
          this.removal(x, 'destroy', false) >= 68);
    } else if (p.opcode === 13 && src.code === C.strenna && index === 2) {
      yes = true;
    } else if (p.opcode === 13 && src.code === C.ring && index === 0) {
      yes = this.library.some(x => THERION.has(x.code)) && !this.m.drawLocked;
    } else if (p.opcode === 13 && src.code === C.mantis && index === 2) {
      yes = this.hand.some(activeTrap);
    } else if (p.opcode === 13 && src.code === C.terrifying) {
      yes = this.foeGrave.some(x => publicGraveRemovalValue(x, this.context) >= 26);
    } else if (p.opcode === 13 && src.code === C.pudica && index === 2) {
      yes = this.cards.some(x => x.controller === 0 && x.location === BANISHED && kind(x) & MONSTER && this.reviveValue(x) > 85);
    } else if (p.opcode === 13 && src.code === C.heavenlyPrison && index === 2) {
      yes = this.backroom > 0 && this.library.some(x => kind(x) & (SPELL | TRAP));
    } else if (p.opcode === 13 && src.code === C.merrymaker && index === 2) {
      yes = false; // Neither the four lists nor this route retain an Albaz Fusion target.
    } else if (p.opcode === 13 && src.code === C.spiral && index === 2) {
      yes = this.room && this.grave.some(x => kind(x) & MONSTER && this.reviveValue(x) > 85);
    } else if (p.opcode === 13 && src.code === C.chainHole && index === 1) {
      yes = true;
    } else if (p.opcode === 13 && src.code === C.garden && index === 0) {
      yes = this.m.ownNormal >= 1;
    } else if (p.opcode === 13 && src.code === C.sheet && index >= 0) {
      yes = this.rikkaTribute() && this.foes.some(x => this.removal(x, 'send') >= 75);
    } else if (src.code && (PRINTED[src.code] || GENERIC_HANDTRAPS.has(src.code)) && !src.hostile) {
      if (p.opcode === 13 && p.description && index < 0 && p.description !== 221)
        this.fail(`unknown optional effect question ${p.description}`);
      yes = this.activation(c, index >= 0 ? c.code * 16 + index : src.desc === 221 ? 0 : src.desc) > 0;
    } else {
      this.fail(`unknown yes/no question ${src.desc} for ${name(src.code)}`);
    }
    if (this.choices.length && !this.choices.some(x => x.value === Number(yes))) this.fail('missing native yes/no response');
    if (yes && p.opcode === 12) this.m.intent = { kind: 'activate', card: c, desc: src.desc };
    return this.emit({ value: Number(yes) }, p.opcode === 30 || p.description === 30 ?
      (yes ? 'Continue attack replay' : 'Stop unsafe attack replay') :
      p.description === RELEASE_OPPONENT_QUESTION ? (yes ? 'Use Konkon to tribute an opposing monster' : 'Use an own monster as tribute') :
      `${yes ? 'Accept' : 'Decline'} ${name(src.code)} effect ${index}`, src.code || undefined);
  }

  private option() {
    const src = this.source();
    const score = (choice: Choice): number => {
      const desc = description(choice);
      const id = desc >= 0x10000 ? desc >>> 4 : 0;
      const index = desc & 15;
      if (desc === 1190 || desc === 1191) {
        if (desc === 1190) return this.m.drawLocked ? 0 : 100;
        return this.m.target?.code === C.princess && this.access(C.princess) || this.m.drawLocked ||
          this.m.target?.code === C.hellebore && this.rikkaTribute() ? 120 : 0;
      }
      if (desc === 1213 || desc === 1214) return desc === 1213 ? 100 : 15;
      switch (id || src.code) {
        case C.arias:
          if (desc === 1153) return 100;
          if (desc === 1152) return 20;
          break;
        case C.raikaBloom:
          if (index === 2 || index === 3) return index === 3 && this.raikaBloomRevive() ? 135 : index === 2 && !this.m.drawLocked ? 105 : 10;
          break;
        case C.sargas:
          if (index === 0) return 100;
          if (index === 3 || index === 4) {
            const c = this.m.target;
            return !c ? (index === 3 ? 60 : 55) :
              (index === 3 ? this.removal(c) : this.removal(c, 'return') + Number(!!(kind(c) & EXTRA_TYPES)) * 14);
          }
          break;
        case C.dugares:
          if (index === 0) return this.m.drawLocked ? 8 : 94;
          if (index === 1) return this.grave.some(x => this.reviveValue(x) > 150) && !this.rk4.length ? 95 : 20;
          if (index === 2) return this.doubledDamage() >= this.state.lp[1] ? 170 : 15;
          break;
        case C.garden:
          if (index === 0) return this.m.ownNormal ? 110 : 30;
          break;
        case C.holeutea:
          if (index === 2) return this.hand.some(x => x.code !== C.holeutea && normalTrap(x)) ? 115 : 8;
          break;
        case C.glamour:
          if (index === 0 || index === 1) return index === 1 && this.rikkaTribute() ? 120 : index === 0 ? 100 : 0;
          break;
      }
      if ([1, 2, 3].includes(desc) && src.code === C.redoer) return desc;
      // The core can offer a normal-summon count alongside Garden's extra count.
      if (src.code === C.garden || this.live(C.garden) && desc === 0) return desc === 0 ? 100 : BLOCK;
      return BLOCK;
    };
    const best = rank(this.choices, score)[0];
    if (!best || best.score <= BLOCK) this.fail(`unrecognized option descriptions for ${name(src.code)}: ${this.choices.map(description).join(',')}`);
    return this.emit({ value: best.item.value }, `Choose effect ${description(best.item)} for ${name(src.code)}`, src.code);
  }

  private searchValue(c: Card, source: number, hint: number) {
    if (source === C.rafflesia) return this.holeScore(c.code, true);
    if (source === C.arias && hint === H.set && c.code === C.holeutea && this.live(C.sera) && this.room) return 220;
    if (source === C.konkon && hint === H.set && c.code === C.sheet && !this.access(C.sheet)) return 215;
    if (source === C.petal && c.code === C.princess && !this.has(this.grave, C.princess) &&
        !this.has(this.hand, C.princess) && this.rikkaTribute() && !this.liveSnowdropLine()) return 179;
    if (source === C.sera && (hint === H.summon || STARTERS.has(c.code))) return this.reviveValue(c);
    if (source === C.garden || source === C.dionaea && hint === H.summon ||
        [C.holeutea, C.samurai, C.allomerus, C.cularia, C.jasmine, C.cicada, C.snowdrop, C.dryas].includes(source) && hint === H.summon)
      return this.reviveValue(c);
    if (HOLES.has(c.code)) return this.holeStock(c, hint === H.set);
    if (STARTERS.has(c.code)) {
      if (this.has(this.hand, c.code)) return 55;
      if (c.code === C.arachnocampa && this.board.some(x => TRAPTRIX.has(x.code)) && !this.futureGeneric() &&
          !this.m.usedEffect(c.code, 0, HAND) && this.canSummon(c)) return 164;
      if (c.code === C.pudica && !this.access(C.garden) && this.has(this.library, C.garden)) return 139;
      if (c.code === C.dionaea && this.grave.some(x => TRAPTRIX.has(x.code))) return 129;
      if (c.code === C.myrmeleo && this.library.some(x => HOLES.has(x.code))) return 116;
      return c.code === C.mantis ? 111 : 82;
    }
    if (THERION.has(c.code)) {
      if (this.has(this.hand, c.code)) return 44;
      const online = this.therionEquip(c.code).length > 0;
      return c.code === C.regulus ? online ? 167 : this.live(C.lily) ? 149 : 94 :
        online ? 146 : this.has(this.hand, C.regulus) ? 122 : 105;
    }
    if (c.code === C.ring) return !this.access(c.code) && this.library.some(x => THERION.has(x.code)) ? 160 : 60;
    if (c.code === C.huntingDance) return this.board.some(x => RAIKA_LINKS.has(x.code)) && !this.access(c.code) ? 150 : 78;
    if (c.code === C.raikaBloom) return !this.access(c.code) ? 159 : 40;
    if (RAIKA_MAIN.has(c.code)) {
      if (this.has(this.hand, c.code)) return 35;
      if (c.code === C.seed) return 154;
      if (c.code === C.armorLizard) return this.grave.some(x => (x.race ?? 0) & RAIKA_RACES) || this.has(this.hand, C.evilEye) ? 151 : 99;
      if (c.code === C.cicada) return this.own.some(x => x.location === BANISHED && ((x.race ?? 0) & RAIKA_RACES)) ? 154 : 97;
      return 137;
    }
    if (c.code === C.princess) return this.board.some(x => RIKKA.has(x.code)) && !this.access(c.code) ? 149 : 94;
    if (c.code === C.mudan) return this.rikkaTribute() && !this.has(this.hand, c.code) &&
      this.library.some(x => [C.glamour, C.konkon, C.sheet].includes(x.code)) ? 168 : 98;
    if (c.code === C.snowdrop) return this.rikkaTribute() && this.hand.some(plant) &&
      !this.has(this.hand, c.code) ? 163 : 102;
    if (c.code === C.hellebore) return this.has(this.hand, C.snowdrop) && !this.has(this.hand, c.code) ? 161 : 109;
    if (c.code === C.petal) return this.has(this.grave, c.code) || this.has(this.hand, c.code) ? 67 : 130;
    if (c.code === C.glamour) return this.has(this.backrow, C.glamour) || this.has(this.hand, C.glamour) ? 45 : 152;
    if (c.code === C.konkon) return this.live(c.code) || this.access(c.code) ? 45 : this.board.some(x => RIKKA.has(x.code)) ? 170 : 122;
    if (c.code === C.sheet) return this.live(C.konkon) && !this.access(c.code) ? 155 : 121;
    if (c.code === C.imperm) return this.access(c.code) ? 70 : 124;
    if (c.code === C.garden) return !this.access(c.code) ? 137 : 55;
    if (c.code === C.teardrop) return this.ownTurn && this.best(this.foes, 'send') >= 85 ? 164 : 145;
    if (c.code === C.hyperyton) return this.ownTurn && this.grave.some(x => kind(x) & (SPELL | TRAP)) ? 160 : 141;
    if (c.code === C.sowing || c.code === C.bloomSunavalon) return this.access(c.code) ? 55 : 155;
    return Math.max(10, this.retain(c) - Number(this.has(this.hand, c.code)) * 30);
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean) {
    const code = source.code;
    const index = effect(code, source.desc);
    if (material || code === C.zeus && this.m.intent?.kind === 'summon' && c.location === MZ)
      return this.materialScore(c, code);
    if (c.location === OVERLAY || hint === H.detach) return this.materialScore({ ...c, location: OVERLAY }, code);
    if (code === C.typhon && !source.hostile && c.location === MZ) return typhonReturn(c);
    const rikkaRelease = hint === H.release || code === C.hellebore && index === 1 && c.location === MZ && !hint;
    if (c.controller === 1) {
      if (rikkaRelease && c.location === MZ && RIKKA_COSTS.has(code)) {
        const value = this.rikkaReleaseValue(c, true);
        return value >= 85 ? 295 + value : 145 + value;
      }
      if (code === C.teardrop && rikkaRelease) return this.rikkaReleaseValue(c, false) + (this.painTarget(c, code, index) ? 400 : 0);
      if (field(c) && this.painTarget(c, code, index)) return c.code === NIGHTMARE_PAIN ? 470 : 390;
      if (c.location === GY || c.location === BANISHED) {
        if (code === C.called && this.enemyLink?.card === c.code) return 300;
        if (code === C.pinguicula || code === C.allomerus) return this.m.ownRemovedFoes.has(c.code) ?
          215 + atk(c) / 100 : 130 + atk(c) / 100;
        return publicGraveRemovalValue(c, this.context) + atk(c) / 100;
      }
      if (!field(c)) return code === C.chainHole ? 90 : BLOCK;
      if (code === C.benghalancer && atk(c) >= this.state.lp[0]) return BLOCK;
      if (code === C.pudica && !this.special(c)) return BLOCK;
      if (code === C.imperm || code === C.atypus && hint !== H.destroy || code === C.sheet || hint === H.negate) {
        const value = c.location === MZ ? publicNegationTargetValue(c, this.context) :
          face(c) ? this.removal(c) : 0;
        const active = this.enemyLink && this.fromEffect(this.enemyLink);
        return value + (active && sameCard(c, active) && value > 0 ? 150 : 0);
      }
      const mode: RemovalMode = [C.redoer, C.typhon, C.spiral, C.benghalancer, C.armorLizard].includes(code) || hint === H.bounce
        ? 'return' : [C.pudica, C.sp].includes(code) || hint === H.banish ? 'banish' : hint === H.release ? 'send' : 'destroy';
      return Math.max(this.removal(c, mode, ![C.redoer, C.typhon, C.stag].includes(code)),
        this.removalWindow(c, mode, ![C.redoer, C.typhon, C.stag].includes(code)));
    }
    if (source.hostile) {
      // e.g. an opposing Evenly Matched asks which of our own cards to banish.
      if (hint === H.banish || hint === H.send || hint === H.destroy || hint === H.release) return 200 - this.retain(c);
      if (hint === H.summon) return this.reviveValue(c);
    }
    if (code === C.rafflesia && c.location === DECK) return this.holeScore(c.code, true);
    if (code === C.trapTrick && (c.location === DECK || hint === H.set)) {
      if (this.m.trapTrickTarget) return c.code === this.m.trapTrickTarget ? 300 : BLOCK;
      return this.holeScore(c.code) > 0 ? this.holeScore(c.code) :
        c.code === C.holeutea && this.live(C.sera) && this.room ? 220 : this.holeStock(c, true) + Number(c.code === C.imperm) * 112;
    }
    if (hint === H.equip || THERION.has(code) && c.location === GY && index === 0)
      return 90 + Number(THERION.has(c.code)) * 55 + Number(c.code === C.lily && code === C.regulus) * 25 - this.retain(c) / 8;
    if (rikkaRelease || hint === H.tribute) {
      if (this.promotableStrenna(c)) return 350;
      if (RIKKA_COSTS.has(code) && c.code === C.petal && !this.has(this.grave, C.petal)) return 160;
      if (code === C.teardrop && rikkaRelease) return BLOCK;
      return this.materialScore(c, code);
    }
    if (code === C.snowdrop && c.location === MZ && hint !== H.release) return c.level === this.snowdropLevel() ? 200 : 10;
    if (code === C.dugares && c.location === MZ) return atk(c) + Number(this.safeAttack(c)) * 10000;
    if (hint === H.discard || hint === H.send && c.location !== DECK && code !== C.hyperyton) {
      if (code === C.holeutea && !normalTrap(c)) return BLOCK;
      if (code === C.regulus && !THERION.has(c.code)) return BLOCK;
      if (code === C.lily) {
        if (c.code === C.lily && this.needsRegulusFuel()) return c.location === HAND ? 280 : 260;
        if (c.code === C.regulus) return BLOCK;
        if (c.location === SZ && face(c) && kind(c) & 0x40000 && !THERION.has(c.code)) return 235;
        if (c.location === MZ && this.rk4.length === 2 && this.rk4.some(x => sameCard(x, c))) return 10;
      }
      const fuel = c.code === C.holeutea && code !== C.holeutea ||
        c.code === C.lily && this.has(this.hand, C.regulus) ||
        c.code === C.princess && this.board.some(x => RIKKA.has(x.code));
      return (guardBossCostScore(c, code, boss) ?? 170 - this.retain(c)) + Number(fuel) * 74;
    }
    if (code === C.stag && c.location === MZ && hint === H.destroy) return 35 - this.retain(c);
    if (c.location === MZ && (hint === H.recycle || hint === H.banish || hint === H.destroy || hint === H.target))
      return guardBossCostScore(c, code, boss) ?? 100 - this.retain(c);
    if (hint === H.summon || c.location === EXTRA) {
      if (c.location === EXTRA && ![C.strenna, C.dryas, C.dryades].includes(code)) {
        const score = this.summonScore(c);
        return score > BLOCK ? score : this.reviveValue(c);
      }
      if (code === C.strenna) return this.searchValue(c, code, hint);
      return this.reviveValue(c);
    }
    if (c.location === DECK || hint === H.add || hint === H.set || hint === H.operate) {
      if (code === C.arias && !normalTrap(c)) return BLOCK;
      if (code === C.zeus && (hint === H.xyz)) return 180 - this.retain(c);
      return this.searchValue(c, code, hint);
    }
    if (hint === H.banish && c.location === GY) {
      if (code === C.atypus && !normalTrap(c)) return BLOCK;
      if (code === C.atypus && c.code === C.holeutea) return 12;
      return 170 - this.retain(c) + Number(c.code === C.evilEye && RAIKA_LINKS.has(code)) * 110;
    }
    if (hint === H.recycle && c.location === BANISHED) return this.searchValue(c, code, hint);
    if (code === C.mantis && hint === H.bounce)
      return 50 + Number(this.threatened(c)) * 130 - this.retain(c) / 2;
    if (code === C.hyperyton && c.location === GY)
      return 120 - this.retain(c) + Number(kind(c) & (TRAP | SPELL) && this.live(C.hyperyton)) * 75;
    return 125 - this.retain(c);
  }

  private select() {
    const p = this.p;
    let source = this.source();
    if (source.code === C.rafflesia && this.m.copiedHole && !p.cards?.some(c => c.location === DECK))
      source = { ...source, code: this.m.copiedHole };
    const hint = Number(p.hint) || this.m.hint;
    if (!p.cards) this.fail('selection has no native card list');
    const pool = p.cards.map(c => this.detail(c));
    const picked = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!integer(min, 0, 255) || !integer(max, p.opcode === 20 ? 1 : min, 255) ||
        p.opcode === 26 && max > 0 && picked.length > max) this.fail('invalid native selection bounds');
    const attacker = this.m.attacker;
    if (p.opcode === 15 && attacker && (hint === H.attack || !hint && !source.code) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.m.chains.length, min, max, pool)) {
      const best = rank(pool, c => this.battleTarget(attacker, c))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${name(attacker.code)}`, best.item.code);
      if (p.cancelable && !this.m.requiredAttack)
        return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', attacker.code);
      const least = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
    }
    if (hint === H.attack) this.fail('attack target prompt without an isolated battle window');
    const nativeMaterial = isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, NO_FUSION_SOURCES);
    const material = p.opcode === 20 || MATERIAL_HINTS.has(hint) && pool.some(x => x.location === MZ) &&
      ![C.pinguicula, C.zeus].includes(source.code) || this.m.intent?.kind === 'summon' &&
      pool.every(x => x.location === MZ) && (nativeMaterial || p.opcode === 26);
    if (!source.code && !material && !Object.values(H).some(x => x === hint)) this.fail(`selection has no known source or hint ${hint}`);
    const redoer = source.code === C.redoer && (hint === H.detach || pool.length > 0 && pool.every(x => x.location === OVERLAY));
    const ordered = rank(pool, c => {
      if (!redoer) return this.selectionScore(c, source, hint, material);
      const mode = this.board.find(x => x.code === C.redoer);
      const modes = mode ? this.redoerModes(mode) : { trap: this.best(this.foesOnField.filter(face), 'return', false) >= 60,
        spell: !this.m.drawLocked, monster: false };
      if (activeTrap(c)) return modes.trap ? 220 : -25;
      if (kind(c) & SPELL) return modes.spell ? 160 : -50;
      return modes.monster ? 157 : -65;
    }).filter(x => !picked.some(c => sameCard(c, x.item)));
    if (source.code === C.zeus && this.m.intent?.kind === 'summon' && pool.every(c => c.location === MZ) &&
        ordered.every(x => x.score <= 0) && p.cancelable) return this.emit({ cancel: true }, 'Keep Xyz board · no live Zeus platform', C.zeus);
    const note = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} · hint ${hint || 'none'}`;
    const group = (p.opcode === 26 && material && (printedType(source.code) & LINK) && !picked.length)
      ? this.linkGroup(candidate(source.code, EXTRA)) : undefined;
    const remember = (c: Card | undefined) => {
      if (!c) return;
      this.m.target = c;
      if (source.code === C.rafflesia && c.location === DECK) this.m.copiedHole = c.code;
      if (source.code === C.trapTrick && hint !== H.set) this.m.trapTrickTarget = c.code;
      if (source.code === C.trapTrick && hint === H.set) this.m.trapTrickTarget = undefined;
    };
    if (p.opcode === 26) {
      const next = redoer ? ordered.find(x => !picked.some(c =>
        (kind(c) & (MONSTER | SPELL | TRAP)) === (kind(x.item) & (MONSTER | SPELL | TRAP)))) :
        group ? ordered.find(x => group.some(c => sameCard(c, x.item))) ?? ordered[0] : ordered[0];
      const extraTarget = !material && [C.atypus, C.huntingDance, C.raikaMoon, C.seed].includes(source.code) &&
        (hint === H.destroy || hint === H.negate || hint === H.add) && !!next && next.score >= 65 && picked.length < max;
      if (p.finishable && !((redoer && next && next.score > 0 && picked.length < max) || extraTarget)) {
        return this.emit({ cancel: true }, `Finish ${note} · ${picked.length} selected`, source.code);
      }
      if (!next) this.fail(`no legal candidate for ${note}`);
      remember(next.item);
      return this.emit({ indices: [next.index] }, `${note} · ${name(next.item.code)}`, next.item.code);
    }
    if (p.opcode === 20) return this.tributeGroup(ordered, min, max, note, source.code);
    if (ordered.length < min || min > 63) this.fail(`insufficient candidates for ${note}`);
    if (hint === H.fieldFirst && p.cancelable && !ordered.some(x => x.score >= 55))
      return this.emit({ cancel: true }, `Expand field-first selection for ${name(source.code)}`, source.code);
    let count = min;
    if ([C.atypus, C.huntingDance, C.raikaMoon, C.seed].includes(source.code) &&
        [H.destroy, H.negate, H.add].some(x => x === hint)) count = Math.max(min, Math.min(max, 63, ordered.filter(x => x.score >= 65).length));
    let choices = ordered.slice(0, count);
    if (source.code === C.sp && effect(source.code, source.desc) === 1 && count === 2) {
      const foe = ordered.find(x => x.item.controller === 1);
      const own = ordered.find(x => x.item.controller === 0);
      if (foe && own) choices = [foe, own];
      else if (p.cancelable) this.fail('S:P selection is missing a required target');
    }
    if (redoer) {
      const byType = new Map<number, typeof ordered[number]>();
      for (const x of ordered) {
        const t = kind(x.item) & (MONSTER | SPELL | TRAP);
        if (!byType.has(t)) byType.set(t, x);
      }
      const distinct = [...byType.values()];
      choices = distinct.slice(0, Math.min(max, Math.max(min, distinct.filter(x => x.score > 0).length)));
    }
    if (choices.length < min) this.fail(`no valid combination for ${note}`);
    remember(choices[0]?.item);
    return this.emit({ indices: choices.map(x => x.index) }, note, choices[0]?.item.code);
  }

  private tributeGroup(pool: { item: Card; index: number; score: number }[], min: number, max: number, reason: string, code: number) {
    type Group = { indices: number[]; score: number };
    const results = new Map<number, Group>([[0, { indices: [], score: 0 }]]);
    for (const { item, index, score } of pool) {
      const tribute = item.tribute ?? 1;
      if (!integer(tribute, 1, 255)) this.fail('invalid tribute weight');
      for (const [weight, group] of [...results]) {
        if (group.indices.length >= max) continue;
        const total = Math.min(min, weight + tribute);
        const next = { indices: [...group.indices, index], score: group.score + score };
        const old = results.get(total);
        if (!old || old.indices.length > next.indices.length ||
            old.indices.length === next.indices.length && old.score < next.score) results.set(total, next);
      }
    }
    const group = results.get(min);
    if (!group) this.fail('no legal tribute combination');
    return this.emit({ indices: group.indices }, reason, code);
  }

  private places() {
    const places = this.p.places;
    const count = this.p.count || 1;
    if (!Array.isArray(places) || !integer(count, 1, places.length) || places.some(x => !x || !integer(x.controller, 0, 1) ||
      ![MZ, SZ].includes(x.location as typeof MZ | typeof SZ) || !integer(x.sequence, 0, x.location === MZ ? 6 : 7)) ||
        new Set(places.map(slot)).size !== places.length) this.fail('invalid native place selection');
    const source = this.source().code;
    const best = rank(places, x => {
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 20 - Math.abs(x.sequence - 2);
      if (x.controller === 1) return -50;
      if (x.location === MZ && x.sequence >= 5 && (printedType(source) & LINK)) return x.sequence === 5 ? 105 : 100;
      if (x.location === SZ && x.sequence === 5 && [C.garden, C.konkon, C.ring, C.chickenGame].includes(source)) return 110;
      const sera = this.board.find(c => c.code === C.sera && c.sequence >= 5);
      const reserve = x.location === MZ && sera && x.sequence === (sera.sequence === 5 ? 1 : 3) && source !== C.exceed;
      return 20 - Math.abs(x.sequence - 2) - Number(reserve) * 16 -
        Number(x.location === SZ && this.m.impermColumns.has(x.sequence)) * 1000 -
        Number(x.location === SZ && this.foesOnField.some(c => c.location === SZ && c.sequence === 4 - x.sequence && !face(c))) * 12;
    }).slice(0, count);
    return this.emit({ indices: best.map(x => x.index) }, `Choose native zone ${best.map(x => slot(x.item)).join(', ')}`, source);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.detail(this.p.card) : candidate(code, MZ);
    if (this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const defend = code === C.bagooska || code === C.holeutea || atk(c) < (c.defense ?? 0) &&
      (this.state.turn === 1 || !this.ownTurn || this.state.phase === MP2 || !this.safeAttack(c));
    const value = (defend ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2]).find(pos =>
      this.choices.some(x => x.value === pos));
    if (value === undefined) this.fail('no legal native position');
    return this.emit({ value }, `Position ${value} for ${name(code)}`, code);
  }

  private sum() {
    const { p } = this;
    const { target, min = 0, mode = 0 } = p;
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    if (!integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) || !p.cards)
      this.fail('malformed native material sum');
    const pool = p.cards.map(c => this.detail(c));
    const max = Math.min(63 - mandatory.length, mode === 1 ? pool.length : p.max || pool.length);
    if (!integer(max, 0, 63)) this.fail('invalid material sum bounds');
    const source = this.source().code;
    type Group = { indices: number[]; score: number; total: number; floor: number; least: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, total: 0, floor: 0, least: Infinity }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      if (!integer(c.parameter)) this.fail('missing material sum parameter');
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
    if (!this.p.cards?.length) this.fail('empty native sort prompt');
    const indices = rank(this.p.cards, x => x.controller === 0 ? this.retain(this.detail(x)) :
      this.removal(this.detail(x), 'send')).map(x => x.index);
    return this.emit({ indices }, 'Order every native candidate');
  }

  private announceNumber() {
    if (!this.choices.length) this.fail('empty native number choices');
    const numberOf = (o: Choice) => {
      const trimmed = o.label.trim();
      if (/^\d+$/.test(trimmed)) return Number(trimmed);
      const match = trimmed.match(/\d+/);
      return match ? Number(match[0]) : o.value;
    };
    const counts = new Map<number, number>();
    for (const c of this.cards) {
      if (c.controller !== 1 || c.code <= 0 || c.location === EXTRA) continue;
      const t = kind(c);
      if (!(t & MONSTER) || (t & 0x68060c0)) continue;
      const lv = c.level ?? 0;
      if (lv >= 1 && lv <= 12) counts.set(lv, (counts.get(lv) ?? 0) + 1);
    }
    const chosen = rank(this.choices, o => {
      const n = numberOf(o);
      const freq = counts.get(n) ?? 0;
      if (freq > 0) return 1000 + freq * 50 + (n === 4 ? 5 : 0);
      return n === 4 ? 100 : 10 - Math.abs(n - 4) * 0.1;
    })[0].item;
    return this.emit({ value: chosen.value }, `Announce number ${numberOf(chosen)}`);
  }

  answer() {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([p.cards, p.selected, p.mandatory].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || p.card && !validCard(p.card)) this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(x => !x || !integer(x.value, -0x80000000) ||
      typeof x.label !== 'string' || !!x.card && !validCard(x.card)) ||
      new Set(this.choices.map(x => x.value)).size !== this.choices.length) this.fail('malformed native choices');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: case 30: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.select();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 23: return this.sum();
      case 132: {
        const scissors = this.choices.find(x => x.value === 2);
        if (!scissors) this.fail('native rock-paper-scissors response is missing');
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 143: return this.announceNumber();
      default: return this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`TraptrixPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }
  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
}


export class TraptrixPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: TraptrixDeck;
  private readonly observation = new Observation();
  private readonly trace: (Omit<Decision, 'answer'> & { turn: number; opcode: number })[] = [];
  private decisions = 0;
  private failed = false;

  constructor(deck: TraptrixDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => integer(id, 1, 0x7fffffff)))) {
      throw new Error('TraptrixPilot: expected physical Main, Extra and optional Side Deck passcodes');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (this.failed) throw new Error('TraptrixPilot: create a new pilot after a native protocol failure');
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
        !integer(state.turn) || !integer(state.phase, 0, END) || !integer(state.turnPlayer, 0, 1) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x, -0x80000000))) {
      throw new Error('TraptrixPilot: invalid visible native state');
    }
    if (!state.prompt) return null;
    const view = artworkView({ ...state, prompt: state.prompt });
    try {
      this.observation.observe(view, history);
      const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt, this.observation, this.deck).answer();
      this.decisions++;
      this.trace.push({ turn: state.turn, opcode: view.prompt.opcode, reason: decision.reason, code: decision.code });
      if (this.trace.length > 32) this.trace.shift();
      return decision;
    } catch (error) {
      this.failed = true;
      throw error;
    }
  }

  status() {
    const m = this.observation;
    return {
      program: 'traptrix' as const, turn: m.turn, decisions: this.decisions,
      locks: { plantOnly: m.plantOnly, raikaOnly: m.raikaOnly, traptrixExtraOnly: m.traptrixExtraOnly },
      terminals: { starter: C.sera, control: [C.rafflesia, C.redoer], lethal: C.atypus, setTraps: [2, 3] },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
