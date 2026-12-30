import { CardPolicy, goddessMaterials } from './SharedCardPolicy.ts';
import { excitonGain, effectDisabled, typhonReturn } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusMaterial, zeusGain, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import type { NativePrompt } from '../NativeDuelClient';
import { sourceFieldSendable } from '../SourceSelection.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue, sharedCounterRegistry,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget,
  standardHandTrapScore, isDrawTax, drawHandTrapScore, expandFieldFirstSelection, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const MITSU = {
  // Core Mitsurugi Monsters
  habakiri: 13332685,          // 天羽羽斩之巳剑 (Lv8 DARK Reptile Ritual 2400/1800)
  murakumo: 19899073,          // 天丛云之巳剑 (Lv8 DARK Reptile Ritual 3200/800)
  futsu: 55397172,             // 布都御魂之巳剑 (Lv8 DARK Reptile Ritual 2600/2200)
  saji: 18176525,              // 巳剑之尊 佐士 (Lv4 DARK Reptile 1000/1700)
  aramasa: 40543231,           // 巳剑之尊 麁正 (Lv4 DARK Reptile 1800/400)
  kusanagi: 82782870,          // 巳剑之尊 草那艺 (Lv4 DARK Reptile 1600/400)
  wousu: 76948970,             // 巳剑之皇子 小碓 (Lv8 DARK Reptile 2000/2000)

  // Core Mitsurugi Spells & Traps
  ritual: 81560239,            // 巳剑降临 (Ritual Spell)
  mirror: 49721684,            // 巳剑之神镜 (Ritual Spell)
  prayers: 45171524,           // 巳剑劝请 (Quick-Play Spell)
  magatama: 76725398,          // 巳剑之勾玉 (Quick-Play Spell)
  greatPurification: 17954937, // 巳剑大祓 (Counter Trap)
  sacredGround: 12210097,      // 巳剑之磐境 (Continuous Spell)
  eightFold: 49604192,         // 八云断巳剑 (Normal Trap)

  // Ritual & Pure Mitsurugi Support
  prePrep: 13048472,           // 仪式的事前准备
  decayedGrimoire: 24461358,   // 朽坏的祭仪要录
  demiseRuin: 3739500,         // 破灭与终焉之支配者
  nightSwordSerpent: 20295753, // 夜刀蛇巳 (Lv4 WATER Reptile)
  fallenAndVirtuous: 30271097, // 落胤与圣女
  ecclesiaBlack: 78397661,     // 黑龙之艾克莉西娅
  albion: 87746184,            // 烙印龙 白界龙
  mikushea: 80843006,          // 权柄交络者 米克修希亚
  superPoly: 48130397,         // 超融合
  garura: 11765832,            // 共命之翼 迦楼罗
  mudragon: 54757758,          // 沼地的泥龙王
  dominusPurge: 40366667,      // 灵王的波动
  cyberseWitch: 37458564,      // 电子界契约魔女
  dynaMondo: 73898890,         // 大傩主水
  kingFeralImps: 11398059,     // 精怪王 (optional generic reptile R4)
  gallantGranite: 32530043,    // 御影志士
  hagakureLizard: 9763474,     // 盛悴之致命毒蜥
  dharc: 8264361,              // 暗影之暗灵使 达克
  fourBlossomCharmer: 27519978,// 四花缭乱之灵使

  // Ryzeal Axis
  ryzealExt: 34022970,         // 外燃雷火沸动机
  ryzealIce: 8633261,          // 内燃雷火沸动机
  ryzealSword: 35844557,       // 剑式阴极雷火沸动机
  ryzealNode: 72238166,        // 节式阳极雷火沸动机
  ryzealStar: 84433129,        // 星式热气雷火沸动机
  ryzealCross: 6798031,        // 雷火沸动交界机
  ryzealDetonator: 34909328,   // 雷火沸动死旋爆震机
  ryzealDuoDrive: 7511613,     // 雷火沸动油电双动机
  bonfire: 85106525,           // 篝火
  seventhTachyon: 7477101,     // 时空之七皇
  eclipseTwins: 45852939,      // 蚀之双子
  starliegePhoton: 44698398,   // 神影金龙 光速子龙
  tornadoDragon: 6983839,      // 龙卷龙
  mereologic: 9940036,         // 分体论聚合员
  baguska: 90590303,           // No.41 泥睡魔兽 睡梦貘
  exciton: 46772449,           // 励辉士 入魔蝇王
  dugares: 66011101,           // No.60 刻不知之杜加雷斯
  emerl: 581014,               // 大薰风骑士 翠玉
  vallon: 40673853,            // 超念铳士 瓦隆
  masquerade104: 2061963,      // No.104 假面魔蹈士 闪光

  // Fiendsmith Axis
  engraver: 60764609,          // 刻印群魔的刻魔锻冶师
  lacrimaCrimson: 28803166,    // 红泪之魔 落泪
  lurrie: 97651498,            // 魔轰神 路里
  tract: 98567237,             // 刻魔的咏圣
  paradise: 99989863,          // 刻魔的乐园
  requiem: 2463794,            // 刻魔的镇魂棺
  sequence: 49867899,          // 刻魔的大圣棺
  agnumday: 32991300,          // 刻魔的神圣棺
  lacrimaFusion: 46640168,     // 刻魔 落泪之日
  desirae: 82135803,           // 刻魔 震怒之日
  aerialEater: 93860227,       // 优丽的灵镜姬
  highCaesar: 79559912,        // DDD 怒涛大王 决策凯撒
  bucephalusMagi: 12067160,    // 美丽的磁律机坏
  abao: 4731783,               // 无光之影 阿-宝·阿·库

  // Ogdoadic / Reptile Axis
  snakeRain: 17189677,         // 蛇雨
  ogdoDaybreak: 78789356,      // 黎溟界辟
  nunu: 36010310,              // 溟界之滓-努尔
  nauya: 62405028,             // 溟界之滓-纳娅
  keurse: 62383431,            // 溟界的黄昏-卡斯
  nephyrabyss: 46518210,       // 溟界神-涅斐尔阿比斯
  lamia: 84900597,             // 拉弥亚
  echidna: 8602351,            // 爬虫妖女·厄客德娜
  ragnaraikaChain: 6908161,    // 蕾祸之锁蛇巳
  ragnaraikaStag: 75352507,    // 蕾祸之玄神凭月
  linkSpider: 98978921,        // 连接蜘蛛
  silhouhatte: 67073561,       // 斗篷理发魔女姑娘
  zeus: 90448279,              // 天霆号 阿宙斯
  underworldGoddess: 98127546, // 闭锁世界的冥神

  // Generic Extra & Staples
  spLittleKnight: 29301450,    // S:P小夜骑士
  ipMasq: 65741786,            // I:P百变莱娜
  typhon: 93039339,            // 灾厄之星 提·丰
  ash: 14558127,               // 灰流丽
  maxx: 23434538,              // 增殖的G
  veiler: 97268402,            // 效果遮蒙者
  imperm: 10045474,            // 无限泡影
  nibiru: 27204311,            // 原始生命态 尼比鲁
  belle: 73642296,             // 屋敷童
  ogre: 59438930,              // 幽鬼兔
  droll: 94145021,             // 小丑与锁鸟
  called: 24224830,            // 墓穴的指名者
  droplet: 24299458,           // 禁忌的一滴
  talents: 25311006,           // 三战之才
  fuwalos: 42141493,           // 欢聚友伴·茸茸长尾山雀
  evenly: 15693423,             // 颉颃胜负
  warning: 84749824,            // 神之警告
  judgment: 41420027,           // 神之宣告
  lancea: 34267821,             // 古遗物－圣枪
  thrust: 35269904,             // 三战之号
  lightningStorm: 14532163,     // 闪电风暴
  duster: 18144506,             // 鹰身女妖的羽毛扫
  sphereMode: 10000080,         // 太阳神之翼神龙－球体形
  purulia: 84192580,           // 欢聚友伴·抖抖海月水母
} as const;

const DECK = 0x01;
const HAND = 0x02;
const MZ = 0x04;
const SZ = 0x08;
const GY = 0x10;
const BANISHED = 0x20;
const EXTRA = 0x40;
const OVERLAY = 0x80;

const FACE_UP = 0x5;
const FACE_DOWN = 0xa;
const ATTACK = 0x1;
const DEFENSE = 0x4;

const TYPE_MONSTER = 0x1;
const TYPE_SPELL = 0x2;
const TYPE_TRAP = 0x4;
const TYPE_RITUAL = 0x80;
const TYPE_FUSION = 0x40;
const TYPE_SYNCHRO = 0x2000;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;
const TYPE_TOKEN = 0x4000;

const ATTR_EARTH = 0x01;
const ATTR_WATER = 0x02;
const ATTR_FIRE = 0x04;
const ATTR_WIND = 0x08;
const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;

