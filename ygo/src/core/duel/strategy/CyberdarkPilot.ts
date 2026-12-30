import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_CODES, GENERIC_HANDTRAPS, SHARED_LOC, SHARED_POS,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, resolvePromptCardCode,
  shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicNegationTargetValue,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { calledRevivalTargetInstance, DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax } from './SharedUtilityPolicy.ts';

export const CYBERDARK_CARDS = {
  nachster: 1142880, // 电子龙·次代星
  invasion: 1157683, // 电子暗黑侵略
  cyberEndDragon: 1546123, // 电子终结龙
  vimana: 2609443, // 先史遗产 维摩那
  keel: 3019642, // 电子暗黑龙骨
  overloadFusion: 3659803, // 超载融合
  chimera: 5370235, // 电子暗黑嵌合体
  heosvarog: 8963089, // 黎铭机 厄俄斯瓦罗格
  dragonroid: 9069157, // 龙机人
  imperm: 10045474, // 无限泡影
  infinity: 10443957, // 电子龙·无限
  regulus: 10604644, // 兽带斗神“王者”轩辕十四
  ash: 14558127, // 灰流丽
  cyberneticRevolution: 18597560, // 电子革命
  cyberdarknessDragon: 18967507, // 铠狱龙-电子暗冥龙
  jormungardr: 19715246, // 电子世界蛇
  limiterRemoval: 23171610, // 限制解除
  core: 23893227, // 电子龙核
  polymerization: 24094653, // 融合
  droplet: 24299458, // 禁忌的一滴
  darkRuler: 54693926, // 冥王结界波
  calledBy: 24224830, // 墓穴的指名者
  ttt: 25311006, // 三战之才
  spLittleKnight: 29301450, // S：P小夜骑士
  vier: 29975188, // 电子龙四型
  cyberEndTerminus: 30275298, // 终击龙-电子终结龙
  eternalCyber: 32768230, // 永恒电子
  revsystem: 33041277, // 电子革命系统
  futureFusionOver: 33099732, // 超未来融合
  cyberdarkEndDragon: 37542782, // 铠皇龙-电子暗黑终结龙
  powerBond: 37630732, // 力量结合
  cyberdarkDragon: 40418351, // 铠黑龙-电子暗黑龙
  horn: 41230939, // 电子暗黑魔角
  clockworkKnight: 41739381, // 机械驱动的骑士
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  inferno: 44352516, // 电子暗黑业火
  rebirthJudgment: 45064756, // 轮回独断
  cannon: 45078193, // 电子暗黑火炮
  sieger: 46724542, // 电子龙·凯旋
  superPoly: 48130397, // 超融合
  cyberloadFusion: 55704856, // 电子负载融合
  wurm: 56100345, // 电子暗黑亚龙
  herz: 56364287, // 电子龙芯
  nova: 58069384, // 电子龙·新星
  imperionBlaster: 58707981, // 无孔炮塔-无效爆破炮手
  drei: 59281922, // 电子龙三型
  ogre: 59438930, // 幽鬼兔
  cyberEmergency: 60600126, // 电子紧急呼救
  cyberneticHorizon: 63031396, // 电子地平线
  overdragon: 64599569, // 嵌合超载龙
  cyberdarkRealm: 64753988, // 电子暗黑世界
  cyberDragonLight: 66664203, // 机光龙-电子龙
  cyberDragon: 70095154, // 电子龙
  fusionGuard: 73026394, // 融合防御
  terraforming: 73628505, // 星球改造
  cyberTwinDragon: 74157028, // 电子双生龙
  dnaSurgery: 74701381, // DNA改造手术
  powerWall: 76403456, // 力量之壁
  cyberKirin: 76986005, // 电子麒麟
  futureFusion: 77565204, // 未来融合
  edge: 77625948, // 电子暗黑刃翼
  fortressDragon: 79229522, // 嵌合要塞龙
  cyberdarkImpact: 80033124, // 电子暗黑冲击！
  cyberEternityDragon: 82315403, // 电子永恒龙
  claw: 82562802, // 电子暗黑恶爪
  rampageDragon: 84058253, // 嵌合狂暴龙
  rainbowOverdragon: 84544192, // 究极宝玉神 虹龙 超越
  clockworkNight: 84797028, // 机械驱动之夜
  repairPlant: 86686671, // 电子修理工厂
  megafleetDragon: 87116928, // 嵌合巨舰龙
  futureFusionNova: 92058902, // 未来融合·新星
  droll: 94145021, // 小丑与锁鸟
  fiveHeadedDragon: 99267150, // 五神龙
} as const;

export const CD_CARDS = CYBERDARK_CARDS;

const C = CYBERDARK_CARDS;
const LOC = SHARED_LOC;
const POS = SHARED_POS;

const MAIN1 = 0x04;
const BATTLE_START = 0x08;
const BATTLE = 0x80;
const MAIN2 = 0x100;
const END = 0x200;

const TYPE_MONSTER = 0x1;
const TYPE_SPELL = 0x2;
const TYPE_TRAP = 0x4;
const TYPE_FUSION = 0x40;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;

const ATTR_EARTH = 0x01;
const ATTR_FIRE = 0x04;
const ATTR_WIND = 0x08;
const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;

const RACE_WARRIOR = 0x1;
const RACE_SPELLCASTER = 0x2;
const RACE_ZOMBIE = 0x10;
const RACE_MACHINE = 0x20;
const RACE_WINGED_BEAST = 0x200;
const RACE_DRAGON = 0x2000;
const RACE_PSYCHIC = 0x100000;

// [type, level/rank/link, attr, race, atk, def]
const CARD_META: Readonly<Record<number, readonly [number, number, number, number, number, number]>> = {
  [C.nachster]: [0x21, 1, ATTR_LIGHT, RACE_MACHINE, 200, 200],
  [C.invasion]: [0x20004, 0, 0, 0, 0, 0],
  [C.cyberEndDragon]: [0x61, 10, ATTR_LIGHT, RACE_MACHINE, 4000, 2800],
  [C.vimana]: [0x800021, 5, ATTR_LIGHT, RACE_MACHINE, 2300, 2600],
  [C.keel]: [0x21, 4, ATTR_DARK, RACE_MACHINE, 800, 800],
  [C.overloadFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.chimera]: [0x21, 4, ATTR_DARK, RACE_MACHINE, 800, 2100],
  [C.heosvarog]: [0x61, 7, ATTR_LIGHT, RACE_MACHINE, 0, 2800],
  [C.dragonroid]: [0x21, 8, ATTR_WIND, RACE_MACHINE, 2900, 1000],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.infinity]: [0x800021, 6, ATTR_LIGHT, RACE_MACHINE, 2100, 1600],
  [C.regulus]: [0x21, 8, ATTR_EARTH, RACE_MACHINE, 2800, 1600],
  [C.ash]: [0x1021, 3, ATTR_FIRE, RACE_ZOMBIE, 0, 1800],
  [C.cyberneticRevolution]: [0x4, 0, 0, 0, 0, 0],
  [C.cyberdarknessDragon]: [0x61, 10, ATTR_DARK, RACE_MACHINE, 2000, 2000],
  [C.jormungardr]: [0x2000021, 5, ATTR_LIGHT, RACE_MACHINE, 1000, 2100],
  [C.limiterRemoval]: [0x10002, 0, 0, 0, 0, 0],
  [C.core]: [0x21, 2, ATTR_LIGHT, RACE_MACHINE, 400, 1500],
  [C.polymerization]: [0x2, 0, 0, 0, 0, 0],
  [C.droplet]: [0x10002, 0, 0, 0, 0, 0],
  [C.darkRuler]: [2, 0, 0, 0, 0, 0],
  [C.calledBy]: [0x10002, 0, 0, 0, 0, 0],
  [C.ttt]: [0x2, 0, 0, 0, 0, 0],
  [C.spLittleKnight]: [0x4000021, 2, ATTR_DARK, RACE_WARRIOR, 1600, 0],
  [C.vier]: [0x21, 4, ATTR_LIGHT, RACE_MACHINE, 1100, 1600],
  [C.cyberEndTerminus]: [0x61, 10, ATTR_LIGHT, RACE_MACHINE, 4000, 2800],
  [C.eternalCyber]: [0x10002, 0, 0, 0, 0, 0],
  [C.revsystem]: [0x2, 0, 0, 0, 0, 0],
  [C.futureFusionOver]: [0x20002, 0, 0, 0, 0, 0],
  [C.cyberdarkEndDragon]: [0x61, 12, ATTR_DARK, RACE_MACHINE, 5000, 3800],
  [C.powerBond]: [0x2, 0, 0, 0, 0, 0],
  [C.cyberdarkDragon]: [0x61, 8, ATTR_DARK, RACE_MACHINE, 1000, 1000],
  [C.horn]: [0x21, 4, ATTR_DARK, RACE_MACHINE, 800, 800],
  [C.clockworkKnight]: [0x4000021, 1, ATTR_EARTH, RACE_MACHINE, 500, 0],
  [C.fuwalos]: [0x21, 4, ATTR_WIND, RACE_WINGED_BEAST, 100, 600],
  [C.inferno]: [0x80002, 0, 0, 0, 0, 0],
  [C.rebirthJudgment]: [0x20004, 0, 0, 0, 0, 0],
  [C.cannon]: [0x21, 3, ATTR_DARK, RACE_DRAGON, 1600, 800],
  [C.sieger]: [0x4000021, 2, ATTR_LIGHT, RACE_MACHINE, 2100, 0],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.cyberloadFusion]: [0x10002, 0, 0, 0, 0, 0],
  [C.wurm]: [0x21, 5, ATTR_DARK, RACE_MACHINE, 800, 2100],
  [C.herz]: [0x21, 1, ATTR_LIGHT, RACE_MACHINE, 100, 100],
  [C.nova]: [0x800021, 5, ATTR_LIGHT, RACE_MACHINE, 2100, 1600],
  [C.imperionBlaster]: [0x1000021, 5, ATTR_LIGHT, RACE_MACHINE, 500, 2000],
  [C.drei]: [0x21, 4, ATTR_LIGHT, RACE_MACHINE, 1800, 800],
  [C.ogre]: [0x1021, 3, ATTR_LIGHT, RACE_PSYCHIC, 0, 1800],
  [C.cyberEmergency]: [0x2, 0, 0, 0, 0, 0],
  [C.cyberneticHorizon]: [0x2, 0, 0, 0, 0, 0],
  [C.overdragon]: [0x61, 9, ATTR_DARK, RACE_MACHINE, 1600, 1600],
  [C.cyberdarkRealm]: [0x20002, 0, 0, 0, 0, 0],
  [C.cyberDragonLight]: [0x21, 5, ATTR_LIGHT, RACE_MACHINE, 2100, 1600],
  [C.cyberDragon]: [0x21, 5, ATTR_LIGHT, RACE_MACHINE, 2100, 1600],
  [C.fusionGuard]: [0x100004, 0, 0, 0, 0, 0],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.cyberTwinDragon]: [0x61, 8, ATTR_LIGHT, RACE_MACHINE, 2800, 2100],
  [C.dnaSurgery]: [0x20004, 0, 0, 0, 0, 0],
  [C.powerWall]: [0x4, 0, 0, 0, 0, 0],
  [C.cyberKirin]: [0x21, 3, ATTR_LIGHT, RACE_MACHINE, 300, 800],
  [C.futureFusion]: [0x20002, 0, 0, 0, 0, 0],
  [C.edge]: [0x21, 4, ATTR_DARK, RACE_MACHINE, 800, 800],
  [C.fortressDragon]: [0x61, 8, ATTR_DARK, RACE_MACHINE, 2000, 0],
  [C.cyberdarkImpact]: [0x2, 0, 0, 0, 0, 0],
  [C.cyberEternityDragon]: [0x61, 10, ATTR_LIGHT, RACE_MACHINE, 2800, 4000],
  [C.claw]: [0x21, 3, ATTR_DARK, RACE_DRAGON, 1600, 800],
  [C.rampageDragon]: [0x61, 5, ATTR_DARK, RACE_MACHINE, 2100, 1600],
  [C.rainbowOverdragon]: [0x61, 12, ATTR_LIGHT, RACE_DRAGON, 4000, 0],
  [C.clockworkNight]: [0x20002, 0, 0, 0, 0, 0],
  [C.repairPlant]: [0x2, 0, 0, 0, 0, 0],
  [C.megafleetDragon]: [0x61, 10, ATTR_DARK, RACE_MACHINE, 2400, 0],
  [C.futureFusionNova]: [0x20002, 0, 0, 0, 0, 0],
  [C.droll]: [0x21, 1, ATTR_WIND, RACE_SPELLCASTER, 0, 0],
  [C.fiveHeadedDragon]: [0x61, 12, ATTR_DARK, RACE_DRAGON, 5000, 5000],
};

const CYBERDARK_MAIN_MONSTERS = new Set<number>([
  C.claw, C.cannon, C.chimera, C.wurm, C.horn, C.edge, C.keel,
]);

const CYBERDARK_TRIO = new Set<number>([
  C.horn, C.edge, C.keel,
]);

const CYBERDARK_EFFECT_MONSTERS = new Set<number>([
  C.claw, C.cannon, C.chimera, C.wurm, C.horn, C.edge, C.keel,
  C.cyberdarkDragon, C.cyberdarknessDragon, C.cyberdarkEndDragon,
]);

const CYBER_DRAGON_NAME_ON_FIELD_GY = new Set<number>([
  C.cyberDragon, C.core, C.herz, C.nachster, C.vier, C.drei, C.wurm, C.sieger,
]);

const CYBER_DRAGON_MONSTERS = new Set<number>([
  C.cyberDragon, C.core, C.herz, C.nachster, C.vier, C.drei,
  C.wurm, C.cyberDragonLight, C.jormungardr, C.nova, C.infinity, C.sieger,
]);

const BOSS_MONSTERS = new Set<number>([
  C.cyberdarkEndDragon, C.cyberdarknessDragon, C.infinity, C.regulus,
  C.vimana, C.heosvarog, C.cyberEndTerminus, C.cyberEndDragon,
  C.cyberEternityDragon, C.fiveHeadedDragon, C.rainbowOverdragon,
]);

const NON_MATERIAL_UNSELECT = new Set<number>([
  C.cyberneticHorizon, C.chimera, C.invasion, C.clockworkKnight,
  C.spLittleKnight, C.heosvarog, C.rampageDragon, C.repairPlant,
  C.ttt, C.calledBy, C.imperm, C.droplet, C.inferno, C.jormungardr,
]);

const FUSION_SOURCES = new Set<number>([
  C.powerBond, C.overloadFusion, C.polymerization, C.cyberloadFusion,
  C.superPoly, C.cyberdarkImpact, C.futureFusion, C.futureFusionOver,
  C.futureFusionNova, C.cyberDragonLight, C.fortressDragon, C.megafleetDragon,
  C.cyberdarkEndDragon,
]);

const CONTINUOUS_SPELLS = new Set<number>([
  C.cyberdarkRealm, C.clockworkNight, C.futureFusion, C.futureFusionOver, C.futureFusionNova,
]);

const LINK_CODES = new Set<number>([
  C.clockworkKnight, C.sieger, C.spLittleKnight,
]);

export interface CyberdarkDeck {
  main: number[];
  extra: number[];
  side?: number[];
}

export interface CdCard extends GuardrailCard {
  description?: number;
  attribute?: number;
  race?: number;
  baseDefense?: number;
  parameter?: number;
  available?: number;
  forced?: boolean;
  alias?: number;
  overlays?: readonly number[];
  equipTarget?: CdPlace;
  equippedTo?: CdPlace;
  equipped?: boolean;
  status?: number;
  direct?: boolean;
  setcode?: string | number;
}

export interface CdPlace {
  controller: number;
  location: number;
  sequence: number;
}

export interface CdChoice {
  value: number;
  label: string;
  card?: CdCard;
  descriptionId?: number;
}

export interface CdPrompt extends GuardrailPrompt {
  choices?: CdChoice[];
  cards?: CdCard[];
  selected?: CdCard[];
  mandatory?: CdCard[];
  places?: CdPlace[];
  count?: number;
  min?: number;
  max?: number;
  target?: number;
  mode?: number;
  hint?: number;
  forced?: boolean;
  announceCards?: CdCard[];
  card?: CdCard;
}

export interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: [number, number];
  cards: CdCard[];
  counts?: unknown[];
  prompt?: CdPrompt | null;
}

export interface Decision {
  answer: Record<string, unknown>;
  code?: number;
  reason: string;
}

interface ChainEntry {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  desc: number;
  chainIndex: number;
  negated?: boolean;
  activationNegated?: boolean;
  impermColumn?: number;
  summonedAt?: CdPlace;
  solved?: boolean;
}

interface Trace {
  code?: number;
  reason: string;
  turn: number;
  opcode: number;
}

function integer(v: unknown, min = -Infinity, max = Infinity): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
}

function validCard(c: unknown): c is CdCard {
  if (!c || typeof c !== 'object') return false;
  const x = c as Partial<CdCard>;
  return integer(x.code, 0) && integer(x.controller, 0, 1) && integer(x.location, 0) && integer(x.sequence, 0);
}

function validPlace(p: unknown): p is CdPlace {
  if (!p || typeof p !== 'object') return false;
  const x = p as Partial<CdPlace>;
  return integer(x.controller, 0, 1) && integer(x.location, 0) && integer(x.sequence, 0);
}

function face(c: CdCard): boolean {
  return ((c.position ?? POS.FACE_UP) & POS.FACE_UP) !== 0;
}

function typeOf(c: CdCard): number {
  return c.type || CARD_META[c.code]?.[0] || 0;
}

function lv(c: CdCard): number {
  const raw = c.level ?? c.rank ?? 0;
  if (raw > 0) return raw & 0xff;
  const meta = CARD_META[c.code];
  if (!meta) return 0;
  return (meta[0] & TYPE_LINK) !== 0 ? 0 : meta[1];
}

function attrOf(c: CdCard): number {
  return c.attribute || CARD_META[c.code]?.[2] || 0;
}

function raceOf(c: CdCard): number {
  return c.race || CARD_META[c.code]?.[3] || 0;
}

function baseAtkOf(c: CdCard): number {
  if (c.baseAttack !== undefined && c.baseAttack >= 0) return c.baseAttack;
  return CARD_META[c.code]?.[4] ?? Math.max(0, c.attack ?? 0);
}

function atk(c: CdCard): number {
  const v = c.attack ?? c.baseAttack;
  if (v !== undefined && v >= 0) return v;
  return CARD_META[c.code]?.[4] ?? 0;
}

function defVal(c: CdCard): number {
  const v = c.defense ?? c.baseDefense;
  if (v !== undefined && v >= 0) return v;
  return CARD_META[c.code]?.[5] ?? 0;
}

function isLink(c: CdCard): boolean {
  return (typeOf(c) & TYPE_LINK) !== 0 || LINK_CODES.has(c.code);
}

function isMonster(c: CdCard): boolean {
  const t = typeOf(c);
  if (t) return (t & TYPE_MONSTER) !== 0;
  return c.location === LOC.MZ;
}

function isSpellOrTrap(c: CdCard): boolean {
  const t = typeOf(c);
  return (t & (TYPE_SPELL | TYPE_TRAP)) !== 0;
}

function isCyberDragonOnFieldOrGy(c: CdCard): boolean {
  if (c.code === C.cyberDragon) return true;
  if (c.alias && artworkCode(c.alias) === C.cyberDragon) return true;
  if ((c.location === LOC.MZ && face(c)) || c.location === LOC.GY) {
    return CYBER_DRAGON_NAME_ON_FIELD_GY.has(c.code);
  }
  return false;
}

function sameSlot(
  a: { controller: number; location: number; sequence: number },
  b: { controller: number; location: number; sequence: number },
): boolean {
  return a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
}

const slotKey = (c: CdPlace) => `${c.controller}:${c.location}:${c.sequence}`;
const effectIndex = (code: number, desc: number) => Math.floor(desc / 16) === code ? desc % 16 : desc === 0 ? 0 : -1;

