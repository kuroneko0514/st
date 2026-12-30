import { zeusBase, zeusGain, zeusMaterial, zeusNativeWipe, zeusReload } from './SharedZeusPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, SHARED_POS as P, GENERIC_HANDTRAPS,
  parseNativeMessages, resolvePromptCardCode, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  guardNormalSummon, guardHandTrapPhase, guardGenericEffectYn, guardTurnOneExtraSummon,
  guardBossCostScore, solveSelectSum, solveWeightedTribute,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { PublicBattleMemory, publicBattleAttackValue, publicBattlePosition, publicMonsterView, publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';

export const SPRIGHT_CARDS = {
  pureLight: 1249315, // 圣光之宣告者
  ronin: 1357146, // 粹蛙
  carrot: 2311090, // 卫星闪灵·萝卜精灵
  requiem: 2463794, // 刻魔的镇魂棺
  djinn: 3790062, // No.65 裁断魔人
  deal: 6636319, // 邪恶★双子 姬丝基勒·交易
  home: 8083925, // 直播☆双子入口页
  swap: 9126351, // 鬼青蛙
  kiLink: 9205573, // 邪恶★双子 姬丝基勒
  mirror: 9396662, // 冰结界的镜魔师
  oni: 9486959, // 神隐鬼火丸
  imperm: 10045474, // 无限泡影
  jet: 13533678, // 卫星闪灵·喷流灵
  storm: 14532163, // 闪电风暴
  ash: 14558127, // 灰流丽
  starter: 15443125, // 卫星闪灵启辉器
  maxx: 23434538, // 增殖的G
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  talent: 25311006, // 三战之才
  filly: 25919316, // 维修区骑士·菲尔
  nibiru: 27204311, // 原始生命态 尼比鲁
  elf: 27381364, // 卫星闪灵·淘气精灵
  lacrima: 28803166, // 红泪之魔 落泪
  sp: 29301450, // S：P小夜骑士
  forest: 30439101, // 森之童话动物家族
  mosquito: 32453837, // No.2 蚊学忍者 影蚊
  agnumday: 32991300, // 刻魔的神圣棺
  ki: 36326160, // 直播☆双子 姬丝基勒
  lilLink: 36609518, // 邪恶★双子 璃拉
  centaurea: 36776089, // 神骑 矢车菊圣人马
  snitch: 37582948, // 直播☆双子麻烦桑
  impulse: 40366667, // 灵王的波动
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  gamma: 42431833, // 卫星闪灵伽马暴
  chains: 43582229, // 冰结界的晶壁
  fusionLacrima: 46640168, // 刻魔 落泪之日
  rabbys: 46955132, // 童话动物·小兔子家族
  earlie: 47759571, // 维修区骑士·阿莉
  meowmine: 48017189, // EM：P猫型手雷
  sequence: 49867899, // 刻魔的大圣棺
  pixies: 49928686, // 卫星闪灵·皮克精队
  mannequin: 54191698, // No.29 招财猫人偶
  frost: 54257392, // 直播☆双子 姬丝基勒·霜精
  gigantic: 54498517, // 巨大喷流卫星闪灵
  ogre: 59438930, // 幽鬼兔
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  password: 61976639, // 秘密口令句
  twins: 62098216, // 邪恶★双子星 姬丝基勒·璃拉
  crossout: 65681983, // 抹杀之指名者
  ip: 65741786, // I：P百变莱娜
  doubleCross: 68250822, // 卫星闪灵双人交叉金臂勾
  beaver: 68353324, // 迅捷河狸
  ipiria: 70744296, // 虹蜥
  downerd: 72167543, // 扫兴书呆魔术师
  sprind: 72329844, // 卫星闪灵迅妖龙炮
  lil: 73810864, // 直播☆双子 璃拉
  red: 75922381, // 卫星闪灵·红色精灵
  blue: 76145933, // 卫星闪灵·蓝色喷流灵
  contest: 76981308, // 童话动物对视游戏
  diva: 78868119, // 深海歌后
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  surprise: 79561872, // 兴奋心跳童话动物家族
  merry: 81019803, // 欢快童话动物家族
  treat: 81078880, // 直播☆双子 璃拉·糖果
  desirae: 82135803, // 刻魔 震怒之日
  sweet: 82699999, // 直播☆双子 璃拉·甜蜜
  shark: 84224627, // 猫鲨
  angler: 88686573, // 迅捷鮟鱇
  smashers: 88836438, // 卫星闪灵粉碎者群集
  zeus: 90448279, // 天霆号 阿宙斯
  toad: 90809975, // 饼蛙
  catty: 93018428, // 童话动物·小猫
  sunny: 93672138, // 邪恶★双子克星 麻烦·桑妮
  droll: 94145021, // 小丑与锁鸟
  lurrie: 97651498, // 魔轰神 路里
  wally: 98416533, // 童话动物·小小袋鼠
  tract: 98567237, // 刻魔的咏圣
  puppy: 20003027, // 童话动物·小狗
  pinny: 34800281, // 童话动物·小海豹
  herald: 79606837, // 虹光之宣告者
};
const C = SPRIGHT_CARDS;

export interface SprightDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}


