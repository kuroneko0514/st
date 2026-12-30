import { CardPolicy } from './SharedCardPolicy.ts';
import type { NativePrompt } from '../NativeDuelClient.ts';
// @ts-ignore The Node test runner requires .ts, which the root tsconfig does not enable.
import { sourceFieldSendable } from '../SourceSelection.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicNegationTargetValue, publicMonsterTargetable,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { DRAW_HAND_TRAPS, drawHandTrapScore, expandFieldFirstSelection, isDrawTax } from './SharedUtilityPolicy.ts';
import type { UtilityCard } from './SharedUtilityPolicy.ts';

export const RDA_CARDS = {
  // Core Red Dragon Archfiend & Resonator Main Deck
  soulResonator: 62991792, // 灵魂共鸣者
  crimsonResonator: 34761841, // 深红共鸣者
  visionResonator: 98396890, // 视界共鸣者
  synkronResonator: 77360173, // 同调克隆共鸣者
  darkResonator: 83445539, // 暗冥共鸣者
  chainResonator: 13764881, // 锁链共鸣者
  boneArchfiend: 25784595, // 白骨恶魔
  powerViceDragon: 19434243, // 强力恶龙
  stoneSweeper: 72323266, // 地缚囚人 石块清扫者
  boulderGolem: 56838842, // 魔块石人
  crimsonKingFlameCrime: 19299793, // 红莲王 炎罪
  obsessiveUvualoop: 98806751, // 执爱之化卢普
  crimsonGaia: 98173209, // 深红狱大地
  crimsonCall: 99398682, // 深红狱呼唤
  resonatorCall: 23008320, // 呼唤共鸣者
  overTuning: 613496, // 过度调和
  redZone: 50056656, // 真红莲区域
  sovereignPulse: 17269895, // 霸者的鸣动
  fiendishChainRda: 92936364, // 红莲魔族之链

  // Core Red Dragon Archfiend Extra Deck
  redRisingDragon: 66141736, // 红莲升龙
  scarredDragonArchfiend: 87451661, // 真红莲魔
  redDragonArchfiend: 70902743, // 红莲魔龙
  scarlightRda: 80666118, // 红莲魔龙·右红痕
  crimsonKing: 67809530, // 红莲王者
  crimsonBladerDragon: 3294539, // 深红剑龙
  hotRdaAbyss: 9753964, // 琰魔龙 红莲魔·渊
  hotRdaBane: 36857073, // 琰魔龙 红莲魔·葬
  redNovaDragon: 97489701, // 真红莲新星龙
  redNovaBurningSoul: 65541655, // 真红莲新星龙-燃烧之魂
  redSupernovaDragon: 99585850, // 真红莲超新星龙
  redHypernovaDragon: 30698243, // 真红莲极超新星龙

  // Centur-Ion Sub-engine
  primera: 15005145, // 重骑士 普莉梅拉
  trudea: 42493140, // 从骑士 特露迪娅
  gargoyle2: 97698279, // 龙骑兵 石像怪2
  standUpCenturion: 41371602, // 起立吧百夫长骑士！
  emblemaOath: 77765207, // 誓言之徽记
  phalanx: 40155014, // 骑士魔防阵
  trueAwakening: 77543769, // 骑士皇爆诞
  auxila: 71858682, // 骑士皇 奥克西拉
  legatia: 15982593, // 骑士皇 雷加蒂娅
  crimsonDragon: 63436931, // 红龙
  cosmicBlazar: 21123811, // 宇宙耀变龙

  // Bystial Sub-engine
  lubellion: 32731036, // 深渊之兽 赫界龙
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  brandedRegained: 34090915, // 复烙印
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳

  // 2026 Synchro & Maestros Sub-engine
  harmonicSaviorDragon: 70088809, // 调和之天救龙
  genexReturnZero: 61775475, // 次世代兵器 还零
  quetzalcoatl: 29053656, // 红龙 魁札尔科亚特尔
  enigmataPackbit: 72444406, // 谜式密码大师·紧缩位压缩员
  malong: 93125329, // 金云兽-马龙
  kuibelt: 87837090, // 带刃龙 柯伊铠带龙
  kusarigama: 4891376, // 锁缚龙 锁镰
  stormDragonBune: 94641726, // 岚忌龙 死风布涅
  chaosAngel: 22850702, // 混沌之双翼

  // Generic Staples & Handtraps
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  maxx: 23434538, // 增殖的G
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  ogre: 59438930, // 幽鬼兔
  veiler: 97268402, // 效果遮蒙者
  droll: 94145021, // 小丑与锁鸟
  skullMeister: 67750322, // 骷髅大王
  imperm: 10045474, // 无限泡影
  lavaGolem: 102380, // 熔岩魔神
  foolishBurial: 81439173, // 愚蠢的埋葬
  cosmicCyclone: 8267140, // 宇宙旋风
  bookOfMoon: 14087893, // 月之书
  blizzard: 51706604, // 雪暴
  deckDevastationVirus: 54974237, // 暗之卡组破坏病毒
  spLittleKnight: 29301450, // S：P小夜骑士
  tyPhon: 93039339, // 灾厄之星 提·丰
} as const;

const C = RDA_CARDS;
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
const TYPE_EFFECT = 0x20;
const TYPE_FUSION = 0x40;
const TYPE_EXTRA = TYPE_FUSION | 0x2000 | 0x800000 | 0x4000000;
const TYPE_TUNER = 0x1000;
const TYPE_SYNCHRO = 0x2000;
const TYPE_LINK = 0x4000000;
const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;

const RESONATORS = new Set<number>([
  C.soulResonator, C.crimsonResonator, C.visionResonator,
  C.synkronResonator, C.darkResonator, C.chainResonator,
]);

const RDA_NAMED_SYNCHROS = new Set<number>([
  C.redDragonArchfiend, C.scarredDragonArchfiend, C.scarlightRda,
  C.crimsonKing, C.hotRdaAbyss, C.hotRdaBane,
  C.redNovaDragon, C.redNovaBurningSoul, C.redSupernovaDragon, C.redHypernovaDragon,
]);

const DARK_DRAGON_SYNCHROS = new Set<number>([
  C.redRisingDragon, C.scarredDragonArchfiend, C.redDragonArchfiend, C.scarlightRda,
  C.crimsonKing, C.crimsonBladerDragon, C.hotRdaAbyss, C.hotRdaBane,
  C.redNovaDragon, C.redNovaBurningSoul, C.redSupernovaDragon, C.redHypernovaDragon,
  C.disPater, C.quetzalcoatl, C.kuibelt, C.kusarigama, C.stormDragonBune, C.auxila,
]);

const DARK_SYNCHROS = new Set<number>([
  ...DARK_DRAGON_SYNCHROS,
  C.genexReturnZero, C.chaosAngel,
]);

const CENTURION_MONSTERS = new Set<number>([
  C.primera, C.trudea, C.gargoyle2, C.auxila, C.legatia,
]);

const CENTURION_SPELLS_TRAPS = new Set<number>([
  C.standUpCenturion, C.emblemaOath, C.phalanx, C.trueAwakening,
]);

const BOSS_MONSTERS = new Set<number>([
  C.redHypernovaDragon, C.redSupernovaDragon, C.redNovaBurningSoul, C.redNovaDragon,
  C.cosmicBlazar, C.hotRdaAbyss, C.disPater, C.genexReturnZero, C.quetzalcoatl,
  C.stormDragonBune, C.chaosAngel, C.kusarigama, C.crimsonKing, C.auxila, C.legatia,
  C.hotRdaBane, C.scarlightRda, C.tyPhon,
]);

const EXTRA_NON_MATERIAL_UNSELECT = new Set<number>([
  C.harmonicSaviorDragon, C.fiendishChainRda, C.stormDragonBune, C.darkResonator,
]);

const STATIC_LEVELS: Readonly<Record<number, number>> = {
  [C.soulResonator]: 3, [C.crimsonResonator]: 2, [C.visionResonator]: 2,
  [C.synkronResonator]: 1, [C.darkResonator]: 3, [C.chainResonator]: 1,
  [C.boneArchfiend]: 4, [C.powerViceDragon]: 5, [C.stoneSweeper]: 5,
  [C.boulderGolem]: 5, [C.crimsonKingFlameCrime]: 3, [C.obsessiveUvualoop]: 4,
  [C.primera]: 4, [C.trudea]: 4, [C.gargoyle2]: 8,
  [C.lubellion]: 8, [C.magnamhut]: 6, [C.druiswurm]: 6,
  [C.harmonicSaviorDragon]: 7,
  [C.ash]: 3, [C.maxx]: 2, [C.fuwalos]: 4, [C.ogre]: 3, [C.veiler]: 1,
  [C.droll]: 1, [C.skullMeister]: 4, [C.lavaGolem]: 8,
  [C.redRisingDragon]: 6, [C.scarredDragonArchfiend]: 8, [C.redDragonArchfiend]: 8,
  [C.scarlightRda]: 8, [C.crimsonKing]: 8, [C.crimsonBladerDragon]: 7,
  [C.hotRdaAbyss]: 9, [C.hotRdaBane]: 10, [C.redNovaDragon]: 12,
  [C.redNovaBurningSoul]: 12, [C.redSupernovaDragon]: 12, [C.redHypernovaDragon]: 12,
  [C.auxila]: 12, [C.legatia]: 12, [C.crimsonDragon]: 12, [C.cosmicBlazar]: 12,
  [C.disPater]: 10, [C.genexReturnZero]: 10, [C.quetzalcoatl]: 12,
  [C.enigmataPackbit]: 8, [C.malong]: 6, [C.kuibelt]: 7, [C.kusarigama]: 7,
  [C.stormDragonBune]: 11, [C.chaosAngel]: 10, [C.tyPhon]: 12,
};

const STATIC_ATTRS: Readonly<Record<number, number>> = {
  [C.soulResonator]: 0x4, [C.crimsonResonator]: ATTR_DARK, [C.visionResonator]: ATTR_DARK,
  [C.synkronResonator]: ATTR_DARK, [C.darkResonator]: ATTR_DARK, [C.chainResonator]: ATTR_LIGHT,
  [C.boneArchfiend]: ATTR_DARK, [C.powerViceDragon]: ATTR_DARK, [C.stoneSweeper]: ATTR_DARK,
  [C.boulderGolem]: ATTR_DARK, [C.crimsonKingFlameCrime]: 0x4, [C.obsessiveUvualoop]: 0x1,
  [C.primera]: ATTR_LIGHT, [C.trudea]: ATTR_DARK, [C.gargoyle2]: ATTR_DARK,
  [C.lubellion]: ATTR_LIGHT, [C.magnamhut]: ATTR_DARK, [C.druiswurm]: ATTR_DARK,
  [C.harmonicSaviorDragon]: ATTR_DARK,
  [C.ash]: 0x4, [C.maxx]: 0x1, [C.fuwalos]: 0x8, [C.ogre]: ATTR_LIGHT,
  [C.veiler]: ATTR_LIGHT, [C.droll]: 0x8, [C.skullMeister]: ATTR_DARK, [C.lavaGolem]: 0x4,
  [C.redRisingDragon]: ATTR_DARK, [C.scarredDragonArchfiend]: ATTR_DARK, [C.redDragonArchfiend]: ATTR_DARK,
  [C.scarlightRda]: ATTR_DARK, [C.crimsonKing]: ATTR_DARK, [C.crimsonBladerDragon]: ATTR_DARK,
  [C.hotRdaAbyss]: ATTR_DARK, [C.hotRdaBane]: ATTR_DARK, [C.redNovaDragon]: ATTR_DARK,
  [C.redNovaBurningSoul]: ATTR_DARK, [C.redSupernovaDragon]: ATTR_DARK, [C.redHypernovaDragon]: ATTR_DARK,
  [C.auxila]: ATTR_DARK, [C.legatia]: ATTR_LIGHT, [C.crimsonDragon]: ATTR_LIGHT, [C.cosmicBlazar]: 0x8,
  [C.disPater]: ATTR_DARK, [C.genexReturnZero]: ATTR_DARK, [C.quetzalcoatl]: ATTR_DARK,
  [C.enigmataPackbit]: 0x2, [C.malong]: ATTR_LIGHT, [C.kuibelt]: ATTR_DARK, [C.kusarigama]: ATTR_DARK,
  [C.stormDragonBune]: ATTR_DARK, [C.chaosAngel]: ATTR_DARK, [C.spLittleKnight]: ATTR_DARK, [C.tyPhon]: ATTR_DARK,
};

export interface RdaDeck {
  main: number[];
  extra: number[];
  side?: number[];
}

export interface RdaCard extends GuardrailCard {
  attribute?: number;
  race?: number;
  baseDefense?: number;
  parameter?: number;
  tribute?: number;
  equipped?: boolean;
  equipTarget?: PublicTarget | null;
  equippedTo?: PublicTarget | null;
  renamed?: boolean;
  alias?: number;
  available?: number;
  forced?: boolean;
  description?: number;
  status?: number;
  destructible?: boolean;
  direct?: boolean;
  targetable?: boolean;
}

export interface RdaPlace {
  controller: number;
  location: number;
  sequence: number;
}

export interface RdaChoice {
  value: number;
  label: string;
  card?: RdaCard;
  descriptionId?: number;
}

export interface RdaPrompt extends GuardrailPrompt {
  choices?: RdaChoice[];
  cards?: RdaCard[];
  selected?: RdaCard[];
  mandatory?: RdaCard[];
  places?: RdaPlace[];
  count?: number;
  min?: number;
  max?: number;
  target?: number;
  mode?: number;
  hint?: number;
  forced?: boolean;
  announceCards?: RdaCard[];
  card?: RdaCard;
}

export interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: [number, number];
  cards: RdaCard[];
  counts?: unknown[];
  prompt?: RdaPrompt | null;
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
  solved?: boolean;
  targets?: PublicTarget[];
  impermColumn?: number;
  impermHint?: boolean;
}

interface EffectSource {
  code: number;
  card?: RdaPlace;
  desc: number;
}

interface Trace {
  code?: number;
  reason: string;
  turn: number;
  opcode: number;
}

function integer(v: unknown, min = -Infinity, max = Infinity): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

function validCard(c: unknown): c is RdaCard {
  if (!c || typeof c !== 'object') return false;
  const x = c as Partial<RdaCard>;
  return integer(x.code, 0) && integer(x.controller, 0, 1) && integer(x.location, 0) && integer(x.sequence, 0);
}

function validPlace(p: unknown): p is RdaPlace {
  if (!p || typeof p !== 'object') return false;
  const x = p as Partial<RdaPlace>;
  return integer(x.controller, 0, 1) && integer(x.location, 0) && integer(x.sequence, 0);
}

function face(c: RdaCard): boolean {
  return ((c.position ?? POS.FACE_UP) & POS.FACE_UP) !== 0;
}

