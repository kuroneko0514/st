import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain, spentInterruption } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusMaterial, zeusGain, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldFollowupValue, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRemovalWindowValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectMovesFromGrave, publicEffectSpecialSummons,
  publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
  sharedCounterRegistry,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { calledEffectTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, graveInterruptionTargetValue, HAND_TRAPS, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

// Canonical IDs from the manifest and the local Chinese cards.cdb.
// The catalog also includes the supplied sideboards and optional Imperial Dragon.
export const APOPHIS_CARDS = {
  rabbit: 1528054, // 影法师 大礼帽野兔
  requiem: 2463794, // 刻魔的镇魂棺
  dracoBerserker: 5041348, // 天威之龙鬼神
  heavenlyPrison: 9822220, // 天狱之王
  imperm: 10045474, // 无限泡影
  garura: 11765832, // 共命之翼 迦楼罗
  flameWingman: 13243124, // 至爱英雄 火焰翼侠
  ash: 14558127, // 灰流丽
  norden: 17412721, // 旧神 诺登
  conquistador: 20590515, // 黄金乡的征服者
  scarlet: 20612097, // 红化血染之黄金国永生药
  glorious: 22669793, // 贵华黄金乡之黄金国永生药
  grayscale: 22888900, // 纯灰色画的牢狱
  statue: 23626223, // 苦纹样的土像
  called: 24224830, // 墓穴的指名者
  shadowHat: 24440742, // 影帽子
  talent: 25311006, // 三战之才
  liebe: 26096328, // 超重型炮塔列车 破天巨爱
  nibiru: 27204311, // 原始生命态 尼比鲁
  embodiment: 28649820, // 阿匹卜之化神
  redLacrima: 28803166, // 红泪之魔 落泪
  drill: 29095457, // 原石的穿光
  spLittleKnight: 29301450, // S：P小夜骑士
  temple: 29762407, // 王家的神殿
  fallen: 30271097, // 落胤与圣女
  daruma: 30748475, // 魔炮战机 达磨羯磨
  cursed: 31434645, // 被诅咒的黄金国度
  differentDimension: 31849106, // 异次元竞技场
  gallant: 32530043, // 御影志士
  fenrir: 32909498, // 俱舍怒威族·芬里尔狼
  agnumday: 32991300, // 刻魔的神圣棺
  aeon: 33166263, // 超越召唤兽 纪元
  serket: 34926568, // 守护兽 塞勒凯特
  evolzar: 35103106, // 进化帝·胁空鸟龙
  sanct: 35552985, // 刻魔的赞圣
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  eldlichFusion: 43143567, // 黄金乡的堕落天使
  azurune: 44822037, // 碑像天使-亚兹卢恩死月弓碑
  selene: 45819647, // 神圣魔皇后 塞勒涅
  lacrimaFusion: 46640168, // 刻魔 落泪之日
  exciton: 46772449, // 励辉士 入魔蝇王
  superPoly: 48130397, // 超融合
  blackLuster: 49202162, // 混沌之战士 混沌战士
  sequence: 49867899, // 刻魔的大圣棺
  mudragon: 54757758, // 沼地的泥龙王
  redoer: 55285840, // 时间潜行者·表盘修复师
  lode: 56506740, // 原石的皇脉
  gustav: 56910167, // 超重型炮塔列车 古斯塔夫最大炮
  goldenForever: 56984514, // 永久辉煌的黄金乡
  ogre: 59438930, // 幽鬼兔
  anubisJudgment: 59576447, // 阿努比斯的审判
  anubis: 60411677, // 裁决的阿努比斯
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  beryl: 63198739, // 原石龙 变种绿柱石龙
  ipMasquerena: 65741786, // I：P百变莱娜
  guardian: 67007102, // 黄金乡的守护者
  blackElixir: 68829754, // 黑化觉醒之黄金国永生药
  sanctuary: 69299029, // 王之遗宝祭祀圣域
  varudras: 70636044, // 终戒超兽-武尔德拉斯
  terraforming: 73628505, // 星球改造
  belle: 73642296, // 屋敷童
  disclosure: 78114463, // 神之密告
  ecclesia: 78397661, // 黑龙之艾克莉西娅
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  micron: 80843006, // 权柄交络者 米克修希亚
  desirae: 82135803, // 刻魔 震怒之日
  timeSurge: 83319154, // 穿透时空的溯光
  prosperity: 84211599, // 金满而谦虚之壶
  deity: 85888377, // 淀神 阿匹卜
  accesscode: 86066372, // 访问码语者
  albion: 87746184, // 烙印龙 白界龙
  trumpet: 87979586, // 曼陀罗天使号手
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  typhon: 93039339, // 灾厄之星 提·丰
  huaquero: 93191801, // 黄金乡的盗墓者
  silvia: 93860227, // 优丽的灵镜姬
  droll: 94145021, // 小丑与锁鸟
  eldlich: 95440946, // 黄金卿 黄金国巫妖
  serpent: 95561146, // 阿匹卜之蛇神
  dominus: 97045737, // 圣王的粉碎
  mark: 97522863, // 带刻印者
  lurie: 97651498, // 魔轰神 路里
  aussa: 97661969, // 崔嵬之地灵使 奥丝
  divine: 97800311, // 圣神蛇 阿匹卜
  tract: 98567237, // 刻魔的咏圣
  spider: 98978921, // 连接蜘蛛
  mistake: 4227096, // 误捕
  shadowVirus: 4931121, // 影之卡组破坏病毒
  lightningStorm: 14532163, // 闪电风暴
  typhoon: 14883228, // 台风
  evenly: 15693423, // 颉颃胜负
  duster: 18144506, // 鹰身女妖的羽毛扫
  ironWall: 30459350, // 王宫的铁壁
  phantasm: 33017964, // 幻魔之扉
  solemnJudgment: 41420027, // 神之宣告
  santa: 46565218, // 撒旦老人
  darkVirus: 54974237, // 暗之卡组破坏病毒
  gameciel: 55063751, // 海龟坏兽 加美西耶勒
  pankratops: 82385847, // 恐龙摔跤手·潘克拉辛角龙
  skillDrain: 82732705, // 技能抽取
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  solemnWarning: 84749824, // 神之警告
  shadowMirror: 99735427, // 吸入暗阴的魔镜
  imperial: 81418467, // 原石龙 帝王黄玉龙
} as const;
// Additional cards in the AI_Apophis build.
const C = { ...APOPHIS_CARDS, baronne: 84815190, chengying: 96633955, impulse: 40366667 };

type Printed = readonly [type: number, levelOrRank: number, attribute: number, race: number, attack: number, defense: number];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.rabbit]: [0x4000021, 2, 16, 33554432, 1500, 0],
  [C.requiem]: [0x4000021, 1, 16, 8, 600, 0],
  [C.baronne]: [0x2021, 10, 8, 1, 3000, 2400],
  [C.chengying]: [0x2021, 10, 2, 8388608, 3000, 3000],
  [C.impulse]: [0x4, 0, 0, 0, 0, 0],
  [C.dracoBerserker]: [0x2021, 8, 32, 8388608, 3000, 0],
  [C.heavenlyPrison]: [0x21, 10, 32, 256, 3000, 3000],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.garura]: [0x61, 6, 32, 512, 1500, 2400],
  [C.flameWingman]: [0x61, 6, 8, 1, 2100, 1200],
  [C.ash]: [0x1021, 3, 4, 16, 0, 1800],
  [C.norden]: [0x61, 4, 2, 4, 2000, 2200],
  [C.conquistador]: [0x20004, 5, 16, 16, 500, 1800],
  [C.scarlet]: [0x4, 0, 0, 0, 0, 0],
  [C.glorious]: [0x20004, 10, 16, 16, 1500, 2800],
  [C.grayscale]: [0x4, 0, 0, 0, 0, 0],
  [C.statue]: [0x20004, 7, 1, 256, 0, 2500],
  [C.called]: [0x10002, 0, 0, 0, 0, 0],
  [C.shadowHat]: [0x20004, 4, 32, 33554432, 1500, 600],
  [C.talent]: [0x2, 0, 0, 0, 0, 0],
  [C.liebe]: [0x800021, 11, 1, 32, 4000, 4000],
  [C.nibiru]: [0x21, 11, 16, 256, 3000, 600],
  [C.embodiment]: [0x20004, 4, 1, 524288, 1600, 1800],
  [C.redLacrima]: [0x21, 4, 16, 8, 1200, 1200],
  [C.drill]: [0x10002, 0, 0, 0, 0, 0],
  [C.spLittleKnight]: [0x4000021, 2, 32, 1, 1600, 0],
  [C.temple]: [0x20002, 0, 0, 0, 0, 0],
  [C.fallen]: [0x10002, 0, 0, 0, 0, 0],
  [C.daruma]: [0x4, 0, 0, 0, 0, 0],
  [C.cursed]: [0x20002, 0, 0, 0, 0, 0],
  [C.differentDimension]: [0x4, 0, 0, 0, 0, 0],
  [C.gallant]: [0x800021, 4, 1, 256, 2300, 1800],
  [C.fenrir]: [0x21, 7, 1, 1048576, 2400, 2400],
  [C.agnumday]: [0x4000021, 3, 16, 8, 1800, 0],
  [C.aeon]: [0x61, 10, 32, 8, 3800, 3200],
  [C.serket]: [0x2000021, 6, 1, 4, 2500, 2000],
  [C.evolzar]: [0x800021, 6, 4, 8192, 2500, 1500],
  [C.sanct]: [0x10002, 0, 0, 0, 0, 0],
  [C.fuwalos]: [0x21, 4, 8, 512, 100, 600],
  [C.eldlichFusion]: [0x61, 10, 32, 16, 1800, 2500],
  [C.azurune]: [0x20004, 4, 16, 4, 1800, 1800],
  [C.selene]: [0x4000021, 3, 16, 2, 1850, 0],
  [C.lacrimaFusion]: [0x61, 6, 16, 8, 2400, 2400],
  [C.exciton]: [0x800021, 4, 16, 8, 1900, 0],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.blackLuster]: [0x4000021, 3, 1, 1, 3000, 0],
  [C.sequence]: [0x4000021, 2, 16, 8, 1200, 0],
  [C.mudragon]: [0x61, 4, 2, 8388608, 1900, 1600],
  [C.redoer]: [0x800021, 4, 32, 1048576, 2400, 2000],
  [C.lode]: [0x20002, 0, 0, 0, 0, 0],
  [C.gustav]: [0x800021, 10, 1, 32, 3000, 3000],
  [C.goldenForever]: [0x100004, 0, 0, 0, 0, 0],
  [C.ogre]: [0x1021, 3, 16, 1048576, 0, 1800],
  [C.anubisJudgment]: [0x100004, 0, 0, 0, 0, 0],
  [C.anubis]: [0x2000021, 10, 1, 8, 3000, 0],
  [C.engraver]: [0x21, 6, 16, 8, 1800, 2400],
  [C.beryl]: [0x21, 4, 1, 8192, 1600, 0],
  [C.ipMasquerena]: [0x4000021, 2, 32, 16777216, 800, 0],
  [C.guardian]: [0x20004, 8, 16, 16, 800, 2500],
  [C.blackElixir]: [0x2, 0, 0, 0, 0, 0],
  [C.sanctuary]: [0x80002, 0, 0, 0, 0, 0],
  [C.varudras]: [0x800021, 10, 32, 8388608, 3000, 3000],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.belle]: [0x1021, 3, 1, 16, 0, 1800],
  [C.disclosure]: [0x100004, 0, 0, 0, 0, 0],
  [C.ecclesia]: [0x2021, 8, 16, 2, 2500, 2500],
  [C.caesar]: [0x800021, 6, 2, 8, 2800, 1800],
  [C.micron]: [0x61, 8, 32, 2, 2700, 1500],
  [C.desirae]: [0x61, 9, 16, 8, 2800, 2400],
  [C.timeSurge]: [0x100004, 0, 0, 0, 0, 0],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.deity]: [0x20004, 6, 1, 524288, 2000, 2200],
  [C.accesscode]: [0x4000021, 4, 32, 16777216, 2300, 0],
  [C.albion]: [0x61, 8, 32, 8192, 2500, 2000],
  [C.trumpet]: [0x1011, 4, 1, 1024, 1900, 1600],
  [C.zeus]: [0x800021, 12, 16, 32, 3000, 3000],
  [C.bagooska]: [0x800021, 4, 1, 8, 2100, 2000],
  [C.typhon]: [0x800021, 12, 32, 8, 2900, 2900],
  [C.huaquero]: [0x20004, 5, 16, 16, 1800, 1500],
  [C.silvia]: [0x61, 6, 32, 8, 2000, 2000],
  [C.droll]: [0x21, 1, 8, 2, 0, 0],
  [C.eldlich]: [0x21, 10, 16, 16, 2500, 2800],
  [C.serpent]: [0x20004, 4, 1, 524288, 1600, 1800],
  [C.dominus]: [0x4, 0, 0, 0, 0, 0],
  [C.mark]: [0x21, 4, 1, 2, 1000, 1000],
  [C.lurie]: [0x21, 1, 16, 8, 200, 400],
  [C.aussa]: [0x4000021, 2, 1, 2, 1850, 0],
  [C.divine]: [0x61, 6, 1, 524288, 2800, 2600],
  [C.tract]: [0x2, 0, 0, 0, 0, 0],
  [C.spider]: [0x4000021, 1, 1, 16777216, 1000, 0],
  [C.mistake]: [0x10002, 0, 0, 0, 0, 0],
  [C.shadowVirus]: [0x4, 0, 0, 0, 0, 0],
  [C.lightningStorm]: [0x2, 0, 0, 0, 0, 0],
  [C.typhoon]: [0x4, 0, 0, 0, 0, 0],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.duster]: [0x2, 0, 0, 0, 0, 0],
  [C.ironWall]: [0x20004, 0, 0, 0, 0, 0],
  [C.phantasm]: [0x2, 0, 0, 0, 0, 0],
  [C.solemnJudgment]: [0x100004, 0, 0, 0, 0, 0],
  [C.santa]: [0x21, 6, 16, 8, 1200, 2500],
  [C.darkVirus]: [0x4, 0, 0, 0, 0, 0],
  [C.gameciel]: [0x21, 8, 2, 64, 2200, 3000],
  [C.pankratops]: [0x21, 7, 1, 65536, 2600, 0],
  [C.skillDrain]: [0x20004, 0, 0, 0, 0, 0],
  [C.purulia]: [0x21, 4, 2, 64, 100, 600],
  [C.solemnWarning]: [0x100004, 0, 0, 0, 0, 0],
  [C.shadowMirror]: [0x20004, 0, 0, 0, 0, 0],
  [C.imperial]: [0x21, 6, 1, 8192, 2600, 0],
};

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { FACE_UP, ATTACK, DEFENSE } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, NORMAL = 0x10, FUSION = 0x40, TUNER = 0x1000, CONTINUOUS = 0x20000;
const SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const EARTH = 1, WATER = 2, FIRE = 4, LIGHT = 16, DARK = 32;
const DOMINUS_ATTRIBUTES = DARK | FIRE | WATER;
const IMPULSE_ATTRIBUTES = LIGHT | EARTH | 8;
const SPELLCASTER = 2, FIEND = 8, ZOMBIE = 16;
const MP1 = 0x04, MP2 = 0x100, END = 0x200;
const BLOCK = -1000;
const BATTLE_REPLAY_DESCRIPTION = 30;
const NATIVE_TRIGGER_CONFIRM = 221;
const NIGHTMARE_PAIN = 65261141;
const RYZEAL_DETONATOR = 34909328;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, detach: 519, tribute: 531, link: 533, attack: 549, operate: 574, disable: 573,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const YUBEL_MONSTERS = codes(4779091, 31764700, 47172959, 78371393, 80453041, 90829280);
const APOPHIS = codes(C.serpent, C.deity, C.embodiment);
const GOLD_TRAPS = codes(C.conquistador, C.huaquero, C.guardian, C.goldenForever);
const ELIXIRS = codes(C.scarlet, C.blackElixir);
const FIENDSMITH_LINKS = codes(C.requiem, C.sequence, C.agnumday);
const FIENDSMITH_SEND = codes(C.engraver, C.tract, C.sanct);
const TRAP_BODIES = codes(...APOPHIS, C.statue, C.shadowHat, C.azurune, C.glorious,
  C.conquistador, C.huaquero, C.guardian);
const REACTORS = codes(C.imperm, C.dominus, C.impulse, C.ash, C.belle, C.ogre, C.disclosure, C.anubisJudgment,
  C.daruma, C.timeSurge, C.called, C.goldenForever, C.drill, C.superPoly, C.solemnJudgment, C.solemnWarning);
const BOSSES = codes(C.divine, C.eldlich, C.varudras, C.caesar, C.desirae, C.evolzar, C.zeus, C.typhon,
  C.bagooska, C.redoer, C.azurune, C.blackLuster, C.accesscode, C.dracoBerserker, C.aeon, C.baronne, C.chengying);
const FUSION_SOURCES = codes(C.superPoly, C.sequence, C.tract, C.albion, C.micron, C.flameWingman);
const MATERIAL_HINTS = codes(H.release, H.tribute, H.fusion, H.synchro, H.xyz, H.link);
const NON_MATERIAL = codes(C.anubis, C.serket, C.divine, C.eldlich, C.spLittleKnight, C.redoer, C.desirae);

const names = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const nameOf = (code: number) => names.has(code) ? `${names.get(code)} (${code})` : String(code);
const effectId = (code: number, index: number) => code * 16 + index;
const effectIndex = (code: number, desc: number) => desc >>> 4 === code ? desc & 15 : -1;
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool
  .map((item, index) => ({ item, index, score: evaluate(item) }))
  .sort((a, b) => b.score - a.score || a.index - b.index);

