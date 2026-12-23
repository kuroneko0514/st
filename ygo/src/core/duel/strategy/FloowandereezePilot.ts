import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, SHARED_POS as P, canSafelyAttackTarget, isBattleAttackTargetPrompt,
  parseNativeMessages, resolvePromptCardCode, solveSelectSum, solveWeightedTribute,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import { publicSelectionDetails } from './SharedPublicEffects.ts';

export const FLOOWANDEREEZE_CARDS = {
  slayer: 2263869, // 月女神之镞
  phoenix: 2857636, // 梦幻崩影·凤凰
  cowrie: 5993144, // 燕贝
  cyclone: 8267140, // 宇宙旋风
  starling: 8491961, // 抒情歌鸲-吟诵椋鸟
  aggregator: 9940036, // 分体论聚合员
  bucephalus: 10019086, // 铁兽式强袭机动兵装改“牛头伯劳2”
  garura: 11765832, // 共命之翼 迦楼罗
  raigeki: 12580477, // 雷击
  evenly: 15693423, // 颉颃胜负
  toccan: 17827173, // 随风旅鸟×巨嘴鸟
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  robina: 18940725, // 随风旅鸟×知更鸟
  maxx: 23434538, // 增殖的G
  gravity: 23656668, // 重力控制者
  called: 24224830, // 墓穴的指名者
  loseTurn: 24348804, // 休息一回
  kujaku: 24384095, // 九蛇孔雀
  crow: 24508238, // D.D.乌鸦
  fucho: 27240101, // 耳边风风鸟
  map: 28126717, // 随风旅鸟与谜之地图
  apex: 29587993, // 霞之谷的巨神鸟
  steel: 32986898, // 肃星之钢机
  mouser: 33781156, // 铁兽式击灭兵装“捕鼠猫”
  princessprite: 33909817, // 森罗的姬芽宫
  thrust: 35269904, // 三战之号
  unicorn: 38342335, // 梦幻崩影·独角兽
  town: 41215808, // 随风旅鸟与梦之町
  ghost: 41248270, // 流量幽灵
  elfobia: 44663232, // 异怪之妖精 艾尔佛彼娅
  nightingale: 48608796, // 抒情歌鸲-聚集夜莺
  queen: 48928529, // No.83 银河女王
  extravagance: 49238328, // 强欲而金满之壶
  burst: 49725936, // 三发点射龙
  sheep: 50277355, // 交织绵羊
  jack: 51697825, // 吓人手中盒
  geonator: 52119435, // 转晶之矿物协调者
  simorgh: 52843699, // 绝神鸟 斯摩夫
  snowl: 53212882, // 随风旅鸟×雪猫头鹰
  eglen: 54334420, // 随风旅鸟×白头鹰
  ruler: 54693926, // 冥王结界波
  winds: 55521751, // 随风旅鸟与未知之风
  ripple: 56410769, // 波纹鸟
  nova: 58069384, // 电子龙·新星
  advent: 69087397, // 随风旅鸟与旅行准备
  raiza: 69327790, // 烈风帝 莱扎
  thunderbird: 69448290, // 霞之谷的雷鸟
  downerd: 72167543, // 扫兴书呆魔术师
  rotation: 73468603, // 舞台旋转
  terraforming: 73628505, // 星球改造
  belle: 73642296, // 屋敷童
  mechaba: 75286621, // 召唤兽 梅尔卡巴
  cerberus: 75452921, // 梦幻崩影·地狱犬
  sarcophagus: 75500286, // 封印之黄金柜
  sea: 77610503, // 随风旅鸟与恐怖之海
  stri: 80433039, // 随风旅鸟×鸵鸟
  ntss: 80532587, // 旧神 努茨
  empen: 80611581, // 随风旅鸟×帝企
  fissure: 81674782, // 次元的裂缝
  wagon: 83656563, // 中生代化石机动车 骷髅旅行车
  swordsman: 84121193, // 代码破坏者·病毒剑士
  prosperity: 84211599, // 金满而谦虚之壶
  accesscode: 86066372, // 访问码语者
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  rivalry: 90846359, // 群雄割据
  shifter: 91800273, // 次元吸引者
  elborz: 92223430, // 神鸟的灵峰 厄尔布尔士山
  malong: 93125329, // 金云兽-马龙
  sunny: 93672138, // 邪恶★双子克星 麻烦·桑妮
  droll: 94145021, // 小丑与锁鸟
  veiler: 97268402, // 效果遮蒙者
  goddess: 98127546, // 闭锁世界的冥神
  pegasus: 98506199, // 风飞马@火灵天星
  duality: 98645731, // 强欲而谦虚之壶
  shuraig: 99726621, // 铁兽战线 凶鸟之施莱格
  duster: 18144506, // 鹰身女妖的羽毛扫
  featherStorm: 87639778, // 鹰身女妖的羽毛吹雪
  imperm: 10045474, // 无限泡影
} as const;

