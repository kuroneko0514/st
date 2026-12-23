import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC as LOC, SHARED_POS as POS,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode, shouldStopPairedUnselect,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage, type ParsedNativeEvent,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRemovalWindowValue, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue, sharedCounterRegistry,
  type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import { DRAW_HAND_TRAPS, HAND_TRAPS, isDrawTax } from './SharedUtilityPolicy.ts';

export const UTOPIA_CARDS = {
  emerald: 581014, // 大薰风骑士 翠玉
  masquerade: 2061963, // No.104 假面魔蹈士 闪光
  ascended: 4647954, // 异热同心从者-升华贤者
  rafflesia: 6511113, // 芙莉西亚之虫惑魔
  pairing: 6595475, // 拟声连携
  cross: 6798031, // 雷火沸动交界机
  tornado: 6983839, // 龙卷龙
  seventh: 7477101, // 时空之七皇
  duo: 7511613, // 雷火沸动油电双动机
  photonLord: 8165596, // No.90 银河眼光子卿
  utopicOnomat: 8512558, // 希望皇 拟声乌托邦
  ice: 8633261, // 内燃雷火沸动机
  goGoGoKnight: 9491461, // 我我我加把劲骑士
  aggregator: 9940036, // 分体论聚合员
  imperm: 10045474, // 无限泡影
  tactics: 11705261, // 超量变身战术
  gagagaMagic: 12908094, // 我我我魔术师-我我我魔导
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  coat: 23720856, // 刷拉拉番长-我我我外套
  called: 24224830, // 墓穴的指名者
  talents: 25311006, // 三战之才
  dracoFuture: 26973555, // 未来No.0 未来龙皇 霍普
  nibiru: 27204311, // 原始生命态 尼比鲁
  sage: 31123642, // 异热同心从者-希望贤者
  gravedigger: 31548215, // 墓穴洞
  pegasus: 32164201, // 异热同心武器-天马双翼剑
  granite: 32530043, // 御影志士
  rota: 32807846, // 增援
  ext: 34022970, // 外燃雷火沸动机
  detonator: 34909328, // 雷火沸动死旋爆震机
  sword: 35844557, // 剑式阴极雷火沸动机
  goblindbergh: 35886170, // 隆隆隆哥布林德伯格
  judgment: 41420027, // 神之宣告
  utopicZexal: 41522092, // 未来No.0 未来皇 霍普·异热同心
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  twins: 45852939, // 蚀之双子
  exciton: 46772449, // 励辉士 入魔蝇王
  lizard: 55088578, // 拟声蜥蜴
  lightning: 56832966, // 闪光No.39 希望皇 霍普·电光皇
  ogre: 59438930, // 幽鬼兔
  dwarf: 59724555, // 怒怒怒矮人-隆隆隆手套
  zubabaKnight: 62006866, // 刷拉拉拉骑士
  double: 62517849, // No.39 希望皇 霍普·翻倍
  dododoWarrior: 62880279, // 怒怒怒怒战士
  giantHand: 63746411, // No.106 巨岩掌 巨手
  hopeHarbinger: 63767246, // No.38 希望魁龙 银河巨神
  utopicFuture: 65305468, // 未来No.0 未来皇 霍普
  crossout: 65681983, // 抹杀之指名者
  dugares: 66011101, // No.60 刻不知之杜加雷斯
  rankUp: 67517351, // 超升阶魔法-乌托邦之力
  skullMeister: 67750322, // 骷髅大王
  protection: 68630939, // 编号系防护
  astralHope: 69852487, // 希望皇 星光霍普
  node: 72238166, // 节式阳极雷火沸动机
  lightbringer: 76504386, // No.39 光之使者 希望皇 霍普
  castel: 82633039, // 鸟铳士 卡斯泰尔
  utopia: 84013237, // No.39 希望皇 霍普
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  star: 84433129, // 星式热气雷火沸动机
  bonfire: 85106525, // 篝火
  pickup: 85119159, // 拟声选择
  alembert: 85692042, // 块斩机 算子达朗贝尔
  gagagagaMagician: 86331741, // 我我我我魔术师
  utopiaPrime: 86532744, // 闪光No.39 希望皇 霍普一
  gagagagaGirl: 88917691, // 我我我我少女
  zeus: 90448279, // 天霆号 阿宙斯
  rising: 93777634, // No.39 希望皇 霍普·升腾
  droll: 94145021, // 小丑与锁鸟
  doubleChance: 94770493, // 翻倍机会
  dragonar: 95134948, // No.99 希望皇 霍普德拉戈纳
  barrier: 96004535, // 超量不破罩壁
  veiler: 97268402, // 效果遮蒙者
} as const;

const C = UTOPIA_CARDS;
// Native offers omit printed data. Live field stats always take precedence.
const PRINTED: Readonly<Record<number, readonly [type: number, levelOrRank: number, attack: number, defense: number, race: number, attribute: number]>> = {
  [C.emerald]: [0x800021, 4, 1800, 800, 0x100, 0x8],
  [C.masquerade]: [0x800021, 4, 2700, 1200, 0x2, 0x10],
  [C.ascended]: [0x21, 4, 900, 300, 0x1, 0x10],
  [C.rafflesia]: [0x800021, 4, 300, 2500, 0x400, 0x1],
  [C.pairing]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.cross]: [0x80002, 0, 0, 0, 0x0, 0x0],
  [C.tornado]: [0x800021, 4, 2100, 2000, 0x800000, 0x8],
  [C.seventh]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.duo]: [0x800021, 4, 2500, 2000, 0x1000, 0x4],
  [C.photonLord]: [0x800021, 8, 2500, 3000, 0x1, 0x10],
  [C.utopicOnomat]: [0x21, 4, 1500, 1500, 0x1, 0x10],
  [C.ice]: [0x21, 4, 1700, 1000, 0x80, 0x10],
  [C.goGoGoKnight]: [0x21, 4, 0, 1800, 0x1, 0x10],
  [C.aggregator]: [0x800021, 9, 2600, 3000, 0x1000000, 0x20],
  [C.imperm]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.tactics]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.gagagaMagic]: [0x21, 4, 1500, 1000, 0x2, 0x20],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4],
  [C.coat]: [0x21, 4, 1800, 100, 0x1, 0x1],
  [C.called]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.talents]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.dracoFuture]: [0x800021, 1, 3000, 2000, 0x1, 0x10],
  [C.nibiru]: [0x21, 11, 3000, 600, 0x100, 0x10],
  [C.sage]: [0x800021, 4, 2000, 2500, 0x1, 0x10],
  [C.gravedigger]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.pegasus]: [0x21, 5, 1000, 2100, 0x4000, 0x10],
  [C.granite]: [0x800021, 4, 2300, 1800, 0x100, 0x1],
  [C.rota]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.ext]: [0x21, 4, 500, 2000, 0x80, 0x10],
  [C.detonator]: [0x800021, 4, 3000, 2500, 0x80, 0x10],
  [C.sword]: [0x21, 4, 1500, 200, 0x1000, 0x4],
  [C.goblindbergh]: [0x21, 4, 1400, 0, 0x1, 0x1],
  [C.judgment]: [0x100004, 0, 0, 0, 0x0, 0x0],
  [C.utopicZexal]: [0x800021, 1, 0, 0, 0x1, 0x10],
  [C.fuwalos]: [0x21, 4, 100, 600, 0x200, 0x8],
  [C.twins]: [0x800021, 4, 2500, 1200, 0x1, 0x10],
  [C.exciton]: [0x800021, 4, 1900, 0, 0x8, 0x10],
  [C.lizard]: [0x21, 4, 1100, 1500, 0x80000, 0x20],
  [C.lightning]: [0x800021, 5, 2500, 2000, 0x1, 0x10],
  [C.ogre]: [0x1021, 3, 0, 1800, 0x100000, 0x10],
  [C.dwarf]: [0x21, 4, 0, 1800, 0x100, 0x1],
  [C.zubabaKnight]: [0x21, 3, 1600, 900, 0x1, 0x1],
  [C.double]: [0x800021, 4, 0, 2500, 0x1, 0x10],
  [C.dododoWarrior]: [0x21, 6, 2300, 900, 0x1, 0x1],
  [C.giantHand]: [0x800021, 4, 2000, 2000, 0x100, 0x1],
  [C.hopeHarbinger]: [0x800021, 8, 3000, 2500, 0x2000, 0x10],
  [C.utopicFuture]: [0x800021, 1, 0, 0, 0x1, 0x10],
  [C.crossout]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.dugares]: [0x800021, 4, 1200, 1200, 0x8, 0x4],
  [C.rankUp]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.skullMeister]: [0x21, 4, 1700, 400, 0x8, 0x20],
  [C.protection]: [0x100004, 0, 0, 0, 0x0, 0x0],
  [C.astralHope]: [0x21, 4, 0, 0, 0x1, 0x10],
  [C.node]: [0x21, 4, 1400, 1600, 0x1000, 0x4],
  [C.lightbringer]: [0x800021, 4, 2500, 2000, 0x1, 0x10],
  [C.castel]: [0x800021, 4, 2000, 1500, 0x200, 0x8],
  [C.utopia]: [0x800021, 4, 2500, 2000, 0x1, 0x10],
  [C.purulia]: [0x21, 4, 100, 600, 0x40, 0x2],
  [C.star]: [0x21, 4, 1800, 0, 0x80, 0x10],
  [C.bonfire]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.pickup]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.alembert]: [0x800021, 4, 2000, 0, 0x1000000, 0x1],
  [C.gagagagaMagician]: [0x800021, 4, 2000, 2000, 0x2, 0x20],
  [C.utopiaPrime]: [0x800021, 4, 2510, 2000, 0x1, 0x10],
  [C.gagagagaGirl]: [0x800021, 4, 1500, 1800, 0x2, 0x20],
  [C.zeus]: [0x800021, 12, 3000, 3000, 0x20, 0x10],
  [C.rising]: [0x800021, 4, 0, 2000, 0x1, 0x10],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8],
  [C.doubleChance]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.dragonar]: [0x800021, 12, 3000, 3000, 0x1, 0x10],
  [C.barrier]: [0x100004, 0, 0, 0, 0x0, 0x0],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10],
};

export interface UtopiaDeck {
  main: number[];
  extra: number[];
  side?: number[];
}

interface Place { controller: number; location: number; sequence: number }
interface Card extends GuardrailCard {
  race?: number;
  attribute?: number;
  status?: number;
  overlays?: number[];
  direct?: boolean;
  forced?: boolean;
  description?: number;
  parameter?: number;
  tribute?: number;
  available?: number;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  announceCards?: Card[];
  filters?: number[];
  hint?: string | number;
  count?: number;
  mode?: number;
  target?: number;
  forced?: boolean;
  toM2?: boolean;
  toEp?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: Card[];
  counts?: ReadonlyArray<Record<string, number>>;
  prompt?: Prompt | null;
}
interface Decision {
  answer: { value?: number; indices?: number[]; counts?: number[]; cancel?: true };
  code?: number;
  reason: string;
}

const MAIN1 = 4, MAIN2 = 256, END = 512, BATTLE = 0xf8;
const XYZ = 0x800000, EXTRA_MONSTER = 0x4802040, EQUIP = 0x40000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, hand: 506, deck: 507, summon: 509,
  set: 510, material: 513, faceUp: 514, equip: 518, detach: 519, control: 520, confirm: 526,
  position: 528, detachFrom: 532, attack: 549, target: 551, negate: 573, operate: 574,
};
const UTOPIA = new Set<number>([C.utopia, C.double, C.rising, C.lightbringer, C.utopiaPrime, C.lightning, C.dragonar]);
const FUTURE = new Set<number>([C.utopicFuture, C.dracoFuture, C.utopicZexal]);
const NUMBERS = new Set<number>([...UTOPIA, ...FUTURE, C.photonLord, C.hopeHarbinger, C.giantHand, C.dugares, C.masquerade]);
const DRAGONAR_TARGETS = new Set<number>([...UTOPIA, C.photonLord, C.hopeHarbinger, C.giantHand, C.dugares]);
const EFFECT_SOURCES = new Set<number>(Object.values(C));
const RYZEAL = new Set<number>([C.ext, C.sword, C.ice, C.node, C.star]);
const RYZEAL_XYZ = new Set<number>([C.duo, C.detonator]);
const TERMINALS = new Set<number>([C.dragonar, C.dracoFuture, C.utopicZexal, C.photonLord, C.hopeHarbinger,
  C.zeus, C.detonator, C.rafflesia, C.giantHand, C.tornado]);
const SETTABLE = new Set<number>([C.barrier, C.protection, C.judgment, C.imperm, C.called, C.crossout, C.gravedigger]);
const CREATURE_SWAP = 31036355;
const LOVELY_LABRYNTH = 2347656;
const BRANDED_FUSION = 44362883;
const BRANDED_LOST = 18973184;
const MIRRORJADE = 44146295;
const LABRYNTH_LABYRINTH = 33407125;
const WELCOME_TRAPS = new Set([5380979, 92714517]);
const EXCITON_PROTECTED = new Set<number>([
  ...UTOPIA, ...FUTURE, C.photonLord, C.hopeHarbinger, C.detonator, C.rafflesia, C.zeus, C.giantHand,
]);
const OPCODE_ISCODE = 0x40000100;

// The four low bits represent Zubaba, Gagaga, Gogogo, Dododo. A dual-name
// monster occupies one group at resolution; no group or physical card repeats.
const FAMILIES: Readonly<Record<number, number>> = {
  [C.zubabaKnight]: 1, [C.gagagaMagic]: 2, [C.goblindbergh]: 4, [C.dododoWarrior]: 8,
  [C.coat]: 3, [C.dwarf]: 12, [C.goGoGoKnight]: 2, [C.utopicOnomat]: 15, [C.lizard]: 15,
  [C.gagagagaGirl]: 2, [C.gagagagaMagician]: 2,
};
const family = (c: Card) => FAMILIES[c.code] ?? 0;
const xyz = (c: Card) => !!((c.type ?? 0) & XYZ);
const face = (c: Card) => !!((c.position ?? POS.FACE_UP) & POS.FACE_UP);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const materialCount = (c: Card) => c.overlays?.length ?? 0;
const boss = (c: GuardrailCard) => TERMINALS.has(c.code);
const sameSlot = (a: Place, b: Place) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const id = (code: number, index: number) => code * 16 + index;
const indexOf = (code: number, desc: number) => code && Math.floor(desc / 16) === code ? desc % 16 : -1;
const publicIndex = (code: number, desc: number) => desc === 0 ? 0 : indexOf(code, desc);
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? 0;
const integer = (x: unknown, min = 0, max = 0xffffffff): x is number =>
  typeof x === 'number' && Number.isSafeInteger(x) && x >= min && x <= max;
const known = (code: number) => Object.hasOwn(PRINTED, code) || code === C.ashAlt;
const nativeByte = (raw: string, offset: number) => Number.parseInt(raw.slice(offset * 2, offset * 2 + 2), 16);
const nativeWord = (raw: string, offset: number) =>
  (nativeByte(raw, offset) | nativeByte(raw, offset + 1) << 8 |
    nativeByte(raw, offset + 2) << 16 | nativeByte(raw, offset + 3) << 24) >>> 0;
const sorted = <T>(cards: readonly T[], score: (c: T) => number) =>
  cards.map((card, index) => ({ card, index, score: score(card) })).sort((a, b) => b.score - a.score || a.index - b.index);

function facts(c: Card): Card {
  const card = PRINTED[c.code];
  if (!card) return c;
  const [type, level, attack, defense, race, attribute] = card;
  return { type, attack, defense, race, attribute, ...(type & XYZ ? { rank: level } : { level }), ...c };
}

function groupFits(cards: readonly Card[], used = 0): boolean {
  if (!cards.length) return true;
  const fields = family(cards[0]) & ~used;
  return [1, 2, 4, 8].some(bit => !!(fields & bit) && groupFits(cards.slice(1), used | bit));
}

type Action = 'normal' | 'special' | 'flip' | 'position' | 'setMonster' | 'setSpell' | 'activate' |
  'attack' | 'battle' | 'main2' | 'end' | 'pass' | 'shuffle';
function action(c: Choice, op: number): Action | undefined {
  if (op === 16 || op === 13) return c.value === -1 || op === 13 && !c.card ? 'pass' : 'activate';
  if (op === 11 && c.card && c.label === '反转召唤') return 'flip';
  const actions: Action[] = op === 11 ?
    ['normal', 'special', 'position', 'setMonster', 'setSpell', 'activate', 'battle', 'end', 'shuffle'] :
    ['activate', 'attack', 'main2', 'end'];
  return actions[c.value & 0xffff];
}

type Link = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  impermColumn?: number;
  negated?: boolean;
  resolved?: boolean;
  targets?: PublicTarget[];
};
interface Intent { action: Action; card: Card; desc: number }
interface Attack { attacker: Place; target?: Place }
const XY_LOCKS: Readonly<Record<number, number>> = {
  [C.dododoWarrior]: 0, [C.goblindbergh]: 0, [C.coat]: 1, [C.utopicOnomat]: 0,
  [C.sage]: 0,
};

class Observation {
  private cursor = 0;
  impermColumns = new Set<number>();
  private setBackrow = new Set<string>();
  private activatingSetImperm?: number;
  turn = -1;
  chain: Link[] = [];
  solving?: Link;
  intent?: Intent;
  attack?: Attack;
  attackRequired = false;
  deniedAttacks = new Set<number>();
  hint = 0;
  hintCard = 0;
  hintEffect = 0;
  normalUsed = false;
  opponentSummon?: Card;
  opponentSummons = 0;
  ownSummons = 0;
  xyzOnly = false;
  private resolvedXyzLock = false;
  rankFourOnly = false;
  numberAttacksOnly = false;
  dragonarDirect?: number;
  drawLocked = false;
  damageLocked = false;
  directAttackLocked = false;
  attackNegated = false;
  doubleRetry = false;
  crossSpent = false;
  namedNegation = new Map<number, number>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  drawTaxes = new Map<number, number>();
  taxDraws = 0;
  private summonOrigins = new Map<number, number>();
  private pendingSpecialOrigins: number[] = [];
  private pendingNormal = false;
  doubled = new Map<number, number>();
  summoned = new Map<number, { code: number; special: boolean }>();
  properXyz = new Set<number>();
  unsummonedXyz = new Set<number>();
  talentsHand = new Map<number, number>();

  private resetTurn() {
    this.chain = [];
    this.solving = this.intent = this.attack = this.opponentSummon = undefined;
    this.hint = this.hintCard = this.hintEffect = this.ownSummons = this.opponentSummons = 0;
    this.normalUsed = this.xyzOnly = this.resolvedXyzLock = this.rankFourOnly = this.numberAttacksOnly = false;
    this.drawLocked = this.damageLocked = this.directAttackLocked = this.attackNegated = this.doubleRetry = this.crossSpent = false;
    this.dragonarDirect = undefined;
    this.attackRequired = false;
    this.deniedAttacks.clear();
    this.used.clear();
    this.enemyUsed.clear();
    this.drawTaxes.clear();
    this.taxDraws = 0;
    this.summonOrigins.clear();
    this.pendingSpecialOrigins = [];
    this.pendingNormal = false;
    this.impermColumns.clear();
    this.activatingSetImperm = undefined;
    this.talentsHand.clear();
  }

