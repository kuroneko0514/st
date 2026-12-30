import { CardPolicy } from './SharedCardPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, SHARED_LOC as L, SHARED_POS as P,
  guardBossCostScore, guardHandTrapPhase, guardNormalSummon,
  isBattleAttackTargetPrompt, parseNativeMessages, resolvePromptCardCode,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  REFLECT_DAMAGE_MONSTERS, publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicOpponentFusionMaterial, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectSpecialSummons,
  publicEffectThreatensFieldTarget, publicEffectClearsBoard, publicFieldEffectAlreadyNegated, publicMonsterTargetable,
  publicChainNegationTargetValue,
  publicNegationTargetValue, publicSelectionDetails, sharedCounterRegistry, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';

export const PREDAPLANT_CARDS = {
  instant: 1845204, // 简易融合
  spark: 6325660, // 霆王的闪光
  bramble: 6560411, // 黑蔷薇破灭龙
  predaprime: 8148322, // 捕食霸种融合
  imperm: 10045474, // 无限泡影
  guardian: 11321089, // 守护者·奇美拉
  garura: 11765832, // 共命之翼 迦楼罗
  white: 12213463, // 白蔷薇龙
  pruning: 14463695, // 捕食嫁接
  ash: 14558127, // 灰流丽
  triantis: 17825378, // 捕食植物 黏菖蒲螳螂
  lilizard: 18595008, // 捕食植物 喷瓜蜥蜴
  maxx: 23434538, // 增殖的G
  polymerization: 24094653, // 融合
  called: 24224830, // 墓穴的指名者
  chimerafflesia: 25586143, // 捕食植物 奇美拉大花草
  red: 26118970, // 赤蔷薇龙
  heavenly: 27118421, // 四天之龙 凶饿毒融合龙
  sp: 29301450, // S：P小夜骑士
  virtuous: 30271097, // 落胤与圣女
  practice: 31643613, // 捕食活动
  rage: 33955120, // 黑蔷薇与荆棘之魔女
  patchwork: 34773082, // 魔玩具补缀
  surprise: 35167375, // 惊喜融合
  scorpio: 35272499, // 捕食植物 蜂兰蝎
  predapower: 39915560, // 凶饿毒捕食融合龙
  impulse: 40366667, // 灵王的波动
  venom: 41209827, // 凶饿毒融合龙
  fata: 41763141, // 蜃欺龙
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  mirrorjade: 44146295, // 冰剑龙 幻冰龙
  branded: 44362883, // 烙印融合
  planning: 44536921, // 捕食计划
  duper: 44886582, // 超逸融合
  byblisp: 44932065, // 捕食植物 腺毛草胡蜂
  longinephila: 44994712, // 捕食植物 长叶挖耳草络新妇
  superPoly: 48130397, // 超融合
  lonefire: 48686504, // 孤火花
  romarin: 49964567, // 支索帆水手·航海迷迭香
  planet: 51858200, // 捕食惑星
  spinodionaea: 52792430, // 捕食植物 捕蝇草棘龙
  maiden: 53325667, // 花园蔷薇少女
  sarraceniant: 53819028, // 捕食植物 瓶子草蚁
  mudragon: 54757758, // 沼地的泥龙王
  darkLaw: 58481572, // 假面英雄 暗爪
  heavy: 58570206, // 多层融合
  edgeImp: 61173621, // 锋利小鬼·链子
  cobra: 61677004, // 捕食植物 蛇瓶草眼镜蛇
  ip: 65741786, // I：P百变莱娜
  witch: 66100116, // 堇菜之暴力魔女
  ambulomelides: 66309175, // 捕食植物 凤梨食虫谷精游走鲸
  bal: 66787942, // 捕食植物 羊角麻蝇王
  albaz: 68468459, // 阿不思的落胤
  garden: 69053263, // 黑蔷薇华园
  shoot: 69167267, // 馨香蔷薇的发芽
  dragostapelia: 69946549, // 捕食植物 犀角龙
  bufolicula: 70427670, // 捕食植物 土瓶草蟾蜍
  lubellion: 70534340, // 神炎龙 赫界龙
  blackRose: 73580471, // 黑蔷薇龙
  substitute: 74335036, // 置换融合
  triphy: 79864860, // 捕食植物 露松藤三头龙
  dracaena: 79966218, // 血树龙姬 龙血树鬼
  daredevil: 82370493, // 捕食植物 魔爪花蛮勇鬼
  brandedRed: 82738008, // 赫之烙印
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  albion: 87746184, // 烙印龙 白界龙
  ponics: 88069597, // 捕食花盆
  primitive: 89176044, // 捕食原生
  sundew: 89181134, // 捕食植物 茅膏菜伞蜥
  knight: 92595825, // 夜蔷薇之黑骑士
  rox: 93708824, // 十六夜蔷薇龙
  droll: 94145021, // 小丑与锁鸟
  theseus: 96334243, // 忒修斯魔栖物
  veiler: 97268402, // 效果遮蒙者
  hydra: 99913726, // 捕食植物 露松水螅龙
} as const;
const C = PREDAPLANT_CARDS;

// Printed facts from the local CDB. Native instance values take precedence.
type Printed = readonly [type: number, level: number, atk: number, def: number, race: number, attribute: number];
const PRINTED: Partial<Record<number, Printed>> = {
  [C.instant]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.spark]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.bramble]: [0x2021, 7, 2400, 1800, 0x400, 0x4],
  [C.predaprime]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.imperm]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.guardian]: [0x61, 9, 3300, 3300, 0x4000, 0x20],
  [C.garura]: [0x61, 6, 1500, 2400, 0x200, 0x20],
  [C.white]: [0x21, 4, 1200, 1000, 0x2000, 0x20],
  [C.pruning]: [0x40002, 0, 0, 0, 0x0, 0x0],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4],
  [C.triantis]: [0x1000021, 8, 2400, 1000, 0x400, 0x20],
  [C.lilizard]: [0x21, 3, 1200, 1200, 0x400, 0x20],
  [C.maxx]: [0x21, 2, 500, 200, 0x800, 0x1],
  [C.polymerization]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.called]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.chimerafflesia]: [0x61, 7, 2500, 2000, 0x400, 0x20],
  [C.red]: [0x1021, 3, 1000, 1800, 0x2000, 0x20],
  [C.heavenly]: [0x61, 8, 2800, 2000, 0x2000, 0x20],
  [C.sp]: [0x4000021, 2, 1600, 40, 0x1, 0x20],
  [C.virtuous]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.practice]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.rage]: [0x2021, 6, 1600, 2400, 0x400, 0x20],
  [C.patchwork]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.surprise]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.scorpio]: [0x21, 3, 1200, 800, 0x400, 0x20],
  [C.predapower]: [0x61, 10, 3600, 2500, 0x2000, 0x20],
  [C.impulse]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.venom]: [0x61, 8, 2800, 2000, 0x2000, 0x20],
  [C.fata]: [0x61, 5, 1000, 2500, 0x2000, 0x8],
  [C.fuwalos]: [0x21, 4, 100, 600, 0x200, 0x8],
  [C.mirrorjade]: [0x61, 8, 3000, 2500, 0x800000, 0x20],
  [C.branded]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.planning]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.duper]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.byblisp]: [0x21, 1, 0, 1900, 0x400, 0x20],
  [C.longinephila]: [0x1021, 1, 600, 100, 0x400, 0x20],
  [C.superPoly]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.lonefire]: [0x21, 3, 500, 1400, 0x400, 0x4],
  [C.romarin]: [0x1021, 4, 1600, 300, 0x400, 0x10],
  [C.planet]: [0x20004, 0, 0, 0, 0x0, 0x0],
  [C.spinodionaea]: [0x21, 4, 1800, 0, 0x400, 0x20],
  [C.maiden]: [0x2021, 5, 1600, 2400, 0x400, 0x20],
  [C.sarraceniant]: [0x21, 1, 100, 600, 0x400, 0x20],
  [C.mudragon]: [0x61, 4, 1900, 1600, 0x800000, 0x2],
  [C.darkLaw]: [0x61, 6, 2400, 1800, 0x1, 0x20],
  [C.heavy]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.edgeImp]: [0x21, 4, 1200, 1800, 0x8, 0x20],
  [C.cobra]: [0x21, 3, 1000, 1500, 0x400, 0x20],
  [C.ip]: [0x4000021, 2, 800, 5, 0x1000000, 0x20],
  [C.witch]: [0x21, 4, 1100, 1200, 0x400, 0x20],
  [C.ambulomelides]: [0x61, 5, 1000, 2500, 0x400, 0x20],
  [C.bal]: [0x3021, 4, 1900, 1000, 0x400, 0x20],
  [C.albaz]: [0x21, 4, 1800, 0, 0x2000, 0x20],
  [C.garden]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.shoot]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.dragostapelia]: [0x61, 8, 2700, 1900, 0x400, 0x20],
  [C.bufolicula]: [0x1000021, 1, 0, 0, 0x400, 0x20],
  [C.lubellion]: [0x61, 8, 2500, 3000, 0x2000, 0x10],
  [C.blackRose]: [0x2021, 7, 2400, 1800, 0x2000, 0x4],
  [C.substitute]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.triphy]: [0x61, 9, 3000, 3000, 0x400, 0x20],
  [C.dracaena]: [0x1021, 1, 0, 0, 0x400, 0x20],
  [C.daredevil]: [0x61, 6, 2200, 1500, 0x400, 0x20],
  [C.brandedRed]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.purulia]: [0x21, 4, 100, 600, 0x40, 0x2],
  [C.albion]: [0x61, 8, 2500, 2000, 0x2000, 0x20],
  [C.ponics]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.primitive]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.sundew]: [0x21, 2, 600, 200, 0x400, 0x20],
  [C.knight]: [0x1021, 3, 1000, 1000, 0x400, 0x20],
  [C.rox]: [0x1021, 3, 1600, 1200, 0x2000, 0x20],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8],
  [C.theseus]: [0x1041, 5, 2200, 1800, 0x10, 0x2],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10],
  [C.hydra]: [0x21, 5, 800, 2300, 0x400, 0x20],
};
const MONSTER = 1, SPELL = 2, FIELD_SPELL = 0x80000, EFFECT = 0x20, FUSION = 0x40, TUNER = 0x1000, SYNCHRO = 0x2000;
const TOKEN = 0x4000, XYZ = 0x800000, PENDULUM = 0x1000000, LINK = 0x4000000;
const DARK = 32, LIGHT = 16, PLANT = 0x400, DRAGON = 0x2000, PZONE = 0x200;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const PREDATOR = 0x1041;
const H = { release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, hand: 506, summon: 509,
  set: 510, fusion: 511, synchro: 512, link: 533, face: 514, defense: 517, attack: 549, target: 551, counter: 572, negate: 573 };

const PREDA = new Set<number>([C.triantis, C.lilizard, C.chimerafflesia, C.heavenly, C.scorpio, C.predapower,
  C.byblisp, C.longinephila, C.spinodionaea, C.sarraceniant, C.cobra, C.ambulomelides, C.bal, C.dragostapelia,
  C.bufolicula, C.triphy, C.daredevil, C.sundew, C.hydra]);
const ROSE = new Set<number>([C.white, C.red, C.rox, C.blackRose]);
const FUSION_SPELLS = new Set<number>([C.instant, C.predaprime, C.polymerization, C.branded, C.duper,
  C.superPoly, C.heavy, C.substitute, C.brandedRed]);
const FUSION_SEARCH = new Set<number>([C.polymerization, C.substitute, C.superPoly, C.instant, C.predaprime,
  C.branded, C.duper, C.heavy, C.surprise]);
const FUSION_EFFECTS = new Set<number>([...FUSION_SPELLS, C.albion, C.lubellion, C.albaz, C.bufolicula,
  C.sundew, C.heavenly, C.bal, C.planet, C.surprise]);
const BOSSES = new Set<number>([C.predapower, C.triphy, C.dragostapelia, C.heavenly, C.mirrorjade,
  C.darkLaw, C.bramble, C.guardian, C.venom]);
const SETTABLE = new Set<number>([C.superPoly, C.duper, C.planning, C.planet, C.predaprime, C.brandedRed,
  C.virtuous, C.called, C.imperm, C.impulse, C.spark, C.shoot]);
const TORRENTIAL = 53582587;
const DONNA = 8728498; // 空牙团的怀剑 唐娜
const MEOWLS = 87126721; // 欢聚友伴·喵呜黑猫
const QLI_LEVEL_IMMUNITY = new Set([13073850, 27279764, 37991342, 40061558, 64496451, 87588741, 90885155, 91907707]);
const DRAW_TAX = new Set<number>([C.maxx, C.fuwalos, C.purulia, MEOWLS]);
const ALBAZ_FUSIONS = new Set<number>([C.mirrorjade, C.albion, C.lubellion]);

export type PredaplantDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Variant = 'pure' | 'branded_ocg' | 'branded_patchwork' | 'rose';
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  status?: number;
  alias?: number;
  available?: number;
  parameter?: number;
  tribute?: number;
  description?: string | number;
  direct?: boolean;
  summonType?: number;
  equipped?: boolean;
  equipTarget?: PublicTarget;
  equippedTo?: PublicTarget;
  forced?: boolean;
  counters?: Record<number, number>;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: PublicTarget[];
  choices?: Choice[];
  hint?: number | string;
  count?: number;
  target?: number;
  mode?: number;
  forced?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: Card[];
  prompt?: Prompt | null;
}
type Decision = { answer: NativeAnswer; reason: string; code?: number };
type Action = 'normal' | 'special' | 'position' | 'setMonster' | 'setSpell' | 'activate' |
  'battle' | 'end' | 'shuffle' | 'attack' | 'main2' | 'pass' | 'flip';