type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  alias?: number;
  linkMarker?: number;
  status?: number;
  overlays?: readonly number[];
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: number | string;
  equipped?: boolean;
  equipTarget?: Place | null;
  equippedTo?: Place | null;
  direct?: boolean | number;
  forced?: boolean;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  choices?: Choice[];
  announceCards?: readonly Card[];
  filters?: readonly number[];
  toBp?: boolean;
  toM2?: boolean;
  toEp?: boolean;
  kind?: string;
  hint?: number | string;
  count?: number;
  target?: number;
  mode?: number;
  forced?: boolean;
}
interface State {
  seat?: number;
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  counts?: readonly Record<string, number>[];
  cards: readonly Card[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }

// 原核菜单可能只提供卡号与卡位。星级、阶级、连接值在本策略的自肃判断中等价。
// cards.cdb 的 [等级/阶级/连接值, 原本攻击力, 种族]，场上实时数据优先。
const printed: Record<number, [number, number, number]> = {
  [C.pureLight]: [2, 600, 4],
  [C.ronin]: [2, 100, 64],
  [C.carrot]: [2, 1000, 4096],
  [C.requiem]: [1, 600, 8],
  [C.djinn]: [2, 1300, 8],
  [C.deal]: [1, 100, 8],
  [C.swap]: [2, 1000, 64],
  [C.kiLink]: [2, 1100, 8],
  [C.mirror]: [2, 1000, 64],
  [C.oni]: [2, 1900, 8],
  [C.jet]: [2, 1300, 4096],
  [C.ash]: [3, 0, 16],
  [C.maxx]: [2, 500, 2048],
  [C.filly]: [2, 1500, 16777216],
  [C.nibiru]: [11, 3000, 256],
  [C.elf]: [2, 1400, 4096],
  [C.lacrima]: [4, 1200, 8],
  [C.sp]: [2, 1600, 1],
  [C.forest]: [2, 500, 16384],
  [C.mosquito]: [2, 0, 2048],
  [C.agnumday]: [3, 1800, 8],
  [C.ki]: [2, 500, 16777216],
  [C.lilLink]: [2, 1100, 8],
  [C.centaurea]: [2, 2000, 32768],
  [C.fuwalos]: [4, 100, 512],
  [C.fusionLacrima]: [6, 2400, 8],
  [C.rabbys]: [2, 300, 16384],
  [C.earlie]: [2, 1500, 16777216],
  [C.meowmine]: [2, 800, 16777216],
  [C.sequence]: [2, 1200, 8],
  [C.pixies]: [2, 1400, 4096],
  [C.mannequin]: [2, 2000, 16384],
  [C.frost]: [2, 500, 64],
  [C.gigantic]: [2, 1600, 4096],
  [C.ogre]: [3, 0, 1048576],
  [C.engraver]: [6, 1800, 8],
  [C.twins]: [8, 2200, 8],
  [C.ip]: [2, 800, 16777216],
  [C.beaver]: [2, 400, 16384],
  [C.ipiria]: [2, 500, 524288],
  [C.downerd]: [4, 2100, 2],
  [C.sprind]: [2, 1400, 4096],
  [C.lil]: [2, 500, 16777216],
  [C.red]: [2, 1200, 4096],
  [C.blue]: [2, 1100, 4096],
  [C.diva]: [2, 200, 262144],
  [C.caesar]: [6, 2800, 8],
  [C.surprise]: [4, 0, 16384],
  [C.merry]: [4, 1500, 16384],
  [C.treat]: [2, 500, 16],
  [C.desirae]: [9, 2800, 8],
  [C.sweet]: [2, 500, 2],
  [C.shark]: [2, 500, 16384],
  [C.angler]: [2, 600, 131072],
  [C.zeus]: [12, 3000, 32],
  [C.toad]: [2, 2200, 64],
  [C.catty]: [2, 200, 16384],
  [C.sunny]: [4, 3300, 8],
  [C.droll]: [1, 0, 2],
  [C.lurrie]: [1, 200, 8],
  [C.wally]: [2, 0, 16384],
  [C.puppy]: [2, 300, 16384],
  [C.pinny]: [2, 300, 16384],
  [C.herald]: [4, 600, 4],
};

const printedDefense: Record<number, number> = {
  [C.centaurea]: 0, [C.fusionLacrima]: 2400, [C.mannequin]: 900, [C.twins]: 2200,
  [C.downerd]: 200, [C.caesar]: 1800, [C.desirae]: 2400, [C.zeus]: 3000, [C.toad]: 0,
};

const bosses = new Set([C.elf, C.gigantic, C.ip, C.sp, C.herald, C.toad, C.forest, C.zeus, C.caesar,
  C.desirae, C.sunny, C.djinn, C.surprise, C.kiLink, C.lilLink]);
const evil = new Set([C.kiLink, C.lilLink, C.sunny, C.deal]);
const links = new Set([...evil, C.elf, C.sp, C.ip, C.sprind, C.earlie, C.filly, C.sequence, C.requiem, C.agnumday]);
const xyz = new Set([C.gigantic, C.djinn, C.toad, C.forest, C.zeus, C.downerd, C.mosquito, C.mannequin,
  C.centaurea, C.pureLight, C.oni, C.shark, C.caesar]);
const fusion = new Set([C.sequence, C.tract, C.rabbys]);
const nonMaterial = new Set([C.surprise, C.sp, C.droplet, C.smashers, C.doubleCross, C.red, C.carrot]);
const interruptions = new Set([C.red, C.carrot, C.djinn, C.toad, C.caesar, C.herald, C.impulse, C.called, C.crossout]);
const isBoss = (c: GuardrailCard) => bosses.has(c.code);
const size = (c: Card) => c.link || c.rank || c.level || printed[c.code]?.[0] || 0;
const two = (c: Card) => size(c) === 2;
const face = (c: Card) => !!((c.position ?? P.ATTACK) & P.FACE_UP);
const inGroup = (x: number, ...ids: number[]) => ids.includes(x);
const priority = (x: number, ...order: number[]) => {
  const i = order.indexOf(x);
  return i < 0 ? 0 : 150 - 10 * i;
};
function rank<T>(list: readonly T[], score: (x: T) => number) {
  return list.map((item, index) => ({ item, index, score: score(item) })).sort((a,b) => b.score - a.score);
}
function fail(reason: string): never { throw new Error('SprightPilot: ' + reason); }
function description(x: Choice) {
  return artworkDescription(x.descriptionId || Number(x.card?.description) || Number(x.label) || 0);
}
function effect(code: number, desc: number) {
  return Math.floor(desc / 16) === code ? desc % 16 : 0;
}

const extraMaterial = (c: Pick<Card, 'code' | 'type' | 'link' | 'rank'>) =>
  !!((c.type ?? 0) & 0x4802040) || !!c.link || !!c.rank || links.has(c.code) || xyz.has(c.code) ||
  inGroup(c.code, C.herald, C.merry, C.surprise, C.fusionLacrima, C.desirae);

type Chain = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }> & { negated?: boolean };
class Memory {
  readonly combat = new PublicBattleMemory();
  turn = -1;
  cursor = 0;
  chains = new Map<number, Chain>();
  used = new Set<number>();
  locks = { twoOnly: false, fiendExtra: false, evilExtra: false };
  resolving = 0;
  intent = 0;
  attacker?: Card;
  sweet = false;
  summoning = 0;
  giganticBoost = false;
  arriving = 0;
  hint = 0;

