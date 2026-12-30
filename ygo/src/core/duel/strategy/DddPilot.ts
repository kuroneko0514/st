import { CardPolicy } from './SharedCardPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, SHARED_POS as P, REFLECT_DAMAGE_MONSTERS, GENERIC_HANDTRAPS,
  parseNativeMessages, resolvePromptCardCode, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  shouldStopPairedUnselect, guardNormalSummon, guardHandTrapPhase,
  guardGenericEffectYn, guardTurnOneExtraSummon, guardBossCostScore,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  type RemovalMode } from './SharedOpponentEvaluation.ts';
import { assessPublicEffect, publicEffectRevivesFromGrave, publicEffectSpecialSummons, publicNegationTargetValue,
  publicSelectionDetails, type PublicEffect } from './SharedPublicEffects.ts';

export const DDD_CARDS = {
  thomas: 41546, // DD 魔导贤者 托马斯
  requiem: 2463794, // 刻魔的镇魂棺
  caesar: 3758046, // DDD 怒涛王 凯撒
  count: 5997110, // DD 计数测量员
  gilgamesh: 9024198, // DDD 深渊王 比尔伽美斯
  imperm: 10045474, // 无限泡影
  forbidden: 10833828, // 魔神王的禁断契约书
  kepler: 11609969, // DD 魔导贤者 开普勒
  alfred: 11852093, // DDD 圣贤王 阿尔弗雷德
  mastery: 14386013, // 暗黑神秘学
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  evenly: 15693423, // 颉颃胜负
  kali: 15939229, // DDD 双晓王 末法神
  highGenghis: 16006416, // DDD 烈火大王 决策铁木真
  zero: 20715411, // DDD 零死王 零·机降神
  maxx: 23434538, // 增殖的G
  bandit: 24203749, // 天下独步之大义贼
  called: 24224830, // 墓穴的指名者
  talent: 25311006, // 三战之才
  nibiru: 27204311, // 原始生命态 尼比鲁
  gryphon: 28406301, // DD 狮鹫
  fallen: 30271097, // 落胤与圣女
  zeus: 30998403, // DDD 天空王 宙斯末日神
  solomon: 32232538, // DDD 智慧王 所罗门
  zeroContract: 32665564, // 零王的契约书
  sanct: 35552985, // 刻魔的赞圣
  rage: 40227329, // GO-DDD 神零王 零神·零儿
  impulse: 40366667, // 灵王的波动
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  scale: 42382265, // DD 刻度测量员
  siegfried: 44852429, // DDD 咒血王 赛弗里德
  swirl: 45206713, // DD 螺涡史莱姆
  gate: 46372010, // 地狱门的契约书
  machinex: 46593546, // DDD 赦俿王 死亡机降神
  copernicus: 46796664, // DD 魔导贤者 哥白尼
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  crossout: 65681983, // 抹杀之指名者
  lance: 67322708, // DD 持枪战士
  clovis: 70576413, // DDD 创始王 克洛维
  arc: 71398055, // DDDD 伟次元王 弧线危机神
  tell: 71612253, // DDD 狙击王 退尔
  orthros: 72181263, // DD 俄耳托斯
  necro: 72291412, // DD 死灵史莱姆
  ragnarok: 74069667, // DDD 坏薙王 深渊末日神
  genghis: 74583607, // DDD 烈火王 铁木真
  ecclesia: 78397661, // 黑龙之艾克莉西娅
  highCaesar: 79559912, // DDD 怒涛大王 决策凯撒
  darc: 82956492, // DDD 神托王 达克
  apocalypse: 83303851, // DDD 极智王 混沌默示神
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  purple: 84569886, // DDD 超死伟王 紫地狱终末神
  albion: 87746184, // 烙印龙 白界龙
  headhunt: 91781484, // DDD猎头
  defense: 93317313, // DD 防卫战士
  princess: 93860227, // 优丽的灵镜姬
  droll: 94145021, // 小丑与锁鸟
  veiler: 97268402, // 效果遮蒙者
} as const;
const C = DDD_CARDS;
const PUNISHER = 60465049; // 念力终结处刑者，可由对手场上取得控制权

// Card facts for native candidates, which frequently carry only code and address.
// Type, level/rank/link, ATK, DEF/link markers, race, attribute, left/right scale.
const PRINT: Readonly<Record<number, readonly number[]>> = {
  [C.thomas]: [0x1000021, 8, 1800, 2600, 8, 32, 6, 6],
  [C.requiem]: [0x4000021, 1, 600, 2, 8, 16, 0, 0],
  [C.caesar]: [0x800021, 4, 2400, 1200, 8, 2, 0, 0],
  [C.count]: [0x1000021, 8, 2000, 2000, 8, 32, 1, 1],
  [C.gilgamesh]: [0x4000021, 2, 1800, 5, 8, 32, 0, 0],
  [C.kepler]: [0x1000021, 1, 0, 0, 8, 32, 10, 10],
  [C.alfred]: [0x61, 6, 1500, 2000, 8, 32, 0, 0],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4, 0, 0],
  [C.kali]: [0x800021, 8, 3500, 3000, 8, 32, 0, 0],
  [C.highGenghis]: [0x61, 8, 2800, 2400, 8, 4, 0, 0],
  [C.zero]: [0x1000021, 8, 3000, 0, 8, 32, 0, 0],
  [C.maxx]: [0x21, 2, 500, 200, 2048, 1, 0, 0],
  [C.bandit]: [0x21, 10, 2500, 2000, 1, 8, 0, 0],
  [C.nibiru]: [0x21, 11, 3000, 600, 256, 16, 0, 0],
  [C.gryphon]: [0x1000021, 4, 1200, 1200, 8, 32, 1, 1],
  [C.zeus]: [0x4000021, 3, 2200, 7, 8, 32, 0, 0],
  [C.solomon]: [0x800021, 4, 1800, 2500, 8, 32, 0, 0],
  [C.rage]: [0x1000021, 10, 0, 0, 8, 32, 0, 0],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8, 0, 0],
  [C.scale]: [0x1000021, 2, 0, 1000, 8, 32, 9, 9],
  [C.siegfried]: [0x2021, 8, 2800, 2200, 8, 32, 0, 0],
  [C.swirl]: [0x21, 2, 200, 200, 8, 32, 0, 0],
  [C.machinex]: [0x1800021, 10, 3000, 3000, 8, 32, 10, 10],
  [C.copernicus]: [0x1000021, 4, 0, 0, 8, 32, 1, 1],
  [C.engraver]: [0x21, 6, 1800, 2400, 8, 16, 0, 0],
  [C.lance]: [0x1021, 2, 400, 400, 8, 32, 0, 0],
  [C.clovis]: [0x2021, 6, 2100, 1900, 8, 32, 0, 0],
  [C.arc]: [0x1000061, 12, 4000, 4000, 8, 32, 13, 13],
  [C.tell]: [0x800021, 5, 2300, 2000, 8, 32, 0, 0],
  [C.orthros]: [0x1001021, 4, 600, 1800, 8, 32, 3, 3],
  [C.necro]: [0x21, 1, 300, 300, 8, 32, 0, 0],
  [C.ragnarok]: [0x1000021, 8, 2200, 3000, 8, 32, 5, 5],
  [C.genghis]: [0x61, 6, 2000, 1500, 8, 4, 0, 0],
  [C.ecclesia]: [0x2021, 8, 2500, 2500, 2, 16, 0, 0],
  [C.highCaesar]: [0x800021, 6, 2800, 1800, 8, 2, 0, 0],
  [C.darc]: [0x61, 7, 2800, 2000, 8, 32, 0, 0],
  [C.apocalypse]: [0x1000021, 7, 2700, 2000, 8, 32, 4, 4],
  [C.purulia]: [0x21, 4, 100, 600, 64, 2, 0, 0],
  [C.purple]: [0x1000061, 10, 3500, 3000, 8, 32, 1, 1],
  [C.albion]: [0x61, 8, 2500, 2000, 8192, 32, 0, 0],
  [C.defense]: [0x21, 4, 0, 1800, 8, 32, 0, 0],
  [C.princess]: [0x61, 6, 2000, 2000, 8, 32, 0, 0],
  [C.droll]: [0x21, 1, 0, 0, 2, 8, 0, 0],
  [C.veiler]: [0x1021, 1, 0, 0, 2, 16, 0, 0],
  [PUNISHER]: [0x2021, 11, 3500, 3500, 0x100000, 16, 0, 0],
};

