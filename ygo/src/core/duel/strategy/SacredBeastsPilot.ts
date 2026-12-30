import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard, publicMonsterTargetable,
  publicEffectSpecialSummons, publicNegationTargetValue,
} from './SharedPublicEffects.ts';
import type { PublicEffect } from './SharedPublicEffects.ts';
import { DRAW_HAND_TRAPS, drawHandTrapScore, expandFieldFirstSelection, isDrawTax } from './SharedUtilityPolicy.ts';

export const SB_CARDS = {
  // Core Sacred Beasts Main & Extra Deck
  hamon: 50251045, // 罪祸之三幻魔-降雷皇 哈蒙
  raviel: 96345184, // 无穷之三幻魔-幻魔皇 拉比艾尔
  uria: 23856331, // 劫火之三幻魔-神炎皇 乌利亚
  martyr: 59138498, // 三幻魔的殉教者
  worldMaker: 22734799, // 三幻魔的操世者
  liberation: 38776201, // 三幻魔解放
  thunderbolt: 1259915, // 三幻魔的霹雳
  lostParadise: 65861210, // 三幻魔的失乐园
  abyssTrap: 86132414, // 三幻魔的神渊
  combinedSlaughter: 50147815, // 三幻魔合杀
  armityleChaos: 7894706, // 混沌之三幻魔

  // Thunder & Rank 10 Sub-engines
  thunderCall: 89753095, // 神鸣
  colossus: 15291624, // 超雷龙-雷龙
  varudras: 70636044, // 终戒超兽-武尔德拉斯
  gustavMax: 56910167, // 超重型炮塔列车 古斯塔夫最大炮
  gustavRocket: 92359409, // 超重型炮塔列车 古斯塔夫火箭大炮

  // Fiendsmith Sub-engine
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  lacrimaMain: 28803166, // 红泪之魔 落泪
  fabledLurrie: 97651498, // 魔轰神 路里
  tract: 98567237, // 刻魔的咏圣
  paradiseTrap: 99989863, // 刻魔的乐园
  requiem: 2463794, // 刻魔的镇魂棺
  sequence: 49867899, // 刻魔的大圣棺
  agnumday: 32991300, // 刻魔的神圣棺
  desirae: 82135803, // 刻魔 震怒之日
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  aerialEater: 93860227, // 优丽的灵镜姬

  // Branded & Tech Main / Extra Deck
  fallenAndVirtuous: 30271097, // 落胤与圣女
  albionBranded: 87746184, // 烙印龙 白界龙
  soulCard: 7044562, // 魂之卡
  loneWanderer: 24203749, // 天下独步之大义贼
  kristya: 59509952, // 大天使 克里斯提亚
  fourArmiesAngel: 42410161, // 四军之具象天使
  naturiaExterio: 99916754, // 自然木龙兽

  // Generic Link Extra Deck
  spLittleKnight: 29301450, // S：P小夜骑士
  ipMasquerena: 65741786, // I：P百变莱娜
  anima: 94259633, // 纳祭之魔·阿尼玛
  linkuriboh: 41999284, // 连接栗子球
  linkSpider: 98978921, // 连接蜘蛛
  barricadeborgBlocker: 13117073, // 警卫 路障山巨人
  crossSheep: 50277355, // 交织绵羊
  dharc: 8264361, // 暗影之暗灵使 达克
  moonOfClosedHeaven: 71818935, // 闭锁天之月
  charmerFourFlowers: 27519978, // 四花缭乱之灵使
  protectcodeTalker: 58036229, // 保护码语者
  accesscode: 86066372, // 访问码语者
  firewallDragon: 5043010, // 防火龙
  dhyana: 7594154, // 禅那之追傩仪姬
  multidriveDragon: 13203964, // 完美电子多元驱动蛇·神龙
  underworldGoddess: 98127546, // 闭锁世界的冥神

  // Handtraps & Staples
  ash: 14558127, // 灰流丽
  maxx: 23434538, // 增殖的G
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  ogre: 59438930, // 幽鬼兔
  veiler: 97268402, // 效果遮蒙者
  belle: 73642296, // 屋敷童
  droll: 94145021, // 小丑与锁鸟
  nibiru: 27204311, // 原始生命态 尼比鲁
  imperm: 10045474, // 无限泡影
} as const;

const C = SB_CARDS;
const LOC = SHARED_LOC;
const POS = SHARED_POS;

const MAIN1 = 0x04;
const BATTLE_START = 0x08;
const DAMAGE = 0x20;
const BATTLE = 0x80;
const MAIN2 = 0x100;
const END = 0x200;

const TYPE_MONSTER = 0x1;
const TYPE_SPELL = 0x2;
const TYPE_TRAP = 0x4;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;

const ATTR_EARTH = 0x01;
const ATTR_WATER = 0x02;
const ATTR_FIRE = 0x04;
const ATTR_WIND = 0x08;
const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;

const RACE_WARRIOR = 0x1;
const RACE_SPELLCASTER = 0x2;
const RACE_FAIRY = 0x4;
const RACE_FIEND = 0x8;
const RACE_ZOMBIE = 0x10;
const RACE_MACHINE = 0x20;
const RACE_AQUA = 0x40;
const RACE_PYRO = 0x80;
const RACE_ROCK = 0x100;
const RACE_WINGED_BEAST = 0x200;
const RACE_INSECT = 0x800;
const RACE_THUNDER = 0x1000;
const RACE_DRAGON = 0x2000;
const RACE_BEAST = 0x4000;
const RACE_PSYCHIC = 0x100000;
const RACE_WYRM = 0x800000;
const RACE_CYBERSE = 0x1000000;

const SACRED_BEAST_LV10 = new Set<number>([C.hamon, C.raviel, C.uria]);
const SACRED_BEAST_MONSTERS = new Set<number>([C.hamon, C.raviel, C.uria, C.martyr, C.worldMaker]);
const FIENDSMITH_CARDS = new Set<number>([
  C.engraver, C.lacrimaMain, C.tract, C.paradiseTrap,
  C.requiem, C.sequence, C.agnumday, C.desirae,
]);

const BOSS_MONSTERS = new Set<number>([
  C.varudras, C.armityleChaos, C.colossus, C.desirae, C.caesar,
  C.gustavRocket, C.underworldGoddess, C.multidriveDragon, C.firewallDragon,
  C.kristya, C.fourArmiesAngel, C.naturiaExterio,
  C.hamon, C.raviel, C.uria,
]);

const NON_MATERIAL_UNSELECT = new Set<number>([
  C.lostParadise, C.hamon, C.raviel, C.uria, C.worldMaker,
  C.liberation, C.tract, C.desirae, C.agnumday, C.sequence,
]);

const FUSION_SOURCES = new Set<number>([
  C.armityleChaos, C.sequence, C.tract, C.combinedSlaughter, C.aerialEater,
]);

const STATIC_LEVELS: Readonly<Record<number, number>> = {
  [C.hamon]: 10, [C.raviel]: 10, [C.uria]: 10,
  [C.martyr]: 1, [C.worldMaker]: 8, [C.armityleChaos]: 10,
  [C.colossus]: 8, [C.varudras]: 10, [C.gustavMax]: 10, [C.gustavRocket]: 10,
  [C.engraver]: 6, [C.lacrimaMain]: 4, [C.fabledLurrie]: 1,
  [C.desirae]: 9, [C.caesar]: 6, [C.aerialEater]: 6,
  [C.albionBranded]: 8, [C.loneWanderer]: 10, [C.kristya]: 8,
  [C.fourArmiesAngel]: 10, [C.naturiaExterio]: 10,
  [C.ash]: 3, [C.maxx]: 2, [C.fuwalos]: 4, [C.purulia]: 4,
  [C.ogre]: 3, [C.veiler]: 1, [C.belle]: 3, [C.droll]: 1, [C.nibiru]: 11,
};

const STATIC_ATTRS: Readonly<Record<number, number>> = {
  [C.hamon]: ATTR_LIGHT, [C.raviel]: ATTR_DARK, [C.uria]: ATTR_FIRE,
  [C.martyr]: ATTR_DARK, [C.worldMaker]: ATTR_LIGHT, [C.armityleChaos]: ATTR_DARK,
  [C.colossus]: ATTR_DARK, [C.varudras]: ATTR_DARK, [C.gustavMax]: ATTR_EARTH, [C.gustavRocket]: ATTR_EARTH,
  [C.engraver]: ATTR_LIGHT, [C.lacrimaMain]: ATTR_LIGHT, [C.fabledLurrie]: ATTR_LIGHT,
  [C.requiem]: ATTR_LIGHT, [C.sequence]: ATTR_LIGHT, [C.agnumday]: ATTR_LIGHT,
  [C.desirae]: ATTR_LIGHT, [C.caesar]: ATTR_WATER, [C.aerialEater]: ATTR_DARK,
  [C.albionBranded]: ATTR_DARK, [C.loneWanderer]: ATTR_WIND, [C.kristya]: ATTR_LIGHT,
  [C.fourArmiesAngel]: ATTR_LIGHT, [C.naturiaExterio]: ATTR_EARTH,
  [C.spLittleKnight]: ATTR_DARK, [C.ipMasquerena]: ATTR_DARK, [C.anima]: ATTR_DARK,
  [C.linkuriboh]: ATTR_DARK, [C.linkSpider]: ATTR_EARTH, [C.barricadeborgBlocker]: ATTR_DARK,
  [C.crossSheep]: ATTR_EARTH, [C.dharc]: ATTR_DARK, [C.moonOfClosedHeaven]: ATTR_LIGHT,
  [C.charmerFourFlowers]: ATTR_LIGHT, [C.protectcodeTalker]: ATTR_DARK,
  [C.accesscode]: ATTR_DARK, [C.firewallDragon]: ATTR_LIGHT,
  [C.dhyana]: ATTR_DARK, [C.multidriveDragon]: ATTR_EARTH, [C.underworldGoddess]: ATTR_LIGHT,
  [C.ash]: ATTR_FIRE, [C.maxx]: ATTR_EARTH, [C.fuwalos]: ATTR_WIND, [C.purulia]: ATTR_WATER,
  [C.ogre]: ATTR_LIGHT, [C.veiler]: ATTR_LIGHT, [C.belle]: ATTR_EARTH,
  [C.droll]: ATTR_WIND, [C.nibiru]: ATTR_LIGHT,
};

const STATIC_RACES: Readonly<Record<number, number>> = {
  [C.hamon]: RACE_THUNDER, [C.raviel]: RACE_FIEND, [C.uria]: RACE_PYRO,
  [C.martyr]: RACE_FIEND, [C.worldMaker]: RACE_THUNDER, [C.armityleChaos]: RACE_FIEND,
  [C.colossus]: RACE_THUNDER, [C.varudras]: RACE_WYRM,
  [C.gustavMax]: RACE_MACHINE, [C.gustavRocket]: RACE_MACHINE,
  [C.engraver]: RACE_FIEND, [C.lacrimaMain]: RACE_FIEND, [C.fabledLurrie]: RACE_FIEND,
  [C.requiem]: RACE_FIEND, [C.sequence]: RACE_FIEND, [C.agnumday]: RACE_FIEND,
  [C.desirae]: RACE_FIEND, [C.caesar]: RACE_FIEND, [C.aerialEater]: RACE_FIEND,
  [C.albionBranded]: RACE_DRAGON, [C.loneWanderer]: RACE_WARRIOR, [C.kristya]: RACE_FAIRY,
  [C.fourArmiesAngel]: RACE_FAIRY, [C.naturiaExterio]: RACE_BEAST,
  [C.spLittleKnight]: RACE_WARRIOR, [C.ipMasquerena]: RACE_CYBERSE, [C.anima]: RACE_SPELLCASTER,
  [C.linkuriboh]: RACE_CYBERSE, [C.linkSpider]: RACE_CYBERSE, [C.barricadeborgBlocker]: RACE_MACHINE,
  [C.crossSheep]: RACE_BEAST, [C.dharc]: RACE_SPELLCASTER, [C.moonOfClosedHeaven]: RACE_FIEND,
  [C.charmerFourFlowers]: RACE_SPELLCASTER, [C.protectcodeTalker]: RACE_CYBERSE,
  [C.accesscode]: RACE_CYBERSE, [C.firewallDragon]: RACE_CYBERSE,
  [C.dhyana]: RACE_MACHINE, [C.multidriveDragon]: RACE_CYBERSE, [C.underworldGoddess]: RACE_FIEND,
  [C.ash]: RACE_ZOMBIE, [C.maxx]: RACE_INSECT, [C.fuwalos]: RACE_WINGED_BEAST,
  [C.purulia]: RACE_AQUA, [C.ogre]: RACE_PSYCHIC, [C.veiler]: RACE_SPELLCASTER,
  [C.belle]: RACE_ZOMBIE, [C.droll]: RACE_SPELLCASTER, [C.nibiru]: RACE_ROCK,
};

