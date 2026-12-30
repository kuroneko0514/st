import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain, spentInterruption } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicRemovalWindowValue,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicChainNegationTargetValue, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectNegatesFaceupBoard, publicEffectOnlyNegatesFieldTargets, publicEffectThreatensFieldTarget,
  publicEffectUsesOpponentFieldMaterials, publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection,
  publicSelectionDetails, type PublicEffect,
} from './SharedPublicEffects.ts';
import { DRAW_HAND_TRAPS, HAND_TRAPS, isDrawTax, standardHandTrapScore, type UtilityFrame } from './SharedUtilityPolicy.ts';

// Canonical IDs from the four YDKs, CARDS_MANIFEST.md and the local zh-CN CDB.
// Waboku and Tri-and-Guess are supported by the same defensive and nurse policies.
export const CHAINBURN_CARDS = {
  lavaGolem: 102380, // 熔岩魔神
  mahama: 545781, // 妖龙 摩诃摩
  decode: 1861629, // 解码语者
  oneForOne: 2295440, // 一对一
  phoenix: 2857636, // 梦幻崩影·凤凰
  albaLenatus: 3410461, // 深渊龙 白界转生龙
  rollback: 6351147, // 事务回滚
  gabrion: 6616912, // 时械神 加百利恩
  tornadoDragon: 6983839, // 龙卷龙
  michion: 7733560, // 时械神 米奇恩
  lordPrison: 9822220, // 天狱之王
  imperm: 10045474, // 无限泡影
  tyrant: 11443677, // 青眼暴君龙
  garura: 11765832, // 共命之翼 迦楼罗
  cowboy: 12014404, // 我我我枪手
  ash: 14558127, // 灰流丽
  barrel: 18252559, // 内置式爆弹
  scarecrow: 18964575, // 速攻稻草人
  fader: 19665973, // 消战者
  ultimate: 23995346, // 青眼究极龙
  justDesserts: 24068492, // 自业自得
  liebe: 26096328, // 超重型炮塔列车 破天巨爱
  secretBarrel: 27053506, // 内置式机枪
  timeMaiden: 27107590, // 时械巫女
  celestial: 28890974, // 光神化
  sp: 29301450, // S：P小夜骑士
  ojama: 29843091, // 扰乱三人组
  sundion: 33015627, // 时械神 桑达伊恩
  peace: 33782437, // 一时休战
  piri: 33907039, // 皮里·雷斯地图
  burialGoods: 35726888, // 愚蠢的副葬
  roar: 36361633, // 威吓之咆哮
  ceasefire: 36468556, // 停战协定
  unicorn: 38342335, // 梦幻崩影·独角兽
  giftCard: 39526584, // 礼品卡
  badReaction: 40633297, // 药物的副作用
  starvingVenom: 41209827, // 凶饿毒融合龙
  linkuriboh: 41999284, // 连接栗子球
  alternativeUltimate: 43228023, // 青眼究极亚龙
  flareMetal: 44405066, // 真红眼钢炎龙
  cardcar: 45812361, // 卡片汽车·D
  exciton: 46772449, // 励辉士 入魔蝇王
  superPoly: 48130397, // 超融合
  ark: 48739166, // No.101 寂静荣誉方舟骑士
  thunderKing: 48770333, // 雷击坏兽 雷鸣龙王
  dora: 49032236, // No.81 超重型炮塔列车 优越多拉炮
  extravagance: 49238328, // 强欲而金满之壶
  paths: 50470982, // 命运的分岔道
  destinedBomb: 51208877, // 命运怀抱的爆弹
  torrential: 53582587, // 激流葬
  darkRuler: 54693926, // 冥王结界波
  mudragon: 54757758, // 沼地的泥龙王
  neoUltimate: 56532353, // 真青眼究极龙
  utopiaLightning: 56832966, // 闪光No.39 希望皇 霍普·电光皇
  gustav: 56910167, // 超重型炮塔列车 古斯塔夫最大炮
  demise: 59750328, // 削命的宝札
  spiritDragon: 59822133, // 青眼精灵龙
  raphion: 60222213, // 时械神 拉法恩
  cylinder: 62279055, // 魔法筒
  jizukiru: 63941210, // 坏星坏兽 席兹奇埃鲁
  ip: 65741786, // I：P百变莱娜
  dimensionWall: 67095270, // 次元壁
  nurse: 67316075, // 堕天使护士-蕾菲库儿
  scales: 67443336, // 裁决的天秤
  albaz: 68468459, // 阿不思的落胤
  dragostapelia: 69946549, // 捕食植物 犀角龙
  upstart: 70368879, // 成金哥布林
  varudras: 70636044, // 终戒超兽-武尔德拉斯
  underclock: 77058170, // 降频承办员
  shackles: 79323590, // 魔力之枷
  triphyoverutum: 79864860, // 捕食植物 露松藤三头龙
  trapTrick: 80101899, // 蛊惑谋陷
  foolish: 81439173, // 愚蠢的埋葬
  castel: 82633039, // 鸟铳士 卡斯泰尔
  ring: 83555666, // 破坏轮
  utopia: 84013237, // No.39 希望皇 霍普
  prosperity: 84211599, // 金满而谦虚之壶
  stAzamina: 85065943, // 圣蓟花
  borrelsword: 85289965, // 刺刀枪管龙
  banishment: 87112784, // 堕天使的追放
  ultimateSpirit: 89604813, // 青眼究极灵龙
  painGainer: 90162951, // No.35 极饿捕鸟蛛
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  chainStrike: 91623717, // 连锁爆击
  typhon: 93039339, // 灾厄之星 提·丰
  veiler: 97268402, // 效果遮蒙者
  chaosHunter: 97940434, // 混沌猎人
  accumulatedFortune: 98444741, // 积累的幸福
  duality: 98645731, // 强欲而谦虚之壶
  linkSpider: 98978921, // 连接蜘蛛
  fiveHeaded: 99267150, // 五神龙
  slumber: 99330325, // 遭受妨碍的坏兽安眠
  waboku: 12607053, // 和睦的使者
  triAndGuess: 73988674, // 三位一择
  // Sideboard cards from the supplied YDKs.
  cosmic: 8267140, // 宇宙旋风
  storm: 14532163, // 闪电风暴
  evenly: 15693423, // 颉颃胜负
  moles: 31044787, // 鼬鼠大暴发
  gravedigger: 31548215, // 墓穴洞
  judgment: 41420027, // 神之宣告
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  twinTwisters: 43898403, // 双龙卷
  floodgateHole: 69599136, // 无底的落穴
  barrelBehindDoor: 78783370, // 地狱的冷枪
  droll: 94145021, // 小丑与锁鸟
} as const;

const C = CHAINBURN_CARDS;
// Printed type, level/rank, attribute, race, ATK and DEF. Native field values take precedence.
const PRINTED: Readonly<Record<number, readonly [number, number, number, number, number, number]>> = {
  [C.lavaGolem]: [0x2000021, 8, 4, 8, 3000, 2500],
  [C.mahama]: [0x1021, 5, 16, 8192, 0, 2500],
  [C.decode]: [0x4000021, 3, 32, 16777216, 2300, 0],
  [C.oneForOne]: [0x2, 0, 0, 0, 0, 0],
  [C.phoenix]: [0x4000021, 2, 4, 8, 1900, 0],
  [C.albaLenatus]: [0x61, 8, 32, 8192, 2500, 2500],
  [C.rollback]: [0x4, 0, 0, 0, 0, 0],
  [C.gabrion]: [0x21, 10, 2, 4, 0, 0],
  [C.tornadoDragon]: [0x800021, 4, 8, 8388608, 2100, 2000],
  [C.michion]: [0x21, 10, 4, 4, 0, 0],
  [C.lordPrison]: [0x21, 10, 32, 256, 3000, 3000],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.tyrant]: [0x61, 8, 16, 8192, 3400, 2900],
  [C.garura]: [0x61, 6, 32, 512, 1500, 2400],
  [C.cowboy]: [0x800021, 4, 1, 1, 1500, 2400],
  [C.ash]: [0x1021, 3, 4, 16, 0, 1800],
  [C.barrel]: [0x4, 0, 0, 0, 0, 0],
  [C.scarecrow]: [0x21, 1, 1, 32, 0, 0],
  [C.fader]: [0x21, 1, 32, 8, 0, 0],
  [C.ultimate]: [0x41, 12, 16, 8192, 4500, 3800],
  [C.justDesserts]: [0x4, 0, 0, 0, 0, 0],
  [C.liebe]: [0x800021, 11, 1, 32, 4000, 4000],
  [C.secretBarrel]: [0x4, 0, 0, 0, 0, 0],
  [C.timeMaiden]: [0x21, 1, 16, 4, 0, 0],
  [C.celestial]: [0x10002, 0, 0, 0, 0, 0],
  [C.sp]: [0x4000021, 2, 32, 1, 1600, 0],
  [C.ojama]: [0x4, 0, 0, 0, 0, 0],
  [C.sundion]: [0x21, 10, 16, 4, 4000, 4000],
  [C.peace]: [0x2, 0, 0, 0, 0, 0],
  [C.piri]: [0x2, 0, 0, 0, 0, 0],
  [C.burialGoods]: [0x2, 0, 0, 0, 0, 0],
  [C.roar]: [0x4, 0, 0, 0, 0, 0],
  [C.ceasefire]: [0x4, 0, 0, 0, 0, 0],
  [C.unicorn]: [0x4000021, 3, 32, 8, 2200, 0],
  [C.giftCard]: [0x4, 0, 0, 0, 0, 0],
  [C.badReaction]: [0x20004, 0, 0, 0, 0, 0],
  [C.starvingVenom]: [0x61, 8, 32, 8192, 2800, 2000],
  [C.linkuriboh]: [0x4000021, 1, 32, 16777216, 300, 0],
  [C.alternativeUltimate]: [0x61, 12, 16, 8192, 4500, 3800],
  [C.flareMetal]: [0x800021, 7, 32, 8192, 2800, 2400],
  [C.cardcar]: [0x21, 2, 1, 32, 800, 400],
  [C.exciton]: [0x800021, 4, 16, 8, 1900, 0],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.ark]: [0x800021, 4, 2, 64, 2100, 1000],
  [C.thunderKing]: [0x21, 9, 16, 4096, 3300, 2100],
  [C.dora]: [0x800021, 10, 1, 32, 3200, 4000],
  [C.extravagance]: [0x2, 0, 0, 0, 0, 0],
  [C.paths]: [0x4, 0, 0, 0, 0, 0],
  [C.destinedBomb]: [0x4, 0, 0, 0, 0, 0],
  [C.torrential]: [0x4, 0, 0, 0, 0, 0],
  [C.darkRuler]: [0x2, 0, 0, 0, 0, 0],
  [C.mudragon]: [0x61, 4, 2, 8388608, 1900, 1600],
  [C.neoUltimate]: [0x61, 12, 16, 8192, 4500, 3800],
  [C.utopiaLightning]: [0x800021, 5, 16, 1, 2500, 2000],
  [C.gustav]: [0x800021, 10, 1, 32, 3000, 3000],
  [C.demise]: [0x2, 0, 0, 0, 0, 0],
  [C.spiritDragon]: [0x2021, 9, 16, 8192, 2500, 3000],
  [C.raphion]: [0x21, 10, 8, 4, 0, 0],
  [C.cylinder]: [0x4, 0, 0, 0, 0, 0],
  [C.jizukiru]: [0x21, 10, 16, 32, 3300, 2600],
  [C.ip]: [0x4000021, 2, 32, 16777216, 800, 0],
  [C.dimensionWall]: [0x4, 0, 0, 0, 0, 0],
  [C.nurse]: [0x21, 4, 32, 4, 1400, 600],
  [C.scales]: [0x4, 0, 0, 0, 0, 0],
  [C.albaz]: [0x21, 4, 32, 8192, 1800, 0],
  [C.dragostapelia]: [0x61, 8, 32, 1024, 2700, 1900],
  [C.upstart]: [0x2, 0, 0, 0, 0, 0],
  [C.varudras]: [0x800021, 10, 32, 8388608, 3000, 3000],
  [C.underclock]: [0x4000021, 2, 32, 16777216, 1000, 0],
  [C.shackles]: [0x20002, 0, 0, 0, 0, 0],
  [C.triphyoverutum]: [0x61, 9, 32, 1024, 3000, 3000],
  [C.trapTrick]: [0x4, 0, 0, 0, 0, 0],
  [C.foolish]: [0x2, 0, 0, 0, 0, 0],
  [C.castel]: [0x800021, 4, 8, 512, 2000, 1500],
  [C.ring]: [0x4, 0, 0, 0, 0, 0],
  [C.utopia]: [0x800021, 4, 16, 1, 2500, 2000],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.stAzamina]: [0x61, 10, 32, 33554432, 0, 4000],
  [C.borrelsword]: [0x4000021, 4, 32, 8192, 3000, 0],
  [C.banishment]: [0x2, 0, 0, 0, 0, 0],
  [C.ultimateSpirit]: [0x2021, 12, 16, 8192, 3500, 4000],
  [C.painGainer]: [0x800021, 10, 32, 2048, 0, 0],
  [C.zeus]: [0x800021, 12, 16, 32, 3000, 3000],
  [C.bagooska]: [0x800021, 4, 1, 8, 2100, 2000],
  [C.chainStrike]: [0x10002, 0, 0, 0, 0, 0],
  [C.typhon]: [0x800021, 12, 32, 8, 2900, 2900],
  [C.veiler]: [0x1021, 1, 16, 2, 0, 0],
  [C.chaosHunter]: [0x21, 7, 32, 8, 2500, 1600],
  [C.accumulatedFortune]: [0x4, 0, 0, 0, 0, 0],
  [C.duality]: [0x2, 0, 0, 0, 0, 0],
  [C.linkSpider]: [0x4000021, 1, 1, 16777216, 1000, 0],
  [C.fiveHeaded]: [0x61, 12, 32, 8192, 5000, 5000],
  [C.slumber]: [0x2, 0, 0, 0, 0, 0],
  [C.waboku]: [0x4, 0, 0, 0, 0, 0],
  [C.triAndGuess]: [0x4, 0, 0, 0, 0, 0],
  [C.cosmic]: [0x10002, 0, 0, 0, 0, 0],
  [C.storm]: [0x2, 0, 0, 0, 0, 0],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.moles]: [0x4, 0, 0, 0, 0, 0],
  [C.gravedigger]: [0x4, 0, 0, 0, 0, 0],
  [C.judgment]: [0x100004, 0, 0, 0, 0, 0],
  [C.fuwalos]: [0x21, 4, 8, 512, 100, 600],
  [C.twinTwisters]: [0x10002, 0, 0, 0, 0, 0],
  [C.floodgateHole]: [0x4, 0, 0, 0, 0, 0],
  [C.barrelBehindDoor]: [0x100004, 0, 0, 0, 0, 0],
  [C.droll]: [0x21, 1, 8, 2, 0, 0],
};

export type ChainBurnDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
type Card = GuardrailCard & {
  attribute?: number; race?: number; status?: number; alias?: number; overlays?: number[];
  description?: number; direct?: boolean; forced?: boolean; tribute?: number; parameter?: number;
  available?: number; linkMarker?: number;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; cancelable?: boolean; finishable?: boolean;
  code?: number; description?: number; hint?: number | string; count?: number; min?: number; max?: number;
  mode?: number; target?: number; choices?: Choice[]; card?: Card; cards?: Card[]; selected?: Card[];
  mandatory?: Card[]; places?: Place[];
};
export type ChainBurnState = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[];
  counts?: Record<string, number>[]; prompt?: Prompt | null;
};
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };
type Link = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  negated?: boolean; resolved?: boolean; copied?: number; fusion?: number; targets?: Place[]; milled?: number;
  trapActivation?: boolean; spentTrapBudget?: boolean; setImperm?: boolean;
};
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc: number; copied?: number; fusion?: number; summonKey?: string };

const { DECK, HAND, MZ, SZ, GY, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP, FACE_DOWN } = SHARED_POS;
const MP1 = 4, BATTLE_START = 8, BATTLE_END = 128, MP2 = 256, END = 512;
const EFFECT = 0x20, TRAP = 4, CONTINUOUS = 0x20000, QUICK = 0x10000, COUNTER = 0x100000, FUSION = 0x40, SYNCHRO = 0x2000, TOKEN = 0x4000;
const XYZ = 0x800000, LINK = 0x4000000;
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, face: 514,
  detach: 519, tribute: 531, link: 533, attack: 549, operate: 574, fieldFirst: 575,
};
const names = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const nameOf = (code: number) => names.has(code) ? `${names.get(code)} (${code})` : String(code);
const ids = (...codes: number[]) => new Set(codes);
const TIMELORDS = ids(C.michion, C.sundion, C.raphion, C.gabrion);
const KAIJU = ids(C.jizukiru, C.thunderKing);
const HEAL = ids(C.giftCard, C.paths, C.upstart, C.triAndGuess);
const BURN = ids(C.justDesserts, C.secretBarrel, C.barrel, C.ceasefire, C.chainStrike, C.ring, C.destinedBomb,
  C.cylinder, C.dimensionWall, C.giftCard, C.paths, C.upstart, C.triAndGuess, C.gustav, C.cowboy, C.gravedigger);
const FIELD_COUNT_BURN = ids(C.justDesserts, C.secretBarrel, C.barrel);
const MASS_DEFENSE = ids(C.waboku, C.roar, C.fader, C.scarecrow);
const ATTACK_TRAPS = ids(C.cylinder, C.dimensionWall, C.destinedBomb, C.utopia, C.linkuriboh);
const PROTECTED = ids(C.nurse, C.lordPrison, C.varudras, C.dora, C.bagooska, C.flareMetal, C.dragostapelia,
  C.triphyoverutum, C.zeus, C.ultimateSpirit, C.stAzamina);