const RACE_FIEND = 0x8;
const RACE_REPTILE = 0x80000;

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
  disabled?: boolean;
  available?: number;
  status?: number;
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
const isSpell = (c: Card) => (typeOf(c) & TYPE_SPELL) !== 0;
const isTrap = (c: Card) => (typeOf(c) & TYPE_TRAP) !== 0;
const isRitualMonster = (c: Card) => isMonster(c) && (typeOf(c) & TYPE_RITUAL) !== 0;
const isXyz = (c: Card) => (typeOf(c) & TYPE_XYZ) !== 0;
const isExtraMonster = (c: Card) => (typeOf(c) & (TYPE_FUSION | TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0;
const isReptile = (c: Card) => isMonster(c) && ((raceOf(c) & RACE_REPTILE) !== 0 || isMitsuMonster(c.code) || isOgdoadicMonster(c.code));
const isLightFiend = (c: Card) => isMonster(c) && (attrOf(c) & ATTR_LIGHT) !== 0 && (raceOf(c) & RACE_FIEND) !== 0;

const isMitsuRitual = (code: number) =>
  code === MITSU.habakiri || code === MITSU.murakumo || code === MITSU.futsu;
const isMitsuLow = (code: number) =>
  code === MITSU.saji || code === MITSU.aramasa || code === MITSU.kusanagi;
const isMitsuMonster = (code: number) =>
  isMitsuRitual(code) || isMitsuLow(code) || code === MITSU.wousu;
const isMitsuSpellTrap = (code: number) =>
  code === MITSU.ritual || code === MITSU.mirror || code === MITSU.prayers ||
  code === MITSU.magatama || code === MITSU.greatPurification ||
  code === MITSU.sacredGround || code === MITSU.eightFold;
const isMitsuCard = (code: number) => isMitsuMonster(code) || isMitsuSpellTrap(code);

const isRyzealMain = (code: number) =>
  code === MITSU.ryzealExt || code === MITSU.ryzealIce || code === MITSU.ryzealSword ||
  code === MITSU.ryzealNode || code === MITSU.ryzealStar;
const isOgdoadicMonster = (code: number) =>
  code === MITSU.nunu || code === MITSU.nauya || code === MITSU.keurse ||
  code === MITSU.nephyrabyss || code === MITSU.lamia || code === MITSU.nightSwordSerpent;
const isFiendsmithCode = (code: number) =>
  code === MITSU.engraver || code === MITSU.lacrimaCrimson || code === MITSU.tract ||
  code === MITSU.requiem || code === MITSU.sequence || code === MITSU.agnumday ||
  code === MITSU.lacrimaFusion || code === MITSU.desirae || code === MITSU.paradise;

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
  dominusPurgeLocked = false;
  usedHabakiriDuel = false;
  usedHabakiriTributeTurn = false;
  usedMurakumoTributeTurn = false;
  usedFutsuTributeTurn = false;
  usedSajiTurn = false;
  usedAramasaTurn = false;
  usedKusanagiTurn = false;
  usedRitualDeckTurn = false;
  usedRitualHandTurn = false;
  usedPrayersTurn = false;
  usedMirrorTurn = false;
  usedEngraverHandTurn = false;
  usedLacrimaTurn = false;
  usedRequiemTurn = false;
  usedRyzealLockTurn = false;
  xyzOnlyTurn = false;
  nunuSequence?: number;
  ritualOrigin = 0;
  ritualTarget = 0;
  tachyonSearch = 0;
  inherentSummon?: { code: number; location: number };
  opponentSummoning = 0;
  readonly attacked = new Set<string>();
  readonly noDirectAttackSlots = new Set<string>();
  usedReptileLockTurn = false;
  activatedOnTurn = new Set<string>();
  negatedChainIndices = new Set<number>();
  trace: { turn: number; opcode: number; code?: number; reason: string }[] = [];

  observe(state: State, history: readonly Message[]) {
    if (state.turn !== this.turn) {
      this.turn = state.turn;
      this.enemyDrawTaxes.clear();
      this.impermColumns.clear();
      this.directAttackLocked = false;
      this.drawLocked = this.ownDrawTax = false;
      this.calledTarget = undefined;
      this.usedHabakiriTributeTurn = false;
      this.usedMurakumoTributeTurn = false;
      this.usedFutsuTributeTurn = false;
      this.usedSajiTurn = false;
      this.usedAramasaTurn = false;
      this.usedKusanagiTurn = false;
      this.usedRitualDeckTurn = false;
      this.usedRitualHandTurn = false;
      this.usedPrayersTurn = false;
      this.usedMirrorTurn = false;
      this.usedEngraverHandTurn = false;
      this.usedLacrimaTurn = false;
      this.usedRequiemTurn = false;
      this.usedRyzealLockTurn = false;
      this.xyzOnlyTurn = false;
      this.ritualOrigin = this.ritualTarget = this.tachyonSearch = 0;
      this.inherentSummon = undefined;
      this.opponentSummoning = 0;
      this.attacked.clear();
      this.usedReptileLockTurn = false;
      this.activatedOnTurn.clear();
    }
    const normalized = artworkMessages(history.slice(this.processed));
    this.processed = history.length;
    for (const msg of normalized) {
      const bytes = parseHexBytes(msg.raw);
      if (msg.opcode === 40) {
        this.enemyDrawTaxes.clear();
        this.impermColumns.clear();
        this.directAttackLocked = false;
        this.drawLocked = this.ownDrawTax = false;
        this.chain = [];
        this.resolvingIndex = 0;
        this.negatedChainIndices.clear();
      } else if (msg.opcode === 110 && bytes.length === 9 && bytes[1] === 0) {
        const card = state.cards.find(c => c.controller === bytes[1] && c.location === bytes[2] && c.sequence === bytes[3]);
        if (card) {
          this.lastAttacker = card;
          this.attacked.add(`${card.location}:${card.sequence}:${card.code}`);
        }
      } else if ([41, 112, 113, 114].includes(msg.opcode)) {
        this.lastAttacker = null;
      } else if (msg.opcode === 50 && bytes.length >= 17) {
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        if (bytes[5] === 0 && bytes[6] === MZ) {
          const hadNoDirect = this.noDirectAttackSlots.delete(`${bytes[7]}:${code}`);
          if (hadNoDirect && bytes[9] === 0 && bytes[10] === MZ) {
            this.noDirectAttackSlots.add(`${bytes[11]}:${code}`);
          }
        }
        if (bytes[9] === 0 && bytes[10] === MZ &&
          this.chain.some(e => e.index === this.resolvingIndex && e.controller === 0 && e.code === MITSU.prayers && !e.negated)) {
          this.noDirectAttackSlots.add(`${bytes[11]}:${code}`);
        }
        if (bytes[5] === 0 && bytes[6] === MZ && code === MITSU.nunu && this.nunuSequence === bytes[7]) {
          this.nunuSequence = bytes[9] === 0 && bytes[10] === MZ ? bytes[11] : undefined;
        }
        if (bytes[9] === 0 && bytes[10] === MZ && bytes[6] === GY && code === MITSU.nunu &&
          this.chain.some(e => e.index === this.resolvingIndex && e.code === MITSU.nunu && e.location === GY && !e.negated)) {
          this.nunuSequence = bytes[11];
        }
      } else if ((msg.opcode === 60 || msg.opcode === 62) && bytes.length >= 9 && bytes[5] === 1) {
        this.opponentSummoning = artworkCode(readU32(bytes, 1) & 0x7fffffff);
      } else if (msg.opcode === 61 || msg.opcode === 63) {
        this.opponentSummoning = 0;
      } else if (msg.opcode === 62 && bytes.length >= 9 && bytes[5] === 0) {
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        if (bytes[6] === MZ &&
          this.chain.some(e => e.index === this.resolvingIndex && e.controller === 0 && e.code === MITSU.prayers && !e.negated)) {
          this.noDirectAttackSlots.add(`${bytes[7]}:${code}`);
        }
        if (this.inherentSummon?.code === code && this.inherentSummon.location === HAND && isRyzealMain(code)) {
          this.usedRyzealLockTurn = true;
        }
        this.inherentSummon = undefined;
      } else if (msg.opcode === 70 && bytes.length >= 17) {
        // MSG_CHAINING: [0]=70, code=1..4, orig_ctrl=5, orig_loc=6, orig_seq=7, orig_pos=8, trig_ctrl=9, trig_loc=10, trig_seq=11, desc=12..15, chain_idx=16
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const controller = bytes[9];
        const location = bytes[6] || bytes[10];
        const sequence = bytes[7];
        const description = artworkDescription(readU32(bytes, 12));
        const idx = bytes[16] || (this.chain.length + 1);
        this.chain.push({ index: idx, code, controller, location, sequence, description });
        if (controller === 0) {
          this.activatedOnTurn.add(`${code}:${location}:${description}`);
          if (code === MITSU.habakiri && location === HAND) this.usedHabakiriDuel = true;
          if (code === MITSU.habakiri && (location === GY || location === BANISHED)) this.usedHabakiriTributeTurn = true;
          if (code === MITSU.murakumo && (location === GY || location === BANISHED)) this.usedMurakumoTributeTurn = true;
          if (code === MITSU.futsu && (location === GY || location === BANISHED)) this.usedFutsuTributeTurn = true;
          if (code === MITSU.saji) this.usedSajiTurn = true;
          if (code === MITSU.aramasa) this.usedAramasaTurn = true;
          if (code === MITSU.kusanagi) this.usedKusanagiTurn = true;
          if (code === MITSU.prayers) this.usedPrayersTurn = true;
          if (code === MITSU.mirror && (location === HAND || location === SZ)) this.usedMirrorTurn = true;
          if (code === MITSU.engraver && location === HAND) this.usedEngraverHandTurn = true;
          if (code === MITSU.lacrimaCrimson) this.usedLacrimaTurn = true;
          if (code === MITSU.requiem) this.usedRequiemTurn = true;

        }
      } else if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4 && !this.resolvingIndex) {
        const link = this.chain.at(-1);
        if (link) {
          const targets = [...(link.targets ?? [])];
          for (let i = 0; i < bytes[1]; i++) {
            const t = { controller: bytes[2 + i * 4], location: bytes[3 + i * 4], sequence: bytes[4 + i * 4] };
            if (!targets.some(x => x.controller === t.controller && x.location === t.location && x.sequence === t.sequence)) targets.push(t);
          }
          link.targets = targets;
        }
      } else if (msg.opcode === 2 && bytes.length >= 7 && bytes[1] === 11) {
        const link = this.chain.find(e => e.index === this.resolvingIndex);
        if (link?.code === MITSU.imperm && link.controller === 1 && link.location === SZ &&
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
          if (link.controller === 0) {
            if (link.code === MITSU.seventhTachyon) this.xyzOnlyTurn = true;
            if (link.code === MITSU.wousu && link.location === HAND ||
              link.code === MITSU.nephyrabyss && link.location === GY ||
              link.code === MITSU.echidna && link.description === id(MITSU.echidna, 1)) this.usedReptileLockTurn = true;
          }
          if (link.code === MITSU.droll) this.drawLocked = true;
          if (link.controller === 0 && link.code === MITSU.dominusPurge && link.location === HAND)
            this.dominusPurgeLocked = true;
          if (link.controller === 0 && link.code === MITSU.spLittleKnight && link.description === id(link.code, 0)) {
            this.directAttackLocked = true;
          }
        }
        this.resolvingIndex = 0;
      } else if ((msg.opcode === 75 || msg.opcode === 76) && bytes.length >= 2) {
        const idx = bytes[1];
        const entry = this.chain.find(e => e.index === idx);
        if (entry) {
          entry.negated = true;
          if (msg.opcode === 75 && entry.controller === 0) {
            if (entry.code === MITSU.habakiri && entry.location === HAND) this.usedHabakiriDuel = false;
            if (entry.code === MITSU.habakiri && (entry.location === GY || entry.location === BANISHED)) this.usedHabakiriTributeTurn = false;
            if (entry.code === MITSU.murakumo && (entry.location === GY || entry.location === BANISHED)) this.usedMurakumoTributeTurn = false;
            if (entry.code === MITSU.futsu && (entry.location === GY || entry.location === BANISHED)) this.usedFutsuTributeTurn = false;
            if (entry.code === MITSU.saji) this.usedSajiTurn = false;
            if (entry.code === MITSU.aramasa) this.usedAramasaTurn = false;
            if (entry.code === MITSU.kusanagi) this.usedKusanagiTurn = false;
            if (entry.code === MITSU.prayers) this.usedPrayersTurn = false;
          }
        }
        this.negatedChainIndices.add(idx);
      } else if (msg.opcode === 74) {
        this.chain = [];
        this.resolvingIndex = 0;
        this.negatedChainIndices.clear();
      }
    }
  }

  resolvingEntry(): ChainEntry | undefined {
    if (this.resolvingIndex > 0) return this.chain.find(e => e.index === this.resolvingIndex);
    return this.chain[this.chain.length - 1];
  }

  topOpponentChain(): ChainEntry | undefined {
    for (let i = this.chain.length - 1; i >= 0; i--) {
      if (this.chain[i].controller === 1) return this.chain[i];
    }
    return undefined;
  }

  record(turn: number, opcode: number, reason: string, code?: number) {
    this.trace.push({ turn, opcode, code, reason });
    if (this.trace.length > 256) this.trace.shift();
  }
}

class Engine {
  private readonly p: Prompt;
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly sz: Card[];
  private readonly gy: Card[];
  private readonly banished: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeSz: Card[];
  private readonly foeGy: Card[];
  private readonly byKey = new Map<string, Card>();

  constructor(
    private readonly s: State,
    private readonly printed: State,
    private readonly mem: Memory,
    private readonly deck: Deck,
  ) {
    this.p = s.prompt!;
    this.cards = s.cards.map(c => ({ ...c, disabled: c.disabled ?? Boolean((c.status ?? 0) & 1) }));
    this.hand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.board = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.sz = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.gy = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.banished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.extra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.foeSz = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.foeGy = this.cards.filter(c => c.controller === 1 && c.location === GY);
    for (const c of this.cards) this.byKey.set(cardKey(c), c);
  }

  private detail(c: Card): Card {
    return { ...this.byKey.get(cardKey(c)), ...c };
  }