  reset() {
    this.chains.clear();
    this.used.clear();
    this.locks = { twoOnly: false, fiendExtra: false, evilExtra: false };
    this.intent = this.resolving = this.summoning = this.arriving = this.hint = 0;
    this.attacker = undefined;
    this.giganticBoost = false;
  }

  observe(turn: number, seat: number, history?: readonly NativeMessage[]) {
    if (turn !== this.turn) this.reset();
    this.turn = turn;
    if (!history) return;
    if (history.length < this.cursor) fail('native history moved backwards');
    const pending = history.slice(this.cursor);
    for (const m of pending) {
      if (!/^(?:[\da-f]{2})+$/i.test(m.raw) || parseInt(m.raw.slice(0,2),16) !== m.opcode)
        fail('malformed native message');
      this.combat.observe(m, seat);
    }
    for (const e of parseNativeMessages(pending)) {
      switch (e.kind) {
        case 'new_turn': this.reset(); break;
        case 'chaining':
          this.chains.set(e.chainIndex, e);
          if (e.controller === seat) this.used.add(e.code);
          this.intent = this.summoning = 0;
          this.giganticBoost = false;
          break;
        case 'chain_solving': this.resolving = e.chainIndex; break;
        case 'chain_negated': {
          const link = this.chains.get(e.chainIndex);
          if (link) link.negated = true;
          break;
        }
        case 'chain_solved': {
          const link = this.chains.get(e.chainIndex);
          if (link && !link.negated) {
            // 巨大限制双方，启辉器只限制发动方。双子仅互拉的分支附带恶魔族自肃。
            if (link.code === C.gigantic) this.locks.twoOnly = true;
            if (link.controller === seat) {
              if (link.code === C.starter) this.locks.twoOnly = true;
              if (link.code === C.home) this.locks.evilExtra = true;
              if (inGroup(link.code, C.kiLink, C.lilLink) && effect(link.code, link.desc) === 1)
                this.locks.fiendExtra = true;
            }
          }
          this.chains.delete(e.chainIndex);
          this.resolving = this.intent = 0;
          break;
        }
        case 'chain_end':
          this.chains.clear();
          this.resolving = this.intent = 0;
          break;
        case 'move':
          if (e.code === C.sweet && (e.prevController === seat || e.newController === seat))
            this.sweet = e.newController === seat && e.newLocation === L.MZ && e.prevLocation === L.GY;
          break;
      }
    }
    // HINT_SELECTMSG 只说明紧随其后的选择，不跨请求沿用。
    this.hint = 0;
    for (const m of pending) {
      if (m.opcode !== 2 || m.raw.length !== 14) continue;
      const bytes = Uint8Array.from(m.raw.match(/../g)!, pair => parseInt(pair,16));
      if (bytes[1] === 3 && bytes[2] === seat) this.hint = new DataView(bytes.buffer).getUint32(3,true);
    }
    this.cursor = history.length;
  }
}

class Policy {
  private cards: Card[];
  private board: Card[];
  private foes: Card[];
  private monsters: Card[];
  private hand: Card[];
  private own: boolean;
  private battle: boolean;
  private src: number;
  private last?: Chain;

  constructor(private s: State, private p: Prompt, private mem: Memory, private deck: SprightDeck, private seat: number) {
    this.cards = s.cards.map(c => this.relative(c));
    this.board = this.cards.filter(c => !c.controller && c.location === L.MZ);
    this.foes = this.cards.filter(c => c.controller && inGroup(c.location, L.MZ, L.SZ));
    this.monsters = this.foes.filter(c => c.location === L.MZ);
    this.hand = this.cards.filter(c => !c.controller && c.location === L.HAND);
    this.own = s.turnPlayer === seat;
    this.battle = s.phase >= 8 && s.phase < 256;
    this.last = [...mem.chains.values()].at(-1);
    const descCode = Math.floor((p.description || 0) / 16);
    this.src = resolvePromptCardCode(p) || (Object.values(C).includes(descCode) ? descCode : 0) ||
      mem.chains.get(mem.resolving)?.code || mem.intent || this.last?.code || 0;
  }