export interface FloowandereezeDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  description?: number | string;
  status?: number;
  direct?: boolean | number;
  forced?: boolean;
  tribute?: number;
  parameter?: number;
  available?: number;
}
interface Choice { value: number; label: string; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  announceCards?: readonly Card[];
  hint?: number | string;
  mode?: number;
  target?: number;
  count?: number;
  forced?: boolean;
  toBp?: boolean;
  toM2?: boolean;
  toEp?: boolean;
}
interface State {
  cards: readonly Card[];
  turn: number;
  phase: number;
  turnPlayer: number;
  lp: readonly number[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Link = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }>;
const C = FLOOWANDEREEZE_CARDS;
const small = new Set<number>([C.robina, C.eglen, C.stri, C.toccan]);
const bosses = new Set<number>([C.empen, C.raiza, C.apex, C.snowl]);
const family = new Set<number>([...small, C.empen, C.snowl, C.map, C.advent, C.winds, C.town, C.sea]);
const windBirds = new Set<number>([C.eglen, C.toccan, C.empen, C.apex, C.raiza, C.kujaku]);
const backrow = new Set<number>([C.town, C.sea, C.advent, C.cowrie, C.called, C.cyclone, C.featherStorm,
  C.rivalry, C.loseTurn, C.evenly]);
const face = (c: Card) => !!((c.position ?? 1) & P.FACE_UP);
const live = (c: Card) => face(c) && !c.disabled && !((c.status ?? 0) & 1);
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const inList = (code: number, ...codes: number[]) => codes.includes(code);
const effectIndex = (id: number, desc: number) => Math.floor(desc / 16) === id ? desc % 16 : -1;
const rank = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, i) => ({ item, i, score: score(item) })).sort((a, b) => b.score - a.score);

class Memory {
  turn = -1;
  used = new Set<number>();
  chain = new Map<number, Link>();
  solving = 0;
  intent = 0;
  hint = 0;
  targetedZones = new Set<number>();
  attacker?: Card;
  revealed = 0;
  reduced = false;
  special = false;
  noSpecial = false;
  shifterUntil = -1;
  private offset = 0;
  private last?: NativeMessage;

  private clearChain() {
    this.chain.clear();
    this.solving = this.intent = this.revealed = 0;
  }

