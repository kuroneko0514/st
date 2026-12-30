import { CardPolicy, goddessMaterials } from './SharedCardPolicy.ts';
import { spentInterruption, typhonReturn } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusBattleReady, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectMovesFromGrave, publicEffectSendsToGrave, publicChainNegationTargetValue, publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectThreatensFieldTarget,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import {
  calledEffectTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, drawHandTrapScore, drawInterruptionCounterTarget, expandFieldFirstSelection, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const PURRELY = {
  // Core Purrely Main Deck
  purrely: 25550531,        // 纯爱妖精 (Lv1 LIGHT Fairy)
  purrelyly: 79933029,      // 纯爱妖精·夜妖精 (Lv1 DARK Fairy)
  myFriend: 56700100,       // 我的纯爱妖精朋友 (Continuous Spell)
  street: 20212491,         // 流浪纯爱妖精街道 (Field Spell)
  delicious: 55584558,      // 纯爱妖精美味回忆 (Quick-Play Spell)
  happy: 82105704,          // 纯爱妖精快乐回忆 (Quick-Play Spell)
  pretty: 29599813,         // 纯爱妖精可爱回忆 (Quick-Play Spell)
  sleepy: 21347668,         // 纯爱妖精瞌睡回忆 (Quick-Play Spell)
  leap: 82983267,           // 纯爱妖精跳越！？ (Normal Trap)
  sharely: 10780049,        // 纯爱妖精共享！？ (Normal Trap)

  // Core Purrely Extra Deck
  ePlump: 24434049,         // 亲历纯爱妖精·丰满妖精 (Rank 2 EARTH)
  eNoir: 62592805,          // 亲历纯爱妖精·黑暗妖精 (Rank 2 DARK)
  eBeauty: 98049934,        // 亲历纯爱妖精·美丽妖精 (Rank 2 WATER)
  eHappiness: 52645235,     // 亲历纯爱妖精·幸福妖精 (Rank 2 LIGHT)
  exNoir: 83827392,         // 历练纯爱妖精·黑暗妖精 (Rank 7 DARK Boss)
  exHappiness: 51822687,    // 历练纯爱妖精·幸福妖精 (Rank 7 LIGHT Boss)

  // Ghostrick Axis
  gtShot: 69809989,         // 鬼计曲线球 (Normal Spell)
  gtDullahan: 46895036,     // 鬼计无头骑士 (Rank 1)
  gtAngel: 53334641,        // 鬼计惰天使 (Rank 4)
  utopicFuture: 65305468,   // 未来No.0 未来皇 霍普
  utopicDraco: 26973555,    // 未来No.0 未来龙皇 霍普

  // Spright + Nimble Axis
  nimbleAngler: 88686573,   // 迅捷鮟鱇 (Lv2 WATER Fish)
  nimbleBeaver: 68353324,   // 迅捷河狸 (Lv2 WATER Beast)
  sprightBlue: 76145933,    // 卫星闪灵·蓝色喷流灵
  sprightJet: 13533678,     // 卫星闪灵·喷流灵
  sprightRed: 75922381,     // 卫星闪灵·红色精灵
  sprightCarrot: 2311090,   // 卫星闪灵·萝卜精灵
  sprightStarter: 15443125, // 卫星闪灵启辉器
  sprightDoubleCross: 68250822, // 卫星闪灵双人交叉金臂勾
  giganticSpright: 54498517,// 巨大喷流卫星闪灵 (Rank 2)
  sprightSprind: 72329844,  // 卫星闪灵迅妖龙炮 (Link-2)

  // Fiendsmith Axis
  engraver: 60764609,       // 刻印群魔的刻魔锻冶师 (Lv6 LIGHT Fiend)
  lurrie: 97651498,         // 魔轰神 路里 (Lv1 LIGHT Fiend)
  tract: 98567237,          // 刻魔的咏圣 (Normal Spell)
  requiem: 2463794,         // 刻魔的镇魂棺 (Link-1 LIGHT Fiend)
  sequence: 49867899,       // 刻魔的大圣棺 (Link-2 LIGHT Fiend)
  lacrimaFusion: 46640168,  // 刻魔 落泪之日 (Lv6 LIGHT Fiend Fusion)
  closedMoon: 71818935,     // 闭锁天之月 (Link-2 LIGHT Fiend)
  aerialEater: 28143384,    // 大气吸收者 (Lv6 WIND Fiend Fusion)
  necroquip: 93860227,      // 优丽的灵镜姬 (Lv6 DARK Fiend Fusion)
  dddCaesar: 79559912,      // DDD 怒涛大王 决策凯撒 (Rank 6)
  mannequinCat: 54191698,   // No.29 招财猫人偶 (Rank 2)
  underworldGoddess: 98127546, // 闭锁世界的冥神 (Link-5)

  // Generic Extra & Staples
  nightingale: 48608796,    // 抒情歌鸲-聚集夜莺 (Rank 1)
  downerd: 72167543,        // 扫兴书呆魔术师 (Rank 4)
  zeus: 90448279,           // 天霆号 阿宙斯 (Rank 12)
  typhon: 93039339,         // 灾厄之星 提·丰 (Rank 12)
  anima: 94259633,          // 纳祭之魔·阿尼玛 (Link-1)
  ipMasq: 65741786,         // I:P百变莱娜 (Link-2)
  spLittleKnight: 29301450, // S:P小夜骑士 (Link-2)

  // Handtraps & Generic Spells/Traps
  maxx: 23434538,           // 增殖的G
  ash: 14558127,            // 灰流丽
  ogre: 59438930,           // 幽鬼兔
  belle: 73642296,          // 屋敷童
  mourner: 52038441,        // 朔夜时雨
  droll: 94145021,          // 小丑与锁鸟
  veiler: 97268402,         // 效果遮蒙者
  nibiru: 27204311,         // 原始生命态 尼比鲁
  shifter: 91800273,        // 次元吸引者
  imperm: 10045474,         // 无限泡影
  called: 24224830,         // 墓穴的指名者
  crossout: 65681983,       // 抹杀之指名者
  prosperity: 84211599,     // 金满而谦虚之壶
  talents: 25311006,        // 三战之才
  drnm: 54693926,           // 冥王结界波
} as const;

const C = PURRELY;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MONSTER = 0x1, SPELL = 0x2, TRAP = 0x4;
const FUSION = 0x40, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const STANDBY = 2, MAIN1 = 4, BATTLE_START = 8, BATTLE_STEP = 16, DAMAGE = 32, DAMAGE_CAL = 64, BATTLE = 128, MAIN2 = 256, END = 512;

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, xyz: 513, faceup: 514, equip: 518,
  overlay: 519, control: 520, confirm: 526, toField: 527, attack: 549,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

const KNOWN_CODES = new Set<number>(Object.values(C));
const QUICK_PLAYS = new Set<number>([C.delicious, C.happy, C.pretty, C.sleepy]);
const LV1_PURRELY = new Set<number>([C.purrely, C.purrelyly]);
const RANK2_PURRELY = new Set<number>([C.ePlump, C.eNoir, C.eBeauty, C.eHappiness]);
const RANK7_PURRELY = new Set<number>([C.exNoir, C.exHappiness]);
const ALL_PURRELY_XYZ = new Set<number>([C.ePlump, C.eNoir, C.eBeauty, C.eHappiness, C.exNoir, C.exHappiness]);
const PURRELY_CARDS = new Set<number>([
  C.purrely, C.purrelyly, C.myFriend, C.street, C.delicious, C.happy, C.pretty, C.sleepy, C.leap, C.sharely,
  C.ePlump, C.eNoir, C.eBeauty, C.eHappiness, C.exNoir, C.exHappiness,
]);
const SPRIGHT_MAIN = new Set<number>([C.sprightBlue, C.sprightJet, C.sprightRed, C.sprightCarrot]);
const HANDTRAPS = new Set<number>([C.maxx, C.ash, C.ogre, C.belle, C.mourner, C.droll, C.veiler, C.nibiru, C.shifter, C.imperm, DRAW_HAND_TRAPS.fuwalos, DRAW_HAND_TRAPS.purulia, DRAW_HAND_TRAPS.nyalus]);
const LOVING_DEFENDER = 47172959;
const SKILL_DRAIN = 82732705;
const graveReliantStarters = new Set([9674034, 45663742, 60764609, 28803166, 29942771, 93454062, 70980824]);
const SETTABLE_BACKROW = new Set<number>([
  C.leap, C.sharely, C.imperm, C.called, C.crossout, C.sprightDoubleCross, C.sprightStarter,
  C.delicious, C.happy, C.pretty, C.sleepy,
]);
const BOSS_PROTECTED = new Set<number>([
  C.exNoir, C.exHappiness, C.utopicDraco, C.dddCaesar, C.zeus, C.spLittleKnight, C.underworldGoddess,
]);

type Card = PublicCard & {
  sequence: number;
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  rank?: number; link?: number; linkMarker?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; disabled?: boolean; setcode?: number | string; counters?: Record<string, number>;
  overlaySequence?: number; overlays?: number[];
  battleIndestructible?: boolean;
  releasable?: boolean;
  unaffected?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; kind?: string; player?: number; retry?: boolean; description?: number; code?: number; card?: Card;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; timing?: number[]; min?: number; max?: number; count?: number; counterType?: number;
  mode?: number; target?: number; forced?: boolean; finishable?: boolean; cancelable?: boolean;
  filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  fault?: string | null; counts?: Record<string, number>[];
};
type Message = { opcode?: number; raw?: string; [key: string]: unknown };
type ChainEntry = PublicEffect & {
  index: number;
  player: number;
  code: number;
  target?: PublicTarget | null;
  negated?: boolean;
};
type Decision = {
  program: 'purrely';
  reason: string;
  answer: Record<string, unknown>;
};

class Memory {
  turn = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  lastActionLoc = 0;
  lastActionSeq = -1;
  lastAttackCode = 0;
  attackSource?: Card;
  attackCounts = new Map<string, number>();
  battleProtection = new Set<string>();
  equips = new Map<string, PublicTarget>();
  directAttackLocked = false;
  drawLocked = false;
  ownTax = false;
  enemyTaxes = new Map<number, number>();
  impermColumns = new Set<number>();
  disabledMonsters = new Set<string>();
  calledTarget?: { code: number; instance?: PublicTarget };
  spFirstTarget = '';
  attackDeclarationsThisTurn = 0;
  attackedKeys = new Set<string>();
  usedGiganticLockTurn = 0;
  damageHalved = false;
  usedTyphonTurn = 0;
  usedDrnmTurn = 0;
  shifterUntil = 0;
  usedPurrelylySearchTurn = 0;
  usedPurrelylyXyzTurn = 0;
  usedMyFriendSearchTurn = 0;
  usedSprightStarterTurn = 0;
  usedRequiemTurn = 0;
  crossoutTargetCode = 0;
  zeusBattleReady = true;
  chain: ChainEntry[] = [];
  solving = 0;
  attackingCard: { controller: number; sequence: number; code: number; attack: number } | null = null;
  attackTarget: { controller: number; sequence: number; code: number } | null = null;
  processedMessages = 0;

  resetTurn(turn: number) {
    if (this.turn !== turn) {
      this.turn = turn;
      this.chain = [];
      this.solving = 0;
      this.attackingCard = null;
      this.attackTarget = null;
      this.attackDeclarationsThisTurn = 0;
      this.attackedKeys.clear();
      this.attackSource = undefined;
      this.lastAttackCode = 0;
      this.attackCounts.clear();
      this.battleProtection.clear();
      this.directAttackLocked = this.drawLocked = this.ownTax = this.damageHalved = false;
      this.enemyTaxes.clear();
      this.impermColumns.clear();
      this.disabledMonsters.clear();
      this.calledTarget = undefined;
      this.spFirstTarget = '';
    }
  }
}

function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24)) >>> 0;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '0' + hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  return out;
}

function cardKey(c?: { controller?: number; location?: number; sequence?: number; code?: number } | null): string {
  if (!c) return '';
  return `${c.controller ?? -1}:${c.location ?? 0}:${c.sequence ?? -1}:${c.code ?? 0}`;
}

function isFaceUp(c?: Card | null): boolean {
  return !!c && ((c.position ?? 0) & 0x5) !== 0;
}

function isAttackPos(c?: Card | null): boolean {
  return !!c && ((c.position ?? 1) & 0x3) !== 0;
}

function isMonster(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & MONSTER) !== 0;
}

function isSpellOrTrap(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & (SPELL | TRAP)) !== 0;
}

function isXyz(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & XYZ) !== 0;
}

function isLink(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & LINK) !== 0;
}

function isBattlePhase(phase: number): boolean {
  return phase === BATTLE_START || phase === BATTLE_STEP || phase === DAMAGE || phase === DAMAGE_CAL || phase === BATTLE;
}

function effectiveAtk(c?: Card | null): number {
  if (!c) return 0;
  return Math.max(0, c.attack ?? c.baseAttack ?? 0);
}

function effectiveDef(c?: Card | null): number {
  if (!c) return 0;
  return Math.max(0, c.defense ?? 0);
}

function battleStat(c?: Card | null): number {
  if (!c) return 0;
  if (!isFaceUp(c)) return 1500;
  return isAttackPos(c) ? effectiveAtk(c) : effectiveDef(c);
}

function descIndex(code: number, desc?: number): number {
  if (!desc || desc < 16) return desc ?? 0;
  const base = code * 16;
  if (desc >= base && desc < base + 16) return desc - base;
  return desc;
}

class Engine {
  private readonly prompt: Prompt;
  private readonly cards: Card[];
  private readonly ownMZ: Card[];
  private readonly ownSZ: Card[];
  private readonly ownHand: Card[];
  private readonly ownGY: Card[];
  private readonly ownBanished: Card[];
  private readonly ownExtra: Card[];
  private readonly ownOverlay: Card[];
  private readonly oppMZ: Card[];
  private readonly oppSZ: Card[];
  private readonly oppGY: Card[];
  private readonly oppBanished: Card[];
  private readonly skillDrainActive: boolean;

  constructor(
    private readonly state: State,
    private readonly memory: Memory,
    private readonly deck: { main: number[]; extra: number[] },
  ) {
    this.prompt = state.prompt!;
    const rawCards = state.cards ?? [];
    this.skillDrainActive = rawCards.some(
      c => c.code === SKILL_DRAIN && c.location === SZ && isFaceUp(c) && !c.disabled && !((c.status ?? 0) & 1),
    );
    this.cards = rawCards.map(c => ({
      ...c,
      disabled: Boolean(
        c.disabled || ((c.status ?? 0) & 1) ||
        (c.controller === 0 && c.location === MZ && memory.disabledMonsters.has(`0:${MZ}:${c.sequence}`)),
      ),
    }));
    this.ownMZ = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.ownSZ = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.ownHand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.ownGY = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.ownBanished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.ownExtra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.ownOverlay = this.cards.filter(c => c.controller === 0 && ((c.location ?? 0) & OVERLAY) !== 0);
    this.oppMZ = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.oppSZ = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.oppGY = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.oppBanished = this.cards.filter(c => c.controller === 1 && c.location === BANISHED);
  }

  private materialCodesOf(xyz?: Card | null): number[] {
    if (!xyz || xyz.location !== MZ) return [];
    if (Array.isArray(xyz.overlays) && xyz.overlays.length > 0) {
      return xyz.overlays.map(code => artworkCode(code));
    }
    return this.cards
      .filter(
        c => c.controller === xyz.controller
          && ((c.location ?? 0) & OVERLAY) !== 0
          && c.sequence === xyz.sequence,
      )
      .map(c => c.code);
  }

  private materialCount(xyz?: Card | null): number {
    return this.materialCodesOf(xyz).length;
  }

  private hasMaterial(xyz: Card | null | undefined, code: number): boolean {
    return this.materialCodesOf(xyz).includes(code);
  }

  private hasLv1PurrelyMaterial(xyz?: Card | null): boolean {
    return this.materialCodesOf(xyz).some(code => LV1_PURRELY.has(code));
  }

  private ownExpurrelyNoir(): Card | undefined {
    return this.ownMZ.find(m => isFaceUp(m) && m.code === C.exNoir);
  }

  private ownRank2Purrely(): Card[] {
    return this.ownMZ.filter(m => isFaceUp(m) && RANK2_PURRELY.has(m.code));
  }

  private hasFaceUpMyFriend(): boolean {
    return this.ownSZ.some(s => s.code === C.myFriend && isFaceUp(s));
  }

  private hasFaceUpStreet(): boolean {
    return this.ownSZ.some(s => s.code === C.street && isFaceUp(s));
  }

  private hasSetLeap(): boolean {
    return this.ownSZ.some(s => s.code === C.leap);
  }

