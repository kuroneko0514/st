import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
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
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { pointsTo } from './MalissInteractionPolicy.ts';
// @ts-ignore Native Node execution requires .ts extensions and the root tsconfig omits allowImportingTsExtensions.
import { sourceFieldSendable, sourceSelectionSum } from '../SourceSelection.ts';
import type { NativePrompt } from '../NativeDuelClient';
import { solveSelectSum as selectNativeSum } from './SharedPilotGuardrails.ts';

export const SE = {
  // Core Snake-Eye & Sinful Spoils
  ash: 9674034,                // 蛇眼梣树灵 (Lv1 FIRE Pyro)
  poplar: 90241276,            // 蛇眼炎磷 (Lv1 FIRE Pyro)
  oak: 45663742,               // 蛇眼橡树灵 (Lv1 FIRE Pyro)
  birch: 12058741,             // 蛇眼桦树灵 (Lv1 FIRE Pyro)
  flamberge: 48452496,         // 蛇眼炎龙 (Lv8 FIRE Dragon)
  diabellstar: 72270339,       // 黑魔女 迪亚贝尔斯塔尔 (Lv7 DARK Spellcaster)
  diabellze: 27260347,         // 蛇眼大炎魔 (Lv8 FIRE Illusion)
  wanted: 80845034,            // “罪宝狩猎之恶魔” (Quick-Play Spell)
  oss: 89023486,               // 原罪宝-蛇眼 (Normal Spell)
  temple: 53639887,            // 蛇眼神殿 (Field Spell)
  dramatic: 26700718,          // 蛇眼追赶剧 (Quick-Play Spell)
  subversion: 24081957,        // 叛逆之罪宝-蛇眼 (Normal Spell)
  silvera: 38511382,           // 背叛之罪宝-森厄狼 (Normal Trap)
  bonfire: 85106525,           // 篝火 (Normal Spell)
  souls: 97631303,             // 魔术师双魂 (Lv1 DARK Spellcaster)

  // Fire King Axis
  ponix: 90681088,             // 真炎王 凤凰不死鸟 (Lv1 FIRE Winged Beast)
  garunix: 66431519,           // 圣炎王 大鹏不死鸟 (Lv8 FIRE Winged Beast)
  kirin: 2526224,              // 炎王神兽 麒麟 (Lv8 FIRE Beast)
  arvata: 18621798,            // 炎王兽 甘尼许 (Lv4 FIRE Beast-Warrior)
  island: 57554544,            // 炎王的孤岛 (Field Spell)
  sanctuary: 65305978,         // 炎王的圣域 (Continuous Spell)
  skyBurn: 91703676,           // 炎王神天烧 (Quick-Play Spell)
  eternity: 64182380,          // 炎王神 大鹏不死鸟·永炎 (Rank 8 FIRE Pyro Xyz)

  // Fiendsmith Axis
  engraver: 60764609,          // 刻印群魔的刻魔锻冶师 (Lv6 LIGHT Fiend)
  lacrimaCrimson: 28803166,    // 红泪之魔 落泪 (Lv4 LIGHT Fiend)
  lurrie: 97651498,            // 魔轰神 路里 (Lv1 LIGHT Fiend)
  tract: 98567237,             // 刻魔的咏圣 (Normal Spell)
  requiem: 2463794,            // 刻魔的镇魂棺 (Link-1 LIGHT Fiend)
  sequence: 49867899,          // 刻魔的大圣棺 (Link-2 LIGHT Fiend)
  lacrimaFusion: 46640168,     // 刻魔 落泪之日 (Lv6 LIGHT Fiend Fusion)
  desirae: 82135803,           // 刻魔 震怒之日 (Lv9 LIGHT Fiend Fusion)
  closedHeaven: 71818935,      // 闭锁天之月 (Link-2 LIGHT Fiend)
  beatrice: 27552504,          // 永远的淑女 贝阿特丽切 (Rank 6 LIGHT Fairy)
  highCaesar: 79559912,        // DDD 怒涛大王 决策凯撒 (Rank 6 DARK Fiend)

  // Azamina & White Forest Axis
  deception: 66328392,         // 罪宝的欺骗 (Continuous Spell)
  hallowed: 94845588,          // 神圣蓟花 (Normal Spell)
  muRcielago: 73391962,        // 告死圣徒 濡血蝠鬼 (Lv6 DARK Illusion Fusion)
  iliasilvia: 46396218,        // 背信圣徒 森厄狼母 (Lv6 DARK Illusion Fusion)
  elzette: 61980241,           // 白森林的莉泽特 (Lv2 LIGHT Spellcaster)
  elzetteAza: 38648860,        // 白森林的圣徒 莉泽特 (Lv2 LIGHT Illusion)

  // Extra Deck Link & Generic Staples
  linkuriboh: 41999284,        // 连接栗子球 (Link-1 DARK Cyberse)
  ipMasq: 65741786,            // I:P百变莱娜 (Link-2 DARK Cyberse)
  spLittleKnight: 29301450,    // S:P小夜骑士 (Link-2 DARK Warrior)
  pitknight: 47759571,         // 维修区骑士·阿莉 (Link-2 FIRE Cyberse)
  hiita: 48815792,             // 灼热之火灵使 希塔 (Link-2 FIRE Spellcaster)
  dharc: 8264361,              // 暗影之暗灵使 达克 (Link-2 DARK Spellcaster)
  phoenix: 2857636,            // 梦幻崩影·凤凰 (Link-2 FIRE Fiend)
  sunlightWolf: 87871125,      // 转生炎兽 日光狼 (Link-2 FIRE Cyberse)
  promethean: 2772337,         // 赐炎之咎姬 (Link-3 FIRE Fiend)
  selene: 45819647,            // 神圣魔皇后 塞勒涅 (Link-3 LIGHT Spellcaster)
  heatsoul: 61245672,          // 解码语者·炽热之魂 (Link-3 FIRE Cyberse)
  apollousa: 4280258,          // 召命之神弓-阿波罗萨 (Link-4 WIND Fairy)
  ragingPhoenix: 57134592,     // 转生炎兽 烈火凤凰 (Link-4 FIRE Cyberse)
  amblowhale: 20665527,        // 登陆群舰 游走巨鲸 (Link-4 FIRE Machine)
  zealantis: 45112597,         // 世海龙 西兰提斯 (Link-4 WATER Sea Serpent)
  accesscode: 86066372,        // 访问码语者 (Link-4 DARK Cyberse)
  abao: 4731783,               // 无光之影 阿-宝·阿·库 (Link-4 DARK Fiend)
  goddess: 98127546,           // 闭锁世界的冥神 (Link-5 LIGHT Fiend)
  nightingale: 48608796,       // 抒情歌鸲-聚集夜莺 (Rank 1 WIND Winged Beast)

  // Handtraps & Spells/Traps
  ashBlossom: 14558127,        // 灰流丽
  maxx: 23434538,              // 增殖的G
  veiler: 97268402,            // 效果遮蒙者
  imperm: 10045474,            // 无限泡影
  nibiru: 27204311,            // 原始生命态 尼比鲁
  belle: 73642296,             // 屋敷童
  droll: 94145021,             // 小丑与锁鸟
  fuwalos: 42141493,           // 欢聚友伴·茸茸长尾山雀
  called: 24224830,            // 墓穴的指名者
  crossout: 65681983,          // 抹杀之指名者
  talents: 25311006,           // 三战之才
  prosperity: 84211599,        // 金满而谦虚之壶
  smallWorld: 89558743,        // 小世界现象
  redReboot: 23002292,         // 红色重启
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
const TYPE_FUSION = 0x40;
const TYPE_SYNCHRO = 0x2000;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;
const TYPE_TOKEN = 0x4000;

const ATTR_FIRE = 0x04;
const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;
const RACE_FIEND = 0x8;
const RACE_PYRO = 0x20000;

const PHASE_MAIN1 = 0x04;
const PHASE_BATTLE_START = 0x08;
const PHASE_BATTLE_STEP = 0x10;
const PHASE_DAMAGE = 0x20;
const PHASE_BATTLE = 0x80;
const BATTLE_PHASES = PHASE_BATTLE_START | PHASE_BATTLE_STEP | PHASE_DAMAGE | 0x40 | PHASE_BATTLE;
const PHASE_MAIN2 = 0x100;
const PHASE_END = 0x200;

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
const HINT_SELECTMSG_XMATERIAL = 513;
const HINT_SELECTMSG_FACEUP = 514;
const HINT_SELECTMSG_EQUIP = 518;
const HINT_SELECTMSG_TOFIELD = 527;
const HINT_SELECTMSG_LMATERIAL = 533;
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
  direct?: boolean;
  linkMarker?: number;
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

const integer = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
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
const isExtraMonster = (c: Card) => (typeOf(c) & (TYPE_FUSION | TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0;
const isFire = (c: Card) => (attrOf(c) & ATTR_FIRE) !== 0;
const isLightFiend = (c: Card) => isMonster(c) && (attrOf(c) & ATTR_LIGHT) !== 0 && (raceOf(c) & RACE_FIEND) !== 0;
const isLv1Fire = (c: Card) => isMonster(c) && isFire(c) && lvOf(c) === 1 && !isExtraMonster(c);
const isSnakeEyeCode = (code: number) =>
  code === SE.ash || code === SE.poplar || code === SE.oak || code === SE.birch ||
  code === SE.flamberge || code === SE.diabellze || code === SE.temple || code === SE.dramatic ||
  code === SE.oss || code === SE.subversion;
const isFireKingMonster = (code: number) =>
  code === SE.ponix || code === SE.garunix || code === SE.kirin || code === SE.arvata || code === SE.eternity;
const isFiendsmithCode = (code: number) =>
  code === SE.engraver || code === SE.lacrimaCrimson || code === SE.tract ||
  code === SE.requiem || code === SE.sequence || code === SE.lacrimaFusion || code === SE.desirae;
const isAzaminaCode = (code: number) =>
  code === SE.deception || code === SE.hallowed || code === SE.muRcielago || code === SE.iliasilvia;
const isBossNegate = (code: number) =>
  code === SE.apollousa || code === SE.iliasilvia || code === SE.desirae ||
  code === SE.highCaesar || code === SE.arvata;
const isProtectedBoss = (code: number) =>
  isBossNegate(code) || code === SE.ragingPhoenix || code === SE.accesscode ||
  code === SE.amblowhale || code === SE.goddess || code === SE.abao || code === SE.eternity;
const printedMonsters = new Set<number>([
  SE.ash, SE.poplar, SE.oak, SE.birch, SE.flamberge, SE.diabellstar, SE.diabellze, SE.souls,
  SE.ponix, SE.garunix, SE.kirin, SE.arvata, SE.engraver, SE.lacrimaCrimson, SE.lurrie,
  SE.elzette, SE.elzetteAza, SE.ipMasq, SE.spLittleKnight, SE.ashBlossom, SE.maxx,
  SE.veiler, SE.nibiru, SE.belle, SE.droll, SE.fuwalos,
]);
const placingEffects = new Set<number>([SE.poplar, SE.flamberge, SE.temple, SE.dramatic, SE.subversion]);
const choiceDescription = (choice: Choice) => choice.descriptionId ?? choice.card?.description ?? 0;
const effectIndex = (code: number, description: number) =>
  description >= 0 && description < 16 ? description :
    Math.floor(description / 16) === code ? description % 16 : -1;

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
  turn = -1;
  processed = 0;
  chain: ChainEntry[] = [];
  resolvingIndex = 0;
  pendingChainIndex = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  lastAttacker: Card | null = null;
  usedThisTurn = new Set<string>();
  negatedChains = new Set<number>();
  oppSpecialSummons = 0;
  ownSpecialSummons = 0;
  ownSummonLockedFire = false;
  oppEffectsThisTurn = new Set<string>();
  oppGraveyardSeen = new Set<number>();
  placedMonsters = new Set<string>();
  pendingContext = '';
  enemyTaxes = new Map<number, number>();
  ownTax = false;
  drawLocked = false;
  directAttackLocked = false;
  damageHalved = false;
  impermColumns = new Set<number>();
  attacked = new Set<string>();
  calledTarget?: { code: number; instance?: PublicTarget };
  skyBurnPairs?: number;
  spFirstTarget?: string;

  resetTurn(turn: number) {
    if (this.turn === turn) return;
    this.turn = turn;
    this.usedThisTurn.clear();
    this.enemyTaxes.clear();
    this.ownTax = this.drawLocked = this.directAttackLocked = this.damageHalved = false;
    this.impermColumns.clear();
    this.attacked.clear();
    this.calledTarget = undefined;
    this.skyBurnPairs = undefined;
    this.spFirstTarget = undefined;
    this.negatedChains.clear();
    this.oppSpecialSummons = 0;
    this.ownSpecialSummons = 0;
    this.ownSummonLockedFire = false;
    this.oppEffectsThisTurn.clear();
    this.chain = [];
    this.resolvingIndex = this.pendingChainIndex = 0;
    this.lastActionCode = 0;
    this.lastActionDesc = 0;
    this.lastAttacker = null;
    this.pendingContext = '';
  }

  ingest(messages: readonly Message[], currentTurn: number) {
    const turns = messages.slice(this.processed).filter(m => m.opcode === 40).length;
    let turn = currentTurn - turns;
    if (!turns) this.resetTurn(turn);
    for (let i = this.processed; i < messages.length; i++) {
      const msg = messages[i];
      if (!msg?.raw) continue;
      const bytes = parseHexBytes(msg.raw);
      if (msg.opcode === 40) {
        this.resetTurn(++turn);
      } else if (msg.opcode === 50 && bytes.length >= 17) {
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const previous = `${bytes[5]}:${bytes[6]}:${bytes[7]}:${code}`;
        if (this.attacked.delete(previous) && bytes[10] === MZ)
          this.attacked.add(`${bytes[9]}:${bytes[10]}:${bytes[11]}:${code}`);
        const wasPlaced = this.placedMonsters.delete(previous);
        if (bytes[10] === SZ && (bytes[6] === MZ || wasPlaced || placingEffects.has(this.activeChain()?.code ?? 0))) {
          this.placedMonsters.add(`${bytes[9]}:${bytes[10]}:${bytes[11]}:${code}`);
        }
      } else if (msg.opcode === 62) {
        // MSG_SPSUMMONING
        const ctrl = bytes[5];
        if (ctrl === 1) this.oppSpecialSummons++;
        else if (ctrl === 0) this.ownSpecialSummons++;
      } else if (msg.opcode === 2 && bytes.length >= 7 && bytes[1] === 11) {
        const link = this.chain.find(c => c.index === this.resolvingIndex);
        const col = link?.sequence ?? -1;
        if (link?.code === SE.imperm && link.controller === 1 && link.location === SZ &&
            !link.negated && col >= 0 && col < 5 && readU32(bytes, 3) === 1 << (8 + col))
          this.impermColumns.add(4 - col);
      } else if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const link = this.chain.find(entry => entry.index === (this.pendingChainIndex || this.resolvingIndex));
        if (link) {
          const targets = link.targets ??= [];
          for (let offset = 2; offset < bytes.length; offset += 4) {
            const [controller, location, sequence] = bytes.subarray(offset, offset + 3);
            if (!targets.some(t => t.controller === controller && t.location === location && t.sequence === sequence))
              targets.push({ controller, location, sequence });
          }
        }
      } else if (msg.opcode === 70 && bytes.length >= 17) {
        // MSG_CHAINING: [0]=70, [1..4]=code, [5]=pcc, [6]=pcl, [7]=pcs, [8]=subs, [9]=cc, [10]=cl, [11]=cs, [12..15]=desc, [16]=ct
        const code = artworkCode(readU32(bytes, 1) & 0x7fffffff);
        const controller = bytes[9];
        const location = bytes[6] || bytes[10];
        const sequence = bytes[7];
        const desc = artworkDescription(readU32(bytes, 12));
        const index = bytes[16] || this.chain.length + 1;
        this.pendingChainIndex = index;
        this.chain.push({ index, code, controller, location, sequence, description: desc });
        if (controller === 0) {
          this.usedThisTurn.add(`${code}:${location}:${desc}`);
          this.usedThisTurn.add(`${code}:${location}`);
        } else {
          this.oppEffectsThisTurn.add(`${code}:${location}:${desc}`);
        }
      } else if (msg.opcode === 71) {
        this.pendingChainIndex = 0;
      } else if (msg.opcode === 72 && bytes.length >= 2) {
        this.pendingChainIndex = 0;
        // MSG_CHAIN_SOLVING
        this.resolvingIndex = bytes[1];
      } else if (msg.opcode === 73) {
        const link = this.chain.find(c => c.index === bytes[1]);
        if (link) link.resolved = true;
        if (link && !link.negated) {
          if (isDrawTax(link.code)) {
            if (link.controller === 0) this.ownTax = true;
            else this.enemyTaxes.set(link.code, (this.enemyTaxes.get(link.code) ?? 0) + 1);
          }
          if (link.code === SE.droll) this.drawLocked = true;
          if (link.controller === 0 && link.code === SE.spLittleKnight && effectIndex(link.code, link.description) === 0)
            this.directAttackLocked = true;
          if (link.controller === 0 && link.code === SE.prosperity) this.damageHalved = true;
        }
        this.resolvingIndex = 0;
      } else if (msg.opcode === 74) {
        // MSG_CHAIN_END
        this.chain = [];
        this.resolvingIndex = this.pendingChainIndex = 0;
        this.negatedChains.clear();
        this.pendingContext = '';
        this.calledTarget = undefined;
        this.skyBurnPairs = undefined;
        this.spFirstTarget = undefined;
      } else if ((msg.opcode === 75 || msg.opcode === 76) && bytes.length >= 2) {
        // MSG_CHAIN_NEGATED / MSG_CHAIN_DISABLED
        const idx = bytes[1];
        this.negatedChains.add(idx);
        const entry = this.chain.find(c => c.index === idx);
        if (entry) entry.negated = true;
      } else if (msg.opcode === 110 && bytes.length >= 9) {
        if (bytes[1] === 0 && this.lastAttacker?.sequence === bytes[3]) this.attacked.add(cardKey(this.lastAttacker));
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
      (c.code === SE.ashBlossom || c.code === SE.veiler || c.code === SE.imperm ||
       c.code === SE.belle || c.code === SE.called || c.code === SE.crossout ||
       c.code === SE.apollousa || c.code === SE.iliasilvia || c.code === SE.desirae ||
       c.code === SE.highCaesar || c.code === SE.arvata || c.code === SE.redReboot)
    );
  }
}

export class SnakeEyePilot {
  private readonly deck: { main: number[]; extra: number[] };
  private readonly mem = new Memory();
  private readonly hasFireKing: boolean;
  private readonly hasFiendsmith: boolean;
  private readonly hasAzamina: boolean;
  private readonly hasSouls: boolean;
  private readonly hasDesirae: boolean;

  constructor(deck: { main: number[]; extra: number[] }) {
    const normalized = artworkDeck(deck);
    this.deck = { main: [...normalized.main], extra: [...normalized.extra] };
    const all = new Set([...this.deck.main, ...this.deck.extra]);
    this.hasFireKing = all.has(SE.ponix) || all.has(SE.garunix) || all.has(SE.kirin) || all.has(SE.island);
    this.hasFiendsmith = all.has(SE.engraver) || all.has(SE.requiem) || all.has(SE.sequence);
    this.hasAzamina = all.has(SE.deception) || all.has(SE.hallowed) || all.has(SE.iliasilvia);
    this.hasSouls = all.has(SE.souls);
    this.hasDesirae = all.has(SE.desirae);
  }

  status() {
    return {
      program: 'snakeeye',
      axes: {
        fireKing: this.hasFireKing,
        fiendsmith: this.hasFiendsmith,
        azamina: this.hasAzamina,
        souls: this.hasSouls,
      },
    };
  }

  answer(rawState: State, rawMessages: readonly Message[] = []): Decision | null {
    const state = artworkView(rawState) as State;
    const messages = artworkMessages(rawMessages) as Message[];
    this.mem.ingest(messages, state.turn);
    const prompt = state.prompt;
    if (!prompt) return null;
    if (prompt.retry) throw new Error('SnakeEyePilot received a native RETRY');
    if (state.turnPlayer !== 0 || !(state.phase & BATTLE_PHASES)) this.mem.lastAttacker = null;

    switch (prompt.opcode) {
      case MSG_SELECT_IDLECMD:
        return this.decideIdle(state, prompt);
      case MSG_SELECT_BATTLECMD:
        return this.decideBattle(state, prompt);
      case MSG_SELECT_CHAIN:
        return this.decideChain(state, prompt);
      case MSG_SELECT_CARD:
      case MSG_SELECT_TRIBUTE:
        return this.decideSelectCard(state, prompt);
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
    return found ? { ...found, ...c, attack: found.attack ?? c.attack, baseAttack: found.baseAttack ?? c.baseAttack, defense: found.defense ?? c.defense, position: found.position ?? c.position, type: found.type ?? c.type, level: found.level ?? c.level, rank: found.rank ?? c.rank, link: found.link ?? c.link, attribute: found.attribute ?? c.attribute, race: found.race ?? c.race, disabled: found.disabled ?? c.disabled, materials: found.materials ?? c.materials, overlay: found.overlay ?? c.overlay } : c;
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

  private hasInExtra(state: State, code: number): boolean {
    return this.ownExtra(state).some(c => c.code === code);
  }

  private hasInGy(state: State, code: number): boolean {
    return state.cards.some(c => c.controller === 0 && c.location === GY && c.code === code);
  }

  private ownMonstersInSz(state: State): Card[] {
    return this.ownSz(state).filter(c => this.isPlacedMonster(c));
  }

  private isPlacedMonster(c: Card): boolean {
    if (c.location !== SZ || !isFaceUp(c)) return false;
    return isMonster(c) || printedMonsters.has(c.code) || this.deck.extra.includes(c.code) ||
      this.mem.placedMonsters.has(cardKey(c));
  }

  private countDeckRemaining(state: State, code: number): number {
    const inDeckInit = this.deck.main.filter(c => c === code).length;
    const seen = state.cards.filter(c => c.controller === 0 && c.code === code && c.location !== DECK).length;
    return Math.max(0, inDeckInit - seen);
  }

  private hasPrometheanFireLock(state: State): boolean {
    return this.ownMz(state).some(c => c.code === SE.promethean && isFaceUp(c) && !c.disabled);
  }

  private canAttackThisTurn(state: State): boolean {
    return state.turn > 1 && state.turnPlayer === 0 && state.phase < PHASE_MAIN2;
  }

  private battlePlan(state: State, attackers: Card[] = this.ownMz(state)
    .filter(c => isFaceUp(c) && !isDefense(c) && !this.mem.attacked.has(cardKey(c))),
  first?: { attacker: Card; targets: readonly Card[] }) {
    const foes = this.oppMz(state).sort((a, b) =>
      (isDefense(b) ? defOf(b) : atkOf(b)) - (isDefense(a) ? defOf(a) : atkOf(a)));
    type Plan = { damage: number; cleared: number; target?: Card; attacker?: Card };
    const cached = new Map<string, Plan>();
    const walk = (available: number, remaining: number, initial = false): Plan => {
      if (!remaining) {
        const direct = !this.mem.directAttackLocked;
        const attacks = attackers.filter((_, i) => available & (1 << i));
        return { cleared: 0, damage: direct ? attacks.reduce((sum, c) => sum + atkOf(c), 0) : 0,
          attacker: direct ? attacks.sort((a, b) => atkOf(b) - atkOf(a))[0] : undefined };
      }
      const key = `${available}:${remaining}`;
      const saved = cached.get(key);
      if (!initial && saved) return saved;
      let best: Plan = { cleared: 0, damage: 0 };
      for (const [j, target] of foes.entries()) {
        if (!(remaining & (1 << j)) || !isFaceUp(target) || initial && first &&
            !first.targets.some(c => cardKey(c) === cardKey(target))) continue;
        const defending = isDefense(target), power = defending ? defOf(target) : atkOf(target);
        for (const [i, attacker] of attackers.entries()) {
          if (!(available & (1 << i)) || initial && first && cardKey(attacker) !== cardKey(first.attacker) ||
              atkOf(attacker) <= power || this.battleValue(state, attacker, target) <= 0) continue;
          const rest = walk(available ^ (1 << i), remaining ^ (1 << j));
          const damage = rest.damage + (defending ? 0 : atkOf(attacker) - power);
          const clears = rest.cleared + 1;
          const lethal = this.mem.damageHalved ? state.lp[1] * 2 : state.lp[1];
          const wins = damage >= lethal, bestWins = best.damage >= lethal;
          if (wins && !bestWins || wins === bestWins &&
              (clears > best.cleared || clears === best.cleared && damage > best.damage))
            best = { attacker, target, damage, cleared: clears };
        }
      }
      if (!initial) cached.set(key, best);
      return best;
    };
    const result = walk((1 << attackers.length) - 1, (1 << foes.length) - 1, !!first);
    return { ...result, damage: this.mem.damageHalved ? Math.floor(result.damage / 2) : result.damage };
  }

  private estimateOwnDamage(state: State): number {
    return this.battlePlan(state).damage;
  }

  private battleValue(state: State, attacker: Card, defender: Card): number {
    if (defender.code === 47172959 && isFaceUp(defender) && !defender.disabled && !((defender.status ?? 0) & 1)) return -1;
    return publicBattleAttackValue({ ...attacker, attack: atkOf(attacker) }, defender, { cards: state.cards });
  }

  private summonTax(...origins: number[]): number {
    if (this.mem.drawLocked) return 0;
    const taxes = this.mem.enemyTaxes;
    return (taxes.get(SE.maxx) ?? 0) +
      (origins.includes(HAND) ? taxes.get(DRAW_HAND_TRAPS.purulia) ?? 0 : 0) +
      (origins.some(x => x === DECK || x === EXTRA) ? taxes.get(SE.fuwalos) ?? 0 : 0) +
      (origins.some(x => x === GY || x === BANISHED) ? taxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0 : 0);
  }

  private taxAdjusted(state: State, value: number, draws: number, payoff = false): number {
    if (value <= 0 || !draws) return value;
    const established = this.ownMz(state).some(c => !c.disabled &&
      (isBossNegate(c.code) || c.code === SE.spLittleKnight || c.code === SE.flamberge && this.ownMonstersInSz(state).length));
    return established || !payoff && draws >= 2 ? -150 : value - draws * (payoff ? 115 : 280);
  }

  private eternityReviveValue(c: Card): number {
    if ((!isFireKingMonster(c.code) && !hasSet(c, 0x81)) || c.code === SE.eternity) return -200;
    const fresh = !this.mem.usedThisTurn.has(`${c.code}:${MZ}`);
    if (c.code === SE.arvata && fresh) return 1050;
    if (c.code === SE.ponix && fresh) return 990;
    if (c.code === SE.garunix || c.code === SE.kirin) return 800 + atkOf(c) / 30;
    return 600 + atkOf(c) / 35;
  }

  private eternityScore(state: State, effect: number): number {
    if (effect === 0) return this.eternityWipe(state) >= 40 ? 925 : -180;
    if (effect === 1) return this.oppSz(state).length ? 920 : -180;
    if (effect !== 2 || this.ownMz(state).filter(c => c.sequence < 5).length >= 5) return -180;
    const value = Math.max(-180, ...this.ownGy(state).map(c => this.eternityReviveValue(c)));
    return value > 0 ? this.taxAdjusted(state, value, this.summonTax(GY), value >= 950) : -180;
  }

  private flambergeGraveScore(state: State): number {
    const pool = this.ownGy(state).filter(isLv1Fire);
    if (pool.length < 2 || this.ownMz(state).filter(c => c.sequence < 5).length > 3) return -180;
    return this.taxAdjusted(state, 985, this.summonTax(GY), pool.some(c => c.code === SE.ash || c.code === SE.oak));
  }

  private fireKingPopValue(c: Card): number {
    if (isProtectedBoss(c.code) || c.code === SE.spLittleKnight || c.code === SE.ipMasq) return -150;
    if ([SE.kirin, SE.garunix, SE.ponix].some(id => id === c.code) && !this.mem.usedThisTurn.has(`${c.code}:${GY}`))
      return 65 - atkOf(c) / 100;
    return -30 - atkOf(c) / 65;
  }

  private skyBurnMates(state: State): Card[] {
    const enemy = [...this.oppMz(state), ...this.oppSz(state)].map(c =>
      publicFieldRemovalValue(this.toPublicCard(c), undefined, { mode: 'destroy' })).sort((a, b) => b - a);
    return this.ownMz(state).filter(c => isFaceUp(c) && (isFireKingMonster(c.code) || hasSet(c, 0x81)))
      .sort((a, b) => this.fireKingPopValue(b) - this.fireKingPopValue(a))
      .filter((c, i) => (enemy[i] ?? 0) >= 35 && enemy[i] + this.fireKingPopValue(c) >= 65);
  }

  private eternityWipe(state: State, beforeXyz = false): number {
    const opposing = this.oppMz(state).reduce((sum, c) => sum + Math.max(0,
      publicFieldRemovalValue(this.toPublicCard(c), undefined, { mode: 'destroy', targeted: false })), 0);
    const own = this.ownMz(state);
    const materials = beforeXyz ? own.filter(c => lvOf(c) === 8 && isFireKingMonster(c.code) && isFaceUp(c))
      .sort((a, b) => atkOf(a) - atkOf(b)).slice(0, 2) : [];
    if (beforeXyz && (materials.length < 2 || !this.hasInExtra(state, SE.eternity))) return -Infinity;
    return opposing + own.filter(c => c.code !== SE.eternity && !materials.includes(c))
      .reduce((sum, c) => sum + this.fireKingPopValue(c), 0);
  }

  private dramaticReviveTargets(state: State): Card[] {
    const preserveIP = state.turnPlayer === 0 && this.hasOnField(state, SE.flamberge);
    return this.ownMonstersInSz(state).filter(c => isFaceUp(c) && (!preserveIP || c.code !== SE.ipMasq));
  }

  private beatriceHasFollowup(state: State): boolean {
    const available = (code: number) => this.countDeckRemaining(state, code) > 0;
    return available(SE.engraver) && (this.hasOnField(state, SE.lacrimaFusion) || this.ownGy(state).some(isLightFiend)) ||
      available(SE.ash) && (this.hasOnField(state, SE.oak) || this.hasInHand(state, SE.oak) || this.hasOnField(state, SE.promethean)) ||
      available(SE.flamberge) && this.hasOnField(state, SE.promethean) ||
      available(SE.lacrimaCrimson) && this.hasInGy(state, SE.sequence) ||
      available(SE.oss) && this.ownGy(state).some(c => isLv1Fire(c));
  }

  private snakeStarter(state: State): boolean {
    return [...this.ownHand(state), ...this.ownMz(state)].some(c => {
      if (c.disabled) return false;
      if (c.code === SE.oss) return this.ownMz(state).some(x => !isProtectedBoss(x.code));
      if (c.location === HAND) return [SE.ash, SE.poplar, SE.diabellstar, SE.wanted, SE.bonfire].some(id => id === c.code);
      return (c.code === SE.ash || c.code === SE.oak || c.code === SE.poplar) &&
        !this.mem.usedThisTurn.has(`${c.code}:${MZ}`);
    });
  }

  private calledTarget(state: State, card: Card) {
    const frame = this.buildUtilityFrame(state);
    const instance = calledRevivalTargetInstance(card, frame);
    if (instance) return { code: instance.code, instance };
    const top = this.mem.topOpponentChain();
    const code = drawInterruptionCounterTarget(card, frame) ?? calledEffectTarget(card, frame) ??
      (top && [SE.ashBlossom, SE.maxx, SE.droll, SE.belle, SE.fuwalos, DRAW_HAND_TRAPS.purulia, DRAW_HAND_TRAPS.nyalus]
        .some(id => id === top.code) && this.oppGy(state).some(c => c.code === top.code) ? top.code : undefined);
    return code ? { code } : undefined;
  }

  private fireLinkGroup(state: State, raging: boolean) {
    const pool = this.ownMz(state).filter(c => isFaceUp(c) && (typeOf(c) & 0x20) && !isProtectedBoss(c.code));
    return planLinkMaterials<Card>(pool, {
      rating: 4, min: 2,
      eligible: c => !raging || !!((c.attribute ?? 0) & ATTR_FIRE),
      group: cards => hasLinkSummonZone(state.cards, cards),
    }, c => (c.code === SE.promethean ? 150 : 0) + (c.code === SE.flamberge ? 80 : 0) - atkOf(c) / 60);
  }

  private zealantisDestroyValue(state: State): boolean {
    const links = state.cards.filter(c => c.location === MZ && isFaceUp(c) && (typeOf(c) & TYPE_LINK));
    const hasCoLink = links.some(c => links.some(other => pointsTo(c, other) && pointsTo(other, c)));
    return hasCoLink && [...this.oppMz(state), ...this.oppSz(state)]
      .some(c => publicFieldRemovalValue(this.toPublicCard(c), undefined, { mode: 'destroy', targeted: false }) > 0);
  }

  private phoenixLoopBody(state: State) {
    return this.ownMz(state).filter(c => isFaceUp(c) && !c.disabled && isFire(c) && atkOf(c) > 0 &&
      !(typeOf(c) & 0x4000) && !isProtectedBoss(c.code))
      .sort((a, b) => atkOf(b) - atkOf(a))[0];
  }

  private prometheanGraveScore(state: State) {
    if (!this.phoenixLoopBody(state) || !this.oppMz(state).some(c => publicMonsterTargetable(this.toPublicCard(c)))) return -200;
    if (state.turnPlayer === 1) return 900;
    return this.canAttackThisTurn(state) && (this.hasInGy(state, SE.ragingPhoenix) ||
      this.oppMz(state).some(c => publicFieldRemovalValue(this.toPublicCard(c)) >= 75)) ? 935 : -200;
  }

  private toPublicEffect(entry: ChainEntry): PublicEffect {
    return {
      card: entry.code,
      effect: effectIndex(entry.code, entry.description),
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

  private oppEffectThreat(entry: ChainEntry): number {
    const pe = this.toPublicEffect(entry);
    const assessed = assessPublicEffect(pe);
    let score = assessed?.priority ?? 45;
    if (publicEffectClearsBoard(pe) || publicEffectClearsBackrow(pe)) score = Math.max(score, 95);
    if (publicEffectSpecialSummons(pe)) score = Math.max(score, 72);
    return score;
  }

  private isChainTarget(link: ChainEntry, card: Card): boolean {
    return !!link.targets?.some(t => t.controller === card.controller && t.location === card.location && t.sequence === card.sequence);
  }

  private littleKnightScore(state: State, effect: number): number {
    if (effect === 0) {
      const fieldTargets = [...this.oppMz(state), ...this.oppSz(state)];
      if (this.canAttackThisTurn(state) && this.estimateOwnDamage(state) >= state.lp[1]) return -200;
      if (!this.oppMz(state).length && this.canAttackThisTurn(state) && this.estimateOwnDamage(state) > 0 &&
          fieldTargets.every(c => publicFieldRemovalValue(this.toPublicCard(c), undefined, { mode: 'banish' }) < 80)) return -200;
      return this.oppGy(state).length > 0 || fieldTargets.some(c =>
        publicFieldRemovalValue(this.toPublicCard(c), undefined, { cards: state.cards, mode: 'banish', targeted: true }) > 0) ? 940 : -200;
    }
    const last = this.mem.chain.at(-1);
    if (effect === 1 && last?.controller === 1 && !last.negated && !last.resolved) {
      const own = this.ownMz(state).filter(c => isFaceUp(c) && publicMonsterTargetable(this.toPublicCard(c), { cards: state.cards }));
      const enemy = this.oppMz(state).filter(c => isFaceUp(c) && publicMonsterTargetable(this.toPublicCard(c), { cards: state.cards }));
      if (own.some(c => enemy.some(d => publicFieldRemovalValue(this.toPublicCard(d)) >= 55) ||
          this.isChainTarget(last, c) && (enemy.length > 0 || own.some(other =>
            other !== c && (!isProtectedBoss(other.code) || isProtectedBoss(c.code) || this.isChainTarget(last, other)))))) return 820;
    }
    return -220;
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

  // --- IDLE COMMAND (Main Phase 1 / Main Phase 2) ---

  private decideIdle(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    if (choices.length === 0) return { answer: { value: 7 }, reason: 'idle:empty' };

    const bpChoice = choices.find(c => c.value === 6);
    const epChoice = choices.find(c => c.value === 7);

    const oppMz = this.oppMz(state);
    const oppSz = this.oppSz(state);
    const ownMz = this.ownMz(state);
    const ownHand = this.ownHand(state);
    const inMain2 = state.phase === PHASE_MAIN2;
    const fireLocked = this.hasPrometheanFireLock(state);

    // Count existing endboard disruptions
    const hasAppo = this.hasOnField(state, SE.apollousa);
    const hasSilvia = this.hasOnField(state, SE.iliasilvia);
    const hasDesirae = this.hasOnField(state, SE.desirae);
    const hasCaesar = this.hasOnField(state, SE.highCaesar);
    const hasIp = this.hasOnField(state, SE.ipMasq) || this.ownMonstersInSz(state).some(c => c.code === SE.ipMasq);
    const hasFlamberge = this.hasOnField(state, SE.flamberge);
    const hasPrometheanGy = this.hasInGy(state, SE.promethean);

    // Lethal check before over-extending into Battle Phase
    if (bpChoice && this.canAttackThisTurn(state)) {
      if (this.estimateOwnDamage(state) >= state.lp[1]) {
        return { answer: { value: bpChoice.value }, reason: 'idle:battle-lethal' };
      }
    }

    const baseScore = (ch: Choice): number => {
      if (ch.value === 6 || ch.value === 7) return -1000;
      const actionType = ch.value & 0x7; // 0=summon, 1=spsummon, 2=reposition, 3=mset, 4=sset, 5=activate
      if (!ch.card) return -500;
      const card = this.detail(state, ch.card);
      const code = card.code;
      const loc = card.location;

      // 0: Normal Summon
      if (actionType === 0) {
        const guard = guardNormalSummon(code, lvOf(card));
        if (guard !== undefined) return guard;
        if (code === SE.ash) return 945;
        if (code === SE.ponix) return 935;
        if (code === SE.oak) return this.ownGy(state).some(c => isLv1Fire(c)) ? 890 : 620;
        if (code === SE.poplar) return this.mem.usedThisTurn.has(`${SE.poplar}:${MZ}`) ? 400 : 860;
        if (code === SE.lacrimaCrimson) return 910;
        if (code === SE.arvata) return 760;
        if (code === SE.birch) return 600;
        if (code === SE.lurrie) return 680;
        if (code === SE.souls) return 420;
        if (code === SE.elzette || code === SE.elzetteAza) return 560;
        return -250;
      }

      if (actionType === 5 && loc === SZ && this.mem.impermColumns.has(card.sequence)) return -240;
      if (actionType === 5 && code === SE.diabellze && loc === SZ && effectIndex(code, choiceDescription(ch)) === 1) {
        const room = ownMz.filter(c => c.sequence < 5).length < 5 && this.ownSz(state).filter(c => c.sequence < 5).length < 5;
        const target = this.ownGy(state).some(c => c.code !== code && isFire(c));
        return room && target ? this.taxAdjusted(state, 865, this.summonTax(SZ)) : -180;
      }
      // 1: Inherent Special Summon (Main or Extra Deck)
      if (actionType === 1) {
        // Main Deck inherent SS
        if (loc === HAND || loc === GY) {
          if (code === SE.diabellstar) return 890;
          if (code === SE.birch) return 740;
          if (code === SE.elzetteAza) return 830;
          if (code === SE.diabellze) return 640;
          return 500;
        }
        // Extra Deck Summons
        if (loc === EXTRA) {
          // Link-1 starters
          if (code === SE.requiem) {
            return 950;
          }
          if (code === SE.linkuriboh) {
            const hasPoplarOnField = ownMz.some(c => c.code === SE.poplar && isFaceUp(c));
            if (hasPoplarOnField) return 885;
            const nonBoss = ownMz.filter(c => !isProtectedBoss(c.code));
            const hasExtraOnBoard = nonBoss.some(c => isExtraMonster(c));
            // Make Linkuriboh as Extra Deck bridge for S:P Little Knight / Link climb when we have >= 2 monsters and no Extra monster yet
            if (!hasExtraOnBoard && nonBoss.length >= 2 && ownMz.some(c => lvOf(c) === 1 && !isExtraMonster(c))) {
              return 765;
            }
            if (ownMz.length >= 2 && ownMz.some(c => isLv1Fire(c)) && !this.hasInGy(state, SE.linkuriboh)) return 460;
            return -80;
          }
          // Fiendsmith Extra
          if (code === SE.sequence) {
            const hasFusionTarget = this.ownExtra(state).some(c => c.code === SE.lacrimaFusion || c.code === SE.desirae);
            if (!hasFusionTarget) return -200;
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code));
            if (expendable.length < 2) return -180;
            return 915;
          }
          if (code === SE.beatrice) {
            const haveSeStarted = this.hasOnField(state, SE.ash) || this.hasInGy(state, SE.ash) || hasFlamberge;
            return haveSeStarted ? 620 : 910;
          }
          if (code === SE.highCaesar) {
            if (hasCaesar) return -200;
            return 885;
          }
          if (code === SE.closedHeaven) {
            if (!this.ownExtra(state).some(c => c.code === SE.requiem)) return -300;
            if (this.mem.usedThisTurn.has(`${SE.requiem}:${MZ}`)) return -300;
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge && c.code !== SE.ipMasq);
            if (expendable.length < 2) return -250;
            return 740;
          }
          // Fire King Rank 8 Eternity
          if (code === SE.eternity) {
            if (oppMz.length >= 2 && !hasAppo) return 835;
            if (oppMz.length >= 1 && !this.canAttackThisTurn(state)) return 380;
            return -120;
          }
          // Promethean Princess
          if (code === SE.promethean) {
            if (this.hasOnField(state, SE.promethean)) return -300;
            if (this.mem.usedThisTurn.has(`${SE.promethean}:${MZ}`)) return -150;
            const hasFireGy = this.ownGy(state).some(c => isFire(c) && !isExtraMonster(c)) ||
                              this.ownGy(state).some(c => c.code === SE.flamberge || c.code === SE.garunix || c.code === SE.kirin);
            if (!hasFireGy) return -120;
            const nonBoss = ownMz.filter(c => !isBossNegate(c.code));
            if (nonBoss.length < 2) return -200;
            return 835;
          }
          // Link-2 climbers (also serve as Link-2 bridge into Promethean Princess when FIRE boss is in GY!)
          const canClimbPromethean = !this.hasOnField(state, SE.promethean) &&
            !this.mem.usedThisTurn.has(`${SE.promethean}:${MZ}`) &&
            this.ownExtra(state).some(c => c.code === SE.promethean) &&
            this.ownGy(state).some(c => c.code === SE.flamberge || c.code === SE.garunix || c.code === SE.kirin || c.code === SE.ash);

          if (code === SE.hiita) {
            if (this.hasOnField(state, SE.hiita)) return -250;
            const oppHasFireGy = this.oppGy(state).some(c => isFire(c));
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
            if (expendable.length < 2) return -200;
            if (oppHasFireGy) return 820;
            if (canClimbPromethean && ownMz.length >= 3) return 795;
            if (fireLocked && ownMz.length >= 2) return 420;
            return -90;
          }
          if (code === SE.dharc) {
            if (this.hasOnField(state, SE.dharc)) return -250;
            const oppHasDarkGy = this.oppGy(state).some(c => (attrOf(c) & ATTR_DARK) !== 0);
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
            if (expendable.length < 2) return -200;
            return oppHasDarkGy ? 795 : -120;
          }
          if (code === SE.sunlightWolf) {
            if (this.hasOnField(state, SE.sunlightWolf)) return -250;
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
            if (expendable.length < 2) return -200;
            if (canClimbPromethean && ownMz.length >= 3) return 785;
            return fireLocked ? 520 : 280;
          }
          if (code === SE.phoenix) {
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
            if (expendable.length < 2) return -200;
            if (oppSz.length > 0 && ownHand.length > 0) return 775;
            if (canClimbPromethean && ownMz.length >= 3) return 770;
            return -250;
          }
          if (code === SE.spLittleKnight) {
            if (this.hasOnField(state, SE.spLittleKnight)) return -250;
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
            if (expendable.length < 2) return -200;
            if (state.turn === 1) {
              // On Turn 1 prefer Apollousa / I:P first; only make S:P if we already have I:P or Apollousa
              return (hasAppo || hasIp) ? 480 : 320;
            }
            if (oppMz.length + oppSz.length + this.oppGy(state).length > 0 && ownMz.some(c => isExtraMonster(c) && !isProtectedBoss(c.code))) {
              return 895;
            }
            return -100;
          }
          if (code === SE.ipMasq) {
            if (hasIp) return -260;
            if (inMain2 || state.turn === 1) {
              const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
              // Only make I:P if we will still have another monster on board (or Flamberge to place/reborn it)
              if (expendable.length >= 2 && (ownMz.length >= 3 || hasFlamberge || this.hasInGy(state, SE.promethean))) {
                return 830;
              }
            }
            return -150;
          }
          if (code === SE.pitknight) return -200;
          // Link-3 / Link-4 finishers & bosses
          if (code === SE.apollousa) {
            if (hasAppo || fireLocked) return -300;
            const mats = ownMz.filter(c => !isBossNegate(c.code) && c.code !== SE.ipMasq);
            const totalLink = mats.reduce((s, c) => s + Math.max(1, (typeOf(c) & TYPE_LINK) ? lvOf(c) : 1), 0);
            if (mats.length >= 3 || (mats.length >= 2 && totalLink >= 4)) {
              return state.turn === 1 || inMain2 ? 920 : 720;
            }
            return -150;
          }
          if (code === SE.ragingPhoenix) {
            if (this.hasOnField(state, SE.ragingPhoenix)) return -280;
            const materials = this.fireLinkGroup(state, true);
            if (!materials) return -200;
            if (fireLocked && this.mem.usedThisTurn.has(`${SE.promethean}:${MZ}`)) {
              const remainingFire = ownMz.some(c => isFire(c) && atkOf(c) > 0 && !isProtectedBoss(c.code) &&
                !materials.some(m => cardKey(m) === cardKey(c)));
              const damage = 2500 + 2800 + Math.max(0, ...ownMz.filter(c => isFire(c) &&
                !materials.some(m => cardKey(m) === cardKey(c))).map(atkOf));
              const canLoop = this.hasInExtra(state, SE.zealantis) && remainingFire && oppMz.length &&
                (damage >= state.lp[1] || oppMz.some(c => atkOf(c) >= 2500 || publicFieldRemovalValue(c) >= 75));
              return canLoop ? 910 : 830;
            }
            if (this.canAttackThisTurn(state) && ownMz.filter(c => isFire(c) && !isBossNegate(c.code)).length >= 2) return 790;
            return -100;
          }
          if (code === SE.amblowhale) {
            if (this.hasOnField(state, SE.amblowhale)) return -280;
            if (fireLocked && this.mem.usedThisTurn.has(`${SE.promethean}:${MZ}`)) return 825;
            if (state.turn === 1 && hasPrometheanGy) return 740;
            return -100;
          }
          if (code === SE.zealantis) {
            if (this.hasOnField(state, SE.zealantis) || fireLocked || !this.canAttackThisTurn(state)) return -300;
            // Only make Zealantis when we have Raging Phoenix (for 2x OTK) or opponent has untargetable boss
            const hasHardOpp = oppMz.some(c => isFaceUp(c) && (!publicMonsterTargetable(this.toPublicCard(c)) || atkOf(c) >= 3200));
            const phoenix = ownMz.find(c => c.code === SE.ragingPhoenix && isFaceUp(c));
            const fit = phoenix && hasLinkSummonZone(state.cards, [phoenix]) || this.fireLinkGroup(state, false);
            if (!fit) return -240;
            const followup = ownMz.some(c => isFire(c) && c.code !== SE.ragingPhoenix && !isProtectedBoss(c.code) && atkOf(c) > 0);
            if (this.hasOnField(state, SE.ragingPhoenix) && oppMz.length && followup &&
                (hasPrometheanGy || hasHardOpp)) return 890;
            if (hasHardOpp) return 835;
            return -220;
          }
          if (code === SE.accesscode) {
            if (this.hasOnField(state, SE.accesscode) || fireLocked || !this.canAttackThisTurn(state)) return -300;
            const hasLinkAmmo = this.ownGy(state).some(c => (typeOf(c) & TYPE_LINK) !== 0 && lvOf(c) >= 2) ||
                                ownMz.some(c => (typeOf(c) & TYPE_LINK) !== 0 && lvOf(c) >= 2 && !isBossNegate(c.code));
            if (hasLinkAmmo && (oppMz.length > 0 || oppSz.length > 0 || (state.lp[1] ?? 8000) <= 5300)) {
              const nonBoss = ownMz.filter(c => !isBossNegate(c.code));
              if (nonBoss.length >= 2) return 855;
            }
            return -200;
          }
          if (code === SE.abao) {
            if (this.hasOnField(state, SE.abao) || fireLocked) return -300;
            const expendable = ownMz.filter(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
            if (expendable.length >= 2 && (state.turn === 1 || oppMz.length + oppSz.length > 0)) return 760;
            return -150;
          }
          if (code === SE.goddess) {
            if (fireLocked) return -300;
            const hardOpp = oppMz.some(c => isFaceUp(c) && (atkOf(c) >= 3000 || !publicMonsterTargetable(this.toPublicCard(c))));
            if (hardOpp && ownMz.filter(c => !isBossNegate(c.code)).length >= 3) return 865;
            return -280;
          }
          if (code === SE.heatsoul) {
            if (this.hasOnField(state, SE.heatsoul) || (state.lp[0] ?? 8000) <= 2000) return -250;
            return fireLocked ? 650 : 320;
          }
          if (code === SE.selene) {
            const hasSpellcasterGy = this.ownGy(state).some(c => c.code === SE.diabellstar || c.code === SE.veiler || c.code === SE.souls);
            if (hasSpellcasterGy && this.canAttackThisTurn(state) && this.ownExtra(state).some(c => c.code === SE.accesscode)) return 765;
            return -180;
          }
          if (code === SE.nightingale) return -250;
          return 100;
        }
      }

      // 2: Reposition
      if (actionType === 2) {
        if (this.canAttackThisTurn(state) && isDefense(card) && atkOf(card) >= 1500) return 380;
        if (!this.canAttackThisTurn(state) && !isDefense(card) && defOf(card) > atkOf(card) && atkOf(card) <= 1000) return 120;
        return -250;
      }

      // 3: Monster Set
      if (actionType === 3) return -300;

      // 4: Spell/Trap Set
      if (actionType === 4) {
        if (code === SE.imperm || code === SE.silvera || code === SE.redReboot) return 180;
        if (code === SE.called || code === SE.crossout) return 165;
        if (code === SE.skyBurn) return 155;
        if (code === SE.dramatic && this.mem.usedThisTurn.has(`${SE.dramatic}:${SZ}`)) return 110;
        if (code === SE.wanted && this.mem.usedThisTurn.has(`${SE.wanted}:${SZ}`)) return 105;
        return -220;
      }

      // 5: Activate Effect / Spell / Trap
      if (actionType === 5) {
        // NEVER dump handtraps / opponent-turn quick-plays blindly in own Main Phase!
        if (code === SE.maxx || code === SE.fuwalos || code === SE.ashBlossom || code === SE.veiler ||
            code === SE.belle || code === SE.droll || code === SE.nibiru || code === SE.crossout ||
            code === SE.redReboot || code === SE.silvera) {
          return -350;
        }
        // Consistency & Starters (highest priority!)
        if (code === SE.wanted) {
          if (loc === HAND || loc === SZ) return 965;
          if (loc === GY) return 610; // recycle OSS/Sinful to draw 1
        }
        if (code === SE.bonfire) return 955;
        if (code === SE.prosperity) return 950;
        if (code === SE.smallWorld) return 935;
        if (code === SE.sanctuary) return 930;
        if (code === SE.island) {
          if (loc === HAND) return 925;
          if (loc === SZ) {
            // Wait until we've used Snake-Eye Ash ② if Ash is on field and can summon Flamberge!
            const ashCanExtend = this.hasOnField(state, SE.ash) && !this.mem.usedThisTurn.has(`${SE.ash}:ss`) &&
                                 (this.ownMonstersInSz(state).length > 0 || ownMz.length >= 2);
            if (ashCanExtend) return 600;
            // Only use Island effect if we have a good destroy target (Fire King / Poplar / spare monster in hand)
            const hasGoodFodder = ownHand.some(c => isFireKingMonster(c.code) || c.code === SE.poplar) ||
                                  ownMz.some(c => c.code === SE.ponix || c.code === SE.poplar || c.code === SE.garunix);
            if (hasGoodFodder && !this.mem.usedThisTurn.has(`${SE.island}:eff`)) return 890;
            return -180;
          }
        }
        // Azamina / White Forest starters (set up Silvia omni-negate early!)
        if (code === SE.deception) {
          if (loc === HAND) return 940;
          if (loc === SZ) {
            const hasTribute = ownHand.some(c => isMonster(c) && !isBossNegate(c.code) && c.code !== SE.ash) ||
                               ownMz.some(c => !isProtectedBoss(c.code) && c.code !== SE.ash);
            return hasTribute ? 915 : -150;
          }
        }
        if (code === SE.hallowed) {
          if (loc === HAND || loc === SZ) return 925;
          if (loc === GY) return 620;
        }
        if (code === SE.elzette) {
          if (loc === HAND) return 905;
          if (loc === GY) return 520;
        }
        if (code === SE.elzetteAza) return 855;
        // Fiendsmith starters
        if (code === SE.engraver) {
          if (loc === HAND) return 935;
          if (loc === GY) return 875;
          if (loc === MZ) return oppMz.length + oppSz.length > 0 ? 790 : -200;
        }
        if (code === SE.tract) {
          if (loc === HAND || loc === SZ) return 930;
          if (loc === GY) return 660;
        }
        if (code === SE.requiem) {
          if (loc === MZ) return 960; // Tribute Requiem -> SS Lacrima/Engraver!
          if (loc === GY) {
            return (hasDesirae || this.hasOnField(state, SE.lacrimaFusion)) ? 750 : -180;
          }
        }
        if (code === SE.sequence) {
          if (loc === MZ) return 920; // Fusion summon Lacrima/Desirae from GY!
          if (loc === GY) return hasDesirae ? 870 : -150; // Equip Sequence to Desirae!
        }
        if (code === SE.beatrice) return this.beatriceHasFollowup(state) ? 895 : -120; // Dump Snake-Eye Ash / Poplar / Flamberge!
        // Snake-Eye core spells & monsters
        if (code === SE.souls) {
          if (loc === HAND) return 910;
          if (loc === MZ) {
            const fodder = [...this.ownMonstersInSz(state), ...ownHand.filter(c => isSpell(c) && (c.code === SE.temple || c.code === SE.dramatic))];
            return fodder.length > 0 ? 740 : -150;
          }
        }
        if (code === SE.temple) return 895;
        if (code === SE.oss) {
          if (loc === HAND || loc === SZ) {
            const hasSendable = this.ownMonstersInSz(state).length > 0 ||
                                ownMz.some(c => !isProtectedBoss(c.code) && c.code !== SE.flamberge);
            return hasSendable ? 900 : -120;
          }
          if (loc === GY) return 640;
        }
        if (code === SE.dramatic) {
          if (loc === GY) return state.phase === PHASE_END && this.dramaticReviveTargets(state).length ? 810 : -180;
          if (loc === HAND || loc === SZ) {
            // Don't waste Dramatic Chase if we can directly SS Diabellstar from hand instead
            if (this.hasInHand(state, SE.diabellstar) && ownHand.length >= 2) return 450;
            return 720;
          }
        }
        if (code === SE.ash && loc === MZ) {
          const otherSendable = this.ownMonstersInSz(state).length > 0 ||
                                ownMz.some(c => cardKey(c) !== cardKey(card) && !isProtectedBoss(c.code) && c.code !== SE.flamberge);
          if (otherSendable && (this.countDeckRemaining(state, SE.flamberge) > 0 || this.countDeckRemaining(state, SE.oak) > 0 || this.countDeckRemaining(state, SE.poplar) > 0)) {
            return 905;
          }
          return -150;
        }
        if (code === SE.oak && loc === MZ) {
          const otherSendable = this.ownMonstersInSz(state).length > 0 ||
                                ownMz.some(c => cardKey(c) !== cardKey(card) && !isProtectedBoss(c.code) && c.code !== SE.flamberge);
          if (otherSendable && (this.countDeckRemaining(state, SE.flamberge) > 0 || this.countDeckRemaining(state, SE.ash) > 0 || this.countDeckRemaining(state, SE.poplar) > 0)) return 885;
          return -150;
        }
        if (code === SE.flamberge && loc === MZ) {
          if (oppMz.some(c => isFaceUp(c) && publicMonsterTargetable(this.toPublicCard(c)))) return 860;
          if (this.hasInGy(state, SE.ipMasq) && this.ownSz(state).length < 5) return 790;
          return -160;
        }
        if (code === SE.promethean && loc === MZ) {
          return 900; // Reborn FIRE monster from GY!
        }
        if (code === SE.hiita && loc === MZ) return 855;
        if (code === SE.dharc && loc === MZ) return 850;
        if (code === SE.sunlightWolf && loc === MZ) return 770;
        if (code === SE.zealantis && loc === MZ) {
          return this.canAttackThisTurn(state) && oppMz.length &&
            (hasPrometheanGy && !!this.phoenixLoopBody(state) ||
              oppMz.some(c => !publicMonsterTargetable(this.toPublicCard(c)) || atkOf(c) >= 3000)) ? 845 : -180;
        }
        if (code === SE.accesscode && loc === MZ) {
          return oppMz.length + oppSz.length > 0 ? 890 : -200;
        }
        if (code === SE.abao && loc === MZ) {
          if (oppMz.length + oppSz.length > 0 && ownHand.length > 0) return 790;
          if (this.ownGy(state).some(c => (attrOf(c) & (ATTR_LIGHT | ATTR_DARK)) !== 0) && ownHand.length > 0) return 720;
          return -150;
        }
        if (code === SE.heatsoul && loc === MZ) {
          return (state.lp[0] ?? 8000) > 2000 ? 740 : -200;
        }
        if (code === SE.selene && loc === MZ) return 840;
        if (code === SE.kirin && loc === HAND) {
          const goodPop = ownHand.some(c => cardKey(c) !== cardKey(card) && (c.code === SE.ponix || c.code === SE.garunix || c.code === SE.poplar)) ||
                          ownMz.some(c => c.code === SE.ponix || c.code === SE.garunix);
          if (goodPop) return 850;
          if (oppMz.length > 0 && ownHand.some(c => cardKey(c) !== cardKey(card) && isFire(c) && c.code !== SE.ash)) return 680;
          return -120;
        }
        if (code === SE.skyBurn) {
          return this.skyBurnMates(state).length ? 825 : -180;
        }
        if (code === SE.talents) return 885;
        if (code === SE.subversion) return oppMz.length > 0 ? 830 : -200;
        if (code === SE.eternity && loc === MZ) return effectIndex(code, choiceDescription(ch)) === 1 && oppSz.length ? 820 : -150;
        if (code === SE.desirae && loc === MZ) return oppMz.length + oppSz.length > 0 ? 840 : -220;
        if (code === SE.iliasilvia && loc === MZ) return -260;
        if (code === SE.ipMasq && loc === MZ) return -260;
        if (code === SE.spLittleKnight && loc === MZ) return -260;
        if (code === SE.imperm && loc === HAND) {
          return oppMz.some(c => isFaceUp(c) && !c.disabled && publicMonsterTargetable(this.toPublicCard(c))) ? 740 : -260;
        }
        if (code === SE.called && loc === HAND) {
          return this.oppGy(state).some(c => isMonster(c) && publicGraveRemovalValue(this.toPublicCard(c)) >= 75) ? 620 : -260;
        }
        return -100;
      }

      return -300;
    };

    const best = ranked(choices, ch => {
      const score = baseScore(ch);
      if (!ch.card || score <= 0) return score;
      const c = this.detail(state, ch.card);
      const type = ch.value & 7;
      const terminal = isProtectedBoss(c.code) || c.code === SE.spLittleKnight || c.code === SE.ipMasq;
      if (type === 0) return this.taxAdjusted(state, score, this.mem.drawLocked ? 0 : this.mem.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0);
      if (type === 1) return this.taxAdjusted(state, score, this.summonTax(c.location), terminal);
      if (type !== 5) return score;
      if ([SE.oss, SE.ash, SE.oak, SE.requiem].some(id => id === c.code) && c.location !== GY)
        return this.taxAdjusted(state, score, this.summonTax(DECK) + this.summonTax(EXTRA));
      if (c.code === SE.hallowed || c.code === SE.sequence && c.location === MZ)
        return this.taxAdjusted(state, score, this.summonTax(EXTRA), true);
      if (c.code === SE.promethean && c.location === MZ || c.code === SE.engraver && c.location === GY)
        return this.taxAdjusted(state, score, this.summonTax(GY) + this.summonTax(EXTRA));
      if (c.code === SE.souls && c.location === HAND || c.code === SE.kirin && c.location === HAND)
        return this.taxAdjusted(state, score, this.summonTax(HAND) + this.summonTax(EXTRA));
      return score;
    })[0];
    if (best && best.score > 0) {
      if (best.item.card) {
        this.mem.lastActionCode = best.item.card.code;
        this.mem.lastActionDesc = choiceDescription(best.item);
        if (best.item.card.code === SE.skyBurn) this.mem.skyBurnPairs = this.skyBurnMates(state).length;
        if (best.item.card.code === SE.island && (best.item.value & 0x7) === 5 && best.item.card.location === SZ) {
          this.mem.usedThisTurn.add(`${SE.island}:eff`);
        }
      }
      return { answer: { value: best.item.value }, reason: `idle:${best.item.card?.code ?? best.item.value}` };
    }

    // Enter Battle Phase if we can deal damage or clear opponent monsters
    if (bpChoice && this.canAttackThisTurn(state)) {
      const canBeatSomething = ownMz.some(a =>
        isFaceUp(a) && !isDefense(a) && atkOf(a) > 0 &&
        (!oppMz.length ? !this.mem.directAttackLocked : oppMz.some(d => this.battleValue(state, a, d) > 0))
      );
      if (canBeatSomething) {
        return { answer: { value: bpChoice.value }, reason: 'idle:enter-battle' };
      }
    }

    if (epChoice) return { answer: { value: epChoice.value }, reason: 'idle:end-phase' };
    return { answer: { value: choices[choices.length - 1].value }, reason: 'idle:fallback' };
  }

  // --- BATTLE COMMAND ---

  private decideBattle(state: State, prompt: Prompt): Decision {
    this.mem.lastAttacker = null;
    const choices = prompt.choices ?? [];
    const oppMz = this.oppMz(state);
    const attackChoices = choices.filter(c => (c.value & 0x7) === 1 && c.card);
    const activateChoices = choices.filter(c => (c.value & 0x7) === 0 && c.card);

    // Quick-Play / Battle triggers worth activating
    for (const act of activateChoices) {
      const code = act.card!.code;
      const effect = effectIndex(code, choiceDescription(act));
      if (code === SE.promethean && this.prometheanGraveScore(state) > 0 ||
          code === SE.ragingPhoenix && act.card!.location === GY ||
          code === SE.lacrimaFusion && act.card!.location === GY && effect === 1 && state.lp[1] <= 1200 ||
          code === SE.zealantis && effect === 1 && this.zealantisDestroyValue(state) ||
          code === SE.skyBurn && !!this.skyBurnMates(state).length) {
        if (code === SE.skyBurn) this.mem.skyBurnPairs = this.skyBurnMates(state).length;
        this.mem.lastActionCode = code;
        this.mem.lastActionDesc = choiceDescription(act);
        return { answer: { value: act.value }, reason: `battle:activate:${code}` };
      }
    }

    const plan = this.battlePlan(state, attackChoices.map(ch => this.detail(state, ch.card!)));
    if (plan.attacker && (plan.target || plan.damage > 0)) {
      const choice = attackChoices.find(ch => cardKey(ch.card!) === cardKey(plan.attacker!))!;
      this.mem.lastAttacker = plan.attacker;
      return { answer: { value: choice.value }, reason: `battle:attack:${plan.attacker.code}` };
    }

    if (attackChoices.length > 0) {
      const sorted = ranked(attackChoices, ch => {
        const c = this.detail(state, ch.card!);
        const atk = atkOf(c);
        if (oppMz.length === 0 || c.direct) return atk > 0 && !this.mem.directAttackLocked ? 1000 + atk : -500; // Direct attack!
        const bestTarget = oppMz.reduce((best, o) => {
          const val = this.battleValue(state, c, o);
          return Math.max(best, val);
        }, -1000);
        if (bestTarget <= 0) return -500;
        return 500 + bestTarget * 10 - Math.floor(atk / 100);
      });
      if (sorted[0] && sorted[0].score > 0) {
        this.mem.lastAttacker = this.detail(state, sorted[0].item.card!);
        return { answer: { value: sorted[0].item.value }, reason: `battle:attack:${sorted[0].item.card?.code}` };
      }
    }

    const m2 = choices.find(c => c.value === 2);
    if (m2) return { answer: { value: m2.value }, reason: 'battle:main2' };
    const ep = choices.find(c => c.value === 3);
    if (ep) return { answer: { value: ep.value }, reason: 'battle:end' };
    return { answer: { value: choices[choices.length - 1].value }, reason: 'battle:fallback' };
  }

  // --- CHAIN / QUICK EFFECT / HANDTRAP DECISIONS ---

  private decideChain(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    const passOpt = choices.find(c => c.value === -1 || !c.card);
    const acts = choices.filter(c => c.value !== -1 && c.card);
    if (acts.length === 0) return { answer: { value: passOpt?.value ?? -1 }, reason: 'chain:empty-pass' };

    const topOpp = this.mem.topOpponentChain();
    const topChain = this.mem.chain[this.mem.chain.length - 1];
    const oppSpecial = this.mem.oppSpecialSummons;
    const myTurn = state.turnPlayer === 0;
    const oppMz = this.oppMz(state);
    const oppSz = this.oppSz(state);
    const frame = this.buildUtilityFrame(state);

    const scoreChain = (ch: Choice): number => {
      if (!ch.card) return -500;
      const card = this.detail(state, ch.card);
      const code = card.code;
      const loc = card.location;
      const effect = effectIndex(code, choiceDescription(ch));

      if (loc === SZ && this.mem.impermColumns.has(card.sequence)) return -240;
      if (code === SE.zealantis && loc === MZ && effect === 1) return this.zealantisDestroyValue(state) ? 960 : -200;
      if (code === SE.dramatic && loc === GY && effect === 1)
        return state.phase === PHASE_END && this.dramaticReviveTargets(state).length
          ? this.taxAdjusted(state, 885, this.summonTax(SZ)) : -200;
      // 1. Mandatory / Free Trigger Effects (always fire!)
      if (code === SE.poplar) {
        if (loc === HAND) return this.taxAdjusted(state, 980, this.summonTax(HAND) + this.summonTax(EXTRA));
        return 980;
      }
      if (code === SE.ash && loc === MZ) return 975;
      if (code === SE.oak && loc === MZ) return 970;
      if (code === SE.flamberge && loc === GY) return this.flambergeGraveScore(state);
      if (code === SE.diabellstar && loc === MZ) return 965; // Set Sinful Spoils!
      if (code === SE.ponix) return 960; // Hand SS / search / standby add back
      if (code === SE.garunix) return 955; // SS from hand/GY + pop from deck
      if (code === SE.kirin && loc === GY) return 970; // Reborn + non-target pop!
      if (code === SE.arvata && loc === GY) return 950; // Reborn Fire King!
      if (code === SE.lurrie && loc === GY) return 975; // Free SS!
      if (code === SE.lacrimaCrimson && loc === MZ) return 965; // Dump Engraver!
      if (code === SE.lacrimaFusion && loc === MZ) return this.taxAdjusted(state, 960, this.summonTax(GY), this.hasInExtra(state, SE.highCaesar)); // Reborn Engraver!
      if (code === SE.muRcielago && loc === MZ) return 960; // Search Sinful Spoils!
      if (code === SE.elzetteAza && loc === GY) return 955; // Search Sinful Spoils on fusion!
      if (code === SE.ragingPhoenix && loc === GY) return 950; // Revive when FIRE destroyed!
      if (code === SE.amblowhale && loc === GY) return 940; // Pop when Link<=3 destroyed!
      if (code === SE.phoenix && loc === MZ) return oppSz.length > 0 ? 920 : -200;
      if (code === SE.spLittleKnight && loc === MZ) return this.littleKnightScore(state, effect);
      if (code === SE.sanctuary && loc === SZ) {
        // Place Island on activation, or Xyz Eternity on opponent's turn
        if (myTurn) return 930;
        return this.eternityWipe(state, true) >= 65 ? 895 : -150;
      }
      if (code === SE.eternity && (loc === MZ || effect === 2)) return this.eternityScore(state, effect);
      if (code === SE.lacrimaFusion && loc === GY && effect === 1 && state.lp[1] <= 1200) return 1300;
      if (code === SE.accesscode && loc === MZ) return 960; // Gain ATK!
      if (code === SE.temple && loc === SZ) {
        if (myTurn) return 910;
        return this.ownMonstersInSz(state).length > 0 ? 840 : -150;
      }

      // 2. Opponent-turn Quick Disruptions & Negates
      const alreadyNegated = topOpp ? this.mem.alreadyCountered(topOpp.index) : false;

      // Omni-negates / Monster negates / Special Summon negates
      if (code === SE.iliasilvia && loc === MZ) {
        if (topOpp && !alreadyNegated && topChain?.controller === 1) {
          const pe = this.toPublicEffect(topOpp);
          if (!publicActivationNegationProtected(pe)) {
            const threat = this.oppEffectThreat(topOpp);
            if (myTurn && (topOpp.code === SE.ashBlossom || topOpp.code === SE.maxx || topOpp.code === SE.nibiru || topOpp.code === SE.imperm || topOpp.code === SE.veiler || topOpp.code === SE.droll)) {
              return 940;
            }
            if (!myTurn && (threat >= 30 || publicEffectClearsBoard(pe) || publicEffectClearsBackrow(pe))) {
              return 910 + threat;
            }
          }
        }
        return -200;
      }
      if (code === SE.apollousa && loc === MZ) {
        if (topOpp && !alreadyNegated && topChain?.controller === 1) {
          const pe = this.toPublicEffect(topOpp);
          const threat = this.oppEffectThreat(topOpp);
          if (myTurn && (topOpp.code === SE.ashBlossom || topOpp.code === SE.maxx || topOpp.code === SE.nibiru || topOpp.code === SE.veiler || topOpp.code === SE.droll)) {
            return 930;
          }
          if (!myTurn && (threat >= 30 || publicEffectSpecialSummons(pe))) {
            return 900 + threat;
          }
        }
        return -200;
      }
      if (code === SE.highCaesar && loc === MZ) {
        if (topOpp && !alreadyNegated && topChain?.controller === 1) {
          return 920; // High Caesar only prompts on SS-including effects -> always negate!
        }
        return -200;
      }
      if (code === SE.desirae && loc === MZ) {
        if (topOpp && !alreadyNegated) {
          const threat = this.oppEffectThreat(topOpp);
          if (!myTurn && (threat >= 30 || oppMz.length + oppSz.length >= 1)) return 905;
        }
        return -200;
      }
      if (code === SE.arvata && loc === MZ) {
        if (topOpp && !alreadyNegated && topChain?.controller === 1) {
          const hasFireToPop = this.ownHand(state).some(c => isFire(c)) || this.ownMz(state).some(c => isFire(c) && cardKey(c) !== cardKey(card));
          if (hasFireToPop) return 890;
        }
        return -200;
      }
      if (code === SE.silvera && loc === SZ) {
        if (topOpp && !alreadyNegated && topChain?.controller === 1) {
          return 880;
        }
        return -200;
      }
      if (code === SE.redReboot) {
        if (topOpp && !alreadyNegated && topChain?.controller === 1 && myTurn) return 910;
        return -200;
      }

      // Promethean Princess GY pop + revive on opponent SS!
      if (code === SE.promethean && loc === GY) return this.prometheanGraveScore(state);
      if (code === SE.flamberge && loc === MZ && !myTurn && effect === 1) {
        if (state.cards.some(c => this.isPlacedMonster(c))) return 860;
        return -180;
      }

      // I:P Masquerena opponent-turn quick Link (into S:P / Apollousa / Goddess)
      if (code === SE.ipMasq && loc === MZ && !myTurn) {
        if (oppMz.length >= 1 && (this.ownExtra(state).some(c => c.code === SE.spLittleKnight || c.code === SE.apollousa || c.code === SE.goddess))) {
          if (state.phase === PHASE_MAIN1 || state.phase === PHASE_MAIN2) return 845;
        }
        return -180;
      }

      // Kirin hand quick SS on opponent's turn to trigger Garunix / dodge targeting
      if (code === SE.kirin && loc === HAND && !myTurn) {
        const dodge = topOpp && this.ownMz(state).some(c => (attrOf(c) & ATTR_FIRE || c.code === SE.flamberge) &&
          this.isChainTarget(topOpp, c) && (c.code === SE.flamberge || this.fireKingPopValue(c) > 0));
        if (dodge || this.ownHand(state).some(c => cardKey(c) !== cardKey(card) && (c.code === SE.garunix || c.code === SE.ponix))) {
          return 815;
        }
        return -180;
      }

      if (code === SE.skyBurn && !myTurn) return this.skyBurnMates(state).length ? 880 : -180;

      // Beatrice quick dump on opponent's turn (if didn't use on own turn)
      if (code === SE.beatrice && loc === MZ && !myTurn) return this.beatriceHasFollowup(state) ? 800 : -120;

      // Linkuriboh battle/GY tribute to reduce ATK to 0
      if (code === SE.linkuriboh && loc === MZ && !myTurn && (state.phase === PHASE_BATTLE_STEP || state.phase === PHASE_BATTLE)) {
        return 835;
      }

      // 3. Shared Handtraps & Staples
      const uc = this.toUtilityCard(card);
      if (isDrawTax(code) || code === SE.droll) {
        if (code === SE.maxx) return !myTurn && !this.mem.drawLocked &&
          (state.phase <= PHASE_MAIN1 || topChain?.controller === 1 && publicEffectSpecialSummons(this.toPublicEffect(topChain))) ? 950 : -200;
        if (state.phase > PHASE_MAIN1 && code !== SE.droll) return -200;
        const responding = code !== SE.droll && topChain?.controller === 1 &&
          publicEffectSpecialSummons(this.toPublicEffect(topChain));
        const score = drawHandTrapScore(uc, responding ? { ...frame, phase: PHASE_BATTLE_START, chains: [this.toPublicEffect(topChain)] } : frame, {
          drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.ownTax,
          opponentDrawTaxActive: this.mem.enemyTaxes.size > 0, canContinueWithoutSearch: false,
        });
        return (score ?? 0) > 0 ? 760 + score! : -200;
      }
      if (code === SE.nibiru) {
        if (!myTurn && oppMz.length >= 3) return 880;
        if (!myTurn && state.phase === PHASE_MAIN1 && oppMz.length >= 2 && oppSpecial >= 5) return 860;
        return -200;
      }
      if (code === SE.ashBlossom || code === SE.imperm) {
        if (code === SE.ashBlossom && myTurn && topOpp && !alreadyNegated && topChain?.controller === 1 && (topOpp.code === SE.maxx || topOpp.code === SE.fuwalos)) {
          return 960;
        }
        const s = standardHandTrapScore(uc, frame, {
          stopDraw: () => true,
          protectBoard: this.ownMz(state).some(c => isBossNegate(c.code)),
          preserveLightRoute: false,
          priorityFieldTargets: new Set<number>(),
          minimumAshThreat: 50,
        });
        if (s !== undefined && s > 0) return 860 + s;
        if (code === SE.imperm && !myTurn && this.mem.chain.length === 0 && oppMz.some(c => isFaceUp(c) && !c.disabled && publicNegationTargetValue(this.toPublicCard(c)) >= 65)) {
          return 730;
        }
        return -200;
      }
      if (code === SE.veiler || code === SE.belle) {
        if (code === SE.belle && myTurn && topOpp && !alreadyNegated && topChain?.controller === 1 && topOpp.code === SE.called) {
          return 935;
        }
        const s = additionalHandTrapScore(uc, frame, {});
        if (s !== undefined && s > 0) return 850 + s;
        if (code === SE.veiler && !myTurn && this.mem.chain.length === 0 && oppMz.some(c => isFaceUp(c) && !c.disabled && publicNegationTargetValue(this.toPublicCard(c)) >= 65)) {
          return 730;
        }
        return -200;
      }
      if (code === SE.called) {
        const target = !alreadyNegated && this.calledTarget(state, card);
        return target ? (myTurn ? 955 : 830) : -200;
      }
      if (code === SE.crossout) {
        if (myTurn && topOpp && !alreadyNegated && topChain?.controller === 1) {
          if (this.countDeckRemaining(state, topOpp.code) > 0) {
            const dt = drawInterruptionCounterTarget(uc, frame);
            if (dt || topOpp.code === SE.ashBlossom || topOpp.code === SE.maxx || topOpp.code === SE.imperm || topOpp.code === SE.nibiru || topOpp.code === SE.veiler || topOpp.code === SE.droll) {
              return 945;
            }
          }
        }
        return -200;
      }
      if (code === SE.wanted && loc === SZ && !myTurn) return 750;
      if (code === SE.lacrimaCrimson && loc === GY && !myTurn) return 780;

      return -150;
    };

    const best = ranked(acts, ch => scoreChain(ch))[0];
    if (best && best.score > 0) {
      if (best.item.card) {
        this.mem.lastActionCode = best.item.card.code;
        this.mem.lastActionDesc = choiceDescription(best.item);
        if (best.item.card.code === SE.called) this.mem.calledTarget = this.calledTarget(state, best.item.card);
        if (best.item.card.code === SE.skyBurn) this.mem.skyBurnPairs = this.skyBurnMates(state).length;
        if (best.item.card.code === SE.spLittleKnight) this.mem.spFirstTarget = undefined;
      }
      return { answer: { value: best.item.value }, reason: `chain:${best.item.card?.code ?? best.item.value}` };
    }
    if (!prompt.forced && (passOpt !== undefined || prompt.cancelable !== false)) {
      return { answer: { value: passOpt?.value ?? -1 }, reason: 'chain:pass' };
    }
    this.mem.lastActionCode = acts[0].card!.code;
    this.mem.lastActionDesc = choiceDescription(acts[0]);
    return { answer: { value: acts[0].value }, reason: 'chain:forced-first' };
  }

  // --- SELECT CARD / TRIBUTE ---

  private decideSelectCard(state: State, prompt: Prompt): Decision {
    const rawCards = prompt.cards ?? [];
    const cards = rawCards.map(c => this.detail(state, c));
    const min = Math.max(1, prompt.min ?? 1);
    const max = prompt.opcode === MSG_SELECT_TRIBUTE ? prompt.max ?? cards.length : Math.max(min, prompt.max ?? min);
    if (cards.length === 0 && prompt.opcode !== MSG_SELECT_TRIBUTE) return { answer: { cancel: true }, reason: 'select:empty' };

    const lastAttacker = this.mem.lastAttacker;
    const currentAttacker = lastAttacker && this.ownMz(state).find(c => cardKey(c) === cardKey(lastAttacker));
    if (prompt.opcode === MSG_SELECT_CARD && currentAttacker &&
      isBattleAttackTargetPrompt(state.turnPlayer === 0, !!(state.phase & BATTLE_PHASES), this.mem.chain.length,
        prompt.min ?? 1, prompt.max ?? 1, cards)) {
      const attackers = this.ownMz(state).filter(c => c === currentAttacker ||
        isFaceUp(c) && !isDefense(c) && !this.mem.attacked.has(cardKey(c)));
      const planned = this.battlePlan(state, attackers, { attacker: currentAttacker, targets: cards }).target;
      if (planned) {
        const index = cards.findIndex(c => cardKey(c) === cardKey(planned));
        return { answer: { indices: [index] }, reason: `select:attack-target:${planned.code}` };
      }
      const best = ranked(cards, d => this.battleValue(state, currentAttacker, d))[0];
      if (best.score <= 0 && prompt.cancelable) return { answer: { cancel: true }, reason: 'select:unsafe-attack' };
      return { answer: { indices: [best.index] }, reason: `select:attack-target:${best.item.code}` };
    }

    const active = this.mem.activeChain();
    const useChain = active?.controller === 0 && (this.mem.resolvingIndex > 0 || !this.mem.lastActionCode ||
      active.code === this.mem.lastActionCode);
    const ctxCode = resolvePromptCardCode(prompt) || (useChain ? active.code : this.mem.lastActionCode);
    const ctxEffect = effectIndex(ctxCode, useChain ? active.description : this.mem.lastActionDesc);
    const hint = typeof prompt.hint === 'number' ? prompt.hint : 0;

    if (ctxCode === SE.spLittleKnight && ctxEffect !== 1 && expandFieldFirstSelection(prompt, hint) &&
        cards.every(c => c.controller === 0) && this.oppGy(state).length)
      return { answer: { cancel: true }, reason: 'select:sp-graveyard-expansion' };

    const scoreCard = (c: Card): number => {
      const code = c.code;
      const own = c.controller === 0;
      const loc = c.location;

      if (ctxCode === SE.spLittleKnight && (hint === HINT_SELECTMSG_REMOVE || hint === 575 || ctxEffect === 1)) {
        if (ctxEffect !== 1) {
          if (own) return -1000;
          return 900 + (loc === GY ? publicGraveRemovalValue(this.toPublicCard(c)) : publicFieldRemovalValue(this.toPublicCard(c)));
        }
        if (ctxEffect === 1) {
          if (!own) return 900 + publicFieldRemovalValue(this.toPublicCard(c));
          if (this.mem.spFirstTarget) return code === SE.spLittleKnight ? -40 :
            isProtectedBoss(code) ? -850 : -150 + this.materialScore(state, c) / 20;
          if (this.mem.chain.some(link => link.controller === 1 && !link.negated && !link.resolved && this.isChainTarget(link, c))) return 1850;
          return code === SE.spLittleKnight ? 1400 : Math.min(850, this.materialScore(state, c));
        }
      }

      if (ctxCode === SE.eternity && ctxEffect === 2 && own && loc === GY) return this.eternityReviveValue(c);
      if (ctxCode === SE.diabellze && ctxEffect === 1 && own && loc === GY) {
        if (code === SE.ipMasq || isProtectedBoss(code)) return 1050;
        if ([SE.ash, SE.oak, SE.poplar].some(id => id === code) && !this.mem.usedThisTurn.has(`${code}:${MZ}`)) return 975;
        return 650 - Number(isLv1Fire(c) && this.hasOnField(state, SE.flamberge)) * 150 + atkOf(c) / 100;
      }
      if (ctxCode === SE.skyBurn && hint === HINT_SELECTMSG_DESTROY)
        return own ? 500 + this.fireKingPopValue(c) * 4 : 600 + publicFieldRemovalValue(this.toPublicCard(c));
      if (ctxCode === SE.dramatic && ctxEffect === 1 && loc === SZ)
        return own ? (this.dramaticReviveTargets(state).some(x => cardKey(x) === cardKey(c))
          ? 1000 + (c.code === SE.ash || c.code === SE.oak ? 150 : atkOf(c) / 40) : -100) : 400;
      if (ctxCode === SE.zealantis && ctxEffect === 1)
        return own ? -900 : 655 + publicFieldRemovalValue(this.toPublicCard(c), undefined, { targeted: false });
      if (hint === HINT_SELECTMSG_LMATERIAL && (ctxCode === SE.zealantis || ctxCode === SE.ragingPhoenix) && own) {
        if (ctxCode === SE.zealantis && code === SE.ragingPhoenix) return 1500;
        const group = this.fireLinkGroup(state, ctxCode === SE.ragingPhoenix);
        return (group?.some(x => cardKey(x) === cardKey(c)) ? 1000 : 0) + this.materialScore(state, c);
      }
      if (ctxCode === SE.ragingPhoenix && own && loc === GY && hint === HINT_SELECTMSG_TARGET) return 700 + atkOf(c);
      // Context-specific scoring
      if (ctxCode === SE.bonfire) {
        // Prefer Poplar if we already have Ash or want instant SS, else Ash for 1-card full combo!
        if (code === SE.ash) return this.hasInHand(state, SE.ash) ? 600 : 950;
        if (code === SE.poplar) return this.hasInHand(state, SE.poplar) ? 500 : 920;
        if (code === SE.oak) return 700;
        return 400;
      }
      if (ctxCode === SE.ash && loc === DECK) {
        if (code === SE.poplar && !this.hasInHand(state, SE.poplar) && !this.mem.usedThisTurn.has(`${SE.poplar}:${HAND}`)) return 980;
        if (code === SE.flamberge && hint === HINT_SELECTMSG_SPSUMMON) return 970;
        if (code === SE.ponix && this.hasFireKing && !this.hasInHand(state, SE.ponix)) return 910;
        if (code === SE.oak) return 860;
        if (code === SE.birch) return 750;
        return 500;
      }
      if (ctxCode === SE.poplar && loc === DECK) {
        // Search Snake-Eye Spell/Trap
        if (code === SE.temple && !this.hasOnField(state, SE.temple, SZ) && !this.hasInHand(state, SE.temple)) return 960;
        if (code === SE.oss && !this.hasInHand(state, SE.oss) && !this.mem.usedThisTurn.has(`${SE.oss}:${SZ}`)) return 950;
        if (code === SE.dramatic) return 850;
        return 600;
      }
      if (ctxCode === SE.poplar && loc === GY) {
        // Place FIRE monster from GY into S/T
        if (code === SE.flamberge) return 960;
        if (code === SE.diabellze) return 900;
        if (code === SE.ponix) return 850;
        if (code === SE.ash) return 820;
        return 600;
      }
      if (ctxCode === SE.diabellstar && loc === DECK) {
        // Set Sinful Spoils Spell/Trap from Deck
        if (code === SE.oss && !this.hasInHand(state, SE.oss)) return 960;
        if (code === SE.deception && this.hasAzamina && !this.hasOnField(state, SE.deception, SZ)) return 955;
        if (code === SE.silvera) return 880;
        if (code === SE.wanted) return 840;
        return 600;
      }
      if (ctxCode === SE.oss && (loc === DECK || loc === HAND)) {
        if (code === SE.ash && !this.mem.usedThisTurn.has(`${SE.ash}:${MZ}`)) return 970;
        if (code === SE.ponix && this.hasFireKing && !this.mem.usedThisTurn.has(`${SE.ponix}:${MZ}`)) return 940;
        if (code === SE.poplar) return 900;
        if (code === SE.oak) return 860;
        return 600;
      }
      if (ctxCode === SE.oak && loc === DECK) {
        if (code === SE.flamberge) return 970;
        if (code === SE.ash) return 850;
        return 600;
      }
      if (ctxCode === SE.oak && (loc === GY || loc === BANISHED)) {
        if (code === SE.poplar) return 940;
        if (code === SE.ash) return 920;
        if (code === SE.ponix) return 900;
        return 700;
      }
      if (ctxCode === SE.flamberge) {
        if (ctxEffect === 1 && loc === SZ) return own ? (code === SE.ipMasq ? 1100 : 1000 + atkOf(c) / 100) : 400;
        if (!own && loc === MZ) return 950 + publicFieldRemovalValue(this.toPublicCard(c));
        if (own && loc === GY && code === SE.ipMasq) return 940;
        if (own && loc === GY && isLv1Fire(c)) {
          if (code === SE.ash) return 960;
          if (code === SE.poplar) return 950;
          if (code === SE.ponix) return 945;
          if (code === SE.oak) return 930;
          return 850;
        }
        if (own && loc === SZ) {
          if (code === SE.ipMasq) return 970;
          if (code === SE.flamberge) return 930;
          return 800;
        }
      }
      if (ctxCode === SE.temple && (loc === DECK || loc === HAND || loc === GY)) {
        if (code === SE.flamberge) return 960;
        if (code === SE.diabellze) return 920;
        if (code === SE.poplar) return 850;
        return 700;
      }
      if (ctxCode === SE.ponix && loc === DECK) {
        if (code === SE.sanctuary && !this.hasOnField(state, SE.sanctuary, SZ) && !this.hasOnField(state, SE.island, SZ)) return 970;
        if (code === SE.skyBurn) return 920;
        return 700;
      }
      if (ctxCode === SE.island && loc === DECK) {
        if (code === SE.ponix && !this.hasInHand(state, SE.ponix)) return 960;
        if (code === SE.garunix && !this.hasInHand(state, SE.garunix)) return 940;
        if (code === SE.kirin) return 920;
        if (code === SE.arvata) return 850;
        return 600;
      }
      if (ctxCode === SE.garunix && loc === DECK) {
        // Destroy Fire King from Deck!
        if (code === SE.kirin) return 970;
        if (code === SE.arvata && this.ownGy(state).some(g => isFireKingMonster(g.code))) return 920;
        if (code === SE.ponix) return 820;
        return 600;
      }
      if (ctxCode === SE.kirin) {
        if (!own && (loc === MZ || loc === SZ)) return 960 + publicFieldRemovalValue(this.toPublicCard(c));
        if (own && loc === GY) {
          if (code === SE.garunix) return 960;
          if (code === SE.arvata) return 940;
          if (code === SE.ponix) return 910;
          return 800;
        }
      }
      if (ctxCode === SE.tract && loc === DECK) {
        if (code === SE.lurrie) return 980;
        if (code === SE.lacrimaCrimson) return 920;
        if (code === SE.engraver) return 880;
      }
      if (ctxCode === SE.tract && loc === HAND && hint === HINT_SELECTMSG_DISCARD) {
        if (code === SE.lurrie) return 990;
        return this.discardValue(state, c);
      }
      if (ctxCode === SE.requiem && (loc === DECK || loc === HAND)) {
        if (code === SE.lacrimaCrimson) return 980;
        if (code === SE.engraver) return 950;
      }
      if (ctxCode === SE.lacrimaCrimson && loc === DECK) {
        if (code === SE.engraver) return 980;
        if (code === SE.tract) return 850;
      }
      if (ctxCode === SE.sequence && loc === EXTRA) {
        // First time: Lacrima Fusion (revive Engraver -> Beatrice/Caesar), else Desirae!
        if (code === SE.lacrimaFusion && (this.hasInExtra(state, SE.beatrice) || this.hasInExtra(state, SE.highCaesar)) &&
            this.ownGy(state).some(x => lvOf(x) === 6 && isLightFiend(x) || x.code === SE.engraver) &&
            this.ownMz(state).filter(x => x.code !== SE.sequence && x.sequence < 5).length < 4) return 980;
        if (code === SE.desirae && !this.hasInGy(state, SE.requiem) && !this.hasInGy(state, SE.sequence) &&
            !this.ownSz(state).some(x => x.code === SE.requiem || x.code === SE.sequence)) return 910;
        if (code === SE.desirae) return 940;
        if (code === SE.lacrimaFusion) return 920;
      }
      if (ctxCode === SE.beatrice && loc === DECK) {
        const oakReady = [...this.ownHand(state), ...this.ownMz(state)].some(x => x.code === SE.oak) &&
          !this.mem.usedThisTurn.has(`${SE.oak}:${MZ}`);
        const prometheanReady = this.hasOnField(state, SE.promethean) && !this.mem.usedThisTurn.has(`${SE.promethean}:${MZ}`);
        const smithRevive = code === SE.engraver && !this.hasInGy(state, SE.engraver) &&
          (this.hasOnField(state, SE.lacrimaFusion) || this.ownGy(state).some(isLightFiend));
        if (smithRevive) return 985;
        if (code === SE.ash && oakReady && !this.hasInGy(state, SE.ash)) return 970;
        if (code === SE.flamberge && prometheanReady && !this.hasInGy(state, SE.flamberge)) return 960;
        if (code === SE.poplar && (oakReady || prometheanReady) && !this.hasInGy(state, SE.poplar)) return 950;
        if (code === SE.lacrimaCrimson && this.hasInGy(state, SE.sequence) && state.turnPlayer === 1) return 965;
        if (code === SE.oss && this.ownGy(state).some(x => isLv1Fire(x)) && !this.hasInHand(state, SE.ash)) return 940;
        if (code === SE.kirin && this.hasFireKing && prometheanReady) return 920;
        return 600;
      }
      if (ctxCode === SE.hallowed && loc === EXTRA) {
        // First make Ilia Silvia (omni-negate!) or Mu Rcielago (search OSS/Wanted)
        if (code === SE.iliasilvia && !this.hasOnField(state, SE.iliasilvia)) return 970;
        if (code === SE.muRcielago && !this.snakeStarter(state) && this.countDeckRemaining(state, SE.oss) > 0 &&
            [SE.ash, SE.oak, SE.poplar, SE.ponix].some(id => this.countDeckRemaining(state, id) > 0) &&
            !this.summonTax(DECK)) return 990;
        if (code === SE.muRcielago) return 940;
      }
      if (ctxCode === SE.hallowed && own && loc === GY && ctxEffect === 1 && hint === HINT_SELECTMSG_TODECK) {
        if (code === SE.muRcielago) return 975;
        if (code === SE.iliasilvia) return 900;
      }
      if (ctxCode === SE.muRcielago && loc === DECK) {
        if (code === SE.oss && !this.hasInHand(state, SE.oss)) return this.snakeStarter(state) &&
          this.hasInGy(state, SE.hallowed) && this.hasInExtra(state, SE.iliasilvia) ? 905 : 980;
        if (code === SE.wanted && !this.hasInHand(state, SE.wanted)) return 940;
        if (code === SE.deception) return 900;
      }
      if (ctxCode === SE.souls && loc === DECK) {
        if (code === SE.diabellstar) return 980;
        return 500;
      }
      if (ctxCode === SE.promethean) {
        if (own && loc === GY) {
          if (code === SE.flamberge) return 970;
          if (code === SE.garunix) return 950;
          if (code === SE.kirin) return 940;
          if (code === SE.ash) return 920;
          if (code === SE.ragingPhoenix) return 910;
          return 750 + atkOf(c) / 10;
        }
        if (own && loc === MZ && hint === HINT_SELECTMSG_DESTROY) {
          // Own FIRE monster to destroy for Promethean GY trigger
          if (code === SE.flamberge) return 970; // Triggers Flamberge GY!
          if (isFireKingMonster(code)) return 950;
          if (isBossNegate(code)) return -500;
          return 700 - atkOf(c) / 10;
        }
        if (!own && loc === MZ) return 960 + publicFieldRemovalValue(this.toPublicCard(c));
      }

      if (ctxCode === SE.called && !own && loc === GY && this.mem.calledTarget) {
        const target = this.mem.calledTarget;
        return c.code === target.code && (!target.instance ||
          c.location === target.instance.location && c.sequence === target.instance.sequence) ? 2400 : 0;
      }

      // Generic Hint-based scoring
      if (hint === HINT_SELECTMSG_LMATERIAL || hint === HINT_SELECTMSG_XMATERIAL || hint === HINT_SELECTMSG_FMATERIAL) {
        return this.materialScore(state, c);
      }
      if (hint === HINT_SELECTMSG_DISCARD || hint === HINT_SELECTMSG_TOGRAVE || hint === HINT_SELECTMSG_RELEASE) {
        if (!own) return 900 + publicFieldRemovalValue(this.toPublicCard(c));
        return this.discardValue(state, c);
      }
      if (hint === HINT_SELECTMSG_DESTROY || hint === HINT_SELECTMSG_REMOVE || hint === HINT_SELECTMSG_TARGET || hint === HINT_SELECTMSG_DISABLE) {
        if (!own) {
          if (loc === GY) return 850 + publicGraveRemovalValue(this.toPublicCard(c));
          return 900 + publicFieldRemovalValue(this.toPublicCard(c));
        }
        // Forced to pick own card to destroy (e.g. Island / Kirin / Sky Burn / Arvata)
        if (code === SE.ponix) return 960;
        if (code === SE.garunix) return 950;
        if (code === SE.kirin) return 940;
        if (code === SE.flamberge && loc === MZ) return 930;
        if (code === SE.poplar) return 910;
        if (code === SE.ash && loc === HAND && !this.mem.usedThisTurn.has(`${SE.ash}:${MZ}`)) return 100;
        if (isBossNegate(code)) return -400;
        return 600 - atkOf(c) / 10;
      }
      if (hint === HINT_SELECTMSG_ATOHAND || hint === HINT_SELECTMSG_SPSUMMON) {
        if (code === SE.flamberge) return 930;
        if (code === SE.ash) return 920;
        if (code === SE.poplar) return 910;
        if (code === SE.diabellstar) return 900;
        if (code === SE.engraver) return 890;
        if (code === SE.ponix) return 880;
        if (code === SE.garunix) return 870;
        if (code === SE.kirin) return 860;
        if (code === SE.oss) return 850;
        if (code === SE.wanted) return 840;
        return 500 + atkOf(c) / 20;
      }
      if (hint === HINT_SELECTMSG_TODECK) {
        // Shuffle back from GY (Engraver / Wanted / OSS)
        if (code === SE.requiem) return 950;
        if (code === SE.lurrie) return 930;
        if (code === SE.oss) return 920;
        if (code === SE.flamberge && loc === GY) return 880;
        return 500;
      }
      if (hint === HINT_SELECTMSG_EQUIP) {
        if (code === SE.desirae) return 980;
        if (code === SE.lacrimaFusion) return 900;
        return 500 + atkOf(c) / 10;
      }

      // Default: prefer opponent cards when targeting field, or high value own cards
      if (!own) return 800 + publicFieldRemovalValue(this.toPublicCard(c));
      return 400 + atkOf(c) / 20;
    };

    const order = ranked(cards, c => scoreCard(c));
    if (prompt.opcode === MSG_SELECT_TRIBUTE) {
      const native = prompt as unknown as NativePrompt;
      const cap = Math.min(cards.length, max);
      const required = prompt.min ?? 1;
      const groups = Array.from({ length: cap + 1 }, () => new Map<number, { indices: number[]; score: number }>());
      groups[0].set(0, { indices: [], score: 0 });
      for (const entry of order) {
        for (let count = cap; count > 0; count--) {
          for (const [total, group] of groups[count - 1]) {
            const weight = Math.min(required, total + (rawCards[entry.index].tribute ?? 1));
            const value = group.score + entry.score;
            if (value > (groups[count].get(weight)?.score ?? -Infinity))
              groups[count].set(weight, { score: value, indices: [...group.indices, entry.index] });
          }
        }
      }
      const group = groups.map(byWeight => byWeight.get(required)).find(entry => entry !== undefined);
      if (!group || !sourceFieldSendable(native, group.indices))
        throw new Error('No legal SELECT_TRIBUTE group');
      return { answer: { indices: group.indices }, reason: 'select:tribute' };
    }
    let pickCount = min;
    // When selecting up to max opponent cards to destroy/negate (e.g. Sky Burn / Desirae / Souls draw), pick all positive
    if (max > min) {
      if (ctxCode === SE.eternity && ctxEffect === 2) {
        const room = 5 - this.ownMz(state).filter(c => c.sequence < 5).length;
        pickCount = Math.min(max, Math.max(min, Math.min(room, order.filter(o => o.score >= 800).length)));
      } else if (ctxCode === SE.skyBurn) {
        pickCount = Math.min(max, Math.max(min, this.mem.skyBurnPairs ?? this.skyBurnMates(state).length));
      } else if (ctxCode === SE.souls || ctxCode === SE.desirae || ctxCode === SE.flamberge) {
        const positives = order.filter(o => o.score >= 500).length;
        pickCount = Math.min(max, Math.max(min, positives));
      } else if (ctxCode === SE.prosperity) {
        pickCount = Math.min(max, 6);
      }
    }

    const indices = order.slice(0, pickCount).map(o => o.index);
    if (ctxCode === SE.spLittleKnight && ctxEffect === 1 && !this.mem.spFirstTarget && cards[indices[0]]?.controller === 0)
      this.mem.spFirstTarget = cardKey(cards[indices[0]]);
    return { answer: { indices }, reason: `select:${ctxCode}:${indices.map(i => cards[i]?.code).join(',')}` };
  }

  private discardValue(state: State, c: Card): number {
    const code = c.code;
    const loc = c.location;
    // Monsters placed in S/T zone are #1 send fodder for Ash/Oak/OSS/Diabellstar/Souls!
    if (this.isPlacedMonster(c)) {
      if (code === SE.ipMasq && state.turn === 1) return 200; // Don't send I:P if we want Flamberge to summon it
      return 980;
    }
    if (code === SE.lurrie) return 970;
    if (code === SE.elzette && loc === HAND) return 910;
    if (code === SE.wanted && loc === HAND && this.mem.usedThisTurn.has(`${SE.wanted}:${SZ}`)) return 900;
    if (code === SE.ponix || code === SE.garunix || code === SE.kirin) return 880;
    if (code === SE.poplar && loc === MZ) return 930; // Triggers Poplar GY place!
    if (code === SE.linkuriboh && loc === MZ) return 920;
    if (code === SE.diabellstar && loc === MZ) return 860;
    if (code === SE.flamberge && loc === MZ) return 820; // Triggers Flamberge GY!
    if (isBossNegate(code)) return -500;
    if (code === SE.ipMasq && loc === MZ) return -200;
        if (loc === HAND) {
          // Protect un-summoned Snake-Eye Ash in hand!
          if (code === SE.ash && !this.mem.usedThisTurn.has(`${SE.ash}:${MZ}`)) return 120;
          const copies = this.ownHand(state).filter(h => h.code === code).length;
          if (copies >= 2) return 790;
          if (code === SE.dramatic || code === SE.temple || code === SE.subversion) return 760;
          if (code === SE.ashBlossom || code === SE.maxx || code === SE.imperm || code === SE.veiler) return 320;
          return 550;
        }
    return 600 - atkOf(c) / 10;
  }

  private materialScore(state: State, c: Card): number {
    const code = c.code;
    // Never feed endboard bosses unless forced!
    if (isBossNegate(code)) return -600;
    if (code === SE.ipMasq && state.turn === 1 && !this.hasInGy(state, SE.ipMasq)) return 420;
    if (code === SE.promethean && this.mem.usedThisTurn.has(`${SE.promethean}:${MZ}`)) return 960; // Clear fire lock!
    if (code === SE.flamberge && !this.mem.usedThisTurn.has(`${SE.flamberge}:${GY}`)) return 940; // Trigger 2x Lv1 FIRE reborn!
    if (code === SE.poplar) return 930;
    if (code === SE.linkuriboh) return 910;
    if (code === SE.lurrie) return 900;
    if (code === SE.closedHeaven) return 920;
    if (code === SE.sequence && this.mem.usedThisTurn.has(`${SE.sequence}:${MZ}`)) return 915;
    if (code === SE.diabellstar) return 880;
    if (code === SE.souls) return 890;
    if (code === SE.hiita || code === SE.dharc || code === SE.sunlightWolf || code === SE.phoenix) return 870;
    if (code === SE.ash || code === SE.oak || code === SE.birch || code === SE.ponix) return 860;
    if (code === SE.ragingPhoenix || code === SE.accesscode || code === SE.amblowhale) return 150;
    return 650 - atkOf(c) / 20;
  }

  // --- SELECT SUM (Link / Synchro / Ritual exact sum) ---

  private decideSelectSum(state: State, selection: Prompt): Decision {
    const prompt = selection;
    const native = prompt as unknown as NativePrompt;
    const score = (c: Card) => this.materialScore(state, this.detail(state, c));
    let indices = selectNativeSum(prompt, score);
    if (indices && !sourceFieldSendable(native, indices)) {
      // The browser validates whole columns. Try both using the source parameter decoder.
      const alternatives = [0, 1].flatMap(column => {
        const project = (card: Card) => {
          const pair = sourceSelectionSum({ cards: [card] } as unknown as NativePrompt, [0]);
          return { ...card, parameter: (pair[column] | 0x80000000) >>> 0 };
        };
        const group = selectNativeSum({
          ...prompt, cards: prompt.cards?.map(project), mandatory: prompt.mandatory?.map(project),
        }, score);
        return group && sourceFieldSendable(native, group) ? [group] : [];
      });
      const value = (group: number[]) => group.reduce((sum, index) => sum + score(prompt.cards![index]), 0);
      indices = alternatives.sort((a, b) => a.length - b.length || value(b) - value(a))[0];
    }
    if (!indices || !sourceFieldSendable(native, indices)) {
      if (prompt.cancelable) return { answer: { cancel: true }, reason: 'sum:no-legal-group' };
      throw new Error(`No legal SELECT_SUM group for target ${prompt.target}`);
    }
    return { answer: { indices }, reason: 'sum:legal-materials' };
  }

  // --- SELECT UNSELECT CARD (Iterative multi-select, e.g., Link/Fusion/Sky Burn) ---

  private decideUnselectCard(state: State, prompt: Prompt): Decision {
    const cards = (prompt.cards ?? []).map(c => this.detail(state, c));
    const selected = (prompt.selected ?? []).map(c => this.detail(state, c));
    const active = this.mem.activeChain();
    const ctxCode = active?.code ?? this.mem.lastActionCode;
    if (ctxCode === SE.skyBurn) {
      const pairs = this.mem.skyBurnPairs ?? this.skyBurnMates(state).length;
      const friendly = selected.filter(c => c.controller === 0).length;
      const opposing = selected.length - friendly;
      if (prompt.finishable && friendly === opposing && (friendly >= pairs || !cards.length))
        return { answer: { cancel: true }, reason: 'unselect:sky-burn-pairs-complete' };
      if (cards.length) {
        const canPair = (c: Card) => friendly === opposing || c.controller === (friendly > opposing ? 1 : 0);
        const order = ranked(cards, c => !canPair(c) ? -1000 : c.controller === 0
          ? this.fireKingPopValue(c) : publicFieldRemovalValue(this.toPublicCard(c)));
        if (!canPair(order[0].item)) throw new Error('Sky Burn has no candidate to complete the current pair');
        return { answer: { indices: [order[0].index] }, reason: 'unselect:sky-burn-pair' };
      }
    }
    if ((this.mem.lastActionCode === SE.zealantis || this.mem.lastActionCode === SE.ragingPhoenix) &&
        (prompt.hint === HINT_SELECTMSG_LMATERIAL || cards.every(c => c.controller === 0 && c.location === MZ))) {
      if (prompt.finishable) return { answer: { cancel: true }, reason: 'unselect:link-material-complete' };
      const src = this.mem.lastActionCode;
      const phoenix = cards.findIndex(c => c.code === SE.ragingPhoenix && (c.link ?? 4) === 4);
      if (src === SE.zealantis && !selected.length && phoenix >= 0)
        return { answer: { indices: [phoenix] }, reason: 'unselect:phoenix-for-zealantis' };
      const group = this.fireLinkGroup(state, src === SE.ragingPhoenix) ?? [];
      const index = cards.findIndex(c => group.some(x => cardKey(c) === cardKey(x)));
      if (index >= 0) return { answer: { indices: [index] }, reason: 'unselect:fire-link-material' };
    }
    const useDiscard = ctxCode === SE.diabellstar || ctxCode === SE.oss || ctxCode === SE.souls || ctxCode === SE.skyBurn || ctxCode === SE.deception;
    const scoreItem = (c: Card) => {
      if (c.controller === 1) return 900 + publicFieldRemovalValue(this.toPublicCard(c));
      return useDiscard ? this.discardValue(state, c) : this.materialScore(state, c);
    };
    if (prompt.finishable) {
      if (prompt.max && selected.length >= prompt.max) return { answer: { cancel: true }, reason: 'unselect:at-max' };
      if (ctxCode === SE.souls && selected.length >= 2) {
        return { answer: { cancel: true }, reason: 'unselect:souls-done' };
      }
      const scored = ranked(cards, scoreItem);
      if (!scored[0] || scored[0].score < 600) {
        return { answer: { cancel: true }, reason: 'unselect:finish' };
      }
    }
    if (cards.length === 0) {
      if (prompt.cancelable) return { answer: { cancel: true }, reason: 'unselect:empty' };
      throw new Error('SELECT_UNSELECT_CARD has no candidates and cannot finish');
    }
    const scored = ranked(cards, scoreItem);
    return { answer: { indices: [scored[0].index] }, reason: `unselect:pick:${scored[0].item.code}` };
  }

  // --- EFFECTYN / YESNO / OPTION ---

  private decideEffectYn(state: State, prompt: Prompt): Decision {
    const card = prompt.card;
    const code = resolvePromptCardCode(prompt);
    const desc = prompt.description ?? card?.description ?? 0;
    if (!code) throw new Error('SELECT_EFFECTYN is missing a card code');

    if (code === SE.skyBurn && desc === 96) {
      const link = this.mem.activeChain();
      const affected = this.ownMz(state).filter(c => isFaceUp(c) && (isFireKingMonster(c.code) || hasSet(c, 0x81)) &&
        (!link?.targets?.length || this.isChainTarget(link, c) || publicEffectClearsBoard(this.toPublicEffect(link))));
      const loss = affected.map(c => {
        const liveTrigger = !this.mem.usedThisTurn.has(`${c.code}:${GY}`);
        if (c.code === SE.kirin && liveTrigger && this.ownGy(state).some(g => isFireKingMonster(g.code) && g.code !== SE.kirin))
          return -95;
        if (this.fireKingPopValue(c) > 0 && c.code !== SE.kirin) return -45;
        if (c.code === SE.eternity && (c.materials ?? c.overlay?.length ?? 0) > 0 && liveTrigger &&
            this.ownGy(state).some(g => this.eternityReviveValue(g) > 0)) return -85;
        return isProtectedBoss(c.code) || c.code === SE.arvata ? 105 : 50;
      });
      const yes = loss.reduce((sum, value) => sum + value, 0) > 0;
      return { answer: { value: Number(yes) }, reason: 'effectyn:sky-burn-replacement' };
    }
    const effect = effectIndex(code, desc);
    if (code === SE.eternity || code === SE.flamberge && (card?.location === GY || effect === 2) ||
        code === SE.lacrimaFusion && effect === 1) {
      const score = code === SE.eternity ? this.eternityScore(state, effect) : code === SE.flamberge ?
        this.flambergeGraveScore(state) : state.lp[1] <= 1200 ? 1300 : -180;
      const yes = score > 0;
      if (yes) {
        this.mem.lastActionCode = code;
        this.mem.lastActionDesc = desc;
      }
      return { answer: { value: Number(yes) }, reason: `effectyn:${code}:${effect}` };
    }

    // Never pass mandatory-value triggers
    if (code === SE.poplar || code === SE.ash || code === SE.oak || code === SE.flamberge ||
        code === SE.diabellstar || code === SE.ponix || code === SE.garunix || code === SE.kirin ||
        code === SE.arvata || code === SE.lurrie || code === SE.lacrimaCrimson || code === SE.lacrimaFusion ||
        code === SE.muRcielago || code === SE.elzetteAza || code === SE.ragingPhoenix || code === SE.accesscode ||
        code === SE.sanctuary || code === SE.temple) {
      this.mem.lastActionCode = code;
      this.mem.lastActionDesc = desc;
      return { answer: { value: 1 }, reason: `effectyn:yes:${code}` };
    }
    if (code === SE.spLittleKnight) {
      this.mem.spFirstTarget = undefined;
      const effect = effectIndex(code, desc);
      const yes = this.littleKnightScore(state, effect) > 0;
      if (yes) {
        this.mem.lastActionCode = code;
        this.mem.lastActionDesc = desc;
      }
      return { answer: { value: Number(yes) }, reason: `effectyn:sp:${effect}` };
    }
    if (code === SE.phoenix) {
      return { answer: { value: this.oppSz(state).length > 0 && this.ownHand(state).length > 0 ? 1 : 0 }, reason: 'effectyn:phoenix' };
    }
    if (code === SE.promethean) {
      const grave = card?.location === GY || effectIndex(code, desc) === 1;
      const yes = !grave || this.prometheanGraveScore(state) > 0;
      if (yes) {
        this.mem.lastActionCode = code;
        this.mem.lastActionDesc = desc;
      }
      return { answer: { value: Number(yes) }, reason: 'effectyn:promethean' };
    }
    return { answer: { value: 1 }, reason: `effectyn:default-yes:${code}` };
  }

  private decideYesNo(state: State, prompt: Prompt): Decision {
    const active = this.mem.activeChain();
    const ctxCode = active?.code ?? this.mem.lastActionCode;
    // Kirin GY optional pop: only yes if opponent has a card to destroy!
    if (ctxCode === SE.kirin) {
      const oppCards = this.oppMz(state).length + this.oppSz(state).length;
      return { answer: { value: oppCards > 0 ? 1 : 0 }, reason: `yesno:kirin-pop:${oppCards}` };
    }
    // High Caesar optional ATK boost
    if (ctxCode === SE.highCaesar) return { answer: { value: 1 }, reason: 'yesno:caesar-atk' };
    // Sanctuary optional place Island
    if (ctxCode === SE.sanctuary) return { answer: { value: 1 }, reason: 'yesno:sanctuary-island' };
    // Temple optional place Snake-Eye
    if (ctxCode === SE.temple) return { answer: { value: 1 }, reason: 'yesno:temple-place' };
    // Souls optional SS from GY (usually keep Dark Magician/Diabellstar in GY or SS if needed)
    if (ctxCode === SE.souls) return { answer: { value: 1 }, reason: 'yesno:souls' };
    return { answer: { value: 1 }, reason: `yesno:default:${ctxCode}` };
  }

  private decideOption(state: State, prompt: Prompt): Decision {
    const choices = prompt.choices ?? [];
    if (choices.length === 0) return { answer: { value: 0 }, reason: 'option:empty' };
    const active = this.mem.activeChain();
    const optionCode = choices.map(c => c.descriptionId ?? c.card?.description).find(id => id !== undefined && Math.floor(id / 16) === SE.talents);
    const ctxCode = optionCode !== undefined ? SE.talents : resolvePromptCardCode(prompt) ||
      (active?.code ?? this.mem.lastActionCode);

    // Talents: 0=draw 2, 1=steal monster, 2=handrip
    if (ctxCode === SE.talents) {
      const modes = choices.map(c => ({ ...c, mode: effectIndex(SE.talents, c.descriptionId ?? c.card?.description ?? -1) }));
      if (modes.some(o => o.mode < 0 || o.mode > 2) && modes.length > 1)
        throw new Error(`Unrecognized Triple Tactics Talent options: ${choices.map(c => c.descriptionId).join(', ')}`);
      const order = state.turn === 1 ? [2, 0, 1] : this.canAttackThisTurn(state) &&
        this.oppMz(state).some(c => atkOf(c) > 0 || publicFieldRemovalValue(this.toPublicCard(c)) >= 60) ? [1, 0, 2] : [0, 2, 1];
      const pick = order.map(mode => modes.find(c => c.mode === mode)).find(Boolean) ?? modes[0];
      return { answer: { value: pick.value }, reason: `option:talents:${pick.mode}` };
    }
    // Magicians' Souls: 0=SS itself, 1=send itself to GY to SS Spellcaster
    if (ctxCode === SE.souls) {
      return { answer: { value: choices[0].value }, reason: 'option:souls-ss' };
    }
    // Lacrima Fusion: add to hand vs SS (prefer SS!)
    if (ctxCode === SE.lacrimaFusion && choices.length >= 2) {
      return { answer: { value: choices[1].value }, reason: 'option:lacrima-ss' };
    }
    // A Bao A Qu: destroy vs revive LIGHT/DARK
    if (ctxCode === SE.abao && choices.length >= 2) {
      const hasOpp = this.oppMz(state).length + this.oppSz(state).length > 0;
      return { answer: { value: choices[hasOpp ? 0 : 1].value }, reason: `option:abao:${hasOpp ? 'pop' : 'revive'}` };
    }
    // Fire King Island: 0=destroy & search, 1=SS FIRE Winged Beast from hand
    if (ctxCode === SE.island) {
      return { answer: { value: choices[0].value }, reason: 'option:island-search' };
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

    // Going 1st or low-ATK combo pieces -> Defense to play around Lightning Storm / battle damage!
    if (defChoice && (state.turn === 1 || !this.canAttackThisTurn(state))) {
      if (atkOf(card) < 2400 || code === SE.ash || code === SE.poplar || code === SE.oak || code === SE.ponix || code === SE.lurrie) {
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
    if (choices.length > 0) return { answer: { value: choices[0].value }, reason: 'announce:first' };
    return { answer: { value: 1 }, reason: 'announce:fallback' };
  }

  private decideAnnounceCard(state: State, prompt: Prompt): Decision {
    const topOpp = this.mem.topOpponentChain();
    const filters = prompt.filters ?? [];
    // The standalone host supplies Crossout's passcode filter without card candidates.
    // Read the literal physical passcodes only when the entire program is a union of ISCODE predicates.
    const isCodeList = filters.length >= 2 && (filters.length - 2) % 3 === 0 && filters.every((word, i) => {
      if (i === 0 || i % 3 === 2) return Number.isInteger(word) && word > 0 && word < 0x40000000;
      if (i === 1 || i % 3 === 0) return word === 0x40000100;
      return word === 0x40000005;
    });
    const fromFilter: Card[] = isCodeList ? filters.flatMap((code, i) =>
      i === 0 || i % 3 === 2 ? [{ code, controller: 0, location: DECK, sequence: i }] : []) : [];
    const candidates = prompt.announceCards ?? fromFilter;
    const legal = candidates.filter(c => {
      if (filters.length === 0) return true;
      const stack: number[] = [];
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          if (stack.length < 2) return false;
          const b = stack.pop()!, a = stack.pop()!;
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
      return stack.length === 1 && Boolean(stack[0]);
    });
    if (topOpp) {
      const exact = legal.find(c => artworkCode(c.code) === topOpp.code);
      if (exact) return { answer: { value: exact.code }, reason: `announce-card:${exact.code}` };
    }
    const oppMz = this.oppMz(state);
    const ownHand = this.ownHand(state);
    const best = ranked(legal, c =>
      oppMz.filter(x => x.code === artworkCode(c.code)).length * 40 -
      ownHand.filter(x => x.code === artworkCode(c.code)).length * 20
    )[0];
    if (best) return { answer: { value: best.item.code }, reason: `announce-card:${best.item.code}` };
    throw new Error('SnakeEyePilot: no legal ANNOUNCE_CARD candidate');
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