  observe(turn: number, seat: number, history?: readonly NativeMessage[]) {
    if (turn !== this.turn) {
      this.clearChain();
      this.hint = 0;
      this.targetedZones.clear();
      this.used.clear();
      this.attacker = undefined;
      this.reduced = this.special = this.noSpecial = false;
      this.turn = turn;
    }
    if (!history?.length) return;
    const start = this.last && history[this.offset - 1]?.raw === this.last.raw ? this.offset : 0;
    this.offset = history.length;
    this.last = history.at(-1);
    // The shared parser handles the chain. Supplement it with SELECTMSG and BECOME_TARGET.
    // Selection hints fit in the low word for either payload width.
    const fresh = history.slice(start);
    for (const msg of fresh) {
      if (msg.opcode === 2 && msg.raw.slice(2, 4) === '03' && parseInt(msg.raw.slice(4, 6), 16) === seat)
        this.hint = parseInt(msg.raw.slice(8, 10) + msg.raw.slice(6, 8), 16);
      if (msg.opcode === 74 || msg.opcode === 40) this.hint = 0;
      if (inList(msg.opcode, 40, 70, 73, 74)) this.targetedZones.clear();
      if (msg.opcode === 83) {
        const bytes = Uint8Array.from(msg.raw.match(/../g) ?? [], x => parseInt(x, 16));
        for (let i = 0; i < bytes[1]; i++) {
          const at = 2 + i * 4;
          if (bytes[at] === seat && bytes[at + 1] === L.MZ) this.targetedZones.add(bytes[at + 2]);
        }
      }
    }
    let remainingTurns = fresh.filter(msg => msg.opcode === 40).length;
    for (const e of parseNativeMessages(fresh)) {
      if (e.kind === 'new_turn') {
        remainingTurns--;
        this.clearChain();
        this.attacker = undefined;
        this.used.clear();
        this.reduced = this.special = this.noSpecial = false;
      } else if (e.kind === 'chain_end') this.clearChain();
      else if (e.kind === 'sp_summoning' && e.controller === seat) this.special = true;
      else if (e.kind === 'chaining') {
        this.chain.set(e.chainIndex, e);
        this.intent = 0;
        if (e.controller === seat && e.code === C.simorgh && e.location === L.MZ) this.used.add(e.code);
        if (e.controller === seat && small.has(e.code)) {
          if (e.location === L.MZ) this.used.add(e.code);
          this.noSpecial = true;
        }
      } else if (e.kind === 'chain_solving') {
        this.intent = 0;
        this.solving = e.chainIndex;
      } else if (e.kind === 'chain_negated') this.chain.delete(e.chainIndex);
      else if (e.kind === 'chain_solved') {
        const link = this.chain.get(e.chainIndex);
        if (link?.code === C.shifter) this.shifterUntil = turn - remainingTurns + 1;
        if (link?.controller === seat) {
          if (link.code === C.elborz && effectIndex(link.code, link.desc) === 0) this.reduced = true;
          if (link.code === C.duality) this.noSpecial = true;
        }
        this.chain.delete(e.chainIndex);
        this.solving = 0;
      }
    }
  }
}

export class FloowandereezePilot {
  private readonly deck: FloowandereezeDeck;
  private readonly seat?: number;
  private readonly mem = new Memory();
  private decisions = 0;
  private readonly trace: Array<{ turn: number; opcode: number; reason: string; code?: number }> = [];

  constructor(deck: FloowandereezeDeck, seat?: number) {
    this.deck = artworkDeck(deck);
    this.seat = seat;
  }