  observe(state: State, history?: readonly NativeMessage[]) {
    if (state.turn < this.turn || history && history.length < this.cursor)
      throw new Error('UtopiaPilot: native turn or cumulative history regressed');
    const batch = artworkMessages(history?.slice(this.cursor) ?? []);
    // Some transports attach the previous turn's tail to the first prompt of
    // the new turn. Replay that tail before the explicit MSG_NEW_TURN.
    if (this.turn !== state.turn && !batch.some(m => m.opcode === 40)) {
      this.turn = state.turn;
      this.resetTurn();
    }
    for (const { opcode, raw } of batch) {
      if (!integer(opcode, 1, 255) || !/^(?:[0-9a-f]{2})+$/i.test(raw) || nativeByte(raw, 0) !== opcode)
        throw new Error('UtopiaPilot: malformed native observation');
      if (opcode === 2 && raw.length === 14 && nativeByte(raw, 2) === 0) {
        const kind = nativeByte(raw, 1), value = nativeWord(raw, 3);
        if (kind === 3) this.hint = value;
        if (kind === 2) this.hintEffect = value;
        if (kind === 10) this.hintCard = value;
      }
      if ([60, 62, 64].includes(opcode) && raw.length >= 18) {
        const code = artworkCode(nativeWord(raw, 1) & 0x7fffffff);
        const controller = nativeByte(raw, 5), sequence = nativeByte(raw, 7);
        if (opcode === 60) this.pendingNormal = controller === 0;
        if (controller === 1) {
          this.opponentSummon = facts({ code, controller, sequence, location: LOC.MZ, position: nativeByte(raw, 8) });
          this.opponentSummons += Number(opcode !== 64);
          this.summoned.set(sequence, { code, special: opcode === 62 });
        } else {
          if (opcode === 60) this.normalUsed = true;
          if (opcode === 62) {
            const origin = this.summonOrigins.get(sequence) ?? (this.intent?.card.code === code ? this.intent.card.location : 0);
            this.pendingSpecialOrigins.push(origin);
            this.summonOrigins.delete(sequence);
          }
          this.ownSummons += Number(opcode !== 64);
          if (opcode === 62 && this.intent?.card.code === code && this.intent.action === 'special') {
            if (RYZEAL.has(code) && this.intent.card.location === LOC.HAND) this.rankFourOnly = true;
            if (xyz(this.intent.card)) {
              this.properXyz.add(code);
              this.unsummonedXyz.delete(code);
            }
          }
        }
      }
      if (opcode === 61 || opcode === 65) {
        if (opcode === 61 && this.pendingNormal) this.taxDraws += this.drawCost([LOC.HAND], true);
        this.pendingNormal = false;
      }
      if (opcode === 63) {
        this.taxDraws += this.drawCost(this.pendingSpecialOrigins);
        this.pendingSpecialOrigins = [];
      }
      if ([61, 63, 65].includes(opcode)) this.opponentSummon = undefined;
      if (opcode === 110 && raw.length >= 18) {
        const place = (offset: number): Place => ({
          controller: nativeByte(raw, offset), location: nativeByte(raw, offset + 1), sequence: nativeByte(raw, offset + 2),
        });
        this.attack = { attacker: place(1), target: nativeByte(raw, 6) ? place(5) : undefined };
        this.attackNegated = false;
      }
      if (opcode === 112) this.attackNegated = true;
      if (opcode === 114) this.doubleRetry = this.attackNegated = false;
      if (opcode === 83 && raw.length >= 4) {
        const targets: PublicTarget[] = [];
        for (let offset = 2; offset * 2 + 7 < raw.length; offset += 4) {
          targets.push({ controller: nativeByte(raw, offset), location: nativeByte(raw, offset + 1),
            sequence: nativeByte(raw, offset + 2) });
        }
        const top = this.solving ?? this.chain.at(-1);
        if (top) top.targets = targets;
      }
      if (opcode === 160 && raw.length >= 20 && nativeByte(raw, 1) === 0 &&
          nativeWord(raw, 6) === id(C.cross, 4)) this.crossSpent = true;
      if (opcode === 31 && raw.length >= 8 && nativeByte(raw, 1) === 0 && this.solving?.code === C.talents) {
        for (let offset = 4; offset * 2 + 13 < raw.length; offset += 7) {
          if (nativeByte(raw, offset + 4) === 1 && nativeByte(raw, offset + 5) === LOC.HAND)
            this.talentsHand.set(nativeByte(raw, offset + 6), artworkCode(nativeWord(raw, offset) & 0x7fffffff));
        }
      }
      if (opcode === 50 && raw.length >= 34) {
        const code = artworkCode(nativeWord(raw, 1) & 0x7fffffff);
        const from = nativeByte(raw, 6), to = nativeByte(raw, 10);
        if (nativeByte(raw, 9) === 0 && to === LOC.MZ && from !== LOC.MZ)
          this.summonOrigins.set(nativeByte(raw, 11), from);
        if (nativeByte(raw, 5) === 0 && from === LOC.MZ) this.doubled.delete(nativeByte(raw, 7));
        if (nativeByte(raw, 5) === 1 && from === LOC.MZ) this.summoned.delete(nativeByte(raw, 7));
        if (nativeByte(raw, 9) === 0 && from === LOC.EXTRA && (PRINTED[code]?.[0] & XYZ)) {
          if (to === LOC.MZ) {
            this.properXyz.add(code);
            this.unsummonedXyz.delete(code);
            if (this.solving?.code === C.double) this.doubled.set(nativeByte(raw, 11), code);
          } else if (to === LOC.GY) {
            this.properXyz.delete(code);
            this.unsummonedXyz.add(code);
          }
        }
        if (nativeByte(raw, 9) === 0 && from === LOC.HAND && to === LOC.MZ && RYZEAL.has(code) &&
            (nativeWord(raw, 13) & 0x800) && !(nativeWord(raw, 13) & 0x40) && !this.solving)
          this.rankFourOnly = true;
        if (to === LOC.BANISHED && this.solving?.code === C.called && from === LOC.GY)
          this.namedNegation.set(code, state.turn + 1);
        if (to === LOC.BANISHED && this.solving?.code === C.crossout && from === LOC.DECK)
          this.namedNegation.set(code, state.turn);
      }
      if (opcode === 50 && raw.length >= 34) {
        const from = nativeByte(raw, 6), to = nativeByte(raw, 10);
        if (from === LOC.SZ) this.setBackrow.delete(`${nativeByte(raw, 5)}:${nativeByte(raw, 7)}`);
        if (to === LOC.SZ) {
          const key = `${nativeByte(raw, 9)}:${nativeByte(raw, 11)}`;
          if (nativeByte(raw, 12) & 10) this.setBackrow.add(key);
          else this.setBackrow.delete(key);
        }
      }
      if (opcode === 54 && raw.length >= 18 && nativeByte(raw, 6) === LOC.SZ)
        this.setBackrow.add(`${nativeByte(raw, 5)}:${nativeByte(raw, 7)}`);
      if (opcode === 53 && raw.length >= 20 && nativeByte(raw, 6) === LOC.SZ &&
          nativeByte(raw, 8) & 10 && nativeByte(raw, 9) & 5 &&
          artworkCode(nativeWord(raw, 1) & 0x7fffffff) === C.imperm)
        this.activatingSetImperm = nativeByte(raw, 7);
      if (opcode === 2 && raw.length === 14 && nativeByte(raw, 1) === 11 && this.solving?.code === C.imperm) {
        const mask = nativeWord(raw, 3);
        for (let col = 0; col < 5; col++) {
          if (mask === 1 << (8 + col)) this.solving.impermColumn = this.solving.controller === 0 ? col : 4 - col;
        }
      }
      for (const event of parseNativeMessages([{ opcode, raw }])) this.apply(event, state.turn, opcode);
    }
    this.setBackrow = new Set(state.cards.filter(c => c.location === LOC.SZ && ((c.position ?? 0) & 10))
      .map(c => `${c.controller}:${c.sequence}`));
    this.turn = state.turn;
    if (history) this.cursor = history.length;
  }

