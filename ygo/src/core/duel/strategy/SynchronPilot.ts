import { calledRevivalTargetInstance, DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax } from './SharedUtilityPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_CODES, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode, SHARED_LOC as LOC,
  SHARED_POS as POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectMovesFromGrave, publicNegationTargetValue,
} from './SharedPublicEffects.ts';
import type { PublicEffect } from './SharedPublicEffects.ts';

export const SYNCHRON_CARDS = {
  convergingWillsDragon: 291414, // 集心龙
  arriveInLight: 365213, // 光来的奇迹
  scheiren: 572850, // 珠泪哀歌族·塞壬人鱼
  oneForOne: 2295440, // 一对一
  gryphonRider: 2563463, // 流离的狮鹫骑手
  riteOfAramesir: 3285551, // 阿拉弥赛亚之仪
  majesticStar: 7841112, // 救世星龙
  jetSynchron: 9742784, // 喷气同调士
  rebornTengu: 10028593, // 轮回天狗
  imperm: 10045474, // 无限泡影
  junkConverter: 11069680, // 废品转换者
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  swiftScarecrow: 18964575, // 速攻稻草人
  quickdrawSynchron: 20932152, // 速攻同调士
  cosmicBlazar: 21123811, // 宇宙耀变龙
  quillboltHedgehog: 23571046, // 螺丝刺猬
  calledBy: 24224830, // 墓穴的指名者
  tripleTacticsTalent: 25311006, // 三战之才
  celestialDoubleStar: 25472513, // 天轮之双星道士
  nibiru: 27204311, // 原始生命态 尼比鲁
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  waterEnchantress: 30680659, // 圣殿的水遣
  accelStardust: 30983281, // 加速同调星尘龙
  onYourMark: 31006879, // 疾走决斗！加速！
  rota: 32807846, // 增援
  fenrir: 32909498, // 俱舍怒威族·芬里尔狼
  dawnDragster: 33158448, // 方程式运动员 电光赛道名将
  shootingQuasar: 35952884, // 流天类星龙
  synchronExplorer: 36643046, // 同调士探索者
  synchroWorld: 36742774, // 同调世界
  cosmicQuasar: 37442336, // 宇宙类星龙
  accelSynchron: 37675907, // 加速同调士
  stardustIllumination: 37750912, // 星尘照射
  stardustSynchron: 37799519, // 星尘同调士
  dracoback: 38745520, // 骑龙 驮龙
  fatefulAdventure: 39568067, // 命运之旅路
  shootingMajestic: 40939228, // 流天救世星龙
  stardustDragon: 44508094, // 星尘龙
  synchroDilemma: 47699948, // 同调两难
  formulaSynchron: 50091196, // 方程式同调士
  crystalWing: 50954680, // 水晶翼同调龙
  doppelwarrior: 53855409, // 二重身战士
  soulCharge: 54447022, // 灵魂补充
  levelEater: 57421866, // 等级偷窃虫
  wheelSynchron: 60283232, // 车轮同调士
  psychicEndPunisher: 60465049, // 念力终结处刑者
  junkWarrior: 60800381, // 废品战士
  synchronCarrier: 62125438, // 同调士运送者
  stardustTrail: 63184227, // 星尘尾迹
  crimsonDragon: 63436931, // 红龙
  junkSynchron: 63977008, // 废品同调士
  stardustCharge: 64880894, // 星尘充能战士
  crossout: 65681983, // 抹杀之指名者
  potOfAvarice: 67169062, // 贪欲之壶
  caligoClawCrow: 67692580, // 乌爪鸦
  shootingRiser: 68431965, // 流星登龙
  diabellstar: 72270339, // 黑魔女 迪亚贝尔斯塔尔
  belle: 73642296, // 屋敷童
  omega: 74586817, // PSY骨架王·Ω
  stardustWarrior: 74892653, // 星尘战士
  junkSpeeder: 77075360, // 废品增速者
  assaultSynchron: 77202120, // 强袭同调士
  herald: 79606837, // 虹光之宣告者
  boostWarrior: 80457744, // 推进战士
  wanted: 80845034, // “罪宝狩猎之恶魔”
  foolishBurial: 81439173, // 愚蠢的埋葬
  foolishBurialAlt: 81439174, // 愚蠢的埋葬
  martialMetalMarcher: 81846453, // 武力军奏
  monsterReborn: 83764718, // 死者苏生
  monsterRebornAlt: 83764719, // 死者苏生
  satelliteWarrior: 84664085, // 卫星战士
  originalSinfulSpoils: 89023486, // 原罪宝-蛇眼
  smallWorld: 89558743, // 小世界现象
  librarian: 90953320, // 科技属 超图书馆员
  stardustXiaolong: 91262474, // 星尘亚龙
  shenshen: 92519087, // 电脑堺狐-仙仙
  tuningware: 92676637, // 调和支援士
  droll: 94145021, // 小丑与锁鸟
  tuning: 96363153, // 调律
  chengying: 96633955, // 相剑大公-承影
  veiler: 97268402, // 效果遮蒙者
  revolutionSynchron: 97682931, // 革命同调士
  synchroOvertake: 99243014, // 同调超车
} as const;

const C = SYNCHRON_CARDS;
const TOKENS = { adventurer: C.riteOfAramesir + 1, doppel: C.doppelwarrior + 1, doppelSecond: C.doppelwarrior + 2,
  synchron: C.synchronCarrier + 1, stardust: C.stardustTrail + 1 };
const MONSTER = 0x1, TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000, DRAGON = 0x2000;
const MAIN1 = 0x04, BATTLE_START = 0x08, BATTLE_END = 0x80, MAIN2 = 0x100, END = 0x200;

// Printed values fill omissions in candidate lists. Live field values, including zero ATK, take precedence.
const PRINTED: Partial<Record<number, readonly [number, number, number, number, number, number]>> = {
  [C.convergingWillsDragon]: [0x1021, 1, 0, 0, 0x2000, 0x10],
  [C.scheiren]: [0x21, 4, 1800, 1300, 0x40, 0x20],
  [C.gryphonRider]: [0x21, 7, 2000, 2800, 0x200, 0x8],
  [C.majesticStar]: [0x2021, 10, 3800, 3000, 0x2000, 0x8],
  [C.jetSynchron]: [0x1021, 1, 500, 0, 0x20, 0x4],
  [C.rebornTengu]: [0x21, 4, 1700, 600, 0x8000, 0x8],
  [C.junkConverter]: [0x21, 2, 400, 200, 0x1, 0x1],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4],
  [C.swiftScarecrow]: [0x21, 1, 0, 0, 0x20, 0x1],
  [C.quickdrawSynchron]: [0x1021, 5, 700, 1400, 0x20, 0x8],
  [C.cosmicBlazar]: [0x2021, 12, 4000, 4000, 0x2000, 0x8],
  [C.quillboltHedgehog]: [0x21, 2, 800, 800, 0x20, 0x1],
  [C.celestialDoubleStar]: [0x3021, 2, 100, 800, 0x4, 0x10],
  [C.nibiru]: [0x21, 11, 3000, 600, 0x100, 0x10],
  [C.disPater]: [0x2021, 10, 3500, 3500, 0x2000, 0x20],
  [C.waterEnchantress]: [0x21, 3, 1500, 1200, 0x2, 0x2],
  [C.accelStardust]: [0x2021, 8, 2500, 2000, 0x2000, 0x8],
  [C.fenrir]: [0x21, 7, 2400, 2400, 0x100000, 0x1],
  [C.dawnDragster]: [0x2021, 7, 0, 2000, 0x20, 0x10],
  [C.shootingQuasar]: [0x2021, 12, 4000, 4000, 0x2000, 0x10],
  [C.synchronExplorer]: [0x21, 2, 0, 700, 0x20, 0x1],
  [C.cosmicQuasar]: [0x2021, 12, 4000, 4000, 0x2000, 0x10],
  [C.accelSynchron]: [0x3021, 5, 500, 2100, 0x20, 0x20],
  [C.stardustSynchron]: [0x1021, 4, 1500, 1000, 0x20, 0x10],
  [C.shootingMajestic]: [0x2021, 11, 4000, 3300, 0x2000, 0x8],
  [C.stardustDragon]: [0x2021, 8, 2500, 2000, 0x2000, 0x8],
  [C.formulaSynchron]: [0x3021, 2, 200, 1500, 0x20, 0x10],
  [C.crystalWing]: [0x2021, 8, 3000, 2500, 0x2000, 0x8],
  [C.doppelwarrior]: [0x21, 2, 800, 800, 0x1, 0x20],
  [C.levelEater]: [0x21, 1, 600, 0, 0x800, 0x20],
  [C.wheelSynchron]: [0x1021, 5, 800, 1000, 0x20, 0x10],
  [C.psychicEndPunisher]: [0x2021, 11, 3500, 3500, 0x100000, 0x10],
  [C.junkWarrior]: [0x2021, 5, 2300, 1300, 0x1, 0x20],
  [C.synchronCarrier]: [0x21, 2, 0, 1000, 0x20, 0x1],
  [C.stardustTrail]: [0x21, 4, 500, 2000, 0x2000, 0x10],
  [C.crimsonDragon]: [0x2021, 12, 0, 0, 0x2000, 0x10],
  [C.junkSynchron]: [0x1021, 3, 1300, 500, 0x1, 0x20],
  [C.stardustCharge]: [0x2021, 6, 2000, 1300, 0x1, 0x8],
  [C.caligoClawCrow]: [0x21, 2, 900, 600, 0x200, 0x20],
  [C.shootingRiser]: [0x3021, 7, 2100, 1700, 0x2000, 0x10],
  [C.diabellstar]: [0x21, 7, 2500, 2000, 0x2, 0x20],
  [C.belle]: [0x1021, 3, 0, 1800, 0x10, 0x1],
  [C.omega]: [0x2021, 8, 2800, 2200, 0x100000, 0x10],
  [C.stardustWarrior]: [0x2021, 10, 3000, 2500, 0x1, 0x8],
  [C.junkSpeeder]: [0x2021, 5, 1800, 1000, 0x1, 0x8],
  [C.assaultSynchron]: [0x1021, 2, 700, 0, 0x20, 0x20],
  [C.herald]: [0x2021, 4, 600, 1000, 0x4, 0x10],
  [C.boostWarrior]: [0x21, 1, 300, 200, 0x1, 0x4],
  [C.martialMetalMarcher]: [0x3021, 3, 500, 2200, 0x20, 0x8],
  [C.satelliteWarrior]: [0x2021, 10, 2500, 2000, 0x1, 0x20],
  [C.librarian]: [0x2021, 5, 2400, 1800, 0x2, 0x20],
  [C.stardustXiaolong]: [0x21, 1, 0, 0, 0x2000, 0x10],
  [C.shenshen]: [0x2021, 9, 2800, 2400, 0x100000, 0x8],
  [C.tuningware]: [0x21, 1, 100, 300, 0x20, 0x10],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8],
  [C.chengying]: [0x2021, 10, 3000, 3000, 0x800000, 0x2],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10],
  [C.revolutionSynchron]: [0x1021, 3, 900, 1400, 0x20, 0x1],
  [TOKENS.adventurer]: [MONSTER | TOKEN, 4, 2000, 2000, 0x4, 0x1],
  [TOKENS.doppel]: [MONSTER | TOKEN, 1, 400, 400, 0x1, 0x20],
  [TOKENS.doppelSecond]: [MONSTER | TOKEN, 1, 400, 400, 0x1, 0x20],
  [TOKENS.synchron]: [MONSTER | TOKEN, 2, 1000, 0, 0x20, 0x1],
  [TOKENS.stardust]: [MONSTER | TOKEN, 1, 0, 0, DRAGON, 0x10],
};

export interface SynchronDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

interface Card extends GuardrailCard {
  race?: number;
  attribute?: number;
  baseDefense?: number;
  status?: number;
  description?: string | number;
  direct?: boolean;
  forced?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
}

interface Choice {
  value: number;
  label: string;
  card?: Card | null;
  descriptionId?: number;
}

type Place = Pick<Card, 'controller' | 'location' | 'sequence'>;

interface Prompt extends Omit<GuardrailPrompt, 'card'> {
  card?: Card | null;
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  announceCards?: Card[];
  filters?: number[];
  mode?: number;
  target?: number;
  count?: number;
  forced?: boolean;
  hint?: string;
}

interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: readonly Card[];
  prompt?: Prompt | null;
}

interface Decision {
  answer: { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
  reason: string;
  code?: number;
}

type ChainLink = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { targets: Place[] };
type Source = { code: number; desc: number; card?: Card };
type Kind = 'normal' | 'special' | 'activate' | 'attack' | 'battle' | 'main2' | 'end' | 'set' | 'pass' | 'other';

const SYNCHRON_TUNERS = new Set<number>([
  C.jetSynchron, C.assaultSynchron, C.junkSynchron, C.revolutionSynchron, C.stardustSynchron,
  C.wheelSynchron, C.quickdrawSynchron, C.accelSynchron, C.formulaSynchron,
]);
const synchronMonster = (c: Card) => SYNCHRON_TUNERS.has(c.code) ||
  c.code === C.synchronCarrier || c.code === C.synchronExplorer;
const BOSSES = new Set<number>([
  C.cosmicBlazar, C.shootingQuasar, C.cosmicQuasar, C.shootingMajestic, C.majesticStar, C.crystalWing,
  C.herald, C.disPater, C.chengying, C.psychicEndPunisher, C.stardustWarrior, C.dawnDragster, C.shenshen,
  C.fenrir, C.gryphonRider,
]);
const REFLECTORS = new Set([...REFLECT_DAMAGE_MONSTERS, 6327734, 18377261, 54862960, 57566760,
  75771170, 81260679, 11161666, 80453041, 47172959]);
const YUBEL_GUARDIAN = 47172959;
const PAIN_TARGETS = new Set([78371393, 4779091, 31764700, 90829280, 80453041, YUBEL_GUARDIAN]);
const EQUIP_REFLECTORS = new Set([6327734, 18377261, 54862960]);
const STARDUST_ATTACK_FUEL = new Set<number>([C.stardustDragon, C.accelStardust, C.majesticStar, C.shootingMajestic]);
const NIGHTMARE_PAIN = 65261141;
const ATTACK_REPLAY = 30, DIRECT_ATTACK = 31, NORMAL_SUMMON_OPTION = 1, ATTACK_TARGET_HINT = 549;
const NON_MATERIAL_TOGGLES = new Set<number>([
  C.junkSpeeder, C.celestialDoubleStar, C.soulCharge, C.satelliteWarrior, C.cosmicQuasar, C.stardustSynchron,
  C.psychicEndPunisher, C.chengying, C.potOfAvarice, C.stardustXiaolong,
]);
const NO_FUSION_SOURCES = new Set<number>();
const STARDUST_MONSTERS = new Set<number>([
  C.stardustSynchron, C.stardustTrail, C.stardustXiaolong, C.stardustDragon, C.stardustCharge,
  C.stardustWarrior, C.accelStardust,
]);
const NEGATION_TARGETS = new Set<number>([C.imperm, C.veiler, C.shootingMajestic, C.majesticStar, C.cosmicQuasar]);
const BOARD_REMOVAL = new Map<number, RemovalMode>([
  [C.fenrir, 'banish'], [C.psychicEndPunisher, 'banish'], [C.chengying, 'banish'],
  [C.dracoback, 'return'], [C.satelliteWarrior, 'destroy'],
]);
const RESOLUTION_SYNCHRO_LOCKS = new Set<number>([C.stardustSynchron, C.wheelSynchron, C.celestialDoubleStar]);
const UNSAFE = -Infinity;

const id = (code: number, index: number) => code * 16 + index;
const integer = (n: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const validPlace = (c: Place) => !!c && integer(c.controller, 0, 1)
  && integer(c.location, 0, 255) && integer(c.sequence, 0, 255);
const validCard = (c: Card) => validPlace(c) && integer(c.code, 0, 0x7fffffff);
const sameSlot = (a: Place, b: Place) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? POS.ATTACK) & POS.FACE_UP);
const type = (c: Card) => c.type ?? PRINTED[c.code]?.[0] ?? 0;
const level = (c: Card) => (c.level ?? PRINTED[c.code]?.[1] ?? 0) & 0xff;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack
  ?? (c.code === C.dawnDragster ? level(c) * 300 : PRINTED[c.code]?.[2] ?? 0));
const defense = (c: Card) => Math.max(0, c.defense ?? c.baseDefense ?? PRINTED[c.code]?.[3] ?? 0);
const race = (c: Card) => c.race ?? PRINTED[c.code]?.[4] ?? 0;
const attribute = (c: Card) => c.attribute ?? PRINTED[c.code]?.[5] ?? 0;
const tuner = (c: Card) => !!(type(c) & TUNER);
const synchro = (c: Card) => !!(type(c) & SYNCHRO);
const token = (c: Card) => !!(type(c) & TOKEN);
const disabled = (c: Card) => c.disabled ?? !!((c.status ?? 0) & 1);
const boss = (c: GuardrailCard) => BOSSES.has(c.code);
const textDescription = (choice: Choice) =>
  choice.descriptionId ?? (typeof choice.card?.description === 'number' ? choice.card.description
    : /^\d+$/.test(choice.label) ? artworkDescription(Number(choice.label)) : 0);
const printed = (code: number, location: number = LOC.MZ): Card =>
  ({ code, controller: 0, location, sequence: 0, position: POS.ATTACK });
const publicCard = (c: Card) => ({ ...c, position: c.position ?? POS.ATTACK,
  type: type(c), attack: attack(c), defense: defense(c), level: level(c), race: race(c), attribute: attribute(c) });

function kind(choice: Choice): Kind {
  const label = choice.label;
  if (choice.value === -1) return 'pass';
  if (label.includes('结束回合')) return 'end';
  if (label.includes('战斗阶段')) return 'battle';
  if (/主要阶段\s*2/.test(label)) return 'main2';
  if (label.startsWith('攻击') || label.startsWith('直接攻击')) return 'attack';
  if (label.includes('通常召唤')) return 'normal';
  if (label.includes('特殊召唤')) return 'special';
  if (label.includes('发动')) return 'activate';
  if (/覆盖魔法|盖放魔法/.test(label)) return 'set';
  return 'other';
}