  private relative(c: Card): Card {
    const extra = c.overlays?.some(code => extraMaterial({ code }));
    const attack = c.attack ?? (extra && c.code === C.gigantic ? 3200 : c.baseAttack ?? printed[c.code]?.[1]);
    return { ...c, controller: c.controller ^ this.seat, attack };
  }
  private details(c: Card) {
    const visible = this.s.cards.find(v => v.location === c.location && v.controller === c.controller &&
      v.sequence === c.sequence && (!c.code || v.code === c.code));
    return this.relative({ ...visible, ...c, code: c.code || visible?.code || 0 });
  }
  private has(id: number) { return [...this.board, ...this.hand].some(c => c.code === id); }
  private grave(id: number) { return this.cards.some(c => !c.controller && c.location === L.GY && c.code === id); }
  private available(id: number) {
    return this.deck.main.filter(x => x === id).length > this.cards.filter(c =>
      !c.controller && c.location !== L.DECK && c.code === id).length;
  }
  private allowed(c: Card) {
    const locks = this.mem.locks;
    if (locks.twoOnly && !two(c)) return false;
    if (c.location !== L.EXTRA) return true;
    if (locks.evilExtra && !evil.has(c.code)) return false;
    return !(locks.fiendExtra || this.mem.sweet) || (c.race || printed[c.code]?.[2]) === 8;
  }
  private spare(c: Card) {
    return !isBoss(c) && (!inGroup(c.code, C.red, C.carrot) || this.mem.used.has(c.code) ||
      this.board.filter(b => b.code === c.code).length > 1);
  }
  private cost(c: Card) {
    if (c.controller) return 300;
    if (c.location & L.OVERLAY) return links.has(c.code) || xyz.has(c.code) ? 5 : 100;
    if (c.location === L.MZ) {
      const guard = guardBossCostScore(c, this.src, isBoss);
      if (guard !== undefined) return guard;
      if (!this.spare(c)) return -150;
      if (this.src === C.gigantic && (c.link === 2 || links.has(c.code))) return 240;
      if (this.mem.used.has(c.code)) return 200;
      return priority(c.code, C.sprind, C.beaver, C.diva, C.ronin, C.ipiria, C.jet, C.blue) || 50;
    }
    if (c.location === L.HAND && inGroup(c.code, C.angler, C.ronin, C.lurrie, C.sweet, C.twins)) return 220;
    return c.location === L.GY ? 130 : this.hand.filter(h => h.code === c.code).length > 1 ? 100 : 20;
  }
  private normal(c: Card) {
    const guard = guardNormalSummon(c.code, size(c));
    if (guard !== undefined) return guard;
    if (inGroup(c.code, C.ki, C.lil) && !this.board.length) return 990;
    if (inGroup(c.code, C.beaver, C.diva, C.swap, C.lacrima, C.ipiria)) return 800 + priority(c.code,
      C.beaver, C.diva, C.swap, C.lacrima, C.ipiria);
    if (!two(c) || this.board.length && inGroup(c.code, C.blue, C.jet, C.red, C.carrot)) return -1;
    return priority(c.code, C.pixies, C.carrot, C.red, C.jet, C.blue) + 350;
  }
  private special(c: Card) {
    const id = c.code;
    if (!this.allowed(c)) return -1;
    if (c.location !== L.EXTRA) {
      if (id === C.twins) return this.foes.length >= 3 ? 860 : -1;
      if (id === C.swap && this.has(C.angler)) return 965;
      return 660 + priority(id, C.blue, C.jet, C.red, C.carrot, C.frost, C.treat, C.swap, C.meowmine);
    }
    const guard = guardTurnOneExtraSummon(id, this.s.turn);
    if (guard !== undefined || this.board.some(b => b.code === id)) return -1;
    if (id === C.downerd) return this.deck.extra.includes(C.zeus) && this.foes.length ? 1090 : -1;
    if (id === C.zeus) return this.foes.length &&
      (!this.board.length || this.s.phase === 256 && this.board.some(x => zeusBase(x) && zeusGain(this.cards, x) >= 55)) ? 1080 : -1;
    const free = this.board.filter(b => this.spare(b));
    if (id === C.caesar) return 975;
    if (id === C.sunny) return this.board.some(b => inGroup(b.code,C.kiLink,C.lilLink)) &&
      this.board.filter(b => this.spare(b) || evil.has(b.code)).length >= 2 ? 840 : -1;
    if (id === C.deal || id === C.requiem) return free.length ? 880 : -1;
    if (id === C.sequence && !this.mem.locks.twoOnly && free.length >= 2) return 845;
    if (id === C.agnumday && !this.mem.locks.twoOnly && free.length >= 2 && this.grave(C.desirae)) return 835;
    if (free.length < 2) return -1;
    // 只有尚未自肃且场面落后时才让超量战斗优先于拉怪。
    if (id === C.centaurea && this.zeusRoute() && this.monsters.length) return 850;
    switch (id) {
      case C.herald: return 830;
      case C.merry: return this.foes.length ? 825 : -1;
      case C.toad: return 640;
      case C.sprind: return this.available(C.angler) && this.available(C.beaver) ? 655 : -1;
      case C.gigantic: return this.s.turn > 1 && this.s.phase === 4 &&
        free.some(b => b.link === 2 || links.has(b.code)) ? 875 : 630;
      case C.elf: return 620;
      case C.forest: return 615;
      case C.sp: return this.foes.length ? 610 : -1;
      case C.kiLink: case C.lilLink: return this.mem.locks.twoOnly ? 590 : 815;
      case C.oni: case C.centaurea: case C.mosquito: return this.monsters.length ? 585 : -1;
      case C.shark: return this.has(C.gigantic) && this.s.turn > 1 ? 580 : -1;
      case C.ip: case C.djinn: case C.earlie: return 560;
      case C.filly: return this.own && this.s.turn > 1 ? 550 : -1;
      case C.mannequin: case C.pureLight: return 420;
      default: return -1;
    }
  }