const FUSION_SOURCES = ids(C.superPoly, C.albaz);
const MATERIAL_HINTS = ids(H.release, H.tribute, H.fusion, H.synchro, H.xyz, H.link);
const NON_MATERIAL = ids(C.trapTrick, C.rollback, C.ring, C.sp, C.zeus, C.prosperity, C.slumber, C.timeMaiden);
const XYZ_UPGRADES = ids(C.zeus, C.liebe, C.painGainer, C.utopiaLightning);
const REFLECTORS = ids(...REFLECT_DAMAGE_MONSTERS, C.stAzamina, 80453041, 6327734, 18377261, 54862960,
  57566760, 75771170, 81260679);
const NIGHTMARE_PAIN = 65261141; // 噩梦之苦痛
const EXCHANGE_OF_SPIRIT = 17484499; // 现世与冥界的逆转
const CHAOS_MAX = 55410871; // 青眼混沌极龙
const CYBER_END = 1546123; // 电子终结龙
const CHIMERATECH_RAMPAGE = 84058253; // 嵌合狂暴龙
const DARK = 32, DRAGON = 8192, FAIRY = 4;
const TOKEN_BLOCK = -10000;

const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const samePlace = (a: Place, b: Place) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const keyOf = (c: Place) => `${c.controller}:${c.location}:${c.sequence}`;
const descOf = (o: Choice) => o.descriptionId ?? o.card?.description ?? 0;
const optionDesc = (o: Choice) => artworkDescription(o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : 0));
const indexOfEffect = (code: number, desc: number) => desc >>> 4 === code ? desc & 15 : -1;
const rank = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function printed(c: Card): Card {
  const data = PRINTED[c.code];
  return { ...c, type: c.type || data?.[0], level: c.level || data?.[1], attribute: c.attribute || data?.[2],
    race: c.race || data?.[3], attack: c.attack ?? c.baseAttack ?? data?.[4], defense: c.defense ?? data?.[5] };
}
const type = (c: Card) => c.type ?? 0;
const trapCardActivation = (c: Card) => !!(type(c) & TRAP) &&
  (c.location === HAND || c.location === SZ && (!(type(c) & CONTINUOUS) || !face(c)));
const cardAt = (code: number, location: number = MZ): Card => printed({ code, controller: 0, location, sequence: 0 });
const boss = (c: GuardrailCard) => PROTECTED.has(c.code);
const chainCard = (link: Link) => link.code === C.rollback ? link.copied ?? link.code : link.code;
const publicEffect = (link: Link): PublicEffect => ({
  card: link.code, owner: link.controller, location: link.location, sequence: link.sequence,
  effect: Math.max(0, indexOfEffect(link.code, link.desc)), description: link.desc,
  key: String(link.chainIndex), disabled: link.negated, resolved: link.resolved, targets: link.targets,
});
const bytesOf = (raw: string) => Uint8Array.from(raw.match(/../g) ?? [], byte => parseInt(byte, 16));
const u32 = (bytes: Uint8Array, offset: number) => new DataView(bytes.buffer).getUint32(offset, true);
const placeAt = (bytes: Uint8Array, i: number): Place => ({
  controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2],
});

class Memory {
  turn = -1;
  cursor = 0;
  hint = 0;
  chain: Link[] = [];
  solving = 0;
  intent?: Intent;
  lastAttacker?: Card;
  incoming?: { attacker: Place; target?: Place };
  attacked = new Set<string>();
  bonusAttacks = new Map<string, number>();
  canceledSummons = new Set<string>();
  timelordBattles = new Map<number, Set<string>>();
  battleDamage = 0;
  targeting = 0;
  mappedSummonPending = false;
  recentSummon?: { code: number; controller: number };
  normalUsed = false;
  specialUsed = false;
  summonLocked = false;
  drawLocked = false;
  drewByEffect = false;
  searchLocked = false;
  halfDamage = false;
  silenceThrough = -1;
  darkRuler = false;
  shield = 0;
  stoppedAttack = '';
  trapBudget = Infinity;
  flippedTraps = new Set<string>();
  impermColumns = new Set<number>();
  private setBackrow = new Set<string>();
  ipLink?: { chainIndex: number; target: number; material: Place; resolved?: boolean; selected?: Card[] };
  mapTarget = 0;
  mapThrough = -1;
  lastPhase = 0;
  decisions = 0;
  trace: Trace[] = [];

  private resetTurn(turn: number) {
    this.turn = turn;
    this.chain = [];
    this.solving = this.hint = this.shield = this.lastPhase = 0;
    this.battleDamage = 0;
    this.intent = this.lastAttacker = this.incoming = this.recentSummon = undefined;
    this.targeting = 0;
    this.mappedSummonPending = false;
    this.attacked.clear();
    this.bonusAttacks.clear();
    this.canceledSummons.clear();
    this.timelordBattles.clear();
    this.stoppedAttack = '';
    this.normalUsed = this.specialUsed = this.summonLocked = false;
    this.drawLocked = this.drewByEffect = this.searchLocked = this.halfDamage = this.darkRuler = false;
    this.trapBudget = Infinity;
    this.flippedTraps.clear();
    this.impermColumns.clear();
    this.ipLink = undefined;
  }

  observe(state: ChainBurnState, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('ChainBurnPilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const startTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (startTurn !== this.turn) this.resetTurn(startTurn);
    this.hint = 0;
    for (const msg of batch) {
      const bytes = bytesOf(msg.raw);
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 3 && bytes[2] === 0)
        this.hint = artworkDescription(u32(bytes, 3));
      if (msg.opcode === 41 && bytes.length === 3) {
        this.lastPhase = bytes[1] | bytes[2] << 8;
        if (this.lastPhase < BATTLE_START || this.lastPhase >= BATTLE_END) this.incoming = undefined;
      }
      if (msg.opcode === 54 && bytes.length >= 9 && bytes[5] === 0 && bytes[6] === MZ) this.normalUsed = true;
      if ((msg.opcode === 60 || msg.opcode === 64) && bytes.length >= 9) {
        this.recentSummon = { code: artworkCode(u32(bytes, 1) & 0x7fffffff), controller: bytes[5] };
        if (bytes[5] === 0 && msg.opcode === 60) {
          this.normalUsed = true;
          this.mappedSummonPending = this.recentSummon.code === this.mapTarget;
        }
      }
      if (msg.opcode === 61 && this.mappedSummonPending) {
        this.mappedSummonPending = false;
        this.mapTarget = 0;
      }
      if (msg.opcode === 110 && bytes.length === 9) {
        const attacker = placeAt(bytes, 1);
        const target = bytes[6] ? placeAt(bytes, 5) : undefined;
        const replay = this.incoming && samePlace(this.incoming.attacker, attacker);
        this.incoming = { attacker, target };
        this.stoppedAttack = '';
        const key = keyOf(attacker);
        if (!replay && this.attacked.has(key) && this.bonusAttacks.has(key))
          this.bonusAttacks.set(key, Math.max(0, this.bonusAttacks.get(key)! - 1));
        this.attacked.add(key);
        this.battleDamage = 0;
      }
      if (msg.opcode === 111 && bytes.length === 27 && this.incoming?.target) {
        const { attacker, target } = this.incoming;
        const ourSlot = attacker.controller === 0 ? attacker : target;
        const foeSlot = attacker.controller === 1 ? attacker : target;
        const ourCard = state.cards.find(c => samePlace(c, ourSlot));
        if (ourCard && TIMELORDS.has(ourCard.code)) {
          const battles = this.timelordBattles.get(ourCard.code) ?? new Set<string>();
          battles.add(keyOf(foeSlot));
          this.timelordBattles.set(ourCard.code, battles);
        }
      }
      if ([112, 114].includes(msg.opcode)) this.incoming = undefined;
      if (msg.opcode === 91 && bytes.length === 6 && this.incoming &&
          (this.lastPhase === 32 || this.lastPhase === 64 || !this.chain.length))
        this.battleDamage = u32(bytes, 2);
      if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const link = this.chain.find(l => l.chainIndex === (this.targeting || this.solving));
        for (let i = 0; link && i < bytes[1]; i++) {
          const target = placeAt(bytes, 2 + i * 4);
          (link.targets ??= []).push(target);
        }
      }
      if (msg.opcode === 71 && bytes[1] === this.targeting) this.targeting = 0;
      if (msg.opcode === 53 && bytes.length >= 10 && bytes[5] === 0 && bytes[6] === SZ &&
          (bytes[8] & FACE_DOWN) && (bytes[9] & FACE_UP))
        this.flippedTraps.add(`${artworkCode(u32(bytes, 1) & 0x7fffffff)}:${bytes[7]}`);
      if (msg.opcode === 53 && bytes.length >= 10 && bytes[6] === SZ && bytes[8] & FACE_DOWN)
        this.setBackrow.add(keyOf(placeAt(bytes, 5)));
      // GPS4 summon packets carry eight payload bytes.
      const native = msg.opcode === 62 && bytes.length === 9 ? { ...msg, raw: msg.raw + '00' } : msg;
      for (const event of parseNativeMessages([native])) this.onEvent(event, msg.opcode, bytes, state);
    }
    if (state.phase < BATTLE_START || state.phase >= BATTLE_END) this.incoming = undefined;
    this.setBackrow = new Set(state.cards.filter(c => c.location === SZ && !face(c)).map(keyOf));
    this.cursor = history.length;
  }

  private onEvent(event: ParsedNativeEvent, opcode: number, bytes: Uint8Array, state: ChainBurnState) {
    switch (event.kind) {
      case 'new_turn': this.resetTurn(this.turn + 1); break;
      case 'chaining': {
        const own = event.controller === 0;
        const intent = this.intent;
        const copied = own && intent?.card.code === event.code ? intent.copied : undefined;
        const setImperm = event.code === C.imperm && event.location === SZ && event.sequence < 5 &&
          (this.setBackrow.delete(keyOf(event)) || !!(bytes[8] & FACE_DOWN));
        const link: Link = { ...event, copied, setImperm, fusion: own && intent?.card.code === event.code ? intent.fusion : undefined };
        if (own && (event.location === SZ || event.location === HAND)) {
          const card = state.cards.find(c => c.code === event.code && c.controller === 0 &&
            c.location === event.location && c.sequence === event.sequence);
          const flipped = this.flippedTraps.delete(`${event.code}:${event.sequence}`);
          const wasSet = flipped || !!(bytes[8] & FACE_DOWN) || intent?.kind === 'activate' &&
            intent.card.code === event.code && samePlace(intent.card, event) && !face(intent.card);
          link.trapActivation = trapCardActivation({
            ...event, type: PRINTED[event.code]?.[0] ?? card?.type, position: wasSet ? FACE_DOWN : FACE_UP,
          });
          if (link.trapActivation && Number.isFinite(this.trapBudget)) {
            this.trapBudget--;
            link.spentTrapBudget = true;
          }
        }
        this.chain.push(link);
        this.targeting = event.chainIndex;
        if (own && intent?.kind === 'activate' && intent.card.code === event.code) this.intent = undefined;
        break;
      }
      case 'chain_solving':
        this.targeting = 0;
        this.solving = event.chainIndex;
        break;
      case 'chain_solved': {
        const link = this.chain.find(c => c.chainIndex === (event.chainIndex || this.solving));
        if (link) {
          if (!link.negated) {
            this.resolve(link);
            if (this.ipLink?.chainIndex === link.chainIndex) this.ipLink.resolved = true;
          }
          link.resolved = true;
        }
        this.solving = 0;
        break;
      }
      case 'chain_negated': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (link) {
          link.negated = true;
          // 75 negates the card activation; 76 only disables the effect.
          if (opcode === 75 && link.spentTrapBudget) {
            this.trapBudget++;
            link.spentTrapBudget = false;
          }
        }
        break;
      }
      case 'chain_end':
        if (!this.ipLink?.resolved) this.ipLink = undefined;
        this.flippedTraps.clear();
        this.chain = [];
        this.solving = 0;
        this.targeting = 0;
        this.intent = undefined;
        break;
      case 'sp_summoning':
        this.recentSummon = { code: event.code, controller: event.controller };
        if (event.controller === 0 || this.intent?.kind === 'summon' && this.intent.card.code === event.code) {
          this.specialUsed = true;
          if (event.code === C.lavaGolem) this.normalUsed = true;
        }
        break;
      case 'move': {
        if (event.prevLocation === SZ) this.setBackrow.delete(keyOf(placeAt(bytes, 5)));
        if (event.newLocation === SZ && bytes[12] & FACE_DOWN) this.setBackrow.add(keyOf(placeAt(bytes, 9)));
        const link = this.chain.find(l => l.chainIndex === this.solving);
        if (link?.code === CHIMERATECH_RAMPAGE && event.prevController === link.controller &&
            event.prevLocation === DECK && event.newController === link.controller && event.newLocation === GY)
          link.milled = (link.milled ?? 0) + 1;
        break;
      }
    }
  }

  private noDirectAttackTurn = -1;
  private readonly enemyTaxLog = new Map<number, number>();
  private enemyTaxTurn = -1;

  get noDirectAttack() {
    return this.noDirectAttackTurn === this.turn;
  }

  enemyTaxFor(origin: number) {
    if (this.enemyTaxTurn !== this.turn || this.searchLocked) return 0;
    let total = 0;
    for (const [code, count] of this.enemyTaxLog) {
      if (code === HAND_TRAPS.maxx ||
          code === DRAW_HAND_TRAPS.fuwalos && (origin === DECK || origin === EXTRA) ||
          code === DRAW_HAND_TRAPS.purulia && origin === HAND ||
          code === DRAW_HAND_TRAPS.nyalus && (origin === GY || origin === 32)) {
        total += count;
      }
    }
    return total;
  }

  private resolve(link: Link) {
    const code = chainCard(link);
    if (link.setImperm) this.impermColumns.add(link.controller === 0 ? link.sequence : 4 - link.sequence);
    if (code === C.peace) this.silenceThrough = this.turn + 1;
    if (link.code === C.droll) this.searchLocked = true;
    if (link.code === CHIMERATECH_RAMPAGE && indexOfEffect(link.code, link.desc) === 1)
      this.bonusAttacks.set(keyOf(link), Math.min(2, link.milled ?? 0));
    if (link.controller !== 0) {
      if (isDrawTax(link.code)) {
        if (this.enemyTaxTurn !== this.turn) {
          this.enemyTaxLog.clear();
          this.enemyTaxTurn = this.turn;
        }
        this.enemyTaxLog.set(link.code, (this.enemyTaxLog.get(link.code) ?? 0) + 1);
      }
      return;
    }
    if (link.code === C.sp && indexOfEffect(link.code, link.desc) !== 1) this.noDirectAttackTurn = this.turn;
    if ([C.duality, C.cardcar].some(id => id === link.code) || link.code === C.timeMaiden && link.location === GY)
      this.summonLocked = true;
    if ([C.extravagance, C.prosperity].some(id => id === link.code)) this.drawLocked = true;
    if ([C.extravagance, C.cardcar, C.demise, C.peace, C.upstart, C.scales, C.accumulatedFortune, C.garura].some(id => id === code))
      this.drewByEffect = true;
    if (link.code === C.prosperity) this.halfDamage = true;
    if ([C.darkRuler, C.demise, C.exciton].some(id => id === link.code)) this.darkRuler = true;
    if (MASS_DEFENSE.has(code)) this.shield = code;
    if (ATTACK_TRAPS.has(code) && code !== C.destinedBomb && this.incoming)
      this.stoppedAttack = keyOf(this.incoming.attacker);
    if (code === C.trapTrick && link.trapActivation) this.trapBudget = Math.min(1, this.trapBudget);
  }
}

