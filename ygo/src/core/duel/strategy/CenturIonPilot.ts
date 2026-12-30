import { CardPolicy } from './SharedCardPolicy.ts';
import { effectDisabled } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
// @ts-ignore Native Node execution requires .ts extensions and the root tsconfig omits allowImportingTsExtensions.
import { sourceFieldSendable } from '../SourceSelection.ts';
import type { NativePrompt } from '../NativeDuelClient';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, PublicConfirmedSelection, PublicNamedNegation,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  REFLECT_DAMAGE_MONSTERS, publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
  calledEffectTarget, calledRevivalTargetInstance, drawHandTrapScore, drawInterruptionCounterTarget, expandFieldFirstSelection, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import { guardHandTrapPhase, guardNormalSummon, isBattleAttackTargetPrompt } from './SharedPilotGuardrails.ts';

export const CENTURION = {
  // Core Centur-Ion Main Deck
  primera: 15005145,        // 重骑士 普莉梅拉 (Lv4 LIGHT Spellcaster Tuner)
  trudea: 42493140,         // 从骑士 特露迪娅 (Lv4 DARK Pyro Non-Tuner)
  atrii: 96030710,          // 龙骑士 阿特莉 (Lv4 DARK Dragon Tuner / Non-Tuner)
  gargoyle: 97698279,       // 龙骑兵 石像怪2 (Lv8 DARK Dragon Non-Tuner)
  emeth: 78888899,          // 重骑兵 真理6 (Lv8 EARTH Machine)
  chimerea: 81696879,       // 影骑士 奇美莉娅 (Lv4 DARK Pyro)
  standUp: 41371602,        // 起立吧百夫长骑士！ (Field Spell)
  oath: 77765207,           // 誓言之徽记 (Quick-Play Spell)
  wakeUp: 92907248,         // 觉醒吧百夫长骑士！ (Quick-Play Spell)
  bonds: 4160316,           // 骑士的牵绊 (Quick-Play Spell)
  phalanx: 40155014,        // 骑士魔防阵 (Normal Trap)
  trueAwakening: 77543769,  // 骑士皇爆诞 (Counter Trap)
  token: 92907249,          // 百夫长骑士衍生物

  // Core Centur-Ion & Synchro / Xyz / Link Extra Deck
  primeraPrimus: 8841431,   // 骑士皇 普莉梅拉·首席百夫长 (Lv8 LIGHT Spellcaster Synchro Tuner)
  legatia: 15982593,        // 骑士皇 雷加蒂娅 (Lv12 LIGHT Machine Synchro)
  auxila: 71858682,         // 骑士皇 奥克西拉 (Lv12 DARK Dragon Synchro)
  crimsonDragon: 63436931,  // 红龙 (Lv12 LIGHT Dragon Synchro)
  blazar: 21123811,         // 宇宙耀变龙 (Lv12 WIND Dragon Synchro)
  supernova: 99585850,      // 真红莲超新星龙 (Lv12 DARK Dragon Synchro)
  disPater: 27572350,       // 深渊之神兽 狄斯·帕忒耳 (Lv10 DARK Dragon Synchro)
  chaosAngel: 22850702,     // 混沌之双翼 (Lv10 DARK Fiend Synchro)
  baronne: 84815190,        // 鲜花女男爵 (Lv10 WIND Warrior Synchro)
  scarred: 80666118,        // 红莲魔龙·右红痕 (Lv8 DARK Dragon Synchro)
  bagoo: 90590303,          // No.41 泥睡魔兽 睡梦貘 (Rank 4)
  dingirsu: 93854893,       // 宵星之机神 丁吉尔苏 (Rank 8)
  bigGabonga: 71100270,     // 百鬼罗刹的大饕兽 (Rank 6)
  aggregator: 9940036,      // 分体论聚合员 (Rank 9)
  zeus: 90448279,           // 天霆号 阿宙斯 (Rank 12)
  typhon: 93039339,         // 灾厄之星 提·丰 (Rank 12)
  silhouhatte: 1528054,     // 影法师 大礼帽野兔 (Link-2)
  spheres: 24361622,        // 天球之圣刻印 (Link-2)
  spLittleKnight: 29301450, // S:P小夜骑士 (Link-2)

  // Secondary Engines (Bystial / Pure MD / Horus / Fiendsmith tech)
  lubellion: 32731036,      // 深渊之兽 赫界龙 (Lv8 LIGHT Dragon)
  magnamhut: 33854624,      // 深渊之兽 玛格巨龙 (Lv6 DARK Dragon)
  druiswurm: 6637331,       // 深渊之兽 德鲁伊鳞虫 (Lv6 DARK Dragon)
  baldrake: 72656408,       // 深渊之兽 巴尔德鸟龙兽 (Lv6 DARK Dragon)
  saronir: 60242223,        // 深渊之兽 萨隆魔龙 (Lv6 DARK Dragon)
  regained: 34090915,       // 复烙印 (Continuous Spell)
  sakitama: 67972302,       // 幸魂 (Lv4 LIGHT Fairy Spirit)
  bonfire: 85106525,        // 篝火 (Normal Spell)
  terraforming: 73628505,   // 星球改造 (Normal Spell)
  azurune: 44822037,        // 碑像天使-亚兹卢恩死月弓碑 (Continuous Trap Monster)
  ultimateSlayer: 2263869,  // 月女神之镞 (Normal Spell)
  thrust: 35269904,         // 三战之号 (Normal Spell)
  talents: 25311006,        // 三战之才 (Normal Spell)
  // Horus Engine + Extra
  imsety: 84941194,         // 荷鲁斯的荣光-伊姆塞特 (Lv8 DARK Spellcaster)
  hapi: 47330808,           // 荷鲁斯的先导-哈碧 (Lv8 WIND Beast-Warrior)
  sarcophagus: 16528181,    // 王之棺 (Continuous Spell)
  blackGoat: 49299410,      // 嗤笑的黑山羊 (Normal Trap)
  photonLord: 8165596,      // No.90 银河眼光子卿 (Rank 8)
  zombieVampire: 73082255,  // 真血公 吸血鬼 (Rank 8)
  quasar: 35952884,         // 流天类星龙 (Lv12 LIGHT Dragon Synchro)
  pep: 60465049,            // 念力终结处刑者 (Lv11 LIGHT Psychic Synchro)
  dweller: 21044178,        // 深渊的潜伏者 (Rank 4)
  omega: 74586817,          // PSY骨架王·Ω (Lv8 LIGHT Psychic Synchro)
  // Fiendsmith Engine + Extra
  engraver: 60764609,       // 刻印群魔的刻魔锻冶师 (Lv6 LIGHT Fiend)
  lacrimaMain: 28803166,    // 红泪之魔 落泪 (Lv4 LIGHT Fiend)
  lurrie: 97651498,         // 魔轰神 路里 (Lv1 LIGHT Fiend)
  tract: 98567237,          // 刻魔的咏圣 (Normal Spell)
  dominusPurge: 97045737,   // 圣王的粉碎 (Normal Trap)
  requiem: 2463794,         // 刻魔的镇魂棺 (Link-1 LIGHT Fiend)
  sequence: 49867899,       // 刻魔的大圣棺 (Link-2 LIGHT Fiend)
  lacrimaFusion: 46640168,  // 刻魔 落泪之日 (Lv6 LIGHT Fiend Fusion)
  desirae: 82135803,        // 刻魔 震怒之日 (Lv9 LIGHT Fiend Fusion)
  closedMoon: 71818935,     // 闭锁天之月 (Link-2 LIGHT Fiend)
  chorozo: 66532962,        // 精灵 克罗佐 (Lv4 DARK Spellcaster Fusion Tuner)
  lyna: 9839945,            // 照耀之光灵使 莱娜 (Link-2 LIGHT Spellcaster)

  // Handtraps & Generic Staples
  maxx: 23434538,           // 增殖的G
  ash: 14558127,            // 灰流丽
  ogre: 59438930,           // 幽鬼兔
  belle: 73642296,          // 屋敷童
  droll: 94145021,          // 小丑与锁鸟
  veiler: 97268402,         // 效果遮蒙者
  nibiru: 27204311,         // 原始生命态 尼比鲁
  fuwalos: 42141493,        // 欢聚友伴·茸茸长尾山雀
  imperm: 10045474,         // 无限泡影
  called: 24224830,         // 墓穴的指名者
  crossout: 65681983,       // 抹杀之指名者
} as const;

const C = CENTURION;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64;
const MONSTER = 0x1;
const FUSION = 0x40, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000, TUNER = 0x1000;
const LIGHT = 0x10, DARK = 0x20, DRAGON = 0x2000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const MAIN1 = 4, BATTLE_START = 8, BATTLE_STEP = 16, DAMAGE = 32, DAMAGE_CAL = 64, BATTLE = 128, MAIN2 = 256, END = 512;

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, xyz: 513, faceup: 514, equip: 518, control: 520, toField: 527, attack: 549,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

const CENTURION_MAIN_MONSTERS = new Set<number>([C.primera, C.trudea, C.atrii, C.gargoyle, C.emeth, C.chimerea]);
const CENTURION_SYNCHROS = new Set<number>([C.primeraPrimus, C.legatia, C.auxila]);
const CENTURION_CARDS = new Set<number>([
  C.primera, C.trudea, C.atrii, C.gargoyle, C.emeth, C.chimerea,
  C.standUp, C.oath, C.wakeUp, C.bonds, C.phalanx, C.trueAwakening,
  C.primeraPrimus, C.legatia, C.auxila,
]);
const BYSTIAL_LV6 = new Set<number>([C.magnamhut, C.druiswurm, C.baldrake, C.saronir]);
const BYSTIALS = new Set<number>([C.lubellion, C.magnamhut, C.druiswurm, C.baldrake, C.saronir]);
const HORUS_MONSTERS = new Set<number>([C.imsety, C.hapi]);
const FIENDSMITH_LIGHT_FIENDS = new Set<number>([C.engraver, C.lacrimaMain, C.lurrie, C.requiem, C.sequence, C.lacrimaFusion, C.desirae, C.closedMoon]);
const HANDTRAPS = new Set<number>([C.maxx, C.ash, C.ogre, C.belle, C.droll, C.veiler, C.nibiru, C.fuwalos, C.imperm]);
const SETTABLE_BACKROW = new Set<number>([C.phalanx, C.trueAwakening, C.imperm, C.called, C.crossout, C.azurune, C.wakeUp, C.bonds, C.oath, C.blackGoat, C.dominusPurge]);
const BOSS_PROTECTED = new Set<number>([C.blazar, C.supernova, C.quasar, C.auxila, C.legatia, C.baronne, C.disPater, C.chaosAngel, C.zeus, C.photonLord, C.desirae, C.pep]);

type Card = PublicCard & {
  sequence: number;
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  link?: number; linkMarker?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; disabled?: boolean; setcode?: number | string; counters?: Record<string, number>;
  owner?: number; overlaySequence?: number; overlays?: number[];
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
  targets?: PublicTarget[];
  negated?: boolean;
  purgeFromHand?: boolean;
};
type Decision = {
  program: 'centurion';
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
  attackDeclarationsThisTurn = 0;
  attackedKeys = new Set<string>();
  usedPrimeraSearchTurn = 0;
  usedTrudeaPlaceTurn = 0;
  usedAtriiDrawTurn = 0;
  usedGargoyleSSTurn = 0;
  usedStandUpPlaceTurn = 0;
  usedStandUpSynchroTurn = 0;
  usedOathTurn = 0;
  usedWakeUpTokenTurn = 0;
  usedAuxilaSearchTurn = 0;
  usedLegatiaDrawTurn = 0;
  usedPrimusSearchTurn = 0;
  usedBaronneNegate = false;
  usedTyphonTurn = 0;
  oathLockedCard = 0;
  oathPlacement?: number;
  calledTarget?: PublicTarget & { code: number };
  calledCode?: number;
  hapiMode?: number;
  spFirstTarget?: string;
  purgeFromHand = false;
  purgeLocked = false;
  readonly impermColumns = new Set<number>();
  readonly disabledMonsters = new Set<string>();
  chain: ChainEntry[] = [];
  resolvingIndex = 0;
  pendingChainIndex = 0;
  attackingCard: { controller: number; sequence: number; code: number; attack: number } | null = null;
  attackChoice?: Card;
  linkMaterials?: Card[];
  crimsonTarget?: Card;
  readonly drawTaxes = new Map<number, number>();
  taxSpecials = 0;
  searchLocked = false;
  directAttackLocked = false;
  gabongaRevived = false;
  attackTarget: { controller: number; sequence: number; code: number } | null = null;
  namedNegations = new PublicNamedNegation();
  confirmedSelections = new PublicConfirmedSelection();
  processedMessages = 0;

  resetTurn(turn: number) {
    if (this.turn !== turn) {
      this.turn = turn;
      this.chain = [];
      this.resolvingIndex = this.pendingChainIndex = 0;
      this.lastAttackCode = 0;
      this.attackingCard = null;
      this.attackTarget = null;
      this.attackDeclarationsThisTurn = 0;
      this.attackedKeys.clear();
      this.drawTaxes.clear();
      this.taxSpecials = 0;
      this.searchLocked = this.directAttackLocked = false;
      this.attackChoice = this.linkMaterials = this.crimsonTarget = undefined;
      this.oathLockedCard = 0;
      this.oathPlacement = this.calledTarget = this.calledCode = this.hapiMode = this.spFirstTarget = undefined;
      this.purgeFromHand = false;
      this.impermColumns.clear();
      this.disabledMonsters.clear();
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

function isSynchro(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & SYNCHRO) !== 0;
}

function isXyz(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & XYZ) !== 0;
}

function isTuner(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & TUNER) !== 0;
}

function isLightOrDark(c?: Card | null): boolean {
  return !!c && (((c.attribute ?? 0) & (LIGHT | DARK)) !== 0);
}

function isBattlePhase(phase: number): boolean {
  return phase === BATTLE_START || phase === BATTLE_STEP || phase === DAMAGE || phase === DAMAGE_CAL || phase === BATTLE;
}

