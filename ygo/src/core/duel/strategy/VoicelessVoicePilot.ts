import { CardPolicy, goddessMaterials } from './SharedCardPolicy.ts';
import { effectDisabled } from './SharedBreakerPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicNegationTargetValue, sharedCounterRegistry,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget,
  standardHandTrapScore, isDrawTax, drawHandTrapScore, expandFieldFirstSelection, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';

export const VV = {
  // Core Voiceless Voice
  lo: 25801745,                // 肃声的祈祷者 理 (Lv1 LIGHT Fairy)
  saffira: 51296484,           // 肃声的龙贤姬 萨菲拉 (Lv6 LIGHT Dragon)
  skullGuardian: 10774240,     // 肃声之守护者 法理守护者 (Lv7 LIGHT Warrior Ritual)
  sauravisSage: 88284599,      // 肃声的龙贤圣 始龙 (Lv7 LIGHT Dragon)
  sauravisRitual: 4810828,     // 古圣戴 始龙 (Lv7 LIGHT Dragon Ritual)
  prayers: 52472775,           // 肃声之祈祷 (Ritual Spell)
  barrier: 98477480,           // 肃声之结界 (Continuous Spell)
  blessing: 39114494,          // 肃声之祝福 (Continuous Spell)
  radiance: 86310763,          // 肃声之威光 (Continuous Trap)

  // Ritual & Fairy Support
  prePrep: 13048472,           // 仪式的事前准备 (Normal Spell)
  diviner: 92919429,           // 宣告者的神巫 (Lv2 LIGHT Fairy Tuner)
  trias: 26866984,             // 三位圣统者 (Lv9 LIGHT Fairy)
  arcLight: 79606837,          // 虹光之宣告者 (Lv4 LIGHT Fairy Synchro)
  dynaMondo: 73898890,         // 大傩主水 (Link-2 EARTH Cyberse)
  pendulumgraph: 66425726,     // 异色眼灵摆读龙 (Lv7 LIGHT Dragon Ritual Pendulum)
  meteorburst: 80696379,       // 异色眼陨火龙 (Lv7 FIRE Dragon Synchro)
  wingDragon: 58074177,        // 霸王白龙 异色眼辉翼龙 (Lv8 DARK Dragon Synchro Pendulum)

  // Dogmatika / Nadir Axis
  nadir: 1984618,              // 天底的使徒 (Normal Spell)
  maximus: 95679145,           // 教导的大神祇官 (Lv8 LIGHT Spellcaster)
  ntss: 80532587,              // 旧神 努茨 (Lv4 LIGHT Fairy Fusion)
  garura: 11765832,            // 共命之翼 迦楼罗 (Lv6 DARK Winged Beast Fusion)
  skullWagon: 83656563,        // 中生代化石机动车 骷髅旅行车 (Lv6 EARTH Rock Fusion)
  psyOmega: 74586817,          // PSY骨架王·Ω (Lv8 LIGHT Psychic Synchro)
  windPegasus: 98506199,       // 风飞马@火灵天星 (Lv7 WIND Cyberse Synchro)
  ferrijit: 26847978,          // 铁兽战线 徒花之费莉吉特 (Link-2)
  dominusPurge: 97045737,    // 圣王的粉碎 (Normal Trap)
  magnamhut: 33854624,         // 深渊之兽 玛格巨龙 (Lv6 DARK Dragon)

  // Branded + Kashtira Axis
  brandedFusion: 44362883,     // 烙印融合 (Normal Spell)
  albaz: 68468459,             // 阿不思的落胤 (Lv4 DARK Dragon)
  albion: 87746184,            // 烙印龙 白界龙 (Lv8 DARK Dragon Fusion)
  lubellionFusion: 70534340,   // 神炎龙 赫界龙 (Lv8 LIGHT Dragon Fusion)
  mirrorjade: 44146295,        // 冰剑龙 幻冰龙 (Lv8 DARK Wyrm Fusion)
  fenrir: 32909498,            // 俱舍怒威族·芬里尔狼 (Lv7 EARTH Psychic)

  // Fiendsmith Axis
  engraver: 60764609,          // 刻印群魔的刻魔锻冶师 (Lv6 LIGHT Fiend)
  lacrimaCrimson: 28803166,    // 红泪之魔 落泪 (Lv4 LIGHT Fiend)
  lurrie: 97651498,            // 魔轰神 路里 (Lv1 LIGHT Fiend)
  tract: 98567237,             // 刻魔的咏圣 (Normal Spell)
  requiem: 2463794,            // 刻魔的镇魂棺 (Link-1 LIGHT Fiend)
  sequence: 49867899,          // 刻魔的大圣棺 (Link-2 LIGHT Fiend)
  agnumday: 32991300,          // 刻魔的神圣棺 (Link-3 LIGHT Fiend)
  desirae: 82135803,           // 刻魔 震怒之日 (Lv9 LIGHT Fiend Fusion)
  lacrimaMirror: 93860227,       // 优丽的灵镜姬 (Lv6 LIGHT Fiend Fusion)
  closedHeaven: 71818935,      // 闭锁天之月 (Link-2 LIGHT Fiend)
  highCaesar: 79559912,        // DDD 怒涛大王 决策凯撒 (Rank 6 DARK Fiend)
  m7: 38495396,                // 星圣神龙 托勒密星团M7 (Rank 6 LIGHT Machine)

  // Generic Extra & Staples
  prosperity: 84211599,        // 金满而谦虚之壶
  typhon: 93039339,            // 灾厄之星 提·丰
  spLittleKnight: 29301450,    // S:P小夜骑士
  ipMasq: 65741786,            // I:P百变莱娜
  chaosAngel: 22850702,        // 混沌之双翼
  underworldGoddess: 98127546, // 闭锁世界的冥神
  crossSheep: 50277355,        // 交织绵羊
  lyna: 9839945,               // 照耀之光灵使 莱娜
  anima: 94259633,             // 纳祭之魔·阿尼玛
  almiraj: 60303245,           // 转生炎兽 独角兔
  secureGardna: 2220237,       // 安全守卫者

  // Handtraps & Utility
  ash: 14558127,               // 灰流丽
  maxx: 23434538,              // 增殖的G
  veiler: 97268402,            // 效果遮蒙者
  imperm: 10045474,            // 无限泡影
  nibiru: 27204311,            // 原始生命态 尼比鲁
  belle: 73642296,             // 屋敷童
  mourner: 52038441,           // 朔夜时雨
  called: 24224830,            // 墓穴的指名者
  fuwalos: 42141493,           // 欢聚友伴·茸茸长尾山雀
  purulia: 84192580,           // 欢聚友伴·抖抖海月水母
  lancea: 34267821,            // 古遗物-圣枪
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
const TYPE_RITUAL = 0x80;
const TYPE_FUSION = 0x40;
const TYPE_SYNCHRO = 0x2000;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;
const TYPE_TOKEN = 0x4000;

const ATTR_WATER = 0x02;
const ATTR_FIRE = 0x04;
const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;

const RACE_WARRIOR = 0x1;
const RACE_FIEND = 0x8;
const RACE_FAIRY = 0x4000;
const RACE_DRAGON = 0x2000;

const id = (code: number, offset: number) => code * 16 + offset;

const L = {
  activate: '发动',
  chain: '连锁发动',
  pass: '不连锁／继续',
  normal: '通常召唤',
  special: '特殊召唤',
  repos: '改变表示形式',
  setMonster: '覆盖怪兽',
  setSpell: '覆盖魔法／陷阱',
  attack: '攻击',
  battle: '进入战斗阶段',
  main2: '进入主要阶段 2',
  end: '结束回合',
  shuffle: '洗切手牌',
} as const;

type Deck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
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
  attack?: number;
  defense?: number;
  baseAttack?: number;
  race?: number;
  attribute?: number;
  alias?: number;
  setcode?: string | number;
  parameter?: number;
  description?: number;
  materials?: number;
  overlay?: Card[];
  disabled?: boolean;
  status?: number;
  available?: number;
  tribute?: number;
  equipped?: boolean;
  equipTarget?: PublicTarget | null;
  equippedTo?: PublicTarget | null;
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
type Decision = {
  answer: Answer;
  reason: string;
};

const integer = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const choiceDescription = (choice: Choice): number =>
  artworkDescription(integer(choice.descriptionId) ? choice.descriptionId :
    integer(choice.card?.description) ? choice.card.description : 0);
const validId = (n: unknown): n is number => integer(n) && n > 0;
const typeOf = (c: Card) => c.type ?? 0;
const atkOf = (c: Card) => c.attack ?? c.baseAttack ?? 0;
const defOf = (c: Card) => c.defense ?? 0;
const lvOf = (c: Card) => ((c.type ?? 0) & 0x4800000) ? 0 : (c.level ?? 0) & 0xff;
const attrOf = (c: Card) => c.attribute ?? 0;
const raceOf = (c: Card) => c.race ?? 0;
const isFaceUp = (c: Card) => ((c.position ?? FACE_UP) & FACE_UP) !== 0;
const isDefense = (c: Card) => ((c.position ?? ATTACK) & 0xc) !== 0;
const isMonster = (c: Card) => (typeOf(c) & TYPE_MONSTER) !== 0;
const isRitualMonster = (c: Card) => isMonster(c) && (typeOf(c) & TYPE_RITUAL) !== 0;
const isLightWarriorOrDragonRitual = (c: Card) =>
  isRitualMonster(c) &&
  (attrOf(c) & ATTR_LIGHT) !== 0 &&
  ((raceOf(c) & (RACE_WARRIOR | RACE_DRAGON)) !== 0 ||
    c.code === VV.skullGuardian || c.code === VV.sauravisRitual || c.code === VV.pendulumgraph);
const isLightFiend = (c: Card) =>
  isMonster(c) && (attrOf(c) & ATTR_LIGHT) !== 0 && (raceOf(c) & RACE_FIEND) !== 0;
const isExtraMonster = (c: Card) =>
  (typeOf(c) & (TYPE_FUSION | TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0;
const isExtraSendFodder = (code: number) =>
  code === VV.arcLight || code === VV.garura || code === VV.ntss ||
  code === VV.skullWagon || code === VV.windPegasus || code === VV.psyOmega || code === VV.ferrijit;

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

function parseHexBytes(raw: string): Uint8Array {
  const out = new Uint8Array(raw.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(raw.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

type ChainEntry = {
  index: number;
  code: number;
  controller: number;
  location: number;
  sequence: number;
  description: number;
  negated?: boolean;
  resolved?: boolean;
  targets?: PublicTarget[];
};

class Memory {
  readonly enemyDrawTaxes = new Set<number>();
  readonly impermColumns = new Set<number>();
  readonly equips = new Map<string, PublicTarget>();
  directAttackLocked = false;
  drawLocked = false;
  ownDrawTax = false;
  calledTarget?: { code: number; instance?: PublicTarget };
  turn = -1;
  processed = 0;
  chain: ChainEntry[] = [];
  resolvingIndex = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  lastAttacker: Card | null = null;

  // Per-turn flags
  usedThisTurn = new Set<string>();
  noExtraSummonTurn = false;
  brandedFusionTurn = false;
  usedNonFusionExtraTurn = false;
  usedProsperityTurn = false;
  damageHalved = false;
  usedMaximusTurn = false;
  usedDivinerTurn = false;
  usedLoPlaceTurn = false;
  usedBarrierSearchTurn = false;
  usedSaffiraHandTurn = false;
  usedSaffiraGyTurn = false;
  usedRadianceTurn = false;
  usedBlessingRecoverTurn = false;
  usedBlessingRitualTurn = false;
  usedEngraverSearchTurn = false;
  usedEngraverReviveTurn = false;
  usedTractTurn = false;
  usedRequiemTurn = false;
  usedSequenceFusionTurn = false;

  // Whole-duel flags
  dominusPurgeLocked = false;

  trace: { turn: number; opcode: number; reason: string; card?: number }[] = [];

  newTurn(turn: number) {
    this.turn = turn;
    this.enemyDrawTaxes.clear();
    this.impermColumns.clear();
    this.directAttackLocked = false;
    this.drawLocked = this.ownDrawTax = false;
    this.calledTarget = undefined;
    this.chain = [];
    this.resolvingIndex = 0;
    this.lastActionCode = 0;
    this.lastActionDesc = 0;
    this.lastAttacker = null;
    this.usedThisTurn.clear();
    this.noExtraSummonTurn = false;
    this.brandedFusionTurn = false;
    this.usedNonFusionExtraTurn = false;
    this.usedProsperityTurn = false;
    this.damageHalved = false;
    this.usedMaximusTurn = false;
    this.usedDivinerTurn = false;
    this.usedLoPlaceTurn = false;
    this.usedBarrierSearchTurn = false;
    this.usedSaffiraHandTurn = false;
    this.usedSaffiraGyTurn = false;
    this.usedRadianceTurn = false;
    this.usedBlessingRecoverTurn = false;
    this.usedBlessingRitualTurn = false;
    this.usedEngraverSearchTurn = false;
    this.usedEngraverReviveTurn = false;
    this.usedTractTurn = false;
    this.usedRequiemTurn = false;
    this.usedSequenceFusionTurn = false;
  }

  observe(state: State, history: readonly Message[]) {
    const incoming = artworkMessages(history.slice(this.processed));
    this.processed = history.length;
    if (this.turn !== state.turn) this.newTurn(state.turn);

    for (const msg of incoming) {
      const bytes = parseHexBytes(msg.raw);
      if (msg.opcode === 40) {
        this.newTurn(state.turn);
      } else if (msg.opcode === 70 && bytes.length >= 17) {
        // MSG_CHAINING: code=1..4, orig_ctrl=5, orig_loc=6, orig_seq=7, orig_pos=8, trig_ctrl=9, trig_loc=10, trig_seq=11, desc=12..15, chain_idx=16
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const controller = bytes[9];
        const location = bytes[6] || bytes[10];
        const sequence = bytes[7];
        const desc = artworkDescription(readU32(bytes, 12));
        const idx = bytes[16] || (this.chain.length + 1);
        this.chain.push({ index: idx, code, controller, location, sequence, description: desc });
        if (controller === 0) {
          this.noteOwnActivation(code, location, desc);
        }
      } else if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4 && !this.resolvingIndex) {
        const link = this.chain.at(-1);
        if (link) {
          const targets = link.targets ?? (link.targets = []);
          for (let i = 0; i < bytes[1]; i++) {
            const next = {
              controller: bytes[2 + i * 4],
              location: bytes[3 + i * 4],
              sequence: bytes[4 + i * 4],
            };
            if (!targets.some(t => t.controller === next.controller && t.location === next.location && t.sequence === next.sequence)) {
              targets.push(next);
            }
          }
        }
      } else if (msg.opcode === 93 && bytes.length >= 9) {
        const eqKey = `${bytes[1]}:${bytes[2]}:${bytes[3]}`;
        this.equips.set(eqKey, { controller: bytes[5], location: bytes[6], sequence: bytes[7] });
      } else if (msg.opcode === 95 && bytes.length >= 5) {
        this.equips.delete(`${bytes[1]}:${bytes[2]}:${bytes[3]}`);
      } else if (msg.opcode === 50 && bytes.length >= 17) {
        const from = { controller: bytes[5], location: bytes[6], sequence: bytes[7] };
        const to = { controller: bytes[9], location: bytes[10], sequence: bytes[11] };
        if (from.controller !== to.controller || from.location !== to.location || from.sequence !== to.sequence) {
          this.equips.delete(`${from.controller}:${from.location}:${from.sequence}`);
          for (const [eqKey, target] of this.equips) {
            if (target.controller === from.controller && target.location === from.location && target.sequence === from.sequence) {
              this.equips.delete(eqKey);
            }
          }
        }
      } else if (msg.opcode === 2 && bytes.length >= 7 && bytes[1] === 11) {
        const link = this.chain.find(e => e.index === this.resolvingIndex);
        if (link?.code === VV.imperm && link.controller === 1 && link.location === SZ &&
          !link.negated && link.sequence < 5 && readU32(bytes, 3) === 1 << (8 + link.sequence)) {
          this.impermColumns.add(4 - link.sequence);
        }
      } else if (msg.opcode === 72 && bytes.length >= 2) {
        this.resolvingIndex = bytes[1];
      } else if (msg.opcode === 73) {
        const link = this.chain.find(e => e.index === (bytes[1] || this.resolvingIndex));
        if (link) link.resolved = true;
        if (link && !link.negated) {
          if (isDrawTax(link.code)) {
            if (link.controller === 1) this.enemyDrawTaxes.add(link.code);
            else this.ownDrawTax = true;
          }
          if (link.controller === 0 && link.location === HAND && link.code === VV.dominusPurge) this.dominusPurgeLocked = true;
          if (link.controller === 0 && link.code === VV.prosperity) {
            this.damageHalved = true;
            this.usedProsperityTurn = true;
          }
          if (link.code === 94145021) this.drawLocked = true;
          if (link.controller === 0 && link.code === VV.spLittleKnight && link.description === id(link.code, 0)) {
            this.directAttackLocked = true;
          }
        }
        this.resolvingIndex = 0;
      } else if (msg.opcode === 75 || msg.opcode === 76) {
        const idx = bytes[1];
        const found = this.chain.find(c => c.index === idx);
        if (found) {
          found.negated = true;
          if (msg.opcode === 75 && found.controller === 0 && found.code === VV.prosperity) {
            this.usedProsperityTurn = false;
          }
        }
      } else if (msg.opcode === 74) {
        this.chain = [];
        this.resolvingIndex = 0;
      } else if ([41, 112, 113, 114].includes(msg.opcode)) {
        this.lastAttacker = null;
      } else if (msg.opcode === 62 && bytes.length >= 9) {
        // MSG_SPSUMMONING: [0]=62, code=1..4, ctrl=5, loc=6, seq=7, pos=8
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const controller = bytes[5];
        if (controller === 0) {
          const card = state.cards.find(c => c.controller === 0 && c.code === code) ??
            { code, controller: 0, location: bytes[6], sequence: bytes[7] };
          if ((typeOf(card) & (TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0) {
            this.usedNonFusionExtraTurn = true;
          }
        }
      }
    }
  }

  noteOwnActivation(code: number, location: number, desc: number) {
    this.usedThisTurn.add(`${code}:${location}:${desc}`);
    if (code === VV.nadir) this.noExtraSummonTurn = true;
    if (code === VV.maximus && location === MZ) {
      this.noExtraSummonTurn = true;
      this.usedMaximusTurn = true;
    }
    if (code === VV.brandedFusion) this.brandedFusionTurn = true;
    if (code === VV.prosperity) this.usedProsperityTurn = true;
    if (code === VV.diviner) this.usedDivinerTurn = true;
    if (code === VV.lo && location === MZ) this.usedLoPlaceTurn = true;
    if (code === VV.barrier && desc === id(VV.barrier, 0)) this.usedBarrierSearchTurn = true;
    if (code === VV.saffira && location === HAND) this.usedSaffiraHandTurn = true;
    if (code === VV.saffira && location === GY) this.usedSaffiraGyTurn = true;
    if (code === VV.radiance) this.usedRadianceTurn = true;
    if (code === VV.blessing && desc === id(VV.blessing, 1)) this.usedBlessingRecoverTurn = true;
    if (code === VV.blessing && desc === id(VV.blessing, 2)) this.usedBlessingRitualTurn = true;
    if (code === VV.engraver && location === HAND) this.usedEngraverSearchTurn = true;
    if (code === VV.engraver && location === GY) this.usedEngraverReviveTurn = true;
    if (code === VV.tract && location !== GY) this.usedTractTurn = true;
    if (code === VV.requiem && desc === id(VV.requiem, 0)) this.usedRequiemTurn = true;
    if (code === VV.sequence && desc === id(VV.sequence, 0)) this.usedSequenceFusionTurn = true;
  }

  resolvingEntry(): ChainEntry | undefined {
    if (this.resolvingIndex > 0) {
      return this.chain.find(c => c.index === this.resolvingIndex);
    }
    return this.chain[this.chain.length - 1];
  }
}

class Engine {
  readonly s: State;
  readonly printed: State;
  readonly p: Prompt;
  readonly mem: Memory;
  readonly deck: Deck;

  readonly cards: Card[];
  readonly hand: Card[];
  readonly board: Card[];
  readonly sz: Card[];
  readonly gy: Card[];
  readonly banished: Card[];
  readonly extra: Card[];
  readonly foes: Card[];
  readonly foeSz: Card[];
  readonly foeGy: Card[];

  constructor(view: State, printed: State, mem: Memory, deck: Deck) {
    this.s = view;
    this.printed = printed;
    this.p = view.prompt!;
    this.mem = mem;
    this.deck = deck;
    this.cards = view.cards.map(c => ({ ...c, disabled: c.disabled ?? Boolean((c.status ?? 0) & 1) }));
    this.hand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.board = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.sz = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.gy = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.banished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.extra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.foeSz = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.foeGy = this.cards.filter(c => c.controller === 1 && c.location === GY);
  }

  private fail(msg: string): never {
    throw new Error(`VoicelessVoicePilot: ${msg} (opcode=${this.p.opcode}, turn=${this.s.turn})`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    if (card === VV.called && [10, 11, 12, 16].includes(this.p.opcode) && 'value' in answer &&
      (this.p.opcode !== 12 || answer.value === 1)) this.rememberCalledTarget();
    this.mem.trace.push({ turn: this.s.turn, opcode: this.p.opcode, reason, card });
    return { answer, reason };
  }

  private detail(raw: Card): Card {
    const found = this.cards.find(
      c => c.controller === raw.controller && c.location === raw.location && c.sequence === raw.sequence && c.code === raw.code
    );
    return found ? { ...found, ...raw, code: artworkCode(raw.code || found.code) } : { ...raw, code: artworkCode(raw.code) };
  }

  private options(): Choice[] {
    const list = this.p.choices;
    if (!list?.length) this.fail('missing native choices');
    return list;
  }

  private isOwnTurn() {
    return this.s.turnPlayer === 0;
  }

  private isBattlePhase() {
    return this.s.phase >= 0x08 && this.s.phase <= 0x80;
  }

  private hasOnBoard(code: number): boolean {
    return this.board.some(c => c.code === code && isFaceUp(c));
  }

  private hasInSz(code: number): boolean {
    return this.sz.some(c => c.code === code && isFaceUp(c));
  }

  private hasInHand(code: number): boolean {
    return this.hand.some(c => c.code === code);
  }

  private hasInGy(code: number): boolean {
    return this.gy.some(c => c.code === code);
  }

  private hasInExtra(code: number): boolean {
    return this.extra.some(c => c.code === code);
  }

  private hasLoOnBoard(): boolean {
    return this.hasOnBoard(VV.lo);
  }

  private hasLightRitualOnBoard(): boolean {
    return this.board.some(c => isFaceUp(c) && isLightWarriorOrDragonRitual(c));
  }

  private lightRitualCountOnBoard(): number {
    return this.board.filter(c => isFaceUp(c) && isLightWarriorOrDragonRitual(c)).length;
  }

  private hasRitualMonsterInHand(): boolean {
    return this.hand.some(c => isLightWarriorOrDragonRitual(c));
  }

  private hasRitualAccess(): boolean {
    return (
      this.hasInHand(VV.prayers) ||
      (this.hasInGy(VV.saffira) && !this.mem.usedSaffiraGyTurn) ||
      (this.hasInHand(VV.saffira) && !this.mem.usedSaffiraHandTurn) ||
      this.hasInHand(VV.prePrep)
    );
  }

  private hasRitualTributeAvailable(): boolean {
    if (this.hasLoOnBoard() || this.hasInHand(VV.lo)) return true;
    const totalLv = [...this.hand, ...this.board]
      .filter(c => isMonster(c) && (!isRitualMonster(c) || this.hand.filter(isLightWarriorOrDragonRitual).length >= 2))
      .reduce((sum, c) => sum + lvOf(c), 0);
    return totalLv >= 7;
  }

  private canDominusBlock(code: number): boolean {
    if (!this.mem.dominusPurgeLocked) return false;
    const c = this.cards.find(x => x.code === code);
    if (!c) return false;
    return (attrOf(c) & (ATTR_DARK | ATTR_WATER | ATTR_FIRE)) !== 0;
  }

  private activeSourceCode(): number {
    const resolving = this.mem.resolvingEntry();
    if (resolving && resolving.controller === 0) return resolving.code;
    return this.mem.lastActionCode;
  }

  private activeSourceDesc(): number {
    const resolving = this.mem.resolvingEntry();
    if (resolving && resolving.controller === 0) return resolving.description;
    return this.mem.lastActionDesc;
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
      level: lvOf(c),
      race: raceOf(c),
      attribute: attrOf(c),
    };
  }

  private toUtilityCard(c: Card): UtilityCard & { equipped?: boolean; equipTarget?: PublicTarget | null; equippedTo?: PublicTarget | null } {
    const equippedTo = c.equippedTo ?? c.equipTarget ?? this.mem.equips.get(`${c.controller}:${c.location}:${c.sequence}`);
    return {
      code: c.code,
      alias: c.alias,
      controller: c.controller,
      location: c.location,
      sequence: c.sequence,
      position: c.position ?? FACE_UP,
      type: typeOf(c),
      attribute: attrOf(c),
      attack: atkOf(c),
      defense: defOf(c),
      race: raceOf(c),
      status: c.disabled ? 1 : (c.status ?? 0),
      equipped: c.equipped,
      equipTarget: c.equipTarget,
      equippedTo,
    };
  }

  private toPublicEffect(entry: ChainEntry): PublicEffect {
    const effectIndex = entry.description >= entry.code * 16 && entry.description < entry.code * 16 + 16
      ? entry.description - entry.code * 16
      : 0;
    return {
      card: entry.code,
      effect: effectIndex,
      location: entry.location,
      owner: entry.controller,
      key: `${entry.controller}:${entry.code}:${entry.location}:${entry.sequence}:${entry.description}`,
      description: entry.description,
      sequence: entry.sequence,
      resolved: entry.resolved,
      targets: entry.targets,
      disabled: Boolean(entry.negated),
    };
  }

  private buildUtilityFrame(): UtilityFrame {
    const cards = this.cards.map(c => this.toUtilityCard(c));
    const chains = this.mem.chain.map(entry => this.toPublicEffect(entry));
    return {
      cards,
      chains,
      used: this.mem.usedThisTurn,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      turn: this.s.turn,
      lp: [this.s.lp[0], this.s.lp[1]],
      plannedSpecialSummons: this.hasRitualAccess() || this.canStartFiendsmithLine() || this.shouldHoldForBrandedFusion(),
    };
  }

  private topChainEntry(): ChainEntry | undefined {
    return this.mem.chain[this.mem.chain.length - 1];
  }

  private isTopChainOppAndUnnegated(): boolean {
    const top = this.topChainEntry();
    return Boolean(top && top.controller === 1 && !top.negated);
  }

  private oppEffectThreat(entry: ChainEntry): number {
    const pe = this.toPublicEffect(entry);
    const assessed = assessPublicEffect(pe);
    let score = assessed?.priority ?? 45;
    if (publicEffectClearsBoard(pe) || publicEffectClearsBackrow(pe)) score = Math.max(score, 95);
    if (publicEffectSpecialSummons(pe)) score = Math.max(score, 72);
    // Extra value if opponent is interrupting our Ritual / Barrier / Lo
    if (this.isOwnTurn() && this.mem.chain.some(c => c.controller === 0 && !c.negated)) {
      score = Math.max(score, 85);
    }
    return score;
  }

  private ownFieldMonsterValue(c: Card): number {
    if (c.code === VV.skullGuardian) return this.hasLoOnBoard() ? 160 : 120;
    if (c.code === VV.lo) return 115;
    if (c.code === VV.pendulumgraph) return 135;
    if (c.code === VV.sauravisRitual) return 125;
    if (c.code === VV.sauravisSage) return 110;
    if (c.code === VV.mirrorjade) return 145;
    if (c.code === VV.desirae) return 150;
    if (c.code === VV.highCaesar) return 140;
    if (c.code === VV.fenrir) return 120;
    if (c.code === VV.chaosAngel) return 135;
    if (c.code === VV.dynaMondo) return 105;
    if (c.code === VV.wingDragon) return 120;
    if (c.code === VV.spLittleKnight) return 110;
    if (c.code === VV.typhon) return 115;
    if (c.code === VV.diviner) return 85;
    if (c.code === VV.maximus) return 60;
    return 40 + Math.floor(atkOf(c) / 100);
  }

  private foeCardThreat(c: Card): number {
    const pc = this.toPublicCard(c);
    let score = publicFieldRemovalValue(pc);
    if (!isFaceUp(c)) {
      score = c.location === SZ ? 52 : 42;
    } else if (c.location === MZ) {
      score = Math.max(score, 45 + Math.floor(atkOf(c) / 80));
    } else if (c.location === SZ) {
      score = Math.max(score, 58);
    }
    return score;
  }

  private shouldHoldForBrandedFusion(): boolean {
    return this.hasInHand(VV.brandedFusion) && !this.mem.brandedFusionTurn && !this.mem.usedNonFusionExtraTurn && !this.mem.noExtraSummonTurn;
  }

  private canStartFiendsmithLine(): boolean {
    if (this.mem.noExtraSummonTurn || this.mem.brandedFusionTurn) return false;
    if (!this.hasInExtra(VV.requiem)) return false;
    return (
      (this.hasInHand(VV.engraver) && !this.mem.usedEngraverSearchTurn) ||
      (this.hasInHand(VV.tract) && !this.mem.usedTractTurn) ||
      this.hasOnBoard(VV.lurrie) ||
      this.hasOnBoard(VV.lacrimaCrimson) ||
      this.hasOnBoard(VV.engraver)
    );
  }

  // ==================== IDLE / MAIN PHASE / BATTLE / CHAIN COMMANDS ====================

  private taxedSummon(c: Card, inherent: boolean, desc: number): boolean {
    if (!this.isOwnTurn() || this.mem.drawLocked || this.mem.enemyDrawTaxes.size === 0) return false;
    const effectOrigins: Readonly<Record<number, number>> = {
      [VV.brandedFusion]: DECK, [VV.requiem]: DECK, [VV.sequence]: EXTRA,
      [VV.engraver]: GY, [VV.prayers]: HAND, [VV.saffira]: HAND,
      [VV.sauravisSage]: HAND, [VV.blessing]: HAND, [VV.trias]: GY,
      [VV.albion]: EXTRA, [VV.lubellionFusion]: EXTRA,
    };
    let origin = inherent ? c.location : effectOrigins[c.code];
    if (!inherent && c.code === VV.saffira && c.location !== GY) return false;
    if (!inherent && c.code === VV.engraver && c.location !== GY) return false;
    if (!inherent && c.code === VV.blessing && desc !== id(c.code, 2)) return false;
    if (!inherent && c.code === VV.sauravisSage && c.location === MZ) origin = DECK;
    if (!inherent && c.code === VV.trias) origin = c.location;
    if (!inherent && c.code === VV.prayers && c.location === GY) origin = this.hasRitualMonsterInHand() ? HAND : DECK;
    if (!inherent && c.code === VV.albion && c.location === GY) return false;
    if (!origin) return false;
    const taxes = this.mem.enemyDrawTaxes;
    const taxed = taxes.has(VV.maxx) || origin === HAND && taxes.has(84192580) ||
      (origin === DECK || origin === EXTRA) && taxes.has(42141493) ||
      (origin === GY || origin === BANISHED) && taxes.has(87126721);
    return taxed && (this.hasLoOnBoard() && this.board.some(c => c.code === VV.skullGuardian && !c.disabled));
  }

  private rememberCalledTarget(): void {
    const frame = this.buildUtilityFrame();
    const called = frame.cards.find(c => c.code === VV.called && c.controller === 0 && (c.location === SZ || c.location === HAND));
    if (!called) return;
    const code = drawInterruptionCounterTarget(called, frame) ?? calledEffectTarget(called, frame);
    const instance = code === undefined ? calledRevivalTargetInstance(called, frame) : undefined;
    this.mem.calledTarget = code !== undefined ? { code } : instance ? { code: instance.code, instance } : undefined;
  }

  private scoreLittleKnight(c: Card, desc: number): number {
    if (c.location !== MZ || c.disabled) return -100;
    const top = this.mem.chain.at(-1);
    if (desc === id(c.code, 0)) {
      const onField = this.foes.length + this.foeSz.length;
      const directDamage = this.board.filter(m => isFaceUp(m) && !isDefense(m)).reduce((sum, m) => sum + atkOf(m), 0);
      if (this.isOwnTurn() && this.s.turn > 1 && this.foes.length === 0 && directDamage >= this.s.lp[1]) return -100;
      return onField || this.foeGy.some(g => publicGraveRemovalValue(g) >= 40) ? 230 : -100;
    }
    if (desc !== id(c.code, 1) || top?.controller !== 1 || top.resolved || top.negated ||
      !this.foes.some(isFaceUp) && !(top.targets?.some(target => target.controller === 0 && target.location === MZ) &&
        this.board.filter(isFaceUp).length >= 2)) return -100;
    return 215;
  }

  private command(): Decision {
    if (this.p.opcode === 10) return this.battleCommand();
    if (this.p.opcode === 16) return this.chainCommand();

    const opts = this.options();
    const battle = opts.find(o => o.label === L.battle);
    if (battle && this.directLethal()) return this.emit({ value: battle.value }, 'enter Battle Phase for lethal');
    type ActionCand = { choice: Choice; score: number; card?: Card; reason: string };
    const cands: ActionCand[] = [];

    for (const o of opts) {
      if (o.label === L.shuffle) continue;
      if (o.label === L.activate || o.label === L.chain) {
        if (!o.card) continue;
        const c = this.detail(o.card);
        const desc = choiceDescription(o);
        const score = this.scoreMainActivate(c, desc);
        if (score > 0) cands.push({ choice: o, score, card: c, reason: `activate ${c.code}` });
      } else if (o.label === L.normal && o.card) {
        const c = this.detail(o.card);
        const score = this.scoreNormalSummon(c);
        if (score > 0) cands.push({ choice: o, score, card: c, reason: `normal summon ${c.code}` });
      } else if (o.label === L.special && o.card) {
        const c = this.detail(o.card);
        const score = this.scoreSpecialSummon(c);
        if (score > 0) cands.push({ choice: o, score, card: c, reason: `special summon ${c.code}` });
      } else if (o.label === L.repos && o.card) {
        const c = this.detail(o.card);
        const score = this.scoreReposition(c);
        if (score > 0) cands.push({ choice: o, score, card: c, reason: `reposition ${c.code}` });
      } else if (o.label === L.setSpell && o.card) {
        const c = this.detail(o.card);
        const score = this.scoreSpellSet(c);
        if (score > 0) cands.push({ choice: o, score, card: c, reason: `set backrow ${c.code}` });
      }
    }

    // Monster set only if completely bricked and no monsters on board
    if (this.board.length === 0 && cands.length === 0 && !this.hasInHand(VV.prayers)) {
      const msets = opts.filter(o => o.label === L.setMonster && o.card);
      const bestSet = ranked(msets, o => {
        const c = this.detail(o.card!);
        if (c.code === VV.lo || c.code === VV.diviner) return -50;
        return defOf(c) - atkOf(c) / 2;
      })[0];
      if (bestSet && bestSet.score > 0) {
        const c = this.detail(bestSet.item.card!);
        cands.push({ choice: bestSet.item, score: 5, card: c, reason: `set monster ${c.code}` });
      }
    }

    cands.sort((a, b) => b.score - a.score);
    const best = cands[0];

    if (best && best.score > 0) {
      if (best.card) {
        this.mem.lastActionCode = best.card.code;
        this.mem.lastActionDesc = choiceDescription(best.choice);
      }
      return this.emit({ value: best.choice.value }, best.reason, best.card?.code);
    }

    const battleOpt = opts.find(o => o.label === L.battle);
    const endOpt = opts.find(o => o.label === L.end);
    if (battleOpt && this.shouldEnterBattle()) {
      return this.emit({ value: battleOpt.value }, 'enter Battle Phase');
    }
    if (endOpt) {
      return this.emit({ value: endOpt.value }, 'end Main Phase');
    }
    if (battleOpt) {
      return this.emit({ value: battleOpt.value }, 'enter Battle Phase (only transition)');
    }
    return this.emit({ value: opts[0].value }, 'fallback offered main choice');
  }

  private scoreMainActivate(c: Card, desc: number): number {
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === VV.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (this.taxedSummon(c, false, desc)) return -300;
    if (this.canDominusBlock(c.code)) return -100;

    // 1. Free starters & searchers (no extra deck lock)
    if (c.code === VV.prePrep) return 260;

    // Barrier: activate face-up first, then search
    if (c.code === VV.barrier) {
      if (c.location === HAND) return this.hasInSz(VV.barrier) ? -10 : 255;
      if (c.location === SZ && !this.mem.usedBarrierSearchTurn) return 250;
      return -10;
    }

    // Kashtira Fenrir search effect on board
    if (c.code === VV.fenrir && c.location === MZ) return 245;

    // Branded Fusion: do before any non-fusion extra deck summon!
    if (c.code === VV.brandedFusion) {
      if (this.mem.usedNonFusionExtraTurn || this.mem.noExtraSummonTurn) return -50;
      return 248;
    }

    // Saffira hand effect: discard to send Prayers + search Ritual Monster
    if (c.code === VV.saffira && c.location === HAND && !this.mem.usedSaffiraHandTurn) {
      return 240;
    }

    // Pot of Prosperity: dig for starter/extender early (before Garura draw if possible)
    if (c.code === VV.prosperity) {
      if (this.extra.length < 3 || this.directLethal()) return -20;
      return this.hasLoOnBoard() && this.hasLightRitualOnBoard() ? -20 : this.hasRitualAccess() ? 145 : 235;
    }

    // Fiendsmith engine (run BEFORE Nadir / Maximus lock!)
    if (c.code === VV.engraver && c.location === HAND && !this.mem.usedEngraverSearchTurn) {
      return this.shouldHoldForBrandedFusion() ? 120 : 230;
    }
    if (c.code === VV.tract && c.location === HAND && !this.mem.usedTractTurn) {
      return this.shouldHoldForBrandedFusion() ? 115 : 228;
    }
    if (c.code === VV.requiem && c.location === MZ && desc === id(VV.requiem, 0) && !this.mem.usedRequiemTurn) {
      return 225;
    }
    if (c.code === VV.engraver && c.location === GY && !this.mem.usedEngraverReviveTurn) {
      return 218;
    }
    if (c.code === VV.sequence && c.location === MZ && desc === id(VV.sequence, 0) && !this.mem.usedSequenceFusionTurn) {
      return 216;
    }
    // Equip Requiem / Sequence to Desirae or Lacrima Mirror
    if ((c.code === VV.requiem || c.code === VV.sequence) && (c.location === GY || c.location === MZ)) {
      const equipTarget = this.board.some(m => isFaceUp(m) && (m.code === VV.desirae || m.code === VV.lacrimaMirror || m.code === VV.engraver));
      if (equipTarget && (desc === id(VV.requiem, 1) || desc === id(VV.sequence, 1))) {
        return c.location === GY ? 185 : (this.hasOnBoard(VV.desirae) ? 175 : -20);
      }
      return -20;
    }
    if (c.code === VV.agnumday && c.location === MZ) {
      return this.gy.some(m => isLightFiend(m) && (typeOf(m) & TYPE_LINK) === 0) ? 180 : -20;
    }
    if (c.code === VV.tract && c.location === GY) {
      return this.hasInExtra(VV.desirae) && this.hand.some(isLightFiend) ? 150 : -20;
    }
    if (c.code === VV.engraver && c.location === MZ && desc === id(VV.engraver, 1)) {
      return this.foes.length > 0 ? 170 : -30;
    }

    // Ritual Summon via Saffira GY (preferred over Prayers from hand to save card advantage!)
    if (c.code === VV.saffira && c.location === GY && !this.mem.usedSaffiraGyTurn) {
      if (this.hasRitualMonsterInHand() && this.hasRitualTributeAvailable()) {
        // Slightly prefer normal summoning Lo or Diviner first if we have no Lo on board/hand/GY
        if (!this.hasLoOnBoard() && !this.hasInGy(VV.lo) && this.hasInHand(VV.diviner) && !this.mem.usedDivinerTurn) {
          return 175;
        }
        return 212;
      }
      return -10;
    }

    // Ritual Summon via Prayers of the Voiceless Voice
    if (c.code === VV.prayers && (c.location === HAND || c.location === SZ)) {
      if (this.hasRitualMonsterInHand() && this.hasRitualTributeAvailable()) {
        if (!this.hasLoOnBoard() && !this.hasInGy(VV.lo) && this.hasInHand(VV.diviner) && !this.mem.usedDivinerTurn) {
          return 170;
        }
        return 205;
      }
      return -10;
    }

    // Voiceless Voice Blessing: activate face-up or recover VV card from GY/Banished
    if (c.code === VV.blessing) {
      if (c.location === HAND) return this.hasInSz(VV.blessing) ? -10 : 185;
      if (c.location === SZ && desc === id(VV.blessing, 1) && !this.mem.usedBlessingRecoverTurn) {
        return 190;
      }
      return -10;
    }

    // Voiceless Voice Radiance on field during our Main Phase
    if (c.code === VV.radiance && c.location === SZ && !this.mem.usedRadianceTurn) {
      if (desc === id(VV.radiance, 0)) {
        // Only spend Radiance ① on our own turn if we still need Lo or Ritual starter; otherwise save for opponent's turn pop!
        if (!this.hasLoOnBoard()) return 198;
        if (!this.hasLightRitualOnBoard() && !this.hasRitualMonsterInHand()) return 170;
        if (!this.hasOnBoard(VV.sauravisSage) && !this.hasLightRitualOnBoard()) return 145;
        return -20;
      }
      if (desc === id(VV.radiance, 1)) {
        // Pop opponent cards on our turn only if opponent has real threats and we have >= 1 Ritual
        if (this.lightRitualCountOnBoard() > 0 && (this.foes.length > 0 || this.foeSz.length > 0)) {
          const maxThreat = Math.max(...[...this.foes, ...this.foeSz].map(x => this.foeCardThreat(x)), 0);
          return maxThreat >= 60 ? 165 : -20;
        }
        return -20;
      }
    }

    // Trias Hierarchia in hand or GY: tribute Diviner (to trigger Diviner -> SS Lo!)
    if (c.code === VV.trias && (c.location === HAND || c.location === GY)) {
      if (this.hasOnBoard(VV.diviner) && !this.hasLoOnBoard()) return 208;
      if (this.board.filter(m => (raceOf(m) & RACE_FAIRY) !== 0 && m.code !== VV.lo).length >= 2) return 140;
      return -20;
    }

    // Nadir Servant (locks Extra Deck for rest of turn -> run AFTER Fiendsmith / Branded / Links!)
    if (c.code === VV.nadir) {
      if (this.shouldHoldForBrandedFusion() || this.canStartFiendsmithLine()) return 110;
      return 192;
    }

    // Dogmatika Maximus effect on board (sends 2 from Extra -> huge value!)
    if (c.code === VV.maximus && c.location === MZ && !this.mem.usedMaximusTurn) {
      if (this.shouldHoldForBrandedFusion() || this.canStartFiendsmithLine()) return 105;
      const hostileGy = this.foeGy.reduce((max, g) => Math.max(max, publicGraveRemovalValue(g)), 0);
      const ownSends = this.extra.filter(e => isExtraSendFodder(e.code));
      const benefit = ownSends.reduce((sum, e) => sum + (e.code === VV.ntss && this.foes.length === 0 && this.foeSz.length === 0 ? 0 : 1), 0);
      return benefit >= 2 && (hostileGy < 75 || !this.hasRitualAccess()) ? 188 : -20;
    }

    // Mirrorjade banish effect on our turn to clear big threat
    if (c.code === VV.mirrorjade && c.location === MZ && this.foes.length > 0) {
      const topFoe = Math.max(...this.foes.map(x => this.foeCardThreat(x)), 0);
      return topFoe >= 65 ? 172 : -15;
    }

    // TY-PHON bounce on our turn
    if (c.code === VV.typhon && c.location === MZ) return !effectDisabled(c) && this.foes.length ? 175 : -100;

    // M7 bounce foe monster or recover key monster from GY
    if (c.code === VV.m7 && c.location === MZ) {
      if (this.foes.length > 0) return 174;
      if (this.gy.some(m => m.code === VV.lo || m.code === VV.saffira || m.code === VV.sauravisRitual)) return 155;
      return -10;
    }

    // Skull Wagon in GY: banish self to pop opponent Spell/Trap
    if (c.code === VV.skullWagon && c.location === GY && this.foeSz.length > 0) return 168;

    // PSY-Framelord Omega in GY: recycle self + key card (e.g. Arc Light / Prayers / Lo)
    if (c.code === VV.psyOmega && c.location === GY) {
      return this.gy.some(g => g.code === VV.arcLight || g.code === VV.prayers || g.code === VV.ntss) ? 125 : -10;
    }

    // Bystial Magnamhut in hand (if Light/Dark in either GY)
    if (c.code === VV.magnamhut && c.location === HAND) {
      return this.foeGy.some(g => isMonster(g) && (attrOf(g) & (ATTR_LIGHT | ATTR_DARK)) !== 0) ? 160 : 90;
    }

    // Called by the Grave on our turn: only if opponent has dangerous GY monster
    if (c.code === VV.called && (c.location === HAND || c.location === SZ)) {
      const target = calledRevivalTargetInstance(this.toUtilityCard(c), this.buildUtilityFrame());
      return target ? 130 : -20;
    }

    // Lyna: revive opponent LIGHT monster in GY
    if (c.code === VV.lyna && c.location === MZ) return 158;

    // Anima: equip opponent monster in front of it
    if (c.code === VV.anima && c.location === MZ) return 176;

    // Desirae on our turn: only if opponent has face-up threat
    if (c.code === VV.desirae && c.location === MZ) {
      const hasOppFaceUp = [...this.foes, ...this.foeSz].some(isFaceUp);
      return hasOppFaceUp ? 166 : -30;
    }

    // Sauravis, Dragon Sage of the VV: don't randomly bounce on our own Main Phase
    if (c.code === VV.sauravisSage && c.location === MZ) return -30;

    // Dyna Mondo: don't tribute self on our own Main Phase unless desperate
    if (c.code === VV.dynaMondo && c.location === MZ) return -30;

    // Don't waste handtraps/quick-effects randomly in Main Phase
    if (
      c.code === VV.imperm || c.code === VV.ash || c.code === VV.maxx || c.code === VV.veiler ||
      c.code === VV.nibiru || c.code === VV.belle || c.code === VV.mourner ||
      c.code === VV.fuwalos || c.code === VV.purulia || c.code === VV.lancea ||
      c.code === VV.dominusPurge || c.code === VV.sauravisRitual || c.code === VV.skullGuardian ||
      c.code === VV.ipMasq || c.code === VV.spLittleKnight
    ) {
      return -50;
    }

    return 40;
  }

  private scoreNormalSummon(c: Card): number {
    const highLevel = [VV.fenrir, VV.engraver, VV.maximus, VV.magnamhut, VV.saffira, VV.sauravisSage, VV.trias];
    const guard = guardNormalSummon(c.code, highLevel.some(code => code === c.code) ? 5 : lvOf(c));
    if (guard !== undefined || [VV.mourner, VV.lancea].some(code => code === c.code)) return -300;
    // Diviner of the Herald: best normal summon when we have Arc Light / N'tss / Trias in Extra/Deck
    if (c.code === VV.diviner && !this.mem.usedDivinerTurn) {
      if (this.hasInExtra(VV.arcLight) || (this.foes.length > 0 && this.hasInExtra(VV.ntss))) {
        return 222;
      }
      return 160;
    }
    // Lo, the Prayers of the Voiceless Voice: core 1-card starter!
    if (c.code === VV.lo) {
      if (!this.hasLoOnBoard()) return 220;
      return 90;
    }
    // Crimson Tears Lacrima: 1-card Fiendsmith starter!
    if (c.code === VV.lacrimaCrimson && !this.mem.noExtraSummonTurn && !this.mem.brandedFusionTurn) {
      return 215;
    }
    // Fabled Lurrie: if we have Requiem in Extra and no better normal summon
    if (c.code === VV.lurrie && this.hasInExtra(VV.requiem) && !this.mem.noExtraSummonTurn && !this.mem.brandedFusionTurn) {
      return 195;
    }
    // Fallen of Albaz on Turn 2+ if opponent has fusion material
    if (c.code === VV.albaz && this.foes.length > 0 && this.hand.length >= 2) {
      return 178;
    }
    return 50;
  }

  private scoreSpecialSummon(c: Card): number {
    if (this.taxedSummon(c, true, 0)) return -300;
    // 1. Kashtira Fenrir: free 2400 body + search on empty board!
    if (c.code === VV.fenrir && c.location === HAND) return 265;

    // 2. Sauravis, Dragon Sage of the VV: SS from hand by shuffling 2 spells (incl. Ritual Spell)
    if (c.code === VV.sauravisSage && c.location === HAND) {
      return this.hasLoOnBoard() || this.hasLightRitualOnBoard() ? 196 : 150;
    }

    // 3. Dogmatika Maximus: SS from hand by banishing Extra monster from GY
    if (c.code === VV.maximus && c.location === HAND) {
      if (this.shouldHoldForBrandedFusion() || this.canStartFiendsmithLine()) return 108;
      return 190;
    }

    // Don't make non-fusion Extra Deck summons if we are holding Branded Fusion!
    if (c.location === EXTRA && (typeOf(c) & TYPE_FUSION) === 0 && this.shouldHoldForBrandedFusion()) {
      return -40;
    }

    if (c.code === VV.lacrimaMirror && c.location === EXTRA) {
      const equipped = this.sz.some(m => isMonster(m) && [VV.requiem, VV.sequence, VV.agnumday].some(code => code === m.code));
      return equipped && this.hasInExtra(VV.highCaesar) ? 221 : equipped ? 175 : -30;
    }
    if (c.code === VV.agnumday && c.location === EXTRA) {
      return this.hasInGy(VV.desirae) && this.board.filter(m => this.ownFieldMonsterValue(m) < 100).length >= 2 ? 219 : -30;
    }
    // 4. Fiendsmith Link / Xyz progression
    if (c.code === VV.requiem && c.location === EXTRA) {
      // Only link off Lurrie or Lacrima or Closed Heaven — NEVER link off Desirae!
      const fodder = this.board.some(m => m.code === VV.lurrie || m.code === VV.lacrimaCrimson || m.code === VV.closedHeaven);
      return fodder ? 224 : -30;
    }
    if (c.code === VV.sequence && c.location === EXTRA) {
      // Make Sequence when we have 2 bodies (e.g. Engraver + Lacrima/extra body) and haven't fused yet
      if (this.mem.usedSequenceFusionTurn) return -30;
      const canFuse = this.gy.filter(isLightFiend).length >= 1 && this.hasInExtra(VV.desirae);
      // Never sacrifice Skull Guardian or Lo for Sequence!
      const nonCoreBodies = this.board.filter(m => m.code !== VV.skullGuardian && m.code !== VV.lo && m.code !== VV.sauravisRitual && m.code !== VV.pendulumgraph && m.code !== VV.mirrorjade);
      return canFuse && nonCoreBodies.length >= 2 ? 217 : -30;
    }
    if (c.code === VV.highCaesar && c.location === EXTRA) {
      const lv6Fiends = this.board.filter(m => isFaceUp(m) && lvOf(m) === 6 && (raceOf(m) & RACE_FIEND) !== 0);
      return lv6Fiends.length >= 2 ? 214 : -30;
    }
    if (c.code === VV.m7 && c.location === EXTRA) {
      const lv6s = this.board.filter(m => isFaceUp(m) && lvOf(m) === 6 && m.code !== VV.sauravisRitual);
      return lv6s.length >= 2 && this.foes.length > 0 ? 172 : -30;
    }
    if (c.code === VV.closedHeaven && c.location === EXTRA) {
      if (!this.hasInExtra(VV.requiem)) return -30;
      const nonCoreBodies = this.board.filter(m =>
        m.code !== VV.skullGuardian && m.code !== VV.lo && m.code !== VV.sauravisRitual &&
        m.code !== VV.pendulumgraph && m.code !== VV.desirae && m.code !== VV.highCaesar && m.code !== VV.mirrorjade
      );
      return nonCoreBodies.length >= 2 ? 160 : -30;
    }

    // 5. Chaos Angel (Lv10 LIGHT+DARK or LIGHT+LIGHT Synchro: e.g. Diviner(Lv6)+Lacrima(Lv4) or Lo(Lv1)+Trias(Lv9)!)
    if (c.code === VV.chaosAngel && c.location === EXTRA) {
      if (this.hasLoOnBoard() && this.hasOnBoard(VV.trias)) return 200;
      if (this.foes.length > 0 && this.board.length >= 2) {
        // Don't synchro away our only Skull Guardian unless opponent has huge unbreakable threat
        const hasOtherFodder = this.board.filter(m => m.code !== VV.skullGuardian).length >= 2;
        return hasOtherFodder ? 182 : -20;
      }
      return -20;
    }

    // 6. Dyna Mondo (Link-2 with Ritual Monster): great when opponent has threat to spin OR we want GY revival
    if (c.code === VV.dynaMondo && c.location === EXTRA) {
      if (this.foes.length > 0 || this.foeSz.length > 0) {
        // Don't sacrifice Skull Guardian if we have no way to revive/keep negation unless clearing boss
        const nonCore = this.board.filter(m => m.code !== VV.lo && m.code !== VV.skullGuardian);
        if (nonCore.length >= 1 && this.hasInGy(VV.skullGuardian)) return 168;
        if (this.foes.some(f => atkOf(f) > 3000)) return 165;
      }
      return -25;
    }

    // 7. S:P Little Knight: strong Turn 2+ removal or Turn 1 endboard with leftover bodies
    if (c.code === VV.spLittleKnight && c.location === EXTRA) {
      const fodder = this.board.filter(m =>
        m.code !== VV.skullGuardian && m.code !== VV.lo && m.code !== VV.sauravisRitual &&
        m.code !== VV.pendulumgraph && m.code !== VV.desirae && m.code !== VV.highCaesar &&
        m.code !== VV.mirrorjade && m.code !== VV.fenrir && m.code !== VV.sauravisSage && m.code !== VV.chaosAngel
      );
      if (fodder.length >= 2) return this.foes.length > 0 || this.foeSz.length > 0 ? 174 : 135;
      return -30;
    }

    // 8. I:P Masquerena with leftover non-core bodies
    if (c.code === VV.ipMasq && c.location === EXTRA) {
      const fodder = this.board.filter(m =>
        m.code !== VV.skullGuardian && m.code !== VV.lo && m.code !== VV.sauravisRitual &&
        m.code !== VV.pendulumgraph && m.code !== VV.desirae && m.code !== VV.highCaesar &&
        m.code !== VV.mirrorjade && m.code !== VV.fenrir && m.code !== VV.sauravisSage && m.code !== VV.chaosAngel
      );
      return fodder.length >= 2 && this.hasInExtra(VV.spLittleKnight) ? 142 : -30;
    }

    // 9. TY-PHON: emergency comeback on Turn 2+ when we have no strong board and opponent has >= 3000 ATK boss
    if (c.code === VV.typhon && c.location === EXTRA) {
      if (this.s.turn === 1) return -50;
      if (this.hasLightRitualOnBoard() && this.hasLoOnBoard()) return -40;
      if (this.foes.some(f => atkOf(f) >= 2800)) return 155;
      return -30;
    }

    // 10. Anima / Almiraj / Secure Gardna: only if we need GY extra monster for Maximus or Anima can steal!
    if (c.code === VV.anima && c.location === EXTRA) {
      if (this.foes.length > 0 && this.hasOnBoard(VV.lo) && this.hasRitualAccess()) return 145;
      return -30;
    }
    if (c.code === VV.almiraj && c.location === EXTRA) {
      // Useful if we have Maximus in hand and no Extra monster in GY yet
      if (this.hasInHand(VV.maximus) && !this.gy.some(isExtraMonster) && this.board.some(m => m.code !== VV.lo && atkOf(m) <= 1000)) {
        return 152;
      }
      return -30;
    }
    if (c.code === VV.secureGardna && c.location === EXTRA) {
      if (this.hasOnBoard(VV.almiraj) && this.hasInHand(VV.maximus) && !this.gy.some(isExtraMonster)) return 154;
      return -30;
    }

    // 11. Underworld Goddess: use the opposing boss as one of the four or five materials
    if (c.code === VV.underworldGoddess && c.location === EXTRA) {
      return goddessMaterials([...this.board, ...this.foes])?.some(x => x.controller === 1 &&
        (x.attack ?? 0) >= 3000) ? 162 : -30;
    }

    return -20;
  }

  private scoreReposition(c: Card): number {
    if (this.s.turn === 1) {
      // On Turn 1, keep Lo in Defense so it doesn't take 4000 battle damage if Barrier is popped
      if (c.code === VV.lo && !isDefense(c)) return 45;
      return -10;
    }
    // On Turn 2+, switch high-ATK monsters from Defense to Attack if we want to battle
    if (isDefense(c) && atkOf(c) >= 1800 && this.s.phase === 0x04) return 75;
    if (!isDefense(c) && atkOf(c) <= 600 && defOf(c) >= 1000 && this.foes.length > 0) return 35;
    return -10;
  }

  private scoreSpellSet(c: Card): number {
    // Always set Radiance, Infinite Impermanence, Dominus Purge, Called by the Grave!
    if (c.code === VV.radiance) return 85;
    if (c.code === VV.called) return 78;
    if (c.code === VV.imperm) return 72;
    if (c.code === VV.dominusPurge) return 70;
    // Don't blindly set Prayers/Nadir/Branded Fusion/Pre-Prep
    return -20;
  }

  private directLethal(): boolean {
    return this.s.turn > 1 && this.foes.length === 0 && !this.mem.directAttackLocked &&
      this.board.filter(c => isFaceUp(c) && !isDefense(c)).reduce((sum, c) => sum + atkOf(c), 0) >=
        this.s.lp[1] * (this.mem.damageHalved ? 2 : 1);
  }

  private shouldEnterBattle(): boolean {
    if (this.s.turn === 1) return false;
    const attackers = this.board.filter(c => isFaceUp(c) && !isDefense(c) && atkOf(c) > 0);
    if (attackers.length === 0) return false;
    return attackers.some(c => this.attackScore(c) > 0);
  }

  // ==================== BATTLE PHASE ====================

  private battleCommand(): Decision {
    this.mem.lastAttacker = null;
    const opts = this.options();
    for (const o of opts) {
      if ((o.label === L.activate || o.label === L.chain) && o.card) {
        const c = this.detail(o.card);
        if ((c.code === VV.fenrir || c.code === VV.mirrorjade || c.code === VV.desirae) &&
          (this.foes.length > 0 || c.code !== VV.mirrorjade && this.foeSz.length > 0)) {
          this.mem.lastActionCode = c.code;
          this.mem.lastActionDesc = choiceDescription(o);
          return this.emit({ value: o.value }, `battle activate ${c.code}`, c.code);
        }
      }
    }

    const attacks = opts.filter(o => o.label === L.attack && o.card);
    if (attacks.length > 0) {
      const scored = ranked(attacks, o => this.attackScore(this.detail(o.card!)));
      if (scored[0] && scored[0].score > 0) {
        const a = this.detail(scored[0].item.card!);
        this.mem.lastAttacker = a;
        return this.emit({ value: scored[0].item.value }, `attack with ${a.code}`, a.code);
      }
    }

    const m2 = opts.find(o => o.label === L.main2);
    if (m2) return this.emit({ value: m2.value }, 'proceed to Main Phase 2');
    const end = opts.find(o => o.label === L.end);
    if (end) return this.emit({ value: end.value }, 'end Battle Phase');
    return this.emit({ value: opts[0].value }, 'fallback battle choice');
  }

  private attackScore(a: Card): number {
    const myAtk = atkOf(a);
    if (this.foes.length === 0) return !this.mem.directAttackLocked && myAtk > 0 ? 100 + myAtk / 100 : -10;
    const bestTarget = Math.max(...this.foes.map(f => this.attackTargetScore(a, f)), -100);
    if (bestTarget > 0) {
      // Attack with Fenrir first to trigger banish! Otherwise weakest killer first (or strongest if direct)
      const fenrirBonus = a.code === VV.fenrir ? 60 : 0;
      return bestTarget + fenrirBonus;
    }
    return -10;
  }

  private attackTargetScore(attacker: Card, target: Card): number {
    const myAtk = atkOf(attacker);
    const oppVal = publicBattleAttackValue(this.toUtilityCard(attacker), this.toUtilityCard(target), {
      cards: this.cards.map(c => this.toUtilityCard(c)),
    });
    if (oppVal <= 0 && isFaceUp(target)) return oppVal;
    if (!isFaceUp(target)) {
      return myAtk >= 1800 ? 65 : myAtk >= 1200 ? 30 : -10;
    }
    const stat = isDefense(target) ? defOf(target) : atkOf(target);
    if (myAtk > stat) {
      return Math.max(oppVal, 80 + Math.floor((myAtk - stat) / 100));
    }
    if (!isDefense(target) && myAtk === stat && attacker.code !== VV.skullGuardian && attacker.code !== VV.lo) {
      return stat >= 2500 ? 25 : -10;
    }
    return -50;
  }

  // ==================== CHAIN / RESPONSE ====================

  private chainCommand(): Decision {
    const opts = this.options();
    const acts = opts.filter(o => (o.label === L.activate || o.label === L.chain) && o.card);
    const passOpt = opts.find(o => o.label === L.pass || o.value === -1);

    if (acts.length === 0) {
      return this.emit({ value: passOpt?.value ?? -1 }, 'decline empty chain');
    }

    const scored = ranked(acts, o => {
      const c = this.detail(o.card!);
      const desc = choiceDescription(o);
      return this.scoreChainActivate(c, desc);
    });

    if (scored[0] && scored[0].score > 0) {
      const chosen = scored[0].item;
      const c = this.detail(chosen.card!);
      this.mem.lastActionCode = c.code;
      this.mem.lastActionDesc = choiceDescription(chosen);
      return this.emit({ value: chosen.value }, `chain activate ${c.code}`, c.code);
    }

    if (passOpt && !this.p.forced) {
      return this.emit({ value: passOpt.value }, 'pass chain window');
    }

    const chosen = scored[0].item;
    const c = this.detail(chosen.card!);
    this.mem.lastActionCode = c.code;
    this.mem.lastActionDesc = choiceDescription(chosen);
    return this.emit({ value: chosen.value }, `forced chain activate ${c.code}`, c.code);
  }

  private scoreChainActivate(c: Card, desc: number): number {
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === VV.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (this.canDominusBlock(c.code)) return -100;

    if (c.code === VV.mirrorjade && desc === id(c.code, 1) && (c.location === GY || c.location === BANISHED)) return 245;
    if (c.code === VV.pendulumgraph && c.location === SZ && desc === id(c.code, 0)) return 250;
    if (c.code === VV.lacrimaMirror) return c.location === MZ && desc === id(c.code, 0) ? 232 : -20;

    // 1. Always trigger free mandatory/advantage triggers!
    if (c.code === VV.lo && (c.location === MZ || c.location === GY)) return 260;
    if (c.code === VV.skullGuardian && (desc === id(VV.skullGuardian, 0) || (desc === 0 && !this.isTopChainOppAndUnnegated()))) return 255; // Ritual summon search
    if (c.code === VV.diviner && (c.location === MZ || c.location === GY || c.location === BANISHED)) return 252;
    if (c.code === VV.arcLight && c.location === GY) return 258; // Search Ritual!
    if (c.code === VV.garura && c.location === GY) return this.mem.usedProsperityTurn ? -50 : 254;
    if (c.code === VV.ntss && c.location === GY) return (this.foes.length > 0 || this.foeSz.length > 0) ? 250 : -20;
    if (c.code === VV.windPegasus && c.location === GY) return (this.foes.length > 0 || this.foeSz.length > 0) ? 248 : -20;
    if (c.code === VV.lurrie && c.location === GY) return 246;
    if (c.code === VV.lacrimaCrimson && c.location === MZ) return 245;
    if (c.code === VV.albion && (c.location === MZ || c.location === GY)) return 244;
    if (c.code === VV.lubellionFusion && c.location === MZ) return 243;
    if (c.code === VV.chaosAngel && c.location === MZ && (this.foes.length > 0 || this.foeSz.length > 0)) return 242;
    if (c.code === VV.dynaMondo && c.location === MZ && this.s.turnPlayer === 0) {
      // Link summon trigger: spin opponent card!
      return (this.foes.length > 0 || this.foeSz.length > 0) ? 240 : -20;
    }
    if (c.code === VV.prayers && c.location === GY) return 245; // Floating Ritual Monster from Deck!
    if (c.code === VV.desirae && c.location === GY && (this.foes.length > 0 || this.foeSz.length > 0)) return 238;
    if (c.code === VV.fenrir && c.location === MZ && (this.foes.length > 0 || this.foeSz.length > 0)) return 235;
    // 2. Voiceless Voice Negates & Quick Interruptions!
    // Skull Guardian Omni-Negate (desc = id(VV.skullGuardian, 1) OR 0 when single effect offered in response to opponent)
    if (c.code === VV.skullGuardian && (desc === id(VV.skullGuardian, 1) || desc === 0)) {
      if (!this.isTopChainOppAndUnnegated()) return -50;
      const top = this.topChainEntry()!;
      if (publicActivationNegationProtected(this.toPublicEffect(top))) {
        return -50;
      }
      const threat = this.oppEffectThreat(top);
      return threat >= 45 ? 225 + threat : -20;
    }

    // Odd-Eyes Pendulumgraph Dragon Spell Negate!
    if (c.code === VV.pendulumgraph && c.location === MZ) {
      if (!this.isTopChainOppAndUnnegated()) return -50;
      const top = this.topChainEntry()!;
      const threat = this.oppEffectThreat(top);
      return threat >= 45 ? 218 + threat : -20;
    }

    // Sauravis, the Ancient and Ascended
    if (c.code === VV.sauravisRitual) {
      if (c.location === HAND) {
        // Hand negate targeting our monster -> ALWAYS protect Skull Guardian / Lo / key boss!
        return this.isTopChainOppAndUnnegated() ? 235 : -30;
      }
      if (c.location === MZ) {
        // Field bounce to negate Special Summon -> negate big Extra Deck / boss SS!
        return 210;
      }
    }

    // Sauravis, Dragon Sage of the VV (bounce self when opp activates effect -> SS Skull Guardian/Sauravis/Pendulumgraph!)
    if (c.code === VV.sauravisSage && c.location === MZ) {
      if (!this.isOwnTurn() || this.isTopChainOppAndUnnegated()) {
        if (!this.hasOnBoard(VV.skullGuardian)) return 225;
        if (!this.hasOnBoard(VV.sauravisRitual) && !this.hasOnBoard(VV.pendulumgraph)) return 195;
      }
      return -20;
    }

    // DDD Wave High King Caesar (negate Special Summon effect!)
    if (c.code === VV.highCaesar && c.location === MZ) {
      if (!this.isTopChainOppAndUnnegated()) return -50;
      const top = this.topChainEntry()!;
      return 216 + this.oppEffectThreat(top);
    }

    // Fiendsmith Desirae Quick Negate!
    if (c.code === VV.desirae && c.location === MZ) {
      const oppFaceUp = [...this.foes, ...this.foeSz].filter(isFaceUp);
      if (oppFaceUp.length === 0) return -30;
      if (this.isTopChainOppAndUnnegated()) {
        const top = this.topChainEntry()!;
        if (top.location === MZ || top.location === SZ) return 212 + this.oppEffectThreat(top);
      }
      if (!this.isOwnTurn() && oppFaceUp.some(x => this.foeCardThreat(x) >= 65)) return 175;
      return -20;
    }

    // Mirrorjade Quick Banish!
    if (c.code === VV.mirrorjade && c.location === MZ && this.foes.length > 0) {
      if (!this.isOwnTurn()) {
        const maxFoe = Math.max(...this.foes.map(x => this.foeCardThreat(x)), 0);
        return maxFoe >= 55 ? 195 : -15;
      }
      return -20;
    }

    // Voiceless Voice Radiance on opponent's turn
    if (c.code === VV.radiance && c.location === SZ && !this.mem.usedRadianceTurn) {
      if (desc === id(VV.radiance, 1)) {
        const ritualCnt = this.lightRitualCountOnBoard();
        if (ritualCnt > 0 && (this.foes.length > 0 || this.foeSz.length > 0)) {
          const oppTotal = this.foes.length + this.foeSz.length;
          const maxThreat = Math.max(...[...this.foes, ...this.foeSz].map(x => this.foeCardThreat(x)), 0);
          if (!this.isOwnTurn() && (oppTotal >= ritualCnt || maxThreat >= 68 || this.isBattlePhase())) {
            return 192;
          }
        }
        return -20;
      }
      if (desc === id(VV.radiance, 0)) {
        if (!this.isOwnTurn() && !this.hasLoOnBoard()) return 188;
        if (!this.isOwnTurn() && !this.hasOnBoard(VV.sauravisSage) && this.s.phase === 0x04) return 140;
        return -20;
      }
    }

    // Voiceless Voice Blessing ②: Ritual Summon on opponent's turn when non-ritual monster summoned!
    if (c.code === VV.blessing && c.location === SZ && desc === id(VV.blessing, 2) && !this.mem.usedBlessingRitualTurn) {
      if (this.hasRitualMonsterInHand() && this.hasRitualTributeAvailable()) return 205;
      return -20;
    }

    // Dyna Mondo opponent turn Quick Effect: tribute self to revive Skull Guardian / Sauravis from GY!
    if (c.code === VV.dynaMondo && c.location === MZ && !this.isOwnTurn()) {
      if (this.gy.some(isLightWarriorOrDragonRitual)) return 190;
      return -20;
    }

    // Crimson Tears Lacrima GY Quick Effect on opponent's turn: revive Sequence / Agnumday / Requiem!
    if (c.code === VV.lacrimaCrimson && c.location === GY && !this.isOwnTurn()) {
      return this.gy.some(m => m.code === VV.agnumday || m.code === VV.sequence || m.code === VV.requiem) ? 165 : -20;
    }

    // I:P Masquerena on opponent's turn -> Link into S:P Little Knight!
    if (c.code === VV.ipMasq && c.location === MZ && !this.isOwnTurn()) {
      const nonCore = this.board.filter(m => m.code !== VV.skullGuardian && m.code !== VV.lo);
      if (nonCore.length >= 2 && (this.foes.length > 0 || this.foeSz.length > 0)) return 168;
      return -20;
    }

    // 3. Handtraps & Generic Quick Interruptions via SharedUtilityPolicy!
    const frame = this.buildUtilityFrame();
    const uc = this.toUtilityCard(c);
    if (isDrawTax(c.code)) {
      if (this.isOwnTurn() || this.mem.drawLocked || this.s.phase >= 0x100) return -20;
      if (c.code === VV.maxx) {
        const pending = frame.chains.at(-1);
        return pending && pending.owner === 1 && !pending.disabled && !pending.resolved && publicEffectSpecialSummons(pending)
          ? 228 : this.s.phase === 0x04 && !pending ? 155 : -20;
      }
      const score = drawHandTrapScore(uc, frame, {
        drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.ownDrawTax,
        opponentDrawTaxActive: this.mem.enemyDrawTaxes.size > 0, canContinueWithoutSearch: false,
      }) ?? -20;
      const pending = frame.chains.at(-1);
      if (score <= 0 || !isDrawTax(c.code) || !pending || pending.owner !== 1 || pending.resolved || pending.disabled) return score;
      const effect = sharedCounterRegistry.effects.find(entry => entry.card === pending.card &&
        (!entry.locations || entry.locations.includes(pending.location)) &&
        (entry.descriptions?.includes(pending.description ?? -1) ||
          pending.description === id(entry.card, entry.effect) || entry.descriptionZero && pending.description === 0));
      const origins = effect?.tags.filter(tag => ['deck_special', 'extra_special', 'hand_special', 'grave_special',
        'banished_special'].includes(tag));
      if (!origins?.length) return score;
      const coverage = c.code === VV.fuwalos ? ['deck_special', 'extra_special'] :
        c.code === VV.purulia ? ['hand_special'] : ['grave_special', 'banished_special'];
      return origins.every(tag => coverage.includes(tag)) ? score + 90 :
        origins.every(tag => !coverage.includes(tag)) ? -20 : score;
    }

    if (c.code === VV.ash || c.code === VV.imperm || c.code === VV.nibiru) {
      const htScore = standardHandTrapScore(uc, frame, {
        stopDraw: () => this.hasRitualAccess() || this.canStartFiendsmithLine() || this.shouldHoldForBrandedFusion(),
        protectBoard: this.hasLightRitualOnBoard(),
        preserveLightRoute: true,
        priorityFieldTargets: new Set<number>(),
        minimumAshThreat: 50,
      });
      return htScore !== undefined && htScore > 0 ? 150 + htScore : -20;
    }

    if (c.code === VV.veiler || c.code === VV.belle || c.code === VV.mourner) {
      const addScore = additionalHandTrapScore(uc, frame, {});
      if (addScore !== undefined && addScore > 0) return 150 + addScore;
      if (c.code === VV.veiler || c.code === VV.mourner) {
        if (!this.isOwnTurn() && this.foes.some(f => isFaceUp(f) && publicNegationTargetValue(this.toPublicCard(f)) >= 55)) {
          return 175;
        }
      }
      return -20;
    }

    if (c.code === VV.dominusPurge) {
      if (!this.isTopChainOppAndUnnegated()) return -40;
      const top = this.topChainEntry()!;
      const effect = sharedCounterRegistry.effects.find(entry => entry.card === top.code &&
        (!entry.locations || entry.locations.includes(top.location)) &&
        (entry.descriptions?.includes(top.description) || top.description === id(top.code, entry.effect) ||
          entry.descriptionZero && top.description === 0));
      const localSearch = top.code === VV.prePrep || top.code === VV.barrier && top.description === id(VV.barrier, 0) ||
        top.code === VV.saffira && top.location === HAND;
      if (!localSearch && !effect?.tags.some(tag => tag === 'deck_to_hand' || tag === 'draw')) return -40;
      const opportunityCost = c.location === HAND && this.hand.some(h => h.code === VV.ash || h.code === VV.magnamhut) ? 30 : 0;
      const threat = Math.max(localSearch ? 80 : 0, this.oppEffectThreat(top));
      return threat >= 55 + opportunityCost ? 198 + threat - opportunityCost : -20;
    }

    if (c.code === VV.called) {
      const drawCounter = drawInterruptionCounterTarget(uc, frame);
      if (drawCounter) return 232;
      const effTarget = calledEffectTarget(uc, frame);
      if (effTarget) return 205;
      return calledRevivalTargetInstance(uc, frame) ? 200 : -20;
    }

    if (c.code === VV.lancea && !this.isOwnTurn()) {
      // Drop Lancea against banish-heavy decks or in Main Phase 1
      if (this.isTopChainOppAndUnnegated() || (this.s.phase === 0x04 && this.foes.length > 0)) return 140;
      return -20;
    }

    if (c.code === VV.magnamhut && c.location === HAND) {
      if (this.foeGy.some(g => isMonster(g) && (attrOf(g) & (ATTR_LIGHT | ATTR_DARK)) !== 0)) {
        return this.isTopChainOppAndUnnegated() ? 178 : (!this.isOwnTurn() && this.s.phase === 0x04 ? 145 : -20);
      }
      return -20;
    }

    return -10;
  }

  // ==================== EFFECT YES/NO & YES/NO & OPTIONS ====================

  private effectYn(): Decision {
    const code = resolvePromptCardCode(this.p);
    const offered = this.p.card;
    const description = this.p.description ?? offered?.description;
    if (!code || !integer(description)) this.fail('missing native effect confirmation');
    const d = artworkDescription(description);
    const c = offered?.location && integer(offered.sequence)
      ? this.detail({ ...offered, code })
      : ranked(this.cards.filter(c => c.controller === (offered?.controller ?? this.p.player ?? 0) &&
          c.code === code && c.location !== DECK && c.location !== EXTRA &&
          (offered?.location ? c.location === offered.location : code !== VV.skullGuardian || c.location === MZ)),
        c => this.scoreChainActivate(c, d))[0]?.item;
    if (!c) this.fail('no source card for native effect confirmation');
    const score = this.scoreChainActivate(c, d);
    if (score > 0) {
      this.mem.lastActionCode = c.code;
      this.mem.lastActionDesc = d;
      return this.emit({ value: 1 }, `confirm optional effect ${c.code}`, c.code);
    }
    return this.emit({ value: 0 }, `decline optional effect ${c.code}`, c.code);
  }

  private confirmation(): Decision {
    const d = artworkDescription(this.p.description ?? 0);
    // Saffira ①: "Add 1 LIGHT Warrior/Dragon Ritual Monster from Deck/GY to hand?" -> YES!
    if (d === id(VV.saffira, 1)) return this.emit({ value: 1 }, 'Saffira search Ritual Monster', VV.saffira);
    // Odd-Eyes Pendulumgraph: "Special Summon Odd-Eyes from Extra Deck?" -> YES!
    if (d === id(VV.pendulumgraph, 2)) return this.emit({ value: 1 }, 'Pendulumgraph SS Odd-Eyes', VV.pendulumgraph);
    // Trias Hierarchia: destroy opponent card / draw 2 -> YES!
    if (d === id(VV.trias, 1) || d === id(VV.trias, 2)) return this.emit({ value: 1 }, 'Trias bonus effect', VV.trias);
    // DDD Wave High King Caesar ATK boost -> YES!
    if (d === id(VV.highCaesar, 1)) return this.emit({ value: 1 }, 'High Caesar ATK boost', VV.highCaesar);
    // Battle follow-up prompts (30 = replay / 31 = direct attack)
    if (d === 30 || d === 31) {
      const a = this.mem.lastAttacker;
      const yes = !!a && (d === 31 ? !this.mem.directAttackLocked && atkOf(a) > 0 : this.attackScore(a) > 0);
      return this.emit({ value: yes ? 1 : 0 }, 'battle confirmation');
    }
    return this.emit({ value: 1 }, `confirm prompt ${d}`);
  }

  private option(): Decision {
    const opts = this.options();

    // Voiceless Voice Radiance: descriptionId 1190 = Add to hand, 1152 = Special Summon (also match localized labels)
    const optVal = (o: Choice) => artworkDescription(o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : o.value));
    const isAddHand = (o: Choice) => optVal(o) === 1190 || o.label.includes('手卡') || o.label.includes('手牌') || o.label.toLowerCase().includes('hand');
    const isSpSummon = (o: Choice) => optVal(o) === 1152 || o.label.includes('特殊召唤') || o.label.toLowerCase().includes('special');
    if (opts.some(isAddHand) && opts.some(isSpSummon)) {
      const preferSs = !this.hasLoOnBoard() || (!this.hasOnBoard(VV.sauravisSage) && this.hasInHand(VV.saffira));
      const hit = opts.find(preferSs ? isSpSummon : isAddHand) ?? opts[0];
      return this.emit({ value: hit.value }, preferSs ? 'Radiance Special Summon' : 'Radiance Add to Hand', VV.radiance);
    }

    // Pot of Prosperity: id(84211599, 1) = banish 6, id(84211599, 0) = banish 3
    if (opts.some(o => optVal(o) === id(VV.prosperity, 1))) {
      const expendable = this.extra.filter(c => ![VV.albion, VV.mirrorjade, VV.requiem, VV.desirae, VV.highCaesar, VV.arcLight]
        .some(code => code === c.code)).length;
      const wantSix = this.extra.length >= 10 && (expendable >= 6 || !this.hasRitualAccess());
      const three = opts.find(o => optVal(o) === id(VV.prosperity, 0));
      const six = opts.find(o => optVal(o) === id(VV.prosperity, 1));
      const hit = wantSix ? six ?? three : three ?? six;
      if (!hit) this.fail('no legal Prosperity mode');
      return this.emit({ value: hit.value }, hit === six ? 'Prosperity banish 6' : 'Prosperity banish 3', VV.prosperity);
    }

    if (opts.some(o => [1, 2].some(mode => optVal(o) === id(VV.lacrimaMirror, mode)))) {
      const draw = opts.find(o => optVal(o) === id(VV.lacrimaMirror, 2));
      const equip = opts.find(o => optVal(o) === id(VV.lacrimaMirror, 1));
      const hit = this.mem.drawLocked || this.mem.usedProsperityTurn ? equip ?? draw : draw ?? equip;
      if (!hit) this.fail('no recognized legal Lacrima mode');
      return this.emit({ value: hit.value }, 'Lacrima equip or draw', VV.lacrimaMirror);
    }

    // M7: target field (2) vs GY (3)
    if (opts.some(o => optVal(o) === id(VV.m7, 2)) && opts.some(o => optVal(o) === id(VV.m7, 3))) {
      const target = this.foes.length > 0 ? id(VV.m7, 2) : id(VV.m7, 3);
      const hit = opts.find(o => optVal(o) === target) ?? opts[0];
      return this.emit({ value: hit.value }, 'M7 choose bounce zone', VV.m7);
    }

    return this.emit({ value: opts[0].value }, 'choose first offered option');
  }

  // ==================== CARD SELECTION / TRIBUTE / UNSELECT / SUM ====================

  private selectCards(): Decision {
    const rawCards = (this.p.cards ?? []).map(c => this.detail(c));
    const selected = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;

    if (this.p.opcode === 20) return this.selectTributes(rawCards, min, max);

    // Special handling for opcode 26 (MSG_SELECT_UNSELECT_CARD: finish with { cancel: true }, pick with { indices: [idx] })
    if (this.p.opcode === 26) {
      if (this.p.finishable && selected.length >= Math.max(1, min)) {
        if (this.shouldFinishUnselect(selected, rawCards)) {
          return this.emit({ cancel: true }, 'finish unselect card group');
        }
      }
      if (rawCards.length === 0) {
        if (this.p.finishable || this.p.cancelable) return this.emit({ cancel: true }, 'finish/cancel empty unselect');
        this.fail('no cards in selectUnselectCard');
      }
      const scored = ranked(rawCards, c => this.scoreCardPick(c, rawCards, selected));
      if (this.p.finishable && scored[0].score <= 0 && selected.length >= min) {
        return this.emit({ cancel: true }, 'finish unselect because remaining candidates are negative');
      }
      return this.emit({ indices: [scored[0].index] }, `unselect pick ${scored[0].item.code}`, scored[0].item.code);
    }

    if (rawCards.length === 0) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'cancel empty selectCard');
      this.fail('no candidates in selectCard');
    }

    if (this.activeSourceCode() === VV.spLittleKnight && this.activeSourceDesc() === id(VV.spLittleKnight, 0) &&
      expandFieldFirstSelection(this.p, Number(this.p.hint ?? 0)) && rawCards.every(c => c.controller === 0) &&
      this.foeGy.some(g => publicGraveRemovalValue(g) >= 40)) {
      return this.emit({ cancel: true }, 'expand S:P selection to the opponent graveyard');
    }
    const attacker = this.mem.lastAttacker;
    if (this.p.opcode === 15 && attacker &&
      (!this.p.code && (this.p.hint === undefined || this.p.hint === '请选择卡片') ||
        Number(this.p.hint) === 549 || String(this.p.hint).includes('攻击')) &&
      isBattleAttackTargetPrompt(this.isOwnTurn(), this.isBattlePhase(), this.mem.chain.length, min, max, rawCards)) {
      const best = ranked(rawCards, c => this.attackTargetScore(attacker, c))[0];
      if (best.score <= 0 && this.p.cancelable) return this.emit({ cancel: true }, 'cancel attack without a safe target');
      return this.emit({ indices: [best.index] }, 'choose attack target', best.item.code);
    }
    const scored = ranked(rawCards, c => this.scoreCardPick(c, rawCards, selected));
    const src = this.activeSourceCode();
    const want = this.desiredPickCount(src, min, max, scored);
    const chosen = scored.slice(0, Math.min(want, rawCards.length));
    return this.emit({ indices: chosen.map(x => x.index) }, `select ${chosen.length} card(s) for ${src || 'prompt'}`, chosen[0]?.item.code);
  }

  private selectTributes(cards: Card[], min: number, max: number): Decision {
    if (!integer(min) || !integer(max)) this.fail('invalid native tribute bounds');
    type Group = { indices: number[]; cost: number };
    const groups = Array.from({ length: Math.min(max, cards.length) + 1 }, () => new Map<number, Group>());
    groups[0].set(0, { indices: [], cost: 0 });

    for (const [index, card] of cards.entries()) {
      const weight = card.tribute ?? 1;
      if (!integer(weight)) this.fail('invalid native tribute value');
      const cost = Math.max(1, 300 - this.scoreTributeOrMaterial(card));
      for (let count = groups.length - 1; count > 0; count--) {
        for (const [released, group] of groups[count - 1]) {
          const total = Math.min(min, released + weight);
          const candidateCost = group.cost + cost;
          if (candidateCost < (groups[count].get(total)?.cost ?? Infinity)) {
            groups[count].set(total, { indices: [...group.indices, index], cost: candidateCost });
          }
        }
      }
    }

    const best = ranked(groups.flatMap(totals => {
      const group = totals.get(min);
      return group ? [group] : [];
    }), group => -group.cost)[0]?.item;
    if (!best) this.fail('no native tribute group meets release value and card count');
    return this.emit({ indices: best.indices }, 'select a legal tribute group', cards[best.indices[0]]?.code);
  }

  private shouldFinishUnselect(selected: Card[], remaining: Card[]): boolean {
    const src = this.activeSourceCode();
    // If Ritual Summon (Blessing): Lo alone satisfies any Lv7 LIGHT Warrior/Dragon Ritual!
    if (src === VV.blessing) {
      if (selected.some(c => c.code === VV.lo)) return true;
      const sum = selected.reduce((acc, c) => acc + lvOf(c), 0);
      if (sum >= 7) return true;
    }
    // Radiance pop: keep picking opponent cards up to max!
    if (src === VV.radiance) {
      return !remaining.some(c => c.controller === 1);
    }
    return selected.length >= Math.max(1, this.p.min ?? 1);
  }

  private desiredPickCount(src: number, min: number, max: number, scored: { item: Card; score: number }[]): number {
    if (min >= max) return min;
    // Radiance pop, Desirae negate, Maximus dump: pick as many positive-value cards as allowed!
    if (src === VV.radiance || src === VV.desirae) {
      const positives = scored.filter(x => x.score > 0).length;
      return Math.max(min, Math.min(max, positives));
    }
    // Trias Hierarchia tribute: 1 (Diviner) is usually best; 2 only if we have spare Fairies
    if (src === VV.trias) {
      if (scored[0]?.item.code === VV.diviner) return min;
      return Math.max(min, Math.min(2, scored.filter(x => x.score > 40).length));
    }
    return min;
  }

  private scoreCardPick(c: Card, pool: Card[], selected: Card[]): number {
    const src = this.activeSourceCode();
    if (src === VV.spLittleKnight && this.activeSourceDesc() === id(src, 1)) {
      const link = this.mem.chain.findLast(e => e.controller === 1 && !e.resolved);
      const targeted = link?.targets?.some(target => c.controller === target.controller &&
        c.location === target.location && c.sequence === target.sequence);
      if (c.controller === 1) return 500 + publicFieldRemovalValue(c);
      if (targeted) return 450;
      if (c.code === src) return 400;
      return -250 - atkOf(c) / 20;
    }
    if (src === VV.called && c.controller === 1 && c.location === GY && this.mem.calledTarget) {
      const target = this.mem.calledTarget;
      return c.code === target.code && (!target.instance || c.sequence === target.instance.sequence) ? 1000 : -200;
    }
    const desc = this.activeSourceDesc();
    const hint = this.p.hint ?? 0;

    // ---------- 1. Targeted destruction / banish / bounce / negate on opponent ----------
    const allOpp = pool.every(x => x.controller === 1);
    const hasOpp = pool.some(x => x.controller === 1);
    if (allOpp || (hasOpp && (
      src === VV.radiance || src === VV.ntss || src === VV.mirrorjade || src === VV.fenrir ||
      src === VV.spLittleKnight || src === VV.windPegasus || src === VV.skullWagon ||
      src === VV.chaosAngel || src === VV.dynaMondo || src === VV.desirae || src === VV.typhon ||
      src === VV.m7 || src === VV.imperm || src === VV.veiler || src === VV.mourner ||
      src === VV.called || src === VV.trias || src === VV.engraver
    ))) {
      // Careful: Called by the Grave / Magnamhut / S:P GY banish
      if (src === VV.called && c.location === GY) {
        return c.controller === 1 ? 100 + publicGraveRemovalValue(this.toPublicCard(c)) : -200;
      }
      if (src === VV.magnamhut && c.location === GY) {
        if (c.controller === 1) return 150 + publicGraveRemovalValue(this.toPublicCard(c));
        // If forced to banish own GY, banish expendable non-Lo/non-Saffira card
        return c.code === VV.lo || c.code === VV.saffira || c.code === VV.skullGuardian ? -50 : 30;
      }
      if (src === VV.dynaMondo && c.location === GY && c.controller === 0) {
        // Recycling or reviving our own Ritual Monster!
        if (c.code === VV.skullGuardian) return 190;
        if (c.code === VV.sauravisRitual) return 170;
        if (c.code === VV.pendulumgraph) return 165;
        return 100;
      }
      if (c.controller === 1) {
        if (c.location === GY) return 80 + publicGraveRemovalValue(this.toPublicCard(c));
        if (src === VV.imperm || src === VV.veiler || src === VV.mourner || src === VV.desirae) {
          return 100 + publicNegationTargetValue(this.toPublicCard(c)) + this.foeCardThreat(c);
        }
        return 100 + this.foeCardThreat(c);
      }
      // Avoid targeting our own cards for removal!
      return -150 - this.ownFieldMonsterValue(c);
    }

    // ---------- 2. Specific Voiceless Voice card pickers ----------
    // Lo ①: Place Continuous Spell/Trap from Deck
    if (src === VV.lo && c.location === DECK) {
      if (c.code === VV.barrier && !this.hasInSz(VV.barrier)) return 260;
      if (c.code === VV.radiance && !this.hasInSz(VV.radiance)) return 230;
      if (c.code === VV.blessing && !this.hasInSz(VV.blessing)) return 195;
      return 100;
    }

    // Barrier ②: Search VV card or Skull Guardian
    if (src === VV.barrier && c.location === DECK) {
      return this.scoreVvSearch(c.code);
    }

    // Skull Guardian ①: Search VV monster or Warrior/Dragon Ritual Monster
    if (src === VV.skullGuardian && c.location === DECK) {
      if (!this.hasLoOnBoard() && !this.hasInHand(VV.lo) && !this.hasInGy(VV.lo) && c.code === VV.lo) return 260;
      if (c.code === VV.sauravisRitual && !this.hasInHand(VV.sauravisRitual)) return 245;
      if (c.code === VV.sauravisSage && !this.hasInHand(VV.sauravisSage) && !this.hasOnBoard(VV.sauravisSage)) return 230;
      if (c.code === VV.pendulumgraph && !this.hasInHand(VV.pendulumgraph)) return 215;
      if (c.code === VV.saffira) return 190;
      if (c.code === VV.lo) return 180;
      return 120;
    }

    // Saffira ①: Send Prayers to GY, then search Ritual Monster from Deck/GY
    if (src === VV.saffira) {
      if (c.code === VV.prayers && c.location === DECK) return 260;
      if (isLightWarriorOrDragonRitual(c) && (c.location === DECK || c.location === GY)) {
        return this.scoreRitualMonsterWant(c.code);
      }
    }

    // Arc Light / Pre-Prep: Search Ritual Monster or Ritual Spell
    if (src === VV.arcLight || src === VV.prePrep) {
      if (c.code === VV.prayers) return this.hasInHand(VV.prayers) ? 140 : 250;
      if (isLightWarriorOrDragonRitual(c)) return this.scoreRitualMonsterWant(c.code);
    }

    // Ritual Monster to Summon (from Hand / Deck via Prayers / Saffira / Sauravis Sage / Blessing)
    if (
      (src === VV.prayers || src === VV.saffira || src === VV.sauravisSage || src === VV.blessing) &&
      pool.every(isLightWarriorOrDragonRitual)
    ) {
      if (c.code === VV.skullGuardian && !this.hasOnBoard(VV.skullGuardian)) return 260;
      if (c.code === VV.pendulumgraph && !this.hasOnBoard(VV.pendulumgraph)) return 230;
      if (c.code === VV.sauravisRitual && !this.hasOnBoard(VV.sauravisRitual)) return 215;
      if (c.code === VV.skullGuardian) return 200;
      return 150;
    }

    // Radiance ①: Step 1 shuffle Ritual Monster/Spell from GY/Hand, Step 2 pick VV monster from Deck
    if (src === VV.radiance) {
      if (c.location === GY || c.location === HAND) {
        // Prefer shuffling from GY over Hand!
        const gyBonus = c.location === GY ? 120 : 0;
        if (c.code === VV.prayers) return gyBonus + 95;
        if (isLightWarriorOrDragonRitual(c)) return gyBonus + 75;
        return gyBonus + 50;
      }
      if (c.location === DECK) {
        if (!this.hasLoOnBoard() && c.code === VV.lo) return 260;
        if (!this.hasOnBoard(VV.sauravisSage) && c.code === VV.sauravisSage) return 225;
        if (c.code === VV.saffira) return 200;
        if (c.code === VV.lo) return 180;
        return 120;
      }
    }

    // Blessing ①: Recover VV card from GY/Banished
    if (src === VV.blessing && (c.location === GY || c.location === BANISHED)) {
      if (c.code === VV.saffira && !this.hasInHand(VV.saffira)) return 235;
      if (c.code === VV.lo && !this.hasLoOnBoard() && !this.hasInHand(VV.lo)) return 240;
      if (c.code === VV.skullGuardian && !this.hasOnBoard(VV.skullGuardian)) return 225;
      if (c.code === VV.prayers && !this.hasInHand(VV.prayers)) return 210;
      if (c.code === VV.barrier) return 180;
      return 120;
    }

    // ---------- 3. Diviner / Nadir / Maximus Extra Deck Sends ----------
    if (src === VV.diviner) {
      if (c.location === EXTRA || c.location === DECK) {
        // On Summon send: Arc Light is king, N'tss if opponent has threat and we already have full VV combo
        if (c.code === VV.arcLight) return this.hasLoOnBoard() && this.hasRitualMonsterInHand() && this.foes.length > 0 ? 210 : 260;
        if (c.code === VV.ntss && (this.foes.length > 0 || this.foeSz.length > 0)) return 235;
        if (c.code === VV.trias) return 185;
        // On Tribute SS from Deck: ALWAYS summon Lo!
        if (c.code === VV.lo) return 270;
        return 100;
      }
    }

    if (src === VV.nadir || src === VV.maximus) {
      if (c.location === EXTRA) {
        if (c.code === VV.arcLight && !selected.some(s => s.code === VV.arcLight)) return 265;
        if (c.code === VV.garura && !this.mem.usedProsperityTurn && !selected.some(s => s.code === VV.garura)) return 250;
        if (c.code === VV.ntss && (this.foes.length > 0 || this.foeSz.length > 0)) return 245;
        if (c.code === VV.skullWagon && this.foeSz.length > 0) return 215;
        if (c.code === VV.windPegasus) return 200;
        if (c.code === VV.psyOmega) return 190;
        if (c.code === VV.ferrijit) return 180;
        // Never send key active Extra Deck bosses if fodder exists!
        return isExtraSendFodder(c.code) ? 160 : 40;
      }
      if (c.location === DECK || c.location === GY) {
        if (c.code === VV.maximus) return 250;
        if (c.code === VV.albaz) return 180;
      }
    }

    // Maximus SS cost: banish non-essential Extra monster from GY (keep Arc Light if Omega can recycle, banish Garura/N'tss first)
    if (src === VV.maximus && c.location === GY && !this.hasOnBoard(VV.maximus)) {
      if (c.code === VV.garura || c.code === VV.ntss || c.code === VV.ferrijit || c.code === VV.almiraj) return 220;
      if (c.code === VV.arcLight) return 195;
      return 120;
    }

    if (src === VV.pendulumgraph && (c.location === DECK || c.location === GY)) {
      if (c.code === VV.prayers) return this.hasInHand(VV.prayers) ? 190 : 260;
      return this.hasInHand(c.code) ? 130 : 210;
    }
    if (src === VV.mirrorjade && c.location === EXTRA) {
      if (c.code === VV.albion) return this.extra.filter(x => x.code === c.code).length > 1 ||
        !this.shouldHoldForBrandedFusion() ? 270 : 160;
      if (c.code === VV.lubellionFusion) return 190;
    }
    // ---------- 4. Branded Fusion Axis ----------
    if (src === VV.brandedFusion || src === VV.albion || src === VV.lubellionFusion) {
      // Choosing Fusion Monster to summon
      if (c.location === EXTRA) {
        if (src === VV.brandedFusion) {
          // Branded Fusion -> Albion (dumps Albaz + Lo!)
          if (c.code === VV.albion) return 260;
          if (c.code === VV.lubellionFusion) return 220;
          if (c.code === VV.mirrorjade) return 210;
        } else {
          // Albion / Lubellion -> Mirrorjade!
          if (c.code === VV.mirrorjade) return 265;
          if (c.code === VV.lubellionFusion) return 220;
        }
        return 120;
      }
      // Choosing Fusion Materials!
      if (src === VV.brandedFusion) {
        // Dump Albaz + Lo from Deck so Lo is in GY ready to revive when we Ritual Summon!
        if (c.code === VV.albaz && c.location === DECK) return 260;
        if (c.code === VV.lo && c.location === DECK && !this.hasInGy(VV.lo) && !this.hasLoOnBoard()) return 258;
        if (c.code === VV.saffira && c.location === DECK) return 220;
        if (c.location === DECK) return 180;
        return 80;
      }
      if (src === VV.albion) {
        // Albion banishes from Hand/Field/GY -> banish Albaz + Albion itself! NEVER banish Lo from GY!
        if (c.code === VV.albaz && c.location === GY) return 260;
        if (c.code === VV.albion && c.location === MZ) return 245;
        if (c.code === VV.lo) return -150;
        if (c.code === VV.saffira) return -80;
        return c.location === GY ? 150 : 60;
      }
      if (src === VV.lubellionFusion) {
        // Lubellion shuffles from Field/GY/Banished
        if (c.code === VV.albaz && (c.location === GY || c.location === BANISHED)) return 250;
        if (c.code === VV.lubellionFusion) return 230;
        return c.location === BANISHED ? 200 : 120;
      }
    }

    // Mirrorjade cost: send Albion or Lubellion from Extra Deck!
    if (src === VV.mirrorjade && c.location === EXTRA) {
      if (c.code === VV.albion) return 250;
      if (c.code === VV.lubellionFusion) return 230;
      return 100;
    }

    // Odd-Eyes Pendulumgraph Extra Deck SS: Wing Dragon (3000) > Meteorburst (2500)
    if (src === VV.pendulumgraph && c.location === EXTRA) {
      if (c.code === VV.wingDragon) return this.foes.some(f => isFaceUp(f) && isExtraMonster(f)) ? 275 : 245;
      if (c.code === VV.meteorburst) return this.s.turn > 1 && this.foes.some(f => isFaceUp(f) &&
        (atkOf(f) >= 1800 || isDefense(f))) ? 260 : 210;
    }

    // ---------- 5. Fiendsmith Axis ----------
    if (src === VV.tract) {
      // Step 1: Search Lurrie (if in Deck) or Engraver
      if (c.location === DECK) {
        if (c.code === VV.lurrie) return 260;
        if (c.code === VV.engraver) return 210;
        if (c.code === VV.lacrimaCrimson) return 195;
      }
      // Step 2: Discard Lurrie!
      if (c.location === HAND) {
        if (c.code === VV.lurrie) return 270;
        if (c.code === VV.saffira) return 160;
        if (c.code === VV.lo && !this.hasInGy(VV.lo)) return 140;
        return this.discardExpendableScore(c);
      }
    }

    if (src === VV.requiem && (c.location === DECK || c.location === HAND)) {
      // SS Crimson Tears Lacrima from Deck!
      if (c.code === VV.lacrimaCrimson) return 265;
      if (c.code === VV.engraver) return 220;
    }

    if (src === VV.lacrimaCrimson && c.location === DECK) {
      // Send Engraver to GY!
      if (c.code === VV.engraver && !this.hasInGy(VV.engraver)) return 265;
      if (c.code === VV.tract) return 210;
      return 150;
    }

    if (src === VV.engraver && c.location === GY) {
      // Shuffle another LIGHT Fiend from GY to revive Engraver -> shuffle Lurrie or Requiem!
      if (c.code === VV.lurrie) return 250;
      if (c.code === VV.requiem) return 225;
      if (c.code === VV.closedHeaven) return 215;
      return 140;
    }

    if (src === VV.sequence && desc === id(VV.sequence, 0)) {
      if (c.location === EXTRA) {
        // The contact Fusion has its own summon procedure.
        if (c.code === VV.desirae) return 260;
        if (c.code === VV.lacrimaMirror) return -100;
      }
      if (c.location === GY) {
        if (c.code === VV.lurrie || c.code === VV.lacrimaCrimson || c.code === VV.closedHeaven) return 230;
        if (c.code === VV.engraver) return 210;
        return 150;
      }
    }

    if ((src === VV.requiem || src === VV.sequence) && c.location === MZ) {
      if (c.code === VV.desirae) return 265;
      if (c.code === VV.lacrimaMirror) return this.hasInExtra(VV.highCaesar) ? 240 : 195;
      if (c.code === VV.engraver) return 190;
      return 100;
    }

    // ---------- 6. Pot of Prosperity ----------
    if (src === VV.prosperity) {
      if (c.location === EXTRA) {
        // Banish least-needed Extra Deck cards!
        if (c.code === VV.secureGardna || c.code === VV.almiraj || c.code === VV.anima) return 240;
        if (c.code === VV.crossSheep || c.code === VV.ferrijit || c.code === VV.underworldGoddess) return 225;
        if (c.code === VV.skullWagon || c.code === VV.windPegasus || c.code === VV.psyOmega) return 210;
        if (c.code === VV.meteorburst || c.code === VV.lyna) return 195;
        if (c.code === VV.garura && this.extra.filter(x => x.code === VV.garura).length >= 2) return 190;
        if (c.code === VV.ntss && this.extra.filter(x => x.code === VV.ntss).length >= 2) return 185;
        if (c.code === VV.arcLight && this.extra.filter(x => x.code === VV.arcLight).length >= 2) return 175;
        if (c.code === VV.dynaMondo && this.extra.filter(x => x.code === VV.dynaMondo).length >= 2) return 170;
        if (c.code === VV.arcLight || c.code === VV.albion || c.code === VV.mirrorjade || c.code === VV.desirae || c.code === VV.requiem) return 20;
        return 110;
      }
      // Revealed cards from Deck -> pick best starter/extender!
      return this.scoreVvSearch(c.code);
    }

    // ---------- 7. Generic Ritual Tribute / Link Material / Discard ----------
    if (this.p.opcode === 20 || hint === 500 || src === VV.blessing) {
      return this.scoreTributeOrMaterial(c);
    }

    // Discard from Hand (e.g. Lubellion cost, Albaz cost, opponent effect)
    if (pool.every(x => x.location === HAND && x.controller === 0)) {
      return this.discardExpendableScore(c);
    }

    // Link / Synchro / Xyz Material from Board
    if (pool.every(x => x.location === MZ && x.controller === 0)) {
      return this.scoreTributeOrMaterial(c);
    }

    // Generic Deck Search
    if (pool.every(x => x.location === DECK && x.controller === 0)) {
      return this.scoreVvSearch(c.code);
    }

    return 50 + (c.controller === 1 ? this.foeCardThreat(c) : -this.ownFieldMonsterValue(c));
  }

  private scoreVvSearch(code: number): number {
    // What are we missing most for Lo + Skull Guardian + Barrier + Radiance?
    if (code === VV.lo && !this.hasLoOnBoard() && !this.hasInHand(VV.lo) && !this.hasInGy(VV.lo)) return 260;
    if (code === VV.saffira && !this.hasInHand(VV.saffira) && !this.hasInGy(VV.saffira)) return 245;
    if (code === VV.skullGuardian && !this.hasOnBoard(VV.skullGuardian) && !this.hasInHand(VV.skullGuardian)) return 240;
    if (code === VV.barrier && !this.hasInSz(VV.barrier) && !this.hasInHand(VV.barrier)) return 235;
    if (code === VV.prePrep) return 230;
    if (code === VV.diviner && !this.hasLoOnBoard() && !this.mem.usedDivinerTurn) return 225;
    if (code === VV.prayers && !this.hasInHand(VV.prayers) && !this.hasInGy(VV.saffira)) return 220;
    if (code === VV.sauravisRitual && !this.hasInHand(VV.sauravisRitual)) return 205;
    if (code === VV.radiance && !this.hasInSz(VV.radiance) && !this.hasInHand(VV.radiance)) return 200;
    if (code === VV.sauravisSage && !this.hasInHand(VV.sauravisSage) && !this.hasOnBoard(VV.sauravisSage)) return 195;
    if (code === VV.brandedFusion && !this.mem.usedNonFusionExtraTurn && !this.mem.noExtraSummonTurn) return 192;
    if (code === VV.fenrir && this.board.length === 0) return 190;
    if (code === VV.blessing && !this.hasInSz(VV.blessing)) return 185;
    if (code === VV.nadir) return 180;
    if (code === VV.engraver) return 175;
    if (code === VV.pendulumgraph && !this.hasInHand(VV.pendulumgraph)) return 170;
    if (code === VV.imperm || code === VV.ash || code === VV.maxx || code === VV.dominusPurge) return 145;
    return 100;
  }

  private scoreRitualMonsterWant(code: number): number {
    if (code === VV.skullGuardian && !this.hasInHand(VV.skullGuardian) && !this.hasOnBoard(VV.skullGuardian)) return 260;
    if (code === VV.sauravisRitual && !this.hasInHand(VV.sauravisRitual)) return 230;
    if (code === VV.pendulumgraph && !this.hasInHand(VV.pendulumgraph) && !this.hasOnBoard(VV.pendulumgraph)) return 220;
    if (code === VV.skullGuardian) return 190;
    return 150;
  }

  private scoreTributeOrMaterial(c: Card): number {
    // 1. Lo is the ULTIMATE Ritual Tribute (counts as full Lv7 AND revives itself from GY immediately!)
    if (c.code === VV.lo) return 260;
    // 2. Diviner of the Herald (when tributed, triggers SS Lo from Deck!)
    if (c.code === VV.diviner && c.location === MZ) return 255;
    // 3. Expendable low-value bodies (Almiraj, Maximus after effect, Lurrie, extra hand monster)
    if (c.code === VV.maximus && this.mem.usedMaximusTurn) return 210;
    if (c.code === VV.lurrie) return 200;
    if (c.code === VV.almiraj || c.code === VV.anima || c.code === VV.secureGardna) return 195;
    if (c.code === VV.saffira && c.location === HAND && this.mem.usedSaffiraHandTurn) return 185;
    if (c.code === VV.trias) return 175;
    if (c.code === VV.lacrimaCrimson) return 165;
    // 4. Avoid tributing our established bosses!
    if (c.code === VV.skullGuardian && c.location === MZ) return -180;
    if (c.code === VV.desirae || c.code === VV.highCaesar || c.code === VV.mirrorjade) return -170;
    if (c.code === VV.pendulumgraph && c.location === MZ) return -150;
    if (c.code === VV.sauravisRitual && c.location === HAND) return -60; // Keep hand-negate if possible
    return 120 - this.ownFieldMonsterValue(c);
  }

  private discardExpendableScore(c: Card): number {
    if (c.code === VV.lurrie) return 270; // Triggers free SS!
    if (c.code === VV.saffira && this.mem.usedSaffiraHandTurn) return 220;
    if (c.code === VV.lo && !this.hasInGy(VV.lo) && !this.hasLoOnBoard()) return 190;
    if (c.code === VV.trias) return 185;
    if (c.code === VV.prayers && this.hand.filter(x => x.code === VV.prayers).length >= 2) return 180;
    if (c.code === VV.barrier && (this.hasInSz(VV.barrier) || this.hand.filter(x => x.code === VV.barrier).length >= 2)) return 175;
    if (c.code === VV.albaz) return 160;
    if (c.code === VV.skullGuardian && this.hand.filter(x => x.code === VV.skullGuardian).length >= 2) return 155;
    if (c.code === VV.lancea || c.code === VV.purulia || c.code === VV.fuwalos) return 130;
    if (c.code === VV.sauravisRitual) return 40;
    if (c.code === VV.prePrep || c.code === VV.brandedFusion || c.code === VV.nadir) return 20;
    return 90;
  }

  // ==================== SELECT SUM (RITUAL / SYNCHRO) ====================

  private selectSum(): Decision {
    const { cards, mandatory = [], target, mode = 0, min = 0, max = 0 } = this.p;
    if (!cards || !integer(target) || !target || !integer(min) || !integer(max) ||
      ![0, 1].includes(mode) || mandatory.length > 63) {
      this.fail('malformed native sum request');
    }

    type Sum = { total: number; floor: number; least: number; picks: number[]; score: number };
    let partial = new Map<string, Sum>([['0', { total: 0, floor: 0, least: Infinity, picks: [], score: 0 }]]);
    const cap = Math.min(63 - mandatory.length, mode || !max ? cards.length : max);

    for (const [i, raw] of [...mandatory, ...cards].entries()) {
      const c = this.detail(raw);
      const fixed = i < mandatory.length;
      const param = c.parameter ?? 0;
      if (!integer(param) || param > 0xffffffff) this.fail('invalid native sum contribution');
      const low = param >= 0x80000000 ? param & 0x7fffffff : param & 0xffff;
      const high = param >= 0x80000000 ? low : param >>> 16;
      if (!fixed && !low && !high) continue;
      const choices = [...new Set([low, high].filter(n => n > 0))];
      if (!choices.length) this.fail('empty native sum contribution');

      const next = fixed ? new Map<string, Sum>() : new Map(partial);
      const preference = fixed ? 0 : this.scoreTributeOrMaterial(c);
      for (const old of partial.values()) {
        if (!fixed && old.picks.length >= cap) continue;
        for (const amount of mode ? [Math.max(...choices)] : choices) {
          const total = old.total + amount;
          const smallest = mode ? Math.min(...choices) : amount;
          const floor = old.floor + smallest;
          const least = Math.min(old.least, smallest);
          if (mode ? floor - least >= target : total > target) continue;
          const picks = fixed ? old.picks : [...old.picks, i - mandatory.length];
          const score = old.score + (fixed ? 0 : preference - 60);
          const key = `${picks.length}:${total}:${mode ? `${floor}:${least}` : ''}`;
          if (score > (next.get(key)?.score ?? -Infinity)) {
            next.set(key, { total, floor, least, picks, score });
          }
        }
      }
      partial = next;
    }

    const best = ranked(
      [...partial.values()].filter(x =>
        mode ? x.total >= target : x.total === target && x.picks.length >= min
      ),
      x => x.score
    )[0];

    if (!best) this.fail('no native material group satisfies selectSum');
    return this.emit({ indices: best.item.picks }, 'satisfy Ritual/Synchro sum with optimal materials');
  }

  // ==================== PLACE / POSITION / COUNTER / ANNOUNCE ====================

  private places(): Decision {
    const { places, count = 1 } = this.p;
    if (!places || places.length < Math.max(count, 1)) this.fail('malformed native placement list');
    const rank = ranked(places, c => {
      if (this.p.opcode === 18 && c.controller === 0 && c.location === SZ &&
        this.mem.impermColumns.has(c.sequence)) return -1000;
      if (this.p.opcode === 24) return Number(c.controller === 1) * 100 + Number(c.location === MZ) * 30;
      const side = c.controller === 0 ? 100 : 0;
      if (c.location === MZ) {
        // Prefer EMZ when available or seq 2, 0, 4 (avoid Anima columns 1, 3)
        return side + (c.sequence >= 5 ? 45 : (c.sequence === 2 ? 40 : c.sequence === 0 || c.sequence === 4 ? 35 : 25));
      }
      const opposite = this.foeSz.some(t => t.sequence === 4 - c.sequence);
      return side + Number(c.sequence < 5) * 40 + Number(opposite) * (this.activeSourceCode() === VV.imperm ? 20 : -12);
    });
    return this.emit({ indices: rank.slice(0, Math.max(count, 1)).map(x => x.index) }, 'choose legal field zone');
  }

  private position(c: Card): number {
    // Keep Lo and Diviner in Defense on Turn 1 (and Lo in Defense in general because 50 ATK!)
    if (c.code === VV.lo || c.code === VV.diviner || c.code === VV.lurrie || c.code === VV.lacrimaCrimson) return DEFENSE;
    if (c.code === VV.maximus) return DEFENSE;
    if (this.s.turn === 1 && defOf(c) > atkOf(c) && c.code !== VV.skullGuardian) return DEFENSE;
    return ATTACK;
  }

  private counters(): Decision {
    let rem = this.p.count ?? 0;
    const rawCards = this.p.cards ?? [];
    const counts = rawCards.map(c => {
      const avail = Math.max(0, (c as Card & { available?: number }).available ?? rem);
      const take = Math.min(avail, rem);
      rem -= take;
      return take;
    });
    return this.emit({ counts }, 'allocate counters');
  }

  private announcement(): Decision {
    const filters = this.p.filters ?? [];
    const pool = this.printed.prompt?.announceCards ?? this.printed.cards;
    const legal = pool.filter(c => {
      if (!validId(c.code) || (typeOf(c) & TYPE_TOKEN) !== 0) return false;
      if (filters.length === 0) return true;
      const stack: number[] = [];
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          const b = stack.pop() ?? 0, a = stack.pop() ?? 0;
          if (op === 0x40000003 && (!b || (a === -2147483648 && b === -1))) return false;
          stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
        } else if (op === 0x40000006) stack.push(-(stack.pop() ?? 0) | 0);
        else if (op === 0x40000007) stack.push(Number(!(stack.pop() ?? 0)));
        else if (op >= 0x40000100 && op <= 0x40000104) {
          const val = stack.pop() ?? 0;
          stack.push(Number(
            op === 0x40000100 ? c.code === val :
            op === 0x40000101 ? hasSet(c, val) :
            Boolean((op === 0x40000102 ? typeOf(c) : op === 0x40000103 ? raceOf(c) : attrOf(c)) & val)
          ));
        } else {
          stack.push(op | 0);
        }
      }
      return Boolean(stack[0]);
    });
    const best = ranked(legal, c =>
      this.foes.filter(x => x.code === artworkCode(c.code)).length * 40 -
      this.hand.filter(x => x.code === artworkCode(c.code)).length * 20
    )[0];
    if (!best) this.fail('no legal card announcement');
    return this.emit({ value: best.item.code }, 'declare legal card', artworkCode(best.item.code));
  }

  // ==================== MAIN DISPATCH ====================

  answer(): Decision {
    const p = this.p;
    if (p.retry || (p.player !== undefined && p.player !== 0)) {
      this.fail('invalid native prompt owner or RETRY');
    }
    switch (p.opcode) {
      case 10:
      case 11:
      case 16:
        return this.command();
      case 12:
        return this.effectYn();
      case 13:
        return this.confirmation();
      case 14:
        return this.option();
      case 15:
      case 20:
      case 26:
        return this.selectCards();
      case 18:
      case 24:
        return this.places();
      case 19: {
        const code = p.code ?? 0;
        const c = this.cards.find(x => x.controller === 0 && x.code === code) ?? ({ code, controller: 0, location: MZ, sequence: 0 } as Card);
        const opts = this.options();
        const wanted = this.position(c);
        const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(v => opts.some(o => o.value === v));
        if (value === undefined) this.fail('no legal battle position');
        return this.emit({ value }, `choose position ${value} for ${code}`, code);
      }
      case 21:
      case 25: {
        const group = (p.cards ?? []).map(c => this.detail(c));
        if (!group.length) this.fail('empty sort group');
        const order = ranked(group, c => p.opcode === 25 ? this.scoreVvSearch(c.code) : this.scoreChainActivate(c, 0)).map(x => x.index);
        return this.emit({ indices: order }, 'sort chain/cards');
      }
      case 22:
        return this.counters();
      case 23:
        return this.selectSum();
      case 132: {
        const value = this.options().find(o => o.value === 2)?.value ?? this.options()[0]?.value ?? 1;
        return this.emit({ value }, 'choose rock-paper-scissors');
      }
      case 140:
      case 141: {
        const count = p.count ?? 1;
        const opts = this.options();
        const stat = p.opcode === 140 ? raceOf : attrOf;
        const indices = ranked(opts, o =>
          this.foes.filter(c => stat(c) === o.value).length * 2 -
          this.board.filter(c => stat(c) === o.value).length
        ).slice(0, count).map(x => x.index);
        return this.emit({ indices }, 'declare race/attribute');
      }
      case 142:
        return this.announcement();
      case 143: {
        const opt = ranked(this.options(), o => this.foes.filter(c => lvOf(c) === Number(o.label)).length)[0];
        return this.emit({ value: opt?.item.value ?? 0 }, 'declare number');
      }
      default:
        this.fail(`unsupported opcode ${p.opcode}`);
    }
  }
}

export class VoicelessVoicePilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    return this.cardPolicy.answer(view, history) ??
      new Engine(view, state, this.memory, this.deck).answer();
  }

  status() {
    return {
      program: 'voicelessvoice' as const,
      decisions: this.memory.trace.length,
      turn: this.memory.turn,
      trace: this.memory.trace.slice(-32),
    };
  }
}