const STATIC_ATK: Readonly<Record<number, number>> = {
  [C.soulResonator]: 500, [C.crimsonResonator]: 800, [C.visionResonator]: 400,
  [C.synkronResonator]: 100, [C.darkResonator]: 1300, [C.chainResonator]: 100,
  [C.boneArchfiend]: 1800, [C.powerViceDragon]: 2000, [C.stoneSweeper]: 1600,
  [C.boulderGolem]: 2100, [C.crimsonKingFlameCrime]: 1700, [C.obsessiveUvualoop]: 1200,
  [C.primera]: 1600, [C.trudea]: 1000, [C.gargoyle2]: 2000,
  [C.lubellion]: 2500, [C.magnamhut]: 2500, [C.druiswurm]: 2500,
  [C.harmonicSaviorDragon]: 2500,
  [C.ash]: 0, [C.maxx]: 500, [C.fuwalos]: 100, [C.ogre]: 0, [C.veiler]: 0,
  [C.droll]: 0, [C.skullMeister]: 1700, [C.lavaGolem]: 3000,
  [C.redRisingDragon]: 2100, [C.scarredDragonArchfiend]: 3000, [C.redDragonArchfiend]: 3000,
  [C.scarlightRda]: 3000, [C.crimsonKing]: 3000, [C.crimsonBladerDragon]: 2400,
  [C.hotRdaAbyss]: 3200, [C.hotRdaBane]: 3500, [C.redNovaDragon]: 3500,
  [C.redNovaBurningSoul]: 3500, [C.redSupernovaDragon]: 4000, [C.redHypernovaDragon]: 4500,
  [C.auxila]: 3000, [C.legatia]: 3500, [C.crimsonDragon]: 0, [C.cosmicBlazar]: 4000,
  [C.disPater]: 3500, [C.genexReturnZero]: 3100, [C.quetzalcoatl]: 3000,
  [C.enigmataPackbit]: 2900, [C.malong]: 2200, [C.kuibelt]: 2500, [C.kusarigama]: 2800,
  [C.stormDragonBune]: 3000, [C.chaosAngel]: 3500, [C.spLittleKnight]: 1600, [C.tyPhon]: 2900,
};

function atk(c: RdaCard): number {
  return Math.max(0, c.attack ?? c.baseAttack ?? STATIC_ATK[c.code] ?? 0);
}

function defVal(c: RdaCard): number {
  return Math.max(0, c.defense ?? c.baseDefense ?? 0);
}

function lv(c: RdaCard): number {
  const raw = c.level ?? 0;
  if (raw > 0) return raw & 0xff;
  return STATIC_LEVELS[c.code] ?? 0;
}

function attrOf(c: RdaCard): number {
  return c.attribute || STATIC_ATTRS[c.code] || 0;
}

function isTuner(c: RdaCard): boolean {
  if ((c.type ?? 0) & TYPE_TUNER) return true;
  return RESONATORS.has(c.code) || c.code === C.primera || c.code === C.ash || c.code === C.ogre
    || c.code === C.veiler || c.code === C.harmonicSaviorDragon || c.code === C.obsessiveUvualoop
    || c.code === C.kusarigama || c.code === C.malong;
}

function isSynchro(c: RdaCard): boolean {
  return ((c.type ?? 0) & TYPE_SYNCHRO) !== 0 || DARK_SYNCHROS.has(c.code)
    || c.code === C.legatia || c.code === C.crimsonDragon || c.code === C.cosmicBlazar
    || c.code === C.enigmataPackbit || c.code === C.malong;
}

function isMonster(c: RdaCard): boolean {
  return ((c.type ?? 0) & TYPE_MONSTER) !== 0 || c.location === LOC.MZ || (c.code in STATIC_LEVELS);
}

function sameSlot(a: { controller: number; location: number; sequence: number },
  b: { controller: number; location: number; sequence: number }): boolean {
  return a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
}

const slot = (c: RdaPlace) => `${c.controller}:${c.location}:${c.sequence}`;
const disabled = (c: RdaCard) => !!(c.disabled || (c.status ?? 0) & 1);
const equippedReflectors = new Set([18377261, 54862960, 6327734]);
const rdaName = (c: RdaCard) => c.code === C.redDragonArchfiend || c.renamed === true && c.alias === C.redDragonArchfiend ||
  !disabled(c) && (c.code === C.scarredDragonArchfiend || c.code === C.scarlightRda);
const mainColumn = (c: RdaPlace) => c.controller === 0 ? c.sequence : 4 - c.sequence;
const effectIndex = (code: number, desc: number) => Math.floor(desc / 16) === code ? desc % 16 : -1;
const choiceDescription = (choice: RdaChoice) => choice.descriptionId ?? choice.card?.description ?? 0;