  private fail(msg: string): never {
    throw new Error(`MitsurugiPilot: ${msg} (opcode=${this.p.opcode})`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision {
    if (code === MITSU.called && [10, 11, 12, 16].includes(this.p.opcode) && 'value' in answer &&
      (this.p.opcode !== 12 || answer.value === 1)) this.rememberCalledTarget();
    this.mem.record(this.s.turn, this.p.opcode, reason, code);
    return { answer, reason };
  }

  private options(): Choice[] {
    return this.p.choices ?? [];
  }

  private hasOnBoard(code: number): boolean {
    return this.board.some(c => c.code === code && isFaceUp(c));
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

  private hasInSz(code: number): boolean {
    return this.sz.some(c => c.code === code);
  }

  private isOwnTurn(): boolean {
    return this.s.turnPlayer === 0;
  }

  private deckHas(code: number): boolean {
    return this.deck.main.includes(code) || this.deck.extra.includes(code);
  }

  private remainingInDeck(code: number): number {
    const total = this.deck.main.filter(x => x === code).length;
    if (total === 0) return 0;
    const known = this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK).length;
    return Math.max(0, total - known);
  }

  private hasLv5PlusReptileOnBoard(): boolean {
    return this.board.some(c => isFaceUp(c) && isReptile(c) && lvOf(c) >= 5);
  }

  private hasMitsuRitualOnBoard(): boolean {
    return this.board.some(c => isFaceUp(c) && isMitsuRitual(c.code));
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

  private isDominusBlocked(c: Card): boolean {
    if (!this.mem.dominusPurgeLocked) return false;
    return (attrOf(c) & (ATTR_LIGHT | ATTR_EARTH | ATTR_WIND)) !== 0;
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

  private handCount(player: 0 | 1, fallback?: number): number {
    const counts = this.s.counts?.[player] as Record<string | number, number | undefined> | undefined;
    const n = counts?.[HAND] ?? counts?.['2'] ?? counts?.hand;
    if (typeof n === 'number') return n;
    return fallback ?? (player === 0 ? this.hand.length : 0);
  }

  private prayersCanSearch(): boolean {
    return !this.mem.drawLocked && [MITSU.habakiri, MITSU.saji, MITSU.aramasa, MITSU.kusanagi, MITSU.futsu, MITSU.murakumo, MITSU.wousu]
      .some(code => this.remainingInDeck(code) > 0);
  }

  private prayersCanRevive(): boolean {
    return this.s.lp[0] > 800 && this.board.length < 5 && [...this.gy, ...this.hand].some(m =>
      isMitsuMonster(m.code) && (!isMitsuRitual(m.code) || m.location === GY && ((m.status ?? 0) & 8) !== 0));
  }

  private superPolyPlayable(minHand: number): boolean {
    if (this.hand.length < minHand) return false;
    const foeFaceUp = this.foes.filter(isFaceUp);
    if (!foeFaceUp.length) return false;
    const hasGarura = this.hasInExtra(MITSU.garura);
    const hasMudragon = this.hasInExtra(MITSU.mudragon);
    if (!hasGarura && !hasMudragon) return foeFaceUp.length >= 2;
    const pairWorks = (a: Card, b: Card) => {
      const ra = raceOf(a), rb = raceOf(b), aa = attrOf(a), ab = attrOf(b);
      if (hasGarura && ra && ra === rb && aa && aa === ab && a.code !== b.code) return true;
      if (hasMudragon && aa && aa === ab && ra && rb && ra !== rb) return true;
      return false;
    };
    for (let i = 0; i < foeFaceUp.length; i++) {
      for (let j = i + 1; j < foeFaceUp.length; j++) {
        if (pairWorks(foeFaceUp[i], foeFaceUp[j])) return true;
      }
    }
    const ownExpendable = this.board.filter(m => isFaceUp(m) && !isMitsuRitual(m.code) &&
      m.code !== MITSU.ryzealDetonator && m.code !== MITSU.desirae && m.code !== MITSU.highCaesar &&
      this.ownFieldMonsterValue(m) < 90);
    return foeFaceUp.some(f => this.foeThreatScore(f) >= 65 && ownExpendable.some(o => pairWorks(f, o)));
  }

  private toPublicEffect(e: ChainEntry): PublicEffect {
    const effectIndex = e.description >= e.code * 16 && e.description < e.code * 16 + 16
      ? e.description - e.code * 16
      : 0;
    return {
      card: e.code,
      effect: effectIndex,
      location: e.location,
      owner: e.controller,
      key: `${e.controller}:${e.code}:${e.location}:${e.sequence}:${e.description}`,
      description: e.description,
      sequence: e.sequence,
      resolved: e.resolved,
      targets: e.targets,
      disabled: Boolean(e.negated),
    };
  }

  private ownNegationAlreadyOnChain(): boolean {
    const response = this.mem.chain.at(-1);
    if (!response || response.controller !== 0 || response.negated || response.resolved) return false;
    const target = this.mem.chain.at(-2);
    if (!target || target.controller !== 1 || target.negated || target.resolved) return false;
    return response.code === MITSU.murakumo ? response.location === MZ && response.description === id(response.code, 1) &&
      this.handCount(1, 1) === 0 :
      [MITSU.ash, MITSU.imperm, MITSU.veiler, MITSU.belle, MITSU.greatPurification,
        MITSU.dominusPurge, MITSU.highCaesar, MITSU.desirae, MITSU.called].some(code => code === response.code);
  }

  private utilityFrame(): UtilityFrame {
    return {
      cards: this.cards.map(c => this.toUtilityCard(c)),
      chains: this.mem.chain.map(e => this.toPublicEffect(e)),
      used: this.mem.activatedOnTurn,
      turnPlayer: this.s.turnPlayer,
      phase: this.s.phase,
      turn: this.s.turn,
      lp: [this.s.lp[0] ?? 8000, this.s.lp[1] ?? 8000],
      plannedSpecialSummons: this.hand.some(c => isMitsuMonster(c.code) || c.code === MITSU.ritual || c.code === MITSU.prePrep || isRyzealMain(c.code) || c.code === MITSU.engraver),
    };
  }

  private ownFieldMonsterValue(c: Card): number {
    if (c.code === MITSU.murakumo) return 150;
    if (c.code === MITSU.futsu) return 135;
    if (c.code === MITSU.habakiri) return 125;
    if (c.code === MITSU.ryzealDetonator) return 145;
    if (c.code === MITSU.desirae || c.code === MITSU.highCaesar) return 145;
    if (c.code === MITSU.abao || c.code === MITSU.ragnaraikaChain || c.code === MITSU.zeus) return 135;
    if (c.code === MITSU.dynaMondo) return this.hasInGy(MITSU.murakumo) ? 120 : 80;
    if (c.code === MITSU.spLittleKnight || c.code === MITSU.ipMasq) return 115;
    if (c.code === MITSU.baguska && isDefense(c)) return 110;
    if (c.code === MITSU.ryzealDuoDrive) return 65;
    if (c.code === MITSU.saji || c.code === MITSU.aramasa || c.code === MITSU.kusanagi) return 40;
    return Math.min(110, Math.floor(atkOf(c) / 30));
  }

  private foeThreatScore(c: Card): number {
    const pub = this.toPublicCard(c);
    let score = publicFieldRemovalValue(pub);
    if (isMonster(c)) score += Math.min(60, Math.floor(atkOf(c) / 60));
    if (!isFaceUp(c)) score -= 12;
    return score;
  }

  private attackValue(attacker: Card, target: Card): number {
    return publicBattleAttackValue(this.toUtilityCard(attacker), this.toUtilityCard(target), {
      cards: this.cards.map(c => this.toUtilityCard(c)),
    });
  }

  private canDirectAttack(attacker: Card): boolean {
    return !this.mem.directAttackLocked && !this.mem.noDirectAttackSlots.has(`${attacker.sequence}:${attacker.code}`);
  }

  private canAttack(attacker: Card): boolean {
    return atkOf(attacker) > 0 && (this.foes.length ? this.foes.some(f => this.attackValue(attacker, f) > 0) :
      this.canDirectAttack(attacker));
  }

  private canKillOpponent(): boolean {
    if (this.s.turn <= 1 || this.mem.directAttackLocked && !this.foes.length) return false;
    const attackers = this.board.filter(c => isFaceUp(c) && !isDefense(c) && atkOf(c) > 0 &&
      !this.mem.attacked.has(`${c.location}:${c.sequence}:${c.code}`));
    const memo = new Map<number, number>();
    const damage = (ready: number, foes: number): number => {
      if (!foes) return this.mem.directAttackLocked ? 0 : attackers.reduce((sum, a, i) => sum + ((ready & 1 << i) && this.canDirectAttack(a) ? atkOf(a) : 0), 0);
      const key = ready << this.foes.length | foes;
      const known = memo.get(key);
      if (known !== undefined) return known;
      let best = 0;
      for (const [a, attacker] of attackers.entries()) {
        if (!(ready & 1 << a)) continue;
        for (const [f, defender] of this.foes.entries()) {
          if (!(foes & 1 << f) || !isFaceUp(defender) || this.attackValue(attacker, defender) <= 0 ||
            atkOf(attacker) <= (isDefense(defender) ? defOf(defender) : atkOf(defender))) continue;
          const dealt = isDefense(defender) ? 0 : atkOf(attacker) - atkOf(defender);
          best = Math.max(best, dealt + damage(ready ^ 1 << a, foes ^ 1 << f));
        }
      }
      memo.set(key, best);
      return best;
    };
    return damage((1 << attackers.length) - 1, (1 << this.foes.length) - 1) >= this.s.lp[1];
  }

  private preferredRitualOrigin(): number {
    const ritualists = [MITSU.habakiri, MITSU.murakumo, MITSU.futsu];
    const deckTargets = ritualists.filter(code => this.remainingInDeck(code) > 0);
    const handTargets = this.hand.filter(c => isMitsuRitual(c.code));
    if (this.mem.usedRitualHandTurn || !handTargets.length) return DECK;
    if (this.mem.usedRitualDeckTurn || !deckTargets.length) return HAND;
    const properMaterial = this.board.some(c => isMitsuRitual(c.code) && !c.disabled && ((c.status ?? 0) & 8) !== 0 &&
      (c.code !== MITSU.murakumo || this.foes.length > 0));
    const handEight = [...this.hand, ...this.board].filter(c => isMitsuRitual(c.code) || isReptile(c) && lvOf(c) === 8);
    const deckFour = [MITSU.saji, MITSU.aramasa, MITSU.kusanagi].filter(code => this.remainingInDeck(code) > 0).length;
    if (this.mem.enemyDrawTaxes.has(MITSU.fuwalos) && !this.mem.enemyDrawTaxes.has(MITSU.purulia) && deckFour >= 2) return HAND;
    if (properMaterial && deckFour >= 2 && (this.hand.filter(c => c.code === MITSU.ritual).length > 1 ||
      !this.mem.usedKusanagiTurn && this.remainingInDeck(MITSU.kusanagi) > 0)) return DECK;
    if (handTargets.every(c => c.code === MITSU.habakiri) && deckTargets.includes(MITSU.murakumo) &&
      !this.mem.usedHabakiriTributeTurn) return DECK;
    if (deckFour >= 2) return HAND;
    const fieldFour = this.board.filter(c => (isMitsuLow(c.code) || isReptile(c) && lvOf(c) === 4)).length;
    if (handEight.length < 2 && deckFour + fieldFour < 2) return DECK;
    return this.hasInHand(MITSU.murakumo) && !this.hasOnBoard(MITSU.murakumo) ? HAND : DECK;
  }

  private pendingNonXyz(): boolean {
    return this.options().some(o => o.label === L.special && o.card?.location === EXTRA &&
      !isXyz(this.detail(o.card)) && this.scoreSpecialSummon(this.detail(o.card)) > 700);
  }

  // ==================== COMMAND (IDLE / BATTLE / CHAIN) ====================

  private command(): Decision {
    if (this.p.opcode === 16) return this.chainCommand();
    if (this.p.opcode === 10) return this.battleCommand();
    return this.idleCommand();
  }

  private taxedSummon(c: Card, inherent: boolean): boolean {
    if (!this.isOwnTurn() || this.mem.drawLocked || this.mem.enemyDrawTaxes.size === 0) return false;
    const effectOrigins: Readonly<Record<number, number>> = {
      [MITSU.habakiri]: DECK, [MITSU.prayers]: GY, [MITSU.magatama]: HAND,
      [MITSU.sequence]: EXTRA, [MITSU.requiem]: DECK, [MITSU.engraver]: GY,
      [MITSU.ryzealIce]: DECK, [MITSU.ryzealNode]: GY, [MITSU.ogdoDaybreak]: DECK,
      [MITSU.wousu]: GY, [MITSU.nauya]: GY, [MITSU.nunu]: GY,
    };
    let origin = inherent ? c.location : effectOrigins[c.code];
    if (!inherent && c.code === MITSU.ritual) origin = this.preferredRitualOrigin();
    if (!inherent && c.code === MITSU.prayers && this.s.lp[0] <= 800) return false;
    if (!inherent && c.code === MITSU.habakiri && c.location !== HAND) return false;
    if (!inherent && c.code === MITSU.engraver && c.location !== GY) return false;
    if (!origin) return false;
    const taxes = this.mem.enemyDrawTaxes;
    const taxed = taxes.has(MITSU.maxx) || origin === HAND && taxes.has(84192580) ||
      (origin === DECK || origin === EXTRA) && taxes.has(42141493) ||
      (origin === GY || origin === BANISHED) && taxes.has(87126721);
    return taxed && (this.board.some(c => !c.disabled && this.isCoreBoss(c)) || this.sz.some(c => c.code === MITSU.greatPurification));
  }

  private rememberCalledTarget(): void {
    const frame = this.utilityFrame();
    const called = frame.cards.find(c => c.code === MITSU.called && c.controller === 0 && (c.location === SZ || c.location === HAND));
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

  private idleCommand(): Decision {
    const opts = this.options();
    const scored = ranked(opts, o => this.scoreIdleChoice(o));
    const best = scored[0];
    if (!best) this.fail('no idle choice');
    const c = best.item.card ? this.detail(best.item.card) : undefined;
    if (c) {
      this.mem.lastActionCode = c.code;
      this.mem.lastActionDesc = choiceDescription(best.item);
      if (best.item.label === L.special) this.mem.inherentSummon = { code: c.code, location: c.location };
      if (c.code === MITSU.ritual) this.mem.ritualOrigin = this.mem.ritualTarget = 0;
    }
    return this.emit({ value: best.item.value }, `idle: ${best.item.label} (${c?.code ?? 0}) score=${best.score}`, c?.code);
  }

  private scoreIdleChoice(o: Choice): number {
    const label = o.label;
    const c = o.card ? this.detail(o.card) : undefined;

    if (label === L.shuffle) return -1000;
    if (label === L.end) return this.s.turn === 1 ? 12 : 5;
    if (label === L.main2) return 2;
    if (label === L.battle) {
      if (this.s.turn <= 1) return -500;
      if (this.evenlyWindow()) return 1100;
      if (this.canKillOpponent()) return 1080;
      return this.board.some(m => isFaceUp(m) && !isDefense(m) && this.canAttack(m)) ? 35 : -300;
    }
    if (!c) return -100;

    if (label === L.activate) return this.scoreMainActivate(c, choiceDescription(o));
    if (label === L.normal) return this.scoreNormalSummon(c);
    if (label === L.special) return this.scoreSpecialSummon(c);
    if (label === L.setSpell) return this.scoreSetSpellTrap(c);
    if (label === L.setMonster) return this.board.length === 0 && this.s.turn > 1 ? 15 : -80;
    if (label === L.repos) return this.scoreRepos(c);
    return -50;
  }

  private scoreMainActivate(c: Card, desc: number): number {
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === MITSU.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (this.taxedSummon(c, false)) return -300;
    const code = c.code;
    const loc = c.location;

    // 1. Top Priority Searchers & Starters
    if (code === MITSU.prePrep) return 960;
    if (code === MITSU.decayedGrimoire) return 940;
    if (code === MITSU.bonfire) return 930;
    if (code === MITSU.seventhTachyon) return this.hand.length >= 2 && !this.mem.drawLocked ? (this.pendingNonXyz() ? 650 : 915) : -20;
    if (code === MITSU.duster) return this.foeSz.length >= 2 ? 940 : -40;
    if (code === MITSU.lightningStorm) return this.foeSz.length >= 2 || this.foes.filter(m => !isDefense(m)).length >= 2 ? 930 : -40;
    if (code === MITSU.thrust) return !this.mem.drawLocked && this.thrustTargets().length ? 900 : -90;

    // 2. Habakiri 1-card starter (hand reveal)
    if (code === MITSU.habakiri && loc === HAND) return 950;

    // 3. Snake Rain (Ogdoadic mega starter)
    if (code === MITSU.snakeRain) {
      const safeDiscard = this.hand.some(h => h.code !== MITSU.snakeRain && h.code !== MITSU.nightSwordSerpent &&
        this.scoreDiscard(h) >= 100);
      return safeDiscard ? 935 : this.hand.length >= 2 && !this.hasMitsuRitualOnBoard() ? 690 : -20;
    }

    // 4. Ogdoadic hand-send starters (before locks)
    if (code === MITSU.nunu && loc === HAND) return 890;
    if (code === MITSU.nauya && loc === HAND) return 885;

    // 5. Fiendsmith engine starters (before Ryzeal/Reptile lock!)
    if (!this.mem.usedRyzealLockTurn && !this.mem.usedReptileLockTurn) {
      if (code === MITSU.engraver && loc === HAND) return 905;
      if (code === MITSU.tract && loc === HAND) return 900;
      if (code === MITSU.requiem && loc === MZ) return 895;
      if (code === MITSU.engraver && loc === GY) return 860;
      if (code === MITSU.sequence && loc === MZ) return 850;
      if (code === MITSU.sequence && loc === GY && this.hasOnBoard(MITSU.desirae)) return 880; // Equip to Desirae!
      if (code === MITSU.requiem && loc === GY && (this.hasOnBoard(MITSU.desirae) || this.hasOnBoard(MITSU.engraver))) return 780;
      if (code === MITSU.lacrimaFusion && loc === GY) return 750;
      if (code === MITSU.agnumday && loc === MZ) return 760;
    }

    // 6. Mitsurugi Ritual Spells & Demise
    if (code === MITSU.ritual) return 875;
    if (code === MITSU.mirror && (loc === HAND || loc === SZ)) return 855;
    if (code === MITSU.demiseRuin) {
      if (this.s.lp[0] <= 2000) return -150;
      if (loc === HAND && (desc === 0 || desc === id(code, 0))) return this.hasMitsuRitualOnBoard() ? 650 : 850;
      if (loc === MZ && desc === id(code, 1)) {
        const own = this.board.filter(m => m.sequence !== c.sequence).reduce((sum, m) => sum + this.ownFieldMonsterValue(m), 0) +
          this.sz.reduce((sum, m) => sum + (m.code === MITSU.greatPurification ? 110 : 45), 0);
        const enemy = [...this.foes, ...this.foeSz].reduce((sum, m) => sum + Math.max(0, this.foeThreatScore(m)), 0);
        const lethal = this.s.turn > 1 && this.s.phase === 0x04 && !this.mem.directAttackLocked && atkOf(c) + 2900 >= this.s.lp[1];
        return enemy > 0 && (lethal || enemy - own >= 80) ? 890 : -150;
      }
      return -150;
    }

    // 7. Mitsurugi Prayers (Quick-Play)
    if (code === MITSU.prayers) {
      const canSearch = this.prayersCanSearch();
      const canRevive = this.prayersCanRevive();
      if (!canSearch && !canRevive) return -100;
      // Strongest when we have a reptile in hand/field to tribute, or need a starter/revive
      const hasTribute = [...this.hand, ...this.board].some(m => isReptile(m));
      const needStarter = !this.hasMitsuRitualOnBoard() && !this.hasInHand(MITSU.ritual) && !this.hasInHand(MITSU.habakiri);
      if (hasTribute && (needStarter || this.hasInGy(MITSU.murakumo) || this.hasInHand(MITSU.habakiri) || this.hasInHand(MITSU.murakumo))) {
        return 840;
      }
      if (needStarter) return 820;
      // On Turn 1 if we already have full board + Murakumo in GY, keep Prayers set for opponent's turn!
      if (this.s.turn === 1 && this.hasMitsuRitualOnBoard() && this.hasInGy(MITSU.murakumo)) return -30;
      return 640;
    }

    // 8. Mitsurugi Magatama (Quick-Play)
    if (code === MITSU.magatama) {
      if (this.foes.some(isFaceUp) || this.foeSz.some(isFaceUp)) return 730;
      if (this.hand.some(m => isMitsuRitual(m.code)) && this.board.length >= 1) return 710;
      return -30;
    }

    // 9. Ryzeal engine effects
    if (code === MITSU.ryzealDuoDrive && loc === MZ) return 870;
    if (code === MITSU.ryzealCross && loc === HAND) return 830;
    if (code === MITSU.ryzealCross && loc === SZ) return 770;
    if (code === MITSU.ryzealNode && loc === MZ) return 780;
    if (code === MITSU.ryzealDetonator && loc === MZ) {
      if (this.foes.length + this.foeSz.length > 0) return 720;
      return -40;
    }

    // 10. Ogdoadic GY & Field effects
    if (code === MITSU.nunu && loc === GY) {
      if (this.pendingNonXyz() && this.board.length > 0 && !this.hasInGy(MITSU.keurse)) return -50;
      return this.board.length < 5 ? 810 : -20;
    }
    if (code === MITSU.keurse && loc === GY) {
      // Tribute a low-value body or Mitsu monster (triggers Mitsu tribute!)
      const hasGoodTribute = this.board.some(m =>
        m.code === MITSU.nightSwordSerpent || isMitsuMonster(m.code) || m.code === MITSU.nunu || m.code === MITSU.lamia || (typeOf(m) & TYPE_TOKEN) !== 0
      );
      return hasGoodTribute ? 805 : -25;
    }
    if (code === MITSU.ogdoDaybreak && (loc === HAND || loc === SZ)) {
      // Tribute Lv8 Mitsurugi Ritual for 4 tokens + ritual re-summon!
      const hasLv8Reptile = this.board.some(m => isFaceUp(m) && isReptile(m) && lvOf(m) >= 8);
      if (hasLv8Reptile && this.board.length <= 3) return 885;
      const hasReptile = this.board.some(m => isFaceUp(m) && isReptile(m) && lvOf(m) >= 4);
      return hasReptile && this.board.length <= 3 ? 780 : -20;
    }
    if (code === MITSU.ogdoDaybreak && loc === GY) return 765;
    if (code === MITSU.nephyrabyss && loc === MZ) return 795;

    // 11. Extra Deck Utility Activations
    if (code === MITSU.gallantGranite && loc === MZ) return 800;
    if (code === MITSU.dugares && loc === MZ) return 785;
    if (code === MITSU.emerl && loc === MZ) return 755;
    if (code === MITSU.echidna && loc === MZ) {
      return this.foes.some(m => isFaceUp(m) && atkOf(m) === 0) ? 790 : -30;
    }
    if (code === MITSU.hagakureLizard && loc === MZ) {
      return this.gy.some(m => isReptile(m) && atkOf(m) <= 2000) ? 740 : -30;
    }
    if (code === MITSU.cyberseWitch && loc === MZ) return 760;
    if (code === MITSU.ragnaraikaStag && loc === MZ) return this.foeSz.length > 0 ? 735 : -20;
    if ((code === MITSU.ragnaraikaChain || code === MITSU.ragnaraikaStag) && loc === GY) return 725;
    if (code === MITSU.tornadoDragon && loc === MZ) return this.foeSz.length > 0 ? 720 : -30;
    if (code === MITSU.exciton && loc === MZ) return !this.canKillOpponent() && excitonGain(this.s, c) >= 80 ? 730 : -80;
    if (code === MITSU.abao && loc === MZ) {
      return this.foes.length + this.foeSz.length > 0 || this.gy.some(m => isMitsuRitual(m.code)) ? 735 : -25;
    }
    if (code === MITSU.dharc && loc === MZ) return 715;
    if (code === MITSU.greatPurification && loc === GY) {
      return this.gy.some(m => isReptile(m)) && this.board.length >= 1 ? 700 : -40;
    }
    if (code === MITSU.sacredGround && loc === HAND) return 710;
    if (code === MITSU.sacredGround && loc === SZ) return 705;

    // 12. Board Breakers & Generic Spells
    if (code === MITSU.talents) return 835;
    if (code === MITSU.superPoly) return this.superPolyPlayable(2) ? 780 : -60;
    if (code === MITSU.fallenAndVirtuous) {
      return this.foes.some(isFaceUp) || this.foeSz.some(isFaceUp) ? 740 : -30;
    }
    if (code === MITSU.droplet) {
      return this.foes.some(m => isFaceUp(m) && this.foeThreatScore(m) >= 55) ? 710 : -80;
    }
    if (code === MITSU.called) {
      const tgt = calledRevivalTargetInstance(this.toUtilityCard(c), this.utilityFrame());
      return tgt ? 690 : -90;
    }
    if (code === MITSU.zeus && loc === MZ) return this.scoreChainActivate(c, desc);
    if (code === MITSU.typhon && loc === MZ) return !effectDisabled(c) && this.foes.length > 0 ? 740 : -30;
    if (code === MITSU.tract && loc === GY) return 760;

    return 520;
  }

  private scoreNormalSummon(c: Card): number {
    const code = c.code;
    if (code === MITSU.sphereMode) return this.foes.filter(m => !m.disabled && this.foeThreatScore(m) >= 50).length >= 3 ? 950 : -300;
    const highLevel = [MITSU.keurse, MITSU.nephyrabyss, MITSU.wousu, MITSU.engraver, MITSU.demiseRuin];
    const guard = guardNormalSummon(code, highLevel.some(id => id === code) ? 5 : lvOf(c));
    if (guard !== undefined || code === MITSU.lancea) return -300;
    if (code === MITSU.aramasa) return 865;
    if (code === MITSU.saji) return 860;
    if (code === MITSU.kusanagi) return this.gy.some(x => isMitsuCard(x.code)) ? 850 : 620;
    if (code === MITSU.lacrimaCrimson && !this.mem.usedRyzealLockTurn && !this.mem.usedReptileLockTurn) return 855;
    if (code === MITSU.ryzealIce) return 850;
    if (code === MITSU.nauya) return 830;
    if (code === MITSU.lamia) return 825;
    if (code === MITSU.ryzealSword || code === MITSU.ryzealStar || code === MITSU.ryzealExt || code === MITSU.ryzealNode) return 790;
    if (code === MITSU.lurrie && !this.mem.usedRyzealLockTurn && !this.mem.usedReptileLockTurn) return 770;
    if (code === MITSU.nightSwordSerpent || code === MITSU.nunu) return 680;
    // Never waste precious handtraps (Ash, Droll, Fuwalos, Belle, Ogre, Veiler, Purulia) as Normal Summons!
    if (
      code === MITSU.ash || code === MITSU.droll || code === MITSU.fuwalos ||
      code === MITSU.purulia || code === MITSU.belle || code === MITSU.ogre || code === MITSU.veiler
    ) {
      return -150;
    }
    return 120;
  }

  private isCoreBoss(c: Card): boolean {
    return (
      isMitsuRitual(c.code) ||
      c.code === MITSU.ryzealDetonator ||
      c.code === MITSU.highCaesar ||
      c.code === MITSU.desirae ||
      c.code === MITSU.zeus ||
      c.code === MITSU.abao ||
      c.code === MITSU.ragnaraikaChain ||
      c.code === MITSU.spLittleKnight ||
      c.code === MITSU.ipMasq ||
      c.code === MITSU.dynaMondo ||
      c.code === MITSU.baguska ||
      c.code === MITSU.underworldGoddess ||
      c.code === MITSU.typhon
    );
  }

  private expendableBoardCount(): number {
    return this.board.filter(m => !this.isCoreBoss(m)).length;
  }

  private scoreSpecialSummon(c: Card): number {
    if (this.taxedSummon(c, true)) return -300;
    const code = c.code;
    const loc = c.location;

    // Main Deck Inherent Special Summons
    if (loc === HAND) {
      if (isRyzealMain(code) && (this.pendingNonXyz() || this.nunuActive())) return -80;
      if (code === MITSU.ryzealExt) return 880;
      if (code === MITSU.ryzealSword) return 875;
      if (code === MITSU.ryzealIce) return 870;
      if (code === MITSU.ryzealNode) return 840;
      if (code === MITSU.ryzealStar) return 835;
      if (code === MITSU.wousu) {
        // Wousu tributes an opponent's monster + 1 reptile in hand, locks us to Reptiles for the turn!
        // Use it when opponent has a threatening monster and we don't need non-reptile plays first
        if (this.foes.length > 0 && !this.hasInHand(MITSU.engraver) && !this.hasInHand(MITSU.ryzealExt)) {
          return 845;
        }
        return this.foes.some(m => this.foeThreatScore(m) >= 80) ? 760 : -40;
      }
      return 600;
    }

    // Extra Deck Summons
    if (loc === EXTRA) {
      if (this.mem.usedRyzealLockTurn && (!isXyz(c) || (c.rank ?? lvOf(c)) !== 4) ||
        this.mem.xyzOnlyTurn && !isXyz(c) ||
        (this.mem.usedReptileLockTurn || this.nunuActive()) && !isReptile(c) && code !== MITSU.kingFeralImps && code !== MITSU.echidna) return -300;
      // Fiendsmith Climb
      if (code === MITSU.requiem) return 890;
      if (code === MITSU.sequence) return 855;
      if (code === MITSU.highCaesar) return 850;
      if (code === MITSU.agnumday) return 750;
      if (code === MITSU.bucephalusMagi) return 710;

      // Ryzeal Xyz
      if (code === MITSU.ryzealDuoDrive) return 865;
      if (code === MITSU.ryzealDetonator) return 860;
      if (code === MITSU.eclipseTwins) return this.hasOnBoard(MITSU.ryzealDetonator) || this.hasInGy(MITSU.ryzealDetonator) ? 770 : 690;
      // Never overlay our Lv8 Mitsurugi Rituals into Starliege Photon (it's a Seventh Tachyon reveal target!)
      if (code === MITSU.starliegePhoton || code === MITSU.masquerade104 || code === MITSU.mereologic) return -180;

      // Reptile / Ritual Extra Deck
      const fodder = this.expendableBoardCount();
      if (code === MITSU.echidna) return this.foes.some(isFaceUp) && fodder >= 2 ? 790 : -60;
      if (code === MITSU.ragnaraikaChain) return fodder >= 3 ? 785 : -60;
      if (code === MITSU.ragnaraikaStag) return this.foeSz.length > 0 && fodder >= 2 ? 775 : -60;
      if (code === MITSU.abao) return fodder >= 3 ? 780 : -60;
      if (code === MITSU.dynaMondo) {
        // Only make Dyna Mondo if we have >=2 Rituals on board (keeping 1 boss) OR opponent has a big card to spin and we have follow-up
        const ritualCount = this.board.filter(m => isMitsuRitual(m.code)).length;
        if (ritualCount >= 2 && fodder >= 1) return 775;
        if (this.foes.length + this.foeSz.length >= 1 && this.hasInGy(MITSU.murakumo) && ritualCount >= 1 && fodder >= 1) return 745;
        return -80;
      }
      if (code === MITSU.ipMasq) {
        return fodder >= 2 ? 770 : -80;
      }
      if (code === MITSU.spLittleKnight) {
        // NEVER link away our core Ritual / Xyz / Fusion bosses just to make S:P!
        if (fodder < 2) return -120;
        if (this.foes.length + this.foeSz.length > 0) return 765;
        return 720;
      }
      if (code === MITSU.hagakureLizard) {
        return fodder >= 2 ? 730 : -80;
      }
      if (code === MITSU.cyberseWitch) {
        return this.hand.some(isSpell) && fodder >= 2 ? 755 : -80;
      }
      if (code === MITSU.gallantGranite) {
        return this.remainingInDeck(MITSU.nibiru) > 0 && this.board.filter(m => lvOf(m) === 4).length >= 2 ? 720 : -50;
      }
      if (code === MITSU.dugares) return this.board.filter(m => lvOf(m) === 4).length >= 2 ? 715 : -40;
      if (code === MITSU.baguska) {
        return this.s.turn === 1 && !this.hasMitsuRitualOnBoard() && !this.hasOnBoard(MITSU.ryzealDetonator) ? 745 : -60;
      }
      if (code === MITSU.tornadoDragon) return this.foeSz.length > 0 ? 735 : -50;
      if (code === MITSU.exciton) return !this.canKillOpponent() && excitonGain(this.s, c) >= 90 ? 750 : -100;
      if (code === MITSU.zeus) return this.s.phase === 0x100 &&
        this.board.some(x => zeusBase(x) && zeusGain(this.cards, x) >= 60) ? 810 : -80;
      if (code === MITSU.typhon) return this.foes.some(m => atkOf(m) >= 3000) && !this.hasMitsuRitualOnBoard() ? 740 : -120;
      if (code === MITSU.underworldGoddess)
        return goddessMaterials([...this.board, ...this.foes])?.some(x => x.controller === 1 &&
          ((x.attack ?? 0) >= 3000 || this.foeThreatScore(x) >= 95)) ? 760 : -100;
      if (code === MITSU.linkSpider) return this.board.some(m => (typeOf(m) & TYPE_TOKEN) !== 0) ? 710 : -80;
      if (code === MITSU.dharc) return this.foeGy.some(m => isMonster(m) && (attrOf(m) & ATTR_DARK) !== 0) ? 720 : -60;
      return 300;
    }
    return 400;
  }

  private nunuActive(): boolean {
    return this.mem.nunuSequence !== undefined &&
      this.board.some(c => c.code === MITSU.nunu && c.sequence === this.mem.nunuSequence && isFaceUp(c) && !c.disabled);
  }

  private evenlyWindow(): boolean {
    return this.s.turn > 1 && this.isOwnTurn() && this.board.length + this.sz.length === 0 &&
      this.hasInHand(MITSU.evenly) && this.foes.length + this.foeSz.length >= 3;
  }

  private thrustTargets(): number[] {
    return [MITSU.ritual, MITSU.prePrep, MITSU.snakeRain, MITSU.talents, MITSU.lightningStorm, MITSU.duster, MITSU.evenly]
      .filter(code => this.remainingInDeck(code) > 0 && (code === MITSU.evenly ? this.s.phase === 4 &&
        this.board.length + this.sz.length <= 1 && this.foes.length + this.foeSz.length >= 3 :
        this.foes.length > 0 && (code === MITSU.ritual ? !this.hasInHand(code) :
          code === MITSU.duster || code === MITSU.lightningStorm ? this.foeSz.length >= 2 : !this.hasInHand(code))));
  }

  private scoreSetSpellTrap(c: Card): number {
    if (c.code === MITSU.evenly) return this.evenlyWindow() ? -100 : this.board.length + this.sz.length <= 1 ? 60 : -100;
    if (c.code === MITSU.warning || c.code === MITSU.judgment) return 105;
    const code = c.code;
    if (code === MITSU.greatPurification) return 610;
    if (code === MITSU.paradise) return 590;
    if (code === MITSU.imperm) return 585;
    if (code === MITSU.dominusPurge) return 580; // Setting Dominus Purge avoids the hand-activation lock!
    if (code === MITSU.prayers) return 575;
    if (code === MITSU.magatama) return 570;
    if (code === MITSU.called) return 565;
    if (code === MITSU.superPoly) return 560;
    if (code === MITSU.fallenAndVirtuous) return 555;
    if (code === MITSU.droplet) return 540;
    if (code === MITSU.ogdoDaybreak) return 520;
    return -100;
  }

  private scoreRepos(c: Card): number {
    if (this.s.turn <= 1) return -200;
    if (c.code === MITSU.baguska) return -200;
    if (isDefense(c) && atkOf(c) >= 1600) return 320;
    return -150;
  }

  // ==================== BATTLE COMMAND ====================

  private battleCommand(): Decision {
    this.mem.lastAttacker = null;
    const opts = this.options();
    const scored = ranked(opts, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      if (o.label === L.attack && c) {
        const atk = atkOf(c);
        if (!this.canAttack(c)) return -200;
        return this.foes.length === 0 ? 900 + atk / 10 : 850 - atk / 100;
      }
      if (o.label === L.activate && c) return this.scoreBattleActivate(c);
      if (o.label === L.main2) return 20;
      if (o.label === L.end) return 10;
      return -50;
    });
    const best = scored[0];
    if (!best) this.fail('no battle choice');
    const c = best.item.card ? this.detail(best.item.card) : undefined;
    if (best.item.label === L.attack && c) this.mem.lastAttacker = c;
    if (c) {
      this.mem.lastActionCode = c.code;
      this.mem.lastActionDesc = choiceDescription(best.item);
    }
    return this.emit({ value: best.item.value }, `battle: ${best.item.label} (${c?.code ?? 0})`, c?.code);
  }

  private scoreBattleActivate(c: Card): number {
    if (c.code === MITSU.evenly) return this.evenlyWindow() ? 1100 : -100;
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === MITSU.prayers) return this.foes.length > 0 && this.hasInGy(MITSU.murakumo) ? 880 : -40;
    if (c.code === MITSU.superPoly) return this.foes.length >= 2 && this.hand.length >= 1 ? 870 : -60;
    if (c.code === MITSU.droplet) return this.foes.some(m => isFaceUp(m) && atkOf(m) >= 2400) ? 860 : -80;
    if (c.code === MITSU.ryzealDetonator) return this.foes.length > 0 ? 850 : -50;
    return -50;
  }

  // ==================== CHAIN COMMAND ====================

  private chainCommand(): Decision {
    const opts = this.options();
    const pass = opts.find(o => o.label === L.pass);
    const scored = ranked(opts, o => {
      if (o.label === L.pass) return 0;
      const c = o.card ? this.detail(o.card) : undefined;
      if (!c) return -100;
      return this.scoreChainActivate(c, choiceDescription(o));
    });
    const best = scored[0];
    if (!best) this.fail('no chain choice');
    if (best.score <= 0 && pass) {
      return this.emit({ value: pass.value }, 'chain: pass');
    }
    const c = best.item.card ? this.detail(best.item.card) : undefined;
    if (c) {
      this.mem.lastActionCode = c.code;
      this.mem.lastActionDesc = choiceDescription(best.item);
    }
    return this.emit({ value: best.item.value }, `chain: ${best.item.label} (${c?.code ?? 0}) score=${best.score}`, c?.code);
  }

  private scoreChainActivate(c: Card, desc: number): number {
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === MITSU.spLittleKnight) return this.scoreLittleKnight(c, desc);
    const code = c.code;
    const loc = c.location;
    const current = this.mem.chain.at(-1);
    const topFoe = current?.controller === 1 && !current.resolved ? current : undefined;
    const frame = this.utilityFrame();
    const foeAssess = topFoe ? assessPublicEffect(this.toPublicEffect(topFoe)) : undefined;

    if (code === MITSU.exciton && loc === MZ) return excitonGain(this.s, c) >= 80 ? 730 : -80;
    if (code === MITSU.zeus && loc === MZ)
      return zeusReload(desc) ? 825 : zeusWipe(c, frame.chains, zeusGain(this.cards, c) >= 60) ? 925 : -120;

    // 1. Always trigger Mitsurugi beneficial triggers!
    if (code === MITSU.murakumo && loc === MZ && desc === id(code, 0)) {
      // ① On SS: destroy all opponent monsters!
      return this.foes.length > 0 ? 985 : -20;
    }
    if (isMitsuRitual(code) && (loc === GY || loc === BANISHED)) {
      // ③ Tributed: search 1 Mitsurugi card + optional SS self!
      return 970;
    }
    if (isMitsuLow(code)) {
      // The recovery resolves first and shields the Deck search from direct responses.
      if (code === MITSU.kusanagi && loc === GY && !this.mem.drawLocked &&
        this.gy.some(g => g.code !== code && isMitsuCard(g.code))) return 945;
      return 965;
    }
    if (code === MITSU.wousu && (loc === GY || loc === BANISHED)) {
      return this.hand.length >= 2 ? 700 : -20;
    }
    if (code === MITSU.mirror && loc === GY) return 910; // Recycle Mirror to Deck!
    if (code === MITSU.decayedGrimoire && loc === GY) return 905;
    if (code === MITSU.nightSwordSerpent && loc === GY) return 940;
    if (code === MITSU.nephyrabyss && loc === GY) return 935;
    if (code === MITSU.lamia && (loc === MZ || loc === BANISHED)) return 920;
    if (code === MITSU.nauya && loc === MZ) return 925;
    if (code === MITSU.keurse && loc === MZ) return 925;
    if (code === MITSU.lurrie && loc === GY) return 950;
    if (code === MITSU.lacrimaCrimson && (loc === MZ || loc === GY)) return 945;
    if (code === MITSU.lacrimaFusion && loc === MZ) return 940;
    if (code === MITSU.aerialEater && loc === MZ) return 935;
    if (code === MITSU.ryzealIce || code === MITSU.ryzealExt || code === MITSU.ryzealSword || code === MITSU.ryzealStar) {
      return 930;
    }
    if (code === MITSU.eclipseTwins && loc === GY) return 920;
    if (code === MITSU.garura && loc === GY) return 950;
    if (code === MITSU.albion && loc === GY) return 910;
    if (code === MITSU.dynaMondo && loc === MZ && this.isOwnTurn()) {
      // ① On SS: spin 1 field card + 1 GY ritual
      return this.foes.length + this.foeSz.length > 0 ? 915 : -40;
    }
    // 2. Mitsurugi Disruption & Negation on Opponent's Effects / Actions
    const negatedAlready = this.ownNegationAlreadyOnChain();
    const foeVal = foeAssess?.priority ?? 50;

    if (code === MITSU.greatPurification && loc === SZ) {
      if (!topFoe || topFoe.negated || negatedAlready) return -50;
      if (publicActivationNegationProtected(this.toPublicEffect(topFoe))) return -60;
      // Tributing Murakumo/Futsu/Habakiri triggers their search + self-revive! Almost always worth it!
      if (foeVal >= 35 || this.mem.chain.some(e => e.controller === 0 && isMitsuRitual(e.code) && e.location === GY) || !this.isOwnTurn() || publicEffectClearsBoard(this.toPublicEffect(topFoe))) {
        return 890 + foeVal;
      }
      return -20;
    }

    if (code === MITSU.murakumo && loc === MZ && desc === id(code, 1) && topFoe) {
      // ② Opponent activates effect: opponent discards 1 or negate!
      if (topFoe.negated || negatedAlready) return -40;
      if (foeVal >= 35 || this.handCount(1, 1) === 0) return 835 + foeVal;
      return -15;
    }

    if (code === MITSU.futsu && loc === MZ) {
      // ① Opponent SS a monster: revive Reptile from GY (prioritize Murakumo to wipe their board!)
      if (this.hasInGy(MITSU.murakumo)) return 960;
      if (this.gy.some(m => isReptile(m) && m.code !== MITSU.futsu)) return 860;
      return -30;
    }

    if (code === MITSU.dynaMondo && loc === MZ && !this.isOwnTurn()) {
      // ② Opponent's turn: tribute self to SS Murakumo from GY -> board wipe!
      if (this.hasInGy(MITSU.murakumo) && (this.foes.length >= 1 || this.s.phase >= 0x04)) return 930;
      if (this.hasInGy(MITSU.futsu) && this.foes.length >= 1) return 830;
      return -30;
    }

    if (code === MITSU.prayers && (loc === SZ || loc === HAND) && !this.isOwnTurn()) {
      const canSearch = this.prayersCanSearch();
      const canRevive = this.prayersCanRevive();
      if (!canSearch && !canRevive) return -100;
      // Quick-Play on opponent's turn: revive Murakumo to wipe board, or search + revive!
      if (this.s.lp[0] > 800 && this.gy.some(m => m.code === MITSU.murakumo && ((m.status ?? 0) & 8) !== 0) &&
        this.foes.length >= 1 && this.board.length < 5) return 910;
      if (this.s.phase === 0x200 && !this.mem.usedPrayersTurn && (canSearch || canRevive)) return 760; // End phase search/setup
      return -20;
    }

    if (code === MITSU.magatama && (loc === SZ || loc === HAND) && !this.isOwnTurn()) {
      if (this.foes.some(m => isFaceUp(m) && this.foeThreatScore(m) >= 55)) return 835;
      if (this.hand.some(m => isMitsuRitual(m.code)) && this.board.length >= 1 && this.foes.length >= 1) return 820;
      return -25;
    }

    // 3. Ryzeal / Fiendsmith / Link Interruptions
    if (code === MITSU.ryzealDetonator && loc === MZ) {
      if (!topFoe && this.isOwnTurn()) return -40;
      const bestFoe = [...this.foes, ...this.foeSz].sort((a, b) => this.foeThreatScore(b) - this.foeThreatScore(a))[0];
      if (bestFoe && this.foeThreatScore(bestFoe) >= 45) return 855;
      return -20;
    }
    if (code === MITSU.highCaesar && loc === MZ) {
      if (!topFoe || topFoe.negated || negatedAlready) return -50;
      return 885;
    }
    if (code === MITSU.desirae && loc === MZ) {
      if (!topFoe || topFoe.negated || negatedAlready) return -50;
      return foeVal >= 35 ? 875 : -20;
    }
    if (code === MITSU.ragnaraikaChain && loc === MZ) {
      return topFoe ? 830 : -30;
    }
    if (code === MITSU.ipMasq && loc === MZ && !this.isOwnTurn()) {
      return this.foes.length >= 1 && this.hasInExtra(MITSU.spLittleKnight) ? 810 : -30;
    }
    if (code === MITSU.abao && loc === MZ && !this.isOwnTurn()) {
      return this.hasInGy(MITSU.murakumo) && this.foes.length >= 1 ? 895 : (this.foes.length >= 2 ? 790 : -30);
    }
    if (code === MITSU.superPoly && loc === SZ && !this.isOwnTurn()) {
      return this.superPolyPlayable(1) ? 865 : -50;
    }
    if (code === MITSU.fallenAndVirtuous && loc === SZ && !this.isOwnTurn()) {
      return this.foes.some(m => isFaceUp(m) && this.foeThreatScore(m) >= 55) ? 830 : -30;
    }
    if (code === MITSU.paradise && loc === SZ && !this.isOwnTurn()) {
      return this.foes.length + this.foeSz.length >= 2 ? 820 : -30;
    }
    if (code === MITSU.paradise && loc === GY) return 800;

    // 4. Dominus Purge (灵王的波动)
    if (code === MITSU.dominusPurge) {
      if (!topFoe || topFoe.negated || negatedAlready) return -50;
      if (publicActivationNegationProtected(this.toPublicEffect(topFoe))) return -60;
      // Set on field has NO lock! Hand activation locks LIGHT/EARTH/WIND, which barely affects pure DARK Mitsurugi!
      const lockPenalty = loc === HAND && (this.deckHas(MITSU.engraver) || this.deckHas(MITSU.ryzealExt)) ? 45 : 0;
      if (foeVal - lockPenalty >= 30 || publicEffectSpecialSummons(this.toPublicEffect(topFoe))) {
        return 850 + foeVal - lockPenalty;
      }
      return -20;
    }

    if (code === MITSU.evenly && this.isOwnTurn() && this.s.phase === 0x80) {
      return this.foes.length + this.foeSz.length - this.board.length - this.sz.length - Number(loc === HAND) >= 2 ? 1100 : -100;
    }
    if (code === MITSU.warning || code === MITSU.judgment) {
      const cost = code === MITSU.warning ? 2000 : 0;
      if (this.s.lp[0] <= cost || negatedAlready) return -100;
      const summon = this.foes.find(m => m.code === this.mem.opponentSummoning);
      return !topFoe ? (this.mem.opponentSummoning && (!summon || this.foeThreatScore(summon) >= 60) ? 890 : -100) :
        !publicActivationNegationProtected(this.toPublicEffect(topFoe)) && foeVal >= 75 &&
        (code === MITSU.judgment || publicEffectSpecialSummons(this.toPublicEffect(topFoe))) ? 890 : -100;
    }
    if (code === MITSU.lancea) {
      if (this.isOwnTurn() || this.s.phase >= 0x100 || !topFoe) return -100;
      const effect = sharedCounterRegistry.effects.find(e => e.card === topFoe.code &&
        (!e.locations || e.locations.includes(topFoe.location)) &&
        (e.descriptions?.includes(topFoe.description) || id(e.card, e.effect) === topFoe.description ||
          e.descriptionZero && topFoe.description === 0));
      return effect?.tags.some(tag => tag.includes('banish')) ? 865 : -100;
    }

    // 5. Generic Handtraps & Staples via SharedUtilityPolicy
    const uc = this.toUtilityCard(c);
    if (code === MITSU.ash || code === MITSU.imperm || code === MITSU.nibiru) {
      if (this.isDominusBlocked(c)) return -200;
      const s = standardHandTrapScore(uc, frame, {
        stopDraw: () => this.hand.some(x => isMitsuMonster(x.code) || x.code === MITSU.ritual || x.code === MITSU.prePrep),
        protectBoard: this.hasMitsuRitualOnBoard(),
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
      });
      return s !== undefined && s > 0 ? 780 + s : -30;
    }
    if (code === MITSU.veiler || code === MITSU.belle || code === MITSU.ogre) {
      if (this.isDominusBlocked(c)) return -200;
      const s = additionalHandTrapScore(uc, frame, {});
      return s !== undefined && s > 0 ? 770 + s : -30;
    }
    if (isDrawTax(code) || code === MITSU.droll) {
      if (this.isDominusBlocked(c) || this.s.phase === 0x200 || code !== MITSU.droll && this.s.phase === 0x100) return -180;
      if (code === MITSU.maxx) return standardHandTrapScore(uc, frame, {
        stopDraw: () => false, protectBoard: false, preserveLightRoute: false, priorityFieldTargets: new Set(),
      }) ?? -180;
      const score = drawHandTrapScore(uc, frame, {
        drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.ownDrawTax,
        opponentDrawTaxActive: this.mem.enemyDrawTaxes.size > 0, canContinueWithoutSearch: this.hasMitsuRitualOnBoard(),
      }) ?? -180;
      const pending = frame.chains.at(-1);
      if (score <= 0 || !isDrawTax(c.code) || !pending || pending.owner !== 1 || pending.resolved || pending.disabled) return score;
      const effect = sharedCounterRegistry.effects.find(entry => entry.card === pending.card &&
        (!entry.locations || entry.locations.includes(pending.location)) &&
        (entry.descriptions?.includes(pending.description ?? -1) ||
          pending.description === id(entry.card, entry.effect) || entry.descriptionZero && pending.description === 0));
      const origins = effect?.tags.filter(tag => ['deck_special', 'extra_special', 'hand_special', 'grave_special',
        'banished_special'].includes(tag));
      if (!origins?.length) return score;
      const coverage = c.code === MITSU.fuwalos ? ['deck_special', 'extra_special'] :
        c.code === MITSU.purulia ? ['hand_special'] : ['grave_special', 'banished_special'];
      return origins.every(tag => coverage.includes(tag)) ? score + 90 :
        origins.every(tag => !coverage.includes(tag)) ? -180 : score;
    }
    if (code === MITSU.called) {
      const drawCounter = drawInterruptionCounterTarget(uc, frame);
      if (drawCounter) return 875;
      const effTarget = calledEffectTarget(uc, frame);
      if (effTarget) return 860;
      const revTarget = calledRevivalTargetInstance(uc, frame);
      return revTarget ? 845 : -50;
    }
    if (code === MITSU.droplet && loc === SZ && !this.isOwnTurn()) {
      return this.foes.some(m => isFaceUp(m) && this.foeThreatScore(m) >= 65) ? 810 : -50;
    }

    return -20;
  }

  // ==================== EFFECT YN / YESNO / OPTION ====================

  private effectYn(): Decision {
    const code = artworkCode(resolvePromptCardCode(this.p));
    if (!validId(code)) this.fail('missing native effect confirmation card ID');
    const desc = artworkDescription(integer(this.p.description) ? this.p.description :
      integer(this.p.card?.description) ? this.p.card.description : 0);

    if (code === MITSU.murakumo && desc === id(code, 0)) {
      return this.emit({ value: this.foes.length > 0 ? 1 : 0 }, 'Murakumo SS wipe', code);
    }
    if (code === MITSU.murakumo && desc === id(code, 1)) {
      const c = this.p.card?.location ? this.detail({ ...this.p.card, code }) :
        this.board.find(card => card.code === code);
      const want = c && this.scoreChainActivate(c, desc) > 0;
      return this.emit({ value: want ? 1 : 0 }, 'Murakumo chain negate', code);
    }
    // Always YES for Mitsurugi mandatory/beneficial triggers
    if (isMitsuRitual(code) || isMitsuLow(code) || code === MITSU.mirror || code === MITSU.decayedGrimoire) {
      return this.emit({ value: 1 }, `trigger Mitsurugi effect (${code})`, code);
    }

    // Beneficial sub-engine triggers
    if (
      code === MITSU.nightSwordSerpent || code === MITSU.lurrie || code === MITSU.lacrimaCrimson ||
      code === MITSU.lacrimaFusion || code === MITSU.aerialEater || code === MITSU.garura ||
      code === MITSU.nauya || code === MITSU.keurse || code === MITSU.nephyrabyss || code === MITSU.lamia ||
      isRyzealMain(code) || code === MITSU.eclipseTwins || code === MITSU.albion
    ) {
      return this.emit({ value: 1 }, `trigger sub-engine effect (${code})`, code);
    }

    if (code === MITSU.dynaMondo) {
      const want = this.foes.length + this.foeSz.length > 0;
      return this.emit({ value: want ? 1 : 0 }, 'Dyna Mondo trigger', code);
    }
    if (code === MITSU.spLittleKnight) {
      const card = this.p.card ?? this.board.find(m => m.code === code);
      const use = !!card && this.scoreLittleKnight(card, desc || id(code, 0)) > 0;
      return this.emit({ value: use ? 1 : 0 }, 'S:P effect confirmation', code);
    }
    if (code === MITSU.echidna) {
      const want = this.foes.some(isFaceUp);
      return this.emit({ value: want ? 1 : 0 }, 'Echidna ATK=0 trigger', code);
    }
    if (code === MITSU.wousu) {
      return this.emit({ value: this.hand.length >= 2 ? 1 : 0 }, 'Wousu recycle', code);
    }
    if (code === MITSU.ryzealCross) {
      const topFoe = [...this.mem.chain].reverse().find(e => e.controller === 1 && !e.resolved && !e.negated);
      if (!topFoe) return this.emit({ value: 0 }, 'Ryzeal Cross skip without live foe chain', code);
      const pubFoe = this.toPublicEffect(topFoe);
      const foePriority = assessPublicEffect(pubFoe)?.priority ?? 50;
      const ryzealXyzMats = this.board
        .filter(m => m.code === MITSU.ryzealDetonator || m.code === MITSU.ryzealDuoDrive)
        .reduce((sum, m) => sum + ((m as { overlays?: unknown[] }).overlays?.length ?? 1), 0);
      const threshold = ryzealXyzMats <= 1 ? 75 : 50;
      const want = foePriority >= threshold || publicEffectClearsBoard(pubFoe);
      return this.emit({ value: want ? 1 : 0 }, 'Ryzeal Cross negate monster effect', code);
    }
    if (code === MITSU.ryzealDetonator) {
      const topFoe = [...this.mem.chain].reverse().find(e => e.controller === 1 && !e.resolved && !e.negated);
      const bestFoe = [...this.foes, ...this.foeSz].sort((a, b) => this.foeThreatScore(b) - this.foeThreatScore(a))[0];
      const detonator = this.board.find(m => m.code === MITSU.ryzealDetonator);
      const mats = (detonator as { overlays?: unknown[] } | undefined)?.overlays?.length ?? 2;
      const threshold = mats <= 1 ? 75 : 45;
      const want = Boolean(bestFoe && this.foeThreatScore(bestFoe) >= threshold) ||
        Boolean(topFoe && publicEffectClearsBoard(this.toPublicEffect(topFoe)));
      return this.emit({ value: want ? 1 : 0 }, 'Ryzeal Detonator trigger check', code);
    }

    return this.emit({ value: 1 }, `default effectYn yes (${code})`, code);
  }

  private confirmation(): Decision {
    const src = this.activeSourceCode();
    const desc = this.p.description ?? 0;

    if (desc === 30 || desc === 31) {
      const attacker = this.mem.lastAttacker;
      const use = !!attacker && (desc === 31 ? this.canDirectAttack(attacker) && atkOf(attacker) > 0 : this.canAttack(attacker));
      return this.emit({ value: use ? 1 : 0 }, 'reassess battle confirmation');
    }
    // 1. Mitsurugi Ritual Monsters: "Special Summon this card?" after searching on Tribute -> ALWAYS YES!
    if (isMitsuRitual(src)) {
      // Murakumo str3 = "Discard 1 card?" (when opponent resolves Murakumo against us!)
      if (desc === id(MITSU.murakumo, 3)) {
        return this.emit({ value: this.hand.length >= 3 ? 1 : 0 }, 'opponent Murakumo discard check', src);
      }
      const taxed = !this.mem.drawLocked && this.mem.enemyDrawTaxes.has(MITSU.maxx);
      const redundant = this.hasMitsuRitualOnBoard() && this.board.some(c => c.code === src);
      return this.emit({ value: taxed && redundant ? 0 : 1 }, 'resolve tributed Mitsurugi revival', src);
    }

    // 2. Mitsurugi Prayers (45171524):
    // str1 = "Tribute 1 Reptile monster to activate?"
    // str2 = "Add 1 Mitsurugi monster from Deck to hand?"
    // str3 = "Take 800 damage and Special Summon 1 Mitsurugi monster?"
    if (src === MITSU.prayers) {
      if (desc === id(MITSU.prayers, 1)) {
        // Tribute a Reptile to get BOTH effects only when we can safely pay 800 LP!
        const hasSafeTribute = [...this.hand, ...this.board].some(m => isReptile(m));
        return this.emit({ value: hasSafeTribute && this.s.lp[0] > 800 ? 1 : 0 }, 'Prayers: tribute Reptile for both effects', src);
      }
      if (desc === id(MITSU.prayers, 2)) {
        const wantSearch = this.prayersCanSearch();
        return this.emit({ value: wantSearch ? 1 : 0 }, 'Prayers: search Mitsurugi monster', src);
      }
      if (desc === id(MITSU.prayers, 3)) {
        const wantSs = this.prayersCanRevive();
        return this.emit({ value: wantSs ? 1 : 0 }, 'Prayers: take 800 and SS Mitsurugi', src);
      }
    }

    // 3. Keurse: opponent's GY SS question (if opponent uses Keurse against us) -> YES!
    if (desc === id(MITSU.keurse, 0)) {
      return this.emit({ value: 1 }, 'Keurse revive yes', src);
    }

    // 4. Default YES for optional follow-up effects (e.g. "Special Summon?", "Add to hand?")
    return this.emit({ value: 1 }, `confirmation yes (src=${src} desc=${desc})`, src);
  }

  private option(): Decision {
    const opts = this.options();
    const src = this.activeSourceCode();
    const optVal = (o: Choice) => artworkDescription(o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : o.value));

    if (src === MITSU.ritual || opts.some(o => [1, 2].some(i => optVal(o) === id(MITSU.ritual, i)))) {
      const hand = opts.find(o => optVal(o) === id(MITSU.ritual, 2));
      const deck = opts.find(o => optVal(o) === id(MITSU.ritual, 1));
      const chooseHand = !!hand && (!deck || this.preferredRitualOrigin() === HAND);
      const opt = chooseHand ? hand : deck;
      if (!opt) this.fail('no recognized Dawn mode');
      this.mem.ritualOrigin = chooseHand ? HAND : DECK;
      if (chooseHand) this.mem.usedRitualHandTurn = true;
      else this.mem.usedRitualDeckTurn = true;
      return this.emit({ value: opt.value }, chooseHand ? 'Dawn Ritual from hand' : 'Dawn Ritual from Deck', MITSU.ritual);
    }

    // 2. Mitsurugi Magatama (76725398): str1=destroy, str2=ritual summon
    if (src === MITSU.magatama) {
      const destroyOpt = opts.find(o => optVal(o) === id(MITSU.magatama, 1) || o.label.includes('破坏'));
      const ritualOpt = opts.find(o => optVal(o) === id(MITSU.magatama, 2) || o.label.includes('仪式'));
      if (destroyOpt && (this.foes.some(isFaceUp) || this.foeSz.some(isFaceUp))) {
        return this.emit({ value: destroyOpt.value }, 'Magatama: destroy opponent face-up card', src);
      }
      if (ritualOpt) return this.emit({ value: ritualOpt.value }, 'Magatama: ritual summon', src);
    }

    // 3. Mitsurugi Prayers (if presented as select_option)
    if (src === MITSU.prayers) {
      if (!this.isOwnTurn() && this.hasInGy(MITSU.murakumo) && opts.length >= 2) {
        return this.emit({ value: opts[1].value }, 'Prayers: SS Murakumo on opponent turn', src);
      }
      return this.emit({ value: opts[0].value }, 'Prayers: search Mitsurugi monster', src);
    }

    if (src === MITSU.dugares || opts.some(o => [0, 1, 2].some(i => optVal(o) === id(MITSU.dugares, i)))) {
      const hasRevival = this.gy.some(c => c.code === MITSU.murakumo && ((c.status ?? 0) & 8) !== 0);
      const lethalBoost = this.s.turn > 1 && this.s.phase === 0x04 && !this.canKillOpponent() &&
        this.foes.length === 0 && !this.mem.directAttackLocked &&
        this.board.some(c => isFaceUp(c) && !isDefense(c) && atkOf(c) * 2 >= this.s.lp[1]);
      const priority = lethalBoost ? [2, 1, 0] : hasRevival ? [1, 0, 2] : [0, 1, 2];
      const opt = priority.flatMap(i => i === 0 && this.mem.drawLocked ? [] :
        opts.filter(o => optVal(o) === id(MITSU.dugares, i)))[0];
      if (!opt) this.fail('no recognized legal Dugares mode');
      return this.emit({ value: opt.value }, 'choose offered Dugares mode', MITSU.dugares);
    }
    if (src === MITSU.talents) {
      const priority = this.foes.some(m => this.foeThreatScore(m) >= 85) ? [1, 0, 2] : [0, 2, 1];
      const opt = priority.flatMap(i => i === 0 && this.mem.drawLocked ? [] :
        opts.filter(o => optVal(o) === id(MITSU.talents, i)))[0];
      if (!opt) this.fail('no recognized legal Talents mode');
      return this.emit({ value: opt.value }, 'choose offered Talents mode', src);
    }

    // 6. Dyna Mondo (73898890): SS (1) vs Add to hand (0) -> ALWAYS SS Murakumo/Futsu!
    if (src === MITSU.dynaMondo) {
      const ssOpt = opts.find(o => o.label.includes('特殊召唤')) ?? opts[opts.length - 1];
      return this.emit({ value: ssOpt.value }, 'Dyna Mondo: Special Summon Ritual from GY', src);
    }

    // 7. Fallen & Virtuous (30271097): destroy face-up card (0) vs revive (1)
    if (src === MITSU.fallenAndVirtuous) {
      return this.emit({ value: opts[0].value }, 'Fallen & Virtuous: destroy', src);
    }

    // 8. A Bao A Qu (4731783): destroy (0) vs revive LIGHT/DARK (1)
    if (src === MITSU.abao) {
      if (this.hasInGy(MITSU.murakumo) && opts.length >= 2) {
        return this.emit({ value: opts[1].value }, 'A Bao A Qu: revive DARK Murakumo', src);
      }
      return this.emit({ value: opts[0].value }, 'A Bao A Qu: destroy', src);
    }

    return this.emit({ value: opts[0]?.value ?? 0 }, `option default (src=${src})`, src);
  }

  // ==================== SELECT CARDS / TRIBUTE / UNSELECT ====================

  private selectTributes(): Decision {
    const cards = this.p.cards ?? [];
    const min = this.p.min ?? 1;
    const max = Math.min(this.p.max ?? cards.length, cards.length);
    const groups = Array.from({ length: max + 1 }, () => new Map<number, { indices: number[]; score: number }>());
    groups[0].set(0, { indices: [], score: 0 });
    const detailed = cards.map(c => this.detail(c));
    for (const [index, card] of cards.entries()) {
      const value = this.scoreCardChoice(detailed[index], detailed);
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
      return this.emit({ indices }, 'release a legal Mitsurugi tribute group');
    }
    if (this.p.cancelable) return this.emit({ cancel: true }, 'no legal tribute group');
    return this.fail('no native release group meets the tribute requirement');
  }

  private selectCards(): Decision {
    const rawCards = this.p.cards ?? [];
    const cards = rawCards.map(c => this.detail(c));
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;

    // Opcode 26: SelectUnselectCard (e.g., S:P, Ritual material loops, etc.)
    if (this.p.opcode === 26) {
      if (this.p.finishable && (this.p.selected?.length ?? 0) >= Math.max(1, min)) {
        const src = this.activeSourceCode();
        // Keep selecting until we reach ideal count for Snake Rain (4), Ryzeal Duo Drive (2), etc.
        if (src === MITSU.snakeRain && (this.p.selected?.length ?? 0) < 4 && cards.length > 0) {
          // fall through to pick next reptile
        } else if (src === MITSU.ryzealDuoDrive && (this.p.selected?.length ?? 0) < 2 && cards.length > 0) {
          // fall through
        } else if (src === MITSU.abao || src === MITSU.desirae || src === MITSU.ragnaraikaStag) {
          if (cards.some(c => c.controller === 1)) {
            // keep picking opponent targets
          } else {
            return this.emit({ cancel: true }, 'finish unselect selection');
          }
        } else {
          return this.emit({ cancel: true }, 'finish unselect selection');
        }
      }
      if (!cards.length) {
        if (this.p.cancelable || this.p.finishable) return this.emit({ cancel: true }, 'cancel empty unselect');
        this.fail('empty unselect card list');
      }
      const best = ranked(cards, c => this.scoreCardChoice(c, cards))[0];
      return this.emit({ indices: [best.index] }, `unselect pick ${best.item.code}`, best.item.code);
    }

    if (!cards.length) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'cancel empty selectCards');
      this.fail('empty selectCards');
    }