const STATIC_ATK: Readonly<Record<number, number>> = {
  [C.hamon]: 4000, [C.raviel]: 4000, [C.uria]: 0,
  [C.martyr]: 0, [C.worldMaker]: 2300, [C.armityleChaos]: 5000,
  [C.colossus]: 2600, [C.varudras]: 3000, [C.gustavMax]: 3000, [C.gustavRocket]: 5000,
  [C.engraver]: 1800, [C.lacrimaMain]: 1200, [C.fabledLurrie]: 200,
  [C.requiem]: 600, [C.sequence]: 1200, [C.agnumday]: 1800,
  [C.desirae]: 2800, [C.caesar]: 2800, [C.aerialEater]: 2000,
  [C.albionBranded]: 2500, [C.loneWanderer]: 2500, [C.kristya]: 2800,
  [C.fourArmiesAngel]: 3000, [C.naturiaExterio]: 2800,
  [C.spLittleKnight]: 1600, [C.ipMasquerena]: 800, [C.anima]: 0,
  [C.linkuriboh]: 300, [C.linkSpider]: 1000, [C.barricadeborgBlocker]: 1000,
  [C.crossSheep]: 700, [C.dharc]: 1850, [C.moonOfClosedHeaven]: 1200,
  [C.charmerFourFlowers]: 1850, [C.protectcodeTalker]: 2300,
  [C.accesscode]: 2300, [C.firewallDragon]: 2500,
  [C.dhyana]: 0, [C.multidriveDragon]: 5000, [C.underworldGoddess]: 3000,
  [C.ash]: 0, [C.maxx]: 500, [C.fuwalos]: 100, [C.purulia]: 100,
  [C.ogre]: 0, [C.veiler]: 0, [C.belle]: 0, [C.droll]: 0, [C.nibiru]: 3000,
};

const SPELL_CODES = new Set<number>([
  C.liberation, C.thunderbolt, C.lostParadise, C.thunderCall,
  C.tract, C.fallenAndVirtuous, C.soulCard,
]);

const TRAP_CODES = new Set<number>([
  C.abyssTrap, C.combinedSlaughter, C.paradiseTrap, C.imperm,
]);

const LINK_CODES = new Set<number>([
  C.requiem, C.sequence, C.agnumday, C.spLittleKnight, C.ipMasquerena,
  C.anima, C.linkuriboh, C.linkSpider, C.barricadeborgBlocker, C.crossSheep,
  C.dharc, C.moonOfClosedHeaven, C.charmerFourFlowers, C.protectcodeTalker,
  C.accesscode, C.firewallDragon, C.dhyana, C.multidriveDragon, C.underworldGoddess,
]);

export interface SacredBeastsDeck {
  main: number[];
  extra: number[];
  side?: number[];
}

export interface SbCard extends GuardrailCard {
  description?: number;
  attribute?: number;
  race?: number;
  baseDefense?: number;
  parameter?: number;
  available?: number;
  forced?: boolean;
  equipped?: boolean;
  equipTarget?: SbPlace;
  status?: number;
  destructible?: boolean;
  overlays?: readonly number[];
  tribute?: number;
}

export interface SbPlace {
  controller: number;
  location: number;
  sequence: number;
}

export interface SbChoice {
  value: number;
  label: string;
  card?: SbCard;
  descriptionId?: number;
}

export interface SbPrompt extends GuardrailPrompt {
  choices?: SbChoice[];
  cards?: SbCard[];
  selected?: SbCard[];
  mandatory?: SbCard[];
  places?: SbPlace[];
  count?: number;
  min?: number;
  max?: number;
  target?: number;
  mode?: number;
  hint?: number;
  forced?: boolean;
  announceCards?: SbCard[];
  card?: SbCard;
}

export interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: [number, number];
  cards: SbCard[];
  counts?: unknown[];
  prompt?: SbPrompt | null;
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
  targets: SbPlace[];
  negateLink?: number;
  negated?: boolean;
  solved?: boolean;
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

function validCard(c: unknown): c is SbCard {
  if (!c || typeof c !== 'object') return false;
  const x = c as Partial<SbCard>;
  return integer(x.code, 0) && integer(x.controller, 0, 1) && integer(x.location, 0) && integer(x.sequence, 0);
}

function validPlace(p: unknown): p is SbPlace {
  if (!p || typeof p !== 'object') return false;
  const x = p as Partial<SbPlace>;
  return integer(x.controller, 0, 1) && integer(x.location, 0) && integer(x.sequence, 0);
}

function face(c: SbCard): boolean {
  return ((c.position ?? POS.FACE_UP) & POS.FACE_UP) !== 0;
}

function atk(c: SbCard): number {
  const v = c.attack ?? c.baseAttack;
  if (v !== undefined && v > 0) return v;
  return STATIC_ATK[c.code] ?? Math.max(0, v ?? 0);
}

function defVal(c: SbCard): number {
  return Math.max(0, c.defense ?? c.baseDefense ?? 0);
}

function lv(c: SbCard): number {
  const raw = c.level ?? 0;
  if (raw > 0) return raw & 0xff;
  return STATIC_LEVELS[c.code] ?? 0;
}

function attrOf(c: SbCard): number {
  return c.attribute || STATIC_ATTRS[c.code] || 0;
}

function raceOf(c: SbCard): number {
  return c.race || STATIC_RACES[c.code] || 0;
}

function isLink(c: SbCard): boolean {
  return ((c.type ?? 0) & TYPE_LINK) !== 0 || LINK_CODES.has(c.code);
}

function isMonster(c: SbCard): boolean {
  return ((c.type ?? 0) & TYPE_MONSTER) !== 0 || c.location === LOC.MZ || (c.code in STATIC_LEVELS) || LINK_CODES.has(c.code);
}

function majorTypeOf(c: SbCard): number {
  const t = c.type ?? 0;
  if (t & TYPE_SPELL) return TYPE_SPELL;
  if (t & TYPE_TRAP) return TYPE_TRAP;
  if (t & TYPE_MONSTER) return TYPE_MONSTER;
  if (SPELL_CODES.has(c.code)) return TYPE_SPELL;
  if (TRAP_CODES.has(c.code)) return TYPE_TRAP;
  if (c.location === LOC.MZ || (c.code in STATIC_LEVELS) || LINK_CODES.has(c.code)) return TYPE_MONSTER;
  return 0;
}

function sameSlot(a: { controller: number; location: number; sequence: number },
  b: { controller: number; location: number; sequence: number }): boolean {
  return a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
}

function rank<T>(items: readonly T[], score: (item: T, index: number) => number): Array<{ item: T; index: number; score: number }> {
  return items
    .map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function choiceKind(o: SbChoice): 'summon' | 'spsummon' | 'activate' | 'mset' | 'sset' | 'reposition' | 'attack' | 'battle' | 'main2' | 'end' | 'pass' | 'other' {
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
  equips = new Map<string, SbPlace>();
  turn = 0;
  processed = 0;
  selectionHint = 0;
  chain: ChainEntry[] = [];
  lastChainSource = 0;
  lastChainDesc = 0;
  lastIntentCode = 0;
  lastIntentDesc = 0;
  lastIntentCard: SbCard | null = null;
  lastAttacker: SbCard | null = null;
  thunderActivatedInHand = false;
  oppSpecialSummons = 0;
  ownNormalSummons = 0;
  enemyTaxes = new Map<number, number>();
  ownTax = false;
  drawLocked = false;
  noDirect = false;
  spFirst?: SbPlace;
  dhyanaHandMaterial = false;
  solving?: ChainEntry;
  pendingActivation = 0;
  usedCardTurns = new Set<string>();
  impermColumns = new Set<number>();
  attacked = new Set<string>();
  currentAttacker?: SbPlace;
  taxDraws = 0;
  summonOrigins = new Map<string, number>();
  pendingSpecials: { slot: string; origin: number }[] = [];
  normalFromHand = false;

  observe(state: State, history: readonly NativeMessage[]): void {
    const batch = history.slice(this.processed);
    const start = state.turn - batch.filter(message => message.opcode === 40).length;
    if (start !== this.turn) this.resetTurn(start);
    for (const message of batch) {
      const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], hex => Number.parseInt(hex, 16));
      const slot = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const key = (c: ReturnType<typeof slot>) => `${c.controller}:${c.location}:${c.sequence}`;
      if (message.opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
        const trap = this.solving;
        // Only a previously Set Imperm emits this zone hint during resolution.
        if (trap?.code === C.imperm && !trap.negated && trap.sequence < 5 &&
            new DataView(bytes.buffer).getUint32(3, true) === 1 << (8 + trap.sequence)) {
          this.impermColumns.add(trap.controller === 0 ? trap.sequence : 4 - trap.sequence);
        }
      }
      if (message.opcode === 110 && bytes.length === 9) {
        this.currentAttacker = slot(1);
        if (bytes[1] === 0) this.attacked.add(key(this.currentAttacker));
      }
      if (message.opcode === 41 || message.opcode === 114) this.currentAttacker = undefined;
      if (message.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        for (let i = 2; i < bytes.length; i += 4) this.chain.at(-1)?.targets.push(slot(i));
      }
      if (message.opcode === 60 && bytes.length >= 9) this.normalFromHand = bytes[5] === 0;
      if (message.opcode === 61 && this.normalFromHand) {
        this.taxDraws += this.drawsForSummon([LOC.HAND], true);
        this.normalFromHand = false;
      }
      if (message.opcode === 62 && bytes.length >= 9 && bytes[5] === 0) {
        const at = key(slot(5));
        this.pendingSpecials.push({ slot: at, origin: this.summonOrigins.get(at) ?? 0 });
      }
      if (message.opcode === 63 && this.pendingSpecials.length) {
        this.taxDraws += this.drawsForSummon(this.pendingSpecials.map(c => c.origin));
        this.pendingSpecials.length = 0;
      }
      if (message.opcode === 93 && bytes.length === 9) this.equips.set(key(slot(1)), slot(5));
      if (message.opcode === 95 && bytes.length === 5) this.equips.delete(key(slot(1)));
      if (message.opcode === 50 && bytes.length >= 17) {
        const from = key(slot(5));
        if (from !== key(slot(9))) {
          this.equips.delete(from);
          this.attacked.delete(from);
          this.summonOrigins.delete(from);
          this.pendingSpecials = this.pendingSpecials.filter(c => c.slot !== from);
          const to = slot(9);
          if (to.location === LOC.MZ && to.controller === 0) this.summonOrigins.set(key(to), bytes[6]);
          for (const [equip, target] of this.equips) if (key(target) === from) this.equips.delete(equip);
        }
      }
      for (const ev of parseNativeMessages([message])) {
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
            targets: [],
          };
          const previous = this.chain.at(-1);
          if (ev.controller === 0 && previous?.controller === 1 &&
              [C.varudras, C.caesar, C.ash, C.belle, C.loneWanderer, C.underworldGoddess, C.gustavRocket].some(code => code === ev.code)) {
            entry.negateLink = previous.chainIndex;
          }
          this.chain.push(entry);
          this.lastChainSource = ev.code;
          this.lastChainDesc = ev.desc;
          if (ev.controller === 0) {
            if (this.pendingActivation === ev.code) this.pendingActivation = 0;
            this.usedCardTurns.add(`${ev.code}:${ev.desc}`);
            if (ev.location === LOC.HAND && STATIC_RACES[ev.code] === RACE_THUNDER) {
              this.thunderActivatedInHand = true;
            }
          }
        } else if (ev.kind === 'chain_solving') {
          const hit = this.chain.find(c => c.chainIndex === ev.chainIndex);
          if (hit) {
            this.solving = hit;
            this.lastChainSource = hit.code;
            this.lastChainDesc = hit.desc;
          }
        } else if (ev.kind === 'chain_solved') {
          this.solving = undefined;
          const hit = this.chain.find(c => c.chainIndex === ev.chainIndex);
          if (hit) {
            hit.solved = true;
            if (!hit.negated) {
              if (isDrawTax(hit.code)) {
                if (hit.controller === 1) this.enemyTaxes.set(hit.code, (this.enemyTaxes.get(hit.code) ?? 0) + 1);
                else this.ownTax = true;
              }
              if (hit.code === C.droll) this.drawLocked = true;
              if (hit.controller === 0 && hit.code === C.spLittleKnight && hit.desc === C.spLittleKnight * 16) this.noDirect = true;

            }
          }
        } else if (ev.kind === 'chain_negated') {
          const hit = this.chain.find(c => c.chainIndex === ev.chainIndex);
          if (hit) hit.negated = true;
        } else if (ev.kind === 'chain_end') {
          this.chain = [];
          this.spFirst = this.solving = undefined;
          this.pendingActivation = 0;
        } else if (ev.kind === 'sp_summoning') {
          if (ev.controller === 1) this.oppSpecialSummons++;
        } else if (ev.kind === 'move') {
          if (ev.newController === 0 && ev.newLocation === LOC.MZ && (ev.reason & 0x40000) !== 0) {
            this.ownNormalSummons++;
          }
        }
      }
    }
    this.processed = history.length;
    if (batch.length) {
      const hint = batch.findLast(m => m.opcode === 2 && m.raw.length === 14 && m.raw.startsWith('020300'));
      const bytes = hint && Uint8Array.from((hint.raw.match(/../g) ?? []).map(byte => Number.parseInt(byte, 16)));
      this.selectionHint = bytes ? new DataView(bytes.buffer).getUint32(3, true) : 0;
    }
  }

  private resetTurn(turn: number): void {
    this.turn = turn;
    this.chain = [];
    this.selectionHint = 0;
    this.lastIntentCode = this.lastIntentDesc = 0;
    this.lastIntentCard = null;
    this.lastAttacker = null;
    this.thunderActivatedInHand = false;
    this.oppSpecialSummons = 0;
    this.ownNormalSummons = 0;
    this.enemyTaxes.clear();
    this.ownTax = this.drawLocked = this.noDirect = this.dhyanaHandMaterial = false;
    this.solving = undefined;
    this.pendingActivation = 0;
    this.spFirst = undefined;
    this.usedCardTurns.clear();
    this.impermColumns.clear();
    this.attacked.clear();
    this.currentAttacker = undefined;
    this.taxDraws = 0;
    this.pendingSpecials.length = 0;
    this.summonOrigins.clear();
    this.normalFromHand = false;
  }

  drawsForSummon(origins: readonly number[], normal = false) {
    return normal ? Number(origins.includes(LOC.HAND)) * (this.enemyTaxes.get(C.purulia) ?? 0) :
      (this.enemyTaxes.get(C.maxx) ?? 0) +
      Number(origins.includes(LOC.HAND)) * (this.enemyTaxes.get(C.purulia) ?? 0) +
      Number(origins.some(origin => origin === LOC.DECK || origin === LOC.EXTRA)) * (this.enemyTaxes.get(C.fuwalos) ?? 0) +
      Number(origins.some(origin => origin === LOC.GY || origin === LOC.BANISHED)) * (this.enemyTaxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0);
  }
}

