import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS, canSafelyAttackTarget,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicDoubleAttackWindow, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, PublicConfirmedSelection, publicActivationNegationProtected, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import {
  DRAW_HAND_TRAPS, HAND_TRAPS, drawHandTrapScore, expandFieldFirstSelection, isDrawTax, standardHandTrapScore,
} from './SharedUtilityPolicy.ts';

export const TOON_CARDS = {
  emer: 581014, // 大薰风骑士 翠玉
  instantFusion: 1845204, // 简易融合
  oneForOne: 2295440, // 一对一
  requiem: 2463794, // 刻魔的镇魂棺
  phoenix: 2857636, // 梦幻崩影·凤凰
  abao: 4731783, // 无光之影 阿-宝·阿·库
  suitcase: 5832914, // 卡通手提箱
  perfectWorld: 7293697, // 完美世界 卡通世界
  duo: 7511613, // 雷火沸动油电双动机
  dharc: 8264361, // 暗影之暗灵使 达克
  ice: 8633261, // 内燃雷火沸动机
  jester: 8915275, // 邪魔箱
  aggregator: 9940036, // 分体论聚合员
  imperm: 10045474, // 无限泡影
  dragunity: 12496261, // 龙骑兵团骑士-祭杖龙骑士
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  centaur: 15185344, // 灿冠乘骑 经典三冠海人马
  legatia: 15982593, // 骑士皇 雷加蒂娅
  toonDarkMagician: 21296502, // 卡通黑魔术师
  chaosAngel: 22850702, // 混沌之双翼
  gravity: 23656668, // 重力控制者
  lacrima: 28803166, // 红泪之魔 落泪
  sp: 29301450, // S：P小夜骑士
  bifrost: 32236916, // 虹桥 碧佛洛斯特
  sanctus: 32991300, // 刻魔的神圣棺
  map: 33907039, // 皮里·雷斯地图
  ext: 34022970, // 外燃雷火沸动机
  mindEye: 34298391, // 看透心灵之眼
  faceless: 34314989, // 暗眼幻想师·无脸幻想师
  detonator: 34909328, // 雷火沸动死旋爆震机
  evolzar: 35103106, // 进化帝·胁空鸟龙
  sword: 35844557, // 剑式阴极雷火沸动机
  m7: 38495396, // 星圣神龙 托勒密星团M7
  impulse: 40366667, // 灵王的波动
  valon: 40673853, // 超念铳士 瓦隆
  millenniumEyes: 41578483, // 千年眼纳祭神
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  necroquip: 45445571, // 死灵公爵
  rabbit: 45536531, // 滑稽暗黑兔
  selene: 45819647, // 神圣魔皇后 塞勒涅
  twins: 45852939, // 蚀之双子
  lacrimaFusion: 46640168, // 刻魔 落泪之日
  exciton: 46772449, // 励辉士 入魔蝇王
  sequence: 49867899, // 刻魔的大圣棺
  terror: 53094821, // 卡通恐怖
  toonBlueEyes: 53183600, // 青眼卡通龙
  lahmu: 53904087, // 神书的使者 拉哈穆
  ogre: 59438930, // 幽鬼兔
  ogreAlt: 59438931, // 幽鬼兔
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  harpie: 64116319, // 卡通鹰身女郎
  ip: 65741786, // I：P百变莱娜
  crozo: 66532962, // 精灵 克罗佐
  baphomet: 69601012, // 幻兽魔王 巴风特
  dragunityLink: 70522875, // 龙骑兵团支配者-乔治
  toonUltimate: 71808988, // 青眼卡通究极龙
  node: 72238166, // 节式阳极雷火沸动机
  cat: 72921536, // 漫画猫
  terraforming: 73628505, // 星球改造
  utopia: 76504386, // No.39 光之使者 希望皇 霍普
  karmel: 77675029, // 救祓少女·卡尔麦尔
  thunder: 78693036, // 咒雷神 折罗
  desirae: 82135803, // 刻魔 震怒之日
  prosperity: 84211599, // 金满而谦虚之壶
  bonfire: 85106525, // 篝火
  alembert: 85692042, // 块斩机 算子达朗贝尔
  table: 89997728, // 卡通目录
  darkRebellion: 90091224, // 四天之龙 暗叛逆超量龙
  zeus: 90448279, // 天霆号 阿宙斯
  ophion: 91279700, // 入魔龙主 俄菲翁
  bookmark: 91500017, // 卡通书签
  odin: 93483212, // 极神圣帝 奥丁
  droll: 94145021, // 小丑与锁鸟
  chengying: 96633955, // 相剑大公-承影
  veiler: 97268402, // 效果遮蒙者
  lurrie: 97651498, // 魔轰神 路里
  tract: 98567237, // 刻魔的咏圣
} as const;

// Additional cards can enter play through a custom list or a change of control.
const C = {
  ...TOON_CARDS,
  cross: 6798031, // 雷火沸动交界机
  toonWorld: 15259703, // 卡通世界
  pageFlip: 27699122, // 卡通翻阅
  comicHand: 33453260, // 漫画之手
  linkuriboh: 41999284, // 连接栗子球
  kingdom: 43175858, // 卡通王国
  moon: 71818935, // 闭锁天之月
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  borrelsword: 85289965, // 刺刀枪管龙
  underworldGoddess: 98127546, // 闭锁世界的冥神
} as const;

// Native selection prompts may omit printed stats.
const PRINTED: Partial<Record<number, readonly [number, number, number, number, number, number]>> = {
  [C.emer]: [0x800021, 4, 1800, 800, 256, 8],
  [C.instantFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.oneForOne]: [0x2, 0, 0, 0, 0, 0],
  [C.requiem]: [0x4000021, 1, 600, 2, 8, 16],
  [C.phoenix]: [0x4000021, 2, 1900, 160, 8, 4],
  [C.abao]: [0x4000021, 4, 2800, 45, 8, 32],
  [C.suitcase]: [0x4, 0, 0, 0, 0, 0],
  [C.perfectWorld]: [0x80002, 0, 0, 0, 0, 0],
  [C.duo]: [0x800021, 4, 2500, 2000, 4096, 4],
  [C.dharc]: [0x4000021, 2, 1850, 5, 2, 32],
  [C.ice]: [0x21, 4, 1700, 1000, 128, 16],
  [C.jester]: [0x21, 6, 2300, 2000, 8, 32],
  [C.aggregator]: [0x800021, 9, 2600, 3000, 16777216, 32],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.dragunity]: [0x3021, 6, 1200, 1900, 8192, 8],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.centaur]: [0x800021, 3, 2000, 2000, 32768, 16],
  [C.legatia]: [0x2021, 12, 3500, 2000, 32, 16],
  [C.toonDarkMagician]: [0x400021, 7, 2500, 2100, 2, 32],
  [C.chaosAngel]: [0x2021, 10, 3500, 2800, 8, 32],
  [C.gravity]: [0x4000021, 1, 1000, 1, 1048576, 32],
  [C.lacrima]: [0x21, 4, 1200, 1200, 8, 16],
  [C.sp]: [0x4000021, 2, 1600, 40, 1, 32],
  [C.bifrost]: [0x2, 0, 0, 0, 0, 0],
  [C.sanctus]: [0x4000021, 3, 1800, 133, 8, 16],
  [C.map]: [0x2, 0, 0, 0, 0, 0],
  [C.ext]: [0x21, 4, 500, 2000, 128, 16],
  [C.mindEye]: [0x20004, 0, 0, 0, 0, 0],
  [C.faceless]: [0x21, 4, 0, 0, 33554432, 32],
  [C.detonator]: [0x800021, 4, 3000, 2500, 128, 16],
  [C.evolzar]: [0x800021, 6, 2500, 1500, 8192, 4],
  [C.sword]: [0x21, 4, 1500, 200, 4096, 4],
  [C.m7]: [0x800021, 6, 2700, 2000, 32, 16],
  [C.impulse]: [0x4, 0, 0, 0, 0, 0],
  [C.valon]: [0x800021, 5, 2500, 2200, 1048576, 32],
  [C.millenniumEyes]: [0x61, 1, 0, 0, 2, 32],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.necroquip]: [0x61, 6, 2000, 1700, 8, 32],
  [C.rabbit]: [0x21, 4, 1100, 1500, 16384, 32],
  [C.selene]: [0x4000021, 3, 1850, 7, 2, 16],
  [C.twins]: [0x800021, 4, 2500, 1200, 1, 16],
  [C.lacrimaFusion]: [0x61, 6, 2400, 2400, 8, 16],
  [C.exciton]: [0x800021, 4, 1900, 0, 8, 16],
  [C.sequence]: [0x4000021, 2, 1200, 5, 8, 16],
  [C.terror]: [0x100004, 0, 0, 0, 0, 0],
  [C.toonBlueEyes]: [0x2400021, 8, 3000, 2500, 8192, 16],
  [C.lahmu]: [0x4000021, 2, 1400, 12, 4, 32],
  [C.ogre]: [0x1021, 3, 0, 1800, 1048576, 16],
  [C.engraver]: [0x21, 6, 1800, 2400, 8, 16],
  [C.harpie]: [0x400021, 4, 1300, 1400, 512, 8],
  [C.ip]: [0x4000021, 2, 800, 5, 16777216, 32],
  [C.crozo]: [0x1061, 4, 1000, 2800, 2, 32],
  [C.baphomet]: [0x61, 6, 2400, 600, 8, 8],
  [C.dragunityLink]: [0x4000021, 4, 2400, 45, 8192, 8],
  [C.toonUltimate]: [0x400061, 12, 4500, 3800, 8192, 16],
  [C.node]: [0x21, 4, 1400, 1600, 4096, 4],
  [C.cat]: [0x21, 1, 0, 0, 16384, 32],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.utopia]: [0x800021, 4, 2500, 2000, 1, 16],
  [C.karmel]: [0x800021, 4, 2600, 1800, 4, 32],
  [C.thunder]: [0x2021, 11, 3100, 3100, 1048576, 1],
  [C.desirae]: [0x61, 9, 2800, 2400, 8, 16],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.bonfire]: [0x2, 0, 0, 0, 0, 0],
  [C.alembert]: [0x800021, 4, 2000, 0, 16777216, 1],
  [C.table]: [0x2, 0, 0, 0, 0, 0],
  [C.darkRebellion]: [0x800021, 4, 2500, 2000, 8192, 32],
  [C.zeus]: [0x800021, 12, 3000, 3000, 32, 16],
  [C.ophion]: [0x800021, 4, 2550, 1650, 8192, 32],
  [C.bookmark]: [0x2, 0, 0, 0, 0, 0],
  [C.odin]: [0x2021, 10, 4000, 3500, 4, 16],
  [C.droll]: [0x21, 1, 0, 0, 2, 8],
  [C.chengying]: [0x2021, 10, 3000, 3000, 8388608, 2],
  [C.veiler]: [0x1021, 1, 0, 0, 2, 16],
  [C.lurrie]: [0x21, 1, 200, 400, 8, 16],
  [C.tract]: [0x2, 0, 0, 0, 0, 0],
  [C.cross]: [0x80002, 0, 0, 0, 0, 0],
  [C.toonWorld]: [0x20002, 0, 0, 0, 0, 0],
  [C.pageFlip]: [0x10002, 0, 0, 0, 0, 0],
  [C.comicHand]: [0x40002, 0, 0, 0, 0, 0],
  [C.linkuriboh]: [0x4000021, 1, 300, 2, 16777216, 32],
  [C.kingdom]: [0x80002, 0, 0, 0, 0, 0],
  [C.moon]: [0x4000021, 2, 1200, 384, 8, 16],
  [C.caesar]: [0x800021, 6, 2800, 1800, 8, 2],
  [C.borrelsword]: [0x4000021, 4, 3000, 139, 8192, 32],
  [C.underworldGoddess]: [0x4000021, 5, 3000, 422, 8, 16],
};

export type ToonDeck = {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
};