  private zeusRoute() {
    return this.own && this.s.turn > 1 && this.s.phase === 4 && !this.mem.locks.twoOnly &&
      !this.mem.locks.fiendExtra && !this.mem.locks.evilExtra && !this.mem.sweet &&
      this.deck.extra.includes(C.zeus) && this.foes.length >= 2 && !this.board.some(b => isBoss(b) && !xyz.has(b.code));
  }
  private canReachZeus() {
    return this.zeusRoute() && this.attackers().some(b => xyz.has(b.code) && this.attack(b,true) > 0);
  }
  private attackers() {
    return this.board.filter(b => (b.position ?? P.ATTACK) & P.ATTACK);
  }
  private lethal(boost = 0) {
    const lp = this.s.lp[1-this.seat];
    const power = (b: Card) => (b.attack ?? 0) + (two(b) ? boost : 0);
    const attackers = this.attackers();
    if (!this.monsters.length) return attackers.reduce((sum,b) => sum + power(b),0) >= lp;
    const defenders = this.mem.combat.defenders(this.monsters);
    return attackers.some(b => defenders.some(d => this.battleScore({...b, attack:power(b)},d) >= 9000));
  }
  private activation(c: Card, desc: number) {
    const id = c.code, n = effect(id, desc), enemy = this.last?.controller !== this.seat;
    const field = this.foes.length > 0;
    const generic = guardGenericEffectYn(id, desc, {
      hasFoeFaceUpMonster: this.monsters.some(face), hasFoeAnyCard: field,
      foeGyLength: this.cards.filter(v => v.controller && v.location === L.GY).length,
    });
    if (generic === false || !guardHandTrapPhase(id, this.own, this.s.phase, this.s.phase === 512)) return -1;
    if (this.mem.locks.twoOnly && (id === C.nibiru ||
      id === C.engraver && c.location === L.GY || id === C.tract && n === 1 ||
      inGroup(id, C.sequence, C.requiem, C.pinny) && !n || id === C.lacrima && c.location === L.GY ||
      inGroup(id, C.agnumday, C.lurrie))) return -1;
    if (inGroup(id, C.red, C.carrot)) {
      if (!enemy || !this.board.some(b => b.code !== id && face(b) && two(b) && this.spare(b))) return -1;
      return 980;
    }
    if (id === C.toad && n !== 1 || id === C.herald && c.location === L.GY) return 930;
    if (interruptions.has(id)) {
      if (!enemy || !this.last && this.p.opcode === 11) return -1;
      if (id === C.crossout && this.last && !this.available(this.last.code)) return -1;
      return 970;
    }
    if (GENERIC_HANDTRAPS.has(id)) {
      if (id === C.nibiru && this.board.some(isBoss)) return -1;
      if (id === C.imperm && !this.monsters.some(v => face(v) && !v.disabled)) return -1;
      return enemy || inGroup(id, C.maxx, C.fuwalos, C.droll) ? 990 : -1;
    }
    switch (id) {
      case C.storm: case C.talent: return 1150;
      case C.droplet: return this.monsters.some(v => face(v) && !v.disabled) && (this.own || this.last) ? 1020 : -1;
      case C.password: case C.snitch: return 1050;
      case C.ki: case C.lil: case C.blue: case C.jet: case C.beaver: case C.diva:
      case C.angler: case C.ipiria: case C.frost: case C.lurrie: return 1000;
      case C.engraver: return c.location === L.MZ && !this.monsters.length ? -1 : 950;
      case C.tract: return c.location === L.GY ? 850 : 945;
      case C.requiem: case C.sequence: return n === 1 ? 410 : 935;
      case C.lacrima: case C.deal: case C.fusionLacrima: case C.agnumday: return 925;
      case C.desirae: return field && enemy ? 960 : -1;
      case C.kiLink: case C.lilLink:
        if (!n) return id === C.lilLink && !field ? -1 : 940;
        return this.own ? 510 : 885;
      case C.sweet: return c.location === L.GY ? 490 : enemy ? 990 : -1;
      case C.sunny: return field ? 930 : -1;
      case C.home: return !this.board.length ? 300 : -1;
      case C.swap: return this.p.opcode === 11 ? -1 : 920;
      case C.mirror: return c.location === L.GY ? 940 : -1;
      case C.chains: return this.grave(C.mirror) ? 805 : -1;
      case C.ronin: return 790;
      case C.sprind: return n && !this.monsters.length ? -1 : 910;
      case C.elf: return this.own ? 605 : 840;
      case C.gigantic: return this.canReachZeus() ? -1 : 645;
      case C.starter:
        if (this.canReachZeus() || ![C.blue,C.jet,C.red,C.carrot,C.pixies].some(id =>
          this.available(id) && this.s.lp[this.seat] > printed[id][1])) return -1;
        return this.own ? 570 : 780;
      case C.forest: return n && !this.monsters.length ? -1 : 810;
      case C.contest: return this.p.opcode === 11 && c.location === L.SZ ? -1 : 500;
      case C.merry: case C.surprise: return !n && !field ? -1 : 825;
      case C.pinny: case C.wally: case C.puppy: case C.catty: case C.rabbys: return 860;
      case C.gamma:
        if (!this.own || this.s.turn <= 1 || this.s.phase >= 256 || !this.attackers().some(two)) return -1;
        return this.battle || this.lethal(1400) ? 1100 : 210;
      case C.shark: return this.has(C.gigantic) && (this.battle || this.own && this.s.turn > 1) ? 390 : -1;
      case C.pixies: return this.battle ? 1100 : -1;
      case C.doubleCross:
        if (n === 2) return 770;
        return this.monsters.length ? n === 1 ? 960 : 920 : -1;
      case C.smashers: return field && this.board.some(b => two(b) && this.spare(b)) ? 905 : -1;
      case C.ip: return field && this.board.some(b => this.spare(b)) ? 830 : -1;
      case C.sp: return n && (!this.monsters.length || !enemy) ? -1 : 910;
      case C.zeus: return zeusReload(desc) || zeusNativeWipe(c, [...this.mem.chains.values()], this.seat,
        field && zeusGain(this.cards, c) >= 55) ? 1060 : -1;
      case C.mannequin: return n ? 780 : -1;
      case C.earlie: case C.meowmine: case C.oni: return field || c.location === L.GY && id === C.earlie ? 820 : -1;
      default: return 500;
    }
  }

  private battleScore(a: Card, d: Card) {
    const score = publicBattleAttackValue(this.mem.combat.attacker(a, extraMaterial(a)), d, {cards:this.cards});
    return score > 0 && ((d.position ?? 1) & P.ATTACK) && d.attack !== undefined &&
      (a.attack ?? 0) - d.attack >= this.s.lp[1-this.seat] ? 9000 : score;
  }
  private attack(c: Card, planning = false) {
    if (!this.own || !this.battle && !planning || this.mem.combat.cancelled(c)) return -1;
    if (c.direct || !this.monsters.length) {
      if ((c.attack ?? 0) >= this.s.lp[1-this.seat]) return 9000;
      return (c.attack || 0) > 0 ? 500 + (c.attack || 0) / 100 : -1;
    }
    const defenders = this.mem.combat.defenders(this.monsters);
    const score = Math.max(...defenders.map(v => this.battleScore(c,v)));
    if (score > 0) return 300 + score;
    if (c.code === C.centaurea && c.overlays?.length && defenders.some(v => this.cavalryTarget(c,v))) return 280;
    return -1;
  }
  private cavalryTarget(c: Card, target: Card) {
    // 圣人马可承受非致命战伤后弹回，但仍排除反伤怪兽。
    const power = ((target.position ?? 1) & 12) ? target.defense : target.attack;
    return power !== undefined && power - (c.attack ?? 0) < this.s.lp[this.seat] &&
      publicBattleAttackValue({...this.mem.combat.attacker(c, extraMaterial(c)), attack:power+1},target,{cards:this.cards}) > 0;
  }
  private command(): Decision {
    const p = this.p, op = p.opcode;
    const menu = [...p.choices ?? []];
    const add = (value: number) => {
      if (!menu.some(x => x.value === value)) menu.push({ value, label: '' });
    };
    if (op === 16 && !p.forced) add(-1);
    if (op === 11 && p.toBp) add(6);
    if (op === 10 && p.toM2) add(2);
    if (op !== 16 && p.toEp) add(op === 11 ? 7 : 3);
    const actions: Record<string, string> = {
      通常召唤: 'normal', 特殊召唤: 'special', 改变表示形式: 'position', '覆盖魔法／陷阱': 'set',
      发动: 'activate', 连锁发动: 'activate', 攻击: 'attack', 直接攻击: 'attack',
    };
    const action = (x: Choice) => op === 16 ? x.card ? 'activate' : 'pass' :
      actions[x.label] || (op === 11 ? ['normal','special','position','setMonster','set','activate','battle','end']
        : ['activate','attack','main2','end'])[x.value & 0xffff];
    if (op === 10) this.mem.combat.menu(this.s.turn, this.monsters, p);
    const rows = rank(menu, x => {
      const a = action(x);
      if (a === 'battle') {
        if (this.lethal()) return 1200;
        if (this.canReachZeus()) return 1000;
        return this.attackers().some(b => (b.attack ?? 0) >= 3000 && this.attack(b,true) > 0) ? 890 : 100;
      }
      if (a === 'main2') return 50;
      if (a === 'end' || a === 'pass' || x.value === -1 && !p.forced) return 0;
      if (!x.card) return -1;
      const c = this.details(x.card);
      if (c.controller) return -1;
      if (p.forced && c.forced && a !== 'attack') return 3000;
      switch (a) {
        case 'normal': return this.normal(c);
        case 'special': return this.special(c);
        case 'activate': return this.activation(c, description(x));
        case 'attack': return this.attack(x.label === '直接攻击' ? { ...c, direct: true } : c);
        case 'set': return inGroup(c.code, C.doubleCross, C.smashers, C.imperm, C.impulse, C.droplet,
          C.called, C.crossout, C.starter) ? 160 : -1;
        case 'position': return this.s.turn > 1 && this.s.phase === 4 && ((c.position ?? 0) & 12) &&
          this.attack(c,true) > 0 ? 900 : -1;
        default: return -1;
      }
    });
    // Menus without a phase exit can still require an action the policy discourages.
    const required = op === 10 && this.mem.combat.requiredAttack && rows[0]?.score < 0
      ? rows.find(r => action(r.item) === 'attack') : undefined;
    if (!required && !p.forced && (!rows.length || rows[0].score < 0) && (p.cancelable || p.finishable))
      return { answer: { cancel: true }, reason: '取消可选操作' };
    if (!rows.length) fail('empty native command menu');
    const x = (required ?? rows[0]).item, a = action(x);
    if (a !== 'pass') {
      this.mem.intent = x.card?.code ?? 0;
      this.mem.giganticBoost = false;
      this.mem.summoning = a === 'special' ? this.mem.intent : 0;
      this.mem.arriving = 0;
      this.mem.attacker = a === 'attack' && x.card ? this.details(x.card) : undefined;
    }
    return { answer: { value: x.value }, reason: x.label || a, code: x.card?.code };
  }