class Policy {
  private readonly s: State;
  private readonly p: SbPrompt;
  private readonly obs: Observation;
  private readonly deck: SacredBeastsDeck;

  private readonly myHand: SbCard[];
  private readonly myMz: SbCard[];
  private readonly mySz: SbCard[];
  private readonly myGy: SbCard[];
  private readonly myExtra: SbCard[];
  private readonly oppMz: SbCard[];
  private readonly oppSz: SbCard[];
  private readonly oppGy: SbCard[];
  private readonly choices: SbChoice[];
  private readonly pool: SbCard[];

  constructor(state: State, prompt: SbPrompt, obs: Observation, deck: SacredBeastsDeck) {
    this.s = state;
    this.p = prompt;
    this.obs = obs;
    this.deck = deck;
    this.myHand = state.cards.filter(c => c.controller === 0 && c.location === LOC.HAND);
    this.myMz = state.cards.filter(c => c.controller === 0 && c.location === LOC.MZ);
    this.mySz = state.cards.filter(c => c.controller === 0 && c.location === LOC.SZ);
    this.myGy = state.cards.filter(c => c.controller === 0 && c.location === LOC.GY);
    this.myExtra = state.cards.filter(c => c.controller === 0 && c.location === LOC.EXTRA);
    this.oppMz = state.cards.filter(c => c.controller === 1 && c.location === LOC.MZ);
    this.oppSz = state.cards.filter(c => c.controller === 1 && c.location === LOC.SZ);
    this.oppGy = state.cards.filter(c => c.controller === 1 && c.location === LOC.GY);
    this.choices = prompt.choices ?? [];
    this.pool = prompt.cards ?? [];
  }

  private detail(c: SbCard): SbCard {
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

  private fail(reason: string): Decision {
    throw new Error(`SacredBeastsPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.s.turn}, phase=${this.s.phase})`);
  }

  private hasFieldLostParadise(): boolean {
    return this.mySz.some(c => face(c) && c.code === C.lostParadise);
  }

  private fieldLv10SacredBeasts(): SbCard[] {
    return this.myMz.filter(c => face(c) && SACRED_BEAST_LV10.has(c.code));
  }

  private hasHandLv10SacredBeast(): boolean {
    return this.myHand.some(c => SACRED_BEAST_LV10.has(c.code));
  }

  private hasExtraCard(code: number): boolean {
    return this.myExtra.some(c => c.code === code);
  }

  private myMzBossCount(): number {
    return this.myMz.filter(c => face(c) && BOSS_MONSTERS.has(c.code)).length;
  }

  private isBossCard(c: GuardrailCard): boolean {
    return BOSS_MONSTERS.has(c.code);
  }

  private oppFaceMonsters(): SbCard[] {
    return this.oppMz.filter(face);
  }

  private oppThreatCards(): SbCard[] {
    return [...this.oppMz, ...this.oppSz];
  }

  private chainTop(): ChainEntry | undefined {
    const active = this.obs.chain.filter(c => !c.negated && !c.solved);
    return active[active.length - 1] ?? this.obs.chain[this.obs.chain.length - 1];
  }

  private oppChainTop(): ChainEntry | undefined {
    const top = this.chainTop();
    return top && top.controller === 1 && !top.negated && !top.solved ? top : undefined;
  }

  private activeSourceCode(): number {
    const direct = resolvePromptCardCode(this.p);
    if (direct) return direct;
    if (this.obs.solving) return this.obs.solving.code;
    if (this.obs.pendingActivation) return this.obs.pendingActivation;
    const top = this.chainTop();
    if (top) return top.code;
    if (this.obs.lastIntentCode) return this.obs.lastIntentCode;
    return this.obs.lastChainSource;
  }

  private activeSourceDescription(src: number) {
    const chain = this.obs.solving ?? this.chainTop();
    return this.p.description ?? this.p.card?.description ??
      (chain?.code === src ? chain.desc : this.obs.lastIntentCode === src ? this.obs.lastIntentDesc : 0);
  }

  private canLethalNow(): boolean {
    if (this.isTurnOne()) return false;
    return this.battleDamage(this.myMz.filter(c => this.readyToAttack(c))) >= this.s.lp[1];
  }

  private readyToAttack(c: SbCard) {
    return Boolean((c.position ?? POS.ATTACK) & POS.ATTACK) &&
      !this.obs.attacked.has(`${c.controller}:${c.location}:${c.sequence}`) && atk(c) > 0;
  }

  private battleDamage(attackers: SbCard[], hamonBurn = false) {
    const banishInstead = this.s.cards.some(c => face(c) && !c.disabled && !((c.status ?? 0) & 1) &&
      (c.location === LOC.SZ && [30241314, 81674782].includes(c.code) ||
        c.location === LOC.MZ && (c.code === 48626373 || c.code === 58481572 && c.controller === 0)));
    const hits = attackers.map(attacker => this.oppMz.map(target => {
      const defense = Boolean((target.position ?? POS.ATTACK) & 12);
      const power = defense ? defVal(target) : atk(target);
      if (!face(target) || target.destructible === false || atk(attacker) < power || defense && atk(attacker) === power ||
          this.battleValue(attacker, target) <= 0) return undefined;
      // Unequipped Mikanko still takes no damage from its own battles.
      const noDamage = [18377261, 54862960, 6327734].includes(target.code) && !target.disabled && !(target.status && target.status & 1);
      return {
        damage: defense || noDamage ? 0 : atk(attacker) - power,
        sentToGrave: !banishInstead && !((target.type ?? 0) & (0x4000 | 0x1000000)),
      };
    }));
    const memo = new Map<number, number>();
    const plan = (unused: number, blockers: number, canBurn: boolean): number => {
      if (!blockers) return this.obs.noDirect ? 0 : attackers.reduce((sum, c, i) => sum + (unused & 1 << i ? atk(c) : 0), 0);
      const key = (unused << (this.oppMz.length + 1)) | (blockers << 1) | Number(canBurn);
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      hits.forEach((targets, i) => {
        if (!(unused & 1 << i)) return;
        targets.forEach((hit, j) => {
          if (!hit || !(blockers & 1 << j)) return;
          const hamonSurvives = attackers[i].code !== C.hamon || atk(attackers[i]) !== atk(this.oppMz[j]) ||
            Boolean((this.oppMz[j].position ?? POS.ATTACK) & 12);
          const burn = canBurn && hamonSurvives && hit.sentToGrave ? 1000 : 0;
          best = Math.max(best, hit.damage + burn + plan(unused ^ 1 << i, blockers ^ 1 << j, canBurn && hamonSurvives && !burn));
        });
      });
      memo.set(key, best);
      return best;
    };
    return plan((1 << attackers.length) - 1, (1 << this.oppMz.length) - 1, hamonBurn);
  }

  private toUtility(c: SbCard) {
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
      status: c.disabled ? 1 : c.status,
      equipped: c.equipped,
      equipTarget: c.equipTarget ?? this.obs.equips.get(`${c.controller}:${c.location}:${c.sequence}`),
    };
  }

  private toPublicEffect(e: ChainEntry): PublicEffect {
    return {
      card: e.code,
      effect: Math.floor(e.desc / 16) === e.code ? e.desc % 16 : e.desc === 0 ? 0 : -1,
      description: e.desc,
      location: e.location,
      owner: e.controller,
      sequence: e.sequence,
      targets: e.targets,
      key: `${e.controller}:${e.location}:${e.sequence}:${e.code}:${e.desc}`,
    };
  }

  private battleValue(attacker: SbCard, target: SbCard) {
    return publicBattleAttackValue(this.toUtility(attacker), this.toUtility(target), { cards: this.s.cards.map(c => this.toUtility(c)) });
  }

  private safeAttack(attacker: SbCard) {
    return atk(attacker) > 0 && (this.oppMz.length === 0 ? !this.obs.noDirect : this.oppMz.some(target => this.battleValue(attacker, target) > 0));
  }

  private shouldEnterBattle(): boolean {
    return !this.isTurnOne() && this.myMz.some(c => ((c.position ?? POS.ATTACK) & POS.ATTACK) && this.safeAttack(c));
  }

  private taxed(score: number, origin: number, normal: true): number;
  private taxed(score: number, ...origins: number[]): number;
  private taxed(score: number, ...sources: (number | true)[]) {
    const normal = sources.includes(true);
    const origins = sources.filter((source): source is number => source !== true);
    if (score <= 0 || score >= 180 || this.obs.drawLocked || !origins.length) return score;
    const draws = this.obs.drawsForSummon(origins, normal);
    const interaction = this.myMz.some(c => this.isBossCard(c) && face(c) && !c.disabled) ||
      this.mySz.some(c => c.code === C.combinedSlaughter && this.fieldLv10SacredBeasts().length >= 1);
    return !draws ? score : interaction ? -85 : score - draws * 70 - this.obs.taxDraws * 45;
  }

  private activationOrigins(c: SbCard, desc: number) {
    switch (c.code) {
      case C.worldMaker: {
        if (c.location === LOC.HAND && desc === c.code * 16) return [LOC.HAND];
        if (c.location === LOC.GY && desc === c.code * 16 + 2) return [LOC.GY];
        if (c.location === LOC.MZ && desc === c.code * 16 + 1) {
          const origins = [
            this.myHand.length >= 2 && this.myHand.some(x => this.worldMakerTarget(x)) ? LOC.HAND : 0,
            this.myGy.some(x => this.worldMakerTarget(x)) ? LOC.GY : 0,
          ].filter(Boolean);
          return origins.sort((a, b) => this.obs.drawsForSummon([a]) - this.obs.drawsForSummon([b])).slice(0, 1);
        }
        return [];
      }
      case C.lostParadise: return c.location === LOC.SZ && desc !== c.code * 16 + 1 ? [LOC.HAND, LOC.DECK, LOC.GY] : [];
      case C.martyr: return c.location === LOC.MZ && desc === c.code * 16 + 1 ? [LOC.HAND, LOC.DECK, LOC.GY] : [];
      case C.combinedSlaughter: return c.location === LOC.GY ? [LOC.EXTRA] : [LOC.HAND, LOC.GY];
      case C.tract: return c.location === LOC.GY ? [LOC.EXTRA] : [];
      case C.sequence: return c.location === LOC.MZ && desc !== c.code * 16 + 1 ? [LOC.EXTRA] : [];
      case C.requiem: return c.location === LOC.MZ && desc !== c.code * 16 + 1 ? [LOC.HAND, LOC.DECK] : [];
      case C.engraver: case C.fabledLurrie: return c.location === LOC.GY ? [LOC.GY] : [];
      case C.crossSheep: case C.agnumday: case C.dharc: return [LOC.GY];
      case C.spLittleKnight: return [];
      default: return [];
    }
  }

  private worldMakerTarget(c: SbCard) {
    return SACRED_BEAST_MONSTERS.has(c.code) && c.code !== C.worldMaker;
  }

  private fallenModes() {
    const albion = this.hasExtraCard(C.albionBranded);
    const removal = albion ? Math.max(0, ...this.oppThreatCards().filter(face).map(c =>
      publicFieldRemovalValue(c, undefined, { cards: this.s.cards, mode: 'destroy', targeted: true }))) : 0;
    const ecclesia = [...this.myMz.filter(face), ...this.myGy].some(c => [55273560, 60303688, 78397661].includes(c.code));
    const revival = ecclesia && this.myMz.length < 5 && [...this.myGy, ...this.oppGy].some(c =>
      isMonster(c) && (atk(c) >= 2200 || this.isBossCard(c) || c.code === C.martyr));
    return [removal > 15 ? 136 + removal / 12 : -150, revival ? this.taxed(146, LOC.GY) : -150];
  }