function ranked<T>(items: readonly T[], score: (item: T) => number) {
  return items.map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function publicLink(link: ChainLink): PublicEffect {
  return { card: link.code, effect: Math.max(0, link.desc - link.code * 16), description: link.desc,
    location: link.location, owner: link.controller, sequence: link.sequence, key: String(link.chainIndex), targets: link.targets };
}

class Observation {
  turn = -1;
  processed = 0;
  chain: ChainLink[] = [];
  resolving?: ChainLink;
  building?: ChainLink;
  calledTarget?: Place & { code: number };
  negated = new Set<number>();
  locks = new Set<number>();
  used = new Set<string>();
  normalSlots: Card[] = [];
  intent?: Source;
  attacker?: Card;
  attackSlot?: Place;
  attackTarget?: Place;
  attackInProgress = false;
  attacksMade = new Map<number, number>();
  selectionHint?: number;
  deckTop?: number;
  normalEffect = false;
  enemyTaxes = new Set<number>();
  ownTaxes = new Set<number>();
  revolutionRevived = false;
  impermColumns = new Set<number>();
  private setColumns = new Set<number>();
  private handColumns = new Set<number>();
  private impermLinks = new Map<number, number>();
  assaultOnField = false;
  assaultSpecialSummoned = false;
  synchroTarget = 0;
  rejectedSummons = new Set<string>();
  picked?: Card;
  bridge?: Card;
  crimsonLevel?: number;

  private newTurn(turn: number) {
    this.turn = turn;
    this.chain = [];
    this.resolving = this.building = undefined;
    this.calledTarget = undefined;
    this.negated.clear();
    this.locks.clear();
    this.used.clear();
    this.rejectedSummons.clear();
    this.normalSlots = [];
    this.normalEffect = false;
    this.enemyTaxes.clear();
    this.ownTaxes.clear();
    this.impermColumns.clear();
    this.impermLinks.clear();
    this.attacker = undefined;
    this.attackSlot = undefined;
    this.attackTarget = undefined;
    this.attackInProgress = false;
    this.attacksMade.clear();
    this.selectionHint = undefined;
    this.start();
  }

  observe(turn: number, history: readonly NativeMessage[], cards: readonly Card[]) {
    // The CLI supplies cumulative history, including messages between prompts.
    if (history.length && history.length < this.processed) throw new Error('SynchronPilot: native history was truncated');
    const messages = artworkMessages(history.slice(this.processed));
    const turnChanges = messages.filter(msg => msg.opcode === 40).length;
    if (this.turn < 0 || !turnChanges && this.turn !== turn) this.newTurn(Math.max(0, turn - turnChanges));
    for (const message of messages) {
      if (message.opcode === 60 || message.opcode === 62 || message.opcode === 50) this.observeSlot(message);
      const byte = (offset: number) => Number.parseInt(message.raw.slice(offset * 2, offset * 2 + 2), 16);
      const address = (offset: number): Place => ({
        controller: byte(offset), location: byte(offset + 1), sequence: byte(offset + 2),
      });
      if (message.opcode === 30 && message.raw.startsWith('1e0001') && message.raw.length === 20) {
        const bytes = message.raw.slice(6, 14).match(/../g) ?? [];
        this.deckTop = artworkCode(Number.parseInt(bytes.reverse().join(''), 16));
      } else if ((message.opcode === 32 || message.opcode === 90) && message.raw.slice(2, 4) === '00' ||
        message.opcode === 37) this.deckTop = undefined;
      if (message.opcode === 110 && message.raw.length === 18) {
        const attacker = address(1);
        if (attacker.controller === 0 && !(this.attackInProgress && this.attackSlot && sameSlot(attacker, this.attackSlot)))
          this.attacksMade.set(attacker.sequence, (this.attacksMade.get(attacker.sequence) ?? 0) + 1);
        this.attackSlot = attacker;
        this.attackTarget = address(5);
        this.attackInProgress = true;
      } else if (message.opcode === 114) {
        this.attackSlot = this.attackTarget = this.attacker = undefined;
        this.attackInProgress = false;
      }
      if (message.opcode === 2 && message.raw.length === 14 && message.raw.startsWith('020300')) {
        const payload = message.raw.slice(6).match(/../g) ?? [];
        this.selectionHint = Number.parseInt(payload.reverse().join(''), 16);
      }
      if (message.opcode === 71) this.building = undefined;
      if (message.opcode === 83 && message.raw.length === (2 + 4 * byte(1)) * 2) {
        const link = this.resolving ?? this.building;
        if (link) for (let i = 0; i < byte(1); i++) link.targets.push(address(2 + i * 4));
      }
      if (message.opcode === 50 && message.raw.length >= 34) {
        const from = address(5), to = address(9);
        if (from.controller === 0 && from.location === LOC.MZ && !sameSlot(from, to)) {
          const spent = this.attacksMade.get(from.sequence);
          this.attacksMade.delete(from.sequence);
          if (spent !== undefined && to.controller === 0 && to.location === LOC.MZ) this.attacksMade.set(to.sequence, spent);
        }
        if (byte(5) === 1 && byte(6) === LOC.SZ && (byte(9) !== 1 || byte(10) !== LOC.SZ || byte(7) !== byte(11))) {
          this.setColumns.delete(byte(7));
          this.handColumns.delete(byte(7));
        }
        if (byte(9) === 1 && byte(10) === LOC.SZ) {
          if (byte(12) & 10) this.setColumns.add(byte(11));
          else if (byte(6) === LOC.HAND) this.handColumns.add(byte(11));
        }
      }
      if (message.opcode === 2 && byte(1) === 11 && this.resolving?.controller === 1 &&
        this.resolving.code === C.imperm && this.resolving.location === LOC.SZ && this.resolving.sequence < 5 &&
        byte(4) === 1 << this.resolving.sequence && !byte(3) && !byte(5) && !byte(6))
        this.impermLinks.set(this.resolving.chainIndex, 4 - this.resolving.sequence);
      for (const event of parseNativeMessages([message])) {
        if (event.kind === 'new_turn') this.newTurn(this.turn + 1);
        else if (event.kind === 'chaining') this.observeEvent({ ...event, targets: [], sequence: byte(11) }, message.opcode);
        else this.observeEvent(event, message.opcode);
      }
    }
    if (this.turn !== turn) this.newTurn(turn);
    for (const c of cards) if (c.controller === 1 && c.location === LOC.SZ && !face(c) && c.sequence < 5)
      this.setColumns.add(c.sequence);
    if (history.length) this.processed = history.length;
  }

  private observeSlot(message: NativeMessage) {
    const { raw, opcode } = message;
    const byte = (offset: number) => Number.parseInt(raw.slice(offset * 2, offset * 2 + 2), 16);
    if (raw.length < (opcode === 50 ? 34 : 18)) return;
    const previous = { controller: byte(5), location: byte(6), sequence: byte(7) };
    this.normalSlots = this.normalSlots.filter(c => !sameSlot(c, previous));
    if (opcode !== 60 || previous.controller !== 0) return;
    const code = (byte(1) | byte(2) << 8 | byte(3) << 16 | byte(4) << 24) >>> 0;
    this.normalSlots.push({ code, ...previous });
  }

  private observeEvent(event: Exclude<ParsedNativeEvent, { kind: 'chaining' }> | ChainLink, opcode: number) {
    switch (event.kind) {
      case 'chaining':
        this.chain.push(event);
        this.building = event;
        if (event.controller === 1 && event.location === LOC.SZ) {
          const fromSet = this.setColumns.delete(event.sequence);
          if (!this.handColumns.delete(event.sequence) && fromSet && event.code === C.imperm && event.sequence < 5)
            this.impermLinks.set(event.chainIndex, 4 - event.sequence);
        }
        if (event.controller === 0) {
          this.activated(event.code, event.desc, event.location);
          if (event.location === LOC.MZ && this.normalSlots.some(c => c.code === event.code && sameSlot(c, event)))
            this.normalEffect = true;
        }
        break;
      case 'chain_solving':
        this.resolving = this.chain.find(c => c.chainIndex === event.chainIndex);
        this.building = undefined;
        break;
      case 'chain_solved':
        if (!this.negated.has(event.chainIndex)) {
          const link = this.chain.find(c => c.chainIndex === event.chainIndex);
          if (link && isDrawTax(link.code)) (link.controller === 1 ? this.enemyTaxes : this.ownTaxes).add(link.code);
          if (link?.controller === 0 && link.code === C.revolutionSynchron && link.location === LOC.GY)
            this.revolutionRevived = true;
          const column = this.impermLinks.get(event.chainIndex);
          if (column !== undefined) this.impermColumns.add(column);
        }
        if (this.resolving?.chainIndex === event.chainIndex) this.resolving = undefined;
        break;
      case 'chain_negated': {
        this.negated.add(event.chainIndex);
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (link?.controller === 0) {
          if (opcode === 75 || RESOLUTION_SYNCHRO_LOCKS.has(link.code)) this.locks.delete(link.code);
          if (opcode === 75 && link.code === C.assaultSynchron && link.location === LOC.HAND) this.assaultSpecialSummoned = false;
        }
        break;
      }
      case 'chain_end':
        this.chain = [];
        this.resolving = this.building = undefined;
        this.calledTarget = undefined;
        this.negated.clear();
        this.impermLinks.clear();
        this.start();
        break;
      case 'move':
        if (event.prevController === 0 && event.prevLocation === LOC.DECK && event.code === this.deckTop)
          this.deckTop = undefined;
        if (event.newController === 0 && event.newLocation === LOC.DECK && event.prevLocation === LOC.HAND &&
          this.resolving?.controller === 0 && this.resolving.code === C.arriveInLight) this.deckTop = event.code;
        break;
    }
  }

  start(source?: Source) {
    this.intent = source;
    this.picked = undefined;
    this.bridge = undefined;
    this.crimsonLevel = undefined;
    this.synchroTarget = source?.card?.location === LOC.EXTRA ? source.code : 0;
  }

  activated(code: number, desc: number, location?: number) {
    this.used.add(`${code}:${desc}`);
    if (code === C.assaultSynchron && location === LOC.HAND) this.assaultSpecialSummoned = true;
    if ((code === C.junkSynchron || code === C.synchronExplorer) && location === LOC.MZ) this.normalEffect = true;
    if ((code === C.junkSpeeder && desc !== id(code, 1)) || code === C.synchroOvertake
      || (code === C.stardustSynchron && (desc === id(code, 0) || location === LOC.GY || location === LOC.HAND))
      || (code === C.wheelSynchron && desc === id(code, 0)) || code === C.celestialDoubleStar
      || code === C.riteOfAramesir) this.locks.add(code);
  }
}

function levelValues(c: Card): number[] {
  if (c.parameter === undefined) return c.code === C.tuningware ? [level(c), 2] : [level(c)];
  const param = c.parameter >>> 0;
  if (param & 0x80000000) return [param & 0x7fffffff];
  const low = param & 0xffff;
  const high = param >>> 16;
  return high && low !== high ? [low, high] : [low];
}

/** The core owns legality. These material groups are used to rank its legal offers. */
function* synchroGroups(code: number, cards: readonly Card[], required: readonly Card[] = []): Generator<Card[]> {
  const valid = cards.filter(c => !boss(c) && level(c) > 0 && (c.location === LOC.HAND || face(c)));
  const requiredMask = (1 << required.length) - 1;
  const mask = (c: Card) => required.reduce((bits, card, i) =>
    sameSlot(card, c) ? bits | (1 << i) : bits, 0);
  const goal = PRINTED[code]?.[1] ?? 0;
  if (!goal) return;
  const dragonSevenOrEight = race(printed(code)) === DRAGON && (goal === 7 || goal === 8);
  const allSynchro = code === C.cosmicBlazar || code === C.shootingQuasar || code === C.cosmicQuasar;
  const nonTuners = valid.filter(c => c.location !== LOC.HAND && (!tuner(c) || c.code === C.wheelSynchron)
    && (!allSynchro || synchro(c)));
  const starters = valid.filter(c => tuner(c) &&
    (c.location !== LOC.HAND || c.code === C.revolutionSynchron && dragonSevenOrEight) &&
    (c.code !== C.convergingWillsDragon || code === C.shootingMajestic || code === C.majesticStar) &&
    (c.code !== C.quickdrawSynchron || code === C.junkSpeeder || code === C.junkWarrior) &&
    (code !== C.junkSpeeder || SYNCHRON_TUNERS.has(c.code)) &&
    (code !== C.junkWarrior || c.code === C.junkSynchron || c.code === C.quickdrawSynchron) &&
    (code !== C.shootingMajestic && code !== C.majesticStar || c.code === C.convergingWillsDragon) &&
    (!(allSynchro || code === C.satelliteWarrior || code === C.stardustWarrior) || synchro(c) || code === C.satelliteWarrior));
  const seen = new Set<string>();
  for (const start of starters) {
    function* match(i: number, total: number, materials: Card[], special: boolean, included: number): Generator<Card[]> {
      if (total === goal) {
        if (included !== requiredMask || !special) return;
        const count = materials.length - 1;
        if (code === C.majesticStar ? count !== 2 : count < (allSynchro ? 2 : 1)) return;
        const key = materials.map(c => cards.indexOf(c)).sort((a, b) => a - b).join(',');
        if (!seen.has(key)) {
          seen.add(key);
          yield materials;
        }
        return;
      }
      if (total > goal || i === nonTuners.length) return;
      const c = nonTuners[i];
      const meets = code === C.crystalWing || code === C.satelliteWarrior || code === C.stardustWarrior ? synchro(c)
        : code === C.disPater ? race(c) === DRAGON : code === C.shootingMajestic ? synchro(c) && race(c) === DRAGON
        : code === C.majesticStar ? c.code === C.stardustDragon : true;
      yield* match(i + 1, total, materials, special, included);
      if (c === start || !meets && (code === C.disPater || code === C.crystalWing ||
        code === C.stardustWarrior || code === C.satelliteWarrior)) return;
      for (const lv of levelValues(c))
        yield* match(i + 1, total + lv, [...materials, c], special || meets, included | mask(c));
    }
    for (const lv of levelValues(start)) yield* match(0, lv, [start], false, mask(start));
  }
}

const synchroRecipe = (code: number, cards: readonly Card[], required: readonly Card[] = []) =>
  !synchroGroups(code, cards, required).next().done;

interface SynchroPosition {
  field: Card[];
  grave: Card[];
  hand: Card[];
  extra: number[];
  triggers: ReadonlySet<number>;
}

class Policy {
  private readonly choices: readonly Choice[];
  private readonly pool: readonly Card[];
  private readonly selected: readonly Card[];
  private readonly own: Card[];
  private readonly hand: Card[];
  private readonly field: Card[];
  private readonly grave: Card[];
  private readonly foes: Card[];
  private readonly enemies: Card[];
  private readonly enemyGrave: Card[];
  private readonly ownTurn: boolean;
  private readonly battlePhase: boolean;
  private readonly free: number;
  private readonly enemyEffect?: PublicEffect;
  private readonly source: Source;
  private readonly routes = new Map<string, number>();

  constructor(private readonly s: State, private readonly p: Prompt, private readonly obs: Observation,
    private readonly deck: SynchronDeck) {
    this.choices = p.choices ?? [];
    this.pool = (p.cards ?? []).map(c => this.detail(c));
    this.selected = (p.selected ?? []).map(c => this.detail(c));
    this.own = s.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === LOC.HAND);
    this.field = this.own.filter(c => c.location === LOC.MZ);
    this.grave = this.own.filter(c => c.location === LOC.GY);
    this.enemies = s.cards.filter(c => c.controller === 1 && (c.location === LOC.MZ || c.location === LOC.SZ));
    this.foes = this.enemies.filter(c => c.location === LOC.MZ);
    this.enemyGrave = s.cards.filter(c => c.controller === 1 && c.location === LOC.GY);
    this.ownTurn = s.turnPlayer === 0;
    this.battlePhase = s.phase >= BATTLE_START && s.phase <= BATTLE_END;
    this.free = 5 - this.field.filter(c => c.sequence < 5).length;
    const enemy = [...obs.chain].reverse().find(c => c.controller === 1 && !obs.negated.has(c.chainIndex));
    this.enemyEffect = enemy && publicLink(enemy);
    const explicit = resolvePromptCardCode({ ...p, card: p.card ?? undefined });
    const link = obs.resolving ?? obs.chain.at(-1);
    const current = obs.intent;
    const inferred = link && (obs.resolving || !current || link.code === current.code) ? link : current;
    const fromDescription = Math.floor((p.description ?? 0) / 16);
    const code = explicit || (this.deck.main.includes(fromDescription) || this.deck.extra.includes(fromDescription) ||
      Object.values<number>(C).includes(fromDescription) ? fromDescription : 0) || inferred?.code || 0;
    this.source = { code, desc: p.description ?? (inferred?.code === code ? inferred.desc : 0) ?? 0,
      card: p.card ?? (current?.code === code ? current.card : undefined) };
  }

  private detail(c: Card): Card {
    const live = this.s.cards.find(other => c.code === other.code && sameSlot(c, other));
    return live ? { ...c, ...live, parameter: c.parameter, tribute: c.tribute, available: c.available,
      direct: c.direct ?? live.direct, forced: c.forced ?? live.forced } : c;
  }

  private fail(reason: string): never {
    throw new Error(`SynchronPilot opcode ${this.p.opcode}: ${reason}`);
  }

  private emit(answer: Decision['answer'], reason: string, code?: number): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  private extra(): number[] {
    const visible = this.own.filter(c => c.location === LOC.EXTRA && c.code);
    if (visible.length) return [...new Set(visible.map(c => c.code))];
    return [...new Set(this.deck.extra.filter(code =>
      this.own.filter(c => c.code === code && c.location !== LOC.EXTRA).length <
      this.deck.extra.filter(id => id === code).length))];
  }

  private inDeck(code: number): number {
    const copies = this.deck.main.filter(x => x === code).length;
    const visible = this.own.filter(c => c.code === code && c.location !== LOC.DECK && c.location !== LOC.EXTRA).length;
    const shown = this.own.filter(c => c.code === code && c.location === LOC.DECK).length;
    return Math.max(shown, copies - visible);
  }

  private hasHand(code: number): boolean { return this.hand.some(c => c.code === code); }
  private hasField(code: number): boolean { return this.field.some(c => c.code === code && face(c)); }

  private canSpendBody(c: Card): boolean {
    if (c.controller !== 0 || c.location !== LOC.MZ || boss(c)) return false;
    if (c.code === TOKENS.adventurer) return !this.keepAdventurerToken();
    if (c.code === C.stardustDragon && face(c) && !disabled(c)) return false;
    return c.code !== C.crimsonDragon || !face(c) || disabled(c) ||
      !this.s.cards.some(x => x.location === LOC.MZ && this.crimsonAnchor(x) > 0);
  }

  private canSpendBackrow(c: Card): boolean {
    return c.controller === 0 && c.location === LOC.SZ && c.code !== 0 &&
      ![C.imperm, C.calledBy, C.crossout, C.arriveInLight, C.synchroWorld].some(code => code === c.code) &&
      (c.code !== C.fatefulAdventure || !this.keepAdventurerToken() || this.hasField(C.gryphonRider));
  }

  private keepAdventurerToken(): boolean {
    return this.hasField(C.gryphonRider) || this.hasHand(C.gryphonRider) ||
      this.inDeck(C.gryphonRider) > 0 && this.own.some(c => c.location === LOC.SZ &&
        c.code === C.fatefulAdventure && face(c) && !disabled(c)) &&
      (!this.obs.used.has(`${C.fatefulAdventure}:${id(C.fatefulAdventure, 0)}`) ||
        this.obs.chain.some(c => c.controller === 0 && c.code === C.fatefulAdventure &&
          c.desc === id(c.code, 0) && !this.obs.negated.has(c.chainIndex)));
  }

  private opensMainZone(c: Card): boolean {
    return this.free > 0 || c.location === LOC.MZ && c.sequence < 5;
  }

  private canSendToGraveAsCost(c: Card): boolean {
    if (token(c)) return false;
    return !this.s.cards.some(x => x.location === LOC.MZ && face(x) && !disabled(x) &&
      (c.location === LOC.MZ || c.location === LOC.SZ ? x.code === C.shenshen :
        x.code === C.herald && !!(type(c) & MONSTER)));
  }

  private dilemmaDestroyTarget(c: Card, source: Card): boolean {
    return c.controller === 0 && !sameSlot(c, source) && this.opensMainZone(c) &&
      (this.canSpendBody(c) || this.canSpendBackrow(c)) &&
      [...this.hand, ...this.grave].some(x => x.code !== c.code && synchronMonster(x) &&
        (x.location === LOC.HAND || !synchro(x) || !!((x.status ?? 0) & 0x8)));
  }

  private dilemmaSendCost(c: Card): boolean {
    return synchronMonster(c) && this.opensMainZone(c) && this.canSendToGraveAsCost(c) &&
      (c.location === LOC.HAND || this.canSpendBody(c) && face(c)) &&
      this.hand.some(x => !sameSlot(x, c) && !!(type(x) & MONSTER) && !GENERIC_HANDTRAPS.has(x.code));
  }

  private canReleaseForStardust(c: Card): boolean {
    return c.code !== C.levelEater && this.canSpendBody(c) && this.opensMainZone(c);
  }

  private stardustTributeFollowup(cost: Card): number {
    const remaining = this.field.filter(x => !sameSlot(x, cost));
    const board = this.deploy(remaining, printed(C.stardustSynchron));
    if (!board) return 0;
    const follows = [...this.hand, ...this.grave].filter(x => x.code === C.stardustTrail);
    if (cost.code === C.quillboltHedgehog && this.canSendToGraveAsCost(cost)) follows.push(cost);
    return Math.max(this.continuation(board), ...follows.map(x => {
      const extended = this.deploy(board, x);
      return extended ? this.continuation(extended) : 0;
    }));
  }

  private get adventurer() { return this.hasField(TOKENS.adventurer); }
  private get riteLocked() { return this.obs.locks.has(C.riteOfAramesir); }
  private get normalStarterReserved() {
    return !this.riteLocked && (
      this.hasHand(C.junkSynchron) && this.grave.some(c => level(c) === 2 && !tuner(c)) ||
      this.hasHand(C.synchronExplorer) && this.grave.some(c => SYNCHRON_TUNERS.has(c.code) && level(c) === 3) ||
      this.hasHand(C.junkConverter) && this.hand.some(tuner) &&
        (this.hasHand(C.junkSynchron) || this.inDeck(C.junkSynchron) > 0)
    );
  }

  private deckTuners(): Card[] {
    return [...SYNCHRON_TUNERS].filter(code => this.inDeck(code) > 0)
      .map((code, sequence) => ({ ...printed(code), sequence, position: POS.DEFENSE }));
  }

  private turnOneBoard(c: number): number {
    switch (c) {
      case C.cosmicBlazar: return 194;
      case C.shootingQuasar: return 186;
      case C.shootingMajestic: return 184;
      case C.cosmicQuasar: return 180;
      case C.crystalWing: return 166;
      case C.herald: return 161;
      case C.disPater: return this.s.cards.some(x => x.location === LOC.BANISHED) ? 169 : 144;
      case C.dawnDragster: return 155;
      case C.stardustWarrior: case C.majesticStar: return 148;
      case C.chengying: return 146;
      case C.shenshen: return 135;
      case C.stardustDragon: return 124;
      case C.omega: return 120;
      case C.psychicEndPunisher: return 112;
      default: return 0;
    }
  }

  private finishScore(code: number): number {
    if (!this.ownTurn || this.enemies.length) {
      if (code === C.satelliteWarrior)
        return this.enemies.length && this.grave.some(synchro) ? 195 : this.enemies.length ? 172 : 108;
      if (code === C.psychicEndPunisher)
        return this.enemies.length || (this.s.lp[1] ?? 8000) - (this.s.lp[0] ?? 8000) >= 1500 ? 202 : 156;
      if (code === C.chengying && this.enemies.length && this.enemyGrave.length &&
          (this.hand.some(x => x.code === C.assaultSynchron) || this.grave.some(x => x.code === C.jetSynchron))) return 181;
    }
    return this.turnOneBoard(code);
  }

  private crimsonScore(code: number): number {
    if (code === C.cosmicBlazar) return 220;
    if (code === C.shootingQuasar) return 210;
    if (code === C.shootingMajestic) return 205;
    if (code === C.majesticStar && this.ownTurn) return 69;
    return this.finishScore(code);
  }

  private crimsonRewards(c: Card, extra = this.extra()): number[] {
    if (!face(c) || c.code === C.crimsonDragon || !synchro(c) || level(c) < 7) return [];
    return extra.filter(code => code !== C.crimsonDragon && code !== c.code && code !== C.cosmicQuasar
      && (code !== C.shootingMajestic || level(c) === 11)
      && race(printed(code)) === DRAGON && level(printed(code)) === level(c));
  }

  private crimsonAnchor(c: Card): number {
    const rewards = this.crimsonRewards(c);
    if (!rewards.length) return UNSAFE;
    return 50 * Number(level(c) === 12 && race(c) === DRAGON) + 25 * Number(level(c) === 12)
      + Math.max(...rewards.map(code => this.crimsonScore(code)));
  }

  private continuation(cards: readonly Card[]): number {
    return Math.max(0, ...this.extra().filter(code => synchroRecipe(code, cards)).map(code => {
      if (code === C.junkSpeeder && !this.obs.used.has(`${code}:${id(code, 0)}`) && this.deckTuners().length) return 235;
      if (code === C.accelStardust) return 205;
      if (code === C.crimsonDragon) return cards.some(c => this.crimsonAnchor(c) > 0) ? 223 : 135;
      if (code === C.martialMetalMarcher || code === C.celestialDoubleStar) return 155;
      return this.finishScore(code) || 105;
    }));
  }

  private synchroPosition(): SynchroPosition {
    return { field: this.field, grave: this.grave, hand: this.hand, extra: this.extra(), triggers: new Set() };
  }

  private deploy(board: Card[], c: Card, fromExtra = false): Card[] | undefined {
    const opponentExtra = this.foes.find(x => x.sequence >= 5)?.sequence;
    const extra = [5, 6].filter(i => !board.some(x => x.sequence >= 5) &&
      (opponentExtra === undefined || i !== 11 - opponentExtra));
    const main = [0, 1, 2, 3, 4];
    const zone = (fromExtra ? [...extra, ...main] : main).find(i => !board.some(x => x.sequence === i));
    return zone === undefined ? undefined : [...board, { ...this.asBody(c), sequence: zone }];
  }

  private boardValue(position: SynchroPosition): number {
    const values = position.field.filter(c => face(c) && !disabled(c)).map(c => {
      if (c.code === C.crimsonDragon) {
        const anchors = [...position.field, ...this.foes];
        return Math.max(0, ...anchors.flatMap(anchor => this.crimsonRewards(anchor, position.extra))
          .map(code => this.interruptionValue(code) - 8));
      }
      if (c.code === C.gryphonRider && !position.field.some(x => x.code === TOKENS.adventurer)) return 12;
      return this.interruptionValue(c.code);
    }).sort((a, b) => b - a);
    return values.reduce((sum, value, i) => sum + value * (i === 0 ? 1 : i === 1 ? 0.87 : 0.7), 0);
  }

  private interruptionValue(code: number): number {
    switch (code) {
      case C.cosmicBlazar: return 152;
      case C.shootingQuasar: case C.shootingMajestic: case C.majesticStar: return 138;
      case C.cosmicQuasar: return 129;
      case C.crystalWing: return 123;
      case C.herald: return 114;
      case C.gryphonRider: return 112;
      case C.stardustWarrior: case C.dawnDragster: return 106;
      case C.disPater: return this.s.cards.some(x => x.location === LOC.BANISHED) ? 114 : 92;
      case C.chengying: return this.enemyGrave.length || this.foes.length ? 104 : 81;
      case C.fenrir: case C.shenshen: return 96;
      case C.psychicEndPunisher: return this.enemies.length ? 127 : 72;
      case C.satelliteWarrior: return this.enemies.length ? 126 : 24;
      case C.stardustDragon: return 73;
      case C.omega: return 69;
      case C.librarian: return 16;
      case C.accelStardust: return 15;
      default: return 0;
    }
  }

  private afterSynchro(position: SynchroPosition, code: number, materials: readonly Card[], optionalTriggers = true): SynchroPosition[] {
    const sameMaterial = (c: Card) => materials.some(mat => sameSlot(c, mat));
    const remainder = position.field.filter(c => !sameMaterial(c));
    const monster = printed(code);
    if (materials.some(c => c.code === C.martialMetalMarcher)) monster.type = type(monster) | TUNER;
    let field = this.deploy(remainder, monster, true);
    if (!field) return [];
    const triggers = new Set(position.triggers);
    const once = (code: number, effect?: number) => !triggers.has(code) &&
      (effect === undefined || !this.obs.used.has(`${code}:${id(code, effect)}`));
    const resolve = (body: Card) => { field = this.deploy(field!, body) ?? field; };
    const sendsToGrave = materials.filter(c => !token(c) && c.code !== C.convergingWillsDragon &&
      !position.field.some(x => x.code === C.shenshen) &&
      !(c.location === LOC.HAND && position.field.some(x => x.code === C.herald)));
    let grave = [...position.grave, ...sendsToGrave.map((c, i) => ({
      ...printed(c.code, LOC.GY), sequence: 256 + i + position.grave.length,
    }))];
    const hand = position.hand.filter(c => !sameMaterial(c));
    const extra = position.extra.filter(x => x !== code);
    const triggered = (code: number, effect?: number) =>
      sendsToGrave.some(c => c.code === code) && once(code, effect);

    if (optionalTriggers && triggered(C.doppelwarrior) && field.filter(c => c.sequence < 5).length <= 3) {
      resolve(printed(TOKENS.doppel));
      resolve(printed(TOKENS.doppelSecond));
      triggers.add(C.doppelwarrior);
    }
    if (optionalTriggers && materials.some(c => c.code === C.stardustTrail) && once(C.stardustTrail, 1) &&
      (STARDUST_MONSTERS.has(code) || SYNCHRON_TUNERS.has(code) || race(monster) === 0x1)) {
      resolve(printed(TOKENS.stardust));
      triggers.add(C.stardustTrail);
    }
    if (materials.some(c => c.code === C.rebornTengu && c.location === LOC.MZ) &&
        once(C.rebornTengu) && this.inDeck(C.rebornTengu) > 0) {
      resolve(printed(C.rebornTengu));
      triggers.add(C.rebornTengu);
    }
    if (optionalTriggers && this.hasField(C.synchronCarrier) && field.some(c => c.code === C.synchronCarrier) &&
        once(C.synchronCarrier, 0) && (race(monster) === 0x1 || race(monster) === 0x20) &&
        sendsToGrave.some(c => SYNCHRON_TUNERS.has(c.code))) {
      resolve(printed(TOKENS.synchron));
      triggers.add(C.synchronCarrier);
    }
    if (code === C.celestialDoubleStar) {
      const revivals = [...grave, ...hand].filter(c => level(c) === 2 && !tuner(c))
        .sort((a, b) => Number(b.code === C.doppelwarrior || b.code === C.junkConverter) -
          Number(a.code === C.doppelwarrior || a.code === C.junkConverter));
      for (const revival of revivals) {
        const next = this.deploy(field!, revival);
        if (!next) break;
        field = next;
        grave = grave.filter(x => x !== revival);
        if (revival.location === LOC.HAND) hand.splice(hand.indexOf(revival), 1);
      }
    }
    const base = { field: field!, grave, hand, extra, triggers };
    if (code === C.accelSynchron && once(C.accelSynchron, 0)) {
      const adjusted = new Set(this.deckTuners().flatMap(c => [5 + level(c), 5 - level(c)]).filter(lv => lv > 0));
      return [base, ...[...adjusted].map(lv => ({
        ...base, field: base.field.map(c => c.code === C.accelSynchron ? { ...c, level: lv } : c),
      }))];
    }
    const converter = optionalTriggers && triggered(C.junkConverter, 1);
    if (!converter && code !== C.accelStardust && code !== C.martialMetalMarcher) return [base];
    if (converter) triggers.add(C.junkConverter);
    const eligible = grave.filter(c => tuner(c) && (code !== C.accelStardust || converter || level(c) <= 2)
      && c.code !== C.convergingWillsDragon && c.code !== C.quickdrawSynchron);
    const revived = new Set<number>();
    const results: SynchroPosition[] = [base];
    for (const c of eligible) {
      if (revived.has(c.code)) continue;
      revived.add(c.code);
      const next = this.deploy(base.field, c);
      if (next) results.push({ ...base, field: next, grave: grave.filter(x => x !== c) });
    }
    return results;
  }

  private routeValue(position: SynchroPosition, depth: number): number {
    const standing = this.boardValue(position);
    if (!depth || this.holdUnderTax() && this.taxCost(LOC.EXTRA)) return standing;
    const key = JSON.stringify([depth, position.field.map(c => [c.code, c.sequence, level(c), type(c), disabled(c)]),
      position.grave.map(c => c.code), position.hand.map(c => c.code), position.extra, [...position.triggers]]);
    const remembered = this.routes.get(key);
    if (remembered !== undefined) return remembered;
    const materials = [...position.field, ...position.hand.filter(x => x.code === C.revolutionSynchron)];
    const next: { position: SynchroPosition; priority: number }[] = [];
    for (const code of position.extra) {
      // Speeder's native recruitment is handled separately, including distinct levels and available zones.
      if (code === C.junkSpeeder) continue;
      for (const group of synchroGroups(code, materials)) {
        for (const projected of this.afterSynchro(position, code, group)) {
          const tuners = projected.field.filter(tuner).length;
          const other = projected.field.filter(x => !tuner(x) && !boss(x)).length;
          const priority = this.boardValue(projected) + (tuners && other ? 4 : 0) +
            (code === C.formulaSynchron || code === C.martialMetalMarcher ? 3 : 0);
          next.push({ position: projected, priority });
        }
      }
    }
    const ranked = next.sort((a, b) => b.priority - a.priority).slice(0, depth > 1 ? 5 : 1);
    const extensions: { position: SynchroPosition; priority: number }[] = [];
    if (depth > 1 && this.ownTurn && this.taxCost(LOC.GY) === 0) {
      const costs = position.hand.filter(c => this.discardValue(c) > 65)
        .sort((a, b) => this.discardValue(b) - this.discardValue(a));
      for (const c of position.grave) {
        if (position.triggers.has(c.code)) continue;
        const jet = c.code === C.jetSynchron && costs.length && this.canSendToGraveAsCost(costs[0]) &&
          !this.obs.used.has(`${c.code}:${id(c.code, 0)}`) && !this.obs.used.has(`${c.code}:${id(c.code, 1)}`);
        const revolution = c.code === C.revolutionSynchron && !this.obs.revolutionRevived &&
          position.field.some(x => synchro(x) && level(x) >= 7) && !this.obs.used.has(`${c.code}:${id(c.code, 1)}`);
        const stardust = c.code === C.stardustSynchron && !this.obs.used.has(`${c.code}:${id(c.code, 0)}`);
        if (!jet && !revolution && !stardust) continue;
        const tributes = stardust ? position.field.filter(x => this.canReleaseForStardust(x)) : [undefined];
        for (const tribute of tributes) {
          const body = revolution ? { ...c, level: 1 } : c;
          const field = this.deploy(position.field.filter(x => x !== tribute), body);
          if (!field) continue;
          const used = new Set([...position.triggers, c.code]);
          const spent = tribute ?? (jet ? costs[0] : undefined);
          const grave = position.grave.filter(x => x !== c);
          if (spent && !token(spent) && this.canSendToGraveAsCost(spent)) grave.push({
            ...spent, location: LOC.GY, sequence: 256 + grave.length,
          });
          const projected = { ...position, field, triggers: used, grave,
            hand: jet ? position.hand.filter(x => x !== spent) : position.hand };
          const followups = [projected];
          if (stardust && !used.has(C.stardustTrail) && !this.obs.used.has(`${C.stardustTrail}:${id(C.stardustTrail, 0)}`)) {
            const trail = [...projected.hand, ...grave].find(x => x.code === C.stardustTrail && this.taxCost(x.location) === 0);
            const board = trail && this.deploy(field, trail);
            if (board) followups.push({ ...projected, field: board, triggers: new Set([...used, C.stardustTrail]),
              hand: projected.hand.filter(x => x !== trail), grave: grave.filter(x => x !== trail) });
          }
          for (const follow of followups) {
            if (position.extra.some(code => synchroRecipe(code, follow.field, [field.at(-1)!])))
              extensions.push({ position: follow, priority: this.boardValue(follow) +
                Math.max(0, ...position.extra.filter(code => synchroRecipe(code, follow.field)).map(code => this.finishScore(code))) / 5 });
          }
        }
      }
    }
    const best = Math.max(standing, ...[...ranked, ...extensions.sort((a, b) => b.priority - a.priority).slice(0, 2)]
      .map(c => this.routeValue(c.position, depth - 1) - 5));
    this.routes.set(key, best);
    return best;
  }

  private plannedSummon(code: number, required: readonly Card[] = [], exact?: readonly Card[]): number {
    const position = this.synchroPosition();
    const materials = [...position.field, ...position.hand.filter(x => x.code === C.revolutionSynchron)];
    const groups = exact ? [exact] : synchroGroups(code, materials, required);
    let best = UNSAFE;
    for (const group of groups) {
      for (const next of this.afterSynchro(position, code, group)) {
        best = Math.max(best, code === C.junkSpeeder ? this.recruitmentValue(next) : this.routeValue(next, 2));
      }
      if (code === C.junkSpeeder) {
        for (const next of this.afterSynchro(position, code, group, false)) best = Math.max(best, this.recruitmentValue(next));
      }
    }
    return best - this.boardValue(position);
  }

  private recruitmentValue(position: SynchroPosition): number {
    const byLevel = new Map<number, Card[]>();
    for (const c of this.deckTuners()) {
      const cards = byLevel.get(level(c)) ?? [];
      cards.push(c);
      byLevel.set(level(c), cards);
    }
    const groups = [...byLevel.values()];
    const count = Math.min(groups.length, 5 - position.field.filter(c => c.sequence < 5).length);
    let best = 0;
    const visit = (index: number, field: Card[], remaining: number) => {
      if (!remaining) {
        best = Math.max(best, this.routeValue({ ...position, field }, 3));
        return;
      }
      if (groups.length - index < remaining) return;
      visit(index + 1, field, remaining);
      for (const c of groups[index]) {
        const next = this.deploy(field, c);
        if (next) visit(index + 1, next, remaining - 1);
      }
    };
    visit(0, position.field, count);
    return best;
  }

  private shouldUseBeforeSpeeder(replacements: readonly Card[][]): boolean {
    if (this.obs.resolving || !this.obs.chain.some(c => c.controller === 0 && c.code === C.junkSpeeder) ||
      !this.deckTuners().length) return true;
    const position = this.synchroPosition();
    const without = this.recruitmentValue(position);
    return replacements.some(group => {
      if (group.length > this.free) return false;
      const field = group.reduce((board, c) => this.deploy(board, c) ?? board, position.field);
      const grave = position.grave.filter(c => !group.includes(c));
      return this.recruitmentValue({ ...position, field, grave }) >= without;
    });
  }

  private revivalRoute(c: Card): number {
    const position = this.synchroPosition();
    const field = this.deploy(position.field, c);
    if (!field) return 0;
    const value = this.routeValue({ ...position, field, grave: position.grave.filter(x => !sameSlot(x, c)),
      hand: position.hand.filter(x => !sameSlot(x, c)) }, 2);
    return Math.max(0, value - this.routeValue(position, 2));
  }

  private asBody(c: Card, newLevel?: number): Card {
    return { ...c, location: LOC.MZ, position: POS.DEFENSE, level: newLevel ?? level(c) };
  }

  private helpsDeploy(c: Card, newLevel?: number): number {
    const body = this.asBody(c, newLevel);
    const board = [...this.field, ...this.hand.filter(x => x.code === C.revolutionSynchron && !sameSlot(x, c))];
    return this.continuation([...board, body]) - this.continuation(board);
  }

  private nightmarePain(): boolean {
    return this.enemies.some(c => c.location === LOC.SZ && c.code === NIGHTMARE_PAIN && face(c) && !disabled(c))
      && this.foes.some(c => face(c) && PAIN_TARGETS.has(c.code));
  }

  private battleAttacker(): Card | undefined {
    const chosen = this.obs.attacker;
    if (chosen) return this.field.find(c => sameSlot(c, chosen) && c.code === chosen.code);
    const slot = this.obs.attackSlot;
    return slot && this.field.find(c => sameSlot(c, slot));
  }

  private forcedBattleLoss(attacker: Card, defender: Card): number {
    const atk = attack(attacker);
    const defending = !!((defender.position ?? POS.ATTACK) & POS.DEFENSE);
    const power = defending ? defense(defender) : attack(defender);
    const difference = defending ? Math.max(0, power - atk) : Math.abs(power - atk);
    if (face(defender) && (!disabled(defender) && REFLECTORS.has(defender.code) ||
      this.nightmarePain() && PAIN_TARGETS.has(defender.code))) {
      const burnsOnAttack = !defending && (defender.code === 31764700 ||
        defender.code === 78371393 || defender.code === 4779091) || defender.code === 47172959;
      const reflect = this.nightmarePain() || !PAIN_TARGETS.has(defender.code);
      // Original Yubel can burn separately from the damage reflected by Nightmare Pain.
      return (reflect ? difference : Math.max(0, power - atk)) +
        (burnsOnAttack && !disabled(defender) ? atk : 0);
    }
    return Math.max(0, power - atk) + (!defending && power >= atk ? 300 + Number(boss(attacker)) * 600 : 0);
  }

  private battleValue(attacker: Card, defender: Card): number {
    if (attack(attacker) <= 0 || face(defender) && !disabled(defender) && defender.code === YUBEL_GUARDIAN ||
        face(defender) && PAIN_TARGETS.has(defender.code) && this.nightmarePain()) return UNSAFE;
    const unit = publicCard(attacker);
    if (attacker.code === C.crystalWing && !disabled(attacker) && face(defender) && level(defender) >= 5)
      unit.attack += attack(defender);
    const target = publicCard(defender);
    const score = publicBattleAttackValue(unit, target, { cards: this.s.cards });
    if (score <= 0) return UNSAFE;
    if (!disabled(attacker) && boss(attacker) && face(defender) && ((defender.position ?? 1) & POS.ATTACK) &&
      unit.attack === attack(defender)) {
      const survivors = this.field.filter(c => !sameSlot(c, attacker) && ((c.position ?? 1) & POS.ATTACK));
      const opensLethal = this.foes.length === 1 && survivors.reduce((sum, c) => sum + attack(c), 0) >= this.s.lp[1];
      if (!opensLethal && publicNegationTargetValue(defender, { cards: this.s.cards }) <= this.interruptionValue(attacker.code))
        return UNSAFE;
    }
    return score;
  }

  private swing(c: Card): number {
    if (attack(c) <= 0) return UNSAFE;
    if (this.nightmarePain()) return UNSAFE;
    if (!this.foes.length || c.direct) return 175 + attack(c) / 30;
    return Math.max(UNSAFE, ...this.foes.map(target => this.battleValue(c, target)));
  }

  private lethal(): boolean {
    const attacksLeft = (c: Card) => 1 + (c.code === C.shootingMajestic && !disabled(c) ?
      this.grave.filter(x => STARDUST_ATTACK_FUEL.has(x.code)).length : 0) - (this.obs.attacksMade.get(c.sequence) ?? 0);
    const attackers = this.field.filter(c => ((c.position ?? POS.ATTACK) & POS.ATTACK) && attack(c) > 0 && attacksLeft(c) > 0);
    const openDamage = (cards: readonly Card[]) => cards.reduce((sum, c) => sum + attack(c) * attacksLeft(c), 0);
    const lp = this.s.lp[1];
    if (this.foes.length === 0) return openDamage(attackers) >= lp;
    if (this.foes.length !== 1 || !face(this.foes[0])) return false;
    const target = this.foes[0];
    // Require an actual winning battle and enough visible damage without assuming a second attack.
    return attackers.some(c => {
      const defending = !!((target.position ?? POS.ATTACK) & POS.DEFENSE);
      const power = defending ? defense(target) : attack(target);
      if (this.battleValue(c, target) <= 0 || attack(c) < power || defending && attack(c) === power) return false;
      if (!defending && attack(c) === power) return openDamage(attackers.filter(ally => ally !== c)) >= lp;
      const damage = EQUIP_REFLECTORS.has(target.code) && !disabled(target) ? 0 : defending
        ? (c.code === C.dawnDragster ? attack(c) - defense(target) : 0)
        : attack(c) - attack(target);
      if (damage >= lp) return true;
      const normalMonster = (type(target) & 0x11) === 0x11 && !(type(target) & 0x20);
      return this.enemies.length === 1 && normalMonster && damage + openDamage(attackers) - attack(c) >= lp;
    });
  }

  private normalScore(c: Card): number {
    const wheelLine = c.code === C.wheelSynchron && level(c) === 5 && this.wheelTributeLine(c);
    const guarded = guardNormalSummon(c.code, level(c), wheelLine);
    if (guarded !== undefined) return guarded;
    if (!this.ownTurn || this.free <= 0) return UNSAFE;
    if (wheelLine) return 137;
    const extension = this.helpsDeploy(c);
    if (!this.riteLocked && c.code === C.synchronCarrier && !this.hasField(c.code) &&
      this.hand.some(x => x.code !== c.code && SYNCHRON_TUNERS.has(x.code) && level(x) <= 4)) return 224;
    if (!this.riteLocked && c.code === C.junkSynchron && this.grave.some(x => {
      if (level(x) < 1 || level(x) > 2) return false;
      if (level(x) === 2 && !tuner(x)) return true;
      if (!this.hasHand(C.doppelwarrior) || this.free < 3) return false;
      const board = this.deploy(this.deploy(this.field, c)!, x);
      const extended = board && this.deploy(board, printed(C.doppelwarrior));
      return !!extended && this.extra().some(code => synchroRecipe(code, extended));
    })) return 208;
    if (!this.riteLocked && c.code === C.synchronExplorer && this.grave.some(x => SYNCHRON_TUNERS.has(x.code))) return 184;
    if (extension > 0) return 119 + extension / 4;
    if (c.code === C.quillboltHedgehog && this.grave.some(x => x.code === C.stardustSynchron) &&
      !this.obs.used.has(`${C.stardustSynchron}:${id(C.stardustSynchron, 0)}`) && this.canSendToGraveAsCost(this.asBody(c)))
      return 149;
    if (!this.riteLocked && c.code === C.stardustSynchron) return 146;
    if (c.code === C.rebornTengu || c.code === C.doppelwarrior || c.code === C.junkConverter || c.code === C.junkSynchron) {
      if (this.field.length === 0 && this.hand.some(x => !sameSlot(x, c) && (tuner(x) !== tuner(c)) &&
        (x.code === C.assaultSynchron || x.code === C.caligoClawCrow || x.code === C.revolutionSynchron))) return 140;
    }
    if (c.code === C.rebornTengu && this.inDeck(c.code) > 0 &&
      (this.field.length === 0 || this.field.every(x => boss(x)))) return 109;
    if (!this.field.length && (c.code === C.rebornTengu || c.code === C.stardustTrail)) return 90;
    if (!this.field.length && attack(c) >= 1300 && this.s.turn > 1) return 72;
    return UNSAFE;
  }

  private wheelTributeLine(wheel: Card): boolean {
    if (this.riteLocked || this.holdUnderTax() || this.continuation(this.field) >= 140) return false;
    const fodder = this.field.filter(c => this.canSpendBody(c) && c.code !== C.levelEater);
    const normals = this.hand.filter(c => !sameSlot(c, wheel) && level(c) <= 4 && level(c) > 0 &&
      !GENERIC_HANDTRAPS.has(c.code));
    return fodder.some(cost => {
      const afterTribute = this.deploy(this.field.filter(c => c !== cost), wheel);
      return !!afterTribute && normals.some(c => {
        const board = this.deploy(afterTribute, c);
        return !!board && (this.continuation(board) >= 140 ||
          this.extra().includes(C.stardustCharge) && synchroRecipe(C.stardustCharge, board));
      });
    });
  }

  private specialScore(c: Card): number {
    if (c.location !== LOC.EXTRA) {
      if (this.taxCost(c.location) && this.holdUnderTax()) return UNSAFE;
      switch (c.code) {
        case C.fenrir: return !this.field.length && (this.hasHand(C.riteOfAramesir) || this.hasHand(C.waterEnchantress))
          ? 242 : 229;
        case C.diabellstar:
          return this.own.some(x => !sameSlot(x, c) && this.opensMainZone(x) && this.canSendToGraveAsCost(x) &&
            (x.location === LOC.HAND || this.canSpendBackrow(x) || this.canSpendBody(x))) ? 203 : UNSAFE;
        case C.caligoClawCrow: case C.boostWarrior: return this.free > 0 ? 148 + this.helpsDeploy(c) / 4 : UNSAFE;
        case C.quickdrawSynchron:
          return this.hand.some(x => !sameSlot(x, c) && this.discardValue(x) > 80) ? 130 + this.helpsDeploy(c) / 5 : UNSAFE;
        default: return this.free > 0 && this.helpsDeploy(c) > 0 ? 143 : UNSAFE;
      }
    }
    if (guardTurnOneExtraSummon(c.code, this.s.turn) !== undefined) return UNSAFE;
    if (this.synchroLocked() && !synchro(c)) return UNSAFE;
    if (!synchro(c)) return 72;
    if (this.obs.rejectedSummons.has(this.summonSignature(c.code))) return UNSAFE;
    const board = [...this.field, ...this.hand.filter(x => x.code === C.revolutionSynchron)];
    if (this.field.some(boss) && !synchroRecipe(c.code, board)) return UNSAFE;
    if (this.taxCost(LOC.EXTRA) && this.holdUnderTax() && !(this.enemies.length &&
        (c.code === C.satelliteWarrior || c.code === C.psychicEndPunisher))) return UNSAFE;
    if (c.code === C.junkSpeeder) {
      const live = !this.obs.used.has(`${c.code}:${id(c.code, 0)}`) && this.deckTuners().length;
      return live ? this.taxCost(LOC.EXTRA, LOC.DECK, LOC.EXTRA) > 1 ? UNSAFE : 250 : 102;
    }
    const planned = this.plannedSummon(c.code);
    const route = planned > 0 ? Math.min(252, 116 + planned * 0.86) : 0;
    let immediate: number;
    switch (c.code) {
      case C.crimsonDragon:
        // An 8-star Synchro consumed by this very summon cannot be the anchor.
        return route > 140 ? route : 8;
      case C.cosmicBlazar: immediate = 245; break;
      case C.shootingMajestic: immediate = 237; break;
      case C.shootingQuasar: immediate = 236; break;
      case C.cosmicQuasar: immediate = 231; break;
      case C.accelStardust: immediate = this.grave.some(x => tuner(x) && level(x) <= 2) ? 178 : 142; break;
      case C.librarian: immediate = this.field.length >= 4 && !this.hasField(c.code) ? 151 : 93; break;
      case C.martialMetalMarcher: immediate = this.grave.some(tuner) ? 159 : 104; break;
      case C.celestialDoubleStar:
        immediate = [...this.hand, ...this.grave].filter(x => !tuner(x) && level(x) === 2).length >= 2 ? 169 : 105; break;
      case C.formulaSynchron: immediate = 146; break;
      case C.stardustCharge: immediate = 139; break;
      case C.accelSynchron: case C.shootingRiser: immediate = this.field.length >= 3 ? 145 : 100; break;
      default: immediate = this.finishScore(c.code) || (this.s.turn > 1 && attack(c) >= 2000 ? 106 : 72);
    }
    return Math.max(immediate, route);
  }

  private summonSignature(code: number): string {
    return JSON.stringify([code, this.field.map(c => [c.code, c.sequence, level(c), type(c), c.position, disabled(c)]),
      this.hand.filter(c => c.code === C.revolutionSynchron).map(c => c.sequence)]);
  }

  private synchroLocked(): boolean {
    return [...this.obs.locks].some(code => code !== C.riteOfAramesir) || this.obs.assaultOnField;
  }

  private command(): Decision {
    const choices = this.choices;
    if (!choices.length) return this.fail('empty command');
    const hasExit = choices.some(c => kind(c) === 'end' || kind(c) === 'main2');
    const forcedBattle = this.ownTurn && !hasExit && this.nightmarePain();
    const rankedChoices = ranked(choices, choice => {
      const k = kind(choice);
      const c = choice.card ? this.detail(choice.card) : undefined;
      if (this.p.opcode === 16) {
        if (k === 'pass') return this.p.forced || choices.some(o => o.card?.forced) ? UNSAFE : 0;
        if (k !== 'activate' || !c) return UNSAFE;
        if (choices.some(o => o.card?.forced) && !c.forced) return UNSAFE;
        const score = this.effectScore(c, textDescription(choice));
        return (c.forced || this.p.forced && !choices.some(o => o.card?.forced)) && score <= 0 ? 1 : score;
      }
      switch (k) {
        case 'activate': return c ? this.effectScore(c, textDescription(choice)) : UNSAFE;
        case 'normal': return c ? this.normalScore(c) : UNSAFE;
        case 'special': return c ? this.specialScore(c) : UNSAFE;
        case 'attack':
          if (!c || !this.ownTurn || this.s.turn < 2) return UNSAFE;
          if (forcedBattle) return -1 - Math.min(...this.foes.filter(x => face(x) &&
            PAIN_TARGETS.has(x.code)).map(target => this.forcedBattleLoss(c, target)));
          return this.swing(c);
        case 'battle':
          if (this.s.turn < 2 || !this.ownTurn || this.obs.used.has(`${C.soulCharge}:0`)) return UNSAFE;
          if (this.lethal()) return 300;
          if (this.field.some(x => ((x.position ?? POS.ATTACK) & POS.ATTACK) && this.swing(x) > 0)) return 109;
          if (forcedBattle) return -1;
          return UNSAFE;
        case 'set': return c && (c.code === C.imperm || c.code === C.calledBy || c.code === C.crossout)
          && (this.ownTurn && (this.s.turn === 1 || this.enemies.length > 0 || this.hand.length > 1)) ? 48 : UNSAFE;
        case 'main2': return 16;
        case 'end': return 10;
        default: return UNSAFE;
      }
    });
    const best = rankedChoices[0];
    if (best.score === UNSAFE) return this.fail('no safe native command');
    const chosen = best.item, chosenKind = kind(chosen);
    const c = chosen.card ? this.detail(chosen.card) : undefined;
    if (c && chosenKind === 'attack') {
      this.obs.attacker = c;
      this.obs.attackTarget = undefined;
    }
    if (c && ['normal', 'special', 'activate'].includes(chosenKind)) {
      const desc = textDescription(chosen);
      this.obs.start({ code: c.code, desc, card: c });
      if (chosenKind === 'activate') {
        this.obs.activated(c.code, desc, c.location);
        if (c.code === C.calledBy) this.obs.calledTarget = this.calledTarget(c);
      }
    } else if (['end', 'main2', 'battle'].includes(chosenKind)) {
      this.obs.start();
      this.obs.attacker = undefined;
      this.obs.attackSlot = undefined;
      this.obs.attackTarget = undefined;
    }
    return this.emit({ value: chosen.value }, `${chosen.label}${c ? ` ${c.code}` : ''}`, c?.code);
  }

  private holdUnderTax(): boolean {
    return this.obs.enemyTaxes.size > 0 &&
      this.field.some(c => (boss(c) || c.code === C.fenrir || c.code === C.gryphonRider && this.adventurer) && face(c) && !disabled(c));
  }

  private taxCost(...sources: number[]): number {
    const taxes = this.obs.enemyTaxes;
    return sources.reduce((cost, loc) => cost + Number(taxes.has(GENERIC_CODES.maxx)) +
      Number((loc === LOC.DECK || loc === LOC.EXTRA) && taxes.has(DRAW_HAND_TRAPS.fuwalos)) +
      Number(loc === LOC.HAND && taxes.has(DRAW_HAND_TRAPS.purulia)) +
      Number((loc === LOC.GY || loc === LOC.BANISHED) && taxes.has(DRAW_HAND_TRAPS.nyalus)), 0);
  }

  private effectTax(c: Card, i: number): number {
    switch (c.code) {
      case C.junkSpeeder: return i === 1 ? 0 : this.taxCost(LOC.DECK);
      case C.riteOfAramesir: return this.taxCost(0);
      case C.oneForOne: return Math.min(...[LOC.DECK, ...(this.hand.some(x => level(x) === 1) ? [LOC.HAND] : [])]
        .map(loc => this.taxCost(loc)));
      case C.originalSinfulSpoils: return c.location === LOC.GY ? 0 : this.hasHand(C.jetSynchron) ?
        Math.min(this.taxCost(LOC.HAND), this.taxCost(LOC.DECK)) : this.taxCost(LOC.DECK);
      case C.convergingWillsDragon: return this.taxCost(LOC.HAND, LOC.DECK);
      case C.synchroOvertake: return 0; // The add-to-hand mode still works under a summon tax.
      case C.doppelwarrior: return this.taxCost(c.location === LOC.HAND ? LOC.HAND : 0);
      case C.stardustSynchron: return c.location === LOC.MZ || i === 1 ? 0 : this.taxCost(c.location);
      case C.jetSynchron: return c.location === LOC.GY && i !== 0 ? this.taxCost(LOC.GY) : 0;
      case C.wheelSynchron: return i === 0 ? this.taxCost(LOC.HAND) : 0;
      case C.celestialDoubleStar: return this.taxCost(LOC.GY);
      case C.accelStardust: return i === 1 ? this.taxCost(LOC.EXTRA, LOC.EXTRA) : this.taxCost(LOC.GY);
      case C.formulaSynchron: case C.shootingRiser: case C.accelSynchron:
        return i === 1 ? this.taxCost(LOC.EXTRA) : 0;
      case C.junkConverter: return c.location === LOC.HAND ? 0 : this.taxCost(LOC.GY);
      case C.gryphonRider: return c.location === LOC.HAND ? this.taxCost(LOC.HAND) : 0;
      case C.waterEnchantress: return i === 0 ? this.taxCost(LOC.HAND) : 0;
      case C.stardustTrail: case C.assaultSynchron: case C.revolutionSynchron:
      case C.quillboltHedgehog: case C.levelEater: case C.stardustXiaolong:
        return this.taxCost(c.location);
      case C.junkSynchron: case C.synchronExplorer: case C.martialMetalMarcher: case C.soulCharge:
      case artworkCode(C.monsterReborn): return this.taxCost(LOC.GY);
      case C.scheiren: return this.taxCost(LOC.HAND);
      case C.rebornTengu: return this.taxCost(LOC.DECK);
      default: return 0;
    }
  }

  private calledTarget(card: Card, candidates: readonly Card[] = this.enemyGrave) {
    const ownLink = this.obs.chain.findLastIndex(x => x.controller === 0 && x.code === C.calledBy);
    const chain = ownLink < 0 ? this.obs.chain : this.obs.chain.slice(0, ownLink);
    const source = chain.at(-1);
    if (source?.controller !== 1 || this.obs.negated.has(source.chainIndex)) return;
    const frame = { cards: candidates.map(publicCard), chains: chain.map(publicLink) };
    const revival = calledRevivalTargetInstance(card, frame);
    if (revival) return revival;
    const matching = candidates.filter(x => x.controller === 1 && x.location === LOC.GY && x.code === source.code && type(x) & MONSTER);
    return matching.find(x => source.location === LOC.GY && sameSlot(x, source)) ??
      ranked(matching, x => publicGraveRemovalValue(publicCard(x)))[0]?.item;
  }

  private effectScore(c: Card, desc: number): number {
    const code = c.code;
    const effect = desc >= id(code, 0) && desc < id(code, 16) ? desc - id(code, 0) : -1;
    if (disabled(c) && (c.location === LOC.MZ || c.location === LOC.SZ)) return UNSAFE;
    if (this.riteLocked && c.location === LOC.MZ && (this.obs.normalSlots.some(x => sameSlot(x, c))
      || code === C.junkSynchron || code === C.synchronExplorer)) return UNSAFE;
    const guarded = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies.length > 0, foeGyLength: this.enemyGrave.length,
    });
    if (guarded !== undefined) return guarded ? 104 : UNSAFE;
    if (c.location === LOC.SZ && this.obs.impermColumns.has(c.sequence)) return UNSAFE;
    const draws = this.effectTax(c, effect);
    if (draws && (this.holdUnderTax() || draws > 1)) return UNSAFE;

    // React to the top unresolved link. An enemy link below a friendly answer has already been covered.
    const top = this.obs.chain.at(-1);
    const threat = this.enemyEffect && top?.controller === 1 && !this.obs.negated.has(top.chainIndex) ? this.enemyEffect : undefined;
    const enemyPressure = threat ? assessPublicEffect(threat, {
      cards: this.s.cards, turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: this.s.lp,
    }).priority : 0;
    const body = this.free > 0;
    if (GENERIC_HANDTRAPS.has(code) || isDrawTax(code)) {
      const sharedDraw = drawHandTrapScore(c, {
        cards: [...this.s.cards], chains: this.obs.chain.map(link => ({
          ...publicLink(link), disabled: this.obs.negated.has(link.chainIndex),
        })), used: this.obs.used, turnPlayer: this.s.turnPlayer, phase: this.s.phase, turn: this.s.turn, lp: [...this.s.lp],
      }, { drawLocked: false, ownDrawTaxActive: this.obs.ownTaxes.size > 0,
        opponentDrawTaxActive: this.obs.enemyTaxes.size > 0, canContinueWithoutSearch: this.continuation(this.field) > 0 });
      if (sharedDraw !== undefined) return sharedDraw;
      switch (code) {
        case C.imperm: case C.veiler:
          return (code !== C.veiler || !this.ownTurn && (this.s.phase === MAIN1 || this.s.phase === MAIN2))
            && this.foes.some(c => face(c) && !disabled(c))
            && (threat || this.ownTurn && code === C.imperm && this.foes.some(c => boss(c) || publicNegationTargetValue(c) > 75))
            ? 153 + enemyPressure / 20 : UNSAFE;
        case C.ash: case C.belle: {
          if (!threat) return UNSAFE;
          if (code === C.ash && this.ownTurn && !isDrawTax(threat.card)) return UNSAFE;
          return (code === C.belle && publicEffectMovesFromGrave(threat) ? 171 : 157) + enemyPressure / 20;
        }
        case C.nibiru:
          return !this.ownTurn && this.foes.filter(face).length >= 1 && !this.field.some(boss)
            && (this.foes.length >= 2 || enemyPressure >= 85 || this.foes.some(boss)) ? 184 : UNSAFE;
        default: return guardHandTrapPhase(code, this.ownTurn, this.s.phase, this.s.phase === END) ? 139 : UNSAFE;
      }
    }
    switch (code) {
      case C.onYourMark:
        if (c.location === LOC.HAND || effect < 0 && !face(c)) return 260;
        return 166;
      case C.junkConverter:
        return c.location === LOC.HAND ? (this.hasHand(C.junkSynchron) || this.inDeck(C.junkSynchron) ? 235 : 159)
          : body && this.shouldUseBeforeSpeeder(this.grave.filter(tuner).map(x => [x])) ? 222 : UNSAFE;
      case C.junkSynchron: case C.synchronExplorer:
        if (!body) return UNSAFE;
        if (draws && this.taxCost(LOC.EXTRA) && c.code === C.junkSynchron) {
          const affordable = this.grave.filter(x => level(x) > 0 && level(x) <= 2).some(x => {
            const projected = this.deploy(this.field, x);
            return projected && this.extra().some(code => this.turnOneBoard(code) >= 140 &&
              synchroRecipe(code, projected, [projected.at(-1)!]));
          });
          if (!affordable) return UNSAFE;
        }
        return 234;
      case C.synchronCarrier:
        return body && this.shouldUseBeforeSpeeder([[printed(TOKENS.synchron)]]) ? 157 : UNSAFE;
      case C.tuning: case C.rota: return 225;
      case C.synchroOvertake: return 220;
      case C.smallWorld: return this.smallWorldPotential() > 0 ? 163 : UNSAFE;
      case C.foolishBurial: return 216;
      case C.junkSpeeder:
        if (effect === 1) {
          const target = this.obs.attackTarget;
          return this.battlePhase && !(this.ownTurn && (this.nightmarePain() ||
            target && this.foes.some(x => sameSlot(x, target) &&
              this.battleValue({ ...c, attack: 2 * (c.baseAttack ?? attack(printed(C.junkSpeeder))) }, x) <= 0))) ? 231 : UNSAFE;
        }
        return body && (!this.deck.main.length || this.deckTuners().length) ? 272 : UNSAFE;
      case C.doppelwarrior:
        if (c.location === LOC.HAND || effect === 0) return body ? 208 : UNSAFE;
        return this.free >= 2 && this.shouldUseBeforeSpeeder([[printed(TOKENS.doppel), printed(TOKENS.doppelSecond)]])
          ? 226 : UNSAFE;
      case C.rebornTengu: return body ? 213 : UNSAFE;
      case C.gryphonRider:
        if (c.location === LOC.HAND || effect === 0)
          return body && (this.adventurer || !this.field.length && (this.hasHand(C.riteOfAramesir) || this.hasHand(C.waterEnchantress)))
            ? 231 : UNSAFE;
        return this.adventurer && threat ? 187 + enemyPressure / 20 : UNSAFE;
      case C.waterEnchantress:
        if (effect === 0 || this.adventurer && effect !== 1) return body ? 187 : UNSAFE;
        if (effect === 2) return UNSAFE;
        return this.hasHand(C.riteOfAramesir) || this.normalStarterReserved ? 151 : 235;
      case C.riteOfAramesir:
        return body && !this.adventurer && !this.obs.normalEffect && !this.normalStarterReserved ? 236 : UNSAFE;
      case C.fatefulAdventure:
        if (effect === 1) return 222;
        return this.adventurer && !this.hasField(C.gryphonRider) && !this.hasHand(C.gryphonRider) ? 229 : 158;
      case C.dracoback:
        if (c.location === LOC.GY) return this.adventurer ? 225 : UNSAFE;
        if (c.location === LOC.HAND || !face(c)) return this.field.some(x => face(x) && !(type(x) & 0x20)) ? 226 : UNSAFE;
        return this.enemies.length ? 230 : UNSAFE;
      case C.wanted:
        return c.location === LOC.GY ? 186 : this.hasHand(C.diabellstar) ? 184 : 232;
      case C.diabellstar:
        return c.location === LOC.GY && (!body || !this.own.some(x => this.canSendToGraveAsCost(x) &&
          (x.location === LOC.HAND || this.canSpendBackrow(x) || this.canSpendBody(x)))) ? UNSAFE : 233;
      case C.originalSinfulSpoils:
        return c.location === LOC.GY ? 179 : this.own.some(x => !sameSlot(x, c) && face(x) &&
          this.opensMainZone(x) && this.canSendToGraveAsCost(x) &&
          (this.canSpendBackrow(x) || this.canSpendBody(x))) ? 219 : UNSAFE;
      case C.stardustSynchron: {
        if (c.location === LOC.MZ || effect === 1) return 229;
        const costs = this.field.filter(x => this.canReleaseForStardust(x));
        if (!costs.length) return UNSAFE;
        const gain = Math.max(...costs.map(x => this.stardustTributeFollowup(x))) - this.continuation(this.field);
        return 153 + Math.max(0, gain) / 4;
      }
      case C.stardustIllumination:
        if (c.location === LOC.GY) return this.bestLevelShift(1, false, x => STARDUST_MONSTERS.has(x.code)) > 0 ? 175 : UNSAFE;
        return 216;
      case C.stardustTrail: return body ? 225 : UNSAFE;
      case C.jetSynchron:
        if (effect === 0 || (this.p.opcode === 12 || this.p.opcode === 16) && c.location === LOC.GY && effect !== 1)
          return this.hand.some(x => this.discardValue(x) > 65) && this.helpsDeploy(c) > 0 ? 125 : 196;
        return body && this.hand.some(x => this.discardValue(x) > 65) ? 181 + this.helpsDeploy(c) / 4 : UNSAFE;
      case C.assaultSynchron:
        return body && (c.location === LOC.GY || this.s.lp[0] > 700) ? (c.location === LOC.GY ? 234 : 191 + this.helpsDeploy(c) / 4) : UNSAFE;
      case C.revolutionSynchron:
        return body ? 196 + this.helpsDeploy(c, 1) / 4 : UNSAFE;
      case C.wheelSynchron:
        if (c.location === LOC.GY || effect === 1) return this.bestLevelShift(4, true, synchro) > 0 ? 173 : UNSAFE;
        return !this.riteLocked && body && this.hand.some(x => level(x) > 0 && level(x) <= 4 && !GENERIC_HANDTRAPS.has(x.code))
          ? 188 : UNSAFE;
      case C.quillboltHedgehog: return body ? 180 + this.helpsDeploy(c) / 4 : UNSAFE;
      case C.levelEater:
        return body && this.field.some(x => level(x) >= 5 && !boss(x)) ? 180 + this.helpsDeploy(c) / 4 : UNSAFE;
      case C.stardustXiaolong:
        return body && (effect !== 1 || [...this.hand, ...this.grave].some(x => x.code === C.convergingWillsDragon)) ? 185 : UNSAFE;
      case C.convergingWillsDragon: return body ? 217 : UNSAFE;
      case C.arriveInLight:
        if (c.location === LOC.SZ && (effect === 0 || desc === 221) && this.wantsMiracleDraw()) {
          // Converging Wills needs the draw to finish the chain.
          if (!this.obs.chain.length) return 247;
          if (!this.hasMiracleTuner()) return UNSAFE;
        }
        return 205;
      case C.synchroDilemma: {
        const canSend = effect !== 1 && this.own.some(x => this.dilemmaSendCost(x));
        const canDestroy = effect !== 0 && this.own.some(x => this.dilemmaDestroyTarget(x, c));
        return canSend || canDestroy ? 168 : UNSAFE;
      }
      case C.synchroWorld:
        if (c.location === LOC.HAND || c.location === LOC.SZ && !face(c)) return 251;
        if (effect !== 0) return 184;
        return this.bestLevelShift(1) > 0 ? 172 : UNSAFE;
      case C.oneForOne: return this.hand.some(x => level(x) > 0 && this.discardValue(x) > 55) ? 211 : UNSAFE;
      case artworkCode(C.monsterReborn): return body ? 188 : UNSAFE;
      case C.soulCharge: return body && this.s.lp[0] > 1000 && !this.lethal() ? 179 : UNSAFE;
      case C.potOfAvarice: return this.grave.filter(x => level(x) > 0).length >= 5 ? 213 : UNSAFE;
      case C.scheiren: return body && this.hand.some(x => !sameSlot(x, c) && level(x) > 0 && this.discardValue(x) > 55) ? 194 : UNSAFE;
      case C.tripleTacticsTalent: return 221;
      case C.calledBy:
        return threat && this.calledTarget(c) ? 240 : UNSAFE;
      case C.crossout:
        return threat && this.inDeck(threat.card) > 0 ? 240 : UNSAFE;
      case C.fenrir: return effect === 2 ? (this.enemies.some(face) ? 227 : UNSAFE) : 217;
      case C.crimsonDragon:
        if (effect === 0 || this.p.opcode === 12 && desc === 221) return 231;
        return this.s.cards.some(x => x.location === LOC.MZ && this.crimsonRewards(x)
          .some(code => !this.ownTurn || code !== C.majesticStar)) ? 243 : UNSAFE;
      case C.accelStardust:
        if (effect !== 1) return body && !(this.free === 1 && this.wantsMiracleDraw() && this.obs.chain.some(x =>
          x.controller === 0 && x.code === C.arriveInLight)) ? 228 : UNSAFE;
        return this.quickSynchro(c, true);
      case C.formulaSynchron: case C.shootingRiser: case C.accelSynchron:
        if (effect === 1) return this.quickSynchro(c);
        if (code === C.accelSynchron) return this.accelLevelOptions(c).some(x => x.score > 0) ? 173 : UNSAFE;
        if (code === C.shootingRiser) return 193;
        return 224;
      case C.celestialDoubleStar: case C.martialMetalMarcher:
        return body ? 222 : UNSAFE;
      case C.librarian: case C.stardustCharge: case C.junkWarrior: return 220;
      case C.stardustDragon:
        return c.location === LOC.GY || threat ? 179 : UNSAFE;
      case C.stardustWarrior:
        return c.location !== LOC.MZ || effect !== 0 || !this.ownTurn ? 175 : UNSAFE;
      case C.cosmicBlazar:
        return (effect === 1 || effect === 2) && !this.ownTurn || threat ? 190 + enemyPressure / 20 : UNSAFE;
      case C.shootingQuasar:
        return effect === 1 || threat ? 196 : UNSAFE;
      case C.cosmicQuasar:
        if (effect === 1) {
          const extra = this.extra();
          const preserveAnchor = this.hasField(C.crimsonDragon) ||
            extra.includes(C.crimsonDragon) && this.ownTurn && this.plannedSummon(C.crimsonDragon) > 45;
          return extra.some(x => x === C.cosmicBlazar || x === C.shootingQuasar) &&
            (!preserveAnchor || !!threat) ? 192 : UNSAFE;
        }
        return this.enemies.some(face) ? 230 : UNSAFE;
      case C.shootingMajestic: case C.majesticStar:
        if (threat) return 196;
        return (code === C.majesticStar && effect === 2 || this.ownTurn && this.foes.some(x => face(x) && !disabled(x))) ? 212 : UNSAFE;
      case C.crystalWing: case C.herald: case C.dawnDragster:
        return threat ? (code === C.herald ? 177 : 192) + enemyPressure / 20 : UNSAFE;
      case C.disPater:
        if (threat && (effect === 0 || effect === 1)) return 198;
        if (!body || effect >= 0) return UNSAFE;
        // Keep the only banished card for the monster-effect response unless its revival adds a route.
        const banished = this.s.cards.filter(x => x.location === LOC.BANISHED);
        return banished.length > 1 || banished.some(x => face(x) && !!(attribute(x) & 0x30) &&
          (this.helpsDeploy(x) > 0 || this.interruptionValue(x.code) >= 90)) ? 183 : UNSAFE;
      case C.satelliteWarrior:
        return effect === 1 ? (body ? 220 : UNSAFE) : this.enemies.length ? 232 : UNSAFE;
      case C.psychicEndPunisher:
        return effect === 1 ? 230 : this.enemies.length && this.field.some(x => this.canSpendBody(x)) &&
          this.s.lp[0] > 1000 ? 227 : UNSAFE;
      case C.chengying: return this.enemies.length && this.enemyGrave.length ? 228 : UNSAFE;
      case C.omega:
        return effect === 0 ? (this.ownTurn && this.lethal() ? UNSAFE : 116) : 172;
      case C.shenshen: return body || effect === 0 ? 168 : UNSAFE;
      case C.swiftScarecrow: return !this.ownTurn && this.battlePhase ? 200 : UNSAFE;
      default: return UNSAFE;
    }
  }

  private wantsMiracleDraw(): boolean {
    return this.obs.deckTop === C.convergingWillsDragon && this.free > 0 &&
      this.field.some(c => face(c) && synchro(c) && race(c) === DRAGON && level(c) >= 8);
  }

  private hasMiracleTuner(): boolean {
    return this.free > 0 && !this.obs.used.has(`${C.arriveInLight}:${id(C.arriveInLight, 2)}`) &&
      this.hand.some(c => tuner(c) && (this.helpsDeploy(c) > 0 || this.revivalRoute(c) > 0));
  }

  private quickSynchro(c: Card, replace = false): number {
    if (this.s.phase !== MAIN1 && this.s.phase !== MAIN2 || replace && !this.extra().includes(C.stardustDragon)) return UNSAFE;
    const base = this.field.filter(x => !sameSlot(x, c));
    const required = replace ? printed(C.stardustDragon) : c;
    const reachable = this.extra().filter(code => code !== C.stardustDragon || !replace).flatMap(code =>
      [...synchroGroups(code, [...base, required], [required])].map(group => {
        const pending = this.enemyEffect ? assessPublicEffect(this.enemyEffect).priority : 0;
        const disrupts = code === C.satelliteWarrior && this.enemies.length > 0 ||
          code === C.chengying && this.enemyGrave.length > 0 && this.enemies.length > 0;
        const loss = group.filter(x => !sameSlot(x, required)).reduce((sum, x) => sum + this.interruptionValue(x.code) / 3, 0);
        return this.finishScore(code) + (disrupts ? Math.min(35, pending / 2) : 0) - loss;
      }));
    const best = Math.max(0, ...reachable);
    return best >= 125 && (!this.ownTurn || best >= 150) ? 181 + best / 7 : UNSAFE;
  }

  private changedLevelScore(c: Card, newLevel: number): number {
    if (newLevel <= 0 || c.location !== LOC.MZ || boss(c)) return UNSAFE;
    const position = this.synchroPosition();
    const field = this.field.map(x => sameSlot(x, c) ? { ...x, level: newLevel } : x);
    return this.routeValue({ ...position, field }, 2) - this.routeValue(position, 2) +
      (this.continuation(field) - this.continuation(this.field)) / 4;
  }

  private bestLevelShift(amount: number, decreaseOnly = false, eligible: (c: Card) => boolean = face): number {
    return Math.max(0, ...this.field.filter(c => face(c) && eligible(c)).flatMap(c => Array.from({ length: amount }, (_, i) => Math.max(
      this.changedLevelScore(c, level(c) - i - 1), decreaseOnly ? UNSAFE : this.changedLevelScore(c, level(c) + i + 1)))));
  }

  private accelLevelOptions(c: Card) {
    return this.deckTuners().map(t => {
      const delta = level(t);
      return { code: t.code, score: Math.max(this.changedLevelScore(c, level(c) + delta),
        this.changedLevelScore(c, level(c) - delta)) };
    });
  }

  private yesNo(): Decision {
    const { code, desc } = this.source;
    if (this.p.opcode === 13 && (desc === ATTACK_REPLAY || desc === DIRECT_ATTACK)) {
      const attacker = this.battleAttacker();
      const safe = !!attacker && this.ownTurn && this.battlePhase && !this.nightmarePain() &&
        (desc === DIRECT_ATTACK ? attack(attacker) > 0 :
          !this.foes.length && attack(attacker) > 0 || this.foes.some(c => this.battleValue(attacker, c) > 0));
      return this.yesNoResult(safe, desc === ATTACK_REPLAY ? 'Battle replay' : 'Direct attack', attacker?.code);
    }
    if (this.p.opcode === 13 && (!code || this.obs.resolving?.controller === 1 && code === this.obs.resolving.code))
      return this.yesNoResult(false, `Optional native question ${desc}`, code);
    if (!code) return this.fail('yes/no effect has no identifiable source');
    const c = this.p.card ? this.detail(this.p.card)
      : this.source.card ?? this.own.find(x => x.code === code) ?? printed(code);
    let yes: boolean;
    if (this.p.opcode === 13 && code === C.riteOfAramesir) yes = true;
    else if (this.p.opcode === 13 && code === C.onYourMark) yes = true;
    else if (this.p.opcode === 13 && code === C.convergingWillsDragon) yes = this.free > 0;
    else if (this.p.opcode === 13 && code === C.chengying)
      yes = this.grave.some(x => this.discardValue(x) > 30);
    else if (this.p.opcode === 13 && code === C.shootingMajestic)
      yes = this.foes.some(x => face(x) && !disabled(x));
    else yes = this.effectScore(c, desc) > 0;
    const result = this.yesNoResult(yes, `optional effect ${code}`, code);
    if (yes && this.p.opcode === 12 && this.obs.resolving?.code !== code) {
      this.obs.start({ code, desc, card: c });
      this.obs.activated(code, desc, c.location);
      if (code === C.calledBy) this.obs.calledTarget = this.calledTarget(c);
    }
    return result;
  }

  private yesNoResult(yes: boolean, reason: string, code?: number): Decision {
    const value = yes ? 1 : 0;
    if (this.choices.length && !this.choices.some(x => x.value === value)) return this.fail('invalid yes/no answers');
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${reason}`, code);
  }

  private searchValue(c: Card): number {
    const dup = this.hasHand(c.code) ? 54 : 0;
    switch (c.code) {
      case C.junkSynchron:
        return (this.riteLocked ? 105 : this.grave.some(x => level(x) === 2 && !tuner(x)) ? 245
          : this.hasHand(C.junkConverter) || this.hasHand(C.synchronCarrier) ? 214 : 156) - dup;
      case C.junkConverter: return (this.hand.some(tuner) && !this.riteLocked && this.inDeck(C.junkSynchron) ? 219 : 117) - dup;
      case C.assaultSynchron: return (this.s.lp[0] > 700 ? 180 + this.helpsDeploy(c) / 3 : 85) - dup;
      case C.stardustSynchron: return (this.field.some(x => !boss(x)) || this.hasHand(C.stardustTrail) ? 201 : 172) - dup;
      case C.revolutionSynchron:
        return 160 + Math.max(this.helpsDeploy(c), this.continuation([...this.field, { ...c, location: LOC.HAND }])) / 4 - dup;
      case C.jetSynchron: return 158 + this.helpsDeploy(c) / 3 - dup;
      case C.doppelwarrior: return (this.grave.some(x => level(x) <= 2) ? 184 : 133) - dup;
      case C.synchronCarrier: return (this.hand.some(x => x.code === C.junkSynchron) ? 196 : 129) - dup;
      case C.synchronExplorer: return (this.grave.some(x => level(x) === 3 && SYNCHRON_TUNERS.has(x.code)) ? 206 : 108) - dup;
      case C.diabellstar: return 188 - dup;
      case C.waterEnchantress: return (this.adventurer || this.hasHand(C.riteOfAramesir) ? 162 : 197) - dup;
      case C.gryphonRider: return (this.adventurer ? 240 : 165) - dup - (this.hasField(c.code) ? 85 : 0);
      case C.riteOfAramesir: return 220 - dup;
      case C.caligoClawCrow: return (this.field.some(x => attribute(x) === 0x20) ? 177 : 105) - dup;
      default: return 90 + (GENERIC_HANDTRAPS.has(c.code) ? 31 : 0) - dup;
    }
  }

  private smallWorldMatch(a: Card, b: Card): boolean {
    if (!type(a) || !type(b) || !level(a) || !level(b) || !race(a) || !race(b)) return false;
    return [level(a) === level(b), race(a) === race(b), attribute(a) === attribute(b),
      (a.baseAttack ?? PRINTED[a.code]?.[2] ?? a.attack) === (b.baseAttack ?? PRINTED[b.code]?.[2] ?? b.attack),
      (a.baseDefense ?? PRINTED[a.code]?.[3] ?? a.defense) === (b.baseDefense ?? PRINTED[b.code]?.[3] ?? b.defense)]
      .filter(Boolean).length === 1;
  }

  private smallWorldDeck(): Card[] {
    return [...new Set(this.deck.main)].filter(code => this.inDeck(code) && (type(printed(code)) & MONSTER))
      .map(code => printed(code, LOC.DECK));
  }

  private bridgeValue(bridge: Card, revealed?: Card, inventory = this.smallWorldDeck()): number {
    if (revealed && !this.smallWorldMatch(bridge, revealed)) return UNSAFE;
    return Math.max(UNSAFE, ...inventory.filter(c => (bridge.code !== c.code || this.inDeck(c.code) >= 2)
      && this.smallWorldMatch(bridge, c)).map(c => this.searchValue(c))) - this.searchValue(bridge) / 10;
  }

  private smallWorldPotential(): number {
    const inventory = this.smallWorldDeck();
    return Math.max(0, ...this.hand.filter(c => type(c) & MONSTER).map(c =>
      Math.max(UNSAFE, ...inventory.map(b => this.bridgeValue(b, c, inventory))) - this.searchValue(c)));
  }

  private discardValue(c: Card): number {
    if (c.code === C.dracoback && this.adventurer) return 222;
    if (c.code === C.waterEnchantress && this.inDeck(C.riteOfAramesir) && !this.adventurer) return 193;
    if (c.code === C.stardustTrail || c.code === C.quillboltHedgehog || c.code === C.levelEater) return 186;
    if (c.code === C.jetSynchron || c.code === C.revolutionSynchron) return 171;
    if (c.code === C.junkConverter && this.hasHand(C.junkSynchron)) return 180;
    if (c.code === C.junkConverter || c.code === C.doppelwarrior) return 55;
    if (c.code === C.wanted) return 169;
    if (c.code === C.junkSynchron && this.riteLocked) return 126;
    if (c.code === C.junkSynchron || c.code === C.assaultSynchron || c.code === C.gryphonRider) return 35;
    if (GENERIC_HANDTRAPS.has(c.code)) return 67;
    if (this.hand.filter(x => x.code === c.code).length > 1) return 143;
    return 96;
  }

  private materialCost(c: Card, src: number): number {
    if (c.controller === 0 && c.location === LOC.MZ && boss(c)) return UNSAFE;
    if (c.controller === 1) {
      return c.location === LOC.MZ || c.location === LOC.SZ
        ? -120 - publicFieldRemovalValue(publicCard(c), undefined, { mode: 'send' }) / 4 : -85;
    }
    if (c.location === LOC.HAND) return -190 + this.discardValue(c) / 3;
    if (c.code === TOKENS.adventurer && this.keepAdventurerToken()) return -265;
    if (token(c)) return -14;
    if ([C.doppelwarrior, C.junkConverter, C.rebornTengu, C.stardustTrail, C.tuningware].some(code => code === c.code))
      return -27 - Number(this.free < 2 && c.code === C.doppelwarrior) * 25;
    if (c.code === C.junkSpeeder || c.code === C.stardustCharge || c.code === C.accelSynchron) return -39;
    if (c.code === C.librarian) return -124;
    if (c.code === C.accelStardust) return -86;
    return -51 - attack(c) / 120 - (tuner(c) && src !== C.junkSpeeder ? 8 : 0);
  }

  private dumpValue(c: Card, src: number): number {
    if (src === C.foolishBurial && this.hasHand(C.junkSynchron) && !this.riteLocked &&
      this.extra().includes(C.junkSpeeder) && level(c) === 2 && !tuner(c) && this.canSendToGraveAsCost(c) &&
      !this.grave.some(x => level(x) === 2 && !tuner(x)))
      return c.code === C.junkConverter ? 265 : c.code === C.doppelwarrior ? 260 : 252;
    if (c.code === C.stardustTrail) return this.hasHand(C.stardustSynchron) ? 243 : 172;
    if (c.code === C.junkConverter) return this.hasHand(C.junkSynchron) && !this.riteLocked ? 239 : 120;
    if (c.code === C.jetSynchron) return src === C.shootingRiser ? 137 : 217;
    if (c.code === C.waterEnchantress) return this.hasHand(C.riteOfAramesir) ? 150 : 230;
    if (c.code === C.quillboltHedgehog || c.code === C.levelEater) return 207;
    if (c.code === C.doppelwarrior) return this.hasHand(C.junkSynchron) ? 205 : 127;
    if (c.code === C.revolutionSynchron || c.code === C.stardustXiaolong) return 186;
    if (c.code === C.stardustSynchron) {
      if ((src === C.stardustIllumination || src === C.foolishBurial) && this.hasHand(C.quillboltHedgehog) &&
        !this.hasHand(c.code) && !this.grave.some(x => x.code === c.code) && this.canSendToGraveAsCost(c)) return 253;
      return this.field.some(x => !boss(x)) ? 190 : 154;
    }
    return 95;
  }

  private reviveValue(c: Card): number {
    if (c.code === C.doppelwarrior && this.free >= 2 && !tuner(c)) return 218 + this.helpsDeploy(c) / 4;
    if (c.code === C.junkConverter) return 199 + this.helpsDeploy(c) / 4;
    if (c.code === C.assaultSynchron) return 180 + this.helpsDeploy(c) / 2;
    if (c.code === C.jetSynchron) return 181 + this.helpsDeploy(c) / 2;
    if (boss(c)) return 207 + this.finishScore(c.code) / 10;
    return 124 + attack(c) / 100 + this.helpsDeploy(c) / 2;
  }

  private selectionScore(c: Card, src: number): number {
    const { desc } = this.source;
    const field = c.location === LOC.MZ || c.location === LOC.SZ;
    if (src === C.arriveInLight && (c.location === LOC.DECK || c.location === LOC.HAND) &&
      (this.obs.selectionHint === 507 || this.p.hint?.includes('返回卡组') || !desc))
      return c.code === C.convergingWillsDragon ? 242 : 110;
    if (src === C.synchroDilemma && desc === id(src, 0)) {
      if (this.obs.selectionHint === 504 || this.p.hint?.includes('送去墓地') || c.location === LOC.MZ)
        return this.dilemmaSendCost(c) ? (c.location === LOC.HAND ? this.discardValue(c) : this.materialCost(c, src)) : UNSAFE;
      if (this.obs.selectionHint === 509 || this.p.hint?.includes('特殊召唤')) return this.reviveValue(c);
    }
    if (src === C.synchroDilemma && desc === id(src, 1) && field) {
      const spell = this.own.find(x => x.code === src && x.location === LOC.SZ && face(x));
      if (spell && !this.dilemmaDestroyTarget(c, spell)) return UNSAFE;
    }
    if (src === C.crimsonDragon) {
      if (c.controller === 0 && c.location === LOC.DECK) return c.code === C.synchroWorld ? 210 : 115;
      if (c.location === LOC.EXTRA) return c.controller === 0 && synchro(c) && race(c) === DRAGON
        && c.code !== C.crimsonDragon && c.code !== C.cosmicQuasar
        && (this.obs.crimsonLevel === undefined || level(c) === this.obs.crimsonLevel) ? this.crimsonScore(c.code) : UNSAFE;
      return c.location === LOC.MZ ? this.crimsonAnchor(c) : UNSAFE;
    }
    if (src === C.disPater && c.location === LOC.BANISHED) {
      if (desc === id(src, 0) || desc === id(src, 1)) {
        const negate = desc === id(src, 0);
        return c.controller === Number(negate) ? (negate ? 160 + publicGraveRemovalValue(publicCard(c))
          : 150 + this.discardValue(c) / 5 - (boss(c) ? 80 : 0)) : UNSAFE;
      }
      return this.reviveValue(c);
    }
    if (c.controller === 1) {
      if (src === C.calledBy && c.location === LOC.GY) {
        const target = this.obs.calledTarget ?? this.calledTarget(this.source.card ?? printed(src), this.pool);
        return 138 + (c.code === target?.code ? 180 + Number(sameSlot(c, target)) * 500 : 0) +
          publicGraveRemovalValue(publicCard(c));
      }
      if (src === artworkCode(C.monsterReborn) && c.location === LOC.GY) return this.reviveValue(c);
      if (field && NEGATION_TARGETS.has(src)) {
        if (!face(c) || disabled(c) || src !== C.cosmicQuasar && c.location !== LOC.MZ) return UNSAFE;
        const active = this.enemyEffect?.card === c.code && this.enemyEffect.sequence === c.sequence && this.enemyEffect.location === c.location;
        return 151 + Number(active) * 85 + publicNegationTargetValue(publicCard(c));
      }
      if (field) return 127 + Number(c.code === NIGHTMARE_PAIN && this.nightmarePain()) * 140 + publicFieldRemovalValue(publicCard(c), undefined, {
        mode: BOARD_REMOVAL.get(src) ?? 'destroy', cards: this.s.cards, chains: this.obs.chain.map(publicLink),
      });
      if (c.location === LOC.GY || c.location === LOC.BANISHED) return 124 + publicGraveRemovalValue(publicCard(c));
      return 85 + this.searchValue(c) / 4;
    }
    if (c.location === LOC.EXTRA) {
      if (src === C.synchroOvertake) return c.code === C.junkWarrior ? 231 : c.code === C.accelStardust ? 196 : 110;
      if (src === C.cosmicQuasar) return this.crimsonScore(c.code);
      if (src === C.accelStardust && c.code === C.stardustDragon) return 240;
      if (src === C.accelStardust || src === C.formulaSynchron || src === C.accelSynchron || src === C.shootingRiser)
        return this.specialScore(c);
      return this.crimsonScore(c.code);
    }
    if (src === C.smallWorld) {
      const inventory = this.smallWorldDeck();
      if (c.location === LOC.HAND) return Math.max(UNSAFE, ...inventory.map(b => this.bridgeValue(b, c, inventory)))
        - this.searchValue(c) / 2;
      if (this.obs.bridge) return this.searchValue(c);
      return this.bridgeValue(c, this.obs.picked, inventory);
    }
    if (src === C.synchroOvertake) return (c.code === C.junkSynchron ? 70 : 0) + this.searchValue(c) + this.helpsDeploy(c) / 3;
    if (c.location === LOC.DECK) {
      switch (src) {
        case C.onYourMark: case C.tuning:
          if (c.code === C.junkSynchron && !this.hasHand(c.code) && !this.riteLocked &&
            this.hasHand(C.foolishBurial) && !this.obs.used.has(`${C.foolishBurial}:0`) &&
            this.extra().includes(C.junkSpeeder) && this.deck.main.some(code => {
              const target = printed(code, LOC.DECK);
              return level(target) === 2 && !tuner(target) && this.inDeck(code) > 0 && this.canSendToGraveAsCost(target);
            })) return 248;
          return this.searchValue(c);
        case C.foolishBurial: return this.dumpValue(c, src);
        case C.shootingRiser: {
          const riser = this.field.find(x => x.code === src) ?? printed(src);
          const levelPayoff = this.changedLevelScore(riser, level(riser) - level(c));
          const reserved = c.code === C.stardustTrail && this.hasHand(C.stardustSynchron) ||
            c.code === C.waterEnchantress && !this.hasHand(C.riteOfAramesir) ||
            [C.jetSynchron, C.revolutionSynchron, C.stardustSynchron, C.quillboltHedgehog,
              C.levelEater, C.junkConverter].some(code => code === c.code);
          return 2 * Math.max(0, levelPayoff) + this.dumpValue(c, src) / 3 - Number(reserved && this.ownTurn) * 85;
        }
        case C.accelSynchron: {
          const accel = this.field.find(x => x.code === src) ?? printed(src);
          const change = this.accelLevelOptions(accel).find(x => x.code === c.code)?.score ?? 0;
          return this.dumpValue(c, src) + Math.max(0, change) * 2;
        }
        case C.stardustIllumination: return this.dumpValue(c, src);
        case C.arriveInLight: return c.code === C.convergingWillsDragon ? 242 : 110;
        case C.convergingWillsDragon: return c.code === C.stardustXiaolong ? 207 : 110 + this.helpsDeploy(c) / 3;
        case C.diabellstar: return c.code === C.originalSinfulSpoils ? 240 : c.code === C.wanted ? 190 : 115;
        case C.originalSinfulSpoils: case C.oneForOne: return c.code === C.jetSynchron ? 230 : this.reviveValue(c);
        case C.stardustSynchron:
          return c.code === C.stardustIllumination ? 215 : c.code === C.arriveInLight ? 195 : 150;
        case C.wanted: return c.code === C.diabellstar ? 222 : UNSAFE;
        case C.riteOfAramesir: return c.code === C.fatefulAdventure ? 235 : UNSAFE;
        default: return this.searchValue(c);
      }
    }
    if (c.location === LOC.HAND) {
      if (src === C.arriveInLight && desc === id(src, 0) || src === C.soulCharge ||
          src === C.celestialDoubleStar || src === C.stardustXiaolong || src === C.doppelwarrior ||
          src === C.synchroDilemma && desc === id(src, 1)) return this.reviveValue(c);
      if (src === C.originalSinfulSpoils && c.code === C.jetSynchron) return 234;
      if (src === C.junkConverter && (c.code === src || !tuner(c))) return UNSAFE;
      if (src === C.fatefulAdventure && c.code === C.dracoback) return this.adventurer ? 250 : 130;
      if (src === C.wheelSynchron) return GENERIC_HANDTRAPS.has(c.code) ? -200
        : Math.max(this.normalScore(c), 70 + this.helpsDeploy(c) / 2 + Number(!tuner(c)) * 15 + attack(c) / 100);
      return this.discardValue(c);
    }
    if (c.location === LOC.GY || c.location === LOC.BANISHED) {
      switch (src) {
        case C.accelStardust: case C.junkConverter: case C.martialMetalMarcher:
          return this.reviveValue(c) + this.revivalRoute(c) * 1.65;
        case C.potOfAvarice:
          return c.code === C.junkSpeeder ? 250 : synchro(c) ? 177 + this.finishScore(c.code) / 7
            : 111 + this.searchValue(c) / 8 - this.dumpValue(c, src) / 6;
        case C.shenshen: return 150 - this.dumpValue(c, src) / 3 - (synchro(c) ? 32 : 0);
        case C.wanted: return c.code === C.originalSinfulSpoils ? 240 : 126;
        case C.originalSinfulSpoils: return c.code === C.diabellstar ? 225 : this.reviveValue(c);
        case C.omega: return this.dumpValue(c, src);
        case C.chengying: return 190 - this.dumpValue(c, src) / 3;
        case C.waterEnchantress: return c.code === C.riteOfAramesir ? 233 : UNSAFE;
        default: return this.reviveValue(c);
      }
    }
    if (field) {
      if (src === C.stardustSynchron && c.location === LOC.MZ)
        return this.canReleaseForStardust(c) ? this.materialCost(c, src) + this.stardustTributeFollowup(c) : UNSAFE;
      if ((src === C.diabellstar || src === C.originalSinfulSpoils || src === C.psychicEndPunisher) &&
        c.location === LOC.MZ && !this.canSpendBody(c)) return UNSAFE;
      if ((src === C.diabellstar || src === C.originalSinfulSpoils) && c.location === LOC.SZ &&
        !this.canSpendBackrow(c)) return UNSAFE;
      if (src === C.dracoback) {
        if (c.location !== LOC.MZ || !face(c)) return UNSAFE;
        if (c.code === TOKENS.adventurer) return 300;
        return 135 + Number(!(type(c) & 0x20)) * 50 + attack(c) / 100 + Number(boss(c)) * 10;
      }
      if (src === C.fatefulAdventure || src === C.riteOfAramesir)
        return c.code === TOKENS.adventurer ? 240 : UNSAFE;
      if (src === C.assaultSynchron) return this.reviveValue(c);
      if (src === C.levelEater || src === C.stardustIllumination || src === C.wheelSynchron || src === C.synchroWorld) {
        const down = src === C.wheelSynchron ? 4 : 1;
        const up = src === C.wheelSynchron || src === C.levelEater ? 0 : 1;
        return 130 + Math.max(...Array.from({ length: down + up }, (_, i) =>
          this.changedLevelScore(c, level(c) + (i < down ? -i - 1 : i - down + 1))));
      }
      const guard = guardBossCostScore(c, src, boss);
      if (guard !== undefined) return guard < 0 ? UNSAFE : guard;
      if (c.code === TOKENS.adventurer && this.keepAdventurerToken()) return UNSAFE;
      if (c.location === LOC.SZ) {
        if (src === C.originalSinfulSpoils && c.code === C.fatefulAdventure && this.adventurer)
          return this.hasField(C.gryphonRider) ? 181 : 105;
        if (c.code === C.wanted) return 167;
        if (c.code === C.onYourMark || c.code === C.dracoback) return 152;
      }
      if (src === C.originalSinfulSpoils && c.code === C.rebornTengu) return 218;
      return 128 + this.materialCost(c, src) / 3;
    }
    return 35;
  }

  private pick(indices: number[], reason: string, src: number): Decision {
    const first = this.pool[indices[0]];
    if (first && src === C.smallWorld) {
      if (first.location === LOC.HAND) this.obs.picked = first;
      else if (!this.obs.bridge) this.obs.bridge = first;
    } else if (first && src === C.crimsonDragon && first.location === LOC.MZ) {
      this.obs.crimsonLevel = level(first);
    } else if (first && (src === C.accelSynchron || src === C.synchroOvertake || src === C.stardustIllumination ||
      src === C.synchroWorld || src === C.wheelSynchron)) {
      this.obs.picked = first;
    }
    if (first?.location === LOC.EXTRA &&
      (src === C.accelStardust || src === C.accelSynchron || src === C.shootingRiser || src === C.formulaSynchron)) {
      this.obs.synchroTarget = first.code;
    }
    return this.emit({ indices }, reason, first?.code || src);
  }

  private speederGroup(min: number, max: number): number[] | undefined {
    const selectedLevels = new Set(this.selected.map(level));
    const limit = Math.min(max - this.selected.length, this.free - this.selected.length);
    const groups = new Map<number, number[]>();
    for (const [i, c] of this.pool.entries()) {
      const lv = level(c);
      if (c.controller !== 0 || c.location !== LOC.DECK || !tuner(c) || !SYNCHRON_TUNERS.has(c.code)
        || !lv || selectedLevels.has(lv)) continue;
      const group = groups.get(lv) ?? [];
      if (!group.some(j => this.pool[j].code === c.code)) group.push(i);
      groups.set(lv, group);
    }
    let candidate: { indices: number[]; score: number } | undefined;
    const position = this.synchroPosition();
    const entries = [...groups.values()];
    const visit = (i: number, indices: number[]) => {
      if (i === entries.length) {
        if (indices.length < Math.max(0, min - this.selected.length)) return;
        const additions = [...this.selected, ...indices.map(j => this.pool[j])];
        const body = this.field.some(x => x.code === C.junkSpeeder) ? this.field
          : this.deploy(this.field, printed(C.junkSpeeder), true) ?? this.field;
        const field = additions.reduce((board, c) => this.deploy(board, c) ?? board, body);
        const score = this.routeValue({ ...position, field }, 3) + this.continuation(field) / 5 +
          additions.reduce((sum, c) => sum + (c.code === C.jetSynchron ? 14 : c.code === C.revolutionSynchron ? 11
            : c.code === C.stardustSynchron ? 10 : c.code === C.assaultSynchron ? 8 : 4), 0) +
          indices.length * 45;
        if (!candidate || score > candidate.score) candidate = { indices, score };
        return;
      }
      visit(i + 1, indices);
      if (indices.length >= limit) return;
      for (const j of entries[i]) visit(i + 1, [...indices, j]);
    };
    if (limit < 0) return undefined;
    visit(0, []);
    return candidate?.indices;
  }

  private selection(): Decision {
    if (!Array.isArray(this.p.cards)) return this.fail('missing selection candidates');
    const { code: src, desc } = this.source;
    const min = this.p.min ?? 1, max = this.p.max ?? min;
    if (!integer(min, 0, 255) || !integer(max, this.p.opcode === 20 ? 0 : min, 255))
      return this.fail('invalid selection bounds');
    const toggle = this.p.opcode === 26;
    const battleTarget = !toggle && this.p.opcode === 15
      && (!src || this.obs.selectionHint === ATTACK_TARGET_HINT || this.p.hint?.includes('攻击的对象'))
      && isBattleAttackTargetPrompt(this.ownTurn, this.battlePhase, this.obs.chain.length, min, max, this.pool);
    if (battleTarget) {
      const attacker = this.battleAttacker() ?? ranked(this.field.filter(c => ((c.position ?? POS.ATTACK) & POS.ATTACK)),
        c => this.swing(c))[0]?.item;
      const pick = attacker && ranked(this.pool, c => this.battleValue(attacker, c))[0];
      if (!pick || !Number.isFinite(pick.score) || pick.score <= 0) {
        if (this.p.cancelable && this.pool.length) return this.emit({ cancel: true }, 'Withdraw attack with no safe target');
        const forced = ranked(this.pool, c => attacker ? -this.forcedBattleLoss(attacker, c) : -attack(c))[0];
        return this.pick([forced.index], `Resolve compulsory battle against ${forced.item.code}`, 0);
      }
      return this.pick([pick.index], `Attack target ${pick.item.code}`, 0);
    }

    const material = isMaterialSelectionPrompt(this.p.opcode, src, this.pool, NON_MATERIAL_TOGGLES, NO_FUSION_SOURCES)
      || this.p.opcode === 15 && !!this.obs.synchroTarget && this.pool.every(c => c.controller === 0 &&
        (c.location === LOC.MZ || c.location === LOC.HAND));
    if (src === C.junkSpeeder && desc !== id(src, 1) &&
        [...this.pool, ...this.selected].every(c => c.location === LOC.DECK)) {
      const group = this.speederGroup(min, max);
      if (group?.length) return this.pick(toggle ? group.slice(0, 1) : group, 'Recruit distinct Synchron levels', src);
      if (group && toggle && this.p.finishable) return this.emit({ cancel: true }, 'Finish Speeder tuner recruitment', src);
      if (group && !toggle) return this.pick(group, 'No additional Speeder tuners fit', src);
      return this.fail('Speeder recruitment cannot meet native count with distinct tuner levels');
    }

    const paired = src === C.psychicEndPunisher || src === C.chengying;
    const groupRole = (c: Card) => src === C.psychicEndPunisher ? c.controller : Number(c.location === LOC.GY);
    const target = this.obs.synchroTarget;
    const board = target ? [...this.field, ...this.hand.filter(c => c.code === C.revolutionSynchron)] : [];
    // The core's first tuner offer can lead to a group whose only completion consumes a protected boss.
    // Use the same safe recipe that admitted the summon command when ranking its first material.
    const hasRecipe = material && target !== 0 && !!PRINTED[target] && synchroRecipe(target, board, this.selected);
    let scores = ranked(this.pool, c => {
      if (!material) return this.selectionScore(c, src);
      if (src === C.diabellstar && (!this.canSendToGraveAsCost(c) ||
        c.location !== LOC.HAND && !this.canSpendBody(c) && !this.canSpendBackrow(c))) return UNSAFE;
      if (hasRecipe && !synchroRecipe(target, board, [...this.selected, c])) return UNSAFE;
      const cost = this.materialCost(c, src);
      if (!Number.isFinite(cost) || !hasRecipe) return cost;
      return cost + Math.max(0, this.plannedSummon(target, [...this.selected, c])) * 0.9;
    });
    scores = scores.filter(x => Number.isFinite(x.score));
    if (toggle) {
      const bad = this.selected.findIndex(c => c.controller === 0 && c.location === LOC.MZ && boss(c) &&
        (material || src === C.psychicEndPunisher));
      if (bad >= 0) return this.emit({ indices: [this.pool.length + bad] }, 'Deselect protected terminal', this.selected[bad].code);
      if (paired) {
        const roles = new Set(this.selected.map(groupRole));
        scores = scores.filter(x => !roles.has(groupRole(x.item)));
        if (this.p.finishable && this.selected.length >= min && roles.size === 2
          && shouldStopPairedUnselect(this.selected, this.pool, boss))
          return this.emit({ cancel: true }, 'Finish paired removal with both targets', src);
      }
      const chosen = scores[0];
      const finish = this.p.finishable && this.selected.length >= min && (!paired || new Set(this.selected.map(groupRole)).size === 2);
      const fill = src === C.soulCharge || src === C.celestialDoubleStar || src === C.satelliteWarrior
        || src === C.cosmicQuasar || src === C.stardustXiaolong;
      if (finish && (!fill || !chosen || this.selected.length >= max || this.selected.length >= this.revivalLimit(src)))
        return this.emit({ cancel: true }, `Finish selection for ${src} with ${this.selected.length} cards`, src);
      if (chosen && this.selected.length < max) return this.pick([chosen.index], `Select ${chosen.item.code} for ${src}`, src);
      if (this.p.cancelable && material && !this.p.finishable && (this.pool.length || this.selected.length)) {
        if (target) this.obs.rejectedSummons.add(this.summonSignature(target));
        return this.emit({ cancel: true }, 'Abandon optional material selection to preserve terminals', src);
      }
      return this.fail('toggle has no valid safe continuation');
    }

    if (this.p.opcode === 20) {
      const chosen: number[] = [];
      let releases = 0;
      for (const item of scores) {
        if (chosen.length >= max || releases >= min) break;
        const tribute = item.item.tribute ?? 1;
        if (!integer(tribute, 1, 255)) return this.fail('invalid tribute value');
        chosen.push(item.index);
        releases += tribute;
      }
      if (releases >= min) return this.pick(chosen, 'Choose tribute materials', src);
      // A double-release body may meet the native release total when the cheap ones cannot.
      const enough = [...scores].sort((a, b) => (b.item.tribute ?? 1) - (a.item.tribute ?? 1)).slice(0, max);
      if (enough.reduce((sum, x) => sum + (x.item.tribute ?? 1), 0) >= min)
        return this.pick(enough.map(x => x.index), 'Meet required release value', src);
      if (this.p.cancelable && this.pool.length) return this.emit({ cancel: true }, 'Decline optional tribute of a protected terminal', src);
      return this.fail('insufficient safe tribute value');
    }

    const forcedShortfall = this.p.opcode === 15 && !this.p.cancelable &&
      scores.length < min && this.pool.length >= min;
    if (forcedShortfall) {
      // Protection is a preference once the core requires a choice from this pool.
      const preferred = new Set(scores.map(x => x.index));
      const remaining = ranked(this.pool, c => c.controller === 1 ? 0
        : -attack(c) / 100 - (disabled(c) ? 0 : this.interruptionValue(c.code)));
      scores.push(...remaining.filter(x => !preferred.has(x.index)));
    }

    let take = min;
    if (!forcedShortfall && (src === C.soulCharge || src === C.celestialDoubleStar || src === C.stardustXiaolong ||
        src === C.satelliteWarrior || src === C.cosmicQuasar)) {
      take = Math.max(min, Math.min(max, scores.length, this.revivalLimit(src)));
    }
    if (paired && take >= 2 && this.pool.some(c => groupRole(c) === 0) && this.pool.some(c => groupRole(c) === 1)) {
      const first = scores.find(x => groupRole(x.item) === 0);
      const second = scores.find(x => groupRole(x.item) === 1);
      if (first && second && take === 2) return this.pick([first.index, second.index], 'Select both removal targets', src);
      return this.fail('no safe pair of removal targets');
    }
    if (scores.length < take) {
      if (this.p.cancelable && material && target && this.pool.length) {
        this.obs.rejectedSummons.add(this.summonSignature(target));
        return this.emit({ cancel: true }, `Withdraw summon ${target} with no terminal-safe native material`, target);
      }
      if (this.p.cancelable && this.pool.length && this.pool.every(c => boss(c) && c.controller === 0))
        return this.emit({ cancel: true }, 'Decline optional payment with protected terminal', src);
      return this.fail(`selection for ${src} requires ${take} safe cards`);
    }
    const reason = forcedShortfall ? `Complete compulsory selection of ${take} for ${src}` : `Select ${take} for ${src}`;
    return this.pick(scores.slice(0, take).map(x => x.index), reason, src);
  }

  private revivalLimit(src: number): number {
    if (src === C.satelliteWarrior && this.pool.some(c => c.controller === 1)) return this.pool.length + this.selected.length;
    if (src === C.cosmicQuasar) return this.pool.length + this.selected.length;
    if (src === C.soulCharge) return Math.min(this.free, Math.floor((this.s.lp[0] - 1) / 1000));
    return this.free;
  }

  private materialSum(): Decision {
    const { target, mode = 0, min = 0, max = 0, mandatory = [] } = this.p;
    if (!integer(target, 1, 0xffffffff) || !integer(mode, 0, 1) || !integer(min, 0, 63) ||
        !integer(max, 0, 255) || (mode === 0 && max > 0 && min > max) || !Array.isArray(this.p.cards) || mandatory.length > 63)
      return this.fail('malformed SELECT_SUM');
    const fixed = mandatory.map(c => this.detail(c));
    const src = this.obs.synchroTarget || this.source.code;
    if (fixed.some(c => !Number.isFinite(this.materialCost(c, src)))) return this.fail('protected terminal is mandatory material');
    const planMaterial = mode === 0 && this.pool.length <= 9 && !!PRINTED[src] && level(printed(src)) === target &&
      [...fixed, ...this.pool].every(c => c.controller === 0 && (c.location === LOC.HAND || c.location === LOC.MZ));
    const limit = Math.min(63 - fixed.length, mode === 1 || max === 0 ? this.pool.length : max);
    type Group = { indices: number[]; sum: number; low: number; smallest: number; score: number };
    const empty: Group = { indices: [], sum: 0, low: 0, smallest: Infinity, score: 0 };
    let groups = new Map<string, Group>([['empty', empty]]);
    for (const [index, c] of [...fixed, ...this.pool].entries()) {
      const forced = index < fixed.length;
      const cost = this.materialCost(c, src);
      if (!Number.isFinite(cost)) continue;
      if (c.parameter !== undefined && !integer(c.parameter, -0x80000000, 0xffffffff))
        return this.fail('invalid SELECT_SUM parameter');
      const values = levelValues(c);
      const low = Math.min(...values), high = Math.max(...values);
      if (high <= 0) return this.fail('SELECT_SUM material has no level value');
      const next = forced ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!forced && g.indices.length >= limit) continue;
        for (const lv of mode === 0 ? values : [high]) {
          const sum = g.sum + lv, floor = g.low + low, smallest = Math.min(g.smallest, low);
          if (mode === 0 ? sum > target : floor - smallest >= target) continue;
          const indices = forced ? g.indices : [...g.indices, index - fixed.length];
          const score = g.score + cost;
          const key = mode === 0 ? `${indices.length}:${sum}${planMaterial ? ':' + indices.join(',') : ''}`
            : `${indices.length}:${sum}:${floor}:${smallest}`;
          if (score > (next.get(key)?.score ?? UNSAFE)) next.set(key, { indices, sum, low: floor, smallest, score });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => g.indices.length + fixed.length > 0 && (mode === 1
      ? g.sum >= target : g.sum === target && (g.indices.length >= min || g.indices.length === 0 && fixed.length > 0)))
      .map(g => ({ ...g, score: g.score + (planMaterial
        ? Math.max(0, this.plannedSummon(src, [], [...fixed, ...g.indices.map(i => this.pool[i])])) * 0.9 : 0) }))
      .sort((a, b) => b.score - a.score || a.indices.length - b.indices.length)[0];
    if (!best) return this.fail(`no safe legal SELECT_SUM for ${target}`);
    return this.emit({ indices: best.indices }, `Select materials totaling ${target} for ${src}`, src);
  }

  private option(): Decision {
    if (!this.choices.length) return this.fail('empty option prompt');
    const { code: src } = this.source;
    const picked = this.obs.picked;
    const additionalNormal = this.choices.find(choice => textDescription(choice) === id(C.synchronCarrier, 0));
    if (additionalNormal && this.choices.some(choice => textDescription(choice) === NORMAL_SUMMON_OPTION ||
      choice.label === '通常召唤'))
      return this.emit({ value: additionalNormal.value }, 'Use Synchron Carrier’s additional Normal Summon', C.synchronCarrier);
    const score = (choice: Choice): number => {
      const desc = textDescription(choice);
      const which = desc - src * 16;
      const label = choice.label;
      switch (src) {
        case C.synchroOvertake:
          if (desc === 1190 || /加入手卡/.test(label)) return picked && this.taxCost(picked.location) ? 245 : !this.riteLocked && this.grave.some(c => level(c) === 2 && !tuner(c))
            && (!picked || picked.code === C.junkSynchron) ? 230 : 120;
          if (desc === 1152 || /特殊召唤/.test(label)) return this.free > 0 && (!picked || !this.taxCost(picked.location)) ? 216 : 80;
          break;
        case C.stardustIllumination:
          if (desc === 1152) return 170 + (picked ? this.helpsDeploy(picked) : 0);
          if (desc === 1191) return picked && picked.code === C.stardustTrail && this.hasHand(C.stardustSynchron) ? 245 : 130;
          if (picked && [1, 2].includes(which)) return 100 + this.changedLevelScore(picked, level(picked) + (which === 1 ? 1 : -1));
          break;
        case C.fatefulAdventure:
          if (desc === 1190 || /加入手卡/.test(label)) return 100;
          if (which === 2 || /装备/.test(label)) return 220;
          break;
        case C.tripleTacticsTalent:
          if (which === 0 || /抽.*2/.test(label)) return this.ownTurn && this.s.turn > 1 && this.enemies.length ? 120 : 210;
          if (which === 1 || /控制权/.test(label)) return this.s.turn > 1 && this.foes.some(c => face(c) && attack(c) > 1500) ? 231 : 105;
          if (which === 2 || /手卡/.test(label)) return this.field.some(boss) && this.s.turn === 1 ? 225 : 135;
          break;
        case C.accelSynchron: case C.synchroWorld: {
          const accel = this.field.find(c => c.code === C.accelSynchron);
          const target = src === C.accelSynchron ? accel : picked;
          const delta = src === C.accelSynchron && picked ? level(picked) : 1;
          const up = src === C.accelSynchron ? which === 2 : which === 4;
          const down = src === C.accelSynchron ? which === 3 : which === 5;
          if (target && (up || down)) return 100 + this.changedLevelScore(target, level(target) + (up ? delta : -delta));
          break;
        }
        case C.wheelSynchron: {
          const delta = /^\d+$/.test(label) ? Number(label) : desc;
          if (picked && integer(delta, 1, 4)) return 100 + this.changedLevelScore(picked, level(picked) - delta);
          break;
        }
        case C.arriveInLight:
          if (which === 1 || /抽/.test(label)) {
            if (this.wantsMiracleDraw()) return (this.obs.resolving?.chainIndex ?? 1) === 1 ? 248 : 96;
            return 181;
          }
          if (which === 2 || /特殊召唤/.test(label)) return this.hasMiracleTuner() ? 219 : 101;
          break;
      }
      return UNSAFE;
    };
    const options = ranked(this.choices, score);
    const best = options[0];
    if (this.choices.length > 1 && best.score === UNSAFE) return this.fail(`unscored options for ${src}`);
    if (src === C.arriveInLight && (textDescription(best.item) === id(src, 2) || /特殊召唤/.test(best.item.label)))
      this.obs.used.add(`${src}:${id(src, 2)}`);
    return this.emit({ value: best.item.value }, `Option ${best.item.label} for ${src}`, src);
  }

  private places(): Decision {
    const places = this.p.places ?? [], count = this.p.count || 1;
    if (!integer(count, 1, places.length) || !places.every(validPlace)) return this.fail('invalid zone selection');
    const best = ranked(places, c => {
      const oppositeSet = this.enemies.some(x => x.location === LOC.SZ && !face(x) && x.sequence === 4 - c.sequence);
      if (this.p.opcode === 24) return 110 * c.controller + 30 * Number(c.location === LOC.MZ) - Math.abs(c.sequence - 2);
      const fromExtra = this.obs.intent?.card?.location === LOC.EXTRA;
      return (c.controller === 0 ? 200 : 0) + (c.location === LOC.MZ && fromExtra && c.sequence >= 5 ? 30 : 0)
        - (c.location === LOC.SZ && c.controller === 0 && this.obs.impermColumns.has(c.sequence) ? 250 : 0)
        - (c.location === LOC.SZ && oppositeSet ? 20 : 0) - Math.abs(c.sequence - 2);
    });
    return this.emit({ indices: best.slice(0, count).map(x => x.index) }, `Choose ${count} zones`);
  }

  private position(): Decision {
    const c = this.p.card ? this.detail(this.p.card) : printed(this.source.code);
    const battle = this.ownTurn && this.s.turn > 1 && this.s.phase < MAIN2 && this.swing(c) > 0;
    const preferAttack = !this.nightmarePain() && (battle || attack(c) >= 2300 && attack(c) >= defense(c));
    const order = preferAttack ? [1, 4, 8, 2] : [4, 1, 8, 2];
    const value = order.find(pos => this.choices.some(x => x.value === pos));
    if (value === undefined) return this.fail('no valid position');
    return this.emit({ value }, `Position ${c.code} as ${value}`, c.code);
  }

  private sort(): Decision {
    if (!this.pool.length) return this.fail('empty native sort');
    const order = ranked(this.pool, c => this.p.opcode === 25 ? this.searchValue(c) :
      c.code === C.junkSpeeder ? 210 : c.code === C.junkConverter ? 145
        : c.code === C.doppelwarrior ? 130 : c.code === C.librarian ? 100 : 112);
    return this.emit({ indices: order.map(x => x.index) }, this.p.opcode === 21 ? 'Order simultaneous triggers' : 'Order revealed cards');
  }

  private counters(): Decision {
    const count = this.p.count;
    if (!integer(count, 1) || !this.pool.length || this.pool.some(c => !integer(c.available)))
      return this.fail('malformed counter selection');
    let remaining = count;
    const counts = this.pool.map(c => {
      const take = Math.min(remaining, c.available ?? 0);
      remaining -= take;
      return take;
    });
    if (remaining) return this.fail('insufficient counters');
    return this.emit({ counts }, 'Pay required signal counters', this.source.code);
  }

  private declare(): Decision {
    if (this.p.opcode === 142) {
      const src = this.source.code;
      if (src !== C.crossout) return this.fail(`unsupported card declaration for ${src}`);
      const code = this.enemyEffect?.card;
      if (!code || this.inDeck(code) <= 0)
        return this.fail('Crossout declaration has no matching card remaining in deck');
      // The Lua filter enumerates physical passcodes followed by OPCODE_ISCODE.
      const filters = this.p.filters ?? [];
      const candidates = filters.filter((_, i) => filters[i + 1] === 0x40000100);
      const physical = candidates.find(value => value === code) ?? candidates.find(value => artworkCode(value) === code);
      if (candidates.length && physical === undefined) return this.fail('Crossout filter does not allow the reactive target');
      return this.emit({ value: physical ?? code }, `Declare ${code} for Crossout`, code);
    }
    if (this.p.opcode === 143) return this.option();
    const field = this.p.opcode === 140 ? race : attribute, count = this.p.count;
    if (!integer(count, 1, this.choices.length)) return this.fail('invalid race/attribute declaration');
    const order = ranked(this.choices, c => this.foes.filter(x => face(x) && !!(field(x) & c.value)).length);
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, 'Declare visible opponent race or attribute');
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) return this.fail('invalid prompt owner or RETRY');
    if (this.choices.some(x => !x || !integer(x.value, -1, 0xffffffff) || typeof x.label !== 'string' ||
        x.card != null && !validCard(x.card))) return this.fail('invalid native choice');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.materialSum();
      case 132: {
        const pick = this.choices.find(x => x.label.includes('剪刀')) ?? this.choices.find(x => x.value === 2);
        if (!pick) return this.fail('invalid rock-paper-scissors choices');
        return this.emit({ value: pick.value }, 'Opening rock-paper-scissors');
      }
      case 140: case 141: case 142: case 143: return this.declare();
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class SynchronPilot {
  private readonly deck: SynchronDeck;
  private readonly observation = new Observation();
  private readonly trace: { opcode: number; turn: number; code?: number; reason: string }[] = [];
  private decisions = 0;

  constructor(deck: SynchronDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7ffffffe))))
      throw new Error('SynchronPilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(n => integer(n, -0x7fffffff, 0x7fffffff)) ||
        !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) || !Array.isArray(history))
      throw new Error('SynchronPilot: invalid visible native state');
    const view = artworkView(state);
    const p = view.prompt;
    if (p && (!integer(p.opcode, 0, 255) || p.card != null && !validCard(p.card) ||
        [p.cards, p.selected, p.mandatory, p.announceCards].some(pool => pool !== undefined &&
          (!Array.isArray(pool) || !pool.every(validCard))) || p.choices !== undefined && !Array.isArray(p.choices)))
      throw new Error('SynchronPilot: invalid native prompt');
    this.observation.observe(view.turn, history, view.cards);
    const assault = view.cards.some(c => c.controller === 0 && c.location === LOC.MZ && c.code === C.assaultSynchron && face(c));
    if (!assault && this.observation.assaultOnField) this.observation.assaultSpecialSummoned = false;
    this.observation.assaultOnField = assault && this.observation.assaultSpecialSummoned;
    if (!p) return null;
    const decision = new Policy(view, p, this.observation, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: p.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const obs = this.observation;
    return { program: 'synchron' as const, turn: obs.turn, decisions: this.decisions,
      locks: { synchroOnly: [...obs.locks].some(code => code !== C.riteOfAramesir) || obs.assaultOnField,
        adventurer: obs.locks.has(C.riteOfAramesir) },
      terminals: [...new Set(this.deck.extra.filter(code => BOSSES.has(code)))],
      deck: { main: [...this.deck.main], extra: [...this.deck.extra], side: [...(this.deck.side ?? [])] },
      trace: this.trace.map(d => ({ ...d })),
    };
  }
}
