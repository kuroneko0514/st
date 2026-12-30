import { CardPolicy } from './SharedCardPolicy.ts';
import { effectDisabled } from './SharedBreakerPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectThreatensFieldTarget,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, drawHandTrapScore, drawInterruptionCounterTarget, expandFieldFirstSelection, isDrawTax,
  standardHandTrapScore, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import cardCatalog from '../../../../assets/deck-editor/cards.json' with { type: 'json' };
import prereleaseCatalog from '../../../../assets/prerelease/cards.json' with { type: 'json' };
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode, solveSelectSum as selectNativeSum, solveWeightedTribute } from './SharedPilotGuardrails.ts';

const localCardCatalog = () => [...prereleaseCatalog.cards, ...cardCatalog];
const selectNativeTributes = <T extends { tribute?: number }>(
  prompt: { cards?: readonly T[]; min?: number; max?: number },
  score: (card: T, index: number) => number = () => 0,
): number[] | undefined => solveWeightedTribute(prompt.cards ?? [], prompt.min ?? 1, prompt.max, score);

function selectNativeSumColumns<T extends { parameter?: number }>(
  prompt: { cards?: readonly T[]; mandatory?: readonly T[]; target?: number; min?: number; max?: number; mode?: number },
  score: (card: T) => number,
): number[] | undefined {
  const { cards = [], mandatory = [], target, mode = 0 } = prompt;
  if (mode !== 0 || target === undefined || !Number.isInteger(target) || target < 0) return undefined;
  const pairOf = (c: T): [number, number] => {
    const p = c.parameter ?? 0;
    if ((p & 0x80000000) !== 0) { const s = p & 0x7fffffff; return [s, s]; }
    const lo = p & 0xffff; const hi = (p >>> 16) & 0xffff;
    return [lo, hi || lo];
  };
  const min = prompt.min ?? 0;
  const max = prompt.max && prompt.max > 0 ? Math.min(cards.length, prompt.max) : cards.length;
  const init = mandatory.reduce<[number, number]>(([l, h], c) => { const [a, b] = pairOf(c); return [l + a, h + b]; }, [0, 0]);
  if (mandatory.length && min === 0 && (init[0] === target || init[1] === target)) return [];
  const cands = cards.map((c, index) => ({ index, pair: pairOf(c), score: score(c) }));
  const picked: number[] = [];
  let best: { indices: number[]; score: number } | undefined;
  const walk = (start: number, lo: number, hi: number, val: number) => {
    if (lo > target && hi > target) return;
    if (picked.length >= Math.max(1, min) && (lo === target || hi === target)) {
      if (!best || picked.length < best.indices.length || (picked.length === best.indices.length && val > best.score))
        best = { indices: [...picked], score: val };
      return;
    }
    if (picked.length >= (best?.indices.length ?? max) || picked.length + cands.length - start < min) return;
    for (let i = start; i < cands.length; i++) {
      const c = cands[i]!;
      picked.push(c.index);
      walk(i + 1, lo + c.pair[0], hi + c.pair[1], val + c.score);
      picked.pop();
    }
  };
  walk(0, init[0], init[1], 0);
  return best?.indices;
}

export const WF = {
  // Core White Forest Main Deck
  silvy: 98385955,             // 白森林的森厄维 (Lv4 LIGHT Spellcaster Tuner)
  rucia: 24779554,             // 白森林的濡血雅 (Lv4 LIGHT Spellcaster Tuner)
  elzette: 61980241,           // 白森林的莉泽特 (Lv2 LIGHT Spellcaster)
  astellar: 25592142,          // 白森林的阿斯忒瑞亚 (Lv2 LIGHT Spellcaster)
  elzetteAza: 38648860,        // 白森林的圣徒 莉泽特 (Lv2 LIGHT Illusion)
  witchField: 4398189,         // 白森林的魔女 (Field Spell)
  tales: 99289828,             // 白森林的传说 (Normal Spell)
  sinfulWf: 3496543,           // 白森林的罪宝 (Quick-Play Spell)
  scourge: 93723936,           // 白森林的恶魔 (Quick-Play Spell)
  woes: 62995268,              // 白森林的灾祸 (Normal Trap)

  // White Forest Extra Deck Synchros
  diabell: 14307929,           // 白森林的妖魔 迪亚贝尔 (Lv8 LIGHT Illusion Synchro)
  rciela: 77313225,            // 白森林的魔性 濡血蝠 (Lv6 LIGHT Spellcaster Synchro Tuner)
  silvera: 41924516,           // 白森林的魔狼 森厄狼 (Lv6 LIGHT Illusion Synchro Tuner)
  poplarSynchro: 5800323,      // 白森林的幻妖 (Lv4 LIGHT Illusion Synchro Tuner)

  // Diabell & Sinful Spoils & Azamina Engine
  diabellstar: 72270339,       // 黑魔女 迪亚贝尔斯塔尔 (Lv7 DARK Spellcaster)
  diabellzeWhite: 60145298,    // 白魔女 迪亚贝尔泽 (Lv8 LIGHT Illusion, also White Forest)
  diabellstarVeng: 23151193,   // 断罪之迪亚贝尔斯塔尔 (Lv8 DARK Illusion, also Sinful Spoils)
  wanted: 80845034,            // “罪宝狩猎之恶魔” (Quick-Play Spell)
  deception: 66328392,         // 罪宝的欺骗 (Continuous Spell)
  hallowed: 94845588,          // 神圣蓟花 (Normal Spell)
  azaminaDebt: 20934683,       // 蓟花之欠债者 (Quick-Play Spell)
  diabellFilia: 78293584,      // 恶魔迪亚贝尔的友爱 (Normal Spell)
  diabellCurse: 64998567,      // 恶魔迪亚贝尔的诅咒 (Normal Trap)
  morrian: 53329234,           // 微睡之罪宝-梦王鸦 (Normal Trap)
  muRcielago: 73391962,        // 告死圣徒 濡血蝠鬼 (Lv6 DARK Illusion Fusion)
  iliasilvia: 46396218,        // 背信圣徒 森厄狼母 (Lv6 DARK Illusion Fusion)
  solErysichthon: 9785661,     // 饥渴圣徒 炎裂日饕 (Lv6 DARK Illusion Fusion)
  doomedDragon: 79415624,      // 蛇眼断罪龙 (Lv12 FIRE Dragon Synchro)

  // Fiendsmith Axis
  tract: 98567237,
  lurrie: 97651498,
  engraver: 60764609,          // 刻印群魔的刻魔锻冶师 (Lv6 LIGHT Fiend)
  lacrimaCrimson: 28803166,    // 红泪之魔 落泪 (Lv4 LIGHT Fiend)
  requiem: 2463794,            // 刻魔的镇魂棺 (Link-1 LIGHT Fiend)
  sequence: 49867899,          // 刻魔的大圣棺 (Link-2 LIGHT Fiend)
  lacrimaFusion: 46640168,     // 刻魔 落泪之日 (Lv6 LIGHT Fiend Fusion)
  closedHeaven: 71818935,      // 闭锁天之月 (Link-2 LIGHT Fiend)
  apollousa: 4280258,          // 召命之神弓-阿波罗萨 (Link-4 WIND Fairy)
  abao: 4731783,               // 无光之影 阿-宝·阿·库 (Link-4 DARK Fiend)

  // Toy Box & Utopia Axis
  toyBox: 24878656,            // 玩具箱子 (Continuous Spell)
  toySoldier: 65504487,        // 玩具士兵 (Lv4 LIGHT Warrior)
  toyTank: 69925461,           // 玩具坦克 (Lv4 LIGHT Machine)
  utopiaDouble: 62517849,      // No.39 希望皇 霍普·翻倍 (Rank 4 LIGHT Warrior)
  utopia: 84013237,            // No.39 希望皇 霍普 (Rank 4 LIGHT Warrior)
  doubleOrNothing: 94770493,   // 翻倍机会 (Quick-Play Spell)

  // Runick Axis
  runickFountain: 92107604,    // 神碑之泉 (Field Spell)
  runickTip: 31562086,         // 神碑的锋芒 (Quick-Play Spell)
  runickFreezing: 30430448,    // 冰冻诅咒的神碑 (Quick-Play Spell)
  runickFlashing: 68957034,    // 辉耀之炎的神碑 (Quick-Play Spell)
  runickDestruction: 94445733, // 破坏的神碑 (Quick-Play Spell)
  runickSlumber: 67835547,     // 微睡的神碑 (Quick-Play Spell)
  runickDispelling: 66712905,  // 解咒的神碑 (Quick-Play Spell)
  runickSmiting: 93229151,     // 愤怒风暴的神碑 (Quick-Play Spell)
  hugin: 55990317,             // 神碑之翼 胡基 (Lv2 LIGHT Fairy Fusion)
  munin: 92385016,             // 神碑之翼 穆宁 (Lv3 LIGHT Fairy Fusion)
  geri: 28373620,              // 神碑之牙 格利 (Lv4 DARK Beast Fusion)
  chickenGame: 67616300,       // 试胆竞速 (Field Spell)
  metalfoesFusion: 73594093,   // 炼装融合 (Normal Spell - GY shuffle draw 1)
  tcboo: 24207889,             // 千查万别 (Continuous Trap)
  gozen: 53334471,             // 御前试合 (Continuous Trap)
  skillDrain: 82732705,        // 技能抽取 (Continuous Trap)
  rivalry: 90846359,           // 群雄割据 (Continuous Trap)
  bagooska: 90590303,          // No.41 泥睡魔兽 睡梦貘 (Rank 4 EARTH Fiend Xyz)

  // Generic Extra Deck Synchro / Xyz / Link / Fusion
  baronne: 84815190,           // 鲜花女男爵 (Lv10 WIND Warrior Synchro)
  chaosAngel: 22850702,        // 混沌之双翼 (Lv10 DARK Fiend Synchro)
  chengying: 96633955,         // 相剑大公-承影 (Lv10 WATER Wyrm Synchro)
  coralDragon: 42566602,       // 瑚之龙 (Lv6 WATER Dragon Synchro Tuner)
  triEdge: 52445243,           // 三刃大师 (Lv6 LIGHT Machine Synchro)
  desertLocusts: 92744676,     // 电磁虾 (Lv2 WATER Thunder Synchro Tuner -> Actually Lv2? Wait: Lv2 电磁虾!)
  emeral: 581014,              // 大薰风骑士 翠玉 (Rank 4 WIND Rock Xyz)
  tyPhon: 93039339,            // 灾厄之星 提·丰 (Rank 12 DARK Fiend Xyz)
  guardianChimera: 11321089,   // 守护者·奇美拉 (Lv9 DARK Beast Fusion)
  ipMasq: 65741786,            // I:P百变莱娜 (Link-2 DARK Cyberse)
  spLittleKnight: 29301450,    // S:P小夜骑士 (Link-2 DARK Warrior)
  lyna: 9839945,               // 照耀之光灵使 莱娜 (Link-2 LIGHT Spellcaster)
  phoenix: 2857636,            // 梦幻崩影·凤凰 (Link-2 FIRE Fiend)
  selene: 45819647,            // 神圣魔皇后 塞勒涅 (Link-3 LIGHT Spellcaster)
  accesscode: 86066372,        // 访问码语者 (Link-4 DARK Cyberse)

  // Handtraps & Generic Spells / Traps
  ashBlossom: 14558127,        // 灰流丽
  maxx: 23434538,              // 增殖的G
  veiler: 97268402,            // 效果遮蒙者
  imperm: 10045474,            // 无限泡影
  nibiru: 27204311,            // 原始生命态 尼比鲁
  belle: 73642296,             // 屋敷童
  fuwalos: 42141493,           // 欢聚友伴·茸茸长尾山雀
  purulia: 84192580,           // 欢聚友伴·抖抖海月水母
  called: 24224830,            // 墓穴的指名者
  crossout: 65681983,          // 抹杀之指名者
  talents: 25311006,           // 三战之才
  thrust: 35269904,            // 三战之号
  terraforming: 73628505,      // 星球改造
  prosperity: 84211599,        // 金满而谦虚之壶
  droplet: 24299458,           // 禁忌的一滴
  cosmicCyclone: 8267140,      // 宇宙旋风
  blackGoat: 49299410,         // 嗤笑的黑山羊
} as const;

const DECK = 0x01;
const HAND = 0x02;
const MZ = 0x04;
const SZ = 0x08;
const GY = 0x10;
const BANISHED = 0x20;
const EXTRA = 0x40;

const FACE_UP = 0x5;
const ATTACK = 0x1;
const DEFENSE = 0x4;

const TYPE_MONSTER = 0x1;
const TYPE_SPELL = 0x2;
const TYPE_TRAP = 0x4;
const TYPE_FUSION = 0x40;
const TYPE_TUNER = 0x1000;
const TYPE_SYNCHRO = 0x2000;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;

const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;
const RACE_SPELLCASTER = 0x2;
const RACE_FIEND = 0x8;
const RACE_ILLUSION = 0x2000000;

const PHASE_MAIN1 = 0x04;
const PHASE_BATTLE_START = 0x08;
const PHASE_DAMAGE = 0x20;
const PHASE_BATTLE = 0x80;
const PHASE_MAIN2 = 0x100;

const MSG_SELECT_BATTLECMD = 10;
const MSG_SELECT_IDLECMD = 11;
const MSG_SELECT_EFFECTYN = 12;
const MSG_SELECT_YESNO = 13;
const MSG_SELECT_OPTION = 14;
const MSG_SELECT_CARD = 15;
const MSG_SELECT_CHAIN = 16;
const MSG_SELECT_PLACE = 18;
const MSG_SELECT_POSITION = 19;
const MSG_SELECT_TRIBUTE = 20;
const MSG_SORT_CHAIN = 21;
const MSG_SELECT_COUNTER = 22;
const MSG_SELECT_SUM = 23;
const MSG_SELECT_DISFIELD = 24;
const MSG_SORT_CARD = 25;
const MSG_SELECT_UNSELECT_CARD = 26;
const MSG_ROCK_PAPER_SCISSORS = 132;
const MSG_ANNOUNCE_RACE = 140;
const MSG_ANNOUNCE_ATTRIB = 141;
const MSG_ANNOUNCE_CARD = 142;
const MSG_ANNOUNCE_NUMBER = 143;

const HINT_SELECTMSG_RELEASE = 500;
const HINT_SELECTMSG_DISCARD = 501;
const HINT_SELECTMSG_DESTROY = 502;
const HINT_SELECTMSG_REMOVE = 503;
const HINT_SELECTMSG_TOGRAVE = 504;
const HINT_SELECTMSG_ATOHAND = 506;
const HINT_SELECTMSG_TODECK = 507;
const HINT_SELECTMSG_SPSUMMON = 509;
const HINT_SELECTMSG_SET = 510;
const HINT_SELECTMSG_FMATERIAL = 511;
const HINT_SELECTMSG_SMATERIAL = 512;
const HINT_SELECTMSG_XMATERIAL = 513;
const HINT_SELECTMSG_FACEUP = 514;
const HINT_SELECTMSG_EQUIP = 518;
const HINT_SELECTMSG_TOFIELD = 527;
const HINT_SELECTMSG_LMATERIAL = 533;
const HINT_SELECTMSG_ATTACKTARGET = 549;
const HINT_SELECTMSG_TARGET = 551;
const HINT_SELECTMSG_DISABLE = 573;

type Card = {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  position?: number;
  type?: number;
  level?: number;
  rank?: number;
  link?: number;
  attribute?: number;
  race?: number;
  attack?: number;
  baseAttack?: number;
  defense?: number;
  setcode?: number | string | bigint;
  materials?: number;
  overlay?: Card[];
  disabled?: boolean;
  available?: number;
  parameter?: number;
  tribute?: number;
  description?: number;
  overlays?: number[];
  direct?: boolean;
  status?: number;
  equippedTo?: PublicTarget;
};

type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };

type Prompt = {
  opcode: number;
  player?: number;
  retry?: boolean;
  cancelable?: boolean;
  finishable?: boolean;
  min?: number;
  max?: number;
  count?: number;
  hint?: number | string;
  target?: number;
  mode?: number;
  code?: number;
  description?: number;
  places?: PublicTarget[];
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  card?: Card;
  filters?: number[];
  announceCards?: Card[];
  forced?: boolean;
  counterType?: number;
};

type State = {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: number[];
  counts?: Record<string, number>[];
  cards: Card[];
  prompt?: Prompt;
};

type Message = { opcode: number; raw: string };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };

