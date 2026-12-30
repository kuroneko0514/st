import { CardPolicy, goddessMaterials } from './SharedCardPolicy.ts';
import { effectDisabled } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusMaterial, zeusGain, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import type { NativePrompt } from '../NativeDuelClient';
import { sourceFieldSendable } from '../SourceSelection.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicNegationTargetValue,
  sharedCounterRegistry, type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, publicOpponentFusionMaterial, REFLECT_DAMAGE_MONSTERS,
} from './SharedOpponentEvaluation.ts';
import {
  calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget,
  standardHandTrapScore, isDrawTax, drawHandTrapScore, expandFieldFirstSelection, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const MK = {
  // Core Mikanko Monsters
  huLi: 6327734,               // 珠之御巫 狐理 (Lv3 WIND Psychic)
  ohime: 81260679,             // 大日女之御巫 (Lv6 LIGHT Fairy Ritual - innate reflect!)
  niNi: 54862960,              // 镜之御巫 迩迩 (Lv3 WATER Spellcaster)
  haRe: 18377261,              // 剑之御巫 波礼 (Lv3 FIRE Warrior)
  sanaki: 11161666,            // 御巫奉 佐那伎 (Lv3 LIGHT Illusion)
  uzuhime: 57566760,           // 贵日女之御巫 (Rank 3 LIGHT Fairy Xyz - innate reflect + multi-attack!)

  // Core Mikanko Spells & Traps
  arabesque: 43527730,         // 御巫的水舞蹈 (Equip Spell)
  shinbu: 84550369,            // 御巫神舞-二贵子 (Normal Spell)
  mayowashidori: 57736667,     // 御巫舞踊-迷惑鸟 (Equip Spell)
  fireDance: 80044027,         // 御巫的火丛舞 (Equip Spell)
  rondo: 79912449,             // 御巫的诱轮舞 (Equip Spell - steal opp monster!)
  ceremony: 44649322,          // 传承的大御巫 (Normal Spell)
  kagura: 16310544,            // 御巫神乐 (Ritual Spell)
  rivalry: 78199891,           // 御巫神较 (Normal Trap)
  promise: 42705243,           // 御巫之契 (Normal Trap)
  spiritwalk: 53174748,        // 御巫神隐 (Normal Trap - equip opp monster!)

  // Generic Equip & Going-Second OTK Tools
  doubleEdged: 41927278,       // 脆刃之剑 (Equip Spell - +2000 ATK, both take battle damage -> 1-hit OTK!)
  angelicaRing: 40678060,      // 天子的指轮 (Equip Spell - negate first Spell!)
  snatchSteal: 45986603,       // 强夺 (Equip Spell - steal opp monster!)
  lavaGolem: 102380,           // 熔岩魔神 (Tribute 2 opp monsters -> 3000 ATK punching bag!)
  hiddenArmory: 52105192,      // 武器洞 (Search Equip, no Normal Summon)
  ashokaPillar: 58996839,      // 阿育王铁柱 (Lv3 EARTH Rock - search Equip on summon!)
  prepOfRites: 96729612,       // 仪式的准备 (Search Ohime!)
  droplet: 24299458,           // 禁忌的一滴
  superPoly: 48130397,         // 超融合
  featherDuster: 18144506,     // 鹰身女妖的羽毛扫
  talents: 25311006,           // 三战之才
  prosperity: 84211599,        // 金满而谦虚之壶
  albazEcclesia: 30271097,     // 落胤与圣女 (Send Albion -> pop face-up!)

  // Dogmatika Axis
  nadir: 1984618,              // 天底的使徒
  maximus: 95679145,           // 教导的大神祇官
  arcLight: 79606837,          // 虹光之宣告者
  ntss: 80532587,              // 旧神 努茨
  garura: 11765832,            // 共命之翼 迦楼罗
  mudragon: 54757758,          // 沼地的泥龙王
  psyOmega: 74586817,          // PSY骨架王·Ω
  ferrijit: 26847978,          // 铁兽战线 徒花之费莉吉特
  albion: 87746184,            // 烙印龙 白界龙

  // Libromancer + Diviner + Benten Axis
  diviner: 92919429,           // 宣告者的神巫
  benten: 77235086,            // 电子化天使-弁天-
  kristya: 59509952,           // 大天使 克里斯提亚
  libroFire: 16312943,         // 书灵师·炽火
  libroGeek: 46123974,         // 书灵师·极客少年
  libroDoombroker: 71406430,   // 书灵师·死亡经纪人
  libroFirstAppear: 18890039,  // 书灵师崛起 (Field Spell)
  libroOrigin: 84121302,       // 书灵师本源 (Continuous Spell)
  libroIntervention: 44889144, // 书灵师介入 (Normal Trap - Omni-negate!)
  eTele: 67723438,             // 紧急瞬间移动
  powerToolBraver: 63265554,   // 动力工具勇气龙
  charles: 77656797,           // 焰圣骑士帝-查理
  charlesEmperor: 97864322,    // 查理大帝
  chengying: 96633955,         // 相剑大公-承影
  dynaMondo: 73898890,         // 大傩主水

  // Generic Extra & Staples
  zeus: 90448279,              // 天霆号 阿宙斯
  typhon: 93039339,            // 灾厄之星 提·丰
  spLittleKnight: 29301450,    // S:P小夜骑士
  ipMasq: 65741786,            // I:P百变莱娜
  accesscode: 86066372,        // 访问码语者
  unicorn: 38342335,           // 梦幻崩影·独角兽
  phoenix: 2857636,            // 梦幻崩影·凤凰
  underworldGoddess: 98127546, // 闭锁世界的冥神
  breakSword: 62709239,        // 幻影骑士团 断碎剑
  almiraj: 60303245,           // 转生炎兽 独角兔
  sheridan: 32302078,          // 交血鬼－吸血鬼·谢里丹
  armoredLancer: 1269512,    // 重铠装－黑鳍条枪兵
  downerd: 72167543,           // 阿卡魔术师
  albaLenatus: 3410461,        // 深渊龙 白界转生龙
  linkuriboh: 24842059,        // 连环栗仔球
  stigmaDragon: 76666602,      // 吞食圣痕之龙
  wynn: 30674956,              // 苍翠之风灵使 薇茵
  hiita: 48815792,             // 灼热之火灵使 希塔
  lyna: 9839945,               // 照耀之光灵使 莱娜
  secureGardna: 2220237,       // 安全守卫者

  // Handtraps
  ash: 14558127,               // 灰流丽
  droll: 94145021,             // 小丑与锁鸟
  nibiru: 27204311,            // 原始生命态 尼比鲁
  ogre: 59438930,              // 幽鬼兔
  imperm: 10045474,            // 无限泡影
  called: 24224830,            // 墓穴的指名者
  fuwalos: 42141493,           // 欢聚友伴·茸茸长尾山雀
  purulia: 84192580,           // 欢聚友伴·抖抖海月水母
} as const;

const DECK = 0x01;
const HAND = 0x02;
const MZ = 0x04;
const SZ = 0x08;
const GY = 0x10;
const BANISHED = 0x20;
const EXTRA = 0x40;
const MAIN2 = 0x100;

const FACE_UP = 0x5;
const ATTACK = 0x1;
const DEFENSE = 0x4;

const TYPE_MONSTER = 0x1;
const TYPE_EQUIP = 0x40000;
const TYPE_FUSION = 0x40;
const TYPE_SYNCHRO = 0x2000;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;
const TYPE_TOKEN = 0x4000;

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
  tribute?: number;
  description?: number;
  materials?: number;
  overlay?: Card[];
  overlays?: number[];
  disabled?: boolean;
  status?: number;
  available?: number;
  equipTarget?: PublicTarget | null;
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
const isEquipSpell = (c: Card) => (typeOf(c) & TYPE_EQUIP) !== 0 ||
  c.code === MK.arabesque || c.code === MK.mayowashidori || c.code === MK.fireDance ||
  c.code === MK.rondo || c.code === MK.doubleEdged || c.code === MK.angelicaRing || c.code === MK.snatchSteal;
const isExtraMonster = (c: Card) => (typeOf(c) & (TYPE_FUSION | TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0;
const isMikankoMonster = (code: number) =>
  code === MK.huLi || code === MK.ohime || code === MK.niNi || code === MK.haRe || code === MK.sanaki || code === MK.uzuhime;
const isInnateReflectMikanko = (code: number) => code === MK.ohime || code === MK.uzuhime;
const isEquipDependentMikanko = (code: number) => code === MK.huLi || code === MK.niNi || code === MK.haRe;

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

  usedThisTurn = new Set<string>();
  noExtraSummonTurn = false;
  mikankoExtraLockTurn = false;
  usedProsperityTurn = false;
  damageHalved = false;
  usedNormalSummonTurn = false;
  usedOhimeSearchTurn = false;
  usedOhimeEquipTurn = false;
  usedArabesqueTurn = false;
  usedShinbuTurn = false;
  usedCeremonyTurn = false;
  usedMaximusTurn = false;
  usedDivinerTurn = false;
  readonly equipTargets = new Map<string, string>();
  ohimeEquip = 0;
  ohimeSearch = 0;
  superPolyTarget = 0;
  superPolyMaterials: Card[] = [];
  shinbuSetting = false;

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
    this.ohimeEquip = this.ohimeSearch = 0;
    this.superPolyTarget = 0;
    this.superPolyMaterials = [];
    this.shinbuSetting = false;
    this.usedThisTurn.clear();
    this.noExtraSummonTurn = false;
    this.mikankoExtraLockTurn = false;
    this.usedProsperityTurn = false;
    this.damageHalved = false;
    this.usedNormalSummonTurn = false;
    this.usedOhimeSearchTurn = false;
    this.usedOhimeEquipTurn = false;
    this.usedArabesqueTurn = false;
    this.usedShinbuTurn = false;
    this.usedCeremonyTurn = false;
    this.usedMaximusTurn = false;
    this.usedDivinerTurn = false;
  }

  observe(state: State, history: readonly Message[]) {
    const incoming = artworkMessages(history.slice(this.processed));
    this.processed = history.length;
    if (this.turn !== state.turn) this.newTurn(state.turn);

    for (const msg of incoming) {
      const bytes = parseHexBytes(msg.raw);
      if (msg.opcode === 40) {
        this.newTurn(state.turn);
      } else if (msg.opcode === 60 && bytes.length >= 6) {
        // MSG_SUMMONING
        if (bytes[5] === 0) this.usedNormalSummonTurn = true;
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
              controller: bytes[2 + i * 4], location: bytes[3 + i * 4], sequence: bytes[4 + i * 4],
            };
            if (!targets.some(t => t.controller === next.controller && t.location === next.location && t.sequence === next.sequence)) {
              targets.push(next);
            }
          }
        }
      } else if (msg.opcode === 2 && bytes.length >= 7 && bytes[1] === 11) {
        const link = this.chain.find(e => e.index === this.resolvingIndex);
        if (link?.code === MK.imperm && link.controller === 1 && link.location === SZ &&
          !link.negated && link.sequence < 5 && readU32(bytes, 3) === 1 << (8 + link.sequence)) {
          this.impermColumns.add(4 - link.sequence);
        }
      } else if (msg.opcode === 72 && bytes.length >= 2) {
        this.resolvingIndex = bytes[1];
      } else if (msg.opcode === 73 && bytes.length >= 2) {
        const link = this.chain.find(e => e.index === (bytes[1] || this.resolvingIndex));
        if (link) link.resolved = true;
        if (link && !link.negated) {
          if (link.controller === 0 && (
            link.code === MK.sanaki && link.description === id(MK.sanaki, 1) ||
            link.code === MK.shinbu && link.location !== GY && link.description !== id(MK.shinbu, 1)
          )) {
            this.mikankoExtraLockTurn = true;
          }
          if (isDrawTax(link.code)) {
            if (link.controller === 1) this.enemyDrawTaxes.add(link.code);
            else this.ownDrawTax = true;
          }
          if (link.code === MK.prosperity && link.controller === 0) this.damageHalved = true;
          if (link.code === MK.droll) this.drawLocked = true;
          if (link.controller === 0 && link.code === MK.spLittleKnight && link.description === id(link.code, 0)) {
            this.directAttackLocked = true;
          }
        }
        this.resolvingIndex = 0;
      } else if (msg.opcode === 75 || msg.opcode === 76) {
        const idx = bytes[1];
        const found = this.chain.find(c => c.index === idx);
        if (found) found.negated = true;
      } else if (msg.opcode === 74) {
        this.chain = [];
        this.ohimeEquip = this.ohimeSearch = 0;
        this.superPolyTarget = 0;
        this.superPolyMaterials = [];
        this.shinbuSetting = false;
        this.resolvingIndex = 0;
      } else if (msg.opcode === 50 && bytes.length >= 12) {
        const from = `${bytes[5]}:${bytes[6]}:${bytes[7]}`;
        const to = `${bytes[9]}:${bytes[10]}:${bytes[11]}`;
        if (from !== to && bytes[6] === SZ) {
          const target = this.equipTargets.get(from);
          this.equipTargets.delete(from);
          if (target && bytes[10] === SZ) this.equipTargets.set(to, target);
        }
        if (from !== to && bytes[6] === MZ) {
          for (const [equip, target] of this.equipTargets) {
            if (target !== from) continue;
            if (bytes[10] === MZ) this.equipTargets.set(equip, to);
            else this.equipTargets.delete(equip);
          }
        }
      } else if (msg.opcode === 55 && bytes.length >= 17) {
        const a = `${bytes[5]}:${bytes[6]}:${bytes[7]}`;
        const b = `${bytes[13]}:${bytes[14]}:${bytes[15]}`;
        for (const [equip, target] of this.equipTargets) {
          if (target === a) this.equipTargets.set(equip, b);
          else if (target === b) this.equipTargets.set(equip, a);
        }
      } else if (msg.opcode === 93 && bytes.length === 9) {
        this.equipTargets.set(`${bytes[1]}:${bytes[2]}:${bytes[3]}`, `${bytes[5]}:${bytes[6]}:${bytes[7]}`);
      } else if (msg.opcode === 53 && bytes.length >= 10 && (bytes[9] & 0xa)) {
        const turned = `${bytes[5]}:${bytes[6]}:${bytes[7]}`;
        if (bytes[6] === SZ) this.equipTargets.delete(turned);
        if (bytes[6] === MZ) for (const [equip, target] of this.equipTargets) {
          if (target === turned) this.equipTargets.delete(equip);
        }
      } else if (msg.opcode === 95 && bytes.length === 5) {
        this.equipTargets.delete(`${bytes[1]}:${bytes[2]}:${bytes[3]}`);
      } else if ([41, 112, 113, 114].includes(msg.opcode)) {
        this.lastAttacker = null;
      }
    }
  }

  noteOwnActivation(code: number, location: number, desc: number) {
    this.usedThisTurn.add(`${code}:${location}:${desc}`);
    if (code === MK.nadir) this.noExtraSummonTurn = true;
    if (code === MK.maximus && location === MZ) {
      this.noExtraSummonTurn = true;
      this.usedMaximusTurn = true;
    }
    if (code === MK.shinbu) {
      this.usedShinbuTurn = true;
    }
    if (code === MK.prosperity) this.usedProsperityTurn = true;
    if (code === MK.ohime && location === HAND) this.usedOhimeSearchTurn = true;
    if (code === MK.ohime && location === MZ) this.usedOhimeEquipTurn = true;
    if (code === MK.arabesque && desc !== 0) this.usedArabesqueTurn = true;
    if (code === MK.ceremony && location !== GY) this.usedCeremonyTurn = true;
    if (code === MK.diviner) this.usedDivinerTurn = true;
  }

  resolvingEntry(): ChainEntry | undefined {
    if (this.resolvingIndex > 0) return this.chain.find(c => c.index === this.resolvingIndex);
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
    throw new Error(`MikankoPilot: ${msg} (opcode=${this.p.opcode}, turn=${this.s.turn})`);
  }

  private emit(answer: Answer, reason: string, card?: number): Decision {
    if (card === MK.called && [10, 11, 12, 16].includes(this.p.opcode) && 'value' in answer &&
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

  private isOwnTurn() { return this.s.turnPlayer === 0; }
  private isBattlePhase() { return this.s.phase >= 0x08 && this.s.phase <= 0x80; }
  private hasOnBoard(code: number) { return this.board.some(c => c.code === code && isFaceUp(c)); }
  private hasInSz(code: number) { return this.sz.some(c => c.code === code && isFaceUp(c)); }
  private hasInHand(code: number) { return this.hand.some(c => c.code === code); }
  private hasInGy(code: number) { return this.gy.some(c => c.code === code); }
  private hasInExtra(code: number) { return this.extra.some(c => c.code === code); }

  private hasFaceUpEquipInSz(): boolean {
    return this.sz.some(c => isFaceUp(c) && isEquipSpell(c));
  }

  private equipsOn(c: Card): Card[] {
    const key = `${c.controller}:${c.location}:${c.sequence}`;
    return [...this.sz, ...this.foeSz].filter(e => {
      if (!isFaceUp(e)) return false;
      const target = e.equipTarget;
      if (target) return target.controller === c.controller && target.location === c.location && target.sequence === c.sequence;
      return this.mem.equipTargets.get(`${e.controller}:${e.location}:${e.sequence}`) === key;
    });
  }

  private isEquippedMikanko(c: Card): boolean {
    return !c.disabled && isEquipDependentMikanko(c.code) && this.equipsOn(c).length > 0;
  }

  private isReflectActive(c: Card): boolean {
    if (!isFaceUp(c) || c.disabled) return false;
    return isInnateReflectMikanko(c.code) || this.isEquippedMikanko(c);
  }

  private activeSourceCode(): number {
    const resolving = this.mem.resolvingEntry();
    if (resolving && resolving.controller === 0) return resolving.code;
    return this.mem.lastActionCode;
  }

  private activeSourceDesc(): number {
    const source = this.mem.resolvingEntry();
    return source?.controller === 0 ? source.description : this.mem.lastActionDesc;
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

  private toUtilityCard(c: Card): UtilityCard {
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
      status: c.disabled ? 1 : 0,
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
    return {
      cards: this.cards.map(c => this.toUtilityCard(c)),
      chains: this.mem.chain.map(entry => this.toPublicEffect(entry)),
      used: this.mem.usedThisTurn,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      turn: this.s.turn,
      lp: [this.s.lp[0], this.s.lp[1]],
      plannedSpecialSummons: this.hand.some(c => [MK.ceremony, MK.arabesque, MK.fireDance, MK.libroFire,
        MK.libroGeek, MK.eTele, MK.superPoly].some(code => c.code === code)) && !this.hasReflectUnitOnBoard(),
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
    if (this.isOwnTurn() && this.mem.chain.some(c => c.controller === 0 && !c.negated)) {
      score = Math.max(score, 85);
    }
    return score;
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

  private ownFieldMonsterValue(c: Card): number {
    if (c.code === MK.ohime) return 155;
    if (c.code === MK.uzuhime) return 160;
    if (c.code === MK.huLi) return 150;
    if (c.code === MK.niNi) return 135;
    if (c.code === MK.haRe) return 125;
    if (c.code === MK.charlesEmperor || c.code === MK.charles) return 150;
    if (c.code === MK.libroDoombroker) return 145;
    if (c.code === MK.kristya) return 165;
    if (c.code === MK.zeus || c.code === MK.typhon) return 140;
    if (c.code === MK.spLittleKnight) return 120;
    if (c.code === MK.ashokaPillar) return 40; // Avoid keeping Ashoka Pillar if we can bounce it!
    return 50 + Math.floor(atkOf(c) / 100);
  }

  private shouldHoldNormalSummonForLavaOrArmory(): boolean {
    if (this.mem.usedNormalSummonTurn) return false;
    if (this.hasInHand(MK.lavaGolem) && this.foes.length >= 2) return true;
    if (this.hasInHand(MK.hiddenArmory) && !this.hasInHand(MK.arabesque) && !this.hasInHand(MK.doubleEdged)) return true;
    return false;
  }

  private hasReflectUnitOnBoard(): boolean {
    return this.board.some(c => this.isReflectActive(c));
  }

  private preserveSinglePunchingBag(): boolean {
    if (!this.isOwnTurn() || this.s.turn <= 1 || this.s.phase !== 0x04) return false;
    if (!this.hasReflectUnitOnBoard() || this.foes.length !== 1) return false;
    const foe = this.foes[0];
    if (!isFaceUp(foe)) return false;
    return (!isDefense(foe) && atkOf(foe) >= 2000) ||
      this.board.some(m => this.isReflectActive(m) && this.reflectedDamage(m, foe) >= 2000);
  }

  // ==================== MAIN PHASE / BATTLE / CHAIN ====================

  private taxedSummon(c: Card, inherent: boolean): boolean {
    if (!this.isOwnTurn() || this.mem.drawLocked || this.mem.enemyDrawTaxes.size === 0) return false;
    const effectOrigins: Readonly<Record<number, number>> = {
      [MK.ceremony]: HAND, [MK.arabesque]: DECK, [MK.shinbu]: GY,
      [MK.superPoly]: EXTRA, [MK.libroIntervention]: GY,
    };
    let origin = inherent ? c.location : effectOrigins[c.code];
    if (!inherent && c.code === MK.shinbu) origin = c.location === GY ? HAND : 0;
    if (!inherent && c.code === MK.ceremony && c.location === GY) return false;
    if (!inherent && c.code === MK.arabesque) {
      if (!isFaceUp(c) || c.location !== SZ) return false;
      if (this.mem.enemyDrawTaxes.has(42141493) && !this.mem.enemyDrawTaxes.has(84192580) &&
        this.hand.some(h => isEquipDependentMikanko(h.code))) origin = HAND;
    }
    if (!origin) return false;
    const taxes = this.mem.enemyDrawTaxes;
    const taxed = taxes.has(23434538) || origin === HAND && taxes.has(84192580) ||
      (origin === DECK || origin === EXTRA) && taxes.has(42141493) ||
      (origin === GY || origin === BANISHED) && taxes.has(87126721);
    if (!taxed || this.s.turn > 1 && (c.code === MK.superPoly || c.code === MK.lavaGolem || c.code === MK.arabesque &&
      !this.board.some(m => this.isReflectActive(m) && this.foes.some(f => this.reflectedDamage(m, f) > 0)))) return false;
    return this.hasReflectUnitOnBoard() || this.hasOnBoard(MK.libroDoombroker) && this.sz.some(s => s.code === MK.libroIntervention);
  }

  private rememberCalledTarget(): void {
    const frame = this.buildUtilityFrame();
    const called = frame.cards.find(c => c.code === MK.called && c.controller === 0 && (c.location === SZ || c.location === HAND));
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
    if (battle && this.battleLethal()) return this.emit({ value: battle.value }, 'enter Battle Phase for lethal');
    type ActionCand = { choice: Choice; score: number; card?: Card; reason: string };
    const cands: ActionCand[] = [];

    for (const o of opts) {
      if (o.label === L.shuffle) continue;
      if ((o.label === L.activate || o.label === L.chain) && o.card) {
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

  private superPolyPending(): boolean {
    return this.options().some(o => o.label === L.activate && o.card?.code === MK.superPoly && this.superPolyValue(o.card) > 0);
  }

  private superPolyValue(spell: Card): number {
    if (this.mem.noExtraSummonTurn || this.mem.mikankoExtraLockTurn || !this.hand.some(c =>
      spell.location !== HAND || c.sequence !== spell.sequence)) return 0;
    return this.superPolyRoutes().at(0)?.score ?? 0;
  }

  private superPolyRoutes(): { target: number; materials: Card[]; score: number }[] {
    const monsters = [...this.foes.filter(publicOpponentFusionMaterial), ...this.board].filter(isFaceUp);
    const routes: { target: number; materials: Card[]; score: number }[] = [];
    const add = (target: number, materials: Card[]) => {
      if (!this.hasInExtra(target)) return;
      const score = materials.reduce((sum, c) => sum + (c.controller === 1 ?
        publicFieldRemovalValue(c, undefined, { mode: 'send', targeted: false, cards: this.cards }) :
        -this.ownFieldMonsterValue(c) - Number(this.isReflectActive(c)) * 100), -45);
      routes.push({ target, materials, score });
    };
    for (const [i, a] of monsters.entries()) for (const b of monsters.slice(i + 1)) {
      if (a.attribute && a.attribute === b.attribute && a.race && b.race) {
        if (a.race === b.race && a.code !== b.code) add(MK.garura, [a, b]);
        if (a.race !== b.race) add(MK.mudragon, [a, b]);
      }
      for (const c of monsters.slice(i + 2)) {
        const group = [a, b, c];
        const albaz = group.find(x => x.code === 68468459);
        if (albaz && group.some(x => x !== albaz && ((x.attribute ?? 0) & 0x30) !== 0 &&
          group.some(y => y !== x && y !== albaz && (typeOf(y) & 0x20) !== 0))) add(MK.stigmaDragon, group);
      }
    }
    return routes.sort((a, b) => b.score - a.score);
  }

  private scoreMainActivate(c: Card, desc: number): number {
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === MK.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (this.taxedSummon(c, false)) return -300;
    // 1. Backrow clear & board breakers FIRST!
    if (c.code === MK.featherDuster && this.foeSz.length > 0) return 280;
    if (c.code === MK.talents) return 262;
    if (c.code === MK.droplet && this.foes.some(f => isFaceUp(f) && !f.disabled && this.foeCardThreat(f) >= 75) && this.s.turn > 1) {
      return 248;
    }

    // 2. Free Mikanko / Ritual searchers!
    if (c.code === MK.prepOfRites) return 270;
    if (c.code === MK.ohime && c.location === HAND && !this.mem.usedOhimeSearchTurn) return 265;
    if (c.code === MK.prosperity && this.extra.length >= 6) return 258;
    if (c.code === MK.hiddenArmory && !this.mem.usedNormalSummonTurn) return 256;

    // 3. Libromancer + E-Tele starters (no extra lock!)
    if (c.code === MK.libroFirstAppear) {
      if (c.location === HAND) return 254;
      if (c.location === SZ) return 226;
      return -10;
    }
    if (c.code === MK.eTele) return 252;
    if (c.code === MK.libroFire && c.location === HAND) return 250;
    if (c.code === MK.libroGeek && c.location === HAND) return 246;
    if (c.code === MK.libroOrigin && c.location === HAND) return 242;
    if (c.code === MK.libroDoombroker && c.location === MZ) return 240;

    // 4. Mikanko Ceremony (SS Ohime or Lv3 Mikanko from Hand!)
    if (c.code === MK.ceremony) {
      if (c.location === HAND) return 244;
      if (c.location === GY) return 232; // Foolish Mayowashidori / Sanaki / Fire Dance!
    }

    // 5. Mikanko Water Arabesque (Equip to opp monster -> bounce it & SS Hu-Li/Ha-Re/Ni-Ni!)
    if (c.code === MK.arabesque) {
      if (c.location === HAND) {
        if (this.foes.length > 0 || this.board.length > 0) return 246;
        return -15;
      }
      if (c.location === SZ) {
        if (this.preserveSinglePunchingBag()) {
          const equippedSlot = this.mem.equipTargets.get(`${c.controller}:${c.location}:${c.sequence}`);
          const host = c.equipTarget
            ? `${c.equipTarget.controller}:${c.equipTarget.location}:${c.equipTarget.sequence}`
            : equippedSlot;
          const soleFoe = this.foes[0];
          const foeSlot = `${soleFoe.controller}:${soleFoe.location}:${soleFoe.sequence}`;
          if (!host || host === foeSlot) return -20;
        }
        return 255; // Native enforces HOPT on ②! Always trigger bounce + SS!
      }
      return -10;
    }

    // 6. Mikanko Fire Dance (Revive Mikanko + equip!)
    if (c.code === MK.fireDance && c.location === HAND) return 236;

    // 7. Mikanko Mayowashidori (GY revive Mikanko + equip, OR equip from hand!)
    if (c.code === MK.mayowashidori) {
      if (c.location === GY) return 234;
      if (c.location === HAND && this.board.some(m => isFaceUp(m) && isMikankoMonster(m.code))) return 205;
      return -15;
    }

    // 8. Mikanko Shinbu - Futahashira (二贵子: foolish + set Mikanko S/T! Note: locks Extra to Mikanko!)
    if (c.code === MK.shinbu) {
      if (c.location === GY) return 235; // Banish + detach Uzuhime -> SS Ohime from Deck!
      if (c.location === HAND && !this.mem.usedShinbuTurn) return 230;
    }

    // 9. Mikanko Sanaki on field
    if (c.code === MK.sanaki && c.location === MZ && desc === id(MK.sanaki, 0)) {
      // Bounce own Mikanko card to hand (e.g. bounce Ohime or used equip) -> only if useful!
      return this.hasInSz(MK.arabesque) || this.hasInSz(MK.fireDance) ? 140 : -20;
    }

    // 10. Ohime GY Equip effect (Quick Effect) during Main Phase!
    if (c.code === MK.ohime && c.location === MZ && !this.mem.usedOhimeEquipTurn) {
      if (this.gy.some(isEquipSpell)) {
        // Equip Double-Edged Sword to opp monster for OTK, or Rondo to steal, or Arabesque/Fire Dance/Mayowashidori!
        if (this.s.turn > 1 && this.foes.length > 0 && (this.hasInGy(MK.doubleEdged) || this.hasInGy(MK.rondo) || this.hasInGy(MK.arabesque))) {
          return 228;
        }
        if (this.board.some(m => isEquipDependentMikanko(m.code) && !this.isEquippedMikanko(m))) return 222;
        if (this.hasInGy(MK.angelicaRing)) return 210;
      }
      return -20;
    }

    // 11. Double-Edged Sword (脆刃之剑): EQUIP TO OPPONENT'S HIGHEST-ATK MONSTER ON TURN 2+ FOR 1-HIT OTK!
    if (c.code === MK.doubleEdged && c.location === HAND) {
      if (this.s.turn > 1 && this.foes.some(f => isFaceUp(f) && !isDefense(f)) && this.hasReflectUnitOnBoard()) {
        return 229;
      }
      // Also equip to our own Mikanko if we need an equip trigger for Hu-Li/Ha-Re on Turn 1!
      if (this.board.some(m => isEquipDependentMikanko(m.code) && !this.isEquippedMikanko(m))) return 185;
      return -20;
    }

    // 12. Mikanko Rondo / Snatch Steal: steal opponent's strongest monster (when we control a Mikanko for Rondo!)
    if (c.code === MK.rondo && c.location === HAND) {
      if (this.foes.some(isFaceUp) && this.board.some(m => isFaceUp(m) && isMikankoMonster(m.code))) return 220;
      return -20;
    }
    if (c.code === MK.snatchSteal && c.location === HAND) {
      return this.foes.some(isFaceUp) ? 224 : -20;
    }

    // 13. Angelica's Ring (negates opponent's first Spell!)
    if (c.code === MK.angelicaRing && c.location === HAND) {
      return this.board.some(isFaceUp) ? 200 : -20;
    }

    // 14. Mikanko Kagura (Ritual Summon Ohime + pop opponent cards!)
    if (c.code === MK.kagura && c.location === HAND) {
      if (this.hasInHand(MK.ohime)) return 212;
      return -20;
    }

    // 15. Albaz & Ecclesia (落胤与圣女): pop opponent face-up card!
    // Don't blow up the opponent's ONLY high-ATK monster in Main Phase 1 if we have a Reflect Mikanko ready to crash into it!
    if (c.code === MK.albazEcclesia && (c.location === HAND || c.location === SZ)) {
      if (this.foeSz.some(isFaceUp)) return 218;
      if (this.foes.some(isFaceUp)) {
        if (this.s.turn > 1 && this.s.phase === 0x04 && this.hasReflectUnitOnBoard() && this.foes.length === 1 && !isDefense(this.foes[0]) && atkOf(this.foes[0]) >= 2000) {
          return -20; // Save punching bag for Battle Phase reflect, then pop in MP2 or opponent turn!
        }
        return 218;
      }
      return -20;
    }

    // 16. Dogmatika Engine (Nadir Servant + Maximus -> run AFTER non-Mikanko Extra Deck plays!)
    if (c.code === MK.nadir) return this.superPolyPending() ? 100 : 208;
    if (c.code === MK.maximus && c.location === MZ && !this.mem.usedMaximusTurn) return this.superPolyPending() ? 100 : 206;

    // 17. Super Polymerization on our turn to clear opponent board!
    if (c.code === MK.superPoly && (c.location === HAND || c.location === SZ)) {
      return this.superPolyValue(c) > 0 ? 240 : -20;
    }

    // 18. Generic Extra Deck effects on our turn
    if (c.code === MK.sheridan && c.location === MZ) return this.foes.length + this.foeSz.length ? 223 : -100;
    if (c.code === MK.albaLenatus && c.location === GY) return 210;
    if (c.code === MK.typhon && c.location === MZ) return !effectDisabled(c) && this.foes.length ? 195 : -100;
    if (c.code === MK.zeus && c.location === MZ) return this.scoreChainActivate(c, desc);
    if (c.code === MK.breakSword && c.location === MZ && (this.foes.length > 0 || this.foeSz.length > 0)) return 188;
    if (c.code === MK.accesscode && c.location === MZ && (this.foes.length > 0 || this.foeSz.length > 0)) return 204;
    if (c.code === MK.powerToolBraver && c.location === MZ) return 210;
    if (c.code === MK.psyOmega && c.location === GY) return 120;
    if (c.code === MK.called && (c.location === HAND || c.location === SZ)) {
      return calledRevivalTargetInstance(this.toUtilityCard(c), this.buildUtilityFrame()) ? 140 : -20;
    }

    // Don't waste handtraps/quick-traps on Main Phase
    if (
      c.code === MK.ash || c.code === MK.droll || c.code === MK.nibiru || c.code === MK.ogre ||
      c.code === MK.imperm || c.code === MK.fuwalos || c.code === MK.purulia ||
      c.code === MK.rivalry || c.code === MK.promise || c.code === MK.spiritwalk ||
      c.code === MK.libroIntervention || c.code === MK.ipMasq || c.code === MK.spLittleKnight ||
      c.code === MK.niNi || c.code === MK.dynaMondo
    ) {
      return -50;
    }

    return 40;
  }

  private scoreNormalSummon(c: Card): number {
    const guard = guardNormalSummon(c.code, lvOf(c));
    if (guard !== undefined) return guard;
    // CRITICAL: Never Normal Summon before Lava Golem (when foe has >= 2 monsters) or Hidden Armory!
    if (this.shouldHoldNormalSummonForLavaOrArmory()) return -30;

    if (c.code === MK.diviner && !this.mem.usedDivinerTurn) return 235;
    if (c.code === MK.ashokaPillar) return 232;
    if (c.code === MK.huLi) return 225;
    if (c.code === MK.haRe) return 222;
    if (c.code === MK.sanaki) return 220;
    if (c.code === MK.niNi) return 215;
    if (c.code === MK.libroFire || c.code === MK.libroGeek) return 190;
    return -10;
  }

  private scoreSpecialSummon(c: Card): number {
    if (this.taxedSummon(c, true)) return -300;
    if (c.location === EXTRA && this.mem.mikankoExtraLockTurn && !isMikankoMonster(c.code) && !hasSet(c, 0x18d)) return -30;
    // 1. LAVA GOLEM: Tribute 2 opponent monsters -> instant 3000 ATK punching bag for Mikanko OTK!
    if (c.code === MK.lavaGolem && c.location === HAND) {
      return this.foes.length >= 2 ? 275 : -30;
    }

    // 2. Dogmatika Maximus / Kristya from Hand
    if (c.code === MK.maximus && c.location === HAND) return 204;
    if (c.location === EXTRA) {
      if (c.code === MK.underworldGoddess)
        return goddessMaterials(this.cards)?.some(x => x.controller === 1 && (x.attack ?? 0) >= 3000) ? 218 : -50;
      if (c.code === MK.sheridan) return this.foes.length + this.foeSz.length >= 2 ? 210 : -35;
      if (c.code === MK.armoredLancer) return this.s.turn > 1 && this.s.phase === 4 &&
        this.foes.some(m => isFaceUp(m) && !isDefense(m) && !m.disabled) && !this.hasReflectUnitOnBoard() ? 216 : -45;
      if (c.code === MK.downerd) return this.s.phase === MAIN2 && this.hasInExtra(MK.zeus) &&
        this.board.some(m => c.code !== m.code && (typeOf(m) & TYPE_XYZ) && !this.isReflectActive(m)) ? 239 : -50;
      if (c.code === MK.albaLenatus) return this.foes.filter(m => (raceOf(m) & 0x2000) !== 0).length >= 2 ? 228 : -40;
      if (c.code === MK.linkuriboh) return this.board.some(m => (typeOf(m) & TYPE_TOKEN) !== 0) ? 175 : -50;
      const charmerAttr = c.code === MK.wynn ? 8 : c.code === MK.hiita ? 4 : c.code === MK.lyna ? 16 : 0;
      if (charmerAttr) return this.foeGy.some(g => (attrOf(g) & charmerAttr) !== 0 && isMonster(g)) &&
        this.board.filter(m => !this.isReflectActive(m) && this.ownFieldMonsterValue(m) < 90).length >= 2 ? 165 : -50;
    }
    if (c.code === MK.kristya && c.location === HAND) {
      const pending = this.options().some(o => o.card && o.card.code !== MK.kristya &&
        (o.label === L.special && [MK.libroDoombroker, MK.powerToolBraver, MK.charles, MK.charlesEmperor, MK.ipMasq]
          .some(code => code === o.card!.code) || o.label === L.activate &&
          [MK.libroFire, MK.libroGeek, MK.libroFirstAppear, MK.ceremony].some(code => code === o.card!.code)));
      return pending ? 25 : 215;
    }

    // 3. UZUHIME (贵日女之御巫): Rank 3 Xyz of 2 Lv3 Mikankos -> searches Double-Edged Sword & multi-attacks for OTK!
    if (c.code === MK.uzuhime && c.location === EXTRA) {
      const lv3Miks = this.board.filter(m => isFaceUp(m) && lvOf(m) === 3 && isMikankoMonster(m.code));
      if (lv3Miks.length >= 2) {
        // Don't overlay away an equipped Hu-Li on Turn 1 unless we have another Hu-Li or want to search + Ohime
        if (this.s.turn === 1 && this.hasOnBoard(MK.huLi) && this.hasFaceUpEquipInSz() && !this.hasInGy(MK.shinbu)) {
          return -15;
        }
        return 236;
      }
      return -30;
    }

    // 4. Libromancer / Synchro Extra Deck (Power Tool Braver -> Charles -> Emperor Charles, Chengying)
    if (c.code === MK.charlesEmperor && c.location === EXTRA) return 238;
    if (c.code === MK.charles && c.location === EXTRA) return 230;
    if (c.code === MK.powerToolBraver && c.location === EXTRA) return 228;
    if (c.code === MK.chengying && c.location === EXTRA) return 218;

    // 5. Zeus in Main Phase 2 after Xyz battled!
    if (c.code === MK.zeus && c.location === EXTRA) {
      if (this.s.phase !== MAIN2) return -30;
      return this.board.some(m => zeusBase(m) && zeusGain(this.cards, m) >=
        (m.code === MK.uzuhime && this.isReflectActive(m) ? 120 : 60)) ? 215 : -30;
    }

    // 6. Accesscode Talker on Turn 2+ if we have Link fodder and want to clear board
    if (c.code === MK.accesscode && c.location === EXTRA && this.s.turn > 1) {
      const fodder = this.board.filter(m => !this.isReflectActive(m));
      return fodder.length >= 2 && (this.foes.length > 0 || this.foeSz.length > 0) ? 195 : -30;
    }

    // 7. S:P Little Knight / I:P Masquerena: ONLY use non-Mikanko / unequipped fodder! Never sacrifice Ohime/Hu-Li/Uzuhime!
    if (c.code === MK.spLittleKnight && c.location === EXTRA) {
      const fodder = this.board.filter(m => !this.isReflectActive(m) && m.code !== MK.huLi && m.code !== MK.ohime && m.code !== MK.uzuhime && m.code !== MK.libroDoombroker && m.code !== MK.charlesEmperor);
      return fodder.length >= 2 ? (this.foes.length > 0 || this.foeSz.length > 0 ? 185 : 140) : -30;
    }
    if (c.code === MK.ipMasq && c.location === EXTRA) {
      const fodder = this.board.filter(m => !this.isReflectActive(m) && m.code !== MK.huLi && m.code !== MK.ohime && m.code !== MK.uzuhime && m.code !== MK.libroDoombroker && m.code !== MK.charlesEmperor);
      return fodder.length >= 2 && this.hasInExtra(MK.spLittleKnight) ? 145 : -30;
    }

    // 8. Almiraj / Secure Gardna only to feed Maximus GY cost!
    if (c.code === MK.almiraj && c.location === EXTRA) {
      if (this.hasInHand(MK.maximus) && !this.gy.some(isExtraMonster) && this.board.some(m => m.code === MK.ashokaPillar || (!this.isReflectActive(m) && atkOf(m) <= 1000))) {
        return 175;
      }
      return -30;
    }
    if (c.code === MK.secureGardna && c.location === EXTRA && this.hasOnBoard(MK.almiraj) && this.hasInHand(MK.maximus)) {
      return 178;
    }

    // 9. TY-PHON emergency comeback when we have no reflect board and opponent has >= 3000 ATK
    if (c.code === MK.typhon && c.location === EXTRA && this.s.turn > 1) {
      if (this.hasReflectUnitOnBoard()) return -40;
      return this.foes.some(f => atkOf(f) >= 2800) ? 165 : -30;
    }

    return -20;
  }

  private scoreReposition(c: Card): number {
    // CRITICAL FOR MIKANKO: Reflect monsters MUST be in ATTACK position on Turn 2+ to crash into opponent monsters!
    if (this.s.turn > 1 && this.s.phase === 0x04 && isDefense(c)) {
      if (this.isReflectActive(c) && this.foes.some(f => isFaceUp(f) && atkOf(f) > 0)) return 210;
      if (atkOf(c) >= 1800) return 85;
    }
    if (this.s.turn === 1 && !isDefense(c) && !this.isReflectActive(c) && atkOf(c) <= 500) return 50;
    return -10;
  }

  private scoreSpellSet(c: Card): number {
    if (c.code === MK.spiritwalk) return 95;
    if (c.code === MK.rivalry) return 92;
    if (c.code === MK.promise) return 90;
    if (c.code === MK.libroIntervention) return 96;
    if (c.code === MK.superPoly) return 88;
    if (c.code === MK.albazEcclesia) return 86;
    if (c.code === MK.called) return 82;
    if (c.code === MK.imperm) return 80;
    if (c.code === MK.droplet) return 76;
    return -20;
  }

  private battleLethal(): boolean {
    if (this.s.turn <= 1) return false;
    const attackers = this.board.filter(c => isFaceUp(c) && !isDefense(c));
    if (this.foes.length === 0) return !this.mem.directAttackLocked &&
      attackers.reduce((sum, c) => sum + atkOf(c), 0) >= this.s.lp[1] * (this.mem.damageHalved ? 2 : 1);
    return this.foes.filter(isFaceUp).some(foe => {
      const power = isDefense(foe) ? defOf(foe) : atkOf(foe);
      const reflected = attackers.filter(c => this.isReflectActive(c) && atkOf(c) <= power).reduce((sum, c) => {
        const damage = this.reflectedDamage(c, foe);
        const repeats = c.code === MK.uzuhime ? c.materials ?? c.overlays?.length ?? c.overlay?.length ?? 0 : 0;
        return sum + damage * (1 + repeats);
      }, 0);
      return reflected >= this.s.lp[1];
    });
  }

  private shouldEnterBattle(): boolean {
    if (this.s.turn === 1) return false;
    const attackers = this.board.filter(c => isFaceUp(c) && !isDefense(c));
    if (attackers.length === 0) return false;
    return attackers.some(c => this.attackScore(c) > 0);
  }

  // ==================== BATTLE PHASE (REFLECT OTK ENGINE!) ====================

  private battleCommand(): Decision {
    this.mem.lastAttacker = null;
    const opts = this.options();
    for (const o of opts) {
      if ((o.label === L.activate || o.label === L.chain) && o.card) {
        const c = this.detail(o.card);
        if (c.code === MK.ohime || c.code === MK.mayowashidori ||
          [MK.uzuhime, MK.armoredLancer].some(code => code === c.code) &&
          this.scoreChainActivate(c, choiceDescription(o)) > 0) {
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
    // 1. REFLECT MIKANKO (0 ATK -> CRASH INTO HIGHEST ATK OPPONENT MONSTER!)
    if (this.isReflectActive(a)) {
      if (this.foes.length === 0) return -10; // 0 ATK direct attack does 0 damage!
      const bestCrash = Math.max(...this.foes.map(f => this.attackTargetScore(a, f)), -100);
      if (bestCrash > 0) {
        // Attack with Uzuhime first (it can detach to multi-attack!)
        return bestCrash + (a.code === MK.uzuhime ? 80 : 40);
      }
      return -10;
    }

    // 2. Normal monster attack
    const myAtk = atkOf(a);
    if (myAtk <= 0) return -10;
    if (this.foes.length === 0) return this.mem.directAttackLocked ? -100 : 100 + myAtk / 100;
    const bestTarget = Math.max(...this.foes.map(f => this.attackTargetScore(a, f)), -100);
    return bestTarget > 0 ? bestTarget : -10;
  }

  private reflectedDamage(attacker: Card, target: Card): number {
    if (!isFaceUp(target) || this.isReflectActive(target) ||
      !target.disabled && REFLECT_DAMAGE_MONSTERS.has(target.code)) return 0;
    const attack = atkOf(attacker);
    const power = isDefense(target) ? defOf(target) : atkOf(target);
    const sword = [...this.equipsOn(attacker), ...this.equipsOn(target)].some(c => c.code === MK.doubleEdged && !c.disabled);
    const damage = isDefense(target) ? Math.max(0, power - attack) : Math.abs(power - attack);
    return damage * (sword ? 2 : 1) / (this.mem.damageHalved ? 2 : 1);
  }

  private attackTargetScore(attacker: Card, target: Card): number {
    if (this.isReflectActive(attacker)) {
      const damage = this.reflectedDamage(attacker, target);
      return damage >= this.s.lp[1] ? 900 + damage / 100 : damage > 0 ? 80 + damage / 20 : -100;
    }
    return publicBattleAttackValue(this.toUtilityCard(attacker),
      { ...this.toUtilityCard(target), equipped: this.equipsOn(target).length > 0 });
  }

  // ==================== CHAIN / RESPONSE ====================

  private chainCommand(): Decision {
    const opts = this.options();
    const acts = opts.filter(o => (o.label === L.activate || o.label === L.chain) && o.card);
    const passOpt = opts.find(o => o.label === L.pass || o.value === -1);

    if (acts.length === 0) return this.emit({ value: passOpt?.value ?? -1 }, 'decline empty chain');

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

    if (passOpt && !this.p.forced) return this.emit({ value: passOpt.value }, 'pass chain window');
    const chosen = scored[0].item;
    const c = this.detail(chosen.card!);
    this.mem.lastActionCode = c.code;
    this.mem.lastActionDesc = choiceDescription(chosen);
    return this.emit({ value: chosen.value }, `forced chain activate ${c.code}`, c.code);
  }

  private scoreChainActivate(c: Card, desc: number): number {
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === MK.zeus && c.location === MZ)
      return zeusReload(desc) ? 220 : zeusWipe(c, this.buildUtilityFrame().chains, zeusGain(this.cards, c) >= 60) ? 255 : -100;
    if (c.code === MK.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (c.code === MK.unicorn && c.location === MZ)
      return this.hand.length && (this.foes.length || this.foeSz.length) ? 235 : -100;
    // 1. Free triggers!
    if (c.code === MK.huLi && c.location === MZ) return 265; // Equipped -> search Mikanko Trap!
    if (c.code === MK.armoredLancer && c.location === MZ) {
      if (desc === id(c.code, 2)) return this.foes.some(f => isFaceUp(f) && !isDefense(f) && !f.disabled) ? 225 : -100;
      if (desc === id(c.code, 3)) return this.foes.some(f => this.attackTargetScore(c, f) > 0) ? 218 : -100;
    }
    if (c.code === MK.sheridan && c.location === MZ && desc === id(c.code, 1)) return 208;
    if ([MK.stigmaDragon, MK.albaLenatus].some(code => code === c.code) && c.location === GY) return 218;
    if (c.code === MK.haRe && c.location === MZ) return 262; // Equipped -> search Mikanko Equip!
    if (c.code === MK.uzuhime && c.location === MZ) {
      if (desc === id(c.code, 0)) return 264;
      if (desc !== id(c.code, 2) || !this.isOwnTurn()) return -100;
      const damage = Math.max(0, ...this.foes.map(f => this.reflectedDamage(c, f)));
      const remaining = c.materials ?? c.overlays?.length ?? c.overlay?.length ?? 1;
      const otherDamage = this.board.filter(a => a.code !== c.code && this.isReflectActive(a) && !isDefense(a))
        .reduce((sum, a) => sum + Math.max(0, ...this.foes.map(f => this.reflectedDamage(a, f))), 0);
      if (remaining <= 0 || damage <= 0) return -100;
      return damage * remaining + otherDamage >= this.s.lp[1] ? 290 : damage >= 500 ? 268 : -20;
    }
    if (c.code === MK.sanaki) {
      if (desc === id(MK.sanaki, 1) && c.location === MZ) return 266;
      if (c.location === GY && [0, 221, id(MK.sanaki, 2)].includes(desc)) {
        return (this.board.some(isFaceUp) || this.foes.some(isFaceUp)) ? 255 : -20;
      }
    }
    if (c.code === MK.ashokaPillar && c.location === MZ) return 260;
    if (c.code === MK.diviner && (c.location === MZ || c.location === GY || c.location === BANISHED)) return 258;
    if (c.code === MK.arcLight && c.location === GY) return 262;
    if (c.code === MK.garura && c.location === GY) return this.mem.usedProsperityTurn ? -50 : 254;
    if (c.code === MK.ntss && c.location === GY) return (this.foes.length > 0 || this.foeSz.length > 0) ? 252 : -20;
    if (c.code === MK.benten && c.location === GY) return 256;
    if (c.code === MK.libroFire && c.location === MZ) return 254;
    if (c.code === MK.libroGeek && c.location === MZ) return 252;
    if (c.code === MK.libroDoombroker && c.location === MZ && this.foes.some(isFaceUp)) return 250;
    if (c.code === MK.libroOrigin && c.location === SZ && this.foeSz.length > 0) return 245;
    if (c.code === MK.mayowashidori && c.location === SZ && (this.foes.length > 0 || this.foeSz.length > 0)) return 246;
    if (c.code === MK.charles && c.location === MZ && (this.foes.length > 0 || this.foeSz.length > 0)) return 248;
    if (c.code === MK.powerToolBraver && c.location === MZ) return 245;
    if (c.code === MK.ipMasq && c.location === MZ && !this.isOwnTurn() && this.hasInExtra(MK.spLittleKnight)) {
      return this.board.some(m => m.code !== MK.ipMasq && isFaceUp(m) && this.ownFieldMonsterValue(m) < 90 &&
        !isMikankoMonster(m.code) && (typeOf(m) & 0x20) !== 0) &&
        (this.foes.length + this.foeSz.length || this.foeGy.some(g => publicGraveRemovalValue(g) >= 40)) ? 210 : -100;
    }

    // 2. Mikanko & Libromancer Opponent-Turn Interruptions!
    // Libromancer Intervention (Omni-Negate!)
    if (c.code === MK.libroIntervention) {
      if (!this.isTopChainOppAndUnnegated()) return -50;
      const top = this.topChainEntry()!;
      if (publicActivationNegationProtected(this.toPublicEffect(top))) return -50;
      const threat = this.oppEffectThreat(top);
      return threat >= 45 ? 235 + threat : -20;
    }

    // Emperor Charles the Great Spell/Trap Negate!
    if (c.code === MK.charlesEmperor && c.location === MZ) {
      if (!this.isTopChainOppAndUnnegated()) return -50;
      const top = this.topChainEntry()!;
      return 230 + this.oppEffectThreat(top);
    }

    // Ohime Quick Equip on opponent's turn (equip Rondo to steal, or equip Hu-Li/Ni-Ni for protection + search!)
    if (c.code === MK.ohime && c.location === MZ && !this.isOwnTurn() && !this.mem.usedOhimeEquipTurn) {
      if (this.hasInGy(MK.rondo) && this.foes.some(isFaceUp)) return 222;
      if (this.board.some(m => isEquipDependentMikanko(m.code) && !this.isEquippedMikanko(m)) && this.gy.some(isEquipSpell)) return 215;
      return -20;
    }

    // Ni-Ni Quick Steal on opponent's turn!
    if (c.code === MK.niNi && c.location === MZ && !this.isOwnTurn()) {
      if (this.foes.some(f => isFaceUp(f) && this.foeCardThreat(f) >= 55)) return 218;
      return -20;
    }

    // Mikanko Spiritwalk (神隐: equip opponent's monster to our Mikanko!)
    if (c.code === MK.spiritwalk && c.location === SZ) {
      if (!this.isOwnTurn() && this.foes.some(f => isFaceUp(f) && this.foeCardThreat(f) >= 55)) return 224;
      if (this.isBattlePhase() && this.foes.some(isFaceUp)) return 210;
      return -20;
    }

    // Mikanko Rivalry (神较: equip from Deck -> e.g. Rondo to steal, or Arabesque/Fire Dance to protect Hu-Li!)
    if (c.code === MK.rivalry) {
      if (c.location === GY || c.location === BANISHED) return 210;
      if (!this.isOwnTurn() && (this.foes.some(isFaceUp) || this.board.some(m => isEquipDependentMikanko(m.code)))) return 220;
      if (this.p.opcode === 12) return 215; // Optional trigger follow-up -> always confirm!
      return -20;
    }

    // Mikanko Promise (御巫之契: SS Mikanko + equip!)
    if (c.code === MK.promise && c.location === SZ) {
      if (!this.isOwnTurn() && (this.foes.length > 0 || this.isTopChainOppAndUnnegated())) return 212;
      return -20;
    }

    if (c.code === MK.superPoly && c.location === SZ) return this.superPolyValue(c) > 0 ? 240 : -20;

    // Albaz & Ecclesia on opponent's turn: pop key face-up threat!
    if (c.code === MK.albazEcclesia && c.location === SZ) {
      if (!this.isOwnTurn() && [...this.foes, ...this.foeSz].some(x => isFaceUp(x) && this.foeCardThreat(x) >= 60)) return 216;
      return -20;
    }

    // Forbidden Droplet on opponent's turn
    if (c.code === MK.droplet && c.location === SZ && !this.isOwnTurn()) {
      if (this.foes.some(f => isFaceUp(f) && !f.disabled && this.foeCardThreat(f) >= 75)) return 205;
      return -20;
    }

    // 3. Handtraps via SharedUtilityPolicy!
    const frame = this.buildUtilityFrame();
    const uc = this.toUtilityCard(c);
    if (isDrawTax(c.code) || c.code === MK.droll) {
      if (this.s.phase >= 0x100 && c.code !== MK.droll || this.s.phase === 0x200) return -20;
      if (c.code === 23434538) return standardHandTrapScore(uc, frame, {
        stopDraw: () => false, protectBoard: false, preserveLightRoute: false, priorityFieldTargets: new Set(),
      }) ?? -20;
      const score = drawHandTrapScore(uc, frame, {
        drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.ownDrawTax,
        opponentDrawTaxActive: this.mem.enemyDrawTaxes.size > 0, canContinueWithoutSearch: this.hasReflectUnitOnBoard(),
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
      const coverage = c.code === MK.fuwalos ? ['deck_special', 'extra_special'] :
        c.code === MK.purulia ? ['hand_special'] : ['grave_special', 'banished_special'];
      return origins.every(tag => coverage.includes(tag)) ? score + 90 :
        origins.every(tag => !coverage.includes(tag)) ? -20 : score;
    }

    if (c.code === MK.ash || c.code === MK.imperm || c.code === MK.nibiru || c.code === MK.ogre) {
      const htScore = standardHandTrapScore(uc, frame, {
        stopDraw: () => Boolean(frame.plannedSpecialSummons) && !this.battleLethal(),
        protectBoard: this.hasReflectUnitOnBoard(),
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
        minimumAshThreat: 50,
      });
      return htScore !== undefined && htScore > 0 ? 150 + htScore : -20;
    }


    if (c.code === MK.called) {
      if (drawInterruptionCounterTarget(uc, frame)) return 232;
      if (calledEffectTarget(uc, frame)) return 205;
      return calledRevivalTargetInstance(uc, frame) ? 200 : -20;
    }

    return -10;
  }

  // ==================== EFFECT YES/NO, YES/NO, OPTION ====================

  private effectYn(): Decision {
    const p = this.p;
    const code = artworkCode(resolvePromptCardCode(p));
    if (!validId(code)) this.fail('missing native effect confirmation card ID');
    const d = artworkDescription(integer(p.description) ? p.description :
      integer(p.card?.description) ? p.card.description : 0);
    const location = code === MK.sanaki
      ? d === id(code, 1) ? MZ : d === id(code, 2) ? GY : undefined
      : undefined;
    const copies = this.cards.filter(c => c.code === code && c.controller === (p.player ?? 0) &&
      (location === undefined || c.location === location));
    const c = p.card?.location ? this.detail({ ...p.card, code }) :
      copies.length === 1 ? copies[0] : { code, controller: p.player ?? 0, location: location ?? 0, sequence: 0 };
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
    // Shinbu ①: "Set 1 Mikanko Spell/Trap from Deck?" -> ALWAYS YES!
    if (d === id(MK.shinbu, 2)) {
      this.mem.shinbuSetting = true;
      return this.emit({ value: 1 }, 'Shinbu set Mikanko S/T', MK.shinbu);
    }
    // Libromancer First Appearance / Origin / Intervention -> YES!
    if (d === id(MK.libroFirstAppear, 0) || d === id(MK.libroOrigin, 0) || d === id(MK.libroIntervention, 1)) {
      return this.emit({ value: 1 }, 'confirm Libromancer bonus');
    }
    // Fire Dance: "Special Summon 1 monster from opponent's GY?" -> YES on Turn 2+ if opponent has no attack-position punching bag!
    if (this.activeSourceCode() === MK.fireDance) {
      const wantTarget = this.s.turn > 1 && !this.foes.some(f => isFaceUp(f) && atkOf(f) >= 2000);
      return this.emit({ value: wantTarget ? 1 : 0 }, wantTarget ? 'Fire Dance revive opp punching bag' : 'Fire Dance skip opp revive', MK.fireDance);
    }
    if (d === 30 || d === 31) {
      const a = this.mem.lastAttacker;
      const yes = !!a && (d === 31 ? !this.mem.directAttackLocked && atkOf(a) > 0 : this.attackScore(a) > 0);
      return this.emit({ value: yes ? 1 : 0 }, 'battle confirmation');
    }
    return this.emit({ value: 1 }, `confirm prompt ${d}`);
  }

  private option(): Decision {
    const opts = this.options();
    const optVal = (o: Choice) => artworkDescription(o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : o.value));

    // Pot of Prosperity: banish 6 if Extra >= 10
    if (opts.some(o => optVal(o) === id(MK.prosperity, 1))) {
      const wantSix = this.extra.length >= 10;
      const hit = opts.find(o => optVal(o) === (wantSix ? id(MK.prosperity, 1) : id(MK.prosperity, 0))) ?? opts[0];
      return this.emit({ value: hit.value }, wantSix ? 'Prosperity banish 6' : 'Prosperity banish 3', MK.prosperity);
    }

    // Albaz & Ecclesia: option 1 (send Albion -> pop) vs option 2 (revive)
    if (opts.some(o => optVal(o) === id(MK.albazEcclesia, 1))) {
      const hit = opts.find(o => optVal(o) === id(MK.albazEcclesia, 1)) ?? opts[0];
      return this.emit({ value: hit.value }, 'Albaz & Ecclesia pop face-up', MK.albazEcclesia);
    }

    if (this.activeSourceCode() === MK.talents || opts.some(o => [0, 1, 2].some(i => optVal(o) === id(MK.talents, i)))) {
      const modes = this.foes.some(f => isFaceUp(f) && this.foeCardThreat(f) >= 65) ? [1, 0, 2] : [0, 2, 1];
      const option = modes.flatMap(mode => this.mem.drawLocked && mode === 0 ? [] :
        opts.filter(o => artworkDescription(optVal(o)) === id(MK.talents, mode)))[0];
      if (!option) this.fail('no recognized legal Talents mode');
      return this.emit({ value: option.value }, 'choose offered Talents mode', MK.talents);
    }

    return this.emit({ value: opts[0].value }, 'choose first offered option');
  }

  // ==================== CARD SELECTION / UNSELECT / SUM ====================

  private selectTributes(): Decision {
    const cards = this.p.cards ?? [];
    const min = this.p.min ?? 1;
    const max = Math.min(this.p.max ?? cards.length, cards.length);
    const groups = Array.from({ length: max + 1 }, () => new Map<number, { indices: number[]; score: number }>());
    groups[0].set(0, { indices: [], score: 0 });
    const detailed = cards.map(c => this.detail(c));
    for (const [index, card] of cards.entries()) {
      const value = this.scoreCardPick(detailed[index], detailed, []);
      for (let count = max; count > 0; count--) {
        for (const [sum, group] of groups[count - 1]) {
          const total = Math.min(min, sum + (card.tribute ?? 1));
          const score = group.score + value;
          if (score > (groups[count].get(total)?.score ?? -Infinity)) {
            groups[count].set(total, { indices: [...group.indices, index], score });
          }
        }
      }
    }
    const indices = groups.find(g => g.has(min))?.get(min)?.indices;
    if (indices && sourceFieldSendable(this.p as unknown as NativePrompt, indices)) {
      return this.emit({ indices }, 'release a legal Mikanko tribute group');
    }
    if (this.p.cancelable) return this.emit({ cancel: true }, 'no legal tribute group');
    return this.fail('no native release group meets the tribute requirement');
  }

  private selectCards(): Decision {
    const rawCards = (this.p.cards ?? []).map(c => this.detail(c));
    const selected = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;

    if (this.p.opcode === 26) {
      if (this.p.finishable && selected.length >= Math.max(1, min)) {
        return this.emit({ cancel: true }, 'finish unselect card group');
      }
      if (rawCards.length === 0) {
        if (this.p.finishable || this.p.cancelable) return this.emit({ cancel: true }, 'finish/cancel empty unselect');
        this.fail('no cards in selectUnselectCard');
      }
      const scored = ranked(rawCards, c => this.scoreCardPick(c, rawCards, selected));
      if (this.activeSourceCode() === MK.superPoly && scored[0].item.location === EXTRA) this.mem.superPolyTarget = scored[0].item.code;
      if (this.p.finishable && scored[0].score <= 0 && selected.length >= min) {
        return this.emit({ cancel: true }, 'finish unselect negative remaining');
      }
      return this.emit({ indices: [scored[0].index] }, `unselect pick ${scored[0].item.code}`, scored[0].item.code);
    }

    if (rawCards.length === 0) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'cancel empty selectCard');
      this.fail('no candidates in selectCard');
    }

    if (this.activeSourceCode() === MK.spLittleKnight && this.activeSourceDesc() === id(MK.spLittleKnight, 0) &&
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
      return this.emit({ indices: [best.index] }, 'choose profitable battle target', best.item.code);
    }
    this.mem.lastAttacker = null;
    const scored = ranked(rawCards, c => this.scoreCardPick(c, rawCards, selected));
    const src = this.activeSourceCode();
    let want = min;
    if (min < max && (src === MK.kagura || src === MK.droplet)) {
      want = Math.max(min, Math.min(max, scored.filter(x => x.score > 0).length));
    }
    const chosen = scored.slice(0, Math.min(want, rawCards.length));
    if (src === MK.superPoly && chosen[0]?.item.location === EXTRA) {
      const target = chosen[0].item.code;
      this.mem.superPolyTarget = target;
      this.mem.superPolyMaterials = this.superPolyRoutes().find(route => route.target === target)?.materials ?? [];
    }
    if (src === MK.ohime && chosen[0]?.item.location === DECK) this.mem.ohimeSearch = chosen[0].item.code;
    if (src === MK.ohime && chosen[0]?.item.location === GY && isEquipSpell(chosen[0].item)) {
      this.mem.ohimeEquip = chosen[0].item.code;
    }
    return this.emit({ indices: chosen.map(x => x.index) }, `select ${chosen.length} card(s) for ${src || 'prompt'}`, chosen[0]?.item.code);
  }

  private scoreCardPick(c: Card, pool: Card[], selected: Card[]): number {
    const src = this.activeSourceCode();
    if (src === MK.zeus && c.location === MZ) return zeusMaterial(c);
    if (src === MK.spLittleKnight && this.activeSourceDesc() === id(src, 1)) {
      const link = this.mem.chain.findLast(e => e.controller === 1 && !e.resolved && !e.negated);
      const targeted = link?.targets?.some(target => c.controller === target.controller &&
        c.location === target.location && c.sequence === target.sequence);
      if (c.controller === 1) return 500 + publicFieldRemovalValue(c);
      if (targeted) return 450 + this.ownFieldMonsterValue(c);
      if (c.code === src) return 400;
      return -250 - atkOf(c) / 20;
    }
    if (src === MK.called && c.controller === 1 && c.location === GY && this.mem.calledTarget) {
      const target = this.mem.calledTarget;
      return c.code === target.code && (!target.instance || c.sequence === target.instance.sequence) ? 1000 : -200;
    }

    if (src === MK.superPoly) {
      if (c.location === EXTRA) return this.superPolyRoutes().find(route => route.target === c.code)?.score ?? -100;
      if (c.location === MZ) {
        const match = (m: Card) => m.controller === c.controller && m.location === c.location && m.sequence === c.sequence;
        if (this.mem.superPolyMaterials.some(match)) return 500;
        const best = this.superPolyRoutes().find(route => (!this.mem.superPolyTarget || route.target === this.mem.superPolyTarget) &&
          route.materials.some(match));
        return best ? 250 + best.score : c.controller === 1 ? this.foeCardThreat(c) : -this.ownFieldMonsterValue(c);
      }
    }
    const equip = src === MK.ohime ? this.mem.ohimeEquip : src;
    // ---------- 1. EQUIP TARGETING ----------
    // Water Arabesque: equip to OPPONENT'S biggest threat (so ② bounces it!) or Ashoka Pillar (bounces it safely!)
    if (equip === MK.arabesque && pool.every(x => x.location === MZ)) {
      if (this.preserveSinglePunchingBag() && c.controller === 0 && isEquipDependentMikanko(c.code) && !this.isEquippedMikanko(c)) {
        return 250;
      }
      if (c.controller === 1) return 200 + this.foeCardThreat(c);
      if (c.code === MK.ashokaPillar) return 185;
      if (!isMikankoMonster(c.code)) return 140;
      return 90;
    }

    // Double-Edged Sword: equip to OPPONENT'S HIGHEST ATTACK-POSITION MONSTER for 1-hit OTK!
    if (equip === MK.doubleEdged && pool.every(x => x.location === MZ)) {
      if (c.controller === 1 && !isDefense(c) && this.hasReflectUnitOnBoard() && this.s.turn > 1) {
        return 260 + Math.floor(atkOf(c) / 20);
      }
      // Fallback: equip to our own Hu-Li / Ha-Re / Ni-Ni to enable reflect + trigger search!
      if (c.controller === 0 && isEquipDependentMikanko(c.code)) return 190;
      if (c.controller === 1) return 150 + Math.floor(atkOf(c) / 40);
      return 60;
    }

    // Rondo / Snatch Steal: ALWAYS target opponent's strongest monster!
    if ((equip === MK.rondo || equip === MK.snatchSteal || src === MK.niNi || src === MK.spiritwalk) && pool.some(x => x.controller === 1)) {
      if (c.controller === 1) return 200 + this.foeCardThreat(c);
      // Spiritwalk Step 2: equip to our Hu-Li / Ha-Re / Ni-Ni!
      if (src === MK.spiritwalk && c.controller === 0) {
        return c.code === MK.huLi ? 240 : isEquipDependentMikanko(c.code) ? 210 : 140;
      }
      return -150;
    }

    // Ohime ③ Quick Equip: Step 1 pick Equip from GY, Step 2 pick monster to equip!
    if (src === MK.ohime && c.location === GY) {
      if (c.code === MK.doubleEdged && this.s.turn > 1 && this.foes.some(f => isFaceUp(f) && !isDefense(f))) return 270;
      if (c.code === MK.rondo && this.foes.some(isFaceUp)) return 255;
      if (c.code === MK.arabesque && !this.mem.usedArabesqueTurn) return 245;
      if (c.code === MK.angelicaRing) return 230;
      if (c.code === MK.mayowashidori) return 215;
      if (c.code === MK.fireDance) return 200;
      return 150;
    }
    const isMayowashidoriBounce = src === MK.mayowashidori &&
      (this.isBattlePhase() || Number(this.p.hint) === 505 || this.activeSourceDesc() === id(MK.mayowashidori, 0));
    if ((src === MK.ohime || src === MK.rivalry || src === MK.sanaki || src === MK.angelicaRing ||
      src === MK.mayowashidori && !isMayowashidoriBounce) && pool.every(x => x.location === MZ)) {
      // Equip to our Hu-Li > Ha-Re > Ni-Ni > Sanaki > Ohime (unless Double-Edged/Rondo was chosen, which targets foe!)
      if (c.controller === 0) {
        if (c.code === MK.huLi) return 260;
        if (c.code === MK.haRe) return 245;
        if (c.code === MK.niNi) return 235;
        if (c.code === MK.sanaki) return 225;
        if (c.code === MK.ohime) return 190;
        return 120;
      }
      // If opponent monster is in pool (e.g. Ohime equipping Double-Edged/Rondo/Arabesque), high value!
      return 160 + this.foeCardThreat(c);
    }

    // ---------- 2. OPPONENT REMOVAL / NEGATION / LAVA GOLEM TRIBUTE ----------
    if (src === MK.lavaGolem && pool.every(x => x.controller === 1)) {
      return 100 + this.foeCardThreat(c);
    }
    if (pool.some(x => x.controller === 1) && (
      src === MK.ntss || src === MK.albazEcclesia || src === MK.mayowashidori || src === MK.kagura ||
      src === MK.spLittleKnight || src === MK.breakSword || src === MK.unicorn || src === MK.accesscode || src === MK.typhon ||
      src === MK.imperm || src === MK.called || src === MK.droplet || src === MK.libroDoombroker ||
      src === MK.libroOrigin || src === MK.charles || src === MK.superPoly
    )) {
      if (src === MK.called && c.location === GY) {
        return c.controller === 1 ? 100 + publicGraveRemovalValue(this.toPublicCard(c)) : -200;
      }
      if (c.controller === 1) {
        if (c.location === GY) return 80 + publicGraveRemovalValue(this.toPublicCard(c));
        return 100 + this.foeCardThreat(c) + publicNegationTargetValue(this.toPublicCard(c));
      }
      return -150 - this.ownFieldMonsterValue(c);
    }

    // ---------- 3. MIKANKO DECK SEARCHES / FOOLISH / SUMMONS ----------
    // Water Arabesque ② / Promise / Sanaki ②: SS Mikanko from Deck!
    if ((src === MK.arabesque || src === MK.promise || src === MK.sanaki) && (c.location === DECK || c.location === HAND)) {
      if (c.code === MK.huLi && !this.hasOnBoard(MK.huLi)) return 265;
      if (c.code === MK.haRe && !this.hasOnBoard(MK.haRe)) return 245;
      if (c.code === MK.niNi && !this.hasOnBoard(MK.niNi)) return 230;
      if (c.code === MK.sanaki && !this.hasOnBoard(MK.sanaki)) return 215;
      return 150;
    }

    // Shinbu ① / Ceremony ②: Foolish 1 Mikanko card to GY!
    if ((src === MK.shinbu || src === MK.ceremony) && c.location === DECK) {
      // Shinbu Step 2 sets a Mikanko S/T from Deck (pool has only S/T)
      if (src === MK.shinbu && (this.mem.shinbuSetting || Number(this.p.hint) === 519)) {
        if (c.code === MK.spiritwalk && !this.hasInSz(MK.spiritwalk)) return 260;
        if (c.code === MK.rivalry && !this.hasInSz(MK.rivalry)) return 245;
        if (c.code === MK.promise && !this.hasInSz(MK.promise)) return 230;
        if (c.code === MK.arabesque) return 220;
        if (c.code === MK.fireDance) return 205;
        return 140;
      }
      // Foolish target: Mayowashidori (instant GY revive!) > Sanaki (instant GY equip!) > Fire Dance > Rondo
      if (c.code === MK.mayowashidori && !this.hasInGy(MK.mayowashidori)) return 265;
      if (c.code === MK.sanaki && !this.hasInGy(MK.sanaki)) return 255;
      if (c.code === MK.ceremony && !this.hasInGy(MK.ceremony)) return 240;
      if (c.code === MK.rondo && !this.hasInGy(MK.rondo)) return 230;
      if (c.code === MK.huLi && !this.hasInGy(MK.huLi)) return 215;
      return 150;
    }

    // Uzuhime ① / Hidden Armory / Ashoka Pillar / Ha-Re: Search Equip Spell!
    if ((src === MK.uzuhime || src === MK.hiddenArmory || src === MK.ashokaPillar || src === MK.haRe) && (c.location === DECK || c.location === GY)) {
      // On Turn 2+ with opponent Attack-position monster & reflect unit -> DOUBLE-EDGED SWORD FOR OTK!!
      if (c.code === MK.doubleEdged && this.s.turn > 1 && this.foes.some(f => isFaceUp(f) && !isDefense(f))) return 275;
      if (c.code === MK.arabesque && !this.hasInHand(MK.arabesque)) return 260;
      if (c.code === MK.fireDance && !this.hasInHand(MK.fireDance)) return 240;
      if (c.code === MK.mayowashidori && !this.hasInHand(MK.mayowashidori)) return 230;
      if (c.code === MK.rondo && this.foes.some(isFaceUp)) return 225;
      if (c.code === MK.snatchSteal && this.foes.some(isFaceUp)) return 222;
      if (c.code === MK.angelicaRing) return 210;
      return 140;
    }

    // Hu-Li ③: Search Mikanko Trap!
    if (src === MK.huLi && c.location === DECK) {
      if (c.code === MK.spiritwalk) return 265;
      if (c.code === MK.rivalry) return 250;
      if (c.code === MK.promise) return 235;
      return 150;
    }

    // Ohime ①: Step 1 Search Mikanko card, Step 2 Discard 1 card!
    if (src === MK.ohime) {
      if (c.location === DECK) {
        const arabesqueHost = [...this.board, ...this.foes].some(isFaceUp) ||
          !this.mem.usedNormalSummonTurn && this.hand.some(h => isMonster(h) && lvOf(h) > 0 && lvOf(h) <= 4);
        if (c.code === MK.arabesque && !this.hasInHand(MK.arabesque)) return arabesqueHost ? 265 : 175;
        if (c.code === MK.shinbu && !this.hasInHand(MK.shinbu)) return 258;
        if (c.code === MK.ceremony && !this.hasInHand(MK.ceremony)) return !arabesqueHost && this.hand.length >= 2 ? 285 : 250;
        if (c.code === MK.fireDance && !this.hasInHand(MK.fireDance)) return 240;
        if (c.code === MK.mayowashidori && !this.hasInHand(MK.mayowashidori)) return 235;
        if (c.code === MK.rondo && this.foes.some(isFaceUp)) return 225;
        if (c.code === MK.huLi) return 210;
        return 150;
      }
      if (c.location === HAND) {
        if (c.code === this.mem.ohimeSearch && this.hand.filter(h => h.code === c.code).length === 1) return -20;
        // Discard cards that GAIN value in GY (Mayowashidori, Sanaki, Double-Edged Sword for Ohime ③, Rondo, Ceremony)!
        if (c.code === MK.mayowashidori) return 270;
        if (c.code === MK.sanaki) return 265;
        if (c.code === MK.rondo && this.hasOnBoard(MK.ohime)) return 250;
        if (c.code === MK.doubleEdged && this.s.turn === 1) return 245;
        if (c.code === MK.ceremony && this.hand.filter(x => x.code === MK.ceremony).length >= 2) return 235;
        if (c.code === MK.huLi || c.code === MK.haRe || c.code === MK.niNi) {
          if (this.hasInHand(MK.fireDance) || this.hasInHand(MK.mayowashidori)) return 220;
        }
        return this.discardExpendableScore(c);
      }
    }

    // Fire Dance / Mayowashidori GY revive Mikanko!
    if ((src === MK.fireDance || src === MK.mayowashidori) && (c.location === GY || c.location === HAND)) {
      if (c.code === MK.ohime) return 265;
      if (c.code === MK.huLi && !this.hasOnBoard(MK.huLi)) return 255;
      if (c.code === MK.haRe && !this.hasOnBoard(MK.haRe)) return 240;
      if (c.code === MK.niNi) return 230;
      return 160;
    }

    // Ceremony ①: SS Ohime > Hu-Li > Ha-Re from Hand!
    if (src === MK.ceremony && c.location === HAND) {
      if (c.code === MK.ohime) return 270;
      if (c.code === MK.huLi) return 245;
      if (c.code === MK.haRe) return 235;
      return 160;
    }

    // ---------- 4. DOGMATIKA / DIVINER / LIBROMANCER / PROSPERITY ----------
    if (src === MK.albazEcclesia && c.location === EXTRA) {
      if (c.code === MK.stigmaDragon && this.foeGy.length >= 2) return 275;
      if (c.code === MK.albion) return 260;
      if (c.code === MK.albaLenatus) return 215;
    }
    if (src === MK.sheridan && c.location === MZ && c.controller === 0) return 180 - this.ownFieldMonsterValue(c);
    if (src === MK.sheridan && c.controller === 1) return 300 + (c.location === GY ?
      publicGraveRemovalValue(c) : this.foeCardThreat(c));
    if (src === MK.diviner && (c.location === EXTRA || c.location === DECK)) {
      if (c.code === MK.arcLight) return 265;
      if (c.code === MK.ntss && (this.foes.length > 0 || this.foeSz.length > 0)) return 245;
      return 150;
    }
    if ((src === MK.nadir || src === MK.maximus) && c.location === EXTRA) {
      if (c.code === MK.arcLight && !selected.some(s => s.code === MK.arcLight)) return 265;
      if (c.code === MK.garura && !this.mem.usedProsperityTurn && !selected.some(s => s.code === MK.garura)) return 250;
      if (c.code === MK.ntss && (this.foes.length > 0 || this.foeSz.length > 0)) return 245;
      if (c.code === MK.ferrijit || c.code === MK.psyOmega) return 190;
      return 60;
    }
    if (src === MK.arcLight || src === MK.prepOfRites) {
      if (c.code === MK.ohime) return 270;
      if (c.code === MK.libroDoombroker) return 245;
      if (c.code === MK.benten) return 235;
      if (c.code === MK.kagura) return 220;
    }
    if (src === MK.libroIntervention) {
      if (c.location === MZ) return c.code === MK.libroDoombroker ? 280 : 140;
      if (c.code === MK.libroGeek) return this.hasInSz(MK.libroFirstAppear) ? 205 : 280;
      if (c.code === MK.libroFire) return this.hasInHand(MK.libroGeek) ? 235 : 275;
    }
    if (src === MK.ipMasq && c.location === MZ) {
      return c.code === MK.ipMasq ? 280 : isMikankoMonster(c.code) ? -350 : 220 - this.ownFieldMonsterValue(c);
    }
    if (src === MK.libroFire || src === MK.libroFirstAppear) {
      if (c.code === MK.libroGeek && !this.hasInHand(MK.libroGeek)) return 260;
      if (c.code === MK.libroDoombroker && !this.hasInHand(MK.libroDoombroker)) return 250;
      if (c.code === MK.libroFire) return 220;
    }
    if (src === MK.libroGeek) {
      if (c.code === MK.libroFirstAppear && !this.hasInSz(MK.libroFirstAppear)) return 265;
      if (c.code === MK.libroOrigin) return 240;
    }
    if (src === MK.benten) {
      if (c.code === MK.diviner && !this.mem.usedDivinerTurn) return 260;
      if (c.code === MK.kristya) return 245;
      if (c.code === MK.ohime) return 240;
    }
    if (src === MK.prosperity && c.location === EXTRA) {
      if (c.code === MK.uzuhime || c.code === MK.arcLight || c.code === MK.albion) return 20;
      return 180;
    }

    // Generic discard
    if (pool.every(x => x.location === HAND && x.controller === 0)) {
      return this.discardExpendableScore(c);
    }
    // Generic deck search
    if (pool.every(x => x.location === DECK && x.controller === 0)) {
      if (c.code === MK.ohime) return 260;
      if (c.code === MK.arabesque) return 250;
      if (c.code === MK.shinbu) return 245;
      if (c.code === MK.doubleEdged && this.s.turn > 1) return 240;
      return 120;
    }

    return 50 + (c.controller === 1 ? this.foeCardThreat(c) : -this.ownFieldMonsterValue(c));
  }

  private discardExpendableScore(c: Card): number {
    if (c.code === MK.mayowashidori) return 265;
    if (c.code === MK.sanaki) return 260;
    if (c.code === MK.benten) return 220;
    if (c.code === MK.doubleEdged && this.s.turn === 1) return 210;
    if (c.code === MK.rondo && this.s.turn === 1) return 200;
    if (c.code === MK.droll || c.code === MK.fuwalos || c.code === MK.purulia) return 145;
    if (c.code === MK.ohime || c.code === MK.arabesque || c.code === MK.shinbu || c.code === MK.lavaGolem) return 20;
    return 95;
  }

  private selectSum(): Decision {
    const { cards, mandatory = [], target, mode = 0, min = 0, max = 0 } = this.p;
    if (!cards || !integer(target) || !target || !integer(min) || !integer(max) || ![0, 1].includes(mode) || mandatory.length > 63) {
      this.fail('malformed native sum request');
    }
    type Sum = { total: number; floor: number; least: number; picks: number[]; score: number };
    let partial = new Map<string, Sum>([['0', { total: 0, floor: 0, least: Infinity, picks: [], score: 0 }]]);
    const cap = Math.min(63 - mandatory.length, mode || !max ? cards.length : max);

    for (const [i, raw] of [...mandatory, ...cards].entries()) {
      const c = this.detail(raw);
      const fixed = i < mandatory.length;
      const param = c.parameter ?? 0;
      const low = param >= 0x80000000 ? param & 0x7fffffff : param & 0xffff;
      const high = param >= 0x80000000 ? low : param >>> 16;
      const choices = [...new Set([low, high].filter(n => n > 0))];
      const next = fixed ? new Map<string, Sum>() : new Map(partial);
      // Prefer tributing Benten (triggers search!) > Diviner > expendable monsters!
      const pref = fixed ? 0 : (c.code === MK.benten ? 260 : c.code === MK.diviner ? 230 : 120 - this.ownFieldMonsterValue(c));
      for (const old of partial.values()) {
        if (!fixed && old.picks.length >= cap) continue;
        for (const amount of mode ? [Math.max(...choices)] : choices) {
          const total = old.total + amount;
          const smallest = mode ? Math.min(...choices) : amount;
          const floor = old.floor + smallest;
          const least = Math.min(old.least, smallest);
          if (mode ? floor - least >= target : total > target) continue;
          const picks = fixed ? old.picks : [...old.picks, i - mandatory.length];
          const score = old.score + (fixed ? 0 : pref - 60);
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
        mode ? x.total >= target : x.total === target && (x.picks.length >= min || (!x.picks.length && mandatory.length))
      ),
      x => x.score
    )[0];
    if (!best) this.fail('no legal selectSum group');
    return this.emit({ indices: best.item.picks }, 'satisfy Ritual/Synchro sum');
  }

  private places(): Decision {
    const { places, count = 1 } = this.p;
    if (!places || places.length < Math.max(count, 1)) this.fail('malformed native placement list');
    const rank = ranked(places, c => {
      if (this.p.opcode === 18 && c.controller === 0 && c.location === SZ &&
        this.mem.impermColumns.has(c.sequence)) return -1000;
      if (this.p.opcode === 24) return Number(c.controller === 1) * 100 + Number(c.location === MZ) * 30;
      const side = c.controller === 0 ? 100 : 0;
      if (c.location === MZ) return side + (c.sequence >= 5 ? 45 : (c.sequence === 2 ? 40 : 30));
      return side + Number(c.sequence < 5) * 40;
    });
    return this.emit({ indices: rank.slice(0, Math.max(count, 1)).map(x => x.index) }, 'choose legal field zone');
  }

  private position(c: Card): number {
    // CRITICAL: Summon Ohime / Uzuhime / equipped Mikanko in ATTACK on Turn 2+ to crash & reflect!
    if (isMikankoMonster(c.code)) {
      return this.s.turn === 1 ? DEFENSE : ATTACK;
    }
    if (c.code === MK.lavaGolem) return ATTACK; // Summoned to opponent's field in ATTACK so we reflect 3000!!
    if (c.code === MK.ashokaPillar || c.code === MK.diviner || c.code === MK.maximus) return DEFENSE;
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
        } else stack.push(op | 0);
      }
      return Boolean(stack[0]);
    });
    const best = ranked(legal, c => this.foes.filter(x => x.code === artworkCode(c.code)).length * 40)[0];
    if (!best) this.fail('no legal card announcement');
    return this.emit({ value: best.item.code }, 'declare legal card', artworkCode(best.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || (p.player !== undefined && p.player !== 0)) this.fail('invalid native prompt owner or RETRY');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: return this.effectYn();
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15: case 26: return this.selectCards();
      case 20: return this.selectTributes();
      case 18: case 24: return this.places();
      case 19: {
        const code = p.code ?? 0;
        const c = this.cards.find(x => x.code === code) ?? ({ code, controller: 0, location: MZ, sequence: 0 } as Card);
        const opts = this.options();
        const wanted = this.position(c);
        const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(v => opts.some(o => o.value === v));
        if (value === undefined) this.fail('no legal battle position');
        return this.emit({ value }, `choose position ${value} for ${code}`, code);
      }
      case 21: case 25: {
        const group = (p.cards ?? []).map(c => this.detail(c));
        const order = ranked(group, c => this.scoreChainActivate(c, 0)).map(x => x.index);
        return this.emit({ indices: order }, 'sort chain/cards');
      }
      case 22: return this.counters();
      case 23: return this.selectSum();
      case 132: {
        const value = this.options().find(o => o.value === 2)?.value ?? this.options()[0]?.value ?? 1;
        return this.emit({ value }, 'choose rock-paper-scissors');
      }
      case 140: case 141: {
        const count = p.count ?? 1;
        const opts = this.options();
        const stat = p.opcode === 140 ? raceOf : attrOf;
        const indices = ranked(opts, o => this.foes.filter(c => stat(c) === o.value).length * 2).slice(0, count).map(x => x.index);
        return this.emit({ indices }, 'declare race/attribute');
      }
      case 142: return this.announcement();
      case 143: {
        const opt = ranked(this.options(), o => this.foes.filter(c => lvOf(c) === Number(o.label)).length)[0];
        return this.emit({ value: opt?.item.value ?? 0 }, 'declare number');
      }
      default: this.fail(`unsupported opcode ${p.opcode}`);
    }
  }
}

export class MikankoPilot {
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
      program: 'mikanko' as const,
      decisions: this.memory.trace.length,
      turn: this.memory.turn,
      trace: this.memory.trace.slice(-32),
    };
  }
}