  private apply(event: ParsedNativeEvent, turn: number, opcode: number) {
    switch (event.kind) {
      case 'new_turn':
        this.resetTurn();
        break;
      case 'chaining':
        const wasSet = event.location === LOC.SZ && this.setBackrow.delete(`${event.controller}:${event.sequence}`);
        if (event.code === C.imperm && event.location === LOC.SZ && event.sequence < 5 &&
            (wasSet || this.activatingSetImperm === event.sequence))
          (event as Link).impermColumn = event.controller === 0 ? event.sequence : 4 - event.sequence;
        this.activatingSetImperm = undefined;
        this.chain.push(event);
        this.hint = this.hintEffect = this.hintCard = 0;
        if (event.controller === 1) {
          this.enemyUsed.add(`${event.code}:${publicIndex(event.code, event.desc)}:${event.location}`);
        } else {
          const i = indexOf(event.code, event.desc);
          this.used.add(`${event.code}:${i}`);
          if (event.code === C.dragonar && i !== 1) {
            this.xyzOnly = true;
            this.dragonarDirect = event.sequence;
          }
        }
        break;
      case 'chain_solving':
        this.solving = this.chain.find(c => c.chainIndex === event.chainIndex);
        this.hint = this.hintEffect = 0;
        break;
      case 'chain_negated': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (link) {
          link.negated = true;
          if (link.controller === 0 && link.code === C.dragonar && opcode === 75 && indexOf(link.code, link.desc) !== 1) {
            this.xyzOnly = this.resolvedXyzLock;
            this.dragonarDirect = undefined;
          }
        }
        break;
      }
      case 'chain_solved': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (!link || link.resolved) break;
        link.resolved = true;
        if (!link.negated) {
            if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
          if (link.code === C.droll && (this.namedNegation.get(link.code) ?? -1) < turn) this.drawLocked = true;
          if (link.controller === 1 && isDrawTax(link.code))
            this.drawTaxes.set(link.code, (this.drawTaxes.get(link.code) ?? 0) + 1);
          if (link.controller === 0) {
            const index = indexOf(link.code, link.desc);
            if (link.code === C.seventh || XY_LOCKS[link.code] === index) this.xyzOnly = this.resolvedXyzLock = true;
            if (link.code === C.sage && index === 0) this.numberAttacksOnly = true;
            if (link.code === C.exciton) this.damageLocked = true;
            if (link.code === 29301450 && (index === 0 || link.desc === 0)) this.directAttackLocked = true;
            if (link.code === C.doubleChance) this.doubleRetry = true;
          }
        }
        this.solving = undefined;
        this.hint = this.hintEffect = 0;
        break;
      }
      case 'chain_end':
        this.chain = [];
        this.pendingSpecialOrigins = [];
        this.solving = this.intent = undefined;
        this.hint = this.hintCard = this.hintEffect = 0;
        this.talentsHand.clear();
        break;
      case 'move':
      case 'sp_summoning':
        // Slot-level move and Percy summon layouts are read above.
        break;
    }
  }

  drawCost(origins: readonly number[], normal = false) {
    if (!origins.length || this.drawLocked) return 0;
    const copies = (code: number) => this.drawTaxes.get(code) ?? 0;
    return (origins.includes(LOC.HAND) ? copies(C.purulia) : 0) + (normal ? 0 : copies(HAND_TRAPS.maxx) +
      (origins.some(x => x === LOC.DECK || x === LOC.EXTRA) ? copies(C.fuwalos) : 0) +
      (origins.some(x => x === LOC.GY || x === LOC.BANISHED) ? copies(DRAW_HAND_TRAPS.nyalus) : 0));
  }

  usedEffect(code: number, index: number) { return this.used.has(`${code}:${index}`); }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly foes: Card[];
  private readonly foeMonsters: Card[];
  private readonly foeBackrow: Card[];
  private readonly extra: Card[];
  private readonly choices: Choice[];
  private readonly commandOpcode: number;
  private readonly ownTurn: boolean;
  private readonly main: boolean;
  private readonly battle: boolean;
  private readonly chains: PublicEffect[];

  constructor(private readonly state: State, private readonly p: Prompt,
              private readonly obs: Observation, private readonly deck: UtopiaDeck) {
    this.cards = state.cards.map(facts);
    this.hand = this.zone(0, LOC.HAND);
    this.board = this.zone(0, LOC.MZ);
    this.backrow = this.zone(0, LOC.SZ);
    this.grave = this.zone(0, LOC.GY);
    this.foeMonsters = this.zone(1, LOC.MZ);
    this.foeBackrow = this.zone(1, LOC.SZ);
    this.foes = [...this.foeMonsters, ...this.foeBackrow];
    this.extra = this.zone(0, LOC.EXTRA);
    this.choices = [...(p.choices ?? [])];
    this.ownTurn = state.turnPlayer === 0;
    this.main = state.phase === MAIN1 || state.phase === MAIN2;
    this.battle = !!(state.phase & BATTLE);
    const legacyBattle = p.opcode === 11 && (p.toM2 || this.choices.some(c =>
      c.label === '攻击' || c.label === '直接攻击' || !c.card && (c.value === 2 || c.value === 3)) ||
      this.battle && !this.choices.some(c => c.card ? (c.value & 0xffff) > 1 : [6, 7, 8].includes(c.value)));
    this.commandOpcode = legacyBattle ? 10 : p.opcode;
    if (legacyBattle) {
      if (p.toM2 && !this.choices.some(c => !c.card && c.value === 2))
        this.choices.push({ value: 2, label: '进入主要阶段 2' });
      if (p.toEp && !this.choices.some(c => !c.card && c.value === 3))
        this.choices.push({ value: 3, label: '结束回合' });
    }
    this.chains = obs.chain.filter(c => !c.resolved).map(c => ({
      card: c.code, owner: c.controller, location: c.location, sequence: c.sequence, description: c.desc,
      effect: publicIndex(c.code, c.desc), key: String(c.chainIndex), disabled: c.negated || this.nameNegated(c.code),
      targets: c.targets,
    }));
  }

  private zone(controller: number, location: number) {
    return this.cards.filter(c => c.controller === controller && c.location === location);
  }

  private detail(c: Card) {
    const live = (c.location === LOC.DECK || c.location === LOC.EXTRA) ?
      this.cards.find(x => x.controller === c.controller && x.location === c.location && x.code === c.code) :
      this.cards.find(x => sameSlot(c, x) && x.code === c.code);
    return facts({ ...live, ...c });
  }

  private has(cards: readonly Card[], code: number) { return cards.some(c => c.code === code); }

  private inDeck(code: number) {
    code = artworkCode(code);
    if (this.state.counts?.[0]?.[LOC.DECK] === 0) return false;
    const visible = this.zone(0, LOC.DECK);
    if (visible.some(c => c.code)) return this.has(visible, code);
    const seen = this.cards.filter(c => c.controller === 0 && c.location !== LOC.DECK);
    const spent = seen.filter(c => c.code === code).length +
      seen.flatMap(c => c.overlays ?? []).filter(c => c === code).length;
    return this.deck.main.filter(c => c === code).length > spent;
  }

  private hasExtra(code: number) {
    if (this.extra.length || this.state.counts?.[0]?.[LOC.EXTRA] === 0) return this.has(this.extra, code);
    const spent = this.cards.filter(c => c.controller === 0);
    return this.deck.extra.filter(c => c === code).length >
      spent.filter(c => c.code === code).length + spent.flatMap(c => c.overlays ?? []).filter(x => x === code).length;
  }

  private get context() {
    return { cards: this.cards, chains: this.chains, enemyUsed: this.obs.enemyUsed,
      turnPlayer: this.state.turnPlayer, phase: this.state.phase, lp: this.state.lp };
  }

  private nameNegated(code: number) { return (this.obs.namedNegation.get(code) ?? -1) >= this.state.turn; }

  private opponentLink() {
    const top = this.chains.at(-1);
    return top?.owner === 1 && !top.disabled &&
      !publicFieldEffectAlreadyNegated(top, this.cards) ? top : undefined;
  }

  private respondingTo(code: number) {
    const index = this.chains.findLastIndex(c => c.owner === 0 && c.card === code);
    const top = index === -1 ? this.chains.at(-1) : this.chains[index - 1];
    return top?.owner === 1 ? top : undefined;
  }

  private linkSource(link: PublicEffect | undefined) {
    return this.cards.find(c => c.code === link?.card && c.controller === link.owner &&
      c.location === link.location && c.sequence === link.sequence);
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(c, this.obs.enemyUsed, { ...this.context, mode, targeted, proactive: this.ownTurn });
  }

  private negateTarget(c: Card, link = this.opponentLink()) {
    if (!face(c) || disabled(c) || !publicMonsterTargetable(c, this.context)) return -100;
    const offered = publicNegationTargetValue(c, { ...this.context, targeted: true });
    return offered + (link && sameSlot(c, { controller: link.owner, location: link.location, sequence: link.sequence ?? -1 }) &&
      link.card === c.code ? 90 : 0);
  }

  private nearby(c: Place) {
    return this.cards.find(card => sameSlot(c, card));
  }

  private get canBattle() {
    return this.ownTurn && this.state.turn > 1 && this.state.phase !== MAIN2 && this.state.phase !== END &&
      !this.obs.damageLocked;
  }

  private reflect(c: Card) {
    if (!face(c) || disabled(c)) return false;
    if (REFLECT_DAMAGE_MONSTERS.has(c.code)) return true;
    // The snapshot does not expose equip targets. Treat a public equip as
    // possible reflection on the three effect monsters that need an equip.
    return [6327734, 18377261, 54862960].includes(c.code) &&
      this.foeBackrow.some(x => face(x) && ((x.type ?? 0) & EQUIP));
  }

  private canAttackDirect(c: Card) {
    if (this.obs.directAttackLocked) return false;
    if (this.obs.dragonarDirect !== undefined && (c.code !== C.dragonar || c.sequence !== this.obs.dragonarDirect)) return false;
    if (this.obs.doubled.get(c.sequence) === c.code) return false;
    const printedAttack = PRINTED[c.code]?.[2] ?? 0;
    return !(UTOPIA.has(c.code) && printedAttack > 0 && attack(c) >= printedAttack * 2 &&
      c.overlays?.includes(C.double));
  }

  private attackPower(c: Card) {
    if (c.code === C.lightning && materialCount(c) >= 2 && c.overlays?.some(code => UTOPIA.has(code)) && !disabled(c))
      return Math.max(5000, attack(c));
    if (this.obs.doubleRetry && this.obs.attack && sameSlot(this.obs.attack.attacker, c)) return attack(c) * 2;
    return attack(c);
  }

  private battleTarget(c: Card, target: Card, power = this.attackPower(c)) {
    if (this.reflect(target)) return -Infinity;
    if (c.code === C.utopicFuture && !disabled(c) && !((target.type ?? 0) & 0x4000))
      return 70 + this.removal(target, 'return', false) / 2;
    const fighter = { ...c, attack: power };
    const value = publicBattleAttackValue(fighter, target, this.context);
    if (value <= 0 || boss(c) && !!((target.position ?? POS.ATTACK) & POS.ATTACK) && power === attack(target)) return -Infinity;
    const damage = (target.position ?? POS.ATTACK) & POS.ATTACK ? power - attack(target) : 0;
    return value + (damage >= this.state.lp[1] ? 400 : 0);
  }

  private profitableDoubleStrike(c: Card, targets: readonly Card[]) {
    if (!this.canBattle || !this.has(this.hand, C.doubleChance) || disabled(c)) return false;
    return targets.some(target => !this.reflect(target) && ((target.position ?? POS.ATTACK) & POS.ATTACK) &&
      this.battleTarget(c, target, attack(c) * 2) > 0 &&
      (attack(c) * 2 - attack(target) >= this.state.lp[1] || attack(target) > attack(c)));
  }

  private attacks(c: Card, nativeDirect = false) {
    if (!this.canBattle || this.obs.numberAttacksOnly && !NUMBERS.has(c.code) || this.obs.deniedAttacks.has(c.sequence)) return -Infinity;
    const forcedYubel = this.foeBackrow.some(x => x.code === 65261141 && face(x) && !disabled(x)) &&
      this.foeMonsters.some(x => this.reflect(x) && REFLECT_DAMAGE_MONSTERS.has(x.code));
    if (forcedYubel) return -Infinity;
    if ((!this.foeMonsters.length || nativeDirect) && this.canAttackDirect(c) && attack(c) > 0)
      return 125 + attack(c) / 100 + (attack(c) >= this.state.lp[1] ? 400 : 0);
    return Math.max(-Infinity, ...this.foeMonsters.map(target => {
      const canDouble = c.code === C.utopia && materialCount(c) > 0 && this.profitableDoubleStrike(c, [target]);
      return canDouble ? 220 + this.battleTarget(c, target, attack(c) * 2) / 10 : this.battleTarget(c, target);
    }));
  }

  private doubleOtk() {
    return this.canBattle && !this.obs.drawLocked && this.inDeck(C.doubleChance) &&
      this.hasExtra(C.utopia) && this.foeMonsters.some(c => face(c) && !!((c.position ?? POS.ATTACK) & POS.ATTACK) &&
        !this.reflect(c) && 10000 - attack(c) >= this.state.lp[1]);
  }

  private doubleBreakthrough() {
    return this.canBattle && !this.obs.drawLocked && this.inDeck(C.doubleChance) && this.hasExtra(C.utopia) &&
      this.foeMonsters.some(c => face(c) && !!((c.position ?? POS.ATTACK) & POS.ATTACK) &&
        !this.reflect(c) && attack(c) >= 5000 && attack(c) < 10000);
  }

  private directLethal() {
    return this.canBattle && !this.foeMonsters.length && this.board
      .filter(c => (c.position ?? POS.ATTACK) === POS.ATTACK && this.canAttackDirect(c) &&
        (!this.obs.numberAttacksOnly || NUMBERS.has(c.code)))
      .reduce((sum, c) => sum + attack(c), 0) >= this.state.lp[1];
  }

  private interaction(c: Card): number {
    if (disabled(c)) return 0;
    const n = materialCount(c);
    switch (c.code) {
      case C.dragonar: return n >= 2 && this.dragonTargets().length ? 135 : 65;
      case C.hopeHarbinger: return 105 + Math.min(n, 2) * 8;
      case C.photonLord: return n ? 115 : 42;
      case C.dracoFuture: return n ? 145 : 75;
      case C.utopicZexal: return n ? 125 : 85;
      case C.giantHand: return n >= 2 ? 100 : 20;
      case C.rafflesia: return n && this.inDeck(C.gravedigger) ? 112 : 20;
      case C.detonator: return 55 + Math.min(n, 4) * 31;
      case C.zeus: return n >= 2 ? 145 : 50;
      case C.tornado: return n ? 78 : 20;
      case C.utopicFuture: return n ? 23 : 8;
      case C.utopia: return n ? 33 : 10;
      case C.duo: return this.has(this.backrow, C.cross) && n ? 65 : 25;
      case C.barrier: case C.protection: case C.judgment:
        return c.location === LOC.SZ ? 94 : 0;
      case C.pegasus: return c.location === LOC.SZ ? 100 : 0;
      case C.cross: return c.location === LOC.SZ && this.board.some(x => RYZEAL_XYZ.has(x.code) && materialCount(x)) ? 85 : 0;
      case C.imperm: case C.called: case C.crossout: case C.gravedigger:
        return c.location === LOC.SZ ? 58 : 0;
    }
    return 0;
  }

  private wipeValue(source: number, mode: RemovalMode) {
    const gain = this.foes.reduce((sum, c) => sum + Math.max(0, this.removal(c, mode, false)), 0);
    const loss = [...this.board, ...this.backrow].filter(c => c.code !== source).reduce((sum, c) => {
      if (mode === 'destroy' && c.code === C.dracoFuture && !disabled(c)) return sum;
      return sum + 26 + this.interaction(c) + Number(face(c)) * attack(c) / 100;
    }, 0);
    return gain - loss;
  }

  private canUseExciton() {
    if (this.board.some(c => EXCITON_PROTECTED.has(c.code)) || this.foes.length < 2 ||
        this.directLethal() || this.obs.damageLocked || this.wipeValue(C.exciton, 'destroy') < 105) return false;
    const enemyHand = this.state.counts?.[1]?.[LOC.HAND];
    const ownHand = this.state.counts?.[0]?.[LOC.HAND] ?? this.hand.length;
    return enemyHand === undefined || this.foes.length + enemyHand > this.board.length + this.backrow.length + ownHand;
  }

  private removalTargets(source: number, index: number) {
    return this.foes.filter(c => publicMonsterTargetable(c, this.context) &&
      (source === C.tornado ? c.location === LOC.SZ : face(c) &&
        (index !== 0 || c.location === LOC.MZ && !((c.type ?? 0) & 0x4004000))));
  }

  private get activeCross() {
    return !this.obs.crossSpent && this.backrow.some(c => c.code === C.cross && face(c) && !disabled(c));
  }

  private get needsCross() {
    return !this.has(this.hand, C.cross) && !this.has(this.backrow, C.cross) && this.inDeck(C.cross);
  }

  private ryzealSearchAvailable() {
    return !this.obs.drawLocked && !this.obs.usedEffect(C.duo, 1) &&
      [...RYZEAL, C.cross].filter(code => this.inDeck(code)).length >= 2;
  }

  private xyzLegal(c: Card) {
    if (this.obs.rankFourOnly && !(xyz(c) && c.rank === 4)) return false;
    if (this.obs.xyzOnly && !xyz(c)) return false;
    return !this.backrow.some(x => x.code === C.cross && face(x) && !disabled(x)) ||
      !this.board.some(x => face(x) && x.code === c.code);
  }

  private dragonTargets() {
    return [...DRAGONAR_TARGETS].filter(code => code !== C.dragonar && this.hasExtra(code))
      .map((code, sequence) => facts({ code, location: LOC.EXTRA, controller: 0, sequence }))
      .filter(c => this.xyzLegal(c));
  }

  private dragonTarget(c: Card) {
    if (!this.xyzLegal(c) || c.code === C.dragonar || !DRAGONAR_TARGETS.has(c.code)) return -Infinity;
    const reload = this.has(this.grave, C.rankUp) && !this.obs.usedEffect(C.rankUp, 1);
    const spells = this.foeBackrow.length;
    const monsters = this.foeMonsters.length;
    switch (c.code) {
      case C.hopeHarbinger: return 170 + spells * 8 - (monsters > 1 ? 13 : 0);
      case C.photonLord: return (reload ? 166 : 48) + monsters * 18 -
        (this.board.some(x => x.code === C.photonLord && this.interaction(x) >= 90) ? 90 : 0);
      case C.giantHand: {
        const secondMaterial = this.has(this.grave, C.barrier) && !this.obs.usedEffect(C.barrier, 1) &&
          this.grave.some(x => UTOPIA.has(x.code) && x.attribute === 0x10);
        return reload && secondMaterial ? 152 + Math.min(monsters, 3) * 13 : 13;
      }
      case C.rising: return this.grave.some(g => this.canReviveXyz(g) && NUMBERS.has(g.code) && g.code !== C.rising) ? 190 : 15;
      case C.lightbringer: return 39;
      case C.utopia: return reload ? 85 : 24;
      case C.lightning: return 29;
      case C.utopiaPrime: return 27;
      case C.double: return reload && this.doubleOtk() ? 205 : 12;
      case C.dugares: return 20;
    }
    return -Infinity;
  }

  private canReviveXyz(c: Card) {
    // A confirmed own Extra Deck send cannot be revived. When an abbreviated
    // snapshot lacks provenance, the native target offer remains authoritative.
    return xyz(c) && !this.obs.unsummonedXyz.has(c.code);
  }

  private materialValue(c: Card, target: number) {
    if (c.controller !== 0 || c.code === C.lightning) return -Infinity;
    const code = c.code;
    if (target === C.dracoFuture && code === C.utopicFuture) return 325;
    if (target === C.lightning || target === C.utopiaPrime) {
      if (UTOPIA.has(code)) return 205 + materialCount(c) * 5 - this.interaction(c);
    }
    if (target === C.zeus) return 105 + materialCount(c) * 16 - this.interaction(c) * 1.15;
    if (FUTURE.has(target) && code === C.gagagagaGirl) return 135;
    if (FUTURE.has(target) && code === C.gagagagaMagician) return 128;
    if (target === C.rafflesia && !RYZEAL.has(code) && !xyz(c)) return 124 + (family(c) ? 18 : 0);
    if (code === C.ascended && UTOPIA.has(target) && this.inDeck(C.rankUp) && !this.has(this.hand, C.rankUp)) return 170;
    if (code === C.dododoWarrior || code === C.goblindbergh || code === C.goGoGoKnight || code === C.zubabaKnight)
      return 103 + (code === C.goblindbergh ? 10 : 0);
    if (code === C.dwarf || code === C.lizard) return 94;
    if (code === C.ascended && this.inDeck(C.rankUp)) return 42;
    return 78 - this.interaction(c);
  }

  private followupBodies() {
    return this.hand.filter(c => this.summonBodyScore(c) >= 90).length +
      Number(this.grave.some(c => c.code === C.lizard && !this.obs.usedEffect(c.code, 0)));
  }

  private extraScore(c: Card) {
    if (!this.xyzLegal(c)) return -Infinity;
    const turnOne = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (turnOne !== undefined) return turnOne;
    const rank4s = this.board.filter(x => xyz(x) && x.rank === 4 && face(x));
    const lv4s = this.board.filter(x => x.level === 4 && face(x));
    const accessRankUp = !this.obs.rankFourOnly && this.hasExtra(C.dragonar) &&
      (this.has(this.hand, C.rankUp) || this.inDeck(C.rankUp) && !this.obs.drawLocked && this.has(lv4s, C.ascended));
    const futurePlan = !this.obs.rankFourOnly && this.hasExtra(C.utopicZexal);
    const cheapNonNumber = rank4s.filter(x => !NUMBERS.has(x.code) && (this.interaction(x) <= 42 || disabled(x)));
    const needSecondFutureBody = !this.obs.rankFourOnly && this.hasExtra(C.dracoFuture) && this.hasExtra(C.utopicFuture) &&
      cheapNonNumber.length === 1;
    const onomatMaterial = lv4s.some(family);
    const enemyBody = this.foeMonsters.some(x => this.removal(x, 'return') >= 58);
    const haveBackrowTarget = this.foeBackrow.some(x => this.removal(x) > 45);
    switch (c.code) {
      case C.dragonar: return 123;
      case C.dracoFuture:
        return this.has(this.board, C.utopicFuture) ? 183 :
          rank4s.filter(x => !NUMBERS.has(x.code) && this.interaction(x) <= 30).length >= 3 ? 159 : -50;
      case C.utopicFuture: {
        const cheap = rank4s.filter(x => !NUMBERS.has(x.code) && (this.interaction(x) <= 42 || disabled(x)));
        return this.hasExtra(C.dracoFuture) && cheap.length >= 2 ? 154 :
          this.hasExtra(C.dracoFuture) && this.canBattle && cheap.length >= 1 ? 108 : -50;
      }
      case C.utopicZexal: {
        const cheap = rank4s.filter(x => this.interaction(x) <= 45 || disabled(x));
        return cheap.length >= 2 ? 158 : cheap.length >= 1 && this.canBattle && enemyBody ? 107 : -50;
      }
      case C.utopia:
        return accessRankUp ? 162 : this.canBattle && this.hasExtra(C.lightning) && enemyBody ? 133 :
          this.canBattle && this.foeMonsters.some(t => !this.reflect(t) && attack(t) < 2500) ? 92 : 73;
      case C.lightbringer: return accessRankUp ? 158 : this.canBattle ? 92 : 75;
      case C.utopiaPrime:
        return this.primeValue() ? 175 : accessRankUp && this.has(this.board, C.utopia) &&
          !this.has(this.board, C.dragonar) ? 145 : -20;
      case C.double:
        return this.doubleOtk() ? 196 : this.doubleBreakthrough() ? 155 :
          !this.obs.drawLocked && this.inDeck(C.doubleChance) && !this.obs.rankFourOnly &&
          this.hasExtra(C.dragonar) && !this.has(this.hand, C.rankUp) && !accessRankUp &&
          (!this.canBattle || this.foeMonsters.length > 0) && !this.has(this.board, C.dragonar) ? 148 : -80;
      case C.lightning:
        return this.canBattle && this.foeMonsters.some(t => !this.reflect(t) &&
          ((t.position ?? 1) & POS.DEFENSE ? (t.defense ?? 0) < 5000 : attack(t) < 5000)) ? 165 : -60;
      case C.gagagagaGirl:
        return onomatMaterial && !this.obs.drawLocked && !this.obs.usedEffect(c.code, 1) ?
          146 + Number(futurePlan) * 6 : needSecondFutureBody ? 136 : 77;
      case C.gagagagaMagician:
        return this.grave.some(g => this.canReviveXyz(g) && g.code !== c.code && g.rank === 4 &&
          (!NUMBERS.has(g.code) && this.hasExtra(C.utopicFuture) || futurePlan)) ? 164 : needSecondFutureBody ? 135 : 67;
      case C.sage:
        return this.inDeck(C.ascended) && this.inDeck(C.rankUp) && this.hasExtra(C.dragonar) &&
          !this.obs.rankFourOnly && !this.obs.drawLocked && !this.has(lv4s, C.ascended) &&
          (lv4s.length >= 3 || this.followupBodies() > 0) ? 151 :
          this.inDeck(C.pegasus) && this.board.some(x => UTOPIA.has(x.code)) ? 142 : needSecondFutureBody ? 134 : 60;
      case C.rising:
        return this.grave.some(g => this.canReviveXyz(g) && g.code !== c.code && NUMBERS.has(g.code)) ? 156 :
          accessRankUp ? 145 : 57;
      case C.detonator:
        return this.has(this.board, C.detonator) ? 91 :
          this.has(this.board, C.duo) || this.activeCross ? 184 : 176;
      case C.duo:
        return !this.has(this.board, C.duo) && this.ryzealSearchAvailable() ? this.needsCross ? 197 : 191 : 78;
      case C.rafflesia:
        return this.inDeck(C.gravedigger) && !this.has(this.board, C.rafflesia) ?
          this.obs.ownSummons >= 3 && lv4s.filter(x => !RYZEAL.has(x.code)).length >= 2 &&
            (lv4s.length >= 4 || this.followupBodies() >= 2) ? 202 :
            this.has(this.board, C.detonator) ? 157 : 141 : 55;
      case C.twins:
        return this.grave.some(g => xyz(g) && g.rank === 4) && rank4s.some(x => this.interaction(x) <= 35) &&
          (futurePlan || this.has(this.grave, C.detonator)) ? 125 :
          this.canBattle && this.foeMonsters.filter(x => !this.reflect(x) && attack(x) < 2500).length >= 2 ? 111 : 60;
      case C.castel: return this.ownTurn && enemyBody && this.foeMonsters.some(x => this.reflect(x) || attack(x) >= 2500) ? 179 : enemyBody ? 114 : 37;
      case C.tornado: return haveBackrowTarget ? 167 : this.has(this.board, C.tornado) ? 55 : 91;
      case C.exciton: return this.canUseExciton() ? 177 : -40;
      case C.zeus: {
        if (this.state.phase !== MAIN2 || this.directLethal()) return -50;
        const fuel = this.board.some(x => xyz(x) && x.code !== C.lightning && materialCount(x) >= 1 && this.interaction(x) < 85);
        if (!fuel) return -50;
        const hasLiveBoss = this.board.some(x => x.code !== C.zeus && TERMINALS.has(x.code) && this.interaction(x) >= 95);
        const wipe = this.wipeValue(c.code, 'send');
        if (wipe >= (hasLiveBoss ? 185 : 75)) return 177;
        return !hasLiveBoss && this.board.every(x => this.interaction(x) < 75) &&
          this.backrow.filter(x => this.interaction(x) >= 58).length <= 1 ? 109 : -50;
      }
      case C.alembert:
        if (this.obs.drawLocked) return needSecondFutureBody ? 130 : 42;
        if (lv4s.length >= 4 && this.inDeck(C.barrier) && !this.has(this.hand, C.barrier) &&
          !this.has(this.backrow, C.barrier)) return futurePlan ? 135 : needSecondFutureBody ? 133 : 124;
        return lv4s.length >= 3 && (this.inDeck(C.ext) || this.inDeck(C.goblindbergh) || this.inDeck(C.goGoGoKnight)) ?
          (needSecondFutureBody ? 133 : 102) : needSecondFutureBody ? 130 : 42;
      case C.photonLord: case C.hopeHarbinger: return 140;
      case C.giantHand: return this.has(this.board, C.giantHand) ? 27 : 105;
      case C.dugares: return this.canBattle && this.dugaresBoost() ? 164 : this.followupBodies() === 0 &&
        (!this.obs.drawLocked || this.grave.some(x => x.level === 4)) ? 111 : 46;
      case C.emerald: return this.grave.filter(x => (x.type ?? 0) & 1).length >= 3 && !this.obs.drawLocked ? 110 : 48;
      case C.granite: return this.inDeck(C.nibiru) || this.inDeck(C.dwarf) ?
        (needSecondFutureBody ? 138 : 100) : needSecondFutureBody ? 130 : 62;
      case C.masquerade: return this.battle && this.foeMonsters.length > 0 ? 95 : 38;
      case C.aggregator: return this.foes.some(x => face(x) && this.removal(x, 'send') >= 90) ? 86 : 50;
    }
    return -Infinity;
  }

  private primeValue() {
    const targets = this.foeMonsters.filter(c => this.foeSpecial(c) && this.removal(c, 'destroy', false) > 30);
    if (this.state.lp[1] - this.state.lp[0] < 3000) return false;
    return targets.length * 300 >= this.state.lp[1] ||
      targets.length >= 2 && targets.reduce((total, c) => total + this.removal(c, 'destroy', false), 0) >= 158;
  }

  private foeSpecial(c: Card) {
    const event = this.obs.summoned.get(c.sequence);
    return event?.code === c.code ? event.special : !!((c.type ?? 0) & EXTRA_MONSTER);
  }

  private dugaresBoost() {
    return this.board.some(c => {
      if (c.code === C.dugares || attack(c) <= 0 || c.position === POS.DEFENSE) return false;
      if (!this.foeMonsters.length) return this.canAttackDirect(c) && attack(c) * 2 >= this.state.lp[1];
      return this.foeMonsters.some(x => !this.reflect(x) && face(x) &&
        ((x.position ?? 1) & POS.ATTACK ? attack(c) * 2 - attack(x) >= this.state.lp[1] ||
          attack(c) <= attack(x) && attack(x) < attack(c) * 2 : (x.defense ?? 0) >= attack(c) && (x.defense ?? 0) < attack(c) * 2));
    });
  }

  private dugaresRevival(c: Card) {
    if (c.location !== LOC.GY || c.controller !== 0 || !((c.type ?? 0) & 1) || xyz(c) && !this.canReviveXyz(c)) return -Infinity;
    const barrier = this.has(this.grave, C.barrier) && !this.obs.usedEffect(C.barrier, 1) &&
      this.grave.some(x => !sameSlot(x, c) && UTOPIA.has(x.code) && x.attribute === 0x10);
    const levelFour = c.level === 4 && this.board.some(x => x.level === 4 && face(x));
    if (c.code === C.detonator) return this.grave.some(x => !sameSlot(x, c) && ((x.type ?? 0) & 1)) &&
      !this.obs.usedEffect(C.detonator, 0) ? 178 : barrier ? 134 : 65;
    if (c.code === C.dragonar) return barrier ? 80 : 62;
    if (c.code === C.hopeHarbinger && !this.obs.usedEffect(C.hopeHarbinger, 0)) return 162;
    if (c.code === C.photonLord && barrier && !this.obs.usedEffect(C.photonLord, 0)) return 157;
    if (xyz(c) && c.rank === 4 && this.futureRoute(c)) return 164;
    return levelFour ? 125 : 45 + attack(c) / 180;
  }

  private dugaresMode(index: number) {
    if (index === 0) return this.obs.drawLocked ? -Infinity : this.followupBodies() < 2 ? 99 : 81;
    if (index === 1) {
      if (this.board.filter(c => c.sequence < 5).length >= 5) return -Infinity;
      const value = Math.max(-Infinity, ...this.grave.map(c => this.dugaresRevival(c)));
      return this.taxScore(value - (this.state.turn === 1 ? 53 : 40), this.obs.drawCost([LOC.GY]), value >= 157);
    }
    const gain = Math.max(0, ...this.board.filter(c => c.code !== C.dugares).map(c => this.boostValue(c, attack(c) * 2)));
    return this.canBattle && gain > 0 ? gain >= 250 ? gain : gain - 80 : -Infinity;
  }

  private summonBodyScore(c: Card) {
    const onomat = this.board.some(x => face(x) && !!family(x));
    switch (c.code) {
      case C.ascended: return this.board.length + this.backrow.length === 0 ? 206 : -20;
      case C.dododoWarrior: return this.inDeck(C.dwarf) ? 155 : 127;
      case C.goGoGoKnight: return this.hand.some(x => x !== c && x.code !== c.code && !!(family(x) & 2)) ? 165 : 128;
      case C.coat: return this.board.some(x => x.code !== c.code && !!(family(x) & 3)) ? 143 : 50;
      case C.lizard: return onomat ? 149 : 56;
      case C.astralHope: return this.board.some(xyz) || this.foeMonsters.some(xyz) ? 133 : 48;
      case C.gagagaMagic: return [...this.hand, ...this.grave].some(x => x.code !== c.code && family(x)) ? 120 : 40;
      case C.dwarf: return this.grave.includes(c) && this.board.some(x => x.code !== c.code && !!(family(x) & 12)) ? 148 : 56;
      case C.ext: return this.hasExtra(C.aggregator) ? 162 : 134;
      case C.sword: return [...this.board, ...this.grave].some(x => RYZEAL.has(x.code) || RYZEAL_XYZ.has(x.code)) ? 158 : 60;
      case C.ice: return this.board.length === 0 ? 94 : 118;
      case C.node: return [...this.board, ...this.grave].some(xyz) ? 150 : 68;
      case C.star: return this.board.some(x => materialCount(x)) ? 139 : 52;
      case C.pegasus: return this.board.some(x => UTOPIA.has(x.code)) ? 159 : 52;
      default: return c.level === 4 && family(c) ? 86 : 0;
    }
  }

  private normal(c: Card) {
    const blocked = guardNormalSummon(c.code, c.level ?? 0);
    if (blocked !== undefined || this.obs.normalUsed) return blocked ?? -Infinity;
    switch (c.code) {
      case C.goblindbergh: return [...this.grave, ...this.hand].some(x => x.race !== 1 && !!(family(x) & 4)) ||
        this.inDeck(C.dwarf) || this.inDeck(C.lizard) ? 177 : 87;
      case C.ice: return [...RYZEAL].some(code => code !== c.code && this.inDeck(code)) ? 185 : 93;
      case C.zubabaKnight: return this.inDeck(C.coat) && !this.obs.drawLocked ? 156 :
        this.foeMonsters.some(x => x.level && x.level <= 4 && (x.position ?? 0) & 12 && this.removal(x) > 50) ? 122 : 57;
      case C.dwarf: return this.hand.some(x => x.code !== c.code && !!(family(x) & 3)) ? 148 : 71;
      case C.utopicOnomat: return this.hand.some(x => x.code !== c.code && family(x)) ? 151 : 74;
      case C.sword: case C.ext: return !this.obs.drawLocked ? 149 : 92;
      case C.node: return this.grave.some(x => RYZEAL.has(x.code) && x.code !== c.code) ? 129 : 79;
      case C.goGoGoKnight: case C.ascended: case C.coat: case C.gagagaMagic: case C.astralHope: case C.star: case C.lizard:
        return this.board.some(x => face(x) && x.level === 4) ||
          this.hand.some(x => x.code !== c.code && (x.code === C.dododoWarrior || x.code === C.lizard && family(c) ||
            x.code === C.coat && !!(family(c) & 3) || x.code === C.gagagaMagic && family(c))) ? 113 : 50;
    }
    return -Infinity;
  }

  private special(c: Card) {
    if (c.location === LOC.EXTRA) return this.extraScore(c);
    if (RYZEAL.has(c.code) && c.location === LOC.HAND) {
      // A Method Summon commits the rank-4 restriction for the whole turn.
      // Finish a live rank-up or F0 plan first whenever the native menu permits.
      if (!this.obs.rankFourOnly && (this.futureRoute() || this.rankUpRoute() || this.has(this.board, C.dragonar) ||
        this.board.some(x => boss(x) && xyz(x) && x.rank !== 4))) return -80;
      if (c.code === C.star && this.board.every(x => materialCount(x) === 0 || this.interaction(x) > 85)) return 49;
      if (c.code === C.ice) {
        if (!this.canPay(c, true)) return -75;
        if (!this.obs.normalUsed && this.normal(c) > 160) return 60;
      }
    }
    return this.summonBodyScore(c);
  }

  private rankUpRoute() {
    if (!this.hasExtra(C.dragonar) || this.obs.usedEffect(C.rankUp, 0)) return false;
    const levels = this.board.filter(x => x.level === 4 && face(x));
    const base = this.board.some(x => UTOPIA.has(x.code) && (x.rank ?? 0) <= 9 && face(x)) ||
      levels.length >= 2 && (this.hasExtra(C.utopia) || this.hasExtra(C.lightbringer));
    return base && (this.hand.some(x => x.code === C.rankUp && this.unblockedSpell(x)) ||
      !this.obs.drawLocked && this.has(levels, C.ascended) && this.inDeck(C.rankUp));
  }

  private futureRoute(revived?: Card) {
    if (this.obs.rankFourOnly) return false;
    const zexal = this.hasExtra(C.utopicZexal), draco = this.hasExtra(C.dracoFuture) && this.hasExtra(C.utopicFuture);
    if (!zexal && !draco) return false;
    if (draco && this.has(this.board, C.utopicFuture)) return true;
    const cheap = [...this.board, ...(revived ? [{ ...revived, location: LOC.MZ, position: POS.DEFENSE, overlays: [] }] : [])]
      .filter(x => xyz(x) && x.rank === 4 && face(x) && (zexal || !NUMBERS.has(x.code)) && this.interaction(x) <= 50);
    if (cheap.length >= 2) return true;
    const available = [C.gagagagaMagician, C.gagagagaGirl, C.alembert, C.emerald, C.granite, C.twins]
      .filter(code => this.hasExtra(code));
    if (cheap.length + available.length < 2) return false;
    const lv4 = this.board.filter(x => x.level === 4 && face(x));
    if (lv4.length >= 2 && available.includes(C.gagagagaMagician) &&
        this.grave.some(x => x.rank === 4 && x.code !== C.gagagagaMagician && this.canReviveXyz(x) && (zexal || !NUMBERS.has(x.code)))) return true;
    const extenders = this.hand.filter(x => !RYZEAL.has(x.code) && x.level === 4 && this.summonBodyScore(x) >= 120 &&
      !this.obs.usedEffect(x.code, 0) && !this.nameNegated(x.code));
    const normal = Number(!this.obs.normalUsed && this.hand.some(x => !extenders.includes(x) && !RYZEAL.has(x.code) && x.level === 4 && this.normal(x) > 0));
    return lv4.length + new Set(extenders.map(x => x.code)).size + normal >= 2 * (2 - cheap.length);
  }

  private bestRemoval(mode: RemovalMode = 'destroy', cards = this.foes, targeted = true) {
    return Math.max(0, ...cards.map(c => this.removal(c, mode, targeted)));
  }

  private removalWindow(cards = this.foes) {
    return Math.max(0, ...cards.map(c => publicRemovalWindowValue(c, this.obs.enemyUsed,
      { ...this.context, mode: 'destroy', targeted: true })));
  }

  private crossNegationValue(link: PublicEffect) {
    if (link.disabled || !this.isMonsterEffect(link) || publicFieldEffectAlreadyNegated(link, this.cards)) return 0;
    if (link.card === MIRRORJADE || this.ownTurn && [23434538, C.ash, C.fuwalos, C.droll, C.nibiru].some(code => code === link.card))
      return 114;
    if (link.card === LOVELY_LABRYNTH || link.targets?.some(t => t.controller === 0 &&
      this.cards.some(c => sameSlot(t, c) && boss(c)))) return 110;
    return assessPublicEffect(link, this.context).priority;
  }

  private detonatorTarget(c: Card, link = this.opponentLink()) {
    if (c.controller !== 1 || this.removal(c) <= 0) return 0;
    if (this.chains.some(e => e.owner === 0 && !e.disabled && (e.card === C.detonator || e.card === C.tornado) &&
        e.targets?.some(t => sameSlot(t, c)))) return 0;
    const source = this.linkSource(link);
    const onChain = source && sameSlot(source, c);
    if (onChain && (c.code === BRANDED_FUSION || WELCOME_TRAPS.has(c.code))) return 0;
    if (c.code === BRANDED_LOST && face(c) && !disabled(c)) return 141;
    if (c.code === LABRYNTH_LABYRINTH && face(c) && !disabled(c))
      return link && WELCOME_TRAPS.has(link.card) ? 152 : 127;
    const stops = onChain && link && assessPublicEffect(link, this.context).removalStops;
    if (stops && link) return 128 + assessPublicEffect(link, this.context).priority / 5;
    let value = Math.max(this.removal(c), this.removalWindow([c]));
    if (link && publicEffectSpecialSummons(link) && c.location === LOC.MZ && !onChain && xyz(c))
      value += 12;
    if (c.location === LOC.SZ && !face(c) && this.foes.some(x => x.code === LABRYNTH_LABYRINTH ||
        x.code === LOVELY_LABRYNTH || WELCOME_TRAPS.has(x.code))) value = Math.max(value, 82);
    if (c.code === MIRRORJADE && !disabled(c)) {
      // Destroying Mirrorjade can add a wipe to the End Phase. Save a
      // separate Cross payment for that trigger before firing at it.
      const separatePayment = this.activeCross && this.board.some(x => x.code === C.duo && materialCount(x) > 0 ||
        x.code === C.detonator && materialCount(x) >= 3);
      if (!separatePayment) value -= 50;
    }
    return value;
  }

  private ownAttackEffect(code: number) {
    const battle = this.obs.attack;
    const attacker = battle && this.nearby(battle.attacker);
    const target = battle?.target && this.nearby(battle.target);
    if (!attacker || attacker.controller === 0 && disabled(attacker)) return -70;
    if (attacker.controller === 0) {
      if (code !== C.utopia || attacker.code !== C.utopia || !target ||
          !this.profitableDoubleStrike(attacker, [target])) return -70;
      return 252;
    }
    if (code === C.dragonar) {
      const atk = attack(attacker);
      if (atk <= 0) return -55;
      const targetDefends = Boolean(target && ((target.position ?? POS.ATTACK) & POS.DEFENSE));
      const targetStat = target ? (targetDefends ? target.defense ?? 0 : attack(target)) : 0;
      const battleDamage = !target ? atk : targetDefends ? 0 : Math.max(0, atk - targetStat);
      const lethal = battleDamage >= this.state.lp[0];
      const destroysValuable = Boolean(target &&
        !(target.code === C.dracoFuture && !disabled(target)) &&
        !(target.code === C.utopicFuture && !disabled(target)) &&
        (atk > targetStat || !targetDefends && atk === targetStat) &&
        (boss(target) || this.interaction(target) > 0 || xyz(target) || target.level === 4));
      return atk >= 1000 || lethal || destroysValuable ? 220 : -55;
    }
    if (target && (target.code === C.dracoFuture || target.code === C.utopicFuture) && !disabled(target)) return -60;
    if (target && attack(attacker) < (target.position === POS.DEFENSE ? target.defense ?? 0 : attack(target))) return -52;
    return !target && attack(attacker) >= Math.min(2200, this.state.lp[0]) ||
      target && (boss(target) || attack(attacker) >= this.state.lp[0]) ? 185 : -44;
  }

  private protectionTarget(c: Card) {
    if (c.location !== LOC.MZ || c.controller !== 0) return -Infinity;
    const battle = this.battle && this.obs.attack;
    if (battle) {
      const attacker = this.nearby(battle.attacker), defender = battle.target && this.nearby(battle.target);
      if (attacker && defender && !(c.code === C.lightbringer && !disabled(c) &&
          !NUMBERS.has(sameSlot(c, attacker) ? defender.code : attacker.code))) {
        const defends = !!((defender.position ?? POS.ATTACK) & POS.DEFENSE);
        const power = defends ? defender.defense ?? 0 : this.attackPower(defender);
        const atk = this.attackPower(attacker);
        if (sameSlot(c, defender) && (atk > power || !defends && atk === power) ||
            sameSlot(c, attacker) && !defends && atk <= power) return 105 + this.interaction(c);
      }
    }
    const effect = this.opponentLink() ?? this.respondingTo(C.lightbringer);
    if (effect && !effect.disabled) {
      const tags = this.effectTags(effect.card, effect.description ?? id(effect.card, effect.effect), effect.location);
      const monsterWipe = [12580477, 53129443, 53582587, C.exciton, 57774843].includes(effect.card) &&
        publicEffectClearsBoard(effect);
      const lightningMonsterWipe = effect.card === 14532163 && effect.effect !== 1 &&
        Boolean((c.position ?? POS.ATTACK) & POS.ATTACK) && boss(c);
      if (monsterWipe || lightningMonsterWipe || tags.includes('destroy') && effect.targets?.some(t => sameSlot(t, c)))
        return 105 + this.interaction(c);
    }
    return -Infinity;
  }

  private shouldDetonatorReplace(det?: Card) {
    const host = (det?.code === C.detonator ? det : undefined) ??
      this.board.find(x => x.code === C.detonator && !disabled(x));
    const xyzBoard = this.board.filter(xyz);
    if (!xyzBoard.length) return false;
    const solving = this.obs.solving;
    const solvingEffect = solving
      ? this.chains.find(e => e.card === solving.code && e.owner === solving.controller && e.location === solving.location)
      : undefined;
    const effect = solvingEffect ?? this.opponentLink();
    const targets = solving?.targets?.length ? solving.targets : effect?.targets;
    const effectCode = solving?.code ?? effect?.card;
    let threatened: Card[] = [];
    if (targets?.length) {
      threatened = xyzBoard.filter(x => targets.some(t => sameSlot(t, x)));
    } else if (effectCode !== undefined) {
      const fullWipe = [12580477, 53129443, 53582587, C.exciton, 57774843].includes(effectCode) ||
        Boolean(effect && publicEffectClearsBoard(effect) && effectCode !== 18144506 && effectCode !== 14532163);
      if (fullWipe) threatened = xyzBoard;
      else if (effectCode === 14532163 && effect?.effect !== 1)
        threatened = xyzBoard.filter(x => Boolean((x.position ?? POS.ATTACK) & POS.ATTACK));
    } else if (this.battle && this.obs.attack) {
      const attacker = this.nearby(this.obs.attack.attacker);
      const defender = this.obs.attack.target && this.nearby(this.obs.attack.target);
      if (attacker && defender) {
        const defends = Boolean((defender.position ?? POS.ATTACK) & POS.DEFENSE);
        const defPower = defends ? defender.defense ?? 0 : this.attackPower(defender);
        const atkPower = this.attackPower(attacker);
        threatened = xyzBoard.filter(c =>
          sameSlot(c, defender) && (atkPower > defPower || !defends && atkPower === defPower) ||
          sameSlot(c, attacker) && !defends && atkPower <= defPower);
      }
    }
    if (!threatened.length) {
      if (targets?.length || this.battle && this.obs.attack) return false;
      threatened = xyzBoard;
    }
    const lastMaterial = !host || materialCount(host) <= 1;
    const liveBoss = (x: Card) => boss(x) && !disabled(x) && (
      materialCount(x) > 0 ||
      x.code === C.dracoFuture || x.code === C.hopeHarbinger || x.code === C.utopicZexal
    );
    return threatened.some(x => {
      if (host && sameSlot(x, host) || x.code === C.detonator) return true;
      if (liveBoss(x)) return true;
      if (lastMaterial) return false;
      return !disabled(x) && (boss(x) || materialCount(x) > 0 && attack(x) >= 1800);
    });
  }

  private dragonsDuringWindow() {
    const targets = this.dragonTargets();
    if (!targets.some(c => this.dragonTarget(c) > 50)) return -60;
    if (this.directLethal()) return -55;
    if (!this.ownTurn) {
      if (this.chains.at(-1)) {
        const enemy = this.opponentLink();
        if (!enemy) return -60;
        const rising = targets.find(x => x.code === C.rising && this.dragonTarget(x) >= 190);
        const endangered = enemy.targets?.some(t => this.board.some(x => x.code === C.dragonar && sameSlot(t, x))) &&
          this.effectTags(enemy.card, enemy.description ?? id(enemy.card, enemy.effect), enemy.location)
            .some(tag => ['destroy', 'banish', 'field_to_hand', 'field_to_deck', 'field_to_grave', 'targeted_field_negate'].includes(tag));
        return (rising || endangered && !publicEffectClearsBoard(enemy)) ? 151 : -70;
      }
      if (this.state.phase === END) return 188;
      const existingStop = this.board.some(x => x.code !== C.dragonar && this.liveStop(x));
      const best = Math.max(...targets.map(x => this.dragonTarget(x)));
      if (this.state.phase <= 2) return best >= 100 && !existingStop ? 191 : -60;
      return best >= (existingStop ? 185 : 100) && (this.foeMonsters.length || this.foeBackrow.length || !existingStop) ? 166 : -60;
    }
    if (this.canBattle && !this.foeMonsters.length && this.board.some(c => c.code !== C.dragonar && attack(c) > 0))
      return this.state.phase === END ? 175 : -70;
    return this.state.turn === 1 || this.state.phase === MAIN2 || this.state.phase === END ? 184 : 131;
  }

  private unblockedSpell(c: Card) {
    if (c.location === LOC.SZ) return !this.obs.impermColumns.has(c.sequence);
    if (c.location !== LOC.HAND || !((c.type ?? 0) & 6) || (c.type ?? 0) & 0x80000) return true;
    return [0, 1, 2, 3, 4].some(seq => !this.obs.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq));
  }

  private liveStop(c: Card) {
    if (!face(c) || disabled(c) || this.nameNegated(c.code)) return false;
    if ([C.dracoFuture, C.photonLord, C.hopeHarbinger, C.utopicZexal].some(x => x === c.code) &&
        this.obs.usedEffect(c.code, 0)) return false;
    return this.interaction(c) >= 95;
  }

  private taxScore(score: number, cost: number, payoff = false, lethal = false) {
    if (score <= 0 || !cost || !this.ownTurn || lethal) return score;
    if (this.directLethal() || this.board.some(c => this.liveStop(c))) return -Infinity;
    const budget = this.obs.drawTaxes.has(HAND_TRAPS.maxx) ? 3 : 2;
    if (this.obs.taxDraws + cost > budget || !payoff && this.obs.taxDraws + cost >= budget) return -Infinity;
    return score - cost * (payoff ? 18 : 44) - this.obs.taxDraws * 14;
  }

  private effectTags(code: number, desc: number, location: number): readonly string[] {
    return sharedCounterRegistry.effects.find(e => e.card === code && (!e.locations || e.locations.includes(location)) &&
      (e.descriptions ? e.descriptions.includes(desc) : id(code, e.effect) === desc || e.descriptionZero && desc === 0))?.tags ?? [];
  }

  private effectTax(c: Card, desc: number) {
    const i = indexOf(c.code, desc);
    const cost = (...origins: number[]) => this.obs.drawCost(origins);
    switch (c.code) {
      case C.dugares: return 0; // Each offered mode carries its own cost.
      case C.dragonar: case C.double: return i !== 1 ? cost(LOC.EXTRA) : 0;
      case C.rankUp: return c.location !== LOC.GY && i !== 1 ? cost(LOC.EXTRA) : 0;
      case C.node: return c.location === LOC.MZ ? cost(LOC.GY) : cost(c.location);
      case C.ice: return c.location === LOC.MZ ? cost(LOC.DECK) : cost(c.location);
      case C.dwarf: return c.location === LOC.GY ? cost(LOC.GY) : cost(LOC.HAND);
      case C.coat: return c.location === LOC.MZ ? this.cheapestDraw([LOC.HAND, LOC.GY], x => !!(family(x) & 12)) : cost(c.location);
      case C.lizard: return i === 1 ? 0 : cost(c.location);
      case C.gagagaMagic: return c.location !== LOC.MZ ? this.cheapestDraw([LOC.HAND, LOC.GY], x => !!family(x) && x.code !== c.code) : 0;
      case C.utopicOnomat: return cost(LOC.HAND);
      case C.gagagagaMagician: return cost(LOC.GY);
      case C.rising: return i === 1 || c.location === LOC.GY ? cost(c.location) : cost(LOC.GY);
      case C.sage: return cost(LOC.DECK);
      case C.dododoWarrior: return i === 1 || c.location === LOC.GY ? 0 : cost(LOC.HAND);
      case C.goGoGoKnight: return i === 1 || c.location === LOC.GY ? 0 : cost(LOC.HAND);
      case C.goblindbergh: return i === 1 || c.location === LOC.GY ? 0 : this.cheapestDraw([LOC.HAND, LOC.GY, LOC.DECK],
        x => x.race !== 1 && !!(family(x) & 4));
      case C.ext: case C.sword: case C.ascended: case C.astralHope: case C.star:
        return c.location === LOC.HAND && i < 1 ? cost(LOC.HAND) : 0;
    }
    const origins: number[] = [];
    const tags = this.effectTags(c.code, desc, c.location);
    if (tags.includes('hand_special')) origins.push(LOC.HAND);
    if (tags.includes('deck_special')) origins.push(LOC.DECK);
    if (tags.includes('extra_special')) origins.push(LOC.EXTRA);
    if (tags.includes('grave_special')) origins.push(LOC.GY);
    if (tags.includes('banished_special')) origins.push(LOC.BANISHED);
    if (tags.includes('token_special')) origins.push(0);
    return cost(...origins);
  }

  private cheapestDraw(locations: readonly number[], match: (c: Card) => boolean) {
    const byOrigin = locations.filter(loc => loc === LOC.DECK ? this.deck.main.some((code, sequence) =>
      this.inDeck(code) && match(facts({ code, sequence, controller: 0, location: loc }))) :
      this.cards.some(c => c.controller === 0 && c.location === loc && match(c)));
    return byOrigin.length ? Math.min(...byOrigin.map(loc => this.obs.drawCost([loc]))) : 0;
  }

  private handTrap(c: Card) {
    const top = this.opponentLink();
    const priority = top ? assessPublicEffect(top, this.context).priority : 0;
    const opponentMain = !this.ownTurn && this.main;
    const handTrapPhase = guardHandTrapPhase(c.code, this.ownTurn, this.state.phase, this.state.phase === END);
    switch (c.code) {
      case C.fuwalos: case C.purulia:
        return handTrapPhase && !this.board.length && !this.backrow.length &&
          !this.obs.usedEffect(c.code, 0) ? (c.code === C.fuwalos ? 152 : 146) : -70;
      case C.droll: return handTrapPhase && !this.obs.drawLocked ? 192 : -75;
      case C.ash: {
        if (!top) return -75;
        const tax = [C.fuwalos, C.purulia, 23434538, 87126721].includes(top.card);
        if (tax && !this.ownTurn && this.board.length === 0) return -60;
        return tax ? 250 : 140 + priority * 0.56;
      }
      case C.veiler: case C.imperm: {
        if (c.code === C.veiler && !opponentMain) return -80;
        const source = this.linkSource(top);
        if (source?.location === LOC.MZ && this.negateTarget(source, top) >= 90) return 165 + priority * 0.58;
        const value = Math.max(0, ...this.foeMonsters.map(x => this.negateTarget(x)));
        return this.ownTurn && this.main && value >= 86 ? 146 + value / 10 : -60;
      }
      case C.ogre: {
        const source = this.linkSource(top);
        if (!top || !source || ![LOC.MZ, LOC.SZ].some(x => x === source.location)) return -60;
        const value = this.removal(source, 'destroy', false);
        return value > 30 ? 110 + value / 3 + (assessPublicEffect(top, this.context).removalStops ? 45 : 0) : -62;
      }
      case C.skullMeister: return top?.location === LOC.GY ? 187 + priority / 5 : -65;
      case C.nibiru: {
        if (!this.main) return -72;
        const faceUp = this.foeMonsters.filter(face);
        const value = this.wipeValue(c.code, 'send');
        const ownValue = this.board.reduce((sum, x) => sum + this.interaction(x), 0);
        if (ownValue >= 145 && value < 125 || !faceUp.length) return -75;
        return value >= 85 && (faceUp.length >= 3 || faceUp.some(x => this.removal(x, 'send', false) >= 95) ||
          this.obs.opponentSummons >= 5 && faceUp.length >= 2) ? 221 + value / 22 : -50;
      }
    }
    return -Infinity;
  }

  private response(c: Card, desc: number): number {
    if (!this.unblockedSpell(c)) return -Infinity;
    const score = this.effectValue(c, desc);
    if (score <= 0 || !this.ownTurn || !this.obs.drawTaxes.size || this.obs.drawLocked) return score;
    const i = indexOf(c.code, desc);
    const payoff = c.code === C.dragonar && i !== 1 || c.code === C.rankUp && c.location !== LOC.GY || c.code === C.double;
    return this.taxScore(score, this.effectTax(c, desc), payoff);
  }

  private effectValue(c: Card, desc: number): number {
    const code = c.code, i = indexOf(code, desc), top = this.opponentLink();
    const priority = top ? assessPublicEffect(top, this.context).priority : 0;
    const negatable = !!top && !publicActivationNegationProtected(top, this.context);
    if (disabled(c) || this.nameNegated(code)) return -99;
    if (indexOf(C.ascended, desc) === 1 && (UTOPIA.has(code) || code === C.ascended))
      return !this.obs.drawLocked ? 235 : -70;
    if (indexOf(C.gagagagaGirl, desc) === 1 && FUTURE.has(code)) return 185;
    if (indexOf(C.gagagagaMagician, desc) === 1 && FUTURE.has(code))
      return this.canBattle && this.board.some(x => this.boostValue(x, 4000, true) >= 90) ? 139 : -70;

    if (!known(code)) return this.foreignEffect(c, desc);
    if (GENERIC_HANDTRAPS.has(code) || code === C.skullMeister) return this.handTrap(c);
    switch (code) {
      case C.called: {
        const exact = this.zone(1, LOC.GY).find(x => x.code === top?.card);
        if (exact && top && ((exact.type ?? 0) & 1)) return 246 + priority / 5;
        const toBanish = this.zone(1, LOC.GY).find(x =>
          ((x.type ?? 0) & 1) && top?.targets?.some(t => sameSlot(t, x)));
        if (toBanish && top) return 220;
        return this.state.phase === END && this.zone(1, LOC.GY).some(x => publicGraveRemovalValue(x, this.context) >= 92) ? 133 : -60;
      }
      case C.crossout: return top && this.inDeck(top.card) ? 249 + priority / 5 : -70;
      case C.gravedigger: case C.rafflesia:
        return top && [LOC.HAND, LOC.GY, LOC.BANISHED].some(loc => loc === top.location) &&
          (code !== C.rafflesia || this.inDeck(C.gravedigger)) ?
          (this.state.lp[1] <= 2000 && !this.obs.damageLocked ? 345 : 230 + priority / 5) : -70;
      case C.judgment:
        if (top?.location === LOC.SZ && negatable) return publicEffectClearsBoard(top) || priority >= 75 ? 239 + priority / 5 : 152;
        return !top && this.obs.opponentSummon ? 175 + this.removal(this.obs.opponentSummon, 'destroy', false) / 3 : -85;
      case C.barrier:
        if (i === 1 || c.location === LOC.GY) return this.barrierReload() ? 167 : -72;
        return top?.owner === 1 && negatable ? 229 + priority / 5 : -80;
      case C.protection:
        return i === 1 || c.location === LOC.GY ? 159 : negatable ? 235 + priority / 5 : -80;
      case C.pegasus:
        return this.ownTurn && this.main && this.board.some(x => UTOPIA.has(x.code) && face(x)) ? 164 : -80;
      case C.dracoFuture:
        return negatable && top && this.isMonsterEffect(top) ? 259 + priority / 5 + Number(top.location === LOC.MZ) * 14 : -80;
      case C.utopicZexal:
        return top && ([LOC.MZ, LOC.SZ].some(x => x === top.location) || !this.isMonsterEffect(top)) &&
          this.foeMonsters.some(x => this.removal(x, 'return', false) > 30) ? 199 + priority / 4 : -80;
      case C.photonLord:
        if (i === 1) return 148;
        return top && this.isMonsterEffect(top) ? 246 + priority / 5 : -80;
      case C.hopeHarbinger:
        if (i === 2) return this.board.some(xyz) ? 153 : -60;
        if (i === 1) {
          const target = this.obs.attack?.target && this.nearby(this.obs.attack.target);
          const attacker = this.obs.attack && this.nearby(this.obs.attack.attacker);
          return attacker?.controller === 1 && attack(attacker) < attack(c) &&
            (!target || this.interaction(target) > 20 && attack(attacker) >= attack(target)) ? 185 : -70;
        }
        return top?.location === LOC.SZ && this.isSpellEffect(top) ? 265 + priority / 5 : -80;
      case C.giantHand:
        return top?.location === LOC.MZ && this.foeMonsters.some(x => this.negateTarget(x, top) >= 86) ? 218 + priority / 5 : -75;
      case C.dragonar:
        return i === 1 ? this.ownAttackEffect(code) : this.dragonsDuringWindow();
      case C.utopia:
        return i === 1 ? -73 : this.ownAttackEffect(code);
      case C.double:
        return this.doubleOtk() ? 285 : this.doubleBreakthrough() ? 219 :
          !this.obs.drawLocked && this.inDeck(C.doubleChance) && !this.obs.rankFourOnly &&
          this.hasExtra(C.dragonar) && !this.has(this.hand, C.rankUp) &&
          (!this.canBattle || this.foeMonsters.length > 0) ? 179 : -75;
      case C.doubleChance: {
        const attacker = this.obs.attack && this.nearby(this.obs.attack.attacker);
        const target = this.obs.attack?.target && this.nearby(this.obs.attack.target);
        return attacker?.controller === 0 && this.obs.attackNegated && this.canBattle &&
          (target ? !this.reflect(target) && this.battleTarget(attacker, target, attack(attacker) * 2) > 0 :
            this.canAttackDirect(attacker) && !!attack(attacker)) ? 297 : -80;
      }
      case C.lightning: {
        const battle = this.obs.attack;
        const attacker = battle && this.nearby(battle.attacker);
        const target = battle?.target && this.nearby(battle.target);
        const other = attacker && sameSlot(attacker, c) ? target : attacker;
        if (!other || this.reflect(other) || attack(c) >= 5000) return -80;
        const power = (other.position ?? 1) & POS.DEFENSE ? other.defense ?? 0 : attack(other);
        return power >= attack(c) && power < 5000 ||
          this.ownTurn && power < 5000 && !(other.position && other.position & POS.DEFENSE) &&
          5000 - power >= this.state.lp[1] || !this.ownTurn && attack(other) > 0 && attack(other) < 5000 ? 216 : -70;
      }
      case C.lightbringer:
        return i === 0 ? this.board.some(x => this.protectionTarget(x) >= 105) ? 179 : -75 : 161;
      case C.utopicFuture:
        return i === 0 ? this.foeMonsters.length ? 151 : -70 : -73;
      case C.detonator:
        if (desc === 96) return this.shouldDetonatorReplace(c) ? 195 : -75;
        if (i === 0) return this.grave.some(x => (x.type ?? 0) & 1) ? 172 : -75;
        if (top) {
          const value = Math.max(0, ...this.foes.map(x => this.detonatorTarget(x, top)));
          const reserve = this.activeCross && materialCount(c) === 1 &&
            !this.board.some(x => x.code === C.duo && materialCount(x) > 0);
          if (value >= 65 && (!reserve || value >= 126 && this.crossNegationValue(top) === 0))
            return 112 + value * 0.69;
        }
        return -80;
      case C.tornado: {
        const targets = this.removalTargets(code, i);
        const value = this.bestRemoval('destroy', targets);
        const endWindow = this.state.phase === END && targets.some(x => !face(x));
        return (value >= 39 && (this.ownTurn || this.removalWindow(targets) >= 70 || this.state.phase === END) || endWindow) ?
          148 + value / 4 : -75;
      }
      case C.zeus: {
        if (i === 2) return 153;
        if (!this.foes.length || this.directLethal()) return -80;
        const wipe = this.wipeValue(code, 'send');
        const enemyClearing = Boolean(top && publicEffectClearsBoard(top));
        const otherBoss = this.board.some(x => x.code !== C.zeus && TERMINALS.has(x.code) && this.interaction(x) >= 95);
        const otherInteraction = [...this.board, ...this.backrow]
          .filter(x => x.code !== C.zeus)
          .reduce((sum, x) => sum + this.interaction(x), 0);
        if (otherBoss && !enemyClearing && wipe < 240) return -80;
        if (otherInteraction >= 140 && !enemyClearing && wipe < 190) return -80;
        const minWipe = enemyClearing ? 60 : 105;
        return wipe >= minWipe && this.foes.some(x => this.removal(x, 'send', false) >= 50) ?
          (otherBoss ? 195 : 210) + wipe / 14 : -80;
      }
      case C.exciton: return this.canUseExciton() ? 219 + this.wipeValue(code, 'destroy') / 16 : -80;
      case C.masquerade:
        if (i === 0 || i < 0 && this.battle) return top && this.isMonsterEffect(top) && this.battle ? 221 : -70;
        return this.ownTurn && this.main && this.state.counts?.[1]?.[LOC.DECK] === 1 ? 210 : -70;
      case C.rankUp: return i === 1 || c.location === LOC.GY ? 185 :
        !this.obs.rankFourOnly && this.hasExtra(C.dragonar) && !this.has(this.board, C.dragonar) ?
          this.has(this.board, C.utopia) && this.hasExtra(C.utopiaPrime) && !this.doubleOtk() ? 138 : 196 : -75;
      case C.rising:
        return i === 1 || c.location === LOC.GY ?
          (this.hasExtra(C.dragonar) && this.has(this.hand, C.rankUp) || this.canBattle &&
           this.hasExtra(C.lightning) || this.has(this.backrow, C.barrier) || this.board.length < 4) ? 160 : -65 :
          this.grave.some(x => x.code !== C.rising && NUMBERS.has(x.code) && this.canReviveXyz(x)) ? 183 : -70;
      case C.twins:
        return i === 1 || c.location === LOC.GY ? 177 :
          this.canBattle && this.foeMonsters.filter(x => this.battleTarget(c, x) > 0).length >= 2 ? 156 : -65;
      case C.aggregator:
        if (i === 2 || c.location === LOC.GY) return this.foes.some(x => face(x) && !disabled(x)) ? 202 : -65;
        return i === 0 ? this.hasExtra(C.twins) && this.grave.filter(xyz).length >= 2 ? 151 : -50 :
          this.grave.some(x => xyz(x) && x.code === C.twins) ? 157 : -80;
      case C.alembert:
        if (i === 3) return this.board.some(x => !boss(x)) ? 113 : -65;
        if (i === 1 || i === 2) return !this.obs.drawLocked ? i === 2 ? 183 : 177 : -70;
        return i === 0 && !this.obs.drawLocked ? 160 : -76;
      case C.tactics:
        return !this.obs.drawLocked && (c.location === LOC.SZ ? this.state.lp[0] > 1000 :
          this.hasExtra(C.utopia) || this.hasExtra(C.lightbringer)) ? 169 : -60;
      case C.cross:
        return i === 1 ? !this.obs.drawLocked ? 150 : -65 :
          this.board.some(x => RYZEAL_XYZ.has(x.code) && face(x) && materialCount(x) > 0) ? 207 :
            this.ownTurn && (this.futureRoute() || this.board.some(x => this.liveStop(x)) &&
              (this.obs.drawCost([LOC.EXTRA]) > 0 || !this.board.some(x => RYZEAL_XYZ.has(x.code)) && this.obs.drawCost([LOC.HAND]) > 0)) ? -70 :
              this.board.some(x => RYZEAL_XYZ.has(x.code)) || this.hand.some(x => RYZEAL.has(x.code)) ? 141 : -70;
      case C.duo:
        if (i === 0) return 186;
        return this.ryzealSearchAvailable() && this.board.reduce((n, x) => n + materialCount(x), 0) >= 2 &&
          (materialCount(c) >= 2 || !this.activeCross || this.board.reduce((n, x) => n + materialCount(x), 0) >= 4) ?
          this.needsCross ? 212 : 193 : -75;
      case C.ext: case C.sword:
        return i === 1 || c.location === LOC.MZ ? !this.obs.drawLocked ? 178 : -70 : this.special(c);
      case C.node:
        return i === 1 || c.location === LOC.MZ ? this.canPay(c, true) ? 155 : -70 : this.special(c);
      case C.star: return i === 1 || c.location === LOC.MZ ? 170 : this.special(c);
      case C.ice: return i === 1 || c.location === LOC.MZ ? 186 : this.special(c);
      case C.dododoWarrior:
        return i === 1 || c.location === LOC.GY ? !this.obs.drawLocked ? 180 : -70 :
          this.inDeck(C.dwarf) ? 171 : 142;
      case C.goblindbergh:
        return i === 1 || c.location === LOC.GY ? !this.obs.drawLocked ? 178 : -70 : 185;
      case C.goGoGoKnight:
        return i === 1 || c.location === LOC.GY ? !this.obs.drawLocked ? 178 : -70 : this.summonBodyScore(c);
      case C.zubabaKnight:
        return !this.obs.drawLocked || i !== 1 && this.foeMonsters.some(x => x.level && x.level <= 4 && !!((x.position ?? 0) & 12)) ? 178 : -70;
      case C.coat: case C.dwarf:
        return this.board.length < 5 ? 154 : -70;
      case C.lizard:
        return i === 1 ? this.grave.some(x => xyz(x) && (!this.canReviveXyz(x) || !this.hasExtra(x.code))) &&
          !this.hasExtra(C.gagagagaMagician) && !this.hasExtra(C.twins) ? 103 : -71 : 157;
      case C.utopicOnomat: return this.hand.some(x => x.code !== c.code && family(x)) && this.board.length < 5 ? 175 : -72;
      case C.gagagaMagic: return this.grave.some(family) ? 157 : this.obs.normalUsed ? 147 : 123;
      case C.astralHope: return i === 1 || c.location === LOC.MZ ? !this.obs.drawLocked && this.canPay(c, true) ? 163 : -71 : 148;
      case C.ascended: return i === 1 ? !this.obs.drawLocked ? 235 : -70 : this.summonBodyScore(c);
      case C.pairing: return !this.obs.drawLocked && this.canPay(c) ? 194 : -75;
      case C.pickup:
        return i === 0 ? !this.board.every(x => x.level === 4 || xyz(x)) &&
          this.board.some(x => x.level === 4 && family(x)) ? 160 : -72 : !this.obs.drawLocked ? 199 : -71;
      case C.rota: case C.bonfire: case C.seventh: return !this.obs.drawLocked ? 188 : -71;
      case C.talents:
        return this.foeMonsters.some(x => this.removal(x, 'return', false) >= 78) ? 222 : 169;
      case C.sage: return this.canBattle && this.directLethal() ? -70 :
        this.inDeck(C.pegasus) && this.board.some(x => UTOPIA.has(x.code)) ||
        this.inDeck(C.ascended) && this.board.length <= 4 ? 164 : -75;
      case C.gagagagaGirl: return !this.obs.drawLocked ? 172 : -73;
      case C.gagagagaMagician:
        return this.grave.some(x => x.code !== code && this.canReviveXyz(x)) && this.board.length < 5 ? 181 : -72;
      case C.castel:
        return this.bestRemoval('return', this.removalTargets(code, i)) > 40 ?
          (i === 1 ? 202 : 151) : -70;
      case C.utopiaPrime: return this.primeValue() ? 241 : -70;
      case C.dugares: return Math.max(...[0, 1, 2].map(mode => this.dugaresMode(mode))) >= 75 ?
        this.dugaresMode(2) >= 250 ? 210 : 156 : -72;
      case C.emerald: return !this.obs.drawLocked && this.grave.filter(x => (x.type ?? 0) & 1).length >= 3 ||
        this.grave.some(x => ((x.type ?? 0) & 0x21) === 1) ? 148 : -75;
      case C.granite: return i === 1 ? -70 : !this.obs.drawLocked ? 153 : -70;
    }
    this.fail(`no activation policy for ${code}/${desc}`);
  }

  private genericEffect(c: Card, desc: number) {
    const ctx = {
      hasFoeFaceUpMonster: this.foeMonsters.some(face), hasFoeAnyCard: !!this.foes.length,
      foeGyLength: this.zone(1, LOC.GY).length,
    };
    const guarded = guardGenericEffectYn(c.code, desc, ctx);
    if (guarded !== undefined) return guarded;
    if (c.code === 58071334 || c.code === 34001672 && desc === 34001672 * 16 + 1)
      return ctx.hasFoeFaceUpMonster;
    if (c.code === 29301450 && (desc === 29301450 * 16 || desc === 0))
      return !this.directLethal() && (ctx.hasFoeAnyCard || ctx.foeGyLength > 0);
    return undefined;
  }

  private foreignEffect(c: Card, desc: number) {
    if (c.controller !== 0 || disabled(c)) return -80;
    const general = this.genericEffect(c, desc);
    if (general !== undefined) return general ? 120 : -80;
    // System description 221 is the native delayed trigger prompt. Lovely's
    // only trigger destroys an opposing card after our Normal Trap resolves.
    if (c.code === LOVELY_LABRYNTH) {
      if (desc === 221 || indexOf(c.code, desc) === 1) return this.foes.length ||
        (this.state.counts?.[1]?.[LOC.HAND] ?? 0) > 0 ? 168 : -80;
      if (indexOf(c.code, desc) === 0)
        return this.zone(0, LOC.GY).some(x => x.type === 4 && SETTABLE.has(x.code)) ? 134 : -80;
    }
    return -80;
  }

  private isSpellEffect(link: PublicEffect) {
    const type = PRINTED[link.card]?.[0] ?? this.linkSource(link)?.type;
    return type === undefined ? link.location === LOC.SZ : !!(type & 2);
  }

  private isMonsterEffect(link: PublicEffect) {
    return !!((PRINTED[link.card]?.[0] ?? this.linkSource(link)?.type ?? 0) & 1) ||
      [LOC.MZ, LOC.HAND, LOC.GY, LOC.BANISHED, LOC.EXTRA].some(x => x === link.location) &&
      !((PRINTED[link.card]?.[0] ?? this.linkSource(link)?.type ?? 0) & 6);
  }

  private boostValue(c: Card, power: number, negate = false) {
    if (power <= attack(c) || c.position === POS.DEFENSE || negate && this.interaction(c) >= 75) return -90;
    if (!this.foeMonsters.length) return this.canAttackDirect(c) && power >= this.state.lp[1] ? 270 : -55;
    const result = Math.max(-Infinity, ...this.foeMonsters.filter(x => !this.reflect(x)).map(x => {
      const required = (x.position ?? POS.ATTACK) & POS.DEFENSE ? x.defense ?? 0 : attack(x);
      if ((x.position ?? POS.ATTACK) & POS.ATTACK && power - required >= this.state.lp[1]) return 250;
      return attack(c) <= required && required < power ? 120 + required / 100 : -60;
    }));
    return result;
  }

  private barrierReload() {
    return this.grave.some(c => UTOPIA.has(c.code) || FUTURE.has(c.code)) &&
      this.board.some(c => xyz(c) && [C.dragonar, C.photonLord, C.giantHand, C.zeus,
        C.detonator, C.dracoFuture, C.rafflesia].some(code => code === c.code) && this.feedValue(c) > 65);
  }

  private feedValue(c: Card) {
    const n = materialCount(c);
    switch (c.code) {
      case C.dragonar: return this.dragonTargets().length && n === 1 ? 200 : n === 0 ? 90 : 51;
      case C.photonLord: return n === 0 ? 189 : 57;
      case C.giantHand: case C.zeus: return n === 1 ? 160 : n === 0 ? 84 : 65;
      case C.detonator: return n <= 2 ? 145 - n * 12 : 80;
      case C.dracoFuture: case C.rafflesia: return n === 0 ? 152 : 62;
      case C.hopeHarbinger: return 55;
      default: return 36;
    }
  }

  private canPay(source: Card, field = false) {
    return [...this.hand, ...(field ? [...this.backrow, ...this.board] : [])]
      .some(x => !sameSlot(x, source) && this.costValue(x, source.code) > -70);
  }

  private costValue(c: Card, source: number) {
    if (c.controller !== 0) return -Infinity;
    const guarded = guardBossCostScore(c, source, boss);
    if (guarded !== undefined) return guarded;
    if (c.code === C.doubleChance && this.hasExtra(C.double)) return source === C.seventh ? 240 : -135;
    if (c.code === C.rankUp && this.hasExtra(C.dragonar) && !this.obs.rankFourOnly) return -120;
    if (c.code === C.gravedigger && source !== C.rafflesia && c.location !== LOC.DECK) return 81;
    if (c.location === LOC.HAND && this.hand.filter(x => x.code === c.code).length > 1)
      return GENERIC_HANDTRAPS.has(c.code) ? 119 : 146;
    if (source !== C.seventh && (c.code === C.dwarf || c.code === C.lizard)) return 171;
    if (c.code === C.rising && xyz(c)) return this.obs.properXyz.has(c.code) ? 143 : 110;
    if (c.code === C.aggregator && this.foes.some(face)) return 182;
    if (source === C.ext && c.location === LOC.EXTRA) {
      if (c.code === C.aggregator) return 200;
      if (c.code === C.twins && this.grave.filter(x => xyz(x) && x.rank === 4).length >= 2) return 190;
      if (c.code === C.emerald || c.code === C.dugares) return 130;
      if (c.code === C.masquerade && this.inDeck(C.seventh)) return 28;
      return 94 - (boss(c) ? 60 : 0);
    }
    if (source === C.zeus && c.location === LOC.DECK)
      return c.code === C.doubleChance && !this.hasExtra(C.double) ? 156 : RYZEAL.has(c.code) || family(c) ? 31 : 83;
    if (c.location === LOC.MZ || c.location === LOC.SZ) return 42 - this.interaction(c) - attack(c) / 90;
    if (SETTABLE.has(c.code)) return this.state.turn === 1 ? -10 : 39;
    if (GENERIC_HANDTRAPS.has(c.code) || c.code === C.skullMeister) return this.state.turn === 1 ? 54 : 94;
    return 107 - this.searchValue(c, source) / 2;
  }

  private searchValue(c: Card, source: number) {
    const own = c.controller === 0;
    if (!own) return -Infinity;
    const held = this.has(this.hand, c.code);
    const board4 = this.board.some(x => x.level === 4 && face(x));
    const hasOnomat = this.board.some(x => family(x) && face(x));
    const duplicate = held ? 67 : 0;
    const used = (index: number) => this.obs.usedEffect(c.code, index);
    switch (c.code) {
      case C.dododoWarrior: return (used(0) ? 76 : this.inDeck(C.dwarf) ? 165 : 145) - duplicate;
      case C.goblindbergh: return (this.obs.normalUsed ? 62 : this.inDeck(C.dwarf) || this.inDeck(C.lizard) ? 157 : 128) - duplicate;
      case C.coat: {
        const revive = this.grave.some(x => family(x) & 12);
        const field = this.board.some(x => x.code !== c.code && face(x) && (family(x) & 3));
        return (revive && field && !used(0) && !used(1) ? 183 : revive || field ? 130 : 103) - duplicate;
      }
      case C.dwarf:
        return (this.hand.some(x => family(x) & 3) && !this.obs.normalUsed ? 133 : 95) - duplicate;
      case C.lizard:
        return (source === C.goblindbergh ? 151 : hasOnomat && !used(0) ? 172 : 119) - duplicate;
      case C.gagagaMagic:
        return (used(0) ? 70 : this.grave.some(family) ? 176 : this.hand.some(family) ? 134 : 91) - duplicate;
      case C.goGoGoKnight:
        return (used(0) ? 69 : this.hasExtra(C.gagagagaGirl) || this.hasExtra(C.gagagagaMagician) ?
          this.hand.some(x => x.code !== c.code && (family(x) & 2)) ? 170 : 139 : 95) - duplicate;
      case C.zubabaKnight:
        return (used(0) ? 78 : this.inDeck(C.coat) && (!this.obs.normalUsed || this.has(this.hand, C.goGoGoKnight)) ? 147 : 105) - duplicate;
      case C.utopicOnomat:
        return (this.obs.normalUsed ? 87 : this.hand.filter(x => family(x) && x.code !== c.code).length >= 2 ? 168 : 128) - duplicate;
      case C.ascended:
        return (this.hasExtra(C.dragonar) && this.inDeck(C.rankUp) && !this.obs.rankFourOnly ?
          this.board.length + this.backrow.length === 0 ? 174 : source === C.sage ? 194 : 118 : 76) - duplicate;
      case C.pegasus: return this.board.some(x => UTOPIA.has(x.code)) ? 225 : 65;
      case C.astralHope: return (this.board.some(xyz) || this.foeMonsters.some(xyz) ? 162 : 102) - duplicate;
      case C.rankUp: return this.hasExtra(C.dragonar) && !this.obs.rankFourOnly ? 249 - duplicate * 3 : 35;
      case C.doubleChance: return source === C.double ? 255 : 37;
      case C.barrier:
        return this.has(this.backrow, C.barrier) || held ? 58 :
          this.board.some(xyz) ? this.followupBodies() === 0 || this.obs.drawTaxes.size ? 204 : 163 : 115;
      case C.protection: return this.board.some(x => NUMBERS.has(x.code)) ? 153 - duplicate : 81;
      case C.judgment: return 126 - duplicate;
      case C.imperm: return (this.canBattle && this.foeMonsters.some(x => this.negateTarget(x) >= 85) ? 172 : 120) - duplicate;
      case C.pairing: return (this.hand.length >= 2 && this.grave.filter(family).length < 3 ? 161 : 118) - duplicate;
      case C.pickup: return this.inDeck(C.pairing) && !this.has(this.backrow, c.code) ? 139 - duplicate : 54;
      case C.tactics: return board4 && this.hasExtra(C.utopia) && this.hasExtra(C.dragonar) ? 150 - duplicate : 90;
      case C.ext: return (!this.has(this.board, c.code) && !this.obs.rankFourOnly ? 156 : 148) - duplicate;
      case C.ice: return (!this.obs.normalUsed ? 186 : source === C.duo ? 113 : 137) - duplicate;
      case C.sword: return (source === C.ice || source === C.ext ? 181 : 157) - duplicate;
      case C.node: return (this.grave.some(x => RYZEAL.has(x.code) && x.code !== C.node) ? 174 : 131) - duplicate;
      case C.star: return (this.inDeck(C.cross) && !this.has(this.backrow, C.cross) && !this.has(this.hand, C.cross) ? 190 : 116) - duplicate;
      case C.cross: return this.has(this.backrow, C.cross) || held ? 35 : source === C.duo ? 240 :
        this.board.some(x => RYZEAL_XYZ.has(x.code)) ? 209 : 142;
      case C.gravedigger: return source === C.rafflesia ? 235 : 100;
      case C.nibiru: return (this.state.turn === 1 ? 144 : 113) - duplicate;
      case C.ash: case C.fuwalos: case C.purulia: case C.veiler: case C.ogre: case C.droll: case C.skullMeister:
        return 100 - duplicate;
      case C.rota: case C.bonfire: case C.seventh: return 148 - duplicate;
      case C.crossout: case C.called: case C.talents: return 113 - duplicate;
    }
    return (family(c) ? 100 : 60) - duplicate;
  }

  private pairingValue(cards: readonly Card[]) {
    if (!groupFits(cards)) return -Infinity;
    const has = (code: number) => this.has(cards, code) || this.has(this.hand, code);
    const warrior = has(C.dododoWarrior) && !this.obs.usedEffect(C.dododoWarrior, 0);
    const haveNormal = !this.obs.normalUsed;
    let score = cards.reduce((total, c) => total + this.searchValue(c, C.pairing), 0);
    if (haveNormal && has(C.goblindbergh) && warrior) score += 72;
    if (!haveNormal && warrior && has(C.lizard)) score += 85;
    if (has(C.goGoGoKnight) && (has(C.coat) || has(C.zubabaKnight) || has(C.gagagaMagic))) score += 38;
    if (has(C.dwarf) && (has(C.coat) || has(C.goGoGoKnight) || has(C.utopicOnomat))) score += 26;
    if (has(C.gagagaMagic) && (has(C.dododoWarrior) || has(C.goblindbergh) || this.grave.some(family))) score += 27;
    return score;
  }

  private reviveValue(c: Card, source: number) {
    if (c.controller !== 0) return -Infinity;
    if (source === C.gagagaMagic) {
      const inherited = [C.goblindbergh, C.dododoWarrior, C.goGoGoKnight, C.zubabaKnight].some(x => x === c.code) ? 34 : 0;
      return 110 + inherited + (c.location === LOC.GY ? 30 : 0) - Number(c.code === C.coat && !this.obs.usedEffect(c.code, 1)) * 20;
    }
    if (source === C.ice && c.location === LOC.DECK) {
      if (this.inDeck(C.ext) && c.code === C.sword) return 205;
      if (c.code === C.ext) return 190;
      if (c.code === C.star && this.inDeck(C.cross)) return 197;
    }
    if (source === C.sage) return c.code === C.pegasus && this.board.some(x => UTOPIA.has(x.code)) ? 227 : this.searchValue(c, source);
    if (source === C.goblindbergh) return (c.code === C.dwarf ? 185 : c.code === C.lizard ? 151 : this.searchValue(c, source)) +
      Number(c.location !== LOC.HAND) * 15;
    if (xyz(c)) {
      const proper = Number(this.obs.properXyz.has(c.code)) * 18;
      if (source === C.gagagagaMagician) return 110 + proper + (c.rank === 4 && !NUMBERS.has(c.code) ? 78 : 0) - this.interaction(c) / 4;
      if (c.code === C.detonator) return 224 + proper;
      if (c.code === C.dragonar) return 202 + proper;
      if (c.code === C.hopeHarbinger) return 188 + proper;
      return 100 + proper + this.interaction(c);
    }
    if (c.code === C.zubabaKnight && !this.obs.usedEffect(c.code, 0) && this.inDeck(C.coat)) return 191;
    if (c.code === C.dwarf && !this.obs.usedEffect(c.code, 0) && this.hand.some(x => family(x) & 3)) return 170;
    return 108 + this.searchValue(c, source) / 4;
  }

  private detachValue(c: Card, effectPayment = false) {
    const offsets: Readonly<Record<number, number>> = {
      [C.dododoWarrior]: 1, [C.goblindbergh]: 1, [C.goGoGoKnight]: 1, [C.zubabaKnight]: 1,
    };
    if (!effectPayment && offsets[c.code] !== undefined && !this.obs.drawLocked && !this.obs.usedEffect(c.code, offsets[c.code]))
      return 175 + Number(c.code === C.goblindbergh) * 12;
    if (c.code === C.dwarf && !this.obs.usedEffect(c.code, 1)) return 168;
    if (c.code === C.lizard && !this.obs.usedEffect(c.code, 0)) return 165;
    if (c.code === C.aggregator && this.foes.some(face)) return 188;
    if (c.code === C.twins && this.grave.filter(x => xyz(x) && (x.rank ?? Infinity) <= 4).length >= 2)
      return 191;
    if (c.code === C.rankUp && !this.obs.usedEffect(c.code, 1)) return 156;
    if (c.code === C.gagagagaGirl) return 42;
    if (c.code === C.utopia && this.obs.intent?.card.code === C.lightning) return 30;
    return 90;
  }

  private detachHost(c: Card) {
    const cost = this.interaction(c);
    const n = materialCount(c);
    if (!n) return -95;
    if (c.code === C.duo && n >= 2) return 208;
    if (c.code === C.dragonar && n <= 3 || c.code === C.giantHand && n <= 2 ||
        c.code === C.zeus && n <= 3 || c.code === C.photonLord && n === 1) return -65;
    return 110 + n * 9 - cost / 2;
  }

  private source() {
    const desc = this.p.description ?? 0;
    const intent = this.obs.intent;
    const link = this.obs.solving;
    const explicit = resolvePromptCardCode(this.p);
    const described = Math.floor(desc / 16);
    const describedSource = known(described) || this.p.opcode === 13 &&
      (described >= 10000 || this.cards.some(c => c.controller === 0 && c.code === described));
    const code = explicit || (describedSource ? described : 0) || link?.code || intent?.card.code ||
      this.obs.hintEffect || this.obs.hintCard || this.obs.chain.at(-1)?.code || 0;
    const ownDesc = desc || (link?.code === code ? link.desc : 0) ||
      (intent?.card.code === code ? intent.desc : 0) || 0;
    return { code, index: indexOf(code, ownDesc), summon: !link && intent?.action === 'special' && xyz(intent.card) };
  }

  private hint() { return typeof this.p.hint === 'number' && this.p.hint > 0 ? this.p.hint : this.obs.hint; }

  private scoreChoice(choice: Choice) {
    const a = action(choice, this.commandOpcode);
    if (!a) this.fail(`unsupported command value ${choice.value}`);
    const c = choice.card && this.detail(choice.card);
    if (a === 'pass') return 0;
    if (a === 'end') return 63;
    if (a === 'main2') return 68;
    if (a === 'shuffle') return -Infinity;
    if (a === 'battle') {
      if (!this.canBattle || this.state.phase !== MAIN1) return -Infinity;
      if (this.directLethal()) return 301;
      return this.board.some(c => (c.position ?? POS.ATTACK) === POS.ATTACK && this.attacks(c) > 0) ?
        (this.obs.doubled.size ? 153 : 75) : -45;
    }
    if (!c) this.fail(`missing card for ${a}`);
    if (a === 'attack') return this.attacks(c, c.direct);
    if (a === 'normal') return this.taxScore(this.normal(c), this.obs.drawCost([LOC.HAND], true));
    if (a === 'special') {
      const score = this.special(c);
      const payoff = c.location === LOC.EXTRA && [C.rafflesia, C.detonator, C.dracoFuture, C.utopicZexal,
        C.dragonar, C.photonLord, C.hopeHarbinger, C.duo].some(x => x === c.code);
      return this.taxScore(score, this.obs.drawCost([c.location]), payoff, c.code === C.double && this.doubleOtk());
    }
    if (a === 'activate') return this.response(c, description(choice));
    if (a === 'setSpell') {
      if (!SETTABLE.has(c.code) || this.has(this.backrow, c.code) || !this.unblockedSpell(c)) return -80;
      if (c.code === C.barrier) return this.board.some(xyz) ? 99 : 57;
      if (c.code === C.protection) return this.board.some(x => NUMBERS.has(x.code)) ? 97 : 57;
      if (c.code === C.imperm && !this.board.length && !this.backrow.length) return 52;
      if (!this.board.length && !this.backrow.length && (this.has(this.hand, C.fuwalos) || this.has(this.hand, C.purulia))) return 55;
      return 86;
    }
    if (a === 'setMonster') return -70;
    if (a === 'flip') return family(c) || RYZEAL.has(c.code) ? 97 : -70;
    return this.canBattle && c.position === POS.DEFENSE && this.attacks(c) > 0 ? 114 : -70;
  }

  private command() {
    const chainPrompt = this.p.opcode === 16 || this.p.opcode === 13;
    const forced = chainPrompt && (this.p.forced || this.choices.some(x => x.card?.forced) ||
      this.p.opcode === 13 && !this.p.cancelable && this.choices.every(x => x.card));
    const mandatory = this.choices.filter(x => x.card?.forced);
    const scored = sorted(forced && mandatory.length ? mandatory : this.choices, c => this.scoreChoice(c));
    let chosen = scored.find(x => forced || x.score >= 0)?.card;
    if (!chosen && chainPrompt && this.p.cancelable) return this.emit({ cancel: true }, '略过无益的可选连锁');
    const forcedAttack = this.commandOpcode === 10 && !this.choices.some(c => ['end', 'main2'].includes(action(c, 10) ?? ''));
    if (!chosen && forcedAttack) chosen = sorted(this.choices.filter(c => action(c, 10) === 'attack' && c.card),
      c => this.leastBadAttack(this.detail(c.card!), this.foeMonsters))[0]?.card;
    if (!chosen && this.commandOpcode === 11) chosen = this.choices.find(c => action(c, 11) === 'battle');
    if (!chosen) this.fail('no legal native command supported by this position');
    const act = action(chosen, this.commandOpcode)!;
    if (!chainPrompt) {
      this.obs.intent = undefined;
      this.obs.hint = this.obs.hintCard = this.obs.hintEffect = 0;
    }
    if (chosen.card && act !== 'position') {
      this.obs.intent = { action: act, card: this.detail(chosen.card), desc: description(chosen) };
      if (act === 'attack') {
        if (!this.obs.doubleRetry || !this.obs.attack || !sameSlot(this.obs.attack.attacker, chosen.card)) {
          this.obs.doubleRetry = false;
          this.obs.attack = { attacker: chosen.card };
        }
        this.obs.attackRequired = forcedAttack;
      }
    }
    const reasons: Record<Action, string> = {
      normal: '通常召唤启动或补齐超量素材', special: '执行当前可成立的特召路线',
      flip: '翻开可用于展开的怪兽', position: '切换到可获利的表示形式',
      activate: forced ? '处理原核强制触发' : '发动符合当前窗口的效果', attack: '选择有收益的攻击',
      battle: '进入有收益的战斗阶段', main2: '转入主要阶段二', end: '保留现有终场并结束回合',
      pass: '保留连锁资源', shuffle: '按原核菜单洗切手牌',
      setMonster: '保留盖放怪兽', setSpell: '盖放可用阻抗',
    };
    return this.emit({ value: chosen.value }, forcedAttack && scored.every(x => x.score < 0) ?
      '原核要求攻击，选择损失最低的攻击者' : reasons[act], chosen.card?.code);
  }

  private leastBadAttack(c: Card, targets: readonly Card[]) {
    return Math.max(-20000, ...targets.map(x => this.reflect(x) ? -10000 - attack(c) :
      Math.min(attack(c) - ((x.position ?? 1) & POS.DEFENSE ? x.defense ?? 0 : attack(x)), 0)));
  }

  private fail(reason: string): never {
    throw new Error(`UtopiaPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.state.turn}, phase=${this.state.phase})`);
  }

  private emit(answer: Decision['answer'], reason: string, code?: number): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  private selectionValue(c: Card, source: number, index: number, hint: number) {
    const enemy = c.controller === 1;
    const link = this.respondingTo(source);
    if (hint === H.detach || hint === H.detachFrom || !!(c.location & LOC.OVERLAY))
      return c.location === LOC.MZ ? this.detachHost(c) : this.detachValue(c);
    if (!known(source) && hint === H.banish) {
      if (!enemy) return -200 - this.interaction(c) - attack(c) / 50;
      return c.location === LOC.GY ? publicGraveRemovalValue(c, this.context) : this.removal(c, 'banish');
    }
    if (source === C.pairing) return c.location === LOC.DECK ? this.searchValue(c, source) : this.costValue(c, source);
    if (source === C.dododoWarrior && c.location === LOC.DECK && (hint === H.grave || index === 0))
      return c.code === C.dwarf ? 270 : c.code === C.lizard ? 249 : 75;
    if (source === C.seventh) {
      if (c.location === LOC.EXTRA) return c.code === C.masquerade ? 240 : 56;
      if (c.location === LOC.HAND) return this.costValue(c, source);
      return this.searchValue(c, source);
    }
    if (source === C.rankUp) {
      if (c.location === LOC.EXTRA) return c.code === C.dragonar && this.xyzLegal(c) ? 250 : -90;
      return c.code === C.double ? 140 + materialCount(c) * 18 : 112 + materialCount(c) * 19 + this.feedValue(c) / 3;
    }
    if (source === C.dragonar && c.location === LOC.EXTRA) return this.dragonTarget(c);
    if (source === C.double && c.location === LOC.EXTRA) {
      if (!this.xyzLegal(c)) return -Infinity;
      if (c.code === C.utopia && (this.doubleOtk() || this.doubleBreakthrough() ||
          this.foeMonsters.some(x => face(x) && ((x.position ?? 1) & POS.ATTACK) && !this.reflect(x) &&
            10000 - attack(x) >= this.state.lp[1]))) return 282;
      if (c.code === C.dragonar && (!this.canBattle || !this.foeMonsters.some(x => this.battleTarget({ ...c, attack: 6000 }, x) > 0) ||
          !this.foeMonsters.length)) return 264;
      if (c.code === C.dragonar) return 200;
      if (c.code === C.utopia && this.canBattle) return 224;
      if (c.code === C.lightbringer) return 181;
      return this.extraScore(c);
    }
    if (source === C.barrier) {
      if (hint === H.destroy || index === 0 && (enemy || c.location === LOC.SZ))
        return enemy ? 100 + this.removal(c, 'destroy', false) : -1000 - this.interaction(c);
      if (c.location === LOC.MZ) return this.feedValue(c);
      return 175 - this.interaction(c) - Number(c.code === C.dragonar && this.hasExtra(C.rising)) * 50;
    }
    if (source === C.zeus && index === 2) return this.costValue(c, source);
    if (source === C.talents) {
      if (c.location === LOC.HAND && enemy) {
        const revealed = this.obs.talentsHand.get(c.sequence);
        return this.searchValue(facts({ ...c, controller: 0, code: revealed ?? c.code }), source);
      }
      return enemy ? this.removal(c, 'return', false) + attack(c) / 45 : -200 - this.interaction(c);
    }
    if (source === C.called || source === C.crossout) {
      return (c.code === link?.card ? 260 : 0) + (enemy ? publicGraveRemovalValue(c, this.context) : 0);
    }
    if (source === C.rafflesia && c.location === LOC.DECK) return c.code === C.gravedigger ? 270 : 50;
    if (source === C.imperm || source === C.veiler || source === C.giantHand ||
        source === C.aggregator && (index === 2 || hint === H.negate)) {
      return enemy ? (c.location === LOC.MZ ? this.negateTarget(c, link) : this.removal(c, 'send')) : -160 - this.interaction(c);
    }
    if (source === C.utopicZexal) return enemy ? this.removal(c, 'return', false) + attack(c) / 32 : -150;
    if (source === C.lightbringer && c.location === LOC.MZ) return enemy ? -150 : this.protectionTarget(c);
    if (source === C.pegasus && c.location === LOC.MZ)
      return enemy ? -150 : this.interaction(c) + (c.code === C.dragonar ? 110 : 0) + attack(c) / 100;
    if (source === C.doubleChance)
      return !enemy && this.obs.attack && sameSlot(c, this.obs.attack.attacker) ? 270 : -150;
    if (source === C.hopeHarbinger && index === 2) return enemy ? -100 : attack(c) / 45 + this.interaction(c) / 5;
    if (source === C.pickup && c.location === LOC.MZ) return c.level === 4 ? 248 : 48;
    if (source === C.goGoGoKnight && c.location === LOC.EXTRA) return c.code === C.gagagagaGirl ? 219 : 180;
    if (source === C.goGoGoKnight && (hint === H.position || c.location === LOC.MZ))
      return enemy ? this.positionGain(c) : -70 - this.interaction(c);
    if (source === C.gagagaMagic && c.location === LOC.EXTRA) return this.extraScore(c);
    if (source === C.gagagagaMagician && (index === 1 || c.location === LOC.MZ)) return this.boostValue(c, 4000, true);
    if (source === C.dugares && c.location === LOC.MZ) return this.boostValue(c, attack(c) * 2);
    if (source === C.dugares && c.location === LOC.GY) return this.dugaresRevival(c);
    if (source === C.aggregator && c.location === LOC.EXTRA)
      return c.code === C.twins && this.grave.filter(x => xyz(x) && x.rank === 4).length >= 2 ? 259 : this.costValue(c, C.ext);
    if (source === C.detonator || source === C.duo || source === C.aggregator) {
      if (c.location === LOC.GY && !enemy && (hint === H.material || index === 0 || index === 1 && source === C.aggregator))
        return 168 + this.detachValue(c) / 6 - Number(this.canReviveXyz(c)) * 60 -
          Number((c.code === C.lizard || c.code === C.dwarf) && !this.obs.usedEffect(c.code, 0)) * 65;
    }
    if (hint === H.destroy || source === C.tornado || source === C.castel || source === C.detonator) {
      const targeted = source !== C.barrier && source !== C.zubabaKnight;
      if (enemy) {
        if (source === C.detonator) return this.detonatorTarget(c, link);
        const alreadyTargeted = this.chains.some(e => e.owner === 0 && e.card === source && e.targets?.some(t => sameSlot(t, c)));
        const threat = !!link && sameSlot(c, { controller: 1, location: link.location, sequence: link.sequence ?? -1 }) &&
          assessPublicEffect(link, this.context).removalStops;
        return this.removal(c, source === C.castel ? 'return' : 'destroy', targeted) + Number(threat) * 65 -
          Number(alreadyTargeted) * 160 + Number(this.reflect(c)) * 38;
      }
      return -90 - this.interaction(c) - attack(c) / 75;
    }
    if (hint === H.release || hint === H.discard || hint === H.grave && ![C.rafflesia, C.aggregator].some(x => x === source))
      return this.costValue(c, source);
    if (hint === H.set && source === C.star) return c.code === C.cross ? 250 : 75;
    if (hint === H.deck && c.location === LOC.GY) {
      if (source === C.lizard) return xyz(c) ? 120 + this.extraScore({ ...c, location: LOC.EXTRA }) / 4 : -50;
      if (source === C.emerald || source === C.cross)
        return 90 + Number(xyz(c)) * 35 - Number((c.code === C.lizard || c.code === C.dwarf) && !this.obs.usedEffect(c.code, 0)) * 60;
    }
    if (hint === H.summon || c.location === LOC.GY || source === C.gagagaMagic || source === C.utopicOnomat ||
        source === C.dwarf && c.location === LOC.HAND || source === C.node && c.location !== LOC.DECK)
      return this.reviveValue(c, source);
    if (c.location === LOC.DECK || hint === H.hand) return this.searchValue(c, source);
    if (source === C.zeus) return this.costValue(c, source);
    if (enemy) return this.removal(c, 'return');
    return -50 - this.interaction(c);
  }

  private positionGain(c: Card) {
    if ((c.type ?? 0) & 0x4000000 || this.reflect(c)) return -75;
    if ((c.position ?? POS.ATTACK) & 12 && this.canBattle) {
      const attackPosition = { ...c, position: POS.ATTACK };
      const doubleLive = !this.obs.drawLocked && this.inDeck(C.doubleChance) && this.hasExtra(C.utopia) &&
        (this.has(this.board, C.double) || this.hasExtra(C.double) &&
          this.board.filter(x => x.level === 4 && face(x)).length + this.followupBodies() >= 2);
      if (doubleLive && face(c) && 10000 - attack(c) >= this.state.lp[1]) return 305;
      const power = Math.max(0, ...this.board.filter(x => x.position !== POS.DEFENSE).map(x => this.attackPower(x)));
      if (power > attack(c) && (power <= (c.defense ?? 0) || power - attack(c) >= this.state.lp[1]))
        return this.battleTarget({ ...c, controller: 0, attack: power }, attackPosition);
    }
    return this.ownTurn ? -20 : attack(c) / 17;
  }

  private selection() {
    const { code, index, summon } = this.source();
    const hint = this.hint(), op = this.p.opcode;
    if (!this.p.cards) this.fail('card selection without candidates');
    const cards = this.p.cards.map(c => this.detail(c));
    const selected = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1, max = this.p.max ?? min;
    if (!integer(min, 0, 255) || !integer(max, 0, 255) || min > max && op !== 20) this.fail('invalid selection bounds');
    if (op === 15 && this.battle && (hint === H.attack || this.obs.intent?.action === 'attack') &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.obs.chain.length, min, max, cards)) {
      const attacker = this.obs.attack && this.nearby(this.obs.attack.attacker) || this.obs.intent?.card;
      if (!attacker || attacker.location !== LOC.MZ) this.fail('battle target without attacker');
      const scored = sorted(cards, c => attacker.code === C.utopia && materialCount(attacker) &&
        this.profitableDoubleStrike(attacker, [c]) ? 170 + this.battleTarget(attacker, c, attack(attacker) * 2) :
        this.battleTarget(attacker, c));
      const safe = scored.find(x => x.score > 0);
      if (safe) {
        this.obs.attack = { attacker, target: safe.card };
        return this.emit({ indices: [safe.index] }, '选择可安全攻击的目标', safe.card.code);
      }
      if (this.p.cancelable && !this.obs.attackRequired) {
        this.obs.deniedAttacks.add(attacker.sequence);
        return this.emit({ cancel: true }, '退出没有安全对象的攻击', attacker.code);
      }
      const best = sorted(cards, c => this.leastBadAttack(attacker, [c]))[0];
      this.obs.attack = { attacker, target: best.card };
      return this.emit({ indices: [best.index] }, '原核要求攻击，选择损失最低的对象', best.card.code);
    }

    const pool = cards.concat(selected);
    const ownMaterials = pool.every(c => c.controller === 0 && c.location === LOC.MZ);
    const opposingSource = this.obs.solving?.controller === 1 && this.obs.solving.code === code ||
      !this.obs.solving && this.obs.chain.at(-1)?.controller === 1 && this.obs.chain.at(-1)?.code === code;
    // Continuous replacements and rule actions inherit another effect's source or no source.
    const detach = hint === H.detach || hint === H.detachFrom ||
      pool.length > 0 && pool.every(c => !!(c.location & LOC.OVERLAY));
    const discardLimit = hint === H.discard && (code === 0 || this.state.phase === END && !this.obs.solving) &&
      pool.every(c => c.controller === 0 && c.location === LOC.HAND);
    const giveControl = hint === H.control && ownMaterials && (code === CREATURE_SWAP || opposingSource || !known(code));
    const passive = detach || discardLimit || giveControl;
    const material = !passive && (hint === H.material && ownMaterials || summon && ownMaterials && !hint ||
      isMaterialSelectionPrompt(op, code, cards, EFFECT_SOURCES, new Set()) && (op === 20 || ownMaterials && code === 0));
    const resistForcedLoss = opposingSource && pool.every(c => c.controller === 0) &&
      [H.release, H.discard, H.destroy, H.banish, H.grave, H.deck, H.target, H.operate].some(value => hint === value);
    const owningLink = this.obs.solving ?? this.obs.chain.at(-1);
    const foreignEffect = !known(code) && (code === LOVELY_LABRYNTH || owningLink?.controller === 0 &&
      owningLink.code === code || this.obs.intent?.action === 'activate' && this.obs.intent.card.code === code);
    if (!material && !known(code) && !passive && !resistForcedLoss && !foreignEffect)
      this.fail(`unknown selection source ${code}, hint=${hint}`);
    const group = !passive && (code === C.pairing && pool.every(c => c.location === LOC.DECK) || code === C.utopicOnomat);
    const unique = !passive && code === C.duo && hint === H.hand;
    const dual = !passive && code === C.twins && (hint === H.operate || op === 26 && pool.every(c => c.location === LOC.GY));
    const fits = (pool: readonly Card[]) =>
      (!group || groupFits(pool) && (code !== C.utopicOnomat || !this.has(pool, C.utopicOnomat))) &&
      (!unique || new Set(pool.map(c => c.code)).size === pool.length);
    const effectPayment = hint === H.detachFrom || !!this.obs.solving || !known(code);
    const score = (c: Card) => detach ?
      (c.controller !== 0 ? -Infinity : c.location === LOC.MZ ? this.detachHost(c) : this.detachValue(c, effectPayment)) :
      giveControl ? -this.interaction(c) - attack(c) / 40 - materialCount(c) * 8 :
      discardLimit ? this.costValue(c, 0) : material ? this.materialValue(c, code) :
      resistForcedLoss ? this.costValue(c, code) :
      group && code === C.pairing ? this.pairingValue([...selected, c]) :
      dual ? this.reviveValue(c, code) : this.selectionValue(c, code, index, hint);
    const ranked = sorted(cards, c => {
      const value = score(c);
      return Number.isFinite(value) ? value : -Infinity;
    }).filter(x => fits([...selected, x.card]));
    const candidates = ranked.filter(x => Number.isFinite(x.score));
    const extraDetonatorMaterial = material && code === C.detonator && max >= 3 &&
      pool.filter(c => RYZEAL.has(c.code)).length >= 3 &&
      (this.board.filter(c => c.level === 4 && face(c)).length !== 4 ||
        !this.hasExtra(C.rafflesia) || !this.inDeck(C.gravedigger));

    if (op === 26) {
      const alembert = material && code === C.alembert && !this.obs.drawLocked;
      const desired = alembert ? (this.inDeck(C.barrier) && !this.has(this.hand, C.barrier) &&
        !this.has(this.backrow, C.barrier) ? 4 : 3) : extraDetonatorMaterial ? Math.max(3, min) : min;
      const optionalMore = (group || code === C.lizard && index === 1 || code === C.aggregator && index === 1) &&
        (candidates[0]?.score ?? -Infinity) > 25;
      const pairDone = dual && shouldStopPairedUnselect(selected, cards, boss);
      if (this.p.finishable && (pairDone || selected.length >= max && max > 0 ||
          selected.length >= desired && !optionalMore || !candidates.length))
        return this.emit({ cancel: true }, '确认原核允许的已选组合', code);
      let pick = candidates[0];
      if (group && code === C.pairing && selected.length === 0) {
        const pairs = this.groups(cards, 2).filter(g => fits(g.map(i => cards[i])));
        const best = sorted(pairs, g => this.pairingValue(g.map(i => cards[i])))[0];
        if (best && (max > 1 || !this.p.finishable)) pick = candidates.find(x => best.card.includes(x.index)) ?? pick;
      }
      if (!pick) this.fail(`incremental selection cannot satisfy source ${code}, hint=${hint}`);
      return this.emit({ indices: [pick.index] }, material ? '逐张选择超量素材' : '逐张选择效果资源', pick.card.code);
    }

    let wanted = min;
    if (extraDetonatorMaterial) wanted = Math.max(3, min);
    if (group || code === C.lizard && index === 1)
      wanted = Math.min(max, Math.max(this.p.cancelable ? 0 : min, candidates.length));
    if (material && code === C.alembert && !this.obs.drawLocked)
      wanted = Math.min(max, Math.max(min, this.inDeck(C.barrier) ? 4 : 3), candidates.length);
    if (op === 20) {
      const groups: number[][] = [];
      for (let n = 1; n <= Math.min(max, cards.length); n++) {
        for (const indices of this.groups(cards, n)) {
          if (indices.reduce((sum, i) => sum + (cards[i].tribute ?? 1), 0) >= min) groups.push(indices);
        }
      }
      const choice = sorted(groups,
        g => g.reduce((sum, i) => sum + this.materialValue(cards[i], code) - 200, 0))[0];
      if (!choice) this.fail('no valid tribute total');
      return this.emit({ indices: choice.card }, '满足原核要求的解放总量', code);
    }
    if (group) {
      for (let n = wanted; n >= min; n--) {
        const groups = this.groups(cards, n).filter(g => fits(g.map(i => cards[i])));
        const best = sorted(groups, g => code === C.pairing ? this.pairingValue(g.map(i => cards[i])) :
          g.reduce((sum, i) => sum + this.reviveValue(cards[i], code), 0))[0];
        if (best) return this.emit({ indices: best.card }, '选择可同时成立的不同拟声字段组合', cards[best.card[0]]?.code);
      }
      this.fail('no distinct Onomat groups satisfy the native selection');
    }
    const picked: typeof candidates = [];
    for (const next of ranked) {
      if (picked.length >= wanted) break;
      if (!Number.isFinite(next.score) && (this.p.cancelable || picked.length >= min)) break;
      if (fits([...picked.map(x => x.card), next.card])) picked.push(next);
    }
    if (picked.length < min && this.p.cancelable) return this.emit({ cancel: true }, '取消无法按计划完成的可选选卡', code);
    if (picked.length < min) this.fail(`selection cannot meet minimum for ${code}, hint=${hint}`);
    const reason = detach ? '取除可消耗的超量素材' : giveControl ? '交出价值最低的己方怪兽' :
      discardLimit ? '弃掉价值最低的超限手牌' : material ? '选取超量素材' : '选取效果目标或费用';
    return this.emit({ indices: picked.map(x => x.index) }, reason, picked[0]?.card.code);
  }

  private groups<T>(cards: readonly T[], size: number) {
    const groups: number[][] = [];
    const walk = (prefix: number[], from: number) => {
      if (prefix.length === size) { groups.push(prefix); return; }
      for (let i = from; i <= cards.length - (size - prefix.length); i++) walk([...prefix, i], i + 1);
    };
    walk([], 0);
    return groups;
  }

  private yesNo() {
    const desc = this.p.description ?? 0;
    const { code, index } = this.source();
    const c = this.p.card ? this.detail(this.p.card) :
      [...this.board, ...this.backrow, ...this.hand, ...this.grave].find(x => x.code === code);
    let yes: boolean;
    if (this.p.opcode === 30 || desc === 30 || desc === 31) {
      const attacker = this.obs.attack && this.nearby(this.obs.attack.attacker);
      yes = !!attacker && (desc === 31 ? this.canAttackDirect(attacker) && attack(attacker) > 0 :
        this.attacks(attacker) > 0);
      if (!yes && attacker && desc !== 31) this.obs.deniedAttacks.add(attacker.sequence);
    } else if (code === C.barrier && index === 2) {
      const expendable = this.board.filter(x => this.detachHost(x) >= 70).reduce((n, x) =>
        n + Math.max(0, materialCount(x) - (boss(x) ? 1 : 0)), 0);
      const countered = this.respondingTo(C.barrier);
      const survivingTargets = this.foes.filter(x => !countered || x.location !== LOC.SZ ||
        x.code !== countered.card || x.sequence !== countered.sequence);
      const ownLink = this.obs.chain.findLast(x => x.code === C.barrier && x.controller === 0);
      yes = (!ownLink || !!countered) && expendable >= 2 && this.bestRemoval('destroy', survivingTargets, false) >= 61;
    } else if (code === C.cross && index === 3) {
      const enemy = this.obs.solving && this.obs.solving.controller === 1 ?
        this.chains.find(x => x.key === String(this.obs.solving?.chainIndex)) : this.opponentLink();
      const fuel = this.board.filter(x => RYZEAL_XYZ.has(x.code) && face(x)).reduce((n, x) => n + materialCount(x), 0);
      yes = !this.obs.crossSpent && !!enemy && fuel > 0 &&
        this.crossNegationValue(enemy) >= (fuel > 1 ? 60 : 84);
      if (yes) this.obs.crossSpent = true;
    } else if (code === C.pegasus && index === 1) {
      yes = (this.obs.solving?.controller === 1 && this.obs.solving.location === LOC.MZ && !this.obs.solving.negated) ||
        this.opponentLink()?.location === LOC.MZ;
    } else if (code === C.pickup && index === 1) {
      yes = !this.obs.drawLocked;
    } else if (code === C.rising && index === 2) {
      yes = !!c?.overlays?.length || !!this.obs.solving?.targets?.some(t => t.location === LOC.GY) ||
        this.board.some(x => NUMBERS.has(x.code) && boss(x) && materialCount(x) < 2);
    } else if (code === C.zeus && index === 0) {
      yes = this.board.some(x => xyz(x) && this.materialValue(x, code) >= 55);
    } else if (code === C.dracoFuture && index === 0) {
      yes = this.has(this.board, C.utopicFuture);
    } else if (code === C.lightning && index === 0 || code === C.utopiaPrime && index === 1) {
      yes = this.board.some(x => UTOPIA.has(x.code) && x.rank === 4);
    } else if (desc === 96 && [C.detonator, C.sage, C.utopicFuture].some(x => x === code)) {
      yes = code !== C.detonator || this.shouldDetonatorReplace(c);
    } else if (code) {
      const offered = c ?? facts({ code, location: LOC.MZ, controller: 0, sequence: 0 });
      if (known(code)) {
        yes = this.genericEffect(offered, desc) ?? (this.response(offered, desc) > 0);
      } else {
        yes = this.foreignEffect(offered, desc) > 0;
        if (this.p.opcode === 13 && (this.p.forced || this.choices.length > 0 && this.choices.every(x => x.value !== 0)))
          yes = true;
        if (this.p.opcode === 13 && this.p.cancelable && !yes)
          return this.emit({ cancel: true }, '略过抢来怪兽的可选效果', code);
      }
      if (yes) this.obs.intent = { card: offered, desc, action: 'activate' };
    } else {
      this.fail(`unrecognized yes/no context ${desc}`);
    }
    return this.emit({ value: Number(yes) }, yes ? '接受当前收益明确的效果或召唤手续' : '保留素材、阻抗或攻击机会', code);
  }

  private option() {
    const { code } = this.source();
    const ids = this.choices.map(c => c.descriptionId ??
      (/^\d+$/.test(c.label) ? artworkDescription(Number(c.label)) : -1));
    const offers = (source: number) => ids.some(desc => indexOf(source, desc) >= 0);
    let order: number[];
    if (offers(C.goGoGoKnight)) {
      const flip = this.foeMonsters.some(x => this.positionGain(x) >= 70);
      const extend = this.board.length < 5 && this.hand.some(x => (family(x) & 2) && x.code !== C.goGoGoKnight);
      order = (flip ? [3, 2, 4] : extend ? [2, 4, 3] : [4, 2, 3]).map(i => id(C.goGoGoKnight, i));
    } else if (offers(C.zubabaKnight)) {
      const destroy = this.obs.drawLocked || this.foeMonsters.some(x => !!((x.position ?? 0) & 12) &&
        (x.level ?? 0) > 0 && x.level! <= 4 && (this.reflect(x) || this.removal(x) >= 95) &&
        this.board.some(y => y !== this.obs.intent?.card && y.level === 4));
      order = (destroy ? [3, 2] : [2, 3]).map(i => id(C.zubabaKnight, i));
    } else if (offers(C.talents)) {
      const steal = this.foeMonsters.some(x => this.removal(x, 'return', false) >= 84 ||
        this.canBattle && attack(x) >= this.state.lp[1]);
      order = (steal ? [1, 0, 2] : this.obs.drawLocked ? [2, 1, 0] : [0, 2, 1]).map(i => id(C.talents, i));
    } else if (offers(C.dugares)) {
      order = sorted([0, 1, 2], index => this.dugaresMode(index)).map(x => id(C.dugares, x.card));
    } else if (offers(C.emerald)) {
      order = (this.obs.drawLocked ? [2, 1] : [1, 2]).map(i => id(C.emerald, i));
    } else if (offers(C.photonLord)) {
      order = [id(C.photonLord, 2), 1190];
    } else if (offers(C.alembert)) {
      order = (this.inDeck(C.barrier) && !this.has(this.hand, C.barrier) &&
        !this.has(this.backrow, C.barrier) ? [2, 1, 0] : [1, 2, 0]).map(i => id(C.alembert, i));
    } else if (offers(C.granite)) {
      order = [id(C.granite, 0), id(C.granite, 1)];
    } else if (offers(C.castel)) {
      order = [id(C.castel, 1), id(C.castel, 0)];
    } else if (offers(LOVELY_LABRYNTH)) {
      order = (this.bestRemoval('destroy', this.foes, false) >= 65 ? [4, 3] : [3, 4]).map(i => id(LOVELY_LABRYNTH, i));
    } else if (code === C.cross && ids.every(x => x === 60 || x === 61)) {
      order = [61, 60];
    } else if (ids.length > 0 && ids.every(x => x === 80 || x === 81)) {
      const wantBattle = this.canBattle && (this.directLethal() ||
        this.board.some(c => (c.position ?? POS.ATTACK) === POS.ATTACK && this.attacks(c) > 0));
      order = wantBattle ? [80, 81] : [81, 80];
    } else if (this.choices.length === 1 && ids[0] > 0) {
      return this.emit({ value: this.choices[0].value }, '提交原核唯一合法的效果选项', code);
    } else {
      this.fail(`unrecognized native option descriptions ${ids.join(',')} from ${code}`);
    }
    const picked = order.map(i => ids.indexOf(i)).find(i => i >= 0);
    if (picked === undefined) this.fail(`none of the supported descriptions are offered: ${ids.join(',')}`);
    return this.emit({ value: this.choices[picked].value }, '选择与当前路线匹配的效果分支', code);
  }

  private position() {
    const { code } = this.source();
    const c = facts({ code, location: LOC.MZ, controller: 0, sequence: -1 });
    const hypothetic = code === C.utopia && this.obs.solving?.code === C.double ? { ...c, attack: 5000 } : c;
    const usefulAttack = this.canBattle && (this.attacks(hypothetic) > 0 ||
      code === C.utopia && this.obs.solving?.code === C.double && this.foeMonsters.some(t => !this.reflect(t)));
    const preferred = usefulAttack ? POS.ATTACK : publicBattlePosition(hypothetic, this.cards, false);
    const value = [preferred, preferred === POS.ATTACK ? POS.DEFENSE : POS.ATTACK, 8, 2]
      .find(p => this.choices.some(c => c.value === p));
    if (value === undefined) this.fail('no valid native position');
    return this.emit({ value }, '选择参战或保护素材的表示形式', code);
  }

  private places() {
    const { code } = this.source();
    const places = this.p.places ?? [];
    const count = Math.max(1, this.p.count ?? 1);
    if (!integer(count, 1, places.length)) this.fail('invalid native placement');
    const values = sorted(places, slot => {
      const backrow = this.foeBackrow.find(c => c.sequence + slot.sequence === 4);
      const column = this.foeMonsters.find(c => c.sequence + slot.sequence === 4 && face(c));
      const imperm = code === C.imperm && (backrow || column) ? 13 : 0;
      return (slot.controller === Number(this.p.opcode === 24) ? 100 : 0) - Math.abs(slot.sequence - 2) +
        (slot.location === LOC.MZ && slot.sequence >= 5 ? -8 : 0) + imperm -
        (slot.location === LOC.SZ && this.obs.impermColumns.has(slot.controller === 0 ? slot.sequence : 4 - slot.sequence) ? 1000 : 0) -
        (slot.location === LOC.SZ && code !== C.imperm && backrow && !face(backrow) ? 16 : 0);
    });
    return this.emit({ indices: values.slice(0, count).map(x => x.index) }, '选择原核允许的区域', code);
  }

  private sum() {
    const target = this.p.target ?? -1, mode = this.p.mode ?? 0;
    const cards = this.p.cards ?? [], mandatory = this.p.mandatory ?? [];
    const min = this.p.min ?? 0, max = Math.min(this.p.max || cards.length, cards.length);
    if (!integer(target) || !integer(mode, 0, 1) || !integer(min, 0, 255) || !integer(max, 0, cards.length))
      this.fail('invalid native sum');
    const weights = (c: Card) => {
      const packed = (c.parameter ?? c.level ?? 0) >>> 0;
      if (packed & 0x80000000) return [packed & 0x7fffffff];
      const low = packed & 0xffff, high = packed >>> 16;
      return high && high !== low ? (low ? [low, high] : [high]) : [low || high];
    };
    const legal = (selected: readonly Card[]) => {
      const all = [...mandatory, ...selected].map(weights);
      if (mode === 1) {
        const largest = all.reduce((n, w) => n + Math.max(...w), 0);
        const smallest = all.reduce((n, w) => n + Math.min(...w), 0);
        return largest >= target && (!all.length || smallest - Math.min(...all.flat()) < target);
      }
      let totals = new Set([0]);
      for (const w of all) totals = new Set([...totals].flatMap(n => w.map(v => n + v)).filter(v => v <= target));
      return totals.has(target);
    };
    const { code } = this.source();
    if (mandatory.length > 0 && legal([]))
      return this.emit({ indices: [] }, '必选素材已满足原核总和要求', code);
    if (min > max) this.fail('invalid native sum');
    for (let count = min; count <= max; count++) {
      const best = sorted(this.groups(cards, count).filter(g => legal(g.map(i => cards[i]))),
        g => g.reduce((n, i) => n + this.materialValue(this.detail(cards[i]), code), 0))[0];
      if (best) return this.emit({ indices: best.card }, '选取满足原核参数的素材组合', code);
    }
    this.fail('no combination satisfies native sum');
  }

  private declareCrossout() {
    if (this.source().code !== C.crossout && this.obs.intent?.card.code !== C.crossout)
      this.fail('unrecognized card declaration source');
    const top = this.respondingTo(C.crossout);
    // Crossout's Lua sends a postfix OR of ISCODE operands generated from
    // the remaining deck. The UI catalogue can omit spells and traps.
    const filters = this.p.filters ?? [];
    const exact = filters.filter((code, index) => integer(code, 1, 0x3fffffff) && filters[index + 1] === OPCODE_ISCODE);
    const remaining = [...new Set([...this.zone(0, LOC.DECK).map(c => c.code), ...this.deck.main])].filter(code => code && this.inDeck(code));
    const catalogue = this.p.announceCards?.map(c => c.code) ?? [];
    const offered = exact.length ? remaining.filter(code => exact.some(x => artworkCode(x) === code)) :
      remaining.filter(code => catalogue.includes(code));
    const legal = offered.length ? offered : exact.length ? exact.map(artworkCode) : remaining;
    const best = sorted(legal, code => {
      if (code === top?.card) return 1000;
      if (this.chains.some(link => link.owner === 1 && link.card === code)) return 250;
      if (this.foes.some(c => face(c) && c.code === code)) return 180;
      return this.deck.main.filter(x => x === code).length * 12 -
        this.searchValue(facts({ code, controller: 0, location: LOC.DECK, sequence: 0 }), C.crossout) / 10;
    })[0]?.card;
    if (!best) this.fail('native Crossout declaration has no deck cards');
    return this.emit({ value: best }, best === top?.card ? '宣言对方连锁卡名' : '宣言牌组内最相关的合法卡名', best);
  }

  answer(): Decision {
    const cards = this.p.cards ?? [];
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0)
      this.fail('native RETRY or invalid prompt owner');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 13: return this.choices.some(c => c.card) ? this.command() : this.yesNo();
      case 12: case 30: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        if (!cards.length) this.fail('empty native ordering');
        const ordered = sorted(cards.map(c => this.detail(c)), c =>
          this.p.opcode === 21 ? this.searchValue(c, 0) - Number(c.code === C.rankUp || c.code === C.detonator) * 120 :
            this.searchValue(c, this.source().code));
        return this.emit({ indices: ordered.map(x => x.index) }, '确定原核要求的触发或卡片顺序');
      }
      case 22: {
        let remaining = this.p.count ?? -1;
        if (!integer(remaining, 0, 65535)) this.fail('invalid counter total');
        const counts = cards.map(c => {
          if (!integer(c.available, 0, 65535)) this.fail('invalid available counter total');
          const count = Math.min(remaining, c.available);
          remaining -= count;
          return count;
        });
        if (remaining) this.fail('counter total cannot be met');
        return this.emit({ counts }, '分配原核要求的指示物');
      }
      case 23: return this.sum();
      case 132: {
        const c = this.choices.find(c => c.value === 1);
        if (!c) this.fail('missing native rock-paper-scissors choice');
        return this.emit({ value: c.value }, '猜拳选择石头');
      }
      case 140: case 141: {
        const count = this.p.count ?? 1;
        if (!integer(count, 1, this.choices.length)) this.fail('invalid native flag count');
        const rank = sorted(this.choices, c => this.foeMonsters.reduce((n, x) =>
          n + Number(face(x) && !!(c.value & (this.p.opcode === 140 ? x.race ?? 0 : x.attribute ?? 0))), 0));
        return this.emit({ indices: rank.slice(0, count).map(x => x.index) }, '选择场上相关的种族或属性');
      }
      case 142: return this.declareCrossout();
      case 143:
        if (this.choices.length === 1) return this.emit({ value: this.choices[0].value }, '提交唯一合法数字');
        this.fail('unrecognized numeric declaration');
      default: this.fail('unsupported native opcode');
    }
  }
}