const sameSlot = (a: PublicTarget, b: PublicTarget) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const typeOf = (c: Card) => c.type ?? 0;
const atkOf = (c: Card) => c.attack ?? c.baseAttack ?? 0;
const defOf = (c: Card) => c.defense ?? 0;
const lvOf = (c: Card) => ((c.type ?? 0) & 0x4800000) ? 0 : (c.level ?? 0) & 0xff;
const attrOf = (c: Card) => c.attribute ?? 0;
const raceOf = (c: Card) => c.race ?? 0;
const isFaceUp = (c: Card) => ((c.position ?? FACE_UP) & FACE_UP) !== 0;
const isDefense = (c: Card) => ((c.position ?? ATTACK) & 0xc) !== 0;
const isMonster = (c: Card) => (typeOf(c) & TYPE_MONSTER) !== 0;
const isSpell = (c: Card) => (typeOf(c) & TYPE_SPELL) !== 0;
const isTrap = (c: Card) => (typeOf(c) & TYPE_TRAP) !== 0;
const isSpellOrTrap = (c: Card) => isSpell(c) || isTrap(c);
const isTuner = (c: Card) => (typeOf(c) & TYPE_TUNER) !== 0;
const isExtraMonster = (c: Card) => (typeOf(c) & (TYPE_FUSION | TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0;

const WF_RESETTING_ST = new Set<number>([WF.tales, WF.sinfulWf, WF.scourge, WF.woes]);
const RUNICK_QUICK_PLAYS = new Set<number>([
  WF.runickTip, WF.runickFreezing, WF.runickFlashing, WF.runickDestruction,
  WF.runickSlumber, WF.runickDispelling, WF.runickSmiting,
]);
const TOY_MONSTERS = new Set<number>([WF.toySoldier, WF.toyTank]);
const WF_SYNCHROS = new Set<number>([WF.diabell, WF.rciela, WF.silvera, WF.poplarSynchro]);
const WF_MAIN_MONSTERS = new Set<number>([WF.silvy, WF.rucia, WF.elzette, WF.astellar, WF.elzetteAza, WF.diabellzeWhite]);
const AZAMINA_FUSIONS = new Set<number>([WF.muRcielago, WF.iliasilvia, WF.solErysichthon]);
const HANDTRAPS = new Set<number>([
  WF.ashBlossom, WF.maxx, WF.veiler, WF.imperm, WF.nibiru, WF.belle, WF.fuwalos, WF.purulia,
]);
const BOSS_NEGATES = new Set<number>([WF.baronne, WF.iliasilvia, WF.apollousa]);
const FLOODGATES = new Set<number>([WF.tcboo, WF.gozen, WF.skillDrain, WF.rivalry]);
const PROTECTED_BOSSES = new Set<number>([
  WF.baronne, WF.iliasilvia, WF.apollousa, WF.diabell, WF.chaosAngel, WF.chengying,
  WF.doomedDragon, WF.abao, WF.accesscode, WF.tyPhon, WF.guardianChimera, WF.diabellstarVeng,
  WF.utopia, WF.bagooska,
]);

function hasSet(c: Card, target: number): boolean {
  if (c.setcode === undefined || c.setcode === null) return false;
  let value = typeof c.setcode === 'bigint' ? c.setcode : BigInt(c.setcode);
  const want = BigInt(target);
  const low = want & 0xfffn;
  while (value > 0n) {
    const part = value & 0xffffn;
    if ((part & 0xfffn) === low && (part & want) === want) return true;
    value >>= 16n;
  }
  return false;
}

function ranked<T>(items: readonly T[], score: (item: T, index: number) => number) {
  return items
    .map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function cardKey(c: Card): string {
  return `${c.controller}:${c.location}:${c.sequence}:${c.code}`;
}

function parseHexBytes(raw: string): Uint8Array {
  const out = new Uint8Array(raw.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(raw.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function effectOffset(code: number, description: number): number {
  if (description >= 0 && description < 16) return description;
  return Math.floor(description / 16) === code ? description % 16 : -1;
}

type ChainEntry = {
  index: number;
  code: number;
  controller: number;
  location: number;
  sequence: number;
  description: number;
  effect: number;
  negated?: boolean;
  resolved?: boolean;
  targets?: PublicTarget[];
};

class Memory {
  turn = -1;
  processed = 0;
  chain: ChainEntry[] = [];
  resolvingIndex = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  usedThisTurn = new Set<string>();
  negatedChains = new Set<number>();
  ownSpecialSummons = 0;
  darkExtraLocked = false;
  runickSkipFrom = 0;
  directAttackLocked = false;
  damageHalved = false;
  attacked = new Set<string>();
  attacker?: Card;
  attackTarget?: PublicTarget;
  opposingAttacker?: PublicTarget;
  opposingAttackTarget?: PublicTarget;
  spFirst?: Card;
  spentBaronne = new Set<string>();
  impermColumns = new Set<number>();
  enemyTaxes = new Map<number, number>();
  ownTax = false;
  drawLocked = false;
  calledTarget?: { code: number; instance?: PublicTarget };
  utopiaRevivedAttack = false;
  oppEffectsThisTurn = new Set<string>();

  resetTurn(turn: number) {
    if (this.turn === turn) return;
    this.turn = turn;
    this.usedThisTurn.clear();
    this.negatedChains.clear();
    this.ownSpecialSummons = 0;
    this.darkExtraLocked = false;
    this.directAttackLocked = this.damageHalved = this.drawLocked = this.ownTax = this.utopiaRevivedAttack = false;
    this.attacked.clear();
    this.attacker = this.attackTarget = undefined;
    this.opposingAttacker = this.opposingAttackTarget = this.spFirst = undefined;
    this.impermColumns.clear();
    this.enemyTaxes.clear();
    this.calledTarget = undefined;
    this.oppEffectsThisTurn.clear();
    this.chain = [];
    this.resolvingIndex = 0;
    this.lastActionCode = 0;
    this.lastActionDesc = 0;
  }

  ingest(messages: readonly Message[], state: State) {
    const turns = messages.slice(this.processed).filter(m => m.opcode === 40).length;
    let turn = state.turn - turns;
    let player = turns % 2 ? 1 - state.turnPlayer : state.turnPlayer;
    let phase = state.phase;
    if (!turns) this.resetTurn(turn);
    for (let i = this.processed; i < messages.length; i++) {
      const msg = messages[i];
      if (!msg?.raw) continue;
      const bytes = parseHexBytes(msg.raw);
      if (msg.opcode === 40) {
        this.resetTurn(++turn);
        player = bytes[1] ?? (1 - player);
        phase = 1;
      } else if (msg.opcode === 41 && bytes.length >= 3) {
        phase = bytes[1] | bytes[2] << 8;
        this.opposingAttacker = this.opposingAttackTarget = undefined;
        if (player === 0 && phase === PHASE_BATTLE && this.runickSkipFrom && this.runickSkipFrom <= turn)
          this.runickSkipFrom = 0;
      } else if (msg.opcode === 50 && bytes.length >= 17) {
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        if (this.attacked.delete(`${bytes[5]}:${bytes[6]}:${bytes[7]}:${code}`) && bytes[10] === MZ)
          this.attacked.add(`${bytes[9]}:${bytes[10]}:${bytes[11]}:${code}`);
        const from = `${bytes[5]}:${bytes[6]}:${bytes[7]}:${code}`;
        const to = `${bytes[9]}:${bytes[10]}:${bytes[11]}:${code}`;
        if (from !== to && this.spentBaronne.delete(from) && bytes[10] === MZ) this.spentBaronne.add(to);
      } else if (msg.opcode === 110 && bytes.length >= 9 && bytes[1] === 1) {
        this.opposingAttacker = { controller: bytes[1], location: bytes[2], sequence: bytes[3] };
        this.opposingAttackTarget = bytes[6] ? { controller: bytes[5], location: bytes[6], sequence: bytes[7] } : undefined;
      } else if (msg.opcode === 114) {
        this.opposingAttacker = this.opposingAttackTarget = undefined;
      } else if (msg.opcode === 110 && bytes.length >= 9 && bytes[1] === 0) {
        const source = state.cards.find(c => c.controller === 0 && c.location === MZ && c.sequence === bytes[3]) ?? this.attacker;
        if (source) {
          this.attacker = source;
          this.attacked.add(cardKey(source));
        }
        this.attackTarget = bytes[6] ? { controller: bytes[5], location: bytes[6], sequence: bytes[7] } : undefined;
        this.utopiaRevivedAttack = false;
      } else if (msg.opcode === 2 && bytes.length >= 7 && bytes[1] === 11) {
        const link = this.chain.find(c => c.index === this.resolvingIndex);
        const col = link?.sequence ?? -1;
        if (link?.code === WF.imperm && link.controller === 1 && link.location === SZ && !link.negated &&
            col >= 0 && col < 5 && readU32(bytes, 3) === 1 << (8 + col)) this.impermColumns.add(4 - col);
      } else if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4 && !this.resolvingIndex) {
        const link = this.chain.at(-1);
        if (link) {
          link.targets ??= [];
          for (let i = 2; i + 3 < bytes.length; i += 4) {
            const target = { controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] };
            if (!link.targets.some(t => sameSlot(t, target))) link.targets.push(target);
          }
        }
      } else if (msg.opcode === 70 && bytes.length >= 17) {
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const controller = bytes[9];
        const location = bytes[6] || bytes[10];
        const sequence = bytes[7];
        const desc = artworkDescription(readU32(bytes, 12));
        const index = bytes[16] || this.chain.length + 1;
        this.chain.push({ index, code, controller, location, sequence, description: desc, effect: effectOffset(code, desc) });
        if (controller === 0) {
          this.usedThisTurn.add(`${code}:${location}:${desc}`);
          this.usedThisTurn.add(`${code}:${location}`);
          if (code === WF.baronne && location === MZ && effectOffset(code, desc) === 1)
            this.spentBaronne.add(`0:${location}:${sequence}:${code}`);
        } else {
          this.oppEffectsThisTurn.add(`${code}:${location}:${desc}`);
        }
      } else if (msg.opcode === 72 && bytes.length >= 2) {
        this.resolvingIndex = bytes[1];
      } else if (msg.opcode === 73) {
        const link = this.chain.find(c => c.index === bytes[1]);
        if (link) link.resolved = true;
        if (link && !link.negated) {
          if (isDrawTax(link.code)) {
            if (link.controller === 0) this.ownTax = true;
            else this.enemyTaxes.set(link.code, (this.enemyTaxes.get(link.code) ?? 0) + 1);
          }
          if (link.code === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (link.controller === 0) {
            if (RUNICK_QUICK_PLAYS.has(link.code)) {
              const skipped = turn + Number(player !== 0 || phase > PHASE_MAIN1);
              if (!this.runickSkipFrom || this.runickSkipFrom > turn || skipped <= turn) this.runickSkipFrom = skipped;
            }
            if (link.code === WF.spLittleKnight && link.effect === 0) this.directAttackLocked = true;
            if (link.code === WF.prosperity) this.damageHalved = true;
            if (link.code === WF.doubleOrNothing) this.utopiaRevivedAttack = true;
          }
        }
        this.resolvingIndex = 0;
      } else if (msg.opcode === 74) {
        this.chain = [];
        this.resolvingIndex = 0;
        this.negatedChains.clear();
        this.calledTarget = undefined;
        this.spFirst = undefined;
      } else if ((msg.opcode === 75 || msg.opcode === 76) && bytes.length >= 2) {
        const idx = bytes[1];
        this.negatedChains.add(idx);
        const entry = this.chain.find(c => c.index === idx);
        if (entry) entry.negated = true;
      }
    }
    this.processed = messages.length;
  }

  activeChain(): ChainEntry | undefined {
    if (this.resolvingIndex > 0) {
      return this.chain.find(c => c.index === this.resolvingIndex) ?? this.chain[this.chain.length - 1];
    }
    return this.chain[this.chain.length - 1];
  }

  topOpponentChain(): ChainEntry | undefined {
    for (let i = this.chain.length - 1; i >= 0; i--) {
      const c = this.chain[i];
      if (c.controller === 1 && !c.resolved && !c.negated && !this.negatedChains.has(c.index)) return c;
    }
    return undefined;
  }

  alreadyCountered(index: number): boolean {
    if (this.negatedChains.has(index)) return true;
    return this.chain.some(c =>
      c.controller === 0 && c.index > index &&
      (c.code === WF.ashBlossom || c.code === WF.veiler || c.code === WF.imperm ||
       c.code === WF.belle || c.code === WF.called || c.code === WF.crossout ||
       c.code === WF.baronne || c.code === WF.iliasilvia || c.code === WF.apollousa ||
       c.code === WF.runickFreezing || c.code === WF.scourge)
    );
  }
}

export class WhiteForestPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: { main: number[]; extra: number[] };
  private readonly mem = new Memory();
  private readonly hasAzamina: boolean;
  private readonly hasFiendsmith: boolean;
  private readonly hasToy: boolean;
  private readonly hasRunick: boolean;

  constructor(deck: { main: number[]; extra: number[] }) {
    const normalized = artworkDeck(deck);
    this.deck = { main: [...normalized.main], extra: [...normalized.extra] };
    const all = new Set([...this.deck.main, ...this.deck.extra]);
    this.hasAzamina = all.has(WF.deception) || all.has(WF.hallowed) || all.has(WF.iliasilvia);
    this.hasFiendsmith = all.has(WF.engraver) || all.has(WF.requiem) || all.has(WF.sequence);
    this.hasToy = all.has(WF.toyBox) || all.has(WF.toySoldier) || all.has(WF.toyTank);
    this.hasRunick = all.has(WF.runickFountain) || all.has(WF.hugin);
  }

  status() {
    return {
      program: 'whiteforest',
      axes: {
        azamina: this.hasAzamina,
        fiendsmith: this.hasFiendsmith,
        toy: this.hasToy,
        runick: this.hasRunick,
      },
    };
  }

  answer(rawState: State, rawMessages: readonly Message[] = []): Decision | null {
    const state = artworkView(rawState.prompt?.opcode === MSG_ANNOUNCE_CARD ?
      { ...rawState, prompt: { ...rawState.prompt, announceCards: undefined } } : rawState);
    const messages = artworkMessages(rawMessages) as Message[];
    this.mem.ingest(messages, state);
    const prompt = state.prompt;
    if (!prompt) return null;
    if (prompt.retry) throw new Error('WhiteForestPilot received a native RETRY');

    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;
    switch (prompt.opcode) {
      case MSG_SELECT_IDLECMD:
        return this.decideIdle(state, prompt);
      case MSG_SELECT_BATTLECMD:
        return this.decideBattle(state, prompt);
      case MSG_SELECT_CHAIN:
        return this.decideChain(state, prompt);
      case MSG_SELECT_CARD:
        return this.decideSelectCard(state, prompt);
      case MSG_SELECT_TRIBUTE: {
        const indices = selectNativeTributes(prompt, c => this.materialScore(state, this.detail(state, c)));
        if (!indices) throw new Error('WhiteForestPilot: no legal SELECT_TRIBUTE group');
        return { answer: { indices }, reason: 'select:tribute-value' };
      }
      case MSG_SELECT_SUM:
        return this.decideSelectSum(state, prompt);
      case MSG_SELECT_UNSELECT_CARD:
        return this.decideUnselectCard(state, prompt);
      case MSG_SELECT_EFFECTYN:
        return this.decideEffectYn(state, prompt);
      case MSG_SELECT_YESNO:
        return this.decideYesNo(state, prompt);
      case MSG_SELECT_OPTION:
        return this.decideOption(state, prompt);
      case MSG_SELECT_POSITION:
        return this.decidePosition(state, prompt);
      case MSG_SELECT_PLACE:
      case MSG_SELECT_DISFIELD:
        return this.decidePlace(state, prompt);
      case MSG_SORT_CHAIN:
      case MSG_SORT_CARD:
        return this.decideSort(state, prompt);
      case MSG_SELECT_COUNTER:
        return this.decideCounter(state, prompt);
      case MSG_ANNOUNCE_RACE:
      case MSG_ANNOUNCE_ATTRIB:
      case MSG_ANNOUNCE_NUMBER:
        return this.decideAnnounceChoice(state, prompt);
      case MSG_ANNOUNCE_CARD:
        return this.decideAnnounceCard(state, rawState.prompt!);
      case MSG_ROCK_PAPER_SCISSORS:
        return { answer: { value: 1 }, reason: 'rps:rock' };
      default:
        return this.fallbackDecision(prompt);
    }
  }

  // --- Board & Zone Helpers ---

  private detail(state: State, c: Card): Card {
    const found = state.cards.find(
      x => x.controller === c.controller && x.location === c.location && x.sequence === c.sequence && x.code === c.code
    ) ?? state.cards.find(
      x => x.controller === c.controller && x.location === c.location && x.sequence === c.sequence
    );
    return found ? {
      ...found, ...c,
      attack: found.attack ?? c.attack,
      baseAttack: found.baseAttack ?? c.baseAttack,
      defense: found.defense ?? c.defense,
      position: found.position ?? c.position,
      type: found.type ?? c.type,
      level: found.level ?? c.level,
      rank: found.rank ?? c.rank,
      link: found.link ?? c.link,
      attribute: found.attribute ?? c.attribute,
      race: found.race ?? c.race,
      disabled: found.disabled ?? c.disabled,
      materials: found.materials ?? c.materials,
      overlay: found.overlay ?? c.overlay,
    } : c;
  }

  private cardsIn(state: State, controller: number, location: number): Card[] {
    return state.cards.filter(c => c.controller === controller && c.location === location);
  }

  private ownHand(state: State) { return this.cardsIn(state, 0, HAND); }
  private ownMz(state: State) { return this.cardsIn(state, 0, MZ); }
  private ownSz(state: State) { return this.cardsIn(state, 0, SZ); }
  private ownGy(state: State) { return this.cardsIn(state, 0, GY); }
  private ownExtra(state: State) { return this.cardsIn(state, 0, EXTRA); }
  private oppMz(state: State) { return this.cardsIn(state, 1, MZ); }
  private oppSz(state: State) { return this.cardsIn(state, 1, SZ); }
  private oppGy(state: State) { return this.cardsIn(state, 1, GY); }

  private hasOnField(state: State, code: number, loc = MZ): boolean {
    return state.cards.some(c => c.controller === 0 && c.location === loc && c.code === code && isFaceUp(c));
  }

  private hasInHand(state: State, code: number): boolean {
    return state.cards.some(c => c.controller === 0 && c.location === HAND && c.code === code);
  }

  private hasInGy(state: State, code: number): boolean {
    return state.cards.some(c => c.controller === 0 && c.location === GY && c.code === code);
  }

  private hasInExtra(state: State, code: number): boolean {
    return state.cards.some(c => c.controller === 0 && c.location === EXTRA && c.code === code);
  }

  private emzOccupiedByOwn(state: State): boolean {
    return this.ownMz(state).some(c => c.sequence >= 5);
  }

  private countDeckRemaining(state: State, code: number): number {
    const initial = this.deck.main.filter(id => id === code).length;
    if (initial === 0) return 0;
    const seen = state.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK).length;
    return Math.max(0, initial - seen);
  }

  private canAttackThisTurn(state: State): boolean {
    return state.turn > 1 && state.turnPlayer === 0 && state.phase === PHASE_MAIN1 &&
      (!this.mem.runickSkipFrom || this.mem.runickSkipFrom > state.turn);
  }

  private battleValue(state: State, attacker: Card, target: Card, attack = atkOf(attacker)): number {
    return publicBattleAttackValue({ ...attacker, attack }, target, { cards: state.cards });
  }

  private utopiaDirectLocked(c: Card): boolean {
    return c.code === WF.utopia && (c.overlays?.some(code => code === WF.utopiaDouble) || atkOf(c) >= 5000);
  }

  private utopiaDamage(state: State, attacker: Card, target: Card, attack = atkOf(attacker) * 2): number {
    if (!isFaceUp(target) || isDefense(target) || this.battleValue(state, attacker, target, attack) <= 0) return 0;
    return Math.max(0, attack - atkOf(target));
  }

  private bestBattleDamage(state: State, attackers: Card[], targets: Card[], withUtopiaDouble = false): number {
    const solve = (ready: Card[], foes: Card[]): number => {
      if (!foes.length) return this.mem.directAttackLocked ? 0 : ready
        .filter(c => c.code !== WF.utopiaDouble && !this.utopiaDirectLocked(c))
        .reduce((sum, c) => sum + atkOf(c), 0);
      let best = 0;
      for (const [i, attacker] of ready.entries()) {
        const boosted = withUtopiaDouble && (this.utopiaCanDouble(state, attacker) || attacker.code === WF.utopiaDouble);
        for (const [j, target] of foes.entries()) {
          if (!isFaceUp(target)) continue;
          const attack = boosted ? attacker.code === WF.utopiaDouble ? 10000 : atkOf(attacker) * 2 : atkOf(attacker);
          if (this.battleValue(state, attacker, target, attack) <= 0 || attack <= (isDefense(target) ? defOf(target) : atkOf(target))) continue;
          const damage = isDefense(target) ? 0 : attack - atkOf(target);
          best = Math.max(best, damage + solve(ready.filter((_, k) => k !== i), foes.filter((_, k) => k !== j)));
        }
      }
      return best;
    };
    const damage = solve(attackers, targets);
    return this.mem.damageHalved ? Math.floor(damage / 2) : damage;
  }

  private readyAttackers(state: State): Card[] {
    return this.ownMz(state).filter(c => isFaceUp(c) && !isDefense(c) && atkOf(c) > 0 &&
      !this.mem.attacked.has(cardKey(c)));
  }

  private utopiaCanDouble(state: State, card: Card): boolean {
    return card.code === WF.utopia && atkOf(card) >= 5000 && !card.disabled && !((card.status ?? 0) & 1) &&
      (card.overlays === undefined || card.overlays.length > 0) && !this.mem.utopiaRevivedAttack &&
      this.hasInHand(state, WF.doubleOrNothing);
  }

  private liveMonsterValue(state: State, card: Card): number {
    if (!isFaceUp(card) || card.disabled || ((card.status ?? 0) & 1)) return 0;
    if (card.controller === 1) {
      const active = this.mem.topOpponentChain();
      return Math.max(active?.code === card.code && sameSlot(active, card) ? 90 : 0,
        publicNegationTargetValue(this.toPublicCard(card), { cards: state.cards }));
    }
    if (card.code === WF.baronne) return this.mem.spentBaronne.has(cardKey(card)) ? 30 : 125;
    if (BOSS_NEGATES.has(card.code)) return 120;
    if (PROTECTED_BOSSES.has(card.code) || card.code === WF.spLittleKnight || card.code === WF.hugin) return 85;
    return typeOf(card) & 0x20 ? 25 : 0;
  }

  private fieldLockValue(state: State, defenseOnly: boolean, summoning = false): number {
    const own = this.ownMz(state);
    const levelFour = own.filter(c => isFaceUp(c) && lvOf(c) === 4 && !PROTECTED_BOSSES.has(c.code))
      .sort((a, b) => this.liveMonsterValue(state, a) - this.liveMonsterValue(state, b));
    const materials = summoning ? levelFour.slice(0, 2) : [];
    const eligible = (c: Card) => !defenseOnly || !(typeOf(c) & TYPE_LINK);
    const lost = own.filter(c => eligible(c) && c.code !== WF.bagooska && !materials.includes(c))
      .reduce((sum, c) => sum + this.liveMonsterValue(state, c), 0);
    const rivals = this.oppMz(state).filter(eligible);
    const stopped = rivals.reduce((sum, c) => sum + this.liveMonsterValue(state, c), 0);
    const liveRunick = this.ownSz(state).some(c => c.code === WF.runickFountain && isFaceUp(c) && !c.disabled) &&
      [...this.ownHand(state), ...this.ownSz(state)].some(c => RUNICK_QUICK_PLAYS.has(c.code));
    const setup = defenseOnly && state.turn === 1 && !rivals.length ? 65 : 0;
    return stopped + setup + (liveRunick && stopped + setup > 0 ? 25 : 0) - lost;
  }

  private slumberValue(state: State, card: Card): number {
    if (!isFaceUp(card)) return -1000;
    if (state.turnPlayer === 0) return card.controller === 0 ? 50 + this.liveMonsterValue(state, card) : -1000;
    const inBattle = !!(state.phase & 0xf8);
    if (!inBattle) return card.controller === 0 ? 35 + this.liveMonsterValue(state, card) / 2 : -1000;
    const attacker = this.mem.opposingAttacker && this.oppMz(state).find(c => sameSlot(c, this.mem.opposingAttacker!));
    const target = this.mem.opposingAttackTarget && this.ownMz(state).find(c => sameSlot(c, this.mem.opposingAttackTarget!));
    if (attacker) {
      const power = target ? isDefense(target) ? defOf(target) : atkOf(target) : 0;
      const damage = target && isDefense(target) ? 0 : Math.max(0, atkOf(attacker) - power);
      if (sameSlot(card, attacker)) return damage >= state.lp[0] ? 500 : damage / 20 + (target && atkOf(attacker) >= power ? 35 : 0);
      if (target && sameSlot(card, target) && atkOf(attacker) >= power)
        return damage >= state.lp[0] ? -150 : 35 + this.liveMonsterValue(state, card);
      return -200;
    }
    if (card.controller === 0 || isDefense(card) || atkOf(card) <= 0) return -200;
    const allies = this.ownMz(state);
    return allies.length ? Math.max(0, ...allies.map(c =>
      this.battleValue(state, card, c) > 0 ? Math.max(0, atkOf(card) - (isDefense(c) ? defOf(c) : atkOf(c))) / 20 +
        this.liveMonsterValue(state, c) / 3 : 0)) : atkOf(card) / 20;
  }

  private spTemporaryValue(state: State, card: Card, first?: Card): number {
    if (card.location !== MZ || !isFaceUp(card) || !publicMonsterTargetable(this.toPublicCard(card), { cards: state.cards }) ||
        first && sameSlot(first, card)) return -5000;
    if (card.controller === 1) return first ? 45 + publicFieldRemovalValue(this.toPublicCard(card), undefined, { mode: 'banish' }) : -5000;
    const link = this.mem.topOpponentChain();
    const effect = link && this.toPublicEffect(link);
    const threatened = effect && (publicEffectClearsBoard(effect) ||
      (publicEffectThreatensFieldTarget(effect) || effect.card === WF.spLittleKnight && effect.effect === 1) &&
      link?.targets?.some(t => sameSlot(t, card)));
    return threatened ? 220 + this.liveMonsterValue(state, card) : -45 - this.liveMonsterValue(state, card);
  }

  private spCanDodge(state: State): boolean {
    if (!this.mem.topOpponentChain()) return false;
    const own = this.ownMz(state);
    return own.some(a => [...own, ...this.oppMz(state)].some(b => {
      const first = this.spTemporaryValue(state, a);
      const second = this.spTemporaryValue(state, b, a);
      return first > -5000 && second > -5000 && first + second >= 100;
    }));
  }

  private astellarReviveScore(state: State, card: Card): number {
    const draws = this.summonTax(GY);
    if (!draws) return 1080;
    if (this.taxAdjusted(state, 1080, draws) > 0 && state.turnPlayer === 0) return 1080 - draws * 330;
    const before = this.woesSummonValue(state);
    const after = this.woesSummonValue(state, card);
    const immediate = state.turnPlayer === 0 || this.ownSz(state).some(c => c.code === WF.woes) ||
      this.ownMz(state).some(c => c.code === WF.poplarSynchro && !c.disabled);
    return immediate && after >= 150 && after > before && draws === 1 && !this.summonTax(EXTRA) ? 750 : -200;
  }

  private baronneReviveValue(state: State, card: Card): number {
    if (card.controller !== 0 || card.location !== GY || lvOf(card) < 1 || lvOf(card) > 9 || !isMonster(card)) return 0;
    if (card.code === WF.silvera && this.oppMz(state).some(c => isFaceUp(c) && !(typeOf(c) & TYPE_LINK))) return 140;
    if (card.code === WF.silvy && !this.mem.usedThisTurn.has(`${WF.silvy}:${MZ}`)) return 120;
    if (isTuner(card) && this.ownMz(state).some(c => !isTuner(c) && card.code !== c.code)) return 105;
    return 50 + atkOf(card) / 100;
  }

  private baronneTagOut(state: State, card: Card): boolean {
    return this.mem.spentBaronne.has(cardKey(card)) && !this.summonTax(GY) &&
      this.ownGy(state).some(c => this.baronneReviveValue(state, c) >= 100);
  }

  private doomEffectValue(state: State, effect: number): boolean {
    const monster = this.oppMz(state).some(c => isFaceUp(c) && publicMonsterTargetable(this.toPublicCard(c)));
    if (effect === 1) return monster &&
      this.oppSz(state).some(c => isFaceUp(c) && (typeOf(c) & 0x20002) === 0x20002);
    return effect === 0 && (monster || this.oppSz(state).filter(c => c.sequence < 5).length < 5 && this.oppGy(state).some(isMonster));
  }

  private summonTax(...origins: number[]): number {
    if (this.mem.drawLocked) return 0;
    const taxes = this.mem.enemyTaxes;
    return (taxes.get(WF.maxx) ?? 0) +
      (origins.includes(HAND) ? taxes.get(WF.purulia) ?? 0 : 0) +
      (origins.some(x => x === DECK || x === EXTRA) ? taxes.get(WF.fuwalos) ?? 0 : 0) +
      (origins.some(x => x === GY || x === BANISHED) ? taxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0 : 0);
  }

  private taxAdjusted(state: State, score: number, draws: number, payoff = false): number {
    if (state.turnPlayer !== 0 || score <= 0 || !draws) return score;
    const established = this.ownMz(state).some(c => !c.disabled && (BOSS_NEGATES.has(c.code) || c.code === WF.spLittleKnight)) ||
      this.ownSz(state).some(c => c.code === WF.woes) && this.woesRecruitPool(state).some(c => this.woesSummonValue(state, c) >= 150);
    return established || !payoff && draws >= 2 ? -160 : score - draws * (payoff ? 100 : 330);
  }

  private runickFusionValue(state: State, code: number, protect = false): number {
    const fountain = this.hasOnField(state, WF.runickFountain, SZ) || this.hasInHand(state, WF.runickFountain);
    if (code === WF.geri && !fountain && this.hasInGy(state, WF.runickFountain)) return 1150;
    if (code === WF.hugin) {
      if (protect) return 1200;
      if (!fountain && this.countDeckRemaining(state, WF.runickFountain) > 0 && this.ownHand(state).length >= 2) return 970;
    }
    const level = code === WF.hugin ? 2 : code === WF.geri ? 4 : code === WF.munin ? 3 : 0;
    if (!level) return 0;
    const payoff = this.ownMz(state).filter(c => isFaceUp(c) && !c.disabled && isTuner(c)).some(c => {
      const sum = level + lvOf(c);
      return sum === 6 && (this.hasInExtra(state, WF.rciela) || this.hasInExtra(state, WF.silvera)) ||
        sum === 8 && this.hasInExtra(state, WF.diabell) || sum === 10 &&
          (this.hasInExtra(state, WF.baronne) || this.hasInExtra(state, WF.chaosAngel) || this.hasInExtra(state, WF.chengying));
    });
    if (payoff) return 925;
    if (code === WF.hugin && fountain) return 835;
    if (code === WF.munin && (state.lp[0] <= 2500 || this.ownSz(state).some(c => this.mem.topOpponentChain()?.targets?.some(t =>
      t.controller === 0 && t.location === SZ && t.sequence === c.sequence)))) return 900;
    return code === WF.geri ? 760 : 730;
  }

  private bestRunickFusion(state: State, protect = false): number {
    if (this.emzOccupiedByOwn(state)) return 0;
    return Math.max(0, ...this.ownExtra(state).filter(c => !this.mem.darkExtraLocked || c.code !== WF.geri)
      .map(c => this.runickFusionValue(state, c.code, protect)));
  }

  private woesRecruitPool(state: State): Card[] {
    return [WF.silvy, WF.rucia, WF.astellar, WF.elzette, WF.elzetteAza]
      .filter(code => this.hasInHand(state, code) || this.countDeckRemaining(state, code) > 0)
      .map((code, sequence) => ({ code, controller: 0, location: DECK, sequence }));
  }

  private woesSummonValue(state: State, recruit?: Card): number {
    const pool = this.ownMz(state).filter(c => isFaceUp(c) && !PROTECTED_BOSSES.has(c.code));
    if (recruit) pool.push(recruit);
    const level = (c: Card) => lvOf(c) || ([WF.silvy, WF.rucia].some(id => id === c.code) ? 4 : WF_MAIN_MONSTERS.has(c.code) ? 2 : 0);
    const tuner = (c: Card) => isTuner(c) || c.code === WF.silvy || c.code === WF.rucia;
    const nonTuners = pool.filter(c => !tuner(c) && level(c) > 0);
    const counts = new Map([[0, 0]]);
    for (const card of nonTuners) for (const [sum, count] of [...counts]) {
      const total = sum + level(card);
      if (total <= 8) counts.set(total, Math.min(counts.get(total) ?? Infinity, count + 1));
    }
    const forms = (sum: number) => Math.min(Infinity, ...pool.filter(tuner)
      .map(t => sum > level(t) ? (counts.get(sum - level(t)) ?? Infinity) + 1 : Infinity));
    const flippable = this.oppMz(state).some(c => isFaceUp(c) && !(typeOf(c) & TYPE_LINK));
    return Math.max(0,
      this.hasInExtra(state, WF.silvera) && flippable ? 220 - (forms(6) - 2) * 18 : 0,
      this.hasInExtra(state, WF.rciela) ? 140 - (forms(6) - 2) * 18 : 0,
      this.hasInExtra(state, WF.diabell) ? 155 - (forms(8) - 2) * 18 : 0,
      this.hasInExtra(state, WF.poplarSynchro) ? 130 - (forms(4) - 2) * 18 : 0);
  }

  private calledTarget(state: State, card: Card) {
    const frame = this.buildUtilityFrame(state);
    const instance = calledRevivalTargetInstance(card, frame);
    if (instance) return { code: instance.code, instance };
    const code = calledEffectTarget(card, frame) ?? drawInterruptionCounterTarget(card, frame);
    return code ? { code } : undefined;
  }

  private hallowedRecycleLive(state: State): boolean {
    if (!this.hasInGy(state, WF.hallowed) || !this.hasInExtra(state, WF.iliasilvia) ||
        this.hasOnField(state, WF.iliasilvia)) return false;
    return [WF.muRcielago, WF.solErysichthon].some(code => this.hasInGy(state, code) || this.hasOnField(state, code)) &&
      [...this.ownHand(state), ...this.ownSz(state)].some(c => c.code === WF.deception || c.code === WF.wanted ||
        c.code === WF.sinfulWf || c.code === WF.morrian || c.code === WF.diabellCurse || hasSet(c, 0x19e));
  }

  private smithMaterialValue(state: State, c: Card, source: number): number {
    if (c.code === WF.engraver) return this.ownGy(state).filter(x => x.code === WF.engraver).length > 1 ? 950 :
      source === WF.tract && c.location !== GY ? 880 : 450;
    if (c.location === MZ && (WF_MAIN_MONSTERS.has(c.code) || PROTECTED_BOSSES.has(c.code))) return -240;
    return 1000 + (c.location === GY ? 120 : 0) - atkOf(c) / 30;
  }

  private smithFusionLive(state: State, source: number): boolean {
    if (!this.hasInExtra(state, WF.lacrimaFusion)) return false;
    const materials = (source === WF.sequence ? this.ownGy(state) : [...this.ownHand(state), ...this.ownMz(state)])
      .filter(c => (attrOf(c) & ATTR_LIGHT) && (raceOf(c) & RACE_FIEND) ||
        [WF.engraver, WF.lacrimaCrimson, WF.requiem, WF.lurrie, WF.sequence, WF.closedHeaven].some(id => id === c.code));
    if (materials.length < 2) return false;
    const revive = this.hasInGy(state, WF.engraver) && (source !== WF.sequence || materials.length >= 3);
    const bodies = this.ownMz(state).filter(c => !PROTECTED_BOSSES.has(c.code));
    const apollousa = this.hasInExtra(state, WF.apollousa) && bodies.length >= 2 &&
      bodies.reduce((sum, c) => sum + Math.max(1, c.link ?? 0), 0) + Number(source === WF.tract) + Number(revive) >= 4;
    const synchro = this.hasInExtra(state, WF.baronne) && bodies.some(c => isTuner(c) && lvOf(c) === 4) && revive;
    return apollousa || synchro || revive && bodies.length <= 2 || state.lp[1] <= 1200;
  }

  private ownSetToysInSz(state: State): Card[] {
    return this.ownSz(state).filter(c => TOY_MONSTERS.has(c.code));
  }

  private ownMonstersInSz(state: State): Card[] {
    return this.ownSz(state).filter(c => isMonster(c));
  }

  private countSendableSt(state: State): number {
    let n = 0;
    for (const c of this.ownSz(state)) {
      if (c.code === WF.runickFountain && isFaceUp(c)) continue; // NEVER count active Runick Fountain as send fodder!
      n++;
    }
    for (const c of this.ownHand(state)) {
      if (isSpellOrTrap(c)) n++;
    }
    return n;
  }

  private countGoodStFodder(state: State): number {
    let n = 0;
    for (const c of this.ownSz(state)) {
      if (TOY_MONSTERS.has(c.code) || isMonster(c) || WF_RESETTING_ST.has(c.code) ||
          c.code === WF.deception || c.code === WF.morrian) n++;
    }
    for (const c of this.ownHand(state)) {
      if (WF_RESETTING_ST.has(c.code) || c.code === WF.diabellCurse || c.code === WF.morrian ||
          c.code === WF.wanted || c.code === WF.deception || c.code === WF.hallowed ||
          RUNICK_QUICK_PLAYS.has(c.code)) n++;
    }
    return n;
  }

  private shouldDelayWitchFieldForAzamina(state: State): boolean {
    if (!this.hasAzamina || this.mem.darkExtraLocked) return false;
    if (this.hallowedRecycleLive(state)) return true;
    if (this.hasOnField(state, WF.iliasilvia) || this.hasOnField(state, WF.muRcielago)) return false;
    if (!this.hasInExtra(state, WF.iliasilvia) && !this.hasInExtra(state, WF.muRcielago)) return false;
    // If we have live Azamina access right now (Deception + monster, or Hallowed + Sinful Spoils, or Diabellstar/Wanted), do Azamina before Witch Field locks DARK Extra Deck!
    const hasDeception = this.hasInHand(state, WF.deception) || this.hasOnField(state, WF.deception, SZ);
    const hasMonsterForDeception = this.ownHand(state).some(isMonster) || this.ownMz(state).length > 0;
    if (hasDeception && hasMonsterForDeception && !this.mem.usedThisTurn.has(`${WF.deception}:${SZ}`)) return true;
    if (this.hasInHand(state, WF.hallowed) && (hasDeception || this.hasInHand(state, WF.wanted) || this.hasInHand(state, WF.sinfulWf))) return true;
    if ((this.hasInHand(state, WF.wanted) || this.hasInHand(state, WF.diabellstar)) &&
        !this.mem.usedThisTurn.has(`${WF.diabellstar}:${MZ}`) && this.ownHand(state).length >= 2) return true;
    return false;
  }

  private toPublicEffect(entry: ChainEntry): PublicEffect {
    return {
      card: entry.code,
      effect: entry.effect,
      location: entry.location,
      owner: entry.controller,
      key: `${entry.controller}:${entry.code}:${entry.location}:${entry.sequence}:${entry.description}`,
      description: entry.description,
      sequence: entry.sequence,
      disabled: Boolean(entry.negated),
      resolved: entry.resolved,
      targets: entry.targets,
    };
  }

  private toPublicCard(c: Card): PublicCard {
    return {
      code: c.code,
      controller: c.controller,
      location: c.location,
      sequence: c.sequence,
      position: c.position ?? FACE_UP,
      type: typeOf(c),
      attack: atkOf(c),
      defense: defOf(c),
      level: lvOf(c),
      attribute: attrOf(c),
      race: raceOf(c),
      disabled: !!c.disabled,
    } as PublicCard;
  }

  private toUtilityCard(c: Card): UtilityCard {
    return this.toPublicCard(c) as unknown as UtilityCard;
  }

  private buildUtilityFrame(state: State): UtilityFrame {
    const cards = state.cards.map(c => this.toUtilityCard(c));
    const chains = this.mem.chain.filter(entry => !entry.resolved).map(entry => this.toPublicEffect(entry));
    return {
      cards,
      chains,
      used: this.mem.usedThisTurn,
      turnPlayer: state.turnPlayer,
      phase: state.phase,
      turn: state.turn,
      lp: [state.lp[0] ?? 8000, state.lp[1] ?? 8000],
      plannedSpecialSummons: true,
    };
  }

  // --- IDLE COMMAND (Main Phase 1 & 2) ---

  private decideIdle(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    if (choices.length === 0) return { answer: { value: 7 }, reason: 'idle:empty' };

    const bpChoice = choices.find(c => c.value === 6);
    const epChoice = choices.find(c => c.value === 7);

    const ownMz = this.ownMz(state);
    const ownSz = this.ownSz(state);
    const ownHand = this.ownHand(state);
    const oppMz = this.oppMz(state);
    const oppSz = this.oppSz(state);
    const oppBoard = oppMz.length + oppSz.length;

    if (bpChoice && this.canAttackThisTurn(state) &&
        this.bestBattleDamage(state, this.readyAttackers(state), oppMz, true) >= state.lp[1])
      return { answer: { value: bpChoice.value }, reason: 'idle:battle-lethal' };

    const expendableMz = ownMz.filter(c => !PROTECTED_BOSSES.has(c.code));

    const baseScore = (ch: Choice): number => {
      const action = ch.value & 0x7;
      if (action === 6 || action === 7) return -1000;
      const card = ch.card ? this.detail(state, ch.card) : undefined;
      if (!card) return -500;
      const code = card.code;
      const loc = card.location;

      if (action === 5 && loc === SZ && this.mem.impermColumns.has(card.sequence)) return -240;
      // Action 1: Special Summon (Extra Deck Synchro / Fusion / Xyz / Link, or intrinsic SS like Black Witch)
      if (action === 1) {
        // Black Witch intrinsic SS from hand
        if (code === WF.diabellstar && loc === HAND) {
          if (ownHand.length >= 2 || this.countGoodStFodder(state) > 0) return 935;
          return -100;
        }
        if (code === WF.tyPhon && loc === EXTRA) {
          // Only make TY-PHON when we have no other plays and opp has >= 3000 ATK boss
          const oppBig = oppMz.some(c => isFaceUp(c) && atkOf(c) >= 3000);
          return oppBig && ownMz.length <= 2 ? 420 : -350;
        }
        // Synchro Ladder
        if (code === WF.rciela && loc === EXTRA) {
          if (!this.mem.usedThisTurn.has(`${WF.rciela}:${MZ}`)) return 945;
          return 720;
        }
        if (code === WF.diabell && loc === EXTRA) {
          // Prefer making Diabell using Rciela / PoplarSynchro / Silvera so it recovers an S/T and sets up Opp-turn Silvera!
          if (!this.hasOnField(state, WF.diabell)) return 915;
          return 520;
        }
        if (code === WF.baronne && loc === EXTRA) {
          if (!this.hasOnField(state, WF.baronne)) return 925;
          return 480;
        }
        if (code === WF.chaosAngel && loc === EXTRA) {
          if (oppBoard > 0) return 930;
          if (!this.hasOnField(state, WF.chaosAngel)) return 875;
          return 450;
        }
        if (code === WF.chengying && loc === EXTRA) {
          if (!this.hasOnField(state, WF.chengying)) return 885;
          return 450;
        }
        if (code === WF.doomedDragon && loc === EXTRA) {
          if (!this.hasOnField(state, WF.doomedDragon)) return 870;
          return 420;
        }
        if (code === WF.silvera && loc === EXTRA) {
          // Going second with opponent face-up monsters: Book of Eclipse + double piercing!
          if (oppMz.some(c => isFaceUp(c))) return 940;
          return 610;
        }
        if (code === WF.poplarSynchro && loc === EXTRA) {
          const wfInGy = this.ownGy(state).filter(c => WF_MAIN_MONSTERS.has(c.code)).length;
          if (wfInGy >= 2 && ownSz.length <= 3) return 910;
          if (!this.hasOnField(state, WF.poplarSynchro)) return 760;
          return 400;
        }
        if (code === WF.coralDragon && loc === EXTRA) {
          if (oppBoard > 0 && ownHand.length >= 2) return 860;
          return 780;
        }
        if (code === WF.triEdge && loc === EXTRA) {
          // If we already have TWO Lv4 Tuners on field (e.g. Silvy + Rucia + Hugin), Tri-Edge Master (Lv6 Non-Tuner, draws 1)
          // bridges directly into Lv10 Baronne de Fleur / Chengying / Chaos Angel!
          const twoLv4TunersOnField = ownMz.filter(c => lvOf(c) === 4 && isTuner(c)).length >= 2;
          const hasLv10Payoff = this.hasInExtra(state, WF.baronne) || this.hasInExtra(state, WF.chengying) || this.hasInExtra(state, WF.chaosAngel);
          if (twoLv4TunersOnField && hasLv10Payoff) {
            return 955;
          }
          return 830;
        }
        if (code === WF.desertLocusts && loc === EXTRA) {
          return 740;
        }
        // Utopia Double OTK line (Toy Box axis!)
        if (code === WF.utopiaDouble && loc === EXTRA) {
          const bodies = ownMz.filter(c => isFaceUp(c) && lvOf(c) === 4 && !PROTECTED_BOSSES.has(c.code))
            .sort((a, b) => (isDefense(a) ? 0 : atkOf(a)) - (isDefense(b) ? 0 : atkOf(b)));
          const projected = { ...card, attack: 5000, baseAttack: 0, location: MZ, position: ATTACK };
          const remaining = this.readyAttackers(state).filter(c => !bodies.slice(0, 2).some(x => cardKey(c) === cardKey(x)));
          if (this.canAttackThisTurn(state) && bpChoice && this.countDeckRemaining(state, WF.doubleOrNothing) > 0 &&
              this.hasInExtra(state, WF.utopia) && bodies.length >= 2 &&
              this.bestBattleDamage(state, [...remaining, projected], oppMz, true) >= state.lp[1]) return 1250;
          return -250;
        }
        if (code === WF.emeral && loc === EXTRA) {
          return this.ownGy(state).filter(isMonster).length >= 4 ? 760 : -200;
        }
        if (code === WF.bagooska && loc === EXTRA) {
          const value = this.fieldLockValue(state, true, true);
          return !this.hasOnField(state, WF.bagooska) && value > 0 ? 820 + Math.min(value, 100) : -220;
        }
        // Fiendsmith Link Ladder
        if (code === WF.requiem && loc === EXTRA) {
          return !this.mem.usedThisTurn.has(`${WF.requiem}:${MZ}`) ? 930 : -200;
        }
        if (code === WF.sequence && loc === EXTRA) {
          const lightFiends = this.ownGy(state).filter(c => (attrOf(c) & ATTR_LIGHT) !== 0 && (raceOf(c) & RACE_FIEND) !== 0).length;
          return lightFiends >= 1 && !this.hasOnField(state, WF.sequence) ? 905 : -180;
        }
        if (code === WF.closedHeaven && loc === EXTRA) {
          if (this.hasFiendsmith && this.hasInExtra(state, WF.requiem) &&
              !this.mem.usedThisTurn.has(`${WF.requiem}:${MZ}`) &&
              ownMz.filter(c => !PROTECTED_BOSSES.has(c.code)).length >= 2) {
            return 845;
          }
          return -260;
        }
        // Generic Links (only use non-boss expendable materials!)
        if (code === WF.apollousa && loc === EXTRA) {
          return expendableMz.length >= 2 && !this.hasOnField(state, WF.apollousa) ? (state.turn === 1 ? 895 : 790) : -240;
        }
        if (code === WF.abao && loc === EXTRA) {
          return expendableMz.length >= 3 && !this.hasOnField(state, WF.abao) ? 865 : -220;
        }
        if (code === WF.accesscode && loc === EXTRA) {
          if (this.canAttackThisTurn(state) && expendableMz.length >= 2 && (oppBoard > 0 || ownMz.length >= 3)) return 910;
          return -240;
        }
        if (code === WF.selene && loc === EXTRA) {
          const totalSpells = state.cards.filter(c => (c.location === SZ || c.location === GY) && isSpell(c)).length;
          return totalSpells >= 3 && expendableMz.length >= 2 ? 855 : -240;
        }
        if (code === WF.spLittleKnight && loc === EXTRA) {
          if (oppBoard > 0 && expendableMz.length >= 2) return 850;
          if (state.turn === 1 && !this.hasOnField(state, WF.spLittleKnight) && expendableMz.length >= 2) return 750;
          return -240;
        }
        if (code === WF.ipMasq && loc === EXTRA) {
          return state.turn === 1 && expendableMz.length >= 2 && !this.hasOnField(state, WF.ipMasq) ? 820 : -240;
        }
        if (code === WF.phoenix && loc === EXTRA) {
          return oppSz.length > 0 && ownHand.length >= 1 && expendableMz.length >= 2 ? 810 : -260;
        }
        if (code === WF.lyna && loc === EXTRA) {
          return expendableMz.length >= 2 && this.oppGy(state).some(c => isMonster(c) && (attrOf(c) & ATTR_LIGHT) !== 0) ? 805 : -260;
        }
        return -150;
      }

      // Action 0: Normal Summon
      if (action === 0) {
        const guard = guardNormalSummon(code, lvOf(card));
        if (guard !== undefined) return guard;
        if (code === WF.silvy) return 960;
        if (code === WF.astellar) return this.countGoodStFodder(state) > 0 || ownSz.length > 0 || ownHand.some(isSpellOrTrap) ? 950 : 810;
        if (code === WF.toySoldier) return 940;
        if (code === WF.lacrimaCrimson) return 920;
        if (code === WF.elzette || code === WF.elzetteAza) return 800;
        if (code === WF.rucia) return 790;
        if (code === WF.toyTank) return 780;
        return -250;
      }

      // Action 2: Change Battle Position (switch high ATK to Attack when we can attack!)
      if (action === 2) {
        if (this.canAttackThisTurn(state) && isDefense(card) && atkOf(card) >= 1800) return 560;
        return -350;
      }

      // Action 3: Set Monster
      if (action === 3) return -400;

      // Action 4: Set Spell/Trap (or Toy Soldier/Tank as Spell!)
      if (action === 4) {
        if (TOY_MONSTERS.has(code) && ownSz.length < 5) {
          // Setting Toy Soldier/Tank in S/T zone is FREE fodder for WF monsters!
          return 955;
        }
        if (FLOODGATES.has(code) && ownSz.length < 5) {
          return 420;
        }
        if (code === WF.woes || code === WF.morrian || code === WF.imperm || code === WF.blackGoat ||
            code === WF.diabellCurse || code === WF.called || code === WF.crossout ||
            code === WF.scourge || code === WF.sinfulWf || code === WF.cosmicCyclone) {
          // Set traps & quick-plays near end of Main Phase (after combo), or earlier if we need S/T fodder
          return ownSz.length < 5 ? 360 : -200;
        }
        if (code === WF.droplet && state.turn === 1 && ownSz.length < 5) return 350;
        return -250;
      }

      // Action 5: Activate Card or Effect
      if (action === 5) {
        // Never waste handtraps in own Main Phase!
        if ((code === WF.maxx || code === WF.fuwalos || code === WF.purulia || code === WF.ashBlossom ||
             code === WF.veiler || code === WF.belle || code === WF.nibiru) && loc === HAND) {
          return -500;
        }
        // Toy Box Engine: #1 priority before WF starters so Toy Soldier & Tank are set in S/T!
        if (code === WF.toyBox) {
          if (loc === HAND) return 990;
          if (loc === SZ) {
            if (ownSz.length <= 4 && (this.countDeckRemaining(state, WF.toySoldier) > 0 || this.countDeckRemaining(state, WF.toyTank) > 0 ||
                this.hasInHand(state, WF.toySoldier) || this.hasInHand(state, WF.toyTank) ||
                this.hasInGy(state, WF.toySoldier) || this.hasInGy(state, WF.toyTank))) {
              return 985;
            }
            // Option 2: pop our own set Toy Soldier/Tank if we have no WF sender!
            if (this.ownSetToysInSz(state).length > 0 && !this.hasInHand(state, WF.elzette) && !this.hasOnField(state, WF.astellar)) {
              return 840;
            }
            return -200;
          }
          return -200;
        }
        if (code === WF.toyTank && loc === MZ) {
          const hasTarget = this.ownGy(state).some(c => isMonster(c) && !isExtraMonster(c) && lvOf(c) <= 6 && c.code !== WF.toyTank) ||
                            this.ownHand(state).some(c => isMonster(c) && lvOf(c) <= 6);
          return hasTarget ? 885 : -180;
        }

        // Azamina / Sinful Spoils Engine (do BEFORE Witch Field's DARK ED lock!)
        if (code === WF.wanted) {
          if (loc === HAND || loc === SZ) return 980;
          if (loc === GY) return 860;
        }
        if (code === WF.deception) {
          if (loc === HAND) return 975;
          if (loc === SZ) {
            const hasFood = ownHand.some(isMonster) || ownMz.some(c => !PROTECTED_BOSSES.has(c.code));
            return hasFood && (this.countDeckRemaining(state, WF.hallowed) > 0 || this.countDeckRemaining(state, WF.elzetteAza) > 0) ? 970 : -180;
          }
        }
        if (code === WF.hallowed) {
          if (loc === HAND || loc === SZ) {
            return !this.mem.darkExtraLocked && (this.hasInExtra(state, WF.muRcielago) || this.hasInExtra(state, WF.iliasilvia)) ? 968 : -200;
          }
          if (loc === GY) {
            return !this.mem.darkExtraLocked && this.hallowedRecycleLive(state) ? 985 : -150;
          }
        }
        if (code === WF.azaminaDebt) {
          if (loc === HAND || loc === SZ) {
            return !this.mem.darkExtraLocked && (this.hasInExtra(state, WF.iliasilvia) || this.hasInExtra(state, WF.muRcielago) || this.hasInExtra(state, WF.solErysichthon)) ? 948 : -200;
          }
          if (loc === GY) return 890;
        }
        if (code === WF.diabellFilia) return 965;
        if (code === WF.diabellzeWhite && loc === HAND) {
          return this.countGoodStFodder(state) > 0 || ownSz.length > 0 || ownHand.some(isSpellOrTrap) ? 952 : -120;
        }
        if (code === WF.diabellstarVeng && (loc === HAND || loc === GY)) return 920;
        if (code === WF.diabellstarVeng && loc === MZ) {
          return oppBoard > 0 && (state.lp[0] ?? 8000) > 1000 ? 895 : -200;
        }

        // White Forest Field Spell (delay slightly if Azamina line is ready!)
        if (code === WF.terraforming) return 966;
        if (code === WF.witchField) {
          if (loc === HAND) {
            return this.shouldDelayWitchFieldForAzamina(state) ? 810 : 964;
          }
          if (loc === SZ) {
            // ③ Make a non-tuner WF monster into a Tuner if we have another non-tuner and no tuner!
            const hasTuner = ownMz.some(isTuner);
            const wfMonsters = ownMz.filter(c => WF_MAIN_MONSTERS.has(c.code));
            return !hasTuner && wfMonsters.length >= 1 && ownMz.length >= 2 ? 870 : -220;
          }
        }

        // Core White Forest Main Monsters & Spells (never send active Runick Fountain!)
        if (code === WF.elzette && loc === HAND) {
          return this.countSendableSt(state) > 0 ? 958 : -160;
        }
        if (code === WF.astellar && loc === MZ) {
          return this.countSendableSt(state) > 0 ? 956 : -160;
        }
        if (code === WF.tales && (loc === HAND || loc === SZ)) return 954;
        if (code === WF.elzetteAza && loc === HAND) return 946;
        if (code === WF.elzetteAza && loc === MZ) {
          // Fusion summon Ilia Silvia or Mu Rcielago!
          return !this.mem.darkExtraLocked && (this.hasInExtra(state, WF.iliasilvia) || this.hasInExtra(state, WF.muRcielago)) ? 912 : -220;
        }
        if (code === WF.rucia && loc === HAND) return 944;
        if (code === WF.rucia && loc === MZ) {
          return this.countGoodStFodder(state) > 0 && this.countSendableSt(state) > 0 ? 892 : -160;
        }
        if ((code === WF.silvy || code === WF.rucia) && loc === GY) {
          // Only return a WF Synchro from GY (or non-boss on field if needed)
          const wfSynchroInGy = this.ownGy(state).some(c => WF_SYNCHROS.has(c.code));
          return wfSynchroInGy ? 908 : -160;
        }
        if (code === WF.sinfulWf && (loc === HAND || loc === SZ)) {
          const hasHandBody = ownHand.some(c => isMonster(c) && ((raceOf(c) & (RACE_FIEND | RACE_ILLUSION | RACE_SPELLCASTER)) !== 0));
          return hasHandBody ? 888 : -150;
        }
        if (code === WF.scourge && (loc === HAND || loc === SZ)) {
          // Don't tribute our own Synchro on our own Main Phase! Save as S/T fodder or opponent-turn disruption.
          return -240;
        }
        if (code === WF.morrian && loc === GY) return 835;

        // Fiendsmith Engine
        if (code === WF.engraver && loc === HAND) return 942;
        if (code === WF.engraver && loc === GY) return 918;
        if (code === WF.requiem && loc === MZ) return 938;
        if ((code === WF.sequence && loc === MZ && effectOffset(code, ch.descriptionId ?? card.description ?? 0) === 0) ||
            code === WF.tract && loc === GY) return this.smithFusionLive(state, code) ? 947 : -160;
        if (code === WF.sequence && loc === GY) return ownMz.some(c => c.code === WF.lacrimaFusion || c.code === WF.engraver) ? 815 : -180;
        if (code === WF.tract && loc === HAND)
          return this.countDeckRemaining(state, WF.lurrie) > 0 || this.countDeckRemaining(state, WF.lacrimaCrimson) > 0 ? 936 : -180;
        if (code === WF.abao && loc === MZ) {
          if (oppBoard > 0 && ownHand.length > 0) return 850;
          if (this.ownGy(state).some(c => isMonster(c) && (attrOf(c) & (ATTR_LIGHT | ATTR_DARK)) !== 0) && ownHand.length > 0) return 795;
          return -180;
        }

        // Chicken Game (draw 1 BEFORE Runick Fountain!) & Metalfoes Fusion GY draw 1
        if (code === WF.chickenGame) {
          if (loc === HAND && !this.hasOnField(state, WF.runickFountain, SZ) && (state.lp[0] ?? 8000) > 1500) return 994;
          if (loc === SZ && (state.lp[0] ?? 8000) > 1500 && !this.mem.usedThisTurn.has(`${WF.chickenGame}:draw`)) return 993;
          return -200;
        }
        if (code === WF.metalfoesFusion && loc === GY) return 974;
        // Runick Engine (explicitly distinguish e1=spell effect vs e2=SS Runick monster via description & 0xf!)
        if (code === WF.runickFountain && loc === HAND) return 992;
        if (RUNICK_QUICK_PLAYS.has(code) && (loc === HAND || loc === SZ)) {
          const desc = ch.descriptionId ?? ch.card?.description ?? 0;
          const isSummon = (desc & 0xf) === 1;
          const hasFountain = this.hasOnField(state, WF.runickFountain, SZ);
          const fusionValue = this.bestRunickFusion(state);
          const fountainDrawUsed = this.mem.usedThisTurn.has(`${WF.runickFountain}:draw`);
          const gyRunicks = this.ownGy(state).filter(c => RUNICK_QUICK_PLAYS.has(c.code)).length;

          if (isSummon) {
            if (fusionValue < 835) return -250;
            const fodder = code === WF.runickSlumber || code === WF.runickSmiting || code === WF.runickDispelling ? 12 :
              code === WF.runickDestruction ? 6 : 0;
            return fusionValue + fodder - (code === WF.runickTip ? 65 : 0);
          }

          // e1: Spell effect on OWN turn
          if (code === WF.runickTip) return 975;
          if (code === WF.runickDestruction && oppSz.length > 0) return 908;
          if (code === WF.runickFlashing && oppMz.some(c => isFaceUp(c))) {
            // Fire on own turn if opponent has a threatening monster or we need Fountain draw
            const bigThreat = oppMz.some(c => isFaceUp(c) && publicFieldRemovalValue(this.toPublicCard(c)) >= 55);
            if (bigThreat || (!fountainDrawUsed && gyRunicks >= 2)) return 904;
            return hasFountain ? -180 : 880; // Hold for opponent's turn if Fountain is up!
          }
          if (code === WF.runickFreezing && oppMz.some(c => isFaceUp(c) && !c.disabled)) {
            const bigThreat = oppMz.some(c => isFaceUp(c) && !c.disabled && publicNegationTargetValue(this.toPublicCard(c)) >= 65);
            if (bigThreat) return 902;
            return hasFountain ? -180 : 870; // Hold for opponent's turn!
          }
          if (code === WF.runickSmiting && oppBoard >= 2) return 875;
          if (hasFountain && !fountainDrawUsed && gyRunicks >= 1) {
            if (code === WF.runickSmiting && oppBoard >= 1) return 860;
            // Only fire Slumber on own turn if we have our own monster to target (never shield opponent's monster before Flashing Fire!)
            if (code === WF.runickSlumber && ownMz.some(isFaceUp)) return 845;
          }
          return -200;
        }

        // Extra Deck Boss & Utility Ignition Effects
        if (code === WF.baronne && loc === MZ) {
          return oppBoard > 0 ? 928 : -220;
        }
        if (code === WF.doomedDragon && loc === MZ) {
          return this.doomEffectValue(state, effectOffset(code, ch.descriptionId ?? card.description ?? 0)) ? 922 : -200;
        }
        if (code === WF.coralDragon && loc === MZ) {
          return oppBoard > 0 && (this.countGoodStFodder(state) > 0 || ownHand.length >= 2) ? 882 : -180;
        }
        if (code === WF.utopiaDouble && loc === MZ) return 958;
        if (code === WF.tyPhon && loc === MZ) return !effectDisabled(card) && oppMz.length > 0 ? 916 : -200;
        if (code === WF.emeral && loc === MZ) return 865;
        if (code === WF.accesscode && loc === MZ) return oppBoard > 0 ? 932 : -220;
        if (code === WF.selene && loc === MZ) return 880;
        if (code === WF.lyna && loc === MZ) return 875;

        // Generic Spells
        if (code === WF.prosperity) return 962;
        if (code === WF.talents) return 924;
        if (code === WF.thrust) return 920;
        if (code === WF.cosmicCyclone && oppSz.length > 0 && (state.lp[0] ?? 8000) > 1500) return 845;
        if (code === WF.droplet && oppMz.some(c => isFaceUp(c) && !c.disabled) && this.countGoodStFodder(state) > 0) return 835;
        if (code === WF.imperm && loc === HAND && oppMz.some(c => isFaceUp(c) && !c.disabled && publicMonsterTargetable(this.toPublicCard(c)))) return 770;
        if (code === WF.called && loc === HAND && this.oppGy(state).some(c => isMonster(c) && publicGraveRemovalValue(this.toPublicCard(c)) >= 75)) return 640;

        // Hold opponent-turn quick effects!
        if (code === WF.iliasilvia || code === WF.ipMasq || code === WF.spLittleKnight || code === WF.diabell || code === WF.poplarSynchro) {
          return -260;
        }
        return -120;
      }

      return -300;
    };

    const best = ranked(choices, ch => {
      const score = baseScore(ch);
      if (!ch.card || score <= 0) return score;
      const c = this.detail(state, ch.card);
      const action = ch.value & 7;
      const effect = effectOffset(c.code, ch.descriptionId ?? c.description ?? 0);
      if (action === 0) return this.taxAdjusted(state, score, this.mem.drawLocked ? 0 : this.mem.enemyTaxes.get(WF.purulia) ?? 0);
      if (action === 1) return this.taxAdjusted(state, score, this.summonTax(c.location),
        PROTECTED_BOSSES.has(c.code) || c.code === WF.bagooska || c.code === WF.silvera || c.code === WF.utopiaDouble);
      if (action !== 5) return score;
      if (c.code === WF.hallowed && c.location !== GY || c.code === WF.sequence && effect === 0 && c.location === MZ ||
          c.code === WF.tract && c.location === GY)
        return this.taxAdjusted(state, score, this.summonTax(EXTRA), c.code === WF.hallowed);
      if (RUNICK_QUICK_PLAYS.has(c.code) && effect === 1)
        return this.taxAdjusted(state, score, this.summonTax(EXTRA), !this.hasOnField(state, WF.runickFountain, SZ));
      if (c.code === WF.requiem && c.location === MZ || c.code === WF.astellar && c.location === MZ ||
          c.code === WF.toyBox && c.location === SZ && effect === 0)
        return this.taxAdjusted(state, score, this.summonTax(DECK) + this.summonTax(EXTRA));
      if (c.code === WF.engraver && c.location === GY || c.code === WF.rucia && c.location === GY || c.code === WF.silvy && c.location === GY)
        return this.taxAdjusted(state, score, this.summonTax(GY) + this.summonTax(EXTRA));
      if (c.code === WF.elzette || c.code === WF.elzetteAza || c.code === WF.rucia && c.location === HAND)
        return this.taxAdjusted(state, score, this.summonTax(HAND) + this.summonTax(EXTRA));
      return score;
    })[0];
    if (best && best.score > 0) {
      if (best.item.card) {
        this.mem.lastActionCode = best.item.card.code;
        this.mem.lastActionDesc = best.item.descriptionId ?? best.item.card.description ?? 0;
        if (best.item.card.code === WF.chickenGame && (best.item.value & 0x7) === 5 && best.item.card.location === SZ) {
          this.mem.usedThisTurn.add(`${WF.chickenGame}:draw`);
        }
      }
      return { answer: { value: best.item.value }, reason: `idle:${best.item.card?.code ?? best.item.value}` };
    }

    // Enter Battle Phase if we can deal damage or beat an opponent monster
    if (bpChoice && this.canAttackThisTurn(state)) {
      const canBeatSomething = ownMz.some(a =>
        isFaceUp(a) && !isDefense(a) && atkOf(a) > 0 &&
        (!oppMz.length ? !this.mem.directAttackLocked && !this.utopiaDirectLocked(a) :
          oppMz.some(d => this.battleValue(state, a, d) > 0))
      );
      if (canBeatSomething || this.bestBattleDamage(state, this.readyAttackers(state), oppMz, true) > 0) {
        return { answer: { value: bpChoice.value }, reason: 'idle:enter-battle' };
      }
    }

    if (epChoice) return { answer: { value: epChoice.value }, reason: 'idle:end-phase' };
    return { answer: { value: choices[choices.length - 1].value }, reason: 'idle:fallback' };
  }

  // --- BATTLE COMMAND ---

  private decideBattle(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    const oppMz = this.oppMz(state);
    const attackChoices = choices.filter(c => (c.value & 0x7) === 1 && c.card);
    const activateChoices = choices.filter(c => (c.value & 0x7) === 0 && c.card);

    for (const act of activateChoices) {
      const code = act.card!.code;
      const description = act.descriptionId ?? act.card?.description ?? 0;
      if (code === WF.doomedDragon && this.doomEffectValue(state, effectOffset(code, description))) {
        this.mem.lastActionCode = code;
        this.mem.lastActionDesc = description;
        return { answer: { value: act.value }, reason: `battle:activate:${code}` };
      }
    }

    if (attackChoices.length > 0) {
      const sorted = ranked(attackChoices, ch => {
        const c = this.detail(state, ch.card!);
        const atk = atkOf(c);
        if (c.direct || !oppMz.length) return atk > 0 && !this.mem.directAttackLocked &&
          !this.utopiaDirectLocked(c) ? 1000 + atk : -500;
        if (this.utopiaCanDouble(state, c)) {
          const damage = Math.max(0, ...oppMz.map(o => this.utopiaDamage(state, c, o)));
          const ready = this.readyAttackers(state);
          if (damage > 0 && this.bestBattleDamage(state, ready, oppMz, true) >= state.lp[1]) return 2200;
          if (damage > 0) return 500 + damage / 20;
        }
        const bestTarget = Math.max(-1000, ...oppMz.map(o => this.battleValue(state, c, o)));
        if (bestTarget <= 0) return -500;
        return 500 + bestTarget * 10 - Math.floor(atk / 100);
      });
      if (sorted[0] && sorted[0].score > 0) {
        this.mem.lastActionCode = sorted[0].item.card!.code;
        this.mem.attacker = this.detail(state, sorted[0].item.card!);
        this.mem.attackTarget = undefined;
        return { answer: { value: sorted[0].item.value }, reason: `battle:atk:${sorted[0].item.card!.code}` };
      }
    }

    const m2 = choices.find(c => c.value === 2);
    if (m2) return { answer: { value: m2.value }, reason: 'battle:to-m2' };
    const ep = choices.find(c => c.value === 3);
    if (ep) return { answer: { value: ep.value }, reason: 'battle:to-ep' };
    return { answer: { value: choices[choices.length - 1]?.value ?? 3 }, reason: 'battle:fallback' };
  }

  // --- CHAIN RESPONSE ---

  private decideChain(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    const passChoice = choices.find(c => c.value === -1);
    const actionable = choices.filter(c => c.value >= 0 && c.card);
    if (actionable.length === 0) {
      return passChoice ? { answer: { value: -1 }, reason: 'chain:pass-empty' } : { answer: { cancel: true }, reason: 'chain:cancel-empty' };
    }

    const topOpp = this.mem.topOpponentChain();
    const frame = this.buildUtilityFrame(state);
    const oppEffect: PublicEffect | undefined = topOpp ? this.toPublicEffect(topOpp) : undefined;
    const assessment = oppEffect ? assessPublicEffect(oppEffect) : undefined;
    const alreadyNegated = topOpp ? this.mem.alreadyCountered(topOpp.index) : false;
    const directOppTop = this.mem.chain.length > 0 && this.mem.chain[this.mem.chain.length - 1].controller === 1;
    const ownMz = this.ownMz(state);
    const oppMz = this.oppMz(state);
    const oppSz = this.oppSz(state);

    const scoreChain = (ch: Choice): number => {
      const card = this.detail(state, ch.card!);
      const code = card.code;
      const loc = card.location;

      const effect = effectOffset(code, ch.descriptionId ?? card.description ?? 0);
      if (loc === SZ && this.mem.impermColumns.has(card.sequence)) return -240;
      // 1. Mandatory / Free Advantage Triggers (GY / Field / Hand triggers)
      if (code === WF.silvy && loc === MZ) return 1100;
      if (code === WF.rciela && loc === MZ) return 1095;
      if (code === WF.silvera && loc === MZ) return oppMz.some(isFaceUp) ? 1090 : -100;
      if (code === WF.poplarSynchro && loc === MZ && this.ownGy(state).filter(c => WF_MAIN_MONSTERS.has(c.code)).length >= 1) return 1085;
      if (code === WF.elzetteAza && loc === GY) return 1082;
      if (code === WF.astellar && loc === GY) return this.astellarReviveScore(state, card);
      if (code === WF.elzette && loc === GY) return 1078;
      if (code === WF.diabell && loc === MZ && state.turnPlayer === 0 && this.mem.chain.length === 0) return 1076;
      if (code === WF.diabellzeWhite && loc === MZ) return 1074;
      if (code === WF.diabellCurse && loc === GY) return 1072;
      if (code === WF.diabellstar && loc === MZ) return 1070;
      if (code === WF.muRcielago && loc === MZ) return 1068;
      if (code === WF.solErysichthon && (loc === MZ || loc === GY)) return 1066;
      if (code === WF.guardianChimera && loc === MZ) return 1065;
      if (code === WF.chaosAngel && loc === MZ && oppMz.length + oppSz.length > 0) return 1064;
      if (code === WF.chengying && loc === MZ && (oppMz.length + oppSz.length > 0 || this.oppGy(state).length > 0)) return 1062;
      if (code === WF.lacrimaCrimson && loc === MZ) return 1060;
      if (code === WF.lacrimaFusion && (loc === MZ || loc === GY)) return 1058;
      if (code === WF.hugin && loc === MZ && this.countDeckRemaining(state, WF.runickFountain) > 0 && this.ownHand(state).length > 0) return 1056;
      if (code === WF.geri && loc === MZ) return 1054;
      if (code === WF.runickFountain && loc === SZ) {
        this.mem.usedThisTurn.add(`${WF.runickFountain}:draw`);
        return 1052;
      }
      if (code === WF.coralDragon && loc === GY) return 1050;
      if (code === WF.triEdge && loc === MZ) return 1048;
      if (code === WF.accesscode && loc === MZ) return 1046;
      if (code === WF.selene && loc === MZ && this.mem.chain.length === 0) return 1044;
      if (TOY_MONSTERS.has(code) && (loc === GY || loc === MZ)) return 1042;
      if (WF_RESETTING_ST.has(code) && loc === GY && this.ownSz(state).length < 5) return 1040;
      if (code === WF.deception && loc === GY && this.ownSz(state).length < 5) return 1038;
      if (code === WF.diabellFilia && loc === BANISHED) return 1035;

      // Utopia Double OTK: negate own Utopia's attack & chain Double or Nothing!
      if (code === WF.utopia && loc === MZ && state.turnPlayer === 0 && this.hasInHand(state, WF.doubleOrNothing) && atkOf(card) >= 5000) {
        const target = this.mem.attackTarget;
        const opponent = this.mem.attacker?.code === WF.utopia && target &&
          oppMz.find(c => c.controller === target.controller && c.location === target.location && c.sequence === target.sequence);
        return !this.mem.utopiaRevivedAttack && (opponent ? this.utopiaDamage(state, card, opponent) > 0 :
          oppMz.some(c => this.utopiaDamage(state, card, c) > 0)) ? 1120 : -240;
      }
      if (code === WF.doubleOrNothing && state.turnPlayer === 0) return 1130;

      // 2. Shared Handtraps (Maxx C / Fuwalos / Purulia / Ash / Veiler / Imperm / Belle / Nibiru)
      const uc = this.toUtilityCard(card);
      if (isDrawTax(code) || code === DRAW_HAND_TRAPS.droll) {
        if (code === WF.maxx) return state.turnPlayer === 1 && !this.mem.drawLocked &&
          (state.phase <= PHASE_MAIN1 || oppEffect && directOppTop && publicEffectSpecialSummons(oppEffect)) ? 950 : -200;
        if (state.phase > PHASE_MAIN1 && code !== DRAW_HAND_TRAPS.droll) return -200;
        const responding = code !== DRAW_HAND_TRAPS.droll && directOppTop && oppEffect && publicEffectSpecialSummons(oppEffect);
        const score = drawHandTrapScore(uc, responding ? { ...frame, phase: PHASE_BATTLE_START, chains: [oppEffect] } : frame, {
          drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.ownTax,
          opponentDrawTaxActive: this.mem.enemyTaxes.size > 0, canContinueWithoutSearch: false,
        });
        return (score ?? 0) > 0 ? 760 + score! : -200;
      }
      if (code === WF.ashBlossom) {
        if (state.turnPlayer === 0 && topOpp && !alreadyNegated && directOppTop &&
            (topOpp.code === WF.maxx || topOpp.code === WF.fuwalos || topOpp.code === WF.purulia)) {
          return 960;
        }
        if (!topOpp || alreadyNegated || !directOppTop) return -300;
        if (oppEffect && publicActivationNegationProtected(oppEffect)) return -300;
        const s = standardHandTrapScore(uc, frame, {
          stopDraw: () => true,
          protectBoard: ownMz.some(c => BOSS_NEGATES.has(c.code)),
          preserveLightRoute: false,
          priorityFieldTargets: new Set<number>(),
          minimumAshThreat: 50,
        });
        if (s !== undefined && s > 0) return 860 + s;
        if (assessment && assessment.priority >= 60) return 800 + assessment.priority;
        return -150;
      }
      if (code === WF.belle) {
        if (!topOpp || alreadyNegated || !directOppTop) return -300;
        if (oppEffect && publicActivationNegationProtected(oppEffect)) return -300;
        const s = additionalHandTrapScore(uc, frame);
        if (s !== undefined && s > 0) return 840 + s;
        if (assessment && assessment.priority >= 60) return 800 + assessment.priority;
        return -150;
      }
      if (code === WF.veiler || code === WF.imperm) {
        if (state.turnPlayer === 0 && !topOpp) return -300;
        if (topOpp && !alreadyNegated) {
          const s = code === WF.imperm
            ? standardHandTrapScore(uc, frame, {
                stopDraw: () => true,
                protectBoard: ownMz.some(c => BOSS_NEGATES.has(c.code)),
                preserveLightRoute: false,
                priorityFieldTargets: new Set<number>(),
                minimumAshThreat: 50,
              })
            : additionalHandTrapScore(uc, frame);
          if (s !== undefined && s > 0) return 840 + s;
        }
        if (state.turnPlayer === 1 && !topOpp) {
          const bestOpp = oppMz.reduce((m, c) => Math.max(m, c.disabled ? 0 : publicNegationTargetValue(this.toPublicCard(c))), 0);
          if (bestOpp >= 65) return 760 + bestOpp;
        }
        return -180;
      }
      if (code === WF.nibiru) {
        // The native offer already includes Normal Summons and simultaneous summons.
        if (state.phase !== PHASE_MAIN1 && state.phase !== PHASE_MAIN2) return -300;
        const score = standardHandTrapScore(uc, frame, {
          stopDraw: () => false, protectBoard: true, preserveLightRoute: false, priorityFieldTargets: BOSS_NEGATES,
        });
        return score !== undefined && score > 0 ? 915 : -300;
      }
      if (code === WF.called) return !alreadyNegated && this.calledTarget(state, card) ? 925 : -200;
      if (code === WF.crossout) {
        if (topOpp && !alreadyNegated && this.countDeckRemaining(state, topOpp.code) > 0 &&
            (HANDTRAPS.has(topOpp.code) || (assessment && assessment.priority >= 70))) {
          return 930;
        }
        return -250;
      }

      if (code === WF.baronne && effect === 2) return this.baronneTagOut(state, card) ? 900 : -200;
      // 3. Omni-Negates & Monster Negates (Ilia Silvia / Baronne / Apollousa)
      if (code === WF.iliasilvia || code === WF.baronne || code === WF.apollousa) {
        if (!topOpp || alreadyNegated || !directOppTop) return -300;
        if (oppEffect && publicActivationNegationProtected(oppEffect)) return -300;
        if (oppEffect && (publicEffectClearsBoard(oppEffect) || publicEffectClearsBackrow(oppEffect))) return 970;
        const pref = code === WF.apollousa ? 25 : (code === WF.iliasilvia ? 15 : 10);
        if (state.turnPlayer === 0 && (HANDTRAPS.has(topOpp.code) || (assessment && assessment.priority >= 40))) {
          return 940 + pref;
        }
        if (assessment && assessment.priority >= 50) {
          return 890 + assessment.priority + pref;
        }
        if (state.turnPlayer === 1 && oppEffect) return 835 + pref;
        return -100;
      }

      // 4. White Forest Opponent-Turn Interruptions (Diabell -> Silvera! Woes -> Silvera! Diabellstar Veng! Doomed Dragon! Morrian! Scourge!)
      if (code === WF.diabell && loc === MZ && state.turnPlayer === 1) {
        // Opponent activated an effect -> send S/T to summon Silvera (Book of Eclipse!) when opp has >= 1 face-up monster!
        if (oppMz.some(isFaceUp) && this.hasInExtra(state, WF.silvera)) {
          return 955;
        }
        if (this.hasInExtra(state, WF.poplarSynchro) && this.ownGy(state).filter(c => WF_MAIN_MONSTERS.has(c.code)).length >= 2) {
          return 820;
        }
        return -150;
      }
      if (code === WF.woes && loc === SZ && state.turnPlayer === 1) {
        const ceiling = Math.max(0, ...this.woesRecruitPool(state).map(c => this.woesSummonValue(state, c)));
        if (ceiling >= 200) return 950;
        if (ceiling > 0 && state.phase === 512) return 835;
        return -120;
      }
      if (code === WF.diabellstarVeng && loc === MZ && state.turnPlayer === 1) {
        if (oppMz.length + oppSz.length > 0 && (state.lp[0] ?? 8000) > 1000) return 925;
        return -180;
      }
      if (code === WF.diabellCurse && loc === SZ && state.turnPlayer === 1) {
        if (oppMz.filter(isFaceUp).length + oppSz.filter(isFaceUp).length >= 2) return 945;
        return -150;
      }
      if (code === WF.doomedDragon && loc === MZ && state.turnPlayer === 1) {
        if (this.doomEffectValue(state, effect)) return 910;
        return -180;
      }
      if (code === WF.morrian && loc === SZ && state.turnPlayer === 1) {
        if (oppMz.some(c => isFaceUp(c) && publicMonsterTargetable(this.toPublicCard(c)))) return 890;
        return -180;
      }
      if (code === WF.scourge && loc === SZ && state.turnPlayer === 1) {
        const targets = [...oppMz, ...oppSz].filter(c => isFaceUp(c) && !c.disabled && publicMonsterTargetable(this.toPublicCard(c)));
        const worthwhile = targets.some(c => publicNegationTargetValue(this.toPublicCard(c)) >= 60 ||
          topOpp?.location === c.location && topOpp.sequence === c.sequence && !alreadyNegated);
        const cost = ownMz.some(c => (typeOf(c) & TYPE_SYNCHRO) !== 0 && !PROTECTED_BOSSES.has(c.code)) ||
          ownMz.some(c => (typeOf(c) & TYPE_SYNCHRO) !== 0 && topOpp?.targets?.some(t =>
            t.controller === 0 && t.location === MZ && t.sequence === c.sequence) &&
            this.ownGy(state).some(x => raceOf(x) & RACE_ILLUSION));
        if (worthwhile && cost) return 900;
        return -200;
      }
      if (code === WF.droplet && loc === SZ && state.turnPlayer === 1) {
        if (oppMz.some(c => isFaceUp(c) && !c.disabled) && (this.countGoodStFodder(state) > 0 || this.ownHand(state).length >= 1)) return 885;
        return -200;
      }
      if (code === WF.blackGoat && state.turnPlayer === 1) {
        if (topOpp || oppMz.length > 0) return 820;
        return -180;
      }
      if (code === WF.spLittleKnight && loc === MZ && effect === 1)
        return this.spCanDodge(state) ? 870 : -180;
      if (code === WF.ipMasq && loc === MZ && state.turnPlayer === 1) {
        if (ownMz.filter(c => !BOSS_NEGATES.has(c.code)).length >= 2 && (this.hasInExtra(state, WF.spLittleKnight) || this.hasInExtra(state, WF.apollousa))) {
          return 865;
        }
        return -180;
      }
      if (code === WF.poplarSynchro && loc === MZ && state.turnPlayer === 1) {
        if (oppMz.length >= 1 && (this.hasInExtra(state, WF.silvera) || this.hasInExtra(state, WF.diabell) || this.hasInExtra(state, WF.baronne))) {
          return 905;
        }
        return -150;
      }
      if (code === WF.desertLocusts && loc === MZ && state.turnPlayer === 1) {
        return oppMz.length >= 1 ? 875 : -150;
      }
      if (code === WF.lacrimaCrimson && loc === GY && state.turnPlayer === 1) {
        return 855;
      }
      if (code === WF.abao && loc === MZ && state.turnPlayer === 1) {
        return oppMz.length + oppSz.length > 0 && this.ownHand(state).length > 0 ? 870 : -180;
      }
      if (code === WF.toyBox && loc === SZ && state.turnPlayer === 1) {
        // Attack declaration pop!
        return 920;
      }
      if (code === WF.cosmicCyclone && state.turnPlayer === 1 && oppSz.length > 0 && (state.lp[0] ?? 8000) > 1500) {
        return 840;
      }

      // 4b. OCG Floodgates (Skill Drain / TCBOO / Gozen Match / Rivalry of Warlords)
      if (FLOODGATES.has(code) && loc === SZ && state.turnPlayer === 1) {
        if (code === WF.skillDrain) {
          return (state.lp[0] ?? 8000) > 1000 && this.fieldLockValue(state, false) > 0 ? 950 : -150;
        }
        // TCBOO / Gozen / Rivalry: flip early in opponent's turn to lock their summons!
        if (oppMz.length >= 1 || topOpp || state.phase === PHASE_MAIN1) return 952;
        return -150;
      }

      // 5. Runick Opponent-Turn Quick-Plays (explicitly distinguish e1=spell disruption vs e2=SS Hugin shield!)
      if (RUNICK_QUICK_PLAYS.has(code) && state.turnPlayer === 1) {
        const desc = ch.descriptionId ?? ch.card?.description ?? 0;
        const isSummon = (desc & 0xf) === 1;
        if (isSummon) {
          const protect = !!oppEffect && (publicEffectClearsBackrow(oppEffect) || publicEffectClearsBoard(oppEffect)) &&
            this.hasOnField(state, WF.runickFountain, SZ);
          const fusionValue = this.bestRunickFusion(state, protect);
          if (protect && this.hasInExtra(state, WF.hugin) && fusionValue >= 1200) return 970;
          if (fusionValue >= 1100 && !oppEffect) return 918;
          if (fusionValue >= 900 && state.phase === 512) return 895;
          if (fusionValue > 0 && (state.phase & 0xf8) && ownMz.length === 0 &&
              oppMz.some(c => isFaceUp(c) && !isDefense(c))) return 870;
          return -220;
        }
        // e1: Opponent-turn spell disruptions (also trigger Fountain draw 3!)
        if (code === WF.runickFreezing && oppMz.some(c => isFaceUp(c) && !c.disabled)) return 935;
        if (code === WF.runickFlashing && oppMz.some(c => isFaceUp(c))) return 925;
        if (code === WF.runickDestruction && oppSz.length > 0) return 915;
        if (code === WF.runickDispelling) return 910;
        if (code === WF.runickTip) return 890;
        if (code === WF.runickSlumber) {
          if (state.phase & 0xf8) {
            return [...ownMz, ...oppMz].some(c => this.slumberValue(state, c) > 0) ? 905 : -180;
          }
          if (ownMz.some(isFaceUp) && !this.mem.usedThisTurn.has(`${WF.runickFountain}:draw`) &&
              this.hasOnField(state, WF.runickFountain, SZ)) {
            return 850;
          }
          return -180;
        }
        if (code === WF.runickSmiting && oppMz.length + oppSz.length >= 2) return 855;
        return -180;
      }

      // 6. Silvy / Rucia GY quick revive on opponent turn (e.g. if we have Woes or Synchro play)
      if ((code === WF.silvy || code === WF.rucia) && loc === GY && state.turnPlayer === 1) {
        return this.ownGy(state).some(c => WF_SYNCHROS.has(c.code)) && ownMz.length < 4 ? 760 : -200;
      }

      return -200;
    };

    const sorted = ranked(actionable, ch => scoreChain(ch));
    if (sorted[0] && (sorted[0].score > 0 || prompt.forced)) {
      const pick = sorted[0].item;
      this.mem.lastActionCode = pick.card!.code;
      const nested = pick.card!.description;
      this.mem.lastActionDesc = pick.descriptionId ?? (typeof nested === 'number' ? nested : 0);
      if (pick.card!.code === WF.called) this.mem.calledTarget = this.calledTarget(state, pick.card!);
      if (pick.card!.code === WF.spLittleKnight) this.mem.spFirst = undefined;
      return { answer: { value: pick.value }, reason: `chain:${sorted[0].score <= 0 ? 'forced:' : ''}${pick.card!.code}` };
    }
    if (passChoice) return { answer: { value: -1 }, reason: 'chain:pass' };
    return { answer: { cancel: true }, reason: 'chain:cancel' };
  }

  // --- SELECT CARD / TRIBUTE ---

  private decideSelectCard(state: State, prompt: Prompt): Decision {
    const cards = (prompt.cards ?? []).map(c => this.detail(state, c));
    if (cards.length === 0) return { answer: { cancel: true }, reason: 'select:empty' };
    const min = Math.max(1, prompt.min ?? 1);
    const max = Math.max(min, prompt.max ?? min);
    const hint = typeof prompt.hint === 'number' ? prompt.hint : 0;
    const active = this.mem.activeChain();
    const ownChain = active?.controller === 0 && (this.mem.resolvingIndex > 0 ||
      !this.mem.lastActionCode || active.code === this.mem.lastActionCode) ? active : undefined;
    const ctxCode = ownChain?.code || resolvePromptCardCode(prompt) || this.mem.lastActionCode;
    const ctxEffect = effectOffset(ctxCode, prompt.description ?? prompt.card?.description ??
      (active?.code === ctxCode ? active.description : this.mem.lastActionDesc));
    if (prompt.opcode === MSG_SELECT_CARD && this.mem.attacker &&
        (hint === HINT_SELECTMSG_ATTACKTARGET || !hint) &&
        isBattleAttackTargetPrompt(state.turnPlayer === 0, !!(state.phase & 0xf8), this.mem.chain.length, min, max, cards)) {
      const attacker = this.detail(state, this.mem.attacker);
      const doubled = this.utopiaCanDouble(state, attacker);
      const target = ranked(cards, c => {
        const damage = doubled ? this.utopiaDamage(state, attacker, c) : 0;
        return damage > 0 ? 500 + damage / 10 : this.battleValue(state, attacker, c);
      })[0];
      if (target.score <= 0 && prompt.cancelable) return { answer: { cancel: true }, reason: 'select:avoid-unsafe-attack' };
      this.mem.attackTarget = target.item;
      return { answer: { indices: [target.index] }, reason: 'select:attack-target' };
    }
    if ((ctxCode === WF.spLittleKnight || ctxCode === WF.doomedDragon) && ctxEffect === 0 &&
        expandFieldFirstSelection(prompt, hint) && cards.every(c => c.controller === 0) &&
        this.oppGy(state).some(c => ctxCode === WF.spLittleKnight || isMonster(c)))
      return { answer: { cancel: true }, reason: 'select:expand-to-opposing-graveyard' };

    // Track Witch Field search lock!
    if (ctxCode === WF.witchField && hint === HINT_SELECTMSG_ATOHAND) {
      this.mem.darkExtraLocked = true;
    }

    const scoreCard = (c: Card): number => {
      const code = c.code;
      const loc = c.location;
      const own = c.controller === 0;

      // Context-specific searches / sends / summons
      if (ctxCode === WF.called && !own && loc === GY && this.mem.calledTarget) {
        const target = this.mem.calledTarget;
        return c.code === target.code && (!target.instance || c.sequence === target.instance.sequence) ? 2400 : 0;
      }
      if (ctxCode === WF.spLittleKnight && ctxEffect === 0 && (hint === HINT_SELECTMSG_REMOVE || hint === 575)) {
        return own ? -1000 : 1000 + (loc === GY ? publicGraveRemovalValue(this.toPublicCard(c)) :
          publicFieldRemovalValue(this.toPublicCard(c), undefined, { mode: 'banish' }));
      }
      if (ctxCode === WF.spLittleKnight && ctxEffect === 1 && loc === MZ)
        return this.spTemporaryValue(state, c, this.mem.spFirst);
      if (ctxCode === WF.baronne && ctxEffect === 2) return this.baronneReviveValue(state, c);
      if (ctxCode === WF.witchField && loc === DECK) {
        if (!this.hasInHand(state, WF.elzette) && code === WF.elzette) return 990;
        if (!this.hasInHand(state, WF.silvy) && code === WF.silvy) return 980;
        if (!this.hasInHand(state, WF.astellar) && code === WF.astellar) return 970;
        if (!this.hasInHand(state, WF.elzetteAza) && code === WF.elzetteAza) return 960;
        if (code === WF.rucia) return 940;
        if (code === WF.diabellzeWhite) return 930;
        return 600;
      }
      if (ctxCode === WF.tales && loc === DECK) {
        // Prioritize hand-SS extenders (Elzette / Elzette Azamina / Rucia) instead of a 2nd Silvy stuck in hand!
        if (!this.hasInHand(state, WF.elzette) && !this.mem.usedThisTurn.has(`${WF.elzette}:${HAND}`) && code === WF.elzette) return 995;
        if (!this.hasInHand(state, WF.elzetteAza) && !this.mem.usedThisTurn.has(`${WF.elzetteAza}:${HAND}`) && code === WF.elzetteAza) return 990;
        if (!this.hasInHand(state, WF.rucia) && !this.mem.usedThisTurn.has(`${WF.rucia}:${HAND}`) && code === WF.rucia) return 980;
        if (!this.hasInHand(state, WF.diabellzeWhite) && !this.mem.usedThisTurn.has(`${WF.diabellzeWhite}:${HAND}`) && code === WF.diabellzeWhite) return 970;
        if (!this.hasInHand(state, WF.silvy) && !this.hasOnField(state, WF.silvy) && code === WF.silvy) return 960;
        if (code === WF.astellar) return 940;
        return 600;
      }
      if (ctxCode === WF.silvy && loc === DECK) {
        if (!this.hasInHand(state, WF.tales) && code === WF.tales) return 990;
        if (!this.hasInHand(state, WF.woes) && code === WF.woes) return 970;
        if (!this.hasInHand(state, WF.sinfulWf) && code === WF.sinfulWf) return 960;
        if (!this.hasInHand(state, WF.scourge) && code === WF.scourge) return 940;
        return 600;
      }
      if (ctxCode === WF.elzette && loc === DECK) {
        if (!this.hasInHand(state, WF.silvy) && code === WF.silvy) return 990;
        if (!this.hasInHand(state, WF.elzetteAza) && code === WF.elzetteAza) return 975;
        if (!this.hasInHand(state, WF.rucia) && code === WF.rucia) return 965;
        if (!this.hasInHand(state, WF.astellar) && code === WF.astellar) return 955;
        if (code === WF.diabellzeWhite) return 940;
        return 600;
      }
      if (ctxCode === WF.astellar && loc === DECK) {
        if (code === WF.silvy) return 990;
        if (code === WF.rucia) return 970;
        return 600;
      }
      if (ctxCode === WF.rciela && loc === DECK) {
        // Search Lv2 extender (Elzette / Elzette Azamina) first if we haven't made Diabell yet!
        if (!this.hasOnField(state, WF.diabell) && !this.hasInHand(state, WF.elzette) && !this.mem.usedThisTurn.has(`${WF.elzette}:${HAND}`) && code === WF.elzette) return 995;
        if (!this.hasInHand(state, WF.elzetteAza) && !this.mem.usedThisTurn.has(`${WF.elzetteAza}:${HAND}`) && code === WF.elzetteAza) return 990;
        if (!this.hasInHand(state, WF.woes) && code === WF.woes) return 985;
        if (!this.hasInHand(state, WF.tales) && code === WF.tales) return 980;
        if (!this.hasInHand(state, WF.witchField) && !this.hasOnField(state, WF.witchField, SZ) && code === WF.witchField) return 975;
        if (!this.hasInHand(state, WF.rucia) && code === WF.rucia) return 965;
        if (code === WF.veiler) return 920;
        return 700;
      }
      if (ctxCode === WF.elzetteAza && loc === DECK) {
        if (!this.hasInHand(state, WF.deception) && !this.hasOnField(state, WF.deception, SZ) && code === WF.deception) return 990;
        if (code === WF.wanted) return 975;
        if (code === WF.sinfulWf) return 965;
        if (code === WF.morrian) return 950;
        return 700;
      }
      if (ctxCode === WF.diabellstar && loc === DECK) {
        if (this.hasAzamina && !this.hasOnField(state, WF.deception, SZ) && !this.hasInHand(state, WF.deception) && code === WF.deception) return 990;
        if (code === WF.wanted) return 975;
        if (code === WF.morrian) return 960;
        if (code === WF.sinfulWf) return 950;
        return 700;
      }
      if (ctxCode === WF.diabellzeWhite && loc === DECK) {
        // Foolish Diabell Curse -> triggers search of Diabell Filia!
        if (code === WF.diabellCurse) return 995;
        if (code === WF.morrian) return 970;
        if (code === WF.wanted) return 950;
        return 700;
      }
      if (ctxCode === WF.deception && loc === DECK) {
        if (!this.hasInHand(state, WF.hallowed) && code === WF.hallowed) return 995;
        if (code === WF.elzetteAza) return 970;
        if (code === WF.azaminaDebt) return 960;
        return 700;
      }
      if ((ctxCode === WF.hallowed || ctxCode === WF.azaminaDebt) && loc === EXTRA) {
        // First summon Mu Rcielago to search, unless we already used Mu Rcielago or only want Ilia Silvia omni-negate!
        if (code === WF.muRcielago && !this.mem.usedThisTurn.has(`${WF.muRcielago}:${MZ}`) &&
            !this.mem.usedThisTurn.has(`${WF.hallowed}:${GY}`) && this.hasInExtra(state, WF.iliasilvia)) {
          return 995;
        }
        if (code === WF.iliasilvia) return 990;
        if (code === WF.solErysichthon && this.oppMz(state).length + this.oppSz(state).length > 0) return 970;
        return 800;
      }
      if (ctxCode === WF.muRcielago && loc === DECK) {
        // MUST prioritize Sinful Spoils fodder so recycled Hallowed Azamina immediately summons Ilia Silvia (omni-negate)!
        if (!this.hasInHand(state, WF.morrian) && code === WF.morrian) return 995;
        if (!this.hasInHand(state, WF.wanted) && code === WF.wanted) return 990;
        if (!this.hasInHand(state, WF.sinfulWf) && code === WF.sinfulWf) return 985;
        if (!this.hasInHand(state, WF.deception) && code === WF.deception) return 980;
        if (!this.hasInHand(state, WF.azaminaDebt) && code === WF.azaminaDebt) return 950;
        return 700;
      }
      if (ctxCode === WF.diabell && loc === EXTRA) {
        // Diabell quick SS Lv7-or-lower Synchro Tuner: Silvera on opponent's turn!
        if (code === WF.silvera && this.oppMz(state).some(isFaceUp)) return 995;
        if (code === WF.poplarSynchro) return 960;
        if (code === WF.rciela) return 950;
        if (code === WF.desertLocusts) return 940;
        return 700;
      }
      if (ctxCode === WF.diabell && loc === GY && hint === HINT_SELECTMSG_ATOHAND) {
        if (code === WF.droplet || code === WF.called || code === WF.runickFountain) return 980;
        if (code === WF.woes || code === WF.hallowed || code === WF.deception || code === WF.tales) return 960;
        return 750;
      }
      if (ctxCode === WF.woes && loc === EXTRA) {
        if (code === WF.silvera && this.oppMz(state).some(x => isFaceUp(x) && !(typeOf(x) & TYPE_LINK))) return 1250;
        if (code === WF.diabell) return 1100;
        return code === WF.rciela ? 1050 : 1000;
      }
      if (ctxCode === WF.woes && (loc === DECK || loc === HAND)) {
        const synchro = this.woesSummonValue(state, c) * 3;
        if (code === WF.silvy) return 990 + synchro;
        if (code === WF.rucia) return 970 + synchro;
        if (code === WF.astellar) return 960 + synchro;
        if (code === WF.elzette) return 950 + synchro;
        return 700;
      }
      if (ctxCode === WF.toySoldier && loc === DECK) {
        if (this.hasOnField(state, WF.toyBox, SZ)) {
          if (code === WF.silvy) return 995;
          if (code === WF.rucia) return 980;
          if (code === WF.toyTank) return 950;
        }
        if (code === WF.toyBox) return 990;
        return 700;
      }
      if (ctxCode === WF.toyBox && (loc === DECK || loc === HAND || loc === GY)) {
        if (code === WF.toySoldier) return 995;
        if (code === WF.toyTank) return 990;
        return 500;
      }
      if (ctxCode === WF.toyBox && loc === SZ && hint === HINT_SELECTMSG_DESTROY) {
        if (TOY_MONSTERS.has(code)) return 995;
        return -200;
      }
      if (ctxCode === WF.terraforming && loc === DECK) {
        if (code === WF.runickFountain && !this.hasOnField(state, WF.runickFountain, SZ) && !this.hasInHand(state, WF.runickFountain)) return 995;
        if (code === WF.witchField) return 980;
        if (code === WF.chickenGame) return 960;
        return 700;
      }
      if (ctxCode === WF.runickTip && loc === DECK) {
        if (!this.hasOnField(state, WF.runickFountain, SZ) && !this.hasInHand(state, WF.runickFountain) && code === WF.runickFountain) return 995;
        if (code === WF.runickFreezing) return 980;
        if (code === WF.runickFlashing) return 975;
        if (code === WF.runickDestruction) return 965;
        if (code === WF.runickSlumber) return 950;
        return 700;
      }
      if (ctxCode === WF.runickSlumber && loc === MZ) return this.slumberValue(state, c);
      if (RUNICK_QUICK_PLAYS.has(ctxCode) && loc === EXTRA) {
        const threat = this.mem.topOpponentChain();
        const effect = threat && this.toPublicEffect(threat);
        return this.runickFusionValue(state, code, !!effect && (publicEffectClearsBackrow(effect) ||
          publicEffectClearsBoard(effect)) && this.hasOnField(state, WF.runickFountain, SZ));
      }
      if (ctxCode === WF.geri && loc === GY && code === WF.runickFountain) return 1650;
      if ((ctxCode === WF.sequence || ctxCode === WF.tract) && loc === EXTRA)
        return code === WF.lacrimaFusion ? 1450 : 500;
      if ((ctxCode === WF.sequence || ctxCode === WF.tract) && hint === HINT_SELECTMSG_FMATERIAL && own)
        return this.smithMaterialValue(state, c, ctxCode);
      if (ctxCode === WF.lacrimaFusion && ctxEffect === 0 && (loc === GY || loc === BANISHED))
        return code === WF.engraver ? 1500 : code === WF.lacrimaCrimson ? 1120 : 700;
      if (ctxCode === WF.lacrimaCrimson && loc === DECK) {
        if (code === WF.engraver) return 995;
        return 700;
      }
      if (ctxCode === WF.requiem && (loc === DECK || loc === HAND)) {
        if (code === WF.lacrimaCrimson) return 995;
        if (code === WF.engraver) return 980;
        return 700;
      }
      if ((ctxCode === WF.silvy || ctxCode === WF.rucia) && WF_SYNCHROS.has(code)) {
        // ALWAYS return WF Synchro from GY, NEVER shuffle on-field Diabell/Rciela back!
        if (loc === GY) return 995;
        if (code === WF.diabell) return -600;
        return -300;
      }
      if (ctxCode === WF.hallowed && loc === GY && hint === HINT_SELECTMSG_TODECK) {
        if (code === WF.muRcielago) return 995;
        if (code === WF.solErysichthon) return 970;
        if (code === WF.iliasilvia && loc === GY) return 950;
        return 300;
      }
      if (ctxCode === WF.poplarSynchro && loc === GY) {
        if (WF_MAIN_MONSTERS.has(code)) return 960;
        return 600;
      }
      if (ctxCode === WF.thrust && loc === DECK) {
        // When opponent controls no monsters (Turn 1), Thrust MUST set -> pick live Normal Traps!
        if (this.oppMz(state).length === 0) {
          if (code === WF.woes) return 995;
          if (code === WF.blackGoat) return 990;
          if (code === WF.morrian) return 985;
          if (code === WF.imperm) return 980;
          if (code === WF.diabellCurse) return 960;
          return 500;
        }
        // When opponent controls monsters (Turn 2+), Thrust adds to hand -> pick Spells!
        if (code === WF.talents) return 995;
        if (code === WF.tales) return 990;
        if (code === WF.hallowed) return 985;
        if (code === WF.diabellFilia) return 980;
        if (code === WF.terraforming) return 975;
        return 700;
      }
      if (ctxCode === WF.utopiaDouble && loc === EXTRA) {
        if (code === WF.utopia) return 995;
        return 700;
      }

      // Generic Hint-based scoring
      if (hint === HINT_SELECTMSG_LMATERIAL || hint === HINT_SELECTMSG_SMATERIAL ||
          hint === HINT_SELECTMSG_XMATERIAL || hint === HINT_SELECTMSG_FMATERIAL) {
        return this.materialScore(state, c);
      }
      if (hint === HINT_SELECTMSG_DISCARD || hint === HINT_SELECTMSG_TOGRAVE || hint === HINT_SELECTMSG_RELEASE) {
        if (!own) return 920 + publicFieldRemovalValue(this.toPublicCard(c));
        return this.sendCostValue(state, c);
      }
      if (hint === HINT_SELECTMSG_DESTROY || hint === HINT_SELECTMSG_REMOVE ||
          hint === HINT_SELECTMSG_TARGET || hint === HINT_SELECTMSG_DISABLE) {
        if (!own) {
          if (loc === GY) return 850 + publicGraveRemovalValue(this.toPublicCard(c));
          return 920 + publicFieldRemovalValue(this.toPublicCard(c));
        }
        if (TOY_MONSTERS.has(code) && loc === SZ) return 950;
        if (PROTECTED_BOSSES.has(code)) return -500;
        return 400 - atkOf(c) / 10;
      }
      if (hint === HINT_SELECTMSG_ATOHAND || hint === HINT_SELECTMSG_SPSUMMON) {
        if (code === WF.silvy || code === WF.elzette || code === WF.elzetteAza) return 940;
        if (code === WF.diabell || code === WF.baronne || code === WF.iliasilvia) return 930;
        if (code === WF.engraver || code === WF.lacrimaCrimson || code === WF.diabellstar) return 920;
        if (code === WF.runickFountain || code === WF.toyBox || code === WF.deception) return 910;
        return 500 + atkOf(c) / 20;
      }
      if (hint === HINT_SELECTMSG_TODECK) {
        if (RUNICK_QUICK_PLAYS.has(code) && loc === GY) return 960;
        if (code === WF.requiem || code === WF.muRcielago || code === WF.wanted) return 940;
        return 500;
      }
      if (hint === HINT_SELECTMSG_EQUIP) {
        return 500 + atkOf(c) / 10;
      }
      if (hint === HINT_SELECTMSG_SET || hint === HINT_SELECTMSG_TOFIELD) {
        if (code === WF.deception || code === WF.woes || code === WF.morrian) return 950;
        return 600;
      }

      if (!own) return 850 + publicFieldRemovalValue(this.toPublicCard(c));
      return 400 + atkOf(c) / 20;
    };

    const order = ranked(cards, c => scoreCard(c));
    let pickCount = min;
    if (max > min) {
      if (ctxCode === WF.runickFountain || ctxCode === WF.toyBox || ctxCode === WF.poplarSynchro) {
        const positives = order.filter(o => o.score >= 500).length;
        pickCount = Math.min(max, Math.max(min, positives));
      } else if (ctxCode === WF.prosperity) {
        pickCount = Math.min(max, 6);
      } else if (ctxCode === WF.droplet) {
        const oppNegatable = this.oppMz(state).filter(c => isFaceUp(c) && !c.disabled).length;
        const goodFodder = order.filter(o => o.score >= 650).length;
        pickCount = Math.min(max, Math.max(min, Math.min(oppNegatable, goodFodder)));
      }
    }

    let indices = order.slice(0, pickCount).map(o => o.index);
    if (ctxCode === WF.spLittleKnight && ctxEffect === 1 && !this.mem.spFirst) this.mem.spFirst = cards[indices[0]];
    // Toy Box: prefer setting 1 Toy Soldier + 1 Toy Tank (distinct names) instead of 2 Soldiers!
    if (ctxCode === WF.toyBox && pickCount === 2 && cards[indices[0]]?.code === cards[indices[1]]?.code) {
      const diff = order.find(o => o.item.code !== cards[indices[0]]?.code && o.score >= 500);
      if (diff) indices = [indices[0], diff.index];
    }
    return { answer: { indices }, reason: `select:${ctxCode}:${indices.map(i => cards[i]?.code).join(',')}` };
  }

  private sendCostValue(state: State, c: Card): number {
    const code = c.code;
    const loc = c.location;
    // #0: Metalfoes Fusion in hand -> GY shuffle to DRAW 1!
    if (code === WF.metalfoesFusion && loc === HAND) return 998;
    // #1: Set Toy Soldier / Toy Tank in S/T zone -> FREE Special Summon + Search/Reborn!!
    if (loc === SZ && TOY_MONSTERS.has(code)) return 1000;
    // #1b: Used Chicken Game in Field Zone -> send as cost so opponent NEVER draws from it!
    if (code === WF.chickenGame && loc === SZ) return 992;
    // Never send active/set Floodgates!
    if (FLOODGATES.has(code) && loc === SZ) return -450;
    // #2: White Forest S/Ts -> Re-set themselves from GY when sent as monster cost!!
    if (WF_RESETTING_ST.has(code)) return 985;
    // #3: Diabell Curse in hand -> Searches Diabell Filia when sent from hand to GY!!
    if (code === WF.diabellCurse && loc === HAND) return 980;
    // #4: White Forest monsters placed in S/T by Poplar Synchro!
    if (loc === SZ && isMonster(c)) return 960;
    // #5: Face-up Deception in S/T (re-sets itself in End Phase!)
    if (code === WF.deception && loc === SZ && isFaceUp(c)) return 945;
    // #6: Morrian (re-sets itself from GY if Lv5+ Illusion on field!)
    if (code === WF.morrian && loc === HAND) return 935;
    // #7: Used Wanted or excess Sinful Spoils
    if (code === WF.wanted && loc === HAND && this.mem.usedThisTurn.has(`${WF.wanted}:${SZ}`)) return 910;
    // Never send active Runick Fountain or protected bosses!
    if (code === WF.runickFountain && loc === SZ) return -600;
    if (PROTECTED_BOSSES.has(code) && loc === MZ) return -600;
    if (loc === HAND) {
      const copies = this.ownHand(state).filter(h => h.code === code).length;
      // Mulcharmies (Fuwalos / Purulia) are dead in hand once we control any card -> #1 discard fodder for Hugin!
      if ((code === WF.fuwalos || code === WF.purulia) && (this.ownMz(state).length > 0 || this.ownSz(state).length > 0)) return 920;
      if (RUNICK_QUICK_PLAYS.has(code)) return 880; // Fuels Runick Fountain draw!
      if (copies >= 2) return 820;
      if (code === WF.doubleOrNothing) return 760;
      if (HANDTRAPS.has(code)) return 320;
      if (code === WF.silvy || code === WF.rucia || code === WF.elzette || code === WF.astellar) return 260;
      return 600;
    }
    if (loc === SZ) {
      if (code === WF.toyBox) return 240;
      if (code === WF.witchField) return 450;
      return 520;
    }
    return 550 - atkOf(c) / 10;
  }

  private materialScore(state: State, c: Card): number {
    const code = c.code;
    if (BOSS_NEGATES.has(code)) return -650;
    if (code === WF.diabell && state.turn === 1 && !this.hasInGy(state, WF.diabell)) return 260;
    if (code === WF.elzetteAza) return 975; // Triggers Sinful Spoils search as Synchro material!
    if (code === WF.rciela && this.mem.usedThisTurn.has(`${WF.rciela}:${MZ}`)) return 950; // Triggers Diabell S/T recovery!
    if (code === WF.coralDragon) return 945; // Draws 1 when sent to GY!
    if (code === WF.poplarSynchro && this.mem.usedThisTurn.has(`${WF.poplarSynchro}:${MZ}`)) return 940;
    if (code === WF.hugin) return 935;
    if (code === WF.closedHeaven) return 930;
    if (code === WF.sequence && this.mem.usedThisTurn.has(`${WF.sequence}:${MZ}`)) return 925;
    if (code === WF.muRcielago && this.mem.usedThisTurn.has(`${WF.muRcielago}:${MZ}`)) return 920;
    if (code === WF.toySoldier || code === WF.toyTank) return 910;
    if (code === WF.silvy || code === WF.rucia || code === WF.elzette || code === WF.astellar) return 900;
    if (code === WF.diabellstar || code === WF.diabellzeWhite) return 860;
    if (PROTECTED_BOSSES.has(code)) return 120;
    return 650 - atkOf(c) / 20;
  }

  // --- SELECT SUM (Synchro / Link exact sum) ---

  private decideSelectSum(state: State, prompt: Prompt): Decision {
    const score = (c: Card) => this.materialScore(state, this.detail(state, c));
    // Prefer a group accepted by the browser's source-column validation when one exists.
    const indices = selectNativeSumColumns(prompt, score) ?? selectNativeSum(prompt, score);
    if (!indices) {
      throw new Error(`WhiteForestPilot: no native material group satisfies SELECT_SUM target ${prompt.target}`);
    }
    return { answer: { indices }, reason: `sum:${prompt.mode ? 'greater' : 'exact'}:${indices.length}` };
  }

  // --- SELECT UNSELECT CARD ---

  private decideUnselectCard(state: State, prompt: Prompt): Decision {
    const cards = (prompt.cards ?? []).map(c => this.detail(state, c));
    const selected = (prompt.selected ?? []).map(c => this.detail(state, c));
    const active = this.mem.activeChain();
    const ctxCode = resolvePromptCardCode(prompt) || (active?.code ?? this.mem.lastActionCode);
    const smithFusion = ctxCode === WF.sequence && (active?.effect === 0 || prompt.hint === HINT_SELECTMSG_FMATERIAL ||
      !active && cards.every(c => c.location === GY)) || ctxCode === WF.tract &&
      (prompt.hint === HINT_SELECTMSG_FMATERIAL || active?.location === GY);
    const useSendCost = ctxCode === WF.diabellstar || ctxCode === WF.deception || ctxCode === WF.droplet ||
                        ctxCode === WF.elzette || ctxCode === WF.astellar || ctxCode === WF.rciela ||
                        ctxCode === WF.diabellzeWhite || ctxCode === WF.hallowed;
    const scoreItem = (c: Card) => {
      if (c.controller === 1) return 900 + publicFieldRemovalValue(this.toPublicCard(c));
      if (smithFusion) return this.smithMaterialValue(state, c, ctxCode);
      return useSendCost ? this.sendCostValue(state, c) : this.materialScore(state, c);
    };
    if (prompt.finishable && selected.length > 0) {
      if (smithFusion) return { answer: { cancel: true }, reason: 'unselect:fiendsmith-fusion-complete' };
      if (ctxCode === WF.droplet) {
        const oppNegatable = this.oppMz(state).filter(c => isFaceUp(c) && !c.disabled).length;
        if (selected.length >= oppNegatable) return { answer: { cancel: true }, reason: 'unselect:droplet-done' };
      }
      const scored = ranked(cards, scoreItem);
      if (!scored[0] || scored[0].score < 600) {
        return { answer: { cancel: true }, reason: 'unselect:finish' };
      }
    }
    if (cards.length === 0) return { answer: { cancel: true }, reason: 'unselect:empty' };
    const scored = ranked(cards, scoreItem);
    return { answer: { indices: [scored[0].index] }, reason: `unselect:pick:${scored[0].item.code}` };
  }

  // --- EFFECTYN / YESNO / OPTION ---

  private decideEffectYn(state: State, prompt: Prompt): Decision {
    const code = resolvePromptCardCode(prompt);
    const nested = prompt.card?.description;
    const desc = prompt.description ?? (typeof nested === 'number' ? nested : 0);
    const effect = effectOffset(code, desc);

    if (code === WF.utopia && effect === 0) {
      const attacker = this.mem.attacker;
      const target = this.mem.attackTarget;
      const enemy = target && this.oppMz(state).find(c => c.sequence === target.sequence && c.controller === target.controller);
      const yes = state.turnPlayer === 0 ? !!attacker && !!enemy &&
        this.utopiaCanDouble(state, attacker) && this.utopiaDamage(state, attacker, enemy) > 0 : true;
      return { answer: { value: Number(yes) }, reason: 'effectyn:utopia-attack-negate' };
    }
    if (code === WF.astellar && (effect === 1 || prompt.card?.location === GY)) {
      const card = prompt.card ?? this.ownGy(state).find(c => c.code === code);
      return { answer: { value: Number(!!card && this.astellarReviveScore(state, this.detail(state, card)) > 0) }, reason: 'effectyn:astellar-revive' };
    }
    if (code === WF.baronne && (effect === 2 || state.phase === 2 && (desc === 221 || desc === 0))) {
      const card = prompt.card ?? this.ownMz(state).find(c => c.code === code);
      const yes = !!card && this.baronneTagOut(state, card);
      if (yes) {
        this.mem.lastActionCode = code;
        this.mem.lastActionDesc = desc;
      }
      return { answer: { value: Number(yes) }, reason: 'effectyn:baronne-tag-out' };
    }
    if (code === WF.witchField) {
      const yes = !this.shouldDelayWitchFieldForAzamina(state);
      return { answer: { value: Number(yes) }, reason: 'effectyn:witch-search' };
    }
    if (code === WF.runickFountain) {
      this.mem.usedThisTurn.add(`${WF.runickFountain}:draw`);
      this.mem.lastActionCode = code;
      this.mem.lastActionDesc = desc;
      return { answer: { value: 1 }, reason: `effectyn:yes:${code}` };
    }
    if (code === WF.silvy || code === WF.rciela || code === WF.elzetteAza || code === WF.astellar ||
        code === WF.elzette || code === WF.diabellzeWhite || code === WF.diabellstar || code === WF.diabellCurse ||
        code === WF.muRcielago || code === WF.solErysichthon || code === WF.guardianChimera ||
        code === WF.toySoldier || code === WF.toyTank || code === WF.lacrimaCrimson || code === WF.lacrimaFusion ||
        code === WF.coralDragon || code === WF.triEdge || code === WF.accesscode || code === WF.runickFountain ||
        code === WF.geri) {
      this.mem.lastActionCode = code;
      this.mem.lastActionDesc = desc;
      return { answer: { value: 1 }, reason: `effectyn:yes:${code}` };
    }
    if (WF_RESETTING_ST.has(code) || code === WF.deception) {
      return { answer: { value: this.ownSz(state).length < 5 ? 1 : 0 }, reason: `effectyn:reset-st:${code}` };
    }
    if (code === WF.hugin) {
      const ok = this.countDeckRemaining(state, WF.runickFountain) > 0 && this.ownHand(state).length > 0;
      return { answer: { value: ok ? 1 : 0 }, reason: `effectyn:hugin:${ok}` };
    }
    if (code === WF.silvera) {
      return { answer: { value: this.oppMz(state).some(isFaceUp) ? 1 : 0 }, reason: 'effectyn:silvera' };
    }
    if (code === WF.chaosAngel || code === WF.spLittleKnight || code === WF.doomedDragon) {
      const oppMz = this.oppMz(state);
      const oppSz = this.oppSz(state);
      let accepts = oppMz.length + oppSz.length > 0;
      if (code === WF.spLittleKnight) {
        const beforeBattle = this.canAttackThisTurn(state);
        const damage = beforeBattle ? this.bestBattleDamage(state, this.readyAttackers(state), oppMz) : 0;
        accepts = effect === 1 ? this.spCanDodge(state) : (accepts || this.oppGy(state).length > 0) &&
          !(beforeBattle && (damage >= state.lp[1] || !oppMz.length && damage > 0 &&
            !oppSz.some(c => publicFieldRemovalValue(this.toPublicCard(c)) >= 75)));
      } else if (code === WF.doomedDragon) {
        accepts = this.doomEffectValue(state, effect);
      }
      if (accepts) {
        this.mem.lastActionCode = code;
        this.mem.lastActionDesc = desc;
        if (code === WF.spLittleKnight) this.mem.spFirst = undefined;
      }
      return { answer: { value: accepts ? 1 : 0 }, reason: `effectyn:target:${code}:${effect}` };
    }
    if (code === WF.chengying) {
      return { answer: { value: this.oppMz(state).length + this.oppSz(state).length > 0 || this.oppGy(state).length > 0 ? 1 : 0 }, reason: 'effectyn:chengying' };
    }
    if (code === WF.phoenix) {
      return { answer: { value: this.oppSz(state).length > 0 && this.ownHand(state).length > 0 ? 1 : 0 }, reason: 'effectyn:phoenix' };
    }
    return { answer: { value: 1 }, reason: `effectyn:default-yes:${code}` };
  }

  private decideYesNo(state: State, prompt: Prompt): Decision {
    const active = this.mem.activeChain();
    const description = prompt.description ?? 0;
    const ctxCode = description === WF.witchField * 16 + 3 ? WF.witchField :
      active?.code ?? this.mem.lastActionCode;
    // White Forest Field Spell optional search
    if (ctxCode === WF.witchField) {
      const yes = !this.shouldDelayWitchFieldForAzamina(state);
      return { answer: { value: Number(yes) }, reason: 'yesno:witch-search' };
    }
    // Woes optional Synchro Summon after SS
    if (ctxCode === WF.woes) return { answer: { value: Number(this.woesSummonValue(state) > 0) }, reason: 'yesno:woes-synchro' };
    // Diabellstar Vengeance optional SS Synchro Tuner
    if (ctxCode === WF.diabellstarVeng) return { answer: { value: 1 }, reason: 'yesno:veng-synchro' };
    // Toy Soldier optional search Lv4 LIGHT instead of Toy Box -> YES if we already have Toy Box!
    if (ctxCode === WF.toySoldier) return { answer: { value: 1 }, reason: 'yesno:toy-soldier' };
    // Toy Tank optional SS from GY -> YES!
    if (ctxCode === WF.toyTank) return { answer: { value: 1 }, reason: 'yesno:toy-tank' };
    // Scourge optional revive Illusion -> YES!
    if (ctxCode === WF.scourge) return { answer: { value: 1 }, reason: 'yesno:scourge-revive' };
    // Diabell Filia optional SS if only opp controls monsters -> YES!
    if (ctxCode === WF.diabellFilia) return { answer: { value: 1 }, reason: 'yesno:filia-ss' };
    return { answer: { value: 1 }, reason: `yesno:default:${ctxCode}` };
  }

  private decideOption(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    if (choices.length === 0) return { answer: { value: 0 }, reason: 'option:empty' };
    const active = this.mem.activeChain();
    const ctxCode = resolvePromptCardCode(prompt) || active?.code || this.mem.lastActionCode ||
      (choices.some(c => Math.floor(Number(c.descriptionId ?? c.card?.description ?? c.label) / 16) === WF.talents) ? WF.talents : 0);

    // Runick Quick-Plays: 0 = Spell effect, 1 = SS Runick monster from ED to EMZ!
    if (RUNICK_QUICK_PLAYS.has(ctxCode) && choices.length >= 2) {
      const hasFountain = this.hasOnField(state, WF.runickFountain, SZ);
      const canSummonHugin = !this.emzOccupiedByOwn(state) && this.hasInExtra(state, WF.hugin);
      // On own turn without Fountain -> SS Hugin (option 1) to search Fountain!
      if (state.turnPlayer === 0 && !hasFountain && canSummonHugin && ctxCode !== WF.runickTip) {
        return { answer: { value: choices[1].value }, reason: `option:runick-hugin:${ctxCode}` };
      }
      // On own turn with Lv4 or Lv6 Tuner on field & EMZ open -> SS Hugin for Lv6 Rciela or Lv8 Diabell!
      if (state.turnPlayer === 0 && canSummonHugin && this.ownMz(state).some(c => (lvOf(c) === 4 || lvOf(c) === 6) && isTuner(c)) &&
          (ctxCode === WF.runickSlumber || ctxCode === WF.runickSmiting || ctxCode === WF.runickDispelling || ctxCode === WF.runickDestruction)) {
        return { answer: { value: choices[1].value }, reason: `option:runick-hugin-synchro:${ctxCode}` };
      }
      return { answer: { value: choices[0].value }, reason: `option:runick-spell:${ctxCode}` };
    }
    // Toy Box: 0 = Set up to 2 Toy monsters, 1 = Destroy up to 2 own S/Ts
    if (ctxCode === WF.toyBox && choices.length >= 2) {
      const hasToysToSet = this.countDeckRemaining(state, WF.toySoldier) > 0 || this.countDeckRemaining(state, WF.toyTank) > 0 ||
                           this.hasInHand(state, WF.toySoldier) || this.hasInHand(state, WF.toyTank) ||
                           this.hasInGy(state, WF.toySoldier) || this.hasInGy(state, WF.toyTank);
      return { answer: { value: choices[hasToysToSet ? 0 : 1].value }, reason: `option:toybox:${hasToysToSet ? 'set' : 'pop'}` };
    }
    // Sinful Spoils of the White Forest: 0 = SS from hand, 1 = Fusion Summon
    if (ctxCode === WF.sinfulWf && choices.length >= 2) {
      const canFuse = this.hasInExtra(state, WF.iliasilvia) || this.hasInExtra(state, WF.guardianChimera);
      if (canFuse && this.ownMz(state).length >= 2 && !this.mem.darkExtraLocked) {
        return { answer: { value: choices[1].value }, reason: 'option:sinfulwf-fuse' };
      }
      return { answer: { value: choices[0].value }, reason: 'option:sinfulwf-ss' };
    }
    // Talents: 0 = draw 2, 1 = steal, 2 = handrip
    if (ctxCode === WF.talents) {
      const priorities = state.turn === 1 ? [2, 0, 1] : this.oppMz(state).length && this.canAttackThisTurn(state) ?
        [1, 0, 2] : [0, 2, 1];
      for (const branch of priorities) {
        const pick = choices.find(c => Number(c.descriptionId ?? c.card?.description ?? c.label) === WF.talents * 16 + branch);
        if (pick) return { answer: { value: pick.value }, reason: `option:talents-${['draw', 'steal', 'handrip'][branch]}` };
      }
      throw new Error('WhiteForestPilot: SELECT_OPTION has no recognized Triple Tactics Talent description');
    }
    // Lacrima Fusion: 0 = add to hand, 1 = SS (prefer SS!)
    if (ctxCode === WF.lacrimaFusion && choices.length >= 2) {
      return { answer: { value: choices[1].value }, reason: 'option:lacrima-ss' };
    }
    // A Bao A Qu: 0 = pop, 1 = revive
    if (ctxCode === WF.abao && choices.length >= 2) {
      const hasOpp = this.oppMz(state).length + this.oppSz(state).length > 0;
      return { answer: { value: choices[hasOpp ? 0 : 1].value }, reason: `option:abao:${hasOpp ? 'pop' : 'revive'}` };
    }
    // Daigusto Emeral: 0 = shuffle 3 draw 1
    if (ctxCode === WF.emeral) {
      return { answer: { value: choices[0].value }, reason: 'option:emeral-draw' };
    }
    return { answer: { value: choices[0].value }, reason: `option:first:${ctxCode}` };
  }

  // --- POSITION / PLACE / SORT / COUNTER / ANNOUNCE ---

  private decidePosition(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    if (choices.length === 0) return { answer: { value: ATTACK }, reason: 'pos:default' };
    const code = prompt.code ?? prompt.card?.code ?? 0;
    const card = prompt.card ? this.detail(state, prompt.card) : (state.cards.find(x => x.controller === 0 && x.code === code) ?? { code, controller: 0, location: MZ, sequence: 0 });
    const atkChoice = choices.find(c => (c.value & ATTACK) !== 0);
    const defChoice = choices.find(c => (c.value & DEFENSE) !== 0);

    if (defChoice && code === WF.bagooska && this.fieldLockValue(state, true) > 0) {
      return { answer: { value: defChoice.value }, reason: `pos:def:${code}` };
    }
    if (defChoice && (state.turn === 1 || !this.canAttackThisTurn(state))) {
      if (atkOf(card) < 2400 || code === WF.silvy || code === WF.rucia || code === WF.elzette ||
          code === WF.astellar || code === WF.elzetteAza || code === WF.hugin || code === WF.poplarSynchro) {
        return { answer: { value: defChoice.value }, reason: `pos:def:${code}` };
      }
    }
    if (atkChoice) return { answer: { value: atkChoice.value }, reason: `pos:atk:${code}` };
    return { answer: { value: choices[0].value }, reason: `pos:first:${code}` };
  }

  private decidePlace(state: State, prompt: Prompt): Decision {
    const places = prompt.places ?? [];
    const count = Math.max(1, prompt.count ?? 1);
    if (places.length === 0) return { answer: { indices: [0] }, reason: 'place:empty' };
    const sorted = ranked(places, p => {
      if (prompt.opcode === MSG_SELECT_DISFIELD) {
        return Number(p.controller === 1) * 100 + Number(p.location === MZ) * 30;
      }
      let s = p.controller === 0 ? 100 : 0;
      if (p.location === MZ) {
        s += p.sequence >= 5 ? 50 : (p.sequence === 2 ? 40 : (p.sequence === 0 || p.sequence === 4 ? 30 : 20));
      } else {
        s += p.sequence < 5 ? 40 - Math.abs(p.sequence - 2) : 10;
        if (p.controller === 0 && p.location === SZ && this.mem.impermColumns.has(p.sequence)) s -= 1000;
      }
      return s;
    });
    const indices = sorted.slice(0, count).map(x => x.index);
    return { answer: { indices }, reason: `place:${indices.join(',')}` };
  }

  private decideSort(state: State, prompt: Prompt): Decision {
    const cards = prompt.cards ?? [];
    return { answer: { indices: cards.map((_, i) => i) }, reason: `sort:${cards.length}` };
  }

  private decideCounter(state: State, prompt: Prompt): Decision {
    const cards = prompt.cards ?? [];
    const need = prompt.count ?? 1;
    const counts = cards.map(() => 0);
    let rem = need;
    for (let i = 0; i < cards.length && rem > 0; i++) {
      const take = Math.min(rem, Math.max(0, (cards[i] as Card & { available?: number }).available ?? cards[i].materials ?? rem));
      counts[i] = take;
      rem -= take;
    }
    return { answer: { counts }, reason: `counter:${need}` };
  }

  private decideAnnounceChoice(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    if (prompt.opcode === MSG_ANNOUNCE_RACE || prompt.opcode === MSG_ANNOUNCE_ATTRIB) {
      const count = Math.max(1, prompt.count ?? 1);
      const indices = choices.slice(0, count).map((_, i) => i);
      return { answer: { indices }, reason: `announce:${prompt.opcode}` };
    }
    if (prompt.opcode === MSG_ANNOUNCE_NUMBER && choices.length > 0) {
      const active = this.mem.activeChain();
      const ctxCode = active?.code ?? this.mem.lastActionCode;
      // Runick Smiting Storm: always banish the MAXIMUM number of cards!
      if (ctxCode === WF.runickSmiting) {
        return { answer: { value: choices[choices.length - 1].value }, reason: 'announce:smiting-max' };
      }
    }
    if (choices.length > 0) return { answer: { value: choices[0].value }, reason: 'announce:first' };
    return { answer: { value: 1 }, reason: 'announce:fallback' };
  }

  private decideAnnounceCard(state: State, prompt: Prompt): Decision {
    const topOpp = this.mem.topOpponentChain();
    const filters = prompt.filters ?? [];
    const candidates = prompt.announceCards ?? localCardCatalog()
      .filter(c => (!c.alias && (c.type & 0x4001) !== 0x4001) || [78734254, 13857930].includes(c.id))
      .map((c, sequence): Card => ({
        code: c.id, controller: 0, location: 0, sequence, type: c.type, attribute: c.attribute,
        race: c.race, setcode: c.setcode,
      }));
    const legal = candidates.filter(c => {
      if (filters.length === 0) return true;
      const stack: number[] = [];
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          if (stack.length < 2) continue;
          const b = stack.pop()!, a = stack.pop()!;
          if (op === 0x40000003 && (!b || (a === -2147483648 && b === -1))) return false;
          stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
        } else if (op === 0x40000006 || op === 0x40000007) {
          if (stack.length) stack.push(op === 0x40000006 ? -stack.pop()! | 0 : Number(!stack.pop()));
        } else if (op >= 0x40000100 && op <= 0x40000104) {
          if (!stack.length) continue;
          const val = stack.pop()!;
          stack.push(Number(
            op === 0x40000100 ? c.code === val :
            op === 0x40000101 ? hasSet(c, val) :
            Boolean((op === 0x40000102 ? typeOf(c) : op === 0x40000103 ? raceOf(c) : attrOf(c)) & val)
          ));
        } else {
          stack.push(op | 0);
        }
      }
      return stack.length === 1 && Boolean(stack[0]);
    });
    if (!legal.length) throw new Error('WhiteForestPilot: ANNOUNCE_CARD has no legal printed candidate');
    if (topOpp) {
      const exact = legal.find(c => artworkCode(c.code) === topOpp.code);
      if (exact) return { answer: { value: exact.code }, reason: `announce-card:${exact.code}` };
    }
    const oppMz = this.oppMz(state);
    const ownHand = this.ownHand(state);
    const best = ranked(legal, c =>
      oppMz.filter(x => x.code === artworkCode(c.code)).length * 40 -
      ownHand.filter(x => x.code === artworkCode(c.code)).length * 20 + Number(artworkCode(c.code) === WF.ashBlossom) * 5
    )[0];
    if (best) return { answer: { value: best.item.code }, reason: `announce-card:${best.item.code}` };
    throw new Error('WhiteForestPilot: ANNOUNCE_CARD failed to rank legal candidates');
  }

  private fallbackDecision(prompt: Prompt): Decision {
    if (prompt.choices && prompt.choices.length > 0) {
      return { answer: { value: prompt.choices[0].value }, reason: `fallback:choice:${prompt.opcode}` };
    }
    if (prompt.cards && prompt.cards.length > 0) {
      const min = Math.max(1, prompt.min ?? 1);
      return { answer: { indices: Array.from({ length: Math.min(min, prompt.cards.length) }, (_, i) => i) }, reason: `fallback:cards:${prompt.opcode}` };
    }
    if (prompt.cancelable) return { answer: { cancel: true }, reason: `fallback:cancel:${prompt.opcode}` };
    return { answer: { value: 0 }, reason: `fallback:zero:${prompt.opcode}` };
  }
}