function rank<T>(items: readonly T[], score: (item: T, index: number) => number): Array<{ item: T; index: number; score: number }> {
  return items
    .map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function choiceKind(o: RdaChoice): 'summon' | 'spsummon' | 'activate' | 'mset' | 'sset' | 'reposition' | 'attack' | 'battle' | 'main2' | 'end' | 'pass' | 'other' {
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
  resolving?: ChainEntry;
  pendingActivation?: EffectSource;
  spFirstTarget?: RdaCard;
  lastIntentCode = 0;
  lastIntentCard: RdaCard | null = null;
  lastAttacker: RdaCard | null = null;
  darkSynchroLock = false;
  darkDragonSynchroLock = false;
  synchroLock = false;
  fusionSynchroLock = false;
  harmonicLockThrough = 0;
  quetzalcoatlLock = false;
  readonly impermColumns = new Set<number>();
  readonly setBackrow = new Set<string>();
  readonly equips = new Map<string, PublicTarget>();
  enemyAttack?: { attacker: PublicTarget; target?: PublicTarget };
  directLock = false;
  enemyTaxes = new Set<number>();
  ownTaxes = new Set<number>();
  attacked = new Set<string>();
  declinedAttacks = new Set<string>();
  specialSummoned = new Set<string>();
  extraSummoned = new Set<string>();
  boneTarget?: RdaCard;
  oppSpecialSummons = 0;
  hint = 0;
  ownNormalSummons = 0;
  usedCardTurns = new Set<string>();
  ownUsedChainThisChain = new Set<number>();

  observe(state: State, history: readonly NativeMessage[]): void {
    if (history.length < this.processed || state.turn < this.turn)
      throw new Error('RedDragonArchfiendPilot: native history or turn rewound');
    const batch = history.slice(this.processed);
    const start = state.turn - batch.filter(m => m.opcode === 40).length;
    if (start < this.turn) throw new Error('RedDragonArchfiendPilot: inconsistent native turn changes');
    if (start !== this.turn) this.resetTurn(start);
    this.processed = history.length;
    for (const msg of batch) {
      const byte = (offset: number) => Number.parseInt(msg.raw.slice(offset * 2, offset * 2 + 2), 16);
      const address = (offset: number) => ({ controller: byte(offset), location: byte(offset + 1), sequence: byte(offset + 2) });
      if ((msg.opcode === 60 || msg.opcode === 62) && msg.raw.length >= 18) {
        const where = slot(address(5));
        this.attacked.delete(where);
        this.declinedAttacks.delete(where);
        if (msg.opcode === 62) this.specialSummoned.add(where);
        else this.specialSummoned.delete(where);
      }
      if (msg.opcode === 50 && msg.raw.length >= 34 && byte(6) === LOC.MZ) {
        const from = slot(address(5)), to = slot(address(9));
        if (from !== to) {
          if (this.specialSummoned.delete(from) && byte(10) === LOC.MZ) this.specialSummoned.add(to);
          if (this.extraSummoned.delete(from) && byte(10) === LOC.MZ) this.extraSummoned.add(to);
          this.attacked.delete(from);
          this.declinedAttacks.clear();
        }
      }
      const word = (at: number) => (byte(at) | byte(at + 1) << 8 | byte(at + 2) << 16 | byte(at + 3) << 24) >>> 0;
      if (msg.opcode === 50 && msg.raw.length === 34) {
        const from = address(5), to = address(9);
        if (!sameSlot(from, to)) {
          this.setBackrow.delete(slot(from));
          this.equips.delete(slot(from));
          for (const [equip, target] of this.equips) if (sameSlot(from, target)) this.equips.delete(equip);
        }
        if (to.location === LOC.SZ && byte(12) & 10) this.setBackrow.add(slot(to));
      }
      if (msg.opcode === 54 && msg.raw.length >= 18 && byte(6) === LOC.SZ)
        this.setBackrow.add(slot(address(5)));
      if (msg.opcode === 93 && msg.raw.length === 18) this.equips.set(slot(address(1)), address(5));
      if (msg.opcode === 95 && msg.raw.length === 10) this.equips.delete(slot(address(1)));
      if (msg.opcode === 110 && msg.raw.length === 18) {
        if (byte(1) === 0) this.attacked.add(slot(address(1)));
        else this.enemyAttack = { attacker: address(1), target: byte(6) ? address(5) : undefined };
      }
      if ([41, 113, 114].includes(msg.opcode)) this.enemyAttack = undefined;
      if (msg.opcode === 83) {
        if (msg.raw.length < 4 || byte(0) !== 83 || msg.raw.length !== 4 + 8 * byte(1))
          throw Error('RedDragonArchfiendPilot: malformed native BECOME_TARGET');
        const link = this.resolving ?? this.chain.at(-1);
        for (let at = 2; at < msg.raw.length / 2; at += 4) {
          const target = address(at);
          if (target.controller > 1) throw Error('RedDragonArchfiendPilot: invalid target controller');
          if (link && !link.solved && !link.targets?.some(t => sameSlot(t, target))) (link.targets ??= []).push(target);
        }
      }
      if (msg.opcode === 2 && msg.raw.length === 14 && byte(1) === 3) this.hint = word(3);
      if ([10, 11, 12, 13, 14, 16, 74].includes(msg.opcode)) this.hint = 0;
      if (msg.opcode === 2 && msg.raw.length === 14 && byte(1) === 11) {
        const trap = this.resolving;
        if (trap?.code === C.imperm && !trap.negated && trap.location === LOC.SZ &&
            trap.sequence < 5 && word(3) === 1 << (8 + trap.sequence)) {
          trap.impermColumn = mainColumn(trap);
          trap.impermHint = true;
        }
      }
      for (const ev of parseNativeMessages([msg])) {
        if (ev.kind === 'new_turn') {
          this.resetTurn(this.turn + 1);
        } else if (ev.kind === 'chaining') {
          const entry: ChainEntry = {
            code: ev.code,
            controller: ev.controller,
            location: ev.location,
            sequence: ev.sequence,
            desc: ev.desc,
            chainIndex: ev.chainIndex,
            ...(ev.code === C.imperm && ev.location === LOC.SZ && ev.sequence < 5 &&
              this.setBackrow.has(slot(ev)) ? { impermColumn: mainColumn(ev) } : {}),
          };
          this.chain.push(entry);
          if (ev.controller === 0) {
            const pending = this.pendingActivation;
            if (pending?.code === ev.code && (!pending.desc || !ev.desc || pending.desc === ev.desc) &&
                (!pending.card || pending.card.location === LOC.HAND || sameSlot(pending.card, ev))) {
              this.pendingActivation = undefined;
            }
            this.ownUsedChainThisChain.add(ev.code);
            this.usedCardTurns.add(`${ev.code}:${ev.desc}`);
            this.updateLocks();
          }
        } else if (ev.kind === 'chain_solving') {
          this.resolving = this.chain.find(c => c.chainIndex === ev.chainIndex);
        } else if (ev.kind === 'chain_solved') {
          const hit = this.chain.find(c => c.chainIndex === ev.chainIndex);
          if (hit) {
            hit.solved = true;
            const disabledTarget = hit.controller === 0 && hit.targets?.some(target =>
              state.cards.some(c => sameSlot(c, target) && face(c) && disabled(c)));
            if (!hit.negated && hit.impermColumn !== undefined && (hit.impermHint || disabledTarget))
              this.impermColumns.add(hit.impermColumn);
            if (!hit.negated && hit.controller === 0 && hit.code === C.harmonicSaviorDragon &&
                effectIndex(hit.code, hit.desc) === 0) {
              const turnPlayer = (state.turn - this.turn) % 2 === 0 ? state.turnPlayer : 1 - state.turnPlayer;
              this.harmonicLockThrough = Math.max(this.harmonicLockThrough, this.turn + (turnPlayer === 0 ? 2 : 1));
            }
            if (!hit.negated && hit.controller === 0 && hit.code === C.quetzalcoatl && effectIndex(hit.code, hit.desc) === 0)
              this.quetzalcoatlLock = true;
            if (!hit.negated && isDrawTax(hit.code)) (hit.controller === 1 ? this.enemyTaxes : this.ownTaxes).add(hit.code);
            if (!hit.negated && hit.controller === 0 && hit.code === C.spLittleKnight && effectIndex(hit.code, hit.desc) === 0)
              this.directLock = true;
          }
          if (this.resolving?.chainIndex === ev.chainIndex) this.resolving = undefined;
        } else if (ev.kind === 'chain_negated') {
          const hit = this.chain.find(c => c.chainIndex === ev.chainIndex);
          if (hit) {
            hit.negated = true;
            if (msg.opcode === 75 && hit.controller === 0) {
              this.usedCardTurns.delete(`${hit.code}:${hit.desc}`);
              this.updateLocks();
            }
          }
        } else if (ev.kind === 'chain_end') {
          this.chain = [];
          this.resolving = this.pendingActivation = this.spFirstTarget = undefined;
          this.lastIntentCode = 0;
          this.boneTarget = undefined;
          this.ownUsedChainThisChain.clear();
        } else if (ev.kind === 'sp_summoning') {
          // Includes the core's nine-byte address form and each member of a summon batch.
          if (ev.controller === 1) this.oppSpecialSummons++;
          else if ((state.cards.find(c => c.code === ev.code && sameSlot(c, address(5)))?.type ?? 0) & TYPE_EXTRA ||
            isSynchro({ ...address(5), code: ev.code }) || ev.code === C.spLittleKnight || ev.code === C.tyPhon)
            this.extraSummoned.add(slot(address(5)));
        } else if (ev.kind === 'move') {
          if (ev.newController === 0 && ev.newLocation === LOC.MZ && (ev.reason & 0x40000) !== 0) {
            this.ownNormalSummons++;
          }
        }
      }
    }
  }

  private updateLocks() {
    const used = (code: number, i: number) => this.usedCardTurns.has(`${code}:${code * 16 + i}`);
    this.darkDragonSynchroLock = used(C.crimsonResonator, 0) || used(C.crimsonResonator, 1) ||
      used(C.redRisingDragon, 0) || used(C.boneArchfiend, 0);
    this.darkSynchroLock = this.darkDragonSynchroLock || used(C.soulResonator, 0) || used(C.powerViceDragon, 1) ||
      used(C.overTuning, 0);
    this.synchroLock = used(C.darkResonator, 0);
    this.fusionSynchroLock = used(C.stoneSweeper, 0) || used(C.stoneSweeper, 1);
  }

  private resetTurn(turn: number): void {
    this.turn = turn;
    this.chain = [];
    this.resolving = this.pendingActivation = this.spFirstTarget = undefined;
    this.lastIntentCode = 0;
    this.lastIntentCard = null;
    this.lastAttacker = null;
    this.darkSynchroLock = false;
    this.darkDragonSynchroLock = false;
    this.synchroLock = false;
    this.fusionSynchroLock = false;
    this.directLock = this.quetzalcoatlLock = false;
    this.impermColumns.clear();
    this.enemyAttack = undefined;
    this.boneTarget = undefined;
    this.enemyTaxes.clear();
    this.ownTaxes.clear();
    this.attacked.clear();
    this.declinedAttacks.clear();
    this.oppSpecialSummons = 0;
    this.hint = 0;
    this.ownNormalSummons = 0;
    this.usedCardTurns.clear();
    this.ownUsedChainThisChain.clear();
  }
}

class Policy {
  private readonly s: State;
  private readonly p: RdaPrompt;
  private readonly obs: Observation;
  private readonly deck: RdaDeck;

  private readonly myHand: RdaCard[];
  private readonly myMz: RdaCard[];
  private readonly mySz: RdaCard[];
  private readonly myGy: RdaCard[];
  private readonly myBanished: RdaCard[];
  private readonly myExtra: RdaCard[];
  private readonly oppMz: RdaCard[];
  private readonly oppSz: RdaCard[];
  private readonly oppGy: RdaCard[];
  private readonly oppBanished: RdaCard[];
  private readonly choices: RdaChoice[];
  private readonly pool: RdaCard[];

  constructor(state: State, prompt: RdaPrompt, obs: Observation, deck: RdaDeck) {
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
    this.oppBanished = state.cards.filter(c => c.controller === 1 && c.location === LOC.BANISHED);
    this.choices = prompt.choices ?? [];
    this.pool = prompt.cards ?? [];
  }

  private detail(c: RdaCard): RdaCard {
    return this.s.cards.find(x => sameSlot(x, c) && (!c.code || x.code === c.code)) ?? c;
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
    throw new Error(`RedDragonArchfiendPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.s.turn}, phase=${this.s.phase})`);
  }

  private hasFieldRdaOrMentionedSynchro(): boolean {
    return this.myMz.some(c => face(c) && (
      c.code === C.redDragonArchfiend || c.code === C.scarredDragonArchfiend || c.code === C.scarlightRda
      || c.code === C.crimsonKing || c.code === C.redNovaDragon || c.code === C.redNovaBurningSoul
      || c.code === C.redSupernovaDragon || c.code === C.redHypernovaDragon
    ));
  }

  private hasFieldSynchro(): boolean {
    return this.myMz.some(c => face(c) && isSynchro(c));
  }

  private hasCenturionInDeck(): boolean {
    return this.deck.main.some(c => CENTURION_MONSTERS.has(c) || CENTURION_SPELLS_TRAPS.has(c));
  }

  private hasExtraCard(code: number): boolean {
    return this.myExtra.some(c => c.code === code);
  }

  private myMzBossCount(): number {
    return this.myMz.filter(c => face(c) && !disabled(c) && BOSS_MONSTERS.has(c.code)).length;
  }

  private oppFaceMonsters(): RdaCard[] {
    return this.oppMz.filter(face);
  }

  private oppThreatCards(): RdaCard[] {
    return [...this.oppMz, ...this.oppSz];
  }

  private chainTop(): ChainEntry | undefined {
    return this.obs.chain.findLast(c => !c.negated && !c.solved);
  }

  private oppChainTop(): ChainEntry | undefined {
    const top = this.chainTop();
    return top && top.controller === 1 ? top : undefined;
  }

  private activeSource(): EffectSource {
    const direct = resolvePromptCardCode(this.p);
    const card = this.p.card;
    const fromLink = (link?: ChainEntry): EffectSource | undefined =>
      link && { code: link.code, desc: link.desc, card: link };
    const matches = (source: EffectSource) => (!direct || source.code === direct) &&
      (!card || !source.card || sameSlot(card, source.card));
    const source = [fromLink(this.obs.resolving), this.obs.pendingActivation, fromLink(this.chainTop())]
      .find(e => e && matches(e));
    const code = direct || source?.code || this.obs.lastIntentCode;
    const desc = [this.p.description, card?.description].find(d => d !== undefined && effectIndex(code, d) >= 0);
    return { code, card: card ?? source?.card, desc: desc ?? source?.desc ?? 0 };
  }

  private activeSourceCode(): number {
    return this.activeSource().code;
  }

  private rememberActivation(code: number, desc: number, card?: RdaPlace): void {
    this.obs.pendingActivation = { code, desc, card };
    if (code === C.spLittleKnight) this.obs.spFirstTarget = undefined;
  }

  private rememberChoice(choice: RdaChoice, card: RdaCard | null): void {
    const activation = this.p.opcode === 16 || choiceKind(choice) === 'activate';
    this.obs.lastIntentCode = activation ? 0 : card?.code ?? 0;
    this.obs.lastIntentCard = card;
    this.obs.pendingActivation = undefined;
    if (card && activation) this.rememberActivation(card.code, choiceDescription(choice), card);
  }

  private get free() { return 5 - this.myMz.filter(c => c.sequence < 5).length; }

  private sealed(c: RdaPlace) {
    return c.location === LOC.SZ && c.sequence < 5 && this.obs.impermColumns.has(mainColumn(c));
  }

  private liveGaia() {
    return this.mySz.some(c => c.code === C.crimsonGaia && face(c) && !disabled(c));
  }

  private legalExtra(c: RdaCard) {
    if (this.obs.quetzalcoatlLock) return false;
    if (this.obs.darkDragonSynchroLock) return DARK_DRAGON_SYNCHROS.has(c.code);
    if (this.obs.darkSynchroLock) return isSynchro(c) && attrOf(c) === ATTR_DARK;
    if (this.obs.synchroLock) return isSynchro(c);
    return !this.obs.fusionSynchroLock || isSynchro(c) || !!((c.type ?? 0) & TYPE_FUSION);
  }

  private crimsonTargetValue(c: RdaCard) {
    if (!face(c) || c.code === C.crimsonDragon || !isSynchro(c) || lv(c) < 7 || c.targetable === false ||
      !publicMonsterTargetable(this.toUtility(c), { cards: this.s.cards })) return 0;
    return Math.max(0, ...this.myExtra.filter(x => x.code !== C.crimsonDragon && lv(x) === lv(c) && this.legalExtra(x) &&
      (x.race === 0x2000 || DARK_DRAGON_SYNCHROS.has(x.code) ||
       x.code === C.cosmicBlazar || x.code === C.malong))
      .map(x => this.scoreIdleSpecialSummon(x)));
  }

  private boneCost(c: RdaCard, source?: RdaPlace) {
    if (c.controller !== 0 || source && sameSlot(c, source) || BOSS_MONSTERS.has(c.code) ||
      !this.free && (c.location !== LOC.MZ || c.sequence >= 5)) return -Infinity;
    if (c.location === LOC.HAND) return c.code === C.visionResonator ? 175 :
      c.code === C.soulResonator || GENERIC_HANDTRAPS.has(c.code) ? 40 : 110;
    if (c.location === LOC.SZ) return c.code === C.crimsonGaia || c.code === C.redZone ||
      c.code === C.standUpCenturion ? -Infinity : 60;
    if (c.location !== LOC.MZ || c.code === C.redDragonArchfiend && this.mySz.some(x => x.code === C.redZone)) return -Infinity;
    return (c.code === C.visionResonator ? 85 : 48) - Number(isTuner(c)) * 38 - atk(c) / 100;
  }

  private synchroPairValue(cards: RdaCard[], centurion = false) {
    let best = 0;
    const materials = cards.filter(c => face(c) && lv(c) > 0);
    const extra = this.myExtra.filter(c => this.legalExtra(c) && isSynchro(c));
    for (let mask = 1; mask < 1 << materials.length; mask++) {
      const group = materials.filter((_, i) => mask & 1 << i);
      const tuners = group.filter(isTuner), nonTuners = group.filter(c => !isTuner(c));
      if (!tuners.length || !nonTuners.length || centurion && !group.some(c => CENTURION_MONSTERS.has(c.code))) continue;
      const level = group.reduce((sum, c) => sum + lv(c), 0);
      for (const result of extra.filter(c => lv(c) === level)) {
        const [t] = tuners, [m] = nonTuners;
        const synchroDragon = (c: RdaCard) => isSynchro(c) && DARK_DRAGON_SYNCHROS.has(c.code);
        const singleNonTuner = nonTuners.length === 1;
        if (result.code === C.redNovaDragon ? tuners.length !== 2 || !singleNonTuner || !rdaName(m) :
            result.code === C.redSupernovaDragon ? tuners.length !== 3 || !nonTuners.every(isSynchro) :
            result.code === C.cosmicBlazar ? tuners.length !== 1 || !isSynchro(t) || nonTuners.length < 2 || !nonTuners.every(isSynchro) :
            [C.redNovaBurningSoul, C.redHypernovaDragon].some(code => code === result.code) || tuners.length !== 1) continue;
        if (result.code === C.redRisingDragon && (!RESONATORS.has(t.code) || !singleNonTuner) ||
            result.code === C.hotRdaAbyss && (!singleNonTuner || !synchroDragon(m)) ||
            result.code === C.disPater && !nonTuners.every(c => c.race === 0x2000 || synchroDragon(c)) ||
            result.code === C.auxila && !group.some(c => CENTURION_MONSTERS.has(c.code))) continue;
        const cost = group.reduce((sum, c) => sum + (BOSS_MONSTERS.has(c.code) ? 45 : 0), 0) + (group.length - 2) * 8;
        best = Math.max(best, this.scoreIdleSpecialSummon(result) - cost);
      }
    }
    return best;
  }

  private levelPlan(target: RdaCard, change: number) {
    if (lv(target) + change < 1) return -Infinity;
    return this.synchroPairValue(this.myMz.map(c => sameSlot(c, target) ? { ...c, level: lv(c) + change } : c));
  }

  private boneLevelWorth() {
    const baseline = this.synchroPairValue(this.myMz);
    return this.myMz.some(c => face(c) && lv(c) > 0 && Math.max(this.levelPlan(c, 1), this.levelPlan(c, -1)) > baseline);
  }

  private scarredWorth() {
    if (!this.hasExtraCard(C.redDragonArchfiend) || !this.legalExtra({ code: C.redDragonArchfiend, controller: 0, location: LOC.EXTRA, sequence: 0 })) return false;
    const protection = this.myGy.some(x => x.code === C.soulResonator);
    const casualties = this.myMz.filter(c => c.code !== C.redDragonArchfiend && BOSS_MONSTERS.has(c.code) &&
      !this.obs.attacked.has(slot(c)));
    if (casualties.length > Number(protection)) {
      const rateFutureSynchro = this.myMz.some(c => face(c) && isTuner(c) && this.myExtra.some(x =>
        this.legalExtra(x) && DARK_DRAGON_SYNCHROS.has(x.code) && lv(x) === 8 + lv(c)));
      if (this.isOwnTurn() && !rateFutureSynchro && !(this.s.phase === MAIN1 && this.canLethalNow())) return false;
    }
    return true;
  }

  private scarlightWorth(source: RdaCard) {
    const victims = [...this.myMz, ...this.oppMz].filter(c => !sameSlot(c, source) && face(c) &&
      c.destructible !== false && atk(c) <= atk(source) &&
      (c.type === undefined ? c.code in STATIC_LEVELS || isSynchro(c) : c.type & TYPE_EFFECT) &&
      (this.obs.specialSummoned.has(slot(c)) || isSynchro(c) || !!((c.type ?? 0) & TYPE_EXTRA)));
    const loss = victims.filter(c => c.controller === 0)
      .reduce((sum, c) => sum + (BOSS_MONSTERS.has(c.code) ? 150 : 25 + atk(c) / 100), 0);
    const gain = victims.filter(c => c.controller === 1).reduce((sum, c) => sum +
      Math.max(15, publicFieldRemovalValue(this.toUtility(c), undefined, { mode: 'destroy', targeted: false })), 0);
    if (victims.length && victims.length * 500 >= this.s.lp[1]) return 250;
    return gain + victims.length * 5 > loss + 25 ? 131 : -80;
  }

  private taxCost(loc: number) {
    const taxes = this.obs.enemyTaxes;
    return Number(taxes.has(C.maxx)) + Number((loc === LOC.DECK || loc === LOC.EXTRA) && taxes.has(DRAW_HAND_TRAPS.fuwalos)) +
      Number(loc === LOC.HAND && taxes.has(DRAW_HAND_TRAPS.purulia)) +
      Number((loc === LOC.GY || loc === LOC.BANISHED) && taxes.has(DRAW_HAND_TRAPS.nyalus));
  }

  private fundedBoard() {
    return this.myMz.some(c => face(c) && !disabled(c) && BOSS_MONSTERS.has(c.code)) ||
      this.mySz.some(c => c.code === C.redZone && !this.sealed(c)) &&
        (this.hasFieldRdaOrMentionedSynchro() || this.myGy.some(c => DARK_DRAGON_SYNCHROS.has(c.code))) ||
      this.liveCenturionField() && this.mySz.some(c => CENTURION_MONSTERS.has(c.code) && face(c) && !this.sealed(c));
  }

  private taxScore(score: number, loc: number, further = 0) {
    const draws = this.taxCost(loc) + further;
    if (score <= 0 || !draws) return score;
    return this.fundedBoard() || this.canLethalNow() ? -100 : score - draws * 65;
  }

  private crimsonGroup(cards: RdaCard[], min: number, max: number) {
    let best: { indices: number[]; score: number; draws: number } | undefined;
    const value = (c: RdaCard) => ({
      [C.visionResonator]: 180, [C.synkronResonator]: 170, [C.soulResonator]: 160, [C.darkResonator]: 145,
    })[c.code] ?? 90;
    const groups: number[][] = [];
    for (let i = 0; i < cards.length; i++) {
      if (min <= 1 && max >= 1) groups.push([i]);
      if (max >= 2) for (let j = i + 1; j < cards.length; j++) groups.push([i, j]);
    }
    const drawPenalty = this.fundedBoard() || this.canLethalNow() ? 400 : 120;
    const maxx = this.taxCost(0);
    for (const indices of groups) {
      const group = indices.map(i => cards[i]);
      const origins = new Set(group.map(c => c.location));
      const draws = maxx + [...origins].reduce((sum, loc) => sum + this.taxCost(loc) - maxx, 0);
      const score = group.reduce((sum, c) => sum + value(c), 0) - drawPenalty * draws;
      if (!best || score > best.score) best = { indices, score, draws };
    }
    return best;
  }

  private effectTax(score: number, c: RdaCard, i: number) {
    switch (c.code) {
      case C.crimsonResonator: {
        if (c.location === LOC.HAND) return this.taxScore(score, LOC.HAND);
        const own = this.s.cards.filter(x => x.controller === 0);
        const eligible = own.filter(x => (x.location === LOC.HAND || x.location === LOC.DECK) &&
          x.code !== c.code && RESONATORS.has(x.code));
        // Match opaque deck slots to registered copies left after counting visible cards.
        if (!own.some(x => x.location === LOC.DECK && x.code)) {
          const hidden = [...this.deck.main];
          for (const card of own) {
            const index = hidden.indexOf(card.code);
            if (index >= 0) hidden.splice(index, 1);
          }
          eligible.push(...hidden.filter(code => code !== c.code && RESONATORS.has(code))
            .map((code, sequence) => ({ code, controller: 0, location: LOC.DECK, sequence })));
        }
        const plan = this.crimsonGroup(eligible, 1, Math.min(2, this.free));
        return this.taxScore(score, 0, plan?.draws ?? this.taxCost(LOC.DECK));
      }
      case C.redRisingDragon: return this.taxScore(score, LOC.GY);
      case C.scarredDragonArchfiend: return c.location === LOC.GY ? this.taxScore(score, LOC.EXTRA) : score;
      case C.powerViceDragon: case C.darkResonator: case C.boneArchfiend:
      case C.magnamhut: case C.druiswurm: case C.obsessiveUvualoop: case C.gargoyle2:
        return c.location === LOC.HAND || c.code === C.boneArchfiend && c.location === LOC.GY ?
          this.taxScore(score, c.location) : score;
      case C.primera: case C.trudea: return c.location === LOC.SZ ? this.taxScore(score, LOC.SZ) : score;
      case C.hotRdaAbyss: return i === 1 ? this.taxScore(score, LOC.GY) : score;
      case C.crimsonDragon: return i === 1 ? this.taxScore(score, LOC.EXTRA) : score;
      case C.standUpCenturion: return i === 1 ? this.taxScore(score, LOC.EXTRA) : score;
      case C.brandedRegained: return i === 1 ? this.taxScore(score, LOC.GY) : score;
      case C.redZone: return i === 1 ? this.taxScore(score, LOC.BANISHED) : score;
      case C.harmonicSaviorDragon: return this.taxScore(score, LOC.HAND);
      case C.boulderGolem: return c.location === LOC.HAND ? this.taxScore(score, LOC.HAND) :
        c.location === LOC.GY ? this.taxScore(score, LOC.GY) : score;
      default: return score;
    }
  }

  private centurionSynchroWorth() {
    return this.liveCenturionField() && [MAIN1, MAIN2].includes(this.s.phase) &&
      this.synchroPairValue(this.myMz, true) > 0 ? 150 : -40;
  }

  private spThreatened(link?: ChainEntry) {
    if (!link) return [];
    const effect = this.toPublicEffect(link);
    return this.myMz.filter(c => face(c) && c.targetable !== false && (publicEffectClearsBoard(effect) ||
      link.targets?.some(t => sameSlot(c, t))));
  }

  private bystialCostValue(c: RdaCard) {
    if (!isMonster(c) || ![ATTR_LIGHT, ATTR_DARK].includes(attrOf(c))) return -Infinity;
    if (c.controller === 1) return 85 + publicGraveRemovalValue(c);
    if (BOSS_MONSTERS.has(c.code) || c.code === C.scarredDragonArchfiend || c.code === C.redDragonArchfiend)
      return this.mySz.some(x => x.code === C.brandedRegained && face(x)) && !(c.status && c.status & 8) ? 30 : -60;
    return (c.code === C.boneArchfiend || c.code === C.visionResonator ? 10 : 40) +
      Number(this.mySz.some(x => x.code === C.brandedRegained && face(x)) || this.myMz.some(x => x.code === C.disPater)) * 35;
  }

  private abyssRevivalValue(c: RdaCard) {
    const bodies = [...this.myMz, { ...c, location: LOC.MZ, sequence: 7, position: POS.ATTACK }];
    return this.synchroPairValue(bodies) + (c.code === C.crimsonResonator ? 30 : c.code === C.visionResonator ? 20 : 10);
  }

  private quetzalcoatlTargetValue(c: RdaCard) {
    return (BOSS_MONSTERS.has(c.code) && c.code !== C.quetzalcoatl ? 120 : 35) + atk(c) / 100;
  }

  private quetzalcoatlRevival() {
    const targets = this.myGy.filter(c => isSynchro(c) &&
      (c.race === 0x2000 || DARK_DRAGON_SYNCHROS.has(c.code) || c.code === C.malong) && !!((c.status ?? 0) & 8));
    const gain = rank(targets, c => this.quetzalcoatlTargetValue(c)).slice(0, this.free)
      .reduce((sum, x) => sum + x.score, 0);
    const future = this.synchroPairValue(this.myMz);
    return gain > 0 && (!this.isOwnTurn() || gain >= future) ? this.taxScore(186, LOC.GY) : -80;
  }

  private liveCenturionField() {
    return this.mySz.some(c => c.code === C.standUpCenturion && face(c) && !disabled(c));
  }

  private battleReflects(c: RdaCard) {
    return face(c) && !disabled(c) && (c.code === 47172959 || REFLECT_DAMAGE_MONSTERS.has(c.code) ||
      equippedReflectors.has(c.code) && (c.equipped || this.s.cards.some(e => {
        const target = this.toUtility(e).equippedTo ?? e.equipTarget;
        return e.location === LOC.SZ && face(e) && target && sameSlot(c, target);
      })));
  }

  private gaiaFlips(attacker: RdaCard, target: RdaCard) {
    return rdaName(attacker) && this.liveGaia() && face(target) && !((target.type ?? 0) & (TYPE_LINK | 0x4000)) &&
      !this.obs.usedCardTurns.has(`${C.crimsonGaia}:${C.crimsonGaia * 16 + 1}`);
  }

  private canLethalNow(): boolean {
    if (this.isTurnOne() || !this.isOwnTurn() || this.obs.directLock) return false;
    const myAttackers = this.myMz.filter(c => face(c) && !this.obs.attacked.has(slot(c)) && ((c.position ?? POS.ATTACK) & POS.ATTACK) !== 0 && atk(c) > 0);
    if (!myAttackers.length) return false;
    const oppMonsters = this.oppMz;
    if (oppMonsters.length === 0) {
      return myAttackers.reduce((sum, c) => sum + atk(c), 0) >= this.s.lp[1];
    }
    for (const clearing of myAttackers) {
      if (clearing.code !== C.redDragonArchfiend || disabled(clearing)) continue;
      const defenders = oppMonsters.map(c => this.gaiaFlips(clearing, c) ? { ...c, position: POS.DEFENSE } : c);
      if (!defenders.every(c => !!((c.position ?? 0) & 12) && c.destructible !== false)) continue;
      if (defenders.some((c, i) => !this.battleReflects(oppMonsters[i]) &&
          !this.battleReflects(c) && atk(clearing) > defVal(c)) &&
          myAttackers.filter(c => c !== clearing).reduce((sum, c) => sum + atk(c), 0) >= this.s.lp[1]) return true;
    }
    if (oppMonsters.some(c => this.battleReflects(c))) return false;
    if (oppMonsters.length === 1 && face(oppMonsters[0]) && ((oppMonsters[0].position ?? POS.ATTACK) & POS.ATTACK) !== 0) {
      const oppAtk = atk(oppMonsters[0]);
      const sorted = [...myAttackers].sort((a, b) => atk(b) - atk(a));
      if (atk(sorted[0]) > oppAtk && this.attackTargetValue(sorted[0], oppMonsters[0]) > 0) {
        const dmg = (atk(sorted[0]) - oppAtk) + sorted.slice(1).reduce((s, c) => s + atk(c), 0);
        return dmg >= this.s.lp[1];
      }
    }
    return false;
  }

  private toUtility(c: RdaCard): UtilityCard & Pick<RdaCard, 'disabled' | 'equipped' | 'equippedTo' | 'equipTarget'> {
    return {
      code: c.code,
      controller: c.controller,
      location: c.location,
      sequence: c.sequence,
      position: c.position,
      type: c.type,
      attack: atk(c),
      defense: defVal(c),
      attribute: attrOf(c),
      status: c.status,
      disabled: c.disabled,
      equipped: c.equipped,
      equipTarget: c.equipTarget,
      equippedTo: c.equippedTo ?? this.obs.equips.get(slot(c)),
    };
  }

  private toPublicEffect(e: ChainEntry): PublicEffect {
    const card = this.s.cards.find(c => c.code === e.code && sameSlot(c, e));
    return {
      card: e.code,
      effect: e.desc === 0 ? 0 : effectIndex(e.code, e.desc),
      description: e.desc,
      location: e.location,
      owner: e.controller,
      sequence: e.sequence,
      disabled: e.negated || card?.disabled || !!((card?.status ?? 0) & 1),
      resolved: e.solved,
      targets: e.targets,
      key: `${e.controller}:${e.location}:${e.sequence}:${e.code}:${e.desc}`,
    };
  }

  private shouldEnterBattle(): boolean {
    if (this.isTurnOne()) return false;
    const attackers = this.myMz.filter(c => face(c) && ((c.position ?? POS.ATTACK) & POS.ATTACK) !== 0 && atk(c) > 0);
    if (!attackers.length) return false;
    if (this.oppMz.length === 0) return !this.obs.directLock;
    return attackers.some(a => this.oppMz.some(c => this.attackTargetValue(a, c) > 0));
  }

  // ==================== COMMANDS: BATTLE (10) / IDLE (11) / CHAIN (16) ====================

  private command(): Decision {
    if (this.p.opcode === 11) return this.idle();
    if (this.p.opcode === 10) return this.battle();
    return this.chain();
  }

  private idle(): Decision {
    this.obs.pendingActivation = this.obs.spFirstTarget = undefined;
    this.obs.lastIntentCode = 0;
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
      const c = best.card ? this.detail(best.card) : null;
      this.rememberChoice(best, c);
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
      const first = this.choices[0];
      this.rememberChoice(first, first.card ? this.detail(first.card) : null);
      return this.emit({ value: first.value }, `Fallback idle ${first.label}`, first.card?.code);
    }
    return this.fail('no valid idle choice');
  }

  private scoreIdleChoice(o: RdaChoice): number {
    const kind = choiceKind(o);
    const c = o.card ? this.detail(o.card) : null;
    if (!c) return -100;
    switch (kind) {
      case 'activate': return this.effectTax(this.scoreIdleActivate(c, choiceDescription(o)), c, effectIndex(c.code, choiceDescription(o)));
      case 'summon': return this.scoreIdleNormalSummon(c);
      case 'spsummon': return c.code === C.lavaGolem ? this.scoreIdleSpecialSummon(c) :
        this.taxScore(this.scoreIdleSpecialSummon(c), c.location, c.code === C.redRisingDragon ?
          this.taxCost(LOC.GY) + this.taxCost(LOC.EXTRA) : 0);
      case 'mset': return this.scoreIdleMonsterSet(c);
      case 'sset': return this.scoreIdleSpellTrapSet(c);
      case 'reposition': return this.scoreIdleReposition(c);
      default: return -100;
    }
  }

  private scoreIdleActivate(c: RdaCard, desc: number): number {
    const code = c.code;
    const loc = c.location;

    if (this.sealed(c) || disabled(c) && (loc === LOC.MZ || loc === LOC.SZ)) return -100;
    if (this.harmonicBlocks(c)) return -100;
    const i = effectIndex(code, desc);
    if (code === C.resonatorCall) return 145;
    if (code === C.crimsonGaia) {
      if (loc === LOC.HAND) {
        if (this.mySz.some(x => face(x) && x.code === C.crimsonGaia)) return -60;
        return 150;
      }
      if (loc === LOC.SZ) return 142;
    }
    if (code === C.stoneSweeper && loc === LOC.HAND) {
      return this.myHand.some(x => x.code === C.soulResonator) ? 65 : 138;
    }
    if (code === C.foolishBurial) {
      const hasVisionGy = this.myGy.some(x => x.code === C.visionResonator);
      return hasVisionGy ? 95 : 134;
    }
    if (code === C.crimsonCall) {
      if (this.hasFieldRdaOrMentionedSynchro()) return 136;
      if (this.myGy.some(x => x.code === C.soulResonator || x.code === C.boneArchfiend || x.code === C.crimsonResonator)) return 112;
      return 30;
    }

    if (code === C.lubellion) {
      if (loc === LOC.HAND) return 140;
      if (loc === LOC.MZ) return 148;
    }
    if (code === C.brandedRegained && loc === LOC.HAND) return 120;

    if (code === C.standUpCenturion) {
      if (loc === LOC.HAND) {
        if (this.mySz.some(x => face(x) && x.code === C.standUpCenturion)) return -60;
        return this.obs.darkSynchroLock ? 45 : 146;
      }
      if (loc === LOC.SZ) {
        if (i === 1) return this.centurionSynchroWorth();
        if (i !== 0 && i !== -1) return -40;
        if (this.myHand.length <= 1) return -20;
        const hasFodder = this.myHand.some(x => x.code === C.visionResonator || x.code === C.boneArchfiend
          || x.code === C.gargoyle2 || x.code === C.crimsonResonator || this.myHand.length >= 3);
        return hasFodder ? (this.obs.darkSynchroLock ? 60 : 135) : -10;
      }
    }
    if (code === C.emblemaOath) {
      return this.obs.darkSynchroLock ? 85 : 132;
    }
    if (code === C.primera && loc === LOC.SZ) return this.myMz.length < 5 ? 128 : -50;
    if (code === C.trudea) {
      if (loc === LOC.MZ) return this.mySz.length <= 3 ? 126 : -30;
      if (loc === LOC.SZ) return this.myMz.length < 5 ? 127 : -50;
    }
    if (code === C.gargoyle2) {
      if (loc === LOC.SZ) return this.myMz.length < 5 ? 125 : -50;
      if (loc === LOC.HAND) {
        const fodder = this.mySz.some(x => face(x) && (x.code === C.standUpCenturion || CENTURION_MONSTERS.has(x.code)));
        return fodder ? 105 : -10;
      }
    }

    if (code === C.powerViceDragon && loc === LOC.HAND) {
      if (this.hasCenturionInDeck() && !this.obs.darkSynchroLock && this.myHand.some(x => x.code === C.standUpCenturion || x.code === C.primera)) {
        return 115;
      }
      return 144;
    }
    if (code === C.crimsonResonator) {
      if (loc === LOC.HAND) return 130;
      if (loc === LOC.MZ) return 165;
    }
    if (code === C.darkResonator) {
      if (loc === LOC.HAND) return 133;
      if (loc === LOC.MZ) {
        if (lv(c) === 1) return -80;
        const nonTuners = this.myMz.filter(x => face(x) && !isTuner(x));
        const helpful = nonTuners.some(x => lv(x) === 5 || lv(x) === 7 || lv(x) === 8 || lv(x) === 11);
        return helpful ? 118 : -40;
      }
    }
    if (code === C.boneArchfiend) {
      if (loc === LOC.HAND || loc === LOC.GY) {
        const canPay = [...this.myHand, ...this.myMz, ...this.mySz].some(x => this.boneCost(x, c) > 0);
        return canPay ? loc === LOC.GY ? 124 : 122 : -60;
      }
      if (loc === LOC.MZ) return i === 3 && this.boneLevelWorth() ? 145 : -55;
    }
    if (code === C.boulderGolem && loc === LOC.HAND) return 121;
    if (code === C.crimsonKingFlameCrime && loc === LOC.HAND) return 119;
    if (code === C.overTuning) return 116;
    if (code === C.obsessiveUvualoop) {
      const hasGySynchro = this.myGy.some(isSynchro);
      return hasGySynchro ? (loc === LOC.HAND ? 102 : 96) : -60;
    }

    if ((code === C.magnamhut || code === C.druiswurm) && loc === LOC.HAND) {
      const oppHasLD = this.oppGy.some(x => isMonster(x) && (attrOf(x) === ATTR_LIGHT || attrOf(x) === ATTR_DARK));
      if (oppHasLD) return 114;
      const myDisp = this.myGy.some(x => isMonster(x) && (attrOf(x) === ATTR_LIGHT || attrOf(x) === ATTR_DARK)
        && x.code !== C.redDragonArchfiend && x.code !== C.scarredDragonArchfiend);
      return myDisp ? 92 : 10;
    }

    if (code === C.disPater && loc === LOC.MZ) {
      const hasBan = [...this.myBanished, ...this.oppBanished].some(x => isMonster(x) && (attrOf(x) === ATTR_LIGHT || attrOf(x) === ATTR_DARK));
      return hasBan && this.myMz.length < 5 ? 129 : -30;
    }
    if (code === C.crimsonDragon && loc === LOC.MZ)
      return [...this.myMz, ...this.oppMz].some(x => this.crimsonTargetValue(x) > 0) ? 155 : -20;
    if (code === C.scarlightRda && loc === LOC.MZ) return this.scarlightWorth(c);
    if (code === C.hotRdaBane && loc === LOC.MZ) {
      const hasFodder = this.myMz.some(x => !BOSS_MONSTERS.has(x.code));
      const hasGyRda = this.myGy.some(x => RDA_NAMED_SYNCHROS.has(x.code));
      return hasFodder && hasGyRda ? 110 : -50;
    }
    if (code === C.stormDragonBune && loc === LOC.MZ) return this.oppThreatCards().length > 0 ? 128 : -80;
    if (code === C.tyPhon && loc === LOC.MZ) return this.oppMz.length > 0 ? 125 : -80;
    if (code === C.enigmataPackbit && loc === LOC.SZ) return this.myMz.length < 5 ? 115 : -40;
    if (code === C.redRisingDragon && loc === LOC.GY) return this.myMz.length <= 3 ? 118 : -40;
    if (code === C.redZone && loc === LOC.SZ) {
      return this.myBanished.some(x => DARK_DRAGON_SYNCHROS.has(x.code)) && this.myMz.length < 5 ? 123 : -40;
    }
    if (code === C.phalanx && loc === LOC.GY) return this.myMz.length < 5 ? 108 : -40;

    if (code === C.cosmicCyclone) return this.oppSz.length > 0 && this.s.lp[0] > 1500 ? 104 : -70;
    if (code === C.bookOfMoon) {
      const big = this.oppFaceMonsters().some(x => atk(x) >= 2800 || publicNegationTargetValue(x) >= 40);
      return !this.isTurnOne() && this.s.phase === MAIN1 && big ? 94 : -50;
    }
    if (code === C.blizzard) return this.oppSz.some(x => face(x) && ((x.type ?? 0) & TYPE_SPELL) !== 0) ? 85 : -70;

    if (code === C.imperm || code === C.fiendishChainRda || code === C.sovereignPulse
      || code === C.deckDevastationVirus || code === C.trueAwakening || code === C.phalanx) {
      if (code === C.imperm && this.oppFaceMonsters().some(x => !x.disabled && publicNegationTargetValue(x) >= 40)) return 98;
      if (code === C.fiendishChainRda && this.oppFaceMonsters().some(x => !x.disabled && atk(x) >= 2000)) return 96;
      return -60;
    }

    return 40;
  }

  private scoreIdleNormalSummon(c: RdaCard): number {
    const guard = guardNormalSummon(c.code, lv(c), false);
    if (guard !== undefined) return guard;
    if (lv(c) >= 5) return -100;

    if (c.code === C.soulResonator) return 139;
    if (c.code === C.primera) return this.obs.darkSynchroLock ? 70 : 137;
    if (c.code === C.trudea) return this.obs.darkSynchroLock ? 65 : 133;
    if (c.code === C.chainResonator) return this.hasFieldSynchro() ? 136 : 25;
    if (c.code === C.crimsonResonator) return this.myMz.length > 0 ? 88 : 55;
    if (c.code === C.visionResonator) return this.myMz.length > 0 ? 84 : 40;
    if (c.code === C.darkResonator) return 86;
    if (c.code === C.synkronResonator) return this.hasFieldSynchro() ? 78 : 20;
    if (c.code === C.boneArchfiend) return 90;
    if (c.code === C.crimsonKingFlameCrime) return 76;
    if (c.code === C.obsessiveUvualoop) return 72;
    if (c.code === C.skullMeister) return this.synchroPairValue([...this.myMz, { ...c, location: LOC.MZ, sequence: 7, position: 1 }]) >
      Math.max(135, this.synchroPairValue(this.myMz)) ? 68 : -35;
    return 15;
  }

  private scoreIdleSpecialSummon(c: RdaCard): number {
    const code = c.code;
    const loc = c.location;
    if (this.obs.quetzalcoatlLock) return -100;

    if (loc === LOC.HAND || loc === LOC.GY) {
      if (code === C.visionResonator) return 134;
      if (code === C.synkronResonator) return 132;
      if (code === C.stoneSweeper) return 118;
      if (code === C.lubellion) {
        const hasBystialFodder = this.myMz.some(x => face(x) && (x.code === C.magnamhut || x.code === C.druiswurm));
        return hasBystialFodder ? 136 : -65;
      }
      if (code === C.lavaGolem) {
        if (this.oppMz.length < 2 || this.obs.ownNormalSummons > 0) return -90;
        const oppThreat = this.oppMz.reduce((s, x) => s + Math.max(1200, atk(x)), 0);
        return oppThreat >= 4200 ? 142 : 75;
      }
      return 80;
    }

    if (loc === LOC.EXTRA) {
      if (!this.legalExtra(c)) return -100;
      const t1Guard = guardTurnOneExtraSummon(code, this.s.turn);
      if (t1Guard !== undefined) return t1Guard;

      if (code === C.redNovaBurningSoul) {
        const gyTuners = this.myGy.filter(isTuner).length;
        const gyRda = this.myGy.some(x => x.code === C.redDragonArchfiend || x.code === C.scarredDragonArchfiend || x.code === C.scarlightRda);
        return gyTuners >= 2 && gyRda ? 162 : 135;
      }
      if (code === C.redRisingDragon) {
        const hasCrimson = this.myGy.some(x => x.code === C.crimsonResonator) || this.myMz.some(x => x.code === C.crimsonResonator);
        if (hasCrimson) return 175;
        const hasAnyRes = this.myGy.some(x => RESONATORS.has(x.code)) || this.myMz.some(x => RESONATORS.has(x.code));
        return hasAnyRes ? 156 : 70;
      }
      if (code === C.redHypernovaDragon) return 172;
      if (code === C.redSupernovaDragon) return 168;
      if (code === C.cosmicBlazar) return 170;
      if (code === C.hotRdaAbyss) return 160;
      if (code === C.disPater) {
        const hasBan = [...this.myBanished, ...this.oppBanished].some(x => isMonster(x) && (attrOf(x) === ATTR_LIGHT || attrOf(x) === ATTR_DARK));
        return hasBan ? 163 : 148;
      }
      if (code === C.genexReturnZero) return 156;
      if (code === C.kusarigama) return 150;
      if (code === C.stormDragonBune) return this.oppThreatCards().length > 0 ? 158 : 132;
      if (code === C.chaosAngel) return this.oppThreatCards().length > 0 ? 154 : 138;
      if (code === C.quetzalcoatl) {
        const gyDragons = this.myGy.filter(x => DARK_DRAGON_SYNCHROS.has(x.code) || x.code === C.malong).length;
        if (gyDragons >= 2) return 157;
        return gyDragons === 1 ? 120 : 45;
      }
      if (code === C.auxila) return 158;
      if (code === C.crimsonDragon) {
        return [...this.myMz, ...this.oppMz].some(x => x.code !== C.crimsonDragon && this.crimsonTargetValue(x) > 0) ? 156 : 90;
      }
      if (code === C.legatia) return this.oppFaceMonsters().length > 0 ? 152 : 140;
      if (code === C.crimsonKing) return 155;
      if (code === C.scarredDragonArchfiend) return 153;
      if (code === C.scarlightRda) return this.oppFaceMonsters().length > 0 ? 149 : 134;
      if (code === C.redDragonArchfiend) {
        const hasFollowUpTuner = this.myMz.some(x => face(x) && isTuner(x))
          || this.myHand.some(x => x.code === C.synkronResonator || x.code === C.visionResonator);
        if (this.isTurnOne() && this.myMz.length >= 2 && !hasFollowUpTuner) return -35;
        return this.isTurnOne() ? 95 : 136;
      }
      if (code === C.crimsonBladerDragon) return 144;
      if (code === C.kuibelt) return this.oppThreatCards().length > 0 ? 145 : 70;
      if (code === C.enigmataPackbit) return this.oppFaceMonsters().length > 0 ? 138 : 85;
      if (code === C.malong) return 95;
      if (code === C.hotRdaBane) return this.myGy.some(x => RDA_NAMED_SYNCHROS.has(x.code)) ? 136 : 90;
      if (code === C.redNovaDragon) return 142;
      if (code === C.spLittleKnight) return !this.isTurnOne() && this.oppThreatCards().length > 0 && this.myMzBossCount() === 0 ? 115 : -60;
      if (code === C.tyPhon) {
        const oppBig = this.oppFaceMonsters().some(x => atk(x) >= 3000);
        return oppBig && this.myMzBossCount() === 0 && this.myHand.length <= 2 ? 118 : -80;
      }
      return -30;
    }

    return 40;
  }

  private scoreIdleMonsterSet(c: RdaCard): number {
    if (this.myMz.length === 0 && !GENERIC_HANDTRAPS.has(c.code) && lv(c) <= 4) return 12;
    return -80;
  }

  private scoreIdleSpellTrapSet(c: RdaCard): number {
    if (this.mySz.length >= 5) return -100;
    if (c.code === C.redZone) return 112;
    if (c.code === C.trueAwakening) return 110;
    if (c.code === C.sovereignPulse) return 108;
    if (c.code === C.fiendishChainRda) return 106;
    if (c.code === C.phalanx) return 104;
    if (c.code === C.imperm) return this.myMz.length > 0 ? 102 : 25;
    if (c.code === C.bookOfMoon) return 96;
    if (c.code === C.blizzard) return 92;
    if (c.code === C.cosmicCyclone) return 90;
    if (c.code === C.deckDevastationVirus) {
      return this.myMz.some(x => face(x) && attrOf(x) === ATTR_DARK && atk(x) >= 2500) ? 94 : 40;
    }
    return -40;
  }

  private scoreIdleReposition(c: RdaCard): number {
    if (this.isTurnOne()) return -50;
    const isDef = ((c.position ?? POS.ATTACK) & POS.DEFENSE) !== 0;
    return isDef && atk(c) >= 2000 && this.s.phase === MAIN1 ? 80 : -50;
  }

  // ==================== BATTLE (OPCODE 10) ====================

  private battle(): Decision {
    this.obs.pendingActivation = this.obs.spFirstTarget = undefined;
    this.obs.lastIntentCode = 0;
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
    const activates = this.choices.filter(o => choiceKind(o) === 'activate');
    if (activates.length > 0) {
      const scoredAct = rank(activates, o => o.card ? this.scoreChainCard(this.detail(o.card), choiceDescription(o)) : -100);
      if (scoredAct[0].score > 0) {
        const best = scoredAct[0].item;
        const c = best.card ? this.detail(best.card) : null;
        this.rememberChoice(best, c);
        return this.emit({ value: best.value }, `Battle activate ${c?.code ?? 0}`, c?.code);
      }
    }
    const m2 = this.choices.find(o => choiceKind(o) === 'main2');
    if (m2) return this.emit({ value: m2.value }, 'Enter Main Phase 2');
    const end = this.choices.find(o => choiceKind(o) === 'end');
    if (end) return this.emit({ value: end.value }, 'End Battle Phase');
    if (this.choices.length > 0) {
      const first = this.choices[0];
      this.rememberChoice(first, first.card ? this.detail(first.card) : null);
      return this.emit({ value: first.value }, `Fallback battle ${first.label}`);
    }
    return this.fail('no valid battle choice');
  }

  private attackTargetValue(attacker: RdaCard, target: RdaCard) {
    if (this.battleReflects(target) || atk(attacker) <= 0) return -10000;
    const canFlip = this.gaiaFlips(attacker, target);
    const foe = canFlip ? { ...target, position: POS.DEFENSE } : target;
    if (!canFlip && face(foe) && !((foe.position ?? 1) & POS.DEFENSE) && atk(attacker) === atk(foe) &&
      BOSS_MONSTERS.has(attacker.code) && !disabled(attacker) && publicNegationTargetValue(foe) < 80) return -100;
    return publicBattleAttackValue(this.toUtility(attacker), this.toUtility(foe), { cards: this.s.cards.map(c => this.toUtility(c)) });
  }

  private scoreAttackChoice(o: RdaChoice): number {
    const attacker = o.card ? this.detail(o.card) : null;
    if (!attacker || this.obs.declinedAttacks.has(slot(attacker)) || atk(attacker) <= 0) return -100;
    if (this.oppMz.length === 0 || attacker.direct) return this.obs.directLock ? -100 : 100 + atk(attacker) / 100;
    const bestVal = Math.max(...this.oppMz.map(target => this.attackTargetValue(attacker, target)));
    if (bestVal <= 0) return -50;
    const bonus = (attacker.code === C.hotRdaAbyss || attacker.code === C.hotRdaBane) ? 12 : 0;
    return bestVal + bonus;
  }

  // ==================== CHAIN (OPCODE 16) ====================

  private chain(): Decision {
    const pass = this.choices.find(o => choiceKind(o) === 'pass');
    const acts = this.choices.filter(o => choiceKind(o) !== 'pass');
    const scored = rank(acts, o => o.card ? this.scoreChainCard(this.detail(o.card), choiceDescription(o)) : -100);
    if (scored.length > 0 && scored[0].score > 0) {
      const best = scored[0].item;
      const c = best.card ? this.detail(best.card) : null;
      this.rememberChoice(best, c);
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
      const c = best.card ? this.detail(best.card) : null;
      this.rememberChoice(best, c);
      return this.emit({ value: best.value }, `Forced chain ${c?.code ?? 0}`, c?.code);
    }
    return this.fail('no valid chain choice');
  }

  private harmonicBlocks(c: RdaCard) {
    return this.obs.harmonicLockThrough > 0 && this.obs.harmonicLockThrough >= this.s.turn &&
      c.location === LOC.MZ && !isSynchro(c) && (this.obs.extraSummoned.has(slot(c)) || !!((c.type ?? 0) & TYPE_EXTRA) ||
        c.code === C.spLittleKnight || c.code === C.tyPhon);
  }

  private harmonicSendValue(c: RdaCard) {
    const live = this.oppFaceMonsters().some(x => publicFieldRemovalValue(x, undefined, { mode: 'return' }) >= 45) ||
      this.oppSz.some(x => face(x) && publicFieldRemovalValue(x, undefined, { mode: 'return' }) >= 45);
    if (c.code === C.malong) return live ? 190 : 0;
    if (c.code === C.enigmataPackbit) return live && this.myHand.some(x => x.code !== C.harmonicSaviorDragon &&
      (!GENERIC_HANDTRAPS.has(x.code) || this.myHand.length >= 4)) && this.free > 0 ? 175 : 0;
    if (c.code === C.stormDragonBune) return this.myGy.some(x => isSynchro(x) && x.code !== c.code) ? 135 : 0;
    return 0;
  }

  private harmonicRevealCount(cards: readonly RdaCard[]) {
    const destroy = this.oppMz.some(x => x.destructible !== false && !this.battleReflects(x) &&
      (publicFieldRemovalValue(x, undefined, { mode: 'destroy', targeted: false }) >= 60 ||
        atk(x) >= 1800));
    if (destroy && cards.length >= 5) return 5;
    if (cards.length >= 3 && cards.some(x => this.harmonicSendValue(x) > 0)) return 3;
    return 1;
  }

  private scoreChainCard(c: RdaCard, desc: number): number {
    return this.effectTax(this.rawChainCard(c, desc), c, effectIndex(c.code, desc));
  }

  private rawChainCard(c: RdaCard, desc: number): number {
    const code = c.code;
    const loc = c.location;
    const oppTop = this.oppChainTop();
    const pubEffect: PublicEffect | null = oppTop ? this.toPublicEffect(oppTop) : null;
    const topAssessment = pubEffect ? assessPublicEffect(pubEffect) : null;
    const topProtected = pubEffect ? publicActivationNegationProtected(pubEffect) : false;

    if (this.sealed(c) || disabled(c) && (loc === LOC.MZ || loc === LOC.SZ) || this.harmonicBlocks(c)) return -100;
    const i = effectIndex(code, desc);
    if (code === C.droll) return !this.isOwnTurn() && this.s.phase !== END && !this.obs.ownTaxes.size ? 155 : -80;
    const draw = drawHandTrapScore(c, {
      cards: this.s.cards, chains: this.obs.chain.map(e => this.toPublicEffect(e)), used: this.obs.usedCardTurns,
      turnPlayer: this.s.turnPlayer, phase: this.s.phase, turn: this.s.turn, lp: this.s.lp,
    }, { drawLocked: false, ownDrawTaxActive: this.obs.ownTaxes.size > 0,
      opponentDrawTaxActive: this.obs.enemyTaxes.size > 0, canContinueWithoutSearch: false });
    if (draw !== undefined && code !== C.fuwalos) return draw;
    if (GENERIC_HANDTRAPS.has(code) && !guardHandTrapPhase(code, this.isOwnTurn(), this.s.phase, this.s.phase === END) &&
      !(this.isOwnTurn() && oppTop && [C.ash, C.imperm, C.ogre, C.skullMeister].some(x => x === code))) {
      return -100;
    }

    if (loc === LOC.SZ && CENTURION_MONSTERS.has(code) && !isSynchro(c)) {
      if (!this.free || this.s.phase !== MAIN1 && this.s.phase !== MAIN2) return -80;
      return this.isOwnTurn() || this.liveCenturionField() ? 151 : code === C.primera ? 127 : -45;
    }
    if (code === C.scarlightRda && loc === LOC.MZ && i === 0) return this.scarlightWorth(c);
    // 1. Own combo triggers
    if (code === C.soulResonator && loc === LOC.MZ) return 180;
    if (code === C.powerViceDragon && loc === LOC.MZ) return 178;
    if (code === C.visionResonator && loc === LOC.GY) return 176;
    if (code === C.synkronResonator && loc === LOC.GY) return 172;
    if (code === C.boulderGolem && (loc === LOC.MZ || loc === LOC.GY)) return 168;
    if (code === C.crimsonKingFlameCrime && (loc === LOC.MZ || loc === LOC.GY)) return 160;
    if (code === C.redRisingDragon && loc === LOC.MZ) return 185;
    if (code === C.crimsonResonator) return this.scoreIdleActivate(c, desc);
    if (code === C.scarredDragonArchfiend && loc === LOC.GY) return this.scarredWorth() ? 188 : -85;
    if (code === C.crimsonKing && loc === LOC.MZ && !oppTop) return 182;
    if (code === C.crimsonBladerDragon && loc === LOC.MZ) return 175;
    if (code === C.redNovaBurningSoul && loc === LOC.MZ) return 184;
    if (code === C.quetzalcoatl && loc === LOC.MZ && i === 0) return this.quetzalcoatlRevival();
    if (code === C.chaosAngel && loc === LOC.MZ) return this.oppThreatCards().length > 0 ? 174 : -80;
    if (code === C.kuibelt && loc === LOC.MZ) return this.oppThreatCards().length > 0 ? 170 : -80;
    if (code === C.malong && loc === LOC.GY) return this.oppThreatCards().some(face) ? 172 : -80;
    if (code === C.stormDragonBune && loc === LOC.GY) return 170;
    if (code === C.primera && loc === LOC.MZ) return 180;
    if (code === C.auxila && loc === LOC.MZ) return 178;
    if (code === C.legatia && loc === LOC.MZ) return 176;
    if (code === C.gargoyle2 && loc === LOC.GY) return 166;
    if (code === C.magnamhut && loc === LOC.MZ) return 174;
    if (code === C.druiswurm && loc === LOC.GY) return this.oppMz.length > 0 ? 172 : -80;
    if (code === C.brandedRegained && loc === LOC.SZ) return 165;
    if (code === C.crimsonGaia && loc === LOC.SZ) return i === 1 && !this.liveGaia() ? -80 : 170;
    if (code === C.crimsonCall && loc === LOC.GY) return 162;
    if (code === C.chainResonator && loc === LOC.MZ) return 174;
    if (code === C.enigmataPackbit && (loc === LOC.MZ || loc === LOC.GY)) {
      return this.myHand.length > 0 && (this.oppFaceMonsters().length > 0 || this.myGy.some(x => BOSS_MONSTERS.has(x.code))) ? 140 : -50;
    }

    // 2. Draw Handtraps
    if (code === C.maxx || code === C.fuwalos) {
      if (this.isOwnTurn()) return -80;
      if (code === C.fuwalos && this.s.phase > MAIN1) return -80;
      const oppSummons = pubEffect && !pubEffect.disabled && !pubEffect.resolved && publicEffectSpecialSummons(pubEffect);
      if (oppSummons) return 165;
      if (this.s.phase <= MAIN1 && this.obs.chain.length === 0) return 145;
      return -40;
    }

    // 3. Harmonic Savior Dragon (调和之天救龙)
    if (code === C.harmonicSaviorDragon && loc === LOC.HAND) {
      if (oppTop && oppTop.location === LOC.MZ) {
        const synchros = this.myExtra.filter(isSynchro);
        if (!this.free || !synchros.length) return -80;
        const reveals = this.harmonicRevealCount(synchros);
        const linkNeeded = this.hasExtraCard(C.spLittleKnight) && this.myMz.filter(x => face(x) && !BOSS_MONSTERS.has(x.code)).length >= 2;
        return reveals === 5 ? 168 : reveals === 3 ? 145 : linkNeeded || this.myMzBossCount() ? -55 : 95;
      }
      return -50;
    }

    // 4. Negates
    const alreadyNegating = this.obs.ownUsedChainThisChain.has(C.cosmicBlazar)
      || this.obs.ownUsedChainThisChain.has(C.hotRdaAbyss)
      || this.obs.ownUsedChainThisChain.has(C.disPater)
      || this.obs.ownUsedChainThisChain.has(C.genexReturnZero)
      || this.obs.ownUsedChainThisChain.has(C.trueAwakening)
      || this.obs.ownUsedChainThisChain.has(C.ash)
      || this.obs.ownUsedChainThisChain.has(C.kusarigama)
      || this.obs.ownUsedChainThisChain.has(C.quetzalcoatl);

    if (code === C.hotRdaAbyss && i === 1 && loc === LOC.MZ)
      return this.free > 0 && this.myGy.some(isTuner) ? 136 : -80;
    if (code === C.cosmicBlazar && loc === LOC.MZ) {
      if (i === 1) return !this.isOwnTurn() || this.obs.oppSpecialSummons > 0 ? 166 : -80;
      if (i === 2) {
        const event = this.obs.enemyAttack;
        const attacker = this.oppMz.find(x => event && sameSlot(x, event.attacker));
        const target = this.myMz.find(x => event?.target && sameSlot(x, event.target));
        const power = target ? (target.position ?? 1) & POS.DEFENSE ? defVal(target) : atk(target) : 0;
        const damage = attacker ? Math.max(0, atk(attacker) - power) : 0;
        return !this.isOwnTurn() && this.isBattlePhase() && (!attacker ||
          damage >= this.s.lp[0] || target && BOSS_MONSTERS.has(target.code) && damage > 0 ||
          this.oppMz.reduce((sum, x) => sum + atk(x), 0) >= this.s.lp[0]) ? 165 : -40;
      }
    }

    if (oppTop && !alreadyNegating && !topProtected) {
      const threatVal = topAssessment ? Math.max(topAssessment.priority, pubEffect && publicEffectClearsBoard(pubEffect) ? 95 : 0) : 55;
      const highThreat = threatVal >= 45 || this.s.turn >= 2;

      if (code === C.trueAwakening) return highThreat ? 162 : -20;
      if (code === C.kusarigama) return highThreat ? 158 : -20;
      if (code === C.genexReturnZero) return highThreat ? 156 : -20;
      if (code === C.disPater && loc === LOC.MZ) {
        const onField = this.oppMz.find(x => sameSlot(x, oppTop) && x.code === oppTop.code && x.destructible !== false);
        if (oppTop.location === LOC.SZ || !highThreat) return -80;
        if (i === 0) return this.oppBanished.length ? 163 : -80;
        if (i === 1) return onField && this.myBanished.length ?
          143 + Number(topAssessment?.removalStops) * 22 : -80;
      }
      if (code === C.hotRdaAbyss && loc === LOC.MZ && i !== 1)
        return highThreat && this.oppThreatCards().some(x => face(x) && !disabled(x) && x.targetable !== false &&
          (sameSlot(x, oppTop) && x.code === oppTop.code || publicNegationTargetValue(x) >= 65)) ? 152 : -20;
      if (code === C.cosmicBlazar) return threatVal >= 50 || this.oppMz.length >= 2 ? 150 : -20;
      if (code === C.quetzalcoatl && loc === LOC.MZ) {
        const otherDragons = this.myMz.filter(x => face(x) && x.code !== C.quetzalcoatl && DARK_DRAGON_SYNCHROS.has(x.code));
        return otherDragons.length > 0 && threatVal >= 50 ? 145 : -30;
      }
      if (code === C.ash || code === C.veiler || code === C.imperm || code === C.ogre || code === C.skullMeister) {
        if (code === C.skullMeister) return threatVal >= 35 ? 146 : 40;
        if (code === C.ash) return isDrawTax(oppTop.code) && this.isOwnTurn() ? 173 : threatVal >= 45 ? 152 : -50;
        if (code === C.ogre) return threatVal >= 40 ? 148 : 55;
        if (code === C.veiler || code === C.imperm) {
          const hasTarget = this.oppFaceMonsters().some(x => !disabled(x) && x.targetable !== false &&
            (sameSlot(x, oppTop) && x.code === oppTop.code || publicNegationTargetValue(x) >= 35));
          return hasTarget ? 146 : -30;
        }
      }
    }

    // 5. Board Wipe / Disruption Bosses & Traps
    if (code === C.redHypernovaDragon && loc === LOC.MZ) {
      const oppAssets = this.oppThreatCards().length + this.oppGy.length;
      return (oppAssets >= 3 || (oppTop && this.oppThreatCards().length >= 2)) ? 148 : -40;
    }
    if (code === C.redSupernovaDragon && loc === LOC.MZ) {
      if (this.oppThreatCards().length >= 2 || (this.isBattlePhase() && !this.isOwnTurn())) return 146;
      if (this.oppThreatCards().length === 1 && oppTop && (topAssessment?.priority ?? 0) >= 55) return 138;
      return -40;
    }
    if (code === C.crimsonKing && loc === LOC.MZ && oppTop) {
      return this.hasExtraCard(C.redDragonArchfiend) ? 144 : -50;
    }
    if (code === C.redZone && loc === LOC.SZ) return oppTop && this.oppThreatCards().length > 0 ? 142 : -30;
    if (code === C.sovereignPulse && loc === LOC.SZ) {
      if (this.obs.oppSpecialSummons >= 5 && this.oppFaceMonsters().length >= 2) return 155;
      if (this.obs.oppSpecialSummons >= 3 && this.myGy.some(x => DARK_SYNCHROS.has(x.code))) return 136;
      if (!this.isOwnTurn() && (this.s.phase === BATTLE_START || this.s.phase === END) && this.obs.oppSpecialSummons >= 1) return 120;
      return -40;
    }
    if (code === C.fiendishChainRda && loc === LOC.SZ) {
      return this.oppFaceMonsters().some(x => !x.disabled && (atk(x) >= 1800 || publicNegationTargetValue(x) >= 35)) ? 134 : -40;
    }
    if (code === C.phalanx && loc === LOC.SZ) return this.oppFaceMonsters().length > 0 && !this.isOwnTurn() ? 132 : -40;
    if (code === C.standUpCenturion && loc === LOC.SZ)
      return i === 1 ? this.centurionSynchroWorth() : -40;
    if (code === C.crimsonDragon && loc === LOC.MZ) {
      if (i === 0 && desc) return this.deck.main.includes(C.crimsonCall) ? 152 : -40;
      return [...this.myMz, ...this.oppMz].some(x => this.crimsonTargetValue(x) > 0) ? 154 : -40;
    }
    if (code === C.crimsonKingFlameCrime && loc === LOC.HAND && !this.isOwnTurn()) return this.myMz.length < 5 ? 95 : -40;
    if ((code === C.magnamhut || code === C.druiswurm) && loc === LOC.HAND && !this.isOwnTurn()) {
      const best = Math.max(-Infinity, ...[...this.myGy, ...this.oppGy].map(x => this.bystialCostValue(x)));
      return best >= 85 || code === C.magnamhut && this.s.phase === END && best > 0 ? 130 : -40;
    }
    if (code === C.stormDragonBune && loc === LOC.MZ && !this.isOwnTurn()) return this.oppThreatCards().length >= 2 ? 138 : -40;
    if (code === C.bookOfMoon && !this.isOwnTurn()) {
      return this.oppFaceMonsters().some(x => atk(x) >= 2200 || publicNegationTargetValue(x) >= 40) ? 128 : -40;
    }
    if (code === C.blizzard && oppTop && oppTop.location === LOC.SZ) return 130;
    if (code === C.cosmicCyclone && !this.isOwnTurn() && this.s.lp[0] > 1500) {
      if (oppTop && oppTop.location === LOC.SZ) return 132;
      if (this.s.phase === END && this.oppSz.length > 0) return 118;
      return -40;
    }
    if (code === C.deckDevastationVirus && !this.isOwnTurn()) {
      const dark2500 = this.myMz.filter(x => face(x) && attrOf(x) === ATTR_DARK && atk(x) >= 2500);
      const hasFodder = dark2500.length >= 2 || dark2500.some(x => !BOSS_MONSTERS.has(x.code) || x.code === C.redDragonArchfiend);
      return hasFodder && this.s.phase <= MAIN1 ? 126 : -60;
    }
    if (code === C.spLittleKnight && loc === LOC.MZ) {
      const index = effectIndex(code, desc);
      if (index === 0) return this.canLethalNow() || this.isOwnTurn() && !this.oppMz.length &&
        this.myMz.some(x => atk(x) > 0) && !this.oppSz.some(x => face(x) && publicFieldRemovalValue(x) >= 85) ? -80 :
        this.oppThreatCards().length || this.oppGy.some(x => publicGraveRemovalValue(x) >= 65) ? 125 : -30;
      if (index === 1 && oppTop) {
        const escape = this.spThreatened(oppTop);
        const opponent = this.oppFaceMonsters().some(x => x.targetable !== false);
        return (escape.length && (opponent || this.myMz.filter(x => x.targetable !== false && face(x)).length >= 2) ||
          opponent && !this.isOwnTurn()) ? 122 : -40;
      }
    }
    if (code === C.redNovaDragon && loc === LOC.MZ && this.isBattlePhase() && !this.isOwnTurn()) return 115;

    return -30;
  }

  // ==================== YES / NO / EFFECT_YN (OPCODE 12 / 13 / 30) ====================

  private yesNo(): Decision {
    const opcode = this.p.opcode;
    const source = this.activeSource();
    const code = source.code;
    let yes = false;
    const c = this.p.card ? this.detail(this.p.card) : this.s.cards.find(x => x.controller === 0 && x.code === code &&
      (!source.card || sameSlot(x, source.card)));
    const i = effectIndex(code, source.desc);
    if (opcode === 30 || this.p.description === 30 || this.p.description === 31) {
      const attacker = this.obs.lastAttacker;
      yes = !!attacker && !this.obs.declinedAttacks.has(slot(attacker)) &&
        (this.oppMz.length ? this.oppMz.some(target => this.attackTargetValue(attacker, target) > 0) : !this.obs.directLock);
    } else if (opcode === 13 && this.p.description === C.tyPhon * 16) {
      yes = this.obs.lastIntentCode === C.tyPhon;
    } else if (this.p.forced || c?.forced) {
      yes = true;
    } else if (opcode === 12) {
      if (code === C.soulResonator && this.p.description === 96)
        yes = this.myMz.some(x => BOSS_MONSTERS.has(x.code)) || this.liveGaia();
      else if (c && !disabled(c) && !this.sealed(c) && !this.harmonicBlocks(c)) {
        const guard = code === C.spLittleKnight ? undefined : guardGenericEffectYn(code, source.desc, {
          hasFoeFaceUpMonster: this.oppFaceMonsters().length > 0,
          hasFoeAnyCard: this.oppThreatCards().length > 0,
          foeGyLength: this.oppGy.length,
        });
        yes = guard ?? (this.scoreChainCard(c, source.desc) > 0 ||
          (code === C.boneArchfiend || code === C.scarlightRda || code === C.crimsonResonator) &&
          this.effectTax(this.scoreIdleActivate(c, source.desc), c, i) > 0);
      }
    } else {
      switch (code) {
        case C.trudea: case C.gargoyle2: {
          const body = this.myMz.find(x => x.code === code);
          yes = !!body && this.levelPlan(body, code === C.trudea ? 4 : -4) > this.synchroPairValue(this.myMz);
          break;
        }
        case C.scarredDragonArchfiend:
          yes = this.oppFaceMonsters().some(x => ((x.position ?? POS.ATTACK) & POS.ATTACK) !== 0);
          break;
        case C.legatia: yes = this.oppFaceMonsters().length > 0; break;
        case C.redHypernovaDragon: yes = this.hasExtraCard(C.redNovaDragon); break;
        case C.genexReturnZero: yes = this.oppSz.length > 0; break;
      }
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(o => o.value === value)) return this.fail(`no legal yes/no response for ${code}/${source.desc}`);
    if (yes && code && opcode !== 30 && this.p.description !== 30 && this.p.description !== 31) {
      this.rememberActivation(code, source.desc, source.card);
    }
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${code} effectYn/yesNo`, code);
  }

  // ==================== OPTION (OPCODE 14) ====================

  private option(): Decision {
    const src = this.activeSourceCode();
    const choices = this.choices;
    if (!choices.length) return this.fail('empty option choices');

    if (src === C.boneArchfiend) {
      const target = this.obs.boneTarget;
      const option = (choice: RdaChoice) => {
        const desc = choice.descriptionId ?? Number(choice.label);
        const i = effectIndex(src, desc);
        if (i === 1 || /上升|increase/i.test(choice.label)) return 1;
        if (i === 2 || /下降|decrease/i.test(choice.label)) return -1;
        return 0;
      };
      if (!target || choices.some(x => option(x) === 0)) return this.fail('missing Bone Archfiend target or level descriptions');
      const best = rank(choices, x => this.levelPlan(target, option(x)))[0];
      return this.emit({ value: best.item.value }, `Bone Archfiend level change ${option(best.item)}`, src);
    }
    if (src === C.boulderGolem) {
      const source = this.activeSource().card;
      const body = this.myMz.find(c => c.code === src && (!source || sameSlot(c, source)));
      if (!body) return this.fail('missing Boulder Golem level target');
      const change = (choice: RdaChoice) => 2 - effectIndex(src, choice.descriptionId ?? Number(choice.label));
      if (choices.some(o => ![-1, -2].includes(change(o)))) return this.fail('unknown Boulder Golem level option');
      const best = rank(choices, o => this.levelPlan(body, change(o)))[0];
      return this.emit({ value: best.item.value }, 'Boulder Golem level plan', src);
    }
    if (src === C.emblemaOath && choices.length === 2) {
      const idx = this.obs.darkSynchroLock ? 1 : 0;
      return this.emit({ value: choices[idx].value }, `Emblema Oath mode idx=${idx}`, src);
    }
    if (src === C.crimsonBladerDragon && choices.length === 2) {
      const idx = this.myMz.length < 5 ? 1 : 0;
      return this.emit({ value: choices[idx].value }, `Crimson Blader Dragon idx=${idx}`, src);
    }
    if (src === C.kusarigama && choices.length === 2) {
      const top = this.chainTop();
      const idx = top && top.controller === 1 ? 0 : 1;
      return this.emit({ value: choices[idx].value }, `Kusarigama negate idx=${idx}`, src);
    }
    if (src === C.deckDevastationVirus && choices.length >= 2) {
      const trapHeavy = this.oppSz.length >= 2 || this.oppGy.some(x => ((x.type ?? 0) & TYPE_TRAP) !== 0);
      const idx = trapHeavy ? 1 : 0;
      return this.emit({ value: choices[idx].value }, `Deck Devastation Virus declare idx=${idx}`, src);
    }

    if (choices.length === 1) return this.emit({ value: choices[0].value }, `Only legal option for ${src}`, src);
    return this.fail(`unrecognized options for ${src}: ${choices.map(x => x.label).join(', ')}`);
  }

  // ==================== SELECTION: CARD (15) / TRIBUTE (20) / UNSELECT (26) ====================

  private selection(): Decision {
    const opcode = this.p.opcode;
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const source = this.activeSource();
    const src = source.code;
    const cards = this.pool.map(c => this.detail(c));

    // 1. Battle attack target (strictly isolated)
    if (opcode === 15 && this.obs.lastAttacker && !resolvePromptCardCode(this.p) &&
      (this.p.hint === 549 || !this.p.hint && !src) && isBattleAttackTargetPrompt(this.isOwnTurn(), this.isBattlePhase(), this.obs.chain.length, min, max, cards)) {
      const attacker = this.detail(this.obs.lastAttacker);
      const chosen = rank(cards, c => this.attackTargetValue(attacker, c))[0];
      if (chosen.score <= 0 && this.p.cancelable && !this.obs.declinedAttacks.has(slot(attacker))) {
        this.obs.declinedAttacks.add(slot(attacker));
        return this.emit({ cancel: true }, 'Cancel unprofitable attack', attacker.code);
      }
      const least = chosen.score > 0 ? chosen : rank(cards, c => this.battleReflects(c) ? -atk(attacker) - 5000 :
        -Math.max(0, (((c.position ?? 1) & POS.DEFENSE) ? defVal(c) : atk(c)) - atk(attacker)))[0];
      return this.emit({ indices: [least.index] }, `Attack target ${least.item.code}`, least.item.code);
    }

    if (opcode === 15 && src === C.boneArchfiend && min === 1 && cards.every(c =>
      c.controller === 0 && [LOC.HAND, LOC.MZ, LOC.SZ].some(loc => loc === c.location))) {
      const i = effectIndex(src, source.desc);
      if (i !== 3 || cards.every(c => c.location === LOC.MZ)) {
        const scored = rank(cards, c => i === 3 ? Math.max(this.levelPlan(c, 1), this.levelPlan(c, -1)) :
          this.boneCost(c, source.card));
        if (scored[0]?.score === -Infinity || !scored.length) {
          if (this.p.cancelable) return this.emit({ cancel: true }, 'No safe Bone Archfiend payment', src);
          return this.fail('Bone Archfiend selection has no safe legal card');
        }
        if (i === 3) this.obs.boneTarget = scored[0].item;
        return this.emit({ indices: [scored[0].index] }, i === 3 ? 'Bone Archfiend level target' : 'Bone Archfiend cost', src);
      }
    }

    if (src === C.spLittleKnight && effectIndex(src, source.desc) === 0 &&
        expandFieldFirstSelection(this.p, Number(this.p.hint) || this.obs.hint) &&
        cards.every(c => c.controller === 0) && this.oppGy.some(x => publicGraveRemovalValue(x) >= 65))
      return this.emit({ cancel: true }, 'Open S:P field and grave target list', src);
    if (opcode === 15 && src === C.spLittleKnight && effectIndex(src, source.desc) === 1 &&
        cards.every(c => c.location === LOC.MZ) && (min === 1 || min === 2)) {
      return this.spTargets(cards, min, source.card);
    }

    // 2. Opcode 26 (SelectUnselectCard)
    if (opcode === 26) {
      return this.selectUnselect(src, min, cards);
    }

    if (opcode === 20) {
      const order = rank(cards, c => this.scoreMaterialCard(c, src)).map(x => x.index);
      const find = (at: number, remaining: number, indices: number[]): number[] | undefined => {
        if (!remaining) return sourceFieldSendable(this.p as NativePrompt, indices) ? indices : undefined;
        for (let i = at; i <= order.length - remaining; i++) {
          const group = find(i + 1, remaining - 1, [...indices, order[i]]);
          if (group) return group;
        }
        return undefined;
      };
      for (let n = 0; n <= Math.min(cards.length, max); n++) {
        const group = find(0, n, []);
        if (group) return this.emit({ indices: group }, 'Select legal tribute value', src);
      }
      if (this.p.cancelable) return this.emit({ cancel: true }, 'No legal tribute group', src);
      return this.fail('no legal tribute group');
    }

    if (src === C.crimsonResonator && cards.every(c => c.controller === 0 &&
        (c.location === LOC.DECK || c.location === LOC.HAND))) {
      const group = this.crimsonGroup(cards, min, Math.min(2, max));
      if (!group) return this.fail('no legal Crimson Resonator summon group');
      return this.emit({ indices: group.indices }, `Crimson Resonator summon group with ${group.draws} draws`, src);
    }

    // 3. Material selection
    const isMaterial = isMaterialSelectionPrompt(opcode, src, cards, EXTRA_NON_MATERIAL_UNSELECT, new Set<number>());
    if (isMaterial) {
      const scored = rank(cards, c => this.scoreMaterialCard(c, src));
      const picked = scored.slice(0, min).map(x => x.index);
      return this.emit({ indices: picked }, `Material/Tribute for ${src}: ${picked.map(i => cards[i].code).join(',')}`, src);
    }

    // 4. Opcode 15 (General SelectCard)
    const scored = rank(cards, c => this.scoreSelectCard(c, src));
    let count = min;
    if (max > min) {
      if (src === C.harmonicSaviorDragon) count = Math.min(max, 5);
      else if (src === C.stormDragonBune && cards.every(c => c.location === LOC.GY)) {
        count = Math.min(max, Math.max(min, this.oppThreatCards().length));
      } else if (src === C.fiendishChainRda && cards.every(c => c.location === LOC.HAND)) {
        count = Math.min(max, Math.max(min, this.oppFaceMonsters().length));
      } else if (src === C.darkResonator) {
        count = min;
      } else {
        count = Math.max(min, Math.min(max, scored.filter(x => x.score > 20).length));
      }
    }
    const picked = scored.slice(0, count).map(x => x.index);
    return this.emit({ indices: picked }, `SelectCard for ${src}: ${picked.map(i => cards[i].code).join(',')}`, src);
  }

  private selectUnselect(src: number, min: number, cards: RdaCard[]): Decision {
    const selected = this.p.selected ?? [];
    const finishable = Boolean(this.p.finishable);

    if (src === C.harmonicSaviorDragon && cards.every(c => c.location === LOC.EXTRA)) {
      const limit = Math.min(this.p.max ?? 5, this.harmonicRevealCount([...cards, ...selected]));
      if (finishable && selected.length >= limit) return this.emit({ cancel: true }, 'Harmonic Savior finish reveals', src);
      const scored = rank(cards, c => this.harmonicSendValue(c) * 2 + this.scoreHarmonicReveal(c));
      if (scored.length > 0 && selected.length < limit) {
        return this.emit({ indices: [scored[0].index] }, `Harmonic Savior reveal ${scored[0].item.code}`, scored[0].item.code);
      }
      if (finishable) return this.emit({ cancel: true }, 'Harmonic Savior finish reveals', src);
    }

    if (src === C.fiendishChainRda && cards.every(c => c.location === LOC.HAND)) {
      const oppCount = this.oppFaceMonsters().length;
      const tunerSelected = selected.filter(isTuner).length;
      if (finishable && tunerSelected + 1 >= oppCount && selected.length >= 1) {
        return this.emit({ cancel: true }, 'Fiendish Chain RDA finish hand reveals', src);
      }
      const scored = rank(cards, c => (isTuner(c) ? 100 : 20));
      if (scored.length > 0 && (!finishable || scored[0].score >= 80)) {
        return this.emit({ indices: [scored[0].index] }, `Fiendish Chain RDA reveal ${scored[0].item.code}`, scored[0].item.code);
      }
      if (finishable) return this.emit({ cancel: true }, 'Fiendish Chain RDA finish reveals', src);
    }

    if (src === C.stormDragonBune && cards.every(c => c.location === LOC.GY)) {
      if (finishable && selected.length >= this.oppThreatCards().length) {
        return this.emit({ cancel: true }, 'Storm Dragon Bune finish GY banish', src);
      }
    }

    if (finishable && selected.length >= min) {
      if (src !== C.crimsonResonator || selected.length >= 2) {
        return this.emit({ cancel: true }, `Finish unselect for ${src} (${selected.length})`, src);
      }
    }

    const isMaterial = isMaterialSelectionPrompt(26, src, cards, EXTRA_NON_MATERIAL_UNSELECT, new Set<number>());
    const scored = rank(cards, c => isMaterial ? this.scoreMaterialCard(c, src) : this.scoreSelectCard(c, src));
    if (scored.length === 0) {
      if (finishable || this.p.cancelable) return this.emit({ cancel: true }, `Cancel empty unselect for ${src}`, src);
      return this.fail('empty unselect pool');
    }
    if (finishable && scored[0].score <= 0) {
      return this.emit({ cancel: true }, `Stop unselect for ${src} (best<=0)`, src);
    }
    return this.emit({ indices: [scored[0].index] }, `Unselect pick ${scored[0].item.code} for ${src}`, scored[0].item.code);
  }

  private scoreHarmonicReveal(c: RdaCard): number {
    if (c.code === C.malong) return 150;
    if (c.code === C.enigmataPackbit) return 145;
    if (c.code === C.stormDragonBune) return 130;
    if (c.code === C.kuibelt) return 120;
    if (c.code === C.redRisingDragon) return 90;
    return 80;
  }

  private spTargets(cards: RdaCard[], min: number, source?: RdaPlace): Decision {
    const first = this.obs.spFirstTarget;
    const threatened = this.spThreatened(this.oppChainTop());
    const ranked = rank(cards, c => this.scoreSelectCard(c, C.spLittleKnight) +
      (source && sameSlot(c, source) ? 200 : 0) +
      (threatened.some(x => sameSlot(c, x)) ? 1000 + Number(BOSS_MONSTERS.has(c.code)) * 500 : 0))
      .filter(r => !first || !sameSlot(r.item, first));
    const friendly = ranked.filter(r => r.item.controller === 0);
    const enemy = ranked.find(r => r.item.controller === 1);
    const secondTarget = ranked.find(r => threatened.some(c => sameSlot(r.item, c)) &&
      (first || !friendly[0] || !sameSlot(r.item, friendly[0].item))) ?? enemy;
    // Lua presents our monsters first, then both fields with the first target removed.
    const second = min === 1 && !!(first || enemy);
    const picks = min === 2 ? [friendly[0], secondTarget ?? friendly[1]] :
      [second ? secondTarget ?? friendly[0] : friendly[0]];
    if (picks.some(r => !r)) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'Decline S:P temporary banish', C.spLittleKnight);
      return this.fail('S:P temporary banish lacks legal targets');
    }
    this.obs.spFirstTarget = min === 1 && !second ? picks[0].item : undefined;
    return this.emit({ indices: picks.map(r => r.index) }, 'S:P temporary banish', C.spLittleKnight);
  }

  private scoreMaterialCard(c: RdaCard, src: number): number {
    const bossGuard = guardBossCostScore(c, src, x => BOSS_MONSTERS.has(x.code));
    if (bossGuard !== undefined && src !== C.redHypernovaDragon && src !== C.redSupernovaDragon && src !== C.hotRdaAbyss) {
      return bossGuard;
    }

    if (c.location === LOC.GY) {
      if (c.code === C.redDragonArchfiend || c.code === C.scarredDragonArchfiend) return 120;
      if (RESONATORS.has(c.code)) return 100;
      return 60;
    }
    if (c.controller === 1) return 100 + publicFieldRemovalValue(c, new Set<string>(), { mode: 'send' });

    if (c.code === C.scarredDragonArchfiend) return 140;
    if (c.code === C.boulderGolem) return 136;
    if (c.code === C.redRisingDragon) return 134;
    if (c.code === C.crimsonKingFlameCrime) return 132;
    if (c.code === C.gargoyle2) return 130;
    if (c.code === C.druiswurm) return 128;
    if (c.code === C.visionResonator || c.code === C.synkronResonator) return 125;
    if (c.code === C.boneArchfiend || c.code === C.powerViceDragon || c.code === C.magnamhut) return 118;
    if (c.code === C.soulResonator || c.code === C.crimsonResonator || c.code === C.darkResonator) return 115;
    if (c.code === C.redDragonArchfiend && this.isTurnOne()) return 135;
    if (BOSS_MONSTERS.has(c.code)) return -120;
    return 70 - atk(c) / 100;
  }

  private scoreSelectCard(c: RdaCard, src: number): number {
    if (src === C.crimsonDragon && c.location === LOC.MZ) return this.crimsonTargetValue(c);
    if (src === C.disPater && c.location === LOC.BANISHED) {
      const i = effectIndex(src, this.activeSource().desc);
      if (i === 0 || i === 1) return (c.controller === (i === 0 ? 1 : 0) ? 200 : -300) +
        (c.controller === 1 ? publicGraveRemovalValue(c) : Number(c.code === C.visionResonator) * 70 -
          Number(BOSS_MONSTERS.has(c.code)) * 100 - atk(c) / 100);
    }
    if (src === C.spLittleKnight && effectIndex(src, this.activeSource().desc) === 0 && c.controller === 0)
      return -150 - Number(BOSS_MONSTERS.has(c.code)) * 120;
    if (c.controller === 1 && (c.location === LOC.MZ || c.location === LOC.SZ)) {
      const mode: RemovalMode = (src === C.cosmicCyclone || src === C.chaosAngel || src === C.stormDragonBune || src === C.phalanx || src === C.spLittleKnight)
        ? 'banish'
        : (src === C.malong || src === C.tyPhon) ? 'return'
        : (src === C.druiswurm) ? 'send'
        : 'destroy';
      if (src === C.imperm || src === C.veiler || src === C.hotRdaAbyss || src === C.fiendishChainRda || src === C.bookOfMoon || src === C.blizzard) {
        const threat = this.obs.chain.findLast(x => x.controller === 1 && !x.solved && !x.negated);
        const exact = threat && sameSlot(c, threat) && c.code === threat.code && !disabled(c);
        return 100 + publicNegationTargetValue(c) + Number(exact) * 1000 - Number(disabled(c)) * 80;
      }
      return 100 + publicFieldRemovalValue(c, new Set<string>(), { mode });
    }

    if ((src === C.magnamhut || src === C.druiswurm) && c.location === LOC.GY) return this.bystialCostValue(c);
    if (c.controller === 1 && c.location === LOC.GY) return 120 + publicGraveRemovalValue(c);

    if (c.location === LOC.DECK) {
      if (src === C.soulResonator) {
        if (c.code === C.boneArchfiend) return 180;
        if (c.code === C.visionResonator) return 145;
        if (c.code === C.crimsonKingFlameCrime) return 130;
        if (c.code === C.darkResonator) return 125;
        if (c.code === C.skullMeister) return 110;
        return 70;
      }
      if (src === C.powerViceDragon || src === C.resonatorCall || src === C.stoneSweeper) {
        if (!this.myHand.some(x => x.code === C.soulResonator) && c.code === C.soulResonator) return 180;
        if (c.code === C.darkResonator && !this.myHand.some(x => x.code === C.darkResonator)) return 160;
        if (c.code === C.crimsonResonator && this.myMz.length === 0) return 155;
        if (c.code === C.visionResonator) return 148;
        if (c.code === C.synkronResonator) return 135;
        return 80;
      }
      if (src === C.boneArchfiend || src === C.foolishBurial) {
        const hasGaia = this.myHand.some(x => x.code === C.crimsonGaia) || this.mySz.some(x => x.code === C.crimsonGaia);
        const hasLv3TunerOnField = this.myMz.some(x => face(x) && isTuner(x) && lv(x) === 3);
        const canRedRisingLine = src === C.boneArchfiend && hasLv3TunerOnField && this.hasExtraCard(C.redRisingDragon)
          && !this.myGy.some(x => x.code === C.crimsonResonator) && !this.myMz.some(x => x.code === C.crimsonResonator);
        if (canRedRisingLine && c.code === C.crimsonResonator) return 210; // Unlock 1-card Red Rising -> Crimson -> 2 Resonators!
        if (c.code === C.visionResonator && !hasGaia) return 190;
        if (c.code === C.crimsonResonator && !this.myGy.some(x => x.code === C.crimsonResonator)) return 175;
        if (c.code === C.boneArchfiend && src === C.foolishBurial) return 165;
        if (c.code === C.visionResonator) return 150;
        return 80;
      }
      if (src === C.crimsonResonator) {
        if (c.code === C.visionResonator) return 180;
        if (c.code === C.synkronResonator) return 170;
        if (c.code === C.soulResonator) return 160;
        if (c.code === C.darkResonator) return 145;
        return 90;
      }
      if (src === C.visionResonator || src === C.crimsonGaia || src === C.crimsonKing) {
        const hasGaia = this.myHand.some(x => x.code === C.crimsonGaia) || this.mySz.some(x => x.code === C.crimsonGaia);
        const hasSoulAccess = this.myHand.some(x => x.code === C.soulResonator) || this.obs.ownNormalSummons > 0;
        if (c.code === C.crimsonGaia && !hasGaia) return 195;
        if (c.code === C.soulResonator && !hasSoulAccess) return 185;
        if (c.code === C.redZone && !this.mySz.some(x => x.code === C.redZone) && !this.myHand.some(x => x.code === C.redZone)) return 178;
        if (c.code === C.sovereignPulse && !this.mySz.some(x => x.code === C.sovereignPulse) && !this.myHand.some(x => x.code === C.sovereignPulse)) return 174;
        if (c.code === C.fiendishChainRda && !this.mySz.some(x => x.code === C.fiendishChainRda) && !this.myHand.some(x => x.code === C.fiendishChainRda)) return 170;
        if (c.code === C.crimsonCall && !this.myHand.some(x => x.code === C.crimsonCall)) return 162;
        if (c.code === C.boneArchfiend && !this.myHand.some(x => x.code === C.boneArchfiend)) return 150;
        if (c.code === C.soulResonator) return 60;
        return 90;
      }
      if (src === C.lubellion) {
        if (c.code === C.brandedRegained) return 190;
        if (c.code === C.magnamhut) return 175;
        if (c.code === C.druiswurm) return 160;
        return 80;
      }
      if (src === C.primera || src === C.auxila || src === C.emblemaOath || src === C.standUpCenturion || src === C.trudea) {
        const hasStandUp = this.myHand.some(x => x.code === C.standUpCenturion) || this.mySz.some(x => x.code === C.standUpCenturion);
        const hasAwakening = this.myHand.some(x => x.code === C.trueAwakening) || this.mySz.some(x => x.code === C.trueAwakening);
        const hasPhalanx = this.myHand.some(x => x.code === C.phalanx) || this.mySz.some(x => x.code === C.phalanx);
        if (c.code === C.standUpCenturion && !hasStandUp) return 190;
        if (c.code === C.trueAwakening && !hasAwakening && this.mySz.some(x => face(x) && CENTURION_MONSTERS.has(x.code))) return 188;
        if (c.code === C.primera && !this.mySz.some(x => x.code === C.primera) && !this.myHand.some(x => x.code === C.primera)) return 182;
        if (c.code === C.trudea && !this.mySz.some(x => x.code === C.trudea) && !this.myHand.some(x => x.code === C.trudea)) return 176;
        if (c.code === C.trueAwakening && !hasAwakening) return 172;
        if (c.code === C.phalanx && !hasPhalanx) return 168;
        if (c.code === C.gargoyle2) return 160;
        if (c.code === C.standUpCenturion) return 40;
        return 90;
      }
      if (src === C.magnamhut) {
        if (c.code === C.powerViceDragon) return 175;
        if (c.code === C.lubellion) return 168;
        if (c.code === C.druiswurm) return 162;
        if (c.code === C.harmonicSaviorDragon) return 158;
        return 90;
      }
      if (src === C.crimsonKingFlameCrime) {
        if (c.code === C.sovereignPulse) return 150;
        if (c.code === C.deckDevastationVirus) return 130;
        return 90;
      }
      return 80;
    }

    if (c.location === LOC.EXTRA) {
      if (src === C.standUpCenturion && effectIndex(src, this.activeSource().desc) === 1)
        return this.scoreIdleSpecialSummon(c);
      if (src === C.harmonicSaviorDragon)
        return this.harmonicSendValue(c) + Number(!BOSS_MONSTERS.has(c.code)) * 35 - this.scoreIdleSpecialSummon(c) / 4;
      if (src === C.crimsonDragon) {
        if (c.code === C.cosmicBlazar) return 195;
        if (c.code === C.redSupernovaDragon) return 180;
        if (c.code === C.redHypernovaDragon) return 175;
        return 100;
      }
      if (c.code === C.redDragonArchfiend) return 160;
      if (c.code === C.redNovaDragon) return 155;
      return 90;
    }

    if (c.controller === 0 && c.location === LOC.HAND) {
      if (c.code === C.visionResonator) return 180;
      if (c.code === C.boneArchfiend) return 160;
      if (c.code === C.crimsonResonator && this.myMz.length > 0) return 150;
      if (c.code === C.gargoyle2) return 140;
      if (c.code === C.synkronResonator) return 120;
      if (c.code === C.obsessiveUvualoop) return 115;
      if (c.code === C.soulResonator || c.code === C.crimsonGaia || c.code === C.powerViceDragon) return 15;
      if (GENERIC_HANDTRAPS.has(c.code)) return 30;
      return 70;
    }

    if (c.controller === 0 && (c.location === LOC.GY || c.location === LOC.BANISHED)) {
      if (src === C.redRisingDragon) {
        if (c.code === C.crimsonResonator) return 195;
        if (c.code === C.visionResonator) return 160;
        if (c.code === C.soulResonator) return 155;
        if (c.code === C.synkronResonator) return 145;
        return 100;
      }
      if (src === C.disPater || src === C.redZone || src === C.sovereignPulse || src === C.stormDragonBune || src === C.hotRdaBane || src === C.redNovaBurningSoul) {
        if (c.code === C.redHypernovaDragon) return 195;
        if (c.code === C.redSupernovaDragon) return 190;
        if (c.code === C.hotRdaAbyss) return 182;
        if (c.code === C.crimsonKing) return 178;
        if (c.code === C.scarredDragonArchfiend) return 174;
        if (c.code === C.disPater) return 172;
        if (c.code === C.redDragonArchfiend) return 165;
        if (c.code === C.soulResonator || c.code === C.crimsonGaia) return 150;
        return 80 + atk(c) / 50;
      }
      if (src === C.hotRdaAbyss && effectIndex(src, this.activeSource().desc) === 1)
        return this.abyssRevivalValue(c);
      if (src === C.quetzalcoatl) return this.quetzalcoatlTargetValue(c);
      if (src === C.synkronResonator) {
        if (c.code === C.soulResonator) return 175;
        if (c.code === C.crimsonResonator) return 165;
        if (c.code === C.visionResonator) return 155;
        return 100;
      }
      if (src === C.auxila || src === C.legatia) {
        if (c.code === C.primera) return 180;
        if (c.code === C.trudea) return 170;
        if (c.code === C.gargoyle2) return 160;
        return 100;
      }
      if (src === C.boulderGolem) {
        if (c.code === C.soulResonator) return 180;
        if (c.code === C.crimsonResonator) return 172;
        if (c.code === C.boneArchfiend) return 165;
        return 100;
      }
      if (src === C.brandedRegained) {
        if (c.code === C.magnamhut) return 180;
        if (c.code === C.druiswurm) return 175;
        return 120;
      }
      if (src === C.obsessiveUvualoop || src === C.magnamhut || src === C.druiswurm || src === C.genexReturnZero) {
        if (c.code === C.redRisingDragon || c.code === C.crimsonBladerDragon || c.code === C.kuibelt) return 150;
        if (BOSS_MONSTERS.has(c.code)) return 40;
        return 110;
      }
      return 80 + atk(c) / 100;
    }

    if (c.controller === 0 && (c.location === LOC.MZ || c.location === LOC.SZ)) {
      if (src === C.boneArchfiend) return this.boneCost(c, this.activeSource().card);
      if (src === C.spLittleKnight) {
        if (c.code === C.spLittleKnight) return 190;
        return BOSS_MONSTERS.has(c.code) ? -100 : 60;
      }
      if (src === C.trueAwakening || src === C.gargoyle2) {
        if (c.code === C.gargoyle2) return 160;
        if (c.code === C.trudea) return 145;
        if (c.code === C.primera) return 130;
        return 80;
      }
      if (src === C.quetzalcoatl) {
        if (c.code === C.redRisingDragon || c.code === C.crimsonBladerDragon) return 170;
        if (c.code === C.redDragonArchfiend || c.code === C.scarredDragonArchfiend) return 150;
        return 90 - atk(c) / 100;
      }
      if (BOSS_MONSTERS.has(c.code)) return -150;
      return 30;
    }

    return 20;
  }

  // ==================== SELECT_SUM (OPCODE 23 — SYNCHRO MATERIAL DP!) ====================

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
    const order = rank(pool, x => {
      const center = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === LOC.MZ) * 30 + center;
      if (this.sealed(x)) return -1000;
      const columnTrap = this.oppSz.some(c => c.sequence === 4 - x.sequence && !face(c));
      const isLink = Boolean(this.obs.lastIntentCard && ((this.obs.lastIntentCard.type ?? 0) & TYPE_LINK));
      if (x.location === LOC.MZ) return Number(x.controller === 0) * 100 + Number(isLink === (x.sequence >= 5)) * 30 + center;
      return Number(x.controller === 0) * 100 + (columnTrap ? -20 : 10) + center;
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} zone(s)`);
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p) || this.activeSourceCode();
    if (!this.choices.length) return this.fail('invalid native position');
    const smallMonsters = new Set<number>([
      C.soulResonator, C.crimsonResonator, C.visionResonator, C.synkronResonator,
      C.darkResonator, C.chainResonator, C.primera, C.trudea, C.gargoyle2,
      C.boneArchfiend, C.obsessiveUvualoop, C.crimsonDragon,
    ]);
    const c = this.p.card ? this.detail(this.p.card) : { code, controller: 0, location: LOC.MZ, sequence: 0 };
    const cardAtk = atk(c);
    const canAttack = this.isOwnTurn() && this.s.turn > 1 && this.s.phase !== MAIN2 && !smallMonsters.has(code);
    let preferred: 1 | 4;
    if (smallMonsters.has(code) || this.isTurnOne() || !this.isOwnTurn()) {
      preferred = POS.DEFENSE;
    } else if (canAttack && cardAtk >= 2000) {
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
      // Opcode 21: chain order (protect key searchers with chain blocking!)
      if (c.code === C.soulResonator || c.code === C.crimsonKing || c.code === C.primera || c.code === C.auxila) return 100;
      if (c.code === C.scarredDragonArchfiend || c.code === C.visionResonator || c.code === C.synkronResonator) return 300;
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
    const count = this.p.count ?? 1;
    const key = this.p.opcode === 140 ? 'race' : 'attribute';
    const order = rank(this.choices, o => this.oppMz.filter(c => face(c) && ((c[key] ?? 0) & o.value) !== 0).length);
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${key}`);
  }

  private declareCard(): Decision {
    const catalog = this.p.announceCards ?? [];
    const pick = catalog.find(c => c.code === C.ash)?.code ?? catalog[0]?.code ?? C.ash;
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

export class RedDragonArchfiendPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: RdaDeck;
  private readonly observation = new Observation();
  private readonly trace: Trace[] = [];
  private decisions = 0;

  constructor(deck: RdaDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff)))) {
      throw new Error('RedDragonArchfiendPilot: expected physical Main, Extra and optional Side Deck passcodes');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard)
      || !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END)
      || !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x))) {
      throw new Error('RedDragonArchfiendPilot: invalid visible native state');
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
    const { turn, darkSynchroLock, darkDragonSynchroLock, synchroLock, oppSpecialSummons } = this.observation;
    return {
      program: 'rda' as const,
      turn,
      decisions: this.decisions,
      locks: { darkSynchro: darkSynchroLock, darkDragonSynchro: darkDragonSynchroLock, synchro: synchroLock },
      oppSpecialSummons,
      terminals: {
        hypernova: C.redHypernovaDragon,
        supernova: C.redSupernovaDragon,
        burningSoul: C.redNovaBurningSoul,
        abyss: C.hotRdaAbyss,
        disPater: C.disPater,
        crimsonKing: C.crimsonKing,
        blazar: C.cosmicBlazar,
        returnZero: C.genexReturnZero,
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