  private fallenScore(desc: number) {
    const scores = this.fallenModes();
    if (desc === C.fallenAndVirtuous * 16 + 1) return scores[0];
    if (desc === C.fallenAndVirtuous * 16 + 2) return scores[1];
    return Math.max(...scores);
  }

  private spThreatened(c: SbCard) {
    return this.obs.chain.some(link => link.controller === 1 && !link.negated && !link.solved &&
      (link.targets.some(x => sameSlot(c, x)) || publicEffectClearsBoard(this.toPublicEffect(link)) ||
        link.location === LOC.SZ && [53129443, 12580477, 53582587].includes(link.code)));
  }

  private spScore(desc: number) {
    const context = { cards: this.s.cards };
    if (desc !== C.spLittleKnight * 16 + 1) {
      const targets = [...this.oppThreatCards(), ...this.oppGy].filter(c => publicMonsterTargetable(c, context));
      const urgent = targets.some(c => c.location !== LOC.GY &&
        publicFieldRemovalValue(c, undefined, { mode: 'banish', targeted: true }) >= 95);
      const damage = this.battleDamage(this.myMz.filter(c => this.readyToAttack(c)));
      if (this.isOwnTurn() && !this.isTurnOne() && this.s.phase === MAIN1 &&
          (damage >= this.s.lp[1] || damage > 0 && !urgent)) return -100;
      return targets.length ? 141 : -100;
    }
    if (!this.oppChainTop()) return -100;
    const allies = this.myMz.filter(c => face(c) && publicMonsterTargetable(c, context));
    const enemies = this.oppFaceMonsters().filter(c => publicMonsterTargetable(c, context));
    const threatened = allies.filter(c => this.spThreatened(c));
    if (threatened.length && allies.length + enemies.length >= 2) return 177;
    return !this.isOwnTurn() && allies.length && enemies.some(c =>
      publicFieldRemovalValue(c, undefined, { mode: 'banish', targeted: true }) >= 75) ? 134 : -100;
  }

  private lightFiend(c: SbCard) {
    return isMonster(c) && attrOf(c) === ATTR_LIGHT && raceOf(c) === RACE_FIEND;
  }

  private desiraeLine(pool: SbCard[]) {
    const bodies = pool.filter(c => this.lightFiend(c));
    const equip = [...this.myMz, ...this.myGy].some(c => c.code === C.sequence || c.code === C.requiem);
    return this.hasExtraCard(C.desirae) && bodies.length >= 3 && bodies.some(c => c.code === C.engraver) &&
      (!this.hasExtraCard(C.caesar) || this.myMz.filter(c => lv(c) === 6 && raceOf(c) === RACE_FIEND).length < 2) && equip;
  }

  private rank10Damage(power: number, taken: SbCard[], burn: number) {
    const spare = this.myMz.filter(c => !taken.some(x => sameSlot(x, c)));
    const main: SbCard = { code: C.gustavMax, controller: 0, location: LOC.MZ, sequence: 0, attack: power, position: 1 };
    const attackers = [...spare.filter(c => this.readyToAttack(c)), main];
    const keepHamon = spare.some(c => c.code === C.hamon && face(c) && !c.disabled) &&
      !this.obs.usedCardTurns.has(`${C.hamon}:${C.hamon * 16 + 1}`);
    return burn + this.battleDamage(attackers, keepHamon);
  }

  private rank10Lethal() {
    const bodies = this.myMz.filter(c => face(c) && lv(c) === 10 && !((c.type ?? 0) & TYPE_XYZ));
    if (!this.isOwnTurn() || this.isTurnOne() || this.s.phase !== MAIN1 || bodies.length < 2) return false;
    const materials = bodies.sort((a, b) => atk(a) - atk(b)).slice(0, 2);
    return this.rank10Damage(3000, materials, 2000) >= this.s.lp[1] ||
      this.hasExtraCard(C.gustavRocket) && this.myHand.length > 0 && this.rank10Damage(5000, materials, 2000) >= this.s.lp[1];
  }

  private ownLoss(c: SbCard) {
    if (this.isBossCard(c) && !c.disabled) return 145;
    if (c.code === C.lostParadise || c.code === C.combinedSlaughter) return 85;
    return c.code === C.martyr || c.code === C.fabledLurrie ? 20 : face(c) ? 45 : 35;
  }

  private wipeValue(targets: SbCard[], costs: SbCard[]) {
    return targets.reduce((sum, c) => sum + Math.max(0, publicFieldRemovalValue(c, undefined,
      { cards: this.s.cards, mode: 'send', targeted: false })), 0) - costs.reduce((sum, c) => sum + this.ownLoss(c), 0);
  }

  // ==================== COMMANDS: BATTLE (10) / IDLE (11) / CHAIN (16) ====================