  private hasExtraCard(code: number): boolean {
    if (this.ownExtra.some(e => e.code === code)) return true;
    const total = this.deck.extra.filter(id => id === code).length;
    const spent = this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== EXTRA && !(c.location & OVERLAY)).length +
      this.ownMZ.reduce((sum, c) => sum + this.materialCodesOf(c).filter(id => id === code).length, 0);
    return total > spent;
  }

  private isLockedTo2(): boolean {
    return this.memory.usedGiganticLockTurn === this.state.turn || this.memory.usedSprightStarterTurn === this.state.turn;
  }

  private hasLevel2OrRank2OrLink2(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && ((m.level ?? 0) === 2 || (m.link ?? 0) === 2 || RANK2_PURRELY.has(m.code) || m.code === C.giganticSpright || m.code === C.mannequinCat));
  }

  private remainingInDeck(code: number): number {
    const total = this.deck.main.filter(c => c === code).length;
    if (total === 0) return 0;
    const seen = this.ownHand.filter(c => c.code === code).length
      + this.ownMZ.filter(c => c.code === code).length
      + this.ownSZ.filter(c => c.code === code).length
      + this.ownGY.filter(c => c.code === code).length
      + this.ownBanished.filter(c => c.code === code).length
      + this.ownMZ.reduce((acc, m) => acc + this.materialCodesOf(m).filter(o => o === code).length, 0);
    return Math.max(0, total - seen);
  }

  private deckPurrelyCount() {
    return [...LV1_PURRELY].reduce((sum, code) => sum + this.remainingInDeck(code), 0);
  }

  private summonTax(...origins: number[]): number {
    if (this.memory.drawLocked) return 0;
    const taxes = this.memory.enemyTaxes;
    return (taxes.get(C.maxx) ?? 0) +
      (origins.includes(HAND) ? taxes.get(DRAW_HAND_TRAPS.purulia) ?? 0 : 0) +
      (origins.some(x => x === DECK || x === EXTRA) ? taxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0 : 0) +
      (origins.some(x => x === GY || x === BANISHED) ? taxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0 : 0);
  }

  private established(): boolean {
    return this.ownMZ.some(c => !c.disabled && BOSS_PROTECTED.has(c.code)) ||
      (this.hasSetLeap() || this.ownHand.some(c => c.code === C.leap)) &&
      this.ownRank2Purrely().some(c => this.leapValue(c) >= 200);
  }

  private taxAdjusted(score: number, draws: number, payoff = false): number {
    if (this.state.turnPlayer !== 0 || !draws || score <= 0) return score;
    return this.established() && !payoff || !payoff && draws >= 2 ? -100 : score - draws * (payoff ? 110 : 315);
  }

  private leapValue(c: Card): number {
    const mats = this.materialCodesOf(c);
    const tower = mats.length + 1 >= 5;
    const quick = mats.some(id => LV1_PURRELY.has(id));
    return (tower ? 115 : 0) + (quick ? 115 : 0) + mats.filter(id => id === C.sleepy).length * 20 + mats.length * 8;
  }

  private threatened(c: Card): boolean {
    return this.memory.chain.some(link => link.player === 1 && !link.negated &&
      (link.targets?.some(t => t.controller === c.controller && t.location === c.location && t.sequence === c.sequence) ||
        c.location === MZ && publicEffectClearsBoard(link)));
  }

  private leapReady(): boolean {
    if (this.isLockedTo2() || !this.hasExtraCard(C.exNoir)) return false;
    return this.ownRank2Purrely().some(c =>
      this.leapValue(c) >= 230 || this.threatened(c) && this.materialCount(c) >= 2 ||
      this.state.turnPlayer === 1 && isBattlePhase(this.state.phase) && this.leapValue(c) >= 145 &&
        (this.memory.attackingCard?.controller === 1 || this.state.lp[0] <= 3000));
  }

  private recruitToInteraction(memory: number): boolean {
    if (this.established() || this.summonTax(DECK) + this.summonTax(EXTRA) > 2 ||
        this.memory.shifterUntil >= this.state.turn ||
        this.ownMZ.some(c => c.code === C.purrely || c.code === C.purrelyly) ||
        this.ownHand.some(c => c.code === C.purrely || c.code === C.purrelyly)) return false;
    return this.remainingInDeck(C.purrelyly) > 0 &&
      (memory === C.sleepy && this.hasExtraCard(C.eNoir) && this.remainingInDeck(C.leap) > 0 ||
       memory === C.pretty && this.hasExtraCard(C.eBeauty));
  }

  private highValuePurrelyLine(): boolean {
    if (this.isLockedTo2() || this.established()) return false;
    if (this.ownRank2Purrely().some(c => this.hasExtraCard(C.exNoir) &&
        (this.materialCount(c) >= 5 || c.code === C.ePlump && this.materialCount(c) >= 3 &&
          this.ownGY.filter(isSpellOrTrap).length + this.oppGY.filter(isSpellOrTrap).length >= 2))) return true;
    if (![...RANK2_PURRELY].some(id => this.hasExtraCard(id))) return false;
    const qp = this.ownHand.filter(c => QUICK_PLAYS.has(c.code));
    return this.ownMZ.some(c => c.code === C.purrely && qp.length || c.code === C.purrelyly &&
      (this.ownGY.some(g => QUICK_PLAYS.has(g.code)) || qp.length > 0 && this.memory.shifterUntil < this.state.turn)) ||
      qp.some(c => c.code !== C.delicious || this.ownMZ.length || this.oppMZ.length) &&
        this.ownHand.length >= 2 && this.deckPurrelyCount() > 0;
  }

  private spBattleDamage(defenders: Card[], directLocked: boolean): number {
    if (this.memory.usedDrnmTurn === this.state.turn) return 0;
    const ready = this.ownMZ.filter(c => isFaceUp(c) && isAttackPos(c) && !this.memory.attackedKeys.has(cardKey(c)));
    const memo = new Map<string, number>();
    const solve = (attackers: Card[], foes: Card[]): number => {
      if (!foes.length) return directLocked ? 0 : attackers.reduce((sum, c) => sum + effectiveAtk(c), 0);
      const key = attackers.map(c => c.sequence).join(',') + ':' + foes.map(c => c.sequence).join(',');
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (const a of attackers) for (const b of foes) {
        if (!isFaceUp(b) || this.battleValue(a, b) <= 0 || this.battleProtected(b) ||
            effectiveAtk(a) <= battleStat(b)) continue;
        const dealt = isAttackPos(b) ? effectiveAtk(a) - battleStat(b) : 0;
        best = Math.max(best, dealt + solve(attackers.filter(x => x !== a), foes.filter(x => x !== b)));
      }
      memo.set(key, best);
      return best;
    };
    const damage = solve(ready, defenders);
    return this.memory.damageHalved ? Math.floor(damage / 2) : damage;
  }

  private spValue(effect: number): number {
    if (effect === 1) {
      const threat = this.memory.chain.at(-1);
      const allies = this.ownMZ.filter(c => isFaceUp(c) && publicMonsterTargetable(c, this.utilityFrame()));
      const enemy = this.oppMZ.some(c => isFaceUp(c) && publicMonsterTargetable(c, this.utilityFrame()) && publicFieldRemovalValue(c) >= 60);
      const save = allies.some(c => this.threatened(c));
      return threat?.player === 1 && !threat.negated && allies.length > 0 &&
        (enemy || save && allies.length >= 2) ? 865 : -20;
    }
    if (effect !== 0 && effect !== 221) return -20;
    if (this.state.turnPlayer === 0 && this.state.phase === MAIN1) {
      const targets = [...this.oppMZ, ...this.oppSZ].filter(c => publicFieldRemovalValue(c, undefined,
        { ...this.utilityFrame(), mode: 'banish', targeted: true }) > 0);
      if (this.spBattleDamage(this.oppMZ, this.memory.directAttackLocked) >= this.state.lp[1] &&
          !targets.some(c => this.spBattleDamage(this.oppMZ.filter(m => cardKey(m) !== cardKey(c)), true) >= this.state.lp[1])) return -20;
      if (!this.oppMZ.length && !this.oppSZ.some(c => publicFieldRemovalValue(c) >= 75)) return -20;
    }
    return this.oppMZ.length + this.oppSZ.length + this.oppGY.length > 0 ? 905 : -20;
  }

  private isNumberXyz(c: Card): boolean {
    if (c.code === C.mannequinCat) return true;
    let sets = BigInt(c.setcode ?? 0);
    while (sets > 0n) {
      if ((sets & 0xfffn) === 0x48n) return true;
      sets >>= 16n;
    }
    return false;
  }

  private smithEquipHost() {
    if (this.hasExtraCard(C.dddCaesar) && !this.ownMZ.some(c => c.code === C.dddCaesar) &&
        this.ownMZ.some(c => c.code === C.engraver) && this.ownGY.some(c => c.code === C.engraver || c.code === C.lacrimaFusion)) return undefined;
    return this.ownMZ.find(c => isFaceUp(c) && !c.disabled && (c.code === C.lacrimaFusion || c.code === C.engraver));
  }

  private countInGY(code: number): number {
    return this.ownGY.filter(g => g.code === code).length;
  }

  private oppHasThreatOnField(): boolean {
    return this.oppMZ.some(m => isFaceUp(m) && (effectiveAtk(m) >= 2000 || publicNegationTargetValue(m) >= 50));
  }

  private utilityFrame(): UtilityFrame {
    return {
      turn: this.state.turn,
      turnPlayer: this.state.turnPlayer,
      phase: this.state.phase,
      lp: this.state.lp,
      cards: this.cards,
      chains: this.memory.chain,
      used: new Set<string>(),
      plannedSpecialSummons: this.ownHand.some(h => QUICK_PLAYS.has(h.code) || SPRIGHT_MAIN.has(h.code) || h.code === C.engraver || h.code === C.tract)
        || this.ownMZ.some(m => LV1_PURRELY.has(m.code)),
    };
  }

  private resolveCard(ref?: Card | null): Card | undefined {
    if (!ref) return undefined;
    const full = this.cards.find(
      c => c.controller === ref.controller
        && c.location === ref.location
        && c.sequence === ref.sequence
        && (!ref.code || c.code === ref.code),
    );
    const disabled = Boolean(
      ref.disabled || full?.disabled || ((ref.status ?? 0) & 1) || ((full?.status ?? 0) & 1) ||
      (ref.controller === 0 && ref.location === MZ && this.memory.disabledMonsters.has(`0:${MZ}:${ref.sequence}`)),
    );
    if (!full) return { ...ref, disabled };
    return {
      ...full,
      code: ref.code || full.code,
      description: ref.description ?? full.description,
      direct: ref.direct ?? full.direct,
      parameter: ref.parameter ?? full.parameter,
      tribute: ref.tribute ?? full.tribute,
      disabled,
    };
  }

  private isFieldDisabled(card?: Card | null, desc?: number): boolean {
    if (!card || card.location !== MZ) return false;
    const live = this.resolveCard(card) ?? card;
    if (live.location !== MZ) return false;
    const unitDisabled = Boolean(
      card.disabled || live.disabled || ((card.status ?? 0) & 1) || ((live.status ?? 0) & 1) ||
      (live.controller === 0 && this.memory.disabledMonsters.has(`0:${MZ}:${live.sequence}`)),
    );
    if (unitDisabled) return true;
    if (this.skillDrainActive && isFaceUp(live) && !live.unaffected) {
      if (live.code === C.requiem && descIndex(live.code, desc ?? card.description) === 0) return false;
      return true;
    }
    return false;
  }

  private decide(reason: string, answer: Record<string, unknown>, trackCard?: Card | null, trackDesc?: number): Decision {
    if (trackCard) {
      this.memory.lastActionCode = trackCard.code;
      this.memory.lastActionLoc = trackCard.location ?? 0;
      this.memory.lastActionSeq = trackCard.sequence ?? -1;
      this.memory.lastActionDesc = trackDesc ?? trackCard.description ?? 0;
    }
    return { program: 'purrely', reason, answer };
  }

  answer(): Decision {
    const op = this.prompt.opcode;
    switch (op) {
      case 10: return this.selectBattle();
      case 11: return this.selectIdle();
      case 12: return this.selectEffectYn();
      case 13: return this.selectYesNo();
      case 14: return this.selectOption();
      case 15: return this.selectCards();
      case 16: return this.selectChain();
      case 18: return this.selectPlace();
      case 19: return this.selectPosition();
      case 20: return this.selectCards(); // MSG_SELECT_TRIBUTE
      case 21: return this.selectOrder();
      case 22: return this.selectCounter();
      case 23: return this.selectSum();
      case 24: return this.selectPlace(); // MSG_SELECT_DISFIELD
      case 25: return this.selectOrder();
      case 26: return this.selectCards(); // MSG_SELECT_UNSELECT_CARD
      case 140: return this.announceRaceOrAttrib();
      case 141: return this.announceRaceOrAttrib();
      case 142: return this.announceCard();
      case 143: return this.announceNumber();
      default: return this.fallback();
    }
  }

  // ==================== IDLE (MAIN PHASE 1 / 2) ====================

  private selectIdle(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();

    const isTurn1 = this.state.turn === 1;
    const isMain1 = this.state.phase === MAIN1;
    const isMain2 = this.state.phase === MAIN2;

    let best: { choice: Choice; score: number; reason: string } | null = null;
    const consider = (choice: Choice, score: number, reason: string) => {
      if (!best || score > best.score) best = { choice, score, reason };
    };

    for (const ch of choices) {
      const lbl = ch.label;
      const card = this.resolveCard(ch.card);
      const desc = ch.descriptionId ?? ch.card?.description;
      const code = card?.code ?? 0;

      if (lbl === L.shuffle) continue;

      if (lbl === L.battle) {
        if (!isTurn1 && isMain1 && this.shouldEnterBattle()) {
          const lethal = this.hasDirectLethal() || this.ownMZ.some(c => this.happinessPlan(c).damage >= this.state.lp[1]);
          consider(ch, lethal ? 2000 : 340, lethal ? 'enter-battle-lethal' : 'enter-battle');
        }
        continue;
      }

      if (lbl === L.end) {
        consider(ch, 10, 'end-turn');
        continue;
      }

      if (lbl === L.activate && card) {
        const s = this.scoreMainActivate(card, desc);
        const effect = descIndex(code, desc);
        let tax = 0;
        let payoff = false;
        if (code === C.purrely || code === C.purrelyly || code === C.sequence && card.location === MZ && effect === 0) {
          tax = this.summonTax(EXTRA);
          payoff = code === C.purrely || code === C.purrelyly;
        } else if (code === C.sprightStarter || code === C.giganticSpright || code === C.requiem && card.location === MZ && effect === 0) {
          tax = this.summonTax(DECK) + this.summonTax(EXTRA);
          payoff = code !== C.requiem && this.hasLevel2OrRank2OrLink2();
        } else if (code === C.engraver && card.location === GY || code === C.gtShot && card.location === HAND) {
          tax = this.summonTax(GY) + this.summonTax(EXTRA);
        }
        const adjusted = this.taxAdjusted(s.score, tax, payoff);
        if (adjusted > 0) consider(ch, adjusted, s.reason);
        continue;
      }

      if (lbl === L.normal && card) {
        const s = this.scoreNormalSummon(card);
        const extra = code === C.nimbleBeaver ? this.summonTax(DECK, GY) : 0;
        const adjusted = this.taxAdjusted(s.score, extra + (this.memory.drawLocked ? 0 : this.memory.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0));
        if (adjusted > 0) consider(ch, adjusted, s.reason);
        continue;
      }

      if (lbl === L.special && card) {
        const s = this.scoreMainSpecialSummon(card);
        const payoff = BOSS_PROTECTED.has(code) || code === C.eNoir || code === C.eBeauty;
        const established = this.established();
        const tax = established && code !== C.exNoir && code !== C.exHappiness && !this.oppHasThreatOnField() ?
          this.summonTax(card.location) * 2 : this.summonTax(card.location);
        const adjusted = this.taxAdjusted(s.score, tax, payoff && (!established || code === C.exNoir || code === C.exHappiness));
        if (adjusted > 0) consider(ch, adjusted, s.reason);
        continue;
      }

      if (lbl === L.repos && card) {
        const atk = effectiveAtk(card);
        const oppOpenOrBeatable = this.oppMZ.length === 0 || this.oppMZ.some(m => this.battleValue(card, m) > 0);
        if (!isTurn1 && isMain1 && !isAttackPos(card) && atk >= 1000 && oppOpenOrBeatable) {
          consider(ch, 390, `repos-atk-${code}`);
        } else if ((isTurn1 || isMain2) && isAttackPos(card) && (code === C.exNoir || code === C.ePlump || code === C.eNoir) && effectiveDef(card) > atk) {
          consider(ch, 260, `repos-def-${code}`);
        } else if ((isTurn1 || isMain2) && isAttackPos(card) && atk <= 1000 && effectiveDef(card) >= 1500) {
          consider(ch, 90, `repos-def-small-${code}`);
        }
        continue;
      }

      if (lbl === L.setSpell && card) {
        const s = this.scoreSetSpell(card, isTurn1, isMain2);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.setMonster && card) {
        if (isTurn1 && this.ownMZ.length === 0 && !HANDTRAPS.has(code) && !LV1_PURRELY.has(code) && code !== C.nimbleBeaver) {
          consider(ch, 20, `set-monster-${code}`);
        }
        continue;
      }
    }

    const safeDefault = choices.find(c => c.label === L.end) ?? choices.find(c => c.label === L.battle) ?? choices[0]!;
    const picked = best ?? { choice: safeDefault, score: 0, reason: 'idle-default' };
    const pickedCard = this.resolveCard(picked.choice.card);
    const pickedDesc = picked.choice.descriptionId ?? picked.choice.card?.description;
    if (picked.choice.label === L.activate && pickedCard) {
      this.trackMainActivation(pickedCard, pickedDesc);
    }
    if (picked.choice.label === L.special && pickedCard?.code === C.typhon) {
      this.memory.usedTyphonTurn = this.state.turn;
    }
    if ((picked.choice.label === L.special || picked.choice.label === L.activate) && pickedCard?.code === C.requiem) {
      this.memory.usedRequiemTurn = this.state.turn;
    }
    return this.decide(picked.reason, { value: picked.choice.value }, pickedCard, pickedDesc);
  }

  private hasDirectLethal(): boolean {
    if (this.memory.usedDrnmTurn === this.state.turn) return false;
    if (this.oppMZ.length > 0 || this.memory.directAttackLocked) return false;
    const totalAtk = this.ownMZ
      .filter(m => isFaceUp(m) && isAttackPos(m) && !this.memory.attackedKeys.has(cardKey(m)))
      .reduce((sum, m) => sum + effectiveAtk(m), 0);
    const damage = this.memory.damageHalved ? Math.floor(totalAtk / 2) : totalAtk;
    return damage >= (this.state.lp[1] ?? 8000);
  }

  private trackMainActivation(card: Card, desc?: number) {
    const code = card.code;
    const loc = card.location ?? 0;
    const idx = descIndex(code, desc);
    if (code === C.myFriend && loc === SZ) this.memory.usedMyFriendSearchTurn = this.state.turn;
    if (code === C.purrelyly && loc === MZ && idx === 1) this.memory.usedPurrelylyXyzTurn = this.state.turn;
  }

  private shouldEnterBattle(): boolean {
    if (this.memory.usedDrnmTurn === this.state.turn && this.oppMZ.length === 0) return false;
    const attackers = this.ownMZ.filter(m => isFaceUp(m) && isAttackPos(m) && effectiveAtk(m) > 0);
    if (attackers.length === 0) return false;
    if (!this.memory.directAttackLocked && (this.oppMZ.length === 0 ||
        attackers.some(m => m.code === C.nightingale && this.hasExtraCard(C.zeus)))) return true;
    return attackers.some(a => this.oppMZ.some(d => this.battleValue(a, d) > 0));
  }

  private liveGuardian(c: Card): boolean {
    return c.code === LOVING_DEFENDER && isFaceUp(c) && !c.disabled && !((c.status ?? 0) & 1);
  }

  private zeusHost(c: Card) {
    const stack = { ...c, overlays: this.materialCodesOf(c) };
    if (!zeusBase(stack)) return -1000;
    const live = !c.disabled && !((c.status ?? 0) & 1);
    const count = stack.overlays.length;
    if (live && c.code === C.exNoir && count >= 5) return -1000;
    const boss = live && (c.code === C.exNoir && count >= 2 || c.code === C.utopicDraco || c.code === C.dddCaesar);
    return this.wipeValue(c, false) >= (boss ? 160 : 55) ? zeusMaterial(stack) - Number(boss) * 110 : -1000;
  }

  private wipeValue(source: Card, tribute: boolean, threat = 0): number {
    const context = { ...this.utilityFrame(), mode: 'send' as const, targeted: false };
    const removable = (c: Card) => !c.unaffected && (tribute ? c.location === MZ && isFaceUp(c) && c.releasable !== false : true);
    const opponents = (tribute ? this.oppMZ : [...this.oppMZ, ...this.oppSZ]).filter(c => removable(c) &&
      !(c.code === C.exNoir && isFaceUp(c) && !c.disabled && !((c.status ?? 0) & 1) && this.materialCount(c) >= 5));
    const allies = (tribute ? this.ownMZ : [...this.ownMZ, ...this.ownSZ]).filter(c => cardKey(c) !== cardKey(source) &&
      removable(c));
    if (!opponents.length) return -1;
    const gain = opponents.reduce((sum, c) => sum + Math.max(0, publicFieldRemovalValue(c, undefined, context)), 0);
    const cost = allies.reduce((sum, c) => sum + (BOSS_PROTECTED.has(c.code) && !c.disabled ?
      200 + (c.code === C.exNoir ? this.materialCount(c) * 21 : this.materialCount(c) * 10) :
      c.location === MZ ? 30 + effectiveAtk(c) / 85 : 28), 0);
    const token = tribute ? 35 + opponents.reduce((sum, c) => sum + effectiveAtk(c) / 150, 0) : 0;
    return gain - cost - token + Math.min(30, threat / 3);
  }

  private doubleCrossRevive(c: Card): number {
    if (!isMonster(c)) return -100;
    if (c.code === C.sprightBlue && this.remainingInDeck(C.sprightJet) > 0) return 125;
    if (c.code === C.sprightJet && this.remainingInDeck(C.sprightStarter) > 0) return 120;
    if (c.code === C.sprightRed || c.code === C.sprightCarrot) return this.ownMZ.length ? 115 : 45;
    if (LV1_PURRELY.has(c.code) && !this.isLockedTo2()) return 92;
    return 35 + effectiveAtk(c) / 60;
  }

  private doubleCrossScores(): number[] {
    const board = this.oppMZ.filter(c => publicMonsterTargetable(c, this.utilityFrame()));
    const hosts = this.ownMZ.filter(c => isFaceUp(c) && (c.rank === 2 || RANK2_PURRELY.has(c.code) || c.code === C.giganticSpright));
    const theft = board.map(c => 20 + publicFieldRemovalValue(c, undefined, { mode: 'return', targeted: true }) * 1.25);
    const attach = hosts.length ? Math.max(0, ...theft.map(v => v - 15),
      ...this.oppGY.filter(isMonster).map(c => publicGraveRemovalValue(c)),
      (hosts.some(c => RANK2_PURRELY.has(c.code) && this.materialCount(c) === 4 && this.hasExtraCard(C.exNoir)) ? 112 : 45)) : -20;
    return [attach, Math.max(-20, ...theft), Math.max(-20, ...[...this.ownGY, ...this.oppGY].map(c => this.doubleCrossRevive(c)))];
  }

  private catRecruitValue(target: Card): number {
    const matches = (c: Pick<Card, 'attribute' | 'race' | 'level'>) =>
      (c.attribute && c.attribute === target.attribute || c.race && c.race === target.race) &&
      (!this.isLockedTo2() || c.level === 2);
    const matching = [...this.ownHand, ...this.ownGY, ...this.cards.filter(c => c.controller === 0 && c.location === DECK)]
      .filter(c => isMonster(c) && matches(c));
    const known = [
      { code: C.purrely, attribute: 16, race: 4, level: 1 },
      { code: C.purrelyly, attribute: 32, race: 4, level: 1 },
      { code: C.sprightBlue, attribute: 32, race: 4096, level: 2 },
      { code: C.sprightJet, attribute: 32, race: 4096, level: 2 },
      { code: C.sprightRed, attribute: 4, race: 4096, level: 2 },
      { code: C.sprightCarrot, attribute: 4, race: 4096, level: 2 },
    ];
    return Math.max(0, ...matching.map(c => this.doubleCrossRevive(c)),
      ...known.filter(c => matches(c) && this.remainingInDeck(c.code) > 0).map(c => 95 +
        (c.code === C.sprightBlue || c.code === C.sprightJet ? 30 : 0)));
  }

  private nightingaleDefense(c: Card): number {
    if (this.state.turnPlayer === 0 || !this.materialCount(c)) return -20;
    const enemy = this.memory.chain.at(-1);
    if (enemy?.player === 1 && !enemy.negated && (publicEffectClearsBoard(enemy) ||
        this.threatened(c) && publicEffectThreatensFieldTarget(enemy))) return 870;
    if (!isBattlePhase(this.state.phase)) return -20;
    const current = this.memory.attackingCard;
    const attacker = this.oppMZ.find(m => current?.controller === 1 && m.sequence === current.sequence);
    if (!attacker) return -20;
    const target = this.memory.attackTarget;
    const defender = this.ownMZ.find(m => target?.controller === 0 && m.sequence === target.sequence);
    const damage = !target ? effectiveAtk(attacker) : defender && isAttackPos(defender) ?
      Math.max(0, effectiveAtk(attacker) - effectiveAtk(defender)) : 0;
    if (damage >= this.state.lp[0]) return 990;
    if (defender && cardKey(defender) === cardKey(c) && !this.battleProtected(c) &&
        effectiveAtk(attacker) >= battleStat(c) + Number(!isAttackPos(c))) {
      const remainingAttacks = Math.max(1, this.materialCount(c) - 1) - (this.memory.attackCounts.get(cardKey(c)) ?? 0);
      return this.hasExtraCard(C.zeus) && remainingAttacks > 0 ? 920 : 860;
    }
    return damage >= 1800 && this.state.lp[0] - damage <= 2000 ? 845 : -20;
  }

  private battleProtected(c: Card): boolean {
    return !!c.battleIndestructible || this.memory.battleProtection.has(`${c.controller}:${c.location}:${c.sequence}`);
  }

  private battleValue(attacker: Card, defender: Card): number {
    const attack = effectiveAtk(attacker);
    if (this.liveGuardian(defender)) return -Math.max(1, attack);
    const frame = this.utilityFrame();
    const base = publicBattleAttackValue({ ...attacker, attack }, defender, frame);
    if (base > 0) return base;
    const protectedAttack = attacker.code === C.eHappiness && !attacker.disabled && this.battleProtected(attacker);
    if (!protectedAttack || !isFaceUp(defender) ||
        publicBattleAttackValue({ ...attacker, attack: 100000 }, defender, frame) <= 0) return base;
    const loss = Math.max(0, battleStat(defender) - attack);
    if (loss >= this.state.lp[0] || loss > 0 && loss + 1200 > this.state.lp[0]) return -1;
    const hashes = this.materialCodesOf(attacker);
    return hashes.includes(C.happy) ? Math.max(12, 48 - loss / 60) : loss <= 500 ? 12 : -1;
  }

  private happinessPlan(attacker: Card, first?: Card, extraHappy = 0, openingHalve = false) {
    const idle = { damage: 0, searches: 0 };
    if (attacker.code !== C.eHappiness || attacker.disabled || !isFaceUp(attacker) || !isAttackPos(attacker) ||
        this.state.turnPlayer !== 0 || this.state.turn === 1) return idle;
    const attack = effectiveAtk(attacker);
    const happy = this.materialCodesOf(attacker).filter(code => code === C.happy).length + extraHappy;
    const attacks = Math.max(0, 1 + happy - (this.memory.attackCounts.get(cardKey(attacker)) ?? 0));
    const protectedAttack = this.battleProtected(attacker);
    const targets = this.oppMZ.filter(c => isFaceUp(c) &&
      (this.liveGuardian(c) || this.battleValue({ ...attacker, attack: 100000 }, c) > 0));
    const known = targets.length === this.oppMZ.length;
    const others = this.ownMZ.filter(c => cardKey(c) !== cardKey(attacker) && isFaceUp(c) &&
      isAttackPos(c) && !this.memory.attackedKeys.has(cardKey(c)));
    const searches = [...PURRELY_CARDS].filter(code => !ALL_PURRELY_XYZ.has(code)).reduce((sum, code) => sum + this.remainingInDeck(code), 0);
    const memo = new Map<string, typeof idle>();
    const solve = (foes: Card[], remaining: number, life: number, count: number): typeof idle => {
      const key = `${remaining}:${life}:${count}:${foes.map(c => `${c.sequence}/${effectiveAtk(c)}`).join(',')}`;
      const cached = memo.get(key);
      if (cached) return cached;
      // Happy Memory grants monster-only attacks. The normal attack is unused only at the root.
      const ownDirect = !first && remaining === attacks && !(this.memory.attackCounts.get(cardKey(attacker)) ?? 0) ? attack : 0;
      const direct = !foes.length && known && !this.memory.directAttackLocked ? ownDirect + others.reduce((sum, c) => sum + effectiveAtk(c), 0) : 0;
      let best = { damage: direct, searches: 0 };
      if (!remaining || !foes.length) return best;
      for (const foe of foes) {
        if (first && !openingHalve && remaining === attacks && cardKey(foe) !== cardKey(first)) continue;
        const comparison = battleStat(foe);
        if (this.liveGuardian(foe)) continue; // Its damage-step effect removes Happiness, regardless of battle protection.
        const ownLoss = (isAttackPos(foe) || comparison > attack) ? Math.max(0, comparison - attack) : 0;
        const dealt = isAttackPos(foe) ? Math.max(0, attack - comparison) : 0;
        if (ownLoss >= life || ownLoss > 0 && ownLoss + 1200 > life ||
            isAttackPos(foe) && comparison >= attack && !protectedAttack) continue;
        const dead = comparison <= attack && (isAttackPos(foe) || comparison < attack) && !this.battleProtected(foe);
        const survivors = dead ? foes.filter(c => cardKey(c) !== cardKey(foe)) : foes;
        const nextCount = count + Number(count < searches);
        const halves = happy > 0 && nextCount > count && survivors.length ? survivors : [undefined];
        for (const half of halves) {
          const next = half ? survivors.map(c => cardKey(c) === cardKey(half) ? { ...c, attack: Math.ceil(effectiveAtk(c) / 2) } : c) : survivors;
          const tail = solve(next, remaining - 1, life - ownLoss, nextCount);
          const result = { damage: dealt + tail.damage, searches: nextCount - count + tail.searches };
          if (result.damage * 2 + result.searches * 800 > best.damage * 2 + best.searches * 800) best = result;
        }
      }
      memo.set(key, best);
      return best;
    };
    const initial = openingHalve ? targets.map(c => cardKey(c) === cardKey(first) ?
      { ...c, attack: Math.ceil(effectiveAtk(c) / 2) } : c) : targets;
    const best = solve(initial, attacks, this.state.lp[0], 0);
    return { ...best, damage: this.memory.usedDrnmTurn === this.state.turn ? 0 :
      this.memory.damageHalved ? Math.floor(best.damage / 2) : best.damage };
  }

  private happySearchValue(act: number): number {
    const live = this.ownMZ.find(c => c.code === C.eHappiness && isFaceUp(c) && !c.disabled);
    if (live && this.oppMZ.some(c => this.battleValue(live, c) > 0)) {
      const withHappy = this.happinessPlan(live, undefined, 1);
      const without = this.happinessPlan(live);
      const canAttach = (this.state.phase === MAIN1 || isBattlePhase(this.state.phase)) && this.ownHand.some(c => c.code === C.happy) ||
        act === C.eHappiness && !this.memory.drawLocked && this.state.lp[0] > 1000;
      if (canAttach && (withHappy.damage > without.damage + 300 || withHappy.searches > without.searches)) return 1550;
    }
    const starter = this.ownMZ.find(c => c.code === C.purrely && !c.disabled);
    if (starter && this.hasExtraCard(C.eHappiness) && this.state.phase === MAIN1 && this.state.turn > 1 &&
        this.oppMZ.some(c => isFaceUp(c) && this.battleValue({ ...starter, attack: 2000 }, c) > 0) &&
        this.oppMZ.length >= 2) return 1490;
    return 0;
  }

  private scoreMainActivate(card: Card, desc?: number): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;
    const idx = descIndex(code, desc);

    if (loc === MZ && this.isFieldDisabled(card, desc)) return { score: -100, reason: 'hold-disabled-monster' };
    if (loc === SZ && this.memory.impermColumns.has(card.sequence)) return { score: -100, reason: 'avoid-imperm-column' };
    if (this.isLockedTo2() && (code === C.engraver && loc === GY || code === C.sequence && loc === MZ && idx === 0 ||
        code === C.requiem && loc === MZ && idx === 0 || code === C.gtShot && loc === HAND))
      return { score: -100, reason: 'hold-effect-under-spright-lock' };
    // Never waste handtraps in own Main Phase!
    if (HANDTRAPS.has(code) && loc === HAND) return { score: -100, reason: `hold-ht-${code}` };

    // 0. Going-second board breaker: Dark Ruler No More FIRST!
    if (code === C.drnm && loc === HAND) {
      if (this.oppMZ.some(m => isFaceUp(m) && !m.disabled)) {
        return { score: 995, reason: 'act-drnm' };
      }
      return { score: -20, reason: 'skip-drnm-empty' };
    }

    // 1. Pot of Prosperity: dig for starter early (only if we don't have Sleepy draws already lined up or we need starters)
    if (code === C.prosperity && loc === HAND) {
      const hasPurrelyStarter = this.ownHand.some(h => LV1_PURRELY.has(h.code) || h.code === C.myFriend);
      return hasPurrelyStarter ? { score: 620, reason: 'act-prosperity-extender' } : { score: 975, reason: 'act-prosperity-starter' };
    }

    // 2. Field Spell & Continuous Spell setup (Stray Purrely Street -> protection BEFORE summoning!)
    if (code === C.street && loc === HAND) {
      if (this.hasFaceUpStreet()) return { score: -20, reason: 'skip-street-dup' };
      return { score: 970, reason: 'act-street' };
    }
    if (code === C.myFriend && loc === HAND) {
      if (this.hasFaceUpMyFriend()) return { score: -20, reason: 'skip-myfriend-dup' };
      return { score: 965, reason: 'act-myfriend-place' };
    }
    if (code === C.myFriend && loc === SZ) {
      if (this.state.lp[0]! > 500) return { score: 960, reason: 'act-myfriend-search' };
      return { score: -20, reason: 'skip-myfriend-lp' };
    }

    // 3. Fiendsmith Engine (runs cleanly alongside Purrely before any Lv2 lock!)
    if (code === C.engraver && loc === HAND) {
      if (this.memory.shifterUntil >= this.state.turn) return { score: -100, reason: 'hold-engraver-under-shifter' };
      return { score: 952, reason: 'act-fs-engraver-search' };
    }
    if (code === C.tract && (loc === HAND || loc === SZ)) {
      return { score: 948, reason: 'act-fs-tract' };
    }
    if (code === C.requiem && loc === MZ && idx === 0) {
      return { score: 944, reason: 'act-fs-requiem-ss' };
    }
    if (code === C.sequence && loc === MZ && idx === 0) {
      return { score: 940, reason: 'act-fs-sequence-fuse' };
    }
    if (code === C.aerialEater && loc === GY && idx === 1) {
      const gain = !this.isLockedTo2() && !this.summonTax(GY) && this.hasExtraCard(C.dddCaesar) &&
        this.ownMZ.some(c => c.level === 6 && !isXyz(c));
      return { score: gain ? 835 : -20, reason: gain ? 'act-aerial-eater-revive' : 'hold-aerial-eater' };
    }
    if (code === C.engraver && loc === GY) {
      if (this.ownMZ.length < 5) return { score: 936, reason: 'act-fs-engraver-gy-ss' };
      return { score: -10, reason: 'skip-fs-engraver-gy-full' };
    }
    if ((code === C.requiem || code === C.sequence) && loc === GY && idx === 1) {
      const host = this.smithEquipHost();
      const contactFusion = this.hasExtraCard(C.necroquip) && [...this.ownMZ, ...this.ownHand].some(c =>
        cardKey(c) !== cardKey(host) && c.race === 8 && isMonster(c) && !BOSS_PROTECTED.has(c.code));
      const worthwhile = host && (code === C.sequence || contactFusion || this.oppMZ.some(c =>
        this.battleValue(host, c) <= 0 && publicBattleAttackValue({ ...host, attack: effectiveAtk(host) + 600 }, c, this.utilityFrame()) > 0) ||
        !this.oppMZ.length && effectiveAtk(host) + 600 >= this.state.lp[1]);
      return { score: worthwhile ? 802 : -10, reason: worthwhile ? 'act-fs-equip' : 'hold-fs-equip' };
    }

    // 4. Ghostrick Engine (Angel of Mischief -> Shot -> Dullahan -> 2nd Angel -> Utopic Draco Future!)
    if (code === C.gtAngel && loc === MZ) {
      // In cards.cdb: str1(idx=0) is overlay summon, str2(idx=1) is '卡组检索' (detach to search Ghostrick Shot!), str3(idx=2) is attach from hand!
      if (idx === 1 || idx === 0) return { score: 968, reason: 'act-gt-angel-search' };
      return { score: -10, reason: 'skip-gt-angel-attach-hand' };
    }
    if (code === C.gtShot && loc === HAND) {
      if (this.ownGY.some(g => g.code === C.gtDullahan || g.code === C.gtAngel) && this.ownMZ.length < 5) {
        return { score: 966, reason: 'act-gt-shot-revive' };
      }
      return { score: -10, reason: 'skip-gt-shot-no-target' };
    }
    if (code === C.gtShot && loc === GY) {
      if (this.ownMZ.some(m => isFaceUp(m) && (m.code === C.gtAngel || m.code === C.gtDullahan))) {
        return { score: 610, reason: 'act-gt-shot-gy-attach' };
      }
      return { score: -10, reason: 'skip-gt-shot-gy' };
    }
    if (code === C.gtDullahan && loc === MZ) {
      if (this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 1800) && this.state.turn > 1) {
        return { score: 650, reason: 'act-gt-dullahan-halve' };
      }
      return { score: -10, reason: 'hold-gt-dullahan' };
    }

    // 5. Purrelyly ② (GY Quick-Play -> Rank 2 Epurrely!) & Purrely ② (Hand Quick-Play -> Rank 2 Epurrely!)
    if (code === C.purrelyly && loc === MZ) {
      if (this.ownGY.some(g => QUICK_PLAYS.has(g.code))) {
        return { score: 890, reason: 'act-purrelyly-xyz' };
      }
      return { score: -10, reason: 'skip-purrelyly-xyz' };
    }
    if (code === C.purrely && loc === MZ) {
      // Make Epurrely Noir (via Sleepy -> sets Leap!) or Epurrely Plump (via Delicious -> eats 2 GY S/Ts!) BEFORE burning remaining Quick-Plays!
      const hasSleepyOrDelicious = this.ownHand.some(h => h.code === C.sleepy || h.code === C.delicious);
      const qpCount = this.ownHand.filter(h => QUICK_PLAYS.has(h.code)).length;
      if (qpCount >= 1) {
        if (this.happySearchValue(code) > 0 && this.ownHand.some(h => h.code === C.happy))
          return { score: 905, reason: 'act-purrely-happiness-battle-line' };
        if (hasSleepyOrDelicious && this.ownRank2Purrely().length === 0) {
          return { score: 882, reason: 'act-purrely-xyz-priority' };
        }
        return { score: qpCount >= 2 ? 865 : 825, reason: 'act-purrely-xyz' };
      }
      return { score: -10, reason: 'skip-purrely-xyz-no-qp' };
    }

    // 6. Epurrely Rank 2 Ignition Effects!
    // 6a. Epurrely Plump ①: attach up to 2 S/Ts from either GY -> reach 5+ mats for Expurrely Noir!
    if (code === C.ePlump && loc === MZ && idx === 0) {
      const gySTCount = this.ownGY.filter(isSpellOrTrap).length + this.oppGY.filter(isSpellOrTrap).length;
      if (gySTCount >= 1) {
        // Wait if we only have 1 S/T in GY and we still have Quick-Plays in hand to dump first, otherwise fire!
        const hasQpInHand = this.ownHand.some(h => QUICK_PLAYS.has(h.code));
        return { score: gySTCount >= 2 || !hasQpInHand ? 895 : 740, reason: 'act-plump-attach-gy' };
      }
      return { score: -10, reason: 'skip-plump-no-gy-st' };
    }
    // 6b. Pretty Memory granted effect on any Purrely Xyz (desc matches pretty str1 or idx === 1 of pretty):
    // Send 1 other own card to GY -> attach 1 opp card as material!
    if (ALL_PURRELY_XYZ.has(code) && loc === MZ && desc === C.pretty * 16 + 1) {
      const oppHasCard = this.oppMZ.length + this.oppSZ.length > 0;
      const expendableOwn = this.ownMZ.filter(m => m !== card && !BOSS_PROTECTED.has(m.code) && !RANK2_PURRELY.has(m.code)).length
        + this.ownSZ.filter(s => s.code !== C.myFriend && s.code !== C.street && s.code !== C.leap).length;
      if (oppHasCard && expendableOwn > 0) {
        return { score: 870, reason: 'act-pretty-suck-opp' };
      }
      return { score: -10, reason: 'skip-pretty-suck' };
    }
    // 6c. Epurrely Beauty ①: negate 1 opp face-up effect monster!
    if (code === C.eBeauty && loc === MZ && idx === 0) {
      if (this.oppMZ.some(m => isFaceUp(m) && !m.disabled)) {
        return { score: 860, reason: 'act-beauty-negate-main' };
      }
      return { score: -10, reason: 'skip-beauty-no-target' };
    }
    // 6d. Epurrely Noir ①: discard 1, bounce 1 (or 2 if Sleepy) opp card!
    if (code === C.eNoir && loc === MZ && idx === 0) {
      if ((this.oppMZ.length + this.oppSZ.length > 0) && this.ownHand.length >= 1 && this.state.turn > 1) {
        return { score: 850, reason: 'act-enoir-bounce' };
      }
      return { score: -10, reason: 'skip-enoir-bounce' };
    }

    // 7. Expurrely Rank 7 Effects!
    // Expurrely Happiness ①: negate all opp face-up monsters (unrespondable if Lv1 Purrely attached!)
    if (code === C.exHappiness && loc === MZ) {
      if (this.oppMZ.some(m => isFaceUp(m) && !m.disabled)) {
        return { score: 910, reason: 'act-exhappiness-negate-all' };
      }
      return { score: -10, reason: 'skip-exhappiness-no-opp' };
    }
    // Expurrely Noir ②: detach 2 to spin 1 opp card to bottom of Deck!
    // On own turn: spin opp threats if we stay >= 5 mats OR if we're pushing for lethal / clearing a floodgate!
    if (code === C.exNoir && loc === MZ) {
      const mats = this.materialCount(card);
      const hasOppThreat = this.oppMZ.some(m => isFaceUp(m) && (battleStat(m) >= 2000 || publicFieldRemovalValue(m, new Set(), { mode: 'return' }) >= 60))
        || this.oppSZ.some(s => publicFieldRemovalValue(s, new Set(), { mode: 'return' }) >= 55);
      if (hasOppThreat && (mats >= 7 || (this.state.turn > 1 && mats >= 4))) {
        return { score: 845, reason: 'act-exnoir-spin-main' };
      }
      return { score: -10, reason: 'hold-exnoir-mats' };
    }

    // 8. Purrely Quick-Play Spells in Hand!
    if (QUICK_PLAYS.has(code) && (loc === HAND || loc === SZ)) {
      const hasRank2 = this.ownRank2Purrely().length > 0;
      const hasPurrelylyOnField = this.ownMZ.some(m => isFaceUp(m) && m.code === C.purrelyly);
      const hasDiscardable = this.ownHand.length >= 2;
      const hasNoMonster = this.ownMZ.length === 0;
      // CRITICAL TURN-1 LINE: If Purrelyly is on field and Delicious/Sleepy is NOT in GY yet, fire Delicious/Sleepy FIRST
      // so Purrelyly ② makes Epurrely Plump (eats 2 GY S/Ts -> 5-mat Expurrely Noir!) or Epurrely Noir (sets Purrelyeap!?)!
      if (!hasRank2 && hasPurrelylyOnField && hasDiscardable && !this.isLockedTo2() && this.memory.shifterUntil < this.state.turn && !this.summonTax(DECK)) {
        if (code === C.delicious && !this.ownGY.some(g => g.code === C.delicious)) {
          return { score: 905, reason: 'act-qp-setup-plump-gy' };
        }
        if (code === C.sleepy && this.memory.shifterUntil < this.state.turn && !this.ownGY.some(g => g.code === C.sleepy) && !this.hasSetLeap()) {
          return { score: 900, reason: 'act-qp-setup-enoir-gy' };
        }
      }
      if (this.memory.shifterUntil >= this.state.turn && this.ownMZ.some(c => c.code === C.purrely && !c.disabled) &&
          this.ownHand.filter(c => QUICK_PLAYS.has(c.code)).length === 1) return { score: -20, reason: 'save-memory-for-hand-xyz' };
      if (this.summonTax(DECK) > 0 && this.established() &&
          !this.ownRank2Purrely().some(c => this.materialCount(c) === 3 && this.hasLv1PurrelyMaterial(c)) &&
          code !== C.sleepy) return { score: -20, reason: 'hold-memory-under-draw-tax' };
      if (!hasRank2 && (this.isLockedTo2() || (this.deckPurrelyCount() === 0 && this.deck.main.length > 0) ||
          this.taxAdjusted(840, this.summonTax(DECK) + this.summonTax(EXTRA)) <= 0 && !this.recruitToInteraction(code)))
        return { score: -20, reason: 'hold-recruitment-memory' };
      // Priority among Quick-Plays: Sleepy (draws!) > Delicious (+300/mat & Plump!) > Pretty > Happy
      let base = code === C.sleepy ? 840 : code === C.delicious ? 835 : code === C.pretty ? 830 : 825;
      // If we have Nimble Angler or Fabled Lurrie in hand, Quick-Play discard is INSANE value!
      if (this.memory.shifterUntil < this.state.turn && this.ownHand.some(h => h.code === C.nimbleAngler || h.code === C.lurrie)) base += 75;
      if (code === C.happy && this.happySearchValue(code) > 0) base += 130;
      // If we have Rank 2 on field that needs materials to reach 5 for Expurrely Noir, attach!
      if (hasRank2) {
        const bestR2Mats = Math.max(...this.ownRank2Purrely().map(m => this.materialCount(m)));
        if (bestR2Mats < 5 || code === C.sleepy) return { score: base + 15, reason: `act-qp-feed-r2-${code}` };
      }
      if (hasDiscardable && (hasNoMonster || this.ownMZ.length < 4)) {
        return { score: base, reason: `act-qp-ss-${code}` };
      }
      // Don't burn last Quick-Play with empty hand unless we have a Rank 2 that wants to attach it!
      if (hasRank2 && this.ownRank2Purrely().some(m => this.materialCount(m) < 5)) {
        return { score: 780, reason: `act-qp-attach-only-${code}` };
      }
      return { score: -10, reason: `hold-qp-${code}` };
    }

    // 9. Spright Engine in Main Phase
    if (code === C.sprightStarter && (loc === HAND || loc === SZ)) {
      const delay = this.highValuePurrelyLine() || this.ownHand.some(h => LV1_PURRELY.has(h.code)) && this.ownMZ.length === 0;
      return { score: delay ? 675 : 865, reason: delay ? 'delay-spright-starter-for-purrely' : 'act-spright-starter' };
    }
    if (code === C.giganticSpright && loc === MZ) {
      const delay = this.highValuePurrelyLine();
      return { score: delay ? -10 : 805, reason: delay ? 'delay-gigantic-for-purrely' : 'act-gigantic-ss' };
    }

    // 10. Generic Spells & Extra Deck utility
    if (code === C.talents && loc === HAND) {
      return { score: 915, reason: 'act-talents' };
    }
    if (code === C.zeus && loc === MZ) {
      // Don't wipe our own Expurrely Noir / Utopic Draco Future unless opponent has huge board!
      if (zeusWipe({ ...card, overlays: this.materialCodesOf(card) }, this.memory.chain, this.wipeValue(card, false) >= 55)) return { score: 905, reason: 'act-zeus-wipe-main' };
      return { score: -20, reason: 'hold-zeus-main' };
    }
    if (code === C.typhon && loc === MZ) {
      if (this.oppMZ.length > 0) return { score: 890, reason: 'act-typhon-bounce' };
      return { score: -10, reason: 'skip-typhon-empty' };
    }
    if (code === C.anima && loc === MZ) {
      return { score: 885, reason: 'act-anima-suck' };
    }
    if (code === C.spLittleKnight && loc === MZ) {
      if (this.spValue(idx) > 0) return { score: 600, reason: 'act-sp-banish-main' };
      return { score: -20, reason: 'hold-sp-main' };
    }
    if (code === C.leap && loc === GY) {
      // GY shuffle back up to 3 Purrely monsters
      const purrelyInGY = this.ownGY.filter(g => isMonster(g) && PURRELY_CARDS.has(g.code)).length;
      if (purrelyInGY >= 2 || this.deckPurrelyCount() <= 1 && this.ownGY.some(c => LV1_PURRELY.has(c.code))) return { score: 630, reason: 'act-leap-gy-recycle' };
      return { score: -10, reason: 'hold-leap-gy' };
    }
    if (code === C.mannequinCat && loc === MZ) {
      const gain = this.oppGY.some(c => isMonster(c) && this.catRecruitValue(c) >= 90);
      return { score: gain ? 785 : -10, reason: gain ? 'act-mannequin-cat' : 'skip-mannequin-cat' };
    }

    return { score: 220, reason: `act-generic-${code}` };
  }

  private scoreNormalSummon(card: Card): { score: number; reason: string } {
    const code = card.code;
    // NEVER Tribute Summon Level 5+ monsters (e.g. Engraver tributing our own Expurrely Noir!)
    if ((card.level ?? 0) >= 5) return { score: -100, reason: `no-tribute-summon-${code}` };
    if (HANDTRAPS.has(code)) {
      const lv1 = this.ownMZ.find(m => isFaceUp(m) && (m.level ?? 0) === 1);
      const ghostrickPayoff = this.hasExtraCard(C.gtAngel) && (this.remainingInDeck(C.gtShot) > 0 ||
        this.ownHand.some(h => h.code === C.gtShot)) || this.hasExtraCard(C.zeus) &&
        this.state.turn > 1 && this.state.phase === MAIN1 && this.oppMZ.every(c => this.battleValue({ ...card, attack: 1200 }, c) > 0);
      if (code === C.veiler && lv1 && this.hasExtraCard(C.gtDullahan) && ghostrickPayoff &&
          !this.isLockedTo2() && !this.established() && !this.highValuePurrelyLine() && this.summonTax(EXTRA) === 0) {
        return { score: 520, reason: 'ns-veiler-for-r1' };
      }
      // REAL PURRELY TECH: If we have Delicious Memory in hand + empty board + no real monster starter to NS,
      // Normal Summon a handtrap (Veiler/Droll/Mourner/Ash) so Delicious Memory has a monster target to SS Purrelyly from Deck!
      const hasDelicious = this.ownHand.some(h => h.code === C.delicious);
      const hasRealStarter = this.ownHand.some(h => LV1_PURRELY.has(h.code) || h.code === C.nimbleBeaver || h.code === C.myFriend || h.code === C.pretty || h.code === C.sleepy);
      if (this.ownMZ.length === 0 && hasDelicious && !hasRealStarter && this.ownHand.length >= 3 && this.deckPurrelyCount() > 0 && !this.isLockedTo2() &&
          !this.summonTax(DECK) && (this.hasExtraCard(C.ePlump) || this.hasExtraCard(C.eNoir) || this.remainingInDeck(C.myFriend) > 0)) {
        const pref = code === C.veiler ? 495 : code === C.mourner ? 490 : code === C.droll ? 485 : 475;
        return { score: pref, reason: `ns-ht-unlock-delicious-${code}` };
      }
      return { score: -50, reason: `skip-ns-ht-${code}` };
    }
    // Purrelyly is #1 Normal Summon (guaranteed search My Friend / Street / Leap!)
    if (code === C.purrelyly) return { score: 930, reason: 'ns-purrelyly' };
    // Nimble Beaver is huge in Spright/Fiendsmith builds (1-card Rank 2 or Sprind!)
    if (code === C.nimbleBeaver) return { score: 925, reason: 'ns-nimble-beaver' };
    // Purrely excavates top 3!
    if (code === C.purrely) return { score: 920, reason: 'ns-purrely' };
    // Fabled Lurrie -> Requiem!
    if (code === C.lurrie && this.hasExtraCard(C.requiem)) return { score: 890, reason: 'ns-lurrie-for-requiem' };
    // Spright monsters if we need a Lv2 body
    if (code === C.sprightBlue) return { score: 840, reason: 'ns-spright-blue' };
    if (code === C.sprightJet) return { score: 820, reason: 'ns-spright-jet' };
    if (code === C.sprightRed || code === C.sprightCarrot) return { score: 780, reason: `ns-${code}` };
    // Keep Nimble Angler in hand if we have a Purrely Quick-Play to discard it for 2 free Beavers!
    if (code === C.nimbleAngler) {
      if (this.ownHand.some(h => QUICK_PLAYS.has(h.code))) return { score: -20, reason: 'hold-angler-for-qp-discard' };
      return { score: 500, reason: 'ns-nimble-angler' };
    }
    return { score: 300, reason: `ns-other-${code}` };
  }

  private scoreMainSpecialSummon(card: Card): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;

    if (this.isLockedTo2() && !SPRIGHT_MAIN.has(code) && !RANK2_PURRELY.has(code) &&
        !(card.level === 2 || card.rank === 2 || card.link === 2 ||
          code === C.giganticSpright || code === C.mannequinCat || code === C.sprightSprind || code === C.ipMasq || code === C.spLittleKnight || code === C.closedMoon))
      return { score: -100, reason: 'hold-summon-under-spright-lock' };

    // 1. Hand Special Summons: Sprights!
    if (loc === HAND && SPRIGHT_MAIN.has(code)) {
      if (code === C.sprightBlue) return { score: 928, reason: 'ss-spright-blue' };
      if (code === C.sprightJet) return { score: 922, reason: 'ss-spright-jet' };
      if (code === C.sprightRed) return { score: 910, reason: 'ss-spright-red' };
      if (code === C.sprightCarrot) return { score: 905, reason: 'ss-spright-carrot' };
    }

    // 2. Extra Deck Xyz / Link Summons!
    // 2a. EXPURRELY NOIR (5+ mat UNAFFECTED TOWER!) -> ABSOLUTE TOP PRIORITY!
    if (code === C.exNoir) {
      return { score: 985, reason: 'ss-exnoir-tower' };
    }
    // 2b. Expurrely Happiness: great going second when opponent has monsters to negate & OTK!
    if (code === C.exHappiness) {
      if (this.state.turn > 1 && this.state.phase === MAIN1 && this.oppMZ.length > 0) {
        return { score: 960, reason: 'ss-exhappiness-otk' };
      }
      return { score: -20, reason: 'skip-exhappiness-t1' };
    }
    // 2c. Ghostrick Chain: Utopic Draco Future > Utopic Future > Angel of Mischief > Dullahan!
    if (code === C.utopicDraco) {
      return { score: 980, reason: 'ss-utopic-draco-future' };
    }
    if (code === C.utopicFuture) {
      const xyz = this.ownMZ.filter(c => isFaceUp(c) && (isXyz(c) || RANK2_PURRELY.has(c.code) ||
        c.code === C.gtAngel || c.code === C.gtDullahan || c.code === C.nightingale) &&
        !this.isNumberXyz(c) && !BOSS_PROTECTED.has(c.code));
      const rank = (c: Card) => c.rank ?? (c.code === C.gtAngel ? 4 : c.code === C.gtDullahan || c.code === C.nightingale ? 1 : 2);
      const expendable = (c: Card) => !RANK2_PURRELY.has(c.code) ||
        this.leapValue(c) < 170 && !(c.code === C.eBeauty && this.hasMaterial(c, C.pretty)) &&
        !(c.code === C.eHappiness && this.happinessPlan(c).damage > 2000);
      const compatible = xyz.some((c, i) => expendable(c) && xyz.slice(i + 1).some(x => expendable(x) && rank(x) === rank(c)));
      if (compatible && this.hasExtraCard(C.utopicDraco)) return { score: 972, reason: 'ss-utopic-future' };
      return { score: -20, reason: 'skip-utopic-future-keep-purrely' };
    }
    if (code === C.gtAngel) {
      if (this.ownMZ.some(m => isFaceUp(m) && m.code === C.gtDullahan)) {
        return { score: 958, reason: 'ss-gt-angel-on-dullahan' };
      }
      return { score: -20, reason: 'skip-gt-angel-raw' };
    }
    if (code === C.gtDullahan) {
      // Only make Dullahan if we have 2+ Lv1 monsters and Angel of Mischief in Extra!
      const lv1s = this.ownMZ.filter(m => isFaceUp(m) && (m.level ?? 0) === 1);
      if (lv1s.length >= 2 && (this.hasExtraCard(C.gtAngel) || this.state.turn > 1 &&
          this.hasExtraCard(C.zeus) && this.oppMZ.some(c => this.battleValue({ ...card, position: 1, attack: 1200 }, c) > 0))) {
        // Prefer making Dullahan after Purrelyly/Purrely have used their search effects
        return { score: 875, reason: 'ss-gt-dullahan' };
      }
      return { score: -10, reason: 'skip-gt-dullahan' };
    }

    // 2d. Fiendsmith Extra Deck Chain: Requiem -> Sequence -> D/D/D Wave High King Caesar!
    if (code === C.dddCaesar) {
      return { score: 965, reason: 'ss-ddd-caesar' };
    }
    if (code === C.mannequinCat) {
      const spareTwos = this.ownMZ.filter(c => isFaceUp(c) && c.level === 2 && !isLink(c) && !isXyz(c) &&
        c.code !== C.sprightRed && c.code !== C.sprightCarrot);
      const gain = spareTwos.length >= 2 && [...this.oppGY, ...this.oppMZ.filter(isFaceUp)].some(c =>
        isMonster(c) && this.catRecruitValue(c) >= 90);
      return { score: gain ? 790 : -20, reason: gain ? 'ss-mannequin-cat' : 'hold-mannequin-cat' };
    }
    if (code === C.requiem) {
      if (this.ownMZ.some(m => isFaceUp(m) && (m.code === C.lurrie || m.code === C.closedMoon || m.code === C.engraver))) {
        return { score: 950, reason: 'ss-fs-requiem' };
      }
      return { score: -10, reason: 'skip-fs-requiem' };
    }
    if (code === C.necroquip) {
      const bodies = [...this.ownHand, ...this.ownMZ].filter(c => isMonster(c) && !BOSS_PROTECTED.has(c.code));
      const equipped = bodies.some(host => this.ownSZ.some(eq => isMonster(eq) &&
        cardKey(this.memory.equips.get(cardKey({ ...eq, code: undefined }))) === cardKey({ ...host, code: undefined })) &&
        bodies.some(c => cardKey(c) !== cardKey(host) && c.race === 8));
      return equipped ? { score: 931, reason: 'ss-fs-necroquip-contact' } :
        { score: -20, reason: 'hold-fs-necroquip' };
    }
    if (code === C.sequence) {
      const hasFiendsmithMat = this.ownMZ.some(m => isFaceUp(m) && (m.code === C.engraver || m.code === C.lacrimaFusion || m.code === C.closedMoon));
      if (hasFiendsmithMat && !this.ownMZ.some(m => m.code === C.dddCaesar)) {
        return { score: 938, reason: 'ss-fs-sequence' };
      }
      return { score: -10, reason: 'skip-fs-sequence' };
    }
    if (code === C.closedMoon) {
      // Bridge 2 spare non-boss monsters into Fiendsmith Requiem ONLY if Requiem hasn't been used this turn!
      if (this.memory.usedRequiemTurn === this.state.turn) return { score: -40, reason: 'skip-closed-moon-used-requiem' };
      if (this.ownMZ.some(m => m.code === C.sequence || m.code === C.dddCaesar || m.code === C.closedMoon)) {
        return { score: -40, reason: 'skip-closed-moon-already-fs' };
      }
      const spare = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code) && !RANK2_PURRELY.has(m.code) && m.code !== C.ipMasq && m.code !== C.sequence);
      if (spare.length >= 2 && this.hasExtraCard(C.requiem) && !this.ownGY.some(g => g.code === C.requiem)) {
        return { score: 770, reason: 'ss-closed-moon-bridge' };
      }
      return { score: -20, reason: 'skip-closed-moon' };
    }

    // 2e. Spright Extra Deck: Sprind (mills Angler -> 2 Beavers!) & Gigantic Spright!
    if (code === C.sprightSprind) {
      // Make Sprind if Nimble Angler is still in Deck (haven't milled all copies) & we don't sacrifice bosses!
      const spare = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code) && !RANK2_PURRELY.has(m.code) && m.code !== C.lacrimaFusion && m.code !== C.engraver);
      const anglerInDeck = this.remainingInDeck(C.nimbleAngler) > 0;
      if (spare.length >= 2 && anglerInDeck) {
        return { score: 885, reason: 'ss-sprind-mill-angler' };
      }
      return { score: -15, reason: 'skip-sprind' };
    }
    if (code === C.giganticSpright) {
      // NEVER make a duplicate Gigantic Spright if we already have one or already used Gigantic this turn!
      if (this.memory.usedGiganticLockTurn === this.state.turn || this.ownMZ.some(m => m.code === C.giganticSpright)) {
        return { score: -30, reason: 'skip-gigantic-dup' };
      }
      const spareLv2 = this.ownMZ.filter(m => isFaceUp(m) && ((m.level ?? 0) === 2 || m.code === C.sprightSprind) && !BOSS_PROTECTED.has(m.code) && !RANK2_PURRELY.has(m.code) && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (spareLv2.length >= 2) {
        return { score: 855, reason: 'ss-gigantic-spright' };
      }
      return { score: -20, reason: 'skip-gigantic' };
    }

    // 2f. Rank 2 Epurrely Xyz via 2x Level 2 monsters (in Spright/Nimble builds -> Epurrely Plump or Epurrely Noir!)
    if (RANK2_PURRELY.has(code)) {
      const spareLv2 = this.ownMZ.filter(m => isFaceUp(m) && (m.level ?? 0) === 2 && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (spareLv2.length >= 2) {
        if (code === C.ePlump && this.ownGY.filter(isSpellOrTrap).length + this.oppGY.filter(isSpellOrTrap).length >= 1) {
          return { score: 845, reason: 'ss-eplump-via-lv2' };
        }
        if (code === C.eNoir && !this.hasSetLeap()) {
          return { score: 840, reason: 'ss-enoir-via-lv2' };
        }
        if (code === C.eBeauty && this.oppMZ.length > 0) {
          return { score: 830, reason: 'ss-ebeauty-via-lv2' };
        }
      }
      return { score: -15, reason: `skip-r2-${code}` };
    }

    // 2g. Zeus / Downerd / Nightingale line!
    if (code === C.zeus) {
      if (this.state.phase === MAIN2 && this.memory.zeusBattleReady && this.ownMZ.some(m => this.zeusHost(m) > 0)) {
        return { score: 918, reason: 'ss-zeus' };
      }
      return { score: -30, reason: 'skip-zeus-protect-boss' };
    }
    if (code === C.downerd) {
      // Overlay Downerd on Nightingale or spent Rank 1/2 in Main 2 ONLY to climb into Zeus!
      if (this.state.phase === MAIN2 && this.hasExtraCard(C.zeus) && this.ownMZ.some(m => m.code === C.nightingale || (RANK2_PURRELY.has(m.code) && this.materialCount(m) < 4))) {
        return { score: 920, reason: 'ss-downerd-for-zeus' };
      }
      return { score: -30, reason: 'skip-downerd' };
    }
    if (code === C.nightingale) {
      // Going second in Main 1: make Nightingale with 2x Lv1 to attack directly -> Downerd -> 4-mat Zeus!
      if (this.state.turn > 1 && this.state.phase === MAIN1 && this.oppMZ.length > 0 && this.hasExtraCard(C.zeus) && !this.hasExtraCard(C.gtAngel)) {
        return { score: 790, reason: 'ss-nightingale-zeus-line' };
      }
      return { score: -20, reason: 'skip-nightingale' };
    }

    // 2h. Link Utility: Anima, I:P Masquerena, S:P Little Knight, Underworld Goddess, Ty-Phon!
    if (code === C.anima) {
      // Only make Anima if opponent has a monster in an EMZ-pointing column (seq 1 or 3)
      const oppTargets = this.oppMZ.filter(m => m.sequence === 1 || m.sequence === 3);
      if (oppTargets.length > 0 && this.ownMZ.some(m => isFaceUp(m) && (m.level ?? 0) === 1)) {
        return { score: 860, reason: 'ss-anima-steal' };
      }
      return { score: -30, reason: 'skip-anima-no-col' };
    }
    if (code === C.ipMasq) {
      const spare = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code) && !RANK2_PURRELY.has(m.code) && !isLink(m) && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (spare.length >= 2 && this.hasExtraCard(C.spLittleKnight)) {
        return { score: 760, reason: 'ss-ip-masq' };
      }
      return { score: -20, reason: 'skip-ip-masq' };
    }
    if (code === C.spLittleKnight) {
      // NEVER summon S:P in Main Phase 1 when opponent has no monsters (its banish locks us out of direct attacks!)
      if (this.state.phase === MAIN1 && this.oppMZ.length === 0) {
        return { score: -40, reason: 'skip-sp-main1-open-board' };
      }
      const spare = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code) && !RANK2_PURRELY.has(m.code) && m.code !== C.sprightRed && m.code !== C.sprightCarrot);
      if (spare.length >= 2 && (this.oppMZ.length > 0 || (this.state.phase === MAIN2 && this.oppSZ.length > 0)) && this.state.turn > 1) {
        return { score: 810, reason: 'ss-sp-little-knight' };
      }
      return { score: -20, reason: 'skip-sp-little-knight' };
    }
    if (code === C.underworldGoddess) {
      if (goddessMaterials([...this.ownMZ, ...this.oppMZ])?.some(x => x.controller === 1 && (x.attack ?? 0) >= 2800)) {
        return { score: 830, reason: 'ss-underworld-goddess' };
      }
      return { score: -30, reason: 'skip-underworld-goddess' };
    }
    if (code === C.typhon) {
      // Emergency going-second breaker ONLY when we have no Expurrely Noir / boss plays left!
      const oppHasBig = this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2800);
      const hasOwnBoss = this.ownMZ.some(m => isFaceUp(m) && !spentInterruption(m) && (m.code === C.exNoir || m.code === C.utopicDraco || m.code === C.dddCaesar || m.code === C.zeus));
      if (this.state.turn > 1 && oppHasBig && !hasOwnBoss && this.ownMZ.length <= 2) {
        return { score: 360, reason: 'ss-typhon-emergency' };
      }
      return { score: -50, reason: 'skip-typhon' };
    }

    return { score: -10, reason: `skip-ss-${code}` };
  }

  private scoreSetSpell(card: Card, isTurn1: boolean, isMain2: boolean): { score: number; reason: string } {
    const code = card.code;
    if (!SETTABLE_BACKROW.has(code)) return { score: -50, reason: `no-set-${code}` };
    const szUsed = this.ownSZ.filter(s => (s.sequence ?? 0) < 5).length;
    if (szUsed >= 5) return { score: -50, reason: 'sz-full' };
    // Don't set Quick-Plays in Main 1 while we might still use them, EXCEPT at end of turn (score 120-160)!
    if (code === C.leap) return { score: 250, reason: 'set-leap' };
    if (code === C.sprightDoubleCross) return { score: 245, reason: 'set-double-cross' };
    if (code === C.imperm) return { score: 240, reason: 'set-imperm' };
    if (code === C.called) return { score: 235, reason: 'set-called' };
    if (code === C.crossout) return { score: 230, reason: 'set-crossout' };
    if (QUICK_PLAYS.has(code)) {
      // Set a spare Purrely Quick-Play on Turn 1 / Main 2 ONLY if we have a Rank 2 Epurrely on field to chain-attach on opponent's turn!
      if ((isTurn1 || isMain2) && this.ownRank2Purrely().length > 0 && szUsed <= 3) {
        return { score: 130, reason: `set-qp-${code}` };
      }
      return { score: -20, reason: `keep-qp-in-hand-${code}` };
    }
    return { score: -20, reason: `no-set-other-${code}` };
  }

  // ==================== BATTLE PHASE (OPCODE 10) ====================

  private selectBattle(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();

    let best: { choice: Choice; score: number; reason: string } | null = null;
    const consider = (choice: Choice, score: number, reason: string) => {
      if (!best || score > best.score) best = { choice, score, reason };
    };

    for (const ch of choices) {
      const lbl = ch.label;
      const card = this.resolveCard(ch.card);
      const code = card?.code ?? 0;

      if (lbl === L.attack && card) {
        const atk = effectiveAtk(card);
        if (card.direct || this.oppMZ.length === 0) {
          if (this.memory.directAttackLocked) continue;
          // Attack directly! (Assembled Nightingale sets up Zeus even with 200 ATK!)
          const bonus = code === C.nightingale ? 5000 : atk;
          consider(ch, 500 + bonus / 10, `atk-direct-${code}`);
        } else {
          const value = Math.max(0, ...this.oppMZ.map(m => this.battleValue(card, m)));
          if (value > 0) {
            const plan = this.happinessPlan(card);
            const score = (plan.damage >= this.state.lp[1] ? 1500 : 450) +
              Math.min(180, value) + plan.searches * 50 - atk / 100;
            consider(ch, score, `atk-monster-${code}`);
          }
        }
        continue;
      }

      if (lbl === L.activate && card) {
        const desc = ch.descriptionId ?? ch.card?.description;
        if (card.location === MZ && this.isFieldDisabled(card, desc)) continue;
        if (code === C.happy && this.happySearchValue(code) > 0 &&
            this.ownMZ.some(c => c.code === C.eHappiness && !c.disabled)) {
          consider(ch, 875, 'battle-happy-extra-attack');
        }
        if (code === C.eHappiness || code === C.exHappiness || code === C.gtDullahan && this.dullahanValue(card) > 0) {
          consider(ch, 900, `battle-act-${code}`);
        }
        continue;
      }

      if (lbl === L.main2) {
        consider(ch, 100, 'battle-to-main2');
        continue;
      }
      if (lbl === L.end) {
        consider(ch, 50, 'battle-to-end');
        continue;
      }
    }

    const fallbackChoice = choices.find(c => c.label === L.main2) ?? choices.find(c => c.label === L.end) ?? choices[0]!;
    const picked = best ?? { choice: fallbackChoice, score: 0, reason: 'battle-default' };
    const pickedCard = this.resolveCard(picked.choice.card);
    if (picked.choice.label === L.attack && pickedCard) {
      this.memory.lastAttackCode = pickedCard.code;
      this.memory.attackSource = pickedCard;
      this.memory.attackedKeys.add(cardKey(pickedCard));
    }
    return this.decide(picked.reason, { value: picked.choice.value }, pickedCard);
  }

  private dullahanValue(card: Card): number {
    const current = this.memory.attackingCard;
    const target = this.memory.attackTarget;
    if (!current || !target || !this.materialCount(card) || !isBattlePhase(this.state.phase)) return 0;
    const attacker = this.cards.find(c => c.controller === current.controller && c.location === MZ && c.sequence === current.sequence);
    const defender = this.cards.find(c => c.controller === target.controller && c.location === MZ && c.sequence === target.sequence);
    if (!attacker || !defender || !isFaceUp(attacker) || !isFaceUp(defender)) return 0;
    if (attacker.controller === 1) {
      const currentAttack = effectiveAtk(attacker), reduced = Math.ceil(currentAttack / 2);
      return currentAttack > battleStat(defender) && (reduced <= battleStat(defender) ||
        currentAttack - battleStat(defender) >= this.state.lp[0] && reduced - battleStat(defender) < this.state.lp[0]) ||
        currentAttack - reduced >= 1500 && isAttackPos(defender) ? 870 : 0;
    }
    if (isAttackPos(defender) && this.battleValue(attacker, { ...defender, attack: Math.ceil(effectiveAtk(defender) / 2) }) > 0 &&
        (effectiveAtk(attacker) <= effectiveAtk(defender) || effectiveAtk(attacker) - Math.ceil(effectiveAtk(defender) / 2) >= this.state.lp[1]))
      return 865;
    return 0;
  }

  // ==================== CHAIN RESPONSE (OPCODE 16) ====================

  private selectChain(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();
    const passChoice = choices.find(c => c.label === L.pass);
    const forced = this.prompt.forced || !passChoice;

    let best: { choice: Choice; score: number; reason: string } | null = null;
    for (const ch of choices) {
      if (ch.label === L.pass) continue;
      const card = this.resolveCard(ch.card);
      if (!card) continue;
      const desc = ch.descriptionId ?? ch.card?.description;
      const s = this.scoreChainChoice(card, desc);
      if ((s.score > 0 || forced) && (!best || s.score > best.score)) {
        best = { choice: ch, score: s.score, reason: s.reason };
      }
    }

    if (best) {
      const pickedCard = this.resolveCard(best.choice.card);
      const pickedDesc = best.choice.descriptionId ?? best.choice.card?.description;
      if (pickedCard?.code === C.spLittleKnight) this.memory.spFirstTarget = '';
      if (pickedCard?.code === C.called) {
        const frame = this.utilityFrame();
        const instance = calledRevivalTargetInstance(pickedCard, frame);
        const code = instance?.code ?? drawInterruptionCounterTarget(pickedCard, frame) ?? calledEffectTarget(pickedCard, frame);
        this.memory.calledTarget = code ? { code, instance } : undefined;
      }
      if (pickedCard?.code === C.crossout) {
        const oppEntry = [...this.memory.chain].reverse().find(e => e.player === 1 && !e.negated);
        this.memory.crossoutTargetCode = oppEntry?.code ?? 0;
      }
      return this.decide(best.reason, { value: best.choice.value }, pickedCard, pickedDesc);
    }
    if (passChoice) {
      return this.decide('chain-pass', { value: passChoice.value });
    }
    return this.decide('chain-first-forced', { value: choices[0]!.value }, this.resolveCard(choices[0]!.card));
  }

  private scoreChainChoice(card: Card, desc?: number): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;
    const idx = descIndex(code, desc);
    const ownTurn = this.state.turnPlayer === 0;
    const last = this.memory.chain[this.memory.chain.length - 1];
    const oppChaining = !!last && last.player === 1 && !last.negated;
    const oppThreat = oppChaining ? this.evaluateOppChainThreat(last) : 0;

    if (loc === MZ && this.isFieldDisabled(card, desc)) return { score: -100, reason: 'hold-disabled-monster' };
    if (loc === SZ && this.memory.impermColumns.has(card.sequence)) return { score: -100, reason: 'avoid-imperm-column' };
    if (code === C.nightingale && loc === MZ && idx === 0)
      return { score: this.nightingaleDefense(card), reason: 'chain-nightingale-protection' };
    if (code === C.mannequinCat && loc === MZ && idx === 1)
      return { score: this.oppMZ.some(c => isFaceUp(c) && this.catRecruitValue(c) >= 90) ? 810 : -20,
        reason: 'chain-mannequin-cat-recruit' };
    if (code === C.gtDullahan && loc === MZ && idx === 0) {
      const score = this.dullahanValue(card);
      return { score, reason: 'chain-dullahan-battle' };
    }

    // 1. MANDATORY / FREE TRIGGER EFFECTS (ALWAYS YES!)
    // Purrely ① excavate, Purrelyly ① search, My Friend ② recover, Street ② SS, Street ③ End Phase attach!
    if (code === C.purrely && loc === MZ) return { score: 980, reason: 'chain-purrely-excavate' };
    if (code === C.purrelyly && loc === MZ) return { score: 985, reason: 'chain-purrelyly-search' };
    if (code === C.myFriend && loc === SZ) return { score: 970, reason: 'chain-myfriend-recover' };
    if (code === C.street && loc === SZ) return { score: 975, reason: 'chain-street-trigger' };
    // Sleepy Memory granted Standby Phase Draw! (desc = C.sleepy * 16 + 1) -> ALWAYS DRAW!!
    if (ALL_PURRELY_XYZ.has(code) && loc === MZ && desc === C.sleepy * 16 + 1) {
      return { score: 995, reason: 'chain-sleepy-standby-draw' };
    }
    // Rank 2 Epurrely ② chain-attach to our own Purrely Quick-Play!
    if (RANK2_PURRELY.has(code) && loc === MZ && idx === 1) {
      // Epurrely Noir sets Leap > Plump builds mats > Beauty > Happiness
      const bonus = code === C.eNoir && !this.hasSetLeap() ? 25 : code === C.ePlump ? 15 : 0;
      return { score: 960 + bonus, reason: `chain-r2-attach-${code}` };
    }
    // Nimble Angler / Nimble Beaver / Fabled Lurrie / Spright Blue / Jet / Sprind / Lacrima Fusion / Dullahan GY / Epurrely Happiness battle search!
    if (code === C.nimbleAngler || code === C.nimbleBeaver || code === C.lurrie ||
        code === C.sprightBlue || code === C.sprightJet || code === C.sprightSprind ||
        code === C.lacrimaFusion || code === C.aerialEater && loc === MZ && idx === 0 ||
        code === C.necroquip && loc === MZ && idx === 0 || code === C.gtDullahan && loc === GY ||
        (code === C.eHappiness && idx === 0) || (code === C.exHappiness && idx === 2)) {
      return { score: 965, reason: `chain-trigger-${code}` };
    }

    if (code === C.leap && loc === GY) {
      const low = this.deckPurrelyCount() <= 1;
      const target = this.ownGY.some(c => LV1_PURRELY.has(c.code));
      const hasRevive = this.hasFaceUpStreet() && (this.threatened(this.ownMZ.find(c => ALL_PURRELY_XYZ.has(c.code)) ?? card));
      return { score: low && target && !hasRevive ? 780 : -20, reason: 'chain-leap-recycle-starters' };
    }
    if (code === C.leap && loc === SZ) {
      const ready = this.leapReady();
      return { score: ready ? 890 : -20, reason: ready ? 'chain-leap-rankup-exnoir' : 'hold-leap' };
    }

    // 3. NEGATES (Utopic Draco Future, D/D/D Wave High King Caesar, Spright Red, Spright Carrot)
    if (code === C.utopicDraco && loc === MZ && oppChaining) {
      if (oppThreat >= 45 && !publicActivationNegationProtected(last)) {
        return { score: 920, reason: 'chain-draco-future-negate' };
      }
      return { score: -20, reason: 'hold-draco-future' };
    }
    if (code === C.dddCaesar && loc === MZ && oppChaining) {
      if (oppThreat >= 40) {
        return { score: 915, reason: 'chain-caesar-negate-ss' };
      }
      return { score: -20, reason: 'hold-caesar' };
    }
    if ((code === C.sprightRed || code === C.sprightCarrot) && loc === MZ && oppChaining) {
      const hasOtherTribute = this.ownMZ.some(m => m !== card && !BOSS_PROTECTED.has(m.code) && !RANK2_PURRELY.has(m.code));
      if (oppThreat >= 45 && (hasOtherTribute || oppThreat >= 70)) {
        return { score: 905, reason: `chain-spright-negate-${code}` };
      }
      return { score: -20, reason: `hold-spright-negate-${code}` };
    }

    // 4. EXPURRELY NOIR ② Quick Spin (detach 2 -> spin 1 opp card on field or GY to bottom of Deck!)
    if (code === C.exNoir && loc === MZ && !ownTurn) {
      const mats = this.materialCount(card);
      const oppFieldThreats = this.oppMZ.filter(m => isFaceUp(m) && (battleStat(m) >= 1800 || publicFieldRemovalValue(m, new Set(), { mode: 'return' }) >= 50));
      const oppBackrowThreats = this.oppSZ.filter(s => publicFieldRemovalValue(s, new Set(), { mode: 'return' }) >= 55);
      // 7+ mats: spinning keeps us >= 5 mats (UNAFFECTED!) -> spin generously!
      if (mats >= 7) {
        if (oppThreat >= 45 || oppFieldThreats.length > 0 || oppBackrowThreats.length > 0) {
          return { score: 885, reason: 'chain-exnoir-spin-safe' };
        }
      } else if (mats >= 5) {
        // 5-6 mats: STAY UNAFFECTED unless opponent threatens a game-ending card (>=75) or can beat 2800 DEF in battle!
        const canBeatNoirInBattle = this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= effectiveDef(card));
        if (oppThreat >= 75 || canBeatNoirInBattle) {
          return { score: 865, reason: 'chain-exnoir-spin-critical' };
        }
      } else if (mats >= 2) {
        // Already < 5 mats (no longer unaffected) -> spin threats proactively!
        if (oppThreat >= 50 || oppFieldThreats.length > 0 || oppBackrowThreats.length > 0) {
          return { score: 855, reason: 'chain-exnoir-spin-lowmat' };
        }
      }
      return { score: -20, reason: 'hold-exnoir-spin' };
    }

    // 5. Epurrely Plump ① Quick GY Attach (if Delicious attached) — disrupt opponent GY S/T OR reach 5 mats!
    if (code === C.ePlump && loc === MZ && idx === 0 && !ownTurn) {
      const hasOppGyST = this.oppGY.some(isSpellOrTrap);
      const mats = this.materialCount(card);
      if (hasOppGyST || (mats < 5 && this.ownGY.some(isSpellOrTrap))) {
        return { score: 865, reason: 'chain-plump-quick-attach' };
      }
      return { score: -20, reason: 'hold-plump-quick' };
    }

    // 6. Epurrely Beauty ① Quick Negate (if Pretty attached)
    if (code === C.eBeauty && loc === MZ && idx === 0 && !ownTurn) {
      if (oppThreat >= 45 || this.oppMZ.some(m => isFaceUp(m) && !m.disabled && publicNegationTargetValue(m) >= 55)) {
        return { score: 860, reason: 'chain-beauty-quick-negate' };
      }
      return { score: -20, reason: 'hold-beauty-quick' };
    }

    // 7. Spright Double Cross / I:P Masquerena / S:P Little Knight / Zeus Quick Wipe
    if (code === C.sprightDoubleCross && loc === SZ && !ownTurn) {
      const scores = this.doubleCrossScores();
      const value = desc != null && idx >= 0 && idx <= 2 ? scores[idx] : Math.max(...scores);
      return value >= 60 ? { score: 780 + value, reason: 'chain-double-cross' } :
        { score: -20, reason: 'hold-double-cross' };
    }
    if (code === C.ipMasq && loc === MZ && !ownTurn) {
      if (this.hasExtraCard(C.spLittleKnight) && (this.oppMZ.length >= 2 || isBattlePhase(this.state.phase) || oppThreat >= 60)) {
        return { score: 830, reason: 'chain-ip-into-sp' };
      }
      return { score: -20, reason: 'hold-ip-masq' };
    }
    if (code === C.spLittleKnight && loc === MZ) return { score: this.spValue(idx), reason: 'chain-sp-banish' };
    if (code === C.zeus && loc === MZ) {
      const use = zeusReload(desc) || zeusWipe({ ...card, overlays: this.materialCodesOf(card) }, this.memory.chain, this.wipeValue(card, false, oppThreat) >= 55);
      return { score: use ? 970 : -20, reason: use ? 'chain-zeus' : 'hold-zeus' };
    }

    // Shifter is worth committing when the opponent needs the graveyard and our hand can Xyz without it.
    if (code === C.shifter && loc === HAND && !ownTurn) {
      const ownHandRoute = this.ownHand.some(c => c.code === C.purrely) &&
        this.ownHand.some(c => QUICK_PLAYS.has(c.code)) && this.ownHand.some(c => c.code === C.happy && this.hasExtraCard(C.eHappiness) ||
          c.code === C.sleepy && this.hasExtraCard(C.eNoir) || c.code === C.delicious && this.hasExtraCard(C.ePlump) ||
          c.code === C.pretty && this.hasExtraCard(C.eBeauty));
      const graveThreat = last && oppChaining && (last.location === GY ||
        publicEffectMovesFromGrave(last) || publicEffectSendsToGrave(last) ||
        graveReliantStarters.has(last.code));
      if (this.state.phase <= MAIN1 && graveThreat && (ownHandRoute || this.established()))
        return { score: 910, reason: 'chain-shifter' };
      return { score: -20, reason: 'hold-shifter' };
    }

    // 9. Called by the Grave / Crossout Designator
    if (code === C.called) {
      const frame = this.utilityFrame();
      if (drawInterruptionCounterTarget(card, frame)) {
        return { score: 935, reason: 'chain-called-counter-ht' };
      }
      if (oppChaining && calledEffectTarget(card, frame)) {
        return { score: 930, reason: 'chain-called-negate' };
      }
      if (!ownTurn && calledRevivalTargetInstance(card, frame)) {
        return { score: 780, reason: 'chain-called-gy' };
      }
      return { score: -20, reason: 'hold-called' };
    }
    if (code === C.crossout && oppChaining && last) {
      if (this.remainingInDeck(last.code) > 0 && HANDTRAPS.has(last.code)) {
        return { score: 935, reason: 'chain-crossout-counter' };
      }
      return { score: -20, reason: 'hold-crossout' };
    }

    if (code === C.droll || isDrawTax(code)) {
      if (code === C.maxx) {
        const worth = !ownTurn && !this.memory.drawLocked && !this.memory.ownTax &&
          (this.state.phase <= MAIN1 || oppChaining && publicEffectSpecialSummons(last));
        return { score: worth ? 910 : -20, reason: worth ? 'chain-maxx' : 'hold-maxx' };
      }
      if (code !== C.droll && this.state.phase > MAIN1) return { score: -20, reason: 'hold-late-mulcharmy' };
      const frame = this.utilityFrame();
      // During the early window, check the known summon source before committing a Mulcharmy.
      const responding = code !== C.droll && oppChaining && publicEffectSpecialSummons(last);
      const score = drawHandTrapScore(card, responding ? { ...frame, phase: BATTLE_START, chains: [last] } : frame, {
        drawLocked: this.memory.drawLocked, ownDrawTaxActive: this.memory.ownTax,
        opponentDrawTaxActive: this.memory.enemyTaxes.size > 0, canContinueWithoutSearch: false,
      });
      return { score: (score ?? 0) > 0 ? 725 + score! : -20, reason: 'chain-draw-handtrap' };
    }
    // 10. Standard Handtraps (Ash, Veiler, Imperm, Nibiru, Droll, Mourner, Ogre, Belle)
    if (HANDTRAPS.has(code) && (loc === HAND || loc === SZ)) {
      if (code === C.nibiru && !ownTurn) {
        if (this.wipeValue(card, true, oppThreat) >= 65) {
          return { score: 895, reason: 'chain-nibiru' };
        }
        return { score: -20, reason: 'hold-nibiru' };
      }
      if (code === C.mourner && !ownTurn) {
        if (this.oppMZ.some(m => isFaceUp(m) && publicNegationTargetValue(m) >= 50)) {
          return { score: 830, reason: 'chain-mourner' };
        }
        return { score: -20, reason: 'hold-mourner' };
      }
      const frame = this.utilityFrame();
      const htScore = standardHandTrapScore(card, frame, {
        stopDraw: () => this.ownHand.some(h => QUICK_PLAYS.has(h.code) || LV1_PURRELY.has(h.code) || h.code === C.myFriend),
        protectBoard: !!this.ownExpurrelyNoir() || this.ownMZ.some(m => BOSS_PROTECTED.has(m.code)),
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
      }) ?? 0;
      if (htScore > 0) {
        return { score: 800 + Math.min(120, htScore), reason: `chain-ht-${code}` };
      }
      if (oppChaining && last && oppThreat >= 55) {
        if (code === C.ash) return { score: 900, reason: `chain-ash-${last.code}` };
        if (code === C.imperm && last.location === MZ) return { score: 890, reason: `chain-imperm-${last.code}` };
        if (code === C.veiler && !ownTurn && last.location === MZ) return { score: 880, reason: `chain-veiler-${last.code}` };
      }
      return { score: -20, reason: `hold-ht-${code}` };
    }

    // 11. Set Quick-Play on opponent's turn ONLY to chain-attach to Rank 2 Epurrely if we need materials!
    if (QUICK_PLAYS.has(code) && loc === SZ && !ownTurn) {
      if (this.ownRank2Purrely().some(m => this.materialCount(m) < 5)) {
        return { score: 750, reason: `chain-set-qp-feed-r2-${code}` };
      }
      return { score: -20, reason: `hold-set-qp-${code}` };
    }

    return { score: -40, reason: `chain-hold-${code}` };
  }

  private evaluateOppChainThreat(entry: ChainEntry): number {
    const assessed = assessPublicEffect(entry);
    let score = assessed.priority ?? 50;
    if (publicEffectClearsBoard(entry) || publicEffectClearsBackrow(entry)) score = Math.max(score, 85);
    if (publicEffectSpecialSummons(entry)) score = Math.max(score, 65);
    if (entry.code === C.maxx || entry.code === C.ash || entry.code === C.nibiru || entry.code === C.imperm || entry.code === C.droll) {
      score = Math.max(score, 85);
    }
    return score;
  }

  // ==================== CONFIRMATIONS & OPTIONS (OPCODE 12, 13, 14) ====================

  private selectEffectYn(): Decision {
    const card = this.prompt.card;
    const resolved = this.resolveCard(card);
    const code = resolved?.code ?? card?.code ?? this.prompt.code ?? this.memory.lastActionCode;
    const promptDesc = this.prompt.description ?? resolved?.description ?? card?.description;

    const fieldCandidate = resolved?.location === MZ
      ? resolved
      : !card && !this.ownGY.some(c => c.code === code) && !this.ownHand.some(c => c.code === code) &&
          !this.ownSZ.some(c => c.code === code) && !this.ownBanished.some(c => c.code === code)
        ? this.ownMZ.find(c => c.code === code && this.isFieldDisabled(c, promptDesc))
        : undefined;
    if (fieldCandidate && fieldCandidate.controller === 0 && this.isFieldDisabled(fieldCandidate, promptDesc)) {
      return this.decide(`effyn-skip-disabled-${code}`, { value: 0 });
    }

    if (code === C.spLittleKnight) {
      const effect = descIndex(code, this.prompt.description ?? card?.description);
      const yes = this.spValue(effect) > 0;
      this.memory.spFirstTarget = '';
      return this.decide('effyn-sp-banish', { value: Number(yes) }, yes ? card ?? {
        code, controller: 0, location: MZ, sequence: -1,
      } : undefined, this.prompt.description ?? card?.description);
    }

    if (card && (code === C.zeus || code === C.nightingale || code === C.mannequinCat)) {
      const desc = this.prompt.description ?? card.description;
      const yes = this.scoreChainChoice(this.resolveCard(card) ?? card, desc).score > 0;
      return this.decide(`effyn-${code}`, { value: Number(yes) }, yes ? card : undefined, desc);
    }
    // Always trigger positive Purrely / Sub-engine effects
    if (code === C.purrely || code === C.purrelyly || code === C.myFriend || code === C.street ||
        code === C.ePlump || code === C.eNoir || code === C.eBeauty || code === C.eHappiness ||
        code === C.exNoir || code === C.exHappiness ||
        code === C.nimbleAngler || code === C.nimbleBeaver || code === C.lurrie ||
        code === C.sprightBlue || code === C.sprightJet || code === C.sprightSprind ||
        code === C.gtDullahan || code === C.gtAngel || code === C.lacrimaFusion ||
        code === C.aerialEater && descIndex(code, this.prompt.description ?? card?.description) === 0 || code === C.necroquip) {
      return this.decide(`effyn-yes-${code}`, { value: 1 }, card);
    }
    return this.decide(`effyn-default-yes-${code}`, { value: 1 }, card);
  }

  private resolvingEffect(): ChainEntry | undefined {
    return this.memory.chain.find(e => e.index === this.memory.solving && e.player === 0 && !e.negated);
  }

  private selectYesNo(): Decision {
    const desc = this.prompt.description ?? 0;
    const described = desc >>> 4;
    const code = (KNOWN_CODES.has(described) ? described : 0) || this.resolvingEffect()?.code ||
      this.prompt.code || this.prompt.card?.code || this.memory.lastActionCode;

    // 1. Purrely ① excavate: "Add 1 excavated Purrely S/T to hand?" -> ALWAYS YES!
    if (code === C.purrely) {
      return this.decide('yesno-purrely-add', { value: 1 });
    }

    // 2. Purrely Quick-Play Spells: "Discard 1 card and Special Summon 1 Lv1 Purrely from Deck?"
    if (QUICK_PLAYS.has(code)) {
      // ALWAYS YES if we have Angler/Lurrie in hand, or < 4 monsters and a discardable card (not dropping our last critical handtrap when we already have Expurrely Noir!)
      const hasBestDiscard = this.ownHand.some(h => h.code === C.nimbleAngler || h.code === C.lurrie);
      const hasExNoir = !!this.ownExpurrelyNoir();
      const nonHandtrapCount = this.ownHand.filter(h => !HANDTRAPS.has(h.code)).length;
      const tax = this.state.turnPlayer === 0 ? this.summonTax(DECK) : 0;
      const canRecover = !tax || !this.established() &&
        (this.ownMZ.some(c => !c.disabled && c.code === C.purrelyly && this.ownHand.some(h => QUICK_PLAYS.has(h.code))) ||
         this.summonTax(EXTRA) + tax < 2 || this.recruitToInteraction(code) || this.state.lp[0] <= 1800 && !this.ownMZ.length);
      const shouldSS = !this.isLockedTo2() && canRecover && (this.deckPurrelyCount() > 0 || !this.deck.main.length) &&
        (hasBestDiscard && this.memory.shifterUntil < this.state.turn
        || (!hasExNoir && this.ownHand.length >= 1 && this.ownMZ.length < 5)
        || (nonHandtrapCount >= 1 && this.ownMZ.length < 4));
      return this.decide(`yesno-qp-ss-${shouldSS ? 1 : 0}`, { value: shouldSS ? 1 : 0 });
    }

    // 3. Epurrely Noir ②: "Set 1 Purrely Trap from Deck?" -> ALWAYS YES!
    if (code === C.eNoir) {
      return this.decide('yesno-enoir-set-trap', { value: 1 });
    }

    // 4. Epurrely Plump ②: "Banish 1 monster on the field until End Phase?"
    // Only YES if opponent has a monster! NEVER banish our own monster!
    if (code === C.ePlump) {
      const yes = this.oppMZ.length > 0 ? 1 : 0;
      return this.decide(`yesno-plump-banish-${yes}`, { value: yes });
    }

    // 5. Epurrely Beauty ②: "Change battle position of 1 opponent monster?" -> YES if opp has monster
    if (code === C.eBeauty) {
      const yes = this.oppMZ.length > 0 ? 1 : 0;
      return this.decide(`yesno-beauty-pos-${yes}`, { value: yes });
    }

    // 6. Epurrely Happiness ①/②: halve ATK / bounce opp S/T -> YES if opp has target!
    if (code === C.eHappiness) {
      const yes = (descIndex(code, desc) === 2 ?
        this.oppMZ.some(c => isFaceUp(c) && effectiveAtk(c) > 0) :
        this.oppSZ.length > 0 || this.oppMZ.some(c => isSpellOrTrap(c))) ? 1 : 0;
      return this.decide(`yesno-ehappiness-${yes}`, { value: yes });
    }

    // 7. Ghostrick Shot ①: "Flip 1 face-down Ghostrick monster to face-up ATK?" -> NO (we don't run face-down Ghostricks)
    if (code === C.gtShot) {
      return this.decide('yesno-gt-shot-flip-no', { value: 0 });
    }

    // 8. Attack replay confirmation
    if (desc === 30 || desc === 31) {
      const attacker = this.resolveCard(this.memory.attackSource);
      const legal = attacker && (!this.oppMZ.length ? !this.memory.directAttackLocked :
        this.oppMZ.some(c => this.battleValue(attacker, c) > 0));
      return this.decide('yesno-attack-replay', { value: Number(!!legal) });
    }

    return this.decide('yesno-default-yes', { value: 1 });
  }

  private selectOption(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.decide('option-0', { value: 0 });
    const code = this.prompt.code ?? this.memory.lastActionCode;

    // Lacrima Fusion (46640168) ①: choices[0] = add to hand, choices[1] = Special Summon from GY (for D/D/D Caesar!)
    if (code === C.lacrimaFusion && choices.length >= 2) {
      const canSS = this.ownMZ.length < 5;
      const pick = canSS ? choices[1]! : choices[0]!;
      return this.decide(`option-lacrima-${canSS ? 'ss' : 'hand'}`, { value: pick.value });
    }

    const chooseMode = (reason: string, scores: readonly number[], names: readonly string[]) => {
      const offered = choices.map(choice => ({
        choice, mode: descIndex(code, choice.descriptionId ?? Number(choice.label)),
      })).filter(x => names[x.mode] !== undefined)
        .sort((a, b) => scores[b.mode] - scores[a.mode]);
      const best = offered[0];
      if (!best) throw new Error(`Purrely has no recognized option for ${code}`);
      return this.decide(`option-${reason}-${names[best.mode]}`, { value: best.choice.value });
    };

    if (code === C.talents) {
      const hasBigOpp = this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2400);
      return chooseMode('talents', [80, hasBigOpp && this.state.turn > 1 ? 100 : 40, 50], ['draw2', 'steal', 'handrip']);
    }
    if (code === C.necroquip)
      return chooseMode('necroquip', [0, 50, 100], ['', 'equip', 'draw']);

    // Pot of Prosperity: banish 3 vs banish 6 -> prefer 6 if extra has plenty of fodder (e.g. >= 10), else 3
    if (code === C.prosperity && choices.length >= 2) {
      const pick6 = this.ownExtra.length >= 11;
      const pick = pick6 ? choices[choices.length - 1]! : choices[0]!;
      return this.decide(`option-prosperity-${pick6 ? 6 : 3}`, { value: pick.value });
    }

    if (code === C.sprightDoubleCross)
      return chooseMode('double-cross', this.doubleCrossScores(), ['attach', 'steal', 'revive']);

    return this.decide('option-first', { value: choices[0]!.value });
  }

  // ==================== POSITION, PLACES, COUNTERS, ANNOUNCE ====================

  private selectPosition(): Decision {
    const code = this.prompt.code ?? this.prompt.card?.code ?? this.memory.lastActionCode;
    const opts = this.prompt.choices ?? [];
    const legalValues = opts.length > 0 ? opts.map(o => o.value) : [1, 4, 8, 2].filter(v => ((this.prompt.mode ?? 5) & v) !== 0);
    const has = (v: number) => legalValues.includes(v);

    let wanted = 1; // ATK
    if (code === C.exNoir) {
      // Expurrely Noir: ATK if Turn > 1 Main 1 and opponent has open board (chip/lethal!), otherwise 2800 DEF wall!
      wanted = (this.state.turn > 1 && this.state.turnPlayer === 0 && this.state.phase === MAIN1 && this.oppMZ.length === 0) ? 1 : 4;
    } else if (code === C.ePlump || code === C.eNoir) {
      // Plump / Epurrely Noir: DEF on Turn 1 / opp turn / Main 2, ATK on Turn > 1 Main 1 open board!
      wanted = (this.state.turn > 1 && this.state.turnPlayer === 0 && this.state.phase === MAIN1 && this.oppMZ.length === 0) ? 1 : 4;
    } else if (code === C.nightingale) {
      // Nightingale attacks directly in Main 1 -> ATK!
      wanted = this.state.turn > 1 && this.state.phase === MAIN1 ? 1 : 4;
    } else if (this.state.turn === 1 || this.state.turnPlayer === 1) {
      // Turn 1 or Opponent's turn: DEF for small bodies & Epurrely Rank 2s (dodge Lightning Storm & protect LP!)
      if (LV1_PURRELY.has(code) || RANK2_PURRELY.has(code) || code === C.nimbleBeaver || code === C.nimbleAngler || code === C.lurrie || code === C.gtDullahan || code === C.gtAngel) {
        wanted = 4;
      }
    } else if (LV1_PURRELY.has(code) || code === C.nimbleBeaver || code === C.nimbleAngler) {
      wanted = 4;
    }

    const picked = [wanted, wanted === 1 ? 4 : 1, 8, 2].find(has) ?? legalValues[0] ?? 1;
    return this.decide(`pos-${picked}`, { value: picked });
  }

  private selectPlace(): Decision {
    const places = this.prompt.places ?? [];
    if (places.length === 0) return this.decide('place-empty', { indices: [] });
    const count = Math.max(1, this.prompt.count ?? 1);
    const act = this.memory.lastActionCode;

    const scored = places.map((p, idx) => {
      let sc = p.controller === 0 ? 100 : 0;
      if (this.prompt.opcode === 24) {
        sc = (p.controller === 1 ? 100 : 0) + (p.location === MZ ? 30 : 0);
      } else if (p.location === MZ) {
        // For Anima: pick EMZ (seq 5 or 6) that points to an opponent monster (opp seq 3 or 1)!
        if (act === C.anima && (p.sequence === 5 || p.sequence === 6)) {
          const oppSeq = p.sequence === 5 ? 3 : 1;
          sc += this.oppMZ.some(m => m.sequence === oppSeq) ? 100 : 10;
        } else {
          sc += p.sequence < 5 ? 40 : 25;
        }
      } else {
        const oppSameCol = this.oppSZ.some(s => s.sequence === (4 - (p.sequence ?? 0)));
        sc += (p.sequence < 5 ? 40 : 0) + (oppSameCol ? -12 : 10) - Math.abs(p.sequence - 2);
        if (p.controller === 0 && p.location === SZ && this.memory.impermColumns.has(p.sequence)) sc -= 1000;
      }
      return { idx, sc };
    });
    scored.sort((a, b) => b.sc - a.sc || a.idx - b.idx);
    return this.decide('place-select', { indices: scored.slice(0, Math.min(count, scored.length)).map(s => s.idx) });
  }

  private selectCounter(): Decision {
    const count = this.prompt.count ?? 1;
    const cards = this.prompt.cards ?? [];
    const counts = cards.map(() => 0);
    let rem = count;
    for (let i = 0; i < cards.length && rem > 0; i++) {
      const avail = Math.max(0, cards[i]!.available ?? rem);
      const take = Math.min(avail, rem);
      counts[i] = take;
      rem -= take;
    }
    return this.decide('counters-select', { counts });
  }

  private selectOrder(): Decision {
    const cards = this.prompt.cards ?? [];
    return this.decide('order-default', { indices: cards.map((_, i) => i) });
  }

  private announceCard(): Decision {
    const announce = this.prompt.announceCards ?? [];
    const lastOpp = [...this.memory.chain].reverse().find(e => e.player === 1 && !e.negated);
    if (this.memory.lastActionCode === C.crossout) {
      const targetCode = this.memory.crossoutTargetCode || lastOpp?.code || 0;
      if (targetCode && this.remainingInDeck(targetCode) > 0) {
        const match = announce.find(c => c.code === targetCode);
        if (match) return this.decide(`announce-counter-${match.code}`, { value: match.code });
        return this.decide(`announce-counter-${targetCode}`, { value: targetCode });
      }
      const inDeck = announce.find(c => this.remainingInDeck(c.code) > 0);
      if (inDeck) return this.decide(`announce-crossout-indeck-${inDeck.code}`, { value: inDeck.code });
    }
    if (lastOpp) {
      const match = announce.find(c => c.code === lastOpp.code);
      if (match) return this.decide(`announce-counter-${match.code}`, { value: match.code });
    }
    const pick = announce.find(c => c.code === C.ash || c.code === C.maxx) ?? announce[0];
    return this.decide('announce-card', { value: pick?.code ?? C.ash });
  }

  private announceRaceOrAttrib(): Decision {
    const choices = this.prompt.choices ?? [];
    const count = Math.max(1, this.prompt.count ?? 1);
    if (this.prompt.kind === 'bits' || (this.prompt.count !== undefined && this.prompt.kind !== 'choice')) {
      return this.decide('announce-attr-race', { indices: Array.from({ length: Math.min(count, choices.length) }, (_, i) => i) });
    }
    return this.decide('announce-attr-race', { value: choices[0]?.value ?? 1 });
  }

  private announceNumber(): Decision {
    const choices = this.prompt.choices ?? [];
    return this.decide('announce-num-0', { value: choices[0]?.value ?? 0 });
  }

  // ==================== SUM SELECTION (OPCODE 23) ====================

  private selectSum(): Decision {
    const cards = this.prompt.cards ?? [];
    const mandatory = this.prompt.mandatory ?? [];
    const target = this.prompt.target ?? 0;
    const min = Math.max(0, this.prompt.min ?? 1);
    const max = Math.min(cards.length, this.prompt.mode ? cards.length : this.prompt.max || cards.length);
    const mode = this.prompt.mode ?? 0;

    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [i, c] of [...mandatory, ...cards].entries()) {
      if (c.parameter === undefined) throw new Error('Purrely SELECT_SUM is missing a material value');
      const fixed = i < mandatory.length;
      const low = c.parameter & 0x80000000 ? c.parameter & 0x7fffffff : c.parameter & 0xffff;
      const high = c.parameter & 0x80000000 ? low : (c.parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      const value = fixed ? 0 : this.scoreMaterial(this.resolveCard(c) ?? c);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const v of mode ? [Math.max(low, high)] : new Set([low, high])) {
          const total = g.total + v, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if (mode ? floor - least >= target : total > target) continue;
          const indices = fixed ? g.indices : [...g.indices, i - mandatory.length];
          const key = mode ? `${indices.length}:${total}:${floor}:${least}` : `${indices.length}:${total}`;
          const score = g.score + value;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, total, floor, least, score });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) throw new Error(`Purrely SELECT_SUM has no legal group for ${target}`);
    return this.decide(mode ? 'sum-at-least' : 'sum-exact', { indices: best.indices });
  }

  // ==================== CARD SELECTION (OPCODES 15, 20, 26) ====================

  private selectCards(): Decision {
    const op = this.prompt.opcode;
    const rawCards = this.prompt.cards ?? [];
    const cards = rawCards.map(c => this.resolveCard(c) ?? c);
    const selected = (this.prompt.selected ?? []).map(c => this.resolveCard(c) ?? c);
    const min = Math.max(0, this.prompt.min ?? 1);
    const nativeMax = this.prompt.max ?? min;
    const max = Math.min(cards.length, Math.max(min, nativeMax));
    const hint = typeof this.prompt.hint === 'number' ? this.prompt.hint : 0;
    const resolving = this.resolvingEffect();
    const pending = this.memory.chain.at(-1);
    const source = resolving ?? (pending?.player === 0 && !pending.negated ? pending : undefined);
    const act = resolving?.code || this.prompt.code || this.prompt.card?.code ||
      this.memory.lastActionCode || source?.code || 0;
    const effect = descIndex(act, source?.code === act ? source.description :
      this.prompt.description ?? this.memory.lastActionDesc);

    if (op === 20) {
      const groups = new Map<number, { indices: number[]; score: number }>([[0, { indices: [], score: 0 }]]);
      cards.forEach((c, i) => {
        const value = this.scoreMaterial(c);
        for (const [total, group] of [...groups]) {
          if (group.indices.length >= nativeMax) continue;
          const next = Math.min(min, total + (c.tribute ?? 1));
          const existing = groups.get(next);
          const indices = [...group.indices, i], score = group.score + value;
          if (!existing || indices.length < existing.indices.length ||
              indices.length === existing.indices.length && score > existing.score) groups.set(next, { indices, score });
        }
      });
      const group = groups.get(min);
      if (!group) {
        if (this.prompt.cancelable) return this.decide('tribute-no-legal-group', { cancel: true });
        throw new Error('Purrely SELECT_TRIBUTE has no legal group');
      }
      return this.decide('tribute-by-release-value', { indices: group.indices });
    }

    // OPCODE 26 (MSG_SELECT_UNSELECT_CARD): pick 1 card at a time via { indices: [idx] }, or finish via { cancel: true }!
    if (op === 26) {
      if (this.prompt.finishable) {
        if (act === C.leap && hint === H.deck && selected.length < 3 && cards.some(c => LV1_PURRELY.has(c.code))) {
          const starters = cards.filter(c => LV1_PURRELY.has(c.code));
          const best = starters.sort((a, b) => this.remainingInDeck(a.code) - this.remainingInDeck(b.code))[0]!;
          return this.decide('unselect-leap-recycle-starter', { indices: [cards.indexOf(best)] });
        }
        // For Plump GY attach (up to 2), keep picking up to 2 if there is another good S/T!
        if (act === C.ePlump && selected.length < 2 && cards.length > 0) {
          const bestIdx = this.pickBestIndices(cards, 1, 1, hint, act, effect)[0];
          if (bestIdx !== undefined) return this.decide('unselect-plump-more', { indices: [bestIdx] });
        }
        // For My Friend Purrely ② recover (up to 3), keep picking!
        if (act === C.myFriend && selected.length < 3 && cards.length > 0) {
          const bestIdx = this.pickBestIndices(cards, 1, 1, hint, act, effect)[0];
          if (bestIdx !== undefined) return this.decide('unselect-myfriend-more', { indices: [bestIdx] });
        }
        return this.decide('unselect-finish', { cancel: true });
      }
      if (cards.length === 0) return this.decide('unselect-cancel', { cancel: true });
      const idx = this.pickBestIndices(cards, 1, 1, hint, act, effect)[0] ?? 0;
      return this.decide('unselect-pick', { indices: [idx] });
    }

    if (cards.length === 0) return this.decide('select-empty', { indices: [] });

    // Battle Phase attack target selection
    if (op === 15 && (hint === H.attack || !hint && this.memory.lastAttackCode !== 0 &&
      act === this.memory.lastAttackCode) && isBattleAttackTargetPrompt(this.state.turnPlayer === 0,
      isBattlePhase(this.state.phase), this.memory.chain.length, min, nativeMax, cards)) {
      const attacker = this.resolveCard(this.memory.attackSource);
      if (!attacker) throw new Error('Purrely attack selection missing attacker');
      const ranked = cards.map((c, i) => {
        const value = this.battleValue(attacker, c);
        const plan = this.happinessPlan(attacker, c);
        return { i, sc: value <= 0 ? value : value + plan.damage / 40 + plan.searches * 45 };
      }).sort((a, b) => b.sc - a.sc);
      if (ranked[0]!.sc <= 0 && this.prompt.cancelable)
        return this.decide('cancel-unsafe-attack', { cancel: true });
      return this.decide('select-battle-target', { indices: [ranked[0]!.i] });
    }
    if (act === C.spLittleKnight && effect !== 1 && expandFieldFirstSelection(this.prompt, hint) &&
        cards.every(c => c.controller === 0) && this.oppGY.length)
      return this.decide('sp-expand-to-opposing-graveyard', { cancel: true });

    // Decide desired count (between min and max)
    let want = min;
    if (max > min) {
      if (act === C.leap && cards.every(c => c.location === GY)) {
        want = Math.min(max, Math.max(min, cards.filter(c => LV1_PURRELY.has(c.code)).length));
      } else if (act === C.ePlump || act === C.myFriend || act === C.leap || act === C.nimbleAngler || act === C.eNoir) {
        want = max; // Attach 2 S/Ts, recover 3 Quick-Plays, recycle 3 Purrely, SS 2 Beavers, bounce 2 opp cards!
      } else if (hint === H.destroy || hint === H.banish || hint === H.bounce) {
        const oppCount = cards.filter(c => c.controller === 1).length;
        want = Math.min(max, Math.max(min, oppCount));
      }
    }

    const indices = this.pickBestIndices(cards, min, want, hint, act, effect);
    if (act === C.spLittleKnight && effect === 1 && !this.memory.spFirstTarget && cards[indices[0]]?.controller === 0)
      this.memory.spFirstTarget = cardKey(cards[indices[0]]);
    return this.decide(`select-cards-${act || hint}`, { indices });
  }

  private pickBestIndices(cards: Card[], min: number, want: number, hint: number, act: number, effect: number): number[] {
    // Special case: My Friend Purrely ① — reveal 3 Purrely cards from Deck!
    // Priority 1: If we have 3+ combined copies of {Sleepy, Delicious} in Deck, reveal 3 of them (EVERY random outcome is god-tier: Plump or Epurrely Noir + Sleepy draws!)
    // Priority 2: Otherwise if we have 3 copies of the SAME Quick-Play in Deck, pick all 3 to guarantee it!
    if (act === C.myFriend && cards.length >= 3 && min === 3 && cards.every(c => c.controller === 0 && c.location === DECK)) {
      const happy = cards.flatMap((c, i) => c.code === C.happy ? [i] : []);
      if (happy.length >= 3 && this.happySearchValue(act) > 0) return happy.slice(0, 3);
      const eliteIdx: number[] = [];
      cards.forEach((c, i) => {
        if (c.code === C.delicious || c.code === C.sleepy) eliteIdx.push(i);
      });
      if (eliteIdx.length >= 3) return eliteIdx.slice(0, 3);
      const byCode = new Map<number, number[]>();
      cards.forEach((c, i) => {
        const arr = byCode.get(c.code) ?? [];
        arr.push(i);
        byCode.set(c.code, arr);
      });
      const preferredOrder = [C.sleepy, C.delicious, C.pretty, C.happy, C.street, C.purrely, C.purrelyly];
      for (const code of preferredOrder) {
        const arr = byCode.get(code);
        if (arr && arr.length >= 3) return arr.slice(0, 3);
      }
    }

    const scored = cards.map((c, idx) => ({ idx, sc: this.scoreCandidate(c, hint, act, effect) }));
    scored.sort((a, b) => b.sc - a.sc || a.idx - b.idx);
    const chosen: number[] = [];
    for (const item of scored) {
      if (chosen.length >= want) break;
      if (chosen.length >= min && item.sc <= 0) break;
      chosen.push(item.idx);
    }
    return chosen;
  }

  private scoreCandidate(c: Card, hint: number, act: number, effect: number): number {
    const code = c.code;
    const ctrl = c.controller ?? 0;
    const loc = c.location ?? 0;

    if (act === C.typhon && loc === MZ && hint === 505) return typhonReturn(c);
    if (act === C.spLittleKnight && (hint === H.banish || hint === 575 ||
        effect === 1 && loc === MZ && this.prompt.cancelable !== true) && (loc === MZ || loc === SZ || loc === GY)) {
      if (ctrl === 1) {
        const keepsLethal = effect !== 1 && this.state.turnPlayer === 0 && this.state.phase === MAIN1 &&
          this.spBattleDamage(this.oppMZ, this.memory.directAttackLocked) >= this.state.lp[1] &&
          this.spBattleDamage(this.oppMZ.filter(m => cardKey(m) !== cardKey(c)), true) >= this.state.lp[1];
        return 1500 + Number(keepsLethal) * 5000 +
          (loc === GY ? publicGraveRemovalValue(c) : publicFieldRemovalValue(c, undefined, { mode: 'banish' }));
      }
      if (effect !== 1 || this.memory.spFirstTarget === cardKey(c)) return -1200;
      if (this.memory.spFirstTarget) return this.threatened(c) ? 1750 : -1200;
      return this.threatened(c) ? 1850 : code === C.spLittleKnight ? 1400 : 400;
    }
    if (act === C.mannequinCat) {
      if (ctrl === 1 && (loc === MZ || loc === GY)) return this.catRecruitValue(c) * 10 - effectiveAtk(c) / 40;
      if (ctrl === 0 && (loc === DECK || loc === HAND || loc === GY)) return 1000 + this.doubleCrossRevive(c);
    }
    if (act === C.called && ctrl === 1 && loc === GY && this.memory.calledTarget) {
      const target = this.memory.calledTarget;
      return code === target.code && (!target.instance || c.sequence === target.instance.sequence) ? 3400 : 0;
    }
    if (act === C.eHappiness && effect === 0 && loc === MZ && hint === H.faceup) {
      if (ctrl === 0 || !isAttackPos(c)) return -500;
      const attacker = this.resolveCard(this.memory.attackSource) ?? this.ownMZ.find(x => x.code === C.eHappiness);
      if (!attacker || this.battleValue({ ...attacker, attack: 100000 }, c) <= 0) return -200;
      const plan = this.happinessPlan(attacker, c, 0, true);
      return 1000 + plan.damage / 15 + plan.searches * 110 + effectiveAtk(c) / 50;
    }
    if (act === C.gtDullahan && loc === MZ && hint !== H.xyz) {
      const target = this.state.turnPlayer === 1 ? this.memory.attackingCard : this.memory.attackTarget;
      if (target?.controller === ctrl && target.sequence === c.sequence) return 2000 + effectiveAtk(c);
      return ctrl === 1 && isFaceUp(c) ? 900 + effectiveAtk(c) : -600;
    }
    if ((act === C.requiem || act === C.sequence) && hint === H.equip && loc === MZ && ctrl === 0)
      return cardKey(c) === cardKey(this.smithEquipHost()) ? 1700 : 700 + effectiveAtk(c) / 20;
    // 1. Discard cost (Quick-Play Spells, Epurrely Noir, etc.)
    if (hint === H.discard || (ctrl === 0 && loc === HAND && (QUICK_PLAYS.has(act) || act === C.eNoir || act === C.tract))) {
      return this.scoreDiscardCost(c);
    }

    // 2. Pot of Prosperity Extra Deck banish cost
    if (act === C.prosperity && ctrl === 0 && loc === EXTRA) {
      return this.scoreProsperityBanish(c);
    }

    if (act === C.zeus && ctrl === 0 && loc === MZ) return this.zeusHost(c);
    // 3. Xyz / Link / Fusion Material selection
    if (hint === H.xyz || hint === H.release || act === C.utopicFuture || act === C.utopicDraco ||
        act === C.gtDullahan || act === C.gtAngel || act === C.exNoir || act === C.exHappiness ||
        act === C.zeus || act === C.downerd || act === C.nightingale ||
        act === C.giganticSpright || act === C.sprightSprind || act === C.ipMasq || act === C.spLittleKnight ||
        act === C.requiem || act === C.sequence || act === C.closedMoon || act === C.dddCaesar) {
      if (ctrl === 0 && loc === MZ) return this.scoreMaterial(c);
      if (ctrl === 0 && ((loc & OVERLAY) !== 0)) return this.scoreDetachMaterial(c);
    }

    // 4. Detaching Xyz materials (when prompt cards are in OVERLAY)
    if (ctrl === 0 && ((loc & OVERLAY) !== 0)) {
      return this.scoreDetachMaterial(c);
    }

    // 5. Deck / GY search / Special Summon / Attach selection
    if (ctrl === 0 && loc === DECK) {
      return this.scoreDeckPick(c, hint, act);
    }

    // 6. Extra Deck selection (Purrely ② / Purrelyly ② / Purrelyeap!? / Sequence Fusion!)
    if (ctrl === 0 && loc === EXTRA) {
      if (code === C.exNoir) return 1500;
      if (code === C.exHappiness) return this.state.turn > 1 && this.oppMZ.length > 0 ? 1400 : 800;
      if (code === C.ePlump) return 1350;
      if (code === C.eNoir) return !this.hasSetLeap() ? 1380 : 1280;
      if (code === C.eBeauty) return this.oppMZ.length > 0 ? 1320 : 1200;
      if (code === C.eHappiness) return this.happySearchValue(act) > 0 ? 1450 : this.state.turn > 1 ? 1300 : 1100;
      if (code === C.lacrimaFusion) return 1450;
      if (code === C.aerialEater) return 1200;
      return 900;
    }

    if (code === C.happy && (act === C.purrely && loc === HAND || act === C.purrelyly && loc === GY)) {
      const battle = this.happySearchValue(act);
      if (battle > 0) return battle;
    }
    // 7. Purrely ② reveal Quick-Play in hand!
    if (act === C.purrely && ctrl === 0 && loc === HAND && QUICK_PLAYS.has(code)) {
      // Delicious -> Plump (easiest 5-mat Noir!), Sleepy -> Epurrely Noir (sets Leap + draw!), Pretty -> Beauty, Happy -> Happiness
      if (code === C.sleepy && !this.hasSetLeap()) return 1350;
      if (code === C.delicious) return 1320;
      if (code === C.sleepy) return 1300;
      if (code === C.pretty) return 1250;
      if (code === C.happy) return 1200;
    }

    // 8. Purrelyly ② target Quick-Play in GY!
    if (act === C.purrelyly && ctrl === 0 && loc === GY && QUICK_PLAYS.has(code)) {
      if (code === C.delicious) return 1350;
      if (code === C.sleepy) return 1320;
      if (code === C.pretty) return 1250;
      if (code === C.happy) return 1200;
    }

    // 9. Epurrely Plump ① GY S/T attach (steal opponent's best GY S/T first, else attach our own Sleepy/Delicious/Pretty/Happy!)
    if (act === C.ePlump && loc === GY) {
      if (ctrl === 1) return 1080 + 3 * publicGraveRemovalValue(c);
      if (code === C.sleepy) return this.memory.drawLocked && this.state.phase <= 2 ? 1280 : 1370;
      if (code === C.delicious) {
        const host = this.ownMZ.find(m => m.code === C.ePlump);
        const stats = host && (this.materialCount(host) + 1) * 300 || 300;
        const matters = host && this.oppMZ.some(m => isFaceUp(m) && battleStat(m) >= effectiveAtk(host) &&
          battleStat(m) < effectiveAtk(host) + stats);
        return matters ? 1450 : 1320;
      }
      if (code === C.pretty) return 1280;
      if (code === C.happy) return 1250;
      return 1100;
    }

    // 10. Stray Purrely Street ③ End Phase attach target (own Purrely Xyz on field) or card to attach from GY/Deck
    if (act === C.street && ctrl === 0 && loc === MZ && ALL_PURRELY_XYZ.has(code)) {
      if (code === C.exNoir) return 1400;
      return 1200 + this.materialCount(c) * 40;
    }
    if (act === C.street && ctrl === 0 && loc === GY && QUICK_PLAYS.has(code)) {
      if (code === C.sleepy) return 1400;
      if (code === C.delicious) return 1320;
      if (code === C.pretty) return 1280;
      return 1200;
    }

    // 11. Purrelyeap!? target on field -> pick Rank 2 with MOST materials!
    if (act === C.leap && ctrl === 0 && loc === MZ && ALL_PURRELY_XYZ.has(code)) {
      if (RANK2_PURRELY.has(code)) return 1400 + this.leapValue(c) + (this.threatened(c) ? 45 : 0);
      return 800;
    }

    if (loc === MZ && (act === C.eBeauty || act === C.ePlump && effect === 1)) {
      if (ctrl === 0) return -1000;
      const frame = this.utilityFrame();
      const attacker = this.memory.attackingCard;
      const attacking = attacker?.controller === ctrl && attacker.sequence === c.sequence;
      if (act === C.ePlump) {
        return publicFieldRemovalValue(c, undefined, { ...frame, mode: 'banish' }) * 5 +
          (attacking ? 1000 : 0) + effectiveAtk(c) / 25;
      }
      if (effect === 0) return publicChainNegationTargetValue(c, frame);
      if (effect === 1 || effect === 2) {
        if (this.state.turnPlayer === 1) return isAttackPos(c) ? effectiveAtk(c) + (attacking ? 5000 : 0) : -effectiveAtk(c);
        if (!isFaceUp(c)) return 0;
        const power = Math.max(0, ...this.ownMZ.filter(m => isFaceUp(m) && isAttackPos(m)).map(effectiveAtk));
        const switchedStat = isAttackPos(c) ? effectiveDef(c) : effectiveAtk(c);
        return (power > switchedStat ? 1000 : 0) + battleStat(c) - switchedStat;
      }
    }

    if (act === C.sprightDoubleCross) {
      if (effect === 2 && loc === GY) return this.doubleCrossRevive(c);
      if (effect === 1 && ctrl === 1 && loc === MZ)
        return publicFieldRemovalValue(c, undefined, { mode: 'return', targeted: true }) * 5 + effectiveAtk(c) / 20;
      if (effect === 0) {
        if (hint === H.faceup && ctrl === 0 && loc === MZ)
          return 1000 + this.leapValue(c) + (RANK2_PURRELY.has(code) && this.materialCount(c) === 4 ? 300 : 0);
        if (ctrl === 1) return 500 + (loc === MZ ? publicFieldRemovalValue(c, undefined, { mode: 'send' }) : publicGraveRemovalValue(c)) * 4;
        return loc === GY ? 700 - this.doubleCrossRevive(c) : -1000;
      }
    }

    // 12. Targeting opponent cards (Expurrely Noir spin, Epurrely Beauty negate, Epurrely Noir bounce, Pretty suck, S:P banish, Imperm, Veiler, Called!)
    if (ctrl === 1) {
      if (loc === MZ || loc === SZ) {
        let sc = 900 + publicFieldRemovalValue(c, new Set(), { mode: 'return' }) * 4 + (isFaceUp(c) ? battleStat(c) / 25 : 40);
        if (!publicMonsterTargetable(c) && loc === MZ) sc -= 500;
        if (act === C.imperm || act === C.veiler || act === C.mourner) {
          sc = 900 + publicNegationTargetValue(c) * 5 + (c.disabled ? -600 : 0);
        }
        // Delicious / Happy Memory protection target on field: NEVER protect opponent's monster if we have our own card!
        if (act === C.delicious || act === C.happy) {
          sc = 200; // strongly prefer targeting our own card/monster!
        }
        return sc;
      }
      if (loc === GY) {
        if (act === C.called) {
          const oppChaining = this.memory.chain.some(e => e.player === 1 && !e.negated && e.code === code);
          if (oppChaining) return 2850 + publicGraveRemovalValue(c) * 4;
        }
        return 850 + publicGraveRemovalValue(c) * 4;
      }
    }

    // 13. Delicious / Happy Memory target on own field -> protect our own best Purrely Xyz / boss!
    if ((act === C.delicious || act === C.happy) && ctrl === 0 && (loc === MZ || loc === SZ)) {
      if (code === C.exNoir) return 1300;
      if (RANK2_PURRELY.has(code)) return 1250;
      if (code === C.myFriend || code === C.street) return 1200;
      return 1100;
    }

    // 14. Own GY revivals (Ghostrick Shot -> Dullahan; Fiendsmith Lacrima -> Engraver; Sequence shuffle)
    if (ctrl === 0 && loc === GY) {
      if (act === C.leap && LV1_PURRELY.has(code)) return 1550 - this.remainingInDeck(code) * 70;
      if (act === C.gtShot) {
        if (code === C.gtDullahan) return 1400;
        if (code === C.gtAngel) return 1300;
      }
      if (act === C.lacrimaFusion) {
        if (code === C.engraver) return 1400;
      }
      if (act === C.sequence || act === C.engraver) {
        if (act === C.sequence && code === C.engraver) return this.ownGY.filter(x => x.code === C.engraver).length > 1 ? 1240 : 400;
        if (act === C.engraver && code === C.requiem && !this.hasExtraCard(C.requiem) &&
            !this.ownMZ.some(x => x.code === C.sequence)) return 1410;
        if (code === C.lurrie) return 1350;
        if (code === C.closedMoon) return 1300;
        if (code === C.requiem) return 1250;
        if (code === C.engraver) return 1200;
      }
      if (act === C.myFriend && QUICK_PLAYS.has(code)) {
        if (code === C.sleepy) return 1380;
        if (code === C.delicious) return 1350;
        if (code === C.pretty) return 1300;
        return 1250;
      }
      return 700;
    }

    // 15. Sending own card to GY for Pretty Memory suck / tributing for Spright Red/Carrot
    if (ctrl === 0 && (loc === MZ || loc === SZ)) {
      if (BOSS_PROTECTED.has(code) || RANK2_PURRELY.has(code)) return 100;
      if (code === C.myFriend || code === C.street || code === C.leap) return 150;
      return 600;
    }

    return 400;
  }

  private scoreDeckPick(c: Card, hint: number, act: number): number {
    const code = c.code;

    if (code === C.happy && (act === C.eHappiness || act === C.street || act === C.myFriend || act === C.purrely)) {
      const battle = this.happySearchValue(act);
      if (battle > 0) return battle;
    }

    // Purrelyly ① search (non-Quick-Play Purrely card): My Friend > Leap (guaranteed opp-turn Expurrely Noir!) > Street > Purrely
    if (act === C.purrelyly) {
      if (code === C.myFriend && !this.hasFaceUpMyFriend() && !this.ownHand.some(h => h.code === C.myFriend)) return 1420;
      if (code === C.leap && !this.hasSetLeap() && !this.ownHand.some(h => h.code === C.leap)) return 1360;
      if (code === C.street && !this.hasFaceUpStreet() && !this.ownHand.some(h => h.code === C.street)) return 1320;
      if (code === C.purrely) return 1200;
      return 1000;
    }

    // Quick-Play SS from Deck: Purrelyly (if haven't searched this turn!) > Purrely (excavates every time!)
    if (QUICK_PLAYS.has(act) || hint === H.special) {
      if (code === C.purrelyly && this.memory.usedPurrelylySearchTurn !== this.state.turn && !this.ownMZ.some(m => m.code === C.purrelyly)) {
        return 1400;
      }
      if (code === C.purrely) return 1360;
      if (code === C.purrelyly) return 1300;
    }

    // Stray Purrely Street ③ End Phase attach from Deck: Sleepy > Delicious > Pretty > Happy!
    if (act === C.street) {
      if (code === C.sleepy) return 1450;
      if (code === C.delicious) return 1360;
      if (code === C.pretty) return 1300;
      if (code === C.happy) return 1250;
      if (code === C.purrelyly) return 1350;
      if (code === C.purrely) return 1320;
    }

    // Epurrely Noir ② set Purrely Trap from Deck: Purrelyeap!? > Sharely!?
    if (act === C.eNoir) {
      if (code === C.leap) return 1450;
      if (code === C.sharely) return 1200;
    }

    // Epurrely Happiness ① search / Purrely ① excavate / My Friend ①
    if (act === C.eHappiness || act === C.purrely || act === C.myFriend) {
      if (act === C.purrely && code === C.leap && !this.hasSetLeap() && !this.ownHand.some(h => h.code === C.leap)) return 1440;
      if (code === C.myFriend && !this.hasFaceUpMyFriend()) return 1420;
      if (code === C.sleepy) return 1380;
      if (code === C.delicious) return 1350;
      if (code === C.pretty) return 1320;
      if (code === C.happy) return 1280;
      if (code === C.street && !this.hasFaceUpStreet()) return 1260;
      if (code === C.leap && !this.hasSetLeap()) return 1240;
    }

    // Spright / Nimble picks
    if (act === C.sprightSprind && code === C.nimbleAngler) return 1500;
    if (act === C.aerialEater && code === C.engraver) return 1500;
    if (act === C.nimbleAngler || act === C.nimbleBeaver) {
      if (code === C.nimbleBeaver) return 1450;
      if (code === C.nimbleAngler) return 1300;
    }
    if (act === C.sprightBlue) {
      if (code === C.sprightJet) return 1450;
      if (code === C.sprightRed) return 1350;
      if (code === C.sprightCarrot) return 1300;
    }
    if (act === C.sprightJet) {
      if (code === C.sprightStarter && this.memory.usedSprightStarterTurn !== this.state.turn) return 1420;
      if (code === C.sprightDoubleCross) return 1380;
    }
    if (act === C.sprightStarter || act === C.giganticSpright) {
      const hasSearchBody = this.ownMZ.some(m => m.code === C.sprightBlue || m.code === C.sprightJet) || this.ownMZ.length >= 2;
      if (hasSearchBody && code === C.sprightRed && !this.ownMZ.some(m => m.code === C.sprightRed)) return 1480;
      if (hasSearchBody && code === C.sprightCarrot && !this.ownMZ.some(m => m.code === C.sprightCarrot)) return 1455;
      if (code === C.sprightBlue && !this.ownMZ.some(m => m.code === C.sprightBlue)) return 1440;
      if (code === C.sprightJet && !this.ownMZ.some(m => m.code === C.sprightJet)) return 1400;
      if (code === C.sprightRed && !this.ownMZ.some(m => m.code === C.sprightRed)) return 1380;
      if (code === C.sprightCarrot && !this.ownMZ.some(m => m.code === C.sprightCarrot)) return 1350;
      if (code === C.nimbleBeaver) return 1250;
    }

    // Fiendsmith picks
    if (act === C.tract) {
      if (code === C.lurrie) return 1500;
      if (code === C.engraver) return 1300;
    }
    if (act === C.requiem) {
      if (code === C.engraver) return 1500;
    }

    // Ghostrick Angel search
    if (act === C.gtAngel) {
      if (code === C.gtShot) return 1500;
    }

    // Pot of Prosperity reveal pick: grab starter!
    if (act === C.prosperity) {
      if (code === C.myFriend) return 1450;
      if (code === C.purrelyly) return 1420;
      if (code === C.purrely) return 1400;
      if (code === C.sleepy || code === C.delicious) return 1360;
      if (code === C.pretty || code === C.happy) return 1320;
      if (code === C.street) return 1280;
      if (code === C.ash || code === C.imperm || code === C.shifter) return 1200;
    }

    return 900;
  }

  private scoreDiscardCost(c: Card): number {
    const code = c.code;
    const dupCount = this.ownHand.filter(h => h.code === code).length;
    // #1 GOD-TIER DISCARDS: Nimble Angler (SS 2 Beavers!) & Fabled Lurrie (Free SS -> Requiem!)
    if (code === C.nimbleAngler) return 1600;
    if (code === C.lurrie) return 1550;
    // Duplicate Field / Continuous Spells or dead Turn 1 board breakers
    if (code === C.street && this.hasFaceUpStreet()) return 1200;
    if (code === C.myFriend && this.hasFaceUpMyFriend()) return 1180;
    if (code === C.drnm && this.state.turn === 1) return 1150;
    if (code === C.talents && this.state.turn === 1) return 1120;
    if (code === C.shifter && this.ownGY.length > 0) return 1100;
    // Extra copy of Purrely Quick-Play if we have Purrelyly in GY/field (fuels Purrelyly ② & Plump ①!)
    if (QUICK_PLAYS.has(code) && dupCount >= 2) return 1020;
    if (code === C.nimbleBeaver && this.ownMZ.length > 0) return 960;
    if (code === C.nibiru && this.state.turn === 1 && this.ownHand.length >= 3) return 850;
    if (code === C.droll || code === C.mourner || code === C.veiler) return 750;
    if (code === C.imperm || code === C.ash || code === C.shifter) return 500;
    if (code === C.myFriend || code === C.purrelyly || code === C.purrely) return 250;
    return 800;
  }

  private scoreProsperityBanish(c: Card): number {
    const code = c.code;
    const extraCopies = this.ownExtra.filter(e => e.code === code).length;
    // NEVER banish our last Expurrely Noir, Plump, Epurrely Noir, or Ghostrick core!
    if (code === C.exNoir && extraCopies <= 1) return 50;
    if (code === C.ePlump && extraCopies <= 1) return 100;
    if (code === C.eNoir && extraCopies <= 1) return 120;
    if (code === C.gtDullahan || code === C.gtAngel || code === C.utopicFuture || code === C.utopicDraco) return 150;
    // Great banish fodder: 2nd copy of Beauty/Happiness, Anima, Ty-Phon, Nightingale/Downerd on Turn 1!
    if (code === C.anima) return 1200;
    if (code === C.typhon && this.state.turn === 1) return 1150;
    if (code === C.nightingale && this.state.turn === 1) return 1120;
    if (code === C.downerd && this.state.turn === 1) return 1100;
    if (extraCopies >= 2 && (code === C.eHappiness || code === C.eBeauty || code === C.ePlump)) return 1050;
    if (code === C.spLittleKnight) return 600;
    if (code === C.zeus) return 500;
    return 700;
  }

  private scoreMaterial(c: Card): number {
    const code = c.code;
    // When making Expurrely Noir on top of a Rank 2: pick the Rank 2 with MOST materials!
    if (RANK2_PURRELY.has(code) && this.memory.lastActionCode === C.exNoir) {
      return 1400 + this.materialCount(c) * 60;
    }
    // Never sacrifice bosses as generic material
    if (BOSS_PROTECTED.has(code)) return 50;
    // Don't link away Lacrima Fusion / Engraver when we can overlay them into D/D/D Wave High King Caesar!
    if ((code === C.lacrimaFusion || code === C.engraver || code === C.necroquip || code === C.aerialEater) && this.memory.lastActionCode !== C.dddCaesar && this.hasExtraCard(C.dddCaesar) && this.ownMZ.filter(m => (m.level ?? 0) === 6).length >= 2) {
      return 120;
    }
    if (code === C.sprightRed || code === C.sprightCarrot) return 200;
    if (code === C.nimbleBeaver || code === C.nimbleAngler || code === C.lurrie) return 1200;
    if (code === C.purrely || code === C.purrelyly) return 1050;
    if (code === C.sprightBlue || code === C.sprightJet || code === C.sprightSprind) return 1000;
    if (code === C.gtAngel || code === C.gtDullahan) return 1150;
    return 800;
  }

  private scoreDetachMaterial(c: Card): number {
    const code = c.code;
    // CRITICAL FOR EXPURRELY NOIR / EPURRELY:
    // 1. NEVER detach a Lv1 Purrely (needed for Expurrely Noir's Quick Effect!) unless it's the only option!
    if (LV1_PURRELY.has(code)) return 100;
    // 2. Keep Sleepy Memory (for Standby draws!) and Delicious Memory (+300 ATK/DEF) as long as possible!
    if (code === C.sleepy) return 200;
    if (code === C.delicious) return 350;
    if (code === C.pretty) return 450;
    if (code === C.happy) return 500;
    // 3. For Ghostrick Angel of Mischief: ALWAYS detach Dullahan (so Shot can revive Dullahan!)
    if (code === C.gtDullahan) return 1500;
    // 4. Generic monsters/spells/traps attached by Plump/Pretty -> detach these FIRST!
    return 1100;
  }

  private fallback(): Decision {
    if (this.prompt.choices?.length) return this.decide('fallback-choice', { value: this.prompt.choices[0]!.value });
    if (this.prompt.cards?.length) {
      const min = Math.max(0, this.prompt.min ?? 1);
      return this.decide('fallback-cards', { indices: Array.from({ length: Math.min(min, this.prompt.cards.length) }, (_, i) => i) });
    }
    if (this.prompt.places?.length) return this.decide('fallback-place', { indices: [0] });
    return this.decide('fallback-empty', { value: 0 });
  }
}