export type ApophisDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  attribute?: number; race?: number; status?: number; overlays?: number[]; alias?: number; setcode?: number | string;
  equipped?: boolean; equipTarget?: PublicTarget; equippedTo?: PublicTarget;
  targetable?: boolean; destructible?: boolean; effectImmune?: boolean; destructionProtected?: boolean;
  direct?: boolean; forced?: boolean; description?: number; tribute?: number; parameter?: number; available?: number;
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
  negated?: boolean; resolved?: boolean; fromHand: boolean; initialActivation: boolean; targets: PublicTarget[];
};
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc: number };
type Source = { code: number; desc: number; opponent?: boolean };

const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[4] ?? 0);
const level = (c: Card) => c.level ?? PRINTED[c.code]?.[1] ?? 0;
const attribute = (c: Card) => c.attribute || PRINTED[c.code]?.[2] || 0;
const race = (c: Card) => c.race || PRINTED[c.code]?.[3] || 0;
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const normalBody = (c: Card) => c.location === MZ && face(c) && !(type(c) & TOKEN) &&
  (!!(type(c) & NORMAL) || (TRAP_BODIES.has(c.code) && c.code !== C.azurune && c.code !== C.shadowHat));
const lightFiend = (c: Card) => !!(race(c) & FIEND) && !!(attribute(c) & LIGHT);
const isBoss = (c: GuardrailCard) => BOSSES.has(c.code);
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? 0;

function printed(c: Card): Card {
  const data = PRINTED[c.code];
  const trapBody = c.location === MZ && TRAP_BODIES.has(c.code) && !(c.type && c.type & MONSTER);
  return {
    ...c, type: trapBody ? (TRAP | MONSTER | CONTINUOUS | ([C.azurune, C.shadowHat].some(code => code === c.code) ? 0x20 : NORMAL)) : type(c),
    level: c.level || data?.[1], attribute: attribute(c), race: race(c),
    status: (c.status ?? 0) | (c.disabled ? 1 : 0),
    attack: c.attack ?? c.baseAttack ?? data?.[4], defense: c.defense ?? data?.[5],
  };
}
const candidate = (code: number, location: number, sequence = 0): Card =>
  printed({ code, location, sequence, controller: 0 });
const usedKey = (code: number, location: number, index: number) => `${code}:${index}:${location}`;

class Memory {
  turn = -1;
  cursor = 0;
  hint = 0;
  solving = 0;
  private building = 0;
  chain: Chain[] = [];
  intent?: Intent;
  lastAttacker?: Card;
  lastSelection?: Card;
  fusionTarget = 0;
  pendingSummon?: { code: number; controller: number };
  specialSlots = new Set<string>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  ownSummons = 0;
  enemySummons = 0;
  zombieOnly = false;
  primiteLock = false;
  fiendAttacks = false;
  summonLocked = false;
  searchLocked = false;
  drawLocked = false;
  damageHalved = false;
  noDirectAttack = false;
  readonly taxes: number[] = [];
  readonly equips = new Map<string, PublicTarget>();
  readonly attacked = new Set<string>();
  readonly impermColumns = new Set<number>();
  pendingLinkMaterials?: { target: number; chosen: string[] };
  combat?: { attacker: PublicTarget; defender?: PublicTarget };