  private command(): Decision {
    if (this.p.opcode === 11) return this.idle();
    if (this.p.opcode === 10) return this.battle();
    return this.chain();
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
      const c = best.card ? this.detail(best.card) : null;
      this.obs.lastIntentCode = c?.code ?? 0;
      this.obs.lastIntentCard = c;
      this.obs.lastIntentDesc = best.descriptionId ?? c?.description ?? 0;
      this.obs.pendingActivation = choiceKind(best) === 'activate' ? c?.code ?? 0 : 0;
      if (c?.code === C.dhyana && choiceKind(best) === 'spsummon') this.obs.dhyanaHandMaterial = false;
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

  private scoreIdleChoice(o: SbChoice): number {
    const kind = choiceKind(o);
    const c = o.card ? this.detail(o.card) : null;
    if (!c || kind === 'activate' && c.location === LOC.SZ && this.obs.impermColumns.has(c.sequence)) return -100;
    switch (kind) {
      case 'activate': {
        const desc = o.descriptionId ?? o.card?.description ?? 0;
        return this.taxed(this.scoreIdleActivate(c, desc), ...this.activationOrigins(c, desc));
      }
      case 'summon': return this.taxed(this.scoreIdleNormalSummon(c), LOC.HAND, true);
      case 'spsummon': return this.taxed(this.scoreIdleSpecialSummon(c), c.location);
      case 'mset': return this.scoreIdleMonsterSet(c);
      case 'sset': return this.scoreIdleSpellTrapSet(c);
      case 'reposition': return this.scoreIdleReposition(c);
      default: return -100;
    }
  }

  private scoreIdleActivate(c: SbCard, desc: number): number {
    const code = c.code;
    const loc = c.location;

    // 1. Lost Paradise (三幻魔的失乐园)
    if (code === C.lostParadise) {
      if (loc === LOC.HAND) {
        if (this.hasFieldLostParadise()) return -60;
        return 165;
      }
      if (loc === LOC.SZ) {
        const hasLv10Field = this.fieldLv10SacredBeasts().length > 0 || this.myMz.some(x => x.code === C.armityleChaos && face(x));
        if (desc === C.lostParadise * 16 + 1) return hasLv10Field && !this.obs.drawLocked ? 172 : -50;
        if (desc !== 0 && desc !== C.lostParadise * 16) return -40;
        const spells = this.mySz.filter(x => face(x) && x.code !== C.lostParadise && majorTypeOf(x) === TYPE_SPELL).length
          + this.myHand.filter(x => majorTypeOf(x) === TYPE_SPELL).length;
        const traps = this.mySz.filter(x => face(x) && x.code !== C.lostParadise && majorTypeOf(x) === TYPE_TRAP).length
          + this.myHand.filter(x => majorTypeOf(x) === TYPE_TRAP).length;
        const nonBossMonsters = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length
          + this.myHand.filter(x => majorTypeOf(x) === TYPE_MONSTER).length;
        if (spells >= 3 || traps >= 3 || nonBossMonsters >= 3) return 164;
        return -40;
      }
    }

    // 2. Thunderbolt of the Sacred Beasts (三幻魔的霹雳)
    if (code === C.thunderbolt) {
      if (loc === LOC.HAND) return 160;
      if (loc === LOC.SZ) {
        if (this.hasHandLv10SacredBeast() || this.hasFieldLostParadise()) return 156;
        const hasSearcher = this.myHand.some(x => x.code === C.liberation || x.code === C.thunderCall
          || x.code === C.hamon || x.code === C.raviel || x.code === C.uria || x.code === C.soulCard);
        return hasSearcher ? 132 : 148;
      }
    }

    // 3. Sacred Beast Searchers & Hand Reveals
    if (code === C.liberation) {
      if (loc === LOC.HAND) return this.myHand.length >= 2 ? 158 : 110;
      if (loc === LOC.GY) return 150;
    }
    if (code === C.thunderCall && loc === LOC.HAND) return 154;
    if (code === C.soulCard && loc === LOC.HAND) {
      const hasMatch = this.deck.main.some(id => (STATIC_ATK[id] ?? 0) + (id === C.hamon || id === C.raviel ? 4000 : 0) === this.s.lp[0]);
      return hasMatch ? 152 : 95;
    }
    if (code === C.hamon && loc === LOC.HAND) {
      return this.myHand.length >= 2 ? 153 : 80;
    }
    if (code === C.raviel && loc === LOC.HAND) {
      return this.myHand.length >= 2 ? 151 : 80;
    }
    if (code === C.uria && loc === LOC.HAND) {
      return this.myHand.length >= 2 ? 149 : 80;
    }

    // 4. World Maker / Operator (三幻魔的操世者) & Martyr (三幻魔的殉教者)
    if (code === C.worldMaker) {
      if (loc === LOC.HAND) {
        const hasTarget = this.myHand.some(x => this.worldMakerTarget(x));
        return hasTarget && this.myHand.length >= 2 ? 147 : -40;
      }
      if (loc === LOC.MZ) {
        const hasTarget = [...this.myHand, ...this.myGy].some(x => this.worldMakerTarget(x));
        return hasTarget && this.myHand.length >= 1 ? 146 : -40;
      }
      if (loc === LOC.GY) {
        const hasGyTarget = this.myGy.some(x => this.worldMakerTarget(x));
        return hasGyTarget && this.myMz.length < 5 ? 145 : -40;
      }
    }
    if (code === C.martyr && loc === LOC.MZ) {
      const hasOtherSb = this.myMz.some(x => !sameSlot(x, c) && face(x) && SACRED_BEAST_MONSTERS.has(x.code));
      return hasOtherSb && this.myMz.length <= 3 ? 148 : -50;
    }

    // 5. Sacred Beast Field Bosses & Traps
    if (code === C.uria && loc === LOC.MZ) {
      return this.oppSz.length > 0 ? 144 : -80;
    }
    if (code === C.raviel && loc === LOC.MZ) {
      const disposableSb = this.myMz.filter(x => !sameSlot(x, c) && face(x) && SACRED_BEAST_MONSTERS.has(x.code) && !SACRED_BEAST_LV10.has(x.code));
      return disposableSb.length >= 2 && this.oppMz.length >= 2 ? 142 : -80;
    }
    if (code === C.armityleChaos && loc === LOC.MZ) {
      return this.oppFaceMonsters().some(x => !x.disabled) ? 140 : -80;
    }
    if (code === C.abyssTrap && loc === LOC.SZ) {
      const copies = this.mySz.filter(x => face(x) && x.code === C.abyssTrap).length;
      if (copies < 3) return 143;
      return this.oppFaceMonsters().length > 0 ? 126 : -60;
    }
    if (code === C.combinedSlaughter && loc === LOC.GY) {
      return this.slaughterFusionScore();
    }

    // 6. Rank 10 & Rank 6 Xyz
    if (code === C.gustavMax && loc === LOC.MZ) {
      const rocket = this.hasExtraCard(C.gustavRocket) && this.myHand.length > 0;
      return this.rank10Damage(3000, [c], 2000) >= this.s.lp[1] ||
        rocket && this.rank10Damage(5000, [c], 2000) >= this.s.lp[1] ? 193 : 155;
    }
    if (code === C.gustavRocket && loc === LOC.MZ) return 141;

    // 7. Fiendsmith Sub-engine
    if (code === C.engraver) {
      if (loc === LOC.HAND) return 144;
      if (loc === LOC.GY) {
        const hasOtherLightFiend = this.myGy.some(x => !sameSlot(x, c) && isMonster(x) && attrOf(x) === ATTR_LIGHT && raceOf(x) === RACE_FIEND);
        return hasOtherLightFiend && this.myMz.length < 5 ? 142 : -40;
      }
      if (loc === LOC.MZ) {
        const hasEquip = this.mySz.some(x => face(x) && FIENDSMITH_CARDS.has(x.code));
        return hasEquip && this.oppMz.length > 0 ? 130 : -60;
      }
    }
    if (code === C.tract && loc === LOC.HAND) return this.obs.drawLocked ? -80 : 143;
    if (code === C.tract && loc === LOC.GY) {
      return this.desiraeLine([...this.myHand, ...this.myMz]) ? 158 : -40;
    }
    if (code === C.requiem) {
      if (loc === LOC.MZ && desc !== code * 16 + 1) return 160;
      return this.myMz.some(x => face(x) && !isLink(x) && this.lightFiend(x)) && this.mySz.length < 5 ? 134 : -40;
    }
    if (code === C.sequence) {
      if (loc === LOC.MZ && desc !== c.code * 16 + 1) return this.desiraeLine(this.myGy) ? 170 : -70;
      return this.myMz.some(x => face(x) && x.code === C.desirae && !x.disabled) && this.mySz.length < 5 ? 166 : -60;
    }
    if (code === C.agnumday && loc === LOC.MZ) {
      const hasGyTarget = this.myGy.some(x => !isLink(x) && attrOf(x) === ATTR_LIGHT && raceOf(x) === RACE_FIEND);
      return hasGyTarget && this.myMz.length < 5 ? 146 : -40;
    }
    if (code === C.desirae && loc === LOC.MZ) {
      return this.oppThreatCards().some(face) ? 135 : -80;
    }
    if (code === C.moonOfClosedHeaven && loc === LOC.MZ) {
      return this.oppFaceMonsters().length > 0 && this.hasExtraCard(C.underworldGoddess) ? 128 : -40;
    }

    // 8. Branded / Tech / Generic Links
    if (code === C.fallenAndVirtuous) return this.fallenScore(desc);
    if (code === C.anima && loc === LOC.MZ) {
      return this.oppFaceMonsters().length > 0 ? 139 : -70;
    }
    if (code === C.crossSheep && loc === LOC.MZ) return 135;
    if (code === C.dharc && loc === LOC.MZ) {
      return this.oppGy.some(x => isMonster(x) && attrOf(x) === ATTR_DARK) && this.myMz.length < 5 ? 138 : -50;
    }
    if (code === C.charmerFourFlowers && loc === LOC.MZ) {
      return this.myGy.length >= 2 && this.myMz.length <= 3 ? 134 : -50;
    }
    if (code === C.firewallDragon && loc === LOC.MZ) {
      return this.oppThreatCards().length > 0 ? 133 : -60;
    }
    if (code === C.protectcodeTalker && loc === LOC.GY) {
      return this.myMz.some(x => isLink(x) && (x.code === C.firewallDragon || x.code === C.multidriveDragon)) ? 131 : -50;
    }
    if (code === C.accesscode && loc === LOC.MZ) {
      return this.oppThreatCards().length > 0 ? 145 : -80;
    }
    if (code === C.kristya && loc === LOC.HAND) return 136;
    if (code === C.fourArmiesAngel && loc === LOC.MZ) {
      return this.oppMz.length > 0 ? 141 : -70;
    }
    if (code === C.linkuriboh && loc === LOC.GY) {
      return this.myMz.some(x => !this.isBossCard(x) && lv(x) === 1) ? 115 : -60;
    }
    if (code === C.linkSpider && loc === LOC.MZ) return 110;

    if (code === C.imperm || code === C.combinedSlaughter || code === C.paradiseTrap) {
      if (code === C.imperm && this.oppFaceMonsters().some(x => !x.disabled && publicNegationTargetValue(x) >= 40)) return 105;
      return -60;
    }

    return 40;
  }

  private scoreIdleNormalSummon(c: SbCard): number {
    const allowTribute = c.code === C.loneWanderer && this.myMz.length === 0 && this.oppMz.length >= 1;
    const guard = guardNormalSummon(c.code, lv(c), allowTribute);
    if (guard !== undefined) return guard;
    if (!allowTribute && lv(c) >= 5) return -100;

    if (c.code === C.martyr) return 155;
    if (c.code === C.lacrimaMain) return 148;
    if (c.code === C.loneWanderer && allowTribute) return 146;
    if (c.code === C.fabledLurrie) return this.hasExtraCard(C.requiem) ? 134 : 60;
    return 15;
  }

  private scoreIdleSpecialSummon(c: SbCard): number {
    const code = c.code;
    const loc = c.location;

    if (loc === LOC.HAND || loc === LOC.GY) {
      if (code === C.kristya) return 140;
      if (code === C.hamon || code === C.raviel || code === C.uria) return 138;
      return 90;
    }

    if (loc === LOC.EXTRA) {
      const t1Guard = guardTurnOneExtraSummon(code, this.s.turn);
      if (t1Guard !== undefined) return t1Guard;

      if (this.isTurnOne() && (code === C.multidriveDragon || code === C.firewallDragon || code === C.anima || code === C.linkSpider)) {
        return -250;
      }

      // 1. Rank 10 Xyz & Sacred Beast Fusion
      if (code === C.varudras) {
        const lv10s = this.fieldLv10SacredBeasts().length;
        if (lv10s >= 2) return 174;
        return 145;
      }
      if (code === C.gustavRocket) {
        const max = this.myMz.find(x => face(x) && x.code === C.gustavMax);
        if (max && this.myHand.length && this.rank10Damage(5000, [max], 0) >= this.s.lp[1]) return 190;
        return max ? 168 : 135;
      }
      if (code === C.gustavMax) {
        if (this.rank10Lethal()) return 191;
        if (!this.isTurnOne() && (this.s.lp[1] <= 2000 || (this.oppMz.length === 0 && this.s.lp[1] <= 5000))) return 176;
        if (this.hasExtraCard(C.gustavRocket) && this.myHand.length >= 1) return 158;
        return this.isTurnOne() ? 80 : 148;
      }
      if (code === C.armityleChaos) {
        if (!this.isTurnOne() && !this.obs.noDirect && this.oppMz.length === 0 && this.s.lp[1] <= 5000) return 184;
        if (this.fieldLv10SacredBeasts().length >= 3) return 166;
        return 115;
      }

      // 2. Thunder Dragon Colossus (超雷龙-雷龙)
      if (code === C.colossus) {
        const hasLv8Fodder = this.myMz.some(x => face(x) && x.code === C.worldMaker);
        const hasSpareHamon = this.myMz.filter(x => face(x) && x.code === C.hamon).length >= 2;
        if (hasLv8Fodder || hasSpareHamon) return 170;
        if (this.myMzBossCount() === 0) return 152;
        return 95;
      }

      // 3. Fiendsmith Extra Deck
      if (code === C.requiem) return 164;
      if (code === C.caesar) return 167;
      if (code === C.sequence) return 162;
      if (code === C.agnumday) {
        const hasGyTarget = this.myGy.some(x => !isLink(x) && attrOf(x) === ATTR_LIGHT && raceOf(x) === RACE_FIEND);
        return hasGyTarget ? 156 : 90;
      }
      if (code === C.aerialEater) return 148;
      if (code === C.moonOfClosedHeaven) {
        const hasFiendsmith = this.hasExtraCard(C.requiem);
        const disposable = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length;
        if (hasFiendsmith && disposable >= 2) return 154;
        if (!this.isTurnOne() && this.oppFaceMonsters().length > 0 && this.hasExtraCard(C.underworldGoddess) && disposable >= 3) return 142;
        return -60;
      }

      // 4. Generic & Link Extra Deck
      if (code === C.ipMasquerena) {
        const disposable = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length;
        return disposable >= 2 ? 150 : -60;
      }
      if (code === C.barricadeborgBlocker) {
        const gySpell = this.myGy.some(x => x.code === C.lostParadise || x.code === C.thunderbolt);
        const disposable = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length;
        return gySpell && disposable >= 2 && this.myHand.length >= 1 ? 144 : -50;
      }
      if (code === C.crossSheep) {
        const disposable = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length;
        return disposable >= 2 && this.myGy.some(x => lv(x) <= 4 && isMonster(x)) ? 138 : -50;
      }
      if (code === C.linkuriboh) {
        const hasMartyr = this.myMz.some(x => face(x) && x.code === C.martyr);
        return hasMartyr ? 136 : -50;
      }
      if (code === C.anima) {
        return !this.isTurnOne() && this.oppFaceMonsters().length > 0 ? 146 : -70;
      }
      if (code === C.spLittleKnight) {
        return !this.isTurnOne() && this.oppThreatCards().length > 0 && this.myMzBossCount() === 0 ? 135 : -60;
      }
      if (code === C.dharc) {
        return !this.isTurnOne() && this.oppGy.some(x => isMonster(x) && attrOf(x) === ATTR_DARK) ? 140 : -60;
      }
      if (code === C.underworldGoddess) {
        const disposable = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length;
        const hardOpp = this.oppFaceMonsters().some(x => atk(x) >= 2800 || REFLECT_DAMAGE_MONSTERS.has(x.code));
        return !this.isTurnOne() && hardOpp && (disposable >= 3 || this.myMzBossCount() === 0) ? 155 : -80;
      }
      if (code === C.multidriveDragon) {
        return !this.isTurnOne() && this.oppMz.length >= 2 ? 163 : -80;
      }
      if (code === C.accesscode) {
        return !this.isTurnOne() && this.oppThreatCards().length > 0 ? 161 : -80;
      }
      if (code === C.firewallDragon) {
        return !this.isTurnOne() && this.oppThreatCards().length > 0 ? 155 : -70;
      }
      if (code === C.dhyana) {
        const bodies = this.myMz.filter(x => face(x) && !this.isBossCard(x) && ((x.type ?? TYPE_MONSTER | 0x20) & 0x20));
        const totals = new Map<number, number>([[0, 0]]);
        for (const body of bodies) {
          const values = isLink(body) ? [1, body.link ?? lv(body)] : [1];
          for (const [total, count] of [...totals]) {
            for (const value of values) {
              const next = total + value;
              if (next <= 5) totals.set(next, Math.max(totals.get(next) ?? 0, count + 1));
            }
          }
        }
        if ((totals.get(5) ?? 0) >= 2 && this.hasExtraCard(C.albionBranded) &&
          this.deck.main.includes(C.fallenAndVirtuous)) return 171;
        return !this.isTurnOne() ? 130 : -70;
      }
      if (code === C.charmerFourFlowers) {
        return !this.isTurnOne() && this.myGy.length >= 2 ? 132 : -70;
      }
      if (code === C.fourArmiesAngel) {
        return this.oppMz.length > 0 ? 152 : 120;
      }

      return -40;
    }

    return 40;
  }

  private scoreIdleMonsterSet(c: SbCard): number {
    if (this.myMz.length === 0 && !GENERIC_HANDTRAPS.has(c.code) && lv(c) <= 4) return 12;
    return -80;
  }

  private scoreIdleSpellTrapSet(c: SbCard): number {
    if (this.mySz.length >= 5) return -100;
    if (c.code === C.combinedSlaughter) return 118;
    if (c.code === C.abyssTrap) return 116;
    if (c.code === C.fallenAndVirtuous) return 114;
    if (c.code === C.paradiseTrap) return 112;
    if (c.code === C.imperm) return this.myMz.length > 0 ? 108 : 25;
    return -40;
  }

  private scoreIdleReposition(c: SbCard): number {
    if (this.isTurnOne()) return -50;
    const isDef = ((c.position ?? POS.ATTACK) & POS.DEFENSE) !== 0;
    return isDef && atk(c) >= 2000 && this.s.phase === MAIN1 ? 85 : -50;
  }

  // ==================== BATTLE (OPCODE 10) ====================

  private battle(): Decision {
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
      const scoredAct = rank(activates, o => o.card ? this.scoreChainCard(this.detail(o.card), o.descriptionId ?? o.card.description ?? 0) : -100);
      if (scoredAct[0].score > 0) {
        const c = scoredAct[0].item.card ? this.detail(scoredAct[0].item.card) : null;
        this.obs.lastIntentCode = c?.code ?? 0;
        this.obs.lastIntentCard = c;
        this.obs.lastIntentDesc = scoredAct[0].item.descriptionId ?? c?.description ?? 0;
        return this.emit({ value: scoredAct[0].item.value }, `Battle activate ${c?.code ?? 0}`, c?.code);
      }
    }
    const m2 = this.choices.find(o => choiceKind(o) === 'main2');
    if (m2) return this.emit({ value: m2.value }, 'Enter Main Phase 2');
    const end = this.choices.find(o => choiceKind(o) === 'end');
    if (end) return this.emit({ value: end.value }, 'End Battle Phase');
    if (this.choices.length > 0) return this.emit({ value: this.choices[0].value }, `Fallback battle ${this.choices[0].label}`);
    return this.fail('no valid battle choice');
  }

  private scoreAttackChoice(o: SbChoice): number {
    const attacker = o.card ? this.detail(o.card) : null;
    if (!attacker) return -100;
    const myAtk = atk(attacker);
    if (myAtk <= 0) return -100;

    if (this.oppMz.length === 0) return this.obs.noDirect ? -100 : 100 + myAtk / 100;
    const bestVal = Math.max(...this.oppMz.map(target => this.battleValue(attacker, target)));
    if (bestVal <= 0) return -50;
    const bonus = (attacker.code === C.varudras || attacker.code === C.multidriveDragon) ? 15 : 0;
    return bestVal + bonus;
  }

  // ==================== CHAIN (OPCODE 16) ====================