function validCard(c: Card) {
  return !!c && integer(c.controller, 0, 1) && integer(c.location, 0, 255) &&
    integer(c.sequence, 0, 255) && integer(c.code, 0, 0x7fffffff);
}

export class UtopiaPilot {
  private readonly deck: UtopiaDeck;
  private readonly observation = new Observation();
  private readonly trace: { code?: number; turn: number; phase: number; opcode: number; reason: string }[] = [];
  private decisions = 0;

  constructor(deck: UtopiaDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff))))
      throw new Error('UtopiaPilot: expected Main, Extra and optional Side Deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
        !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(lp => integer(lp)) ||
        history !== undefined && !Array.isArray(history)) throw new Error('UtopiaPilot: invalid native state');
    const view = artworkView(state), p = view.prompt;
    if (p) {
      const list = (cards: Card[] | undefined) => cards === undefined || Array.isArray(cards) && cards.every(validCard);
      if (!integer(p.opcode, 1, 255) || !list(p.cards) || !list(p.selected) || !list(p.mandatory) ||
          p.filters !== undefined && (!Array.isArray(p.filters) || !p.filters.every(v => integer(v))) ||
          !list(p.announceCards) || p.card && !validCard(p.card) || p.choices !== undefined &&
          (!Array.isArray(p.choices) || !p.choices.every(c => !!c && typeof c.label === 'string' &&
            integer(c.value, -1) && (!c.card || validCard(c.card)))))
        throw new Error('UtopiaPilot: malformed native prompt');
    }
    this.observation.observe(view, history);
    if (!p) return null;
    const result = new Policy(view, p, this.observation, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, phase: view.phase, opcode: p.opcode, code: result.code, reason: result.reason });
    if (this.trace.length > 32) this.trace.shift();
    return result;
  }

  status() {
    const obs = this.observation;
    return {
      program: 'utopia' as const,
      turn: Math.max(0, obs.turn),
      decisions: this.decisions,
      deck: { main: this.deck.main.slice(), extra: this.deck.extra.slice(), side: this.deck.side?.slice() },
      locks: { xyzOnly: obs.xyzOnly, rankFourOnly: obs.rankFourOnly, numberAttacksOnly: obs.numberAttacksOnly,
        dragonarDirect: obs.dragonarDirect !== undefined, drawLocked: obs.drawLocked, damageLocked: obs.damageLocked },
      opponentSummons: obs.opponentSummons,
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
