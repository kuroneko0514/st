import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import type { NativePrompt } from '../NativeDuelClient';
import { sourceFieldSendable, sourceSelectionMax, sourceSelectionSum } from '../SourceSelection.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue,
  sharedCounterRegistry, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, REFLECT_DAMAGE_MONSTERS,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTargetInstance,
  standardHandTrapScore, isDrawTax, drawHandTrapScore, expandFieldFirstSelection, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const DT = {
  // Core Dracotail Monsters
  faimena: 1498449,            // 星辰炮手 宝瓶魔 (Lv5 WATER Spellcaster 1300/2500)
  lukias: 75003700,            // 星辰枪手 巨蟹魔 (Lv4 EARTH Spellcaster 1800/700)
  phryxul: 84477320,           // 星辰响手 金牛魔 (Lv2 LIGHT Spellcaster 800/1500)
  mululu: 7375867,             // 星辰龙 天蝎龙 (Lv3 DARK Dragon 1100/1500)
  urgula: 70871153,            // 星辰龙 狮子龙 (Lv6 FIRE Dragon 2400/1000)
  pan: 44482554,               // 星辰龙 摩羯龙 (Lv7 WIND Dragon 2700/1700)

  // Core Dracotail Fusions
  arthalion: 33760966,         // 星辰爪龙 巨蟹摩羯龙魔 (Lv8 EARTH Dragon Fusion 3000/2500)
  gulamel: 79755671,           // 星辰法宫 狮子宝瓶龙魔 (Lv7 WATER Spellcaster Fusion 2800/2300)
  shaurus: 42125140,           // 星辰铗龙 天蝎金牛龙魔 (Lv6 LIGHT Dragon Fusion)

  // Core Dracotail Spells & Traps
  ketu: 6153210,               // 计都星辰 (Normal Spell)
  rahu: 32548318,              // 罗睺星辰 (Normal Spell - Deck Fusion)
  flame: 5431722,              // 星辰的吼炎 (Normal Trap - Spell Negate + Recycle/Draw)
  horn: 69932023,              // 星辰的裂角 (Normal Trap - Bounce ATK Monster + Recycle/Draw)
  sting: 80208225,             // 星辰的刺毒 (Normal Trap - Banish Opp GY + Recycle/Draw)

  // Shared Dragon/Spellcaster Fusion & Extra Toolbox
  cartesia: 95515789,          // 赫之圣女 卡尔特西娅
  dissolver: 46136942,         // 娱乐伙伴 异色眼融解者
  secreterion: 89851827,       // 圣秘之龙骑士
  khaosStarsource: 72578374,   // 空隙之原星龙
  filiaRegis: 70538272,        // 妖龙之禁姬
  mysterion: 13735899,         // 奥秘之龙冠
  hieraticSeal: 24361622,      // 天球之圣刻印
  spiritWithEyes: 42097666,    // 青色眼睛的精灵
  crossSheep: 50277355,        // 交织绵羊
  spLittleKnight: 29301450,    // S:P小夜骑士
  typhon: 93039339,            // 灾厄之星 提·丰

  // Shaddoll Axis
  shaddollSquamata: 30328508,  // 影依蜥蜴
  shaddollDragon: 77723643,    // 影依龙
  shaddollHedgehog: 4939890,   // 影依刺猬
  shaddollBeast: 3717252,      // 影依兽
  winda: 94977269,             // 神影依·米德拉什

  // Magistus Axis
  spoon: 42544773,             // 封印之魔导士 斯彭
  crowleyGifted: 875572,       // 天赋之魔导士 克劳利
  zoroaMain: 36099130,         // 绝火之大贤者 琐罗亚
  zoroaFusion: 37260677,       // 龙王绝火 琐罗亚
  zoroaSynchro: 95911373,      // 绝火之魔神 琐罗亚
  aiwass: 35877582,            // 法典之守护者 艾华斯
  invokedMagistus: 38423248,   // 召唤兽 大贤者兽
  artemis: 34755994,           // 圣魔之少女 阿耳特弥斯
  exciton: 46772449,           // 励辉士 入魔蝇王

  // Branded Axis
  aluber: 62962630,            // 死狱乡的导化 阿鲁伯
  albaz: 68468459,             // 阿不思的落胤
  albazWhite: 73819701,        // 白龙之落胤
  quem: 45883110,              // 引导的圣女 奎姆
  ecclesiaIncredible: 55273560,// 白之圣女 艾克莉西娅
  ecclesiaDogmatika: 60303688, // 教导的圣女 艾克莉西娅
  fallenAndVirtuous: 30271097, // 落胤与圣女
  brandedFusion: 44362883,     // 烙印融合
  brandedInHighSpirits: 29948294, // 烙印的气炎
  brandedOpening: 36637374,    // 烙印开幕
  mirrorjade: 44146295,        // 冰剑龙 幻冰龙
  lubellionFusion: 70534340,   // 神炎龙 赫界龙
  albionBranded: 87746184,     // 烙印龙 白界龙
  granguignol: 24915933,       // 赫焉龙 大木偶剧场龙
  titaniklad: 41373230,        // 灰烬龙 落胤龙
  rindbrumm: 51409648,         // 击铁龙 蓝迅龙
  stigmaDragon: 76666602,      // 吞食圣痕之龙
  epochInvoked: 33166263,      // 超越召唤兽 纪元
  mikushea: 80843006,          // 权柄交络者 米克修希亚
  threeHeroes: 74405783,       // 三英之相剑师
  ecclesiaBlack: 78397661,     // 黑龙之艾克莉西娅

  // Fiendsmith + Kashtira Axis
  fenrir: 32909498,            // 俱舍怒威族·芬里尔狼
  engraver: 60764609,          // 刻印群魔的刻魔锻冶师
  lacrimaCrimson: 28803166,    // 红泪之魔 落泪
  lurrie: 97651498,            // 魔轰神 路里
  tract: 98567237,             // 刻魔的咏圣
  paradise: 99989863,          // 刻魔的乐园
  requiem: 2463794,            // 刻魔的镇魂棺
  sequence: 49867899,          // 刻魔的大圣棺
  agnumday: 32991300,          // 刻魔的神圣棺
  desirae: 82135803,           // 刻魔 震怒之日
  aerialEater: 93860227,       // 优丽的灵镜姬
  moonClosedHeaven: 71818935,  // 闭锁天之月
  highCaesar: 79559912,        // DDD 怒涛大王 决策凯撒

  // Handtraps & Generic Staples
  ash: 14558127,               // 灰流丽
  maxx: 23434538,              // 增殖的G
  veiler: 97268402,            // 效果遮蒙者
  imperm: 10045474,            // 无限泡影
  nibiru: 27204311,            // 原始生命态 尼比鲁
  belle: 73642296,             // 屋敷童
  ogre: 59438930,              // 幽鬼兔
  droll: 94145021,             // 小丑与锁鸟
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
const OVERLAY = 0x80;
const REASON_FUSION = 0x40000;
const REASON_MATERIAL = 0x8;

const FACE_UP = 0x5;
const FACE_DOWN = 0xa;
const ATTACK = 0x1;
const DEFENSE = 0x4;

const TYPE_MONSTER = 0x1;
const TYPE_SPELL = 0x2;
const TYPE_TRAP = 0x4;
const TYPE_FUSION = 0x40;
const TYPE_SYNCHRO = 0x2000;
const TYPE_TOKEN = 0x4000;
const TYPE_XYZ = 0x800000;
const TYPE_PENDULUM = 0x1000000;
const TYPE_LINK = 0x4000000;

const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;

const RACE_SPELLCASTER = 0x2;
const RACE_FIEND = 0x8;
const RACE_DRAGON = 0x2000;

const sameAddress = (a: PublicTarget, b: PublicTarget) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const addressKey = (a: PublicTarget) => `${a.controller}:${a.location}:${a.sequence}`;
const mainColumn = (a: PublicTarget) => a.controller === 0 ? a.sequence : 4 - a.sequence;
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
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
  equipped?: boolean;
  equipTarget?: PublicTarget | null;
  equippedTo?: PublicTarget | null;
  targetable?: boolean;
  status?: number;
  available?: number;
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
const isFusion = (c: Card) => isMonster(c) && (typeOf(c) & TYPE_FUSION) !== 0;
const isExtraMonster = (c: Card) => (typeOf(c) & (TYPE_FUSION | TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0;
const isLightFiend = (c: Card) => isMonster(c) && (attrOf(c) & ATTR_LIGHT) !== 0 && (raceOf(c) & RACE_FIEND) !== 0;

const isDracotailMainMonster = (code: number) =>
  code === DT.faimena || code === DT.lukias || code === DT.phryxul ||
  code === DT.mululu || code === DT.urgula || code === DT.pan;
const isDracotailSpellcaster = (code: number) =>
  code === DT.faimena || code === DT.lukias || code === DT.phryxul;
const isDracotailDragon = (code: number) =>
  code === DT.mululu || code === DT.urgula || code === DT.pan;
const isDracotailFusion = (code: number) =>
  code === DT.arthalion || code === DT.gulamel || code === DT.shaurus;
const isDracotailTrap = (code: number) =>
  code === DT.flame || code === DT.horn || code === DT.sting;
const isDracotailSpell = (code: number) =>
  code === DT.ketu || code === DT.rahu;
const isDracotailCard = (code: number) =>
  isDracotailMainMonster(code) || isDracotailFusion(code) || isDracotailSpell(code) || isDracotailTrap(code);

const isShaddollMain = (code: number) =>
  code === DT.shaddollSquamata || code === DT.shaddollDragon ||
  code === DT.shaddollHedgehog || code === DT.shaddollBeast;

const isHandTrap = (code: number) =>
  code === DT.ash || code === DT.maxx || code === DT.veiler || code === DT.nibiru ||
  code === DT.belle || code === DT.ogre || code === DT.droll ||
  code === DT.fuwalos || code === DT.purulia;

const isBossMonster = (code: number) =>
  code === DT.arthalion || code === DT.gulamel || code === DT.winda ||
  code === DT.mirrorjade || code === DT.stigmaDragon || code === DT.granguignol ||
  code === DT.zoroaFusion || code === DT.zoroaSynchro || code === DT.desirae ||
  code === DT.highCaesar || code === DT.filiaRegis || code === DT.mysterion ||
  code === DT.secreterion || code === DT.khaosStarsource || code === DT.epochInvoked ||
  code === DT.threeHeroes || code === DT.ecclesiaBlack || code === DT.fenrir ||
  code === DT.hieraticSeal || code === DT.spLittleKnight;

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
  impermColumn?: number;
  impermHint?: boolean;
};

class Memory {
  readonly enemyDrawTaxes = new Set<number>();
  readonly impermColumns = new Set<number>();
  readonly setBackrow = new Set<string>();
  hint = 0;
  opponentSummons = 0;
  handFusionMaterials?: number;
  readonly arthalionMaterials = new Map<string, number>();
  openingTarget?: Card;
  calledTarget?: ReturnType<typeof calledRevivalTargetInstance>;
  spFirstTarget?: Card;
  directAttackLocked = false;
  drawLocked = false;
  ownDrawTax = false;
  turn = -1;
  processed = 0;
  chain: ChainEntry[] = [];
  resolvingIndex = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  attacker?: PublicTarget;
  usedFusionLockTurn = false;
  usedBrandedFusionTurn = false;
  usedNonFusionExtraTurn = false;
  usedNormalSummonTurn = false;
  fusionTarget = 0;
  readonly materialTriggers = new Set<number>();
  usedRahuTurn = false;
  usedKetuTurn = false;
  usedLukiasTurn = false;
  usedFaimenaTurn = false;
  usedMululuTurn = false;
  usedPhryxulTurn = false;
  usedArthalionBounceTurn = false;
  usedSpoonTurn = false;
  usedAluberTurn = false;
  usedEngraverHandTurn = false;
  usedRequiemTurn = false;
  activatedOnTurn = new Set<string>();
  negatedChainIndices = new Set<number>();
  trace: { turn: number; opcode: number; code?: number; reason: string }[] = [];

  observe(state: State, history: readonly Message[]) {
    if (state.turn !== this.turn) {
      this.turn = state.turn;
      this.enemyDrawTaxes.clear();
      this.impermColumns.clear();
      this.opponentSummons = 0;
      this.hint = 0;
      this.directAttackLocked = false;
      this.drawLocked = this.ownDrawTax = false;
      this.attacker = undefined;
      this.usedFusionLockTurn = false;
      this.usedBrandedFusionTurn = false;
      this.usedNonFusionExtraTurn = false;
      this.usedNormalSummonTurn = false;
      this.fusionTarget = 0;
      this.materialTriggers.clear();
      this.usedRahuTurn = false;
      this.usedKetuTurn = false;
      this.usedLukiasTurn = false;
      this.usedFaimenaTurn = false;
      this.usedMululuTurn = false;
      this.usedPhryxulTurn = false;
      this.usedArthalionBounceTurn = false;
      this.usedSpoonTurn = false;
      this.usedAluberTurn = false;
      this.usedEngraverHandTurn = false;
      this.usedRequiemTurn = false;
      this.activatedOnTurn.clear();
    }
    const normalized = artworkMessages(history.slice(this.processed));
    this.processed = history.length;
    for (const msg of normalized) {
      const bytes = parseHexBytes(msg.raw);
      const address = (at: number) => ({ controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] });
      if (msg.opcode === 50 && bytes.length === 17) {
        const from = address(5), to = address(9);
        if (!sameAddress(from, to)) {
          this.setBackrow.delete(addressKey(from));
          this.arthalionMaterials.delete(addressKey(from));
        }
        const reason = readU32(bytes, 13);
        if (from.controller === 0 && (reason & (REASON_FUSION | REASON_MATERIAL)) === (REASON_FUSION | REASON_MATERIAL))
          this.handFusionMaterials = (this.handFusionMaterials ?? 0) + Number(from.location === HAND);
        if (to.location === SZ && bytes[12] & FACE_DOWN) this.setBackrow.add(addressKey(to));
      }
      if (msg.opcode === 54 && bytes.length >= 9 && bytes[6] === SZ) this.setBackrow.add(addressKey(address(5)));
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 3) this.hint = readU32(bytes, 3);
      if ([10, 11, 12, 13, 14, 16, 40, 74].includes(msg.opcode)) this.hint = 0;
      if (msg.opcode === 62 && bytes[5] === 1) this.opponentSummons++;
      if (msg.opcode === 40) {
        this.enemyDrawTaxes.clear();
        this.impermColumns.clear();
        this.opponentSummons = 0;
        this.hint = 0;
        this.directAttackLocked = false;
        this.drawLocked = this.ownDrawTax = false;
        this.attacker = undefined;
        this.chain = [];
        this.resolvingIndex = 0;
        this.negatedChainIndices.clear();
      } else if (msg.opcode === 60 && bytes[5] === 0) {
        this.usedNormalSummonTurn = true;
      } else if (msg.opcode === 62 && bytes[5] === 0) {
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const summoned = state.cards.find(c => c.controller === 0 && c.code === code);
        if (summoned && isExtraMonster(summoned) && !isFusion(summoned)) this.usedNonFusionExtraTurn = true;
        if (code === DT.arthalion && this.handFusionMaterials !== undefined)
          this.arthalionMaterials.set(addressKey(address(5)), this.handFusionMaterials);
        this.handFusionMaterials = undefined;
      } else if (msg.opcode === 110 && bytes.length === 9) {
        this.attacker = { controller: bytes[1], location: bytes[2], sequence: bytes[3] };
      } else if ([41, 112, 113, 114].includes(msg.opcode)) {
        this.attacker = undefined;
      } else if (msg.opcode === 50 && bytes.length === 17 && this.attacker &&
        bytes[5] === this.attacker.controller && bytes[6] === this.attacker.location && bytes[7] === this.attacker.sequence &&
        (bytes[5] !== bytes[9] || bytes[6] !== bytes[10] || bytes[7] !== bytes[11])) {
        this.attacker = undefined;
      } else if (msg.opcode === 70 && bytes.length >= 17) {
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const controller = bytes[9];
        const location = bytes[6] || bytes[10];
        const sequence = bytes[7];
        const description = artworkDescription(readU32(bytes, 12));
        const idx = bytes[16] || (this.chain.length + 1);
        const entry: ChainEntry = { index: idx, code, controller, location, sequence, description };
        if (code === DT.imperm && location === SZ && sequence < 5 && this.setBackrow.has(addressKey(entry)))
          entry.impermColumn = mainColumn(entry);
        this.chain.push(entry);
        if (controller === 0) {
          this.activatedOnTurn.add(`${code}:${location}:${description}`);
          if (code === DT.rahu) this.usedRahuTurn = true;
          if (code === DT.ketu) this.usedKetuTurn = true;
          if (code === DT.lukias && location === MZ) this.usedLukiasTurn = true;
          if (code === DT.faimena && location === HAND) this.usedFaimenaTurn = true;
          if (code === DT.mululu && location === MZ) this.usedMululuTurn = true;
          if (code === DT.phryxul && location === MZ) this.usedPhryxulTurn = true;
          if (code === DT.arthalion && location === MZ) this.usedArthalionBounceTurn = true;
          if (isDracotailMainMonster(code) && location === GY) this.materialTriggers.add(code);
          if (code === DT.spoon && location === HAND) this.usedSpoonTurn = true;
          if (code === DT.aluber) this.usedAluberTurn = true;
          if (code === DT.engraver && location === HAND) this.usedEngraverHandTurn = true;
          if (code === DT.requiem) this.usedRequiemTurn = true;
        }
      } else if (msg.opcode === 83) {
        if (bytes.length < 2 || bytes[0] !== 83 || bytes.length !== 2 + bytes[1] * 4)
          throw Error('DracotailPilot: malformed native BECOME_TARGET');
        const link = this.resolvingEntry();
        for (let at = 2; at < bytes.length; at += 4) {
          const target = address(at);
          if (target.controller > 1) throw Error('DracotailPilot: invalid target controller');
          if (link && !link.resolved && !link.targets?.some(t => sameAddress(t, target))) (link.targets ??= []).push(target);
        }
      } else if (msg.opcode === 2 && bytes.length >= 7 && bytes[1] === 11) {
        const link = this.chain.find(e => e.index === this.resolvingIndex);
        if (link?.code === DT.imperm && link.location === SZ && !link.negated && link.sequence < 5 &&
            readU32(bytes, 3) === 1 << (8 + link.sequence)) {
          link.impermColumn = mainColumn(link);
          link.impermHint = true;
        }
      } else if (msg.opcode === 72 && bytes.length >= 2) {
        this.resolvingIndex = bytes[1];
      } else if (msg.opcode === 73) {
        const link = this.chain.find(e => e.index === (bytes[1] || this.resolvingIndex));
        if (link) link.resolved = true;
        if (link && !link.negated) {
          const disabledTarget = link.controller === 0 && link.targets?.some(target =>
            state.cards.some(c => sameAddress(c, target) && isFaceUp(c) && disabled(c)));
          if (link.impermColumn !== undefined && (link.impermHint || disabledTarget)) this.impermColumns.add(link.impermColumn);
          if (isDrawTax(link.code)) {
            if (link.controller === 1) this.enemyDrawTaxes.add(link.code);
            else this.ownDrawTax = true;
          }
          if (link.controller === 0) {
            if (link.code === DT.rahu || link.code === DT.mululu && link.location === MZ && link.description === id(DT.mululu, 0)) {
              this.usedFusionLockTurn = true;
            }
            if (link.code === DT.brandedFusion) this.usedBrandedFusionTurn = true;
            if (link.code === DT.brandedOpening && [HAND, SZ].includes(link.location)) this.usedFusionLockTurn = true;
          }
          if (link.code === DT.droll) this.drawLocked = true;
          if (link.controller === 0 && link.code === DT.spLittleKnight && link.description === id(link.code, 0)) {
            this.directAttackLocked = true;
          }
        }
        this.resolvingIndex = 0;
      } else if ((msg.opcode === 75 || msg.opcode === 76) && bytes.length >= 2) {
        const idx = bytes[1];
        const entry = this.chain.find(e => e.index === idx);
        if (entry) entry.negated = true;
        this.negatedChainIndices.add(idx);
      } else if (msg.opcode === 74) {
        this.chain = [];
        this.fusionTarget = 0;
        this.handFusionMaterials = undefined;
        this.openingTarget = this.calledTarget = this.spFirstTarget = undefined;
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
      if (this.chain[i].controller === 1 && !this.chain[i].resolved && !this.chain[i].negated) return this.chain[i];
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
  private readonly backrow: Card[];
  private readonly gy: Card[];
  private readonly banished: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGy: Card[];
  private readonly state: State;
  private readonly rawState: State;
  private readonly mem: Memory;
  private readonly deck: Deck;

  constructor(state: State, rawState: State, mem: Memory, deck: Deck) {
    this.state = state;
    this.rawState = rawState;
    this.mem = mem;
    this.deck = deck;
    this.p = state.prompt!;
    this.cards = (state.cards ?? []).map(c => ({ ...c, disabled: c.disabled ?? Boolean((c.status ?? 0) & 1) }));
    this.hand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.board = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.backrow = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.gy = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.banished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.extra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.foeBackrow = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.foeGy = this.cards.filter(c => c.controller === 1 && c.location === GY);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision {
    this.mem.record(this.state.turn, this.p.opcode, reason, code);
    return { answer, reason };
  }

  private fail(reason: string): never {
    throw new Error(`DracotailPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.state.turn})`);
  }

  private options(): Choice[] {
    return this.p.choices ?? [];
  }

  private detail(c: Card): Card {
    const found = this.cards.find(x => x.controller === c.controller && x.location === c.location && x.sequence === c.sequence);
    return found ? { ...found, ...c, type: c.type ?? found.type, attack: c.attack ?? found.attack, defense: c.defense ?? found.defense, level: c.level ?? found.level, race: c.race ?? found.race, attribute: c.attribute ?? found.attribute } : c;
  }

  private countIn(arr: readonly Card[], code: number): number {
    return arr.filter(c => c.code === code).length;
  }

  private hasIn(arr: readonly Card[], code: number): boolean {
    return arr.some(c => c.code === code);
  }

  private isOwnTurn(): boolean {
    return this.state.turnPlayer === 0;
  }

  private isBattlePhase(): boolean {
    return this.state.phase >= 0x08 && this.state.phase <= 0x80;
  }

  private isEndPhase(): boolean {
    return this.state.phase === 0x200;
  }

  private hasSetCard(code: number): boolean {
    return this.backrow.some(c => c.code === code);
  }

  private deckHas(code: number): boolean {
    return this.deck.main.includes(code) || this.deck.extra.includes(code);
  }

  private hasActiveArthalion(): boolean {
    return this.board.some(c => c.code === DT.arthalion && isFaceUp(c) && !c.disabled);
  }

  private hasActiveGulamel(): boolean {
    return this.board.some(c => c.code === DT.gulamel && isFaceUp(c) && !c.disabled);
  }

  private hasActiveWinda(): boolean {
    return this.board.some(c => c.code === DT.winda && isFaceUp(c) && !c.disabled);
  }

  private hasNonFusionWorkPending(): boolean {
    if (this.mem.usedFusionLockTurn || this.mem.usedBrandedFusionTurn) return false;
    const extraWork = [DT.highCaesar, DT.sequence, DT.agnumday, DT.zoroaSynchro, DT.artemis, DT.hieraticSeal];
    if (this.options().some(o => o.label === L.special && o.card && extraWork.some(code => code === o.card!.code) &&
      this.scoreIdleSpecialSummon(this.detail(o.card)) > 140)) return true;
    // Fiendsmith starter in hand/board before locking into Fusion
    if (this.hasIn(this.hand, DT.engraver) && !this.mem.usedEngraverHandTurn) return true;
    if (this.hasIn(this.hand, DT.tract)) return true;
    if (this.hasIn(this.hand, DT.fenrir) && this.board.length === 0) return true;
    if (this.board.some(c => isLightFiend(c) && !isFusion(c)) && this.hasIn(this.extra, DT.requiem) && !this.mem.usedRequiemTurn) return true;
    if (this.board.some(c => c.code === DT.requiem)) return true;
    // Magistus Artemis link before fusion lock if Zoroa/Lukias/Spellcaster wants it
    if (this.hasIn(this.hand, DT.spoon) && !this.mem.usedSpoonTurn) return true;
    return false;
  }

  private toUtilityCard(c: Card): UtilityCard & Pick<Card, 'equipped' | 'equipTarget' | 'equippedTo'> {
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
      status: (c.status ?? 0) | (c.disabled ? 1 : 0),
      equipped: c.equipped,
      equipTarget: c.equipTarget,
      equippedTo: c.equippedTo,
    };
  }

  private toPublicEffect(e: ChainEntry): PublicEffect {
    return {
      card: e.code,
      effect: e.description >= id(e.code, 0) && e.description < id(e.code, 16) ? e.description % 16 : 0,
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

  private utilityFrame(): UtilityFrame {
    return {
      cards: this.cards.map(c => this.toUtilityCard(c)),
      chains: this.mem.chain.map(e => this.toPublicEffect(e)),
      used: this.mem.activatedOnTurn,
      turnPlayer: this.state.turnPlayer,
      phase: this.state.phase,
      turn: this.state.turn,
      lp: [this.state.lp[0] ?? 8000, this.state.lp[1] ?? 8000],
      plannedSpecialSummons: this.hand.some(c => isDracotailMainMonster(c.code) || isDracotailSpell(c.code) || c.code === DT.brandedFusion || c.code === DT.engraver),
    };
  }

  private topOpponentThreatScore(): number {
    const top = this.mem.topOpponentChain();
    if (!top || top.negated) return 0;
    const eff = this.toPublicEffect(top);
    const a = assessPublicEffect(eff, this.utilityFrame());
    let score = a.priority;
    if (publicEffectClearsBoard(eff)) score += 15;
    if (publicEffectClearsBackrow(eff)) score += 10;
    if (publicEffectSpecialSummons(eff)) score += 10;
    return score;
  }

  private activeSourceCode(): number {
    const res = this.mem.resolvingEntry();
    if (res && res.controller === 0) return res.code;
    if (this.p.code) return artworkCode(this.p.code);
    return this.mem.lastActionCode;
  }

  private activeSourceDesc(): number {
    const res = this.mem.resolvingEntry();
    if (res && res.controller === 0) return res.description;
    if (this.p.description) return artworkDescription(this.p.description);
    return this.mem.lastActionDesc;
  }

  private hasFoeMonster(): boolean {
    return this.foes.length > 0;
  }

  private hasFoeFaceUpMonster(): boolean {
    return this.foes.some(c => isFaceUp(c));
  }

  private hasFoeNonDisabledMonster(): boolean {
    return this.foes.some(c => isFaceUp(c) && !c.disabled);
  }

  private hasFoeAttackMonster(): boolean {
    return this.foes.some(c => isFaceUp(c) && !isDefense(c));
  }

  private hasFoeSpellTrap(): boolean {
    return this.foeBackrow.length > 0;
  }

  private ownMonstersInHandCount(): number {
    return this.hand.filter(c => isMonster(c)).length;
  }

  private fusionMaterialCountInHand(): number {
    return this.hand.filter(c => isMonster(c) && c.code !== DT.faimena).length;
  }

  // ==================== COMMAND (OPCODES 10, 11, 16) ====================

  private command(): Decision {
    if (this.p.opcode === 10) return this.battleCommand();
    if (this.p.opcode === 16) return this.chainCommand();
    return this.idleCommand();
  }

  private sealed(c: PublicTarget) {
    return c.location === SZ && c.sequence < 5 && this.mem.impermColumns.has(mainColumn(c));
  }

  private drawCost(origin: number) {
    if (this.mem.drawLocked) return 0;
    const taxes = this.mem.enemyDrawTaxes;
    return Number(taxes.has(DT.maxx)) + Number(origin === HAND && taxes.has(DT.purulia)) +
      Number((origin === DECK || origin === EXTRA) && taxes.has(DT.fuwalos)) +
      Number((origin === GY || origin === BANISHED) && taxes.has(87126721));
  }

  private taxedSummon(c: Card, inherent: boolean, desc = 0): boolean {
    if (!this.isOwnTurn()) return false;
    const effectOrigins: Readonly<Record<number, number>> = {
      [DT.rahu]: EXTRA, [DT.mululu]: EXTRA, [DT.faimena]: EXTRA,
      [DT.cartesia]: EXTRA, [DT.brandedFusion]: EXTRA, [DT.sequence]: EXTRA,
      [DT.requiem]: DECK, [DT.engraver]: GY, [DT.phryxul]: GY, [DT.lurrie]: GY,
      [DT.albionBranded]: EXTRA, [DT.lubellionFusion]: EXTRA, [DT.gulamel]: GY,
      [DT.arthalion]: GY, [DT.aluber]: GY, [DT.rindbrumm]: GY,
      [DT.pan]: GY, [DT.invokedMagistus]: DECK,
    };
    let origin = inherent ? c.location : effectOrigins[c.code];
    if (!inherent && (
      [DT.engraver, DT.gulamel, DT.arthalion, DT.aluber, DT.rindbrumm].some(code => code === c.code) && c.location !== GY ||
      c.code === DT.albionBranded && c.location === GY ||
      c.code === DT.pan && desc !== id(c.code, 1) ||
      c.code === DT.mululu && c.location !== MZ ||
      c.code === DT.invokedMagistus && c.location !== GY)) return false;
    if (!inherent && c.code === DT.cartesia && c.location === GY) return false;
    if (!inherent && c.code === DT.cartesia && c.location === HAND) origin = HAND;
    if (!origin || !this.drawCost(origin)) return false;
    const ready = this.board.some(x => !disabled(x) && isBossMonster(x.code)) ||
      this.backrow.some(x => isDracotailTrap(x.code) && !this.sealed(x));
    if (c.code === DT.lurrie && !inherent && !this.mem.usedFusionLockTurn && !this.mem.usedBrandedFusionTurn &&
        !this.mem.usedRequiemTurn && this.hasIn(this.extra, DT.requiem) && this.hasIn(this.extra, DT.desirae) &&
        (this.hasIn(this.gy, DT.engraver) || this.hasIn(this.hand, DT.engraver)) &&
        this.drawCost(GY) + this.drawCost(EXTRA) + this.drawCost(DECK) <= 1) return false;
    return ready;
  }

  private flameTarget(c: Card) {
    return c.controller === 1 && c.location === SZ && isFaceUp(c) && isSpell(c) && !disabled(c) && c.targetable !== false;
  }

  private bounceValue(c: Card, source: number) {
    if (source === DT.arthalion && (c.targetable === false || !publicMonsterTargetable(c, { cards: this.cards })))
      return -300;
    if (c.controller === 1 && c.location === MZ) {
      return publicFieldRemovalValue(c, undefined, { mode: 'return', targeted: source === DT.arthalion, cards: this.cards });
    }
    if (c.controller === 1) return -200;
    if (c.location === MZ) {
      const threatened = this.mem.chain.some(e => e.controller === 1 && !e.negated && !e.resolved &&
        e.targets?.some(t => sameAddress(c, t)));
      if (threatened && !isExtraMonster(c)) return 125;
      return isBossMonster(c.code) || isExtraMonster(c) ? -220 : -60;
    }
    if (c.location !== GY || !isMonster(c) || isExtraMonster(c)) return -200;
    if (c.code === DT.faimena) return 200;
    if (isHandTrap(c.code)) return 185;
    if (c.code === DT.lukias) return 170;
    if (c.code === DT.cartesia) return 165;
    if (c.code === DT.aluber) return 160;
    if (isDracotailMainMonster(c.code)) return 145;
    return 60;
  }

  private rememberActivation(c: Card, desc: number) {
    this.mem.lastActionCode = c.code;
    this.mem.lastActionDesc = desc;
    if (c.code === DT.called) this.mem.calledTarget = calledRevivalTargetInstance(c, this.utilityFrame());
    if (c.code === DT.spLittleKnight) this.mem.spFirstTarget = undefined;
  }

  private scoreLittleKnight(c: Card, desc: number): number {
    if (c.location !== MZ || c.disabled) return -100;
    const top = this.mem.chain.at(-1);
    if (desc === id(c.code, 0)) {
      const onField = this.foes.length + this.foeBackrow.length;
      const directDamage = this.board.filter(m => isFaceUp(m) && !isDefense(m)).reduce((sum, m) => sum + atkOf(m), 0);
      if (this.isOwnTurn() && this.state.turn > 1 && this.foes.length === 0 && directDamage >= this.state.lp[1]) return -100;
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
    if (!best) this.fail('no idle command choices');
    const chosen = best.item;
    if (chosen.card) {
      this.rememberActivation(this.detail(chosen.card), choiceDescription(chosen));
    }
    return this.emit({ value: chosen.value }, `idle: ${chosen.label} (${chosen.card?.code ?? 0}) [${best.score.toFixed(1)}]`, chosen.card?.code);
  }

  private scoreIdleChoice(o: Choice): number {
    const label = o.label;
    const c = o.card ? this.detail(o.card) : null;
    const code = c?.code ?? 0;
    const loc = c?.location ?? 0;
    const desc = choiceDescription(o);

    if (label === L.shuffle) return -1000;
    if (label === L.end) return 10;
    if (label === L.main2) return 5;
    if (label === L.battle) {
      if (this.state.turn === 1) return -500;
      const attackers = this.board.filter(m => isFaceUp(m) && !isDefense(m) && atkOf(m) > 0);
      if (!attackers.length) return -100;
      const canHit = attackers.some(a => this.canProfitablyAttack(a));
      return canHit ? 25 : -40;
    }
    if (label === L.repos && c) {
      // Switch strong monsters to ATK if turn > 1 and in MP1; otherwise keep DEF on turn 1 if weak
      if (this.state.turn > 1 && this.state.phase === 0x04) {
        if (isDefense(c) && atkOf(c) >= 1500 && !isHandTrap(code)) return 55;
      }
      if (this.state.turn === 1 && !isDefense(c) && atkOf(c) < defOf(c) && defOf(c) >= 1800 && code !== DT.arthalion && code !== DT.gulamel) {
        return 30;
      }
      return -50;
    }
    if (label === L.setMonster && c) {
      // Only set a monster as last resort if board is empty and we have nothing else to do
      if (this.board.length === 0 && isShaddollMain(code)) return 15;
      return -80;
    }
    if (label === L.setSpell && c) {
      if (isDracotailTrap(code)) return 95;
      if (code === DT.paradise) return 90;
      if (code === DT.fallenAndVirtuous && this.state.turn === 1 && !this.hasFoeFaceUpMonster()) return 85;
      if (code === DT.brandedOpening && this.state.turn === 1) return 35;
      if (code === DT.imperm || code === DT.called) return 85;
      if (isTrap(c)) return 75;
      return -30;
    }

    // ---- SPECIAL SUMMON (inherent / Extra Deck) ----
    if (label === L.special && c) {
      return this.scoreIdleSpecialSummon(c);
    }

    // ---- NORMAL SUMMON ----
    if (label === L.normal && c) {
      return this.scoreIdleNormalSummon(c);
    }

    // ---- ACTIVATE ----
    if (label === L.activate && c) {
      return this.scoreIdleActivate(c, loc, desc);
    }

    return 0;
  }

  private scoreIdleNormalSummon(c: Card): number {
    const code = c.code;
    const highLevel = [DT.faimena, DT.urgula, DT.pan, DT.fenrir, DT.engraver, DT.dissolver, DT.albazWhite];
    const guarded = guardNormalSummon(code, highLevel.some(id => id === code) ? 5 : lvOf(c));
    if (guarded !== undefined) return guarded;
    if (code === DT.aluber && !this.mem.usedAluberTurn) return 240;
    if (code === DT.lukias && !this.mem.usedLukiasTurn) return 235;
    if (code === DT.zoroaMain && this.hasIn(this.extra, DT.artemis)) return 225;
    if (code === DT.ecclesiaDogmatika) return 210;
    if (code === DT.phryxul && !this.mem.usedPhryxulTurn && this.gy.some(g => isDracotailMainMonster(g.code) && g.code !== DT.phryxul)) return 205;
    if (code === DT.cartesia && this.ownMonstersInHandCount() >= 2) return 200;
    if (code === DT.quem) return 195;
    if (code === DT.albaz && this.hasFoeFaceUpMonster() && this.hand.length >= 2) return 190;
    if (code === DT.mululu && !this.mem.usedMululuTurn && this.ownMonstersInHandCount() >= 2 && !this.hasNonFusionWorkPending()) return 185;
    if (code === DT.lacrimaCrimson && !this.mem.usedRequiemTurn) return 190;
    if (code === DT.lurrie && this.hasIn(this.extra, DT.requiem) && !this.mem.usedRequiemTurn) return 170;
    if (code === DT.ecclesiaIncredible) return 175;
    if (code === DT.crowleyGifted && this.ownMonstersInHandCount() >= 2) return 180;
    if (code === DT.lukias) return 110;
    if (code === DT.mululu && !this.hasNonFusionWorkPending()) return 105;
    if (isDracotailMainMonster(code)) return 75;
    if (isShaddollMain(code) && this.board.length === 0) return 50;
    return 30;
  }

  private scoreIdleSpecialSummon(c: Card): number {
    if (this.taxedSummon(c, true)) return -300;
    if ((this.mem.usedFusionLockTurn || this.mem.usedBrandedFusionTurn) && c.location === EXTRA && !isFusion(c)) return -300;
    const code = c.code;
    // Kashtira Fenrir free body
    if (code === DT.fenrir) return 280;
    // White Dragon of Albaz free SS + Ecclesia from Deck!
    if (code === DT.albazWhite) return 265;
    // Incredible Ecclesia free SS going second
    if (code === DT.ecclesiaIncredible) return 215;

    // Fiendsmith Extra Deck climb
    if (code === DT.requiem && !this.mem.usedRequiemTurn && !this.hasIn(this.board, DT.requiem)) return 260;
    if (code === DT.highCaesar && !this.hasIn(this.board, DT.highCaesar)) return 245;
    if (code === DT.sequence && this.gy.filter(g => isLightFiend(g)).length >= 2 && this.hasIn(this.extra, DT.desirae)) return 240;
    if (code === DT.agnumday && this.gy.some(g => g.code === DT.desirae)) return 220;
    if (code === DT.moonClosedHeaven && this.hasIn(this.extra, DT.requiem) && !this.mem.usedRequiemTurn && this.board.filter(m => !isBossMonster(m.code)).length >= 2) {
      return 165;
    }

    // Magistus Artemis (Link-1 from Lv4 or lower Spellcaster)
    if (code === DT.artemis && !this.hasIn(this.board, DT.artemis)) {
      // Only link off spent low-level spellcasters (Lukias after search, Zoroa after equip, Spoon)
      const hasSpentSpellcaster = this.board.some(m =>
        (m.code === DT.lukias && this.mem.usedLukiasTurn) ||
        m.code === DT.spoon ||
        (m.code === DT.zoroaMain && this.backrow.some(s => isMonster(s))) ||
        m.code === DT.phryxul,
      );
      if (hasSpentSpellcaster && (this.hasIn(this.hand, DT.zoroaMain) || this.hasIn(this.hand, DT.crowleyGifted) || this.gy.some(g => g.code === DT.spoon))) {
        return 175;
      }
      return -20;
    }

    // Synchro summons (Branded / Magistus)
    if (code === DT.zoroaSynchro) return 210;
    if (code === DT.threeHeroes) return 205;
    if (code === DT.ecclesiaBlack) return 200;

    // Exciton Knight (going second board wipe!)
    if (code === DT.exciton) {
      const oppTotal = this.foes.length + this.foeBackrow.length;
      const ownTotal = this.board.length + this.backrow.length;
      return oppTotal > ownTotal + 1 ? 230 : -80;
    }

    // Hieratic Seal of the Heavenly Spheres (great bounce disruption if we have 2 non-boss Dragons)
    if (code === DT.hieraticSeal && !this.hasIn(this.board, DT.hieraticSeal)) {
      const spareDragons = this.board.filter(m => (raceOf(m) & RACE_DRAGON) !== 0 && !isBossMonster(m.code));
      if (spareDragons.length >= 2) return 170;
      return -60;
    }

    // S:P Little Knight (going second removal or spare bodies)
    if (code === DT.spLittleKnight && !this.hasIn(this.board, DT.spLittleKnight)) {
      const spare = this.board.filter(m => !isBossMonster(m.code));
      if (this.foes.length + this.foeBackrow.length > 0 && spare.length >= 2) return 175;
      if (spare.length >= 2 && this.state.turn === 1) return 145;
      return -70;
    }

    // Cross-Sheep (only if we can fuse after)
    if (code === DT.crossSheep && !this.hasIn(this.board, DT.crossSheep)) {
      const spare = this.board.filter(m => !isBossMonster(m.code));
      if (spare.length >= 2 && (this.hasIn(this.hand, DT.rahu) || this.hasIn(this.hand, DT.faimena))) return 150;
      return -75;
    }

    // Spirit with Eyes of Blue (locks into Dragons only! Be careful!)
    if (code === DT.spiritWithEyes) return -90;

    // TY-PHON (going second emergency out to 3000+ boss)
    if (code === DT.typhon) {
      const bigFoe = this.foes.some(f => isFaceUp(f) && atkOf(f) >= 3000);
      return bigFoe && this.board.length <= 1 ? 155 : -90;
    }

    // Aerial Eater (Fiendsmith)
    if (code === DT.aerialEater) return 160;

    return 40;
  }

  private scoreIdleActivate(c: Card, loc: number, desc: number): number {
    if (this.sealed(c)) return -300;
    if (c.code === DT.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (this.taxedSummon(c, false, desc)) return -300;
    const code = c.code;

    // ---- 1. Non-Fusion-Lock Starters FIRST ----
    if (code === DT.fenrir && loc === MZ) return 275; // Free search Fenrir!
    if (code === DT.engraver && loc === HAND && !this.mem.usedEngraverHandTurn) return 270;
    if (code === DT.tract && loc === HAND) return 265;
    if (code === DT.requiem && loc === MZ) return 262;
    if (code === DT.engraver && loc === GY) return 250;
    if (code === DT.sequence && loc === MZ) return 245;
    if (code === DT.agnumday && loc === MZ) return 230;

    // Magistus Starters
    if (code === DT.spoon && loc === HAND && !this.mem.usedSpoonTurn) return 260;
    if (code === DT.zoroaMain && loc === MZ) return 240;
    if (code === DT.spoon && loc === GY && this.board.some(m => isFaceUp(m))) return 215;
    if (code === DT.zoroaFusion && loc === MZ && (this.hasFoeFaceUpMonster() || this.gy.some(g => isMonster(g)))) return 195;

    // Branded Starters (before fusion lock)
    if (code === DT.albazWhite && loc === HAND) return 265;
    if (code === DT.brandedOpening && (loc === HAND || loc === SZ))
      return this.hasNonFusionWorkPending() ? 125 : 235;
    if (code === DT.brandedInHighSpirits && loc === HAND) return 210;
    if (code === DT.ecclesiaIncredible && loc === MZ && this.hasFoeMonster()) return 205;
    if (code === DT.ecclesiaBlack && loc === MZ) return 200;
    if (code === DT.ecclesiaBlack && loc === GY && (this.hasFoeFaceUpMonster() || this.hasFoeSpellTrap())) return 185;
    if (code === DT.threeHeroes && loc === MZ && this.hasFoeFaceUpMonster()) return 190;
    if (code === DT.mirrorjade && loc === MZ && this.hasFoeMonster()) return 195;
    if (code === DT.fallenAndVirtuous && (loc === HAND || loc === SZ)) {
      if (this.hasFoeFaceUpMonster() || this.foeBackrow.some(s => isFaceUp(s))) return 180;
      return -20;
    }

    // ---- 2. Core Dracotail Starters & Engine ----
    // Ketu Dracotail (Search + Optional Fusion if foe has monster)
    if (code === DT.ketu && (loc === HAND || loc === SZ)) return 255;

    // Urgula GY recycle (Free +1 Spellcaster Dracotail to hand!)
    if (code === DT.urgula && loc === GY) return 235;

    // Cartesia Special Summon from hand
    if (code === DT.cartesia && loc === HAND) return 230;

    // Odd-Eyes Dissolver: place in Pendulum Zone (if in hand) or activate Pendulum Fusion effect (if in SZ)
    if (code === DT.dissolver && loc === HAND) {
      // Place in Pendulum Zone if we have fusion materials
      return this.ownMonstersInHandCount() + this.board.length >= 2 ? 195 : 80;
    }
    if (code === DT.dissolver && loc === SZ) {
      return this.fusionMaterialCountInHand() + this.board.length >= 2 ? 190 : -10;
    }

    // Rahu Dracotail (Deck Fusion! Locks into Fusion for rest of turn)
    if (code === DT.rahu && (loc === HAND || loc === SZ)) {
      return this.hasNonFusionWorkPending() ? 140 : 230;
    }

    // Branded Fusion (Deck Fusion! Locks into Fusion)
    if (code === DT.brandedFusion && (loc === HAND || loc === SZ)) {
      if (this.mem.usedNonFusionExtraTurn) return -250;
      if (this.hasNonFusionWorkPending()) return 135;
      return 225;
    }

    // Mululu (Field/Hand Fusion! Locks into Fusion)
    if (code === DT.mululu && loc === MZ) {
      if (this.hasNonFusionWorkPending()) return 120;
      return this.ownMonstersInHandCount() >= 1 ? 200 : -20;
    }

    // Cartesia Field Fusion
    if (code === DT.cartesia && loc === MZ) {
      return this.ownMonstersInHandCount() + this.board.length >= 2 ? 195 : -20;
    }

    // Faimena (Hand quick-fusion)
    if (code === DT.faimena && loc === HAND) {
      const faimenaCount = this.countIn(this.hand, DT.faimena);
      const otherMonsters = this.hand.filter(m => isMonster(m) && m.code !== DT.faimena);
      const hasDracotailMat = otherMonsters.some(m => isDracotailMainMonster(m.code)) || this.board.some(m => isDracotailMainMonster(m.code));
      if (!hasDracotailMat && otherMonsters.length + this.board.length < 2) return -50;
      // On Turn 1: if we already have Arthalion + Gulamel (or Arthalion + 2 traps) and only 1 Faimena, SAVE Faimena for opponent's turn!
      const setDracotailTraps = this.backrow.filter(s => isDracotailTrap(s.code)).length;
      if (this.state.turn === 1 && faimenaCount === 1 && this.hasActiveArthalion() && (this.hasActiveGulamel() || setDracotailTraps >= 2)) {
        return -15;
      }
      if (hasDracotailMat) return 188;
      if (otherMonsters.length >= 2) return 155;
      return -30;
    }

    // Filia Regis (Quick Banish opponent card)
    if (code === DT.filiaRegis && loc === MZ) {
      if (this.hasFoeMonster() || this.hasFoeSpellTrap() || this.foeGy.length > 0) return 185;
      return -20;
    }

    // S:P Little Knight ignition/quick banish
    if (code === DT.spLittleKnight && loc === MZ) return -15; // Save S:P dodge for opponent's turn unless needed

    // Desirae / Aiwass / Mikushea on our turn
    if (code === DT.desirae && loc === MZ && (this.hasFoeFaceUpMonster() || this.foeBackrow.some(s => isFaceUp(s)))) return 175;
    if (code === DT.aiwass && loc === SZ && this.hasFoeFaceUpMonster()) return 180;
    if (code === DT.mikushea && loc === MZ) return -25;

    // Don't waste Dracotail traps on our own turn unless opponent has an active threat
    if (isDracotailTrap(code)) {
      if (code === DT.horn && this.hasFoeAttackMonster() && this.state.turn > 1) return 160;
      if (code === DT.flame && this.foeBackrow.some(c => this.flameTarget(c))) return 165;
      if (code === DT.sting && this.foeGy.length > 0 && this.gy.some(g => isDracotailCard(g.code))) return 145;
      return -40;
    }

    // Mulcharmy (Fuwalos / Purulia) — don't fire on our own turn!
    if (code === DT.fuwalos || code === DT.purulia) return -200;

    return 50;
  }

  // ==================== BATTLE COMMAND (OPCODE 10) ====================

  private attackTargetValue(attacker: Card, foe: Card): number {
    if (foe.code === 47172959 && isFaceUp(foe) && !disabled(foe)) {
      // Its damage-step effect burns for the attacker's ATK and then banishes it.
      const loss = atkOf(attacker);
      return -1 - loss - 1000 - Number(loss >= this.state.lp[0]) * 10000;
    }
    const value = publicBattleAttackValue(this.toUtilityCard(attacker), this.toUtilityCard(foe), {
      cards: this.cards.map(c => this.toUtilityCard(c)),
    });
    if (value > 0) return value;
    const reflected = isFaceUp(foe) && !disabled(foe) && (REFLECT_DAMAGE_MONSTERS.has(foe.code) ||
      [18377261, 54862960, 6327734].includes(foe.code) && (foe.equipped || this.backrow.concat(this.foeBackrow).some(c => {
        const target = c.equippedTo ?? c.equipTarget;
        return isFaceUp(c) && target && sameAddress(target, foe);
      })));
    const power = isFaceUp(foe) ? isDefense(foe) ? defOf(foe) : atkOf(foe) : 1850;
    const difference = reflected ? Math.abs(atkOf(attacker) - power) : Math.max(0, power - atkOf(attacker));
    return -1 - difference - Number(!reflected && !isDefense(foe) && power > atkOf(attacker)) * 1000;
  }

  private canProfitablyAttack(attacker: Card): boolean {
    return atkOf(attacker) > 0 && (this.foes.length === 0 ? !this.mem.directAttackLocked :
      this.foes.some(foe => this.attackTargetValue(attacker, foe) > 0));
  }

  private battleCommand(): Decision {
    this.mem.attacker = undefined;
    const opts = this.options();
    const scored = ranked(opts, o => {
      const label = o.label;
      const c = o.card ? this.detail(o.card) : null;
      if (label === L.attack && c) {
        if (!this.canProfitablyAttack(c)) return Math.max(-10000, ...this.foes.map(f => this.attackTargetValue(c, f)));
        // Attack with Fenrir first (triggers face-down banish!), then lower ATK to clear weak foes or highest ATK for direct
        let score = 100 + atkOf(c) / 100;
        if (c.code === DT.fenrir) score += 80;
        if (this.foes.length === 0) score += 50;
        return score;
      }
      if (label === L.activate && c) {
        if (this.sealed(c) || disabled(c)) return -300;
        if (c.code === DT.horn && this.hasFoeAttackMonster()) return 180;
        if (c.code === DT.fallenAndVirtuous && this.hasFoeFaceUpMonster()) return 175;
        if (c.code === DT.mirrorjade && this.hasFoeMonster()) return 170;
        if (c.code === DT.desirae && this.hasFoeFaceUpMonster()) return 165;
        if (c.code === DT.filiaRegis && this.hasFoeMonster()) return 160;
        if (c.code === DT.aiwass && this.hasFoeFaceUpMonster()) return 155;
        return -20;
      }
      if (label === L.main2) return 20;
      if (label === L.end) return 10;
      return 0;
    });
    const best = scored[0];
    if (!best) this.fail('no battle command choices');
    if (best.item.card) {
      this.rememberActivation(this.detail(best.item.card), choiceDescription(best.item));
      if (best.item.label === L.attack) this.mem.attacker = this.detail(best.item.card);
    }
    return this.emit({ value: best.item.value }, `battle: ${best.item.label} (${best.item.card?.code ?? 0})`, best.item.card?.code);
  }

  // ==================== CHAIN COMMAND (OPCODE 16) ====================

  private chainCommand(): Decision {
    const opts = this.options();
    const passOpt = opts.find(o => o.label === L.pass);
    const frame = this.utilityFrame();
    const scored = ranked(opts, o => {
      if (o.label === L.pass) return 0;
      const c = o.card ? this.detail(o.card) : null;
      if (!c) return -50;
      return this.scoreChainActivate(c, choiceDescription(o), frame);
    });
    const best = scored[0];
    if (!best || (best.score <= 0 && passOpt)) {
      if (passOpt) return this.emit({ value: passOpt.value }, 'chain: pass');
      if (!best) this.fail('no chain choices');
    }
    const chosen = best.item;
    if (chosen.card) {
      this.rememberActivation(this.detail(chosen.card), choiceDescription(chosen));
    }
    return this.emit({ value: chosen.value }, `chain: ${chosen.label} (${chosen.card?.code ?? 0}) [${best.score.toFixed(1)}]`, chosen.card?.code);
  }

  private scoreChainActivate(c: Card, desc: number, frame: UtilityFrame): number {
    if (this.sealed(c)) return -300;
    if (c.code === DT.spLittleKnight) return this.scoreLittleKnight(c, desc);
    const code = c.code;
    const loc = c.location;
    const top = this.mem.topOpponentChain();
    const topThreat = this.topOpponentThreatScore();
    if (disabled(c) && [MZ, SZ].includes(loc) || this.taxedSummon(c, false, desc)) return -300;

    // ---- 1. Mandatory / Always-Good Triggers (Dracotail Fusion Material Triggers, GY Revives, Searches) ----
    if (isDracotailMainMonster(code) && loc === GY) {
      // Material trigger to Set Dracotail S/T (+ optional pop/negate) or Pan revive
      return 300;
    }
    if (code === DT.lukias && loc === MZ) return 295;
    if (code === DT.phryxul && loc === MZ) return 290;
    if (code === DT.arthalion) {
      if (loc === GY) return 295;
      if (loc === MZ) {
        const capacity = this.mem.arthalionMaterials.get(addressKey(c)) ?? 1;
        const gains = [...this.foes, ...this.board, ...this.gy].map(x => this.bounceValue(x, code))
          .filter(score => score > 0).sort((a, b) => b - a).slice(0, capacity);
        return gains.length ? 245 + Math.min(50, gains.reduce((sum, score) => sum + score, 0)) : -100;
      }
    }
    if (code === DT.gulamel && loc === GY) return 290;
    if (code === DT.gulamel && loc === MZ) {
      // Gulamel ①: pop 1 opponent card when we activate a Dracotail effect!
      return (this.hasFoeMonster() || this.hasFoeSpellTrap()) ? 285 : -100;
    }
    if (code === DT.aluber && loc === MZ) return this.mem.drawLocked ? -100 : 290;
    if (code === DT.aluber && loc === GY && desc === id(code, 1)) return this.hasFoeNonDisabledMonster() ? 198 : -100;
    if (code === DT.rindbrumm && loc === GY && desc === id(code, 1)) {
      const albaz = this.gy.some(x => x.code === DT.albaz);
      const fodder = this.hand.some(isMonster) || this.hand.length >= 2;
      return !this.isOwnTurn() && albaz && fodder && this.hasFoeFaceUpMonster() ? 200 : -100;
    }
    if (code === DT.invokedMagistus) {
      if (loc === GY && desc === id(code, 1)) return 208;
      if (loc === MZ && desc === id(code, 0)) return this.magistusBreakValue() > 0 ? 248 : -100;
    }
    if (code === DT.albazWhite && loc === MZ) return 285;
    if (code === DT.crowleyGifted && (loc === HAND || loc === MZ)) return 285;
    if (code === DT.zoroaMain && loc === MZ) return 280;
    if (code === DT.zoroaSynchro && loc === MZ) return 280;
    if (code === DT.threeHeroes && loc === MZ) return 280;
    if (code === DT.granguignol && loc === MZ) return 280;
    if (code === DT.lubellionFusion && loc === MZ) return 280;
    if (code === DT.albionBranded && (loc === MZ || loc === GY)) return 275;
    if (code === DT.titaniklad && loc === GY) return 270;
    if (code === DT.stigmaDragon && loc === GY) return 275;
    if (code === DT.stigmaDragon && loc === MZ) return this.foeGy.length > 0 ? 275 : -100;
    if (code === DT.khaosStarsource && loc === MZ) return 275;
    if (code === DT.epochInvoked && loc === MZ) return 275;
    if (code === DT.cartesia && loc === GY) return 270; // End Phase recycle!
    if (code === DT.lurrie && loc === GY) return 290;
    if (code === DT.lacrimaCrimson && (loc === MZ || loc === GY)) return 285;
    if (code === DT.crossSheep && loc === MZ) return 275;
    if (code === DT.quem && loc === MZ) return 275;
    if (code === DT.ecclesiaDogmatika && loc === MZ) return 275;
    if (code === DT.albaz && loc === MZ && this.hasFoeFaceUpMonster() && this.hand.length >= 1) return 260;

    // Shaddoll GY triggers (always good unless Shaddoll Dragon has no foe S/T)
    if (code === DT.shaddollBeast && loc === GY) return 275;
    if (code === DT.shaddollHedgehog && loc === GY) return 275;
    if (code === DT.shaddollSquamata && loc === GY) return 270;
    if (code === DT.shaddollDragon && loc === GY) return this.hasFoeSpellTrap() ? 270 : -80;
    if (code === DT.winda && loc === GY) return 265;

    // ---- 2. Opponent-Turn Handtraps (SharedUtilityPolicy) ----
    if (isDrawTax(code) || code === DT.droll) {
      if (this.isEndPhase() || code !== DT.droll && this.state.phase === 0x100) return -180;
      if (code === DT.maxx) return standardHandTrapScore(this.toUtilityCard(c), frame, {
        stopDraw: () => false, protectBoard: false, preserveLightRoute: false, priorityFieldTargets: new Set(),
      }) ?? -180;
      const score = drawHandTrapScore(this.toUtilityCard(c), frame, {
        drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.ownDrawTax,
        opponentDrawTaxActive: this.mem.enemyDrawTaxes.size > 0, canContinueWithoutSearch: this.hasActiveArthalion(),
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
      const coverage = c.code === DT.fuwalos ? ['deck_special', 'extra_special'] :
        c.code === DT.purulia ? ['hand_special'] : ['grave_special', 'banished_special'];
      return origins.every(tag => coverage.includes(tag)) ? score + 90 :
        origins.every(tag => !coverage.includes(tag)) ? -180 : score;
    }
    const uc = this.toUtilityCard(c);
    if (code === DT.ash || code === DT.imperm || code === DT.nibiru) {
      const s = standardHandTrapScore(uc, frame, {
        stopDraw: () => this.hand.some(x => isDracotailMainMonster(x.code) || isDracotailSpell(x.code)),
        protectBoard: this.hasActiveArthalion() || this.hasActiveGulamel(),
        preserveLightRoute: false,
        priorityFieldTargets: new Set(this.board.filter(c => isBossMonster(c.code)).map(c => c.code)),
      });
      return s !== undefined && s > 0 ? 100 + s : -50;
    }
    if (code === DT.veiler || code === DT.belle || code === DT.ogre) {
      const s = additionalHandTrapScore(uc, frame, {}) ?? 0;
      if (code === DT.belle && top && !top.negated) return Math.max(s, topThreat >= 20 ? 150 : 60);
      if (code === DT.ogre && top && !top.negated) return Math.max(s, topThreat >= 20 ? 145 : 70);
      return s > 0 ? 100 + s : -50;
    }

    // ---- 3. Negates & Quick Disruptions ----
    if (code === DT.highCaesar && loc === MZ && top && !top.negated) {
      return 220;
    }
    if (code === DT.zoroaFusion && loc === MZ && top && !top.negated) {
      return 215;
    }
    if (code === DT.desirae && loc === MZ && top && !top.negated) {
      return topThreat >= 20 ? 210 : 120;
    }
    if (code === DT.rindbrumm && loc === MZ && desc !== id(code, 1) && top && !top.negated) {
      return topThreat >= 35 || this.foes.some(x => this.bounceValue(x, code) >= 85) ? 205 : -40;
    }
    if (code === DT.mysterion && loc === MZ && this.hasFoeFaceUpMonster()) {
      return 210;
    }
    if (code === DT.fenrir && loc === MZ && (this.hasFoeMonster() || this.hasFoeSpellTrap())) {
      return 215;
    }

    // Dracotail Flame (Negate face-up Spell + Recycle & Draw!)
    if (code === DT.flame && loc === SZ) {
      if (top && this.foeBackrow.some(x => this.flameTarget(x) && x.code === top.code && sameAddress(x, top))) return 225;
      if (this.foeBackrow.some(x => this.flameTarget(x))) {
        if (!this.isOwnTurn() && (this.isEndPhase() || this.isBattlePhase())) return 140;
        if (!this.isOwnTurn()) return 110;
      }
      return -40;
    }

    // Dracotail Horn (Bounce Attack-position monster + Recycle & Draw!)
    if (code === DT.horn && loc === SZ) {
      if (!this.hasFoeAttackMonster()) return -100;
      const bigFoe = this.foes.some(f => isFaceUp(f) && !isDefense(f) && (isExtraMonster(f) || atkOf(f) >= 2000));
      if (!this.isOwnTurn() && (bigFoe || this.isBattlePhase() || this.isEndPhase())) return 195;
      if (top && !top.negated && top.location === MZ) return 185;
      return -30;
    }

    // Dracotail Sting (Banish opponent GY monster + S/T + Recycle & Draw!)
    if (code === DT.sting && loc === SZ) {
      if (!this.foeGy.length) return -100;
      const highGy = this.foeGy.some(g => publicGraveRemovalValue(g) >= 25);
      if (top && !top.negated && top.location === GY) return 190;
      if (!this.isOwnTurn() && (highGy || this.isEndPhase())) return 155;
      return -30;
    }

    // ---- 4. Opponent-Turn Quick Fusions (Faimena, Cartesia, Mululu, Mikushea) ----
    if (code === DT.faimena && loc === HAND) {
      const threatened = this.board.some(m => top?.targets?.some(target =>
        target.controller === 0 && target.location === MZ && target.sequence === m.sequence));
      if (this.isOwnTurn() && (!threatened || this.taxedSummon(c, false))) return -100;
      if (this.canMakeWinda() && (top || this.foes.length > 0)) return threatened ? 255 : 230;
      const hasDracotailMat = [...this.hand, ...this.board].some(m => m.code !== DT.faimena && isDracotailMainMonster(m.code));
      if (hasDracotailMat && (threatened || this.foes.length > 0 || topThreat >= 25 || this.isEndPhase())) return 190;
      return -20;
    }

    if ((code === DT.cartesia || code === DT.mululu) && loc === MZ && !this.isOwnTurn()) {
      if (this.foes.length >= 1 || (top && topThreat >= 25) || this.isEndPhase()) return 175;
      return -20;
    }

    if (code === DT.mikushea && loc === MZ && !this.isOwnTurn()) {
      if (this.foes.length >= 1 || this.isEndPhase()) return 160;
      return -20;
    }

    // Other quick disruptions on opponent turn
    if (code === DT.mirrorjade && desc === id(code, 1) && (loc === GY || loc === BANISHED)) return 250;
    if (code === DT.mirrorjade && loc === MZ && desc === id(code, 0) && this.hasFoeMonster()) {
      return !this.isOwnTurn() ? 200 : -20;
    }
    if (code === DT.filiaRegis && loc === MZ && !this.isOwnTurn() && (this.hasFoeMonster() || this.hasFoeSpellTrap())) {
      return 185;
    }
    if (code === DT.filiaRegis && loc === GY && !this.isOwnTurn()) {
      return 190; // Revive at start of opponent BP
    }
    if (code === DT.hieraticSeal && loc === MZ && !this.isOwnTurn() && (this.hasFoeFaceUpMonster() || this.foeBackrow.some(s => isFaceUp(s)))) {
      if (this.foes.some(f => isExtraMonster(f) || atkOf(f) >= 2000) || this.isBattlePhase()) return 185;
      return -10;
    }
    if (code === DT.fallenAndVirtuous && (loc === HAND || loc === SZ) && !this.isOwnTurn()) {
      if (this.hasFoeFaceUpMonster() || this.foeBackrow.some(s => isFaceUp(s))) return 180;
      return -30;
    }
    if (code === DT.aiwass && loc === SZ && !this.isOwnTurn() && this.hasFoeFaceUpMonster()) {
      return 190;
    }
    if (code === DT.paradise && loc === GY && !this.isOwnTurn()) return 180;
    if (code === DT.paradise && loc === SZ) {
      const best = Math.max(0, ...this.board.filter(m => isFaceUp(m) && (isLightFiend(m) && lvOf(m) >= 7 || m.code === DT.desirae))
        .map(m => this.paradiseValue(m)));
      return best >= 65 ? 175 + best / 10 : -100;
    }
    if (code === DT.granguignol && loc === GY && !this.isOwnTurn()) return 185;
    if (code === DT.ecclesiaBlack && loc === MZ && !this.isOwnTurn()) return 165;
    if (code === DT.threeHeroes && loc === MZ && !this.isOwnTurn() && this.hasFoeFaceUpMonster()) return 180;
    if (code === DT.exciton && loc === MZ && !this.isOwnTurn()) {
      return (this.foes.length + this.foeBackrow.length) > (this.board.length + this.backrow.length) ? 210 : -80;
    }

    return -10;
  }

  // ==================== EFFECT YES/NO (OPCODE 12) ====================

  private effectYn(): Decision {
    const code = resolvePromptCardCode(this.p);
    const offered = [0, 221, undefined].includes(this.p.description) ? this.p.card?.description ?? this.p.description : this.p.description;
    const desc = artworkDescription(integer(offered) ? offered : 0);
    const c = this.p.card?.location ? this.detail(this.p.card) :
      this.cards.find(c => c.code === code && c.controller === 0 && [MZ, SZ, GY, HAND, BANISHED].includes(c.location));
    if (!code || !c) this.fail('missing native EffectYn source');
    const frame = this.utilityFrame();

    if (code === DT.brandedOpening && c.location === GY && desc === 96) {
      const threats = this.mem.topOpponentChain()?.targets;
      const keep = this.board.some(x => isFaceUp(x) && isFusion(x) && isBossMonster(x.code) &&
        (!threats?.length || threats.some(t => sameAddress(t, x))));
      return this.emit({ value: Number(keep) }, 'Opening destruction replacement for a live Fusion', code);
    }
    // Handtraps / quick disruptions in effectYn
    const score = this.scoreChainActivate(c, desc, frame);
    const yes = score > 0;
    if (yes) this.rememberActivation(c, desc);
    return this.emit({ value: yes ? 1 : 0 }, `effectYn ${code}: ${yes} (score=${score})`, code);
  }

  // ==================== YES/NO CONFIRMATION (OPCODE 13) ====================

  private confirmation(): Decision {
    const desc = artworkDescription(this.p.description ?? 0);
    const src = this.activeSourceCode();

    if (desc === 30 || desc === 31) {
      const actor = this.mem.attacker;
      const attacker = actor?.controller === 0 && this.board.find(c => c.location === actor.location && c.sequence === actor.sequence);
      const yes = !!attacker && (desc === 31 ? !this.mem.directAttackLocked && atkOf(attacker) > 0 : this.canProfitablyAttack(attacker));
      return this.emit({ value: yes ? 1 : 0 }, 'reassess battle replay');
    }
    if (desc === id(DT.rindbrumm, 2)) {
      const yes = [...this.foes, ...this.board].some(x => this.bounceValue(x, DT.rindbrumm) > 0);
      return this.emit({ value: Number(yes) }, 'Rindbrumm optional profitable bounce', DT.rindbrumm);
    }
    if (desc === id(DT.invokedMagistus, 2))
      return this.emit({ value: 1 }, 'Equip Invoked Magistus for the attack boost', DT.invokedMagistus);
    // Pan (44482554) optional destroy 1 monster on field: ONLY if opponent has a monster!
    if (desc === id(DT.pan, 2) || src === DT.pan) {
      const yes = this.hasFoeMonster();
      return this.emit({ value: yes ? 1 : 0 }, `confirm Pan destroy monster=${yes}`, DT.pan);
    }
    // Urgula (70871153) optional destroy 1 S/T on field: ONLY if opponent has a S/T!
    if (desc === id(DT.urgula, 2) || src === DT.urgula) {
      const yes = this.hasFoeSpellTrap();
      return this.emit({ value: yes ? 1 : 0 }, `confirm Urgula destroy S/T=${yes}`, DT.urgula);
    }
    // Mululu (7375867) optional negate 1 face-up monster opponent controls
    if (desc === id(DT.mululu, 2) || src === DT.mululu) {
      const yes = this.hasFoeNonDisabledMonster();
      return this.emit({ value: yes ? 1 : 0 }, `confirm Mululu negate=${yes}`, DT.mululu);
    }
    // Ketu (6153210) optional follow-up Fusion Summon
    if (desc === id(DT.ketu, 1) || src === DT.ketu) {
      const taxed = !this.mem.drawLocked && (this.mem.enemyDrawTaxes.has(DT.maxx) || this.mem.enemyDrawTaxes.has(DT.fuwalos));
      const yes = !taxed || !this.hasActiveArthalion() && !this.hasActiveGulamel();
      return this.emit({ value: yes ? 1 : 0 }, 'Ketu fusion follow-up', DT.ketu);
    }
    // Dracotail Traps optional recycle to bottom of Deck + Draw 1: ALWAYS YES!
    if (desc === id(DT.flame, 1) || desc === id(DT.horn, 1) || desc === id(DT.sting, 1) || isDracotailTrap(src)) {
      return this.emit({ value: 1 }, `confirm Dracotail trap recycle+draw=true (${src})`, src);
    }
    // Three Heroes optional destroy after negate
    if (src === DT.threeHeroes) {
      return this.emit({ value: 1 }, 'confirm ThreeHeroes destroy=true', DT.threeHeroes);
    }
    // Zoroa Fusion optional destroy opponent card
    if (src === DT.zoroaFusion) {
      const yes = this.hasFoeMonster() || this.hasFoeSpellTrap();
      return this.emit({ value: yes ? 1 : 0 }, `confirm ZoroaFusion destroy=${yes}`, DT.zoroaFusion);
    }
    return this.fail(`unknown native confirmation (source=${src}, description=${desc})`);
  }

  // ==================== SELECT OPTION (OPCODE 14) ====================

  private option(): Decision {
    const opts = this.options();
    const optVal = (o: Choice) => artworkDescription(o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : o.value));
    if (!opts.length) this.fail('empty option list');
    const src = this.activeSourceCode();

    if (src === DT.brandedOpening || src === DT.albionBranded) {
      const destination = src === DT.brandedOpening ? 1152 : 1153;
      const add = opts.find(o => optVal(o) === 1190);
      const deploy = opts.find(o => optVal(o) === destination);
      if (!add && !deploy) return this.fail(`unknown native Branded destination (source=${src})`);
      const target = this.mem.openingTarget;
      const liveSearch = !this.mem.usedAluberTurn && !this.mem.drawLocked &&
        (!target || target.code === DT.aluber);
      const summon = !this.drawCost(DECK) && (liveSearch || !this.mem.usedNormalSummonTurn && target?.code !== DT.aluber) ||
        liveSearch && this.mem.usedNormalSummonTurn && !this.board.some(c => isBossMonster(c.code));
      const preferred = src === DT.brandedOpening ? summon || this.mem.drawLocked : !this.mem.drawLocked &&
        (target?.code === DT.fallenAndVirtuous || !target) &&
        Array.from({ length: 5 }, (_, sequence) => ({ controller: 0, location: SZ, sequence }))
          .some(place => !this.sealed(place) && !this.backrow.some(c => sameAddress(c, place)));
      const choice = (preferred ? deploy ?? add : add ?? deploy)!;
      return this.emit({ value: choice.value }, 'choose legal Branded destination', src);
    }

    // Spoon (42544773): prefer Search (desc id(spoon, 2)) over Halve ATK (desc id(spoon, 3))
    if (src === DT.spoon) {
      const search = opts.find(o => optVal(o) === id(DT.spoon, 2));
      if (search) return this.emit({ value: search.value }, 'option Spoon: search Magistus', DT.spoon);
    }

    // Fallen & Virtuous (30271097): id(30271097, 1) = send Extra + pop face-up; id(30271097, 2) = reborn from GY
    if (src === DT.fallenAndVirtuous) {
      const pop = opts.find(o => optVal(o) === id(DT.fallenAndVirtuous, 1));
      const reborn = opts.find(o => optVal(o) === id(DT.fallenAndVirtuous, 2));
      if (pop && (this.hasFoeFaceUpMonster() || this.foeBackrow.some(s => isFaceUp(s)))) {
        return this.emit({ value: pop.value }, 'option Fallen&Virtuous: pop face-up card', DT.fallenAndVirtuous);
      }
      if (reborn) return this.emit({ value: reborn.value }, 'option Fallen&Virtuous: reborn monster', DT.fallenAndVirtuous);
    }

    if (opts.length === 1) return this.emit({ value: opts[0].value }, 'choose sole native mode', src);
    return this.fail(`unknown native option (source=${src})`);
  }

  // ==================== SELECT CARDS / TRIBUTE / UNSELECTABLE (OPCODES 15, 20, 26) ====================

  private selectionHint(): number {
    const hint = this.p.hint;
    if (typeof hint === 'string' && hint.includes('丢弃')) return 501;
    return Number(hint) || this.mem.hint;
  }

  private selectCards(): Decision {
    const candidates = (this.p.cards ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const src = this.activeSourceCode();
    const hint = this.selectionHint();
    const discard = hint === 501 || src === DT.tract && candidates.every(c => c.controller === 0 && c.location === HAND);

    // Opcode 26 (MSG_SELECT_UNSELECTABLE_CARD): one card at a time, finishable when enough selected
    if (this.p.opcode === 26) {
      const selected = (this.p.selected ?? []).map(c => this.detail(c));
      if (this.p.finishable && this.shouldFinishUnselectable(src, hint, selected, candidates)) {
        return this.emit({ cancel: true }, `unselectable finish (src=${src}, selected=${selected.length})`, src);
      }
      if (!candidates.length) {
        if (this.p.cancelable || this.p.finishable) return this.emit({ cancel: true }, 'unselectable cancel empty', src);
        this.fail('no unselectable candidates');
      }
      const material = !discard && (hint === 511 || ![DT.spLittleKnight, DT.arthalion, DT.sting, DT.paradise, DT.stigmaDragon].some(code => code === src) &&
        !candidates.every(c => c.location === DECK || c.location === EXTRA));
      const best = ranked(candidates, c => this.scoreCardSelection(c, src, discard ? 501 : hint, selected, material))[0];
      return this.emit({ indices: [best.index] }, `unselectable pick ${best.item.code} (src=${src}, sel=${selected.length})`, best.item.code);
    }

    if (!candidates.length) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'selectCards cancel empty', src);
      this.fail('empty selectCards candidates');
    }

    if (this.activeSourceCode() === DT.spLittleKnight && this.activeSourceDesc() === id(DT.spLittleKnight, 0) &&
      expandFieldFirstSelection(this.p, hint) && candidates.every(c => c.controller === 0) &&
      this.foeGy.some(g => publicGraveRemovalValue(g) >= 40)) {
      return this.emit({ cancel: true }, 'expand S:P selection to the opponent graveyard');
    }
    // Battle attack target selection (during battle phase attacking opponent)
    const actor = this.mem.attacker;
    const attacker = actor?.controller === 0 && this.board.find(c => c.location === actor.location && c.sequence === actor.sequence);
    const attackHint = hint === 549 || String(this.p.hint).includes('攻击') ||
      (!this.p.code && (this.p.hint === undefined || this.p.hint === '请选择卡片'));
    if (this.p.opcode === 15 && attacker && attackHint &&
      isBattleAttackTargetPrompt(this.isOwnTurn(), this.isBattlePhase(), this.mem.chain.length, this.p.min ?? 0, this.p.max ?? 0, candidates)) {
      const best = ranked(candidates, c => this.attackTargetValue(attacker, c))[0];
      if (best.score <= 0 && this.p.cancelable) return this.emit({ cancel: true }, 'cancel attack without a safe target');
      return this.emit({ indices: [best.index] }, `battle target ${best.item.code}`, best.item.code);
    }

    const hintText = String(this.p.hint ?? '');
    const isFusionMatPrompt = hint === 511 || hintText.includes('融合素材') || hintText.includes('素材');

    // Determine how many to select (between min and max)
    const scored = ranked(candidates, c => this.scoreCardSelection(c, src, discard ? 501 : hint, [], !discard && isFusionMatPrompt));
    let desired = min;
    if (max > min) {
      // Arthalion bounce / Sting banish / Khaos pop / Epoch banish: take all positively scored targets up to max!
      desired = Math.min(max, Math.max(min, scored.filter(x => x.score > 0).length));
      if (isFusionMatPrompt) {
        desired = min;
      }
    }

    // Cancel if cancelable and all candidates are harmful (e.g. popping our own cards)
    if (this.p.cancelable && min === 1 && scored[0].score < -50 && !isFusionMatPrompt && !candidates.every(c => c.controller === 0 && c.location === EXTRA)) {
      return this.emit({ cancel: true }, `selectCards cancel harmful (src=${src}, best=${scored[0].score})`, src);
    }

    if (desired === 1 && candidates.every(c => c.location === EXTRA) &&
      ![DT.granguignol, DT.albazWhite, DT.fallenAndVirtuous, DT.mirrorjade, DT.brandedInHighSpirits].some(code => code === src) &&
      (hint === 509 || String(this.p.hint).includes('特殊召唤') ||
        [DT.rahu, DT.faimena, DT.mululu, DT.ketu, DT.cartesia].some(code => code === src))) {
      this.mem.fusionTarget = scored[0].item.code;
    }
    if (src === DT.spLittleKnight && this.activeSourceDesc() === id(src, 1)) {
      if (desired === 2) {
        const friendly = scored.find(c => c.item.controller === 0);
        const other = scored.find(c => c.index !== friendly?.index);
        if (!friendly || !other) return this.fail('S:P temporary banish lacks legal targets');
        return this.emit({ indices: [friendly.index, other.index] }, 'S:P temporary banish', src);
      }
      if (!this.mem.spFirstTarget && candidates.every(c => c.controller === 0)) this.mem.spFirstTarget = scored[0].item;
      else this.mem.spFirstTarget = undefined;
    }
    if (desired === 1 && (src === DT.brandedOpening && candidates.every(c => c.location === DECK) ||
        src === DT.albionBranded && candidates.every(c => c.location === DECK || c.location === GY)))
      this.mem.openingTarget = scored[0].item;
    const indices = scored.slice(0, desired).map(x => x.index);
    return this.emit(
      { indices },
      `selectCards [${indices.map(i => candidates[i].code).join(',')}] (src=${src}, loc=${candidates[0]?.location ?? 0})`,
      candidates[indices[0]]?.code,
    );
  }

  private shouldFinishUnselectable(src: number, _hint: number, selected: Card[], remaining: Card[]): boolean {
    if (!selected.length) return false;
    // Detect fusion/link/synchro material selection: selected cards are our monsters (not targeting opponent field/GY)
    const isMaterialSelection = selected.every(c => c.controller === 0 && isMonster(c)) &&
      (src === DT.rahu || src === DT.faimena || src === DT.mululu || src === DT.ketu ||
        src === DT.cartesia || src === DT.dissolver || src === DT.brandedFusion ||
        src === DT.crowleyGifted || src === DT.sequence || src === DT.mikushea ||
        src === DT.lubellionFusion || src === DT.albionBranded || src === DT.albaz || src === 0);

    if (isMaterialSelection) {
      if (selected.length === 2 && this.mem.fusionTarget === DT.arthalion && !this.mem.usedArthalionBounceTurn) {
        const handMaterials = selected.filter(c => c.location === HAND).length;
        const reusable = remaining.some(c => c.controller === 0 && (c.location === HAND || c.location === DECK) &&
          isDracotailMainMonster(c.code) && !selected.some(s => s.code === c.code) &&
          (c.location === HAND && this.foes.length + this.foeBackrow.length > handMaterials ||
            !this.mem.materialTriggers.has(c.code) && [DT.horn, DT.flame, DT.sting].some(code => this.canSetFromDeck(code))));
        if (reusable) return false;
      }
      return true;
    }

    // Non-material unselectable (e.g. Arthalion bounce / Sting banish / Stigma Dragon shuffle): stop when no positive target remains
    const bestRem = ranked(remaining, c => this.scoreCardSelection(c, src, _hint, selected, false))[0];
    return !bestRem || bestRem.score <= 0;
  }

  private scoreCardSelection(c: Card, src: number, hint: number, selected: readonly Card[], isMaterialCtx: boolean): number {
    if (src === DT.paradise && c.controller === 0 && c.location === MZ) return this.paradiseValue(c);
    if (src === DT.spLittleKnight && this.activeSourceDesc() === id(src, 0)) {
      if (c.controller !== 1) return -300 - Number(isBossMonster(c.code)) * 100;
      return c.location === GY ? publicGraveRemovalValue(c) :
        publicFieldRemovalValue(c, undefined, { mode: 'banish', cards: this.cards });
    }
    if (src === DT.spLittleKnight && this.activeSourceDesc() === id(src, 1)) {
      const link = this.mem.topOpponentChain();
      const targeted = link?.targets?.some(target => c.controller === target.controller &&
        c.location === target.location && c.sequence === target.sequence);
      if (this.mem.spFirstTarget && sameAddress(c, this.mem.spFirstTarget)) return -1000;
      if (c.controller === 1) return 500 + publicFieldRemovalValue(c);
      if (targeted) return 800 + Number(isBossMonster(c.code)) * 120;
      if (c.code === src) return 400;
      return -250 - atkOf(c) / 20;
    }
    const code = c.code;
    const loc = c.location;
    const ctrl = c.controller;
    const hintText = String(this.p.hint ?? '');

    // 1. Extra Deck candidates (ctrl === 0 && loc === EXTRA): distinguish Send-to-GY / Equip vs Fusion/Special Summon Target!
    if (loc === EXTRA && ctrl === 0) {
      if (src === DT.spoon || src === DT.zoroaMain || src === DT.zoroaSynchro) {
        if (code === DT.aiwass) return 220;
        if (code === DT.artemis) return 210;
        if (code === DT.zoroaFusion) return 190;
        return 80;
      }
      if (src === DT.granguignol || src === DT.albazWhite || src === DT.fallenAndVirtuous || src === DT.mirrorjade || src === DT.brandedInHighSpirits) {
        return this.scoreSendToGyFromDeckOrExtra(code, loc, src);
      }
      if (hint === 504 || hintText.includes('墓地')) {
        return this.scoreSendToGyFromDeckOrExtra(code, loc, src);
      }
      return this.scoreExtraSummonTarget(c, src);
    }

    // 2. Setting a Dracotail Spell/Trap from Deck
    if (loc === DECK && ctrl === 0 && (isDracotailSpell(code) || isDracotailTrap(code)) && isDracotailMainMonster(src)) {
      return this.scoreDracotailSetFromDeck(code);
    }
    if (loc === DECK && ctrl === 0 && (isDracotailSpell(code) || isDracotailTrap(code)) && (hint === 527 || hintText.includes('盖放'))) {
      return this.scoreDracotailSetFromDeck(code);
    }

    // 3. Searching a Dracotail monster from Deck (Lukias / Ketu)
    if (loc === DECK && ctrl === 0 && isDracotailMainMonster(code) && (src === DT.lukias || src === DT.ketu)) {
      return this.scoreDracotailSearch(code);
    }

    // 4. Fusion / Link / Synchro / Xyz Material Selection (opcode 26 or material hint)
    if (isMaterialCtx || hint === 511 || hint === 512 || hint === 513 || hint === 533) {
      return this.scoreFusionMaterial(c, src, selected);
    }

    // 5. Sending from Deck to GY (Granguignol, Shaddoll Squamata, Lacrima Crimson, Paradise)
    if (loc === DECK && ctrl === 0 && (src === DT.granguignol || src === DT.shaddollSquamata || src === DT.lacrimaCrimson || src === DT.paradise || hint === 504 || hintText.includes('墓地'))) {
      return this.scoreSendToGyFromDeckOrExtra(code, loc, src);
    }

    // 6. Searching / Summoning other cards from Deck (Aluber, Spoon, Tract, Branded Opening, Albaz White, Shaddoll Hedgehog, Fenrir, Requiem, Ecclesia)
    if (loc === DECK && ctrl === 0) {
      return this.scoreDeckSearchOrSummon(code, src);
    }

    if (src === DT.arthalion && (loc === MZ || loc === GY) && this.activeSourceDesc() !== id(src, 1))
      return this.bounceValue(c, src);
    if (src === DT.rindbrumm && loc === MZ) return this.bounceValue(c, src);
    if (src === DT.flame && loc === SZ) {
      if (!this.flameTarget(c)) return -300;
      const top = this.mem.topOpponentChain();
      return (top && top.code === c.code && sameAddress(c, top) ? 1000 : 100) + publicNegationTargetValue(c);
    }
    if (src === DT.called && loc === GY) {
      const target = this.mem.calledTarget;
      const code = calledEffectTarget({ code: src, controller: 0, location: SZ }, this.utilityFrame());
      return (target ? target.code === c.code && sameAddress(c, target) : c.controller === 1 && c.code === code) ? 1000 : -1000;
    }
    if (src === DT.invokedMagistus && loc === GY && ctrl === 0)
      return isExtraMonster(c) ? 150 - Number(isBossMonster(c.code)) * 90 - Number((c.status ?? 0) & 8) * 5 : -200;
    if (src === DT.invokedMagistus && loc === MZ)
      return ctrl === 1 ? publicFieldRemovalValue(c, undefined, { mode: 'banish', cards: this.cards }) : -250;
    if (src === DT.rindbrumm && loc === GY && ctrl === 0)
      return code === DT.albaz && this.hand.length && this.hasFoeFaceUpMonster() ? 240 : code === DT.rindbrumm ? 180 : 100;

    // 8. Dracotail Traps recycle to bottom of Deck (ctrl === 0 && (loc === GY || loc === BANISHED))
    if (isDracotailTrap(src) && ctrl === 0 && (loc === GY || loc === BANISHED)) {
      if (isDracotailTrap(code)) return 150;
      if (code === DT.rahu || code === DT.ketu) return 140;
      if (isDracotailMainMonster(code)) return 120;
      // Keep Arthalion / Gulamel in GY so they can self-revive!
      if (isDracotailFusion(code)) return 30;
      return 60;
    }

    // 9. Urgula GY recycle (Spellcaster Dracotail from GY to hand)
    if (src === DT.urgula && ctrl === 0 && loc === GY) {
      if (code === DT.faimena) return 200;
      if (code === DT.lukias) return 170;
      if (code === DT.phryxul) return 140;
      return 80;
    }

    // 10. Phryxul: first target GY Dracotail to SS, then bounce 1 own field monster to hand
    if (src === DT.phryxul) {
      if (ctrl === 0 && loc === GY) {
        if (code === DT.lukias && !this.mem.usedLukiasTurn) return 200;
        if (code === DT.mululu && !this.mem.usedMululuTurn) return 180;
        if (code === DT.pan || code === DT.urgula) return 160;
        if (code === DT.faimena) return 150;
        return 100;
      }
      if (ctrl === 0 && loc === MZ) {
        if (code === DT.faimena) return 200;
        if (code === DT.lukias) return 180;
        if (code === DT.phryxul) return 160;
        if (isBossMonster(code)) return -120;
        return 90;
      }
    }

    // 11. Destruction / Banish / Bounce / Negate targeting (opponent cards!)
    if (src === DT.stigmaDragon && ctrl === 0 && (loc === GY || loc === BANISHED)) {
      return -120; // Never shuffle our own Cartesia/Albaz back into Deck
    }
    if (ctrl === 1 && (loc === MZ || loc === SZ)) {
      return 150 + publicFieldRemovalValue(c) + (isFaceUp(c) ? publicNegationTargetValue(c) : 0);
    }
    if (ctrl === 1 && loc === GY) {
      return 120 + publicGraveRemovalValue(c);
    }

    // 12. Discarding / Sending from Hand as Cost (hint === 501 = DISCARD, 504 = TOGRAVE)
    if (ctrl === 0 && loc === HAND && (hint === 501 || hint === 504)) {
      if (code === DT.lurrie) return 260; // Free SS!
      if (isShaddollMain(code)) return 190;
      if (code === DT.urgula) return 165;
      if (code === DT.pan) return 155;
      if (code === DT.engraver) return 150;
      if (isDracotailMainMonster(code) && this.countIn(this.hand, code) >= 2) return 130;
      if (code === DT.faimena) return -80;
      if (code === DT.rahu || code === DT.brandedFusion) return -120;
      return 40;
    }

    // 13. Equipping from Extra Deck / GY (Spoon GY, Zoroa Main, Sequence)
    if (ctrl === 0 && (loc === EXTRA || loc === GY) && (src === DT.spoon || src === DT.zoroaMain || src === DT.sequence)) {
      if (code === DT.aiwass) return 210;
      if (code === DT.artemis) return 200;
      if (code === DT.zoroaFusion) return 180;
      if (code === DT.sequence) return 220;
      if (code === DT.requiem) return 190;
      return 80;
    }

    // 14. Targeting our own monster to equip (Spoon GY / Zoroa Main / Sequence)
    if (ctrl === 0 && loc === MZ) {
      if (src === DT.sequence && code === DT.desirae) return 250;
      if (src === DT.zoroaMain && code === DT.zoroaMain) return 220;
      if (src === DT.spoon) return isBossMonster(code) ? 180 : 120;
      // Avoid hurting our own boss monsters if this is a removal prompt
      if (hint === 502 || hint === 503 || hint === 505) return isBossMonster(code) ? -200 : -80;
      return 40;
    }

    // 15. Reborn from GY
    if (ctrl === 0 && loc === GY) {
      if (code === DT.arthalion) return 210;
      if (code === DT.gulamel) return 200;
      if (code === DT.mirrorjade) return 215;
      if (code === DT.desirae) return 210;
      if (code === DT.lukias) return 175;
      if (code === DT.cartesia) return 170;
      return 60 + atkOf(c) / 100;
    }

    return 10;
  }

  private canMakeWinda(): boolean {
    if (!this.hasIn(this.extra, DT.winda) || this.hasActiveWinda()) return false;
    const bodies = [...this.hand, ...this.board.filter(isFaceUp)].filter(c => c.code !== DT.faimena);
    return bodies.some(shaddoll => isShaddollMain(shaddoll.code) &&
      bodies.some(c => c !== shaddoll && (attrOf(c) & ATTR_DARK) !== 0));
  }

  private canSetFromDeck(code: number): boolean {
    const publicCopies = [...this.hand, ...this.backrow, ...this.gy].filter(c => c.code === code).length;
    return !this.hasSetCard(code) && this.deck.main.filter(id => id === code).length > publicCopies;
  }

  private paradiseValue(keep: Card): number {
    const enemy = [...this.foes, ...this.foeBackrow].reduce((sum, c) =>
      sum + Math.max(0, publicFieldRemovalValue(c, undefined, { mode: 'send', cards: this.cards })), 0);
    const own = this.board.reduce((sum, c) => c.sequence === keep.sequence ? sum :
      sum + (isBossMonster(c.code) ? 115 : isDracotailMainMonster(c.code) ? 30 : 45), 0) +
      this.backrow.filter(c => c.code !== DT.paradise).reduce((sum, c) => sum + (isDracotailTrap(c.code) ? 65 : 35), 0);
    return enemy - own;
  }

  private magistusBreakValue(includeMaterial = false) {
    const fuel = this.gy.some(c => isExtraMonster(c) && !isBossMonster(c.code)) ||
      includeMaterial && this.board.some(c => isExtraMonster(c) && !isBossMonster(c.code));
    return fuel ? Math.max(0, ...this.foes.map(c => publicFieldRemovalValue(c, undefined, {
      mode: 'banish', cards: this.cards,
    }))) : 0;
  }

  private scoreExtraSummonTarget(c: Card, src: number): number {
    const code = c.code;
    // Opponent turn quick fusion
    if (!this.isOwnTurn()) {
      if (code === DT.winda && !this.hasActiveWinda()) {
        const established = this.mem.opponentSummons >= 2 && this.foes.some(x => this.bounceValue(x, DT.arthalion) >= 80);
        return this.isEndPhase() && this.hasFoeMonster() || established ? 240 : 320;
      }
      if (code === DT.arthalion) return 290;
      if (code === DT.gulamel && !this.hasActiveGulamel()) return 255;
      if (code === DT.secreterion) return 245;
      if (code === DT.mysterion) return 240;
      if (code === DT.filiaRegis) return 235;
      if (code === DT.mirrorjade) return 270;
      if (code === DT.granguignol) return 230;
    }

    if (code === DT.invokedMagistus && src === DT.crowleyGifted && this.magistusBreakValue(true) >= 60) return 310;

    // Own turn fusion priorities
    if (code === DT.arthalion && !this.hasActiveArthalion() && !this.mem.usedArthalionBounceTurn) return 300;
    if (code === DT.gulamel && !this.hasActiveGulamel()) return 285;
    if (code === DT.desirae && (src === DT.sequence || this.hasIn(this.board, DT.sequence))) return 295;
    if (code === DT.winda && this.state.turn === 1 && !this.hasActiveWinda() && (this.hasActiveArthalion() || this.mem.usedArthalionBounceTurn)) return 290;
    if (code === DT.zoroaFusion && !this.hasIn(this.board, DT.zoroaFusion)) return 275;
    if (code === DT.lubellionFusion && src === DT.brandedFusion && this.hasIn(this.extra, DT.mirrorjade)) return 295;
    if (code === DT.mirrorjade && !this.hasIn(this.board, DT.mirrorjade)) return 290;
    const hasEcclesiaFieldOrGy =
      this.hasIn(this.board, DT.ecclesiaIncredible) || this.hasIn(this.gy, DT.ecclesiaIncredible) ||
      this.hasIn(this.board, DT.ecclesiaDogmatika) || this.hasIn(this.gy, DT.ecclesiaDogmatika) ||
      this.hasIn(this.board, DT.ecclesiaBlack) || this.hasIn(this.gy, DT.ecclesiaBlack);
    if (code === DT.stigmaDragon) return hasEcclesiaFieldOrGy ? 285 : 170;
    if (code === DT.granguignol && !this.hasIn(this.board, DT.granguignol)) return 265;
    if (code === DT.albionBranded && src === DT.brandedFusion) return 275;
    if (code === DT.secreterion && !this.hasIn(this.board, DT.secreterion)) return 255;
    if (code === DT.khaosStarsource && this.hasFoeMonster()) return 265;
    if (code === DT.epochInvoked && (this.hasFoeMonster() || this.hasFoeSpellTrap())) return 260;
    if (code === DT.filiaRegis && !this.hasIn(this.board, DT.filiaRegis)) return 250;
    if (code === DT.mysterion && !this.hasIn(this.board, DT.mysterion)) return 245;
    if (code === DT.arthalion) return 210;
    if (code === DT.rindbrumm) return 220;
    if (code === DT.aiwass) return 210;
    if (code === DT.winda) return 120; // Don't floodgate ourselves too early before Arthalion!
    return 100 + atkOf(c) / 100;
  }

  private scoreDracotailSetFromDeck(code: number): number {
    // On own turn, if we haven't used Rahu yet and don't have Rahu in hand/backrow, setting Rahu lets us immediately activate it!
    if (this.isOwnTurn() && code === DT.rahu && !this.mem.usedRahuTurn && !this.hasIn(this.hand, DT.rahu) && !this.hasSetCard(DT.rahu)) {
      return 310;
    }
    if (code === DT.horn && !this.hasSetCard(DT.horn)) return 260;
    if (code === DT.flame && !this.hasSetCard(DT.flame)) return 245;
    if (code === DT.sting && !this.hasSetCard(DT.sting)) return 220;
    if (code === DT.ketu && !this.hasSetCard(DT.ketu)) return 180;
    if (code === DT.rahu && !this.hasSetCard(DT.rahu)) return 160;
    return 80;
  }

  private scoreDracotailSearch(code: number): number {
    const haveFaimena = this.hasIn(this.hand, DT.faimena);
    const haveLukias = this.hasIn(this.hand, DT.lukias) || this.hasIn(this.board, DT.lukias);
    const haveMululu = this.hasIn(this.hand, DT.mululu) || this.hasIn(this.board, DT.mululu);
    const haveUrgula = this.hasIn(this.hand, DT.urgula);
    const havePan = this.hasIn(this.hand, DT.pan);

    if (code === DT.lukias && this.isOwnTurn() && !this.mem.usedNormalSummonTurn && !haveLukias) return 275;
    if (code === DT.faimena && !haveFaimena) return 260;
    if (code === DT.lukias && !haveLukias && !this.mem.usedLukiasTurn) return 255;
    if (code === DT.pan && !havePan && this.hasFoeMonster()) return 240;
    if (code === DT.urgula && !haveUrgula) return 230;
    if (code === DT.mululu && !haveMululu) return 220;
    if (code === DT.pan && !havePan) return 215;
    if (code === DT.phryxul && this.gy.some(g => isDracotailMainMonster(g.code))) return 200;
    if (code === DT.faimena) return 180;
    return 120;
  }

  private scoreDeckSearchOrSummon(code: number, src: number): number {
    // Spoon search
    if (src === DT.spoon) {
      if (code === DT.crowleyGifted) return 260; // Auto-SS + Fusion!
      if (code === DT.zoroaMain) return 220;
    }
    // Tract search
    if (src === DT.tract) {
      if (code === DT.lurrie) return 280; // Discard Lurrie -> free SS!
      if (code === DT.lacrimaCrimson) return 200;
    }
    // Aluber search
    if (src === DT.aluber) {
      if (code === DT.brandedFusion) return this.mem.usedNonFusionExtraTurn || this.mem.usedBrandedFusionTurn ? 90 : 280;
      if (code === DT.fallenAndVirtuous) return 230;
      if (code === DT.brandedOpening) return 210;
      if (code === DT.brandedInHighSpirits) return 190;
    }
    // Branded Opening / Albaz White SS
    if (code === DT.aluber && !this.mem.usedAluberTurn) return 260;
    if (code === DT.ecclesiaIncredible) return 230;
    if (code === DT.ecclesiaDogmatika) return 225;
    if (code === DT.cartesia) return 240;
    if (code === DT.albaz && this.hasFoeFaceUpMonster()) return 235;
    if (code === DT.fenrir) return 250;
    if (code === DT.lacrimaCrimson) return 250;
    if (code === DT.shaddollBeast) return 210;
    if (code === DT.shaddollSquamata) return 200;
    if (code === DT.shaddollDragon) return 190;
    return 100;
  }

  private scoreSendToGyFromDeckOrExtra(code: number, loc: number, src: number): number {
    if (loc === EXTRA) {
      // Sending from Extra Deck (Albaz White, Fallen & Virtuous, Mirrorjade, Granguignol)
      if (code === DT.albionBranded) return 260; // End phase Branded search!
      if (code === DT.titaniklad) return 250;    // End phase Ecclesia/Albaz search!
      if (code === DT.stigmaDragon) return 240;  // End phase Dogmatika search!
      if (code === DT.ecclesiaBlack) return 230; // GY shuffle + bounce!
      if (code === DT.rindbrumm) return 215;     // GY Albaz reborn!
      if (code === DT.granguignol) return 195;   // GY quick banish summon!
      if (code === DT.mirrorjade) return -100;   // NEVER dump our own Mirrorjade!
      if (code === DT.arthalion || code === DT.gulamel) return -80;
      return 80;
    }
    // Sending from Deck
    if (code === DT.engraver) return 250;
    if (code === DT.shaddollBeast) return 240; // Draw 1!
    if (code === DT.shaddollHedgehog) return 230;
    if (code === DT.shaddollDragon && this.hasFoeSpellTrap()) return 225;
    if (code === DT.albaz) return 210;
    if (code === DT.urgula) return 200;
    if (code === DT.pan) return 190;
    return 90;
  }

  private scoreFusionMaterial(c: Card, src: number, selected: readonly Card[]): number {
    const code = c.code;
    const loc = c.location;
    const dupSelected = selected.some(s => s.code === code);

    // Protect existing Boss monsters on field from being fused/linked away!
    if (loc === MZ && isBossMonster(code)) {
      return -220;
    }
    if (loc === MZ && code === DT.lubellionFusion && src === DT.lubellionFusion) {
      return 180;
    }

    // Deck materials (Rahu Dracotail / Branded Fusion): HUGE value to send Dracotail Dragons from Deck!
    if (loc === DECK) {
      if (code === DT.urgula && !dupSelected) return 260;
      if (code === DT.pan && !dupSelected) return 255;
      if (code === DT.mululu && !dupSelected) return 245;
      if (code === DT.lukias && !dupSelected) return 235;
      if (code === DT.albaz) return 240;
      if (isShaddollMain(code)) return 230;
      return 180;
    }

    // GY materials (Sequence / Lubellion / Mikushea): free!
    if (loc === GY) {
      if (code === DT.lurrie || code === DT.requiem || code === DT.lacrimaCrimson || code === DT.engraver) return 210;
      if (code === DT.albaz) return 205;
      return 175;
    }

    // Hand materials: prefer Dracotail monsters that trigger Set from Deck, then Shaddolls, then redundant monsters!
    if (loc === HAND) {
      if (dupSelected) return 40; // Avoid burning 2 copies of the same HOPT Dracotail
      if (code === DT.pan) return 235;
      if (code === DT.urgula) return 230;
      if (code === DT.mululu) return 215;
      if (code === DT.phryxul) return 205;
      if (code === DT.lukias && this.mem.usedLukiasTurn) return 200;
      if (isShaddollMain(code)) return 210;
      if (code === DT.faimena) return 110; // Keep Faimena if other materials exist
      if (isHandTrap(code)) return this.countIn(this.hand, code) >= 2 ? 150 : 95;
      return 125;
    }

    // Field non-boss materials (spent Lukias, Mululu, Phryxul, Aluber, Crowley, Zoroa, Lurrie)
    if (loc === MZ) {
      if (code === DT.lukias && this.mem.usedLukiasTurn) return 225;
      if (code === DT.mululu && this.mem.usedMululuTurn) return 220;
      if (code === DT.phryxul && this.mem.usedPhryxulTurn) return 215;
      if (code === DT.aluber || code === DT.crowleyGifted || code === DT.lurrie || code === DT.artemis) return 205;
      if (code === DT.cartesia) return 155;
      return 140;
    }

    return 50;
  }

  // ==================== PLACES, COUNTERS, SUM, ANNOUNCE ====================

  private places(): Decision {
    const places = this.p.places ?? [];
    if (!integer(this.p.count ?? 1)) this.fail('invalid native place count');
    const count = Math.max(1, this.p.count ?? 1);
    if (count > places.length) this.fail('insufficient native places');
    // Prefer EMZ for Link/Extra monsters, middle MZ for monsters, middle SZ for S/T
    const ordered = ranked(places, pl => {
      if (this.p.opcode === 18 && this.sealed(pl)) return -1000;
      if (this.p.opcode === 24) {
        return Number(pl.controller === 1) * 100 +
          (pl.location === MZ ? 30 : 15) - Math.abs(pl.sequence - 2);
      }
      const side = Number(pl.controller === 0) * 100;
      if (pl.location === MZ && (pl.sequence === 5 || pl.sequence === 6)) return side + 30;
      if (pl.location === MZ) return side + 20 - Math.abs(pl.sequence - 2);
      if (pl.location === SZ) return side + 15 - Math.abs(pl.sequence - 2);
      return side + 10;
    });
    return this.emit({ indices: ordered.slice(0, count).map(x => x.index) }, 'select offered field zones');
  }

  private position(c: Card): number {
    if (this.state.turn === 1 && !isBossMonster(c.code) && defOf(c) >= atkOf(c)) return DEFENSE;
    if (c.code === DT.faimena || c.code === DT.mululu || c.code === DT.phryxul || c.code === DT.lurrie) return DEFENSE;
    return atkOf(c) >= defOf(c) ? ATTACK : DEFENSE;
  }

  private counters(): Decision {
    const cards = this.p.cards ?? [];
    const need = this.p.count ?? 1;
    const counts = cards.map(() => 0);
    let left = need;
    for (let i = 0; i < cards.length && left > 0; i++) {
      const avail = cards[i].available ?? left;
      const take = Math.min(avail, left);
      counts[i] = take;
      left -= take;
    }
    return this.emit({ counts }, `remove ${need} counters`);
  }

  private selectSum(): Decision {
    const p = this.p;
    const { cards = [], mandatory = [], target, mode = 0 } = p;
    if (!integer(target) || (mode !== 0 && mode !== 1) ||
        !integer(p.min ?? 0) || !integer(p.max ?? 0)) this.fail('malformed native sum request');
    const native = p as unknown as NativePrompt;
    const weights = (card: Card) => {
      const parameter = card.parameter;
      if (parameter === undefined || !Number.isInteger(parameter) || parameter < -0x80000000 || parameter > 0xffffffff) {
        this.fail('invalid native sum contribution');
      }
      return sourceSelectionSum({ cards: [card] } as unknown as NativePrompt, [0]);
    };
    const min = mode ? 0 : p.min ?? 0;
    const max = Math.min(cards.length, mode ? cards.length : sourceSelectionMax(native) ?? cards.length);
    const fixed = mandatory.map(weights);
    const candidates = cards.map((card, index) => ({
      index, weights: weights(card), score: this.scoreFusionMaterial(this.detail(card), this.activeSourceCode(), []),
    }));
    type Totals = { first: number; second: number; minimum: number; smallest: number };
    const add = (sum: Totals, [first, second]: [number, number]): Totals => {
      const low = Math.min(first, second);
      return {
        first: sum.first + first, second: sum.second + second,
        minimum: sum.minimum + low, smallest: Math.min(sum.smallest, low),
      };
    };
    const initial = fixed.reduce(add, { first: 0, second: 0, minimum: 0, smallest: Infinity });

    // Both source sum columns must stay aligned with the native candidate order.
    const visited = new Map<string, number>();
    let best: { indices: number[]; score: number } | undefined;
    const walk = (start: number, sum: Totals, indices: number[], score: number) => {
      if (mode ? sum.minimum - sum.smallest >= target : Math.min(sum.first, sum.second) > target) return;
      const enough = mode ? Math.max(sum.first, sum.second) >= target : sum.first === target || sum.second === target;
      if (enough && (indices.length >= Math.max(1, min) || (!indices.length && mandatory.length))) {
        if (!best || indices.length < best.indices.length ||
            (indices.length === best.indices.length && score > best.score)) best = { indices, score };
        return;
      }
      if (indices.length >= (best?.indices.length ?? max) || indices.length + cards.length - start < min) return;
      const key = `${start}:${indices.length}:${sum.first}:${sum.second}${mode ? `:${sum.minimum}:${sum.smallest}` : ''}`;
      if ((visited.get(key) ?? -Infinity) >= score) return;
      visited.set(key, score);
      for (let i = start; i < candidates.length; i++) {
        const candidate = candidates[i];
        walk(i + 1, add(sum, candidate.weights), [...indices, candidate.index], score + candidate.score);
      }
    };
    walk(0, initial, [], 0);
    if (best && sourceFieldSendable(native, best.indices)) {
      return this.emit({ indices: best.indices }, 'select a legal native sum group');
    }
    if (p.cancelable) return this.emit({ cancel: true }, 'no legal sum group');
    return this.fail('no native material group satisfies selectSum');
  }

  private selectTributes(): Decision {
    const p = this.p;
    const cards = p.cards ?? [];
    const min = p.min ?? 1;
    const max = Math.min(p.max ?? cards.length, cards.length);
    const groups = Array.from({ length: max + 1 }, () => new Map<number, { indices: number[]; score: number }>());
    groups[0].set(0, { indices: [], score: 0 });
    const source = this.activeSourceCode();
    for (const [index, card] of cards.entries()) {
      const c = this.detail(card);
      const value = c.controller === 0 && c.location === MZ
        ? this.scoreFusionMaterial(c, source, [])
        : this.scoreCardSelection(c, source, 500, [], false);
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
    if (indices && sourceFieldSendable(p as unknown as NativePrompt, indices)) {
      return this.emit({ indices }, 'release a legal native tribute group');
    }
    if (p.cancelable) return this.emit({ cancel: true }, 'no legal tribute group');
    return this.fail('no native release group meets the tribute requirement');
  }

  private announcement(): Decision {
    const cards = this.p.announceCards ?? [];
    if (!cards.length) this.fail('empty announceCards');
    const chosen = cards[0];
    return this.emit({ value: chosen.code }, `announce ${chosen.code}`, artworkCode(chosen.code));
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
        const frame = this.utilityFrame();
        const order = ranked(group, c => p.opcode === 25 ? this.scoreDracotailSearch(c.code) : this.scoreChainActivate(c, 0, frame)).map(x => x.index);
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

export class DracotailPilot {
  private readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    return new Engine(view, state, this.memory, this.deck).answer();
  }

  status() {
    return {
      program: 'dracotail' as const,
      decisions: this.memory.trace.length,
      turn: this.memory.turn,
      trace: this.memory.trace.slice(-32),
    };
  }
}