  private chain(): Decision {
    const pass = this.choices.find(o => choiceKind(o) === 'pass');
    const acts = this.choices.filter(o => choiceKind(o) !== 'pass');
    const scored = rank(acts, o => o.card ? this.scoreChainCard(this.detail(o.card), o.descriptionId ?? o.card.description ?? 0) : -100);
    if (scored.length > 0 && scored[0].score > 0) {
      const best = scored[0].item;
      const c = best.card ? this.detail(best.card) : null;
      this.obs.lastIntentCode = c?.code ?? 0;
      this.obs.lastIntentCard = c;
      this.obs.lastIntentDesc = best.descriptionId ?? c?.description ?? 0;
      this.obs.pendingActivation = c?.code ?? 0;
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
      this.obs.lastIntentCode = c?.code ?? 0;
      return this.emit({ value: best.value }, `Forced chain ${c?.code ?? 0}`, c?.code);
    }
    return this.fail('no valid chain choice');
  }

  private scoreChainCard(c: SbCard, desc: number): number {
    if (c.location === LOC.SZ && this.obs.impermColumns.has(c.sequence)) return -100;
    return this.taxed(this.chainScore(c, desc), ...this.activationOrigins(c, desc));
  }

  private slaughterFusionScore() {
    const materials = [...this.myHand, ...this.myMz];
    if (!this.hasExtraCard(C.armityleChaos) ||
        materials.filter(c => SACRED_BEAST_LV10.has(c.code) || c.code === C.armityleChaos).length < 3) return -60;
    const onField = this.fieldLv10SacredBeasts().length;
    return onField < 3 ? 179 : this.isOwnTurn() ? 137 : -60;
  }

  private chainScore(c: SbCard, desc: number): number {
    const code = c.code;
    const loc = c.location;
    const oppTop = this.oppChainTop();
    const pubEffect: PublicEffect | null = oppTop ? this.toPublicEffect(oppTop) : null;
    const context = { cards: this.s.cards, turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: this.s.lp };
    const topAssessment = pubEffect ? assessPublicEffect(pubEffect, context) : null;
    const topProtected = pubEffect ? publicActivationNegationProtected(pubEffect, context) : false;

    if (isDrawTax(code) || code === C.droll) {
      const score = drawHandTrapScore(c, { cards: this.s.cards, chains: this.obs.chain.filter(x => !x.solved && !x.negated).map(x => this.toPublicEffect(x)),
        used: this.obs.usedCardTurns, turn: this.s.turn, turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: this.s.lp },
      { drawLocked: this.obs.drawLocked, ownDrawTaxActive: this.obs.ownTax, opponentDrawTaxActive: this.obs.enemyTaxes.size > 0,
        canContinueWithoutSearch: this.fieldLv10SacredBeasts().length > 0 });
      if (score !== undefined) return score;
      return !this.isOwnTurn() && !this.obs.drawLocked && !this.obs.ownTax &&
        (pubEffect && publicEffectSpecialSummons(pubEffect) || this.s.phase <= MAIN1 && !this.obs.chain.length) ? 168 : -80;
    }
    if (code === C.spLittleKnight) return this.spScore(desc);
    if (code === C.dhyana) {
      if (loc === LOC.GY) return this.myGy.some(x => !sameSlot(x, c) && isMonster(x) && !isLink(x)) ? 177 : -70;
      return !this.obs.dhyanaHandMaterial && this.hasExtraCard(C.albionBranded) ? 187 : 136;
    }
    if (GENERIC_HANDTRAPS.has(code) && !guardHandTrapPhase(code, this.isOwnTurn(), this.s.phase, this.s.phase === END)) {
      return -100;
    }

    // 1. Own combo & End Phase recovery triggers
    if (code === C.lostParadise) return this.scoreIdleActivate(c, desc);
    if (code === C.requiem) return this.scoreIdleActivate(c, desc);
    if (code === C.martyr && loc === LOC.MZ) return 176;
    if (code === C.martyr && loc === LOC.GY) return 176;
    if (code === C.thunderbolt && loc === LOC.GY) return 178;
    if (code === C.abyssTrap && loc === LOC.GY) return 170;
    if (code === C.hamon && loc === LOC.MZ) return 182;
    if (code === C.lacrimaMain && loc === LOC.MZ) return 186;
    if (code === C.fabledLurrie && loc === LOC.GY) return 185;
    if (code === C.desirae && loc === LOC.GY) return this.oppThreatCards().length > 0 ? 180 : -60;
    if (code === C.varudras && (desc === code * 16 + 2 || desc === code * 16 + 1 &&
        loc === LOC.MZ && this.s.phase === DAMAGE && this.obs.currentAttacker && sameSlot(c, this.obs.currentAttacker))) {
      return this.oppThreatCards().length > 0 ? 169 : -60;
    }
    if (code === C.aerialEater && loc === LOC.MZ && desc === code * 16) {
      return !this.obs.drawLocked || this.mySz.filter(x => x.sequence < 5).length < 5 ? 174 : -60;
    }
    if (code === C.albionBranded && loc === LOC.GY) return 177;
    if (code === C.barricadeborgBlocker && (loc === LOC.MZ || loc === LOC.GY)) {
      return this.myHand.length >= 1 && this.myGy.some(x => x.code === C.lostParadise || x.code === C.thunderbolt) ? 174 : -50;
    }
    if (code === C.multidriveDragon && loc === LOC.MZ) return this.oppMz.length > 0 ? 184 : -70;
    if (code === C.underworldGoddess && loc === LOC.MZ && !oppTop) return this.oppFaceMonsters().length > 0 ? 182 : -70;
    if (code === C.accesscode && loc === LOC.MZ) return 180;
    if (code === C.crossSheep && loc === LOC.MZ) return 175;
    if (code === C.kristya && loc === LOC.MZ) return 172;
    if (code === C.fourArmiesAngel && loc === LOC.MZ) return this.oppMz.length > 0 ? 174 : -70;

    // 3. Negates & Quick-Effect Disruptions
    if (oppTop && !this.obs.chain.some(link => !link.negated && !link.solved && link.negateLink === oppTop.chainIndex)) {
      const threatVal = topAssessment ? Math.max(topAssessment.priority, pubEffect && publicEffectClearsBoard(pubEffect) ? 95 : 0) : 55;
      const highThreat = threatVal >= 45 || this.s.turn >= 2;

      if (!topProtected && code === C.varudras && loc === LOC.MZ) return highThreat ? 166 : -20;
      if (!topProtected && code === C.caesar && loc === LOC.MZ) return highThreat ? 164 : -20;
      if (code === C.desirae && loc === LOC.MZ) return highThreat ? 162 : -20;
      if (code === C.gustavRocket && loc === LOC.MZ) return highThreat ? 160 : -20;
      if (code === C.loneWanderer && loc === LOC.MZ) return highThreat ? 159 : -20;
      if (!topProtected && code === C.underworldGoddess && loc === LOC.MZ) return 163;
      if (code === C.armityleChaos && loc === LOC.MZ) {
        return this.oppFaceMonsters().some(x => !x.disabled) && highThreat ? 156 : -20;
      }

      if (code === C.ash || code === C.veiler || code === C.imperm || code === C.ogre || code === C.belle || code === C.droll) {
        if (code === C.ash) return threatVal >= 45 ? 154 : 70;
        if (code === C.belle) return threatVal >= 40 ? 152 : 65;
        if (code === C.ogre) return threatVal >= 40 ? 150 : 55;
        if (code === C.veiler || code === C.imperm) {
          const hasTarget = this.oppFaceMonsters().some(x => !x.disabled && publicNegationTargetValue(x) >= 35);
          return hasTarget || threatVal >= 45 ? 148 : -30;
        }
      }
    }

    // 4. Nibiru (原始生命态 尼比鲁)
    if (code === C.nibiru && loc === LOC.HAND) {
      const foes = this.oppFaceMonsters();
      const own = this.myMz.filter(face);
      const token = [...foes, ...own].reduce((sum, x) => sum + (x.baseAttack ?? atk(x)), 0);
      const cost = token > 3000 && !this.myHand.some(x => x.code === C.loneWanderer) ? 50 : 0;
      return !this.isOwnTurn() && foes.length >= 2 && this.wipeValue(foes, own) - cost >= 65 ? 155 : -70;
    }

    // 5. Quick-Effect Field Disruptions & Follow-ups
    if (code === C.uria && loc === LOC.MZ) {
      if (oppTop && oppTop.location === LOC.SZ) return 152;
      if (!this.isOwnTurn() && this.oppSz.length > 0 && this.s.phase >= BATTLE_START) return 138;
      return -50;
    }
    if (code === C.raviel && loc === LOC.MZ && !this.isOwnTurn()) {
      const disposableSb = this.myMz.filter(x => !sameSlot(x, c) && face(x) && SACRED_BEAST_MONSTERS.has(x.code) && !SACRED_BEAST_LV10.has(x.code));
      return disposableSb.length >= 2 && this.oppMz.length >= 2 ? 145 : -60;
    }
    if (code === C.abyssTrap && loc === LOC.SZ && !this.isOwnTurn()) {
      const copies = this.mySz.filter(x => face(x) && x.code === C.abyssTrap).length;
      if (copies < 3) return 144;
      return this.oppFaceMonsters().length > 0 ? 142 : -60;
    }
    if (code === C.combinedSlaughter && loc === LOC.GY && desc === code * 16 + 1) {
      return this.slaughterFusionScore();
    }
    if (code === C.combinedSlaughter && loc === LOC.SZ && desc !== code * 16 + 2 && !this.isOwnTurn()) {
      const canRevive = [...this.myHand, ...this.myGy].some(x => SACRED_BEAST_MONSTERS.has(x.code));
      return canRevive && this.myMz.length < 5 ? 146 : -50;
    }
    if (code === C.fallenAndVirtuous) return this.fallenScore(desc);
    if (code === C.paradiseTrap) {
      if (loc === LOC.GY && !this.isOwnTurn() && this.hasExtraCard(C.desirae)) return 143;
      const field = [...this.myMz, ...this.mySz];
      const hosts = this.myMz.filter(x => face(x) && this.lightFiend(x) && lv(x) >= 7);
      const value = Math.max(-100, ...hosts.map(host => this.wipeValue(this.oppThreatCards(), field.filter(x => !sameSlot(x, host) && !sameSlot(x, c)))));
      return value >= 65 ? 144 : -70;
    }
    if (code === C.lacrimaMain && loc === LOC.GY && !this.isOwnTurn()) {
      return this.myGy.some(x => isLink(x) && FIENDSMITH_CARDS.has(x.code)) && this.myMz.length < 5 ? 139 : -50;
    }
    if (code === C.agnumday && loc === LOC.MZ && !this.isOwnTurn()) {
      return this.myGy.some(x => x.code === C.desirae) && this.myMz.length < 5 ? 149 : -40;
    }
    if (code === C.ipMasquerena && loc === LOC.MZ && !this.isOwnTurn()) {
      const disposable = this.myMz.filter(x => face(x) && !this.isBossCard(x)).length;
      return disposable >= 2 && this.oppThreatCards().length > 0 ? 137 : -50;
    }
    if (code === C.linkuriboh && loc === LOC.MZ && !this.isOwnTurn()) return 130;

    return -30;
  }

  // ==================== YES / NO / EFFECT_YN (OPCODE 12 / 13 / 30) ====================