type Source = { code: number; index: number; card?: Card };
type Intent = { card: Card; desc: number; action: Action };
type Chain = PublicEffect & {
  nativeIndex: number; activationNegated?: boolean; fromHand?: boolean; setImperm?: boolean; impermColumn?: number;
};
type Route = { target: number; materials: Card[]; score: number; lethal?: boolean };
const int = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && min <= n && n <= max;
const oneOf = (code: number, ...codes: number[]) => codes.includes(code);
const hasType = (c: Card, flag: number) => !!((c.type ?? 0) & flag);
const face = (c: Card) => !!((c.position ?? 1) & P.FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => hasType(c, XYZ | LINK) ? 0 : c.level ?? 0;
const isPoly = (c: Card) => c.code === C.polymerization || c.code === C.substitute;
const onField = (c: Card) => c.location === L.MZ || c.location === L.SZ || c.location === PZONE;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const sameMaterial = (a: Card, b: Card) => same(a, b) ||
  a.code === b.code && a.controller === b.controller && a.location === b.location &&
  (a.location === L.DECK || a.location === L.EXTRA);
const effectIndex = (code: number, desc: number) => code > 0 && Math.floor(desc / 16) === code ? desc % 16 : -1;
const descOf = (c: Choice) => c.descriptionId ?? (typeof c.card?.description === 'number' ?
  c.card.description : /^\d+$/.test(c.label) ? artworkDescription(Number(c.label)) : 0);
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const validPlace = (c: PublicTarget) =>
  !!c && int(c.controller, 0, 1) && int(c.location, 0, 0x200) && int(c.sequence, 0, 255);
const validCard = (c: Card) => validPlace(c) && int(c.code, 0, 0x7fffffff);
function facts(c: Card): Card {
  const values = PRINTED[c.code];
  if (!values) return c;
  const [type, lv, attack, defense, race, attribute] = values;
  return { type, level: lv, attack, defense, race, attribute, ...c };
}
const cardOf = (code: number, location: number, sequence = 0): Card =>
  facts({ code, location, controller: 0, sequence });
const actionOf = (choice: Choice, op: number): Action | undefined => {
  if (op === 16) return choice.value === -1 && !choice.card ? 'pass' : choice.card ? 'activate' : undefined;
  if (choice.label === '反转召唤') return 'flip';
  const actions: Action[] = op === 10 ? ['activate', 'attack', 'main2', 'end'] :
    ['normal', 'special', 'position', 'setMonster', 'setSpell', 'activate', 'battle', 'end', 'shuffle'];
  return actions[choice.value & 0xffff];
};

class Observation {
  cursor = 0;
  turn = -1;
  hint = 0;
  hintSource = 0;
  intent?: Intent;
  attack?: Card;
  attackTarget?: PublicTarget;
  replayingAttack = false;
  selectedTarget?: Card;
  bridge?: Card;
  surpriseRace?: number;
  surpriseAttribute?: number;
  fusionTarget = 0;
  fusionPlan?: Route;
  chains = new Map<number, Chain>();
  solving?: Chain;
  counters = new Map<string, number>();
  specialSummoned = new Map<string, number>();
  fusedVenom = new Set<string>();
  noDirectAttack = false;
  used = new Set<string>();
  counterTargets = new Set<string>();
  refusedAttacks = new Set<string>();
  cobraUsed = false;
  fusionOnly = false;
  synchroOnly = false;
  plantDragonOnly = false;
  private plantDragonCommitted = false;
  private readonly dracaenaOathLinks = new Set<number>();
  handLock = 0;
  readonly drawTaxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  private readonly opposingSetColumns = new Set<number>();
  taxDraws = 0;
  private readonly summonOrigins = new Map<string, { code: number; location: number }>();
  private readonly summonTaxes = new Set<number>();
  drawLocked = false;

  private clearChain() {
    if (this.dracaenaOathLinks.size > 0) this.plantDragonCommitted = true;
    this.dracaenaOathLinks.clear();
    this.plantDragonOnly = this.plantDragonCommitted;
    this.chains.clear();
    this.solving = undefined;
    this.clearIntent();
  }

  clearIntent() {
    this.hint = this.hintSource = this.fusionTarget = 0;
    this.fusionPlan = undefined;
    this.intent = this.selectedTarget = this.bridge = undefined;
    this.counterTargets.clear();
    this.surpriseRace = this.surpriseAttribute = undefined;
  }

  private newTurn() {
    this.clearChain();
    this.attack = this.attackTarget = undefined;
    this.replayingAttack = false;
    this.refusedAttacks.clear();
    this.used.clear();
    this.fusionOnly = this.synchroOnly = this.plantDragonOnly = this.plantDragonCommitted = this.drawLocked = this.noDirectAttack = false;
    this.dracaenaOathLinks.clear();
    this.drawTaxes.clear();
    this.impermColumns.clear();
    this.taxDraws = 0;
    this.summonOrigins.clear();
    this.summonTaxes.clear();
  }

  observe(turn: number, messages: readonly NativeMessage[] | undefined) {
    if (turn < this.turn || messages && messages.length < this.cursor)
      throw new Error('PredaplantPilot: turn or cumulative history regressed');
    const batch = messages?.slice(this.cursor) ?? [];
    const lengths: Record<number, number> = { 2: 7, 40: 2, 50: 17, 62: 9, 70: 17, 72: 2, 73: 2,
      75: 2, 76: 2, 101: 8, 102: 8, 110: 9 };
    for (const m of batch) {
      if (!m || !int(m.opcode, 1, 255) || typeof m.raw !== 'string' || !/^(?:[0-9a-f]{2})+$/i.test(m.raw) ||
          parseInt(m.raw.slice(0, 2), 16) !== m.opcode)
        throw new Error('PredaplantPilot: malformed native message');
      // The visible-state harness masks private messages to a one-byte opcode.
      if (m.raw.length > 2 && m.raw.length / 2 < (lengths[m.opcode] ?? 1))
        throw new Error(`PredaplantPilot: truncated native message ${m.opcode}`);
    }
    if (turn !== this.turn && !batch.some(m => m.opcode === 40)) this.newTurn();
    for (const m of artworkMessages(batch)) {
      const bytes = Uint8Array.from(m.raw.match(/../g)!, b => parseInt(b, 16));
      const view = new DataView(bytes.buffer);
      const at = (i: number): PublicTarget =>
        ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const [event] = parseNativeMessages([m]);
      switch (event?.kind) {
        case 'new_turn': this.newTurn(); break;
        case 'chain_end': this.clearChain(); break;
        case 'chaining': {
          const effect = effectIndex(event.code, event.desc);
          const fromHand = event.location === L.HAND || this.intent?.card.code === event.code &&
            this.intent.card.location === L.HAND;
          const setImperm = event.controller === 1 && event.code === C.imperm && event.location === L.SZ &&
            this.opposingSetColumns.delete(event.sequence);
          const link: Chain = { card: event.code, owner: event.controller, location: event.location,
            sequence: event.sequence, key: `${event.code}:${Math.max(0, effect)}`, description: event.desc,
            effect: Math.max(0, effect), nativeIndex: event.chainIndex, fromHand, setImperm };
          this.chains.set(event.chainIndex, link);
          if (link.owner === 0) {
            this.used.add(link.key);
            if (link.card === C.cobra) this.cobraUsed = true;
            // Dracaena registers the oath while paying the cost.
            if (link.card === C.dracaena) {
              this.dracaenaOathLinks.add(event.chainIndex);
              this.plantDragonOnly = true;
            }
          }
          break;
        }
        case 'chain_solving':
          this.solving = this.chains.get(event.chainIndex);
          this.fusionTarget = 0;
          this.fusionPlan = undefined;
          break;
        case 'chain_negated': {
          const link = this.chains.get(event.chainIndex);
          if (link) {
            link.disabled = true;
            if (m.opcode === 75) {
              link.activationNegated = true;
              if (this.dracaenaOathLinks.delete(event.chainIndex)) {
                this.plantDragonOnly = this.plantDragonCommitted || this.dracaenaOathLinks.size > 0;
              }
            }
          }
          break;
        }
        case 'chain_solved': {
          const link = this.chains.get(event.chainIndex);
          if (link) this.resolved(link);
          this.solving = undefined;
          break;
        }
        case 'move': {
          const from = at(5), to = at(9);
          if (from.controller === 1 && from.location === L.SZ) this.opposingSetColumns.delete(from.sequence);
          if (to.controller === 1 && to.location === L.SZ && to.sequence < 5) {
            // The native view hides a set card's name. Identify Imperm when it is revealed in MSG_CHAINING.
            if (bytes[12] & P.FACE_DOWN) this.opposingSetColumns.add(to.sequence);
            else this.opposingSetColumns.delete(to.sequence);
          }
          const count = this.counters.get(slot(from));
          const summoned = this.specialSummoned.get(slot(from));
          const fusedVenom = from.location === L.MZ && this.fusedVenom.delete(slot(from));
          if (to.location === L.MZ && fusedVenom && event.code === C.venom)
            this.fusedVenom.add(slot(to));
          if (from.location === L.MZ) {
            this.counters.delete(slot(from));
            this.specialSummoned.delete(slot(from));
          }
          if (to.location === L.MZ) {
            if (to.controller === 0 && from.location !== L.MZ)
              this.summonOrigins.set(slot(to), { code: event.code, location: from.location });
            this.counters.delete(slot(to));
            if (count && from.location === L.MZ && (bytes[8] & P.FACE_UP) && (bytes[12] & P.FACE_UP))
              this.counters.set(slot(to), count);
            if (summoned && from.location === L.MZ) this.specialSummoned.set(slot(to), summoned);
          }
          break;
        }
      }
      if (m.opcode === 53 && bytes.length === 10 && !(bytes[9] & P.FACE_UP)) this.counters.delete(slot(at(5)));
      if ((m.opcode === 60 || m.opcode === 62) && bytes.length === 9) {
        const key = slot(at(5));
        const code = view.getUint32(1, true) & 0x7fffffff;
        if (m.opcode === 62) this.specialSummoned.set(key, code);
        else this.specialSummoned.delete(key);
        if (bytes[5] === 0) {
          const origin = this.summonOrigins.get(key);
          this.summonOrigins.delete(key);
          if (code === C.venom && m.opcode === 62 && origin?.code === code && origin.location === L.EXTRA &&
              this.solving && FUSION_EFFECTS.has(this.solving.card))
            this.fusedVenom.add(key);
          if (!this.drawLocked) {
            for (const tax of this.drawTaxes.keys())
              if (this.taxApplies(tax, origin?.code === code ? origin.location : undefined, m.opcode === 60))
                this.summonTaxes.add(tax);
          }
        }
      }
      if (m.opcode === 61 || m.opcode === 63) {
        for (const tax of this.summonTaxes) this.taxDraws += this.drawTaxes.get(tax) ?? 0;
        this.summonTaxes.clear();
      }
      if (m.opcode === 74) this.summonTaxes.clear();
      if (m.opcode === 2 && bytes.length === 7 && bytes[2] === 0) {
        if (bytes[1] === 3) this.hint = view.getUint32(3, true);
        if (bytes[1] === 2 || bytes[1] === 10) this.hintSource = artworkCode(view.getUint32(3, true));
      }
      if (m.opcode === 2 && bytes.length === 7 && bytes[1] === 11 && bytes[2] === 1) {
        const link = this.solving;
        // A set Imperm that loses its target can finish resolving without applying the column.
        if (link?.setImperm && link.sequence !== undefined && view.getUint32(3, true) === (1 << (link.sequence + 8)))
          link.impermColumn = 4 - link.sequence;
      }
      if (m.opcode === 83 && bytes.length >= 2) {
        if (bytes.length !== 2 + bytes[1] * 4) throw new Error('PredaplantPilot: malformed target list');
        const link = this.solving ?? this.chains.get([...this.chains.keys()].at(-1) ?? 0);
        if (link && !link.resolved) {
          const targets = [...(link.targets ?? [])];
          for (let i = 0; i < bytes[1]; i++) {
            const target = at(2 + 4 * i);
            if (!targets.some(t => slot(t) === slot(target))) targets.push(target);
          }
          link.targets = targets;
        }
      }
      if ((m.opcode === 101 || m.opcode === 102) && bytes.length === 8 && view.getUint16(1, true) === PREDATOR) {
        const key = slot(at(3));
        this.counters.set(key, Math.max(0, (this.counters.get(key) ?? 0) +
          (m.opcode === 101 ? 1 : -1) * view.getUint16(6, true)));
      }
      if (m.opcode === 110 && bytes.length === 9) {
        this.attack = bytes[1] === 0 && this.intent?.action === 'attack' ? this.intent.card : { ...at(1), code: 0 };
        this.attackTarget = bytes[6] ? at(5) : undefined;
      }
      if (m.opcode === 113 || m.opcode === 114) {
        this.attack = this.attackTarget = undefined;
        this.replayingAttack = false;
      }
    }
    this.cursor = messages?.length ?? this.cursor;
    this.turn = turn;
  }

  private taxApplies(tax: number, origin: number | undefined, normal = false) {
    if (tax === C.maxx) return !normal;
    if (tax === C.purulia) return origin === undefined || origin === L.HAND;
    if (tax === MEOWLS) return !normal && (origin === undefined || origin === L.GY || origin === L.BANISHED);
    return !normal && (origin === undefined || origin === L.DECK || origin === L.EXTRA);
  }

  summonTax(origins: readonly number[]) {
    if (this.drawLocked) return 0;
    return [...this.drawTaxes].reduce((total, [tax, copies]) =>
      total + (origins.some(origin => this.taxApplies(tax, origin)) ? copies : 0), 0);
  }

  private resolved(link: Chain) {
    link.resolved = true;
    if (link.owner === 0 && link.card === C.branded && !link.activationNegated) this.fusionOnly = true;
    if (link.owner === 0 && link.card === C.dracaena && !link.activationNegated) {
      this.plantDragonCommitted = true;
      this.plantDragonOnly = true;
    }
    if (link.disabled) return;
    if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
    if (link.card === C.droll) this.drawLocked = true;
    if (link.owner === 1 && DRAW_TAX.has(link.card))
      this.drawTaxes.set(link.card, (this.drawTaxes.get(link.card) ?? 0) + 1);
    if (link.owner !== 0) return;
    if (link.card === C.sp && link.effect === 0) this.noDirectAttack = true;
    if (oneOf(link.card, C.practice, C.fata, C.lubellion)) this.fusionOnly = true;
    if (link.card === C.rage && link.effect === 0 || link.card === C.witch && link.effect === 1) this.synchroOnly = true;
    if (link.card === C.primitive && link.effect === 0) {
      this.plantDragonCommitted = true;
      this.plantDragonOnly = true;
    }
    if (link.fromHand && link.card === C.spark) this.handLock |= 0x0f;
    if (link.fromHand && link.card === C.impulse) this.handLock |= 0x19;
  }
}

function fusionRecipe(code: number, mats: Card[], dark: (c: Card) => boolean, field: (c: Card) => boolean) {
  const [a, b] = mats;
  const matching = (left: (c: Card) => boolean, right: (c: Card) => boolean) =>
    left(a) && right(b) || left(b) && right(a);
  const fusion = (c: Card) => hasType(c, FUSION);
  const preda = (c: Card) => PREDA.has(c.code);
  if (code === C.triphy) return mats.length === 3 && mats.every(c => field(c) && dark(c));
  if (code === C.guardian) {
    return mats.length === 3 && new Set(mats.map(c => isPoly(c) ? C.polymerization : c.alias || c.code)).size === 3 &&
      mats.every(c => c.controller === 0 && (field(c) || c.location === L.HAND)) &&
      mats.some(field) && mats.some(c => c.location === L.HAND);
  }
  if (mats.length !== 2) return false;
  switch (code) {
    case C.predapower: return matching(c => fusion(c) && dark(c), fusion);
    case C.dragostapelia: return matching(fusion, dark);
    case C.ambulomelides: return mats.every(preda);
    case C.chimerafflesia: return matching(preda, dark);
    case C.daredevil: return matching(preda, c => level(c) === 1);
    case C.heavenly: return mats.every(c => field(c) && dark(c));
    case C.venom: return mats.every(c => field(c) && dark(c) && !hasType(c, TOKEN));
    case C.garura: return !!a.attribute && a.attribute === b.attribute && !!a.race && a.race === b.race &&
      (a.alias || a.code) !== (b.alias || b.code);
    case C.mudragon: return !!a.attribute && a.attribute === b.attribute && !!a.race && !!b.race && a.race !== b.race;
    case C.fata: return !!a.attribute && a.attribute === b.attribute && !!a.race && a.race === b.race &&
      level(a) > 0 && level(b) > 0 && level(a) !== level(b);
    case C.theseus: return mats.every(c => hasType(c, TUNER));
    case C.albion: return matching(c => c.code === C.albaz, c => c.attribute === LIGHT);
    case C.lubellion: return matching(c => c.code === C.albaz, dark);
    case C.mirrorjade: return matching(c => c.code === C.albaz, c => hasType(c, FUSION | SYNCHRO | XYZ | LINK));
    default: return false;
  }
}

function groups<T>(items: readonly T[], amount: number, visit: (group: T[]) => void, prefix: T[] = [], start = 0) {
  if (!amount) {
    visit(prefix);
    return;
  }
  for (let i = start; i <= items.length - amount; i++)
    groups(items, amount - 1, visit, [...prefix, items[i]], i + 1);
}

class Policy {
  readonly cards: Card[];
  readonly own: Card[];
  readonly hand: Card[];
  readonly board: Card[];
  readonly backrow: Card[];
  readonly grave: Card[];
  readonly foes: Card[];
  readonly monsters: Card[];
  readonly chains: Chain[];
  readonly foeLink?: Chain;
  readonly ownTurn: boolean;
  readonly canBattle: boolean;
  readonly main: boolean;
  readonly context: {
    cards: Card[]; chains: Chain[]; turnPlayer: number; phase: number; lp: readonly number[];
    plannedSpecialSummons: boolean;
  };

  constructor(readonly state: State, readonly p: Prompt, readonly obs: Observation, readonly deck: PredaplantDeck) {
    this.cards = state.cards.map(facts);
    this.own = this.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === L.HAND);
    this.board = this.own.filter(c => c.location === L.MZ);
    this.backrow = this.own.filter(c => c.location === L.SZ || c.location === PZONE);
    this.grave = this.own.filter(c => c.location === L.GY);
    this.foes = this.cards.filter(c => c.controller === 1 && onField(c));
    this.monsters = this.foes.filter(c => c.location === L.MZ);
    this.chains = [...obs.chains.values()].filter(c => !c.resolved);
    const last = this.chains.at(-1);
    this.foeLink = last?.owner === 1 && !last.disabled ? last : undefined;
    this.ownTurn = state.turnPlayer === 0;
    this.canBattle = this.ownTurn && state.turn > 1 && state.phase < MAIN2;
    this.main = state.phase === MAIN1 || state.phase === MAIN2;
    this.context = { cards: this.cards, chains: this.chains, turnPlayer: state.turnPlayer, phase: state.phase,
      lp: state.lp, plannedSpecialSummons: this.ownTurn && this.main };
  }

  private fail(message: string): never {
    throw new Error(`PredaplantPilot: ${message} (opcode=${this.p.opcode}, turn=${this.state.turn}, phase=${this.state.phase})`);
  }

  private emit(answer: NativeAnswer, reason: string, code?: number): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  private detail(c: Card) { return facts(publicSelectionDetails(c, this.cards)); }
  private has(cards: readonly Card[], code: number) { return cards.some(c => c.code === code); }
  private held(code: number) { return this.has(this.hand, code); }
  private ready(code: number) { return this.held(code) || this.has(this.backrow, code); }
  private live(code: number) { return this.board.some(c => c.code === code && face(c) && !disabled(c)); }
  private used(code: number, index = 0) { return this.obs.used.has(`${code}:${index}`); }

  private copies(code: number, section: 'main' | 'extra') {
    const location = section === 'main' ? L.DECK : L.EXTRA;
    const found = this.own.filter(c => c.location === location && c.code === code &&
      (section === 'main' || c.position === undefined || !face(c))).length;
    if (found) return found;
    const outside = this.own.filter(c => c.code === code &&
      (c.location !== location || section === 'extra' && face(c))).length;
    return Math.max(0, this.deck[section].filter(id => id === code).length - outside);
  }

  private deckLeft(code: number) { return this.copies(code, 'main') > 0; }
  private extra() {
    return [...new Set(this.deck.extra)].flatMap(code =>
      Array.from({ length: this.copies(code, 'extra') }, (_, i) => cardOf(code, L.EXTRA, i)));
  }
  private counter(c: Card) {
    return face(c) && c.location === L.MZ ? c.counters?.[PREDATOR] ?? this.obs.counters.get(slot(c)) ?? 0 : 0;
  }
  private removable(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return c.location === L.GY ? publicGraveRemovalValue(c, this.context) :
      publicFieldRemovalValue(c, undefined, { ...this.context, mode, targeted });
  }
  private negate(c: Card) {
    return publicChainNegationTargetValue(c, this.context);
  }
  private responseTo(code: number) {
    const solving = this.obs.solving;
    const ownLink = solving?.owner === 0 && solving.card === code ? solving :
      this.chains.findLast(link => link.owner === 0 && link.card === code);
    if (!ownLink) return this.foeLink;
    // Target selection happens after MSG_CHAINING, with our response on top.
    const previous = this.obs.chains.get(ownLink.nativeIndex - 1);
    return previous?.owner === 1 && !previous.disabled && !previous.resolved ? previous : undefined;
  }
  private isFieldSource(c: Card, link: Chain | undefined) {
    return link?.location === L.MZ && c.location === L.MZ && c.controller === link.owner &&
      c.code === link.card && c.sequence === link.sequence;
  }
  private threatens(c: Card) {
    return !!this.foeLink?.targets?.some(t => slot(t) === slot(c));
  }
  private chainMatters(min = 45) {
    const link = this.foeLink;
    if (!link || publicFieldEffectAlreadyNegated(link, this.cards)) return false;
    const origin = this.monsters.find(c => c.code === link.card && c.sequence === link.sequence);
    if (link.location === L.MZ && origin && this.counter(origin) && this.live(C.dragostapelia)) return false;
    return assessPublicEffect(link, this.context).priority >= min;
  }
  private legalSpecial(c: Card, nextTurn = false) {
    if (nextTurn) return true; // Current-turn summoning locks expire before set cards are used.
    if (this.obs.plantDragonOnly && !((c.race ?? 0) & (PLANT | DRAGON))) return false;
    if (c.location !== L.EXTRA) return true;
    return (!this.obs.fusionOnly || hasType(c, FUSION)) && (!this.obs.synchroOnly || hasType(c, SYNCHRO));
  }
  private isScale(c: Card) {
    return c.controller === 0 && (c.location === PZONE || c.location === L.SZ &&
      face(c) && hasType(c, PENDULUM) && [0, 4, 6, 7].includes(c.sequence));
  }
  private activeScale(code: number) { return this.backrow.some(c => c.code === code && this.isScale(c) && !disabled(c)); }
  private counterReady() {
    return this.live(C.dragostapelia) || this.ready(C.planning) && this.planningCost() ||
      this.has(this.grave, C.longinephila) && !this.used(C.longinephila, 1) ||
      [...this.board, ...this.monsters].some(c => this.counter(c) > 0);
  }
  private starterAvailable() {
    return this.hand.some(c => [C.scorpio, C.longinephila, C.lonefire, C.rox].some(id => id === c.code));
  }
  private fodderForScorpio(card?: Card) {
    return this.hand.filter(c => hasType(c, MONSTER) && (!card || !same(c, card)));
  }
  private scorpioLive(card?: Card) {
    return !this.used(C.scorpio) && this.fodderForScorpio(card).length > 0 &&
      [...PREDA].some(code => code !== C.scorpio && this.deckLeft(code));
  }
  private fusionSearchAvailable() {
    return !this.obs.drawLocked && [...FUSION_SEARCH].some(code => this.deckLeft(code));
  }
  private polyAccess() {
    return this.ready(C.polymerization) || this.ready(C.substitute) || this.activeScale(C.bufolicula);
  }

  private resource(c: Card): number {
    const duplicate = this.hand.filter(x => x.code === c.code).length > 1;
    if (BOSSES.has(c.code) && c.location === L.MZ && !disabled(c))
      return this.threatens(c) ? 37 : 95 + atk(c) / 125;
    if (c.location === L.MZ) {
      if (c.code === C.ambulomelides) return this.used(c.code, 1) || disabled(c) ? 12 : 67;
      if (disabled(c)) return 8;
      if (c.code === C.sundew && !this.used(c.code)) return 48;
      if (c.code === C.garura || c.code === C.fata) return 4;
      return 14 + atk(c) / 200;
    }
    if (c.location === L.GY) {
      if (c.code === C.longinephila && !this.used(c.code, 1) || c.code === C.byblisp && !this.used(c.code, 1) ||
          c.code === C.bal || c.code === C.hydra || c.code === C.albion || isPoly(c)) return 37;
      return 9;
    }
    if (duplicate) return 12;
    if (c.code === C.cobra && this.obs.cobraUsed || c.code === C.triantis && !this.ready(C.bufolicula)) return 6;
    if (c.code === C.byblisp || c.code === C.edgeImp) return 13;
    if (c.code === C.superPoly || c.code === C.planning || c.code === C.brandedRed) return 68;
    if (GENERIC_HANDTRAPS.has(c.code)) return 32;
    if ([C.scorpio, C.longinephila, C.lonefire, C.rox, C.garden, C.branded, C.practice].some(id => id === c.code))
      return 66;
    if (FUSION_SPELLS.has(c.code)) return 49;
    return 25;
  }

  private materialValue(c: Card, source: number) {
    if (c.controller === 1) return 85 + Math.max(0, this.removable(c, 'send', false)) * 0.65 +
      atk(c) / 90 + (this.counter(c) ? 7 : 0);
    if (c.location === L.DECK) return this.dump(c) / 3;
    if (c.location === L.EXTRA) return -12 - atk(c) / 100;
    let float = 0;
    if (!oneOf(source, C.albion, C.lubellion, C.brandedRed)) {
      if (c.code === C.byblisp && !this.used(c.code)) float += 43;
      if (c.code === C.romarin && !this.used(c.code, 1)) float += 37;
      if (c.code === C.edgeImp && this.deckLeft(C.patchwork) && !this.used(c.code, 1)) float += 44;
      if (c.code === C.garura || c.code === C.fata || c.code === C.chimerafflesia) float += 25;
      if (c.code === C.albion && this.deckLeft(C.brandedRed)) float += 51;
      if (c.code === C.triantis && this.monsters.some(face)) float += 25;
      if (c.code === C.bufolicula && this.own.some(x => x.location === L.EXTRA && x.code === C.triantis)) float += 20;
    }
    if (source === C.lubellion && c.code === C.albaz && c.location === L.GY && this.deckLeft(C.brandedRed))
      return float - this.resource(c) - 24;
    return float - this.resource(c);
  }

  private fusionPool(source: number, actor?: Card) {
    const ownField = this.board;
    const enemyField = this.monsters.filter(c => publicOpponentFusionMaterial(c));
    const scales = this.activeScale(C.triantis) ? this.backrow.filter(c => this.isScale(c)) : [];
    const standard = [...ownField, ...this.hand, ...scales];
    const inGrave = this.grave.filter(c => hasType(c, MONSTER));
    switch (source) {
      case C.superPoly: case C.heavenly: return [...ownField, ...enemyField];
      case C.predaprime: return [...ownField, ...enemyField, ...scales];
      case C.albaz: return [...ownField.filter(c => actor ? same(c, actor) : c.code === C.albaz), ...enemyField];
      case C.sundew: return [...standard, ...enemyField.filter(c => this.counter(c))];
      case C.substitute: case C.surprise: return [...ownField, ...scales];
      case C.branded: return [...standard, ...[...new Set(this.deck.main)].filter(c => this.deckLeft(c))
        .flatMap(code => Array.from({ length: Math.min(2, this.copies(code, 'main')) }, (_, i) => cardOf(code, L.DECK, i)))];
      case C.lubellion: return [...ownField, ...inGrave, ...this.own.filter(c => c.location === L.BANISHED && face(c))];
      case C.albion: return [...standard, ...inGrave];
      case C.planet: return standard.filter(c => PREDA.has(c.code));
      case C.heavy: return [...standard, ...(enemyField.length ? this.extra() : [])];
      default: return standard;
    }
  }

  private brandedRedPool() {
    const albaz = this.grave.find(c => c.code === C.albaz);
    if (!albaz) return;
    return [...this.fusionPool(C.brandedRed), { ...albaz, location: L.HAND, sequence: 255 }];
  }

  private primeDestructionTargets(link = this.responseTo(C.predaprime)) {
    const targets = link?.targets;
    if (!link || !targets?.length || publicFieldEffectAlreadyNegated(link, this.cards)) return [];
    const destroys = link.card === DONNA && link.location === L.MZ && link.effect === 0 ||
      publicEffectThreatensFieldTarget(link) && sharedCounterRegistry.effects.some(e =>
        e.card === link.card && e.effect === link.effect && (!e.locations || e.locations.includes(link.location)) &&
        e.tags.includes('destroy'));
    return destroys ? this.board.filter(c =>
      face(c) && c.attribute === DARK && targets.some(t => slot(t) === slot(c))) : [];
  }

  private fusionDestination(code: number, src: number, opponents = this.monsters, summonedLevel = PRINTED[code]?.[1] ?? 0) {
    const foe = this.foes.length > 0;
    const first = !foe && this.ownTurn;
    const scores: Partial<Record<number, number>> = {
      [C.ambulomelides]: this.used(code) ? 100 : 207,
      [C.predapower]: this.counterReady() ? 273 : 211,
      [C.dragostapelia]: this.live(code) ? 163 : 252,
      [C.triphy]: this.live(code) ? 190 : 257,
      [C.heavenly]: foe ? 250 : 160,
      [C.venom]: foe ? 228 : 143,
      [C.chimerafflesia]: 139 + Math.min(92, Math.max(0, ...opponents.map(c => this.chimeraBanishValue(c, summonedLevel)))),
      [C.mirrorjade]: this.live(code) ? -1000 : 287,
      [C.guardian]: foe ? 260 : 105,
      [C.albion]: this.used(code) ? 125 : 230,
      [C.lubellion]: this.used(code) ? 102 : 206,
      [C.daredevil]: this.foes.some(c => c.location === L.SZ) ? 194 : 126,
      [C.garura]: 135, [C.fata]: 145, [C.mudragon]: 125, [C.theseus]: 99,
    };
    const brandedBoost = src === C.branded && code === C.lubellion && this.deck.extra.includes(C.mirrorjade) &&
      this.hand.some(c => ![src, C.albaz].some(id => id === c.code)) ? 80 : 0;
    const protectBoss = code === C.predapower && first && this.live(C.dragostapelia) &&
      !this.ready(C.planning) && !this.has(this.grave, C.longinephila) ? 18 : 0;
    return (scores[code] ?? -1000) + brandedBoost - protectBoss;
  }

  private fusionRoutes(source: number, actor?: Card, offered?: readonly Card[], pool?: readonly Card[],
                       fixed: readonly Card[] = [], mode: 'forecast' | 'committed' | 'nextTurn' = 'forecast') {
    const committed = mode === 'committed', nextTurn = mode === 'nextTurn';
    const targets = offered ?? this.extra();
    const materials = (pool ?? this.fusionPool(source, actor)).filter(c => hasType(c, MONSTER) &&
      (c.controller === 0 || publicOpponentFusionMaterial({ ...c, position: c.position ?? 1 })));
    const routes: Route[] = [];
    const field = (c: Card) => c.location === L.MZ || this.isScale(c);
    if (!committed && source === C.predaprime && !materials.some(c => c.location === L.MZ &&
        face(c) && PREDA.has(c.code))) return routes;
    const primeTargets = source === C.predaprime && !nextTurn ? this.primeDestructionTargets() : [];
    const dark = (c: Card) => c.attribute === DARK ||
      (source === C.sundew || this.live(C.sundew)) && this.counter(c) > 0;
    const mustUseActor = oneOf(source, C.albaz, C.heavenly, C.sundew);
    const levelEight = source === C.albion || source === C.lubellion;
    const darkOnly = oneOf(source, C.bufolicula, C.sundew, C.predaprime, C.heavenly);
    for (const target of targets) {
      if (target.controller !== 0 || target.location !== L.EXTRA || !hasType(target, FUSION) ||
          target.code === C.darkLaw || !this.legalSpecial(target, nextTurn) ||
          darkOnly && !dark(target) || levelEight && (level(target) > 8 || target.code === source) ||
          source === C.brandedRed && level(target) < 8 ||
          source === C.branded && !ALBAZ_FUSIONS.has(target.code)) continue;
      if (source === C.instant) {
        if (level(target) <= 5 && this.state.lp[0] > 1000)
          routes.push({ target: target.code, materials: [], score: this.fusionDestination(target.code, source) });
        continue;
      }
      const amount = target.code === C.triphy || target.code === C.guardian ? 3 : 2;
      if (source === C.heavy && amount < 3) continue;
      groups(materials, amount, all => {
        const enemies = all.filter(c => c.controller === 1);
        if (fixed.some(c => !all.some(m => same(c, m)))) return;
        if (mustUseActor && !all.some(c => actor ? same(c, actor) : c.controller === 0 && c.code === source)) return;
        if (source === C.albaz && all.some(c => c.controller === 0 && c.code !== C.albaz) ||
            source === C.predaprime && all.filter(c => c.controller === 0 && field(c)).length < 2 ||
            source === C.planet && !all.every(c => PREDA.has(c.code)) ||
            !fusionRecipe(target.code, all, dark, field)) return;
        const ex = all.filter(c => c.location === L.EXTRA);
        if (source === C.heavy && (ex.length > this.monsters.length ||
            ex.reduce((n, c) => n + atk(c), 0) >= this.state.lp[0] ||
            ex.some(c => c.code === target.code) && this.copies(target.code, 'extra') <= ex.filter(c => c.code === target.code).length)) return;
        const survivors = this.monsters.filter(c => !enemies.some(m => same(c, m)));
        const ownSurvivors = this.board.filter(c => !all.some(m => same(c, m)));
        const currentDamage = this.board.filter(c => face(c) && (c.position ?? 1) & 1).reduce((n, c) => n + atk(c), 0);
        const projectedDamage = ownSurvivors.filter(c => face(c) && (c.position ?? 1) & 1).reduce((n, c) => n + atk(c), 0) +
          atk(target) * (target.code === C.garura ? 2 : 1);
        const lethal = !nextTurn && this.canBattle && this.state.phase < MAIN2 && source !== C.brandedRed &&
          !survivors.length && projectedDamage >= this.state.lp[1] &&
          (enemies.length > 0 || this.monsters.length > 0 || currentDamage < this.state.lp[1]);
        const counterPayoff = ownSurvivors.some(c => c.code === C.dragostapelia && !disabled(c)) ||
          [...ownSurvivors, ...survivors].some(c => this.counter(c)) || this.ready(C.planning) ||
          this.has(this.grave, C.longinephila) && !this.used(C.longinephila, 1);
        const counterSetup = counterPayoff || this.own.some(c => c.code === C.spinodionaea && c.location === L.HAND) ||
          all.some(c => c.code === C.longinephila && source !== C.brandedRed && !this.used(c.code, 1));
        const hitThreat = enemies.some(c => this.priorityMaterial(c));
        const guardianPops = target.code === C.guardian && !oneOf(source, C.bal, C.sundew, C.heavenly, C.albion, C.lubellion) ?
          Math.min(all.filter(c => c.location === L.MZ).length,
            this.foes.filter(c => this.destroyValue(c, C.guardian, false) > 0).length) : 0;
        const upgradesBridge = oneOf(target.code, C.predapower, C.dragostapelia, C.triphy, C.mirrorjade);
        const expendsTerminal = all.some(c => this.terminal(c) && !disabled(c) && !this.threatens(c) &&
          !(upgradesBridge && oneOf(c.code, C.albion, C.lubellion, C.chimerafflesia)));
        const improvesBoard = enemies.length > 1 || hitThreat || guardianPops >= 2 ||
          source === C.heavenly && enemies.some(c => hasType(c, FUSION)) && target.code === C.predapower ||
          target.code === C.predapower && counterSetup && all.every(c => !this.terminal(c) ||
            oneOf(c.code, C.heavenly, C.albion, C.lubellion, C.chimerafflesia));
        const dodgesDestruction = primeTargets.some(c => all.some(m => same(c, m)));
        if (!committed && !lethal) {
          if (oneOf(source, C.superPoly, C.heavenly) && !enemies.length ||
              source === C.predaprime && !enemies.length && !dodgesDestruction) return;
          if (expendsTerminal && !improvesBoard) return;
        }
        if (!committed && source === C.superPoly && !enemies.length) return;
        if (!committed && target.code === C.guardian && oneOf(source, C.bal, C.sundew, C.heavenly)) return;
        const guardianValue = guardianPops * (source === C.brandedRed && !this.ownTurn ? 55 : 35) +
          (guardianPops ? all.filter(c => c.location === L.HAND).length * 16 : 0);
        const predapowerValue = target.code === C.predapower ?
          (counterSetup ? 52 : 0) + Number(source === C.heavenly && enemies.some(c => hasType(c, FUSION))) * 65 : 0;
        const replaceCoveredNegate = target.code === C.dragostapelia &&
          ownSurvivors.some(c => c.code === C.dragostapelia && !disabled(c)) ? 35 : 0;
        const value = this.fusionDestination(target.code, source, survivors, level(target)) +
          (lethal ? 250 : 0) + guardianValue + predapowerValue - replaceCoveredNegate + (dodgesDestruction ? 75 : 0) +
          all.reduce((n, c) => n + this.materialValue(c, source), 0);
        routes.push({ target: target.code, materials: all, score: value, lethal });
      });
    }
    return routes.sort((a, b) => b.score - a.score);
  }

  private specialEnemy(c: Card) {
    return face(c) && (this.obs.specialSummoned.get(slot(c)) === c.code || hasType(c, FUSION | SYNCHRO | LINK | XYZ));
  }

  private terminal(c: Card) {
    return c.controller === 0 && c.location === L.MZ &&
      (BOSSES.has(c.code) || oneOf(c.code, C.chimerafflesia, C.albion, C.lubellion));
  }

  private unaffected(c: Card, source: number) {
    if (!face(c) || disabled(c) || c.location !== L.MZ) return false;
    const effectType = PRINTED[source]?.[0] ?? 0;
    if (c.code === 22423493) return !!(effectType & (0x6 | LINK));
    // A Qliphort's level-based immunity applies only to its Normal Summoned instance.
    if (QLI_LEVEL_IMMUNITY.has(c.code) && !this.specialEnemy(c)) {
      if (oneOf(c.code, 27279764, 40061558) && effectType & 0x6) return true;
      return !!(effectType & MONSTER) && (PRINTED[source]?.[1] ?? 0) < level(c);
    }
    return false;
  }

  private destroyValue(c: Card, source: number, targeted = true) {
    if (c.controller !== 1 || !onField(c) || this.unaffected(c, source)) return -1;
    return this.removable(c, 'destroy', targeted);
  }

  private priorityMaterial(c: Card) {
    return c.controller === 1 && (this.removable(c, 'send', false) >= 82 || atk(c) >= 2400 ||
      this.foeLink?.location === L.MZ && this.foeLink.card === c.code &&
        this.foeLink.sequence === c.sequence && this.chainMatters());
  }

  private pendingBoardWipe() {
    return this.chains.some(link => !link.disabled && (link.owner === 0
      ? link.card === C.blackRose && link.effect === 0
      : link.card === TORRENTIAL || publicEffectClearsBoard(link)));
  }

  private primitiveValue(c: Card) {
    if (c.controller !== 0 || c.location !== L.MZ || !face(c)) return -1;
    const garden = this.liveGarden();
    if (this.live(C.rage) && (garden || c.race === PLANT)) return -1;
    if (c.code === C.garura && disabled(c) && !this.obs.drawLocked && !this.used(C.garura) && this.monsters.length)
      return 92;
    if (c.code !== C.venom || (c.summonType === undefined ? !this.obs.fusedVenom.has(slot(c)) :
        (c.summonType & 0xff000000) !== 0x43000000) || this.used(C.venom, 2)) return -1;
    const payoff = this.monsters.filter(x => this.specialEnemy(x)).reduce((sum, x) =>
      sum + Math.max(0, this.destroyValue(x, C.venom, false)), 0);
    const loss = (disabled(c) ? 30 : 105) + atk(c) / 100;
    return payoff > loss ? 95 + payoff - loss : -1;
  }

  private liveGarden() {
    return this.backrow.some(c => c.code === C.garden && face(c) && !disabled(c));
  }

  private gardenDamage(materials: readonly Card[] = []) {
    if (this.used(C.garden, 2) || !this.backrow.some(c => c.code === C.garden && face(c))) return 0;
    const plants = this.own.filter(c => c.race === PLANT && (c.location === L.GY ||
      c.location === L.BANISHED && face(c))).length;
    const sent = materials.filter(c => c.race === PLANT && !hasType(c, TOKEN | PENDULUM)).length;
    const protectedPlants = this.board.some(c => !materials.some(x => same(c, x)) &&
      c.code === C.rage && face(c) && !disabled(c));
    const wipedPlants = protectedPlants ? 0 : this.board.filter(c => !materials.some(x => same(c, x)) &&
      c.race === PLANT && !hasType(c, TOKEN | PENDULUM)).length;
    const totalPlants = plants + sent + wipedPlants;
    return totalPlants > 0 ? 2400 + totalPlants * 100 : 0;
  }

  private wipeValue(excluded: readonly Card[] = []) {
    if (this.gardenDamage(excluded) >= this.state.lp[1]) return 400;
    const available = (c: Card) => !excluded.some(x => same(c, x));
    const remaining = this.board.filter(c => available(c) && c.code !== C.blackRose);
    const backrow = this.backrow.filter(available);
    const garden = this.liveGarden();
    const protectedPlants = remaining.some(c => c.code === C.rage && face(c) && !disabled(c));
    const exposed = remaining.filter(c => !protectedPlants || !garden && c.race !== PLANT);
    if (exposed.some(c => this.terminal(c))) return -1000;
    const hits = this.foes.map(c => ({ c, value: this.destroyValue(c, C.blackRose, false) })).filter(x => x.value > 0);
    if (!hits.length) return -1000;
    const hostile = hits.reduce((n, { c, value }) => n + value + (c.location === L.MZ ? atk(c) / 95 : 14), 0);
    if (hits.length < 2 && (exposed.length > 0 || backrow.length > 0 || hostile < 95)) return -1000;
    const loss = [...exposed, ...backrow].reduce((n, c) => n + (c.code === C.garden ? 4 : this.resource(c) + 24), 0);
    return hostile - loss - 65;
  }

  private synchroGroups(target: Card, pool = this.board) {
    const offered = pool.filter(c => c.controller === 0 && face(c) && level(c) > 0);
    const result: Card[][] = [];
    for (let count = 2; count <= offered.length; count++)
      groups(offered, count, group => {
        const tuners = group.filter(c => hasType(c, TUNER));
        if (tuners.length === 1 && (target.code !== C.bramble || tuners[0].race === PLANT) &&
            group.reduce((n, c) => n + level(c), 0) === level(target)) result.push(group);
      });
    return result;
  }

  private synchroScore(code: number, group: readonly Card[]) {
    if (code === C.blackRose && this.gardenDamage(group) >= this.state.lp[1]) return 650;
    const score: Partial<Record<number, number>> = {
      [C.bal]: this.grave.some(c => PREDA.has(c.code) && c.code !== C.bal) ? 170 : 138,
      [C.bramble]: 193,
      [C.blackRose]: this.wipeValue(group) > 0 ? 225 + this.wipeValue(group) / 5 : 77,
      [C.maiden]: this.grave.some(c => ROSE.has(c.code)) ? 145 : 107,
      [C.rage]: 149,
    };
    return (score[code] ?? 0) + group.reduce((n, c) => n - this.resource(c) +
      (c.code === C.red || c.code === C.white ? 34 : 0), 0);
  }

  private duperBridge(subject: Card, candidates = this.extra()) {
    if (!face(subject) || !hasType(subject, EFFECT) || !level(subject)) return [];
    return candidates.filter(c => c.code !== C.darkLaw && c.race === subject.race && c.attribute === subject.attribute &&
      level(c) > 0 && level(c) !== level(subject) && this.legalSpecial(c)).map(c => {
      const fieldCopy = { ...c, location: L.MZ, position: 1, sequence: 99, disabled: true };
      const targets = this.extra().filter(target => target.code !== c.code || this.copies(c.code, 'extra') > 1);
      const route = this.fusionRoutes(C.duper, undefined, targets, [subject, fieldCopy])[0];
      const dump = c.code === C.garura ? 45 : c.code === C.albion && this.deckLeft(C.brandedRed) ? 65 : 0;
      return { card: c, score: route && subject.controller === 1 ? route.score : dump };
    }).sort((a, b) => b.score - a.score);
  }

  private setValue(code: number) {
    if (!SETTABLE.has(code)) return -1;
    if (this.has(this.backrow, code) && code !== C.superPoly) return -1;
    if (code === C.called && this.starterAvailable() && this.board.length === 0) return 12;
    if (code === C.imperm && this.board.length === 0 && this.backrow.length === 0) return -1;
    if (code === C.superPoly && this.hand.length < 2) return -1;
    if (code === C.shoot && this.grave.every(c => !ROSE.has(c.code))) return 8;
    if (code === C.planning && ![...PREDA].some(c => this.deckLeft(c))) return -1;
    return code === C.planning ? 43 : code === C.superPoly || code === C.brandedRed ? 40 : 28;
  }

  private normalValue(c: Card) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined || !hasType(c, MONSTER)) return guard ?? -100;
    switch (c.code) {
      case C.lonefire: return this.deckLeft(C.scorpio) && this.scorpioLive() ? 160 : this.deckLeft(C.longinephila) ? 141 : 42;
      case C.scorpio: return this.scorpioLive(c) ? 165 : this.polyAccess() ? 72 : 18;
      case C.rox: return !this.used(c.code) && (this.deckLeft(C.garden) || this.deckLeft(C.shoot)) ? 154 : 53;
      case C.longinephila: return this.used(c.code) ? 42 : 149;
      case C.albaz: return this.fusionRoutes(c.code, { ...c, location: L.MZ }, undefined,
        [{ ...c, location: L.MZ }, ...this.monsters.filter(publicOpponentFusionMaterial)]).length &&
        this.hand.some(x => !same(c, x)) ? 185 : 33;
      case C.white: return this.grave.some(x => ROSE.has(x.code) && x.code !== c.code) ||
        this.hand.some(x => ROSE.has(x.code) && x.code !== c.code) ? 143 : 59;
      case C.knight: return this.grave.some(x => x.code === C.blackRose || x.race === PLANT && level(x) <= 4) ? 140 : 60;
      case C.sundew: return 96 + Number(this.monsters.some(x => this.counter(x))) * 75;
      case C.spinodionaea: return this.monsters.some(face) ? 112 : 62;
      case C.red: return this.hand.some(x => x.code === C.white || x.code === C.witch) ? 125 : 56;
      case C.lilizard: return 61;
      case C.dracaena: return this.board.some(x => level(x) === 3 && !hasType(x, TUNER)) ? 92 : 20;
      case C.cobra: return 24;
      case C.edgeImp: return this.polyAccess() || this.held(C.heavy) ? 70 : 25;
      default: return PREDA.has(c.code) && (this.polyAccess() || this.held(C.sundew)) ? 55 : 16;
    }
  }

  private pendulumCommand(c: Card) { return !c.code || this.isScale(c); }

  private summonValue(c: Card): number {
    if (this.pendulumCommand(c)) {
      return this.activeScale(C.bufolicula) && this.activeScale(C.triantis) && this.own.some(x =>
        (x.location === L.HAND && this.board.filter(m => m.sequence < 5).length < 5 ||
          x.location === L.EXTRA && face(x) && hasType(x, PENDULUM)) &&
        level(x) >= 1 && level(x) <= 7 && this.legalSpecial(x) && this.canSummonUnderTax([x.location])) ? 130 : -1;
    }
    if (!this.legalSpecial(c)) return -1;
    if (c.code === C.hydra || c.code === C.daredevil) {
      const enemy = this.monsters.filter(x => this.counter(x));
      return enemy.length ? 185 + Math.max(...enemy.map(x => this.removable(x, 'send', false))) / 2 : -1;
    }
    if (hasType(c, SYNCHRO) && c.location === L.EXTRA) {
      const scores = this.synchroGroups(c).map(g => this.synchroScore(c.code, g));
      return scores.length ? Math.max(...scores) : -1;
    }
    if (c.code === C.ip || c.code === C.sp) {
      const pairs: Card[][] = [];
      groups(this.board.filter(x => face(x) && hasType(x, EFFECT)), 2, group => pairs.push(group));
      return Math.max(-1, ...pairs.map(group => {
        if (c.code === C.ip && (group.some(x => hasType(x, LINK)) || !this.deck.extra.includes(C.sp))) return -1;
        if (c.code === C.sp && !this.foes.length) return -1;
        if (c.code === C.sp && this.canBattle && !this.monsters.length) return -1;
        return (c.code === C.sp ? 135 : 100) - group.reduce((n, x) => n + this.resource(x), 0);
      }));
    }
    return -1;
  }

  private mirrorjadeCost(reserve = 0) {
    return [...ALBAZ_FUSIONS].some(code => this.copies(code, 'extra') > Number(code === reserve));
  }

  private planningCost() {
    return this.deck.main.some(code => PREDA.has(code) && this.deckLeft(code));
  }

  private fusionInterruption(code: number) {
    return oneOf(code, C.dragostapelia, C.triphy) ||
      code === C.mirrorjade && this.mirrorjadeCost(code) ||
      code === C.predapower && this.counterReady();
  }

  private preparedInteraction() {
    const roomToSet = new Set(this.backrow.filter(c => c.sequence < 5).map(c => c.sequence)).size < 5;
    const available = [...this.backrow.filter(c => !face(c)),
      ...this.hand.filter(c => roomToSet && this.setValue(c.code) > 0)];
    return available.some(c => {
      switch (c.code) {
        case C.imperm: case C.impulse: case C.spark: return true;
        case C.called:
          return this.cards.some(x => x.controller === 1 && x.location === L.GY && hasType(x, MONSTER));
        case C.planning:
          return this.planningCost() && (this.live(C.dragostapelia) || this.live(C.predapower));
        case C.superPoly:
          return this.hand.some(x => !same(x, c)) &&
            this.fusionRoutes(c.code, c, undefined, undefined, [], 'nextTurn').length > 0;
        case C.brandedRed: {
          const pool = this.brandedRedPool();
          return !!pool && this.fusionRoutes(c.code, c, undefined, pool, [], 'nextTurn')
            .some(r => r.target === C.guardian || this.fusionInterruption(r.target));
        }
        case C.predaprime:
          return this.fusionRoutes(c.code, c, undefined, undefined, [], 'nextTurn').length > 0;
        default: return false;
      }
    });
  }

  private canSummonUnderTax(origins: readonly number[], destination = 0, decisive = false, source = 0, steps = 1) {
    if (this.pendingBoardWipe()) return false;
    if (!this.ownTurn || !this.obs.drawTaxes.size) return true;
    const charge = this.obs.summonTax(origins) * steps;
    if (!charge) return true;
    const total = this.obs.taxDraws + charge;
    // A third draw is reserved for a resulting interruption or a real board break.
    if (total > 3) return false;
    if (decisive) return true;
    const formed = this.board.some(c => face(c) && !disabled(c) &&
      (c.code === C.dragostapelia ||
        c.code === C.mirrorjade && !this.used(c.code) && this.mirrorjadeCost() ||
        c.code === C.predapower && this.counterReady() ||
        c.code === C.triphy && this.obs.specialSummoned.get(slot(c)) === c.code));
    if (formed) return false;
    const interaction = steps === 1 && (oneOf(destination, C.bramble, C.sp) ||
      origins.includes(L.EXTRA) && this.fusionInterruption(destination) ||
      destination === C.predapower && this.counterReady());
    if (interaction) return true;
    if (total > 2 || this.obs.taxDraws > 0 && this.preparedInteraction()) return false;
    return source !== C.duper || this.obs.taxDraws === 0;
  }

  private effectSummonOrigins(c: Card, index: number): number[] | undefined {
    const gy = c.location === L.GY;
    switch (c.code) {
      case C.scorpio: case C.lonefire: return [L.DECK];
      case C.ambulomelides: case C.spinodionaea: return index === 1 ? [L.DECK] : undefined;
      case C.witch: return index === 1 || gy ? [L.DECK] : [L.HAND];
      case C.practice: case C.sarraceniant: return c.location === L.HAND || c.code === C.practice ? [L.HAND] : undefined;
      case C.lilizard: return index === 0 || c.location === L.HAND ? [L.HAND] : undefined;
      case C.dracaena: return gy ? [L.HAND, L.GY] : [L.HAND];
      case C.red: return [L.DECK, L.HAND];
      case C.white: return index === 2 ? undefined : index === 1 ? [L.HAND, L.GY] : [L.HAND];
      case C.byblisp: return index === 1 ? [L.GY] : undefined;
      case C.knight: return index === 1 ? undefined : [L.GY];
      case C.pruning: return [L.GY];
      case C.shoot: return [L.HAND, L.GY];
      case C.ponics: return index === 0 && !gy ? [L.HAND, L.GY] : undefined;
      case C.predapower: case C.triphy: return gy ? [L.GY] : undefined;
      case C.rage: case C.maiden: return gy ? [L.GY] : undefined;
      case C.bal: return gy || index === 1 ? undefined : [L.GY, L.EXTRA];
      case C.bramble: return gy || index === 2 ? [L.GY] : index === 1 ? [L.EXTRA] : undefined;
      case C.ip: case C.duper: case C.fata: return [L.EXTRA];
      case C.surprise: return gy || index === 1 ? [L.MZ] : [L.EXTRA];
      default: return undefined;
    }
  }

  private column(c: Pick<Card, 'location' | 'sequence'>) {
    return c.location === PZONE || c.location === L.SZ ?
      c.sequence === 6 ? 0 : c.sequence === 7 ? 4 : c.location === PZONE && c.sequence === 1 ? 4 : c.sequence : -1;
  }

  private activation(c: Card, desc: number) {
    if (this.obs.impermColumns.has(this.column(c))) return -1;
    if (c.location === L.HAND && hasType(c, SPELL) && !hasType(c, FIELD_SPELL) &&
        ![0, 1, 2, 3, 4].some(col => !this.obs.impermColumns.has(col) && !this.backrow.some(x => this.column(x) === col)))
      return -1;
    const origins = this.effectSummonOrigins(c, effectIndex(c.code, desc));
    if (origins) {
      const decisive = c.code === C.duper && this.monsters.some(x => (this.duperBridge(x)[0]?.score ?? 0) > 80) ||
        c.code === C.ambulomelides && this.monsters.some(x => this.counter(x) &&
          this.removable(x, 'send', false) >= 70) ||
        c.code === C.bramble && this.wipeValue([c]) > 100;
      const destination = c.code === C.triphy || c.code === C.predapower ? c.code : 0;
      if (!this.canSummonUnderTax(origins, destination, decisive, c.code, c.code === C.duper && decisive ? 2 : 1)) return -1;
    }
    return this.effectValue(c, desc);
  }

  private fusionActivation(c: Card) {
    const code = c.code;
    const pool = code === C.brandedRed ? this.brandedRedPool() : undefined;
    if (code === C.brandedRed && !pool) return -1;
    const routes = this.fusionRoutes(code, c, undefined, pool);
    const route = routes.find(r => this.canSummonUnderTax([L.EXTRA], r.target,
      r.lethal || r.materials.some(x => this.priorityMaterial(x)), code));
    if (!route) return code === C.brandedRed && this.ownTurn && this.has(this.grave, C.albaz) && !this.held(C.albaz) ? 28 : -1;
    if (code === C.superPoly && !this.hand.some(x => !same(x, c))) return -1;
    if (code === C.albaz && !this.hand.length || code === C.lubellion && !this.hand.length) return -1;
    if (code === C.brandedRed) {
      const enemyTargets = this.foes.filter(x => this.destroyValue(x, C.guardian, false) > 0);
      const endangeredMaterial = route.materials.some(x => x.controller === 0 && onField(x) && this.threatens(x));
      if (!enemyTargets.length && !endangeredMaterial) return -1;
      if (this.ownTurn && this.state.phase < MAIN2 && !this.monsters.some(x => this.priorityMaterial(x)) &&
          !endangeredMaterial) return -1;
      if (!this.ownTurn && !this.foeLink && this.state.phase !== END &&
          enemyTargets.length < 2 && !this.monsters.some(x => this.priorityMaterial(x))) return -1;
    }
    if (code === C.superPoly && !this.ownTurn && !this.foeLink && route.materials.filter(x => x.controller === 1).length === 1 &&
        !route.materials.some(x => x.controller === 1 && this.removable(x, 'send', false) >= 75) &&
        this.state.phase !== END) return -1;
    return route.score / 2 + (code === C.superPoly ? 70 : code === C.branded ? 44 :
      code === C.brandedRed && route.target === C.guardian && !this.ownTurn ? 48 : 0);
  }

  private surprise(subject: Card, race?: number, attribute?: number) {
    const partners = this.board.filter(c => !same(c, subject) && face(c));
    const races = race !== undefined ? [race] : [...new Set([PLANT, ...partners.map(c => c.race ?? PLANT)])];
    const attributes = attribute !== undefined ? [attribute] : [...new Set([DARK, ...partners.map(c => c.attribute ?? DARK)])];
    return Math.max(-1, ...races.flatMap(r => attributes.map(a => {
      const changed = { ...subject, race: r, attribute: a };
      return this.fusionRoutes(C.surprise, undefined, undefined, [changed, ...partners], [changed])[0]?.score ?? -1;
    })));
  }

  private effectValue(c: Card, desc: number): number {
    const code = c.code, index = effectIndex(code, desc), gy = c.location === L.GY;
    const enemyFace = this.monsters.filter(face);
    const marked = enemyFace.filter(x => this.counter(x) > 0);
    if (c.controller !== 0 || disabled(c) || hasType(c, MONSTER) && !!((c.attribute ?? 0) & this.obs.handLock)) return -1;
    switch (code) {
      case C.scorpio: return this.scorpioLive(c) ? 173 : -1;
      case C.cobra: return !this.obs.cobraUsed && this.fusionSearchAvailable() ? 170 : -1;
      case C.lonefire: return this.deckLeft(C.scorpio) && this.scorpioLive() || this.deckLeft(C.longinephila) ||
        this.deckLeft(C.sundew) ? 174 : -1;
      case C.primitive:
        if (!gy && index !== 1) return this.fusionSearchAvailable() ? (this.obs.fusionOnly ? 122 : 151) : -1;
        return Math.max(-1, ...this.board.map(x => this.primitiveValue(x)));
      case C.dracaena:
        if (!gy) return !this.used(code) ? 172 : -1;
        return [...this.hand, ...this.grave].some(x => x.race === DRAGON && (x.code !== C.albaz || !!enemyFace.length)) ? 126 : -1;
      case C.longinephila:
        if (!gy && index !== 1) return 166;
        return this.canMarkForValue() || this.grave.some(isPoly) ||
          this.own.some(x => x.location === L.BANISHED && face(x) && isPoly(x)) ? 112 : -1;
      case C.byblisp: return gy && index === 1 ? (marked.length || this.board.some(x => this.counter(x)) ? 132 : -1) : 158;
      case C.lilizard:
        if (index === 1) return enemyFace.some(x => x.attribute !== DARK && !disabled(x)) &&
          (this.ready(C.superPoly) || this.live(C.heavenly) || this.ready(C.predaprime)) ? 179 : -1;
        return index === 2 ? 156 : 147;
      case C.ambulomelides:
        if (index !== 1) return 180;
        return marked.length ? 222 : this.deckLeft(C.scorpio) && this.scorpioLive() ||
          this.deckLeft(C.longinephila) && !this.used(C.longinephila) ? 150 :
          this.board.length < 4 && this.deckLeft(C.sundew) && !this.live(C.sundew) ? 95 : -1;
      case C.patchwork: return this.deckLeft(C.polymerization) && this.deckLeft(C.edgeImp) && !this.obs.drawLocked ? 184 : -1;
      case C.edgeImp: return !this.obs.drawLocked && (index === 1 ? this.deckLeft(C.patchwork) : this.deckLeft(C.edgeImp)) ? 138 : -1;
      case C.practice: return this.hand.some(x => PREDA.has(x.code)) ? 163 : -1;
      case C.instant: {
        const score = this.fusionActivation(c);
        return score > 0 ? score + 45 : score;
      }
      case C.albion: return gy || index === 1 ? 140 : this.fusionActivation(c);
      case C.substitute:
        return gy || index === 1 ? (this.grave.some(x => hasType(x, FUSION)) ? 97 : -1) : this.fusionActivation(c);
      case C.bufolicula:
        if (index === 1) return 126;
        return this.isScale(c) ? this.fusionActivation(c) :
          this.hand.filter(x => hasType(x, MONSTER) && !same(x, c)).length + this.board.length >= 2 ? 144 : -1;
      case C.triantis:
        if (c.location === L.HAND) return this.ready(C.bufolicula) && !this.activeScale(code) ? 136 : -1;
        return enemyFace.some(x => !this.counter(x)) || this.live(C.predapower) && this.board.length > 1 ? 114 : -1;
      case C.garden: return c.location === L.GY || c.location === L.BANISHED ? 145 : 169;
      case C.rox: case C.red: case C.white: case C.shoot: return 150;
      case C.knight:
        if (index !== 1) return 145;
        return this.board.some(x => this.levelChange(x, 1) > 0 || this.levelChange(x, -1) > 0) ? 155 : -1;
      case C.witch:
        if (gy && index === 1 && (this.polyAccess() || this.live(C.sundew)) && !this.obs.fusionOnly &&
            this.fusionRoutes(C.polymerization)[0]) return -1;
        return 133;
      case C.rage:
        return index === 0 && !gy && (this.polyAccess() || this.live(C.sundew)) &&
          !this.obs.synchroOnly && this.fusionRoutes(C.polymerization)[0] ? -1 : 139;
      case C.blackRose: {
        if (index === 1) return this.canBattle && this.board.some(x => atk(x) > 0) &&
          this.monsters.some(x => !!((x.position ?? 0) & 12) && !this.reflects(x)) ? 130 : -1;
        const wipe = this.wipeValue();
        return this.gardenDamage() >= this.state.lp[1] ? 650 : wipe > 0 ? 205 : -1;
      }
      case C.bramble:
        if (index === 1 && !gy) return this.wipeValue([c]) > 0 && this.copies(C.blackRose, 'extra') > 0 &&
          this.legalSpecial(cardOf(C.blackRose, L.EXTRA)) ? 205 : -1;
        return gy || index === 2 ? 145 : -1;
      case C.bal: return gy || index === 1 ? this.fusionActivation(c) : 163;
      case C.maiden: return gy ? 137 : -1; // This list contains Black Rose Garden, not Black Garden.
      case C.heavenly:
        return index === 1 ? (this.foeLink ? this.fusionActivation(c) : -1) :
          enemyFace.some(x => this.negate(x) > 0 || atk(x) > 0 && publicMonsterTargetable(x, this.context)) ? 194 : -1;
      case C.dragostapelia: {
        const source = this.foeLink;
        const enemy = enemyFace.find(x => source && source.location === L.MZ && x.code === source.card && x.sequence === source.sequence);
        if (enemy && !this.counter(enemy) && this.negate(enemy) > 0 && this.chainMatters() &&
            !this.obs.counterTargets.has(slot(enemy))) return 229;
        const canExploit = this.live(C.sundew) || this.live(C.ambulomelides) || this.live(C.predapower) || this.has(this.grave, C.hydra);
        return enemyFace.some(x => !this.counter(x) && this.negate(x) > 0) &&
          (this.ownTurn && canExploit || this.state.phase === END) && !this.foeLink ? 124 : -1;
      }
      case C.predapower: {
        if (gy || index === 1) return 155;
        if (!this.foeLink || !this.chainMatters() || publicActivationNegationProtected(this.foeLink, this.context)) return -1;
        if (marked.length) return 222;
        const expendable = this.board.some(x => this.counter(x) && x.code !== C.predapower && !BOSSES.has(x.code));
        return expendable ? 186 : -1;
      }
      case C.triphy: return gy ? (marked.length ? 150 : -1) : this.chains.length === 0 ? 219 : -1;
      case C.planning:
        if (gy) return this.foes.some(x => this.destroyValue(x, C.planning) > 0) ? 192 : -1;
        if (!this.monsters.some(x => face(x) && !this.counter(x))) return -1;
        return this.live(C.dragostapelia) && this.foeLink?.location === L.MZ && this.chainMatters() ? 208 :
          this.live(C.predapower) || marked.length === 0 && (this.has(this.grave, C.hydra) || this.live(C.sundew)) ? 144 :
            !this.ownTurn && (this.state.phase === END || this.monsters.length >= 2) ? 90 : -1;
      case C.mirrorjade:
        if (gy || index === 1 || !onField(c)) return 185;
        return this.monsters.some(x => this.removable(x, 'banish', false) > 0) &&
          (this.ownTurn || this.foeLink || this.state.phase === END || this.monsters.length > 1 ||
            this.state.phase >= 8 && this.state.phase < MAIN2) ? 188 : -1;
      case C.darkLaw: return 187;
      case C.guardian: return this.foes.length ? 189 : -1;
      case C.chimerafflesia: {
        if (gy || index === 2) return 156;
        if (index === 1 || index < 0 && this.state.phase >= 8 && this.state.phase < MAIN2)
          return this.chimeraCombat(c) ? 211 : -1;
        return this.monsters.some(x => this.chimeraBanishValue(x, level(c)) > 0) ? 188 : -1;
      }
      case C.venom:
        if (index === 2) return this.monsters.some(x => this.specialEnemy(x) && this.destroyValue(x, code, false) > 0) ? 174 : -1;
        if (index === 0) return this.monsters.some(x => this.specialEnemy(x)) ? 174 : -1;
        return this.monsters.some(x => level(x) >= 5 && this.negate(x) > 0 &&
          (atk(x) > 2500 || BOSSES.has(x.code))) ? 118 : -1;
      case C.garura: return 139;
      case C.fata: return this.extra().some(x => hasType(x, FUSION) && x.code !== C.darkLaw && this.legalSpecial(x)) ? 117 : -1;
      case C.daredevil: return this.foes.some(x => x.location === L.SZ && this.removable(x) > 0) ? 163 : -1;
      case C.duper:
        if (this.state.lp[0] <= 2000) return -1;
        return this.monsters.some(x => (this.duperBridge(x)[0]?.score ?? 0) > 80) ? 205 :
          this.state.lp[0] > 4300 && this.board.some(x => (this.duperBridge(x)[0]?.score ?? 0) >= 65) ? 94 : -1;
      case C.surprise:
        if (gy || index === 1) return this.board.some(x => hasType(x, FUSION) && !BOSSES.has(x.code) && disabled(x)) ? 97 : -1;
        return this.board.some(x => !BOSSES.has(x.code) && face(x) && this.surprise(x) >= 115) ? 116 : -1;
      case C.sarraceniant: return gy || index === 2 || index === 1 || this.monsters.length ? 142 : -1;
      case C.spinodionaea: return index === 1 || enemyFace.some(x => !this.counter(x)) ? 141 : -1;
      case C.hydra: return this.monsters.some(x => this.hydraValue(x) > 0) ? 123 : -1;
      case C.romarin:
        return gy || index === 1 ? 164 :
          this.board.some(x => this.threatens(x) && BOSSES.has(x.code)) && this.board.some(x => !BOSSES.has(x.code)) ? 169 : -1;
      case C.planet: return gy ? this.fusionActivation(c) : 86;
      case C.pruning: return 146;
      case C.ponics: return this.grave.some(x => PREDA.has(x.code) && level(x) <= 4) || index === 0 ? 123 : 55;
      case C.sp: {
        if (index === 1) {
          const partners = this.board.filter(x => face(x) && publicMonsterTargetable(x, this.context));
          return this.foeLink && (this.monsters.some(x => face(x) && this.removable(x, 'banish') > 0) ||
            partners.length >= 2 && partners.some(x => this.spProtects(x))) ? 159 : -1;
        }
        if (this.canBattle && !this.monsters.length && this.directDamage() >= this.state.lp[1]) return -1;
        return this.foes.some(x => this.removable(x, 'banish') > 0) ||
          this.cards.some(x => x.controller === 1 && x.location === L.GY && this.removable(x, 'banish') >= 25) ? 159 : -1;
      }
      case C.ip: return !this.ownTurn && this.copies(C.sp, 'extra') && this.legalSpecial(cardOf(C.sp, L.EXTRA)) &&
        this.foes.length && this.board.some(x => x.code !== C.ip && !BOSSES.has(x.code)) ? 148 : -1;
      case C.virtuous: return this.foes.some(x => face(x) && this.removable(x) > 0) &&
        this.extra().some(x => ALBAZ_FUSIONS.has(x.code)) ? 163 : -1;
      case C.called:
        return this.foeLink && this.cards.some(x => x.controller === 1 && x.location === L.GY && x.code === this.foeLink?.card) &&
          this.chainMatters() ? 236 : -1;
      case C.imperm: case C.veiler:
        if (this.foeLink) return this.chainMatters() && enemyFace.some(x =>
          this.isFieldSource(x, this.foeLink) && !this.unaffected(x, code) && this.negate(x) > 0) ? 174 : -1;
        return this.ownTurn && enemyFace.some(x => !this.unaffected(x, code) &&
          publicNegationTargetValue(x, { ...this.context, targeted: true }) >= 58) ? 174 : -1;
      case C.spark: {
        const removal = Math.max(0, ...enemyFace.map(x => this.removable(x, 'banish')));
        if (!removal) return -1;
        if (c.location !== L.HAND) return 186;
        return this.dominusWindow(c, removal) ? 161 : -1;
      }
      case C.impulse:
        return this.foeLink && this.chainMatters() && (publicEffectSpecialSummons(this.foeLink) ||
          assessPublicEffect(this.foeLink, this.context).origin === 'default') &&
          this.dominusWindow(c, assessPublicEffect(this.foeLink, this.context).priority) ? 185 : -1;
      case C.ash: return this.chainMatters(50) ? 175 : -1;
      case C.droll: return guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END) ? 173 : -1;
      case C.maxx: case C.fuwalos: case C.purulia:
        return guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END) &&
          !this.obs.drawLocked && (this.state.phase <= MAIN1 || code === C.maxx && !!this.foeLink &&
            publicEffectSpecialSummons(this.foeLink)) ? 157 : -1;
      case C.mudragon:
        return [...this.board].some(x => x.code !== code && this.threatens(x) && BOSSES.has(x.code)) ||
          !!this.foeLink && publicEffectThreatensFieldTarget(this.foeLink) && this.board.length > 1 ? 127 : -1;
      default: return FUSION_EFFECTS.has(code) ? this.fusionActivation(c) : -1;
    }
  }

  private dominusWindow(card: Card, payoff: number) {
    if (card.location !== L.HAND) return true;
    const newlyLocked = (card.code === C.spark ? 0x0f : 0x19) & ~this.obs.handLock;
    const remaining = (code: number) => this.held(code) || this.deckLeft(code);
    const branded = this.deck.main.includes(C.branded) && this.extra().some(c =>
      ALBAZ_FUSIONS.has(c.code) && !!((c.attribute ?? 0) & newlyLocked)) &&
      (remaining(C.branded) || this.ready(C.brandedRed) || remaining(C.albaz));
    const rosemary = !!(newlyLocked & LIGHT) && remaining(C.romarin) && (this.ready(C.branded) || branded);
    const handTraps = card.code === C.spark ? [C.ash, C.maxx, C.fuwalos, C.purulia]
      .filter(code => remaining(code) && !!((PRINTED[code]?.[5] ?? 0) & newlyLocked)).length : 0;
    const conflicts = Number(branded) * 30 + Number(rosemary) * 20 + handTraps * 12;
    return payoff >= 45 + conflicts;
  }

  private spProtects(c: Card) {
    const link = this.responseTo(C.sp);
    return !!link?.targets?.some(t => slot(t) === slot(c)) &&
      (publicEffectThreatensFieldTarget(link) || assessPublicEffect(link, this.context).priority >= 45);
  }

  private directDamage() {
    return this.obs.noDirectAttack ? 0 : this.board.filter(c => (c.position ?? 1) & P.ATTACK)
      .reduce((n, c) => n + atk(c) * (c.code === C.garura && !disabled(c) ? 2 : 1), 0);
  }

  private dump(c: Card) {
    switch (c.code) {
      case C.byblisp: return this.used(c.code) ? 93 : 219;
      case C.longinephila: return this.used(c.code, 1) ? 61 : this.monsters.some(face) ? 181 : 151;
      case C.romarin: return this.used(c.code, 1) ? 60 : 208;
      case C.albion: return this.deckLeft(C.brandedRed) || this.deckLeft(C.branded) ? 190 : 79;
      case C.garura: return 164;
      case C.chimerafflesia: return this.fusionSearchAvailable() ? 172 : 95;
      case C.hydra: return this.monsters.some(x => this.counter(x)) ? 198 : 118;
      case C.bal: return this.grave.some(isPoly) ? 178 : 116;
      case C.rage: return this.has(this.backrow, C.garden) || this.deck.extra.includes(C.blackRose) ? 155 : 112;
      case C.maiden: return this.grave.some(x => ROSE.has(x.code)) ? 165 : 102;
      case C.planning: return this.foes.length ? 197 : 87;
      case C.planet: return this.polyAccess() ? 95 : 178;
      case C.sarraceniant: return 71;
      case C.dracaena: return this.grave.some(x => x.race === DRAGON) ? 172 : 69;
      case C.cobra: return this.obs.cobraUsed ? 77 : -130;
      case C.scorpio: return this.used(c.code) ? 62 : -60;
      default: return 56 - this.resource(c) / 3;
    }
  }

  private search(c: Card, source: number) {
    const dupe = (this.ready(c.code) ? 47 : 0) + (this.obs.drawLocked && c.location === L.DECK ? 1000 : 0);
    if (FUSION_SPELLS.has(c.code) || c.code === C.surprise) {
      const route = this.fusionRoutes(c.code)[0];
      let value = route ? 120 + route.score / 3 : 43;
      switch (c.code) {
        case C.branded: value += route ? 70 : -45; break;
        case C.superPoly:
          value += route ? 65 : !this.ready(c.code) && this.hand.length >= 2 && this.polyAccess() ? 55 : -35;
          break;
        case C.polymerization: value += this.polyAccess() ? -30 : 17; break;
        case C.substitute: value += this.polyAccess() ? -26 : this.board.length >= 2 ? 25 : 0; break;
        case C.instant: value += this.copies(C.ambulomelides, 'extra') ? 37 : 0; break;
        case C.brandedRed: value += this.has(this.grave, C.albaz) && this.board.some(x => hasType(x, FUSION)) ? 46 : -7; break;
        case C.duper: value += this.monsters.some(x => (this.duperBridge(x)[0]?.score ?? 0) > 75) ? 139 : -11; break;
      }
      if (source === C.albion && c.code === C.brandedRed && this.has(this.grave, C.albaz) && this.foes.length === 0) value += 86;
      return value - dupe;
    }
    const roseTuner = this.board.some(x => hasType(x, TUNER) && level(x) === 3);
    const usableBody = this.board.some(x => PREDA.has(x.code) || x.code === C.venom);
    const values: Partial<Record<number, number>> = {
      [C.practice]: this.hand.some(x => PREDA.has(x.code)) ? 182 : 83,
      [C.primitive]: this.fusionSearchAvailable() && !this.polyAccess() ? 185 : 129,
      [C.planning]: this.live(C.predapower) || this.live(C.dragostapelia) ? 203 : this.polyAccess() ? 155 : 92,
      [C.pruning]: this.grave.some(x => x.code === C.scorpio && this.scorpioLive() || x.code === C.longinephila && !this.used(x.code)) ? 185 : 72,
      [C.ponics]: this.grave.some(x => PREDA.has(x.code) && level(x) <= 4) ? 132 : 66,
      [C.predaprime]: 90, [C.planet]: this.monsters.some(x => this.counter(x)) ? 116 : 67,
      [C.scorpio]: this.scorpioLive() ? 169 : 80,
      [C.cobra]: this.obs.cobraUsed ? 35 : 5,
      [C.lilizard]: usableBody && !this.used(c.code) ? 217 : 122,
      [C.longinephila]: this.used(c.code) ? 89 : 160,
      [C.byblisp]: this.polyAccess() || this.live(C.sundew) ? 143 : 90,
      [C.sundew]: this.monsters.some(x => this.counter(x)) ? 223 : !this.polyAccess() && this.hand.some(x => PREDA.has(x.code)) ? 185 : 136,
      [C.bufolicula]: this.activeScale(C.bufolicula) ? 82 : this.polyAccess() ? 120 : 218,
      [C.triantis]: this.ready(C.bufolicula) && !this.activeScale(C.triantis) ? 174 : 91,
      [C.hydra]: this.monsters.some(x => this.counter(x)) ? 204 : 61,
      [C.garden]: this.has(this.backrow, C.garden) ? 52 : 202,
      [C.rox]: !this.used(c.code) ? 184 : 94,
      [C.shoot]: this.grave.some(x => ROSE.has(x.code)) ? 219 : 125,
      [C.white]: roseTuner ? 211 : 133,
      [C.witch]: roseTuner && this.live(C.rox) ? 205 : 115,
      [C.knight]: this.grave.some(x => x.race === PLANT && level(x) > 0 && level(x) <= 4) ? 191 : 106,
      [C.red]: this.grave.some(x => x.code === C.maiden) || this.hand.some(x => x.code === C.white) ? 166 : 123,
    };
    return (values[c.code] ?? 52) - dupe;
  }

  private recruit(c: Card, source: number) {
    if (!this.legalSpecial(c)) return -1000;
    const start = !this.used(c.code) && !this.obs.drawLocked;
    switch (c.code) {
      case C.cobra: return !this.obs.cobraUsed && this.fusionSearchAvailable() &&
        oneOf(source, C.scorpio, C.ambulomelides, C.spinodionaea) ? 250 : 36;
      case C.scorpio: return source !== C.scorpio && this.scorpioLive(c) ? 228 : 79;
      case C.longinephila: return start ? 216 : 102;
      case C.sundew: return this.monsters.some(x => this.counter(x)) ? 247 : !this.polyAccess() ? 201 : 128;
      case C.lilizard: return (c.location === L.GY && !this.used(c.code, 2) ? 193 : 115) + (this.held(C.superPoly) ? 26 : 0);
      case C.rox: return start ? 207 : 117;
      case C.white: return this.board.some(x => hasType(x, TUNER)) ? 186 : 123;
      case C.red: return this.board.some(x => level(x) === 4 && !hasType(x, TUNER)) ? 201 : 135;
      case C.knight: return source !== C.knight && this.grave.some(x => x.race === PLANT && level(x) <= 4 && x.code !== c.code) ? 212 : 131;
      case C.blackRose: return 156;
      case C.dracaena: return source === C.bramble && this.board.some(x => !hasType(x, TUNER) && level(x) === 3) ? 183 : 100;
      case C.albaz: return this.monsters.some(face) && this.hand.length ? 220 : 124;
      case C.triphy: return 155;
      case C.predapower: return this.counterReady() ? 230 : 182;
      case C.dragostapelia: return this.live(c.code) ? 110 : 224;
      case C.heavenly: return this.monsters.length ? 229 : 157;
      case C.ambulomelides: return 184;
      case C.bramble: return 192;
      default: return 97 + atk(c) / 125 + Number(hasType(c, TUNER)) * 12;
    }
  }

  private levelChange(card: Card, delta: number) {
    if (card.controller !== 0 || card.race !== PLANT || level(card) + delta < 1 ||
        this.obs.intent?.card && same(card, this.obs.intent.card)) return -1;
    const changed = this.board.map(c => same(c, card) ? { ...c, level: level(c) + delta } : c);
    const targets = this.extra().filter(c => hasType(c, SYNCHRO) && this.legalSpecial(c));
    const best = (board: Card[]) => Math.max(0, ...targets.flatMap(t =>
      this.synchroGroups(t, board).map(g => this.synchroScore(t.code, g))));
    return best(changed) - best(this.board);
  }

  private reflects(c: Card) {
    if (!face(c) || disabled(c)) return false;
    return REFLECT_DAMAGE_MONSTERS.has(c.code) || oneOf(c.code, 18377261, 54862960, 6327734) &&
      (c.equipped || this.cards.some(e => e.location === L.SZ && face(e) &&
        (e.equippedTo || e.equipTarget) && slot((e.equippedTo ?? e.equipTarget)!) === slot(c)));
  }

  private chimeraBanishValue(c: Card, maxLevel: number) {
    return c.controller === 1 && c.location === L.MZ && face(c) && level(c) > 0 && level(c) <= maxLevel &&
      !this.unaffected(c, C.chimerafflesia) ? this.removable(c, 'banish') : -1;
  }

  private chimeraBoost(attacker: Card, target: Card) {
    return attacker.code === C.chimerafflesia && face(attacker) && face(target) && !disabled(attacker) &&
      !this.unaffected(target, C.chimerafflesia) ? 1000 : 0;
  }

  private chimeraCombat(c: Card) {
    const attacker = this.obs.attack, target = this.obs.attackTarget;
    if (!attacker || !target) return false;
    const opposing = slot(attacker) === slot(c) ? target : slot(target) === slot(c) ? attacker : undefined;
    const foe = opposing && this.monsters.find(x => slot(x) === slot(opposing));
    return !!foe && !this.reflects(foe) && this.chimeraBoost(c, foe) > 0;
  }

  private battleValue(attacker: Card, target: Card, canTrigger = true) {
    if (this.reflects(target)) return -1000 - atk(attacker) / 10;
    const boost = canTrigger ? this.chimeraBoost(attacker, target) : 0;
    const weakened = boost ? { ...target, attack: Math.max(0, atk(target) - 1000) } : target;
    const defending = !!((target.position ?? 0) & 12);
    const power = target.code ? defending ? weakened.defense ?? 0 : atk(weakened) : 1850;
    const attack = atk(attacker) + boost;
    if (attack <= power) return -200 - (power - attack) / 10 - this.resource(attacker) / 4;
    const damage = defending ? 0 : (attack - power) * (attacker.code === C.garura && !disabled(attacker) ? 2 : 1);
    if (damage >= this.state.lp[1]) return 900;
    return publicBattleAttackValue({ ...attacker, attack }, weakened, this.context) + damage / 90;
  }

  private hydraValue(c: Card) {
    const attacking = this.obs.attack;
    const attacker = attacking && (this.board.find(x => slot(x) === slot(attacking)) ?? attacking);
    if (!attacker || c.controller !== 1 || !face(c) || this.reflects(c) || !atk(c) ||
        this.obs.attackTarget && slot(c) !== slot(this.obs.attackTarget)) return -1;
    const initial = this.battleValue(attacker, c, !this.obs.replayingAttack);
    const after = this.battleValue(attacker, { ...c, attack: Math.max(0, atk(c) - 500) }, !this.obs.replayingAttack);
    return (after >= 900 && initial < 900 || after > 0 && initial <= 0) ? after - initial : -1;
  }

  private attackValue(c: Card, direct = false, canTrigger = true) {
    if (this.obs.refusedAttacks.has(slot(c)) || !atk(c)) return -1;
    if (direct || !this.monsters.length) {
      if (this.obs.noDirectAttack) return -1;
      const damage = atk(c) * (c.code === C.garura && !disabled(c) ? 2 : 1);
      return damage >= this.state.lp[1] ? 950 : 100 + damage / 60;
    }
    return Math.max(...this.monsters.map(x => this.battleValue(c, x, canTrigger)));
  }

  private source(): Source {
    const desc = this.p.description ?? 0;
    const explicit = resolvePromptCardCode(this.p);
    const described = Math.floor(desc / 16);
    const solving = this.obs.solving, intent = this.obs.intent, top = this.chains.at(-1);
    const link = solving?.owner === 0 ? solving : top?.owner === 0 && !top.resolved ? top : undefined;
    const code = explicit || (PRINTED[described] ? described : 0) ||
      solving?.card || (intent?.action === 'activate' || intent?.action === 'special' ? intent.card.code : 0) ||
      this.obs.hintSource || link?.card || 0;
    const card = this.p.card ? this.detail(this.p.card) : intent?.card.code === code ? intent.card :
      link?.card === code ? this.own.find(c => c.code === code && c.location === link.location && c.sequence === link.sequence) ??
        cardOf(code, link.location, link.sequence) : this.own.find(c => c.code === code);
    return { code, card, index: effectIndex(code, desc || link?.description ||
      (intent?.card.code === code ? intent.desc : 0) || 0) };
  }

  private get hint() { return typeof this.p.hint === 'number' ? this.p.hint : this.obs.hint; }

  private canMarkForValue() {
    const payoff = this.live(C.dragostapelia) || this.live(C.predapower) || this.live(C.sundew) ||
      this.live(C.ambulomelides) || this.has(this.grave, C.hydra) || this.has(this.grave, C.triphy) ||
      this.copies(C.predapower, 'extra') > 0 && this.board.some(c => hasType(c, FUSION));
    return payoff && this.monsters.some(c => this.counterValue(c) > 0) ||
      this.live(C.predapower) && this.board.some(c => this.counterValue(c) > 0);
  }

  private counterValue(c: Card) {
    if (!face(c) || this.counter(c)) return -1000;
    if (c.controller === 1) {
      const link = this.foeLink;
      const active = link?.location === L.MZ && link.card === c.code && link.sequence === c.sequence;
      return 110 + this.negate(c) + (active ? 150 : 0) + atk(c) / 160;
    }
    if (this.terminal(c) || hasType(c, TUNER) && this.extra().some(x => hasType(x, SYNCHRO))) return -1000;
    return this.live(C.predapower) ? 42 - this.resource(c) / 2 : -10;
  }

  private cost(c: Card, source: number) {
    if (c.controller === 1) return (this.counter(c) ? 210 : 60) + this.removable(c, 'send', false);
    if (source === C.lonefire && c.code === C.lonefire) return 205;
    if (source === C.ambulomelides && c.code === C.ambulomelides) return this.used(c.code) ? 146 : 94;
    const protectedScore = guardBossCostScore(c, source, x => BOSSES.has(x.code) && !disabled(x));
    if (protectedScore !== undefined) return protectedScore;
    return 95 + this.materialValue(c, source) - (c.code === source && c.location === L.MZ ? 80 : 0);
  }

  private preferredTarget(c: Card, source: Source): number {
    const { code, index, card } = source, hint = this.hint, gy = card?.location === L.GY;
    if (code === C.duper && c.location === L.EXTRA && this.obs.selectedTarget && !this.obs.bridge && !this.obs.fusionTarget)
      return this.duperBridge(this.obs.selectedTarget, [c])[0]?.score ?? -1000;
    if (code === C.duper && !this.obs.selectedTarget && onField(c)) return this.duperBridge(c)[0]?.score ?? -1000;
    if (hint === H.discard) return this.cost(c, code);
    if (hint === H.release || code === C.predapower && index !== 1 && !gy && c.location === L.MZ)
      return this.cost(c, code);
    if (code === C.dracaena && c.location === L.DECK) {
      const dracaena = { ...cardOf(code, L.MZ, 99), level: level(c), position: 1 };
      const synchro = this.extra().some(x => (x.code === C.bal || x.code === C.bramble) && this.legalSpecial(x) &&
        this.synchroGroups(x, [...this.board, dracaena]).some(g => g.includes(dracaena)));
      return this.dump(c) + (synchro ? 80 : 0);
    }
    if (hint === H.grave && (c.location === L.DECK || c.location === L.EXTRA)) return this.dump(c);
    if (hint === H.grave && c.location === L.MZ && c.controller === 0) return this.cost(c, code);
    if (code === C.mirrorjade && c.location === L.EXTRA || code === C.virtuous && c.location === L.EXTRA)
      return ALBAZ_FUSIONS.has(c.code) ? this.dump(c) : -1000;
    if ((code === C.blackRose && index === 1 || code === C.dracaena && gy || code === C.hydra) &&
        c.location === L.GY && c.controller === 0 && hint === H.banish) return this.cost(c, code);
    if (code === C.planning && (gy || hint === H.destroy))
      return c.controller === 1 && onField(c) ? 1000 + this.destroyValue(c, code) * 3 + atk(c) / 100 : -Infinity;
    if (code === C.primitive && (gy || index === 1) && hint === H.destroy) {
      const value = this.primitiveValue(c);
      return value > 0 ? value : -Infinity;
    }
    if (code === C.hydra && c.location === L.MZ && hint !== H.release) return this.hydraValue(c);
    if (code === C.lilizard && index === 1 && c.location === L.MZ)
      return c.controller === 1 && c.attribute !== DARK ? this.removable(c, 'send', true) + atk(c) / 90 : -1000;
    if (code === C.romarin && index !== 1 && c.location === L.MZ)
      return hint === H.grave ? this.cost(c, code) : this.threatens(c) ? this.resource(c) + 100 : this.resource(c);
    if (code === C.knight && index === 1 && c.location === L.MZ)
      return Math.max(this.levelChange(c, 1), this.levelChange(c, -1));
    if (code === C.surprise && index !== 1 && c.location === L.MZ && c.controller === 0)
      return !BOSSES.has(c.code) && face(c) ? this.surprise(c) : -1000;
    if (hint === H.counter || code === C.dragostapelia || code === C.triantis && c.location === L.MZ ||
        code === C.spinodionaea && index !== 1 && c.location === L.MZ ||
        code === C.longinephila && index === 1 && c.location === L.MZ) return this.counterValue(c);
    if (code === C.imperm || code === C.veiler || code === C.heavenly && index !== 1 || hint === H.negate) {
      if (c.controller !== 1) return -1000;
      if (this.unaffected(c, code)) return -1000;
      const active = this.isFieldSource(c, this.responseTo(code)) && this.negate(c) > 0;
      return this.negate(c) + (active ? 200 : 0) + (code === C.heavenly ? atk(c) / 75 : 0);
    }
    if (code === C.called && c.controller === 1 && c.location === L.GY) {
      const response = this.responseTo(code);
      if (response) {
        if (response.targets?.some(t => slot(t) === slot(c))) return 2000;
        if (response.location === L.GY && response.owner === c.controller &&
            response.sequence === c.sequence && response.card === c.code) return 1500;
        if (c.code === response.card) return 1000 + this.removable(c, 'banish') / 100;
        const targetedGy = response.targets?.find(t => t.controller === 1 && t.location === L.GY);
        const targetedCode = targetedGy && this.cards.find(x => slot(x) === slot(targetedGy))?.code;
        if (targetedCode && c.code === targetedCode) return 1000 + this.removable(c, 'banish') / 100;
      }
      return this.removable(c, 'banish');
    }
    if (code === C.chimerafflesia && index !== 2 && !gy && c.location === L.MZ)
      return this.chimeraBanishValue(c, card ? level(card) : PRINTED[code]![1]);
    if (hint === H.set && c.location !== L.DECK) return isPoly(c) ? 130 : 50;
    if (hint === H.hand || c.location === L.DECK && (c.code === C.patchwork || !hasType(c, MONSTER)))
      return this.search(c, code);
    if (code === C.substitute && gy && c.location === L.GY)
      return BOSSES.has(c.code) && !this.has(this.board, c.code) ? 135 : c.code === C.ambulomelides ? 149 : 99;
    if (code === C.brandedRed && c.location === L.GY && c.controller === 0) return c.code === C.albaz ? 200 : 70;
    if (code === C.pruning || code === C.ponics || code === C.maiden || code === C.shoot || hint === H.summon)
      return this.recruit(c, code);
    if (code === C.sp && index === 1) {
      if (c.location !== L.MZ || !face(c)) return -Infinity;
      if (c.controller === 1) return this.removable(c, 'banish');
      return this.spProtects(c) ? 220 + this.resource(c) : c.code === C.sp ? 110 : 25 - this.resource(c);
    }
    if (c.controller === 1) {
      if (code === C.blackRose && index === 1 || code === C.venom && index === 0) return !this.reflects(c) ? 90 + atk(c) / 40 : -500;
      return this.removable(c, oneOf(code, C.chimerafflesia, C.mirrorjade, C.spark, C.sp) ? 'banish' : 'destroy',
        code !== C.mirrorjade && code !== C.guardian) + atk(c) / 200;
    }
    if (c.location === L.DECK) {
      return oneOf(code, C.scorpio, C.lonefire, C.ambulomelides, C.spinodionaea, C.practice, C.red, C.witch) ?
        this.recruit(c, code) : this.search(c, code);
    }
    if (c.location === L.GY || c.location === L.HAND && oneOf(code, C.practice, C.white, C.red))
      return this.recruit(c, code);
    return this.cost(c, code);
  }

  private toggleExit(source: number, cards: Card[], selected: Card[], score: (c: Card) => number) {
    if (this.p.finishable) return this.emit({ cancel: true }, '提交原核认可的已选组合', source);
    if (this.p.cancelable) return this.emit({ cancel: true }, '退出无法完成的可选组合', source);
    const undo = ranked(selected, c => -score(c))[0];
    if (undo) return this.emit({ indices: [cards.length + undo.index] }, '撤选一张素材以继续原核选择', undo.item.code);
    return this.fail('empty non-finishable native toggle');
  }

  private fusionSelection(source: Source, cards: Card[], selected: Card[]): Decision | undefined {
    const { code, index, card } = source;
    const known = code === C.duper || FUSION_EFFECTS.has(code) &&
      !(code === C.heavenly && index !== 1 || code === C.bufolicula && index === 1 ||
        code === C.albion && (card?.location === L.GY || index === 1) ||
        code === C.substitute && (card?.location === L.GY || index === 1) ||
        code === C.planet && card?.location === L.SZ ||
        code === C.bal && index === 0 && card?.location !== L.GY ||
        code === C.surprise && index === 1);
    const isDestination = known && this.hint === H.summon && cards.length > 0 &&
      cards.every(c => c.location === L.EXTRA && hasType(c, FUSION));
    const isMaterial = oneOf(this.p.opcode, 15, 26) &&
      (this.hint === H.fusion || known && this.p.opcode === 26 && this.obs.fusionTarget > 0);
    if (isDestination) {
      if (code === C.duper && !this.obs.bridge) return;
      const subject = this.obs.selectedTarget;
      const bridge = this.obs.bridge;
      const physical = bridge && this.board.find(c => c.code === bridge.code && disabled(c) && (!subject || !same(c, subject)));
      const fixed = code === C.duper ? [subject, physical ?? bridge].filter((c): c is Card => !!c) :
        code === C.surprise && subject ? [this.board.find(c => same(c, subject)) ?? subject] : [];
      const pool = code === C.duper ? fixed : undefined;
      const forecast = this.fusionRoutes(code, card, cards, pool, fixed);
      const best = forecast.find(r => this.canSummonUnderTax([L.EXTRA], r.target,
        r.lethal || r.materials.some(x => this.priorityMaterial(x)), code)) ??
        forecast[0] ?? this.fusionRoutes(code, card, cards, pool, fixed, 'committed')[0];
      const target = best ? cards.findIndex(c => c.code === best.target) :
        ranked(cards, c => this.fusionDestination(c.code, code))[0].index;
      this.obs.fusionPlan = best;
      this.obs.fusionTarget = cards[target].code;
      return this.emit({ indices: [target] }, '选择原核允许且最符合当前终场的融合怪兽', cards[target].code);
    }
    if (!isMaterial) return;
    const target = this.obs.fusionTarget;
    const plan = this.obs.fusionPlan;
    const preferred = (c: Card) => this.materialValue(c, code) - Number(this.terminal(c) && !disabled(c)) * 120 +
      Number(!!plan?.materials.some(m => sameMaterial(c, m))) * 60;
    if (this.p.opcode === 26) {
      if (this.p.finishable) return this.emit({ cancel: true }, '提交原核已认可的融合素材', target);
      // SelectUnselect may expose a required card by itself, then recompute
      // legal continuations after the toggle. Neither list is the whole pool.
      const add = ranked(cards, preferred)[0];
      if (add) return this.emit({ indices: [add.index] }, '选取当前原核允许且代价最低的融合素材', add.item.code);
      return this.toggleExit(target, cards, selected, preferred);
    }
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const exact = plan ? cards.flatMap((c, i) => plan.materials.some(m => sameMaterial(c, m)) ? [i] : []) : [];
    const fitted = exact.length >= min && exact.length <= max ? exact : [];
    if (!fitted.length && target && min > 1) {
      const route = this.fusionRoutes(code, card, [cardOf(target, L.EXTRA)], cards, [], 'committed')[0];
      if (route && route.materials.length >= min && route.materials.length <= max)
        fitted.push(...cards.flatMap((c, i) => route.materials.some(m => same(c, m)) ? [i] : []));
    }
    const indices = fitted.length ? fitted : ranked(cards, preferred).slice(0, min).map(x => x.index);
    return this.emit({ indices }, '提交符合原核数量要求的融合素材', target);
  }

  private rememberSelection(source: Source, cards: Card[]) {
    const first = cards[0];
    if (!first) return;
    if (source.code === C.duper && !this.obs.selectedTarget && onField(first)) this.obs.selectedTarget = first;
    else if (source.code === C.duper && !this.obs.bridge && first.location === L.EXTRA)
      this.obs.bridge = { ...first, location: L.MZ, position: 1, sequence: 99, disabled: true };
    else if (source.code === C.knight && source.index === 1 || source.code === C.surprise && source.index !== 1)
      this.obs.selectedTarget = first;
    if (source.code === C.dragostapelia) this.obs.counterTargets.add(slot(first));
  }

  private selection() {
    if (!Array.isArray(this.p.cards)) this.fail('missing native selection candidates');
    const cards = this.p.cards.map(c => this.detail(c)), selected = (this.p.selected ?? []).map(c => this.detail(c));
    const source = this.source(), op = this.p.opcode, hint = this.hint;
    const min = this.p.min ?? 1, max = this.p.max ?? min;
    if (!int(min, 0, 63) || !int(max, 0, 255) || op !== 20 && max < min ||
        op === 15 && cards.length < min || op === 26 && selected.length > max)
      this.fail('invalid selection bounds');
    if (op === 15 && (hint === H.attack || this.obs.intent?.action === 'attack') &&
        isBattleAttackTargetPrompt(this.ownTurn, this.state.phase >= 8 && this.state.phase < MAIN2, this.chains.length, min, max, cards)) {
      const chosen = this.obs.attack ?? this.obs.intent?.card;
      const attacker = chosen && this.board.find(x => slot(x) === slot(chosen) && (!chosen.code || x.code === chosen.code));
      if (!attacker) this.fail('missing attack declaration');
      const target = ranked(cards, c => this.battleValue(attacker, c, !this.obs.replayingAttack))[0];
      if (target.score <= 0 && this.p.cancelable) {
        this.obs.refusedAttacks.add(slot(attacker));
        return this.emit({ cancel: true }, '放弃没有安全对象的攻击', attacker.code);
      }
      this.obs.attackTarget = target.item;
      return this.emit({ indices: [target.index] }, '选择战斗收益最高的对象', target.item.code);
    }
    const fusion = this.fusionSelection(source, cards, selected);
    if (fusion) return fusion;
    const contact = op === 26 && this.obs.intent?.action === 'special' && source.code === C.daredevil;
    const rank = ranked(cards, c => this.preferredTarget(c, source));
    if (op === 15 && hint === H.destroy && oneOf(source.code, C.planning, C.primitive)) {
      const safe = rank.filter(x => Number.isFinite(x.score));
      if (safe.length < min) {
        if (this.p.cancelable) return this.emit({ cancel: true }, '取消没有安全破坏对象的可选选择', source.code);
        const expendable = ranked(cards, c => {
          const spareBackrow = c.location === L.SZ && !SETTABLE.has(c.code) && !this.isScale(c);
          return -this.resource(c) - (this.terminal(c) ? 200 : 0) + (spareBackrow ? 20 : 0);
        }).filter(x => !safe.some(candidate => candidate.index === x.index));
        const picked = [...safe, ...expendable].slice(0, min);
        return this.emit({ indices: picked.map(x => x.index) }, '按最低损失完成原核强制破坏选择', picked[0]?.item.code);
      }
      return this.emit({ indices: safe.slice(0, min).map(x => x.index) }, '选择安全且威胁最高的破坏对象', safe[0]?.item.code);
    }
    if (op === 20) {
      const tributes = ranked(cards, c => this.cost(c, source.code));
      if (tributes.some(x => !int(x.item.tribute ?? 1, 1, 255))) this.fail('invalid tribute value');
      const valid: { indices: number[]; score: number }[] = [];
      for (let count = min ? 1 : 0; count <= Math.min(max, min, cards.length); count++) groups(tributes, count, group => {
        const values = group.map(x => x.item.tribute ?? 1);
        const total = values.reduce((n, v) => n + v, 0);
        if (total >= min && (!count || total - Math.min(...values) < min)) {
          valid.push({ indices: group.map(x => x.index), score: group.reduce((n, x) => n + x.score - 105, 0) });
        }
      });
      const best = valid.sort((a, b) => b.score - a.score)[0];
      if (!best) this.fail('tribute count cannot be met');
      return this.emit({ indices: best.indices }, '按原核要求的解放值选择素材', source.code);
    }
    const pendulum = this.obs.intent?.action === 'special' && this.pendulumCommand(this.obs.intent.card);
    const linkMaterial = hint === H.link || op === 26 && this.obs.intent?.action === 'special' &&
      (source.code === C.ip || source.code === C.sp);
    const pendulumOrigins = selected.map(c => c.location);
    const paid = this.obs.summonTax(pendulumOrigins);
    const score = (c: Card) => pendulum ?
      this.recruit(c, 0) - 160 * (this.obs.summonTax([...pendulumOrigins, c.location]) - paid) :
      linkMaterial ? this.materialValue(c, source.code) : this.preferredTarget(c, source);
    const ordered = pendulum || linkMaterial ? ranked(cards, score) : rank;
    if (op === 26) {
      if (this.p.finishable && (!pendulum || !ordered.length || selected.length >= max))
        return this.emit({ cancel: true }, '确认已选组合', source.code);
      const legal = pendulum && (this.p.finishable || this.p.cancelable) ? ordered.filter(x => {
        const origins = [...pendulumOrigins, x.item.location];
        return this.canSummonUnderTax(origins) && (!this.p.finishable || this.obs.summonTax(origins) <= paid);
      }) : ordered;
      const pick = legal.find(x => !contact || selected.length === 0 || x.item.controller === 0 && PREDA.has(x.item.code) ||
        selected.some(c => c.controller === 0 && PREDA.has(c.code)) && this.counter(x.item));
      if (pick && selected.length < max) {
        this.rememberSelection(source, [pick.item]);
        return this.emit({ indices: [pick.index] }, '追加原核允许的素材或对象', pick.item.code);
      }
      return this.toggleExit(source.code, cards, selected, score);
    }
    let amount = min;
    if (source.code === C.triantis || source.code === C.daredevil || source.code === C.sp && source.index === 1) {
      amount = Math.max(min, Math.min(max, ordered.filter(x => x.score > 0).length));
    }
    if (source.code === C.patchwork && max === 2 && min <= 2) {
      const poly = cards.findIndex(c => c.code === C.polymerization), edge = cards.findIndex(c => c.code === C.edgeImp);
      if (poly >= 0 && edge >= 0) return this.emit({ indices: [poly, edge] }, '补齐融合与锋利小鬼两种资源', source.code);
    }
    const picks = ordered.slice(0, amount);
    if (pendulum && max > amount) {
      const origins = picks.map(x => x.item.location);
      const charge = this.obs.summonTax(origins);
      for (const candidate of ordered.slice(amount)) {
        if (picks.length >= max) break;
        const next = [...origins, candidate.item.location];
        if (!this.canSummonUnderTax(next) || this.obs.summonTax(next) > charge) continue;
        picks.push(candidate);
        origins.push(candidate.item.location);
      }
    }
    this.rememberSelection(source, picks.map(x => x.item));
    return this.emit({ indices: picks.map(x => x.index) }, '选择当前效果收益最高的原核候选', picks[0]?.item.code);
  }

  private sum() {
    const { target, min = 0, max = 0, mode = 0 } = this.p;
    if (!this.p.cards || !int(target, 1, 0xffff) || !int(min, 0, 63) || !int(max, 0, 255) ||
        !int(mode, 0, 1) || mode === 0 && max > 0 && max < min) this.fail('malformed SELECT_SUM');
    const required = (this.p.mandatory ?? []).map(c => this.detail(c));
    const cards = this.p.cards.map((c, i) => ({ card: this.detail(c), i }));
    if (required.length + cards.length > 7) this.fail('too many Synchro materials');
    const weights = (c: Card) => {
      const p = c.parameter ?? level(c);
      if (!int(p, -0x80000000)) this.fail('invalid SELECT_SUM parameter');
      const u = p >>> 0;
      const scalar = (u & 0x80000000) !== 0;
      const low = scalar ? (u & 0x7fffffff) : (u & 0xffff), high = scalar ? 0 : (u >>> 16);
      if (!low) this.fail('missing primary Synchro material value');
      return high && high !== low ? [low, high] : [low];
    };
    const picked: { indices: number[]; score: number }[] = [];
    const source = this.source().code;
    const lower = mode === 0 ? (required.length > 0 ? 0 : min) : 0;
    const upper = mode === 0 && max > 0 ? Math.min(max, cards.length) : cards.length;
    for (let count = lower; count <= upper; count++) {
      if (mode === 0 && count > 0 && count < min) continue;
      groups(cards, count, candidates => {
        const all = [...required, ...candidates.map(c => c.card)];
        if (all.length < 1 || all.some(c => c.controller !== 0)) return;
        const values = all.map(weights);
        const possible = values.reduce((s, w) => new Set([...s].flatMap(n => w.map(v => v + n))), new Set([0]));
        const minimums = values.map(w => Math.min(...w));
        const valid = mode === 0 ? possible.has(target) : Math.max(...possible) >= target &&
          minimums.reduce((a, b) => a + b, 0) - Math.min(...minimums) < target;
        if (valid) picked.push({ indices: candidates.map(x => x.i), score: this.synchroScore(source, all) });
      });
    }
    const best = picked.sort((a, b) => b.score - a.score)[0];
    if (!best) this.fail('no legal native sum');
    return this.emit({ indices: best.indices }, '提交符合原核等级合计的同调素材', source);
  }

  private menu() {
    const choices = this.p.choices;
    const op = this.p.opcode;
    if (!choices?.length) this.fail('missing native choices');
    const offered = choices.map(choice => ({ choice, act: actionOf(choice, op), c: choice.card ? this.detail(choice.card) : undefined }));
    if (offered.some(x => !x.act || !x.c && ['normal', 'special', 'activate', 'attack', 'setSpell', 'setMonster', 'position', 'flip']
      .includes(x.act))) this.fail('invalid native command');
    const forced = op === 16 && (this.p.forced || offered.some(x => x.c?.forced));
    const list = forced && offered.some(x => x.c?.forced) ? offered.filter(x => x.c?.forced) : forced ?
      offered.filter(x => x.act === 'activate') : offered;
    const phaseExit = offered.some(x => x.act === 'main2' || x.act === 'end');
    const scored = ranked(list, ({ choice, act, c }) => {
      switch (act) {
        case 'normal': return this.normalValue(c!);
        case 'special': {
          const summon = c!;
          if (this.pendulumCommand(summon)) return this.summonValue(summon);
          if (summon.code === C.blackRose && this.legalSpecial(summon) &&
              this.synchroGroups(summon).some(group => this.gardenDamage(group) >= this.state.lp[1])) return 650;
          const origins = [summon.location];
          const removal = oneOf(summon.code, C.hydra, C.daredevil) && this.monsters.some(x =>
            this.counter(x) && this.removable(x, 'send', false) >= 70);
          return this.canSummonUnderTax(origins, summon.code, removal) ? this.summonValue(summon) : -1;
        }
        case 'activate': {
          const actor = c!, desc = descOf(choice);
          const score = this.activation(actor, desc);
          // The native menu establishes timing. Only effects that negate this link
          // get priority over fusing with a monster whose effect will still resolve.
          const negates = this.foeLink && (oneOf(actor.code, C.called, C.ash, C.impulse, C.veiler, C.imperm,
            C.dragostapelia) || actor.code === C.predapower && actor.location === L.MZ && effectIndex(actor.code, desc) !== 1);
          return score > 0 && negates ? score + 1000 : score;
        }
        case 'setSpell': return this.setValue(c!.code);
        case 'setMonster': return this.board.length === 0 && !this.canBattle && c!.code !== C.sarraceniant &&
          (c!.defense ?? 0) >= 1800 && !GENERIC_HANDTRAPS.has(c!.code) && !BOSSES.has(c!.code) ? 3 : -1;
        case 'flip': return this.normalValue(c!) / 2;
        case 'position': return this.canBattle && !!((c!.position ?? 0) & 4) && this.attackValue(c!) > 0 ? 93 : -1;
        case 'attack': return this.attackValue(c!, c!.direct);
        case 'battle': return this.canBattle && this.board.some(x => this.attackValue(x) > 0 && !!((x.position ?? 1) & 1)) ? 54 : -1;
        case 'main2': return 5;
        case 'pass': return 0;
        case 'end': return 0;
        case 'shuffle': return -2;
        default: return -1000;
      }
    });
    let decision = scored.find(x => forced || x.score >= 0);
    if (!decision && op === 10 && !phaseExit) {
      decision = ranked(scored.filter(x => x.item.act === 'attack'), x =>
        Math.max(...this.monsters.map(c => this.battleValue(x.item.c!, c))))[0]?.item;
    }
    if (!decision && op === 11) decision = scored.find(x => x.item.act === 'battle' || x.item.act === 'shuffle');
    if (!decision) this.fail('no supported native command');
    const { choice, act, c } = decision.item;
    if (act === 'pass') return this.emit({ value: choice.value }, '保留当前连锁窗口的干扰');
    const pendingCounters = act === 'activate' && this.chains.length ? [...this.obs.counterTargets] : [];
    this.obs.clearIntent();
    for (const key of pendingCounters) this.obs.counterTargets.add(key);
    if (c && act) this.obs.intent = { action: act, card: c, desc: descOf(choice) };
    if (act === 'attack') {
      this.obs.attack = c;
      this.obs.attackTarget = undefined;
      this.obs.replayingAttack = false;
    }
    if (act === 'special' && c?.location === L.EXTRA) this.obs.fusionTarget = hasType(c, FUSION) ? c.code : 0;
    const reasons: Record<Action, string> = {
      normal: '通常召唤可接续展开的组件', special: '特殊召唤当前路线的组件', position: '转为适合进攻的表示',
      setMonster: '保留守备怪兽', setSpell: '准备对手回合的干扰', activate: '发动当前窗口收益最高的效果',
      battle: '进入可获利的战斗阶段', end: '结束当前回合', shuffle: '完成原核手牌操作',
      attack: '选择安全且有收益的攻击', main2: '进入主要阶段二', pass: '保留干扰', flip: '翻转可用的展开组件',
    };
    return this.emit({ value: choice.value }, forced ? '处理原核强制效果' : reasons[act!], c?.code);
  }

  private yesNo() {
    const { code, card, index } = this.source();
    const description = this.p.description ?? 0;
    const option = effectIndex(code, description);
    const choices = this.p.choices;
    let yes: boolean;
    if (description === 30 || description === 31) {
      const declared = this.obs.attack ?? this.p.card;
      const attacker = declared && this.board.find(c => slot(c) === slot(declared) && (!declared.code || c.code === declared.code));
      // A replay does not fire EVENT_ATTACK_ANNOUNCE. The snapshot already has any resolved ATK changes.
      this.obs.replayingAttack = true;
      yes = this.ownTurn && !!attacker && this.attackValue(attacker, description === 31, false) > 0;
    } else if (code === C.garden && option === 0) yes = this.deck.main.some(id => ROSE.has(id) && this.deckLeft(id)) ||
      this.grave.some(x => ROSE.has(x.code));
    else if (code === C.lilizard && option === 3) yes = !this.obs.drawLocked && [C.polymerization, C.substitute].some(id => this.deckLeft(id));
    else if (code === C.spark && option === 2) yes = this.hand.some(c => hasType(c, MONSTER) &&
      !GENERIC_HANDTRAPS.has(c.code) && this.legalSpecial(c));
    else if (code === C.red && option === 1) yes = this.deckLeft(C.shoot) && !this.obs.drawLocked;
    else if (code === C.brandedRed && option === 0) yes = this.fusionRoutes(code)
      .some(r => this.canSummonUnderTax([L.EXTRA], r.target, r.lethal, code));
    else if (code === C.ponics && option === 1) yes = this.state.lp[0] > 1600 &&
      this.grave.some(x => PREDA.has(x.code) && level(x) <= 4 && !this.reflects(x));
    else if (code === C.surprise && option === 2) {
      const original = this.obs.selectedTarget;
      const subject = original && (this.board.find(c => same(c, original)) ?? original);
      yes = !!subject && this.surprise(subject, this.obs.surpriseRace, this.obs.surpriseAttribute) > 0;
    } else if (code && PRINTED[code]) yes = this.activation(card ?? cardOf(code, L.MZ),
      description || (index >= 0 ? code * 16 + index : 0)) > 0;
    else this.fail(`unknown yes/no effect ${description}`);
    const value = Number(yes);
    if (choices?.length && !choices.some(c => c.value === value)) this.fail('yes/no response is absent from menu');
    if (yes && card && this.p.opcode === 12) {
      this.obs.intent = { card, desc: description, action: 'activate' };
      this.obs.fusionTarget = 0;
    }
    return this.emit({ value }, yes ? '接受有收益的可选效果' : '保留场面或放弃无收益的可选效果', code);
  }

  private option() {
    const choices = this.p.choices;
    if (!choices?.length) this.fail('missing native option choices');
    const ids = choices.map(descOf);
    const explicit = this.source().code;
    const decoded = ids.find(x => !!PRINTED[Math.floor(x / 16)]);
    const code = decoded ? Math.floor(decoded / 16) : explicit;
    const score = (id: number) => {
      const index = effectIndex(code, id);
      switch (code) {
        case C.longinephila:
          if (index === 2) return this.canMarkForValue() ? 120 : 42;
          if (index === 3) return 85;
          break;
        case C.knight:
          if (index === 2 || index === 3) return this.obs.selectedTarget ? this.levelChange(this.obs.selectedTarget, index === 2 ? 1 : -1) : 0;
          break;
        case C.duper:
          if (index === 1) return this.obs.selectedTarget?.controller === 1 ? 100 : 25;
          if (index === 2) return 55;
          break;
        case C.virtuous:
          if (index === 1) return this.foes.length ? 100 : 0;
          if (index === 2) return 75;
          break;
        case C.albion:
          if (id === 1190 || id === 1153) return id === (this.hint === H.set || this.state.phase === END ? 1153 : 1190) ? 100 : 70;
          break;
      }
      return -Infinity;
    };
    const chosen = ranked(choices, c => score(descOf(c)))[0];
    if (!Number.isFinite(chosen.score) && !(ids.length === 1 && ids[0] > 0))
      this.fail(`unsupported option descriptions ${ids.join(',')}`);
    return this.emit({ value: chosen.item.value }, '选择更适合当前场面的效果分支', code);
  }

  private places() {
    const { places, count: nativeCount = 1 } = this.p;
    if (!places || !int(nativeCount, 0, 7) || Math.max(1, nativeCount) > places.length)
      this.fail('invalid native place count');
    const source = this.source().code;
    const rank = ranked(places, p => {
      const column = this.column(p);
      const col = column >= 0 ? this.foes.find(x => x.location === L.SZ && x.sequence + column === 4) : undefined;
      const outer = [0, 4, 6, 7].includes(p.sequence);
      if (p.location === L.SZ || p.location === PZONE) {
        if (p.controller === 0 && this.obs.impermColumns.has(column))
          return -1000 - Math.abs(p.sequence - 2);
        if (col && !face(col)) return -100 - Math.abs(p.sequence - 2);
        if (source === C.imperm && col) return 25;
        if ((source === C.bufolicula || source === C.triantis) && outer) return 22 - p.sequence / 10;
        return -Number(outer) * 8 - Number(!!col) * 12 - Math.abs(p.sequence - 2);
      }
      return p.sequence >= 5 ? (source === C.ip || source === C.sp ? 17 : -12) : -Math.abs(p.sequence - 2);
    });
    return this.emit({ indices: rank.slice(0, Math.max(1, nativeCount)).map(x => x.index) }, '从原核区域中分配场地', source);
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards || !int(count, 0, 65535) || cards.some(c => !int(c.available, 0, 65535)))
      this.fail('invalid native counter allocation');
    let remaining = count;
    const counts = cards.map(() => 0);
    for (const { item, index } of ranked(cards, c => c.controller === 1 ? 100 : -this.resource(this.detail(c)))) {
      const amount = Math.min(item.available!, remaining);
      counts[index] = amount;
      remaining -= amount;
    }
    if (remaining) this.fail('requested counters are unavailable');
    return this.emit({ counts }, '按可用数量分配原核指定的指示物');
  }

  private declaration() {
    const choices = this.p.choices ?? [], source = this.source().code, count = this.p.count ?? 1;
    if (!int(count, 1, choices.length) || choices.some(c => !int(c.value, 1))) this.fail('invalid native declaration');
    const attribute = this.p.opcode === 141;
    const subject = this.obs.selectedTarget;
    const targets = source === C.mudragon ? this.board.filter(c => c.code !== C.mudragon) :
      this.board.filter(c => !subject || !same(c, subject));
    const score = (choice: Choice) => {
      if (source === C.surprise && subject) return attribute ?
        this.surprise(subject, this.obs.surpriseRace, choice.value) :
        this.surprise(subject, choice.value, this.obs.surpriseAttribute);
      return targets.reduce((n, c) => {
        const matching = !!((attribute ? c.attribute ?? 0 : c.race ?? 0) & choice.value);
        return n + (matching ? (source === C.mudragon && this.threatens(c) ? 100 : 10) +
          Number(BOSSES.has(c.code)) * 12 : 0);
      }, attribute && choice.value === DARK ? 3 : 0);
    };
    const choicesByValue = ranked(choices, score).slice(0, count);
    if (source === C.surprise) {
      if (attribute) this.obs.surpriseAttribute = choicesByValue[0].item.value;
      else this.obs.surpriseRace = choicesByValue[0].item.value;
    }
    return this.emit({ indices: choicesByValue.map(x => x.index) }, '宣言可保护怪兽或补齐融合的属性和种族', source);
  }

  answer(): Decision {
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.menu();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: {
        const code = this.p.code || this.obs.fusionTarget || this.source().code;
        const c = this.p.card ? this.detail(this.p.card) : cardOf(code, L.MZ);
        const mayAttack = this.canBattle && this.attackValue(c) > 0 && this.source().code !== C.instant &&
          !(code === C.lubellion && !this.used(code));
        const position = publicBattlePosition(c, this.cards, mayAttack);
        const value = [position, position === P.ATTACK ? P.DEFENSE : P.ATTACK, 8, 2]
          .find(pos => this.p.choices?.some(x => x.value === pos));
        if (value === undefined) this.fail('missing native positions');
        return this.emit({ value }, '根据战斗与存活收益选择表示形式', code);
      }
      case 21: case 25: {
        if (!this.p.cards?.length) this.fail('missing native order candidates');
        const order = ranked(this.p.cards, c => DRAW_TAX.has(c.code) ? 100 : this.resource(this.detail(c)));
        return this.emit({ indices: order.map(x => x.index) }, '排列公开候选的处理顺序');
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132:
        if (!this.p.choices?.some(x => x.value === 1)) this.fail('missing rock-paper-scissors menu');
        return this.emit({ value: 1 }, '猜拳选择石头');
      case 140: case 141: return this.declaration();
      case 143: {
        const choices = this.p.choices;
        if (!choices?.length || choices.some(c => !/^\d+$/.test(c.label))) this.fail('invalid native number declaration');
        if (choices.length !== 1) this.fail('unrecognized numeric effect');
        return this.emit({ value: choices[0].value }, '提交原核提供的唯一数值');
      }
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class PredaplantPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: PredaplantDeck;
  private readonly variant: Variant;
  private readonly observation = new Observation();
  private decisions = 0;
  private readonly trace: { turn: number; opcode: number; code?: number; reason: string }[] = [];

  constructor(deck: PredaplantDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => int(code, 1, 0x7ffffffe)))) throw new Error('PredaplantPilot: invalid deck');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.variant = this.deck.main.includes(C.garden) ? 'rose' : this.deck.main.includes(C.patchwork) ? 'branded_patchwork' :
      this.deck.main.includes(C.branded) ? 'branded_ocg' : 'pure';
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) || !int(state.turn) ||
        !int(state.turnPlayer, 0, 1) || !int(state.phase, 0, END) || !Array.isArray(state.lp) ||
        state.lp.length !== 2 || !state.lp.every(x => int(x)) || messages !== undefined && !Array.isArray(messages))
      throw new Error('PredaplantPilot: invalid native state');
    const cardList = (cards?: Card[]) => cards === undefined || Array.isArray(cards) && cards.every(validCard);
    const p = state.prompt;
    if (p) {
      if (!int(p.opcode, 1, 255) || p.retry || p.player !== undefined && p.player !== 0 ||
          p.code !== undefined && !int(p.code, 0, 0x7fffffff) ||
          p.description !== undefined && !int(p.description) ||
          ![p.cards, p.selected, p.mandatory].every(cardList) || p.card !== undefined && !validCard(p.card) ||
          p.places !== undefined && (!Array.isArray(p.places) || !p.places.every(validPlace)) ||
          p.choices !== undefined && (!Array.isArray(p.choices) || !p.choices.every(c =>
            c && typeof c.label === 'string' && int(c.value, -1) && (!c.card || validCard(c.card)) &&
            (c.descriptionId === undefined || int(c.descriptionId)))))
        throw new Error('PredaplantPilot: malformed native prompt or RETRY');
    }
    this.observation.observe(state.turn, messages);
    if (!p) return null;
    const view = artworkView(state);
    const decision = this.cardPolicy.answer(view, messages) ??
      new Policy(view, view.prompt!, this.observation, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: state.turn, opcode: p.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const o = this.observation;
    return { program: 'predaplant' as const, variant: this.variant, decisions: this.decisions, turn: Math.max(0, o.turn),
      locks: { plantDragonOnly: o.plantDragonOnly, fusionOnly: o.fusionOnly, synchroOnly: o.synchroOnly,
        handAttributes: o.handLock, drawLocked: o.drawLocked },
      trace: this.trace.map(x => ({ ...x })) };
  }
}