  private extender(id: number) {
    const duplicate = this.has(id) || this.mem.used.has(id);
    return priority(id, C.blue, C.jet, C.red, C.carrot, C.swap, C.ipiria, C.pixies, C.meowmine) - (duplicate ? 110 : 0);
  }
  private revive(c: Card) {
    const id = c.code;
    if (!this.allowed(c)) return -400;
    if (id === C.lilLink && this.has(C.kiLink) && this.foes.length ||
      id === C.kiLink && this.has(C.lilLink)) return 350;
    if (id === C.toad) return 300;
    if (!this.own) {
      const disrupt = priority(id,C.red,C.carrot,C.swap,C.wally,C.catty,C.puppy,C.kiLink,C.lilLink);
      if (disrupt) return disrupt + (this.has(id) ? -100 : 60);
    }
    return this.extender(id);
  }
  private removal(c: Card) {
    if (c.location === L.GY) return c.code === this.last?.code ? 250 : 70;
    return 300 + publicFieldRemovalValue(c, undefined, { cards: this.cards }) +
      (c.code === this.last?.code ? 120 : 0) + (c.attack ?? 0) / 100;
  }
  private target(c: Card, material: boolean) {
    const src = this.src, id = c.code, zone = c.location;
    if (zone & L.OVERLAY) return this.cost(c);
    if (c.controller) {
      if (src === C.mannequin && zone === L.GY) return 100 - (c.attack ?? 0) / 50;
      if (src === C.mosquito) return c.attack ?? 0;
      if (src === C.called && id === this.last?.code) return 900;
      return this.removal(c);
    }
    if (src === C.ip && zone === L.EXTRA) return this.allowed(c) ? priority(id,C.sp,C.earlie,C.elf) : -300;
    if (src === C.ip && id === C.ip) return 400;
    if (src === C.doubleCross) {
      if (zone === L.GY) return this.revive(c);
      if (zone === L.MZ && (xyz.has(id) || c.rank === 2)) return id === C.gigantic ? 190 : 170;
      return -300;
    }
    if (src === C.pinny && zone === L.EXTRA) return this.monsters.length ?
      priority(id,C.merry,C.herald) : priority(id,C.herald,C.merry);
    if (src === C.sunny && zone === L.DECK) return id === C.twins ? 300 : 0;
    if (src === C.sunny && zone === L.GY) return priority(id,C.kiLink,C.lilLink,C.ki,C.lil);
    if (src === C.tract && zone === L.HAND && !material) return this.cost(c);
    if (material) {
      if (src === C.sunny && inGroup(id,C.kiLink,C.lilLink)) return 200;
      if (src === C.caesar && inGroup(id,C.fusionLacrima,C.engraver)) return 200;
      if (src === C.zeus && zone === L.MZ) return zeusMaterial(c);
      if (src === C.downerd && zone === L.MZ && (xyz.has(id) || c.rank))
        return 200 + (c.overlays?.length ?? 0);
      if (src === C.rabbys && id === C.rabbys) return 210;
      return this.cost(c);
    }
    switch (src) {
      case C.blue: case C.gigantic: case C.mannequin: case C.starter:
        if (src === C.starter && (c.baseAttack ?? printed[id]?.[1] ?? 0) >= this.s.lp[this.seat]) return -500;
        if (src === C.starter && !this.own) return this.revive(c);
        return this.extender(id);
      case C.jet: {
        const push = this.own && this.s.turn > 1 && this.s.phase < 256 &&
          this.lethal(1400);
        return priority(id, push ? C.gamma : C.starter, C.doubleCross, C.smashers, C.gamma, C.starter) -
          (this.has(id) || this.mem.used.has(id) ? 140 : 0);
      }
      case C.elf: return this.revive(c);
      case C.sprind: return priority(id, C.angler, C.mirror, C.ronin, C.swap, C.meowmine, C.sweet);
      case C.swap:
        if (zone === L.HAND) return this.cost(c);
        if (zone === L.MZ) return -300;
        if (id === C.ronin && this.grave(id)) return 0;
        return priority(id, C.ronin, C.mirror, C.swap);
      case C.beaver: return (zone === L.GY ? 100 : 0) + priority(id,C.angler,C.beaver);
      case C.toad: return zone === L.MZ || zone === L.HAND ? this.cost(c) : priority(id,C.swap,C.toad,C.mirror);
      case C.shark: case C.gamma: case C.filly: return (c.attack ?? 0) + (id === C.gigantic ? 500 : 0);
      case C.forest: case C.rabbys: case C.contest:
        return priority(id,C.wally,C.catty,C.puppy,C.rabbys,C.pinny) - (this.has(id) ? 120 : 0);
      case C.wally: return priority(id,C.catty,C.puppy,C.rabbys);
      case C.catty: return priority(id,C.pinny,C.rabbys,C.puppy,C.beaver);
      case C.puppy: return priority(id,C.catty,C.rabbys,C.wally,C.beaver);
      case C.surprise: return zone === L.GY ? priority(id,C.catty,C.wally,C.puppy) : this.cost(c);
      case C.ki: case C.snitch: return priority(id,C.lil,C.ki,C.treat,C.frost,C.sweet);
      case C.lil: return priority(id,C.ki,C.frost);
      case C.kiLink: return priority(id,C.lilLink,C.lil,C.treat);
      case C.lilLink: return priority(id,C.kiLink,C.ki,C.frost);
      case C.deal: return priority(id,C.sweet,C.lilLink,C.lil);
      case C.password: return this.has(C.snitch) ? priority(id,C.home,C.snitch) : priority(id,C.snitch,C.home);
      case C.home: return zone === L.HAND ? this.cost(c) : priority(id,C.lil,C.ki);
      case C.tract: return zone === L.EXTRA ? priority(id,C.desirae,C.fusionLacrima) : priority(id,C.lurrie,C.engraver);
      case C.sequence: case C.requiem:
        if (zone === L.EXTRA) return priority(id,C.desirae,C.fusionLacrima);
        return zone === L.MZ ? priority(id,C.desirae,C.fusionLacrima,C.engraver) : priority(id,C.lacrima,C.engraver);
      case C.lacrima: return priority(id,C.engraver,C.requiem,C.sequence);
      case C.fusionLacrima: case C.agnumday: return priority(id,C.desirae,C.engraver,C.lacrima);
      case C.engraver: return zone === L.GY ? priority(id,C.lurrie,C.deal,C.requiem,C.lacrima) : this.cost(c);
      case C.pureLight: return zone === L.GY ? priority(id,C.ash,C.maxx,C.blue,C.jet) : this.cost(c);
      default: return this.cost(c);
    }
  }