function rank<T>(items: readonly T[], score: (item: T, index: number) => number): Array<{ item: T; index: number; score: number }> {
  return items
    .map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function choiceKind(
  o: CdChoice,
): 'summon' | 'spsummon' | 'activate' | 'mset' | 'sset' | 'reposition' | 'attack' | 'battle' | 'main2' | 'end' | 'pass' | 'other' {
  const lbl = o.label;
  if (o.value === -1 || lbl.includes('不连锁')) return 'pass';
  if (lbl.includes('结束回合')) return 'end';
  if (lbl.includes('战斗阶段')) return 'battle';
  if (lbl.includes('主要阶段 2') || lbl.includes('主要阶段2')) return 'main2';
  if (lbl === '攻击' || lbl.startsWith('攻击')) return 'attack';
  if (lbl.includes('通常召唤')) return 'summon';
  if (lbl.includes('特殊召唤')) return 'spsummon';
  if (lbl.includes('发动')) return 'activate';
  if (lbl.includes('覆盖魔法') || lbl.includes('盖放魔法')) return 'sset';
  if (lbl.includes('放置') || lbl.includes('盖放怪兽')) return 'mset';
  if (lbl.includes('表示形式')) return 'reposition';
  return 'other';
}

class Observation {
  turn = 0;
  processed = 0;
  chain: ChainEntry[] = [];
  solving = 0;
  pendingActivation?: { code: number; response?: ChainEntry };
  equipTargets = new Map<string, CdPlace>();
  lastChainSource = 0;
  lastIntentCode = 0;
  lastIntentCard: CdCard | null = null;
  lastAttacker: CdCard | null = null;
  oppSpecialSummons = 0;
  ownNormalSummons = 0;
  machineLock = false;
  machineExtraLock = false;
  chimeraGyFusionReady = false;
  drollActive = false;
  ownTax = false;
  enemyTaxes = new Map<number, number>();
  impermColumns = new Set<number>();
  setSpells = new Set<number>();
  noDamage = false;
  noDirect = false;
  cyberloadAttacker?: CdPlace;
  futureFusionNovaLock = false;
  futureFusionNovaAttacker?: CdPlace;
  siegerZeroDamage = new Set<string>();
  chainTargets = new Map<number, CdPlace[]>();
  pendingCalledTarget?: PublicTarget & { code: number };
  attacks = new Map<string, number>();
  rampageMill = new Map<string, number>();
  horizonCost?: CdCard;
  selectionHint = 0;
  fusionTarget = 0;
  wurmUsedDuel = false;
  futureFusionOverFoolishTurn = 0;
  oppMonsterActivatedMain = false;
  usedCardTurns = new Set<string>();
  usedCodeTurns = new Set<number>();
  ownUsedChainThisChain = new Set<number>();

  private clearExtraTurnState(): void {
    this.futureFusionNovaLock = false;
    this.futureFusionNovaAttacker = undefined;
    this.siegerZeroDamage.clear();
    this.chainTargets.clear();
    this.pendingCalledTarget = undefined;
  }

  observe(state: State, history: readonly NativeMessage[]): void {
    if (state.turn !== this.turn) {
      this.resetTurn(state.turn);
      this.clearExtraTurnState();
    }
    if (history.length < this.processed) {
      this.processed = 0;
      this.equipTargets.clear();
    }
    const batch = history.slice(this.processed);
    this.processed = history.length;

    for (const message of batch) {
      const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
      const slot = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const resolving = this.chain.find(x => x.chainIndex === this.solving);
      if (message.opcode === 2 && bytes.length === 7 && bytes[1] === 3 && bytes[2] === 0) {
        this.selectionHint = new DataView(bytes.buffer).getUint32(3, true);
      }
      if (message.opcode === 110 && bytes.length === 9 && bytes[1] === 0) {
        const key = slotKey(slot(1));
        this.attacks.set(key, (this.attacks.get(key) ?? 0) + 1);
      }
      if (message.opcode === 50 && bytes.length >= 17) {
        const from = slot(5), to = slot(9), view = new DataView(bytes.buffer);
        if (from.controller === 1 && from.location === LOC.SZ && !sameSlot(from, to)) this.setSpells.delete(from.sequence);
        if (from.location === LOC.MZ && !sameSlot(from, to)) {
          this.attacks.delete(slotKey(from));
          this.rampageMill.delete(slotKey(from));
          if (this.siegerZeroDamage.delete(slotKey(from)) && to.controller === 0 && to.location === LOC.MZ)
            this.siegerZeroDamage.add(slotKey(to));
          if (this.futureFusionNovaAttacker && sameSlot(from, this.futureFusionNovaAttacker))
            this.futureFusionNovaAttacker = to.controller === 0 && to.location === LOC.MZ ? to : undefined;
        }
        if (to.controller === 1 && to.location === LOC.SZ && bytes[12] & POS.FACE_DOWN) this.setSpells.add(to.sequence);
        if (resolving?.code === C.rampageDragon && resolving.controller === 0 && from.location === LOC.DECK &&
          from.controller === 0 && to.location === LOC.GY && (view.getUint32(13, true) & 0x40)) {
          const key = slotKey(resolving);
          this.rampageMill.set(key, (this.rampageMill.get(key) ?? 0) + 1);
        }
      }
      if (message.opcode === 62 && bytes.length >= 9 && bytes[5] === 0 &&
        (resolving?.code === C.cyberloadFusion || resolving?.code === C.futureFusionNova) &&
        resolving.controller === 0) resolving.summonedAt = slot(5);
      if (message.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const targetLink = this.solving ? resolving : this.chain.at(-1);
        if (targetLink && !targetLink.solved) {
          const list = this.chainTargets.get(targetLink.chainIndex) ?? [];
          for (let i = 0; i < bytes[1]; i++) {
            const p = slot(2 + i * 4);
            if (!list.some(t => sameSlot(t, p))) list.push(p);
          }
          this.chainTargets.set(targetLink.chainIndex, list);
        }
      }
      if (message.opcode === 54 && bytes.length >= 9 && bytes[5] === 1 && bytes[6] === LOC.SZ) this.setSpells.add(bytes[7]);
      if (message.opcode === 53 && bytes.length >= 10 && artworkCode(new DataView(bytes.buffer).getUint32(1, true) & 0x7fffffff) === C.imperm &&
        bytes[5] === 1 && bytes[6] === LOC.SZ && bytes[8] & POS.FACE_DOWN) this.setSpells.add(bytes[7]);
      if (message.opcode === 2 && bytes.length === 7 && bytes[1] === 11 && resolving?.code === C.imperm &&
        resolving.controller === 1 && resolving.location === LOC.SZ && resolving.sequence < 5 &&
        new DataView(bytes.buffer).getUint32(3, true) === 1 << (8 + resolving.sequence)) resolving.impermColumn = 4 - resolving.sequence;
      if ([50, 93, 95].includes(message.opcode)) this.observeEquip(message);
      for (const event of parseNativeMessages([message])) this.observeEvent(state, event, message.opcode);
    }
    this.setSpells = new Set(state.cards.filter(c => c.controller === 1 && c.location === LOC.SZ && !face(c)).map(c => c.sequence));
  }

  private observeEquip(message: NativeMessage): void {
    const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
    const place = (offset: number) => ({ controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] });
    if (message.opcode === 93 && bytes.length === 9) {
      this.equipTargets.set(slotKey(place(1)), place(5));
    } else if (message.opcode === 95 && bytes.length === 5) {
      this.equipTargets.delete(slotKey(place(1)));
    } else if (message.opcode === 50 && bytes.length >= 17) {
      const from = place(5), to = place(9);
      if (sameSlot(from, to)) return;
      if (from.location === LOC.SZ) this.equipTargets.delete(slotKey(from));
      if (from.location === LOC.MZ) {
        for (const [key, target] of this.equipTargets)
          if (sameSlot(target, from)) this.equipTargets.delete(key);
      }
    }
  }

  private observeEvent(state: State, ev: ParsedNativeEvent, opcode: number): void {
    if (ev.kind === 'new_turn') {
      this.resetTurn(state.turn);
      this.clearExtraTurnState();
    } else if (ev.kind === 'chaining') {
      this.selectionHint = 0;
      const entry: ChainEntry = {
        code: ev.code,
        controller: ev.controller,
        location: ev.location,
        sequence: ev.sequence,
        desc: ev.desc,
        chainIndex: ev.chainIndex,
      };
      if (entry.code === C.imperm && entry.controller === 1 && entry.location === LOC.SZ &&
        entry.sequence < 5 && this.setSpells.delete(entry.sequence)) entry.impermColumn = 4 - entry.sequence;
      this.chain.push(entry);
      this.lastChainSource = ev.code;
      if (ev.controller === 0) {
        if (this.pendingActivation?.code === ev.code) this.pendingActivation = undefined;
        this.ownUsedChainThisChain.add(ev.code);
        this.usedCardTurns.add(`${ev.code}:${ev.desc}`);
        this.usedCodeTurns.add(ev.code);
        if (ev.code === C.futureFusionOver && ev.desc === C.futureFusionOver * 16 + 0) {
          this.futureFusionOverFoolishTurn = this.turn;
        }
        if (ev.code === C.wurm) {
          this.wurmUsedDuel = true;
        }
      } else if (state.turnPlayer === 0 && (state.phase === MAIN1 || state.phase === MAIN2)) {
        this.oppMonsterActivatedMain = true;
      }
    } else if (ev.kind === 'chain_solving') {
      this.solving = ev.chainIndex;
      const hit = this.chain.find(c => c.chainIndex === ev.chainIndex);
      if (hit) this.lastChainSource = hit.code;
    } else if (ev.kind === 'chain_solved') {
      const hit = this.chain.find(c => c.chainIndex === (ev.chainIndex || this.solving));
      if (hit) {
        hit.solved = true;
        if (!hit.negated) {
          if (isDrawTax(hit.code)) {
            if (hit.controller === 1) this.enemyTaxes.set(hit.code, (this.enemyTaxes.get(hit.code) ?? 0) + 1);
            else this.ownTax = true;
          }
          if (hit.code === C.droll) this.drollActive = true;
          if (hit.impermColumn !== undefined) this.impermColumns.add(hit.impermColumn);
          if (hit.controller === 0 && hit.code === C.darkRuler) this.noDamage = true;
          if (hit.controller === 0 && hit.code === C.spLittleKnight && hit.desc === C.spLittleKnight * 16) this.noDirect = true;
          if (hit.summonedAt && hit.code === C.cyberloadFusion) this.cyberloadAttacker = hit.summonedAt;
          if (hit.controller === 0 && hit.code === C.futureFusionNova) {
            this.futureFusionNovaLock = true;
            this.futureFusionNovaAttacker = hit.summonedAt;
          }
          if (hit.controller === 0 && hit.code === C.sieger && hit.location === LOC.MZ) {
            this.siegerZeroDamage.add(slotKey(hit));
          }
        }
        const index = effectIndex(hit.code, hit.desc);
        if (hit.controller === 0 && !hit.negated) {
          if (hit.code === C.chimera && hit.location === LOC.MZ && index === 0) this.chimeraGyFusionReady = true;
          if (hit.code === C.futureFusionNova || hit.code === C.jormungardr && hit.location === LOC.HAND && index === 0 ||
              hit.code === C.nachster && hit.location === LOC.MZ && (index === 1 || hit.desc === 0))
            this.machineLock = true;
        }
      }
      this.solving = 0;
    } else if (ev.kind === 'chain_negated') {
      const hit = this.chain.find(c => c.chainIndex === ev.chainIndex);
      if (hit) {
        hit.negated = true;
        hit.activationNegated ||= opcode === 75;
      }
    } else if (ev.kind === 'chain_end') {
      this.machineExtraLock ||= this.hasSummonOath(C.cyberneticHorizon);
      this.machineLock ||= this.hasSummonOath(C.drei);
      this.chain = [];
      this.chainTargets.clear();
      this.pendingCalledTarget = undefined;
      this.solving = 0;
      this.pendingActivation = undefined;
      this.ownUsedChainThisChain.clear();
      this.fusionTarget = 0;
      this.horizonCost = undefined;
    } else if (ev.kind === 'sp_summoning') {
      if (ev.controller === 1) this.oppSpecialSummons++;
    } else if (ev.kind === 'move') {
      const resolving = this.chain.find(c => c.chainIndex === this.solving);
      if (resolving?.controller === 0 &&
          (resolving.code === C.powerBond || resolving.code === C.polymerization || resolving.code === C.superPoly) &&
          ev.prevController === 0 && ev.prevLocation === LOC.GY && ev.newLocation === LOC.BANISHED &&
          (ev.reason & 0x40008) === 0x40008) this.chimeraGyFusionReady = false;
      if (ev.newController === 0 && ev.newLocation === LOC.MZ && (ev.reason & 0x40000) !== 0) {
        this.ownNormalSummons++;
      }
    }
  }

  hasSummonOath(code: number): boolean {
    return this.chain.some(c => c.controller === 0 && c.code === code && !c.activationNegated &&
      (code !== C.drei || c.location === LOC.MZ && effectIndex(c.code, c.desc) === 0));
  }

  private resetTurn(turn: number): void {
    this.turn = turn;
    this.chain = [];
    this.solving = this.lastChainSource = 0;
    this.pendingActivation = undefined;
    this.lastIntentCode = 0;
    this.lastIntentCard = null;
    this.lastAttacker = null;
    this.oppSpecialSummons = 0;
    this.ownNormalSummons = 0;
    this.machineLock = false;
    this.machineExtraLock = false;
    this.chimeraGyFusionReady = false;
    this.drollActive = this.ownTax = this.noDamage = this.noDirect = false;
    this.enemyTaxes.clear();
    this.impermColumns.clear();
    this.attacks.clear();
    this.rampageMill.clear();
    this.cyberloadAttacker = this.horizonCost = undefined;
    this.fusionTarget = this.selectionHint = 0;
    this.oppMonsterActivatedMain = false;
    this.usedCardTurns.clear();
    this.usedCodeTurns.clear();
    this.ownUsedChainThisChain.clear();
  }
}

class Policy {
  private readonly s: State;
  private readonly p: CdPrompt;
  private readonly obs: Observation;
  private readonly deck: CyberdarkDeck;

  private readonly myHand: CdCard[];
  private readonly myMz: CdCard[];
  private readonly mySz: CdCard[];
  private readonly myGy: CdCard[];
  private readonly myBanished: CdCard[];
  private readonly myExtra: CdCard[];
  private readonly oppMz: CdCard[];
  private readonly oppSz: CdCard[];
  private readonly oppGy: CdCard[];
  private readonly choices: CdChoice[];
  private readonly pool: CdCard[];

  constructor(state: State, prompt: CdPrompt, obs: Observation, deck: CyberdarkDeck) {
    this.s = state;
    this.p = prompt;
    this.obs = obs;
    this.deck = deck;
    this.myHand = state.cards.filter(c => c.controller === 0 && c.location === LOC.HAND);
    this.myMz = state.cards.filter(c => c.controller === 0 && c.location === LOC.MZ);
    this.mySz = state.cards.filter(c => c.controller === 0 && c.location === LOC.SZ);
    this.myGy = state.cards.filter(c => c.controller === 0 && c.location === LOC.GY);
    this.myBanished = state.cards.filter(c => c.controller === 0 && c.location === LOC.BANISHED);
    this.myExtra = state.cards.filter(c => c.controller === 0 && c.location === LOC.EXTRA);
    this.oppMz = state.cards.filter(c => c.controller === 1 && c.location === LOC.MZ);
    this.oppSz = state.cards.filter(c => c.controller === 1 && c.location === LOC.SZ);
    this.oppGy = state.cards.filter(c => c.controller === 1 && c.location === LOC.GY);
    this.choices = prompt.choices ?? [];
    this.pool = prompt.cards ?? [];
  }

  private detail(c: CdCard): CdCard {
    const visible = this.s.cards.find(x => sameSlot(x, c) && (!c.code || x.code === c.code));
    return visible ? { ...visible, ...c } : c;
  }

  private isOwnTurn(): boolean {
    return this.s.turnPlayer === 0;
  }

  private isBattlePhase(): boolean {
    return this.s.phase >= BATTLE_START && this.s.phase <= BATTLE;
  }

  private isTurnOne(): boolean {
    return this.s.turn === 1;
  }

  private emit(answer: Record<string, unknown>, reason: string, code?: number): Decision {
    return code ? { answer, code, reason } : { answer, reason };
  }

  private fail(reason: string): never {
    throw new Error(`CyberdarkPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.s.turn}, phase=${this.s.phase})`);
  }

  private hasExtraCard(code: number): boolean {
    return this.myExtra.length > 0 ? this.myExtra.some(c => c.code === code) : this.deck.extra.includes(code);
  }

  private hasDeckCard(code: number): boolean {
    const lib = this.s.cards.filter(c => c.controller === 0 && c.location === LOC.DECK);
    return lib.length > 0 ? lib.some(c => c.code === code) : this.deck.main.includes(code);
  }

  private isBossCard(c: GuardrailCard): boolean {
    return BOSS_MONSTERS.has(c.code);
  }

  private myMzBossCount(): number {
    return this.myMz.filter(c => face(c) && this.isBossCard(c)).length;
  }

  private oppFaceMonsters(): CdCard[] {
    return this.oppMz.filter(face);
  }

  private oppThreatCards(): CdCard[] {
    return [...this.oppMz, ...this.oppSz];
  }

  private hasClockworkOrDnaMachineOnField(): boolean {
    return [...this.mySz, ...this.oppSz].some(c => face(c) && (c.code === C.clockworkNight || c.code === C.dnaSurgery));
  }

  private oppHasMachineOnField(): boolean {
    if (this.oppFaceMonsters().some(c => (raceOf(c) & RACE_MACHINE) !== 0)) return true;
    return this.oppFaceMonsters().length > 0 && this.hasClockworkOrDnaMachineOnField();
  }

  private hasCyberEndEquippedFusion(): boolean {
    const hasFusion = this.myMz.some(c => face(c) && (c.code === C.cyberdarknessDragon || c.code === C.cyberdarkDragon));
    const hasEndEquip = this.mySz.some(c => face(c) && c.code === C.cyberEndDragon);
    return hasFusion && hasEndEquip;
  }

  private hasDisposableContinuousSpell(): boolean {
    return this.mySz.some(c => face(c) && CONTINUOUS_SPELLS.has(c.code) && c.code !== C.futureFusionNova && c.code !== C.clockworkNight);
  }

  private cyberdarkCountForFusion(includeGy: boolean): number {
    // OCG rule: Cyberdark Wurm's name becomes "Cyber Dragon" on field/GY, so it is only a "Cyberdark" material in HAND!
    const handCount = this.myHand.filter(c => CYBERDARK_EFFECT_MONSTERS.has(c.code)).length;
    const fieldGyPool = includeGy
      ? [...this.myMz.filter(c => !this.isBossCard(c)), ...this.myGy]
      : [...this.myMz.filter(c => !this.isBossCard(c))];
    const fieldGyCount = fieldGyPool.filter(c => CYBERDARK_EFFECT_MONSTERS.has(c.code) && c.code !== C.wurm).length;
    return handCount + fieldGyCount;
  }

  private cyberdarkCountFieldGy(): number {
    const pool = [...this.myMz.filter(c => !this.isBossCard(c)), ...this.myGy];
    return pool.filter(c => CYBERDARK_EFFECT_MONSTERS.has(c.code) && c.code !== C.wurm).length;
  }

  private cyberDragonCountFieldGy(): number {
    const pool = [...this.myMz.filter(c => !this.isBossCard(c)), ...this.myGy];
    return pool.filter(c => isCyberDragonOnFieldOrGy(c)).length;
  }

  private chainTop(): ChainEntry | undefined {
    const active = this.obs.chain.filter(c => !c.negated && !c.solved);
    return active[active.length - 1] ?? this.obs.chain[this.obs.chain.length - 1];
  }

  private oppChainTop(): ChainEntry | undefined {
    const top = this.chainTop();
    return top && top.controller === 1 ? top : undefined;
  }