function ingestMessages(memory: Memory, messages: readonly Message[], currentTurn: number) {
  const turns = messages.slice(memory.processedMessages).filter(m => m.opcode === 40).length;
  let turn = currentTurn - turns;
  if (!turns) memory.resetTurn(turn);
  for (let i = memory.processedMessages; i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || typeof msg.raw !== 'string') continue;
    const op = msg.opcode ?? 0;
    const b = hexToBytes(msg.raw);

    if (op === 40) memory.resetTurn(++turn);
    if (op === 2 && b.length >= 7 && b[1] === 11) {
      const link = memory.chain.find(e => e.index === memory.solving);
      const col = link?.sequence ?? -1;
      if (link?.code === C.imperm && link.player === 1 && link.location === SZ && !link.negated &&
          col >= 0 && col < 5 && readU32(b, 3) === 1 << (8 + col)) memory.impermColumns.add(4 - col);
    }
    const address = (i: number) => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2] });
    if (op === 93 && b.length === 9) memory.equips.set(cardKey(address(1)), address(5));
    if (op === 95 && b.length === 5) memory.equips.delete(cardKey(address(1)));
    if (op === 50 && b.length >= 17) {
      const moved = cardKey(address(5));
      if (moved !== cardKey(address(9))) {
        memory.equips.delete(moved);
        for (const [key, host] of memory.equips) if (cardKey(host) === moved) memory.equips.delete(key);
      }
      const from = `${b[5]}:${b[6]}:${b[7]}`;
      if (b[6] === MZ && (b[5] !== b[9] || b[6] !== b[10] || b[7] !== b[11])) {
        memory.battleProtection.delete(from);
        if (memory.disabledMonsters.delete(from) && b[9] === 0 && b[10] === MZ && (b[12] & 5)) {
          memory.disabledMonsters.add(`0:${MZ}:${b[11]}`);
        }
      }
    }
    if (op === 53 && b.length >= 10 && b[5] === 0 && b[6] === MZ && !(b[9] & 5)) {
      memory.disabledMonsters.delete(`0:${MZ}:${b[7]}`);
    }
    // MSG_CHAINING = 70
    if (op === 70 && b.length >= 17) {
      const code = artworkCode(readU32(b, 1) & 0x7fffffff);
      const location = b[6] || b[10] || 0;
      const sequence = b[7] ?? 0;
      const owner = b[9] ?? 0;
      const desc = artworkDescription(readU32(b, 12));
      const index = b[16] ?? (memory.chain.length + 1);
      if (owner === 0 && code === C.purrelyly && location === MZ && descIndex(code, desc) === 0) {
        memory.usedPurrelylySearchTurn = memory.turn;
      }
      memory.chain.push({
        index,
        player: owner,
        owner,
        code,
        card: code,
        effect: descIndex(code, desc),
        location,
        sequence,
        description: desc,
        negated: false,
        disabled: false,
        key: `${index}:${code}:${location}:${sequence}`,
      });
    } else if (op === 72 && b.length >= 2) {
      memory.solving = b[1]!;
    } else if (op === 73 && b.length >= 2) {
      const idx = b[1]!;
      const link = memory.chain.find(e => e.index === idx);
      if (link && !link.negated) {
        if (link.code === C.shifter) memory.shifterUntil = memory.turn + 1;
        if (link.code === C.droll) memory.drawLocked = true;
        if (isDrawTax(link.code)) {
          if (link.player === 0) memory.ownTax = true;
          else memory.enemyTaxes.set(link.code, (memory.enemyTaxes.get(link.code) ?? 0) + 1);
        }
        if (link.code === C.giganticSpright && link.effect === 0) memory.usedGiganticLockTurn = memory.turn;
        if (link.player === 0) {
          if (link.code === C.drnm) memory.usedDrnmTurn = memory.turn;
          if (link.code === C.prosperity) memory.damageHalved = true;
          if (link.code === C.sprightStarter) memory.usedSprightStarterTurn = memory.turn;
          if (link.code === C.spLittleKnight && (link.effect === 0 || link.effect === 221)) memory.directAttackLocked = true;
        }
        if (link.code === C.delicious) {
          for (const t of link.targets ?? []) memory.battleProtection.add(`${t.controller}:${t.location}:${t.sequence}`);
        }
      }
      memory.chain = memory.chain.filter(e => e.index !== idx);
      memory.solving = 0;
    } else if (op === 74) {
      memory.chain = [];
      memory.solving = 0;
      memory.calledTarget = undefined;
      memory.spFirstTarget = '';
    } else if ((op === 75 || op === 76) && b.length >= 2) {
      const idx = b[1] ?? 0;
      const entry = memory.chain.find(e => e.index === idx);
      if (entry) {
        entry.negated = true;
        entry.disabled = true;
        if (op === 76 && entry.player === 0 && entry.location === MZ && memory.solving === idx) {
          memory.disabledMonsters.add(`0:${MZ}:${entry.sequence}`);
        }
      }
    } else if (op === 83 && b.length === 2 + b[1] * 4 && !memory.solving) {
      const link = memory.chain.at(-1);
      if (link) {
        const targets = [...(link.targets ?? [])];
        for (let i = 2; i < b.length; i += 4) {
          const target = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
          if (!targets.some(t => cardKey(t) === cardKey(target))) targets.push(target);
        }
        link.targets = targets;
      }
    } else if (op === 110 && b.length >= 9) {
      const ac = b[1] ?? 0;
      const as = b[3] ?? 0;
      memory.attackDeclarationsThisTurn += 1;
      if (ac === 0 && memory.attackSource?.sequence === as) {
        const key = cardKey(memory.attackSource);
        memory.attackCounts.set(key, (memory.attackCounts.get(key) ?? 0) + 1);
      }
      memory.attackingCard = { controller: ac, sequence: as, code: 0, attack: 0 };
      if (b[6]) {
        memory.attackTarget = { controller: b[5] ?? 0, sequence: b[7] ?? 0, code: 0 };
      } else {
        memory.attackTarget = null;
      }
    } else if (op === 111 || op === 113 || op === 114) {
      memory.attackingCard = null;
      memory.attackTarget = null;
    }
  }
  memory.processedMessages = messages.length;
}