  private select(): NativeAnswer {
    const p = this.p, pool = (p.cards ?? []).map(c => this.details(c)), min = p.min ?? 1, max = p.max ?? min;
    if (p.opcode === 23) {
      const indices = solveSelectSum({ ...p, cards: pool }, c => this.cost(c));
      return { indices: indices ?? fail('impossible material sum') };
    }
    if (p.opcode === 20) {
      const indices = solveWeightedTribute(pool, min, max, c => this.cost(c));
      return { indices: indices ?? fail('impossible tribute') };
    }
    // SELECT_UNSELECT reports the current group. Recompute after an undo instead
    // of latching a Link that is no longer among the chosen materials.
    const gigantic = this.src === C.gigantic && !this.mem.resolving && pool.every(c => !c.controller && c.location === L.MZ);
    const remember = (indices: number[]) => {
      if (gigantic) {
        const selected = p.selected?.map(c => this.details(c));
        const prior = selected ? selected.some(extraMaterial) : this.mem.giganticBoost && p.opcode === 26;
        this.mem.giganticBoost = prior || indices.some(i => extraMaterial(pool[i]));
      }
      return { indices };
    };
    if (p.opcode === 26 && p.finishable) {
      remember([]);
      return { cancel: true };
    }
    const battle = this.mem.attacker && !this.srcMismatch() && p.opcode === 15 &&
      isBattleAttackTargetPrompt(this.own, this.battle, this.mem.chains.size, min, max, pool);
    const hint = Number(p.hint) || this.mem.hint;
    const material = inGroup(hint,511,512,513,533) ||
      this.mem.summoning === this.src && !!this.src && pool.every(c => c.location === L.MZ) ||
      isMaterialSelectionPrompt(p.opcode,this.src,pool,nonMaterial,fusion) &&
      !(this.src === C.tract && pool.every(c => c.location === L.DECK) ||
        this.src === C.rabbys && pool.every(c => c.location === L.DECK) ||
        this.src === C.tract && hint === 501);
    const rows = rank(pool, c => {
      if (!battle) return this.target(c,material);
      const attacker = this.mem.attacker!;
      const score = this.battleScore(attacker,c);
      return score < 0 && attacker.code === C.centaurea && attacker.overlays?.length &&
        this.cavalryTarget(attacker,c) ? 1 : score;
    });
    if (battle) {
      const attacker = this.mem.attacker!;
      this.mem.attacker = undefined;
      if (p.cancelable && rows[0].score <= 0 && this.mem.combat.cancel(attacker)) return { cancel: true };
      return { indices: [rows[0].index] };
    }
    if (p.cancelable && (!rows.length || rows[0].score < 0)) {
      if (gigantic) this.mem.giganticBoost = false;
      return { cancel: true };
    }
    if (p.opcode === 26) {
      if (!rows.length && p.selected?.length) {
        if (gigantic) this.mem.giganticBoost = p.selected.slice(0, -1).some(c => extraMaterial(this.details(c)));
        return { indices: [p.selected.length - 1] };
      }
      return remember([rows[0]?.index ?? fail('empty toggle')]);
    }
    if (rows.length < min || max < min) fail('invalid selection bounds');
    if (this.src === C.sp && min === 2 && pool.some(c => c.controller)) {
      const mine = rows.find(r => !r.item.controller);
      if (mine) return { indices: [mine.index, rows.find(r => r.item.controller)!.index] };
    }
    if (rows.length && (hint === 509 || inGroup(this.src,C.starter,C.elf,C.gigantic,C.doubleCross) &&
      inGroup(rows[0].item.location,L.GY,L.DECK))) this.mem.arriving = rows[0].item.code;
    let count = min;
    if (this.src === C.angler || this.src === C.sunny && pool.every(c => c.location === L.GY) ||
      this.src === C.desirae && pool.every(c => c.controller)) count = Math.min(max, rows.length);
    else if (!count && max && rows[0]?.score > 0) count = 1;
    return remember(rows.slice(0,count).map(r => r.index));
  }
  private srcMismatch() {
    return !!this.src && this.src !== this.mem.attacker?.code;
  }
  private place() {
    const placing = resolvePromptCardCode(this.p) || this.mem.arriving || this.src;
    const elf = this.board.find(c => c.code === C.elf && c.sequence >= 5);
    const arrows = (seq: number) => seq === 5 ? [0,2] : [2,4];
    const rows = rank(this.p.places ?? [], place => {
      const i = place.sequence;
      if (place.controller !== this.seat) return -1;
      if (place.location !== L.MZ) return 1;
      if (placing === C.elf && i >= 5)
        return 100 + this.board.filter(c => isBoss(c) && arrows(i).includes(c.sequence)).length;
      if (elf && arrows(elf.sequence).includes(i)) return bosses.has(placing) || inGroup(placing,C.red,C.carrot) ? 90 : 5;
      return i < 5 ? 10 : 0;
    });
    const count = Math.max(1,this.p.count ?? 1);
    if (rows.length < count) fail('not enough places');
    return { indices: rows.slice(0,count).map(r => r.index) };
  }