  private activeSourceCode(): number {
    const direct = resolvePromptCardCode(this.p);
    if (direct) return direct;
    const resolving = this.obs.chain.find(c => c.chainIndex === this.obs.solving);
    if (resolving) return resolving.code;
    if (this.obs.pendingActivation) return this.obs.pendingActivation.code;
    const top = this.chainTop();
    if (top) return top.code;
    if (this.obs.lastIntentCode) return this.obs.lastIntentCode;
    return this.obs.lastChainSource;
  }

  private toUtility(c: CdCard) {
    return {
      code: c.code,
      controller: c.controller,
      location: c.location,
      sequence: c.sequence,
      position: c.position,
      type: typeOf(c),
      attack: atk(c),
      defense: defVal(c),
      attribute: attrOf(c),
      status: c.disabled ? 1 : c.status,
      equipped: c.equipped,
      equipTarget: c.equippedTo ?? c.equipTarget ?? this.obs.equipTargets.get(slotKey(c)),
    };
  }

  private toPublicEffect(e: ChainEntry): PublicEffect {
    return {
      card: e.code,
      effect: effectIndex(e.code, e.desc),
      description: e.desc,
      location: e.location,
      owner: e.controller,
      sequence: e.sequence,
      targets: this.obs.chainTargets.get(e.chainIndex),
      disabled: e.negated,
      resolved: e.solved,
      key: `${e.controller}:${e.location}:${e.sequence}:${e.code}:${e.desc}`,
    };
  }