  status() {
    const m = this.mem;
    return {
      program: 'floowandereeze' as const, turn: Math.max(m.turn, 0), decisions: this.decisions,
      variant: this.deck.main.includes(C.thunderbird) ? 'apex' : this.deck.main.includes(C.fissure) ? 'control' :
        this.deck.main.includes(C.cowrie) ? 'betb' : 'md',
      locks: { noSpecial: m.noSpecial }, used: [...m.used], trace: this.trace.map(t => ({ ...t })),
    };
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state.prompt) return null;
    const { announceCards, ...raw } = state.prompt;
    const p = artworkView(raw);
    const seat = this.seat ?? p.player ?? 0;
    if (p.player !== undefined && p.player !== seat) return null;
    this.mem.observe(state.turn, seat, messages);
    const decision = this.choose(state, { ...p, announceCards }, seat);
    this.decisions++;
    this.trace.push({ turn: state.turn, opcode: p.opcode, reason: decision.reason, code: decision.code });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  private choose(state: State, p: Prompt, seat: number): Decision {
    const m = this.mem;
    const relative = (c: Card): Card => ({ ...c, controller: c.controller ^ seat });
    const cards = artworkView(state.cards).map(relative);
    const detail = (c: Card): Card => publicSelectionDetails(relative(c), cards);
    const mine = cards.filter(c => !c.controller);
    const hand = mine.filter(c => c.location === L.HAND);
    const board = mine.filter(c => c.location === L.MZ);
    const grave = mine.filter(c => c.location === L.GY);
    const removed = mine.filter(c => c.location === L.BANISHED);
    const field = mine.filter(c => c.location === L.MZ || c.location === L.SZ);
    const foes = cards.filter(c => c.controller && (c.location === L.MZ || c.location === L.SZ));
    const monsters = foes.filter(c => c.location === L.MZ);
    const foeGrave = cards.filter(c => c.controller && c.location === L.GY);
    const active = (code: number) => field.some(c => c.code === code && live(c));
    const held = (code: number) => has(hand, code);
    const available = (code: number) => held(code) || has(field, code);
    const own = state.turnPlayer === seat;
    const battle = state.phase >= 8 && state.phase <= 128;
    const main = state.phase === 4 || state.phase === 256;
    const top = m.chain.get(m.solving) ?? [...m.chain.values()].at(-1);
    const enemy = top && top.controller !== seat ? top : undefined;
    const hint = Number(p.hint) || m.hint;
    if (inList(p.opcode, 10, 11, 15, 20, 26)) m.hint = 0;
    const desc = Number(p.description ?? p.card?.description ?? 0);
    const described = artworkCode(Math.floor(desc / 16));
    const source = resolvePromptCardCode(p) || (described > 1000 ? described : 0) || m.intent || top?.code || 0;
    const value = (value: number, reason: string, code = source): Decision => ({ answer: { value }, reason, code });
    const pick = (indices: number[], reason: string): Decision => ({ answer: { indices }, reason, code: source });
    const cancel = (reason: string): Decision => ({ answer: { cancel: true }, reason, code: source });
    const choices = p.choices ?? [];
    const pool = (p.cards ?? []).map(detail);
    const min = p.min ?? 1, max = p.max ?? Math.max(min, 1);
    const duplicate = (code: number) => hand.filter(c => c.code === code).length > 1;
    const dodge = !!enemy && inList(enemy.code, C.imperm, C.veiler);
    const threatened = (c: Card) => dodge && c.location === L.MZ && small.has(c.code) &&
      (m.targetedZones.size ? m.targetedZones.has(c.sequence) :
        [...m.chain.values()].some(e => e.controller === seat && e.code === c.code && e.location === L.MZ));
    const fodder = (c: Card) => !c.controller && c.location === L.MZ &&
      (small.has(c.code) || c.code === C.kujaku || c.code === C.simorgh && (m.used.has(c.code) || !live(c)));
    const spare = board.filter(fodder);
    const winds = active(C.winds) && foes.length > 0;
    const tributeReady = spare.length >= 2 || (spare.length > 0 && (winds || m.reduced));
    const graveTarget = grave.length + foeGrave.length > 0;
    const recovery = removed.some(c => family.has(c.code));
    const removal = (c: Card) => publicFieldRemovalValue(c, undefined, { cards, mode: 'return' });
    const boss = (code: number) => {
      // Raiza's first field target is mandatory whenever either graveyard has a card.
      if (code === C.raiza && (!foes.length || winds && foes.length === 1 && spare.length < 2)) return -80;
      if (active(code)) return 15;
      if (code === C.raiza) return graveTarget ? (own ? 155 : 225) : 105;
      if (code === C.empen) return own ? 210 : 186;
      if (code === C.apex) return !own || active(C.empen) ? 199 : 165;
      return code === C.snowl ? 135 : 0;
    };
    const normal = (c: Card): number => {
      if (bosses.has(c.code)) return tributeReady ? boss(c.code) : -900;
      if (small.has(c.code)) {
        if (m.special) return -50;
        if (m.used.has(c.code)) return 2;
        if (c.code === C.robina) return 140;
        if (c.code === C.eglen) return 130;
        if (c.code === C.stri) return graveTarget ? 113 : 8;
        return recovery ? 109 : 7;
      }
      if (c.code === C.simorgh) return 85;
      if (c.code === C.kujaku) return 51;
      if (c.code === C.thunderbird && active(C.apex) && !m.noSpecial) return 72;
      return -100;
    };
    const search = (c: Card): number => {
      const id = c.code;
      if (held(id)) return 10;
      if (id === C.robina && !m.used.has(id) && !active(id)) return 300;
      if (id === C.map && !active(id) && hand.some(x => small.has(x.code))) return 275;
      if (id === C.eglen && !m.used.has(id) && !active(id)) return 260;
      if (id === C.advent && !held(C.robina)) return 240;
      if (id === C.map && !active(id)) return 218;
      if (id === C.terraforming && !available(C.map)) return 215;
      if (id === C.town && !available(id)) return 200;
      if (id === C.stri && graveTarget) return 190;
      if (id === C.toccan && recovery) return 185;
      if (id === C.winds && !active(id)) return foes.length ? 180 : 145;
      if (id === C.advent) return 163;
      if (bosses.has(id)) return boss(id) * 0.75;
      if (small.has(id)) return 102;
      if (inList(id, C.jack, C.cowrie, C.duality, C.prosperity)) return 120;
      return 40;
    };
    const cost = (c: Card) => {
      if (threatened(c)) return 450;
      if (c.location === L.MZ && !fodder(c)) return -1000;
      if (small.has(c.code)) {
        if (c.location === L.MZ) return dodge ? 310 : 75;
        if (duplicate(c.code) || m.used.has(c.code)) return 250;
        return c.code === C.robina ? 25 : c.code === C.eglen ? 67 : 165;
      }
      if (duplicate(c.code)) return 185;
      if (bosses.has(c.code)) return -50;
      if (inList(c.code, C.town, C.map, C.advent)) return 15;
      return 95;
    };
    const tribute = (c: Card) => c.controller ? 500 + removal(c) : fodder(c) ?
      (small.has(c.code) ? 140 : 100) + (windBirds.has(c.code) ? 20 : 0) :
      bosses.has(c.code) ? -10000 : -500;
    const followup = (id: number) => hand.some(c => normal(c) > 10 &&
      (id === C.empen || c.code !== C.thunderbird));
    const wind = board.some(c => face(c) && (windBirds.has(c.code) || c.attribute === 8 && c.race === 0x200));
    const canFlip = monsters.some(c => face(c) && !c.link && !((c.type ?? 0) & 0x4000000));
    const canBanish = hand.some(c => small.has(c.code) || c.code === C.simorgh || bosses.has(c.code)) || spare.length > 0;
    const effect = (c: Card, index: number): number => {
      const id = c.code;
      if (small.has(id)) {
        if (m.special) return -100;
        if (c.location === L.BANISHED || index === 1) return 300;
        if (index === 2) return followup(id) ? 110 : -10;
        return m.used.has(id) ? -1 : 500;
      }
      switch (id) {
        case C.empen:
          if (index === 2) return followup(id) ? 110 : -10;
          if (index === 1 || battle && index < 0) return battle && hand.length ? 490 : -1;
          return 510;
        case C.raiza: return index === 2 ? (foes.length > (graveTarget ? 1 : 0) ? 200 : -1) : 480;
        case C.apex: return enemy || !top && !own ? 460 : -1;
        case C.snowl: return own ? 160 : canFlip && hand.length ? 350 : -1;
        case C.map:
          if (c.location === L.HAND) return 235;
          if (!own || index === 1) return hand.some(x => family.has(x.code) && normal(x) > 10) ? 385 : -1;
          return hand.some(x => small.has(x.code)) ? 220 : -1;
        case C.town:
          if (c.location === L.GY || index === 1) return canFlip ? 440 : -1;
          return main && !own && hand.some(x => normal(x) > 0 && !bosses.has(x.code) && x.code !== C.thunderbird) ? 355 : -1;
        case C.winds:
          if (c.location === L.HAND || !face(c)) return 207;
          if (index === 0) return winds && spare.length ? 210 : -1;
          return hand.some(x => duplicate(x.code) && (small.has(x.code) || bosses.has(x.code))) ? 95 : -1;
        case C.advent: case C.cowrie:
          if (dodge && spare.length) return !m.targetedZones.size || spare.some(threatened) ? 600 : -1;
          if (!own || top || !canBanish) return -1;
          if (!held(C.robina) && !m.used.has(C.robina)) return 205;
          return id === C.advent && !available(C.map) && hand.some(x => small.has(x.code) && cost(x) > 100) ? 175 : -1;
        case C.shifter: return !grave.length && m.shifterUntil < state.turn ? 650 : -1;
        case C.featherStorm: return c.location === L.GY || wind && (!own || enemy) ? 455 : -1;
        case C.extravagance: return 340;
        case C.prosperity: return held(C.robina) ? 310 : 345;
        case C.duality: return m.special ? -1 : 268;
        case C.terraforming: case C.sarcophagus: case C.jack: return 243;
        case C.rotation: return available(C.map) ? -1 : 230;
        case C.elborz: return c.location === L.HAND && active(C.map) ? -1 : 168;
        case C.fissure: return active(id) ? -1 : 245;
        case C.rivalry: case C.loseTurn: return !own && !active(id) ? 140 : -1;
        case C.evenly: return foes.length > field.length ? 390 : -1;
        case C.sea: case C.belle: case C.droll: return 425;
        case C.called: return enemy ? 415 : -1;
        case C.crow: return enemy && foeGrave.length ? 340 : -1;
        case C.maxx: case C.veiler: return own ? -1 : 320;
        case C.ruler: case C.raigeki: case C.slayer: return monsters.length ? 285 : -1;
        case C.duster: case C.cyclone: return foes.some(x => x.location === L.SZ) ? 282 : -1;
        case C.thrust: return 250;
        case C.simorgh: case C.kujaku: return 270;
        case C.ntss: case C.wagon: case C.aggregator: case C.malong: case C.pegasus: return foes.length ? 230 : -1;
        case C.garura: case C.bucephalus: case C.shuraig: return 210;
        default: return -1;
      }
    };

    const defend = (a: Card, b: Card): Card => {
      if (a.code !== C.empen || !live(a) || !hand.length || !b.code) return b;
      return { ...b, attack: Math.floor((b.attack ?? 0) / 2), defense: Math.floor((b.defense ?? 0) / 2) };
    };
    const battleScore = (a: Card, b: Card) => publicBattleAttackValue(a, defend(a, b), { cards });
    if (inList(p.opcode, 10, 11, 16)) {
      const idle = p.opcode === 11, chain = p.opcode === 16;
      const forced = chain && choices.some(x => x.card?.forced);
      const menu = forced ? choices.filter(x => x.card?.forced) : [...choices];
      const add = (value: number, label: string) => {
        if (!menu.some(x => x.value === value)) menu.push({ value, label });
      };
      if (chain && !p.forced && !forced) add(-1, '不连锁');
      if (p.toBp) add(6, '进入战斗阶段');
      if (p.toM2) add(2, '进入主要阶段 2');
      if (p.toEp) add(idle ? 7 : 3, '结束回合');
      const action = (x: Choice) => chain ? 5 : idle ? x.value & 0xffff : (x.value & 0xffff) === 1 ? 9 : 5;
      const evenly = own && state.phase === 4 && state.turn > 1 && held(C.evenly) && !field.length && foes.length > 1;
      const scored = rank(menu, x => {
        if (!x.card) {
          if (chain) return p.forced ? -2000 : 0;
          if (idle && x.value === 6) return evenly ? 700 : 4;
          if (!idle && x.value === 2) return 4;
          return x.value === 8 ? -1000 : 1;
        }
        const c = detail(x.card);
        if (c.controller) return -1200;
        switch (action(x)) {
          case 0: return normal(c);
          case 4: return backrow.has(c.code) && !has(field, c.code) ? 35 : -10;
          case 5: return effect(c, effectIndex(c.code, Number(x.card.description || x.descriptionId || 0)));
          case 9: {
            const direct = !!c.direct || x.label === '直接攻击';
            if (!canSafelyAttackTarget(c, monsters.map(b => defend(c, b)), x => x, direct, { cards })) return -50;
            return 90 + (c.attack ?? 0) / 100;
          }
          default: return -900; // Never trade the normal summon chain for Extra Deck bodies.
        }
      });
      const best = scored[0]?.item;
      if (!best) return value(chain ? -1 : idle ? 7 : 3, '结束当前阶段');
      if (best.card) {
        m.intent = best.card.code;
        if (action(best) === 9) m.attacker = detail(best.card);
      } else if (!chain) {
        m.intent = 0;
        m.attacker = undefined;
      }
      return value(best.value, best.label, best.card?.code ?? 0);
    }
    if (p.opcode === 12 || p.opcode === 13) {
      const c = p.card ? detail(p.card) : mine.find(x => x.code === source) ??
        { code: source, location: 0, controller: 0, sequence: 0 };
      const index = effectIndex(source, desc);
      const yes = effect(c, index) > 0;
      if (yes) m.intent = source;
      return value(yes ? 1 : 0, yes ? '发动效果或继续召唤' : '保留资源');
    }
    if (p.opcode === 14 || p.opcode === 143) {
      const options = rank(choices, x => {
        const d = Number(x.descriptionId || x.card?.description || x.label);
        const id = Math.floor(d / 16);
        if (id === C.winds && winds && spare.length) {
          if (source === C.raiza && foes.length === 1 && spare.length >= 2) return -50;
          return 500;
        }
        if (id === C.raiza) return d % 16 === 4 ? 250 : -100;
        if (inList(id, C.extravagance, C.prosperity)) return 100 + d % 16;
        if (inList(source, C.extravagance, C.prosperity)) return x.value;
        return 0;
      });
      const best = options[0]?.item;
      if (best && Math.floor(Number(best.descriptionId ?? best.label) / 16) === C.winds) m.intent = C.winds;
      return value(best?.value ?? 0, '选择召唤方式、牌顶顺序或壶的数量');
    }
    if (p.opcode === 19) {
      const order = bosses.has(source) ? [1, 4, 8, 2] : [4, 1, 8, 2];
      return value(order.find(v => choices.some(x => x.value === v)) ?? choices[0]?.value ?? 1, '选择表示形式');
    }
    if (p.opcode === 18 || p.opcode === 24)
      return pick(rank(p.places ?? [], x => x.sequence < 5 ? 10 - Math.abs(2 - x.sequence) : 0)
        .slice(0, p.count || 1).map(r => r.i), '选择可用区域');
    if (p.opcode === 22) {
      let left = p.count ?? 0;
      const counts = pool.map(c => {
        const n = Math.min(left, c.available ?? 0);
        left -= n;
        return n;
      });
      return { answer: { counts }, reason: '移除指示物' };
    }
    if (p.opcode === 23) return pick(solveSelectSum({ ...p, cards: pool }, tribute) ?? [], '满足素材合计');
    if (p.opcode === 132) return value(2, '猜拳');
    if (p.opcode === 142) return value(p.announceCards?.[0]?.code ?? C.robina, '宣言卡名');
    if (p.opcode === 140 || p.opcode === 141)
      return pick(rank(choices, x => +(x.value === (p.opcode === 140 ? 0x200 : 8)))
        .slice(0, p.count ?? 1).map(x => x.i), '宣言鸟兽族或风属性');
    if (p.opcode === 21 || p.opcode === 25) {
      const order = rank(pool, c => p.opcode === 25 ? search(c) :
        c.location === L.BANISHED ? 0 : c.code === C.empen || small.has(c.code) ? 200 : 100);
      return pick(order.map(x => x.i), '先检索，后回手');
    }

    if (p.opcode === 20) {
      // Filter before solving. The shared solver prefers fewer bodies even when a boss counts twice.
      const safe = pool.map((c, i) => ({ ...c, i })).filter(c => fodder(c) || c.controller);
      const solution = solveWeightedTribute(safe, min, p.max, tribute);
      if (solution) return pick(solution.map(i => safe[i].i), '优先解放小鸟');
      if (p.cancelable) return cancel('保留上级怪兽');
      const expendable = pool.map((c, i) => ({ ...c, i })).filter(c => c.controller || !bosses.has(c.code));
      const fallback = solveWeightedTribute(expendable, min, p.max, tribute);
      if (fallback) return pick(fallback.map(i => expendable[i].i), '强制解放时保留上级怪兽');
      return pick(solveWeightedTribute(pool, min, p.max, tribute) ?? rank(pool, tribute).slice(0, min).map(x => x.i),
        '强制解放时满足祭品数量');
    }

    const attacker = m.attacker ?? board.find(c => (c.position ?? 1) & P.ATTACK);
    const attacking = p.opcode === 15 && !p.code && !p.card && (!hint || hint === 549) &&
      isBattleAttackTargetPrompt(own, battle, m.chain.size, min, max, pool) && attacker;
    const selection = (c: Card): number => {
      const id = c.code;
      if (attacking) return battleScore(attacking, c);
      if (hint === 531 || (hint === 500 && source !== C.cowrie) ||
        (hint === 504 && c.location === L.MZ && !c.controller && winds)) return tribute(c);
      if (c.controller) {
        if (c.location === L.GY) {
          if (source === C.called && id === enemy?.code) return 900;
          if (source === C.raiza) {
            // Extra Deck cards cannot clog the next draw. Prefer a slow trap to a live hand trap.
            if ((c.type ?? 0) & 0x4802040) return 110;
            if ((c.type ?? 0) & 4) return 420;
            return inList(id, C.maxx, C.veiler, C.droll, C.belle) ? 120 : 320;
          }
          return 250 + publicGraveRemovalValue(c, { cards });
        }
        return 300 + removal(c);
      }
      if (c.location === L.EXTRA) {
        const payload = inList(id, C.ntss, C.aggregator, C.malong, C.garura, C.bucephalus) ? 100 : 10;
        return source === C.slayer || source === C.bucephalus ? payload : 120 - payload;
      }
      if (c.location === L.GY) {
        if (source === C.stri && family.has(id) && held(C.toccan) && id !== C.town) return 180;
        return id === C.town ? -70 : source === C.raiza ? search(c) : 5;
      }
      if (c.location === L.BANISHED) return id === C.empen && !available(id) ? 380 : search(c);
      if (c.location === L.MZ || c.location === L.SZ) {
        if (source === C.apex) return id === C.thunderbird ? 250 : id === C.apex ? 150 : 0;
        if (inList(source, C.advent, C.cowrie)) return cost(c);
        if (source === C.raiza && id === C.raiza) return 40;
        return tribute(c);
      }
      if (c.location === L.HAND) {
        if (inList(hint, 508, 509)) return normal(c);
        if (source === C.map && own) return small.has(id) ? normal(c) : -1;
        if (source === C.elborz && bosses.has(id)) return boss(id);
        if (inList(hint, 501, 503, 504, 505) || inList(source, C.advent, C.cowrie, C.snowl, C.winds) ||
          source === C.empen && battle) return cost(c);
        return normal(c);
      }
      if (source === C.map || source === C.sarcophagus) {
        if (!small.has(id) || id === m.revealed) return -1;
        if (held(id)) return 5;
        if (id === C.robina && m.revealed !== C.robina) return 310;
        if (id === C.eglen) return 300;
        return id === C.stri ? 245 : 230;
      }
      if (source === C.robina && id === C.eglen && !held(id)) return 410;
      if (source === C.eglen) return held(id) ? 0 : boss(id);
      if (source === C.empen) {
        if (available(id)) return 1;
        if (id === C.town) return 440;
        if (id === C.winds && foes.length) return 410;
        if (id === C.advent) return 385;
        if (id === C.map) return 370;
      }
      if (source === C.thrust && id === C.town && !available(id)) return 410;
      return search(c);
    };
    const rows = rank(pool, selection);
    const best = rows[0];
    if (p.opcode === 26) {
      if (p.finishable && (!best || best.score <= 0 || (p.selected?.length ?? 0) >= min))
        return cancel('结束选择');
      if (!best && p.selected?.length) return pick([pool.length], '撤回已选目标');
    }
    if (p.cancelable && (!best || best.score < 0 && (attacking || !best.item.controller))) return cancel('避免不利目标');
    if (source === C.map && best?.item.location === L.HAND) m.revealed = best.item.code;
    if (best?.item.location === L.HAND && bosses.has(best.item.code) &&
      (hint === 508 || small.has(source) || source === C.empen && !battle)) m.intent = best.item.code;
    const n = p.opcode === 26 ? 1 : Math.min(max, Math.max(min, (best?.score ?? 0) > 0 ? 1 : 0));
    return pick(rows.slice(0, n).map(x => x.i), attacking ? '选择安全攻击目标' : '选择效果对象或召唤对象');
  }
}