  taxFor(origin: number, normal = false) {
    if (this.drawLocked) return 0;
    return this.taxes.filter(code => !normal && code === HAND_TRAPS.maxx ||
      code === DRAW_HAND_TRAPS.purulia && origin === HAND ||
      !normal && code === DRAW_HAND_TRAPS.fuwalos && (origin === DECK || origin === EXTRA) ||
      !normal && code === DRAW_HAND_TRAPS.nyalus && (origin === GY || origin === BANISHED)).length;
  }
  redirect = false;
  effectAttributes = 0;
  decisions = 0;
  trace: Trace[] = [];

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('ApophisPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const firstTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (firstTurn !== this.turn) this.resetTurn(firstTurn);
    if (batch.length) this.hint = 0;
    for (const msg of batch) {
      const bytes = Uint8Array.from(msg.raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 3 && bytes[2] === 0)
        this.hint = new DataView(bytes.buffer).getUint32(3, true);
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
        const solving = this.chain.find(c => c.chainIndex === this.solving);
        if (solving && !solving.negated && solving.code === C.imperm) {
          const mask = new DataView(bytes.buffer).getUint32(3, true);
          const viewer = bytes[2];
          for (let i = 0; i < 5; i++) {
            if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
            if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
          }
        }
      }
      // The GPS4 summon payload is eight bytes. The shared parser expects one trailing byte.
      const native = msg.opcode === 62 && bytes.length === 9 ? { ...msg, raw: msg.raw + '00' } : msg;
      for (const event of parseNativeMessages([native])) this.observeEvent(event);
      if (msg.opcode === 71 && bytes[1] === this.building) this.building = 0;
      if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const link = this.chain.find(c => c.chainIndex === (this.building || this.solving));
        if (link) {
          for (let offset = 2; offset < bytes.length; offset += 4)
            link.targets.push({ controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] });
        }
      }
      const address = (at: number) => ({ controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] });
      if (msg.opcode === 93 || msg.opcode === 95) {
        const expected = msg.opcode === 93 ? 9 : 5;
        if (bytes.length !== expected) throw new Error(`ApophisPilot: malformed equip packet ${msg.opcode}`);
        if (msg.opcode === 93) this.equips.set(slot(address(1)), address(5));
        else this.equips.delete(slot(address(1)));
      }
      if (msg.opcode === 50 && bytes.length === 17) {
        const from = slot(address(5));
        this.equips.delete(from);
        for (const [equip, target] of this.equips) if (slot(target) === from) this.equips.delete(equip);
      }
      if (msg.opcode === 110 && bytes.length >= 9) {
        this.combat = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
        this.attacked.add(slot(this.combat.attacker));
      }
      if (msg.opcode === 114) this.combat = undefined;
      if (msg.opcode === 50 && bytes.length === 17 && bytes[6] === MZ) {
        const from = slot({ controller: bytes[5], location: MZ, sequence: bytes[7] });
        this.specialSlots.delete(from);
        this.attacked.delete(from);
      }
      if ([60, 62, 64].includes(msg.opcode) && bytes.length === 9) {
        const code = artworkCode(new DataView(bytes.buffer).getUint32(1, true) & 0x7fffffff);
        const controller = bytes[5];
        this.pendingSummon = { code, controller };
        if (controller === 0) this.ownSummons++;
        if (controller === 1) this.enemySummons++;
        if (controller === 0 && msg.opcode === 62 && code === C.typhon && this.intent?.card.code === code) this.summonLocked = true;
        if (msg.opcode === 62 && bytes[6] === MZ)
          this.specialSlots.add(slot({ controller, location: MZ, sequence: bytes[7] }));
      }
      if ([61, 63, 65].includes(msg.opcode)) {
        this.pendingSummon = undefined;
        this.pendingLinkMaterials = undefined;
        if (this.intent?.kind === 'summon') this.intent = undefined;
      }
    }
    if (state.prompt && state.prompt.opcode !== 26) this.pendingLinkMaterials = undefined;
    this.cursor = history.length;
  }

  private resetTurn(turn: number) {
    this.turn = turn;
    this.hint = this.building = this.solving = this.ownSummons = this.enemySummons = 0;
    this.chain = [];
    this.intent = this.lastAttacker = this.lastSelection = this.pendingSummon = this.pendingLinkMaterials = undefined;
    this.fusionTarget = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.noDirectAttack = false;
    this.taxes.length = 0;
    this.attacked.clear();
    this.impermColumns.clear();
    this.combat = undefined;
    this.zombieOnly = this.primiteLock = this.fiendAttacks = this.summonLocked = false;
    this.searchLocked = this.drawLocked = this.damageHalved = this.redirect = false;
  }

  private observeEvent(event: ParsedNativeEvent) {
    switch (event.kind) {
      case 'new_turn': this.resetTurn(this.turn + 1); break;
      case 'chain_end':
        this.chain = [];
        this.building = this.solving = this.fusionTarget = 0;
        this.lastSelection = undefined;
        if (this.intent?.kind === 'activate') this.intent = undefined;
        break;
      case 'sp_summoning':
        this.pendingSummon = { code: event.code, controller: event.controller };
        break;
      case 'chaining': {
        const intent = event.controller === 0 && this.intent?.kind === 'activate' &&
          this.intent.card.code === event.code ? this.intent : undefined;
        const fromHand = event.location === HAND || intent?.card.location === HAND;
        const initialActivation = !!fromHand || !!intent && intent.card.location === SZ && !face(intent.card) ||
          (!intent && effectIndex(event.code, event.desc) < 0);
        const chain: Chain = { ...event, fromHand, initialActivation, targets: [] };
        this.chain.push(chain);
        this.building = event.chainIndex;
        (event.controller === 0 ? this.used : this.enemyUsed)
          .add(usedKey(event.code, event.location, effectIndex(event.code, event.desc)));
        break;
      }
      case 'chain_solving':
        this.building = 0;
        this.solving = event.chainIndex;
        break;
      case 'chain_negated': {
        const entry = this.chain.find(x => x.chainIndex === event.chainIndex);
        if (entry) entry.negated = true;
        break;
      }
      case 'chain_solved': {
        const entry = this.chain.find(x => x.chainIndex === (event.chainIndex || this.solving));
        if (entry && !entry.negated && !entry.resolved) this.resolve(entry);
        if (entry) entry.resolved = true;
        this.solving = 0;
        break;
      }
    }
  }

  publicEffect(entry: Chain): PublicEffect {
    return {
      card: entry.code, owner: entry.controller, sequence: entry.sequence, location: entry.location,
      description: entry.desc, effect: Math.max(0, effectIndex(entry.code, entry.desc)), key: String(entry.chainIndex),
      targets: entry.targets,
    };
  }

  private resolve(entry: Chain) {
    if (entry.code === C.droll) this.searchLocked = this.drawLocked = true;
    if (entry.code === C.differentDimension) this.redirect = true;
    if (entry.controller !== 0) {
      if (isDrawTax(entry.code)) this.taxes.push(entry.code);
      return;
    }
    if (entry.code === C.spLittleKnight && effectIndex(entry.code, entry.desc) !== 1) this.noDirectAttack = true;
    if (entry.code === C.impulse && entry.fromHand) this.effectAttributes |= IMPULSE_ATTRIBUTES;
    if (entry.code === C.dominus && entry.fromHand) this.effectAttributes |= DOMINUS_ATTRIBUTES;
    if (ELIXIRS.has(entry.code) && entry.location !== GY) this.zombieOnly = true;
    if (entry.code === C.lode && !entry.initialActivation) this.primiteLock = true;
    if (entry.code === C.sanct && entry.location !== GY) this.fiendAttacks = true;
    if (entry.code === C.prosperity) this.drawLocked = this.damageHalved = true;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly banished: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGrave: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly main: boolean;
  private readonly battle: boolean;
  private readonly fiendsmith: boolean;
  private readonly primite: boolean;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly history: Memory, deck: ApophisDeck) {
    this.cards = state.cards.map(printed);
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.grave = zone(GY);
    this.banished = zone(BANISHED);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGrave = zone(GY, 1);
    this.library = this.remaining(zone(DECK), deck.main, DECK);
    this.extra = this.remaining(zone(EXTRA), deck.extra, EXTRA);
    this.ownTurn = state.turnPlayer === 0;
    this.main = state.phase === MP1 || state.phase === MP2;
    this.battle = state.phase >= 0x08 && state.phase <= 0x80;
    this.fiendsmith = deck.main.includes(C.engraver) && deck.extra.includes(C.requiem);
    this.primite = deck.main.includes(C.lode) && deck.main.includes(C.beryl);
    const chains = history.chain.filter(c => !c.resolved && !c.negated).map(c => {
      const current = this.cards.find(card => card.code === c.code && slot(card) === slot({
        controller: c.controller, sequence: c.sequence, location: c.location,
      }));
      return { ...history.publicEffect(c), disabled: !!current && disabled(current) };
    });
    this.frame = { cards: this.cards, chains, used: history.used, enemyUsed: history.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(known: Card[], list: readonly number[], location: number) {
    const count = this.state.counts?.[0]?.[String(location)];
    if (count === 0 || known.length && (count === undefined || count === known.length)) return known;
    const spent = new Map<number, number>();
    for (const c of this.cards) {
      if (c.controller !== 0 || c.location === location || c.location === DECK || c.location === EXTRA) continue;
      spent.set(c.code, (spent.get(c.code) ?? 0) + 1);
      for (const overlay of c.overlays ?? []) spent.set(overlay, (spent.get(overlay) ?? 0) + 1);
    }
    const result = list.filter(code => {
      const n = spent.get(code) ?? 0;
      spent.set(code, n - 1);
      return n <= 0;
    }).map((code, index) => candidate(code, location, index));
    return result.length ? result : known;
  }

  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private inHand(code: number) { return this.hand.some(c => c.code === code); }
  private inDeck(code: number) { return this.library.some(c => c.code === code); }
  private onBoard(code: number) { return this.board.some(c => c.code === code && face(c) && !disabled(c)); }
  private backrowHas(code: number) { return this.backrow.some(c => c.code === code); }
  private liveBackrow(code: number) { return this.backrow.some(c => c.code === code && face(c) && !disabled(c)); }
  private temple() { return this.liveBackrow(C.sanctuary) || this.liveBackrow(C.temple); }
  private room() { return this.board.filter(c => c.sequence < 5).length < 5; }
  private backroom() { return 5 - this.backrow.filter(c => c.sequence < 5).length; }
  private canSummon(c: Card) { return !this.history.summonLocked && (!this.history.zombieOnly || !!(race(c) & ZOMBIE)); }
  private canUse(c: Card) {
    if (!(type(c) & MONSTER) && c.location !== MZ) return true;
    if (attribute(c) & this.history.effectAttributes) return false;
    return !this.history.primiteLock || c.location !== MZ || !this.history.specialSlots.has(slot(c));
  }
  private enemies() { return [...this.foes, ...this.foeBackrow]; }
  private enemyChain() {
    const last = this.frame.chains.at(-1);
    return last?.owner === 1 && !last.disabled && !publicFieldEffectAlreadyNegated(last, this.cards) ? last : undefined;
  }
  private threat(e = this.enemyChain()) { return e ? assessPublicEffect(e, this.frame).priority : 0; }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    const context = { mode, targeted, cards: this.cards, chains: this.frame.chains };
    return c.location === GY ? publicGraveRemovalValue(c, context) :
      publicFieldRemovalValue(c, this.history.enemyUsed, context);
  }
  private bestRemoval(mode: RemovalMode = 'destroy', pool = this.enemies(), targeted = true) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private negate(c: Card, targeted = true) {
    if (!face(c) || disabled(c)) return BLOCK;
    const enemy = this.frame.chains.findLast(e => e.owner === 1 && !e.disabled && e.card === c.code &&
      e.location === c.location && e.sequence === c.sequence);
    const legalTarget = !targeted || publicMonsterTargetable(c, this.frame);
    if (!legalTarget || publicProtocolProtection({ card: c.code, effect: 0, location: c.location,
      owner: c.controller, sequence: c.sequence, key: 'field-negation' }, this.frame)) return BLOCK;
    const proactive = publicNegationTargetValue(c, { ...this.frame, targeted });
    const followup = c.code === RYZEAL_DETONATOR && c.overlays?.length === 0 ? 0 :
      publicFieldFollowupValue(c, this.history.enemyUsed);
    const continuous = c.location === SZ && type(c) & (0x20000 | 0x40000 | 0x80000) ? 58 : 0;
    const responding = enemy ? this.threat(enemy) + 90 : 0;
    return responding + Math.max(proactive, followup >= 85 ? followup : 0, continuous);
  }
  private ownStarter() { return this.temple() || [C.mark, C.sanctuary, C.anubis, C.terraforming].some(c => this.inHand(c)); }
  private apophisBoard() { return this.board.filter(c => APOPHIS.has(c.code) && face(c)); }
  private readyFiend() { return this.board.some(c => face(c) && lightFiend(c)); }
  private spent(code: number, location: number, effect: number) {
    return this.history.used.has(usedKey(code, location, effect));
  }
  private desiraeMaterials(pool: readonly Card[]) {
    const fiends = pool.filter(c => lightFiend(c) && !(type(c) & TOKEN));
    return fiends.length >= 3 && fiends.some(c => c.code === C.engraver);
  }
  private equipSequenceForDesirae() {
    return this.backroom() > 0 && !this.spent(C.sequence, MZ, 1) && !this.spent(C.sequence, GY, 1);
  }
  private facingLiveBoard() {
    const active = this.foes.filter(c => face(c) && !disabled(c) && (type(c) & 0x20));
    return this.state.turn > 1 && (active.length >= 2 || this.enemies().some(c => this.negate(c, false) >= 95));
  }
  private primiteBanish(c: Card, drill: boolean) {
    if (!face(c)) return BLOCK;
    const removal = this.removal(c, 'banish');
    const pending = drill ? this.frame.chains.findLast(e => e.owner === 1 && !e.disabled && e.card === c.code &&
      e.location === c.location && e.sequence === c.sequence) : undefined;
    // Drill negates related links before banishing. Fenrir's removal does not negate them.
    const negate = pending && this.negate(c) > 0 ? this.threat(pending) + 60 : 0;
    const pain = removal > 0 && c.code === NIGHTMARE_PAIN && this.battleTargets() !== this.foes ? 150 : 0;
    return Math.max(removal, negate, pain);
  }
  private holdFenrir(c: Card) {
    return c.code === C.fenrir && !disabled(c) && this.canUse(c) &&
      !(this.primite && this.spent(C.fenrir, MZ, 2) && this.foeBackrow.length >= 2 && this.backrowHas(C.serpent));
  }
  private redoerKind(code: number, offeredType = 0) {
    const known = PRINTED[code]?.[0] ?? (offeredType || this.cards.find(c => c.code === code && type(c))?.type || 0);
    if (known & TRAP) return TRAP;
    if (known & SPELL) return SPELL;
    if (known & MONSTER) return MONSTER;
    const effect = sharedCounterRegistry.effects.find(e => e.card === code);
    return effect?.kind.startsWith('trap') ? TRAP : effect?.kind.startsWith('spell') ? SPELL :
      effect?.kind === 'monster' ? MONSTER : 0;
  }
  private redoerInDanger(c: Card) {
    return this.frame.chains.some(e => e.owner === 1 && !e.disabled &&
      (publicEffectClearsBoard(e) || e.targets?.some(t => slot(t) === slot(c))));
  }
  private redoerDetachScore(c: Card, selected: readonly Card[]) {
    const kind = this.redoerKind(c.code, type(c));
    if (kind && selected.some(x => this.redoerKind(x.code, type(x)) === kind)) return BLOCK;
    if (kind === TRAP) return this.bestRemoval('return', this.enemies().filter(face), false) >= 55 ? 285 : 0;
    if (kind === SPELL) return this.history.drawLocked ? 0 : 230;
    const redoer = this.board.find(x => x.code === C.redoer && face(x));
    return kind === MONSTER && redoer && this.redoerInDanger(redoer) ? 320 : 0;
  }
  private discardRoom() { return this.hand.some(c => c.code !== C.superPoly && this.retain(c) <= 135); }
  private hasLiveEldlich() { return this.board.some(c => c.code === C.eldlich && face(c)); }
  private faceUpContinuousTrap(except: Card) {
    return [...this.backrow, ...this.board].some(c => slot(c) !== slot(except) && face(c) &&
      (type(c) & (TRAP | CONTINUOUS)) === (TRAP | CONTINUOUS));
  }
  private eldlichCost(c: Card) {
    return field(c) && !!(type(c) & (SPELL | TRAP)) && this.retain(c) < 150 &&
      !(c.code === C.deity && c.location === SZ && this.faceUpContinuousTrap(c));
  }
  private hasOtherEldlichCost() {
    return [...this.backrow, ...this.board].some(c => c.code !== C.cursed && this.eldlichCost(c));
  }
  private goldenGraveTarget() {
    return Math.max(0, ...this.foeGrave.map(c => graveInterruptionTargetValue(c, this.frame)));
  }
  private graveTrap(c: Card) { return c.location === GY && !!(type(c) & TRAP); }
  private distinctGraveTraps() {
    return new Set(this.grave.filter(c => this.graveTrap(c) || c.code === C.temple).map(c => c.code)).size;
  }
  private wipeWorth(mode: RemovalMode = 'send') {
    return this.enemies().reduce((n, c) => n + Math.max(0, this.removal(c, mode, false)), 0) -
      [...this.board, ...this.backrow].reduce((n, c) => n + this.retain(c) * 0.6, 0);
  }

  private retain(c: Card): number {
    if (isBoss(c) && c.location === MZ) return disabled(c) ? 125 : 240;
    if (c.location === SZ && face(c) && (c.code === C.sanctuary || c.code === C.temple)) return 180;
    if (c.code === C.mark) return c.location === MZ && this.temple() ? 175 : this.inHand(C.sanctuary) ? 128 : 150;
    if (c.code === C.serpent) return c.location === MZ ? (this.inDeck(C.embodiment) ? 70 : 83) : 146;
    if (c.code === C.deity) return c.location === MZ ? 89 : 143;
    if (c.code === C.sanctuary || c.code === C.terraforming) return this.temple() ? 45 : 165;
    if (c.code === C.lode) return this.liveBackrow(C.lode) && c.location === HAND ? 54 : 140;
    if (c.code === C.eldlich) return c.location === GY ? 130 : 160;
    if (GOLD_TRAPS.has(c.code) || ELIXIRS.has(c.code)) return c.location === HAND ? 76 : 90;
    if (c.code === C.cursed) return c.location === SZ && face(c) ? 36 : 110;
    if (c.code === C.lurie || c.code === C.tract && c.location === HAND && this.grave.some(x => lightFiend(x))) return 34;
    if (c.code === C.engraver || c.code === C.redLacrima) return this.readyFiend() && c.location === MZ ? 104 : 118;
    if (c.code === C.requiem || c.code === C.sequence && disabled(c)) return 47;
    if (REACTORS.has(c.code) || GENERIC_HANDTRAPS.has(c.code)) return 127;
    if (c.code === C.trumpet) return c.location === HAND && this.liveBackrow(C.lode) ? 37 : 82;
    if (type(c) & TOKEN) return 22;
    return 57 + attack(c) / 85;
  }

  private fusionValue(code: number, a: Card, b: Card): boolean {
    const sameRace = !!race(a) && race(a) === race(b);
    const sameAttribute = !!attribute(a) && attribute(a) === attribute(b);
    const listedTemple = (c: Card) => [C.mark, C.anubis, C.serket].some(id => id === c.code);
    switch (code) {
      case C.garura: return sameRace && sameAttribute && a.code !== b.code;
      case C.mudragon: return sameAttribute && !!race(a) && !!race(b) && !sameRace;
      case C.flameWingman: return sameRace && !!attribute(a) && !!attribute(b) && !sameAttribute;
      case C.aeon: return !!(type(a) & FUSION) && !!(type(b) & FUSION) && !!attribute(a) && !!attribute(b) && !sameAttribute;
      case C.norden: return !!(type(a) & (SYNCHRO | XYZ)) && !!(type(b) & (SYNCHRO | XYZ));
      case C.micron: return !!race(a) && !!race(b) && ((race(a) === SPELLCASTER) !== (race(b) === SPELLCASTER));
      case C.divine: return listedTemple(a) && listedTemple(b);
      case C.lacrimaFusion: return lightFiend(a) && lightFiend(b);
      case C.eldlichFusion: return (a.code === C.eldlich || b.code === C.eldlich) && !!(race(a) & ZOMBIE) && !!(race(b) & ZOMBIE);
      default: return false;
    }
  }

  private polyScore(target?: number) {
    const pool = [...this.foes, ...this.board].filter(c => face(c) && c.code);
    let best = BLOCK;
    for (const fusion of this.extra) {
      if (target && target !== fusion.code || !this.canSummon(fusion)) continue;
      for (let i = 0; i < pool.length; i++) {
        for (const b of pool.slice(i + 1)) {
          const a = pool[i];
          if (a.controller === 0 && b.controller === 0 || !this.fusionValue(fusion.code, a, b)) continue;
          if (!this.room() && a.controller === 1 && b.controller === 1) continue;
          const value = [a, b].reduce((n, c) => n + (c.controller === 1 ?
            68 + this.removal(c, 'send', false) : -this.retain(c)), 0);
          best = Math.max(best, value + (fusion.code === C.aeon ? 55 : fusion.code === C.garura ? 24 : 0));
        }
      }
    }
    return best;
  }

  private trapBody(c: Card, i: number): number {
    const id = c.code;
    if (c.location === GY) {
      if (id === C.serpent) return !this.history.searchLocked && this.inDeck(C.embodiment) ? 234 : BLOCK;
      if (GOLD_TRAPS.has(id)) return this.backroom() > 0 && this.library.some(x => ELIXIRS.has(x.code)) && !this.history.redirect ? 237 : BLOCK;
      return BLOCK;
    }
    if (c.location === MZ) {
      if (id === C.shadowHat) return this.enemies().some(x => this.negate(x) >= 70) ? 245 : BLOCK;
      if (id === C.statue) return this.bestRemoval() >= 45 ? 228 : BLOCK;
      if (id === C.azurune) return this.history.pendingSummon?.controller === 1 ||
        this.history.intent?.kind === 'attack' || this.bestRemoval() >= 65 ? 258 : BLOCK;
      return BLOCK;
    }
    if (c.location !== SZ) return BLOCK;
    if ((id === C.deity || id === C.embodiment) && !this.main) return BLOCK;
    if (id === C.glorious && !this.room())
      return this.banished.some(x => GOLD_TRAPS.has(x.code) || ELIXIRS.has(x.code)) && this.state.lp[0] > 800 ? 187 : BLOCK;
    if (!this.canSummon(c) || !this.room()) return BLOCK;
    const enemy = this.enemyChain();
    const opponentEnd = !this.ownTurn && this.state.phase === END;
    const tempo = this.ownTurn && this.main && !enemy;
    if (id === C.deity) {
      const canNegate = this.faceUpContinuousTrap(c);
      if (canNegate && enemy && (enemy.location === MZ || enemy.location === SZ) && this.enemies().some(x => this.negate(x, false) >= 100))
        return 279;
      if (canNegate && this.ownTurn && this.main && this.enemies().some(x => this.negate(x, false) >= 95)) return 249;
      if (!this.ownTurn && this.main) return BLOCK;
      if (tempo && this.backrow.some(x => x.code === C.serpent && !face(x))) return 140;
    }
    if (id === C.serpent) return tempo || opponentEnd || this.onBoard(C.divine) || this.battle && !this.ownTurn ||
      !this.ownTurn && this.backrow.some(x => x.code === C.deity) ? 252 : BLOCK;
    if (id === C.conquistador && this.hasLiveEldlich() && this.bestRemoval('destroy', this.enemies().filter(face), false) >= 55)
      return 255;
    if (id === C.huaquero && this.hasLiveEldlich()) {
      const graveTarget = this.goldenGraveTarget();
      if (graveTarget >= 115) return 268;
      if (graveTarget >= 80 && (tempo || opponentEnd)) return 218;
    }
    if (id === C.guardian && this.hasLiveEldlich() && this.foes.some(x => face(x) && attack(x) >= 2300))
      return this.battle ? 258 : 210;
    if (id === C.glorious) {
      if (i < 0 && !face(c)) return 139; // Flip the continuous trap before its separate Quick Effect.
      return this.state.lp[0] > 800 && (tempo || opponentEnd || this.hasLiveEldlich() && this.foes.length > 0) ? 222 : BLOCK;
    }
    if (id === C.shadowHat && this.enemies().some(x => this.negate(x) >= 90)) return 247;
    // On the two engine-heavy builds, keep the spare trap set until a field effect commits.
    const committedFieldEffect = enemy && this.enemies().some(x => x.code === enemy.card &&
      x.location === enemy.location && x.sequence === enemy.sequence && this.negate(x, false) >= 100);
    if (id !== C.deity && !this.ownTurn && this.main && !this.history.zombieOnly &&
      ((!this.fiendsmith && !this.primite) || committedFieldEffect) &&
      this.board.filter(x => x.sequence < 5).length < 4 &&
      this.backrow.some(x => x.code === C.deity && !face(x) && !this.faceUpContinuousTrap(x)))
      return 221;
    if (tempo || opponentEnd || this.onBoard(C.divine) || !this.ownTurn && this.battle) return 195;
    return BLOCK;
  }

  private taxedExtension(score: number, origin: number, terminal = false, normal = false) {
    const tax = this.history.taxFor(origin, normal);
    if (score <= 0 || !tax) return score;
    const liveTraps = this.backrow.some(c => !disabled(c) && (APOPHIS.has(c.code) ||
      REACTORS.has(c.code) && (!face(c) || c.code === C.shadowHat)));
    const liveBoss = this.board.some(c => isBoss(c) && face(c) && !disabled(c));
    const breakthrough = this.ownTurn && this.bestRemoval('banish') >= 110;
    if ((liveTraps || liveBoss) && !(terminal && !liveBoss && breakthrough)) return BLOCK;
    return score - tax * (terminal ? 46 : 90);
  }

  private calledRevivalTarget() {
    let topEnemy = -1;
    for (let i = this.frame.chains.length - 1; i >= 0; i--) {
      if (this.frame.chains[i].owner === 1 && !this.frame.chains[i].disabled) { topEnemy = i; break; }
    }
    if (topEnemy < 0) return undefined;
    const typedFrame = {
      ...this.frame,
      cards: this.cards.map(x => ({ ...x, type: type(x) })),
      chains: this.frame.chains.slice(0, topEnemy + 1),
    };
    return calledRevivalTargetInstance(candidate(C.called, HAND), typedFrame);
  }

  private activation(c: Card, desc: number): number {
    if (this.history.impermColumns.size) {
      if (c.location === SZ && (c.sequence ?? 5) < 5 && this.history.impermColumns.has(c.sequence ?? -1)) return BLOCK;
      if (c.location === HAND && (type(c) & (SPELL | TRAP)) && !(type(c) & 0x80000) &&
        ![0, 1, 2, 3, 4].some(seq => !this.history.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq)))
        return BLOCK;
    }
    const score = this.activationValue(c, desc);
    const i = effectIndex(c.code, desc);
    let origin = 0;
    if (c.code === C.lurie || c.code === C.engraver && c.location === GY || c.code === C.agnumday ||
      c.code === C.redLacrima && c.location === GY) origin = GY;
    if (c.code === C.requiem && c.location === MZ && i !== 1)
      origin = this.library.some(x => x.code === C.redLacrima) ? DECK : HAND;
    if (c.code === C.sequence && c.location === MZ && i !== 1 || c.code === C.tract && c.location === GY) origin = EXTRA;
    if ((c.code === C.blackElixir || c.code === C.scarlet) && c.location !== GY) {
      const origins = c.code === C.blackElixir
        ? [this.inDeck(C.eldlich) ? DECK : 0, this.inHand(C.eldlich) ? HAND : 0].filter(Boolean)
        : [this.inDeck(C.eldlich) ? DECK : 0, this.grave.some(x => x.code === C.eldlich) ? GY : 0].filter(Boolean);
      origin = origins.length
        ? origins.reduce((best, o) => this.history.taxFor(o) < this.history.taxFor(best) ? o : best)
        : DECK;
    }
    return origin ? this.taxedExtension(score, origin, c.code === C.sequence && this.extra.some(x => x.code === C.desirae)) : score;
  }

  private fallenSelfDestruction(c: Card) {
    if (!face(c) || !field(c) || c.code === C.fallen || c.destructible === false || c.effectImmune || c.destructionProtected) return BLOCK;
    const endPhase = !this.history.redirect && !this.history.searchLocked && this.inDeck(C.fallen) &&
      !this.spent(C.albion, GY, 1) ? 70 : 0;
    const anubis = this.grave.some(x => x.code === C.anubis && this.canSummon(x)) && (this.room() || c.location === MZ) ? 100 : 0;
    return endPhase + anubis - this.retain(c) - (isBoss(c) || c.code === C.lode || c.code === C.temple ? 150 : 15);
  }

  private fallenDestroyValue() {
    if (!this.extra.some(x => x.code === C.albion)) return BLOCK;
    return Math.max(this.bestRemoval('destroy', this.enemies().filter(face)),
      ...[...this.board, ...this.backrow].map(c => this.fallenSelfDestruction(c)));
  }

  private fallenReviveValue() {
    const ecclesia = [...this.board.filter(face), ...this.grave].some(c =>
      c.code === C.ecclesia || c.code === 55273560 || c.setcode === 0x1d7);
    if (!ecclesia || !this.room() || this.history.redirect) return BLOCK;
    return Math.max(BLOCK, ...[...this.grave, ...this.foeGrave].filter(c =>
      type(c) & MONSTER && this.canSummon(c) && c.targetable !== false).map(c =>
      (this.summonValue(c, C.fallen) - 150) + (c.controller === 1 ? 20 : 0) - this.history.taxFor(GY) * 60));
  }

  private activationValue(c: Card, desc: number): number {
    const id = c.code, i = effectIndex(id, desc), loc = c.location;
    const nativeTrigger = this.p.opcode === 12 && desc === NATIVE_TRIGGER_CONFIRM;
    const initial = loc === HAND || loc === SZ && !face(c);
    if (disabled(c) && field(c) && !initial || !this.canUse(c)) return BLOCK;
    const enemy = this.enemyChain(), threat = this.threat(enemy);
    const canSearch = !this.history.searchLocked;
    const canDraw = !this.history.drawLocked;
    const disruption = !!enemy && !publicProtocolProtection(enemy, this.frame);
    const opp = !this.ownTurn;
    const grave = !this.history.redirect;
    if (GENERIC_HANDTRAPS.has(id)) {
      if (id !== C.imperm && id !== C.ash && id !== C.belle && id !== C.ogre &&
        !guardHandTrapPhase(id, this.ownTurn, this.state.phase, this.state.phase === END)) return BLOCK;
      if (id === C.fuwalos || id === C.purulia) return !this.board.length && !this.backrow.length && canDraw ? 240 : BLOCK;
      if (id === C.droll) return canSearch && (this.state.phase <= MP1 || this.state.phase === MP2) ? 233 : BLOCK;
      if (id === C.imperm && this.frame.chains.length && !enemy) return BLOCK;
      if (id === C.belle) return disruption && (publicEffectMovesFromGrave(enemy) || threat >= 65) ? 235 : BLOCK;
      if (id === C.ogre && !grave) return BLOCK;
      const score = standardHandTrapScore(c, this.frame, {
        stopDraw: () => this.ownStarter() || this.hand.some(x => x.code === C.engraver),
        protectBoard: this.board.length > 0 || this.backrow.length > 0, preserveLightRoute: false,
        priorityFieldTargets: BOSSES, minimumFieldThreat: 60, minimumAshThreat: 60,
        breakingBoard: this.ownTurn && this.foes.length > 0,
      });
      return score !== undefined && score > 0 ? score + 36 : BLOCK;
    }
    if (TRAP_BODIES.has(id)) return this.trapBody(c, i);
    switch (id) {
      case C.mark: return canSearch && (this.inDeck(C.sanctuary) || this.inDeck(C.temple) || this.inDeck(C.anubisJudgment)) ||
        grave && this.inDeck(C.anubisJudgment) ? 310 : BLOCK;
      case C.anubis:
        return loc === HAND ? canSearch && grave && this.inDeck(C.mark) && !this.inHand(C.mark) ? 294 : BLOCK
          : this.bestRemoval() > 0 ? 269 : BLOCK;
      case C.sanctuary:
        if (initial || i < 0) return !this.liveBackrow(id) ? 313 : BLOCK;
        return canSearch && (this.inDeck(C.mark) || this.inDeck(C.serket) || this.inDeck(C.anubis)) ? 280 : BLOCK;
      case C.terraforming: return canSearch && !this.inHand(C.sanctuary) && !this.liveBackrow(C.sanctuary) &&
        this.inDeck(C.sanctuary) ? 306 : BLOCK;
      case C.temple:
        if (initial || i !== 0) return this.backroom() > 0 && (!this.temple() || this.backrow.some(x => !face(x))) ? 281 : BLOCK;
        return grave && this.canSummon(candidate(C.divine, EXTRA)) &&
          this.board.some(x => x.code === C.serket && !disabled(x)) &&
          (this.extra.some(x => !!(type(x) & FUSION) && !(attribute(x) & this.history.effectAttributes)) ||
           this.library.some(x => !!(type(x) & MONSTER) && ![C.anubis, C.serket].some(id => id === x.code))) ? 257 : BLOCK;
      case C.serket:
        if (loc === HAND) return this.canSummon(c) && this.room() && this.temple() ? 249 : BLOCK;
        if (i === 2 || nativeTrigger) {
          const combat = this.history.combat;
          const other = combat && (slot(combat.attacker) === slot(c) ? combat.defender : combat.attacker);
          const targets = other ? this.foes.filter(x => slot(x) === slot(other)) : this.foes;
          return this.battle && targets.some(x => this.serketDestroys(c, x)) ? 254 : BLOCK;
        }
        return canSearch && (this.inDeck(C.sanctuary) || this.inDeck(C.temple)) ? 279 : BLOCK;
      case C.divine:
        if (i === 0) return this.backroom() > 0 && this.grave.some(x => APOPHIS.has(x.code)) ? 283 : BLOCK;
        return this.bestRemoval() > 0 ? 259 : BLOCK;
      case C.heavenlyPrison:
        if (i === 1 || nativeTrigger) return this.room() && this.canSummon(c) && (this.backroom() > 0 || opp || this.foes.length > 0) ? 225 : BLOCK;
        return this.main && this.ownTurn && (this.backrow.some(x => !face(x)) || this.hand.some(x => !!(type(x) & TRAP))) ? 201 : BLOCK;
      case C.impulse: case C.dominus: {
        const mask = id === C.impulse ? IMPULSE_ATTRIBUTES : DOMINUS_ATTRIBUTES;
        if (id === C.impulse && (!enemy || !publicEffectSpecialSummons(enemy) &&
            assessPublicEffect(enemy, this.frame).origin === 'shared-table')) return BLOCK;
        const conflict = loc === HAND && [...this.hand, ...this.board, ...this.grave, ...this.extra]
          .some(x => (attribute(x) & mask) && (!GENERIC_HANDTRAPS.has(x.code)) &&
            (x.location !== EXTRA || this.board.length >= 2 && BOSSES.has(x.code)));
        return disruption && threat >= (conflict ? id === C.impulse ? 95 : 105 : 60) ? (loc === HAND ? 221 : 253) : BLOCK;
      }
      case C.superPoly: {
        const best = this.polyScore();
        return grave && this.discardRoom() && best >= (enemy ? 145 : 119) ? Math.min(293, 205 + best / 3) : BLOCK;
      }
      case C.called:
        return disruption && (!!this.calledRevivalTarget() || !!calledEffectTarget(c, this.frame) ||
          enemy.location === GY && this.foeGrave.some(x => x.code === enemy.card && !!(type(x) & MONSTER))) ? 255 : BLOCK;
      case C.disclosure:
      case C.anubisJudgment:
      case C.solemnJudgment:
      case C.solemnWarning:
      case C.timeSurge:
      case C.goldenForever:
        if (loc === GY && id === C.timeSurge) return this.backroom() > 0 ? 218 : BLOCK;
        if (this.history.pendingSummon?.controller === 1 && [C.solemnWarning, C.solemnJudgment].some(x => x === id))
          return this.history.enemySummons >= 2 || attack(candidate(this.history.pendingSummon.code, MZ)) >= 2300 ? 262 : BLOCK;
        return disruption && threat >= ([C.disclosure, C.solemnWarning, C.solemnJudgment].some(x => x === id) ? 87 : 70) ? 270 : BLOCK;
      case C.daruma: {
        const opposing = this.foes.filter(x => face(x));
        const temple = this.temple();
        const activeOwn = this.board.filter(x => face(x) && (!temple || !APOPHIS.has(x.code)));
        const linkCleanup = opposing.some(x => !!(type(x) & LINK)) && this.board.concat(opposing).some(x => !(type(x) & (LINK | TOKEN)) && face(x));
        return opposing.length > 0 && (linkCleanup && activeOwn.filter(x => type(x) & LINK).length === 0 ||
          opposing.length >= 2 && opposing.length >= activeOwn.length + (enemy ? 0 : 1) ||
          this.battle && opp && Math.max(...opposing.map(attack)) >= (this.state.lp[0] ?? 8000)) ? 273 : BLOCK;
      }
      case C.fenrir:
        if (i === 2 || nativeTrigger) {
          const worthwhile = this.primite ? this.enemies().some(x => this.primiteBanish(x, false) > 0) :
            this.bestRemoval('banish', this.enemies().filter(face)) >= 45;
          return worthwhile ? 266 : BLOCK;
        }
        return i === 1 && canSearch && this.inDeck(C.fenrir) && !this.inHand(C.fenrir) ? 255 : BLOCK;
      case C.lode:
        if (initial || i === 0 && !face(c)) return canSearch ? 292 : BLOCK;
        if (this.primite && this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 &&
          !this.spent(C.fenrir, MZ, 2) && this.board.some(x => x.code === C.fenrir && face(x) &&
            this.history.specialSlots.has(slot(x)) && this.holdFenrir(x) && this.safeBattle(x)) &&
          this.enemies().some(x => this.primiteBanish(x, false) > 0)) return BLOCK;
        return this.room() && !this.history.zombieOnly && !this.history.summonLocked &&
          [...this.library, ...this.hand, ...this.grave].some(x => !!(type(x) & NORMAL) && !TRAP_BODIES.has(x.code)) &&
          !this.board.some(x => this.history.specialSlots.has(slot(x)) && BOSSES.has(x.code) && !disabled(x)) ? 139 : BLOCK;
      case C.beryl:
        if (loc === GY) return canSearch ? 227 : BLOCK;
        if (i === 1) return grave && !this.liveBackrow(C.lode) && this.inDeck(C.trumpet) &&
          (this.inHand(C.lode) || this.inHand(C.drill) || this.backrowHas(C.drill)) ? 189 : BLOCK;
        return this.backroom() > 0 && (this.inDeck(C.lode) || this.inDeck(C.drill)) ? 280 : BLOCK;
      case C.imperial: return loc === HAND ? (opp && this.board.some(normalBody) ? 251 : BLOCK) : this.foes.some(face) ? 275 : BLOCK;
      case C.drill:
        if (loc === GY) return this.backroom() > 0 ? 237 : BLOCK;
        if (this.primite) {
          const best = Math.max(0, ...this.enemies().map(x => this.primiteBanish(x, true)));
          return best >= (enemy || this.ownTurn ? 55 : 87) ? (best >= 130 ? 284 : 256) : BLOCK;
        }
        return this.bestRemoval('banish', this.enemies().filter(face)) >= (enemy || this.ownTurn ? 55 : 87) ? 256 : BLOCK;
      case C.fallen:
        return Math.max(this.fallenDestroyValue(), this.fallenReviveValue()) >= 55 ? 249 : BLOCK;
      case C.engraver:
        if (loc === HAND) return grave && canSearch && (this.inDeck(C.tract) || this.inDeck(C.sanct)) &&
          !(this.inHand(C.tract) && this.readyFiend()) ? 284 : BLOCK;
        if (loc === GY) return this.room() && this.canSummon(c) ? 245 : BLOCK;
        return this.bestRemoval('send', this.foes) >= 55 ? 254 : BLOCK;
      case C.tract:
        if (loc === GY) return this.canSummon(candidate(C.lacrimaFusion, EXTRA)) &&
          this.extra.some(x => [C.lacrimaFusion, C.desirae].some(id => id === x.code)) ? 231 : BLOCK;
        return grave && canSearch && this.library.some(lightFiend) ? 285 : BLOCK;
      case C.sanct:
        return loc === GY ? this.backroom() > 0 ? 172 : BLOCK :
          this.room() && this.canSummon(candidate(C.lurie, MZ)) &&
          (!this.ownTurn || this.state.turn === 1 || !this.foes.length || this.state.phase === MP2 || this.board.every(c => race(c) & FIEND)) ? 247 : BLOCK;
      case C.lurie: return this.room() && this.canSummon(c) ? 289 : BLOCK;
      case C.redLacrima:
        if (loc === GY) {
          if (!opp || !this.room() || !this.grave.some(x => FIENDSMITH_LINKS.has(x.code) && this.canSummon(x))) return BLOCK;
          if (!this.fiendsmith) return 230;
          const threatenedGrave = enemy?.targets?.some(t => slot(t) === slot(c));
          const needsBlocker = this.battle && !this.board.length &&
            this.foes.filter(x => ((x.position ?? 0) & ATTACK) !== 0).reduce((sum, x) => sum + attack(x), 0) >= this.state.lp[0];
          const requiemPlay = this.main && this.grave.some(x => x.code === C.requiem) &&
            !this.spent(C.requiem, MZ, 0);
          return threatenedGrave || needsBlocker || requiemPlay || this.state.phase === END ? 230 : BLOCK;
        }
        return grave && this.library.some(x => FIENDSMITH_SEND.has(x.code)) ? 282 : BLOCK;
      case C.requiem:
        if (i === 1 || loc === GY) return this.board.some(x => lightFiend(x) && [C.desirae, C.lacrimaFusion].some(id => id === x.code)) &&
          this.backroom() > 0 ? 211 : BLOCK;
        return this.canSummon(candidate(C.redLacrima, DECK)) &&
          [...this.hand, ...this.library].some(x => x.code === C.redLacrima || x.code === C.engraver) ? 292 : BLOCK;
      case C.sequence:
        if (i === 1 || loc === GY) return this.backroom() > 0 &&
          this.board.some(x => x.code === C.desirae || x.code === C.caesar || x.code === C.lacrimaFusion) ?
            (this.fiendsmith && this.onBoard(C.desirae) ? 300 : 217) : BLOCK;
        return this.canSummon(candidate(C.lacrimaFusion, EXTRA)) ? 284 : BLOCK;
      case C.agnumday: return this.canSummon(candidate(C.engraver, GY)) && this.room() ? 248 : BLOCK;
      case C.lacrimaFusion: return i === 1 || loc === GY ? this.state.lp[1] <= 1200 || this.grave.some(lightFiend) ? 236 : BLOCK : 277;
      case C.caesar:
        if (loc === GY || i === 2) return canSearch && this.library.some(x => x.code === C.sanct || x.code === C.tract) ? 224 : BLOCK;
        return disruption && (publicEffectSpecialSummons(enemy) || threat >= 62) ? 282 : BLOCK;
      case C.desirae:
        return loc === GY ? this.bestRemoval('send', this.enemies(), false) > 0 ? 266 : BLOCK :
          this.enemies().some(x => this.negate(x, false) >= (enemy ? 80 : 109)) ? 273 : BLOCK;
      case C.silvia: return canDraw && this.library.length > 0 || this.backroom() > 0 ? 208 : BLOCK;
      case C.eldlich:
        if (loc === HAND) return grave && this.hand.some(x => type(x) & (SPELL | TRAP)) &&
          (this.bestRemoval('send') >= 45 || this.ownTurn && this.liveBackrow(C.cursed) &&
            this.hasOtherEldlichCost()) ? 267 : BLOCK;
        return grave && [...this.backrow, ...this.board].some(x => this.eldlichCost(x)) &&
          (this.room() && this.canSummon(c) || !this.inHand(id)) ? 250 : BLOCK;
      case C.cursed:
        if (loc === GY) return grave && this.library.some(x => GOLD_TRAPS.has(x.code) || x.code === C.eldlich) ? 255 : BLOCK;
        return !canSearch || this.state.lp[0] <= 800 ? BLOCK : this.library.some(x => x.code === C.eldlich || GOLD_TRAPS.has(x.code)) ? 277 : BLOCK;
      case C.blackElixir:
      case C.scarlet:
        if (loc === GY) return this.backroom() > 0 && this.library.some(x => GOLD_TRAPS.has(x.code)) ? 241 : BLOCK;
        if (!this.room() || !this.canSummon(candidate(C.eldlich, MZ))) return BLOCK;
        // An Eldlixir resolves before lower chain links and can invalidate their non-Zombie summons.
        if (this.history.chain.some(x => x.controller === 0 && !x.resolved && !x.negated &&
          (TRAP_BODIES.has(x.code) && !(race(candidate(x.code, MZ)) & ZOMBIE) || FUSION_SOURCES.has(x.code)))) return BLOCK;
        if (this.ownTurn && this.main) return 108;
        return enemy && publicEffectClearsBackrow(enemy) || !this.hasLiveEldlich() && (this.state.phase === END || this.battle) ? 241 :
          !this.hasLiveEldlich() && [C.conquistador, C.guardian, C.huaquero, C.goldenForever].some(x => this.backrowHas(x)) ? 237 : BLOCK;
      default: return this.supportActivation(c, i, enemy);
    }
  }

  private supportActivation(c: Card, i: number, enemy?: PublicEffect): number {
    const id = c.code, loc = c.location;
    const removal = this.bestRemoval(), threat = this.threat(enemy);
    const disrupt = !!enemy && !publicProtocolProtection(enemy, this.frame);
    const theirTurn = !this.ownTurn;
    const wipe = this.wipeWorth();
    switch (id) {
      case C.rabbit: {
        const pop = this.bestRemoval('destroy', this.foeBackrow) > 0;
        if (i === 1) return pop ? 249 : BLOCK;
        if (this.backroom() > 0 && this.library.some(x => TRAP_BODIES.has(x.code))) return 278;
        return (this.fiendsmith || this.primite) && i < 0 && this.p.opcode === 12 && pop ? 249 : BLOCK;
      }
      case C.ipMasquerena:
        return theirTurn && this.main && this.board.some(x => x.code !== id && face(x) && !isBoss(x)) &&
          this.extra.some(x => x.code === C.spLittleKnight && this.canSummon(x)) && this.bestRemoval('banish') >= 58 ? 232 : BLOCK;
      case C.spLittleKnight:
        return i === 0 || i < 0 && this.p.opcode === 12 ? this.spFirstEffectValue() :
          disrupt && this.foes.some(face) &&
          (threat >= 100 || this.board.some(x => this.frame.chains.at(-1)?.targets?.some(t => slot(t) === slot(x)))) ? 255 : BLOCK;
      case C.gallant: return i === 1 ? this.room() && this.hand.some(x => race(x) & 256 && this.canSummon(x)) ? 190 : BLOCK :
        !this.history.searchLocked && this.library.some(x => race(x) & 256) ? 247 : BLOCK;
      case C.gustav: return this.effectiveDamage(2000) >= this.state.lp[1] ? 500 : 270;
      case C.liebe: {
        const boosted = { ...c, attack: attack(c) + 2000 };
        if (!this.ownTurn || this.state.phase !== MP1 || attack(c) >= 6000 || !this.safeBattle(boosted)) return BLOCK;
        if (this.foes.length) return 224;
        // Boosting Liebe locks every other attacker for the rest of the turn.
        const current = this.effectiveDamage(this.openAttackPower());
        return current < this.state.lp[1] && this.effectiveDamage(attack(boosted)) > current ? 224 : BLOCK;
      }
      case C.varudras: return (i === 0 ? disrupt && threat >= 64 : removal > 0) ? 277 : BLOCK;
      case C.evolzar: return disrupt && this.enemies().some(x => this.negate(x) >= 92) ? 260 : BLOCK;
      case C.bagooska: return 210;
      case C.redoer:
        if (i !== 1) return 241;
        if (this.primite) return c.overlays?.some(code => {
          const kind = this.redoerKind(code);
          return (kind === TRAP && this.bestRemoval('return', this.enemies().filter(face), false) >= 65) ||
            (kind === SPELL && !this.history.drawLocked && (this.state.phase === END || this.ownTurn && this.main && !this.ownStarter())) ||
            (kind === MONSTER && this.redoerInDanger(c));
        }) ? 251 : BLOCK;
        return c.overlays?.some(code => !!((PRINTED[code]?.[0] ?? 0) & TRAP)) && this.bestRemoval('return') >= 65 ||
          c.overlays?.some(code => !!((PRINTED[code]?.[0] ?? 0) & SPELL)) && !this.history.drawLocked && this.state.phase === END ||
          enemy?.targets?.some(target => slot(c) === slot(target)) ? 251 : BLOCK;
      case C.zeus: return i === 2 || zeusReload(this.p.description) ? 199 : zeusWipe(c, this.frame.chains,
        zeusGain(this.cards, c, x => this.retain(x) * 0.6) >= (enemy && threat >= 85 ? 30 : 75)) ? 278 : BLOCK;
      case C.typhon: return this.bestRemoval('return', this.foes, false) >= 45 ? 249 : BLOCK;
      case C.exciton: return !this.battleLethal() && excitonGain(this.state, c, x => this.retain(x) * 0.6) > 80 && (theirTurn || this.main) ? 276 : BLOCK;
      case C.blackLuster: return 248;
      case C.spider: return this.room() && this.hand.some(x => !!(type(x) & NORMAL) && level(x) <= 4 && this.canSummon(x)) ? 223 : BLOCK;
      case C.aussa: return loc === GY ? !this.history.searchLocked && this.library.some(x => attribute(x) === EARTH) ? 235 : BLOCK :
        this.room() && this.foeGrave.some(x => attribute(x) === EARTH && this.canSummon(x)) ? 210 : BLOCK;
      case C.selene: return i === 0 || this.room() && [...this.grave, ...this.hand].some(x => race(x) === SPELLCASTER && this.canSummon(x)) ? 195 : BLOCK;
      case C.accesscode: return i === 0 || this.bestRemoval('destroy', this.enemies(), false) > 0 ? 260 : BLOCK;
      case C.garura: return !this.history.drawLocked && this.library.length > 0 ? 230 : BLOCK;
      case C.mudragon: return enemy?.targets?.some(t => this.board.some(x => slot(x) === slot(t))) ? 220 : BLOCK;
      case C.micron: return i === 1 && theirTurn && this.extra.some(x => x.code === C.aeon && this.canSummon(x)) ? 228 : BLOCK;
      case C.aeon: return i === 0 && (this.bestRemoval('banish') > 0 || this.foeGrave.length) ? 274 : BLOCK;
      case C.norden: return this.room() && this.grave.some(x => x.location === GY && level(x) <= 4 && this.canSummon(x)) ? 244 : BLOCK;
      case C.flameWingman:
        return i === 0 ? this.battle ? 245 : BLOCK :
          this.canSummon(c) && this.extra.some(x => [C.garura, C.mudragon, C.divine].some(code => code === x.code)) ? 204 : BLOCK;
      case C.albion: return loc === GY ? !this.history.searchLocked && this.inDeck(C.fallen) ? 216 : BLOCK :
        this.extra.some(x => level(x) <= 8 && !!(type(x) & FUSION) && x.code !== id && this.canSummon(x)) ? 240 : BLOCK;
      case C.ecclesia: return loc === GY ? this.bestRemoval('return', this.enemies(), false) >= 70 ? 260 : BLOCK :
        this.canSummon(c) && this.library.some(x => x.code === C.mark) ? 198 : BLOCK;
      case C.baronne:
        if (i === 1) return disrupt && threat >= 60 ? 280 + threat / 10 : BLOCK;
        if (i === 2 || this.state.phase === 2) return BLOCK;
        return removal > 0 ? 263 : BLOCK;
      case C.chengying:
        if (this.p.description === 96) return this.grave.length ? 280 : BLOCK;
        return this.foeGrave.length && this.bestRemoval('banish', this.enemies(), false) > 0 ? 286 : BLOCK;
      case C.dracoBerserker: return i === 1 || disrupt && enemy.location === MZ && this.bestRemoval('banish', this.foes, false) > 0 ? 248 : BLOCK;
      case C.eldlichFusion: return this.room() && (this.inDeck(C.eldlich) || this.grave.some(x => x.code === C.eldlich)) ? 254 : BLOCK;
      case C.talent: return !this.history.drawLocked && this.library.length > 2 || this.foes.length > 0 ? 256 : BLOCK;
      case C.prosperity: return !this.history.searchLocked && !this.history.drawLocked && this.extra.length >= 3 && !this.ownStarter() ? 303 :
        !this.history.searchLocked && !this.history.drawLocked && this.extra.length >= 7 && (this.state.turn === 1 || !this.foes.length) ? 224 : BLOCK;
      case C.differentDimension:
        return theirTurn && disrupt && (publicEffectMovesFromGrave(enemy) ||
          this.bestRemoval('banish', this.foes) >= 75 && publicEffectSpecialSummons(enemy)) ? 243 : BLOCK;
      case C.grayscale: return theirTurn && (this.foes.some(x => face(x) && this.negate(x, false) >= 95) ||
        disrupt && threat >= 90 && publicEffectSpecialSummons(enemy)) ? 248 : BLOCK;
      case C.duster:
      case C.typhoon: return this.bestRemoval('destroy', this.foeBackrow, id !== C.duster) >= 40 ? 273 : BLOCK;
      case C.lightningStorm: return this.foeBackrow.length || this.foes.some(x => face(x) && (x.position ?? 0) & ATTACK) ? 279 : BLOCK;
      case C.evenly: return this.battle && this.enemies().length - this.board.length - this.backrow.length >= 2 ? 297 : BLOCK;
      case C.phantasm: return wipe >= 80 || this.foes.length >= 2 && this.board.length === 0 ? 279 : BLOCK;
      case C.pankratops: return removal >= (enemy || this.ownTurn ? 55 : 90) ? 255 : BLOCK;
      case C.santa: return 212;
      case C.mistake: return this.ownTurn && !this.history.searchLocked && !this.ownStarter() ? 203 : BLOCK;
      case C.skillDrain:
        return disrupt && enemy.location === MZ && this.state.lp[0] > 1000 &&
          this.foes.filter(x => face(x) && !disabled(x)).length > this.board.filter(x => face(x) && !disabled(x) && !normalBody(x)).length ? 254 : BLOCK;
      case C.shadowMirror: return disrupt && this.foes.some(x => attribute(x) === DARK) &&
        this.board.filter(x => attribute(x) === DARK).length < this.foes.filter(x => attribute(x) === DARK).length ? 239 : BLOCK;
      case C.ironWall: return disrupt && this.bestRemoval('banish') >= 85 &&
        !this.hand.some(x => x.code === C.drill || x.code === C.fenrir) ? 212 : BLOCK;
      case C.shadowVirus:
      case C.darkVirus: return this.board.some(x => !isBoss(x) && attribute(x) === DARK) &&
          (this.state.phase === END || this.foeBackrow.length >= 2 || this.foes.length >= 2) ? 237 : BLOCK;
      default: return BLOCK;
    }
  }

  private normal(c: Card) {
    const imperial = c.code === C.imperial && this.board.some(normalBody) && this.foes.some(face);
    const guard = guardNormalSummon(c.code, level(c), imperial);
    if (guard !== undefined) return guard;
    let score = BLOCK;
    switch (c.code) {
      case C.mark: score = this.inDeck(C.sanctuary) || this.temple() ? 302 : 219; break;
      case C.beryl: score = this.inDeck(C.lode) && !this.inHand(C.lode) ? 288 : 242; break;
      case C.imperial: score = imperial ? 285 : BLOCK; break;
      case C.redLacrima: score = this.history.zombieOnly || !this.canUse(c) ? BLOCK : this.readyFiend() ? 182 : 240; break;
      case C.lurie: score = !this.history.zombieOnly && !this.readyFiend() && !this.inHand(C.tract) &&
        this.extra.some(x => x.code === C.requiem) ? 220 : BLOCK; break;
      case C.trumpet: score = this.liveBackrow(C.lode) && this.canSummon(c) || this.inHand(C.mark) || this.inHand(C.beryl) ?
        BLOCK : this.backrowHas(C.drill) || this.state.turn > 1 ? 163 : BLOCK; break;
    }
    return c.location === HAND ? this.taxedExtension(score, HAND, false, true) : score;
  }

  private special(c: Card) {
    const score = this.specialValue(c);
    return c.location === EXTRA && [C.divine, C.requiem, C.sequence, C.agnumday, C.caesar, C.evolzar].some(code => code === c.code)
      ? this.taxedExtension(score, EXTRA, c.code === C.caesar || c.code === C.evolzar)
      : score;
  }

  private eldlichTributeValue(c: Card) {
    if (!(race(c) & ZOMBIE) || !(attribute(c) & LIGHT)) return BLOCK;
    if (c.controller === 1) return this.removal(c, 'send', false) + 140;
    if (isBoss(c)) return -300;
    if (GOLD_TRAPS.has(c.code)) return 220 + (this.inDeck(C.eldlich) ? 35 : 0) - this.retain(c) / 3;
    return 118 - this.retain(c);
  }

  private specialValue(c: Card) {
    const id = c.code;
    if (!this.canSummon(c)) return BLOCK;
    if (id === C.fenrir) return this.board.length === 0 ? 335 : BLOCK;
    if (id === C.anubis) return this.distinctGraveTraps() >= 3 ? 261 : BLOCK;
    if (id === C.serket) return this.temple() ? 247 : BLOCK;
    if (id === C.santa || id === C.gameciel) return this.foes.some(c => this.removal(c, 'send', false) >= 100) ? 316 : BLOCK;
    if (id === C.pankratops) return this.foes.length > this.board.length ? 300 : BLOCK;
    if (c.location !== EXTRA) return BLOCK;
    const guard = guardTurnOneExtraSummon(id, this.state.turn);
    if (guard !== undefined) return guard;
    const bodies = this.board.filter(face), spare = bodies.filter(c => !isBoss(c) && c.code !== C.mark);
    const numberAt = (n: number) => bodies.filter(c => !(type(c) & EXTRA_TYPES) && level(c) === n ||
      type(c) & (FUSION | SYNCHRO) && level(c) === n).length;
    const readyFiends = bodies.filter(lightFiend);
    switch (id) {
      case C.divine: {
        const mats = this.apophisBoard();
        const recover = new Set([...mats, ...this.grave].filter(x => APOPHIS.has(x.code)).map(x => x.code)).size;
        return mats.length >= 2 && !this.onBoard(id) && this.backroom() > 0 && recover >= 1 ? 297 : BLOCK;
      }
      case C.requiem:
        return readyFiends.length >= 1 && !this.history.used.has(usedKey(id, MZ, 0)) &&
          [...this.hand, ...this.library].some(x => x.code === C.redLacrima || x.code === C.engraver) &&
          (readyFiends.some(x => level(x) !== 6) || numberAt(6) < 2) ? 294 : BLOCK;
      case C.sequence:
        if (this.fiendsmith && this.ownTurn && !this.history.redirect && this.facingLiveBoard() &&
          this.equipSequenceForDesirae() && !this.spent(C.sequence, MZ, 0) &&
          this.extra.some(x => x.code === C.desirae && this.canSummon(x))) {
          const materials = readyFiends.filter(x => !isBoss(x) && !(type(x) & TOKEN));
          if (materials.length >= 2 && this.desiraeMaterials([...this.grave, ...materials])) return 312;
        }
        return readyFiends.length >= 2 && (numberAt(6) < 2 || this.extra.some(x => x.code === C.desirae) &&
          this.foes.filter(x => face(x) && !disabled(x)).length >= 2) &&
          this.extra.some(x => x.code === C.lacrimaFusion || x.code === C.desirae) ? 270 : BLOCK;
      case C.agnumday:
        return spare.length >= 2 && readyFiends.length && this.grave.some(x => lightFiend(x) && !(type(x) & LINK)) &&
          (!this.onBoard(C.sequence) || this.onBoard(C.desirae)) ? 205 : BLOCK;
      case C.caesar: return readyFiends.filter(x => level(x) === 6 && !(type(x) & (XYZ | LINK))).length >= 2 &&
          !this.onBoard(id) && this.canUse(c) && !this.history.primiteLock ? 294 : BLOCK;
      case C.silvia: return this.ownTurn && this.discardRoom() && !this.onBoard(id) ? 201 : BLOCK;
      case C.evolzar: return numberAt(6) >= 2 && !this.history.primiteLock && spare.filter(x => level(x) === 6).length >= 2 ? 235 : BLOCK;
      case C.eldlichFusion:
        return this.main && !this.onBoard(id) && (this.hasLiveEldlich() || this.grave.some(x => x.code === C.eldlich)) &&
          Math.max(BLOCK, ...[...bodies, ...this.foes.filter(face)].map(x => this.eldlichTributeValue(x))) >= 65 &&
          (this.inDeck(C.eldlich) || this.grave.some(x => x.code === C.eldlich) || this.foes.length > 0) &&
          (this.state.phase === MP2 || !this.battleLethal()) ? this.taxedExtension(213, EXTRA, true) : BLOCK;
      case C.varudras: return numberAt(10) >= 2 && !this.history.primiteLock ? 273 : BLOCK;
      case C.gustav: {
        if (numberAt(10) < 2) return BLOCK;
        if (this.effectiveDamage(2000) >= this.state.lp[1]) return 489;
        const trainLethal = this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 && !this.foes.length &&
          this.canAttack(c) && this.effectiveDamage(8000) >= this.state.lp[1] &&
          this.effectiveDamage(this.openAttackPower()) < this.state.lp[1] &&
          this.extra.some(x => x.code === C.liebe && this.canSummon(x));
        if (trainLethal) return 396;
        return !this.extra.some(x => x.code === C.varudras) && this.state.turn > 1 ? 246 : BLOCK;
      }
      case C.liebe: {
        if (!this.onBoard(C.gustav) || !this.ownTurn || this.state.phase !== MP1) return BLOCK;
        const boosted = { ...c, attack: attack(c) + 2000 };
        return this.safeBattle(boosted) && (this.foes.length || this.state.lp[1] <= this.effectiveDamage(attack(boosted))) ? 244 : BLOCK;
      }
      case C.bagooska: return numberAt(4) >= 2 && spare.filter(x => level(x) === 4).length >= 2 &&
        !this.onBoard(C.divine) && !this.onBoard(C.fenrir) && (this.state.turn === 1 || this.foes.length > 1) ? 239 : BLOCK;
      case C.redoer: return numberAt(4) >= 2 && spare.filter(x => level(x) === 4).length >= 2 &&
        spare.some(x => level(x) === 4 && TRAP_BODIES.has(x.code)) && !this.history.primiteLock ? 252 : BLOCK;
      case C.gallant: return numberAt(4) >= 2 && spare.filter(x => level(x) === 4).length >= 2 &&
        this.inDeck(C.heavenlyPrison) && !this.inHand(C.heavenlyPrison) && !this.history.primiteLock ? 223 : BLOCK;
      case C.exciton: return numberAt(4) >= 2 && !this.battleLethal() && excitonGain(this.state, c, x => this.retain(x) * 0.6) > 85 && !this.history.primiteLock ? 263 : BLOCK;
      case C.zeus: return this.state.phase === MP2 && this.board.some(x => zeusBase(x) &&
        zeusGain(this.cards, x, y => this.retain(y) * 0.6) >= 75) ? 272 : BLOCK;
      case C.typhon: return this.ownTurn && this.history.ownSummons === 0 && this.bestRemoval('return', this.foes, false) >= 65 &&
        bodies.some(x => (spare.includes(x) || spentInterruption(x)) &&
          attack(x) >= Math.max(...bodies.map(attack))) ? 214 : BLOCK;
      case C.rabbit: return this.backroom() > 0 && this.library.some(x => TRAP_BODIES.has(x.code)) &&
        spare.filter(x => !!(type(x) & 0x20) && !this.holdFenrir(x)).length >= 2 &&
        !this.history.primiteLock ? 237 : BLOCK;
      case C.spider: return spare.some(normalBody) && this.hand.some(x => !!(type(x) & NORMAL) && level(x) <= 4) &&
        !this.history.primiteLock ? 194 : BLOCK;
      case C.ipMasquerena:
        return spare.filter(x => !(type(x) & LINK)).length >= 2 && spare.length >= 3 &&
          this.extra.some(x => x.code === C.spLittleKnight) ? 207 : BLOCK;
      case C.spLittleKnight:
        return spare.length >= 2 && this.bestRemoval('banish', [...this.enemies(), ...this.foeGrave]) >= 60 &&
          !this.history.primiteLock ? 242 : BLOCK;
      case C.blackLuster: return spare.length >= 3 && spare.some(x => level(x) >= 7) && this.state.turn > 1 ? 238 : BLOCK;
      case C.aussa: return spare.length >= 2 && this.foeGrave.some(x => attribute(x) === EARTH && this.canSummon(x)) ? 211 : BLOCK;
      case C.selene:
        return spare.length >= 2 && this.cards.filter(x => !!(type(x) & SPELL) && (x.location === GY || x.location === SZ)).length >= 3 &&
          this.grave.some(x => race(x) === SPELLCASTER && this.canSummon(x)) ? 211 : BLOCK;
      case C.accesscode:
        return spare.some(x => (x.link ?? PRINTED[x.code]?.[1] ?? 0) >= 2 && type(x) & LINK) &&
          (this.foes.length > 0 || this.state.lp[1] <= 5300) ? 267 : BLOCK;
      case C.baronne: case C.chengying: {
        const synchro = spare.some(x => type(x) & TUNER && spare.some(y =>
          !(type(y) & TUNER) && level(x) + level(y) === 10));
        if (!synchro || this.history.primiteLock || !this.canUse(c) || this.onBoard(id)) return BLOCK;
        return id === C.baronne ? 270 : 251;
      }
      case C.dracoBerserker:
      case C.ecclesia:
        return spare.some(x => type(x) & TUNER && spare.some(y => !(type(y) & TUNER) && level(x) + level(y) === 8)) &&
          (id === C.dracoBerserker || this.grave.some(x => x.code === C.albion)) && !this.history.primiteLock ? 244 : BLOCK;
      default: return BLOCK;
    }
  }

  private battleTargets() {
    if (!this.foeBackrow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c))) return this.foes;
    const required = this.foes.filter(c => face(c) && YUBEL_MONSTERS.has(c.code));
    return required.length ? required : this.foes;
  }

  private reflectsDamage(foe: Card) {
    if (!face(foe) || disabled(foe)) return false;
    return REFLECT_DAMAGE_MONSTERS.has(foe.code) || YUBEL_MONSTERS.has(foe.code) ||
      [18377261, 54862960, 6327734].includes(foe.code) && (foe.equipped || this.cards.some(c => {
        const target = c.equippedTo ?? c.equipTarget ?? this.history.equips.get(slot(c));
        return c.location === SZ && face(c) && target && slot(foe) === slot(target);
      }));
  }

  private canAttack(c: Card) {
    return (!this.history.fiendAttacks || !!(race(c) & FIEND)) &&
      (!this.liveBackrow(C.cursed) || !!(race(c) & ZOMBIE));
  }

  private effectiveDamage(amount: number) { return this.history.damageHalved ? Math.floor(amount / 2) : amount; }

  private openAttackPower() {
    return this.history.noDirectAttack ? 0 :
      this.board.filter(c => !!((c.position ?? 0) & ATTACK) && this.canAttack(c) && !this.history.attacked.has(slot(c))).reduce((sum, c) => sum + attack(c), 0);
  }

  private safeBattle(c: Card, targets = this.battleTargets(), direct = !!c.direct && targets === this.foes) {
    if (!this.canAttack(c)) return false;
    return !this.history.noDirectAttack && (direct || !targets.length) && attack(c) > 0 ||
      targets.some(target => this.battleValue(c, target) > 0);
  }

  private serketDestroys(c: Card, foe: Card) {
    return c.code === C.serket && !disabled(c) && foe.destructible !== false &&
      !foe.effectImmune && !foe.destructionProtected &&
      (!foe.code || this.removal(foe, 'destroy', false) > 0);
  }

  private battleLethal(targets = this.battleTargets()) {
    if (!this.ownTurn || this.state.turn <= 1) return false;
    if (!targets.length) return this.effectiveDamage(this.openAttackPower()) >= this.state.lp[1];
    if (targets.length !== 1 || this.history.noDirectAttack) return false;
    const target = targets[0];
    const open = this.openAttackPower();
    return this.board.some(c => {
      if (!this.canAttack(c) || !((c.position ?? 0) & ATTACK) || this.history.attacked.has(slot(c))) return false;
      if (this.serketDestroys(c, target)) return this.effectiveDamage(open - attack(c)) >= this.state.lp[1];
      if (!target.code || !face(target) || this.reflectsDamage(target)) return false;
      const defending = (target.position ?? ATTACK) & (DEFENSE | 8);
      const power = defending ? target.defense ?? 0 : attack(target);
      if (attack(c) <= power) return false;
      return this.effectiveDamage(open - attack(c) + (defending ? 0 : attack(c) - power)) >= this.state.lp[1];
    });
  }

  private spFirstEffectValue() {
    if (this.ownTurn && this.battleLethal()) return BLOCK;
    const removal = this.bestRemoval('banish', [...this.enemies(), ...this.foeGrave]);
    const directCost = this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 ? this.openAttackPower() / 55 : 0;
    return removal > Math.max(0, directCost - 25) ? 251 : BLOCK;
  }


  private setBackrow(c: Card) {
    if (this.backroom() <= 0) return BLOCK;
    if (c.code === C.evenly || c.code === C.typhoon && !this.board.length && !this.backrow.length) return BLOCK;
    const traps = !!(type(c) & TRAP);
    const quick = !!(type(c) & 0x10000);
    if (!traps && !quick || this.backrowHas(c.code) && this.backroom() < 3) return BLOCK;
    if (this.backroom() === 1 && this.inHand(C.sanctuary) && this.library.some(x => APOPHIS.has(x.code))) return BLOCK;
    return (REACTORS.has(c.code) ? 90 : TRAP_BODIES.has(c.code) ? 80 : 56) +
      (c.code === C.serpent || c.code === C.deity ? 10 : 0);
  }

  private command() {
    const options = this.p.choices ?? [];
    const known = new Set<string>(Object.values(L));
    if (options.some(c => !known.has(c.label))) this.fail('unrecognized command label');
    const targets = this.battleTargets();
    const order = rank(options, (o): number => {
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: return 0;
        case L.end: return 0;
        case L.main2: return 2;
        case L.shuffle: return BLOCK;
        case L.activate: case L.chain: return c ? this.activation(c, description(o)) : BLOCK;
        case L.special: return c ? this.special(c) : BLOCK;
        case L.normal: return c ? this.normal(c) : BLOCK;
        case L.setSpell: return c ? this.setBackrow(c) : BLOCK;
        case L.battle: return this.battleLethal(targets) ? 485 : this.board.some(x => face(x) && !!((x.position ?? 0) & ATTACK) && this.safeBattle(x, targets)) ||
          this.inHand(C.evenly) && this.enemies().length - this.board.length - this.backrow.length >= 2 ? 50 : BLOCK;
        case L.attack: return c && this.safeBattle(c, targets) ? 160 + Math.max(0,
          ...targets.map(x => this.battleValue(c, x)), c.direct || !targets.length ? attack(c) / 40 : 0) : BLOCK;
        case L.repos: {
          if (!c || !face(c)) return BLOCK;
          const pos = this.bestPosition(c);
          if (((c.position ?? 0) & pos) !== 0) return BLOCK;
          return c.code === C.bagooska ? 190 : pos === ATTACK && this.state.phase === MP1 && this.safeBattle(c) ? 52 : BLOCK;
        }
        case L.setMonster: return c && c.code === C.trumpet && !this.board.length && this.foes.length > 0 &&
          !this.ownStarter() ? 29 : BLOCK;
        default: return BLOCK;
      }
    });
    const required = order.filter(x => x.item.card?.forced);
    let best = required[0] ?? order[0];
    if (!best) this.fail('empty command prompt');
    let requiredReason = '';
    if (best.score <= 0 && !required.length && !options.some(o => o.label === L.end)) {
      if (this.p.opcode === 11) {
        const enterBattle = order.find(x => x.item.label === L.battle);
        if (enterBattle) {
          best = enterBattle;
          requiredReason = 'Required battle phase · native end turn unavailable';
        }
      } else if (this.p.opcode === 10 && !options.some(o => o.label === L.main2)) {
        const attacks = order.filter(x => x.item.label === L.attack && x.item.card);
        const leastLoss = rank(attacks, ({ item }) => {
          const attacker = this.detail(item.card!);
          if (!targets.length || attacker.direct && targets === this.foes) return 0;
          return -Math.min(...targets.map(target => this.battleLoss(attacker, target)));
        })[0];
        if (leastLoss) {
          best = leastLoss.item;
          requiredReason = 'Required attack · minimize projected loss';
        }
      }
    }
    const c = best.item.card ? this.detail(best.item.card) : undefined;
    if (best.score < 0 && !this.p.forced && !required.length && !requiredReason)
      this.fail('no scored command or legal pass');
    if (c) {
      this.history.lastSelection = undefined;
      this.history.fusionTarget = 0;
      const kind = best.item.label === L.attack ? 'attack' : best.item.label === L.special || best.item.label === L.normal ? 'summon' :
        best.item.label === L.setSpell || best.item.label === L.setMonster ? 'set' : 'activate';
      this.history.intent = { kind, card: c, desc: description(best.item) };
      if (kind === 'attack') this.history.lastAttacker = c;
    } else if (this.p.opcode !== 16) this.history.intent = undefined;
    const reason = requiredReason || (best.score < 0 ? `Required native action · ${best.item.label}` : best.item.label);
    return this.emit({ value: best.item.value }, `${reason}${c ? ' ' + nameOf(c.code) : ''}`, c?.code);
  }

  private source(): Source {
    const resolving = this.history.chain.find(x => x.chainIndex === this.history.solving);
    if (resolving) return { code: resolving.code, desc: resolving.desc, opponent: resolving.controller === 1 };
    const explicit = resolvePromptCardCode(this.p);
    if (explicit) return { code: explicit, desc: this.p.description ?? this.history.intent?.desc ?? 0 };
    const intent = this.history.intent;
    if (intent && intent.kind !== 'attack') return { code: intent.card.code, desc: intent.desc };
    const code = (this.p.description ?? 0) >>> 4;
    return names.has(code) ? { code, desc: this.p.description! } : { code: 0, desc: 0 };
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', C.zeus);
    const p = this.p, source = this.source(), desc = p.description ?? source.desc;
    const described = desc >>> 4;
    const code = resolvePromptCardCode(p) || (names.has(described) ? described : source.code);
    const replay = p.opcode === 13 && p.description === BATTLE_REPLAY_DESCRIPTION;
    let yes = replay ? this.continueBattleReplay() : guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies().length > 0, foeGyLength: this.foeGrave.length,
    });
    const ownEffect = !source.opponent || p.card?.controller === 0;
    if (code === C.spLittleKnight && ownEffect) yes = undefined;
    if (p.opcode === 13 && ownEffect && yes === undefined) {
      switch (desc) {
        case effectId(C.sanctuary, 1):
        case effectId(C.serpent, 1):
          yes = this.backroom() > 0 && this.library.some(x => APOPHIS.has(x.code) && (code !== C.serpent || x.code !== C.serpent));
          break;
        case effectId(C.deity, 0): yes = this.enemies().some(x => this.negate(x, false) >= 55); break;
        case effectId(C.temple, 1):
        case effectId(C.serpent, 0): yes = true; break; // The native trap activation was already scored.
        case effectId(C.disclosure, 3):
          yes = this.backrow.some(x => x.code !== C.disclosure && !face(x) && !!(type(x) & TRAP));
          break;
        case effectId(C.heavenlyPrison, 2): yes = this.backroom() > 0 && this.library.some(x => type(x) & (SPELL | TRAP)); break;
        case effectId(C.eldlich, 2): yes = this.room() && this.canSummon(candidate(C.eldlich, HAND)); break;
        case effectId(C.conquistador, 2): yes = this.bestRemoval('destroy', this.enemies().filter(face), false) > 0; break;
        case effectId(C.huaquero, 2): yes = this.foeGrave.some(x => graveInterruptionTargetValue(x, this.frame) > 0); break;
        case effectId(C.guardian, 2): yes = this.foes.some(x => face(x) && attack(x) > 0); break;
        case effectId(C.glorious, 3): yes = this.bestRemoval('return', this.foes, false) > 0; break;
        case effectId(C.anubisJudgment, 1):
          yes = this.bestRemoval('destroy', this.foes, false) > 0 ||
            this.foes.filter(x => face(x)).reduce((total, x) => total + attack(x), 0) / 2 >= this.state.lp[1];
          break;
        case effectId(C.varudras, 3): yes = this.bestRemoval('destroy', this.enemies(), false) >= 75; break;
        case effectId(C.caesar, 1): yes = this.board.some(x => x.code !== C.caesar && (race(x) & FIEND)); break;
        case effectId(C.drill, 0): yes = false; break; // Native asks only when the on-field condition also waives revealing.
        case effectId(C.timeSurge, 2): yes = this.bestRemoval('banish', this.foes, false) > 0; break;
        case effectId(C.aeon, 2): yes = true; break;
        case effectId(C.flameWingman, 2):
          yes = this.room() && this.hand.some(x => level(x) <= 4 && x.code === C.mark && this.canSummon(x));
          break;
        case effectId(C.phantasm, 1):
          yes = this.room() && this.foeGrave.some(x => this.canSummon(x) && attack(x) >= 1700);
          break;
      }
    }
    const card = p.card ? this.detail(p.card) : this.cards.find(c => c.controller === 0 && c.code === code) ??
      (code ? candidate(code, MZ) : undefined);
    if (yes === undefined && ownEffect && p.opcode === 12 && card) yes = this.activation(card, desc) > 0;
    // Fusion scripts offer a replacement procedure by the replacing card's description.
    if (yes === undefined && p.opcode === 13 && FUSION_SOURCES.has(source.code) && described !== source.code && names.has(described))
      yes = false;
    if (yes === undefined && ownEffect && card && names.has(code) && effectIndex(code, desc) >= 0)
      yes = this.activation(card, desc) > 0;
    if (yes === undefined) this.fail(`unrecognized optional effect ${nameOf(code)} description ${desc}`);
    const value = Number(yes);
    if (p.choices?.length && !p.choices.some(c => c.value === value)) this.fail('missing native yes/no response');
    if (replay)
      return this.emit({ value }, yes ? 'Continue attack after battle replay' : 'Stop attack after battle replay', this.history.lastAttacker?.code);
    if (yes && p.opcode === 12 && card) this.history.intent = { kind: 'activate', card, desc };
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} optional effect ${nameOf(code)} · description ${desc}`, code);
  }

  private option() {
    const source = this.source().code;
    const options = (this.p.choices ?? []).map(choice => {
      const raw = choice.descriptionId ?? (/^\d+$/.test(choice.label) ? Number(choice.label) : NaN);
      if (!Number.isInteger(raw) || raw < 0 || raw > 0xffffffff) this.fail('option without a native description ID');
      const desc = artworkDescription(raw);
      return { choice, desc, code: desc >>> 4, index: desc & 15 };
    });
    if (!options.length) this.fail('empty option prompt');
    const cardSources = new Set(options.map(x => x.code).filter(code => names.has(code)));
    if (cardSources.size > 1 && options.every(x => names.has(x.code))) {
      const best = rank(options, x => {
        const c = this.cards.find(c => c.controller === 0 && c.code === x.code) ?? candidate(x.code, MZ);
        return this.activation(c, x.desc);
      })[0];
      return this.emit({ value: best.item.choice.value }, `Order simultaneous effect ${nameOf(best.item.code)}`, best.item.code);
    }
    const code = cardSources.size === 1 ? [...cardSources][0] : source;
    const lp = this.state.lp[0] ?? 8000;
    const modes = (known: readonly number[]) => options.every(x => x.code === code && known.includes(x.index));
    let preferred: readonly number[] | undefined;
    // Generic string IDs used by the local scripts.
    const addToHand = 1190, sendToGrave = 1191, specialSummon = 1152, setCard = 1153;
    switch (code) {
      case C.temple:
        if (options.every(x => x.code === C.temple)) {
          // Prefer the trap activation permission. Equal descriptions retain wire order.
          preferred = [effectId(C.temple, 1), ...options.map(x => x.desc)];
        }
        break;
      case C.mark:
        if (options.every(x => [addToHand, sendToGrave].includes(x.desc))) {
          const selected = this.history.lastSelection?.code;
          preferred = this.history.searchLocked || selected === C.anubisJudgment && this.temple() &&
            this.grave.some(x => x.code === C.anubis) && this.grave.filter(x => this.graveTrap(x)).length < 3
            ? [sendToGrave, addToHand] : [addToHand, sendToGrave];
        }
        break;
      case C.disclosure:
        if (modes([1, 2])) {
          const enemy = this.enemyChain();
          const sourceCard = this.enemies().find(c => c.code === enemy?.card && c.location === enemy.location && c.sequence === enemy.sequence);
          const recycles = sourceCard && this.removal(sourceCard, 'banish') >= this.removal(sourceCard, 'destroy') + 18;
          preferred = (lp >= 5500 && this.threat(enemy) >= 100 && recycles ? [2, 1] : [1, 2]).map(i => effectId(code, i));
        }
        break;
      case C.fallen:
        if (modes([1, 2])) preferred = (this.fallenDestroyValue() >= this.fallenReviveValue() ? [1, 2] : [2, 1])
          .map(i => effectId(code, i));
        break;
      case C.glorious:
        if (modes([1, 2])) preferred = (this.room() && this.canSummon(candidate(code, MZ)) &&
          (this.hasLiveEldlich() && this.foes.length > 0 || this.board.some(x => level(x) === 10)) ? [1, 2] : [2, 1])
          .map(i => effectId(code, i));
        break;
      case C.lacrimaFusion:
        if (options.every(x => [addToHand, specialSummon].includes(x.desc))) {
          const canExtend = this.room() && this.canSummon(candidate(C.engraver, MZ)) && !this.history.primiteLock;
          preferred = canExtend ? [specialSummon, addToHand] : [addToHand, specialSummon];
        }
        break;
      case C.albion:
        if (options.every(x => [addToHand, setCard].includes(x.desc)))
          preferred = this.backroom() > 0 ? [setCard, addToHand] : [addToHand, setCard];
        break;
      case C.silvia:
        if (modes([1, 2])) preferred = (this.history.drawLocked || this.library.length === 0 ? [1, 2] : [2, 1]).map(i => effectId(code, i));
        break;
      case C.talent:
        if (modes([0, 1, 2])) {
          const steal = this.bestRemoval('return', this.foes.filter(face), false) >= 105;
          preferred = (steal ? [1, 0, 2] : this.history.drawLocked ? [2, 1, 0] : [0, 2, 1]).map(i => effectId(code, i));
        }
        break;
      case C.prosperity:
        if (modes([0, 1])) preferred = (this.extra.length >= 11 && !this.ownStarter() ? [1, 0] : [0, 1]).map(i => effectId(code, i));
        break;
      case C.blackLuster:
        if (modes([1, 2, 3])) preferred = (this.bestRemoval('banish', this.enemies(), false) >= 75 ? [3, 2, 1] :
          this.state.lp[1] <= 6000 && this.state.lp[1] > 3000 && !this.foes.length ? [2, 1, 3] : [1, 3, 2]).map(i => effectId(code, i));
        break;
      case C.lightningStorm:
        if (modes([0, 1])) preferred = (this.foeBackrow.length >= this.foes.filter(c => face(c) && ((c.position ?? 0) & ATTACK)).length ?
          [1, 0] : [0, 1]).map(i => effectId(code, i));
        break;
      case C.darkVirus:
        if (modes([0, 1])) preferred = (this.foeBackrow.filter(x => type(x) & TRAP).length > this.foeBackrow.filter(x => type(x) & SPELL).length ?
          [1, 0] : [0, 1]).map(i => effectId(code, i));
        break;
    }
    const pick = preferred?.map(desc => options.find(x => x.desc === desc)).find(x => x !== undefined);
    if (pick) return this.emit({ value: pick.choice.value }, `Choose ${nameOf(code)} mode ${pick.desc}`, code);
    this.fail(`unrecognized option for ${nameOf(code)} [${options.map(x => x.desc).join(', ')}]`);
  }

  private searchValue(c: Card, source: number, hint: number): number {
    const id = c.code;
    const set = hint === H.set;
    if (source === C.mark || source === C.terraforming || source === C.serket || source === C.sanctuary && !set) {
      if (id === C.sanctuary) return this.inHand(id) || this.liveBackrow(id) ? 128 : 340;
      if (id === C.mark) return this.inHand(id) || this.onBoard(id) ? 150 : 310;
      if (id === C.anubis) return this.inHand(id) ? 101 : this.distinctGraveTraps() >= 3 || !this.inHand(C.mark) && this.inDeck(C.mark) ? 288 : 185;
      if (id === C.serket) return this.temple() && !this.inHand(id) ? 272 : 148;
      if (id === C.temple) {
        if (this.inHand(id) || this.liveBackrow(id)) return 102;
        if (this.liveBackrow(C.sanctuary)) {
          const setApophis = this.backrow.filter(x => APOPHIS.has(x.code) && !face(x));
          const hasPayoff = !this.fiendsmith || this.apophisBoard().length + setApophis.length >= 2 ||
            setApophis.some(x => x.code === C.serpent) && this.inDeck(C.deity);
          return this.ownTurn && this.backroom() > 0 && setApophis.length && hasPayoff ? 324 : 244;
        }
        return 303;
      }
      if (id === C.anubisJudgment) return this.backrow.length >= 2 ? 262 : 188;
    }
    if (source === C.redLacrima && hint === H.send) {
      if (this.fiendsmith) {
        const handAndField = [...this.hand, ...this.board].filter(c => lightFiend(c) && !(type(c) & TOKEN));
        const tractReady = this.extra.some(x => this.canSummon(x) && (x.code === C.lacrimaFusion && handAndField.length >= 2 ||
          x.code === C.desirae && this.desiraeMaterials(handAndField)));
        const hasEngraver = this.grave.some(x => x.code === C.engraver);
        if (id === C.engraver) {
          const enablesSequence = this.onBoard(C.sequence) && !this.spent(C.sequence, MZ, 0) &&
            this.desiraeMaterials([...this.grave, c]) && !this.desiraeMaterials(this.grave);
          return enablesSequence || !hasEngraver && !this.spent(C.engraver, GY, 2) ? 315 : 175;
        }
        if (id === C.tract) return this.grave.some(x => x.code === id) ? 110 : tractReady ? 295 : 145;
        if (id === C.sanct) return 185;
      }
      if (id === C.engraver) return this.grave.some(x => x.code === id) ? 215 : 310;
      if (id === C.tract) return this.grave.some(x => x.code === id) ? 180 : 240;
      if (id === C.sanct) return 195;
    }
    if (source === C.engraver || source === C.caesar) {
      if (id === C.tract) return this.inHand(id) ? 95 : 300;
      if (id === C.sanct) return this.inHand(id) ? 75 : this.readyFiend() ? 235 : 280;
    }
    if (source === C.tract) {
      if (id === C.lurie) return 320;
      if (id === C.engraver) return this.inHand(id) ? 98 : 265;
      if (id === C.redLacrima) return 256;
    }
    if (source === C.lode || source === C.beryl) {
      if (hint === H.send && id === C.trumpet) return 330;
      if (id === C.lode) return this.liveBackrow(id) || this.inHand(id) ? 120 : 310;
      if (id === C.drill) return this.inHand(id) || this.backrowHas(id) ? 102 : this.board.some(normalBody) || this.inHand(C.beryl) ? 310 : 274;
      if (id === C.imperial) return this.board.some(normalBody) && this.foes.some(face) ? 295 : 184;
      if (id === C.beryl) return this.inHand(id) ? 105 : 254;
    }
    if (source === C.cursed) {
      if (hint === H.send) return id === C.eldlich && !this.hasLiveEldlich() && !this.inHand(id) ? 325 : GOLD_TRAPS.has(id) ? 245 : 210;
      if (id === C.eldlich) return this.inHand(id) || this.grave.some(x => x.code === id) || this.hasLiveEldlich() ? 165 : 315;
      const elixirReady = this.inDeck(C.eldlich) && [...ELIXIRS].some(code => this.inHand(code) || this.backrowHas(code));
      if (elixirReady && !this.inHand(id) && !this.backrowHas(id)) {
        if (id === C.conquistador) return 328;
        if (id === C.huaquero) return this.goldenGraveTarget() >= 80 ? 332 : 321;
      }
    }
    if (id === C.serpent && set) return this.backrowHas(id) ? 215 : 325;
    if (id === C.deity && set) return this.backrowHas(id) ? 174 : this.apophisBoard().length > 0 ? 307 : 301;
    if (id === C.embodiment && set) return this.backrowHas(id) ? 115 : 259;
    if (id === C.shadowHat && set) return this.backrowHas(id) ? 128 : this.board.filter(x => TRAP_BODIES.has(x.code)).length >= 2 ? 311 : 249;
    if (id === C.azurune && set) return this.backrowHas(id) ? 132 : this.board.some(x => TRAP_BODIES.has(x.code)) ? 299 : 234;
    if (id === C.scarlet) return this.hasLiveEldlich() || this.backrowHas(id) ? 190 : 286;
    if (id === C.blackElixir) return this.hasLiveEldlich() || this.backrowHas(id) ? 127 : this.ownTurn ? 273 : 217;
    if (id === C.conquistador) return this.backrowHas(id) ? 135 : this.hasLiveEldlich() ? 279 : 223;
    if (id === C.huaquero) return this.backrowHas(id) ? 125 : this.foeGrave.length > 0 ? 277 : 209;
    if (id === C.goldenForever) return this.hasLiveEldlich() && this.board.some(x => race(x) & ZOMBIE && x.code !== C.eldlich) ? 281 : 202;
    if (source === C.prosperity && !this.ownStarter()) {
      if (id === C.sanctuary) return 340;
      if (id === C.mark) return 325;
      if (id === C.terraforming || id === C.anubis) return 315;
      if (id === C.lode || id === C.engraver || id === C.beryl) return 280;
    }
    if (set && REACTORS.has(id)) return this.backrowHas(id) ? 130 : 226;
    return this.retain(c) + (this.inHand(id) ? -35 : 25);
  }

  private summonValue(c: Card, source: number) {
    if (!this.canSummon(c)) return BLOCK;
    const id = c.code;
    if (id === C.divine) return this.onBoard(id) ? 210 : 337;
    if (id === C.eldlich) return this.hasLiveEldlich() && c.location !== GY ? 266 : 340;
    if (source === C.requiem) return (id === C.redLacrima ? 327 : 277) - this.history.taxFor(c.location) * 100;
    if (source === C.redLacrima && FIENDSMITH_LINKS.has(id)) {
      if (id === C.requiem && this.main && !this.history.used.has(usedKey(id, MZ, 0))) return 337;
      if (id === C.sequence && this.extra.some(x => x.code === C.lacrimaFusion || x.code === C.desirae)) return 325;
      return id === C.agnumday && this.grave.some(x => lightFiend(x) && !(type(x) & LINK) && x.code !== C.redLacrima) ? 310 : 265;
    }
    if (source === C.lode) return id === C.trumpet ? 284 + (c.location === HAND ? 0 : 20) : 180;
    if (source === C.sequence || source === C.tract) {
      if (id === C.desirae && source === C.sequence && this.fiendsmith && this.onBoard(C.sequence) &&
        this.facingLiveBoard() && this.equipSequenceForDesirae()) return 390;
      if (id === C.desirae) return this.foes.filter(x => face(x) && !disabled(x)).length >= 2 ||
        !this.extra.some(x => x.code === C.caesar) || this.onBoard(C.caesar) ? 340 : 273;
      if (id === C.lacrimaFusion) return this.grave.some(x => x.code === C.engraver) && !this.onBoard(C.caesar) ? 352 : 295;
    }
    if (source === C.superPoly) return this.polyScore(id) + (id === C.garura && !this.history.drawLocked ? 14 : 0);
    if (source === C.temple && id === C.aeon) return this.foes.length >= 2 ? 306 : 215;
    if (source === C.micron && id === C.aeon) return 338;
    if (id === C.mark) return !this.onBoard(id) && this.inDeck(C.sanctuary) ? 305 : 216;
    if (id === C.engraver) return 308;
    if (id === C.spLittleKnight && source === C.ipMasquerena) return 295;
    return 125 + attack(c) / 30;
  }

  private extraCost(c: Card) {
    if (c.code === C.divine && !this.onBoard(C.divine)) return 18;
    if ([C.requiem, C.sequence, C.lacrimaFusion, C.desirae, C.caesar].some(id => id === c.code)) return 21;
    if ([C.garura, C.mudragon, C.micron, C.aeon].some(id => id === c.code) && this.inHand(C.superPoly)) return 37;
    return 180 - this.retain(c);
  }

  private material(c: Card, source: number, selected: readonly Card[]) {
    const id = c.code;
    const fusion = this.history.fusionTarget;
    if (source === C.zeus && c.location === MZ) return zeusMaterial(c);
    if (source === C.eldlichFusion) return this.eldlichTributeValue(c);
    if (source === C.superPoly && c.controller === 1) {
      const paired = selected.at(-1);
      return (fusion && paired && !this.fusionValue(fusion, c, paired) ? -150 : 0) + 190 + this.removal(c, 'send', false);
    }
    if (c.controller === 1) return this.removal(c, 'send', false) + 160;
    const guard = guardBossCostScore(c, source, isBoss);
    if (guard !== undefined) return guard;
    if (source === C.divine && APOPHIS.has(id)) return 275 + (id === C.serpent && this.inDeck(C.embodiment) ? 35 : 0);
    if (source === C.caesar) return id === C.engraver ? 305 : id === C.lacrimaFusion ? 285 : 205 - this.retain(c);
    if (source === C.requiem) return id === C.lurie ? 322 : id === C.redLacrima ? 312 : 250 - this.retain(c);
    if (source === C.rabbit && this.holdFenrir(c)) return -220;
    if (source === C.sequence && c.location === MZ) return id === C.requiem ? 335 : id === C.redLacrima ? 322 :
      id === C.engraver ? 290 : 160 - this.retain(c);
    if (source === C.sequence && c.location === GY) {
      if (fusion === C.desirae && lightFiend(c) && type(c) & LINK) return id === C.requiem ? 310 : 270;
      return id === C.redLacrima || id === C.lurie ? 240 : id === C.engraver ? 145 : 150;
    }
    if (source === C.varudras || source === C.gustav)
      return id === C.anubis || id === C.heavenlyPrison ? 250 : id === C.glorious ? 245 : 162 - this.retain(c);
    if (source === C.redoer && TRAP_BODIES.has(id)) return 290;
    if (source === C.liebe) return 205 + (c.overlays?.length ?? 0) * 25;
    if (source === C.imperial && normalBody(c)) return 240 - this.retain(c);
    if (source === C.spider && normalBody(c)) return 220 - this.retain(c);
    if (source === C.accesscode && type(c) & LINK) return 181 + 23 * (c.link ?? PRINTED[id]?.[1] ?? 0) - this.retain(c);
    if (source === C.spLittleKnight && type(c) & EXTRA_TYPES) return 260 - this.retain(c);
    if (source === C.ipMasquerena && id === C.ipMasquerena) return 250;
    return 165 - this.retain(c);
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]) {
    const { code, desc } = source;
    const enemy = this.enemyChain() ?? this.frame.chains.findLast(x => x.owner === 1);
    const id = c.code;
    if (material || code === C.eldlichFusion && hint === H.release) return this.material(c, code, selected);
    if (code === C.spLittleKnight && effectIndex(code, desc) !== 1)
      return c.controller === 1 ? this.removal(c, 'banish', true) : BLOCK;
    if (code === C.chengying && hint === H.banish) {
      if (c.controller === 1) return this.removal(c, 'banish', false);
      return c.location === GY ? 170 - this.retain(c) : BLOCK;
    }
    if (code === C.fallen && hint === H.destroy)
      return c.controller === 1 ? this.removal(c, 'destroy', true) : this.fallenSelfDestruction(c);
    if (c.location === EXTRA && c.controller === 0) {
      if (code === C.prosperity || code === C.zeus) return this.extraCost(c);
      if (code === C.fallen && hint === H.send) return id === C.albion ? 330 : this.extraCost(c);
      return this.summonValue(c, code);
    }
    if (code === C.redoer && (c.location & OVERLAY || hint === H.detach)) {
      if (type(c) & TRAP) return this.bestRemoval('return') >= 55 ? 285 : 0;
      if (type(c) & SPELL) return !this.history.drawLocked ? 230 : 0;
      return this.state.phase === END || enemy?.targets?.some(x => this.board.some(b => b.code === code && slot(x) === slot(b))) ? 167 : 0;
    }
    if (c.location & OVERLAY || hint === H.detach) return 180 - this.retain(c) + (id === C.serpent && this.inDeck(C.embodiment) ? 170 : 0);
    if (code === C.called && c.controller === 1 && c.location === GY) {
      const revival = this.calledRevivalTarget();
      if (revival && c.sequence === revival.sequence && id === revival.code) return 600;
      const target = this.frame.chains.length ? calledEffectTarget(candidate(C.called, HAND), this.frame) : undefined;
      if (enemy?.location === GY && c.sequence === enemy.sequence && id === enemy.card) return 520;
      return id === (revival?.code ?? target ?? enemy?.card) ? 460 : graveInterruptionTargetValue(c, this.frame);
    }
    if (code === C.spLittleKnight && effectIndex(code, desc) === 1 && c.controller === 0 && c.location === MZ) {
      const threatened = enemy?.targets?.some(x => slot(x) === slot(c));
      return (guardBossCostScore(c, code, isBoss) ?? 170 - this.retain(c)) + (threatened ? 650 : 0);
    }
    if (hint === H.summon) return this.summonValue(c, code) + (c.controller === 0 ? 0 : 10);
    if (code === C.serket && hint === H.banish)
      return id === C.heavenlyPrison ? c.location === HAND ? 115 : 235 :
        id === C.anubis ? c.location === DECK ? 220 : 130 : 100 - this.retain(c);
    if (c.location === DECK && c.controller === 0) return this.searchValue(c, code, hint);
    if (code === C.prosperity && hint === H.add) return this.searchValue(c, code, hint);
    if (code === C.superPoly && c.location === HAND || hint === H.discard) {
      if (code === C.tract && id === C.lurie) return this.taxedExtension(400, GY) > 0 ? 400 : 10;
      if (id === C.eldlich && code !== C.eldlich && !this.history.redirect) return 220;
      return 165 - this.retain(c);
    }
    if (hint === H.recycle && c.controller === 0 && c.location === GY) {
      if (code === C.anubis) return 200 - this.retain(c) - (APOPHIS.has(id) && this.extra.some(x => x.code === C.divine) ? 90 : 0);
      if (code === C.engraver || code === C.desirae || code === C.lacrimaFusion) {
        if (id === C.lurie) return 270;
        if (id === C.redLacrima) return 245;
        if (id === C.requiem) return this.extra.some(x => x.code === C.desirae) ? 175 : 250;
        return id === C.engraver ? 35 : 190 - this.retain(c) / 4;
      }
    }
    if (code === C.divine && c.location === GY && c.controller === 0 && APOPHIS.has(id))
      return (this.backrowHas(id) ? 0 : 50) + (id === C.serpent ? 235 : id === C.deity ? 210 : 160);
    if (code === C.lacrimaFusion && (c.location === GY || c.location === BANISHED) && c.controller === 0 && hint !== H.recycle)
      return this.summonValue(c, code);
    if (code === C.glorious && c.location === BANISHED && c.controller === 0) return this.searchValue(c, code, H.set);
    if (c.controller === 1) {
      if (this.primite && (code === C.drill || code === C.fenrir) && field(c))
        return this.primiteBanish(c, code === C.drill);
      if (code === C.guardian) return attack(c) / 10 + this.removal(c, 'send');
      if (hint === H.disable || [C.deity, C.shadowHat, C.imperm, C.evolzar].some(x => x === code) ||
        code === C.desirae && c.location !== GY && hint !== H.send) return this.negate(c, code !== C.deity && code !== C.desirae);
      if (code === C.talent && c.location === HAND) return this.retain(c) + (type(c) & MONSTER ? 30 : 0);
      if (code === C.huaquero && c.location === GY) return graveInterruptionTargetValue(c, this.frame);
      const mode: RemovalMode = hint === H.send ? 'send' : hint === H.bounce || hint === H.recycle ? 'return' :
        hint === H.banish || code === C.drill || code === C.fenrir ? 'banish' : 'destroy';
      const targeted = ![C.conquistador, C.aeon, C.timeSurge, C.zeus, C.typhon, C.accesscode, C.redoer].some(x => x === code);
      const window = field(c) ? publicRemovalWindowValue(c, this.history.enemyUsed, { mode, targeted, cards: this.cards, chains: this.frame.chains }) : 0;
      return this.removal(c, mode, targeted) + window / 2;
    }
    if (code === C.eldlich && (hint === H.send || c.location === HAND)) {
      if (c.location === HAND) return (GOLD_TRAPS.has(id) || ELIXIRS.has(id) ? 235 : 160) - this.retain(c) / 2;
      if (effectIndex(code, desc) === 1 || this.history.intent?.card.location === GY) {
        if (id === C.cursed && face(c)) return 320;
        if (this.eldlichCost(c)) {
          if (id === C.serpent && this.inDeck(C.embodiment)) return 258;
          if (GOLD_TRAPS.has(id) || ELIXIRS.has(id)) return 239;
        } else return -280;
      }
      if (id === C.cursed && face(c) && this.hasOtherEldlichCost()) return 44;
    }
    if (code === C.evenly) return this.retain(c) - (isBoss(c) ? 30 : 0);
    if (hint === 526) return 160 - this.retain(c); // Confirm a lower-value card when the cost only reveals it.
    if (code === C.requiem || code === C.sequence || code === C.accesscode && hint !== H.banish)
      return id === C.desirae ? 310 : id === C.lacrimaFusion ? 295 : 140 + attack(c) / 50;
    if (c.location === GY) return 145 - this.retain(c);
    return guardBossCostScore(c, code, isBoss) ?? 130 - this.retain(c);
  }

  private continueBattleReplay() {
    const last = this.history.lastAttacker;
    const attacker = last && this.board.find(c => c.code === last.code && slot(c) === slot(last));
    // The original direct-attack flag belongs to the pre-replay field.
    return !!attacker && this.safeBattle(attacker, this.battleTargets(), false);
  }

  private battleValue(attacker: Card, foe: Card) {
    if (this.serketDestroys(attacker, foe)) {
      const growth = Math.ceil(Math.max(0, foe.baseAttack ?? PRINTED[foe.code]?.[4] ?? attack(foe)) / 2);
      return (this.foes.length === 1 && this.battleLethal([foe]) ? 400 : 120) + growth / 40;
    }
    if (this.reflectsDamage(foe)) return BLOCK;
    return publicBattleAttackValue(attacker, foe, { cards: this.cards });
  }

  private battleLoss(attacker: Card, target: Card) {
    const atk = attack(attacker);
    if (this.serketDestroys(attacker, target)) return 0;
    if (this.reflectsDamage(target)) return atk + 200;
    const defending = !!((target.position ?? 0) & (DEFENSE | 8));
    const power = target.code ? (defending ? target.defense ?? 0 : attack(target)) : 1850;
    const bodyLoss = !defending && power >= atk ? (isBoss(attacker) ? 550 : 300) : 0;
    return Math.max(0, power - atk) + bodyLoss;
  }

  private selection() {
    const p = this.p, rawSource = this.source(), hint = Number(p.hint) || this.history.hint;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const priorLink = this.history.pendingLinkMaterials;
    this.history.pendingLinkMaterials = undefined;
    const linkContinuation = p.opcode === 26 && !!priorLink && selected.length > 0 &&
      selected.length === priorLink.chosen.length && selected.every(c => priorLink.chosen.includes(slot(c)));
    const source = linkContinuation && !rawSource.code ? { ...rawSource, code: priorLink!.target } : rawSource;
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 || p.opcode !== 20 && max < min) this.fail('invalid native selection bounds');
    if (source.code === C.spLittleKnight && effectIndex(source.code, source.desc) !== 1 && p.cancelable &&
      pool.length && pool.every(c => c.controller === 0 && field(c)))
      return this.emit({ cancel: true }, 'Open S:P graveyard target selection', source.code);
    const previousAttacker = this.history.lastAttacker;
    const attacker = previousAttacker && this.board.find(c => c.code === previousAttacker.code && slot(c) === slot(previousAttacker));
    if (p.opcode === 15 && attacker && (hint === H.attack || !source.code) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.frame.chains.length, min, max, pool)) {
      const best = rank(pool, c => this.battleValue(attacker, c))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${nameOf(best.item.code)} for ${nameOf(attacker.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', attacker.code);
      const required = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [required.index] }, `Required attack target ${nameOf(required.item.code)} · minimize damage`, required.item.code);
    }
    const explicitMaterial = MATERIAL_HINTS.has(hint) &&
      pool.some(c => c.location === MZ || c.location === GY);
    const summonIntent = this.history.intent?.kind === 'summon';
    const fusionMaterials = FUSION_SOURCES.has(source.code) &&
      ![H.send, H.destroy, H.banish, H.add, H.summon, H.recycle, H.discard].includes(hint) &&
      !(source.code === C.superPoly && pool.every(x => x.location === HAND)) &&
      !(source.code === C.sequence && effectIndex(source.code, source.desc) === 1);
    const recognizedMaterial = isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES);
    const material = linkContinuation || p.opcode === 20 || explicitMaterial || recognizedMaterial &&
      (summonIntent && !(source.code === C.anubis && hint === H.recycle) || fusionMaterials ||
        source.code === C.ipMasquerena && pool.every(x => x.location === MZ));
    if (!source.code && !hint && !material) this.fail('unrecognized selection source and hint');
    const redoerDetach = this.primite && source.code === C.redoer &&
      (hint === H.detach || pool.length > 0 && [...pool, ...selected].every(c => !!(c.location & OVERLAY)));
    const score = (c: Card) => redoerDetach ? this.redoerDetachScore(c, selected) : this.selectionScore(c, source, hint, material, selected);
    const order = rank(pool, score);
    const reason = `${material ? 'Materials' : 'Selection'} for ${nameOf(source.code)} · hint ${hint || 'none'}`;
    const describe = (c: Card) => `${c.controller === 0 ? 'own' : 'opponent'} ${nameOf(c.code)}`;
    // SELECT_UNSELECT indices address the currently selectable array first, then already selected cards.
    if (p.opcode === 26) {
      const paired = source.code === C.spLittleKnight && effectIndex(source.code, source.desc) !== 0;
      const best = order[0];
      const fullPair = selected.some(x => x.controller === 0) && selected.some(x => x.controller === 1);
      const recover = source.code === C.divine && hint === H.set && selected.length < this.backroom();
      const spare = p.max === 0 && !material ? pool.length + selected.length : max;
      if (p.finishable && (!best || paired && (fullPair || shouldStopPairedUnselect(selected, pool, isBoss)) ||
        selected.length >= spare || (!recover && (material || best.score <= 0)))) {
        return this.emit({ cancel: true }, `Finish ${reason} · ${selected.length} selected`, source.code);
      }
      if (!best) this.fail(`no candidate for ${reason}`);
      if (p.cancelable && selected.length === 0 && best.score <= BLOCK)
        return this.emit({ cancel: true }, `Cancel ${reason} · offered choice violates the current route`, source.code);
      const lastExtraLink = this.history.lastSelection?.location === EXTRA && (type(this.history.lastSelection) & LINK)
        ? this.history.lastSelection.code : 0;
      const targetLink = linkContinuation
        ? priorLink!.target
        : source.code === C.ipMasquerena
          ? (lastExtraLink || C.ipMasquerena)
          : (source.code || lastExtraLink || this.history.intent?.card.code || 0);
      if (material && (linkContinuation || hint === H.link || source.code === C.ipMasquerena ||
        Boolean((PRINTED[targetLink]?.[0] ?? 0) & LINK) && pool.every(c => c.location === MZ))) {
        this.history.pendingLinkMaterials = { target: targetLink, chosen: [...selected.map(slot), slot(best.item)] };
      }
      this.rememberSelection(best.item);
      return this.emit({ indices: [best.index] }, `${reason} · pick ${describe(best.item)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const indices = this.selectTributes(pool, min, max, score);
      return this.emit({ indices }, `Tribute ${indices.map(i => describe(pool[i])).join(', ')} for ${nameOf(source.code)}`, source.code);
    }
    if (pool.length < min) this.fail(`insufficient candidates for ${reason}`);
    const multi = source.code === C.divine && hint === H.set || redoerDetach ||
      [C.deity, C.desirae, C.shadowHat].some(x => x === source.code) && hint === H.disable ||
      source.code === C.aeon && hint === H.banish;
    const eligible = order.filter((entry, index) => {
      if (redoerDetach) {
        const kind = this.redoerKind(entry.item.code, type(entry.item));
        return !kind || order.findIndex(x => this.redoerKind(x.item.code, type(x.item)) === kind) === index;
      }
      return source.code !== C.divine || hint !== H.set || order.findIndex(x => x.item.code === entry.item.code) === index;
    });
    const count = multi ? Math.max(min, Math.min(max, eligible.filter(x => x.score >= 40).length)) : min;
    const picks = eligible.slice(0, count);
    if (picks.length < min) this.fail(`cannot meet minimum for ${reason}`);
    if (picks.length === 1) this.rememberSelection(picks[0].item);
    return this.emit({ indices: picks.map(x => x.index) }, `${reason} · ${picks.map(x => describe(x.item)).join(', ') || 'choose none'}`, picks[0]?.item.code);
  }

  private rememberSelection(card: Card) {
    this.history.lastSelection = card;
    if (card.location === EXTRA && card.controller === 0 && type(card) & FUSION) this.history.fusionTarget = card.code;
  }

  private places() {
    const source = this.source().code;
    const count = Math.max(1, this.p.count ?? 1);
    const options = this.p.places ?? [];
    const order = rank(options, place => {
      if (this.p.opcode === 24) return Number(place.controller === 1) * 50 + Number(place.location === MZ) * 20 - Math.abs(place.sequence - 2);
      if (place.controller === 1) return -50;
      if (place.location === SZ && place.sequence === 5 && source === C.sanctuary) return 70;
      if (place.location === MZ && place.sequence >= 5) return (PRINTED[source]?.[0] ?? 0) & LINK ? 52 : 12;
      const imperm = place.location === SZ && place.sequence < 5 && this.history.impermColumns.has(place.sequence);
      const mirrored = place.location === SZ && this.foeBackrow.some(c => c.sequence === 4 - place.sequence && !face(c));
      return 30 - Math.abs(place.sequence - 2) - (mirrored ? 10 : 0) - (imperm ? 200 : 0);
    });
    if (!Number.isInteger(count) || count > order.length) this.fail(`need ${count} offered places`);
    const ordered = order.slice(0, count);
    return this.emit({ indices: ordered.map(o => o.index) }, `Choose native zone(s) ${ordered.map(o => slot(o.item)).join(', ')}`, source);
  }

  private bestPosition(c: Card) {
    if (c.code === C.bagooska) return DEFENSE;
    if (type(c) & LINK) return ATTACK;
    const canAttack = this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 && this.safeBattle(c);
    return publicBattlePosition(c, this.cards, canAttack);
  }

  private position() {
    const id = resolvePromptCardCode(this.p);
    const own = this.history.intent?.card;
    const c = this.p.card ? this.detail(this.p.card) : own?.code === id ? own : candidate(id, MZ);
    const wanted = this.bestPosition(c);
    const choices = this.p.choices ?? [];
    const score = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2];
    const value = score.find(pos => choices.some(x => x.value === pos));
    if (value === undefined) this.fail('no legal battle position');
    return this.emit({ value }, `Position ${value} for ${nameOf(id)}`, id);
  }

  private counters() {
    const count = this.p.count;
    const cards = (this.p.cards ?? []).map(c => this.detail(c));
    if (count === undefined || !Number.isInteger(count) || count < 0) this.fail('invalid counter request');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const entry of rank(cards, c => c.controller === 1 ? 250 + this.removal(c, 'send') : 180 - this.retain(c))) {
      counts[entry.index] = Math.min(remaining, entry.item.available ?? 0);
      remaining -= counts[entry.index];
    }
    if (remaining) this.fail('offered counter capacities cannot meet the requested total');
    return this.emit({ counts }, `Allocate ${count} native counters`);
  }

  private declareFlags() {
    const source = this.source().code;
    const options = this.p.choices ?? [];
    const count = this.p.count ?? 1;
    const valueOf = this.p.opcode === 140 ? race : attribute;
    const order = rank(options, o => {
      const own = this.board.filter(c => face(c) && (valueOf(c) & o.value)).length;
      const enemy = this.foes.filter(c => face(c) && (valueOf(c) & o.value)).length;
      if (source === C.mudragon) return own * 45;
      if (source === C.micron) {
        const protectedAttribute = this.board.find(c => c.code === C.micron);
        return (protectedAttribute && attribute(protectedAttribute) !== o.value ? 45 : 0) + own * 5;
      }
      return enemy * 14 + own * 9;
    });
    if (count <= 0 || order.length < count) this.fail('missing native race or attribute options');
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${this.p.opcode === 140 ? 'race' : 'attribute'}`, source);
  }

  private declareCard() {
    const source = this.source().code;
    const filters = this.p.filters ?? [];
    const pool = this.p.announceCards ?? [...this.hand, ...this.grave, ...this.library];
    const knownOwn = [...this.library, ...this.grave, ...this.hand];
    const candidates = pool.filter(c => c.code > 0 && !(type(c) & TOKEN) && (!c.alias || c.alias === c.code) && this.matchesDeclaration(c, filters));
    const order = rank(candidates, c => {
      if (source === C.lode) return knownOwn.some(x => x.code === artworkCode(c.code)) ? 250 + attack(c) / 30 : -100;
      return this.foes.filter(x => x.code === artworkCode(c.code) && face(x)).reduce((n, x) => n + this.removal(x, 'send'), 0) +
        this.foeGrave.filter(x => x.code === artworkCode(c.code)).length * 45;
    });
    if (!order.length || (source === C.lode && order[0].score < 0)) this.fail('no declarable card for active strategy');
    const code = order[0].item.code;
    return this.emit({ value: code }, `Declare physical card ${nameOf(artworkCode(code))}`, artworkCode(code));
  }

  private selectTributes(pool: readonly Card[], min: number, max: number, score: (c: Card) => number) {
    if (min < 0 || max < 0) this.fail('invalid tribute bounds');
    type Group = { indices: number[]; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0 }]]);
    for (const [index, card] of pool.entries()) {
      const next = new Map(groups);
      for (const [key, g] of groups) {
        if (g.indices.length >= max) continue;
        const weight = Math.min(min, Number(key.split(':')[1]) + (card.tribute ?? 1));
        const count = g.indices.length + 1;
        const cost = g.score + score(card);
        const id = `${count}:${weight}`;
        if (cost > (next.get(id)?.score ?? -Infinity)) next.set(id, { indices: [...g.indices, index], score: cost });
      }
      groups = next;
    }
    const legal = [...groups].filter(([key]) => Number(key.split(':')[1]) === min).map(([, group]) => group);
    const best = legal.sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no tribute combination reaches release value ${min}`);
    return best.indices;
  }

  private sum() {
    const p = this.p, target = p.target, mode = p.mode ?? 0;
    if (target === undefined || !Number.isInteger(target) || target <= 0 || mode !== 0 && mode !== 1) this.fail('malformed native sum');
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const maximum = Math.min(63 - mandatory.length, mode === 1 ? pool.length : (p.max || pool.length));
    const min = p.min ?? 0;
    const source = this.source().code;
    type Group = { indices: number[]; high: number; low: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0:0:0', { indices: [], high: 0, low: 0, least: Infinity, score: 0 }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      const fixed = index < mandatory.length;
      const parameter = (c.parameter ?? level(c)) >>> 0;
      const low = parameter & 0x80000000 ? parameter & 0x7fffffff : parameter & 0xffff;
      const high = parameter & 0x80000000 ? low : (parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= maximum) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.high + value;
          const floor = g.low + Math.min(low, high);
          const least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const score = g.score + (fixed ? 0 : this.material(c, source, []));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, high: total, low: floor, least, score });
        }
      }
      groups = next;
    }
    const legal = [...groups.values()].filter(g => mode === 1 ? g.high >= target :
      g.high === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0));
    const best = legal.sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for native sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${nameOf(source)} · ${best.indices.map(i => nameOf(pool[i].code)).join(', ')}`, source);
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
      } else if (op >= 0x40000102 && op <= 0x40000104) stack.push(Number(!!(pop() & [type(c), race(c), attribute(c)][op - 0x40000102])));
      else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const pool = (this.p.cards ?? []).map(c => this.detail(c));
        const source = this.source().code;
        if (!pool.length) this.fail('empty native sort');
        const order = rank(pool, c => this.p.opcode === 21 ? this.activation(c, c.description ?? 0) :
          this.searchValue(c, source, Number(this.p.hint) || this.history.hint));
        return this.emit({ indices: order.map(c => c.index) }, this.p.opcode === 21 ? 'Order simultaneous chain effects' : 'Order native cards by resource value', source);
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const choice = this.p.choices?.find(x => x.value === 2);
        if (!choice) this.fail('rock-paper-scissors response is missing');
        return this.emit({ value: choice.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.declareFlags();
      case 142: return this.declareCard();
      case 143: {
        const order = rank(this.p.choices ?? [], o => this.foes.filter(c => face(c) && level(c) === Number(o.label)).length);
        if (!order.length) this.fail('no native number choices');
        return this.emit({ value: order[0].item.value }, `Declare number ${order[0].item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`ApophisPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class ApophisPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: ApophisDeck;
  private readonly memory = new Memory();

  constructor(deck: ApophisDeck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state), prompt = view.prompt!;
    // Declarations return a physical passcode. Strategy views normalize all other identities.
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
      program: 'apophis' as const, turn: m.turn, decisions: m.decisions,
      locks: {
        zombieOnly: m.zombieOnly, primiteLock: m.primiteLock, fiendAttacks: m.fiendAttacks,
        summonLocked: m.summonLocked, drawLocked: m.drawLocked, searchLocked: m.searchLocked,
        effectAttributes: m.effectAttributes,
      },
      trace: [...m.trace],
    };
  }
}