  private calledRevivalTarget(entries: readonly ChainEntry[] = this.obs.chain): (PublicTarget & { code: number }) | undefined {
    let topIdx = -1;
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].controller === 1 && !entries[i].negated && !entries[i].solved) {
        topIdx = i;
        break;
      }
    }
    if (topIdx < 0) return undefined;
    const chains = entries.slice(0, topIdx + 1).map(e => this.toPublicEffect(e));
    const cards = this.s.cards.map(c => this.toUtility(c));
    return calledRevivalTargetInstance(
      { code: C.calledBy, controller: 0, location: LOC.HAND },
      { cards, chains },
    );
  }

  private canDeclareAttack(c: CdCard, projected?: CdCard) {
    if (projected === c) return true;
    if (this.obs.cyberloadAttacker && !sameSlot(c, this.obs.cyberloadAttacker)) return false;
    if (this.obs.futureFusionNovaLock && (!this.obs.futureFusionNovaAttacker || !sameSlot(c, this.obs.futureFusionNovaAttacker)))
      return false;
    return true;
  }

  private live(c: CdCard) {
    return !c.disabled && !((c.status ?? 0) & 1);
  }

  private battleValue(attacker: CdCard, target: CdCard) {
    return publicBattleAttackValue(this.toUtility(attacker), this.toUtility(target), { cards: this.s.cards.map(c => this.toUtility(c)) });
  }

  private attackCount(c: CdCard, power: number, projected = false) {
    if (!this.live(c)) return 1;
    switch (c.code) {
      case C.cyberTwinDragon: return 2;
      case C.cyberEndTerminus: return power > baseAtkOf(c) ? 3 : 1;
      case C.rampageDragon: return 1 + (projected ?
        this.rampageFuel() : this.obs.rampageMill.get(slotKey(c)) ?? 0);
      case C.cyberdarkEndDragon: return Math.max(1, this.mySz.filter(x =>
        face(x) && sameSlot(x.equipTarget ?? this.obs.equipTargets.get(slotKey(x)) ?? x, c)).length);
      default: return 1;
    }
  }

  private rampageFuel() {
    const lightMachine = (c: CdCard) => attrOf(c) === ATTR_LIGHT && Boolean(raceOf(c) & RACE_MACHINE);
    const visible = this.s.cards.filter(c => c.controller === 0 && c.location === LOC.DECK);
    if (visible.length) return Math.min(2, visible.filter(lightMachine).length);
    const reserve = this.deck.main.filter(code => lightMachine({ code, controller: 0, location: LOC.DECK, sequence: 0 }));
    for (const c of this.s.cards) {
      if (c.controller !== 0 || c.location === LOC.EXTRA) continue;
      const left = reserve.indexOf(c.code);
      if (left >= 0) reserve.splice(left, 1);
    }
    return Math.min(2, reserve.length);
  }

  private battleDamage(team: CdCard[], foes = this.oppMz, multiplier = 1, projected?: CdCard) {
    if (this.isTurnOne() || this.obs.noDamage || this.s.phase >= MAIN2) return 0;
    const attacks = team.filter(c => ((c.position ?? POS.ATTACK) & POS.ATTACK) !== 0 &&
      this.canDeclareAttack(c, projected)).map(c => {
      const power = atk(c) * ((raceOf(c) & RACE_MACHINE) || this.hasClockworkOrDnaMachineOnField() ? multiplier : 1);
      const left = this.attackCount(c, power, projected === c) - (projected === c ? 0 : this.obs.attacks.get(slotKey(c)) ?? 0);
      const zeroDamage = projected !== c && c.code === C.sieger && this.obs.siegerZeroDamage.has(slotKey(c));
      return { c: { ...c, attack: power }, power, left, zeroDamage };
    }).filter(a => a.left > 0 && a.power > 0);
    const memo = new Map<string, number>();
    const damage = (left: number[], blockers: number): number => {
      const key = left.join(',') + ':' + blockers;
      const known = memo.get(key);
      if (known !== undefined) return known;
      let best = 0;
      for (const [i, a] of attacks.entries()) {
        if (!left[i]) continue;
        const next = [...left];
        next[i]--;
        if (!this.obs.noDirect && (!blockers || a.c.direct && this.live(a.c))) {
          const half = blockers && a.c.code === C.edge;
          const hit = a.zeroDamage ? 0 : (half ? Math.floor(a.power / 2) : a.power);
          best = Math.max(best, hit + damage(next, blockers));
        }
        for (const [j, f] of foes.entries()) {
          if (!(blockers & 1 << j) || !face(f) || this.battleValue(a.c, f) <= 0) continue;
          const defense = Boolean((f.position ?? POS.ATTACK) & 12);
          const margin = a.power - (defense ? defVal(f) : atk(f));
          if (margin <= 0) continue;
          const piercing = this.live(a.c) && (a.c.code === C.cyberEndDragon || a.c.code === C.cyberEndTerminus);
          const hit = a.zeroDamage ? 0 : (!defense || piercing ? margin : 0);
          best = Math.max(best, hit + damage(next, blockers ^ (1 << j)));
        }
      }
      memo.set(key, best);
      return best;
    };
    return damage(attacks.map(x => x.left), (1 << foes.length) - 1);
  }

  private canLethalNow() {
    return this.battleDamage(this.myMz) >= this.s.lp[1];
  }

  private safeAttack(attacker: CdCard, direct = attacker.direct) {
    if (atk(attacker) <= 0 || !this.canDeclareAttack(attacker)) return false;
    const zeroDamage = attacker.code === C.sieger && this.obs.siegerZeroDamage.has(slotKey(attacker));
    return !this.obs.noDamage && !zeroDamage && !this.obs.noDirect && (!this.oppMz.length || direct && this.live(attacker)) ||
      this.oppMz.some(c => this.battleValue(attacker, c) > 0);
  }

  private shouldEnterBattle(): boolean {
    return !this.isTurnOne() && this.myMz.some(c => ((c.position ?? POS.ATTACK) & POS.ATTACK) && this.safeAttack(c));
  }

  private fusionPlans(pool: CdCard[], onlyOpponentRemoval = false) {
    const plans: { code: number; materials: CdCard[]; value: number }[] = [];
    const machine = (c: CdCard) => Boolean(raceOf(c) & RACE_MACHINE) ||
      c.location === LOC.MZ && face(c) && this.hasClockworkOrDnaMachineOnField();
    const named = (c: CdCard, code: number) => c.code === code || code === C.cyberDragon && isCyberDragonOnFieldOrGy(c);
    const cyber = (c: CdCard) => CYBER_DRAGON_MONSTERS.has(c.code) || isCyberDragonOnFieldOrGy(c) ||
      this.hasFusionSet(c, 0x1093);
    const dark = (c: CdCard) => (CYBERDARK_EFFECT_MONSTERS.has(c.code) || this.hasFusionSet(c, 0x4093)) &&
      (c.code !== C.wurm || c.location === LOC.HAND);
    const add = (code: number, filters: ((c: CdCard) => boolean)[]) => {
      if (!this.hasExtraCard(code)) return;
      const candidates = filters.map(filter => pool.filter(filter));
      if (candidates.some(list => !list.length)) return;
      let best: typeof plans[number] | undefined;
      const visit = (materials: CdCard[]) => {
        if (materials.length < candidates.length) {
          const i = materials.length;
          const previous = i && filters[i - 1] === filters[i] ? pool.indexOf(materials[i - 1]) : -1;
          for (const c of candidates[i]) if (!materials.includes(c) && pool.indexOf(c) > previous) visit([...materials, c]);
          return;
        }
        const foes = materials.filter(c => c.controller === 1);
        const own = materials.filter(c => c.controller === 0 && c.location === LOC.MZ);
        const remaining = [...this.myMz, ...this.mySz].filter(c => !own.some(x => sameSlot(x, c)) && c.code !== C.superPoly);
        if (onlyOpponentRemoval && (!foes.length || code === C.overdragon &&
          (this.isTurnOne() || remaining.some(c => this.isBossCard(c)) || remaining.length >= foes.length))) return;
        const value = foes.reduce((sum, c) => sum + 30 + Math.max(0, publicFieldRemovalValue(c, undefined,
          { mode: 'send', targeted: false, cards: this.s.cards })), 0) -
          own.reduce((sum, c) => sum + (this.isBossCard(c) ? 170 : 25), 0) -
          (code === C.overdragon ? remaining.length * 35 : 0);
        if (!best || value > best.value) best = { code, materials, value };
      };
      visit([]);
      if (best) plans.push(best);
    };
    const repeat = (count: number, filter: (c: CdCard) => boolean) => Array.from({ length: count }, () => filter);
    const cydra = (c: CdCard) => named(c, C.cyberDragon);
    add(C.cyberTwinDragon, repeat(2, cydra));
    add(C.cyberEndDragon, repeat(3, cydra));
    add(C.rampageDragon, repeat(2, cyber));
    add(C.cyberEndTerminus, repeat(3, c => machine(c) && atk(c) >= 2100));
    add(C.cyberEternityDragon, [cyber, machine, machine]);
    add(C.heosvarog, repeat(2, c => machine(c) && attrOf(c) === ATTR_LIGHT));
    add(C.cyberdarknessDragon, repeat(5, dark));
    add(C.cyberdarkDragon, [C.horn, C.edge, C.keel].map(code => c => named(c, code)));
    add(C.cyberdarkEndDragon, [c => named(c, C.cyberdarkDragon), c => named(c, C.cyberEndDragon)]);
    add(C.fiveHeadedDragon, repeat(5, c => Boolean(raceOf(c) & RACE_DRAGON)));
    for (let count = 2; count <= Math.min(5, pool.filter(machine).length); count++) add(C.overdragon, [cydra, ...repeat(count - 1, machine)]);
    return plans.sort((a, b) => b.value - a.value);
  }

  private hasFusionSet(c: CdCard, id: number) {
    if (c.setcode === undefined) return false;
    let sets: bigint;
    if (typeof c.setcode === 'number' && Number.isSafeInteger(c.setcode) && c.setcode >= 0) sets = BigInt(c.setcode);
    else if (typeof c.setcode === 'string' && /^(?:0x[0-9a-f]+|[0-9]+)$/i.test(c.setcode)) sets = BigInt(c.setcode);
    else return this.fail('invalid native setcode');
    for (; sets; sets >>= 16n) if ((Number(sets & 0xffffn) & id) === id) return true;
    return false;
  }

  private superPolyPlans() {
    return this.fusionPlans([...this.myMz.filter(c => !this.isBossCard(c)), ...this.oppFaceMonsters()], true)
      .filter(p => p.value >= 45);
  }

  private ownFusionPlans(src: number) {
    const field = this.myMz.filter(c => !this.isBossCard(c));
    const pool = src === C.cyberloadFusion ? [...field.filter(face), ...this.myBanished.filter(face)] :
      src === C.overloadFusion ? [...field, ...this.myGy] :
      [...this.myHand, ...field, ...(this.obs.chimeraGyFusionReady && src === C.powerBond ? this.myGy : [])];
    return this.fusionPlans(pool.filter(isMonster)).filter(p => {
      if (src === C.cyberloadFusion && ![C.cyberTwinDragon, C.cyberEndDragon, C.rampageDragon, C.cyberEternityDragon, C.overdragon].some(id => id === p.code)) return false;
      if (src === C.overloadFusion && CARD_META[p.code]?.[2] !== ATTR_DARK) return false;
      return p.code !== C.fiveHeadedDragon && (p.code !== C.overdragon || !this.isTurnOne() &&
        !this.myMzBossCount() && !this.mySz.some(c => c.code !== src && face(c)));
    });
  }

  private fusionDamage(plan: { code: number; materials: CdCard[] }, source: number) {
    const original = plan.code === C.overdragon ? plan.materials.length * 800 : CARD_META[plan.code]?.[4] ?? 0;
    const attack = original * (source === C.powerBond ? 2 : 1);
    const made: CdCard = { code: plan.code, controller: 0, location: LOC.MZ, sequence: 7, position: POS.ATTACK, attack };
    const rest = source === C.cyberloadFusion || source === C.futureFusionNova || plan.code === C.overdragon ? [] :
      this.myMz.filter(c => !plan.materials.some(x => sameSlot(x, c)));
    return { original, damage: this.battleDamage([...rest, made], this.oppMz, 1, made) };
  }

  private fusionScore(source: number) {
    const plans = this.ownFusionPlans(source);
    let score = -100;
    for (const plan of plans) {
      const { original, damage } = this.fusionDamage(plan, source);
      if (damage >= this.s.lp[1]) { score = Math.max(score, 205); continue; }
      if (source === C.powerBond && original >= this.s.lp[0] &&
        !this.myMz.some(c => c.code === C.cyberKirin && this.live(c) && !plan.materials.some(m => sameSlot(m, c)))) continue;
      if (source === C.cyberloadFusion && this.isOwnTurn() && this.s.phase < MAIN2) {
        const remainingDamage = this.battleDamage(this.myMz);
        if (damage <= remainingDamage || !this.oppMz.length && remainingDamage > 0) continue;
      }
      const upgrade = plan.code === C.cyberdarknessDragon || plan.code === C.cyberdarkEndDragon ||
        plan.code === C.cyberdarkDragon && this.hasExtraCard(C.cyberdarkEndDragon) && this.myGy.some(c => c.code === C.cyberEndDragon);
      if (this.isTurnOne() && !(upgrade || plan.code === C.heosvarog || plan.code === C.cyberEternityDragon)) continue;
      score = Math.max(score, upgrade ? 176 : plan.code === C.heosvarog ? 158 : 145);
    }
    return score;
  }

  private taxScore(score: number, ...origins: number[]) {
    if (score <= 0 || score >= 195 || this.obs.drollActive || !origins.length) return score;
    const taxes = this.obs.enemyTaxes;
    const draws = (taxes.get(GENERIC_CODES.maxx) ?? 0) +
      (taxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0) * Number(origins.some(z => z === LOC.DECK || z === LOC.EXTRA)) +
      (taxes.get(DRAW_HAND_TRAPS.purulia) ?? 0) * Number(origins.includes(LOC.HAND)) +
      (taxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0) * Number(origins.some(z => z === LOC.GY || z === LOC.BANISHED));
    return !draws ? score : this.myMz.some(c => this.isBossCard(c) && this.live(c)) ? -120 : score - draws * 65;
  }

  private activationOrigins(c: CdCard, desc: number) {
    if (FUSION_SOURCES.has(c.code) && !(c.code === C.futureFusionOver && desc !== c.code * 16 + 1) &&
      c.code !== C.futureFusion) return [LOC.EXTRA];
    switch (c.code) {
      case C.wurm: case C.regulus: return [c.location];
      case C.nachster: return [c.location === LOC.HAND ? LOC.HAND : LOC.GY];
      case C.nova: return c.location === LOC.GY ? [LOC.EXTRA] : desc === c.code * 16 + 1 ? [] : [LOC.GY];
      case C.jormungardr: return c.location === LOC.HAND ? [LOC.HAND, LOC.DECK] : [];
      case C.core: return c.location === LOC.GY ? [LOC.DECK] : [];
      case C.vier: return c.location === LOC.HAND ? [LOC.HAND] : [];
      case C.revsystem: return [LOC.HAND, LOC.GY];
      case C.eternalCyber: return c.location !== LOC.GY ? [LOC.GY] : [];
      case C.clockworkKnight: return desc === c.code * 16 + 1 ? [LOC.GY] : [];
      default: return [];
    }
  }

  private novaRevival(c: CdCard) {
    return !this.obs.usedCardTurns.has(`${C.nova}:${C.nova * 16}`) &&
      !this.obs.usedCardTurns.has(`${C.nova}:0`) && this.myMz.length < 5 &&
      (c.overlays?.length ?? 1) >= 1 && this.myGy.some(isCyberDragonOnFieldOrGy);
  }

  private novaBeforeInfinity(c: CdCard) {
    return this.novaRevival(c) && this.hasExtraCard(C.infinity) && (c.overlays?.length ?? 2) > 0 &&
      this.obs.enemyTaxes.size === 0 && (!this.oppFaceMonsters().some(x => this.live(x) &&
        publicNegationTargetValue(x, { cards: this.s.cards }) >= 85) ||
        this.myGy.some(x => isCyberDragonOnFieldOrGy(x) && this.oppHasMachineOnField() && this.hasExtraCard(C.fortressDragon)));
  }

  private dropletTargets() {
    return this.oppFaceMonsters().filter(x => this.live(x) && (typeOf(x) & 0x20) &&
      (publicNegationTargetValue(x, { cards: this.s.cards }) >= 45 || atk(x) >= 2500));
  }

  private dropletCost(c: CdCard, selected: readonly CdCard[]) {
    if (c.controller !== 0 || c.code === C.droplet || c.location === LOC.MZ && this.isBossCard(c) ||
      c.code === C.powerBond && this.myHand.filter(x => x.code === c.code).length === 1 ||
      c.code === C.clockworkNight && this.hasDeckCard(C.regulus) && !this.obs.drollActive) return -250;
    const kind = typeOf(c) & 7;
    const fresh = !selected.some(x => (typeOf(x) & 7) === kind);
    const graveBenefit = [C.herz, C.wurm, C.chimera, C.eternalCyber].some(id => id === c.code);
    return 35 + Number(fresh) * 30 + Number(graveBenefit) * 46 -
      Number(GENERIC_HANDTRAPS.has(c.code)) * 35 - Number(c.location === LOC.MZ) * 35;
  }

  private dropletScore() {
    const reactive = this.oppChainTop();
    const targets = this.dropletTargets();
    const cost = [...this.myHand, ...this.myMz, ...this.mySz].some(c => this.dropletCost(c, []) > 0);
    return cost && (targets.length > 0 || reactive?.location === LOC.MZ &&
      this.oppFaceMonsters().some(c => this.live(c) && c.code === reactive.code && c.sequence === reactive.sequence)) ? 188 : -100;
  }

  private limiterScore() {
    const baseline = this.battleDamage(this.myMz);
    const boosted = this.battleDamage(this.myMz, this.oppMz, 2);
    if (boosted >= this.s.lp[1] && baseline < this.s.lp[1]) return 205;
    if (this.obs.noDamage || !this.oppMz.length) return -70;
    const affected = this.myMz.filter(c => this.live(c) && (raceOf(c) & RACE_MACHINE || this.hasClockworkOrDnaMachineOnField()));
    const loss = affected.reduce((sum, c) => sum + (this.isBossCard(c) ? 135 : 35), 0);
    const removal = this.oppFaceMonsters().filter(f => !this.myMz.some(c => this.battleValue(c, f) > 0) &&
      affected.some(c => ((c.position ?? POS.ATTACK) & POS.ATTACK) && this.battleValue({ ...c, attack: atk(c) * 2 }, f) > 0))
      .reduce((sum, c) => sum + Math.max(0, publicFieldRemovalValue(c, undefined, { mode: 'destroy', targeted: false })), 0);
    return removal > loss + 45 ? 145 : -70;
  }

  // ==================== COMMANDS: BATTLE (10) / IDLE (11) / CHAIN (16) ====================

  private command(): Decision {
    this.obs.pendingActivation = undefined;
    if (this.p.opcode === 11) return this.idle();
    if (this.p.opcode === 10) return this.battle();
    return this.chain();
  }

  private recordIntent(choice: CdChoice): CdCard | null {
    const card = choice.card ? this.detail(choice.card) : null;
    this.obs.lastIntentCard = card;
    this.obs.lastIntentCode = card?.code ?? 0;
    if (card && choiceKind(choice) === 'activate') {
      this.obs.pendingActivation = { code: card.code, response: this.oppChainTop() };
    }
    return card;
  }

  private idle(): Decision {
    const battleChoice = this.choices.find(o => choiceKind(o) === 'battle');
    const endChoice = this.choices.find(o => choiceKind(o) === 'end');

    if (battleChoice && this.canLethalNow()) {
      return this.emit({ value: battleChoice.value }, 'Lethal on board -> enter Battle Phase');
    }

    const actionChoices = this.choices.filter(o => {
      const k = choiceKind(o);
      return k !== 'battle' && k !== 'end' && k !== 'main2' && k !== 'pass';
    });

    const scored = rank(actionChoices, o => this.scoreIdleChoice(o));
    if (scored.length > 0 && scored[0].score > 0) {
      const best = scored[0].item;
      const c = this.recordIntent(best);
      return this.emit(
        { value: best.value },
        `Idle ${choiceKind(best)} ${c?.code ?? 0} (score=${scored[0].score.toFixed(1)})`,
        c?.code,
      );
    }

    if (battleChoice && this.shouldEnterBattle()) {
      return this.emit({ value: battleChoice.value }, 'Enter Battle Phase with profitable attacks');
    }
    if (endChoice) {
      return this.emit({ value: endChoice.value }, 'End Main Phase');
    }
    if (battleChoice) {
      return this.emit({ value: battleChoice.value }, 'Fallback enter Battle Phase');
    }
    if (this.choices.length > 0) {
      return this.emit({ value: this.choices[0].value }, `Fallback idle ${this.choices[0].label}`, this.choices[0].card?.code);
    }
    return this.fail('no valid idle choice');
  }

  private scoreIdleChoice(o: CdChoice): number {
    const kind = choiceKind(o);
    const c = o.card ? this.detail(o.card) : null;
    if (!c) return -100;
    switch (kind) {
      case 'activate': {
        const desc = o.descriptionId ?? o.card?.description ?? 0;
        return this.taxScore(this.scoreIdleActivate(c, desc), ...this.activationOrigins(c, desc));
      }
      case 'summon': return this.scoreIdleNormalSummon(c);
      case 'spsummon': return this.taxScore(this.scoreIdleSpecialSummon(c), c.location);
      case 'mset': return this.scoreIdleMonsterSet(c);
      case 'sset': return this.scoreIdleSpellTrapSet(c);
      case 'reposition': return this.scoreIdleReposition(c);
      default: return -100;
    }
  }

  private scoreIdleActivate(c: CdCard, desc: number): number {
    const code = c.code;
    const loc = c.location;

    if (loc === LOC.SZ && this.obs.impermColumns.has(c.sequence)) return -150;
    if (code === C.darkRuler) {
      const threats = this.dropletTargets();
      return this.isOwnTurn() && this.s.phase === MAIN1 && !this.canLethalNow() &&
        (threats.length >= 2 || threats.some(x => publicNegationTargetValue(x, { cards: this.s.cards }) >= 90)) ? 198 : -110;
    }
    if (code === C.droplet) return this.dropletScore();

    // 1. Top Board-Breaker: Clockwork Night before Contact Fusion
    if (code === C.clockworkNight) {
      if (loc === LOC.HAND) {
        const alreadyUp = this.mySz.some(x => face(x) && x.code === C.clockworkNight);
        if (alreadyUp) return -60;
        const canContactWipe = this.oppFaceMonsters().length > 0
          && this.hasExtraCard(C.fortressDragon)
          && (this.myMz.some(isCyberDragonOnFieldOrGy) || this.myHand.some(x => CYBER_DRAGON_MONSTERS.has(x.code)));
        if (canContactWipe) return 186;
        // Turn 1 against an empty board without Therion Regulus engine: hold Clockwork Night for Turn 2+ Fortress Dragon wipe
        if (this.isTurnOne() && this.oppFaceMonsters().length === 0 && !this.hasDeckCard(C.regulus)) return -30;
        return 158;
      }
      if (loc === LOC.GY) {
        return !this.obs.drollActive && this.myHand.length >= 1 && this.hasDeckCard(C.regulus) ? 168 : -40;
      }
    }

    // 2. Primary Searchers & Horizon Setup
    if (code === C.cyberneticHorizon && loc === LOC.HAND) {
      const chimera = [...this.myHand, ...this.myMz].some(x => x.code === C.chimera);
      const usableWurm = !this.obs.wurmUsedDuel && [...this.myHand, ...this.myGy].some(x => x.code === C.wurm) &&
        [...this.myGy, ...this.myMz].some(x => x.code !== C.wurm && CYBER_DRAGON_MONSTERS.has(x.code));
      const regulus = this.myGy.some(x => x.code === C.clockworkNight) && this.hasDeckCard(C.regulus) &&
        this.myGy.some(x => (raceOf(x) & RACE_MACHINE) !== 0);
      return this.obs.drollActive ? -60 : usableWurm && chimera || regulus ? 157 : 182;
    }
    if (code === C.cyberEmergency && loc === LOC.HAND) {
      return this.obs.drollActive ? -60 : 178;
    }
    if (code === C.claw && loc === LOC.HAND) {
      return this.obs.drollActive ? -60 : 176;
    }
    if (code === C.cannon && loc === LOC.HAND) {
      return this.obs.drollActive ? -60 : 174;
    }
    if (code === C.terraforming && loc === LOC.HAND) {
      return this.obs.drollActive ? -60 : 170;
    }
    if (code === C.cyberdarkRealm) {
      if (loc === LOC.HAND) {
        const alreadyField = this.mySz.some(x => face(x) && x.code === C.cyberdarkRealm);
        if (alreadyField) return -50;
        return 172;
      }
      if (loc === LOC.SZ) {
        // Realm ② Extra Normal Summon of a Cyberdark monster
        const hasLv4Cyberdark = this.myHand.some(x => CYBERDARK_MAIN_MONSTERS.has(x.code) && lv(x) <= 4);
        return hasLv4Cyberdark && this.myMz.length < 5 ? 169 : -60;
      }
    }

    // 3. Cyberdark Chimera -> Power Bond & Wurm Extender
    if (code === C.chimera && loc === LOC.MZ) {
      const disposableSpells = this.myHand.filter(x => isSpellOrTrap(x) && x.code !== C.powerBond);
      const hasDupPowerBond = this.myHand.filter(x => x.code === C.powerBond).length >= 2;
      if ((disposableSpells.length > 0 || hasDupPowerBond) && !this.obs.drollActive) {
        return 175;
      }
      return -50;
    }
    if (code === C.wurm && (loc === LOC.HAND || loc === LOC.GY)) {
      return this.myMz.length < 5 ? 171 : -40;
    }

    // 4. Boss & Sub-engine Ignitions / Rank-ups
    if (code === C.regulus && loc === LOC.HAND) {
      return this.myMz.length < 5 ? 177 : -40;
    }
    if (code === C.cyberdarkEndDragon && loc === LOC.MZ) {
      return this.mySz.length < 5 && (this.myGy.length + this.oppGy.length > 0) ? 180 : -40;
    }
    if (code === C.infinity && loc === LOC.MZ) {
      const oppAtkTargets = this.oppFaceMonsters().filter(x => ((x.position ?? POS.ATTACK) & POS.ATTACK) !== 0);
      return oppAtkTargets.length > 0 ? 179 : -80;
    }
    if (code === C.nova && loc === LOC.MZ) {
      if (desc === C.nova * 16 + 1) return -60; // Don't banish own Cyber Dragon in MP when ranking up to Infinity
      return this.novaRevival(c) ? this.novaBeforeInfinity(c) ? 189 : 173 : -40;
    }
    if (code === C.vimana && loc === LOC.MZ) {
      const overlays = c.overlays?.length ?? 2;
      return overlays < 2 && this.myGy.some(x => (typeOf(x) & TYPE_XYZ) !== 0) ? 150 : -50;
    }
    if (code === C.clockworkKnight && loc === LOC.MZ) {
      // Clockwork Knight ②: tribute spare Machine to revive <=1000 ATK Machine (e.g. Chimera / Core)
      const hasSpareMachine = this.myMz.some(x => !sameSlot(x, c) && !this.isBossCard(x) && (raceOf(x) & RACE_MACHINE) !== 0);
      const hasGoodTarget = this.myGy.some(x => x.code === C.chimera || x.code === C.core);
      return hasSpareMachine && hasGoodTarget ? 154 : -60;
    }

    // 5. Cyber Dragon Starters & Extenders
    if (code === C.jormungardr) {
      if (loc === LOC.HAND) return this.oppMz.length > 0 ? 173 : -40;
      if (loc === LOC.MZ) return !this.obs.drollActive && (this.hasDeckCard(C.polymerization) || this.myGy.some(x => x.code === C.polymerization)) ? 132 : -60;
    }
    if (code === C.core && loc === LOC.GY) {
      return this.myMz.length === 0 && this.oppMz.length > 0 ? 166 : -40;
    }
    if (code === C.nachster && loc === LOC.HAND) {
      const hasDiscard = this.myHand.some(x => !sameSlot(x, c) && (x.code === C.herz || x.code === C.wurm || x.code === C.cyberDragon || !GENERIC_HANDTRAPS.has(x.code)));
      const hasRevive = this.myGy.some(x => (raceOf(x) & RACE_MACHINE) !== 0 && (atk(x) === 2100 || defVal(x) === 2100));
      return hasDiscard && (hasRevive || this.myMz.length === 0) ? 156 : -40;
    }
    if (code === C.revsystem && loc === LOC.HAND) {
      return this.myMz.length < 5 ? 160 : -40;
    }
    if (code === C.repairPlant && loc === LOC.HAND) {
      return this.obs.drollActive ? -50 : 162;
    }

    // 6. Fusion Spells & Continuous Fusions
    if (code === C.futureFusionNova && loc === LOC.HAND) {
      if (this.mySz.length >= 5) return -60;
      if (this.isTurnOne()) return this.hasExtraCard(C.heosvarog) ? 168 : 135;
      return (this.hasExtraCard(C.cyberEndTerminus) || this.hasExtraCard(C.cyberTwinDragon)) ? 167 : 130;
    }
    if (code === C.powerBond && loc === LOC.HAND) return this.fusionScore(code);
    if (code === C.overloadFusion && loc === LOC.HAND) {
      const hasTowerAlready = this.myMz.some(x => face(x) && x.code === C.cyberdarkEndDragon);
      // Never fire Overload Fusion on Turn 1 just to summon Chimeratech Overdragon and wipe our own board/GY!
      if (this.cyberdarkCountFieldGy() >= 5 && this.hasExtraCard(C.cyberdarknessDragon) && !hasTowerAlready) {
        return 168;
      }
      if (!this.isTurnOne() && this.hasExtraCard(C.rampageDragon) && this.cyberDragonCountFieldGy() >= 2) {
        return 162;
      }
      const fieldGyNonBoss = [...this.myMz.filter(x => !this.isBossCard(x)), ...this.myGy];
      if (this.hasExtraCard(C.cyberdarkDragon) && !hasTowerAlready
        && [C.horn, C.edge, C.keel].every(id => fieldGyNonBoss.some(x => x.code === id))) {
        return 158;
      }
      if (!this.isTurnOne() && this.myMzBossCount() === 0 && this.oppMz.length >= 2 && this.hasExtraCard(C.overdragon)
        && this.cyberDragonCountFieldGy() >= 1) {
        return 125;
      }
      return -80;
    }
    if (code === C.cyberdarkImpact && loc === LOC.HAND) {
      return 166;
    }
    if (code === C.futureFusionOver && loc === LOC.HAND) {
      return this.mySz.length < 5 ? 162 : -50;
    }
    if (code === C.futureFusionOver && loc === LOC.SZ) {
      const foolishAlreadyUsed = this.obs.futureFusionOverFoolishTurn === this.s.turn;
      // Bullet ① (desc index 0): foolish a named fusion material from Deck (e.g. Cyberdark Edge/Horn/Keel)
      if (!foolishAlreadyUsed && desc !== C.futureFusionOver * 16 + 1) return 168;
      // Bullet ② (desc index 1): banish GY materials to Fusion Summon DARK Machine!
      // NEVER fire Bullet ② just to summon Chimeratech Overdragon and wipe our own board/GY!
      const hasTowerAlready = this.myMz.some(x => face(x) && x.code === C.cyberdarkEndDragon);
      const gyCyberdarks = this.myGy.filter(x => CYBERDARK_EFFECT_MONSTERS.has(x.code) && x.code !== C.wurm).length;
      if (gyCyberdarks >= 5 && this.hasExtraCard(C.cyberdarknessDragon) && !hasTowerAlready) return 166;
      if (this.hasExtraCard(C.cyberdarkDragon) && !hasTowerAlready
        && [C.horn, C.edge, C.keel].every(id => this.myGy.some(x => x.code === id))) {
        return 160;
      }
      const gyCydras = this.myGy.filter(x => isCyberDragonOnFieldOrGy(x)).length;
      if (!this.isTurnOne() && this.hasExtraCard(C.rampageDragon) && gyCydras >= 2) return 160;
      if (!this.isTurnOne() && this.myMzBossCount() === 0 && this.oppMz.length >= 2 && this.hasExtraCard(C.overdragon) && gyCydras >= 1) {
        return 125;
      }
      return -80;
    }
    if (code === C.futureFusion && loc === LOC.HAND) {
      return this.mySz.length < 5 ? 142 : -50;
    }
    if (code === C.polymerization && loc === LOC.HAND) {
      const plans = this.ownFusionPlans(code);
      if (!plans.length) return -80;
      if (plans.some(p => this.fusionDamage(p, code).damage >= this.s.lp[1])) return 205;
      const nonWipe = plans.filter(p => p.code !== C.overdragon);
      if (nonWipe.length) {
        return this.isTurnOne() && !nonWipe.some(p =>
          p.code === C.heosvarog || p.code === C.cyberdarknessDragon || p.code === C.cyberdarkDragon || p.code === C.cyberEternityDragon)
          ? 95 : 148;
      }
      return !this.isTurnOne() && this.myMzBossCount() === 0 && this.oppMz.length >= 2 ? 125 : -80;
    }
    if (code === C.vimana && loc === LOC.MZ) {
      return effectIndex(code, desc) === 0 && (c.overlays?.length ?? 2) < 2 &&
        this.myGy.some(x => (typeOf(x) & TYPE_XYZ) !== 0) ? 135 : -40;
    }
    if (code === C.cyberloadFusion && loc === LOC.HAND) {
      return this.fusionScore(code);
    }
    if (code === C.cyberDragonLight && loc === LOC.MZ) {
      // 机光龙 ③ Fusion
      const machineCount = [...this.myHand, ...this.myMz].filter(x => (raceOf(x) & RACE_MACHINE) !== 0).length;
      if (machineCount < 2) return -60;
      if (!this.isTurnOne() && (this.hasExtraCard(C.rampageDragon) || this.hasExtraCard(C.cyberTwinDragon))) return 155;
      if (this.hasExtraCard(C.heosvarog)) return 152;
      return -40;
    }
    if (code === C.rampageDragon && loc === LOC.MZ) {
      if (this.rampageFuel() === 0) return -80;
      if (this.isOwnTurn() && this.s.phase === MAIN1 && !this.obs.noDamage &&
        this.battleDamage(this.myMz, this.oppMz, 1, c) >= this.s.lp[1]) return 202;
      return 172;
    }
    if (code === C.eternalCyber && (loc === LOC.HAND || loc === LOC.SZ)) {
      const hasFusionInGy = this.myGy.some(x => (typeOf(x) & TYPE_FUSION) !== 0 && x.code !== C.cyberEndDragon
        || (x.code === C.cyberEndDragon && !this.hasCyberEndEquippedFusion()));
      return hasFusionInGy && this.myMz.length < 5 ? 163 : -40;
    }
    if (code === C.cyberEternityDragon && loc === LOC.GY) {
      return this.myMz.some(x => face(x) && (typeOf(x) & TYPE_FUSION) !== 0) && this.oppThreatCards().length > 0 ? 146 : -40;
    }

    // 7. Techs, Staples & Field Spells
    if (code === C.ttt && loc === LOC.HAND) {
      return 174;
    }
    if (code === C.superPoly && (loc === LOC.HAND || loc === LOC.SZ)) {
      return this.myHand.some(x => x.code !== C.superPoly) && this.superPolyPlans().length ? 175 : -120;
    }
    if (code === C.dragonroid) {
      if (loc === LOC.HAND) {
        const hasFusionCard = this.myHand.some(x => FUSION_SOURCES.has(x.code) || x.code === C.chimera);
        return hasFusionCard ? 153 : -30;
      }
      if (loc === LOC.GY) {
        const needDragonInGy = !this.myGy.some(x => (raceOf(x) & RACE_DRAGON) !== 0);
        return needDragonInGy ? 125 : -40;
      }
    }
    if (code === C.inferno) {
      if (loc === LOC.HAND) {
        const alreadyField = this.mySz.some(x => face(x) && x.code === C.inferno);
        return alreadyField ? -50 : 145;
      }
      if (loc === LOC.SZ) {
        const unequippedLow = this.myMz.some(x => face(x) && CYBERDARK_TRIO.has(x.code) && atk(x) <= 1000);
        return unequippedLow && this.myGy.some(x => lv(x) <= 3 && (raceOf(x) & RACE_DRAGON) !== 0) ? 135 : -60;
      }
    }
    if (code === C.cyberKirin && loc === LOC.MZ) {
      return this.usedPowerBondThisTurn() ? 150 : -60;
    }
    if (code === C.limiterRemoval && (loc === LOC.HAND || loc === LOC.SZ)) return this.s.phase === MAIN1 ? this.limiterScore() : -50;
    if (code === C.imperm && (loc === LOC.HAND || loc === LOC.SZ)) {
      const highValOpp = this.oppFaceMonsters().some(x => !x.disabled && publicNegationTargetValue(x) >= 40);
      return highValOpp ? 140 : -60;
    }
    if (code === C.calledBy && (loc === LOC.HAND || loc === LOC.SZ)) {
      return this.oppGy.some(x => isMonster(x) && publicGraveRemovalValue(x) >= 40) ? 120 : -60;
    }
    if (code === C.invasion && loc === LOC.SZ) {
      return this.scoreInvasion(desc);
    }

    return 35;
  }

  private usedPowerBondThisTurn(): boolean {
    return this.obs.usedCodeTurns.has(C.powerBond);
  }

  private scoreIdleNormalSummon(c: CdCard): number {
    const guard = guardNormalSummon(c.code, lv(c), false);
    if (guard !== undefined) return guard;
    if (lv(c) >= 5) return -300;

    if (c.code === C.core) return 165;
    if (c.code === C.chimera) return 161;

    const hasLv3DragonInGy = [...this.myGy, ...(this.mySz.some(x => face(x) && x.code === C.cyberdarkRealm) ? this.oppGy : [])]
      .some(x => lv(x) > 0 && lv(x) <= 3 && (raceOf(x) & RACE_DRAGON) !== 0);
    if (c.code === C.edge) return hasLv3DragonInGy ? 158 : 132;
    if (c.code === C.horn) return hasLv3DragonInGy ? 156 : 130;
    if (c.code === C.keel) return hasLv3DragonInGy ? 154 : 128;

    if (c.code === C.drei) {
      return this.myMz.some(isCyberDragonOnFieldOrGy) && this.hasExtraCard(C.nova) ? 155 : 118;
    }
    if (c.code === C.herz) {
      return this.hasExtraCard(C.clockworkKnight) ? 142 : 95;
    }
    if (c.code === C.nachster) {
      const hasRevive = this.myGy.some(x => (raceOf(x) & RACE_MACHINE) !== 0 && (atk(x) === 2100 || defVal(x) === 2100));
      return hasRevive ? 157 : (this.hasExtraCard(C.clockworkKnight) ? 138 : 90);
    }
    if (c.code === C.vier) return 115;
    if (c.code === C.claw || c.code === C.cannon) return 92;
    if (c.code === C.cyberKirin) return this.usedPowerBondThisTurn() ? 140 : 40;
    return 20;
  }

  private scoreIdleSpecialSummon(c: CdCard): number {
    const code = c.code;
    const loc = c.location;
    const machineOnly = this.obs.machineLock || this.obs.hasSummonOath(C.drei) ||
      loc === LOC.EXTRA && (this.obs.machineExtraLock || this.obs.hasSummonOath(C.cyberneticHorizon));
    if (machineOnly && raceOf(c) && !(raceOf(c) & RACE_MACHINE)) return -300;

    if (loc === LOC.HAND || loc === LOC.GY) {
      if (code === C.cyberDragonLight) return 170;
      if (code === C.cyberDragon) return 168;
      if (code === C.imperionBlaster) return 155;
      return 100;
    }

    if (loc === LOC.EXTRA) {
      const t1Guard = guardTurnOneExtraSummon(code, this.s.turn);
      if (t1Guard !== undefined) return t1Guard;

      // 1. Contact Fusion Board Breakers (NEVER eat only own monsters!)
      if (code === C.fortressDragon) {
        if (!this.oppHasMachineOnField()) return -300;
        if (this.isTurnOne() && this.oppFaceMonsters().every(x => atk(x) < 1500)) return -120;
        return 188;
      }
      if (code === C.megafleetDragon) {
        const oppHasEmz = this.oppMz.some(x => x.sequence >= 5);
        if (!oppHasEmz) return -300;
        return 185;
      }

      // 2. Cyberdark End Dragon (5000 ATK Unaffected Tower!)
      if (code === C.cyberdarkEndDragon) {
        return this.hasCyberEndEquippedFusion() ? 184 : 165;
      }

      // 3. Cyber Dragon Nova -> Cyber Dragon Infinity
      if (code === C.infinity) {
        return 183;
      }
      if (code === C.nova) {
        return this.hasExtraCard(C.infinity) ? 176 : 152;
      }
      if (code === C.vimana) {
        return 162;
      }

      // 4. Clockwork Knight Link-1 -> Clockwork Night search
      if (code === C.clockworkKnight) {
        const hasFodder = this.myMz.some(x => face(x) && !isLink(x) && !this.isBossCard(x) && baseAtkOf(x) <= 1000 && (raceOf(x) & RACE_MACHINE) !== 0);
        const hasContSpell = this.hasDisposableContinuousSpell();
        const alreadyClockwork = this.myHand.some(x => x.code === C.clockworkNight) || this.mySz.some(x => face(x) && x.code === C.clockworkNight);
        if (hasFodder && hasContSpell && !alreadyClockwork && !this.obs.usedCodeTurns.has(C.clockworkKnight)) {
          // Wait until Realm extra normal summon is used if we still hold a Lv4 Cyberdark in hand
          const unusedRealmSummon = !this.obs.usedCardTurns.has(`${C.cyberdarkRealm}:${C.cyberdarkRealm * 16 + 0}`)
            && this.myHand.some(x => CYBERDARK_MAIN_MONSTERS.has(x.code) && lv(x) <= 4);
          return unusedRealmSummon ? 120 : 168;
        }
        // Also worthwhile to send Chimera or Herz from field to GY to trigger their GY effects!
        const hasChimeraOrHerz = this.myMz.some(x => face(x) && (x.code === C.chimera || x.code === C.herz));
        if (hasChimeraOrHerz && !this.obs.usedCodeTurns.has(C.clockworkKnight)) {
          return 154;
        }
        return -70;
      }

      // 5. Cyber Dragon Sieger & S:P Little Knight
      if (code === C.sieger) {
        if (this.isTurnOne()) return -200;
        const nonBossMachines = this.myMz.filter(x => face(x) && !this.isBossCard(x) && (raceOf(x) & RACE_MACHINE) !== 0).length;
        return nonBossMachines >= 2 && this.oppMz.length > 0 ? 150 : -60;
      }
      if (code === C.spLittleKnight) {
        const nonBossCount = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length;
        if (this.isTurnOne()) {
          const hasExtraMat = this.myMz.some(x => face(x) && !this.isBossCard(x) && (typeOf(x) & (TYPE_FUSION | TYPE_XYZ | TYPE_LINK)) !== 0);
          return nonBossCount >= 2 && hasExtraMat ? 142 : -80;
        }
        return this.oppThreatCards().length > 0 && nonBossCount >= 2 ? 156 : -70;
      }

      return -40;
    }

    return 40;
  }

  private scoreIdleMonsterSet(c: CdCard): number {
    if (this.myMz.length === 0 && !GENERIC_HANDTRAPS.has(c.code) && lv(c) <= 4) return 10;
    return -80;
  }

  private scoreIdleSpellTrapSet(c: CdCard): number {
    if (this.mySz.length >= 5) return -100;
    if (c.code === C.invasion) return 146;
    if (c.code === C.calledBy) return 140;
    if (c.code === C.superPoly) return 138;
    if (c.code === C.imperm) return this.myMz.length > 0 || this.mySz.length > 0 ? 136 : 30;
    if (c.code === C.cyberloadFusion) return 132;
    if (c.code === C.eternalCyber) return 130;
    if (c.code === C.dnaSurgery) return 128;
    if (c.code === C.rebirthJudgment) return 126;
    if (c.code === C.fusionGuard) return 122;
    if (c.code === C.powerWall) return 118;
    if (c.code === C.cyberneticRevolution) return 116;
    if (c.code === C.limiterRemoval) return this.isTurnOne() ? -30 : 95;
    return -50;
  }

  private scoreIdleReposition(c: CdCard): number {
    if (this.isTurnOne()) return -50;
    const isDef = ((c.position ?? POS.ATTACK) & POS.DEFENSE) !== 0;
    return isDef && atk(c) >= 1800 && this.s.phase === MAIN1 ? 85 : -50;
  }

  // ==================== BATTLE (OPCODE 10) ====================

  private battle(): Decision {
    const activates = this.choices.filter(o => choiceKind(o) === 'activate');
    if (activates.length > 0) {
      const scoredAct = rank(activates, o => o.card ? this.scoreBattleActivate(this.detail(o.card), o.descriptionId ?? o.card.description ?? 0) : -100);
      if (scoredAct[0].score > 140) {
        const c = this.recordIntent(scoredAct[0].item);
        return this.emit({ value: scoredAct[0].item.value }, `Battle activate ${c?.code ?? 0}`, c?.code);
      }
    }

    const attacks = this.choices.filter(o => choiceKind(o) === 'attack');
    if (attacks.length > 0) {
      const scored = rank(attacks, o => this.scoreAttackChoice(o));
      if (scored[0].score > 0) {
        const c = scored[0].item.card ? this.detail(scored[0].item.card) : null;
        this.obs.lastAttacker = c;
        return this.emit(
          { value: scored[0].item.value },
          `Attack with ${c?.code ?? 0} (score=${scored[0].score.toFixed(1)})`,
          c?.code,
        );
      }
    }

    if (activates.length > 0) {
      const scoredAct = rank(activates, o => o.card ? this.scoreBattleActivate(this.detail(o.card), o.descriptionId ?? o.card.description ?? 0) : -100);
      if (scoredAct[0].score > 0) {
        const c = this.recordIntent(scoredAct[0].item);
        return this.emit({ value: scoredAct[0].item.value }, `Post-attack activate ${c?.code ?? 0}`, c?.code);
      }
    }

    const m2 = this.choices.find(o => choiceKind(o) === 'main2');
    if (m2) return this.emit({ value: m2.value }, 'Enter Main Phase 2');
    const end = this.choices.find(o => choiceKind(o) === 'end');
    if (end) return this.emit({ value: end.value }, 'End Battle Phase');
    if (this.choices.length > 0) return this.emit({ value: this.choices[0].value }, `Fallback battle ${this.choices[0].label}`);
    return this.fail('no valid battle choice');
  }

  private scoreBattleActivate(c: CdCard, desc: number): number {
    if (c.code === C.sieger && c.location === LOC.MZ) {
      const hasOtherMachine = this.myMz.some(x => !sameSlot(x, c) && face(x) && atk(x) >= 2100 && (raceOf(x) & RACE_MACHINE) !== 0);
      return hasOtherMachine ? 155 : -40;
    }
    if (c.location === LOC.SZ && this.obs.impermColumns.has(c.sequence)) return -160;
    if (c.code === C.limiterRemoval) return this.limiterScore();
    if (c.code === C.cyberloadFusion) return this.taxScore(this.fusionScore(c.code), LOC.EXTRA);
    return this.scoreChainCard(c, desc);
  }

  private scoreAttackChoice(o: CdChoice): number {
    const attacker = o.card ? this.detail(o.card) : null;
    if (!attacker) return -100;
    const myAtk = atk(attacker);
    if (myAtk <= 0) return -100;

    if (!this.safeAttack(attacker)) return -100;
    if (!this.oppMz.length) return 100 + myAtk / 100;
    const bestVal = Math.max(...this.oppMz.map(c => this.battleValue(attacker, c)));
    if (bestVal <= 0) return !this.obs.noDirect && attacker.direct && this.live(attacker) ?
      85 + (attacker.code === C.edge ? myAtk / 200 : myAtk / 100) : -100;
    const bonus = (attacker.code === C.cyberdarkEndDragon || attacker.code === C.rampageDragon || attacker.code === C.cyberEndTerminus) ? 20 : 0;
    return bestVal + bonus;
  }

  // ==================== CHAIN (OPCODE 16) ====================

  private chain(): Decision {
    const pass = this.choices.find(o => choiceKind(o) === 'pass');
    const acts = this.choices.filter(o => choiceKind(o) !== 'pass');
    const scored = rank(acts, o => o.card ? this.scoreChainCard(this.detail(o.card), o.descriptionId ?? o.card.description ?? 0) : -100);
    if (scored.length > 0 && scored[0].score > 0) {
      const best = scored[0].item;
      const c = this.recordIntent(best);
      return this.emit(
        { value: best.value },
        `Chain ${c?.code ?? 0} (score=${scored[0].score.toFixed(1)})`,
        c?.code,
      );
    }
    if (pass && !this.p.forced) {
      return this.emit({ value: pass.value }, 'Pass chain window');
    }
    if (scored.length > 0) {
      const best = scored[0].item;
      const c = this.recordIntent(best);
      return this.emit({ value: best.value }, `Forced chain ${c?.code ?? 0}`, c?.code);
    }
    return this.fail('no valid chain choice');
  }

  private scoreChainCard(c: CdCard, desc = 0): number {
    return this.taxScore(this.chainScore(c, desc), ...this.activationOrigins(c, desc));
  }

  private chainScore(c: CdCard, desc = 0): number {
    const code = c.code;
    const loc = c.location;
    const oppTop = this.oppChainTop();
    const pubEffect: PublicEffect | null = oppTop ? this.toPublicEffect(oppTop) : null;
    const context = { cards: this.s.cards, turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: this.s.lp };
    const topAssessment = pubEffect ? assessPublicEffect(pubEffect, context) : null;
    const topProtected = pubEffect ? publicActivationNegationProtected(pubEffect, context) : false;

    if (loc === LOC.SZ && this.obs.impermColumns.has(c.sequence)) return -150;
    if (code === C.droplet) return this.isOwnTurn() && this.s.phase === MAIN1 || this.isBattlePhase() ||
      oppTop?.location === LOC.MZ && (topAssessment?.priority ?? 0) >= 65 ? this.dropletScore() : -100;
    if (code === C.limiterRemoval) return this.isOwnTurn() && this.isBattlePhase() ? this.limiterScore() : -100;
    if (isDrawTax(code) || code === C.droll) {
      const score = drawHandTrapScore(c, { cards: this.s.cards, chains: this.obs.chain.filter(x => !x.solved && !x.negated).map(x => this.toPublicEffect(x)),
        used: this.obs.usedCardTurns, turn: this.s.turn, turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: this.s.lp },
      { drawLocked: this.obs.drollActive, ownDrawTaxActive: this.obs.ownTax, opponentDrawTaxActive: this.obs.enemyTaxes.size > 0,
        canContinueWithoutSearch: this.myMz.some(x => this.isBossCard(x)) || this.myHand.some(x => FUSION_SOURCES.has(x.code)) });
      if (score !== undefined) return score;
      return !this.isOwnTurn() && !this.obs.drollActive && !this.obs.ownTax &&
        (pubEffect && publicEffectSpecialSummons(pubEffect) || this.s.phase <= MAIN1 && !this.obs.chain.length) ? 172 : -90;
    }
    if (GENERIC_HANDTRAPS.has(code) && !(code === C.imperm && loc === LOC.SZ) &&
        !guardHandTrapPhase(code, this.isOwnTurn(), this.s.phase, this.s.phase === END)) {
      return -100;
    }

    // 1. Own Mandatory / High-Value Combo Triggers
    if (code === C.futureFusionOver) return this.scoreIdleActivate(c, desc);
    if (code === C.chimera && loc === LOC.GY) return 192;
    if (code === C.herz && loc === LOC.GY) return 190;
    if (code === C.claw && (loc === LOC.SZ || loc === LOC.GY)) return 189;
    if (code === C.cannon && (loc === LOC.SZ || loc === LOC.GY)) return 188;
    if (code === C.cyberdarknessDragon && loc === LOC.MZ && !oppTop) return 191;
    if (code === C.cyberdarkDragon && loc === LOC.MZ) return 190;
    if (CYBERDARK_TRIO.has(code) && loc === LOC.MZ) return 187;
    if (code === C.core && loc === LOC.MZ) return 189;
    if (code === C.clockworkKnight && loc === LOC.MZ && !oppTop) {
      const hasRealm = this.mySz.some(x => face(x) && x.code === C.cyberdarkRealm);
      return hasRealm ? 186 : -60;
    }
    if (code === C.cyberEndTerminus && loc === LOC.MZ) {
      return this.s.lp[0] > 4200 && this.hasDeckCard(C.limiterRemoval) ? 185 : -50;
    }
    if (code === C.heosvarog && loc === LOC.MZ && !oppTop) return 184;
    if (code === C.rampageDragon && loc === LOC.MZ && !oppTop) {
      return this.oppSz.length > 0 ? 184 : -50;
    }
    if (code === C.cyberDragonLight && loc === LOC.MZ && !oppTop) {
      return this.oppFaceMonsters().some(x => !x.disabled) ? 182 : -50;
    }
    if (code === C.nachster && loc === LOC.MZ && !oppTop) {
      return this.myGy.some(x => (raceOf(x) & RACE_MACHINE) !== 0 && (atk(x) === 2100 || defVal(x) === 2100)) ? 183 : -40;
    }
    if (code === C.vier && loc === LOC.HAND) {
      return this.myMz.length < 5 ? 176 : -40;
    }
    if (code === C.drei && loc === LOC.MZ && !oppTop) {
      return this.myMz.filter(isCyberDragonOnFieldOrGy).length >= 2 && this.hasExtraCard(C.nova) ? 178 : -50;
    }
    if (code === C.herz && loc === LOC.MZ && !oppTop) {
      return this.myMz.some(x => !sameSlot(x, c) && lv(x) === 5 && (raceOf(x) & RACE_MACHINE) !== 0) && this.hasExtraCard(C.nova) ? 178 : -50;
    }
    if (code === C.nova && loc === LOC.GY) return 188;
    if (code === C.cyberEternityDragon && loc === LOC.GY && !this.isOwnTurn()) return 182;
    if (code === C.inferno && loc === LOC.GY) return 184;

    // 3. Called by the Grave (protect own combo against opponent handtraps or GY revivals!)
    if (code === C.calledBy && oppTop) {
      if (this.calledRevivalTarget()) {
        return 179;
      }
      if (GENERIC_HANDTRAPS.has(oppTop.code) || oppTop.location === LOC.GY) {
        return 178;
      }
      if (this.oppGy.some(x => x.code === oppTop.code && isMonster(x))) {
        return 175;
      }
    }

    // 4. Omni-Negates, Monster/Spell-Trap Negates & Handtraps
    const negatingCards = new Set<number>([
      C.cyberdarknessDragon, C.infinity, C.regulus, C.vimana, C.heosvarog, C.fusionGuard, C.ash, C.calledBy,
    ]);
    const alreadyNegating = Boolean(oppTop) && this.obs.chain.some(e =>
      e.controller === 0 && !e.negated && !e.solved && e.chainIndex > oppTop!.chainIndex &&
      negatingCards.has(e.code) && (e.code !== C.vimana || effectIndex(e.code, e.desc) === 1));

    if (oppTop && !alreadyNegating) {
      const threatVal = topAssessment
        ? Math.max(topAssessment.priority, pubEffect && publicEffectClearsBoard(pubEffect) ? 95 : 0)
        : 55;
      const highThreat = threatVal >= 45 || !this.isOwnTurn();

      if (!topProtected && code === C.fusionGuard) return 176;
      if (!topProtected && code === C.cyberdarknessDragon && loc === LOC.MZ) {
        return highThreat ? 170 : -20;
      }
      if (!topProtected && code === C.infinity && loc === LOC.MZ) {
        return highThreat ? 168 : -20;
      }
      if (code === C.regulus && loc === LOC.MZ) {
        return highThreat ? 166 : -20;
      }
      if (!topProtected && code === C.vimana && loc === LOC.MZ && effectIndex(code, desc) === 1) {
        return highThreat ? 165 : -20;
      }
      if (!topProtected && code === C.heosvarog && loc === LOC.MZ) {
        return highThreat ? 164 : -20;
      }

      if (code === C.ash) {
        return threatVal >= 45 ? 160 : 75;
      }
      if (code === C.ogre) {
        return threatVal >= 40 ? 154 : 55;
      }
      if (code === C.imperm) {
        const hasTarget = this.oppFaceMonsters().some(x => !x.disabled && publicNegationTargetValue(x) >= 35);
        return hasTarget || threatVal >= 45 ? 152 : -30;
      }
    }

    if (code === C.vimana && loc === LOC.MZ && effectIndex(code, desc) === 0) {
      const hasAttachFuel = this.myGy.some(x => (typeOf(x) & TYPE_XYZ) !== 0);
      if (this.isBattlePhase() && this.isOwnTurn() && this.myMz.some(face) && hasAttachFuel) return 145;
      if (!oppTop && (c.overlays?.length ?? 2) < 2 && hasAttachFuel) return 135;
      return -30;
    }

    // 5. Cyberdark Invasion & Quick-Effect Board Control
    if (code === C.invasion) return this.scoreInvasion(desc);

    if (code === C.dnaSurgery && loc === LOC.SZ && !face(c)) {
      if (!this.isOwnTurn() && this.oppMz.length > 0) return 146;
      if (this.isOwnTurn() && this.oppMz.length > 0 && this.hasExtraCard(C.fortressDragon)) return 165;
      return -40;
    }

    if (code === C.rebirthJudgment && loc === LOC.SZ) {
      if (this.isOwnTurn() && (this.myHand.some(x => x.code === C.cyberdarkImpact || CYBERDARK_TRIO.has(x.code)))) {
        return 155;
      }
      if (!this.isOwnTurn() && oppTop && oppTop.location === LOC.GY) return 145;
      return -40;
    }

    if (code === C.superPoly) return this.myHand.some(x => x.code !== C.superPoly) && this.superPolyPlans().length ? 168 : -120;

    if (code === C.spLittleKnight && loc === LOC.MZ) {
      if (desc === c.code * 16 + 1) return oppTop && this.oppFaceMonsters().length ? 148 : -100;
      return !this.canLethalNow() && (this.oppThreatCards().length || !this.isOwnTurn() && this.oppGy.length) ? 148 : -100;
    }

    if (code === C.powerWall && !this.isOwnTurn() && this.isBattlePhase()) {
      return 155;
    }

    if (code === C.cyberneticRevolution && !this.isOwnTurn()) {
      // Only activate Cybernetic Revolution during opponent's Battle Phase when we need a 4000 DEF/ATK blocker, never in Draw Phase!
      if (!this.isBattlePhase() || this.oppFaceMonsters().length === 0) return -80;
      const hasDisposableCydra = this.myMz.some(x => !this.isBossCard(x) && isCyberDragonOnFieldOrGy(x));
      const hasGoodWall = this.hasExtraCard(C.cyberEternityDragon) || this.hasExtraCard(C.cyberEndDragon);
      return hasDisposableCydra && hasGoodWall ? 140 : -80;
    }

    if (code === C.eternalCyber && !this.isOwnTurn()) {
      const hasBossInGy = this.myGy.some(x => x.code === C.cyberdarknessDragon || x.code === C.cyberEndDragon || x.code === C.cyberEternityDragon);
      return hasBossInGy && this.myMz.length < 5 ? 142 : -40;
    }

    return -35;
  }

  private hasInvasionCost(): boolean {
    return this.mySz.some(c => {
      const target = c.equipTarget ?? this.obs.equipTargets.get(slotKey(c));
      return face(c) && !!target && this.s.cards.some(host =>
        sameSlot(host, target) && host.location === LOC.MZ && face(host) && (raceOf(host) & RACE_MACHINE));
    });
  }

  private scoreInvasion(desc: number): number {
    const canDestroy = this.oppThreatCards().length > 0;
    const destroyScore = this.isOwnTurn() ? 148 : 158;
    if (desc === C.invasion * 16 + 1) return canDestroy ? destroyScore : -40;
    if (desc === 0 && canDestroy && this.hasInvasionCost()) return destroyScore;
    const hasCyberdark = this.myMz.some(c => face(c) && CYBERDARK_EFFECT_MONSTERS.has(c.code));
    const canEquip = [...this.myGy, ...this.oppGy].some(c => (raceOf(c) & (RACE_DRAGON | RACE_MACHINE)) !== 0);
    return hasCyberdark && this.mySz.length < 5 && canEquip ? 144 : -40;
  }

  // ==================== YES / NO / EFFECT_YN (OPCODE 12 / 13 / 30) ====================

  private yesNo(): Decision {
    const opcode = this.p.opcode;
    const code = resolvePromptCardCode(this.p) || this.activeSourceCode();
    const desc = this.p.description ?? this.p.card?.description ?? 0;
    let yes = true;

    if (opcode === 30 || desc === 30 || desc === 31) {
      const last = this.obs.lastAttacker;
      const att = last && this.myMz.find(c => c.code === last.code && sameSlot(c, last));
      yes = Boolean(att && (desc === 31 ? !this.obs.noDirect && (!this.oppMz.length || last?.direct && this.live(att)) :
        this.safeAttack(att, last?.direct)));
    } else if (opcode === 12) {
      const guard = guardGenericEffectYn(code, desc, {
        hasFoeFaceUpMonster: this.oppFaceMonsters().length > 0,
        hasFoeAnyCard: this.oppThreatCards().length > 0,
        foeGyLength: this.oppGy.length,
      });
      if (code === C.spLittleKnight && this.p.card) {
        yes = this.scoreChainCard(this.detail(this.p.card), desc) > 0;
      } else if (guard !== undefined) {
        yes = guard;
      } else if (code === C.futureFusionOver || code === C.invasion) {
        const card = this.p.card ?? this.mySz.find(c => c.code === code) ?? this.myHand.find(c => c.code === code);
        yes = !!card && (code === C.invasion ? this.scoreInvasion(desc) : this.scoreIdleActivate(this.detail(card), desc)) > 0;
      } else if (code === C.cyberEndTerminus) {
        yes = this.s.lp[0] > 4200 && this.hasDeckCard(C.limiterRemoval);
      } else if (code === C.drei || code === C.herz) {
        // Only raise level to 5 if we are making Rank 5 Xyz and have another Lv5 Machine ready
        if (code === C.herz && (this.p.card?.location === LOC.GY || desc === C.herz * 16 + 1)) {
          yes = true;
        } else {
          yes = this.hasExtraCard(C.nova) && this.myMz.length >= 2;
        }
      } else if (code === C.rampageDragon) {
        yes = this.oppSz.length > 0;
      } else if (code === C.cyberDragonLight) {
        yes = this.oppFaceMonsters().some(x => !x.disabled);
      } else if (code === C.clockworkKnight) {
        yes = this.mySz.some(x => face(x) && x.code === C.cyberdarkRealm);
      } else if (code === C.eternalCyber) {
        // GY replacement effect ②: always protect fusion monster from destruction!
        yes = true;
      } else {
        yes = true;
      }
    } else {
      // Opcode 13 (YesNo — e.g. optional follow-up in Wurm / Realm / Jormungardr)
      if (code === C.jormungardr) {
        // Yes = Special Summon Cyber Dragon from Deck (instead of equipping) if offered Yes/No
        yes = this.myMz.length < 5;
      } else if (code === C.wurm) {
        yes = this.myGy.some(x => isSpellOrTrap(x));
      } else {
        yes = true;
      }
    }

    const value = Number(yes);
    if (this.choices.length && !this.choices.some(o => o.value === value)) {
      return this.fail('missing native yes/no choice');
    }
    if (yes && code) {
      this.obs.lastIntentCode = code;
      if (opcode === 12 && !this.obs.solving) this.obs.pendingActivation = { code, response: this.oppChainTop() };
    }
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${code} effectYn/yesNo`, code);
  }

  // ==================== OPTION (OPCODE 14) ====================

  private option(): Decision {
    const src = this.activeSourceCode();
    const choices = this.choices;
    if (!choices.length) return this.fail('empty option choices');

    // 1. 电子暗黑侵略 (Invasion): Option 0 = Equip from GY, Option 1 = Send Equip to Destroy opponent card
    if (src === C.invasion && choices.length >= 2) {
      const wantPop = this.oppThreatCards().length > 0 && this.hasInvasionCost();
      const idx = wantPop ? 1 : 0;
      const choice = choices.find(o => (o.descriptionId ?? Number(o.label)) === C.invasion * 16 + idx) ?? choices[idx];
      return this.emit({ value: choice.value }, `Cyberdark Invasion mode idx=${idx}`, src);
    }

    // 2. 三战之才 (Triple Tactics Talent): 0 = Draw 2, 1 = Take Control, 2 = Hand Rip
    if (src === C.ttt) {
      const descOfChoice = (o: CdChoice) => {
        const raw = o.descriptionId ?? (typeof (o as { description?: number }).description === 'number'
          ? (o as { description?: number }).description
          : (/^\d+$/.test(o.label) ? Number(o.label) : NaN));
        return typeof raw === 'number' && Number.isInteger(raw) ? artworkDescription(raw) : -1;
      };
      const prefer = !this.isTurnOne() && this.oppFaceMonsters().length > 0
        ? (this.obs.drollActive ? [1, 2, 0] : [1, 0, 2])
        : (this.obs.drollActive ? [2, 1, 0] : [0, 2, 1]);
      for (const mode of prefer) {
        const hit = choices.find(o => descOfChoice(o) === C.ttt * 16 + mode);
        if (hit) return this.emit({ value: hit.value }, `TTT mode=${mode}`, src);
      }
      return this.emit({ value: choices[0].value }, 'TTT fallback choice[0]', src);
    }

    // 3. 超未来融合 (Over Future Fusion): 0 = Foolish material from Deck, 1 = GY Fusion DARK Machine
    if (src === C.futureFusionOver && choices.length >= 2) {
      const ffo = this.mySz.find(c => c.code === src) ?? { code: src, controller: 0, location: LOC.SZ, sequence: 0 };
      const canGyFuseBoss = this.scoreIdleActivate(ffo, src * 16 + 1) > 0;
      const idx = canGyFuseBoss ? 1 : 0;
      const choice = choices.find(o => (o.descriptionId ?? Number(o.label)) === src * 16 + idx) ?? choices[idx];
      return this.emit({ value: choice.value }, `Over Future Fusion mode idx=${idx}`, src);
    }

    // 4. 永恒电子 (Eternal Cyber): 0 = Return to Extra, 1 = Special Summon ignoring conditions (or label check)
    if (src === C.eternalCyber && choices.length >= 2) {
      const spChoice = choices.find(c => c.label.includes('特殊召唤')) ?? choices[choices.length - 1];
      return this.emit({ value: spChoice.value }, 'Eternal Cyber Special Summon', src);
    }

    // 5. 电子世界蛇 (Jormungardr): Special Summon Cyber Dragon from Deck > Equip
    if (src === C.jormungardr && choices.length >= 2) {
      const spChoice = choices.find(c => c.label.includes('特殊召唤')) ?? choices[0];
      return this.emit({ value: spChoice.value }, 'Jormungardr Special Summon Cyber Dragon', src);
    }

    // 6. 电子修理工厂 (Cyber Repair Plant): Search LIGHT Machine > Shuffle
    if (src === C.repairPlant) {
      return this.emit({ value: choices[0].value }, 'Repair Plant search LIGHT Machine', src);
    }

    return this.emit({ value: choices[0].value }, `Select branch[0] for ${src}`, src);
  }

  // ==================== SELECTION: CARD (15) / TRIBUTE (20) / UNSELECT (26) ====================

  private selection(): Decision {
    const opcode = this.p.opcode;
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const src = this.activeSourceCode();
    const cards = this.pool.map(c => this.detail(c));

    // 1. Strict Battle Phase Attack Target Selection
    if (opcode === 15 && isBattleAttackTargetPrompt(this.isOwnTurn(), this.isBattlePhase(), this.obs.chain.length, min, max, cards)) {
      const attacker = this.obs.lastAttacker ?? { code: C.cyberdarkEndDragon, controller: 0, location: LOC.MZ, sequence: 0, attack: 5000 };
      const scored = rank(cards, c => this.battleValue(attacker, c));
      const chosen = scored[0];
      if (chosen.score <= 0 && this.p.cancelable) return this.emit({ cancel: true }, 'Decline unsafe attack target');
      return this.emit({ indices: [chosen.index] }, `Attack target ${chosen.item.code}`, chosen.item.code);
    }

    // 2. Opcode 26 (SelectUnselectCard)
    if (opcode === 26) {
      return this.selectUnselect(src, min, max, cards);
    }

    // 3. Opcode 20 (Tribute)
    if (opcode === 20) {
      const minTribute = Math.max(1, min);
      const maxCards = Math.min(this.p.max ?? cards.length, cards.length, 63);
      const scored = rank(cards, c => this.scoreMaterialCard(c, src, this.p.selected ?? []));
      type Group = { indices: number[]; sum: number; score: number };
      let groups = new Map<string, Group>([['0:0', { indices: [], sum: 0, score: 0 }]]);
      for (const entry of scored) {
        const weight = Math.max(1, (entry.item as CdCard & { tribute?: number }).tribute ?? 1);
        const next = new Map(groups);
        for (const group of groups.values()) {
          if (group.indices.length >= maxCards) continue;
          const count = group.indices.length + 1;
          const sum = Math.min(minTribute, group.sum + weight);
          const score = group.score + entry.score;
          const key = `${count}:${sum}`;
          if (score > (next.get(key)?.score ?? -Infinity)) {
            next.set(key, { indices: [...group.indices, entry.index], sum, score });
          }
        }
        groups = next;
      }
      const legal = [...groups.values()].filter(g => g.indices.length >= 1 && g.indices.length <= maxCards && g.sum >= minTribute);
      const best = rank(legal, g => g.score - g.indices.length * 120)[0]?.item;
      if (!best) {
        if (this.p.cancelable) return this.emit({ cancel: true }, `Cancel unsatisfied tribute for ${src}`, src);
        return this.fail(`no legal tribute group for min=${minTribute} max=${maxCards}`);
      }
      const indices = [...best.indices].sort((a, b) => a - b);
      return this.emit({ indices }, `Tribute for ${src}: ${indices.map(i => cards[i].code).join(',')}`, src);
    }

    // 3b. Material Selection
    const isMaterial = isMaterialSelectionPrompt(opcode, src, cards, NON_MATERIAL_UNSELECT, FUSION_SOURCES);
    if (isMaterial) {
      const scored = rank(cards, c => this.scoreMaterialCard(c, src, this.p.selected ?? []));
      let take = min;
      // For Chimeratech Fortress / Megafleet / Rampage, maximize opponent materials (or up to 2-3 for Rampage)
      if (max > min && (src === C.fortressDragon || src === C.megafleetDragon)) {
        const oppCount = cards.filter(c => c.controller === 1).length;
        take = Math.min(max, Math.max(min, oppCount + 1));
      }
      const picked = scored.slice(0, take).map(x => x.index);
      return this.emit({ indices: picked }, `Material/Tribute for ${src}: ${picked.map(i => cards[i].code).join(',')}`, src);
    }

    // 4. Opcode 15 (General SelectCard)
    const scored = rank(cards, c => this.scoreSelectCard(c, src, this.p.selected ?? []));
    let count = min;
    if (max > min) {
      if (src === C.droplet && cards.every(c => c.controller === 0)) {
        count = Math.max(min, Math.min(max, this.dropletTargets().length, scored.filter(x => x.score > 0).length));
        const chosen: number[] = [];
        while (chosen.length < count) {
          const best = rank(cards.map((c, i) => ({ c, i })).filter(x => !chosen.includes(x.i)),
            x => this.dropletCost(x.c, chosen.map(i => cards[i])))[0];
          chosen.push(best.item.i);
        }
        return this.emit({ indices: chosen }, 'Pay Droplet cost', src);
      }
      if (src === C.rampageDragon) {
        const allOppSz = cards.every(c => c.location === LOC.SZ || c.controller === 1);
        count = allOppSz
          ? Math.min(max, Math.max(min, cards.filter(c => c.controller === 1).length))
          : Math.min(max, 2);
      } else {
        count = Math.max(min, Math.min(max, scored.filter(x => x.score > 20).length));
      }
    }
    const picked = scored.slice(0, count).map(x => x.index);
    const first = cards[picked[0]];
    if (src === C.cyberneticHorizon) {
      if (first?.location === LOC.HAND) this.obs.horizonCost = first;
      else if (first?.location === LOC.DECK) this.obs.horizonCost = undefined;
    }
    if (first?.location === LOC.EXTRA && FUSION_SOURCES.has(src)) this.obs.fusionTarget = first.code;
    return this.emit({ indices: picked }, `SelectCard for ${src}: ${picked.map(i => cards[i].code).join(',')}`, src);
  }

  private selectUnselect(src: number, min: number, max: number, cards: CdCard[]): Decision {
    const selected = (this.p.selected ?? []).map(c => this.detail(c));
    const finishable = Boolean(this.p.finishable);
    const isMaterial = isMaterialSelectionPrompt(26, src, cards, NON_MATERIAL_UNSELECT, FUSION_SOURCES);

    if (finishable && !isMaterial && shouldStopPairedUnselect(selected, cards, c => this.isBossCard(c))) {
      return this.emit({ cancel: true }, `Stop paired unselect for ${src}`, src);
    }

    // For Chimeratech Fortress / Megafleet: keep eating ALL opponent monsters before finishing!
    if (isMaterial && (src === C.fortressDragon || src === C.megafleetDragon)) {
      const remainingOpp = cards.some(c => c.controller === 1);
      const hasOwnCydraSelected = selected.some(c => c.controller === 0);
      if (finishable && selected.length >= min && hasOwnCydraSelected && !remainingOpp) {
        return this.emit({ cancel: true }, `Finish Contact Fusion ${src} after sweeping opponent`, src);
      }
      if (selected.length < max && (remainingOpp || !hasOwnCydraSelected)) {
        const scored = rank(cards, c => this.scoreMaterialCard(c, src, selected));
        if (scored.length > 0 && scored[0].score > -100) {
          return this.emit({ indices: [scored[0].index] }, `Contact Fusion pick ${scored[0].item.code}`, scored[0].item.code);
        }
      }
    }

    if (src === C.droplet && cards.every(c => c.controller === 0)) {
      const budget = Math.max(min, Math.min(max, this.dropletTargets().length));
      if (finishable && selected.length >= budget) {
        return this.emit({ cancel: true }, 'Stop paying Droplet cost', src);
      }
      const best = rank(cards, c => this.dropletCost(c, selected))[0];
      if (finishable && (!best || best.score <= 0)) {
        return this.emit({ cancel: true }, 'Preserve remaining field and hand', src);
      }
      if (!best) return this.fail('empty Droplet cost selection');
      return this.emit({ indices: [best.index] }, 'Pay Droplet cost', src);
    }
    if (finishable && selected.length >= min) {
      if (src === C.rampageDragon && cards.every(c => c.location === LOC.DECK) && selected.length < Math.min(2, max)) {
        // Mill up to 2 LIGHT Machines for 3 attacks!
      } else {
        return this.emit({ cancel: true }, `Finish unselect for ${src} (${selected.length})`, src);
      }
    }

    const scored = rank(cards, c => isMaterial ? this.scoreMaterialCard(c, src, selected) : this.scoreSelectCard(c, src, selected));
    if (scored.length === 0) {
      if (finishable || this.p.cancelable) return this.emit({ cancel: true }, `Cancel empty unselect for ${src}`, src);
      return this.fail('empty unselect pool');
    }
    if (finishable && scored[0].score <= 0) {
      return this.emit({ cancel: true }, `Stop unselect for ${src} (best<=0)`, src);
    }
    return this.emit({ indices: [scored[0].index] }, `Unselect pick ${scored[0].item.code} for ${src}`, scored[0].item.code);
  }

  private scoreMaterialCard(c: CdCard, src: number, selected: readonly CdCard[] = []): number {
    const allowBossAsMaterial =
      (src === C.cyberdarkEndDragon && (c.code === C.cyberdarknessDragon || c.code === C.cyberdarkDragon))
      || (src === C.infinity && c.code === C.nova);

    const bossGuard = guardBossCostScore(c, src, x => this.isBossCard(x));
    if (bossGuard !== undefined && !allowBossAsMaterial) {
      return bossGuard;
    }

    if (src === C.superPoly || src === C.powerBond || src === C.cyberloadFusion) {
      const plans = src === C.superPoly ? this.superPolyPlans() : this.ownFusionPlans(src);
      const plan = plans.find(p => (!this.obs.fusionTarget || p.code === this.obs.fusionTarget) &&
        [...selected, c].every(x => p.materials.some(m => sameSlot(m, x))));
      if (plan) return 650 + plan.value + (c.controller === 1 ? 10 : 0);
    }

    // 1. Always devour Opponent's Monsters first (Fortress / Megafleet / Super Poly)!
    if (c.controller === 1) {
      return 300 + publicFieldRemovalValue(c, new Set<string>(), { mode: 'send' });
    }

    // 2. Contact Fusion own Cyber Dragon choice: pick lowest-value own Cyber Dragon, only 1!
    if (src === C.fortressDragon || src === C.megafleetDragon) {
      const alreadyPickedOwn = selected.some(x => x.controller === 0);
      if (alreadyPickedOwn) return -250;
      if (c.code === C.core || c.code === C.herz || c.code === C.nachster) return 190;
      if (c.code === C.wurm || c.code === C.vier || c.code === C.drei) return 175;
      if (c.code === C.cyberDragon) return 165;
      if (this.isBossCard(c)) return -350;
      return 120;
    }

    // 3. Cyberdark End Dragon tribute: tribute the Cyberdark Fusion equipped with Cyber End Dragon!
    if (src === C.cyberdarkEndDragon) {
      if (c.code === C.cyberdarkDragon) return 260;
      if (c.code === C.cyberdarknessDragon) return 240;
    }

    // 4. Cyber Dragon Infinity Xyz Rank-up: always overlay onto Nova!
    if (src === C.infinity && c.code === C.nova) {
      return 280;
    }

    // 5. Deck Fusion Materials (Future Fusion Nova / Future Fusion)
    if (c.location === LOC.DECK) {
      if (c.code === C.herz && !selected.some(x => x.code === C.herz)) return 260;
      if (c.code === C.cyberDragon) return 240;
      if (c.code === C.core) return 225;
      if (c.code === C.wurm) return 220;
      if (CYBERDARK_MAIN_MONSTERS.has(c.code)) {
        const dupSelected = selected.some(x => x.code === c.code);
        return dupSelected ? 150 : 230;
      }
      return 160;
    }

    // 6. GY / Banished Fusion Materials (Chimera Power Bond / Overload / Cyberload / Over Future)
    if (c.location === LOC.GY || c.location === LOC.BANISHED) {
      if (c.code === C.cyberEndDragon) return -250; // Preserve Cyber End Dragon in GY for Equip!
      if (CYBERDARK_TRIO.has(c.code)) return 210;
      if (c.code === C.chimera || c.code === C.wurm) return 200;
      if (c.code === C.claw || c.code === C.cannon) return 185; // Keep 1 Dragon in GY if needed, still fine for 5-mat
      if (c.code === C.herz || c.code === C.core || c.code === C.cyberDragon) return 195;
      return 150;
    }

    // 7. Hand / Field Materials (Links, Xyz, Hand/Field Fusions)
    if (c.code === C.chimera && c.location === LOC.MZ) return 225; // Triggers Chimera ② GY foolish!
    if (c.code === C.herz) return 220; // Triggers Herz ③ search!
    if (c.code === C.core && c.location === LOC.MZ) return 210;
    if (c.code === C.nachster && c.location === LOC.MZ) return 205;
    if (c.code === C.wurm) return 195;
    if (CYBERDARK_TRIO.has(c.code)) return 185;
    if (c.code === C.cyberDragon || c.code === C.jormungardr || c.code === C.imperionBlaster || c.code === C.cyberDragonLight) {
      return 175;
    }
    if (GENERIC_HANDTRAPS.has(c.code)) return -180;
    if (this.isBossCard(c)) return -300;
    return 100 - atk(c) / 100;
  }

  private scoreHorizonCost(c: CdCard, selected: readonly CdCard[]): number {
    const first = selected[0];
    if (first) {
      if (c.location === first.location) return -500;
      if (attrOf(c) !== 0 && attrOf(first) !== 0 && attrOf(c) === attrOf(first)) return -500;
    }

    if (c.location === LOC.HAND) {
      // Ensure Deck has a valid opposite-attribute counterpart!
      const cAttr = attrOf(c);
      if (c.code === C.herz) return 265; // LIGHT -> triggers Herz search!
      if (c.code === C.wurm && !this.obs.wurmUsedDuel && this.myHand.some(x => x.code === C.chimera) &&
        this.myHand.some(x => isSpellOrTrap(x) && x.code !== C.cyberneticHorizon)) return 310;
      if (c.code === C.wurm && !this.obs.wurmUsedDuel) return 255; // DARK -> revives from GY!
      if (c.code === C.cyberDragon) return 240; // LIGHT
      if (c.code === C.claw && this.obs.usedCodeTurns.has(C.claw)) return 235;
      if (c.code === C.cannon && this.obs.usedCodeTurns.has(C.cannon)) return 235;
      if (CYBERDARK_TRIO.has(c.code)) return 220;
      if (c.code === C.nachster || c.code === C.vier || c.code === C.drei) return 210;
      if (c.code === C.core) return this.obs.ownNormalSummons > 0 ? 225 : 165;
      if (c.code === C.chimera) return 145;
      return cAttr === ATTR_LIGHT ? 185 : 180;
    }

    if (c.location === LOC.DECK) {
      const gyCodes = new Set(this.myGy.map(x => x.code));
      if (c.code === C.herz && !this.obs.usedCodeTurns.has(C.herz)) return 270; // LIGHT -> searches Cyber Dragon!
      if (c.code === C.chimera && !this.obs.usedCodeTurns.has(C.chimera) && !this.myHand.some(x => x.code === C.chimera)) {
        // Dumping Chimera triggers ② to dump another Cyberdark name!
        return 260;
      }
      if (c.code === C.wurm && !this.obs.wurmUsedDuel && this.myHand.some(x => x.code === C.chimera) &&
        this.myHand.some(x => isSpellOrTrap(x) && x.code !== C.cyberneticHorizon)) return 310;
      if (c.code === C.wurm && !this.obs.wurmUsedDuel) return 255;
      if (c.code === C.claw && !gyCodes.has(C.claw)) return 245;
      if (c.code === C.cannon && !gyCodes.has(C.cannon)) return 240;
      if (c.code === C.core && !gyCodes.has(C.core)) return 230;
      if (CYBERDARK_TRIO.has(c.code) && !gyCodes.has(c.code)) return 225;
      if (c.code === C.cyberDragon) return 210;
      return 175;
    }

    return 50;
  }

  private scoreHandDiscardCost(c: CdCard, src: number): number {
    if (src === C.chimera) {
      // Chimera ① requires discarding a Spell/Trap!
      if (!isSpellOrTrap(c)) return -500;
      if (c.code === C.clockworkNight && !this.obs.drollActive && this.hasDeckCard(C.regulus) &&
        this.myGy.some(x => (raceOf(x) & RACE_MACHINE) !== 0)) {
        const anotherDiscard = this.myHand.some(x => x.code !== C.clockworkNight && x.code !== src && !this.isBossCard(x));
        return anotherDiscard ? 255 : 125;
      }
      if (c.code === C.eternalCyber && this.myHand.filter(x => x.code === C.eternalCyber).length >= 2) return 240;
      if (c.code === C.cyberdarkRealm && (this.mySz.some(x => x.code === C.cyberdarkRealm) || this.obs.usedCodeTurns.has(C.cyberdarkRealm))) return 245;
      if (c.code === C.cyberneticHorizon && this.obs.usedCodeTurns.has(C.cyberneticHorizon)) return 245;
      if (c.code === C.cyberEmergency && this.obs.usedCodeTurns.has(C.cyberEmergency)) return 240;
      if (c.code === C.overloadFusion) return 190;
      if (c.code === C.polymerization || c.code === C.futureFusion || c.code === C.terraforming) return 205;
      if (c.code === C.powerBond) return this.myHand.filter(x => x.code === C.powerBond).length >= 2 ? 210 : -150;
      if (c.code === C.calledBy || c.code === C.imperm || c.code === C.superPoly) return 90;
      return 160;
    }

    if (c.code === C.herz && !this.obs.usedCodeTurns.has(C.herz)) return 260;
    if (c.code === C.wurm && !this.obs.wurmUsedDuel) return 250;
    if (c.code === C.clockworkNight) return 235;
    if (c.code === C.cyberDragon) return 215;
    if (CYBERDARK_TRIO.has(c.code)) return 200;
    if (c.code === C.dragonroid) return 195;
    if (GENERIC_HANDTRAPS.has(c.code)) return 35;
    if (c.code === C.powerBond || c.code === C.regulus) return 45;
    return 110;
  }

  private scoreSelectCard(c: CdCard, src: number, selected: readonly CdCard[] = []): number {
    if (src === C.droplet && c.controller === 0) return this.dropletCost(c, selected);
    if ((src === C.droplet || src === C.imperm) && c.controller === 1 && c.location === LOC.MZ) {
      const at = this.obs.chain.findLastIndex(x => x.controller === 0 && x.code === src);
      const threat = this.obs.pendingActivation?.code === src ? this.obs.pendingActivation.response :
        (at < 0 ? this.obs.chain : this.obs.chain.slice(0, at)).findLast(x => x.controller === 1 && !x.negated && !x.solved);
      const exact = threat && threat.location === c.location && threat.controller === c.controller &&
        threat.sequence === c.sequence && threat.code === c.code;
      return 200 + Number(exact) * 400 + publicNegationTargetValue(c, { cards: this.s.cards }) - Number(!this.live(c)) * 180;
    }
    // 0. Overlay Material Detach (Infinity / Nova / Vimana)
    if ((c.location & LOC.OVERLAY) !== 0) {
      if (c.code === C.herz) return 240;
      if (c.code === C.nova) return 210;
      if (c.code === C.core || c.code === C.cyberDragon) return 220;
      return 180;
    }

    // 1. Cybernetic Horizon Dual Hand+Deck Cost vs Search vs Extra Foolish
    if (src === C.cyberneticHorizon) {
      const hasHandAndDeck = this.pool.some(x => x.location === LOC.HAND) && this.pool.some(x => x.location === LOC.DECK);
      const cost = hasHandAndDeck || c.location === LOC.HAND || c.location === LOC.DECK &&
        ((this.p.hint ?? this.obs.selectionHint) === 504 || this.obs.pendingActivation?.code === src && Boolean(this.obs.horizonCost));
      if (cost) {
        return this.scoreHorizonCost(c, selected.length ? selected : this.obs.horizonCost ? [this.obs.horizonCost] : []);
      }
      if (c.location === LOC.EXTRA) {
        const endInGy = this.myGy.some(x => x.code === C.cyberEndDragon);
        if (c.code === C.cyberEndDragon && !endInGy) return 300;
        if (c.code === C.cyberEternityDragon && !this.myGy.some(x => x.code === C.cyberEternityDragon)) return 265;
        if (c.code === C.cyberEndDragon) return 240;
        if (c.code === C.cyberTwinDragon || c.code === C.overdragon || c.code === C.rampageDragon) return 190;
        if (c.code === C.cyberdarkEndDragon || c.code === C.cyberdarknessDragon) return 30;
        return 140;
      }
      if (c.location === LOC.DECK) {
        // Could be second half of sequential Horizon cost OR Horizon search!
        // Distinguish: if we haven't searched Chimera and Chimera is in pool, Chimera is great for BOTH!
        if (!this.myHand.some(x => x.code === C.chimera) && !this.myMz.some(x => x.code === C.chimera) && c.code === C.chimera) {
          const hasSpellToPitch = this.myHand.some(isSpellOrTrap) || this.myHand.some(x => x.code === C.claw);
          if (hasSpellToPitch) return 275;
        }
        if (c.code === C.core && this.obs.ownNormalSummons === 0 && !this.myHand.some(x => x.code === C.core)) return 260;
        if (c.code === C.claw && !this.obs.usedCodeTurns.has(C.claw) && !this.myHand.some(x => x.code === C.claw)) return 255;
        if (c.code === C.cannon && !this.obs.usedCodeTurns.has(C.cannon) && !this.myHand.some(x => x.code === C.cannon)) return 250;
        if (c.code === C.wurm && !this.obs.wurmUsedDuel) return 245;
        if (c.code === C.herz && !this.obs.usedCodeTurns.has(C.herz)) return 242;
        if (c.code === C.cyberDragonLight && this.myMz.length === 0) return 238;
        if (CYBERDARK_TRIO.has(c.code)) return 215;
        return 160;
      }
    }

    // 2. Extra Deck Fusion Target Selection (Power Bond / Overload / Future Fusion Nova / Super Poly / etc.)
    if (c.location === LOC.EXTRA) {
      if (src === C.claw) {
        // Claw battle Extra Deck dump!
        if (c.code === C.cyberEndDragon && !this.myGy.some(x => x.code === C.cyberEndDragon)) return 300;
        if (c.code === C.fiveHeadedDragon) return 275;
        if (c.code === C.cyberEternityDragon) return 265;
        if (c.code === C.rainbowOverdragon) return 250;
        return 120;
      }
      if (src === C.futureFusionNova) {
        if (this.isTurnOne()) {
          if (c.code === C.heosvarog) return 285;
          if (c.code === C.cyberEternityDragon) return 240;
          if (c.code === C.cyberEndDragon) return 220;
        } else {
          if (c.code === C.cyberEndTerminus && this.s.lp[0] > 4200 && this.hasDeckCard(C.limiterRemoval)) return 295;
          if (c.code === C.cyberTwinDragon) return 280;
          if (c.code === C.cyberEndDragon) return 265;
          if (c.code === C.heosvarog) return 245;
        }
        return 150;
      }
      if (src === C.superPoly) {
        const plan = this.superPolyPlans().find(p => p.code === c.code);
        return plan ? 330 + plan.value : c.code === C.overdragon ? -500 : 100;
      }
      if (src === C.powerBond || src === C.cyberloadFusion || src === C.overloadFusion || src === C.polymerization) {
        const plans = this.ownFusionPlans(src).filter(p => p.code === c.code);
        for (const plan of plans) {
          const { original, damage } = this.fusionDamage(plan, src);
          if (damage >= this.s.lp[1]) return 550 + damage / 100;
          if (src === C.powerBond && original >= this.s.lp[0] && !this.myMz.some(x => x.code === C.cyberKirin && this.live(x))) return -500;
        }
      }
      if (src === C.cyberneticRevolution) {
        if (c.code === C.cyberEternityDragon) return 295;
        if (c.code === C.cyberEndDragon) return 285;
        if (c.code === C.cyberTwinDragon) return 240;
        return 120;
      }
      // Standard Fusion Spells (Power Bond / Overload / Cyberdark Impact / Poly / Cyberload / Over Future)
      if (c.code === C.cyberdarknessDragon) return 295;
      if (c.code === C.cyberdarkEndDragon) return 292;
      if (!this.isTurnOne()) {
        if (c.code === C.rampageDragon) return 285;
        if (c.code === C.cyberTwinDragon) return 278;
        if (c.code === C.cyberEndTerminus) return 275;
        if (c.code === C.cyberEndDragon) return 265;
      }
      if (c.code === C.cyberdarkDragon) return 260;
      if (c.code === C.heosvarog) return 255;
      if (c.code === C.cyberEternityDragon) return 235;
      if (c.code === C.overdragon) return (this.isTurnOne() || this.myMzBossCount() > 0 || this.oppMz.length < 2) ? -250 : 190;
      return 150;
    }

    if (src === C.vimana) {
      if (c.location === LOC.MZ) {
        if (c.controller === 1) return -500;
        return 260 + (c.code === C.vimana ? 40 : 0) + atk(c) / 20;
      }
      if (c.controller === 0 && c.location === LOC.GY) return 200 + atk(c) / 10;
    }

    // 3. Opponent Field Removal / Absorption / Negation Targets
    if (c.controller === 1 && (c.location === LOC.MZ || c.location === LOC.SZ)) {
      if (src === C.infinity) {
        // Cyber Dragon Infinity ② absorb!
        return 250 + publicFieldRemovalValue(c, new Set<string>(), { mode: 'send' });
      }
      if (src === C.imperm || src === C.cyberDragonLight) {
        return 200 + publicNegationTargetValue(c) + (c.disabled ? -100 : 0);
      }
      const mode: RemovalMode = src === C.spLittleKnight ? 'banish' : 'destroy';
      return 200 + publicFieldRemovalValue(c, new Set<string>(), { mode });
    }

    // 4. Opponent GY Targets (Called by the Grave / Invasion steal / Cyberdark Realm equip / S:P)
    if (c.controller === 1 && c.location === LOC.GY) {
      if (src === C.calledBy) {
        const ownLink = this.obs.chain.findLastIndex(e => e.controller === 0 && e.code === C.calledBy);
        const beforeCalled = ownLink >= 0 ? this.obs.chain.slice(0, ownLink) : this.obs.chain;
        const revival = this.obs.pendingCalledTarget ?? this.calledRevivalTarget(beforeCalled);
        if (revival && sameSlot(c, revival) && c.code === revival.code) return 500;
        const response = this.obs.pendingActivation?.code === C.calledBy ? this.obs.pendingActivation.response :
          ownLink >= 0 ? beforeCalled.findLast(e => e.controller === 1 && !e.negated && !e.solved) : this.oppChainTop();
        if (response?.location === LOC.GY && response.sequence === c.sequence && c.code === response.code) return 380;
        if (c.code === (revival?.code ?? response?.code)) return 320;
      }
      return 185 + publicGraveRemovalValue(c) + atk(c) / 100;
    }

    // 5. Deck Searches & Foolish Burials
    if (c.location === LOC.DECK) {
      if (src === C.claw) {
        // Claw ① search Cyberdark Spell/Trap
        if (c.code === C.cyberneticHorizon && !this.obs.usedCodeTurns.has(C.cyberneticHorizon) && !this.myHand.some(x => x.code === C.cyberneticHorizon)) {
          return 290;
        }
        if (c.code === C.cyberdarkRealm && !this.obs.usedCodeTurns.has(C.cyberdarkRealm)
          && !this.myHand.some(x => x.code === C.cyberdarkRealm) && !this.mySz.some(x => x.code === C.cyberdarkRealm)) {
          return 280;
        }
        if (c.code === C.invasion && !this.myHand.some(x => x.code === C.invasion) && !this.mySz.some(x => x.code === C.invasion)) {
          return 265;
        }
        if (c.code === C.cyberdarkImpact) return 245;
        if (c.code === C.inferno) return 235;
        return 150;
      }

      if (src === C.cannon) {
        // Cannon ① search Machine Cyberdark (or ② battle foolish)
        if (!this.myHand.some(x => x.code === C.chimera) && !this.obs.usedCodeTurns.has(C.chimera) && c.code === C.chimera) {
          return 285;
        }
        if (c.code === C.wurm && !this.obs.wurmUsedDuel && !this.myHand.some(x => x.code === C.wurm)) return 275;
        if (c.code === C.edge && !this.myHand.some(x => x.code === C.edge)) return 255;
        if (c.code === C.horn && !this.myHand.some(x => x.code === C.horn)) return 250;
        if (c.code === C.keel && !this.myHand.some(x => x.code === C.keel)) return 245;
        if (c.code === C.herz) return 240;
        return 150;
      }

      if (src === C.cyberdarkRealm) {
        // Realm ① search Cyberdark monster with different name from GY
        if (c.code === C.claw && !this.obs.usedCodeTurns.has(C.claw) && !this.myHand.some(x => x.code === C.claw)) return 290;
        if (c.code === C.cannon && !this.obs.usedCodeTurns.has(C.cannon) && !this.myHand.some(x => x.code === C.cannon)) return 285;
        if (c.code === C.chimera && !this.obs.usedCodeTurns.has(C.chimera) && !this.myHand.some(x => x.code === C.chimera)) return 280;
        if (c.code === C.wurm && !this.obs.wurmUsedDuel) return 265;
        if (c.code === C.edge) return 250;
        if (c.code === C.horn) return 245;
        if (c.code === C.keel) return 240;
        return 150;
      }

      if (src === C.chimera) {
        // Chimera ① searches Power Bond; Chimera ② dumps unique Cyberdark monster to GY!
        if (c.code === C.powerBond) return 300;
        if (c.code === C.wurm && !this.obs.wurmUsedDuel) return 280;
        if (c.code === C.claw) return 265;
        if (c.code === C.cannon) return 260;
        if (CYBERDARK_TRIO.has(c.code)) return 250;
        return 160;
      }

      if (src === C.core) {
        // Core ② searches Cyber/Cybernetic Spell/Trap; Core ③ summons Cyber Dragon from Deck
        if (c.code === C.cyberdarkRealm && !this.obs.usedCodeTurns.has(C.cyberdarkRealm) && !this.myHand.some(x => x.code === C.cyberdarkRealm)) return 290;
        if (c.code === C.cyberneticHorizon && !this.obs.usedCodeTurns.has(C.cyberneticHorizon) && !this.myHand.some(x => x.code === C.cyberneticHorizon)) return 285;
        if (c.code === C.futureFusionNova && !this.obs.usedCodeTurns.has(C.futureFusionNova) && !this.myHand.some(x => x.code === C.futureFusionNova)) return 275;
        if (c.code === C.cyberEmergency && !this.obs.usedCodeTurns.has(C.cyberEmergency)) return 268;
        if (c.code === C.repairPlant && this.myGy.some(isCyberDragonOnFieldOrGy)) return 262;
        if (c.code === C.revsystem) return 255;
        if (c.code === C.cyberloadFusion) return 250;
        if (c.code === C.eternalCyber) return 245;
        if (c.code === C.wurm || c.code === C.cyberDragon) return 240;
        return 160;
      }

      if (src === C.cyberEmergency || src === C.repairPlant) {
        if (c.code === C.core && this.obs.ownNormalSummons === 0 && !this.myHand.some(x => x.code === C.core)) return 290;
        if (c.code === C.jormungardr && !this.isTurnOne() && this.oppMz.length > 0 && !this.myHand.some(x => x.code === C.jormungardr)) return 285;
        if (c.code === C.cyberDragonLight && this.myMz.length === 0 && !this.myHand.some(x => x.code === C.cyberDragonLight)) return 278;
        if (c.code === C.herz && !this.myHand.some(x => x.code === C.herz)) return 265;
        if (c.code === C.nachster && !this.myHand.some(x => x.code === C.nachster)) return 258;
        if (c.code === C.cyberDragon) return 245;
        if (c.code === C.cyberKirin && this.myHand.some(x => x.code === C.powerBond)) return 240;
        return 160;
      }

      if (src === C.wurm) {
        // Wurm ② sends 1 Cyber Dragon monster from Hand/Deck to GY!
        if (c.code === C.herz && !this.obs.usedCodeTurns.has(C.herz)) return 290;
        if (c.code === C.cyberDragon) return 260;
        if (c.code === C.core) return 250;
        if (c.code === C.nachster) return 240;
        return 170;
      }

      if (src === C.herz) {
        if (c.code === C.core && this.obs.ownNormalSummons === 0 && !this.myHand.some(x => x.code === C.core)) return 275;
        if (c.code === C.cyberDragon) return 265;
        if (c.code === C.nachster) return 250;
        return 170;
      }

      if (src === C.clockworkKnight) {
        if (c.code === C.clockworkNight) return 300;
      }
      if (src === C.clockworkNight) {
        if (c.code === C.regulus) return 300;
      }
      if (src === C.terraforming) {
        if (c.code === C.inferno) return 280;
      }
      if (src === C.rampageDragon) {
        if (c.code === C.herz && !this.obs.usedCodeTurns.has(C.herz) && !selected.some(x => x.code === C.herz)) return 285;
        if (c.code === C.core && !selected.some(x => x.code === C.core)) return 265;
        if (c.code === C.cyberDragon) return 255;
        if (c.code === C.nachster) return 245;
        return 180;
      }
      if (src === C.cyberEndTerminus && c.code === C.limiterRemoval) return 300;

      return 150;
    }

    // 6. Own Hand Selection (Realm Normal Summon / Wurm send / Discard costs)
    if (c.controller === 0 && c.location === LOC.HAND) {
      if (src === C.cyberdarkRealm || src === C.inferno) {
        // Normal Summon a Cyberdark monster! Never pick Lv5 Wurm if it requires tribute over a boss!
        if (c.code === C.chimera) return 285;
        if (c.code === C.edge) return 265;
        if (c.code === C.horn) return 260;
        if (c.code === C.keel) return 255;
        if (c.code === C.claw || c.code === C.cannon) return 220;
        if (c.code === C.wurm) return -200;
      }
      if (src === C.wurm) {
        if (c.code === C.herz && !this.obs.usedCodeTurns.has(C.herz)) return 275;
        if (c.code === C.cyberDragon) return 230;
        return 120;
      }
      if (src === C.revsystem && isCyberDragonOnFieldOrGy(c) || (src === C.revsystem && c.code === C.cyberDragon)) {
        return 220;
      }
      return this.scoreHandDiscardCost(c, src);
    }

    // 7. Own GY / Banished Selection (Equips, Revivals, S/T Recovery, Heosvarog Banish)
    if (c.controller === 0 && (c.location === LOC.GY || c.location === LOC.BANISHED)) {
      // Equipping Cyberdarkness Dragon or Cyberdark Dragon!
      if (src === C.cyberdarknessDragon || src === C.cyberdarkDragon) {
        if (c.code === C.cyberEndDragon) return 320; // Enables Cyberdark End Dragon summon!
        if (c.code === C.fiveHeadedDragon) return 290;
        if (c.code === C.rainbowOverdragon) return 280;
        if (c.code === C.claw) return 270;
        if (c.code === C.cannon) return 265;
        return 180 + atk(c) / 50;
      }
      // Equipping Cyberdark End Dragon ②!
      if (src === C.cyberdarkEndDragon) {
        if (c.code === C.claw) return 285;
        if (c.code === C.cannon) return 280;
        if (c.code === C.cyberEndDragon) return 275;
        return 190 + atk(c) / 100;
      }
      // Equipping Horn / Edge / Keel (Lv3 or lower Dragon) or Invasion!
      if (CYBERDARK_TRIO.has(src) || src === C.invasion) {
        if (c.code === C.claw) return 285;
        if (c.code === C.cannon) return 280;
        if (c.code === C.cyberEndDragon && src === C.invasion) return 260;
        return 190 + atk(c) / 100;
      }
      // Therion "King" Regulus ① equip Machine from GY!
      if (src === C.regulus) {
        if (c.code === C.cyberEndDragon && !this.hasExtraCard(C.cyberdarkEndDragon)) return 230;
        if (c.code === C.cyberEndDragon) return 90; // Save Cyber End Dragon for Cyberdarkness!
        if (c.code === C.chimera || c.code === C.herz || c.code === C.core || c.code === C.clockworkKnight) return 265;
        return 220;
      }
      // Eternal Cyber ① revive Machine Cyber Fusion!
      if (src === C.eternalCyber) {
        if (c.code === C.cyberdarknessDragon) return 300;
        if (c.code === C.cyberdarkEndDragon) return 295;
        if (c.code === C.cyberEndTerminus || c.code === C.cyberEndDragon) return 275;
        if (c.code === C.heosvarog) return 260;
        if (c.code === C.rampageDragon || c.code === C.cyberTwinDragon) return 255;
        return 190;
      }
      // Wurm ② optional S/T recovery from GY!
      if (src === C.wurm && isSpellOrTrap(c)) {
        if (c.code === C.powerBond) return 290; // Note: Power Bond is "结合", not "电子", OCGCore filters legal targets
        if (c.code === C.cyberEmergency && !this.obs.usedCodeTurns.has(C.cyberEmergency)) return 285;
        if (c.code === C.cyberloadFusion) return 280;
        if (c.code === C.eternalCyber) return 275;
        if (c.code === C.invasion) return 270;
        if (c.code === C.revsystem || c.code === C.repairPlant) return 260;
        return 210;
      }
      // Heosvarog ② banish 2 LIGHT Machines from GY to negate Spell/Trap!
      if (src === C.heosvarog) {
        if (c.code === C.cyberEndDragon && this.hasExtraCard(C.cyberdarkEndDragon)) return 80;
        return 240;
      }
      // Nova / Revsystem / Nachster / Clockwork Knight revivals!
      if (src === C.nova || src === C.revsystem || src === C.nachster || src === C.clockworkKnight) {
        if (c.code === C.chimera && src === C.clockworkKnight) return 275;
        if (c.code === C.cyberDragon || c.code === C.wurm || c.code === C.jormungardr || c.code === C.cyberDragonLight) return 265;
        if (c.code === C.infinity || c.code === C.sieger) return 270;
        if (c.code === C.core || c.code === C.nachster) return 245;
        return 195;
      }
      // Claw ③ add Cyberdark monster from GY to hand!
      if (src === C.claw) {
        if (c.code === C.chimera && !this.myHand.some(x => x.code === C.chimera)) return 280;
        if (c.code === C.claw && !this.obs.usedCodeTurns.has(C.claw)) return 270;
        if (c.code === C.cannon && !this.obs.usedCodeTurns.has(C.cannon)) return 265;
        if (c.code === C.edge || c.code === C.horn || c.code === C.keel) return 250;
        return 200;
      }
      return 160 + atk(c) / 100;
    }

    // 8. Own Field Selection (Send Equip cost, Clockwork Knight send Continuous Spell, S:P self-banish, Infinity NEVER own!)
    if (c.controller === 0 && (c.location === LOC.MZ || c.location === LOC.SZ)) {
      if (src === C.infinity) {
        // NEVER absorb our own monster with Cyber Dragon Infinity!
        return -500;
      }
      if (src === C.spLittleKnight) {
        if (c.code === C.spLittleKnight) return 270;
        if (this.isBossCard(c)) return -350;
        return 185;
      }
      if (src === C.clockworkKnight) {
        if (c.location === LOC.SZ) {
          // Send Continuous Spell to search Clockwork Night! Never send Future Fusion Nova if avoidable!
          if (c.code === C.cyberdarkRealm) return 290;
          if (c.code === C.futureFusionOver || c.code === C.futureFusion) return 230;
          if (c.code === C.futureFusionNova) return -200;
          return 180;
        }
        if (c.location === LOC.MZ) {
          if (this.isBossCard(c)) return -350;
          return 210 - atk(c) / 50;
        }
      }
      if (src === C.cyberdarknessDragon && c.location === LOC.SZ) {
        // Send Equip Card to negate! Claw & Cannon trigger floating effects!
        if (c.code === C.claw) return 295;
        if (c.code === C.cannon) return 290;
        if (c.code === C.cyberEndDragon) return 210;
        return 240;
      }
      if (src === C.invasion) {
        if (c.location === LOC.SZ) {
          // Invasion Bullet 2: send Equip Card to destroy opponent card!
          if (c.code === C.claw) return 295;
          if (c.code === C.cannon) return 290;
          if (c.code === C.cyberEndDragon && this.hasExtraCard(C.cyberdarkEndDragon)) return 140;
          return 235;
        }
        if (c.location === LOC.MZ) {
          // Invasion Bullet 1: target own Cyberdark monster to equip!
          if (c.code === C.cyberdarknessDragon) return 275;
          if (c.code === C.cyberdarkEndDragon) return 265;
          if (CYBERDARK_TRIO.has(c.code)) return 260;
          if (c.code === C.chimera || c.code === C.wurm) return 245;
          return 210;
        }
      }
      if (src === C.regulus && c.location === LOC.SZ) {
        if (c.code === C.regulus) return 280;
        return 240;
      }
      if (src === C.regulus && c.location === LOC.MZ) {
        if (c.code === C.regulus) return 275;
        return 180;
      }
      if (src === C.sieger && c.location === LOC.MZ) {
        if (c.code === C.cyberdarkEndDragon || c.code === C.rampageDragon || c.code === C.cyberTwinDragon || c.code === C.cyberEndTerminus) {
          return 285;
        }
        if (c.code !== C.sieger && atk(c) >= 2100) return 260;
        return 180;
      }
      if (src === C.heosvarog && c.location === LOC.MZ) {
        if (this.isBossCard(c) && c.code !== C.heosvarog) return -300;
        if (!this.isBossCard(c)) return 230;
        return 150;
      }

      const bossGuard = guardBossCostScore(c, src, x => this.isBossCard(x));
      if (bossGuard !== undefined) return bossGuard;
      return 60;
    }

    return 30;
  }

  // ==================== SELECT_SUM (OPCODE 23) ====================

  private sum(): Decision {
    const { target, mode = 0, min = 0, mandatory = [], cards } = this.p;
    if (!integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) || !cards) {
      return this.fail('malformed native material sum');
    }
    const max = Math.min(63 - mandatory.length, mode === 1 ? cards.length : this.p.max || cards.length);
    const src = this.activeSourceCode();
    type Group = { indices: number[]; score: number; total: number; floor: number; least: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, total: 0, floor: 0, least: Infinity }]]);
    for (const [i, offered] of [...mandatory, ...cards].entries()) {
      const param = offered.parameter ?? lv(offered);
      const c = this.detail(offered);
      const fixed = i < mandatory.length;
      const low = (param & 0x80000000) ? (param & 0x7fffffff) : (param & 0xffff);
      const high = (param & 0x80000000) ? low : ((param >>> 16) || low);
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.total + value;
          const floor = g.floor + Math.min(low, high);
          const least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const score = g.score + (fixed ? 0 : this.scoreMaterialCard(c, src));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) {
            next.set(key, { indices, score, total, floor, least });
          }
        }
      }
      groups = next;
    }
    const best = [...groups.values()]
      .filter(g => mode === 1 ? g.total >= target : g.total === target && (g.indices.length >= min || (!g.indices.length && mandatory.length > 0)))
      .sort((a, b) => b.score - a.score || a.indices.length - b.indices.length)[0];
    if (!best) return this.fail(`no legal material group for sum ${target}`);
    return this.emit({ indices: best.indices }, `SelectSum target=${target} for ${src}`, src || undefined);
  }

  // ==================== PLACES (18 / 24) / POSITION (19) / SORT (21 / 25) / COUNTERS (22) ====================

  private places(): Decision {
    const pool = this.p.places ?? [];
    const count = Math.max(1, this.p.count ?? 1);
    if (!Array.isArray(pool) || pool.length < count || pool.some(x => !validPlace(x))) {
      return this.fail('invalid native place selection');
    }
    const src = this.activeSourceCode();
    const order = rank(pool, x => {
      const center = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === LOC.MZ) * 30 + center;

      // For Imperion Blaster (无孔炮塔-无效爆破炮手), align with opponent cards / pendulum / backrow columns!
      if (src === C.imperionBlaster && x.location === LOC.MZ && x.sequence < 5) {
        const oppColCards = [...this.oppMz, ...this.oppSz].filter(c => c.sequence === 4 - x.sequence).length;
        return 120 + oppColCards * 25 + center;
      }

      const columnTrap = this.oppSz.some(c => c.sequence === 4 - x.sequence && !face(c));
      const linkCard = Boolean(this.obs.lastIntentCard && isLink(this.obs.lastIntentCard));
      if (x.location === LOC.MZ) {
        // Keep EMZ free from non-Links if Megafleet isn't threatened, or put Links in EMZ
        return Number(x.controller === 0) * 100 + Number(linkCard === (x.sequence >= 5)) * 30 + center;
      }
      return Number(x.controller === 0) * 100 + (columnTrap ? -20 : 10) + center -
        (x.controller === 0 && x.location === LOC.SZ && this.obs.impermColumns.has(x.sequence) ? 250 : 0);
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} zone(s)`);
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p) || this.activeSourceCode();
    if (!this.choices.length) return this.fail('invalid native position');
    const defensePreferred = new Set<number>([
      C.core, C.herz, C.nachster, C.chimera, C.wurm, C.jormungardr, C.imperionBlaster,
      C.heosvarog, C.cyberEternityDragon, C.cyberKirin,
    ]);
    const c = this.p.card ? this.detail(this.p.card) : { code, controller: 0, location: LOC.MZ, sequence: 0 };
    const cardAtk = atk(c);
    const canAttack = this.isOwnTurn() && this.s.turn > 1 && this.s.phase !== MAIN2 && !defensePreferred.has(code);
    let preferred: 1 | 4;
    if (defensePreferred.has(code)) {
      preferred = POS.DEFENSE;
    } else if (code === C.infinity || code === C.cyberdarkEndDragon || code === C.cyberdarknessDragon || code === C.regulus) {
      // Note: Infinity ② can only absorb Attack Position monsters, and Infinity itself has 2500+ ATK
      preferred = POS.ATTACK;
    } else if (this.isTurnOne() || !this.isOwnTurn()) {
      preferred = cardAtk >= 2300 ? POS.ATTACK : POS.DEFENSE;
    } else if (canAttack && cardAtk >= 1800) {
      preferred = POS.ATTACK;
    } else {
      preferred = publicBattlePosition(this.toUtility(c), this.s.cards.map(x => this.toUtility(x)), canAttack, this.oppMz.length === 0);
    }
    const order = preferred === POS.DEFENSE ? [POS.DEFENSE, POS.ATTACK, 8, 2] : [POS.ATTACK, POS.DEFENSE, 8, 2];
    const value = order.find(v => this.choices.some(o => o.value === v)) ?? this.choices[0].value;
    return this.emit({ value }, `Position ${code} -> ${value}`, code);
  }

  private sort(): Decision {
    const cards = (this.p.cards ?? []).map(c => this.detail(c));
    if (!cards.length) return this.fail('native sort has no candidates');
    const src = this.activeSourceCode();
    const order = rank(cards, c => {
      if (this.p.opcode === 25) return this.scoreSelectCard(c, src);
      // Opcode 21: chain order — chain-block key searchers (Herz / Chimera / Core) with mandatory/equip triggers!
      if (c.code === C.chimera || c.code === C.herz || c.code === C.core) return 100;
      if (c.code === C.cyberdarknessDragon || c.code === C.cyberdarkDragon || c.code === C.claw || c.code === C.cannon) return 300;
      return 200;
    });
    return this.emit({ indices: order.map(x => x.index) }, this.p.opcode === 21 ? 'Order simultaneous triggers' : 'Sort cards', src || undefined);
  }

  private counters(): Decision {
    const cards = this.p.cards ?? [];
    const count = this.p.count ?? 0;
    if (!cards.length) return this.fail('invalid counter cards');
    const counts = cards.map(() => 0);
    let rem = count;
    for (let i = 0; i < cards.length && rem > 0; i++) {
      const take = Math.min(rem, cards[i].available ?? rem);
      counts[i] = take;
      rem -= take;
    }
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private flags(): Decision {
    const count = Math.max(1, this.p.count ?? 1);
    const src = this.activeSourceCode();
    if (!this.choices.length) return this.emit({ indices: [0] }, 'Declare default flag');

    const order = rank(this.choices, o => {
      if (this.p.opcode === 140) {
        // Race declaration: DNA Surgery -> Machine (for Chimeratech Fortress); Rebirth Judgment -> Dragon (for Cyberdark Dragon equipping Cyber End) or Machine (for Overload/Regulus)
        if (src === C.dnaSurgery) {
          return o.value === RACE_MACHINE ? 300 : 10;
        }
        if (src === C.rebirthJudgment) {
          const wantMachine = this.myHand.some(x => x.code === C.overloadFusion || x.code === C.regulus)
            && !this.myHand.some(x => x.code === C.cyberdarkImpact || CYBERDARK_TRIO.has(x.code));
          if (wantMachine && o.value === RACE_MACHINE) return 300;
          if (o.value === RACE_DRAGON) return 290;
          if (o.value === RACE_MACHINE) return 250;
        }
        return o.value === RACE_MACHINE ? 200 : (o.value === RACE_DRAGON ? 180 : 10);
      }
      // Attribute declaration (opcode 141)
      return o.value === ATTR_DARK ? 200 : (o.value === ATTR_LIGHT ? 180 : 10);
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare flag for ${src}`, src || undefined);
  }

  private declareCard(): Decision {
    const catalog = this.p.announceCards ?? [];
    const pick = catalog.find(c => c.code === C.ash)?.code ?? catalog[0]?.code ?? GENERIC_CODES.ash;
    return this.emit({ value: pick }, `Declare card ${pick}`, pick);
  }

  answer(): Decision {
    if (this.p.retry || (this.p.player !== undefined && this.p.player !== 0)) {
      return this.fail('invalid prompt owner or native RETRY');
    }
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
        const scissors = this.choices.find(x => x.value === 2) ?? this.choices[0];
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declareCard();
      case 143: {
        const best = this.choices[0];
        if (!best) return this.fail('empty number declaration');
        return this.emit({ value: best.value }, `Declare number ${best.label}`);
      }
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class CyberdarkPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: CyberdarkDeck;
  private readonly observation = new Observation();
  private readonly trace: Trace[] = [];
  private decisions = 0;

  constructor(deck: CyberdarkDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff)))) {
      throw new Error('CyberdarkPilot: expected physical Main, Extra and optional Side Deck passcodes');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard)
      || !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END)
      || !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x))) {
      throw new Error('CyberdarkPilot: invalid visible native state');
    }
    const prompt = state.prompt;
    if (!prompt) return null;
    const view = artworkView(state) as State;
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
    const { turn, machineLock, machineExtraLock, chimeraGyFusionReady, oppSpecialSummons } = this.observation;
    return {
      program: 'cyberdark' as const,
      turn,
      decisions: this.decisions,
      flags: {
        machineLock: machineLock || this.observation.hasSummonOath(C.drei),
        machineExtraLock: machineExtraLock || this.observation.hasSummonOath(C.cyberneticHorizon),
        chimeraGyFusionReady,
      },
      oppSpecialSummons,
      terminals: {
        cyberdarkEndDragon: C.cyberdarkEndDragon,
        cyberdarknessDragon: C.cyberdarknessDragon,
        infinity: C.infinity,
        regulus: C.regulus,
        vimana: C.vimana,
        heosvarog: C.heosvarog,
        fortressDragon: C.fortressDragon,
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}