export interface DddDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Variant = 'meta' | 'fiendsmith' | 'ocg' | 'pure';
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  lscale?: number;
  rscale?: number;
  race?: number;
  attribute?: number;
  linkMarker?: number;
  overlays?: readonly number[];
  status?: number;
  description?: string | number;
  direct?: boolean;
  forced?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
  equipped?: boolean;
  originalType?: number;
}
interface Choice { label: string; value: number; descriptionId?: number; card?: Card | null }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  hint?: string | number;
  forced?: boolean;
  toBp?: boolean;
  toM2?: boolean;
  toEp?: boolean;
  target?: number;
  mode?: number;
  count?: number;
  announceCards?: Card[];
}
interface State {
  cards: readonly Card[];
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  counts?: readonly Record<string, number>[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Action = 'normal' | 'special' | 'position' | 'setMonster' | 'set' | 'activate' |
  'battle' | 'end' | 'shuffle' | 'attack' | 'main2' | 'pass';
type Actor = { code: number; index: number; card?: Card };
type Intent = Actor & { action: Action; fusion?: number; pendulum?: boolean };
type LinkEvent = Extract<ReturnType<typeof parseNativeMessages>[number], {kind: 'chaining'}>;
type Chain = LinkEvent & {
  negated?: boolean;
  solved?: boolean;
  fromHand: boolean;
  effect: number;
  impermColumn?: number;
  summonStarted?: boolean;
  targets: Place[];
};

const M = 1, SPELL_TRAP = 6, EFFECT = 0x20, FUSION = 0x40, TUNER = 0x1000;
const SYNCHRO = 0x2000, XYZ = 0x800000, PEND = 0x1000000, LINK = 0x4000000;
const FIEND = 8, LIGHT = 16, IMPULSE_ATTRIBUTES = 1 | 8 | LIGHT;
const STANDBY = 2, MAIN1 = 4, BATTLE_START = 8, BATTLE = 0xf8, END = 0x200;
const H = { release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, return: 505,
  search: 506, deck: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, face: 514,
  equip: 518, detach: 519, control: 520, field: 527, tribute: 531, link: 533,
  attack: 549, target: 551, disable: 573, operate: 574 };
const CONTRACT = new Set<number>([C.gate, C.zeroContract, C.forbidden]);
const DDD = new Set<number>([C.caesar, C.gilgamesh, C.alfred, C.kali, C.highGenghis, C.zero,
  C.zeus, C.solomon, C.rage, C.siegfried, C.machinex, C.clovis, C.arc, C.tell, C.ragnarok,
  C.genghis, C.highCaesar, C.darc, C.apocalypse, C.purple]);
const DD = new Set<number>([...DDD, C.thomas, C.count, C.kepler, C.gryphon, C.scale, C.swirl,
  C.copernicus, C.lance, C.orthros, C.necro, C.defense]);
const TERMINALS = new Set<number>([C.highCaesar, C.siegfried, C.machinex, C.zeus, C.kali, C.arc, C.darc,
  C.highGenghis, C.ecclesia, C.purple, C.bandit, PUNISHER]);
const FUSION_SOURCES = new Set<number>([C.swirl, C.necro, C.alfred, C.forbidden, C.albion]);
const NON_MATERIAL = new Set<number>([C.gilgamesh, C.count, C.zero, C.arc, C.zeus, C.scale, C.fallen, C.ecclesia]);
const NYALUS = 87126721; // 喵喵豹猫
const TAXES = new Set<number>([C.maxx, C.fuwalos, C.purulia, NYALUS]);
const NIBIRU_THRESHOLD = 5;
// These effects can add one body while a lower chain link is still pending.
const SINGLE_SUMMON_EFFECTS: Readonly<Record<number, readonly number[]>> = {
  [C.swirl]: [0, 1], [C.necro]: [0], [C.genghis]: [0], [C.highGenghis]: [0],
  [C.alfred]: [0], [C.forbidden]: [0, 1], [C.albion]: [0], [C.gilgamesh]: [1],
  [C.zero]: [1], [C.zeroContract]: [0], [C.scale]: [1], [C.count]: [1],
  [C.lance]: [1], [C.clovis]: [0], [C.machinex]: [1], [C.orthros]: [1],
  [C.ragnarok]: [0, 1], [C.apocalypse]: [0, 1], [C.thomas]: [1], [C.defense]: [0],
  [C.engraver]: [2], [C.sanct]: [0], [C.requiem]: [0], [C.fallen]: [2], [C.ecclesia]: [0],
};
const SETTABLE = new Set<number>([C.imperm, C.impulse, C.headhunt, C.called, C.crossout, C.fallen, C.sanct]);
const BACKROW = new Set<number>([...CONTRACT, ...SETTABLE, C.evenly, C.mastery, C.talent]);
const SPELL_COLUMNS = [0, 1, 2, 3, 4] as const;
const SCALE_COLUMNS = [0, 4] as const;
const KNOWN = new Set<number>(Object.values(C));
const PENDULUM_COMMAND = 1163;
const ALBAZ = 68468459;
const SANCT_TOKEN = 35552986;

const fail = (message: string): never => { throw new Error('DddPilot: ' + message); };
const integer = (x: unknown, lo = 0, hi = 0xffffffff): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const hasType = (c: Card, t: number) => !!((c.type ?? 0) & t);
const face = (c: Card) => !!((c.position ?? P.FACE_UP) & P.FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const boss = (c: GuardrailCard) => TERMINALS.has(c.code);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const same = (a: Place, b: Place) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const slot = (c: Place) => [c.controller, c.location, c.sequence].join(':');
const spellColumn = (sequence: number) => sequence === 6 ? 0 : sequence === 7 ? 4 : sequence;
const ownColumn = (controller: number, sequence: number) => controller === 0 ? sequence : 4 - sequence;
const sameCandidate = (a: Card, b: Card) => same(a, b) && a.code === b.code &&
  (!(a.location & L.OVERLAY) || a.position === b.position);
const has = (ids: readonly number[], code: number) => ids.includes(code);
const descNumber = (value: unknown) => typeof value === 'number' ? value :
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : 0;
const description = (choice: Choice) => artworkDescription(choice.descriptionId ||
  descNumber(choice.card?.description) || descNumber(choice.label));
const indexOf = (code: number, desc: number) => code && Math.floor(desc / 16) === code ? desc % 16 : -1;
const ranked = <T>(pool: readonly T[], score: (item: T) => number) => pool
  .map((item, index) => ({ item, index, score: score(item) }))
  .sort((a, b) => b.score - a.score || a.index - b.index);
const total = (pool: readonly Card[], score: (card: Card) => number) => pool.reduce((n, c) => n + score(c), 0);

function facts(c: Card): Card {
  const f = PRINT[c.code];
  if (!f && c.code === SANCT_TOKEN)
    return { type: M | 0x4000, level: 1, race: FIEND, attribute: LIGHT, attack: 0, defense: 0, ...c };
  if (!f) return c;
  const [type, level, attack, defense, race, attribute, lscale, rscale] = f;
  const kind = type & LINK ? { link: level, linkMarker: defense } :
    type & XYZ ? { rank: level, defense } : { level, defense };
  return { type, attack, race, attribute, lscale, rscale, ...kind, ...c };
}
const cardOf = (code: number, location: number = L.DECK) => facts({ code, location, controller: 0, sequence: 0 });
const asPlace = (b: Uint8Array, offset: number): Place =>
  ({ controller: b[offset], location: b[offset + 1], sequence: b[offset + 2] });
const burn = (code: number) => code === C.forbidden ? 2000 : CONTRACT.has(code) ? 1000 : 0;
const lightFiend = (c: Card) => c.attribute === LIGHT && c.race === FIEND;
const isScale = (c: Card) => c.location === L.SZ && hasType(c, PEND) && face(c) && [0, 4, 6, 7].includes(c.sequence);

function combination<T>(pool: readonly T[], min: number, max: number, score: (group: readonly T[]) => number) {
  let best: { group: T[]; score: number } | undefined;
  const group: T[] = [];
  function visit(start: number) {
    if (group.length >= min) {
      const value = score(group);
      if (Number.isFinite(value) && (!best || value > best.score)) best = { group: [...group], score: value };
    }
    if (group.length >= max) return;
    for (let i = start; i <= pool.length - Math.max(1, min - group.length); i++) {
      group.push(pool[i]);
      visit(i + 1);
      group.pop();
    }
  }
  visit(0);
  return best;
}

class Observation {
  turn = 0;
  cursor = 0;
  chain: Chain[] = [];
  resolving?: Chain;
  intent?: Intent;
  lanceTarget?: Card;
  hint = 0;
  hintSource = 0;
  attacker?: Place;
  arriving?: Card;
  ddOnly = false;
  fiendOnly = false;
  impulse = false;
  fiendAttacks = false;
  battleHalved = false;
  normalUsed = false;
  taxes = new Map<number, number>();
  taxDraws = 0;
  taxSummons = 0;
  enemyNibiruUsed = false;
  droll = false;
  summons = [0, 0];
  used = new Set<string>();
  impermColumns = new Set<number>();
  private pendingNormal?: number;
  private pending: { card: Card; origin: number }[] = [];
  private origins = new Map<string, number>();
  private arrivedFrom = new Map<string, { code: number; origin: number }>();
  private headhuntControlled = new Map<string, number>();

  cannotAttack(c: Card) { return this.headhuntControlled.get(slot(c)) === c.code; }
  private destructionEvent = 0;
  private lastOwnDestruction = -1;
  private destroyedFromMonster = new Map<string, { code: number; event: number }>();
  private setSpells = new Set<string>();
  private flippedImperm?: number;
  private equips = new Map<string, string>();
  private fromHandSpells = new Map<string, number>();

  justDestroyedFromMonster(c: Card) {
    const move = this.destroyedFromMonster.get(slot(c));
    return move?.code === c.code && move.event === this.lastOwnDestruction;
  }

  summonOrigin(c: Card) {
    const entry = this.arrivedFrom.get(slot(c));
    return entry?.code === c.code ? entry.origin : undefined;
  }

  equippedWith(target: Card, spell: Card) { return this.equips.get(slot(spell)) === slot(target); }
  hasEquipTarget(spell: Card) { return this.equips.has(slot(spell)); }

  impermBlocks(sequence: number) {
    return this.impermColumns.has(sequence) ||
      this.chain.some(e => e.impermColumn === sequence && !e.negated && !e.solved);
  }

  isSetSpell(controller: number, sequence: number) {
    return this.setSpells.has(slot({ controller, location: L.SZ, sequence }));
  }

  seeSetSpells(cards: readonly Card[]) {
    for (const c of cards) {
      if (c.location !== L.SZ || c.sequence >= 5) continue;
      if ((c.position ?? 0) & P.FACE_DOWN) this.setSpells.add(slot(c));
      else if (!this.chain.some(e => !e.solved && same(c, e))) this.setSpells.delete(slot(c));
    }
  }

  cost(origins: readonly number[], special = true) {
    if (this.droll) return 0;
    return (special ? this.taxes.get(C.maxx) ?? 0 : 0) +
      (special && origins.some(x => x === L.DECK || x === L.EXTRA) ? this.taxes.get(C.fuwalos) ?? 0 : 0) +
      (origins.includes(L.HAND) ? this.taxes.get(C.purulia) ?? 0 : 0) +
      (special && origins.some(x => x === L.GY || x === L.BANISHED) ? this.taxes.get(NYALUS) ?? 0 : 0);
  }

  private closeChain() {
    this.chain = [];
    this.resolving = this.intent = this.lanceTarget = undefined;
    this.hint = this.hintSource = 0;
  }

  private resetTurn() {
    this.closeChain();
    this.taxes.clear();
    this.used.clear();
    this.impermColumns.clear();
    this.flippedImperm = undefined;
    this.origins.clear();
    this.arrivedFrom.clear();
    this.destroyedFromMonster.clear();
    this.lastOwnDestruction = -1;
    this.fromHandSpells.clear();
    this.taxDraws = this.taxSummons = 0;
    this.droll = this.enemyNibiruUsed = false;
    this.summons = [0, 0];
    this.ddOnly = this.fiendOnly = this.fiendAttacks = this.battleHalved = this.normalUsed = false;
    // Dominus Impulse's activation restriction applies for the rest of the Duel.
    this.pending.length = 0;
    this.pendingNormal = undefined;
    this.attacker = this.arriving = undefined;
  }

  observe(turn: number, messages?: readonly NativeMessage[]) {
    if (turn < this.turn || messages && messages.length < this.cursor) fail('native history moved backwards');
    if (turn !== this.turn && !messages?.slice(this.cursor).some(m => m.opcode === 40)) this.resetTurn();
    for (const msg of messages?.slice(this.cursor) ?? []) {
      if (!/^(?:[0-9a-f]{2})+$/i.test(msg.raw)) fail('invalid native message hex');
      const b = Uint8Array.from(msg.raw.match(/../g)!, s => parseInt(s, 16));
      if (b[0] !== msg.opcode) fail('native message opcode mismatch');
      // The mirror redacts the payload of a private hint addressed to the opponent.
      if (msg.opcode === 2 && b.length === 1) continue;
      const sizes: Partial<Record<number, number>> = { 2: 7, 40: 2, 50: 17, 60: 9, 62: 9, 70: 17,
        53: 10, 54: 9, 72: 2, 73: 2, 75: 2, 76: 2, 83: 2, 93: 9, 95: 5, 110: 9 };
      if (b.length < (sizes[msg.opcode] ?? 1)) fail('truncated native message ' + msg.opcode);
      const word = (at: number) => new DataView(b.buffer).getUint32(at, true);
      if (msg.opcode === 2 && b[2] === 0) {
        if (b[1] === 3) this.hint = word(3);
        if (b[1] === 2 || b[1] === 10) this.hintSource = artworkCode(word(3));
      }
      if (msg.opcode === 2 && b[1] === 11) {
        const trap = this.resolving ?? this.chain.findLast(e => e.code === C.imperm && !e.negated && !e.solved);
        if (trap?.code === C.imperm) {
          const mask = word(3);
          // HINT_ZONE is relative to the controller of the resolving trap.
          for (const seq of SPELL_COLUMNS)
            if (mask === 1 << (8 + seq)) this.impermColumns.add(ownColumn(trap.controller, seq));
        }
      }
      if (msg.opcode === 83) {
        if (b.length !== 2 + 4 * b[1]) fail('malformed native target group');
        const link = this.resolving ?? this.chain.at(-1);
        for (let i = 0; link && i < b[1]; i++) link.targets.push(asPlace(b, 2 + 4 * i));
      }
      if (msg.opcode === 72 || msg.opcode === 110) this.destructionEvent++;
      if (msg.opcode === 110) this.attacker = asPlace(b, 1);
      if (msg.opcode === 114) this.attacker = undefined;
      if (msg.opcode === 53 && b[6] === L.SZ && b[7] < 5 && (word(1) & 0x7fffffff) === C.imperm &&
          (b[8] & P.FACE_DOWN) && (b[9] & P.FACE_UP)) this.flippedImperm = b[7];
      if (msg.opcode === 54 && b[6] === L.SZ && b[7] < 5) this.setSpells.add(slot(asPlace(b, 5)));
      if (msg.opcode === 93) this.equips.set(slot(asPlace(b, 1)), slot(asPlace(b, 5)));
      if (msg.opcode === 95) this.equips.delete(slot(asPlace(b, 1)));
      if (msg.opcode === 50) {
        const from = asPlace(b, 5), to = asPlace(b, 9), code = artworkCode(word(1) & 0x7fffffff);
        const setImperm = code === C.imperm && from.location === L.SZ && to.controller === from.controller &&
          ((b[8] & P.FACE_DOWN) !== 0 || this.setSpells.has(slot(from)));
        if (!same(from, to)) {
          const wasStolen = this.headhuntControlled.get(slot(from)) === code;
          const headhunt = this.resolving;
          const stolen = from.controller === 1 && from.location === L.MZ && headhunt?.code === C.headhunt &&
            headhunt.controller === 0 && !headhunt.negated && headhunt.targets.some(t => same(t, from));
          this.headhuntControlled.delete(slot(from));
          this.headhuntControlled.delete(slot(to));
          if (to.controller === 0 && to.location === L.MZ && (stolen || wasStolen))
            this.headhuntControlled.set(slot(to), code);
          if (to.location === L.MZ) this.origins.set(slot(to), from.location);
          this.arrivedFrom.delete(slot(from));
          this.destroyedFromMonster.delete(slot(from));
          this.destroyedFromMonster.delete(slot(to));
          if (from.controller === 0 && (word(13) & 1) && (DDD.has(code) || CONTRACT.has(code))) {
            this.lastOwnDestruction = this.destructionEvent;
            if (from.location === L.MZ)
              this.destroyedFromMonster.set(slot(to), { code, event: this.destructionEvent });
          }
          this.equips.delete(slot(from));
          for (const [source, target] of this.equips)
            if (target === slot(from)) this.equips.delete(source);
          if (from.location === L.SZ) {
            this.fromHandSpells.delete(slot(from));
            this.setSpells.delete(slot(from));
          }
        }
        if (to.location === L.SZ && to.sequence < 5 && ((b[12] & P.FACE_DOWN) !== 0 || setImperm))
          this.setSpells.add(slot(to));
        if (from.location === L.HAND && to.location === L.SZ && b[12] & P.FACE_UP)
          this.fromHandSpells.set(slot(to), code);
      }
      if (msg.opcode === 60 || msg.opcode === 62) {
        const card = facts({ code: artworkCode(word(1) & 0x7fffffff), ...asPlace(b, 5), position: b[8] });
        if (card.controller > 1) fail('invalid summoning controller');
        this.arriving = card;
        if (msg.opcode === 60) this.pendingNormal = card.controller;
        else {
          if (card.controller === 0) {
            // The replay gate counts each MSG_SPSUMMONING, including a
            // non-taxed origin or multiple monsters in the same batch.
            if (this.taxes.size) this.taxSummons++;
            if (this.resolving?.controller === 0) this.resolving.summonStarted = true;
          }
          const origin = this.origins.get(slot(card)) ??
            (this.intent?.code === card.code ? this.intent.card?.location : undefined) ?? 0;
          this.origins.delete(slot(card));
          this.pending.push({ card, origin });
        }
      }
      if (msg.opcode === 61 && this.pendingNormal !== undefined) {
        this.summons[this.pendingNormal]++;
        if (this.pendingNormal === 0) {
          this.normalUsed = true;
          this.taxDraws += this.cost([L.HAND], false);
        }
        this.pendingNormal = undefined;
      }
      if (msg.opcode === 63) {
        for (const { card, origin } of this.pending) {
          this.summons[card.controller]++;
          this.arrivedFrom.set(slot(card), { code: card.code, origin });
        }
        const own = this.pending.filter(x => x.card.controller === 0);
        if (own.length) this.taxDraws += this.cost(own.map(x => x.origin));
        if (own.some(x => x.card.code === C.orthros)) this.fiendOnly = true;
        this.pending.length = 0;
      }
      for (const e of parseNativeMessages([msg])) {
        if (e.kind === 'new_turn') this.resetTurn();
        if (e.kind === 'chain_end') this.closeChain();
        if (e.kind === 'chaining') {
          if (!integer(e.controller, 0, 1) || !e.chainIndex || this.chain.some(x => x.chainIndex === e.chainIndex))
            fail('invalid native chain link');
          const spell = b[10] === L.SZ ? { ...e, location: L.SZ, sequence: b[11] } : e;
          const intended = e.controller === 0 && this.intent?.action === 'activate' &&
            this.intent.code === e.code ? this.intent : undefined;
          const fromHand = e.location === L.HAND || this.fromHandSpells.get(slot(spell)) === e.code ||
            intended?.card?.location === L.HAND;
          const setAtTrigger = this.setSpells.delete(slot(spell));
          const oldSetAddress = e.code === C.imperm && e.location === L.SZ && !same(e, spell) &&
            this.setSpells.delete(slot(e));
          const set = setAtTrigger || oldSetAddress || e.code === C.imperm && this.flippedImperm === spell.sequence;
          this.flippedImperm = undefined;
          const impermColumn = e.code === C.imperm && spell.location === L.SZ && spell.sequence < 5 &&
            !fromHand && set ? ownColumn(spell.controller, spell.sequence) : undefined;
          const decoded = indexOf(e.code, e.desc);
          const i = decoded >= 0 ? decoded : intended?.index ?? -1;
          this.chain.push({ ...e, effect: i, fromHand, impermColumn, targets: [] });
          if (e.controller === 1 && e.code === C.nibiru) this.enemyNibiruUsed = true;
          this.fromHandSpells.delete(slot(spell));
          if (e.controller === 0) {
            if (e.code === C.genghis && e.location === L.MZ) this.used.add(C.genghis + ':0');
            if (e.code === C.necro) this.used.add(C.necro + ':0');
            if (e.code !== C.orthros && i >= 0) this.used.add(e.code + ':' + i);
          }
          this.hint = this.hintSource = 0;
        }
        if (e.kind === 'chain_solving') {
          this.resolving = this.chain.find(link => link.chainIndex === e.chainIndex);
          this.hint = this.hintSource = 0;
        }
        if (e.kind === 'chain_negated' || e.kind === 'chain_solved') {
          const link = this.chain.find(x => x.chainIndex === e.chainIndex);
          if (!link) continue;
          if (e.kind === 'chain_negated') link.negated = true;
          else {
            if (!link.negated && !link.solved) {
              const i = link.effect;
              if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
              if (link.code === C.droll) this.droll = true;
              if (link.controller === 1 && TAXES.has(link.code))
                this.taxes.set(link.code, (this.taxes.get(link.code) ?? 0) + 1);
              if (link.controller === 0) {
                if ((link.code === C.gilgamesh || link.code === C.zeroContract) && i === 0) this.ddOnly = true;
                if (link.code === C.apocalypse && i === 1) this.fiendOnly = true;
                if (link.code === C.impulse && link.fromHand) this.impulse = true;
                if (link.code === C.sanct && i === 0) this.fiendAttacks = true;
                if (link.code === C.ragnarok && link.location === L.SZ || link.code === C.thomas && i === 1)
                  this.battleHalved = true;
              }
            }
            link.solved = true;
            this.resolving = undefined;
          }
        }
      }
    }
    this.turn = turn;
    if (messages) this.cursor = messages.length;
  }
}

function publicChain(e: Chain): PublicEffect {
  return { card: e.code, effect: Math.max(0, e.effect), description: e.desc,
    location: e.location, owner: e.controller, key: String(e.chainIndex), sequence: e.sequence,
    disabled: e.negated, resolved: e.solved, targets: e.targets };
}

class Policy {
  private readonly cards: Card[];
  private readonly own: boolean;
  private readonly hand: Card[];
  private readonly field: Card[];
  private readonly gy: Card[];
  private readonly banished: Card[];
  private readonly extraFace: Card[];
  private readonly spells: Card[];
  private readonly scales: Card[];
  private readonly contracts: Card[];
  private readonly foes: Card[];
  private readonly enemy: Chain | undefined;
  private readonly battle: boolean;
  private readonly hint: number;
  private readonly choices: Choice[];
  private readonly battleMenu: boolean;

  constructor(private readonly s: State, private readonly p: Prompt, private readonly o: Observation,
    private readonly deck: DddDeck) {
    this.cards = s.cards.map(c => {
      const known = facts(c);
      return known.location === L.MZ && s.cards.some(spell => spell.location === L.SZ && face(spell) && o.equippedWith(known, spell))
        ? { ...known, equipped: true } : known;
    });
    this.own = s.turnPlayer === 0;
    this.hand = this.zone(L.HAND);
    this.field = this.zone(L.MZ);
    this.gy = this.zone(L.GY);
    this.banished = this.zone(L.BANISHED).filter(face);
    this.extraFace = this.zone(L.EXTRA).filter(c => c.position !== undefined && face(c));
    this.spells = this.zone(L.SZ);
    this.scales = this.spells.filter(isScale);
    this.contracts = this.spells.filter(c => CONTRACT.has(c.code) && face(c));
    this.foes = this.cards.filter(c => c.controller === 1 && (c.location === L.MZ || c.location === L.SZ));
    const pending = o.chain.filter(e => !e.solved && !e.negated);
    const top = pending.at(-1);
    this.enemy = top?.controller === 1 ? top : undefined;
    this.battle = !!(s.phase & BATTLE);
    this.choices = [...(p.choices ?? [])];
    this.battleMenu = p.opcode === 10 || p.opcode === 11 && (
      p.toM2 === true || this.choices.some(c => c.label === '攻击' || c.label === '直接攻击' ||
        !c.card && has([2, 3], c.value)) ||
      this.battle && !this.choices.some(c => !c.card && has([6, 7, 8], c.value) || c.card && (c.value & 0xffff) > 1));
    const addExit = (allowed: boolean | undefined, value: number, label: string) => {
      if (allowed && !this.choices.some(c => c.value === value && !c.card)) this.choices.push({ value, label });
    };
    if (p.opcode === 10 || p.opcode === 11) {
      if (this.battleMenu) addExit(p.toM2, 2, '进入主要阶段 2');
      else addExit(p.toBp, 6, '进入战斗阶段');
      addExit(p.toEp, this.battleMenu ? 3 : 7, '结束回合');
    }
    this.hint = typeof p.hint === 'number' ? p.hint : o.hint;
  }

  private zone(location: number) { return this.cards.filter(c => c.controller === 0 && c.location === location); }
  private detail(c: Card) { return facts(publicSelectionDetails(c, this.cards)); }
  private on(code: number) { return this.field.some(c => c.code === code && face(c) && !disabled(c)); }
  private inHand(code: number) { return this.hand.some(c => c.code === code); }
  private used(code: number, index = 0) { return this.o.used.has(code + ':' + index); }
  private left(code: number, extra = false) {
    const deck = extra ? this.deck.extra : this.deck.main;
    const known = this.cards.filter(c => c.code === code && c.controller === 0 &&
      (extra ? c.location !== L.EXTRA || c.position !== undefined && face(c) : c.location !== L.DECK)).length;
    const overlays = total(this.cards.filter(c => c.controller === 0), c =>
      c.overlays?.filter(overlay => overlay === code).length ?? 0);
    return Math.max(0, deck.filter(id => id === code).length - known - overlays);
  }
  private safeLife() {
    return this.on(C.darc);
  }
  private liability() {
    if (this.safeLife()) return 0;
    const prevention = this.scales.filter(c => has([C.copernicus, C.rage], c.code) && !disabled(c)).length;
    const burns = this.contracts.filter(c => !disabled(c)).map(c => burn(c.code)).sort((a, b) => b - a);
    return burns.slice(prevention).reduce<number>((a, b) => a + b, 0);
  }
  private danger() { return this.liability() >= this.s.lp[0]; }
  private costsDamage(damage: number) {
    return !this.safeLife() && this.s.lp[0] <= damage + this.liability();
  }
  private allowed(c: Card) {
    return (!this.o.ddOnly || DD.has(c.code)) && (!this.o.fiendOnly || c.race === FIEND);
  }
  private monsterEffectAllowed(c: Card) {
    return !this.o.impulse || !hasType(c, M) || !((c.attribute ?? 0) & IMPULSE_ATTRIBUTES);
  }
  private emptyMain() { return 5 - this.field.filter(c => c.sequence < 5).length; }
  private freeSpellColumns(columns: readonly number[] = SPELL_COLUMNS) {
    return columns.filter(i => !this.o.impermBlocks(i) && !this.spells.some(c => spellColumn(c.sequence) === i));
  }
  private threats() { return this.foes.filter(c => c.location === L.MZ && face(c)); }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(c, new Set(), { mode, targeted, cards: this.cards,
      chains: this.o.chain.filter(e => !e.solved && !e.negated).map(publicChain) });
  }
  private threat() {
    return this.enemy ? assessPublicEffect(publicChain(this.enemy),
      { cards: this.cards, phase: this.s.phase, turnPlayer: this.s.turnPlayer, lp: this.s.lp }).priority : 0;
  }
  private spellChain() {
    if (!this.enemy || this.enemy.location !== L.SZ) return false;
    const source = this.foes.find(c => same(c, this.enemy!) && c.code === this.enemy!.code);
    return !source || !hasType(source, M);
  }
  private machinexTarget() {
    if (!this.enemy) return false;
    if (this.enemy.location === L.MZ) return true;
    if (this.enemy.location !== L.SZ) return false;
    const source = this.foes.find(c => same(c, this.enemy!) && c.code === this.enemy!.code);
    const originalType = source?.originalType ?? PRINT[this.enemy.code]?.[0] ?? source?.type ?? 0;
    return !!(originalType & M) || !!((source?.type ?? 0) & PEND) ||
      !!(source && ((source.lscale ?? 0) > 0 || (source.rscale ?? 0) > 0));
  }
  private activeFoe(c: Card) {
    return this.enemy?.code === c.code && same(c, this.enemy) ? 160 : 0;
  }
  private negate(c: Card) {
    if (c.controller !== 1 || !face(c) || disabled(c)) return -400;
    return publicNegationTargetValue(c, { cards: this.cards,
      chains: this.o.chain.filter(e => !e.solved && !e.negated).map(publicChain) }) + this.activeFoe(c);
  }
  private stops() {
    return this.field.some(c => face(c) && !disabled(c) && (
      c.code === C.highCaesar && (c.overlays?.length ?? 2) > 0 ||
      c.code === C.machinex && ((c.overlays?.length ?? 0) >= 2 || this.contracts.length > 0) ||
      c.code === C.siegfried || c.code === C.highGenghis && this.own ||
      c.code === C.zeus && this.gy.some(x => DD.has(x.code)) && this.gy.some(x => CONTRACT.has(x.code)) ||
      DDD.has(c.code) && this.spells.some(x => x.code === C.headhunt)));
  }
  private taxRoom() {
    const hasNibiruAnswer = this.field.some(c =>
      c.code === C.highCaesar && face(c) && !disabled(c) && (c.overlays?.length ?? 2) > 0) ||
      [...this.spells, ...this.hand].some(c => c.code === C.called && !disabled(c) &&
        (c.location === L.HAND || !this.o.impermBlocks(spellColumn(c.sequence)))) &&
      this.cards.some(c => c.controller === 1 && c.location === L.GY && c.code === C.nibiru);
    if (!this.own || !this.o.taxes.size || this.o.enemyNibiruUsed || hasNibiruAnswer) return Infinity;
    const reserved = this.o.chain.filter(e => e.controller === 0 && !e.negated && !e.solved && !e.summonStarted &&
      (SINGLE_SUMMON_EFFECTS[e.code]?.includes(e.effect) ||
       e.code === C.gryphon && e.location === L.HAND ||
       e.code === C.fallen && e.targets.some(t => t.location === L.GY))).length;
    return Math.max(0, NIBIRU_THRESHOLD - 1 - this.o.summons[0] - reserved);
  }
  private tax(value: number, origins: readonly number[], payoff = false, special = true) {
    if (value <= 0) return value;
    if (special && this.taxRoom() < 1) return -220;
    const price = this.o.cost(origins, special);
    if (!price) return value;
    if (special && this.own && this.stops()) return -180;
    const budget = this.o.taxes.has(C.maxx) ? 3 : 2;
    if (special && !payoff && (this.o.taxDraws + price >= budget || this.taxRoom() === 1)) return -180;
    return value - price * (payoff ? 18 : 42) - (!payoff ? this.o.taxDraws * 28 : 0);
  }

  private scaleRange(a: Card, b: Card) {
    const side = (c: Card) => [4, 7].includes(c.sequence);
    const [left, right] = a.location === L.SZ && side(a) || b.location === L.SZ && !side(b) ? [b, a] : [a, b];
    const x = left.lscale ?? 0, y = right.rscale ?? 0;
    return [Math.min(x, y), Math.max(x, y)] as const;
  }
  private inScale(c: Card, a: Card, b: Card) {
    const [lo, hi] = this.scaleRange(a, b);
    return this.allowed(c) && (c.level ?? 0) > lo && (c.level ?? 0) < hi &&
      (DD.has(c.code) || ![a, b].some(x => has([C.kepler, C.copernicus], x.code)));
  }
  private pendulumValue(c: Card) {
    if (!this.allowed(c) || this.scales.length === 2 && !this.inScale(c, this.scales[0], this.scales[1])) return -Infinity;
    return this.reviveValue(c) + (c.location === L.EXTRA ? 22 : 0) + (c.code === C.count && this.threats().length >= 3 ? 45 : 0);
  }
  private scalePair(a: Card, b: Card) {
    const [lo, hi] = this.scaleRange(a, b);
    if (lo > 3 || hi < 8) return -Infinity;
    const pay = [...this.hand, ...this.extraFace].filter(c =>
      !sameCandidate(c, a) && !sameCandidate(c, b) && this.inScale(c, a, b));
    return 10 * (hi - lo) + total(pay, c => 24 + this.reviveValue(c) / 4) +
      Number(a.code === C.rage || b.code === C.rage) * (this.danger() ? 130 : 6) +
      Number(a.code === C.copernicus || b.code === C.copernicus) * (this.danger() ? 40 : 5) -
      Number(a.location === L.HAND && a.code === C.kepler || b.location === L.HAND && b.code === C.kepler) * 30;
  }
  private gilPair() {
    const pool = [...new Set(this.deck.main)].filter(id => DD.has(id) && this.left(id) > 0)
      .map(id => cardOf(id)).filter(c => hasType(c, PEND));
    return combination(pool, 2, 2, g => this.scalePair(g[0], g[1]));
  }
  private placeScale(c: Card) {
    if (!this.freeSpellColumns(SCALE_COLUMNS).length) return -200;
    if (c.code === C.rage && this.danger()) return 370;
    const mates = this.scales.length ? this.scales : this.hand.filter(x => DD.has(x.code) && hasType(x, PEND) && !sameCandidate(x, c));
    const pair = Math.max(-Infinity, ...mates.map(x => this.scalePair(c, x)));
    if (!Number.isFinite(pair)) return c.code === C.zero && this.left(C.gate) + this.left(C.zeroContract) > 0 ? 68 : -200;
    if (!this.scales.length && this.safeMaterials(C.gilgamesh) && this.gilPair() && !this.danger()) return -100;
    return (this.scales.length ? 135 : 82) + Math.min(55, pair / 4) + (c.code === C.zero ? 30 : 0);
  }

  private machinexScaleTarget(c: Card, other: Card) {
    if (c.controller !== 0 || !hasType(c, PEND) ||
        !(c.location === L.GY || c.location === L.MZ && face(c) && (!boss(c) || disabled(c)))) return -500;
    const machinex = this.scales.find(x => x.code === C.machinex && !same(x, other));
    if (!machinex) return -500;
    const replacement = { ...c, location: L.SZ, sequence: other.sequence };
    const pair = this.scalePair(machinex, replacement);
    return 65 + (Number.isFinite(pair) ? Math.min(150, pair / 2) : 0) +
      (c.location === L.GY ? 45 : this.material(c, C.machinex) / 4);
  }

  private removalCost(c: Card) {
    if (boss(c)) return -500;
    if (CONTRACT.has(c.code)) return (this.danger() ? 190 : 70) + burn(c.code) / 100 -
      (c.code === C.gate && !this.used(C.gate) && !this.danger() ? 65 : 0);
    if (isScale(c) && this.scales.length >= 2) return -145;
    if (c.code === C.zero && isScale(c)) return 125;
    if (c.code === C.tell || c.code === C.caesar) return 105;
    return DD.has(c.code) ? 45 - atk(c) / 250 : -45;
  }
  private reviveValue(c: Card) {
    return this.allowed(c) ? this.bodyValue(c) : -Infinity;
  }
  private bodyValue(c: Card) {
    switch (c.code) {
      case C.highCaesar: return 100; // Revived without material.
      case C.machinex: return this.contracts.length ? 180 : 90;
      case C.siegfried: return 175;
      case C.genghis: return 148;
      case C.alfred: return 118;
      case C.clovis: return 128;
      case C.gilgamesh: return this.scales.length === 0 ? 130 : 92;
      case C.kepler: return !this.inHand(C.gate) && !this.contracts.some(x => x.code === C.gate) ? 145 : 105;
      case C.copernicus: return this.gy.some(x => x.code === C.necro) ? 128 : 152;
      case C.gryphon: return c.location === L.GY ? 170 : 126;
      case C.engraver: return 158;
      case C.lance: case C.scale: return this.field.some(x => x.level === 6 && !boss(x)) ? 165 : 118;
      case C.orthros: return 113;
      default: return (DD.has(c.code) ? 85 : 62) + atk(c) / 90;
    }
  }
  private handValue(c: Card) {
    if (c.code === C.gate) return 155;
    if (c.code === C.fallen) return 150;
    if (CONTRACT.has(c.code)) return this.contracts.some(x => x.code === c.code) ? 55 : 115;
    if (SETTABLE.has(c.code)) return 105;
    if (c.code === C.kepler || c.code === C.copernicus) return this.o.normalUsed ? 100 : 143;
    if (c.code === C.swirl && this.hand.filter(x => DD.has(x.code)).length >= 2) return 145;
    if (c.code === C.gryphon) return 140;
    if (GENERIC_HANDTRAPS.has(c.code)) return 100;
    return this.bodyValue(c);
  }
  private search(c: Card, source: number) {
    const duplicate = Number(this.inHand(c.code)) * 85;
    if (source === C.albion && c.code === C.fallen) return 225 - duplicate;
    if (CONTRACT.has(c.code)) {
      const present = Number(this.contracts.some(x => x.code === c.code)) * 85;
      if (c.code === C.gate) return 178 - duplicate - present - Number(this.used(C.gate)) * 70;
      if (c.code === C.zeroContract) return 140 + Number(this.scales.some(x => x.code === C.zero)) * 45 - duplicate - present;
      return 102 - duplicate - present;
    }
    if (c.code === C.headhunt) return (this.field.some(x => DDD.has(x.code)) ? 190 : 115) - duplicate;
    if (c.code === C.sanct) return 190;
    if (c.code === C.rage && this.danger()) return 300;
    if (c.code === C.gryphon) return (this.field.some(x => DD.has(x.code)) ? 195 : 104) - duplicate;
    if (c.code === C.copernicus) return (this.o.normalUsed ? 105 : 162) - duplicate;
    if (c.code === C.kepler) return (this.o.normalUsed ? 100 : 168) - duplicate;
    if (c.code === C.zero) return (this.contracts.length || this.inHand(C.gate) ? 154 : 180) - duplicate;
    if (c.code === C.scale) return (this.field.some(x => DD.has(x.code)) ? 173 : 124) - duplicate;
    if (c.code === C.swirl) return (this.hand.some(x => DD.has(x.code)) ? 181 : 100) - duplicate;
    if (source === C.solomon && c.code === C.count && this.threats().length >= 3) return 190 - duplicate;
    return this.handValue(c) - duplicate;
  }
  private dump(c: Card) {
    if (c.code === C.albion) return this.gy.some(x => x.code === C.albion) ? 130 : 230;
    if (c.code === C.necro) return (this.gy.some(x => DD.has(x.code)) || this.field.length >= 2 ? 190 : 154) -
      Number(this.gy.some(x => x.code === C.necro) || this.used(C.necro)) * 140;
    if (c.code === C.lance) return (this.contracts.length ? 205 : 125) - Number(this.gy.some(x => x.code === C.lance)) * 150;
    if (c.code === C.apocalypse) return 141;
    if (c.code === C.defense && this.extraFace.length) return 135;
    if (c.code === C.gryphon) return 142;
    return DD.has(c.code) ? 90 : 45;
  }

  private material(c: Card, destination: number, source = destination) {
    if (c.controller !== 0) return -550;
    const protectedScore = guardBossCostScore(c, source, boss);
    if (protectedScore !== undefined) return protectedScore - 500;
    if (c.location === L.SZ && isScale(c)) return -350;
    if (c.location === L.GY || c.location === L.BANISHED) {
      if (c.code === C.necro && source === C.necro) return 140;
      if (c.code === C.lance && !this.used(C.lance, 1) && this.contracts.length) return -90;
      if (c.code === C.gryphon && this.on(C.genghis)) return -110;
      if (c.code === C.clovis || c.code === C.solomon || c.code === C.alfred) return 135;
      return 110 - Math.max(0, this.reviveValue(c)) / 3;
    }
    if (c.code === C.tell || c.code === C.caesar) return destination === C.machinex ? 144 : 175;
    if (c.code === C.gilgamesh) return (destination === C.machinex || destination === C.zeus) ? 154 : -175;
    if (c.code === C.swirl || c.code === C.necro) return 142;
    if (c.code === C.lance) return c.location === L.HAND ? 128 : 65;
    if (c.code === C.genghis && destination !== C.highCaesar && !this.used(C.genghis)) return 20;
    if (c.code === C.engraver && destination === C.requiem) return -50;
    if (c.code === SANCT_TOKEN) return 170;
    if (c.location === L.HAND) return 128 - Math.max(0, this.handValue(c)) / 2;
    return 130 - atk(c) / 45;
  }

  private fusionRecipe(code: number, g: readonly Card[]) {
    if (code === C.arc) {
      if (g.length !== 4 || g.some(c => c.race !== FIEND)) return false;
      return this.arcRecipe(g, [FUSION, SYNCHRO, XYZ, PEND]);
    }
    if (g.length !== 2) return false;
    if (code === C.albion) return g.some((c, i) => c.code === ALBAZ && g[1 - i].attribute === LIGHT);
    if (code === C.purple) return g.every(c => DDD.has(c.code));
    if (code === C.highGenghis) return g.every(c => DD.has(c.code)) && g.some(c => (c.level ?? 0) >= 5);
    return has([C.genghis, C.alfred, C.darc], code) && g.every(c => DD.has(c.code));
  }
  private arcRecipe(cards: readonly Card[], types: readonly number[]): boolean {
    return types.length === 0 || cards.some((c, i) => hasType(c, types[0]) &&
      this.arcRecipe(cards.filter((_, j) => i !== j), types.slice(1)));
  }
  private fusionPool(source: number) {
    if (source === C.swirl) return this.hand;
    if (source === C.necro) return this.gy;
    if (source === C.alfred) return [...this.hand, ...this.field, ...this.banished];
    if (source === C.forbidden) return [...this.hand, ...this.field];
    if (source === C.albion) return [...this.hand, ...this.field, ...this.gy];
    return [...this.field, ...this.gy];
  }
  private fusionPlan(code: number, source: number, pool = this.fusionPool(source), selected: readonly Card[] = [],
    protectBoard = true) {
    const size = code === C.arc ? 4 : 2;
    const viable = pool.filter(c => c.controller === 0 && (code === C.arc ?
      c.race === FIEND && hasType(c, FUSION | SYNCHRO | XYZ | PEND) :
      code === C.albion ? c.code === ALBAZ || c.attribute === LIGHT : DD.has(c.code)));
    const left = size - selected.length;
    if (left < 0) return undefined;
    return combination(viable, left, left, add => {
      const g = [...selected, ...add];
      if (source === C.swirl && !g.some(c => c.code === C.swirl) ||
          source === C.necro && !g.some(c => c.code === C.necro) ||
          source === C.forbidden && !g.some(c => c.location === L.MZ && DDD.has(c.code) && disabled(c)) ||
          !this.fusionRecipe(code, g)) return -Infinity;
      if (protectBoard && g.some(c => c.location === L.MZ && boss(c))) return -Infinity;
      return total(g, c => this.material(c, code, source));
    });
  }
  private bestFusion(source: number) {
    return Math.max(-Infinity, ...[...new Set(this.deck.extra)].filter(code =>
      (!has([C.albion, C.princess], code)) && hasType(cardOf(code), FUSION) && this.left(code, true) && this.allowed(cardOf(code, L.EXTRA)))
      .map(code => {
        const plan = this.fusionPlan(code, source);
        return plan ? this.fusionPayoff(code) : -Infinity;
      }));
  }
  private fusionPayoff(code: number) {
    switch (code) {
      case C.arc: return this.threats().length ? 325 + 15 * this.threats().length : 106;
      case C.darc: return this.danger() ? 390 : this.liability() >= 2000 ? 273 : 108;
      case C.highGenghis: return this.on(C.highGenghis) ? 76 : this.spellChain() ? 300 : 212;
      case C.genghis: return this.on(C.genghis) ? 72 : this.field.some(c => c.level === 6 && c.race === FIEND) ? 285 : 240;
      case C.alfred: return this.on(C.alfred) ? 70 : this.gy.some(c => CONTRACT.has(c.code)) ? 198 : 172;
      case C.purple: return this.threats().some(c => (c.position ?? 1) === P.ATTACK) ? 275 : 139;
      default: return 100;
    }
  }
  private summonRecipe(code: number, g: readonly Card[]) {
    if (code === C.arc) return this.fusionRecipe(code, g);
    if (code === C.princess) {
      const equips = this.spells.filter(c => face(c) && !!((PRINT[c.code]?.[0] ?? c.type ?? 0) & M));
      return g.length === 2 && g.some((c, i) => {
        const other = g[1 - i];
        return c.location === L.MZ && equips.some(e => this.o.equippedWith(c, e) ||
          e.code === C.requiem && !this.o.hasEquipTarget(e) && lightFiend(c) && !hasType(c, LINK) &&
          this.field.filter(x => lightFiend(x) && !hasType(x, LINK)).length === 1) &&
          (PRINT[other.code]?.[4] ?? other.race) === FIEND &&
          !!((PRINT[other.code]?.[0] ?? other.type ?? 0) & M);
      });
    }
    const target = cardOf(code, L.EXTRA);
    if (hasType(target, LINK)) {
      if (code === C.requiem) return g.length === 1 && lightFiend(g[0]) && g[0].location === L.MZ;
      const archetype = code === C.gilgamesh || code === C.zeus ? DD : DDD;
      if (g.length < 2 || g.some(c => !archetype.has(c.code))) return false;
      let levels = 1;
      for (const c of g) levels = (levels << 1) | (levels << (c.link || 1));
      return !!(levels & 1 << (target.link ?? 0));
    }
    if (hasType(target, SYNCHRO)) {
      const tuners = g.filter(c => hasType(c, TUNER));
      return g.length >= 2 && tuners.length === 1 && total(g, c => c.level ?? 0) === target.level &&
        (code !== C.siegfried || g.every(c => hasType(c, TUNER) || DD.has(c.code)));
    }
    if (hasType(target, XYZ)) {
      if (code === C.machinex && g.length === 1) return DDD.has(g[0].code);
      if (code === C.tell && g.length === 1) return DDD.has(g[0].code) && g[0].rank === 4;
      if (g.length !== 2 || !g.every(c => c.level === target.rank)) return false;
      if (code === C.highCaesar || code === C.machinex || code === C.caesar) return g.every(c => c.race === FIEND);
      return code !== C.kali && code !== C.solomon || g.every(c => DD.has(c.code));
    }
    return false;
  }
  private safeMaterials(code: number, offered?: readonly Card[], selected: readonly Card[] = []) {
    const source = offered ?? (code === C.arc ? [...this.field, ...this.gy] :
      code === C.princess ? [...this.field, ...this.hand, ...this.spells] : this.field);
    const candidates = source.filter(c => c.controller === 0 && (offered || (
      !(c.location === L.MZ && boss(c)) && (c.location !== L.MZ || face(c) || code === C.princess))));
    const size = code === C.arc ? 4 : hasType(cardOf(code), SYNCHRO) ? 5 : code === C.zeus ? 3 : 2;
    if (selected.length > size) return undefined;
    return combination(candidates, Math.max(0, 1 - selected.length), size - selected.length, add => {
      const g = [...selected, ...add];
      return this.summonRecipe(code, g) ? total(g, c => this.material(c, code)) - 35 * g.length : -Infinity;
    });
  }

  private normal(c: Card) {
    const freeTribute = c.code === C.bandit && this.field.length === 0;
    const rageTribute = c.code === C.rage && this.field.some(x => DD.has(x.code) && (x.level ?? 0) >= 5 && !boss(x));
    const tributeWaiver = DD.has(c.code) && this.scales.some(x => x.code === C.rage && !disabled(x));
    const blocked = guardNormalSummon(c.code, c.level ?? 0, freeTribute || rageTribute || tributeWaiver);
    if (blocked !== undefined) return blocked;
    switch (c.code) {
      case C.kepler: return this.used(C.kepler) ? 86 : this.inHand(C.gate) ? 194 : 248;
      case C.copernicus: return this.used(C.copernicus) ? 85 : this.inHand(C.lance) ? 222 : 235;
      case C.count: return 204;
      case C.scale: return 145 + Number(this.field.some(x => x.level === 6 && !boss(x))) * 98;
      case C.bandit: return this.field.length ? -250 : this.o.taxes.size ? 290 : 221;
      case C.rage: return rageTribute && this.s.turn > 1 ? 125 : -230;
      case C.gryphon: return this.field.some(x => DD.has(x.code)) ? 96 : 156;
      case C.lance: return this.field.some(x => x.level === 6 && !boss(x)) ? 239 : 95;
      case C.defense: case C.orthros: return this.scales.length || this.field.length ? 146 : 70;
      case C.necro: case C.swirl: return this.field.some(x => DD.has(x.code)) ? 120 : -120;
      default: return tributeWaiver && (c.level ?? 0) >= 5 ? 143 : -250;
    }
  }
  private engraverRevival(): number {
    if (this.o.ddOnly || this.used(C.engraver, 2) || !this.allowed(cardOf(C.engraver)) || !this.emptyMain() ||
        !this.gy.some(x => x.code !== C.engraver && lightFiend(x))) return -190;
    const mate = this.field.some(x => !boss(x) && x.level === 6) ||
      this.inHand(C.lance) && !this.o.normalUsed || this.inHand(C.scale) && this.field.some(x => DD.has(x.code));
    const caesar = this.left(C.highCaesar, true) > 0 && this.allowed(cardOf(C.highCaesar, L.EXTRA));
    return this.tax(mate && caesar ? 338 : 258, [L.GY]);
  }

  private sideRoute() {
    if (this.o.ddOnly) return false;
    const smithContinuation = this.gy.some(c => c.code === C.engraver) && this.engraverRevival() >= 300;
    const smith = this.left(C.requiem, true) > 0 && this.allowed(cardOf(C.requiem, L.EXTRA)) &&
      (this.inHand(C.engraver) || this.left(C.engraver) > 0) &&
      (this.field.some(c => lightFiend(c) && !boss(c)) ||
        (this.inHand(C.sanct) || this.inHand(C.engraver) && !this.used(C.engraver) &&
          this.left(C.sanct) > 0 && !this.drawIsLocked()));
    const ecclesia = !this.o.fiendOnly && this.left(C.ecclesia, true) > 0 &&
      (this.safeMaterials(C.ecclesia) && !this.safeMaterials(C.siegfried) ||
       this.inHand(C.fallen) && this.field.some(c => !boss(c) && c.level === 6) &&
       (this.gy.some(c => hasType(c, TUNER) && c.level === 2) || this.inHand(C.lance) && !this.o.normalUsed));
    return !!(smith || smithContinuation || ecclesia);
  }
  private special(c: Card, pendulum: boolean) {
    if (pendulum) {
      const candidates = [...this.hand, ...this.extraFace].filter(x => this.pendulumValue(x) > 0);
      if (!candidates.length || this.scales.length !== 2) return -250;
      const origins = candidates.some(x => x.location === L.HAND && !this.o.cost([L.HAND])) ? [L.HAND] :
        candidates.some(x => x.location === L.EXTRA && !this.o.cost([L.EXTRA])) ? [L.EXTRA] : candidates.map(x => x.location);
      return this.tax(224 + Math.min(60, candidates.length * 15), origins);
    }
    if (!this.allowed(c)) return -500;
    const generic = guardTurnOneExtraSummon(c.code, this.s.turn);
    if (generic !== undefined) return generic;
    const plan = this.safeMaterials(c.code);
    if (!plan) return -300;
    const live = !this.on(c.code);
    const threatCount = this.threats().filter(x => !disabled(x)).length;
    const dddScale = this.freeSpellColumns(SCALE_COLUMNS).length === 2 && this.gilPair() && !this.costsDamage(1000);
    let value: number;
    let payoff = false;
    switch (c.code) {
      case C.requiem: value = this.left(C.engraver) || this.inHand(C.engraver) ? 342 : -200; break;
      case C.princess: value = this.field.some(x => x.level === 6 && x.code !== C.engraver && !boss(x)) ||
        this.gy.some(x => x.code === C.engraver) ? 287 : 195; break;
      case C.gilgamesh: value = dddScale ? this.sideRoute() ? 201 : 288 :
        this.left(C.machinex, true) && !this.on(C.machinex) && this.contracts.length ? 152 : -140; break;
      case C.highCaesar: value = live ? 345 : -170; payoff = live; break;
      case C.siegfried: value = live ? 308 : -170; payoff = live; break;
      case C.machinex: {
        const mats = plan.group[0]?.overlays?.length ?? 0;
        payoff = live && (this.contracts.length > 0 || mats > 0 || plan.group.length > 1);
        value = !live ? -200 : payoff ? 244 : this.s.turn > 1 ? 134 : 83;
        if (plan.group.some(x => x.code === C.gilgamesh) && this.extraFace.length && !this.o.taxes.size &&
            !this.field.some(x => x.code === C.zeus) && !this.stops()) value -= 85;
        break;
      }
      case C.clovis: value = this.banished.some(x => DD.has(x.code)) ||
        this.contracts.length && this.gy.some(x => DD.has(x.code)) ? 278 : 144; break;
      case C.solomon: value = live ? 236 : -100; break;
      case C.caesar: value = live ? 202 : -100; break;
      case C.tell: value = live && (this.left(C.machinex, true) || this.left(C.gilgamesh, true) || threatCount) ? 196 : -125; break;
      case C.zeus: value = live && (this.gy.some(x => DD.has(x.code)) && this.gy.some(x => CONTRACT.has(x.code)) ||
        this.extraFace.length && this.scales.length === 2) ? 252 : -125; payoff = value > 0; break;
      case C.kali: value = this.s.turn > 1 && this.foes.length >= 2 ? 325 + threatCount * 10 -
        this.field.filter(boss).length * 45 : -180;
        payoff = value > 0; break;
      case C.arc: value = this.fusionPayoff(c.code); payoff = threatCount > 0; break;
      case C.ecclesia: value = this.gy.some(x => x.code === C.albion) && this.foes.length ? 314 :
        this.inHand(C.fallen) || this.gy.some(x => x.code === C.albion) ? 255 : -130; break;
      default: return -300;
    }
    return this.tax(value, [L.EXTRA], payoff);
  }

  private infer(c: Card, desc = 0): number {
    const n = indexOf(c.code, desc);
    if (n >= 0 || desc >= 4096) return n;
    const zone = c.location;
    const monster = zone === L.MZ, scale = zone === L.SZ;
    const grave = zone === L.GY, extra = zone === L.EXTRA, banished = zone === L.BANISHED;
    const hand = zone === L.HAND, standby = this.s.phase === STANDBY;
    const destroyedMonster = c.code === C.zero && this.o.justDestroyedFromMonster(c);
    switch (c.code) {
      case C.gilgamesh: return monster ? 0 : 1;
      case C.scale: return scale ? 0 : hand ? 1 : monster ? 2 : 3;
      case C.count: return scale ? 0 : hand ? 1 : 2;
      case C.zero: return scale ? 0 : extra && !destroyedMonster ? 1 : extra || grave || banished || monster ? 2 : -1;
      case C.albion: return grave ? 1 : 0;
      case C.highCaesar: return grave ? 2 : 0;
      case C.machinex: return scale ? 1 : standby && !this.enemy ? 3 : 2;
      case C.gate:
        return scale && face(c) ? standby ? 1 : this.p.opcode === 12 || desc !== 0 ? 0 : -1 : -1;
      case C.zeroContract: return scale && face(c) ? standby ? 1 : this.p.opcode === 12 || desc !== 0 ? 0 : -1 : -1;
      case C.forbidden: return scale && face(c) && standby ? 2 : -1;
      case C.swirl: return grave ? 1 : 0;
      case C.genghis: return monster ? 0 : 1;
      case C.highGenghis: return this.spellChain() ? 1 : 0;
      case C.clovis: return banished ? 1 : 0;
      case C.caesar: return grave ? 1 : 0;
      case C.siegfried: return grave ? 1 : 0;
      case C.alfred: return banished ? 1 : 0;
      case C.solomon: return banished ? 1 : this.battle && this.p.opcode === 12 ? 2 : 0;
      case C.tell: return grave ? 2 : 1;
      case C.arc: return scale ? 0 : monster ? 1 : 2;
      case C.purple: return scale ? 0 : !monster ? 3 : this.battle ? 2 : 1;
      case C.gryphon:
        if (hand || scale) return 0;
        return has([L.HAND, L.EXTRA], this.o.summonOrigin(c) ?? 0) || this.o.intent?.pendulum ? 1 : 2;
      case C.ragnarok: return scale ? 0 : monster ? this.p.opcode === 11 ? 2 : 1 : -1;
      case C.rage: return monster ? this.battle ? 5 : 3 : -1;
      case C.kepler: case C.copernicus: return hand ? -1 : 0;
      case C.orthros: return hand ? 1 : 0;
      case C.thomas: return scale ? 0 : monster ? 1 : -1;
      case C.lance: return grave ? 1 : 0;
      case C.defense: return grave ? 2 : 0;
      case C.engraver: return hand ? 0 : grave ? 2 : 1;
      case C.requiem: return grave ? 1 : 0;
      case C.sanct: return grave || banished ? 1 : 0;
      case C.ecclesia: return grave ? 1 : 0;
      case C.zeus: return this.enemy?.location === L.HAND ? 1 : 0;
      case C.kali: return this.battle || this.enemy || !this.own ? 0 : 1;
      case C.bandit: return this.enemy ? 1 : 2;
      case C.apocalypse: return scale ? 0 : hand || grave ? 1 : -1;
      case C.mastery: return grave ? 1 : 0;
      case PUNISHER: return this.s.phase === BATTLE_START || this.battle && this.p.opcode === 12 ? 1 : 0;
      case C.necro: case C.princess: case C.fallen: case C.talent: case C.headhunt: case C.evenly:
      case C.called: case C.crossout: case C.impulse: case C.darc: case ALBAZ: return 0;
      default: return GENERIC_HANDTRAPS.has(c.code) ? 0 : -1;
    }
  }

  private source(a: Actor) {
    return a.card ?? this.cards.find(c => c.controller === 0 && c.code === a.code) ?? cardOf(a.code, L.MZ);
  }

  private actor(): Actor {
    const direct = resolvePromptCardCode(this.p);
    const wireDesc = this.p.description ?? 0;
    const cardDesc = descNumber(this.p.card?.description);
    const desc = indexOf(direct, wireDesc) >= 0 ? wireDesc : cardDesc || wireDesc;
    const index = indexOf(direct, desc);
    const encoded = Math.floor(desc / 16);
    const intent = this.o.intent;
    const link = this.o.resolving;
    const from = (link: Chain): Actor => {
      const card = this.cards.find(x => same(x, link) && x.code === link.code) ??
        facts({ code: link.code, controller: link.controller, location: link.location, sequence: link.sequence });
      return { code: link.code, index: link.effect >= 0 ? link.effect : this.infer(card, link.desc), card };
    };
    if (direct) {
      if (index >= 0) return { code: direct, index, card: this.p.card && this.detail(this.p.card) };
      if (intent?.code === direct && intent.action === 'activate' &&
          (!this.p.card || !intent.card || same(this.p.card, intent.card)))
        return { ...intent, card: this.p.card ? this.detail(this.p.card) : intent.card };
      if (link?.code === direct) return from(link);
      const card = this.p.card ? this.detail(this.p.card) :
        this.cards.find(c => c.code === direct && c.controller === 0 && (!link || same(c, link)));
      return { code: direct, index: card ? this.infer(card, desc) : index, card };
    }
    if (KNOWN.has(encoded) || encoded === PUNISHER) return { code: encoded, index: desc % 16 };
    if (link) return from(link);
    if (intent) return intent;
    const top = this.o.chain.findLast(e => !e.solved && !e.negated);
    if (top) return from(top);
    return { code: this.o.hintSource, index: -1 };
  }

  private drawIsLocked() {
    return this.o.droll || this.o.chain.some(e => e.code === C.droll && !e.negated && !e.solved);
  }
  private effect(c: Card, n: number, strict = false, desc = 0): number {
    const id = c.code;
    // Caesar's Battle Phase revival registers a separate continuous player
    // effect. The Standby Phase prompt processes its already-incurred damage.
    if (id === C.caesar && n === 2) return 210;
    if (disabled(c) || !this.monsterEffectAllowed(c)) return -500;
    const guard = guardGenericEffectYn(id, desc, { hasFoeFaceUpMonster: this.threats().length > 0,
      hasFoeAnyCard: this.foes.length > 0, foeGyLength: this.cards.filter(x => x.controller === 1 && x.location === L.GY).length });
    if (guard !== undefined) return guard ? 100 : -300;
    if (c.location === L.SZ && this.o.impermBlocks(spellColumn(c.sequence))) return -500;
    if (c.location === L.HAND && (BACKROW.has(id) || hasType(c, SPELL_TRAP)) &&
        !this.freeSpellColumns().length) return -500;
    const opposing = !!this.enemy;
    const opponentMonster = this.enemy && (this.enemy.location !== L.SZ || !this.spellChain());
    const target = this.threats().some(x => this.negate(x) > 0);
    const extra = this.left(C.highCaesar, true) && this.field.some(x => x.race === FIEND && x.level === 6 && !boss(x));
    const extend = (score: number, origin: number, summon = c) =>
      this.allowed(summon) && this.emptyMain() > 0 ? this.tax(score, [origin]) : -260;
    const activeSpell = c.location === L.HAND || (c.position ?? 0) & P.FACE_DOWN;
    const fusion = (source: number, bonus = 0) => {
      const value = this.bestFusion(source);
      if (!Number.isFinite(value)) return -240;
      return this.tax(value + bonus, [L.EXTRA], value >= 325 || this.danger());
    };
    if (GENERIC_HANDTRAPS.has(id)) {
      if (has([C.fuwalos, C.purulia, C.droll, C.maxx, C.veiler, C.nibiru], id) &&
          !guardHandTrapPhase(id, this.own, this.s.phase, this.s.phase === END)) return -200;
      switch (id) {
        case C.ash: return opposing ? 208 + this.threat() : -180;
        case C.imperm: case C.veiler:
          return target && (opposing && this.enemy?.location === L.MZ || !this.own && id === C.veiler ||
            this.own && !opposing && id === C.imperm && this.threats().some(x => this.negate(x) >= 80)) ? 218 : -180;
        case C.droll: return !this.drawIsLocked() ? 212 : -180;
        case C.maxx: return this.s.phase < 8 || opposing && this.enemy && publicEffectSpecialSummons(publicChain(this.enemy)) ? 221 : -185;
        case C.fuwalos: case C.purulia: return !this.drawIsLocked() && !this.field.length && !this.spells.length ? 191 : -175;
        case C.nibiru:
          return this.threats().length >= 2 && !this.field.some(boss) &&
            (this.o.summons[1] >= 7 || this.s.phase !== MAIN1 || this.threats().length >= 3 || this.enemy?.location === L.EXTRA)
            ? this.tax(300, [L.HAND], true) : -190;
      }
    }
    if (hasType(c, PEND) && c.location === L.HAND && (desc === 1160 || desc < 4096 && n < 0))
      return this.placeScale(c);
    switch (id) {
      case C.kepler: return this.drawIsLocked() ? -160 : 268;
      case C.gate:
        if (n === 1) return -180;
        if (n === 0) return this.drawIsLocked() ? -150 : 285;
        return this.own && activeSpell && !this.drawIsLocked() &&
          !this.contracts.some(x => x.code === id) && (!this.danger() || this.on(C.siegfried)) ? 256 : -200;
      case C.zeroContract:
        if (n === 1) return -180;
        if (n < 0) return activeSpell && this.own && !this.costsDamage(1000) &&
          (this.field.some(x => DD.has(x.code) && !boss(x)) || this.scales.length) ? 225 : -140;
        return this.own && n === 0 && !this.sideRoute() &&
          [...this.field, ...this.scales].some(x => DD.has(x.code) && this.removalCost(x) > 0)
          ? this.tax(273 + Number(extra) * 18, [L.DECK]) : -220;
      case C.forbidden:
        if (n === 2) return -180;
        if (n === 1) return fusion(id);
        if (n === 0) return extend(180, L.HAND, this.hand.find(x => DDD.has(x.code)) ?? c);
        return this.own && activeSpell && !this.costsDamage(2000) && this.hand.some(x => DDD.has(x.code)) ? 151 : -200;
      case C.zero:
        if (n === 0) return (this.left(C.gate) || this.left(C.zeroContract) || this.left(C.forbidden)) &&
          this.contracts.length < 3 && this.freeSpellColumns().length ? 274 : -150;
        if (n === 1) return this.allowed(c) ? this.tax(231, [L.EXTRA]) : -250;
        if (n === 2) return this.placeScale(c);
        break;
      case C.copernicus:
        if (c.location === L.SZ) return !this.safeLife() && (this.danger() || this.s.lp[0] <= 2500 ||
          this.o.resolving?.controller === 1) ? 210 : -160;
        return this.deck.main.some(code => (DD.has(code) || CONTRACT.has(code)) && code !== id && this.left(code) > 0) ? 256 : -160;
      case C.swirl:
        return n === 1 ? extend(this.hand.some(x => x.code === C.count || x.code === C.zero) ? 271 : 219, L.HAND,
          this.hand.find(x => DD.has(x.code)) ?? c) : fusion(id, 35);
      case C.necro: return fusion(id, 16);
      case C.gryphon:
        if (n === 0 && c.location === L.SZ) {
          const gain = 500 * new Set([...this.gy, ...this.contracts].filter(x => CONTRACT.has(x.code)).map(x => x.code)).size;
          return this.s.turn > 1 && this.mainBattleGain(gain) && (this.scales.length < 2 || this.battle) ? 194 : -180;
        }
        if (n === 0) return extend(this.on(C.genghis) || this.on(C.highGenghis) ? 282 : this.scales.length ? 179 : 220, L.HAND);
        if (n === 1) return !this.drawIsLocked() && this.hand.some(x =>
          (DD.has(x.code) || CONTRACT.has(x.code)) && this.material(x, 0) >= 65) ? 154 : -170;
        if (n === 2) return !this.drawIsLocked() ? 263 : -130;
        break;
      case C.scale:
        if (n === 0) return this.scales.some(x => (x.lscale ?? 0) > 0 && (x.lscale ?? 0) <= 3) ? 120 : -180;
        if (n === 1) return extend(this.field.some(x => x.level === 6 && !boss(x)) ? 284 : 216, L.HAND);
        if (n === 2) return this.levelScore(c, 4) > this.levelScore(c, 2) ? 207 : -155;
        if (n === 3) return this.field.some(x => hasType(x, PEND) && !boss(x) && !has([C.genghis, C.clovis], x.code)) ? 151 : -160;
        break;
      case C.count:
        if (n === 0) return this.threats().length >= 3 ? 335 : -170;
        if (n === 1) return this.hand.some(x => x.code !== id && DD.has(x.code) && this.material(x, 0) >= 65)
          ? extend(this.on(C.genghis) ? 260 : 167, L.HAND) : -165;
        if (n === 2) return !this.drawIsLocked() ? 247 : -180;
        break;
      case C.lance:
        if (n === 0) return this.levelChoice().score > 0 ? 272 : -160;
        return this.contracts.some(x => this.removalCost(x) > 0) ?
          extend(this.danger() ? 370 : extra ? 302 : 220, L.GY) : -220;
      case C.gilgamesh:
        if (n === 0) return this.freeSpellColumns(SCALE_COLUMNS).length === 2 && this.gilPair() && !this.costsDamage(1000) &&
          !this.sideRoute() ? 300 : -250;
        if (n === 1) return this.tax(246, this.gy.some(x => DDD.has(x.code)) ? [L.GY] : [L.EXTRA], true);
        break;
      case C.genghis:
      case C.highGenghis:
        if (n === 1) return id === C.genghis ? !this.drawIsLocked() ? 190 : -190 :
          this.own && this.spellChain() ? 390 : -180;
        return this.gy.some(x => DD.has(x.code) && this.allowed(x)) ? this.tax(286, [L.GY]) : -190;
      case C.alfred:
        if (n === 0) return fusion(id);
        if (n === 1) return this.freeSpellColumns().length > 0 && [...this.gy, ...this.banished].some(x => CONTRACT.has(x.code) &&
          !this.contracts.some(y => y.code === x.code) && (!this.costsDamage(burn(x.code)) || this.safeLife())) ? 208 : -170;
        break;
      case C.clovis:
        if (n === 0) return this.banished.some(x => DD.has(x.code)) ?
          this.tax(276, this.contracts.length && this.gy.some(x => DD.has(x.code)) ? [L.GY] : [L.BANISHED]) : this.tax(264, [L.GY]);
        return this.s.turn > 1 && this.foes.some(x => x.location === L.MZ && ((x.position ?? 0) & 12)) ? 134 : -170;
      case C.solomon:
        if (n === 0) return !this.drawIsLocked() ? 265 : -190;
        if (n === 1) return this.s.turn > 1 && this.threats().length > 0 && this.field.some(x => DD.has(x.code) && atk(x) >= 1700) ? 163 : -150;
        if (n === 2) return 200;
        break;
      case C.caesar:
        if (n === 0) return this.battle && !this.o.taxes.size && this.field.some(x => x.code !== id && boss(x)) &&
          !this.costsDamage(1000) && !opposing ? 118 : -170;
        if (n === 1) return !this.drawIsLocked() ? 227 : -190;
        break;
      case C.highCaesar:
        if (n === 0) return opposing && this.threat() >= 52 ? 370 + Number(publicEffectSpecialSummons(publicChain(this.enemy!))) * 35 : -240;
        if (n === 2) return !this.drawIsLocked() ? 230 : -190;
        break;
      case C.siegfried:
        if (n === 1) return this.contracts.length ? 200 : -170;
        if (this.own && this.s.phase === STANDBY && this.danger() && this.o.chain.some(e =>
            e.controller === 0 && CONTRACT.has(e.code) && !e.negated && !e.solved)) return 520;
        return this.spellChain() && this.threat() >= 54 ? 387 :
          !this.own && this.foes.some(x => x.location === L.SZ && face(x) && this.negate(x) >= 90) ? 149 : -190;
      case C.machinex:
        if (n === 1) {
          const other = this.scales.find(x => !same(x, c) && x.code !== id);
          const value = other && Math.max(0, ...[...this.field, ...this.gy].map(x => this.machinexScaleTarget(x, other)));
          return other && value && this.emptyMain() >= 1 && this.allowed(other) ?
            this.tax(115 + value / 2 + this.bodyValue(other) / 4, [L.SZ]) : -165;
        }
        if (n === 2) return this.machinexTarget() &&
          ((c.overlays?.length ?? 0) >= 2 || this.contracts.length) ? (this.danger() ? 470 : 367) : -210;
        if (n === 3) return this.own && !this.contracts.length && (c.overlays?.length ?? 0) < 2 &&
          this.scales.length === 1 && this.placeScale(c) > 0 ? 135 : -185;
        break;
      case C.zeus:
        if (n === 0) return !this.used(C.zeus) && this.scales.length === 2 && this.extraFace.length > 0 &&
          this.emptyMain() >= 1 && this.contracts.some(x => this.removalCost(x) >= 55) ? 188 : -160;
        if (n === 1) return opposing && this.enemy?.location === L.HAND ? 418 : -240;
        break;
      case C.tell:
        if (n === 1) return this.threats().length || this.s.lp[1] <= 1000 && this.field.some(x => !boss(x)) ? 255 : -220;
        if (n === 2) return 251;
        break;
      case C.kali:
        if (n === 0) return this.foes.filter(x => x.location === L.SZ).length >
          this.spells.filter(x => !CONTRACT.has(x.code) || !this.danger()).length ? 345 : -215;
        if (n === 1) return this.gy.some(x => CONTRACT.has(x.code) && !this.contracts.some(y => y.code === x.code)) &&
          !this.danger() ? 139 : -180;
        break;
      case C.arc:
        if (n === 0) return this.contracts.length && (this.danger() || this.extraFace.some(x => x.code === C.purple)) ? 229 : -175;
        if (n === 1) return this.threats().some(x => !disabled(x) && hasType(x, EFFECT)) ? 348 : -210;
        if (n === 2) return this.placeScale(c);
        break;
      case C.darc: return -200; // Continuous replacement has no optional activation.
      case C.purple:
        if (n === 1) return this.threats().some(x => ((x.position ?? 0) & 3) && this.removal(x) > 0) ? 311 : -200;
        if (n === 2) return this.battle && this.threats().some(x => atk(x) > (x.baseAttack ?? atk(x))) ? 167 : -170;
        if (n === 3) return this.placeScale(c);
        if (n === 0) return this.battle && this.threats().length ? 175 : -180;
        break;
      case C.orthros:
        if (n === 0) return this.foes.some(x => x.location === L.SZ && this.removal(x) > 0) &&
          [...this.contracts, ...this.scales, ...this.field].some(x => x.code !== id && this.removalCost(x) > 0) ? 278 : -215;
        if (n === 1) return this.sideRoute() && !this.o.fiendOnly ? -180 : extend(210, L.HAND);
        break;
      case C.ragnarok:
        if (n === 0) return this.costsDamage(1000) || (this.s.turn > 1 && this.own && this.directLethal()) ? -185 : this.tax(213, [L.GY]);
        if (n === 1) return this.tax(255, [L.GY]);
        if (n === 2) return this.threats().some(x => this.removal(x, 'banish') > 0) && this.field.some(x => x.code !== id && DD.has(x.code) && !boss(x)) ? 286 : -180;
        break;
      case C.apocalypse:
        if (n === 0) return this.gy.filter(x => DD.has(x.code) && this.material(x, 0) >= 55).length >= 2 &&
          this.scales.length < 2 ? extend(168, L.SZ) : -190;
        if (n === 1) return !this.own && this.spells.filter(x => face(x) && this.removalCost(x) > 0).length >= 2 &&
          (this.danger() || !this.field.length || this.enemy?.targets.some(t => this.spells.some(x => same(t, x)))) ?
          extend(239, c.location) : -190;
        break;
      case C.rage:
        if (n === 3) return this.s.turn > 1 && this.field.some(x => x.code !== id && !boss(x) && atk(x) <= 1500) &&
          this.foes.length && (this.foes.some(x => x.location === L.SZ) || this.threats().length) ? 197 : -185;
        if (n === 5) return this.battle && c.location === L.MZ && this.rageBoost(c) > 0 ? 250 : -170;
        break;
      case C.thomas:
        if (n === 0) return this.extraFace.some(x => x.code !== id && DD.has(x.code)) && !this.drawIsLocked() ? 178 : -160;
        if (n === 1) return this.scales.some(x => this.removalCost(x) > 0) && this.deck.main.some(x =>
          DDD.has(x) && PRINT[x]?.[1] === 8 && this.left(x) > 0) && !this.directLethal() ? this.tax(181, [L.DECK]) : -200;
        break;
      case C.defense:
        if (n === 0) return this.scales.some(x => this.removalCost(x) > 0) && this.emptyMain() > 0 ? this.tax(180, [L.SZ]) : -170;
        if (n === 1) return this.s.turn > 1 && this.field.some(x => DDD.has(x.code) && atk(x) >= 2100) &&
          this.foes.some(x => x.location === L.SZ) ? 151 : -180;
        if (n === 2) return !this.drawIsLocked() ? 173 : -170;
        break;
      case C.engraver:
        if (n === 0) return !this.o.ddOnly && this.left(C.sanct) && !this.inHand(C.sanct) &&
          !this.drawIsLocked() ? 317 : -120;
        if (n === 1) return this.threats().some(x => this.removal(x, 'send') > 0) ? 298 : -195;
        if (n === 2) return this.engraverRevival();
        break;
      case C.sanct:
        if (n === 1) return this.left(C.requiem, true) > 0 && !this.o.ddOnly ? 175 : -170;
        return !this.o.ddOnly && this.left(C.requiem, true) && (this.own || this.s.phase === END)
          ? extend(328, 0, cardOf(SANCT_TOKEN)) : -205;
      case C.requiem:
        if (n === 0) return !this.o.ddOnly && (this.left(C.engraver) || this.inHand(C.engraver)) ?
          this.tax(356, this.inHand(C.engraver) && this.o.cost([L.DECK]) ? [L.HAND] : [L.DECK]) : -205;
        if (n === 1) return !this.o.ddOnly && this.left(C.princess, true) > 0 &&
          this.field.some(x => lightFiend(x) && !hasType(x, LINK)) ? 321 : -190;
        break;
      case C.princess: return n === 0 && (!this.drawIsLocked() || this.spells.length < 5) ? 180 : -170;
      case C.fallen: {
        const removal = this.left(C.albion, true) > 0 && this.foes.some(x => face(x) && this.removal(x) > 0);
        const revival = this.fallenRevival();
        return revival >= 300 ? this.tax(revival, [L.GY], true) : removal ? 316 + Number(opposing) * 25 :
          revival > 110 && (this.own || this.s.phase === END || opposing) ? this.tax(264, [L.GY]) :
          this.left(C.albion, true) > 0 && this.scales.some(x => x.code === C.zero) &&
          this.contracts.some(x => this.removalCost(x) > 100) ? 183 : -210;
      }
      case C.ecclesia:
        if (n === 0) return !this.o.ddOnly && !this.o.fiendOnly &&
          this.gy.some(x => x.code === ALBAZ) && (this.threats().some(x => x.attribute === LIGHT) ||
            this.enemy?.targets.some(x => same(c, x))) ? this.tax(this.own ? 243 : 270, [L.GY]) : -180;
        if (n === 1) return this.foes.some(x => this.removal(x, 'return') > 0) &&
          this.gy.some(x => x.code === C.albion) ? 319 : -185;
        break;
      case C.albion:
        if (n === 0) return fusion(id);
        if (n === 1) return this.left(C.fallen) > 0 ? 230 : -175;
        break;
      case C.headhunt: return this.field.some(x => DDD.has(x.code) && face(x)) &&
        this.threats().some(x => this.removal(x, 'send') > 0) && (this.own || opposing || this.threats().length >= 2) ? 319 : -195;
      case C.impulse: return opposing && !(c.location === L.HAND && this.sideRoute() && this.threat() < 90) ? 323 : -190;
      case C.called: {
        const chains = this.calledChains();
        return this.cards.some(x => this.calledValue(x, chains) >= 500) ? 438 :
          !this.own && this.enemy && publicEffectSpecialSummons(publicChain(this.enemy)) &&
            this.cards.some(x => this.calledValue(x, chains) >= 95) ? 243 : -195;
      }
      case C.crossout: return this.enemy && this.left(this.enemy.code) > 0 ? 431 : -230;
      case C.evenly: return this.foes.length >= this.field.length + this.spells.length + (c.location === L.HAND ? 2 : 1) ? 402 : -190;
      case C.bandit:
        if (n === 1) return opponentMonster && has([L.HAND, L.GY, L.BANISHED], this.enemy!.location) ? 402 : -210;
        if (n === 2) return this.battle && this.threats().some(x => (x.position ?? 0) === 1 &&
          (x.defense ?? 0) < atk(c) && atk(x) >= atk(c)) ? 243 : -200;
        break;
      case C.talent: return this.own ? 298 : -180;
      case C.mastery:
        if (n === 1) return !this.drawIsLocked() ? 179 : -170;
        return this.hand.some(x => x.code !== id && (x.code === C.necro || x.code === C.lance || x.code === C.engraver ||
          this.hand.filter(y => y.code === x.code).length > 1)) && this.left(C.zero) && !this.inHand(C.zero) &&
          !this.drawIsLocked() ? 205 : -185;
      case ALBAZ: return this.allowed(c) && this.left(C.albion, true) && this.hand.length > 0 &&
        this.threats().some(x => x.attribute === LIGHT) ? this.tax(320, [L.EXTRA], true) : -220;
      case PUNISHER:
        if (n === 1) return c.location === L.MZ && this.battle && this.s.lp[0] !== this.s.lp[1] ? 285 : -170;
        if (n === 0) return this.own && c.location === L.MZ && this.s.lp[0] > 1000 + this.liability() &&
          this.field.some(x => !same(x, c) && !boss(x)) &&
          this.foes.some(x => this.removal(x, 'banish') > 0) ? 305 : -200;
        break;
    }
    if (strict) fail('unmapped effect ' + id + '/' + n + ' (description ' + desc + ')');
    return -600;
  }

  private calledChains() {
    return this.o.chain.filter(e => !e.solved && !e.negated && !(e.controller === 0 && e.code === C.called)).map(publicChain);
  }

  private calledValue(c: Card, chains: PublicEffect[]) {
    if (c.controller !== 1 || c.location !== L.GY || !hasType(c, M)) return -Infinity;
    const revival = chains.at(-1);
    if (revival?.owner === 1 && publicEffectRevivesFromGrave(revival) &&
        revival.targets?.length === 1 && same(c, revival.targets[0])) return 1000;
    return publicGraveRemovalValue(c, { cards: this.cards, chains }) +
      Number(chains.some(e => e.owner === 1 && e.card === c.code)) * 500;
  }

  private fallenRevivalValue(c: Card) {
    if (!hasType(c, M) || !this.allowed(c) || c.location !== L.GY || c.controller === 0 && c.code === C.albion) return -Infinity;
    if (c.controller === 0) return this.reviveValue(c);
    const contested = this.o.chain.some(link => link.controller === 1 && !link.negated && !link.solved &&
      publicEffectRevivesFromGrave(publicChain(link)) && link.targets.some(t => same(t, c)));
    return (contested ? 310 : 60) + publicGraveRemovalValue(c, { cards: this.cards }) / 2 + atk(c) / 60;
  }
  private fallenRevival() {
    const branded = [...this.gy, ...this.field].some(c => c.code === C.ecclesia && (c.location !== L.MZ || face(c)));
    return branded && this.emptyMain() > 0 ? Math.max(0, ...this.cards.map(c => this.fallenRevivalValue(c))) : 0;
  }
  private levelScore(c: Card, level: number) {
    const board = this.field.map(x => same(x, c) ? { ...x, level } : x);
    if (hasType(c, TUNER) && c.location === L.MZ && !hasType(c, XYZ | LINK) && c.level === level &&
        this.field.filter(x => x.code !== c.code).length === 0) return 0;
    return Math.max(0, ...[C.highCaesar, C.siegfried, C.ecclesia, C.clovis, C.solomon, C.kali].map((id, i) =>
      this.left(id, true) && this.allowed(cardOf(id)) && this.safeMaterials(id, board) ?
        [340, 320, this.gy.some(x => x.code === C.albion) ? 335 : 205, 250, 235, this.foes.length >= 2 ? 310 : 0][i] : 0));
  }
  private levelChoice() {
    return ranked(this.field.filter(x => DD.has(x.code) && (x.level ?? 0) > 1 && !boss(x)),
      c => this.levelGain(c))[0] ?? { score: -Infinity };
  }
  private levelGain(c: Card) {
    const limit = this.contracts.length + this.gy.filter(x => CONTRACT.has(x.code)).length;
    const base = c.level ?? 0;
    return Math.max(0, ...Array.from({ length: limit }, (_, i) => this.levelScore(c, base + i + 1))) -
      this.levelScore(c, base);
  }
  private directLethal() {
    return !this.foes.some(c => c.location === L.MZ) && this.s.turn > 1 &&
      total(this.field.filter(c => (c.position ?? P.ATTACK) & P.ATTACK), c => this.directDamage(c)) >= this.s.lp[1];
  }
  private rageBoost(c: Card) {
    return c.code === C.rage && !disabled(c) && this.s.lp[1] <= 4000 ? this.s.lp[1] : 0;
  }
  private directDamage(c: Card) {
    if (this.o.cannotAttack(c) || this.o.fiendAttacks && c.race !== FIEND) return 0;
    return Math.floor((atk(c) + this.rageBoost(c)) / (this.o.battleHalved ? 2 : 1));
  }
  private mainBattleGain(gain: number) {
    return gain > 0 && (this.directLethal() || this.threats().some(x =>
      this.field.some(y => atk(y) < atk(x) && atk(y) + gain > atk(x))));
  }
  private battleTarget(c: Card, foe: Card) {
    if (face(foe) && !disabled(foe) && (REFLECT_DAMAGE_MONSTERS.has(foe.code) ||
        foe.equipped && [18377261, 54862960, 6327734].includes(foe.code))) return -9000 - atk(c);
    const boost = this.rageBoost(c);
    if (boss(c) && ((foe.position ?? P.ATTACK) & P.ATTACK) && atk(c) + boost === atk(foe) &&
        (c.code !== C.rage || disabled(c))) return -400;
    const value = publicBattleAttackValue(boost ? { ...c, attack: atk(c) + boost } : c, foe, { cards: this.cards });
    if (value <= 0) return -400 - Math.max(0, (((foe.position ?? 1) & 12) ? foe.defense ?? 0 : atk(foe)) - atk(c));
    return value;
  }
  private attackScore(c: Card, direct = c.direct === true) {
    if (this.o.cannotAttack(c) || this.o.fiendAttacks && c.race !== FIEND) return -300;
    if (this.rageBoost(c) && !direct &&
        this.foes.some(x => x.location === L.MZ && this.battleTarget(c, x) > 0)) return 285;
    const foes = this.foes.filter(x => x.location === L.MZ);
    if (direct || !foes.length) {
      const damage = this.directDamage(c);
      return damage > 0 ? (damage >= this.s.lp[1] ? 1000 : 50) + damage / 30 : -250;
    }
    const best = Math.max(...foes.map(x => this.battleTarget(c, x)));
    return best > 0 ? best + 130 - atk(c) / 120 : -250;
  }
  private value(value: number, reason: string, code?: number): Decision {
    if (!this.choices.some(c => c.value === value)) fail('response absent from opcode ' + this.p.opcode);
    return { answer: { value }, reason, code };
  }
  private select(indices: number[], reason: string, code?: number): Decision {
    return { answer: { indices }, reason, code };
  }
  private finish(reason: string, code: number): Decision {
    if (!this.p.finishable) fail('engine did not authorize completion for ' + code);
    return { answer: { cancel: true }, reason, code };
  }

  private command() {
    const op = this.p.opcode;
    const rows = this.choices.map(choice => {
      const c = choice.card && this.detail(choice.card);
      const command = choice.value & 0xffff;
      const idleActions = ['normal', 'special', 'position', 'setMonster', 'set', 'activate', 'battle', 'end', 'shuffle'] as const;
      const action: Action | undefined = op === 16 ? c ? 'activate' : choice.value === -1 ? 'pass' : undefined :
        op === 11 && !c && command >= 6 ? idleActions[command] :
        this.battleMenu ? (['activate', 'attack', 'main2', 'end'] as const)[command] : idleActions[command];
      if (!action || c && c.controller !== 0 || !c && !['battle', 'main2', 'end', 'pass', 'shuffle'].includes(action))
        return fail('invalid native command ' + choice.value + ' at ' + op);
      const desc = description(choice);
      const pendulum = !!c && action === 'special' && (isScale(c) || desc === PENDULUM_COMMAND);
      const index = c ? this.infer(c, desc) : -1;
      let score: number;
      switch (action) {
        case 'normal': score = this.tax(this.normal(c!), [L.HAND], c!.code === C.bandit, false); break;
        case 'special': score = this.special(c!, pendulum); break;
        case 'activate': score = this.effect(c!, index, false, desc); break;
        case 'attack': score = this.attackScore(c!, choice.label === '直接攻击' || c!.direct === true); break;
        case 'set': score = c && SETTABLE.has(c.code) && !this.spells.some(x => x.code === c.code &&
          ((x.position ?? 0) & P.FACE_DOWN)) && (c.code !== C.headhunt || this.field.some(x => DDD.has(x.code))) &&
          (c.code !== C.sanct || this.o.ddOnly) && (c.code !== C.fallen || this.gy.some(x => x.code === C.albion) ||
          this.left(C.albion, true)) ? 58 : -220; break;
        case 'setMonster': score = c && !this.field.length && !GENERIC_HANDTRAPS.has(c.code) &&
          (c.defense ?? 0) >= 1000 && (this.o.taxes.size || this.s.turn > 1) ? 27 : -210; break;
        case 'position': score = c && this.s.turn > 1 && this.s.phase === MAIN1 && (c.position ?? P.ATTACK) !== P.ATTACK
          && this.attackScore(c) > 0 && ((c.position ?? 0) & P.FACE_UP || DD.has(c.code)) ? 75 : -190; break;
        case 'battle': {
          const evenly = this.inHand(C.evenly) && !this.field.length && !this.spells.length && this.foes.length >= 2;
          const hasAttack = this.field.some(x => face(x) && (x.position ?? P.ATTACK) === P.ATTACK && this.attackScore(x) > 0);
          score = this.s.turn <= 1 ? -210 : this.directLethal() ? 450 : evenly && this.foes.length >= 3 ? 405 :
            hasAttack || evenly ? 43 : -210;
          break;
        }
        case 'main2': score = 12; break;
        case 'end': score = 0; break;
        case 'pass': score = 0; break;
        case 'shuffle': score = -490; break;
      }
      if (op === 16 && this.p.forced && c?.forced) score += 1000;
      return { choice, c, action, index, score, pendulum };
    });
    const forced = op === 16 && this.p.forced;
    const menu = forced && rows.some(r => r.c?.forced) ? rows.filter(r => r.c?.forced) : rows;
    let row = ranked(menu, x => x.score)[0]?.item;
    if (!row) return fail('empty native command menu ' + op);
    if (forced && row.c && row.score <= 400) this.effect(row.c, row.index, true, description(row.choice));
    if (row.score < 0 && !forced) {
      const exit = menu.find(x => x.action === 'main2') ?? menu.find(x => x.action === 'end' || x.action === 'battle');
      if (exit) row = exit;
      else if (this.battleMenu) {
        const effect = ranked(menu.filter(x => x.action === 'activate'), x => x.score)[0]?.item;
        const attacks = menu.filter(x => x.action === 'attack' && x.c);
        const forcedAttack = ranked(attacks, x => Math.max(-20000, ...this.foes.filter(f => f.location === L.MZ)
          .map(f => this.battleTarget(x.c!, f))))[0]?.item;
        // The core can omit both phase exits while an attack is mandatory.
        row = effect ?? forcedAttack ?? fail('native battle menu offered no action');
      } else return fail('no viable native command at ' + op);
    }
    this.o.hint = this.o.hintSource = 0;
    this.o.intent = row.c ? { code: row.c.code, card: row.c, index: row.index, action: row.action, pendulum: row.pendulum } : undefined;
    if (row.action === 'attack' && row.c) this.o.attacker = row.c;
    if (row.action === 'main2' || row.action === 'end') this.o.attacker = undefined;
    return this.value(row.choice.value, row.action + (row.pendulum ? ' 灵摆召唤' : '') +
      (row.c ? ' ' + row.c.code + '/' + row.index : ''), row.c?.code);
  }

  private yesNo() {
    const a = this.actor();
    const d = this.p.description ?? 0, c = this.source(a);
    const n = a.index >= 0 ? a.index : this.infer(c, d);
    if (a.code === C.caesar && n === 2)
      return this.value(1, '处理怒涛王 凯撒复活效果的准备阶段延迟伤害', a.code);
    let yes: boolean;
    if (this.p.opcode === 13) {
      if (d === 30 || d === 31) {
        const attacker = this.field.find(x => this.o.attacker && same(this.o.attacker, x));
        if (!attacker) return fail('attack confirmation without an attacker');
        yes = this.attackScore(attacker, d === 31) > 0;
      } else if (a.code === C.zero && n === 3) {
        yes = this.foes.some(x => this.removal(x, 'destroy', false) > 0) ||
          this.danger() && this.contracts.some(x => this.removalCost(x) >= 150);
      } else if (a.code === C.arc && n === 3) {
        yes = this.emptyMain() > 0 && this.allowed(cardOf(C.zero)) &&
          [...this.extraFace, ...this.deck.main.filter(id => this.left(id) > 0).map(id => cardOf(id))]
            .some(x => x.code === C.purple) && this.tax(170, [L.DECK, L.EXTRA]) > 0;
      } else if (a.code === C.highCaesar && n === 1) {
        yes = this.s.turn > 1 && this.field.some(x => x.code !== C.highCaesar && DD.has(x.code)) &&
          (this.own || this.battle);
      } else if (a.code === C.machinex && n === 0 || a.code === C.tell && n === 0) {
        yes = !!this.safeMaterials(a.code, this.field.filter(x => DDD.has(x.code) &&
          (a.code !== C.tell || x.rank === 4)))?.group.length &&
          this.field.some(x => !boss(x) && DDD.has(x.code) && (a.code !== C.tell || x.rank === 4));
      } else return fail('unmapped yes/no description ' + d + ' for ' + a.code);
    } else {
      if (!a.code) return fail('unattributed native effect confirmation ' + d);
      yes = this.effect(c, n, true, d) > 0;
      if (yes) this.o.intent = { ...a, card: c, index: n, action: 'activate' };
    }
    return this.value(Number(yes), (yes ? '接受' : '保留') + '效果 ' + a.code + '/' + n, a.code);
  }

  private options() {
    const a = this.actor();
    const opts = this.choices;
    const descriptions = opts.map(description);
    const rageProcedure = C.rage * 16 + 4;
    const waiver = opts.find(c => description(c) === rageProcedure);
    if (waiver && descriptions.every(d => d === 1 || d === rageProcedure))
      return this.value(waiver.value, '用神零王的通常召唤手续免除解放', a.code || C.rage);

    const lanceNumber = a.code === C.lance || this.hint === C.lance * 16 + 2;
    if (lanceNumber && opts.length && descriptions.every(d => integer(d, 1, 255))) {
      const nativeTarget = this.o.resolving?.code === C.lance ? this.o.resolving.targets[0] : undefined;
      const saved = this.o.lanceTarget;
      const target = nativeTarget ? this.field.find(c => same(c, nativeTarget)) :
        saved && this.field.find(c => sameCandidate(c, saved));
      const best = ranked(opts, c => {
        const increase = description(c);
        return (target ? this.levelScore(target, (target.level ?? 0) + increase) : 0) * 256 - increase;
      })[0].item;
      return this.value(best.value, '持枪战士宣言提升 ' + description(best) + ' 级', C.lance);
    }

    const protection = this.danger() || this.contracts.some(x => this.removalCost(x) >= 80 && this.used(x.code));
    const score = (choice: Choice) => {
      const d = description(choice), id = Math.floor(d / 16), n = d % 16;
      if (d === PENDULUM_COMMAND) return 190;
      if (d === 1190 || d === 1153) return a.code === C.albion ?
        d === 1153 ? this.freeSpellColumns().length ? 130 : 40 : 100 : -Infinity;
      switch (id) {
        case C.kepler:
          if (n === 0) return this.field.some(x => x.code !== id && DD.has(x.code) && !boss(x)) ||
            this.scales.some(x => this.removalCost(x) > 0) ? 95 : 0;
          if (n === 1) return this.drawIsLocked() ? -5 : this.inHand(C.gate) || this.contracts.some(x => x.code === C.gate) ?
            this.left(C.zeroContract) ? 165 : 85 : 220;
          break;
        case C.machinex:
          if (n === 5) return protection ? 155 : 230;
          if (n === 6) return protection ? 280 : 190;
          break;
        case C.fallen:
          if (n === 1) return this.left(C.albion, true) && this.foes.some(x => face(x) && this.removal(x) > 0) ? 250 : 20;
          if (n === 2) return this.tax(this.fallenRevival(), [L.GY], this.fallenRevival() >= 300);
          break;
        case C.talent:
          if (n === 0) return this.drawIsLocked() ? 5 : 210;
          if (n === 1) return this.threats().length ? 285 : 10;
          if (n === 2) return this.s.turn === 1 ? 235 : 125;
          break;
        case C.princess:
          if (n === 1) return this.drawIsLocked() ? 215 : 110;
          if (n === 2) return this.drawIsLocked() ? 0 : 219;
          break;
        case C.rage:
          if (n === 0) return this.s.lp[1] <= 4000 && this.foes.some(x => x.location === L.MZ) ? 265 : 115;
          if (n === 1) return this.foes.some(x => x.location === L.MZ && face(x)) ? 205 : 161;
          if (n === 2) return this.foes.some(x => x.location === L.SZ) ? 218 : 149;
          break;
        case C.zeus: if (n === 2) return 170; break;
      }
      return -Infinity;
    };
    if (opts.some(x => !Number.isFinite(score(x)))) fail('unmapped option on ' + a.code + ': ' + opts.map(description).join(','));
    const pick = ranked(opts, score)[0]?.item;
    if (!pick) return fail('empty native options for ' + a.code);
    const code = KNOWN.has(Math.floor(description(pick) / 16)) ? Math.floor(description(pick) / 16) : a.code;
    if (code === C.fallen || code === C.kepler) {
      this.o.intent = { code, index: description(pick) % 16, action: 'activate' };
    }
    return this.value(pick.value, '按局面选择效果分支 ' + description(pick), code);
  }

  private selectionScore(c: Card, a: Actor, pool: readonly Card[]) {
    const h = this.hint, id = a.code;
    if (h === H.detach || c.location & L.OVERLAY) {
      return c.code === C.necro || c.code === C.lance ? 245 : c.code === C.gryphon ? 190 : this.material({ ...c, location: L.GY }, id);
    }
    if (id === C.evenly) {
      return c.controller === 0 ? 300 - Number(boss(c)) * 450 - atk(c) / 40 : this.removal(c, 'banish', false);
    }
    if (id === C.fallen) {
      if (c.location === L.EXTRA) return c.code === C.albion ? 300 : -Infinity;
      if (c.location === L.GY) return this.fallenRevivalValue(c);
      return c.controller === 1 ? this.removal(c) + this.activeFoe(c) :
        this.danger() && CONTRACT.has(c.code) || c.code === C.zero && isScale(c) ? this.removalCost(c) : -550;
    }
    if (id === C.siegfried && a.index !== 1) {
      if (c.controller === 1) return this.negate(c);
      const burning = this.o.chain.findLast(e => e.controller === 0 && CONTRACT.has(e.code) && !e.negated && !e.solved);
      return this.danger() && CONTRACT.has(c.code) && !disabled(c) ? 260 + burn(c.code) / 10 +
        Number(!!burning && burning.code === c.code && same(burning, c)) * 400 : -600;
    }
    if (id === C.albion && a.index === 1 && c.controller === 0 && c.location === L.DECK)
      return this.search(c, id);
    if (id === PUNISHER && a.index === 0 && h === H.banish)
      return c.controller === 1 ? this.removal(c, 'banish') + this.activeFoe(c) : this.material(c, id);
    if (id === C.called) return this.calledValue(c, this.calledChains());
    if (id === C.imperm || id === C.veiler) return this.negate(c);
    if (id === C.headhunt) return this.removal(c, 'send') + this.activeFoe(c) + atk(c) / 70;
    if (id === C.count && (h === C.count * 16 + 3 || a.index === 0 && pool.every(x => x.controller === 1) &&
        pool.length === 3 && this.o.resolving?.code === C.count))
      return -this.removal(c, 'send', false) - atk(c) / 20;
    if (id === C.lance && a.index === 0) return c.controller === 0 && !boss(c) ? this.levelGain(c) : -950;
    if (id === C.gryphon && a.index === 0 || id === C.solomon && a.index === 1 ||
        id === C.highCaesar && has([H.target, H.face], h))
      return c.controller === 0 ? atk(c) / 25 + Number(boss(c)) * 25 : -Infinity;
    if (id === C.engraver && a.index === 2 && c.location === L.GY)
      return c.code === C.requiem ? 230 : 125;
    if (id === C.ecclesia && a.index === 1)
      return c.location === L.GY || c.location === L.BANISHED ? c.code === C.albion ? 240 : 95 :
        c.controller === 1 ? this.removal(c, 'return') + this.activeFoe(c) : -480;
    const handCost = c.controller === 0 && c.location === L.HAND &&
      (h === H.discard || id === C.mastery && a.index === 0 || id === C.gryphon && a.index === 1 ||
        id === C.count && a.index === 1);
    if (handCost)
      return c.code === C.necro && !this.used(C.necro) ? 240 :
        c.code === C.lance && this.contracts.length ? 222 : c.code === C.engraver && !this.o.ddOnly ? 208 :
          160 - this.handValue(c) + Number(this.hand.some(x => x.code === c.code && !same(x, c))) * 32 -
          Number(c.code === C.gate && !this.contracts.length) * 60;
    if (h === H.grave && c.location === L.DECK || id === C.copernicus || id === C.tell && a.index === 2) return this.dump(c);
    if (id === C.zero && a.index === 1 || h === H.destroy) {
      if (c.controller === 1) return this.removal(c, 'destroy', id !== C.zero) + this.activeFoe(c);
      if (id === C.zeroContract && c.code === C.zero && isScale(c)) return 275;
      if (id === C.engraver && c.code === C.requiem && c.location === L.SZ) return 260;
      if (id === C.arc || id === C.machinex || id === C.lance || id === C.zeus || id === C.orthros ||
          id === C.apocalypse || id === C.thomas || id === C.zero || id === C.zeroContract) return this.removalCost(c);
      return -500;
    }
    if (h === H.return || id === C.kepler && c.location !== L.DECK)
      return c.controller === 0 ? (boss(c) ? -700 : c.location === L.SZ && this.scales.length >= 2 ? -160 :
        this.handValue(c) - atk(c) / 45) : this.removal(c, 'return');
    if (id === C.scale && a.index === 0) {
      if (!isScale(c) || !(c.lscale ?? 0)) return -Infinity;
      const other = this.scales.find(x => !same(x, c));
      return 140 - (c.lscale ?? 0) * 8 - (other && (other.lscale ?? 0) < 8 ? 160 : 0);
    }
    if (h === H.search || id === C.gate || id === C.mastery && a.index !== 1 && c.location !== L.HAND ||
        id === C.kepler && c.location === L.DECK || id === C.solomon && a.index === 0)
      return this.search(c, id);
    if (h === H.field || h === H.set || id === C.zero && a.index === 0 || id === C.alfred && a.index === 1) {
      if (CONTRACT.has(c.code)) return this.search(c, id) - Number(this.costsDamage(burn(c.code))) * 240;
      if (id === C.albion || id === C.sanct) return this.search(c, id);
    }
    if (h === H.summon || id === C.clovis || id === C.genghis || id === C.highGenghis ||
        id === C.requiem && a.index === 0 || id === C.ecclesia && a.index === 0) {
      if (id === C.alfred && c.code === C.alfred) return -260;
      return this.reviveValue(c) + (id === C.forbidden && a.index === 0 ? atk(c) / 50 : 0);
    }
    if (h === H.equip && id === C.requiem) return c.code === C.engraver ? 240 : 100;
    if (h === H.equip && id === C.princess) return c.code === C.engraver ? 155 : 115;
    if (id === C.machinex && a.index === 1) {
      const other = this.scales.find(x => x.code !== C.machinex);
      return other ? this.machinexScaleTarget(c, other) : -500;
    }
    if (id === C.tell && a.index === 1) return c.controller === 1 ? this.removal(c) + atk(c) / 40 : boss(c) ? -950 : -250 - atk(c) / 45;
    if (id === C.talent) return c.location === L.HAND && c.controller === 1 ?
      (c.code ? 100 + publicGraveRemovalValue(c) : 100) : this.removal(c, 'send') + atk(c) / 35;
    if (id === C.ragnarok && a.index === 2 && c.location === L.MZ)
      return c.controller === 1 ? this.removal(c, 'banish') + this.activeFoe(c) : this.material(c, id);
    if (id === C.rage && a.index === 3 && c.controller === 0 && c.location === L.MZ)
      return this.material(c, id);
    if (id === C.engraver && a.index === 1) return c.controller === 1 ? this.removal(c, 'send') :
      c.location === L.SZ && c.code === C.requiem ? 240 : -550;
    if (h === H.banish || h === H.tribute || h === H.release || h === H.deck)
      return this.material(c, id);
    if (h === H.target || h === H.operate || h === H.control || h === H.disable)
      return c.controller === 1 ? this.removal(c, 'send') + this.activeFoe(c) :
        guardBossCostScore(c, id, boss) ?? this.removalCost(c);
    return -Infinity;
  }

  private selection() {
    interface Row { c: Card; i: number }
    const a = this.actor(), op = this.p.opcode, h = this.hint;
    const selected = (this.p.selected ?? []).map(c => this.detail(c));
    const rows: Row[] = (this.p.cards ?? []).map((c, i) => ({ c: this.detail(c), i }))
      .filter(row => !selected.some(c => sameCandidate(c, row.c)));
    const pool = rows.map(r => r.c);
    const all = [...pool, ...selected];
    const pick = (add: readonly Row[], why: string) => {
      if (!add.length && op === 26) return this.finish(why, a.code);
      const out = op === 26 ? add.slice(0, 1) : add;
      return this.select(out.map(r => r.i), why, a.code);
    };
    const best = (score: (c: Card) => number) => ranked(rows, r => score(r.c))[0];
    const submit = (r: ReturnType<typeof best> | undefined, why: string) =>
      r && Number.isFinite(r.score) ? pick([r.item], why) : fail('no candidate for ' + why + ' on ' + a.code);
    const min = this.p.min ?? 1, max = this.p.max ?? min;
    if (!integer(min, 0, 255) || !integer(max, op === 20 ? 1 : min, 255)) return fail('invalid selection interval at ' + op);
    if (!rows.length && !selected.length && !(op === 15 && min === 0) && !(op === 26 && this.p.finishable))
      return fail('empty selection at ' + op);

    const attacker = this.field.find(c => this.o.attacker && same(c, this.o.attacker));
    if (op === 15 && attacker && (h === H.attack || !a.code || this.o.intent?.action === 'attack') &&
        isBattleAttackTargetPrompt(this.own, this.battle, this.o.chain.length, min, max, pool))
      return submit(best(c => this.battleTarget(attacker, c)), 'battle target');

    if (op === 15 && h === H.grave && min > 0 && !this.p.cancelable && this.o.resolving?.controller === 1 &&
        pool.every(c => c.controller === 0 && c.location === L.MZ)) {
      if (rows.length < min) return fail('not enough monsters for the opponent-mandated send to grave');
      const losses = ranked(rows, r => this.removalCost(r.c)).slice(0, min);
      return pick(losses.map(r => r.item), '选择损失最小的怪兽送墓');
    }

    const pendulum = this.o.intent?.pendulum || h === H.summon && a.code && isScale(this.source(a)) &&
      all.every(x => x.controller === 0 && has([L.HAND, L.EXTRA], x.location));
    if (pendulum) {
      if (this.scales.length !== 2) return fail('Pendulum selection requires two visible scales');
      const limit = Math.min(max || 7, this.taxRoom());
      const selectedOrigins = selected.map(c => c.location);
      const fitting = (c: Card) => this.tax(this.pendulumValue(c), [...selectedOrigins, c.location]) > 0;
      if (op === 26 && this.p.finishable && (selected.length >= limit ||
          pool.every(c => !fitting(c) || this.o.cost([...selectedOrigins, c.location]) > this.o.cost(selectedOrigins)))) return this.finish('完成灵摆召唤批次', a.code);
      if (selected.length >= limit && this.p.cancelable)
        return { answer: { cancel: true }, reason: '抽牌税预算已满，退出可取消的灵摆召唤手续', code: a.code };
      const sorted = ranked(rows, r => this.pendulumValue(r.c) -
        this.o.cost([...selected, r.c].map(c => c.location)) * 160);
      const chosen: Row[] = [];
      for (const r of sorted) {
        if (!Number.isFinite(r.score) || chosen.length >= (op === 26 ? 1 : Math.max(min, limit))) break;
        const origins = [...selectedOrigins, ...chosen.map(row => row.c.location), r.item.c.location];
        if (chosen.length < min && op !== 26 || this.tax(this.pendulumValue(r.item.c), origins) > 0) chosen.push(r.item);
      }
      if (!chosen.length || chosen.length < min && op !== 26) return fail('no legal Pendulum candidates');
      return pick(chosen, '选择灵摆召唤怪兽');
    }

    if (a.code === C.gilgamesh && a.index !== 1 && all.length &&
        all.every(c => c.location === L.DECK && hasType(c, PEND))) {
      if (op === 26 && selected.length === 2) return this.finish('确认比尔伽美斯互补刻度', a.code);
      const size = 2 - selected.length;
      const group = combination(rows, size, size, add => {
        const [x, y] = [...selected, ...add.map(r => r.c)];
        return x && y && x.code !== y.code ? this.scalePair(x, y) : -Infinity;
      });
      if (!group) return fail('Gilgamesh has no complementary scales in the native pool');
      return pick(group.group, '比尔伽美斯配置高低刻度');
    }

    const sourceFuses = FUSION_SOURCES.has(a.code) && (a.code !== C.forbidden || a.index === 1) &&
      (a.code !== C.alfred || a.index !== 1) && (a.code !== C.swirl || a.index !== 1) &&
      (a.code !== C.albion || a.index !== 1);
    if (sourceFuses && all.length && all.every(c => c.location === L.EXTRA && hasType(c, FUSION)) && h !== H.fusion) {
      const r = best(c => {
        const safe = this.fusionPlan(c.code, a.code);
        const costly = safe ?? this.fusionPlan(c.code, a.code, undefined, [], false);
        return this.fusionPayoff(c.code) + (costly?.score ?? 0) / 18 +
          (safe ? 1000 : costly ? 100 : 0) - Number(!this.allowed(c)) * 1500;
      });
      if (!r) return fail('empty native Fusion destination menu for ' + a.code);
      const fusion = r.item.c.code;
      this.o.intent = { ...a, action: 'activate', fusion };
      return pick([r.item], '选择融合终点 ' + fusion);
    }

    const summoning = this.o.intent?.action === 'special' && !this.o.intent.pendulum;
    const materialHint = has([H.fusion, H.synchro, H.xyz, H.link, H.tribute], h);
    const material = materialHint || (summoning || sourceFuses) &&
      isMaterialSelectionPrompt(op, a.code, all, NON_MATERIAL, FUSION_SOURCES) || summoning && all.every(c => c.location === L.MZ);
    if (op === 20) {
      const tributes = combination(rows, 1, Math.min(rows.length, max), add =>
        total(add.map(r => r.c), c => c.tribute ?? 1) >= min ?
          total(add.map(r => r.c), c => a.code === C.bandit && c.controller === 1 ?
            310 + this.removal(c, 'send', false) : this.material(c, a.code)) - 150 * add.length : -Infinity);
      if (!tributes) return fail('tribute weights cannot satisfy native summon');
      return pick(tributes.group, '按原核解放权重选择素材');
    }
    if (material) {
      const dest = this.o.intent?.fusion ?? (summoning ? this.o.intent!.code : FUSION_SOURCES.has(a.code) ? 0 : a.code);
      // SelectUnselect receives only the additions Lua has validated against
      // the current subgroup. It may omit a mandatory Slime or Synchro tuner.
      if (op === 26 && this.p.finishable) return this.finish('确认原核已满足素材条件', dest);
      const forcedSlime = has([C.necro, C.swirl], a.code) && sourceFuses ?
        this.fusionPool(a.code).find(c => c.code === a.code && a.card && same(c, a.card)) ??
          a.card ?? this.fusionPool(a.code).find(c => c.code === a.code) : undefined;
      const hidden = forcedSlime && !all.some(c => sameCandidate(c, forcedSlime));
      const committed = hidden ? [...selected, forcedSlime] : selected;
      const plan = !dest ? undefined : sourceFuses ? this.fusionPlan(dest, a.code, pool, committed, false) :
        this.safeMaterials(dest, pool, committed);
      const add = plan?.group.map(c => rows.find(r => r.c === c)!);
      if (add && (op === 26 ? add.length > 0 : add.length >= min && add.length <= max))
        return pick(add, '选择 ' + dest + ' 的素材');

      // SELECT_CARD only encodes a bounded list of indices from its filtered
      // group. SELECT_UNSELECT_CARD commits exactly one suggested addition.
      const score = (c: Card) => this.material(c, dest, a.code);
      if (op === 26) {
        if (rows.length) return submit(best(score), '按原核可追加素材及代价选择 ' + dest);
        const rollback = ranked(this.p.selected ?? [], c => -score(this.detail(c)))[0];
        if (rollback) return this.select([(this.p.cards?.length ?? 0) + rollback.index], '撤回原核素材组中代价最高的卡', dest);
        return fail('no legal native material toggle for ' + dest);
      }
      if (rows.length < min) return fail('native material menu is shorter than its required count for ' + dest);
      return pick(ranked(rows, r => score(r.c)).slice(0, min).map(r => r.item), '按原核素材数量及代价选择 ' + dest);
    }

    if (op === 26 && a.code === C.orthros && shouldStopPairedUnselect(selected, pool, boss) &&
        selected.some(c => c.controller === 1) && this.p.finishable)
      return this.finish('确认俄耳托斯的一组双破坏对象', a.code);
    if (a.code === C.orthros && h === H.destroy && min === 2 && op === 15) {
      const group = combination(rows, 2, 2, g => g.some(x => x.c.controller === 1) && g.some(x => x.c.controller === 0) ?
        total(g.map(x => x.c), c => this.selectionScore(c, a, pool)) : -Infinity);
      if (!group) return fail('Orthros requires one own cost and one opposing card');
      return pick(group.group, '选择俄耳托斯破坏的两张卡');
    }
    if (a.code === C.zeus && (h === H.banish || all.every(c => c.location === L.GY)) && op === 15 && min === 2) {
      const pair = combination(rows, 2, 2, g => g.some(x => DD.has(x.c.code)) && g.some(x => CONTRACT.has(x.c.code)) ?
        total(g.map(x => x.c), c => this.material(c, a.code)) : -Infinity);
      if (!pair) return fail('Zeus requires a DD monster and a Dark Contract');
      return pick(pair.group, '宙斯末日神除外 DD 与契约书');
    }
    if (op === 26 && a.code === C.zeus && h === H.banish) {
      if (selected.length === 2) return this.finish('确认宙斯末日神的除外费用', a.code);
      const first = selected[0];
      const card = best(c => (!first || CONTRACT.has(first.code) !== CONTRACT.has(c.code)) &&
        (DD.has(c.code) || CONTRACT.has(c.code)) ? this.material(c, a.code) : -Infinity);
      return submit(card, '宙斯末日神选择异类费用');
    }
    if (a.code === C.count && a.index === 0 && h === H.target) {
      if (op === 26 && selected.length === 3) return this.finish('确认计数测量员三只目标', a.code);
      const size = 3 - selected.length;
      const triad = combination(rows, size, size, add => {
        const g = [...selected, ...add.map(r => r.c)];
        const sameRace = g.every(c => c.race && c.race === g[0].race);
        const sameAttribute = g.every(c => c.attribute && c.attribute === g[0].attribute);
        if (!sameRace && !sameAttribute) return -Infinity;
        const values = g.map(c => this.removal(c, 'send', false) + atk(c) / 20);
        return values.reduce((a, b) => a + b, 0) - Math.min(...values);
      });
      if (!triad) return fail('Count Surveyor has no compatible opponent trio');
      return pick(triad.group, '计数测量员选择同种族或同属性三只目标');
    }
    const evaluations = ranked(rows, r => this.selectionScore(r.c, a, pool));
    if (op === 26 && this.p.finishable && (selected.length >= (max || min || 1) ||
        selected.length > 0 && (h === H.field || h === H.destroy || h === H.target))) {
      const allowMore = a.code === C.arc && a.index === 0 && h === H.destroy && this.danger() &&
        selected.reduce((lp, c) => lp - burn(c.code), this.liability()) >= this.s.lp[0] &&
        evaluations.some(r => r.score > 0);
      if (!allowMore || selected.length >= (max || 99)) return this.finish('完成效果对象选择', a.code);
    }
    const count = op === 26 ? 1 : min;
    if (evaluations.length < count || evaluations.slice(0, count).some(r => !Number.isFinite(r.score)))
      return fail('unmapped selection opcode ' + op + ', source ' + a.code + '/' + a.index + ', hint ' + h);
    const winners = evaluations.slice(0, count).map(r => r.item);
    if (a.code === C.lance && a.index === 0 && winners[0]) this.o.lanceTarget = winners[0].c;
    return pick(winners, '按效果目的选择 ' + a.code + '/' + a.index + '，提示 ' + h);
  }

  private sum() {
    const mandatory = (this.p.mandatory ?? []).map(c => this.detail(c));
    const cards = (this.p.cards ?? []).map(c => this.detail(c));
    const { target, mode = 0, min = 0, max = 0 } = this.p;
    if (!integer(target, 1) || !integer(mode, 0, 1) || !integer(min, 0, 63) ||
        !integer(max, 0, 255) || mandatory.length > 63) return fail('invalid native material sum');
    const actor = this.actor();
    type Sum = { picks: number[]; weight: number; low: number; smallest: number; value: number };
    let states = new Map<string, Sum>([['0', { picks: [], weight: 0, low: 0, smallest: Infinity, value: 0 }]]);
    for (const [i, c] of [...mandatory, ...cards].entries()) {
      const fixed = i < mandatory.length;
      const n = c.parameter ?? c.level;
      if (!integer(n, 1)) return fail('missing native sum material weight');
      const lo = n & 0x80000000 ? n & 0x7fffffff : n & 0xffff;
      const hi = n & 0x80000000 ? lo : n >>> 16 || lo;
      const next = fixed ? new Map<string, Sum>() : new Map(states);
      const cost = fixed ? 0 : this.material(c, actor.code) - 150;
      for (const s of states.values()) {
        if (!fixed && s.picks.length >= Math.min(63 - mandatory.length, mode ? cards.length : max || cards.length)) continue;
        for (const weight of mode ? [Math.max(lo, hi)] : lo === hi ? [lo] : [lo, hi]) {
          const picks = fixed ? s.picks : [...s.picks, i - mandatory.length];
          const low = s.low + Math.min(lo, hi), smallest = Math.min(s.smallest, lo, hi);
          const sum = s.weight + weight;
          if (mode ? low - smallest >= target : sum > target) continue;
          const value = s.value + cost;
          const key = mode ? [picks.length, sum, low, smallest].join(':') : picks.length + ':' + sum;
          if (value > (next.get(key)?.value ?? -Infinity))
            next.set(key, { picks, weight: sum, low, smallest, value });
        }
      }
      states = next;
    }
    const result = ranked([...states.values()].filter(s => mode ? s.weight >= target :
      s.weight === target && (s.picks.length >= min || !s.picks.length && mandatory.length > 0)), s => s.value)[0];
    if (!result) return fail('no material sum reaches ' + target);
    return this.select(result.item.picks, '提交原核素材总值 ' + target, actor.code);
  }

  private places() {
    const a = this.actor(), count = Math.max(1, this.p.count ?? 1), pool = this.p.places ?? [];
    if (!integer(count, 1, pool.length)) return fail('invalid zone selection count');
    const impermHasTarget = this.field.some(c => face(c) && !disabled(c) &&
      (hasType(c, EFFECT) || ((PRINT[c.code]?.[0] ?? 0) & EFFECT) !== 0));
    const chosen = ranked(pool, p => {
      const center = 10 - Math.abs(2 - p.sequence);
      if (this.p.opcode === 24) return Number(p.controller === 1) * 100 + Number(p.location === L.MZ) * 15 + center;
      if (p.controller !== 0) return -200;
      if (p.location === L.SZ) {
        const c = this.source(a);
        const movingScale = hasType(c, PEND) && (c.location === L.HAND || a.index === 2 &&
          has([C.zero, C.arc], a.code) || a.code === C.purple && a.index === 3 || a.code === C.machinex && a.index === 3);
        const column = spellColumn(p.sequence), facing = ownColumn(1, column);
        const blocked = this.o.impermBlocks(column);
        // An opposing Set card can chain before the new Spell resolves.
        const facingSet = this.o.isSetSpell(1, facing) ||
          this.foes.some(x => x.location === L.SZ && spellColumn(x.sequence) === facing && !face(x));
        const placementRisk = Number(blocked) * 400 + Number(facingSet && impermHasTarget) * 60;
        if (movingScale || a.code === C.gilgamesh && a.index === 0)
          return has(SCALE_COLUMNS, column) ? 215 + center - placementRisk : -1000;
        if (p.sequence > 4) return -1000;
        return center + Number(p.sequence === 1 || p.sequence === 3) * 35 -
          placementRisk - Number(facingSet && !impermHasTarget) * 35;
      }
      const incoming = this.o.intent?.action === 'special' && !this.o.intent.pendulum ? a.code : this.o.arriving?.code ?? 0;
      const extraZone = p.sequence >= 5;
      const linked = this.field.some(x => hasType(x, LINK) && x.sequence >= 5 && face(x) &&
        ((x.linkMarker ?? 0) & 1 && p.sequence === (x.sequence - 5) * 2 ||
         (x.linkMarker ?? 0) & 2 && p.sequence === (x.sequence - 5) * 2 + 1 ||
         (x.linkMarker ?? 0) & 4 && p.sequence === (x.sequence - 5) * 2 + 2));
      if (has([C.gilgamesh, C.zeus], incoming) && extraZone) {
        const col = (p.sequence - 5) * 2 + 1;
        return 170 - this.field.filter(x => x.sequence === col - 1 || x.sequence === col + 1).length * 40 + center;
      }
      return 75 + center - Number(extraZone) * 70 - Number(linked && !this.o.intent?.pendulum) * 35;
    });
    return this.select(chosen.slice(0, count).map(x => x.index), this.p.opcode === 24 ? '选择封锁区域' : '规划灵摆区和连接端', a.code);
  }

  private counters() {
    const cards = (this.p.cards ?? []).map(c => this.detail(c)), count = this.p.count;
    if (!integer(count, 0, 65535) || cards.some(c => !integer(c.available, 0, 65535)))
      return fail('malformed native counter allocation');
    let remaining = count;
    const counts = cards.map(() => 0);
    for (const row of ranked(cards, c => c.controller === 1 ? 500 + this.removal(c, 'send') :
      boss(c) ? -500 : 100 - atk(c) / 50)) {
      counts[row.index] = Math.min(row.item.available!, remaining);
      remaining -= counts[row.index];
    }
    if (remaining) return fail('insufficient counters in the native pool');
    return { answer: { counts }, reason: '优先消耗对方或非终场卡的指示物' };
  }

  answer(): Decision {
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: case 143: return this.options();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: {
        const c = this.p.card ? this.detail(this.p.card) : this.o.arriving?.code === this.p.code ?
          this.o.arriving : cardOf(this.p.code ?? 0, L.MZ);
        if (!c?.code) return fail('unknown monster for position selection');
        const preferred = publicBattlePosition(c, this.foes, this.own && this.s.turn > 1 && this.s.phase === MAIN1);
        const row = ranked(this.p.choices ?? [], x => Number(x.value === preferred) * 100 +
          Number(!!(x.value & P.FACE_UP)) * 20 - Number(x.value === P.ATTACK && atk(c) < 1000) * 15)[0];
        if (!row) return fail('empty native position selection');
        return this.value(row.item.value, '选择战斗表示', c.code);
      }
      case 21: case 25: {
        const rows = ranked((this.p.cards ?? []).map(c => this.detail(c)), c =>
          this.p.opcode === 21 ? this.effect(c, this.infer(c)) : this.handValue(c));
        if (!rows.length) return fail('empty native ordering');
        return this.select(rows.map(r => r.index), '按检索与苏生优先级排序');
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: return this.value(2, '猜拳选择剪刀');
      case 142: {
        const a = this.actor();
        const enemy = this.o.chain.findLast(e => e.controller === 1 && !e.negated && !e.solved);
        if (a.code !== C.crossout || !enemy || !this.left(enemy.code) ||
            this.p.announceCards && !this.p.announceCards.some(c => artworkCode(c.code) === enemy.code))
          return fail('Crossout has no declarable pending opponent card');
        return { answer: { value: enemy.code }, reason: '抹杀指名当前对方连锁', code: C.crossout };
      }
      default: return fail('unsupported native opcode ' + this.p.opcode);
    }
  }
}

function validPlace(value: unknown): value is Place {
  if (!value || typeof value !== 'object') return false;
  const p = value as Place;
  return integer(p.controller, 0, 1) && integer(p.location, 1, 255) && integer(p.sequence, 0, 255);
}
function validCard(value: unknown): value is Card {
  return validPlace(value) && integer((value as Card).code, 0, 0x7fffffff);
}

export class DddPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: DddDeck;
  private readonly variant: Variant;
  private readonly obs = new Observation();
  private decisions = 0;
  private trace: { turn: number; opcode: number; code?: number; reason: string }[] = [];

  constructor(deck: DddDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => integer(id, 1, 0x7ffffffe)))) fail('expected physical Main and Extra card IDs');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.variant = this.deck.main.includes(C.engraver) ? 'fiendsmith' : this.deck.main.includes(C.fallen) ? 'ocg' :
      this.deck.main.includes(C.rage) ? 'pure' : 'meta';
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) || !integer(state.turn) ||
        !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(lp => integer(lp)) ||
        messages !== undefined && !Array.isArray(messages)) return fail('invalid visible state');
    if (state.prompt == null) return null;
    const p = state.prompt;
    if (p.retry || !integer(p.opcode, 1, 255) || p.player !== undefined && p.player !== 0 ||
        p.code !== undefined && !integer(p.code, 0, 0x7fffffff) ||
        p.description !== undefined && !integer(p.description) || p.card !== undefined && !validCard(p.card) ||
        [p.cards, p.selected, p.mandatory].some(xs => xs !== undefined && (!Array.isArray(xs) || !xs.every(validCard))) ||
        p.places !== undefined && (!Array.isArray(p.places) || !p.places.every(x => validPlace(x) &&
          (x.location === L.MZ ? x.sequence <= 6 : x.location === L.SZ && x.sequence <= 7))) ||
        p.choices !== undefined && (!Array.isArray(p.choices) || p.choices.some(c => !c || typeof c.label !== 'string' ||
          !integer(c.value, -1) || c.card != null && !validCard(c.card)))) return fail('invalid native prompt or RETRY ' + p.opcode);
    const { announceCards, ...prompt } = p;
    const view = artworkView({ ...state, prompt });
    this.obs.observe(view.turn, messages);
    this.obs.seeSetSpells(view.cards);
    const decision = this.cardPolicy.answer(view, messages) ??
      new Policy(view, { ...view.prompt, announceCards }, this.obs, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: p.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const o = this.obs;
    return { program: 'ddd' as const, variant: this.variant, turn: o.turn, decisions: this.decisions,
      locks: { ddOnly: o.ddOnly, fiendOnly: o.fiendOnly, impulse: o.impulse, fiendAttacks: o.fiendAttacks },
      drawTax: { active: [...o.taxes.keys()], draws: o.taxDraws, specials: o.taxSummons }, summons: [...o.summons],
      trace: this.trace.map(x => ({ ...x })) };
  }
}
