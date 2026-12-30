import { CardPolicy } from './SharedCardPolicy.ts';
import { typhonReturn } from './SharedBreakerPolicy.ts';
import { allocateCounters } from './SharedNativePolicy.ts';
import { zeusMaterial, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS, canSafelyAttackTarget,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon,
  isBattleAttackTargetPrompt, isMaterialSelectionPrompt, parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage } from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectClearsBoard, publicEffectMovesFromGrave, publicEffectThreatensFieldTarget,
  publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import {
  calledEffectTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, drawHandTrapScore,
  drawInterruptionCounterTarget, HAND_TRAPS as SHARED_HAND_TRAPS, isDrawTax, standardHandTrapScore,
} from './SharedUtilityPolicy.ts';

export const MADOLCHE_CARDS = {
  snow: 9238125, // 山与雪解的春化精
  hills: 9350312, // 丘与发芽的春化精
  imperm: 10045474, // 无限泡影
  magileine: 11868731, // 魔偶甜点·玛德莲魔女
  chateau: 14001430, // 魔偶甜点城堡
  storm: 14532163, // 闪电风暴
  ash: 14558127, // 灰流丽
  herald: 17266660, // 朱光之宣告者
  teacher: 20343502, // 魔偶甜点教师·眼镜蛋奶酥
  dweller: 21044178, // 深渊的潜伏者
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  talent: 25311006, // 三战之才
  nibiru: 27204311, // 原始生命态 尼比鲁
  kaiju: 29726552, // 黏丝坏兽 库莫古斯
  zolga: 31525442, // 预见者 卓尔加
  fenrir: 32909498, // 俱舍怒威族·芬里尔狼
  anjelly: 34680482, // 魔偶甜点·果冻天使
  tiramisu: 37164373, // 魔偶甜点后·后冠提拉米苏
  meowcaroons: 38745241, // 魔偶甜点小点猫·马卡龙猫咪
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  chocolat: 44311445, // 魔偶甜点·布丁公主 巧克力布丁拼盘
  selene: 45819647, // 神圣魔皇后 塞勒涅
  tiarafraise: 49689480, // 魔偶甜点后·后冠草莓提拉米苏
  dessert: 51650038, // 魔偶甜点餐后点心
  transverser: 52119435, // 转晶之矿物协调者
  messenger: 52404456, // 魔偶甜点·胶凝冰糕邮递员
  ticket: 60470713, // 魔偶甜点券
  flowers: 62133026, // 花与原野的春化精
  channeler: 62803464, // 地灵媒师 奥丝
  crossout: 65681983, // 抹杀之指名者
  promenade: 68159562, // 魔偶甜点散步
  salon: 71348837, // 魔偶甜点沙龙
  belle: 73642296, // 屋敷童
  pudding: 74641045, // 魔偶甜点·布丁公主
  teaBreak: 75833426, // 魔偶甜点茶休
  peting: 77848740, // 魔偶甜点·布丁妹公主
  seedlings: 81519836, // 苗与霞的春化精
  prosperity: 84211599, // 金满而谦虚之壶
  accesscode: 86066372, // 访问码语者
  metaverse: 89208725, // 虚拟世界
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  hootcake: 91350799, // 魔偶甜点·热香饼猫头鹰
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  diamondWolf: 95169481, // 恐牙狼 钻石恐狼
  sistart: 96150936, // 魔偶甜点新人·水果挞修女
  purge: 97045737, // 圣王的粉碎
  veiler: 97268402, // 效果遮蒙者
  aussa: 97661969, // 崔嵬之地灵使 奥丝
  goddess: 98127546, // 闭锁世界的冥神
} as const;

const C: Readonly<Record<keyof typeof MADOLCHE_CARDS, number>> = MADOLCHE_CARDS;
type Printed = readonly [type: number, levelOrRank: number, attribute: number, race: number, attack: number, defense: number];
// Printed data for native candidates that have an address and passcode only.
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.snow]: [0x21, 3, 0x1, 0x4, 1100, 0],
  [C.hills]: [0x21, 4, 0x1, 0x4, 200, 2000],
  [C.imperm]: [0x4, 0, 0x0, 0x0, 0, 0],
  [C.magileine]: [0x21, 4, 0x1, 0x2, 1400, 1200],
  [C.chateau]: [0x80002, 0, 0x0, 0x0, 0, 0],
  [C.storm]: [0x2, 0, 0x0, 0x0, 0, 0],
  [C.ash]: [0x1021, 3, 0x4, 0x10, 0, 1800],
  [C.herald]: [0x1021, 2, 0x10, 0x4, 300, 500],
  [C.teacher]: [0x800021, 4, 0x1, 0x4, 1800, 2500],
  [C.dweller]: [0x800021, 4, 0x2, 0x40000, 1700, 1400],
  [C.called]: [0x10002, 0, 0x0, 0x0, 0, 0],
  [C.droplet]: [0x10002, 0, 0x0, 0x0, 0, 0],
  [C.talent]: [0x2, 0, 0x0, 0x0, 0, 0],
  [C.nibiru]: [0x21, 11, 0x10, 0x100, 3000, 600],
  [C.kaiju]: [0x21, 7, 0x1, 0x800, 2400, 2500],
  [C.zolga]: [0x21, 4, 0x1, 0x4, 1700, 1200],
  [C.fenrir]: [0x21, 7, 0x1, 0x100000, 2400, 2400],
  [C.anjelly]: [0x21, 4, 0x1, 0x4, 1000, 1000],
  [C.tiramisu]: [0x800021, 4, 0x1, 0x4, 2200, 2100],
  [C.meowcaroons]: [0x4000021, 3, 0x1, 0x4000, 2300, 7],
  [C.fuwalos]: [0x21, 4, 0x8, 0x200, 100, 600],
  [C.chocolat]: [0x800021, 5, 0x1, 0x4, 2500, 2200],
  [C.selene]: [0x4000021, 3, 0x10, 0x2, 1850, 7],
  [C.tiarafraise]: [0x800021, 5, 0x1, 0x4, 2600, 2500],
  [C.dessert]: [0x4, 0, 0x0, 0x0, 0, 0],
  [C.transverser]: [0x4000021, 2, 0x1, 0x100, 1200, 257],
  [C.messenger]: [0x21, 4, 0x1, 0x1, 1600, 1000],
  [C.ticket]: [0x20002, 0, 0x0, 0x0, 0, 0],
  [C.flowers]: [0x21, 3, 0x1, 0x4, 600, 1600],
  [C.channeler]: [0x21, 5, 0x1, 0x2, 1850, 1500],
  [C.crossout]: [0x10002, 0, 0x0, 0x0, 0, 0],
  [C.promenade]: [0x4, 0, 0x0, 0x0, 0, 0],
  [C.salon]: [0x20002, 0, 0x0, 0x0, 0, 0],
  [C.belle]: [0x1021, 3, 0x1, 0x10, 0, 1800],
  [C.pudding]: [0x21, 5, 0x1, 0x4, 1000, 1000],
  [C.teaBreak]: [0x100004, 0, 0x0, 0x0, 0, 0],
  [C.peting]: [0x21, 4, 0x1, 0x4, 1400, 1400],
  [C.seedlings]: [0x21, 3, 0x1, 0x4, 400, 800],
  [C.prosperity]: [0x2, 0, 0x0, 0x0, 0, 0],
  [C.accesscode]: [0x4000021, 4, 0x20, 0x1000000, 2300, 170],
  [C.metaverse]: [0x4, 0, 0x0, 0x0, 0, 0],
  [C.zeus]: [0x800021, 12, 0x10, 0x20, 3000, 3000],
  [C.bagooska]: [0x800021, 4, 0x1, 0x8, 2100, 2000],
  [C.hootcake]: [0x21, 3, 0x1, 0x4000, 1500, 1100],
  [C.typhon]: [0x800021, 12, 0x20, 0x8, 2900, 2900],
  [C.droll]: [0x21, 1, 0x8, 0x2, 0, 0],
  [C.diamondWolf]: [0x800021, 4, 0x1, 0x4000, 2000, 1200],
  [C.sistart]: [0x4000021, 2, 0x1, 0x4, 1500, 5],
  [C.purge]: [0x4, 0, 0x0, 0x0, 0, 0],
  [C.veiler]: [0x1021, 1, 0x10, 0x2, 0, 0],
  [C.aussa]: [0x4000021, 2, 0x1, 0x2, 1850, 5],
  [C.goddess]: [0x4000021, 5, 0x10, 0x8, 3000, 422],
};

export type MadolcheDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  attribute?: number; race?: number; status?: number; overlays?: readonly number[]; description?: number;
  forced?: boolean; direct?: boolean; linkMarker?: number; tribute?: number; parameter?: number;
  available?: number; alias?: number; setcode?: string | number;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; hint?: number | string;
  description?: number; code?: number; card?: Card; choices?: Choice[];
  cards?: Card[]; selected?: Card[]; mandatory?: Card[]; cancelable?: boolean; finishable?: boolean;
  min?: number; max?: number; places?: PublicTarget[]; count?: number; target?: number; mode?: number;
  announceCards?: Card[]; filters?: number[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[];
  counts?: Partial<Record<number, number>>[]; prompt?: Prompt | null };
type Reply = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Reply; reason: string; code?: number };
type Intent = { kind: 'activate' | 'summon' | 'attack'; card: Card; desc: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[]; activationNegated?: boolean };
type Source = { code: number; index: number; location?: number; hostile?: boolean };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MONSTER = 1, SPELL = 2, EFFECT = 0x20, XYZ = 0x800000, LINK = 0x4000000;
const EARTH = 1, FAIRY = 4, BEAST = 0x4000;
const MP1 = 4, MP2 = 0x100, END = 0x200;
const BLOCK = -10000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514,
  detach: 519, control: 520, replacement: 521, tribute: 531, link: 533, attack: 549, target: 551,
  negate: 573, operate: 574, fieldFirst: 575,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const VERNUSYLPH = codes(C.snow, C.hills, C.flowers, C.seedlings);
const MADOLCHE_MONSTERS = codes(C.magileine, C.anjelly, C.hootcake, C.messenger, C.peting, C.pudding,
  C.teacher, C.chocolat, C.tiramisu, C.tiarafraise, C.sistart, C.meowcaroons);
const MADOLCHE_BACKROW = codes(C.chateau, C.ticket, C.salon, C.promenade, C.dessert, C.teaBreak);
const BOSSES = codes(C.teacher, C.chocolat, C.tiarafraise, C.sistart, C.fenrir, C.bagooska, C.dweller,
  C.zeus, C.typhon, C.goddess);
const HAND_TRAPS = codes(...GENERIC_HANDTRAPS, C.herald, C.purge);
const YUBEL_GUARDIAN = 47172959;
const YUBEL_BATTLE_BURN = codes(78371393, 4779091, 31764700);
const YUBEL = codes(...YUBEL_BATTLE_BURN, 90829280, 80453041, YUBEL_GUARDIAN);
const MIKANKO = codes(6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, ...YUBEL, ...MIKANKO);
const BATTLE_INDESTRUCTIBLE = codes(31305911, 23205979, 63845230); // Marshmallon, Spirit Reaper, Eater of Millions
const GRAVE_FLOODGATES = codes(47355498, 81674782, 30241314, 73599290); // Necrovalley, Dimensional Fissure, Macro Cosmos, Soul Drain
const FIELD_FLOODGATES = codes(82732705, 90846359, 53334471, 24207889, 23516703, 5851097);
const NIGHTMARE_PAIN = 65261141;
const MATERIAL_HINTS = codes(H.xyz, H.link, H.synchro, H.fusion);
const NON_MATERIAL = codes(C.teacher, C.chocolat, C.tiramisu, C.tiarafraise, C.promenade, C.dessert, C.zeus,
  C.bagooska, C.dweller, C.diamondWolf, C.droplet, C.sistart, C.meowcaroons, ...VERNUSYLPH);