  private option(): number {
    const rows = rank(this.p.choices ?? [], x => {
      const desc = description(x), id = Math.floor(desc / 16) || this.src, n = desc % 16;
      switch (id) {
        case C.doubleCross: return this.monsters.length ? [2,3,1][n] ?? 0 : Number(n === 2);
        case C.talent: return Number(n === (this.monsters.some(c => (c.attack ?? 0) >= 2400) ? 1 : 0));
        case C.storm: return Number(n === (this.monsters.filter(c => (c.position ?? 1) & 1).length >=
          this.foes.length - this.monsters.length ? 0 : 1));
        case C.mosquito: return Number(n === 1);
        default: return 0;
      }
    });
    return rows[0]?.item.value ?? fail('empty options');
  }

  private respond(): NativeAnswer {
    const p = this.p;
    switch (p.opcode) {
      case 12: case 13: {
        const c = p.card ? this.details(p.card) : { code: this.src, controller: 0, location: L.MZ, sequence: 0 };
        const desc = p.description || Number(c.description) || 0;
        const followUp = p.opcode === 13 && (interruptions.has(this.src) || this.src === C.rabbys ||
          this.src === C.zeus && this.mem.summoning === C.zeus);
        const yes = followUp ? !(this.src === C.rabbys && this.mem.locks.twoOnly) : this.activation(c,desc) > 0;
        if (yes) this.mem.intent = this.src;
        return { value: Number(yes) };
      }
      case 14: case 143: return { value: this.option() };
      case 15: case 20: case 23: case 26: return this.select();
      case 18: case 24: return this.place();
      case 19: {
        const code = p.code || p.card?.code || this.mem.arriving || this.src;
        const instance = p.card?.code === code ? p.card : undefined;
        let attack = instance?.attack ?? printed[code]?.[1] ?? 0;
        if (code === C.gigantic && instance?.attack === undefined) {
          const overlays = instance && (instance.overlays ?? this.details(instance).overlays);
          const boosted = overlays?.length ? overlays.some(id => extraMaterial({ code: id })) : this.mem.giganticBoost;
          if (boosted) attack = 3200;
        }
        this.mem.giganticBoost = false;
        const defense = instance?.defense ?? printedDefense[code];
        const strongFaceup = publicBattlePosition({ code, controller: 0, location: 4, attack, defense }, this.monsters, false) === 1;
        const order = strongFaceup || (this.own && this.s.turn > 1 && this.s.phase < 256) ? [1,4,8,2] : [4,1,8,2];
        return { value: order.find(n => p.choices?.some(x => x.value === n)) ?? fail('empty positions') };
      }
      case 21: case 25: return { indices: (p.cards ?? []).map((_,i) => i) };
      case 22: {
        let need = p.count ?? 1;
        const counts = (p.cards ?? []).map(c => {
          const take = Math.min(need,c.available ?? 0);
          need -= take;
          return take;
        });
        if (need) fail('not enough counters');
        return { counts };
      }
      case 132: return { value: 2 };
      case 140: case 141: return { indices: (p.choices ?? []).slice(0,p.count ?? 1).map((_,i) => i) };
      case 142: {
        const target = this.last?.code;
        const physical = p.announceCards?.find(c => artworkCode(c.code) === target);
        return { value: physical?.code ?? p.announceCards?.[0]?.code ?? target ?? fail('missing declaration') };
      }
      default: return fail('unsupported opcode ' + p.opcode);
    }
  }
  answer(): Decision {
    if (inGroup(this.p.opcode,10,11,16)) return this.command();
    return { answer: this.respond(), reason: '卫星闪灵决策 ' + this.p.opcode, code: this.src };
  }
}

export class SprightPilot {
  private readonly deck: SprightDeck;
  private readonly mem = new Memory();
  private decisions = 0;
  private readonly variant: string;

  constructor(deck: SprightDeck, private fixedSeat?: number) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => Number.isInteger(id) && id > 0 && id < 0x7fffffff)))
      fail('invalid deck');
    this.deck = artworkDeck(deck);
    this.variant = this.deck.main.includes(C.engraver) ? 'twin_fs' : this.deck.main.includes(C.wally) ?
      'melffy' : this.deck.main.includes(C.diva) ? 'advance' : 'pure_md';
  }
  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !Array.isArray(state.lp) || state.lp.length !== 2 ||
      !Number.isInteger(state.turn) || !inGroup(state.turnPlayer,0,1) || !Number.isInteger(state.phase))
      fail('invalid visible state');
    const p = state.prompt;
    const seat = this.fixedSeat ?? state.seat ?? p?.player ?? 0;
    if (!inGroup(seat,0,1) || p?.retry || p?.player !== undefined && p.player !== seat) fail('wrong player or RETRY');
    this.mem.observe(state.turn,seat,messages);
    if (!p) return null;
    const { announceCards, ...prompt } = p;
    const view = artworkView({ ...state, cards: publicMonsterView(state.cards, seat), prompt });
    const result = new Policy(view, { ...view.prompt, announceCards }, this.mem, this.deck, seat).answer();
    this.decisions++;
    return result;
  }
  status() {
    return { program: 'spright' as const, variant: this.variant, decisions: this.decisions,
      turn: Math.max(0,this.mem.turn), locks: { ...this.mem.locks, sweet: this.mem.sweet } };
  }
}