type Card = GuardrailCard & {
  status?: number;
  race?: number;
  attribute?: number;
  linkMarker?: number;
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
type Chain = PublicEffect & { index: number; targets: PublicTarget[] };
type Source = { code: number; desc: number; hostile?: boolean };
type OpposingFieldEffect = 'banish' | 'send' | 'negate';

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MP1 = 4, MP2 = 0x100, END = 0x200, SKIP = -10000;
const BATTLE_END = 0x80;
const NATIVE_TRIGGER_CONFIRM = 221;
const MONSTER = 1, SPELL_TRAP = 6, EFFECT = 0x20, TRAP_MONSTER = 0x100, TUNER = 0x1000, TOON = 0x400000;
const FIELD = 0x80000, FUSION = 0x40, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPE = FUSION | SYNCHRO | XYZ | LINK;
const LIGHT = 16, DARK = 32, FIEND = 8;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, normal: 508, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, equip: 518, detach: 519, reveal: 526, place: 527, positionChange: 528, tribute: 531, detachFrom: 532,
  link: 533, attack: 549, target: 551, disable: 573, operate: 574,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const set = (...codes: number[]) => new Set(codes);
const WORLDS = set(C.perfectWorld, C.kingdom, C.toonWorld);
const DELAYED_TOONS = set(C.toonBlueEyes, C.toonDarkMagician, C.harpie);
const WORLD_MONSTERS = set(...DELAYED_TOONS, C.rabbit, C.cat, C.faceless, C.jester);
const TOON_TRAPS = set(C.terror, C.suitcase);
const WORLD_SEARCH = set(...WORLDS, ...WORLD_MONSTERS, ...TOON_TRAPS, C.table, C.bookmark, C.pageFlip, C.comicHand, C.toonUltimate);
const HANDTRAPS = set(...GENERIC_HANDTRAPS, C.impulse);
const RYZEALS = set(C.ice, C.ext, C.sword, C.node);
const RYZEAL_XYZ = set(C.duo, C.detonator);
const SMITH_LINKS = set(C.requiem, C.sequence, C.sanctus);
const SMITH_FUSIONS = set(C.lacrimaFusion, C.desirae, C.necroquip);
const FUSION_SOURCES = set(C.tract, C.sequence);
const BOSSES = set(C.cat, C.toonUltimate, C.chaosAngel, C.detonator, C.desirae, C.caesar, C.evolzar, C.ophion, C.karmel,
  C.sp, C.zeus, C.abao, C.crozo, C.millenniumEyes, C.dragunityLink, C.thunder);
const RESERVED_TERMINALS = set(C.chaosAngel, C.desirae, C.detonator);
// Blue-Eyes Chaos Dragon, Chaos Form, and Blue-Eyes Chaos MAX Dragon.
const AGGREGATOR_NEGATION_EXCLUSIONS = set(20654247, 21082832, 55410871);
const NIGHTMARE_PAIN = 65261141;
const YUBEL_MONSTERS = set(78371393, 4779091, 31764700, 90829280, 80453041, 47172959);
const REFLECTORS = set(...REFLECT_DAMAGE_MONSTERS, 47172959, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const PASSIVE_EXTRA = set(C.gravity, C.centaur, C.dharc, C.phoenix, C.selene, C.lahmu, C.emer, C.twins, C.legatia, C.odin);
const MATERIAL_HINTS = set(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const NON_MATERIAL = set(C.cat, C.jester, C.perfectWorld, C.rabbit, C.faceless, C.bifrost, C.prosperity,
  C.ext, C.ice, C.node, C.aggregator, C.duo, C.detonator, C.pageFlip, C.darkRebellion, C.sp, C.abao, C.lahmu);
const NAMES = new Map<number, string>();
for (const [key, code] of Object.entries(C)) {
  if (code === artworkCode(code)) NAMES.set(code, key);
}
const name = (code: number) => NAMES.get(code) ?? String(code);
const integer = (value: unknown, min = 0, max = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const validPlace = (c: PublicTarget) => c && integer(c.controller, 0, 1) &&
  integer(c.location, 0, 255) && integer(c.sequence, 0, 255);
const validCard = (c: Card) => validPlace(c) && integer(c.code, 0, 0x7fffffff);
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const live = (c: Card) => face(c) && !c.disabled && !((c.status ?? 0) & 1);
const typed = (c: Card, mask: number) => !!((c.type ?? 0) & mask);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level ?? 0;
const linkRating = (c: Card) => typed(c, LINK) ? c.link || level(c) : 0;
const rankFour = (c: Card) => typed(c, XYZ) && (c.rank ?? level(c)) === 4;
const field = (c: Card) => c.location === MZ || c.location === SZ;
const reservedTerminal = (c: Card) => c.controller === 0 && c.location === MZ && RESERVED_TERMINALS.has(c.code);
const fieldSpell = (c: Card) => typed(c, FIELD) || c.sequence === 5;
const materials = (c: Card) => c.overlays?.length ?? 0;
const lightFiend = (c: Card) => c.race === FIEND && c.attribute === LIGHT;
const effect = (code: number, desc: number) => desc >>> 4 === code && code !== 0 ? desc & 15 : -1;
const rank = <T>(pool: readonly T[], score: (item: T) => number) => pool.map((item, index) =>
  ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
function printed(card: Card): Card {
  const data = PRINTED[card.code];
  if (!data) return card;
  const [type, lv, attack, defense, race, attribute] = data;
  return { ...card, type: card.type || type, level: card.level || lv, attack: card.attack ?? attack,
    defense: card.defense ?? defense, race: card.race || race, attribute: card.attribute || attribute };
}
const printedAt = (code: number, location: number, sequence = 0) => printed({ code, controller: 0, location, sequence });
const bifrostCost = (c: Card) => level(c) >= 10 && !typed(c, XYZ | LINK);
const lightSynchro = (c: Card) => typed(c, SYNCHRO) && c.attribute === LIGHT;

const NATIVE_OPCODES = set(2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  2: 7, 40: 2, 41: 3, 50: 17, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1,
  70: 17, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 110: 9,
};

class Observation {
  cursor = 0;
  turn = 0;
  hint = 0;
  hintCode = 0;
  intent?: Intent;
  replacement?: Source;
  attacker?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  lastSummon?: { card: Card; special: boolean };
  chains: Chain[] = [];
  solving = 0;
  rankFourLock = false;
  impulseLock = false;
  searchLock = false;
  damageHalved = false;
  worldSearchCount = 0;
  damageSuppressed = false;
  directLock = false;
  ownDrawTax = false;
  enemyTaxes = new Set<number>();
  impermColumns = new Set<number>();
  normalUsed = false;
  extraNormal = false;
  extraTarget = 0;
  protectedToons = set();
  limitedSummons = new Map<string, number>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  attacked = new Set<string>();
  confirmed = new PublicConfirmedSelection();
  declared = 0;
  lastRecruit?: Card;

  private newTurn(turn: number) {
    Object.assign(this, {
      turn, hint: 0, hintCode: 0, intent: undefined, replacement: undefined, attacker: undefined, battle: undefined, lastSummon: undefined,
      chains: [], solving: 0, rankFourLock: false, searchLock: false, damageHalved: false, damageSuppressed: false,
      directLock: false, worldSearchCount: 0, ownDrawTax: false, normalUsed: false, extraNormal: false, extraTarget: 0,
      declared: 0, lastRecruit: undefined,
    });
    this.enemyTaxes.clear();
    this.impermColumns.clear();
    this.used.clear();
    this.enemyUsed.clear();
    this.limitedSummons.clear();
    this.attacked.clear();
    this.protectedToons.clear();
  }

  wasUsed(code: number, index: number, location: number) {
    return this.used.has(`${code}:${index}:${location}`);
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('ToonPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    for (const msg of batch) {
      if (!msg || !NATIVE_OPCODES.has(msg.opcode) || typeof msg.raw !== 'string' ||
          !/^(?:[0-9a-f]{2})+$/i.test(msg.raw) || Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode ||
          NATIVE_LENGTH[msg.opcode] !== undefined && msg.raw.length !== NATIVE_LENGTH[msg.opcode]! * 2 &&
          !(msg.opcode === 62 && msg.raw.length === 20) && !(msg.opcode === 2 && msg.raw.length === 2))
        throw new Error(`ToonPilot: invalid native observation opcode ${msg?.opcode}`);
    }
    const startTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (startTurn < 0) throw new Error('ToonPilot: invalid native turn history');
    if (this.turn !== startTurn) this.newTurn(startTurn);
    this.hint = 0;
    for (const message of artworkMessages(batch)) {
      const bytes = Uint8Array.from(message.raw.match(/../g)!, hex => Number.parseInt(hex, 16));
      const data = new DataView(bytes.buffer);
      const address = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const { opcode } = message;
      this.confirmed.observe(opcode, bytes);
      if (opcode === 2 && bytes.length === 7 && (bytes[2] === 0 || bytes[1] === 10)) {
        if (bytes[1] === 3) this.hint = data.getUint32(3, true);
        if (bytes[1] === 2 || bytes[1] === 10) this.hintCode = data.getUint32(3, true);
      }
      if (opcode === 2 && bytes.length === 7 && bytes[1] === 11 && this.solving) {
        const link = this.chains.find(c => c.index === this.solving);
        const zone = data.getUint32(3, true);
        if (link?.card === C.imperm && !link.disabled && link.location === SZ &&
            link.sequence !== undefined && link.sequence < 5 &&
            (zone === 1 << (8 + link.sequence) || link.owner === 1 && zone === 1 << (24 + link.sequence))) {
          this.impermColumns.add(link.owner === 0 ? link.sequence : 4 - link.sequence);
        }
      }
      if (opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        for (let i = 2; i < bytes.length; i += 4) this.chains.at(-1)?.targets.push(address(i));
      }
      if (opcode === 50) {
        const from = address(5), to = address(9);
        if (from.location === MZ && (to.location !== MZ || slot(from) !== slot(to))) {
          const key = slot(from), code = this.limitedSummons.get(key);
          this.limitedSummons.delete(key);
          if (code && to.location === MZ) this.limitedSummons.set(slot(to), code);
          if (this.attacked.delete(key) && to.location === MZ) this.attacked.add(slot(to));
        }
      }
      if ([60, 62, 64].includes(opcode)) {
        const card = printed({ ...address(5), code: data.getUint32(1, true) & 0x7fffffff, position: bytes[8] });
        this.lastSummon = { card, special: opcode === 62 };
        if (card.controller === 0) {
          if (card.location === MZ) {
            if (DELAYED_TOONS.has(card.code) || this.chains.some(e => e.index === this.solving && e.card === C.instantFusion))
              this.limitedSummons.set(slot(card), card.code);
            else this.limitedSummons.delete(slot(card));
          }
          if (opcode === 60) {
            if (!this.extraNormal) this.normalUsed = true;
            this.extraNormal = false;
          }
          if (opcode === 62 && this.intent?.kind === 'summon' && this.intent.card.location === HAND &&
              this.intent.card.code === card.code && RYZEALS.has(card.code)) this.rankFourLock = true;
          if (this.intent?.kind === 'summon') this.intent = undefined;
        }
      }
      if (opcode === 110) {
        this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
        if (bytes[1] === 0) this.attacked.add(slot(this.battle.attacker));
      }
      for (const event of parseNativeMessages([message])) {
        switch (event.kind) {
          case 'new_turn': this.newTurn(this.turn + 1); break;
          case 'chain_end':
            this.chains = [];
            this.solving = 0;
            this.hintCode = 0;
            this.lastRecruit = undefined;
            this.replacement = undefined;
            this.extraTarget = 0;
            if (this.intent?.kind !== 'attack') this.intent = undefined;
            break;
          case 'chaining': {
            const { code, desc, controller, location, sequence, chainIndex } = event;
            const index = effect(code, desc);
            const pending = this.intent;
            const origin = pending?.kind === 'activate' && pending.card.code === code ? pending.card.location : location;
            this.chains.push({ index: chainIndex, card: code, owner: controller, location: origin, sequence,
              effect: index, description: desc, key: `${chainIndex}:${code}`, targets: [] });
            (controller === 0 ? this.used : this.enemyUsed).add(`${code}:${index}:${origin}`);
            if (controller === 0 && code === C.perfectWorld && index === 1) this.worldSearchCount++;
            if (controller === 0 && pending?.kind === 'activate' && pending.card.code === code) this.intent = undefined;
            break;
          }
          case 'chain_solving': this.solving = event.chainIndex; break;
          case 'chain_negated': {
            const link = this.chains.find(c => c.index === event.chainIndex);
            if (link) link.disabled = true;
            break;
          }
          case 'chain_solved': {
            const link = this.chains.find(c => c.index === (event.chainIndex || this.solving));
            if (link) {
              link.resolved = true;
              if (!link.disabled) this.resolved(link);
            }
            this.solving = 0;
            this.replacement = undefined;
            break;
          }
          case 'move': case 'sp_summoning': break;
        }
      }
    }
    this.cursor = history.length;
  }

  private resolved(link: Chain) {
    if (link.card === C.droll) this.searchLock = true;
    if (isDrawTax(link.card) && link.owner === 0) this.ownDrawTax = true;
    if (isDrawTax(link.card) && link.owner === 1) this.enemyTaxes.add(link.card);
    if (link.owner !== 0) return;
    if (link.card === C.impulse && link.location === HAND) this.impulseLock = true;
    if (link.card === C.prosperity) this.damageHalved = true;
    if (link.card === C.exciton) this.damageSuppressed = true;
    if (link.card === C.sp && link.effect === 0) this.directLock = true;
  }
}

class Policy {
  readonly cards: Card[];
  readonly hand: Card[];
  readonly board: Card[];
  readonly backrow: Card[];
  readonly grave: Card[];
  readonly library: Card[];
  readonly extra: Card[];
  readonly foes: Card[];
  readonly foeField: Card[];
  readonly foeGrave: Card[];
  readonly choices: Choice[];
  readonly chains: Chain[];

  constructor(readonly state: State, readonly p: Prompt, readonly m: Observation, private readonly deck: ToonDeck) {
    this.cards = state.cards.map(c => printed(m.confirmed.card(c)));
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.location === location && c.controller === controller);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.grave = zone(GY);
    this.library = this.remaining(DECK, deck.main);
    this.extra = this.remaining(EXTRA, deck.extra);
    this.foes = zone(MZ, 1);
    this.foeField = [...this.foes, ...zone(SZ, 1)];
    this.foeGrave = zone(GY, 1);
    this.choices = p.choices ?? [];
    this.chains = m.chains.filter(c => !c.resolved);
  }

  private remaining(location: number, codes: readonly number[]) {
    const known = this.cards.filter(c => c.controller === 0 && c.location === location);
    if (known.some(c => c.code)) return known.filter(c => c.code);
    if (location === DECK && this.state.counts?.[0]?.[String(DECK)] === 0) return [];
    const remaining = [...codes];
    const remove = (code: number) => {
      const index = remaining.indexOf(code);
      if (index >= 0) remaining.splice(index, 1);
    };
    for (const c of this.cards) {
      if (c.controller !== 0 || !c.code || c.location === location || c.location === DECK || c.location === EXTRA) continue;
      remove(c.code);
      c.overlays?.forEach(remove);
    }
    return remaining.map((code, index) => printedAt(code, location, index));
  }

  private fail(reason: string): never {
    throw new Error(`ToonPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
  private detail(c: Card) {
    const known = this.m.confirmed.card(c);
    // Tribute prompts omit position. A zero position in a field offer may
    // also be a placeholder, which must not erase the visible position.
    const found = publicSelectionDetails(known, this.cards);
    if (!found.position && field(found)) {
      found.position = this.cards.find(x => x.code === found.code && slot(x) === slot(found))?.position;
    }
    return printed(found);
  }

  private unfamiliarControlledCard(c: Card) {
    return c.controller === 0 && c.code > 0 && !NAMES.has(c.code) &&
      !this.deck.main.includes(c.code) && !this.deck.extra.includes(c.code) && !this.deck.side?.includes(c.code);
  }

  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get main() { return this.state.phase === MP1 || this.state.phase === MP2; }
  private get inBattle() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get space() { return 5 - this.board.filter(c => c.sequence < 5).length; }
  private get backrowSpace() { return 5 - this.backrow.filter(c => c.sequence < 5).length; }
  private get world() { return this.backrow.find(c => WORLDS.has(c.code) && live(c)); }
  private get anyWorld() { return this.world || this.foeField.find(c => c.location === SZ && WORLDS.has(c.code) && live(c)); }
  private get worldAccess() { return this.world || this.hand.some(c => WORLDS.has(c.code)); }
  private get toons() { return this.board.filter(c => face(c) && this.toon(c)); }
  private get context() {
    return { cards: this.cards, chains: this.chains, used: this.m.used, enemyUsed: this.m.enemyUsed,
      turn: this.state.turn, turnPlayer: this.state.turnPlayer, phase: this.state.phase, lp: this.state.lp };
  }

  private get enemyLink() {
    const link = this.chains.at(-1);
    return link?.owner === 1 && !link.disabled ? link : undefined;
  }
  private get solvingLink() { return this.chains.find(c => c.index === this.m.solving); }
  private get enemyThreat() { return this.enemyLink ? assessPublicEffect(this.enemyLink, this.context).priority : 0; }
  private get enemySummons() {
    const e = this.enemyLink;
    return !!e && (publicEffectSpecialSummons(e) || [C.cat, C.requiem, C.tract, C.jester, C.sequence, C.sanctus].includes(e.card as never));
  }
  private get smithRoute() { return this.inExtra(C.requiem) || this.inExtra(C.sequence) || this.inExtra(C.sanctus); }
  private get ryzealRoute() { return this.inExtra(C.duo) || this.inExtra(C.detonator); }
  private held(code: number) { return this.hand.some(c => c.code === code); }
  private access(code: number) { return this.held(code) || this.backrow.some(c => c.code === code); }
  private onBoard(code: number) { return this.board.some(c => c.code === code && live(c)); }
  private inDeck(code: number) { return this.library.some(c => c.code === code); }
  private inExtra(code: number) { return this.extra.some(c => c.code === code); }
  private used(code: number, index: number, location: number) { return this.m.wasUsed(code, index, location); }
  private toon(c: Card) {
    return typed(c, TOON) || !!this.anyWorld && live(c) && [C.rabbit, C.cat, C.jester].includes(c.code as never);
  }
  private protect(c: Card) {
    if (!live(c) || c.location !== MZ) return false;
    if (c.code === C.cat && (this.worldAccess || this.onBoard(C.rabbit)) && !this.used(C.cat, 1, MZ)) return true;
    if (BOSSES.has(c.code) && (!typed(c, XYZ) || c.overlays === undefined || materials(c) > 0) && c.code !== C.cat) return true;
    if (c.code === C.jester && this.world && !this.used(C.jester, 1, MZ) &&
        (!this.ownTurn || this.state.turn === 1 || this.foeGrave.some(x => this.graveDisruption(x) >= 70))) return true;
    if (this.world && this.access(C.terror) && this.toon(c)) {
      const first = this.toons.find(x => x.code === C.cat && !this.used(C.cat, 1, MZ)) ??
        this.toons.find(x => x.code === C.jester) ?? this.toons[0];
      return !!first && slot(first) === slot(c);
    }
    return false;
  }
  private locked(c: Card) { return this.m.impulseLock && typed(c, MONSTER) && !!((c.attribute ?? 0) & 0x19); }
  private remove(c: Card, mode: RemovalMode = 'destroy', targeted = false) {
    return publicFieldRemovalValue(c, this.m.enemyUsed, { ...this.context, mode, targeted });
  }
  private negation(c: Card, targeted = true) {
    const link = this.enemyLink ?? this.chains.findLast(l => l.owner === 1 && !l.disabled);
    const matches = link && c.code === link.card && c.location === link.location && c.sequence === link.sequence;
    const value = publicNegationTargetValue(c, { ...this.context, targeted });
    return value > 0 ? value + (matches ? 140 : 0) : 0;
  }

  private opposingFieldTargetValue(c: Card, action: OpposingFieldEffect) {
    if (c.controller !== 1 || !field(c) || c.targetable === false || !publicMonsterTargetable(c, this.context)) return SKIP;
    if (action !== 'negate') return this.remove(c, action, true);
    if (AGGREGATOR_NEGATION_EXCLUSIONS.has(c.code) || !live(c) ||
        c.location === MZ && c.type && !typed(c, EFFECT | TRAP_MONSTER | SPELL_TRAP)) return SKIP;
    const enemy = this.chains.findLast(x => x.owner === 1 && !x.disabled);
    if (c.location === SZ) {
      const active = enemy?.card === c.code && enemy.location === SZ && enemy.sequence === c.sequence;
      return Math.max(1, this.remove(c, 'send', true)) + (active ? 140 : 0);
    }
    return Math.max(1, this.negation(c));
  }

  private opposingFieldEffect(source: Source, hint: number): OpposingFieldEffect | undefined {
    if (source.hostile) return;
    const index = effect(source.code, source.desc);
    if (source.code === C.chaosAngel && (hint === H.banish || !hint && (index === 2 || source.desc === NATIVE_TRIGGER_CONFIRM)))
      return 'banish';
    if (source.code === C.desirae && (hint === H.send || !hint && index === 1)) return 'send';
    if (source.code === C.aggregator && (hint === H.faceUp || hint === H.disable || !hint && index === 2)) return 'negate';
  }

  private graveDisruption(c: Card) {
    return publicGraveRemovalValue(c, this.context);
  }
  private threatened(c: Card, link = this.solvingLink ?? this.enemyLink) {
    return !!link && !link.disabled && link.owner === 1 &&
      (link.targets.some(target => slot(target) === slot(c)) || publicEffectClearsBoard(link));
  }

  private get catTargets() {
    return [...this.hand, ...this.library].filter(c => WORLD_MONSTERS.has(c.code) && c.code !== C.cat);
  }

  private get bifrostReady() {
    const cost = this.extra.filter(bifrostCost);
    return cost.length >= 3 && cost.some(lightSynchro);
  }

  private get mindEyeReady() {
    const toon = this.toons.length || this.grave.some(c => typed(c, TOON));
    const spell = this.world || [...this.grave, ...this.backrow.filter(live)].some(c =>
      WORLDS.has(c.code) || [C.bookmark, C.table, C.pageFlip, C.comicHand].includes(c.code as never));
    return !!toon && !!spell;
  }

  private get freeRyzealBodies() {
    return this.board.filter(c => live(c) && level(c) === 4 && !typed(c, EXTRA_TYPE) && RYZEALS.has(c.code)).length;
  }

  private searchValue(c: Card, source: number) {
    const code = c.code, inHand = this.held(code), onBoard = this.onBoard(code);
    const liveCat = this.onBoard(C.cat) && !this.used(C.cat, 1, MZ);
    const catAccess = liveCat || this.held(C.cat) || this.held(C.oneForOne) && this.inDeck(C.cat);
    const rabbitAccess = this.held(C.rabbit) || this.onBoard(C.rabbit);
    const extraPerfectSearch = this.backrow.some(x => x.code === C.perfectWorld && live(x)) &&
      this.used(C.perfectWorld, 1, SZ) && this.m.worldSearchCount < 3;
    const value = (() => {
      switch (code) {
        case C.perfectWorld: return !this.worldAccess ? 435 : extraPerfectSearch && !inHand ? 202 : 45;
        case C.kingdom: return this.worldAccess ? 80 : 361;
        case C.toonWorld: return this.worldAccess ? 54 : 280;
        case C.rabbit: return onBoard || inHand ? 68 : !this.worldAccess ? 400 : !this.m.normalUsed ? 346 : 225;
        case C.cat: return catAccess ? 70 : this.worldAccess || rabbitAccess ? 382 : 307;
        case C.bookmark:
          return inHand || source === C.bookmark ? 20 : !this.worldAccess && this.inDeck(C.perfectWorld) ? 415 : 242;
        case C.table: return source === C.table || inHand ? 32 : !catAccess || !rabbitAccess || !this.worldAccess ? 309 : 135;
        case C.jester:
          return inHand || onBoard ? 70 : this.worldAccess && !this.access(C.terror) && this.inDeck(C.terror) ? 355 :
            this.worldAccess && this.foeGrave.some(x => this.graveDisruption(x) > 55) ? 325 : 233;
        case C.terror:
          return this.access(code) ? 75 : this.worldAccess && (this.toons.length || catAccess || rabbitAccess) ? 377 : 245;
        case C.suitcase: return this.access(code) ? 68 : this.toons.length || catAccess ? 310 : 186;
        case C.faceless:
          return inHand ? 64 : this.grave.some(x => WORLD_MONSTERS.has(x.code) && x.code !== C.faceless) ? 333 :
            this.access(C.mindEye) ? 145 : 262;
        case C.mindEye: return this.access(code) ? 24 : this.mindEyeReady ? 302 : 152;
        case C.toonDarkMagician: return inHand ? 66 : liveCat || this.held(C.pageFlip) ? 293 : 132;
        case C.harpie: return inHand ? 67 : this.worldAccess && this.foeField.some(x => x.location === SZ) ? 380 : 253;
        case C.toonBlueEyes: return inHand ? 51 : this.canBuildUltimate() ? 335 : 135;
        case C.comicHand: return this.worldAccess && this.foes.length ? 388 : 92;
        case C.pageFlip: return this.worldAccess && this.pageCandidates() >= 3 ? 365 : 111;
        case C.ice: return inHand ? 60 : !this.m.normalUsed && !this.freeRyzealBodies ? 343 : 265;
        case C.ext: return inHand ? 64 : this.extra.some(x => typed(x, XYZ)) ? 353 : 185;
        case C.sword: return inHand ? 64 : this.freeRyzealBodies || this.grave.some(x => RYZEALS.has(x.code)) ? 365 : 266;
        case C.node: return inHand ? 63 : [...this.board, ...this.grave].some(x => typed(x, XYZ)) ? 335 : 205;
        case C.cross: return this.access(code) ? 45 : this.board.some(x => RYZEAL_XYZ.has(x.code) && materials(x)) && !this.world ? 410 : 225;
        case C.engraver: return inHand ? 70 : this.inDeck(C.tract) || this.held(C.tract) ? 353 : 245;
        case C.lurrie: return source === C.tract ? 430 : 205;
        case C.lacrima: return inHand ? 122 : 300;
        case C.tract: return inHand ? 68 : 380;
        case C.oneForOne: return this.inDeck(C.cat) && !catAccess || this.inDeck(C.lurrie) && this.smithRoute ? 358 : 145;
        default: return HANDTRAPS.has(code) ? 170 + Number(!inHand) * 30 : 100;
      }
    })();
    return value;
  }

  private pageCandidates() {
    return new Set(this.library.filter(c => typed(c, TOON)).map(c => c.code)).size;
  }

  private canBuildUltimate() {
    const own = [...this.hand, ...this.board, ...this.grave];
    return this.inExtra(C.toonUltimate) && own.some(c => c.code === C.toonBlueEyes) &&
      own.filter(c => c.code !== C.toonBlueEyes && typed(c, TOON)).length >= 2;
  }

  private recruitValue(c: Card, source: number) {
    const code = c.code;
    if (source === C.requiem || source === C.sanctus || source === C.lacrimaFusion) {
      if (code === C.lacrima && !this.used(code, 0, MZ) && this.inDeck(C.engraver)) return 390;
      if (code === C.engraver) return this.inExtra(C.caesar) && this.board.some(x => lightFiend(x) && level(x) === 6) ? 405 : 350;
    }
    if (source === C.oneForOne) {
      if (code === C.cat) return this.onBoard(C.cat) ? 140 : 440;
      if (code === C.lurrie && this.smithRoute) return 380;
    }
    if (source === C.ice && RYZEALS.has(code)) {
      if (code === C.ext && this.board.every(x => !face(x) || level(x) === 4 || rankFour(x))) return 400;
      if (code === C.sword) return 380;
      if (code === C.node && this.grave.some(x => RYZEALS.has(x.code))) return 358;
    }
    if (source === C.detonator || source === C.duo || source === C.zeus)
      return 220 - this.keep(c) + (c.code === C.aggregator && c.location === EXTRA ? 120 : 0);
    if (source === C.darkRebellion && c.location === EXTRA) {
      if (code === C.karmel) return 460;
      if (code === C.ophion) return this.ophionValue();
      return this.special(c);
    }
    switch (code) {
      case C.rabbit:
        return !this.world && this.library.some(x => WORLDS.has(x.code)) ? 440 :
          !this.held(C.cat) && !this.onBoard(C.cat) || this.ownTurn && this.hand.some(x => WORLD_MONSTERS.has(x.code)) ? 350 : 230;
      case C.cat: return !this.onBoard(C.cat) && this.world ? 385 : 160;
      case C.jester:
        // Cat's summon bypasses the hand effect that searches a Trap.
        return source === C.cat || source === C.faceless || source === C.toonDarkMagician ?
          this.foeGrave.some(x => this.graveDisruption(x) >= 70) ? 395 : 320 : 330;
      case C.toonDarkMagician:
        return this.ownTurn && this.hand.some(x => this.discardableToon(x)) ? 400 : 285;
      case C.harpie: return this.ownTurn && this.foeField.some(x => x.location === SZ) && this.world ? 315 : 202;
      case C.toonBlueEyes: return this.inExtra(C.toonUltimate) ? 303 : 278;
      case C.faceless: return 90;
      default: return this.protect(c) ? 290 + atk(c) / 100 : this.searchValue(c, source);
    }
  }

  private discardableToon(c: Card) {
    return typed(c, TOON) || WORLDS.has(c.code) || TOON_TRAPS.has(c.code) ||
      [C.table, C.bookmark, C.pageFlip].includes(c.code as never);
  }

  private keep(c: Card) {
    if (field(c) && WORLDS.has(c.code)) return 400;
    if (this.protect(c)) return 255;
    if (c.code === C.mindEye && field(c)) return this.mindEyeReady ? 154 : 85;
    if (c.code === C.bookmark && c.location === GY && this.world) return 200;
    if (c.code === C.cat) return this.world ? 210 : 173;
    if (c.code === C.rabbit) return !this.worldAccess ? 200 : this.onBoard(C.rabbit) && c.location === HAND ? 40 : 102;
    if (c.code === C.jester) return c.location === HAND && this.world ? 149 : 97;
    if (c.code === C.lurrie && c.location === HAND) return this.smithRoute ? 45 : 30;
    if (c.code === C.engraver || c.code === C.lacrima) return this.smithRoute && c.location === GY ? 151 : 100;
    if (SMITH_LINKS.has(c.code) && c.location === GY) return this.onBoard(C.desirae) ? 220 : 104;
    if (c.code === C.toonBlueEyes && this.inExtra(C.toonUltimate)) return 155;
    if (WORLDS.has(c.code)) return this.worldAccess && this.world?.code !== c.code ? 47 : 126;
    if (TOON_TRAPS.has(c.code) || HANDTRAPS.has(c.code)) return 130;
    if (RYZEALS.has(c.code)) return 105;
    return 40 + atk(c) / 75;
  }

  private excitonWorth(c: Card) {
    return excitonGain(this.state, c, x => Math.min(115, this.keep(x) / 2)) >= 70;
  }

  private wipeWorth(zeus?: Card) {
    const own = [...this.board, ...this.backrow].filter(c => !zeus || slot(c) !== slot(zeus))
      .reduce((sum, c) => sum + Math.min(115, this.keep(c) / 2), 0);
    return this.foeField.reduce((sum, c) => sum + Math.max(0, this.remove(c, zeus ? 'send' : 'destroy')), 0) >= own + 55;
  }

  private normal(c: Card) {
    if (c.code === C.impulse) return SKIP;
    const guarded = guardNormalSummon(c.code, level(c), c.code === C.toonDarkMagician && this.onBoard(C.lahmu));
    if (guarded !== undefined) return guarded;
    if (!this.ownTurn || c.code === C.faceless && this.held(C.faceless)) return SKIP;
    switch (c.code) {
      case C.rabbit: return this.world ? 345 : 403;
      case C.cat: return this.onBoard(C.cat) ? 109 : this.world ? 413 : 288;
      case C.ice: return this.library.some(x => RYZEALS.has(x.code) && x.code !== C.ice) ? 407 : 172;
      case C.ext: case C.sword: case C.node: return this.ryzealRoute ? 204 + this.freeRyzealBodies * 20 : 100;
      case C.lacrima: return !this.locked(c) && this.smithRoute && this.inDeck(C.engraver) ? 367 : 106;
      case C.lurrie: return this.smithRoute && !this.locked(c) ? 220 : SKIP;
      case C.harpie: return this.world && !this.used(c.code, 0, HAND) ? 108 : this.world ? 171 : 86;
      case C.toonDarkMagician: return this.onBoard(C.lahmu) ? 295 : SKIP;
      default: return this.fail(`unrecognized normal summon for ${name(c.code)}`);
    }
  }

  private ophionValue() {
    const ownHighLine = this.hand.some(x => x.code === C.toonBlueEyes || x.code === C.toonDarkMagician) &&
      (this.world || this.inExtra(C.toonUltimate)) || this.grave.some(x => x.code === C.engraver) &&
      this.smithRoute && !this.used(C.engraver, 2, GY);
    if (ownHighLine || this.enemyLink && this.enemyThreat >= 95) return 350;
    const rivalHighLine = [...this.foes, ...this.foeGrave].some(x => level(x) >= 5 && !typed(x, XYZ | LINK));
    return rivalHighLine ? 488 : 405;
  }

  private special(c: Card) {
    const code = c.code;
    if (c.location === HAND && RYZEALS.has(code)) {
      if (this.choices.some(o => o.label === L.special && o.card?.location === EXTRA &&
          !rankFour(this.detail(o.card)) && this.special(this.detail(o.card)) >= 225)) return 12;
      if (!this.m.rankFourLock && this.inExtra(C.requiem) && !this.used(C.requiem, 0, MZ) &&
          this.choices.some(o => o.label === L.normal && o.card && lightFiend(this.detail(o.card)) &&
            !this.locked(this.detail(o.card)) && this.normal(this.detail(o.card)) >= 200)) return 12;
      if (code === C.ice && !this.m.normalUsed && this.library.some(x => RYZEALS.has(x.code) && x.code !== C.ice)) return 160;
      if (!this.ryzealRoute && !this.extra.some(rankFour)) return SKIP;
      return code === C.ext ? 390 : code === C.sword ? 360 : code === C.node ? 346 :
        this.hand.some(x => x.code !== code && this.keep(x) < 125) ? 295 : 145;
    }
    if (code === C.toonBlueEyes && c.location === HAND) {
      const cost = this.board.filter(x => !this.protect(x) && (!this.toon(x) || !this.inExtra(C.toonUltimate)));
      return this.world && cost.length >= 2 && !this.canBuildUltimate() ? 205 : SKIP;
    }
    if (c.location !== EXTRA) return this.fail(`unrecognized special summon from zone ${c.location} for ${name(code)}`);
    if (this.m.rankFourLock && !rankFour(c)) return SKIP;
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined) return guard;
    const turnOne = this.state.turn === 1;
    const isLink = typed(c, LINK);
    if (isLink && this.board.some(reservedTerminal) && !this.canLinkWithoutTerminal(c)) return SKIP;
    const spare = this.board.filter(x => !this.protect(x) && (!isLink || !reservedTerminal(x)));
    const spareLevels = (n: number) => spare.filter(x => !typed(x, XYZ | LINK) && level(x) === n).length;
    if (turnOne && PASSIVE_EXTRA.has(code) &&
        !(code === C.lahmu && this.held(C.toonDarkMagician) && spare.length >= 2)) return SKIP;
    if (this.locked(c) && ![C.toonUltimate, C.chengying, C.ophion].includes(code as never)) return SKIP;
    switch (code) {
      case C.toonUltimate: return this.m.directLock || turnOne ? this.foes.length ? 270 : 245 : 565;
      case C.duo:
        return !this.m.searchLock && !this.onBoard(C.duo) && this.library.filter(x => RYZEALS.has(x.code) || x.code === C.cross).length >= 2 &&
          spareLevels(4) >= 2 ? 462 : SKIP;
      case C.detonator: return !this.onBoard(code) && this.freeRyzealBodies >= 2 ? 451 : SKIP;
      case C.twins: return !turnOne && this.foes.length >= 2 && spare.filter(x => level(x) === 4 || rankFour(x)).length >= 2 ? 254 : SKIP;
      case C.evolzar:
      case C.caesar:
        return !this.onBoard(code) && spareLevels(6) >= 2 ? code === C.caesar ? 416 : 383 : SKIP;
      case C.darkRebellion:
        return !this.onBoard(code) && spare.filter(x => level(x) === 4 && x.attribute === DARK && !typed(x, EXTRA_TYPE)).length >= 2 &&
          (this.inExtra(C.karmel) || this.inExtra(C.ophion) || this.wipeWorth()) ? 310 : SKIP;
      case C.ophion: return !this.onBoard(code) ? this.ophionValue() - 100 : SKIP;
      case C.karmel: return !this.onBoard(code) ? 329 : SKIP;
      case C.valon: return spareLevels(5) >= 2 ? 291 : SKIP;
      case C.exciton: return !turnOne && !this.damageLethal() && this.excitonWorth(c) && spareLevels(4) >= 2 ? 424 : SKIP;
      case C.zeus: return this.state.phase === MP2 && !this.onBoard(code) &&
        this.board.some(x => zeusBase(x) && this.wipeWorth(x)) ? 430 : SKIP;
      case C.aggregator: return !turnOne && this.foeField.some(x => this.remove(x) >= 70) ? 245 : SKIP;
      case C.utopia:
        return !turnOne && spareLevels(4) >= 2 && (this.foes.length || spare.filter(x => atk(x) > 0).length < 2) ? 239 : SKIP;
      case C.alembert: {
        const lv4 = spareLevels(4);
        const canSearchLv4 = lv4 >= 3 && this.library.some(x => typed(x, MONSTER) && level(x) === 4);
        const canSearchST = lv4 >= 4 && this.library.some(x => typed(x, SPELL_TRAP));
        return !this.m.searchLock && (canSearchLv4 || canSearchST) && (!this.worldAccess || !this.onBoard(C.cat)) ? 230 : SKIP;
      }
      case C.emer: return this.grave.filter(x => typed(x, MONSTER)).length >= 3 && spareLevels(4) >= 2 ? 208 : SKIP;
      case C.m7: return !turnOne && this.foes.length && spareLevels(6) >= 2 ? 273 : SKIP;
      case C.requiem:
        return !this.onBoard(code) && !this.used(code, 0, MZ) && this.library.some(x => x.code === C.lacrima || x.code === C.engraver) &&
          spare.some(lightFiend) ? 457 : SKIP;
      case C.moon:
        return this.inExtra(C.requiem) && spare.filter(x => typed(x, MONSTER) && !this.toon(x)).length >= 2 &&
          !this.used(C.requiem, 0, MZ) ? 411 : SKIP;
      case C.sequence:
        return !this.used(code, 0, MZ) && this.extra.some(x => SMITH_FUSIONS.has(x.code)) &&
          spare.some(x => spare.some(y => y !== x &&
            (lightFiend(x) || lightFiend(y)) && this.smithFusionValue([...this.grave, x, y]) > 0)) ? 427 : SKIP;
      case C.sanctus:
        return !this.onBoard(code) && spare.filter(x => x.code !== C.engraver).length >= 2 &&
          this.grave.some(x => lightFiend(x) && !typed(x, LINK)) ? 345 : SKIP;
      case C.necroquip: return this.backrow.some(x => SMITH_LINKS.has(x.code)) &&
        spare.some(x => lightFiend(x) && level(x) === 6) ? 385 : SKIP;
      case C.crozo: return spare.some(x => typed(x, EXTRA_TYPE)) && !this.onBoard(code) ? 290 : SKIP;
      case C.dragunityLink: return this.inExtra(C.dragunity) && spare.length >= 3 ? 335 : SKIP;
      case C.thunder: return spare.length >= 2 ? 302 : SKIP;
      case C.chaosAngel: return !turnOne && this.foeField.some(x => this.opposingFieldTargetValue(x, 'banish') > 0) && spare.length >= 2 ? 405 : SKIP;
      case C.chengying: return !turnOne && spare.length >= 2 ? 299 : SKIP;
      case C.legatia: return !turnOne && spare.length >= 2 ? 305 : SKIP;
      case C.sp: return spare.length >= 2 && (this.foeField.length || this.foeGrave.length || !this.onBoard(C.ip)) ? 267 : SKIP;
      case C.ip: return this.inExtra(C.sp) && spare.filter(x => !typed(x, LINK)).length >= 3 ? 286 : SKIP;
      case C.abao: return spare.length >= 3 && (this.hand.length || this.grave.some(x => (x.attribute ?? 0) & 48)) ? 296 : SKIP;
      case C.lahmu: return this.held(C.toonDarkMagician) && spare.length >= 2 ? 273 : SKIP;
      case C.phoenix: return this.hand.length && this.foeField.some(x => x.location === SZ && this.remove(x, 'destroy', true) > 0) ? 294 : SKIP;
      case C.dharc: return spare.length >= 2 && this.foeGrave.some(x => x.attribute === DARK) ? 263 : SKIP;
      case C.selene: return !turnOne && spare.length >= 2 && this.grave.some(x => x.race === 2) ? 225 : SKIP;
      case C.centaur: return !turnOne && this.foes.some(x => atk(x) < 2000) ? 208 : SKIP;
      case C.gravity: return !turnOne && this.foes.some(x => x.sequence >= 5) ? 220 : SKIP;
      case C.underworldGoddess: return this.foes.some(x => this.remove(x, 'send') > 80) ? 410 : SKIP;
      case C.odin: return !turnOne && this.foes.length ? 250 : SKIP;
      default: return this.fail(`unrecognized Extra Deck summon for ${name(code)}`);
    }
  }

  private canLinkWithoutTerminal(destination: Card, required: readonly Card[] = [], pool = this.board.concat(this.foes)) {
    const code = destination.code;
    const rating = linkRating(destination);
    const min = code === C.underworldGoddess ? 4 : code === C.borrelsword ? 3 : rating === 1 ? 1 : 2;
    const eligible = (c: Card) => {
      if (c.location !== MZ || !face(c) || reservedTerminal(c) ||
          c.controller === 1 && code !== C.underworldGoddess) return false;
      if (code === C.gravity) return c.sequence >= 5 && !typed(c, LINK);
      if (code === C.requiem) return lightFiend(c);
      if (code === C.ip) return !typed(c, LINK);
      if ([C.sp, C.lahmu, C.moon, C.borrelsword, C.underworldGoddess].includes(code as never))
        return !c.type || typed(c, EFFECT);
      return true;
    };
    if (!required.every(eligible)) return false;
    const available = pool.filter(c => eligible(c) && !required.some(x => slot(x) === slot(c)));
    const matches = (group: readonly Card[]) => {
      if (code === C.phoenix && new Set(group.map(c => c.code)).size !== group.length) return false;
      if (code === C.dharc && !group.some(c => c.attribute === DARK)) return false;
      if (code === C.abao && !group.some(c => c.race === FIEND)) return false;
      if (code === C.selene && !group.some(c => c.race === 2)) return false;
      if ((code === C.sequence || code === C.sanctus) && !group.some(lightFiend)) return false;
      if (code === C.dragunityLink && !group.some(c => typed(c, TUNER))) return false;
      if (code === C.underworldGoddess && group.filter(c => c.controller === 1).length > 1) return false;
      return this.linkZoneAfterUsing(group);
    };
    const search = (start: number, group: Card[], sum: number): boolean => {
      if (sum === rating) return group.length >= min && matches(group);
      if (sum > rating) return false;
      for (let i = start; i < available.length; i++) {
        const c = available[i], contribution = linkRating(c);
        const next = [...group, c];
        if (search(i + 1, next, sum + 1) || contribution > 1 && search(i + 1, next, sum + contribution)) return true;
      }
      return false;
    };
    let totals = [0];
    for (const c of required) {
      const contribution = linkRating(c);
      totals = totals.flatMap(n => contribution > 1 ? [n + 1, n + contribution] : [n + 1]);
    }
    return totals.some(n => search(0, [...required], n));
  }

  private linkZoneAfterUsing(materials: readonly Card[]) {
    const retained = this.board.concat(this.foes).filter(c => !materials.some(x => slot(x) === slot(c)));
    const coordinate = (c: Card) => c.sequence < 5
      ? [c.controller === 0 ? c.sequence : 4 - c.sequence, 2 * c.controller]
      : [c.sequence === 5 + c.controller ? 1 : 3, 1];
    const occupied = (col: number, row: number) => retained.some(c => {
      const [x, y] = coordinate(c);
      return x === col && y === row;
    });
    if (!retained.some(c => c.controller === 0 && c.sequence >= 5) && (!occupied(1, 1) || !occupied(3, 1))) return true;
    const arrows = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0], [64, -1, 1], [128, 0, 1], [256, 1, 1]];
    return retained.some(c => {
      if (!face(c) || !typed(c, LINK)) return false;
      const markers = c.linkMarker ?? PRINTED[c.code]?.[3] ?? 0;
      const [x, y] = coordinate(c), direction = c.controller === 0 ? 1 : -1;
      return arrows.some(([bit, dx, dy]) => {
        const col = x + dx * direction;
        return !!(markers & bit) && y + dy * direction === 0 && col >= 0 && col < 5 && !occupied(col, 0);
      });
    });
  }

  private handTrap(c: Card) {
    const defensive = this.ownTurn && this.enemyLink &&
      [C.ash, C.ogre, C.impulse].some(code => code === c.code);
    const impermOwnTurn = c.code === C.imperm && this.ownTurn &&
      (c.location === SZ || c.location === HAND && this.board.length === 0 && this.backrow.length === 0) &&
      (!!this.enemyLink || this.main);
    if (!defensive && !impermOwnTurn && !guardHandTrapPhase(c.code, this.ownTurn, this.state.phase, this.state.phase === END)) return SKIP;
    const draw = drawHandTrapScore(c, this.context, {
      drawLocked: this.m.searchLock, ownDrawTaxActive: this.m.ownDrawTax, opponentDrawTaxActive: this.m.enemyTaxes.size > 0,
      canContinueWithoutSearch: !!this.world && this.toons.length > 0,
    });
    if (draw !== undefined) return draw;
    if (c.code === C.veiler && (this.locked(c) || this.ownTurn || !this.main ||
        this.enemyLink?.location !== MZ || !this.foes.some(x => this.negation(x) >= 140))) return SKIP;
    if (c.code === C.impulse && c.location === HAND) {
      const liveLightRoute = this.smithRoute && (
        this.hand.some(x => lightFiend(x) || x.code === C.tract) || this.board.some(lightFiend) || this.grave.some(lightFiend));
      const liveRyzealRoute = this.ryzealRoute && [...this.hand, ...this.board].some(x => RYZEALS.has(x.code) && this.lockedByImpulse(x));
      if ((liveLightRoute || liveRyzealRoute) && this.enemyThreat < 115 && !this.enemyLink?.targets.some(t =>
        t.controller === 0 && this.board.some(x => slot(x) === slot(t) && this.protect(x)))) return SKIP;
    }
    return standardHandTrapScore(c, this.context, {
      stopDraw: () => this.ownTurn && this.hand.some(x => WORLD_MONSTERS.has(x.code) || lightFiend(x) || RYZEALS.has(x.code)),
      protectBoard: this.board.length > 0, preserveLightRoute: this.smithRoute || this.ryzealRoute,
      priorityFieldTargets: BOSSES, minimumAshThreat: 60, minimumFieldThreat: 60, breakingBoard: true,
    }) ?? SKIP;
  }

  private lockedByImpulse(c: Card) { return typed(c, MONSTER) && !!((c.attribute ?? 0) & 0x19); }

  private taxCost(location: number) {
    if (!this.ownTurn) return 0;
    const taxes = this.m.enemyTaxes;
    return Number(taxes.has(HAND_TRAPS.maxx)) +
      Number((location === DECK || location === EXTRA) && taxes.has(DRAW_HAND_TRAPS.fuwalos)) +
      Number(location === HAND && taxes.has(DRAW_HAND_TRAPS.purulia)) +
      Number((location === GY || location === BANISHED) && taxes.has(DRAW_HAND_TRAPS.nyalus));
  }

  private get establishedToon() {
    return !!this.world && this.toons.length > 0 && this.backrow.some(c => TOON_TRAPS.has(c.code));
  }

  private preferUntaxed(score: number, sources: number[]) {
    if (score <= 0 || !sources.length) return score;
    const draws = Math.min(...sources.map(loc => this.taxCost(loc)));
    if (!draws) return score;
    if (this.establishedToon || this.damageLethal()) return SKIP;
    return score - 90 * draws;
  }

  private catTributeValue(c: Card) {
    if (c.location !== MZ || this.space <= 0 && (c.controller !== 0 || c.sequence >= 5)) return SKIP;
    if (c.controller === 1) return this.world && this.remove(c, 'send') > 0 ? 450 + this.remove(c, 'send') : SKIP;
    if (c.code === C.cat && !this.worldAccess && this.ownTurn && this.catTargets.some(x => x.code === C.rabbit)) return 95;
    if (reservedTerminal(c) || this.protect(c) && !this.threatened(c)) return SKIP;
    return 260 - this.keep(c) + (this.threatened(c) ? 200 : 0);
  }

  private catActivation() {
    if (!this.main || !this.catTargets.length) return SKIP;
    const threats = this.foes.filter(x => this.catTributeValue(x) > 0);
    if (threats.length) {
      const swing = Math.max(...threats.map(x => this.remove(x, 'send')));
      return this.ownTurn ? 487 + swing / 5 : this.enemyLink && swing < 76 ? 180 : 316 + swing / 3;
    }
    const spare = this.board.some(x => x.code !== C.cat && this.catTributeValue(x) > 0);
    if (this.board.some(x => this.catTributeValue(x) > 0) && !this.worldAccess && this.catTargets.some(x => x.code === C.rabbit) && this.ownTurn) return 420;
    if (spare && (
      this.catTargets.some(x => x.code === C.jester) && this.foeGrave.some(x => this.graveDisruption(x) >= 70) ||
      this.ownTurn && this.catTargets.some(x => x.code === C.toonDarkMagician) && this.hand.some(x => this.discardableToon(x)) ||
      this.ownTurn && this.canBuildUltimate()
    )) return 354;
    if (!this.ownTurn && this.world && this.enemyLink &&
        this.board.some(x => x.code === C.cat && this.catTributeValue(x) > 0 && this.threatened(x))) return 298;
    return SKIP;
  }

  private activation(c: Card, desc: number): number {
    const score = this.rawActivation(c, desc);
    if (score <= 0 || !this.m.enemyTaxes.size) return score;
    const index = effect(c.code, desc);
    switch (c.code) {
      case C.cat: return this.foes.some(x => this.catTributeValue(x) >= 525) ? score :
        this.preferUntaxed(score, this.catTargets.map(x => x.location));
      case C.jester: case C.harpie: return c.location === HAND ? this.preferUntaxed(score, [HAND]) : score;
      case C.oneForOne: return this.preferUntaxed(score, [DECK, ...this.hand.filter(x =>
        (x.code === C.cat || x.code === C.lurrie) && level(x) === 1).map(() => HAND)]);
      case C.ice: case C.pageFlip: return this.preferUntaxed(score, [DECK]);
      case C.requiem: return index === 1 ? score : this.preferUntaxed(score,
        [...this.hand, ...this.library].filter(x => x.code === C.engraver || x.code === C.lacrima).map(x => x.location));
      case C.sequence: return index === 1 ? score : this.preferUntaxed(score, [EXTRA]);
      case C.tract: return c.location === GY ? this.preferUntaxed(score, [EXTRA]) : score;
      case C.engraver: return c.location === GY && index === 2 ? this.preferUntaxed(score, [GY]) : score;
      case C.node: case C.sanctus: case C.lurrie: return this.preferUntaxed(score, [GY]);
      case C.instantFusion: return this.preferUntaxed(score, [EXTRA]);
      case C.toonDarkMagician: return index !== 1 ? this.preferUntaxed(score, [DECK]) : score;
      case C.dragunityLink: return index <= 0 ? this.preferUntaxed(score,
        [this.inExtra(C.dragunity) ? EXTRA : GY]) : score;
      case C.lahmu: return index === 1 ? this.preferUntaxed(score, [HAND]) : score;
      case C.dharc: return c.location !== GY ? this.preferUntaxed(score, [GY]) : score;
      default: return score;
    }
  }

  private rawActivation(c: Card, desc: number): number {
    const code = c.code, index = effect(code, desc);
    const enemy = this.enemyLink;
    const enemyField = this.foeField.some(x => this.remove(x) > 0);
    const enemyBackrow = this.foeField.some(x => x.location === SZ && this.remove(x, 'destroy', true) > 0);
    const canSearch = !this.m.searchLock;
    const counter = !!enemy && this.enemyThreat >= 60 && !publicActivationNegationProtected(enemy, this.context);
    const noRankLock = !this.m.rankFourLock;
    if (this.locked(c) || c.disabled || (c.status ?? 0) & 1) return SKIP;
    if (c.location === SZ && c.sequence < 5 && this.m.impermColumns.has(c.sequence)) return SKIP;
    if (c.location === HAND && typed(c, SPELL_TRAP) && !typed(c, 0x80000) && this.m.impermColumns.size > 0 &&
        ![0, 1, 2, 3, 4].some(seq => !this.m.impermColumns.has(seq) && !this.backrow.some(b => b.sequence === seq))) {
      return SKIP;
    }
    if (HANDTRAPS.has(code)) return this.handTrap(c);
    const guard = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.foeField.length > 0, foeGyLength: this.foeGrave.length,
    });
    if (guard === false) return SKIP;
    switch (code) {
      case C.perfectWorld:
        if (index === 3) return this.worldProtection() ? 423 : SKIP;
        if (index === 1) return canSearch && this.m.worldSearchCount < 3 &&
          this.library.some(x => (WORLD_SEARCH.has(x.code) || typed(x, TOON)) && this.searchValue(x, code) >= 200) ? 511 : SKIP;
        if (!this.ownTurn || !this.main) return SKIP;
        if (!this.world) return 504;
        // A different physical copy supplies another search. Keep a backup
        // once the native count limit is reached or the board is established.
        return canSearch && this.world.code === code && this.used(code, 1, SZ) &&
          this.m.worldSearchCount < 3 && !this.onBoard(C.cat) ? 323 : SKIP;
      case C.kingdom: case C.toonWorld:
        return !this.world && !this.held(C.perfectWorld) && this.ownTurn &&
          (code !== C.kingdom || this.deckCount > 3) ? 462 : SKIP;
      case C.terraforming: case C.bifrost:
        return canSearch && !this.worldAccess && !this.held(C.rabbit) && this.library.some(x => WORLDS.has(x.code)) &&
          (code !== C.bifrost || this.bifrostReady) ? code === C.terraforming ? 435 : 407 : SKIP;
      case C.bookmark:
        return c.location === GY ? this.bookmarkProtection() ? 470 : SKIP :
          canSearch && (!this.worldAccess || !this.held(C.cat) || !this.access(C.terror)) ? 419 : 305;
      case C.table: return canSearch ? 424 : SKIP;
      case C.rabbit: return this.library.some(x => WORLDS.has(x.code)) && (!this.worldAccess ||
        this.world?.code === C.perfectWorld && canSearch && this.m.worldSearchCount < 3 &&
        this.used(C.perfectWorld, 1, SZ) && !this.access(C.terror)) ? 484 : SKIP;
      case C.cat: return this.catActivation();
      case C.faceless: {
        const recover = canSearch && this.grave.some(x => x.code !== code && WORLD_MONSTERS.has(x.code));
        const place = this.backrowSpace > 0 && !this.backrow.some(x => x.code === C.mindEye) &&
          (this.inDeck(C.mindEye) || this.held(C.mindEye));
        return recover && (!this.onBoard(C.cat) || this.space > 0) ? 456 :
          place && (this.worldAccess || this.toons.length || this.held(C.rabbit)) ? 337 : SKIP;
      }
      case C.mindEye:
        if (index !== 1) return this.mindEyeReady ? 220 : SKIP;
        return this.mindEyeReady && this.declarationCandidates().some(x => x.score >= (this.ownTurn ? 105 : 120)) ? 206 : SKIP;
      case C.jester:
        if (c.location === HAND && index !== 1) return this.world && this.space > 0 ? 467 : SKIP;
        if (index === 1 && this.foeGrave.some(x => this.graveDisruption(x) >= 60)) return 177 +
          Math.max(...this.foeGrave.map(x => this.graveDisruption(x))) - 60;
        return SKIP;
      case C.terror:
        return this.world && this.toons.length && counter ? 471 + this.enemyThreat / 5 : SKIP;
      case C.suitcase: {
        const summon = this.m.lastSummon?.card;
        return this.toons.length && summon?.controller === 1 &&
          this.foes.some(x => slot(x) === slot(summon) && (this.remove(x, 'return') >= 60 || atk(x) >= 2000)) ? 254 : SKIP;
      }
      case C.oneForOne:
        return this.space > 0 && (this.inDeck(C.cat) && !this.onBoard(C.cat) ||
          this.smithRoute && noRankLock && !this.m.impulseLock && this.inDeck(C.lurrie)) &&
          this.hand.some(x => typed(x, MONSTER) && x.code !== C.cat && this.keep(x) <= 155) ? 392 : SKIP;
      case C.map:
        return canSearch && !this.held(C.cat) && !this.onBoard(C.cat) && !this.m.normalUsed && this.inDeck(C.cat) &&
          this.state.lp[0] > 1700 ? 436 : SKIP;
      case C.prosperity:
        return canSearch && this.extra.length >= 3 && !this.damageLethal() &&
          (!this.worldAccess || !this.held(C.cat) && !this.onBoard(C.cat) || !this.access(C.terror)) ? 326 : SKIP;
      case C.instantFusion:
        return noRankLock && this.space > 0 && this.state.lp[0] > 1000 && this.inExtra(C.millenniumEyes) &&
          (this.state.turn > 1 || this.hand.some(x => WORLD_MONSTERS.has(x.code))) ? 324 : SKIP;
      case C.toonBlueEyes: return desc === 30 && this.state.lp[0] > 500 && this.safeBattle(c) ? 260 : SKIP;
      case C.toonDarkMagician:
        return this.hand.some(x => this.discardableToon(x)) && (index === 1 ? canSearch : this.space > 0) ?
          index === 1 && !this.access(C.terror) ? 465 : 399 : SKIP;
      case C.harpie: return c.location === HAND && this.world && this.space > 0 ? 365 + (enemyBackrow ? 41 : 0) : SKIP;
      case C.comicHand:
        return this.world && this.space > 0 && this.foes.some(x => this.remove(x, 'send', true) > 0) ? 501 : SKIP;
      case C.pageFlip: return this.world && this.space > 0 && this.pageCandidates() >= 3 ? 411 : SKIP;
      case C.toonUltimate:
        if (index === 2) {
          const defender = this.m.battle?.defender;
          return defender?.controller === 0 && this.toons.some(x => slot(x) === slot(defender)) ? 338 : SKIP;
        }
        return canSearch && this.grave.some(x => this.searchValue(x, code) >= 200) ? 386 : SKIP;
      case C.bonfire: return canSearch && this.library.some(x => RYZEALS.has(x.code)) ? 382 : SKIP;
      case C.ice: return index === 1 && this.space > 0 ? 498 : SKIP;
      case C.ext: case C.sword: return index === 1 && canSearch ? 470 : SKIP;
      case C.node:
        return index === 1 && this.space > 0 && this.grave.some(x => RYZEALS.has(x.code) && x.code !== code) &&
          [...this.hand, ...this.board].some(x => x.code !== code && this.keep(x) < 120) ? 419 : SKIP;
      case C.duo:
        return index === 0 ? this.grave.some(x => RYZEALS.has(x.code)) ? 331 : SKIP :
          canSearch && new Set(this.library.filter(x => RYZEALS.has(x.code) || x.code === C.cross).map(x => x.code)).size >= 2 ? 484 : SKIP;
      case C.detonator:
        if (index === 0) return this.grave.length ? 388 : SKIP;
        return enemy && enemyField &&
          (this.foeField.some(x => this.remove(x) >= 65) || this.foeField.some(x => this.threatened(x))) ? 258 : SKIP;
      case C.cross:
        return index === 1 ? canSearch && this.grave.filter(x => RYZEALS.has(x.code)).length >= 2 ? 359 : SKIP :
          index === 3 ? counter && this.board.some(x => RYZEAL_XYZ.has(x.code) && materials(x)) ? 472 : SKIP :
          !this.accessOtherField(c) && this.board.some(x => RYZEAL_XYZ.has(x.code) && materials(x)) ? 378 : SKIP;
      case C.engraver:
        if (index === 0 && c.location === HAND) return canSearch && !this.held(C.tract) && this.inDeck(C.tract) && noRankLock ? 449 : SKIP;
        if (index === 1 && c.location === MZ) return this.foes.some(x => this.remove(x, 'send', true) > 0) ? 487 : SKIP;
        if (index === 2 && c.location === GY) return this.space > 0 && this.grave.some(x => x.code !== code && lightFiend(x)) ? 457 : SKIP;
        return SKIP;
      case C.tract:
        if (c.location === GY) return noRankLock && this.canFuse(code) ? 473 : SKIP;
        return canSearch && (this.inDeck(C.lurrie) || this.inDeck(C.engraver) || this.inDeck(C.lacrima)) && noRankLock ? 462 : SKIP;
      case C.lurrie: return this.space > 0 && c.location === GY ? 462 : SKIP;
      case C.requiem:
        if (index === 1) return this.board.some(x => lightFiend(x) && !typed(x, LINK) &&
          (x.code === C.desirae || x.code === C.engraver && this.inExtra(C.necroquip))) ? 402 : SKIP;
        return this.library.some(x => x.code === C.engraver || x.code === C.lacrima) || this.held(C.engraver) || this.held(C.lacrima) ? 492 : SKIP;
      case C.lacrima:
        if (c.location === MZ && index === 0) return this.library.some(x => x.code === C.engraver || x.code === C.tract) ? 481 : SKIP;
        return c.location === GY && !this.ownTurn && this.space > 0 &&
          this.grave.some(x => SMITH_LINKS.has(x.code) && (x.code === C.requiem || x.code === C.sanctus)) ? 367 : SKIP;
      case C.sequence:
        if (index === 1) return this.onBoard(C.desirae) || this.onBoard(C.engraver) && this.inExtra(C.necroquip) ? 440 : SKIP;
        return noRankLock && this.canFuse(code) ? 499 : SKIP;
      case C.sanctus:
        return this.space > 0 && this.grave.some(x => lightFiend(x) && !typed(x, LINK)) ?
          this.grave.some(x => x.code === C.desirae) ? 490 : 397 : SKIP;
      case C.lacrimaFusion:
        return index === 1 ? this.state.lp[1] <= this.damage(1200) ? 950 :
          this.grave.some(x => SMITH_LINKS.has(x.code)) ? 259 : SKIP : this.space > 0 ? 450 : 305;
      case C.desirae:
        return index === 1 || c.location === GY ? this.foeField.some(x => this.opposingFieldTargetValue(x, 'send') > 0) ? 307 : SKIP :
          this.foeField.some(x => live(x) && (x.location === SZ ? this.remove(x, 'send') >= 65 : this.negation(x, false) >= 75)) ?
            counter ? 455 : this.ownTurn && !this.chains.length ? 386 : SKIP : SKIP;
      case C.caesar: return index === 2 ? SKIP : counter && (this.enemySummons || this.enemyThreat >= 90) ? 451 : SKIP;
      case C.necroquip:
        return c.location === GY ? canSearch && this.grave.some(x => x.code === C.engraver || x.code === C.jester) ? 363 : SKIP :
          this.held(C.rabbit) || this.held(C.cat) || this.held(C.ice) ? 404 : SKIP;
      case C.evolzar: return counter && this.foeField.some(x => this.stoppingTarget(x)) ? 446 : SKIP;
      case C.m7: return enemyField || this.grave.some(x => x.code === C.faceless || x.code === C.jester || x.code === C.engraver) ? 280 : SKIP;
      case C.moon: return this.inExtra(C.underworldGoddess) && this.foes.some(x => x.sequence < 5 && face(x)) ? 293 : SKIP;
      case C.ophion: return SKIP;
      case C.karmel: return index === 1 && counter ? 450 : SKIP;
      case C.valon: return index === 1 ? this.foeField.some(x => !face(x)) ? 242 : SKIP :
        this.foes.some(x => face(x) && !typed(x, LINK) && (this.negation(x) >= 70 || atk(x) >= 2200)) ? 251 : SKIP;
      case C.darkRebellion:
        return index === 1 ? counter && (this.inExtra(C.karmel) || this.inExtra(C.ophion) ||
          this.extra.some(x => x.code !== code && rankFour(x) && x.attribute === DARK)) ? 403 : SKIP :
          enemyField && this.safeOwnDestruction(c) ? 375 : SKIP;
      case C.aggregator:
        if (index === 2 || c.location === GY) return this.foeField.some(x => this.opposingFieldTargetValue(x, 'negate') > 0) ? 391 : SKIP;
        if (index === 0) return this.extra.some(x => x.code === C.twins || x.code === C.lacrimaFusion) ? 326 : SKIP;
        return this.grave.some(x => x.code === C.twins || x.code === C.aggregator) ? 244 : SKIP;
      case C.twins: return index === 1 ? this.space > 0 ? 379 : SKIP : this.ownTurn && this.state.turn > 1 && this.foes.length > 1 ? 249 : SKIP;
      case C.zeus:
        if (zeusReload(desc)) return materials(c) % 2 === 1 ? 289 : SKIP;
        return zeusWipe(c, this.chains, this.wipeWorth(c)) ? 493 : SKIP;
      case C.exciton: return this.excitonWorth(c) && !this.damageLethal() ? 478 : SKIP;
      case C.utopia:
        if (index === 1) return this.board.some(x => this.threatened(x)) || this.ownBodyUnderAttack() ? 297 : SKIP;
        return this.ownTurn || this.m.battle?.attacker.controller === 1 ? 259 : SKIP;
      case C.alembert: {
        if (!canSearch) return SKIP;
        const mats = c.overlays !== undefined ? materials(c) : 3;
        const hasLv4 = this.library.some(x => typed(x, MONSTER) && level(x) === 4);
        const hasST = this.library.some(x => typed(x, SPELL_TRAP));
        if (index === 2) return mats >= 4 && hasST ? (!this.worldAccess ? 360 : 335) : SKIP;
        if (index === 1) return mats >= 3 && hasLv4 ? 320 : SKIP;
        if (index === 0) {
          const hasMathmech = this.library.some(x => {
            const sc = (x as { setcode?: number | string | bigint }).setcode;
            return sc !== undefined && Array.from({ length: 4 }, (_, k) =>
              Number((BigInt(sc) >> BigInt(k * 16)) & 0xfffn)).includes(0x132);
          });
          return mats >= 2 && hasMathmech ? 315 : SKIP;
        }
        return SKIP;
      }
      case C.emer: return this.grave.filter(x => typed(x, MONSTER)).length >= 3 && canSearch ? 262 : SKIP;
      case C.sp:
        if (index === 1) return enemy && this.foes.some(face) &&
          (this.board.some(x => this.threatened(x)) || this.foes.some(x => this.stoppingTarget(x))) ? 288 : SKIP;
        return (enemyField || this.foeGrave.some(x => this.graveDisruption(x) > 55)) &&
          (this.state.phase === MP2 || !this.damageLethal()) ? 358 : SKIP;
      case C.ip:
        return !this.ownTurn && this.main && noRankLock && this.inExtra(C.sp) && this.foes.some(face) &&
          this.board.some(x => x.code !== code && !reservedTerminal(x) && !this.protect(x)) &&
          (!this.board.some(reservedTerminal) || this.canLinkWithoutTerminal(printedAt(C.sp, EXTRA), [c])) ? 300 : SKIP;
      case C.abao:
        return index === 1 ? !this.m.searchLock && this.hand.some(x => this.keep(x) < 100) ? 271 : SKIP :
          this.hand.length && (enemyField || this.grave.some(x => x.code === C.cat && this.world || x.code === C.desirae)) ? 344 : SKIP;
      case C.phoenix: return enemyBackrow ? 306 : SKIP;
      case C.dharc: return c.location === GY ? canSearch ? 259 : SKIP :
        this.foeGrave.some(x => x.attribute === DARK) ? 295 : SKIP;
      case C.selene: return index === 0 ? 140 : this.space > 0 ? 272 : SKIP;
      case C.lahmu:
        return index === 1 ? this.held(C.toonDarkMagician) ? 349 : SKIP : index === 2 ?
          canSearch && this.hand.some(x => typed(x, MONSTER) && this.keep(x) < 95) ? 250 : SKIP : 248;
      case C.crozo: return this.m.battle?.attacker.controller === 1 ? 337 : SKIP;
      case C.millenniumEyes: return enemy && this.foes.concat(this.foeGrave).some(x => x.code === enemy.card) ? 425 : SKIP;
      case C.dragunityLink:
        return index === 1 || index === 2 ? counter ? 401 : SKIP :
          this.inExtra(C.dragunity) || this.grave.some(x => x.code === C.dragunity) ? 341 : SKIP;
      case C.dragunity: return this.grave.some(x => x.race === 8192) || this.onBoard(C.dragunityLink) ? 241 : SKIP;
      case C.chaosAngel: return this.foeField.some(x => this.opposingFieldTargetValue(x, 'banish') > 0) ? 435 : SKIP;
      case C.chengying: return index === 0 ?
        this.foeField.length && this.foeGrave.length ? 420 : SKIP : SKIP;
      case C.thunder: return this.state.lp[0] > 1500 && this.foeField.filter(face).length >= 2 ? 307 : SKIP;
      case C.legatia: return index === 0 && canSearch ? 360 : SKIP;
      case C.odin: return this.foeField.some(x => x.location === SZ) ? 215 : SKIP;
      case C.baphomet: return c.location === GY ? this.space > 0 ? 270 : SKIP :
        this.library.some(x => x.code === C.rabbit || x.code === C.faceless || x.code === C.engraver) ? 275 : SKIP;
      case C.gravity: return this.m.battle?.defender?.controller === 1 ? 272 : SKIP;
      case C.centaur: return 180;
      case C.linkuriboh:
        if (desc !== 0 && desc !== NATIVE_TRIGGER_CONFIRM) break;
        return this.linkuribohActivation(c);
      case C.borrelsword:
        if (index === 1) return this.borrelswordAttackBoost(c) ? 385 : SKIP;
        if (index === 0) return this.borrelswordPositionChange(c) ? 367 : SKIP;
        break;
      case C.underworldGoddess: return this.enemySummons && enemy?.location === GY ? 444 : this.foes.some(face) ? 369 : SKIP;
    }
    return this.fail(`unrecognized activation for ${name(code)} / ${desc}`);
  }

  private stoppingTarget(c: Card) {
    return live(c) && (c.location === MZ ? this.negation(c) > 0 :
      c.code === this.enemyLink?.card && c.sequence === this.enemyLink.sequence && this.remove(c, 'send') > 0);
  }

  private get deckCount() {
    const counts = this.state.counts?.[0];
    return counts?.[String(DECK)] ?? counts?.deck ?? this.library.length;
  }

  private accessOtherField(c: Card) {
    return this.backrow.some(x => slot(x) !== slot(c) && fieldSpell(x) && live(x));
  }

  private smithFusionValue(pool: readonly Card[], code?: number, sequence = true): number {
    const lights = pool.filter(lightFiend);
    const scores: number[] = [0];
    if ((!code || code === C.desirae) && this.inExtra(C.desirae) && lights.length >= 3 &&
      lights.some(x => x.code === C.engraver)) scores.push(480);
    if ((!code || code === C.lacrimaFusion) && this.inExtra(C.lacrimaFusion) && lights.length >= 2)
      scores.push(this.state.lp[1] <= 1200 ? 560 : 436);
    if (sequence && (!code || code === C.necroquip) && this.inExtra(C.necroquip) &&
      pool.filter(x => typed(x, MONSTER) && !!((x.race ?? 0) & (8 | 16))).length >= 2)
      scores.push(this.m.normalUsed && (this.held(C.cat) || this.held(C.rabbit) || this.held(C.ice)) ? 515 : 290);
    return Math.max(...scores);
  }

  private canFuse(source: number) {
    return this.smithFusionValue(source === C.sequence ? this.grave : [...this.hand, ...this.board],
      undefined, source === C.sequence) > 0;
  }

  private bookmarkProtection() {
    const world = this.world;
    if (!world) return false;
    const link = this.solvingLink ?? this.enemyLink;
    // The native replacement prompt itself establishes effect destruction.
    return !link || link.owner === 1 || this.threatened(world) || this.toons.length > 0;
  }

  private worldProtection() {
    const link = this.solvingLink ?? this.enemyLink;
    return this.toons.some(c => !this.m.protectedToons.has(c.code) && this.threatened(c, link) &&
      (this.protect(c) || c.code === C.jester || !this.toons.some(x => this.protect(x))));
  }

  private safeOwnDestruction(source: Card) {
    return [...this.board, ...this.backrow].some(x => slot(x) !== slot(source) && !this.protect(x) &&
      (!WORLDS.has(x.code) || this.grave.some(y => y.code === C.bookmark)) && this.keep(x) < 155);
  }

  private nightmarePainActive() {
    return this.foeField.some(x => x.location === SZ && x.code === NIGHTMARE_PAIN && live(x));
  }

  private painReflects(foe: Card) {
    return this.nightmarePainActive() && face(foe) && YUBEL_MONSTERS.has(foe.code);
  }

  private reflectsBattleDamage(foe: Card) {
    return live(foe) && REFLECTORS.has(foe.code) || this.painReflects(foe);
  }

  private canDirect(c: Card, foes = this.foes) {
    if (this.m.directLock || c.code === C.toonBlueEyes && this.state.lp[0] <= 500) return false;
    if (this.nightmarePainActive() && foes.some(x => face(x) && YUBEL_MONSTERS.has(x.code))) return false;
    const rivalToon = foes.some(x => face(x) && this.toon(x));
    if (c.code === C.toonBlueEyes && rivalToon) return false;
    if (c.direct || this.onBoard(C.toonUltimate) && this.toon(c)) return true;
    return DELAYED_TOONS.has(c.code) && (c.code === C.toonBlueEyes || !!this.world) && !rivalToon;
  }

  private attackTargets(c: Card, foes = this.foes) {
    let targets = foes;
    if (this.nightmarePainActive()) {
      const yubels = targets.filter(x => face(x) && YUBEL_MONSTERS.has(x.code));
      if (yubels.length) targets = yubels;
    }
    if (c.code === C.toonBlueEyes) {
      const rivalToons = targets.filter(x => face(x) && this.toon(x));
      if (rivalToons.length) return rivalToons;
      if (foes.some(x => face(x) && this.toon(x))) return [];
    }
    return targets;
  }

  private battleScore(c: Card, foe: Card) {
    if (this.reflectsBattleDamage(foe) || foe.destructible === false ||
        !canSafelyAttackTarget(c, [foe], x => x)) return SKIP;
    const power = this.defendingPower(foe);
    if (atk(c) <= power) return SKIP;
    return publicBattleAttackValue(c, foe, this.context);
  }

  private defendingPower(c: Card) {
    return c.code ? (c.position ?? 0) & 12 ? Math.max(0, c.defense ?? 0) : atk(c) : 1850;
  }

  private battleLoss(c: Card, foe: Card) {
    const reflect = this.reflectsBattleDamage(foe);
    return (reflect ? atk(c) + 3600 : Math.max(0, this.defendingPower(foe) - atk(c))) +
      (atk(c) <= this.defendingPower(foe) || reflect ? this.keep(c) * 5 : 0);
  }

  private ownBodyUnderAttack() {
    const battle = this.m.battle;
    if (battle?.attacker.controller !== 1 || battle.defender?.controller !== 0) return false;
    const attacker = this.foes.find(c => slot(c) === slot(battle.attacker));
    const defender = this.board.find(c => slot(c) === slot(battle.defender!));
    return !!attacker && !!defender && atk(attacker) >= this.defendingPower(defender);
  }

  private linkuribohTribute(c: Card) {
    if (c.controller !== 0 || c.location !== MZ || level(c) !== 1 || typed(c, XYZ | LINK) || this.protect(c)) return SKIP;
    return 260 - this.keep(c);
  }

  private linkuribohActivation(c: Card) {
    const battle = this.m.battle;
    const opposingAttackers = this.foes.filter(x => ((x.position ?? ATTACK) & ATTACK) !== 0 && atk(x) > 0);
    if (c.location === GY) {
      const preparingDefense = !this.ownTurn && this.inBattle && this.state.phase !== BATTLE_END ||
        this.ownTurn && this.state.phase === END;
      return preparingDefense && opposingAttackers.length && !this.onBoard(c.code) &&
        this.board.some(x => this.linkuribohTribute(x) > 0) ? 279 : SKIP;
    }
    if (c.location !== MZ || !live(c) || this.ownTurn || !this.inBattle) return SKIP;
    // The trigger offer establishes the attack window if the announcement is unavailable.
    if (!battle) return opposingAttackers.length ? 369 : SKIP;
    const incoming = opposingAttackers.find(x => slot(x) === slot(battle.attacker));
    if (!incoming) return SKIP;
    if (!battle.defender) return 429;
    const defender = this.board.find(x => slot(x) === slot(battle.defender!));
    return defender && (atk(incoming) > this.defendingPower(defender) ||
      atk(incoming) === this.defendingPower(defender) && ((defender.position ?? ATTACK) & ATTACK)) ? 389 : SKIP;
  }

  private borrelswordAttackBoost(c: Card) {
    const battle = this.m.battle;
    const defender = battle?.defender;
    return this.ownTurn && this.inBattle && c.location === MZ && live(c) &&
      (!battle || slot(battle.attacker) === slot(c) && defender !== undefined) &&
      this.foes.some(x => (!defender || slot(x) === slot(defender)) && face(x) && atk(x) > 0);
  }

  private borrelswordPositionTarget(c: Card, sword: Card) {
    if (c.location !== MZ || !((c.position ?? ATTACK) & ATTACK) || typed(c, LINK) || c.targetable === false ||
        !publicMonsterTargetable(c, this.context)) return SKIP;
    if (!this.ownTurn) {
      const battle = this.m.battle;
      const interruptsAttack = !battle || slot(c) === slot(battle.attacker) &&
        (!battle.defender || this.ownBodyUnderAttack());
      return c.controller === 1 && atk(c) > 0 && interruptsAttack ? 400 + atk(c) / 20 : SKIP;
    }
    if (c.controller === 0) {
      if (!this.mayAttack(c) || !this.safeBattle(c)) return 350 - this.keep(c) / 5;
      return atk(c) < atk(sword) && !this.damageLethal() ? 175 - atk(c) / 100 : SKIP;
    }
    const before = this.battleScore(sword, c);
    const after = this.battleScore(sword, { ...c, position: DEFENSE });
    if (after <= 0 || before > 0 && this.damage(atk(sword) - atk(c)) >= this.state.lp[1]) return SKIP;
    return before <= 0 ? 420 + after : 215 + atk(c) / 100;
  }

  private borrelswordPositionChange(c: Card) {
    if (c.location !== MZ || !live(c) || this.state.phase === BATTLE_END) return false;
    const doubleAttack = publicDoubleAttackWindow(this.cards, this.state.phase, this.state.turnPlayer, c.code, this.m.attacked);
    const opensAttack = this.ownTurn && this.foes.some(x => this.borrelswordPositionTarget(x, c) >= 420);
    const attackReady = (this.state.phase === MP1 || this.inBattle) && this.mayAttack(c);
    const extraAttack = doubleAttack && (!this.ownTurn || this.safeBattle(c) || opensAttack);
    return (extraAttack || opensAttack && attackReady) &&
      this.board.concat(this.foes).some(x => this.borrelswordPositionTarget(x, c) > 0);
  }

  private safeBattle(c: Card) {
    if (atk(c) <= 0 || c.code === C.toonBlueEyes && this.state.lp[0] <= 500) return false;
    return this.canDirect(c) || !this.foes.length && !this.m.directLock || this.attackTargets(c).some(x => this.battleScore(c, x) > 0);
  }

  private mayAttack(c: Card) {
    return face(c) && !!((c.position ?? ATTACK) & ATTACK) &&
      this.m.limitedSummons.get(slot(c)) !== c.code && !this.m.attacked.has(slot(c));
  }

  private damage(amount: number) {
    return this.m.damageSuppressed ? 0 : this.m.damageHalved ? Math.floor(amount / 2) : amount;
  }

  private damageLethal() {
    return this.projectedDamage() >= this.state.lp[1];
  }

  private projectedDamage(first?: Card, target?: Card) {
    if (!this.ownTurn || this.state.turn <= 1 || this.state.phase === MP2) return 0;
    const attackers = this.board.filter(c => this.mayAttack(c) && atk(c) > 0);
    // Opponent's set monsters can be attacked safely at a sufficient margin,
    // but their battle destruction and subsequent direct damage aren't known.
    const known = this.foes.every(face);
    const complete = (1 << this.foes.length) - 1;
    const blueEyes = attackers.map((c, i) => c.code === C.toonBlueEyes ? 1 << i : 0).filter(Boolean);
    const cached = new Map<number, number>();
    const maximize = (available: number, remaining: number): number => {
      const key = (available << 7) | remaining;
      const previous = cached.get(key);
      if (previous !== undefined) return previous;
      let best = 0;
      const starting = available === (1 << attackers.length) - 1;
      const foes = this.foes.filter((_, i) => remaining & (1 << i));
      for (const [i, attacker] of attackers.entries()) {
        if (!(available & (1 << i)) || starting && first && slot(first) !== slot(attacker)) continue;
        if (attacker.code === C.toonBlueEyes &&
            this.state.lp[0] <= (1 + blueEyes.filter(bit => !(available & bit)).length) * 500) continue;
        const next = available ^ (1 << i);
        if (!(starting && target) && (this.canDirect(attacker, foes) || !remaining && !this.m.directLock))
          best = Math.max(best, this.damage(atk(attacker)) + maximize(next, remaining));
        if (!known) continue;
        for (const [j, foe] of this.foes.entries()) {
          if (!(remaining & (1 << j)) || starting && target && slot(foe) !== slot(target) ||
              !this.attackTargets(attacker, foes).includes(foe) ||
              this.battleScore(attacker, foe) <= 0) continue;
          const inflicted = (foe.position ?? 0) & 12 ? 0 : this.damage(atk(attacker) - atk(foe));
          best = Math.max(best, inflicted + maximize(next, remaining ^ (1 << j)));
        }
      }
      cached.set(key, best);
      return best;
    };
    return maximize((1 << attackers.length) - 1, complete);
  }

  private commandValue(choice: Choice) {
    const c = choice.card ? this.detail(choice.card) : undefined;
    switch (choice.label) {
      case L.pass: case L.end: return 0;
      case L.main2: return 1;
      case L.shuffle: return SKIP;
      case L.activate: case L.chain:
        if (!c) return this.fail('activation has no native card');
        if ((this.p.opcode === 11 || this.p.opcode === 16) && this.unfamiliarControlledCard(c)) {
          if (this.p.forced || c.forced) return this.fail(`unsupported forced activation for ${name(c.code)}`);
          return SKIP;
        }
        return this.activation(c, choice.descriptionId ?? c.description ?? 0);
      case L.normal: return this.normal(c ?? this.fail('normal summon has no native card'));
      case L.special: return c ? this.preferUntaxed(this.special(c), [c.location]) : this.fail('special summon has no native card');
      case L.setSpell: {
        if (!c) return this.fail('set action has no native card');
        if (c.code === C.imperm && this.board.length + this.backrow.length === 0) return SKIP;
        if (TOON_TRAPS.has(c.code)) return this.world && this.toons.length ? 205 : 145;
        if (c.code === C.impulse) return this.smithRoute || this.ryzealRoute ? 213 : 139;
        if (c.code === C.imperm || c.code === C.mindEye) return 147;
        if (c.code === C.pageFlip && this.world && this.pageCandidates() >= 3) return 141;
        return SKIP;
      }
      case L.setMonster:
        if (!c) return this.fail('set action has no native card');
        return c.code === C.faceless && !this.board.length && !this.access(C.mindEye) ? 58 : SKIP;
      case L.battle:
        if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return SKIP;
        return this.damageLethal() ? 900 : this.board.some(c => this.mayAttack(c) && this.safeBattle(c)) ? 173 : SKIP;
      case L.repos:
        if (!c) return this.fail('position change has no native card');
        return this.state.turn > 1 && this.state.phase === MP1 && !((c.position ?? ATTACK) & ATTACK) &&
          this.m.limitedSummons.get(slot(c)) !== c.code && this.safeBattle(c) ? 207 : SKIP;
      case L.attack:
        if (!c) return this.fail('attack has no native card');
        if (!this.safeBattle(c)) return SKIP;
        if ((this.canDirect(c) || !this.foes.length) && this.damage(atk(c)) >= this.state.lp[1]) return 1300;
        if (this.projectedDamage(c) >= this.state.lp[1]) return 1200;
        if (this.canDirect(c) || !this.foes.length) return 233 + atk(c) / 50;
        return 175 + Math.max(...this.attackTargets(c).map(foe => this.battleScore(c, foe)));
      default: return this.fail(`unsupported native command ${choice.label}`);
    }
  }

  private command() {
    const forced = this.choices.filter(o => o.card?.forced);
    if (this.p.forced && !forced.length && this.choices.some(o => o.label === L.pass))
      return this.fail('forced chain offers a pass');
    const order = rank(forced.length ? forced : this.choices, o => this.commandValue(o));
    let choice: Choice | undefined = order[0]?.item;
    let reason: string | undefined;
    if (order[0]?.score < 0 && !forced.length && !this.p.forced) {
      choice = undefined;
      if (this.p.opcode === 11 && this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 &&
          !this.choices.some(o => o.label === L.end)) {
        choice = this.choices.find(o => o.label === L.battle);
        if (choice) reason = 'Enter the required battle phase and retain safe attacks';
      }
      if (!choice && this.p.opcode === 10 && this.ownTurn && this.inBattle) {
        choice = publicRequiredAttack(this.choices, o => {
          const c = this.detail(o.card!);
          return -Math.min(...this.attackTargets(c).map(foe => this.battleLoss(c, foe)));
        });
        if (choice) reason = 'Use the required attack with the lowest expected loss';
      }
    }
    if (!choice) return this.fail('no strategic command or legal pass');
    const c = choice.card ? this.detail(choice.card) : undefined;
    if (c && (choice.label === L.activate || choice.label === L.chain)) {
      this.m.intent = { kind: 'activate', card: c, desc: choice.descriptionId ?? c.description ?? 0 };
      this.m.lastRecruit = undefined;
    } else if (c && (choice.label === L.normal || choice.label === L.special || choice.label === L.setMonster)) {
      this.m.intent = { kind: 'summon', card: c, desc: 0 };
      this.m.attacker = undefined;
    } else if (c && choice.label === L.attack) {
      this.m.intent = { kind: 'attack', card: c, desc: 0 };
      this.m.attacker = c;
    } else if (choice.label !== L.pass) {
      this.m.intent = undefined;
      this.m.attacker = undefined;
    }
    reason ??= choice.label === L.battle && this.damageLethal() ? 'Enter battle for projected lethal Toon and combat damage' :
      c ? `${choice.label} ${name(c.code)}` : choice.label === L.pass ? 'Pass and preserve interaction for the next legal window' : choice.label;
    return this.emit({ value: choice.value }, reason, c?.code);
  }

  private source(): Source {
    const current = this.solvingLink;
    const pending = this.m.intent;
    const desc = this.p.description ?? this.p.card?.description ?? 0;
    const code = resolvePromptCardCode(this.p) || (desc >= 0x10000 ? desc >>> 4 : 0);
    if (code) {
      const match = [current, this.chains.at(-1)].find(x => x?.card === code);
      return { code, desc: desc || match?.description || (pending?.card.code === code ? pending.desc : 0), hostile: this.p.card ? this.p.card.controller === 1 : match?.owner === 1 };
    }
    if (this.m.replacement) return this.m.replacement;
    if (current) return { code: current.card, desc: current.description ?? 0, hostile: current.owner === 1 };
    if (pending && pending.kind !== 'attack') return { code: pending.card.code, desc: pending.desc };
    const latest = this.chains.at(-1);
    if (latest) return { code: latest.card, desc: latest.description ?? 0, hostile: latest.owner === 1 };
    return { code: this.m.hintCode, desc };
  }

  private declarationCandidates() {
    const active = new Set(this.chains.map(x => x.card));
    const pool = new Map<number, { card: Card; score: number }>();
    const offer = (card: Card, score: number) => {
      if (!card.code || active.has(card.code) || card.code === this.m.declared) return;
      if (score > (pool.get(card.code)?.score ?? 0)) pool.set(card.code, { card, score });
    };
    for (const c of this.cards) {
      if (c.controller !== 1 || !c.code) continue;
      if (c.location === HAND) offer(c, 150 + (this.ownTurn && HANDTRAPS.has(c.code) ? 65 : 0));
      if (c.location === MZ && live(c)) offer(c, this.negation(c, false) + (this.ownTurn ? 29 : 57));
      if (c.location === GY && !this.ownTurn) offer(c, this.graveDisruption(c) + 32);
    }
    if (this.ownTurn && !this.m.normalUsed && this.hand.some(x => WORLD_MONSTERS.has(x.code))) offer(printedAt(C.ash, DECK), 105);
    return [...pool.values()];
  }

  private declare() {
    const { code } = this.source();
    if (code !== C.mindEye) return this.fail(`unsupported declaration for ${name(code)}`);
    const filters = this.p.filters ?? [];
    if (!Array.isArray(filters) || filters.some(x => !integer(x))) return this.fail('malformed Toon declaration filter');
    const excluded = new Set<number>();
    if (filters.length && !(filters.length === 1 && filters[0] === 1)) {
      // Mind Eye emits a disjunction of physical codes followed by NOT.
      const positive: number[] = [];
      let count = 0;
      for (const op of filters.slice(0, -1)) {
        if (op === 0x40000100 && positive.length === count + 1) count++;
        else if (op === 0x40000005 && count >= 2 && positive.length === count) {
          positive.pop();
          count--;
        } else if (op > 0 && op < 0x40000000 && positive.length === count) {
          positive.push(op);
          excluded.add(artworkCode(op));
        } else return this.fail('unknown Mind Eye declaration filter');
      }
      if (filters.at(-1) !== 0x40000007 || count !== 1) return this.fail('incomplete Mind Eye declaration filter');
    }
    const ranked = rank(this.declarationCandidates().filter(x => !excluded.has(x.card.code)), x => x.score);
    const catalog = this.p.announceCards;
    const known = ranked.find(x => !catalog?.length || catalog.some(c => c.code === x.item.card.code))?.item.card.code;
    const defaultName = [C.ash, C.fuwalos, C.veiler, C.ogre].find(x =>
      !excluded.has(x) && !this.chains.some(e => e.card === x) && (!catalog?.length || catalog.some(c => c.code === x)));
    const declared = known ?? defaultName;
    if (!declared) return this.fail('no eligible future effect to declare');
    this.m.declared = declared;
    return this.emit({ value: declared }, `Declare ${name(declared)} for Mind Eye before its next activation`, declared);
  }

  private yesNo() {
    const p = this.p, source = this.source(), { code, desc } = source;
    const index = effect(code, desc);
    const c = p.card ? this.detail(p.card) : this.board.find(x => x.code === code) ??
      [...this.backrow, ...this.hand, ...this.grave].find(x => x.code === code) ?? printedAt(code, MZ);
    let yes: boolean;
    if (p.opcode === 13 && p.description === C.zeus * 16) {
      yes = this.state.phase === MP2 && this.board.some(zeusBase);
    } else if (p.opcode === 30 || p.description === 30 || p.description === 31) {
      const attacker = this.m.attacker;
      if (!attacker) return this.fail('attack confirmation has no known attacker');
      yes = p.description === 31 ? this.canDirect(attacker) || !this.foes.length && !this.m.directLock : this.safeBattle(attacker);
    } else if (p.opcode === 12 && !source.hostile && !p.forced && !c.forced && this.unfamiliarControlledCard(c)) {
      yes = false;
    } else if (source.hostile || !NAMES.has(code)) {
      return this.fail(`unsupported yes/no ${desc} for ${name(code)}`);
    } else if (p.opcode === 12 && code === C.borrelsword && (desc === NATIVE_TRIGGER_CONFIRM || index === 1)) {
      yes = this.borrelswordAttackBoost(c);
    } else if (code === C.perfectWorld && index === 3) yes = this.worldProtection();
    else if (code === C.toonUltimate && index === 2) yes = this.activation(c, desc) > 0;
    else if (code === C.bookmark && (p.description === 96 || c.location === GY)) yes = this.bookmarkProtection();
    else if (code === C.kingdom && p.description === 96) {
      const battle = this.m.battle?.defender;
      yes = this.deckCount > 1 && this.toons.some(x => this.threatened(x) || battle && slot(x) === slot(battle) || this.protect(x));
    } else if (code === C.faceless && index === 3) yes = this.space > 0 && !!this.m.lastRecruit;
    else if (code === C.jester && index === 2) yes = this.library.some(x => TOON_TRAPS.has(x.code) && !this.access(x.code));
    else if (code === C.harpie && index === 1) yes = this.foeField.some(x => x.location === SZ && this.remove(x, 'destroy', true) > 0);
    else if (code === C.cross && index === 3) {
      const link = this.solvingLink ?? this.enemyLink;
      yes = link?.owner === 1 && link.location === MZ && !link.disabled &&
        assessPublicEffect(link, this.context).priority >= 60 && this.board.some(x => RYZEAL_XYZ.has(x.code) && materials(x));
    } else if (code === C.necroquip && index === 0) yes = this.state.lp[0] > 1000 && this.protect(c) || this.state.lp[0] > 2400;
    else if (code === C.caesar && index === 1) yes = this.ownTurn && this.state.turn > 1;
    else if (code === C.crozo && index === 1) yes = this.m.battle?.attacker.controller === 1;
    else if (code === C.detonator && desc === 96) {
      const defender = this.m.battle?.defender;
      const victim = this.board.find(x => RYZEAL_XYZ.has(x.code) &&
        (defender && slot(defender) === slot(x) || this.threatened(x))) ?? c;
      const host = this.board.find(x => x.code === C.detonator && live(x)) ?? c;
      yes = materials(host) > 0 && RYZEAL_XYZ.has(victim.code) &&
        (materials(host) > 1 || this.keep(victim) >= 120 ||
          victim.code === C.duo && materials(victim) > 0 && !this.used(C.duo, 1, MZ));
    }
    else if (p.opcode === 13 && code === C.legatia && index === 2) {
      const faceFoes = this.foes.filter(face);
      if (!faceFoes.length) yes = false;
      else {
        const maxAtk = Math.max(...faceFoes.map(atk));
        const highest = faceFoes.filter(x => atk(x) === maxAtk);
        yes = highest.some(x => x.destructible !== false && this.remove(x, 'destroy', false) > 0);
      }
    } else if (code === C.chengying && desc === 96) yes = this.grave.some(x => this.keep(x) < 140);
    else if (code === C.sequence && this.m.extraTarget && p.opcode === 13) yes = false;
    else yes = this.activation(c, desc) > 0;

    const value = Number(yes);
    if (this.choices.length && !this.choices.some(x => x.value === value)) return this.fail('native yes/no response unavailable');
    if (yes && p.opcode === 12) {
      if (desc === 96 || code === C.perfectWorld && index === 3 || code === C.cross && index === 3)
        this.m.replacement = source;
      else this.m.intent = { kind: 'activate', card: c, desc };
    }
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${name(code)} effect ${index >= 0 ? index : desc}`, code || undefined);
  }

  private option() {
    const { code } = this.source();
    const selected = this.m.lastRecruit;
    const description = (choice: Choice) => choice.descriptionId ?? (/^\d+$/.test(choice.label) ? Number(choice.label) : -1);
    const normalSummon = this.m.intent?.kind === 'summon' && this.m.intent.card.location === HAND;
    const standard = this.choices.find(choice => description(choice) === 1);
    const noTribute = this.choices.find(choice => description(choice) === C.lahmu * 16);
    const additional = this.choices.find(choice => description(choice) === C.rabbit * 16 + 1);
    const procedure = noTribute ?? additional ?? standard;
    if (procedure && (normalSummon || this.m.extraNormal || standard && (noTribute || additional)) &&
        this.choices.every(choice => [1, C.rabbit * 16 + 1, C.lahmu * 16].includes(description(choice)))) {
      if (procedure === noTribute) return this.emit({ value: procedure.value }, 'Use Lahmu to Normal Summon without Tribute', C.lahmu);
      if (procedure === additional) {
        this.m.extraNormal = true;
        return this.emit({ value: procedure.value }, 'Use Rabbit’s additional Normal Summon', C.rabbit);
      }
      return this.emit({ value: procedure.value }, 'Use the standard Normal Summon', code || undefined);
    }
    const order = rank(this.choices, choice => {
      const desc = description(choice);
      const index = effect(code, desc);
      switch (code) {
        case C.rabbit: return index === 3 ? !this.world || this.m.searchLock || this.m.worldSearchCount < 3 ? 360 : 190 :
          desc === 1190 ? 240 : SKIP;
        case C.faceless: return index === 2 && !this.m.searchLock ? 400 : index === 1 ? 250 : SKIP;
        case C.jester: return desc === 1153 ? this.ownTurn && this.backrowSpace > 0 ? 390 : 230 :
          desc === 1190 ? 280 : SKIP;
        case C.lacrimaFusion: return desc === 1152 ? this.space > 0 ? 380 : 140 : desc === 1190 ? 230 : SKIP;
        case C.prosperity: {
          const disposable = this.extra.filter(c => this.extraPaymentValue(c, code) >= 80).length;
          return index === 0 ? 300 : index === 1 ? !this.worldAccess && disposable >= 6 ? 390 : 180 : SKIP;
        }
        case C.emer: return index === 1 ? 300 : index === 2 ? 200 : SKIP;
        case C.abao: return index === 2 ? this.foeField.some(c => this.remove(c) > 65) ? 375 : 220 :
          index === 3 ? this.grave.some(c => c.code === C.cat || c.code === C.desirae) ? 380 : 245 : SKIP;
        case C.thunder:
          return index === 1 || index === 2 ? this.foeField.filter(c => face(c) && c.location === (index === 1 ? MZ : SZ))
            .reduce((sum, c) => sum + Math.max(0, this.remove(c)), 0) : SKIP;
        case C.alembert: {
          const hasST = this.library.some(x => typed(x, SPELL_TRAP));
          const hasLv4 = this.library.some(x => typed(x, MONSTER) && level(x) === 4);
          if (index === 2) return hasST ? (!this.worldAccess ? 400 : 350) : SKIP;
          if (index === 1) return hasLv4 ? 320 : SKIP;
          if (index === 0) return 180;
          return SKIP;
        }
        default: return SKIP;
      }
    });
    const best = order[0];
    if (!best || best.score === SKIP) return this.fail(`unsupported option for ${name(code)}`);
    return this.emit({ value: best.item.value }, `Choose ${best.item.descriptionId ?? best.item.label} for ${name(code)}${selected ? ` with ${name(selected.code)}` : ''}`, code);
  }

  private extraPaymentValue(c: Card, source: number) {
    if (source === C.ext) {
      if (c.code === C.aggregator) return this.foeField.some(x => this.stoppingTarget(x)) ? 490 : 360;
      if (c.code === C.valon) return this.foeField.some(x => !face(x)) ? 420 : 290;
      if (c.code === C.twins) return this.grave.filter(x => typed(x, XYZ) && (x.rank ?? level(x)) <= 4).length >= 2 ? 460 : 179;
    }
    if (c.code === C.toonUltimate) return this.extra.filter(x => x.code === c.code).length > 1 ? 100 : 8;
    if (c.code === C.odin) return 145;
    if (c.code === C.legatia || c.code === C.thunder) return 108;
    if (this.held(C.bifrost) && this.bifrostReady && source !== C.bifrost &&
        bifrostCost(c) && this.extra.filter(bifrostCost).length <= 3) return 12;
    if (c.code === C.chaosAngel) return source === C.bifrost && this.foeField.length ? 45 : 61;
    if (BOSSES.has(c.code) || [C.duo, C.darkRebellion, C.requiem, C.sequence,
      C.sanctus, C.lacrimaFusion, C.necroquip, C.dragunity].includes(c.code as never)) return 21;
    if (c.code === C.chengying) return 61;
    return PASSIVE_EXTRA.has(c.code) ? 121 : 82;
  }

  private materialValue(c: Card, destination: number, picked: readonly Card[]) {
    if (destination === C.zeus) return zeusMaterial(c);
    if (c.controller === 1) return this.remove(c, 'send') + 310;
    const benefit = 240 - this.keep(c) - (this.m.limitedSummons.get(slot(c)) !== c.code && this.ownTurn &&
      this.state.turn > 1 && this.state.phase === MP1 ? atk(c) / 80 : 0);
    if (destination === C.toonUltimate) {
      if (!picked.some(x => x.code === C.toonBlueEyes) && c.code === C.toonBlueEyes) return 700 + benefit;
      return benefit + (c.location === GY ? 130 : c.location === HAND ? 36 : 0);
    }
    if (destination === C.desirae && c.code === C.engraver && !picked.some(x => x.code === C.engraver)) return 710 + benefit;
    if (destination === C.necroquip && c.location === GY)
      return benefit + Number(c.code === C.requiem) * 75 -
        Number(c.code === C.engraver && !this.used(C.engraver, 2, GY)) * 135;
    if (destination === C.sequence && lightFiend(c)) return benefit + (c.code === C.lacrima || c.code === C.lurrie ? 95 : 45);
    if (destination === C.ip && typed(c, LINK)) return SKIP;
    if (destination === C.sp && typed(c, EXTRA_TYPE) && !picked.some(x => typed(x, EXTRA_TYPE)))
      return benefit + (this.foeField.length && !this.damageLethal() ? 77 : 0);
    if (destination === C.detonator && RYZEALS.has(c.code)) return benefit + 120;
    if (destination === C.duo) return benefit + (RYZEALS.has(c.code) ? 0 : 80);
    if (destination === C.necroquip && c.code === C.requiem && c.location === SZ) return benefit + 190;
    return benefit;
  }

  private ownCost(c: Card, source: number, hint: number) {
    if (c.location === EXTRA) return this.extraPaymentValue(c, source);
    if (source === C.tract && hint === H.discard && c.code === C.lurrie) return 600;
    if (source === C.tract && hint === H.discard && c.code === C.engraver && this.grave.some(lightFiend) &&
        !this.used(C.engraver, 2, GY)) return 420;
    if (source === C.engraver && c.location === GY) return SMITH_LINKS.has(c.code) ?
      this.onBoard(C.desirae) ? 105 : 347 : 290 - this.keep(c);
    if (source === C.engraver && c.location === SZ && SMITH_LINKS.has(c.code)) return 350;
    if (source === C.cat && c.code === C.cat) return this.world && !this.threatened(c) ? 85 : 130;
    if (source === C.darkRebellion && c.code === C.darkRebellion && this.inExtra(C.karmel)) return SKIP;
    if (source === C.darkRebellion && WORLDS.has(c.code)) {
      return this.grave.some(x => x.code === C.bookmark) ? 109 : SKIP;
    }
    const guard = guardBossCostScore(c, source, x => this.protect(x));
    if (guard !== undefined) return guard;
    return 320 - this.keep(c);
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]) {
    const { code, desc } = source;
    const index = effect(code, desc);
    const destination = this.m.extraTarget || code;
    if (!source.hostile && code === C.linkuriboh && (hint === 0 || hint === H.release || hint === H.tribute))
      return this.linkuribohTribute(c);
    if (!source.hostile && code === C.borrelsword && (hint === H.positionChange || !hint && index === 0)) {
      const sword = this.m.intent?.card.code === code ? this.m.intent.card : this.board.find(x => x.code === code);
      return sword ? this.borrelswordPositionTarget(c, sword) : SKIP;
    }
    if (code === C.bifrost && c.location === EXTRA) {
      if (!bifrostCost(c)) return SKIP;
      const needsLight = !selected.some(lightSynchro);
      return this.extraPaymentValue(c, code) + (needsLight && lightSynchro(c) ? 300 : 0);
    }
    if (material) return this.materialValue(c, destination, selected);
    if (code === C.perfectWorld && c.controller === 0 && c.location === MZ && (index === 3 || hint === H.banish)) {
      if (this.m.protectedToons.has(c.code)) return SKIP;
      return (this.threatened(c) ? 400 : 0) + this.keep(c);
    }
    if (code === C.toonUltimate && hint === H.banish && c.controller === 0) {
      return this.m.battle?.defender && slot(c) === slot(this.m.battle.defender) ? 660 : SKIP;
    }
    if (code === C.jester && c.controller === 0 && c.location === DECK && TOON_TRAPS.has(c.code)) {
      return this.searchValue(c, code);
    }
    if (code === C.faceless && c.controller === 0 && c.code === C.mindEye) return 455;
    if (code === C.faceless && c.controller === 0 && c.location === GY && hint !== H.discard)
      return this.recruitValue(c, code);
    if (code === C.pageFlip && c.location === DECK) {
      return selected.some(x => x.code === c.code) ? SKIP : this.recruitValue(c, code);
    }
    if (c.controller === 1) {
      if (code === C.sanctus || code === C.lacrimaFusion) return SKIP;
      if (c.location === GY) {
        const value = this.graveDisruption(c);
        if (code === C.jester && value >= 60) return value + 160;
        return value + (code === C.millenniumEyes && c.code === this.enemyLink?.card ? 400 : 0);
      }
      if (field(c)) {
        const mode = hint === H.banish || code === C.sp ? 'banish' : hint === H.bounce || code === C.suitcase ? 'return' :
          hint === H.release || hint === H.send || code === C.comicHand ? 'send' : 'destroy';
        if (code === C.comicHand) return 450 + this.remove(c, 'send', true) + atk(c) / 20;
        if (code === C.cat && hint === H.release) return 450 + this.remove(c, 'send');
        if (code === C.imperm || code === C.veiler || code === C.desirae || code === C.evolzar || code === C.aggregator || hint === H.disable)
          return this.negation(c, code !== C.desirae) + (c.location === SZ && this.stoppingTarget(c) ? 240 :
            c.location === SZ && code === C.desirae && live(c) ? Math.max(1, this.remove(c, 'send')) : 0);
        if (code === C.millenniumEyes && c.code === this.enemyLink?.card) return 530 + atk(c) / 100;
        return 190 + this.remove(c, mode, code !== C.abao) + (source.hostile ? atk(c) / 100 : 0);
      }
      return 100;
    }
    if (c.location === EXTRA) {
      if (hint === H.banish || hint === H.send && code === C.ext) return this.extraPaymentValue(c, code);
      if (code === C.aggregator && hint === H.send) return c.code === C.twins ? 380 : c.code === C.lacrimaFusion ? 325 : 160;
      if (code === C.ip && this.board.some(reservedTerminal)) {
        const ip = this.board.find(x => x.code === code && live(x));
        if (!ip || !this.canLinkWithoutTerminal(c, [ip])) return SKIP;
      }
      if (FUSION_SOURCES.has(code)) {
        return this.smithFusionValue(code === C.sequence ? this.grave : [...this.hand, ...this.board],
          c.code, code === C.sequence);
      }
      if (code === C.instantFusion) return c.code === C.millenniumEyes ? 490 : 0;
      if (code === C.dragunityLink) return c.code === C.dragunity ? 470 : 0;
      if (code === C.zeus && hint === H.xyz) return this.extraPaymentValue(c, code);
      return this.recruitValue(c, code);
    }
    if (hint === H.detach || hint === H.detachFrom || (c.location & SHARED_LOC.OVERLAY)) {
      if (hint === H.detachFrom || c.location === MZ && typed(c, XYZ)) {
        return c.code === C.duo && source.code !== C.duo && !this.used(C.duo, 1, MZ) && materials(c) <= 2 ? 20 :
          c.code === C.detonator ? 130 + materials(c) : 180 + materials(c);
      }
      return (c.code === C.lurrie ? 120 : 0) + 240 - this.keep(c);
    }
    if (code === C.lacrima && hint === H.send && c.location === DECK) {
      if (c.code === C.engraver) return this.used(C.engraver, 2, GY) ? 170 : 435;
      if (c.code === C.tract) return this.canFuse(C.tract) ? 380 : 230;
    }
    if (hint === H.discard || hint === H.release || hint === H.tribute || hint === H.send ||
        hint === H.destroy || hint === H.banish && c.location === GY ||
        hint === H.recycle && code !== C.jester) return this.ownCost(c, code, hint);
    if (hint === H.equip) return code === C.requiem || code === C.sequence ?
      c.code === C.desirae ? 600 : c.code === C.engraver && this.inExtra(C.necroquip) ? 390 : 230 + this.keep(c) : 190 + this.keep(c);
    if (hint === H.summon || hint === H.normal || code === C.cat && (c.location === DECK || c.location === HAND) ||
        [C.requiem, C.sanctus, C.lacrimaFusion, C.twins].includes(code as never) && c.location !== MZ)
      return this.recruitValue(c, code) - 110 * this.taxCost(c.location);
    if (code === C.jester && c.location === GY) {
      if (c.code === C.engraver || c.code === C.bookmark || SMITH_LINKS.has(c.code)) return SKIP;
      return this.inDeck(c.code) ? 125 - this.keep(c) / 4 : 135 - this.keep(c) / 4;
    }
    if (code === C.utopia) return 190 + this.keep(c) + (this.threatened(c) ? 280 : 0);
    if (code === C.sp && c.location === MZ) {
      if (index === 0) return SKIP;
      const guard = guardBossCostScore(c, code, x => this.protect(x)) ?? 170;
      return guard + (this.threatened(c) ? 230 : 0);
    }
    if (c.location === DECK || hint === H.add || hint === H.set || hint === H.place) {
      if (code === C.rabbit && c.code === C.perfectWorld) return 660;
      if (code === C.duo && selected.some(x => x.code === c.code)) return SKIP;
      return this.searchValue(c, code);
    }
    if (c.location === GY || c.location === BANISHED) return this.recruitValue(c, code);
    return source.hostile ? 320 - this.keep(c) : this.keep(c);
  }

  private selection() {
    const p = this.p;
    if (!p.cards) return this.fail('selection has no native candidates');
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const source = this.source(), hint = integer(p.hint) && p.hint ? p.hint : this.m.hint;
    const min = p.min ?? 1, max = p.max ?? min;
    if (!integer(min, 0, 63) || !integer(max, p.opcode === 20 ? 1 : min, 255) || max > 0 && selected.length > max)
      return this.fail('invalid native selection bounds');
    if (p.opcode === 15 && this.m.attacker && !resolvePromptCardCode(p) && (hint === H.attack || !hint && !source.code) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.inBattle, this.chains.length, min, max, pool)) {
      const attacker = this.board.find(c => slot(c) === slot(this.m.attacker!) && c.code === this.m.attacker!.code);
      if (!attacker) return this.fail('battle target has no live attacker');
      const best = rank(pool, c => {
        const score = this.battleScore(attacker, c);
        return score > 0 && this.projectedDamage(attacker, c) >= this.state.lp[1] ? score + 1000 : score;
      })[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${attacker.code}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel unsafe attack', attacker.code);
      const least = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${name(least.item.code)} to minimize loss`, least.item.code);
    }
    if (hint === H.attack && !source.code && !this.m.attacker) return this.fail('attack target without an attack command');
    if (!source.hostile && source.code === C.sp && effect(source.code, source.desc) !== 1 &&
        p.opcode === 15 && p.cancelable &&
        (expandFieldFirstSelection(p, hint) || pool.length > 0 && pool.every(x => x.controller === 0)) &&
        !pool.some(x => x.controller === 1 && this.remove(x, 'banish', true) > 0)) {
      return this.emit({ cancel: true }, 'Expand S:P Little Knight field-first selection to Graveyard', C.sp);
    }
    const extraResults = pool.length > 0 && pool.every(x => x.location === EXTRA);
    const inherent = this.m.intent?.kind === 'summon' && !RYZEALS.has(source.code);
    const destination = printedAt(this.m.extraTarget || source.code, EXTRA);
    const linkMaterial = !source.hostile && !extraResults && (hint === H.link ||
      p.opcode === 26 && !hint && (source.code === C.ip || typed(destination, LINK)) && pool.every(x => x.location === MZ));
    const material = linkMaterial || p.opcode === 20 || !extraResults && (
      hint === 0 || MATERIAL_HINTS.has(hint) || hint === H.release && inherent
    ) && (
      MATERIAL_HINTS.has(hint) && !NON_MATERIAL.has(source.code) ||
      isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES) &&
        (inherent || FUSION_SOURCES.has(source.code) || source.code === C.ip ||
          !source.code && pool.every(x => x.controller === 0 && x.location === MZ))
    );
    const recognizedHint = integer(hint, 500, 575);
    if (!material && !recognizedHint && (!source.code || !NAMES.has(source.code) && !source.hostile))
      return this.fail(`selection has no recognized source or hint ${hint}`);
    const opposingEffect = this.opposingFieldEffect(source, hint);
    const catTribute = !source.hostile && source.code === C.cat &&
      (hint === H.release || !hint && pool.every(x => x.location === MZ));
    const protectedLink = linkMaterial && typed(destination, LINK) && p.opcode === 26 && this.board.some(reservedTerminal);
    const protectedSelection = !!opposingEffect || linkMaterial || catTribute ||
      !source.hostile && source.code === C.ip && extraResults && this.board.some(reservedTerminal);
    if ((linkMaterial || catTribute) && selected.some(reservedTerminal))
      return this.fail(`protected terminal already selected for ${name(source.code)}`);
    const order = rank(pool, c => {
      if (opposingEffect) return this.opposingFieldTargetValue(c, opposingEffect);
      if (catTribute) return this.catTributeValue(c);
      if (linkMaterial && reservedTerminal(c)) return SKIP;
      if (protectedLink && !this.canLinkWithoutTerminal(destination, [...selected, c], pool)) return SKIP;
      return this.selectionScore(c, source, hint, material, selected);
    }).filter(x => (!protectedSelection || x.score > SKIP) &&
      !selected.some(c => c.code === x.item.code && slot(c) === slot(x.item)));
    const description = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} with hint ${hint}`;
    const group = (picks: typeof order) => {
      const first = picks[0]?.item;
      if (first && extraResults && (FUSION_SOURCES.has(source.code) || source.code === C.ip)) this.m.extraTarget = first.code;
      if (first?.controller === 0 && !source.hostile && source.code === C.lahmu && hint === H.normal)
        this.m.extraNormal = true;
      if (first && source.code === C.faceless && first.location === GY) this.m.lastRecruit = first;
      if (first && source.code === C.perfectWorld && first.location === MZ && hint === H.banish) this.m.protectedToons.add(first.code);
      return this.emit({ indices: picks.map(x => x.index) }, `${description} · ${picks.map(x => name(x.item.code)).join(', ') || 'zero cards'}`,
        first?.code ?? (source.code || undefined));
    };
    if (p.opcode === 26) {
      // The core includes all selected cards after selectable cards in its
      // index space. Only toggle a new card while building the chosen group.
      const paired = source.code === C.darkRebellion && hint === H.destroy;
      const own = selected.filter(c => c.controller === 0).length;
      const opposing = selected.length - own;
      const complete = selected.length >= min && (!paired || own > 0 && own === opposing) &&
        (source.code !== C.bifrost || selected.length === 3 && selected.some(lightSynchro));
      if (p.finishable && complete) return this.emit({ cancel: true }, `Finish ${description} with ${selected.length} selected`, source.code);
      const picks = paired ? order.filter(x => x.item.controller === (opposing <= own ? 1 : 0)) : order;
      const next = picks.find(x => x.score > SKIP);
      if (next && (max === 0 || selected.length < max)) return group([next]);
      if (p.cancelable && selected.length === 0 && protectedSelection)
        return this.emit({ cancel: true }, `Decline ${description} without a safe candidate`, source.code);
      if (p.cancelable && selected.length === 0 && paired && !this.foeField.length)
        return this.emit({ cancel: true }, 'Decline equal destruction on an empty opposing field', source.code);
      return this.fail(`no legal continuation for ${description}`);
    }
    if (p.opcode === 20) {
      const groups = new Map<number, typeof order>([[0, []]]);
      for (const x of order) {
        const weight = x.item.tribute ?? 1;
        if (!integer(weight, 1, 255)) return this.fail('invalid tribute weight');
        for (const [total, picks] of [...groups]) {
          if (picks.length >= max) continue;
          const key = Math.min(min, total + weight), added = [...picks, x], old = groups.get(key);
          if (!old || added.length < old.length || added.length === old.length &&
              added.reduce((sum, item) => sum + item.score, 0) > old.reduce((sum, item) => sum + item.score, 0)) groups.set(key, added);
        }
      }
      const picks = groups.get(min);
      if (!picks) return this.fail('no legal weighted tribute group');
      return group(picks);
    }
    if (protectedSelection && order.length < min && p.cancelable)
      return this.emit({ cancel: true }, `Decline ${description} without enough safe candidates`, source.code);
    let picks = order.slice(0, min);
    if (source.code === C.pageFlip || source.code === C.duo && hint === H.add)
      picks = order.filter((x, i) => order.findIndex(y => y.item.code === x.item.code) === i).slice(0, min);
    if (source.code === C.sp && min === 2) {
      const own = order.find(x => x.item.controller === 0), foe = order.find(x => x.item.controller === 1);
      if (own && foe) picks = [own, foe];
    }
    if (source.code === C.desirae && hint === H.disable)
      picks = order.filter(x => x.item.controller === 1).slice(0, min);
    if (source.code === C.desirae && hint === H.disable && max > min)
      picks.push(...order.filter(x => x.item.controller === 1 && x.score > 0 && !picks.includes(x)).slice(0, max - picks.length));
    if (picks.length < min || source.code === C.bifrost && extraResults && !picks.some(x => lightSynchro(x.item)))
      return this.fail(`insufficient legal candidates for ${description}`);
    return group(picks);
  }

  private places() {
    const pool = this.p.places, count = Math.max(1, this.p.count ?? 1);
    if (!Array.isArray(pool) || !integer(count, 1, pool.length) || pool.some(x => !validPlace(x) ||
        (x.location !== MZ && x.location !== SZ) || x.sequence > (x.location === MZ ? 6 : 7)) ||
        new Set(pool.map(slot)).size !== pool.length) return this.fail('invalid native place selection');
    const order = rank(pool, x => {
      const center = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 30 + center;
      const impermCol = x.controller === 0 && x.location === SZ && x.sequence < 5 && this.m.impermColumns.has(x.sequence);
      const columnTrap = this.foeField.some(c => c.location === SZ && c.sequence === 4 - x.sequence && !face(c));
      const extraMonster = this.m.intent?.card.location === EXTRA && typed(this.m.intent.card, LINK);
      if (x.location === MZ) return Number(x.controller === 0) * 100 + Number(extraMonster === (x.sequence >= 5)) * 30 + center;
      return Number(x.controller === 0) * 100 + (impermCol ? -120 : columnTrap ? -20 : 10) + center;
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} useful zones`);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.detail(this.p.card) : printedAt(code, MZ);
    if (!this.choices.length || this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) return this.fail('invalid native position');
    const canAttack = this.ownTurn && this.state.turn > 1 && this.state.phase !== MP2 && !DELAYED_TOONS.has(code);
    const preferred = publicBattlePosition(c, this.cards, canAttack, this.canDirect(c));
    const order = preferred === DEFENSE ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2];
    const value = order.find(x => this.choices.some(o => o.value === x));
    if (value === undefined) return this.fail('no offered battle position');
    return this.emit({ value }, `Position ${name(code)} for ${value === ATTACK ? 'attack pressure' : 'defense'}`, code);
  }

  private sum() {
    const { target, mode = 0, min = 0, mandatory = [], cards } = this.p;
    if (!integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) || !cards) return this.fail('malformed native material sum');
    const max = Math.min(63 - mandatory.length, mode === 1 ? cards.length : this.p.max || cards.length);
    if (!integer(max, 0, 63)) return this.fail('invalid native material sum bounds');
    const source = this.source().code;
    type Group = { indices: number[]; score: number; total: number; floor: number; least: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, total: 0, floor: 0, least: Infinity }]]);
    for (const [i, offered] of [...mandatory, ...cards].entries()) {
      if (!integer(offered.parameter)) return this.fail('missing native material sum parameter');
      const c = this.detail(offered), fixed = i < mandatory.length;
      const low = offered.parameter & 0x80000000 ? offered.parameter & 0x7fffffff : offered.parameter & 0xffff;
      const high = offered.parameter & 0x80000000 ? low : (offered.parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.total + value, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const score = g.score + (fixed ? 0 : this.materialValue(c, source, []));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score, total, floor, least });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) return this.fail(`no legal material group for sum ${target}`);
    return this.emit({ indices: best.indices }, `Choose materials totaling ${target} for ${name(source)}`, source || undefined);
  }

  private sort() {
    const pool = this.p.cards;
    if (!pool?.length) return this.fail('native sort has no candidates');
    const source = this.source().code;
    const order = rank(pool.map(c => this.detail(c)), c => {
      if (this.p.opcode === 25) return this.searchValue(c, source);
      // Put a deck search below the expendable simultaneous effects in the chain.
      return c.code === C.lurrie ? 95 : c.code === C.ext || c.code === C.sword || c.code === C.duo ? 420 :
        c.code === C.aggregator ? 290 : 220;
    });
    return this.emit({ indices: order.map(x => x.index) }, this.p.opcode === 21 ?
      'Order simultaneous effects to preserve the engine search' : 'Order cards by continuation value', source || undefined);
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards?.length || !integer(count, 0, 0xffff) || cards.some(c => !integer(c.available, 0, 0xffff)))
      return this.fail('invalid native counter allocation');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const c of rank(cards.map(c => this.detail(c)), c => c.controller === 1 ? 300 + this.remove(c) : 180 - this.keep(c))) {
      counts[c.index] = Math.min(remaining, c.item.available!);
      remaining -= counts[c.index];
    }
    if (remaining) return this.fail('insufficient native counter capacity');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private flags() {
    const count = this.p.count ?? 1;
    if (!integer(count, 1, this.choices.length) || this.choices.some(o => !integer(o.value, 1) || (o.value & (o.value - 1)) !== 0))
      return this.fail('invalid native attribute or race selection');
    const key = this.p.opcode === 140 ? 'race' : 'attribute';
    const order = rank(this.choices, o =>
      this.foes.filter(c => face(c) && !!((c[key] ?? 0) & o.value)).length * 100 +
      this.library.filter(c => !!((c[key] ?? 0) & o.value)).length);
    return this.emit({ indices: order.slice(0, count).map(o => o.index) }, `Declare ${key}`);
  }

  answer() {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) return this.fail('invalid prompt owner or native RETRY');
    if ([this.p.cards, this.p.selected, this.p.mandatory, this.p.announceCards].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || this.p.card && !validCard(this.p.card))
      return this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(o => !o || !integer(o.value, -0x80000000) ||
      typeof o.label !== 'string' || o.card && !validCard(o.card)) ||
      new Set(this.choices.map(o => o.value)).size !== this.choices.length) return this.fail('malformed native choices');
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
        if (!scissors) return this.fail('missing rock-paper-scissors response');
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declare();
      case 143: {
        const options = rank(this.choices, x => this.foes.filter(c => face(c) && level(c) === Number(x.label)).length);
        if (!options.length || this.choices.some(x => !/^\d+$/.test(x.label))) return this.fail('invalid number declaration');
        return this.emit({ value: options[0].item.value }, `Declare number ${options[0].item.label}`);
      }
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class ToonPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: ToonDeck;
  private readonly observation = new Observation();
  private readonly trace: Trace[] = [];
  private decisions = 0;

  constructor(deck: ToonDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff))))
      throw new Error('ToonPilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
      !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
      !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x)))
      throw new Error('ToonPilot: invalid visible native state');
    const prompt = state.prompt;
    if (!prompt) return null;
    const view = artworkView(state);
    // Option descriptions may be presented as decimal strings by the wire
    // adapter. Project those as descriptions while preserving native values.
    if (view.prompt?.opcode === 14) {
      for (const entry of view.prompt.choices ?? []) {
        if (/^\d+$/.test(entry.label)) entry.label = String(artworkDescription(Number(entry.label)));
      }
    }
    this.observation.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt!, this.observation, this.deck).answer();
    this.decisions++;
    this.trace.push({ code: decision.code, reason: decision.reason, turn: view.turn, opcode: prompt.opcode });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const { turn, rankFourLock, impulseLock, worldSearchCount } = this.observation;
    return {
      program: 'toon' as const,
      turn,
      decisions: this.decisions,
      locks: { rankFour: rankFourLock, impulse: impulseLock },
      worldSearchCount,
      terminals: {
        world: C.perfectWorld, tribute: C.cat, graveDisruption: C.jester, omniNegate: C.terror,
        namedNegate: C.mindEye, direct: C.toonUltimate,
        rankFour: [C.duo, C.detonator], smith: [C.desirae, C.caesar, C.evolzar],
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