export class PurrelyPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: { main: number[]; extra: number[] };
  private readonly memory = new Memory();

  constructor(deck: { main?: number[]; extra?: number[] } = {}) {
    const normalized = artworkDeck({ main: deck.main ?? [], extra: deck.extra ?? [] });
    this.deck = { main: normalized.main, extra: normalized.extra };
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state?.prompt) return null;
    if (state.prompt.retry) throw new Error('PurrelyPilot received a native RETRY');
    const normalizedMessages = artworkMessages(history as never);
    ingestMessages(this.memory, normalizedMessages as readonly Message[], state.turn);
    const view = artworkView(state as never) as unknown as State;
    if (view.phase === MAIN2) this.memory.zeusBattleReady = zeusBattleReady(history);
    if (this.memory.attackingCard) {
      const atkCard = (view.cards ?? []).find(
        c => c.controller === this.memory.attackingCard!.controller && c.location === MZ && c.sequence === this.memory.attackingCard!.sequence,
      );
      if (atkCard) {
        this.memory.attackingCard.code = atkCard.code;
        this.memory.attackingCard.attack = effectiveAtk(atkCard);
      }
    }
    const quick = this.cardPolicy.answer(view, history);
    if (quick) return { ...quick, program: 'purrely' };
    return new Engine(view, this.memory, this.deck).answer();
  }

  status() {
    return { program: 'purrely' as const };
  }
}