    if (this.activeSourceCode() === MITSU.spLittleKnight && this.activeSourceDesc() === id(MITSU.spLittleKnight, 0) &&
      expandFieldFirstSelection(this.p, Number(this.p.hint ?? 0)) && cards.every(c => c.controller === 0) &&
      this.foeGy.some(g => publicGraveRemovalValue(g) >= 40)) {
      return this.emit({ cancel: true }, 'expand S:P selection to the opponent graveyard');
    }
    const attacker = this.mem.lastAttacker;
    if (this.p.opcode === 15 && attacker &&
      (!this.p.code && (this.p.hint === undefined || this.p.hint === '请选择卡片') ||
        Number(this.p.hint) === 549 || String(this.p.hint).includes('攻击')) &&
      isBattleAttackTargetPrompt(this.isOwnTurn(), this.s.phase >= 0x08 && this.s.phase <= 0x80, this.mem.chain.length, min, max, cards)) {
      const best = ranked(cards, c => this.attackValue(attacker, c))[0];
      if (best.score <= 0 && this.p.cancelable) return this.emit({ cancel: true }, 'cancel attack without a safe target');
      return this.emit({ indices: [best.index] }, 'choose safe battle target', best.item.code);
    }
    this.mem.lastAttacker = null;
    const src = this.activeSourceCode();
    const rankedList = ranked(cards, c => this.scoreCardChoice(c, cards));