const NO_FUSION = new Set<number>();
const PROMPTS = codes(10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 132, 140, 141, 142, 143);
const NATIVE_LENGTH: Partial<Record<number, number>> = {
  2: 7, 3: 1, 5: 3, 32: 2, 34: 2, 35: 2, 37: 1, 38: 7, 40: 2, 41: 3,
  50: 17, 53: 10, 54: 9, 55: 17, 56: 5, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1,
  70: 17, 71: 2, 72: 2, 73: 2, 74: 1, 75: 2, 76: 2, 91: 6, 92: 6, 93: 9, 94: 6,
  95: 5, 96: 9, 97: 9, 100: 6, 101: 8, 102: 8, 110: 9, 111: 27, 112: 1, 113: 1, 114: 1,
  120: 9, 133: 2, 160: 10, 165: 7, 170: 5,
};
const VARIABLE_MESSAGES = codes(30, 31, 33, 36, 39, 42, 80, 81, 83, 90, 130, 131, 162, 163, 164);
const names = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const name = (code: number) => names.get(code) ?? (code ? String(code) : 'native effect');
const int = (x: unknown, min = 0, max = 0xffffffff): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
const validCard = (c: Card) => c && int(c.code, 0, 0x7fffffff) && int(c.controller, 0, 1) &&
  int(c.location, 0, 255) && int(c.sequence, 0, 255);
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool.map((item, index) =>
  ({ item, index, score: evaluate(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const attackPosition = (c: Card) => !!((c.position ?? ATTACK) & ATTACK);
const disabled = (c: GuardrailCard) => !!(c.disabled || ((c as Card).status ?? 0) & 1);
const field = (c: PublicTarget) => c.location === MZ || c.location === SZ;
const kind = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const monster = (c: Card) => !!(kind(c) & MONSTER) || c.location === MZ;
const earth = (c: Card) => ((c.attribute || PRINTED[c.code]?.[2] || 0) & EARTH) !== 0;
const madolche = (c: Card) => MADOLCHE_MONSTERS.has(c.code);
const madolcheMainMonster = (c: Card) => madolche(c) && !(kind(c) & (LINK | XYZ));
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[4] ?? 0);
const boss = (c: GuardrailCard) => BOSSES.has(c.code) && !disabled(c);
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? (Number(c.label) || 0);
const effectIndex = (code: number, desc: number) => code && desc >>> 4 === code ? desc & 15 : -1;
const printed = (c: Card): Card => {
  const [type, lv, attribute, race, attack, defense] = PRINTED[c.code] ?? [];
  const cardType = c.type || type || 0;
  const extra = cardType & (XYZ | LINK | 0x2040);
  return { ...c, type: cardType, attribute: c.attribute || attribute, race: c.race || race,
    level: c.level || (extra ? undefined : lv), rank: c.rank || (cardType & XYZ ? lv : undefined),
    link: c.link || (cardType & LINK ? lv : undefined), attack: c.attack ?? c.baseAttack ?? attack,
    defense: c.defense ?? (cardType & LINK ? undefined : defense), status: (c.status ?? 0) | Number(!!c.disabled) };
};
const candidate = (code: number, location: number, sequence = 0) => printed({ code, location, sequence, controller: 0 });

/** Native history is cumulative. Locks follow the core's resolution/activation timing
 * and the current operation survives the target, cost, option and position prompts. */
class Observation {
  cursor = 0;
  turn = 0;
  hint = 0;
  chains: Chain[] = [];
  solving = 0;
  building = 0;
  intent?: Intent;
  attacker?: Card;
  battleActor?: PublicTarget;
  battleTarget?: PublicTarget;
  forcedAttack = false;
  xyzBattled = false;
  ownNormal = 0;
  ownSummons = 0;
  enemySummons = 0;
  earthOnly = false;
  madolcheSummons = false;
  madolcheEffects = false;
  noSummons = false;
  purgeLock = false;
  drawLocked = false;
  prosperity = false;
  ownDrawTax = false;
  readonly enemyDrawTaxes: number[] = [];
  calledTarget?: PublicTarget & { code: number };
  declared?: number;
  chateauRedirect = false;
  protection?: PublicTarget;
  readonly used = new Set<string>();
  readonly enemyUsed = new Set<string>();
  readonly attacked = new Map<string, number>();
  readonly doubleAttack = new Set<string>();
  readonly specialSlots = new Set<string>();
  readonly impermColumns = new Set<number>();
  private channelerSearchPaid = false;
  private pending: Card[] = [];
  private attackInProgress = false;

  private newTurn(turn: number) {
    this.turn = turn;
    this.hint = this.solving = this.building = this.ownNormal = this.ownSummons = this.enemySummons = 0;
    this.intent = this.attacker = this.battleActor = this.battleTarget = this.protection = undefined;
    this.forcedAttack = this.xyzBattled = this.earthOnly = this.madolcheSummons = this.madolcheEffects =
      this.noSummons = this.drawLocked = this.prosperity = this.ownDrawTax =
      this.attackInProgress = false;
    this.declared = this.calledTarget = undefined;
    this.chateauRedirect = false;
    this.enemyDrawTaxes.length = 0;
    this.pending = [];
    this.chains = [];
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.doubleAttack.clear();
    this.impermColumns.clear();
    this.channelerSearchPaid = false;
  }

  private fail(reason: string): never { throw new Error(`MadolchePilot: ${reason}`); }
  private chain(index: number) {
    const link = this.chains[index - 1];
    if (!link) this.fail(`invalid native chain link ${index}`);
    return link;
  }

  source() { return this.chains[(this.solving || this.building) - 1]; }
  usedEffect(code: number, index: number, location: number) { return this.used.has(`${code}:${index}:${location}`); }

  private resolve(link: Chain) {
    if (link.activationNegated || link.disabled) return;
    if (link.owner === 0 && link.card === C.purge && link.location === HAND) this.purgeLock = true;
    if (link.card === C.droll) this.drawLocked = true;
    if (isDrawTax(link.card)) {
      if (link.owner === 0) this.ownDrawTax = true;
      else this.enemyDrawTaxes.push(link.card);
    }
    if (link.owner !== 0) return;
    if ((VERNUSYLPH.has(link.card) || link.card === C.channeler && link.effect === 0) && link.location === HAND)
      this.earthOnly = true;
    if (link.card === C.peting && link.location === MZ && link.effect === 1) this.madolcheSummons = true;
    if (link.card === C.meowcaroons && link.effect === 1) this.madolcheEffects = true;
    if (link.card === C.prosperity) this.prosperity = true;
    if (link.card === C.snow && link.location === MZ)
      for (const target of link.targets) this.doubleAttack.add(slot(target));
    if (link.card === C.teacher && link.effect === 0) this.protection = link.targets[0];
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) this.fail('expected cumulative native history');
    const batch = history.slice(this.cursor);
    for (const msg of batch) {
      if (!msg || typeof msg.raw !== 'string' || !/^(?:[\da-f]{2})+$/i.test(msg.raw) ||
          Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode ||
          !(PROMPTS.has(msg.opcode) || VARIABLE_MESSAGES.has(msg.opcode) || NATIVE_LENGTH[msg.opcode]))
        this.fail(`invalid native message opcode ${msg?.opcode}`);
      const length = msg.raw.length / 2;
      if (NATIVE_LENGTH[msg.opcode] && NATIVE_LENGTH[msg.opcode] !== length && !(msg.opcode === 2 && length === 1) ||
          msg.opcode === 83 && length !== 2 + Number.parseInt(msg.raw.slice(2, 4), 16) * 4)
        this.fail(`malformed native message opcode ${msg.opcode}`);
    }
    const start = state.turn - batch.filter(m => m.opcode === 40).length;
    if (start < 0 || this.cursor > 0 && start < this.turn) this.fail('native turn history runs backwards');
    if (this.turn !== start) this.newTurn(start);
    if (batch.length && !(state.prompt?.opcode === 26 && batch.every(msg => msg.opcode === 26))) this.hint = 0;
    for (const msg of artworkMessages(batch)) this.observeMessage(msg, state);
    this.cursor = history.length;
  }

  private observeMessage(msg: NativeMessage, state: State) {
    const bytes = Uint8Array.from(msg.raw.match(/../g)!, b => Number.parseInt(b, 16));
    const data = new DataView(bytes.buffer);
    const address = (at: number): PublicTarget => {
      if (!int(bytes[at], 0, 1)) this.fail(`invalid native controller in opcode ${msg.opcode}`);
      return { controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] };
    };
    switch (msg.opcode) {
      case 2:
        if (bytes[1] === 3 && bytes[2] === 0) this.hint = data.getUint32(3, true);
        if (bytes[1] === 11) {
          const trap = this.chains[this.solving - 1];
          const sequence = trap?.sequence;
          if (trap?.card === C.imperm && !trap.disabled && sequence !== undefined && sequence < 5 &&
              data.getUint32(3, true) === 1 << (8 + sequence)) {
            this.impermColumns.add(trap.owner === 0 ? sequence : 4 - sequence);
          }
        }
        break;
      case 60: case 62: case 64: {
        const c = printed({ ...address(5), code: data.getUint32(1, true) & 0x7fffffff, position: bytes[8] });
        this.pending.push(c);
        this.specialSlots.delete(slot(c));
        const resolving = this.chains[this.solving - 1];
        if (msg.opcode === 62 && c.code === C.channeler && c.controller === 0 &&
            resolving?.card === C.channeler && resolving.owner === 0 && resolving.effect === -1) resolving.effect = 1;
        break;
      }
      case 61: case 63: case 65:
        for (const c of this.pending) {
          if (msg.opcode === 63) this.specialSlots.add(slot(c));
          if (c.controller === 1) this.enemySummons++;
          else {
            this.ownSummons++;
            if (msg.opcode === 61) this.ownNormal++;
            if (msg.opcode === 63 && c.code === C.typhon) this.noSummons = true;
          }
        }
        this.pending = [];
        if (this.intent?.kind === 'summon') this.intent = undefined;
        break;
      case 71: this.building = 0; break;
      case 83: {
        const link = this.source();
        if (link) for (let at = 2; at < bytes.length; at += 4) link.targets.push(address(at));
        break;
      }
      case 110: {
        const from = address(1);
        const replay = this.attackInProgress && this.battleActor && slot(this.battleActor) === slot(from);
        this.battleActor = from;
        this.battleTarget = bytes[6] ? address(5) : undefined;
        this.attackInProgress = true;
        if (!replay) this.attacked.set(slot(from), (this.attacked.get(slot(from)) ?? 0) + 1);
        break;
      }
      case 111: {
        const isXyz = (target: PublicTarget | undefined) => target && !!(kind(state.cards.find(c =>
          slot(c) === slot(target)) ?? candidate(0, MZ)) & XYZ);
        const actor = bytes[2] === MZ ? address(1) : undefined;
        const defender = bytes[15] === MZ ? address(14) : undefined;
        if (isXyz(actor) || isXyz(defender) || this.attackInProgress && (this.attacker && kind(this.attacker) & XYZ ||
            isXyz(this.battleActor) || isXyz(this.battleTarget))) this.xyzBattled = true;
        break;
      }
      case 112: case 114:
        // A direct attack may finish its damage step without a monster comparison.
        if (msg.opcode === 114 && this.attackInProgress && this.battleActor && !this.battleTarget) {
          const actor = state.cards.find(c => slot(c) === slot(this.battleActor!));
          if (actor && kind(actor) & XYZ) this.xyzBattled = true;
        }
        this.battleActor = this.battleTarget = this.attacker = undefined;
        this.attackInProgress = this.forcedAttack = false;
        if (this.intent?.kind === 'attack') this.intent = undefined;
        break;
    }
    for (const event of parseNativeMessages([msg])) {
      switch (event.kind) {
        case 'new_turn': this.newTurn(this.turn + 1); break;
        case 'chaining': {
          if (event.chainIndex !== this.chains.length + 1 || !int(event.controller, 0, 1))
            this.fail('invalid native chain address');
          const offered = this.intent;
          const sameIntent = event.controller === 0 && offered?.kind === 'activate' && offered.card.code === event.code;
          let index = effectIndex(event.code, event.desc);
          let location = sameIntent ? offered.card.location : event.location;
          if (event.code === C.channeler && event.controller === 0) {
            // Lua has no Stringid for either effect. Only the ignition pays a discard cost.
            if (this.channelerSearchPaid) index = 0;
            else if (index < 0 && sameIntent) index = effectIndex(event.code, offered.desc);
            if (this.channelerSearchPaid || bytes[10] === HAND) location = HAND;
            this.channelerSearchPaid = false;
          }
          const link: Chain = {
            card: event.code, owner: event.controller, location, sequence: bytes[11], description: event.desc,
            effect: index < 0 && event.code !== C.channeler ? 0 : index, index: event.chainIndex,
            key: String(event.chainIndex), targets: [],
          };
          this.chains.push(link);
          this.building = link.index;
          (link.owner === 0 ? this.used : this.enemyUsed).add(`${link.card}:${link.effect}:${link.location}`);
          if (sameIntent) this.intent = undefined;
          break;
        }
        case 'chain_solving':
          this.solving = this.chain(event.chainIndex).index;
          this.building = 0;
          break;
        case 'chain_solved': {
          const link = this.chain(event.chainIndex);
          this.resolve(link);
          link.resolved = true;
          this.solving = 0;
          break;
        }
        case 'chain_negated': {
          const link = this.chain(event.chainIndex);
          link.disabled = true;
          link.activationNegated ||= msg.opcode === 75;
          break;
        }
        case 'chain_end':
          this.chains = [];
          this.solving = this.building = 0;
          this.declared = this.calledTarget = undefined;
          this.chateauRedirect = false;
          this.channelerSearchPaid = false;
          if (this.intent?.kind === 'activate') this.intent = undefined;
          break;
        case 'move': {
          const from = address(5), to = address(9);
          if (from.controller === 0 && from.location === GY && to.location !== GY) this.chateauRedirect = false;
          if (event.code === C.channeler && from.controller === 0 && from.location === HAND &&
              (data.getUint32(13, true) & 0x4080) === 0x4080) this.channelerSearchPaid = true;
          if (from.location === MZ && slot(from) !== slot(to)) {
            this.specialSlots.delete(slot(from));
            this.attacked.delete(slot(from));
            this.doubleAttack.delete(slot(from));
          }
          break;
        }
      }
    }
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly own: Card[];
  private readonly board: Card[];
  private readonly hand: Card[];
  private readonly grave: Card[];
  private readonly backrow: Card[];
  private readonly foes: Card[];
  private readonly enemyField: Card[];
  private readonly enemyGrave: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly choices: Choice[];

  constructor(private readonly state: State, private readonly p: Prompt, private readonly memory: Observation,
    private readonly deck: MadolcheDeck, private readonly physical: Prompt, private readonly original: MadolcheDeck) {
    this.cards = state.cards.map(printed);
    this.own = this.cards.filter(c => c.controller === 0);
    this.board = this.own.filter(c => c.location === MZ);
    this.hand = this.own.filter(c => c.location === HAND);
    this.grave = this.own.filter(c => c.location === GY);
    this.backrow = this.own.filter(c => c.location === SZ);
    this.enemyField = this.cards.filter(c => c.controller === 1 && field(c));
    this.foes = this.enemyField.filter(c => c.location === MZ);
    this.enemyGrave = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.library = this.stock(deck.main, DECK);
    this.extra = this.stock(deck.extra, EXTRA);
    this.choices = p.choices ?? [];
  }

  private stock(deck: readonly number[], location: number) {
    const seen = this.own.filter(c => c.location === location);
    if (this.state.counts?.[0]?.[location] === 0) return [];
    if (seen.length && seen.every(c => c.code)) return seen;
    const consumed = new Map<number, number>();
    for (const c of this.cards) {
      if (c.controller === 0 && c.location !== DECK && c.location !== EXTRA ||
          c.controller === 1 && field(c) && this.deck.main.includes(c.code) && c.code === C.kaiju)
        consumed.set(c.code, (consumed.get(c.code) ?? 0) + 1);
      for (const code of c.overlays ?? []) consumed.set(code, (consumed.get(code) ?? 0) + 1);
    }
    return deck.flatMap((code, index) => {
      const departed = consumed.get(code) ?? 0;
      if (!departed) return [candidate(code, location, index)];
      consumed.set(code, departed - 1);
      return [];
    });
  }

  private get ownTurn() { return this.state.turnPlayer === 0; }
  private get main() { return this.state.phase === MP1 || this.state.phase === MP2; }
  private get fighting() { return this.state.phase >= 8 && this.state.phase <= 0x80; }
  private get pain() { return this.enemyField.some(c => c.code === NIGHTMARE_PAIN && c.location === SZ && face(c) && !disabled(c)); }
  private get room() { return this.board.filter(c => c.sequence < 5).length < 5; }
  private get pristine() { return !this.grave.some(monster); }
  private get petingWindow() {
    return this.pristine && this.room && !this.memory.usedEffect(C.peting, 0, HAND) &&
      (this.has(this.hand, C.peting) || this.normalAvailable && !this.memory.drawLocked &&
        this.has(this.hand, C.magileine) && this.has(this.library, C.peting));
  }
  private get normalAvailable() { return this.memory.ownNormal < 1 + Number(this.live(C.salon)) && !this.memory.noSummons; }
  private get activeChains() { return this.memory.chains.filter(c => !c.resolved); }
  private get enemyLink() {
    const last = this.activeChains.at(-1);
    return last?.owner === 1 && !last.disabled ? last : undefined;
  }
  private get frame() {
    return { cards: this.cards, chains: this.activeChains, used: this.memory.used, enemyUsed: this.memory.enemyUsed,
      turnPlayer: this.state.turnPlayer, phase: this.state.phase, turn: this.state.turn, lp: this.state.lp };
  }

  private has(pool: readonly Card[], code: number) { return pool.some(c => c.code === code); }
  private live(code: number) { return this.own.some(c => c.code === code && field(c) && face(c) && !disabled(c) &&
    !this.blockedBackrow(c)); }
  private blockedBackrow(c: PublicTarget) {
    return c.controller === 0 && c.location === SZ && this.memory.impermColumns.has(c.sequence);
  }
  private access(code: number) { return this.has(this.hand, code) || this.has(this.backrow, code); }
  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private summonAllowed(c: Card) { return !this.memory.noSummons && (!this.memory.madolcheSummons || madolche(c)); }
  private effectAllowed(c: Card) {
    if (!monster(c)) return true;
    return !(this.memory.earthOnly && !earth(c) || this.memory.madolcheEffects && !madolche(c) ||
      this.memory.purgeLock && !!((c.attribute ?? 0) & 0x26) ||
      atk(c) >= 3000 && this.cards.some(x => x.code === C.typhon && x.location === MZ && face(x) && !disabled(x)));
  }
  private removal(c: Card, mode: RemovalMode, targeted = true) {
    return publicFieldRemovalValue(c, this.memory.enemyUsed, { ...this.frame, mode, targeted });
  }
  private negate(c: Card, targeted = true) { return publicNegationTargetValue(c, { ...this.frame, targeted }); }
  private promenadeTarget(c: Card) {
    if (c.controller !== 1 || !field(c) || !face(c) || disabled(c) || !publicMonsterTargetable(c, this.frame)) return BLOCK;
    const live = this.activeChains.find(e => e.owner === 1 && !e.disabled &&
      e.card === c.code && e.location === c.location && e.sequence === c.sequence);
    if (live && !publicProtocolProtection(live, this.frame)) {
      const priority = assessPublicEffect(live, this.frame).priority;
      if (priority >= 65) return 140 + priority;
    }
    if (c.location === MZ) return this.negate(c);
    if (GRAVE_FLOODGATES.has(c.code)) return 168;
    if (FIELD_FLOODGATES.has(c.code)) return 145;
    return 0;
  }

  private calledTarget(c: Card) {
    const frame = { ...this.frame, chains: this.activeChains.filter(e => e.owner !== 0 || e.card !== C.called) };
    const taxed = drawInterruptionCounterTarget(c, frame);
    const revival = taxed === undefined ? calledRevivalTargetInstance(c, frame) : undefined;
    if (revival) return revival;
    const enemy = frame.chains.at(-1);
    const moved = taxed === undefined && enemy?.owner === 1 && publicEffectMovesFromGrave(enemy) &&
      enemy.targets?.length === 1 ? this.enemyGrave.find(x => monster(x) && slot(x) === slot(enemy.targets![0])) : undefined;
    if (moved) return moved;
    const name = taxed ?? calledEffectTarget(c, frame) ??
      (enemy?.owner === 1 && !enemy.disabled && enemy.location === HAND && HAND_TRAPS.has(enemy.card) ? enemy.card : undefined);
    return name === undefined ? undefined : this.enemyGrave.find(x => x.code === name && monster(x));
  }
  private threat(link = this.enemyLink) {
    if (!link || publicProtocolProtection(link, this.frame)) return 0;
    return assessPublicEffect(link, this.frame).priority;
  }
  private threatened(c: Card, monsterOnly = false) {
    const e = this.enemyLink;
    if (!e || monsterOnly && e.location === SZ) return false;
    return publicEffectClearsBoard(e) ||
      !!e.targets?.some(t => slot(t) === slot(c)) && (publicEffectThreatensFieldTarget(e) || this.threat(e) > 60);
  }
  private bestFoe(mode: RemovalMode, targeted = true, pool = this.enemyField) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private hasBeast() { return this.board.some(c => madolche(c) && face(c) && !!((c.race ?? 0) & BEAST)); }
  private hasFairy() { return this.board.some(c => madolche(c) && face(c) && !!((c.race ?? 0) & FAIRY)); }
  private chocoFuel(c: Card) { return c.overlays?.includes(C.pudding) && c.overlays.some(code => code !== C.pudding); }
  private chocoBase(c: Card) { return c.overlays?.includes(C.pudding); }
  private chocoLastMaterial(c: Card) {
    return this.chocoBase(c) && this.library.some(x => madolche(x) && this.summonValue(x, C.chocolat) >= 240);
  }
  private get chocoLive() {
    return this.board.some(c => c.code === C.chocolat && face(c) && !disabled(c) && this.chocoFuel(c));
  }
  private get chocoCanTrigger() {
    return this.room && this.stockMadolche && !this.memory.usedEffect(C.chocolat, 2, MZ) &&
      this.board.some(c => c.code === C.chocolat && face(c) && !disabled(c) && this.effectAllowed(c) &&
        (this.chocoFuel(c) || this.chocoLastMaterial(c)));
  }
  private chateauHandValue(c: Card) {
    if (!madolcheMainMonster(c) || this.has(this.hand, c.code)) return 0;
    if (c.code === C.magileine || c.code === C.anjelly) return this.retain(c) + 100;
    if (c.code === C.hootcake && this.grave.some(x => monster(x) && slot(x) !== slot(c))) return this.retain(c) + 80;
    if (c.code === C.peting && this.grave.filter(monster).length === 1) return this.retain(c) + 70;
    return 0;
  }
  private get stockMadolche() { return this.library.some(madolche); }
  private get needsGraveCleanup() {
    return this.has(this.hand, C.peting) && !this.memory.usedEffect(C.peting, 0, HAND) && !this.pristine;
  }
  private get preservePeting() {
    if (this.petingWindow) return true;
    if (!this.needsGraveCleanup) return false;
    const monsters = this.grave.filter(monster);
    return monsters.length <= 2 && this.live(C.teacher) && !this.memory.usedEffect(C.teacher, 1, MZ) ||
      monsters.length === 1 && (this.live(C.meowcaroons) || this.live(C.hootcake)) ||
      monsters.every(madolche) && this.has(this.hand, C.chateau);
  }
  private get hasMaterialFuel() { return this.grave.some(c => MADOLCHE_BACKROW.has(c.code) || madolche(c)); }
  private get petingPull() {
    return !this.memory.usedEffect(C.peting, 1, MZ) &&
      [...this.hand, ...this.library].some(c => madolche(c) && c.code !== C.peting);
  }
  private get pendingNonEarth() {
    if (this.memory.madolcheSummons) return false;
    return this.choices.some(o => o.card && (o.label === L.special || o.label === L.activate) &&
      [C.accesscode, C.goddess, C.zeus, C.typhon, C.selene].includes(o.card.code) &&
      (o.label === L.special && this.summonScore(this.detail(o.card)) >= 190 ||
        o.label === L.activate && this.effectAllowed(this.detail(o.card)) &&
          (o.card.code === C.accesscode && this.bestFoe('destroy', false) >= 70 ||
           o.card.code === C.zeus && this.clearScore(this.detail(o.card), 'send') >= 60)));
  }

  private retain(c: Card) {
    if (c.location === MZ) {
      if (disabled(c)) return 12 + atk(c) / 150;
      switch (c.code) {
        case C.teacher: return (c.overlays?.length ? 108 : 55) + Number(!this.memory.usedEffect(C.teacher, 1, MZ)) * 18;
        case C.chocolat: return this.chocoFuel(c) && this.stockMadolche ? 162 : 46 + atk(c) / 100;
        case C.hootcake: return this.memory.usedEffect(c.code, 1, MZ) ? 30 : this.grave.some(monster) ? 112 : 54;
        case C.anjelly: return this.memory.usedEffect(c.code, 1, MZ) ? 32 : 126;
        case C.messenger: return 30 + Number(!this.hasBeast()) * 4;
        case C.sistart: return this.backrow.some(x => MADOLCHE_BACKROW.has(x.code)) ? 124 : 72;
        case C.tiarafraise: return c.overlays?.length ? 150 : 63;
        case C.tiramisu: return !this.memory.usedEffect(c.code, 0, MZ) && this.enemyField.length ? 128 : 62;
        case C.meowcaroons: return 62 + Number(this.hand.some(madolche) && this.grave.some(monster)) * 36;
        default: return (boss(c) ? 117 : 22) + atk(c) / 100;
      }
    }
    if (c.location === SZ && MADOLCHE_BACKROW.has(c.code)) return 92 + Number(face(c)) * 25;
    if (c.code === C.peting) return this.pristine ? 138 : 83;
    if (c.code === C.anjelly || c.code === C.magileine) return 119;
    if (c.code === C.pudding) return 28;
    if (c.code === C.messenger) return this.hasBeast() ? 77 : 50;
    if (c.code === C.hootcake) return this.grave.some(monster) ? 100 : 61;
    if (HAND_TRAPS.has(c.code)) return 82;
    if (VERNUSYLPH.has(c.code)) return this.memory.usedEffect(c.code, 0, HAND) ? 26 : 82;
    return 40 + atk(c) / 100;
  }

  private backrowValue(code: number, setting = false) {
    if (this.access(code) && setting) return 20;
    switch (code) {
      case C.salon: return this.access(code) ? 44 : 155;
      case C.promenade: return this.backrow.some(c => c.code === code) ? 40 : setting ? 180 : this.access(code) ? 40 : 148;
      case C.ticket: return this.access(code) ? 32 : this.board.some(madolche) ? 132 : 100;
      case C.chateau: return this.access(code) ? 38 : this.needsGraveCleanup || this.state.turn > 1 && this.board.length >= 2 ? 150 : 118;
      case C.dessert: return this.access(code) ? 40 : 111;
      case C.teaBreak: return this.pristine ? 125 : 64;
      default: return 0;
    }
  }

  private searchValue(c: Card, source: number) {
    const duplicate = this.has(this.hand, c.code);
    if (source === C.hills) {
      if (!VERNUSYLPH.has(c.code) || c.code === source) return BLOCK;
      if (this.memory.usedEffect(c.code, 0, HAND)) return 40;
      return (c.code === C.seedlings ? 160 : c.code === C.flowers ? 138 : 121) - Number(duplicate) * 55;
    }
    if (source === C.fenrir) return c.code === C.fenrir ? 160 : BLOCK;
    if (source === C.flowers && c.location === GY) {
      const revivers = this.grave.filter(x => slot(x) !== slot(c) && earth(x)).map(x => this.reviveValue(x));
      return this.retain(c) + (revivers.length ? Math.max(...revivers) / 2 : -80);
    }
    if (source === C.seedlings && (!earth(c) || !((c.race ?? 0) & FAIRY))) return BLOCK;
    if (MADOLCHE_BACKROW.has(c.code)) return this.backrowValue(c.code);
    let value: number;
    switch (c.code) {
      case C.peting:
        value = this.pristine && !this.memory.usedEffect(c.code, 0, HAND) ? 206 :
          this.live(C.meowcaroons) || this.hand.some(x => VERNUSYLPH.has(x.code)) ? 156 : 83;
        break;
      case C.anjelly: value = !this.memory.usedEffect(c.code, 1, MZ) ? this.normalAvailable ? 190 : 153 : 85; break;
      case C.magileine: value = this.normalAvailable ? 162 : 108; break;
      case C.hootcake: value = this.grave.some(monster) && !this.memory.usedEffect(c.code, 1, MZ) ? 168 : 93; break;
      case C.messenger: value = this.hasBeast() && this.live(C.meowcaroons) ? 162 : 75; break;
      case C.pudding: value = 35; break;
      case C.seedlings: case C.snow: case C.hills: case C.flowers:
        value = this.hand.some(x => monster(x) && earth(x)) ? 146 : 80;
        break;
      case C.kaiju: value = this.bestFoe('send', false, this.foes) >= 95 ? 190 : 47; break;
      default: value = this.retain(c);
    }
    return value - Number(duplicate) * 63;
  }

  private summonValue(c: Card, source: number) {
    if (!this.summonAllowed(c)) return BLOCK;
    if (source === C.peting) {
      if (c.code === C.pudding) return 310;
      if (c.code === C.hootcake && this.grave.some(monster) && !this.memory.usedEffect(c.code, 1, MZ)) return 248;
      if (c.code === C.anjelly && !this.memory.usedEffect(c.code, 1, MZ)) return 230;
    }
    if (source === C.anjelly && c.code === C.hootcake && this.stockMadolche && !this.memory.usedEffect(c.code, 1, MZ) &&
        (this.petingPull || !this.hasBeast())) return 295;
    switch (c.code) {
      case C.peting:
        return this.petingPull ? source === C.hootcake && this.has(this.extra, C.teacher) &&
          (this.has(this.hand, C.pudding) || this.has(this.library, C.pudding)) ? 317 : 270 : 94;
      case C.anjelly: return !this.memory.usedEffect(c.code, 1, MZ) && this.stockMadolche ? 244 : 102;
      case C.hootcake: return this.grave.some(monster) && !this.memory.usedEffect(c.code, 1, MZ) ? 252 : 125;
      case C.messenger:
        return this.hasBeast() && !this.memory.drawLocked && this.library.some(x => MADOLCHE_BACKROW.has(x.code)) ? 285 : 123;
      case C.pudding: return 61 + Number(this.pristine) * 26;
      case C.magileine: return 114;
      case C.chocolat: case C.tiarafraise: return 90;
      default: return 75 + atk(c) / 90;
    }
  }

  private reviveValue(c: Card, offered = false) {
    if (!monster(c) || !earth(c) || !this.summonAllowed(c)) return BLOCK;
    if (kind(c) & (LINK | XYZ | 0x2040)) {
      if (c.location !== GY || !offered && !((c.status ?? 0) & 8)) return BLOCK;
      if (kind(c) & LINK) {
        const usableArrow = c.code === C.meowcaroons && this.hand.some(madolche) || c.code === C.sistart &&
          (this.backrow.some(x => MADOLCHE_BACKROW.has(x.code)) || this.hand.some(x => MADOLCHE_BACKROW.has(x.code)));
        return 108 + Number(usableArrow && this.room) * 66 + atk(c) / 100;
      }
      if (kind(c) & XYZ) {
        const replenish = this.has(this.grave, C.dessert) || this.has(this.grave, C.promenade);
        const stack = this.ownTurn && (c.code === C.tiramisu && this.has(this.extra, C.tiarafraise) ||
          (c.rank ?? 99) <= 4 && madolche(c) && this.has(this.extra, C.chocolat));
        return 74 + atk(c) / 100 + Number(replenish || stack) * 42;
      }
      return 90 + atk(c) / 100;
    }
    if (!this.ownTurn) return this.summonValue(c, 0) + (c.defense ?? 0) / 50;
    const rankFour = c.level === 4 && this.board.some(x => face(x) && x.level === 4 && (madolche(x) && madolche(c) ||
      !this.memory.madolcheSummons && [C.dweller, C.bagooska].some(code => this.has(this.extra, code))));
    return this.summonValue(c, 0) + Number(rankFour) * 42;
  }

  private discardValue(c: Card, source: number) {
    if (source === C.channeler && !earth(c) || source === C.herald && !((c.race ?? 0) & FAIRY)) return BLOCK;
    const copies = this.hand.filter(x => x.code === c.code).length;
    if (source === C.herald) return (c.code === C.pudding ? 160 : 100) - this.retain(c) + copies * 18;
    const revive = VERNUSYLPH.has(source) && earth(c) ? Math.max(0, this.reviveValue(c)) : 0;
    return 85 - this.retain(c) + revive * 0.9 + (copies > 1 ? 30 : 0) +
      (c.code === C.peting && !this.pristine && this.petingPull ? 28 : 0);
  }

  private vernusylphScore(c: Card) {
    const searchesWithoutRevival = c.code === C.hills;
    if (!this.ownTurn || !this.main || this.memory.usedEffect(c.code, 0, HAND) ||
        this.petingWindow || this.pendingNonEarth || !searchesWithoutRevival && (!this.room || this.memory.noSummons)) return BLOCK;
    const partners = this.hand.filter(x => slot(x) !== slot(c) && (monster(x) || VERNUSYLPH.has(x.code)));
    if (!partners.length) return BLOCK;
    if (c.code !== C.flowers && (this.memory.drawLocked || c.code === C.snow && this.memory.prosperity)) return BLOCK;
    const searches = c.code === C.flowers ? this.grave.filter(x => earth(x) && x.code !== c.code) :
      this.library.filter(x => c.code === C.hills ? VERNUSYLPH.has(x.code) && x.code !== c.code :
        earth(x) && !!((x.race ?? 0) & FAIRY) && x.code !== c.code);
    if (c.code !== C.snow && !searches.length) return BLOCK;
    const revive = Math.max(0, ...this.grave.map(x => this.reviveValue(x)), ...partners.map(x => this.reviveValue(x)));
    const value = c.code === C.seedlings ? 36 : c.code === C.hills ? 24 : c.code === C.flowers ? 27 : 14;
    const withRevival = !this.room || revive < 85 && this.board.some(madolche) ? BLOCK :
      this.taxed(123 + value + revive / 3, revive >= 155 ? 115 : 65, GY);
    if (!searchesWithoutRevival) return withRevival;
    const lockCost = !this.memory.earthOnly && this.board.some(x => !earth(x) && !disabled(x)) ? 65 : 0;
    const searchOnly = searches.some(x => !this.has(this.hand, x.code)) ? 112 - lockCost : BLOCK;
    return Math.max(searchOnly, withRevival - lockCost);
  }

  private drawCost(...origins: number[]) {
    if (this.memory.drawLocked) return 0;
    return origins.reduce((n, loc) => n + this.memory.enemyDrawTaxes.filter(code =>
      code === SHARED_HAND_TRAPS.maxx || code === DRAW_HAND_TRAPS.purulia && loc === HAND ||
      code === DRAW_HAND_TRAPS.fuwalos && (loc === DECK || loc === EXTRA) ||
      code === DRAW_HAND_TRAPS.nyalus && (loc === GY || loc === BANISHED)).length, 0);
  }

  private get liveInterruption() {
    return this.board.some(x => face(x) && !disabled(x) && (x.code === C.tiarafraise && !!x.overlays?.length &&
      this.hasMaterialFuel || x.code === C.dweller && !!x.overlays?.length || x.code === C.bagooska && !attackPosition(x))) ||
      this.backrow.some(x => x.code === C.promenade && (this.board.some(madolche) || this.grave.some(madolche)));
  }

  private taxed(score: number, payoff: number, ...origins: number[]) {
    if (score <= 0) return score;
    const draws = this.drawCost(...origins);
    if (!draws) return score;
    return payoff >= draws * (this.liveInterruption ? 105 : 64) ? score - draws * 25 : BLOCK;
  }

  private emptyGraveWorthKeeping(c: Card, threat: number) {
    if (c.location !== HAND || !HAND_TRAPS.has(c.code) || !monster(c) || !this.preservePeting) return false;
    const enemy = this.enemyLink;
    if (!enemy) return true;
    const clear = publicEffectClearsBoard(enemy) && this.board.some(madolche);
    const lethal = this.foes.filter(attackPosition).reduce((n, x) => n + atk(x), 0) >= this.state.lp[0];
    const cleanup = this.board.some(x => face(x) && !disabled(x) && (x.code === C.meowcaroons &&
      !this.memory.usedEffect(x.code, 1, MZ) || x.code === C.teacher && !this.memory.usedEffect(x.code, 1, MZ) ||
      x.code === C.hootcake && !this.memory.usedEffect(x.code, 1, MZ) && this.stockMadolche));
    return !(clear || lethal && threat >= 66 || this.ownTurn && threat >= 90 || cleanup && threat >= 76);
  }

  private dessertMaterialValue(c: Card) {
    if (c.controller !== 0 || c.location !== MZ || !face(c) || disabled(c) || !(kind(c) & XYZ)) return BLOCK;
    const materials = c.overlays?.length ?? 0;
    if (c.code === C.tiarafraise && !materials && this.hasMaterialFuel &&
        !this.memory.usedEffect(c.code, 0, MZ)) return this.ownTurn ? 275 : 320;
    if (c.code === C.chocolat && this.chocoBase(c) && !this.chocoFuel(c) &&
        !this.memory.usedEffect(c.code, 2, MZ) && this.room && this.stockMadolche) return 245;
    if (c.code === C.teacher && !materials && !this.memory.usedEffect(c.code, 0, MZ)) return 218;
    if (c.code === C.dweller && !materials && !this.memory.usedEffect(c.code, 0, MZ)) return 213;
    if (c.code === C.zeus && materials === 1 && this.clearScore(c, 'send') >= 60) return 255;
    if (c.code === C.bagooska && !materials && !attackPosition(c)) return 215;
    return 65 + this.retain(c) / 4 - materials * 12;
  }

  private clearScore(source: Card, mode: RemovalMode, foePool = this.enemyField) {
    const enemy = foePool.reduce((sum, c) => sum + Math.max(0, this.removal(c, mode, false)), 0);
    const own = this.own.filter(c => field(c) && slot(c) !== slot(source))
      .reduce((sum, c) => sum + this.retain(c), 0);
    return enemy - own;
  }

  private activation(c: Card, desc: number): number {
    const index = effectIndex(c.code, desc);
    const enemy = this.enemyLink;
    const threat = this.threat();
    const guard = guardGenericEffectYn(c.code, desc, { hasFoeFaceUpMonster: this.foes.some(face),
      hasFoeAnyCard: !!this.enemyField.length, foeGyLength: this.enemyGrave.length });
    if (guard === false || !this.effectAllowed(c) || field(c) && disabled(c) || this.blockedBackrow(c)) return BLOCK;
    if (this.live(C.bagooska) && c.code !== C.bagooska && monster(c) && c.location === MZ &&
        this.board.some(x => x.code === C.bagooska && face(x) && !attackPosition(x) && !disabled(x)) &&
        ((c.position ?? 0) & DEFENSE)) return BLOCK;
    if (c.location === GY && madolche(c) && ![C.teacher, C.chocolat, C.tiramisu, C.meowcaroons, C.sistart].includes(c.code))
      return 165;
    if (this.emptyGraveWorthKeeping(c, threat)) return BLOCK;
    if ((c.code === C.droll || c.code === C.fuwalos) && !guardHandTrapPhase(c.code, this.ownTurn, this.state.phase,
      this.state.phase === END)) return BLOCK;
    const drawTrap = drawHandTrapScore(c, this.frame, { drawLocked: this.memory.drawLocked,
      ownDrawTaxActive: this.memory.ownDrawTax, opponentDrawTaxActive: !!this.memory.enemyDrawTaxes.length,
      canContinueWithoutSearch: this.board.length >= 2 });
    if (drawTrap !== undefined) return drawTrap;
    const standardTrap = standardHandTrapScore(c, this.frame, { stopDraw: () => this.hand.some(madolche),
      protectBoard: this.board.some(boss), preserveLightRoute: false, priorityFieldTargets: BOSSES,
      breakingBoard: this.ownTurn, opponentNormalUsed: this.memory.enemySummons > 0,
      minimumFieldThreat: 60, minimumAshThreat: 66 });

    if (VERNUSYLPH.has(c.code)) {
      if (c.location === HAND) return this.vernusylphScore(c);
      if (c.code === C.snow && this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 &&
          this.board.some(x => VERNUSYLPH.has(x.code) && this.safeAttack(x) && !this.memory.doubleAttack.has(slot(x))))
        return 226;
      return BLOCK;
    }

    switch (c.code) {
      case C.peting:
        if (c.location === HAND) return this.pristine && this.room && this.summonAllowed(c) &&
          !this.memory.usedEffect(c.code, 0, HAND) ? this.taxed(350, this.liveInterruption ? 55 : 145, HAND) : BLOCK;
        if (c.location === MZ && (index === 1 || index < 0 && this.memory.specialSlots.has(slot(c)))) {
          if (!this.room || !this.petingPull) return BLOCK;
          const origins = [...(this.library.some(x => madolche(x) && x.code !== C.peting) ? [DECK] : []),
            ...(this.hand.some(x => madolche(x) && x.code !== C.peting) ? [HAND] : [])];
          return Math.max(BLOCK, ...origins.map(loc => this.taxed(345, this.liveInterruption ? 55 : 145, loc)));
        }
        return BLOCK;
      case C.magileine: return c.location === MZ && !this.memory.drawLocked && this.stockMadolche ? 333 : BLOCK;
      case C.anjelly:
        return this.summonAllowed(c) && this.stockMadolche && !this.memory.usedEffect(c.code, 1, MZ) ?
          this.taxed(this.petingWindow && this.has(this.hand, C.peting) ? 293 : 325, 105, DECK) : BLOCK;
      case C.hootcake:
        return this.grave.some(monster) && this.room && this.stockMadolche && this.summonAllowed(c) &&
          !this.memory.usedEffect(c.code, 1, MZ) ? this.taxed(
            this.needsGraveCleanup && this.grave.filter(monster).length === 1 ? 353 : 319,
            this.library.some(x => x.code === C.messenger) && !this.access(C.promenade) ? 135 : 75, DECK) : BLOCK;
      case C.messenger:
        return this.hasBeast() && !this.memory.drawLocked && this.library.some(x => MADOLCHE_BACKROW.has(x.code)) ? 332 : BLOCK;
      case C.pudding:
        return this.fighting && this.bestFoe('destroy') > 0 ? 190 : BLOCK;
      case C.salon:
        return index === 1 ? 346 : this.ownTurn && this.main && (!this.live(c.code) || c.location === HAND) ?
          this.live(c.code) ? BLOCK : this.board.some(madolche) || this.hand.some(madolche) ? 360 : 135 : BLOCK;
      case C.ticket:
        return face(c) && c.location === SZ && index === 0 ? 344 :
          this.ownTurn && this.main && !this.live(c.code) && (this.hand.some(madolche) || this.board.some(madolche)) ? 355 : BLOCK;
      case C.chateau: {
        if (!this.ownTurn || !this.main || this.live(c.code) && !this.grave.some(madolche)) return BLOCK;
        const clean = this.needsGraveCleanup && this.grave.filter(monster).every(madolche);
        const enable = this.grave.some(madolche) && (this.live(C.salon) || this.live(C.ticket) || this.chocoLive);
        const opensLethal = !this.live(C.chateau) && this.state.phase === MP1 && this.state.turn > 1 &&
          this.projectedDamage(500) >= this.state.lp[1] && !this.lethal();
        if (clean || opensLethal) return 374;
        if (enable) return 338;
        if (this.grave.some(monster) && this.board.some(x => x.code === C.hootcake && !this.memory.usedEffect(x.code, 1, MZ)))
          return 128;
        return this.board.some(madolche) ? 201 : 104;
      }
      case C.teacher: {
        if (index === 1) {
          const enemyFuel = this.graveThreat();
          if (enemyFuel >= 65 || this.needsGraveCleanup && this.grave.filter(monster).length <= 2) return 322;
          if (this.live(C.salon) && !this.memory.usedEffect(C.salon, 1, SZ) || this.live(C.ticket) || this.chocoLive) return 304;
          if (this.ownTurn && this.has(this.extra, C.chocolat) && this.chocoFuel(c)) return BLOCK;
          return this.grave.some(x => madolche(x) && x.code !== C.pudding) && this.state.phase === END ? 92 : BLOCK;
        }
        if (this.board.some(x => madolche(x) && this.threatened(x, true) &&
            (!this.memory.protection || slot(x) !== slot(this.memory.protection)))) return 404;
        const stack = this.has(this.extra, C.chocolat) && this.chocoFuel(c);
        return this.ownTurn && this.main && stack && !this.hasMaterialFuel && !this.memory.usedEffect(c.code, 0, MZ) ? 302 : BLOCK;
      }
      case C.chocolat:
        if (index === 2) return this.room && this.stockMadolche && this.summonAllowed(c) &&
          (!c.overlays || this.chocoFuel(c) || this.chocoLastMaterial(c)) ? this.taxed(348,
            !this.access(C.promenade) && this.has(this.library, C.messenger) && this.hasBeast() ? 145 : 58, DECK) : BLOCK;
        return this.hasMaterialFuel && ((this.chocoLive || this.chocoLastMaterial(c)) && this.room ||
          this.live(C.salon) && !this.memory.usedEffect(C.salon, 1, SZ) ||
          this.live(C.ticket) && !this.memory.usedEffect(C.ticket, 0, SZ) || this.needsGraveCleanup) ? 329 : BLOCK;
      case C.tiramisu:
        return this.ownTurn && this.main && this.bestFoe('return', false) > 0 ? 392 : BLOCK;
      case C.tiarafraise:
        if (this.ownTurn || !this.enemyField.length) return BLOCK;
        return this.removalWindow('return', false) >= 68 ? 313 : BLOCK;
      case C.sistart:
        return desc === 96 && this.grave.some(madolche) ? 280 : BLOCK;
      case C.meowcaroons:
        if (index !== 1) return this.library.some(x => madolche(x) || MADOLCHE_BACKROW.has(x.code)) &&
          !this.memory.drawLocked ? 330 : BLOCK;
        return this.ownTurn && this.main && this.room && this.grave.some(monster) && !this.pendingNonEarth &&
          this.hand.some(x => madolche(x) && this.summonAllowed(x)) ?
          this.taxed(this.needsGraveCleanup && this.grave.filter(monster).length === 1 ? 337 : 298,
            this.needsGraveCleanup ? 130 : 72, HAND) : BLOCK;
      case C.promenade:
        if (c.location === GY || index === 1) {
          return this.board.some(x => madolche(x) && !!(kind(x) & XYZ) &&
            (x.code === C.chocolat && !this.chocoFuel(x) || !x.overlays?.length)) ? 268 : BLOCK;
        }
        if (![...this.board, ...this.grave].some(x => madolche(x) && (x.location === GY || face(x)))) return BLOCK;
        const target = Math.max(0, ...this.enemyField.map(x => this.promenadeTarget(x)));
        return target >= 205 ? 322 : this.ownTurn && target >= 102 ? 295 : BLOCK;
      case C.dessert:
        if (c.location === GY || index === 1)
          return this.board.some(x => this.dessertMaterialValue(x) > 0) ? 268 : BLOCK;
        return this.board.some(x => madolche(x) && (kind(x) & EFFECT) && face(x)) &&
          this.bestFoe('return', true, this.foes.filter(x => face(x) && !!(kind(x) & EFFECT))) >= (this.ownTurn ? 78 : 85) ?
          301 : BLOCK;
      case C.teaBreak:
        return this.pristine && enemy?.location === SZ && threat >= 68 ? 319 : BLOCK;
      case C.metaverse: return !this.access(C.chateau) && this.has(this.library, C.chateau) ? 226 : BLOCK;
      case C.fenrir:
        if (index === 2 || !this.main && this.fighting) return this.bestFoe('banish', true, this.enemyField.filter(face)) > 0 ? 363 : BLOCK;
        if (!this.ownTurn || this.memory.drawLocked || !this.has(this.library, c.code)) return BLOCK;
        return this.petingWindow ? 352 : 283;
      case C.channeler:
        if (index === 1 || this.fighting) return this.room && this.summonAllowed(c) ? 220 : BLOCK;
        return this.ownTurn && this.main && !this.memory.drawLocked && !this.petingWindow && !this.pendingNonEarth &&
          this.hand.some(x => slot(x) !== slot(c) && earth(x) && monster(x) &&
            this.library.some(y => earth(y) && y.code !== c.code && atk(y) <= 1850 &&
              !!((y.race ?? 0) & ((x.race ?? 0) | (c.race ?? 0))) && (!this.has(this.hand, y.code) || y.code === C.peting))) ? 190 : BLOCK;
      case C.zolga:
        return c.location === GY ? this.fighting && this.state.lp[1] <= 2000 ? 320 : BLOCK :
          this.room && this.summonAllowed(c) && this.board.some(x => x.code !== c.code && earth(x) && face(x) &&
            !!((x.race ?? 0) & FAIRY)) ? 264 : BLOCK;
      case C.kaiju: return this.memory.enemySummons > 0 && this.foes.some(x => this.negate(x) >= 65) ? 212 : BLOCK;
      case C.zeus:
        if (index === 2) return 172;
        return zeusWipe(c, this.activeChains, !(this.ownTurn && this.state.phase === MP1 && this.lethal()) && (this.clearScore(c, 'send') >= 60 ||
          !!this.enemyField.length && this.threat() >= 95 && this.own.filter(field).length <= 2)) ? 365 : BLOCK;
      case C.typhon:
        return this.bestFoe('return', false, this.foes) > 0 && this.ownTurn ? 283 : BLOCK;
      case C.dweller:
        return !this.ownTurn && this.state.phase <= MP1 && (this.graveThreat() >= 55 || this.enemyGrave.some(monster) ||
          this.state.phase <= 2 && (this.enemyField.some(monster) || this.enemyField.length === 0)) ? 300 : BLOCK;
      case C.bagooska: return BLOCK;
      case C.diamondWolf:
        return this.ownTurn && this.bestFoe('destroy') >= 73 ? 309 : BLOCK;
      case C.transverser:
        return this.ownTurn && this.foes.some(x => atk(x) >= 2300) &&
          this.board.some(x => !boss(x) && atk(x) < 1500) ? 184 : BLOCK;
      case C.aussa:
        return c.location === GY ? this.library.some(earth) && !this.memory.drawLocked ? 208 : BLOCK :
          this.room && this.enemyGrave.some(earth) && this.summonAllowed(c) ? 239 : BLOCK;
      case C.selene:
        return index === 0 || c.location === MZ && this.room && this.summonAllowed(c) &&
          [...this.grave, ...this.hand].some(x => (x.race ?? 0) & 2) ? 213 : BLOCK;
      case C.accesscode:
        return index === 0 ? 367 : this.bestFoe('destroy', false) > 0 ? 366 : BLOCK;
      case C.goddess:
        return index === 0 ? this.foes.some(face) ? 334 : BLOCK :
          enemy && publicEffectMovesFromGrave(enemy) && threat >= 65 ? 310 : BLOCK;
      case C.storm: {
        if (!this.ownTurn || this.own.some(x => field(x) && face(x))) return BLOCK;
        const clear = Math.max(this.stormValue(0), this.stormValue(1));
        return clear >= 65 ? 446 + clear / 10 : BLOCK;
      }
      case C.talent: return this.ownTurn && (this.bestFoe('send', false, this.foes.filter(face)) >= 65 ||
        !this.memory.drawLocked && !this.memory.prosperity || this.hand.length <= 2) ? 329 : BLOCK;
      case C.prosperity:
        return this.ownTurn && this.extra.length >= 3 && !this.memory.drawLocked && !this.lethal() &&
          (this.state.turn === 1 || this.state.phase === MP2 || !this.board.some(x => this.safeAttack(x))) ?
          this.hand.some(x => this.normalScore(x) >= 230 || x.code === C.peting && this.pristine) ? 104 : 265 : BLOCK;
      case C.called:
        return this.calledTarget(c) ? 350 : BLOCK;
      case C.crossout:
        return enemy && this.has(this.library, enemy.card) && (threat >= 76 || HAND_TRAPS.has(enemy.card)) ? 354 : BLOCK;
      case C.droplet: {
        const feed = this.own.some(x => (x.location === HAND || field(x)) && slot(x) !== slot(c) && !boss(x) &&
          (!this.preservePeting || !monster(x)));
        return feed && this.foes.some(x => this.negate(x, false) >= (this.ownTurn ? 76 : 85)) &&
          (this.ownTurn || enemy && enemy.location === MZ && threat >= 70) ? 335 : BLOCK;
      }
      case C.belle:
        return enemy && publicEffectMovesFromGrave(enemy) && threat >= 65 ? 213 :
          enemy && [C.called, C.tiramisu, C.tiarafraise, C.teacher].includes(enemy.card) ? 203 : BLOCK;
      case C.veiler:
        return !this.ownTurn && this.state.phase === MP1 && enemy?.location === MZ && threat >= 66 &&
          this.foes.some(x => x.code === enemy.card && x.sequence === enemy.sequence && face(x) &&
            !disabled(x) && publicMonsterTargetable(x, this.frame)) ? 209 : BLOCK;
      case C.herald:
        return enemy && enemy.location !== SZ && threat >= 75 && this.hand.some(x => x.code !== c.code &&
          !!((x.race ?? 0) & FAIRY)) ? 225 : BLOCK;
      case C.purge:
        if (!enemy || threat < 65) return BLOCK;
        if (c.location !== HAND) return 221;
        return threat >= (this.hand.some(x => x.code === C.ash) || this.has(this.extra, C.typhon) ? 78 : 65) ?
          215 : BLOCK;
      case C.imperm: case C.ash: case C.nibiru:
        if (c.code === C.nibiru && (this.memory.madolcheSummons || this.memory.enemySummons > 0 && this.memory.enemySummons < 5 ||
            this.board.filter(boss).length >= 2 && this.clearScore(c, 'send', this.foes.filter(face)) < 100)) return BLOCK;
        return standardTrap ?? BLOCK;
      default:
        return isDrawTax(c.code) ? standardTrap ?? BLOCK : BLOCK;
    }
  }

  private graveThreat() {
    const targets = this.enemyLink?.targets ?? [];
    return Math.max(0, ...this.enemyGrave.map(c =>
      (targets.some(t => slot(t) === slot(c)) ? 100 : 0) + publicGraveRemovalValue(c, this.frame)));
  }

  private removalWindow(mode: RemovalMode, targeted: boolean) {
    const link = this.enemyLink;
    const source = link && this.enemyField.find(c => c.code === link.card && c.location === link.location &&
      c.sequence === link.sequence);
    const attacking = this.memory.battleActor;
    return Math.max(0, ...this.enemyField.map(c => this.removal(c, mode, targeted) +
      (source === c && link && assessPublicEffect(link, this.frame).removalStops ? 47 : 0) +
      (attacking && slot(attacking) === slot(c) ? 58 : 0) +
      (this.state.phase === END || this.state.phase === MP2 ? 18 : 0)));
  }

  private stormValue(index: number) {
    return this.enemyField.filter(c => index === 0 ? c.location === MZ && attackPosition(c) : c.location === SZ)
      .reduce((sum, c) => sum + Math.max(0, this.removal(c, 'destroy', false)), 0);
  }

  private normalScore(c: Card) {
    if (!this.ownTurn || !this.main || this.memory.noSummons) return BLOCK;
    const guard = guardNormalSummon(c.code, c.level ?? 0);
    if (guard !== undefined || HAND_TRAPS.has(c.code)) return guard ?? BLOCK;
    if (this.memory.ownNormal >= 1 && (!this.live(C.salon) || !madolche(c) || this.memory.ownNormal >= 2)) return BLOCK;
    switch (c.code) {
      case C.magileine:
        return this.memory.drawLocked ? this.normalBody(c) : this.stockMadolche ? 316 : this.normalBody(c);
      case C.anjelly:
        return this.stockMadolche && !this.memory.usedEffect(c.code, 1, MZ) ? 305 : this.normalBody(c);
      case C.hootcake:
        return this.grave.some(monster) && this.stockMadolche && !this.memory.usedEffect(c.code, 1, MZ) ? 309 :
          this.hasBeast() ? BLOCK : this.normalBody(c);
      case C.peting:
        return this.petingWindow ? BLOCK : this.normalBody(c);
      case C.messenger: case C.zolga: case C.hills: return this.normalBody(c);
      case C.snow: case C.flowers: case C.seedlings:
        return this.state.turn > 1 && this.foes.length === 0 && this.projectedDamage() + atk(c) >= this.state.lp[1] ?
          301 : BLOCK;
      default: return BLOCK;
    }
  }

  private normalBody(c: Card) {
    const rankFour = c.level === 4 && this.board.some(x => face(x) && x.level === 4 && (madolche(x) && madolche(c) ||
      !this.memory.madolcheSummons && [C.dweller, C.bagooska, C.diamondWolf].some(code => this.has(this.extra, code))));
    const link = madolche(c) && this.board.some(x => madolche(x) && face(x)) &&
      this.has(this.extra, C.sistart) && !this.live(C.sistart);
    if (rankFour || link) return 231;
    if (this.state.turn > 1 && this.safeAttack(c) && (this.foes.length || this.projectedDamage() + atk(c) >= this.state.lp[1]))
      return 202;
    return !this.board.length && madolche(c) ? 83 : BLOCK;
  }

  private summonScore(c: Card) {
    const score = this.baseSummonScore(c);
    const payoff = c.code === C.tiramisu && score >= 365 ? 235 :
      [C.tiarafraise, C.bagooska, C.dweller, C.zeus, C.typhon, C.goddess].some(id => id === c.code) ? 138 :
      c.code === C.teacher && this.needsGraveCleanup ? 118 : this.liveInterruption ? 45 : 85;
    return this.taxed(score, payoff, c.location, ...(c.code === C.chocolat ? [DECK] : []));
  }

  private get canBuildMadolche() {
    const bodies = this.board.filter(x => madolche(x) && face(x) && x.level === 4);
    const usable = this.board.some(x => face(x) && !disabled(x) && (
      x.code === C.anjelly && this.stockMadolche && !this.memory.usedEffect(x.code, 1, MZ) ||
      x.code === C.hootcake && !this.pristine && this.stockMadolche && !this.memory.usedEffect(x.code, 1, MZ) ||
      x.code === C.peting && this.petingPull && this.memory.specialSlots.has(slot(x))));
    const handLine = this.hand.some(x => madolche(x) && (x.code === C.peting && this.petingWindow ||
      this.normalAvailable && this.normalScore(x) >= 180));
    const stack = bodies.length >= 2 && (this.has(this.extra, C.teacher) &&
      (bodies.some(x => x.code === C.pudding) || this.needsGraveCleanup) ||
      this.has(this.extra, C.tiramisu) && (this.enemyField.length > 0 || this.has(this.extra, C.tiarafraise)));
    return this.access(C.promenade) && (this.board.some(madolche) || this.grave.some(madolche)) ||
      usable || handLine || stack || this.chocoLive;
  }

  private baseSummonScore(c: Card) {
    if (!this.ownTurn || !this.main || !this.summonAllowed(c)) return BLOCK;
    const guarded = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (guarded !== undefined) return guarded;
    const xyz = this.board.filter(x => face(x) && !!(kind(x) & XYZ));
    const promotable = xyz.filter(x => madolche(x) && (x.rank ?? 0) <= 4);
    const rankFour = this.board.filter(x => face(x) && x.level === 4);
    switch (c.code) {
      case C.fenrir: return !this.board.length ? 389 : BLOCK;
      case C.kaiju: {
        const second = this.foes.some(x => x.code === c.code && face(x));
        if (second && !this.board.some(x => x.code === c.code && face(x))) return 255;
        const offered = this.bestFoe('send', false, this.foes.filter(x => x.code !== c.code));
        return offered >= 92 || this.foes.some(x => face(x) && REFLECTORS.has(x.code)) ? 459 : BLOCK;
      }
      case C.teacher:
        if (rankFour.filter(madolche).length < 2) return BLOCK;
        if (this.live(C.teacher) && !rankFour.some(x => x.code === C.pudding) && !this.needsGraveCleanup) return BLOCK;
        return rankFour.some(x => x.code === C.pudding) ? 309 : 247;
      case C.tiramisu: {
        if (rankFour.filter(madolche).length < 2) return BLOCK;
        if (this.bestFoe('return', false) >= 55 && !this.live(C.tiramisu)) return 365;
        if (this.has(this.extra, C.tiarafraise) && !this.live(C.tiarafraise) && !this.live(C.tiramisu)) return 240;
        return this.state.turn > 1 && this.foes.length === 0 && rankFour.filter(madolche).length >= 2 &&
          rankFour.filter(madolche).map(atk).sort((a, b) => a - b).slice(0, 2).reduce((a, b) => a + b, 0) < atk(c) + 500 ? 171 : BLOCK;
      }
      case C.chocolat:
        if (promotable.some(x => this.chocoBase(x)) && !this.chocoLive && this.stockMadolche &&
            (this.hasMaterialFuel || this.live(C.ticket) || this.live(C.salon)) && this.room) return 337;
        if (!this.live(c.code) && this.state.turn > 1 && promotable.some(x =>
          (x.code === C.tiramisu && this.memory.usedEffect(x.code, 0, MZ) || x.code === C.teacher && !x.overlays?.length) &&
          atk(x) < atk(c) + Number(this.live(C.chateau)) * 500)) return 179;
        return BLOCK;
      case C.tiarafraise:
        if (this.live(c.code) || !xyz.some(x => x.code === C.tiramisu)) return BLOCK;
        return this.foes.length === 0 && this.state.phase === MP1 && this.state.turn > 1 ? 300 : 320;
      case C.sistart: {
        if (this.live(c.code)) return BLOCK;
        const plan = this.linkPlan(c);
        if (!plan) return BLOCK;
        const leftover = this.board.filter(x => madolche(x) && !plan.some(y => slot(y) === slot(x)));
        const protect = this.backrow.some(x => MADOLCHE_BACKROW.has(x.code)) && leftover.length > 0;
        const losesBoss = plan.some(x => boss(x) && this.retain(x) >= 100);
        const point = [0, 2, 4].some(seq => leftover.some(x => x.sequence === seq && face(x))) ||
          this.hand.some(x => madolche(x) && this.normalScore(x) >= 230) || this.chocoLive;
        const makeCat = this.has(this.extra, C.meowcaroons) && !this.live(C.meowcaroons) &&
          !this.memory.drawLocked && this.enemyField.length + Number(this.state.turn === 1) > 0;
        if (protect && !losesBoss) return point ? 253 : 199;
        return makeCat && leftover.length && !losesBoss && (this.hand.some(madolche) || !this.live(C.salon)) ? 220 : BLOCK;
      }
      case C.meowcaroons: {
        if (this.live(c.code) || this.memory.drawLocked) return BLOCK;
        const plan = this.linkPlan(c);
        if (!plan || plan.some(x => this.retain(x) >= 123)) return BLOCK;
        const extension = this.hand.some(madolche) || this.library.some(x => madolche(x) && this.summonValue(x, c.code) >= 220);
        return extension || this.library.some(x => MADOLCHE_BACKROW.has(x.code) && !this.access(x.code)) ? 224 : BLOCK;
      }
      case C.zeus: {
        if (this.state.phase !== MP2 || this.state.turn <= 1 || !this.memory.xyzBattled || !this.effectAllowed(c)) return BLOCK;
        const stack = xyz.filter(x => (x.overlays?.length ?? 0) > 0);
        if (stack.some(x => this.zeusHostScore(x) > 0)) return 388;
        return stack.length && !this.enemyField.length && !this.board.some(x => this.retain(x) >= 115) ? 184 : BLOCK;
      }
      case C.typhon:
        return this.state.turn > 1 && !this.live(c.code) && this.foes.length &&
          (this.state.phase === MP2 || !this.board.some(x => this.safeAttack(x)) || this.foes.some(x => atk(x) >= 3000)) &&
          this.bestFoe('return', false, this.foes) > 0 && !this.board.some(x => this.retain(x) >= 125) ? 202 : BLOCK;
      case C.bagooska:
        return rankFour.length >= 2 && !this.liveInterruption && !this.live(C.bagooska) && !this.live(C.dweller) &&
          (!this.canBuildMadolche || !this.board.some(x => madolche(x) && this.retain(x) >= 105)) &&
          this.foes.filter(x => kind(x) & LINK).length < 2 ? 196 : BLOCK;
      case C.dweller:
        return rankFour.length >= 2 && !this.live(C.dweller) &&
          (this.graveThreat() >= 55 || this.foes.some(x => kind(x) & LINK) ||
            this.state.turn === 1 && !this.canBuildMadolche && !this.has(this.extra, C.bagooska)) ? 204 : BLOCK;
      case C.diamondWolf:
        return rankFour.length >= 2 && this.effectAllowed(c) && this.bestFoe('destroy') >= 88 ? 266 : BLOCK;
      case C.goddess: {
        const plan = this.linkPlan(c);
        return this.effectAllowed(c) && plan?.some(x => x.controller === 1 &&
          (atk(x) >= 3000 || this.removal(x, 'send', false) >= 97)) &&
          plan.filter(x => x.controller === 0).every(x => this.retain(x) < 120) ? 395 : BLOCK;
      }
      case C.aussa:
        return this.effectAllowed(c) && this.linkPlan(c) && !this.live(c.code) &&
          this.enemyGrave.some(x => earth(x) && this.reviveValue(x) >= 100) ? 211 : BLOCK;
      case C.transverser:
        return this.effectAllowed(c) && this.linkPlan(c) && !this.live(c.code) &&
          this.foes.some(x => x.sequence <= 4 && atk(x) >= 2500) &&
          this.board.filter(x => !boss(x) && atk(x) <= 1600).length >= 3 ? 207 : BLOCK;
      case C.selene:
        return this.effectAllowed(c) && this.linkPlan(c) && !this.live(c.code) && this.has(this.extra, C.accesscode) &&
          [...this.grave, ...this.hand].some(x => (x.race ?? 0) & 2) &&
          this.cards.filter(x => (field(x) && face(x) || x.location === GY) && (kind(x) & SPELL)).length >= 3 &&
          (this.enemyField.length > 0 || !this.lethal()) ? 208 : BLOCK;
      case C.accesscode: {
        const plan = this.linkPlan(c);
        if (!this.effectAllowed(c) || !plan || this.live(c.code)) return BLOCK;
        const gain = Math.max(0, ...plan.map(x => x.link ?? 0)) * 1000;
        const spent = plan.reduce((sum, x) => sum + atk(x), 0);
        if (gain && this.foes.length === 0 && this.projectedDamage() - spent + atk(c) + gain >= this.state.lp[1]) return 480;
        return this.bestFoe('destroy', false) >= 80 && gain >= 2000 &&
          plan.every(x => this.retain(x) < 125) ? 331 : BLOCK;
      }
      default: return BLOCK;
    }
  }

  private zeusHostScore(c: Card) {
    const liveQueen = c.code === C.tiarafraise && !disabled(c) && this.hasMaterialFuel;
    const double = (c.overlays?.length ?? 0) >= 3;
    const threshold = liveQueen ? (double ? 155 : 205) : 60;
    return this.clearScore(c, 'send') >= threshold ? zeusMaterial(c) - Number(liveQueen) * 110 : BLOCK;
  }

  private materialScore(c: Card, source: number): number {
    if (c.controller === 1) return source === C.goddess ? 170 + this.removal(c, 'send', false) : BLOCK;
    if (source === C.chocolat) return 100 + (this.chocoBase(c) ? 210 : 0) - this.retain(c);
    if (source === C.tiarafraise) return c.code === C.tiramisu ? 200 : 80 - this.retain(c);
    if (source === C.zeus) return this.enemyField.length ? this.zeusHostScore(c) : zeusMaterial(c);
    if (source === C.typhon) return 155 - this.retain(c);
    if (source === C.teacher || source === C.tiramisu) {
      const feedPudding = source === C.teacher || !this.has(this.extra, C.tiarafraise);
      return 185 - this.retain(c) + (c.code === C.pudding && feedPudding ? 125 :
        c.code === C.peting && (this.memory.usedEffect(c.code, 1, MZ) || this.petingPull === false) ? 65 : 0);
    }
    const linkGain = source === C.accesscode ? (c.link ?? 0) * 25 : 0;
    return (guardBossCostScore(c, source, boss) ?? (135 - this.retain(c))) + linkGain +
      (c.code === C.sistart && source === C.meowcaroons && !this.backrow.some(x => MADOLCHE_BACKROW.has(x.code)) ? 70 : 0);
  }

  private linkPlan(target: Card, offered = [...this.board, ...(target.code === C.goddess ? this.foes : [])], selected: Card[] = []) {
    const rating = target.link ?? 0;
    if (!rating) return undefined;
    const min = target.code === C.goddess ? 4 : 2;
    const max = [C.sistart, C.transverser, C.aussa].includes(target.code) ? 2 : rating;
    const eligible = (c: Card) => face(c) && (target.code === C.sistart ? c.controller === 0 && madolche(c) :
      c.controller === 1 ? target.code === C.goddess && !!(kind(c) & EFFECT) :
        target.code === C.aussa || target.code === C.selene || !!(kind(c) & EFFECT));
    const pool = offered.filter(c => c.location === MZ && eligible(c) && selected.every(x => slot(x) !== slot(c)));
    if (!selected.every(eligible) || pool.length + selected.length < min) return undefined;
    let best: Card[] | undefined;
    let score = -Infinity;
    const visit = (group: Card[], from: number, materials: number) => {
      if (materials === rating) {
        if (group.length < min || target.code === C.meowcaroons && !group.some(madolche) ||
            target.code === C.aussa && !group.some(earth) ||
            target.code === C.selene && !group.some(c => !!((c.race ?? 0) & 2)) ||
            group.filter(c => c.controller === 1).length > 1) return;
        const value = group.reduce((sum, c) => sum + this.materialScore(c, target.code) - 125, 0);
        if (value > score) { best = group; score = value; }
        return;
      }
      if (materials > rating || group.length === max) return;
      for (let i = from; i < pool.length; i++) {
        const c = pool[i];
        visit([...group, c], i + 1, materials + 1);
        if ((c.link ?? 0) > 1) visit([...group, c], i + 1, materials + c.link!);
      }
    };
    const start = (i: number, total: number) => {
      if (i === selected.length) { visit(selected, 0, total); return; }
      start(i + 1, total + 1);
      const link = selected[i].link ?? 0;
      if (link > 1) start(i + 1, total + link);
    };
    start(0, 0);
    return best;
  }

  private reflect(target: Card) { return face(target) && !disabled(target) && REFLECTORS.has(target.code); }
  private battleFoes(foes: Card[]) {
    const forced = this.pain && foes.filter(c => face(c) && YUBEL.has(c.code));
    return forced && forced.length ? forced : foes;
  }
  private battleOutcome(attacker: Card, target: Card) {
    const power = atk(attacker);
    const attacking = attackPosition(target);
    const opposingPower = target.code ? (attacking ? atk(target) : target.defense ?? 0) : 1850;
    const difference = power - opposingPower;
    const live = !!target.code && !disabled(target); // A known set defender is face-up at damage calculation.
    const yubel = live && YUBEL.has(target.code);
    const reflects = face(target) && this.pain && YUBEL.has(target.code) || live && MIKANKO.has(target.code);
    const eater = face(target) && live && target.code === 63845230 &&
      !this.memory.enemyUsed.has(`${target.code}:0:${MZ}`);
    const battleDamage = attacking ? Math.max(0, difference) : 0;
    const burn = yubel && (target.code === YUBEL_GUARDIAN || attacking && YUBEL_BATTLE_BURN.has(target.code)) ?
      power : live && !face(target) && target.code === 31305911 ? 1000 : 0;
    return {
      damage: yubel || reflects || eater ? 0 : battleDamage,
      damageTaken: eater ? 0 : Math.max(0, -difference) + (reflects ? battleDamage : 0) + burn,
      targetLeaves: !(yubel || live && (MIKANKO.has(target.code) || BATTLE_INDESTRUCTIBLE.has(target.code))) &&
        (difference > 0 || attacking && difference === 0),
      attackerLeaves: eater || attacking && difference <= 0 || yubel && burn > 0 &&
        (target.code === YUBEL_GUARDIAN || target.code === 31764700),
    };
  }

  private battleTarget(attacker: Card, target: Card, result = this.battleOutcome(attacker, target)) {
    if (result.damageTaken || atk(attacker) <= 0 || !result.damage && !result.targetLeaves) return BLOCK;
    if (!face(target) && !target.code && atk(attacker) < 2000) return BLOCK;
    const value = publicBattleAttackValue(attacker, target, this.frame);
    if (result.attackerLeaves) return value > 0 && !boss(attacker) ? 8 : BLOCK;
    return value;
  }
  private safeAttack(c: Card, foes = this.foes) {
    if (!atk(c)) return false;
    const targets = this.battleFoes(foes);
    const direct = !!c.direct && targets === foes || targets.length === 0;
    const safe = targets.filter(x => this.battleTarget(c, x) > 0);
    return (direct || safe.length > 0) && canSafelyAttackTarget(c, safe, x => x, direct);
  }
  private battleLoss(c: Card, target: Card) {
    const result = this.battleOutcome(c, target);
    return result.damageTaken + (result.attackerLeaves ? this.retain(c) * 8 : 0);
  }
  private get attackers() {
    return this.board.filter(c => face(c) && attackPosition(c) && atk(c) > 0 &&
      (this.memory.attacked.get(slot(c)) ?? 0) < (this.memory.doubleAttack.has(slot(c)) ? 2 : 1));
  }
  private projectedDamage(buff = 0, attackers = this.attackers, enemies = this.foes) {
    const turns = attackers.flatMap(c => {
      const projected = buff && madolche(c) ? { ...c, attack: atk(c) + buff } : c;
      return this.memory.doubleAttack.has(slot(c)) && !this.memory.attacked.has(slot(c)) ? [projected, projected] : [projected];
    });
    const memo = new Map<number, number>();
    const visit = (used: number, killed: number): number => {
      const key = used * 256 + killed;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      const living = enemies.filter((_, i) => !(killed & (1 << i)));
      const targets = this.battleFoes(living);
      if (!living.length) return turns.reduce((sum, c, i) => sum + (used & (1 << i) ? 0 : atk(c)), 0);
      let best = 0;
      for (const [i, c] of turns.entries()) {
        if (used & (1 << i)) continue;
        if (c.direct && targets === living) best = Math.max(best, atk(c) + visit(used | (1 << i), killed));
        for (const [j, target] of enemies.entries()) {
          if (!targets.includes(target)) continue;
          const result = this.battleOutcome(c, target);
          if (this.battleTarget(c, target, result) <= 0) continue;
          const spent = result.attackerLeaves ? turns.reduce((mask, card, n) =>
            slot(c) === slot(card) ? mask | (1 << n) : mask, used) : used | (1 << i);
          best = Math.max(best, result.damage + visit(spent, result.targetLeaves ? killed | (1 << j) : killed));
        }
      }
      memo.set(key, best);
      return best;
    };
    return Math.floor(visit(0, 0) / (this.memory.prosperity ? 2 : 1));
  }
  private lethal() { return this.projectedDamage() >= this.state.lp[1]; }

  private setScore(c: Card) {
    if (!this.ownTurn || !this.main || this.backrow.filter(x => x.sequence < 5).length >= 5) return BLOCK;
    if (this.state.phase === MP1 && this.state.turn > 1 && this.attackers.some(x => this.safeAttack(x))) return BLOCK;
    if (c.code === C.promenade) return this.board.some(madolche) || this.grave.some(madolche) ? 122 : 55;
    if (c.code === C.teaBreak) return this.pristine ? 111 : 20;
    if ([C.dessert, C.called, C.crossout, C.droplet, C.imperm, C.purge, C.metaverse].includes(c.code))
      return this.backrow.some(x => x.code === c.code) ? BLOCK : c.code === C.imperm && !this.board.length &&
        !this.backrow.length && this.hand.some(x => x.code === C.fuwalos) ? BLOCK : 84;
    return BLOCK;
  }

  private commandScore(o: Choice, c?: Card): number {
    switch (o.label) {
      case L.pass: case L.end: return 0;
      case L.main2: return 1;
      case L.shuffle: return BLOCK;
      case L.battle:
        if (!this.ownTurn || this.state.turn <= 1 || this.state.phase !== MP1) return BLOCK;
        return this.lethal() ? 425 : this.attackers.some(x => this.safeAttack(x)) ? 201 : BLOCK;
    }
    if (!c) return this.fail(`missing card for ${o.label}`);
    if (c.controller !== 0) this.fail(`native command ${o.label} has an opposing source`);
    switch (o.label) {
      case L.activate: case L.chain:
        if (!o.card?.forced && this.state.phase === MP1 && this.state.turn > 1 && this.lethal() &&
            [C.anjelly, C.peting, C.hootcake, C.meowcaroons, ...VERNUSYLPH].includes(c.code)) return BLOCK;
        return this.activation(c, description(o));
      case L.normal: return this.normalScore(c);
      case L.special:
        if (this.state.phase === MP1 && this.state.turn > 1 && this.lethal() && c.code !== C.accesscode) return BLOCK;
        return this.summonScore(c);
      case L.setSpell: return this.setScore(c);
      case L.setMonster:
        return monster(c) && !HAND_TRAPS.has(c.code) && (c.level ?? 12) <= 4 && !this.board.length && !this.memory.noSummons &&
          (c.defense ?? 0) >= 1500 ? 44 : BLOCK;
      case L.repos:
        if (!this.ownTurn || !this.main) return BLOCK;
        if (c.code === C.bagooska) {
          if (attackPosition(c)) return this.state.phase === MP2 && this.foes.some(x => !(kind(x) & LINK)) ? 187 : BLOCK;
          return this.state.phase === MP1 && this.projectedDamage(0, [...this.attackers, { ...c, position: ATTACK }]) >= this.state.lp[1]
            ? 463 : BLOCK;
        }
        return this.state.turn > 1 && this.state.phase === MP1 && !attackPosition(c) && this.safeAttack(c) ? 205 + atk(c) / 100 : BLOCK;
      case L.attack: {
        if (!this.ownTurn || !this.fighting || !this.safeAttack(c)) return BLOCK;
        if (c.direct || this.foes.length === 0) return atk(c) >= this.state.lp[1] * (this.memory.prosperity ? 2 : 1) ? 600 :
          221 + atk(c) / 100 + Number(!!(kind(c) & XYZ) && !this.memory.xyzBattled && this.has(this.extra, C.zeus)) * 12;
        const rest = this.attackers.filter(x => slot(x) !== slot(c));
        const score = Math.max(...this.battleFoes(this.foes).map(x => {
          if (this.battleTarget(c, x) <= 0) return BLOCK;
          const result = this.battleOutcome(c, x);
          return result.damage + this.projectedDamage(0, rest,
            result.targetLeaves ? this.foes.filter(y => slot(y) !== slot(x)) : this.foes);
        }));
        return 185 + score / 100 - atk(c) / 170 + Number(c.code === C.fenrir) * 23;
      }
      default: return this.fail(`unknown native command ${o.label}`);
    }
  }

  private command() {
    const forced = this.choices.filter(o => o.card?.forced);
    if (this.p.forced && !forced.length && this.choices.some(o => o.label === L.pass))
      this.fail('forced chain offers an illegal pass');
    const eligible = forced.length ? forced : this.choices;
    const scored = rank(eligible, o => this.commandScore(o, o.card ? this.detail(o.card) : undefined));
    if (!scored.length) this.fail('empty command prompt');
    let best = scored[0].item;
    let required = false;
    const forcedChain = this.p.opcode === 16 && (this.p.forced || forced.length > 0);
    if (scored[0].score < 0 && !forcedChain) {
      const attacks = eligible.filter(o => o.label === L.attack && o.card);
      const forcedBattle = eligible.find(o => o.label === L.battle && this.state.turn > 1 && this.ownTurn && this.state.phase === MP1);
      if (this.p.opcode === 10 && attacks.length) {
        best = rank(attacks, o => {
          const c = this.detail(o.card!);
          return -Math.min(...this.battleFoes(this.foes).map(x => this.battleLoss(c, x)));
        })[0].item;
        required = true;
      } else if (this.p.opcode === 11 && forcedBattle) {
        best = forcedBattle;
        required = true;
      } else this.fail('no safe native command or legal pass');
    }
    const c = best.card ? this.detail(best.card) : undefined;
    if (c && (best.label === L.activate || best.label === L.chain)) {
      const desc = description(best);
      this.memory.intent = { kind: 'activate', card: c,
        desc: c.code === C.channeler && effectIndex(c.code, desc) < 0 ? c.code * 16 + Number(this.fighting) : desc };
      if (c.code === C.crossout) this.memory.declared = this.enemyLink?.card;
      if (c.code === C.called) this.memory.calledTarget = this.calledTarget(c);
    } else if (c && [L.special, L.normal, L.setMonster].some(x => x === best.label)) {
      this.memory.intent = { kind: 'summon', card: c, desc: 0 };
      this.memory.attacker = undefined;
    } else if (c && best.label === L.attack) {
      this.memory.intent = { kind: 'attack', card: c, desc: 0 };
      this.memory.attacker = c;
      this.memory.forcedAttack = required || !eligible.some(o => o.label === L.main2 || o.label === L.end);
    } else if (best.label !== L.pass) {
      this.memory.intent = this.memory.attacker = undefined;
    }
    const reason = required ? `Required ${best.label} · minimize loss` :
      best.label === L.battle ? this.lethal() ? 'Battle phase · projected lethal' : 'Battle phase · safe damage or favorable trade' :
      c ? `${best.label} ${name(c.code)}` : best.label;
    return this.emit({ value: best.value }, reason, c?.code);
  }

  private source(): Source {
    const { p, memory } = this;
    const chain = memory.source();
    const intent = memory.intent;
    const explicit = resolvePromptCardCode(p) || (p.description && p.description >= 0x10000 ? p.description >>> 4 : 0);
    if (explicit) {
      const current = chain?.card === explicit ? chain : undefined;
      const desc = p.description ?? current?.description ?? (intent?.card.code === explicit ? intent.desc : 0);
      return { code: explicit, index: effectIndex(explicit, desc), location: p.card?.location ?? current?.location ??
        (intent?.card.code === explicit ? intent.card.location : undefined), hostile: current?.owner === 1 };
    }
    if (chain && (memory.solving || !intent || chain.owner === 0))
      return { code: chain.card, index: chain.effect, location: chain.location, hostile: chain.owner === 1 };
    if (intent && intent.kind !== 'attack') return { code: intent.card.code,
      index: effectIndex(intent.card.code, intent.desc), location: intent.card.location };
    return { code: 0, index: -1 };
  }

  private yesNo() {
    const source = this.source();
    const { code, index } = source;
    const desc = this.p.description ?? (index >= 0 ? code * 16 + index : 0);
    const c = this.p.card ? this.detail(this.p.card) : this.board.find(x => x.code === code) ??
      this.own.find(x => x.code === code) ?? candidate(code, MZ);
    let yes: boolean;
    if (this.p.opcode === 13 && (desc === 30 || desc === 31)) {
      const current = this.memory.attacker ?? (this.memory.battleActor && this.board.find(x =>
        slot(x) === slot(this.memory.battleActor!)));
      const attacker = current && this.board.find(x => x.code === current.code && slot(x) === slot(current));
      if (!this.ownTurn || !this.fighting || !current) this.fail('battle confirmation without an active attack');
      yes = !!attacker && (desc === 31 ? atk(attacker) > 0 : this.safeAttack(attacker));
      this.memory.attacker = yes ? attacker : undefined;
      this.memory.intent = yes && attacker ? { kind: 'attack', card: attacker, desc: 0 } : undefined;
      this.requireChoice(Number(yes));
      return this.emit({ value: Number(yes) }, yes ? 'Continue attack after battle replay' : 'Stop unsafe attack after battle replay',
        attacker?.code);
    } else if (this.p.opcode === 12) {
      let effect = desc;
      if (c.code === C.channeler && effectIndex(c.code, effect) < 0) {
        effect = c.code * 16 + 1; // SELECT_EFFECTYN offers the battle trigger; the search is an idle ignition.
      } else if (effect === 221) {
        const trigger = c.code === C.teacher ? 1 : c.code === C.chocolat ? 2 : c.code === C.peting ? 1 :
          c.code === C.fenrir ? 2 : c.code === C.anjelly || c.code === C.messenger || c.code === C.magileine ||
          c.code === C.salon ? 1 : 0;
        effect = c.code === C.zeus ? c.code * 16 + 2 : c.code * 16 + trigger;
      }
      if (!c.code) this.fail('effect confirmation has no source card');
      const value = this.activation(c, effect);
      yes = value > 0;
      if (yes) {
        this.memory.intent = { kind: 'activate', card: c, desc: effect };
        if (c.code === C.called) this.memory.calledTarget = this.calledTarget(c);
      }
    } else if (desc === C.zeus * 16 || desc === C.typhon * 16) {
      yes = this.memory.intent?.kind === 'summon' && this.memory.intent.card.code * 16 === desc;
    } else if (code === C.chateau && index === 0) {
      const targets = this.memory.source()?.targets ?? [];
      const recycling = this.grave.filter(c => targets.some(t => slot(t) === slot(c)));
      const canStack = this.has(this.extra, C.chocolat) && this.stockMadolche &&
        this.board.some(x => madolche(x) && !!(kind(x) & XYZ) && face(x) && this.chocoBase(x));
      const candidates = recycling.length ? recycling : this.grave;
      yes = candidates.some(x => this.chateauHandValue(x) > (canStack && this.hand.some(madolche) ? 190 : 0)) &&
        (!this.chocoCanTrigger || recycling.some(x => MADOLCHE_BACKROW.has(x.code)) ||
          recycling.filter(madolcheMainMonster).length > 1);
      this.memory.chateauRedirect = yes;
    } else if (VERNUSYLPH.has(code) && index === 0) {
      yes = this.room && this.grave.some(x => {
        const score = this.reviveValue(x);
        return score >= 70 && this.taxed(score, score >= 155 ? 115 : 65, GY) > 0;
      });
    } else if (code === C.dessert && index === 2) {
      yes = this.room && [...this.hand, ...this.extra].some(x => madolche(x) && this.summonAllowed(x) &&
        this.taxed(150, x.code === C.tiarafraise ? 150 : 65, x.location) > 0);
    } else if (code === C.teaBreak && index === 0) {
      yes = this.bestFoe('destroy') > 0;
    } else if (code === C.sistart && desc === 96) {
      yes = this.grave.some(madolche);
    } else {
      this.fail(`unsupported yes/no question ${desc} for ${name(code)}`);
    }
    this.requireChoice(Number(yes));
    return this.emit({ value: Number(yes) }, `${yes ? 'Accept' : 'Decline'} ${name(code)} · effect ${index}`, code);
  }

  private extraCost(c: Card) {
    const copies = this.extra.filter(x => x.code === c.code).length;
    const core = c.code === C.teacher || c.code === C.chocolat || c.code === C.sistart || c.code === C.tiramisu;
    if (core && copies <= 1) return -350;
    if (c.code === C.tiarafraise || c.code === C.meowcaroons || c.code === C.zeus) return -110 + copies * 8;
    if (c.code === C.typhon || c.code === C.bagooska || c.code === C.dweller) return -45;
    return core ? 35 + (copies - 2) * 17 : 115 + copies * 7;
  }

  private option() {
    const source = this.source();
    const codesInOptions = this.choices.map(o => description(o)).filter(d => d >= 0x10000).map(d => d >>> 4);
    const code = source.code || codesInOptions[0] || 0;
    const missingStarter = !this.hand.some(c => this.normalScore(c) >= 235 || c.code === C.peting && this.pristine);
    const scored = rank(this.choices, o => {
      const desc = description(o);
      const index = effectIndex(code, desc);
      switch (code) {
        case C.ticket:
          if (desc !== 1152 && desc !== 1190) break;
          return desc === 1152 && this.room && this.hasFairy() && !this.memory.noSummons &&
            (this.ownTurn || this.library.some(x => x.code === C.peting && this.summonAllowed(x) ||
              x.code === C.messenger && this.hasBeast() && this.summonAllowed(x))) ? 100 :
            desc === 1190 && !this.memory.drawLocked ? 70 : 0;
        case C.metaverse:
          if (desc === 1190 || desc === 1150) return desc === 1150 ? 100 : this.memory.drawLocked ? 0 : 80;
          break;
        case C.storm: if (index >= 0 && index <= 1) return this.stormValue(index); break;
        case C.prosperity: {
          if (index !== 0 && index !== 1) break;
          const budget = this.extra.filter(x => this.extraCost(x) >= 0 && ![C.teacher, C.chocolat, C.sistart, C.tiramisu]
            .includes(x.code)).length;
          return index === 1 && missingStarter && budget >= 6 ? 130 : index === 0 ? 100 : 55;
        }
        case C.talent:
          if (index === 0) return this.memory.drawLocked || this.memory.prosperity ? BLOCK : this.hand.length <= 2 ? 177 : 130;
          if (index === 1) return 80 + this.bestFoe('send', false, this.foes.filter(face));
          if (index === 2) return this.state.turn === 1 && this.board.some(boss) ? 161 : 83;
          break;
        default: break;
      }
      if (desc === C.salon * 16) return this.memory.ownNormal >= 1 ? 135 : 65;
      if (desc === C.chocolat * 16 || desc === C.tiarafraise * 16 || desc === C.zeus * 16 || desc === C.typhon * 16)
        return 125;
      // The core includes its base Normal Summon procedure alongside Salon.
      if ((source.code === C.salon || this.memory.intent?.kind === 'summon') && (desc === 0 || desc === 1)) return 100;
      return this.fail(`unsupported option description ${desc} for ${name(code)}`);
    });
    const best = scored[0];
    if (!best || best.score < 0) this.fail(`no legal scored option for ${name(code)}`);
    return this.emit({ value: best.item.value }, `Option ${description(best.item)} for ${name(code)}`, code);
  }

  private recycle(c: Card, source: number) {
    if (c.controller === 1) return publicGraveRemovalValue(c, this.frame) +
      (this.enemyLink?.targets?.some(t => slot(t) === slot(c)) ? 200 : 0);
    if (this.needsGraveCleanup && monster(c)) return 220 + (madolche(c) ? 20 : 0);
    if (c.code === C.pudding) return this.chocoLive ? 135 : 115;
    if (c.code === C.promenade && this.board.some(x => x.code === C.chocolat && !x.overlays?.includes(C.pudding))) return 10;
    if (c.code === C.dessert && this.board.some(x => (kind(x) & XYZ) && madolche(x))) return 8;
    if (MADOLCHE_BACKROW.has(c.code)) return 104 + (this.live(C.chateau) ? 15 : 0);
    if (madolche(c)) {
      if (source === C.chocolat && kind(c) & (LINK | XYZ)) return 25;
      const triggers = this.live(C.ticket) || this.live(C.salon) || this.chocoLive;
      return (triggers ? 84 : 45) + this.searchValue(c, source) / 5;
    }
    if (source === C.meowcaroons && monster(c)) return 93 - this.retain(c) / 8;
    return 17 - this.retain(c) / 5;
  }

  private detach(c: Card, source: number) {
    if (c.code === C.pudding && (source === C.teacher || source === C.chocolat)) return -255;
    if (c.code === C.pudding && source === C.tiramisu && !this.has(this.extra, C.tiarafraise)) return -50;
    return 145 - this.retain(c) + (madolche(c) && [C.teacher, C.tiramisu, C.tiarafraise].includes(source) ? 40 : 0) +
      (c.code === C.teacher ? 53 : 0);
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean) {
    const code = source.code;
    const opposing = c.controller === 1;
    const ownField = !opposing && field(c);
    if (source.hostile) return opposing ? this.removal(c, 'send', false) : 130 - this.retain(c);
    if (material) return this.materialScore(c, code);
    if (code === C.typhon && c.location === MZ) return typhonReturn(c);
    if (hint === H.detach || c.location & OVERLAY) return this.detach(c, code);
    if (code === C.prosperity && c.location === EXTRA) return this.extraCost(c);
    if (code === C.zeus && source.index === 2 || code === C.promenade && hint === H.xyz && !field(c)) {
      return (c.code === C.pudding && code === C.promenade && this.board.some(x =>
        x.code === C.chocolat && !x.overlays?.includes(C.pudding)) ? 245 : 100 - this.retain(c) +
          Number(c.location === DECK) * 36 + Number(c.location === GY && monster(c) && this.needsGraveCleanup) * 87);
    }
    if (hint === H.discard || code === C.herald && !opposing && c.location === HAND) return this.discardValue(c, code);
    if (hint === H.set && MADOLCHE_BACKROW.has(c.code)) return this.backrowValue(c.code, true);
    if (hint === H.add || hint === H.operate && code === C.metaverse) return this.searchValue(c, code);
    if (hint === H.summon) {
      const value = VERNUSYLPH.has(code) ? this.reviveValue(c, true) : this.summonValue(c, code);
      return value <= 0 ? value : value - this.drawCost(c.location) * (this.liveInterruption ? 170 : 80);
    }
    if (code === C.called && c.location === GY && opposing) {
      const target = this.memory.calledTarget ?? this.calledTarget(candidate(C.called, source.location ?? SZ));
      return (target?.code === c.code && slot(target) === slot(c) ? 500 : 0) + this.recycle(c, code);
    }
    if (hint === H.recycle && (!opposing || c.location === GY)) return this.recycle(c, code);
    if (code === C.kaiju && opposing && c.location === MZ) return this.removal(c, 'send', false) +
      Number(this.reflect(c)) * 160;
    if (code === C.hootcake && c.location === GY && !opposing)
      return 120 - this.recycle(c, code) / 2 + Number(!madolche(c) && monster(c)) * 75 +
        Number(this.needsGraveCleanup && monster(c)) * 130;
    if (code === C.crossout && c.location === DECK) return c.code === this.memory.declared ? 300 : -this.retain(c);
    if (code === C.teacher && c.location === MZ && source.index !== 1)
      return opposing ? BLOCK : 90 + Number(this.threatened(c, true)) * 170 + this.retain(c) / 2;
    if (code === C.promenade) {
      if (opposing) return this.promenadeTarget(c);
      if (source.index === 1 && ownField) return c.code === C.chocolat && !this.chocoFuel(c) ? 215 :
        (!c.overlays?.length ? 160 : 62);
      if (c.location === GY) return 175 + this.recycle(c, code);
      return 145 - this.retain(c);
    }
    if (code === C.dessert) {
      if (source.index === 1 || source.location === GY) return this.dessertMaterialValue(c);
      if (opposing) return 96 + this.removal(c, 'return') + atk(c) / 70;
      return 160 - this.retain(c) + Number(this.threatened(c)) * 90 +
        Number(c.location === MZ && !!(kind(c) & XYZ) && !c.overlays?.length) * 36;
    }
    if (code === C.fenrir && opposing) return this.removal(c, 'banish') + Number(this.reflect(c)) * 160;
    if (code === C.accesscode && hint === H.target && (ownField || c.location === GY))
      return (c.link ?? 0) * 100;
    if (code === C.accesscode && hint === H.banish && !opposing)
      return c.location === GY ? 220 - this.recycle(c, code) : 125 - this.retain(c);
    if (code === C.droplet && !opposing && (hint === H.send || hint === H.operate)) {
      const protect = guardBossCostScore(c, code, boss);
      return (protect ?? 100 - this.retain(c)) + (this.preservePeting && monster(c) ? -210 : 0) +
        Number(this.threatened(c)) * 45;
    }
    if ((([C.tiramisu, C.tiarafraise].includes(code) || hint === H.recycle || hint === H.bounce) && opposing)) {
      return this.removal(c, 'return', false) + Number(this.reflect(c)) * 110 +
        Number(this.memory.battleActor && slot(this.memory.battleActor) === slot(c)) * 52;
    }
    if ([C.droplet, C.veiler, C.imperm, C.kaiju].includes(code) && opposing && field(c)) return this.negate(c, code !== C.droplet) +
      Number(this.activeChains.some(e => e.owner === 1 && !e.disabled && e.card === c.code && e.sequence === c.sequence)) * 130;
    if (code === C.diamondWolf || code === C.transverser) {
      if (opposing) return this.removal(c, code === C.diamondWolf ? 'destroy' : 'send', true) + 60;
      return 125 - this.retain(c);
    }
    if (code === C.snow && hint === H.faceUp) return this.safeAttack(c) ?
      160 + atk(c) / 20 - Number(this.memory.doubleAttack.has(slot(c))) * 150 : 15;
    if (hint === H.banish && opposing) return this.removal(c, 'banish');
    if (hint === H.destroy && opposing) return this.removal(c, 'destroy', code !== C.accesscode);
    if (hint === H.negate && opposing) return this.negate(c);
    if (hint === H.control && opposing) return this.removal(c, 'send', false) + atk(c) / 60;
    if (hint === H.target && code === C.sistart) return this.recycle(c, code);
    if (opposing) return c.location === GY ? this.recycle(c, code) : this.removal(c, 'send', false);
    if (hint === H.release || hint === H.send || hint === H.tribute) return guardBossCostScore(c, code, boss) ?? 100 - this.retain(c);
    return this.retain(c);
  }

  private select() {
    const { p } = this;
    if (!p.cards) this.fail('selection has no native card list');
    const min = p.min ?? 1, max = p.max ?? min;
    // Tribute prompts measure the minimum in tribute value and the maximum in cards.
    if (!int(min, 0, 63) || !int(max, p.opcode === 20 ? 0 : min, p.opcode === 26 ? 255 : 63) ||
        p.opcode === 26 && max > 0 && (p.selected?.length ?? 0) > max)
      this.fail('invalid native selection bounds');
    const source = this.source();
    const pool = p.cards.map(x => this.detail(x));
    const selected = (p.selected ?? []).map(x => this.detail(x));
    const hint = this.numericHint();
    if (this.memory.chateauRedirect && p.opcode === 15 && hint === H.bounce && pool.length &&
        pool.every(c => c.controller === 0 && c.location === GY && monster(c))) {
      const ordered = rank(pool, c => this.chateauHandValue(c));
      const reserve = this.chocoCanTrigger ? ordered.findLast(x => madolcheMainMonster(x.item)) : undefined;
      const redirect = ordered.filter(x => x !== reserve);
      if (redirect.length < min) this.fail('Chateau has no legal split for the committed replacement');
      const count = Math.min(max, redirect.length, Math.max(min, redirect.filter(x => x.score > 0).length));
      this.memory.chateauRedirect = false;
      return this.emit({ indices: redirect.slice(0, count).map(x => x.index) }, 'Return Madolche starters with Chateau', C.chateau);
    }
    const attacker = this.memory.attacker && this.memory.intent?.kind === 'attack' ?
      this.detail(this.memory.attacker) : undefined;
    if (p.opcode === 15 && attacker && !source.code && (hint === H.attack || !hint) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.fighting, this.memory.chains.length, min, max, pool)) {
      const rest = this.attackers.filter(x => slot(x) !== slot(attacker));
      const best = rank(pool, c => {
        const result = this.battleOutcome(attacker, c);
        const score = this.battleTarget(attacker, c, result);
        return score > 0 ? score + this.projectedDamage(0, rest,
          result.targetLeaves ? this.foes.filter(x => slot(c) !== slot(x)) : this.foes) / 55 : BLOCK;
      })[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${name(attacker.code)}`, best.item.code);
      if (p.cancelable && !this.memory.forcedAttack)
        return this.emit({ cancel: true }, 'Cancel battle attack · all offered targets are unsafe', attacker.code);
      const least = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} · minimize loss`, least.item.code);
    }
    if (hint === H.attack) this.fail('attack target prompt without an isolated battle window');
    const summonIntent = this.memory.intent?.kind === 'summon';
    const nativeMaterial = isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, NO_FUSION);
    const material = !!(p.opcode === 20 || pool.length > 0 && pool.every(x => x.location === MZ) &&
      (MATERIAL_HINTS.has(hint) && (summonIntent || !NON_MATERIAL.has(source.code)) ||
        summonIntent && (nativeMaterial || p.opcode === 15 && (PRINTED[source.code]?.[0] ?? 0) & (XYZ | LINK))));
    if (!source.code && !material && !Object.values(H).some(x => x === hint))
      this.fail(`selection has no known source or hint ${hint}`);
    const ordered = rank(pool, c => this.selectionScore(c, source, hint, material));
    const note = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} · hint ${hint || 'none'}`;
    const group = material && (PRINTED[source.code]?.[0] ?? 0) & LINK ?
      this.linkPlan(candidate(source.code, EXTRA), pool, selected) : undefined;
    if (p.opcode === 26) {
      const fitsGroup = (x: typeof ordered[number]) => !group || group.some(c => slot(c) === slot(x.item) && c.code === x.item.code);
      const next = ordered.find(x => fitsGroup(x) && !selected.some(c => slot(c) === slot(x.item) && c.code === x.item.code));
      const more = next && next.score >= 65 && max > selected.length && this.variableCount(source, hint, pool) > selected.length;
      if (p.finishable && (!more || material))
        return this.emit({ cancel: true }, `Finish ${note} · ${selected.length} selected`, source.code);
      if (!next || max > 0 && selected.length >= max) this.fail(`no legal candidate for ${note}`);
      return this.emit({ indices: [next.index] }, `${note} · ${name(next.item.code)}`, next.item.code);
    }
    if (p.opcode === 20) {
      const weights = new Map<number, { indices: number[]; score: number }>([[0, { indices: [], score: 0 }]]);
      for (const x of ordered) {
        const weight = x.item.tribute ?? 1;
        if (!int(weight, 1, 63)) this.fail('invalid native tribute weight');
        for (const [paid, group] of [...weights]) {
          if (group.indices.length >= max) continue;
          const amount = Math.min(min, paid + weight);
          const old = weights.get(amount);
          const score = group.score + x.score;
          if (!old || old.indices.length > group.indices.length + 1 ||
            old.indices.length === group.indices.length + 1 && old.score < score)
            weights.set(amount, { indices: [...group.indices, x.index], score });
        }
      }
      const paid = weights.get(min);
      if (!paid) this.fail('no legal tribute combination');
      return this.emit({ indices: paid.indices }, note, source.code);
    }
    if (ordered.length < min) this.fail(`insufficient candidates for ${note}`);
    if (hint === H.fieldFirst && p.cancelable && !ordered.some(x => x.score >= 60))
      return this.emit({ cancel: true }, 'Expand native field-first candidates', source.code);
    const count = Math.max(min, Math.min(max, this.variableCount(source, hint, pool)));
    let chosen = group && group.length >= min && group.length <= max ?
      ordered.filter(x => group.some(c => slot(c) === slot(x.item) && c.code === x.item.code)) : ordered.slice(0, count);
    if (source.code === C.dessert && hint === H.bounce && count === 2 ||
      source.code === C.diamondWolf && hint === H.destroy && count === 2) {
      const first = ordered.find(x => x.item.controller === 0 && (source.code === C.dessert ? madolche(x.item) :
        !!((x.item.race ?? 0) & (BEAST | 0x8000 | 0x200))));
      const enemy = ordered.find(x => x.item.controller === 1);
      if (first && enemy) chosen = [first, enemy];
    }
    if (chosen.length < min || chosen.length > max) this.fail(`invalid candidate group for ${note}`);
    return this.emit({ indices: chosen.map(x => x.index) }, note, chosen[0]?.item.code);
  }

  private variableCount(source: Source, hint: number, pool: Card[]) {
    const { code } = source;
    if ((code === C.tiramisu || code === C.tiarafraise) && (hint === H.recycle || pool.every(c => c.location === GY)))
      return pool.some(c => c.controller === 0) ? Math.min(2, Math.max(1, this.enemyField.length)) :
        pool.filter(c => this.removal(c, 'return', false) >= 28 || this.reflect(c)).length;
    if (code === C.teacher && (source.index === 1 || hint === H.recycle))
      return Math.min(2, pool.filter(x => this.recycle(x, code) >= (this.ownTurn ? 75 : 65)).length);
    if (code === C.droplet && pool.every(c => c.controller === 0)) {
      const useful = this.foes.filter(x => this.negate(x, false) >= 75).length;
      return Math.min(useful, pool.filter(c => this.selectionScore(c, source, hint, false) >= 35).length);
    }
    return 1;
  }

  private numericHint() { return Number(this.p.hint) || this.memory.hint; }

  private places() {
    const places = this.p.places;
    const count = this.p.count || 1;
    if (!Array.isArray(places) || !int(count, 1, places.length) || places.some(x => !x || !int(x.controller, 0, 1) ||
      x.location !== MZ && x.location !== SZ || !int(x.sequence, 0, x.location === MZ ? 6 : 7)) ||
        new Set(places.map(slot)).size !== places.length) this.fail('invalid native place selection');
    const source = this.source().code;
    const pointed = (extraZone: number, mainZone: number) => mainZone === 2 || mainZone === (extraZone === 5 ? 0 : 4);
    const scores = rank(places, x => {
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 20 - Math.abs(x.sequence - 2);
      if (source === C.kaiju && x.controller === 1) return 115 + Math.abs(x.sequence - 2);
      if (x.controller === 1) return -50;
      if (x.location === MZ && source === C.sistart && x.sequence >= 5)
        return 110 + this.board.filter(y => madolche(y) && face(y) && pointed(x.sequence, y.sequence)).length * 16;
      if (x.location === MZ && x.sequence >= 5 && ((PRINTED[source]?.[0] ?? 0) & LINK)) return 103;
      if (x.location === SZ && x.sequence === 5 && (source === C.chateau || source === C.metaverse)) return 115;
      const sistart = this.board.find(c => c.code === C.sistart && c.sequence >= 5 && !disabled(c));
      const guards = x.location === MZ && !!sistart && pointed(sistart.sequence, x.sequence) &&
        !this.board.some(y => madolche(y) && face(y) && pointed(sistart.sequence, y.sequence));
      const oppositeSet = x.location === SZ && this.enemyField.some(c => c.location === SZ &&
        c.sequence === 4 - x.sequence && !face(c));
      return 25 - Math.abs(x.sequence - 2) + Number(guards) * 32 - Number(oppositeSet) * 15 -
        Number(this.blockedBackrow(x)) * 100;
    }).slice(0, count);
    return this.emit({ indices: scores.map(x => x.index) }, `Choose native zone ${scores.map(x => slot(x.item)).join(', ')}`, source);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.detail(this.p.card) : this.board.find(x => x.code === code) ?? candidate(code, MZ);
    if (!code || this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const canFight = this.ownTurn && this.state.phase === MP1 && this.state.turn > 1 && this.safeAttack(c);
    const defending = code === C.bagooska || !canFight && (c.defense ?? 0) > atk(c);
    const preference = defending ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2];
    const value = preference.find(x => this.choices.some(o => o.value === x));
    if (value === undefined) this.fail('no legal native position');
    return this.emit({ value }, `Position ${value} for ${name(code)}`, code);
  }

  private sum() {
    const { p } = this;
    const { target, min = 0, max = 0, mode = 0 } = p;
    const mandatory = (p.mandatory ?? []).map(x => this.detail(x));
    if (!int(target, 1) || !int(min, 0, 63) || !int(max, 0, 63) || (max && max < min) || !int(mode, 0, 1) || !p.cards)
      this.fail('malformed native material sum');
    const source = this.source().code;
    type Group = { indices: number[]; score: number; total: number; minimum: number; least: number };
    let groups = new Map<string, Group>([['0', { indices: [], total: 0, minimum: 0, least: Infinity, score: 0 }]]);
    for (const [i, card] of [...mandatory, ...p.cards.map(x => this.detail(x))].entries()) {
      if (!int(card.parameter)) this.fail('missing native material sum parameter');
      const fixed = i < mandatory.length;
      const low = card.parameter & 0x80000000 ? card.parameter & 0x7fffffff : card.parameter & 0xffff;
      const high = card.parameter & 0x80000000 ? low : (card.parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const group of groups.values()) {
        if (!fixed && group.indices.length >= Math.min(63 - mandatory.length, mode ? 63 : max || p.cards.length)) continue;
        for (const sum of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = group.total + sum, minimum = group.minimum + Math.min(low, high);
          const least = Math.min(group.least, low, high);
          if (mode === 0 ? total > target : minimum - least >= target) continue;
          const indices = fixed ? group.indices : [...group.indices, i - mandatory.length];
          const score = group.score + (fixed ? 0 : this.materialScore(card, source));
          const key = mode ? `${indices.length}:${total}:${minimum}:${least}` : `${indices.length}:${total}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score, total, minimum, least });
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

  private counters() {
    const { p } = this;
    if (this.source().code !== C.selene) return this.emit(allocateCounters(p), 'Pay the offered counter cost');
    if (!p.cards || !int(p.count, 1, 65535) ||
        p.cards.some(c => !int(c.available, 0, 65535))) this.fail('invalid counter allocation for Selene');
    const ordered = rank(p.cards, c => (c.available ?? 0) + Number(c.controller === 1) * 65536);
    const counts = p.cards.map(() => 0);
    let remaining = p.count;
    for (const { item, index } of ordered) {
      counts[index] = Math.min(remaining, item.available!);
      remaining -= counts[index];
    }
    if (remaining) this.fail('insufficient counters for Selene');
    return this.emit({ counts }, 'Allocate spell counters for Selene', C.selene);
  }

  private declare() {
    if (this.source().code !== C.crossout) this.fail('unsupported native card declaration');
    const target = this.memory.declared ?? this.activeChains.findLast(e => e.owner === 1 && !e.disabled)?.card;
    const filters = this.physical.filters ?? [];
    const prints = [...(this.physical.announceCards ?? []).filter(x => artworkCode(x.code) === target).map(x => x.code),
      ...this.original.main.filter(code => artworkCode(code) === target)];
    if (!target || !this.has(this.library, target) || !Array.isArray(filters) || filters.some(x => !int(x)))
      this.fail('no valid opposing Main Deck name to declare for Crossout');
    // Crossout's native script advertises remaining passcodes as a postfix OR of ISCODE predicates.
    const legal = (code: number) => {
      if (!filters.length) return true;
      const stack: number[] = [];
      for (const op of filters) {
        if (op === 0x40000100) {
          if (!stack.length) this.fail('malformed Crossout declaration filter');
          stack.push(Number(stack.pop() === code));
        } else if (op === 0x40000005) {
          if (stack.length < 2) this.fail('malformed Crossout declaration filter');
          const right = stack.pop()!, left = stack.pop()!;
          stack.push(Number(!!left || !!right));
        } else {
          if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported Crossout declaration operator ${op}`);
          stack.push(op);
        }
      }
      if (stack.length !== 1) this.fail('malformed Crossout declaration filter');
      return !!stack[0];
    };
    const physical = prints.find(legal);
    if (physical === undefined) this.fail('Crossout target absent from native announcement filter');
    this.memory.declared = target;
    return this.emit({ value: physical }, `Declare ${name(target)} for Crossout`, target);
  }

  private number() {
    if (this.source().code !== C.zolga || !this.choices.length || this.choices.some(x => !int(Number(x.label), 1, 5)))
      this.fail('unsupported native number declaration');
    const best = rank(this.choices, x => Number(x.label))[0].item;
    return this.emit({ value: best.value }, `Confirm ${best.label} deck cards for Zolga`, C.zolga);
  }
  

  private requireChoice(value: number) {
    if (!this.choices.some(c => c.value === value)) this.fail(`missing native choice ${value}`);
  }
  private fail(reason: string): never { throw new Error(`MadolchePilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`); }
  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }

  answer() {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([p.cards, p.selected, p.mandatory, this.physical.announceCards].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || p.card && !validCard(p.card) ||
      p.code !== undefined && !int(p.code, 0, 0x7fffffff)) this.fail('malformed native card candidates');
    if (!Array.isArray(this.choices) || this.choices.some(o => !o || !int(o.value, -0x80000000) ||
      typeof o.label !== 'string' || !!o.card && !validCard(o.card)) ||
      new Set(this.choices.map(o => o.value)).size !== this.choices.length) this.fail('malformed native choices');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.select();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25:
        if (!p.cards?.length) this.fail('empty native sort prompt');
        return this.emit({ indices: rank(p.cards, x => x.controller === 0 ? this.retain(this.detail(x)) :
          this.removal(this.detail(x), 'send')).map(x => x.index) }, 'Order every native candidate');
      case 22: return this.counters();
      case 23: return this.sum();
      case 132:
        this.requireChoice(2);
        return this.emit({ value: 2 }, 'Opening rock-paper-scissors · scissors');
      case 142: return this.declare();
      case 143: return this.number();
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class MadolchePilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly physical: MadolcheDeck;
  private readonly deck: MadolcheDeck;
  private readonly memory = new Observation();
  private readonly trace: (Omit<Decision, 'answer'> & { turn: number; opcode: number })[] = [];
  private decisions = 0;
  private failed = false;

  constructor(deck: MadolcheDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => int(id, 1, 0x7fffffff))))
      throw new Error('MadolchePilot: expected physical Main, Extra and optional Side Deck passcodes');
    this.physical = { main: [...deck.main], extra: [...deck.extra], side: deck.side && [...deck.side] };
    this.deck = { ...artworkDeck(this.physical), side: this.physical.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (this.failed) throw new Error('MadolchePilot: create a new pilot after a native protocol failure');
    try {
      if (!state || !Array.isArray(history) || !int(state.turn) || !int(state.phase, 0, END) || !int(state.turnPlayer, 0, 1) ||
          !Array.isArray(state.cards) || !state.cards.every(validCard) || !Array.isArray(state.lp) || state.lp.length !== 2 ||
          !state.lp.every(x => int(x, -0x80000000))) throw new Error('MadolchePilot: invalid visible native state');
      const raw = state.prompt;
      const view = artworkView({ ...state, prompt: raw ? { ...raw, announceCards: undefined, filters: undefined } : raw });
      this.memory.observe(view, history);
      if (!raw || !view.prompt) return null;
      const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt, this.memory, this.deck, raw, this.physical).answer();
      this.decisions++;
      this.trace.push({ turn: view.turn, opcode: view.prompt.opcode, code: decision.code, reason: decision.reason });
      if (this.trace.length > 32) this.trace.shift();
      return decision;
    } catch (error) {
      this.failed = true;
      throw error;
    }
  }

  status() {
    const m = this.memory;
    return { program: 'madolche' as const, turn: m.turn, decisions: this.decisions,
      locks: { earthOnly: m.earthOnly, madolcheSummons: m.madolcheSummons, madolcheEffects: m.madolcheEffects,
        noSummons: m.noSummons, purge: m.purgeLock },
      terminals: { first: [C.teacher, C.sistart, C.tiarafraise, C.meowcaroons, C.promenade, C.salon, C.chateau]
        .filter(code => this.deck.main.includes(code) || this.deck.extra.includes(code)),
      second: [C.tiramisu, C.chocolat, C.zeus, C.typhon, C.bagooska].filter(code => this.deck.extra.includes(code)) },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