function isMainPhase(phase: number): boolean {
  return phase === MAIN1 || phase === MAIN2;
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

function optionDescription(choice: Choice): number {
  return choice.descriptionId ?? (choice.label.trim() ? Number(choice.label) : NaN);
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
  private readonly oppMZ: Card[];
  private readonly oppSZ: Card[];
  private readonly oppGY: Card[];
  private readonly oppBanished: Card[];

  constructor(
    private readonly state: State,
    private readonly memory: Memory,
    private readonly deck: { main: number[]; extra: number[] },
  ) {
    this.prompt = state.prompt!;
    this.cards = state.cards ?? [];
    this.ownMZ = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.ownSZ = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.ownHand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.ownGY = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.ownBanished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.ownExtra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.oppMZ = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.oppSZ = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.oppGY = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.oppBanished = this.cards.filter(c => c.controller === 1 && c.location === BANISHED);
  }

  private hasFaceUpStandUp(): boolean {
    return this.ownSZ.some(s => s.code === C.standUp && isFaceUp(s));
  }

  private ownSZMonsters(): Card[] {
    return this.ownSZ.filter(s => isFaceUp(s) && CENTURION_MAIN_MONSTERS.has(s.code));
  }

  private hasCenturionSZMonster(): boolean {
    return this.ownSZMonsters().length > 0;
  }

  private hasOwnLv4TunerOnField(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && (m.code === C.primera || m.code === C.atrii || (isTuner(m) && (m.level ?? 0) === 4)));
  }

  private hasOwnLv8TunerOnField(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && (m.code === C.primeraPrimus || (isTuner(m) && (m.level ?? 0) === 8)));
  }

  private hasOwnLv8NonTunerOnField(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && !isTuner(m) && (m.level ?? 0) === 8);
  }

  private hasOwnLv12SynchroOnField(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && isSynchro(m) && (m.level ?? 0) === 12);
  }

  private hasOwnAuxilaOrLegatia(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && (m.code === C.auxila || m.code === C.legatia));
  }

  private crimsonDragonValue(code: number) {
    if (code === C.blazar) return 1250;
    if (code === C.quasar) return 1200;
    if (code === C.supernova) return 1100 + (this.oppMZ.length >= 3 ? 170 : 0);
    if (code === C.disPater) return 1060;
    if (code === C.scarred) return 900;
    if (code === C.auxila) return this.hasOwnAuxilaOrLegatia() ? 740 : 1030;
    return 700;
  }

  private crimsonExtra() {
    if (this.ownExtra.length || this.state.counts?.[0]?.[EXTRA] === 0)
      return this.ownExtra.filter(c => c.code !== C.crimsonDragon &&
        (isSynchro(c) && c.race === DRAGON || [C.blazar, C.supernova, C.quasar, C.disPater, C.scarred, C.auxila].some(code => code === c.code)));
    return [[C.blazar, 12], [C.supernova, 12], [C.quasar, 12], [C.disPater, 10], [C.scarred, 8], [C.auxila, 12]]
      .filter(([code]) => this.hasExtraCard(code)).map(([code, level]) => ({ code, level }));
  }

  private crimsonTargetValue(c: Card) {
    if (c.location !== MZ || c.code === C.crimsonDragon || !isFaceUp(c) || !isSynchro(c) || (c.level ?? 0) < 7 ||
        c.controller === 1 && !publicMonsterTargetable(c, { cards: this.cards })) return -100;
    const payoff = Math.max(-100, ...this.crimsonExtra().filter(x => x.level === c.level).map(x => this.crimsonDragonValue(x.code)));
    const threatened = this.memory.chain.some(link => !link.negated &&
      link.targets?.some(x => x.controller === c.controller && x.location === c.location && x.sequence === c.sequence));
    return payoff - Number(threatened) * 250 - Number(c.controller === 1) * 15;
  }

  private crimsonTarget() {
    return [...this.ownMZ, ...this.oppMZ].map(card => ({ card, value: this.crimsonTargetValue(card) }))
      .filter(x => x.value >= 800).sort((a, b) => b.value - a.value)[0]?.card;
  }

  private oathBlocksExtra(code: number): boolean {
    return !CENTURION_SYNCHROS.has(code) && [...this.ownMZ, ...this.ownSZ].some(c =>
      c.code === this.memory.oathLockedCard && isFaceUp(c));
  }

  private oathPrefersSet(): boolean {
    const needStandUp = !this.hasFaceUpStandUp() && !this.ownHand.some(c => c.code === C.standUp);
    const hasStarter = this.ownMZ.some(c => CENTURION_MAIN_MONSTERS.has(c.code)) || this.hasCenturionSZMonster();
    return hasStarter && (needStandUp || this.hasOwnAuxilaOrLegatia());
  }

  private hasExtraCard(code: number): boolean {
    if (this.oathBlocksExtra(code)) return false;
    if (this.ownExtra.length || this.state.counts?.[0]?.[EXTRA] === 0) return this.ownExtra.some(e => e.code === code);
    return this.deck.extra.filter(x => x === code).length >
      this.cards.filter(c => c.controller === 0 && c.code === code && [MZ, GY, BANISHED, SZ].includes(c.location)).length;
  }

  private canSpecialSummonFromSZ(code: number): boolean {
    if (code === C.primera && this.memory.usedPrimeraSearchTurn === this.state.turn) return false;
    if (code === C.trudea && this.memory.usedTrudeaPlaceTurn === this.state.turn) return false;
    if (code === C.atrii && this.memory.usedAtriiDrawTurn === this.state.turn) return false;
    if (code === C.gargoyle && this.memory.usedGargoyleSSTurn === this.state.turn) return false;
    return true;
  }

  private oppMaxBattleStat(): number {
    let best = 0;
    for (const m of this.oppMZ) best = Math.max(best, battleStat(m));
    return best;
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
      plannedSpecialSummons: this.hasCenturionSZMonster()
        || this.ownHand.some(h => CENTURION_CARDS.has(h.code) || BYSTIALS.has(h.code) || h.code === C.bonfire || h.code === C.terraforming),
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
    if (!full) return ref;
    return {
      ...full,
      code: ref.code || full.code,
      description: ref.description ?? full.description,
      direct: ref.direct ?? full.direct,
      parameter: ref.parameter ?? full.parameter,
      tribute: ref.tribute ?? full.tribute,
    };
  }

  private decide(reason: string, answer: Record<string, unknown>, trackCard?: Card | null, trackDesc?: number): Decision {
    if (trackCard) {
      this.memory.lastActionCode = trackCard.code;
      this.memory.lastActionLoc = trackCard.location ?? 0;
      this.memory.lastActionSeq = trackCard.sequence ?? -1;
      this.memory.lastActionDesc = trackDesc ?? trackCard.description ?? 0;
    }
    return { program: 'centurion', reason, answer };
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
      case 22: return this.selectCounter();
      case 23: return this.selectSum();
      case 24: return this.selectPlace(); // MSG_SELECT_DISFIELD
      case 21:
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
    if (choices.length === 0) throw new Error('CenturIonPilot: missing native idle commands');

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
          consider(ch, this.battleDamage() >= this.state.lp[1] ? 2000 : 340, 'enter-battle');
        }
        continue;
      }

      if (lbl === L.end) {
        consider(ch, 10, 'end-turn');
        continue;
      }

      if (lbl === L.activate && card) {
        const s = this.scoreMainActivate(card, desc);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.normal && card) {
        const s = this.scoreNormalSummon(card);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.special && card) {
        const s = this.scoreMainSpecialSummon(card);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.repos && card) {
        if (!isTurn1 && isMain1 && !isAttackPos(card) && effectiveAtk(card) >= 1600) {
          consider(ch, 390, `repos-atk-${code}`);
        } else if ((isTurn1 || isMain2) && isAttackPos(card) && code === C.bagoo) {
          consider(ch, 620, 'repos-bagoo-def');
        } else if ((isTurn1 || isMain2) && isAttackPos(card) && effectiveAtk(card) <= 1200 && effectiveDef(card) > effectiveAtk(card)) {
          consider(ch, 90, `repos-def-${code}`);
        }
        continue;
      }

      if (lbl === L.setSpell && card) {
        const s = this.scoreSetSpell(card, isTurn1, isMain2);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.setMonster && card) {
        if (isTurn1 && this.ownMZ.length === 0 && !this.hasCenturionSZMonster() && !HANDTRAPS.has(code) && !CENTURION_MAIN_MONSTERS.has(code)) {
          consider(ch, 25, `set-monster-${code}`);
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
    this.memory.linkMaterials = picked.choice.label === L.special && pickedCard ? this.linkPlan(pickedCard.code) : undefined;
    if (picked.choice.label === L.special && pickedCard?.code === C.typhon) {
      this.memory.usedTyphonTurn = this.state.turn;
    }
    return this.decide(picked.reason, { value: picked.choice.value }, pickedCard, pickedDesc);
  }

  private trackMainActivation(card: Card, desc?: number) {
    const code = card.code;
    const loc = card.location ?? 0;
    if (code === C.crimsonDragon && (!desc || descIndex(code, desc) === 1))
      this.memory.crimsonTarget = this.crimsonTarget();
    if (code === C.trudea && loc === MZ) this.memory.usedTrudeaPlaceTurn = this.state.turn;
    if (code === C.gargoyle && loc === HAND) this.memory.usedGargoyleSSTurn = this.state.turn;
    if (code === C.standUp && loc === SZ) this.memory.usedStandUpPlaceTurn = this.state.turn;
    if (code === C.oath) this.memory.usedOathTurn = this.state.turn;
    if (code === C.wakeUp && loc !== GY) this.memory.usedWakeUpTokenTurn = this.state.turn;
  }

  private attackTargetValue(attacker: Card, target: Card) {
    if (isFaceUp(target) && !target.disabled && !((target.status ?? 0) & 1) && (target.code === 47172959 || REFLECT_DAMAGE_MONSTERS.has(target.code)))
      return -4000 - effectiveAtk(attacker);
    const value = publicBattleAttackValue(attacker, target, { cards: this.cards });
    if (value < 0 || effectiveAtk(attacker) === battleStat(target) && BOSS_PROTECTED.has(attacker.code)) return -100;
    return 350 + value * 4;
  }

  private attackValue(attacker: Card) {
    if (!this.memory.directAttackLocked && (!this.oppMZ.length || attacker.direct))
      return effectiveAtk(attacker) > 0 ? 900 + effectiveAtk(attacker) / 10 : -100;
    return Math.max(-100, ...this.oppMZ.map(target => this.attackTargetValue(attacker, target)));
  }

  private currentAttacker() {
    const active = this.memory.attackingCard;
    const chosen = this.memory.attackChoice;
    return this.ownMZ.find(c => active?.controller === 0 && c.sequence === active.sequence) ??
      this.ownMZ.find(c => chosen && cardKey(c) === cardKey(chosen));
  }

  private shouldEnterBattle(): boolean {
    return this.ownMZ.some(c => isFaceUp(c) && isAttackPos(c) && this.attackValue(c) > 0);
  }

  private battleDamage() {
    if (this.oppMZ.some(c => !isFaceUp(c))) return 0;
    const attackers = this.ownMZ.filter(c => isFaceUp(c) && isAttackPos(c) && !this.memory.attackedKeys.has(cardKey(c)));
    let states = new Map<number, number>([[0, 0]]);
    for (const defender of this.oppMZ) {
      const next = new Map<number, number>();
      const stat = battleStat(defender);
      for (const [spent, damage] of states) {
        for (const [index, attacker] of attackers.entries()) {
          if (spent & (1 << index) || this.attackTargetValue(attacker, defender) <= 0 || effectiveAtk(attacker) <= stat) continue;
          const hit = isAttackPos(defender) ? effectiveAtk(attacker) - stat : 0;
          const net = damage + hit - (this.memory.directAttackLocked ? 0 : effectiveAtk(attacker));
          const mask = spent | (1 << index);
          if (net > (next.get(mask) ?? -Infinity)) next.set(mask, net);
        }
      }
      states = next;
    }
    const direct = this.memory.directAttackLocked ? 0 : attackers.reduce((damage, c) => damage + effectiveAtk(c), 0);
    return Math.max(0, direct + Math.max(...states.values()));
  }

  private spTargetValue(c: Card) {
    if (c.controller !== 1) return -1000;
    return c.location === GY ? publicGraveRemovalValue(c, { cards: this.cards, chains: this.memory.chain }) :
      publicFieldRemovalValue(c, new Set(), { cards: this.cards, chains: this.memory.chain, mode: 'banish', targeted: true });
  }

  private spActivation(desc?: number) {
    const index = descIndex(C.spLittleKnight, desc);
    const last = this.memory.chain.at(-1);
    if (index === 0) {
      if (this.state.turnPlayer === 0 && this.state.turn > 1 && this.state.phase < MAIN2 &&
          this.battleDamage() >= this.state.lp[1]) return -100;
      const value = Math.max(-100, ...[...this.oppMZ, ...this.oppSZ, ...this.oppGY].map(c =>
        this.spTargetValue(c) - (c.location === GY ? 30 : 0)));
      return value > 0 ? value : -100;
    }
    if (index !== 1 || last?.player !== 1 || last.negated || publicProtocolProtection(last, { cards: this.cards })) return -100;
    const targetable = (c: Card) => isFaceUp(c) && publicMonsterTargetable(c, { cards: this.cards });
    const own = this.ownMZ.filter(targetable);
    const enemy = this.oppMZ.filter(targetable);
    const protecting = own.some(c => this.spThreatened(c) && (enemy.length || own.some(other =>
      other !== c && (other.code === C.spLittleKnight || !BOSS_PROTECTED.has(other.code) ||
        BOSS_PROTECTED.has(c.code) || this.spThreatened(other)))));
    return protecting ? 115 : own.length && Math.max(-100, ...enemy.map(c => this.spTargetValue(c))) >= 65 ? 85 : -100;
  }

  private spThreatened(c: Card) {
    return this.memory.chain.some(link => link.player === 1 && !link.negated &&
      (publicEffectClearsBoard(link) || link.targets?.some(x =>
        x.controller === c.controller && x.location === c.location && x.sequence === c.sequence)));
  }

  private phalanxSavingValue(card: Card): number {
    if (card.controller !== 0 || !isFaceUp(card) ||
        !((card.location === MZ || card.location === SZ) && (isMonster(card) || CENTURION_MAIN_MONSTERS.has(card.code))) ||
        !publicMonsterTargetable(card, this.utilityFrame()) || !this.spThreatened(card)) return 0;
    if (BOSS_PROTECTED.has(card.code)) return 2000;
    return CENTURION_MAIN_MONSTERS.has(card.code) && this.hasFaceUpStandUp() ? 1740 : 0;
  }

  private primusCost(c: Card) {
    if (c.controller !== 0 || c.code === C.primeraPrimus || BOSS_PROTECTED.has(c.code) ||
        [C.standUp, C.regained, C.phalanx, C.trueAwakening].some(code => code === c.code)) return -1000;
    if (c.location === SZ && CENTURION_MAIN_MONSTERS.has(c.code))
      return this.canSpecialSummonFromSZ(c.code) ? -60 : 50;
    if (c.location === SZ && !isFaceUp(c)) return 28;
    if (c.location === MZ && c.code === C.token) return 40;
    return -100;
  }

  private primusExchange() {
    return Math.max(-100, ...[...this.ownMZ, ...this.ownSZ].map(c => this.primusCost(c))) > 0 &&
      [...this.oppMZ, ...this.oppSZ].some(c =>
        publicFieldRemovalValue(c, new Set(), { cards: this.cards, targeted: false, mode: 'destroy' }) >= 30);
  }

  private linkPlan(code: number) {
    const fiend = (c: Card) => FIENDSMITH_LIGHT_FIENDS.has(c.code) || c.attribute === LIGHT && c.race === 8;
    const effect = (c: Card) => !!((c.type ?? 0) & 0x20) || CENTURION_MAIN_MONSTERS.has(c.code) ||
      BOSS_PROTECTED.has(c.code) || FIENDSMITH_LIGHT_FIENDS.has(c.code);
    const eligible = (c: Card) => isFaceUp(c) && !BOSS_PROTECTED.has(c.code) && c.code !== C.primeraPrimus;
    if (![C.requiem, C.sequence, C.closedMoon, C.spLittleKnight, C.spheres, C.silhouhatte, C.lyna].some(x => x === code)) return;
    return planLinkMaterials(this.ownMZ, {
      rating: code === C.requiem ? 1 : 2, min: code === C.requiem ? 1 : 2,
      eligible: c => eligible(c as Card) &&
        (code === C.requiem ? fiend(c as Card) :
          [C.spLittleKnight, C.silhouhatte, C.closedMoon].some(x => x === code) ? effect(c as Card) :
          code === C.spheres ? c.race === DRAGON : !((c.type ?? 0) & 0x4000)),
      group: cards => (code !== C.sequence || cards.some(c => fiend(c as Card))) &&
        (code !== C.lyna || cards.some(c => c.attribute === LIGHT)) &&
        hasLinkSummonZone([...this.ownMZ, ...this.oppMZ], cards),
    }, c => (code === C.spLittleKnight && (c.type ?? 0) & EXTRA_TYPES ? 100 : 0) - effectiveAtk(c) / 100 -
      Number(c.code === C.primera || c.code === C.atrii) * 25);
  }

  private fiendsmithEquipTarget(c: Card) {
    return isFaceUp(c) && !((c.type ?? 0) & LINK) &&
      (FIENDSMITH_LIGHT_FIENDS.has(c.code) || c.attribute === LIGHT && c.race === 8);
  }

  private chorozoLine() {
    if (!this.hasExtraCard(C.auxila) && !this.hasExtraCard(C.legatia) && !(this.hasExtraCard(C.crimsonDragon) && this.crimsonTarget()))
      return;
    const board = [...this.ownMZ.filter(isFaceUp), ...this.ownSZ.filter(isFaceUp)];
    const spellcaster = (x: Card) => x.race === 2 || x.code === C.primera || x.code === C.primeraPrimus;
    const safe = (x: Card) => !BOSS_PROTECTED.has(x.code) && x.code !== C.primeraPrimus;
    const eight = this.ownMZ.filter(x => isFaceUp(x) && safe(x) && !isTuner(x) && x.level === 8);
    if (!eight.length) return;
    const material = board.find(x => safe(x) && !eight.includes(x) && ((x.type ?? 0) & EXTRA_TYPES ||
      FIENDSMITH_LIGHT_FIENDS.has(x.code) && [C.requiem, C.sequence, C.lacrimaFusion, C.closedMoon].some(code => code === x.code)));
    const mage = board.find(x => x !== material && safe(x) && !eight.includes(x) && spellcaster(x) &&
      (x.code !== C.primera || x.location === MZ && (this.memory.usedPrimeraSearchTurn === this.state.turn || x.disabled)));
    return mage ? { mage, material } : undefined;
  }

  private projectedCenturionTuner() {
    if (![C.auxila, C.legatia, C.crimsonDragon].some(code => this.hasExtraCard(code))) return false;
    const tuner = (c: Card) => c.code === C.primera || c.code === C.atrii;
    return this.hasOwnLv4TunerOnField() ||
      (this.prompt.choices ?? []).some(c => c.label === L.normal && c.card && tuner(c.card)) ||
      this.ownSZMonsters().some(c => tuner(c) && this.canSpecialSummonFromSZ(c.code)) ||
      (this.hasFaceUpStandUp() || this.ownHand.some(c => c.code === C.standUp)) &&
        this.ownHand.length > 1 && this.deck.main.some(code =>
          (code === C.primera || code === C.atrii) && !this.cards.some(c => c.controller === 0 && c.code === code && c.location !== DECK));
  }

  private xyzMaterials(c: Card) {
    return c.overlays?.length ?? this.cards.filter(x => x.controller === c.controller && x.location === (MZ | 128) &&
      x.sequence === c.sequence).length;
  }

  private gabongaScore(c: Card) {
    if (c.location === GY) {
      return !this.memory.gabongaRevived && this.ownMZ.filter(x => x.sequence < 5).length < 5 &&
        (this.ownMZ.length === 0 || this.oppMZ.length > 0 || this.oppSZ.length > 0 ||
          this.state.turnPlayer === 0 && this.state.phase === MAIN1 && this.state.turn > 1) ? 760 : -100;
    }
    if (c.location !== MZ) return -100;
    const target = Math.max(-100, ...this.oppSZ.map(x =>
      publicFieldRemovalValue(x, new Set(), { cards: this.cards, chains: this.memory.chain, mode: 'send' })));
    return target >= 50 ? 760 + target : -100;
  }

  private isFieldDisabled(card: Card): boolean {
    const live = this.resolveCard(card) ?? card;
    return Boolean(live.disabled || ((live.status ?? 0) & 1) ||
      (live.location === MZ && this.memory.disabledMonsters.has(`0:${MZ}:${live.sequence ?? -1}`)));
  }

  private drawAdjusted(result: { score: number; reason: string }, source: number, payoff = 0, normal = false) {
    if (result.score <= 0 || this.memory.searchLocked) return result;
    const draws = summonDrawCost(this.memory.drawTaxes, source, normal);
    if (!draws) {
      if (!normal && this.state.turnPlayer === 0 && this.memory.drawTaxes.size > 0 && this.memory.taxSpecials >= 3)
        return { score: -100, reason: 'hold-under-draw-tax-cap' };
      return result;
    }
    const established = this.ownMZ.some(c =>
      (c.code === C.auxila || c.code === C.legatia || BOSS_PROTECTED.has(c.code)) &&
      isFaceUp(c) && !this.isFieldDisabled(c));
    if (!normal) {
      if (this.memory.taxSpecials >= 3) return { score: -100, reason: 'hold-under-draw-tax-cap' };
      if (established && (this.memory.taxSpecials >= 2 || payoff < draws * 180))
        return { score: -100, reason: 'hold-under-draw-tax' };
      if (this.memory.taxSpecials >= 2 && payoff < 150)
        return { score: -100, reason: 'hold-under-draw-tax' };
      if (draws >= 2 && payoff < 180)
        return { score: -100, reason: 'hold-under-draw-tax' };
    }
    return { ...result, score: result.score - draws * 230 };
  }

  private activationSource(card: Card, desc?: number) {
    const code = card.code, loc = card.location, i = descIndex(code, desc);
    if (loc === SZ && CENTURION_MAIN_MONSTERS.has(code)) return SZ;
    if (code === C.standUp && loc === SZ && i === 1 || code === C.sequence && loc === MZ ||
        code === C.quasar && i === 1 ||
        code === C.crimsonDragon && loc === MZ && (i === 1 || !desc)) return EXTRA;
    if (code === C.requiem && loc === MZ && i === 0) return this.requiemSource();
    if (code === C.wakeUp && loc !== GY) return 0; // A new Token has no previous location.
    if (code === C.azurune && loc === SZ) return SZ;
    if (code === C.supernova && loc === BANISHED && i === 1) return BANISHED;
    if (BYSTIAL_LV6.has(code) && loc === HAND || code === C.gargoyle && loc === HAND) return HAND;
    if (code === C.disPater && loc === MZ && i === 2) return BANISHED;
    if (code === C.spheres && loc === GY) return DECK;
    if (code === C.zombieVampire && loc === MZ || code === C.regained && loc === SZ && i === 1 ||
        code === C.phalanx && loc === GY || code === C.engraver && loc === GY || code === C.lurrie && loc === GY ||
        code === C.primeraPrimus && loc === GY || code === C.bigGabonga && loc === GY ||
        code === C.emeth && loc === GY || code === C.lacrimaFusion && loc === MZ) return GY;
    if (code === C.emeth && loc === HAND) return HAND;
    return undefined;
  }

  private requiemSource() {
    const targets = [C.engraver, C.lacrimaMain];
    const deckStock = targets.some(code => this.deck.main.filter(id => id === code).length >
      this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK).length);
    return !deckStock && this.ownHand.some(c => targets.some(code => code === c.code)) ? HAND : DECK;
  }

  private purgeRestricts(card: Card): boolean {
    // A Centur-Ion in backrow has Trap effects until it becomes a monster.
    if (card.location === SZ || !isMonster(card) && !CENTURION_MAIN_MONSTERS.has(card.code) &&
        ![C.ash, C.imsety, C.disPater, C.supernova, C.auxila].some(code => code === card.code)) return false;
    const dark = [C.trudea, C.atrii, C.gargoyle, C.chimerea, C.imsety, C.disPater, C.supernova, C.auxila];
    const attribute = card.attribute || (card.code === C.ash ? 0x04 : dark.some(code => code === card.code) ? DARK : 0);
    return !!(attribute & (DARK | 0x04 | 0x08));
  }

  private purgeOpportunityCost(): number {
    const known = new Set([...this.ownHand, ...this.ownMZ, ...this.ownGY, ...this.ownSZ]
      .filter(c => this.purgeRestricts(c.location === SZ && CENTURION_MAIN_MONSTERS.has(c.code) ? { ...c, location: MZ } : c))
      .filter(c => !c.disabled && (c.location !== GY || CENTURION_MAIN_MONSTERS.has(c.code) ||
        BYSTIALS.has(c.code) || HORUS_MONSTERS.has(c.code)))
      .map(c => c.code));
    return known.size * 15;
  }

  private standUpPayoff(): number {
    const hasLevel12 = this.hasOwnLv4TunerOnField() && this.hasOwnLv8NonTunerOnField() ||
      this.hasOwnLv8TunerOnField() && this.ownMZ.some(c => isFaceUp(c) && !isTuner(c) && c.level === 4);
    if (hasLevel12 && (this.hasExtraCard(C.crimsonDragon) && this.crimsonTarget() ||
        this.hasExtraCard(C.legatia) && this.oppHasThreatOnField())) return 240;
    if (this.ownMZ.some(c => this.spThreatened(c))) return 175;
    return !this.hasOwnAuxilaOrLegatia() && hasLevel12 && this.hasExtraCard(C.auxila) ? 150 : 0;
  }

  private adjustActivation(result: { score: number; reason: string }, card: Card, desc?: number) {
    if (card.location === MZ && this.isFieldDisabled(card))
      return { score: -100, reason: 'hold-disabled-monster' };
    if (card.location === SZ && this.memory.impermColumns.has(card.sequence))
      return { score: -100, reason: 'hold-imperm-column' };
    if (this.memory.purgeLocked && this.purgeRestricts(card))
      return { score: -100, reason: 'hold-dominus-locked-effect' };
    if (!this.memory.drawTaxes.size || result.score <= 0) return result;
    const source = this.activationSource(card, desc);
    if (source === undefined) return result;
    const payoff = card.code === C.standUp && source === EXTRA ? this.standUpPayoff() :
      card.code === C.crimsonDragon && this.crimsonTarget() ? 240 :
      !this.hasOwnAuxilaOrLegatia() && (card.code === C.phalanx ||
        card.code === C.wakeUp && this.ownMZ.some(c => isFaceUp(c) && isTuner(c)) && this.hasExtraCard(C.auxila)) ? 150 :
      card.code === C.regained && !this.hasOwnAuxilaOrLegatia() && this.ownGY.some(c => c.code === C.druiswurm) ? 130 : 0;
    return this.drawAdjusted(result, source, payoff);
  }

  private scoreMainActivate(card: Card, desc?: number) {
    if (card.code === C.standUp && card.location === SZ && descIndex(card.code, desc) === 1)
      return this.scoreChainChoice(card, desc);
    return this.adjustActivation(this.scoreMainActivateBase(card, desc), card, desc);
  }

  private scoreMainActivateBase(card: Card, desc?: number): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;
    const idx = descIndex(code, desc);

    // Never waste handtraps in own Main Phase!
    if (HANDTRAPS.has(code) && loc === HAND) return { score: -100, reason: `hold-ht-${code}` };

    // 1. Searchers & Starters (Horus / Fiendsmith / Centur-Ion)
    if (code === C.terraforming) {
      return this.hasFaceUpStandUp() ? { score: -10, reason: 'skip-terra-dup' } : { score: 960, reason: 'act-terraforming' };
    }
    if (code === C.bonfire) {
      return { score: 955, reason: 'act-bonfire' };
    }
    // Fiendsmith Engine Starters: Engraver -> Tract -> Lurrie -> Requiem -> Lacrima -> Sequence -> Desirae!
    if (code === C.engraver && loc === HAND) {
      return { score: 948, reason: 'act-fs-engraver-search' };
    }
    if (code === C.tract && (loc === HAND || loc === SZ)) {
      return { score: 945, reason: 'act-fs-tract' };
    }
    if (code === C.requiem && loc === MZ && idx === 0) {
      return { score: 942, reason: 'act-fs-requiem-ss' };
    }
    if (code === C.sequence && loc === MZ && idx === 0) {
      return { score: 938, reason: 'act-fs-sequence-fuse' };
    }
    if (code === C.engraver && loc === GY) {
      if (this.ownMZ.length < 5) return { score: 932, reason: 'act-fs-engraver-gy-ss' };
      return { score: -10, reason: 'skip-fs-engraver-gy-full' };
    }
    if (code === C.sequence && loc === GY) {
      // Equip Sequence from GY to Desirae or Lacrima Fusion!
      if (this.ownMZ.some(m => isFaceUp(m) && (m.code === C.desirae || m.code === C.lacrimaFusion)) || this.hasExtraCard(C.chorozo) && this.chorozoLine() && this.ownMZ.some(c => this.fiendsmithEquipTarget(c))) {
        return { score: 928, reason: 'act-fs-sequence-equip' };
      }
      return { score: -10, reason: 'skip-fs-sequence-equip' };
    }
    if (code === C.requiem && loc === GY) {
      // Only equip Requiem from GY to Desirae (if Sequence not equipped) or if we want Chorozo material!
      if (this.ownMZ.some(m => isFaceUp(m) && m.code === C.desirae) || this.hasExtraCard(C.chorozo) && this.chorozoLine() && this.ownMZ.some(c => this.fiendsmithEquipTarget(c))) {
        return { score: 870, reason: 'act-fs-requiem-equip-desirae' };
      }
      return { score: -10, reason: 'skip-fs-requiem-equip' };
    }
    if (code === C.desirae && loc === MZ && this.oppMZ.concat(this.oppSZ).some(isFaceUp)) {
      return { score: 865, reason: 'act-fs-desirae-negate-main' };
    }
    // Horus Engine Starters: Imsety -> King's Sarcophagus -> Mill Hapi -> Free Lv8 Bodies!
    if (code === C.imsety && loc === HAND && this.ownHand.length >= 2) {
      return { score: 946, reason: 'act-horus-imsety-search' };
    }
    if (code === C.sarcophagus && loc === HAND) {
      if (this.ownSZ.some(s => s.code === C.sarcophagus && isFaceUp(s))) return { score: -20, reason: 'skip-sarc-dup' };
      return { score: 940, reason: 'act-horus-sarcophagus' };
    }
    if (code === C.sarcophagus && loc === SZ) {
      const hasImsetyOrHapiInDeck = !this.ownGY.some(g => g.code === C.hapi) && !this.ownMZ.some(m => m.code === C.hapi);
      const bestDiscard = this.ownHand.length ? Math.max(...this.ownHand.map(h => this.scoreDiscardCost(h))) : 0;
      if (hasImsetyOrHapiInDeck && bestDiscard >= 250 && this.ownHand.length >= 1) {
        return { score: 892, reason: 'act-horus-sarc-mill' };
      }
      return { score: -10, reason: 'skip-horus-sarc-mill' };
    }
    if (code === C.zombieVampire && loc === MZ) {
      return { score: 888, reason: 'act-zombie-vampire-mill' };
    }
    if (code === C.lubellion && loc === HAND) {
      return { score: 920, reason: 'act-lubellion-search' };
    }
    if (code === C.lubellion && loc === MZ) {
      return { score: 890, reason: 'act-lubellion-regained' };
    }

    // 2. Stand Up Centur-Ion! (Field Spell)
    if (code === C.standUp && loc === HAND) {
      if (this.hasFaceUpStandUp()) return { score: -20, reason: 'skip-standup-dup' };
      return { score: 910, reason: 'act-standup-field' };
    }
    if (code === C.standUp && loc === SZ) {
      // Field ②: discard 1 to place a Centur-Ion monster from Deck to S/T zone
      if (this.ownHand.length === 0) return { score: -10, reason: 'skip-standup-no-hand' };
      const bestDiscard = Math.max(...this.ownHand.map(h => this.scoreDiscardCost(h)));
      if (bestDiscard < 150 && this.hasOwnAuxilaOrLegatia() && this.ownSZMonsters().length >= 2) {
        return { score: -10, reason: 'skip-standup-save-hand' };
      }
      return { score: 880, reason: 'act-standup-place' };
    }

    // 3. Centur-Ion Trudea on Field (place self + 1 Centur-Ion from Deck/Hand into S/T)
    if (code === C.trudea && loc === MZ) {
      // If we already have a Lv4 Tuner on field (e.g. Primera) and Trudea is Lv4, placing Trudea+Primera/Gargoyle is GREAT
      // unless Trudea is already Lv8 ready to Synchro 12!
      if ((card.level ?? 4) === 8 && this.hasOwnLv4TunerOnField()) {
        return { score: -20, reason: 'hold-trudea-lv8-synchro' };
      }
      if (this.ownSZ.filter(s => (s.sequence ?? 0) < 5).length <= 3) {
        return { score: 905, reason: 'act-trudea-place' };
      }
      return { score: -10, reason: 'skip-trudea-full-sz' };
    }

    // 4. Special Summoning Centur-Ion Monsters from S/T Zone!
    if (loc === SZ && CENTURION_MAIN_MONSTERS.has(code)) {
      if (!this.canSpecialSummonFromSZ(code)) return { score: -50, reason: `locked-sz-${code}` };
      // If we already have Auxila/Legatia + Crimson Dragon setup ready and we are on Turn 1 Main 1,
      // KEEP Primera + Trudea/Gargoyle in S/T Zone for Opponent's Turn Crimson Dragon -> Cosmic Blazar Dragon!
      const alreadyBuiltBoss = this.hasOwnLv12SynchroOnField() && this.hasFaceUpStandUp();
      const canMakeAnotherLv12 =
        (code === C.primera && (this.hasOwnLv8NonTunerOnField() || this.ownSZMonsters().some(s => (s.code === C.trudea || s.code === C.gargoyle) && this.canSpecialSummonFromSZ(s.code))))
        || ((code === C.trudea || code === C.gargoyle) && this.hasOwnLv4TunerOnField());
      if (alreadyBuiltBoss && this.state.turn === 1 && !this.ownMZ.some(m => m.code === C.primera && isFaceUp(m))) {
        // Save S/T Primera & Trudea for opponent's turn Stand Up -> Crimson Dragon -> Blazar!
        if (this.ownSZMonsters().length <= 2) {
          return { score: -30, reason: `save-sz-for-opp-turn-${code}` };
        }
      }
      if (code === C.primera && this.memory.usedPrimeraSearchTurn !== this.state.turn) {
        return { score: 895, reason: 'ss-sz-primera-search' };
      }
      if (canMakeAnotherLv12 || !alreadyBuiltBoss) {
        if (code === C.primera) return { score: 865, reason: 'ss-sz-primera' };
        if (code === C.trudea) return { score: 860, reason: 'ss-sz-trudea' };
        if (code === C.gargoyle) return { score: 855, reason: 'ss-sz-gargoyle' };
        if (code === C.atrii) return { score: 850, reason: 'ss-sz-atrii' };
        if (code === C.emeth && this.hasOwnLv4TunerOnField()) return { score: 865, reason: 'ss-sz-emeth' };
        if (code === C.chimerea && this.hasOwnLv8TunerOnField()) return { score: 850, reason: 'ss-sz-chimerea' };
      }
      return { score: 520, reason: `ss-sz-body-${code}` };
    }

    // 5. Emblema Oath
    if (code === C.oath && (loc === HAND || loc === SZ)) {
      const set = idx === 1;
      return { score: set === this.oathPrefersSet() ? 895 : 875, reason: set ? 'act-oath-set' : 'act-oath-place' };
    }

    // 6. Centur-Ion Gargoyle II from Hand (send 1 face-up Centur-Ion card to GY -> SS self)
    if (code === C.gargoyle && loc === HAND) {
      // Only send a dispensable face-up Centur-Ion card (e.g. a locked Trudea in S/T or extra S/T monster), NOT our only Stand Up or Boss!
      const hasSafeFodder = this.ownSZMonsters().some(s => !this.canSpecialSummonFromSZ(s.code))
        || this.ownSZMonsters().length >= 2
        || (this.hasOwnLv4TunerOnField() && this.ownSZMonsters().length >= 1 && !this.hasOwnLv8NonTunerOnField());
      if (hasSafeFodder) {
        return { score: 845, reason: 'act-gargoyle-hand-ss' };
      }
      return { score: -20, reason: 'hold-gargoyle-no-fodder' };
    }

    // 7. Wake Up Centur-Ion!
    if (code === C.wakeUp && loc === GY) {
      return { score: 810, reason: 'act-wakeup-gy-mill' };
    }
    if (code === C.wakeUp && (loc === HAND || loc === SZ)) {
      if (this.hasCenturionSZMonster() && this.ownMZ.length < 5) {
        // Great when we have a Lv4 Tuner (declare 8 -> Lv12) or Lv8 Non-Tuner (declare 4 -> Lv12) or need bodies!
        if (this.hasOwnLv4TunerOnField() || this.hasOwnLv8NonTunerOnField() || !this.hasOwnLv12SynchroOnField()) {
          return { score: 840, reason: 'act-wakeup-token' };
        }
      }
      return { score: -10, reason: 'hold-wakeup' };
    }

    // 8. Centur-Ion Bonds
    if (code === C.bonds && (loc === HAND || loc === SZ)) {
      const hasTarget = this.ownHand.some(h => CENTURION_MAIN_MONSTERS.has(h.code))
        || this.ownGY.some(g => CENTURION_MAIN_MONSTERS.has(g.code));
      if (hasTarget && this.ownSZ.filter(s => (s.sequence ?? 0) < 5).length <= 4) {
        return { score: 830, reason: 'act-bonds-place' };
      }
      return { score: -10, reason: 'hold-bonds' };
    }

    // 9. Centur-Ion Phalanx GY revive!
    if (code === C.phalanx && loc === GY) {
      if (this.ownGY.some(g => CENTURION_SYNCHROS.has(g.code)) && this.ownMZ.length < 5) {
        return { score: 825, reason: 'act-phalanx-gy-revive' };
      }
      return { score: -10, reason: 'skip-phalanx-gy' };
    }

    // 10. Crimson Dragon ② on own turn -> tag out into Cosmic Blazar Dragon if we have another Lv12 Synchro!
    if (code === C.crimsonDragon && loc === MZ) {
      if (this.crimsonTarget()) {
        return { score: 940, reason: 'act-crimson-tagout-blazar' };
      }
      return { score: -20, reason: 'hold-crimson-no-target' };
    }

    // 11. Bystial Dis Pater ① (revive banished LIGHT/DARK)
    if (code === C.disPater && loc === MZ) {
      const hasBanishedLD = this.ownBanished.some(isLightOrDark) || this.oppBanished.some(isLightOrDark);
      if (hasBanishedLD && this.ownMZ.length < 5) {
        return { score: 835, reason: 'act-dispater-revive' };
      }
      return { score: -10, reason: 'skip-dispater' };
    }

    // 12. Baronne de Fleur ① (pop 1 opp card)
    if (code === C.baronne && loc === MZ) {
      if (this.oppMZ.length + this.oppSZ.length > 0) {
        return { score: 820, reason: 'act-baronne-pop' };
      }
      return { score: -30, reason: 'skip-baronne-no-opp' };
    }

    // 13. Sakitama (Spirit extra Normal Summon)
    if (code === C.sakitama && loc === HAND) {
      if (this.ownMZ.length < 5) return { score: 790, reason: 'act-sakitama-ns' };
      return { score: -10, reason: 'skip-sakitama' };
    }

    // 14. Bystials in Hand on Own Main Phase
    if (BYSTIAL_LV6.has(code) && loc === HAND) {
      const hasOppLD = this.oppGY.some(g => isMonster(g) && isLightOrDark(g));
      const hasOwnFodderLD = this.ownGY.some(g => isMonster(g) && isLightOrDark(g) && !CENTURION_SYNCHROS.has(g.code));
      if (hasOppLD || hasOwnFodderLD) {
        // Great extender for Lv10 Synchro (Dis Pater / Chaos Angel / Baronne) or Lubellion tribute!
        const bonus = code === C.magnamhut ? 40 : code === C.saronir ? 30 : code === C.druiswurm ? 20 : 10;
        return { score: 780 + bonus, reason: `act-bystial-main-${code}` };
      }
      return { score: -10, reason: `hold-bystial-${code}` };
    }

    // 15. Board breakers & Talents / Thrust / Ultimate Slayer
    if (code === C.ultimateSlayer && this.oppMZ.some(m => isFaceUp(m) && ((m.type ?? 0) & EXTRA_TYPES) !== 0)) {
      return { score: 930, reason: 'act-ultimate-slayer' };
    }
    if (code === C.talents) {
      return { score: 870, reason: 'act-talents' };
    }
    if (code === C.thrust) {
      return { score: 865, reason: 'act-thrust' };
    }

    // 16. TY-PHON bounce / Zeus wipe / Dingirsu / S:P / Big Gabonga
    if (code === C.typhon && loc === MZ && this.oppMZ.length > 0) {
      return { score: 850, reason: 'act-typhon-bounce' };
    }
    if (code === C.zeus && loc === MZ) return this.scoreChainChoice(card, desc);
    if (code === C.bigGabonga) return { score: this.gabongaScore(card), reason: 'act-gabonga' };
    if (code === C.spLittleKnight) return { score: this.spActivation(desc), reason: 'act-sp' };

    // 17. Called by the Grave / Crossout / Imperm / Phalanx / Azurune / Black Goat / Dominus Purge: hold for reactive windows!
    if (code === C.called || code === C.crossout || code === C.imperm || code === C.phalanx || code === C.azurune || code === C.blackGoat || code === C.dominusPurge) {
      return { score: -40, reason: `hold-reactive-${code}` };
    }

    return { score: 150, reason: `act-other-${code}` };
  }

  private scoreNormalSummon(card: Card) {
    return this.drawAdjusted(this.scoreNormalSummonBase(card), HAND, 0, true);
  }

  private scoreNormalSummonBase(card: Card): { score: number; reason: string } {
    const code = card.code;
    const guarded = guardNormalSummon(code, card.level ?? 0);
    if (guarded !== undefined) return { score: guarded, reason: 'hold-normal-summon' };
    if (code === C.primera) return { score: 900, reason: 'ns-primera' };
    if (code === C.trudea) return { score: 895, reason: 'ns-trudea' };
    if (code === C.lacrimaMain) return { score: 892, reason: 'ns-fs-lacrima' };
    if (code === C.atrii) return { score: 850, reason: 'ns-atrii' };
    if (code === C.chimerea) return { score: 840, reason: 'ns-chimerea' };
    if (code === C.lurrie && this.hasExtraCard(C.requiem)) return { score: 830, reason: 'ns-fs-lurrie' };
    if (code === C.sakitama) return { score: 800, reason: 'ns-sakitama' };
    if (this.ownMZ.length === 0 && !HANDTRAPS.has(code) && effectiveAtk(card) >= 1200) {
      return { score: 300, reason: `ns-body-${code}` };
    }
    return { score: -50, reason: `skip-ns-${code}` };
  }

  private scoreMainSpecialSummon(card: Card) {
    if (card.location === EXTRA && this.oathBlocksExtra(card.code))
      return { score: -100, reason: 'hold-oath-extra-lock' };
    if (card.location === EXTRA && !this.memory.searchLocked && summonDrawCost(this.memory.drawTaxes, EXTRA) > 0 &&
        (card.code === C.requiem || card.code === C.sequence || card.code === C.closedMoon || card.code === C.zombieVampire))
      return { score: -100, reason: 'hold-ladder-under-draw-tax' };
    const result = this.scoreMainSpecialSummonBase(card);
    const payoff = card.code === C.chaosAngel && this.oppHasThreatOnField() ||
      card.code === C.crimsonDragon && this.crimsonTarget() || card.code === C.legatia && this.oppHasThreatOnField() ||
      !this.hasOwnAuxilaOrLegatia() && (card.code === C.auxila || card.code === C.baronne || card.code === C.disPater || card.code === C.photonLord) ? 155 : 0;
    return this.drawAdjusted(result, card.location, payoff);
  }

  private scoreMainSpecialSummonBase(card: Card): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;

    // 0. Horus GY Inherent Special Summons (Imsety / Hapi -> FREE Lv8 bodies!)
    if (HORUS_MONSTERS.has(code) && loc === GY) {
      if (this.ownMZ.length < 5) return { score: 938, reason: `ss-horus-gy-${code}` };
      return { score: -10, reason: 'skip-horus-gy-full' };
    }

    // 0b. Fiendsmith Link Ladder (Requiem -> Sequence -> Desirae / Lacrima Fusion!)
    if (code === C.requiem) {
      const hasFiendStarter = this.ownMZ.some(m => isFaceUp(m) && (m.code === C.lurrie || m.code === C.lacrimaMain || m.code === C.closedMoon || m.code === C.engraver));
      if (hasFiendStarter && this.linkPlan(code)) return { score: 944, reason: 'link-fs-requiem' };
      return { score: -50, reason: 'skip-fs-requiem' };
    }
    if (code === C.sequence) {
      const fsBodies = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code) && FIENDSMITH_LIGHT_FIENDS.has(m.code)).length;
      const nonBossBodies = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code)).length;
      if (fsBodies >= 1 && nonBossBodies >= 2 && this.linkPlan(code) && (this.hasExtraCard(C.desirae) || this.hasExtraCard(C.lacrimaFusion))) {
        return { score: 936, reason: 'link-fs-sequence' };
      }
      return { score: -60, reason: 'skip-fs-sequence' };
    }
    if (code === C.closedMoon) {
      // Only bridge 2 non-boss non-tuner leftover bodies into Closed Moon -> Requiem if we have Requiem in Extra and haven't done Fiendsmith yet
      const nonBossBodies = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code) && !CENTURION_SYNCHROS.has(m.code)).length;
      if (nonBossBodies >= 2 && this.linkPlan(code) && this.hasExtraCard(C.requiem) && !this.ownMZ.some(m => m.code === C.desirae) && !this.hasOwnLv4TunerOnField()) {
        return { score: 775, reason: 'link-fs-closed-moon' };
      }
      return { score: -70, reason: 'skip-closed-moon' };
    }

    // 1. Bystial Lubellion SS from Hand/GY by tributing Lv6+ DARK Dragon
    if (code === C.lubellion && (loc === HAND || loc === GY)) {
      const hasLv6DarkDragon = this.ownMZ.some(m => isFaceUp(m) && BYSTIAL_LV6.has(m.code));
      if (hasLv6DarkDragon) return { score: 875, reason: 'ss-lubellion' };
      return { score: -40, reason: 'skip-lubellion-protect-boss' };
    }

    // 2. Synchro Summons (Core Centur-Ion Win Condition!)
    if (code === C.auxila) {
      // #1 Priority Turn 1 Synchro: searches any Centur-Ion card + protects S/T zone + end-phase places monster!
      if (!this.ownMZ.some(m => m.code === C.auxila && isFaceUp(m))) {
        return { score: 935, reason: 'synchro-auxila' };
      }
      return { score: 820, reason: 'synchro-auxila-2nd' };
    }
    if (code === C.crimsonDragon) {
      // Only summon Crimson Dragon if we ALREADY have another Lv12 Synchro (Auxila/Legatia) AND Blazar/Supernova/Quasar in Extra!
      if (this.crimsonTarget()) {
        return { score: 930, reason: 'synchro-crimson-dragon' };
      }
      return { score: -80, reason: 'skip-crimson-no-pair' };
    }
    if (code === C.legatia) {
      // Great draw + pop highest ATK opp monster + end-phase place!
      const bonus = this.oppMZ.length > 0 ? 45 : 0;
      return { score: 895 + bonus, reason: 'synchro-legatia' };
    }
    if (code === C.primeraPrimus) {
      // Lv8 Synchro Tuner: searches Emblema Oath (or GY recovery) + optional pop!
      return { score: 890, reason: 'synchro-primera-primus' };
    }
    if (code === C.baronne) {
      return { score: 915, reason: 'synchro-baronne' };
    }
    if (code === C.disPater) {
      return { score: 905, reason: 'synchro-dis-pater' };
    }
    if (code === C.chaosAngel) {
      const bonus = this.oppMZ.length + this.oppSZ.length > 0 ? 35 : 0;
      return { score: 885 + bonus, reason: 'synchro-chaos-angel' };
    }
    if (code === C.pep) {
      return { score: 870, reason: 'synchro-pep' };
    }
    if (code === C.omega) {
      return { score: 810, reason: 'synchro-omega' };
    }
    if (code === C.scarred) {
      return { score: 780, reason: 'synchro-scarred' };
    }

    // 3. Xyz / Link utility (NEVER eat our boss Synchros!)
    const nonBossCount = this.ownMZ.filter(m => isFaceUp(m) && !BOSS_PROTECTED.has(m.code)).length;
    const horusLv8Count = this.ownMZ.filter(m => isFaceUp(m) && HORUS_MONSTERS.has(m.code)).length;
    if (code === C.photonLord) {
      // Rank 8 Monster Negate with Horus Lv8s! Priority when we have 2 Horus and don't need them for immediate Lv12 Synchro
      if (horusLv8Count >= 2 && (!this.projectedCenturionTuner() || this.hasOwnAuxilaOrLegatia())) {
        return { score: 908, reason: 'xyz-photon-lord' };
      }
      return { score: -40, reason: 'skip-photon-lord' };
    }
    if (code === C.zombieVampire) {
      // Mill 4 + revive starter when we have 2 Horus Lv8s and NO Centur-Ion play yet!
      if (horusLv8Count >= 2 && !this.projectedCenturionTuner() && !this.hasOwnAuxilaOrLegatia()) {
        return { score: 912, reason: 'xyz-zombie-vampire' };
      }
      return { score: -50, reason: 'skip-zombie-vampire' };
    }
    if (code === C.dweller) {
      if (this.state.turn === 1 && !this.hasOwnLv4TunerOnField() && nonBossCount >= 2) {
        return { score: 680, reason: 'xyz-dweller' };
      }
      return { score: -70, reason: 'skip-dweller' };
    }
    if (code === C.silhouhatte) {
      // Silhouhatte Rabbit sets Azurune from Deck! Only make using non-bosses when we have Azurune in Deck
      if (this.linkPlan(code) && this.deck.main.includes(C.azurune) && !this.ownSZ.some(s => s.code === C.azurune) && !this.ownGY.some(g => g.code === C.azurune)) {
        return { score: 770, reason: 'link-silhouhatte' };
      }
      return { score: -60, reason: 'skip-silhouhatte' };
    }
    if (code === C.spheres) {
      if (this.linkPlan(code) && !this.hasOwnAuxilaOrLegatia()) {
        return { score: 740, reason: 'link-spheres' };
      }
      return { score: -60, reason: 'skip-spheres' };
    }
    if (code === C.spLittleKnight) {
      const plan = this.linkPlan(code);
      if (plan && (this.oppMZ.length + this.oppSZ.length > 0 ||
          plan.some(c => (c.type ?? 0) & EXTRA_TYPES) && this.oppGY.some(c => this.spTargetValue(c) >= 55)) &&
          (this.state.phase === MAIN2 || this.battleDamage() < this.state.lp[1])) {
        return { score: 760, reason: 'link-sp' };
      }
      return { score: -80, reason: 'skip-sp-protect-boss' };
    }
    if (code === C.lyna) return { score: this.linkPlan(code) && this.oppGY.some(c => c.attribute === LIGHT) ? 690 : -100, reason: 'link-lyna' };
    if (code === C.chorozo) return { score: this.chorozoLine()?.material ? 925 : -100, reason: 'contact-chorozo' };
    if (code === C.bigGabonga) {
      const bodies = this.ownMZ.filter(c => isFaceUp(c) && c.level === 6 && !BOSS_PROTECTED.has(c.code));
      const synchro = this.hasOwnLv4TunerOnField() && [C.disPater, C.chaosAngel, C.baronne].some(id => this.hasExtraCard(id));
      return { score: bodies.length >= 2 && (!synchro || this.gabongaScore({ ...card, location: MZ }) >= 860) ?
        this.gabongaScore({ ...card, location: MZ }) > 0 ? 920 : 740 : -100, reason: 'xyz-gabonga' };
    }
    if (code === C.dingirsu) {
      if (nonBossCount >= 2 && this.oppMZ.length + this.oppSZ.length > 0) {
        return { score: 790, reason: 'xyz-dingirsu' };
      }
      return { score: -50, reason: 'skip-dingirsu' };
    }
    if (code === C.bagoo) {
      // Emergency Turn 1 stall when we have two Lv4s and cannot make a Synchro
      if (this.state.turn === 1 && !this.hasOwnLv12SynchroOnField() && !this.hasOwnLv4TunerOnField() && nonBossCount >= 2) {
        return { score: 650, reason: 'xyz-bagoo-stall' };
      }
      return { score: -80, reason: 'skip-bagoo' };
    }
    if (code === C.zeus) {
      if (this.state.phase === MAIN2 && this.ownMZ.some(m => (!m.type || isXyz(m)) && zeusBase(m) && this.zeusWorth(m))) {
        return { score: 800, reason: 'xyz-zeus-m2' };
      }
      return { score: -80, reason: 'skip-zeus' };
    }
    if (code === C.typhon) {
      // TY-PHON locks all summons for rest of turn! ONLY summon when opponent has >=3000 boss we can't out & we have no other plays!
      if (this.oppMaxBattleStat() >= 3000 && (!this.hasOwnAuxilaOrLegatia() || this.ownMZ.every(effectDisabled)) &&
          !this.hasCenturionSZMonster() && this.ownMZ.length <= 1) {
        return { score: 260, reason: 'xyz-typhon-emergency' };
      }
      return { score: -120, reason: 'skip-typhon-lock' };
    }

    return { score: 200, reason: `ss-other-${code}` };
  }

  private scoreSetSpell(card: Card, isTurn1: boolean, isMain2: boolean): { score: number; reason: string } {
    const code = card.code;
    if (!SETTABLE_BACKROW.has(code)) return { score: -50, reason: `no-set-${code}` };
    // Never clog all 5 S/T zones (Centur-Ion needs at least 2 S/T slots for Primera + Trudea/Gargoyle!)
    const occupiedSZ = this.ownSZ.filter(s => (s.sequence ?? 0) < 5).length;
    if (occupiedSZ >= 3 && code !== C.phalanx && code !== C.trueAwakening && code !== C.imperm && code !== C.called) {
      return { score: -40, reason: 'preserve-sz-slots' };
    }
    if (code === C.imperm && this.ownMZ.length === 0 && this.ownSZ.length === 0) {
      return { score: -30, reason: 'keep-imperm-in-hand' };
    }
    if (code === C.phalanx || code === C.trueAwakening || code === C.azurune || code === C.dominusPurge || code === C.blackGoat) {
      return { score: isTurn1 || isMain2 ? 225 : 120, reason: `set-trap-${code}` };
    }
    if (code === C.called || code === C.crossout || code === C.imperm) {
      return { score: isTurn1 || isMain2 ? 210 : 110, reason: `set-interruption-${code}` };
    }
    if ((code === C.wakeUp || code === C.bonds) && (isTurn1 || isMain2) && occupiedSZ <= 2) {
      return { score: 150, reason: `set-quickplay-${code}` };
    }
    return { score: -20, reason: `skip-set-${code}` };
  }

  // ==================== BATTLE PHASE ====================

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
        const score = this.attackValue(card);
        if (score > 0) consider(ch, score, `attack-${code}`);
        continue;
      }

      if (lbl === L.main2) {
        consider(ch, 50, 'enter-main2');
        continue;
      }
      if (lbl === L.end) {
        consider(ch, 20, 'end-from-battle');
        continue;
      }
    }

    const required = !best && publicRequiredAttack(choices, o => {
      const attacker = this.resolveCard(o.card);
      if (!attacker) return -Infinity;
      return Math.max(-effectiveAtk(attacker), ...this.oppMZ.map(c => this.attackTargetValue(attacker, c)));
    });
    if (!best && !required) throw new Error('CenturIonPilot: no legal battle command');
    const picked = best ?? { choice: required!, score: 0, reason: 'minimize-required-attack-loss' };
    const pickedCard = this.resolveCard(picked.choice.card);
    if (picked.choice.label === L.attack && pickedCard) {
      this.memory.lastAttackCode = pickedCard.code;
      this.memory.attackChoice = pickedCard;
      this.memory.attackedKeys.add(cardKey(pickedCard));
    }
    return this.decide(picked.reason, { value: picked.choice.value }, pickedCard);
  }

  // ==================== CHAIN / QUICK EFFECTS (OPCODE 16) ====================

  private selectChain(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.fallback();

    const passChoice = choices.find(ch => ch.label === L.pass);
    let bestChoice: Choice | null = null;
    let bestScore = -Infinity;
    let bestReason = '';

    for (const ch of choices) {
      if (ch.label === L.pass) continue;
      const card = this.resolveCard(ch.card);
      if (!card) continue;
      const desc = ch.descriptionId ?? ch.card?.description;
      const s = this.scoreChainChoice(card, desc);
      if (s.score > 0 && s.score > bestScore) {
        bestChoice = ch;
        bestScore = s.score;
        bestReason = s.reason;
      }
    }

    if (bestChoice) {
      const pickedCard = this.resolveCard(bestChoice.card);
      const pickedDesc = bestChoice.descriptionId ?? bestChoice.card?.description;
      if (pickedCard) this.trackChainActivation(pickedCard, pickedDesc);
      return this.decide(bestReason, { value: bestChoice.value }, pickedCard, pickedDesc);
    }

    if (passChoice) return this.decide('chain-pass', { value: passChoice.value });
    // Forced chain prompt with no pass option
    const firstCard = this.resolveCard(choices[0]!.card);
    return this.decide('chain-forced', { value: choices[0]!.value }, firstCard);
  }

  private trackChainActivation(card: Card, desc?: number) {
    if (card.code === C.crimsonDragon) this.memory.crimsonTarget = this.crimsonTarget();
    const code = card.code;
    const loc = card.location ?? 0;
    if (code === C.primera && loc === MZ) this.memory.usedPrimeraSearchTurn = this.state.turn;
    if (code === C.auxila && loc === MZ && descIndex(code, desc) === 0) this.memory.usedAuxilaSearchTurn = this.state.turn;
    if (code === C.legatia && loc === MZ) this.memory.usedLegatiaDrawTurn = this.state.turn;
    if (code === C.primeraPrimus && loc === MZ) this.memory.usedPrimusSearchTurn = this.state.turn;
    if (code === C.standUp && loc === SZ && descIndex(code, desc) === 1)
      this.memory.usedStandUpSynchroTurn = this.state.turn;
    if (code === C.called) {
      const frame = this.utilityFrame();
      const revival = calledRevivalTargetInstance(card, frame);
      this.memory.calledTarget = revival;
      this.memory.calledCode =
        drawInterruptionCounterTarget(card, frame) ??
        revival?.code ??
        calledEffectTarget(card, frame) ??
        this.memory.chain.findLast(e => e.player === 1 && !e.negated)?.code;
    }
    if (code === C.dominusPurge) this.memory.purgeFromHand = loc === HAND;
    if (code === C.spLittleKnight) this.memory.spFirstTarget = undefined;
    if (code === C.baronne && loc === MZ) this.memory.usedBaronneNegate = true;
  }

  private scoreChainChoice(card: Card, desc?: number) {
    return this.adjustActivation(this.scoreChainChoiceBase(card, desc), card, desc);
  }

  private zeusWorth(host: Card) {
    return zeusGain(this.cards, host, c => BOSS_PROTECTED.has(c.code) && !c.disabled ? 160 :
      c.location === SZ ? 45 : 60) >= 60;
  }

  private scoreChainChoiceBase(card: Card, desc?: number): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location ?? 0;
    const ownTurn = this.state.turnPlayer === 0;
    const last = this.memory.chain[this.memory.chain.length - 1];
    const oppChaining = !!last && last.player === 1 && !last.negated;
    const ownChaining = !!last && last.player === 0 && !last.negated;
    const alreadyNegated = !oppChaining || (last ? this.memory.chain.some(e => e.player === 0 && e.index > last.index) : false);

    if (code === C.zeus && loc === MZ) {
      const use = zeusReload(desc) || zeusWipe(card, this.memory.chain, this.zeusWorth(card));
      return { score: use ? 980 : -80, reason: use ? 'act-zeus' : 'hold-zeus' };
    }
    // 1. Mandatory / Free Advantage Triggers (ALWAYS YES!)
    if (code === C.primera && loc === MZ) return { score: 1100, reason: 'trig-primera-search' };
    if (code === C.atrii && loc === MZ) return { score: 1090, reason: 'trig-atrii-draw' };
    if (code === C.gargoyle && loc === GY) return { score: 1095, reason: 'trig-gargoyle-return' };
    if (code === C.auxila && loc === MZ) return { score: 1085, reason: 'trig-auxila' };
    if (code === C.legatia && loc === MZ) return { score: 1080, reason: 'trig-legatia' };
    if (code === C.primeraPrimus && (loc === MZ || loc === GY)) return { score: 1075, reason: 'trig-primus' };
    if (code === C.chaosAngel && loc === MZ || code === C.desirae && loc === GY) {
      const banish = code === C.chaosAngel;
      const targets = [...this.oppMZ, ...this.oppSZ];
      const worth = targets.some(c => publicFieldRemovalValue(c, undefined, {
        cards: this.cards, targeted: banish, mode: banish ? 'banish' : 'send',
      }) > 0);
      return { score: worth ? 1070 : -100, reason: banish ? 'trig-chaos-angel-banish' : 'trig-fs-desirae-send' };
    }
    if (code === C.magnamhut && loc === MZ) return { score: 1065, reason: 'trig-magnamhut-search' };
    if (code === C.druiswurm && loc === GY && this.oppMZ.length > 0) return { score: 1065, reason: 'trig-druiswurm-send' };
    if (code === C.saronir && loc === GY) return { score: 1060, reason: 'trig-saronir-mill' };
    if (code === C.aggregator && loc === GY && this.oppMZ.concat(this.oppSZ).some(isFaceUp)) return { score: 1055, reason: 'trig-aggregator-negate' };
    if (code === C.silhouhatte && loc === MZ) return { score: 1050, reason: 'trig-silhouhatte' };
    if (code === C.dingirsu && loc === MZ) return { score: 1050, reason: 'trig-dingirsu' };
    if (code === C.regained && loc === SZ) return { score: this.memory.searchLocked && descIndex(code, desc) === 0 ? -20 : 1045,
      reason: 'trig-regained' };
    if (code === C.spheres && loc === GY) return { score: 1030, reason: 'trig-spheres-dragon' };
    if ((code === C.requiem || code === C.sequence) && (loc === MZ || loc === GY) || code === C.zombieVampire && loc === MZ)
      return this.scoreMainActivateBase(card, desc);
    if (code === C.quasar && descIndex(code, desc) === 1) return { score: 995, reason: 'trig-quasar-float' };
    if (code === C.bonds && loc === GY) return { score: 1040, reason: 'trig-bonds-gy' };
    // Fiendsmith & Horus mandatory/free advantage triggers!
    if (code === C.lurrie && loc === GY) return { score: 1110, reason: 'trig-fs-lurrie-ss' };
    if (code === C.lacrimaMain && loc === MZ) return { score: 1105, reason: 'trig-fs-lacrima-mill' };
    if (code === C.lacrimaFusion && (loc === MZ || loc === GY)) return { score: 1095, reason: 'trig-fs-lacrima-fusion' };
    if (code === C.imsety && loc === MZ) return { score: 1085, reason: 'trig-horus-imsety-send' };
    if (code === C.hapi && loc === MZ) return { score: 1080, reason: 'trig-horus-hapi-recover' };
    if (code === C.sarcophagus && loc === SZ && isBattlePhase(this.state.phase)) return { score: 1085, reason: 'trig-horus-sarc-bp-send' };
    if (code === C.emeth && (loc === HAND || loc === GY) && !ownTurn && this.ownMZ.some(m => CENTURION_MAIN_MONSTERS.has(m.code))) {
      return { score: 830, reason: 'chain-emeth-swap' };
    }

    // 2. Crimson Dragon ② -> Tag out into Cosmic Blazar / Quasar / Supernova IMMEDIATELY!
    if (code === C.crimsonDragon && loc === MZ) {
      if (desc === C.crimsonDragon * 16)
        return { score: this.memory.searchLocked ? -20 : 1030, reason: 'trig-crimson-search' };
      if (this.crimsonTarget()) {
        return { score: 1120, reason: 'chain-crimson-blazar' };
      }
      return { score: -20, reason: 'hold-crimson' };
    }

    // The core only offers this effect when a legal Synchro group exists.
    if (code === C.standUp && loc === SZ && descIndex(code, desc) === 1) {
      const payoff = this.standUpPayoff();
      const advancing = !this.hasOwnAuxilaOrLegatia() || payoff > 0;
      return { score: advancing ? 950 + payoff : -20, reason: 'chain-standup-synchro' };
    }
    if (code === C.pep && loc === MZ && descIndex(code, desc) === 1)
      return { score: this.state.lp[0] !== this.state.lp[1] ? 1060 : -20, reason: 'trig-pep-battle-attack' };
    if (code === C.supernova) {
      const index = descIndex(code, desc);
      const value = this.oppMZ.concat(this.oppSZ).reduce((sum, c) =>
        sum + publicFieldRemovalValue(c, undefined, { cards: this.cards, targeted: false, mode: 'banish' }), 0);
      const attacking = this.memory.attackingCard?.controller === 1;
      return { score: loc === BANISHED && index === 1 || loc === MZ && index === 0 &&
        (value >= 110 || value > 0 && (attacking || last && this.spThreatened(card))) ? 1080 : -20,
        reason: 'trig-supernova' };
    }

    // 4. Opponent's Main Phase: Special Summon Centur-Ion Monsters from S/T Zone to trigger Stand Up!
    if (!ownTurn && isMainPhase(this.state.phase) && loc === SZ && CENTURION_MAIN_MONSTERS.has(code)) {
      if (!this.canSpecialSummonFromSZ(code)) return { score: -50, reason: `locked-opp-sz-${code}` };
      // Summon Primera + Trudea/Gargoyle in Opponent's Main Phase to fuel Stand Up -> Crimson Dragon -> Blazar!
      if (this.hasFaceUpStandUp() || this.oppMZ.length > 0 || this.oppSZ.some(isFaceUp) || oppChaining) {
        if (code === C.trudea || code === C.gargoyle) return { score: 940, reason: `opp-ss-sz-${code}` };
        if (code === C.primera || code === C.atrii) return { score: 935, reason: `opp-ss-sz-${code}` };
        if (code === C.emeth && (this.hasOwnLv4TunerOnField() || this.hasFaceUpStandUp() &&
            this.ownSZMonsters().some(c => c.code === C.primera || c.code === C.atrii)))
          return { score: 945, reason: 'opp-ss-emeth-level-eight' };
        if (code === C.chimerea && (this.hasOwnLv8TunerOnField() ||
            this.oppMZ.some(c => isFaceUp(c) && isMonster(c)) || this.oppSZ.some(isFaceUp) || oppChaining))
          return { score: 935, reason: 'opp-ss-chimerea-rewrite' };
      }
      return { score: -10, reason: `hold-opp-sz-${code}` };
    }

    // 5. Omni-Negates: Cosmic Blazar Dragon / Baronne de Fleur / True Awakening / Dis Pater / Azurune
    if (code === C.blazar && loc === MZ) {
      if (oppChaining && !alreadyNegated && last) {
        const threat = this.evaluateOppChainThreat(last);
        if (threat >= 35) return { score: 990 + threat, reason: `blazar-negate-${last.code}` };
      }
      // Summon negate or Battle Phase attack negate
      if (!oppChaining && !ownChaining) {
        if (isBattlePhase(this.state.phase) && this.memory.attackingCard && this.memory.attackingCard.controller === 1) {
          if (this.memory.attackingCard.attack >= 2000 || this.ownMZ.length <= 1) {
            return { score: 920, reason: 'blazar-negate-attack' };
          }
        } else if (!ownTurn && isMainPhase(this.state.phase)) {
          // Summon negation window!
          return { score: 950, reason: 'blazar-negate-summon' };
        }
      }
      return { score: -30, reason: 'hold-blazar' };
    }

    if (code === C.baronne && loc === MZ) {
      if (oppChaining && !alreadyNegated && last && !publicActivationNegationProtected(last)) {
        const threat = this.evaluateOppChainThreat(last);
        if (threat >= 35) return { score: 970 + threat, reason: `baronne-negate-${last.code}` };
      }
      return { score: -30, reason: 'hold-baronne' };
    }

    if (code === C.quasar && loc === MZ) {
      if (oppChaining && !alreadyNegated && last && !publicActivationNegationProtected(last)) {
        const threat = this.evaluateOppChainThreat(last);
        if (threat >= 35) return { score: 985 + threat, reason: `quasar-negate-${last.code}` };
      }
      return { score: -30, reason: 'hold-quasar' };
    }

    if (code === C.photonLord && loc === MZ) {
      if (oppChaining && !alreadyNegated && last && last.location !== SZ) {
        const threat = this.evaluateOppChainThreat(last);
        if (threat >= 35) return { score: 975 + threat, reason: `photon-lord-negate-${last.code}` };
      }
      return { score: -30, reason: 'hold-photon-lord' };
    }

    if (code === C.desirae && loc === MZ) {
      if (oppChaining && !alreadyNegated && last && (last.location === MZ || last.location === SZ)) {
        const threat = this.evaluateOppChainThreat(last);
        if (threat >= 35) return { score: 972 + threat, reason: `desirae-negate-${last.code}` };
      }
      if (!ownTurn && this.oppMZ.some(m => isFaceUp(m) && !m.disabled && (effectiveAtk(m) >= 2200 || publicNegationTargetValue(m) >= 55))) {
        return { score: 860, reason: 'desirae-negate-board' };
      }
      return { score: -30, reason: 'hold-desirae' };
    }

    if (code === C.dweller && loc === MZ && !ownTurn && this.state.phase <= MAIN1) {
      return { score: 910, reason: 'chain-dweller-lock' };
    }

    if (code === C.dominusPurge) {
      // CRITICAL: From SET S/T zone, Dominus Purge has ZERO lock! From HAND, it locks DARK/WATER/FIRE effects for rest of duel!
      if (oppChaining && !alreadyNegated && last) {
        const threat = this.evaluateOppChainThreat(last);
        if (loc === SZ && threat >= 40) return { score: 960 + threat, reason: `purge-set-negate-${last.code}` };
        if (loc === HAND && threat >= 80 && this.hasOwnAuxilaOrLegatia() &&
            (this.memory.purgeLocked || threat - this.purgeOpportunityCost() >= 75)) {
          return { score: 850, reason: `purge-hand-emergency-${last.code}` };
        }
      }
      return { score: -40, reason: 'hold-dominus-purge' };
    }

    if (code === C.chimerea && loc === MZ && oppChaining && !alreadyNegated && last && last.index >= 2 && last.location !== SZ) {
      const threat = this.evaluateOppChainThreat(last);
      if (threat >= 45) return { score: 940, reason: `chimerea-rewrite-${last.code}` };
      return { score: -20, reason: 'hold-chimerea' };
    }

    if (code === C.trueAwakening && loc === SZ) {
      if (oppChaining && !alreadyNegated && last && !publicActivationNegationProtected(last)) {
        const threat = this.evaluateOppChainThreat(last);
        if (threat >= 35) return { score: 965 + threat, reason: `true-awakening-negate-${last.code}` };
      }
      return { score: -30, reason: 'hold-true-awakening' };
    }

    if (code === C.disPater && loc === MZ) {
      if (oppChaining && !alreadyNegated && last) {
        const threat = this.evaluateOppChainThreat(last);
        if (threat >= 35) return { score: 955 + threat, reason: `dispater-negate-${last.code}` };
      }
      return { score: -30, reason: 'hold-dispater' };
    }

    if (code === C.azurune) {
      if (loc === SZ && !ownTurn && this.oppMZ.length > 0 && !oppChaining) {
        return { score: 780, reason: 'act-azurune-summon' };
      }
      if (loc === MZ && !ownTurn) {
        return { score: 960, reason: 'azurune-negate-ss' };
      }
      return { score: -20, reason: 'hold-azurune' };
    }

    // 6. Centur-Ion Phalanx (Banish opp monster until next Standby)
    if (code === C.phalanx && loc === SZ) {
      if (this.ownMZ.concat(this.ownSZ).some(c => this.phalanxSavingValue(c) > 0))
        return { score: 905, reason: 'chain-phalanx-dodge' };
      const enemy = this.oppMZ.some(c => isFaceUp(c) && publicMonsterTargetable(c, this.utilityFrame()) &&
        (isBattlePhase(this.state.phase) || publicFieldRemovalValue(c, undefined, this.utilityFrame()) >= 65));
      return !ownTurn && enemy ? { score: 865, reason: 'chain-phalanx-banish' } :
        { score: -20, reason: 'hold-phalanx' };
    }

    // 7. S:P Little Knight / Hieratic Spheres / Baldrake / Bystials on Opponent's Turn
    if (code === C.chorozo && loc === MZ && isBattlePhase(this.state.phase)) {
      const incoming = this.memory.attackingCard;
      const defender = this.ownMZ.find(c => c.sequence === this.memory.attackTarget?.sequence);
      if (incoming?.controller === 1 && (incoming.attack >= this.state.lp[0] || !defender ||
          incoming.attack >= battleStat(defender))) return { score: 810, reason: 'chorozo-stop-attack' };
    }
    if (code === C.spLittleKnight && loc === MZ) return { score: this.spActivation(desc), reason: 'chain-sp' };
    if (code === C.bigGabonga) return { score: this.gabongaScore(card), reason: 'chain-gabonga' };
    if (code === C.spheres && loc === MZ) {
      if (!ownTurn && this.oppHasThreatOnField()) {
        return { score: 880, reason: 'chain-spheres-bounce' };
      }
      return { score: -30, reason: 'hold-spheres' };
    }
    if (code === C.baldrake && loc === MZ) {
      if (!ownTurn && this.ownMZ.some(m => isFaceUp(m) && m.code !== C.baldrake && !BOSS_PROTECTED.has(m.code) && isLightOrDark(m))) {
        return { score: 870, reason: 'chain-baldrake-banish' };
      }
      return { score: -30, reason: 'hold-baldrake' };
    }
    if (BYSTIAL_LV6.has(code) && loc === HAND && !ownTurn) {
      const hasOppLD = this.oppGY.some(g => isMonster(g) && isLightOrDark(g));
      if (hasOppLD) {
        const bonus = code === C.magnamhut ? 30 : code === C.druiswurm ? 25 : 15;
        return { score: 820 + bonus, reason: `chain-bystial-opp-${code}` };
      }
      return { score: -20, reason: `hold-bystial-opp-${code}` };
    }

    // 8. Standard Handtraps & Called / Crossout (via SharedUtilityPolicy!)
    if (code === C.called && (loc === HAND || loc === SZ)) {
      const frame = this.utilityFrame();
      if (drawInterruptionCounterTarget(card, frame)) {
        return { score: 985, reason: 'called-counter-handtrap' };
      }
      if (calledRevivalTargetInstance(card, frame)) {
        return { score: 925, reason: 'called-gy-revive' };
      }
      if (calledEffectTarget(card, frame)) {
        return { score: 920, reason: 'called-gy-effect' };
      }
      return { score: -30, reason: 'hold-called' };
    }

    if (code === C.crossout && (loc === HAND || loc === SZ)) {
      if (oppChaining && last && this.deck.main.includes(last.code) && HANDTRAPS.has(last.code)) {
        return { score: 980, reason: `crossout-counter-${last.code}` };
      }
      return { score: -30, reason: 'hold-crossout' };
    }

    if ((HANDTRAPS.has(code) || isDrawTax(code)) && (loc === HAND || (code === C.imperm && loc === SZ))) {
      const frame = this.utilityFrame();
      if (isDrawTax(code) || code === C.droll) {
        if (code === C.maxx) {
          const count = this.state.counts?.[0]?.[DECK] ?? this.state.counts?.[0]?.deck ??
            this.deck.main.length - this.ownHand.length - this.ownMZ.length - this.ownGY.length;
          const window = oppChaining && last && publicEffectSpecialSummons(last) ||
            !ownChaining && this.state.phase <= MAIN1;
          return { score: !ownTurn && !this.memory.searchLocked && count > 5 && window ? 910 : -100, reason: 'maxx-window' };
        }
        const draw = drawHandTrapScore(card, frame, { drawLocked: this.memory.searchLocked, ownDrawTaxActive: false,
          opponentDrawTaxActive: this.memory.drawTaxes.size > 0, canContinueWithoutSearch: this.hasOwnAuxilaOrLegatia() });
        return { score: draw && draw > 0 ? 740 + draw : -100, reason: 'draw-handtrap-window' };
      }
      if (code !== C.ash && code !== C.imperm && !guardHandTrapPhase(code, ownTurn, this.state.phase, this.state.phase === END))
        return { score: -100, reason: 'hold-handtrap-window' };
      const htScore = standardHandTrapScore(card, frame, {
        stopDraw: () => this.hasCenturionSZMonster() || this.ownHand.some(h => CENTURION_CARDS.has(h.code) || h.code === C.bonfire),
        protectBoard: this.hasOwnAuxilaOrLegatia() || this.ownMZ.some(m => BOSS_PROTECTED.has(m.code)),
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
      }) ?? 0;
      if (htScore > 0) return { score: 700 + Math.min(200, htScore), reason: `ht-${code}` };
      return { score: -30, reason: `hold-ht-${code}` };
    }

    // 9. Wake Up / Bonds / Oath in Opponent's Turn (only if we need emergency bodies or S/T monster)
    if (code === C.wakeUp && loc === SZ && !ownTurn && this.hasCenturionSZMonster() && this.hasFaceUpStandUp() && !this.hasOwnLv12SynchroOnField()) {
      return { score: 760, reason: 'chain-wakeup-opp' };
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
    const offered = this.prompt.card;
    const code = offered?.code ?? this.prompt.code ?? this.memory.lastActionCode;
    const card = this.resolveCard(offered) ?? this.cards.find(c => c.controller === 0 && c.code === code);
    const desc = this.prompt.description ?? offered?.description;
    if (code === C.baronne && this.state.phase === 2) {
      const yes = this.memory.usedBaronneNegate && this.ownGY.some(g => isMonster(g) && (g.level ?? 99) <= 9);
      return this.decide(`effyn-baronne-standby-${Number(yes)}`, { value: Number(yes) }, yes ? card : undefined, desc);
    }
    if (!card) throw new Error(`CenturIonPilot: missing SELECT_EFFECTYN source for ${code}`);
    const result = this.scoreChainChoice(card, desc);
    const yes = result.score > 0;
    if (yes) {
      this.trackChainActivation(card, desc);
      if (code === C.atrii && card.location === MZ) this.memory.usedAtriiDrawTurn = this.state.turn;
    }
    return this.decide(`effyn-${result.reason}`, { value: Number(yes) }, yes ? card : undefined, desc);
  }

  private selectYesNo(): Decision {
    const desc = this.prompt.description ?? 0;
    const described = desc >>> 4;
    const code = this.prompt.code ?? this.prompt.card?.code ??
      (desc >= 160000 && Object.values(C).some(code => code === described) ? described : this.memory.lastActionCode);

    if (desc === C.typhon * 16)
      return this.decide('typhon-overlay', { value: Number(this.memory.usedTyphonTurn === this.state.turn && this.memory.lastActionCode === C.typhon) });
    if (desc === C.zeus * 16)
      return this.decide('zeus-overlay', { value: Number(this.state.phase === MAIN2 && this.ownMZ.some(zeusBase)) });

    // Trudea ②: "Increase this card's Level by 4?" (becomes Lv8!)
    // If we have Lv8 Tuner Primera Primus on field (and NO Lv4 Tuner), stay Lv4 so 8+4=12 Auxila/Crimson!
    // Otherwise if we have Lv4 Tuner (Primera/Atrii) on field or ready in S/T, rise to Lv8 so 4+8=12!
    if (code === C.trudea) {
      if (this.hasOwnLv8TunerOnField() && !this.hasOwnLv4TunerOnField()) {
        return this.decide('yesno-trudea-lv4-for-primus', { value: 0 });
      }
      const hasLv4Tuner = this.hasOwnLv4TunerOnField()
        || this.ownSZMonsters().some(s => (s.code === C.primera || s.code === C.atrii) && this.canSpecialSummonFromSZ(s.code))
        || this.ownHand.some(h => h.code === C.primera || h.code === C.atrii);
      const yes = hasLv4Tuner ? 1 : 0;
      return this.decide(`yesno-trudea-lv8-${yes}`, { value: yes });
    }

    // Gargoyle II ③: "Decrease this card's Level by 4?" (becomes Lv4)
    // YES if we have Lv8 Tuner Primera Primus on field (8+4=12!) and no Lv4 Tuner; otherwise keep Lv8 for 4+8=12!
    if (code === C.gargoyle) {
      const wantLv4 = (this.hasOwnLv8TunerOnField() && !this.hasOwnLv4TunerOnField())
        || (!this.hasExtraCard(C.auxila) && !this.hasExtraCard(C.legatia) && !this.hasExtraCard(C.crimsonDragon));
      return this.decide(`yesno-gargoyle-lv4-${wantLv4 ? 1 : 0}`, { value: wantLv4 ? 1 : 0 });
    }

    // Legatia ①: "Destroy 1 monster your opponent controls with the highest ATK?" -> ALWAYS YES!
    if (code === C.legatia) {
      const yes = this.oppMZ.length > 0 ? 1 : 0;
      return this.decide(`yesno-legatia-pop-${yes}`, { value: yes });
    }

    // Primera Primus ①: "Destroy 1 card you control and 1 card your opponent controls?"
    if (code === C.primeraPrimus && descIndex(code, desc) === 2) {
      const yes = this.primusExchange();
      return this.decide(`yesno-primus-pop-${Number(yes)}`, { value: Number(yes) }, this.prompt.card, desc);
    }
    if (code === C.bigGabonga) {
      const beast = this.ownMZ.find(c => c.code === code);
      const destroyed = this.ownMZ.filter(c => c !== beast && isFaceUp(c) && this.spThreatened(c));
      const protect = destroyed.some(c => BOSS_PROTECTED.has(c.code) || c.code === C.primeraPrimus);
      const attachGoblin = descIndex(code, desc) === 1;
      return this.decide('yesno-gabonga', { value: Number(attachGoblin ?
        this.ownGY.some(c => c.code === code) :
        !!beast && (protect || destroyed.length > 1 || this.spThreatened(beast) || this.xyzMaterials(beast) >= 2)) });
    }

    if (code === C.imsety && descIndex(code, desc) === 2) {
      const counts = this.state.counts?.[0];
      const remaining = counts?.[DECK] ?? counts?.deck;
      return this.decide('yesno-imsety-draw', { value: Number(!this.memory.searchLocked && (remaining === undefined || remaining > 1)) });
    }

    // Attack replay confirmation
    if (desc === 30 || desc === 31) {
      const attacker = this.currentAttacker();
      const yes = attacker && (desc === 30 ? this.attackValue(attacker) > 0 :
        !this.memory.directAttackLocked && effectiveAtk(attacker) >= this.state.lp[1]);
      return this.decide('yesno-attack-replay', { value: Number(!!yes) });
    }

    return this.decide('yesno-decline-optional', { value: 0 });
  }

  private selectOption(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.decide('option-0', { value: 0 });
    const resolving = this.memory.chain.find(link => link.index === this.memory.resolvingIndex);
    const described = choices.map(c => Math.floor(optionDescription(c) / 16))
      .find(code => [C.hapi, C.talents, C.oath].some(id => id === code));
    const code = this.prompt.code ?? resolving?.code ?? described ?? this.memory.lastActionCode;

    if (code === C.oath) {
      const preferred = Number(this.oathPrefersSet());
      const pick = choices.find(c => descIndex(code, optionDescription(c)) === preferred) ?? choices[0];
      return this.decide(`option-oath-${preferred ? 'set-st' : 'place-monster'}`, { value: pick.value });
    }
    if (code === C.hapi) {
      const mode = this.memory.hapiMode ?? 3;
      const pick = choices.find(c => descIndex(code, optionDescription(c)) === mode) ?? choices[0];
      return this.decide(`option-hapi-${mode}`, { value: pick.value });
    }
    if (code === C.lacrimaFusion) {
      const revive = choices.find(c => optionDescription(c) === 1152);
      if (revive && this.ownMZ.length < 5 && this.drawAdjusted({ score: 300, reason: 'lacrima-revive' }, GY, 125).score > 0)
        return this.decide('option-lacrima-revive', { value: revive.value });
    }

    // Dingirsu: 0 (or str1=1) = Send 1 opp card to GY, 1 (or str2=2) = Attach banished Machine
    if (code === C.dingirsu && choices.length >= 2) {
      return this.decide('option-dingirsu-send', { value: choices[0]!.value });
    }

    if (code === C.talents) {
      const steals = this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2400);
      const counts = this.state.counts?.[0];
      const canDraw = !this.memory.searchLocked && (counts?.[DECK] ?? counts?.deck ?? 40) > 2;
      const modes = steals ? [1, ...(canDraw ? [0] : []), 2] : [...(canDraw ? [0] : []), 2, 1];
      const pick = modes.map(mode => choices.find(c => descIndex(code, optionDescription(c)) === mode)).find(Boolean) ?? choices[0];
      return this.decide('option-talents', { value: pick.value });
    }

    return this.decide('option-first', { value: choices[0]!.value });
  }

  // ==================== POSITION, PLACES, COUNTERS, ANNOUNCE ====================

  private selectPosition(): Decision {
    const code = this.prompt.code ?? this.prompt.card?.code ?? this.memory.lastActionCode;
    const opts = this.prompt.choices ?? [];
    const legalValues = opts.length > 0 ? opts.map(o => o.value) : [1, 4, 8, 2].filter(v => ((this.prompt.mode ?? 5) & v) !== 0);
    const has = (v: number) => legalValues.includes(v);

    let wanted = 1; // ATK
    if (code === C.bagoo) {
      wanted = 4; // Bagooska ALWAYS in DEF!
    } else if (this.state.turn === 1 || this.state.turnPlayer === 1) {
      // Turn 1 or Opponent's turn: put small bodies & Auxila (3000 DEF!) in DEF to dodge Lightning Storm!
      if (code === C.auxila || code === C.primera || code === C.trudea || code === C.atrii || code === C.gargoyle || code === C.token || code === C.primeraPrimus) {
        wanted = 4;
      }
    } else if (code === C.token || code === C.trudea) {
      wanted = 4;
    }

    const picked = [wanted, wanted === 1 ? 4 : 1, 8, 2].find(has) ?? legalValues[0] ?? 1;
    return this.decide(`pos-${picked}`, { value: picked });
  }

  private selectPlace(): Decision {
    const places = this.prompt.places ?? [];
    if (places.length === 0) return this.decide('place-empty', { indices: [] });
    const count = Math.max(1, this.prompt.count ?? 1);
    const scored = places.map((p, idx) => {
      let sc = p.controller === 0 ? 100 : 0;
      if (this.prompt.opcode === 24) {
        sc = (p.controller === 1 ? 100 : 0) + (p.location === MZ ? 30 : 0);
      } else if (p.location === MZ) {
        sc += p.sequence < 5 ? 40 : 25;
      } else {
        const oppSameCol = this.oppSZ.some(s => s.sequence === (4 - (p.sequence ?? 0)));
        sc += (p.sequence < 5 ? 40 : 0) + (oppSameCol ? -12 : 10);
        if (p.controller === 0 && this.memory.impermColumns.has(p.sequence)) sc -= 100;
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
    if (this.prompt.opcode === 25) return this.decide('order-default', { indices: cards.map((_, i) => i) });
    if (!cards.length) throw new Error('CenturIonPilot: empty native chain order');
    const ranked = cards.map((raw, index) => {
      const card = this.resolveCard(raw) ?? raw;
      const score = this.scoreChainChoice(card, raw.description).score;
      // Put the engine searches at the lower chain links.
      const search = card.code === C.primera || card.code === C.auxila || card.code === C.primeraPrimus && card.location === MZ;
      return { index, score: score + (search ? 100 : 0) };
    }).sort((a, b) => b.score - a.score || a.index - b.index);
    return this.decide('order-chain', { indices: ranked.map(x => x.index) });
  }

  private announceCard(): Decision {
    const announce = this.prompt.announceCards ?? [];
    const last = this.memory.chain[this.memory.chain.length - 1];
    if (last && last.player === 1) {
      const match = announce.find(c => c.code === last.code);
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
    if (choices.length === 0) return this.decide('announce-num-0', { value: 0 });
    const act = this.memory.chain.find(link => link.index === this.memory.resolvingIndex)?.code ?? this.memory.lastActionCode;

    // Wake Up Centur-Ion!: declare Level 4 or Level 8 for Centur-Ion Token!
    if (act === C.wakeUp || choices.some(c => Number(c.label) === 4) && choices.some(c => Number(c.label) === 8)) {
      const c4 = choices.find(c => Number(c.label) === 4);
      const c8 = choices.find(c => Number(c.label) === 8);
      // If we have Lv8 Tuner Primera Primus on field (and no Lv4 Tuner) -> declare 4 (8+4=12 Auxila/Crimson!)
      if (this.hasOwnLv8TunerOnField() && !this.hasOwnLv4TunerOnField() && c4) {
        return this.decide('announce-wakeup-lv4-primus', { value: c4.value });
      }
      // If we have a Lv4 Tuner on field -> declare 8 (4 + 8 = 12 Auxila/Legatia/Crimson!)
      if (this.hasOwnLv4TunerOnField() && c8) {
        return this.decide('announce-wakeup-lv8', { value: c8.value });
      }
      if (c4) return this.decide('announce-wakeup-lv4', { value: c4.value });
    }
    return this.decide('announce-num', { value: choices[0]!.value });
  }

  // ==================== SELECT SUM (SYNCHRO MATERIALS!) ====================

  private selectSum(): Decision {
    const { cards = [], mandatory = [], target = 0, mode = 0, min = 0, max = 0 } = this.prompt;
    if (!cards.length && mandatory.length) {
      return this.decide('sum-mandatory-only', { indices: [] });
    }
    if (!target) {
      const take = Math.max(1, min);
      return this.decide('sum-fallback', { indices: Array.from({ length: Math.min(take, cards.length) }, (_, i) => i) });
    }

    type Sum = { total: number; floor: number; least: number; picks: number[]; score: number };
    let partial = new Map<string, Sum>([['0', { total: 0, floor: 0, least: Infinity, picks: [], score: 0 }]]);
    const cap = Math.min(63 - mandatory.length, mode || !max ? cards.length : max);

    for (const [i, raw] of [...mandatory, ...cards].entries()) {
      const fixed = i < mandatory.length;
      const p = raw.parameter ?? raw.level ?? 1;
      const low = p >= 0x80000000 ? p & 0x7fffffff : p & 0xffff;
      const high = p >= 0x80000000 ? low : p >>> 16;
      const choices = [...new Set([low, high].filter(n => n > 0))];
      if (!choices.length) choices.push(Math.max(1, raw.level ?? 1));

      const next = fixed ? new Map<string, Sum>() : new Map(partial);
      const pref = fixed ? 0 : this.scoreSynchroMaterial(raw);
      for (const old of partial.values()) {
        if (!fixed && old.picks.length >= cap) continue;
        for (const amount of mode ? [Math.max(...choices)] : choices) {
          const total = old.total + amount;
          const smallest = mode ? Math.min(...choices) : amount;
          const floor = old.floor + smallest;
          const least = Math.min(old.least, smallest);
          if (mode ? floor - least >= target : total > target) continue;
          const picks = fixed ? old.picks : [...old.picks, i - mandatory.length];
          const score = old.score + (fixed ? 0 : pref - 50);
          const key = `${picks.length}:${total}:${mode ? `${floor}:${least}` : ''}`;
          if (score > (next.get(key)?.score ?? -Infinity)) {
            next.set(key, { total, floor, least, picks, score });
          }
        }
      }
      partial = next;
    }

    const valid = [...partial.values()].filter(x =>
      mode ? x.total >= target : x.total === target && (x.picks.length >= min || (!x.picks.length && mandatory.length > 0))
    );
    valid.sort((a, b) => b.score - a.score);
    if (valid.length > 0) {
      return this.decide('sum-synchro-dp', { indices: valid[0]!.picks });
    }
    const take = Math.max(1, min);
    return this.decide('sum-safe-fallback', { indices: Array.from({ length: Math.min(take, cards.length) }, (_, i) => i) });
  }

  private scoreSynchroMaterial(c: Card): number {
    let sc = 500;
    if (c.code === C.token) sc += 260;      // Always spend Token first!
    if (c.code === C.gargoyle) sc += 240;   // Gargoyle bounces back to hand when used as Synchro material!
    if (c.code === C.druiswurm) sc += 220;  // Druiswurm sends an opp monster to GY!
    if (c.code === C.saronir) sc += 200;    // Saronir mills Lubellion/Bystial!
    if (c.code === C.trudea) sc += 160;
    if (c.code === C.primera) sc += 150;
    if (c.code === C.atrii) sc += 140;
    if (c.code === C.sakitama) sc += 130;
    if (c.code === C.primeraPrimus) sc += 90;
    if (BOSS_PROTECTED.has(c.code)) sc -= 600;
    return sc;
  }

  // ==================== SELECT CARDS & TOGGLE (OPCODE 15, 20, 26) ====================

  private selectCards(): Decision {
    const cards = this.prompt.cards ?? [];
    const selected = this.prompt.selected ?? [];
    const min = Math.max(0, this.prompt.min ?? 1);
    const max = this.prompt.opcode === 20 ? this.prompt.max ?? cards.length : Math.max(min, this.prompt.max ?? min);
    const hint = typeof this.prompt.hint === 'number' ? this.prompt.hint : 0;
    const resolving = this.memory.chain.find(link => link.index === this.memory.resolvingIndex);
    const act = this.prompt.code || this.prompt.card?.code ||
      (resolving?.player === 0 ? resolving.code : this.memory.lastActionCode);

    if (this.prompt.opcode === 26) {
      return this.selectToggleCard(cards, selected, min, max, act, hint);
    }

    if (cards.length === 0 && this.prompt.opcode !== 20) {
      if (hint === H.discard && min > 0 && !this.prompt.cancelable)
        throw new Error('CenturIonPilot: native discard selection has too few hand cards');
      return this.decide('select-empty', this.prompt.cancelable ? { cancel: true } : { indices: [] });
    }

    // 1. Battle Phase attack target selection
    if (this.prompt.opcode === 15 && (hint === H.attack || !hint && act === this.memory.lastAttackCode) && isBattleAttackTargetPrompt(
      this.state.turnPlayer === 0, isBattlePhase(this.state.phase), this.memory.chain.length,
      this.prompt.min ?? 0, this.prompt.max ?? 0, cards,
    )) {
      const attacker = this.currentAttacker();
      if (!attacker) throw new Error('CenturIonPilot: missing battle attacker');
      const ranked = cards.map((rawC, i) => ({
        i, sc: this.attackTargetValue(attacker, this.resolveCard(rawC) ?? rawC),
      })).sort((a, b) => b.sc - a.sc);
      if (ranked[0].sc <= 0 && this.prompt.cancelable) return this.decide('decline-unsafe-attack', { cancel: true });
      return this.decide('select-battle-target', { indices: [ranked[0].i] });
    }

    // 2. Selecting which Synchro / Extra Deck monster to summon (Stand Up ③ / Crimson Dragon ② / Ultimate Slayer send)
    if (this.prompt.opcode !== 20 && hint !== H.discard && cards.every(c => c.controller === 0 && c.location === EXTRA)) {
      const ranked = cards.map((rawC, i) => {
        const c = this.resolveCard(rawC) ?? rawC;
        return { i, c, sc: this.scoreExtraPick(c, act, hint) };
      });
      ranked.sort((a, b) => b.sc - a.sc || a.i - b.i);
      const take = Math.min(min, ranked.length);
      return this.decide('select-extra-pick', { indices: ranked.slice(0, take).map(r => r.i) });
    }

    const effect = descIndex(act, this.prompt.description ?? resolving?.description ?? this.memory.lastActionDesc);
    if (act === C.spLittleKnight && effect === 0 && expandFieldFirstSelection(this.prompt, hint) &&
        cards.every(c => c.controller === 0) && this.oppGY.some(c => this.spTargetValue(c) > 0))
      return this.decide('sp-expand-to-opposing-graveyard', { cancel: true });

    if (act === C.called && cards.every(c => c.location === GY)) {
      if (this.memory.calledTarget) {
        const index = cards.findIndex(c => cardKey(c) === cardKey(this.memory.calledTarget));
        if (index >= 0) return this.decide('select-called-revival-instance', { indices: [index] });
      }
      const prevOpp = this.memory.chain.findLast(e => e.player === 1 && !e.negated);
      const wantCode = this.memory.calledCode ?? prevOpp?.code;
      if (wantCode) {
        const index = cards.findIndex(c => {
          const r = this.resolveCard(c) ?? c;
          return r.controller === 1 && r.code === wantCode;
        });
        if (index >= 0) return this.decide(`select-called-counter-${wantCode}`, { indices: [index] });
      }
    }
    if (act === C.hapi && min === 2 && cards.every(c => c.location === GY || c.location === BANISHED)) {
      const owner = (c: Card) => c.owner ?? c.controller;
      const value = (c: Card, mode: number) => owner(c) === 1 ?
        (mode === 3 ? publicGraveRemovalValue(c) : -120) :
        mode === 2 ? 75 + this.scoreDiscardCost(c) / 35 + (HANDTRAPS.has(c.code) ? 60 : 0) - Number(!!((c.type ?? 0) & EXTRA_TYPES)) * 80 :
        ((c.type ?? 0) & EXTRA_TYPES ? 105 : 20);
      const modes = [3, 2].map(mode => {
        const ranked = cards.map((c, i) => ({ i, score: value(c, mode) })).sort((a, b) => b.score - a.score).slice(0, 2);
        return { mode, ranked, score: ranked.reduce((sum, c) => sum + c.score, 0) };
      }).sort((a, b) => b.score - a.score);
      if (modes[0].ranked.length !== 2) throw new Error('CenturIonPilot: Hapi requires two targets');
      this.memory.hapiMode = modes[0].mode;
      return this.decide('select-hapi-targets', { indices: modes[0].ranked.map(c => c.i) });
    }

    // 3. Score each candidate contextually
    const resolvedCards = cards.map(c => this.resolveCard(c) ?? c);
    const ranked = resolvedCards.map((c, i) => ({ i, c, sc: this.scoreSelectCard(c, act, hint, resolvedCards) }))
      .filter(({ c }) => hint !== H.discard || c.controller === 0 && c.location === HAND);
    if (this.prompt.opcode === 20) {
      const native = this.prompt as unknown as NativePrompt;
      const cap = Math.min(cards.length, max);
      const required = this.prompt.min ?? 1;
      const groups = Array.from({ length: cap + 1 }, () => new Map<number, { indices: number[]; score: number }>());
      groups[0].set(0, { indices: [], score: 0 });
      for (const entry of ranked) {
        for (let count = cap; count > 0; count--) {
          for (const [total, group] of groups[count - 1]) {
            const weight = Math.min(required, total + (cards[entry.i].tribute ?? 1));
            const value = group.score + entry.sc;
            if (value > (groups[count].get(weight)?.score ?? -Infinity))
              groups[count].set(weight, { score: value, indices: [...group.indices, entry.i] });
          }
        }
      }
      const group = groups.map(byWeight => byWeight.get(required)).find(entry => entry !== undefined);
      if (!group || !sourceFieldSendable(native, group.indices))
        throw new Error('No legal SELECT_TRIBUTE group');
      return this.decide('select-tribute', { indices: group.indices });
    }
    if (hint === H.discard && ranked.length < min) {
      if (this.prompt.cancelable) return this.decide('cancel-discard-without-hand-cards', { cancel: true });
      throw new Error('CenturIonPilot: native discard selection has too few hand cards');
    }
    ranked.sort((a, b) => b.sc - a.sc || a.i - b.i);

    if (act === C.spLittleKnight && min === 2 && max === 2 &&
        effect === 1 && !this.memory.linkMaterials) {
      const own = ranked.find(x => x.c.controller === 0);
      if (own) return this.decide('select-sp-temporary-targets', {
        indices: [own.i, ranked.find(x => x.i !== own.i)!.i],
      });
    }
    let take = min;
    if (max > min) {
      while (take < max && take < ranked.length && ranked[take]!.sc > 0) take++;
    }

    const indices = ranked.slice(0, Math.min(take, ranked.length)).map(r => r.i);
    if (indices.length === 0 && min === 0 && this.prompt.cancelable) {
      return this.decide('select-cancel', { cancel: true });
    }
    if (act === C.crimsonDragon && indices.length === 1 && resolvedCards[indices[0]]?.location === MZ)
      this.memory.crimsonTarget = resolvedCards[indices[0]];
    if (act === C.oath && indices.length === 1 && CENTURION_MAIN_MONSTERS.has(resolvedCards[indices[0]]?.code))
      this.memory.oathPlacement = resolvedCards[indices[0]].code;
    if (act === C.spLittleKnight && !this.memory.spFirstTarget && indices.length === 1 &&
        effect === 1 && resolvedCards[indices[0]]?.controller === 0)
      this.memory.spFirstTarget = cardKey(resolvedCards[indices[0]]);
    return this.decide(`select-${act || 'generic'}`, { indices });
  }

  private selectToggleCard(cards: Card[], selected: Card[], min: number, max: number, act: number, hint: number): Decision {
    const materials = this.memory.linkMaterials;
    if (materials && act === this.memory.lastActionCode && cards.every(c => c.location === MZ && c.controller === 0)) {
      const index = cards.findIndex(c => materials.some(x => cardKey(c) === cardKey(x)));
      if (this.prompt.finishable && (selected.length >= materials.length || index < 0))
        return this.decide('finish-safe-link-materials', { cancel: true });
      if (index >= 0) return this.decide('select-planned-link-material', { indices: [index] });
      if (this.prompt.cancelable) return this.decide('cancel-unavailable-link-materials', { cancel: true });
      throw new Error('CenturIonPilot: native Link candidates cannot complete the selected plan');
    }
    if (this.prompt.finishable && selected.length >= min) {
      if (selected.length >= max) return this.decide('toggle-finish-max', { cancel: true });
      const resolved = cards.map(c => this.resolveCard(c) ?? c);
      const bestRem = resolved.reduce((m, c) => Math.max(m, this.scoreSelectCard(c, act, hint, resolved)), -Infinity);
      if (bestRem <= 0) return this.decide('toggle-finish-done', { cancel: true });
    }
    if (cards.length === 0) return this.decide('toggle-cancel', { cancel: true });
    const resolved = cards.map(c => this.resolveCard(c) ?? c);
    const ranked = resolved.map((c, i) => ({ i, c, sc: this.scoreSelectCard(c, act, hint, resolved) }))
      .filter(({ c }) => hint !== H.discard || c.controller === 0 && c.location === HAND);
    if (!ranked.length) {
      if (this.prompt.cancelable) return this.decide('cancel-discard-without-hand-cards', { cancel: true });
      throw new Error('CenturIonPilot: native discard toggle has no legal hand card');
    }
    ranked.sort((a, b) => b.sc - a.sc || a.i - b.i);
    return this.decide('toggle-pick', { indices: [ranked[0]!.i] });
  }

  private scoreExtraPick(c: Card, act: number, hint: number): number {
    const code = c.code;
    if (act !== C.ultimateSlayer && hint !== H.grave && this.oathBlocksExtra(code)) return -2000;
    // Ultimate Slayer: sending Extra Deck monster to GY!
    if (act === C.ultimateSlayer || hint === H.grave) {
      if (code === C.aggregator) return 1200; // Mereologic Aggregator negates 1 opp face-up card!
      if (code === C.bigGabonga) return 900;
      if (code === C.scarred) return 850;
      if (code === C.spheres) return 800;
      if (code === C.primeraPrimus) return 700;
      if (code === C.blazar || code === C.auxila || code === C.crimsonDragon) return -200;
      return 500;
    }
    // Crimson Dragon ② tag-out!
    if (act === C.crimsonDragon) {
      const lv = this.memory.crimsonTarget?.level;
      return lv && c.level && c.level !== lv ? -1000 : this.crimsonDragonValue(code);
    }
    // Fiendsmith Sequence ① Fusion Summon: Desirae (3 mats, omni face-up negate) > Lacrima Fusion (2 mats, revive)!
    if (act === C.sequence) {
      if (code === C.desirae) return 1250;
      if (code === C.lacrimaFusion) return 1150;
      return 700;
    }
    // Stand Up Centur-Ion! ③ Quick Synchro Summon!
    if (code === C.crimsonDragon && this.crimsonTarget()) {
      return 1250; // Immediate Crimson Dragon -> Cosmic Blazar / Quasar Dragon!
    }
    if (code === C.auxila && !this.ownMZ.some(m => m.code === C.auxila && isFaceUp(m))) return 1150;
    if (code === C.legatia) return 1100;
    if (code === C.baronne) return 1080;
    if (code === C.disPater) return 1060;
    if (code === C.chaosAngel) return 1040;
    if (code === C.primeraPrimus) return 1020;
    return 700 + effectiveAtk(c) / 10;
  }

  private scoreSelectCard(c: Card, act: number, hint: number, all: Card[]): number {
    const code = c.code;
    const loc = c.location ?? 0;

    if (hint === H.discard && (loc !== HAND || c.controller !== 0)) return -2000;
    if (act === this.memory.lastActionCode && this.memory.linkMaterials && c.controller === 0 && loc === MZ &&
        (hint === 533 || !hint && all.every(x => x.location === MZ && x.controller === 0))) {
      return this.memory.linkMaterials.some(x => cardKey(x) === cardKey(c)) ? 1600 : -1200;
    }
    if (act === C.zeus && loc === MZ) return zeusMaterial(c);
    if (act === C.phalanx && hint === H.banish && c.controller === 0)
      return this.phalanxSavingValue(c) || -1000;
    if (act === C.crimsonDragon && loc === MZ) return this.crimsonTargetValue(c);
    if (act === C.primeraPrimus &&
        [MZ, SZ].includes(loc) && (hint === H.destroy || descIndex(act, this.memory.lastActionDesc) === 2 ||
          all.every(x => [MZ, SZ].includes(x.location)))) {
      return c.controller === 0 ? this.primusCost(c) :
        publicFieldRemovalValue(c, new Set(), { cards: this.cards, targeted: false, mode: 'destroy' });
    }
    if (act === C.spLittleKnight && hint !== 533 && !this.memory.linkMaterials) {
      const link = this.memory.chain.find(x => x.index === this.memory.resolvingIndex);
      const index = descIndex(act, this.prompt.description ?? link?.description ?? this.memory.lastActionDesc);
      if (index === 0) return this.spTargetValue(c);
      if (index === 1) {
        if (c.controller === 1) return 300 + this.spTargetValue(c);
        if (this.memory.spFirstTarget) return code === C.spLittleKnight ? -30 : BOSS_PROTECTED.has(code) ? -850 : -140 - effectiveAtk(c) / 100;
        return (this.spThreatened(c) ? 680 : code === C.spLittleKnight ? 500 : 170) -
          Number(BOSS_PROTECTED.has(code) && !this.spThreatened(c)) * 150;
      }
    }
    if (act === C.chorozo && c.controller === 0) {
      const plan = this.chorozoLine();
      if (plan?.material && [plan.material, plan.mage].some(x => cardKey(c) === cardKey(x))) return 1400;
      if (BOSS_PROTECTED.has(code)) return -1000;
    }
    if ((act === C.requiem || act === C.sequence) && hint === H.equip && c.controller === 0)
      return this.fiendsmithEquipTarget(c) ? 800 + Number(c.code === C.desirae) * 400 : -1000;
    if (act === C.bigGabonga) {
      if (loc === GY && c.controller === 0) return c.code === C.bigGabonga ? 950 : 650;
      if (loc === SZ && c.controller === 1) return 700 + this.spTargetValue(c);
      if (loc & 128) return 500 + Number(c.controller === 1) * 300;
    }

    // 2. Opponent field target (Imperm / Phalanx / Baronne / Chaos Angel / Druiswurm / S:P / Typhon / Dingirsu / Aggregator / Legatia)
    if (c.controller === 1 && (loc === MZ || loc === SZ)) {
      if (act === C.imperm || act === C.veiler || act === C.aggregator || act === C.desirae) {
        if (c.disabled) return -100;
        const last = this.memory.chain.findLast(link =>
          !link.negated && (!this.memory.resolvingIndex || link.index < this.memory.resolvingIndex));
        const isChainSource = !!last && last.player === 1 && last.location === loc && last.sequence === c.sequence &&
          !publicFieldEffectAlreadyNegated(last, this.cards);
        return (isChainSource ? 950 : 450) + publicNegationTargetValue(c) * 10 + effectiveAtk(c) / 100;
      }
      const mode = act === C.typhon || act === C.spheres ? 'return'
        : act === C.phalanx || act === C.chaosAngel || act === C.spLittleKnight || act === C.baldrake ? 'banish'
        : 'destroy';
      return 500 + publicFieldRemovalValue(c, new Set(), { mode }) * 15 + effectiveAtk(c) / 100;
    }

    // 3. Opponent GY target (Called / Bystials / S:P)
    if (c.controller === 1 && loc === GY) {
      if (act === C.called) {
        const prevOpp = this.memory.chain.findLast(e => e.player === 1 && !e.negated);
        const wantCode = this.memory.calledCode ?? prevOpp?.code;
        if (wantCode && code === wantCode) return 10000;
      }
      return 550 + publicGraveRemovalValue(c) * 20 + effectiveAtk(c) / 100;
    }

    // 4. Deck Search / Place to S/T / Mill
    if (c.controller === 0 && loc === DECK) {
      return this.scoreDeckPick(c, act, hint);
    }

    // 5. Own GY target (Auxila/Legatia end-phase place, Phalanx revive, Bonds place, Bystial banish, Dis Pater)
    if (c.controller === 0 && loc === GY) {
      if (act === C.auxila || act === C.legatia || act === C.bonds) {
        // Placing Centur-Ion monster into S/T Zone for Opponent's Turn!
        const hasPrimeraInSZ = this.ownSZMonsters().some(s => s.code === C.primera);
        const hasTrudeaInSZ = this.ownSZMonsters().some(s => s.code === C.trudea);
        const hasGargoyleInSZ = this.ownSZMonsters().some(s => s.code === C.gargoyle);
        if (!hasPrimeraInSZ && code === C.primera) return 1150;
        if (!hasTrudeaInSZ && code === C.trudea) return 1120;
        if (!hasGargoyleInSZ && code === C.gargoyle) return 1080;
        if (code === C.atrii) return 1050;
        return 800;
      }
      if (act === C.phalanx) {
        if (code === C.auxila) return 1150;
        if (code === C.legatia) return 1120;
        if (code === C.primeraPrimus) return 1050;
        return 700;
      }
      if (act === C.regained) {
        if (code === C.druiswurm) return 1100;
        if (code === C.magnamhut) return 1080;
        if (code === C.baldrake) return 1050;
        if (code === C.saronir) return 1000;
        return 700;
      }
      if (BYSTIAL_LV6.has(act)) {
        // Prefer banishing opponent's GY if available; if forced to banish own GY, banish non-essential cards
        if (CENTURION_SYNCHROS.has(code) || code === C.lubellion) return 100;
        if (code === C.ash || code === C.veiler || code === C.ogre || code === C.sakitama) return 420;
        return 300;
      }
      return 600 + effectiveAtk(c) / 100;
    }

    // 6. Own Banished target (Auxila end-phase place, Dis Pater revive/return, Regained return)
    if (c.controller === 0 && loc === BANISHED) {
      if (act === C.auxila) {
        if (code === C.primera) return 1150;
        if (code === C.trudea) return 1120;
        if (code === C.gargoyle) return 1080;
        if (code === C.atrii) return 1050;
      }
      if (act === C.disPater) {
        if (CENTURION_SYNCHROS.has(code) || code === C.blazar || code === C.baronne) return 1150;
        if (code === C.primera || code === C.trudea || code === C.gargoyle) return 1050;
        if (BYSTIALS.has(code)) return 980;
      }
      return 700 + effectiveAtk(c) / 100;
    }

    // 7. Gargoyle II hand SS cost: send face-up Centur-Ion card to GY!
    if (act === C.gargoyle && c.controller === 0 && (loc === SZ || loc === MZ)) {
      if (loc === SZ && CENTURION_MAIN_MONSTERS.has(code)) {
        // Send locked Trudea first!
        if (!this.canSpecialSummonFromSZ(code)) return 1200;
        return 900;
      }
      if (code === C.standUp) return -500;
      if (BOSS_PROTECTED.has(code)) return -800;
      return 400;
    }

    // 8. Stand Up / Imsety / King's Sarcophagus / Tract Discard Cost
    if (hint === H.discard || (act === C.standUp && loc === HAND) || (act === C.imsety && loc === HAND) || (act === C.sarcophagus && loc === HAND) || (act === C.tract && loc === HAND)) {
      if (act === C.tract && code === C.lurrie) return 1300; // ALWAYS discard Lurrie off Tract so Lurrie summons itself!
      return this.scoreDiscardCost(c);
    }

    // 9. Lubellion / Baldrake / Spheres tribute cost on own field
    if ((act === C.lubellion || act === C.baldrake || act === C.spheres) && c.controller === 0 && loc === MZ) {
      if (act === C.spheres && code === C.spheres) return 1200;
      if (BOSS_PROTECTED.has(code)) return -800;
      if (code === C.druiswurm) return 1100; // Triggers Druiswurm send!
      if (code === C.saronir) return 1050;   // Triggers Saronir mill!
      if (code === C.magnamhut) return 950;
      return 600 - effectiveAtk(c) / 100;
    }

    // 10. Link / Xyz / Own field material selection
    if (c.controller === 0 && loc === MZ && all.every(x => x.controller === 0 && x.location === MZ)) {
      if (BOSS_PROTECTED.has(code)) return -800;
      if (code === C.token) return 950;
      if (code === C.druiswurm) return 900;
      if (code === C.saronir) return 880;
      if (code === C.sakitama) return 860;
      return 600 - effectiveAtk(c) / 100;
    }

    // 11. Own S/T card pop (e.g. Primera Primus optional pop)
    if (c.controller === 0 && loc === SZ) {
      if (code === C.standUp || code === C.regained || code === C.phalanx || code === C.trueAwakening) return -400;
      if (CENTURION_MAIN_MONSTERS.has(code) && !this.canSpecialSummonFromSZ(code)) return 800;
      return 200;
    }

    return 500 + effectiveAtk(c) / 1000;
  }

  private scoreDeckPick(c: Card, act: number, hint: number): number {
    const code = c.code;
    const hasStandUp = this.hasFaceUpStandUp() || this.ownHand.some(h => h.code === C.standUp);
    // Check on-field or S/T presence (do NOT treat stuck hand Primera/Trudea as already on board!)
    const hasPrimeraOnBoard = this.ownMZ.some(m => m.code === C.primera) || this.ownSZMonsters().some(s => s.code === C.primera);
    const hasTrudeaOnBoard = this.ownMZ.some(m => m.code === C.trudea) || this.ownSZMonsters().some(s => s.code === C.trudea);
    const hasGargoyleOnBoard = this.ownMZ.some(m => m.code === C.gargoyle) || this.ownSZMonsters().some(s => s.code === C.gargoyle);
    const hasTrudeaAnywhere = hasTrudeaOnBoard || this.ownHand.some(h => h.code === C.trudea);
    const hasGargoyleAnywhere = hasGargoyleOnBoard || this.ownHand.some(h => h.code === C.gargoyle);
    const hasPhalanx = this.ownSZ.some(s => s.code === C.phalanx) || this.ownHand.some(h => h.code === C.phalanx);
    const hasWakeUp = this.ownHand.some(h => h.code === C.wakeUp) || this.ownGY.some(g => g.code === C.wakeUp);

    // 1. Trudea / Stand Up / Emblema Oath placing a Centur-Ion monster into S/T Zone!
    if (act === C.trudea || act === C.standUp || (act === C.oath && CENTURION_MAIN_MONSTERS.has(code))) {
      // If Primera hasn't searched this turn and isn't already on field/S/T -> ALWAYS place Primera!
      if (code === C.primera && this.memory.usedPrimeraSearchTurn !== this.state.turn && !hasPrimeraOnBoard) return 1200;
      // If we already have Lv4 Tuner Primera on field -> place Gargoyle II (recycles!) or Trudea (rises to Lv8!)
      if (this.hasOwnLv4TunerOnField()) {
        if (code === C.gargoyle && this.memory.usedGargoyleSSTurn !== this.state.turn && !hasGargoyleOnBoard) return 1180;
        if (code === C.trudea && this.memory.usedTrudeaPlaceTurn !== this.state.turn && !hasTrudeaOnBoard) return 1160;
      }
      if (code === C.trudea && !hasTrudeaOnBoard && this.memory.usedTrudeaPlaceTurn !== this.state.turn) return 1140;
      if (code === C.gargoyle && !hasGargoyleOnBoard && this.memory.usedGargoyleSSTurn !== this.state.turn) return 1120;
      if (code === C.primera && this.memory.usedPrimeraSearchTurn !== this.state.turn) return 1100;
      if (code === C.atrii && this.memory.usedAtriiDrawTurn !== this.state.turn) return 1060;
      return 850;
    }

    // 2. Wake Up Centur-Ion! GY mill
    if (act === C.wakeUp || hint === H.grave) {
      if (act === C.saronir) {
        if (code === C.lubellion && !this.ownGY.some(g => g.code === C.lubellion)) return 1200;
        if (code === C.regained) return 1050;
        if (code === C.druiswurm) return 980;
        return 850;
      }
      // Wake Up GY mill: mill Phalanx (for GY Synchro revive) or Bonds (for GY place) or Primera/Atrii for Auxila!
      if (code === C.bonds && !this.ownGY.some(g => g.code === C.bonds)) return 1160;
      if (code === C.phalanx && !this.ownGY.some(g => g.code === C.phalanx)) return 1140;
      if (code === C.primera && !this.ownGY.some(g => g.code === C.primera)) return 1080;
      if (code === C.atrii) return 1050;
      return 800;
    }

    // 3. Primera / Auxila searching any Centur-Ion card!
    if (act === C.primera || act === C.auxila) {
      if (!hasStandUp && code === C.standUp) return 1200;
      if (act === C.auxila) {
        // Auxila is already on board: grab Wake Up (extra Lv12 / Crimson setup!) or Phalanx (disruption) or Bonds / Primera follow-up!
        if (!hasWakeUp && this.hasCenturionSZMonster() && code === C.wakeUp) return 1180;
        if (!hasPhalanx && code === C.phalanx) return 1160;
        if (code === C.trueAwakening) return 1150;
        if (code === C.bonds) return 1120;
        if (code === C.primera) return 1100;
        if (code === C.trudea) return 1080;
        return 900;
      }
      // Primera search: Stand Up > Trudea > Wake Up > Gargoyle > Phalanx > Bonds
      if (!hasTrudeaAnywhere && code === C.trudea) return 1160;
      if (!hasWakeUp && this.hasCenturionSZMonster() && code === C.wakeUp) return 1140;
      if (!hasGargoyleAnywhere && code === C.gargoyle) return 1120;
      if (!hasPhalanx && code === C.phalanx) return 1100;
      if (code === C.bonds) return 1080;
      return 900;
    }

    // 4. Emblema Oath setting a Centur-Ion Spell/Trap
    if (act === C.oath) {
      if (!hasStandUp && code === C.standUp) return 1200;
      if (!hasPhalanx && code === C.phalanx) return 1150;
      if (code === C.trueAwakening) return 1140;
      if (code === C.wakeUp) return 1100;
      if (code === C.bonds) return 1050;
      return 850;
    }

    // 5. Bonfire -> Trudea!
    if (act === C.bonfire) {
      if (code === C.trudea) return 1200;
      return 900;
    }

    // 6. Bystial Lubellion / Magnamhut search
    if (act === C.lubellion || act === C.magnamhut) {
      if (code === C.magnamhut && act !== C.magnamhut) return 1180;
      if (code === C.druiswurm) return 1160;
      if (code === C.saronir) return 1120;
      if (code === C.baldrake) return 1080;
      if (code === C.lubellion) return 1050;
      if (code === C.gargoyle || code === C.atrii) return 1020;
      return 850;
    }

    // 7. Triple Tactics Thrust search
    if (act === C.thrust) {
      if (this.oppMZ.some(m => isFaceUp(m) && ((m.type ?? 0) & EXTRA_TYPES) !== 0) && code === C.ultimateSlayer) return 1180;
      if (code === C.talents) return 1150;
      if (code === C.phalanx) return 1120;
      if (code === C.imperm) return 1100;
      return 850;
    }

    // 8. Fiendsmith Deck picks (Tract -> Lurrie, Requiem -> Lacrima, Lacrima -> Engraver)
    if (act === C.tract) {
      if (code === C.lurrie) return 1250;
      if (code === C.lacrimaMain) return 1150;
      if (code === C.engraver) return 1100;
    }
    if (act === C.requiem) {
      if (code === C.lacrimaMain) return 1250;
      if (code === C.engraver) return 1150;
    }
    if (act === C.lacrimaMain) {
      if (code === C.engraver && !this.ownGY.some(g => g.code === C.engraver)) return 1250;
      if (code === C.tract) return 1100;
    }

    // 9. Horus King's Sarcophagus Deck mill (Imsety / Hapi)
    if (act === C.sarcophagus) {
      if (code === C.hapi && !this.ownGY.some(g => g.code === C.hapi)) return 1250;
      if (code === C.imsety && !this.ownGY.some(g => g.code === C.imsety)) return 1220;
    }

    // Generic fallback
    if (code === C.standUp && !hasStandUp) return 1150;
    if (code === C.oath) return 1120;
    if (code === C.primera) return 1100;
    if (code === C.trudea) return 1080;
    return 800;
  }

  private scoreDiscardCost(c: Card): number {
    const code = c.code;
    const dupCount = this.ownHand.filter(h => h.code === code).length;
    // Best discards: Lurrie (free SS!), Black Goat (GY floodgate!), Hapi (Horus GY SS!), Saronir (mill!), Wake Up, Phalanx, Bonds!
    if (code === C.lurrie) return 1200;
    if (code === C.blackGoat) return 1150;
    if (code === C.hapi) return 1140;
    if (code === C.emeth) return 1120;
    if (code === C.saronir) return 1100;
    if (code === C.standUp && this.hasFaceUpStandUp()) return 1080;
    if (code === C.terraforming && this.hasFaceUpStandUp()) return 1070;
    if (code === C.wakeUp && !this.hasCenturionSZMonster()) return 1050;
    if (code === C.bonds && this.ownGY.some(g => CENTURION_MAIN_MONSTERS.has(g.code))) return 1020;
    if (code === C.gargoyle && this.ownSZMonsters().length === 0) return 960;
    if (code === C.atrii && this.ownHand.some(h => h.code === C.primera || h.code === C.trudea)) return 940;
    if (code === C.ultimateSlayer && this.state.turn === 1) return 930;
    if (dupCount >= 2 && (CENTURION_CARDS.has(code) || HANDTRAPS.has(code))) return 900;
    if (code === C.lubellion && !this.ownMZ.some(m => BYSTIAL_LV6.has(m.code))) return 850;
    if (code === C.nibiru && this.state.turn === 1 && this.ownHand.length >= 3) return 600;
    if (code === C.droll || code === C.ogre || code === C.belle || code === C.veiler) return 520;
    if (code === C.imperm || code === C.ash || code === C.maxx) return 260;
    if (code === C.primera || code === C.trudea || code === C.oath) return 120;
    return 500;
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

function ingestMessages(memory: Memory, messages: readonly Message[]) {
  for (let i = memory.processedMessages; i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || typeof msg.raw !== 'string') continue;
    const op = msg.opcode ?? 0;
    const b = hexToBytes(msg.raw);

    // MSG_CHAINING = 70 (raw[0] is opcode header)
    if (op === 40) {
      memory.resetTurn(memory.turn + 1);
    } else if (op === 70 && b.length >= 17) {
      const code = artworkCode(readU32(b, 1) & 0x7fffffff);
      const location = b[6] ?? 0;
      const sequence = b[7] ?? 0;
      const owner = b[9] ?? 0;
      const desc = artworkDescription(readU32(b, 12));
      const index = b[16] ?? (memory.chain.length + 1);
      if (owner === 0 && code === C.bigGabonga && location === GY) memory.gabongaRevived = true;
      const purgeFromHand = code === C.dominusPurge && owner === 0 && (location === HAND || memory.purgeFromHand);
      if (code === C.dominusPurge && owner === 0) memory.purgeFromHand = false;
      memory.pendingChainIndex = index;
      memory.chain.push({
        purgeFromHand,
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
    } else if (op === 50 && b.length >= 17) {
      if (b[5] === 0 && b[6] === MZ && (b[5] !== b[9] || b[6] !== b[10] || b[7] !== b[11]))
        memory.disabledMonsters.delete(`0:${MZ}:${b[7]}`);
      if (b[9] === 0 && b[10] === SZ && b[12] & 5) {
        const link = memory.chain.find(e => e.index === memory.resolvingIndex);
        const placed = artworkCode(readU32(b, 1) & 0x7fffffff);
        if (link?.code === C.oath && link.player === 0 && descIndex(C.oath, link.description) === 0 &&
            b[6] === DECK && CENTURION_MAIN_MONSTERS.has(placed)) memory.oathPlacement = placed;
      }
    } else if (op === 53 && b.length >= 10) {
      if (b[5] === 0 && b[6] === MZ && !(b[9] & 5)) memory.disabledMonsters.delete(`0:${MZ}:${b[7]}`);
    } else if (op === 62 && b.length >= 9) {
      if (b[5] === 0 && !memory.searchLocked && memory.drawTaxes.size > 0) memory.taxSpecials++;
    } else if (op === 2 && b.length >= 7 && b[1] === 11) {
      const link = memory.chain.find(e => e.index === memory.resolvingIndex);
      const col = link?.sequence ?? -1;
      if (link?.code === C.imperm && link.player === 1 && link.location === SZ && !link.negated &&
          col >= 0 && col < 5 && readU32(b, 3) === 1 << (8 + col)) memory.impermColumns.add(4 - col);
    } else if (op === 71) {
      memory.pendingChainIndex = 0;
    } else if (op === 72 && b.length >= 2) {
      memory.pendingChainIndex = 0;
      memory.resolvingIndex = b[1]!;
    } else if (op === 73 && b.length >= 2) {
      const idx = b[1] ?? 0;
      const link = memory.chain.find(x => x.index === idx);
      if (link && !link.negated) {
        if (link.player === 1 && isDrawTax(link.code))
          memory.drawTaxes.set(link.code, (memory.drawTaxes.get(link.code) ?? 0) + 1);
        if (link.code === C.droll) memory.searchLocked = true;
        if (link.purgeFromHand) memory.purgeLocked = true;
        if (link.player === 0 && link.code === C.oath && descIndex(link.code, link.description) === 0 && memory.oathPlacement)
          memory.oathLockedCard = memory.oathPlacement;
        if (link.player === 0 && link.code === C.spLittleKnight && descIndex(link.code, link.description) === 0)
          memory.directAttackLocked = true;
      }
      memory.chain = memory.chain.filter(e => e.index !== idx);
      if (memory.resolvingIndex === idx) memory.resolvingIndex = 0;
    } else if (op === 61 || op === 63 || op === 65) {
      memory.linkMaterials = undefined;
    } else if (op === 74) {
      memory.chain = [];
      memory.resolvingIndex = memory.pendingChainIndex = 0;
      memory.oathPlacement = memory.calledTarget = memory.calledCode = memory.hapiMode = memory.spFirstTarget = undefined;
    } else if ((op === 75 || op === 76) && b.length >= 2) {
      const idx = b[1] ?? 0;
      const entry = memory.chain.find(e => e.index === idx);
      if (entry) {
        entry.negated = true;
        entry.disabled = true;
        if (op === 76 && entry.player === 0 && entry.location === MZ && memory.resolvingIndex === idx)
          memory.disabledMonsters.add(`0:${MZ}:${entry.sequence}`);
      }
    } else if (op === 83 && b.length === 2 + b[1] * 4) {
      const link = memory.chain.find(entry => entry.index === (memory.pendingChainIndex || memory.resolvingIndex));
      if (link) {
        const targets = link.targets ??= [];
        for (let offset = 2; offset < b.length; offset += 4) {
          const [controller, location, sequence] = b.subarray(offset, offset + 3);
          if (!targets.some(t => t.controller === controller && t.location === location && t.sequence === sequence))
            targets.push({ controller, location, sequence });
        }
      }
    } else if (op === 70 && b.length < 17) {
      throw new Error('CenturIonPilot: malformed native chain entry');
    } else if (op === 110 && b.length >= 9) {
      // MSG_ATTACK = 110 (raw[0] is opcode header)
      const ac = b[1] ?? 0;
      const as = b[3] ?? 0;
      memory.attackDeclarationsThisTurn += 1;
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

export class CenturIonPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: { main: number[]; extra: number[] };
  private readonly memory = new Memory();

  constructor(deck: { main?: number[]; extra?: number[] } = {}) {
    const normalized = artworkDeck({ main: deck.main ?? [], extra: deck.extra ?? [] });
    this.deck = { main: normalized.main, extra: normalized.extra };
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state?.prompt) return null;
    const incoming = history.slice(this.memory.processedMessages);
    if (history.length < this.memory.processedMessages) throw new Error('CenturIonPilot: expected cumulative native history');
    this.memory.resetTurn(state.turn - incoming.filter(x => x.opcode === 40).length);
    const normalizedMessages = artworkMessages(history as never);
    ingestMessages(this.memory, normalizedMessages as readonly Message[]);
    this.memory.resetTurn(state.turn);
    const view = artworkView(state as never) as unknown as State;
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
    if (quick) return { ...quick, program: 'centurion' };
    return new Engine(view, this.memory, this.deck).answer();
  }

  status() {
    return { program: 'centurion' as const };
  }
}