type DamagePlay = {
  code: number; link: number; target?: Card; location: number; controller: number;
};
type DamageResult = { foe: number; own: number; first?: Choice };

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly library: Card[];
  private readonly extras: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly ownTurn: boolean;
  private readonly battle: boolean;
  private readonly main: boolean;
  private readonly pending: Link[];
  private readonly frame: UtilityFrame;
  private readonly choices: Choice[];
  private readonly peaceActive: boolean;
  private readonly damageLocked: boolean;
  private readonly attackForecasts = new Map<string, number>();

  constructor(private readonly state: ChainBurnState, private readonly p: Prompt, private readonly m: Memory,
    private readonly deck: ChainBurnDeck) {
    this.cards = state.cards.map(printed);
    this.hand = this.zone(HAND);
    this.board = this.zone(MZ);
    this.backrow = this.zone(SZ);
    this.library = this.zone(DECK);
    this.extras = this.zone(EXTRA);
    this.foes = this.zone(MZ, 1);
    this.foeBackrow = this.zone(SZ, 1);
    this.ownTurn = state.turnPlayer === 0;
    this.battle = state.phase >= BATTLE_START && state.phase <= BATTLE_END;
    this.main = state.phase === MP1 || state.phase === MP2;
    this.pending = m.chain.filter(c => !c.resolved && !c.negated);
    this.frame = { cards: this.cards, chains: this.pending.map(publicEffect), used: new Set(),
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
    this.choices = (p.choices ?? []).map(o => ({ ...o, card: o.card && this.detail(o.card) }));
    this.peaceActive = state.turn <= m.silenceThrough;
    this.damageLocked = this.peaceActive || m.darkRuler;
  }

  private zone(location: number, controller = 0) {
    return this.cards.filter(c => c.controller === controller && c.location === location);
  }

  private count(location: number, controller = 0) {
    return this.state.counts?.[controller]?.[location] ?? this.zone(location, controller).length;
  }

  private detail(c: Card) {
    return printed(publicSelectionDetails(c, this.cards));
  }

  private has(cards: readonly Card[], code: number) {
    return cards.some(c => c.code === code);
  }

  private inDeck(code: number) {
    if (this.library.length || this.state.counts?.[0]?.[DECK] === 0) return this.has(this.library, code);
    const visible = this.cards.filter(c => c.controller === 0 && c.location !== DECK && c.code === code).length;
    return this.deck.main.filter(id => id === code).length > visible;
  }

  private remaining(code: number) {
    if (this.library.length || this.state.counts?.[0]?.[DECK] === 0)
      return this.library.filter(c => c.code === code).length;
    return Math.max(0, this.deck.main.filter(id => id === code).length -
      this.cards.filter(c => c.controller === 0 && c.location !== DECK && c.code === code).length);
  }

  private incoming() {
    const link = this.m.incoming;
    if (!link || link.attacker.controller !== 1 || !this.battle || this.ownTurn) return;
    const attacker = this.foes.find(c => samePlace(c, link.attacker));
    if (attacker && this.m.stoppedAttack !== keyOf(attacker)) return {
      attacker, target: link.target && this.board.find(c => samePlace(c, link.target!)), direct: !link.target,
    };
  }

  private battleDamage(c: Card, target?: Card, direct = false) {
    if (this.peaceActive) return 0;
    if (!target) return direct ? attack(c) : 0;
    if (TIMELORDS.has(target.code) && face(target) && !disabled(target)) return 0;
    if ((target.position ?? ATTACK) & (DEFENSE | 8)) {
      const pierce = disabled(c) ? 0 : c.code === CHAOS_MAX ? 2 : c.code === CYBER_END ? 1 : 0;
      return pierce * Math.max(0, attack(c) - (target.defense ?? 0));
    }
    return Math.max(0, attack(c) - attack(target));
  }

  private attackThreat(excluded?: Card) {
    if (this.peaceActive) return 0;
    const key = excluded ? keyOf(excluded) : '';
    const cached = this.attackForecasts.get(key);
    if (cached !== undefined) return cached;
    const incoming = this.incoming();
    const current = incoming && keyOf(incoming.attacker) !== key ? incoming : undefined;
    const available = this.foes.flatMap(c => {
      if (keyOf(c) === key || !face(c) || !((c.position ?? ATTACK) & ATTACK) || attack(c) === 0) return [];
      const base = Number(!this.m.attacked.has(keyOf(c)));
      const extra = c.code === CHIMERATECH_RAMPAGE && !disabled(c) ? this.m.bonusAttacks.get(keyOf(c)) ?? 0 : 0;
      return Array<Card>(base + extra).fill(c);
    });
    const now = current ? this.battleDamage(current.attacker, current.target, current.direct) : 0;
    const blockers = current?.target && this.canClearBlocker(current.attacker, current.target) ?
      this.board.filter(c => c !== current.target) : this.board;
    const memo = new Map<number, number>();
    const total = (used: number, remaining: number): number => {
      if (!remaining) return available.reduce((sum, c, i) => sum + (used & (1 << i) ? 0 : attack(c)), 0);
      const state = used * (1 << blockers.length) + remaining;
      const known = memo.get(state);
      if (known !== undefined) return known;
      let damage = 0;
      for (const [i, attacker] of available.entries()) {
        if (used & (1 << i) || i > 0 && available[i - 1] === attacker && !(used & (1 << (i - 1)))) continue;
        for (const [j, defender] of blockers.entries()) {
          if (!(remaining & (1 << j))) continue;
          const hit = this.battleDamage(attacker, defender);
          const clears = this.canClearBlocker(attacker, defender);
          if (clears || hit > 0)
            damage = Math.max(damage, hit + total(used | (1 << i), clears ? remaining ^ (1 << j) : remaining));
        }
      }
      memo.set(state, damage);
      return damage;
    };
    const result = now + total(0, (1 << blockers.length) - 1);
    this.attackForecasts.set(key, result);
    return result;
  }

  private canClearBlocker(attacker: Card, defender: Card) {
    if (TIMELORDS.has(defender.code) && face(defender) && !disabled(defender)) return false;
    const defending = !!((defender.position ?? ATTACK) & (DEFENSE | 8));
    return defending ? attack(attacker) > (defender.defense ?? 0) :
      attack(attacker) > 0 && attack(attacker) >= attack(defender);
  }

  private protectedBattle() {
    return this.peaceActive || !!this.m.shield || this.pending.some(c => c.controller === 0 && MASS_DEFENSE.has(chainCard(c)));
  }

  private liveConverters() {
    return [...this.board, ...this.backrow].filter(c => face(c) && !disabled(c) &&
      (c.code === C.nurse || c.code === C.badReaction && !this.m.chain.some(link =>
        link.controller === 0 && link.code === C.badReaction && link.sequence === c.sequence && (!link.resolved || link.negated))));
  }

  private reversal() {
    return this.liveConverters().length > 0;
  }

  private threatenedConverter() {
    const converters = this.liveConverters();
    if (!converters.length) return false;
    const incoming = this.incoming();
    return converters.every(c => c.location === SZ ? this.enemyBlowout(c) :
      !!(incoming?.target && samePlace(incoming.target, c) && this.canClearBlocker(incoming.attacker, c)) ||
      this.frame.chains.some(l => l.owner === 1 && (publicEffectClearsBoard(l) ||
        publicEffectUsesOpponentFieldMaterials(l) || l.targets?.some(t => samePlace(t, c)))));
  }

  private uniqueChain(code: number, extra: readonly DamagePlay[] = []) {
    const known = [...this.m.chain.map(c => c.code), ...extra.map(c => c.code), code].filter(Boolean);
    return new Set(known).size === known.length;
  }

  private burnTarget(code: number, ownLP = this.state.lp[0]) {
    if (code === C.ring) {
      const lethal = this.state.lp[1] * (this.m.halfDamage ? 2 : 1);
      return rank(this.foes.filter(c => face(c) && attack(c) <= this.state.lp[1] &&
        (c.baseAttack ?? attack(c)) < ownLP && (c.baseAttack ?? attack(c)) > 0 &&
        (c.code !== CHAOS_MAX || disabled(c)) && (c.code !== C.tyrant || disabled(c)) &&
        publicMonsterTargetable(c, this.frame)),
      c => this.removal(c, 'destroy') > 0 ?
        ((c.baseAttack ?? attack(c)) >= lethal ? 5000 : 0) +
        (c.baseAttack ?? attack(c)) + 6 * this.removal(c, 'destroy') +
        7 * this.removalWindow(c) +
        Math.max(0, this.attackThreat() - this.attackThreat(c)) / 2 : -1)
        .find(x => x.score > 0)?.item;
    }
    if (code === C.destinedBomb) return rank(this.foes.filter(face), attack)[0]?.item;
    return this.incoming()?.attacker;
  }

  private damagePlay(code: number, location: number, link: number, targets?: readonly Place[], controller = 0): DamagePlay {
    const target = targets?.map(p => this.foes.find(c => samePlace(c, p))).find(c => c !== undefined);
    return { code, location, link, target: target ?? this.burnTarget(code), controller };
  }

  // Resolve from the highest link down. Count only known effects, accounting for
  // tokens and removal changing the field before lower burn links resolve.
  private damage(added: readonly DamagePlay[], nextTrap = 0): DamageResult {
    const existing = this.pending.filter(l => !TIMELORDS.has(l.code) || this.state.phase === BATTLE_END)
      .map(l => this.damagePlay(chainCard(l), l.location, l.chainIndex, l.targets, l.controller));
    let own = this.state.lp[0], foe = this.state.lp[1];
    const confirmedEffect = (c: Card) => face(c)
      ? Boolean(type(c) & EFFECT)
      : c.controller === 0 && c.code > 0 && Boolean((c.type ?? PRINTED[c.code]?.[0] ?? 0) & EFFECT);
    let monsters = this.foes.length, effectMonsters = [...this.board, ...this.foes].filter(confirmedEffect).length;
    let mainSlots = this.foes.filter(c => c.sequence < 5).length;
    let field = monsters + this.foeBackrow.length;
    const hand = this.count(HAND, 1);
    const converters = new Set(this.liveConverters().map(keyOf));
    let stopped = this.damageLocked, peace = this.peaceActive, half = this.m.halfDamage;
    let reducedAttack = false;
    const removed = new Set<string>();
    const next = nextTrap ? [this.damagePlay(nextTrap, SZ, 1)] : [];
    for (const play of [...next, ...existing, ...added].reverse()) {
      if (own <= 0 || foe <= 0) break;
      if (play.code === C.peace) { stopped = peace = true; continue; }
      const { code, link, target } = play;
      const native = this.pending.find(c => c.chainIndex === link && c.controller === play.controller);
      if (play.controller !== 0) {
        if (!native) continue;
        const effect = publicEffect(native);
        for (const c of [...this.board, ...this.backrow]) {
          const targeted = effect.targets?.some(t => samePlace(c, t));
          if (c.location === MZ && (publicEffectClearsBoard(effect) || publicEffectNegatesFaceupBoard(effect)) ||
              c.location === SZ && publicEffectClearsBackrow(effect) ||
              targeted && (code === C.imperm || code === C.veiler ||
                publicEffectOnlyNegatesFieldTargets(effect) || publicEffectThreatensFieldTarget(effect))) {
            converters.delete(keyOf(c));
            if (!removed.has(keyOf(c)) && (c.location === MZ && publicEffectClearsBoard(effect) ||
                c.location === SZ && publicEffectClearsBackrow(effect) || targeted && publicEffectThreatensFieldTarget(effect))) {
              removed.add(keyOf(c));
              if (c.location === MZ && type(c) & EFFECT) effectMonsters--;
            }
          }
        }
        continue;
      }
      if (code === C.badReaction) {
        // A Continuous Trap needs its physical copy to remain on the field.
        const reactor = this.backrow.find(c => c.code === C.badReaction && face(c) && !disabled(c) &&
          (!native || samePlace(c, native)));
        if (reactor && !removed.has(keyOf(reactor))) converters.add(keyOf(reactor));
        continue;
      }
      if ([C.darkRuler, C.demise, C.exciton].some(id => id === code)) stopped = true;
      if (code === C.prosperity) half = true;
      if (code === C.ojama && mainSlots <= 2) { monsters += 3; field += 3; mainSlots += 3; }
      if (code === C.torrential) {
        const survives = (c: Card) => !removed.has(keyOf(c)) && face(c) && !disabled(c) &&
          (TIMELORDS.has(c.code) || c.code === C.tyrant ||
            (c as { destructible?: boolean }).destructible === false ||
            Boolean((c as { destructionProtected?: boolean }).destructionProtected) ||
            Boolean((c as { effectImmune?: boolean }).effectImmune));
        const survivingFoes = this.foes.filter(survives);
        const survivingOwn = this.board.filter(survives);
        const survivingKeys = new Set([...survivingFoes, ...survivingOwn].map(keyOf));
        const destroyedFoes = Math.max(0, monsters - survivingFoes.length);
        field -= destroyedFoes;
        monsters = survivingFoes.length;
        mainSlots = survivingFoes.filter(c => c.sequence < 5).length;
        effectMonsters = [...survivingOwn, ...survivingFoes].filter(confirmedEffect).length;
        for (const c of [...this.board, ...this.foes]) {
          if (survivingKeys.has(keyOf(c))) continue;
          removed.add(keyOf(c));
          if (c.location === MZ) converters.delete(keyOf(c));
        }
      }
      const convert = converters.size > 0;
      let hit = 0;
      switch (code) {
        case C.justDesserts: hit = monsters * 500; break;
        case C.secretBarrel: hit = (field + hand) * 200; break;
        case C.barrel: hit = play.location === GY ? 1000 : field * 300; break;
        case C.ceasefire: hit = effectMonsters * 500; break;
        case C.chainStrike: hit = link * 400; break;
        case C.giftCard: hit = convert ? 3000 : -3000; break;
        case C.upstart: hit = convert ? 1000 : -1000; break;
        case C.triAndGuess: {
          const index = this.bestTriType();
          const mask = [FUSION, SYNCHRO, XYZ][index];
          const ours = this.availableExtras().filter(c => type(c) & mask).length;
          const visibleFoe = this.zone(EXTRA, 1).filter(c => type(c) & mask).length;
          hit = visibleFoe > ours ? convert ? 3000 : -3000 : 0;
          break;
        }
        case C.paths:
          hit = convert ? 2000 : -2000;
          if (!peace) own -= 2000; // Worst of our two coin outcomes.
          break;
        case C.cylinder:
        case C.dimensionWall: {
          const incoming = this.incoming();
          if (!incoming || !target || reducedAttack || removed.has(keyOf(target))) break;
          hit = code === C.cylinder ? attack(target) :
            this.battleDamage(target, incoming.target, incoming.direct);
          if (code === C.cylinder) reducedAttack = true;
          break;
        }
        case C.ring:
        case C.destinedBomb: {
          if (!target || removed.has(keyOf(target)) || this.removal(target, 'destroy') <= 0) break;
          removed.add(keyOf(target));
          monsters--; field--;
          if (target.sequence < 5) mainSlots--;
          if (type(target) & EFFECT) effectMonsters--;
          hit = target.baseAttack ?? PRINTED[target.code]?.[4] ?? attack(target);
          if (!peace && (code === C.ring || !this.has(this.zone(GY), EXCHANGE_OF_SPIRIT)))
            own -= code === C.destinedBomb ? stopped ? 0 : half ? Math.floor(hit / 2) : hit : hit;
          if (own <= 0) hit = 0;
          break;
        }
        case C.sundion:
        case C.gravedigger:
        case C.gustav: hit = 2000; break;
        case C.raphion: hit = Math.max(0, ...this.foes.filter(c => face(c) &&
          !removed.has(keyOf(c)) && this.m.timelordBattles.get(C.raphion)?.has(keyOf(c))).map(attack)); break;
        case C.cowboy: hit = play.location === MZ ? 800 : 0; break;
        case C.michion: foe = Math.ceil(foe / 2); break;
      }
      foe -= hit < 0 ? hit : stopped ? 0 : half ? Math.floor(hit / 2) : hit;
    }
    return { foe, own };
  }

  private enemyBlowout(c?: Card) {
    const earliest = this.frame.chains.filter(link => link.owner === 1);
    const targets = (link: PublicEffect) => link.targets?.some(t => t.controller === 0 && t.location === SZ &&
      (!c || samePlace(t, c)));
    return earliest.some(link => publicEffectClearsBackrow(link) || link.card === C.exciton ||
      link.card === C.storm && link.effect === 1 ||
      link.card === C.zeus && link.effect === 1 || targets(link));
  }

  private canSpawnTokens() {
    return this.foes.filter(c => c.sequence < 5).length <= 2;
  }

  private burnEligible(c: Card) {
    if (HEAL.has(c.code) && !this.reversal()) return false;
    if (c.code === C.paths && this.state.lp[0] <= 2000) return false;
    if (ATTACK_TRAPS.has(c.code) && (!this.incoming() || this.protectedBattle() ||
        this.pending.some(l => l.controller === 0 && ATTACK_TRAPS.has(chainCard(l))))) return false;
    if (c.code === C.cylinder) {
      const attacker = this.incoming()!.attacker;
      if ((attacker.code === C.tyrant || attacker.code === CHAOS_MAX) && !disabled(attacker) ||
          !publicMonsterTargetable(attacker, this.frame)) return false;
    }
    if (c.code === C.gravedigger && !this.pending.some(l => l.controller === 1 &&
        (l.location === HAND || l.location === GY || l.location === SHARED_LOC.BANISHED))) return false;
    if (c.code === C.ring && (!this.burnTarget(c.code) || this.ownTurn)) return false;
    if (c.code === C.destinedBomb && !this.has(this.zone(GY), EXCHANGE_OF_SPIRIT) &&
        (this.burnTarget(c.code)?.baseAttack ?? attack(this.burnTarget(c.code) ?? c)) >= this.state.lp[0]) return false;
    if (c.code === C.cowboy && !((c.position ?? 0) & DEFENSE)) return false;
    if (c.code === C.upstart && !this.canDraw()) return false;
    return !this.damageLocked;
  }

  private planDamage(options: readonly Choice[]): DamageResult {
    const candidates = options.filter((o): o is Choice & { card: Card } => {
      const c = o.card;
      return !!c && (o.label === L.activate || o.label === L.chain) && !disabled(c) &&
        !(c.location === SZ && this.m.impermColumns.has(c.sequence)) &&
        !(trapCardActivation(c) && this.m.trapBudget <= 0) &&
        (BURN.has(c.code) && this.burnEligible(c) || c.code === C.ojama && this.canSpawnTokens());
    });
    let best = this.damage([]);
    if (best.foe <= 0 && best.own > 0) return best;
    const visited = new Map<string, number>();
    let budget = 8192;
    const topLink = this.m.chain.at(-1);
    const counterOnTop = !!(topLink && ((PRINTED[topLink.code]?.[0] ?? 0) & COUNTER));
    const walk = (plays: DamagePlay[], mask: bigint, traps: number, counterOnly: boolean, first?: Choice) => {
      if (--budget < 0) return;
      const result = this.damage(plays);
      if (result.own > 0 && (best.own <= 0 || result.foe < best.foe)) best = { ...result, first };
      if (result.foe <= 0 && result.own > 0) return;
      for (const [i, o] of candidates.entries()) {
        const bit = 1n << BigInt(i), c = o.card;
        const nextTrap = traps + Number(trapCardActivation(c));
        if (mask & bit || nextTrap > this.m.trapBudget || counterOnly && !(type(c) & COUNTER)) continue;
        if (plays.length && !((type(c) & (TRAP | QUICK)) && c.location !== GY)) continue;
        if (plays.some(play => play.code === c.code && [C.ojama, C.ring, C.cylinder, C.dimensionWall, C.destinedBomb].some(id => id === c.code)))
          continue;
        const nextLink = this.m.chain.length + plays.length + 1;
        if (c.code === C.chainStrike && (nextLink < 2 || !this.uniqueChain(c.code, plays))) continue;
        const play = this.damagePlay(c.code, c.location, nextLink);
        const nextMask = mask | bit;
        // Straight damage commutes. Keep order around effects that alter later
        // damage and retain Chain Strike's assigned link number.
        const group = [...plays, play].map(p => [C.ojama, C.ring, C.destinedBomb, C.paths, C.dimensionWall,
          C.cylinder, C.chainStrike].some(id => id === p.code) ? `${p.code}:${p.link}` : '').filter(Boolean).join(',');
        const key = `${nextMask}:${group}`;
        if ((visited.get(key) ?? Infinity) <= result.foe) continue;
        visited.set(key, result.foe);
        walk([...plays, play], nextMask, nextTrap, !!(type(c) & COUNTER), first ?? o);
      }
    };
    walk([], 0n, 0, counterOnTop);
    return best;
  }

  private canDraw() {
    return !this.m.drawLocked && !this.m.searchLocked;
  }

  private haveTimelord() {
    return this.hand.some(c => TIMELORDS.has(c.code));
  }

  private haveNormalTimelord() {
    return this.hand.some(c => TIMELORDS.has(c.code) && (this.foes.length > 0 || c.code !== C.sundion));
  }

  private timelordValue(c: Card) {
    if (this.damageLocked && c.code !== C.michion)
      return c.code === C.gabrion ? 280 : c.code === C.sundion ? 130 : 40;
    const lp = this.state.lp[1], maxAttack = Math.max(0, ...this.foes.filter(face).map(attack));
    switch (c.code) {
      case C.sundion: return this.foes.length ? 220 + (lp <= 2000 ? 145 : 0) : 25;
      case C.michion: return this.foes.length ? 160 + Math.min(160, Math.ceil(lp / 2) / 20) : 30;
      case C.raphion: return this.foes.length ? 165 + maxAttack / 30 + (maxAttack >= lp ? 170 : 0) : 25;
      case C.gabrion: return 100 + (this.foes.length + this.foeBackrow.length) * 22;
      default: return 0;
    }
  }

  private effectBurn(c: Card) {
    const code = c.code, chain = this.m.chain.length;
    if (!this.burnEligible(c)) return -1;
    const base = this.damage([]);
    const play = this.damagePlay(code, c.location, chain + 1);
    const projected = this.damage([play]);
    const supported = FIELD_COUNT_BURN.has(code) && c.location !== GY && this.canSpawnTokens() &&
      this.m.trapBudget >= 2 && this.choices.some(o => o.card?.code === C.ojama && !disabled(o.card) &&
        (o.label === L.chain || o.label === L.activate));
    const withTokens = supported ? this.damage([play, this.damagePlay(C.ojama, SZ, chain + 2)]) : projected;
    const hit = base.foe - projected.foe;
    if (code === C.triAndGuess && this.count(EXTRA, 1) > 0) return 230;
    if (Math.max(hit, base.foe - withTokens.foe) <= 0 || projected.own <= 0) return -1;
    if (code === C.chainStrike) {
      if (chain < 1 || !this.uniqueChain(code)) return -1;
      if (chain === 2 && this.choices.some(o => o.card && o.card.code !== code && BURN.has(o.card.code) &&
          this.uniqueChain(o.card.code) && this.burnEligible(o.card) &&
          this.damage([this.damagePlay(o.card.code, o.card.location, chain + 1)]).foe < base.foe) && projected.foe > 0)
        return 302;
      return projected.foe <= 0 ? 1000 : chain >= 2 ? 365 + hit / 100 : -1;
    }
    if (projected.foe <= 0) return 1000;
    if (code === C.barrel && c.location === GY) return 300;
    if (code === C.ring) {
      const target = this.burnTarget(code)!;
      const afterCost = this.state.lp[0] - (target.baseAttack ?? attack(target));
      const danger = this.attackThreat();
      const remaining = this.attackThreat(target);
      if (remaining > 0 && remaining >= afterCost && (danger < this.state.lp[0] || remaining >= danger - hit)) return -1;
      return this.removal(target, 'destroy') >= 85 || this.removalWindow(target) >= 90 || this.incoming()?.attacker === target ||
        this.enemyBlowout(c) || this.state.phase === END || danger >= this.state.lp[0] ||
        !this.ownTurn && danger >= 3000 && remaining <= danger - 2000 ?
        310 + hit / 100 : -1;
    }
    if (ATTACK_TRAPS.has(code)) {
      const threat = this.attackThreat();
      if (code === C.dimensionWall && this.reserveDimensionWall(c, hit, threat)) return -1;
      return hit >= 1200 || threat >= this.state.lp[0] ||
        this.state.lp[1] - hit <= 1500 ? 365 + hit / 50 : -1;
    }
    if (code === C.paths && !this.ownTurn && !this.protectedBattle() &&
        this.attackThreat() < this.state.lp[0] && this.attackThreat() >= projected.own) return -1;
    if (HEAL.has(code) || [C.gustav, C.cowboy, C.gravedigger].some(id => id === code)) return 355 + hit / 100;
    const floor = code === C.ceasefire ? 1000 : 800;
    if (this.enemyBlowout(c) && hit > 0) return 410 + hit / 50;
    if (supported && base.foe - withTokens.foe >= 1400 && (this.main || this.battle || this.state.phase === END))
      return 343 + (base.foe - withTokens.foe) / 80;
    if (this.state.phase === END && hit >= floor && (!this.ownTurn || this.attackThreat() >= 3200)) return 320 + hit / 80;
    if (code === C.justDesserts && this.foes.length >= 3 || code === C.ceasefire && hit >= 1500 ||
        code === C.secretBarrel && hit >= 1400 || code === C.barrel && hit >= 1200)
      return 310 + hit / 70;
    if (hit >= (code === C.ceasefire ? 1000 : 600) && !this.ownTurn && (this.main || this.battle) &&
        (this.attackThreat() >= Math.max(2400, this.state.lp[0] * 0.6) ||
          this.state.lp[1] <= Math.max(2200, hit * 2))) return 325 + hit / 60;
    const canExtend = this.choices.some(o => o.card?.code !== code &&
      (o.card?.code === C.chainStrike || o.card?.code === C.accumulatedFortune)) ||
      this.backrow.some(x => !face(x) && x.code === C.accumulatedFortune);
    return chain >= 1 && hit >= 600 && canExtend && this.uniqueChain(code) ? 300 + hit / 100 : -1;
  }

  private reserveDimensionWall(c: Card, hit: number, threat: number) {
    const incoming = this.incoming();
    if (!incoming || this.enemyBlowout(c) || this.state.lp[1] - hit <= 1500 ||
        this.state.lp[0] - hit < Math.max(3500, threat - hit + 1000)) return false;
    return this.foes.some(attacker => face(attacker) && (attacker.position ?? ATTACK) & ATTACK &&
      !this.m.attacked.has(keyOf(attacker)) && attack(attacker) >= hit + 500);
  }

  private defense(code: number) {
    if (this.ownTurn || !this.battle || this.state.phase === BATTLE_END || this.protectedBattle()) return -1;
    const threat = this.attackThreat(), current = this.incoming();
    if (threat <= 0) return -1;
    const currentDamage = current ? this.battleDamage(current.attacker, current.target, current.direct) : 0;
    if (code === C.roar && current && (currentDamage >= this.state.lp[0] || threat - currentDamage < 1200)) return -1;
    if ([C.fader, C.scarecrow].some(id => id === code) && (!current?.direct || attack(current.attacker) <= 0)) return -1;
    if (current && threat - currentDamage < this.state.lp[0] &&
        this.pending.some(link => link.controller === 0 && ATTACK_TRAPS.has(chainCard(link)))) return -1;
    const followup = current && this.choices.some(o => o.card && (o.card.code === C.cylinder || o.card.code === C.dimensionWall) &&
      this.burnEligible(o.card) && (o.card.code === C.cylinder ? attack(current.attacker) : currentDamage) >= 1200);
    if (followup && threat - currentDamage < this.state.lp[0] && (code === C.fader || code === C.scarecrow || code === C.waboku))
      return -1;
    return (threat >= this.state.lp[0] ? 650 : threat >= 1600 ? 275 : -100) +
      (code === C.scarecrow ? 14 : code === C.fader ? 13 : code === C.waboku ? 10 : 9);
  }

  private removal(c: Card, mode: 'destroy' | 'banish' | 'return' | 'send' = 'send') {
    return publicFieldRemovalValue(c, undefined, { mode, cards: this.cards, chains: this.frame.chains });
  }

  private removalWindow(c: Card) {
    return publicRemovalWindowValue(c, this.frame.used, {
      mode: 'destroy', targeted: true, cards: this.cards, chains: this.frame.chains,
    });
  }

  private reflect(c: Card) {
    if (!face(c)) return false;
    if (this.foeBackrow.some(s => s.code === NIGHTMARE_PAIN && face(s) && !disabled(s)) &&
        REFLECT_DAMAGE_MONSTERS.has(c.code)) return true;
    return REFLECTORS.has(c.code);
  }

  private directLethal() {
    if (!this.ownTurn || this.state.turn <= 1 || this.state.phase >= 256 || this.damageLocked || this.m.noDirectAttack)
      return false;
    if (this.foes.length > 0) return false;
    const total = this.board
      .filter(c => face(c) && ((c.position ?? ATTACK) & ATTACK) && !this.m.attacked.has(keyOf(c)))
      .reduce((sum, c) => sum + attack(c), 0);
    return total >= this.state.lp[1] * (this.m.halfDamage ? 2 : 1);
  }

  private attackValue(c: Card, target?: Card, direct = false) {
    const timelord = TIMELORDS.has(c.code) && !disabled(c);
    if (!target || direct) return this.m.noDirectAttack ? -1 : attack(c) > 0 ? 110 + attack(c) / 20 : -1;
    if (this.reflect(target)) return -5000;
    if (timelord) {
      if (this.damageLocked && c.code === C.raphion) return -1;
      return 190 + this.timelordValue(c) + (c.code === C.raphion && face(target) ? attack(target) / 20 : 0);
    }
    if (!canSafelyAttackTarget(c, [target], x => x)) return -1;
    const value = publicBattleAttackValue(c, target, { cards: this.cards });
    const directDamage = !(target.position && (target.position & (DEFENSE | 8))) ? attack(c) - attack(target) : 0;
    return directDamage >= this.state.lp[1] && !this.damageLocked ? 1100 + value : 100 + value;
  }

  private attackScore(c: Card) {
    const direct = c.direct ?? this.foes.length === 0;
    if (direct) return this.m.noDirectAttack ? -1 : this.attackValue(c, undefined, true);
    if (c.code === C.nurse && this.liveConverters().length === 1)
      return Math.max(-1, ...this.foes.filter(face).map(t => {
        const score = this.attackValue(c, t);
        return score >= 1100 || score > 0 && this.attackThreat(t) < this.attackThreat() &&
          this.attackThreat() >= this.state.lp[0] ? score : -1;
      }));
    return Math.max(-1, ...this.foes.map(t => this.attackValue(c, t)));
  }

  private hasTimelordRoute() {
    return this.board.some(c => TIMELORDS.has(c.code) && !disabled(c) && !this.m.attacked.has(keyOf(c))) ||
      !this.m.normalUsed && !this.board.length && (this.haveNormalTimelord() || this.has(this.hand, C.timeMaiden));
  }

  private ownSettable() {
    return this.backrow.filter(c => c.sequence < 5).length < 5 &&
      this.hand.some(c => !!(type(c) & (TRAP | QUICK)));
  }

  private trapTrickScore() {
    const eligible = [...new Set(this.deck.main)].filter(id => id !== C.trapTrick && PRINTED[id]?.[0] === TRAP &&
      this.remaining(id) >= 2);
    if (!eligible.length || this.m.trapBudget <= 0 || this.pending.some(l => l.controller === 0 && l.code === C.trapTrick))
      return -1;
    const defensive = eligible.some(id => MASS_DEFENSE.has(id) && this.defense(id) > 0);
    const attackThreat = this.attackThreat();
    if (this.battle && !this.protectedBattle() && defensive && attackThreat >= this.state.lp[0]) return 480;
    const openCounter = this.foes.some(c => face(c) && !disabled(c) && [84815190, 90809975].includes(c.code)) ||
      this.foeBackrow.some(c => face(c) && !disabled(c) && c.code === C.judgment);
    const lethal = eligible.some(id => {
      if (!BURN.has(id) || ATTACK_TRAPS.has(id) || !this.burnEligible(cardAt(id, SZ))) return false;
      const post = this.damage([], id);
      return post.foe <= 0 && post.own > 0;
    });
    if (lethal) return openCounter ? 402 : 550;
    if (this.ownTurn || this.enemyBlowout() || this.pending.some(l => l.controller === 0 && BURN.has(chainCard(l)))) return -1;
    const otherTraps = this.choices.filter(o => o.card && o.card.code !== C.trapTrick && trapCardActivation(o.card));
    const defensiveBudget = eligible.some(id => MASS_DEFENSE.has(id)) ||
      this.backrow.some(c => !disabled(c) && (MASS_DEFENSE.has(c.code) || ATTACK_TRAPS.has(c.code) || c.code === C.imperm));
    if ((this.main || this.battle && this.state.phase !== BATTLE_END) && !this.protectedBattle() && defensiveBudget &&
        attackThreat >= Math.max(3000, this.state.lp[0] - 1000)) return -1;
    if (otherTraps.some(o => o.card?.code === C.badReaction && this.activation(o.card, descOf(o)) > 0))
      return -1;
    const readyGift = this.reversal() && otherTraps.some(o => o.card?.code === C.giftCard);
    if (this.reversal() && !this.threatenedConverter() && eligible.includes(C.giftCard) && !readyGift &&
        !otherTraps.some(o => o.card && HEAL.has(o.card.code) && this.burnEligible(o.card))) return 355;
    if (!this.reversal() && this.deck.main.includes(C.nurse) && eligible.includes(C.imperm) &&
        !this.has(this.hand, C.imperm) && !this.has(this.backrow, C.imperm) && this.foes.length &&
        !this.frame.chains.length && (this.main || this.state.phase === END)) return 275;
    const bestDamage = this.damage([]).foe - Math.min(this.state.lp[1], ...eligible
      .filter(id => FIELD_COUNT_BURN.has(id) && this.burnEligible(cardAt(id, SZ)))
      .map(id => this.damage([], id).foe));
    if (bestDamage >= 1300 && (this.main || this.battle) &&
        !otherTraps.some(o => o.card && BURN.has(o.card.code) && this.effectBurn(o.card) > 0)) return 278;
    return this.state.phase === END && (bestDamage >= 600 || this.reversal() || this.deck.main.includes(C.nurse)) ? 195 : -1;
  }

  private rollbackScore(c: Card) {
    const grave = this.zone(GY, c.location === GY ? 0 : 1);
    if (this.state.lp[0] < 2) return -1;
    return Math.max(-1, ...grave.filter(t => t.code !== C.rollback && type(t) === TRAP)
      .map(t => this.copyScore(t.code)));
  }

  private copyScore(code: number, paid = false) {
    const c = cardAt(code, SZ);
    if (MASS_DEFENSE.has(code)) return this.defense(code);
    if (!BURN.has(code) || !this.burnEligible(c)) return -1;
    const play = this.damagePlay(code, SZ, this.m.chain.length + 1);
    if (code === C.ring && !paid) {
      play.target = this.burnTarget(code, Math.ceil(this.state.lp[0] / 2));
      if (!play.target) return -1;
    }
    const result = this.damage([play]);
    const ownAfterCost = result.own - (paid ? 0 : Math.floor(this.state.lp[0] / 2));
    if (ownAfterCost <= 0) return -1;
    if (result.foe <= 0) return 1020;
    if (paid) return this.effectBurn(c);
    if (ownAfterCost <= this.attackThreat() && !this.protectedBattle()) return -1;
    if (code === C.paths && !this.ownTurn && this.state.phase < MP2 &&
        ownAfterCost <= 2500 && !this.protectedBattle()) return -1;
    const score = this.effectBurn(c);
    return score > 0 && this.state.lp[0] >= 4000 ? score - 45 : -1;
  }

  private burialTarget() {
    const grave = this.zone(GY);
    const hasCopy = this.has(grave, C.rollback);
    const hasPayload = this.has(grave, C.giftCard) || this.has(grave, C.paths);
    if (hasCopy) return !hasPayload && this.inDeck(C.giftCard) ? C.giftCard : 0;
    const inPlay = [...this.hand, ...this.backrow];
    return this.inDeck(C.rollback) && (hasPayload || inPlay.some(c => HEAL.has(c.code) && type(c) === TRAP) ||
      this.hand.filter(c => c.code === C.burialGoods).length > 1 && this.inDeck(C.giftCard)) ? C.rollback : 0;
  }

  private fusionMaterials(): Card[] {
    return [...this.foes, ...this.board].filter(c => (c.controller === 0 || face(c)) &&
      c.code !== C.albaLenatus && c.code !== 38811586);
  }

  private fusionGroups(code: number, pool: readonly Card[]) {
    const pairs = pool.flatMap((a, i) => pool.slice(i + 1).map(b => [a, b]));
    const triples = pairs.flatMap(([a, b]) => pool.slice(pool.indexOf(b) + 1).map(c => [a, b, c]));
    const blueEyes = (c: Card) => c.code === 89631139 || c.alias === 89631139;
    const dragon = (c: Card) => c.race === DRAGON;
    const dark = (c: Card) => c.attribute === DARK;
    switch (code) {
      case C.garura: return pairs.filter(([a, b]) => a.code !== b.code && !!a.race && a.race === b.race &&
        !!a.attribute && a.attribute === b.attribute);
      case C.mudragon: return pairs.filter(([a, b]) => !!a.attribute && a.attribute === b.attribute &&
        !!a.race && !!b.race && a.race !== b.race);
      case C.starvingVenom: return pairs.filter(pair => pair.every(c => dark(c) && !(type(c) & TOKEN)));
      case C.dragostapelia: return pairs.filter(([a, b]) => (type(a) & FUSION) && dark(b) || (type(b) & FUSION) && dark(a));
      case C.triphyoverutum: return triples.filter(group => group.every(dark));
      case C.stAzamina: return pairs.filter(([a, b]) => (type(a) & FUSION) && (a.level ?? 0) >= 6 &&
        (type(b) & SYNCHRO) && (b.level ?? 0) >= 6 || (type(b) & FUSION) && (b.level ?? 0) >= 6 &&
        (type(a) & SYNCHRO) && (a.level ?? 0) >= 6);
      case C.albaLenatus: return pairs.filter(([a, b]) => a.code === C.albaz && dragon(b) || b.code === C.albaz && dragon(a));
      case C.tyrant: return pairs.filter(([a, b]) => blueEyes(a) && dragon(b) || blueEyes(b) && dragon(a));
      case C.ultimate: case C.alternativeUltimate: case C.neoUltimate:
        return triples.filter(group => group.every(blueEyes));
      case C.fiveHeaded: {
        const dragons = pool.filter(dragon);
        return dragons.length >= 5 ? [rank(dragons, c => this.materialValue(c, C.superPoly)).slice(0, 5).map(x => x.item)] : [];
      }
      default: return [];
    }
  }

  private availableExtras() {
    if (this.extras.length || this.state.counts?.[0]?.[EXTRA] === 0) return this.extras;
    return this.deck.extra.map((code, sequence) => ({ ...cardAt(code, EXTRA), sequence }));
  }

  private contactDragons() {
    if (!this.availableExtras().some(c => c.code === C.albaLenatus)) return [];
    return this.foes.filter(c => face(c) && c.race === DRAGON && c.code !== C.albaLenatus && c.code !== 38811586);
  }

  private fusionValue(fusion: Card, source: number) {
    const pool = this.fusionMaterials();
    const groups = this.fusionGroups(fusion.code, pool).filter(group => source !== C.albaz ||
      group.some(c => c.code === C.albaz && c.controller === 0) &&
      group.every(c => c.controller === 1 || c.code === C.albaz));
    const extra = fusion.code === C.dragostapelia || fusion.code === C.triphyoverutum ? 40 : fusion.code === C.garura ? 30 : 15;
    return Math.max(-1, ...groups.filter(group => group.some(c => c.controller === 1))
      .map(group => extra + group.reduce((n, c) => n + this.materialValue(c, source), 0)));
  }

  private activation(c: Card, desc: number): number {
    const code = c.code, i = indexOfEffect(code, desc), chain = this.m.chain.length;
    const top = this.pending.at(-1), enemy = this.frame.chains.at(-1);
    if (disabled(c) || c.location === SZ && this.m.impermColumns.has(c.sequence) ||
        trapCardActivation(c) && this.m.trapBudget <= 0) return -1;
    if (this.m.mapTarget === code && this.state.turn <= this.m.mapThrough) return -1;
    const generic = guardGenericEffectYn(code, desc, this.guardContext());
    if (generic === false && !(code === C.sp && i === 1)) return -1;
    if (GENERIC_HANDTRAPS.has(code)) {
      const ownTurnException = this.ownTurn && (code === C.ash || code === C.imperm);
      if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END) && !ownTurnException)
        return -1;
      if (code === C.veiler) {
        if (enemy?.owner !== 1 || enemy.location !== MZ || !this.main || publicProtocolProtection(enemy, this.frame))
          return -1;
        const source = this.foes.find(x => x.code === enemy.card && x.sequence === enemy.sequence);
        if (!source || disabled(source) || !publicMonsterTargetable(source, this.frame)) return -1;
        const effect = assessPublicEffect(enemy, this.frame);
        if (this.threatenedConverter() || this.enemyBlowout()) return 520;
        if (effect.origin === 'shared-table' && effect.priority < 65 && this.attackThreat() < this.state.lp[0]) return -1;
        return 235 + effect.priority / 10;
      }
      if (code === C.droll || code === C.fuwalos) return this.ownTurn || this.m.searchLocked ||
        code === C.fuwalos && this.board.length + this.backrow.length > 0 ? -1 : 235;
      const score = standardHandTrapScore(c, this.frame, { stopDraw: () => false, protectBoard: true,
        preserveLightRoute: false, priorityFieldTargets: PROTECTED, breakingBoard: this.hasTimelordRoute() }) ?? -1;
      if (code === C.imperm && c.location === HAND && this.ownTurn && this.state.turn === 2 &&
          this.state.phase === MP1 && !this.board.length && !this.backrow.length && !top) {
        const playableNurse = this.has(this.hand, C.nurse) || this.has(this.hand, C.banishment) && this.inDeck(C.nurse);
        const pressure = this.foes.some(t => publicNegationTargetValue(t, this.frame) >= 105);
        if (playableNurse && pressure && (this.hand.some(t => HEAL.has(t.code) || t.code === C.trapTrick) ||
            this.attackThreat() >= this.state.lp[0])) return 625;
      }
      return score > 0 && code === C.imperm && (this.threatenedConverter() || this.enemyBlowout()) ? 515 : score;
    }
    if (BURN.has(code) && !(code === C.destinedBomb && c.location === GY)) return this.effectBurn(c);
    if (MASS_DEFENSE.has(code)) return this.defense(code);
    switch (code) {
      case C.accumulatedFortune: return chain >= 3 && this.uniqueChain(code) && this.canDraw() ? 405 : -1;
      case C.badReaction: {
        if (this.pending.some(l => l.code === code && l.controller === 0) || this.enemyBlowout(c)) return -1;
        const threatened = this.threatenedConverter();
        const live = this.liveConverters();
        const beforeTrapTrick = !this.ownTurn && this.m.trapBudget > 1 && live.length === 1 && live[0].code === C.nurse &&
          this.has(this.backrow, C.trapTrick) && this.remaining(C.giftCard) >= 2 &&
          this.choices.some(o => o.card?.code === C.trapTrick);
        if (live.length && !threatened && !beforeTrapTrick) return -1;
        const payload = [...this.hand, ...this.backrow].some(x => HEAL.has(x.code)) ||
          this.has(this.backrow, C.trapTrick) && this.remaining(C.giftCard) >= 2 ||
          this.has(this.zone(GY), C.rollback) && this.has(this.zone(GY), C.giftCard);
        return payload ? threatened ? 495 : 470 : -1;
      }
      case C.trapTrick: return this.trapTrickScore();
      case C.rollback: return this.rollbackScore(c);
      case C.evenly: return this.battle && this.foes.length + this.foeBackrow.length > this.board.length + this.backrow.length + 1 ?
        430 : -1;
      case C.moles: return !this.ownTurn && this.foes.filter(face).reduce((sum, x) => sum + attack(x), 0) > this.state.lp[0] ?
        580 : -1;
      case C.floodgateHole: return !this.ownTurn && this.m.recentSummon?.controller === 1 &&
        this.foes.some(x => x.code === this.m.recentSummon?.code && !(type(x) & LINK) && this.removal(x) >= 55) ? 265 : -1;
      case C.judgment: return this.state.lp[0] >= 1800 &&
        (this.enemyBlowout() || this.m.recentSummon?.controller === 1 && this.foes.some(x => this.removal(x) >= 92)) ? 525 : -1;
      case C.barrelBehindDoor: return top?.controller === 1 && this.state.lp[0] <= 3500 ? 535 : -1;
      case C.cosmic: return this.state.lp[0] > 1700 && this.foeBackrow.some(x => face(x) && this.removal(x, 'banish') >= 72) ?
        335 : -1;
      case C.twinTwisters: return this.hand.some(x => !samePlace(c, x)) && (this.foeBackrow.length >= 2 ||
        this.foeBackrow.some(x => face(x) && this.removal(x, 'destroy') >= 90)) ? 330 : -1;
      case C.storm: return this.foeBackrow.length >= 2 || this.foes.filter(x => (x.position ?? 0) & ATTACK).length >= 2 ? 370 : -1;
      case C.ojama:
        if (!this.canSpawnTokens() || this.pending.some(l => l.controller === 0 && l.code === code)) return -1;
        if (this.pending.some(l => l.controller === 0 && FIELD_COUNT_BURN.has(chainCard(l)) && l.location !== GY))
          return 385;
        return !this.ownTurn && !this.enemyBlowout(c) && this.backrow.some(x => FIELD_COUNT_BURN.has(x.code)) &&
          this.state.phase === END ? 255 : -1;
      case C.banishment: return !this.m.searchLocked && !this.reversal() && !this.has(this.hand, C.nurse) && this.inDeck(C.nurse) ? 570 : -1;
      case C.burialGoods: return this.burialTarget() ? 285 : -1;
      case C.piri: {
        const zeroAttackTimelord = [C.michion, C.gabrion, C.raphion].some(id => this.inDeck(id));
        const target = this.state.turn === 1 ? zeroAttackTimelord : zeroAttackTimelord || this.inDeck(C.timeMaiden);
        const blockers = this.state.turn > 1 && this.attackThreat() >= this.state.lp[0] / 2 &&
          this.foes.every(c => this.reflect(c)) && !this.hand.some(c => KAIJU.has(c.code));
        const cheaper = this.state.turn === 1 && this.choices.some(o => o.card &&
          (o.card.code === C.foolish || o.card.code === C.oneForOne) && this.activation(o.card, descOf(o)) > 0);
        const defensiveLight = this.state.turn === 1 && this.haveTimelord() && this.has(this.hand, C.celestial);
        return this.state.phase === MP1 && !this.haveNormalTimelord() && !this.has(this.hand, C.timeMaiden) &&
          !this.m.normalUsed && !this.board.length && target && !blockers && !cheaper && !defensiveLight &&
          this.state.lp[0] > 2400 ? 620 : -1;
      }
      case C.timeMaiden: {
        if (c.location === GY) {
          if (this.m.specialUsed || this.m.summonLocked || this.state.phase !== MP1 ||
              ![...TIMELORDS].some(id => id !== C.sundion && this.inDeck(id))) return -1;
          if (!this.foes.length) return this.state.turn === 1 &&
            !this.haveNormalTimelord() && !this.board.some(x => TIMELORDS.has(x.code)) ? 355 : -1;
          return this.haveTimelord() && !this.board.length && !this.m.normalUsed ? 235 : 465;
        }
        return !this.m.searchLocked && !this.haveNormalTimelord() &&
          [...TIMELORDS].some(id => id !== C.sundion && this.inDeck(id)) ? 500 : -1;
      }
      case C.foolish:
        return this.inDeck(C.timeMaiden) && !this.has(this.zone(GY), C.timeMaiden) && !this.m.specialUsed &&
          !this.m.summonLocked && (this.foes.length > 0 || this.state.turn === 1 && !this.haveNormalTimelord() &&
            !this.board.some(x => TIMELORDS.has(x.code))) ? 380 : -1;
      case C.oneForOne:
        return !this.board.length && !this.haveNormalTimelord() && !this.m.summonLocked &&
          (this.inDeck(C.timeMaiden) || this.has(this.hand, C.timeMaiden)) &&
          !this.has(this.hand, C.timeMaiden) ? 397 : -1;
      case C.celestial: {
        if (this.m.summonLocked || !this.haveTimelord()) return -1;
        if (this.ownTurn) return this.state.phase === MP1 && this.foes.length > 0 &&
          (this.board.length > 0 || this.m.normalUsed) ? 415 : -1;
        if (this.main && this.enemyBlowout(c) && !this.board.some(x => TIMELORDS.has(x.code) && face(x) && !disabled(x)))
          return 515;
        if (this.battle && this.state.phase !== BATTLE_END && !this.protectedBattle() &&
            !this.board.some(x => TIMELORDS.has(x.code) && face(x) && !disabled(x))) {
          const current = this.incoming();
          const canChangeTarget = !current || current.direct || this.attackThreat(current.attacker) > 0;
          if (canChangeTarget && this.attackThreat() >= Math.max(2200, this.state.lp[0] * 0.6)) return 590;
        }
        return -1;
      }
      case C.slumber:
        return c.location === GY ? !this.m.searchLocked && this.foes.length && !this.hand.some(x => KAIJU.has(x.code)) ? 350 : -1 :
          !this.m.summonLocked && !this.hasTimelordRoute() && this.foes.length >= 2 &&
          this.foes.some(x => this.removal(x, 'destroy') > 0) && !this.board.some(boss) ? 295 : -1;
      case C.darkRuler: {
        const threats = this.foes.filter(x => face(x) && !disabled(x) && (type(x) & EFFECT));
        if (!this.ownTurn || !threats.length) return -1;
        const keyThreat = threats.some(x => x.code === 44146295 || publicNegationTargetValue(x, { ...this.frame, targeted: false }) >= 125);
        const kaiju = this.choices.some(o => o.card && (KAIJU.has(o.card.code) && o.label === L.special ||
          o.card.code === C.slumber && this.activation(o.card, descOf(o)) > 0));
        const timelord = [...this.board, ...(!this.board.length ? this.hand : []),
          ...(!this.board.length && this.has(this.hand, C.timeMaiden) ? this.library : [])]
          .some(x => (x.code === C.michion && this.state.lp[1] >= 2500 || x.code === C.gabrion) &&
            (x.location !== MZ || !disabled(x) && !this.m.attacked.has(keyOf(x))));
        if (this.state.phase === MP1 && this.state.turn > 1 && keyThreat && !kaiju &&
            this.hasTimelordRoute() && timelord) return 585;
        if (threats.length < 2) return -1;
        const sweep = this.choices.some(o => o.card?.code === C.slumber && this.activation(o.card, descOf(o)) > 0);
        const engines = threats.filter(x => publicNegationTargetValue(x, { ...this.frame, targeted: false }) >= 85);
        return sweep && (engines.length || this.attackThreat() >= this.state.lp[0]) ||
          engines.length >= 2 && this.attackThreat() >= Math.max(3500, this.state.lp[0] * 0.75) ? 580 : -1;
      }
      case C.extravagance: return this.canDraw() && this.count(DECK) !== 0 ? 605 : -1;
      case C.prosperity: return !this.m.drawLocked && !this.m.drewByEffect && !this.m.searchLocked &&
        !this.hasTimelordRoute() ? 555 : -1;
      case C.duality: return !this.m.searchLocked && !this.m.specialUsed && !this.hasTimelordRoute() &&
        !this.hand.some(x => x.code === C.lavaGolem && this.foes.length >= 2) ? 545 : -1;
      case C.demise:
        return this.canDraw() && !this.m.specialUsed && !this.ownSettable() && this.hand.length <= (c.location === HAND ? 2 : 1) ?
          290 : -1;
      case C.peace: {
        if (!this.canDraw() || this.hasTimelordRoute() || this.board.some(x => this.attackScore(x) > 0)) return -1;
        const immediateRemoval = this.choices.some(o => o.label === L.special && o.card?.code === C.lavaGolem &&
          this.summonScore(o.card) > 0);
        if (this.ownTurn && this.state.turn === 2 && this.attackThreat() >= this.state.lp[0] && !immediateRemoval)
          return 500;
        return ![...this.hand, ...this.backrow].some(x => MASS_DEFENSE.has(x.code) || ATTACK_TRAPS.has(x.code)) &&
          (this.state.turn === 1 && this.hand.length >= 3 &&
            this.hand.filter(c => FIELD_COUNT_BURN.has(c.code)).length < 2 ||
            this.state.lp[0] <= this.attackThreat()) ? 450 : -1;
      }
      case C.scales: return this.canDraw() &&
        this.foes.length + this.foeBackrow.length - this.hand.length - this.board.length - this.backrow.length >= 1 ? 395 : -1;
      case C.cardcar:
        return this.state.phase === MP1 && this.ownTurn && this.canDraw() && !this.m.specialUsed &&
          !this.ownSettable() && !this.hasTimelordRoute() &&
          !this.choices.some(o => o.label === L.setSpell && o.card && type(o.card) & TRAP) ? 210 : -1;
      case C.superPoly:
        if (!this.hand.some(x => !samePlace(c, x)) || this.m.summonLocked) return -1;
        return Math.max(-1, ...this.availableExtras().filter(x => type(x) & FUSION)
          .map(x => this.fusionValue(x, code))) >= 125 ? 485 : -1;
      case C.albaz:
        if (this.ownTurn && this.main && this.contactDragons().length &&
            !this.frame.chains.some(l => l.owner === 1 && l.targets?.some(t => samePlace(t, c)))) return -1;
        return this.hand.length && !this.m.summonLocked &&
          this.availableExtras().some(x => this.fusionValue(x, code) >= 35) ? 400 : -1;
      case C.lordPrison:
        if (i === 2 || desc === 221 && this.board.some(boss)) return this.backrow.length < 5 ? 325 : -1;
        return i === 1 ? this.hasTimelordRoute() ? -1 : 395 :
          this.backrow.some(x => !face(x)) || this.ownSettable() ? 425 : -1;
      case C.shackles: return this.ownTurn && !this.ownSettable() && this.state.lp[0] >= 2000 &&
        !this.has(this.backrow.filter(face), code) ? 245 : -1;
      case C.mahama: return !this.ownTurn && this.battle && (this.m.battleDamage > 0 || this.m.incoming) ? 400 : -1;
      case C.chaosHunter: return this.hand.length > 1 && !this.ownTurn && this.foes.some(x =>
        this.removal(x, 'send') >= 92) && !this.hasTimelordRoute() ? 275 : -1;
      case C.torrential: return this.foes.reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy')), 0) >=
        115 + this.board.reduce((sum, x) => sum + (boss(x) ? 100 : 35), 0) ? 290 : -1;
      case C.destinedBomb: return this.zone(GY).some(x => x.race === FAIRY && x.attribute === 1 && x.level === 4) ? 180 : -1;
      case C.garura: return this.canDraw() ? 330 : -1;
      case C.albaLenatus: return !this.m.searchLocked && this.inDeck(C.superPoly) ? 290 : -1;
      case C.tornadoDragon: case C.phoenix: return this.foeBackrow.length ? 300 : -1;
      case C.unicorn: return i === 1 ? this.canDraw() ? 215 : -1 : this.foes.length + this.foeBackrow.length ? 290 : -1;
      case C.tyrant: return this.backrow.length < 5 && this.zone(GY).some(x => !!(type(x) & TRAP)) ? 210 : -1;
      case C.starvingVenom: return this.foes.length && (i !== 1 || this.foes.some(x => face(x) && (x.level ?? 0) >= 5)) ? 290 : -1;
      case C.neoUltimate: return this.ownTurn && this.battle && this.availableExtras().some(x =>
        [C.ultimate, C.tyrant, C.alternativeUltimate, C.neoUltimate].some(id => id === x.code)) ? 280 : -1;
      case C.alternativeUltimate: return this.foes.length + this.foeBackrow.length && this.attackScore(c) < 1100 ? 290 : -1;
      case C.dragostapelia: return enemy?.owner === 1 && enemy.location === MZ ? 305 : -1;
      case C.dora: return this.enemyBlowout() || enemy?.owner === 1 && enemy.targets?.some(t => t.controller === 0 && t.location === MZ) ? 290 : -1;
      case C.varudras: {
        const oppChain = top?.controller === 1 && !top.negated && !top.resolved;
        if (c.location !== GY && oppChain && i <= 1) return 455;
        if (i === 0) return -1;
        return (c.location === GY || i > 0 || this.m.incoming?.attacker.controller === 0 &&
          samePlace(c, this.m.incoming.attacker)) && this.foes.length + this.foeBackrow.length > 0 ? 325 : -1;
      }
      case C.jizukiru: return i === 0 || i < 0 ? top?.controller === 1 ? 390 : -1 :
        this.foes.length + this.foeBackrow.length ? 305 : -1;
      case C.decode: case C.triphyoverutum: case C.ultimateSpirit: case C.spiritDragon:
        return code === C.ultimateSpirit && i === 2 || code === C.triphyoverutum && c.location === GY ||
          code === C.spiritDragon && i === 1 && enemy?.owner === 1 ? 300 : top?.controller === 1 ? 360 : -1;
      case C.sp: {
        if (i === 1) {
          if (top?.controller !== 1 || top.negated || top.resolved) return -1;
          const oppEff = publicEffect(top);
          const allyThreatened = this.enemyBlowout() || publicEffectClearsBoard(oppEff) ||
            [12580477, 53129443, 14532163, 15693423, 27204311].includes(top.code) ||
            this.board.some(m => face(m) && Boolean(top.targets?.some(t => samePlace(m, t))));
          const goodOppMonster = this.foes.some(m => face(m) && publicMonsterTargetable(m, this.frame) &&
            (this.removal(m, 'banish') >= 65 || top.location === MZ && top.sequence === m.sequence &&
              assessPublicEffect(oppEff, this.frame).removalStops));
          return allyThreatened || goodOppMonster ? 300 : -1;
        }
        if (this.directLethal()) return -1;
        return this.foes.length + this.foeBackrow.length + this.zone(GY, 1).length > 0 ? 300 : -1;
      }
      case C.ip: return !this.ownTurn && this.board.filter(x => !boss(x)).length >= 2 && this.foes.length > 0 ? 270 : -1;
      case C.mudragon: return enemy?.owner === 1 && enemy.targets?.some(t => t.controller === 0 && t.location === MZ) ? 280 : -1;
      case C.linkuriboh: {
        if (this.ownTurn || this.protectedBattle()) return -1;
        if (c.location === GY) {
          const spareBody = this.board.some(t => t.level === 1 && !boss(t) &&
            (t.code !== C.timeMaiden || !this.hasTimelordRoute()));
          return spareBody && this.battle && !this.incoming() && this.attackThreat() >= 2300 ? 230 : -1;
        }
        const current = this.incoming();
        if (!current || !this.battle || this.pending.some(l => l.controller === 0 && ATTACK_TRAPS.has(chainCard(l)))) return -1;
        const hit = this.battleDamage(current.attacker, current.target, current.direct);
        const savesBlocker = current.target && !samePlace(c, current.target) &&
          this.canClearBlocker(current.attacker, current.target) && this.attackThreat() >= this.state.lp[0];
        return hit >= this.state.lp[0] || savesBlocker ? 525 : hit >= 1700 ? 320 : -1;
      }
      case C.utopia: return i === 1 ? 100 : this.defense(code);
      case C.liebe: return this.ownTurn && this.state.phase === MP1 && !this.damageLocked && !this.hasTimelordRoute() ? 310 : -1;
      case C.zeus:
        return zeusReload(desc) ? 250 : zeusWipe(c, this.frame.chains, this.zeusWipeValue(c) >= 80 &&
          (this.state.phase === MP2 || !this.hasTimelordRoute() || !this.ownTurn)) ? 455 : -1;
      case C.exciton:
        return !this.directLethal() && excitonGain(this.state, c) >= 100 ? 345 : -1;
      case C.ark:
        if (desc === 96 || i === 1) return !disabled(c) && (c.overlays === undefined || c.overlays.length > 0) ? 350 : -1;
        return this.foes.some(x => this.removal(x, 'return') >= 55) ? 302 : -1;
      case C.castel: case C.typhon:
        return this.foes.some(x => this.removal(x, 'return') >= 55) || code === C.castel && this.foeBackrow.some(face) ? 302 : -1;
      case C.painGainer: return this.foes.some(x => (x.defense ?? 0) <= (c.defense ?? 0) && this.removal(x, 'destroy') > 55) ? 290 : -1;
      case C.underclock: case C.borrelsword: return this.ownTurn && this.state.turn > 1 && this.foes.length ? 280 : -1;
      case C.stAzamina: return this.availableExtras().some(x => x.code !== code && type(x) & FUSION) ? 220 : -1;
      case C.thunderKing: return this.ownTurn && this.foes.length ? 280 : -1;
      case C.gabrion: case C.raphion: case C.sundion: case C.michion:
        // The last link resolves first. Halve LP before applying fixed burn;
        // leave Raphion's battle target on the field until its damage resolves.
        return this.state.phase === BATTLE_END && c.location === MZ ?
          code === C.gabrion ? 390 : code === C.michion ? 310 : 360 : 300;
      case C.lavaGolem: return 300;
      case C.linkSpider: case C.flareMetal: return 135;
      default: return -1;
    }
  }

  private guardContext() {
    return { hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: !!(this.foes.length || this.foeBackrow.length),
      foeGyLength: this.zone(GY, 1).length };
  }

  private normalScore(c: Card) {
    if (this.m.normalUsed || c.code === C.lavaGolem) return -1;
    const timelord = TIMELORDS.has(c.code);
    const tribute = timelord && this.board.length === 1 && this.board[0].code === C.timeMaiden;
    const guard = guardNormalSummon(c.code, c.level ?? 0, timelord && (!this.board.length || tribute));
    if (guard !== undefined) return guard;
    if (timelord) {
      if (this.board.length && !tribute || c.code === C.sundion && !this.foes.length ||
          this.damageLocked && c.code === C.raphion)
        return -1;
      return this.foes.length ? 220 + this.timelordValue(c) : this.state.turn === 1 ? 180 : 120;
    }
    switch (c.code) {
      case C.nurse: return !this.has(this.board.filter(x => face(x) && !disabled(x)), c.code) ?
        this.reversal() ? 260 : 565 : -1;
      case C.timeMaiden:
        return !this.board.length && !this.haveNormalTimelord() &&
          (this.m.mapTarget === c.code || !this.choices.some(o => o.label === L.special && o.card?.code === c.code)) ? 492 : -1;
      case C.cardcar:
        return this.state.phase === MP1 && this.canDraw() && !this.m.specialUsed && !this.hasTimelordRoute() &&
          !this.ownSettable() && !this.choices.some(o => o.card && (o.label === L.setSpell && type(o.card) & TRAP ||
            o.label === L.activate && o.card.code !== c.code && this.activation(o.card, descOf(o)) > 0)) ? 215 : -1;
      case C.albaz: {
        if (this.hasTimelordRoute() || this.hand.length < 2) return -1;
        const possible = this.availableExtras().some(f => this.fusionGroups(f.code, [c, ...this.foes.filter(face)])
          .some(g => g.includes(c) && g.some(x => x.controller === 1)));
        return possible ? 335 : -1;
      }
      default: return -1;
    }
  }

  private ipMaterials() {
    const free = this.board.filter(x => face(x) && !boss(x) && !TIMELORDS.has(x.code));
    if (free.length < 3) return;
    return planLinkMaterials(free.filter(c => !(type(c) & LINK)), {
      rating: 2, min: 2,
      group: materials => hasLinkSummonZone(this.cards, materials) &&
        free.some(x => !materials.includes(x) && (type(x) & EFFECT)),
    }, c => this.materialValue(c, C.ip));
  }

  private extraValue(code: number) {
    switch (code) {
      case C.gustav: return !this.damageLocked && this.state.lp[1] <= (this.m.halfDamage ? 1000 : 2000) ? 1060 : 170;
      case C.varudras: return 235;
      case C.dora: return 175;
      case C.liebe: return this.ownTurn && this.state.phase === MP1 && !this.damageLocked ? 235 : 105;
      case C.zeus: {
        return this.state.phase === MP2 && this.board.some(x => zeusBase(x) && this.zeusWipeValue(x) >= 80) ? 285 : -1;
      }
      case C.typhon: {
        const blocker = this.board.some(c => TIMELORDS.has(c.code) && face(c) && !disabled(c));
        const strongLock = this.foes.some(c => face(c) && !disabled(c) && attack(c) >= 3000 &&
          publicNegationTargetValue(c, this.frame) >= 95);
        return this.foes.length && !this.board.some(c => boss(c) && !spentInterruption(c)) && (!blocker || strongLock) ? 228 : -1;
      }
      case C.bagooska: return 185;
      case C.flareMetal: return 220;
      case C.painGainer: return this.foes.length >= 2 ? 211 : 105;
      case C.tornadoDragon: return this.foeBackrow.length ? 214 : 145;
      case C.cowboy: return this.state.lp[1] <= 800 && !this.damageLocked ? 1040 : 123;
      case C.exciton: return !this.directLethal() && excitonGain(this.state, { code, controller: 0, location: EXTRA }) >= 105 ? 250 : -1;
      case C.ark: case C.castel: return this.foes.length ? 215 : 100;
      case C.utopia: return this.availableExtras().some(c => c.code === C.utopiaLightning) ? 208 : 145;
      case C.utopiaLightning: return this.foes.some(c => attack(c) >= 2400 && !this.reflect(c)) ? 245 : -1;
      case C.linkuriboh: return this.board.some(c => c.code === C.fader) ? 170 : -1;
      case C.linkSpider: return 100;
      case C.sp: return this.foes.length + this.foeBackrow.length ? 235 : 155;
      case C.phoenix: return this.foeBackrow.length && this.hand.length ? 218 : -1;
      case C.unicorn: return this.foes.length + this.foeBackrow.length && this.hand.length ? 224 : -1;
      case C.ip: return (this.state.turn === 1 || this.state.phase === MP2) &&
        this.availableExtras().some(c => c.code === C.sp) && this.ipMaterials() ? 164 : -1;
      case C.decode: return this.board.length >= 3 ? 158 : -1;
      case C.borrelsword: return this.state.turn > 1 && this.state.phase === MP1 && !this.damageLocked ? 218 : -1;
      case C.underclock: return this.state.turn > 1 && this.foes.length ? 148 : -1;
      case C.albaLenatus: return this.foes.some(c => face(c) && c.race === DRAGON) ? 430 : -1;
      default: return -1;
    }
  }

  private summonScore(c: Card) {
    if (this.m.summonLocked || this.m.canceledSummons.has(this.summonKey(c))) return -1;
    if (c.location === EXTRA) {
      const guarded = guardTurnOneExtraSummon(c.code, this.state.turn);
      if (guarded !== undefined) return guarded;
      const score = this.extraValue(c.code);
      const extraTax = this.m.enemyTaxFor(EXTRA);
      if (extraTax > 0 && score > 0 && score < 1000) {
        const established = Boolean(this.m.shield) || this.peaceActive ||
          this.backrow.some(x => !disabled(x)) ||
          this.board.some(x => face(x) && !disabled(x) && (boss(x) || TIMELORDS.has(x.code)));
        const boardBreaker = score >= 250 && (c.code === C.zeus || c.code === C.exciton || c.code === C.albaLenatus);
        if (established && !boardBreaker) return -1;
      }
      if (c.code !== C.typhon && this.board.some(boss) && !XYZ_UPGRADES.has(c.code) && c.code !== C.albaLenatus)
        return score >= 1000 ? score : -1;
      return this.hasTimelordRoute() && score < 1000 ? -1 : score;
    }
    if (c.code === C.lavaGolem) {
      if (this.m.normalUsed || this.foes.length < 2 || this.haveTimelord() || this.has(this.hand, C.nurse)) return -1;
      const twoThreats = rank(this.foes, t => this.materialValue(t, c.code)).slice(0, 2).map(row => row.item);
      const power = twoThreats.reduce((sum, t) => sum + attack(t), 0);
      const hardRemoval = twoThreats.some(t => this.reflect(t) || this.removal(t) >= 92);
      return power >= 3400 || hardRemoval || this.state.lp[1] <= 1000 && this.backrow.length > 0 ? 250 : -1;
    }
    if (KAIJU.has(c.code)) {
      if (this.foes.some(x => KAIJU.has(x.code))) return this.hasTimelordRoute() ? -1 : 155;
      const tough = this.foes.some(x => this.reflect(x) || this.removal(x, 'send') >= 86 || attack(x) >= 3000);
      const raphion = this.board.some(x => x.code === C.raphion && !disabled(x) && !this.m.attacked.has(keyOf(x))) ||
        !this.board.length && !this.m.normalUsed && this.has(this.hand, C.raphion);
      const raphionCanFinish = raphion && !this.damageLocked &&
        this.foes.length > 0 && this.state.lp[1] <= (this.m.halfDamage ? Math.floor(attack(c) / 2) : attack(c)) &&
        !this.foes.some(x => face(x) && !this.reflect(x) && attack(x) >= this.state.lp[1]);
      if (raphionCanFinish) return 790;
      if (this.hasTimelordRoute() && this.foes.some(x => this.reflect(x))) return 680;
      return tough && (this.hasTimelordRoute() || this.foes.length >= 2 || this.attackThreat() >= this.state.lp[0]) ? 420 : -1;
    }
    if (c.code === C.timeMaiden) return !this.board.length && !this.haveNormalTimelord() &&
      (this.m.mapTarget !== c.code || this.state.turn > this.m.mapThrough) ? 510 : -1;
    return -1;
  }

  private summonKey(c: Card) {
    const materialState = [...this.board, ...this.foes].map(x =>
      `${keyOf(x)}:${x.code}:${x.position}:${x.attack}:${x.overlays?.join('.') ?? ''}`).sort().join('/');
    return `${this.state.phase}:${c.code}:${keyOf(c)}:${materialState}`;
  }

  private zeusWipeValue(host: Card) {
    return zeusGain(this.cards, host, c => c.location === SZ ? this.enemyBlowout(c) ? 5 : face(c) ? 35 : 28 :
      boss(c) && !disabled(c) && (!(type(c) & XYZ) || !!c.overlays?.length) ? 125 : 45);
  }

  private keepValue(c: Card) {
    if (c.code === C.nurse) return this.reversal() && c.location === HAND ? 110 : 450;
    if (c.code === C.badReaction) return this.reversal() ? 160 : 410;
    if (c.code === C.giftCard) return 330;
    if (c.code === C.paths) return this.reversal() ? 290 : 150;
    if (c.code === C.upstart) return this.reversal() ? 260 : 15;
    if (c.code === C.rollback) return this.reversal() ? 255 : 140;
    if (c.code === C.timeMaiden) return this.haveTimelord() ? 150 : 390;
    if (TIMELORDS.has(c.code)) return this.timelordValue(c);
    if (BURN.has(c.code)) return 190 + Math.max(0, this.effectBurn(c)) / 9;
    if (MASS_DEFENSE.has(c.code) || c.code === C.trapTrick) return 220;
    if (c.code === C.superPoly) return 245;
    if (GENERIC_HANDTRAPS.has(c.code)) return 205;
    if (c.code === C.lavaGolem || KAIJU.has(c.code)) return 195;
    if (c.code === C.accumulatedFortune) return 180;
    if (c.code === C.banishment) return !this.reversal() && this.inDeck(C.nurse) ? 380 : 80;
    if (c.code === C.extravagance || c.code === C.prosperity || c.code === C.duality) return 275;
    return c.code ? 95 : 0;
  }

  private setScore(c: Card) {
    if (!type(c) || !(type(c) & (TRAP | QUICK))) return -1;
    if (c.code === C.rollback && !this.zone(GY, 1).some(x => type(x) === TRAP) &&
        this.inDeck(C.burialGoods)) return 260;
    return 260 + this.keepValue(c) / 50;
  }

  private score(o: Choice) {
    const c = o.card;
    if (!c) return -1;
    switch (o.label) {
      case L.activate: case L.chain: return this.activation(c, descOf(o));
      case L.normal: return this.normalScore(c);
      case L.special: return this.summonScore(c);
      case L.attack: return this.attackScore(c);
      case L.setSpell: return this.setScore(c);
      case L.setMonster:
        if (this.m.normalUsed) return -1;
        if (c.code === C.albaz && !this.m.summonLocked && !this.hasTimelordRoute() && this.contactDragons().length)
          return 420;
        return c.code === C.mahama && !this.hasTimelordRoute() && this.foes.length > 0 &&
          this.attackThreat() >= this.state.lp[0] && !this.board.length ? 120 : -1;
      case L.repos:
        if (!face(c)) return -1;
        if (TIMELORDS.has(c.code) && this.state.phase === MP1 && this.attackScore(c) > 0 && (c.position ?? 0) & DEFENSE)
          return 365;
        if (!(type(c) & LINK) && (c.position ?? 0) & ATTACK && this.state.phase === MP2 &&
            (c.defense ?? 0) > attack(c)) return 130;
        return -1;
      default: return this.fail(`unsupported command ${o.label}`);
    }
  }

  private commit(o: Choice, reason: string) {
    if (o.card) {
      const kind = o.label === L.attack ? 'attack' : o.label === L.activate || o.label === L.chain ? 'activate' :
        o.label === L.normal || o.label === L.special ? 'summon' : 'set';
      this.m.intent = { kind, card: o.card, desc: descOf(o),
        summonKey: kind === 'summon' ? this.summonKey(o.card) : undefined };
      if (kind === 'attack') this.m.lastAttacker = o.card;
    }
    return this.emit({ value: o.value }, reason, o.card?.code);
  }

  private command() {
    const choices = this.choices;
    const forced = choices.filter(o => o.card?.forced);
    if (forced.length || this.p.forced) {
      const legal = forced.length ? forced : choices.filter(o => o.card);
      const pick = rank(legal, o => this.score(o))[0]?.item;
      if (!pick) return this.fail('forced chain without an offered effect');
      return this.commit(pick, `Mandatory effect · ${nameOf(pick.card!.code)}`);
    }
    const plan = this.planDamage(choices);
    if (plan.foe <= 0 && plan.own > 0) {
      if (plan.first) return this.commit(plan.first, `Lethal chain · ${this.state.lp[1]} LP · ${nameOf(plan.first.card!.code)}`);
      const pass = choices.find(o => o.label === L.pass);
      if (pass) return this.commit(pass, 'Resolve pending lethal chain');
    }
    const best = rank(choices.filter(o => o.card), o => this.score(o))[0];
    const battle = choices.find(o => o.label === L.battle);
    if (battle && this.directLethal() && this.state.turn > 1)
      return this.commit(battle, 'Enter battle for confirmed direct lethal');
    const viableAttack = this.board.some(c => !!((c.position ?? ATTACK) & ATTACK) && this.attackScore(c) > 0);
    if (battle && viableAttack && this.state.turn > 1 && (best?.score ?? 0) < 225)
      return this.commit(battle, 'Enter battle to trigger Timelord or deal safe damage');
    if (best && best.score > 0) return this.commit(best.item, `${best.item.label} · ${nameOf(best.item.card!.code)} · ${Math.round(best.score)}`);
    const exit = choices.find(o => o.label === L.pass) ?? choices.find(o => o.label === L.main2) ??
      choices.find(o => o.label === L.end);
    if (exit) return this.commit(exit, exit.label === L.pass ? 'Hold resources for a stronger chain or attack' : exit.label);
    if (battle) return this.commit(battle, 'Native phase transition into battle');
    // Effects such as Interrupted Kaiju Slumber can force a legal attack.
    const required = rank(choices.filter(o => o.label === L.attack), o =>
      this.foes.length ? Math.max(...this.foes.map(t => this.requiredAttack(o.card!, t))) : attack(o.card!))[0]?.item;
    if (required) return this.commit(required, `Required attack · ${nameOf(required.card!.code)}`);
    return this.fail('no scored command or legal phase transition');
  }

  private source() {
    const resolving = this.m.chain.find(c => c.chainIndex === this.m.solving);
    const direct = resolvePromptCardCode(this.p);
    const hinted = (typeof this.p.hint === 'number' ? this.p.hint : this.m.hint) >>> 4;
    const active = this.pending.at(-1);
    return direct || resolving?.code || this.m.intent?.card.code || active?.code || (names.has(hinted) ? hinted : 0);
  }

  private effectYesNo() {
    const desc = this.p.description ?? 0, fromDescription = desc >>> 4;
    if (this.p.opcode === 13 && (desc === 30 || desc === 31)) {
      const attacker = this.currentAttacker();
      const canDirect = !this.m.noDirectAttack;
      const yes = this.ownTurn && this.battle && (desc === 30 ?
        (this.foes.length === 0 && canDirect) || (attacker ? this.foes.some(t => this.attackValue(attacker, t) > 0) :
          this.board.some(c => face(c) && ((c.position ?? 0) & ATTACK) &&
            this.foes.some(t => this.attackValue(c, t) > 0))) : canDirect && !!attacker && attack(attacker) > 0);
      return this.emit({ value: Number(yes) }, `${yes ? 'Accept' : 'Decline'} ${desc === 30 ? 'battle replay' : 'direct attack'}`,
        attacker?.code);
    }
    const code = resolvePromptCardCode(this.p) || (fromDescription >= 1000 ? fromDescription : this.source());
    const i = indexOfEffect(code, desc);
    const guard = guardGenericEffectYn(code, desc, this.guardContext());
    const c = this.p.card ? this.detail(this.p.card) :
      this.cards.find(c => c.controller === 0 && c.code === code && [MZ, SZ, HAND, GY].some(id => id === c.location)) ?? cardAt(code);
    if (guard !== false && XYZ_UPGRADES.has(code) && i === 0 && this.m.intent?.kind === 'summon' &&
        this.m.intent.card.code === code) return this.emit({ value: 1 }, `Use alternate Xyz procedure for ${nameOf(code)}`, code);
    let yes: boolean;
    if (code === C.ark && (desc === 96 || i === 1))
      yes = !disabled(c) && (c.overlays === undefined || c.overlays.length > 0);
    else if (guard === false && !(code === C.sp && i === 1 && this.activation(c, desc) > 0)) yes = false;
    else if ((code === C.phoenix || code === C.unicorn) && i === 1) yes = this.canDraw();
    else if (code === C.lordPrison && i === 2) yes = this.backrow.length < 5;
    else if (code === C.varudras && i === 3 || code === C.jizukiru && i === 1)
      yes = this.foes.length + this.foeBackrow.length > 0;
    else if (FUSION_SOURCES.has(this.source()) && this.availableExtras().some(x => x.code === code && type(x) & FUSION))
      yes = false; // Fusion substitute branch; prioritize using legal opposing field materials.
    else if (desc === 93) yes = this.board.filter(x => !boss(x)).length >= 2;
    else if (code || desc === 221) yes = this.activation(c, desc) > 0;
    else return this.fail(`unrecognized yes/no description ${desc}`);
    if (yes) this.m.intent = { kind: 'activate', card: c, desc };
    return this.emit({ value: yes ? 1 : 0 }, `${yes ? 'Accept' : 'Decline'} ${nameOf(code)} effect ${desc}`, code);
  }

  private currentAttacker() {
    const place = this.m.incoming?.attacker.controller === 0 ? this.m.incoming.attacker : this.m.lastAttacker;
    return place && this.board.find(c => samePlace(c, place) && (!('code' in place) || c.code === place.code));
  }

  private option() {
    const rows = this.choices.map(o => ({ choice: o, desc: optionDesc(o) }));
    if (!rows.length) return this.fail('empty option prompt');
    const codes = new Set(rows.filter(r => r.desc >= 10000).map(r => r.desc >>> 4));
    let code = codes.size === 1 ? [...codes][0] : this.source();
    const choose = (preference: number[]) => preference.map(i => rows.find(r =>
      (r.desc >>> 4) === code && (r.desc & 15) === i)).find(r => r !== undefined);
    let selected: typeof rows[number] | undefined;
    switch (code) {
      case C.mahama: {
        const incoming = this.incoming();
        const value = this.m.battleDamage || (incoming ? this.battleDamage(incoming.attacker, incoming.target, incoming.direct) : 0);
        const burn = this.m.halfDamage ? Math.floor(value / 2) : value;
        const danger = this.attackThreat() >= this.state.lp[0] && !this.protectedBattle();
        selected = choose(!this.damageLocked && (burn >= this.state.lp[1] || !danger) ? [1, 0] : [0, 1]);
        break;
      }
      case C.extravagance: case C.prosperity: {
        const poly = this.has(this.hand, C.superPoly) || this.has(this.backrow, C.superPoly);
        const needThree = code === C.extravagance && poly &&
          this.availableExtras().filter(c => type(c) & FUSION).length <= 6 || this.count(DECK) > 0 && this.count(DECK) <= 6;
        selected = choose(needThree ? [0, 1] : [1, 0]);
        break;
      }
      case C.triAndGuess:
        selected = rows.filter(r => (r.desc >>> 4) === code && (r.desc & 15) <= 2).sort((a, b) =>
          this.triValue(b.desc & 15) - this.triValue(a.desc & 15))[0];
        break;
      case C.trapTrick: selected = choose([0]); break;
      case C.timeMaiden:
        selected = choose(this.cards.some(c => c.code === code && c.location === GY && c.controller === 0) ? [1, 0] : [0, 1]);
        break;
      case C.castel: selected = choose([1, 0]); break;
      case C.storm: {
        const backrow = this.foeBackrow.length;
        const monsters = this.foes.filter(x => (x.position ?? 0) & ATTACK && this.removal(x, 'destroy') > 0).length;
        selected = choose(backrow >= monsters ? [1, 0] : [0, 1]);
        break;
      }
      case C.lordPrison: selected = choose(this.ownTurn ? [0, 1, 2] : [1, 2, 0]); break;
      case C.slumber: selected = choose([0, 1]); break;
      case C.starvingVenom: selected = choose([0, 1, 2, 3]); break;
      case C.sundion: selected = choose([1, 0, 2]); break;
      case C.michion: case C.raphion: case C.gabrion: selected = choose([0, 1, 2]); break;
      case C.utopia: case C.cowboy: case C.zeus: case C.varudras: case C.ultimateSpirit: case C.spiritDragon:
        selected = choose([0, 1, 2, 3]); break;
    }
    if (!selected && rows.every(r => r.desc === 100 || r.desc === 101)) {
      const goingSecond = this.deck.main.filter(id => TIMELORDS.has(id)).length >= 4;
      selected = rows.find(r => r.desc === (goingSecond ? 101 : 100)) ?? rows[0];
    }
    if (!selected && codes.size > 1 && rows.every(r => names.has(r.desc >>> 4))) {
      selected = rank(rows, r => {
        const card = this.cards.find(x => x.controller === 0 && x.code === r.desc >>> 4);
        return card ? this.activation(card, r.desc) : 0;
      })[0]?.item;
      if (selected) code = selected.desc >>> 4;
    }
    if (!selected && rows.length === 1 && names.has(rows[0].desc >>> 4)) selected = rows[0];
    if (!selected) return this.fail(`unknown option descriptions [${rows.map(r => r.desc).join(', ')}] for ${nameOf(code)}`);
    return this.emit({ value: selected.choice.value }, `Choose effect description ${selected.desc} · ${nameOf(code)}`, code);
  }

  private bestTriType() {
    return rank([0, 1, 2], i => this.triValue(i))[0].item;
  }

  private triValue(index: number) {
    const mask = [FUSION, SYNCHRO, XYZ][index];
    return this.zone(EXTRA, 1).filter(c => type(c) & mask).length * 10 -
      this.availableExtras().filter(c => type(c) & mask).length * 13 + Number(index === 2);
  }

  private requiredAttack(attacker: Card, target: Card) {
    if (this.reflect(target)) return -100000 - attack(attacker);
    const win = this.attackValue(attacker, target);
    if (win > 0) return win;
    return -Math.max(0, ((target.position ?? ATTACK) & ATTACK ? attack(target) : target.defense ?? 2000) - attack(attacker));
  }

  private materialValue(c: Card, source: number) {
    if (c.controller === 1) return this.removal(c, 'send') + (this.reflect(c) ? 65 : 0) + attack(c) / 120;
    if (source === C.albaz && c.code === C.albaz) return 35;
    if (source === C.lavaGolem || KAIJU.has(source)) return TOKEN_BLOCK;
    const guard = guardBossCostScore(c, source, boss);
    if (guard !== undefined) return guard;
    if (TIMELORDS.has(c.code)) return this.m.attacked.has(keyOf(c)) ? 70 : -180;
    if (type(c) & TOKEN || c.code === C.fader) return 110;
    if (c.code === C.timeMaiden) return TIMELORDS.has(source) ? 250 : this.hasTimelordRoute() ? -140 : 65;
    return 75 - this.keepValue(c) / 8;
  }

  private setFromDeck(c: Card, source: number) {
    const code = c.code;
    const remaining = this.remaining(code);
    if (source === C.trapTrick && code === C.trapTrick) return TOKEN_BLOCK;
    const current = this.damage([]);
    const simulated = BURN.has(code) && (source !== C.trapTrick || !ATTACK_TRAPS.has(code)) &&
      this.burnEligible(cardAt(code, SZ)) ?
      (source === C.trapTrick ? this.damage([], code) : this.damage([this.damagePlay(code, SZ, this.m.chain.length + 1)])) : current;
    if (simulated.foe <= 0 && simulated.own > 0 && simulated !== current) return 900;
    if (MASS_DEFENSE.has(code) && !this.protectedBattle() && this.attackThreat() >= this.state.lp[0] &&
        this.defense(code) > 0) return 700 + this.defense(code);
    if (this.battle && ATTACK_TRAPS.has(code) && simulated.foe < current.foe &&
        this.attackThreat() >= this.state.lp[0]) return 680 + (current.foe - simulated.foe) / 100;
    if (HEAL.has(code) && !this.reversal()) return 20;
    if (code === C.badReaction && !this.reversal()) return 420;
    if (code === C.giftCard && this.reversal()) return 520;
    if (code === C.imperm && this.foes.some(c => face(c) && !disabled(c) && (type(c) & EFFECT))) return 385;
    if (FIELD_COUNT_BURN.has(code) && simulated.foe < current.foe)
      return 250 + (current.foe - simulated.foe) / 25;
    if (source === C.trapTrick && this.pending.length && BURN.has(code) && !ATTACK_TRAPS.has(code) &&
        simulated.foe >= current.foe) return 30;
    if (code === C.accumulatedFortune && this.m.chain.length < 2) return 75;
    return this.keepValue(c) + (remaining > 2 ? 12 : 0) - (this.has(this.backrow, code) ? 35 : 0);
  }

  private digValue(c: Card) {
    const available = [...this.hand, ...this.backrow];
    if (this.deck.main.includes(C.nurse)) {
      const live = this.reversal();
      const covered = live || available.some(x => x.code === C.nurse || x.code === C.badReaction);
      if (c.code === C.nurse) return live ? 145 : covered ? 315 : 600;
      if (c.code === C.banishment) return covered ? 75 : this.inDeck(C.nurse) ? 550 : 30;
      if (c.code === C.badReaction) return covered ? 250 : 510;
      if (c.code === C.giftCard) return covered ? 525 : 310;
      if (c.code === C.paths) return covered ? this.state.lp[0] > 4600 ? 345 : 220 : 125;
      if (c.code === C.upstart) return covered ? 415 : 30;
      if (c.code === C.trapTrick) return covered && this.remaining(C.giftCard) >= 2 ? 470 : 255;
      if (c.code === C.imperm && !this.has(available, C.imperm)) return !covered || this.attackThreat() >= 3500 ? 400 : 285;
    }
    if (c.code === C.cardcar && !this.has(this.hand, C.cardcar) && !this.m.normalUsed && this.canDraw()) return 380;
    if (c.code === C.peace && this.state.turn === 2 && this.canDraw() && this.attackThreat() >= this.state.lp[0]) return 505;
    if (MASS_DEFENSE.has(c.code)) {
      const defense = available.some(x => MASS_DEFENSE.has(x.code) || ATTACK_TRAPS.has(x.code));
      return defense ? 170 : this.attackThreat() >= 3000 ? 475 : 290;
    }
    if (FIELD_COUNT_BURN.has(c.code)) {
      const tokens = this.has(available, C.ojama);
      return 290 + (tokens ? 70 : 0) + (c.code === C.secretBarrel ? 25 : 0);
    }
    return this.keepValue(c);
  }

  private selectionScore(c: Card, source: number, hint: number, selected: readonly Card[], materials: boolean) {
    const opponent = c.controller === 1;
    const code = c.code;
    if (hint === H.detach || c.location & OVERLAY) return -this.keepValue(c);
    if (source === C.rollback && c.location === GY) return this.copyScore(code, true);
    if (source === C.piri && c.location === DECK) {
      if (this.state.turn === 1) return code === C.michion ? 900 : code === C.gabrion ? 870 : code === C.raphion ? 850 : 0;
      return code === C.timeMaiden ? 800 : this.timelordValue(c);
    }
    if (source === C.banishment && c.location === DECK) return code === C.nurse ? 800 : -1;
    if (source === C.timeMaiden && c.location === DECK) return this.timelordValue(c);
    if (source === C.oneForOne && (c.location === DECK || c.location === HAND && hint === H.summon)) return code === C.timeMaiden ? 800 : -1;
    if (source === C.celestial && c.location === HAND) return TIMELORDS.has(code) ? this.timelordValue(c) : this.keepValue(c) / 4;
    if (source === C.foolish && c.location === DECK) return code === C.timeMaiden ? 800 : -1;
    if (source === C.burialGoods && c.location === DECK) return code === this.burialTarget() ? 800 : 0;
    if ((source === C.duality || source === C.prosperity) && c.location === DECK) return this.digValue(c);
    if (source === C.trapTrick || source === C.lordPrison && c.location === DECK ||
        source === C.tyrant && c.location === GY) return this.setFromDeck(c, source);
    if (source === C.slumber) {
      if (hint >>> 4 === C.slumber && (hint & 15) === 3)
        return code === C.thunderKing ? 220 : 200;
      return code === C.jizukiru ? 220 : 200;
    }
    if (source === C.prosperity && c.location === EXTRA) {
      const fusion = type(c) & FUSION, train = [C.gustav, C.varudras, C.liebe].some(id => id === code);
      return 240 - (fusion && this.has(this.hand, C.superPoly) ? 155 : 0) -
        (train && this.hasTimelordRoute() ? 130 : 0) - Math.max(0, this.extraValue(code)) / 12;
    }
    if (FUSION_SOURCES.has(source) && c.location === EXTRA) return this.fusionValue(c, source);
    if (source === C.ip && !opponent && c.location === EXTRA && type(c) & LINK)
      return c.code === C.sp ? 300 : this.extraValue(code);
    if (!materials && source === C.sp && c.location === MZ && selected.length) {
      if (selected.some(x => x.controller === c.controller)) return TOKEN_BLOCK;
    }
    if (materials && source === C.typhon && !opponent && spentInterruption(c)) return 170;
    if (materials && source === C.ip && this.m.intent?.kind === 'summon' &&
        !this.ipMaterials()?.some(x => samePlace(x, c))) return TOKEN_BLOCK;
    const costSource = materials && source === C.sp ? 0 : source;
    const guarded = guardBossCostScore(c, costSource, boss);
    if (guarded !== undefined && !opponent && (materials || c.location === MZ)) return guarded;
    if (materials) {
      if (FUSION_SOURCES.has(source)) {
        const pool = [...new Map([...this.fusionMaterials(), ...selected, c].map(x => [keyOf(x), x])).values()];
        const groups = this.availableExtras().flatMap(f => this.fusionGroups(f.code, pool))
          .filter(g => g.some(x => samePlace(x, c)) && selected.every(x => g.some(y => samePlace(x, y))));
        if (!groups.length) return -200;
        return this.materialValue(c, source) + Math.max(...groups.map(g => g.reduce((sum, x) => sum + this.materialValue(x, source), 0))) / 10;
      }
      return this.materialValue(c, costSource);
    }
    if (source === C.ring && opponent) {
      const target = this.burnTarget(source);
      return target && samePlace(c, target) ? 800 :
        (c.baseAttack ?? attack(c)) < this.state.lp[0] && attack(c) <= this.state.lp[1] ? attack(c) / 100 : TOKEN_BLOCK;
    }
    if ((source === C.cylinder || source === C.dimensionWall) && opponent) {
      const attacker = this.incoming()?.attacker;
      return attacker && samePlace(c, attacker) ? 700 : attack(c);
    }
    if ([C.imperm, C.veiler, C.dragostapelia].some(id => id === source) && opponent)
      return publicChainNegationTargetValue(c, this.frame) + 10;
    if (source === C.raphion && opponent) return attack(c);
    if (source === C.starvingVenom && opponent) return attack(c) + this.removal(c);
    if (source === C.dora && !opponent) return c.code === C.nurse && this.reversal() ? 280 : this.keepValue(c);
    if (source === C.zeus && c.location === EXTRA) return 60 - Math.max(0, this.extraValue(code)) / 6;
    if (source === C.neoUltimate && c.location === EXTRA) return code === C.neoUltimate ? 300 : -Math.max(0, this.extraValue(code));
    if (hint === H.discard || hint === H.send && c.location === HAND || !opponent && c.location === HAND &&
        (FUSION_SOURCES.has(source) || source === C.chaosHunter || source === C.phoenix || source === C.unicorn || source === C.twinTwisters))
      return code === C.rollback ? 360 : code === C.timeMaiden && this.inDeck(C.michion) && source !== C.oneForOne ?
        280 : 100 - this.keepValue(c);
    if ([H.add, H.summon].includes(hint) || c.location === DECK && !opponent) return this.keepValue(c);
    if (opponent) return this.removal(c, hint === H.destroy || source === C.phoenix || source === C.tornadoDragon ? 'destroy' :
      hint === H.bounce || source === C.typhon ? 'return' : hint === H.banish || source === C.sp || source === C.cosmic ? 'banish' : 'send') +
      attack(c) / 130;
    return 60 - this.keepValue(c);
  }

  private selectCards() {
    const p = this.p, origin = this.source(), nativeHint = Number(p.hint) || this.m.hint;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0)
      return this.fail('malformed card-selection bounds');
    const ipLink = this.m.ipLink;
    const offered = [...pool, ...selected];
    // The Link procedure starts after CHAIN_END and only its first toggle has HINTMSG_LINKMATERIAL.
    const deferredLink = ipLink?.resolved && !this.m.chain.length && !origin && p.opcode === 26 &&
      offered.every(c => c.controller === 0 && c.location === MZ) &&
      offered.some(c => c.code === C.ip && samePlace(c, ipLink.material)) &&
      (ipLink.selected === undefined ? nativeHint === H.link && selected.length === 0 :
        (nativeHint === H.link || !nativeHint) && selected.length === ipLink.selected.length &&
        ipLink.selected.every(x => selected.some(c => c.code === x.code && samePlace(c, x)))) ? ipLink : undefined;
    if (ipLink?.resolved && !this.m.chain.length && !deferredLink) this.m.ipLink = undefined;
    const active = this.m.chain.find(l => l.chainIndex === this.m.solving && l.code === origin) ??
      this.pending.findLast(l => l.controller === 0 && l.code === origin) ??
      (this.m.intent?.card.code === origin ? this.m.intent : undefined);
    const choosingCopy = origin === C.rollback && !active?.copied && pool.every(c => c.location === GY);
    const source = deferredLink?.target ?? (origin === C.rollback && !choosingCopy ? active?.copied ?? origin : origin);
    const hint = deferredLink ? H.link : nativeHint;
    const attacker = this.currentAttacker();
    const isAttack = !!attacker && isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.m.chain.length, min, max, pool) &&
      (hint === H.attack || this.m.intent?.kind === 'attack' && !hint);
    if (attacker && isAttack) {
      const safe = rank(pool, target => this.attackValue(attacker, target))[0];
      if (safe?.score > 0) return this.emit({ indices: [safe.index] },
        `Battle target ${nameOf(safe.item.code)} for ${nameOf(attacker.code)}`, safe.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack with no safe target', attacker.code);
      const best = rank(pool, target => this.requiredAttack(attacker, target))[0];
      if (!best) return this.fail('required attack yielded no targets');
      return this.emit({ indices: [best.index] }, `Required attack target ${nameOf(best.item.code)}`, best.item.code);
    }
    const xyzOverlay = XYZ_UPGRADES.has(source) && min === 1 && [15, 26].includes(p.opcode) &&
      pool.length > 0 && pool.every(c => c.controller === 0 && c.location === MZ && (type(c) & XYZ)) &&
      (hint === H.xyz || this.m.intent?.kind === 'summon' && this.m.intent.card.code === source);
    const contact = source === C.albaLenatus && this.m.intent?.kind === 'summon' && [15, 26].includes(p.opcode);
    const materials = xyzOverlay || MATERIAL_HINTS.has(hint) ||
      isMaterialSelectionPrompt(p.opcode, source, pool, NON_MATERIAL, FUSION_SOURCES) &&
      (p.opcode === 20 || this.m.intent?.kind === 'summon' || FUSION_SOURCES.has(source) && pool.some(c => c.location === MZ));
    if (!source && !hint && !materials && (pool.length !== min || !pool.length && min > 0))
      return this.fail('unknown card-selection context');
    const score = (c: Card) => {
      if (xyzOverlay) return 220 + 90 * Math.min(3, c.overlays?.length ?? 0) -
        (boss(c) && !disabled(c) ? 55 : 0) - attack(c) / 200;
      if (contact && c.controller === 0 && c.code === C.albaz) return 500;
      return this.selectionScore(c, source, hint, selected, materials);
    };
    const fusion = FUSION_SOURCES.has(source) ? active?.fusion : undefined;
    const fieldMaterials = fusion && pool.length && pool.every(c => c.location === MZ) &&
      ![H.discard, H.destroy, H.banish].includes(hint);
    const groups = fieldMaterials ? this.fusionGroups(fusion, [...selected, ...pool]).filter(group =>
      (p.opcode === 26 || group.length - selected.length >= min && group.length - selected.length <= max) &&
      selected.every(c => group.some(x => samePlace(x, c)))) : [];
    const bestGroup = rank(groups, group => group.reduce((sum, c) => sum + this.materialValue(c, source), 0))[0]?.item;
    const sorted = rank(pool, c => bestGroup ? Number(bestGroup.some(x => samePlace(x, c))) * 10000 + score(c) : score(c));
    let indices: number[];
    if (p.opcode === 20) {
      indices = this.selectGroup(pool, min, max, [], c => [c.tribute ?? 1], score, true);
    } else if (p.opcode === 26) {
      const paired = source === C.sp;
      const completePair = paired && selected.some(c => c.controller === 0) && selected.some(c => c.controller === 1);
      const best = sorted[0];
      const anotherDragon = contact && best?.item.controller === 1 && best.item.race === DRAGON &&
        this.removal(best.item, 'send') >= 45;
      const mayFinish = (bestGroup && bestGroup.every(c => selected.some(x => samePlace(x, c)))) || completePair || paired && shouldStopPairedUnselect(selected, pool, boss) ||
        !best || selected.length >= max || !anotherDragon && (!bestGroup && materials || best.score <= 0);
      if (p.finishable && mayFinish) {
        if (deferredLink) this.m.ipLink = undefined;
        return this.emit({ cancel: true }, `Finish selection for ${nameOf(source)} · ${selected.length} selected`, source);
      }
      if (!best) return this.fail('native toggle without an offer or finish');
      if (p.cancelable && selected.length === 0 && best.score <= -300 && source) {
        if (this.m.intent?.kind === 'summon' && this.m.intent.summonKey)
          this.m.canceledSummons.add(this.m.intent.summonKey);
        if (deferredLink) this.m.ipLink = undefined;
        return this.emit({ cancel: true }, `Decline unsafe optional selection for ${nameOf(source)}`, source);
      }
      if (deferredLink) deferredLink.selected = [...selected, best.item];
      indices = [best.index];
    } else {
      if (min > max || sorted.length < min) return this.fail('insufficient offered cards');
      if (p.cancelable && [H.fieldFirst, H.attack].includes(hint) && sorted[0]?.score <= 0)
        return this.emit({ cancel: true }, 'Open native field/grave selection', source);
      const useful = sorted.filter(x => x.score > 0 && (x.item.controller === 1 ||
        contact && x.item.code === C.albaz)).length;
      const count = bestGroup ? bestGroup.length - selected.length :
        source === C.alternativeUltimate && hint === H.destroy || contact ?
        Math.max(min, Math.min(max, useful)) : min;
      indices = sorted.slice(0, count).map(x => x.index);
    }
    const resolving = this.m.chain.find(c => c.chainIndex === this.m.solving);
    const picked = pool[indices[0]];
    if (p.opcode === 15 && resolving?.code === C.ip && resolving.controller === 0 && resolving.location === MZ &&
        indexOfEffect(C.ip, resolving.desc) === 0 && hint === H.summon && indices.length === 1 &&
        picked?.controller === 0 && picked.location === EXTRA && type(picked) & LINK)
      this.m.ipLink = { chainIndex: resolving.chainIndex, target: picked.code, material: resolving };
    if (source === C.piri && indices.length === 1) {
      this.m.mapTarget = pool[indices[0]].code;
      this.m.mapThrough = this.state.turn + 1;
    }
    if (choosingCopy && active && indices.length === 1) active.copied = picked.code;
    if (active && FUSION_SOURCES.has(source) && indices.length === 1 &&
        picked?.controller === 0 && picked.location === EXTRA && type(picked) & FUSION) active.fusion = picked.code;
    return this.emit({ indices }, `${materials ? 'Materials' : 'Select'} for ${nameOf(source)} · hint ${hint || 'none'} · ${indices.map(i =>
      `${pool[i].controller ? 'opponent' : 'own'} ${nameOf(pool[i].code)}`).join(', ')}`, pool[indices[0]]?.code);
  }

  private selectGroup(pool: readonly Card[], target: number, max: number, mandatory: readonly Card[],
    values: (c: Card) => number[], score: (c: Card) => number, atLeast: boolean, min = 0, minimal = false) {
    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [i, card] of [...mandatory, ...pool].entries()) {
      const fixed = i < mandatory.length;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      const weights = values(card);
      for (const group of groups.values()) {
        if (!fixed && group.indices.length >= max) continue;
        for (const weight of atLeast ? [Math.max(...weights)] : weights) {
          const total = group.total + weight;
          const floor = group.floor + Math.min(...weights), least = Math.min(group.least, ...weights);
          if ((!atLeast && total > target) || (minimal && floor - least >= target)) continue;
          const indices = fixed ? group.indices : [...group.indices, i - mandatory.length];
          const rating = group.score + (fixed ? 0 : score(card));
          const key = minimal ? `${indices.length}:${total}:${floor}:${least}` :
            `${indices.length}:${atLeast ? Math.min(target, total) : total}`;
          if (rating > (next.get(key)?.score ?? -Infinity))
            next.set(key, { indices, total, floor, least, score: rating });
        }
      }
      groups = next;
    }
    const legal = [...groups.values()].filter(g => (atLeast ? g.total >= target : g.total === target) &&
      g.indices.length >= min);
    const best = legal.sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) return this.fail(`no native combination for value ${target}`);
    return best.indices;
  }

  private sum() {
    const { target, mode = 0, min = 0 } = this.p;
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    const mandatory = (this.p.mandatory ?? []).map(c => this.detail(c));
    if (target === undefined || !Number.isInteger(target) || target <= 0 || mode !== 0 && mode !== 1)
      return this.fail('malformed native sum');
    const source = this.source();
    const max = Math.min(pool.length, 63 - mandatory.length, mode === 1 ? pool.length : this.p.max || pool.length);
    const indices = this.selectGroup(pool, target, max, mandatory, c => {
      const parameter = (c.parameter ?? c.level ?? 0) >>> 0;
      if (parameter & 0x80000000) return [parameter & 0x7fffffff];
      const low = parameter & 0xffff, high = (parameter >>> 16) || low;
      return low === high ? [low] : [low, high];
    }, c => this.materialValue(c, source), mode === 1, mode === 0 ? min : 0, mode === 1);
    return this.emit({ indices }, `Material sum ${target} for ${nameOf(source)}`, source);
  }

  private places() {
    const pool = this.p.places ?? [];
    const count = Math.max(1, this.p.count ?? 1);
    if (!Number.isInteger(count) || pool.length < count) return this.fail('insufficient offered zones');
    const source = this.source();
    const chosen = rank(pool, p => {
      if (this.p.opcode === 24) return Number(p.controller === 1) * 30 + Number(p.location === MZ) * 10;
      let value = p.controller === 0 ? 50 : 0;
      if (p.location === SZ) {
        const opposite = this.foeBackrow.find(c => c.sequence === 4 - p.sequence);
        value += opposite ? source === C.imperm ? 10 : -10 : 0;
        if (p.sequence >= 5) value -= 8;
        if (p.controller === 0 && this.m.impermColumns.has(p.sequence)) value -= 150;
      } else if (p.location === MZ && p.sequence >= 5) {
        value += (PRINTED[source]?.[0] ?? 0) & LINK ? 15 : -12;
      }
      return value - Math.abs(p.sequence - 2);
    }).slice(0, count);
    return this.emit({ indices: chosen.map(x => x.index) }, `Choose ${count} offered zone(s) for ${nameOf(source)}`, source);
  }

  private position() {
    const code = resolvePromptCardCode(this.p);
    const c = this.m.intent?.card.code === code ? this.m.intent.card : cardAt(code);
    const attackNow = this.ownTurn && this.state.turn > 1 && this.state.phase === MP1;
    const wanted = type(c) & LINK || TIMELORDS.has(code) && attackNow && this.attackScore(c) > 0 ? ATTACK :
      code === C.cowboy ? DEFENSE : publicBattlePosition(c, this.cards, attackNow);
    const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(pos => this.choices.some(o => o.value === pos));
    if (value === undefined) return this.fail('no offered position');
    return this.emit({ value }, `Position ${value} for ${nameOf(code)}`, code);
  }

  private counters() {
    const count = this.p.count;
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    if (count === undefined || !Number.isInteger(count) || count < 0 ||
        pool.some(c => !Number.isInteger(c.available) || c.available! < 0))
      return this.fail('invalid counter request');
    const counts = pool.map(() => 0);
    let remaining = count;
    for (const row of rank(pool, c => c.controller === 1 ? 300 + this.removal(c) : -this.keepValue(c))) {
      counts[row.index] = Math.min(remaining, row.item.available!);
      remaining -= counts[row.index];
    }
    if (remaining) return this.fail('counter request exceeds offered capacities');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private flags() {
    const count = this.p.count ?? 1, source = this.source();
    if (!Number.isInteger(count) || count < 1 || this.choices.length < count)
      return this.fail('insufficient offered race/attribute flags');
    const value = (c: Card) => this.p.opcode === 140 ? c.race ?? 0 : c.attribute ?? 0;
    const indices = rank(this.choices, o =>
      this.board.filter(c => value(c) & o.value).reduce((sum, c) => sum + (boss(c) ? 80 : 15), 0) +
      (source === C.mudragon && o.value === (this.pending.at(-1)?.targets?.map(t =>
        this.board.find(c => samePlace(c, t))?.attribute).find(a => a !== undefined)) ? 150 : 0))
      .slice(0, count).map(x => x.index);
    return this.emit({ indices }, `Choose ${count} native race/attribute flag(s)`, source);
  }

  answer() {
    if (this.m.ipLink?.resolved && !this.m.chain.length && this.p.opcode !== 26) this.m.ipLink = undefined;
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) return this.fail('native RETRY or wrong prompt player');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.effectYesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const cards = (this.p.cards ?? []).map(c => this.detail(c));
        if (!cards.length) return this.fail('empty native sort');
        const indices = rank(cards, c => this.p.opcode === 21 ? this.activation(c, c.description ?? 0) :
          this.keepValue(c)).map(x => x.index);
        return this.emit({ indices }, this.p.opcode === 21 ? 'Order simultaneous effects' : 'Order cards by follow-up value');
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const pick = this.choices.find(o => o.value === 2);
        if (!pick) return this.fail('missing rock-paper-scissors response');
        return this.emit({ value: pick.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.flags();
      default: return this.fail('unsupported native opcode');
    }
  }

  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
  private fail(reason: string): never {
    throw new Error(`ChainBurnPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }
}

/** Standalone strategy. States are seat-relative and history is cumulative. */
export class ChainBurnPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: ChainBurnDeck;
  private readonly memory = new Memory();

  constructor(deck: ChainBurnDeck) { this.deck = artworkDeck(deck); }

  answer(state: ChainBurnState, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt!, this.memory, this.deck).answer();
    // A shared material decision also completes the deferred I:P selection.
    if (view.prompt!.opcode === 26 && 'cancel' in decision.answer && decision.answer.cancel)
      this.memory.ipLink = undefined;
    this.memory.decisions++;
    this.memory.trace.push({ turn: view.turn, opcode: view.prompt!.opcode, code: decision.code, reason: decision.reason });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'chainburn' as const, turn: m.turn, decisions: m.decisions,
      locks: { summonLocked: m.summonLocked, drawLocked: m.drawLocked, searchLocked: m.searchLocked,
        halfDamage: m.halfDamage, noDamage: m.darkRuler || m.turn >= 0 && m.turn <= m.silenceThrough,
        trapBudget: Number.isFinite(m.trapBudget) ? m.trapBudget : null, battleProtection: m.shield },
      trace: [...m.trace],
    };
  }
}