    // Decide how many cards to pick between min and max
    let pickCount = min;
    if (max > min) {
      if (src === MITSU.ryzealDuoDrive || src === MITSU.echidna || src === MITSU.snakeRain || src === MITSU.ogdoDaybreak) {
        pickCount = Math.min(max, cards.length);
      } else if (src === MITSU.ragnaraikaStag || src === MITSU.desirae) {
        const goodCount = rankedList.filter(x => x.score > 0).length;
        pickCount = Math.max(min, Math.min(max, goodCount));
      } else if (src === MITSU.droplet) {
        const threats = this.foes.filter(m => isFaceUp(m) && !m.disabled &&
          publicNegationTargetValue(this.toPublicCard(m)) >= 55).length;
        const cheap = rankedList.filter(({ item, score }) => item.controller !== 0 || score >= 100).length;
        pickCount = Math.max(min, Math.min(max, threats, cheap));
      }
    }

    const chosen = rankedList.slice(0, Math.min(pickCount, cards.length));
    const summonHint = Number(this.p.hint) === 509 || String(this.p.hint).includes('特殊召唤');
    if ((src === MITSU.ritual || src === MITSU.demiseRuin) && summonHint && chosen[0]) {
      this.mem.ritualTarget = chosen[0].item.code;
      this.mem.ritualOrigin = chosen[0].item.location;
      if (src === MITSU.ritual) {
        if (this.mem.ritualOrigin === HAND) this.mem.usedRitualHandTurn = true;
        else if (this.mem.ritualOrigin === DECK) this.mem.usedRitualDeckTurn = true;
      }
    }
    if (src === MITSU.seventhTachyon && chosen[0]?.item.location === DECK) this.mem.tachyonSearch = chosen[0].item.code;
    return this.emit(
      { indices: chosen.map(x => x.index) },
      `selectCards(src=${src} hint=${this.p.hint ?? 0}): [${chosen.map(x => x.item.code).join(',')}]`,
      chosen[0]?.item.code,
    );
  }

  private scoreCardChoice(c: Card, pool: readonly Card[]): number {
    const src = this.activeSourceCode();
    if (src === MITSU.typhon && c.location === MZ && this.p.hint === 505) return typhonReturn(c);
    if (src === MITSU.zeus && c.location === MZ) return zeusMaterial(c);
    if (src === MITSU.zeus && (c.location === DECK || c.location === EXTRA || c.location === HAND))
      return (c.location === HAND ? 0 : 220) - this.ownFieldMonsterValue(c);
    if (src === MITSU.spLittleKnight && this.activeSourceDesc() === id(src, 1)) {
      const link = this.mem.chain.findLast(e => e.controller === 1 && !e.resolved);
      const targeted = link?.targets?.some(target => c.controller === target.controller &&
        c.location === target.location && c.sequence === target.sequence);
      if (c.controller === 1) return 500 + publicFieldRemovalValue(c);
      if (targeted) return 450;
      if (c.code === src) return 400;
      return -250 - atkOf(c) / 20;
    }
    if (src === MITSU.called && c.controller === 1 && c.location === GY && this.mem.calledTarget) {
      const target = this.mem.calledTarget;
      return c.code === target.code && (!target.instance || c.sequence === target.instance.sequence) ? 1000 : -200;
    }
    const hint = Number(this.p.hint ?? 0);
    if (src === MITSU.droplet) {
      if (c.controller === 1) return c.disabled || !isFaceUp(c) ? -300 : 200 + publicNegationTargetValue(this.toPublicCard(c));
      if (c.location === MZ && this.isCoreBoss(c)) return -350;
      return c.location === HAND ? this.scoreDiscard(c) : c.location === SZ && isFaceUp(c) ? 320 : 165 - this.ownFieldMonsterValue(c);
    }
    if (src === MITSU.dugares && c.controller === 0 && c.location === MZ) return isDefense(c) ? 0 : atkOf(c);
    if (src === MITSU.thrust && c.location === DECK) return this.thrustTargets().includes(c.code) ? this.scoreMitsuSearch(c.code) + 100 : 0;
    if (src === MITSU.seventhTachyon && c.location === EXTRA) {
      const rank = c.rank ?? lvOf(c);
      const targets = [
        { code: MITSU.habakiri, level: 8, attribute: 0x20, race: 0x80000 },
        { code: MITSU.saji, level: 4, attribute: 0x20, race: 0x80000 },
        { code: MITSU.ryzealExt, level: 4, attribute: 0x10, race: 0x100000 },
        { code: MITSU.ryzealIce, level: 4, attribute: 0x4, race: 0x4 },
        { code: MITSU.ryzealSword, level: 4, attribute: 0x4, race: 0x100000 },
      ].filter(x => x.level === rank && this.remainingInDeck(x.code) > 0 &&
        ((x.attribute & attrOf(c)) !== 0 || (x.race & raceOf(c)) !== 0));
      return Math.max(0, ...targets.map(x => isMitsuMonster(x.code) ? this.scoreMitsuSearch(x.code) : this.scoreRyzealSearch(x.code)));
    }
    if (src === MITSU.seventhTachyon && c.location === DECK) {
      return isMitsuMonster(c.code) ? this.scoreMitsuSearch(c.code) : this.scoreRyzealSearch(c.code);
    }
    if (src === MITSU.seventhTachyon && c.location === HAND) {
      const copies = this.hand.filter(h => h.code === c.code).length;
      if (copies > 1) return 400;
      if (c.code === this.mem.tachyonSearch || c.code === MITSU.habakiri && !this.mem.usedHabakiriDuel ||
        c.code === MITSU.ritual && (!this.mem.usedRitualDeckTurn || !this.mem.usedRitualHandTurn)) return -200;
      return isDrawTax(c.code) || c.code === MITSU.nightSwordSerpent ? 255 : 200 - this.scoreMitsuSearch(c.code) / 4;
    }
    if (src === MITSU.snakeRain && c.location === HAND && c.code === MITSU.nightSwordSerpent) return -180;

    // 1. Selecting opponent targets (attack target, destroy, banish, negate, return, steal, ATK=0)
    const hasOwn = pool.some(x => x.controller === 0);
    const hasFoe = pool.some(x => x.controller === 1);
    if (hasFoe && !hasOwn) {
      if (c.location === GY) return publicGraveRemovalValue(this.toPublicCard(c));
      return this.foeThreatScore(c);
    }
    if (hasFoe && hasOwn) {
      // Mixed pool (e.g., S:P Little Knight, Dyna Mondo, Super Poly, Wousu, Desirae, Fallen & Virtuous)
      if (src === MITSU.superPoly) {
        return c.controller === 1 ? 300 + this.foeThreatScore(c) : -this.ownFieldMonsterValue(c) - (isMitsuRitual(c.code) ? 300 : 0);
      }
      if (src === MITSU.dynaMondo) {
        // First picks a card on field (prefer opponent's!) and a Ritual in own GY (prefer Murakumo!)
        if (c.controller === 1) return 400 + this.foeThreatScore(c);
        if (c.location === GY && isRitualMonster(c)) return c.code === MITSU.murakumo ? 350 : 280;
        return -200 - this.ownFieldMonsterValue(c);
      }
      if (src === MITSU.wousu) {
        if (c.controller === 1) return 400 + this.foeThreatScore(c);
        return this.scoreTributeOrMaterial(c);
      }
      if (src === MITSU.spLittleKnight || src === MITSU.ryzealDetonator || src === MITSU.fallenAndVirtuous || src === MITSU.desirae || src === MITSU.abao) {
        if (c.controller === 1) return 350 + this.foeThreatScore(c);
        return -250 - this.ownFieldMonsterValue(c);
      }
    }

    // 2. Paying Tribute or Selecting Materials (opcode 20, opcode 26, or hint 500 = release)
    if (this.p.opcode === 20 || hint === 500 || (this.p.opcode === 26 && src !== MITSU.snakeRain && src !== MITSU.ryzealDuoDrive)) {
      const release = this.p.opcode === 20 || hint === 500 ||
        this.p.opcode === 26 && pool.every(card => card.location === DECK) || [MITSU.ritual, MITSU.mirror, MITSU.demiseRuin,
        MITSU.greatPurification, MITSU.wousu, MITSU.prayers, MITSU.ogdoDaybreak].some(code => code === src);
      return release ? this.scoreTributeOrMaterial(c) : this.scoreExtraMaterial(c);
    }

    // 3. Discarding from Hand (hint 501)
    if (hint === 501 || (pool.every(x => x.controller === 0 && x.location === HAND) && (
      src === MITSU.snakeRain || src === MITSU.tract || src === MITSU.droplet ||
      src === MITSU.superPoly || src === MITSU.wousu || src === MITSU.abao || src === MITSU.dugares
    ))) {
      return this.scoreDiscard(c);
    }

    // 4. Card-Specific Selection Logic
    if (src === MITSU.prePrep) {
      if (c.code === MITSU.ritual) return 400;
      if (c.code === MITSU.habakiri) return 390;
      if (c.code === MITSU.murakumo) return 350;
      if (c.code === MITSU.futsu) return 320;
    }

    if (src === MITSU.decayedGrimoire) {
      if (c.code === MITSU.ritual) return 400;
      return this.scoreMitsuSearch(c.code);
    }

    if (src === MITSU.habakiri && this.activeSourceDesc() !== id(MITSU.habakiri, 2)) {
      // ① SS from Deck -> pick Saji (searches Ritual/Prayers) > Aramasa > Kusanagi
      if (c.location === DECK) {
        if (c.code === MITSU.saji && !this.mem.usedSajiTurn) return 400;
        if (c.code === MITSU.aramasa && !this.mem.usedAramasaTurn) return 360;
        if (c.code === MITSU.kusanagi && !this.mem.usedKusanagiTurn && this.gy.some(x => isMitsuCard(x.code))) return 340;
        if (c.code === MITSU.saji) return 310;
        if (c.code === MITSU.aramasa) return 290;
        return 250;
      }
      // ① Then tribute 1 monster on field -> tribute Saji/Aramasa/Kusanagi (NOT an established Ritual unless needed)
      if (c.location === MZ) return this.scoreTributeOrMaterial(c);
      // ③ Tributed search
      return this.scoreMitsuSearch(c.code);
    }

    if (src === MITSU.murakumo || src === MITSU.futsu || src === MITSU.saji || src === MITSU.aramasa || src === MITSU.kusanagi) {
      if (c.location === DECK || c.location === GY || c.location === BANISHED) {
        // Futsu ①: revive Reptile from GY -> Murakumo FIRST (board wipe!)
        if (src === MITSU.futsu && c.location === GY) {
          if (c.code === MITSU.murakumo) return 450;
          if (c.code === MITSU.habakiri) return 390;
          if (c.code === MITSU.saji) return 360;
          if (c.code === MITSU.aramasa) return 350;
          return 300;
        }
        return this.scoreMitsuSearch(c.code);
      }
    }

    if (src === MITSU.prayers) {
      if (c.location === DECK) return this.scoreMitsuSearch(c.code);
      if (c.location === GY || c.location === HAND) {
        // SS target: Murakumo (board wipe!) > Futsu > Habakiri > Saji > Aramasa
        if (c.code === MITSU.murakumo) return 450;
        if (c.code === MITSU.futsu) return 400;
        if (c.code === MITSU.habakiri) return 380;
        if (c.code === MITSU.saji && !this.mem.usedSajiTurn) return 360;
        if (c.code === MITSU.aramasa && !this.mem.usedAramasaTurn) return 350;
        return 300;
      }
      return this.scoreTributeOrMaterial(c);
    }

    if (src === MITSU.ritual || src === MITSU.mirror || src === MITSU.demiseRuin || src === MITSU.magatama) {
      if (src === MITSU.ritual && this.mem.ritualOrigin && pool.some(x => x.location === this.mem.ritualOrigin &&
        isMitsuRitual(x.code)) && c.location !== this.mem.ritualOrigin) return -150;
      // Choosing which Ritual Spell to banish (Demise)
      if (c.code === MITSU.ritual && c.location === DECK) return 420;
      if (c.code === MITSU.mirror && c.location === DECK) return 360;
      // Choosing which Ritual Monster to summon
      if (isMitsuRitual(c.code) && (c.location === DECK || c.location === HAND || c.location === GY)) {
        // On Turn 2 with opponent monsters, Murakumo wipes board!
        if (c.code === MITSU.murakumo && !this.hasOnBoard(MITSU.murakumo)) return this.foes.length > 0 ? 460 : 430;
        if (c.code === MITSU.futsu && !this.hasOnBoard(MITSU.futsu)) return 410;
        if (c.code === MITSU.habakiri && !this.hasOnBoard(MITSU.habakiri)) return 390;
        return 350;
      }
      return this.scoreTributeOrMaterial(c);
    }

    if (src === MITSU.snakeRain || src === MITSU.nunu || src === MITSU.nauya || src === MITSU.aerialEater) {
      if (c.location === DECK) return this.scoreReptileDump(c.code);
    }

    if (src === MITSU.ryzealDuoDrive || src === MITSU.ryzealIce || src === MITSU.ryzealExt || src === MITSU.ryzealSword || src === MITSU.bonfire || src === MITSU.seventhTachyon) {
      if (c.location === DECK) return this.scoreRyzealSearch(c.code);
      if (c.location === EXTRA) {
        if (c.code === MITSU.mereologic || c.code === MITSU.eclipseTwins) return 380;
        if (c.code === MITSU.masquerade104) return 360;
        return 200;
      }
    }

    if (src === MITSU.engraver || src === MITSU.tract || src === MITSU.lacrimaCrimson || src === MITSU.requiem || src === MITSU.sequence || src === MITSU.lacrimaFusion) {
      if (src === MITSU.lacrimaFusion && c.location === GY) {
        if (c.code === MITSU.engraver) return 450; // Revive Engraver to overlay DDD High Caesar!
        if (c.code === MITSU.lacrimaCrimson) return 400;
      }
      if (c.code === MITSU.lurrie && c.location === DECK) return 420;
      if (c.code === MITSU.lacrimaCrimson && c.location === DECK) return 410;
      if (c.code === MITSU.engraver && c.location === DECK) return 395;
      if (c.code === MITSU.tract && c.location === DECK) return 390;
      if (c.code === MITSU.paradise && c.location === DECK) return 370;
      if (c.code === MITSU.lacrimaFusion && c.location === EXTRA && this.hasInGy(MITSU.engraver) && this.hasInExtra(MITSU.highCaesar)) return 440;
      if (c.code === MITSU.desirae && c.location === EXTRA) return 425;
      if (c.code === MITSU.aerialEater && c.location === EXTRA && !this.hasMitsuRitualOnBoard()) return 415;
      if (c.code === MITSU.lacrimaFusion && c.location === EXTRA) return 405;
    }

    if (src === MITSU.fallenAndVirtuous && c.location === EXTRA) {
      if (c.code === MITSU.albion) return 420;
      if (c.code === MITSU.ecclesiaBlack) return 400;
    }

    if (src === MITSU.gallantGranite && c.location === DECK) {
      return c.code === MITSU.nibiru ? 400 : 300;
    }

    if (src === MITSU.greatPurification) {
      if (c.location === MZ) return this.scoreTributeOrMaterial(c);
      if (c.location === GY) return c.code === MITSU.murakumo ? 450 : (isMitsuRitual(c.code) ? 400 : 320);
    }

    // Generic Extra Deck materials do not release the selected monster.
    if (c.location === OVERLAY) return 200;
    if (c.location === MZ) return this.scoreExtraMaterial(c);
    if (c.location === GY) return isMitsuRitual(c.code) ? 350 : 200;
    if (c.location === DECK) return this.scoreMitsuSearch(c.code);
    return 100;
  }

  private scoreMitsuSearch(code: number): number {
    // Preserve a second pair of low releases if Dawn still has an unused hand mode.
    if (!this.mem.usedRitualHandTurn && this.mem.usedRitualDeckTurn && this.hand.some(c => isMitsuRitual(c.code)) &&
      isMitsuLow(code) && this.remainingInDeck(code) === 1 &&
      [MITSU.saji, MITSU.aramasa, MITSU.kusanagi].filter(id => this.remainingInDeck(id) > 0).length <= 2) return 245;
    // Priority for searching / recovering Mitsurugi cards
    if (code === MITSU.habakiri && !this.mem.usedHabakiriDuel && !this.hasInHand(MITSU.habakiri)) return 470;
    if (code === MITSU.ritual && !this.hasInHand(MITSU.ritual)) return 460;
    if (code === MITSU.greatPurification && !this.hasInHand(MITSU.greatPurification) && !this.hasInSz(MITSU.greatPurification)) {
      return this.hasLv5PlusReptileOnBoard() || this.hasInHand(MITSU.ritual) || this.hasInHand(MITSU.mirror) ? 455 : 405;
    }
    if (code === MITSU.prayers && !this.hasInHand(MITSU.prayers) && !this.mem.usedPrayersTurn) return 440;
    if (code === MITSU.murakumo && !this.hasInHand(MITSU.murakumo) && !this.hasOnBoard(MITSU.murakumo)) return 435;
    if (code === MITSU.futsu && !this.hasInHand(MITSU.futsu) && !this.hasOnBoard(MITSU.futsu)) return 420;
    if (code === MITSU.mirror && !this.hasInHand(MITSU.mirror) && !this.mem.usedMirrorTurn) return 415;
    if (code === MITSU.saji && !this.mem.usedSajiTurn && !this.hasInHand(MITSU.saji)) return 395;
    if (code === MITSU.aramasa && !this.mem.usedAramasaTurn && !this.hasInHand(MITSU.aramasa)) return 390;
    if (code === MITSU.kusanagi && !this.mem.usedKusanagiTurn && this.gy.some(x => isMitsuCard(x.code))) return 385;
    if (code === MITSU.wousu && this.foes.length > 0) return 395;
    if (code === MITSU.prayers && !this.hasInHand(MITSU.prayers)) return 350;
    if (code === MITSU.magatama) return 345;
    if (code === MITSU.sacredGround) return 330;
    return 260;
  }

  private scoreReptileDump(code: number): number {
    if (code === MITSU.nightSwordSerpent && !this.hasInGy(MITSU.nightSwordSerpent)) return 460; // Free SS!
    if (code === MITSU.nunu && !this.hasInGy(MITSU.nunu)) return 445;
    if (code === MITSU.nauya && !this.hasInGy(MITSU.nauya)) return 440;
    if (code === MITSU.keurse && !this.hasInGy(MITSU.keurse)) return 435;
    if (code === MITSU.nephyrabyss && !this.hasInGy(MITSU.nephyrabyss)) return 430;
    if (code === MITSU.murakumo && !this.hasInGy(MITSU.murakumo)) return 420; // Ready for Futsu/Prayers/Dyna Mondo!
    if (code === MITSU.futsu && !this.hasInGy(MITSU.futsu)) return 390;
    if (code === MITSU.saji) return 370;
    if (code === MITSU.aramasa) return 365;
    if (code === MITSU.kusanagi) return 360;
    return 250;
  }

  private scoreRyzealSearch(code: number): number {
    if (code === MITSU.ryzealExt && !this.hasInHand(MITSU.ryzealExt)) return 450;
    if (code === MITSU.ryzealIce && !this.hasInHand(MITSU.ryzealIce)) return 440;
    if (code === MITSU.ryzealSword && !this.hasInHand(MITSU.ryzealSword)) return 430;
    if (code === MITSU.ryzealCross && !this.hasInHand(MITSU.ryzealCross) && !this.hasInSz(MITSU.ryzealCross)) return 420;
    if (code === MITSU.ryzealNode && !this.hasInHand(MITSU.ryzealNode)) return 410;
    if (code === MITSU.ryzealStar && !this.hasInHand(MITSU.ryzealStar)) return 400;
    if (code === MITSU.saji && !this.hasInHand(MITSU.saji)) return 395;
    if (code === MITSU.aramasa && !this.hasInHand(MITSU.aramasa)) return 390;
    return 280;
  }

  private scoreExtraMaterial(c: Card): number {
    if (this.isCoreBoss(c)) return -300;
    if (c.code === MITSU.nunu && this.nunuActive()) return 325;
    return 240 - this.ownFieldMonsterValue(c);
  }

  private scoreTributeOrMaterial(c: Card): number {
    // Never pick a duplicate HOPT Mitsurugi monster in the same multi-card selection (e.g. Deck tributes for Mitsurugi Ritual)!
    const alreadySelectedCodes = new Set((this.p.selected ?? []).map(x => this.detail(x).code));
    const dupPenalty = alreadySelectedCodes.has(c.code) && isMitsuMonster(c.code) ? -220 : 0;
    if (this.activeSourceCode() === MITSU.ritual && this.mem.ritualOrigin === DECK &&
      isMitsuRitual(c.code) && c.location === MZ && ((c.status ?? 0) & 8) !== 0 &&
      (c.code !== MITSU.murakumo || this.foes.length > 0)) return 425;

    // 1. Tributing directly from DECK (Mitsurugi Ritual 2nd effect!): HUGE value!
    if (c.location === DECK) {
      if (c.code === this.mem.ritualTarget && this.remainingInDeck(c.code) === 1) return -300;
      if (c.code === MITSU.kusanagi && !this.mem.usedKusanagiTurn) return 525 + dupPenalty; // Recovers Mitsurugi Ritual!
      if (c.code === MITSU.saji && !this.mem.usedSajiTurn) return 520 + dupPenalty;
      if (c.code === MITSU.aramasa && !this.mem.usedAramasaTurn) return 515 + dupPenalty;
      if (c.code === MITSU.habakiri && !this.mem.usedHabakiriTributeTurn) return 500 + dupPenalty;
      if (c.code === MITSU.murakumo && !this.mem.usedMurakumoTributeTurn) return 495 + dupPenalty;
      if (c.code === MITSU.futsu && !this.mem.usedFutsuTributeTurn) return 490 + dupPenalty;
      return 450 + dupPenalty;
    }

    // 2. Tributing Mitsurugi Rituals whose tribute effect hasn't been used yet -> SEARCH + FREE SELF-REVIVE!
    if (c.code === MITSU.habakiri && !this.mem.usedHabakiriTributeTurn && (c.location === HAND || c.location === MZ)) return 390;
    if (c.code === MITSU.futsu && !this.mem.usedFutsuTributeTurn && (c.location === HAND || c.location === MZ)) return 375;
    if (c.code === MITSU.murakumo && !this.mem.usedMurakumoTributeTurn && c.location === HAND) return 370;

    // 3. Tributing low-level Mitsurugi monsters -> triggers search/recover!
    if (c.code === MITSU.saji && !this.mem.usedSajiTurn) return 360;
    if (c.code === MITSU.aramasa && !this.mem.usedAramasaTurn) return 355;
    if (c.code === MITSU.kusanagi && !this.mem.usedKusanagiTurn) return 345;

    // 4. Expendable bodies (tokens, Night Sword Serpent, used low-levels, Lurrie, Nunu)
    if ((typeOf(c) & TYPE_TOKEN) !== 0) return 340;
    if (c.code === MITSU.lurrie) return 330;
    if (c.code === MITSU.nightSwordSerpent || c.code === MITSU.nunu || c.code === MITSU.lamia) return 320;
    if (isMitsuLow(c.code)) return 310;
    if (c.code === MITSU.ryzealDuoDrive) return 280;
    if (c.code === MITSU.requiem || c.code === MITSU.lacrimaCrimson) return 270;

    // 5. Avoid sacrificing established bosses unless necessary (Murakumo on board with tribute unused is okay for Great Purification!)
    if (c.code === MITSU.murakumo && c.location === MZ) {
      return !this.mem.usedMurakumoTributeTurn ? 220 : -180;
    }
    if (c.code === MITSU.ryzealDetonator || c.code === MITSU.highCaesar || c.code === MITSU.desirae || c.code === MITSU.zeus) {
      return -200;
    }
    return 150 - this.ownFieldMonsterValue(c);
  }

  private scoreDiscard(c: Card): number {
    if (c.code === MITSU.lurrie) return 360; // Free SS!
    if (c.code === MITSU.nightSwordSerpent) return this.activeSourceCode() === MITSU.dugares ? 355 : 30;
    if (c.code === MITSU.nunu || c.code === MITSU.nauya || c.code === MITSU.keurse || c.code === MITSU.nephyrabyss) return 320;
    if (c.code === MITSU.engraver && this.gy.some(isLightFiend)) return 260;
    if (c.code === MITSU.murakumo && this.hand.filter(x => x.code === MITSU.murakumo).length >= 2) return 250;
    if (c.code === MITSU.ritual && this.hand.filter(x => x.code === MITSU.ritual).length >= 2) return 240;
    if (c.code === MITSU.prayers && this.hand.filter(x => x.code === MITSU.prayers).length >= 2) return 230;
    if (c.code === MITSU.fuwalos || c.code === MITSU.purulia || c.code === MITSU.droll) return 210;
    if (c.code === MITSU.habakiri || c.code === MITSU.prePrep || c.code === MITSU.ritual) return 20;
    return 120;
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
      const param = raw.parameter ?? 0;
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
      x => x.score,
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
        return side + (c.sequence >= 5 ? 45 : (c.sequence === 2 ? 40 : c.sequence === 0 || c.sequence === 4 ? 35 : 25));
      }
      const opposite = this.foeSz.some(t => t.sequence === 4 - c.sequence);
      return side + Number(c.sequence < 5) * 40 + Number(opposite) * (this.activeSourceCode() === MITSU.imperm ? 20 : -12);
    });
    return this.emit({ indices: rank.slice(0, Math.max(count, 1)).map(x => x.index) }, 'choose legal field zone');
  }

  private position(c: Card): number {
    if (c.code === MITSU.baguska) return DEFENSE;
    if (c.code === MITSU.lurrie || c.code === MITSU.saji || c.code === MITSU.nunu || c.code === MITSU.nauya || c.code === MITSU.nightSwordSerpent) {
      return DEFENSE;
    }
    if (this.s.turn === 1 && defOf(c) > atkOf(c) && !isMitsuRitual(c.code)) return DEFENSE;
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
            Boolean((op === 0x40000102 ? typeOf(c) : op === 0x40000103 ? raceOf(c) : attrOf(c)) & val),
          ));
        } else {
          stack.push(op | 0);
        }
      }
      return Boolean(stack[0]);
    });
    const best = ranked(legal, c =>
      this.foes.filter(x => x.code === artworkCode(c.code)).length * 40 -
      this.hand.filter(x => x.code === artworkCode(c.code)).length * 20,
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
      case 26:
        return this.selectCards();
      case 20:
        return this.selectTributes();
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
        const order = ranked(group, c => p.opcode === 25 ? this.scoreMitsuSearch(c.code) :
          c.code === MITSU.kusanagi && c.location === GY && this.gy.some(g => g.code !== MITSU.kusanagi && isMitsuCard(g.code)) ? -100 :
            this.scoreChainActivate(c, artworkDescription(c.description ?? 0))).map(x => x.index);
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
          this.board.filter(c => stat(c) === o.value).length,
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

export class MitsurugiPilot {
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
      program: 'mitsurugi' as const,
      decisions: this.memory.trace.length,
      turn: this.memory.turn,
      trace: this.memory.trace.slice(-32),
    };
  }
}