  private yesNo(): Decision {
    const opcode = this.p.opcode;
    const code = resolvePromptCardCode(this.p) || this.activeSourceCode();
    const desc = this.p.description ?? this.p.card?.description ?? 0;
    const card = this.p.card ?? this.s.cards.find(c => c.controller === 0 && c.code === code);
    let yes = false;
    if (opcode === 30 || desc === 30 || desc === 31) {
      const last = this.obs.lastAttacker;
      const attacker = last && this.myMz.find(c => c.code === last.code && sameSlot(c, last));
      yes = Boolean(attacker && (desc === 31 ? !this.oppMz.length && !this.obs.noDirect : this.safeAttack(attacker)));
    } else if (opcode === 13 && code === C.lostParadise && desc === code * 16 + 2) {
      // The engine asks only after paying the three-card send and checking a legal summon.
      yes = true;
    } else if (opcode === 13 && code === C.combinedSlaughter && desc === code * 16 + 2) {
      yes = this.oppThreatCards().some(x => !x.disabled && face(x));
    } else if (code === C.spLittleKnight) {
      yes = this.spScore(desc) > 0;
    } else if (code === C.gustavRocket && desc === code * 16 + 3) {
      yes = true;
    } else if (code === C.varudras && desc !== code * 16 + 3 && card) {
      yes = this.scoreChainCard(this.detail(card), desc) > 0;
    } else if (code === C.varudras || code === C.desirae || code === C.fourArmiesAngel || code === C.uria) {
      yes = (code === C.uria ? this.oppSz : code === C.fourArmiesAngel ? this.oppMz : this.oppThreatCards()).length > 0;
    } else if (code === C.thunderbolt) {
      yes = desc === 0 || Boolean(card && this.scoreChainCard(this.detail(card), desc) > 0);
    } else if (code === C.armityleChaos && desc === code * 16 + 1) {
      yes = this.oppFaceMonsters().length > 0;
    } else if (card) {
      const guard = guardGenericEffectYn(code, desc, {
        hasFoeFaceUpMonster: this.oppFaceMonsters().length > 0,
        hasFoeAnyCard: this.oppThreatCards().length > 0, foeGyLength: this.oppGy.length,
      });
      yes = guard ?? (this.scoreChainCard(this.detail(card), desc) > 0);
    }
    const value = Number(yes);
    if (this.choices.length && !this.choices.some(o => o.value === value)) return this.fail('missing native yes/no choice');
    if (yes && code) {
      this.obs.lastIntentCode = code;
      this.obs.lastIntentDesc = desc;
      if (opcode === 12 && !this.obs.solving) this.obs.pendingActivation = code;
    }
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${code} effectYn/yesNo`, code);
  }

  // ==================== OPTION (OPCODE 14) ====================

  private option(): Decision {
    const src = this.activeSourceCode();
    const choices = this.choices;
    if (!choices.length) return this.fail('empty option choices');

    if (src === C.fallenAndVirtuous) {
      const scores = this.fallenModes();
      const modes = choices.map(o => {
        const desc = o.descriptionId ?? Number(o.label);
        return { o, mode: desc === src * 16 + 1 || o.label === '送墓并破坏' ? 0 :
          desc === src * 16 + 2 || o.label === '墓地苏生' ? 1 : -1 };
      }).filter(m => m.mode >= 0);
      const best = rank(modes, m => scores[m.mode])[0];
      if (!best) return this.fail('unrecognized Fallen and Virtuous modes');
      return this.emit({ value: best.item.o.value }, 'Fallen and Virtuous mode', src);
    }
    if (src === C.albionBranded || src === C.aerialEater) {
      const modes = src === C.albionBranded
        ? this.obs.drawLocked ? [1153, 1190] : [1190, 1153]
        : this.obs.drawLocked ? [src * 16 + 1, src * 16 + 2] : [src * 16 + 2, src * 16 + 1];
      const choice = modes.map(desc => choices.find(o => (o.descriptionId ?? Number(o.label)) === desc)).find(Boolean);
      if (choice) return this.emit({ value: choice.value }, `Choose recovery or resource mode for ${src}`, src);
      return this.fail(`unrecognized effect options for ${src}`);
    }
    if (src === C.gustavRocket && choices.length >= 2) {
      return this.emit({ value: choices[0].value }, 'Gustav Rocket detach material', src);
    }

    if (choices.length === 1) return this.emit({ value: choices[0].value }, `Select sole native branch for ${src}`, src);
    return this.fail(`unrecognized effect options for ${src}`);
  }

  // ==================== SELECTION: CARD (15) / TRIBUTE (20) / UNSELECT (26) ====================

  private selection(): Decision {
    const opcode = this.p.opcode;
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const src = this.activeSourceCode();
    const cards = this.pool.map(c => this.detail(c));

    if (src === C.spLittleKnight && this.activeSourceDescription(src) === src * 16 &&
        expandFieldFirstSelection(this.p, this.p.hint || this.obs.selectionHint) && !cards.some(c => c.controller === 1) &&
        this.oppGy.some(c => publicGraveRemovalValue(c) > 0)) {
      return this.emit({ cancel: true }, 'Open full S:P banish target list', src);
    }

    // 1. Battle attack target (strictly isolated)
    if (opcode === 15 && isBattleAttackTargetPrompt(this.isOwnTurn(), this.isBattlePhase(), this.obs.chain.length, min, max, cards)) {
      const attacker = this.obs.lastAttacker ?? { code: C.hamon, controller: 0, location: LOC.MZ, sequence: 0, attack: 4000 };
      const scored = rank(cards, c => this.battleValue(attacker, c));
      const chosen = scored[0];
      if (chosen.score <= 0 && this.p.cancelable) return this.emit({ cancel: true }, 'Decline unsafe attack target');
      return this.emit({ indices: [chosen.index] }, `Attack target ${chosen.item.code}`, chosen.item.code);
    }

    // 2. Opcode 26 (SelectUnselectCard)
    if (opcode === 26) {
      return this.selectUnselect(src, min, cards);
    }

    if (opcode === 20) return this.selectTributes(cards, min, max, src);

    // 3. Material selection
    const isMaterial = isMaterialSelectionPrompt(opcode, src, cards, NON_MATERIAL_UNSELECT, FUSION_SOURCES);
    if (isMaterial) {
      const scored = rank(cards, c => this.scoreMaterialCard(c, src));
      const picked = scored.slice(0, min).map(x => x.index);
      return this.emit({ indices: picked }, `Material/Tribute for ${src}: ${picked.map(i => cards[i].code).join(',')}`, src);
    }

    // 4. Opcode 15 (General SelectCard)
    const scored = rank(cards, c => this.scoreSelectCard(c, src, this.p.selected ?? []));
    let count = min;
    if (max > min) {
      if (src === C.desirae || src === C.firewallDragon) {
        count = Math.min(max, Math.max(min, this.oppThreatCards().length));
      } else {
        count = Math.max(min, Math.min(max, scored.filter(x => x.score > 20).length));
      }
    }
    const picked = scored.slice(0, count).map(x => x.index);
    if (src === C.spLittleKnight && this.activeSourceDescription(src) === src * 16 + 1 && !this.obs.spFirst && picked.length === 1)
      this.obs.spFirst = cards[picked[0]];
    if (src === C.dhyana && picked.some(i => cards[i].location === LOC.HAND)) this.obs.dhyanaHandMaterial = true;
    return this.emit({ indices: picked }, `SelectCard for ${src}: ${picked.map(i => cards[i].code).join(',')}`, src);
  }

  private selectTributes(cards: SbCard[], min: number, max: number, src: number): Decision {
    type Group = { indices: number[]; score: number };
    const groups = Array.from({ length: Math.min(max, cards.length) + 1 }, () => new Map<number, Group>());
    groups[0].set(0, { indices: [], score: 0 });
    cards.forEach((card, index) => {
      const value = this.scoreMaterialCard(card, src) - 190;
      for (let count = groups.length - 1; count > 0; count--) {
        for (const [sum, group] of groups[count - 1]) {
          if (sum >= min) continue;
          const total = Math.min(min, sum + (card.tribute ?? 1));
          const score = value + group.score;
          if (score > (groups[count].get(total)?.score ?? -Infinity)) {
            groups[count].set(total, { indices: [...group.indices, index], score });
          }
        }
      }
    });
    const best = groups.flatMap(group => {
      const legal = group.get(min);
      return legal ? [legal] : [];
    }).sort((a, b) => b.score - a.score || a.indices.length - b.indices.length)[0];
    if (!best) return this.fail(`no legal tribute group for release value ${min}`);
    return this.emit({ indices: best.indices }, `Release materials for ${src}`, src);
  }

  private selectUnselect(src: number, min: number, cards: SbCard[]): Decision {
    const selected = this.p.selected ?? [];
    const finishable = Boolean(this.p.finishable);
    const isMaterial = isMaterialSelectionPrompt(26, src, cards, NON_MATERIAL_UNSELECT, FUSION_SOURCES);

    if (finishable && !isMaterial && shouldStopPairedUnselect(selected, cards, c => this.isBossCard(c))) {
      return this.emit({ cancel: true }, `Stop paired unselect for ${src}`, src);
    }

    if (finishable && selected.length >= min) {
      if (!this.isLostParadiseSend(src) || selected.length >= 3) {
        return this.emit({ cancel: true }, `Finish unselect for ${src} (${selected.length})`, src);
      }
    }

    const scored = rank(cards, c => isMaterial ? this.scoreMaterialCard(c, src) : this.scoreSelectCard(c, src, selected));
    if (scored.length === 0) {
      if (finishable || this.p.cancelable) return this.emit({ cancel: true }, `Cancel empty unselect for ${src}`, src);
      return this.fail('empty unselect pool');
    }
    if (finishable && scored[0].score <= 0) {
      return this.emit({ cancel: true }, `Stop unselect for ${src} (best<=0)`, src);
    }
    if (src === C.dhyana && scored[0].item.location === LOC.HAND) this.obs.dhyanaHandMaterial = true;
    return this.emit({ indices: [scored[0].index] }, `Unselect pick ${scored[0].item.code} for ${src}`, scored[0].item.code);
  }

  private scoreMaterialCard(c: SbCard, src: number): number {
    if (src === C.dhyana && c.location === LOC.HAND && this.hasExtraCard(C.albionBranded)) return -300;
    if (src === C.combinedSlaughter && SACRED_BEAST_LV10.has(c.code)) return c.location === LOC.HAND ? 250 : 200;
    if (src === C.sequence || src === C.tract) {
      if (!this.lightFiend(c)) return -200;
      if (c.code === C.engraver) return 280;
      if (c.code === C.sequence) return -170;
      if (c.code === C.requiem) return 50;
      return c.location === LOC.MZ && lv(c) === 6 ? -120 : 230;
    }
    const allowBossAsMaterial = src === C.varudras || src === C.gustavMax || src === C.gustavRocket || src === C.armityleChaos;
    const bossGuard = guardBossCostScore(c, src, x => this.isBossCard(x));
    if (bossGuard !== undefined && !allowBossAsMaterial) {
      return bossGuard;
    }

    if (c.controller === 1) {
      return 240 + publicFieldRemovalValue(c, new Set<string>(), { mode: 'send' });
    }

    if (c.location === LOC.GY) {
      if (c.code === C.fabledLurrie) return 150;
      if (c.code === C.requiem || c.code === C.sequence) return 145;
      if (c.code === C.lacrimaMain || c.code === C.engraver) return 130;
      return 80;
    }

    if (src === C.varudras || src === C.gustavMax || src === C.gustavRocket) {
      if (c.code === C.uria) return 160;
      if (c.code === C.raviel) return 150;
      if (c.code === C.hamon) return 145;
      if (c.code === C.loneWanderer) return 155;
      return 120;
    }

    if (src === C.armityleChaos) {
      if (SACRED_BEAST_LV10.has(c.code)) return 150;
      return 100;
    }

    if (src === C.colossus) {
      if (c.code === C.worldMaker) return 180;
      if (c.code === C.hamon && this.myMz.filter(x => x.code === C.hamon).length >= 2) return 140;
      return -150;
    }

    if (c.code === C.martyr) return 170;
    if (c.code === C.fabledLurrie) return 165;
    if (c.code === C.lacrimaMain) return 155;
    if (c.code === C.engraver) return 150;
    if (c.code === C.worldMaker) return 145;
    if (c.code === C.requiem || c.code === C.sequence) return 140;
    if (this.isBossCard(c)) return -200;
    return 90 - atk(c) / 100;
  }

  private scoreLostParadiseCost(c: SbCard, selected: readonly SbCard[]): number {
    if (c.controller !== 0) return -500;
    if (c.location === LOC.MZ && this.isBossCard(c)) return -350;
    const t = majorTypeOf(c);
    if (!t) return -200;

    const lockedType = selected.length > 0 ? majorTypeOf(this.detail(selected[0])) : 0;
    if (lockedType && t !== lockedType) return -500;

    const spells = this.pool.filter(x => majorTypeOf(x) === TYPE_SPELL).length;
    const traps = this.pool.filter(x => majorTypeOf(x) === TYPE_TRAP).length;
    const monsters = this.pool.filter(x => majorTypeOf(x) === TYPE_MONSTER && !(x.location === LOC.MZ && this.isBossCard(x))).length;

    let typeBonus = 0;
    if (t === TYPE_SPELL) typeBonus = spells >= 3 ? 120 : -100;
    else if (t === TYPE_TRAP) typeBonus = traps >= 3 ? 110 : -100;
    else if (t === TYPE_MONSTER) typeBonus = monsters >= 3 ? 80 : -120;

    if (c.location === LOC.SZ && c.code === C.thunderbolt) return typeBonus + 95;
    if (c.location === LOC.SZ && c.code === C.abyssTrap) return typeBonus + 90;
    if (c.location === LOC.HAND && c.code === C.fabledLurrie) return typeBonus + 85;
    if (c.location === LOC.HAND && c.code === C.worldMaker) return typeBonus + 80;
    if (c.location === LOC.HAND && c.code === C.liberation) return typeBonus + 75;
    if (c.location === LOC.HAND && (c.code === C.thunderbolt || c.code === C.abyssTrap)) return typeBonus + 70;
    if (c.location === LOC.MZ && c.code === C.martyr) return typeBonus + 65;
    return typeBonus + 30;
  }

  private scoreHandDiscardCost(c: SbCard): number {
    if (c.code === C.fabledLurrie) return 250;
    if (c.code === C.worldMaker) return 210;
    if (c.code === C.liberation) return 195;
    if (c.code === C.tract || c.code === C.paradiseTrap || c.code === C.engraver) return 185;
    if (c.code === C.thunderbolt || c.code === C.abyssTrap) return 180;
    if (c.code === C.martyr && this.obs.ownNormalSummons > 0) return 170;
    if (SACRED_BEAST_LV10.has(c.code)) {
      const sameCopies = this.myHand.filter(x => x.code === c.code).length;
      if (sameCopies >= 2) return 160;
      if (this.fieldLv10SacredBeasts().length > 0) return 130;
      return 55;
    }
    if (c.code === C.lostParadise && this.hasFieldLostParadise()) return 165;
    if (c.code === C.lostParadise) return 15;
    if (GENERIC_HANDTRAPS.has(c.code)) return 35;
    return 75;
  }

  private isLostParadiseSend(src: number): boolean {
    if (src !== C.lostParadise) return false;
    const hint = integer(this.p.hint, 1) ? this.p.hint : this.obs.selectionHint;
    if (hint === 504 || hint === 509) return hint === 504; // HINTMSG_TOGRAVE / HINTMSG_SPSUMMON
    return (this.p.min ?? 0) >= 3 || !!this.p.selected?.length ||
      this.pool.some(c => c.location === LOC.MZ || c.location === LOC.SZ);
  }

  private scoreSelectCard(c: SbCard, src: number, selected: readonly SbCard[] = []): number {
    if (src === C.spLittleKnight && this.activeSourceDescription(src) === src * 16) {
      if (c.controller === 0) return -500 - this.ownLoss(c);
      return c.location === LOC.GY ? publicGraveRemovalValue(c, { chains: this.obs.chain.map(link => this.toPublicEffect(link)) }) :
        publicFieldRemovalValue(c, undefined, { mode: 'banish', targeted: true, cards: this.s.cards });
    }
    if (src === C.spLittleKnight && this.activeSourceDescription(src) === src * 16 + 1) {
      if (this.obs.spFirst && sameSlot(c, this.obs.spFirst)) return -Infinity;
      if (c.controller === 1) return 230 + publicFieldRemovalValue(c, undefined, { mode: 'banish', targeted: true });
      if (this.spThreatened(c)) return this.isBossCard(c) && c.code !== C.spLittleKnight ? 550 : c.code === C.spLittleKnight ? 500 : 480;
      return c.code === C.spLittleKnight ? 220 : 190 - this.ownLoss(c);
    }
    if (src === C.fallenAndVirtuous && c.location === LOC.GY) return (this.isBossCard(c) ? 205 : atk(c) / 25) + (c.code === C.martyr ? 195 : 0);
    if (src === C.dhyana && c.location === LOC.GY) return c.code === C.martyr || SACRED_BEAST_LV10.has(c.code) ? 250 : 80;
    if (src === C.paradiseTrap && c.controller === 0 && c.location === LOC.MZ) return this.ownLoss(c) + (c.code === C.desirae ? 70 : 0);
    if (src === C.lostParadise) {
      if (this.isLostParadiseSend(src)) return this.scoreLostParadiseCost(c, selected);
      if (c.controller !== 0) return -500;
      const onField = this.myMz.some(x => x.code === c.code);
      if (c.code === C.hamon) return onField ? 180 : 196;
      if (c.code === C.raviel) return onField ? 180 : 192;
      if (c.code === C.uria) return onField ? 180 : 188;
      return c.code === C.martyr ? 155 : 90;
    }

    const desiraeSend = src === C.desirae && this.activeSourceDescription(src) === src * 16 + 1;
    if (desiraeSend && c.controller === 0 && (c.location === LOC.MZ || c.location === LOC.SZ)) {
      return -this.ownLoss(c) + (c.code === C.fabledLurrie || c.code === C.engraver ? 40 : 0);
    }

    // 2. Opponent Field Removal / Negation Targets
    if (c.controller === 1 && (c.location === LOC.MZ || c.location === LOC.SZ)) {
      const mode: RemovalMode = (src === C.spLittleKnight || src === C.fourArmiesAngel)
        ? 'banish'
        : (src === C.firewallDragon) ? 'return'
        : (src === C.desirae || src === C.paradiseTrap) ? 'send'
        : 'destroy';
      if (src === C.imperm || src === C.veiler || src === C.armityleChaos || src === C.desirae && !desiraeSend ||
          src === C.abyssTrap || src === C.combinedSlaughter) {
        const activating = (src === C.imperm || src === C.veiler) && this.obs.chain.findLast(link =>
          link.controller === 1 && link.location === LOC.MZ && !link.negated && !link.solved);
        const exact = activating && c.code === activating.code && sameSlot(c, activating);
        return 100 + publicNegationTargetValue(c) + (c.disabled || (c.status ?? 0) & 1 ? -80 : exact ? 200 : 0);
      }
      return 100 + publicFieldRemovalValue(c, undefined, { mode, cards: this.s.cards }) +
        (desiraeSend && c.location === LOC.MZ ? atk(c) / 40 : 0);
    }

    // 3. Opponent GY Targets
    if (c.controller === 1 && c.location === LOC.GY) {
      return 120 + publicGraveRemovalValue(c);
    }

    // 4. Deck Searches / Placements / Sends
    if (c.location === LOC.DECK) {
      if (src === C.liberation) {
        if (c.code === C.hamon && !this.myHand.some(x => x.code === C.hamon)) return 195;
        if (c.code === C.worldMaker && !this.myHand.some(x => x.code === C.worldMaker)) return 190;
        if (c.code === C.raviel && !this.myHand.some(x => x.code === C.raviel)) return 185;
        if (c.code === C.martyr && !this.myHand.some(x => x.code === C.martyr)) return 180;
        if (c.code === C.uria) return 170;
        return 80;
      }
      if (src === C.hamon) {
        if (c.code === C.thunderbolt && !this.hasFieldLostParadise() && !this.myHand.some(x => x.code === C.thunderbolt)) return 195;
        if (c.code === C.lostParadise && !this.hasFieldLostParadise() && !this.myHand.some(x => x.code === C.lostParadise)) return 190;
        if (c.code === C.liberation) return 180;
        return 90;
      }
      if (src === C.raviel) {
        if (c.code === C.hamon && !this.myHand.some(x => x.code === C.hamon)) return 192;
        if (c.code === C.worldMaker && !this.myHand.some(x => x.code === C.worldMaker)) return 186;
        if (c.code === C.martyr && !this.myHand.some(x => x.code === C.martyr)) return 182;
        if (c.code === C.uria) return 175;
        return 90;
      }
      if (src === C.uria) {
        if (c.code === C.abyssTrap) return 188;
        if (c.code === C.combinedSlaughter) return 182;
        return 90;
      }
      if (src === C.martyr) {
        if (c.code === C.lostParadise && !this.hasFieldLostParadise()) return 198;
        if (c.code === C.thunderbolt) return 186;
        if (c.code === C.abyssTrap) return 176;
        return 90;
      }
      if (src === C.thunderCall) {
        if (!this.hasHandLv10SacredBeast() && c.code === C.hamon) return 194;
        if (c.code === C.worldMaker) return 188;
        if (c.code === C.hamon) return 182;
        return 90;
      }
      if (src === C.soulCard) {
        if (c.code === C.hamon) return 192;
        if (c.code === C.raviel) return 186;
        return 90;
      }
      if (src === C.engraver) {
        if (c.code === C.tract) return 195;
        if (c.code === C.paradiseTrap) return 175;
        return 90;
      }
      if (src === C.tract) {
        if (c.code === C.fabledLurrie) return 196;
        if (c.code === C.lacrimaMain) return 185;
        if (c.code === C.engraver) return 178;
        return 90;
      }
      if (src === C.lacrimaMain || src === C.requiem || src === C.paradiseTrap) {
        if (c.code === C.engraver && !this.myGy.some(x => x.code === C.engraver)) return 194;
        if (c.code === C.lacrimaMain) return 188;
        if (c.code === C.paradiseTrap) return 180;
        return 90;
      }
      return 80;
    }

    // 5. Extra Deck Sends
    if (c.location === LOC.EXTRA) {
      if ((src === C.fallenAndVirtuous || src === C.dhyana) && c.code === C.albionBranded) return 275;
      if ((src === C.sequence || src === C.tract) && c.code === C.desirae) return 265;
      if (src === C.combinedSlaughter && c.code === C.armityleChaos) return 275;
      if (src === C.paradiseTrap && c.code === C.desirae) return 195;
      return 90;
    }

    const hint = this.p.hint || this.obs.selectionHint;
    if (src === C.worldMaker && c.controller === 0) {
      if (hint === 509 && this.worldMakerTarget(c)) {
        return 200 + Number(SACRED_BEAST_LV10.has(c.code)) * 30 - this.obs.drawsForSummon([c.location]) * 100;
      }
      if (hint === 501 && c.location === LOC.HAND) {
        const preserve = this.worldMakerTarget(c) && !this.myHand.some(x => !sameSlot(x, c) && this.worldMakerTarget(x)) &&
          (this.activeSourceDescription(src) === src * 16 || this.obs.drawsForSummon([LOC.HAND]) < this.obs.drawsForSummon([LOC.GY]));
        return this.scoreHandDiscardCost(c) - Number(preserve) * 240;
      }
    }

    // 6. Own Hand Selection (Discards / Special Summons from Hand)
    if (c.controller === 0 && c.location === LOC.HAND) {
      if (src === C.worldMaker) {
        if (selected.length === 0 && !this.pool.every(x => SACRED_BEAST_MONSTERS.has(x.code) && x.code !== C.worldMaker)) {
          return this.scoreHandDiscardCost(c);
        }
        if (c.code === C.hamon) return 192;
        if (c.code === C.raviel) return 188;
        if (c.code === C.uria) return 184;
      }
      return this.scoreHandDiscardCost(c);
    }

    // 7. Own GY / Banished Selection (Revives / Recycles / Shuffles)
    if (c.controller === 0 && (c.location === LOC.GY || c.location === LOC.BANISHED)) {
      if (src === C.worldMaker || src === C.combinedSlaughter) {
        if (c.code === C.hamon) return 196;
        if (c.code === C.raviel) return 192;
        if (c.code === C.uria) return 188;
        if (c.code === C.martyr) return 155;
        return 90;
      }
      if (src === C.agnumday || src === C.lacrimaMain) {
        if (c.code === C.desirae) return 195;
        if (c.code === C.sequence) return 188;
        if (c.code === C.engraver) return 182;
        return 100;
      }
      if (src === C.barricadeborgBlocker) {
        if (c.code === C.lostParadise) return 195;
        if (c.code === C.thunderbolt) return 185;
        return 100;
      }
      if (src === C.engraver || src === C.desirae) {
        if (c.code === C.requiem || c.code === C.sequence || c.code === C.agnumday) return 190;
        if (c.code === C.fabledLurrie) return 175;
        return 110;
      }
      return 85 + atk(c) / 100;
    }

    // 8. Own Field Selection (Equip targets, S:P self-banish, Boss protection)
    if (c.controller === 0 && (c.location === LOC.MZ || c.location === LOC.SZ)) {
      if (src === C.spLittleKnight) {
        if (c.code === C.spLittleKnight) return 260;
        if (this.isBossCard(c)) return -350;
        return 190;
      }
      if (src === C.requiem || src === C.sequence) {
        if (c.code === C.desirae) return 220;
        if (c.code === C.engraver) return 190;
        return 120;
      }
      if (src === C.paradiseTrap && c.code === C.desirae) return 200;
      if (this.isBossCard(c)) return -300;
      return 30;
    }

    return 20;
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
    const order = rank(pool, x => {
      const center = 10 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === LOC.MZ) * 30 + center;
      const columnTrap = this.oppSz.some(c => c.sequence === 4 - x.sequence && !face(c));
      const linkCard = Boolean(this.obs.lastIntentCard && isLink(this.obs.lastIntentCard));
      if (x.location === LOC.MZ) return Number(x.controller === 0) * 100 + Number(linkCard === (x.sequence >= 5)) * 30 + center;
      return Number(x.controller === 0) * 100 + (this.obs.impermColumns.has(x.sequence) ? -200 : columnTrap ? -20 : 10) + center;
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} zone(s)`);
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p) || this.activeSourceCode();
    if (!this.choices.length) return this.fail('invalid native position');
    const smallMonsters = new Set<number>([
      C.martyr, C.fabledLurrie, C.lacrimaMain, C.uria,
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
      if (c.code === C.martyr || c.code === C.lacrimaMain || c.code === C.hamon) return 100;
      if (c.code === C.fabledLurrie || c.code === C.desirae || c.code === C.worldMaker) return 300;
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

export class SacredBeastsPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: SacredBeastsDeck;
  private readonly observation = new Observation();
  private readonly trace: Trace[] = [];
  private decisions = 0;

  constructor(deck: SacredBeastsDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff)))) {
      throw new Error('SacredBeastsPilot: expected physical Main, Extra and optional Side Deck passcodes');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard)
      || !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END)
      || !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x))) {
      throw new Error('SacredBeastsPilot: invalid visible native state');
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
    const { turn, thunderActivatedInHand, oppSpecialSummons } = this.observation;
    return {
      program: 'sacred-beasts' as const,
      turn,
      decisions: this.decisions,
      flags: { thunderActivatedInHand },
      oppSpecialSummons,
      terminals: {
        varudras: C.varudras,
        armityleChaos: C.armityleChaos,
        colossus: C.colossus,
        desirae: C.desirae,
        caesar: C.caesar,
        underworldGoddess: C.underworldGoddess,
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
